"use client";
import { useMemo, useState } from "react";
import {
  GraduationCap, UserPlus, ChevronRight, Users, BookMarked,
  Sigma, Atom, Dna, FlaskConical, Globe, ScrollText, Scale, Cpu,
  Languages, Trophy, Palette, TrendingUp, Briefcase, Church, type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/store";
import { useQueryClient } from "@tanstack/react-query";
import { Avatar, Card, Chip, Empty, Field, Popup, SearchField, Shimmer, Zone, useD6, useD6Post, titledName, type Zone as Z } from "./kit";
import { Dm6TeacherProfile } from "./teacher-profile";
import { cn } from "@/lib/utils";

/* ============================================================
   TEACHERS — subjects first, then the faculty of that subject.
   Bold candy-clay subject ribbons with oversized translucent
   watermarks. Adding a subject or teacher is real and instant;
   teacher placement follows the main subject everywhere.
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

/** the creative subject identities: jewel gradient + watermark glyph */
const SUBJECT_IDENTITIES: Record<string, { zone: Z; watermark: LucideIcon }> = {
  amharic: { zone: "gold", watermark: Languages },
  english: { zone: "teal", watermark: BookMarked },
  maths: { zone: "plum", watermark: Sigma },
  mathematics: { zone: "plum", watermark: Sigma },
  physics: { zone: "tangerine", watermark: Atom },
  biology: { zone: "emerald", watermark: Dna },
  chemistry: { zone: "coral", watermark: FlaskConical },
  geography: { zone: "teal", watermark: Globe },
  history: { zone: "tangerine", watermark: ScrollText },
  civics: { zone: "gold", watermark: Scale },
  "civic education": { zone: "gold", watermark: Scale },
  economics: { zone: "lime", watermark: TrendingUp },
  business: { zone: "gold", watermark: Briefcase },
  ict: { zone: "plum", watermark: Cpu },
  "information technology": { zone: "plum", watermark: Cpu },
  "physical education": { zone: "lime", watermark: Trophy },
  "religious education": { zone: "rose", watermark: Church },
  art: { zone: "rose", watermark: Palette },
};
const SUBJECT_CYCLE: Z[] = ["emerald", "gold", "plum", "teal", "coral", "lime", "tangerine", "rose"];
const WATERMARK_CYCLE: LucideIcon[] = [BookMarked, Sigma, Globe, ScrollText, Atom, Dna, Briefcase, TrendingUp];

function subjectIdentity(name: string, index: number): { zone: Z; watermark: LucideIcon } {
  const key = name.trim().toLowerCase();
  return SUBJECT_IDENTITIES[key] ?? { zone: SUBJECT_CYCLE[index % SUBJECT_CYCLE.length], watermark: WATERMARK_CYCLE[index % WATERMARK_CYCLE.length] };
}

/** concise display labels — no ellipsis truncation ever */
const SUBJECT_SHORT: Record<string, string> = {
  "civics & ethical education": "Civics",
  "civic & ethical education": "Civics",
  "civic education": "Civics",
  "physical education": "P.E.",
  "religious education": "RE",
  "information technology": "ICT",
  "information communication technology": "ICT",
  "english language": "English",
  "amharic language": "Amharic",
  "mathematics": "Maths",
  "business": "Business",
};
function subjectShort(name: string): string {
  const key = name.trim().toLowerCase();
  return SUBJECT_SHORT[key] ?? name.trim();
}

export function D6Teachers() {
  const qc = useQueryClient();
  const [step, setStep] = useState<"subjects" | "list">("subjects");
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [pop, setPop] = useState<null | "subject" | "teacher">(null);
  const [profileId, setProfileId] = useState<string | null>(null);

  const { data, isLoading } = useD6<TeachersPayload>("/api/dm/teachers");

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

  const refresh = () => qc.invalidateQueries({ queryKey: ["d6", "/api/dm/teachers"] });

  return (
    <div className="mx-auto flex h-full w-full max-w-4xl flex-col gap-3.5 p-3.5 sm:p-5">
      {/* breadcrumb */}
      <nav className="d6-enter flex items-center gap-1.5" aria-label="Teachers path">
        <button
          type="button"
          className={cn("d6-chip d6-chip-plain cursor-pointer", step === "subjects" && "d6-ring")}
          onClick={() => setStep("subjects")}
        >
          <GraduationCap size={11} strokeWidth={2.4} /> Teachers
        </button>
        {step === "list" && subject && (
          <>
            <ChevronRight size={13} strokeWidth={2.4} style={{ color: "var(--ink-3)" }} aria-hidden />
            <span className="d6-chip d6-ring">{subject.name}</span>
          </>
        )}
      </nav>

      {/* ============ STEP 1 — the subject candy-clay ribbons ============ */}
      {step === "subjects" && (
        <div className="d6-stag mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-2.5">
          {isLoading && [1, 2, 3, 4].map((i) => <Shimmer key={i} h={70} />)}
          {(data?.subjects ?? []).map((s, i) => {
            const identity = subjectIdentity(s.name, i);
            const flip = i % 2 === 1;
            const tall = i % 3 === 0;
            /* a rotating family of asymmetric corner geometries —
               no two adjacent ribbons share a silhouette */
            const RADII = [
              "34px 14px 34px 24px",
              "14px 34px 24px 34px",
              "26px 26px 10px 30px",
              "30px 12px 30px 18px",
            ];
            return (
              <Zone key={s.id} z={identity.zone}>
                <button
                  type="button"
                  className={cn("d6-hero flex items-center gap-3.5 p-4 sm:p-5", tall ? "min-h-[92px]" : "min-h-[62px]")}
                  style={{ borderRadius: RADII[i % RADII.length] }}
                  onClick={() => { setSubjectId(s.id); setStep("list"); }}
                >
                  <span className="d6-sweep" aria-hidden />
                  <span className="d6-ribbon" style={{ width: 84, height: 84, top: -28, right: flip ? -24 : undefined, left: flip ? -24 : undefined, transform: `rotate(${flip ? -24 : 24}deg)` }} aria-hidden />
                  <identity.watermark className="d6-watermark" size={100} strokeWidth={1.1} aria-hidden />
                  <span className="d6-medal d6-medal-jewel" style={{ width: tall ? 54 : 44, height: tall ? 54 : 44, borderRadius: tall ? "38%" : "44%" }}><identity.watermark size={tall ? 24 : 20} strokeWidth={2.1} /></span>
                  <span className="d6-display relative z-[2] flex-1 truncate text-[1.2rem]">{subjectShort(s.name)}</span>
                  <span className="d6-chip relative z-[2] shrink-0 d6-data">{s.teachers}</span>
                  <ChevronRight size={19} strokeWidth={2.4} className="relative z-[2] shrink-0 opacity-70" />
                </button>
              </Zone>
            );
          })}
          <Zone z="gold" className="rounded-[22px]">
            <button
              type="button"
              className="d6-stone-add flex w-full items-center justify-center gap-3 rounded-[22px] py-4"
              onClick={() => setPop("subject")}
            >
              <span className="d6-stone-plus" style={{ width: 38, height: 38 }}><BookMarked size={17} strokeWidth={2.2} /></span>
              <span className="d6-display text-[1.05rem]" style={{ color: "var(--ink-2)" }}>Add Subject</span>
            </button>
          </Zone>
        </div>
      )}

      {/* ============ STEP 2 — the faculty of a subject ============ */}
      {step === "list" && subject && (
        <Zone z={subjectIdentity(subject.name, 0).zone} className="flex min-h-0 flex-1 flex-col">
          <Card className="d6-enter flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3 sm:p-4" radius="leaf">
            <div className="flex flex-wrap items-center gap-2.5">
              <SearchField value={q} onChange={setQ} placeholder="Search teachers…" className="min-w-[170px] flex-1" />
              <Chip plain>{rows.length}</Chip>
            </div>
            <div className="relative min-h-0 flex-1">
              <div className="d6-scroll h-full space-y-1 pr-1">
                {rows.length === 0 && <Empty icon={Users} text={q ? "No matches" : "No teachers assigned yet"} />}
                {rows.map((t) => (
                  <button key={t.id} type="button" className="d6-row py-2" onClick={() => setProfileId(t.id)}>
                    <Avatar name={t.fullName} color={t.avatarColor} size={38} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.94rem] font-bold">{titledName(t.title, t.fullName)}</span>
                      <span className="flex flex-wrap items-center gap-1.5">
                        {t.subjectTaught.trim().toLowerCase() === subject.name.trim().toLowerCase() ? (
                          <span className="d6-chip d6-chip-plain d6-data">{t.classes} classes</span>
                        ) : (
                          <span className="text-[0.72rem] font-bold" style={{ color: "var(--a)" }}>{subjectShort(t.subjectTaught)}</span>
                        )}
                        {t.homeroom && <span className="d6-chip d6-chip-plain">{t.homeroom}</span>}
                      </span>
                    </span>
                    <span className="d6-chip d6-chip-plain d6-data hidden shrink-0 sm:inline-flex">{t.classes}</span>
                  </button>
                ))}
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8" style={{ background: "linear-gradient(180deg, transparent, var(--card))" }} aria-hidden />
            </div>
            <button type="button" className="d6-well flex items-center justify-center gap-2 rounded-full py-3 text-[0.9rem] font-bold transition-transform active:scale-[0.98]"
              style={{ boxShadow: "inset 0 2px 4px -1px var(--well-edge), inset 0 0 0 1.5px color-mix(in srgb, var(--a) 28%, transparent)", color: "var(--a-ink)" }}
              onClick={() => setPop("teacher")}>
              <span className="d6-stone-plus" style={{ width: 30, height: 30 }}><UserPlus size={15} strokeWidth={2.4} /></span>
              Add Teacher
            </button>
          </Card>
        </Zone>
      )}

      {/* popups */}
      <AddSubjectPop open={pop === "subject"} onClose={() => setPop(null)} onCreated={(id) => { setPop(null); refresh(); setSubjectId(id); setStep("list"); }} />
      <AddTeacherPop open={pop === "teacher"} subjectName={subject?.name} onClose={() => setPop(null)} onCreated={(id) => { setPop(null); refresh(); setProfileId(id); }} />

      {profileId && (
        <Dm6TeacherProfile teacherId={profileId} onClose={() => setProfileId(null)} onChanged={refresh} />
      )}
    </div>
  );
}

