"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award, CalendarDays, ChevronLeft, ClipboardCheck, FileText, IdCard, Mail, MapPin,
  Medal, Phone, PlusCircle, Printer, Save, ShieldAlert, TrendingUp, UserRound, Users, X,
} from "lucide-react";
import { RadialBar, RadialBarChart, ResponsiveContainer, PolarAngleAxis } from "recharts";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import {
  DmAvatar, DmButton, DmCard, DmEmpty, DmError, DmField, DmGem, DmPill, DmScreen, DmSectionHead,
  DmSkeleton, DmTabs, SEVERITY_TONE, STATUS_TONE, fmtDate, fmtPct,
} from "./dm-kit";
import { DmYearPicker } from "./dm-year-picker";

/* ============================================================
   DM STUDENT PROFILE — the complete dossier, six tabs:
   Personal · Academics · Records · Conduct · Report Card · Media
   Everything editable inline; every write confirmed by the
   backend before the UI settles.
   ============================================================ */

type Profile = {
  student: {
    id: string; fullName: string; sex: "M" | "F"; dob: string | null; phone: string | null;
    emergencyContact: string | null; status: string; email: string | null; avatarColor: string | null;
    accessCode: string | null; guardianName: string | null; guardianPhone: string | null; address: string | null;
    createdAt: string;
    guardians: { name: string; email: string; relation: string }[];
  };
  enrollment: {
    yearId: string; sectionId: string; sectionLabel: string; gradeLevel: number; stream: string;
    rollNumber: number; room: string | null; classTeacher: string | null;
  };
  academics: {
    overall: number | null;
    band: string | null;
    resultCount: number;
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
    score: number; band: { label: string; tone: string };
    active: number; voided: number;
    records: { id: string; date: string; severity: string; severityLabel: string; weight: number; reason: string; recordedBy: string; createdAt: string }[];
    voidedRecords: { id: string; date: string; severity: string; reason: string; voidReason: string | null; status: string }[];
  };
  media: {
    documents: { id: string; title: string; type: string; accessLevel: string; url: string; createdAt: string }[];
    achievements: { id: string; title: string; description: string; icon: string; tier: string; date: string }[];
  };
  years: { yearId: string; name: string; sectionLabel: string; rollNumber: number; isCurrent: boolean }[];
};

const TABS = [
  { key: "personal", label: "Personal", icon: UserRound },
  { key: "academics", label: "Academics", icon: TrendingUp },
  { key: "records", label: "Records", icon: IdCard },
  { key: "conduct", label: "Conduct", icon: ClipboardCheck },
  { key: "report", label: "Report Card", icon: FileText },
  { key: "media", label: "Media", icon: Medal },
] as const;

