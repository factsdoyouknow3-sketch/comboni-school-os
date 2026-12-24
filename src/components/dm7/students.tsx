"use client";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import {
  Plus, Users, GraduationCap, DoorOpen, UserPlus, ChevronRight,
  CalendarPlus, CalendarDays, Sparkles, type LucideIcon,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useQueryClient } from "@tanstack/react-query";
import {
  Avatar, Card, Chip, Empty, Field, Gel, GlassCard, HeroCard, Key, Popup, RingGauge,
  SearchField, Shimmer, Watermark, Zone,
  ethiopianYearOf, useD7, useD7Post, personName, compactName,
} from "./kit";
import { Dm7StudentProfile } from "./student-profile";
import { cn } from "@/lib/utils";

/* ============================================================
   STUDENTS — the JELLY CLAY walk: Ethiopian year zigzag on an
   open canvas → full-width grade jewel ribbons (strictly
   left-aligned, never flipped) → glass-clay section tiles
   (identical structure, zero stair-stepping) → the roll-locked
   roster. Every addition is real: years, grades, sections,
   students — all persist through the audited backend.
   ============================================================ */

type YearsPayload = {
  yearId: string;
  years: { id: string; name: string; isCurrent: boolean; startDate: string; endDate: string }[];
  grades: {
    id: string; level: number; name: string; stream: string; students: number;
    sections: { id: string; name: string; label: string; room: string | null; classTeacher: string | null; students: number }[];
  }[];
  students: {
    id: string; fullName: string; sex: string; status: string; avatarColor: string | null;
    sectionId: string; sectionLabel: string; gradeLevel: number; rollNumber: number; guardianPhone: string | null; guardianName: string | null;
  }[];
};

/** /api/dm5/home — only the grade-average strip is consumed here */
type HomePayload = {
  gradeAvgs: { gradeId: string; level: number; avg: number | null; students: number }[];
};

/** /api/dm/years — live enrollment counts per academic year (for the zigzag stones) */
type YearsRegistry = { years: { id: string; counts: { enrollments: number } }[] };

/* jewel identity per grade level — a paired palette, four clearly
   distinct ribbon hues with matching-family ring accents:
   9 emerald/jade · 10 cyan/teal · 11 plum/orchid · 12 ruby/apricot */
const GRADE_ZONE: Record<number, Zone> = { 9: "emerald", 10: "cyan", 11: "plum", 12: "ruby" };
const GRADE_ZONE2: Record<number, Zone> = { 9: "jade", 10: "teal", 11: "orchid", 12: "apricot" };
const GRADE_CYCLE: Zone[] = ["gold", "lime", "tangerine", "rose", "teal"];
const GRADE_CYCLE2: Zone[] = ["jade", "saffron", "coral", "apricot", "cyan"];
function gradeZone(level: number): Zone {
  return GRADE_ZONE[level] ?? GRADE_CYCLE[level % GRADE_CYCLE.length];
}
function gradeZone2(level: number): Zone {
  return GRADE_ZONE2[level] ?? GRADE_CYCLE2[level % GRADE_CYCLE2.length];
}
const SECTION_ZONE: Zone[] = ["emerald", "gold", "plum", "teal", "lime", "coral"];
/** distinct silhouettes per grade row — anti-clone radii */
const ROW_RADIUS = ["leaf", "pod", "squircle", "chamfer"] as const;

