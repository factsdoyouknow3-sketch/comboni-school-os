"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { KeyRound, Landmark, LogOut, Moon, Sun } from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import { CrestMark } from "@/components/school/atoms";
import { api } from "@/lib/store";
import { LedgerStrip, d8Toast, stripTitle } from "./kit";
import { useD8Home, type D8Home } from "./ui";

/* ============================================================
   D8 PROFILE — the Director ID Card + Settings: global theme
   polarity, per-screen theme overrides, the code sign-in tester
   (proves rotated codes authenticate as the exact student or
   teacher), school identity and sign out.
   ============================================================ */

const SCREEN_KEYS = [
  { key: "dm8-home", label: "Home" },
  { key: "dm8-students", label: "Students" },
  { key: "dm8-teachers", label: "Teachers" },
  { key: "dm8-analysis", label: "Analysis" },
  { key: "dm8-chat", label: "Chat" },
  { key: "dm8-timetable", label: "Timetable" },
  { key: "dm8-rankings", label: "Rankings" },
];

type ScreenThemes = { enabled: boolean; map: Record<string, "dark" | "light"> };

function readScreenThemes(): ScreenThemes {
  try {
    const raw = localStorage.getItem("dm8-screen-themes");
    if (raw) {
      const parsed = JSON.parse(raw) as ScreenThemes;
      return { enabled: !!parsed.enabled, map: parsed.map ?? {} };
    }
  } catch { /* fresh */ }
  return { enabled: false, map: {} };
}

