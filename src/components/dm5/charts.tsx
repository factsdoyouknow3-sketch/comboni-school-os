"use client";
import { useState } from "react";
import {
  LineChart, Landmark, Users2, BookOpen, TrendingUp, Clock4, ShieldAlert, SlidersHorizontal,
} from "lucide-react";
import { ClayPanel, Donut, LineTrend, RankBars, Shimmer, Zone, useD5, pctText } from "./kit";
import { cn } from "@/lib/utils";

/* ============================================================
   CHART — the interactive school chart studio. Year, grade and
   section filters drive every visual live; each chart lives on
   its own clay shelf with its own accent world.
   ============================================================ */

type AnalyticsPayload = {
  years: { id: string; name: string; isCurrent: boolean }[];
  grades: { id: string; level: number; name: string }[];
  sections: { id: string; label: string; gradeId: string }[];
  schoolAvg: number | null;
  totals: { students: number; teachers: number; results: number; sections: number };
  gradeComparison: { gradeId: string; level: number; avg: number | null; students: number }[];
  sectionComparison: { sectionId: string; gradeLevel: number; label: string; avg: number | null; students: number }[];
  subjectPerf: { subjectId: string; name: string; code: string; color: string; avg: number | null; results: number }[];
  subjectTrend: { month: string; avg: number }[];
  attendanceBySection: { sectionId: string; label: string; late: number; absent: number; rate: number | null }[];
  conduct: { mix: Record<string, number>; trend: { month: string; count: number }[]; total: number };
};

