"use client";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Atom, Award, BookOpen, Briefcase, Calculator, Check, ChevronRight, Church, CircleHelp,
  Compass, Copy, Dna, DoorOpen, Eye, EyeOff, FlaskConical, Globe, Globe2, GraduationCap,
  History, Images, KeyRound, Landmark, Languages, Laptop, Layers, Lightbulb, Mail, MapPin,
  Microscope, Monitor, Music, Newspaper, Palette, Pencil, Phone, Plus, Save, Scale, Search,
  Sigma, TrendingUp, UserPlus, Users, Volleyball, X, type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import {
  Avatar, D8Header, D8Popup, EmptyState, FieldRow, Gel, KeyBtn, Skel, Spin, ValueRow,
  copyText, personName, useDebounced, useScreenTheme, type ThemeT,
} from "./kit";
import "./teachers.css";

/* ============================================================
   TEACHERS (DM8 — Sculpted Clay Aurora) — Level 1: the subject
   stack (silk-wave cards joined by a glowing spine); Level 2:
   the faculty of one subject (or everyone) as harmonic glass
   cards; plus the Add Subject / Add Teacher modals and the
   double-bordered teacher dossier with the access-code vault.
   ============================================================ */

/* ---------------- payload types ---------------- */
type SubjectRow = { id: string; code: string; name: string; color: string; icon: string; teachers: number; classes: number };

type TeacherRow = {
  id: string; fullName: string; title: string; subjectTaught: string; email: string | null;
  phone: string | null; avatarColor: string | null; hasCode: boolean; homeroom: string | null;
  canPostNews: boolean; canPostGallery: boolean;
  subjects: { id: string; name: string; code: string; color: string; icon: string }[];
  classes: number; sectionIds: string[];
};

type TeachersPayload = {
  yearId: string;
  years: { id: string; name: string; isCurrent: boolean }[];
  subjects: SubjectRow[];
  teachers: TeacherRow[];
  total: number;
};

type Dossier = {
  teacher: {
    id: string; fullName: string; title: string; subjectTaught: string;
    email: string | null; accountEmail: string | null; phone: string | null;
    avatarColor: string | null; accessCode: string | null; userId: string | null;
    canPostNews: boolean; canPostGallery: boolean;
    education: string | null; address: string | null;
    emails: string[]; phones: string[]; createdAt: string;
  };
  yearId: string;
  homeroom: {
    sectionId: string; label: string; students: { id: string; name: string }[];
    avg: number | null; lateTotal: number; absentTotal: number; conductTotal: number;
  } | null;
  portfolio: {
    assignmentId: string;
    subject: { id: string; name: string; code: string; color: string; icon: string };
    section: { id: string; label: string; gradeLevel: number };
    avg: number | null; assessed: number; graded: number;
  }[];
  career: { yearId: string; assignments: number; subjects: string[]; sections: string[] }[];
  allSections: { id: string; label: string; gradeId: string }[];
  allSubjects: { id: string; name: string; code: string; color: string }[];
};

type StaffCreated = { id: string; userId: string; email: string; code: string; tempPassword: string };

/* ---------------- the crisp 2D vector icon registry ----------------
   Superset of the shared SubjectIcon map + the icon-selector grid. */
const SICON: Record<string, LucideIcon> = {
  Atom, Calculator, Globe, Globe2, BookOpen, Laptop, Palette, Music, History, Microscope,
  Award, FlaskConical, Dna, Briefcase, Scale, Users, Languages, Lightbulb, Compass, Sigma,
  Landmark, TrendingUp, Monitor, Volleyball, Church, CircleHelp,
};
/** resolve an icon name to a registry key (case-tolerant, CircleHelp fallback) */
function siconKey(name: string | null | undefined): string {
  const k = (name ?? "").trim();
  if (!k) return "CircleHelp";
  const c = k.charAt(0).toUpperCase() + k.slice(1);
  if (SICON[k]) return k;
  if (SICON[c]) return c;
  return "CircleHelp";
}
const ICON_GRID = [
  "Atom", "Calculator", "Globe", "BookOpen", "Laptop", "Palette", "Music", "History",
  "Microscope", "Award", "FlaskConical", "Dna", "Briefcase", "Scale", "Users", "Languages",
  "Lightbulb", "Compass",
];
const SWATCHES = ["#F59E0B", "#6E85D8", "#E06D9F", "#CC8652", "#5DA9B0", "#A675D6", "#7C3AED", "#10B981"];

/* ---------------- tiny helpers ---------------- */
function hashOf(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}
function titledOf(title: string, fullName: string): string {
  return [title?.trim(), personName(fullName)].filter(Boolean).join(" ");
}
function shortLabel(label: string): string {
  return label.replace(/^Grade\s+/i, "");
}
function seedList(vals: string[]): string[] {
  const clean = vals.map((v) => (v ?? "").trim()).filter(Boolean);
  return clean.length ? clean : [""];
}
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TITLES = ["Mr.", "Sr.", "Ms.", "Mrs."];
/* compact key (inline so no !important utilities are needed) */
const MINI_KEY: CSSProperties = { padding: "6px 12px", fontSize: "0.7rem" };
const MINI_KEY_SM: CSSProperties = { padding: "6px 12px", fontSize: "0.68rem" };

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

/* ---------------- the six harmonic teacher palettes ----------------
   (dark wave ribbons + light luminous counterparts) */
type TPal = {
  hue: string; glow: string;
  wave: string; waveLight: string; waveOp: number;
  hueLight: string; glowLight: string;
};
const TPALS: TPal[] = [
  { hue: "#2563EB", glow: "rgba(37,99,235,.35)", wave: "linear-gradient(168deg,#1D4ED8,#0284C7 55%,#0F172A)", waveLight: "linear-gradient(168deg,#93C5FD,#60A5FA 55%,#3B82F6)", waveOp: 0.26, hueLight: "#3B82F6", glowLight: "rgba(59,130,246,.16)" },
  { hue: "#E11D48", glow: "rgba(225,29,72,.35)", wave: "linear-gradient(168deg,#BE185D,#E11D48 55%,#4C0519)", waveLight: "linear-gradient(168deg,#FDA4AF,#FB7185 55%,#F43F5E)", waveOp: 0.26, hueLight: "#E11D48", glowLight: "rgba(244,63,94,.15)" },
  { hue: "#D97706", glow: "rgba(217,119,6,.35)", wave: "linear-gradient(168deg,#B45309,#D97706 55%,#451A03)", waveLight: "linear-gradient(168deg,#FDE68A,#FBBF24 55%,#F59E0B)", waveOp: 0.3, hueLight: "#D97706", glowLight: "rgba(217,119,6,.16)" },
  { hue: "#0891B2", glow: "rgba(13,148,136,.35)", wave: "linear-gradient(168deg,#0F766E,#0891B2 55%,#042F2E)", waveLight: "linear-gradient(168deg,#6EE7B7,#2DD4BF 55%,#14B8A6)", waveOp: 0.28, hueLight: "#0D9488", glowLight: "rgba(13,148,136,.15)" },
  { hue: "#7C3AED", glow: "rgba(124,58,237,.35)", wave: "linear-gradient(168deg,#6D28D9,#9333EA 55%,#2E1065)", waveLight: "linear-gradient(168deg,#C4B5FD,#A78BFA 55%,#8B5CF6)", waveOp: 0.3, hueLight: "#7C3AED", glowLight: "rgba(124,58,237,.16)" },
  { hue: "#059669", glow: "rgba(16,185,129,.32)", wave: "linear-gradient(168deg,#047857,#059669 55%,#022C22)", waveLight: "linear-gradient(168deg,#A7F3D0,#34D399 55%,#10B981)", waveOp: 0.28, hueLight: "#059669", glowLight: "rgba(5,150,105,.15)" },
];
const tPalOf = (id: string): TPal => TPALS[hashOf(id) % TPALS.length];

/** the monogram orb: radial bright core → mid → deep shadow edge */
function orbOf(pal: TPal, custom: string | null): string {
  const c = custom && /^#[0-9a-fA-F]{6}$/.test(custom.trim()) ? custom.trim() : pal.hue;
  return `radial-gradient(circle at 32% 26%, color-mix(in srgb, ${c} 55%, white) 0%, ${c} 52%, color-mix(in srgb, ${c} 58%, black) 100%)`;
}

