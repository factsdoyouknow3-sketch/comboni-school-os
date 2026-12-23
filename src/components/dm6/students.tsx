"use client";
import { useMemo, useState } from "react";
import {
  Plus, Users, GraduationCap, DoorOpen, UserPlus, ChevronRight,
  CalendarPlus, Sparkles, SearchX,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useQueryClient } from "@tanstack/react-query";
import {
  Card, Chip, Empty, Field, Key, Medal, Popup, SearchField, Shimmer, Zone,
  ethiopianYearOf, useD6, useD6Post, personName, compactName, type Zone as Z,
} from "./kit";
import { Dm6StudentProfile } from "./student-profile";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

/* ============================================================
   STUDENTS — a calm step-by-step walk:
   year (Ethiopian zigzag) → grade (jewel ribbons) → section
   (neumorphic capsules) → roster (roll-locked). Every addition
   is real: years, grades, sections, students — all persist
   through the audited backend.
   ============================================================ */

type YearsPayload = {
  yearId: string;
  years: { id: string; name: string; isCurrent: boolean; startDate: string; endDate: string }[];
  grades: {
    id: string; level: number; name: string; stream: string; students: number;
    sections: { id: string; name: string; label: string; room: string | null; classTeacher: string | null; students: number }[];
  }[];
  students: {
    id: string; fullName: string; sex: string; status: string; avatarColor: string | null;
    sectionId: string; sectionLabel: string; gradeLevel: number; rollNumber: number; guardianPhone: string | null; guardianName: string | null;
  }[];
};

/** jewel identity per grade level: 9 jade · 10 teal-gold · 11 plum-rose · 12 saffron-coral */
const GRADE_ZONE: Record<number, Z> = { 9: "emerald", 10: "teal", 11: "plum", 12: "coral" };
const GRADE_CYCLE: Z[] = ["gold", "lime", "tangerine", "rose", "teal"];
function gradeZone(level: number): Z {
  return GRADE_ZONE[level] ?? GRADE_CYCLE[level % GRADE_CYCLE.length];
}
const SECTION_ZONE: Z[] = ["emerald", "gold", "plum", "teal", "lime", "coral"];

