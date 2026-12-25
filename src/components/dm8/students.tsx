"use client";

import { useMemo, useState } from "react";
import { Layers, Plus, Search, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { RingGauge, Stamp, ZeroState, initialsOf } from "./kit";
import { useD8, useD8Home, useDmStudents, useDmYears } from "./ui";

/* ============================================================
   D8 STUDENTS — the four-level drill:
   Ethiopian-calendar zigzag → grades → sections → roster.
   One scroll owner (the shell main), every Add action parked
   in-flow at the bottom, full names never starved.
   ============================================================ */

export function D8Students() {
  const d8 = useD8();
  const stack = d8.students;

  if (stack.level === "years") return <YearZigzag />;
  return stack.level === "grades" ? (
    <GradesList yearId={stack.yearId} />
  ) : stack.level === "sections" ? (
    <SectionsList yearId={stack.yearId} gradeId={stack.gradeId} />
  ) : (
    <RosterList yearId={stack.yearId} gradeId={stack.gradeId} sectionId={stack.sectionId} />
  );
}

/* ---------------- LEVEL 1 — the calendar zigzag ---------------- */
function YearZigzag() {
  const d8 = useD8();
  const { data, isLoading } = useDmYears();
  if (isLoading || !data) return <div className="d8-card h-[380px]" role="status" aria-label="Loading years" />;

  const years = data.years.filter((y) => !y.archived);
  /* Ethiopian calendar mapping: Gregorian 2024/25 → 2017 E.C. etc. */
  const ecOf = (id: string) => `${Number(id.slice(0, 4)) - 7} E.C.`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <span className="d8-pill" data-on="true" style={{ pointerEvents: "none" }}>
          Choose year · {years.length} years
        </span>
        <span className="d8-eyebrow">Ethiopian calendar</span>
      </div>

      {/* open canvas — no dark box around the path */}
      <div className="d8-zcanvas d8-blueprint relative" style={{ minHeight: years.length * 132 + 30 }}>
        <svg className="d8-ztrack" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="d8-zgrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#EA580C" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#FDE68A" stopOpacity="0.7" />
            </linearGradient>
          </defs>
          <path
            d={zigPath(years.length)}
            fill="none"
            stroke="url(#d8-zgrad)"
            strokeWidth="1.6"
            strokeDasharray="4 3.4"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {years.map((y, i) => {
          const left = i % 2 === 0;
          return (
            <div
              key={y.id}
              className="absolute"
              style={{ top: i * 132, [left ? "left" : "right"]: 0 } as React.CSSProperties}
            >
              <button
                type="button"
                className="d8-znode"
                data-current={y.isCurrent || undefined}
                onClick={() => d8.setStudents({ level: "grades", yearId: y.id })}
              >
                {y.isCurrent && <span className="d8-zhalo" aria-hidden />}
                <span className="flex size-11 shrink-0 flex-col items-center justify-center rounded-xl" style={{ background: "var(--d8-well)", border: "1px solid var(--d8-hairline)" }}>
                  <Layers size={15} strokeWidth={2.2} style={{ color: y.isCurrent ? "var(--d8-amber)" : "var(--d8-ink-3)" }} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="d8-title flex flex-wrap items-baseline gap-x-2">
                    <span className="d8-data">{y.id}</span>
                    <span className="d8-micro" style={{ color: "var(--d8-ink-3)" }}>{ecOf(y.id)}</span>
                  </span>
                  <span className="d8-micro mt-1 flex flex-wrap items-center gap-x-2.5">
                    <span className="d8-data">{y.counts.enrollments} students</span>
                    <span style={{ opacity: 0.5 }}>·</span>
                    <span>{y.counts.assignments} classes</span>
                  </span>
                </span>
                {y.isCurrent && <Stamp tone="copper">Current</Stamp>}
              </button>
            </div>
          );
        })}
      </div>

      {/* in-flow footer action — never floating over the path */}
      <button type="button" className="d8-cta d8-footer-act" data-soft="true" onClick={() => d8.setAddKind("year")}>
        <Plus size={15} strokeWidth={2.6} /> Add Year
      </button>
    </div>
  );
}

/* smooth stepping-stone S-curve through alternating node anchors */
function zigPath(n: number): string {
  if (n < 2) return "M 12 4 L 12 96";
  const ys = Array.from({ length: n }, (_, i) => 6 + (i * 84) / (n - 1));
  let d = `M ${12} ${ys[0]}`;
  for (let i = 1; i < n; i++) {
    const x0 = (i - 1) % 2 === 0 ? 12 : 88;
    const x1 = i % 2 === 0 ? 12 : 88;
    const midY = (ys[i - 1] + ys[i]) / 2;
    d += ` C ${x0} ${midY - 6}, ${x1} ${midY + 6}, ${x1} ${ys[i]}`;
  }
  return d;
}

