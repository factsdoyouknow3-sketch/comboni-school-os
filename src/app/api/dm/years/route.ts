import { db } from "@/lib/db";
import { requireRole, readJson, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { audit, resetYearCache, resetTermCache } from "@/lib/compute";

/**
 * DM YEARS — the academic calendar spine.
 * GET   → every year with terms, enrollments, assignments counts.
 * POST  → create a year (two terms), optional carry-forward of
 *         every ACTIVE student (same grade/section/roll).
 * PATCH → { id, action }:
 *   select  → make this the school's current year (single row)
 *   rename  → change display name
 *   dates   → adjust start/end
 *   archive / restore → out of / back into selectors
 */
export const GET = route(async () => {
  await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const years = await db.academicYear.findMany({
    include: {
      _count: { select: { terms: true, enrollments: true, assignments: true, conductRecords: true } },
      terms: { orderBy: { startDate: "asc" } },
      enrollments: { select: { student: { select: { status: true } } } },
    },
    orderBy: { startDate: "desc" },
  });
  return ok({
    years: years.map((y) => ({
      id: y.id,
      name: y.name,
      startDate: y.startDate,
      endDate: y.endDate,
      isCurrent: y.isCurrent,
      archived: y.archived,
      terms: y.terms.map((t) => ({ id: t.id, name: t.name, isCurrent: t.isCurrent, startDate: t.startDate, endDate: t.endDate })),
      counts: {
        terms: y._count.terms,
        enrollments: y.enrollments.filter((e) => e.student.status === "ACTIVE").length,
        assignments: y._count.assignments,
        conduct: y._count.conductRecords,
      },
    })),
  });
});

export const POST = route(async (req: Request) => {
  const user = await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const body = await readJson<{
    id?: string; name?: string; startDate: string; endDate: string;
    makeCurrent?: boolean; carryFrom?: string;
  }>(req);

  const start = new Date(`${body.startDate}T00:00:00.000Z`);
  const end = new Date(`${body.endDate}T00:00:00.000Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw new ApiError(400, "Start and end dates are required (yyyy-mm-dd)");
  if (end <= start) throw new ApiError(400, "End date must be after the start date");

  let id = (body.id ?? "").trim();
  if (!id) {
    const a = start.getUTCFullYear();
    const b = end.getUTCFullYear();
    id = b > a ? `${a}/${String(b).slice(2)}` : `${a}/${String(a + 1).slice(2)}`;
  }
  if (!/^\d{4}\/\d{2}$/.test(id)) throw new ApiError(400, "Year id must look like 2027/28");
  if (await db.academicYear.findUnique({ where: { id } })) throw new ApiError(409, `Academic year ${id} already exists`);

  const result = await db.$transaction(async (tx) => {
    /* split the span into two terms at the midpoint */
    const mid = new Date(start.getTime() + (end.getTime() - start.getTime()) / 2);
    const year = await tx.academicYear.create({
      data: {
        id,
        name: body.name?.trim() || `${id} Academic Year`,
        startDate: start,
        endDate: end,
        isCurrent: !!body.makeCurrent,
      },
    });
    await tx.term.createMany({
      data: [
        { id: `${id}-T1`, academicYearId: id, name: "Semester 1", startDate: start, endDate: mid, isCurrent: !!body.makeCurrent },
        { id: `${id}-T2`, academicYearId: id, name: "Semester 2", startDate: new Date(mid.getTime() + 86400000), endDate: end },
      ],
    });
    if (body.makeCurrent) {
      await tx.academicYear.updateMany({ where: { isCurrent: true, NOT: { id } }, data: { isCurrent: false } });
      await tx.term.updateMany({ where: { isCurrent: true, NOT: { academicYearId: id } }, data: { isCurrent: false } });
    }

    /* carry-forward: re-enroll every ACTIVE student of the source year as-is */
    let carried = 0;
    if (body.carryFrom) {
      const src = body.carryFrom;
      const enrollments = await tx.studentEnrollment.findMany({
        where: { academicYearId: src, student: { status: "ACTIVE" } },
        include: { student: { select: { id: true, status: true } } },
      });
      for (const e of enrollments) {
        await tx.studentEnrollment.create({
          data: {
            id: `${e.student.id}:${id}`,
            studentId: e.studentId,
            academicYearId: id,
            gradeId: e.gradeId,
            sectionId: e.sectionId,
            rollNumber: e.rollNumber,
            isCurrent: false,
          },
        }).then(() => { carried++; }).catch(() => { /* duplicate — skip */ });
      }
    }
    return { year, carried };
  });

  resetYearCache();
  resetTermCache();
  await audit(user.id, "YEAR_CREATE", "AcademicYear", id, `Created ${id}${body.carryFrom ? ` (carried ${result.carried} students from ${body.carryFrom})` : ""}`);
  return ok({ id, carried: result.carried }, 201);
});

export const PATCH = route(async (req: Request) => {
  const user = await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const body = await readJson<{
    id: string; action: "select" | "rename" | "dates" | "archive" | "restore";
    name?: string; startDate?: string; endDate?: string;
  }>(req);
  if (!body.id || !body.action) throw new ApiError(400, "id and action are required");
  const year = await db.academicYear.findUnique({ where: { id: body.id } });
  if (!year) throw new ApiError(404, "Year not found");

  if (body.action === "select") {
    if (year.archived) throw new ApiError(409, "Unarchive this year before selecting it");
    await db.$transaction([
      db.academicYear.updateMany({ where: { isCurrent: true }, data: { isCurrent: false } }),
      db.term.updateMany({ where: { isCurrent: true }, data: { isCurrent: false } }),
      db.academicYear.update({ where: { id: body.id }, data: { isCurrent: true } }),
      db.term.updateMany({ where: { academicYearId: body.id }, data: { isCurrent: false } }),
      /* enrollment currency follows the year — otherwise carry-forward
         rosters stay invisible to homeroom teachers and conduct scoping
         (enrollments created with isCurrent:false were never flipped) */
      db.studentEnrollment.updateMany({ where: { isCurrent: true, academicYearId: { not: body.id } }, data: { isCurrent: false } }),
      db.studentEnrollment.updateMany({ where: { academicYearId: body.id }, data: { isCurrent: true } }),
    ]);
    /* first term of the selected year becomes the live term — exactly
       one: the earliest within the window wins, the rest are unset */
    const cur = await db.term.findFirst({ where: { academicYearId: body.id }, orderBy: { startDate: "asc" } });
    if (cur) {
      await db.term.update({ where: { id: cur.id }, data: { isCurrent: true } });
      await db.term.updateMany({ where: { academicYearId: body.id, id: { not: cur.id } }, data: { isCurrent: false } });
    }
    resetYearCache();
    resetTermCache();
    await audit(user.id, "YEAR_SELECT", "AcademicYear", body.id, `Switched the school to ${body.id}`);
    return ok({ done: true });
  }

  if (body.action === "rename") {
    const name = body.name?.trim();
    if (!name) throw new ApiError(400, "name is required");
    await db.academicYear.update({ where: { id: body.id }, data: { name } });
    await audit(user.id, "YEAR_RENAME", "AcademicYear", body.id, `Renamed to '${name}'`);
    return ok({ done: true });
  }

  if (body.action === "dates") {
    const start = body.startDate ? new Date(`${body.startDate}T00:00:00.000Z`) : year.startDate;
    const end = body.endDate ? new Date(`${body.endDate}T00:00:00.000Z`) : year.endDate;
    if (end <= start) throw new ApiError(400, "End date must be after the start date");
    await db.academicYear.update({ where: { id: body.id }, data: { startDate: start, endDate: end } });
    await audit(user.id, "YEAR_DATES", "AcademicYear", body.id, `Updated dates ${body.startDate ?? ""} → ${body.endDate ?? ""}`);
    return ok({ done: true });
  }

  if (body.action === "archive") {
    if (year.isCurrent) throw new ApiError(409, "Select another year before archiving this one");
    await db.academicYear.update({ where: { id: body.id }, data: { archived: true, isCurrent: false } });
    await audit(user.id, "YEAR_ARCHIVE", "AcademicYear", body.id, `Archived ${body.id}`);
    return ok({ done: true });
  }

  if (body.action === "restore") {
    await db.academicYear.update({ where: { id: body.id }, data: { archived: false } });
    await audit(user.id, "YEAR_RESTORE", "AcademicYear", body.id, `Restored ${body.id}`);
    return ok({ done: true });
  }

  throw new ApiError(400, "Unknown action");
});