export function D7Students() {
  const nav = useNav();
  const qc = useQueryClient();
  const [step, setStep] = useState<"year" | "grade" | "section" | "list">("year");
  const [yearId, setYearId] = useState<string | null>(null);
  const [gradeId, setGradeId] = useState<string | null>(null);
  const [sectionId, setSectionId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [pop, setPop] = useState<null | "year" | "grade" | "section" | "student">(null);
  const [profileId, setProfileId] = useState<string | null>(nav.params.studentId ? String(nav.params.studentId) : null);

  const path = `/api/dm/students${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`;
  const { data, isLoading } = useD7<YearsPayload>(path);
  const home = useD7<HomePayload>("/api/dm5/home");
  /* the year registry — live enrollment counts for the zigzag stones */
  const registry = useD7<YearsRegistry>("/api/dm/years");
  const yearCounts = useMemo(
    () => new Map((registry.data?.years ?? []).map((y) => [y.id, y.counts.enrollments])),
    [registry.data],
  );

  const yearsAsc = useMemo(() => [...(data?.years ?? [])].sort((a, b) => a.startDate.localeCompare(b.startDate)), [data]);
  const selectedYear = yearId ?? data?.years.find((y) => y.isCurrent)?.id ?? data?.yearId ?? null;
  const selectedGrade = data?.grades.find((g) => g.id === gradeId) ?? null;
  const selectedSection = selectedGrade?.sections.find((s) => s.id === sectionId) ?? null;

  /* roster of the chosen section — strictly roll-ordered (locked) */
  const roster = useMemo(() => {
    let rows = data?.students ?? [];
    if (sectionId) rows = rows.filter((s) => s.sectionId === sectionId);
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      rows = rows.filter((s) => s.fullName.toLowerCase().includes(needle) || String(s.rollNumber) === needle);
    }
    return [...rows].sort((a, b) => a.rollNumber - b.rollNumber);
  }, [data, sectionId, q]);

  /* the first three roll-ordered faces of every section — avatar previews */
  const sectionAvatars = useMemo(() => {
    const bySection = new Map<string, YearsPayload["students"][number][]>();
    for (const s of data?.students ?? []) {
      const cur = bySection.get(s.sectionId);
      if (cur) cur.push(s);
      else bySection.set(s.sectionId, [s]);
    }
    const out = new Map<string, { name: string; color: string | null }[]>();
    for (const [sid, list] of bySection) {
      out.set(sid, [...list].sort((a, b) => a.rollNumber - b.rollNumber).slice(0, 3).map((s) => ({ name: s.fullName, color: s.avatarColor })));
    }
    return out;
  }, [data]);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["d7", path] });
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-3 p-3.5 sm:p-5">
      {/* ---------- breadcrumb ---------- */}
      <nav className="d7-enter flex flex-wrap items-center gap-1.5" aria-label="Students path">
        <Crumb label="Students" icon={Users} onClick={() => setStep("year")} active={step === "year"} last={step === "year"} />
        {step !== "year" && selectedYear && (
          <Crumb label={selectedYear} onClick={() => setStep("grade")} active={step === "grade"} ec={yearsAsc.find((y) => y.id === selectedYear)?.startDate} last={step === "grade"} />
        )}
        {step !== "year" && step !== "grade" && selectedGrade && (
          <Crumb label={`Grade ${selectedGrade.level}`} onClick={() => setStep("section")} active={step === "section"} last={step === "section"} />
        )}
        {step === "list" && selectedSection && (
          <Crumb label={selectedSection.label} active last />
        )}
      </nav>

      {/* ================= STEP 1 — the Ethiopian year zigzag =================
          open canvas: no box frame, no underline bar — stones and slashes
          float free on the emerald world. Every stone carries its live
          enrollment count from the year registry. */}
      {step === "year" && (
        <Zone z="emerald" className="d7-enter d7-scroll flex min-h-0 flex-1 flex-col overflow-y-auto">
          <div className="my-auto flex w-full flex-col pb-4">
            {/* the anchored chooser head — a clay strip with a gel bead
                and the live year count */}
            <div className="mx-auto mb-3 flex items-center gap-2.5 rounded-full px-5 py-2.5" style={{ background: "var(--glass)", backdropFilter: "blur(14px)", boxShadow: "inset 0 1px 0 var(--glass-edge), inset 0 0 0 1px var(--rim-soft), 0 10px 22px -12px rgba(92,64,51,.3)" }}>
              <span className="d7-rail-gem d7-z-emerald"><CalendarDays size={16} strokeWidth={2.3} /></span>
              <p className="d7-label">Choose Year</p>
              <span className="d7-chip d7-chip-plain d7-data">{yearsAsc.length} years</span>
            </div>
            {isLoading ? (
              <div className="flex flex-col items-center gap-5 py-6">
                <Shimmer h={104} className="w-[150px] self-start" />
                <Shimmer h={104} className="w-[150px] self-end" />
              </div>
            ) : (
              <>
                {yearsAsc.length === 0 && <Empty icon={CalendarPlus} text="No academic years yet" />}
                <div className="d7-zig">
                {yearsAsc.map((y, idx) => (
                  <div key={y.id} className="d7-zig-item">
                    {idx > 0 && (
                      <>
                        <span className="d7-zig-node" aria-hidden />
                        <span className="d7-zig-slash" aria-hidden />
                      </>
                    )}
                    <button
                      type="button"
                      className="d7-stone"
                      data-active={y.id === selectedYear}
                      data-far={y.id !== selectedYear}
                      onClick={() => { setYearId(y.id); setStep("grade"); }}
                      aria-label={`Academic year ${y.id}${y.isCurrent ? ", current" : ""}`}
                    >
                      <span className="d7-data text-[1.1rem] font-bold leading-tight" style={{ color: y.id === selectedYear ? "var(--hero-ink)" : "var(--ink)" }}>{y.id}</span>
                      <span className="text-[0.72rem] font-bold" style={{ color: y.id === selectedYear ? "var(--hero-ink)" : "var(--ink-2)" }}>{ethiopianYearOf(y.startDate)} E.C.</span>
                      <span className="mt-1 flex h-[22px] items-center gap-1.5">
                        {y.isCurrent && <span className="d7-chip"><Sparkles size={9} strokeWidth={2.6} />Current</span>}
                        {yearCounts.get(y.id) != null && (
                          <span className="d7-chip d7-chip-plain">{yearCounts.get(y.id)} students</span>
                        )}
                      </span>
                    </button>
                  </div>
                ))}
                <div className="d7-zig-item">
                  {yearsAsc.length > 0 && (
                    <>
                      <span className="d7-zig-node" aria-hidden />
                      <span className="d7-zig-slash" aria-hidden />
                    </>
                  )}
                  <button type="button" className="d7-stone d7-stone-add" onClick={() => setPop("year")} aria-label="Add academic year">
                    <span
                      className="grid h-10 w-10 place-items-center rounded-full"
                      style={{
                        background: "color-mix(in srgb, var(--a) 15%, var(--card))",
                        color: "var(--a-ink)",
                        boxShadow: "inset 0 1px 0 var(--rim-soft), inset 0 0 0 1.5px color-mix(in srgb, var(--a) 34%, transparent)",
                      }}
                    >
                      <Plus size={18} strokeWidth={2.5} />
                    </span>
                    <span className="d7-display mt-1.5 text-[0.88rem]" style={{ color: "var(--ink-2)" }}>Add Year</span>
                  </button>
                </div>
              </div>
            </>
          )}
          </div>
        </Zone>
      )}

      {/* ================= STEP 2 — grade jewel ribbons =================
          full-width, strictly left-aligned: gel number pod → title +
          counts → 4-bar readiness strip → avg ring → chevron */}
      {step === "grade" && (
        <div className="d7-stag mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-3">
          {isLoading && [1, 2, 3].map((i) => <Shimmer key={i} h={84} />)}
          {!isLoading && (data?.grades ?? []).map((g, i) => (
            <GradeRibbon
              key={g.id}
              level={g.level}
              zone={gradeZone(g.level)}
              zone2={gradeZone2(g.level)}
              radius={ROW_RADIUS[i % ROW_RADIUS.length]}
              students={g.students}
              sections={g.sections}
              avg={home.data?.gradeAvgs.find((a) => a.level === g.level)?.avg ?? null}
              avgPending={home.isLoading}
              onClick={() => { setGradeId(g.id); setStep("section"); }}
            />
          ))}
          {!isLoading && (data?.grades.length ?? 0) === 0 && <Empty icon={GraduationCap} text="No grades yet" />}
          {!isLoading && <AddTile icon={GraduationCap} label="Add Grade" onClick={() => setPop("grade")} />}
        </div>
      )}

      {/* ================= STEP 3 — section glass-clay tiles =================
          every row identical and left-aligned: gel letter pod → title +
          room/homeroom/avatars → capacity bar + count → chevron */}
      {step === "section" && selectedGrade && (
        <Zone z={gradeZone(selectedGrade.level)} className="d7-stag mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-2.5">
          {selectedGrade.sections.map((s, i) => (
            <SectionTile
              key={s.id}
              letter={s.name}
              label={s.label}
              zone={SECTION_ZONE[i % SECTION_ZONE.length]}
              students={s.students}
              room={s.room}
              classTeacher={s.classTeacher}
              avatars={sectionAvatars.get(s.id) ?? []}
              onClick={() => { setSectionId(s.id); setStep("list"); }}
            />
          ))}
          {selectedGrade.sections.length === 0 && <Empty icon={DoorOpen} text="No sections yet" />}
          <AddTile icon={DoorOpen} label="Add Section" onClick={() => setPop("section")} />
        </Zone>
      )}

      {/* ================= STEP 4 — the roll-locked roster ================= */}
      {step === "list" && selectedSection && (
        <Zone z={gradeZone(selectedGrade?.level ?? 9)} className="flex min-h-0 flex-1 flex-col">
          <Card className="d7-enter flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3 sm:p-4" radius="leaf">
            <div className="flex flex-wrap items-center gap-2.5">
              <SearchField value={q} onChange={setQ} placeholder="Search name or roll…" className="min-w-[170px] flex-1" />
              <Chip plain className="d7-data">{roster.length}</Chip>
            </div>

            <div className="relative min-h-0 flex-1">
              <div className="d7-scroll h-full space-y-1.5 pr-1">
                {isLoading && [1, 2, 3, 4].map((i) => <Shimmer key={i} h={46} />)}
                {!isLoading && roster.length === 0 && (
                  <Empty icon={Users} text={q ? "No matches" : "No students in this section yet"} />
                )}
                {roster.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="d7-row py-2"
                    onClick={() => setProfileId(s.id)}
                    title={`${personName(s.fullName)} — open profile`}
                    aria-label={`Open profile of ${personName(s.fullName)}, roll ${s.rollNumber}`}
                  >
                    <span
                      className="d7-data grid h-9 w-9 shrink-0 place-items-center rounded-full text-[0.8rem] font-extrabold"
                      style={{
                        background: "linear-gradient(160deg, color-mix(in srgb, var(--a) 58%, #ffffff) 0%, var(--a) 55%, var(--a2) 100%)",
                        color: "#fff",
                        textShadow: "0 1px 2px rgba(0,0,0,.3)",
                        boxShadow: "inset 0 1.5px 2px rgba(255,255,255,.65), inset 0 -4px 8px color-mix(in srgb, var(--a2) 40%, rgba(0,0,0,.3)), 0 4px 9px -5px var(--glow)",
                      }}
                    >
                      {s.rollNumber}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[0.94rem] font-bold">{compactName(s.fullName)}</span>
                    <ChevronRight size={15} strokeWidth={2.4} className="shrink-0 opacity-45" aria-hidden />
                  </button>
                ))}
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8" style={{ background: "linear-gradient(180deg, transparent, var(--card))" }} aria-hidden />
            </div>

            <Key acc className="w-full gap-2.5 py-3 text-[0.92rem]" onClick={() => setPop("student")}>
              <Gel icon={UserPlus} size={32} radius={11} />
              Add Student
            </Key>
          </Card>
        </Zone>
      )}

      {/* ---------- the popups ---------- */}
      <AddYearPop open={pop === "year"} onClose={() => setPop(null)} onCreated={(id) => { setPop(null); refresh(); setYearId(id); setStep("grade"); }} />
      <AddGradePop open={pop === "grade"} onClose={() => setPop(null)} onCreated={(id) => { setPop(null); refresh(); setGradeId(id); setStep("section"); }} />
      <AddSectionPop open={pop === "section"} grade={selectedGrade} onClose={() => setPop(null)} onCreated={(id) => { setPop(null); refresh(); setSectionId(id); setStep("list"); }} />
      <AddStudentPop open={pop === "student"} section={selectedSection} yearId={selectedYear} onClose={() => setPop(null)} onCreated={() => { setPop(null); refresh(); }} />

      {profileId && (
        <Dm7StudentProfile
          studentId={profileId}
          yearId={selectedYear ?? undefined}
          onClose={() => setProfileId(null)}
          onChanged={refresh}
        />
      )}
    </div>
  );
}

