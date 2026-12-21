"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Archive, Atom, Award, BookOpen, Briefcase, CalendarCheck, CalendarDays, ChevronDown, Church,
  Dna, FlaskConical, Gauge, Globe2, Landmark, Languages, Medal, Monitor, Music, Palette, Printer, Quote,
  Scale, ScrollText, Sigma, TrendingUp, Trophy, UserRound, Volleyball, type LucideIcon,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import type { SessionUser } from "@/lib/auth";
import { CrestMark, titleCaseName } from "@/components/school/atoms";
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
  ink: "#231F47",
  ink2: "#655D7A",
  gold: "#C49D52",
  goldDeep: "#A8823A",
};

/* ============================================================
   DYNAMIC SUBJECT STYLE RESOLVER
   Matches common subjects (name-based) to a clean Lucide icon and
   a restrained, rich academic accent. Any custom subject a Director
   adds falls back deterministically (hash of the name) to a curated
   muted academic color + the default BookOpen icon — so custom
   subjects look native and never break.
   ============================================================ */
export type SubjectStyle = { icon: LucideIcon; color: string };

const CURATED_FALLBACK: string[] = [
  "#4A5D94", "#7A5584", "#3F7A5A", "#964553", "#2F7A76", "#B5732C", "#A8823A", "#77824D",
];

const SUBJECT_RULES: { match: RegExp; style: SubjectStyle }[] = [
  { match: /math|calc|algeb|geometr|arith|trig|statist|quantit/i, style: { icon: Sigma, color: "#4A5D94" } },
  { match: /physic|mechanic|astronom|robotic/i, style: { icon: Atom, color: "#B5732C" } },
  { match: /chem/i, style: { icon: FlaskConical, color: "#7A5584" } },
  { match: /biolog|botan|zoolog|ecolog|anatom|genet|agricultur/i, style: { icon: Dna, color: "#3F7A5A" } },
  { match: /english|literat|literac|composit|reading|writing/i, style: { icon: BookOpen, color: "#964553" } },
  { match: /amharic|afaan|orom|sidam|tigrin|gurag|kiswahili|swahili|french|arabic|german|italian|language|linguist/i, style: { icon: Languages, color: "#9A7B3C" } },
  { match: /civic|ethic|moral|citizen|social stud|character/i, style: { icon: Scale, color: "#2F7A76" } },
  { match: /geograph|geolog|earth ?scien|environment/i, style: { icon: Globe2, color: "#77824D" } },
  { match: /histor|archae|heritage|pastoral/i, style: { icon: Landmark, color: "#8A5A38" } },
  { match: /econom|commerce|develop(ment)? stud/i, style: { icon: TrendingUp, color: "#8A5A6E" } },
  { match: /business|account|entrepreneur|market|hotel|tourism|coop/i, style: { icon: Briefcase, color: "#5B7A8A" } },
  { match: /\bict\b|information|computer|technolog|digital|coding|program|software|data/i, style: { icon: Monitor, color: "#5B5D78" } },
  { match: /physical|p\.?e\.?|sport|athlet|health|games|fitness|gym/i, style: { icon: Volleyball, color: "#6E8A5A" } },
  { match: /relig|theolog|bible|christian|islam|church|scriptur|catech|faith/i, style: { icon: Church, color: "#A8823A" } },
  { match: /\b(art|arts|drawing|painting|design|craft|sculpture|calligraph)\b/i, style: { icon: Palette, color: "#A85B7A" } },
  { match: /music|band|choir|instrum|piano|drum|singing/i, style: { icon: Music, color: "#7A5584" } },
];

function hashName(name: string): number {
  let h = 5381;
  for (let i = 0; i < name.length; i++) h = ((h << 5) + h + name.charCodeAt(i)) >>> 0;
  return h;
}

