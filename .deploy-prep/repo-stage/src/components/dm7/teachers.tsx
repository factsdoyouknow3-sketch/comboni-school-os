"use client";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import {
  GraduationCap, UserPlus, ChevronRight, Users, BookMarked, Sigma, Atom, Dna,
  FlaskConical, Globe, ScrollText, Scale, Cpu, Languages, Trophy, Palette,
  TrendingUp, Briefcase, Church, Layers, DoorOpen, Plus, Mail, type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/store";
import { useQueryClient } from "@tanstack/react-query";
import {
  Zone, Card, Key, Gel, GelPod, Chip, Avatar, SearchField, Popup, CodePlate,
  CopyBtn, Field, Empty, Shimmer, Watermark, useD7, useD7Post, titledName,
  personName, shortClass, type Zone as Z,
} from "./kit";
import { Dm7TeacherProfile } from "./teacher-profile";
import { cn } from "@/lib/utils";

/* ============================================================
   TEACHERS (DM7 — Jelly Clay) — subjects first, then the faculty
   of that subject. Full-width candy-clay ribbons, one per subject,
   each keeping its identity through its own colour gel and glows.
   A subject tap opens its roster; "All Faculty" opens everyone.
   Adding a subject or teacher is real and instant; teacher
   placement follows the main subject everywhere.
   ============================================================ */

type TeachersPayload = {
  yearId: string;
  years: { id: string; name: string; isCurrent: boolean }[];
  subjects: { id: string; code: string; name: string; color: string; icon: string; teachers: number; classes: number }[];
  teachers: {
    id: string; fullName: string; title: string; subjectTaught: string; email: string | null;
    phone: string | null; avatarColor: string | null; hasCode: boolean; homeroom: string | null;
    canPostNews: boolean; canPostGallery: boolean;
    subjects: { id: string; name: string; code: string; color: string }[];
    classes: number;
    sectionIds: string[];
  }[];
  total: number;
};

/* the creative subject identities: watermark glyph (colour always
   comes from the subject row itself, never guessed here) */
const SUBJECT_IDENTITIES: Record<string, LucideIcon> = {
  amharic: Languages,
  english: BookMarked,
  maths: Sigma,
  mathematics: Sigma,
  physics: Atom,
  biology: Dna,
  chemistry: FlaskConical,
  geography: Globe,
  history: ScrollText,
  civics: Scale,
  "civic education": Scale,
  "civics & ethical education": Scale,
  economics: TrendingUp,
  business: Briefcase,
  ict: Cpu,
  "information technology": Cpu,
  "physical education": Trophy,
  "religious education": Church,
  art: Palette,
};
const WATERMARK_CYCLE: LucideIcon[] = [BookMarked, Sigma, Globe, ScrollText, Atom, Dna, Briefcase, TrendingUp];
/* the ribbon worlds cycle Spice-Amber tones as the spec demands */
const RIBBON_ZONES: Z[] = ["gold", "saffron", "apricot", "teal"];
const RADII = ["leaf", "mirror", "squircle"] as const;

function subjectIdentity(name: string, index: number): LucideIcon {
  return SUBJECT_IDENTITIES[name.trim().toLowerCase()] ?? WATERMARK_CYCLE[index % WATERMARK_CYCLE.length];
}

/* ---------- tiny colour maths: locally re-theme a gel / ring
   to a subject's own hue through inline CSS variables ---------- */
function hexToRgb(hex: string): [number, number, number] {
  const h = hex.trim().replace(/^#/, "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}
const clamp255 = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
function bend(hex: string, toward: 0 | 255, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  const m = (v: number) => clamp255(v + (toward - v) * amount);
  return `#${[m(r), m(g), m(b)].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
function alphaOf(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}
/** CSS vars that locally re-theme gel medallions, rings and clay
    tinting to a subject's own colour. */
function gelVars(color: string | null | undefined): CSSProperties {
  const c = color || "#f59e0b";
  return {
    "--a": c,
    "--a2": bend(c, 0, 0.22),
    "--glow": alphaOf(c, 0.45),
  } as CSSProperties;
}

/* ---------- a wrappable subject-coloured pill: long subject
   names ("Civics & Ethical Education") must never be clipped,
   so this pill wraps instead of ellipsising ---------- */
function SubjectPill({ color, children, className }: { color?: string | null; children: ReactNode; className?: string }) {
  const c = color || "var(--a)";
  return (
    <span
      className={cn("inline-block max-w-full min-w-0 rounded-full px-2.5 py-[3px] text-[0.68rem] font-bold leading-[1.4]", className)}
      style={{
        color: `color-mix(in srgb, ${c} 62%, var(--ink))`,
        background: `color-mix(in srgb, ${c} 15%, var(--card))`,
        boxShadow: `inset 0 1px 0 var(--rim-soft), inset 0 0 0 1px color-mix(in srgb, ${c} 32%, transparent), inset 0 -2px 4px color-mix(in srgb, ${c} 14%, transparent)`,
        overflowWrap: "break-word",
      }}
    >
      {children}
    </span>
  );
}

/* count pill: icon + number always, word on wider screens */
function CountPill({ color, icon: Icon, value, word }: { color?: string | null; icon: LucideIcon; value: number; word: string }) {
  return (
    <SubjectPill color={color} className="d7-data">
      <Icon size={10} strokeWidth={2.6} style={{ verticalAlign: "-1.5px" }} />
      &nbsp;{value}
      <span className="hidden sm:inline">&nbsp;{word}</span>
    </SubjectPill>
  );
}

export function D7Teachers({ yearId }: { yearId?: string }) {
  const qc = useQueryClient();
  const [step, setStep] = useState<"subjects" | "roster">("subjects");
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [pop, setPop] = useState<null | "subject" | "teacher">(null);
  const [profileId, setProfileId] = useState<string | null>(null);

  const path = `/api/dm/teachers${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`;
  const { data, isLoading } = useD7<TeachersPayload>(path);

  const subject = data?.subjects.find((s) => s.id === subjectId) ?? null;
  const rows = useMemo(() => {
    let r = data?.teachers ?? [];
    if (subject) {
      r = r.filter((t) => t.subjects.some((s) => s.id === subject.id) || t.subjectTaught === subject.name);
    }
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      r = r.filter((t) => t.fullName.toLowerCase().includes(needle) || t.subjectTaught.toLowerCase().includes(needle));
    }
    return r;
  }, [data, subject, q]);

  /* every write anywhere under the teachers graph lands here:
     the whole d7 namespace plus the legacy teachers key */
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["d7"] });
    void qc.invalidateQueries({ queryKey: ["/api/dm/teachers"] });
  };

  return (
    <Zone z="gold" className="mx-auto flex h-full min-h-0 w-full max-w-3xl flex-col gap-3 p-3 sm:p-5">
      {/* breadcrumb */}
      <nav className="d7-enter flex items-center gap-1.5" aria-label="Teachers path">
        <button
          type="button"
          className={cn("d7-chip d7-chip-plain cursor-pointer", step === "subjects" && "d7-ring-select")}
          onClick={() => { setStep("subjects"); setSubjectId(null); setQ(""); }}
        >
          <GraduationCap size={11} strokeWidth={2.4} /> Teachers
        </button>
        {step === "roster" && (
          <>
            <ChevronRight size={13} strokeWidth={2.4} style={{ color: "var(--ink-3)" }} aria-hidden />
            <span className="d7-chip" title={subject?.name ?? "All faculty"}>
              {subject ? subject.code : "All Faculty"}
            </span>
          </>
        )}
      </nav>

      {/* ============ STEP 1 — the subject candy-clay ribbons ============ */}
      {step === "subjects" && (
        <div className="d7-stag mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-2.5">
          {isLoading && [1, 2, 3, 4, 5].map((i) => <Shimmer key={i} h={i === 1 ? 78 : 64} />)}

          {!isLoading && data && (
            <>
              {/* ---- the All Faculty hero tile ---- */}
              <button
                type="button"
                className="d7-hero d7-r-pod relative flex w-full items-center gap-3.5 overflow-hidden p-4 text-left sm:gap-4 sm:p-5"
                onClick={() => { setSubjectId(null); setStep("roster"); setQ(""); }}
                aria-label="Open the all-faculty roster"
              >
                <span className="d7-sweep" aria-hidden />
                <span className="d7-ribbon" style={{ width: 96, height: 96, top: -30, right: -28, transform: "rotate(22deg)" }} aria-hidden />
                <Watermark icon={Users} size={104} />
                <Gel icon={Users} size={50} className="relative z-[2]" />
                <span className="relative z-[2] min-w-0 flex-1">
                  <span className="d7-display block text-[1.08rem] leading-tight sm:text-[1.2rem]">All Faculty</span>
                  <span className="d7-label mt-1 block">every teacher · every subject</span>
                </span>
                <span className="relative z-[2] flex shrink-0 items-center gap-1.5">
                  <CountPill icon={Users} value={data.teachers.length} word="teachers" />
                  <span className="d7-key d7-key-round" aria-hidden><ChevronRight size={16} strokeWidth={2.4} /></span>
                </span>
              </button>

              {/* ---- one full-width ribbon per subject ---- */}
              {data.subjects.map((s, i) => {
                const watermark = subjectIdentity(s.name, i);
                const tall = i % 3 === 0;
                return (
                  <Zone key={s.id} z={RIBBON_ZONES[i % RIBBON_ZONES.length]}>
                    <button
                      type="button"
                      className={cn(
                        "d7-clay relative flex w-full items-center gap-3.5 overflow-hidden p-4 text-left sm:gap-4 sm:p-5",
                        `d7-r-${RADII[i % RADII.length]}`,
                        tall ? "min-h-[88px]" : "min-h-[64px]",
                      )}
                      onClick={() => { setSubjectId(s.id); setStep("roster"); setQ(""); }}
                      aria-label={`Open the faculty of ${s.name}`}
                    >
                      <span className="d7-sweep" aria-hidden />
                      <span className="d7-ribbon" style={{ width: 84, height: 84, top: -26, right: -22, transform: "rotate(24deg)" }} aria-hidden />
                      <Watermark icon={watermark} size={98} />
                      {/* left: the gel pod tinted with the subject's OWN colour */}
                      <span className="relative z-[2] shrink-0" style={gelVars(s.color)}>
                        <Gel icon={watermark} size={tall ? 54 : 46} />
                      </span>
                      {/* centre: full subject name — never clipped mid-word, may wrap two lines */}
                      <span className="relative z-[2] min-w-0 flex-1">
                        <span
                          className="d7-display block text-[1.02rem] leading-[1.25] sm:text-[1.12rem]"
                          style={{ display: "-webkit-box", WebkitLineClamp: 2, lineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "break-word" }}
                        >
                          {s.name}
                        </span>
                        <Chip plain className="d7-data relative z-[2] mt-1.5">{s.code}</Chip>
                      </span>
                      {/* right: counts tinted by the subject colour + chevron key */}
                      <span className="relative z-[2] flex shrink-0 items-center gap-1.5" style={gelVars(s.color)}>
                        <CountPill color={s.color} icon={Users} value={s.teachers} word="teachers" />
                        <Chip plain className="d7-data">
                          <Layers size={10} strokeWidth={2.6} />{s.classes}<span className="hidden sm:inline">&nbsp;classes</span>
                        </Chip>
                      </span>
                      <span className="d7-key d7-key-round relative z-[2] shrink-0" aria-hidden>
                        <ChevronRight size={16} strokeWidth={2.4} />
                      </span>
                    </button>
                  </Zone>
                );
              })}

              {/* ---- the Add Subject tile ---- */}
              <button
                type="button"
                className="d7-glass relative flex w-full items-center justify-center gap-3 rounded-[26px] py-4"
                style={{ boxShadow: "inset 0 0 0 2px color-mix(in srgb, var(--a) 32%, transparent), inset 0 1px 0 var(--glass-edge)" }}
                onClick={() => setPop("subject")}
              >
                <GelPod size={40}><Plus size={17} strokeWidth={2.5} /></GelPod>
                <span className="d7-display text-[1rem]" style={{ color: "var(--ink-2)" }}>Add Subject</span>
              </button>
            </>
          )}

          {!isLoading && !data && <Empty icon={BookMarked} text="No subjects found" />}
        </div>
      )}

      {/* ============ STEP 2 — the faculty roster (glass-clay rows) ============ */}
      {step === "roster" && (
        <div className="d7-enter flex min-h-0 flex-1 flex-col gap-3">
          {/* roster header */}
          <div className="flex items-center gap-3.5">
            <span className="shrink-0" style={gelVars(subject?.color)}>
              <Gel icon={subject ? subjectIdentity(subject.name, 0) : Users} size={48} />
            </span>
            <div className="min-w-0 flex-1">
              {subject ? (
                <>
                  <p className="d7-display break-words text-[1.15rem] leading-tight sm:text-[1.3rem]">{subject.name}</p>
                  <p className="d7-label mt-1">
                    <span className="d7-data">{subject.teachers}</span> teachers · <span className="d7-data">{subject.classes}</span> classes
                  </p>
                </>
              ) : (
                <>
                  <p className="d7-display text-[1.15rem] leading-tight sm:text-[1.3rem]">All Faculty</p>
                  <p className="d7-label mt-1">
                    <span className="d7-data">{data?.teachers.length ?? "…"}</span> teachers · <span className="d7-data">{data?.subjects.length ?? "…"}</span> subjects
                  </p>
                </>
              )}
            </div>
          </div>

          {/* search + live count */}
          <div className="flex flex-wrap items-center gap-2.5">
            <SearchField value={q} onChange={setQ} placeholder="Search teachers…" className="min-w-[170px] flex-1" />
            <Chip plain className="d7-data">{data ? rows.length : "…"}</Chip>
          </div>

          {/* the layered glass-clay faculty cards */}
          <div className="d7-scroll min-h-0 flex-1 space-y-2 pr-1">
            {isLoading && [1, 2, 3, 4].map((i) => <Shimmer key={i} h={74} />)}
            {!isLoading && rows.length === 0 && <Empty icon={Users} text={q ? "No matches" : "No teachers assigned yet"} />}
            {rows.map((t, i) => {
              const mainColor = data?.subjects.find(
                (s) => s.name.trim().toLowerCase() === t.subjectTaught.trim().toLowerCase(),
              )?.color;
              const hereToo = subject && t.subjectTaught.trim().toLowerCase() !== subject.name.trim().toLowerCase();
              return (
                <button
                  key={t.id}
                  type="button"
                  className={cn(
                    "d7-glass relative flex w-full items-center gap-3 p-3 text-left transition-transform hover:-translate-y-[2px] active:scale-[0.99] sm:gap-3.5 sm:p-3.5",
                    `d7-r-${RADII[i % RADII.length]}`,
                  )}
                  onClick={() => setProfileId(t.id)}
                  aria-label={`Open the profile of ${titledName(t.title, t.fullName)}`}
                >
                  <Avatar name={t.fullName} color={t.avatarColor} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="d7-display block truncate text-[0.94rem] leading-snug" title={titledName(t.title, personName(t.fullName))}>
                      {titledName(t.title, personName(t.fullName))}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-1.5">
                      <SubjectPill color={mainColor}>{t.subjectTaught}</SubjectPill>
                      {hereToo && subject && <SubjectPill color={subject.color}>{subject.name}</SubjectPill>}
                      {t.homeroom && (
                        <Chip plain>
                          <DoorOpen size={10} strokeWidth={2.4} />
                          <span className="d7-data">{shortClass(t.homeroom)}</span>
                        </Chip>
                      )}
                    </span>
                  </span>
                  <Chip plain className="d7-data hidden sm:inline-flex">{t.classes} classes</Chip>
                  <ChevronRight size={17} strokeWidth={2.4} className="shrink-0 opacity-60" style={{ color: "var(--ink-3)" }} aria-hidden />
                </button>
              );
            })}
          </div>

          {/* the glossy Add Teacher key */}
          <Key
            acc
            className="h-12 w-full gap-2 rounded-full text-[0.92rem]"
            onClick={() => setPop("teacher")}
            ariaLabel="Add a teacher"
          >
            <UserPlus size={16} strokeWidth={2.4} /> Add Teacher
          </Key>
        </div>
      )}

      {/* popups */}
      {pop === "subject" && (
        <AddSubjectPop
          open
          onClose={() => setPop(null)}
          onCreated={(id) => { setPop(null); refresh(); setSubjectId(id); setStep("roster"); }}
        />
      )}
      {pop === "teacher" && (
        <AddTeacherPop
          open
          subjects={data?.subjects ?? []}
          subjectName={subject?.name}
          onClose={() => { setPop(null); refresh(); }}
          onCreated={(id) => { setPop(null); refresh(); setProfileId(id); }}
        />
      )}

      {profileId && (
        <Dm7TeacherProfile teacherId={profileId} yearId={yearId} onClose={() => setProfileId(null)} onChanged={refresh} />
      )}
    </Zone>
  );
}

/* ---------------- add subject (ported from the dm6 flow) ---------------- */
function AddSubjectPop({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { loading, error, run } = useD7Post<{ subject: { id: string } }>();
  const [name, setName] = useState("");
  const COLORS = ["#0d9488", "#d97706", "#7c3aed", "#ea580c", "#10b981", "#e11d48", "#65a30d", "#14b8a6"];
  const [color, setColor] = useState(COLORS[0]);
  return (
    <Popup open={open} onClose={onClose} medallion={BookMarked} zone="gold" title="Add Subject" width={420}>
      <div className="space-y-4">
        <Field label="Subject name">
          <input className="d7-input" placeholder="e.g. Chemistry" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <div>
          <p className="d7-label mb-1.5">Color</p>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Choose color ${c}`}
                onClick={() => setColor(c)}
                className="rounded-full transition"
                style={{
                  width: 34, height: 34,
                  background: `radial-gradient(120% 120% at 30% 25%, color-mix(in srgb, ${c} 55%, white), ${c} 55%, ${c})`,
                  boxShadow: color === c ? `0 0 0 3px color-mix(in srgb, ${c} 45%, transparent)` : "inset 0 -3px 5px -2px rgba(0,0,0,.3)",
                }}
              />
            ))}
          </div>
        </div>
        {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex justify-end gap-2">
          <Key className="px-5 py-2.5 text-[0.86rem]" onClick={onClose}>Cancel</Key>
          <Key
            acc
            className="px-5 py-2.5 text-[0.86rem]"
            disabled={loading || name.trim().length < 3}
            onClick={() =>
              run(() => api<{ subject: { id: string } }>("/api/admin/subjects", { method: "POST", body: JSON.stringify({ name, color }) }))
                .then((r) => { if (r) onCreated(r.subject.id); })
            }
          >
            {loading ? "Adding…" : "Add"}
          </Key>
        </div>
      </div>
    </Popup>
  );
}