/* ---------------- breadcrumb crumb ---------------- */
function Crumb({ label, icon: Icon, onClick, active, ec, last }: { label: string; icon?: LucideIcon; onClick?: () => void; active?: boolean; ec?: string; last?: boolean }) {
  return (
    <>
      {onClick && !active && (
        <button type="button" className="d7-chip d7-chip-plain cursor-pointer" onClick={onClick}>
          {Icon && <Icon size={11} strokeWidth={2.4} />}
          {label}
          {ec ? ` · ${ethiopianYearOf(ec)} E.C.` : ""}
        </button>
      )}
      {(active || !onClick) && (
        <span className={cn("d7-chip", active && "d7-ring-select")}>{label}</span>
      )}
      {!last && <ChevronRight size={13} strokeWidth={2.4} style={{ color: "var(--ink-3)" }} aria-hidden />}
    </>
  );
}

/* ---------------- the glossy jelly-gel number/letter pod ----------------
   a Gel-shaped medallion carrying text instead of an icon; all colors
   derive from the enclosing zone tokens */
function NumGel({ children, size = 44, round }: { children: ReactNode; size?: number; round?: boolean }) {
  return (
    <span
      className="grid shrink-0 place-items-center"
      style={{
        width: size,
        height: size,
        borderRadius: round ? "50%" : "38%",
        background:
          "radial-gradient(130% 130% at 16% 6%, rgba(255,255,255,.9) 0%, rgba(255,255,255,.32) 24%, rgba(255,255,255,.06) 46%, transparent 58%), linear-gradient(164deg, color-mix(in srgb, var(--a) 74%, #ffffff) 0%, color-mix(in srgb, var(--a) 88%, #ffffff) 34%, var(--a2) 100%)",
        boxShadow:
          "inset 0 2px 3px rgba(255,255,255,.8), inset 0 -8px 14px color-mix(in srgb, var(--a2) 55%, rgba(0,0,0,.28)), inset 0 0 0 1px rgba(255,255,255,.28), 0 10px 22px -8px var(--glow), 0 3px 7px -3px color-mix(in srgb, var(--a) 45%, transparent)",
        color: "#fff",
        textShadow: "0 1.5px 3px rgba(0,0,0,.28)",
      }}
      aria-hidden
    >
      <span className="d7-data font-extrabold leading-none" style={{ fontSize: Math.round(size * 0.4) }}>{children}</span>
    </span>
  );
}

