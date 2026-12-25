"use client";

import { useMemo, useState } from "react";
import { Activity, ChevronRight, ClipboardList, ShieldAlert } from "lucide-react";
import { ChartFrame, PulseBars, RingGauge, Stamp, fmtPct } from "./kit";
import { CylinderBars, LollipopChart, RingMatrix, SegmentedGauges, SteppedSparkline, type ChartRow } from "./charts";
import { useD8, useD8Analysis, useD8Home } from "./ui";

/* ============================================================
   D8 ANALYSIS — hub with three non-clone consoles:
   Result (passing/failing switcher) · Behavior (risk ranking)
   · School (five distinct chart families).
   Row taps open ONE tabbed detail sheet (Graph | Info) — never
   two icon buttons crowded beside a name.
   ============================================================ */

export function D8Analysis() {
  const d8 = useD8();
  const view = d8.analysis;

  if (view.level === "hub") return <AnalysisHub />;
  if (view.level === "result") return <ResultList />;
  if (view.level === "behavior") return <BehaviorList />;
  return <SchoolCharts />;
}

/* ---------------- HUB — 3 non-clone silhouettes ---------------- */
function AnalysisHub() {
  const d8 = useD8();
  const home = useD8Home();
  const analysis = useD8Analysis();
  const gradeAvgs = home.data?.gradeAvgs ?? [];
  const pulse = [
    ...gradeAvgs.slice(0, 4).map((g) => ({ label: `G${g.level}`, value: g.avg })),
    { label: "All", value: home.data?.schoolAvg ?? null },
  ];

  return (
    <div className="d8-stagger flex flex-col gap-3">
      {/* asymmetric pair — Result / Behavior */}
      <div className="grid grid-cols-[0.88fr_1.12fr] gap-3">
        <button
          type="button"
          className="d8-card d8-press relative flex flex-col gap-2.5 p-4 text-left"
          onClick={() => d8.setAnalysis({ level: "result" })}
          aria-label="Result analysis"
        >
          <div className="flex items-center justify-between">
            <p className="d8-eyebrow d8-eyebrow-accent">Result</p>
            <ClipboardList size={14} strokeWidth={2.1} style={{ color: "var(--d8-accent)" }} />
          </div>
          <p className="d8-title leading-tight" style={{ fontSize: 14 }}>Result Analysis</p>
          <span className="d8-lolli-track mt-auto">
            <i style={{ width: "76%" }} />
            <span className="d8-lolli-dot" style={{ left: "calc(76% - 7px)", background: "radial-gradient(120% 120% at 30% 25%, #FCD34D, #D97706 70%)", boxShadow: "0 0 10px -2px rgba(217,119,6,.8)" }} />
          </span>
          <p className="d8-micro">Passing & failing students by published average</p>
        </button>

        <button
          type="button"
          className="d8-card d8-notch d8-press relative flex flex-col gap-2.5 p-4 text-left"
          onClick={() => d8.setAnalysis({ level: "behavior" })}
          aria-label="Behavior analysis"
        >
          <div className="flex items-center justify-between">
            <p className="d8-eyebrow" style={{ color: "var(--d8-risk)" }}>Behavior</p>
            <ShieldAlert size={14} strokeWidth={2.1} style={{ color: "var(--d8-risk)" }} />
          </div>
          <p className="d8-title leading-tight" style={{ fontSize: 14 }}>Behavior Analysis</p>
          <span className="d8-seg mt-auto">
            {["risk", "risk", "warn", "warn", "amber"].map((tone, i) => (
              <i key={i} data-fill={tone} />
            ))}
          </span>
          <p className="d8-micro">Conduct risk ranking — #1 highest risk first</p>
        </button>
      </div>

      {/* wide chamfered School showcase */}
      <button
        type="button"
        className="d8-card d8-chamfer d8-draft d8-press relative flex items-center gap-4 p-4 text-left"
        onClick={() => d8.setAnalysis({ level: "school" })}
        aria-label="School analysis"
      >
        <RingGauge value={analysis.data?.schoolAvg ?? home.data?.schoolAvg ?? null} size={84} title="School average">
          <span className="d8-data text-[15px] font-extrabold leading-none" style={{ color: "var(--d8-ink)" }}>
            {(analysis.data?.schoolAvg ?? home.data?.schoolAvg)?.toFixed(1) ?? "—"}
          </span>
          <span className="d8-eyebrow" style={{ fontSize: 8.5 }}>AVG</span>
        </RingGauge>
        <span className="min-w-0 flex-1">
          <span className="d8-eyebrow d8-eyebrow-accent">School</span>
          <span className="d8-title mt-0.5 block">School Analysis</span>
          <span className="mt-2.5 block">
            <PulseBars data={pulse} height={64} />
          </span>
        </span>
      </button>
    </div>
  );
}

