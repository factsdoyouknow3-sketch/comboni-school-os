/**
 * VERIFY MATH INTEGRITY — the arithmetic truth battery.
 *
 *   bun scripts/verify-math.ts
 *
 * 1. Term/year average parity: recompute via raw Prisma the overall
 *    average of 5 sample students (across sections) and compare with the
 *    shared lib (studentOverallAverage / cohortOverallAverages), tolerance 1e-9.
 *    Plus: Dagim's current-term report-card average vs an independent
 *    term-scoped raw recompute (via the /api/student/report-card endpoint).
 * 2. Rank tie test: find two students in one section with equal averages
 *    and assert the tie rule the school actually configures (SchoolSetting
 *    grading.rankTieBreak — "none" → ORDINAL ranking, i.e. distinct
 *    consecutive positions and no skipped rank; NOT competition 1,2,2,4).
 * 3. Top-50 parity: recompute the leaderboard independently and assert
 *    order + scores match GET /api/rankings/top50 (student session via
 *    POST /api/auth/code-login, token in x-session-token).
 * 4. Attendance flip: for homeroom section 11A (Mr. Yonas Girma) submit a
 *    date as LATE for a sample student through the same code path the
 *    teacher route uses (lib saveDay), then resubmit as PRESENT through
 *    the real POST /api/teacher/attendance — LATE count must drop by
 *    exactly 1 and no duplicate (student, date) row may exist.
 * 5. Publish transaction: out-of-range score rejects the whole publish
 *    with 400 and leaves the DB untouched; a valid small publish writes
 *    results and fans out to all four audiences; an identical resubmit
 *    is idempotent (same rows count). The 409 rescale guardrail and its
 *    confirmRescale capping are asserted too, plus a simulated mid-loop
 *    failure proving db.$transaction rolls the whole publish back.
 */
import { PrismaClient } from "@prisma/client";
import { studentOverallAverage, studentRank, cohortOverallAverages } from "../src/lib/compute";
import { getGradingRules } from "../src/lib/grading";
import { saveDay } from "../src/lib/daily-attendance";

const db = new PrismaClient();
const BASE = "http://localhost:3000";

