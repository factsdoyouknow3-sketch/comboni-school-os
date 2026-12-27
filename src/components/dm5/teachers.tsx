"use client";
import { useMemo, useState, type CSSProperties } from "react";
import {
  BookMarked, GraduationCap, UserPlus, ChevronLeft, Users,
} from "lucide-react";
import { api } from "@/lib/store";
import { useQueryClient } from "@tanstack/react-query";
import { BigTile, ClayPanel, Empty, Field, Popup, SearchField, Shimmer, Zone, useD5, useD5Post, Avatar, titledName } from "./kit";
import { Dm5TeacherProfile } from "./teacher-profile";
import { cn } from "@/lib/utils";

/* ============================================================
   TEACHERS — subjects first, then the faculty of that subject.
   Adding a subject or a teacher is real and instant; teacher
   placement follows the main subject and the year's
   assignments everywhere they appear.
   ============================================================ */

type TeachersPayload = {
  yearId: string;
  subjects: { id: string; code: string; name: string; color: string; icon: string; teachers: number; classes: number }[];
  teachers: {
    id: string; fullName: string; title: string; subjectTaught: string; email: string | null;
    phone: string | null; avatarColor: string | null; homeroom: string | null;
    subjects: { id: string; name: string; code: string; color: string }[]; classes: number;
  }[];
};

const SUBJECT_ZONES = ["lav", "teal", "peach", "mint", "coral", "turq", "gold", "rose"] as const;

