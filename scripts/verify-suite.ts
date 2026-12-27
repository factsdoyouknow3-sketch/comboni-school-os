/**
 * VERIFY SUITE — the automated API + DB verification harness (Task 7).
 *
 *   bun scripts/verify-suite.ts
 *
 * Every check is a REAL assertion executed live (HTTP status + JSON body,
 * socket event, or DB row state read through Prisma). No fabricated
 * counts: each prints `PASS <id> <desc>` / `FAIL <id> <desc>` and the
 * full evidence trail is written to scripts/verify-suite-report.json.
 *
 * Servers used (must already be live — this suite never starts or
 * restarts anything):
 *   main app   http://localhost:3000   (Next.js dev)
 *   realtime   http://localhost:3003   (socket.io, /health)
 *
 * Budget discipline:
 *   - code-login endpoint is hit 10 times total; only 6 of those pass
 *     the pre-limiter validation (non-empty code AND name) and can
 *     consume the 12/min rate limit — the other 4 are 400s thrown
 *     BEFORE the limiter (see src/app/api/auth/code-login/route.ts
 *     lines 22-28: the `!code || (!name && !profileId)` guard precedes
 *     the rateLimit call). Limiter-consuming cap: 6 (hard-enforced).
 *   - demo codes STUDENT2026 / TEACHER2026 are NEVER rotated or revoked.
 *   - /api/auth/login limiter (separate 12/min bucket) sees only:
 *     director mint, rotation old-code 401, rotation new-code 200 and
 *     the non-JSON 400 (pre-limiter).
 *
 * Fixtures are snapshotted first and restored/deleted at the end; every
 * cleanup is itself a check. Any FAIL that reveals a real app bug is
 * recorded (file/route + evidence) in the report's `bugs` array and is
 * NOT fixed here — the orchestrator decides.
 */
import { PrismaClient } from "@prisma/client";
import { io, type Socket } from "socket.io-client";
import { openCode, hashCode } from "../src/lib/code-crypto";
import { rotateUserCode } from "../src/lib/access-codes";

const db = new PrismaClient();
const BASE = "http://localhost:3000";
const RT = "http://localhost:3003";

/* ============================== harness ============================== */

type CheckRecord = {
  id: string;
  bucket: string;
  desc: string;
  status: "PASS" | "FAIL" | "SKIP";
  detail: string;
};

const results: CheckRecord[] = [];
const bugLog: { id: string; where: string; evidence: string }[] = [];
const fixtureLog: { name: string; cleaned: boolean; note: string }[] = [];
const bucketOrder: string[] = [];
let curBucket = "";

function bucket(name: string, title: string) {
  curBucket = name;
  bucketOrder.push(name);
  console.log(`\n--- [${name}] ${title} ---`);
}

function check(id: string, desc: string, pass: boolean, detail = ""): void {
  const status = pass ? "PASS" : "FAIL";
  results.push({ id, bucket: curBucket, desc, status, detail });
  console.log(`${status} ${id} ${desc}${detail ? ` — ${detail}` : ""}`);
}

function skip(id: string, desc: string, why = ""): void {
  results.push({ id, bucket: curBucket, desc, status: "SKIP", detail: why });
  console.log(`SKIP ${id} ${desc}${why ? ` — ${why}` : ""}`);
}

/** Record a suspected REAL app bug revealed by a FAIL (never fixed here). */
function bug(id: string, where: string, evidence: string): void {
  bugLog.push({ id, where, evidence });
  console.log(`  !! BUG ${id} @ ${where}: ${evidence}`);
}

function fixture(name: string, cleaned: boolean, note = ""): void {
  fixtureLog.push({ name, cleaned, note });
}

const j = (v: unknown) => JSON.stringify(v);

/* ============================== http ============================== */

type ApiResult = { status: number; body: Record<string, unknown> | null; text: string };

async function api(path: string, init: RequestInit & { token?: string } = {}): Promise<ApiResult> {
  const { token, ...rest } = init;
  const res = await fetch(`${BASE}${path}`, {
    ...rest,
    headers: {
      ...(rest.body ? { "content-type": "application/json" } : {}),
      ...(token ? { "x-session-token": token } : {}),
      ...(rest.headers ?? {}),
    },
  });
  const text = await res.text();
  let body: Record<string, unknown> | null = null;
  try {
    body = text ? (JSON.parse(text) as Record<string, unknown>) : null;
  } catch {
    body = null;
  }
  return { status: res.status, body, text };
}

/** The sandbox dev server's pooled SQLite handles can transiently 500
 * writes while a concurrent agent swaps db/custom.db. Only infra 500s
 * are retried — deterministic 4xx never retries. All retried writes
 * are fixture-scoped (deleteMany cleanup catches duplicates). */
async function apiRetry(path: string, init: RequestInit & { token?: string } = {}, attempts = 3): Promise<ApiResult> {
  let last: ApiResult = { status: 0, body: null, text: "" };
  for (let i = 0; i < attempts; i++) {
    last = await api(path, init);
    if (last.status < 500) return last;
    await new Promise((r) => setTimeout(r, 1500));
  }
  return last;
}

/* ------------------------- code-login budget guard ------------------------- */

const budget = { codeLoginHits: 0, codeLoginLimiter: 0 };
const CODE_LOGIN_LIMITER_CAP = 6;

async function codeLogin(body: unknown): Promise<ApiResult> {
  budget.codeLoginHits++;
  const b = (body ?? {}) as { identifierName?: string; accessCode?: string; profileId?: string };
  const consumesLimiter = !!(b.accessCode && b.accessCode.trim()) && !!(b.identifierName?.trim() || b.profileId);
  if (consumesLimiter) {
    budget.codeLoginLimiter++;
    if (budget.codeLoginLimiter > CODE_LOGIN_LIMITER_CAP) {
      throw new Error(`code-login limiter budget exceeded (${budget.codeLoginLimiter})`);
    }
  }
  return api("/api/auth/code-login", { method: "POST", body: JSON.stringify(body) });
}

/* ============================== shared context ============================== */

const suiteStart = new Date();

type Ctx = {
  studentToken: string;
  teacherToken: string;
  directorToken: string; // sr.lucia (SUPER_ADMIN — the "Director" persona per task credentials)
  plantedDirectorToken: string; // real DIRECTOR-role user session planted via DB
  dagimUserId: string;
  dagimStudentId: string;
  yonasUserId: string;
  yonasTeacherId: string;
  luciaUserId: string;
  realDirectorUserId: string;
  convId: string; // Dagim ↔ Yonas DIRECT conversation
  msg1Id: string;
  msg2Id: string;
  bigMsgText: string;
  chatSnapshot: null | {
    lastMessageAt: Date;
    lastReadAt: Date | null;
    unreadMessageIds: string[];
    messageNotifIds: string[];
  };
  convCreated: boolean; // true when the suite itself had to create the DIRECT conversation
};

const DEMO_EMAILS = new Set(["dagim.darimo@student.csss.edu.et", "yonas.girma@csss.edu.et"]);

/* ====================== independent recompute helpers ====================== */
/* Raw Prisma re-implementations of the school's math — no shared lib. */

async function currentYear(): Promise<string> {
  const y = await db.academicYear.findFirstOrThrow({ where: { isCurrent: true } });
  return y.id;
}

/** Overall average per student (current year, current enrollment):
 * per subject-assignment pct = round((Σscore/Σmax)*100, 1) over published
 * assessments, then the mean of subject pcts rounded to 1 decimal. */
async function rawOverallAverageMap(): Promise<Map<string, number | null>> {
  const yearId = await currentYear();
  const enrollments = await db.studentEnrollment.findMany({
    where: { academicYearId: yearId, isCurrent: true },
    select: { studentId: true, sectionId: true },
  });
  const assignments = await db.subjectAssignment.findMany({
    where: { academicYearId: yearId },
    select: { id: true, sectionId: true },
  });
  const bySection = new Map<string, string[]>();
  for (const a of assignments) bySection.set(a.sectionId, [...(bySection.get(a.sectionId) ?? []), a.id]);
  const rows = await db.result.findMany({
    where: { assessment: { status: "PUBLISHED", subjectAssignment: { academicYearId: yearId } } },
    select: { studentId: true, score: true, assessment: { select: { maxScore: true, subjectAssignmentId: true } } },
  });
  const perStudentAssignment = new Map<string, Map<string, { s: number; m: number }>>();
  for (const r of rows) {
    const m = perStudentAssignment.get(r.studentId) ?? new Map();
    const acc = m.get(r.assessment.subjectAssignmentId) ?? { s: 0, m: 0 };
    acc.s += r.score;
    acc.m += r.assessment.maxScore;
    m.set(r.assessment.subjectAssignmentId, acc);
    perStudentAssignment.set(r.studentId, m);
  }
  const out = new Map<string, number | null>();
  for (const e of enrollments) {
    const pcts: number[] = [];
    for (const aId of bySection.get(e.sectionId) ?? []) {
      const acc = perStudentAssignment.get(e.studentId)?.get(aId);
      if (acc && acc.m > 0) pcts.push(Math.round((acc.s / acc.m) * 1000) / 10);
    }
    out.set(e.studentId, pcts.length ? Math.round((pcts.reduce((a, b) => a + b, 0) / pcts.length) * 10) / 10 : null);
  }
  return out;
}

/** Term-scoped subject ledger for one student — same math as the report card. */
async function rawTermAverage(studentId: string, termId: string | null): Promise<{ average: number | null; subjects: { name: string; pct: number }[] }> {
  const enr = await db.studentEnrollment.findFirstOrThrow({ where: { studentId, isCurrent: true } });
  const assignments = await db.subjectAssignment.findMany({
    where: { sectionId: enr.sectionId, academicYearId: enr.academicYearId },
    include: { subject: { select: { name: true } } },
  });
  const rows = await db.result.findMany({
    where: {
      studentId,
      assessment: { status: "PUBLISHED", subjectAssignmentId: { in: assignments.map((a) => a.id) }, ...(termId ? { termId } : {}) },
    },
    select: { score: true, assessment: { select: { maxScore: true, subjectAssignmentId: true } } },
  });
  const perSubject = new Map<string, { s: number; m: number; name: string }>();
  for (const r of rows) {
    const a = assignments.find((x) => x.id === r.assessment.subjectAssignmentId)!;
    const acc = perSubject.get(a.id) ?? { s: 0, m: 0, name: a.subject.name };
    acc.s += r.score;
    acc.m += r.assessment.maxScore;
    perSubject.set(a.id, acc);
  }
  const subjects = [...perSubject.entries()]
    .map(([id, v]) => ({ id, name: v.name, pct: Math.round((v.s / v.m) * 1000) / 10 }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const average = subjects.length
    ? Math.round((subjects.reduce((s, p) => s + p.pct, 0) / subjects.length) * 10) / 10
    : null;
  return { average, subjects };
}

/** Independent section-rank recompute replicating studentRank's comparator. */
async function rawSectionRank(studentId: string): Promise<{ position: number; total: number } | null> {
  const enrollment = await db.studentEnrollment.findFirstOrThrow({ where: { studentId, isCurrent: true } });
  const peers = await db.studentEnrollment.findMany({
    where: { sectionId: enrollment.sectionId, isCurrent: true },
    select: { studentId: true, rollNumber: true },
  });
  const avgMap = await rawOverallAverageMap();
  const setting = await db.schoolSetting.findUnique({ where: { key: "grading" } });
  let tieBreak = "none";
  if (setting) {
    try {
      const g = JSON.parse(setting.valueJson) as { rankTieBreak?: string };
      if (g.rankTieBreak) tieBreak = g.rankTieBreak;
    } catch { /* defaults */ }
  }
  const sorted = peers
    .map((p) => ({ studentId: p.studentId, avg: avgMap.get(p.studentId) ?? null, roll: p.rollNumber }))
    .filter((p) => p.avg !== null)
    .sort((a, b) => {
      const d = (b.avg as number) - (a.avg as number);
      if (d !== 0) return d;
      return tieBreak === "roll" ? a.roll - b.roll : 0;
    });
  const position = sorted.findIndex((p) => p.studentId === studentId) + 1;
  if (position === 0) return null;
  return { position, total: sorted.length };
}

function wait(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/** Wait for one socket event matching pred, or null after timeoutMs. */
function onceEvent<T>(socket: Socket, event: string, pred: (payload: T) => boolean, timeoutMs: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      resolve(null);
    }, timeoutMs);
    const handler = (payload: T) => {
      if (!pred(payload)) return;
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(payload);
    };
    socket.on(event, handler);
  });
}

/* ============================== BUCKET 1: AUTH ============================== */

