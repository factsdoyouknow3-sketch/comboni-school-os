"use client";

import { useId } from "react";
import { cn } from "@/lib/utils";

/* ============================================================
   D8 CHARTS — five strictly distinct chart families, each in
   its own hardware plate with a centered, underlined title.
   1 CylinderBars · 2 Lollipop · 3 SegmentedGauges
   4 SteppedSparkline · 5 RingMatrix
   ============================================================ */

export type ChartRow = { name: string; value: number | null; sectionLabel?: string };

/* ---------------- 1 — vertical beveled cylinder columns (copper→gold) ---------------- */
export function CylinderBars({ rows, unit = "%" }: { rows: ChartRow[]; unit?: string }) {
  const vals = rows.map((r) => r.value).filter((v): v is number => v != null);
  if (!vals.length) return <p className="d8-micro">No results published yet.</p>;
  const min = Math.min(...vals);
  const span = Math.max(4, Math.max(...vals) - min);
  return (
    <div className="flex items-end gap-1.5 sm:gap-2.5" style={{ height: 148 }} role="img" aria-label="Cylinder bar chart">
      {rows.map((r, i) => {
        const h = r.value == null ? 12 : 22 + Math.round(((r.value - min) / span) * 78);
        const hi = r.value === Math.max(...vals);
        return (
          <span key={i} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span className={cn("d8-vbar-cap truncate") } style={{ maxWidth: "100%", color: hi ? "var(--d8-amber)" : "var(--d8-ink)" }}>
              {r.value != null ? r.value.toFixed(1) : "—"}
            </span>
            <span className="d8-cyl w-full" data-hi={hi || undefined} style={{ height: h }} />
            <span className="d8-eyebrow w-full truncate text-center" style={{ fontSize: 8 }} title={r.name}>
              {r.name.split(/\s+/)[0]}
            </span>
          </span>
        );
      })}
      <span className="d8-eyebrow self-start" style={{ fontSize: 8, writingMode: "vertical-rl" }}>{unit}</span>
    </div>
  );
}

/* ---------------- 2 — lollipop dot-and-stem (crimson/rose) ---------------- */
export function LollipopChart({ rows }: { rows: ChartRow[] }) {
  if (!rows.length) return <p className="d8-micro">No results published yet.</p>;
  return (
    <div className="flex flex-col gap-2.5" role="img" aria-label="Lollipop chart">
      {rows.map((r, i) => {
        const pct = Math.max(4, Math.min(100, ((r.value ?? 0) / 100) * 100));
        return (
          <span key={i} className="flex items-center gap-2.5">
            <span className="d8-micro w-[86px] shrink-0 truncate text-right" title={r.name}>{r.name.split(/\s+/).slice(0, 2).join(" ")}</span>
            <span className="d8-lolli-track flex-1">
              <i style={{ width: `${pct}%` }} />
              <span className="d8-lolli-dot" style={{ left: `calc(${pct}% - 7px)` }} />
            </span>
            <span className="d8-data w-[42px] shrink-0 text-[13px] font-extrabold" style={{ color: "var(--d8-risk)" }}>
              {r.value != null ? r.value.toFixed(1) : "—"}
            </span>
          </span>
        );
      })}
    </div>
  );
}

/* ---------------- 3 — segmented horizontal pill gauges (amber→crimson) ---------------- */
export function SegmentedGauges({ rows, max }: { rows: ChartRow[]; max?: number }) {
  if (!rows.length) return <p className="d8-micro">No conduct records this year.</p>;
  const hi = max ?? Math.max(...rows.map((r) => r.value ?? 0), 1);
  return (
    <div className="flex flex-col gap-2.5" role="img" aria-label="Segmented gauge chart">
      {rows.map((r, i) => {
        const ratio = (r.value ?? 0) / hi;
        const filled = Math.max(1, Math.round(ratio * 5));
        const tone = ratio > 0.66 ? "risk" : ratio > 0.33 ? "warn" : "amber";
        return (
          <span key={i} className="flex items-center gap-2.5">
            <span className="d8-micro w-[92px] shrink-0 truncate text-right" title={r.name}>{r.name.split(/\s+/).slice(0, 2).join(" ")}</span>
            <span className="d8-seg flex-1">
              {[0, 1, 2, 3, 4].map((s) => (
                <i key={s} data-fill={s < filled ? tone : undefined} />
              ))}
            </span>
            <span className="d8-data w-[34px] shrink-0 text-[13px] font-extrabold" style={{ color: tone === "risk" ? "var(--d8-risk)" : tone === "warn" ? "var(--d8-warn)" : "var(--d8-amber)" }}>
              {r.value != null ? Math.round(r.value) : "—"}
            </span>
          </span>
        );
      })}
    </div>
  );
}

