import { db } from "@/lib/db";
import { requireRole, ok, route } from "@/lib/api";
import { resolveYearId, yearPerformance } from "@/lib/dm";

/**
 * DM8 HOME — the Director cockpit payload in ONE request:
 * counts, school average, grade pulse, today's timetable rhythm
 * with P1–P7 occupancy, the FULL live ranking (roster right-rail
 * averages + rankings ribbon) and the latest broadcast ticker.
 */
export const GET = route(async (req: Request) => {
  await requireRole("DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN");
  const url = new URL(req.url);
  const yearId = await resolveYearId(url.searchParams.get("yearId"));

  const [year, enrollments, teacherCount, sections, grades, subjectsCount, perf, slots, news, gallery] = await Promise.all([
    db.academicYear.findUnique({ where: { id: yearId }, include: { terms: { orderBy: { startDate: "asc" } } } }),
    db.studentEnrollment.findMany({
      where: { academicYearId: yearId },
      include: {
        student: { select: { id: true, fullName: true, status: true, user: { select: { avatarColor: true, accessCode: true } } } },
        section: { include: { grade: true } },
      },
    }),
    db.teacher.count(),
    db.section.findMany({ include: { grade: true }, orderBy: [{ grade: { level: "asc" } }, { name: "asc" }] }),
    db.grade.findMany({ orderBy: { level: "asc" } }),
    db.subject.count(),
    yearPerformance(yearId),
    db.timetableSlot.findMany({
      where: { subjectAssignment: { academicYearId: yearId } },
      select: { dayOfWeek: true, startMinutes: true, endMinutes: true, room: true, subjectAssignment: { select: { sectionId: true, section: { select: { room: true } } } } },
    }),
    db.newsArticle.findFirst({ orderBy: { publishedAt: "desc" }, select: { id: true, title: true, publishedAt: true, coverPhoto: true, photos: true, author: { select: { displayName: true } } } }),
    db.galleryAlbum.findFirst({ orderBy: { createdAt: "desc" }, select: { id: true, title: true, createdAt: true, photos: true } }),
  ]);

  const active = enrollments.filter((e) => e.student.status === "ACTIVE");
  const activeIds = new Set(active.map((e) => e.student.id));
  const scoped = perf.filter((r) => activeIds.has(r.studentId));

  /* per-student averages (published results only) */
  const byStudent = new Map<string, number[]>();
  for (const r of scoped) {
    const list = byStudent.get(r.studentId) ?? [];
    list.push(r.pct);
    byStudent.set(r.studentId, list);
  }
  const ranking = active
    .map((e) => {
      const list = byStudent.get(e.student.id);
      return {
        studentId: e.student.id,
        name: e.student.fullName,
        avatarColor: e.student.user?.avatarColor ?? null,
        hasCode: !!e.student.user?.accessCode,
        gradeId: e.section.gradeId,
        sectionId: e.sectionId,
        gradeLevel: e.section.grade.level,
        sectionLabel: `Grade ${e.section.grade.level}${e.section.name}`,
        avg: list && list.length ? Math.round((list.reduce((s, x) => s + x, 0) / list.length) * 10) / 10 : null,
      };
    })
    .sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1) || a.name.localeCompare(b.name));

  /* grade averages + roster distribution for the ledger strip */
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const gradeAcc = new Map<string, { sum: number; count: number }>();
  for (const r of scoped) {
    const a = gradeAcc.get(r.gradeId) ?? { sum: 0, count: 0 };
    a.sum += r.pct;
    a.count++;
    gradeAcc.set(r.gradeId, a);
  }
  const activeByGrade = new Map<string, number>();
  for (const e of active) activeByGrade.set(e.section.gradeId, (activeByGrade.get(e.section.gradeId) ?? 0) + 1);
  const gradeAvgs = grades.map((g) => ({
    gradeId: g.id,
    level: g.level,
    avg: gradeAcc.get(g.id) ? round2(gradeAcc.get(g.id)!.sum / gradeAcc.get(g.id)!.count) : null,
    students: activeByGrade.get(g.id) ?? 0,
  }));
  const schoolAvg = scoped.length ? round2(scoped.reduce((s, r) => s + r.pct, 0) / scoped.length) : null;

  /* today's rhythm (Monday on weekends) + P1–P7 occupancy fractions */
  const todayDow = new Date().getDay();
  const dow = Math.min(Math.max(todayDow, 1), 5);
  const todaySlots = slots.filter((s) => s.dayOfWeek === dow);
  const sectionTotal = sections.length || 1;
  const canonical = [450, 510, 570, 650, 710, 840, 900];
  const occupancy = canonical.map((start) => {
    const near = todaySlots.filter((s) => Math.abs(s.startMinutes - start) <= 40);
    return { period: canonical.indexOf(start) + 1, running: near.length, fraction: Math.min(1, near.length / sectionTotal) };
  });

  /* rooms: homeroom classrooms + every venue the schedule touches */
  const rooms = new Set<string>();
  for (const s of sections) if (s.room) rooms.add(s.room);
  for (const s of slots) if (s.room) rooms.add(s.room);

  /* latest broadcast for the ticker (news beats gallery only if newer) */
  const newsAt = news?.publishedAt?.getTime() ?? 0;
  const galleryAt = gallery?.createdAt?.getTime() ?? 0;
  const broadcast = news || gallery
    ? news && newsAt >= galleryAt
      ? { kind: "news" as const, id: news!.id, title: news!.title, when: news!.publishedAt, photos: (news!.photos ? JSON.parse(news!.photos) : []).length + (news!.coverPhoto ? 1 : 0) }
      : { kind: "gallery" as const, id: gallery!.id, title: gallery!.title, when: gallery!.createdAt, photos: gallery!.photos ? (JSON.parse(gallery.photos) as string[]).length : 0 }
    : null;

  return ok({
    year: {
      id: year?.id ?? yearId,
      name: year?.name ?? yearId,
      termLabel: year?.terms.find((t) => t.isCurrent)?.name ?? year?.terms[0]?.name ?? "",
    },
    counts: {
      students: active.length,
      teachers: teacherCount,
      grades: grades.length,
      sections: sections.length,
      subjects: subjectsCount,
      rooms: rooms.size,
      classes: slots.length,
    },
    schoolAvg,
    gradeAvgs,
    timetable: {
      dow,
      dayLabel: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][dow],
      occupancy,
      classesToday: todaySlots.length,
    },
    ranking,
    broadcast,
  });
});
