"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award, BadgeCheck, BookOpen, CalendarDays, ChevronDown, ClipboardCheck, DoorOpen, FileText,
  History, IdCard, Mail, MapPin, Medal, PenLine, Phone, ShieldAlert, TrendingUp, User, UserRound,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Popover as PopoverRoot, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import {
  PAvatar, PButton, PCard, PChip, PEmpty, PGem, PGlassDialog, PScreen, PSecHead,
  PSkeleton, PTabs, SEVERITY_TONE, STATUS_TONE, PField, YearPicker, fmtDate, fmtNum, fmtPct,
} from "./kit";

/* ============================================================
   STUDENT DOSSIER — six clean tabs over one live record:
   Personal · Academics · Records · Conduct · Report Card · Media.
   Every edit persists; every conduct tick is explainable.
   ============================================================ */

type Profile = {
  student: {
    id: string; userId: string | null; fullName: string; sex: "M" | "F"; dob: string | null;
    phone: string | null; emergencyContact: string | null; status: string;
    email: string | null; avatarColor: string | null; accessCode: string | null;
    guardianName: string | null; guardianPhone: string | null; address: string | null; createdAt: string;
    guardians: { name: string; email: string; relation: string }[];
  };
  enrollment: {
    yearId: string; sectionId: string; sectionLabel: string; gradeLevel: number; stream: string;
    rollNumber: number; room: string | null; classTeacher: string | null;
  };
  academics: {
    overall: number | null; band: { label: string; tone: string } | null; resultCount: number;
    subjects: {
      subjectId: string; subjectName: string; subjectCode: string; color: string; teacherName: string | null;
      avg: number | null;
      results: { assessmentId: string; name: string; type: string; score: number; max: number; pct: number; date: string; corrected: boolean }[];
    }[];
    previous: { yearId: string; overall: number | null; subjectCount: number } | null;
    history: { yearId: string; sectionLabel: string; overall: number | null; subjects: { name: string; avg: number | null }[] }[];
  };
  attendance: {
    present: number; absent: number; late: number; excused: number; total: number; rate: number | null;
    ledger: { date: string; status: string; note: string | null; teacher: string | null }[];
  };
  conduct: {
    score: number; band: { label: string; tone: string } | null; active: number; voided: number;
    records: { id: string; date: string; severity: string; severityLabel: string; weight: number; reason: string; recordedBy: string; createdAt: string }[];
    voidedRecords: { id: string; date: string; severity: string; reason: string; voidReason: string | null; status: string }[];
  };
  media: {
    documents: { id: string; title: string; type: string; accessLevel: string; url: string; createdAt: string }[];
    achievements: { id: string; title: string; description: string; icon: string; tier: string; date: string }[];
  };
  years: { yearId: string; name: string; sectionLabel: string; rollNumber: number; isCurrent: boolean }[];
};

