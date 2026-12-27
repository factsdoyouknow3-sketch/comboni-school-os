/* ============================================================
   SMOKE TEST — realtime service on :3003
   Run while the service is up:   bun run smoke.ts
   (also implicitly requires the main app on :3000)

   Asserts:
   1. /health answers { ok, clients }
   2. a socket.io client with a REAL token connects and receives a
      broadcast pushed via POST /internal/broadcast to room user:{id}
      and to the school-wide room
   3. /internal/broadcast rejects a wrong x-realtime-secret (401)
   4. a socket.io client with an INVALID token is disconnected by the
      server after handshake validation fails
   ============================================================ */
import { io } from "socket.io-client";

const RT = "http://localhost:3003";
const MAIN = "http://localhost:3000";
const SECRET = process.env.REALTIME_SECRET ?? "comboni-dev-realtime-secret";

let failures = 0;
function check(name: string, pass: boolean, detail = "") {
  if (pass) {
    console.log(`PASS  ${name}${detail ? ` — ${detail}` : ""}`);
  } else {
    failures++;
    console.error(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function wait(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  /* 0. login with a real account to mint a session token */
  const loginRes = await fetch(`${MAIN}/api/auth/code-login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      role: "STUDENT",
      identifierName: "Dagim Dawit Darimo",
      accessCode: "STUDENT2026",
    }),
  });
  if (!loginRes.ok) throw new Error(`code-login failed: ${loginRes.status}`);
  const login = (await loginRes.json()) as { token: string; user: { id: string; displayName: string } };
  check("login mints a session token", typeof login.token === "string" && !!login.user?.id, `user ${login.user.id}`);

  /* 1. health */
  const healthRes = await fetch(`${RT}/health`);
  const health = (await healthRes.json()) as { ok?: boolean; clients?: number };
  check("GET /health → { ok: true, clients: n }", healthRes.ok && health.ok === true && typeof health.clients === "number", `clients=${health.clients}`);

  /* 2. connect with the real token, receive room broadcasts */
  const socket = io(RT, {
    transports: ["websocket", "polling"],
    forceNew: true,
    reconnection: false,
    timeout: 8000,
    auth: { token: login.token },
  });
  const connected = await new Promise<boolean>((resolve) => {
    socket.once("connect", () => resolve(true));
    socket.once("connect_error", (err: Error) => {
      console.error(`  connect_error: ${err.message}`);
      resolve(false);
    });
  });
  check("socket.io connect with a real token", connected, `sid=${socket.id ?? "n/a"}`);

  // give the server a beat to validate the handshake and join rooms
  await wait(900);

  const gotUserRoom = new Promise<boolean>((resolve) => {
    socket.once("chat:message", (payload: { conversationId?: string }) => {
      resolve(payload?.conversationId === "smoke-user-room");
    });
  });
  const bc1 = await fetch(`${RT}/internal/broadcast`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-realtime-secret": SECRET },
    body: JSON.stringify({ rooms: [`user:${login.user.id}`], event: "chat:message", payload: { conversationId: "smoke-user-room" } }),
  });
  const bc1Body = (await bc1.json()) as { delivered?: number };
  check("POST /internal/broadcast to user room accepted", bc1.ok && bc1Body.delivered === 1, `delivered=${bc1Body.delivered}`);
  check("client in room user:{id} receives chat:message broadcast", await Promise.race([gotUserRoom, wait(3000).then(() => false)]));

  const gotSchoolRoom = new Promise<boolean>((resolve) => {
    socket.once("timetable", (payload: { sectionId?: string }) => {
      resolve(payload?.sectionId === "smoke-section");
    });
  });
  const bc2 = await fetch(`${RT}/internal/broadcast`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-realtime-secret": SECRET },
    body: JSON.stringify({ rooms: ["school"], event: "timetable", payload: { sectionId: "smoke-section" } }),
  });
  const bc2Body = (await bc2.json()) as { delivered?: number };
  check("POST /internal/broadcast to school room accepted", bc2.ok && bc2Body.delivered === 1, `delivered=${bc2Body.delivered}`);
  check("client in room school receives timetable broadcast", await Promise.race([gotSchoolRoom, wait(3000).then(() => false)]));

  /* 3. wrong secret → 401 */
  const badSecret = await fetch(`${RT}/internal/broadcast`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-realtime-secret": "wrong-secret" },
    body: JSON.stringify({ rooms: ["school"], event: "timetable", payload: {} }),
  });
  check("POST /internal/broadcast with a wrong secret → 401", badSecret.status === 401);

  /* 4. invalid token → server disconnects the socket */
  const bad = io(RT, {
    transports: ["websocket", "polling"],
    forceNew: true,
    reconnection: false,
    timeout: 8000,
    auth: { token: "definitely-not-a-real-session-token" },
  });
  const badOutcome = await Promise.race([
    new Promise<"disconnected">((resolve) => {
      bad.once("disconnect", () => resolve("disconnected"));
    }),
    wait(6000).then(() => "timeout" as const),
  ]);
  check("socket with an invalid token is disconnected by the server", badOutcome === "disconnected");
  bad.close();

  /* 5. bad payload never crashes the service */
  const badPayload = await fetch(`${RT}/internal/broadcast`, {
    method: "POST",
    headers: { "Content-Type": "text/plain", "x-realtime-secret": SECRET },
    body: "this is not json",
  });
  check("POST /internal/broadcast with a non-JSON body → 400 (no crash)", badPayload.status === 400);
  const afterCrashCheck = await fetch(`${RT}/health`);
  check("service still healthy after bad payloads", afterCrashCheck.ok);

  socket.close();
  console.log(failures === 0 ? "\nSMOKE RESULT: ALL PASSED" : `\nSMOKE RESULT: ${failures} FAILURE(S)`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("SMOKE ERROR:", err);
  process.exit(1);
});
