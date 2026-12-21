"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Archive, Award, CalendarCheck, CalendarDays, ChevronDown, Gauge, Medal, Printer, Quote,
  ShieldCheck, Trophy, UserRound, type LucideIcon,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import type { SessionUser } from "@/lib/auth";
import { CrestMark, SubjectIcon, titleCaseName } from "@/components/school/atoms";
import { cn } from "@/lib/utils";
import "./student-report-card.css";

/* ---------- exact API payload shape (verified against route) ---------- */
type ReportData = {
  school: { name: string; short: string; city: string; motto: string; principal: string };
  student: { id: string; fullName: string; sex: string; guardianName: string | null; avatarColor: string | null };
  enrollment: {
    academicYear: string; term: string; sectionLabel: string; stream: string | null;
    rollNumber: number; room: string | null;
    classTeacher: { fullName: string; subjectTaught: string } | null;
  };
  subjects: {
    subject: { id: string; name: string; code: string; color: string; icon: string };
    teacher: { fullName: string } | null;
    assessments: { name: string; score: number; max: number; date: string }[];
    average: number | null;
    band: string | null;
  }[];
  average: number | null;
  band: string | null;
  rank: { position: number; total: number; percentile: number } | null;
  attendance: { present: number; absent: number; late: number; excused: number; total: number; rate: number };
  achievements: { title: string; tier: string; date: string }[];
  terms: { id: string; name: string; isCurrent: boolean }[];
  activeTermId: string | null;
  archived: { isArchived: boolean; archivedOn: string | null; teachers: string[] };
  years: { id: string; enrollmentId: string | null; isCurrent: boolean; label: string }[];
  remark: string;
  generatedAt: string;
};

// paper palette — fixed hex, identical in light & dark
const C = {
  ink: "#2e2a4d",
  ink2: "#5e5983",
  faint: "#8f8a72",
  gold: "#a37f3e",
  goldDeep: "#8a6a2f",
  purple: "#7c6fa8",
};

const TIER_META: Record<string, { icon: LucideIcon; color: string }> = {
  GOLD: { icon: Trophy, color: "#a37f3e" },
  SILVER: { icon: Medal, color: "#7d8894" },
  BRONZE: { icon: Award, color: "#9a6b45" },
};