/* ---------------- per-subject silk-wave palettes ---------------- */
const NAMED_SUBJ: Record<string, {
  d: { body: [string, string]; silk: [string, string]; border?: string; glow?: string };
  l: { body: [string, string]; silk: [string, string]; icon?: string };
}> = {
  "all faculty": {
    d: { body: ["#2A1907", "#140D06"], silk: ["#F5B942", "#B86B14"], border: "rgba(245,185,66,.55)", glow: "rgba(245,185,66,.18)" },
    l: { body: ["#FFF6DF", "#FDE3A7"], silk: ["#F7C65E", "#EFA037"], icon: "#9A5800" },
  },
  amharic: {
    d: { body: ["#171C33", "#1D1730"], silk: ["#6E85D8", "#9B7CE8"] },
    l: { body: ["#F1F4FF", "#DCE4FF"], silk: ["#A8B9F5", "#C8B8F6"] },
  },
  biology: {
    d: { body: ["#2E1122", "#1A0A14"], silk: ["#E06D9F", "#9E3367"] },
    l: { body: ["#FFF1F7", "#FAD4E5"], silk: ["#EE9BC0", "#DC74A3"] },
  },
  business: {
    d: { body: ["#29170D", "#150C07"], silk: ["#CC8652", "#7D4522"] },
    l: { body: ["#FFF4EC", "#F6DEC9"], silk: ["#E4AE82", "#CE8B5B"] },
  },
  chemistry: {
    d: { body: ["#102429", "#0A1518"], silk: ["#5DA9B0", "#2E6B73"] },
    l: { body: ["#EEFAF8", "#D1F1EC"], silk: ["#88CEC4", "#5DB3A8"] },
  },
  civics: {
    d: { body: ["#221433", "#120A1C"], silk: ["#A675D6", "#61348F"] },
    l: { body: ["#F6F0FF", "#E5D6FA"], silk: ["#C39FEF", "#9F75D9"] },
  },
};
NAMED_SUBJ["civic education"] = NAMED_SUBJ.civics;
NAMED_SUBJ["civics & ethical education"] = NAMED_SUBJ.civics;

/** the inline CSS variables a .d8-subjcard needs for its silk theme */
function subjectVars(name: string, color: string, theme: ThemeT, seed: number): CSSProperties {
  const named = NAMED_SUBJ[name.trim().toLowerCase()];
  const c = /^#[0-9a-fA-F]{6}$/.test(color.trim()) ? color.trim() : "#F59E0B";
  if (theme === "dark") {
    const [b1, b2] = named?.d.body ?? [`color-mix(in srgb, ${c} 24%, #0d0a14)`, `color-mix(in srgb, ${c} 10%, #07060c)`];
    const [s1, s2] = named?.d.silk ?? [c, `color-mix(in srgb, ${c} 55%, #050308)`];
    return {
      "--sj-body": `linear-gradient(164deg, ${b1}, ${b2})`,
      "--sj-border": named?.d.border ?? `color-mix(in srgb, ${s1} 46%, transparent)`,
      "--sj-glow": named?.d.glow ?? `color-mix(in srgb, ${s1} 19%, transparent)`,
      "--sj-icon": `color-mix(in srgb, ${s1} 78%, white)`,
      "--silk1": s1,
      "--silk2": s2,
      "--silk-op": (0.14 + (seed % 29) / 100).toFixed(2),
    } as CSSProperties;
  }
  const [b1, b2] = named?.l.body ?? [`color-mix(in srgb, ${c} 26%, #fffdf8)`, `color-mix(in srgb, ${c} 13%, #f3ead9)`];
  const [s1, s2] = named?.l.silk ?? [`color-mix(in srgb, ${c} 62%, white)`, c];
  return {
    "--sj-body": `linear-gradient(164deg, ${b1}, ${b2})`,
    "--sj-border": `color-mix(in srgb, ${s2} 52%, rgba(36,29,46,0.18))`,
    "--sj-glow": `color-mix(in srgb, ${c} 18%, transparent)`,
    "--sj-icon": named?.l.icon ?? `color-mix(in srgb, ${c} 68%, #241d2e)`,
    "--silk1": s1,
    "--silk2": s2,
    "--silk-op": "0.5",
    "--sj-light-shadow": `0 12px 26px -10px color-mix(in srgb, ${s2} 42%, transparent)`,
  } as CSSProperties;
}

/* ---------------- shared atoms ---------------- */
function CopyBtn({ text, label }: { text: string; label: string }) {
  const { toast } = useToast();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={`Copy ${label}`}
      title={`Copy ${label}`}
      className="shrink-0 rounded-full p-1.5 transition hover:bg-white/10 active:scale-90"
      onClick={async () => {
        const ok = await copyText(text);
        if (ok) {
          setDone(true);
          toast({ title: `${label} copied` });
          setTimeout(() => setDone(false), 1400);
        }
      }}
    >
      {done ? <Check size={13} strokeWidth={2.6} className="text-emerald-400" /> : <Copy size={13} strokeWidth={2.3} className="opacity-70" />}
    </button>
  );
}

/** a labelled credential plate (used for issued accounts) */
function CredRow({ label, value, mono, theme }: { label: string; value: string; mono?: boolean; theme: ThemeT }) {
  const light = theme === "light";
  return (
    <div
      className="flex items-center gap-2.5 rounded-[14px] px-3 py-2.5"
      style={{
        border: `1px solid ${light ? "rgba(24,20,31,.1)" : "rgba(255,255,255,.1)"}`,
        background: light ? "#ffffff" : "rgba(0,0,0,.3)",
        boxShadow: light ? "inset 0 2px 5px rgba(24,20,31,.04)" : "inset 0 2px 6px rgba(0,0,0,.4)",
      }}
    >
      <span className="d8-label shrink-0 opacity-55">{label}</span>
      <span className={`min-w-0 flex-1 truncate text-[0.82rem] font-bold ${mono ? "d8-data" : ""}`} title={value}>{value}</span>
      <CopyBtn text={value} label={label} />
    </div>
  );
}

/** the recessed count capsule for subject cards */
function CountPill({ icon: Icon, value, theme }: { icon: LucideIcon; value: number; theme: ThemeT }) {
  const light = theme === "light";
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5"
      style={{
        background: light ? "rgba(255,255,255,.66)" : "rgba(6,4,12,.42)",
        border: `1px solid ${light ? "rgba(22,21,39,.1)" : "rgba(255,255,255,.14)"}`,
        color: light ? "#3a3448" : "#f1eef8",
        boxShadow: light ? "inset 0 1px 0 #ffffff, inset 0 -1px 2px rgba(45,28,68,.08)" : "inset 0 2px 5px rgba(0,0,0,.5)",
      }}
    >
      <Icon size={12} strokeWidth={2.5} />
      <span className="d8-data text-[0.78rem]">{value}</span>
    </span>
  );
}

/* ============================================================
   LEVEL 1 — the subject stack
   ============================================================ */

/** the active sub-header chip: grad-cap sub-badge + "Teachers" */
function ActiveCrumb({ theme }: { theme: ThemeT }) {
  const light = theme === "light";
  const fill = light ? "#FFF4E0" : "rgba(34,21,52,.88)";
  return (
    <div
      className="d8-enter inline-flex items-center self-start"
      style={{
        height: 40,
        gap: 10,
        padding: "3px 14px 3px 3px",
        borderRadius: 999,
        border: "1.5px solid transparent",
        background: `linear-gradient(${fill}, ${fill}) padding-box, linear-gradient(135deg, ${light ? "#F59E0B" : "#F5B942"}, #7C3AED) border-box`,
        boxShadow: light
          ? "0 8px 18px -8px rgba(124,58,237,.35), inset 0 1px 0 #fff"
          : "0 10px 22px -10px rgba(124,58,237,.5), inset 0 1px 0 rgba(255,255,255,.14)",
      }}
      aria-label="Teachers — active section"
    >
      <span
        className="grid place-items-center"
        style={{
          width: 34,
          height: 34,
          borderRadius: 999,
          background: light ? "#7C3AED" : "#5B21B6",
          boxShadow: "inset 0 1px 1px rgba(255,255,255,.35), 0 3px 8px rgba(0,0,0,.3)",
        }}
      >
        <GraduationCap size={16} strokeWidth={2.3} style={{ color: light ? "#FFEFC9" : "#F5B942" }} />
      </span>
      <span className="d8-display" style={{ fontSize: "0.82rem" }}>Teachers</span>
    </div>
  );
}

/** one silk-wave subject card + the glowing spine that links it to the next */
function SubjectCard({ name, color, icon, count, all, theme, seed, onOpen }: {
  name: string; color: string; icon?: string; count: number; all?: boolean;
  theme: ThemeT; seed: number; onOpen: () => void;
}) {
  const Icon = SICON[siconKey(all ? "Users" : icon)];
  const light = theme === "light";
  return (
    <div className="relative">
      <button
        type="button"
        className="d8-subjcard w-full text-left"
        style={subjectVars(all ? "All Faculty" : name, color, theme, seed)}
        onClick={onOpen}
        aria-label={`Open the faculty of ${name}`}
      >
        {/* silk wave ribbons, diagonal bottom-left → right */}
        <span className="d8-silk d8-silk-a" aria-hidden />
        <span className="d8-silk d8-silk-b" aria-hidden />
        {/* sculpted rim + top-edge specular sheen */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0"
          style={{
            borderRadius: "inherit",
            boxShadow: light
              ? "inset 0 1.5px 0 rgba(255,255,255,.85), inset 1.5px 1.5px 2px rgba(255,255,255,.5), inset -1.5px -1.5px 2px rgba(255,255,255,.32)"
              : "inset 0 1px 1px rgba(255,255,255,.2), inset 1.5px 1.5px 2px rgba(255,255,255,.13), inset -1.5px -1.5px 2px rgba(255,255,255,.08)",
          }}
        />
        <span
          aria-hidden
          className="absolute"
          style={{
            left: "9%", right: "9%", top: 0, height: 1.5, borderRadius: 999,
            background: light
              ? "linear-gradient(90deg, transparent, rgba(255,255,255,.95), transparent)"
              : "linear-gradient(90deg, transparent, rgba(255,255,255,.4), transparent)",
          }}
        />
        {/* left recessed medallion */}
        <span className="d8-iconwell relative z-[1]"><Icon size={26} strokeWidth={2.2} /></span>
        {/* centre label — up to two lines, ellipsised */}
        <span className="relative z-[1] min-w-0 flex-1">
          <span
            className="d8-display block text-[1.1rem] leading-[1.2]"
            style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "break-word" }}
          >
            {name}
          </span>
        </span>
        {/* right cluster: divider + count + chevron well */}
        <span className="relative z-[1] flex shrink-0 items-center gap-2.5">
          <span
            aria-hidden
            style={{
              width: 1, height: 30, borderRadius: 999,
              background: light
                ? "linear-gradient(180deg, transparent, rgba(22,21,39,.18), transparent)"
                : "linear-gradient(180deg, transparent, rgba(255,255,255,.22), transparent)",
            }}
          />
          <CountPill icon={all ? Users : Layers} value={count} theme={theme} />
          <span
            className="d8-chevwell"
            aria-hidden
            style={{
              width: 36,
              height: 36,
              ...(light ? { background: "rgba(255,255,255,.6)", borderColor: "rgba(255,255,255,.8)", boxShadow: "inset 0 1px 0 #ffffff, inset 0 -2px 4px rgba(45,28,68,.14)" } : null),
            }}
          >
            <ChevronRight size={15} strokeWidth={2.6} />
          </span>
        </span>
      </button>
      {/* the spine connector bridging the gap to the next card */}
      <span className="d8-spine-link" style={{ top: "calc(100% - 4px)" }} aria-hidden />
      <span className="d8-spine-bead" style={{ top: "calc(100% + 6px)" }} aria-hidden />
    </div>
  );
}

