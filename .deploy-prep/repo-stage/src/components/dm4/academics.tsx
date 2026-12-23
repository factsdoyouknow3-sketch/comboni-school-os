"use client";

import { useMemo, useState, type ComponentType, type CSSProperties } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import {
  BookOpenCheck, CalendarRange, CheckCircle2, ClipboardList, Grid3x3, Hourglass, Layers, Lock,
  PenSquare, Sigma,
} from "lucide-react";
import { api } from "@/lib/store";
import {
  fmtDate, fmtNum, fmtPct, TCard, TChip, TDialog, TEmpty, TErr, TGem, TMeter, TSkel, TScreen,
  TStat, TTabs, YearPicker, useYears,
} from "./kit";

/* ============================================================
   DM4 ACADEMICS — the results oversight console. Audit queues
   (draft → review → published), the grade × subject heat
   matrix and the class ladder. Read-only by design: marks and
   publishing stay with the teachers.
   ============================================================ */

type IconCmp = ComponentType<{ className?: string; strokeWidth?: number }>;
type Tab = "pipelines" | "matrix" | "classes";

type Analytics = {
  schoolAvg: number | null;
  gradeComparison: { gradeId: string; level: number; name: string; avg: number | null; students: number; results: number }[];
  sectionComparison: { sectionId: string; gradeId: string; gradeLevel: number; label: string; avg: number | null; students: number }[];
  subjectPerf: { subjectId: string; name: string; code: string; color: string; avg: number | null; results: number }[];
  gradeSubjectMatrix: { gradeId: string; level: number; subjectId: string; avg: number | null; results: number }[];
};
type Assessment = {
  id: string; name: string; type: string; maxScore: number; date: string; status: string;
  subject: { id: string; name: string; code: string; color: string };
  sectionLabel: string; teacher: { id: string; fullName: string; title: string } | null;
  completed: number; roster: number;
};
type Pipeline = { assessments: Assessment[] };
type HeatCell = { gradeId: string; level: number; gradeName: string; subjectId: string; subjectName: string; avg: number; results: number };

function usePipeline(status: "DRAFT" | "REVIEW" | "PUBLISHED", yearId: string, enabled: boolean) {
  return useQuery<Pipeline>({
    queryKey: ["dm4-results", status, yearId],
    queryFn: () => api<Pipeline>(`/api/admin/results?status=${status}&yearId=${encodeURIComponent(yearId)}`),
    enabled,
    staleTime: 15_000,
  });
}

