import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { audit, resetYearCache, resetTermCache } from "@/lib/compute";

/**
 * ACADEMIC YEARS — the calendar spine of the school.
 * GET  → every year with term + enrollment counts and current flag.
 * POST → add a new academic year (id "2027/28", two terms) with an
 *        optional clean carry-forward: every ACTIVE student of the
 *        source year is re-enrolled into the new year keeping their
 *        grade, section and roll number. Student IDs are permanent —
 *        the (student, year) unique constraint makes duplicates
 *        impossible. Grade-up promotion stays in the Promotion desk.
 */
export const GET = route(async () => {
  await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const years = await db.academicYear.findMany({
    include: { _count: { select: { terms: true, enrollments: true, assignments: true } } },
    orderBy: { startDate: "desc" },
  });
  return ok({
    years: years.map((y) => ({
      id: y.id,
      name: y.name,
      startDate: y.startDate,
      endDate: y.endDate,
      isCurrent: y.isCurrent,
      terms: y._count.terms,
      enrollments: y._count.enrollments,
      assignments: y._count.assignments,
    })),
  });
});

export const POST = route(async (req: Request) => {
  const user = await requireRole("ACADEMIC_ADMIN", "SUPER_ADMIN", "DIRECTOR");
  const body = await readJson<{
    id?: string; // "2027/28"
    name?: string;
    startDate: string; // yyyy-mm-dd
    endDate: string; // yyyy-mm-dd
    makeCurrent?: boolean;
    carryFrom?: string; // source year id for same-grade carry-forward
  }>(req);

  const start = new Date(`${body.startDate}T00:00:00.000Z`);
  const end = new Date(`${body.endDate}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw new ApiError(400, "Start and end dates are required (yyyy-mm-dd)");
  if (end <= start) throw new ApiError(400, "End date must be after the start date");

  // year id: explicit or derived from the calendar years spanned
  let id = (body.id ?? "").trim();
  if (!id) {
    const a = start.getUTCFullYear();
    const b = end.getUTCFullYear();
    id = b > a ? `${a}/${String(b).slice(2)}` : `${a}/${String(a + 1).slice(2)}`;
  }
  if (!/^\d{4}\/\d{2}$/.test(id)) throw new ApiError(400, "Year id must look like 2027/28");
  if (await db.academicYear.findUnique({ where: { id } })) throw new ApiError(409, `Academic year ${id} already exists`);
  const name = (body.name ?? id).trim().slice(0, 40);

  // two evenly-split terms
  const mid = new Date(start.getTime() + (end.getTime() - start.getTime()) / 2);

  const carryFrom = body.carryFrom?.trim() || null;
  let carried = 0;
  if (carryFrom) {
    const source = await db.academicYear.findUnique({ where: { id: carryFrom } });
    if (!source) throw new ApiError(404, `Carry-forward source year ${carryFrom} not found`);
    if (carryFrom === id) throw new ApiError(400, "Cannot carry forward from the same year");
  }

  await db.$transaction(async (tx) => {
    if (body.makeCurrent) {
      await tx.academicYear.updateMany({ data: { isCurrent: false } });
      await tx.term.updateMany({ data: { isCurrent: false } });
    }
    await tx.academicYear.create({
      data: {
        id, name, startDate: start, endDate: end,
        isCurrent: !!body.makeCurrent,
        terms: {
          create: [
            { id: `${id}-S1`, name: "Semester 1", startDate: start, endDate: mid, isCurrent: !!body.makeCurrent },
            { id: `${id}-S2`, name: "Semester 2", startDate: mid, endDate: end, isCurrent: false },
          ],
        },
      },
    });

    if (carryFrom) {
      // same-grade carry-forward of ACTIVE students only — unique
      // (studentId, academicYearId) silently skips anyone already in
      const enrollments = await tx.studentEnrollment.findMany({
        where: { academicYearId: carryFrom, isCurrent: true, student: { status: "ACTIVE" } },
        include: { student: { select: { id: true } } },
      });
      for (const e of enrollments) {
        const exists = await tx.studentEnrollment.findUnique({
          where: { studentId_academicYearId: { studentId: e.studentId, academicYearId: id } },
          select: { id: true },
        });
        if (exists) continue;
        await tx.studentEnrollment.create({
          data: {
            id: `EN-${e.studentId}-${id}`,
            studentId: e.studentId,
            academicYearId: id,
            gradeId: e.gradeId,
            sectionId: e.sectionId,
            rollNumber: e.rollNumber,
            isCurrent: false, // stays false until this year becomes current
          },
        });
        carried += 1;
      }
    }
  });

  resetYearCache();
  resetTermCache();
  await audit(
    user.id,
    "YEAR_CREATE",
    "AcademicYear",
    id,
    `Created academic year ${id} (${start.toISOString().slice(0, 10)} → ${end.toISOString().slice(0, 10)})${body.makeCurrent ? " — set as current" : ""}${carryFrom ? `, carried forward ${carried} ACTIVE student(s) from ${carryFrom}` : ""}`,
  );
  return ok({ id, name, carried, isCurrent: !!body.makeCurrent }, 201);
});
