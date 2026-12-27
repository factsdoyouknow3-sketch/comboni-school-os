"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Loader2, Save, Users } from "lucide-react";
import { api } from "@/lib/store";
import { CopyChip, PortalSheet, SpecWell, Stamp, d8Toast, fmtPct, initialsOf } from "./kit";
import { useD8, useD8Refresh } from "./ui";

/* ============================================================
   D8 TEACHER DOSSIER — contact well + code plate + Main
   Subject relocation (saving instantly moves the teacher into
   the new subject's roster and refreshes every count) + the
   homeroom & classes well.
   ============================================================ */

type TeacherDossier = {
  teacher: {
    id: string; fullName: string; title: string; subjectTaught: string;
    email: string; accountEmail: string | null; phone: string | null;
    avatarColor: string | null; accessCode: string | null; userId: string | null;
    education: string | null; address: string | null;
  };
  homeroom: { label: string; avg: number | null; lateTotal: number; absentTotal: number; students: unknown[] } | null;
  portfolio: { assignmentId: string; subject: { name: string; code: string }; section: { label: string }; avg: number | null; assessed: number }[];
  career: { yearId: string; assignments: number; subjects: string[]; sections: string[] }[];
  allSubjects: { id: string; name: string; code: string }[];
};

export function TeacherDossierHost() {
  const teacherId = useD8((s) => s.teacherId);
  if (!teacherId) return null;
  return <TeacherDossierInner key={teacherId} teacherId={teacherId} />;
}