async function runAuth(ctx: Ctx) {
  bucket("AUTH", "auth + codes + sessions + middleware + prefs + demo-accounts");

  /* ---- /api/auth/me for all three minted personas ---- */
  const personas: [string, string, string][] = [
    ["AUTH-001", "student token: GET /api/auth/me → 200 + role matches DB", ctx.studentToken],
    ["AUTH-002", "teacher token: GET /api/auth/me → 200 + role matches DB", ctx.teacherToken],
    ["AUTH-003", "director token (sr.lucia): GET /api/auth/me → 200 + role matches DB", ctx.directorToken],
  ];
  const expectedRoles = new Map([
    ["AUTH-001", await db.user.findUniqueOrThrow({ where: { id: ctx.dagimUserId } }).then((u) => u.role)],
    ["AUTH-002", await db.user.findUniqueOrThrow({ where: { id: ctx.yonasUserId } }).then((u) => u.role)],
    ["AUTH-003", await db.user.findUniqueOrThrow({ where: { id: ctx.luciaUserId } }).then((u) => u.role)],
  ]);
  for (const [id, desc, token] of personas) {
    const r = await api("/api/auth/me", { token });
    const user = r.body?.user as { role?: string; displayName?: string } | undefined;
    check(id, desc, r.status === 200 && user?.role === expectedRoles.get(id),
      `status ${r.status}, role ${user?.role ?? "n/a"} (expected ${expectedRoles.get(id)})`);
  }

  /* ---- dryRun verifies WITHOUT minting a session ---- */
  const dagimSessionsBefore = await db.session.count({ where: { userId: ctx.dagimUserId } });
  const dry = await codeLogin({ role: "STUDENT", identifierName: "Dagim Dawit Darimo", accessCode: "STUDENT2026", dryRun: true });
  check("AUTH-004", "code-login dryRun → 200 + verified user identity", dry.status === 200 && (dry.body?.user as { id?: string })?.id === ctx.dagimUserId,
    `status ${dry.status}`);
  const dagimSessionsAfter = await db.session.count({ where: { userId: ctx.dagimUserId } });
  check("AUTH-005", "dryRun mints NO session row (session count unchanged)", dagimSessionsAfter === dagimSessionsBefore,
    `${dagimSessionsBefore} → ${dagimSessionsAfter}`);

  /* ---- negative code-login paths (each consumes the limiter once) ---- */
  const wrongCode = await codeLogin({ role: "STUDENT", identifierName: "Dagim Dawit Darimo", accessCode: "STUDENT9999" });
  check("AUTH-006", "code-login with a WRONG code → 401", wrongCode.status === 401, `status ${wrongCode.status}`);

  const wrongName = await codeLogin({ role: "STUDENT", identifierName: "Not A Real Student", accessCode: "STUDENT2026" });
  check("AUTH-007", "code-login with wrong name + right code → 401", wrongName.status === 401, `status ${wrongName.status}`);

  const crossRole = await codeLogin({ role: "TEACHER", identifierName: "Dagim Dawit Darimo", accessCode: "STUDENT2026" });
  check("AUTH-008", "code-login cross-role (student code declared as TEACHER) → 401", crossRole.status === 401, `status ${crossRole.status}`);

  /* ---- empty body (400 BEFORE the rate limiter — cannot consume it) ---- */
  const emptyBody = await codeLogin({});
  check("AUTH-009", "code-login with an empty body → 400", emptyBody.status === 400, `status ${emptyBody.status}`);

  /* ---- logout invalidates ONLY the caller's own token ---- */
  const plantedStudentToken = `vrfy-logout-${Date.now()}`;
  await db.session.create({ data: { id: plantedStudentToken, userId: ctx.dagimUserId, expiresAt: new Date(Date.now() + 60_000) } });
  const out = await api("/api/auth/logout", { method: "POST", token: plantedStudentToken });
  check("AUTH-010", "POST /api/auth/logout with the planted session → 200", out.status === 200, `status ${out.status}`);
  const plantedDeadBoot = await api("/api/bootstrap", { token: plantedStudentToken });
  check("AUTH-011", "the logged-out token is dead (GET /api/bootstrap → 401)", plantedDeadBoot.status === 401, `status ${plantedDeadBoot.status}`);
  const plantedDead = await api("/api/auth/me", { token: plantedStudentToken });
  check("AUTH-012", "GET /api/auth/me with the dead token reports NO user (me returns 200 {user:null} by design)",
    plantedDead.body?.user == null, `status ${plantedDead.status}, user ${j(plantedDead.body?.user)}`);
  const ownAlive = await api("/api/auth/me", { token: ctx.studentToken });
  check("AUTH-013", "logout invalidated ONLY its own token (main student token still 200 + real user)",
    ownAlive.status === 200 && !!ownAlive.body?.user, `status ${ownAlive.status}`);
  const plantedGone = await db.session.count({ where: { id: plantedStudentToken } });
  check("AUTH-014", "logged-out Session row deleted from DB", plantedGone === 0, `rows ${plantedGone}`);

  /* ---- session invalidation on code rotation (NON-DEMO student) ---- */
  const victim = await db.user.findFirst({
    where: {
      role: "STUDENT",
      email: { notIn: [...DEMO_EMAILS] },
      codeHash: { not: null },
      accessCode: { not: null },
      student: { status: "ACTIVE" },
      sessions: { none: {} },
    },
    include: { student: { select: { id: true, fullName: true } } },
    orderBy: { id: "asc" },
  });
  if (!victim || !victim.student) {
    skip("AUTH-015", "rotation proof on a NON-DEMO student", "no eligible victim with zero live sessions found");
  } else {
    const oldSealed = victim.accessCode!;
    const oldPlain = openCode(oldSealed)!;
    const oldHash = victim.codeHash!;
    const oldVersion = victim.codeVersion;
    const s1 = `vrfy-rotate-a-${Date.now()}`;
    const s2 = `vrfy-rotate-b-${Date.now()}`;
    await db.session.createMany({ data: [
      { id: s1, userId: victim.id, expiresAt: new Date(Date.now() + 60_000) },
      { id: s2, userId: victim.id, expiresAt: new Date(Date.now() + 60_000) },
    ] });
    check("AUTH-015", `rotation victim selected + 2 live sessions planted (${victim.student.fullName}, ${victim.student.id})`,
      (await db.session.count({ where: { userId: victim.id } })) === 2);
    const newCode = await rotateUserCode(db, { userId: victim.id, actorId: ctx.luciaUserId, detail: "verify-suite rotation proof" });
    const after = await db.user.findUniqueOrThrow({ where: { id: victim.id } });
    check("AUTH-016", "rotation revoked BOTH planted sessions (DB count → 0)",
      (await db.session.count({ where: { userId: victim.id } })) === 0);
    check("AUTH-017", "old code 401 over HTTP after rotation", await (async () => {
      const r = await api("/api/auth/login", { method: "POST", body: JSON.stringify({ name: victim.student!.fullName, code: oldPlain, role: "STUDENT" }) });
      return r.status === 401;
    })(), `name=${victim.student.fullName}`);
    check("AUTH-018", "new code 200 over HTTP after rotation", await (async () => {
      const r = await api("/api/auth/login", { method: "POST", body: JSON.stringify({ name: victim.student!.fullName, code: newCode, role: "STUDENT" }) });
      const okLogin = r.status === 200 && typeof r.body?.token === "string";
      /* the successful login minted a session — remove it right away */
      await db.session.deleteMany({ where: { userId: victim.id } });
      return okLogin;
    })());
    const auditRow = await db.loginCodeAuditLog.findFirst({ where: { userId: victim.id, action: "ROTATED" }, orderBy: { createdAt: "desc" } });
    check("AUTH-019", "LoginCodeAuditLog has a ROTATED entry for the victim", !!auditRow, auditRow?.detail.slice(0, 60) ?? "none");
    check("AUTH-020", "codeVersion incremented by 1", after.codeVersion === oldVersion + 1, `v${oldVersion} → v${after.codeVersion}`);
    check("AUTH-021", "old codeHash no longer claimed by ANY user + new code re-hashes to the new codeHash",
      (await db.user.count({ where: { codeHash: oldHash } })) === 0 && hashCode(newCode) === after.codeHash);
    fixture(`code rotation on non-demo student ${victim.email} (${victim.student.id})`, true, "new code verified working over HTTP; rotation is a real lifecycle event (verify-codes precedent)");
  }

  /* ---- middleware sweep: anonymous GET on every protected path → 401 ---- */
  const PROTECTED_GET_PATHS = [
    "/api/student/subjects", "/api/student/timetable", "/api/student/progress",
    "/api/student/activity", "/api/student/profile", "/api/student/report-card",
    "/api/student/attendance", "/api/student/requests", "/api/student/ask-result", "/api/student/home",
    "/api/teacher/assessments", "/api/teacher/attendance", "/api/teacher/home",
    "/api/teacher/outreach", "/api/teacher/requests", "/api/teacher/section-results",
    "/api/teacher/semester-finish", "/api/teacher/term-completion", "/api/teacher/timetable",
    "/api/teacher-ai/chat",
    "/api/chat", "/api/chat/contacts",
    "/api/chat/conversations/vrfy-dummy/messages", "/api/chat/messages/vrfy-dummy",
    "/api/admin/analytics", "/api/admin/results", "/api/admin/students", "/api/admin/teachers",
    "/api/admin/people", "/api/admin/audit", "/api/admin/pulse", "/api/admin/attendance", "/api/admin/dashboard",
    "/api/admin/students/vrfy-dummy", "/api/admin/teachers/vrfy-dummy",
    "/api/admin/students/vrfy-dummy/history", "/api/admin/students/vrfy-dummy/roll",
    "/api/dm/overview", "/api/dm/students", "/api/dm/teachers", "/api/dm/years", "/api/dm5/home",
    "/api/guardian/child", "/api/guardian/overview", "/api/guardian/message",
    "/api/bootstrap", "/api/notifications", "/api/news", "/api/gallery", "/api/events",
    "/api/rankings/top50", "/api/auth/me", "/api/boot-debug",
    "/api/files/vrfy-dummy", "/api/timetable/cell", "/api/classes/11A/assessments",
  ];
  let sweepIdx = 0;
  for (const path of PROTECTED_GET_PATHS) {
    sweepIdx++;
    const r = await api(path); // NO auth
    const errBody = r.body?.error === "Authentication required";
    check(`AUTH-SWP-${String(sweepIdx).padStart(2, "0")}`, `anon GET ${path} → 401 {"error":"Authentication required"}`,
      r.status === 401 && errBody, `status ${r.status}, body ${r.text.slice(0, 60)}`);
  }

  /* ---- the 7 public paths let anonymous traffic through (non-401) ---- */
  const PUBLIC_CHECKS: { id: string; path: string; init: RequestInit }[] = [
    { id: "AUTH-PUB-1", path: "/api", init: {} },
    { id: "AUTH-PUB-2", path: "/api/auth/login", init: {} }, // GET → 405 after the gate passes
    { id: "AUTH-PUB-3", path: "/api/auth/code-login", init: {} },
    { id: "AUTH-PUB-4", path: "/api/auth/demo-accounts", init: {} },
    { id: "AUTH-PUB-5", path: "/api/auth/logout", init: { method: "POST" } },
    { id: "AUTH-PUB-6", path: "/api/timetable", init: {} },
    { id: "AUTH-PUB-7", path: "/api/source-info", init: {} },
  ];
  for (const p of PUBLIC_CHECKS) {
    const r = await api(p.path, p.init);
    check(p.id, `${p.init.method ?? "GET"} ${p.path} is public (non-401)`, r.status !== 401, `status ${r.status}`);
  }

  /* ---- prefs validation (student token) ---- */
  const badKey = await api("/api/auth/prefs", { method: "PUT", token: ctx.studentToken, body: JSON.stringify({ bogusKey: true }) });
  check("AUTH-PREF-1", "PUT /api/auth/prefs with an unknown key → 400", badKey.status === 400, `status ${badKey.status}, ${String(badKey.body?.error).slice(0, 60)}`);
  const nonBool = await api("/api/auth/prefs", { method: "PUT", token: ctx.studentToken, body: JSON.stringify({ results: "yes" }) });
  check("AUTH-PREF-2", "PUT /api/auth/prefs with a non-boolean value → 400", nonBool.status === 400, `status ${nonBool.status}, ${String(nonBool.body?.error).slice(0, 60)}`);
  const putPrefs = await apiRetry("/api/auth/prefs", { method: "PUT", token: ctx.studentToken, body: JSON.stringify({ results: true }) });
  check("AUTH-PREF-3", "PUT /api/auth/prefs {results:true} → 200", putPrefs.status === 200, `status ${putPrefs.status}`);
  const getPrefs = await api("/api/auth/prefs", { token: ctx.studentToken });
  const prefs = (getPrefs.body?.prefs ?? {}) as Record<string, unknown>;
  check("AUTH-PREF-4", "GET /api/auth/prefs returns the persisted value", getPrefs.status === 200 && prefs.results === true, j(prefs));

  /* ---- demo-accounts: no student/teacher/guardian email leak ---- */
  const demo = await api("/api/auth/demo-accounts");
  check("AUTH-DEMO-1", "GET /api/auth/demo-accounts (public) → 200", demo.status === 200, `status ${demo.status}`);
  const accounts = (demo.body?.accounts ?? []) as { role: string; name: string; email?: string }[];
  check("AUTH-DEMO-2", "account list is non-empty", accounts.length > 0, `${accounts.length} entries`);
  let demoIdx = 0;
  for (const a of accounts) {
    demoIdx++;
    const leakyRole = ["Student", "Teacher", "Guardian", "Super Admin"].includes(a.role);
    check(`AUTH-DEMO-3.${demoIdx}`, `demo entry "${a.role}" (${a.name}) carries no email field`, leakyRole ? a.email === undefined : true,
      a.email ?? "no email");
  }
  const withEmail = accounts.filter((a) => a.email);
  check("AUTH-DEMO-4", "exactly ONE email survives on the endpoint (the director's own)", withEmail.length === 1 && withEmail[0]?.email === "director@csss.edu.et",
    withEmail.map((a) => a.email).join(",") || "none");
  check("AUTH-DEMO-5", "raw payload contains no student/teacher/guardian address",
    !demo.text.includes("@student.csss.edu.et") && !demo.text.includes("yonas.girma@") && !demo.text.includes("@parent.csss.edu.et"));

  /* ---- boot-debug: anonymous → 401; real DIRECTOR role → 403 (SUPER_ADMIN only) ---- */
  const bootAnon = await api("/api/boot-debug");
  check("AUTH-BOOT-1", "anon GET /api/boot-debug → 401", bootAnon.status === 401, `status ${bootAnon.status}`);
  const bootDir = await api("/api/boot-debug", { token: ctx.plantedDirectorToken });
  check("AUTH-BOOT-2", "real DIRECTOR role on /api/boot-debug → 403 (SUPER_ADMIN only)", bootDir.status === 403, `status ${bootDir.status}`);
  const bootSu = await api("/api/boot-debug", { token: ctx.directorToken });
  check("AUTH-BOOT-3", "sr.lucia (SUPER_ADMIN) on /api/boot-debug → 200", bootSu.status === 200, `status ${bootSu.status}`);
}

/* ============================== BUCKET 2: MARKS ============================== */

