"use client";
import { useMemo, useState, type CSSProperties } from "react";
import {
  ChartPie, Users, UserCheck, UserX, ChevronLeft, Info, BarChart3,
  ShieldAlert, Trophy, TrendingDown, Clock4, CalendarX, Pencil, Save,
  Trash2, ClipboardCheck, type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/store";
import { useQueryClient } from "@tanstack/react-query";
import {
  Card, Empty, Key, Medal, Popup, RankCylinders, Shimmer, Spinner, Zone, Showcase,
  CylinderColumns, LollipopChart, PillGauges, RibbonArea, RingChart,
  useD6, useD6Post, pctText, fmtDay, personName, compactName, shortClass, type Zone as Z,
} from "./kit";
import { Dm6StudentProfile } from "./student-profile";
import { cn } from "@/lib/utils";

/* ============================================================
   ANALYSIS — three sculpted hubs:
   Result (emerald-teal), Behavior (coral-amber), School
   (plum-gold). Every number comes from the live
   /api/dm5/analysis payload; edits in pop-ups update the
   boards everywhere.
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

export function D6Analysis() {
  const [view, setView] = useState<View>("landing");
  const [tab, setTab] = useState<ResultTab>("all");
  const { data, isLoading } = useD6<AnalysisPayload>("/api/dm5/analysis");
  const [analysis, setAnalysis] = useState<{ kind: "result" | "behavior"; studentId: string; name: string; grade?: string } | null>(null);
  const [infoId, setInfoId] = useState<string | null>(null);

  const rows = useMemo(() => {
    const r = data?.results ?? [];
    if (tab === "pass") return r.filter((s) => s.avg != null && s.avg >= (data?.passMark ?? 50));
    if (tab === "fail") return r.filter((s) => s.avg != null && s.avg < (data?.passMark ?? 50));
    return r;
  }, [data, tab]);

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-3.5 p-3.5 sm:p-5">
      {/* header path */}
      <div className="d6-enter flex items-center gap-2.5">
        {view !== "landing" ? (
          <button type="button" className="d6-key h-10 w-10" onClick={() => setView(view === "result-list" ? "result" : "landing")} aria-label="Back">
            <ChevronLeft size={17} strokeWidth={2.5} />
          </button>
        ) : (
          <Zone z="plum"><Medal icon={ChartPie} size={40} /></Zone>
        )}
        <h2 className="d6-display flex-1 truncate text-[1.25rem] sm:text-[1.5rem]">
          {view === "landing" ? "Analysis" : view === "result" ? "Result" : view === "result-list" ? (tab === "all" ? "All" : tab === "pass" ? "Passing" : "Failing") : view === "behavior" ? "Behavior" : "School"}
        </h2>
      </div>

      {/* ============ LANDING — asymmetric duo + wide chamfered hero ============ */}
      {view === "landing" && (
        <div className="d6-stag flex flex-1 flex-col justify-center gap-3 sm:gap-4">
          <div className="grid grid-cols-[1.15fr_0.85fr] gap-3 sm:grid-cols-2 sm:gap-4">
            <HubTile icon={BarChart3} label="Result" zone="emerald" radius="leaf" watermark={BarChart3} count={data?.results.length} onClick={() => setView("result")} />
            <HubTile icon={ShieldAlert} label="Behavior" zone="coral" radius="mirror" watermark={ShieldAlert} count={data?.behavior.length} onClick={() => setView("behavior")} />
          </div>
          <HubTile icon={Trophy} label="School" zone="plum" radius="chamfer" watermark={Trophy} wide badge={data ? pctText(data.schoolAvg, 1) : undefined} onClick={() => setView("school")} />
        </div>
      )}

      {/* ============ RESULT — All / Passing / Failing ============ */}
      {view === "result" && (
        <div className="d6-stag mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-2.5">
          <PickTile icon={Users} label="All" zone="teal" count={data?.results.length} onClick={() => { setTab("all"); setView("result-list"); }} />
          <PickTile icon={UserCheck} label="Passing" zone="emerald" count={data?.results.filter((s) => s.avg != null && s.avg >= (data?.passMark ?? 50)).length} onClick={() => { setTab("pass"); setView("result-list"); }} />
          <PickTile icon={UserX} label="Failing" zone="coral" count={data?.results.filter((s) => s.avg != null && s.avg < (data?.passMark ?? 50)).length} onClick={() => { setTab("fail"); setView("result-list"); }} />
        </div>
      )}

      {/* ============ RESULT LIST ============ */}
      {view === "result-list" && (
        <Zone z={tab === "pass" ? "emerald" : tab === "fail" ? "coral" : "teal"} className="flex min-h-0 flex-1 flex-col">
          <Card className="d6-enter flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden p-3 sm:p-4" radius="leaf">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="d6-label">Pass mark · {data?.passMark ?? "—"}%</p>
              <span className="d6-chip d6-chip-plain d6-data">{rows.length}</span>
            </div>
            <div className="relative min-h-0 flex-1">
              <div className="d6-scroll h-full space-y-1 pr-1">
                {isLoading && [1, 2, 3, 4, 5].map((i) => <Shimmer key={i} h={44} className="mb-1.5" />)}
                {!isLoading && rows.length === 0 && <Empty icon={Users} text="No students in this view" />}
                {rows.map((s, i) => (
                  <div key={s.studentId} className="d6-row group">
                    <span className="d6-data w-7 shrink-0 text-center text-[0.7rem] font-bold" style={{ color: "var(--ink-3)" }}>{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-[0.84rem] font-bold leading-tight">{compactName(s.name)}</span>
                    <span className="d6-chip d6-chip-plain d6-data shrink-0" title={s.sectionLabel}>{shortClass(s.sectionLabel)}</span>
                    <button type="button" className="d6-key d6-key-acc h-8 shrink-0 gap-1 px-2.5" onClick={() => setAnalysis({ kind: "result", studentId: s.studentId, name: personName(s.name) })} aria-label={`Analysis · ${personName(s.name)}`}>
                      <BarChart3 size={12} strokeWidth={2.4} /> <span className="hidden sm:inline">Analysis</span>
                    </button>
                    <button type="button" className="d6-key d6-key-round h-8 w-8 shrink-0" onClick={() => setInfoId(s.studentId)} aria-label={`Info · ${personName(s.name)}`} title="Open profile">
                      <Info size={14} strokeWidth={2.4} />
                    </button>
                    <span className="d6-data w-[48px] shrink-0 text-right text-[0.86rem] font-bold" style={{ color: s.avg == null ? "var(--ink-3)" : (s.avg ?? 0) < (data?.passMark ?? 50) ? "var(--danger)" : "var(--a-ink)" }}>
                      {s.avg == null ? "—" : `${Math.round(s.avg)}%`}
                    </span>
                  </div>
                ))}
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8" style={{ background: "linear-gradient(180deg, transparent, var(--card))" }} aria-hidden />
            </div>
          </Card>
        </Zone>
      )}

      {/* ============ BEHAVIOR — ranked worst first ============ */}
      {view === "behavior" && (
        <Zone z="coral" className="flex min-h-0 flex-1 flex-col">
          <Card className="d6-enter flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden p-3 sm:p-4" radius="leaf">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="d6-label">Concern · highest first</p>
              <div className="flex gap-1.5">
                {(["A", "B", "C", "D"] as const).map((g) => (
                  <span key={g} className={cn("d6-chip d6-data", g === "A" && "d6-sev-MINOR", g === "B" && "d6-sev-MODERATE", g === "C" && "d6-sev-MAJOR", g === "D" && "d6-sev-SEVERE")}>{g}</span>
                ))}
              </div>
            </div>
            <div className="relative min-h-0 flex-1">
              <div className="d6-scroll h-full space-y-1 pr-1">
                {isLoading && [1, 2, 3, 4, 5].map((i) => <Shimmer key={i} h={44} className="mb-1.5" />)}
                {!isLoading && (data?.behavior ?? []).length === 0 && <Empty icon={Users} text="No students" />}
                {(data?.behavior ?? []).map((s) => (
                  <div key={s.studentId} className="d6-row group">
                    <span className="min-w-0 flex-1 truncate text-[0.84rem] font-bold leading-tight">{compactName(s.name)}</span>
                    <span className="d6-chip d6-chip-plain d6-data shrink-0" title={s.sectionLabel}>{shortClass(s.sectionLabel)}</span>
                    <button type="button" className="d6-key d6-key-acc h-8 shrink-0 gap-1 px-2.5" onClick={() => setAnalysis({ kind: "behavior", studentId: s.studentId, name: personName(s.name), grade: s.grade })} aria-label={`Analysis · ${personName(s.name)}`}>
                      <BarChart3 size={12} strokeWidth={2.4} /> <span className="hidden sm:inline">Analysis</span>
                    </button>
                    <button type="button" className="d6-key d6-key-round h-8 w-8 shrink-0" onClick={() => setInfoId(s.studentId)} aria-label={`Info · ${personName(s.name)}`} title="Open profile">
                      <Info size={14} strokeWidth={2.4} />
                    </button>
                    <BehaviorGrade grade={s.grade} />
                  </div>
                ))}
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8" style={{ background: "linear-gradient(180deg, transparent, var(--card))" }} aria-hidden />
            </div>
          </Card>
        </Zone>
      )}

      {/* ============ SCHOOL — five showcase boards, each a DIFFERENT chart language ============ */}
      {view === "school" && (
        <div className="d6-stag flex flex-col gap-4 pb-2">
          {isLoading && <Spinner label="Boiling the school numbers…" />}
          {data && (
            <>
              <Showcase title="Top 10 Scoring Students" paletteStart="#6ee7b7" paletteMid="#a3e635" paletteEnd="#fbbf24">
                <CylinderColumns
                  max={100}
                  suffix="%"
                  legend
                  data={data.school.topPerformers.map((r) => ({ label: firstNameOf(r.name), value: r.value, id: r.name }))}
                />
              </Showcase>
              <Showcase title="Top 10 Failing Students" paletteStart="#fda4af" paletteMid="#f43f5e" paletteEnd="#9f1239">
                <LollipopChart
                  max={100}
                  suffix="%"
                  legend
                  data={data.school.failing.map((r) => ({ label: firstNameOf(r.name), value: r.value, id: r.name }))}
                />
              </Showcase>
              <Showcase title="Top 10 Bad Behavior" paletteStart="#f43f5e" paletteMid="#e879f9" paletteEnd="#7c3aed">
                <PillGauges
                  data={data.school.behavior.map((r) => ({ label: `${firstNameOf(r.name)} · ${shortClass(r.sectionLabel)}`, value: r.value, sub: r.sub, id: r.name }))}
                />
              </Showcase>
              <Showcase title="Top 10 Late Coming" paletteStart="#fbbf24" paletteMid="#fb923c" paletteEnd="#c2410c">
                <RibbonArea
                  data={data.school.late.map((r) => ({ label: firstNameOf(r.name), value: r.value, id: r.name }))}
                />
              </Showcase>
              <Showcase title="Top 10 Absent" paletteStart="#c084fc" paletteMid="#f472b6" paletteEnd="#6b21a8">
                <RingChart
                  data={data.school.absent.map((r) => ({ label: firstNameOf(r.name), value: r.value, id: r.name }))}
                />
              </Showcase>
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
      {infoId && <Dm6StudentProfile studentId={infoId} yearId={data?.yearId} onClose={() => setInfoId(null)} />}
    </div>
  );
}

/* ---------------- the sculpted hub tiles ---------------- */
function HubTile({ icon: Icon, label, zone, radius, watermark: Watermark, wide, count, badge, onClick }: { icon: LucideIcon; label: string; zone: Z; radius: "leaf" | "mirror" | "chamfer"; watermark: LucideIcon; wide?: boolean; count?: number; badge?: string; onClick: () => void }) {
  return (
    <Zone z={zone} className="h-full min-h-0">
      <button type="button" onClick={onClick} className={cn("d6-hero group relative flex w-full flex-col items-center justify-center gap-3 py-7 text-center", `d6-r-${radius}`, wide ? "min-h-[118px] sm:min-h-[138px]" : "min-h-[150px] sm:min-h-[180px]")}>
        <span className="d6-sweep" aria-hidden />
        <span className="d6-ribbon" style={{ width: 110, height: 110, top: -36, right: -30, transform: "rotate(22deg)" }} aria-hidden />
        <Watermark className="d6-watermark" size={140} strokeWidth={1.1} aria-hidden />
        <span className="d6-medal d6-medal-proud transition-transform group-hover:scale-105" style={{ width: 74, height: 74 }}>
          <Icon size={32} strokeWidth={2} />
        </span>
        <span className="d6-display relative z-[2] text-[1.3rem] leading-tight">{label}</span>
        <span className="relative z-[2] flex items-center gap-1.5">
          {count != null && <span className="d6-chip d6-data">{count}</span>}
          {badge != null && <span className="d6-chip d6-data">{badge}</span>}
        </span>
      </button>
    </Zone>
  );
}

function PickTile({ icon: Icon, label, zone, count, onClick }: { icon: LucideIcon; label: string; zone: Z; count?: number; onClick: () => void }) {
  return (
    <Zone z={zone}>
      <button type="button" className="d6-hero flex min-h-[74px] items-center gap-3.5 p-4 sm:p-5" onClick={onClick}>
        <span className="d6-sweep" aria-hidden />
        <span className="d6-medal" style={{ width: 48, height: 48 }}><Icon size={21} strokeWidth={2.1} /></span>
        <span className="d6-display relative z-[2] flex-1 text-[1.2rem]">{label}</span>
        {count != null && <span className="d6-chip relative z-[2] d6-data">{count}</span>}
        <ChevronLeft size={19} strokeWidth={2.4} className="relative z-[2] shrink-0 opacity-70 rotate-180" />
      </button>
    </Zone>
  );
}

/* first given name — compact labels for column charts */
function firstNameOf(name: string): string {
  return personName(name).split(/\s+/)[0] ?? name;
}

/* ---------------- behavior grade chip ---------------- */
function BehaviorGrade({ grade }: { grade: string }) {
  const zone = grade === "A" ? "emerald" : grade === "B" ? "gold" : grade === "C" ? "tangerine" : "rose";
  return (
    <Zone z={zone}>
      <span className="d6-chip d6-data shrink-0 justify-center px-2.5 py-1 text-[0.9rem]" style={{ minWidth: 34 }}>{grade}</span>
    </Zone>
  );
}

/* ============================================================
   RESULT ANALYSIS POPUP — subjects + graph + history
   ============================================================ */
type ProfileData = {
  academics: {
    overall: number | null; band: string | null; resultCount: number;
    subjects: { subjectId: string; subjectName: string; color: string; teacherName: string | null; avg: number | null }[];
    history: { yearId: string; sectionLabel: string; overall: number | null }[];
  };
};

function ResultAnalysisPopup({ studentId, yearId, name, passMark, onClose }: { studentId: string; yearId?: string; name: string; passMark?: number; onClose: () => void }) {
  const { data, isLoading } = useD6<ProfileData>(`/api/dm/students/${encodeURIComponent(studentId)}${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`);
  const mark = passMark ?? 50;
  const weak = (data?.academics.subjects ?? []).filter((s) => s.avg != null && (s.avg as number) < mark);
  return (
    <Zone z="emerald">
      <Popup open onClose={onClose} medallion={BarChart3} title={`${name} · Result`} width={620}>
        {isLoading || !data ? (
          <div className="space-y-3"><Shimmer h={60} /><Shimmer h={140} /></div>
        ) : (
          <div className="space-y-4">
            {/* overall hero score */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="d6-hero d6-r-pod flex min-w-[124px] flex-col items-center justify-center py-4" style={{ background: (data.academics.overall ?? 0) >= mark ? undefined : "linear-gradient(135deg,#ffe4e6 0%,#fda4af 52%,#e11d48 100%)", color: (data.academics.overall ?? 0) >= mark ? undefined : "#701a33" }}>
                <span className="d6-sweep" aria-hidden />
                <p className="d6-label relative z-[2]">Overall</p>
                <p className="d6-data relative z-[2] text-[1.9rem] font-bold leading-tight">{pctText(data.academics.overall, 1)}</p>
                {data.academics.band && <span className="d6-chip d6-chip-plain relative z-[2]">{data.academics.band}</span>}
              </div>
              <div className="min-w-[150px] flex-1 space-y-1">
                <p className="text-[0.8rem] font-semibold" style={{ color: "var(--ink-2)" }}>{data.academics.resultCount} results</p>
                <p className="text-[0.72rem] font-medium" style={{ color: "var(--ink-3)" }}>Pass mark {mark}%</p>
              </div>
            </div>

            {/* subject-by-subject colorful cylinders — a real chart */}
            {(() => {
              const scored = data.academics.subjects.filter((s) => s.avg != null);
              if (scored.length === 0) return <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No published results yet</p>;
              return (
                <div className="d6-showcase !p-3">
                  <CylinderColumns
                    max={100}
                    suffix="%"
                    height={150}
                    colors={scored.map((s) => [s.color, `color-mix(in srgb, ${s.color} 45%, #ffffff)`] as [string, string])}
                    data={scored.map((s) => ({ label: s.subjectName.slice(0, 3).toUpperCase(), value: s.avg as number, id: s.subjectId }))}
                  />
                </div>
              );
            })()}

            {/* clean subject rows */}
            <div className="space-y-2.5">
              {data.academics.subjects.filter((s) => s.avg != null).length === 0 && (
                <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No published results yet</p>
              )}
              {data.academics.subjects
                .filter((s) => s.avg != null)
                .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))
                .map((s) => (
                  <div key={s.subjectId} className="flex items-center gap-2.5" style={{ "--a": s.color, "--a-ink": s.color } as CSSProperties}>
                    <span className="d6-medal d6-data" style={{ width: 32, height: 32, borderRadius: "40%", fontSize: "0.6rem", "--a": s.color, "--a2": s.color, "--a-deep": s.color } as CSSProperties}>
                      {s.subjectName.slice(0, 3).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[0.86rem] font-bold" style={{ color: "var(--ink)" }}>{s.subjectName}</span>
                        <span className="d6-data shrink-0 text-[0.82rem] font-bold" style={{ color: (s.avg ?? 0) < mark ? "var(--danger)" : "var(--ink-2)" }}>
                          {s.avg == null ? "—" : `${Math.round(s.avg)}%`}
                        </span>
                      </div>
                      <div className="d6-hcyl mt-1" style={{ width: `${Math.max(3, s.avg ?? 0)}%`, "--c1": s.color, "--c2": `color-mix(in srgb, ${s.color} 50%, #ffffff)` } as CSSProperties} />
                      {s.teacherName && <p className="mt-0.5 truncate text-[0.66rem] font-medium" style={{ color: "var(--ink-3)" }}>{s.teacherName}</p>}
                    </div>
                  </div>
                ))}
            </div>

            {weak.length > 0 && (
              <div className="d6-well p-3.5">
                <p className="d6-label mb-1.5">Needs improvement</p>
                <div className="flex flex-wrap gap-1.5">
                  {weak.map((s) => <span key={s.subjectId} className="d6-chip d6-sev-SEVERE">{s.subjectName}</span>)}
                </div>
              </div>
            )}

            {data.academics.history.length > 0 && (
              <div>
                <p className="d6-label mb-1.5">Academic history</p>
                <div className="flex flex-wrap gap-1.5">
                  {data.academics.history.map((h) => (
                    <span key={h.yearId} className="d6-chip d6-chip-plain d6-data">{h.yearId} · {shortClass(h.sectionLabel)} · {h.overall == null ? "—" : `${Math.round(h.overall)}%`}</span>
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
   BEHAVIOR ANALYSIS POPUP — lates, absences, ticks + Edit mode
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
  const { data, isLoading, refetch } = useD6<BehaviorData>(path);
  const [edit, setEdit] = useState(false);
  const { loading, error, run } = useD6Post<unknown>();
  const [severity, setSeverity] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  const refresh = () => {
    void refetch();
    qc.invalidateQueries({ queryKey: ["d6", "/api/dm5/analysis"] });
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
    <Zone z="coral">
      <Popup
        open
        onClose={onClose}
        medallion={ShieldAlert}
        title={
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="d6-display truncate text-[1.3rem]">{name} · Behavior</span>
            {grade && <BehaviorGrade grade={grade} />}
          </span>
        }
        width={620}
        actions={
          <Key className="mr-1 h-10 gap-1.5 px-4 text-[0.82rem]" onClick={() => setEdit((e) => !e)}>
            {edit ? <Save size={14} strokeWidth={2.4} /> : <Pencil size={14} strokeWidth={2.4} />}
            {edit ? "Editing" : "Edit"}
          </Key>
        }
      >
        {isLoading || !data ? (
          <div className="space-y-3"><Shimmer h={60} /><Shimmer h={140} /></div>
        ) : (
          <div className="space-y-4">
            {/* summary — colored pill metrics */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex min-w-[110px] flex-col items-center gap-0.5 rounded-2 px-4 py-3" style={{ background: "color-mix(in srgb, var(--a) 12%, var(--card))", boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--a) 24%, transparent), inset 0 1px 0 rgba(255,255,255,.4)" }}>
                <span className="d6-data text-[1.8rem] font-bold" style={{ color: "var(--a-ink)" }}>{data.conduct.score}</span>
                <span className="d6-label">conduct</span>
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="d6-display text-[1.1rem]">{data.conduct.band.label}</p>
                <div className="flex flex-wrap gap-2">
                  <Pill2 label="Late" value={data.attendance.late} tone="#d97706" />
                  <Pill2 label="Absent" value={data.attendance.absent} tone="#e11d48" />
                  <Pill2 label="Ticks" value={data.conduct.active} tone="#7c3aed" />
                  <Pill2 label="Rate" value={pctText(data.attendance.rate, 1)} tone="#0d9488" isText />
                </div>
              </div>
            </div>

            {/* ticks / conduct records — editable */}
            <Card className="space-y-2 p-4">
              <p className="d6-label flex items-center gap-1.5"><ClipboardCheck size={13} strokeWidth={2.2} /> Ticks</p>
              {data.conduct.records.length === 0 && <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No incidents recorded</p>}
              {data.conduct.records.map((r) => (
                <div key={r.id} className={cn("d6-row flex-col items-stretch gap-1 py-2", "d6-sev-" + r.severity)}>
                  <div className="flex w-full items-center gap-2">
                    <span className="d6-chip shrink-0">{r.severityLabel}</span>
                    <span className="d6-data shrink-0 text-[0.72rem]" style={{ color: "var(--ink-3)" }}>{fmtDay(r.date)}</span>
                    <span className="min-w-0 flex-1" />
                    {edit && (
                      <span className="flex shrink-0 gap-1">
                        {SEV.map((s) => (
                          <button key={s} type="button" className={cn("d6-chip cursor-pointer d6-sev-" + s, (severity[r.id] ?? r.severity) !== s && "opacity-40 saturate-50")} onClick={() => setSeverity((m) => ({ ...m, [r.id]: s }))}>
                            {s[0] + s.slice(1).toLowerCase()}
                          </button>
                        ))}
                      </span>
                    )}
                  </div>
                  {edit ? (
                    <>
                      <textarea className="d6-input" rows={2} value={reasons[r.id] ?? r.reason} onChange={(e) => setReasons((m) => ({ ...m, [r.id]: e.target.value }))} aria-label="Corrected reason" />
                      <div className="flex flex-wrap items-center gap-2">
                        <input className="d6-input flex-1" placeholder="Audit note (required)" value={notes[r.id] ?? ""} onChange={(e) => setNotes((m) => ({ ...m, [r.id]: e.target.value }))} aria-label="Audit note" />
                        <button
                          type="button"
                          className="d6-key d6-key-acc gap-1.5 px-3.5 py-2 text-[0.78rem]"
                          disabled={loading || (notes[r.id] ?? "").trim().length < 3}
                          onClick={() =>
                            run(() => api("/api/admin/conduct", {
                              method: "PATCH",
                              body: JSON.stringify({ id: r.id, action: "edit", severity: severity[r.id] ?? r.severity, reason: reasons[r.id] ?? r.reason, auditNote: notes[r.id] }),
                            }))?.then((res) => { if (res !== null) refresh(); })
                          }
                        >
                          <Save size={13} strokeWidth={2.4} /> Save
                        </button>
                        <button
                          type="button"
                          className="d6-key gap-1.5 px-3.5 py-2 text-[0.78rem]"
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
                          <Trash2 size={13} strokeWidth={2.4} /> Remove
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="w-full text-[0.84rem] font-semibold" style={{ color: "var(--ink)" }}>{r.reason}</p>
                      <p className="w-full text-[0.68rem] font-medium" style={{ color: "var(--ink-3)" }}>Recorded by {r.recordedBy}</p>
                    </>
                  )}
                </div>
              ))}
              {error && <p className="text-[0.8rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
            </Card>

            {/* attendance ledger with correction */}
            <Card className="space-y-2 p-4">
              <p className="d6-label flex items-center gap-1.5"><CalendarX size={13} strokeWidth={2.2} /> Attendance ledger</p>
              <div className="d6-scroll max-h-[210px] space-y-1 pr-1">
                {data.attendance.ledger.length === 0 && <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No records</p>}
                {data.attendance.ledger.map((l, i) => (
                  <div key={i} className="flex items-center gap-2 text-[0.8rem]">
                    <span className="d6-data shrink-0 text-[0.72rem]" style={{ color: "var(--ink-3)" }}>{fmtDay(l.date).slice(0, 6)}</span>
                    {edit ? (
                      <select
                        className="d6-input flex-1 py-1 text-[0.78rem]"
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
                      <span className={cn("d6-chip", l.status === "LATE" && "d6-sev-MINOR", l.status === "ABSENT" && "d6-sev-SEVERE", l.status === "EXCUSED" && "d6-sev-MODERATE")}>{l.status.toLowerCase()}</span>
                    )}
                    {l.note && <span className="min-w-0 flex-1 truncate text-[0.74rem] font-medium" style={{ color: "var(--ink-2)" }}>{l.note}</span>}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        )}
      </Popup>
    </Zone>
  );
}

function Pill2({ label, value, tone, isText }: { label: string; value: number | string; tone: string; isText?: boolean }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full px-2.5 py-1" style={{ background: `color-mix(in srgb, ${tone} 13%, var(--card))`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${tone} 26%, transparent)` }}>
      <span className="d6-data text-[0.82rem] font-bold" style={{ color: tone }}>{value}</span>
      <span className="text-[0.62rem] font-bold uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>{label}</span>
      {!isText && <span className="sr-only">{` ${label} count`}</span>}
    </span>
  );
}
