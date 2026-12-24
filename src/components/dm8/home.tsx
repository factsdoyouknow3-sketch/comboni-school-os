"use client";

import { useNav } from "@/lib/store";
import type { SessionUser } from "@/lib/auth";
import {
  CalendarClock, ChevronRight, GraduationCap, Images, Megaphone, PenLine, Trophy, Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { greeting, LedgerStrip, PulseBars, RingGauge, SpecWell, Stamp, stripTitle, fmtPct, timeAgo } from "./kit";
import { useD8, useD8Home } from "./ui";

/* ============================================================
   D8 HOME — the editorial hardware cockpit.
   Swept hero · publishing strip · asymmetric split · telemetry
   pair · rankings ribbon. Never a flat 2×2 grid of clones.
   ============================================================ */

export function D8Home({ user, yearLabel }: { user: SessionUser; yearLabel?: string }) {
  const nav = useNav();
  const d8 = useD8();
  const { data: home, isLoading } = useD8Home();

  if (isLoading || !home) return <HomeSkeleton />;

  const grades = home.gradeAvgs;
  const pulse = [
    ...grades.slice(0, 4).map((g) => ({ label: `G${g.level}`, value: g.avg })),
    { label: "All", value: home.schoolAvg },
  ];
  const top = home.ranking.find((r) => r.avg != null) ?? null;
  const occ = home.timetable.occupancy;

  return (
    <div className="d8-stagger flex flex-col gap-3.5">
      {/* ---------------- SWEPT HERO ---------------- */}
      <section className="d8-hero d8-draft" aria-label="Director cockpit">
        <span className="d8-foil" aria-hidden />
        <span className="d8-foil-arc" aria-hidden />
        <div className="relative z-[2] flex flex-col gap-3 p-4 pr-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="d8-eyebrow d8-eyebrow-accent">Director Cockpit</p>
              <h2 className="d8-hero-num mt-1.5 text-[26px] sm:text-[30px]">{greeting()}, {stripTitle(user.displayName).split(" ")[0]}</h2>
              <p className="d8-micro mt-1 truncate">
                Hawassa{yearLabel ? ` · ${yearLabel}` : ""}
              </p>
            </div>
            <div className="flex flex-none flex-col items-center gap-1.5 pt-0.5">
              <RingGauge value={home.schoolAvg} size={86} title="School average">
                <span className="d8-data text-[15px] font-extrabold leading-none" style={{ color: "var(--d8-ink)" }}>
                  {home.schoolAvg != null ? home.schoolAvg.toFixed(1) : "—"}
                </span>
                <span className="d8-eyebrow" style={{ fontSize: 8.5 }}>AVG</span>
              </RingGauge>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <SpecWell icon={<Users size={11} strokeWidth={2.4} />}>{home.counts.students} Students</SpecWell>
            <SpecWell icon={<GraduationCap size={11} strokeWidth={2.4} />}>{home.counts.teachers} Teachers</SpecWell>
            <SpecWell icon={<CalendarClock size={11} strokeWidth={2.4} />}>{home.timetable.classesToday} classes today</SpecWell>
          </div>
        </div>
      </section>

      {/* ---------------- PUBLISHING ACTION STRIP ---------------- */}
      <section aria-label="Publishing actions" className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="d8-cta" onClick={() => d8.setComposer("news")}>
            <Megaphone size={15} strokeWidth={2.4} /> Add News
          </button>
          <button type="button" className="d8-cta" data-soft="true" onClick={() => d8.setComposer("gallery")}>
            <Images size={15} strokeWidth={2.2} /> Add Gallery
          </button>
        </div>
        {home.broadcast && (
          <button
            type="button"
            className="d8-ticker"
            onClick={() => d8.setBroadcast({ kind: home.broadcast!.kind, id: home.broadcast!.id })}
            aria-label="Open latest broadcast"
          >
            <span className="d8-eyebrow d8-eyebrow-accent" style={{ fontSize: 9 }}>{home.broadcast.kind === "news" ? "NEWS" : "GALLERY"}</span>
            <span>{home.broadcast.title}</span>
            <span className="d8-eyebrow flex-none" style={{ fontSize: 9 }}>{timeAgo(home.broadcast.when)}</span>
          </button>
        )}
      </section>

      {/* ---------------- ASYMMETRIC SPLIT: STUDENTS / TEACHERS ---------------- */}
      <section className="grid grid-cols-[1.12fr_0.88fr] gap-3" aria-label="School population">
        {/* Students tile — wider notched silhouette + hairline ledger */}
        <button
          type="button"
          className="d8-card d8-press relative flex flex-col gap-2.5 p-4 text-left"
          onClick={() => { d8.setStudents({ level: "years" }); nav.navigate("dm8-students"); }}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="d8-eyebrow">Students</p>
            <Stamp tone="copper">{home.counts.grades} grades</Stamp>
          </div>
          <p className="d8-hero-num">{home.counts.students}</p>
          <LedgerStrip
            cells={grades.map((g) => ({ k: String(g.level), v: g.students }))}
          />
        </button>

        {/* Teachers tile — angled copper bevel + dot matrix */}
        <button
          type="button"
          className="d8-card d8-chamfer-sm d8-press relative flex flex-col gap-2.5 p-4 text-left"
          onClick={() => nav.navigate("dm8-teachers")}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="d8-eyebrow">Teachers</p>
            <GraduationCap size={14} strokeWidth={2.1} style={{ color: "var(--d8-amber)" }} />
          </div>
          <div className="flex items-end justify-between gap-2">
            <p className="d8-hero-num">{home.counts.teachers}</p>
            <span className="mb-1.5 flex flex-col items-center gap-1.5">
              <span className="d8-dots" aria-hidden>
                {Array.from({ length: 18 }, (_, i) => (
                  <i key={i} data-lit={i < 11 || undefined} />
                ))}
              </span>
            </span>
          </div>
          <div className="mt-auto flex flex-wrap gap-1.5">
            <SpecWell>{home.counts.subjects} subj</SpecWell>
            <SpecWell>{home.counts.rooms} rooms</SpecWell>
          </div>
        </button>
      </section>

      {/* ---------------- TELEMETRY & SCHEDULE PAIR ---------------- */}
      <section className="grid grid-cols-2 gap-3" aria-label="Schedule and pulse">
        {/* Timetable tile */}
        <button
          type="button"
          className="d8-card d8-press relative flex flex-col gap-2.5 p-4 text-left"
          onClick={() => nav.navigate("dm8-timetable")}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="d8-eyebrow">Timetable</p>
            <span className="d8-pill gap-1" style={{ minHeight: 26, padding: "2px 9px", fontSize: 10.5 }} data-on="true">
              <PenLine size={10} strokeWidth={2.6} /> Edit
            </span>
          </div>
          <p className="d8-title" style={{ letterSpacing: "0.02em", fontSize: 13 }}>{home.timetable.dayLabel.toUpperCase()}</p>
          <div className="flex flex-col gap-1" aria-label="Period occupancy">
            {occ.map((o) => (
              <span key={o.period} className="d8-occ-tick"><i style={{ width: `${Math.max(18, o.fraction * 100)}%` }} /></span>
            ))}
          </div>
          <div className="mt-auto flex flex-wrap gap-1.5">
            <SpecWell>P{occ.length} periods</SpecWell>
            <SpecWell>{home.counts.classes} classes</SpecWell>
          </div>
        </button>

        {/* Grade pulse tile */}
        <div className="d8-card d8-draft relative flex flex-col gap-2 p-4" role="img" aria-label="Grade pulse">
          <p className="d8-eyebrow d8-eyebrow-accent">Grade Pulse</p>
          <PulseBars data={pulse} height={104} />
        </div>
      </section>

      {/* ---------------- RANKINGS RIBBON ---------------- */}
      <section aria-label="Rankings">
        <button
          type="button"
          className="d8-stadium relative"
          onClick={() => nav.navigate("dm8-rankings")}
        >
          <span className="d8-ribbon-sweep" aria-hidden />
          <span className="d8-cab" data-tone="gold" aria-hidden><Trophy size={18} strokeWidth={2.2} /></span>
          <span className="min-w-0 flex-1">
            <span className="d8-eyebrow block">Rankings</span>
            <span className="d8-name d8-eth block truncate leading-snug" style={{ fontSize: 14.5 }}>
              {top ? `#1 ${top.name}` : "No results yet"}
            </span>
            <span className="d8-micro block truncate">{top ? top.sectionLabel : "—"}</span>
          </span>
          <span className="d8-data flex-none text-[17px] font-extrabold" style={{ color: "var(--d8-amber)" }}>
            {top ? fmtPct(top.avg) : "—"}
          </span>
          <ChevronRight size={16} strokeWidth={2.6} style={{ color: "var(--d8-ink-3)" }} aria-hidden />
        </button>
      </section>
    </div>
  );
}

/* hardware skeleton while the cockpit loads */
function HomeSkeleton() {
  return (
    <div className="flex flex-col gap-3.5" role="status" aria-label="Loading cockpit">
      <div className="d8-hero h-[168px]" />
      <div className="grid grid-cols-2 gap-3">
        <div className="d8-card h-[44px]" />
        <div className="d8-card h-[44px]" />
      </div>
      <div className={cn("d8-card h-[26px]")} />
      <div className="grid grid-cols-[1.12fr_0.88fr] gap-3">
        <div className="d8-card h-[132px]" />
        <div className="d8-card h-[132px]" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="d8-card h-[168px]" />
        <div className="d8-card h-[168px]" />
      </div>
      <div className="d8-card h-[64px]" style={{ borderRadius: 999 }} />
    </div>
  );
}