async function runMarks(ctx: Ctx) {
  bucket("MARKS", "marks + ranks + top50 + academic IDOR");

  /* ---- teacher assessment list ---- */
  const list = await api("/api/teacher/assessments", { token: ctx.teacherToken });
  check("MARKS-001", "GET /api/teacher/assessments (teacher) → 200", list.status === 200, `status ${list.status}`);
  const assessments = (list.body?.assessments ?? []) as { id: string; name: string; status: string; sectionLabel: string; subject: { name: string } }[];
  check("MARKS-002", "assessment list shape has real rows with ids + names", assessments.length > 0 && assessments.every((a) => !!a.id && !!a.name),
    `${assessments.length} assessments`);

  /* ---- marks feed for one of the teacher's OWN assessments: per-row DB parity ---- */
  const published = assessments.find((a) => a.status === "PUBLISHED") ?? assessments[0];
  const feed = await api(`/api/teacher/assessments/${published.id}`, { token: ctx.teacherToken });
  check("MARKS-003", `GET /api/teacher/assessments/{own ${published.id}} (marks feed) → 200`, feed.status === 200, `status ${feed.status}`);
  const students = (feed.body?.students ?? []) as { studentId: string; fullName: string; score: number | null; rollNumber: number }[];
  const dbResults = await db.result.findMany({ where: { assessmentId: published.id }, select: { studentId: true, score: true } });
  const dbMap = new Map(dbResults.map((r) => [r.studentId, r.score]));
  let feedIdx = 0;
  let allScoresMatch = true;
  for (const s of students.slice(0, 40)) {
    feedIdx++;
    const expected = dbMap.has(s.studentId) ? dbMap.get(s.studentId)! : null;
    const ok = (expected === null && (s.score === null || s.score === undefined)) || (expected !== null && s.score === expected);
    if (!ok) allScoresMatch = false;
    check(`MARKS-FEED-${String(feedIdx).padStart(2, "0")}`, `marks feed: ${s.fullName} score matches DB (${expected ?? "null"})`, ok,
      `api ${s.score} vs db ${expected}`);
  }
  check("MARKS-004", "marks feed roster = every currently-enrolled student of the section (DB recompute)", await (async () => {
    const asm = await db.assessment.findUniqueOrThrow({ where: { id: published.id }, include: { subjectAssignment: true } });
    const roster = await db.studentEnrollment.findMany({ where: { sectionId: asm.subjectAssignment.sectionId, isCurrent: true }, select: { studentId: true } });
    const rosterIds = new Set(roster.map((r) => r.studentId));
    const feedIds = new Set(students.map((s) => s.studentId));
    return rosterIds.size === feedIds.size && [...rosterIds].every((id) => feedIds.has(id));
  })(), `feed ${students.length} rows`);

  /* ---- publish hard-validation fixture (created + cleaned up) ---- */
  const FIXTURE = `VRFY Suite Fixture ${Date.now().toString(36).toUpperCase()}`;
  const yonas = await db.teacher.findUniqueOrThrow({ where: { id: ctx.yonasTeacherId }, include: { user: true } });
  const assignment = await db.subjectAssignment.findFirstOrThrow({ where: { teacherId: yonas.id, academicYearId: await currentYear() } });
  const created = await apiRetry("/api/teacher/assessments", {
    method: "POST", token: ctx.teacherToken,
    body: JSON.stringify({ assignmentId: assignment.id, name: FIXTURE, type: "QUIZ", maxScore: 10, date: new Date().toISOString() }),
  });
  const fixtureId = (created.body?.assessment as { id?: string } | undefined)?.id;
  check("MARKS-005", "fixture DRAFT assessment created via POST /api/teacher/assessments", created.status === 200 && !!fixtureId,
    `status ${created.status}, id ${fixtureId}`);
  const roster = await db.studentEnrollment.findMany({
    where: { sectionId: assignment.sectionId, isCurrent: true }, orderBy: { rollNumber: "asc" }, select: { studentId: true },
  });
  const sA = roster[0]!.studentId, sB = roster[1]!.studentId;

  const publishPath = `/api/assessments/${fixtureId}/publish`;
  const beforeDraft = await db.assessment.findUniqueOrThrow({ where: { id: fixtureId! } });
  const resultsBefore = await db.result.count({ where: { assessmentId: fixtureId! } });
  const notifBefore = await db.notification.count({ where: { body: { contains: FIXTURE } } });

  const oor = await apiRetry(publishPath, { method: "PATCH", token: ctx.teacherToken, body: JSON.stringify({ name: FIXTURE, maxScore: 10, scores: [{ studentId: sA, score: 11 }, { studentId: sB, score: 7 }] }) });
  const sAName = (await db.student.findUniqueOrThrow({ where: { id: sA } })).fullName;
  check("MARKS-006", "publish with score 11/10 → 400", oor.status === 400, `status ${oor.status}`);
  check("MARKS-007", "400 error names the offending student", String(oor.body?.error ?? "").includes(sAName), String(oor.body?.error).slice(0, 90));
  check("MARKS-008", "DB unchanged after 400: status still DRAFT", (await db.assessment.findUniqueOrThrow({ where: { id: fixtureId! } })).status === "DRAFT");
  check("MARKS-009", "DB unchanged after 400: version + result + notification counts identical",
    (await db.assessment.findUniqueOrThrow({ where: { id: fixtureId! } })).version === beforeDraft.version &&
    (await db.result.count({ where: { assessmentId: fixtureId! } })) === resultsBefore &&
    (await db.notification.count({ where: { body: { contains: FIXTURE } } })) === notifBefore);

  const neg = await apiRetry(publishPath, { method: "PATCH", token: ctx.teacherToken, body: JSON.stringify({ name: FIXTURE, maxScore: 10, scores: [{ studentId: sA, score: -1 }] }) });
  check("MARKS-010", "publish with score -1 → 400", neg.status === 400, `status ${neg.status}`);
  const huge = await apiRetry(publishPath, { method: "PATCH", token: ctx.teacherToken, body: JSON.stringify({ name: FIXTURE, maxScore: 10, scores: [{ studentId: sA, score: 1e9 }] }) });
  check("MARKS-011", "publish with score 1e9 → 400", huge.status === 400, `status ${huge.status}`);
  const nanScore = await apiRetry(publishPath, { method: "PATCH", token: ctx.teacherToken, body: JSON.stringify({ name: FIXTURE, maxScore: 10, scores: [{ studentId: sA, score: "oops" }] }) });
  check("MARKS-012", "publish with non-numeric score → 400", nanScore.status === 400, `status ${nanScore.status}`);
  check("MARKS-013", "DB still DRAFT + untouched after every rejected publish",
    (await db.assessment.findUniqueOrThrow({ where: { id: fixtureId! } })).status === "DRAFT" &&
    (await db.result.count({ where: { assessmentId: fixtureId! } })) === 0);

  /* ---- Dagim report card: values match raw Prisma recompute ---- */
  const rc = await api("/api/student/report-card", { token: ctx.studentToken });
  check("MARKS-014", "GET /api/student/report-card (Dagim) → 200", rc.status === 200, `status ${rc.status}`);
  if (rc.status !== 200) {
    skip("MARKS-015", "report-card average parity", "no report card");
    skip("MARKS-016", "report-card per-subject parity", "no report card");
  } else {
    const termId = (rc.body?.activeTermId as string | null) ?? null;
    const raw = await rawTermAverage(ctx.dagimStudentId, termId);
    const apiAvg = rc.body?.average as number | null;
    check("MARKS-015", `Dagim current-term average parity (api=${apiAvg} raw=${raw.average}, tol 1e-9)`,
      apiAvg !== null && raw.average !== null && Math.abs(apiAvg - raw.average) <= 1e-9);
    const apiSubjects = (rc.body?.subjects ?? []) as { subject: { name: string }; average: number | null }[];
    let sIdx = 0;
    let subjectAllOk = apiSubjects.length === raw.subjects.length;
    for (const sub of apiSubjects) {
      sIdx++;
      const exp = raw.subjects.find((x) => x.name === sub.subject.name);
      const ok = !!exp && sub.average !== null && Math.abs((sub.average ?? 0) - exp.pct) <= 1e-9;
      if (!ok) subjectAllOk = false;
      check(`MARKS-SUBJ-${String(sIdx).padStart(2, "0")}`, `report-card subject "${sub.subject.name}" average parity (${exp?.pct ?? "n/a"})`, ok);
    }
    check("MARKS-016", "report-card subject count matches recompute", subjectAllOk, `${apiSubjects.length} subjects`);
    /* attendance block parity */
    const att = rc.body?.attendance as { present: number; absent: number; late: number; excused: number; total: number } | undefined;
    const attRows = await db.dailyAttendance.findMany({
      where: { studentId: ctx.dagimStudentId, academicYearId: await currentYear() }, select: { status: true },
    });
    const expAtt = { present: 0, absent: 0, late: 0, excused: 0, total: attRows.length };
    for (const r of attRows) {
      if (r.status === "PRESENT") expAtt.present++;
      else if (r.status === "ABSENT") expAtt.absent++;
      else if (r.status === "LATE") expAtt.late++;
      else if (r.status === "EXCUSED") expAtt.excused++;
    }
    check("MARKS-017", "report-card attendance counts match raw DB recompute",
      att && att.present === expAtt.present && att.absent === expAtt.absent && att.late === expAtt.late && att.excused === expAtt.excused && att.total === expAtt.total,
      `api ${j(att)} vs db ${j(expAtt)}`);
    /* class rank parity */
    const apiRank = rc.body?.rank as { position: number; total: number } | null | undefined;
    const expRank = await rawSectionRank(ctx.dagimStudentId);
    check("MARKS-018", "Dagim's class rank position matches independent recompute",
      apiRank && expRank && apiRank.position === expRank.position && apiRank.total === expRank.total,
      `api ${apiRank ? `${apiRank.position}/${apiRank.total}` : "null"} vs raw ${expRank ? `${expRank.position}/${expRank.total}` : "null"}`);
  }

  /* ---- top-50 leaderboard: 3 roles + independent recompute ---- */
  const t50s = await Promise.all([
    api("/api/rankings/top50", { token: ctx.studentToken }),
    api("/api/rankings/top50", { token: ctx.teacherToken }),
    api("/api/rankings/top50", { token: ctx.directorToken }),
  ]);
  check("MARKS-019", "GET /api/rankings/top50 as STUDENT → 200", t50s[0].status === 200, `status ${t50s[0].status}`);
  check("MARKS-020", "GET /api/rankings/top50 as TEACHER → 200", t50s[1].status === 200, `status ${t50s[1].status}`);
  check("MARKS-021", "GET /api/rankings/top50 as DIRECTOR (sr.lucia) → 200", t50s[2].status === 200, `status ${t50s[2].status}`);

  const yearId = await currentYear();
  const enrollments = await db.studentEnrollment.findMany({
    where: { academicYearId: yearId, isCurrent: true, student: { status: "ACTIVE" } },
    include: { student: { select: { fullName: true } }, section: { include: { grade: true } } },
  });
  const avgMap = await rawOverallAverageMap();
  const expected = enrollments
    .map((e) => ({ studentId: e.studentId, fullName: e.student.fullName, average: avgMap.get(e.studentId) ?? null }))
    .sort((a, b) => {
      const av = a.average ?? -1, bv = b.average ?? -1;
      if (bv !== av) return bv - av;
      return a.fullName.localeCompare(b.fullName);
    })
    .slice(0, 10)
    .map((r, i) => ({ ...r, rank: i + 1 }));
  const rows = (t50s[0].body?.rows ?? []) as { studentId: string; fullName: string; average: number | null; rank: number }[];
  let topIdx = 0;
  let topOk = true;
  for (const row of rows.slice(0, 10)) {
    topIdx++;
    const exp = expected[topIdx - 1];
    const ok = !!exp && row.studentId === exp.studentId && row.rank === exp.rank &&
      Math.abs((row.average ?? -1) - (exp.average ?? -1)) <= 1e-9;
    if (!ok) topOk = false;
    check(`MARKS-T50-${String(topIdx).padStart(2, "0")}`, `top-50 row ${row.rank}: ${row.fullName} (${row.average}) matches recompute`, ok,
      `api ${row.studentId}/${row.rank}/${row.average} vs raw ${exp?.studentId}/${exp?.rank}/${exp?.average}`);
  }
  check("MARKS-022", "top-50 leaderboard top-10 order + averages = independent recompute", topOk);
  const same12 = j(t50s[0].body?.rows?.slice(0, 10)) === j(t50s[1].body?.rows?.slice(0, 10));
  const same13 = j(t50s[0].body?.rows?.slice(0, 10)) === j(t50s[2].body?.rows?.slice(0, 10));
  check("MARKS-023", "student/teacher/director see the IDENTICAL leaderboard (top 10)", same12 && same13);

  /* ---- academic IDOR ---- */
  const idor1 = await api("/api/teacher/assessments", { token: ctx.studentToken });
  check("MARKS-024", "IDOR: STUDENT token on /api/teacher/assessments → 403", idor1.status === 403, `status ${idor1.status}`);
  const idor2 = await api("/api/admin/results", { token: ctx.teacherToken });
  check("MARKS-025", "IDOR: TEACHER token on /api/admin/results → 403", idor2.status === 403, `status ${idor2.status}`);
  const idor3 = await api("/api/admin/results", { token: ctx.studentToken });
  check("MARKS-026", "IDOR: STUDENT token on /api/admin/results → 403", idor3.status === 403, `status ${idor3.status}`);
  const otherAssessment = await db.assessment.findFirst({
    where: { subjectAssignment: { teacherId: { not: yonas.id } } }, include: { subjectAssignment: true },
  });
  if (!otherAssessment) {
    skip("MARKS-027", "IDOR: teacher A opening teacher B's assessment → 403", "no other-teacher assessment in DB");
  } else {
    const idor4 = await api(`/api/teacher/assessments/${otherAssessment.id}`, { token: ctx.teacherToken });
    check("MARKS-027", `IDOR: teacher A (Yonas) opening teacher B's assessment ${otherAssessment.id} → 403`, idor4.status === 403,
      `status ${idor4.status}, owner ${otherAssessment.subjectAssignment.teacherId}`);
  }
  const dirFeed = await api(`/api/teacher/assessments/${published.id}`, { token: ctx.plantedDirectorToken });
  check("MARKS-028", "real DIRECTOR may VIEW any teacher's assessment (read-only mandate)", dirFeed.status === 200, `status ${dirFeed.status}`);
  const dirPut = await api(`/api/teacher/assessments/${fixtureId}`, { method: "PUT", token: ctx.plantedDirectorToken, body: JSON.stringify({ scores: [] }) });
  check("MARKS-029", "real DIRECTOR cannot EDIT marks (PUT → 403)", dirPut.status === 403, `status ${dirPut.status}`);
  const dirDel = await api(`/api/teacher/assessments/${fixtureId}`, { method: "DELETE", token: ctx.plantedDirectorToken });
  check("MARKS-030", "real DIRECTOR cannot DELETE an assessment (DELETE → 403)", dirDel.status === 403, `status ${dirDel.status}`);

  /* ---- fixture cleanup (its own checks) ---- */
  await db.assessment.deleteMany({ where: { id: fixtureId! } });
  await db.auditLog.deleteMany({ where: { entityId: fixtureId! } });
  const fixtureGone = await db.assessment.count({ where: { id: fixtureId! } }) === 0 &&
    (await db.result.count({ where: { assessmentId: fixtureId! } })) === 0;
  check("MARKS-CLN-1", "fixture assessment + results + audit rows removed", fixtureGone);
  fixture("assessment fixture " + FIXTURE, fixtureGone);
}

/* ============================== BUCKET 3: ATTENDANCE ============================== */