/* ---------------- add teacher — POST /api/dm5/staff, then the
   generated credentials card (code + temp password) ---------------- */
type StaffCreated = { id: string; userId: string; email: string; code: string; tempPassword: string };

function AddTeacherPop({
  open, subjects, subjectName, onClose, onCreated,
}: { open: boolean; subjects: { id: string; name: string }[]; subjectName?: string; onClose: () => void; onCreated: (id: string) => void }) {
  const { loading, error, run } = useD7Post<StaffCreated>();
  const [fullName, setFullName] = useState("");
  const [title, setTitle] = useState("Mr.");
  const [subjectTaught, setSubjectTaught] = useState(subjectName ?? "");
  const [created, setCreated] = useState<StaffCreated | null>(null);

  const submit = () =>
    run(() => api<StaffCreated>("/api/dm5/staff", {
      method: "POST",
      body: JSON.stringify({ fullName: fullName.trim(), title, subjectTaught: subjectTaught.trim() }),
    })).then((r) => { if (r) setCreated(r); });

  return (
    <Popup open={open} onClose={onClose} medallion={UserPlus} zone="gold" title={created ? "Teacher Added" : "Add Teacher"} width={440}>
      {created ? (
        <div className="space-y-4">
          {/* the success card — credentials shown once, copy-ready */}
          <Card radius="pod" className="d7-enter relative overflow-hidden p-4">
            <span className="d7-sweep" aria-hidden />
            <div className="relative z-[2] space-y-3">
              <div className="flex items-center gap-3">
                <Avatar name={fullName || "New Teacher"} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="d7-display truncate text-[1rem]">{titledName(title, fullName.trim())}</p>
                  <p className="d7-label mt-0.5">account created</p>
                </div>
                <Chip className="d7-data shrink-0">{created.id}</Chip>
              </div>
              <div className="flex items-center gap-2.5">
                <GelPod size={32}><Mail size={13} strokeWidth={2.3} /></GelPod>
                <span className="d7-data min-w-0 flex-1 truncate text-[0.84rem]" title={created.email}>{created.email}</span>
                <CopyBtn text={created.email} />
              </div>
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1"><CodePlate label="Access code" code={created.code} /></div>
                <CopyBtn text={created.code} className="mb-0.5 shrink-0" />
              </div>
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1"><CodePlate label="Temp password" code={created.tempPassword} /></div>
                <CopyBtn text={created.tempPassword} className="mb-0.5 shrink-0" />
              </div>
            </div>
          </Card>
          <p className="px-1 text-[0.72rem] font-semibold" style={{ color: "var(--ink-3)" }}>
            Shown once — the teacher sets a new password at first sign-in.
          </p>
          <div className="flex justify-end gap-2">
            <Key
              className="px-5 py-2.5 text-[0.86rem]"
              onClick={() => { setCreated(null); setFullName(""); setSubjectTaught(subjectName ?? ""); }}
            >
              Add another
            </Key>
            <Key acc className="px-5 py-2.5 text-[0.86rem]" onClick={() => onCreated(created.id)}>Open profile</Key>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <Field label="Full name">
            <input className="d7-input" placeholder="e.g. Yonas Girma" value={fullName} onChange={(e) => setFullName(e.target.value)} autoFocus />
          </Field>
          <div>
            <p className="d7-label mb-1.5 px-1">Title</p>
            <div className="d7-seg" role="group" aria-label="Courtesy title">
              {["Mr.", "Sr.", "Ms."].map((t) => (
                <button
                  key={t}
                  type="button"
                  className="d7-seg-item"
                  data-on={title === t}
                  aria-pressed={title === t}
                  onClick={() => setTitle(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <Field label="Main subject — pick or type">
            <input
              className="d7-input"
              list="d7-teacher-subjects"
              placeholder="e.g. English"
              value={subjectTaught}
              onChange={(e) => setSubjectTaught(e.target.value)}
            />
            <datalist id="d7-teacher-subjects">
              {subjects.map((s) => <option key={s.id} value={s.name} />)}
            </datalist>
          </Field>
          {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
          <div className="flex justify-end gap-2">
            <Key className="px-5 py-2.5 text-[0.86rem]" onClick={onClose}>Cancel</Key>
            <Key
              acc
              className="px-5 py-2.5 text-[0.86rem]"
              disabled={loading || fullName.trim().length < 3 || subjectTaught.trim().length < 2}
              onClick={submit}
            >
              {loading ? "Adding…" : "Add Teacher"}
            </Key>
          </div>
        </div>
      )}
    </Popup>
  );
}
