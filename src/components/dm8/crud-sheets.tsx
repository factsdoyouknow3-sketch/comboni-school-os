"use client";

import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CalendarPlus, Layers, Loader2, Plus, UserPlus, UsersRound } from "lucide-react";
import { api } from "@/lib/store";
import { PortalSheet, Stamp, d8Toast } from "./kit";
import { useD8, useD8Refresh, useDmStudents, useDmTeachers } from "./ui";

/* ============================================================
   D8 CRUD SHEETS — Add Student / Add Teacher / Add Grade /
   Add Section / Add Year. Every action writes to the real
   backend (people, sections, grades, years) and refreshes the
   dm8 read surfaces; the returned sign-in codes surface in the
   success toast.
   ============================================================ */

export function CrudSheetHost() {
  const d8 = useD8();
  switch (d8.addKind) {
    case "student": return <AddStudentSheet />;
    case "teacher": return <AddTeacherSheet />;
    case "grade": return <AddGradeSheet />;
    case "section": return <AddSectionSheet />;
    case "year": return <AddYearSheet />;
    default: return null;
  }
}

function close() {
  useD8.getState().setAddKind(null);
}

/* ---------------- Add Student ---------------- */
function AddStudentSheet() {
  const studentsQ = useDmStudents();
  const qc = useQueryClient();
  const refresh = useD8Refresh();
  const [form, setForm] = useState({ fullName: "", sex: "M", gradeLevel: "", section: "", guardianName: "", guardianPhone: "" });
  const [busy, setBusy] = useState(false);

  const grades = studentsQ.data?.grades ?? [];
  const level = form.gradeLevel || String(grades[0]?.level ?? "");
  const sectionsOfGrade = grades.find((g) => String(g.level) === level)?.sections ?? [];

  const save = async () => {
    if (busy) return;
    if (form.fullName.trim().length < 3 || !level || !form.section) {
      d8Toast("Name, grade & section", "All three are required to enrol", "warn");
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ created: { name: string; class: string; accessCode: string }[]; skipped: { name: string; reason: string }[] }>("/api/admin/people", {
        method: "POST",
        body: JSON.stringify({
          kind: "students",
          students: [{
            fullName: form.fullName.trim(),
            sex: form.sex,
            gradeLevel: Number(level),
            section: form.section,
            guardianName: form.guardianName.trim() || undefined,
            guardianPhone: form.guardianPhone.trim() || undefined,
          }],
        }),
      });
      if (res.created.length > 0) {
        const s = res.created[0];
        d8Toast(`${s.name} enrolled`, `${s.class} · code ${s.accessCode}`);
      } else {
        d8Toast("Skipped", res.skipped[0]?.reason ?? "Already enrolled", "warn");
      }
      await qc.invalidateQueries({ queryKey: ["dm8-students"] });
      refresh();
      close();
    } catch (e) {
      d8Toast("Could not enrol", e instanceof Error ? e.message : "Try again", "risk");
    } finally {
      setBusy(false);
    }
  };

  return (
    <PortalSheet
      open
      onClose={close}
      eyebrow="Enrol a student"
      title="Add Student"
      sub="A sign-in code is issued automatically"
      dock
      leading={<span className="d8-cab" data-tone="copper"><UserPlus size={17} strokeWidth={2.3} /></span>}
      footer={
        <>
          <button type="button" className="d8-cta" data-soft="true" onClick={close}>Cancel</button>
          <button type="button" className="d8-cta flex-1" onClick={save} disabled={busy}>
            {busy ? <Loader2 size={14} className="d8-spin" /> : <UserPlus size={14} strokeWidth={2.4} />} Enrol Student
          </button>
        </>
      }
    >
      <div>
        <label className="d8-field-label" htmlFor="d8-as-name">Full name</label>
        <input id="d8-as-name" className="d8-field" placeholder="First Father Grandfather" value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} />
      </div>
      <div className="flex gap-1.5" role="group" aria-label="Sex">
        {[["M", "Male"], ["F", "Female"]].map(([v, label]) => (
          <button key={v} type="button" className="d8-pill flex-1" data-on={form.sex === v || undefined} onClick={() => setForm((f) => ({ ...f, sex: v }))}>{label}</button>
        ))}
      </div>
      <div>
        <label className="d8-field-label" htmlFor="d8-as-grade">Grade</label>
        <select id="d8-as-grade" className="d8-field" value={level} onChange={(e) => setForm((f) => ({ ...f, gradeLevel: e.target.value, section: "" }))}>
          {grades.map((g) => <option key={g.id} value={g.level}>Grade {g.level}</option>)}
        </select>
      </div>
      <div>
        <label className="d8-field-label" htmlFor="d8-as-section">Section</label>
        <select id="d8-as-section" className="d8-field" value={form.section} onChange={(e) => setForm((f) => ({ ...f, section: e.target.value }))}>
          <option value="">Choose…</option>
          {sectionsOfGrade.map((s) => <option key={s.id} value={s.name}>{s.label}</option>)}
        </select>
      </div>
      <div>
        <label className="d8-field-label" htmlFor="d8-as-gname">Guardian name (optional)</label>
        <input id="d8-as-gname" className="d8-field" value={form.guardianName} onChange={(e) => setForm((f) => ({ ...f, guardianName: e.target.value }))} />
      </div>
      <div>
        <label className="d8-field-label" htmlFor="d8-as-gphone">Guardian phone (optional)</label>
        <input id="d8-as-gphone" className="d8-field" inputMode="tel" placeholder="+251…" value={form.guardianPhone} onChange={(e) => setForm((f) => ({ ...f, guardianPhone: e.target.value }))} />
      </div>
    </PortalSheet>
  );
}

