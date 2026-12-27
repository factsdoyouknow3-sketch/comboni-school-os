"use client";

import { useEffect, type ReactNode } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { io, type Socket } from "socket.io-client";
import { getClientSessionToken } from "@/lib/store";

/* ============================================================
   REALTIME PROVIDER — socket.io push for the signed-in app.

   Connects ONLY when a client session token exists (every login
   flow stores it in sessionStorage and repeats it as
   x-session-token on API calls). No token → no socket: the app
   keeps running on its existing polling intervals, which stay on
   as the ultimate reconnect / missed-event fallback.

   Connection uses the platform gateway convention exactly like
   examples/websocket/frontend.tsx — io('/?XTransformPort=3003').
   Handshake auth carries the token; the realtime service
   validates it against /api/auth/me and joins `user:{id}` +
   `school` rooms on its side.

   Events → react-query invalidations (prefix/predicate matched to
   the query keys the screens actually use):
     chat:message → ["chat…"] (chat-conversations / chat-contacts /
                    chat-thread) + ["bootstrap"]
     notif        → ["bootstrap"] + ["notifications"] (+ kind extras:
                    news → ["feed-news"]/["news"], announcement →
                    ["announcements"])
     timetable    → ["timetable…"] (timetable / timetable-dir /
                    timetable-mgr / timetable-lookup) +
                    ["teacher-timetable"] / ["director-timetable"]
   On a REconnect (connect after a disconnect) everything above is
   invalidated at once — a full catch-up sweep.
   ============================================================ */

/** Invalidate every query whose first key segment starts with one of `prefixes`. */
function invalidatePrefixes(qc: QueryClient, prefixes: string[]) {
  void qc.invalidateQueries({
    predicate: (query) => {
      const first = query.queryKey[0];
      return typeof first === "string" && prefixes.some((p) => first.startsWith(p));
    },
  });
}

const CHAT_KEYS = ["chat"]; // chat-conversations, chat-contacts, chat-thread
const TIMETABLE_KEYS = ["timetable", "teacher-timetable", "director-timetable"];

/** Everything realtime can invalidate — also the reconnect catch-up sweep. */
function invalidateRealtimeScopes(qc: QueryClient) {
  invalidatePrefixes(qc, CHAT_KEYS);
  invalidatePrefixes(qc, TIMETABLE_KEYS);
  void qc.invalidateQueries({ queryKey: ["bootstrap"] });
  void qc.invalidateQueries({ queryKey: ["notifications"] });
}

export function RealtimeProvider({ children, userId }: { children: ReactNode; userId: string }) {
  const qc = useQueryClient();

  useEffect(() => {
    const token = getClientSessionToken();
    if (!token) return; // no token → skip connecting entirely; polling carries the app

    // Never use PORT in the URL, always use XTransformPort
    // DO NOT change the path, it is used by Caddy to forward the request to the correct port
    const socket: Socket = io("/?XTransformPort=3003", {
      transports: ["websocket", "polling"],
      forceNew: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      timeout: 10000,
      auth: { token },
    });

    let hadConnection = false; // first connect is not a catch-up; later ones are
    socket.on("connect", () => {
      if (hadConnection) {
        // reconnect catch-up — anything missed while offline comes in now
        invalidateRealtimeScopes(qc);
      }
      hadConnection = true;
    });

    socket.on("chat:message", () => {
      invalidatePrefixes(qc, CHAT_KEYS);
      void qc.invalidateQueries({ queryKey: ["bootstrap"] });
    });

    socket.on("notif", (payload: { kind?: string }) => {
      void qc.invalidateQueries({ queryKey: ["bootstrap"] });
      void qc.invalidateQueries({ queryKey: ["notifications"] });
      if (payload?.kind === "news") {
        void qc.invalidateQueries({ queryKey: ["news"] });
        void qc.invalidateQueries({ queryKey: ["feed-news"] });
      } else if (payload?.kind === "announcement") {
        void qc.invalidateQueries({ queryKey: ["announcements"] });
      }
    });

    socket.on("timetable", () => {
      invalidatePrefixes(qc, TIMETABLE_KEYS);
    });

    return () => {
      socket.disconnect();
    };
  }, [qc, userId]);

  return <>{children}</>;
}