/* ---------------- RESULT — passing / failing switcher ---------------- */
function ResultList() {
  const d8 = useD8();
  const home = useD8Home();
  const [mode, setMode] = useState<"passing" | "failing">("passing");
  const PASS = 50;

  const ranked = home.data?.ranking.filter((r) => r.avg != null) ?? [];
  const passing = ranked.filter((r) => (r.avg ?? 0) >= PASS);
  const failing = ranked.filter((r) => (r.avg ?? 0) < PASS);
  const list = mode === "passing" ? passing : failing;

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2">
        <button type="button" className="d8-pill" data-on={mode === "passing" || undefined} onClick={() => setMode("passing")}>
          Passing · {passing.length}
        </button>
        <button type="button" className="d8-pill" data-on={mode === "failing" || undefined} onClick={() => setMode("failing")}>
          Failing · {failing.length}
        </button>
      </div>

      {list.length === 0 ? (
        <div className="d8-zero">
          <Activity size={20} strokeWidth={2} />
          <p className="text-[13px] font-bold" style={{ color: "var(--d8-ink-2)" }}>
            {mode === "failing" ? "No failing students" : "No published results yet"}
          </p>
          <p className="text-[11.5px]">
            {mode === "failing"
              ? "Every enrolled student with marks is above the 50% pass mark."
              : "Published class marks will appear here the moment teachers submit."}
          </p>
        </div>
      ) : (
        <div className="d8-stagger flex flex-col gap-2">
          {list.map((r, i) => (
            <button
              key={r.studentId}
              type="button"
              className="d8-row"
              onClick={() => d8.setAnalysisStudent({ studentId: r.studentId, kind: "result" })}
            >
              <span className="d8-sq" style={{ width: 38, height: 38, borderRadius: 11, fontSize: 14 }}>{i + 1}</span>
              <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                <span className="d8-name d8-eth line-clamp-2 leading-snug">{r.name}</span>
                <span className="d8-micro truncate">{r.sectionLabel} · Rank {i + 1}</span>
              </span>
              <Stamp tone={(r.avg ?? 0) >= PASS ? "pass" : "risk"}>{fmtPct(r.avg)}</Stamp>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- BEHAVIOR — ranked #1 (worst) first ---------------- */
function BehaviorList() {
  const d8 = useD8();
  const { data, isLoading } = useD8Analysis();
  if (isLoading || !data) return <div className="d8-card h-[340px]" role="status" aria-label="Loading behavior" />;
  const rows = data.behaviorList;

  return (
    <div className="flex flex-col gap-2.5">
      <span className="d8-pill" data-on="true" style={{ pointerEvents: "none" }}>
        Conduct risk · {rows.length} flagged
      </span>
      {rows.length === 0 ? (
        <div className="d8-zero">
          <Activity size={20} strokeWidth={2} />
          <p className="text-[13px] font-bold" style={{ color: "var(--d8-ink-2)" }}>No behavior risk</p>
          <p className="text-[11.5px]">No active conduct records, lates or absences this year.</p>
        </div>
      ) : (
        <div className="d8-stagger flex flex-col gap-2">
          {rows.map((r, i) => (
            <button
              key={r.studentId}
              type="button"
              className="d8-row"
              onClick={() => d8.setAnalysisStudent({ studentId: r.studentId, kind: "behavior" })}
            >
              <span className="d8-sq" style={{ width: 38, height: 38, borderRadius: 11, fontSize: 14, color: i < 3 ? "var(--d8-risk)" : "var(--d8-amber)" }}>{i + 1}</span>
              <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                <span className="d8-name d8-eth line-clamp-2 leading-snug">{r.name}</span>
                <span className="d8-micro truncate">
                  {r.sectionLabel} · {r.extra ? `${r.extra.deductions} conduct pts · ${r.extra.late} late · ${r.extra.absent} absent` : ""}
                </span>
              </span>
              <span className="flex flex-col items-end gap-1">
                <span className="d8-data text-[15px] font-extrabold" style={{ color: i < 3 ? "var(--d8-risk)" : "var(--d8-ink)" }}>{r.value}</span>
                <span className="d8-eyebrow" style={{ fontSize: 8 }}>risk</span>
              </span>
              <ChevronRight size={15} strokeWidth={2.4} className="shrink-0" style={{ color: "var(--d8-ink-3)" }} aria-hidden />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- SCHOOL — the 5 distinct chart families ---------------- */
function SchoolCharts() {
  const { data, isLoading } = useD8Analysis();
  const rowsOf = (list: { name: string; value: number | null; sectionLabel?: string }[]): ChartRow[] =>
    list.map((r) => ({ name: r.name, value: r.value, sectionLabel: r.sectionLabel }));

  if (isLoading || !data) {
    return (
      <div className="flex flex-col gap-3" role="status" aria-label="Loading school charts">
        {[0, 1, 2, 3, 4].map((i) => <div key={i} className="d8-card h-[168px]" />)}
      </div>
    );
  }

  return (
    <div className="d8-stagger flex flex-col gap-3">
      <ChartFrame title="Top 10 Scoring Students">
        <CylinderBars rows={rowsOf(data.topScoring)} />
      </ChartFrame>
      <ChartFrame title="Top 10 Failing Students">
        <LollipopChart rows={rowsOf(data.topFailing)} />
      </ChartFrame>
      <ChartFrame title="Top 10 Bad Behavioral Students">
        <SegmentedGauges rows={rowsOf(data.topBehavior)} />
      </ChartFrame>
      <ChartFrame title="Top 10 Late-Coming Students">
        <SteppedSparkline rows={rowsOf(data.topLate)} />
      </ChartFrame>
      <ChartFrame title="Top 10 Absent Students">
        <RingMatrix rows={rowsOf(data.topAbsent)} />
      </ChartFrame>
    </div>
  );
}