export function getSubjectStyle(subjectName: string): SubjectStyle {
  const hit = SUBJECT_RULES.find((r) => r.match.test(subjectName));
  if (hit) return hit.style;
  return { icon: BookOpen, color: CURATED_FALLBACK[hashName(subjectName) % CURATED_FALLBACK.length] };
}

/* letter grade → restrained pastel tint */
function gradeTint(letter: string): string {
  switch (letter) {
    case "A": return "#3F7A5A";
    case "B": return "#2F7A76";
    case "C": return "#A8823A";
    case "D": return "#B5732C";
    case "E": return "#964553";
    default: return "#964553";
  }
}

const TIER_META: Record<string, { icon: LucideIcon; color: string }> = {
  GOLD: { icon: Trophy, color: "#A8823A" },
  SILVER: { icon: Medal, color: "#7D8894" },
  BRONZE: { icon: Award, color: "#9A6B45" },
};

// ============================================================
// SCREEN — REPORT CARD · luxury ivory academic dashboard
// One compact student card, three KPI medallions, a semester
// rail, the master subject ledger, two closing cards and a
// gold-embossed print action — champagne gold + muted plum rules
// on warm ivory parchment, identical in light and dark mode.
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
  const bandLetter = data.band ? data.band.split(" ")[0] : null;
  const bandWord = data.band ? data.band.split(" — ")[1] ?? data.band.split(" — ")[0] : null;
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
      <div className="mx-auto w-full max-w-xl px-3.5 pt-4 pb-24 space-y-3 lg:pb-12">

        {/* ---------- letterhead (print only) ---------- */}
        <header className="rc-print-only flex items-center justify-between gap-3 pb-2" style={{ borderBottom: "1px solid rgba(196,162,101,.45)" }}>
          <div className="flex items-center gap-2.5">
            <CrestMark size={24} />
            <div>
              <p className="font-fraunces text-[12px] font-bold leading-tight" style={{ color: C.ink }}>{data.school.name}</p>
              <p className="font-data text-[7.5px] font-bold uppercase tracking-[.16em]" style={{ color: C.goldDeep }}>{data.school.city}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="font-data text-[8px] font-bold uppercase tracking-[.2em]" style={{ color: C.ink2 }}>Report card</p>
            <p className="font-data text-[10px] font-bold" style={{ color: C.ink }}>{data.enrollment.term} · {data.enrollment.academicYear}</p>
            <p className="font-data mt-0.5 text-[7.5px]" style={{ color: "#8B8267" }}>
              Issued {new Date(data.generatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
            </p>
          </div>
        </header>

        {/* ---------- year switcher (screen only) ---------- */}
        {(data.years?.length ?? 0) > 1 && (
          <div className="rc-no-print flex items-center gap-2">
            <YearMenu years={data.years} value={enrollmentId} onChange={switchYear} />
          </div>
        )}

        {/* ---------- A · student identity card ---------- */}
        <section className="rc-card p-3.5" aria-label="Student identity">
          <div className="flex items-center gap-3">
            <span className="rc-emblem" aria-hidden><CrestMark size={26} /></span>
            <div className="min-w-0 flex-1">
              <h1 className="rc-name truncate">{titleCaseName(data.student.fullName)}</h1>
              <div className="rc-meta flex min-w-0 items-center gap-1.5">
                <span className="truncate font-medium">{data.student.id}</span>
                <span className="rc-sep" aria-hidden>·</span>
                <span className="truncate font-medium">{data.enrollment.sectionLabel}</span>
                <span className="rc-sep" aria-hidden>·</span>
                <span className="truncate font-medium">Roll {String(data.enrollment.rollNumber).padStart(2, "0")}</span>
                {isArchived && (
                  <span className="rc-arch-chip">
                    <Archive className="h-2.5 w-2.5" strokeWidth={2.2} />
                    Archived
                  </span>
                )}
              </div>
            </div>
            <span className="rc-room" title={`Room ${data.enrollment.room ?? "—"}`}>
              <span className="rc-room-cap">Room</span>
              <span className="rc-room-val">{data.enrollment.room ?? "—"}</span>
            </span>
          </div>
        </section>

        {/* ---------- B · KPI statistics row ---------- */}
        <section className="grid grid-cols-3 gap-2.5" aria-label="Semester summary">
          <StatCard
            icon={Gauge}
            iconColor={C.goldDeep}
            label="Average"
            value={data.average !== null ? data.average.toFixed(1) : "—"}
            unit={data.average !== null ? "%" : ""}
            pill={bandWord ?? "Pending"}
            pillColor={bandLetter ? gradeTint(bandLetter) : "#7A5584"}
          />
          <StatCard
            icon={Trophy}
            iconColor={C.goldDeep}
            label="Rank"
            value={data.rank ? String(data.rank.position) : "—"}
            unit={data.rank ? `/ ${data.rank.total}` : ""}
            pill={data.rank ? `Top ${100 - data.rank.percentile}%` : "Pending"}
            pillColor="#7A5584"
          />
          <StatCard
            icon={CalendarCheck}
            iconColor="#3F7A5A"
            label="Attendance"
            value={data.attendance.rate ? data.attendance.rate.toFixed(1) : "—"}
            unit={data.attendance.rate ? "%" : ""}
            pill={`${data.attendance.total} days`}
            pillColor="#6E8A5A"
          />
        </section>

        {/* ---------- C · semester & profile segmented bar ---------- */}
        <nav className="rc-card rc-segbar rc-no-print" aria-label="Choose semester">
          <div
            className="grid gap-2"
            style={{ gridTemplateColumns: `repeat(${terms.length + 1}, minmax(0, 1fr))` }}
          >
            {terms.length > 0 ? terms.map((t) => {
              const active = data.activeTermId === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTermId(t.id)}
                  aria-pressed={active}
                  className={cn("rc-seg", active && "rc-seg-on")}
                >
                  <span className="w-full">{t.name}</span>
                  {t.isCurrent && !active && <span className="rc-dot-live" aria-label="current semester" />}
                </button>
              );
            }) : (
              <span className="rc-seg rc-seg-on rc-seg-static">
                <span className="w-full">{data.enrollment.term}</span>
              </span>
            )}
            <button className="rc-seg" onClick={goProfile}>
              <UserRound className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} />
              <span className="w-full">{isSelf ? "Profile" : "Back"}</span>
            </button>
          </div>
        </nav>

        {/* ---------- D · master subject results card — all subjects, natural page scroll ---------- */}
        <section className="rc-card p-3.5" aria-label="Subject results">
          <header className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="rc-head-ico" aria-hidden>
                <ScrollText className="h-3.5 w-3.5" strokeWidth={1.9} />
              </span>
              <h2 className="rc-h2 truncate">Subject Results</h2>
            </div>
            <span className="rc-count">
              {data.subjects.length} {data.subjects.length === 1 ? "SUBJECT" : "SUBJECTS"}
            </span>
          </header>

          {!hasResults ? (
            <p className="rc-empty">
              {isArchived
                ? "No results were recorded in this year's snapshot."
                : "No published results this semester yet — the ledger fills in as teachers publish assessments."}
            </p>
          ) : (
            <ul className="rc-ledger">
              {data.subjects.map((s) => {
                const st = getSubjectStyle(s.subject.name);
                const SubIcon = st.icon;
                const letter = s.band ? s.band.split(" ")[0] : null;
                return (
                  <li key={s.subject.id} style={{ "--c": st.color } as React.CSSProperties}>
                    <span className="rc-sub-ico" aria-hidden>
                      <SubIcon className="h-3.5 w-3.5" strokeWidth={1.9} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2.5">
                        <h3 className="rc-sub-name" title={s.subject.name}>{s.subject.name}</h3>
                        <p className="flex shrink-0 items-center gap-1.5">
                          <span className="rc-score">{s.average !== null ? s.average.toFixed(1) : "—"}</span>
                          {letter && (
                            <span className="rc-grade" style={{ "--g": gradeTint(letter) } as React.CSSProperties}>{letter}</span>
                          )}
                        </p>
                      </div>
                      <div
                        className="rc-bar"
                        role="img"
                        aria-label={`${s.subject.name}: ${s.average !== null ? s.average.toFixed(1) : 0} out of 100`}
                      >
                        <i style={{ width: `${Math.min(100, s.average ?? 0)}%` }} />
                      </div>
                      {!isArchived && s.assessments.length > 0 && (
                        <p className="rc-assess">
                          {s.assessments.map((a) => `${a.name} ${a.score}/${a.max}`).join("  ·  ")}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
              {isArchived && data.archived.teachers.length > 0 && (
                <li className="rc-taught">
                  <b>Taught by </b>
                  {data.archived.teachers.map((t) => titleCaseName(t)).join(" · ")}
                </li>
              )}
            </ul>
          )}
        </section>

        {/* ---------- E · bottom dual cards ---------- */}
        <div className="grid grid-cols-2 gap-2.5">
          <section className="rc-card p-3" aria-label="Commendations">
            <header className="flex items-center gap-1.5">
              <Award className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} style={{ color: C.goldDeep }} aria-hidden />
              <h2 className="rc-h3">Commendations</h2>
            </header>
            {data.achievements.length === 0 ? (
              <p className="rc-empty !py-4">No commendations recorded this year.</p>
            ) : (
              <ul className="mt-2.5 space-y-2.5">
                {data.achievements.map((a, i) => {
                  const meta = TIER_META[a.tier] ?? { icon: Award, color: "#7D8894" };
                  const Icon = meta.icon;
                  return (
                    <li key={i} className="flex items-start gap-2" style={{ "--c": meta.color } as React.CSSProperties}>
                      <span className="rc-ach-ico" aria-hidden>
                        <Icon className="h-3 w-3" strokeWidth={1.9} />
                      </span>
                      <p className="rc-ach-title">{a.title}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="rc-card p-3" aria-label="Class teacher's remark">
            <header className="flex items-center gap-1.5">
              <Quote className="h-3.5 w-3.5 shrink-0" strokeWidth={1.9} style={{ color: C.goldDeep }} aria-hidden />
              <h2 className="rc-h3">Teacher&apos;s Remark</h2>
            </header>
            <p className="rc-remark">&ldquo;{data.remark}&rdquo;</p>
            <p className="rc-remark-by">
              {data.enrollment.classTeacher ? titleCaseName(data.enrollment.classTeacher.fullName) : "Class teacher"}
            </p>
            <p className="rc-remark-role">
              Class teacher{data.enrollment.classTeacher?.subjectTaught ? ` · ${data.enrollment.classTeacher.subjectTaught}` : ""}
            </p>
          </section>
        </div>

        {/* ---------- colophon + print / download action ---------- */}
        <footer className="rc-no-print pt-1 text-center">
          <p className="rc-motto">&ldquo;{data.school.motto}&rdquo;</p>
          <p className="rc-colo">
            <span>{data.school.short}</span>
            <span className="rc-sep" aria-hidden>·</span>
            <span>{data.school.city}</span>
            <span className="rc-sep" aria-hidden>·</span>
            <span>{data.enrollment.academicYear}</span>
          </p>
        </footer>

        <div className="rc-no-print flex justify-center pt-1">
          <button className="rc-print-btn" onClick={() => window.print()}>
            <Printer className="h-4 w-4" strokeWidth={2} />
            Print / Download Report
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------- one KPI medallion ----------
function StatCard({ icon: Icon, iconColor, label, value, unit, pill, pillColor }: {
  icon: LucideIcon; iconColor: string; label: string; value: string; unit?: string; pill: string; pillColor: string;
}) {
  return (
    <section className="rc-card p-3 text-center" style={{ "--rc-k": iconColor } as React.CSSProperties}>
      <p className="flex items-center justify-center gap-1.5">
        <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} style={{ color: iconColor }} aria-hidden />
        <span className="rc-kicker">{label}</span>
      </p>
      <p className="rc-num mt-2">
        {value}
        {unit && <span className="rc-unit">{unit}</span>}
      </p>
      <div className="mt-2.5">
        <span className="rc-pill" style={{ "--c": pillColor } as React.CSSProperties}>{pill}</span>
      </div>
    </section>
  );
}

// ---------- academic year menu (paper-styled) ----------
function YearMenu({ years, value, onChange }: {
  years: ReportData["years"]; value: string | null; onChange: (v: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const active = years.find((y) => (y.enrollmentId ?? "CURRENT") === (value ?? "CURRENT")) ?? years[0];
  return (
    <div className="relative min-w-0 max-w-[250px]">
      <button
        className="rc-year-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <CalendarDays className="h-3 w-3 shrink-0" strokeWidth={2} style={{ color: C.goldDeep }} />
        <span className="max-w-[160px] truncate">{active.label}</span>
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
      <div className="mx-auto w-full max-w-sm px-3.5 pt-16">
        <div className="rc-card p-5 text-center">
          <p className="rc-kicker">Report card</p>
          <p className="rc-name mt-2">Something went wrong</p>
          <p className="mt-2 text-[11.5px] leading-relaxed" style={{ color: "#8B8267" }}>{message}</p>
          <button className="rc-print-btn mx-auto mt-4" style={{ minWidth: 120, height: 38 }} onClick={onRetry}>Try again</button>
        </div>
      </div>
    </div>
  );
}

// ---------- skeleton ----------
function ReportSkeleton() {
  return (
    <div className="rc-root rc-screen w-full flex-1" aria-busy="true" aria-label="Loading report card">
      <div className="mx-auto w-full max-w-xl px-3.5 pt-4 pb-24 space-y-3">
        <div className="rc-card p-3.5">
          <div className="flex items-center gap-3">
            <div className="rc-sk h-11 w-11 animate-pulse rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="rc-sk h-4 w-40 animate-pulse" />
              <div className="rc-sk h-2.5 w-56 animate-pulse" />
            </div>
            <div className="rc-sk h-10 w-12 animate-pulse rounded-full" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="rc-card p-3">
              <div className="mx-auto h-2.5 w-12 animate-pulse rounded-full bg-transparent rc-sk" />
              <div className="rc-sk mx-auto mt-3 h-5 w-14 animate-pulse" />
              <div className="rc-sk mx-auto mt-3 h-[18px] w-16 animate-pulse rounded-full" />
            </div>
          ))}
        </div>
        <div className="rc-card p-1.5">
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => <div key={i} className="rc-sk h-[34px] animate-pulse rounded-[10px]" />)}
          </div>
        </div>
        <div className="rc-card p-3.5">
          <div className="flex items-center justify-between">
            <div className="rc-sk h-3 w-36 animate-pulse" />
            <div className="rc-sk h-5 w-20 animate-pulse rounded-full" />
          </div>
          <div className="mt-4 space-y-3.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-2.5">
                <div className="rc-sk h-7 w-7 animate-pulse rounded-lg" />
                <div className="flex-1 space-y-1.5">
                  <div className="rc-sk h-3 w-2/3 animate-pulse" />
                  <div className="rc-sk h-1.5 w-full animate-pulse rounded-full" />
                </div>
                <div className="rc-sk h-3.5 w-9 animate-pulse" />
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {[0, 1].map((i) => (
            <div key={i} className="rc-card p-3">
              <div className="rc-sk h-3 w-24 animate-pulse" />
              <div className="rc-sk mt-2.5 h-4 w-full animate-pulse" />
              <div className="rc-sk mt-2 h-4 w-2/3 animate-pulse" />
              <div className="rc-sk mt-3 h-2.5 w-20 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
