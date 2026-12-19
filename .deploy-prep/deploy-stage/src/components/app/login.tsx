"use client";
import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Loader2, X } from "lucide-react";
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

/* ============================================================
   SCULPTED SVG ART — code-drawn, zero raster assets
   ============================================================ */

/** metallic-gold lightning bolt (hero medallion) — beveled, hot specular */
function GoldBolt({ size = 23 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="ce-bolt">
      <defs>
        <linearGradient id="ceBoltGold" x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#FFEDBE" />
          <stop offset="0.32" stopColor="#F2C575" />
          <stop offset="0.66" stopColor="#E6AA50" />
          <stop offset="1" stopColor="#B8842B" />
        </linearGradient>
      </defs>
      <path
        d="M13.4 2.1 4.6 13.4c-.28.36-.02.9.44.9h4.35l-1.94 7.35c-.13.5.47.87.81.5l9-11.5c.29-.37.03-.9-.43-.9h-4.4l1.87-6.75c.14-.5-.47-.86-.8-.5Z"
        fill="url(#ceBoltGold)"
        stroke="#8A5F1D"
        strokeWidth="0.55"
        strokeLinejoin="round"
      />
      {/* hot specular along the upper-left edge */}
      <path d="M12.9 3.1 5.6 12.5" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.9" />
      {/* lower-edge shade for bevel */}
      <path d="M8.9 22.4 17 11.6" stroke="#7A5014" strokeWidth="0.9" strokeLinecap="round" fill="none" opacity="0.6" />
    </svg>
  );
}

