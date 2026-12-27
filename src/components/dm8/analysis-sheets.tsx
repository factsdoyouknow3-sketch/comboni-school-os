"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BarChart3, FileText, IdCard, Loader2, Save, ShieldAlert } from "lucide-react";
import { api } from "@/lib/store";
import { LedgerStrip, PortalSheet, SpecWell, Stamp, d8Toast, fmtPct } from "./kit";
import { Sparkline } from "./kit";
import { useD8, useD8Home, useD8Refresh } from "./ui";

/* ============================================================
   D8 ANALYSIS SHEETS — the tabbed detail (Graph | Info) for
   Result and Behavior rows, plus the Behavior Edit sheet with
   severity pills + written reason that recalculates the risk
   ranking. One tap per row — never two icon buttons.
   ============================================================ */

type Dossier = {
  student: { id: string; fullName: string; avatarColor: string | null; accessCode: string | null };
  enrollment: { sectionLabel: string; rollNumber: number };
  academics: {
    overall: number | null;
    subjects: { subjectId: string; subjectName: string; subjectCode: string; color: string; teacherName: string | null; avg: number | null; results: { pct: number }[] }[];
  };
  attendance: { present: number; absent: number; late: number; excused: number; total: number; rate: number | null };
  conduct: { score: number; band: string; active: number; records: { id: string; severity: string; severityLabel: string; reason: string; date: string }[] };
};

