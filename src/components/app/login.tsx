"use client";
import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowRight, CalendarClock, Crown, GraduationCap, Loader2, Moon, Sun, X, Zap,
} from "lucide-react";
import { CrestMark } from "@/components/school/atoms";
import { TimetableBrowser } from "@/components/school/timetable-browser";
import { api, setClientSessionToken } from "@/lib/store";
import type { SessionUser } from "@/lib/auth";
import "./login-entry.css";

type DemoAccount = { role: string; name: string; detail: string; email?: string; code?: string };

const FALLBACK_ACCOUNTS: DemoAccount[] = [
  { role: "Student", name: "Dagim Dawit Darimo", detail: "Grade 11A · Roll No. 07 · ST-2026-0007", email: "dagim.darimo@student.csss.edu.et" },
  { role: "Teacher", name: "Mr. Yonas Girma", detail: "Physics · Class teacher of 11A", email: "yonas.girma@csss.edu.et" },
  { role: "Director", name: "Mr. Getachew Bekele", detail: "Sees everything · Results read-only", email: "director@csss.edu.et" },
  { role: "Super Admin", name: "Sr. Lucia Disconsi", detail: "Principal · Full access", email: "sr.lucia@csss.edu.et" },
  { role: "Guardian", name: "Mrs. Ejigu Lema", detail: "Guardian · 3 children (9A, 9B, 10A)", email: "ejigu.lema@parent.csss.edu.et" },
];

/* ============================================================
   ENTRY — brushed-glass / metallic-bevel luxury portal
   All handlers, auth flow and sheets are preserved exactly;
   only the presentation layer was redesigned.
   ============================================================ */

export function LoginScreen({ onAuthenticated }: { onAuthenticated?: (user: SessionUser) => void }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1 } } }));
  return (
    <QueryClientProvider client={client}>
      <LoginScreenInner onAuthenticated={onAuthenticated} />
    </QueryClientProvider>
  );
}

/* Light / Dark switch — a small jeweled chip, both icons always in
   the DOM so there is never a hydration mismatch. */