let failures = 0;
function check(label: string, pass: boolean, detail = "") {
  if (!pass) failures++;
  console.log(` ${pass ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
}

async function api(path: string, init: FetchInit & { token?: string } = {}) {
  const { token, ...rest } = init;
  const res = await fetch(`${BASE}${path}`, {
    ...rest,
    headers: { "content-type": "application/json", ...(token ? { "x-session-token": token } : {}), ...(rest.headers ?? {}) },
  });
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON */
  }
  return { status: res.status, body: body as Record<string, unknown> | null };
}

/** The sandbox dev server's pooled SQLite handles can transiently fail
 *  writes with 500 ("attempt to write a readonly database") whenever a
 *  concurrent agent's git operation swaps db/custom.db under it. Retrying
 *  rides out those windows — a request our code rejects (400/401/403/409)
 *  is never retried. */
async function apiRetry(path: string, init: Parameters<typeof api>[1] = {}, attempts = 4) {
  let last = { status: 0, body: null as Record<string, unknown> | null };
  for (let i = 0; i < attempts; i++) {
    last = await api(path, init);
    if (last.status < 500) return last;
    await new Promise((r) => setTimeout(r, 1500));
  }
  return last;
}

type FetchInit = RequestInit;

async function login(role: "STUDENT" | "TEACHER", identifierName: string, accessCode: string) {
  let last: { status: number; body: Record<string, unknown> | null } = { status: 0, body: null };
  for (let i = 0; i < 6; i++) {
    last = await api("/api/auth/code-login", { method: "POST", body: JSON.stringify({ role, identifierName, accessCode }) });
    if (last.status === 200 && last.body?.token) return last.body.token as string;
    if (last.status !== 500) break; // only infra 500s are worth retrying
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(`login failed for ${identifierName}: ${last.status} ${JSON.stringify(last.body)}`);
}

/* ---------- independent recompute (raw Prisma, no shared lib) ---------- */

/** Overall average the way the shared lib defines it: per subject pct of
 * (Σscores / Σmax) over published assessments, mean of subject pcts. */
async function rawOverallAverage(studentId: string): Promise<number | null> {
  const enr = await db.studentEnrollment.findFirst({ where: { studentId, isCurrent: true } });
  if (!enr) return null;
  const assignments = await db.subjectAssignment.findMany({
    where: { sectionId: enr.sectionId, academicYearId: enr.academicYearId },
    include: { subject: { select: { name: true } } },
  });
  const perSubject: { name: string; pct: number }[] = [];
  for (const a of assignments) {
    const rows = await db.result.findMany({
      where: { studentId, assessment: { status: "PUBLISHED", subjectAssignmentId: a.id } },
      select: { score: true, assessment: { select: { maxScore: true } } },
    });
    if (rows.length === 0) continue;
    const score = rows.reduce((s, r) => s + r.score, 0);
    const max = rows.reduce((s, r) => s + r.assessment.maxScore, 0);
    perSubject.push({ name: a.subject.name, pct: Math.round((score / max) * 1000) / 10 });
  }
  if (perSubject.length === 0) return null;
  perSubject.sort((x, y) => x.name.localeCompare(y.name));
  const mean = perSubject.reduce((s, p) => s + p.pct, 0) / perSubject.length;
  return Math.round(mean * 10) / 10;
}

/** Term-scoped subject ledger, same as the report card builds. */
async function rawTermAverage(studentId: string, termId: string | null): Promise<number | null> {
  const enr = await db.studentEnrollment.findFirst({ where: { studentId, isCurrent: true } });
  if (!enr) return null;
  const assignments = await db.subjectAssignment.findMany({
    where: { sectionId: enr.sectionId, academicYearId: enr.academicYearId },
    include: { subject: { select: { name: true } } },
  });
  const perSubject: { name: string; pct: number }[] = [];
  for (const a of assignments) {
    const rows = await db.result.findMany({
      where: { studentId, assessment: { status: "PUBLISHED", subjectAssignmentId: a.id, ...(termId ? { termId } : {}) } },
      select: { score: true, assessment: { select: { maxScore: true } } },
    });
    if (rows.length === 0) continue;
    const score = rows.reduce((s, r) => s + r.score, 0);
    const max = rows.reduce((s, r) => s + r.assessment.maxScore, 0);
    perSubject.push({ name: a.subject.name, pct: Math.round((score / max) * 1000) / 10 });
  }
  if (perSubject.length === 0) return null;
  perSubject.sort((x, y) => x.name.localeCompare(y.name));
  return Math.round((perSubject.reduce((s, p) => s + p.pct, 0) / perSubject.length) * 10) / 10;
}

/* ============================== 1. AVERAGES ============================== */
async function checkAverages() {
  console.log("\n--- 1. average parity (raw Prisma recompute vs shared lib) ---");
  // 5 sample students across 5 different sections, each with published results
  const yearRow = await db.academicYear.findFirstOrThrow({ where: { isCurrent: true } });
  const sampleSections = await db.section.findMany({ take: 5 });
  const samples: string[] = [];
  for (const sec of sampleSections) {
    const one = await db.studentEnrollment.findFirst({
      where: { sectionId: sec.id, isCurrent: true, academicYearId: yearRow.id },
      include: { student: { select: { id: true } } },
    });
    if (one) samples.push(one.studentId);
  }
  check("5 sample students gathered across sections", samples.length === 5, samples.join(", "));
  for (const sid of samples) {
    const [raw, lib, groupedAll] = await Promise.all([
      rawOverallAverage(sid),
      studentOverallAverage(sid),
      (async () => {
        const enr = await db.studentEnrollment.findFirst({ where: { studentId: sid, isCurrent: true } });
        const peers = await db.studentEnrollment.findMany({
          where: { sectionId: enr!.sectionId, isCurrent: true },
          select: { studentId: true, sectionId: true, academicYearId: true },
        });
        return (await cohortOverallAverages(peers)).get(sid) ?? null;
      })(),
    ]);
    const a = raw ?? 0;
    const b = lib ?? 0;
    const c = groupedAll ?? 0;
    check(
      `student ${sid} average parity (raw=${raw} lib=${lib} grouped=${groupedAll})`,
      Math.abs(a - b) <= 1e-9 && Math.abs(a - c) <= 1e-9,
    );
  }

  // term-scoped parity against the report-card endpoint (Dagim's session)
  const dagim = "ST-2026-0007";
  const studentToken = await login("STUDENT", "Dagim Dawit Darimo", "STUDENT2026");
  const rc = await api("/api/student/report-card", { token: studentToken });
  check("report card endpoint 200 for Dagim", rc.status === 200);
  if (rc.status === 200 && rc.body) {
    const termId = (rc.body.activeTermId as string | null) ?? null;
    const apiAvg = rc.body.average as number | null;
    const rawAvg = await rawTermAverage(dagim, termId);
    check(
      `Dagim current-term report-card average parity (api=${apiAvg} raw=${rawAvg}, term=${termId})`,
      apiAvg !== null && rawAvg !== null && Math.abs(apiAvg - rawAvg) <= 1e-9,
    );
  }
}

/* ============================== 2. RANK TIES ============================== */
async function checkRankTies() {
  console.log("\n--- 2. rank tie rule ---");
  const rules = await getGradingRules();
  const setting = await db.schoolSetting.findUnique({ where: { key: "grading" } });
  console.log(`       SchoolSetting grading.rankTieBreak = ${rules.rankTieBreak} (row: ${setting?.valueJson ? "present" : "absent — defaults"})`);
  if (rules.rankTieBreak === "none") {
    console.log("       → configured rule is ORDINAL ranking (1,2,3…): tied students get DISTINCT consecutive positions, no rank skipped (NOT competition 1,2,2,4)");
  } else {
    console.log("       → configured rule orders ties by roll number (still ordinal positions)");
  }

  // find a section with a natural tie (two students, equal 1-decimal averages)
  let tie: { sectionId: string; a: string; b: string; avg: number } | null = null;
  const sections = await db.section.findMany({ orderBy: { id: "asc" } });
  outer: for (const sec of sections) {
    const peers = await db.studentEnrollment.findMany({
      where: { sectionId: sec.id, isCurrent: true },
      select: { studentId: true, sectionId: true, academicYearId: true, rollNumber: true },
    });
    if (peers.length < 3) continue;
    const avgs = await cohortOverallAverages(peers);
    const byAvg = new Map<string, string[]>();
    for (const e of peers) {
      const v = avgs.get(e.studentId);
      if (v == null) continue;
      byAvg.set(v.toString(), [...(byAvg.get(v.toString()) ?? []), e.studentId]);
    }
    for (const [k, ids] of byAvg) {
      if (ids.length >= 2) {
        tie = { sectionId: sec.id, a: ids[0], b: ids[1], avg: Number(k) };
        break outer;
      }
    }
  }
  check("natural average tie found in a section (equal 1-decimal averages)", tie !== null, tie ? `section ${tie.sectionId}: ${tie.a} & ${tie.b} both at ${tie.avg}` : "");
  if (!tie) return;

  // independent recompute of the whole section's ordinal order:
  // fetch peers in the same order studentRank does (no orderBy), stable-sort
  // by average desc, tie order = fetch order (rankTieBreak "none")
  const peers = await db.studentEnrollment.findMany({
    where: { sectionId: tie.sectionId, isCurrent: true },
    select: { studentId: true, sectionId: true, academicYearId: true, rollNumber: true },
  });
  const perStudent = new Map<string, number | null>();
  for (const p of peers) perStudent.set(p.studentId, await rawOverallAverage(p.studentId));
  const ordered = peers
    .map((p) => ({ studentId: p.studentId, avg: perStudent.get(p.studentId) ?? null, roll: p.rollNumber }))
    .filter((x) => x.avg !== null);
  ordered.sort((x, y) => {
    const d = (y.avg as number) - (x.avg as number);
    if (d !== 0) return d;
    return rules.rankTieBreak === "roll" ? x.roll - y.roll : 0; // same comparator studentRank uses
  });
  const expectedRank = new Map(ordered.map((o, i) => [o.studentId, i + 1]));

  const rankA = await studentRank(tie.a);
  const rankB = await studentRank(tie.b);
  check(`tied student A rank = ${rankA?.position}/${rankA?.total} (independent recompute ${expectedRank.get(tie.a)})`, rankA?.position === expectedRank.get(tie.a), "");
  check(`tied student B rank = ${rankB?.position}/${rankB?.total} (independent recompute ${expectedRank.get(tie.b)})`, rankB?.position === expectedRank.get(tie.b), "");

  if (rules.rankTieBreak === "none") {
    // ORDINAL rule: distinct, consecutive positions — NOT identical, NOT skipped
    const both = Math.abs((rankA?.position ?? 0) - (rankB?.position ?? 0)) === 1;
    check("tied students hold DISTINCT consecutive ranks (ordinal rule as configured)", both, `${rankA?.position} & ${rankB?.position}`);
    // the next strictly-lower average must sit at max(rankA,rankB)+1 → no competition-style skip
    const ia = ordered.findIndex((o) => o.studentId === tie!.a);
    const ib = ordered.findIndex((o) => o.studentId === tie!.b);
    const lo = Math.max(ia, ib);
    const next = ordered[lo + 1];
    if (next) {
      const nextRank = await studentRank(next.studentId);
      check(
        `rank after the tie is NOT skipped (next lower average ranks ${nextRank?.position}, expected ${lo + 2})`,
        nextRank?.position === lo + 2,
        "competition ranking would have skipped to " + (lo + 3),
      );
    } else {
      check("tie pair is at the tail of the section (no next rank to check)", true);
    }
  } else {
    // roll rule: still ordinal, but ties ordered by roll number ascending
    check("tied students hold distinct ranks ordered by roll number (configured rule)", (rankA?.position ?? 0) !== (rankB?.position ?? 0), `${rankA?.position} & ${rankB?.position}`);
  }
}

/* ============================== 3. TOP-50 ============================== */
async function checkTop50(studentToken: string) {
  console.log("\n--- 3. Top-50 leaderboard parity ---");
  const yearRow = await db.academicYear.findFirstOrThrow({ where: { isCurrent: true } });
  const enrollments = await db.studentEnrollment.findMany({
    where: { academicYearId: yearRow.id, isCurrent: true, student: { status: "ACTIVE" } },
    include: { student: { select: { fullName: true, user: { select: { avatarColor: true } } } }, section: { include: { grade: true } } },
  });
  const perStudent = new Map<string, number | null>();
  for (const e of enrollments) perStudent.set(e.studentId, await rawOverallAverage(e.studentId));
  const expected = enrollments
    .map((e) => ({
      studentId: e.studentId,
      fullName: e.student.fullName,
      sectionLabel: `Grade ${e.section.grade.level}${e.section.name}`,
      average: perStudent.get(e.studentId) ?? null,
      avatarColor: e.student.user?.avatarColor ?? null,
    }))
    .sort((a, b) => {
      const av = a.average ?? -1;
      const bv = b.average ?? -1;
      if (bv !== av) return bv - av;
      return a.fullName.localeCompare(b.fullName);
    })
    .slice(0, 50)
    .map((r, i) => ({ ...r, rank: i + 1 }));

  const res = await api("/api/rankings/top50", { token: studentToken });
  check("GET /api/rankings/top50 returns 200", res.status === 200);
  const rows = (res.body?.rows ?? []) as { studentId: string; fullName: string; sectionLabel: string; average: number | null; rank: number }[];
  check("leaderboard has 50 rows", rows.length === 50, `${rows.length}`);
  let orderOk = true;
  let scoreOk = true;
  for (let i = 0; i < Math.min(rows.length, expected.length); i++) {
    if (rows[i].studentId !== expected[i].studentId || rows[i].rank !== expected[i].rank) orderOk = false;
    if ((rows[i].average ?? -1) !== (expected[i].average ?? -1)) scoreOk = false;
  }
  check("leaderboard order + studentIds + ranks match independent recompute", orderOk,
    orderOk ? `top: ${rows[0]?.fullName} (${rows[0]?.average})` : `first divergence at ${rows.findIndex((r, i) => r.studentId !== expected[i]?.studentId)}`);
  check("leaderboard averages (mean of subject percentages, same math as report cards) match", scoreOk);
  const noDrift = expected.every((e, i) => Math.abs((rows[i]?.average ?? -1) - (e.average ?? -1)) <= 1e-9);
  check("every leaderboard score within 1e-9 of independent recompute", noDrift);
}

/* ============================== 4. ATTENDANCE FLIP ============================== */
async function checkAttendanceFlip(teacherToken: string) {
  console.log("\n--- 4. attendance upsert + status flip (section 11A, homeroom Mr. Yonas Girma) ---");
  const yonas = await db.teacher.findFirstOrThrow({ where: { fullName: "Mr. Yonas Girma" }, include: { user: { select: { id: true } } } });
  const section = await db.section.findFirstOrThrow({ where: { classTeacherId: yonas.id } });
  check("homeroom section of Mr. Yonas Girma is Grade 11A", section.gradeId === "11" && section.name === "A", `${section.id}`);
  const sample = await db.studentEnrollment.findFirstOrThrow({
    where: { sectionId: section.id, isCurrent: true, student: { status: "ACTIVE" } },
    orderBy: { rollNumber: "asc" },
  });
  const dateStr = new Date().toISOString().slice(0, 10);
  const date = new Date(`${dateStr}T00:00:00Z`);
  const original = await db.dailyAttendance.findUnique({ where: { studentId_date: { studentId: sample.studentId, date } } });

  // baseline LATE count for this (student, date)
  const lateCount = async () =>
    db.dailyAttendance.count({ where: { studentId: sample.studentId, date, status: "LATE" } });
  const rowCount = async () => db.dailyAttendance.count({ where: { studentId: sample.studentId, date } });
  const before = await lateCount();

  // (a) direct lib path — the same saveDay the teacher POST route calls
  await saveDay({
    sectionId: section.id,
    date,
    dateStr,
    records: [{ studentId: sample.studentId, status: "LATE" }],
    actorId: yonas.user!.id,
    actorLabel: "verify-math (lib saveDay)",
    teacherId: yonas.id,
    action: "VERIFY_DAILY_SAVE",
  });
  const afterLib = await lateCount();
  check("saveDay(LATE) via the route's own helper wrote the register", afterLib === before + 1, `LATE ${before} → ${afterLib}`);
  check("exactly ONE row exists for (student, date) after LATE submit", (await rowCount()) === 1);

  // (b) the real HTTP route — flip LATE → PRESENT as the homeroom teacher
  const flip = await apiRetry(`/api/teacher/attendance?sectionId=${section.id}&date=${dateStr}`, {
    method: "POST",
    token: teacherToken,
    body: JSON.stringify({ records: [{ studentId: sample.studentId, status: "PRESENT" }] }),
  });
  check("POST /api/teacher/attendance (homeroom teacher) returns 200", flip.status === 200, JSON.stringify(flip.body));
  const afterFlip = await lateCount();
  check("LATE count decreased by EXACTLY 1 after re-submitting as PRESENT", afterFlip === afterLib - 1, `LATE ${afterLib} → ${afterFlip}`);
  check("still no duplicate (student, date) row after the flip", (await rowCount()) === 1);
  const row = await db.dailyAttendance.findUnique({ where: { studentId_date: { studentId: sample.studentId, date } } });
  check("row now carries status PRESENT", row?.status === "PRESENT");

  // (c) unauthorized homeroom teacher is rejected (route auth check intact)
  const stranger = await db.teacher.findFirst({ where: { id: { not: yonas.id } }, include: { user: true } });
  if (stranger?.user) {
    const strangerToken = await db.session.create({ data: { id: "verify-stranger-" + Date.now(), userId: stranger.user.id, expiresAt: new Date(Date.now() + 60_000) } }).then((s) => s.id);
    const denied = await api(`/api/teacher/attendance?sectionId=${section.id}&date=${dateStr}`, {
      method: "POST",
      token: strangerToken,
      body: JSON.stringify({ records: [{ studentId: sample.studentId, status: "ABSENT" }] }),
    });
    check("non-homeroom teacher is refused by the route (403)", denied.status === 403, `status ${denied.status}`);
    await db.session.deleteMany({ where: { id: strangerToken } });
  }

  // restore the register to its original state
  if (original) {
    await db.dailyAttendance.update({
      where: { studentId_date: { studentId: sample.studentId, date } },
      data: { status: original.status, note: original.note, recordedByTeacherId: original.recordedByTeacherId, recordedAt: original.recordedAt },
    });
  } else {
    await db.dailyAttendance.deleteMany({ where: { studentId: sample.studentId, date } });
  }
  const restored = await db.dailyAttendance.findUnique({ where: { studentId_date: { studentId: sample.studentId, date } } });
  check("register restored to its pre-test state", original ? restored?.status === original.status : restored === null);
}

/* ============================== 5. PUBLISH ============================== */
async function checkPublish(teacherToken: string) {
  console.log("\n--- 5. publish transaction + hard validation ---");
  const yonas = await db.teacher.findFirstOrThrow({ where: { fullName: "Mr. Yonas Girma" }, include: { user: { select: { id: true } } } });
  const yonasUser = yonas.user?.id ?? "";
  const FIXTURE = `Verify Math Fixture ${Date.now().toString(36).toUpperCase()}`;

  // find or create a DRAFT assessment of the teacher's (GET /api/teacher/assessments)
  const list = await api("/api/teacher/assessments?status=DRAFT", { token: teacherToken });
  check("GET /api/teacher/assessments returns 200", list.status === 200);
  type DraftRow = { id: string; name: string };
  const drafts = ((list.body?.assessments ?? []) as DraftRow[]).filter((a) => a.name.startsWith("Verify Math Fixture"));
  let assessmentId: string;
  if (drafts.length > 0) {
    assessmentId = drafts[0].id;
    check("reusing an existing verify-math DRAFT assessment", true, assessmentId);
  } else {
    const assignment = await db.subjectAssignment.findFirstOrThrow({ where: { teacherId: yonas.id, academicYearId: "2026/27" } });
    const created = await api("/api/teacher/assessments", {
      method: "POST",
      token: teacherToken,
      body: JSON.stringify({ assignmentId: assignment.id, name: FIXTURE, type: "QUIZ", maxScore: 10, date: new Date().toISOString() }),
    });
    check("fixture DRAFT assessment created via POST /api/teacher/assessments", created.status === 200 && !!created.body?.assessment);
    assessmentId = (created.body?.assessment as { id: string }).id;
  }
  const fixture = await db.assessment.findUniqueOrThrow({ where: { id: assessmentId } });
  const assignmentRow = await db.subjectAssignment.findUniqueOrThrow({ where: { id: fixture.subjectAssignmentId }, include: { teacher: { select: { userId: true } } } });
  const section = assignmentRow.sectionId;
  const roster = await db.studentEnrollment.findMany({ where: { sectionId: section, isCurrent: true }, orderBy: { rollNumber: "asc" } });
  const sA = roster[0].studentId, sB = roster[1].studentId, sC = roster[2].studentId;

  // ---- (a) invalid publish: one out-of-range score → 400, DB untouched ----
  const beforeDraft = await db.assessment.findUniqueOrThrow({ where: { id: assessmentId } });
  const resultsBefore = await db.result.count({ where: { assessmentId } });
  const notifBefore = await db.notification.count({ where: { body: { contains: FIXTURE } } });
  const auditBefore = await db.auditLog.count({ where: { entityId: assessmentId } });
  const invalid = await apiRetry(`/api/assessments/${assessmentId}/publish`, {
    method: "PATCH",
    token: teacherToken,
    body: JSON.stringify({ name: FIXTURE, maxScore: 10, scores: [{ studentId: sA, score: 11 }, { studentId: sB, score: 7 }] }),
  });
  const invalidName = await db.student.findUniqueOrThrow({ where: { id: sA } });
  check("publish with score 11/10 rejected with 400", invalid.status === 400, `status ${invalid.status}`);
  check("400 message names the offending student", !!invalid.body?.error && String(invalid.body.error).includes(invalidName.fullName), String(invalid.body?.error).slice(0, 120));
  const afterInvalid = await db.assessment.findUniqueOrThrow({ where: { id: assessmentId } });
  check("DB unchanged after 400: status still DRAFT", afterInvalid.status === "DRAFT", afterInvalid.status);
  check("DB unchanged after 400: version unchanged", afterInvalid.version === beforeDraft.version, `${beforeDraft.version} → ${afterInvalid.version}`);
  check("DB unchanged after 400: zero new results", (await db.result.count({ where: { assessmentId } })) === resultsBefore);
  check("DB unchanged after 400: zero new notifications", (await db.notification.count({ where: { body: { contains: FIXTURE } } })) === notifBefore);
  check("DB unchanged after 400: zero new audit rows", (await db.auditLog.count({ where: { entityId: assessmentId } })) === auditBefore);

  // negative score + non-number score also reject
  const negative = await apiRetry(`/api/assessments/${assessmentId}/publish`, {
    method: "PATCH",
    token: teacherToken,
    body: JSON.stringify({ name: FIXTURE, maxScore: 10, scores: [{ studentId: sA, score: -0.5 }] }),
  });
  check("publish with negative score rejected with 400 (was silently clamped to 0 before)", negative.status === 400, `status ${negative.status}`);
  const notANumber = await apiRetry(`/api/assessments/${assessmentId}/publish`, {
    method: "PATCH",
    token: teacherToken,
    body: JSON.stringify({ name: FIXTURE, maxScore: 10, scores: [{ studentId: sA, score: "oops" }] }),
  });
  check("publish with non-numeric score rejected with 400 (NaN could slip through before)", notANumber.status === 400, `status ${notANumber.status}`);
  check("DB still DRAFT after all rejections", (await db.assessment.findUniqueOrThrow({ where: { id: assessmentId } })).status === "DRAFT");

  // ---- (b) valid small publish → 200, results written, four audiences ----
  const scores = [{ studentId: sA, score: 8 }, { studentId: sB, score: 7.5 }, { studentId: sC, score: 9 }];
  const valid = await apiRetry(`/api/assessments/${assessmentId}/publish`, {
    method: "PATCH",
    token: teacherToken,
    body: JSON.stringify({ name: FIXTURE, maxScore: 10, scores }),
  });
  check("valid publish returns 200", valid.status === 200, `status ${valid.status}`);
  const vbody = valid.body as { published?: boolean; resubmitted?: boolean; version?: number; graded?: number; roster?: number } | null;
  check("publish response: published=true, resubmitted=false, version=1, graded=3",
    vbody?.published === true && vbody?.resubmitted === false && vbody?.version === 1 && vbody?.graded === 3,
    JSON.stringify(vbody));
  const rowsAfterPublish = await db.result.findMany({ where: { assessmentId } });
  check("exactly 3 results written with the submitted scores",
    rowsAfterPublish.length === 3 &&
    rowsAfterPublish.find((r) => r.studentId === sA)?.score === 8 &&
    rowsAfterPublish.find((r) => r.studentId === sB)?.score === 7.5 &&
    rowsAfterPublish.find((r) => r.studentId === sC)?.score === 9,
    JSON.stringify(rowsAfterPublish.map((r) => r.score)));
  check("assessment now PUBLISHED", (await db.assessment.findUniqueOrThrow({ where: { id: assessmentId } })).status === "PUBLISHED");

  // notification fanout — all four audiences
  const notifRows = await db.notification.findMany({ where: { body: { contains: FIXTURE } }, include: { user: true } });
  const studentAUser = await db.student.findUniqueOrThrow({ where: { id: sA }, select: { userId: true } });
  const classTeacherUser = await db.section
    .findUniqueOrThrow({ where: { id: section }, select: { classTeacherId: true } })
    .then((s) => db.teacher.findUniqueOrThrow({ where: { id: s.classTeacherId! }, select: { userId: true } }));
  const subjectTeacherUser = assignmentRow.teacher; // Mr. Yonas owns the fixture assignment
  const directors = await db.user.findMany({ where: { role: "DIRECTOR" }, select: { id: true } });
  const audience = (uid: string | null) => notifRows.some((n) => n.userId === uid);
  check("audience 1/4 notified: the graded student", audience(studentAUser.userId), `${notifRows.filter((n) => n.userId === studentAUser.userId).length} rows`);
  check("audience 2/4 notified: the homeroom (class) teacher", audience(classTeacherUser.userId));
  check("audience 3/4 notified: the subject teacher who owns the assessment", audience(subjectTeacherUser?.userId ?? null));
  check("audience 4/4 notified: every director", directors.length > 0 && directors.every((d) => audience(d.id)), `${directors.filter((d) => audience(d.id)).length}/${directors.length}`);

  // ---- (c) idempotent identical resubmit ----
  const rowsBefore = await db.result.findMany({ where: { assessmentId } });
  const second = await apiRetry(`/api/assessments/${assessmentId}/publish`, {
    method: "PATCH",
    token: teacherToken,
    body: JSON.stringify({ name: FIXTURE, maxScore: 10, scores }),
  });
  check("identical second publish returns 200", second.status === 200, `status ${second.status}`);
  const sbody = second.body as { resubmitted?: boolean; version?: number; graded?: number } | null;
  check("resubmit flagged: resubmitted=true, version=2, graded=3", sbody?.resubmitted === true && sbody?.version === 2 && sbody?.graded === 3, JSON.stringify(sbody));
  const rowsAfter = await db.result.findMany({ where: { assessmentId } });
  check("idempotent: same rows count after identical resubmit", rowsAfter.length === rowsBefore.length, `${rowsBefore.length} → ${rowsAfter.length}`);
  check("idempotent: scores unchanged", rowsAfter.every((r) => rowsBefore.find((x) => x.studentId === r.studentId)?.score === r.score));

  // ---- (d) rescale guardrail preserved: 409 without confirm, cap with confirm ----
  const guard = await apiRetry(`/api/assessments/${assessmentId}/publish`, {
    method: "PATCH",
    token: teacherToken,
    body: JSON.stringify({ name: FIXTURE, maxScore: 5, scores }),
  });
  check("lowering maxScore below existing scores still returns 409 guardrail", guard.status === 409, `status ${guard.status}`);
  const conflict = (guard.body as { payload?: { conflict?: { fullName: string; score: number }[] } } | null)?.payload?.conflict;
  check("409 lists the conflicting rows", Array.isArray(conflict) && conflict.length === 3, JSON.stringify(conflict?.slice(0, 2)));
  check("409 wrote nothing: scores unchanged", (await db.result.findMany({ where: { assessmentId } })).every((r) => [8, 7.5, 9].includes(r.score)));
  const confirm = await apiRetry(`/api/assessments/${assessmentId}/publish`, {
    method: "PATCH",
    token: teacherToken,
    body: JSON.stringify({ name: FIXTURE, maxScore: 5, scores, confirmRescale: true }),
  });
  const cbody = confirm.body as { capped?: number; version?: number } | null;
  check("confirmRescale publish returns 200 with capped=3 (explicit rescale)", confirm.status === 200 && cbody?.capped === 3, JSON.stringify(cbody));
  check("capped scores stored at the new maximum", (await db.result.findMany({ where: { assessmentId } })).every((r) => r.score === 5));

  // ---- (e) simulated mid-loop failure rolls the whole publish back ----
  const snapshot = await db.assessment.findUniqueOrThrow({ where: { id: assessmentId } });
  const resultsBeforeBoom = await db.result.findMany({ where: { assessmentId } });
  let boom = false;
  try {
    await db.$transaction(async (tx) => {
      await tx.result.update({ where: { assessmentId_studentId: { assessmentId, studentId: sA } }, data: { score: 1 } });
      await tx.assessment.update({ where: { id: assessmentId }, data: { name: `${FIXTURE} BOOM`, version: 99 } });
      const boomUser = subjectTeacherUser?.userId ?? yonasUser;
      await tx.notification.create({ data: { userId: boomUser, type: "RESULT_PUBLISH", title: "should vanish", body: FIXTURE } });
      throw new Error("simulated mid-loop failure");
    }, { timeout: 10_000 });
  } catch {
    boom = true;
  }
  check("simulated mid-transaction failure threw", boom);
  const afterBoom = await db.assessment.findUniqueOrThrow({ where: { id: assessmentId } });
  check("rollback: assessment name/version unchanged", afterBoom.name === snapshot.name && afterBoom.version === snapshot.version, `${afterBoom.name} v${afterBoom.version}`);
  check("rollback: every result score unchanged",
    (await db.result.findMany({ where: { assessmentId } })).every((r) => resultsBeforeBoom.find((x) => x.studentId === r.studentId)?.score === r.score));
  check("rollback: the mid-transaction notification vanished", (await db.notification.count({ where: { title: "should vanish" } })) === 0);

  // ---- cleanup: remove the fixture entirely ----
  await db.notification.deleteMany({ where: { body: { contains: FIXTURE } } });
  await db.notification.deleteMany({ where: { title: "should vanish" } });
  await db.auditLog.deleteMany({ where: { entityId: assessmentId } });
  await db.assessment.delete({ where: { id: assessmentId } });
  check("fixture assessment + results + notifications + audit rows removed",
    (await db.assessment.count({ where: { id: assessmentId } })) === 0 &&
    (await db.result.count({ where: { assessmentId } })) === 0 &&
    (await db.notification.count({ where: { body: { contains: FIXTURE } } })) === 0);
}

/* ============================== main ============================== */
async function main() {
  console.log("=== verify-math (MATH INTEGRITY) ===");
  const studentToken = await login("STUDENT", "Dagim Dawit Darimo", "STUDENT2026");
  const teacherToken = await login("TEACHER", "Mr. Yonas Girma", "TEACHER2026");
  check("code-login sessions minted (student + teacher)", true);

  await checkAverages();
  await checkRankTies();
  await checkTop50(studentToken);
  await checkAttendanceFlip(teacherToken);
  await checkPublish(teacherToken);

  console.log(`\n=== ${failures === 0 ? "ALL CHECKS PASSED" : `${failures} CHECK(S) FAILED`} ===`);
  await db.$disconnect();
  process.exit(failures === 0 ? 0 : 1);
}

main().catch(async (e) => {
  console.error("verify-math crashed:", e);
  await db.$disconnect();
  process.exit(1);
});