export function Dm5Teachers() {
  const qc = useQueryClient();
  const [step, setStep] = useState<"subjects" | "list">("subjects");
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [pop, setPop] = useState<null | "subject" | "teacher">(null);
  const [profileId, setProfileId] = useState<string | null>(null);

  const { data, isLoading } = useD5<TeachersPayload>("/api/dm/teachers");

  const subject = data?.subjects.find((s) => s.id === subjectId) ?? null;
  const rows = useMemo(() => {
    let r = data?.teachers ?? [];
    if (subject) {
      r = r.filter((t) => t.subjects.some((s) => s.id === subject.id) || t.subjectTaught === subject.name);
    }
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      r = r.filter((t) => t.fullName.toLowerCase().includes(needle) || t.subjectTaught.toLowerCase().includes(needle));
    }
    return r;
  }, [data, subject, q]);

  const refresh = () => qc.invalidateQueries({ queryKey: ["d5", "/api/dm/teachers"] });

  return (
    <div className="mx-auto flex h-full w-full max-w-4xl flex-col gap-4 p-3.5 sm:p-5">
      {/* breadcrumb */}
      <nav className="d5-enter flex items-center gap-1.5" aria-label="Teachers path">
        <button
          type="button"
          className={cn("d5-chip d5-chip-plain cursor-pointer", step === "subjects" && "d5-ring")}
          onClick={() => setStep("subjects")}
        >
          <GraduationCap size={11} strokeWidth={2.4} /> Teachers
        </button>
        {step === "list" && subject && (
          <>
            <ChevronLeft size={13} strokeWidth={2.4} style={{ color: "var(--ink-3)", transform: "rotate(180deg)" }} aria-hidden />
            <span className="d5-chip d5-ring">{subject.name}</span>
          </>
        )}
      </nav>

      {/* ============ STEP 1 — subjects ============ */}
      {step === "subjects" && (
        <div className="d5-stag mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-3">
          {isLoading && [1, 2, 3, 4].map((i) => <Shimmer key={i} h={78} />)}
          {(data?.subjects ?? []).map((s, i) => (
            <button
              key={s.id}
              type="button"
              className="d5-tile"
              style={{ "--a": s.color, "--a2": s.color, "--a-deep": s.color, "--a-ink": s.color } as CSSProperties}
              onClick={() => { setSubjectId(s.id); setStep("list"); }}
            >
              <span className="d5-gem d5-data" style={{ width: 52, height: 52, fontSize: "1.05rem" }}>
                {s.code.slice(0, 3)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="d5-display block truncate text-[1.25rem]" style={{ color: "var(--ink)" }}>{s.name}</span>
                <span className="block truncate text-[0.8rem] font-medium" style={{ color: "var(--ink-2)" }}>
                  {s.teachers} {s.teachers === 1 ? "teacher" : "teachers"} · {s.classes} {s.classes === 1 ? "class" : "classes"}
                </span>
              </span>
            </button>
          ))}
          <button
            type="button"
            className="d5-tile border-dashed"
            style={{ background: "transparent", boxShadow: "none", borderStyle: "dashed", borderColor: "var(--edge-strong)" }}
            onClick={() => setPop("subject")}
          >
            <span className="d5-gem" style={{ width: 46, height: 46, background: "var(--well)", color: "var(--ink-2)", boxShadow: "inset 0 2px 5px -1px var(--well-edge)" }}>
              <BookMarked size={20} strokeWidth={2.2} />
            </span>
            <span className="d5-display text-[1.1rem]" style={{ color: "var(--ink-2)" }}>Add Subject</span>
          </button>
        </div>
      )}

      {/* ============ STEP 2 — the faculty of a subject ============ */}
      {step === "list" && subject && (
        <ClayPanel className="d5-enter flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <button type="button" className="d5-key h-10 w-10 shrink-0" onClick={() => setStep("subjects")} aria-label="Back to subjects">
              <ChevronLeft size={17} strokeWidth={2.4} />
            </button>
            <SearchField value={q} onChange={setQ} placeholder="Search teachers…" className="min-w-[170px] flex-1" />
            <span className="d5-chip d5-chip-plain">{rows.length}</span>
          </div>
          <div className="d5-scroll max-h-[calc(100dvh-300px)] min-h-[120px] space-y-1 pr-1">
            {rows.length === 0 && <Empty icon={Users} text={q ? "No matches" : "No teachers assigned yet"} />}
            {rows.map((t) => (
              <button key={t.id} type="button" className="d5-row group py-2" onClick={() => setProfileId(t.id)}>
                <Avatar name={t.fullName} color={t.avatarColor} size={38} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.95rem] font-bold" style={{ color: "var(--ink)" }}>{titledName(t.title, t.fullName)}</span>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[0.72rem] font-semibold" style={{ color: "var(--a)" }}>{t.subjectTaught}</span>
                    {t.homeroom && <span className="d5-chip d5-chip-plain">Homeroom {t.homeroom}</span>}
                  </span>
                </span>
                <span className="d5-chip d5-chip-plain hidden shrink-0 sm:inline-flex">{t.classes} classes</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="d5-tile justify-center border-dashed py-3"
            style={{ background: "transparent", boxShadow: "none" }}
            onClick={() => setPop("teacher")}
          >
            <span className="d5-gem" style={{ width: 34, height: 34, background: "var(--well)", color: "var(--ink-2)", boxShadow: "inset 0 2px 5px -1px var(--well-edge)" }}>
              <UserPlus size={16} strokeWidth={2.3} />
            </span>
            <span className="d5-display text-[1rem]" style={{ color: "var(--ink-2)" }}>Add Teacher</span>
          </button>
        </ClayPanel>
      )}

      {/* popups */}
      <AddSubjectPop open={pop === "subject"} onClose={() => setPop(null)} onCreated={(id) => { setPop(null); refresh(); setSubjectId(id); setStep("list"); }} />
      <AddTeacherPop open={pop === "teacher"} subjectName={subject?.name} onClose={() => setPop(null)} onCreated={(id) => { setPop(null); refresh(); setProfileId(id); }} />

      {profileId && (
        <Dm5TeacherProfile teacherId={profileId} onClose={() => setProfileId(null)} onChanged={refresh} />
      )}
    </div>
  );
}

/* ---------------- add subject ---------------- */
function AddSubjectPop({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { loading, error, run } = useD5Post<{ subject: { id: string } }>();
  const [name, setName] = useState("");
  const COLORS = ["#9a72e8", "#279f9b", "#f08a4b", "#2fb393", "#f4693b", "#2fa7c4", "#dfa032", "var(--danger)"];
  const [color, setColor] = useState(COLORS[0]);
  return (
    <Popup open={open} onClose={onClose} gem={BookMarked} zone="lav" title="Add Subject" width={420}>
      <div className="space-y-4">
        <Field label="Subject name">
          <input className="d5-input" placeholder="e.g. Chemistry" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <div>
          <p className="d5-label mb-1.5">Color</p>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Choose color ${c}`}
                onClick={() => setColor(c)}
                className="rounded-full transition"
                style={{
                  width: 34, height: 34, background: `radial-gradient(120% 120% at 30% 25%, color-mix(in srgb, ${c} 55%, white), ${c} 55%, ${c})`,
                  boxShadow: color === c ? `0 0 0 3px color-mix(in srgb, ${c} 45%, transparent)` : "inset 0 -3px 5px -2px rgba(0,0,0,.3)",
                }}
              />
            ))}
          </div>
        </div>
        {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="d5-key px-5 py-2.5 text-[0.88rem] font-bold" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="d5-key d5-key-acc px-5 py-2.5 text-[0.88rem] font-bold"
            disabled={loading || name.trim().length < 3}
            onClick={() =>
              run(() => api<{ subject: { id: string } }>("/api/admin/subjects", { method: "POST", body: JSON.stringify({ name, color }) }))
                ?.then((r) => { if (r) { onCreated(r.subject.id); setName(""); } })
            }
          >
            {loading ? "Adding…" : "Add"}
          </button>
        </div>
      </div>
    </Popup>
  );
}

/* ---------------- add teacher ---------------- */
function AddTeacherPop({ open, subjectName, onClose, onCreated }: { open: boolean; subjectName?: string; onClose: () => void; onCreated: (id: string) => void }) {
  const { loading, error, run } = useD5Post<{ id: string }>();
  const [fullName, setFullName] = useState("");
  const [title, setTitle] = useState("Mr.");
  const [subjectTaught, setSubjectTaught] = useState(subjectName ?? "");
  return (
    <Popup open={open} onClose={onClose} gem={UserPlus} zone="lav" title="Add Teacher" width={440}>
      <div className="space-y-4">
        <div className="grid grid-cols-[92px_minmax(0,1fr)] gap-3">
          <Field label="Title">
            <select className="d5-input" value={title} onChange={(e) => setTitle(e.target.value)}>
              <option>Mr.</option><option>Sr.</option><option>Ms.</option>
            </select>
          </Field>
          <Field label="Full name">
            <input className="d5-input" placeholder="e.g. Yonas Girma" value={fullName} onChange={(e) => setFullName(e.target.value)} autoFocus />
          </Field>
        </div>
        <Field label="Main subject">
          <input className="d5-input" placeholder="e.g. English" value={subjectTaught} onChange={(e) => setSubjectTaught(e.target.value)} />
        </Field>
        {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="d5-key px-5 py-2.5 text-[0.88rem] font-bold" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="d5-key d5-key-acc px-5 py-2.5 text-[0.88rem] font-bold"
            disabled={loading || fullName.trim().length < 3 || subjectTaught.trim().length < 2}
            onClick={() =>
              run(() => api<{ id: string }>("/api/dm5/staff", { method: "POST", body: JSON.stringify({ fullName: fullName.trim(), title, subjectTaught: subjectTaught.trim() }) }))
                ?.then((r) => { if (r) { onCreated(r.id); setFullName(""); } })
            }
          >
            {loading ? "Adding…" : "Add"}
          </button>
        </div>
        <p className="text-center text-[0.7rem] font-medium" style={{ color: "var(--ink-3)" }}>
          A sign-in account with a code is issued automatically
        </p>
      </div>
    </Popup>
  );
}