export function AnalysisSheetHost() {
  const d8 = useD8();
  const target = d8.analysisStudent;
  const open = !!target;
  const [tab, setTab] = useState<"graph" | "info">("graph");
  const home = useD8Home();

  const q = useQuery<Dossier>({
    queryKey: ["dm8-dossier-student", target?.studentId],
    queryFn: () => api<Dossier>(`/api/dm/students/${target?.studentId}`),
    enabled: open,
    retry: 1,
  });

  if (!open || !target) return null;
  const d = q.data;
  const rank = home.data ? home.data.ranking.findIndex((r) => r.studentId === target.studentId) + 1 : 0;
  const behavior = target.kind === "behavior";

  return (
    <>
      <PortalSheet
        open={open}
        onClose={() => d8.setAnalysisStudent(null)}
        eyebrow={behavior ? "Behavior detail" : "Result detail"}
        title={d?.student.fullName ?? "Opening…"}
        sub={d ? `${d.enrollment.sectionLabel} · Roll ${String(d.enrollment.rollNumber).padStart(2, "0")}` : undefined}
        wide
        leading={<span className="d8-cab" data-tone={behavior ? "risk" : "copper"}>{behavior ? <ShieldAlert size={17} strokeWidth={2.3} /> : <BarChart3 size={17} strokeWidth={2.3} />}</span>}
      >
        <div className="d8-tabs" role="tablist" aria-label="Detail tabs">
          <button type="button" role="tab" aria-selected={tab === "graph"} className="d8-tab" data-on={tab === "graph" || undefined} onClick={() => setTab("graph")}>
            <BarChart3 size={13} strokeWidth={2.4} /> Graph
          </button>
          <button type="button" role="tab" aria-selected={tab === "info"} className="d8-tab" data-on={tab === "info" || undefined} onClick={() => setTab("info")}>
            <FileText size={13} strokeWidth={2.4} /> Info
          </button>
        </div>

        {!d ? (
          <div className="d8-zero"><Loader2 size={18} className="d8-spin" /><p>Loading detail…</p></div>
        ) : tab === "graph" ? (
          <>
            {/* subject-by-subject gauges */}
            {d.academics.subjects.filter((s) => s.avg != null).length === 0 ? (
              <div className="d8-zero"><p>No published marks yet — the graph fills as teachers submit.</p></div>
            ) : (
              <div className="flex flex-col gap-2.5 overflow-x-hidden">
                {d.academics.subjects.filter((s) => s.avg != null).map((s) => (
                  <span key={s.subjectId} className="flex flex-col gap-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="d8-title truncate" style={{ fontSize: 13 }}>{s.subjectName}</span>
                      <span className="d8-data text-[13px] font-extrabold" style={{ color: "var(--d8-amber)" }}>{fmtPct(s.avg)}</span>
                    </span>
                    <span className="d8-capbar block">
                      <i style={{ width: `${Math.min(100, s.avg ?? 0)}%` }} />
                    </span>
                  </span>
                ))}
                {/* compact sparkline footer of subject averages */}
                <div className="d8-well" style={{ padding: "10px 12px", display: "block" }}>
                  <p className="d8-eyebrow mb-1.5" style={{ fontSize: 8.5 }}>Subject trend</p>
                  <Sparkline points={d.academics.subjects.filter((s) => s.avg != null).map((s) => s.avg as number)} label="Subject averages trend" />
                </div>
              </div>
            )}
            {/* behavior gauge for the behavior kind */}
            {behavior && (
              <LedgerStrip
                cells={[
                  { k: "Conduct", v: d.conduct.score },
                  { k: "Band", v: d.conduct.band },
                  { k: "Ticks", v: d.conduct.active },
                ]}
              />
            )}
          </>
        ) : (
          <>
            <LedgerStrip
              cells={[
                { k: "Rank", v: rank > 0 ? `#${rank}` : "—" },
                { k: "Average", v: fmtPct(d.academics.overall) },
                { k: "Attendance", v: d.attendance.rate != null ? fmtPct(d.attendance.rate) : "—" },
              ]}
            />
            <div className="flex flex-wrap gap-1.5">
              <SpecWell>{d.attendance.total} school days</SpecWell>
              <SpecWell>{d.attendance.late} lates</SpecWell>
              <SpecWell>{d.attendance.absent} absences</SpecWell>
              <SpecWell>{d.conduct.active} conduct ticks</SpecWell>
              <Stamp tone={(d.academics.overall ?? 0) >= 50 ? "pass" : "risk"}>
                {(d.academics.overall ?? 0) >= 50 ? "Pass" : "Below 50"}
              </Stamp>
            </div>
            {d.conduct.records.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <p className="d8-eyebrow">Recent conduct notes</p>
                {d.conduct.records.slice(0, 4).map((r) => (
                  <div key={r.id} className="d8-well" style={{ padding: "8px 12px", whiteSpace: "normal" }}>
                    <Stamp tone={r.severity === "MINOR" ? "amber" : r.severity === "MODERATE" ? "warn" : "risk"}>{r.severityLabel}</Stamp>
                    <span className="d8-micro truncate" style={{ fontSize: 11 }}>{r.reason}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-col gap-2">
              <button type="button" className="d8-cta" data-soft="true" onClick={() => { d8.setAnalysisStudent(null); d8.openStudent(d.student.id); }}>
                <IdCard size={14} strokeWidth={2.4} /> Open Full Dossier
              </button>
              {behavior && (
                <button type="button" className="d8-cta" onClick={() => d8.setBehaviorStudent(d.student.id)}>
                  <ShieldAlert size={14} strokeWidth={2.4} /> Edit Behavior
                </button>
              )}
            </div>
          </>
        )}
      </PortalSheet>

      {d8.behaviorStudent && <BehaviorEditSheet />}
    </>
  );
}

/* ---------------- behavior edit sheet ---------------- */
function BehaviorEditSheet() {
  const d8 = useD8();
  const qc = useQueryClient();
  const refresh = useD8Refresh();
  const [severity, setSeverity] = useState<"low" | "medium" | "high">("medium");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const q = useQuery<Dossier>({
    queryKey: ["dm8-dossier-student", d8.behaviorStudent],
    queryFn: () => api<Dossier>(`/api/dm/students/${d8.behaviorStudent}`),
    enabled: !!d8.behaviorStudent,
    retry: 1,
  });

  const save = async () => {
    if (!d8.behaviorStudent) return;
    if (note.trim().length < 3) {
      d8Toast("Write a reason", "3–240 characters, for the student's record", "warn");
      return;
    }
    setBusy(true);
    try {
      const map = { low: "MINOR", medium: "MODERATE", high: "MAJOR" } as const;
      await api("/api/admin/conduct", {
        method: "POST",
        body: JSON.stringify({
          studentId: d8.behaviorStudent,
          date: new Date().toISOString().slice(0, 10),
          severity: map[severity],
          reason: note.trim(),
        }),
      });
      setNote("");
      await qc.invalidateQueries({ queryKey: ["dm8-dossier-student", d8.behaviorStudent] });
      refresh();
      d8Toast("Behavior updated", "Risk ranking recalculated");
      d8.setBehaviorStudent(null);
    } catch (e) {
      d8Toast("Could not save", e instanceof Error ? e.message : "Try again", "risk");
    } finally {
      setBusy(false);
    }
  };

  const d = q.data;
  return (
    <PortalSheet
      open={!!d8.behaviorStudent}
      onClose={() => d8.setBehaviorStudent(null)}
      eyebrow="Behavior edit"
      title={d?.student.fullName ?? "Opening…"}
      sub={d ? `${d.enrollment.sectionLabel} · conduct ${d.conduct.score}` : undefined}
      dock
      leading={<span className="d8-cab" data-tone="risk"><ShieldAlert size={17} strokeWidth={2.3} /></span>}
      footer={
        <>
          <button type="button" className="d8-cta" data-soft="true" onClick={() => d8.setBehaviorStudent(null)}>Cancel</button>
          <button type="button" className="d8-cta flex-1" onClick={save} disabled={busy}>
            {busy ? <Loader2 size={14} className="d8-spin" /> : <Save size={14} strokeWidth={2.4} />} Save
          </button>
        </>
      }
    >
      {d && (
        <>
          <LedgerStrip
            cells={[
              { k: "Lates", v: d.attendance.late },
              { k: "Absences", v: d.attendance.absent },
              { k: "Conduct", v: d.conduct.score },
            ]}
          />
          <div className="flex gap-1.5" role="group" aria-label="Severity">
            {(["low", "medium", "high"] as const).map((s) => (
              <button key={s} type="button" className="d8-pill flex-1" data-on={severity === s || undefined} onClick={() => setSeverity(s)} style={{ textTransform: "capitalize" }}>
                {s} risk
              </button>
            ))}
          </div>
          <div>
            <label className="d8-field-label" htmlFor="d8-behavior-note">Reason</label>
            <textarea
              id="d8-behavior-note"
              className="d8-field"
              rows={3}
              maxLength={240}
              placeholder="What happened (3–240 characters)…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          {d.conduct.records.length > 0 && (
            <div className="flex flex-col gap-1">
              <p className="d8-eyebrow">Existing notes</p>
              {d.conduct.records.slice(0, 3).map((r) => (
                <span key={r.id} className="d8-micro truncate" style={{ fontSize: 11 }}>
                  <Stamp tone={r.severity === "MINOR" ? "amber" : r.severity === "MODERATE" ? "warn" : "risk"}>{r.severityLabel}</Stamp>{" "}
                  {r.reason}
                </span>
              ))}
            </div>
          )}
        </>
      )}
    </PortalSheet>
  );
}