/* ============================================================
   LEVEL 2 — the faculty list
   ============================================================ */

function SearchPill({ value, onChange, theme }: { value: string; onChange: (v: string) => void; theme: ThemeT }) {
  const light = theme === "light";
  return (
    <div
      className="flex w-full items-center gap-2.5 px-4"
      style={{
        minHeight: 50,
        borderRadius: 20,
        background: light ? "#ffffff" : "linear-gradient(180deg,#141317,#0d0c10)",
        border: `1px solid ${light ? "rgba(22,21,39,.12)" : "rgba(255,255,255,.12)"}`,
        boxShadow: light
          ? "inset 0 2px 5px rgba(24,20,31,.05), 0 6px 16px rgba(24,20,31,.08)"
          : "inset 0 2px 6px rgba(0,0,0,.7), 0 8px 20px rgba(0,0,0,.5)",
      }}
    >
      <Search size={16} strokeWidth={2.3} className="shrink-0 opacity-50" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search teachers…"
        aria-label="Search teachers"
        className="min-w-0 flex-1 bg-transparent text-[0.88rem] font-semibold outline-none"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => onChange("")}
          className="shrink-0 rounded-full p-1 opacity-60 transition hover:opacity-100 active:scale-90"
        >
          <X size={15} strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
}

/** the harmonic glass teacher card (6 palettes, deterministic by id) */
function TeacherCard({ t, theme, onOpen }: { t: TeacherRow; theme: ThemeT; onOpen: () => void }) {
  const pal = tPalOf(t.id);
  const light = theme === "light";
  return (
    <button
      type="button"
      className="d8-tcard w-full text-left"
      style={{
        "--tw-hue": pal.hue,
        "--tw-glow": pal.glow,
        "--tw-hue-light": pal.hueLight,
        "--tw-glow-light": pal.glowLight,
        "--tw-wave": light ? pal.waveLight : pal.wave,
      } as CSSProperties}
      onClick={onOpen}
      aria-label={`Open the profile of ${titledOf(t.title, t.fullName)}`}
    >
      {/* the sculpted wave ribbon sweeping up behind the chevron */}
      <span
        className="d8-tw-wave"
        aria-hidden
        style={{
          opacity: light ? pal.waveOp : 0.85,
          boxShadow: light
            ? "inset 0 2px 3px rgba(255,255,255,.75), inset 0 -8px 14px rgba(24,20,31,.06)"
            : "inset 0 2px 3px rgba(255,255,255,.28), inset 0 -10px 16px rgba(0,0,0,.32)",
        }}
      />
      {/* monogram orb */}
      <Avatar name={t.fullName} color={orbOf(pal, t.avatarColor)} size={50} style={{ position: "relative", zIndex: 1 }} />
      {/* identity */}
      <span className="relative z-[1] min-w-0 flex-1">
        <span className="block truncate text-[1rem] font-semibold leading-snug" title={titledOf(t.title, t.fullName)}>
          {titledOf(t.title, t.fullName)}
        </span>
        <span className="mt-1 flex flex-wrap items-center gap-1.5">
          <span
            className="rounded-full px-2.5 py-[3px] text-[0.68rem] font-bold"
            style={light
              ? { background: "#F3EFE6", border: "1px solid rgba(22,21,39,.12)", color: "#4b4660" }
              : { background: "rgba(0,0,0,.45)", border: "1px solid rgba(255,255,255,.15)", color: "#e2e8f0" }}
          >
            {t.subjectTaught?.trim() || "—"}
          </span>
          {t.homeroom && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-[3px] text-[0.68rem] font-bold"
              style={light
                ? { background: "rgba(124,58,237,.1)", border: "1px solid rgba(124,58,237,.28)", color: "#5b21b6" }
                : { background: "rgba(124,58,237,.2)", border: "1px solid rgba(167,139,250,.35)", color: "#ddd6fe" }}
            >
              <DoorOpen size={10} strokeWidth={2.4} />
              <span className="d8-data">HR {shortLabel(t.homeroom)}</span>
            </span>
          )}
        </span>
      </span>
      {/* circular chevron with rim glow */}
      <span
        className="relative z-[1] grid h-9 w-9 shrink-0 place-items-center rounded-full"
        aria-hidden
        style={{
          border: `1.5px solid color-mix(in srgb, ${light ? pal.hueLight : pal.hue} 55%, transparent)`,
          background: light ? "rgba(255,255,255,.6)" : "rgba(255,255,255,.07)",
          boxShadow: `0 0 12px -3px ${light ? pal.glowLight : pal.glow}`,
          color: light ? pal.hueLight : "#e8eaf2",
        }}
      >
        <ChevronRight size={15} strokeWidth={2.5} />
      </span>
    </button>
  );
}

/* ============================================================
   THE ADD-SUBJECT MODAL — name, icon grid, colour picker,
   live silk-card preview → POST /api/admin/subjects
   ============================================================ */