/* ---------------- mini 4-bar section readiness strip ----------------
   heights proportional to per-section student counts, labels beneath */
function SectionStrip({ sections }: { sections: { id: string; name: string; students: number }[] }) {
  const bars = sections.slice(0, 4);
  const top = Math.max(1, ...bars.map((b) => b.students));
  if (bars.length === 0) {
    return (
      <span className="d7-label flex h-[46px] w-[70px] shrink-0 items-center justify-center sm:w-[86px]" style={{ color: "var(--ink-3)" }}>—</span>
    );
  }
  return (
    <span className="flex h-[56px] shrink-0 flex-col justify-end gap-1 sm:gap-1.5" aria-hidden>
      <span className="flex items-end gap-1 sm:gap-1.5">
        {bars.map((b) => (
          <span key={b.id} className="flex w-[15px] flex-col items-center sm:w-[18px]">
            <span
              className="d7-cyl w-full"
              style={{ height: Math.max(10, Math.round(10 + (b.students / top) * 24)), "--c1": "var(--a)", "--c2": "var(--a2)" } as CSSProperties}
            />
          </span>
        ))}
      </span>
      {/* shared baseline rail under the bars — one axis for every ribbon */}
      <span className="h-[2px] w-full rounded-full" style={{ background: "color-mix(in srgb, var(--a) 30%, transparent)", boxShadow: "0 1px 2px -1px color-mix(in srgb, var(--a2) 40%, transparent)" }} />
      <span className="flex gap-1 sm:gap-1.5">
        {bars.map((b) => (
          <span key={b.id} className="d7-data w-[15px] text-center text-[0.54rem] font-extrabold leading-none sm:w-[18px]" style={{ color: "var(--ink-3)" }}>{b.name}</span>
        ))}
      </span>
    </span>
  );
}