// ============================================================
// SCREEN — REPORT CARD · ivory stationery edition
// A premium academic dashboard on paper: one student card,
// three summary medallions, a semester rail, a subject ledger
// and two closing cards — champagne gold + muted violet rules
// on warm ivory, identical in light and dark mode.
// ============================================================
export function StudentReportCard({ studentId }: { studentId?: string }) {
  const nav = useNav();
  const [termId, setTermId] = useState<string | null>(null);
  const [enrollmentId, setEnrollmentId] = useState<string | null>(null);
  // role-aware navigation (shared query cache — no extra fetch in practice)
  const { data: boot } = useQuery<{ user: SessionUser }>({
    queryKey: ["bootstrap"],
    queryFn: () => api<{ user: SessionUser }>("/api/bootstrap"),
    staleTime: 60_000,
  });
  const { data, isLoading, error, refetch } = useQuery<ReportData>({
    queryKey: ["report-card", studentId ?? "self", termId ?? "current", enrollmentId ?? "live"],
    queryFn: () => {
      const sp = new URLSearchParams();
      if (studentId) sp.set("studentId", studentId);
      if (termId && !enrollmentId) sp.set("termId", termId);
      if (enrollmentId) sp.set("enrollmentId", enrollmentId);
      const qs = sp.toString();
      return api<ReportData>(`/api/student/report-card${qs ? `?${qs}` : ""}`);
    },
  });

  if (isLoading) return <ReportSkeleton />;
  if (error) return <ReportError message={error.message} onRetry={refetch} />;
  if (!data) return null;

  const isArchived = data.archived?.isArchived === true;
  const hasResults = data.subjects.some((s) => s.assessments.length > 0 || (isArchived && s.average !== null));
  const isGuardianViewer = boot?.user?.role === "GUARDIAN";
  const isSelf = !studentId;
  const terms = isArchived ? [] : data.terms ?? [];
  const sealedLabel = isArchived
    ? `Sealed ${data.archived.archivedOn ? new Date(data.archived.archivedOn).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "at year-end"}`
    : "Verified record";

  function switchYear(enrId: string | null) {
    setEnrollmentId(enrId);
    setTermId(null);
  }
  function goProfile() {
    if (isGuardianViewer) { nav.navigate("home"); return; }
    if (studentId) { nav.navigate("admin-student", { studentId }); return; }
    nav.navigate("me-hub");
  }

  return (
    <div className="rc-root rc-screen w-full flex-1 flex flex-col">
      <div className="mx-auto w-full max-w-xl px-4 pt-6 pb-12 space-y-3">

        {/* ---------- letterhead (print only) ---------- */}
        <header className="rc-print-only flex items-center justify-between gap-3 pb-2" style={{ borderBottom: "1px solid rgba(124,111,168,.4)" }}>
          <div className="flex items-center gap-2.5">
            <CrestMark size={24} />
            <div>
              <p className="font-fraunces text-[12px] font-bold leading-tight" style={{ color: "#4c3f7a" }}>{data.school.name}</p>
              <p className="font-data text-[7.5px] font-bold uppercase tracking-[.16em]" style={{ color: C.goldDeep }}>{data.school.city}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="font-data text-[8px] font-bold uppercase tracking-[.2em]" style={{ color: "#4c3f7a" }}>Report card</p>
            <p className="font-data text-[10px] font-bold" style={{ color: C.ink }}>{data.enrollment.term} · {data.enrollment.academicYear}</p>
            <p className="font-data mt-0.5 text-[7.5px]" style={{ color: C.faint }}>
              Issued {new Date(data.generatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
            </p>
          </div>
        </header>

        {/* ---------- rail: year switcher + print (screen only) ---------- */}
        <div className="rc-no-print flex items-center gap-2">
          {(data.years?.length ?? 0) > 1 && (
            <YearMenu years={data.years} value={enrollmentId} onChange={switchYear} />
          )}
          <div className="flex-1" />
          <button className="rc-btn" onClick={() => window.print()}>
            <Printer className="h-[14px] w-[14px]" strokeWidth={2} />
            Print
          </button>
        </div>

        {/* ---------- 1 · student card ---------- */}
        <section className="rc-card p-4" aria-label="Student identity">
          <span className="rc-ring" aria-hidden />
          <div className="relative flex items-center gap-3.5">
            <span className="rc-emblem"><CrestMark size={34} /></span>
            <div className="min-w-0 flex-1">
              <h1 className="rc-name truncate">{titleCaseName(data.student.fullName)}</h1>
              <p className="font-data mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[9.5px] font-semibold tracking-[.05em]" style={{ color: C.ink2 }}>
                <span>{data.student.id}</span>
                <span className="rc-dot" aria-hidden />
                <span>{data.enrollment.sectionLabel}</span>
                {data.enrollment.stream && (
                  <>
                    <span className="rc-dot" aria-hidden />
                    <span className="truncate">{data.enrollment.stream}</span>
                  </>
                )}
                <span className="rc-dot" aria-hidden />
                <span>№ {String(data.enrollment.rollNumber).padStart(2, "0")}</span>
                {isArchived && (
                  <span className="rc-arch-chip">
                    <Archive className="h-2.5 w-2.5" strokeWidth={2.2} />
                    Archived
                  </span>
                )}
              </p>
            </div>
            <div className="shrink-0 text-center pl-1">
              <p className="rc-micro-cap">Room</p>
              <p className="font-data mt-1 text-[13px] font-bold tabular-nums" style={{ color: C.ink }}>{data.enrollment.room ?? "—"}</p>
            </div>
          </div>
        </section>

        {/* ---------- 2 · summary medallions ---------- */}
        <section className="grid grid-cols-3 gap-3" aria-label="Semester summary">
          <StatCard
            icon={Gauge}
            label="Average"
            value={data.average !== null ? data.average.toFixed(1) : "—"}
            unit={data.average !== null ? "%" : ""}
            note={data.band ?? "Pending"}
          />
          <StatCard
            icon={Trophy}
            label="Rank"
            value={data.rank ? String(data.rank.position) : "—"}
            unit={data.rank ? ` / ${data.rank.total}` : ""}
            note={data.rank ? `Top ${100 - data.rank.percentile}%` : "Pending"}
          />
          <StatCard
            icon={CalendarCheck}
            label="Attendance"
            value={isArchived ? (data.attendance.rate ? data.attendance.rate.toFixed(1) : "—") : data.attendance.rate.toFixed(1)}
            unit="%"
            note={`${data.attendance.total} days`}
          />
        </section>

        {/* ---------- 3 · semester rail ---------- */}
        <nav className="rc-card p-1.5 rc-no-print" aria-label="Choose semester">
          <span className="rc-ring" aria-hidden />
          <div className="relative flex items-center gap-1">
            {terms.length > 0 ? terms.map((t) => {
              const active = data.activeTermId === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTermId(t.id)}
                  aria-pressed={active}
                  className={cn("rc-term", active && "rc-term-on")}
                >
                  <span className="truncate">{t.name}</span>
                  {t.isCurrent && !active && <span className="rc-dot-live" aria-label="current semester" />}
                </button>
              );
            }) : (
              <span className="rc-term rc-term-on" style={{ cursor: "default" }}>
                <span className="truncate">{data.enrollment.term}</span>
              </span>
            )}
            <span className="rc-nav-sep" aria-hidden />
            <button className="rc-profile-btn" onClick={goProfile}>
              <UserRound className="h-3.5 w-3.5" strokeWidth={1.9} />
              <span>{isSelf ? "Profile" : "Back"}</span>
            </button>
          </div>
        </nav>

        {/* ---------- 4 · subject ledger — all subjects, natural page scroll ---------- */}
        <section className="rc-card p-4" aria-label="Subject results">
          <span className="rc-ring" aria-hidden />
          <div className="relative">
            <header className="flex items-baseline justify-between gap-3">
              <h2 className="rc-micro-cap">Subjects</h2>
              <p className="font-data text-[8.5px] font-semibold uppercase tracking-[.12em]" style={{ color: C.faint }}>
                {data.subjects.length} {data.subjects.length === 1 ? "subject" : "subjects"}
              </p>
            </header>

            {!hasResults ? (
              <p className="py-7 text-center font-fraunces text-[11.5px] italic" style={{ color: C.faint }}>
                {isArchived
                  ? "No results were recorded in this year's snapshot."
                  : "No published results this semester yet — the ledger fills in as teachers publish assessments."}
              </p>
            ) : (
              <ul className="rc-subjects mt-1.5">
                {data.subjects.map((s) => {
                  const letter = s.band ? s.band.split(" ")[0] : null;
                  return (
                    <li key={s.subject.id} style={{ "--c": s.subject.color } as React.CSSProperties}>
                      <span className="rc-subject-ico" aria-hidden>
                        <SubjectIcon icon={s.subject.icon} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2.5">
                          <h3 className="min-w-0 truncate text-[12.5px] font-semibold leading-tight" style={{ color: C.ink }} title={s.subject.name}>
                            {s.subject.name}
                          </h3>
                          <p className="flex shrink-0 items-baseline gap-1.5">
                            <span className="rc-score">{s.average !== null ? s.average.toFixed(1) : "—"}</span>
                            {letter && <span className="rc-band">{letter}</span>}
                          </p>
                        </div>
                        <div
                          className="rc-bar mt-1.5"
                          role="img"
                          aria-label={`${s.subject.name}: ${s.average !== null ? s.average.toFixed(1) : 0} out of 100`}
                        >
                          <i style={{ width: `${Math.min(100, s.average ?? 0)}%` }} />
                        </div>
                        {!isArchived && s.assessments.length > 0 && (
                          <p className="rc-assess">
                            {s.assessments.map((a, ai) => (
                              <span key={ai}>
                                {a.name} <b>{a.score}/{a.max}</b>
                              </span>
                            ))}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
                {isArchived && data.archived.teachers.length > 0 && (
                  <li className="pt-2.5" style={{ borderTop: "1px solid rgba(124,111,168,.18)" }}>
                    <p className="font-data text-[9px] leading-relaxed" style={{ color: C.faint }}>
                      <b className="uppercase tracking-[.14em]" style={{ color: C.goldDeep }}>Taught by </b>
                      {data.archived.teachers.map((t) => titleCaseName(t)).join(" · ")}
                    </p>
                  </li>
                )}
              </ul>
            )}
          </div>
        </section>

        {/* ---------- 5 · closing cards ---------- */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <section className="rc-card p-4" aria-label="Commendations">
            <span className="rc-ring" aria-hidden />
            <div className="relative">
              <header className="flex items-baseline justify-between gap-3">
                <h2 className="rc-micro-cap">Commendations</h2>
                {data.achievements.length > 0 && (
                  <p className="font-data text-[8.5px] font-semibold uppercase tracking-[.12em]" style={{ color: C.faint }}>
                    {data.achievements.length} this year
                  </p>
                )}
              </header>
              {data.achievements.length === 0 ? (
                <p className="py-4 text-center font-fraunces text-[11px] italic" style={{ color: C.faint }}>
                  No commendations recorded this year.
                </p>
              ) : (
                <ul className="mt-2 space-y-2.5">
                  {data.achievements.map((a, i) => {
                    const meta = TIER_META[a.tier] ?? { icon: Award, color: "#7d8894" };
                    const Icon = meta.icon;
                    return (
                      <li key={i} className="flex items-center gap-2.5" style={{ "--c": meta.color } as React.CSSProperties}>
                        <span className="rc-ach-ico" aria-hidden>
                          <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
                        </span>
                        <p className="min-w-0 flex-1 text-[11.5px] font-semibold leading-snug" style={{ color: C.ink }}>
                          {a.title}
                        </p>
                        <span className="rc-tier">{a.tier}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>

          <section className="rc-card p-4" aria-label="Class teacher's remark">
            <span className="rc-ring" aria-hidden />
            <div className="relative">
              <header className="flex items-center justify-between">
                <h2 className="rc-micro-cap">Teacher's remark</h2>
                <Quote className="h-3 w-3" style={{ color: C.gold, opacity: 0.75 }} aria-hidden />
              </header>
              <div className="mt-2.5 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-fraunces text-[12.5px] italic leading-relaxed" style={{ color: "#453f68" }}>
                    &ldquo;{data.remark}&rdquo;
                  </p>
                  <p className="mt-2.5 font-data text-[10px] font-bold" style={{ color: C.ink }}>
                    {data.enrollment.classTeacher ? titleCaseName(data.enrollment.classTeacher.fullName) : "Class teacher"}
                  </p>
                  <p className="mt-1 font-data text-[7.5px] font-semibold uppercase tracking-[.14em]" style={{ color: C.faint }}>
                    Class teacher{data.enrollment.classTeacher?.subjectTaught ? ` · ${data.enrollment.classTeacher.subjectTaught}` : ""}
                  </p>
                </div>
                <span className="shrink-0 pt-0.5"><SealStamp /></span>
              </div>
            </div>
          </section>
        </div>

        {/* ---------- colophon ---------- */}
        <footer className="pt-1 text-center">
          <p className="font-fraunces text-[10px] italic" style={{ color: C.ink2 }}>
            &ldquo;{data.school.motto}&rdquo;
          </p>
          <p className="font-data mt-1.5 text-[7.5px] font-semibold uppercase tracking-[.16em]" style={{ color: "#857e62" }}>
            {data.school.name} · {data.school.city} · {data.enrollment.academicYear}
          </p>
          <p className="font-data mt-2 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[7.5px] font-semibold uppercase tracking-[.14em]" style={{ color: "#7d7557" }}>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-2.5 w-2.5" style={{ color: C.gold }} strokeWidth={2} />
              {sealedLabel} · {data.student.id}
            </span>
            <span className="rc-dot" aria-hidden />
            <span>{data.school.principal}</span>
            <span className="rc-dot" aria-hidden />
            <span>{data.school.short} OS</span>
          </p>
        </footer>
      </div>
    </div>
  );
}

// ---------- one summary medallion ----------
function StatCard({ icon: Icon, label, value, unit, note }: {
  icon: LucideIcon; label: string; value: string; unit?: string; note: string;
}) {
  return (
    <section className="rc-card p-3 text-center">
      <span className="rc-ring" aria-hidden />
      <div className="relative">
        <p className="flex items-center justify-center gap-1.5">
          <Icon className="h-3 w-3" strokeWidth={2} style={{ color: C.gold }} aria-hidden />
          <span className="rc-micro-cap">{label}</span>
        </p>
        <p className="rc-num mt-2 text-[20px] leading-none sm:text-[22px]">
          {value}
          {unit && <span className="ml-0.5 font-data text-[9.5px] font-semibold" style={{ color: C.faint }}>{unit}</span>}
        </p>
        <p className="font-data mt-1.5 text-[7.5px] font-semibold uppercase tracking-[.1em]" style={{ color: C.faint }}>{note}</p>
      </div>
    </section>
  );
}

// ---------- compact gold wax seal ----------
function SealStamp() {
  return (
    <span className="relative inline-block h-[54px] w-[54px]" aria-hidden>
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
        <circle cx="50" cy="50" r="48" fill="none" stroke="#a37f3e" strokeWidth="2.4" opacity="0.85" />
        <circle cx="50" cy="50" r="42" fill="none" stroke="#a37f3e" strokeWidth="1" opacity="0.55" />
        <circle cx="50" cy="50" r="34" fill="rgba(163,127,62,0.08)" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center">
        <CrestMark size={24} />
      </span>
    </span>
  );
}

// ---------- academic year menu (custom, paper-styled) ----------
function YearMenu({ years, value, onChange }: {
  years: ReportData["years"]; value: string | null; onChange: (v: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const active = years.find((y) => (y.enrollmentId ?? "CURRENT") === (value ?? "CURRENT")) ?? years[0];
  return (
    <div className="relative min-w-0 max-w-[240px]">
      <button
        className="rc-year-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <CalendarDays className="h-3 w-3 shrink-0" strokeWidth={2} style={{ color: C.gold }} />
        <span className="max-w-[150px] truncate">{active.label}</span>
        <ChevronDown className={cn("h-3 w-3 shrink-0 transition-transform", open && "rotate-180")} style={{ color: C.goldDeep }} />
      </button>
      {open && (
        <>
          <span className="fixed inset-0 z-40" aria-hidden onClick={() => setOpen(false)} />
          <div className="rc-year-pop" role="listbox" aria-label="Choose academic year">
            {years.map((y) => {
              const v = y.enrollmentId ?? "CURRENT";
              const on = (value ?? "CURRENT") === v;
              return (
                <button
                  key={y.id}
                  role="option"
                  aria-selected={on}
                  className={cn("rc-year-item", on && "rc-year-item-on")}
                  onClick={() => { setOpen(false); onChange(y.enrollmentId); }}
                >
                  {y.label}
                  {y.isCurrent && <span className="rc-year-cur">current</span>}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ---------- error ----------
function ReportError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rc-root rc-screen w-full flex-1" role="alert">
      <div className="mx-auto w-full max-w-sm px-4 pt-16">
        <div className="rc-card p-5 text-center">
          <span className="rc-ring" aria-hidden />
          <div className="relative">
            <p className="rc-micro-cap">Report card</p>
            <p className="rc-name mt-2">Something went wrong</p>
            <p className="mt-2 text-[11.5px] leading-relaxed" style={{ color: C.faint }}>{message}</p>
            <button className="rc-btn mt-4" onClick={onRetry}>Try again</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- skeleton ----------
function ReportSkeleton() {
  return (
    <div className="rc-root rc-screen w-full flex-1" aria-busy="true" aria-label="Loading report card">
      <div className="mx-auto w-full max-w-xl px-4 pt-6 pb-12 space-y-3">
        <div className="rc-no-print flex justify-end">
          <div className="rc-sk h-[34px] w-[92px] animate-pulse" />
        </div>
        <div className="rc-card p-4">
          <span className="rc-ring" aria-hidden />
          <div className="relative flex items-center gap-3.5">
            <div className="rc-sk h-[52px] w-[52px] animate-pulse" />
            <div className="flex-1 space-y-2">
              <div className="rc-sk h-4 w-40 animate-pulse" />
              <div className="rc-sk h-2.5 w-56 animate-pulse" />
            </div>
            <div className="rc-sk h-6 w-10 animate-pulse" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rc-card p-3">
              <span className="rc-ring" aria-hidden />
              <div className="relative space-y-2">
                <div className="rc-sk mx-auto h-2 w-12 animate-pulse" />
                <div className="rc-sk mx-auto h-5 w-14 animate-pulse" />
                <div className="rc-sk mx-auto h-2 w-10 animate-pulse" />
              </div>
            </div>
          ))}
        </div>
        <div className="rc-card p-4">
          <span className="rc-ring" aria-hidden />
          <div className="relative space-y-3">
            <div className="rc-sk h-2 w-24 animate-pulse" />
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="rc-sk h-11 w-full animate-pulse" />
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rc-card p-4">
            <span className="rc-ring" aria-hidden />
            <div className="relative space-y-2.5">
              <div className="rc-sk h-2 w-24 animate-pulse" />
              <div className="rc-sk h-5 w-full animate-pulse" />
              <div className="rc-sk h-5 w-3/4 animate-pulse" />
            </div>
          </div>
          <div className="rc-card p-4">
            <span className="rc-ring" aria-hidden />
            <div className="relative space-y-2.5">
              <div className="rc-sk h-2 w-24 animate-pulse" />
              <div className="rc-sk h-12 w-full animate-pulse" />
              <div className="rc-sk h-3 w-32 animate-pulse" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