export function DmStudentProfile({ studentId, yearId: initialYear }: { studentId: string; yearId?: string }) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [yearId, setYearId] = React.useState(initialYear ?? "");
  const [tab, setTab] = React.useState<string>("personal");

  const { data, isLoading, isError, refetch } = useQuery<Profile>({
    queryKey: ["dm-student", studentId, yearId],
    queryFn: () => api<Profile>(`/api/dm/students/${studentId}${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`),
    retry: false,
  });
  const { data: yr } = useQuery<{ years: { id: string; name: string; isCurrent: boolean }[] }>({
    queryKey: ["dm-years-quick"],
    queryFn: () => api("/api/dm/years"),
    staleTime: 60_000,
  });

  /* effective year: explicit choice, else the student's live enrollment */
  const activeYear = yearId || data?.enrollment.yearId || "";

  const save = useMutation({
    mutationFn: (patch: Record<string, unknown>) =>
      api(`/api/dm/students/${studentId}`, { method: "PATCH", body: JSON.stringify(patch) }),
    onSuccess: (_d, patch) => {
      qc.invalidateQueries({ queryKey: ["dm-student", studentId] });
      qc.invalidateQueries({ queryKey: ["dm-students"] });
      toast({ title: "Saved", description: `${Object.keys(patch).join(", ")} updated.` });
    },
    onError: (e: Error) => toast({ title: "Save failed", description: e.message, variant: "destructive" }),
  });

  if (isError) {
    return (
      <DmScreen zone="teal" overline="Students" title="Student" icon={Users} onBack={() => nav.navigate("dm-students")}>
        <DmError onRetry={refetch} message="This student has no enrollment in the selected year, or could not load." />
      </DmScreen>
    );
  }

  const s = data?.student;

  return (
    <DmScreen
      zone="teal"
      overline={`Students · ${data?.enrollment.sectionLabel ?? "…"}`}
      title={s?.fullName ?? "Student"}
      icon={Users}
      onBack={() => nav.navigate("dm-students", yearId ? { focus: undefined } : undefined)}
      backLabel="Back to roster"
      pills={
        <>
          <DmYearPicker
            years={(yr?.years ?? []).map((y) => ({ id: y.id, name: y.name, isCurrent: y.isCurrent }))}
            value={activeYear}
            onChange={setYearId}
            disabled={(yr?.years ?? []).length === 0 && isLoading}
          />
          {s && <DmPill tone={STATUS_TONE[s.status] ?? "mute"} dot>{s.status}</DmPill>}
        </>
      }
    >
      {/* ---------- identity hero ---------- */}
      <section className="dmc dmc--hero flex items-center gap-4 p-4 sm:p-5 dmv-rise">
        {isLoading ? <DmSkeleton h={56} w={56} className="!rounded-[20px]" /> : (
          <DmAvatar name={s?.fullName ?? "?"} color={s?.avatarColor} size="lg" />
        )}
        <div className="min-w-0 flex-1">
          <p className="dmv-num text-[10px] font-bold tracking-[0.14em] text-[color:var(--dmc-ink3)]">{s?.id ?? "…"}</p>
          <h2 className="dmv-title truncate text-[19px] leading-tight text-[color:var(--dmc-ink)] sm:text-[22px]">{s?.fullName ?? "…"}</h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <DmPill>{data?.enrollment.sectionLabel ?? "—"}</DmPill>
            <DmPill tone="mute">#{data?.enrollment.rollNumber ?? "—"}</DmPill>
            {data?.enrollment.classTeacher && <DmPill tone="info">{data.enrollment.classTeacher}</DmPill>}
          </div>
        </div>
        <div className="hidden sm:flex flex-col items-end gap-2">
          <DmPill tone="mute">{s?.sex === "F" ? "Female" : "Male"}</DmPill>
          <DmPill tone="ok">{data?.conduct.band.label ?? "—"}</DmPill>
        </div>
      </section>

      {/* ---------- tabs ---------- */}
      <DmTabs tabs={TABS.map((t) => ({ key: t.key, label: t.label, icon: t.icon }))} value={tab} onChange={setTab} className="dmv-rise-2" />

      {isLoading && <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <DmSkeleton key={i} h={92} />)}</div>}

      {/* ============ PERSONAL ============ */}
      {tab === "personal" && s && (
        <section className="grid gap-3 dmv-rise-2">
          <DmCard>
            <DmSectionHead icon={UserRound} title="Identity" hint="tap any field to edit" />
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              <DmField label="Full name" value={s.fullName} onSave={(v) => save.mutate({ fullName: v })} />
              <DmField label="Sex" value={s.sex === "F" ? "Female" : "Male"} type="select"
                options={[{ value: "M", label: "Male" }, { value: "F", label: "Female" }]}
                onSave={(v) => save.mutate({ sex: v })} />
              <DmField label="Date of birth" value={s.dob ? s.dob.slice(0, 10) : ""} type="date" placeholder="Add DOB" onSave={(v) => save.mutate({ dob: v || null })} />
              <DmField label="Email" value={s.email} placeholder="Set email" onSave={(v) => save.mutate({ email: v })} />
              <DmField label="Phone" value={s.phone} placeholder="Add phone" onSave={(v) => save.mutate({ phone: v })} />
              <DmField label="Status" value={s.status} type="select"
                options={["ACTIVE", "SUSPENDED", "ARCHIVED", "TRANSFERRED", "GRADUATED", "INACTIVE"].map((x) => ({ value: x, label: x }))}
                onSave={(v) => save.mutate({ status: v })} />
            </div>
          </DmCard>

          <DmCard>
            <DmSectionHead icon={Users} title="Guardian & home" />
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              <DmField label="Guardian" value={s.guardianName} placeholder="Guardian name" onSave={(v) => save.mutate({ guardianName: v })} />
              <DmField label="Guardian phone" value={s.guardianPhone} placeholder="+251…" onSave={(v) => save.mutate({ guardianPhone: v })} />
              <DmField label="Emergency contact" value={s.emergencyContact} placeholder="Name · phone" onSave={(v) => save.mutate({ emergencyContact: v })} />
              <div className="sm:col-span-2 lg:col-span-3">
                <DmField label="Address" value={s.address} placeholder="Neighbourhood, city" onSave={(v) => save.mutate({ address: v })} />
              </div>
            </div>
            {s.guardians.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {s.guardians.map((g) => (
                  <DmPill key={g.email} tone="info" title={g.email}>{g.relation}: {g.name}</DmPill>
                ))}
              </div>
            )}
          </DmCard>

          <DmCard>
            <DmSectionHead icon={Phone} title="Enrollment" />
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <DmField label="Section" value={data.enrollment.sectionLabel} disabled />
              <DmField label="Roll number" value={`#${data.enrollment.rollNumber}`} disabled mono />
              <DmField label="Room" value={data.enrollment.room ?? "—"} disabled />
              <DmField label="Stream" value={data.enrollment.stream} disabled />
            </div>
            {save.isPending && <p className="mt-2 text-[11px] font-bold text-[color:var(--z)]">Saving…</p>}
          </DmCard>
        </section>
      )}

      {/* ============ ACADEMICS ============ */}
      {tab === "academics" && data && (
        <section className="grid gap-3 dmv-rise-2 lg:grid-cols-[300px_1fr]">
          <DmCard className="flex flex-col gap-4">
            <div className="relative h-[150px] w-full">
              {data.academics.overall != null ? (
                <ResponsiveContainer width="100%" height="100%">
                  <RadialBarChart data={[{ v: data.academics.overall, fill: "var(--z)" }]} innerRadius="72%" outerRadius="100%" startAngle={90} endAngle={-270}>
                    <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                    <RadialBar dataKey="v" cornerRadius={14} background={{ fill: "color-mix(in srgb, var(--z) 12%, transparent)" }} />
                  </RadialBarChart>
                </ResponsiveContainer>
              ) : (
                <div className="grid h-full place-items-center text-[12px] font-semibold text-[color:var(--dmc-ink3)]">No results yet</div>
              )}
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <div className="text-center">
                  <p className="dmv-num dmv-title text-[26px] leading-none text-[color:var(--dmc-ink)]">{data.academics.overall != null ? fmtPct(data.academics.overall) : "—"}</p>
                  <p className="mt-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-[color:var(--dmc-ink3)]">{data.academics.band ?? "average"}</p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="dmc dmc--flat dmc--sq !rounded-xl px-3 py-2.5 text-center">
                <p className="dmv-num text-[17px] leading-none text-[color:var(--dmc-ink)]">{data.academics.subjects.filter((x) => x.results.length).length}</p>
                <p className="mt-1 text-[8.5px] font-bold uppercase tracking-[0.1em] text-[color:var(--dmc-ink3)]">subjects</p>
              </div>
              <div className="dmc dmc--flat dmc--sq !rounded-xl px-3 py-2.5 text-center">
                <p className="dmv-num text-[17px] leading-none text-[color:var(--dmc-ink)]">{data.academics.resultCount}</p>
                <p className="mt-1 text-[8.5px] font-bold uppercase tracking-[0.1em] text-[color:var(--dmc-ink3)]">results</p>
              </div>
            </div>
            {data.academics.previous && data.academics.previous.overall != null && (
              <div className="dmc dmc--flat dmc--sq p-3 text-center">
                <p className="dmv-eyebrow">vs {data.academics.previous.yearId}</p>
                <p className="dmv-num mt-1 text-[15px] text-[color:var(--dmc-ink)]">
                  {data.academics.overall != null && (
                    <>
                      {data.academics.overall > data.academics.previous.overall ? "▲" : data.academics.overall < data.academics.previous.overall ? "▼" : "="}{" "}
                      {fmtPct(Math.abs(Math.round((data.academics.overall - data.academics.previous.overall) * 10) / 10))}
                    </>
                  )}
                </p>
              </div>
            )}
          </DmCard>

          <div className="space-y-2.5">
            {data.academics.subjects.filter((x) => x.results.length).length === 0 && (
              <DmEmpty icon={TrendingUp} title="No published results" hint={`Nothing has been published for this student in ${activeYear}.`} />
            )}
            {data.academics.subjects.filter((x) => x.results.length).map((sub) => (
              <SubjectCard key={sub.subjectId} sub={sub} />
            ))}
            {data.academics.history.filter((h) => h.overall != null).length > 0 && (
              <DmCard>
                <DmSectionHead icon={CalendarDays} title="Previous years" />
                <div className="space-y-1">
                  {data.academics.history.filter((h) => h.overall != null).map((h) => (
                    <div key={h.yearId} className="dmr !min-h-[44px]">
                      <DmPill tone="mute" className="shrink-0">{h.yearId}</DmPill>
                      <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-[color:var(--dmc-ink2)]">{h.sectionLabel}</span>
                      <span className="dmv-num text-[13px] font-bold text-[color:var(--dmc-ink)]">{fmtPct(h.overall)}</span>
                    </div>
                  ))}
                </div>
              </DmCard>
            )}
          </div>
        </section>
      )}

      {/* ============ RECORDS ============ */}
      {tab === "records" && s && (
        <section className="grid gap-3 dmv-rise-2 lg:grid-cols-2">
          <DmCard>
            <DmSectionHead icon={IdCard} title="Identifiers" hint="permanent, system-issued" />
            <div className="grid gap-2.5 sm:grid-cols-2">
              <DmField label="Student code" value={s.id} disabled mono />
              <DmField label="Access code" value={s.accessCode ?? "—"} disabled mono />
              <DmField label="Email account" value={s.email ?? "—"} disabled mono />
              <DmField label="Enrolled since" value={fmtDate(s.createdAt)} disabled />
            </div>
          </DmCard>
          <DmCard>
            <DmSectionHead icon={CalendarDays} title="Academic history" hint="every year on record" />
            <div className="space-y-1">
              {data.years.map((y) => (
                <div key={y.yearId} className="dmr !min-h-[46px]">
                  <DmPill tone={y.isCurrent ? "ok" : "mute"} dot={y.isCurrent} className="shrink-0">{y.yearId}</DmPill>
                  <span className="min-w-0 flex-1 truncate text-[12.5px] font-bold text-[color:var(--dmc-ink)]">{y.sectionLabel}</span>
                  <span className="dmv-num text-[11px] text-[color:var(--dmc-ink3)]">#{y.rollNumber}</span>
                </div>
              ))}
            </div>
          </DmCard>
        </section>
      )}

      {/* ============ CONDUCT ============ */}
      {tab === "conduct" && data && (
        <ConductTab studentId={studentId} studentName={data.student.fullName} data={data} />
      )}

      {/* ============ REPORT CARD ============ */}
      {tab === "report" && s && data && (
        <section className="grid gap-3 dmv-rise-2">
          <DmCard>
            <div className="flex items-center gap-3">
              <DmGem icon={FileText} solid />
              <div className="min-w-0 flex-1">
                <p className="dmv-title text-[15px] text-[color:var(--dmc-ink)]">Report card · {activeYear}</p>
                <p className="text-[11px] font-semibold text-[color:var(--dmc-ink2)]">
                  {data.enrollment.sectionLabel} · Roll #{data.enrollment.rollNumber}
                </p>
              </div>
              <DmButton size="sm" variant="ghost" icon={Printer} onClick={() => window.print()}>Print</DmButton>
            </div>
          </DmCard>

          <DmCard flat>
            <div className="overflow-x-auto dmv-scroll">
              <table className="w-full min-w-[520px] text-left">
                <thead>
                  <tr>
                    <th className="dmf-label !mb-0 px-2 py-2">Subject</th>
                    <th className="dmf-label !mb-0 px-2 py-2">Teacher</th>
                    <th className="dmf-label !mb-0 px-2 py-2 text-right">Assessments</th>
                    <th className="dmf-label !mb-0 px-2 py-2 text-right">Average</th>
                  </tr>
                </thead>
                <tbody>
                  {data.academics.subjects.filter((x) => x.results.length).map((sub) => (
                    <tr key={sub.subjectId} className="border-t" style={{ borderColor: "color-mix(in srgb, var(--z) 14%, transparent)" }}>
                      <td className="px-2 py-2.5">
                        <span className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ background: sub.color }} aria-hidden />
                          <span className="text-[12.5px] font-bold text-[color:var(--dmc-ink)]">{sub.subjectName}</span>
                        </span>
                      </td>
                      <td className="px-2 py-2.5 text-[11.5px] font-semibold text-[color:var(--dmc-ink2)]">{sub.teacherName ?? "—"}</td>
                      <td className="dmv-num px-2 py-2.5 text-right text-[12px] text-[color:var(--dmc-ink2)]">{sub.results.length}</td>
                      <td className="dmv-num px-2 py-2.5 text-right text-[13px] font-bold text-[color:var(--dmc-ink)]">{sub.avg != null ? fmtPct(sub.avg) : "—"}</td>
                    </tr>
                  ))}
                  {/* conduct as its own reporting category */}
                  <tr className="border-t-2" style={{ borderColor: "color-mix(in srgb, var(--z) 26%, transparent)" }}>
                    <td className="px-2 py-2.5">
                      <span className="flex items-center gap-2">
                        <ShieldAlert className="h-3.5 w-3.5 text-[color:var(--z)]" strokeWidth={2.2} aria-hidden />
                        <span className="text-[12.5px] font-bold text-[color:var(--dmc-ink)]">Conduct</span>
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-[11.5px] font-semibold text-[color:var(--dmc-ink2)]">School register</td>
                    <td className="dmv-num px-2 py-2.5 text-right text-[12px] text-[color:var(--dmc-ink2)]">
                      {data.conduct.active} note{data.conduct.active === 1 ? "" : "s"}
                    </td>
                    <td className="px-2 py-2.5 text-right">
                      <ReasonsPopup
                        label={`${fmtPct(data.conduct.score)}`}
                        studentId={studentId}
                        yearId={activeYear}
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </DmCard>

          <div className="grid grid-cols-3 gap-2.5">
            <AttendanceStat label="Late" count={data.attendance.late} studentId={studentId} yearId={activeYear} />
            <AttendanceStat label="Absent" count={data.attendance.absent} studentId={studentId} yearId={activeYear} />
            <AttendanceStat label="Incidents" count={data.conduct.active} studentId={studentId} yearId={activeYear} conduct />
          </div>
        </section>
      )}

      {/* ============ MEDIA ============ */}
      {tab === "media" && s && (
        <section className="grid gap-3 dmv-rise-2 lg:grid-cols-2">
          <DmCard>
            <DmSectionHead icon={FileText} title="Documents" hint="private records" />
            {data.media.documents.length === 0 ? (
              <DmEmpty icon={FileText} title="No documents" hint="Transcripts and certificates appear here." />
            ) : (
              <div className="space-y-1">
                {data.media.documents.map((d) => (
                  <div key={d.id} className="dmr !min-h-[46px]">
                    <DmGem icon={FileText} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-bold text-[color:var(--dmc-ink)]">{d.title}</span>
                      <span className="dmv-num block text-[9.5px] text-[color:var(--dmc-ink3)]">{d.type} · {d.accessLevel}</span>
                    </span>
                    <DmPill tone="mute">{fmtDate(d.createdAt)}</DmPill>
                  </div>
                ))}
              </div>
            )}
          </DmCard>
          <DmCard>
            <DmSectionHead icon={Award} title="Achievements" hint="gold ribbons" />
            {data.media.achievements.length === 0 ? (
              <DmEmpty icon={Award} title="No achievements yet" hint="Commendations the school awards appear here." />
            ) : (
              <div className="space-y-1">
                {data.media.achievements.map((a) => (
                  <div key={a.id} className="dmr !min-h-[46px]">
                    <span className="dmg-em dmg-em--sm"><Award className="h-[14px] w-[14px]" strokeWidth={2.2} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-bold text-[color:var(--dmc-ink)]">{a.title}</span>
                      <span className="block truncate text-[10px] text-[color:var(--dmc-ink3)]">{a.description}</span>
                    </span>
                    <DmPill tone={a.tier === "GOLD" ? "warn" : "mute"}>{a.tier}</DmPill>
                  </div>
                ))}
              </div>
            )}
          </DmCard>
        </section>
      )}
    </DmScreen>
  );
}

