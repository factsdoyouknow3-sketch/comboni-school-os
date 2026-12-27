import { createServer, type IncomingMessage, type ServerResponse } from "http";
import { Server, type Socket } from "socket.io";

/* ============================================================
   REALTIME PUSH SERVICE — Comboni School OS
   Port: 3003 (fixed — the gateway convention proxies
   /?XTransformPort=3003 here).
   - socket.io with path "/" exactly like examples/websocket/server.ts
     (the platform gateway convention — do not change).
   - Client handshake auth { token } validated against the main app's
     /api/auth/me (x-session-token header). Valid users join their
     own room `user:{id}` plus the school-wide room `school`.
   - Internal HTTP endpoint on the SAME port:
       POST /internal/broadcast  (x-realtime-secret) → { rooms, event, payload }
       GET  /health             → { ok, clients }
   ============================================================ */

const PORT = 3003;
const MAIN_APP = process.env.MAIN_APP_URL ?? "http://localhost:3000";
const DEFAULT_SECRET = "comboni-dev-realtime-secret";
const REALTIME_SECRET = process.env.REALTIME_SECRET ?? DEFAULT_SECRET;
if (!process.env.REALTIME_SECRET) {
  console.warn(
    "[realtime] WARNING: REALTIME_SECRET is not set — falling back to the sandbox default secret. Set REALTIME_SECRET in production.",
  );
}

const httpServer = createServer();
const io = new Server(httpServer, {
  // DO NOT change the path, it is used by Caddy to forward the request to the correct port
  path: "/",
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

/* ---------- auth: validate the handshake token against the main app ---------- */
async function validateToken(token: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(`${MAIN_APP}/api/auth/me`, {
      headers: { "x-session-token": token },
      signal: controller.signal,
    });
    if (!res.ok) return null; // non-OK → reject
    const data = (await res.json()) as { user?: { id?: string } };
    const id = data?.user?.id;
    return typeof id === "string" && id ? id : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

io.on("connection", (socket: Socket) => {
  const token = (socket.handshake.auth as { token?: unknown } | undefined)?.token;
  if (typeof token !== "string" || token.length === 0) {
    console.log(`[realtime] ${socket.id} rejected — no token in handshake auth`);
    socket.disconnect(true);
    return;
  }
  validateToken(token)
    .then((userId) => {
      if (!userId) {
        console.log(`[realtime] ${socket.id} rejected — token failed /api/auth/me validation`);
        socket.disconnect(true);
        return;
      }
      socket.join(`user:${userId}`);
      socket.join("school");
      console.log(`[realtime] ${socket.id} authenticated as user ${userId} (rooms user:${userId}, school)`);
    })
    .catch((err: unknown) => {
      // never let one bad handshake take the service down
      console.log(`[realtime] ${socket.id} handshake validation error: ${(err as Error)?.message ?? err}`);
      socket.disconnect(true);
    });
});

io.engine.on("connection_error", (err: unknown) => {
  console.log(`[realtime] engine connection_error: ${(err as { message?: string })?.message ?? err}`);
});

/* ---------- internal plain-HTTP endpoints on the same port ----------
   engine.io (path "/") intercepts every request on the server, so we
   take the request listener over: our routes are handled here and
   everything else is delegated to engine.io's own handler unchanged. */

function json(res: ServerResponse, status: number, body: object) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function readBody(req: IncomingMessage, limitBytes = 262_144): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(new Error("body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", (err) => reject(err));
  });
}

async function handleBroadcast(req: IncomingMessage, res: ServerResponse) {
  try {
    const secret = req.headers["x-realtime-secret"];
    if (secret !== REALTIME_SECRET) {
      json(res, 401, { error: "invalid x-realtime-secret" });
      return;
    }
    const raw = await readBody(req);
    let parsed: unknown;
    try {
      parsed = raw ? JSON.parse(raw) : null;
    } catch {
      json(res, 400, { error: "invalid JSON body" });
      return;
    }
    const body = (parsed ?? {}) as { rooms?: unknown; event?: unknown; payload?: unknown };
    const rooms = Array.isArray(body.rooms)
      ? body.rooms.filter((r): r is string => typeof r === "string" && r.length > 0)
      : [];
    const event = typeof body.event === "string" && body.event.length > 0 ? body.event : null;
    if (!event || rooms.length === 0) {
      json(res, 400, { error: "body must be { rooms: string[], event: string, payload?: object }" });
      return;
    }
    const payload =
      body.payload && typeof body.payload === "object" ? (body.payload as object) : undefined;
    for (const room of rooms) {
      io.to(room).emit(event, payload ?? {});
    }
    console.log(`[realtime] broadcast event="${event}" rooms=[${rooms.join(", ")}] delivered=${rooms.length}`);
    json(res, 200, { delivered: rooms.length });
  } catch (err: unknown) {
    // never crash on bad payloads
    console.log(`[realtime] broadcast handler error: ${(err as Error)?.message ?? err}`);
    try {
      json(res, 400, { error: "bad request" });
    } catch {
      /* response already sent — ignore */
    }
  }
}

function handleHealth(res: ServerResponse) {
  json(res, 200, { ok: true, clients: io.engine.clientsCount });
}

// engine.io's attach() replaced every existing "request" listener with its
// own (path "/" claims all URLs). We wrap it: internal routes stay plain
// HTTP, everything else is handed to engine.io untouched.
const engineHandlers = httpServer.listeners("request") as ((req: IncomingMessage, res: ServerResponse) => void)[];
httpServer.removeAllListeners("request");
httpServer.on("request", (req, res) => {
  const pathname = (req.url ?? "/").split("?")[0];
  if (pathname === "/internal/broadcast" && req.method === "POST") {
    void handleBroadcast(req, res);
  } else if (pathname === "/health" && req.method === "GET") {
    handleHealth(res);
  } else {
    for (const handler of engineHandlers) handler.call(httpServer, req, res);
  }
});

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log(`[realtime] socket.io realtime service listening on 0.0.0.0:${PORT} (path "/", gateway: /?XTransformPort=${PORT})`);
});

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("[realtime] Received SIGTERM signal, shutting down...");
  httpServer.close(() => {
    console.log("[realtime] server closed");
    process.exit(0);
  });
});
process.on("SIGINT", () => {
  console.log("[realtime] Received SIGINT signal, shutting down...");
  httpServer.close(() => {
    console.log("[realtime] server closed");
    process.exit(0);
  });
});