export function D6Students() {
  const nav = useNav();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [step, setStep] = useState<"year" | "grade" | "section" | "list">("year");
  const [yearId, setYearId] = useState<string | null>(null);
  const [gradeId, setGradeId] = useState<string | null>(null);
  const [sectionId, setSectionId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [pop, setPop] = useState<null | "year" | "grade" | "section" | "student">(null);
  const [profileId, setProfileId] = useState<string | null>(nav.params.studentId ? String(nav.params.studentId) : null);

  const { data, isLoading } = useD6<YearsPayload>(`/api/dm/students${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`);

  const yearsAsc = useMemo(() => [...(data?.years ?? [])].sort((a, b) => a.startDate.localeCompare(b.startDate)), [data]);
  const selectedYear = yearId ?? data?.years.find((y) => y.isCurrent)?.id ?? data?.yearId ?? null;
  const selectedGrade = data?.grades.find((g) => g.id === gradeId) ?? null;
  const selectedSection = selectedGrade?.sections.find((s) => s.id === sectionId) ?? null;

  /* roster of the chosen section — strictly roll-ordered (locked) */
  const roster = useMemo(() => {
    let rows = data?.students ?? [];
    if (sectionId) rows = rows.filter((s) => s.sectionId === sectionId);
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      rows = rows.filter((s) => s.fullName.toLowerCase().includes(needle) || String(s.rollNumber) === needle);
    }
    return [...rows].sort((a, b) => a.rollNumber - b.rollNumber);
  }, [data, sectionId, q]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["d6", `/api/dm/students${yearId ? `?yearId=${encodeURIComponent(yearId)}` : ""}`] });
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-5xl flex-col gap-3 p-3.5 sm:p-5">
      {/* ---------- breadcrumb ---------- */}
      <nav className="d6-enter flex flex-wrap items-center gap-1.5" aria-label="Students path">
        <Crumb label="Students" icon={Users} onClick={() => setStep("year")} active={step === "year"} last={step === "year"} />
        {step !== "year" && selectedYear && (
          <Crumb label={selectedYear} onClick={() => setStep("grade")} active={step === "grade"} ec={yearsAsc.find((y) => y.id === selectedYear)?.startDate} last={step === "grade"} />
        )}
        {step !== "year" && step !== "grade" && selectedGrade && (
          <Crumb label={`Grade ${selectedGrade.level}`} onClick={() => setStep("section")} active={step === "section"} last={step === "section"} />
        )}
        {step === "list" && selectedSection && (
          <Crumb label={selectedSection.label} active last />
        )}
      </nav>

      {/* ================= STEP 1 — the Ethiopian year zigzag ================= */}
      {step === "year" && (
        <Zone z="emerald" className="d6-enter flex min-h-0 flex-1 flex-col justify-center">
          <p className="d6-label mb-2 px-2 text-center">Choose Year</p>
          {isLoading ? (
            <div className="flex flex-col items-center gap-4 py-8"><Shimmer h={110} className="w-[210px] self-start" /><Shimmer h={110} className="w-[210px] self-end" /></div>
          ) : (
            <div className="d6-zig">
              {yearsAsc.map((y, idx) => (
                <div key={y.id} className="d6-zig-item">
                  {idx > 0 && <span className="d6-zig-slash" aria-hidden />}
                  <button
                    type="button"
                    className="d6-stone"
                    data-active={y.id === selectedYear}
                    data-far={y.id !== selectedYear}
                    onClick={() => { setYearId(y.id); setStep("grade"); }}
                    aria-label={`Academic year ${y.id}`}
                  >
                    <span className="d6-data text-[1.22rem] font-bold" style={{ color: y.id === selectedYear ? "var(--hero-ink)" : "var(--ink)" }}>{y.id}</span>
                    <span className="text-[0.72rem] font-bold" style={{ color: y.id === selectedYear ? "var(--hero-ink)" : "var(--ink-2)" }}>{ethiopianYearOf(y.startDate)} E.C.</span>
                    <span className="mt-1 flex items-center gap-1">
                      {y.isCurrent && <span className="d6-chip"><Sparkles size={9} strokeWidth={2.6} />Current</span>}
                    </span>
                  </button>
                </div>
              ))}
              <div className="d6-zig-item">
                <span className="d6-zig-slash" aria-hidden />
                <button type="button" className="d6-stone d6-stone-add" onClick={() => setPop("year")} aria-label="Add academic year">
                  <span className="d6-stone-plus"><Plus size={20} strokeWidth={2.5} /></span>
                  <span className="d6-display mt-1.5 text-[0.9rem]" style={{ color: "var(--ink-2)" }}>Add Year</span>
                </button>
              </div>
            </div>
          )}
        </Zone>
      )}

      {/* ================= STEP 2 — grade jewel ribbons ================= */}
      {step === "grade" && (
        <div className="d6-stag mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-3">
          {(data?.grades ?? []).map((g, i) => (
            <GradeRibbon
              key={g.id}
              level={g.level}
              zone={gradeZone(g.level)}
              students={g.students}
              sections={g.sections.length}
              tall={i % 2 === 0}
              flip={i % 2 === 1}
              onClick={() => { setGradeId(g.id); setStep("section"); }}
            />
          ))}
          <AddTile icon={GraduationCap} label="Add Grade" onClick={() => setPop("grade")} />
          {isLoading && <Shimmer h={72} />}
        </div>
      )}

      {/* ================= STEP 3 — section capsules ================= */}
      {step === "section" && selectedGrade && (
        <Zone z={gradeZone(selectedGrade.level)} className="d6-stag mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-2.5">
          {selectedGrade.sections.map((s, i) => (
            <div key={s.id} className="d6-stag" style={{ paddingLeft: i % 2 === 1 ? 18 : 0, paddingRight: i % 2 === 1 ? 0 : 14 }}>
              <SectionCapsule
                letter={s.name}
                label={s.label}
                zone={SECTION_ZONE[i % SECTION_ZONE.length]}
                students={s.students}
                room={s.room}
                classTeacher={s.classTeacher}
                flip={i % 2 === 1}
                tall={i % 3 === 0}
                onClick={() => { setSectionId(s.id); setStep("list"); }}
              />
            </div>
          ))}
          <AddTile icon={DoorOpen} label="Add Section" onClick={() => setPop("section")} />
        </Zone>
      )}

      {/* ================= STEP 4 — the roll-locked roster ================= */}
      {step === "list" && selectedSection && (
        <Zone z={gradeZone(selectedGrade?.level ?? 9)} className="flex min-h-0 flex-1 flex-col">
          <Card className="d6-enter flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3 sm:p-4" radius="leaf">
            <div className="flex flex-wrap items-center gap-2.5">
              <SearchField value={q} onChange={setQ} placeholder="Search name or roll…" className="min-w-[170px] flex-1" />
              <Chip plain>{roster.length}</Chip>
            </div>

            <div className="relative min-h-0 flex-1">
              <div className="d6-scroll h-full space-y-1 pr-1">
                {isLoading && [1, 2, 3, 4].map((i) => <Shimmer key={i} h={42} />)}
                {!isLoading && roster.length === 0 && (
                  <Empty icon={Users} text={q ? "No matches" : "No students in this section yet"} />
                )}
                {roster.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="d6-row py-2"
                    onClick={() => setProfileId(s.id)}
                    title={`${personName(s.fullName)} — open profile`}
                  >
                    <span className="d6-data grid h-8 w-8 shrink-0 place-items-center rounded-full text-[0.78rem] font-extrabold"
                      style={{ background: "linear-gradient(150deg, color-mix(in srgb, var(--a) 26%, var(--card)), color-mix(in srgb, var(--a) 12%, var(--card)))", color: "var(--a-ink)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.45), inset 0 -2px 4px color-mix(in srgb, var(--a) 20%, transparent)" }}>
                      {s.rollNumber}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[0.94rem] font-bold">{compactName(s.fullName)}</span>
                  </button>
                ))}
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8" style={{ background: "linear-gradient(180deg, transparent, var(--card))" }} aria-hidden />
            </div>

            <button type="button" className="d6-well flex items-center justify-center gap-2 rounded-full py-3 text-[0.9rem] font-bold transition-transform active:scale-[0.98]"
              style={{ boxShadow: "inset 0 2px 4px -1px var(--well-edge), inset 0 0 0 1.5px color-mix(in srgb, var(--a) 28%, transparent)", color: "var(--a-ink)" }}
              onClick={() => setPop("student")}>
              <span className="d6-stone-plus" style={{ width: 30, height: 30 }}><UserPlus size={15} strokeWidth={2.4} /></span>
              Add Student
            </button>
          </Card>
        </Zone>
      )}

      {/* ---------- the popups ---------- */}
      <AddYearPop open={pop === "year"} onClose={() => setPop(null)} onCreated={(id) => { setPop(null); refresh(); setYearId(id); setStep("grade"); }} />
      <AddGradePop open={pop === "grade"} onClose={() => setPop(null)} onCreated={(id) => { setPop(null); refresh(); setGradeId(id); setStep("section"); }} />
      <AddSectionPop open={pop === "section"} grade={selectedGrade} onClose={() => setPop(null)} onCreated={(id) => { setPop(null); refresh(); setSectionId(id); setStep("list"); }} />
      <AddStudentPop open={pop === "student"} section={selectedSection} yearId={selectedYear} onClose={() => setPop(null)} onCreated={() => { setPop(null); refresh(); }} />

      {profileId && (
        <Dm6StudentProfile
          studentId={profileId}
          yearId={selectedYear ?? undefined}
          onClose={() => setProfileId(null)}
          onChanged={refresh}
        />
      )}
    </div>
  );
}