export function Dm5Charts() {
  const [yearId, setYearId] = useState<string | null>(null);
  const [gradeId, setGradeId] = useState<string | null>(null);
  const [sectionId, setSectionId] = useState<string | null>(null);

  const params = new URLSearchParams();
  if (yearId) params.set("yearId", yearId);
  if (gradeId) params.set("gradeId", gradeId);
  if (sectionId) params.set("sectionId", sectionId);
  const { data, isLoading } = useD5<AnalyticsPayload>(`/api/dm/analytics?${params.toString()}`);

  const grades = data?.grades ?? [];
  const sections = (data?.sections ?? []).filter((s) => !gradeId || s.gradeId === gradeId);

  const setGrade = (id: string | null) => { setGradeId(id); setSectionId(null); };

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-3.5 sm:p-5">
      {/* ---------- filters ---------- */}
      <ClayPanel className="d5-enter flex flex-col gap-3 p-4">
        <p className="d5-label flex items-center gap-1.5"><SlidersHorizontal size={13} strokeWidth={2.2} /> Filters</p>
        <FilterRow label="Year">
          {(data?.years ?? []).map((y) => (
            <FilterChip key={y.id} on={yearId === y.id || (!yearId && y.isCurrent)} onClick={() => setYearId(y.id)}>{y.id}</FilterChip>
          ))}
        </FilterRow>
        <FilterRow label="Grade">
          <FilterChip on={!gradeId} onClick={() => setGrade(null)}>All</FilterChip>
          {grades.map((g) => (
            <FilterChip key={g.id} on={gradeId === g.id} onClick={() => setGrade(g.id)}>{g.level}</FilterChip>
          ))}
        </FilterRow>
        <FilterRow label="Section">
          <FilterChip on={!sectionId} onClick={() => setSectionId(null)}>All</FilterChip>
          {sections.map((s) => (
            <FilterChip key={s.id} on={sectionId === s.id} onClick={() => setSectionId(s.id)}>{s.label.replace("Grade ", "")}</FilterChip>
          ))}
        </FilterRow>
        {data && (
          <div className="flex flex-wrap items-center gap-1.5 border-t pt-2.5" style={{ borderColor: "var(--edge-soft)" }}>
            <span className="d5-chip d5-chip-plain"><Users2 size={11} strokeWidth={2.4} />{data.totals.students} students</span>
            <span className="d5-chip d5-chip-plain"><BookOpen size={11} strokeWidth={2.4} />{data.totals.results} results</span>
            <span className="d5-chip"><TrendingUp size={11} strokeWidth={2.4} />{pctText(data.schoolAvg, 1)} average</span>
          </div>
        )}
      </ClayPanel>

      {/* ---------- the chart shelves ---------- */}
      {isLoading && (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => <Shimmer key={i} h={220} />)}
        </div>
      )}
      {data && (
        <div className="d5-stag grid gap-4 md:grid-cols-2">
          {/* grade comparison */}
          <ChartShelf icon={Landmark} title="Grade averages" zone="teal" wide>
            <RankBars
              zone="teal"
              suffix="%"
              data={data.gradeComparison.map((g) => ({ label: `Grade ${g.level}`, value: g.avg ?? 0, sub: `${g.students} students` }))}
            />
          </ChartShelf>

          {/* section comparison */}
          <ChartShelf icon={Users2} title="Section averages" zone="mint" wide>
            <RankBars
              zone="mint"
              suffix="%"
              data={data.sectionComparison
                .filter((s) => s.avg != null)
                .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))
                .slice(0, 12)
                .map((s) => ({ label: s.label, value: s.avg as number, sub: `${s.students} students` }))}
            />
          </ChartShelf>

          {/* subject performance */}
          <ChartShelf icon={BookOpen} title="Subject performance" zone="peach" wide>
            <div className="space-y-2.5">
              {data.subjectPerf.slice(0, 10).map((s) => (
                <div key={s.subjectId} style={{ "--a": s.color, "--a2": s.color, "--a-deep": s.color } as React.CSSProperties}>
                  <div className="mb-1 flex items-baseline justify-between gap-2">
                    <span className="truncate text-[0.85rem] font-semibold" style={{ color: "var(--ink)" }}>{s.name}</span>
                    <span className="d5-data text-[0.8rem]" style={{ color: "var(--ink-2)" }}>{Math.round((s.avg ?? 0) * 10) / 10}%</span>
                  </div>
                  <div className="d5-bar-track h-[10px]">
                    <div className="d5-bar-fill" style={{ width: `${Math.max(2, s.avg ?? 0)}%` }} />
                  </div>
                </div>
              ))}
              {data.subjectPerf.length === 0 && <p className="py-4 text-center text-[0.85rem]" style={{ color: "var(--ink-3)" }}>No published results in scope</p>}
            </div>
          </ChartShelf>

          {/* monthly trend */}
          <ChartShelf icon={TrendingUp} title="Performance trend" zone="coral">
            <Zone z="coral">
              <LineTrend points={data.subjectTrend.map((t) => ({ x: t.month, y: t.avg }))} label="Monthly school average" />
            </Zone>
          </ChartShelf>

          {/* attendance */}
          <ChartShelf icon={Clock4} title="Late arrivals" zone="gold">
            <RankBars
              zone="gold"
              data={data.attendanceBySection
                .filter((s) => s.late > 0)
                .sort((a, b) => b.late - a.late)
                .slice(0, 8)
                .map((s) => ({ label: s.label, value: s.late }))}
            />
          </ChartShelf>

          <ChartShelf icon={Clock4} title="Absences" zone="rose">
            <RankBars
              zone="rose"
              data={data.attendanceBySection
                .filter((s) => s.absent > 0)
                .sort((a, b) => b.absent - a.absent)
                .slice(0, 8)
                .map((s) => ({ label: s.label, value: s.absent }))}
            />
          </ChartShelf>

          {/* conduct mix */}
          <ChartShelf icon={ShieldAlert} title="Conduct mix" zone="lav">
            <div className="flex items-center gap-4">
              <Zone z="lav">
                <Donut
                  size={118}
                  segments={[
                    { label: "Minor", value: data.conduct.mix.MINOR ?? 0, color: "#279f9b" },
                    { label: "Moderate", value: data.conduct.mix.MODERATE ?? 0, color: "#dfa032" },
                    { label: "Major", value: data.conduct.mix.MAJOR ?? 0, color: "#f08a4b" },
                    { label: "Severe", value: data.conduct.mix.SEVERE ?? 0, color: "var(--danger)" },
                  ]}
                  center={
                    <div>
                      <p className="d5-data text-[1.2rem]" style={{ color: "var(--ink)" }}>{data.conduct.total}</p>
                      <p className="d5-label" style={{ fontSize: "0.5rem" }}>active</p>
                    </div>
                  }
                />
              </Zone>
              <div className="min-w-0 flex-1 space-y-1.5">
                {[
                  { k: "MINOR", c: "#279f9b" },
                  { k: "MODERATE", c: "#dfa032" },
                  { k: "MAJOR", c: "#f08a4b" },
                  { k: "SEVERE", c: "var(--danger)" },
                ].map((s) => (
                  <div key={s.k} className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.c }} aria-hidden />
                    <span className="flex-1 text-[0.8rem] font-semibold" style={{ color: "var(--ink-2)" }}>{s.k[0] + s.k.slice(1).toLowerCase()}</span>
                    <span className="d5-data text-[0.8rem]" style={{ color: "var(--ink)" }}>{data.conduct.mix[s.k] ?? 0}</span>
                  </div>
                ))}
              </div>
            </div>
          </ChartShelf>

          {/* conduct trend */}
          <ChartShelf icon={ShieldAlert} title="Conduct trend" zone="lav">
            <Zone z="lav">
              <LineTrend points={data.conduct.trend.map((t) => ({ x: t.month, y: Math.min(100, t.count * 12) }))} h={80} label="Incidents per month (scaled)" />
              <div className="mt-1 flex flex-wrap gap-1.5">
                {data.conduct.trend.slice(-6).map((t) => (
                  <span key={t.month} className="d5-chip d5-chip-plain">{t.month} · {t.count}</span>
                ))}
              </div>
            </Zone>
          </ChartShelf>
        </div>
      )}
    </div>
  );
}

/* ---------------- filter row ---------------- */
function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="d5-label mr-1 w-[64px] shrink-0">{label}</span>
      {children}
    </div>
  );
}
function FilterChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      className={cn("d5-chip cursor-pointer transition", on ? "d5-ring" : "d5-chip-plain hover:brightness-95")}
      data-on={on}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/* ---------------- chart shelf ---------------- */
function ChartShelf({ icon: Icon, title, zone, children, wide }: { icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>; title: string; zone: "teal" | "mint" | "peach" | "coral" | "gold" | "rose" | "lav"; children: React.ReactNode; wide?: boolean }) {
  return (
    <ClayPanel className={cn("flex flex-col p-5", wide && "md:col-span-2")}>
      <div className="mb-4 flex items-center gap-2.5">
        <Zone z={zone}><span className="d5-gem" style={{ width: 38, height: 38 }}><Icon size={17} strokeWidth={2.2} /></span></Zone>
        <h3 className="d5-display text-[1.12rem]" style={{ color: "var(--ink)" }}>{title}</h3>
        <span className="flex-1" />
        <LineChart size={15} strokeWidth={2} style={{ color: "var(--ink-3)" }} />
      </div>
      {children}
    </ClayPanel>
  );
}