export function Dm3StudentProfile({ studentId, yearId }: { studentId: string; yearId?: string }) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [activeYear, setActiveYear] = React.useState(yearId ?? "");
  const [tab, setTab] = React.useState("personal");

  const { data, isLoading, isError, refetch } = useQuery<Profile>({
    queryKey: ["dm-student", studentId, activeYear],
    queryFn: () => api<Profile>(`/api/dm/students/${studentId}${activeYear ? `?yearId=${encodeURIComponent(activeYear)}` : ""}`),
    staleTime: 10_000,
    enabled: !!studentId,
  });

  const save = useMutation({
    mutationFn: (patch: Record<string, unknown>) =>
      api(`/api/dm/students/${studentId}`, { method: "PATCH", body: JSON.stringify(patch) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dm-student", studentId] });
      toast({ title: "Saved" });
    },
    onError: (e: Error) => toast({ title: "Save failed", description: e.message, variant: "destructive" }),
  });

  function field(key: string) {
    return (v: string) => save.mutate({ [key]: v });
  }

  if (isLoading) {
    return (
      <PScreen zone="teal" overline="Director · Student" title="Loading…" icon={UserRound} onBack={() => nav.navigate("dm-students")}>
        <div className="space-y-3">
          <PSkeleton h={110} className="rounded-[28px]" />
          <PSkeleton h={44} className="!rounded-full" />
          <PSkeleton h={280} />
        </div>
      </PScreen>
    );
  }
  if (isError || !data) {
    return (
      <PScreen zone="teal" overline="Director · Student" title="Student" icon={UserRound} onBack={() => nav.navigate("dm-students")}>
        <PCard><PEmpty icon={User} title="Couldn't open this student" hint="The record may not exist in this year." action={<PButton variant="ghost" size="sm" onClick={() => refetch()}>Retry</PButton>} /></PCard>
      </PScreen>
    );
  }

  const s = data.student;
  const e = data.enrollment;
  const a = data.academics;
  const att = data.attendance;
  const con = data.conduct;
  const delta = a.previous?.overall != null && a.overall != null ? Math.round((a.overall - a.previous.overall) * 10) / 10 : null;

  return (
    <PScreen
      zone="teal"
      overline="Director · Student"
      title={s.fullName}
      icon={UserRound}
      onBack={() => nav.navigate("dm-students")}
      backLabel="All students"
      pills={
        <>
          <YearPicker yearId={e.yearId} onChange={setActiveYear} zone="teal" />
          <PChip tone={STATUS_TONE[s.status] ?? "mute"} dot>{s.status}</PChip>
        </>
      }
    >
      {/* ---------- identity hero ---------- */}
      <section className="pc pc--hero p-5 pv-rise" aria-label="Student identity">
        <span className="pc-blob" style={{ width: 170, height: 150, right: "-30px", top: "-50px" }} aria-hidden />
        <div className="relative flex items-center gap-4">
          <PAvatar name={s.fullName} color={s.avatarColor} size="xl" square />
          <div className="min-w-0 flex-1">
            <p className="pv-num text-[11px] font-bold tracking-wide" style={{ color: "var(--ink-2)" }}>{s.id} · {e.sectionLabel} · Roll {String(e.rollNumber).padStart(2, "0")}</p>
            <h2 className="pv-title truncate text-[19px] sm:text-[22px] leading-tight">{s.fullName}</h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <PChip>{s.sex === "F" ? "Female" : "Male"}</PChip>
              {a.overall != null && <PChip tone="info">avg {fmtPct(a.overall)}</PChip>}
              {con.band && <PChip tone={con.band.tone === "success" ? "ok" : con.band.tone === "warning" ? "warn" : con.band.tone === "danger" ? "fix" : "info"}>conduct {con.band.label}</PChip>}
              {e.classTeacher && <PChip tone="mute">Homeroom · {e.classTeacher}</PChip>}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- tabs ---------- */}
      <PTabs
        className="pv-rise-2"
        value={tab}
        onChange={setTab}
        tabs={[
          { key: "personal", label: "Personal", icon: User },
          { key: "academics", label: "Academics", icon: BookOpen, badge: a.subjects.length || undefined },
          { key: "records", label: "Records", icon: IdCard },
          { key: "conduct", label: "Conduct", icon: ShieldAlert, badge: con.active || undefined },
          { key: "report", label: "Report Card", icon: FileText },
          { key: "media", label: "Media", icon: Award, badge: (data.media.documents.length + data.media.achievements.length) || undefined },
        ]}
      />

      {/* ================= PERSONAL ================= */}
      {tab === "personal" && (
        <div className="pv-rise-3 space-y-3">
          <PCard>
            <PSecHead icon={User} title="Identity" hint="tap any field to edit" />
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              <PField label="Full name" value={s.fullName} onSave={field("fullName")} />
              <PField label="Sex" value={s.sex === "F" ? "Female" : "Male"} type="select" options={[{ value: "M", label: "Male" }, { value: "F", label: "Female" }]} onSave={field("sex")} />
              <PField label="Date of birth" value={s.dob ? s.dob.slice(0, 10) : ""} type="date" onSave={(v) => save.mutate({ dob: v || null })} />
              <PField label="Email" value={s.email} onSave={field("email")} mono />
              <PField label="Phone" value={s.phone} onSave={(v) => save.mutate({ phone: v || null })} mono placeholder="—" />
              <PField label="Enrollment status" value={s.status} type="select"
                options={["ACTIVE", "SUSPENDED", "ARCHIVED", "TRANSFERRED", "GRADUATED", "INACTIVE"].map((x) => ({ value: x, label: x }))}
                onSave={field("status")} />
            </div>
          </PCard>
          <PCard>
            <PSecHead icon={Phone} title="Guardian & contact" />
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              <PField label="Guardian name" value={s.guardianName} onSave={(v) => save.mutate({ guardianName: v || null })} placeholder="—" />
              <PField label="Guardian phone" value={s.guardianPhone} onSave={(v) => save.mutate({ guardianPhone: v || null })} mono placeholder="—" />
              <PField label="Emergency contact" value={s.emergencyContact} onSave={(v) => save.mutate({ emergencyContact: v || null })} placeholder="—" />
              <div className="sm:col-span-2 lg:col-span-3">
                <PField label="Address" value={s.address} onSave={(v) => save.mutate({ address: v || null })} placeholder="—" />
              </div>
            </div>
            {s.guardians.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {s.guardians.map((g, i) => (
                  <PChip key={i} tone="mute" title={g.email}>{g.relation} · {g.name}</PChip>
                ))}
              </div>
            )}
          </PCard>
          <PCard tint>
            <PSecHead icon={DoorOpen} title={`Enrollment · ${e.yearId}`} />
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <PField label="Class" value={e.sectionLabel} disabled />
              <PField label="Roll number" value={String(e.rollNumber)} disabled mono />
              <PField label="Room" value={e.room ?? ""} disabled placeholder="—" mono />
              <PField label="Stream" value={e.stream} disabled />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {data.years.map((y) => (
                <PChip key={y.yearId} tone={y.isCurrent ? undefined : "mute"} dot={y.isCurrent} title={`Roll ${y.rollNumber}`}>
                  {y.yearId} · {y.sectionLabel}
                </PChip>
              ))}
            </div>
          </PCard>
        </div>
      )}

      {/* ================= ACADEMICS ================= */}
      {tab === "academics" && (
        <div className="pv-rise-3 space-y-3">
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            <PStat icon={TrendingUp} value={a.overall != null ? fmtPct(a.overall) : "—"} label="Average" sub={a.band ? a.band.label : "no results yet"} />
            <PStat icon={BadgeCheck} value={fmtNum(a.resultCount)} label="Published results" />
            <PStat icon={History} value={a.previous?.overall != null ? fmtPct(a.previous.overall) : "—"} label={`Previous · ${a.previous?.yearId ?? "—"}`} />
            <PStat
              icon={TrendingUp}
              value={delta != null ? `${delta > 0 ? "+" : ""}${delta}%` : "—"}
              label="vs previous year"
              sub={delta != null ? (delta >= 0 ? "improving" : "slipping") : undefined}
            />
          </section>

          {a.subjects.length === 0 ? (
            <PCard><PEmpty icon={BookOpen} title="No subjects yet" hint={`No class-subject assignments found for ${e.sectionLabel} in ${e.yearId}.`} /></PCard>
          ) : (
            <div className="grid gap-2.5 lg:grid-cols-2">
              {a.subjects.map((sub) => <SubjectCard key={sub.subjectId} sub={sub} />)}
            </div>
          )}

          {a.history.length > 0 && (
            <PCard>
              <PSecHead icon={History} title="Year-on-year history" hint="published results, all years" />
              <div className="space-y-1.5">
                {a.history.map((h) => (
                  <div key={h.yearId} className="prow !py-2">
                    <span className="pv-num w-[74px] shrink-0 text-[12px] font-bold">{h.yearId}</span>
                    <span className="text-[12px] font-semibold" style={{ color: "var(--ink-2)" }}>{h.sectionLabel}</span>
                    <span className="flex-1" />
                    <span className="pv-num text-[13px] font-bold">{h.overall != null ? fmtPct(h.overall) : "—"}</span>
                  </div>
                ))}
              </div>
            </PCard>
          )}
        </div>
      )}

      {/* ================= RECORDS ================= */}
      {tab === "records" && (
        <div className="pv-rise-3 space-y-3">
          <PCard>
            <PSecHead icon={IdCard} title="Identifiers" hint="the school's book of record" />
            <div className="grid gap-2.5 sm:grid-cols-2">
              <PField label="Student code (permanent)" value={s.id} disabled mono />
              <PField label="Enrolled since" value={fmtDate(s.createdAt)} disabled mono />
              <PField label="Account email" value={s.email} onSave={field("email")} mono />
              <AccessCodeField userId={s.userId} code={s.accessCode} onDone={() => refetch()} />
            </div>
          </PCard>
          <PCard>
            <PSecHead icon={CalendarDays} title="Enrollment ledger" />
            <div className="space-y-1">
              {data.years.map((y) => (
                <div key={y.yearId} className="prow !py-2">
                  <span className="pgem pgem--sm"><CalendarDays className="h-[13px] w-[13px]" strokeWidth={2.2} /></span>
                  <span className="pv-num w-[70px] shrink-0 text-[12px] font-bold">{y.yearId}</span>
                  <span className="text-[12px] font-semibold" style={{ color: "var(--ink-2)" }}>{y.sectionLabel}</span>
                  <span className="flex-1" />
                  <PChip tone="mute">Roll {String(y.rollNumber).padStart(2, "0")}</PChip>
                  {y.isCurrent && <PChip tone="ok">current</PChip>}
                </div>
              ))}
            </div>
          </PCard>
        </div>
      )}

      {/* ================= CONDUCT & ATTENDANCE ================= */}
      {tab === "conduct" && (
        <div className="pv-rise-3 space-y-3">
          <ConductTotals con={con} att={att} />

          <QuickIncidentCard studentId={s.id} studentName={s.fullName} onSaved={() => refetch()} />

          <PCard>
            <PSecHead icon={ShieldAlert} title="Incident history" hint={`${con.active} active · ${con.voided} voided`} />
            {con.records.length === 0 && con.voidedRecords.length === 0 ? (
              <PEmpty icon={ShieldAlert} title="Clean record" hint="No conduct ticks this year." />
            ) : (
              <div className="pv-scroll max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
                {con.records.map((r) => (
                  <ConductRow key={r.id} rec={r} onSaved={() => refetch()} />
                ))}
                {con.voidedRecords.map((r) => (
                  <div key={r.id} className="prow !py-2 opacity-55" title={`Voided: ${r.voidReason ?? ""}`}>
                    <span className="pgem pgem--sm opacity-60"><ShieldAlert className="h-[13px] w-[13px]" strokeWidth={2.2} /></span>
                    <span className="pv-num shrink-0 text-[10.5px] font-bold">{fmtDate(r.date)}</span>
                    <span className="pp pp--mute !h-[20px] !text-[9px] shrink-0">voided</span>
                    <span className="min-w-0 flex-1 truncate text-[12px] font-semibold">{r.reason}</span>
                  </div>
                ))}
              </div>
            )}
          </PCard>

          <PCard>
            <PSecHead icon={ClipboardCheck} title="Attendance ledger" hint={`${fmtNum(att.total)} days · ${att.rate != null ? fmtPct(att.rate) : "—"} rate`} />
            {att.ledger.length === 0 ? (
              <PEmpty icon={ClipboardCheck} title="No entries" hint="The daily register has not recorded this student yet." />
            ) : (
              <div className="pv-scroll max-h-[300px] space-y-0.5 overflow-y-auto pr-1">
                {att.ledger.slice(0, 40).map((l, i) => (
                  <div key={i} className="prow !py-1.5" title={l.note ?? undefined}>
                    <span className="pv-num w-[86px] shrink-0 text-[11px] font-bold">{fmtDate(l.date)}</span>
                    <span className={cn("pp !h-[20px] !text-[9px]", l.status === "PRESENT" ? "pp--ok" : l.status === "LATE" ? "pp--warn" : l.status === "ABSENT" ? "pp--fix" : "pp--info")}>{l.status}</span>
                    {l.note && <span className="min-w-0 flex-1 truncate text-[11.5px] font-semibold" style={{ color: "var(--ink-2)" }}>{l.note}</span>}
                    {l.teacher && <span className="ml-auto shrink-0 pv-num text-[10px]" style={{ color: "var(--ink-3)" }}>{l.teacher}</span>}
                  </div>
                ))}
              </div>
            )}
          </PCard>
        </div>
      )}

      {/* ================= REPORT CARD ================= */}
      {tab === "report" && <ReportCardTab data={data} />}

      {/* ================= MEDIA ================= */}
      {tab === "media" && (
        <div className="pv-rise-3 space-y-3">
          <PCard>
            <PSecHead icon={Award} title="Achievements" hint="commendations & medals" />
            {data.media.achievements.length === 0 ? (
              <PEmpty icon={Medal} title="No achievements yet" hint="Commendations appear here and on the public profile." />
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {data.media.achievements.map((ach) => (
                  <div key={ach.id} className="pc pc--tray flex items-center gap-3 p-3">
                    <span className="pgem pgem--sm" style={{ color: ach.tier === "GOLD" ? "#a16207" : ach.tier === "SILVER" ? "#526073" : "#b45309" }}>
                      <Medal className="h-[14px] w-[14px]" strokeWidth={2.2} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-bold">{ach.title}</p>
                      <p className="pv-num text-[10px]" style={{ color: "var(--ink-3)" }}>{fmtDate(ach.date)} · {ach.tier}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </PCard>
          <PCard>
            <PSecHead icon={FileText} title="Documents" hint="private attachments — never in the public gallery" />
            {data.media.documents.length === 0 ? (
              <PEmpty icon={FileText} title="No documents" hint="Transcripts, letters and certificates attach through the student's workspace." />
            ) : (
              <div className="space-y-1">
                {data.media.documents.map((d) => (
                  <a key={d.id} href={d.url} className="prow" target="_blank" rel="noreferrer">
                    <span className="pgem pgem--sm"><FileText className="h-[13px] w-[13px]" strokeWidth={2.2} /></span>
                    <span className="min-w-0 flex-1 truncate text-[12.5px] font-bold">{d.title}</span>
                    <PChip tone="mute">{d.type}</PChip>
                    <PChip>{d.accessLevel}</PChip>
                  </a>
                ))}
              </div>
            )}
          </PCard>
        </div>
      )}
    </PScreen>
  );
}

/* ---------- PStat re-import guard (small local copy) ---------- */
function PStat(p: { icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; value: React.ReactNode; label: string; sub?: React.ReactNode }) {
  return (
    <div className="pc pstat">
      <span className="pgem pgem--sm mb-1.5"><p.icon className="h-[14px] w-[14px]" strokeWidth={2.2} /></span>
      <b className="pstat-num">{p.value}</b>
      <span className="pstat-label">{p.label}</span>
      {p.sub != null && <span className="pstat-sub">{p.sub}</span>}
    </div>
  );
}

/* ================= subject card (academics) ================= */
function SubjectCard({ sub }: { sub: Profile["academics"]["subjects"][number] }) {
  const [open, setOpen] = React.useState(false);
  return (
    <PCard className="!p-4">
      <button className="flex w-full items-center gap-3 text-left" onClick={() => setOpen(!open)} aria-expanded={open} type="button">
        <span className="pgem" style={{ ["--z" as string]: sub.color, ["--z-hi" as string]: sub.color, ["--z-deep" as string]: sub.color }}>
          <BookOpen className="h-[16px] w-[16px]" strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-bold">{sub.subjectName}</p>
          <p className="truncate pv-num text-[10px]" style={{ color: "var(--ink-3)" }}>{sub.teacherName ?? "unassigned"} · {sub.results.length} results</p>
        </div>
        <span className="pv-num text-[15px] font-bold" style={{ color: "var(--ink)" }}>{sub.avg != null ? fmtPct(sub.avg) : "—"}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform", open && "rotate-180")} style={{ color: "var(--ink-3)" }} strokeWidth={2.4} />
      </button>
      {sub.avg != null && (
        <div className="pmeter mt-2.5"><span style={{ width: `${Math.min(100, sub.avg)}%`, ["--z" as string]: sub.color }} /></div>
      )}
      {open && (
        <ul className="mt-2 space-y-0.5">
          {sub.results.map((r) => (
            <li key={r.assessmentId} className="prow !py-1.5">
              <span className="pv-num w-[74px] shrink-0 text-[10px]" style={{ color: "var(--ink-3)" }}>{fmtDate(r.date).slice(0, 6)}</span>
              <span className="min-w-0 flex-1 truncate text-[12px] font-semibold">{r.name}</span>
              {r.corrected && <PChip tone="warn" className="!h-[18px] !text-[8.5px]">corrected</PChip>}
              <PChip tone="mute" className="!h-[18px] !text-[8.5px]">{r.type}</PChip>
              <span className="pv-num shrink-0 text-[11.5px] font-bold">{r.score}/{r.max}</span>
              <span className="pv-num w-[46px] shrink-0 text-right text-[11.5px] font-bold" style={{ color: "var(--z)" }}>{fmtPct(r.pct)}</span>
            </li>
          ))}
          {sub.results.length === 0 && <p className="py-2 text-center text-[11.5px] font-semibold" style={{ color: "var(--ink-3)" }}>No published results.</p>}
        </ul>
      )}
    </PCard>
  );
}

/* ================= conduct totals with popovers ================= */
function ConductTotals({ con, att }: { con: Profile["conduct"]; att: Profile["attendance"] }) {
  return (
    <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      <StatusPod label="Late" value={fmtNum(att.late)} tone="warn" rows={att.ledger.filter((l) => l.status === "LATE").map((l) => ({ date: l.date, text: l.note ?? "No note", by: l.teacher }))} />
      <StatusPod label="Absent" value={fmtNum(att.absent)} tone="fix" rows={att.ledger.filter((l) => l.status === "ABSENT").map((l) => ({ date: l.date, text: l.note ?? "No note", by: l.teacher }))} />
      <StatusPod label="Incidents" value={fmtNum(con.active)} tone="info" rows={con.records.map((r) => ({ date: r.date, text: `${r.severityLabel}: ${r.reason}`, by: r.recordedBy }))} />
      <div className="pc pstat">
        <span className="pgem pgem--sm mb-1.5"><BadgeCheck className="h-[14px] w-[14px]" strokeWidth={2.2} /></span>
        <b className="pstat-num">{fmtNum(con.score)}</b>
        <span className="pstat-label">Conduct score</span>
        <span className="pstat-sub">{con.band?.label ?? "—"}</span>
      </div>
    </section>
  );
}

function StatusPod({ label, value, tone, rows }: { label: string; value: string; tone: "warn" | "fix" | "info"; rows: { date: string; text: string; by: string | null }[] }) {
  return (
    <PopoverRoot>
      <PopoverTrigger asChild>
        <button className="pc pstat" aria-label={`${label}: ${value} — show reasons`}>
          <span className="pgem pgem--sm mb-1.5"><PenLine className="h-[14px] w-[14px]" strokeWidth={2.2} /></span>
          <b className="pstat-num">{value}</b>
          <span className="pstat-label">{label}</span>
          {rows.length > 0 && <span className="pstat-sub">view reasons</span>}
        </button>
      </PopoverTrigger>
              <PopoverContent sideOffset={8} className="pmenu z-50 w-[300px]" style={{ color: "var(--ink)" }}>
          <p className="pf-label px-2.5 pt-1.5 pb-1">{label} — {rows.length} entr{rows.length === 1 ? "y" : "ies"}</p>
          <div className="pv-scroll max-h-[240px] overflow-y-auto px-1.5 pb-1.5">
            {rows.length === 0 && <p className="px-2.5 py-2 text-[12px] font-semibold" style={{ color: "var(--ink-3)" }}>None recorded.</p>}
            {rows.map((r, i) => (
              <div key={i} className="prow !py-1.5 !px-2">
                <span className={cn("pp !h-[18px] !text-[8.5px] shrink-0", `pp--${tone}`)}>{fmtDate(r.date).slice(0, 6)}</span>
                <span className="min-w-0 flex-1 text-[11.5px] font-semibold leading-snug">{r.text}</span>
                {r.by && <span className="pv-num shrink-0 text-[9px]" style={{ color: "var(--ink-3)" }}>{r.by.split(" ").slice(-1)[0]}</span>}
              </div>
            ))}
          </div>
        </PopoverContent>
          </PopoverRoot>
  );
}

/* ================= quick incident recorder ================= */
function QuickIncidentCard({ studentId, studentName, onSaved }: { studentId: string; studentName: string; onSaved: () => void }) {
  const { toast } = useToast();
  const [date, setDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [severity, setSeverity] = React.useState("MINOR");
  const [reason, setReason] = React.useState("");
  const [adminNote, setAdminNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [done, setDone] = React.useState(0);

  async function record() {
    if (reason.trim().length < 3) { toast({ title: "A written reason is required (3–240 chars)", variant: "destructive" }); return; }
    setBusy(true);
    try {
      await api("/api/admin/conduct", { method: "POST", body: JSON.stringify({ studentId, date, severity, reason, adminNote: adminNote || undefined }) });
      toast({ title: "Incident recorded", description: `${severity.toLowerCase()} · ${studentName.split(" ")[0]}` });
      setReason(""); setAdminNote(""); setDone((n) => n + 1);
      onSaved();
    } catch (err) {
      toast({ title: "Could not record", description: (err as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <PCard tint>
      <PSecHead icon={PenLine} title="Quick record" hint="stays open — record several in a row" right={done > 0 ? <PChip tone="ok">{done} recorded</PChip> : undefined} />
      <div className="grid gap-2.5 sm:grid-cols-[132px_150px_1fr]">
        <div>
          <label className="pf-label" htmlFor="qi-date">Date</label>
          <input id="qi-date" className="pf" type="date" max={new Date().toISOString().slice(0, 10)} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="pf-label" htmlFor="qi-sev">Severity</label>
          <select id="qi-sev" className="pf" value={severity} onChange={(e) => setSeverity(e.target.value)}>
            <option value="MINOR">Minor</option>
            <option value="MODERATE">Moderate</option>
            <option value="MAJOR">Major</option>
            <option value="SEVERE">Severe</option>
          </select>
        </div>
        <div>
          <label className="pf-label" htmlFor="qi-reason">Written reason (required)</label>
          <input id="qi-reason" className="pf" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What happened — shown on the report card" />
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap items-end gap-2.5">
        <div className="min-w-[180px] flex-1">
          <label className="pf-label" htmlFor="qi-note">Internal note (optional)</label>
          <input id="qi-note" className="pf" value={adminNote} onChange={(e) => setAdminNote(e.target.value)} placeholder="Never shown to students or guardians" />
        </div>
        <PButton icon={ShieldAlert} onClick={record} busy={busy} className="!min-h-[42px]">Record incident</PButton>
      </div>
    </PCard>
  );
}

/* ================= conduct history row ================= */
function ConductRow({ rec, onSaved }: { rec: Profile["conduct"]["records"][number]; onSaved: () => void }) {
  const { toast } = useToast();
  const [editOpen, setEditOpen] = React.useState(false);
  const [voidOpen, setVoidOpen] = React.useState(false);
  const [reason, setReason] = React.useState(rec.reason);
  const [severity, setSeverity] = React.useState(rec.severity);
  const [date, setDate] = React.useState(rec.date.slice(0, 10));
  const [voidReason, setVoidReason] = React.useState("");
  const [auditNote, setAuditNote] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function saveEdit() {
    setBusy(true);
    try {
      await api("/api/admin/conduct", {
        method: "PATCH",
        body: JSON.stringify({ id: rec.id, action: "edit", date, severity, reason, auditNote }),
      });
      toast({ title: "Incident corrected" });
      setEditOpen(false);
      onSaved();
    } catch (e) {
      toast({ title: "Correction failed", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  async function doVoid() {
    setBusy(true);
    try {
      await api("/api/admin/conduct", { method: "PATCH", body: JSON.stringify({ id: rec.id, action: "void", voidReason }) });
      toast({ title: "Incident voided", description: "History is never erased — it stays marked as voided." });
      setVoidOpen(false);
      onSaved();
    } catch (e) {
      toast({ title: "Void failed", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <>
      <div className="prow !py-2">
        <span className="pgem pgem--sm shrink-0"><ShieldAlert className="h-[13px] w-[13px]" strokeWidth={2.2} /></span>
        <span className="pv-num w-[80px] shrink-0 text-[10.5px] font-bold">{fmtDate(rec.date).slice(0, 6)}</span>
        <span className={cn("pp !h-[20px] !text-[9px] shrink-0", SEVERITY_TONE[rec.severity] === "fix" ? "pp--fix" : "pp--warn")}>{rec.severityLabel}</span>
        <span className="min-w-0 flex-1 truncate text-[12px] font-semibold" title={rec.reason}>{rec.reason}</span>
        <span className="pv-num hidden sm:block shrink-0 text-[9.5px]" style={{ color: "var(--ink-3)" }}>{rec.recordedBy.split(" ").slice(-1)[0]}</span>
        <button className="pbtn pbtn--ghost pbtn--sm !min-h-[26px]" onClick={() => setEditOpen(true)} type="button">Edit</button>
        <button className="pbtn pbtn--sm !min-h-[26px] pz--coral" onClick={() => setVoidOpen(true)} type="button" title="Void — keeps the audit trail">Void</button>
      </div>

      <PGlassDialog open={editOpen} onOpenChange={setEditOpen} title="Correct incident" icon={PenLine} zone="honey">
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label className="pf-label" htmlFor="ce-date">Date</label>
            <input id="ce-date" className="pf" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label className="pf-label" htmlFor="ce-sev">Severity</label>
            <select id="ce-sev" className="pf" value={severity} onChange={(e) => setSeverity(e.target.value)}>
              <option value="MINOR">Minor</option>
              <option value="MODERATE">Moderate</option>
              <option value="MAJOR">Major</option>
              <option value="SEVERE">Severe</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="pf-label" htmlFor="ce-reason">Reason</label>
            <input id="ce-reason" className="pf" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="pf-label" htmlFor="ce-note">Audit note (required)</label>
            <input id="ce-note" className="pf" value={auditNote} onChange={(e) => setAuditNote(e.target.value)} placeholder="Why is this being corrected?" />
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <PButton variant="ghost" onClick={() => setEditOpen(false)}>Cancel</PButton>
          <PButton onClick={saveEdit} busy={busy}>Save correction</PButton>
        </div>
      </PGlassDialog>

      <PGlassDialog open={voidOpen} onOpenChange={setVoidOpen} title="Void this incident?" icon={ShieldAlert} zone="coral">
        <p className="mb-3 text-[12.5px] font-semibold" style={{ color: "var(--ink-2)" }}>
          Voiding keeps the record for audit but removes it from the score and report card. A reason is mandatory.
        </p>
        <label className="pf-label" htmlFor="vr-input">Void reason (required)</label>
        <input id="vr-input" className="pf" value={voidReason} onChange={(e) => setVoidReason(e.target.value)} placeholder="Recorded in the audit log" />
        <div className="mt-4 flex justify-end gap-2">
          <PButton variant="ghost" onClick={() => setVoidOpen(false)}>Cancel</PButton>
          <PButton variant="danger" onClick={doVoid} busy={busy}>Void incident</PButton>
        </div>
      </PGlassDialog>
    </>
  );
}

/* ================= report card tab ================= */
function ReportCardTab({ data }: { data: Profile }) {
  const a = data.academics;
  const con = data.conduct;
  const att = data.attendance;
  const delta = a.previous?.overall != null && a.overall != null ? Math.round((a.overall - a.previous.overall) * 10) / 10 : null;

  return (
    <div className="pv-rise-3 space-y-3">
      <section className="pc pc--tint p-5">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <p className="pf-label !mb-1">Overall average</p>
            <p className="pv-num pv-title text-[34px] leading-none">{a.overall != null ? fmtPct(a.overall) : "—"}</p>
            {a.band && <PChip tone="info" className="mt-1.5">{a.band.label}</PChip>}
          </div>
          <div className="h-12 w-px" style={{ background: "var(--hair)" }} aria-hidden />
          <div>
            <p className="pf-label !mb-1">Conduct</p>
            <p className="pv-num pv-title text-[34px] leading-none">{fmtNum(con.score)}</p>
            {con.band && <PChip tone={con.band.tone === "success" ? "ok" : con.band.tone === "warning" ? "warn" : con.band.tone === "danger" ? "fix" : "info"} className="mt-1.5">{con.band.label}</PChip>}
          </div>
          <div className="h-12 w-px" style={{ background: "var(--hair)" }} aria-hidden />
          <div>
            <p className="pf-label !mb-1">Attendance rate</p>
            <p className="pv-num pv-title text-[34px] leading-none">{att.rate != null ? fmtPct(att.rate) : "—"}</p>
            <PChip tone="mute" className="mt-1.5">{fmtNum(att.total)} school days</PChip>
          </div>
          {delta != null && (
            <div className="ml-auto">
              <PChip tone={delta >= 0 ? "ok" : "warn"}>{delta >= 0 ? "▲" : "▼"} {Math.abs(delta)}% vs {a.previous?.yearId}</PChip>
            </div>
          )}
        </div>
      </section>

      <PCard>
        <PSecHead icon={BookOpen} title="Subjects" hint="published results · school grading rules" />
        <div className="space-y-1">
          {a.subjects.map((sub) => (
            <div key={sub.subjectId} className="prow !py-2">
              <span className="pgem pgem--sm" style={{ ["--z" as string]: sub.color, ["--z-hi" as string]: sub.color, ["--z-deep" as string]: sub.color }}>
                <BookOpen className="h-[13px] w-[13px]" strokeWidth={2.2} />
              </span>
              <span className="min-w-0 flex-1 truncate text-[12.5px] font-bold">{sub.subjectName}</span>
              <div className="pmeter w-[86px] shrink-0 hidden sm:block"><span style={{ width: `${Math.min(100, sub.avg ?? 0)}%`, ["--z" as string]: sub.color }} /></div>
              <span className="pv-num w-[52px] shrink-0 text-right text-[13px] font-bold">{sub.avg != null ? fmtPct(sub.avg) : "—"}</span>
            </div>
          ))}
          {a.subjects.length === 0 && <PEmpty icon={BookOpen} title="No subjects" hint="Nothing published for this class yet." />}
        </div>
      </PCard>

      <PCard tint>
        <PSecHead icon={ShieldAlert} title="Conduct" hint="reported as its own category — never mixed with academics" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <ConductStat label="Late arrivals" value={fmtNum(att.late)} />
          <ConductStat label="Absences" value={fmtNum(att.absent)} />
          <ConductStat label="Incidents" value={fmtNum(con.active)} />
          <ConductStat label="Conduct score" value={fmtNum(con.score)} />
        </div>
        {con.records.length > 0 && (
          <div className="mt-3 space-y-0.5">
            <p className="pf-label">Incident reasons — tap to read</p>
            {con.records.slice(0, 6).map((r) => (
              <div key={r.id} className="prow !py-1.5">
                <span className="pv-num w-[80px] shrink-0 text-[10.5px] font-bold">{fmtDate(r.date).slice(0, 6)}</span>
                <span className={cn("pp !h-[20px] !text-[9px] shrink-0", SEVERITY_TONE[r.severity] === "fix" ? "pp--fix" : "pp--warn")}>{r.severityLabel}</span>
                <span className="min-w-0 flex-1 truncate text-[12px] font-semibold" title={r.reason}>{r.reason}</span>
              </div>
            ))}
          </div>
        )}
      </PCard>
    </div>
  );
}

function ConductStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="pc pc--tray pstat !p-[13px]">
      <b className="pstat-num !text-[19px]">{value}</b>
      <span className="pstat-label">{label}</span>
    </div>
  );
}

/* ================= access code management ================= */
function AccessCodeField({ userId, code, onDone }: { userId: string | null; code: string | null; onDone: () => void }) {
  const { toast } = useToast();
  const [busy, setBusy] = React.useState(false);

  async function rotate(action: "rotate" | "revoke") {
    if (!userId) return;
    setBusy(true);
    try {
      await api("/api/admin/codes", { method: "PATCH", body: JSON.stringify({ userId, action }) });
      toast({ title: action === "rotate" ? "Access code rotated" : "Access code revoked" });
      onDone();
    } catch (e) {
      toast({ title: "Failed", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <div className="pc pc--tray px-3.5 py-2.5">
      <p className="pf-label !mb-1">Access code</p>
      <div className="flex items-center gap-2">
        <p className="pv-num flex-1 truncate text-[13px] font-bold">{code ?? "—"}</p>
        {userId && code && <PButton size="sm" variant="ghost" onClick={() => rotate("rotate")} busy={busy}>Rotate</PButton>}
        {userId && code && <PButton size="sm" variant="ghost" onClick={() => rotate("revoke")} busy={busy} title="Revoke">Revoke</PButton>}
        {userId && !code && <PButton size="sm" onClick={() => rotate("rotate")} busy={busy}>Issue code</PButton>}
      </div>
    </div>
  );
}