/* ================= subject card (academics tab) ================= */
function SubjectCard({ sub }: { sub: NonNullable<Profile["academics"]["subjects"][number]> }) {
  const [open, setOpen] = React.useState(false);
  return (
    <DmCard flat className="!p-3.5">
      <button className="flex w-full items-center gap-3 text-left" onClick={() => setOpen(!open)} type="button" aria-expanded={open}>
        <span className="h-8 w-1.5 shrink-0 rounded-full" style={{ background: sub.color }} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-bold text-[color:var(--dmc-ink)]">{sub.subjectName}</span>
          <span className="block truncate text-[10px] font-semibold text-[color:var(--dmc-ink3)]">{sub.teacherName ?? "unassigned"}</span>
        </span>
        <span className="dmv-num text-[16px] font-bold text-[color:var(--dmc-ink)]">{sub.avg != null ? `${sub.avg}%` : "—"}</span>
      </button>
      {open && (
        <div className="mt-2.5 space-y-1 dmv-rise">
          {sub.results.map((r) => (
            <div key={r.assessmentId} className="flex items-center gap-2 rounded-xl px-2 py-1.5" style={{ background: "color-mix(in srgb, var(--z) 5%, transparent)" }}>
              <span className="min-w-0 flex-1 truncate text-[11.5px] font-semibold text-[color:var(--dmc-ink)]">{r.name}</span>
              <span className="dmv-num text-[11px] text-[color:var(--dmc-ink3)]">{r.score}/{r.max}</span>
              <span className="dmv-num text-[12px] font-bold text-[color:var(--dmc-ink)]">{r.pct}%</span>
              {r.corrected && <DmPill tone="info" className="!px-1.5 !text-[8px]">fixed</DmPill>}
            </div>
          ))}
        </div>
      )}
    </DmCard>
  );
}