/* ---------------- grade ribbon: the 3-zone jewel row.
   Structure is always medallion → title/counts → readiness strip →
   avg ring (second zone color) → chevron — never flipped. Anti-clone
   identity comes from distinct zone pairs and radii per row. ---------------- */
function GradeRibbon({ level, zone, zone2, radius, students, sections, avg, avgPending, onClick }: {
  level: number; zone: Zone; zone2: Zone; radius: "leaf" | "pod" | "squircle" | "chamfer";
  students: number; sections: { id: string; name: string; students: number }[];
  avg: number | null; avgPending: boolean; onClick: () => void;
}) {
  return (
    <Zone z={zone}>
      <HeroCard radius={radius} className="relative overflow-hidden">
        <Watermark icon={GraduationCap} size={118} />
        <span className="d7-sweep" aria-hidden />
        <span className="d7-wave" aria-hidden />
        <button
          type="button"
          className="relative z-[1] flex w-full items-center gap-2.5 p-3.5 text-left sm:gap-3.5 sm:p-4"
          onClick={onClick}
          aria-label={`Open Grade ${level}: ${students} students, ${sections.length} sections`}
        >
          <NumGel size={44}>{level}</NumGel>
          <span className="min-w-0 flex-1">
            <span className="d7-display block truncate text-[1.12rem] leading-tight">Grade {level}</span>
            <span className="d7-data block truncate text-[0.72rem] font-bold" style={{ color: "var(--ink-3)" }}>
              {students} students · {sections.length} {sections.length === 1 ? "section" : "sections"}
            </span>
          </span>
          <SectionStrip sections={sections} />
          <span className={cn("flex shrink-0 items-center", `d7-z-${zone2}`)}>
            {avgPending ? (
              <span
                className="d7-data grid h-[52px] w-[52px] place-items-center rounded-full text-[0.82rem] font-bold"
                style={{ background: "var(--well)", boxShadow: "inset 0 2px 5px -1px var(--well-edge), inset 0 0 0 1px var(--edge-soft)", color: "var(--ink-3)" }}
              >
                …
              </span>
            ) : (
              <RingGauge value={avg} size={52} width={6} digits={1} label="avg" />
            )}
          </span>
          <span
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full sm:h-10 sm:w-10"
            style={{ background: "var(--key)", color: "var(--a-ink)", boxShadow: "inset 0 1.5px 0 var(--rim), inset 0 0 0 1px var(--edge-soft), 0 6px 14px -6px rgba(92,64,51,.26)" }}
            aria-hidden
          >
            <ChevronRight size={17} strokeWidth={2.5} />
          </span>
        </button>
      </HeroCard>
    </Zone>
  );
}

