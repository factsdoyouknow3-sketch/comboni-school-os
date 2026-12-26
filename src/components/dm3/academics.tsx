"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpenCheck, CheckCircle2, ClipboardList, Grid3x3, Hourglass, PenSquare, Sigma } from "lucide-react";
import { api, useNav } from "@/lib/store";
import { cn } from "@/lib/utils";
import {
  PCard, PChip, PEmpty, PScreen, PSecHead, PSkeleton, PStat, PTabs,
  YearPicker, fmtNum, fmtPct, fmtDate,
} from "./kit";

/* ============================================================
   ACADEMICS — the results oversight center. Heat matrix
   (grade × subject), section ladder, and the publishing
   pipeline. Marks stay with teachers; the Director audits.
   ============================================================ */

type Analytics = {
  years: { id: string; name: string; isCurrent: boolean }[];
  totals: { students: number; teachers: number; results: number; subjectsTaught: number };
  schoolAvg: number | null;
  gradeComparison: { gradeId: string; level: number; name: string; avg: number | null; students: number; results: number }[];
  sectionComparison: { sectionId: string; gradeId: string; gradeLevel: number; label: string; avg: number | null; students: number }[];
  subjectPerf: { subjectId: string; name: string; code: string; color: string; avg: number | null; results: number }[];
  gradeSubjectMatrix: { gradeId: string; level: number; subjectId: string; avg: number | null; results: number }[];
};
type Pipeline = {
  assessments: {
    id: string; name: string; type: string; maxScore: number; date: string; status: string;
    subject: { id: string; name: string; code: string; color: string };
    sectionLabel: string; teacher: { id: string; fullName: string; title: string } | null;
    completed: number; roster: number;
  }[];
};