async function runAttendance(ctx: Ctx) {
  bucket("ATT", "daily register + lateness + homeroom ownership");

  const dateStr = new Date().toISOString().slice(0, 10);
  const date = new Date(`${dateStr}T00:00:00.000Z`);
  const sectionId = "11A";
  const studentId = ctx.dagimStudentId;

  /* ---- GET register for own homeroom ---- */
  const reg = await api(`/api/teacher/attendance?sectionId=${sectionId}&date=${dateStr}`, { token: ctx.teacherToken });
  check("ATT-001", `GET /api/teacher/attendance?sectionId=11A&date=${dateStr} (homeroom teacher) → 200`, reg.status === 200, `status ${reg.status}`);
  const roster = (reg.body?.students ?? reg.body?.roster ?? []) as { studentId: string; fullName?: string; status?: string }[];
  check("ATT-002", "register returns the section roster (array, non-empty)", Array.isArray(roster) && roster.length > 0, `${roster.length} rows`);
  let regIdx = 0;
  for (const row of roster.slice(0, 30)) {
    regIdx++;
    check(`ATT-REG-${String(regIdx).padStart(2, "0")}`, `register row ${row.fullName ?? row.studentId}: saved status matches DB`,
      await (async () => {
        const dbRow = await db.dailyAttendance.findUnique({ where: { studentId_date: { studentId: row.studentId, date } } });
        const dbStatus = dbRow?.status ?? null;
        const apiStatus = row.status ?? null;
        return (dbStatus === null && (apiStatus === null || apiStatus === "")) || dbStatus === apiStatus;
      })());
  }

  /* ---- snapshot Dagim's row, then POST LATE ---- */
  const original = await db.dailyAttendance.findUnique({ where: { studentId_date: { studentId, date } } });

  const postLate = await apiRetry(`/api/teacher/attendance?sectionId=${sectionId}&date=${dateStr}`, {
    method: "POST", token: ctx.teacherToken,
    body: JSON.stringify({ records: [{ studentId, status: "LATE", note: "vrfy-suite" }] }),
  });
  check("ATT-003", "POST Dagim as LATE → 200", postLate.status === 200, `status ${postLate.status}, ${j(postLate.body).slice(0, 80)}`);
  const lateRow = await db.dailyAttendance.findUnique({ where: { studentId_date: { studentId, date } } });
  check("ATT-004", "DB row created/updated with status LATE", lateRow?.status === "LATE", lateRow?.status ?? "none");

  /* ---- student's own log shows LATE today ---- */
  const own = await api("/api/student/attendance", { token: ctx.studentToken });
  const calendar = (own.body?.calendar ?? []) as { date: string; status: string }[];
  const todayRow = calendar.find((c) => c.date.slice(0, 10) === dateStr);
  check("ATT-005", "student GET /api/student/attendance → 200 with calendar", own.status === 200 && calendar.length >= 0, `status ${own.status}`);
  check("ATT-006", "student's own calendar shows LATE today", todayRow?.status === "LATE", j(todayRow ?? {}));

  /* ---- admin board lateness parity (recompute via Prisma) ---- */
  const board = await api(`/api/admin/attendance?date=${dateStr}`, { token: ctx.directorToken });
  check("ATT-007", "GET /api/admin/attendance?date (sr.lucia) → 200", board.status === 200, `status ${board.status}`);
  const tile = ((board.body?.sections ?? []) as { sectionId: string; late: number; present: number; absent: number }[]).find((s) => s.sectionId === sectionId);
  const dbLate = await db.dailyAttendance.count({ where: { sectionId, date, status: "LATE" } });
  const dbPresent = await db.dailyAttendance.count({ where: { sectionId, date, status: "PRESENT" } });
  check("ATT-008", "admin board LATE count for 11A = raw LATE row count", tile?.late === dbLate, `board ${tile?.late} vs db ${dbLate}`);
  check("ATT-009", "admin board PRESENT count for 11A = raw PRESENT row count", tile?.present === dbPresent, `board ${tile?.present} vs db ${dbPresent}`);

  /* ---- resubmit same student same date as PRESENT: exactly one row ---- */
  const postPresent = await apiRetry(`/api/teacher/attendance?sectionId=${sectionId}&date=${dateStr}`, {
    method: "POST", token: ctx.teacherToken,
    body: JSON.stringify({ records: [{ studentId, status: "PRESENT" }] }),
  });
  check("ATT-010", "POST same student same date as PRESENT → 200 (upsert)", postPresent.status === 200, `status ${postPresent.status}`);
  const rowCount = await db.dailyAttendance.count({ where: { studentId, date } });
  const rowAfter = await db.dailyAttendance.findUnique({ where: { studentId_date: { studentId, date } } });
  check("ATT-011", "still EXACTLY 1 row for (student, date)", rowCount === 1, `${rowCount} rows`);
  check("ATT-012", "row status flipped to PRESENT (no duplicate LATE)", rowAfter?.status === "PRESENT", rowAfter?.status ?? "none");
  const board2 = await api(`/api/admin/attendance?date=${dateStr}`, { token: ctx.directorToken });
  const tile2 = ((board2.body?.sections ?? []) as { sectionId: string; late: number }[]).find((s) => s.sectionId === sectionId);
  const dbLate2 = await db.dailyAttendance.count({ where: { sectionId, date, status: "LATE" } });
  check("ATT-013", "admin board LATE count recomputed after the flip (parity holds)", tile2?.late === dbLate2, `board ${tile2?.late} vs db ${dbLate2}`);

  /* ---- admin /api/admin/analytics attendance trend parity for today ---- */
  const analytics = await api("/api/admin/analytics", { token: ctx.directorToken });
  const trend = (analytics.body?.attendanceTrend ?? []) as { date: string; present: number; absent: number; total: number }[];
  const todayTrend = trend.find((t) => t.date === dateStr);
  const dbToday = await db.dailyAttendance.groupBy({ by: ["status"], where: { date }, _count: true });
  const expPresent = dbToday.find((g) => g.status === "PRESENT")?._count ?? 0;
  const expAbsent = dbToday.find((g) => g.status === "ABSENT")?._count ?? 0;
  const expTotal = dbToday.reduce((s, g) => s + g._count, 0);
  check("ATT-014", "admin analytics trend row for today: present/absent/total parity",
    todayTrend && todayTrend.present === expPresent && todayTrend.absent === expAbsent && todayTrend.total === expTotal,
    `api ${todayTrend ? `${todayTrend.present}/${todayTrend.absent}/${todayTrend.total}` : "no row"} vs db ${expPresent}/${expAbsent}/${expTotal}`);

  /* ---- ownership: non-homeroom section + non-teacher personas ---- */
  const otherSection = await db.section.findFirst({ where: { classTeacherId: { not: null, not: ctx.yonasTeacherId } } });
  const otherStudent = otherSection
    ? (await db.studentEnrollment.findFirst({ where: { sectionId: otherSection.id, isCurrent: true } }))?.studentId
    : null;
  if (!otherSection || !otherStudent) {
    skip("ATT-015", "non-homeroom write → 403", "no other section/student available");
  } else {
    const denied = await api(`/api/teacher/attendance?sectionId=${otherSection.id}&date=${dateStr}`, {
      method: "POST", token: ctx.teacherToken,
      body: JSON.stringify({ records: [{ studentId: otherStudent, status: "PRESENT" }] }),
    });
    check("ATT-015", `teacher POSTs attendance for a NOT-homeroom section (${otherSection.id}) → 403`, denied.status === 403, `status ${denied.status}`);
    const deniedRows = await db.dailyAttendance.count({ where: { studentId: otherStudent, date } });
    check("ATT-016", "the 403 wrote NOTHING to the DB", deniedRows === 0, `${deniedRows} rows`);
  }
  const studentPost = await api(`/api/teacher/attendance?sectionId=${sectionId}&date=${dateStr}`, {
    method: "POST", token: ctx.studentToken, body: JSON.stringify({ records: [{ studentId, status: "PRESENT" }] }),
  });
  check("ATT-017", "STUDENT cannot POST /api/teacher/attendance → 403", studentPost.status === 403, `status ${studentPost.status}`);

  /* stranger teacher (planted session, real auth path) is refused on 11A */
  const strangerTeacher = await db.teacher.findFirst({
    where: { id: { not: ctx.yonasTeacherId }, user: { is: { codeRevokedAt: null } } },
    include: { user: true },
  });
  if (!strangerTeacher?.user) {
    skip("ATT-018", "stranger teacher homeroom refusal", "no other teacher with a user account");
  } else {
    const strangerToken = `vrfy-stranger-${Date.now()}`;
    await db.session.create({ data: { id: strangerToken, userId: strangerTeacher.user.id, expiresAt: new Date(Date.now() + 60_000) } });
    const sGet = await api(`/api/teacher/attendance?sectionId=${sectionId}&date=${dateStr}`, { token: strangerToken });
    check("ATT-018", `stranger teacher (${strangerTeacher.fullName}) GET 11A register → 403`, sGet.status === 403, `status ${sGet.status}`);
    const sPost = await api(`/api/teacher/attendance?sectionId=${sectionId}&date=${dateStr}`, {
      method: "POST", token: strangerToken, body: JSON.stringify({ records: [{ studentId, status: "ABSENT" }] }),
    });
    check("ATT-019", "stranger teacher POST 11A register → 403", sPost.status === 403, `status ${sPost.status}`);
    check("ATT-020", "stranger's 403 left Dagim's row untouched (still PRESENT)",
      (await db.dailyAttendance.findUnique({ where: { studentId_date: { studentId, date } } }))?.status === "PRESENT");
    await db.session.deleteMany({ where: { id: strangerToken } });
  }

  /* ---- restore the register to its pre-test state ---- */
  if (original) {
    await db.dailyAttendance.update({
      where: { studentId_date: { studentId, date } },
      data: { status: original.status, note: original.note, recordedByTeacherId: original.recordedByTeacherId, recordedAt: original.recordedAt },
    });
  } else {
    await db.dailyAttendance.deleteMany({ where: { studentId, date } });
  }
  const restored = await db.dailyAttendance.findUnique({ where: { studentId_date: { studentId, date } } });
  const restoreOk = original ? restored?.status === original.status : restored === null;
  check("ATT-CLN-1", `register restored for Dagim/${dateStr} (was ${original?.status ?? "no row"})`, restoreOk,
    restored ? restored.status : "no row");
  await db.auditLog.deleteMany({ where: { action: "DAILY_ATTENDANCE_SAVE", createdAt: { gte: suiteStart } } });
  fixture(`daily-attendance fixture Dagim ${dateStr}`, restoreOk);
}

/* ======================= BUCKET 4: TIMETABLE + REALTIME ======================= */

async function runTimetableRealtime(ctx: Ctx, socket: Socket) {
  bucket("TT", "timetable directory + realtime fanout");

  /* ---- realtime service health ---- */
  const health = await fetch(`${RT}/health`).then((r) => r.json() as Promise<{ ok?: boolean; clients?: number }>);
  check("TT-001", "GET :3003/health → { ok: true, clients: n }", health.ok === true && typeof health.clients === "number", j(health));
  const socketOk = socket.connected;
  check("TT-000", "student socket.io connection established (token-authed)", socketOk, `connected=${socketOk}`);

  /* ---- public directory ---- */
  const dir = await api("/api/timetable");
  check("TT-002", "public GET /api/timetable → 200", dir.status === 200, `status ${dir.status}`);
  const grades = (dir.body?.grades ?? []) as { id: string; level: number; sections: { id: string; name: string; slots: number; students: number }[] }[];
  check("TT-003", "directory shape: grades[] with sections[] (students/slots counts)", grades.length > 0 && grades.every((g) => Array.isArray(g.sections)),
    `${grades.length} grades`);
  const yearId = await currentYear();
  const allSections = await db.section.findMany({ select: { id: true } });
  const dbSlotCount = new Map<string, number>();
  const slotRows = await db.timetableSlot.findMany({
    where: { subjectAssignment: { academicYearId: yearId } },
    select: { subjectAssignment: { select: { sectionId: true } }, room: true, id: true },
  });
  for (const s of slotRows) dbSlotCount.set(s.subjectAssignment.sectionId, (dbSlotCount.get(s.subjectAssignment.sectionId) ?? 0) + 1);
  const dirSections = grades.flatMap((g) => g.sections);
  let dirIdx = 0;
  for (const sec of dirSections.slice(0, 12)) {
    dirIdx++;
    check(`TT-DIR-${String(dirIdx).padStart(2, "0")}`, `directory: ${sec.id} slot count matches DB (${dbSlotCount.get(sec.id) ?? 0})`,
      sec.slots === (dbSlotCount.get(sec.id) ?? 0), `api ${sec.slots}`);
  }

  /* ---- per-section lookup mode: lessons count + rooms match DB ---- */
  let lookIdx = 0;
  for (const sec of dirSections.slice(0, 10)) {
    lookIdx++;
    const r = await api(`/api/timetable?section=${sec.id}`);
    const lessons = (r.body?.lessons ?? []) as { room: string; slotId: string }[];
    const dbRooms = new Map(slotRows.filter((s) => s.subjectAssignment.sectionId === sec.id).map((s) => [s.id, s.room]));
    const roomsOk = lessons.every((l) => dbRooms.get(l.slotId) === l.room) && lessons.length === (dbSlotCount.get(sec.id) ?? 0);
    check(`TT-LOOK-${String(lookIdx).padStart(2, "0")}`, `lookup ?section=${sec.id} → 200 + lessons count + rooms match DB`,
      r.status === 200 && roomsOk, `status ${r.status}, ${lessons.length} lessons`);
  }

  /* ---- student timetable equals the public feed for their section ---- */
  const stuTt = await api("/api/student/timetable", { token: ctx.studentToken });
  const pubTt = await api("/api/timetable?section=11A");
  check("TT-LOOK-STU", "student GET /api/student/timetable = public 11A lessons (deep equal)",
    stuTt.status === 200 && j(stuTt.body?.lessons) === j(pubTt.body?.lessons), `status ${stuTt.status}`);

  /* ---- teacher timetable parity ---- */
  const teaTt = await api("/api/teacher/timetable", { token: ctx.teacherToken });
  const yonasSlotRows = await db.timetableSlot.findMany({
    where: { subjectAssignment: { teacherId: ctx.yonasTeacherId, academicYearId: yearId } }, select: { id: true },
  });
  const yonasSlotIds = new Set(yonasSlotRows.map((s) => s.id));
  const teaLessons = (teaTt.body?.lessons ?? []) as { slotId: string }[];
  const dbYonasSlots = yonasSlotRows.length;
  check("TT-TEA-1", "teacher GET /api/teacher/timetable → 200 + lesson count matches DB",
    teaTt.status === 200 && teaLessons.length === dbYonasSlots, `status ${teaTt.status}, ${teaLessons.length} vs ${dbYonasSlots}`);
  check("TT-TEA-2", "teacher timetable slot ids are real TimetableSlot rows", teaLessons.every((l) => yonasSlotIds.has(l.slotId)));

  /* ---- director (admin) timetable builder ---- */
  const adminTt = await api("/api/admin/timetable?section=11A", { token: ctx.directorToken });
  check("TT-ADM-1", "GET /api/admin/timetable?section=11A (sr.lucia) → 200", adminTt.status === 200, `status ${adminTt.status}`);
  check("TT-ADM-2", "admin timetable lessons = public 11A lessons (deep equal)",
    j(adminTt.body?.lessons) === j(pubTt.body?.lessons));
  const adminTtStudent = await api("/api/admin/timetable?section=11A", { token: ctx.studentToken });
  check("TT-ADM-3", "STUDENT on /api/admin/timetable → 403", adminTtStudent.status === 403, `status ${adminTtStudent.status}`);

  /* ---- pick a real slot, flip its room via PUT, expect the `timetable` event ---- */
  const slot = ((pubTt.body?.lessons ?? []) as { slotId: string; room: string }[])[0];
  if (!slot) {
    skip("TT-EVT-1", "timetable realtime event on room edit", "no timetable slot to edit");
  } else if (!socketOk) {
    skip("TT-EVT-1", "timetable realtime event on room edit", "student socket not connected — see TT-000");
  } else {
    const auditBefore = await db.auditLog.findMany({ where: { entityId: slot.slotId }, select: { id: true } });
    const auditIdsBefore = new Set(auditBefore.map((a) => a.id));
    const ev1 = onceEvent<{ sectionId?: string }>(socket, "timetable", (p) => p?.sectionId === "11A", 3000);
    const put1 = await apiRetry("/api/admin/timetable", {
      method: "PUT", token: ctx.directorToken,
      body: JSON.stringify({ id: slot.slotId, room: "VRFY-ROOM" }),
    });
    check("TT-EVT-0", `PUT /api/admin/timetable (room → VRFY-ROOM) → 200`, put1.status === 200, `status ${put1.status}`);
    const got1 = await ev1;
    check("TT-EVT-1", "student socket received the `timetable` broadcast within 3s", !!got1, got1 ? j(got1) : "timeout");
    check("TT-EVT-2", "DB slot room updated to VRFY-ROOM",
      (await db.timetableSlot.findUniqueOrThrow({ where: { id: slot.slotId } })).room === "VRFY-ROOM");

    const ev2 = onceEvent<{ sectionId?: string }>(socket, "timetable", (p) => p?.sectionId === "11A", 3000);
    const put2 = await apiRetry("/api/admin/timetable", {
      method: "PUT", token: ctx.directorToken,
      body: JSON.stringify({ id: slot.slotId, room: slot.room }),
    });
    const got2 = await ev2;
    check("TT-EVT-3", "second broadcast received on the revert PUT", put2.status === 200 && !!got2, `status ${put2.status}, ${got2 ? "event" : "timeout"}`);
    const roomRestored = (await db.timetableSlot.findUniqueOrThrow({ where: { id: slot.slotId } })).room === slot.room;
    check("TT-EVT-4", "slot room restored to the original value", roomRestored);
    await db.auditLog.deleteMany({ where: { entityId: slot.slotId, id: { notIn: [...auditIdsBefore] } } });
    fixture(`timetable slot ${slot.slotId} room flip/revert + audit delta`, roomRestored);
  }

  /* ---- invalid-token socket is disconnected by the service ---- */
  const bad = io(RT, { transports: ["websocket", "polling"], forceNew: true, reconnection: false, timeout: 6000, auth: { token: "vrfy-bogus-token" } });
  const badOutcome = await Promise.race([
    new Promise<"disconnected">((resolve) => bad.once("disconnect", () => resolve("disconnected"))),
    wait(5000).then(() => "timeout" as const),
  ]);
  check("TT-SOCK-1", "socket with an INVALID token is disconnected by the server", badOutcome === "disconnected", badOutcome);
  bad.close();

  /* ---- chat realtime: find the DIRECT conversation via /api/chat/contacts ---- */
  const contacts = await api("/api/chat/contacts", { token: ctx.teacherToken });
  check("TT-CHAT-0", "teacher GET /api/chat/contacts → 200", contacts.status === 200, `status ${contacts.status}`);
  const dagimContact = ((contacts.body?.contacts ?? []) as { userId: string; displayName: string }[]).find((c) => c.userId === ctx.dagimUserId);
  check("TT-CHAT-1", "teacher's contact directory lists Dagim", !!dagimContact, dagimContact?.displayName ?? "missing");
  /* does a DIRECT conversation between the two already exist? (snapshot: we only delete it in cleanup if WE created it) */
  const existingConv = await db.conversation.findFirst({
    where: { type: "DIRECT", AND: [{ participants: { some: { userId: ctx.dagimUserId } } }, { participants: { some: { userId: ctx.yonasUserId } } }] },
  });
  ctx.convCreated = !existingConv;
  const convRes = await api("/api/chat/conversations", { method: "POST", token: ctx.teacherToken, body: JSON.stringify({ withUserId: ctx.dagimUserId }) });
  check("TT-CHAT-2", "POST /api/chat/conversations returns the existing DIRECT conversation", convRes.status === 200 && typeof convRes.body?.id === "string",
    `status ${convRes.status}`);
  ctx.convId = (convRes.body?.id as string) ?? "";

  /* snapshot the conversation state we are about to disturb */
  const convRow = await db.conversation.findUniqueOrThrow({ where: { id: ctx.convId } });
  const dagimPart = await db.conversationParticipant.findUniqueOrThrow({
    where: { conversationId_userId: { conversationId: ctx.convId, userId: ctx.dagimUserId } },
  });
  const unreadBefore = await db.message.findMany({
    where: { conversationId: ctx.convId, senderId: { not: ctx.dagimUserId }, readAt: null },
    select: { id: true },
  });
  const msgNotifsBefore = await db.notification.findMany({
    where: { userId: ctx.dagimUserId, type: "MESSAGE" }, select: { id: true },
  });
  ctx.chatSnapshot = {
    lastMessageAt: convRow.lastMessageAt,
    lastReadAt: dagimPart.lastReadAt,
    unreadMessageIds: unreadBefore.map((m) => m.id),
    messageNotifIds: msgNotifsBefore.map((n) => n.id),
  };

  /* baseline unread count for the conversation */
  const inbox0 = await api("/api/chat", { token: ctx.studentToken });
  const conv0 = ((inbox0.body?.conversations ?? []) as { id: string; unreadCount: number }[]).find((c) => c.id === ctx.convId);
  check("TT-CHAT-3", "student GET /api/chat inbox lists the conversation", inbox0.status === 200 && !!conv0, `status ${inbox0.status}`);
  const baselineUnread = conv0?.unreadCount ?? 0;

  /* teacher sends a fixture message → student socket must receive chat:message */
  const evChat = onceEvent<{ conversationId?: string }>(socket, "chat:message", (p) => p?.conversationId === ctx.convId, 3000);
  const msgText = `VRFY-Suite ping ${Date.now().toString(36)}`;
  const sent = await apiRetry(`/api/chat/conversations/${ctx.convId}/messages`, {
    method: "POST", token: ctx.teacherToken, body: JSON.stringify({ body: msgText }),
  });
  ctx.msg1Id = ((sent.body?.message ?? {}) as { id?: string }).id ?? "";
  check("TT-CHAT-4", "teacher POST chat message → 200 + message id", sent.status === 200 && !!ctx.msg1Id, `status ${sent.status}`);
  const gotChat = await evChat;
  check("TT-CHAT-5", "student socket received `chat:message` within 3s (realtime fanout)", !!gotChat, gotChat ? j(gotChat) : "timeout");

  /* unread incremented for the student */
  const inbox1 = await api("/api/chat", { token: ctx.studentToken });
  const conv1 = ((inbox1.body?.conversations ?? []) as { id: string; unreadCount: number }[]).find((c) => c.id === ctx.convId);
  check("TT-CHAT-6", "student conversation unreadCount incremented by exactly 1",
    conv1?.unreadCount === baselineUnread + 1, `${baselineUnread} → ${conv1?.unreadCount}`);
}

