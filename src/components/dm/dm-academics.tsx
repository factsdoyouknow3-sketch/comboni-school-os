"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpenCheck, CheckCircle2, ClipboardList, Grid3x3, Hourglass, PenSquare, Sigma, Stamp,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { cn } from "@/lib/utils";
import {
  DmButton, DmCard, DmEmpty, DmPill, DmScreen, DmSectionHead, DmSkeleton, DmStat, DmTabs,
  fmtNum, fmtPct, fmtDate,
} from "./dm-kit";
import { DmYearPicker } from "./dm-year-picker";

/* ============================================================
   DM ACADEMICS — the results & publishing oversight center.
   Heat matrix (grade × subject), pipeline queues and term
   sign-offs. Publishing corrections stay with the teachers;
   the Director sees everything, edits stay read-only here.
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

export function DmAcademics() {
  const nav = useNav();
  const [yearId, setYearId] = React.useState("");
  const [tab, setTab] = React.useState<string>("matrix");

  const { data: yearsData } = useQuery<{ years: { id: string; name: string; isCurrent: boolean }[] }>({
    queryKey: ["dm-years-quick"],
    queryFn: () => api("/api/dm/years"),
    staleTime: 60_000,
  });
  const activeYear = yearId || yearsData?.years.find((y) => y.isCurrent)?.id || yearsData?.years[0]?.id || "";
  const { data: an, isLoading } = useQuery<Analytics>({
    queryKey: ["dm-analytics", activeYear, "", "", ""],
    queryFn: () => api<Analytics>(`/api/dm/analytics${activeYear ? `?yearId=${encodeURIComponent(activeYear)}` : ""}`),
    staleTime: 15_000,
  });
  const { data: review } = useQuery<Pipeline>({
    queryKey: ["dm-pipeline", "REVIEW", activeYear],
    queryFn: () => api<Pipeline>(`/api/admin/results?status=REVIEW${activeYear ? `&yearId=${encodeURIComponent(activeYear)}` : ""}`),
    staleTime: 15_000,
  });
  const { data: drafts } = useQuery<Pipeline>({
    queryKey: ["dm-pipeline", "DRAFT", activeYear],
    queryFn: () => api<Pipeline>(`/api/admin/results?status=DRAFT${activeYear ? `&yearId=${encodeURIComponent(activeYear)}` : ""}`),
    staleTime: 15_000,
  });
  const { data: published } = useQuery<Pipeline>({
    queryKey: ["dm-pipeline", "PUBLISHED", activeYear],
    queryFn: () => api<Pipeline>(`/api/admin/results?status=PUBLISHED${activeYear ? `&yearId=${encodeURIComponent(activeYear)}` : ""}`),
    staleTime: 15_000,
  });

  /* grade × subject matrix from section-level aggregation */
  const matrix = React.useMemo(() => {
    if (!an) return null;
    const grades = an.gradeComparison.map((g) => ({
      gradeId: g.gradeId,
      level: g.level,
      name: g.name,
      avg: g.avg,
      students: g.students,
      sections: an.sectionComparison.filter((s) => s.gradeId === g.gradeId),
    }));
    return { grades, subjects: an.subjectPerf, cells: an.gradeSubjectMatrix };
  }, [an]);

  const stats = React.useMemo(() => {
    const all = [...(review?.assessments ?? []), ...(drafts?.assessments ?? []), ...(published?.assessments ?? [])];
    const marks = all.reduce((s, a) => s + a.completed, 0);
    return {
      published: published?.assessments.length ?? 0,
      review: review?.assessments.length ?? 0,
      draft: drafts?.assessments.length ?? 0,
      marks,
    };
  }, [review, drafts, published]);

  return (
    <DmScreen
      zone="iris"
      overline="Academics · Results"
      title="Results Center"
      icon={PenSquare}
      pills={
        <>
          <DmYearPicker years={an?.years ?? []} value={activeYear} onChange={setYearId} />
          {an?.schoolAvg != null && <DmPill tone="ok" dot>school avg {fmtPct(an.schoolAvg)}</DmPill>}
        </>
      }
    >
      {/* pipeline stats */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 dmv-rise" aria-label="Results pipeline">
        <DmStat icon={CheckCircle2} value={fmtNum(stats.published)} label="Published" onClick={() => setTab("published")} />
        <DmStat icon={Hourglass} value={fmtNum(stats.review)} label="In review" onClick={() => setTab("review")} />
        <DmStat icon={ClipboardList} value={fmtNum(stats.draft)} label="Drafts" onClick={() => setTab("review")} />
        <DmStat icon={Sigma} value={fmtNum(stats.marks)} label="Marks entered" />
      </section>

      <DmTabs
        tabs={[
          { key: "matrix", label: "Matrix", icon: Grid3x3 },
          { key: "review", label: "Review queue", icon: Hourglass, badge: stats.review },
          { key: "published", label: "Published", icon: Stamp },
        ]}
        value={tab}
        onChange={setTab}
        className="dmv-rise-2"
      />

      {/* ---------- heat matrix ---------- */}
      {tab === "matrix" && (
        <section className="space-y-3 dmv-rise-2">
          {isLoading && <DmSkeleton h={280} />}
          {matrix && matrix.subjects.length > 0 && (
            <>
              <DmCard flat>
                <DmSectionHead icon={Grid3x3} title="Subject performance" hint="published results · school-wide" />
                <div className="overflow-x-auto dmv-scroll pb-1">
                  <div className="grid gap-1.5" style={{ gridTemplateColumns: `minmax(90px, auto) repeat(${Math.min(matrix.subjects.length, 8)}, minmax(84px, 1fr))` }}>
                    <span />
                    {matrix.subjects.slice(0, 8).map((s) => (
                      <span key={s.subjectId} className="dmg-em !h-auto !w-auto !rounded-xl px-1.5 py-1 text-center text-[8.5px] font-extrabold leading-tight"
                        style={{ color: s.color }} title={s.name}>
                        {s.code}
                      </span>
                    ))}
                    {matrix.grades.map((g) => (
                      <React.Fragment key={g.level}>
                        <button
                          className="dmp justify-center cursor-pointer"
                          onClick={() => nav.navigate("dm-analytics")}
                          type="button"
                          title={`Grade ${g.level} — ${g.avg != null ? fmtPct(g.avg) : "no results"}`}
                        >
                          G{g.level}
                        </button>
                        {matrix.subjects.slice(0, 8).map((s) => {
                          const cell = matrix.cells.find((c) => c.gradeId === g.gradeId && c.subjectId === s.subjectId);
                          const avg = cell?.avg ?? null;
                          const tone = avg == null
                            ? { background: "color-mix(in srgb, var(--z) 4%, transparent)", color: "var(--dmc-ink3)" }
                            : avg >= 75
                              ? { background: `color-mix(in srgb, ${s.color} 34%, transparent)`, color: "var(--dmc-ink)" }
                              : avg >= 60
                                ? { background: `color-mix(in srgb, ${s.color} 22%, transparent)`, color: "var(--dmc-ink)" }
                                : { background: `color-mix(in srgb, ${s.color} 10%, transparent)`, color: "var(--dmc-ink2)" };
                          return (
                            <span key={s.subjectId} className="dmv-heat" style={tone} title={`${s.name} · Grade ${g.level}: ${avg != null ? `${avg}% (${cell?.results} results)` : "no results"}`}>
                              {avg != null ? Math.round(avg) : "·"}
                            </span>
                          );
                        })}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              </DmCard>

              {/* subject ranking list — real numbers */}
              <div className="grid gap-2.5 sm:grid-cols-2">
                {matrix.subjects.map((s) => (
                  <div key={s.subjectId} className="dmc dmc--flat dmc--sq !p-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] text-[9.5px] font-extrabold text-white" style={{ background: s.color }}>{s.code}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-bold text-[color:var(--dmc-ink)]">{s.name}</span>
                        <span className="dmv-num block text-[9.5px] text-[color:var(--dmc-ink3)]">{fmtNum(s.results)} results</span>
                      </span>
                      <span className="dmv-num text-[17px] font-bold text-[color:var(--dmc-ink)]">{s.avg != null ? fmtPct(s.avg) : "—"}</span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full" style={{ background: "color-mix(in srgb, var(--z) 10%, transparent)" }}>
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, s.avg ?? 0)}%`, background: s.color }} />
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          {matrix && matrix.subjects.length === 0 && <DmEmpty icon={BookOpenCheck} title="No published results yet" hint="Teachers publish assessments; they appear here the moment they do." />}
        </section>
      )}

      {/* ---------- review queue ---------- */}
      {tab === "review" && (
        <section className="space-y-3 dmv-rise-2">
          {(review?.assessments ?? []).length === 0 && (drafts?.assessments ?? []).length === 0 && (
            <DmEmpty icon={CheckCircle2} title="Nothing waiting" hint="Every assessment this year has been published." />
          )}
          {[
            { label: "In review", rows: review?.assessments ?? [], tone: "warn" as const },
            { label: "Drafts", rows: drafts?.assessments ?? [], tone: "mute" as const },
          ].map((group) =>
            group.rows.length > 0 && (
              <DmCard key={group.label} flat>
                <DmSectionHead icon={Hourglass} title={group.label} hint={`${group.rows.length} assessments`} />
                <div className="space-y-1">
                  {group.rows.slice(0, 12).map((a) => (
                    <div key={a.id} className="dmr !min-h-[48px]">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[9px] text-[8.5px] font-extrabold text-white" style={{ background: a.subject.color }}>{a.subject.code}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-bold text-[color:var(--dmc-ink)]">{a.name}</span>
                        <span className="block truncate text-[10px] font-semibold text-[color:var(--dmc-ink3)]">
                          {a.sectionLabel} · {a.teacher ? `${a.teacher.title} ${a.teacher.fullName}` : "unassigned"}
                        </span>
                      </span>
                      <DmPill tone={group.tone}>{a.completed}/{a.roster}</DmPill>
                      <span className="dmv-num hidden sm:block shrink-0 text-[10px] text-[color:var(--dmc-ink3)]">{fmtDate(a.date)}</span>
                    </div>
                  ))}
                </div>
              </DmCard>
            ),
          )}
        </section>
      )}

      {/* ---------- published ---------- */}
      {tab === "published" && (
        <section className="dmc p-2 sm:p-3 dmv-rise-2">
          {(published?.assessments ?? []).length === 0 ? (
            <DmEmpty icon={Stamp} title="Nothing published yet" hint="Published assessments appear here." />
          ) : (
            <ul className="dmv-scroll max-h-[70vh]">
              {(published?.assessments ?? []).slice(0, 60).map((a) => (
                <li key={a.id} className="dmr">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[9px] text-[8.5px] font-extrabold text-white" style={{ background: a.subject.color }}>{a.subject.code}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-bold text-[color:var(--dmc-ink)]">{a.name}</span>
                    <span className="block truncate text-[10px] font-semibold text-[color:var(--dmc-ink3)]">
                      {a.sectionLabel} · {a.teacher ? `${a.teacher.title} ${a.teacher.fullName}` : "—"}
                    </span>
                  </span>
                  <DmPill tone="ok" className="shrink-0">{a.completed} marks</DmPill>
                  <span className="dmv-num hidden sm:block shrink-0 text-[10px] text-[color:var(--dmc-ink3)]">{fmtDate(a.date)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="dmc dmc--flat dmc--pill flex items-center gap-2.5 px-4 py-2.5 dmv-rise-3">
        <Stamp className="h-4 w-4 shrink-0 text-[color:var(--z)]" strokeWidth={2.2} />
        <p className="min-w-0 flex-1 truncate text-[11.5px] font-semibold text-[color:var(--dmc-ink2)]">
          Corrections and publishing happen in the teachers’ results desk — this center is the Director’s live view.
        </p>
        <DmButton size="sm" variant="ghost" onClick={() => nav.navigate("dm-analytics")}>Analytics</DmButton>
      </section>
    </DmScreen>
  );
}