/* ---------------- add subject ---------------- */
function AddSubjectPop({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { loading, error, run } = useD6Post<{ subject: { id: string } }>();
  const [name, setName] = useState("");
  const COLORS = ["#0d9488", "#d97706", "#7c3aed", "#ea580c", "#10b981", "#e11d48", "#65a30d", "#14b8a6"];
  const [color, setColor] = useState(COLORS[0]);
  return (
    <Popup open={open} onClose={onClose} medallion={BookMarked} zone="gold" title="Add Subject" width={420}>
      <div className="space-y-4">
        <Field label="Subject name">
          <input className="d6-input" placeholder="e.g. Chemistry" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
        <div>
          <p className="d6-label mb-1.5">Color</p>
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
          <button type="button" className="d6-key px-5 py-2.5 text-[0.86rem]" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="d6-key d6-key-acc px-5 py-2.5 text-[0.86rem]"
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
  const { loading, error, run } = useD6Post<{ id: string }>();
  const [fullName, setFullName] = useState("");
  const [title, setTitle] = useState("Mr.");
  const [subjectTaught, setSubjectTaught] = useState(subjectName ?? "");
  return (
    <Popup open={open} onClose={onClose} medallion={UserPlus} zone="gold" title="Add Teacher" width={440}>
      <div className="space-y-4">
        <div className="grid grid-cols-[92px_minmax(0,1fr)] gap-3">
          <Field label="Title">
            <select className="d6-input" value={title} onChange={(e) => setTitle(e.target.value)}>
              <option>Mr.</option><option>Sr.</option><option>Ms.</option>
            </select>
          </Field>
          <Field label="Full name">
            <input className="d6-input" placeholder="e.g. Yonas Girma" value={fullName} onChange={(e) => setFullName(e.target.value)} autoFocus />
          </Field>
        </div>
        <Field label="Main subject">
          <input className="d6-input" placeholder="e.g. English" value={subjectTaught} onChange={(e) => setSubjectTaught(e.target.value)} />
        </Field>
        {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="d6-key px-5 py-2.5 text-[0.86rem]" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="d6-key d6-key-acc px-5 py-2.5 text-[0.86rem]"
            disabled={loading || fullName.trim().length < 3 || subjectTaught.trim().length < 2}
            onClick={() =>
              run(() => api<{ id: string }>("/api/dm5/staff", { method: "POST", body: JSON.stringify({ fullName: fullName.trim(), title, subjectTaught: subjectTaught.trim() }) }))
                ?.then((r) => { if (r) { onCreated(r.id); setFullName(""); } })
            }
          >
            {loading ? "Adding…" : "Add"}
          </button>
        </div>
      </div>
    </Popup>
  );
}