export function D8Profile({ user, logout, yearLabel, home }: { user: SessionUser; logout: () => void; yearLabel?: string; home?: D8Home | undefined }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [prefs, setPrefs] = useState<ScreenThemes>(() => readScreenThemes());
  const [tester, setTester] = useState({ role: "STUDENT" as "STUDENT" | "TEACHER", name: "", code: "" });
  const [testing, setTesting] = useState(false);

  const savePrefs = (next: ScreenThemes) => {
    setPrefs(next);
    try { localStorage.setItem("dm8-screen-themes", JSON.stringify(next)); } catch { /* private */ }
  };

  const runTester = async () => {
    if (!tester.name.trim() || !tester.code.trim()) {
      d8Toast("Fill both fields", "Full name + the rotated code", "warn");
      return;
    }
    setTesting(true);
    try {
      const res = await api<{ user: { displayName: string }; profileId: string | null }>("/api/auth/code-login", {
        method: "POST",
        body: JSON.stringify({ role: tester.role, identifierName: tester.name.trim(), accessCode: tester.code.trim(), dryRun: true }),
      });
      d8Toast("Code verified", `Signs in as ${res.user.displayName}${res.profileId ? ` · ${res.profileId}` : ""}`);
    } catch (e) {
      d8Toast("Code rejected", e instanceof Error ? e.message : "Check name and code", "risk");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="d8-stagger flex flex-col gap-3.5">
      {/* ---------------- Director ID Card ---------------- */}
      <section className="d8-idcard d8-draft relative" aria-label="Director identity card">
        <div className="relative z-[2] flex flex-col items-center gap-2 p-5 pt-6">
          <span className="d8-cab" data-tone="gold" data-size="lg" style={{ width: 64, height: 64, borderRadius: 20 }}>
            <span className="text-[20px] font-extrabold tracking-tight">
              {stripTitle(user.displayName).split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
            </span>
          </span>
          <h2 className="d8-hero-num mt-1 text-center text-[22px]">{stripTitle(user.displayName)}</h2>
          <span className="d8-stamp" data-tone="copper" style={{ ["--d8-stamp-c" as string]: "var(--d8-accent)" }}>Director</span>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            {yearLabel && <span className="d8-well"><Landmark size={11} strokeWidth={2.3} /> {yearLabel}</span>}
            <span className="d8-well">Comboni · Hawassa</span>
          </div>
          <LedgerStrip
            className="mt-2 w-full"
            cells={[
              { k: "Students", v: home?.counts.students ?? "—" },
              { k: "Teachers", v: home?.counts.teachers ?? "—" },
              { k: "Sections", v: home?.counts.sections ?? "—" },
            ]}
          />
          <span className="absolute right-4 top-4 opacity-60" aria-hidden><CrestMark size={42} /></span>
        </div>
      </section>

      {/* ---------------- Settings ---------------- */}
      <section className="d8-card relative flex flex-col gap-3 p-4" aria-label="Settings">
        <p className="d8-eyebrow d8-eyebrow-accent">Settings</p>

        {/* global polarity */}
        <button type="button" className="d8-row" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
          {resolvedTheme === "dark" ? <Moon size={16} strokeWidth={2.2} style={{ color: "var(--d8-amber)" }} /> : <Sun size={16} strokeWidth={2.2} style={{ color: "var(--d8-amber)" }} />}
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="d8-title">Theme</span>
            <span className="d8-micro">{resolvedTheme === "dark" ? "Carbon & Copper (dark)" : "Alabaster & Foil (light)"}</span>
          </span>
          <span className="d8-tabs" style={{ width: 116 }}>
            <span className="d8-tab" data-on={resolvedTheme !== "dark" || undefined} aria-hidden>Light</span>
            <span className="d8-tab" data-on={resolvedTheme === "dark" || undefined} aria-hidden>Dark</span>
          </span>
        </button>

        {/* per-screen theme overrides */}
        <button type="button" className="d8-row" onClick={() => savePrefs({ ...prefs, enabled: !prefs.enabled })}>
          <span className="d8-sq" style={{ width: 34, height: 34, borderRadius: 10, fontSize: 12 }}>Px</span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="d8-title">Per-screen themes</span>
            <span className="d8-micro">Each console remembers its own polarity</span>
          </span>
          <span className="d8-stamp" data-tone={prefs.enabled ? "pass" : "amber"}>{prefs.enabled ? "On" : "Off"}</span>
        </button>
        {prefs.enabled && (
          <div className="d8-well flex flex-col gap-1.5 p-2.5" style={{ display: "flex", whiteSpace: "normal" }}>
            {SCREEN_KEYS.map((s) => {
              const current = prefs.map[s.key] ?? resolvedTheme ?? "dark";
              return (
                <button
                  key={s.key}
                  type="button"
                  className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left"
                  style={{ background: "var(--d8-surface)" }}
                  onClick={() => savePrefs({ ...prefs, map: { ...prefs.map, [s.key]: current === "dark" ? "light" : "dark" } })}
                >
                  <span className="d8-micro">{s.label}</span>
                  <span className="d8-eyebrow" style={{ color: current === "dark" ? "var(--d8-accent)" : "var(--d8-amber)" }}>{current === "dark" ? "Dark" : "Light"}</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* ---------------- code sign-in tester ---------------- */}
      <section className="d8-card relative flex flex-col gap-3 p-4" aria-label="Access code sign-in tester">
        <p className="d8-eyebrow d8-eyebrow-accent flex items-center gap-1.5">
          <KeyRound size={11} strokeWidth={2.4} /> Access code sign-in
        </p>
        <p className="d8-micro" style={{ fontSize: 11 }}>
          Verify any rotated code the way a student or teacher signs in — name + code, role-scoped.
        </p>
        <div className="flex gap-1.5">
          {(["STUDENT", "TEACHER"] as const).map((r) => (
            <button key={r} type="button" className="d8-pill" data-on={tester.role === r || undefined} onClick={() => setTester((t) => ({ ...t, role: r }))}>
              {r === "STUDENT" ? "Student" : "Teacher"}
            </button>
          ))}
        </div>
        <div>
          <label className="d8-field-label" htmlFor="d8-test-name">Full name</label>
          <input id="d8-test-name" className="d8-field" placeholder="e.g. Roman Worku Wolde" value={tester.name} onChange={(e) => setTester((t) => ({ ...t, name: e.target.value }))} />
        </div>
        <div>
          <label className="d8-field-label" htmlFor="d8-test-code">Access code</label>
          <input id="d8-test-code" className="d8-field" data-code="true" placeholder="CMB-XXXX" value={tester.code} onChange={(e) => setTester((t) => ({ ...t, code: e.target.value.toUpperCase() }))} />
        </div>
        <button type="button" className="d8-cta" onClick={runTester} disabled={testing}>
          {testing ? "Verifying…" : "Verify code"}
        </button>
      </section>

      {/* ---------------- school identity ---------------- */}
      <section className="d8-card relative flex flex-col gap-2.5 p-4" aria-label="School">
        <p className="d8-eyebrow d8-eyebrow-accent">School</p>
        <p className="d8-title leading-snug">Saint Daniel Comboni Catholic Secondary &amp; Preparatory School</p>
        <p className="d8-micro">Hawassa, Ethiopia · Est. 1991</p>
        <LedgerStrip
          cells={[
            { k: "Grades", v: home?.counts.grades ?? "—" },
            { k: "Subjects", v: home?.counts.subjects ?? "—" },
            { k: "Rooms", v: home?.counts.rooms ?? "—" },
          ]}
        />
      </section>

      {/* ---------------- sign out ---------------- */}
      <button
        type="button"
        className="d8-cta d8-footer-act"
        data-soft="true"
        style={{ color: "var(--d8-risk)", borderColor: "color-mix(in srgb, var(--d8-risk) 45%, transparent)" }}
        onClick={logout}
      >
        <LogOut size={15} strokeWidth={2.4} /> Sign Out
      </button>
    </div>
  );
}
