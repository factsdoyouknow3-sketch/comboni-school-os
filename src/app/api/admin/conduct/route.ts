import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId, audit, notify } from "@/lib/compute";
import { getConductRules, tierFor } from "@/lib/conduct";

/**
 * CONDUCT LEDGER — the Director's discipline workspace.
 * GET   ?studentId= | ?sectionId= | ?gradeId= | ?yearId= | ?status=
 *       → dated, severity-graded records (+ live per-student summaries)
 * POST  → { studentId, date, severity, reason, adminNote? }
 *       one tick. Timestamp + acting Director captured on every row.
 * PATCH → { id, action: "edit", …fields, auditNote }   (auditNote required)
 *       | { id, action: "void", voidReason }            (voidReason required —
 *         rows are never silently deleted; they are struck through)
 */

export const GET = route(async (req: Request) => {
  await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const url = new URL(req.url);
  const studentId = url.searchParams.get("studentId");
  const sectionId = url.searchParams.get("sectionId");
  const gradeId = url.searchParams.get("gradeId");
  const yearId = url.searchParams.get("yearId") ?? (await currentYearId());
  const status = url.searchParams.get("status") ?? "ALL"; // ALL | ACTIVE | VOIDED
  const limit = Math.min(500, Math.max(1, Number(url.searchParams.get("limit") ?? 300)));

  const records = await db.conductRecord.findMany({
    where: {
      academicYearId: yearId,
      ...(studentId ? { studentId } : {}),
      ...(status !== "ALL" ? { status } : {}),
      ...(sectionId
        ? { student: { enrollments: { some: { sectionId, isCurrent: true } } } }
        : gradeId
          ? { student: { enrollments: { some: { section: { gradeId }, isCurrent: true } } } }
          : {}),
    },
    include: {
      student: {
        select: {
          id: true, fullName: true, status: true,
          user: { select: { avatarColor: true } },
          enrollments: { where: { isCurrent: true }, select: { rollNumber: true, section: { select: { id: true, name: true, grade: { select: { level: true } } } } } },
        },
      },
      recordedBy: { select: { displayName: true } },
    },
    orderBy: [{ date: "desc" }, { createdAt: "desc" }],
    take: limit,
  });

  const rules = await getConductRules();
  const rows = records.map((r) => ({
    id: r.id,
    studentId: r.studentId,
    studentName: r.student.fullName,
    avatarColor: r.student.user?.avatarColor ?? null,
    studentStatus: r.student.status,
    sectionId: r.student.enrollments[0]?.section.id ?? null,
    sectionLabel: r.student.enrollments[0]
      ? `Grade ${r.student.enrollments[0].section.grade.level}${r.student.enrollments[0].section.name}`
      : "—",
    rollNumber: r.student.enrollments[0]?.rollNumber ?? null,
    date: r.date,
    severity: r.severity,
    severityLabel: tierFor(rules, r.severity)?.label ?? r.severity,
    reason: r.reason,
    adminNote: r.adminNote,
    status: r.status,
    voidReason: r.voidReason,
    recordedBy: r.recordedBy?.displayName ?? "Director",
    recordedById: r.recordedById,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));

  // live per-student rollup when the request is scoped to one student
  let studentSummary: unknown = null;
  if (studentId) {
    const all = await db.conductRecord.findMany({ where: { studentId, academicYearId: yearId }, select: { severity: true, status: true, date: true } });
    const active = all.filter((r) => r.status === "ACTIVE");
    let deduction = 0;
    for (const r of active) deduction += tierFor(rules, r.severity)?.weight ?? 0;
    const score = Math.max(0, Math.round((rules.startingScore - deduction) * 10) / 10);
    studentSummary = {
      score,
      startingScore: rules.startingScore,
      active: active.length,
      voided: all.length - active.length,
      lastTick: active.length ? active.map((r) => r.date).sort((a, b) => b.getTime() - a.getTime())[0] : null,
    };
  }

  return ok({
    yearId,
    records: rows,
    summary: studentSummary,
    rules,
  });
});

export const POST = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<{ studentId: string; date: string; severity: string; reason: string; adminNote?: string }>(req);
  if (!body.studentId) throw new ApiError(400, "studentId is required");

  const student = await db.student.findUnique({
    where: { id: body.studentId },
    include: { user: { select: { id: true } }, enrollments: { where: { isCurrent: true }, select: { academicYearId: true } } },
  });
  if (!student) throw new ApiError(404, "Student not found");

  const rules = await getConductRules();
  const tier = tierFor(rules, body.severity ?? "");
  if (!tier) throw new ApiError(400, `Severity must be one of: ${rules.tiers.map((t) => t.key).join(", ")}`);

  const reason = (body.reason ?? "").trim().replace(/\s+/g, " ").slice(0, 240);
  if (reason.length < 3) throw new ApiError(400, "A written reason is required (3–240 characters)");

  // date: yyyy-mm-dd, not in the future
  const day = new Date(`${body.date}T00:00:00.000Z`);
  if (Number.isNaN(day.getTime())) throw new ApiError(400, "Invalid date");
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  if (day.getTime() > today.getTime()) throw new ApiError(400, "Conduct dates cannot be in the future");

  // scope the tick to the student's live enrollment year (or school current year)
  const yearId = student.enrollments[0]?.academicYearId ?? (await currentYearId());
  const year = await db.academicYear.findUnique({ where: { id: yearId } });
  if (!year) throw new ApiError(400, "No academic year to attach this record to");

  const record = await db.conductRecord.create({
    data: {
      studentId: student.id,
      date: day,
      severity: tier.key,
      reason,
      adminNote: body.adminNote?.trim().slice(0, 240) || null,
      recordedById: user.id,
      academicYearId: yearId,
      status: "ACTIVE",
    },
  });

  await audit(user.id, "CONDUCT_TICK", "ConductRecord", record.id, `${tier.label} tick for ${student.fullName} (${student.id}) on ${body.date}: “${reason}”`);
  if (student.user?.id) {
    await notify(student.user.id, "CONDUCT", "Conduct note recorded", `A ${tier.label.toLowerCase()} conduct note was added to your record.`, "report-card");
  }
  return ok({ record: { id: record.id, date: record.date, severity: record.severity, reason: record.reason } }, 201);
});