/* ================= conduct tab ================= */
function ConductTab({ studentId, studentName, data }: { studentId: string; studentName: string; data: Profile }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [severity, setSeverity] = React.useState("MINOR");
  const [reason, setReason] = React.useState("");
  const [date, setDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = React.useState(false);
  const [editing, setEditing] = React.useState<{ id: string; severity: string; reason: string; date: string } | null>(null);

  async function record() {
    if (reason.trim().length < 3) { toast({ title: "A written reason is required", variant: "destructive" }); return; }
    setBusy(true);
    try {
      await api("/api/admin/conduct", { method: "POST", body: JSON.stringify({ studentId, date, severity, reason }) });
      toast({ title: "Incident recorded", description: `Ready for the next entry.` });
      setReason("");
      setSeverity("MINOR");
      qc.invalidateQueries({ queryKey: ["dm-student", studentId] });
      qc.invalidateQueries({ queryKey: ["dm-conduct"] });
      qc.invalidateQueries({ queryKey: ["dm-overview"] });
    } catch (e) {
      toast({ title: "Could not record", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  async function saveEdit() {
    if (!editing) return;
    setBusy(true);
    try {
      await api("/api/admin/conduct", {
        method: "PATCH",
        body: JSON.stringify({ id: editing.id, action: "edit", severity: editing.severity, reason: editing.reason, date: editing.date, auditNote: `Director corrected ${studentName}'s record` }),
      });
      toast({ title: "Record corrected" });
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["dm-student", studentId] });
    } catch (e) {
      toast({ title: "Could not correct", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  async function voidRecord(id: string) {
    const voidReason = window.prompt("Why is this record being voided? (mandatory)");
    if (!voidReason || voidReason.trim().length < 3) return;
    setBusy(true);
    try {
      await api("/api/admin/conduct", { method: "PATCH", body: JSON.stringify({ id, action: "void", voidReason }) });
      toast({ title: "Record voided", description: "History keeps the original entry." });
      qc.invalidateQueries({ queryKey: ["dm-student", studentId] });
    } catch (e) {
      toast({ title: "Could not void", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  const c = data.conduct;

  return (
    <section className="grid gap-3 dmv-rise-2 lg:grid-cols-[1fr_360px]">
      {/* history */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-4 gap-2">
          {(["MINOR", "MODERATE", "MAJOR", "SEVERE"] as const).map((sev) => {
            const n = c.records.filter((r) => r.severity === sev).length;
            return (
              <div key={sev} className="dmc dmc--flat dmc--sq !rounded-xl px-2 py-2.5 text-center">
                <p className="dmv-num text-[17px] leading-none text-[color:var(--dmc-ink)]">{n}</p>
                <p className="mt-1 text-[8.5px] font-bold uppercase tracking-[0.1em] text-[color:var(--dmc-ink3)]">{sev.slice(0, 3)}</p>
              </div>
            );
          })}
        </div>

        {c.records.length === 0 && <DmEmpty icon={ShieldAlert} title="Clean record" hint="No active conduct notes this year." />}
        {c.records.map((r) => (
          <DmCard key={r.id} flat className="!p-3.5">
            {editing?.id === r.id ? (
              <div className="space-y-2">
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label className="dmf-label">Severity</label>
                    <select className="dmf" value={editing.severity} onChange={(e) => setEditing({ ...editing, severity: e.target.value })}>
                      {["MINOR", "MODERATE", "MAJOR", "SEVERE"].map((x) => <option key={x} value={x}>{x}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="dmf-label">Date</label>
                    <input className="dmf" type="date" value={editing.date.slice(0, 10)} onChange={(e) => setEditing({ ...editing, date: e.target.value })} />
                  </div>
                </div>
                <div>
                  <label className="dmf-label">Reason</label>
                  <textarea className="dmf !min-h-[64px]" value={editing.reason} onChange={(e) => setEditing({ ...editing, reason: e.target.value })} />
                </div>
                <div className="flex gap-2">
                  <DmButton size="sm" icon={Save} onClick={saveEdit} busy={busy}>Save correction</DmButton>
                  <DmButton size="sm" variant="ghost" icon={X} onClick={() => setEditing(null)}>Cancel</DmButton>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <DmPill tone={SEVERITY_TONE[r.severity] ?? "mute"}>{r.severityLabel}</DmPill>
                  <span className="dmv-num text-[10.5px] text-[color:var(--dmc-ink3)]">{fmtDate(r.date)}</span>
                  <span className="min-w-0 flex-1" />
                  <button className="dmp dmp--mute cursor-pointer dmv-press" onClick={() => setEditing({ id: r.id, severity: r.severity, reason: r.reason, date: r.date })} type="button">Edit</button>
                  <button className="dmp dmp--fix cursor-pointer dmv-press" onClick={() => voidRecord(r.id)} type="button">Void</button>
                </div>
                <p className="mt-2 text-[12.5px] font-semibold text-[color:var(--dmc-ink)]">{r.reason}</p>
                <p className="mt-1 text-[10px] font-semibold text-[color:var(--dmc-ink3)]">by {r.recordedBy} · −{r.weight} pts</p>
              </>
            )}
          </DmCard>
        ))}
        {c.voidedRecords.length > 0 && (
          <DmCard flat>
            <DmSectionHead icon={X} title="Voided" hint="kept for history" />
            {c.voidedRecords.map((r) => (
              <div key={r.id} className="dmr !min-h-[44px] opacity-60">
                <DmPill tone="mute" className="shrink-0">{r.severity}</DmPill>
                <span className="min-w-0 flex-1 truncate text-[11.5px] font-semibold text-[color:var(--dmc-ink2)]">{r.reason}</span>
                <span className="dmv-num text-[10px] text-[color:var(--dmc-ink3)]">{fmtDate(r.date)}</span>
              </div>
            ))}
          </DmCard>
        )}
      </div>

      {/* quick recorder */}
      <div className="space-y-3">
        <DmCard>
          <DmSectionHead icon={PlusCircle} title="Record incident" hint="stays ready for the next" />
          <div className="space-y-2.5">
            <div>
              <label className="dmf-label" htmlFor="ci-sev">Severity</label>
              <div className="grid grid-cols-4 gap-1.5">
                {(["MINOR", "MODERATE", "MAJOR", "SEVERE"] as const).map((sev) => (
                  <button
                    key={sev}
                    onClick={() => setSeverity(sev)}
                    className={cn("dmp justify-center !py-2 cursor-pointer", severity === sev && "!border-[color:var(--z)] font-extrabold")}
                    style={severity === sev ? { background: "color-mix(in srgb, var(--z) 16%, var(--dmc-base))" } : undefined}
                    type="button"
                    aria-pressed={severity === sev}
                  >
                    {sev.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="dmf-label" htmlFor="ci-date">Date</label>
              <input id="ci-date" className="dmf" type="date" max={new Date().toISOString().slice(0, 10)} value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="dmf-label" htmlFor="ci-reason">Written reason</label>
              <textarea id="ci-reason" className="dmf !min-h-[72px]" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="What happened…" />
            </div>
            <DmButton className="w-full" icon={ShieldAlert} onClick={record} busy={busy}>Record</DmButton>
          </div>
        </DmCard>

        <DmCard>
          <DmSectionHead icon={ClipboardCheck} title="Attendance" hint="daily register" />
          <div className="grid grid-cols-2 gap-2">
            <div className="dmc dmc--flat dmc--sq !rounded-xl px-3 py-2.5 text-center">
              <p className="dmv-num text-[17px] leading-none text-[color:var(--dmc-ink)]">{data.attendance.rate != null ? fmtPct(data.attendance.rate) : "—"}</p>
              <p className="mt-1 text-[8.5px] font-bold uppercase tracking-[0.1em] text-[color:var(--dmc-ink3)]">present rate</p>
            </div>
            <div className="dmc dmc--flat dmc--sq !rounded-xl px-3 py-2.5 text-center">
              <p className="dmv-num text-[17px] leading-none text-[color:var(--dmc-ink)]">{data.attendance.total}</p>
              <p className="mt-1 text-[8.5px] font-bold uppercase tracking-[0.1em] text-[color:var(--dmc-ink3)]">days</p>
            </div>
          </div>
          <div className="mt-2 flex gap-1.5">
            <DmPill tone="warn">late {data.attendance.late}</DmPill>
            <DmPill tone="fix">absent {data.attendance.absent}</DmPill>
            <DmPill tone="mute">excused {data.attendance.excused}</DmPill>
          </div>
          {data.attendance.ledger.length > 0 && (
            <div className="dmv-scroll mt-2 max-h-[140px] space-y-0.5">
              {data.attendance.ledger.slice(0, 30).map((l, i) => (
                <div key={i} className="flex items-center gap-2 rounded-lg px-1.5 py-1">
                  <DmPill tone={l.status === "PRESENT" ? "ok" : l.status === "LATE" ? "warn" : l.status === "ABSENT" ? "fix" : "mute"} className="!px-1.5 !text-[8.5px]">{l.status.slice(0, 3)}</DmPill>
                  <span className="dmv-num min-w-0 flex-1 truncate text-[10.5px] font-semibold text-[color:var(--dmc-ink2)]">{fmtDate(l.date)}</span>
                  {l.note && <span className="truncate text-[9.5px] text-[color:var(--dmc-ink3)]" title={l.note}>{l.note}</span>}
                </div>
              ))}
            </div>
          )}
        </DmCard>
      </div>
    </section>
  );
}

/* ================= reasons popup (report-card / stat chips) ================= */
function ReasonsPopup({ label, studentId, yearId }: { label: string; studentId: string; yearId: string }) {
  const [open, setOpen] = React.useState(false);
  const { data } = useQuery<{ records: { id: string; date: string; severity: string; reason: string; recordedBy: string }[]; summary: { score: number; active: number } | null }>({
    queryKey: ["dm-conduct-mini", studentId, yearId],
    queryFn: () => api(`/api/admin/conduct?studentId=${studentId}&yearId=${encodeURIComponent(yearId)}&status=ACTIVE`),
    enabled: open,
    staleTime: 10_000,
  });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className="dmp cursor-pointer dmv-press !px-2.5" type="button" aria-label="Show reasons">
          {label}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={6} className="w-[300px] rounded-[18px] border p-3 z-50"
        style={{ background: "color-mix(in srgb, var(--dmc-base) 94%, transparent)", backdropFilter: "blur(16px)", borderColor: "color-mix(in srgb, var(--z) 26%, transparent)" }}
      >
        <p className="dmv-eyebrow mb-2">Conduct notes · {yearId}</p>
        <div className="dmv-scroll max-h-[220px] space-y-1.5">
          {(data?.records ?? []).length === 0 && <p className="py-3 text-center text-[11.5px] font-semibold text-[color:var(--dmc-ink3)]">No active notes.</p>}
          {(data?.records ?? []).map((r) => (
            <div key={r.id} className="rounded-xl px-2.5 py-2" style={{ background: "color-mix(in srgb, var(--z) 7%, transparent)" }}>
              <div className="flex items-center gap-1.5">
                <DmPill tone={SEVERITY_TONE[r.severity] ?? "mute"} className="!px-1.5 !text-[8px]">{r.severity}</DmPill>
                <span className="dmv-num text-[9.5px] text-[color:var(--dmc-ink3)]">{fmtDate(r.date)}</span>
              </div>
              <p className="mt-1 text-[11px] font-semibold text-[color:var(--dmc-ink)]">{r.reason}</p>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function AttendanceStat({ label, count, studentId, yearId, conduct }: {
  label: string; count: number; studentId: string; yearId: string; conduct?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const { data } = useQuery<Profile>({
    queryKey: ["dm-student", studentId, yearId],
    queryFn: () => api<Profile>(`/api/dm/students/${studentId}?yearId=${encodeURIComponent(yearId)}`),
    enabled: open,
    staleTime: 10_000,
  });

  const rows = conduct
    ? (data?.conduct.records ?? []).map((r) => ({ when: r.date, tag: r.severity, text: r.reason }))
    : (data?.attendance.ledger ?? []).filter((l) => (label === "Late" ? l.status === "LATE" : l.status === "ABSENT")).map((l) => ({ when: l.date, tag: l.status, text: l.note ?? "—" }));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className="dms items-center text-center" type="button" aria-label={`${count} ${label.toLowerCase()} — show details`}>
          <b className="dmv-num text-[20px] leading-none text-[color:var(--dmc-ink)]">{count}</b>
          <span className="text-[9.5px] font-bold uppercase tracking-[0.13em] text-[color:var(--dmc-ink2)]">{label}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="center" sideOffset={6} className="w-[280px] rounded-[18px] border p-3 z-50"
        style={{ background: "color-mix(in srgb, var(--dmc-base) 94%, transparent)", backdropFilter: "blur(16px)", borderColor: "color-mix(in srgb, var(--z) 26%, transparent)" }}
      >
        <p className="dmv-eyebrow mb-2">{label} · {yearId}</p>
        <div className="dmv-scroll max-h-[220px] space-y-1">
          {rows.length === 0 && <p className="py-3 text-center text-[11.5px] font-semibold text-[color:var(--dmc-ink3)]">None recorded.</p>}
          {rows.slice(0, 40).map((r, i) => (
            <div key={i} className="flex items-center gap-2 rounded-lg px-2 py-1.5" style={{ background: "color-mix(in srgb, var(--z) 6%, transparent)" }}>
              <span className="dmv-num shrink-0 text-[10px] text-[color:var(--dmc-ink3)]">{fmtDate(r.when).slice(0, 6)}</span>
              <span className="min-w-0 flex-1 truncate text-[10.5px] font-semibold text-[color:var(--dmc-ink)]" title={r.text}>{r.text}</span>
              <DmPill tone={conduct ? SEVERITY_TONE[r.tag] ?? "warn" : "mute"} className="!px-1.5 !text-[8px]">{conduct ? r.tag.slice(0, 3) : r.tag.slice(0, 3)}</DmPill>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
