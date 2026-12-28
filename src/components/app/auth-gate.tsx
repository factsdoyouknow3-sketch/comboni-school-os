"use client";
import { useCallback, useEffect, useState } from "react";
import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { LoginScreen } from "@/components/app/login";
import { ComboniApp } from "@/components/app/shell";
import { api, getClientSessionToken, clearClientSessionToken } from "@/lib/store";
import { CrestMark } from "@/components/school/atoms";
import { OnboardingScreen } from "@/components/onboarding/onboarding-screen";
import { ONBOARDING_SESSION_KEY } from "@/components/onboarding/onboarding-cards";
import { DownloadGate } from "@/components/onboarding/download-gate";
import { isAppInstalled } from "@/hooks/use-pwa-install";
import type { SessionUser } from "@/lib/auth";

/** sessionStorage flag — the download gate is shown once per app
 *  session (exactly like the onboarding that follows it). */
const DOWNLOAD_GATE_SESSION_KEY = "comboni-download-gate-done";

/* ============================================================
   AUTH GATE — the single entry point of the app.

   The server renders the user it can see from the session
   cookie. When cookies are blocked (the app embedded in a
   cross-site iframe — preview panels), the server sees nobody,
   so the gate bootstraps from the session token kept in
   sessionStorage (sent as x-session-token on every API call).
   Result: entry works in EVERY context.

   ANTI-STUCK GUARANTEES:
   1. A failed bootstrap (network blip, iframe storage ban,
      server restart) falls straight to the login screen —
      never an endless splash.
   2. A WATCHDOG timer (7s) is the last line of defense: if
      the bootstrap somehow hangs, the login screen takes
      over. The app can never be trapped on the splash.
   ============================================================ */
export function AuthGate({ serverUser }: { serverUser: SessionUser | null }) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: false } } })
  );
  return (
    <QueryClientProvider client={client}>
      <GateInner serverUser={serverUser} />
    </QueryClientProvider>
  );
}

function GateInner({ serverUser }: { serverUser: SessionUser | null }) {
  const [user, setUser] = useState<SessionUser | null>(serverUser);
  const [watchdogFired, setWatchdogFired] = useState(false);

  /* ----------------------------------------------------------
     ONBOARDING — the absolute entry point before authentication.
     Shows once per app session (sessionStorage). Completing it
     swaps straight to the login screen with replace semantics —
     history.replaceState drops any entry so Back can never land
     on the onboarding again.

     The flag is read lazily at first render. This never changes
     the server-rendered output (the server always renders the
     splash below), so there is no hydration mismatch — and the
     value is settled long before the bootstrap resolves and the
     login/onboarding branch renders.
     ---------------------------------------------------------- */
  const [onboardingDone, setOnboardingDone] = useState(() => {
    try {
      return (
        typeof window !== "undefined" &&
        sessionStorage.getItem(ONBOARDING_SESSION_KEY) === "1"
      );
    } catch {
      return false; // storage blocked — onboarding simply shows again
    }
  });
  const [showOnboarding, setShowOnboarding] = useState(true);

  /* ----------------------------------------------------------
     DOWNLOAD GATE — before the onboarding: visitors who do not
     have the app yet meet the big DOWNLOAD APP button. The skip
     decision is FROZEN at the first client render (standalone
     PWA or installed earlier in this browser) — once the app is
     installed, opening the link starts straight with the
     onboarding screen and this gate never renders again. The
     dismissal flag mirrors the onboarding's session semantics.
     ---------------------------------------------------------- */
  const [downloadGateDone, setDownloadGateDone] = useState(() => {
    try {
      return (
        typeof window !== "undefined" &&
        sessionStorage.getItem(DOWNLOAD_GATE_SESSION_KEY) === "1"
      );
    } catch {
      return false; // storage blocked — the gate simply shows again
    }
  });
  /* frozen read — never flips reactively, so an in-flight install
     on the gate itself finishes with its success beat */
  const [downloadGateSkipped] = useState(() => isAppInstalled());

  const finishDownloadGate = useCallback(() => {
    try {
      sessionStorage.setItem(DOWNLOAD_GATE_SESSION_KEY, "1");
    } catch {
      /* best-effort persistence */
    }
    setDownloadGateDone(true);
  }, []);

  const finishOnboarding = useCallback(() => {
    try {
      sessionStorage.setItem(ONBOARDING_SESSION_KEY, "1");
    } catch {
      /* best-effort persistence */
    }
    try {
      // replace, never push — Back must not re-enter onboarding
      window.history.replaceState(null, "", "/");
    } catch {
      /* history API unavailable in odd embeds */
    }
    setOnboardingDone(true);
    setShowOnboarding(false);
  }, []);

  // Session bootstrap for cookie-less contexts: if a client token exists,
  // ask /api/auth/me for the full profile (the header carries the token).
  // Runs only on the client (enabled guard) — server render stays "pending",
  // which renders the splash, so there is no hydration mismatch.
  const { data: me, isSuccess, isError } = useQuery<{ user: SessionUser | null }>({
    queryKey: ["session-bootstrap"],
    queryFn: async () => {
      const token = getClientSessionToken();
      if (!token) return { user: null };
      try {
        const d = await api<{ user: SessionUser | null }>("/api/auth/me");
        if (!d.user) clearClientSessionToken();
        return d;
      } catch {
        clearClientSessionToken();
        return { user: null };
      }
    },
    enabled: user === null && typeof window !== "undefined",
    staleTime: Infinity,
    retry: false,
  });

  /* WATCHDOG — the app must never sit on the splash. After 7s
     of unresolved bootstrap, force the login screen through. */
  useEffect(() => {
    if (user !== null) return; // already signed in — nothing to watch
    const t = setTimeout(() => setWatchdogFired(true), 7000);
    return () => clearTimeout(t);
  }, [user]);

  if (user) return <ComboniApp initialUser={user} />;
  if (isSuccess && me?.user) return <ComboniApp initialUser={me.user} />;
  /* Login screen paths: bootstrap finished with no session, the
     bootstrap FAILED outright, or the watchdog fired. Unseen
     visitors meet the download gate first (skipped entirely when
     the app is installed), then the onboarding carousel. */
  if (isSuccess || isError || watchdogFired) {
    if (!downloadGateDone && !downloadGateSkipped) {
      return <DownloadGate onContinue={finishDownloadGate} />;
    }
    if (!onboardingDone && showOnboarding) {
      return <OnboardingScreen onFinish={finishOnboarding} />;
    }
    return <LoginScreen onAuthenticated={(u) => setUser(u)} />;
  }
  return <BootSplash />;
}

/* ---------- branded boot splash ---------- */
function BootSplash() {
  return (
    <div
      className="relative h-dvh flex flex-col items-center justify-center overflow-hidden bg-background"
      role="status"
      aria-label="Opening Comboni School OS"
    >
      <div className="relative op-rise">
        <CrestMark size={84} />
      </div>
      <p className="type-overline mt-6 tracking-[0.3em]">
        OPENING SCHOOL OS
      </p>
      <div className="mt-4 flex gap-1.5" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-2 w-2 rounded-full animate-pulse"
            style={{ background: ["#a16207", "#be123c", "#047857"][i], animationDelay: `${i * 0.18}s` }}
          />
        ))}
      </div>
    </div>
  );
}
