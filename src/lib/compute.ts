import { db } from "@/lib/db";
import { getGradingRules } from "@/lib/grading";

// ---------- current academic year (DB-driven, promotion-aware) ----------
let yearCache: { id: string; at: number } | null = null;
const YEAR_TTL = 30_000;

/** The current academic year id (e.g. "2026/27"). Falls back to "2026/27" if the DB has none flagged. */
export async function currentYearId(): Promise<string> {
  if (yearCache && Date.now() - yearCache.at < YEAR_TTL) return yearCache.id;
  const y = await db.academicYear.findFirst({ where: { isCurrent: true }, select: { id: true } });
  const id = y?.id ?? "2026/27";
  yearCache = { id, at: Date.now() };
  return id;
}

/** Invalidate the year cache (after promotion executes). */
export function resetYearCache() { yearCache = null; }

// ---------- current term ----------
let termCache: { id: string; at: number } | null = null;
const TERM_TTL = 30_000;

/** The current term id for the current academic year. */
export async function currentTermId(): Promise<string> {
  if (termCache && Date.now() - termCache.at < TERM_TTL) return termCache.id;
  const t = await db.term.findFirst({
    where: { academicYearId: await currentYearId(), isCurrent: true },
    select: { id: true },
    orderBy: { startDate: "asc" },
  });
  const id = t?.id ?? "";
  termCache = { id, at: Date.now() };
  return id;
}

/** Invalidate the term cache (after promotion executes). */
export function resetTermCache() { termCache = null; }

// ---------- score math ----------
export function pct(score: number, max: number): number {
  return max > 0 ? Math.round((score / max) * 1000) / 10 : 0;
}

export function gradeBand(p: number): { label: string; tone: "success" | "info" | "warning" | "danger" } {
  if (p >= 85) return { label: "Excellent", tone: "success" };
  if (p >= 70) return { label: "Very Good", tone: "success" };
  if (p >= 60) return { label: "Good", tone: "info" };
  if (p >= 50) return { label: "Satisfactory", tone: "warning" };
  return { label: "Needs Support", tone: "danger" };
}

// ---------- student academics ----------
export async function studentSubjectAverages(studentId: string) {
  const enrollment = await db.studentEnrollment.findFirst({
    where: { studentId, isCurrent: true },
    include: { section: { include: { grade: true } } },
  });
  if (!enrollment) return [];
  const assignments = await db.subjectAssignment.findMany({
    where: { sectionId: enrollment.sectionId, academicYearId: enrollment.academicYearId },
    include: { subject: true, teacher: true, assessments: { where: { status: "PUBLISHED" }, include: { results: { where: { studentId } } } } },
  });
  return assignments
    .map((a) => {
      const items = a.assessments.flatMap((asm) =>
        asm.results.map((r) => ({
          score: r.score,
          max: asm.maxScore,
          name: asm.name,
          date: asm.date,
          assessmentId: asm.id,
          /* marks-overhaul: resubmit visibility — students see when a mark
             was last updated and which resubmit version it is */
          updatedAt: asm.updatedAt,
          version: asm.version,
        })),
      );
      const totalScore = items.reduce((s, i) => s + i.score, 0);
      const totalMax = items.reduce((s, i) => s + i.max, 0);
      return {
        assignmentId: a.id,
        subject: { id: a.subject.id, name: a.subject.name, code: a.subject.code, color: a.subject.color, icon: a.subject.icon },
        teacher: a.teacher ? { id: a.teacher.id, fullName: a.teacher.fullName, title: a.teacher.title, email: a.teacher.email, phone: a.teacher.phone } : null,
        items,
        average: items.length ? pct(totalScore, totalMax) : null,
        latest: items.sort((x, y) => y.date.getTime() - x.date.getTime())[0] ?? null,
      };
    })
    .sort((a, b) => a.subject.name.localeCompare(b.subject.name));
}

export async function studentOverallAverage(studentId: string): Promise<number | null> {
  const subjects = await studentSubjectAverages(studentId);
  const vals = subjects.map((s) => s.average).filter((v): v is number => v !== null);
  if (!vals.length) return null;
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
}

/**
 * Grouped overall averages for a whole cohort in ONE pass — the N+1-free
 * core behind studentRank, the Top-50 leaderboard and the guardian
 * overviews (previously each surface ran studentOverallAverage per
 * student, i.e. O(students x subjects) queries).
 *
 * Semantics are IDENTICAL to running studentOverallAverage per student:
 * for every subject assignment of the student's (section, academic year),
 * the subject percentage is pct(sum of published scores / sum of max
 * scores) over assessments with status PUBLISHED that carry a result for
 * that student; the overall average is the mean of those subject
 * percentages (subjects with zero published results excluded), rounded
 * to one decimal. Three queries total, regardless of cohort size.
 */
