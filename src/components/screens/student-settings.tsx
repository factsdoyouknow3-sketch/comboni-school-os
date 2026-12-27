"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useReducedMotion } from "framer-motion";
import {
  Award, CalendarCheck, CalendarDays, Check, ChevronRight, Database, FileArchive,
  FileQuestion, FileText, HardDriveDownload, Hourglass, Lock, LogOut, Megaphone,
  MessageSquare, Moon, Sun, type LucideIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { CrestMark } from "@/components/school/atoms";
import {
  Scaffold, ScreenHead, Gem, Plate, Rail, Press, ChipIn,
} from "@/components/student/kit";
import { cn } from "@/lib/utils";

/* ══════════════════════════════════════════════════════════════
   STUDENT SETTINGS — THE CONTROL BENCH.
   The student's own instrument panel, sculpted like the rest of
   Student Mode: one lamp that sets the light of the whole app, a
   chime rack of notification sockets, the school-issued lock, a
   door to the front office, and the vault that hands over the
   entire source of the system. It closes with the coral key.
   ══════════════════════════════════════════════════════════════ */

/* ---------- byte size formatter ---------- */
function fmtBytes(n?: number | null) {
  if (!n && n !== 0) return "—";
  const mb = n / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

/* ---------- source package metadata ---------- */
type SourceInfo = { available: boolean; sizeBytes: number; generatedAt: string | null; downloadUrl: string };

function useSourceInfo() {
  return useQuery<SourceInfo>({
    queryKey: ["source-info"],
    queryFn: async () => {
      const r = await fetch("/api/source-info");
      if (!r.ok) throw new Error("Source info unavailable");
      return r.json();
    },
    staleTime: 60_000,
    retry: 1,
  });
}

/* ============================================================
   THE LAMP — a physical two-state switch set into the night.
   The gold keycap slides onto the active scheme; the whole
   instrument re-materialises when it lands.
   ============================================================ */
function LampPlate() {
  const { resolvedTheme, setTheme } = useTheme();
  const reduce = useReducedMotion();
  const light = resolvedTheme !== "dark";

  const schemes = [
    {
      key: "light" as const,
      icon: Sun,
      label: "Daylight",
      micro: "Paper & daylight",
      hint: "Bright, paper-warm surfaces for daytime study.",
    },
    {
      key: "dark" as const,
      icon: Moon,
      label: "Evening",
      micro: "Observatory dark",
      hint: "Evening mode is tuned first-class — the whole instrument re-materialises for night study.",
    },
  ];

  return (
    <Plate shape="s5" night className="relative overflow-hidden" style={{ padding: "18px" }}>
      {/* crest watermark embossed into the dark */}
      <CrestMark size={128} className="pointer-events-none absolute -right-6 -top-9 opacity-[0.07] contrast-[1.4] brightness-[3]" />
      <span
        aria-hidden
        className="pointer-events-none absolute -left-14 -top-16 h-48 w-48 rounded-full"
        style={{ background: "radial-gradient(circle, var(--sc-gold-2) 0%, transparent 65%)", opacity: 0.12 }}
      />

      <div className="relative">
        <div className="flex items-center justify-between gap-3">
          <p className="sc-label text-[color:var(--sc-night-soft)]">The lamp</p>
          <p className="sc-data text-[9px] font-bold tracking-[0.22em] text-[color:var(--sc-gold-2)]">
            {light ? "IVORY" : "GRAPHITE"}
          </p>
        </div>

        {/* the socket the keycap slides through */}
        <div
          className="sc-capsule relative mt-3.5 grid grid-cols-2 gap-1 p-1.5"
          style={{ background: "rgba(0,0,0,.34)", boxShadow: "inset 0 2px 6px rgba(0,0,0,.5), inset 0 0 0 1px rgba(255,255,255,.07)" }}
          role="group"
          aria-label="Colour scheme"
        >
          {/* the sliding gold keycap */}
          <span
            aria-hidden
            className="absolute bottom-1.5 top-1.5"
            style={{
              left: light ? 6 : "50%",
              width: "calc(50% - 6px)",
              borderRadius: 16,
              background: "linear-gradient(180deg, var(--sc-gold-3) 0%, var(--sc-gold-2) 42%, var(--sc-gold) 100%)",
              boxShadow: "inset 0 1px 1px rgba(255,255,255,.75), inset 0 -1px 0 rgba(106,77,18,.4), 0 3px 0 -1px var(--sc-gold-side), 0 5px 12px -3px rgba(154,115,34,.5)",
              transition: reduce ? undefined : "left 380ms cubic-bezier(0.3, 1.2, 0.35, 1)",
            }}
          />
          {schemes.map((s) => {
            const active = (s.key === "light") === light;
            const Icon = s.icon;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => setTheme(s.key)}
                aria-pressed={active}
                aria-label={`${s.label} scheme — ${s.micro}`}
                className={cn(
                  "sc-focus relative z-10 flex min-h-[56px] items-center gap-3 rounded-[15px] px-3.5 py-2 text-left",
                  active ? "text-white dark:text-[#332406]" : "text-[color:var(--sc-night-soft)]",
                )}
              >
                <Icon className="h-[22px] w-[22px] shrink-0" strokeWidth={1.9} />
                <span className="min-w-0">
                  <span className="sc-display block text-[14.5px] leading-none">{s.label}</span>
                  <span className="sc-data mt-1 block text-[8px] font-bold uppercase tracking-[0.14em] opacity-75">{s.micro}</span>
                </span>
              </button>
            );
          })}
        </div>

        <p className="mt-3.5 text-[10.5px] font-medium leading-relaxed text-[color:var(--sc-night-soft)]">
          {light ? schemes[0].hint : schemes[1].hint}
        </p>
      </div>
    </Plate>
  );
}