/* ---------------- Add Teacher ---------------- */
function AddTeacherSheet() {
  const teachersQ = useDmTeachers();
  const qc = useQueryClient();
  const refresh = useD8Refresh();
  const [form, setForm] = useState({ fullName: "", title: "Mr.", subject: "", email: "", phone: "" });
  const [busy, setBusy] = useState(false);
  const subjects = teachersQ.data?.subjects ?? [];

  const save = async () => {
    if (busy) return;
    if (form.fullName.trim().length < 3 || !form.subject) {
      d8Toast("Name & subject", "Both are required to register faculty", "warn");
      return;
    }
    setBusy(true);
    try {
      const res = await api<{ created: { name: string; subject: string; accessCode: string } }>("/api/admin/people", {
        method: "POST",
        body: JSON.stringify({
          kind: "teacher",
          fullName: form.fullName.trim(),
          subjectTaught: form.subject,
          title: form.title,
          email: form.email.trim() || undefined,
          phone: form.phone.trim() || undefined,
        }),
      });
      d8Toast(`${res.created.name} registered`, `${res.created.subject} · code ${res.created.accessCode}`);
      await qc.invalidateQueries({ queryKey: ["dm8-teachers"] });
      refresh();
      close();
    } catch (e) {
      d8Toast("Could not register", e instanceof Error ? e.message : "Try again", "risk");
    } finally {
      setBusy(false);
    }
  };

  return (
    <PortalSheet
      open
      onClose={close}
      eyebrow="Register faculty"
      title="Add Teacher"
      sub="A sign-in code is issued automatically"
      dock
      leading={<span className="d8-cab" data-tone="amber"><UsersRound size={17} strokeWidth={2.3} /></span>}
      footer={
        <>
          <button type="button" className="d8-cta" data-soft="true" onClick={close}>Cancel</button>
          <button type="button" className="d8-cta flex-1" onClick={save} disabled={busy}>
            {busy ? <Loader2 size={14} className="d8-spin" /> : <UsersRound size={14} strokeWidth={2.4} />} Register Teacher
          </button>
        </>
      }
    >
      <div>
        <label className="d8-field-label" htmlFor="d8-at-name">Full name</label>
        <input id="d8-at-name" className="d8-field" placeholder="First Father Grandfather" value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} />
      </div>
      <div className="flex gap-1.5" role="group" aria-label="Title">
        {["Mr.", "Ms.", "Sr."].map((t) => (
          <button key={t} type="button" className="d8-pill flex-1" data-on={form.title === t || undefined} onClick={() => setForm((f) => ({ ...f, title: t }))}>{t}</button>
        ))}
      </div>
      <div>
        <label className="d8-field-label" htmlFor="d8-at-subject">Main subject</label>
        <select id="d8-at-subject" className="d8-field" value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}>
          <option value="">Choose…</option>
          {subjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
        </select>
      </div>
      <div>
        <label className="d8-field-label" htmlFor="d8-at-email">Email (optional)</label>
        <input id="d8-at-email" className="d8-field" inputMode="email" placeholder="name@staff.csss.edu.et" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
      </div>
      <div>
        <label className="d8-field-label" htmlFor="d8-at-phone">Phone (optional)</label>
        <input id="d8-at-phone" className="d8-field" inputMode="tel" placeholder="+251…" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
      </div>
    </PortalSheet>
  );
}

