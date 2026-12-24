"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, KeyRound, Loader2, Phone, Save, ShieldAlert, UserRound, X } from "lucide-react";
import { api } from "@/lib/store";
import { cn } from "@/lib/utils";
import { CopyChip, LedgerStrip, PortalSheet, SpecWell, Stamp, d8Toast, fmtPct, initialsOf } from "./kit";
import { useD8, useD8Refresh } from "./ui";

/* ============================================================
   D8 STUDENT DOSSIER — the full pop-up contract:
   header (photo pod + FULL name + class chip + Edit + X),
   contact well with copies, embossed sign-in code plate with
   Regenerate, academic hairline ledger, and the behavior
   signature card that recalculates the risk ranking.
   ============================================================ */

type Dossier = {
  student: {
    id: string; fullName: string; sex: string; phone: string | null; emergencyContact: string | null;
    status: string; email: string | null; avatarColor: string | null; accessCode: string | null;
    guardianName: string | null; guardianPhone: string | null; address: string | null;
    emails: string[]; phones: string[];
  };
  enrollment: { sectionLabel: string; rollNumber: number; room: string | null; classTeacher: string | null; stream: string };
  academics: {
    overall: number | null; resultCount: number;
    previous: { yearId: string; overall: number | null } | null;
    subjects: { subjectId: string; subjectName: string; subjectCode: string; color: string; teacherName: string | null; avg: number | null; results: { pct: number }[] }[];
  };
  attendance: { present: number; absent: number; late: number; excused: number; total: number; rate: number | null };
  conduct: {
    score: number; band: string; active: number;
    records: { id: string; date: string; severity: string; severityLabel: string; reason: string; recordedBy: string }[];
  };
  years: { yearId: string; sectionLabel: string; isCurrent: boolean }[];
};

export function StudentDossierHost() {
  const studentId = useD8((s) => s.studentId);
  if (!studentId) return null;
  return <StudentDossierInner key={studentId} studentId={studentId} />;
}

