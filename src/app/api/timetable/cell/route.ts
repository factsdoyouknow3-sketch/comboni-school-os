import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { currentYearId, audit } from "@/lib/compute";
import { broadcast, roomSchool } from "@/lib/realtime";

/**
 * TIMETABLE CELL — the canonical inline editor contract.
 * PATCH { sectionId, dayOfWeek, periodNumber, subjectId? , clear? }
 *
 * The canonical P1–P7 grid is fixed (07:30 → 15:50 with break and
 * lunch). Editing a cell preserves dayOfWeek, periodNumber, the
 * locked start/end minutes and the section's room; only the subject
 * assignment moves. When the picked subject has never been taught
 * in this section, a SubjectAssignment is created automatically —
 * the teacher chosen is the subject's teacher carrying the fewest
 * classes this year. A teacher double-booked in the same period
 * elsewhere is returned as a NON-BLOCKING conflict warning; the
 * Director's save still commits (explicit override).
 */

const PERIODS: Record<number, { start: number; end: number }> = {
  1: { start: 450, end: 500 },
  2: { start: 510, end: 560 },
  3: { start: 570, end: 620 },
  4: { start: 650, end: 700 },
  5: { start: 710, end: 760 },
  6: { start: 840, end: 890 },
  7: { start: 900, end: 950 },
};