export function Dm3Academics() {
  const nav = useNav();
  const [yearId, setYearId] = React.useState("");
  const [tab, setTab] = React.useState("matrix");

  const { data: yearsData } = useQuery<{ years: { id: string; name: string; isCurrent: boolean }[] }>({
    queryKey: ["dm3-years"],
    queryFn: () => api("/api/dm/years"),
    staleTime: 60_000,
  });
  const activeYear = yearId || yearsData?.years.find((y) => y.isCurrent)?.id || yearsData?.years[0]?.id || "";

  const { data: an, isLoading } = useQuery<Analytics>({
    queryKey: ["dm-analytics", activeYear, "", "", ""],
    queryFn: () => api<Analytics>(`/api/dm/analytics${activeYear ? `?yearId=${encodeURIComponent(activeYear)}` : ""}`),
    staleTime: 15_000,
  });

  const draftQ = useQuery<Pipeline>({
    queryKey: ["dm-pipeline", "DRAFT", activeYear],
    queryFn: () => api<Pipeline>(`/api/admin/results?status=DRAFT${activeYear ? `&yearId=${encodeURIComponent(activeYear)}` : ""}`),
    staleTime: 15_000,
  });
  const reviewQ = useQuery<Pipeline>({
    queryKey: ["dm-pipeline", "REVIEW", activeYear],
    queryFn: () => api<Pipeline>(`/api/admin/results?status=REVIEW${activeYear ? `&yearId=${encodeURIComponent(activeYear)}` : ""}`),
    staleTime: 15_000,
  });
  const publishedQ = useQuery<Pipeline>({
    queryKey: ["dm-pipeline", "PUBLISHED", activeYear],
    queryFn: () => api<Pipeline>(`/api/admin/results?status=PUBLISHED${activeYear ? `&yearId=${encodeURIComponent(activeYear)}` : ""}`),
    staleTime: 15_000,
  });
  const pipelineQs: Record<string, { label: string; icon: typeof PenSquare; query: typeof draftQ }> = {
    draft: { label: "Drafts", icon: PenSquare, query: draftQ },
    review: { label: "In review", icon: Hourglass, query: reviewQ },
    published: { label: "Published", icon: CheckCircle2, query: publishedQ },
  };

  const subjects = an?.subjectPerf ?? [];
  const grades = an?.gradeComparison ?? [];
  const heatRows = grades;
  const heatSubjects = React.useMemo(() => {
    const seen = new Map<string, string>();
    for (const s of subjects) seen.set(s.subjectId, s.name);
    const matrixSubjects = new Set<string>();
    for (const cell of an?.gradeSubjectMatrix ?? []) if (cell.avg != null) matrixSubjects.add(cell.subjectId);
    return [...seen.entries()].filter(([id]) => matrixSubjects.has(id));
  }, [an]);
  const heat = React.useMemo(() => {
    const m = new Map<string, { avg: number | null; results: number }>();
    for (const cell of an?.gradeSubjectMatrix ?? []) m.set(`${cell.gradeId}:${cell.subjectId}`, cell);
    return m;
  }, [an]);

  const sections = (an?.sectionComparison ?? []).filter((s) => s.avg != null).sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0));

  return (
    <PScreen
      zone="iris"
      overline="Director · Academics"
      title="Results"
      icon={PenSquare}
      pills={
        <>
          <YearPicker yearId={activeYear} onChange={setYearId} zone="iris" />
          <PChip dot>{an ? `${fmtNum(an.totals.results)} results` : "…"}</PChip>
        </>
      }
    >
      <PTabs
        className="pv-rise"
        value={tab}
        onChange={setTab}
        tabs={[
          { key: "matrix", label: "Heat matrix", icon: Grid3x3 },
          { key: "sections", label: "Sections", icon: Sigma },
          { key: "draft", label: "Drafts", icon: PenSquare, badge: draftQ.data?.assessments.length || undefined },
          { key: "review", label: "Review", icon: Hourglass, badge: reviewQ.data?.assessments.length || undefined },
          { key: "published", label: "Published", icon: CheckCircle2 },
        ]}
      />

      {/* ---------- stat rail ---------- */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pv-rise-2">
        {isLoading ? Array.from({ length: 4 }).map((_, i) => <PSkeleton key={i} h={96} className="rounded-[22px]" />) : (
          <>
            <PStat icon={Sigma} value={an?.schoolAvg != null ? fmtPct(an.schoolAvg) : "—"} label="School average" sub={an ? `${fmtNum(an.totals.subjectsTaught)} subjects taught` : undefined} onClick={() => nav.navigate("dm-analytics")} />
            <PStat icon={CheckCircle2} value={fmtNum(publishedQ.data?.assessments.length ?? 0)} label="Published tests" />
            <PStat icon={Hourglass} value={fmtNum(reviewQ.data?.assessments.length ?? 0)} label="Awaiting review" />
            <PStat icon={PenSquare} value={fmtNum(draftQ.data?.assessments.length ?? 0)} label="Drafts" />
          </>
        )}
      </section>

      {/* ---------- heat matrix ---------- */}
      {tab === "matrix" && (
        <PCard className="pv-rise-3">
          <PSecHead
            icon={Grid3x3}
            title="Grade × subject"
            hint="published averages · deeper shade = stronger"
            right={(
              <span className="flex items-center gap-1.5" aria-hidden>
                <span className="text-[9px] font-bold" style={{ color: "var(--ink-3)" }}>weak</span>
                <span className="h-2.5 w-24 rounded-full" style={{ background: "linear-gradient(90deg, color-mix(in srgb, var(--z) 10%, transparent), var(--z))" }} />
                <span className="text-[9px] font-bold" style={{ color: "var(--ink-3)" }}>strong</span>
              </span>
            )}
          />
          {isLoading ? <PSkeleton h={260} /> : heatSubjects.length === 0 ? (
            <PEmpty icon={Grid3x3} title="No published results yet" hint="The matrix fills as teachers publish." />
          ) : (
            <div className="overflow-x-auto pv-scroll pb-3 pt-1">
              <table className="w-full min-w-[520px] border-separate" style={{ borderSpacing: 3 }}>
                <thead>
                  <tr>
                    <th className="pf-label pb-1" />
                    {heatSubjects.map(([id, name]) => (
                      <th key={id} className="pf-label pb-1 text-center" title={name}>{id}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {heatRows.map((g) => (
                    <tr key={g.gradeId}>
                      <th className="pf-label pr-1 text-right whitespace-nowrap">G{g.level}</th>
                      {heatSubjects.map(([sid]) => {
                        const cell = heat.get(`${g.gradeId}:${sid}`);
                        const avg = cell?.avg ?? null;
                        return (
                          <td key={sid} className="p-0">
                            <div
                              className="pheat"
                              style={avg != null ? {
                                background: `color-mix(in srgb, var(--z) ${Math.max(8, Math.round(avg * 0.62))}%, transparent)`,
                                color: avg >= 70 ? "var(--ink)" : "var(--ink-2)",
                                boxShadow: `inset 0 0 0 1px color-mix(in srgb, var(--z) ${Math.max(12, Math.round(avg * 0.5))}%, transparent)`,
                              } : undefined}
                              title={`${g.name} · ${subjects.find((s) => s.subjectId === sid)?.name ?? sid}: ${avg != null ? `${fmtPct(avg)} (${cell?.results ?? 0} results)` : "no results"}`}
                            >
                              {avg != null ? Math.round(avg) : "·"}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </PCard>
      )}

      {/* ---------- sections ladder ---------- */}
      {tab === "sections" && (
        <PCard className="pv-rise-3">
          <PSecHead icon={Sigma} title="Section ladder" hint="strongest classes first · published averages" />
          {isLoading ? <PSkeleton h={260} /> : sections.length === 0 ? (
            <PEmpty icon={Sigma} title="Nothing published yet" />
          ) : (() => {
            const lo = Math.min(...sections.map((s) => s.avg ?? 0));
            const hi = Math.max(...sections.map((s) => s.avg ?? 0));
            const span = Math.max(6, hi - lo);
            return (
              <div className="space-y-1">
                <div className="flex px-2 pb-1">
                  <span className="w-[104px] shrink-0" />
                  <span className="flex-1 pf-label">average · relative to the field</span>
                  <span className="w-[48px] shrink-0 text-right pf-label">avg</span>
                  <span className="hidden sm:block w-[52px] text-right pf-label">students</span>
                </div>
                {sections.map((s, i) => (
                  <div key={s.sectionId} className="prow !py-2">
                    <span className="pv-num w-6 text-center text-[11px] font-bold" style={{ color: "var(--ink-3)" }}>{i + 1}</span>
                    <span className="pv-num w-[74px] shrink-0 text-[12px] font-bold">{s.label.replace("Grade ", "")}</span>
                    <div className="pmeter min-w-0 flex-1"><span style={{ width: `${Math.max(8, Math.round((((s.avg ?? 0) - lo) / span) * 92) + 8)}%` }} /></div>
                    <span className="pv-num w-[48px] shrink-0 text-right text-[12.5px] font-bold">{fmtPct(s.avg)}</span>
                    <span className="pv-num hidden sm:block w-[52px] text-right text-[10px]" style={{ color: "var(--ink-3)" }}>{s.students}</span>
                  </div>
                ))}
              </div>
            );
          })()}
        </PCard>
      )}

      {/* ---------- pipeline ---------- */}
      {pipelineQs[tab] && (() => {
        const pipe = pipelineQs[tab]!;
        return (
          <PCard className="pv-rise-3">
            <PSecHead icon={pipe.icon} title={pipe.label} hint={`${pipe.query.data?.assessments.length ?? 0} assessments · ${activeYear}`} />
            {pipe.query.isLoading ? (
              <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <PSkeleton key={i} h={52} className="!rounded-2xl" />)}</div>
            ) : (pipe.query.data?.assessments ?? []).length === 0 ? (
              <PEmpty icon={pipe.icon} title={`No ${pipe.label.toLowerCase()}`} hint="This queue is clear." />
            ) : (
              <div className="pv-scroll max-h-[560px] overflow-y-auto pr-1 space-y-1">
                {pipe.query.data!.assessments.map((a) => (
                  <div key={a.id} className="prow !py-2">
                    <span className="pgem pgem--sm shrink-0" style={{ ["--z" as string]: a.subject.color, ["--z-hi" as string]: a.subject.color, ["--z-deep" as string]: a.subject.color }}>
                      <ClipboardList className="h-[13px] w-[13px]" strokeWidth={2.2} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-bold">{a.name}</p>
                      <p className="pv-num truncate text-[10px]" style={{ color: "var(--ink-3)" }}>
                        {a.subject.name} · {a.sectionLabel} · {a.teacher ? `${a.teacher.fullName}` : "—"}
                      </p>
                    </div>
                    <span className="pv-num hidden sm:block text-[10px]" style={{ color: "var(--ink-3)" }}>{fmtDate(a.date).slice(0, 6)}</span>
                    <span className={cn("pp !h-[20px] !text-[9px] shrink-0", a.completed >= a.roster && a.roster > 0 ? "pp--ok" : "pp--warn")} title={`${a.completed}/${a.roster} marks entered`}>
                      {a.completed}/{a.roster}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-2 px-2 text-[10.5px] font-semibold" style={{ color: "var(--ink-3)" }}>
              Marks and publishing stay with the teachers — this queue is the Director's live audit.
            </p>
          </PCard>
        );
      })()}

      {an && an.totals.results === 0 && tab === "matrix" && (
        <PCard tint className="pv-rise-3 flex items-center gap-3">
          <span className="pgem pgem--sm"><BookOpenCheck className="h-[14px] w-[14px]" strokeWidth={2.2} /></span>
          <p className="text-[12px] font-semibold" style={{ color: "var(--ink-2)" }}>
            Results appear as soon as teachers publish — averages here always reflect the report cards.
          </p>
        </PCard>
      )}
    </PScreen>
  );
}