export const PATCH = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<
    | { id: string; action: "edit"; date?: string; severity?: string; reason?: string; adminNote?: string | null; auditNote: string }
    | { id: string; action: "void"; voidReason: string }
  >(req);
  if (!body.id) throw new ApiError(400, "id is required");

  const record = await db.conductRecord.findUnique({ where: { id: body.id }, include: { student: { select: { id: true, fullName: true } } } });
  if (!record) throw new ApiError(404, "Record not found");
  const rules = await getConductRules();

  if (body.action === "void") {
    const voidReason = (body.voidReason ?? "").trim().slice(0, 240);
    if (voidReason.length < 3) throw new ApiError(400, "A void reason is mandatory — conduct history is never erased silently");
    await db.conductRecord.update({ where: { id: record.id }, data: { status: "VOIDED", voidReason } });
    await audit(user.id, "CONDUCT_VOID", "ConductRecord", record.id, `Voided ${record.severity} tick for ${record.student.fullName}: “${voidReason}”`);
    return ok({ done: true, status: "VOIDED" });
  }

  if (body.action === "edit") {
    const auditNote = (body.auditNote ?? "").trim().slice(0, 240);
    if (auditNote.length < 3) throw new ApiError(400, "An audit note is mandatory when editing a conduct record");
    const data: Record<string, unknown> = {};
    if (body.severity) {
      const tier = tierFor(rules, body.severity);
      if (!tier) throw new ApiError(400, `Severity must be one of: ${rules.tiers.map((t) => t.key).join(", ")}`);
      if (tier.key !== record.severity) data.severity = tier.key;
    }
    if (body.reason !== undefined) {
      const reason = body.reason.trim().replace(/\s+/g, " ").slice(0, 240);
      if (reason.length < 3) throw new ApiError(400, "Reason must be 3–240 characters");
      data.reason = reason;
    }
    if (body.adminNote !== undefined) data.adminNote = body.adminNote?.trim().slice(0, 240) || null;
    if (body.date) {
      const day = new Date(`${body.date}T00:00:00.000Z`);
      if (Number.isNaN(day.getTime())) throw new ApiError(400, "Invalid date");
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      if (day.getTime() > today.getTime()) throw new ApiError(400, "Conduct dates cannot be in the future");
      data.date = day;
    }
    if (!Object.keys(data).length) throw new ApiError(400, "No fields to update");
    await db.conductRecord.update({ where: { id: record.id }, data });
    await audit(user.id, "CONDUCT_EDIT", "ConductRecord", record.id, `Edited ${record.student.fullName}’s ${record.severity} tick (${Object.keys(data).join(", ")}) — “${auditNote}”`);
    return ok({ done: true, updated: Object.keys(data) });
  }

  throw new ApiError(400, "action must be edit | void");
});