/* ---------------- LEVEL 2 — grades ---------------- */
function GradesList({ yearId }: { yearId: string }) {
  const d8 = useD8();
  const q = useDmStudents(yearId);
  const home = useD8Home();
  if (q.isLoading || !q.data) return <div className="d8-card h-[300px]" role="status" aria-label="Loading grades" />;
  const isCurrent = q.data.yearId === home.data?.year.id;
  const avgOf = (gradeId: string) => (isCurrent ? home.data?.gradeAvgs.find((g) => g.gradeId === gradeId)?.avg ?? null : null);

  return (
    <div className="d8-stagger flex flex-col gap-2.5">
      {q.data.grades.map((g) => (
        <button
          key={g.id}
          type="button"
          className="d8-row"
          onClick={() => d8.setStudents({ level: "sections", yearId, gradeId: g.id })}
        >
          <span className="d8-sq">{g.level}</span>
          <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
            <span className="d8-title">Grade {g.level}</span>
            <span className="d8-micro d8-data">{g.students} students · {g.sections.length} section{g.sections.length === 1 ? "" : "s"}</span>
            <span className="flex gap-1 pt-0.5" aria-label="Sections">
              {g.sections.map((s) => (
                <span key={s.id} className="d8-sec-tick" data-on={(s.students > 0) || undefined} title={`${s.label} · ${s.students} students`}>
                  {s.name}
                </span>
              ))}
            </span>
          </span>
          <RingGauge value={avgOf(g.id)} size={44} stroke={4.5} title={`Grade ${g.level} average`}>
            <span className="d8-data text-[9.5px] font-extrabold" style={{ color: "var(--d8-ink)" }}>
              {avgOf(g.id) != null ? avgOf(g.id)!.toFixed(0) : "—"}
            </span>
          </RingGauge>
        </button>
      ))}
      <button type="button" className="d8-cta d8-footer-act" data-soft="true" onClick={() => d8.setAddKind("grade")}>
        <Plus size={15} strokeWidth={2.6} /> Add Grade
      </button>
    </div>
  );
}

/* ---------------- LEVEL 3 — sections ---------------- */
function SectionsList({ yearId, gradeId }: { yearId: string; gradeId: string }) {
  const d8 = useD8();
  const q = useDmStudents(yearId);
  if (q.isLoading || !q.data) return <div className="d8-card h-[240px]" role="status" aria-label="Loading sections" />;
  const grade = q.data.grades.find((g) => g.id === gradeId);
  if (!grade || grade.sections.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        <ZeroState title={`Grade ${grade?.level ?? ""} has no sections yet`} body="Create the first section to enrol students." />
        <button type="button" className="d8-cta d8-footer-act" data-soft="true" onClick={() => d8.setAddKind("section")}>
          <Plus size={15} strokeWidth={2.6} /> Add Section
        </button>
      </div>
    );
  }
  const railColors = ["var(--d8-accent)", "var(--d8-amber)", "var(--d8-gold)", "var(--d8-risk)", "var(--d8-warn)"];

  return (
    <div className="d8-stagger flex flex-col gap-2.5">
      {grade.sections.map((s, i) => {
        const teacherInitials = s.classTeacher ? initialsOf(s.classTeacher) : null;
        return (
          <button
            key={s.id}
            type="button"
            className="d8-row"
            onClick={() => d8.setStudents({ level: "roster", yearId, gradeId, sectionId: s.id })}
          >
            <span className="d8-accent-rail" style={{ background: railColors[i % railColors.length] }} aria-hidden />
            <span className="d8-sq" style={{ borderRadius: 14 }}>{s.name}</span>
            <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
              <span className="d8-title">Grade {grade.level}{s.name}</span>
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="d8-well" style={{ padding: "2.5px 8px", fontSize: 10.5 }}>{s.room ?? "No room"}</span>
                {s.classTeacher ? (
                  <span className="d8-micro flex min-w-0 items-center gap-1.5">
                    <span className="grid size-5 shrink-0 place-items-center rounded-md text-[8.5px] font-extrabold" style={{ background: "color-mix(in srgb, var(--d8-amber) 16%, transparent)", color: "var(--d8-amber)" }}>
                      {teacherInitials}
                    </span>
                    <span className="truncate" style={{ maxWidth: 150 }}>{s.classTeacher}</span>
                  </span>
                ) : (
                  <span className="d8-micro" style={{ color: "var(--d8-ink-3)" }}>Homeroom unassigned</span>
                )}
              </span>
            </span>
            <span className="flex w-[68px] shrink-0 flex-col items-end gap-1.5">
              <span className="d8-data text-[15px] font-extrabold" style={{ color: "var(--d8-ink)" }}>{s.students}</span>
              <span className="d8-eyebrow" style={{ fontSize: 8.5 }}>of {Math.max(s.students, 45)} seats</span>
              <span className="d8-capbar w-full" style={{ height: 5 }}><i style={{ width: `${Math.min(100, (s.students / Math.max(45, s.students)) * 100)}%` }} /></span>
            </span>
          </button>
        );
      })}
      <button type="button" className="d8-cta d8-footer-act" data-soft="true" onClick={() => d8.setAddKind("section")}>
        <Plus size={15} strokeWidth={2.6} /> Add Section
      </button>
    </div>
  );
}

