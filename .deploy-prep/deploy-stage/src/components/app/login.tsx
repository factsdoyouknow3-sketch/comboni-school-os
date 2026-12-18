"use client";
import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  GraduationCap, Loader2, LockKeyhole, ArrowRight, Zap, X, Crown, Calendar,
} from "lucide-react";
import { CrestMark } from "@/components/school/atoms";
import { TimetableBrowser } from "@/components/school/timetable-browser";
import { api, setClientSessionToken } from "@/lib/store";
import type { SessionUser } from "@/lib/auth";
import "./login-entry.css";

type DemoAccount = { role: string; name: string; detail: string; email: string };

const FALLBACK_ACCOUNTS: DemoAccount[] = [
  { role: "Student", name: "Dagim Dawit Darimo", detail: "Grade 11A · Roll No. 07 · ST-2026-0007", email: "dagim.darimo@student.csss.edu.et" },
  { role: "Teacher", name: "Mr. Yonas Girma", detail: "Physics · Class teacher of 11A", email: "yonas.girma@csss.edu.et" },
  { role: "Director", name: "Mr. Getachew Bekele", detail: "Sees everything · Results read-only", email: "director@csss.edu.et" },
  { role: "Super Admin", name: "Sr. Lucia Disconsi", detail: "Principal · Full access", email: "sr.lucia@csss.edu.et" },
  { role: "Guardian", name: "Mrs. Ejigu Lema", detail: "Guardian · 3 children (9A, 9B, 10A)", email: "ejigu.lema@parent.csss.edu.et" },
];

