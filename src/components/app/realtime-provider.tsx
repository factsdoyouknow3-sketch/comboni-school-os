"use client";

import { useEffect, type ReactNode } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { io, type Socket } from "socket.io-client";
import { getClientSessionToken } from "@/lib/store";

/* ============================================================
   REALTIME PROVIDER — Pusher (cloud) or socket.io (Z.ai preview).

   Connects ONLY when a client session token exists (every login
   flow stores it in sessionStorage and repeats it as
   x-session-token on API calls). No token → no connection: the app
   keeps running on its existing polling intervals, which stay on
   as the ultimate reconnect / missed-event fallback.

   Transport 1 — Pusher (Vercel + any cloud host): active when
   NEXT_PUBLIC_PUSHER_KEY + NEXT_PUBLIC_PUSHER_CLUSTER are baked in
   at build time. Subscribes to private-user:{id} + private-school;
   /api/pusher/auth signs each subscription after validating the
   session token (custom authorizer below).

   Transport 2 — legacy socket.io through the Z.ai platform gateway
   (io('/?XTransformPort=3003')), kept for the existing deployment.

   Events → react-query invalidations (prefix/predicate matched to
   the query keys the screens actually use):
     chat:message → ["chat…"] + ["bootstrap"]
     notif        → ["bootstrap"] + ["notifications"] (+ kind extras:
                    news → ["feed-news"]/["news"], announcement →
                    ["announcements"])
     timetable    → ["timetable…"] + ["teacher-timetable"] /
                    ["director-timetable"]
   On a REconnect (connect after a disconnect) everything above is
   invalidated at once — a full catch-up sweep.
   ============================================================ */

const PUSHER_KEY = process.env.NEXT_PUBLIC_PUSHER_KEY ?? process.env.NEXT_PUBLIC_PUSHER_APP_KEY;
const PUSHER_CLUSTER = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;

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

/** Bind the three realtime events to their invalidation handlers. */
function bindRealtimeEvents(
  channel: { bind: (event: string, handler: (payload: unknown) => void) => void },
  qc: QueryClient,
) {
  channel.bind("chat:message", () => {
    invalidatePrefixes(qc, CHAT_KEYS);
    void qc.invalidateQueries({ queryKey: ["bootstrap"] });
  });
  channel.bind("notif", (payload) => {
    const kind = (payload as { kind?: string } | null)?.kind;
    void qc.invalidateQueries({ queryKey: ["bootstrap"] });
    void qc.invalidateQueries({ queryKey: ["notifications"] });
    if (kind === "news") {
      void qc.invalidateQueries({ queryKey: ["news"] });
      void qc.invalidateQueries({ queryKey: ["feed-news"] });
    } else if (kind === "announcement") {
      void qc.invalidateQueries({ queryKey: ["announcements"] });
    }
  });
  channel.bind("timetable", () => {
    invalidatePrefixes(qc, TIMETABLE_KEYS);
  });
}

export function RealtimeProvider({ children, userId }: { children: ReactNode; userId: string }) {
  const qc = useQueryClient();

  useEffect(() => {
    const token = getClientSessionToken();
    if (!token) return; // no token → skip connecting entirely; polling carries the app

    /* ---------- Transport 1: Pusher (Vercel / cloud) ---------- */
    if (PUSHER_KEY && PUSHER_CLUSTER) {
      let disposed = false;
      let disconnect: (() => void) | undefined;

      void (async () => {
        try {
          const { default: Pusher } = await import("pusher-js");
          if (disposed) return;
          const pusher = new Pusher(PUSHER_KEY, {
            cluster: PUSHER_CLUSTER,
            authorizer: (channel: { name: string }) => ({
              authorize: (socketId: string, callback: (error: unknown, data: unknown) => void) => {
                fetch("/api/pusher/auth", {
                  method: "POST",
                  headers: { "Content-Type": "application/json", "x-session-token": token },
                  body: JSON.stringify({ socket_id: socketId, channel_name: channel.name }),
                })
                  .then(async (res) => {
                    if (!res.ok) throw new Error(`Channel authorization failed (${res.status})`);
                    return (await res.json()) as { auth: string };
                  })
                  .then((data) => callback(null, data))
                  .catch((err: unknown) => callback(err instanceof Error ? err : new Error("Channel authorization failed")));
              },
            }),
          });

          let hadConnection = false; // first connect is not a catch-up; later ones are
          pusher.connection.bind("connected", () => {
            if (hadConnection) {
              // reconnect catch-up — anything missed while offline comes in now
              invalidateRealtimeScopes(qc);
            }
            hadConnection = true;
          });

          bindRealtimeEvents(pusher.subscribe(`private-user:${userId}`), qc);
          bindRealtimeEvents(pusher.subscribe("private-school"), qc);

          disconnect = () => pusher.disconnect();
        } catch (err) {
          console.warn("[realtime] Pusher setup failed (falling back to polling):", err);
        }
      })();

      return () => {
        disposed = true;
        disconnect?.();
      };
    }

    /* ---------- Transport 2: legacy socket.io (Z.ai preview) ---------- */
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
      } else if (payload?.kind === "gallery") {
        void qc.invalidateQueries({ queryKey: ["gallery"] });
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