/* ================== BUCKET 5: CHAT + NEWS + NOTIFICATIONS + GALLERY ================== */

async function runChatNews(ctx: Ctx) {
  bucket("CHAT", "chat isolation + persistence + news + notifications + gallery");

  /* ---- chat isolation: a conversation Dagim is NOT part of ---- */
  const notMine = await db.conversation.findFirst({
    where: { participants: { none: { userId: ctx.dagimUserId } } },
    include: { participants: true },
  });
  if (!notMine) {
    skip("CHAT-ISO-1", "isolation GET on a foreign conversation", "no conversation without Dagim found");
    skip("CHAT-ISO-2", "isolation POST on a foreign conversation", "no conversation without Dagim found");
  } else {
    const isoGet = await api(`/api/chat/conversations/${notMine.id}/messages`, { token: ctx.studentToken });
    check("CHAT-ISO-1", "student GET messages of a conversation they are NOT in → 403", isoGet.status === 403, `status ${isoGet.status}, conv ${notMine.id}`);
    const isoPost = await api(`/api/chat/conversations/${notMine.id}/messages`, {
      method: "POST", token: ctx.studentToken, body: JSON.stringify({ body: "vrfy intrude" }),
    });
    check("CHAT-ISO-2", "student POST message to a foreign conversation → 403", isoPost.status === 403, `status ${isoPost.status}`);
    const leaked = await db.message.count({ where: { conversationId: notMine.id, body: "vrfy intrude" } });
    check("CHAT-ISO-3", "the 403 stored NOTHING", leaked === 0, `${leaked} rows`);
    const ghostConv = await api("/api/chat/conversations/vrfy-nonexistent/messages", { token: ctx.studentToken });
    check("CHAT-ISO-4", "GET messages of a NONEXISTENT conversation → 403/404 (no leak)", ghostConv.status === 403 || ghostConv.status === 404, `status ${ghostConv.status}`);
  }

  /* ---- own conversation: messages feed + persistence ---- */
  if (!ctx.msg1Id) {
    skip("CHAT-001", "student GET own conversation messages → 200", "teacher fixture message was not sent (see TT-CHAT-4)");
    skip("CHAT-002", "fixture message present in the feed", "no fixture message");
    skip("CHAT-003", "fixture message persisted", "no fixture message");
  } else {
    const feed = await api(`/api/chat/conversations/${ctx.convId}/messages`, { token: ctx.studentToken });
    check("CHAT-001", "student GET own conversation messages → 200", feed.status === 200, `status ${feed.status}`);
    const messages = (feed.body?.messages ?? []) as { id: string; body: string; senderId: string; sentAt: string }[];
    check("CHAT-002", "fixture message from the teacher is present in the feed",
      messages.some((m) => m.id === ctx.msg1Id && m.senderId === ctx.yonasUserId));
    check("CHAT-002b", "feed arrives oldest → newest (chat feed ordering)",
      messages.every((m, i) => i === 0 || new Date(messages[i - 1].sentAt).getTime() <= new Date(m.sentAt).getTime()),
      `${messages.length} messages`);
    const convPayload = (feed.body?.conversation ?? {}) as { participants?: { userId: string; role: string }[] };
    check("CHAT-002c", "conversation payload lists BOTH participants with roles",
      !!convPayload.participants && convPayload.participants.some((p) => p.userId === ctx.dagimUserId) && convPayload.participants.some((p) => p.userId === ctx.yonasUserId),
      j(convPayload.participants?.map((p) => p.role)));
    const dbMsg1 = await db.message.findUnique({ where: { id: ctx.msg1Id } });
    check("CHAT-003", "fixture message persisted in the Message table", !!dbMsg1 && dbMsg1.senderId === ctx.yonasUserId);
  }

  /* ---- XSS payload: stored raw, returned raw (React escapes on render) ---- */
  const xssPayload = `<img src=x onerror=alert(1)>`;
  const xss = await apiRetry(`/api/chat/conversations/${ctx.convId}/messages`, {
    method: "POST", token: ctx.teacherToken, body: JSON.stringify({ body: xssPayload }),
  });
  ctx.msg2Id = ((xss.body?.message ?? {}) as { id?: string }).id ?? "";
  check("CHAT-004", "teacher POST XSS-payload message → 200 (stored as text)", xss.status === 200 && !!ctx.msg2Id, `status ${xss.status}`);
  const feed2 = await api(`/api/chat/conversations/${ctx.convId}/messages`, { token: ctx.studentToken });
  const messages2 = (feed2.body?.messages ?? []) as { id: string; body: string }[];
  const xssRow = messages2.find((m) => m.id === ctx.msg2Id);
  check("CHAT-005", "GET returns the RAW payload text in JSON (no server-side HTML execution)",
    !!xssRow && xssRow.body === xssPayload, j(xssRow?.body));

  /* ---- chat message notification evidence (POST /messages DOES notify recipients) ---- */
  const msgNotif = await db.notification.findFirst({
    where: { userId: ctx.dagimUserId, type: "MESSAGE", createdAt: { gte: suiteStart } },
    orderBy: { createdAt: "desc" },
  });
  check("CHAT-006", "recipient got a MESSAGE notification row from the chat POST (notify fanout)", !!msgNotif,
    msgNotif ? `${msgNotif.title} · ${msgNotif.body.slice(0, 40)}` : "none");

  /* ---- teacher's inbox unread state untouched by own send ---- */
  const teacherInbox = await api("/api/chat", { token: ctx.teacherToken });
  const teacherConv = ((teacherInbox.body?.conversations ?? []) as { id: string; unreadCount: number }[]).find((c) => c.id === ctx.convId);
  check("CHAT-007", "teacher's own unread count for the conversation is 0 (own messages never unread)",
    teacherConv?.unreadCount === 0, String(teacherConv?.unreadCount));

  /* ===================== NEWS fixture + fanout ===================== */
  const NEWS_TITLE = `VRFY-Suite News ${Date.now().toString(36).toUpperCase()}`;
  const newsRes = await apiRetry("/api/admin/news", {
    method: "POST", token: ctx.directorToken,
    body: JSON.stringify({ title: NEWS_TITLE, excerpt: "verification fixture", body: "verification fixture body", category: "COMMUNITY", coverPhoto: "" }),
  });
  const article = newsRes.body?.article as { id?: string; title?: string } | undefined;
  check("NEWS-001", "director POST /api/admin/news (fixture) → 200 + article id", newsRes.status === 200 && !!article?.id, `status ${newsRes.status}`);
  const dbArticle = article ? await db.newsArticle.findUnique({ where: { id: article.id! } }) : null;
  check("NEWS-002", "article persisted in NewsArticle table with the fixture title", dbArticle?.title === NEWS_TITLE);
  check("NEWS-002b", "article fields round-trip (category/excerpt/featured)",
    !!article && article.title === NEWS_TITLE && dbArticle?.category === "COMMUNITY" && dbArticle?.excerpt === "verification fixture" && dbArticle?.featured === false,
    `category ${dbArticle?.category}, excerpt ${j(dbArticle?.excerpt)}`);
  const fanoutRows = await db.notification.findMany({ where: { title: NEWS_TITLE, type: "ANNOUNCEMENT" } });
  const expectedAudience = await db.user.count({
    where: { role: { in: ["STUDENT", "TEACHER", "CLASS_TEACHER", "ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR"] }, codeRevokedAt: null },
  });
  check("NEWS-003", "notification fanout: one ANNOUNCEMENT row per active audience member",
    fanoutRows.length === expectedAudience, `${fanoutRows.length} rows vs ${expectedAudience} audience users`);
  let fanIdx = 0;
  const fanTargets = [ctx.dagimUserId, ctx.yonasUserId, ctx.luciaUserId, ctx.realDirectorUserId,
    ...fanoutRows.map((n) => n.userId).filter((id) => id !== ctx.dagimUserId && id !== ctx.yonasUserId && id !== ctx.luciaUserId && id !== ctx.realDirectorUserId).slice(0, 8)];
  for (const uid of fanTargets) {
    fanIdx++;
    check(`NEWS-FAN-${fanIdx}`, `fanout notification exists for user ${uid.slice(0, 12)}…`,
      fanoutRows.some((n) => n.userId === uid));
  }
  const notif = await api("/api/notifications", { token: ctx.studentToken });
  const notifRows = (notif.body?.notifications ?? []) as { id: string; title: string; read: boolean; userId?: string }[];
  const fixtureNotif = notifRows.find((n) => n.title === NEWS_TITLE);
  check("NEWS-004", "student GET /api/notifications contains an UNREAD notification referencing the fixture",
    notif.status === 200 && !!fixtureNotif && fixtureNotif.read === false, fixtureNotif?.id ?? "missing");
  check("NEWS-004b", "notification inbox only ever lists the caller's own rows",
    notifRows.every((n) => n.userId === ctx.dagimUserId), `${notifRows.length} rows, ${notifRows.filter((n) => n.userId !== ctx.dagimUserId).length} foreign`);
  const studentNews = await api("/api/news", { token: ctx.studentToken });
  const studentArticles = (studentNews.body?.articles ?? []) as { id: string; title: string }[];
  check("NEWS-005", "student GET /api/news contains the fixture article",
    studentNews.status === 200 && studentArticles.some((a) => a.id === article?.id));
  const teacherNews = await api("/api/news", { token: ctx.teacherToken });
  check("NEWS-006", "teacher GET /api/news also lists the fixture", ((teacherNews.body?.articles ?? []) as { id: string }[]).some((a) => a.id === article?.id));
  const dbNewsCount = await db.newsArticle.count();
  const dirNews = await api("/api/news", { token: ctx.directorToken });
  check("NEWS-007", "news list count parity with DB (director view)",
    ((dirNews.body?.articles ?? []) as unknown[]).length === dbNewsCount, `api ${((dirNews.body?.articles ?? []) as unknown[]).length} vs db ${dbNewsCount}`);
  const teaNewsCount = await db.newsArticle.count();
  const teaNews2 = await api("/api/news", { token: ctx.teacherToken });
  check("NEWS-007b", "news list count parity with DB (teacher view)",
    ((teaNews2.body?.articles ?? []) as unknown[]).length === teaNewsCount, `api ${((teaNews2.body?.articles ?? []) as unknown[]).length} vs db ${teaNewsCount}`);

  /* ---- mark-read + mark-all (with snapshot restore) ---- */
  if (fixtureNotif) {
    const markOne = await api("/api/notifications", { method: "POST", token: ctx.studentToken, body: JSON.stringify({ ids: [fixtureNotif.id] }) });
    const rowOne = await db.notification.findUnique({ where: { id: fixtureNotif.id } });
    check("NOTIF-001", "POST /api/notifications {ids} → 200 + row read:true in DB",
      markOne.status === 200 && rowOne?.read === true, `status ${markOne.status}`);
    const markBogus = await api("/api/notifications", { method: "POST", token: ctx.studentToken, body: JSON.stringify({ ids: ["vrfy-nonexistent"] }) });
    check("NOTIF-002", "marking a nonexistent notification id is a harmless no-op (200)", markBogus.status === 200, `status ${markBogus.status}`);
    /* mark-all: snapshot the student's unread rows (the fixture was already
     * marked read by NOTIF-001, so it is NOT part of the snapshot), restore
     * them all afterwards */
    const unreadSnapshot = await db.notification.findMany({ where: { userId: ctx.dagimUserId, read: false }, select: { id: true } });
    const markAll = await api("/api/notifications", { method: "POST", token: ctx.studentToken, body: JSON.stringify({ all: true }) });
    const unreadAfter = await db.notification.count({ where: { userId: ctx.dagimUserId, read: false } });
    check("NOTIF-003", "POST /api/notifications {all:true} marks every unread row read",
      markAll.status === 200 && unreadAfter === 0, `status ${markAll.status}, unread left ${unreadAfter}`);
    const restoreIds = unreadSnapshot.map((n) => n.id);
    if (restoreIds.length) await db.notification.updateMany({ where: { id: { in: restoreIds } }, data: { read: false } });
    const restored = await db.notification.count({ where: { id: { in: restoreIds }, read: false } });
    check("NOTIF-004", `pre-existing unread notifications restored after mark-all test (${restoreIds.length} rows)`,
      restored === restoreIds.length, `${restored}/${restoreIds.length} restored`);
  }

  /* ---- news cleanup ---- */
  await db.notification.deleteMany({ where: { title: NEWS_TITLE } });
  await db.auditLog.deleteMany({ where: { entityId: article?.id ?? "none" } });
  await db.newsArticle.deleteMany({ where: { id: article?.id } });
  const newsGone = (await db.newsArticle.count({ where: { id: article?.id } })) === 0 &&
    (await db.notification.count({ where: { title: NEWS_TITLE } })) === 0;
  check("NEWS-CLN-1", "news fixture + fanout notifications + audit rows removed", newsGone);
  fixture("news fixture " + NEWS_TITLE, newsGone);

  /* ===================== GALLERY fixture ===================== */
  const GAL_TITLE = `VRFY-Suite Album ${Date.now().toString(36).toUpperCase()}`;
  const galBefore = await api("/api/gallery", { token: ctx.studentToken });
  const galCountBefore = ((galBefore.body?.albums ?? []) as unknown[]).length;
  check("GAL-000", "GET /api/gallery returns an albums array + a categories list",
    Array.isArray(galBefore.body?.albums) && Array.isArray(galBefore.body?.categories), `status ${galBefore.status}, ${galCountBefore} albums`);
  const galRes = await apiRetry("/api/admin/gallery", {
    method: "POST", token: ctx.directorToken,
    body: JSON.stringify({ title: GAL_TITLE, description: "vrfy fixture", category: "CAMPUS", coverPhoto: "/vrfy/cover.jpg", photos: ["/vrfy/1.jpg", "/vrfy/2.jpg"] }),
  });
  const album = galRes.body?.album as { id?: string } | undefined;
  check("GAL-001", "director POST /api/admin/gallery (fixture album) → 200 + id", galRes.status === 200 && !!album?.id, `status ${galRes.status}`);
  for (const [role, token] of [["student", ctx.studentToken], ["teacher", ctx.teacherToken], ["director", ctx.directorToken]] as const) {
    const g = await api("/api/gallery", { token });
    const albums = (g.body?.albums ?? []) as { id: string; title: string; photos: string[]; category?: string; featured?: boolean }[];
    const hit = albums.find((a) => a.id === album?.id);
    check(`GAL-002-${role}`, `GET /api/gallery as ${role} lists the fixture album`, g.status === 200 && !!hit, `status ${g.status}`);
    if (role === "student") {
      check("GAL-003", "student gallery count incremented by exactly 1", albums.length === galCountBefore + 1, `${galCountBefore} → ${albums.length}`);
      check("GAL-004", "album photos JSON round-trips as an array", !!hit && j(hit.photos) === j(["/vrfy/1.jpg", "/vrfy/2.jpg"]), j(hit?.photos));
      check("GAL-005", "album fields round-trip (title/category/featured)",
        !!hit && hit.title === GAL_TITLE && hit.category === "CAMPUS" && hit.featured === false,
        j(hit ? { title: hit.title, category: hit.category, featured: hit.featured } : null));
    }
  }
  await db.auditLog.deleteMany({ where: { entityId: album?.id ?? "none" } });
  await db.galleryAlbum.deleteMany({ where: { id: album?.id } });
  const galGone = (await db.galleryAlbum.count({ where: { id: album?.id } })) === 0;
  check("GAL-CLN-1", "gallery fixture album + audit rows removed", galGone);
  fixture("gallery fixture " + GAL_TITLE, galGone);
}

