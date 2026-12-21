import { db } from "@/lib/db";
import { requireUser, isStaff, ApiError } from "@/lib/api";
import { ok, route } from "@/lib/api";
import { pct, studentAttendanceSummary, studentRank } from "@/lib/compute";
import { getGradingRules, bandFor } from "@/lib/grading";
import { getConductRules, conductForStudent } from "@/lib/conduct";

/** Shape of the frozen year-end snapshot written by promotion. */
type YearSnapshot = {
  average: number | null;
  attendance: number | null;
  rank: string | null; // "19/52"
  subjects: { name: string; average: number | null }[];
  teachers: string[];
  classTeacher: string | null;
  archivedOn: string;
  [k: string]: unknown;
};

/** Director-composed remark for this student+term, when present, replaces the derived one. */
async function storedRemark(studentId: string, termId: string | null): Promise<string | null> {
  if (!termId) return null;
  const row = await db.studentRemark.findUnique({ where: { studentId_termId: { studentId, termId } } });
  const text = row?.text?.trim();
  return text ? text : null;
}

/** Contextual class-teacher remark, derived from the numbers. */
function remarkFor(average: number | null, attendanceRate: number | null, rank: { position: number; total: number } | null): string {
  const parts: string[] = [];
  if (average !== null) {
    if (average >= 88) parts.push("An outstanding semester — consistently excellent work across subjects");
    else if (average >= 78) parts.push("A strong semester with solid, steady performance");
    else if (average >= 65) parts.push("A good semester with clear strengths and room to grow");
    else parts.push("A semester of real effort — focus on the fundamentals will lift the results");
    if (attendanceRate !== null) {
      if (attendanceRate >= 97) parts.push("excellent attendance");
      else if (attendanceRate >= 90) parts.push("reliable attendance");
      else if (attendanceRate < 85) parts.push("attendance needs attention");
    }
    if (rank && rank.total >= 10) {
      if (rank.position <= Math.max(3, rank.total * 0.15)) parts.push(`standing ${rank.position} of ${rank.total} in the class`);
    }
  } else {
    return "Beginning of semester — no published results yet.";
  }
  if (parts.length === 0) return "Beginning of semester — no published results yet.";
  const s = parts.join(", ");
  return s.charAt(0).toUpperCase() + s.slice(1) + ".";
}

/**
 * Formal report card payload — the printable transcript.
 * Students fetch their own; staff may pass ?studentId= for any student.
 * Optional ?termId= switches the semester (defaults to current term).
 */