/* ---------------- section tile: aligned glass-clay row.
   Every row shares the exact same left-aligned structure — gel
   letter → title + room/homeroom/faces → capacity bar + count →
   chevron. No stair-stepping, no mirrored layouts. ---------------- */
function SectionTile({ letter, label, zone, students, room, classTeacher, avatars, onClick }: {
  letter: string; label: string; zone: Zone; students: number; room: string | null; classTeacher: string | null;
  avatars: { name: string; color: string | null }[]; onClick: () => void;
}) {
  const cap = Math.max(4, Math.min(100, Math.round((students / 48) * 100)));
  return (
    <Zone z={zone}>
      <GlassCard radius="pod" className="relative overflow-hidden">
        <Watermark icon={DoorOpen} size={92} />
        <button
          type="button"
          className="relative z-[1] flex w-full items-center gap-3 px-3.5 py-3 text-left"
          onClick={onClick}
          aria-label={`Open ${label}: ${students} students${room ? `, room ${room}` : ""}`}
        >
          <NumGel size={44} round>{letter}</NumGel>
          <span className="min-w-0 flex-1">
            <span className="d7-display block truncate text-[1.02rem] leading-tight">{label}</span>
            <span className="mt-1 flex min-w-0 items-center gap-1.5">
              {room && <span className="d7-chip d7-chip-plain shrink-0">{room}</span>}
              {classTeacher && (
                <span className="d7-data min-w-0 flex-1 truncate text-[0.64rem] font-bold" style={{ color: "var(--ink-3)" }}>
                  {classTeacher.split(" ").slice(-1)[0]}
                </span>
              )}
              {avatars.length > 0 && (
                <span className="ml-auto flex shrink-0 items-center -space-x-2">
                  {avatars.map((a, i) => (
                    <span key={`${a.name}-${i}`} className="grid rounded-[38%]" style={{ boxShadow: "0 0 0 2px var(--card)" }}>
                      <Avatar name={a.name} color={a.color} size={24} />
                    </span>
                  ))}
                </span>
              )}
            </span>
          </span>
          <span className="flex w-[76px] shrink-0 flex-col items-center gap-1 sm:w-[86px]">
            <span
              className="block w-full overflow-hidden rounded-full"
              style={{ height: 8, background: "var(--well)", boxShadow: "inset 0 2px 4px -1px var(--well-edge), inset 0 0 0 1px var(--edge-soft)" }}
            >
              <span
                className="d7-hcyl block"
                style={{ height: "100%", width: `${cap}%`, "--c1": "var(--a)", "--c2": "var(--a2)" } as CSSProperties}
              />
            </span>
            <span className="d7-data text-[0.78rem] font-extrabold leading-none" style={{ color: "var(--ink-2)" }}>{students}</span>
          </span>
          <span
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full"
            style={{ background: "var(--key)", color: "var(--a-ink)", boxShadow: "inset 0 1.5px 0 var(--rim), inset 0 0 0 1px var(--edge-soft), 0 6px 14px -6px rgba(92,64,51,.26)" }}
            aria-hidden
          >
            <ChevronRight size={16} strokeWidth={2.5} />
          </span>
        </button>
      </GlassCard>
    </Zone>
  );
}