export const PATCH = route(async (req: Request) => {
  const user = await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const body = await readJson<{ sectionId: string; dayOfWeek: number; periodNumber: number; subjectId?: string; clear?: boolean }>(req);
  const { sectionId, dayOfWeek, periodNumber } = body;
  if (!sectionId) throw new ApiError(400, "sectionId is required");
  if (!(dayOfWeek >= 1 && dayOfWeek <= 5)) throw new ApiError(400, "dayOfWeek must be 1–5 (Mon–Fri)");
  const period = PERIODS[periodNumber];
  if (!period) throw new ApiError(400, "periodNumber must be 1–7");

  const yearId = await currentYearId();
  const section = await db.section.findUnique({ where: { id: sectionId }, include: { grade: true } });
  if (!section) throw new ApiError(404, "Class not found");
  const sectionLabel = `Grade ${section.grade.level}${section.name}`;

  /* the existing slot occupying this cell (any slot starting within
     the period window — legacy 620 starts snap to P4 correctly) */
  const existing = await db.timetableSlot.findMany({
    where: {
      dayOfWeek,
      subjectAssignment: { sectionId, academicYearId: yearId },
      startMinutes: { gte: period.start - 40, lte: period.start + 40 },
    },
    include: { subjectAssignment: { include: { subject: true, teacher: true, section: { include: { grade: true } } } } },
  });

  /* ---- CLEAR ---- */
  if (body.clear) {
    const removed = existing.length;
    await db.timetableSlot.deleteMany({ where: { id: { in: existing.map((s) => s.id) } } });
    await audit(user.id, "TIMETABLE_CELL_CLEAR", "Section", sectionId, `Cleared ${removed} lesson(s) — ${sectionLabel} ${["Mon", "Tue", "Wed", "Thu", "Fri"][dayOfWeek - 1]} P${periodNumber}`);
    // realtime push — every client invalidates its timetable queries
    broadcast([roomSchool()], "timetable", { sectionId });
    return ok({ cleared: removed, cell: null, conflict: null });
  }

  if (!body.subjectId) throw new ApiError(400, "subjectId is required (or clear: true)");

  /* ---- resolve the assignment for (section, subject, year) ---- */
  let assignment = await db.subjectAssignment.findFirst({
    where: { sectionId, subjectId: body.subjectId, academicYearId: yearId },
    include: { subject: true, teacher: true, section: { include: { grade: true } } },
  });

  if (!assignment) {
    /* auto-create: the subject joins this class; the teacher is the
       subject's specialist with the lightest load this year */
    const candidates = await db.teacher.findMany({
      where: { subjectTaught: { not: null }, assignments: { some: { subjectId: body.subjectId } } },
      include: { assignments: { where: { academicYearId: yearId }, select: { id: true } } },
    });
    let teacher = candidates.sort((a, b) => a.assignments.length - b.assignments.length)[0] ?? null;
    if (!teacher) {
      /* no specialist teaches this subject yet — the lightest-loaded
         faculty member takes it (the Director can reassign later) */
      const all = await db.teacher.findMany({ include: { assignments: { where: { academicYearId: yearId }, select: { id: true } } } });
      teacher = all.sort((a, b) => a.assignments.length - b.assignments.length)[0] ?? null;
    }
    const subject = await db.subject.findUnique({ where: { id: body.subjectId } });
    if (!subject) throw new ApiError(404, "Subject not found");
    assignment = await db.subjectAssignment.create({
      data: {
        id: `SA-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        subjectId: subject.id,
        gradeId: section.gradeId,
        sectionId,
        teacherId: teacher?.id ?? null,
        academicYearId: yearId,
      },
      include: { subject: true, teacher: true, section: { include: { grade: true } } },
    });
    await audit(user.id, "ASSIGNMENT_CREATE", "SubjectAssignment", assignment.id, `${subject.name} joins ${sectionLabel}${teacher ? ` with ${teacher.fullName}` : " (unassigned)"}`);
  }

  /* ---- upsert the slot in place (times + room preserved) ---- */
  const keep = existing[0] ?? null;
  const slotData = {
    subjectAssignmentId: assignment.id,
    dayOfWeek,
    startMinutes: period.start,
    endMinutes: period.end,
    room: keep?.room ?? section.room ?? "",
  };
  let slotId: string;
  if (keep) {
    await db.timetableSlot.update({ where: { id: keep.id }, data: slotData });
    slotId = keep.id;
    if (existing.length > 1) {
      await db.timetableSlot.deleteMany({ where: { id: { in: existing.slice(1).map((s) => s.id) } } });
    }
  } else {
    const created = await db.timetableSlot.create({
      data: { id: `TS-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, ...slotData },
    });
    slotId = created.id;
  }

  /* ---- non-blocking conflict: same teacher, same period, other class ---- */
  let conflict: { teacherName: string; otherSection: string } | null = null;
  if (assignment.teacherId) {
    const clash = await db.timetableSlot.findFirst({
      where: {
        id: { not: slotId },
        dayOfWeek,
        subjectAssignment: { teacherId: assignment.teacherId, academicYearId: yearId, sectionId: { not: sectionId } },
        startMinutes: { lt: period.end },
        endMinutes: { gt: period.start },
      },
      include: { subjectAssignment: { include: { section: { include: { grade: true } } } } },
    });
    if (clash) {
      conflict = {
        teacherName: assignment.teacher ? assignment.teacher.fullName : "Teacher",
        otherSection: `Grade ${clash.subjectAssignment.section.grade.level}${clash.subjectAssignment.section.name}`,
      };
    }
  }

  await audit(
    user.id,
    "TIMETABLE_CELL_EDIT",
    "TimetableSlot",
    slotId,
    `${assignment.subject.name} → ${sectionLabel} ${["Mon", "Tue", "Wed", "Thu", "Fri"][dayOfWeek - 1]} P${periodNumber}${conflict ? ` (conflict: ${conflict.teacherName} also in ${conflict.otherSection})` : ""}`,
  );
  // realtime push — every client invalidates its timetable queries
  broadcast([roomSchool()], "timetable", { sectionId });

  return ok({
    slot: { id: slotId, dayOfWeek, periodNumber, start: period.start, end: period.end, room: slotData.room },
    cell: {
      subjectId: assignment.subject.id,
      subjectCode: assignment.subject.code,
      subjectName: assignment.subject.name,
      teacherName: assignment.teacher ? assignment.teacher.fullName : "Unassigned",
      room: slotData.room,
    },
    conflict,
  });
});