export const GET = route(async (req: Request) => {
  const user = await requireUser();
  const rules = await getGradingRules();
  const url = new URL(req.url);
  const requestedId = url.searchParams.get("studentId");
  const requestedTermId = url.searchParams.get("termId");
  const requestedEnrollmentId = url.searchParams.get("enrollmentId");

  let studentId: string;
  if (requestedId && isStaff(user)) {
    studentId = requestedId;
  } else if (requestedId && user.role === "GUARDIAN") {
    // guardians may fetch the report card of their linked children only
    const link = await db.guardianLink.findFirst({
      where: { guardianUserId: user.id, studentId: requestedId },
      select: { id: true },
    });
    if (!link) throw new ApiError(403, "Not your child");
    studentId = requestedId;
  } else if (user.student) {
    studentId = user.student.id;
  } else {
    throw new ApiError(403, "Not permitted");
  }

  const student = await db.student.findUnique({
    where: { id: studentId },
    include: { user: { select: { avatarColor: true } } },
  });
  if (!student) throw new ApiError(404, "Student not found");

  const schoolBlock = {
    name: "Saint Daniel Comboni Catholic Secondary & Preparatory School",
    short: "Comboni School",
    city: "Hawassa, Sidama Region, Ethiopia",
    motto: "Always More, Always Better — for God & Our Country",
    principal: "Sr. Lucia Disconsi, CMS",
  };
  const studentBlock = {
    id: student.id,
    fullName: student.fullName,
    sex: student.sex,
    guardianName: student.guardianName,
    avatarColor: student.user?.avatarColor ?? null,
  };

  // ---------- year switcher: current + every archived year on file ----------
  const allEnrollments = await db.studentEnrollment.findMany({
    where: { studentId },
    orderBy: { academicYearId: "desc" },
    include: { section: { include: { grade: true } } },
  });
  const currentEnrollment = allEnrollments.find((e) => e.isCurrent);
  if (!currentEnrollment) throw new ApiError(404, "No current enrollment");
  const years = allEnrollments.map((e) => ({
    id: e.academicYearId,
    enrollmentId: e.isCurrent ? null : e.id,
    isCurrent: e.isCurrent,
    label: `${e.academicYearId} · Grade ${e.section.grade.level}${e.section.name}`,
  }));

  // ================= ARCHIVED YEAR MODE =================
  if (requestedEnrollmentId) {
    const archived = allEnrollments.find((e) => e.id === requestedEnrollmentId && !e.isCurrent);
    if (!archived || !archived.archivedJson) {
      throw new ApiError(404, "No archived record for that year");
    }
    const snap = JSON.parse(archived.archivedJson) as YearSnapshot;
    const subjectRecords = await db.subject.findMany();
    const byName = new Map(subjectRecords.map((s) => [s.name, s]));

    const subjects = (snap.subjects ?? [])
      .map((s) => {
        const rec = byName.get(s.name);
        return {
          subject: {
            id: rec?.id ?? s.name, name: s.name,
            code: rec?.code ?? "—", color: rec?.color ?? "#6b7468", icon: rec?.icon ?? "BookOpen",
          },
          teacher: null,
          assessments: [] as { name: string; score: number; max: number; date: string }[],
          average: s.average,
          band: s.average !== null && s.average !== undefined ? bandFor(s.average, rules) : null,
        };
      })
      .sort((a, b) => a.subject.name.localeCompare(b.subject.name));

    const vals = subjects.map((s) => s.average).filter((v): v is number => v !== null && v !== undefined);
    const average = snap.average ?? (vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null);

    const [posStr, totalStr] = (snap.rank ?? "").split("/");
    const position = Number(posStr), total = Number(totalStr);
    const rank = snap.rank && position > 0 && total > 0
      ? { position, total, percentile: Math.max(1, 100 - Math.round((position / total) * 100) + Math.round((position / total * 100) / total)) }
      : null;

    const attendanceRate = snap.attendance ?? null;
    const achievements = await db.achievement.findMany({
      where: { studentId, academicYearId: archived.academicYearId },
      orderBy: { date: "desc" },
      take: 4,
    });

    // conduct (archived year — records persist, projection is student-facing)
    const conductRules = await getConductRules();
    const archivedConductRows = await db.conductRecord.findMany({
      where: { studentId, academicYearId: archived.academicYearId },
      select: { id: true, date: true, severity: true, reason: true, status: true },
    });
    const conduct = conductForStudent(archivedConductRows, conductRules);

    return ok({
      school: schoolBlock,
      student: studentBlock,
      enrollment: {
        academicYear: archived.academicYearId,
        term: "Year-end record",
        sectionLabel: `Grade ${archived.section.grade.level}${archived.section.name}`,
        stream: archived.section.grade.stream,
        rollNumber: archived.rollNumber,
        room: archived.section.room,
        classTeacher: snap.classTeacher ? { fullName: snap.classTeacher, subjectTaught: "" } : null,
      },
      terms: [],
      activeTermId: null,
      subjects,
      average,
      band: average !== null ? bandFor(average, rules) : null,
      rank,
      attendance: { present: 0, absent: 0, late: 0, excused: 0, total: 0, rate: attendanceRate ?? 0 },
      conduct,
      achievements: achievements.map((a) => ({ title: a.title, tier: a.tier, date: a.date })),
      remark: remarkFor(average, attendanceRate, rank ? { position, total } : null),
      archived: {
        isArchived: true,
        archivedOn: snap.archivedOn ?? null,
        teachers: snap.teachers ?? [],
      },
      years,
      generatedAt: new Date().toISOString(),
    });
  }
  // ================= CURRENT YEAR MODE =================

  const yearId = currentEnrollment.academicYearId;

  // all terms of the year — for the switcher
  const terms = await db.term.findMany({
    where: { academicYearId: yearId },
    orderBy: { startDate: "asc" },
  });
  const term = requestedTermId
    ? terms.find((t) => t.id === requestedTermId) ?? terms.find((t) => t.isCurrent) ?? terms[0]
    : terms.find((t) => t.isCurrent) ?? terms[0];

  // ---- term-scoped subject ledger (published only) ----
  const assignments = await db.subjectAssignment.findMany({
    where: { sectionId: currentEnrollment.sectionId, academicYearId: yearId },
    include: {
      subject: true, teacher: true,
      assessments: {
        where: { status: "PUBLISHED", ...(term ? { termId: term.id } : {}) },
        include: { results: { where: { studentId } } },
        orderBy: { date: "asc" },
      },
    },
  });
  const subjects = assignments
    .map((a) => {
      const items = a.assessments.flatMap((asm) =>
        asm.results.map((r) => ({ score: r.score, max: asm.maxScore, name: asm.name, date: asm.date })),
      );
      const totalScore = items.reduce((s, i) => s + i.score, 0);
      const totalMax = items.reduce((s, i) => s + i.max, 0);
      const average = items.length ? pct(totalScore, totalMax) : null;
      return {
        subject: { id: a.subject.id, name: a.subject.name, code: a.subject.code, color: a.subject.color, icon: a.subject.icon },
        teacher: a.teacher ? { fullName: a.teacher.fullName } : null,
        assessments: items,
        average,
        band: average !== null ? bandFor(average, rules) : null,
      };
    })
    .sort((a, b) => a.subject.name.localeCompare(b.subject.name));

  const vals = subjects.map((s) => s.average).filter((v): v is number => v !== null);
  const average = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;

  const [attendance, rank, achievements, classTeacherBlock, conduct, attendanceDates] = await Promise.all([
    studentAttendanceSummary(studentId),
    studentRank(studentId),
    db.achievement.findMany({
      where: { studentId, academicYearId: yearId },
      orderBy: { date: "desc" },
      take: 4,
    }),
    db.section.findUnique({
      where: { id: currentEnrollment.sectionId },
      include: { classTeacher: true },
    }).then((s) =>
      s?.classTeacher
        ? { fullName: s.classTeacher.fullName, subjectTaught: s.classTeacher.subjectTaught }
        : null,
    ),
    // conduct (year-scoped, student-facing: dates + severity + written
    // reasons only — internal admin notes never leave the Director desk)
    getConductRules().then(async (conductRules) =>
      db.conductRecord
        .findMany({
          where: { studentId, academicYearId: yearId },
          select: { id: true, date: true, severity: true, reason: true, status: true },
        })
        .then((rows) => conductForStudent(rows, conductRules)),
    ),
    // exact dates of LATE and ABSENT days (for the report-card pop-ups)
    db.dailyAttendance
      .findMany({
        where: { studentId, academicYearId: yearId, status: { in: ["LATE", "ABSENT"] } },
        select: { date: true, status: true, note: true },
        orderBy: { date: "desc" },
      })
      .then((rows) => ({
        lateDates: rows.filter((r) => r.status === "LATE").map((r) => r.date),
        absentDates: rows.filter((r) => r.status === "ABSENT").map((r) => r.date),
      })),
  ]);

  return ok({
    school: schoolBlock,
    student: studentBlock,
    enrollment: {
      academicYear: yearId,
      term: term?.name ?? "Semester 1",
      sectionLabel: `Grade ${currentEnrollment.section.grade.level}${currentEnrollment.section.name}`,
      stream: currentEnrollment.section.grade.stream,
      rollNumber: currentEnrollment.rollNumber,
      room: currentEnrollment.section.room,
      classTeacher: classTeacherBlock,
    },
    terms: terms.map((t) => ({ id: t.id, name: t.name, isCurrent: t.isCurrent })),
    activeTermId: term?.id ?? null,
    subjects,
    average,
    band: average !== null ? bandFor(average, rules) : null,
    rank,
    attendance,
    conduct,
    attendanceDates,
    achievements: achievements.map((a) => ({ title: a.title, tier: a.tier, date: a.date })),
    remark: (await storedRemark(studentId, term?.id ?? null)) ?? remarkFor(average, attendance?.rate ?? null, rank),
    archived: { isArchived: false, archivedOn: null, teachers: [] },
    years,
    generatedAt: new Date().toISOString(),
  });
});