export function Dm4Academics() {
  const years = useYears();
  const currentYearId = years.data?.find((y) => y.isCurrent)?.id;
  const [yearId, setYearId] = useState("");
  const [tab, setTab] = useState<Tab>("pipelines");
  const [cell, setCell] = useState<HeatCell | null>(null);
  const activeYear = yearId || currentYearId || "";

  const an = useQuery<Analytics>({
    queryKey: ["dm4-academics", activeYear],
    queryFn: () => api<Analytics>(`/api/dm/analytics?yearId=${encodeURIComponent(activeYear)}`),
    enabled: years.isSuccess,
    staleTime: 15_000,
  });
  const draftQ = usePipeline("DRAFT", activeYear, years.isSuccess);
  const reviewQ = usePipeline("REVIEW", activeYear, years.isSuccess);
  const publishedQ = usePipeline("PUBLISHED", activeYear, years.isSuccess);

  const entered = useMemo(
    () => [draftQ.data, reviewQ.data, publishedQ.data].reduce(
      (n, d) => n + (d?.assessments.reduce((m, a) => m + a.completed, 0) ?? 0), 0),
    [draftQ.data, reviewQ.data, publishedQ.data],
  );
  const queuesBusy = draftQ.isLoading || reviewQ.isLoading || publishedQ.isLoading;

  const heatSubjects = useMemo(() => {
    const names = new Map<string, string>();
    for (const s of an.data?.subjectPerf ?? []) names.set(s.subjectId, s.name);
    const withData = new Set<string>();
    for (const c of an.data?.gradeSubjectMatrix ?? []) if (c.avg != null) withData.add(c.subjectId);
    return [...names.entries()].filter(([id]) => withData.has(id));
  }, [an.data]);
  const heat = useMemo(() => {
    const m = new Map<string, { avg: number | null; results: number }>();
    for (const c of an.data?.gradeSubjectMatrix ?? []) m.set(`${c.gradeId}:${c.subjectId}`, c);
    return m;
  }, [an.data]);
  const ladder = useMemo(
    () => (an.data?.sectionComparison ?? []).filter((s) => s.avg != null).sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0)),
    [an.data],
  );
  const bucket = (avg: number | null): number => (avg == null ? 0 : avg < 40 ? 1 : avg < 55 ? 2 : avg < 70 ? 3 : 4);

  return (
    <TScreen zone="violet" overline="Director Mode · Academics" title="Results" icon={PenSquare}
      sub={an.data ? `school average ${fmtPct(an.data.schoolAvg)} · published work only` : undefined}
      pills={<TChip tone="mute" dot>read-only audit</TChip>}
    >
      {/* year rail */}
      <div className="tcard mt-4 p-3 flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-2 min-w-0">
          <TGem icon={CalendarRange} sm soft />
          <span className="tv-eyebrow">Academic year</span>
        </span>
        <div className="w-[160px]">
          <YearPicker years={years.data ?? []} value={activeYear} onChange={setYearId} currentYearId={currentYearId} compact />
        </div>
        {activeYear && (
          <TChip tone={activeYear === currentYearId ? "ok" : "info"} dot>
            {activeYear === currentYearId ? "live school year" : "viewing history"}
          </TChip>
        )}
      </div>

      {/* the read-only banner */}
      <div className="tcard mt-3 p-3 flex flex-wrap items-center gap-2.5">
        <TGem icon={Lock} sm soft />
        <p className="min-w-0 flex-1 text-[12px] font-[600] text-[var(--tv-ink-2)]">
          Teachers own the marks — this is the Director's live audit.
        </p>
        <TChip tone="mute">read-only</TChip>
      </div>

      {/* stat rail */}
      <div className="tv-sec">The audit in numbers</div>
      <div className="tgrid tgrid--stats">
        {queuesBusy || an.isLoading ? (
          Array.from({ length: 6 }).map((_, i) => <TSkel key={i} h={86} />)
        ) : (
          <>
            <TStat icon={CheckCircle2} label="Published" value={fmtNum(publishedQ.data?.assessments.length ?? 0)} tone="ok" hint="live on report cards" />
            <TStat icon={Hourglass} label="In review" value={fmtNum(reviewQ.data?.assessments.length ?? 0)} tone="warn" hint="awaiting sign-off" />
            <TStat icon={PenSquare} label="Drafts" value={fmtNum(draftQ.data?.assessments.length ?? 0)} hint="teachers still entering" />
            <TStat icon={Sigma} label="Marks entered" value={fmtNum(entered)} hint="across every queue" />
            <TStat icon={BookOpenCheck} label="School average" value={fmtPct(an.data?.schoolAvg ?? null)} hint="published results" />
            <TStat icon={Layers} label="Classes ranked" value={fmtNum(ladder.length)} hint="on the ladder" />
          </>
        )}
      </div>

      {/* tabs */}
      <div className="mt-4 overflow-x-auto tv-scroll pb-1">
        <TTabs value={tab} onChange={setTab} ariaLabel="Results views" items={[
          { key: "pipelines", label: "Pipelines", icon: Layers },
          { key: "matrix", label: "Heat matrix", icon: Grid3x3 },
          { key: "classes", label: "Classes", icon: Sigma },
        ]} />
      </div>

      {/* ---------- pipelines: the three audit queues ---------- */}
      {tab === "pipelines" && (
        <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-3">
          <QueueCard label="Drafts" hint="teachers still entering marks" emptyCap="No drafts" icon={PenSquare} tone="mute" q={draftQ} />
          <QueueCard label="In review" hint="awaiting sign-off" emptyCap="Nothing in review" icon={Hourglass} tone="warn" q={reviewQ} />
          <QueueCard label="Published" hint="live on report cards" emptyCap="Nothing published yet" icon={CheckCircle2} tone="ok" q={publishedQ} />
        </div>
      )}

      {/* ---------- heat matrix ---------- */}
      {tab === "matrix" && (
        <TCard className="mt-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="min-w-0">
              <p className="font-bricolage font-[800] text-[14px]">Grade × subject</p>
              <p className="text-[10.5px] font-[600] text-[var(--tv-ink-3)]">published averages · tap a cell for the class split</p>
            </div>
            <span className="flex items-center gap-1.5" aria-hidden>
              <span className="text-[9px] font-[700] text-[var(--tv-ink-3)]">weak</span>
              <span className="h-2.5 w-20 rounded-full" style={{ background: "linear-gradient(90deg, var(--tv-well), var(--z))" }} />
              <span className="text-[9px] font-[700] text-[var(--tv-ink-3)]">strong</span>
            </span>
          </div>
          {an.isLoading ? (
            <TSkel h={260} />
          ) : an.isError ? (
            <TErr msg={(an.error as Error).message} retry={() => an.refetch()} />
          ) : heatSubjects.length === 0 ? (
            <TEmpty icon={Grid3x3} cap="No published results yet" sub="The matrix fills as teachers publish assessments." />
          ) : (
            <div className="overflow-x-auto tv-scroll pb-2">
              <table className="w-full min-w-[520px] border-separate" style={{ borderSpacing: 3 }}>
                <thead>
                  <tr>
                    <th className="tv-eyebrow pb-1" aria-label="Grade" />
                    {heatSubjects.map(([id, name]) => (
                      <th key={id} className="tv-eyebrow pb-1 text-center" title={name}>{id}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(an.data?.gradeComparison ?? []).map((g) => (
                    <tr key={g.gradeId}>
                      <th className="tv-num text-[11px] pr-1 text-right whitespace-nowrap" title={g.name}>G{g.level}</th>
                      {heatSubjects.map(([sid, sname]) => {
                        const c = heat.get(`${g.gradeId}:${sid}`);
                        const avg = c?.avg ?? null;
                        const label = `${g.name} · ${sname}: ${avg != null ? `${fmtPct(avg)} (${c?.results ?? 0} results)` : "no results"}`;
                        return (
                          <td key={sid} className="p-0">
                            {avg != null ? (
                              <button type="button" className="theat theat--btn w-full" data-v={bucket(avg)} title={label}
                                aria-label={label}
                                onClick={() => setCell({ gradeId: g.gradeId, level: g.level, gradeName: g.name, subjectId: sid, subjectName: sname, avg, results: c?.results ?? 0 })}>
                                {Math.round(avg)}
                              </button>
                            ) : (
                              <div className="theat" data-v={0} title={label} aria-label={label}>·</div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TCard>
      )}

      {/* ---------- class ladder ---------- */}
      {tab === "classes" && (
        <TCard className="mt-4 p-4">
          <div className="mb-3">
            <p className="font-bricolage font-[800] text-[14px]">Class ladder</p>
            <p className="text-[10.5px] font-[600] text-[var(--tv-ink-3)]">strongest classes first · published averages · relative to the field</p>
          </div>
          {an.isLoading ? (
            <TSkel h={260} />
          ) : an.isError ? (
            <TErr msg={(an.error as Error).message} retry={() => an.refetch()} />
          ) : ladder.length === 0 ? (
            <TEmpty icon={Sigma} cap="Nothing published yet" sub="Classes join the ladder as results go live." />
          ) : (() => {
            const lo = Math.min(...ladder.map((s) => s.avg ?? 0));
            const hi = Math.max(...ladder.map((s) => s.avg ?? 0));
            const span = Math.max(6, hi - lo);
            return (
              <div className="flex flex-col gap-1.5 max-h-[62vh] overflow-y-auto tv-scroll pr-1">
                {ladder.map((s, i) => (
                  <div key={s.sectionId} className="flex items-center gap-2.5">
                    <span className="tv-num text-[11px] w-5 text-center text-[var(--tv-ink-3)]">{i + 1}</span>
                    <span className="tv-num text-[12px] font-[700] w-[58px] shrink-0 truncate" title={s.label}>{s.label.replace("Grade ", "")}</span>
                    <TMeter value={Math.max(8, Math.round((((s.avg ?? 0) - lo) / span) * 92) + 8)} label={`Average — ${s.label}`} className="flex-1" />
                    <span className="tv-num text-[12px] w-[52px] text-right shrink-0">{fmtPct(s.avg)}</span>
                    <span className="tv-num hidden sm:block text-[10px] text-[var(--tv-ink-3)] w-[56px] text-right" title="students">{s.students}p</span>
                  </div>
                ))}
              </div>
            );
          })()}
        </TCard>
      )}

      <CellDialog cell={cell} yearId={activeYear} published={publishedQ.data?.assessments ?? []} onClose={() => setCell(null)} />
    </TScreen>
  );
}

/* ---------- one assessment in an audit queue ---------- */
function AssessmentRow({ a }: { a: Assessment }) {
  const gem = { "--z": a.subject.color, "--z-2": a.subject.color, "--z-deep": a.subject.color } as CSSProperties;
  return (
    <div className="rounded-[14px] p-2.5 border border-[var(--tv-edge)] bg-[var(--tv-card-2)] flex flex-col gap-2">
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="tgem tgem--sm" style={gem}>
          <ClipboardList className="h-[13px] w-[13px]" strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-[700] text-[12.5px] leading-tight" title={a.name}>{a.name}</p>
          <p className="truncate text-[10.5px] font-[600] text-[var(--tv-ink-3)]"
            title={`${a.subject.name} · ${a.sectionLabel} · ${a.teacher?.fullName ?? "unassigned"}`}>
            {a.subject.name} · {a.sectionLabel} · {a.teacher?.fullName ?? "—"}
          </p>
        </div>
        <span className="tv-num text-[10px] text-[var(--tv-ink-3)] shrink-0" title={fmtDate(a.date)}>{fmtDate(a.date).slice(0, 6)}</span>
      </div>
      <div className="flex items-center gap-2">
        <TMeter value={a.completed} max={Math.max(a.roster, 1)} label={`Marks entered — ${a.name}`} className="flex-1" />
        <span className="tv-num text-[10px] text-[var(--tv-ink-2)] shrink-0 whitespace-nowrap" title={`${a.completed} of ${a.roster} marks entered`}>
          {a.completed}/{a.roster} marks
        </span>
      </div>
    </div>
  );
}

/* ---------- one audit queue column ---------- */
function QueueCard({ label, hint, emptyCap, icon: Icon, tone, q }: {
  label: string; hint: string; emptyCap: string; icon: IconCmp; tone: "ok" | "warn" | "mute"; q: UseQueryResult<Pipeline>;
}) {
  return (
    <TCard className="p-4">
      <div className="flex items-center gap-2.5 mb-3">
        <TGem icon={Icon} sm soft />
        <div className="min-w-0 flex-1">
          <p className="font-bricolage font-[800] text-[14px] leading-tight">{label}</p>
          <p className="text-[10.5px] font-[600] text-[var(--tv-ink-3)] truncate" title={hint}>{hint}</p>
        </div>
        <TChip tone={tone}>{q.data?.assessments.length ?? 0}</TChip>
      </div>
      {q.isLoading ? (
        <div className="flex flex-col gap-2">{Array.from({ length: 3 }).map((_, i) => <TSkel key={i} h={78} />)}</div>
      ) : q.isError ? (
        <TErr msg={(q.error as Error).message} retry={() => q.refetch()} />
      ) : (q.data?.assessments ?? []).length === 0 ? (
        <TEmpty icon={Icon} cap={emptyCap} sub="This queue is clear." />
      ) : (
        <div className="flex flex-col gap-2 max-h-[440px] overflow-y-auto tv-scroll pr-1">
          {q.data?.assessments.map((a) => <AssessmentRow key={a.id} a={a} />)}
        </div>
      )}
    </TCard>
  );
}

/* ---------- heat cell drill-down: class split for grade × subject ---------- */
function CellDialog({ cell, yearId, published, onClose }: {
  cell: HeatCell | null; yearId: string; published: Assessment[]; onClose: () => void;
}) {
  const scoped = useQuery<Analytics>({
    queryKey: ["dm4-academics-cell", yearId, cell?.gradeId, cell?.subjectId],
    queryFn: () => api<Analytics>(
      `/api/dm/analytics?yearId=${encodeURIComponent(yearId)}&gradeId=${cell!.gradeId}&subjectId=${cell!.subjectId}`),
    enabled: !!cell,
    staleTime: 15_000,
  });
  const sections = (scoped.data?.sectionComparison ?? []).filter((s) => s.gradeId === cell?.gradeId && s.avg != null);
  const fallback = cell
    ? published.filter((a) => a.subject.id === cell.subjectId && new RegExp(`^Grade ${cell.level}[A-Za-z]`).test(a.sectionLabel))
    : [];
  return (
    <TDialog open={!!cell} onOpenChange={(v) => !v && onClose()} icon={Grid3x3} zone="violet"
      title={cell ? `G${cell.level} · ${cell.subjectName}` : ""} sub={cell ? `${cell.gradeName} · average ${fmtPct(cell.avg)} · ${cell.results} results` : undefined}>
      {scoped.isLoading ? (
        <div className="flex flex-col gap-2">{Array.from({ length: 3 }).map((_, i) => <TSkel key={i} h={52} />)}</div>
      ) : scoped.isError ? (
        <TErr msg={(scoped.error as Error).message} retry={() => scoped.refetch()} />
      ) : sections.length > 0 ? (
        <div className="flex flex-col gap-2.5">
          <p className="tv-eyebrow">Class averages · this subject</p>
          {sections.map((s) => (
            <div key={s.sectionId} className="flex items-center gap-2.5">
              <span className="tv-num text-[12px] font-[700] w-[64px] shrink-0 truncate" title={s.label}>{s.label.replace("Grade ", "")}</span>
              <TMeter value={s.avg ?? 0} label={`Average — ${s.label}`} className="flex-1" />
              <span className="tv-num text-[12px] w-[52px] text-right shrink-0">{fmtPct(s.avg)}</span>
              <span className="tv-num text-[10px] text-[var(--tv-ink-3)] w-[54px] text-right shrink-0 hidden sm:block" title="students">{s.students}p</span>
            </div>
          ))}
        </div>
      ) : fallback.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="tv-eyebrow">No class averages yet · published work</p>
          {fallback.map((a) => <AssessmentRow key={a.id} a={a} />)}
        </div>
      ) : (
        <TEmpty icon={Grid3x3} cap="Nothing published here" sub="No averages or assessments for this grade and subject yet." />
      )}
    </TDialog>
  );
}