/* ---------------- Add Grade ---------------- */
function AddGradeSheet() {
  const qc = useQueryClient();
  const refresh = useD8Refresh();
  const studentsQ = useDmStudents();
  const [level, setLevel] = useState("");
  const [stream, setStream] = useState("General");
  const [busy, setBusy] = useState(false);

  const existing = studentsQ.data?.grades ?? [];
  const levels = [9, 10, 11, 12, 13].filter((l) => !existing.some((g) => g.level === l));
  const chosen = level || String(levels[0] ?? "");

  const save = async () => {
    if (busy || !chosen) return;
    setBusy(true);
    try {
      await api("/api/admin/grades", { method: "POST", body: JSON.stringify({ level: Number(chosen), stream }) });
      d8Toast(`Grade ${chosen} added`, `${stream} stream`);
      await qc.invalidateQueries({ queryKey: ["dm8-students"] });
      refresh();
      close();
    } catch (e) {
      d8Toast("Could not add", e instanceof Error ? e.message : "Try again", "risk");
    } finally {
      setBusy(false);
    }
  };

  return (
    <PortalSheet
      open
      onClose={close}
      eyebrow="Extend the school spine"
      title="Add Grade"
      sub="Levels 9–12 exist; a new level extends the school"
      dock
      leading={<span className="d8-cab" data-tone="copper"><Layers size={17} strokeWidth={2.3} /></span>}
      footer={
        <>
          <button type="button" className="d8-cta" data-soft="true" onClick={close}>Cancel</button>
          <button type="button" className="d8-cta flex-1" onClick={save} disabled={busy || !chosen}>
            {busy ? <Loader2 size={14} className="d8-spin" /> : <Plus size={14} strokeWidth={2.6} />} Add Grade
          </button>
        </>
      }
    >
      {levels.length === 0 ? (
        <div className="d8-zero"><p>Grades 9–13 all exist — the spine is complete.</p></div>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {levels.map((l) => (
              <button key={l} type="button" className="d8-pill" style={{ minHeight: 40 }} data-on={chosen === String(l) || undefined} onClick={() => setLevel(String(l))}>
                Grade {l}
              </button>
            ))}
          </div>
          <div>
            <label className="d8-field-label" htmlFor="d8-ag-stream">Stream</label>
            <select id="d8-ag-stream" className="d8-field" value={stream} onChange={(e) => setStream(e.target.value)}>
              <option>General</option>
              <option>Preparatory</option>
              <option>Natural Science</option>
              <option>Social Science</option>
            </select>
          </div>
        </>
      )}
    </PortalSheet>
  );
}