function TeacherDossierInner({ teacherId }: { teacherId: string }) {
  const d8 = useD8();
  const open = true;
  const qc = useQueryClient();
  const refresh = useD8Refresh();
  const [code, setCode] = useState<string | null>(null);
  const [rotating, setRotating] = useState(false);
  const [mainSubject, setMainSubject] = useState<string | null>(null);
  const [savingSubject, setSavingSubject] = useState(false);

  const q = useQuery<TeacherDossier>({
    queryKey: ["dm8-dossier-teacher", teacherId],
    queryFn: () => api<TeacherDossier>(`/api/dm/teachers/${teacherId}`),
    enabled: open,
    retry: 1,
  });

  if (!open) return null;
  const d = q.data;
  const accessCode = code ?? d?.teacher.accessCode ?? null;
  const subjectId = mainSubject ?? (d ? d.allSubjects.find((s) => s.name === d.teacher.subjectTaught)?.id ?? null : null);

  const rotate = async () => {
    if (!d || rotating) return;
    setRotating(true);
    try {
      const res = await api<{ code: string }>("/api/director/codes/rotate", {
        method: "POST",
        body: JSON.stringify({ role: "teacher", profileId: d.teacher.id }),
      });
      setCode(res.code);
      d8Toast("Code rotated", `${res.code} — previous code invalidated`);
      qc.invalidateQueries({ queryKey: ["dm8-dossier-teacher", d.teacher.id] });
      refresh();
    } catch (e) {
      d8Toast("Rotation failed", e instanceof Error ? e.message : "Try again", "risk");
    } finally {
      setRotating(false);
    }
  };

  /* live relocation: saving the Main Subject rewrites subjectTaught,
     which drives the subject plates, roster grouping and counts */
  const saveSubject = async () => {
    if (!d || !subjectId) return;
    const subject = d.allSubjects.find((s) => s.id === subjectId);
    if (!subject || subject.name === d.teacher.subjectTaught) return;
    setSavingSubject(true);
    try {
      await api(`/api/dm/teachers/${d.teacher.id}`, {
        method: "PATCH",
        body: JSON.stringify({ subjectTaught: subject.name }),
      });
      await qc.invalidateQueries({ queryKey: ["dm8-dossier-teacher", d.teacher.id] });
      await qc.invalidateQueries({ queryKey: ["dm8-teachers"] });
      refresh();
      d8Toast("Faculty relocated", `${d.teacher.fullName} → ${subject.name} roster`);
    } catch (e) {
      d8Toast("Could not save", e instanceof Error ? e.message : "Try again", "risk");
    } finally {
      setSavingSubject(false);
    }
  };

  return (
    <PortalSheet
      open={open}
      onClose={() => d8.closeTeacher()}
      eyebrow="Faculty dossier"
      title={d ? d.teacher.fullName : "Opening…"}
      sub={d ? `${d.teacher.subjectTaught}${d.homeroom ? ` · Homeroom ${d.homeroom.label}` : ""}` : undefined}
      wide
      leading={<span className="d8-cab" data-tone="amber" data-size="lg">{d ? initialsOf(d.teacher.fullName) : <Users size={18} />}</span>}
    >
      {!d ? (
        <div className="d8-zero"><Loader2 size={18} className="d8-spin" /><p>Loading dossier…</p></div>
      ) : (
        <>
          {/* ---- contact well ---- */}
          <div className="flex flex-col gap-1.5">
            <p className="d8-eyebrow">Contact</p>
            {[
              { label: "School email", value: d.teacher.email },
              { label: "Account email", value: d.teacher.accountEmail },
              { label: "Phone", value: d.teacher.phone },
              { label: "Education", value: d.teacher.education, noCopy: true },
            ].filter((r) => !!r.value).map((r) => (
              <div key={r.label} className="flex items-center gap-2.5 rounded-[10px] px-3 py-2" style={{ background: "var(--d8-well)" }}>
                <span className="min-w-0 flex-1">
                  <span className="d8-eyebrow block" style={{ fontSize: 8.5 }}>{r.label}</span>
                  <span className="d8-micro block truncate" style={{ color: "var(--d8-ink)" }}>{r.value}</span>
                </span>
                {!r.noCopy && <CopyChip value={r.value as string} />}
              </div>
            ))}
          </div>

          {/* ---- sign-in code plate ---- */}
          <div className="flex flex-col gap-2">
            <p className="d8-eyebrow d8-eyebrow-accent flex items-center gap-1.5"><KeyRound size={11} strokeWidth={2.4} /> Sign-in code</p>
            <div className="d8-well w-full" data-emboss="true" style={{ padding: "12px 14px", fontSize: 16, color: "var(--d8-ink)", justifyContent: "center" }}>
              <span className="block w-full truncate text-center">{accessCode ?? "No code issued"}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {accessCode && <CopyChip value={accessCode} label="Code copied" />}
              <button type="button" className="d8-pill" onClick={rotate} disabled={rotating}>
                {rotating ? <Loader2 size={12} className="d8-spin" /> : <Save size={12} strokeWidth={2.4} />}
                {rotating ? "Rotating…" : "Regenerate"}
              </button>
              <Stamp tone={accessCode ? "pass" : "warn"}>{accessCode ? "Active" : "No code"}</Stamp>
            </div>
          </div>

          {/* ---- main subject & assignment controls ---- */}
          <div className="d8-card relative flex flex-col gap-2.5 p-3.5">
            <p className="d8-eyebrow d8-eyebrow-accent">Main subject</p>
            <select className="d8-field" value={subjectId ?? ""} onChange={(e) => setMainSubject(e.target.value)} aria-label="Main subject">
              {d.allSubjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <p className="d8-micro" style={{ fontSize: 10.5 }}>
              Saving relocates {d.teacher.fullName} into the new subject&apos;s roster instantly.
            </p>
            <button
              type="button"
              className="d8-cta"
              onClick={saveSubject}
              disabled={savingSubject || !subjectId || d.allSubjects.find((s) => s.id === subjectId)?.name === d.teacher.subjectTaught}
            >
              {savingSubject ? <Loader2 size={14} className="d8-spin" /> : <Save size={14} strokeWidth={2.4} />}
              {d.allSubjects.find((s) => s.id === subjectId)?.name === d.teacher.subjectTaught ? "Current subject" : "Save & relocate"}
            </button>
          </div>

          {/* ---- homeroom & classes well ---- */}
          <div className="flex flex-col gap-2">
            <p className="d8-eyebrow">Homeroom &amp; classes</p>
            {d.homeroom && (
              <div className="d8-well" style={{ padding: "9px 12px", whiteSpace: "normal" }}>
                <span className="d8-title block" style={{ fontSize: 13 }}>{d.homeroom.label} homeroom</span>
                <span className="d8-micro">{d.homeroom.students.length} students · {fmtPct(d.homeroom.avg)} avg · {d.homeroom.lateTotal} late · {d.homeroom.absentTotal} absent</span>
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              {d.portfolio.map((p) => (
                <div key={p.assignmentId} className="flex items-center gap-2.5 rounded-[10px] px-3 py-2" style={{ background: "var(--d8-well)" }}>
                  <span className="min-w-0 flex-1">
                    <span className="d8-micro block truncate" style={{ color: "var(--d8-ink)", fontSize: 12.5 }}>{p.subject.name} · {p.section.label}</span>
                    <span className="d8-eyebrow block" style={{ fontSize: 8.5 }}>{p.assessed} assessed</span>
                  </span>
                  <SpecWell>{fmtPct(p.avg)}</SpecWell>
                </div>
              ))}
              {d.portfolio.length === 0 && <p className="d8-micro">No class assignments this year yet.</p>}
            </div>
          </div>
        </>
      )}
    </PortalSheet>
  );
}