/** gold chevron for the raised glass go-control (deep variant for gold-backed buttons) */
function GoldChevron({ size = 18, deep = false }: { size?: number; deep?: boolean }) {
  const id = deep ? "ceChevDeep" : "ceChevGold";
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="ceChevGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE9BC" />
          <stop offset="0.5" stopColor="#F2C575" />
          <stop offset="1" stopColor="#D19330" />
        </linearGradient>
        <linearGradient id="ceChevDeep" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#B8842B" />
          <stop offset="0.5" stopColor="#96701F" />
          <stop offset="1" stopColor="#6E4E12" />
        </linearGradient>
      </defs>
      <path
        d="M9.2 5.4 15.6 12l-6.4 6.6"
        stroke={`url(#${id})`}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** sculpted deep-purple graduation cap with a metallic-gold tassel */
function GradCapArt({ width = 70 }: { width?: number }) {
  return (
    <svg width={width} height={(width * 78) / 96} viewBox="0 0 96 78" aria-hidden="true" className="ce-cap">
      <defs>
        <linearGradient id="ceCapBoard" x1="0" y1="0" x2="0.75" y2="1">
          <stop offset="0" stopColor="#AB7BF6" />
          <stop offset="0.45" stopColor="#7C34D9" />
          <stop offset="1" stopColor="#57199E" />
        </linearGradient>
        <linearGradient id="ceCapEdge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6A28C4" />
          <stop offset="1" stopColor="#42107A" />
        </linearGradient>
        <linearGradient id="ceCapBase" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7431D2" />
          <stop offset="1" stopColor="#3D0F71" />
        </linearGradient>
        <linearGradient id="ceCapGold" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0" stopColor="#FFE3A6" />
          <stop offset="0.5" stopColor="#E6AA50" />
          <stop offset="1" stopColor="#B8842B" />
        </linearGradient>
      </defs>
      {/* mortarboard thickness (fascia) */}
      <path d="M7 25.5 48 44 89 25.5 89 30.5 48 49 7 30.5Z" fill="url(#ceCapEdge)" />
      {/* fascia shading: lit top edge, grounded bottom edge */}
      <path d="M8.5 26 48 44.4 87.5 26" fill="none" stroke="rgba(200,160,255,0.42)" strokeWidth="1.1" />
      <path d="M8.5 30.2 48 48.6 87.5 30.2" fill="none" stroke="rgba(18,2,44,0.4)" strokeWidth="1.1" />
      {/* mortarboard top face */}
      <path
        d="M48 7 89 25.5 48 44 7 25.5Z"
        fill="url(#ceCapBoard)"
        stroke="#3B0E6E"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      {/* directional facets: lit north half, shaded south half */}
      <path d="M7 25.5 48 7 89 25.5 48 25.5Z" fill="rgba(255,255,255,0.15)" />
      <path d="M7 25.5 48 44 89 25.5 48 25.5Z" fill="rgba(26,3,60,0.18)" />
      {/* cap dome (base) */}
      <path
        d="M29 44C29 38.5 38.5 41 48 41 57.5 41 67 38.5 67 44L67 54C67 64 57 69 48 69 39 69 29 64 29 54Z"
        fill="url(#ceCapBase)"
        stroke="#3B0E6E"
        strokeWidth="1"
      />
      <path d="M31.5 55C33 62 40 65.8 48 65.8" fill="none" stroke="rgba(233,213,255,0.3)" strokeWidth="1.4" strokeLinecap="round" />
      {/* gold tassel: twisted cord (dashed bright ticks over gold on dark) + knot + ball */}
      <path
        d="M48.9 26.2C62.7 26.2 74.7 30.7 79.7 41.7L81.2 52.7"
        fill="none"
        stroke="#8A5F1D"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M48 25.5C62 25.5 74 30 79 41L80.5 52"
        fill="none"
        stroke="url(#ceCapGold)"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M48 25.5C62 25.5 74 30 79 41L80.5 52"
        fill="none"
        stroke="#FFF6DC"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeDasharray="1.4 4.6"
        opacity="0.75"
      />
      <circle cx="48" cy="25.5" r="2.5" fill="url(#ceCapGold)" stroke="#8A5F1D" strokeWidth="0.5" />
      <circle cx="47.3" cy="24.7" r="0.8" fill="#FFF3D6" />
      <circle cx="80.6" cy="56.4" r="3.8" fill="url(#ceCapGold)" stroke="#8A5F1D" strokeWidth="0.5" />
      <ellipse cx="79.5" cy="55" rx="1.7" ry="1.2" fill="#FFF3D6" transform="rotate(-24 79.5 55)" />
      <circle cx="81.7" cy="54.9" r="0.65" fill="#FFE9BC" />
    </svg>
  );
}

/** metallic-gold five-point crown — faceted, rim-lit, purple gemstone */
function CrownArt({ width = 68 }: { width?: number }) {
  return (
    <svg width={width} height={(width * 76) / 96} viewBox="0 0 96 76" aria-hidden="true" className="ce-crown">
      <defs>
        <linearGradient id="ceCrownGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFE9BC" />
          <stop offset="0.35" stopColor="#F2C575" />
          <stop offset="0.72" stopColor="#E6AA50" />
          <stop offset="1" stopColor="#C08429" />
        </linearGradient>
        <linearGradient id="ceCrownBand" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#B8842B" />
          <stop offset="0.45" stopColor="#F7D78E" />
          <stop offset="1" stopColor="#B8842B" />
        </linearGradient>
        <radialGradient id="ceCrownGem" cx="0.36" cy="0.3" r="0.9">
          <stop offset="0" stopColor="#DDB8FF" />
          <stop offset="0.42" stopColor="#8B5CF6" />
          <stop offset="1" stopColor="#5B21B6" />
        </radialGradient>
      </defs>
      {/* five-point body with rounded tips */}
      <path
        d="M16 58 10 24 25 38 30 15 39 34 48 11 57 34 66 15 71 38 86 24 80 58Z"
        fill="url(#ceCrownGold)"
        stroke="url(#ceCrownGold)"
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
      {/* concave interior shade above the band */}
      <path d="M17.5 57 25 38.5 39 34.5 48 40.5 57 34.5 71 38.5 78.5 57Z" fill="rgba(122,74,12,0.28)" />
      {/* per-point left-edge rim lights (light from upper-left) */}
      <path
        d="M16.5 56.5 10.9 26.5 M25 37.5 29.6 17 M39 33.5 47 13 M57 33.5 65.4 17 M71 37.5 85.1 26.5"
        stroke="#FFEFC8"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
        opacity="0.7"
      />
      {/* per-point right-edge shades */}
      <path
        d="M11.4 26 23.9 37 M31 16.5 37.8 33.3 M49.4 12.4 56.2 33.3 M67 16.5 70.4 37 M85.1 27.5 79.5 56.5"
        stroke="#8A5A14"
        strokeWidth="1.4"
        strokeLinecap="round"
        fill="none"
        opacity="0.5"
      />
      {/* valley occlusion shadows */}
      <path d="M25 38 30 15 33.4 35.8Z M71 38 66 15 62.6 35.8Z" fill="rgba(110,64,10,0.34)" />
      {/* tip speculars — concentric hot cores, sized to survive light-mode render */}
      <circle cx="10.7" cy="23.3" r="2.9" fill="#FFF9EA" opacity="0.72" />
      <circle cx="10.7" cy="23.3" r="1.4" fill="#FFFFFF" opacity="0.98" />
      <circle cx="30.4" cy="14.4" r="2.9" fill="#FFF9EA" opacity="0.72" />
      <circle cx="30.4" cy="14.4" r="1.4" fill="#FFFFFF" opacity="0.98" />
      <circle cx="48.1" cy="10.4" r="3.1" fill="#FFF9EA" opacity="0.78" />
      <circle cx="48.1" cy="10.4" r="1.5" fill="#FFFFFF" opacity="0.98" />
      <circle cx="65.6" cy="14.4" r="2.9" fill="#FFF9EA" opacity="0.72" />
      <circle cx="65.6" cy="14.4" r="1.4" fill="#FFFFFF" opacity="0.98" />
      <circle cx="85.3" cy="23.3" r="2.9" fill="#FFF9EA" opacity="0.72" />
      <circle cx="85.3" cy="23.3" r="1.4" fill="#FFFFFF" opacity="0.98" />
      {/* cylindrical band */}
      <rect x="14" y="56" width="68" height="13" rx="4.6" fill="url(#ceCrownBand)" stroke="#A87824" strokeWidth="0.8" />
      <rect x="16.5" y="57.6" width="63" height="1.9" rx="0.95" fill="#FFF2CF" opacity="0.8" />
      <path d="M17.5 66.7H78.5" stroke="#8A5A14" strokeWidth="0.9" opacity="0.6" />
      {/* faceted gemstone with gold bezel */}
      <path
        d="M48 59.2 51.7 62.6 48 66 44.3 62.6Z"
        fill="url(#ceCrownGem)"
        stroke="#8A5F1D"
        strokeWidth="0.75"
        strokeLinejoin="round"
      />
      <path d="M48 59.2 51.7 62.6 48 62.6Z" fill="rgba(233,214,255,0.5)" />
      <path d="M48 66 51.7 62.6 48 62.6Z" fill="rgba(76,29,166,0.55)" />
      <path d="M48 59.2 44.3 62.6 48 62.6Z" fill="rgba(139,92,246,0.55)" />
      <circle cx="47" cy="61.4" r="0.85" fill="#F0E6FF" />
    </svg>
  );
}

/** small raised 3D calendar (timetable pill) */
function CalendarArt({ size = 19 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="ce-cal">
      <defs>
        <linearGradient id="ceCalBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#EBDDFB" />
        </linearGradient>
        <linearGradient id="ceCalHead" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8A4BEB" />
          <stop offset="1" stopColor="#6420BE" />
        </linearGradient>
      </defs>
      <rect x="3.2" y="5" width="17.6" height="16" rx="3.4" fill="url(#ceCalBody)" stroke="#6C3BB8" strokeWidth="1.1" />
      <path d="M6.7 5h10.6a3.5 3.5 0 0 1 3.5 3.5v1.3H3.2V8.5A3.5 3.5 0 0 1 6.7 5Z" fill="url(#ceCalHead)" />
      <rect x="7.4" y="3.2" width="1.9" height="4.1" rx="0.95" fill="#5B1BA8" />
      <rect x="14.7" y="3.2" width="1.9" height="4.1" rx="0.95" fill="#5B1BA8" />
      <circle cx="7.6" cy="13.6" r="1.25" fill="#B18AEC" />
      <circle cx="12" cy="13.6" r="1.25" fill="#B18AEC" />
      <circle cx="16.4" cy="13.6" r="1.25" fill="#B18AEC" />
      <circle cx="7.6" cy="17.4" r="1.25" fill="#D6BFF5" />
      <circle cx="12" cy="17.4" r="1.25" fill="#D6BFF5" />
      <circle cx="16.4" cy="17.4" r="1.25" fill="#D6BFF5" />
    </svg>
  );
}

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
      {/* ===== programmatic background — gradients, SVG ribbons, waves, spheres; non-interactive ===== */}
      <div className="ce-bg" aria-hidden="true">
        <svg className="ce-ribbon ce-ribbon--tl" viewBox="0 0 520 560" preserveAspectRatio="xMinYMin slice">
          <defs>
            <linearGradient id="ceRbTlA" x1="0" y1="0" x2="0.78" y2="1">
              <stop className="ce-rbsA1" offset="0" /><stop className="ce-rbsA2" offset="1" />
            </linearGradient>
            <linearGradient id="ceRbTlB" x1="0" y1="0" x2="0.72" y2="1">
              <stop className="ce-rbsB1" offset="0" /><stop className="ce-rbsB2" offset="1" />
            </linearGradient>
            <linearGradient id="ceRbTlC" x1="0" y1="0" x2="0.66" y2="1">
              <stop className="ce-rbsC1" offset="0" /><stop className="ce-rbsC2" offset="1" />
            </linearGradient>
          </defs>
          <path className="ce-rb-a" d="M-70 -70 C 205 0 285 175 210 345 C 168 438 78 520 -70 600 L -70 -70 Z" />
          <path className="ce-rb-b" d="M-70 -70 C 150 62 220 212 152 355 C 116 435 38 512 -70 580 L -70 -70 Z" />
          <path className="ce-rb-c" d="M-70 -70 C 104 132 158 254 108 360 C 78 425 8 496 -70 550 L -70 -70 Z" />
          <path className="ce-rb-g1" d="M-70 -8 C 148 54 214 196 152 345 C 118 425 46 500 -60 560" />
          <path className="ce-rb-g2" d="M-70 46 C 118 106 178 232 118 352 C 86 428 12 502 -70 556" />
        </svg>
        <svg className="ce-ribbon ce-ribbon--tr" viewBox="0 0 480 480" preserveAspectRatio="xMaxYMin slice">
          <defs>
            <linearGradient id="ceRbTrA" x1="1" y1="0" x2="0.2" y2="1">
              <stop className="ce-rbsA1" offset="0" /><stop className="ce-rbsA2" offset="1" />
            </linearGradient>
            <linearGradient id="ceRbTrB" x1="1" y1="0" x2="0.16" y2="1">
              <stop className="ce-rbsB1" offset="0" /><stop className="ce-rbsB2" offset="1" />
            </linearGradient>
          </defs>
          <path className="ce-rb-a" d="M550 -70 C 330 10 268 170 320 330 C 350 424 420 508 550 580 L 550 -70 Z" />
          <path className="ce-rb-b" d="M550 -70 C 368 78 320 210 366 336 C 392 414 444 492 550 552 L 550 -70 Z" />
          <path className="ce-rb-g1" d="M550 30 C 372 104 330 224 372 344 C 394 414 440 482 550 540" />
          <path className="ce-rb-g2" d="M550 92 C 412 148 380 246 414 346 C 432 408 466 462 550 512" />
        </svg>
        <span className="ce-sphere ce-sphere--p1" />
        <span className="ce-sphere ce-sphere--g1" />
        <span className="ce-sphere ce-sphere--p2" />
        <svg className="ce-waves" viewBox="0 0 750 200" preserveAspectRatio="none">
          <defs>
            <linearGradient id="ceWvA" x1="0" y1="0" x2="0" y2="1">
              <stop className="ce-wvsA1" offset="0" /><stop className="ce-wvsA2" offset="1" />
            </linearGradient>
            <linearGradient id="ceWvB" x1="0" y1="0" x2="0" y2="1">
              <stop className="ce-wvsB1" offset="0" /><stop className="ce-wvsB2" offset="1" />
            </linearGradient>
            <linearGradient id="ceWvC" x1="0" y1="0" x2="0" y2="1">
              <stop className="ce-wvsC1" offset="0" /><stop className="ce-wvsC2" offset="1" />
            </linearGradient>
            <linearGradient id="ceWvGold" x1="0" y1="0" x2="0" y2="1">
              <stop className="ce-wvsGold1" offset="0" /><stop className="ce-wvsGold2" offset="1" />
            </linearGradient>
          </defs>
          <path className="ce-wv-a" d="M0 88 C 120 52 236 118 336 104 C 452 88 540 36 656 52 C 706 59 740 74 770 92 L 770 210 0 210 Z" />
          <path className="ce-wv-b" d="M-10 124 C 110 92 232 148 352 134 C 476 120 566 74 680 88 C 726 93 764 106 790 120 L 790 210 -10 210 Z" />
          <path className="ce-wv-g" d="M-10 118 C 110 86 232 142 352 128 C 476 114 566 68 680 82 C 726 87 764 100 790 114" />
          <path className="ce-wv-g ce-wv-g--front" d="M-10 158 C 116 130 240 180 366 168 C 490 156 582 122 700 132 C 744 136 772 144 790 150" />
          <path className="ce-wv-gold" d="M-10 146 C 112 116 238 172 364 158 C 488 144 580 112 700 122 C 744 126 772 134 790 140 L 790 210 -10 210 Z" />
          <path className="ce-wv-c" d="M-10 158 C 116 130 240 180 366 168 C 490 156 582 122 700 132 C 744 136 772 144 790 150 L 790 210 -10 210 Z" />
        </svg>
        <span className="ce-dots" />
        <span className="ce-grain" />
      </div>

      {/* ===== composition — one centered column, safe-scroll on short screens ===== */}
      <div className="ce-scroll">
        <main className="ce-column">
          <p className="ce-eyebrow ce-rise ce-rise-1">Digital Campus</p>

          <div className="ce-crest ce-rise ce-rise-2">
            <CrestMark size={78} />
          </div>

          <div className="ce-rise ce-rise-3">
            <h1 className="ce-wordmark">COMBONI</h1>
            <div className="ce-subtitle-row">
              <span className="ce-subtitle">School OS</span>
            </div>
          </div>

          {/* ===== STUDENT — the hero door ===== */}
          <div className="ce-rise ce-rise-4 ce-stretch">
            <button
              onClick={() => { setSchoolRole("STUDENT"); setSchoolName(student.name); setSchoolCode("STUDENT2026"); setCodeOpen(true); setError(null); }}
              disabled={quickLoading || loading}
              className="ce-hero"
              aria-label="Student access"
            >
              <span className="ce-hero-medal">
                {quickLoading ? <Loader2 className="ce-hero-spin" strokeWidth={1.8} /> : <GoldBolt />}
              </span>
              <span className="ce-hero-sep" aria-hidden="true" />
              <span className="ce-hero-label">Student Access</span>
              <span className="ce-hero-go" aria-hidden="true"><GoldChevron /></span>
            </button>
          </div>

          {/* ===== secondary access — Teacher & Director ===== */}
          <div className="ce-roles ce-rise ce-rise-5">
            <button
              onClick={() => { setSchoolRole("TEACHER"); setSchoolName(teacher.name); setSchoolCode("TEACHER2026"); setCodeOpen(true); setError(null); }}
              disabled={quickLoading || loading}
              className="ce-role ce-role--teacher"
              aria-label={`Teacher access — ${teacher.name}`}
            >
              <span className="ce-role-art">
                {loading && !quickLoading ? <Loader2 className="ce-hero-spin" strokeWidth={1.8} /> : <GradCapArt />}
              </span>
              <span className="ce-role-pedestal" aria-hidden="true" />
              <span className="ce-role-label">Teacher</span>
            </button>
            <button
              onClick={() => login(director.email, "comboni2026")}
              disabled={quickLoading || loading}
              className="ce-role ce-role--director"
              aria-label={`Director access — ${director.name}`}
            >
              <span className="ce-role-art">
                {loading && !quickLoading ? <Loader2 className="ce-hero-spin" strokeWidth={1.8} /> : <CrownArt />}
              </span>
              <span className="ce-role-pedestal" aria-hidden="true" />
              <span className="ce-role-label">Director</span>
            </button>
          </div>

          {/* ===== tertiary — Class Timetable ===== */}
          <div className="ce-rise ce-rise-6">
            <button onClick={() => setTtOpen(true)} className="ce-tt" aria-label="Class timetable">
              <span className="ce-tt-tile"><CalendarArt /></span>
              <span className="ce-tt-label">Class Timetable</span>
              <span className="ce-tt-go" aria-hidden="true"><GoldChevron size={15} deep /></span>
            </button>
          </div>

          {/* ===== micro-caption footer ===== */}
          <footer className="ce-foot ce-rise ce-rise-7">
            <span className="ce-foot-line" aria-hidden="true" />
            <span className="ce-foot-text">Est. 1991 · Hawassa</span>
            <span className="ce-foot-line" aria-hidden="true" />
            <span className="ce-foot-diamond" aria-hidden="true" />
          </footer>
        </main>
      </div>

      {/* ===== school code sheet ===== */}
      {codeOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center" role="dialog" aria-label="School code sign-in">
          <div className="ce-veil" onClick={() => setCodeOpen(false)} />
          <div className="ce-sheet ce-sheet--code relative w-full sm:max-w-md">
            <button onClick={() => setCodeOpen(false)} className="ce-sheet-x" aria-label="Close">
              <X className="h-4 w-4" />
            </button>
            <div className="ce-sheet-head">
              <div className="ce-sheet-gem" aria-hidden="true">{schoolRole === "STUDENT" ? <GoldBolt size={20} /> : <GradCapArt width={34} />}</div>
              <h2 className="ce-sheet-title">School Sign-in</h2>
              <p className="ce-sheet-sub">Use the name + code issued by the school.</p>
            </div>
            <div className="ce-sheet-tabs" role="tablist">
              <button type="button" onClick={() => setSchoolRole("STUDENT")} className={schoolRole === "STUDENT" ? "ce-tab ce-tab--on" : "ce-tab"}>Student</button>
              <button type="button" onClick={() => setSchoolRole("TEACHER")} className={schoolRole === "TEACHER" ? "ce-tab ce-tab--on" : "ce-tab"}>Teacher</button>
            </div>
            <form onSubmit={loginByCode} className="ce-sheet-form">
              <input required value={schoolName} onChange={(e) => setSchoolName(e.target.value)} className="ce-input" placeholder={schoolRole === "STUDENT" ? "Full student name" : "Teacher name"} autoComplete="name" />
              <input required minLength={6} value={schoolCode} onChange={(e) => setSchoolCode(e.target.value.toUpperCase())} className="ce-input ce-input--code" placeholder="School code" autoComplete="one-time-code" />
              {error && <p className="ce-error">{error}</p>}
              <button type="submit" disabled={loading} className="ce-sheet-go">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.8} /> : <GoldChevron size={16} />}
                <span>Enter</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ===== public timetable sheet ===== */}
      {ttOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center sm:justify-center" role="dialog" aria-label="Class timetable">
          <div className="ce-veil" onClick={() => setTtOpen(false)} />
          <div className="ce-sheet ce-sheet--tt relative w-full sm:max-w-lg">
            <div className="sm:hidden absolute top-2.5 left-1/2 -translate-x-1/2 h-1 w-10 rounded-full" style={{ background: "rgba(140,110,190,0.4)" }} />
            <button onClick={() => setTtOpen(false)} className="ce-sheet-x" aria-label="Close">
              <X className="h-4 w-4" />
            </button>
            <div className="ce-sheet-head">
              <div className="ce-sheet-gem" aria-hidden="true"><CalendarArt size={19} /></div>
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