/* ---------------- Add Section ---------------- */
function AddSectionSheet() {
  const qc = useQueryClient();
  const refresh = useD8Refresh();
  const studentsQ = useDmStudents();
  const [gradeId, setGradeId] = useState("");
  const [letter, setLetter] = useState("");
  const [room, setRoom] = useState("");
  const [busy, setBusy] = useState(false);

  const grades = studentsQ.data?.grades ?? [];
  const gid = gradeId || grades[0]?.id || "";
  const grade = grades.find((g) => g.id === gid);
  const nextLetter = useMemo(() => {
    const used = new Set((grade?.sections ?? []).map((s) => s.name));
    for (const c of ["A", "B", "C", "D", "E", "F"]) if (!used.has(c)) return c;
    return "";
  }, [grade]);
  const chosenLetter = letter || nextLetter;

  const save = async () => {
    if (busy || !gid || !chosenLetter) return;
    setBusy(true);
    try {
      const res = await api<{ id: string }>("/api/admin/sections", { method: "POST", body: JSON.stringify({ gradeId: gid, name: chosenLetter }) });
      if (room.trim()) {
        await api("/api/admin/sections", { method: "PATCH", body: JSON.stringify({ sectionId: res.id, room: room.trim().toUpperCase() }) }).catch(() => {});
      }
      d8Toast(`Grade ${grade?.level}${chosenLetter} created`, room.trim() ? `Room ${room.trim().toUpperCase()}` : "Set its room any time");
      await qc.invalidateQueries({ queryKey: ["dm8-students"] });
      refresh();
      close();
    } catch (e) {
      d8Toast("Could not add", e instanceof Error ? e.message : "Try again", "risk");
    } finally {
      setBusy(false);
    }
  };

  return (
    <PortalSheet
      open
      onClose={close}
      eyebrow="New homeroom class"
      title="Add Section"
      sub="A letter under one grade"
      dock
      leading={<span className="d8-cab" data-tone="amber"><Layers size={17} strokeWidth={2.3} /></span>}
      footer={
        <>
          <button type="button" className="d8-cta" data-soft="true" onClick={close}>Cancel</button>
          <button type="button" className="d8-cta flex-1" onClick={save} disabled={busy || !chosenLetter}>
            {busy ? <Loader2 size={14} className="d8-spin" /> : <Plus size={14} strokeWidth={2.6} />} Add Section
          </button>
        </>
      }
    >
      <div>
        <label className="d8-field-label" htmlFor="d8-asec-grade">Grade</label>
        <select id="d8-asec-grade" className="d8-field" value={gid} onChange={(e) => setGradeId(e.target.value)}>
          {grades.map((g) => <option key={g.id} value={g.id}>Grade {g.level}</option>)}
        </select>
      </div>
      <div>
        <label className="d8-field-label" htmlFor="d8-asec-letter">Section letter</label>
        <div className="flex flex-wrap gap-1.5">
          {["A", "B", "C", "D", "E", "F"].map((c) => {
            const taken = (grade?.sections ?? []).some((s) => s.name === c);
            return (
              <button key={c} type="button" className="d8-pill" style={{ minHeight: 40, minWidth: 46 }} disabled={taken} data-on={chosenLetter === c || undefined} onClick={() => setLetter(c)}>
                {c}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <label className="d8-field-label" htmlFor="d8-asec-room">Room (optional)</label>
        <input id="d8-asec-room" className="d8-field" placeholder="R-206" value={room} onChange={(e) => setRoom(e.target.value)} />
      </div>
    </PortalSheet>
  );
}

/* ---------------- Add Year ---------------- */
function AddYearSheet() {
  const qc = useQueryClient();
  const refresh = useD8Refresh();
  const studentsQ = useDmStudents();
  /* defaults derive from the latest year + 1 — user edits override */
  const computed = useMemo(() => {
    const latest = studentsQ.data?.years[0];
    if (!latest) return { start: "", end: "" };
    const s = new Date(latest.startDate);
    const e = new Date(latest.endDate);
    s.setUTCFullYear(s.getUTCFullYear() + 1);
    e.setUTCFullYear(e.getUTCFullYear() + 1);
    return { start: s.toISOString().slice(0, 10), end: e.toISOString().slice(0, 10) };
  }, [studentsQ.data]);
  const [startEdit, setStart] = useState<string | null>(null);
  const [endEdit, setEnd] = useState<string | null>(null);
  const start = startEdit ?? computed.start;
  const end = endEdit ?? computed.end;
  const [carry, setCarry] = useState(true);
  const [busy, setBusy] = useState(false);

  const id = useMemo(() => {
    if (!start) return "";
    const a = new Date(start).getUTCFullYear();
    const b = new Date(end).getUTCFullYear();
    return b > a ? `${a}/${String(b).slice(2)}` : "";
  }, [start, end]);

  const save = async () => {
    if (busy || !start || !end || !id) return;
    setBusy(true);
    try {
      const res = await api<{ id: string; carried: number }>("/api/dm/years", {
        method: "POST",
        body: JSON.stringify({ startDate: start, endDate: end, carryFrom: carry ? studentsQ.data?.yearId : undefined }),
      });
      d8Toast(`${res.id} created`, carry ? `${res.carried} students carried forward` : "Empty year ready");
      await qc.invalidateQueries({ queryKey: ["dm8-years"] });
      await qc.invalidateQueries({ queryKey: ["dm8-students"] });
      refresh();
      close();
    } catch (e) {
      d8Toast("Could not add", e instanceof Error ? e.message : "Try again", "risk");
    } finally {
      setBusy(false);
    }
  };

  return (
    <PortalSheet
      open
      onClose={close}
      eyebrow="The academic calendar spine"
      title="Add Year"
      sub="Two semesters are created automatically"
      dock
      leading={<span className="d8-cab" data-tone="gold"><CalendarPlus size={17} strokeWidth={2.3} /></span>}
      footer={
        <>
          <button type="button" className="d8-cta" data-soft="true" onClick={close}>Cancel</button>
          <button type="button" className="d8-cta flex-1" onClick={save} disabled={busy || !id}>
            {busy ? <Loader2 size={14} className="d8-spin" /> : <CalendarPlus size={14} strokeWidth={2.4} />} Add Year
          </button>
        </>
      }
    >
      <div className="flex items-center gap-2">
        <Stamp tone="copper">{id || "YYYY/YY"}</Stamp>
        <span className="d8-micro">{id ? `${Number(id.slice(0, 4)) - 7} E.C.` : "Pick the dates"}</span>
      </div>
      <div>
        <label className="d8-field-label" htmlFor="d8-ay-start">Starts</label>
        <input id="d8-ay-start" type="date" className="d8-field" value={start} onChange={(e) => setStart(e.target.value)} />
      </div>
      <div>
        <label className="d8-field-label" htmlFor="d8-ay-end">Ends</label>
        <input id="d8-ay-end" type="date" className="d8-field" value={end} onChange={(e) => setEnd(e.target.value)} />
      </div>
      <button type="button" className="d8-row" data-flat="true" onClick={() => setCarry((c) => !c)} role="switch" aria-checked={carry} style={{ cursor: "pointer" }}>
        <span className="d8-sq" style={{ width: 34, height: 34, borderRadius: 10, fontSize: 12 }}>{carry ? "✓" : ""}</span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="d8-title">Carry students forward</span>
          <span className="d8-micro">Re-enrol every active student of {studentsQ.data?.yearId ?? "the current year"} in the new year</span>
        </span>
      </button>
    </PortalSheet>
  );
}