/* ---------------- LEVEL 4 — the roster ---------------- */
function RosterList({ yearId, gradeId, sectionId }: { yearId: string; gradeId: string; sectionId: string }) {
  const d8 = useD8();
  const q = useDmStudents(yearId);
  const home = useD8Home();
  const [term, setTerm] = useState("");
  const isCurrent = q.data?.yearId === home.data?.year.id;

  const rows = useMemo(() => {
    const students = (q.data?.students ?? []).filter((s) => s.sectionId === sectionId);
    const avgMap = new Map((home.data?.ranking ?? []).map((r) => [r.studentId, r]));
    const needle = term.trim().toLowerCase();
    return students
      .filter((s) => !needle || s.fullName.toLowerCase().includes(needle) || String(s.rollNumber).padStart(2, "0").includes(needle))
      .map((s) => ({ ...s, avg: isCurrent ? avgMap.get(s.id)?.avg ?? null : null, hasCode: avgMap.get(s.id)?.hasCode ?? false }));
  }, [q.data, home.data, term, sectionId, isCurrent]);

  if (q.isLoading || !q.data) return <div className="d8-card h-[300px]" role="status" aria-label="Loading roster" />;
  const section = q.data.grades.flatMap((g) => g.sections).find((s) => s.id === sectionId);

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="d8-pill" data-on="true" style={{ pointerEvents: "none" }}>
          {section?.label ?? "Roster"} · {rows.length} students
        </span>
      </div>

      {/* search well — sticky at the top of the scroll flow */}
      <div className="sticky top-0 z-10 -mx-1 px-1 py-1" style={{ background: "color-mix(in srgb, var(--d8-canvas) 92%, transparent)", backdropFilter: "blur(8px)" }}>
        <div className="relative">
          <Search size={14} strokeWidth={2.4} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: "var(--d8-ink-3)" }} />
          <input
            className="d8-field"
            style={{ paddingLeft: 38, minHeight: 42 }}
            placeholder="Search name or roll number…"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            aria-label="Search roster"
          />
        </div>
      </div>

      {rows.length === 0 ? (
        <ZeroState title="No students match" body={term ? `Nothing matches “${term}” in this roster.` : "This section is empty — add the first student."} />
      ) : (
        <div className={cn("d8-stagger flex flex-col gap-2")}>
          {rows.map((s) => (
            <button
              key={s.id}
              type="button"
              className="d8-row"
              onClick={() => d8.openStudent(s.id)}
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-[10px] text-[11px] font-extrabold" style={{ background: "var(--d8-well)", color: "var(--d8-amber)", border: "1px solid var(--d8-hairline)" }}>
                {String(s.rollNumber).padStart(2, "0")}
              </span>
              <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
                <span className="d8-name d8-eth line-clamp-2 leading-snug">{s.fullName}</span>
                <span className="d8-micro truncate">
                  Grade {s.gradeLevel}{section?.name} · Roll {String(s.rollNumber).padStart(2, "0")} · {s.hasCode ? "Code active" : "No code"}
                </span>
              </span>
              {s.avg != null ? (
                <span className="d8-data flex-none text-[15px] font-extrabold" style={{ color: "var(--d8-ink)" }}>{s.avg.toFixed(1)}</span>
              ) : (
                <span className="d8-stamp" data-tone="warn" style={{ ["--d8-stamp-c" as string]: "var(--d8-warn)" }}>No marks</span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* in-flow footer action with dock clearance from the shell pad */}
      <button type="button" className="d8-cta d8-footer-act" onClick={() => d8.setAddKind("student")}>
        <UserPlus size={15} strokeWidth={2.4} /> Add Student
      </button>
    </div>
  );
}