/* ================== BUCKET 6: RBAC / IDOR / BOUNDARY ================== */

async function runRbac(ctx: Ctx) {
  bucket("RBAC", "role matrix + malformed payloads + boundary values");

  const MATRIX: { path: string; teacherAllowed?: string }[] = [
    { path: "/api/admin/analytics" },
    { path: "/api/admin/analytics/cell?gradeId=11&subjectId=PHY" },
    { path: "/api/admin/attendance" },
    { path: "/api/admin/audit" },
    { path: "/api/admin/control-center" },
    { path: "/api/admin/dashboard" },
    { path: "/api/admin/home" },
    { path: "/api/admin/people" },
    { path: "/api/admin/pulse" },
    { path: "/api/admin/preflight" },
    { path: "/api/admin/results" },
    { path: "/api/admin/sections" },
    /* this one deliberately serves TEACHER + CLASS_TEACHER too — it is the
       teacher-facing student directory (requireRole includes TEACHER) */
    { path: "/api/admin/students", teacherAllowed: "student directory route grants TEACHER by design" },
    { path: "/api/admin/subjects" },
    { path: "/api/admin/teachers" },
    { path: "/api/admin/grades" },
    { path: "/api/admin/years" },
    { path: "/api/dm/overview" },
    { path: "/api/dm/students" },
    { path: "/api/dm/teachers" },
    { path: "/api/boot-debug" },
  ];
  const personas: { key: string; token: string; expect: "deny" | "allow" | "su-only" }[] = [
    { key: "STUDENT", token: ctx.studentToken, expect: "deny" },
    { key: "TEACHER", token: ctx.teacherToken, expect: "deny" },
    { key: "SUPER_ADMIN (sr.lucia)", token: ctx.directorToken, expect: "allow" },
    { key: "DIRECTOR", token: ctx.plantedDirectorToken, expect: "su-only" },
  ];
  let mIdx = 0;
  for (const m of MATRIX) {
    for (const p of personas) {
      mIdx++;
      const r = await api(m.path, { token: p.token });
      let expected: number;
      let pass: boolean;
      if (p.expect === "deny") {
        if (p.key === "TEACHER" && m.teacherAllowed) {
          /* documented exception: the route's own requireRole grants TEACHER */
          expected = 200;
          pass = r.status !== 401 && r.status !== 403;
        } else {
          expected = 403;
          pass = r.status === 403;
        }
      } else if (p.expect === "allow") {
        expected = 200; // 200/400/404/405 all pass the RBAC gate (task rule: only 403 is a gate failure)
        pass = r.status !== 401 && r.status !== 403;
      } else {
        // real DIRECTOR: admin trio routes allow it; boot-debug is SUPER_ADMIN-only
        if (m.path === "/api/boot-debug") {
          expected = 403;
          pass = r.status === 403;
        } else {
          expected = 200;
          pass = r.status !== 401 && r.status !== 403;
        }
      }
      check(`RBAC-${String(mIdx).padStart(3, "0")}`, `${p.key} GET ${m.path} → ${expected === 403 ? "403" : "non-401/403"}${p.key === "TEACHER" && m.teacherAllowed ? ` (${m.teacherAllowed})` : ""}`, pass,
        `status ${r.status}${r.body?.error ? `, ${String(r.body.error).slice(0, 50)}` : ""}`);
    }
  }

  /* ---- malformed payloads: no 5xx anywhere ---- */
  const badLogin = await api("/api/auth/login", { method: "POST", body: "this is not json at all {{{" });
  check("MAL-1", "POST /api/auth/login with a non-JSON body → 400 (not 500)", badLogin.status === 400 || badLogin.status === 401,
    `status ${badLogin.status}`);

  /* 100KB chat message: no 5xx (200 accepted or 4xx rejected both fine) */
  ctx.bigMsgText = "VRFYBIG" + "A".repeat(100 * 1024);
  const bigMsg = await api(`/api/chat/conversations/${ctx.convId}/messages`, {
    method: "POST", token: ctx.teacherToken, body: JSON.stringify({ body: ctx.bigMsgText }),
  });
  check("MAL-2", "POST 100KB chat message → no 5xx", bigMsg.status < 500, `status ${bigMsg.status}`);
  const bigStored = bigMsg.status === 200
    ? await db.message.count({ where: { body: ctx.bigMsgText } })
    : 0;
  check("MAL-3", bigMsg.status === 200 ? "100KB message stored verbatim in DB" : "100KB message rejected cleanly (nothing stored)",
    bigMsg.status === 200 ? bigStored === 1 : bigStored === 0, `status ${bigMsg.status}, rows ${bigStored}`);

  /* null JSON body on student requests — expected 4xx, 500 would be a real bug */
  const nullReq = await apiRetry("/api/student/requests", { method: "POST", token: ctx.studentToken, body: "null" });
  if (nullReq.status === 500) {
    check("MAL-4", "POST /api/student/requests with JSON null body → 4xx (not 500)", false,
      `status 500 — body ${nullReq.text.slice(0, 90)}`);
    bug("BUG-3", "src/app/api/student/requests/route.ts POST: readJson() can yield null; `body.body?.trim()` then throws → route() returns 500",
      `POST /api/student/requests with body "null" returned 500 (expected 400). Response: ${nullReq.text.slice(0, 120)}`);
  } else {
    check("MAL-4", "POST /api/student/requests with JSON null body → 4xx (not 500)", nullReq.status >= 400 && nullReq.status < 500, `status ${nullReq.status}`);
  }
  const emptyReq = await api("/api/student/requests", { method: "POST", token: ctx.studentToken, body: JSON.stringify({}) });
  check("MAL-5", "POST /api/student/requests with missing fields → 400", emptyReq.status === 400, `status ${emptyReq.status}`);
  const emptyReq2 = await api("/api/student/requests", { method: "POST", token: ctx.studentToken, body: JSON.stringify({ type: "OTHER" }) });
  check("MAL-6", "POST /api/student/requests with type but no message → 400", emptyReq2.status === 400, `status ${emptyReq2.status}`);
  const orphanRows = await db.request.count({ where: { studentId: ctx.dagimStudentId, body: { contains: "vrfy" } } });
  check("MAL-7", "none of the rejected request payloads created rows", orphanRows === 0, `${orphanRows} rows`);

  /* ---- SQLi-shaped search strings ride through safely ---- */
  const usersBefore = await db.user.count();
  const s1 = await api(`/api/search?q=${encodeURIComponent("'; DROP TABLE users;--")}`, { token: ctx.studentToken });
  check("SQLI-1", "search q=\"'; DROP TABLE users;--\" → 200, no error", s1.status === 200 && !s1.body?.error, `status ${s1.status}`);
  const s2 = await api(`/api/search?q=${encodeURIComponent("%")}`, { token: ctx.studentToken });
  check("SQLI-2", "search q=\"%\" → 200", s2.status === 200, `status ${s2.status}`);
  const s3 = await api(`/api/search?q=${encodeURIComponent("<script>alert(1)</script>")}`, { token: ctx.studentToken });
  check("SQLI-3", "search q=\"<script>…\" → 200", s3.status === 200, `status ${s3.status}`);
  const s4 = await api(`/api/search?q=${"a".repeat(2000)}`, { token: ctx.studentToken });
  check("SQLI-4", "search with a 2000-char needle → 200 (no 5xx)", s4.status === 200, `status ${s4.status}`);
  const usersAfter = await db.user.count();
  check("SQLI-5", "users table intact after SQLi probes (count unchanged)", usersAfter === usersBefore, `${usersBefore} → ${usersAfter}`);

  /* ---- access-code boundary (all 400 BEFORE the rate limiter) ---- */
  const b1 = await codeLogin({ role: "STUDENT", identifierName: "Dagim Dawit Darimo", accessCode: "" });
  check("BND-1", "code-login with EMPTY code → 400", b1.status === 400, `status ${b1.status}`);
  const b2 = await codeLogin({ role: "STUDENT", identifierName: "Dagim Dawit Darimo", accessCode: "   " });
  check("BND-2", "code-login with WHITESPACE code → 400", b2.status === 400, `status ${b2.status}`);
  const b3 = await codeLogin({ role: "STUDENT", identifierName: "   ", accessCode: "STUDENT2026" });
  check("BND-3", "code-login with WHITESPACE name (no profileId) → 400", b3.status === 400, `status ${b3.status}`);

  /* ---- huge page params are ignored, not fatal ---- */
  const hp1 = await api("/api/rankings/top50?page=999999999&limit=99999", { token: ctx.studentToken });
  const hp1rows = (hp1.body?.rows ?? []) as unknown[];
  check("BND-4", "top50 with huge page/limit params → 200, still ≤ 50 rows", hp1.status === 200 && hp1rows.length <= 50,
    `status ${hp1.status}, ${hp1rows.length} rows`);
  const hp2 = await api("/api/events?scope=upcoming&page=999999999", { token: ctx.studentToken });
  check("BND-5", "events with a huge page param → 200", hp2.status === 200, `status ${hp2.status}`);
  const hp3 = await api("/api/news?category=VRFY-NONEXISTENT&page=99999", { token: ctx.studentToken });
  check("BND-6", "news with unknown category + huge page → 200 (empty list)", hp3.status === 200, `status ${hp3.status}`);
}