function ThemeToggle() {
  const { setTheme, resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return (
    <button
      type="button"
      className="ce-theme"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
    >
      <Sun className="ce-theme-sun" strokeWidth={2} aria-hidden />
      <Moon className="ce-theme-moon" strokeWidth={2} aria-hidden />
    </button>
  );
}

function LoginScreenInner({ onAuthenticated }: { onAuthenticated?: (user: SessionUser) => void }) {
  const [schoolName, setSchoolName] = useState("");
  const [schoolCode, setSchoolCode] = useState("");
  const [schoolRole, setSchoolRole] = useState<"STUDENT" | "TEACHER">("STUDENT");
  const [loading, setLoading] = useState(false);
  const [quickLoading, setQuickLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<DemoAccount[]>(FALLBACK_ACCOUNTS);
  const [codeOpen, setCodeOpen] = useState(false);
  const [ttOpen, setTtOpen] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetch("/api/auth/demo-accounts")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d?.accounts?.length) setAccounts(d.accounts); })
      .catch(() => {});
  }, []);

  /* Sheets: Escape to close, focus containment, body scroll lock. */
  const sheetOpen = codeOpen || ttOpen;
  useEffect(() => {
    if (!sheetOpen) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCodeOpen(false);
        setTtOpen(false);
        return;
      }
      if (e.key !== "Tab") return;
      const wrap = document.querySelector(".ce-sheet-wrap");
      if (!wrap) return;
      const focusables = Array.from(
        wrap.querySelectorAll<HTMLElement>("button, input, [href], [tabindex]:not([tabindex=\"-1\"])")
      ).filter((el) => !el.hasAttribute("disabled"));
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!wrap.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const t = setTimeout(() => {
      const wrap = document.querySelector(".ce-sheet-wrap");
      const target = wrap?.querySelector<HTMLElement>("input") ?? wrap?.querySelector<HTMLElement>("button");
      target?.focus();
    }, 80);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      clearTimeout(t);
      prevFocus?.focus?.();
    };
  }, [sheetOpen]);

  const student = accounts.find((a) => a.role === "Student") ?? FALLBACK_ACCOUNTS[0];
  const teacher = accounts.find((a) => a.role === "Teacher") ?? FALLBACK_ACCOUNTS[1];
  const director = accounts.find((a) => a.role === "Director") ?? FALLBACK_ACCOUNTS[2];

  /* Switching the tier inside the sign-in sheet also swaps the demo
     pre-fill to that tier's account — the code is the LIVE sealed one
     served by /api/auth/demo-accounts (falls back to a static when the
     endpoint is unreachable). */
  function switchRole(role: "STUDENT" | "TEACHER") {
    if (schoolRole === role) return;
    setSchoolRole(role);
    const account = role === "STUDENT" ? student : teacher;
    setSchoolName(account.name);
    setSchoolCode(account.code ?? (role === "STUDENT" ? "STUDENT2026" : "TEACHER2026"));
    setError(null);
  }

  async function login(quickEmail?: string, quickPassword?: string) {
    if (quickEmail) setQuickLoading(true); else setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: quickEmail, password: quickPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Login failed");
      if (data.token) setClientSessionToken(data.token);
      toast({ title: `Welcome, ${data.user.displayName.split(",")[0]}`, description: "Always more, always better." });
      if (onAuthenticated) {
        try {
          const me = await api<{ user: SessionUser | null }>("/api/auth/me");
          if (me.user) {
            onAuthenticated(me.user);
            return;
          }
        } catch {
          // fall through to a hard navigation below
        }
        // intentional hard reload of this route — re-bootstraps the whole app shell
        window.location.reload();
      } else {
        // intentional hard reload of this route — re-bootstraps the whole app shell
        window.location.reload();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
      setQuickLoading(false);
      setLoading(false);
    }
  }

  async function loginByCode(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError(null);
    try {
      /* Slow-network guard: the sheet may have prefilled a STATIC fallback
       * code (the live roster had not arrived from /api/auth/demo-accounts
       * yet). If the field still holds one of those fallback constants and
       * the live account now carries a real code, submit the REAL one —
       * a late-loading roster must never turn into a "code is not correct"
       * error. Hand-typed codes are never touched. */
      const liveAccount = schoolRole === "STUDENT" ? student : teacher;
      const FALLBACK_CODES = ["STUDENT2026", "TEACHER2026"];
      const code = FALLBACK_CODES.includes(schoolCode) && liveAccount.code ? liveAccount.code : schoolCode;
      const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: schoolName, code, role: schoolRole }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Code sign-in failed");
      if (data.token) setClientSessionToken(data.token);
      const me = await api<{ user: SessionUser | null }>("/api/auth/me");
      if (!me.user) throw new Error("Session could not be created");
      setCodeOpen(false);
      onAuthenticated?.(me.user);
      // intentional hard reload of this route — re-bootstraps the whole app shell
      if (!onAuthenticated) window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Code sign-in failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="comboni-entry">
      {/* ===== composition — framed luxury card on a ring-textured canvas ===== */}
      <div className="ce-stage">
        <main className="ce-frame">
          {/* concentric radar rings inside the panel (top-right + bottom-left anchors) */}
          <div className="ce-rings" aria-hidden="true" />
          {/* art-deco corner brackets + hairline inner frame */}
          <div className="ce-filigree" aria-hidden="true">
            <span className="ce-corner ce-corner--tl" />
            <span className="ce-corner ce-corner--tr" />
            <span className="ce-corner ce-corner--br" />
            <span className="ce-corner ce-corner--bl" />
            <span className="ce-edge ce-edge--t" />
            <span className="ce-edge ce-edge--b" />
            <span className="ce-edge ce-edge--l" />
            <span className="ce-edge ce-edge--r" />
          </div>

          <ThemeToggle />

          <div className="ce-content">
            <p className="ce-eyebrow ce-rise ce-rise-1">Digital Campus · Hawassa</p>

            {/* school crest — official CSSS shield, embossed gold rim */}
            <div className="ce-crest ce-rise ce-rise-2">
              <CrestMark size={92} className="ce-crest-img" />
            </div>

            <div className="ce-rise ce-rise-3">
              <h1 className="ce-wordmark">COMBONI</h1>
              <div className="ce-divider" aria-hidden="true" />
              <p className="ce-subtitle">School OS</p>
            </div>

            {/* ===== STUDENT — amber-gold beveled pill ===== */}
            <div className="ce-rise ce-rise-4">
              <button
                onClick={() => { setSchoolRole("STUDENT"); setSchoolName(student.name); setSchoolCode(student.code ?? "STUDENT2026"); setCodeOpen(true); setError(null); }}
                disabled={quickLoading || loading}
                className="ce-btn ce-student"
                aria-label="Student access"
              >
                <span className="ce-ic" aria-hidden="true">
                  {quickLoading ? <Loader2 className="ce-spin" strokeWidth={2} /> : <Zap strokeWidth={2} aria-hidden />}
                </span>
                <span className="ce-student-label">Student Access</span>
                <span className="ce-ic ce-ic--go" aria-hidden="true">
                  <ArrowRight strokeWidth={2} aria-hidden />
                </span>
              </button>
            </div>

            {/* ===== TEACHER · DIRECTOR — teal & bronze beveled cards ===== */}
            <div className="ce-roles ce-rise ce-rise-5">
              <button
                onClick={() => { setSchoolRole("TEACHER"); setSchoolName(teacher.name); setSchoolCode(teacher.code ?? "TEACHER2026"); setCodeOpen(true); setError(null); }}
                disabled={quickLoading || loading}
                className="ce-btn ce-card ce-card--teacher"
                aria-label={`Teacher access — ${teacher.name}`}
              >
                <span className="ce-card-ic" aria-hidden="true">
                  {loading && !quickLoading ? <Loader2 className="ce-spin" strokeWidth={2} /> : <GraduationCap strokeWidth={2} aria-hidden />}
                </span>
                <span className="ce-card-label">Teacher</span>
              </button>
              <button
                onClick={() => login(director.email, "comboni2026")}
                disabled={quickLoading || loading}
                className="ce-btn ce-card ce-card--director"
                aria-label={`Director access — ${director.name}`}
              >
                <span className="ce-card-ic" aria-hidden="true">
                  {loading && !quickLoading ? <Loader2 className="ce-spin" strokeWidth={2} /> : <Crown strokeWidth={2} aria-hidden />}
                </span>
                <span className="ce-card-label">Director</span>
              </button>
            </div>

            {/* ===== CLASS TIMETABLE — champagne-pearl pill ===== */}
            <div className="ce-rise ce-rise-6">
              <button onClick={() => setTtOpen(true)} className="ce-btn ce-tt" aria-label="Class timetable">
                <span className="ce-ic" aria-hidden="true"><CalendarClock strokeWidth={2} aria-hidden /></span>
                <span className="ce-tt-label">Class Timetable</span>
              </button>
            </div>

            {/* quick-login errors surface here when no sheet is open */}
            {error && !codeOpen && (
              <p className="ce-error ce-error--main" role="alert">{error}</p>
            )}

            <footer className="ce-foot ce-rise ce-rise-7">
              <span className="ce-foot-text">Est. 1991 · Hawassa</span>
            </footer>
          </div>
        </main>
      </div>

      {/* ===== school code sheet ===== */}
      {codeOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center ce-sheet-wrap" role="dialog" aria-modal="true" aria-label="School code sign-in">
          <div className="ce-veil" onClick={() => setCodeOpen(false)} aria-hidden="true" />
          <div className="ce-sheet ce-sheet--code relative w-full sm:max-w-md">
            <div className="ce-sheet-handle sm:hidden" aria-hidden="true" />
            <button onClick={() => setCodeOpen(false)} className="ce-sheet-x" aria-label="Close">
              <X className="h-4 w-4" />
            </button>
            <div className="ce-sheet-head">
              <div className={`ce-sheet-gem ${schoolRole === "TEACHER" ? "ce-sheet-gem--teal" : "ce-sheet-gem--amber"}`} aria-hidden="true">
                {schoolRole === "STUDENT" ? <Zap className="h-5 w-5" strokeWidth={2.2} /> : <GraduationCap className="h-5 w-5" strokeWidth={2.2} />}
              </div>
              <h2 className="ce-sheet-title">School Sign-in</h2>
              <p className="ce-sheet-sub">Use the name + code issued by the school.</p>
            </div>
            <div className="ce-sheet-tabs" role="group" aria-label="Sign-in role">
              <button type="button" onClick={() => switchRole("STUDENT")} aria-pressed={schoolRole === "STUDENT"} className={schoolRole === "STUDENT" ? "ce-tab ce-tab--on ce-tab--student" : "ce-tab"}>Student</button>
              <button type="button" onClick={() => switchRole("TEACHER")} aria-pressed={schoolRole === "TEACHER"} className={schoolRole === "TEACHER" ? "ce-tab ce-tab--on ce-tab--teacher" : "ce-tab"}>Teacher</button>
            </div>
            <form onSubmit={loginByCode} className="ce-sheet-form">
              <input required aria-label="Full name" value={schoolName} onChange={(e) => setSchoolName(e.target.value)} onFocus={(e) => e.currentTarget.select()} className="ce-input" placeholder={schoolRole === "STUDENT" ? "Full student name" : "Teacher name"} autoComplete="name" />
              <input required minLength={6} aria-label="School code" value={schoolCode} onChange={(e) => setSchoolCode(e.target.value.toUpperCase())} className="ce-input ce-input--code" placeholder="School code" autoComplete="one-time-code" />
              {error && <p className="ce-error" role="alert">{error}</p>}
              <button type="submit" disabled={loading} className={`ce-btn ce-sheet-go${schoolRole === "TEACHER" ? " ce-sheet-go--teal" : ""}`}>
                {loading ? <Loader2 className="h-4 w-4 ce-spin" strokeWidth={2} /> : <ArrowRight className="h-4 w-4" strokeWidth={2.2} />}
                <span>Enter</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ===== public timetable sheet ===== */}
      {ttOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center ce-sheet-wrap" role="dialog" aria-modal="true" aria-label="Class timetable">
          <div className="ce-veil" onClick={() => setTtOpen(false)} aria-hidden="true" />
          <div className="ce-sheet ce-sheet--tt relative w-full sm:max-w-lg">
            <div className="ce-sheet-handle sm:hidden" aria-hidden="true" />
            <button onClick={() => setTtOpen(false)} className="ce-sheet-x" aria-label="Close">
              <X className="h-4 w-4" />
            </button>
            <div className="ce-sheet-head">
              <div className="ce-sheet-gem ce-sheet-gem--gold" aria-hidden="true"><CalendarClock className="h-5 w-5" strokeWidth={2.2} /></div>
              <h2 className="ce-sheet-title">CLASS TIMETABLE</h2>
              <p className="ce-sheet-sub">Pick your class &amp; section — no sign-in needed</p>
            </div>
            <div className="ce-tt-body">
              <TimetableBrowser />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