/* ---------------- 4 — stepped area sparkline with glowing nodes (tangerine) ---------------- */
export function SteppedSparkline({ rows }: { rows: ChartRow[] }) {
  const gid = useId();
  const points = rows.map((r) => r.value ?? 0);
  if (points.length < 2) return <p className="d8-micro">Not enough data yet.</p>;
  const W = 320;
  const H = 84;
  const max = Math.max(...points, 1);
  const stepX = W / (points.length - 1);
  const y = (v: number) => H - 6 - (v / max) * (H - 16);
  const nodes = points.map((v, i) => ({ x: i * stepX, y: y(v), v }));
  const path = nodes.map((n, i) => (i === 0 ? `M${n.x},${n.y}` : `H${n.x - stepX / 2} V${n.y} H${n.x}`)).join(" ");
  const area = `${path} L${W},${H} L0,${H} Z`;
  return (
    <div role="img" aria-label="Stepped sparkline chart">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#EA580C" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#${gid})`} />
        <path d={path} className="d8-spark-line" vectorEffect="non-scaling-stroke" />
        {nodes.map((n, i) => (
          <circle key={i} cx={n.x} cy={n.y} r="3" className="d8-spark-node" style={{ filter: "drop-shadow(0 0 4px #FDE68A)" }} />
        ))}
      </svg>
      <div className="mt-2 flex justify-between">
        {rows.slice(0, 10).map((r, i) => (
          <span key={i} className="d8-eyebrow flex-1 truncate text-center" style={{ fontSize: 7.5 }} title={`${r.name} — ${r.value}`}>
            {r.name.split(/\s+/)[0]}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------------- 5 — compact radial/donut ring matrix (gold/amber/rose) ---------------- */
export function RingMatrix({ rows, max }: { rows: ChartRow[]; max?: number }) {
  if (!rows.length) return <p className="d8-micro">No absences recorded.</p>;
  const hi = max ?? Math.max(...rows.map((r) => r.value ?? 0), 1);
  return (
    <div className="grid grid-cols-5 gap-x-2 gap-y-3" role="img" aria-label="Ring matrix chart">
      {rows.map((r, i) => {
        const ratio = Math.min(1, (r.value ?? 0) / hi);
        const stroke = ratio > 0.66 ? "#E11D48" : ratio > 0.33 ? "#D97706" : "#D97706";
        const size = 46;
        const rad = 17;
        const circ = 2 * Math.PI * rad;
        const initials = r.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("");
        return (
          <span key={i} className="flex min-w-0 flex-col items-center gap-1">
            <span className="d8-ring" style={{ width: size, height: size }}>
              <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
                <circle cx={size / 2} cy={size / 2} r={rad} fill="none" stroke="var(--d8-well)" strokeWidth="4.5" />
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={rad}
                  fill="none"
                  stroke={stroke}
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={`${ratio * circ} ${circ}`}
                />
              </svg>
              <span className="d8-ring-center">
                <span className="d8-data text-[10px] font-extrabold" style={{ color: "var(--d8-ink)" }}>{r.value ?? "—"}</span>
              </span>
            </span>
            <span className="d8-eyebrow w-full truncate text-center" style={{ fontSize: 7.5 }} title={r.name}>{initials}</span>
          </span>
        );
      })}
    </div>
  );
}
