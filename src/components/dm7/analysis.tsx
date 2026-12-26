"use client";
import { useMemo, useState, type CSSProperties } from "react";
import {
  ChartPie, Users, UserCheck, UserX, ChevronLeft, ChevronRight, Info, BarChart3,
  ShieldAlert, Trophy, Pencil, Save, Trash2, ClipboardCheck, CalendarX,
  type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/store";
import { useQueryClient } from "@tanstack/react-query";
import {
  Card, Chip, CylinderColumns, Empty, Gel, HeroCard, Key, LollipopChart, PillGauges,
  Popup, RibbonArea, RingChart, RingGauge, Showcase, Shimmer, Spinner, Watermark, Zone,
  compactName, fmtDay, pctText, personName, shortClass, useD7, useD7Post,
  type Zone as Z,
} from "./kit";
import { Dm7StudentProfile } from "./student-profile";
import { cn } from "@/lib/utils";

/* ============================================================
   ANALYSIS — Director Mode v7, jelly-clay flagship.
   Three sculpted hubs: Result (emerald), Behavior (coral),
   School (plum-gold). Data wiring is carried over verbatim
   from dm6: every number comes from the live /api/dm5/analysis
   payload and conduct edits inside the pop-ups refresh the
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

export function D7Analysis() {
  const [view, setView] = useState<View>("landing");
  const [tab, setTab] = useState<ResultTab>("all");
  const { data, isLoading } = useD7<AnalysisPayload>("/api/dm5/analysis");
  const [analysis, setAnalysis] = useState<{ kind: "result" | "behavior"; studentId: string; name: string; grade?: string } | null>(null);
  const [infoId, setInfoId] = useState<string | null>(null);

  /* pass/fail filter — exact dm6 logic */
  const rows = useMemo(() => {
    const r = data?.results ?? [];
    if (tab === "pass") return r.filter((s) => s.avg != null && s.avg >= (data?.passMark ?? 50));
    if (tab === "fail") return r.filter((s) => s.avg != null && s.avg < (data?.passMark ?? 50));
    return r;
  }, [data, tab]);

  const passCount = (data?.results ?? []).filter((s) => s.avg != null && s.avg >= (data?.passMark ?? 50)).length;
  const failCount = (data?.results ?? []).filter((s) => s.avg != null && s.avg < (data?.passMark ?? 50)).length;

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-3.5 p-3.5 sm:p-5">
      {/* header path */}
      <div className="d7-enter flex items-center gap-2.5">
        {view !== "landing" ? (
          <Key className="d7-key-round" style={{ width: 40, height: 40 }} onClick={() => setView(view === "result-list" ? "result" : "landing")} ariaLabel="Back">
            <ChevronLeft size={17} strokeWidth={2.5} />
          </Key>
        ) : (
          <Zone z="plum"><Gel icon={ChartPie} size={40} /></Zone>
        )}
        <h2 className="d7-display min-w-0 flex-1 truncate text-[1.25rem] sm:text-[1.5rem]">
          {view === "landing" ? "Analysis" : view === "result" ? "Result" : view === "result-list" ? (tab === "all" ? "All" : tab === "pass" ? "Passing" : "Failing") : view === "behavior" ? "Behavior" : "School"}
        </h2>
      </div>

      {/* ============ LANDING — asymmetric duo + wide chamfered hero ============ */}
      {view === "landing" && (
        <div className="d7-stag flex flex-1 flex-col justify-center gap-3 sm:gap-4">
          <div className="grid grid-cols-[1.15fr_0.85fr] gap-3 sm:grid-cols-2 sm:gap-4">
            <HubTile icon={BarChart3} label="Result" zone="emerald" radius="leaf" sweep="wave" count={data?.results.length} onClick={() => setView("result")} />
            <HubTile icon={ShieldAlert} label="Behavior" zone="coral" radius="mirror" sweep="ribbon" count={data?.behavior.length} onClick={() => setView("behavior")} />
          </div>
          <HubTile icon={Trophy} label="School" zone="plum" radius="chamfer" sweep="wave" wide badge={data ? pctText(data.schoolAvg, 1) : undefined} onClick={() => setView("school")} />
        </div>
      )}

      {/* ============ RESULT — All / Passing / Failing pick tiles ============ */}
      {view === "result" && (
        <div className="d7-stag mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-2.5">
          <PickTile icon={Users} label="All" zone="teal" count={data?.results.length} onClick={() => { setTab("all"); setView("result-list"); }} />
          <PickTile icon={UserCheck} label="Passing" zone="emerald" count={passCount} onClick={() => { setTab("pass"); setView("result-list"); }} />
          <PickTile icon={UserX} label="Failing" zone="coral" count={failCount} onClick={() => { setTab("fail"); setView("result-list"); }} />
        </div>
      )}

      {/* ============ RESULT LIST — single-line rows ============ */}
      {view === "result-list" && (
        <Zone z={tab === "pass" ? "emerald" : tab === "fail" ? "coral" : "teal"} className="flex min-h-0 flex-1 flex-col">
          <Card radius="leaf" className="d7-enter flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="d7-label">Pass mark · {data?.passMark ?? "—"}%</p>
              <Chip plain className="d7-data">{rows.length}</Chip>
            </div>
            <div className="relative min-h-0 flex-1">
              <div className="d7-scroll h-full space-y-1 overflow-y-auto pr-1">
                {isLoading && [1, 2, 3, 4, 5].map((i) => <Shimmer key={i} h={44} className="mb-1.5" />)}
                {!isLoading && rows.length === 0 && <Empty icon={Users} text="No students in this view" />}
                {rows.map((s, i) => (
                  <div key={s.studentId} className="d7-row group">
                    <span className="d7-data w-7 shrink-0 text-center text-[0.7rem] font-bold" style={{ color: "var(--ink-3)" }}>{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-[0.84rem] font-bold leading-tight">{compactName(s.name)}</span>
                    <span className="d7-chip d7-chip-plain d7-data shrink-0" title={s.sectionLabel}>{shortClass(s.sectionLabel)}</span>
                    <Key acc className="d7-key-sm shrink-0 gap-1" onClick={() => setAnalysis({ kind: "result", studentId: s.studentId, name: personName(s.name) })} ariaLabel={`Analysis · ${personName(s.name)}`}>
                      <BarChart3 size={12} strokeWidth={2.4} /> <span className="hidden sm:inline">Analysis</span>
                    </Key>
                    <Key className="d7-key-round shrink-0" style={{ width: 34, height: 34 }} onClick={() => setInfoId(s.studentId)} ariaLabel={`Info · ${personName(s.name)}`} title="Open profile">
                      <Info size={14} strokeWidth={2.4} />
                    </Key>
                    <span className="d7-data w-[48px] shrink-0 text-right text-[0.86rem] font-bold" style={{ color: s.avg == null ? "var(--ink-3)" : (s.avg ?? 0) < (data?.passMark ?? 50) ? "var(--danger)" : "var(--a-ink)" }}>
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

      {/* ============ BEHAVIOR — ranked worst (highest concern) first ============ */}
      {view === "behavior" && (
        <Zone z="coral" className="flex min-h-0 flex-1 flex-col">
          <Card radius="leaf" className="d7-enter flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="d7-label">Concern · highest first</p>
              <div className="flex gap-1.5">
                {(["A", "B", "C", "D"] as const).map((g) => (
                  <span key={g} className={cn("d7-chip d7-data", g === "A" && "d7-sev-MINOR", g === "B" && "d7-sev-MODERATE", g === "C" && "d7-sev-MAJOR", g === "D" && "d7-sev-SEVERE")}>{g}</span>
                ))}
              </div>
            </div>
            <div className="relative min-h-0 flex-1">
              <div className="d7-scroll h-full space-y-1 overflow-y-auto pr-1">
                {isLoading && [1, 2, 3, 4, 5].map((i) => <Shimmer key={i} h={44} className="mb-1.5" />)}
                {!isLoading && (data?.behavior ?? []).length === 0 && <Empty icon={Users} text="No students" />}
                {(data?.behavior ?? []).map((s) => (
                  <div key={s.studentId} className="d7-row group">
                    <span className="min-w-0 flex-1 truncate text-[0.84rem] font-bold leading-tight">{compactName(s.name)}</span>
                    <span className="d7-chip d7-chip-plain d7-data shrink-0" title={s.sectionLabel}>{shortClass(s.sectionLabel)}</span>
                    <Key acc className="d7-key-sm shrink-0 gap-1" onClick={() => setAnalysis({ kind: "behavior", studentId: s.studentId, name: personName(s.name), grade: s.grade })} ariaLabel={`Analysis · ${personName(s.name)}`}>
                      <BarChart3 size={12} strokeWidth={2.4} /> <span className="hidden sm:inline">Analysis</span>
                    </Key>
                    <Key className="d7-key-round shrink-0" style={{ width: 34, height: 34 }} onClick={() => setInfoId(s.studentId)} ariaLabel={`Info · ${personName(s.name)}`} title="Open profile">
                      <Info size={14} strokeWidth={2.4} />
                    </Key>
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
        <div className="d7-scroll d7-stag flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pb-2">
          {isLoading && <Spinner label="Boiling the school numbers" />}
          {!isLoading && !data && <Empty icon={Trophy} text="No analysis yet" />}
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
      {infoId && <Dm7StudentProfile studentId={infoId} yearId={data?.yearId} onClose={() => setInfoId(null)} />}
    </div>
  );
}

/* ---------------- the sculpted hub tiles ---------------- */
function HubTile({
  icon: Icon, label, zone, radius, sweep = "wave", wide, count, badge, onClick,
}: { icon: LucideIcon; label: string; zone: Z; radius: "leaf" | "mirror" | "chamfer"; sweep?: "wave" | "ribbon"; wide?: boolean; count?: number; badge?: string; onClick: () => void }) {
  return (
    <Zone z={zone} className="h-full min-h-0">
      <HeroCard
        radius={radius}
        className={cn(
          "group relative flex h-full w-full flex-col items-center justify-center gap-3 py-7 text-center",
          wide ? "min-h-[118px] sm:min-h-[138px]" : "min-h-[150px] sm:min-h-[180px]",
        )}
      >
        {sweep === "wave" && <span className="d7-wave" aria-hidden />}
        {sweep === "ribbon" && (
          <span className="d7-ribbon" style={{ width: 110, height: 110, top: -36, right: -30, transform: "rotate(22deg)" }} aria-hidden />
        )}
        <span className="d7-sweep" aria-hidden />
        <Watermark icon={Icon} size={140} />
        <Gel icon={Icon} size={wide ? 56 : 74} proud className="relative z-[2] transition-transform duration-200 group-hover:scale-105" />
        <span className="d7-display relative z-[2] text-[1.3rem] leading-tight">{label}</span>
        <span className="relative z-[2] flex items-center gap-1.5">
          {count != null && <Chip className="d7-data">{count}</Chip>}
          {badge != null && <Chip className="d7-data">{badge}</Chip>}
        </span>
        <button
          type="button"
          onClick={onClick}
          aria-label={`${label} analysis`}
          className="absolute inset-0 z-[4] cursor-pointer"
          style={{ borderRadius: "inherit", background: "transparent", border: "none" }}
        />
      </HeroCard>
    </Zone>
  );
}

/* ---------------- result pick tiles (All / Passing / Failing) ---------------- */
function PickTile({ icon: Icon, label, zone, count, onClick }: { icon: LucideIcon; label: string; zone: Z; count?: number; onClick: () => void }) {
  return (
    <Zone z={zone}>
      <HeroCard radius="pod" className="group relative flex min-h-[74px] w-full items-center gap-3.5 p-4 sm:p-5">
        <span className="d7-sweep" aria-hidden />
        <Gel icon={Icon} size={48} className="relative z-[2] shrink-0 transition-transform duration-200 group-hover:scale-105" />
        <span className="d7-display relative z-[2] min-w-0 flex-1 text-left text-[1.2rem]">{label}</span>
        {count != null && <Chip className="d7-data relative z-[2] shrink-0">{count}</Chip>}
        <ChevronRight size={19} strokeWidth={2.4} className="relative z-[2] shrink-0 opacity-70" />
        <button
          type="button"
          onClick={onClick}
          aria-label={`${label} — open list`}
          className="absolute inset-0 z-[4] cursor-pointer"
          style={{ borderRadius: "inherit", background: "transparent", border: "none" }}
        />
      </HeroCard>
    </Zone>
  );
}

/* first given name — compact labels for column charts */
function firstNameOf(name: string): string {
  return personName(name).split(/\s+/)[0] ?? name;
}

/* ---------------- behavior grade chip (A-D zones) ---------------- */
function BehaviorGrade({ grade }: { grade: string }) {
  const zone = grade === "A" ? "emerald" : grade === "B" ? "gold" : grade === "C" ? "tangerine" : "ruby";
  return (
    <Zone z={zone}>
      <span className="d7-chip d7-data shrink-0 justify-center px-2.5 py-1 text-[0.9rem]" style={{ minWidth: 34 }}>{grade}</span>
    </Zone>
  );
}

/* ============================================================
   RESULT ANALYSIS POPUP — ring gauge hero + subject cylinders
   + clean subject rows + history. Zero right-edge bleed.
   ============================================================ */
type ProfileData = {
  academics: {
    overall: number | null; band: string | null; resultCount: number;
    subjects: { subjectId: string; subjectName: string; color: string; teacherName: string | null; avg: number | null }[];
    history: { yearId: string; sectionLabel: string; overall: number | null }[];
  };
};

function ResultAnalysisPopup({ studentId, yearId, name, passMark, onClose }: { studentId: string; yearId?: string; name: string; passMark?: number; onClose: () => void }) {
  const { data, isLoading } = useD7<ProfileData>(`/api/dm/students/${encodeURIComponent(studentId)}${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`);
  const mark = passMark ?? 50;
  const weak = (data?.academics.subjects ?? []).filter((s) => s.avg != null && (s.avg as number) < mark);
  const scored = (data?.academics.subjects ?? []).filter((s) => s.avg != null);

  return (
    <Popup open onClose={onClose} zone="emerald" medallion={BarChart3} title={`${name} · Result`} width={620}>
      {isLoading || !data ? (
        <div className="space-y-3"><Shimmer h={60} /><Shimmer h={140} /></div>
      ) : (
        <div className="space-y-4">
          {/* overall hero — thick ring gauge, coral when below pass mark */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Zone z={(data.academics.overall ?? 0) >= mark ? "emerald" : "coral"} className="shrink-0">
              <RingGauge value={data.academics.overall} max={100} digits={1} suffix="%" label="Overall" size={112} width={11} />
            </Zone>
            <div className="min-w-[150px] flex-1 space-y-1.5">
              {data.academics.band && <span className="d7-chip">{data.academics.band}</span>}
              <p className="d7-data text-[0.95rem]">{data.academics.resultCount} results</p>
              <p className="d7-label">Pass mark {mark}%</p>
            </div>
          </div>

          {/* subject-by-subject jelly cylinders — colors straight from the payload */}
          {scored.length === 0 ? (
            <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No published results yet</p>
          ) : (
            <Showcase title="Subjects" paletteStart="#6ee7b7" paletteMid="#a3e635" paletteEnd="#fbbf24">
              <CylinderColumns
                max={100}
                suffix="%"
                height={150}
                colors={scored.map((s) => [s.color, `color-mix(in srgb, ${s.color} 45%, #ffffff)`] as [string, string])}
                data={scored.map((s) => ({ label: s.subjectName.slice(0, 3).toUpperCase(), value: s.avg as number, id: s.subjectId }))}
              />
            </Showcase>
          )}

          {/* clean subject rows — best first */}
          <div className="space-y-2.5">
            {scored.length === 0 && <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No published results yet</p>}
            {[...scored]
              .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))
              .map((s) => (
                <div key={s.subjectId} className="flex min-w-0 items-center gap-2.5" style={{ "--a": s.color, "--a-ink": s.color } as CSSProperties}>
                  <span className="d7-chip d7-data shrink-0 justify-center text-center" style={{ minWidth: 44 }}>{s.subjectName.slice(0, 3).toUpperCase()}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="min-w-0 truncate text-[0.86rem] font-bold" style={{ color: "var(--ink)" }}>{s.subjectName}</span>
                      <span className="d7-data shrink-0 text-[0.82rem] font-bold" style={{ color: (s.avg ?? 0) < mark ? "var(--danger)" : "var(--ink-2)" }}>
                        {s.avg == null ? "—" : `${Math.round(s.avg)}%`}
                      </span>
                    </div>
                    <div className="d7-hcyl mt-1" style={{ width: `${Math.max(3, s.avg ?? 0)}%`, "--c1": s.color, "--c2": `color-mix(in srgb, ${s.color} 50%, #ffffff)` } as CSSProperties} />
                    {s.teacherName && <p className="mt-0.5 min-w-0 truncate text-[0.66rem] font-medium" style={{ color: "var(--ink-3)" }}>{s.teacherName}</p>}
                  </div>
                </div>
              ))}
          </div>

          {weak.length > 0 && (
            <div className="d7-well p-3.5">
              <p className="d7-label mb-1.5">Needs improvement</p>
              <div className="flex flex-wrap gap-1.5">
                {weak.map((s) => <span key={s.subjectId} className="d7-chip d7-sev-SEVERE">{s.subjectName}</span>)}
              </div>
            </div>
          )}

          {data.academics.history.length > 0 && (
            <div>
              <p className="d7-label mb-1.5">Academic history</p>
              <div className="flex flex-wrap gap-1.5">
                {data.academics.history.map((h) => (
                  <span key={h.yearId} className="d7-chip d7-chip-plain d7-data">{h.yearId} · {shortClass(h.sectionLabel)} · {h.overall == null ? "—" : `${Math.round(h.overall)}%`}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Popup>
  );
}

/* ============================================================
   BEHAVIOR ANALYSIS POPUP — conduct score, colored pill
   metrics, editable ticks + attendance quick-correct.
   Exact dm6 flow: PATCH /api/admin/conduct and the roster
   read-modify-write POST to /api/admin/attendance.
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
  const { data, isLoading, refetch } = useD7<BehaviorData>(path);
  const [edit, setEdit] = useState(false);
  const { loading, error, run } = useD7Post<unknown>();
  const [severity, setSeverity] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  const refresh = () => {
    void refetch();
    qc.invalidateQueries({ queryKey: ["d7", "/api/dm5/analysis"] });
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
    <Popup
      open
      onClose={onClose}
      zone="coral"
      medallion={ShieldAlert}
      title={`${name} · Behavior`}
      width={620}
      actions={
        <Key className="mr-1 gap-1.5 text-[0.82rem]" onClick={() => setEdit((e) => !e)}>
          {edit ? <Save size={14} strokeWidth={2.4} /> : <Pencil size={14} strokeWidth={2.4} />}
          {edit ? "Editing" : "Edit"}
        </Key>
      }
    >
      {isLoading || !data ? (
        <div className="space-y-3"><Shimmer h={60} /><Shimmer h={140} /></div>
      ) : (
        <div className="space-y-4">
          {/* summary — conduct score pod + colored pill metrics */}
          <div className="flex flex-wrap items-center gap-3">
            <Card radius="pod" className="flex min-w-[110px] shrink-0 flex-col items-center gap-0.5 px-4 py-3">
              <span className="d7-data text-[1.8rem] font-bold leading-none" style={{ color: "var(--a-ink)" }}>{data.conduct.score}</span>
              <span className="d7-label">conduct</span>
            </Card>
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="d7-display flex min-w-0 items-center gap-2 text-[1.1rem]">
                <span className="truncate">{data.conduct.band.label}</span>
                {grade && <BehaviorGrade grade={grade} />}
              </p>
              <div className="flex flex-wrap gap-2">
                <Pill2 label="Late" value={data.attendance.late} tone="#d97706" />
                <Pill2 label="Absent" value={data.attendance.absent} tone="#e11d48" />
                <Pill2 label="Ticks" value={data.conduct.active} tone="#7c3aed" />
                <Pill2 label="Rate" value={pctText(data.attendance.rate, 1)} tone="#0d9488" isText />
              </div>
            </div>
          </div>

          {/* ticks / conduct records — editable */}
          <Card radius="squircle" className="space-y-2 p-4">
            <p className="d7-label flex items-center gap-1.5"><ClipboardCheck size={13} strokeWidth={2.2} /> Ticks</p>
            {data.conduct.records.length === 0 && <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No incidents recorded</p>}
            {data.conduct.records.map((r) => (
              <div key={r.id} className={cn("d7-row flex-col items-stretch gap-1 py-2", "d7-sev-" + r.severity)}>
                <div className="flex w-full min-w-0 items-center gap-2">
                  <span className="d7-chip shrink-0">{r.severityLabel}</span>
                  <span className="d7-data shrink-0 text-[0.72rem]" style={{ color: "var(--ink-3)" }}>{fmtDay(r.date)}</span>
                  <span className="min-w-0 flex-1" />
                  {edit && (
                    <span className="flex shrink-0 gap-1">
                      {SEV.map((s) => (
                        <button
                          key={s}
                          type="button"
                          className={cn("d7-chip cursor-pointer d7-sev-" + s, (severity[r.id] ?? r.severity) !== s && "opacity-40 saturate-50")}
                          onClick={() => setSeverity((m) => ({ ...m, [r.id]: s }))}
                        >
                          {s[0] + s.slice(1).toLowerCase()}
                        </button>
                      ))}
                    </span>
                  )}
                </div>
                {edit ? (
                  <>
                    <textarea className="d7-input" rows={2} value={reasons[r.id] ?? r.reason} onChange={(e) => setReasons((m) => ({ ...m, [r.id]: e.target.value }))} aria-label="Corrected reason" />
                    <div className="flex flex-wrap items-center gap-2">
                      <input className="d7-input min-w-0 flex-1" placeholder="Audit note (required)" value={notes[r.id] ?? ""} onChange={(e) => setNotes((m) => ({ ...m, [r.id]: e.target.value }))} aria-label="Audit note" />
                      <Key
                        acc
                        className="d7-key-sm gap-1.5"
                        disabled={loading || (notes[r.id] ?? "").trim().length < 3}
                        onClick={() =>
                          void run(() => api("/api/admin/conduct", {
                            method: "PATCH",
                            body: JSON.stringify({ id: r.id, action: "edit", severity: severity[r.id] ?? r.severity, reason: reasons[r.id] ?? r.reason, auditNote: notes[r.id] }),
                          }))?.then((res) => { if (res !== null) refresh(); })
                        }
                      >
                        <Save size={13} strokeWidth={2.4} /> Save
                      </Key>
                      <Key
                        className="d7-key-sm gap-1.5"
                        style={{ color: "var(--danger)" }}
                        disabled={loading || (notes[r.id] ?? "").trim().length < 3}
                        title="Void — keeps the row struck through in the ledger"
                        onClick={() =>
                          void run(() => api("/api/admin/conduct", {
                            method: "PATCH",
                            body: JSON.stringify({ id: r.id, action: "void", voidReason: notes[r.id] }),
                          }))?.then((res) => { if (res !== null) refresh(); })
                        }
                      >
                        <Trash2 size={13} strokeWidth={2.4} /> Remove
                      </Key>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="w-full min-w-0 break-words text-[0.84rem] font-semibold" style={{ color: "var(--ink)" }}>{r.reason}</p>
                    <p className="w-full min-w-0 truncate text-[0.68rem] font-medium" style={{ color: "var(--ink-3)" }}>Recorded by {r.recordedBy}</p>
                  </>
                )}
              </div>
            ))}
            {error && <p className="text-[0.8rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
          </Card>

          {/* attendance ledger with correction */}
          <Card radius="squircle" className="space-y-2 p-4">
            <p className="d7-label flex items-center gap-1.5"><CalendarX size={13} strokeWidth={2.2} /> Attendance ledger</p>
            <div className="d7-scroll max-h-[210px] space-y-1 overflow-y-auto pr-1">
              {data.attendance.ledger.length === 0 && <p className="text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No records</p>}
              {data.attendance.ledger.map((l, i) => (
                <div key={i} className="flex items-center gap-2 text-[0.8rem]">
                  <span className="d7-data shrink-0 text-[0.72rem]" style={{ color: "var(--ink-3)" }}>{fmtDay(l.date).slice(0, 6)}</span>
                  {edit ? (
                    <select
                      className="d7-input min-w-0 flex-1 py-1 text-[0.78rem]"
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
                    <span className={cn("d7-chip", l.status === "LATE" && "d7-sev-MINOR", l.status === "ABSENT" && "d7-sev-SEVERE", l.status === "EXCUSED" && "d7-sev-MODERATE")}>{l.status.toLowerCase()}</span>
                  )}
                  {l.note && <span className="min-w-0 flex-1 truncate text-[0.74rem] font-medium" style={{ color: "var(--ink-2)" }}>{l.note}</span>}
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </Popup>
  );
}

function Pill2({ label, value, tone, isText }: { label: string; value: number | string; tone: string; isText?: boolean }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full px-2.5 py-1" style={{ background: `color-mix(in srgb, ${tone} 13%, var(--card))`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${tone} 26%, transparent)` }}>
      <span className="d7-data text-[0.82rem] font-bold" style={{ color: tone }}>{value}</span>
      <span className="text-[0.62rem] font-bold uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>{label}</span>
      {!isText && <span className="sr-only">{` ${label} count`}</span>}
    </span>
  );
}