/* ---------------- breadcrumb crumb ---------------- */
function Crumb({ label, icon: Icon, onClick, active, ec, last }: { label: string; icon?: typeof Users; onClick?: () => void; active?: boolean; ec?: string; last?: boolean }) {
  return (
    <>
      {onClick && !active && (
        <button type="button" className="d6-chip d6-chip-plain cursor-pointer" onClick={onClick}>
          {Icon && <Icon size={11} strokeWidth={2.4} />}
          {label}
          {ec ? ` · ${ethiopianYearOf(ec)} E.C.` : ""}
        </button>
      )}
      {(active || !onClick) && (
        <span className={cn("d6-chip", active && "d6-ring")}>{label}</span>
      )}
      {!last && <ChevronRight size={13} strokeWidth={2.4} style={{ color: "var(--ink-3)" }} aria-hidden />}
    </>
  );
}

/* ---------------- grade ribbon: sculptural 3D jewel identity.
   Every ribbon gets its own silhouette: alternating heights,
   mirrored corners, flipped layout (medal left vs right) and
   different count-pill placement — no clones in the stack. ---------------- */
function GradeRibbon({ level, zone, students, sections, tall, flip, onClick }: { level: number; zone: Z; students: number; sections: number; tall?: boolean; flip?: boolean; onClick: () => void }) {
  return (
    <Zone z={zone}>
      <button
        type="button"
        className={cn(
          "d6-hero relative flex items-center gap-3.5 overflow-hidden p-4 sm:p-5",
          tall ? "min-h-[92px]" : "min-h-[66px]",
          flip ? "d6-r-mirror flex-row-reverse" : "d6-r-leaf",
        )}
        onClick={onClick}
      >
        <span className="d6-sweep" aria-hidden />
        <span className="d6-ribbon" style={{ width: 90, height: 90, top: -30, right: flip ? -24 : undefined, left: flip ? -24 : undefined, transform: `rotate(${flip ? -22 : 22}deg)` }} aria-hidden />
        <span className="d6-medal d6-data" style={{ width: tall ? 58 : 48, height: tall ? 58 : 48, fontSize: "1.28rem", borderRadius: tall ? "44%" : "34%" }}>{level}</span>
        <span className={cn("relative z-[2] min-w-0 flex-1", flip && "text-right")}>
          <span className="d6-display block text-[1.25rem]">Grade {level}</span>
          <span className="d6-data block text-[0.74rem] font-bold opacity-75">{students} · {sections}</span>
        </span>
        <ChevronRight size={20} strokeWidth={2.4} className={cn("relative z-[2] shrink-0 opacity-70", flip && "rotate-180")} />
      </button>
    </Zone>
  );
}