export async function cohortOverallAverages(
  enrollments: { studentId: string; sectionId: string; academicYearId: string }[],
): Promise<Map<string, number | null>> {
  const out = new Map<string, number | null>();
  if (enrollments.length === 0) return out;
  for (const e of enrollments) if (!out.has(e.studentId)) out.set(e.studentId, null);

  // distinct (section, year) pairs the cohort actually spans
  const pairOf = (sectionId: string, academicYearId: string) => `${sectionId} ${academicYearId}`;
  const pairs = new Set(enrollments.map((e) => pairOf(e.sectionId, e.academicYearId)));

  const assignments = await db.subjectAssignment.findMany({
    where: {
      sectionId: { in: [...new Set(enrollments.map((e) => e.sectionId))] },
      academicYearId: { in: [...new Set(enrollments.map((e) => e.academicYearId))] },
    },
    select: { id: true, sectionId: true, academicYearId: true, subject: { select: { name: true } } },
  });
  const assignmentsByPair = new Map<string, { id: string; name: string }[]>();
  for (const a of assignments) {
    const key = pairOf(a.sectionId, a.academicYearId);
    if (!pairs.has(key)) continue; // section x year combination nobody in the cohort is enrolled in
    const list = assignmentsByPair.get(key);
    if (list) list.push({ id: a.id, name: a.subject.name });
    else assignmentsByPair.set(key, [{ id: a.id, name: a.subject.name }]);
  }

  const assignmentIds = assignments.map((a) => a.id);
  const results =
    assignmentIds.length > 0
      ? await db.result.findMany({
          where: {
            studentId: { in: [...out.keys()] },
            assessment: { status: "PUBLISHED", subjectAssignmentId: { in: assignmentIds } },
          },
          select: { studentId: true, score: true, assessment: { select: { maxScore: true, subjectAssignmentId: true } } },
          orderBy: { assessmentId: "asc" }, // deterministic per-subject sum order (assessment creation order)
        })
      : [];

  // (studentId, assignmentId) -> { score, max } — exactly the per-subject
  // item sums studentSubjectAverages computes per student
  const sums = new Map<string, { score: number; max: number }>();
  for (const r of results) {
    const key = `${r.studentId} ${r.assessment.subjectAssignmentId}`;
    const cur = sums.get(key) ?? { score: 0, max: 0 };
    cur.score += r.score;
    cur.max += r.assessment.maxScore;
    sums.set(key, cur);
  }

  for (const e of enrollments) {
    const key = pairOf(e.sectionId, e.academicYearId);
    // Subject percentages in SUBJECT-NAME order — the exact order
    // studentSubjectAverages -> studentOverallAverage sums them in, so
    // even the floating-point addition order (and thus every .x5
    // rounding boundary) matches the per-student path byte-for-byte.
    const pairsForStudent = (assignmentsByPair.get(key) ?? [])
      .map((a) => {
        const s = sums.get(`${e.studentId} ${a.id}`);
        return s ? { name: a.name, pct: pct(s.score, s.max) } : null; // only subjects with >= 1 published result count
      })
      .filter((v): v is { name: string; pct: number } => v !== null)
      .sort((a, b) => a.name.localeCompare(b.name));
    const vals = pairsForStudent.map((pr) => pr.pct);
    out.set(e.studentId, vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null);
  }
  return out;
}

/**
 * Privacy-safe ranking: returns position + cohort size only.
 *
 * TIE RULE (preserved verbatim from the per-peer implementation this
 * replaced): the rank is the 1-based ORDINAL position in the section's
 * current-enrollment list sorted by overall average DESCENDING — it is
 * NOT standard competition ranking (1,2,2,4). The SchoolSetting grading
 * rankTieBreak selects only the ORDER of tied averages:
 *   - "roll" — equal averages are ordered by roll number ascending
 *     (lowest roll takes the earlier position), so ties still receive
 *     distinct, roll-ordered positions.
 *   - "none" — equal averages keep the database fetch order of the
 *     section's current enrollments (Array.prototype.sort is stable),
 *     so tied students receive DISTINCT, consecutive positions and no
 *     rank is skipped.
 * The live school config currently sets rankTieBreak = "none" -> the
 * ordinal rule applies (1,2,3..., ties get sequential ranks). The
 * position/total/percentile values are byte-for-byte the ones the
 * per-peer implementation produced; only the peer averages changed —
 * they now come from one grouped pass (cohortOverallAverages) instead
 * of a studentOverallAverage query-storm per peer.
 */
export async function studentRank(studentId: string) {
  const enrollment = await db.studentEnrollment.findFirst({ where: { studentId, isCurrent: true }, include: { section: true } });
  if (!enrollment) return null;
  const rules = await getGradingRules();
  const peers = await db.studentEnrollment.findMany({
    where: { sectionId: enrollment.sectionId, isCurrent: true },
    select: { studentId: true, rollNumber: true, sectionId: true, academicYearId: true },
  });
  const avgByStudent = await cohortOverallAverages(peers);
  const averages: { studentId: string; avg: number | null; roll: number }[] = peers.map((p) => ({
    studentId: p.studentId,
    avg: avgByStudent.get(p.studentId) ?? null,
    roll: p.rollNumber,
  }));
  const myAvg = averages.find((a) => a.studentId === studentId)?.avg;
  if (myAvg === null || myAvg === undefined) return null;
  const sorted = averages
    .filter((a) => a.avg !== null)
    .sort((a, b) => {
      const d = (b.avg as number) - (a.avg as number);
      if (d !== 0) return d;
      return rules.rankTieBreak === "roll" ? a.roll - b.roll : 0;
    });
  const position = sorted.findIndex((a) => a.studentId === studentId) + 1;
  const total = sorted.length;
  const percentile = Math.max(1, Math.round((position / total) * 100));
  return { position, total, percentile: 100 - percentile + Math.round(percentile / total) };
}