function AddSubjectModal({ theme, onClose, onCreated }: { theme: ThemeT; onClose: () => void; onCreated: () => void }) {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("BookOpen");
  const [color, setColor] = useState(SWATCHES[6] ?? "#7C3AED");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const light = theme === "light";
  const PreviewIcon = SICON[siconKey(icon)];
  const previewName = name.trim().replace(/\s+/g, " ") || "New Subject";
  const tooShort = name.trim().length > 0 && name.trim().length < 3;

  const submit = async () => {
    const clean = name.trim().replace(/\s+/g, " ");
    if (clean.length < 3) {
      setErr("Subject name must be at least 3 characters");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await api("/api/admin/subjects", { method: "POST", body: JSON.stringify({ name: clean, color, icon }) });
      toast({ title: "Subject created", description: `${clean} joins the curriculum.` });
      onCreated();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not create the subject";
      setErr(msg);
      toast({ title: "Subject not created", description: msg, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <D8Popup
      open
      onClose={onClose}
      title="Add Subject"
      subtitle="Create a custom department"
      maxW={480}
      accent="#7C3AED"
      medallion={
        <Gel size={42} color="#7C3AED" color2="#4C1D95" glow="rgba(124,58,237,.5)">
          <BookOpen size={19} strokeWidth={2.3} />
        </Gel>
      }
      footer={
        <>
          <KeyBtn onClick={onClose}>Cancel</KeyBtn>
          <KeyBtn
            acc
            disabled={busy || name.trim().length < 3}
            onClick={() => void submit()}
            style={{ "--ka": "#7c3aed", "--kglow": "rgba(124,58,237,.55)" } as CSSProperties}
          >
            {busy ? <><Spin size={13} /> Creating…</> : <><Plus size={14} strokeWidth={2.6} /> Save Subject</>}
          </KeyBtn>
        </>
      }
    >
      <div className="d8-tpop space-y-4" data-t={theme}>
        <FieldRow label="Subject name" hint={tooShort ? "At least 3 characters" : undefined}>
          <input
            className="d8-input"
            placeholder="Physics, Geography, ICT…"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </FieldRow>

        <div>
          <p className="d8-label mb-2 opacity-60">Icon</p>
          <div className="grid grid-cols-4 gap-2">
            {ICON_GRID.map((n) => {
              const I = SICON[siconKey(n)];
              const on = icon === n;
              return (
                <button
                  key={n}
                  type="button"
                  aria-label={`Icon ${n}`}
                  aria-pressed={on}
                  onClick={() => setIcon(n)}
                  className="grid place-items-center rounded-[14px] transition active:scale-90"
                  style={{
                    height: 50,
                    color: on ? "#fff" : undefined,
                    border: on ? "1.5px solid #7C3AED" : "1px solid rgba(127,127,150,.3)",
                    background: on ? "linear-gradient(165deg,#7C3AED,#5B21B6)" : "rgba(127,127,150,.08)",
                    boxShadow: on ? "0 6px 16px -6px rgba(124,58,237,.6), inset 0 1px 0 rgba(255,255,255,.25)" : "none",
                  }}
                >
                  <I size={20} strokeWidth={2.1} />
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="d8-label mb-2 opacity-60">Colour</p>
          <div className="flex flex-wrap gap-2.5">
            {SWATCHES.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Colour ${c}`}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className="rounded-full transition active:scale-90"
                style={{
                  width: 34,
                  height: 34,
                  background: `radial-gradient(120% 120% at 30% 25%, color-mix(in srgb, ${c} 55%, white), ${c} 60%)`,
                  boxShadow: color === c ? `0 0 0 3px color-mix(in srgb, ${c} 45%, transparent)` : "inset 0 -3px 5px -2px rgba(0,0,0,.3)",
                }}
              />
            ))}
          </div>
        </div>

        <div>
          <p className="d8-label mb-2 opacity-60">Live preview</p>
          <div
            className="d8-subjcard"
            style={{
              ...subjectVars(previewName, color, theme, 7),
              minHeight: 66,
              borderRadius: 32,
              padding: "10px 12px 10px 10px",
              gap: 12,
              ...(light ? { boxShadow: `inset 0 1px 0 #ffffff, 0 12px 26px -10px color-mix(in srgb, ${color} 38%, transparent)` } : null),
            }}
            aria-hidden
          >
            <span className="d8-silk d8-silk-a" />
            <span className="d8-silk d8-silk-b" />
            <span className="d8-iconwell relative z-[1]" style={{ width: 44, height: 44 }}>
              <PreviewIcon size={20} strokeWidth={2.2} />
            </span>
            <span className="relative z-[1] min-w-0 flex-1">
              <span className="d8-display block truncate text-[0.98rem]">{previewName}</span>
            </span>
            <span className="relative z-[1]">
              <CountPill icon={Layers} value={0} theme={theme} />
            </span>
          </div>
        </div>

        {err && <p className="text-[0.8rem] font-bold" style={{ color: light ? "#be123c" : "#fb7185" }}>{err}</p>}
      </div>
    </D8Popup>
  );
}

/* ============================================================
   THE ADD-TEACHER MODAL — name + title + primary subject →
   POST /api/dm5/staff → credentials shown once
   ============================================================ */
function AddTeacherModal({ subjects, defaultSubject, theme, onClose, onCreated }: {
  subjects: { id: string; name: string }[];
  defaultSubject?: string | null;
  theme: ThemeT;
  onClose: () => void;
  onCreated: () => void;
}) {
  const { toast } = useToast();
  const [fullName, setFullName] = useState("");
  const [title, setTitle] = useState("Mr.");
  const [subjectTaught, setSubjectTaught] = useState(defaultSubject ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [created, setCreated] = useState<StaffCreated | null>(null);
  const light = theme === "light";
  const canSubmit = fullName.trim().length >= 3 && subjectTaught.trim().length >= 2;

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await api<StaffCreated>("/api/dm5/staff", {
        method: "POST",
        body: JSON.stringify({
          fullName: fullName.trim().replace(/\s+/g, " "),
          title,
          subjectTaught: subjectTaught.trim(),
        }),
      });
      setCreated(r);
      toast({ title: "Teacher added", description: `Access code ${r.code} · ${r.email}` });
      onCreated();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not add the teacher";
      setErr(msg);
      toast({ title: "Teacher not added", description: msg, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <D8Popup
      open
      onClose={onClose}
      dirty={!!created}
      title={created ? "Teacher added" : "Add Teacher"}
      subtitle={created ? "Credentials issued" : "A fresh faculty account"}
      maxW={480}
      accent="#D97706"
      medallion={
        <Gel size={42} color="#D97706" color2="#92400E" glow="rgba(217,119,6,.5)">
          <UserPlus size={19} strokeWidth={2.3} />
        </Gel>
      }
      footer={
        created ? (
          <>
            <KeyBtn
              onClick={() => {
                setCreated(null);
                setFullName("");
                setErr(null);
              }}
            >
              Add another
            </KeyBtn>
            <KeyBtn acc onClick={onClose} style={{ "--ka": "#d97706", "--kglow": "rgba(217,119,6,.55)" } as CSSProperties}>
              Done
            </KeyBtn>
          </>
        ) : (
          <>
            <KeyBtn onClick={onClose}>Cancel</KeyBtn>
            <KeyBtn
              acc
              disabled={busy || !canSubmit}
              onClick={() => void submit()}
              style={{ "--ka": "#d97706", "--kglow": "rgba(217,119,6,.55)" } as CSSProperties}
            >
              {busy ? <><Spin size={13} /> Adding…</> : <><UserPlus size={14} strokeWidth={2.4} /> Add Teacher</>}
            </KeyBtn>
          </>
        )
      }
    >
      {created ? (
        <div className="d8-tpop space-y-3" data-t={theme}>
          <div className="flex items-center gap-3">
            <Avatar name={fullName || "New Teacher"} size={46} />
            <div className="min-w-0 flex-1">
              <p className="d8-display truncate text-[1rem]">{titledOf(title, fullName.trim() || "New Teacher")}</p>
              <p className="d8-label mt-0.5 opacity-60">Account created</p>
            </div>
            <span className="d8-chip d8-data shrink-0">{created.id}</span>
          </div>
          <CredRow label="Email" value={created.email} theme={theme} />
          <CredRow label="Access code" value={created.code} mono theme={theme} />
          <CredRow label="Temp password" value={created.tempPassword} mono theme={theme} />
          <p className="px-0.5 text-[0.72rem] font-semibold opacity-55">
            Shown once — the teacher sets a new password at first sign-in.
          </p>
        </div>
      ) : (
        <div className="d8-tpop space-y-4" data-t={theme}>
          <FieldRow label="Full name" hint={fullName.trim().length > 0 && fullName.trim().length < 3 ? "At least 3 characters" : undefined}>
            <input
              className="d8-input"
              placeholder="e.g. Yonas Girma"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoFocus
            />
          </FieldRow>
          <div>
            <p className="d8-label mb-1.5 opacity-60">Title</p>
            <div className="d8-seg" role="group" aria-label="Courtesy title">
              {["Mr.", "Sr.", "Ms."].map((v) => (
                <button
                  key={v}
                  type="button"
                  className="d8-seg-item"
                  data-on={title === v}
                  aria-pressed={title === v}
                  onClick={() => setTitle(v)}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
          <FieldRow label="Primary subject" hint={subjects.length === 0 ? "No subjects yet — type one in" : undefined}>
            {subjects.length > 0 ? (
              <select className="d8-input" value={subjectTaught} onChange={(e) => setSubjectTaught(e.target.value)} aria-label="Primary subject">
                <option value="">— choose subject —</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
                {subjectTaught && !subjects.some((s) => s.name === subjectTaught) && (
                  <option value={subjectTaught}>{subjectTaught}</option>
                )}
              </select>
            ) : (
              <input
                className="d8-input"
                placeholder="e.g. English"
                value={subjectTaught}
                onChange={(e) => setSubjectTaught(e.target.value)}
              />
            )}
          </FieldRow>
          {err && <p className="text-[0.8rem] font-bold" style={{ color: light ? "#be123c" : "#fb7185" }}>{err}</p>}
        </div>
      )}
    </D8Popup>
  );
}

/* ============================================================
   THE TEACHER DOSSIER — view + edit + access-code vault
   ============================================================ */
type EditDraft = {
  fullName: string; title: string; education: string; address: string;
  subjectTaught: string; homeroom: string;
  canPostNews: boolean; canPostGallery: boolean;
  emails: string[]; phones: string[]; custom: string;
};

/** the posting-permission switch row */
function PermRow({ icon: Icon, label, on, toggle }: { icon: LucideIcon; label: string; on: boolean; toggle: () => void }) {
  return (
    <button
      type="button"
      className="d8-sec flex w-full items-center justify-between gap-3 text-left"
      onClick={toggle}
      aria-pressed={on}
      aria-label={label}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <Gel size={30} color={on ? "#7C3AED" : "#52607A"} color2={on ? "#4C1D95" : "#39445A"} glow={on ? "rgba(124,58,237,.45)" : "rgba(82,96,122,.35)"}>
          <Icon size={14} strokeWidth={2.3} />
        </Gel>
        <span className="truncate text-[0.8rem] font-bold">{label}</span>
      </span>
      <span className="d8-switch" data-on={on} aria-hidden />
    </button>
  );
}

/** repeatable contact rows with individual delete + validation */
function RepeatRows({ label, icon: Icon, values, onChange, placeholder, invalid, theme, kind }: {
  label: string; icon: LucideIcon; values: string[]; onChange: (v: string[]) => void;
  placeholder: string; invalid?: (v: string) => boolean; theme: ThemeT; kind: "email" | "phone";
}) {
  const light = theme === "light";
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="d8-label flex items-center gap-1.5 opacity-60">
          <Icon size={12} strokeWidth={2.3} /> {label}
        </span>
        <KeyBtn style={{ gap: 4, padding: "6px 12px", fontSize: "0.68rem" }} onClick={() => onChange([...values, ""])} ariaLabel={`Add another ${kind === "email" ? "email" : "phone number"}`}>
          <Plus size={11} strokeWidth={2.8} /> Add {kind === "email" ? "email" : "phone number"}
        </KeyBtn>
      </div>
      <div className="space-y-1.5">
        {values.map((v, i) => {
          const bad = invalid ? invalid(v) : false;
          return (
            <div key={`${kind}-${i}`} className="flex items-center gap-2">
              <span
                className="d8-data grid h-9 w-8 shrink-0 place-items-center rounded-[10px] text-[0.66rem] font-bold opacity-60"
                style={{ background: "rgba(127,127,150,.12)" }}
                aria-hidden
              >
                {i + 1}
              </span>
              <input
                className="d8-input"
                value={v}
                placeholder={placeholder}
                aria-label={`${label} ${i + 1}`}
                style={bad ? { borderColor: "#f43f5e", boxShadow: "0 0 0 3px rgba(244,63,94,.14)" } : undefined}
                onChange={(e) => onChange(values.map((x, j) => (j === i ? e.target.value : x)))}
              />
              {values.length > 1 && (
                <button
                  type="button"
                  aria-label={`Remove ${label.toLowerCase()} ${i + 1}`}
                  onClick={() => onChange(values.filter((_, j) => j !== i))}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full transition hover:bg-white/10 active:scale-90"
                  style={{
                    border: `1px solid ${light ? "rgba(190,18,60,.18)" : "rgba(244,63,94,.25)"}`,
                    color: light ? "#be123c" : "#fb7185",
                  }}
                >
                  <X size={13} strokeWidth={2.6} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** the coloured subject chip used in the dossier */
function SubjectTag({ name, color, primary }: { name: string; color?: string; primary?: boolean }) {
  const c = color || "#7C3AED";
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-[4px] text-[0.7rem] font-bold"
      style={{
        color: `color-mix(in srgb, ${c} 66%, var(--ink))`,
        background: `color-mix(in srgb, ${c} 13%, transparent)`,
        border: `1px solid color-mix(in srgb, ${c} 32%, transparent)`,
      }}
    >
      {primary && <span aria-hidden style={{ width: 6, height: 6, borderRadius: 999, background: c, boxShadow: `0 0 6px ${c}` }} />}
      {name}
    </span>
  );
}

function TeacherProfileModal({ teacherId, theme, onClose }: { teacherId: string; theme: ThemeT; onClose: () => void }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["d8", "/api/dm/teachers", teacherId],
    queryFn: () => api<Dossier>(`/api/dm/teachers/${encodeURIComponent(teacherId)}`),
    staleTime: 15_000,
    retry: 1,
  });

  const t = data?.teacher ?? null;
  const light = theme === "light";

  const [mode, setMode] = useState<"view" | "edit">("view");
  const [draft, setDraft] = useState<EditDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [discard, setDiscard] = useState<null | "edit" | "close">(null);
  const [codeShown, setCodeShown] = useState(false);
  /* undefined = follow the server; string = rotated/issued; null = revoked */
  const [codeOverride, setCodeOverride] = useState<string | null | undefined>(undefined);
  const [codeStep, setCodeStep] = useState<null | "rotate" | "revoke">(null);
  const [codeBusy, setCodeBusy] = useState(false);

  const shownCode = codeOverride !== undefined ? codeOverride : t?.accessCode ?? null;

  const initialDraft = useMemo<EditDraft | null>(() => {
    if (!t || !data) return null;
    return {
      fullName: t.fullName,
      title: TITLES.includes(t.title) ? t.title : "Mr.",
      education: t.education ?? "",
      address: t.address ?? "",
      subjectTaught: t.subjectTaught,
      homeroom: data.homeroom?.sectionId ?? "",
      canPostNews: t.canPostNews,
      canPostGallery: t.canPostGallery,
      emails: seedList([t.accountEmail ?? t.email ?? "", ...t.emails]),
      phones: seedList([t.phone ?? "", ...t.phones]),
      custom: "",
    };
  }, [t, data]);

  const dirty =
    !!draft &&
    !!initialDraft &&
    JSON.stringify({ ...draft, custom: undefined }) !== JSON.stringify({ ...initialDraft, custom: undefined });
  const emailBad = !!draft && draft.emails.some((v) => v.trim() && !EMAIL_RE.test(v.trim()));
  const canSave = !!draft && draft.fullName.trim().length >= 3 && draft.subjectTaught.trim().length >= 2 && !emailBad && !busy;

  const up = (patch: Partial<EditDraft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["d8", "/api/dm/teachers"] });
  };

  const startEdit = () => {
    if (!initialDraft) return;
    setDraft(initialDraft);
    setMode("edit");
    setDiscard(null);
    setErr(null);
  };
  const exitEdit = () => {
    setMode("view");
    setDraft(null);
    setDiscard(null);
    setErr(null);
  };
  const cancelEdit = () => {
    if (dirty) setDiscard("edit");
    else exitEdit();
  };
  const requestClose = () => {
    if (mode === "edit" && dirty) setDiscard("close");
    else onClose();
  };
  const runDiscard = () => {
    if (discard === "close") onClose();
    else exitEdit();
  };

  const save = async () => {
    if (!draft || !t || !canSave) return;
    setBusy(true);
    setErr(null);
    try {
      await api(`/api/dm/teachers/${encodeURIComponent(t.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          fullName: draft.fullName.trim().replace(/\s+/g, " "),
          title: draft.title,
          subjectTaught: draft.subjectTaught.trim(),
          education: draft.education.trim() || null,
          address: draft.address.trim() || null,
          email: draft.emails[0]?.trim() || null,
          emails: draft.emails.slice(1).map((v) => v.trim()).filter(Boolean),
          phone: draft.phones[0]?.trim() || null,
          phones: draft.phones.slice(1).map((v) => v.trim()).filter(Boolean),
          canPostNews: draft.canPostNews,
          canPostGallery: draft.canPostGallery,
          homeroomSectionId: draft.homeroom || null,
        }),
      });
      toast({ title: "Changes saved", description: `${titledOf(draft.title, draft.fullName.trim())} updated.` });
      exitEdit();
      invalidate();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not save the changes";
      setErr(msg);
      toast({ title: "Not saved", description: msg, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  /* the access-code lifecycle: rotate issues a brand-new code,
     revoke clears it — the displayed value follows codeOverride
     until the dossier refetch resyncs it */
  const codeAction = async (action: "rotate" | "revoke") => {
    if (!t?.userId) return;
    setCodeBusy(true);
    try {
      const r = await api<{ done: boolean; code?: string | null }>("/api/admin/codes", {
        method: "PATCH",
        body: JSON.stringify({ userId: t.userId, action }),
      });
      if (action === "revoke") {
        setCodeOverride(null);
        toast({ title: "Access code revoked", description: `${t.fullName} needs a new code to sign in.` });
      } else {
        setCodeOverride(r.code ?? null);
        setCodeShown(true);
        toast({ title: "New access code issued", description: r.code ?? "Code rotated" });
      }
      setCodeStep(null);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Code action failed";
      toast({ title: "Code not updated", description: msg, variant: "destructive" });
    } finally {
      setCodeBusy(false);
    }
  };

  /* ----- view-mode data (t and data guaranteed below) ----- */
  let view: ReactNode = null;
  if (data && t) {
    const emails = [...new Set([t.accountEmail ?? "", t.email ?? "", ...t.emails].map((v) => v.trim()).filter(Boolean))];
    const phones = [...new Set([t.phone ?? "", ...t.phones].map((v) => v.trim()).filter(Boolean))];
    const primary = data.allSubjects.find((s) => s.name.trim().toLowerCase() === t.subjectTaught.trim().toLowerCase()) ?? null;
    const seen = new Set([t.subjectTaught.trim().toLowerCase()]);
    const extra: { id: string; name: string; color: string }[] = [];
    for (const p of data.portfolio) {
      const k = p.subject.name.trim().toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        extra.push({ id: p.subject.id, name: p.subject.name, color: p.subject.color });
      }
    }

    view = (
      <div className="space-y-3">
        {/* contact emails */}
        <div className="d8-sec">
          <p className="d8-label mb-2 flex items-center gap-1.5 opacity-60"><Mail size={12} strokeWidth={2.3} /> Contact emails</p>
          {emails.length === 0 ? (
            <p className="px-0.5 text-[0.8rem] font-semibold opacity-45">Not provided</p>
          ) : (
            emails.map((em) => (
              <div key={em} className="flex items-center gap-2.5 py-1.5">
                <Gel size={26} color="#7C3AED" color2="#4C1D95" glow="rgba(124,58,237,.4)">
                  <Mail size={12} strokeWidth={2.3} />
                </Gel>
                <span className="min-w-0 flex-1 break-all text-[0.84rem] font-bold leading-snug" title={em}>{em}</span>
                {em === t.email && (
                  <span
                    className="shrink-0 rounded-full px-2 py-[2px] text-[0.58rem] font-extrabold"
                    style={{ background: "linear-gradient(168deg,#7C3AED,#5B21B6)", color: "#fff", boxShadow: "0 3px 8px -3px rgba(124,58,237,.6)" }}
                  >
                    PRIMARY
                  </span>
                )}
                <CopyBtn text={em} label="Email" />
              </div>
            ))
          )}
        </div>

        {/* phone numbers */}
        <div className="d8-sec">
          <p className="d8-label mb-2 flex items-center gap-1.5 opacity-60"><Phone size={12} strokeWidth={2.3} /> Phone numbers</p>
          {phones.length === 0 ? (
            <p className="px-0.5 text-[0.8rem] font-semibold opacity-45">Not provided</p>
          ) : (
            phones.map((ph) => (
              <div key={ph} className="flex items-center gap-2.5 py-1.5">
                <Gel size={26} color="#0D9488" color2="#065F46" glow="rgba(13,148,136,.4)">
                  <Phone size={12} strokeWidth={2.3} />
                </Gel>
                <span className="d8-data min-w-0 flex-1 text-[0.84rem] font-bold" title={ph}>{ph}</span>
                <CopyBtn text={ph} label="Phone number" />
              </div>
            ))
          )}
        </div>

        {/* background */}
        <div className="d8-sec">
          <p className="d8-label mb-1 flex items-center gap-1.5 opacity-60"><MapPin size={12} strokeWidth={2.3} /> Background</p>
          <ValueRow label="Education" value={t.education ?? ""} />
          <ValueRow label="Location" value={t.address ?? ""} />
          <ValueRow label="Joined" value={fmtDate(t.createdAt)} />
        </div>

        {/* subjects taught */}
        <div className="d8-sec">
          <p className="d8-label mb-2 flex items-center gap-1.5 opacity-60"><BookOpen size={12} strokeWidth={2.3} /> Subjects taught</p>
          <div className="flex flex-wrap gap-1.5">
            <SubjectTag name={t.subjectTaught?.trim() || "—"} color={primary?.color} primary />
            {extra.map((s) => (
              <SubjectTag key={s.id} name={s.name} color={s.color} />
            ))}
          </div>
        </div>

        {/* classes taught */}
        <div className="d8-sec">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="d8-label flex items-center gap-1.5 opacity-60"><DoorOpen size={12} strokeWidth={2.3} /> Classes taught</p>
            {data.portfolio.length > 0 && (
              <span className="d8-data text-[0.68rem] font-bold opacity-55">{data.portfolio.length} this year</span>
            )}
          </div>
          {data.portfolio.length === 0 ? (
            <p className="px-0.5 text-[0.8rem] font-semibold opacity-45">No classes assigned this year</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {data.portfolio.map((p) => (
                <span
                  key={p.assignmentId}
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-[4px] text-[0.68rem] font-bold"
                  style={{
                    color: `color-mix(in srgb, ${p.subject.color} 68%, var(--ink))`,
                    background: `color-mix(in srgb, ${p.subject.color} 13%, transparent)`,
                    border: `1px solid color-mix(in srgb, ${p.subject.color} 30%, transparent)`,
                  }}
                >
                  <span className="d8-data">{p.subject.code}</span> · {shortLabel(p.section.label)}
                </span>
              ))}
            </div>
          )}
          {data.career.length > 1 && (
            <div className="mt-2 flex flex-wrap gap-1.5 border-t pt-2" style={{ borderColor: "var(--sec-edge)" }}>
              {data.career.map((c) => (
                <span
                  key={c.yearId}
                  className="d8-data rounded-full px-2 py-[3px] text-[0.62rem] font-bold opacity-70"
                  style={{ background: "rgba(127,127,150,.12)" }}
                  title={`${c.subjects.length} subject(s)`}
                >
                  {c.yearId} · {c.assignments}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* homeroom class */}
        <div className="d8-sec">
          <p className="d8-label mb-2 flex items-center gap-1.5 opacity-60"><DoorOpen size={12} strokeWidth={2.3} /> Homeroom class</p>
          {data.homeroom ? (
            <>
              <ValueRow label="Section" value={data.homeroom.label} />
              <ValueRow label="Students" value={data.homeroom.students.length} />
              <ValueRow label="Average" value={data.homeroom.avg == null ? "—" : `${Math.round(data.homeroom.avg)}%`} />
              <div className="mt-1.5 flex gap-1.5">
                {[
                  { l: "Late", v: data.homeroom.lateTotal },
                  { l: "Absent", v: data.homeroom.absentTotal },
                  { l: "Notes", v: data.homeroom.conductTotal },
                ].map((s) => (
                  <span key={s.l} className="flex-1 rounded-[12px] px-2 py-1.5 text-center" style={{ background: "rgba(127,127,150,.1)" }}>
                    <span className="d8-data block text-[0.85rem]">{s.v}</span>
                    <span className="d8-label" style={{ fontSize: "0.54rem" }}>{s.l}</span>
                  </span>
                ))}
              </div>
            </>
          ) : (
            <p className="px-0.5 text-[0.8rem] font-semibold opacity-45">Not assigned</p>
          )}
        </div>

        {/* the access code vault */}
        <div className="d8-sec">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="d8-label flex items-center gap-1.5 opacity-60"><KeyRound size={12} strokeWidth={2.3} /> Teacher access code</p>
            {shownCode && <CopyBtn text={shownCode} label="Access code" />}
          </div>
          <div
            className="flex items-center gap-2 rounded-[14px] px-3.5 py-3"
            style={{
              border: `1px solid ${light ? "rgba(24,20,31,.1)" : "rgba(255,255,255,.1)"}`,
              background: light ? "#ffffff" : "rgba(0,0,0,.32)",
              boxShadow: light ? "inset 0 2px 5px rgba(24,20,31,.04)" : "inset 0 2px 6px rgba(0,0,0,.4)",
            }}
          >
            <button
              type="button"
              onClick={() => setCodeShown((s) => !s)}
              aria-label={codeShown ? "Hide the code" : "Reveal the code"}
              className="shrink-0 rounded-full p-1.5 transition hover:bg-white/10 active:scale-90"
            >
              {codeShown ? <EyeOff size={15} strokeWidth={2.3} /> : <Eye size={15} strokeWidth={2.3} />}
            </button>
            <span className="d8-data min-w-0 flex-1 truncate text-[0.92rem]" style={{ letterSpacing: "0.14em" }}>
              {shownCode ? (codeShown ? shownCode : "••••••••") : "No code issued"}
            </span>
            {shownCode ? (
              codeStep !== "rotate" && (
                <KeyBtn style={MINI_KEY_SM} disabled={codeBusy} onClick={() => setCodeStep("rotate")}>
                  Regenerate
                </KeyBtn>
              )
            ) : (
              <KeyBtn
                acc
                disabled={codeBusy}
                onClick={() => void codeAction("rotate")}
                style={{ ...MINI_KEY_SM, "--ka": "#7c3aed", "--kglow": "rgba(124,58,237,.55)" } as CSSProperties}
              >
                {codeBusy ? <Spin size={11} /> : null} Issue code
              </KeyBtn>
            )}
          </div>

          {codeStep === "rotate" && (
            <div className="mt-2 rounded-[14px] p-3" style={{ border: "1px solid rgba(245,158,11,.4)", background: "rgba(245,158,11,.08)" }}>
              <p className="text-[0.78rem] font-bold leading-snug" style={{ color: light ? "#92400E" : "#FBBF24" }}>
                Regenerate the access code? The previous code will be immediately revoked — the teacher must use the new one.
              </p>
              <div className="mt-2 flex justify-end gap-2">
                <KeyBtn style={MINI_KEY} disabled={codeBusy} onClick={() => setCodeStep(null)}>Cancel</KeyBtn>
                <KeyBtn
                  acc
                  style={{ ...MINI_KEY, "--ka": "#d97706", "--kglow": "rgba(217,119,6,.55)" } as CSSProperties}
                  disabled={codeBusy}
                  onClick={() => void codeAction("rotate")}
                >
                  {codeBusy ? <Spin size={11} /> : <KeyRound size={12} strokeWidth={2.4} />} Yes, regenerate
                </KeyBtn>
              </div>
            </div>
          )}
          {codeStep === "revoke" && (
            <div className="mt-2 rounded-[14px] p-3" style={{ border: "1px solid rgba(244,63,94,.4)", background: "rgba(244,63,94,.07)" }}>
              <p className="text-[0.78rem] font-bold leading-snug" style={{ color: light ? "#9f1239" : "#FDA4AF" }}>
                Revoke this code? The teacher cannot sign in with a code until a new one is issued.
              </p>
              <div className="mt-2 flex justify-end gap-2">
                <KeyBtn style={MINI_KEY} disabled={codeBusy} onClick={() => setCodeStep(null)}>Cancel</KeyBtn>
                <KeyBtn
                  style={{ ...MINI_KEY, background: "linear-gradient(168deg,#E11D48,#9F1239)", color: "#fff", borderColor: "rgba(255,255,255,.2)" } as CSSProperties}
                  disabled={codeBusy}
                  onClick={() => void codeAction("revoke")}
                >
                  {codeBusy ? <Spin size={11} /> : null} Revoke now
                </KeyBtn>
              </div>
            </div>
          )}
          {shownCode && codeStep === null && (
            <button
              type="button"
              className="mt-1.5 px-0.5 text-[0.72rem] font-bold"
              style={{ color: light ? "#be123c" : "#fb7185" }}
              onClick={() => setCodeStep("revoke")}
            >
              Revoke access…
            </button>
          )}
          <p className="mt-1.5 px-0.5 text-[0.68rem] font-medium opacity-50">Teachers sign in with this code at the kiosk.</p>
        </div>
      </div>
    );
  }

  /* ----- edit form ----- */
  let editForm: ReactNode = null;
  if (data && t && draft) {
    const seen = new Set([draft.subjectTaught.trim().toLowerCase()]);
    const extra: { id: string; name: string; color: string }[] = [];
    for (const p of data.portfolio) {
      const k = p.subject.name.trim().toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        extra.push({ id: p.subject.id, name: p.subject.name, color: p.subject.color });
      }
    }
    editForm = (
      <div className="space-y-3.5">
        <div className="d8-sec space-y-3">
          <FieldRow label="Full name">
            <input className="d8-input" value={draft.fullName} onChange={(e) => up({ fullName: e.target.value })} />
          </FieldRow>
          <div>
            <p className="d8-label mb-1.5 opacity-60">Title</p>
            <div className="d8-seg" role="group" aria-label="Courtesy title">
              {TITLES.map((v) => (
                <button
                  key={v}
                  type="button"
                  className="d8-seg-item"
                  data-on={draft.title === v}
                  aria-pressed={draft.title === v}
                  onClick={() => up({ title: v })}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="d8-sec space-y-3">
          <div>
            <p className="d8-label mb-2 opacity-60">Primary subject</p>
            <div className="flex flex-wrap gap-1.5">
              {data.allSubjects.map((s) => {
                const on = draft.subjectTaught === s.name;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => up({ subjectTaught: s.name })}
                    aria-pressed={on}
                    className="rounded-full px-3 py-1.5 text-[0.72rem] font-bold transition active:scale-95"
                    style={on
                      ? {
                          color: "#fff",
                          background: `linear-gradient(168deg, ${s.color}, color-mix(in srgb, ${s.color} 72%, #000))`,
                          border: `1px solid color-mix(in srgb, ${s.color} 60%, white)`,
                          boxShadow: `0 6px 14px -6px ${s.color}, inset 0 1px 0 rgba(255,255,255,.25)`,
                        }
                      : {
                          color: "var(--ink2)",
                          border: "1px solid rgba(127,127,150,.32)",
                          background: "rgba(127,127,150,.09)",
                        }}
                  >
                    {s.name}
                  </button>
                );
              })}
              {draft.subjectTaught && !data.allSubjects.some((s) => s.name === draft.subjectTaught) && (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.72rem] font-bold"
                  style={{
                    color: "var(--ink2)",
                    border: "1px dashed rgba(167,139,250,.5)",
                    background: "rgba(124,58,237,.14)",
                  }}
                >
                  {draft.subjectTaught} · custom
                </span>
              )}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                className="d8-input"
                placeholder="Add a custom subject name…"
                aria-label="Custom subject name"
                value={draft.custom}
                onChange={(e) => up({ custom: e.target.value })}
              />
              <KeyBtn
                className="shrink-0"
                onClick={() => {
                  const v = draft.custom.trim().replace(/\s+/g, " ");
                  if (v) up({ subjectTaught: v, custom: "" });
                }}
              >
                Add
              </KeyBtn>
            </div>
            {extra.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 pt-1">
                <span className="d8-label opacity-50">Also teaches</span>
                {extra.map((s) => (
                  <SubjectTag key={s.id} name={s.name} color={s.color} />
                ))}
                <span className="text-[0.64rem] font-semibold opacity-45">— managed via the timetable</span>
              </div>
            )}
          </div>
          <FieldRow label="Homeroom class">
            <select className="d8-input" value={draft.homeroom} onChange={(e) => up({ homeroom: e.target.value })} aria-label="Homeroom class">
              <option value="">None</option>
              {data.allSections.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </FieldRow>
        </div>

        <div className="d8-sec space-y-3">
          <RepeatRows
            label="Contact emails"
            icon={Mail}
            kind="email"
            values={draft.emails}
            onChange={(emails) => up({ emails })}
            placeholder="email@example.com"
            invalid={(v) => !!v.trim() && !EMAIL_RE.test(v.trim())}
            theme={theme}
          />
          <RepeatRows
            label="Phone numbers"
            icon={Phone}
            kind="phone"
            values={draft.phones}
            onChange={(phones) => up({ phones })}
            placeholder="+251 …"
            theme={theme}
          />
        </div>

        <div className="d8-sec space-y-3">
          <FieldRow label="Education">
            <input className="d8-input" placeholder="e.g. BSc Physics" value={draft.education} onChange={(e) => up({ education: e.target.value })} />
          </FieldRow>
          <FieldRow label="Location">
            <input className="d8-input" placeholder="Address" value={draft.address} onChange={(e) => up({ address: e.target.value })} />
          </FieldRow>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <PermRow icon={Newspaper} label="Post news" on={draft.canPostNews} toggle={() => up({ canPostNews: !draft.canPostNews })} />
          <PermRow icon={Images} label="Post gallery" on={draft.canPostGallery} toggle={() => up({ canPostGallery: !draft.canPostGallery })} />
        </div>

        {err && <p className="text-[0.8rem] font-bold" style={{ color: light ? "#be123c" : "#fb7185" }}>{err}</p>}
      </div>
    );
  }

  const bodyContent = isLoading ? (
    <div className="space-y-3">
      <Skel style={{ height: 64 }} />
      <Skel style={{ height: 96 }} />
      <Skel style={{ height: 130 }} />
    </div>
  ) : !data || !t ? (
    <div>
      <EmptyState icon={UserPlus} text="Couldn't load this profile" hint="The teacher may have been removed." />
      <div className="flex justify-center pb-2">
        <KeyBtn onClick={() => void refetch()}>Retry</KeyBtn>
      </div>
    </div>
  ) : mode === "edit" && draft ? (
    editForm
  ) : (
    view
  );

  const name = t ? titledOf(t.title, t.fullName) : "Teacher";

  return (
    <D8Popup
      open
      onClose={requestClose}
      dirty={mode === "edit" && dirty}
      title={
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate">{name}</span>
          <button
            type="button"
            onClick={mode === "edit" ? cancelEdit : startEdit}
            className="shrink-0 rounded-full p-1.5 transition hover:bg-white/10 active:scale-90"
            aria-label={mode === "edit" ? "Stop editing" : "Edit this teacher"}
            title={mode === "edit" ? "Stop editing" : "Edit"}
          >
            {mode === "edit" ? <X size={14} strokeWidth={2.6} /> : <Pencil size={13} strokeWidth={2.4} />}
          </button>
        </span>
      }
      subtitle={t ? `${t.subjectTaught?.trim() || "Faculty"}${data?.homeroom ? ` · HR ${shortLabel(data.homeroom.label)}` : ""}` : undefined}
      medallion={
        t ? (
          <Avatar name={t.fullName} color={t.avatarColor} size={42} />
        ) : (
          <Gel size={42} color="#7C3AED" color2="#4C1D95" glow="rgba(124,58,237,.5)">
            <GraduationCap size={19} strokeWidth={2.2} />
          </Gel>
        )
      }
      maxW={640}
      minH={52}
      accent="#C9A96E"
      footer={
        mode === "edit" ? (
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <span className="text-[0.7rem] font-bold opacity-60">{busy ? "Saving…" : dirty ? "Unsaved changes" : "Editing"}</span>
            <span className="flex items-center gap-2">
              <KeyBtn onClick={cancelEdit} disabled={busy}>Cancel</KeyBtn>
              <KeyBtn
                acc
                disabled={!canSave}
                onClick={() => void save()}
                style={{ "--ka": "#7c3aed", "--kglow": "rgba(124,58,237,.55)" } as CSSProperties}
              >
                {busy ? <><Spin size={13} /> Saving…</> : <><Save size={14} strokeWidth={2.4} /> Save Changes</>}
              </KeyBtn>
            </span>
          </div>
        ) : undefined
      }
    >
      <div className="d8-tpop" data-t={theme}>
        {discard && (
          <div
            className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[14px] p-3"
            style={{ border: "1px solid rgba(244,63,94,.35)", background: "rgba(244,63,94,.07)" }}
          >
            <span className="text-[0.8rem] font-bold" style={{ color: light ? "#9f1239" : "#fda4af" }}>Discard unsaved changes?</span>
            <span className="flex gap-2">
              <KeyBtn style={MINI_KEY} onClick={() => setDiscard(null)}>Keep editing</KeyBtn>
              <KeyBtn
                style={{ ...MINI_KEY, background: "linear-gradient(168deg,#E11D48,#9F1239)", color: "#fff", borderColor: "rgba(255,255,255,.2)" } as CSSProperties}
                onClick={runDiscard}
              >
                Discard
              </KeyBtn>
            </span>
          </div>
        )}
        {bodyContent}
      </div>
    </D8Popup>
  );
}

/* ============================================================
   THE TEACHERS SCREEN — two levels, one scroll container each
   ============================================================ */
export function D8Teachers({ onBack, unreadNotifications }: { onBack: () => void; unreadNotifications: number }) {
  const { theme, toggle } = useScreenTheme("teachers", "dark");
  const qc = useQueryClient();
  const [level, setLevel] = useState<"subjects" | "list">("subjects");
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const dq = useDebounced(q, 200);
  const [pop, setPop] = useState<null | "subject" | "teacher">(null);
  const [profileId, setProfileId] = useState<string | null>(null);

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["d8", "/api/dm/teachers"],
    queryFn: () => api<TeachersPayload>("/api/dm/teachers"),
    staleTime: 30_000,
    retry: 1,
  });

  const light = theme === "light";
  const subject = data?.subjects.find((s) => s.id === subjectId) ?? null;
  const total = data?.teachers.length ?? 0;

  const subjects = useMemo(
    () => [...(data?.subjects ?? [])].sort((a, b) => b.teachers - a.teachers || a.name.localeCompare(b.name)),
    [data],
  );

  const rows = useMemo(() => {
    let r = data?.teachers ?? [];
    if (subject) {
      r = r.filter(
        (t) => t.subjects.some((s) => s.id === subject.id) || t.subjectTaught.trim().toLowerCase() === subject.name.trim().toLowerCase(),
      );
    }
    const needle = dq.trim().toLowerCase();
    if (needle) {
      r = r.filter(
        (t) =>
          t.fullName.toLowerCase().includes(needle) ||
          t.subjectTaught.toLowerCase().includes(needle) ||
          t.title.toLowerCase().includes(needle) ||
          t.subjects.some((s) => s.name.toLowerCase().includes(needle)),
      );
    }
    return r;
  }, [data, subject, dq]);

  /* every write under the teachers graph lands here — the
     prefix also refreshes any open dossier */
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["d8", "/api/dm/teachers"] });
  };

  const openSubject = (id: string | null) => {
    setSubjectId(id);
    setQ("");
    setLevel("list");
  };
  const backToSubjects = () => {
    setQ("");
    setLevel("subjects");
  };

  const ActiveIcon = subject ? SICON[siconKey(subject.icon)] : Users;

  return (
    <>
      {level === "subjects" ? (
        /* ============ LEVEL 1 — THE SUBJECT STACK ============ */
        <div className="d8-teachers d8-scroll absolute inset-0 pb-[calc(112px+env(safe-area-inset-bottom))]" data-t={theme}>
          <D8Header
            title="Teachers"
            subtitle="Faculty by subject"
            theme={theme}
            onToggleTheme={toggle}
            unreadNotifications={unreadNotifications}
            back={{ onClick: onBack, label: "Back to the School hub" }}
          />
          <div className="relative z-[1] px-4 pb-6 pt-3">
            <ActiveCrumb theme={theme} />

            <div className="d8-stag relative mt-4 flex flex-col" style={{ gap: 20 }}>
              {isLoading &&
                [0, 1, 2, 3, 4].map((i) => <Skel key={i} style={{ minHeight: i === 0 ? 96 : 90, borderRadius: 38 }} />)}

              {!isLoading && data && (
                <>
                  <SubjectCard all name="All Faculty" color="#F5B942" count={total} theme={theme} seed={3} onOpen={() => openSubject(null)} />
                  {subjects.map((s, i) => (
                    <SubjectCard
                      key={s.id}
                      name={s.name}
                      color={s.color}
                      icon={s.icon}
                      count={s.teachers}
                      theme={theme}
                      seed={hashOf(s.id) + i}
                      onOpen={() => openSubject(s.id)}
                    />
                  ))}
                  <button
                    type="button"
                    className="d8-add-subject"
                    onClick={() => setPop("subject")}
                    aria-label="Add a subject"
                  >
                    <Gel size={44} color="#8B5CF6" color2="#F59E0B" glow="rgba(124,58,237,.45)">
                      <Plus size={19} strokeWidth={2.6} />
                    </Gel>
                    <span className="min-w-0 flex-1 text-left">
                      <span className="d8-display block text-[1.02rem]">Add Subject</span>
                      <span className="block text-[0.72rem] font-semibold opacity-55">Create a custom department</span>
                    </span>
                    <span
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full"
                      aria-hidden
                      style={{
                        border: "1.5px solid rgba(167,139,250,.4)",
                        background: "rgba(167,139,250,.12)",
                        color: light ? "#6D28D9" : "#ddd6fe",
                      }}
                    >
                      <ChevronRight size={15} strokeWidth={2.5} />
                    </span>
                  </button>
                </>
              )}

              {!isLoading && !data && (
                <div className="py-6">
                  <EmptyState icon={BookOpen} text="Couldn't load the faculty" hint="Check the connection and try again." />
                  <div className="flex justify-center">
                    <KeyBtn onClick={() => void refetch()}>Retry</KeyBtn>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* ============ LEVEL 2 — THE TEACHER LIST ============ */
        <div className="d8-tlist d8-scroll absolute inset-0 pb-[calc(112px+env(safe-area-inset-bottom))]" data-t={theme}>
          <D8Header
            title={subject ? `${subject.name} Teachers` : "All Faculty"}
            subtitle={`${subject ? subject.teachers : total} teacher${(subject ? subject.teachers : total) === 1 ? "" : "s"}`}
            titleSize="1.3rem"
            theme={theme}
            onToggleTheme={toggle}
            unreadNotifications={unreadNotifications}
            back={{ onClick: backToSubjects, label: "Back to subjects" }}
          />
          <div className="relative z-[1] px-4 pb-6 pt-3">
            {/* breadcrumb pill row */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={backToSubjects}
                aria-label="Back to the subject stack"
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.72rem] font-extrabold transition active:scale-95"
                style={light
                  ? { background: "rgba(255,255,255,.72)", border: "1px solid rgba(22,21,39,.1)", color: "#4b4660" }
                  : { background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.12)", color: "#cbd5e1" }}
              >
                <GraduationCap size={11} strokeWidth={2.5} /> Teachers
                <ChevronRight size={12} strokeWidth={2.5} className="opacity-50" aria-hidden />
              </button>
              <span
                className="inline-flex max-w-[180px] items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[0.72rem] font-extrabold"
                style={{
                  background: "linear-gradient(168deg,#4C1D95,#6D28D9)",
                  border: "1.5px solid rgba(196,181,253,.45)",
                  color: "#fff",
                  boxShadow: "0 0 18px rgba(124,58,237,.45), inset 0 1px 0 rgba(255,255,255,.22)",
                }}
              >
                <ActiveIcon size={11} strokeWidth={2.5} />
                <span className="truncate">{subject?.name ?? "All Faculty"}</span>
              </span>
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[0.72rem] font-extrabold"
                style={light
                  ? { background: "rgba(255,255,255,.7)", border: "1px solid rgba(22,21,39,.1)", color: "#4b4660" }
                  : { background: "rgba(10,8,18,.55)", border: "1px solid rgba(255,255,255,.12)", color: "#cbd5e1" }}
              >
                <Users size={11} strokeWidth={2.4} />
                <span className="d8-data">{rows.length}</span>
              </span>
            </div>

            <div className="mt-3">
              <SearchPill value={q} onChange={setQ} theme={theme} />
            </div>

            <div className="d8-stag mt-3.5 flex flex-col" style={{ gap: 13 }}>
              {isLoading && [0, 1, 2, 3].map((i) => <Skel key={i} style={{ minHeight: 84, borderRadius: 22 }} />)}

              {!isLoading && rows.length === 0 && (
                <EmptyState
                  icon={Users}
                  text={dq.trim() ? "No teachers match" : "No teachers here yet"}
                  hint={dq.trim() ? "Try a different search." : "Add the first faculty member below."}
                />
              )}

              {rows.map((t) => (
                <TeacherCard key={t.id} t={t} theme={theme} onOpen={() => setProfileId(t.id)} />
              ))}

              {!isLoading && (
                <button
                  type="button"
                  className="d8-add-teacher"
                  onClick={() => setPop("teacher")}
                  aria-label="Add a teacher"
                >
                  <Gel size={44} color="#D97706" color2="#B45309" glow="rgba(217,119,6,.42)">
                    <UserPlus size={19} strokeWidth={2.3} />
                  </Gel>
                  <span className="min-w-0 flex-1 text-left">
                    <span className="d8-display block text-[0.98rem]">Add Teacher</span>
                    <span
                      className="mt-1 inline-flex rounded-full px-2.5 py-[3px] text-[0.66rem] font-bold"
                      style={light
                        ? { background: "rgba(217,119,6,.12)", border: "1px solid rgba(217,119,6,.3)", color: "#92400E" }
                        : { background: "rgba(217,119,6,.16)", border: "1px solid rgba(245,158,11,.3)", color: "#fcd34d" }}
                    >
                      Add new faculty
                    </span>
                  </span>
                  <span
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-full"
                    aria-hidden
                    style={{
                      border: "1.5px solid rgba(217,119,6,.45)",
                      background: "rgba(217,119,6,.14)",
                      color: light ? "#B45309" : "#fcd34d",
                    }}
                  >
                    <Plus size={16} strokeWidth={2.6} />
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* the modals (portaled to <body> by D8Popup) */}
      {pop === "subject" && (
        <AddSubjectModal
          theme={theme}
          onClose={() => setPop(null)}
          onCreated={() => {
            refresh();
            setPop(null);
          }}
        />
      )}
      {pop === "teacher" && (
        <AddTeacherModal
          theme={theme}
          subjects={data?.subjects ?? []}
          defaultSubject={subject?.name ?? null}
          onClose={() => setPop(null)}
          onCreated={refresh}
        />
      )}
      {profileId && (
        <TeacherProfileModal key={profileId} teacherId={profileId} theme={theme} onClose={() => setProfileId(null)} />
      )}
    </>
  );
}
