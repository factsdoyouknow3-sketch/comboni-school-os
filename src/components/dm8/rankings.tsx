"use client";

import { Filter, Trophy } from "lucide-react";
import { PortalSheet, fmtPct, initialsOf } from "./kit";
import { useD8, useD8Home, rankingsFilterLabel, rankingsPredicate } from "./ui";

/* ============================================================
   D8 RANKINGS — the leaderboard ribbon room. Full names, real
   section tags, tabular averages; gold / silver / bronze
   cabochons for the podium. One filter sheet, six hardware chips.
   ============================================================ */

const FILTERS: { label: string; value: string }[] = [
  { label: "All", value: "all" },
  { label: "9A", value: "9A" },
  { label: "11C", value: "11C" },
  { label: "All 9s", value: "grade:9" },
  { label: "All 11s", value: "grade:11" },
  { label: "11 & 12", value: "grades:11,12" },
];

export function D8Rankings() {
  const d8 = useD8();
  const home = useD8Home();
  if (home.isLoading || !home.data) return <div className="d8-card h-[420px]" role="status" aria-label="Loading rankings" />;

  const sectionLabels = new Map(home.data.ranking.map((r) => [r.sectionId, r.sectionLabel.replace("Grade ", "")]));
  const rows = home.data.ranking.filter(rankingsPredicate(d8.rankingsFilter)).filter((r) => r.avg != null);
  const label = rankingsFilterLabel(
    d8.rankingsFilter,
    home.data.ranking.map((r) => ({ id: r.sectionId, label: r.sectionLabel })),
  );

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="d8-pill" data-on="true" style={{ pointerEvents: "none" }}>
          <Trophy size={11} strokeWidth={2.5} /> {label} · {rows.length}
        </span>
        <button type="button" className="d8-pill" onClick={() => d8.setRankingsFilterOpen(true)} aria-haspopup="dialog">
          <Filter size={11} strokeWidth={2.5} /> Filter
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="d8-zero">
          <Trophy size={20} strokeWidth={2} />
          <p className="text-[13px] font-bold" style={{ color: "var(--d8-ink-2)" }}>No ranked students</p>
          <p className="text-[11.5px]">Published marks put students on this leaderboard.</p>
        </div>
      ) : (
        <div className="d8-stagger flex flex-col gap-2">
          {rows.map((r, i) => {
            const podium = i < 3;
            const tone = i === 0 ? "gold" : i === 1 ? "silver" : i === 2 ? "bronze" : null;
            return (
              <button key={r.studentId} type="button" className="d8-row" onClick={() => d8.openStudent(r.studentId)}>
                {tone ? (
                  <span className={`d8-cab${tone === "gold" ? "" : ""}`} data-tone={tone} data-size="sm">
                    <Trophy size={15} strokeWidth={2.3} />
                  </span>
                ) : (
                  <span className="d8-sq" style={{ width: 34, height: 34, borderRadius: 10, fontSize: 13 }}>{i + 1}</span>
                )}
                <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                  <span className="d8-name d8-eth line-clamp-2 leading-snug">
                    {podium && <span style={{ color: "var(--d8-amber)" }}>#{i + 1} </span>}{r.name}
                  </span>
                  <span className="d8-micro truncate">
                    {sectionLabels.get(r.sectionId) ?? r.sectionLabel} · {initialsOf(r.name)}
                  </span>
                </span>
                <span className="d8-data flex-none text-[16px] font-extrabold" style={{ color: podium ? "var(--d8-amber)" : "var(--d8-ink)" }}>
                  {fmtPct(r.avg)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* ---------------- rankings filter sheet ---------------- */}
      <PortalSheet
        open={d8.rankingsFilterOpen}
        onClose={() => d8.setRankingsFilterOpen(false)}
        eyebrow="Rankings filter"
        title="Filter the leaderboard"
        sub="Chips apply instantly"
        dock
        leading={<span className="d8-cab" data-tone="gold"><Filter size={17} strokeWidth={2.3} /></span>}
      >
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className="d8-pill"
              style={{ minHeight: 42, padding: "0 18px" }}
              data-on={d8.rankingsFilter === f.value || undefined}
              onClick={() => {
                d8.setRankingsFilter(f.value);
                d8.setRankingsFilterOpen(false);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
        <p className="d8-micro" style={{ fontSize: 11 }}>
          Section chips show the live roster; grade chips sweep every section of that grade.
        </p>
      </PortalSheet>
    </div>
  );
}