/* ---------------- section capsule: tactile glass-clay row with
   a thick left jewel letter block. Alternating silhouettes:
   squircle/circle letter blocks, mirrored pod radii, heights. ---------------- */
function SectionCapsule({ letter, label, zone, students, room, classTeacher, flip, tall, onClick }: { letter: string; label: string; zone: Z; students: number; room: string | null; classTeacher: string | null; flip?: boolean; tall?: boolean; onClick: () => void }) {
  return (
    <Zone z={zone}>
      <button
        type="button"
        className={cn(
          "d6-card flex items-center gap-3 px-3.5 text-left",
          tall ? "h-[68px]" : "h-[58px]",
          flip ? "d6-r-pod" : "d6-r-leaf",
        )}
        onClick={onClick}
      >
        <span className="d6-medal d6-medal-jewel d6-data" style={{ width: tall ? 44 : 40, height: tall ? 44 : 40, fontSize: "1.02rem", borderRadius: flip ? "50%" : "36%" }}>{letter}</span>
        <span className="relative z-[2] min-w-0 flex-1">
          <span className="d6-display block truncate text-[1.05rem]">{label}</span>
          <span className="d6-data block truncate text-[0.68rem] font-bold opacity-75">
            {students}{room ? ` · ${room}` : ""}{classTeacher ? ` · ${classTeacher.split(" ").slice(-1)[0]}` : ""}
          </span>
        </span>
        <ChevronRight size={17} strokeWidth={2.4} className="relative z-[2] shrink-0" style={{ color: "var(--a)" }} />
      </button>
    </Zone>
  );
}

/* ---------------- generic dashed add-tile ---------------- */
function AddTile({ icon: Icon, label, onClick }: { icon: typeof Users; label: string; onClick: () => void }) {
  return (
    <Zone z="emerald" className="rounded-[22px]">
      <button
        type="button"
        className="d6-stone-add flex w-full items-center justify-center gap-3 rounded-[22px] py-4"
        onClick={onClick}
      >
        <span className="d6-stone-plus" style={{ width: 38, height: 38 }}><Icon size={17} strokeWidth={2.3} /></span>
        <span className="d6-display text-[1.05rem]" style={{ color: "var(--ink-2)" }}>{label}</span>
      </button>
    </Zone>
  );
}

/* ============================================================
   ADD POPUPS
   ============================================================ */