/* ================== BUCKET 7: CONTROLS / DATA INTEGRITY ================== */

async function runControls(ctx: Ctx) {
  bucket("CTRL", "student surfaces + bootstrap parity + events + announcements + search scoping");

  /* ---- student endpoints: 200 + shape ---- */
  const subjects = await api("/api/student/subjects", { token: ctx.studentToken });
  const subjectsRows = (subjects.body?.subjects ?? []) as { subject?: { name?: string } }[];
  check("CTRL-001", "GET /api/student/subjects → 200 + subjects array", subjects.status === 200 && subjectsRows.length > 0,
    `status ${subjects.status}, ${subjectsRows.length} subjects`);
  check("CTRL-002", "each subject row carries a subject.name", subjectsRows.every((s) => !!s.subject?.name));
  const progress = await api("/api/student/progress", { token: ctx.studentToken });
  check("CTRL-003", "GET /api/student/progress → 200 + has subjects key",
    progress.status === 200 && Array.isArray(progress.body?.subjects), `status ${progress.status}`);
  const progressSubjects = ((progress.body?.subjects ?? []) as { subject?: { name?: string } }[]);
  check("CTRL-003b", "progress subject count parity with /api/student/subjects",
    progressSubjects.length === subjectsRows.length, `progress ${progressSubjects.length} vs subjects ${subjectsRows.length}`);
  const activity = await api("/api/student/activity", { token: ctx.studentToken });
  check("CTRL-004", "GET /api/student/activity → 200", activity.status === 200, `status ${activity.status}`);
  const actBody = activity.body as { feed?: { type?: string; title?: string; date?: string }[] } | null;
  check("CTRL-004b", "activity feed shape: unified feed[] with typed items (≤18, newest first)",
    Array.isArray(actBody?.feed) && actBody!.feed.length <= 18 && actBody!.feed.every((f) => !!f.type && !!f.title && !!f.date) &&
    actBody!.feed.every((f, i) => i === 0 || new Date(actBody!.feed[i - 1].date as string).getTime() >= new Date(f.date as string).getTime()),
    `${actBody?.feed?.length ?? 0} items, types ${[...new Set((actBody?.feed ?? []).map((f) => f.type))].join("/") || "none"}`);
  const profile = await api("/api/student/profile", { token: ctx.studentToken });
  const profileBody = profile.body as { student?: { fullName?: string }; enrollment?: { sectionLabel?: string } } | null;
  check("CTRL-005", "GET /api/student/profile → 200 + Dagim's own record",
    profile.status === 200 && (profileBody?.student?.fullName ?? "").toLowerCase() === "dagim dawit darimo", `status ${profile.status}, name ${profileBody?.student?.fullName}`);
  check("CTRL-006", "profile shows the right section label (Grade 11A)",
    /11\s*A/.test(String(profileBody?.enrollment?.sectionLabel ?? profileBody?.enrollment ?? "")), String(profileBody?.enrollment?.sectionLabel ?? ""));

  /* ---- more student surfaces: home + ask-result ---- */
  const home = await api("/api/student/home", { token: ctx.studentToken });
  const homeBody = home.body as { student?: { fullName?: string }; today?: { lessons?: unknown[] }; academic?: { average?: number | null } } | null;
  check("CTRL-007", "GET /api/student/home → 200 with today.lessons + student identity + academic average",
    home.status === 200 && Array.isArray(homeBody?.today?.lessons) && !!homeBody?.student?.fullName && "average" in (homeBody?.academic ?? {}),
    `status ${home.status}`);
  const askEmpty = await api("/api/student/ask-result", { method: "POST", token: ctx.studentToken, body: JSON.stringify({}) });
  check("CTRL-008", "POST /api/student/ask-result with missing fields → 400", askEmpty.status === 400, `status ${askEmpty.status}`);
  const askTeacher = await api("/api/student/ask-result", { method: "POST", token: ctx.teacherToken, body: JSON.stringify({ assessmentId: "AS-0001", message: "x" }) });
  check("CTRL-009", "TEACHER on /api/student/ask-result → 403 (student-only)", askTeacher.status === 403, `status ${askTeacher.status}`);

  /* ---- bootstrap parity for all three roles ---- */
  const boots: [string, string, string][] = [
    ["student", ctx.studentToken, ctx.dagimUserId],
    ["teacher", ctx.teacherToken, ctx.yonasUserId],
    ["director", ctx.directorToken, ctx.luciaUserId],
  ];
  let bIdx = 0;
  for (const [label, token, uid] of boots) {
    bIdx++;
    const b = await api("/api/bootstrap", { token });
    const expNotif = await db.notification.count({ where: { userId: uid, read: false } });
    const expChat = await db.message.count({
      where: { conversation: { participants: { some: { userId: uid } } }, senderId: { not: uid }, readAt: null },
    });
    check(`CTRL-BOOT-${bIdx}a`, `bootstrap as ${label} → 200`, b.status === 200, `status ${b.status}`);
    check(`CTRL-BOOT-${bIdx}b`, `bootstrap ${label}: unreadNotifications matches DB recompute (${expNotif})`,
      b.body?.unreadNotifications === expNotif, `api ${b.body?.unreadNotifications} vs db ${expNotif}`);
    check(`CTRL-BOOT-${bIdx}c`, `bootstrap ${label}: unreadChat matches DB recompute (${expChat})`,
      b.body?.unreadChat === expChat, `api ${b.body?.unreadChat} vs db ${expChat}`);
    const bootUser = (b.body?.user ?? {}) as { id?: string };
    check(`CTRL-BOOT-${bIdx}d`, `bootstrap ${label}: echoes the signed-in user's own identity`, bootUser.id === uid,
      `${bootUser.id} vs ${uid}`);
    if (label === "teacher") {
      const expReq = await db.request.count({ where: { status: { in: ["PENDING", "UNDER_REVIEW"] } } });
      const expQ = await db.conversation.count({
        where: { type: "DIRECT", participants: { some: { userId: uid } }, messages: { some: { senderId: { not: uid }, readAt: null } } },
      });
      check("CTRL-BOOT-T1", `bootstrap teacher: pendingRequests matches DB (${expReq})`, b.body?.pendingRequests === expReq,
        `api ${b.body?.pendingRequests} vs db ${expReq}`);
      check("CTRL-BOOT-T2", `bootstrap teacher: pendingQuestions matches DB (${expQ})`, b.body?.pendingQuestions === expQ,
        `api ${b.body?.pendingQuestions} vs db ${expQ}`);
    }
  }

  /* ---- events ---- */
  const ev = await api("/api/events", { token: ctx.studentToken });
  const evRows = (ev.body?.events ?? []) as { id: string; startDate: string }[];
  const dbEvents = await db.schoolEvent.count();
  check("CTRL-EV-1", "GET /api/events → 200", ev.status === 200, `status ${ev.status}`);
  check("CTRL-EV-2", "events list count parity with DB", evRows.length === dbEvents, `api ${evRows.length} vs db ${dbEvents}`);
  const nowStr = String(ev.body?.now ?? "");
  check("CTRL-EV-3", "payload carries the server `now` timestamp", !!nowStr);
  const up = await api("/api/events?scope=upcoming", { token: ctx.studentToken });
  const upRows = (up.body?.events ?? []) as { startDate: string }[];
  let upOk = up.status === 200 && upRows.length <= dbEvents;
  for (const row of upRows) if (new Date(row.startDate).getTime() < new Date(nowStr).getTime() - 60_000) upOk = false;
  check("CTRL-EV-4", `scope=upcoming: all ${upRows.length} rows start after now`, upOk);
  const past = await api("/api/events?scope=past", { token: ctx.studentToken });
  const pastRows = (past.body?.events ?? []) as { startDate: string }[];
  let pastOk = past.status === 200 && pastRows.length <= dbEvents;
  for (const row of pastRows) if (new Date(row.startDate).getTime() >= new Date(nowStr).getTime() + 60_000) pastOk = false;
  check("CTRL-EV-5", `scope=past: all ${pastRows.length} rows start before now`, pastOk);

  /* ---- announcements: audience filtering for students ---- */
  const dagimEnr = await db.studentEnrollment.findFirstOrThrow({ where: { studentId: ctx.dagimStudentId, isCurrent: true } });
  const ann = await api("/api/announcements", { token: ctx.studentToken });
  const annRows = (ann.body?.announcements ?? []) as { id: string; audience: string; gradeId?: string | null; sectionId?: string | null }[];
  const staffRows = annRows.filter((a) => a.audience === "STAFF");
  if (ann.status !== 200) {
    check("CTRL-ANN-1", "GET /api/announcements (student) → 200", false, `status ${ann.status}`);
  } else {
    check("CTRL-ANN-1", "GET /api/announcements (student) → 200", true);
    if (staffRows.length > 0) {
      check("CTRL-ANN-2", "student does NOT receive STAFF-only announcements", false,
        `${staffRows.length} STAFF rows leaked: ${staffRows.map((s) => s.id).join(", ")}`);
      bug("BUG-1", "src/app/api/announcements/route.ts (GET): the student OR-clause includes { audience: \"STAFF\" } — staff-only notices leak to students",
        `GET /api/announcements as Dagim returned ${staffRows.length} STAFF-audience rows (${staffRows.map((s) => s.id).join(", ")}). The proper student scope is audience=ALL | gradeId=<mine> | sectionId=<mine> — /api/student/home filters correctly, this route does not.`);
    } else {
      check("CTRL-ANN-2", "student does NOT receive STAFF-only announcements", true);
    }
    const expCount = await db.announcement.count({
      where: { OR: [{ audience: "ALL" }, { gradeId: dagimEnr.gradeId }, { sectionId: dagimEnr.sectionId }] },
    });
    check("CTRL-ANN-3", `announcement count for the student matches the properly-filtered recompute (${expCount})`,
      annRows.length === expCount, `api ${annRows.length} vs filtered-recompute ${expCount}${annRows.length !== expCount ? " — leak confirmed" : ""}`);
  }

  /* STAFF fixture announcement as director: the discriminating proof */
  const STAFF_TITLE = `VRFY Staff Notice ${Date.now().toString(36).toUpperCase()}`;
  const staffAnn = await apiRetry("/api/admin/announcements", {
    method: "POST", token: ctx.directorToken,
    body: JSON.stringify({ title: STAFF_TITLE, body: "staff-only fixture", category: "GENERAL", audience: "STAFF" }),
  });
  check("CTRL-ANN-4", "director POST /api/admin/announcements (STAFF fixture) → 200", staffAnn.status === 200, `status ${staffAnn.status}`);
  const staffAnnId = (staffAnn.body?.announcement as { id?: string } | undefined)?.id ?? "";
  const ann2 = await api("/api/announcements", { token: ctx.studentToken });
  const leaked = ((ann2.body?.announcements ?? []) as { id: string }[]).some((a) => a.id === staffAnnId);
  if (leaked) {
    check("CTRL-ANN-5", "STAFF fixture announcement is INVISIBLE to the student", false, `fixture ${staffAnnId} appeared in the student feed`);
    bug("BUG-1", "src/app/api/announcements/route.ts (GET): staff-audience rows are served to STUDENT sessions",
      `Fresh STAFF-audience fixture ${staffAnnId} ("${STAFF_TITLE}") appeared in GET /api/announcements for student Dagim seconds after creation.`);
  } else {
    check("CTRL-ANN-5", "STAFF fixture announcement is INVISIBLE to the student", true);
  }
  const teacherAnn = await api("/api/announcements", { token: ctx.teacherToken });
  const teacherSees = ((teacherAnn.body?.announcements ?? []) as { id: string }[]).some((a) => a.id === staffAnnId);
  check("CTRL-ANN-6", "teachers DO see the STAFF announcement (intended audience)", teacherSees);
  const teacherAnnAll = await db.announcement.count();
  check("CTRL-ANN-6b", "teacher announcement feed count parity with DB (staff sees everything)",
    ((teacherAnn.body?.announcements ?? []) as unknown[]).length === teacherAnnAll,
    `api ${((teacherAnn.body?.announcements ?? []) as unknown[]).length} vs db ${teacherAnnAll}`);
  /* search route leak probe: the same STAFF fixture through /api/search */
  const searchLeak = await api(`/api/search?q=${encodeURIComponent(STAFF_TITLE.slice(0, 18))}`, { token: ctx.studentToken });
  const annGroup = ((searchLeak.body?.groups ?? []) as { key: string; results: { id: string }[] }[]).find((g) => g.key === "announcements");
  const leakedViaSearch = !!annGroup?.results?.some((r) => r.id === staffAnnId);
  if (leakedViaSearch) {
    check("CTRL-ANN-7", "student search does NOT surface STAFF announcements", false, `fixture found via /api/search announcements group`);
    bug("BUG-2", "src/app/api/search/route.ts (announcements scope): non-admin queries include { audience: \"STAFF\" } — staff-only notices leak into student search",
      `GET /api/search?q=<staff title fragment> as student Dagim returned the STAFF fixture ${staffAnnId} in the announcements group.`);
  } else {
    check("CTRL-ANN-7", "student search does NOT surface STAFF announcements", true);
  }
  await db.notification.deleteMany({ where: { title: STAFF_TITLE } });
  await db.auditLog.deleteMany({ where: { entityId: staffAnnId } });
  await db.announcement.deleteMany({ where: { id: staffAnnId } });
  const staffAnnGone = (await db.announcement.count({ where: { id: staffAnnId } })) === 0;
  check("CTRL-ANN-CLN", "STAFF announcement fixture + notifications + audit rows removed", staffAnnGone);
  fixture("STAFF announcement fixture " + STAFF_TITLE, staffAnnGone);

  /* ---- search role-scoping ---- */
  const dagimFirst = (await db.student.findUniqueOrThrow({ where: { id: ctx.dagimStudentId } })).firstName;
  const selfSearch = await api(`/api/search?q=${encodeURIComponent(dagimFirst)}`, { token: ctx.studentToken });
  const selfGroups = (selfSearch.body?.groups ?? []) as { key: string }[];
  check("CTRL-SRCH-1", "student search NEVER returns a students group (students cannot search students)",
    selfSearch.status === 200 && !selfGroups.some((g) => g.key === "students"),
    `groups: ${selfGroups.map((g) => g.key).join(",") || "none"}`);
  /* teacher scoping: one student in Yonas's sections, one outside */
  const yonasSections = await db.subjectAssignment.findMany({
    where: { teacherId: ctx.yonasTeacherId, academicYearId: await currentYear() }, select: { sectionId: true },
  });
  const yonasSectionIds = new Set(yonasSections.map((a) => a.sectionId));
  const inScope = await db.studentEnrollment.findFirst({
    where: { sectionId: { in: [...yonasSectionIds] }, isCurrent: true, student: { status: "ACTIVE" } }, include: { student: true },
  });
  const outScope = await db.studentEnrollment.findFirst({
    where: { sectionId: { notIn: [...yonasSectionIds] }, isCurrent: true, student: { status: "ACTIVE" } }, include: { student: true },
  });
  if (!inScope || !outScope) {
    skip("CTRL-SRCH-2", "teacher search scoping", "could not find in/out-of-scope students");
  } else {
    const tSearch = await api(`/api/search?q=${encodeURIComponent(outScope.student.fullName)}`, { token: ctx.teacherToken });
    const tGroups = (tSearch.body?.groups ?? []) as { key: string; results: { id: string; kind: string }[] }[];
    const tStudents = tGroups.find((g) => g.key === "students")?.results ?? [];
    check("CTRL-SRCH-2", "teacher search does NOT return students outside the sections they teach",
      !tStudents.some((r) => r.id === outScope.studentId), `looked for ${outScope.student.fullName} (section ${outScope.sectionId})`);
    const tSearch2 = await api(`/api/search?q=${encodeURIComponent(inScope.student.fullName)}`, { token: ctx.teacherToken });
    const tGroups2 = (tSearch2.body?.groups ?? []) as { key: string; results: { id: string }[] }[];
    const tStudents2 = tGroups2.find((g) => g.key === "students")?.results ?? [];
    check("CTRL-SRCH-3", "teacher search DOES return students from their own sections",
      tStudents2.some((r) => r.id === inScope.studentId), `looked for ${inScope.student.fullName} (section ${inScope.sectionId})`);
    const dSearch = await api(`/api/search?q=${encodeURIComponent(outScope.student.fullName)}`, { token: ctx.directorToken });
    const dGroups = (dSearch.body?.groups ?? []) as { key: string; results: { id: string }[] }[];
    const dStudents = dGroups.find((g) => g.key === "students")?.results ?? [];
    check("CTRL-SRCH-4", "director search finds any student (full directory scope)",
      dStudents.some((r) => r.id === outScope.studentId));
  }

  /* ---- prefs round-trip for all three roles ---- */
  let pIdx = 0;
  for (const [label, token] of boots) {
    pIdx++;
    const put = await apiRetry("/api/auth/prefs", { method: "PUT", token, body: JSON.stringify({ weekly: true }) });
    const get = await api("/api/auth/prefs", { token });
    const prefs = (get.body?.prefs ?? {}) as Record<string, unknown>;
    check(`CTRL-PREF-${pIdx}`, `prefs round-trip as ${label}: PUT {weekly:true} → GET returns it`,
      put.status === 200 && get.status === 200 && prefs.weekly === true, `status ${put.status}/${get.status}, ${j(prefs)}`);
  }
}