/* ---------------- luminous dashed add-tile ---------------- */
function AddTile({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <Zone z="emerald">
      <button
        type="button"
        className="flex w-full items-center justify-center gap-3 rounded-[24px] py-3.5 transition-transform active:scale-[0.99]"
        style={{ boxShadow: "inset 0 0 0 2px color-mix(in srgb, var(--a) 32%, transparent)" }}
        onClick={onClick}
        aria-label={label}
      >
        <span
          className="grid h-9 w-9 place-items-center rounded-full"
          style={{
            background: "color-mix(in srgb, var(--a) 14%, var(--card))",
            color: "var(--a-ink)",
            boxShadow: "inset 0 1px 0 var(--rim-soft), inset 0 0 0 1px color-mix(in srgb, var(--a) 26%, transparent)",
          }}
        >
          <Icon size={16} strokeWidth={2.3} />
        </span>
        <span className="d7-display text-[1rem]" style={{ color: "var(--ink-2)" }}>{label}</span>
      </button>
    </Zone>
  );
}

/* ============================================================
   ADD POPUPS
   ============================================================ */
function AddYearPop({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const thisYear = new Date().getUTCFullYear();
  const { loading, error, run } = useD7Post<{ id: string }>();
  const [start, setStart] = useState(`${thisYear}-09-01`);
  const [end, setEnd] = useState(`${thisYear + 1}-07-30`);
  const [current, setCurrent] = useState(false);
  return (
    <Popup open={open} onClose={onClose} medallion={CalendarPlus} zone="emerald" title="Add Year" width={430}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Starts">
            <input type="date" className="d7-input" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Ends">
            <input type="date" className="d7-input" value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        <label className="flex items-center justify-between gap-3 px-1 py-1">
          <span className="text-[0.9rem] font-semibold" style={{ color: "var(--ink)" }}>Set as current</span>
          <button type="button" className="d7-switch" data-on={current} onClick={() => setCurrent((c) => !c)} aria-label="Set as current year" />
        </label>
        {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex justify-end gap-2">
          <Key className="px-5 py-2.5 text-[0.86rem]" onClick={onClose}>Cancel</Key>
          <Key
            acc
            className="px-5 py-2.5 text-[0.86rem]"
            disabled={loading}
            onClick={() => {
              void run(() => api<{ id: string }>("/api/dm/years", { method: "POST", body: JSON.stringify({ startDate: start, endDate: end, makeCurrent: current }) }))
                .then((r) => { if (r) onCreated(r.id); });
            }}
          >
            {loading ? "Creating…" : "Create"}
          </Key>
        </div>
      </div>
    </Popup>
  );
}

function AddGradePop({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { loading, error, run } = useD7Post<{ id: string }>();
  const [level, setLevel] = useState("");
  return (
    <Popup open={open} onClose={onClose} medallion={GraduationCap} zone="emerald" title="Add Grade" width={400}>
      <div className="space-y-4">
        <Field label="Grade level">
          <input
            className="d7-input d7-data"
            type="number" min={1} max={14} placeholder="e.g. 13"
            value={level} onChange={(e) => setLevel(e.target.value)} autoFocus
          />
        </Field>
        {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex justify-end gap-2">
          <Key className="px-5 py-2.5 text-[0.86rem]" onClick={onClose}>Cancel</Key>
          <Key
            acc
            className="px-5 py-2.5 text-[0.86rem]"
            disabled={loading || !level}
            onClick={() => {
              void run(() => api<{ id: string }>("/api/admin/grades", { method: "POST", body: JSON.stringify({ level: Number(level) }) }))
                .then((r) => { if (r) onCreated(r.id); });
            }}
          >
            {loading ? "Adding…" : "Add"}
          </Key>
        </div>
      </div>
    </Popup>
  );
}

function AddSectionPop({ open, grade, onClose, onCreated }: { open: boolean; grade: YearsPayload["grades"][number] | null; onClose: () => void; onCreated: (id: string) => void }) {
  const { loading, error, run } = useD7Post<{ id: string }>();
  const [name, setName] = useState("");
  return (
    <Popup open={open} onClose={onClose} medallion={DoorOpen} zone="emerald" title={grade ? `Add Section · Grade ${grade.level}` : "Add Section"} width={400}>
      <div className="space-y-4">
        <Field label="Section letter">
          <input
            className="d7-input d7-data uppercase"
            placeholder="e.g. E" maxLength={2}
            value={name} onChange={(e) => setName(e.target.value.toUpperCase())} autoFocus
          />
        </Field>
        {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex justify-end gap-2">
          <Key className="px-5 py-2.5 text-[0.86rem]" onClick={onClose}>Cancel</Key>
          <Key
            acc
            className="px-5 py-2.5 text-[0.86rem]"
            disabled={loading || !name || !grade}
            onClick={() => {
              if (!grade) return;
              void run(() => api<{ id: string }>("/api/admin/sections", { method: "POST", body: JSON.stringify({ gradeId: grade.id, name }) }))
                .then((r) => { if (r) onCreated(r.id); });
            }}
          >
            {loading ? "Adding…" : "Add"}
          </Key>
        </div>
      </div>
    </Popup>
  );
}

function AddStudentPop({ open, section, yearId, onClose, onCreated }: { open: boolean; section: YearsPayload["grades"][number]["sections"][number] | null; yearId: string | null; onClose: () => void; onCreated: () => void }) {
  const { loading, error, run } = useD7Post<{ id: string }>();
  const [fullName, setFullName] = useState("");
  const [sex, setSex] = useState<"M" | "F">("M");
  const [guardianPhone, setGuardianPhone] = useState("");
  return (
    <Popup open={open} onClose={onClose} medallion={UserPlus} zone="emerald" title={section ? `Add Student · ${section.label}` : "Add Student"} width={440}>
      <div className="space-y-4">
        <Field label="Full name">
          <input className="d7-input" placeholder="e.g. Abesalom Tesfaye" value={fullName} onChange={(e) => setFullName(e.target.value)} autoFocus />
        </Field>
        <Field label="Sex">
          <div className="d7-seg">
            {(["M", "F"] as const).map((s) => (
              <button key={s} type="button" className="d7-seg-item" data-on={sex === s} onClick={() => setSex(s)}>{s === "M" ? "Male" : "Female"}</button>
            ))}
          </div>
        </Field>
        <Field label="Guardian phone">
          <input className="d7-input" placeholder="Optional" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} />
        </Field>
        {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex justify-end gap-2">
          <Key className="px-5 py-2.5 text-[0.86rem]" onClick={onClose}>Cancel</Key>
          <Key
            acc
            className="px-5 py-2.5 text-[0.86rem]"
            disabled={loading || fullName.trim().length < 3 || !section}
            onClick={() => {
              if (!section) return;
              void run(() => api<{ id: string }>("/api/dm5/enroll", {
                method: "POST",
                body: JSON.stringify({ sectionId: section.id, yearId: yearId ?? undefined, fullName, sex, guardianPhone: guardianPhone || undefined }),
              })).then((r) => { if (r) { onCreated(); setFullName(""); setGuardianPhone(""); } });
            }}
          >
            {loading ? "Enrolling…" : "Enroll"}
          </Key>
        </div>
      </div>
    </Popup>
  );
}