export function LoginScreen({ onAuthenticated }: { onAuthenticated?: (user: SessionUser) => void }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1 } } }));
  return (
    <QueryClientProvider client={client}>
      <LoginScreenInner onAuthenticated={onAuthenticated} />
    </QueryClientProvider>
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

  const student = accounts.find((a) => a.role === "Student") ?? FALLBACK_ACCOUNTS[0];
  const teacher = accounts.find((a) => a.role === "Teacher") ?? FALLBACK_ACCOUNTS[1];
  const director = accounts.find((a) => a.role === "Director") ?? FALLBACK_ACCOUNTS[2];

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
        window.location.assign("/");
      } else {
        window.location.assign("/");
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
      const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: schoolName, code: schoolCode, role: schoolRole }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Code sign-in failed");
      if (data.token) setClientSessionToken(data.token);
      const me = await api<{ user: SessionUser | null }>("/api/auth/me");
      if (!me.user) throw new Error("Session could not be created");
      setCodeOpen(false);
      onAuthenticated?.(me.user);
      if (!onAuthenticated) window.location.assign("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Code sign-in failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="comboni-entry">
      {/* ===== programmatic background — gradients, SVG, grain; non-interactive ===== */}
      <div className="ce-bg" aria-hidden="true">
        <span className="ce-amb" />
        <svg className="ce-curve ce-curve--tr" viewBox="0 0 480 480">
          <path className="ce-fill-a" d="M480 -12 C 320 70, 285 235, 452 492 L 500 492 L 500 -12 Z" />
          <path className="ce-fill-b" d="M480 42 C 350 105, 320 250, 462 492 L 510 492 L 510 42 Z" />
          <path className="ce-line-e1" d="M482 12 C 300 80, 268 240, 444 478" />
          <path className="ce-line-g1" d="M482 46 C 336 108, 306 248, 460 470" />
          <path className="ce-line-g2" d="M482 98 C 368 148, 342 262, 472 428" />
        </svg>
        <svg className="ce-curve ce-curve--bl" viewBox="0 0 480 480">
          <path className="ce-fill-a" d="M480 -12 C 320 70, 285 235, 452 492 L 500 492 L 500 -12 Z" />
          <path className="ce-fill-b" d="M480 42 C 350 105, 320 250, 462 492 L 510 492 L 510 42 Z" />
          <path className="ce-line-e1" d="M482 12 C 300 80, 268 240, 444 478" />
          <path className="ce-line-g1" d="M482 46 C 336 108, 306 248, 460 470" />
          <path className="ce-line-g2" d="M482 98 C 368 148, 342 262, 472 428" />
        </svg>
        <span className="ce-dots" />
        <span className="ce-grain" />
      </div>

      {/* ===== composition — one centered column, safe-scroll on short screens ===== */}
      <div className="ce-scroll">
        <main className="ce-column">
          <p className="ce-eyebrow ce-rise ce-rise-1">Digital Campus · Hawassa</p>

          <div className="ce-rise ce-rise-2">
            <div className="ce-crest-frame">
              <CrestMark size={84} />
            </div>
          </div>

          <div className="ce-rise ce-rise-3">
            <h1 className="ce-wordmark">COMBONI</h1>
            <div className="ce-subtitle-row">
              <p className="ce-subtitle">School OS</p>
            </div>
          </div>

          {/* ===== STUDENT — the front door ===== */}
          <div className="ce-rise ce-rise-4 ce-stretch">
            <button
              onClick={() => { setSchoolRole("STUDENT"); setSchoolName(student.name); setSchoolCode("STUDENT2026"); setCodeOpen(true); setError(null); }}
              disabled={quickLoading || loading}
              className="ce-cta"
            >
              {quickLoading ? <Loader2 className="animate-spin" strokeWidth={1.8} /> : <Zap strokeWidth={1.85} />}
              <span className="ce-cta-label">Student Access</span>
              {!quickLoading && <ArrowRight className="ce-arrow" strokeWidth={1.8} />}
            </button>
          </div>

          {/* ===== secondary access ===== */}
          <div className="ce-roles ce-rise ce-rise-5">
            <button
              onClick={() => { setSchoolRole("TEACHER"); setSchoolName(teacher.name); setSchoolCode("TEACHER2026"); setCodeOpen(true); setError(null); }}
              disabled={quickLoading || loading}
              className="ce-role ce-role--teacher"
              aria-label={`Teacher access — ${teacher.name}`}
            >
              <span className="ce-role-badge">
                {loading && !quickLoading ? <Loader2 className="animate-spin" strokeWidth={1.8} /> : <GraduationCap strokeWidth={1.8} />}
              </span>
              <span className="ce-role-label">Teacher</span>
            </button>
            <button
              onClick={() => login(director.email, "comboni2026")}
              disabled={quickLoading || loading}
              className="ce-role ce-role--director"
              aria-label={`Director access — ${director.name}`}
            >
              <span className="ce-role-badge">
                <Crown strokeWidth={1.8} />
              </span>
              <span className="ce-role-label">Director</span>
            </button>
          </div>

          {/* ===== tertiary ===== */}
          <div className="ce-rise ce-rise-6">
            <button onClick={() => setTtOpen(true)} className="ce-pill">
              <Calendar strokeWidth={1.8} />
              <span>Class Timetable</span>
            </button>
            <p className="ce-foot">Est. 1991 · Hawassa</p>
          </div>
        </main>
      </div>

      {/* ===== school code sheet ===== */}
      {codeOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center" role="dialog" aria-label="School code sign-in">
          <div className="absolute inset-0 backdrop-in" style={{ background: "rgba(23,26,30,0.45)" }} onClick={() => setCodeOpen(false)} />
          <div className="sheet-up relative w-full sm:max-w-md rounded-t-[28px] sm:rounded-[24px] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] op-glass">
            <button onClick={() => setCodeOpen(false)} className="absolute top-4 right-4 p-2 rounded-xl animate-micro hover:bg-surface-flat" aria-label="Close"><X className="h-4 w-4 text-muted-foreground" /></button>
            <div className="text-center mt-2"><div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: schoolRole === "STUDENT" ? "var(--gold-600)" : "var(--primary)" }}><LockKeyhole className="h-5 w-5 text-white" /></div><h2 className="font-bricolage text-xl font-bold mt-3">School Sign-in</h2><p className="type-caption mt-1">Use the name + code issued by the school.</p></div>
            <div className="mt-5 grid grid-cols-2 rounded-xl border border-border bg-surface-flat p-1"><button type="button" onClick={() => setSchoolRole("STUDENT")} className={`rounded-lg px-3 py-2 text-[10px] font-extrabold ${schoolRole === "STUDENT" ? "bg-card shadow-sm" : "text-muted-foreground"}`}>Student</button><button type="button" onClick={() => setSchoolRole("TEACHER")} className={`rounded-lg px-3 py-2 text-[10px] font-extrabold ${schoolRole === "TEACHER" ? "bg-card shadow-sm" : "text-muted-foreground"}`}>Teacher</button></div>
            <form onSubmit={loginByCode} className="mt-4 space-y-3"><input required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} className="op-input w-full h-12" placeholder={schoolRole === "STUDENT" ? "Full student name" : "Teacher name"} autoComplete="name" /><input required minLength={6} value={schoolCode} onChange={(e) => setSchoolCode(e.target.value.toUpperCase())} className="op-input w-full h-12 font-mono tracking-[.2em]" placeholder="School code" autoComplete="one-time-code" />{error && <p className="rounded-xl bg-rose-50 px-3 py-2 text-[10px] font-bold text-rose-700">{error}</p>}<button type="submit" disabled={loading} className="op-btn op-btn-gold w-full h-12 rounded-xl">{loading ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.8} /> : <ArrowRight className="h-4 w-4" />} Enter</button></form>
          </div>
        </div>
      )}

      {/* ===== public timetable sheet ===== */}
      {ttOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center" role="dialog" aria-label="Class timetable">
          <div className="absolute inset-0 backdrop-in" style={{ background: "rgba(23,26,30,0.45)" }} onClick={() => setTtOpen(false)} />
          <div className="sheet-up relative w-full sm:max-w-lg rounded-t-[28px] sm:rounded-[24px] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] max-h-[88dvh] overflow-y-auto scroll-slim op-glass">
            <div className="sm:hidden absolute top-2.5 left-1/2 -translate-x-1/2 h-1 w-10 rounded-full bg-muted" />
            <button onClick={() => setTtOpen(false)} className="absolute top-4 right-4 p-2 rounded-xl animate-micro hover:bg-surface-flat z-10" aria-label="Close">
              <X className="h-4 w-4 text-muted-foreground" />
            </button>
            <div className="text-center mb-4 mt-1">
              <h2 className="font-bricolage text-lg font-extrabold tracking-[0.04em]">CLASS TIMETABLE</h2>
              <p className="type-caption">Pick your class &amp; section — no sign-in needed</p>
            </div>
            <TimetableBrowser />
          </div>
        </div>
      )}
    </div>
  );
}