// ---------- attendance ----------
// Attendance is a DAILY register: one record per student per school
// day, taken by the homeroom teacher. The percentage is a percentage
// of school DAYS, using the Director-configured late credit
// (lateCredit in lib/grading, default: a LATE day counts half present).
export type AttendanceSummary = { present: number; absent: number; late: number; excused: number; total: number; rate: number };

export function summarizeAttendance(rows: { status: string }[], lateCredit = 0.5): AttendanceSummary {
  const s: AttendanceSummary = { present: 0, absent: 0, late: 0, excused: 0, total: rows.length, rate: 100 };
  for (const r of rows) {
    if (r.status === "PRESENT") s.present++;
    else if (r.status === "ABSENT") s.absent++;
    else if (r.status === "LATE") s.late++;
    else if (r.status === "EXCUSED") s.excused++;
  }
  s.rate = s.total ? Math.round(((s.present + s.late * lateCredit + s.excused) / s.total) * 1000) / 10 : 100;
  return s;
}

export async function studentAttendanceSummary(studentId: string): Promise<AttendanceSummary> {
  const yearId = await currentYearId();
  const rules = await getGradingRules();
  const rows = await db.dailyAttendance.findMany({ where: { studentId, academicYearId: yearId }, select: { status: true } });
  return summarizeAttendance(rows, rules.lateCredit);
}

// ---------- timetables ----------
export type LessonSlot = {
  slotId: string;
  dayOfWeek: number;
  startMinutes: number;
  endMinutes: number;
  room: string;
  subject: { id: string; name: string; color: string; icon: string };
  teacher: { id: string; fullName: string; title: string } | null;
  sectionId: string;
  sectionLabel: string;
};

function toLesson(slot: {
  id: string; dayOfWeek: number; startMinutes: number; endMinutes: number; room: string;
  subjectAssignment: { id: string; sectionId: string; subject: { id: string; name: string; color: string; icon: string }; teacher: { id: string; fullName: string; title: string } | null; section: { name: string; grade: { level: number } } };
}): LessonSlot {
  return {
    slotId: slot.id,
    dayOfWeek: slot.dayOfWeek,
    startMinutes: slot.startMinutes,
    endMinutes: slot.endMinutes,
    room: slot.room,
    subject: slot.subjectAssignment.subject,
    teacher: slot.subjectAssignment.teacher ? { id: slot.subjectAssignment.teacher.id, fullName: slot.subjectAssignment.teacher.fullName, title: slot.subjectAssignment.teacher.title } : null,
    sectionId: slot.subjectAssignment.sectionId,
    sectionLabel: `Grade ${slot.subjectAssignment.section.grade.level}${slot.subjectAssignment.section.name}`,
  };
}

export async function sectionTimetable(sectionId: string): Promise<LessonSlot[]> {
  const yearId = await currentYearId();
  const slots = await db.timetableSlot.findMany({
    where: { subjectAssignment: { sectionId, academicYearId: yearId } },
    include: { subjectAssignment: { include: { subject: true, teacher: true, section: { include: { grade: true } } } } },
    orderBy: [{ dayOfWeek: "asc" }, { startMinutes: "asc" }],
  });
  return slots.map(toLesson);
}

export async function teacherTimetable(teacherId: string): Promise<LessonSlot[]> {
  const yearId = await currentYearId();
  const slots = await db.timetableSlot.findMany({
    where: { subjectAssignment: { teacherId, academicYearId: yearId } },
    include: { subjectAssignment: { include: { subject: true, teacher: true, section: { include: { grade: true } } } } },
    orderBy: [{ dayOfWeek: "asc" }, { startMinutes: "asc" }],
  });
  return slots.map(toLesson);
}

export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const BREAKS = [
  { start: 620, end: 650, label: "Break" },
  { start: 760, end: 840, label: "Lunch" },
];

export function fmtTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const ampm = h < 12 ? "AM" : "PM";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${String(hh).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ampm}`;
}

// ---------- notifications ----------
export async function notify(userId: string, type: string, title: string, body: string, link?: string) {
  await db.notification.create({ data: { userId, type, title, body, link } });
}

export async function notifyMany(userIds: string[], type: string, title: string, body: string, link?: string) {
  await db.notification.createMany({ data: userIds.map((userId) => ({ userId, type, title, body, link: link ?? null })) });
}

export async function audit(userId: string | null, action: string, entityType: string, entityId: string, detail: string) {
  await db.auditLog.create({ data: { userId, action, entityType, entityId, detail } });
}
