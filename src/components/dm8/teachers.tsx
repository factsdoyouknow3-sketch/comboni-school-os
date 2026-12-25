"use client";

import { useMemo, useState } from "react";
import { GraduationCap, Plus, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { SpecWell, Stamp, ZeroState, initialsOf } from "./kit";
import { useD8, useD8Home, useDmTeachers } from "./ui";

/* ============================================================
   D8 TEACHERS — subject plates → faculty roster.
   Grouping is the live Main Subject (subjectTaught), so saving a
   new Main Subject in a dossier immediately relocates the
   teacher between plates and refreshes every count.
   ============================================================ */

export function D8Teachers() {
  const d8 = useD8();
  const q = useDmTeachers();
  const home = useD8Home();
  const [term, setTerm] = useState("");

  const data = q.data;
  const roster = useMemo(() => {
    if (!data) return [];
    const subjectName = d8.teachersSubject && d8.teachersSubject !== "all" ? data.subjects.find((s) => s.id === d8.teachersSubject)?.name : null;
    const needle = term.trim().toLowerCase();
    return data.teachers.filter((t) => {
      if (d8.teachersSubject === "all") return true;
      if (subjectName) return t.subjectTaught.toLowerCase() === subjectName.toLowerCase() || t.subjects.some((s) => s.id === d8.teachersSubject);
      return false;
    }).filter((t) => !needle || t.fullName.toLowerCase().includes(needle) || t.subjectTaught.toLowerCase().includes(needle));
  }, [data, d8.teachersSubject, term]);

  if (q.isLoading || !data) return <div className="d8-card h-[340px]" role="status" aria-label="Loading faculty" />;

  /* ---- LEVEL 1 — the plates (All Faculty hero + subject plates) ---- */
  if (!d8.teachersSubject) {
    return (
      <div className="d8-stagger flex flex-col gap-2.5">
        {/* All Faculty hero plate */}
        <button type="button" className="d8-card d8-chamfer d8-press relative flex items-center gap-3.5 p-4 text-left" onClick={() => d8.setTeachersSubject("all")}>
          <span className="d8-cab" data-tone="copper" data-size="lg"><GraduationCap size={20} strokeWidth={2.2} /></span>
          <span className="min-w-0 flex-1">
            <span className="d8-hero-num block" style={{ fontSize: 26 }}>{data.teachers.length}</span>
            <span className="d8-eyebrow">All Faculty</span>
          </span>
          <span className="flex flex-wrap justify-end gap-1.5">
            <SpecWell>{data.subjects.length} subj</SpecWell>
            <SpecWell>{home.data?.counts.rooms ?? data.subjects.length} rooms</SpecWell>
          </span>
        </button>

        {/* subject plates — full titles, never clipped */}
        <div className="flex flex-col gap-2">
          {data.subjects.map((s) => {
            const faculty = data.teachers.filter((t) => t.subjectTaught.toLowerCase() === s.name.toLowerCase() || t.subjects.some((x) => x.id === s.id));
            return (
              <button
                key={s.id}
                type="button"
                className="d8-row"
                onClick={() => d8.setTeachersSubject(s.id)}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl text-[10px] font-extrabold tracking-wide" style={{ background: "var(--d8-well)", border: "1px solid var(--d8-hairline)", color: "var(--d8-amber)" }}>
                  {s.code.slice(0, 3)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
                  <span className="d8-name d8-eth line-clamp-2 leading-snug">{s.name}</span>
                  <span className="flex min-w-0 flex-wrap gap-1.5">
                    <SpecWell>{faculty.length} teacher{faculty.length === 1 ? "" : "s"}</SpecWell>
                    <SpecWell>{s.classes} classes</SpecWell>
                  </span>
                </span>
                <span className="d8-data flex-none text-[15px] font-extrabold" style={{ color: "var(--d8-ink-3)" }}>›</span>
              </button>
            );
          })}
        </div>

        <button type="button" className="d8-cta d8-footer-act" onClick={() => d8.setAddKind("teacher")}>
          <UserPlus size={15} strokeWidth={2.4} /> Add Teacher
        </button>
      </div>
    );
  }

  /* ---- LEVEL 2 — the faculty roster (filtered) ---- */
  const subject = d8.teachersSubject !== "all" ? data.subjects.find((s) => s.id === d8.teachersSubject) : null;
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="d8-pill" data-on="true" style={{ pointerEvents: "none" }}>
          {subject ? subject.name : "All Faculty"} · {roster.length}
        </span>
      </div>
      <input className="d8-field" style={{ minHeight: 42 }} placeholder="Search faculty…" value={term} onChange={(e) => setTerm(e.target.value)} aria-label="Search faculty" />

      {roster.length === 0 ? (
        <ZeroState title="No teachers match" body={term ? `Nothing matches “${term}”.` : "No faculty in this subject yet."} />
      ) : (
        <div className={cn("d8-stagger flex flex-col gap-2")}>
          {roster.map((t) => (
            <button key={t.id} type="button" className="d8-row" onClick={() => d8.openTeacher(t.id)}>
              <span className="grid size-10 shrink-0 place-items-center rounded-xl text-[12px] font-extrabold" style={{ background: "var(--d8-well)", border: "1px solid var(--d8-hairline)", color: "var(--d8-amber)" }}>
                {initialsOf(t.fullName)}
              </span>
              <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
                <span className="d8-name d8-eth line-clamp-2 leading-snug">{t.fullName}</span>
                <span className="d8-micro flex min-w-0 items-center gap-1.5">
                  <span className="truncate">{t.subjectTaught}</span>
                  {t.homeroom && <Stamp tone="copper">{t.homeroom}</Stamp>}
                </span>
              </span>
              <span className="d8-data flex-none text-[14px] font-bold" style={{ color: "var(--d8-ink-2)" }}>{t.classes} cls</span>
            </button>
          ))}
        </div>
      )}

      <button type="button" className="d8-cta d8-footer-act" onClick={() => d8.setAddKind("teacher")}>
        <Plus size={15} strokeWidth={2.6} /> Add Teacher
      </button>
    </div>
  );
}
