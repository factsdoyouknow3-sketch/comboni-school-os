"use client";
import { useMemo, useState } from "react";
import {
  ChartPie, Users, UserCheck, UserX, ChevronLeft, Info, BarChart3,
  ShieldAlert, Trophy, TrendingDown, Clock4, CalendarX, Pencil, Save,
  type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/store";
import { useQueryClient } from "@tanstack/react-query";
import { ClayPanel, Donut, Empty, Key, Popup, RankBars, Shimmer, Spinner, Zone, useD5, useD5Post, pctText, fmtDay, personName, shortClass } from "./kit";
import { Dm5StudentProfile } from "./student-profile";
import { cn } from "@/lib/utils";

/* ============================================================
   ANALYSIS — three doors:
   Result (all / passing / failing), Behavior (recorded concern
   ranking, A–D), School (five Top-10 boards). Every number comes
   from the live /api/dm5/analysis payload.
   ============================================================ */

type AnalysisPayload = {
  yearId: string;
  passMark: number;
  schoolAvg: number | null;
  results: { studentId: string; name: string; gradeId: string; sectionId: string; sectionLabel: string; avg: number | null }[];
  behavior: { studentId: string; name: string; gradeId: string; sectionId: string; sectionLabel: string; score: number; grade: string; late: number; absent: number; incidents: number; concern: number }[];
  school: {
    topPerformers: { name: string; sectionLabel: string; value: number }[];
    failing: { name: string; sectionLabel: string; value: number }[];
    behavior: { name: string; sectionLabel: string; value: number; sub: string }[];
    late: { name: string; sectionLabel: string; value: number }[];
    absent: { name: string; sectionLabel: string; value: number }[];
  };
};

type View = "landing" | "result" | "result-list" | "behavior" | "school";
type ResultTab = "all" | "pass" | "fail";

export function Dm5Analysis() {
  const [view, setView] = useState<View>("landing");
  const [tab, setTab] = useState<ResultTab>("all");
  const { data, isLoading } = useD5<AnalysisPayload>("/api/dm5/analysis");
  const [analysis, setAnalysis] = useState<{ kind: "result" | "behavior"; studentId: string; name: string; grade?: string } | null>(null);
  const [infoId, setInfoId] = useState<string | null>(null);

  const rows = useMemo(() => {
    const r = data?.results ?? [];
    if (tab === "pass") return r.filter((s) => s.avg != null && s.avg >= (data?.passMark ?? 50));
    if (tab === "fail") return r.filter((s) => s.avg != null && s.avg < (data?.passMark ?? 50));
    return r;
  }, [data, tab]);

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-4 p-3.5 sm:p-5">
      {/* header path */}
      <div className="d5-enter flex items-center gap-2">
        {view !== "landing" ? (
          <button type="button" className="d5-key h-10 w-10" onClick={() => setView(view === "result-list" ? "result" : "landing")} aria-label="Back">
            <ChevronLeft size={17} strokeWidth={2.4} />
          </button>
        ) : (
          <span className="d5-gem shrink-0" style={{ width: 40, height: 40 }}><ChartPie size={18} strokeWidth={2.2} /></span>
        )}
        <h2 className="d5-display text-[1.35rem] sm:text-[1.55rem]" style={{ color: "var(--ink)" }}>
          {view === "landing" ? "Analysis" : view === "result" ? "Result Analysis" : view === "result-list" ? (tab === "all" ? "All Students" : tab === "pass" ? "Passing Students" : "Failing Students") : view === "behavior" ? "Behavior Analysis" : "School Analysis"}
        </h2>
      </div>

      {/* ============ LANDING — three doors ============ */}
      {view === "landing" && (
        <div className="flex flex-1 flex-col justify-center">
          <div className="d5-stag grid gap-4 sm:grid-cols-3">
            <AnalysisDoor icon={BarChart3} title="Result Analysis" zone="coral" onClick={() => setView("result")} />
            <AnalysisDoor icon={ShieldAlert} title="Behavior Analysis" zone="lav" onClick={() => setView("behavior")} />
            <AnalysisDoor icon={Trophy} title="School Analysis" zone="turq" onClick={() => setView("school")} />
          </div>
        </div>
      )}

      {/* ============ RESULT — three vertical buttons ============ */}
      {view === "result" && (
        <div className="d5-stag mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-3">
          <AnalysisPick icon={Users} title="All Students" zone="coral" onClick={() => { setTab("all"); setView("result-list"); }} />
          <AnalysisPick icon={UserCheck} title="Passing Students" zone="mint" onClick={() => { setTab("pass"); setView("result-list"); }} />
          <AnalysisPick icon={UserX} title="Failing Students" zone="rose" onClick={() => { setTab("fail"); setView("result-list"); }} />
        </div>
      )}

      {/* ============ RESULT LIST ============ */}
      {view === "result-list" && (
        <ClayPanel className="d5-enter flex flex-col gap-2.5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="d5-label">Pass mark · {data?.passMark ?? "—"}%</p>
            <span className="d5-chip d5-chip-plain">{rows.length} students</span>
          </div>
          <div className="space-y-0.5">
            {isLoading && [1, 2, 3, 4, 5].map((i) => <Shimmer key={i} h={46} className="mb-1.5" />)}
            {!isLoading && rows.length === 0 && <Empty icon={Users} text="No students in this view" />}
            {rows.map((s, i) => (
              <div key={s.studentId} className="d5-row group">
                <span className="d5-data w-7 shrink-0 text-center text-[0.72rem]" style={{ color: "var(--ink-3)" }}>{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-[0.92rem] font-semibold" style={{ color: "var(--ink)" }}>{personName(s.name)}</span>
                <span className="d5-chip d5-chip-plain hidden shrink-0 sm:inline-flex" title={s.sectionLabel}>{shortClass(s.sectionLabel)}</span>
                <button type="button" className="d5-key h-8 shrink-0 gap-1 px-2.5 text-[0.74rem] font-bold" onClick={() => setAnalysis({ kind: "result", studentId: s.studentId, name: personName(s.name) })}>
                  <BarChart3 size={13} strokeWidth={2.4} /> Analysis
                </button>
                <button type="button" className="d5-key d5-key-round h-8 w-8 shrink-0" onClick={() => setInfoId(s.studentId)} aria-label={`Info · ${personName(s.name)}`} title="Open profile">
                  <Info size={14} strokeWidth={2.4} />
                </button>
                <span className="d5-data w-[52px] shrink-0 text-right text-[0.9rem]" style={{ color: s.avg == null ? "var(--ink-3)" : (s.avg ?? 0) < (data?.passMark ?? 50) ? "var(--danger)" : "var(--a-ink, var(--ink))" }}>
                  {s.avg == null ? "—" : `${Math.round(s.avg)}%`}
                </span>
              </div>
            ))}
          </div>
        </ClayPanel>
      )}

      {/* ============ BEHAVIOR ============ */}
      {view === "behavior" && (
        <ClayPanel className="d5-enter flex flex-col gap-2.5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="d5-label">Recorded concern · highest first</p>
            <div className="flex gap-1.5">
              {(["A", "B", "C", "D"] as const).map((g) => (
                <span key={g} className={cn("d5-chip", g === "A" && "d5-z-mint", g === "B" && "d5-z-gold", g === "C" && "d5-z-peach", g === "D" && "d5-z-rose")}>{g}</span>
              ))}
            </div>
          </div>
          <div className="space-y-0.5">
            {isLoading && [1, 2, 3, 4, 5].map((i) => <Shimmer key={i} h={46} className="mb-1.5" />)}
            {!isLoading && (data?.behavior ?? []).length === 0 && <Empty icon={Users} text="No students" />}
            {(data?.behavior ?? []).map((s) => (
              <div key={s.studentId} className="d5-row group">
                <span className="min-w-0 flex-1 truncate text-[0.92rem] font-semibold" style={{ color: "var(--ink)" }}>{personName(s.name)}</span>
                <span className="d5-chip d5-chip-plain hidden shrink-0 sm:inline-flex" title={s.sectionLabel}>{shortClass(s.sectionLabel)}</span>
                <button type="button" className="d5-key h-8 shrink-0 gap-1 px-2.5 text-[0.74rem] font-bold" onClick={() => setAnalysis({ kind: "behavior", studentId: s.studentId, name: personName(s.name), grade: s.grade })}>
                  <BarChart3 size={13} strokeWidth={2.4} /> Analysis
                </button>
                <button type="button" className="d5-key d5-key-round h-8 w-8 shrink-0" onClick={() => setInfoId(s.studentId)} aria-label={`Info · ${personName(s.name)}`} title="Open profile">
                  <Info size={14} strokeWidth={2.4} />
                </button>
                <BehaviorGrade grade={s.grade} />
              </div>
            ))}
          </div>
        </ClayPanel>
      )}

      {/* ============ SCHOOL — five boards ============ */}
      {view === "school" && (
        <div className="d5-stag flex flex-col gap-4">
          {isLoading && <Spinner label="Boiling the school numbers…" />}
          {data && (
            <>
              <SchoolBoard icon={Trophy} title="Top 10 Academic Performers" zone="mint" rows={data.school.topPerformers} suffix="%" />
              <SchoolBoard icon={TrendingDown} title="Top 10 Failing Students" zone="rose" rows={data.school.failing} suffix="%" />
              <SchoolBoard icon={ShieldAlert} title="Top 10 Behavior Concerns" zone="lav" rows={data.school.behavior} />
              <SchoolBoard icon={Clock4} title="Top 10 Late Arrivals" zone="peach" rows={data.school.late} suffix=" late" />
              <SchoolBoard icon={CalendarX} title="Top 10 Absences" zone="teal" rows={data.school.absent} suffix=" absent" />
            </>
          )}
        </div>
      )}

      {/* analysis + info popups */}
      {analysis?.kind === "result" && (
        <ResultAnalysisPopup studentId={analysis.studentId} yearId={data?.yearId} name={analysis.name} passMark={data?.passMark} onClose={() => setAnalysis(null)} />
      )}
      {analysis?.kind === "behavior" && (
        <BehaviorAnalysisPopup studentId={analysis.studentId} yearId={data?.yearId} name={analysis.name} grade={analysis.grade} onClose={() => setAnalysis(null)} />
      )}
      {infoId && <Dm5StudentProfile studentId={infoId} yearId={data?.yearId} onClose={() => setInfoId(null)} />}
    </div>
  );
}

/* ---------------- the three doors (landing) ---------------- */
function AnalysisDoor({ icon: Icon, title, zone, onClick }: { icon: LucideIcon; title: string; zone: "coral" | "lav" | "turq"; onClick: () => void }) {
  return (
    <Zone z={zone}>
      <button
        type="button"
        onClick={onClick}
        className="d5-tile group flex min-h-[168px] flex-col items-center justify-center gap-3.5 py-8 text-center transition-transform sm:min-h-[188px]"
        style={{ borderRadius: "36px 28px 40px 26px" }}
      >
        <span className="d5-gem transition-transform group-hover:scale-105" style={{ width: 76, height: 76 }}>
          <Icon size={34} strokeWidth={2} />
        </span>
        <span className="d5-display text-[1.3rem] leading-tight" style={{ color: "var(--a-ink, var(--ink))" }}>{title}</span>
        <span className="d5-chip opacity-0 transition group-hover:opacity-100">Open</span>
      </button>
    </Zone>
  );
}

function AnalysisPick({ icon: Icon, title, zone, onClick }: { icon: LucideIcon; title: string; zone: "coral" | "mint" | "rose"; onClick: () => void }) {
  return (
    <Zone z={zone}>
      <button type="button" className="d5-tile min-h-[84px]" onClick={onClick}>
        <span className="d5-gem" style={{ width: 48, height: 48 }}><Icon size={21} strokeWidth={2.1} /></span>
        <span className="d5-display text-[1.25rem]" style={{ color: "var(--a-ink, var(--ink))" }}>{title}</span>
      </button>
    </Zone>
  );
}

/* ---------------- school board (Top 10) ---------------- */
function SchoolBoard({ icon: Icon, title, zone, rows, suffix }: { icon: LucideIcon; title: string; zone: "mint" | "rose" | "lav" | "peach" | "teal"; rows: { name: string; sectionLabel: string; value: number; sub?: string }[]; suffix?: string }) {
  return (
    <ClayPanel className="p-5">
      <div className="mb-4 flex flex-col items-center gap-2 text-center">
        <Zone z={zone}><span className="d5-gem" style={{ width: 46, height: 46 }}><Icon size={20} strokeWidth={2.1} /></span></Zone>
        <h3 className="d5-display text-[1.2rem]" style={{ color: "var(--ink)" }}>{title}</h3>
        <div className="d5-divider w-32" />
      </div>
      <RankBars
        zone={zone}
        suffix={suffix}
        max={suffix === "%" ? 100 : undefined}
        data={rows.map((r) => ({ label: `${personName(r.name)} · ${shortClass(r.sectionLabel)}`, value: r.value, sub: r.sub }))}
      />
    </ClayPanel>
  );
}

/* ---------------- behavior grade chip ---------------- */
function BehaviorGrade({ grade }: { grade: string }) {
  const zone = grade === "A" ? "mint" : grade === "B" ? "gold" : grade === "C" ? "peach" : "rose";
  return (
    <Zone z={zone}>
      <span className="d5-chip d5-data shrink-0 justify-center px-2.5 py-1 text-[0.9rem]" style={{ minWidth: 34 }}>{grade}</span>
    </Zone>
  );
}

/* ============================================================
   RESULT ANALYSIS POPUP — subjects, history, graph
   ============================================================ */
type ProfileData = {
  academics: {
    overall: number | null; band: string | null; resultCount: number;
    subjects: { subjectId: string; subjectName: string; color: string; teacherName: string | null; avg: number | null }[];
    history: { yearId: string; sectionLabel: string; overall: number | null }[];
  };
};

function ResultAnalysisPopup({ studentId, yearId, name, passMark, onClose }: { studentId: string; yearId?: string; name: string; passMark?: number; onClose: () => void }) {
  const { data, isLoading } = useD5<ProfileData>(`/api/dm/students/${encodeURIComponent(studentId)}${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`);
  const mark = passMark ?? 50;
  const weak = (data?.academics.subjects ?? []).filter((s) => s.avg != null && (s.avg as number) < mark);
  return (
    <Zone z="coral">
      <Popup open onClose={onClose} gem={BarChart3} title={`${name} · Results`} width={620}>
        {isLoading || !data ? (
          <div className="space-y-3"><Shimmer h={60} /><Shimmer h={140} /></div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="d5-label">Overall</span>
              <span className="d5-data text-[1.6rem]" style={{ color: "var(--a-ink, var(--ink))" }}>{pctText(data.academics.overall, 1)}</span>
            </div>
            <RankBars
              zone="coral"
              suffix="%"
              showRank={false}
              max={100}
              data={data.academics.subjects
                .filter((s) => s.avg != null)
                .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))
                .map((s) => ({ label: s.subjectName, value: s.avg as number, sub: s.teacherName ?? undefined }))}
            />
            {weak.length > 0 && (
              <div className="d5-well p-3.5">
                <p className="d5-label mb-1.5">Needs improvement</p>
                <div className="flex flex-wrap gap-1.5">
                  {weak.map((s) => <span key={s.subjectId} className="d5-chip d5-sev-SEVERE">{s.subjectName}</span>)}
                </div>
              </div>
            )}
            {data.academics.history.length > 0 && (
              <div>
                <p className="d5-label mb-1.5">Academic history</p>
                <div className="flex flex-wrap gap-1.5">
                  {data.academics.history.map((h) => (
                    <span key={h.yearId} className="d5-chip d5-chip-plain">{h.yearId} · {h.sectionLabel} · {h.overall == null ? "—" : `${Math.round(h.overall)}%`}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Popup>
    </Zone>
  );
}

/* ============================================================
   BEHAVIOR ANALYSIS POPUP — the records + Edit mode
   ============================================================ */
type BehaviorData = {
  student: { id: string; fullName: string; avatarColor: string | null };
  enrollment: { sectionLabel: string; rollNumber: number };
  attendance: { late: number; absent: number; present: number; rate: number | null; ledger: { date: string; status: string; note: string | null; sectionId: string }[] };
  conduct: { score: number; band: { label: string; tone: string }; active: number; records: { id: string; date: string; severity: string; severityLabel: string; reason: string; recordedBy: string }[] };
};

const SEV = ["MINOR", "MODERATE", "MAJOR", "SEVERE"] as const;

function BehaviorAnalysisPopup({ studentId, yearId, name, grade, onClose }: { studentId: string; yearId?: string; name: string; grade?: string; onClose: () => void }) {
  const qc = useQueryClient();
  const path = `/api/dm/students/${encodeURIComponent(studentId)}${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`;
  const { data, isLoading, refetch } = useD5<BehaviorData>(path);
  const [edit, setEdit] = useState(false);
  const { loading, error, run } = useD5Post<unknown>();
  const [severity, setSeverity] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  const refresh = () => {
    void refetch();
    qc.invalidateQueries({ queryKey: ["d5", "/api/dm5/analysis"] });
  };

  const saveAtt = async (dateISO: string, sectionId: string, status: string) => {
    const date = dateISO.slice(0, 10);
    const roster = await api<{ students: { studentId: string; status: string | null; note: string | null }[] }>(`/api/admin/attendance?sectionId=${encodeURIComponent(sectionId)}&date=${date}`).catch(() => null);
    if (!roster) return;
    /* preserve every existing note — only the one corrected status changes */
    const records = roster.students
      .map((s) => (s.studentId === studentId ? { studentId: s.studentId, status, note: s.note } : { studentId: s.studentId, status: s.status, note: s.note }))
      .filter((s): s is { studentId: string; status: string; note: string | null } => !!s.status);
    if (records.length === 0) return;
    await api(`/api/admin/attendance?sectionId=${encodeURIComponent(sectionId)}&date=${date}`, {
      method: "POST",
      body: JSON.stringify({ records }),
    }).catch(() => {});
    refresh();
  };

  return (
    <Zone z="lav">
      <Popup
        open
        onClose={onClose}
        gem={ShieldAlert}
        title={
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="d5-display truncate text-[1.35rem]" style={{ color: "var(--a-ink, var(--ink))" }}>{name} · Behavior</span>
            {grade && <BehaviorGrade grade={grade} />}
          </span>
        }
        width={620}
        actions={
          <Key className="mr-1 h-10 gap-1.5 px-4 text-[0.82rem] font-bold" onClick={() => setEdit((e) => !e)}>
            {edit ? <Save size={14} strokeWidth={2.4} /> : <Pencil size={14} strokeWidth={2.4} />}
            {edit ? "Editing" : "Edit"}
          </Key>
        }
      >
        {isLoading || !data ? (
          <div className="space-y-3"><Shimmer h={60} /><Shimmer h={140} /></div>
        ) : (
          <div className="space-y-4">
            {/* summary */}
            <div className="flex items-center gap-4">
              <Donut
                size={104}
                segments={[
                  { label: "Present", value: data.attendance.present, color: "#2fb393" },
                  { label: "Late", value: data.attendance.late, color: "#dfa032" },
                  { label: "Absent", value: data.attendance.absent, color: "var(--danger)" },
                ]}
                center={
                  <div>
                    <p className="d5-data text-[1.15rem]" style={{ color: "var(--ink)" }}>{data.conduct.score}</p>
                    <p className="d5-label" style={{ fontSize: "0.52rem" }}>conduct</p>
                  </div>
                }
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="d5-display text-[1.1rem]" style={{ color: "var(--ink)" }}>{data.conduct.band.label}</p>
                <p className="text-[0.8rem] font-medium" style={{ color: "var(--ink-2)" }}>
                  {data.attendance.late} late · {data.attendance.absent} absent · {data.conduct.active} incidents
                </p>
                <p className="text-[0.72rem] font-medium" style={{ color: "var(--ink-3)" }}>
                  The A–D letter grades incidents, late arrivals and absences; the conduct score counts recorded incidents only.
                </p>
                <div className="flex flex-wrap gap-2 pt-0.5">
                  {[
                    { k: "Present", c: "#2fb393" },
                    { k: "Late", c: "#dfa032" },
                    { k: "Absent", c: "var(--danger)" },
                  ].map((l) => (
                    <span key={l.k} className="flex items-center gap-1.5 text-[0.72rem] font-semibold" style={{ color: "var(--ink-2)" }}>
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: l.c }} aria-hidden />{l.k}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* incidents */}
            <ClayPanel className="space-y-2 p-4">
              <p className="d5-label">Conduct records</p>
              {data.conduct.records.length === 0 && <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No incidents recorded</p>}
              {data.conduct.records.map((r) => (
                <div key={r.id} className={cn("d5-row flex-col items-stretch gap-1 py-2", "d5-sev-" + r.severity)}>
                  <div className="flex w-full items-center gap-2">
                    <span className="d5-chip shrink-0">{r.severityLabel}</span>
                    <span className="d5-data shrink-0 text-[0.74rem]" style={{ color: "var(--ink-3)" }}>{fmtDay(r.date)}</span>
                    <span className="min-w-0 flex-1" />
                    {edit && (
                      <span className="flex shrink-0 gap-1">
                        {SEV.map((s) => (
                          <button key={s} type="button" className={cn("d5-chip cursor-pointer d5-sev-" + s, (severity[r.id] ?? r.severity) !== s && "opacity-40 saturate-50")} onClick={() => setSeverity((m) => ({ ...m, [r.id]: s }))}>
                            {s[0] + s.slice(1).toLowerCase()}
                          </button>
                        ))}
                      </span>
                    )}
                  </div>
                  {edit ? (
                    <>
                      <textarea className="d5-input" rows={2} value={reasons[r.id] ?? r.reason} onChange={(e) => setReasons((m) => ({ ...m, [r.id]: e.target.value }))} aria-label="Corrected reason" />
                      <div className="flex flex-wrap items-center gap-2">
                        <input className="d5-input flex-1" placeholder="Audit note (required)" value={notes[r.id] ?? ""} onChange={(e) => setNotes((m) => ({ ...m, [r.id]: e.target.value }))} aria-label="Audit note" />
                        <button
                          type="button"
                          className="d5-key d5-key-acc px-3.5 py-2 text-[0.78rem] font-bold"
                          disabled={loading || (notes[r.id] ?? "").trim().length < 3}
                          onClick={() =>
                            run(() => api("/api/admin/conduct", {
                              method: "PATCH",
                              body: JSON.stringify({ id: r.id, action: "edit", severity: severity[r.id] ?? r.severity, reason: reasons[r.id] ?? r.reason, auditNote: notes[r.id] }),
                            }))?.then((res) => { if (res !== null) refresh(); })
                          }
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          className="d5-key px-3.5 py-2 text-[0.78rem] font-bold"
                          style={{ color: "var(--danger)" }}
                          disabled={loading || (notes[r.id] ?? "").trim().length < 3}
                          title="Void — keeps the row struck through in the ledger"
                          onClick={() =>
                            run(() => api("/api/admin/conduct", {
                              method: "PATCH",
                              body: JSON.stringify({ id: r.id, action: "void", voidReason: notes[r.id] }),
                            }))?.then((res) => { if (res !== null) refresh(); })
                          }
                        >
                          Remove
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="w-full text-[0.84rem] font-medium" style={{ color: "var(--ink)" }}>{r.reason}</p>
                      <p className="w-full text-[0.68rem] font-medium" style={{ color: "var(--ink-3)" }}>Recorded by {r.recordedBy}</p>
                    </>
                  )}
                </div>
              ))}
              {error && <p className="text-[0.8rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
            </ClayPanel>

            {/* attendance ledger with correction */}
            <ClayPanel className="space-y-2 p-4">
              <p className="d5-label">Attendance ledger</p>
              <div className="d5-scroll max-h-[210px] space-y-1 pr-1">
                {data.attendance.ledger.length === 0 && <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No records</p>}
                {data.attendance.ledger.map((l, i) => (
                  <div key={i} className="flex items-center gap-2 text-[0.8rem]">
                    <span className="d5-data shrink-0" style={{ color: "var(--ink-3)" }}>{fmtDay(l.date).slice(0, 6)}</span>
                    {edit ? (
                      <select
                        className="d5-input flex-1 py-1 text-[0.78rem]"
                        value={l.status}
                        aria-label={`Status on ${l.date}`}
                        onChange={(e) => void saveAtt(l.date, l.sectionId, e.target.value)}
                      >
                        <option value="PRESENT">present</option>
                        <option value="LATE">late</option>
                        <option value="ABSENT">absent</option>
                        <option value="EXCUSED">excused</option>
                      </select>
                    ) : (
                      <span className={cn("d5-chip", l.status === "LATE" && "d5-sev-MINOR", l.status === "ABSENT" && "d5-sev-SEVERE", l.status === "EXCUSED" && "d5-sev-MODERATE")}>{l.status.toLowerCase()}</span>
                    )}
                    {l.note && <span className="min-w-0 flex-1 truncate text-[0.74rem]" style={{ color: "var(--ink-2)" }}>{l.note}</span>}
                  </div>
                ))}
              </div>
            </ClayPanel>
          </div>
        )}
      </Popup>
    </Zone>
  );
}