function StudentDossierInner({ studentId }: { studentId: string }) {
  const d8 = useD8();
  const open = true;
  const qc = useQueryClient();
  const refresh = useD8Refresh();
  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [rotating, setRotating] = useState(false);
  const [severity, setSeverity] = useState<"low" | "medium" | "high">("low");
  const [note, setNote] = useState("");
  const [savingBehavior, setSavingBehavior] = useState(false);

  const q = useQuery<Dossier>({
    queryKey: ["dm8-dossier-student", studentId],
    queryFn: () => api<Dossier>(`/api/dm/students/${studentId}`),
    enabled: open,
    retry: 1,
  });

  if (!open) return null;
  const d = q.data;
  const accessCode = code ?? d?.student.accessCode ?? null;

  const rotate = async () => {
    if (!d || rotating) return;
    setRotating(true);
    try {
      const res = await api<{ code: string }>("/api/director/codes/rotate", {
        method: "POST",
        body: JSON.stringify({ role: "student", profileId: d.student.id }),
      });
      setCode(res.code);
      d8Toast("Code rotated", `${res.code} — previous code invalidated`);
      qc.invalidateQueries({ queryKey: ["dm8-dossier-student", d.student.id] });
      refresh();
    } catch (e) {
      d8Toast("Rotation failed", e instanceof Error ? e.message : "Try again", "risk");
    } finally {
      setRotating(false);
    }
  };

  const saveBehavior = async () => {
    if (!d) return;
    if (note.trim().length < 3) {
      d8Toast("Write a reason", "3–240 characters, for the student's record", "warn");
      return;
    }
    setSavingBehavior(true);
    try {
      const map = { low: "MINOR", medium: "MODERATE", high: "MAJOR" } as const;
      await api("/api/admin/conduct", {
        method: "POST",
        body: JSON.stringify({
          studentId: d.student.id,
          date: new Date().toISOString().slice(0, 10),
          severity: map[severity],
          reason: note.trim(),
        }),
      });
      setNote("");
      await qc.invalidateQueries({ queryKey: ["dm8-dossier-student", d.student.id] });
      refresh();
      d8Toast("Behavior updated", "The risk ranking recalculated");
    } catch (e) {
      d8Toast("Could not save", e instanceof Error ? e.message : "Try again", "risk");
    } finally {
      setSavingBehavior(false);
    }
  };

  return (
    <PortalSheet
      open={open}
      onClose={() => d8.closeStudent()}
      eyebrow="Student dossier"
      title={d?.student.fullName ?? "Opening…"}
      sub={d ? `${d.enrollment.sectionLabel} · Roll ${String(d.enrollment.rollNumber).padStart(2, "0")}` : undefined}
      wide
      leading={
        <span className="d8-cab" data-tone="copper" data-size="lg">
          {d ? initialsOf(d.student.fullName) : <UserRound size={18} />}
        </span>
      }
      actions={
        !editing && d ? (
          <button type="button" className="d8-pill" onClick={() => setEditing(true)}>
            Edit
          </button>
        ) : undefined
      }
    >
      {!d ? (
        <div className="d8-zero"><Loader2 size={18} className="d8-spin" /><p>Loading dossier…</p></div>
      ) : editing ? (
        <EditStudentForm dossier={d} onDone={() => setEditing(false)} />
      ) : (
        <>
          {/* ---- contact well ---- */}
          <div className="flex flex-col gap-1.5">
            <p className="d8-eyebrow flex items-center gap-1.5"><Phone size={11} strokeWidth={2.4} /> Contact</p>
            <ContactRow label="Student email" value={d.student.email} />
            {d.student.emails.map((e) => <ContactRow key={e} label="Email (extra)" value={e} />)}
            <ContactRow label="Guardian" value={d.student.guardianPhone ? `${d.student.guardianName ?? "Guardian"} · ${d.student.guardianPhone}` : d.student.guardianName} />
            <ContactRow label="Emergency" value={d.student.emergencyContact} />
            <ContactRow label="Class teacher" value={d.enrollment.classTeacher} noCopy />
            <ContactRow label="Homeroom" value={d.enrollment.room ?? undefined} noCopy />
          </div>

          {/* ---- sign-in code plate ---- */}
          <div className="flex flex-col gap-2">
            <p className="d8-eyebrow d8-eyebrow-accent flex items-center gap-1.5"><KeyRound size={11} strokeWidth={2.4} /> Sign-in code</p>
            <div className="d8-well w-full" data-emboss="true" style={{ padding: "12px 14px", fontSize: 16, color: "var(--d8-ink)", justifyContent: "center" }}>
              <span className="block w-full truncate text-center" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {accessCode ?? "No code issued"}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {accessCode && <CopyChip value={accessCode} label="Code copied" />}
              <button type="button" className="d8-pill" onClick={rotate} disabled={rotating}>
                {rotating ? <Loader2 size={12} className="d8-spin" /> : <Award size={12} strokeWidth={2.4} />}
                {rotating ? "Rotating…" : "Regenerate"}
              </button>
              <Stamp tone={accessCode ? "pass" : "warn"}>{accessCode ? "Active" : "No code"}</Stamp>
            </div>
          </div>

          {/* ---- academic & attendance strip ---- */}
          <LedgerStrip
            cells={[
              { k: "Current avg", v: fmtPct(d.academics.overall) },
              { k: "Last year", v: d.academics.previous ? fmtPct(d.academics.previous.overall) : "—" },
              { k: "Attendance", v: d.attendance.rate != null ? fmtPct(d.attendance.rate) : "—" },
            ]}
          />

          {/* ---- behavior signature card ---- */}
          <div className="d8-card relative flex flex-col gap-2.5 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="d8-eyebrow flex items-center gap-1.5" style={{ color: "var(--d8-risk)" }}><ShieldAlert size={11} strokeWidth={2.4} /> Behavior signature</p>
              <div className="flex gap-1.5">
                <SpecWell>{d.attendance.late} late</SpecWell>
                <SpecWell>{d.attendance.absent} absent</SpecWell>
                <SpecWell>{d.conduct.score} score</SpecWell>
              </div>
            </div>
            <div className="flex gap-1.5" role="group" aria-label="Severity">
              {(["low", "medium", "high"] as const).map((s) => (
                <button key={s} type="button" className="d8-pill flex-1" data-on={severity === s || undefined} onClick={() => setSeverity(s)} style={{ textTransform: "capitalize" }}>
                  {s}
                </button>
              ))}
            </div>
            <textarea
              className="d8-field"
              rows={2}
              placeholder="Concise reason for this record (3–240 characters)…"
              value={note}
              maxLength={240}
              onChange={(e) => setNote(e.target.value)}
              aria-label="Behavior note"
            />
            <button type="button" className="d8-cta" onClick={saveBehavior} disabled={savingBehavior}>
              {savingBehavior ? <Loader2 size={14} className="d8-spin" /> : <Save size={14} strokeWidth={2.4} />}
              Save record
            </button>
            {d.conduct.records.length > 0 && (
              <div className="flex flex-col gap-1">
                {d.conduct.records.slice(0, 3).map((r) => (
                  <span key={r.id} className="d8-micro flex items-center gap-1.5 truncate" style={{ fontSize: 10.5 }}>
                    <Stamp tone={r.severity === "MINOR" ? "amber" : r.severity === "MODERATE" ? "warn" : "risk"}>{r.severityLabel}</Stamp>
                    <span className="truncate">{r.reason}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </PortalSheet>
  );
}

function ContactRow({ label, value, noCopy }: { label: string; value?: string | null; noCopy?: boolean }) {
  if (!value) return null;
  return (
    <div className="flex items-center gap-2.5 rounded-[10px] px-3 py-2" style={{ background: "var(--d8-well)" }}>
      <span className="min-w-0 flex-1">
        <span className="d8-eyebrow block" style={{ fontSize: 8.5 }}>{label}</span>
        <span className="d8-micro block truncate" style={{ color: "var(--d8-ink)" }}>{value}</span>
      </span>
      {!noCopy && <CopyChip value={value} />}
    </div>
  );
}

/* ---- inline edit form (personal fields via PATCH) ---- */
function EditStudentForm({ dossier, onDone }: { dossier: Dossier; onDone: () => void }) {
  const qc = useQueryClient();
  const refresh = useD8Refresh();
  const [form, setForm] = useState({
    fullName: dossier.student.fullName,
    guardianName: dossier.student.guardianName ?? "",
    guardianPhone: dossier.student.guardianPhone ?? "",
    phone: dossier.student.phone ?? "",
    email: dossier.student.email ?? "",
  });
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await api(`/api/dm/students/${dossier.student.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          guardianName: form.guardianName.trim() || null,
          guardianPhone: form.guardianPhone.trim() || null,
          phone: form.phone.trim() || null,
          email: form.email.trim() || null,
        }),
      });
      await qc.invalidateQueries({ queryKey: ["dm8-dossier-student", dossier.student.id] });
      refresh();
      d8Toast("Student updated", form.fullName.trim());
      onDone();
    } catch (e) {
      d8Toast("Could not save", e instanceof Error ? e.message : "Try again", "risk");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div>
        <label className="d8-field-label" htmlFor="d8-se-name">Full name</label>
        <input id="d8-se-name" className="d8-field" value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} />
      </div>
      <div>
        <label className="d8-field-label" htmlFor="d8-se-email">Student email</label>
        <input id="d8-se-email" className="d8-field" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
      </div>
      <div>
        <label className="d8-field-label" htmlFor="d8-se-gphone">Guardian phone</label>
        <input id="d8-se-gphone" className="d8-field" value={form.guardianPhone} onChange={(e) => setForm((f) => ({ ...f, guardianPhone: e.target.value }))} />
      </div>
      <div>
        <label className="d8-field-label" htmlFor="d8-se-gname">Guardian name</label>
        <input id="d8-se-gname" className="d8-field" value={form.guardianName} onChange={(e) => setForm((f) => ({ ...f, guardianName: e.target.value }))} />
      </div>
      <div>
        <label className="d8-field-label" htmlFor="d8-se-phone">Student phone</label>
        <input id="d8-se-phone" className="d8-field" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
      </div>
      <div className="flex gap-2">
        <button type="button" className="d8-cta flex-1" data-soft="true" onClick={onDone}><X size={14} strokeWidth={2.6} /> Cancel</button>
        <button type="button" className={cn("d8-cta flex-1")} onClick={save} disabled={busy}>
          {busy ? <Loader2 size={14} className="d8-spin" /> : <Save size={14} strokeWidth={2.4} />} Save
        </button>
      </div>
    </div>
  );
}