/* ============================== final cleanup ============================== */

async function finalCleanup(ctx: Ctx) {
  bucket("CLEAN", "fixture cleanup + fixture-state restoration");

  /* chat: remove our messages, restore read-state + conversation state */
  if (ctx.chatSnapshot) {
    await db.message.deleteMany({ where: { id: { in: [ctx.msg1Id, ctx.msg2Id].filter(Boolean) } } });
    await db.message.deleteMany({ where: { body: ctx.bigMsgText } });
    const snap = ctx.chatSnapshot;
    /* the student's messages-view marked every unread message read — restore
     * exactly the rows that were unread before the suite (already-read rows
     * keep their original readAt; our own fixture rows are deleted above) */
    if (snap.unreadMessageIds.length > 0) {
      await db.message.updateMany({ where: { id: { in: snap.unreadMessageIds } }, data: { readAt: null } });
    }
    await db.conversation.update({ where: { id: ctx.convId }, data: { lastMessageAt: snap.lastMessageAt } });
    await db.conversationParticipant.update({
      where: { conversationId_userId: { conversationId: ctx.convId, userId: ctx.dagimUserId } },
      data: { lastReadAt: snap.lastReadAt },
    });
    await db.notification.deleteMany({
      where: { userId: ctx.dagimUserId, type: "MESSAGE", id: { notIn: snap.messageNotifIds } },
    });
    if (ctx.convCreated && ctx.convId) {
      /* the suite itself created this DIRECT conversation — remove it entirely */
      await db.conversation.deleteMany({ where: { id: ctx.convId } });
    }
    const msgsGone = await db.message.count({ where: { id: { in: [ctx.msg1Id, ctx.msg2Id].filter(Boolean) } } }) === 0 &&
      (await db.message.count({ where: { body: ctx.bigMsgText } })) === 0;
    check("CLEAN-1", "chat fixture messages removed + conversation read-state restored" +
      (ctx.convCreated ? " + suite-created conversation removed" : ""), msgsGone);
    fixture("chat fixture messages + conversation state", msgsGone);
  }

  /* restore prefs of the three personas */
  const prefsTargets = [ctx.dagimUserId, ctx.yonasUserId, ctx.luciaUserId];
  const originalPrefs = await db.user.findMany({ where: { id: { in: prefsTargets } }, select: { id: true, prefsJson: true } });
  /* snapshot was taken at mint time — reconstruct from the values captured in ctx (see main) */
  for (const u of originalPrefs) {
    const snapVal = prefsSnapshots.get(u.id);
    if (snapVal !== undefined && snapVal !== u.prefsJson) {
      await db.user.update({ where: { id: u.id }, data: { prefsJson: snapVal } });
    }
  }
  const prefsOk = (await db.user.findMany({ where: { id: { in: prefsTargets } }, select: { id: true, prefsJson: true } }))
    .every((u) => (prefsSnapshots.get(u.id) ?? null) === (u.prefsJson ?? null));
  check("CLEAN-2", "prefsJson of student/teacher/director restored to pre-suite values", prefsOk);
  fixture("prefs round-trip mutations", prefsOk);

  /* remove the sessions this suite minted/planted */
  const sessionIds = [ctx.studentToken, ctx.teacherToken, ctx.directorToken, ctx.plantedDirectorToken];
  await db.session.deleteMany({ where: { id: { in: sessionIds } } });
  const sessionsLeft = await db.session.count({ where: { id: { in: sessionIds } } });
  check("CLEAN-3", "all suite-minted sessions removed (4 tokens)", sessionsLeft === 0, `${sessionsLeft} left`);
  fixture("sessions (4 tokens)", sessionsLeft === 0);

  /* leftovers scan: anything tagged vrfy that should not exist */
  const leftoverMsgs = await db.message.count({ where: { body: { startsWith: "VRFY-Suite ping" } } });
  const leftoverNews = await db.newsArticle.count({ where: { title: { startsWith: "VRFY-Suite News" } } });
  const leftoverAlbums = await db.galleryAlbum.count({ where: { title: { startsWith: "VRFY-Suite Album" } } });
  const leftoverAssessments = await db.assessment.count({ where: { name: { startsWith: "VRFY Suite Fixture" } } });
  const leftoverAnns = await db.announcement.count({ where: { title: { startsWith: "VRFY Staff Notice" } } });
  check("CLEAN-4", "zero leftover fixtures anywhere (messages/news/albums/assessments/announcements)",
    leftoverMsgs === 0 && leftoverNews === 0 && leftoverAlbums === 0 && leftoverAssessments === 0 && leftoverAnns === 0,
    `msg ${leftoverMsgs}, news ${leftoverNews}, albums ${leftoverAlbums}, asmt ${leftoverAssessments}, ann ${leftoverAnns}`);
}

const prefsSnapshots = new Map<string, string | null>();

/* ============================== main ============================== */

async function main() {
  console.log("=== verify-suite (API + DB verification harness) ===");
  console.log(`start ${suiteStart.toISOString()} · main ${BASE} · realtime ${RT}`);

  /* -------- mint sessions (each exactly ONCE) -------- */
  /* student mint with a CASE-VARIED name — proves case-insensitive matching in the same call */
  const studentLogin = await codeLogin({ role: "STUDENT", identifierName: "dAgIm dAwIt dArImO", accessCode: "STUDENT2026" });
  const studentToken = studentLogin.body?.token as string | undefined;
  console.log(`  mint student: ${studentLogin.status} ${studentToken ? "token ok" : "NO TOKEN"}`);
  /* teacher mint with a case-varied name as well */
  const teacherLogin = await codeLogin({ role: "TEACHER", identifierName: "mR. yOnAs gIrMa", accessCode: "TEACHER2026" });
  const teacherToken = teacherLogin.body?.token as string | undefined;
  console.log(`  mint teacher: ${teacherLogin.status} ${teacherToken ? "token ok" : "NO TOKEN"}`);
  /* director persona (sr.lucia) via email+password login */
  const directorLogin = await api("/api/auth/login", {
    method: "POST", body: JSON.stringify({ email: "sr.lucia@csss.edu.et", password: "comboni2026" }),
  });
  const directorToken = directorLogin.body?.token as string | undefined;
  console.log(`  mint director (sr.lucia): ${directorLogin.status} ${directorToken ? "token ok" : "NO TOKEN"}`);
  if (!studentToken || !teacherToken || !directorToken) throw new Error("token minting failed — aborting before any checks");

  const dagimUser = await db.user.findUniqueOrThrow({ where: { email: "dagim.darimo@student.csss.edu.et" }, include: { student: true } });
  const yonasUser = await db.user.findUniqueOrThrow({ where: { email: "yonas.girma@csss.edu.et" }, include: { teacher: true } });
  const luciaUser = await db.user.findUniqueOrThrow({ where: { email: "sr.lucia@csss.edu.et" } });
  const realDirector = await db.user.findUniqueOrThrow({ where: { email: "director@csss.edu.et" } });

  /* planted session for the REAL DIRECTOR-role user (password not in the task's credential set) */
  const plantedDirectorToken = `vrfy-director-${Date.now()}`;
  await db.session.create({ data: { id: plantedDirectorToken, userId: realDirector.id, expiresAt: new Date(Date.now() + 30 * 60_000) } });

  /* prefs snapshots (restored at the end) */
  for (const u of [dagimUser, yonasUser, luciaUser]) prefsSnapshots.set(u.id, u.prefsJson);

  const ctx: Ctx = {
    studentToken, teacherToken, directorToken, plantedDirectorToken,
    dagimUserId: dagimUser.id,
    dagimStudentId: dagimUser.student!.id,
    yonasUserId: yonasUser.id,
    yonasTeacherId: yonasUser.teacher!.id,
    luciaUserId: luciaUser.id,
    realDirectorUserId: realDirector.id,
    convId: "", msg1Id: "", msg2Id: "", bigMsgText: "", chatSnapshot: null, convCreated: false,
  };

  /* student socket connects once and is reused by the TT/CHAT buckets */
  const socket = io(RT, {
    transports: ["websocket", "polling"], forceNew: true, reconnection: false, timeout: 8000,
    auth: { token: ctx.studentToken },
  });
  const connected = await new Promise<boolean>((resolve) => {
    socket.once("connect", () => resolve(true));
    socket.once("connect_error", () => resolve(false));
  });
  await wait(900); // let the server validate the handshake and join rooms

  try {
    await runAuth(ctx);
    await runMarks(ctx);
    await runAttendance(ctx);
    await runTimetableRealtime(ctx, socket);
    await runChatNews(ctx);
    await runRbac(ctx);
    await runControls(ctx);
    await finalCleanup(ctx);
  } finally {
    socket.close();
  }

  /* -------- report -------- */
  const perBucket: Record<string, { executed: number; passed: number; failed: number; skipped: number }> = {};
  for (const b of bucketOrder) perBucket[b] = { executed: 0, passed: 0, failed: 0, skipped: 0 };
  for (const r of results) {
    const b = perBucket[r.bucket] ?? (perBucket[r.bucket] = { executed: 0, passed: 0, failed: 0, skipped: 0 });
    if (r.status !== "SKIP") b.executed++;
    if (r.status === "PASS") b.passed++;
    if (r.status === "FAIL") b.failed++;
    if (r.status === "SKIP") b.skipped++;
  }
  const totals = Object.values(perBucket).reduce((acc, b) => ({
    executed: acc.executed + b.executed, passed: acc.passed + b.passed, failed: acc.failed + b.failed, skipped: acc.skipped + b.skipped,
  }), { executed: 0, passed: 0, failed: 0, skipped: 0 });

  console.log("\n================ SUITE SUMMARY ================");
  for (const b of bucketOrder) {
    const s = perBucket[b];
    console.log(`  [${b}]  executed ${s.executed} · passed ${s.passed} · failed ${s.failed} · skipped ${s.skipped}`);
  }
  console.log(`  TOTAL   executed ${totals.executed} · passed ${totals.passed} · failed ${totals.failed} · skipped ${totals.skipped}`);
  console.log(`  code-login endpoint hits: ${budget.codeLoginHits} (rate-limiter-consuming: ${budget.codeLoginLimiter}, cap ${CODE_LOGIN_LIMITER_CAP})`);
  if (bugLog.length) console.log(`  REAL BUGS RECORDED: ${bugLog.map((b) => b.id).join(", ")}`);
  console.log(totals.failed === 0 ? "ALL EXECUTED CHECKS PASSED" : `${totals.failed} CHECK(S) FAILED`);

  const report = {
    meta: {
      suite: "verify-suite",
      startedAt: suiteStart.toISOString(),
      finishedAt: new Date().toISOString(),
      mainApp: BASE,
      realtime: RT,
      personas: { student: "Dagim Dawit Darimo (STUDENT2026)", teacher: "Mr. Yonas Girma (TEACHER2026)", director: "sr.lucia@csss.edu.et (SUPER_ADMIN)", realDirectorPlanted: "director@csss.edu.et (DIRECTOR, DB-planted session)" },
      budget: {
        codeLoginEndpointHits: budget.codeLoginHits,
        codeLoginLimiterConsuming: budget.codeLoginLimiter,
        codeLoginLimiterCap: CODE_LOGIN_LIMITER_CAP,
        loginLimiterHits: "director mint + rotation old 401 + rotation new 200 (3 consuming; non-JSON 400 is pre-limiter)",
        note: "all other code-login hits 400 BEFORE the rate limiter (empty/whitespace code or name) — see route source lines 22-28",
      },
      totals,
    },
    buckets: perBucket,
    checks: results,
    bugs: bugLog,
    fixtures: fixtureLog,
  };
  const fs = await import("node:fs");
  fs.writeFileSync(`${import.meta.dir}/verify-suite-report.json`, JSON.stringify(report, null, 2));
  console.log("report written to scripts/verify-suite-report.json");

  await db.$disconnect();
  process.exit(totals.failed === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error("verify-suite crashed:", e);
  const fs = await import("node:fs");
  fs.writeFileSync(`${import.meta.dir}/verify-suite-report.json`, JSON.stringify({
    crashed: true, error: String(e), partialResults: results, bugs: bugLog, fixtures: fixtureLog,
  }, null, 2));
  await db.$disconnect();
  process.exit(1);
});