function AddYearPop({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const thisYear = new Date().getUTCFullYear();
  const { loading, error, run } = useD6Post<{ id: string }>();
  const [start, setStart] = useState(`${thisYear}-09-01`);
  const [end, setEnd] = useState(`${thisYear + 1}-07-30`);
  const [current, setCurrent] = useState(false);
  return (
    <Popup open={open} onClose={onClose} medallion={CalendarPlus} zone="emerald" title="Add Year" width={430}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Starts">
            <input type="date" className="d6-input" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Ends">
            <input type="date" className="d6-input" value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        <label className="flex items-center justify-between gap-3 rounded-2 px-1 py-1">
          <span className="text-[0.9rem] font-semibold" style={{ color: "var(--ink)" }}>Set as current</span>
          <button type="button" className="d6-switch" data-on={current} onClick={() => setCurrent((c) => !c)} aria-label="Set as current year" />
        </label>
        {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="d6-key px-5 py-2.5 text-[0.86rem]" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="d6-key d6-key-acc px-5 py-2.5 text-[0.86rem]"
            disabled={loading}
            onClick={() =>
              run(() => api<{ id: string }>("/api/dm/years", { method: "POST", body: JSON.stringify({ startDate: start, endDate: end, makeCurrent: current }) }))
                ?.then((r) => { if (r) onCreated(r.id); })
            }
          >
            {loading ? "Creating…" : "Create"}
          </button>
        </div>
      </div>
    </Popup>
  );
}

function AddGradePop({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { loading, error, run } = useD6Post<{ id: string }>();
  const [level, setLevel] = useState("");
  return (
    <Popup open={open} onClose={onClose} medallion={GraduationCap} zone="emerald" title="Add Grade" width={400}>
      <div className="space-y-4">
        <Field label="Grade level">
          <input
            className="d6-input d6-data"
            type="number" min={1} max={14} placeholder="e.g. 13"
            value={level} onChange={(e) => setLevel(e.target.value)} autoFocus
          />
        </Field>
        {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="d6-key px-5 py-2.5 text-[0.86rem]" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="d6-key d6-key-acc px-5 py-2.5 text-[0.86rem]"
            disabled={loading || !level}
            onClick={() =>
              run(() => api<{ id: string }>("/api/admin/grades", { method: "POST", body: JSON.stringify({ level: Number(level) }) }))
                ?.then((r) => { if (r) onCreated(r.id); })
            }
          >
            {loading ? "Adding…" : "Add"}
          </button>
        </div>
      </div>
    </Popup>
  );
}

function AddSectionPop({ open, grade, onClose, onCreated }: { open: boolean; grade: YearsPayload["grades"][number] | null; onClose: () => void; onCreated: (id: string) => void }) {
  const { loading, error, run } = useD6Post<{ id: string }>();
  const [name, setName] = useState("");
  return (
    <Popup open={open} onClose={onClose} medallion={DoorOpen} zone="emerald" title={grade ? `Add Section · Grade ${grade.level}` : "Add Section"} width={400}>
      <div className="space-y-4">
        <Field label="Section letter">
          <input
            className="d6-input d6-data uppercase"
            placeholder="e.g. E" maxLength={2}
            value={name} onChange={(e) => setName(e.target.value.toUpperCase())} autoFocus
          />
        </Field>
        {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="d6-key px-5 py-2.5 text-[0.86rem]" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="d6-key d6-key-acc px-5 py-2.5 text-[0.86rem]"
            disabled={loading || !name || !grade}
            onClick={() =>
              grade && run(() => api<{ id: string }>("/api/admin/sections", { method: "POST", body: JSON.stringify({ gradeId: grade.id, name }) }))
                ?.then((r) => { if (r) onCreated(r.id); })
            }
          >
            {loading ? "Adding…" : "Add"}
          </button>
        </div>
      </div>
    </Popup>
  );
}

function AddStudentPop({ open, section, yearId, onClose, onCreated }: { open: boolean; section: YearsPayload["grades"][number]["sections"][number] | null; yearId: string | null; onClose: () => void; onCreated: () => void }) {
  const { loading, error, run } = useD6Post<{ id: string }>();
  const [fullName, setFullName] = useState("");
  const [sex, setSex] = useState<"M" | "F">("M");
  const [guardianPhone, setGuardianPhone] = useState("");
  return (
    <Popup open={open} onClose={onClose} medallion={UserPlus} zone="emerald" title={section ? `Add Student · ${section.label}` : "Add Student"} width={440}>
      <div className="space-y-4">
        <Field label="Full name">
          <input className="d6-input" placeholder="e.g. Abesalom Tesfaye" value={fullName} onChange={(e) => setFullName(e.target.value)} autoFocus />
        </Field>
        <Field label="Sex">
          <div className="d6-seg">
            {(["M", "F"] as const).map((s) => (
              <button key={s} type="button" className="d6-seg-item" data-on={sex === s} onClick={() => setSex(s)}>{s === "M" ? "Male" : "Female"}</button>
            ))}
          </div>
        </Field>
        <Field label="Guardian phone">
          <input className="d6-input" placeholder="Optional" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} />
        </Field>
        {error && <p className="text-[0.82rem] font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="d6-key px-5 py-2.5 text-[0.86rem]" onClick={onClose}>Cancel</button>
          <button
            type="button"
            className="d6-key d6-key-acc px-5 py-2.5 text-[0.86rem]"
            disabled={loading || fullName.trim().length < 3 || !section}
            onClick={() =>
              section && run(() => api<{ id: string }>("/api/dm5/enroll", {
                method: "POST",
                body: JSON.stringify({ sectionId: section.id, yearId: yearId ?? undefined, fullName, sex, guardianPhone: guardianPhone || undefined }),
              }))?.then((r) => { if (r) { onCreated(); setFullName(""); setGuardianPhone(""); } })
            }
          >
            {loading ? "Enrolling…" : "Enroll"}
          </button>
        </div>
      </div>
    </Popup>
  );
}