/* ============================================================
   SWITCH SOCKET — the recessed toggle. A small ivory knob
   rests left (off); switched on, it slides right and is
   struck in champagne gold.
   ============================================================ */
function SwitchSocket({ checked, onCheckedChange, label }: {
  checked: boolean; onCheckedChange: (v: boolean) => void; label: string;
}) {
  const reduce = useReducedMotion();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onCheckedChange(!checked)}
      className="sc-capsule sc-focus sc-press relative h-[26px] w-[46px] shrink-0"
      style={{
        background: "var(--sc-well-deep)",
        boxShadow: "inset 0 2px 4px var(--sc-lo), inset 0 0 0 1px var(--sc-lo-soft), 0 1px 0 var(--sc-hi-soft)",
      }}
    >
      <span
        aria-hidden
        className="absolute bottom-[3px] top-[3px] w-[20px] rounded-full"
        style={{
          left: checked ? 23 : 3,
          background: checked
            ? "linear-gradient(180deg, var(--sc-gold-3), var(--sc-gold))"
            : "linear-gradient(180deg, var(--sc-plate-hi), var(--sc-plate-lo))",
          boxShadow: checked
            ? "inset 0 1px 0 rgba(255,255,255,.7), 0 2px 4px -1px rgba(154,115,34,.5)"
            : "inset 0 1px 0 var(--sc-hi), inset 0 0 0 1px var(--sc-lo-soft), 0 1px 2px rgba(35,30,14,.18)",
          transition: reduce ? undefined : "left 200ms cubic-bezier(0.3, 1.2, 0.35, 1), background 200ms linear",
        }}
      />
    </button>
  );
}

/* ============================================================
   THE SCREEN
   ============================================================ */
export function StudentSettings() {
  const nav = useNav();
  const { toast } = useToast();
  const router = useRouter();
  const source = useSourceInfo();
  const [prefs, setPrefs] = useState({
    results: true, announcements: true, events: true, messages: true, attendance: true,
  });

  /* U3D — students keep school-issued credentials permanently:
     no self-serve password change, only the front office can reset. */
  async function logout() {
    await api("/api/auth/logout", { method: "POST" });
    router.refresh();
  }

  const chimes: { key: keyof typeof prefs; label: string; hint: string; icon: LucideIcon; color: string }[] = [
    { key: "results", label: "Result published", hint: "Published assessment results", icon: Award, color: "var(--sc-green)" },
    { key: "announcements", label: "Announcements", hint: "School and section notices", icon: Megaphone, color: "var(--sc-gold)" },
    { key: "events", label: "Events", hint: "Calendar updates", icon: CalendarDays, color: "var(--sc-violet)" },
    { key: "messages", label: "Messages", hint: "From teachers and classmates", icon: MessageSquare, color: "var(--sc-magenta)" },
    { key: "attendance", label: "Attendance updates", hint: "Absences and late arrivals", icon: CalendarCheck, color: "var(--sc-teal)" },
  ];

  return (
    <Scaffold accent="teal" className="pb-10">
      <ScreenHead overline="System · Preferences" title="Settings" tone="teal" />

      {/* ============ 01 · THE LAMP — appearance ============ */}
      <section aria-label="Appearance" className="sc-in sc-in-2">
        <LampPlate />
      </section>

      {/* ============ 02 · THE CHIMES — notifications ============ */}
      <Rail title="Chimes" hint="Notifications" className="mt-6" />
      <Plate shape="s1" className="sc-in sc-in-3 overflow-hidden" style={{ padding: "6px" }}>
        {chimes.map((row, i) => (
          <div key={row.key}>
            {i > 0 && <div className="sc-engrave-line" aria-hidden />}
            <div className="flex items-center gap-3.5 px-3 py-3">
              <Gem icon={row.icon} size="sm" style={{ color: row.color }} />
              <div className="min-w-0 flex-1">
                <p className="sc-display text-[14.5px] leading-none text-[color:var(--sc-ink)]">{row.label}</p>
                <p className="mt-1.5 text-[9.5px] font-semibold text-[color:var(--sc-ink-faint)]">{row.hint}</p>
              </div>
              <SwitchSocket
                checked={prefs[row.key]}
                onCheckedChange={(v) => {
                  setPrefs((p) => ({ ...p, [row.key]: v }));
                  toast({ title: `${row.label} ${v ? "enabled" : "muted"}` });
                }}
                label={`${row.label} notifications`}
              />
            </div>
          </div>
        ))}
      </Plate>

      {/* ============ 03 · THE LOCK — security ============ */}
      <Rail title="Security" hint="Access" className="mt-6" />
      <Plate shape="s3" className="sc-in sc-in-4 p-4">
        <div className="flex items-center gap-3.5">
          <Gem icon={Lock} size="sm" style={{ color: "var(--sc-night-2)" }} />
          <div className="min-w-0 flex-1">
            <p className="sc-display text-[14.5px] leading-none text-[color:var(--sc-ink)]">Your password is school-issued</p>
            <p className="mt-1.5 text-[9.5px] font-semibold leading-relaxed text-[color:var(--sc-ink-faint)]">
              The front office issues a new one if you ever forget it — nothing to manage here.
            </p>
          </div>
        </div>
        <div className="sc-engrave-line my-3.5" aria-hidden />
        <div className="flex items-center gap-3">
          <Gem icon={Hourglass} size="xs" style={{ color: "var(--sc-ink-faint)" }} />
          <p className="text-[11px] font-semibold text-[color:var(--sc-ink-soft)]">
            Sessions expire after 7 idle days
          </p>
        </div>
      </Plate>

      {/* ============ 04 · THE FRONT OFFICE — records ============ */}
      <Rail title="School office" hint="Your records" className="mt-6" />
      <Press
        onClick={() => nav.navigate("requests")}
        aria-label="Request a change — corrections, documents, explanations"
        className="sc-in sc-in-5 block w-full"
      >
        <Plate shape="flag" elev="sm" className="flex min-h-[64px] items-center gap-3.5 pr-5">
          <Gem icon={FileQuestion} size="md" style={{ color: "var(--sc-coral)" }} />
          <div className="min-w-0 flex-1">
            <p className="sc-label" style={{ color: "var(--sc-coral-ink)" }}>Request a change</p>
            <p className="sc-display mt-1 text-[14px] leading-none text-[color:var(--sc-ink)]">File a petition</p>
            <p className="mt-1.5 text-[9.5px] font-semibold text-[color:var(--sc-ink-faint)]">
              Corrections · documents · explanations
            </p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[color:var(--sc-coral)]" strokeWidth={2.4} />
        </Plate>
      </Press>

      {/* ============ 05 · THE VAULT — data & source ============ */}
      <Rail title="The vault" hint="Data & source" className="mt-6" />
      <Plate shape="s2" className="sc-in sc-in-6 p-4">
        <div className="flex items-center gap-3.5">
          <Gem icon={FileArchive} size="md" style={{ color: "var(--sc-teal)" }} />
          <div className="min-w-0 flex-1">
            <p className="sc-display text-[14.5px] leading-none text-[color:var(--sc-ink)]">App source package</p>
            <p className="mt-1.5 text-[9.5px] font-semibold text-[color:var(--sc-ink-faint)]">
              {source.isLoading
                ? "Checking bundle…"
                : source.data?.available && source.data.generatedAt
                  ? `${fmtBytes(source.data.sizeBytes)} · snapshotted ${new Date(source.data.generatedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
                  : "Bundle not built yet — run `bun run package:source`"}
            </p>
          </div>
          {source.data?.available && <ChipIn className="text-[color:var(--sc-ink-faint)]">Ready</ChipIn>}
        </div>

        <p className="mt-3.5 text-[10.5px] font-medium leading-relaxed text-[color:var(--sc-ink-soft)]">
          The complete, runnable project — application code, Prisma schema, a seeded database snapshot
          (412 students, real Grade-11 roster, demo accounts) and the real school photo library.
        </p>

        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {[
            { icon: FileText, label: "Full TypeScript source" },
            { icon: Database, label: "Prisma + SQLite snapshot" },
            { icon: Check, label: "Dual theme" },
          ].map((chip) => (
            <ChipIn key={chip.label} className="gap-1.5 text-[color:var(--sc-ink-faint)]">
              <chip.icon className="h-3 w-3" strokeWidth={2.2} style={{ color: "var(--sc-acc-ink)" }} />
              {chip.label}
            </ChipIn>
          ))}
        </div>

        <a
          href={source.data?.downloadUrl ?? "#"}
          download
          onClick={(e) => {
            if (!source.data?.available) { e.preventDefault(); return; }
            toast({ title: "Source package", description: "Downloading comboni-school-os-src.zip — SETUP.md inside has the quick-start." });
          }}
          className="sc-key sc-key-gold sc-capsule sc-focus mt-4 inline-flex w-full items-center justify-center gap-2 py-3 text-[13px] font-semibold"
          style={source.data?.available ? undefined : { pointerEvents: "none", opacity: 0.55 }}
        >
          <HardDriveDownload className="h-4 w-4" strokeWidth={2} />
          Download full source · .zip
        </a>
      </Plate>

      {/* ============ 06 · THE CORAL KEY — sign out ============ */}
      <div className="sc-in sc-in-7 mt-7">
        <button
          onClick={logout}
          aria-label="Sign out of this device"
          className="sc-focus block w-full"
          style={{ filter: "drop-shadow(0 2px 4px rgba(120,20,30,.2))" }}
        >
          <span
            className="sc-cut-tr flex min-h-[52px] items-center justify-center gap-2.5"
            style={{
              borderRadius: 18,
              color: "#fff",
              background: "linear-gradient(180deg, #ff9a94 0%, var(--sc-coral) 55%, var(--sc-coral-ink) 100%)",
              boxShadow: "inset 0 1px 1px rgba(255,255,255,.6), inset 0 -1px 0 rgba(120,20,30,.4)",
              textShadow: "0 1px 1px rgba(120,20,30,.35)",
            }}
          >
            <LogOut className="h-4 w-4" strokeWidth={2.2} />
            <span className="sc-display text-[14px]">Sign out</span>
          </span>
        </button>
      </div>

      <p className="sc-in sc-in-8 mt-6 text-center text-[9px] font-bold uppercase tracking-[0.18em] text-[color:var(--sc-ink-faint)]">
        Comboni School OS · Student console
      </p>
    </Scaffold>
  );
}
