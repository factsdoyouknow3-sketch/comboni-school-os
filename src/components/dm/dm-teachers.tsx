"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, ChevronRight, GraduationCap, Plus, UserPlus, Users } from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  DmAvatar, DmButton, DmEmpty, DmPill, DmScreen, DmSearch, DmSkeleton, DmTile3D,
  fmtNum, type Zone,
} from "./dm-kit";
import { DmYearPicker } from "./dm-year-picker";

/* ============================================================
   DM TEACHERS — the faculty hub. Subject buttons → teacher
   lists → profile. Add subject, add teacher, year-scoped.
   ============================================================ */

type ListResp = {
  yearId: string;
  years: { id: string; name: string; isCurrent: boolean }[];
  subjects: { id: string; code: string; name: string; color: string; icon: string; teachers: number; classes: number }[];
  teachers: {
    id: string; fullName: string; title: string; subjectTaught: string; email: string; phone: string | null;
    avatarColor: string | null; hasCode: boolean; homeroom: string | null;
    canPostNews: boolean; canPostGallery: boolean;
    subjects: { id: string; name: string; code: string; color: string }[];
    classes: number;
  }[];
  total: number;
};

const ZONES: Zone[] = ["honey", "iris", "teal", "coral", "sprout", "plum", "berry", "tang"];

export function DmTeachers({ focus }: { focus?: string }) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [yearId, setYearId] = React.useState("");
  const [subjectId, setSubjectId] = React.useState<string | null>(null);
  const [q, setQ] = React.useState("");
  const [showAddTeacher, setShowAddTeacher] = React.useState(focus === "add");

  const { data, isLoading, isError, refetch } = useQuery<ListResp>({
    queryKey: ["dm-teachers", yearId, q],
    queryFn: () => {
      const p = new URLSearchParams();
      if (yearId) p.set("yearId", yearId);
      if (q.trim()) p.set("q", q.trim());
      return api<ListResp>(`/api/dm/teachers?${p}`);
    },
    staleTime: 10_000,
  });

  const activeYear = yearId || data?.yearId || "";
  const searching = q.trim().length > 0;
  const subject = subjectId ? data?.subjects.find((s) => s.id === subjectId) ?? null : null;

  const teacherRows = React.useMemo(() => {
    let rows = data?.teachers ?? [];
    if (subjectId) rows = rows.filter((t) => t.subjects.some((s) => s.id === subjectId));
    if (searching) return rows; /* server already searched */
    return rows;
  }, [data, subjectId, searching]);

  async function addSubject(name: string, code: string, color: string) {
    await api("/api/admin/subjects", { method: "POST", body: JSON.stringify({ name, code, color }) });
    qc.invalidateQueries({ queryKey: ["dm-teachers"] });
  }

  return (
    <DmScreen
      zone="honey"
      overline="Teachers · Faculty"
      title={subject ? subject.name : "Teachers"}
      icon={GraduationCap}
      onBack={subjectId ? () => setSubjectId(null) : undefined}
      backLabel="Back to subjects"
      pills={
        <>
          <DmYearPicker years={data?.years ?? []} value={activeYear} onChange={(y) => { setYearId(y); setSubjectId(null); }} />
          {data && <DmPill tone="mute">{fmtNum(data.total)} teachers</DmPill>}
        </>
      }
    >
      <section className="flex gap-2 items-center dmv-rise" aria-label="Faculty tools">
        <DmSearch value={q} onChange={(v) => setQ(v)} placeholder="Search teacher, code or subject…" id="dm-teachers-search" />
        <DmButton icon={UserPlus} className="shrink-0" onClick={() => setShowAddTeacher(true)}>Add</DmButton>
      </section>

      {isError && <DmButton variant="ghost" onClick={refetch}>Retry</DmButton>}

      {/* ---------- subject buttons ---------- */}
      {!searching && !subjectId && (
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 dmv-rise-2" aria-label="Subjects">
          {isLoading && Array.from({ length: 6 }).map((_, i) => <DmSkeleton key={i} h={118} />)}
          {data?.subjects.map((s, i) => (
            <DmTile3D
              key={s.id}
              zone={ZONES[i % ZONES.length]}
              label={s.name}
              sub={`${fmtNum(s.teachers)} teacher${s.teachers === 1 ? "" : "s"} · ${fmtNum(s.classes)} classes`}
              onClick={() => setSubjectId(s.id)}
              tail={<span className="grid h-7 w-7 place-items-center rounded-[10px] text-[11px] font-extrabold text-white" style={{ background: s.color }}>{s.code}</span>}
            />
          ))}
          <AddSubjectTile onCreated={() => qc.invalidateQueries({ queryKey: ["dm-teachers"] })} />
        </section>
      )}

      {/* ---------- teachers of a subject / search ---------- */}
      {(searching || subjectId) && (
        <section className="dmc p-2 sm:p-3 dmv-rise-2" aria-label="Teacher list">
          <div className="mb-2 flex items-center gap-2 px-1.5 pt-1">
            {subject && <DmPill dot>{subject.name}</DmPill>}
            <span className="min-w-0 flex-1" />
            <DmPill tone="mute">{fmtNum(teacherRows.length)} shown</DmPill>
          </div>
          {isLoading ? (
            <div className="space-y-1.5 p-2">{Array.from({ length: 5 }).map((_, i) => <DmSkeleton key={i} h={54} />)}</div>
          ) : teacherRows.length === 0 ? (
            <DmEmpty icon={Users} title="No teachers here" hint={subject ? `Nobody teaches ${subject.name} in this year yet.` : "Try a different search."} />
          ) : (
            <ul className="dmv-scroll max-h-[70vh]">
              {teacherRows.map((t) => (
                <li key={t.id}>
                  <button className="dmr w-full" onClick={() => nav.navigate("dm-teacher", { teacherId: t.id })} type="button">
                    <DmAvatar name={t.fullName} color={t.avatarColor} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-bold text-[color:var(--dmc-ink)]">{t.title} {t.fullName}</span>
                      <span className="dmv-num block truncate text-[10px] text-[color:var(--dmc-ink3)]">
                        {t.id}{t.subjects.length ? ` · ${t.subjects.slice(0, 2).map((s) => s.code).join(" · ")}${t.subjects.length > 2 ? "…" : ""}` : ""}
                      </span>
                    </span>
                    {t.homeroom && <DmPill tone="info" className="hidden sm:inline-flex shrink-0">{t.homeroom}</DmPill>}
                    <DmPill className="shrink-0">{t.classes} class{t.classes === 1 ? "" : "es"}</DmPill>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[color:var(--dmc-ink3)]" strokeWidth={2.2} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {showAddTeacher && (
        <AddTeacherDialog
          open={showAddTeacher}
          onOpenChange={setShowAddTeacher}
          onDone={() => {
            qc.invalidateQueries({ queryKey: ["dm-teachers"] });
            qc.invalidateQueries({ queryKey: ["dm-overview"] });
          }}
        />
      )}
    </DmScreen>
  );
}

/* ================= add subject tile ================= */
function AddSubjectTile({ onCreated }: { onCreated: () => void }) {
  const { toast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [code, setCode] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  async function create() {
    if (!name.trim() || !code.trim()) { toast({ title: "Name and code are required", variant: "destructive" }); return; }
    setBusy(true);
    try {
      const palette = ["#8758d6", "#0e9488", "#c68a21", "#e2574c", "#d6467e", "#4ca158"];
      await api("/api/admin/subjects", {
        method: "POST",
        body: JSON.stringify({ name: name.trim(), code: code.trim().toUpperCase().slice(0, 5), color: palette[Math.floor(Math.random() * palette.length)] }),
      });
      toast({ title: `${name} added`, description: "Assign teachers to it from any teacher profile." });
      setOpen(false); setName(""); setCode("");
      onCreated();
    } catch (e) {
      toast({ title: "Could not add subject", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className="dmg3 !min-h-[86px] !items-center !justify-center dmv--smoke" aria-label="Add a subject" type="button">
        <span className="dmg-em"><Plus className="h-[16px] w-[16px]" strokeWidth={2.4} /></span>
        <span className="dmv-title text-[14px] text-[color:var(--dmc-ink)]">Add Subject</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={() => setOpen(false)} role="dialog" aria-modal="true" aria-label="Add subject">
          <div className="dmc dmv--honey w-full max-w-[380px] !p-5" onClick={(e) => e.stopPropagation()}>
            <p className="dmv-title text-[16px] text-[color:var(--dmc-ink)]">Add a subject</p>
            <p className="mt-0.5 text-[11.5px] font-semibold text-[color:var(--dmc-ink2)]">It becomes available to every grade.</p>
            <div className="mt-3 space-y-2.5">
              <div>
                <label className="dmf-label" htmlFor="sbj-name">Name</label>
                <input id="sbj-name" className="dmf" value={name} onChange={(e) => setName(e.target.value)} placeholder="Technical Drawing" />
              </div>
              <div>
                <label className="dmf-label" htmlFor="sbj-code">Code</label>
                <input id="sbj-code" className="dmf uppercase" maxLength={5} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="TD" />
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <DmButton variant="ghost" onClick={() => setOpen(false)}>Cancel</DmButton>
              <DmButton icon={Plus} onClick={create} busy={busy}>Add subject</DmButton>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* ================= add teacher dialog ================= */
function AddTeacherDialog({ open, onOpenChange, onDone }: { open: boolean; onOpenChange: (v: boolean) => void; onDone: () => void }) {
  const { toast } = useToast();
  const [form, setForm] = React.useState({ fullName: "", title: "Mr.", subjectTaught: "", email: "", phone: "" });
  const [busy, setBusy] = React.useState(false);

  async function submit() {
    if (!form.fullName.trim() || !form.subjectTaught.trim()) { toast({ title: "Name and subject are required", variant: "destructive" }); return; }
    setBusy(true);
    try {
      await api("/api/admin/people", { method: "POST", body: JSON.stringify({ kind: "teacher", ...form }) });
      toast({ title: "Teacher registered", description: "Assign classes from their profile." });
      setForm({ fullName: "", title: "Mr.", subjectTaught: "", email: "", phone: "" });
      onOpenChange(false);
      onDone();
    } catch (e) {
      toast({ title: "Could not register", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <div className={cn("fixed inset-0 z-50 grid place-items-center bg-black/40 p-4", !open && "hidden")} onClick={() => onOpenChange(false)} role="dialog" aria-modal="true" aria-label="Add teacher">
      <div className="dmc dmv--honey w-full max-w-[440px] !p-5" onClick={(e) => e.stopPropagation()}>
        <p className="dmv-title text-[16px] text-[color:var(--dmc-ink)]">Register a teacher</p>
        <p className="mt-0.5 text-[11.5px] font-semibold text-[color:var(--dmc-ink2)]">Account and access code are issued automatically.</p>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="dmf-label" htmlFor="tc-name">Full name</label>
            <input id="tc-name" className="dmf" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Yonas Bekele" />
          </div>
          <div>
            <label className="dmf-label" htmlFor="tc-title">Title</label>
            <select id="tc-title" className="dmf" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}>
              {["Mr.", "Ms.", "Mrs.", "Sr.", "Fr.", "Dr."].map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="dmf-label" htmlFor="tc-subject">Main subject</label>
            <input id="tc-subject" className="dmf" value={form.subjectTaught} onChange={(e) => setForm({ ...form, subjectTaught: e.target.value })} placeholder="Mathematics" />
          </div>
          <div>
            <label className="dmf-label" htmlFor="tc-email">Email</label>
            <input id="tc-email" className="dmf" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="optional" />
          </div>
          <div>
            <label className="dmf-label" htmlFor="tc-phone">Phone</label>
            <input id="tc-phone" className="dmf" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+251…" />
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <DmButton variant="ghost" onClick={() => onOpenChange(false)}>Cancel</DmButton>
          <DmButton icon={UserPlus} onClick={submit} busy={busy}>Register</DmButton>
        </div>
      </div>
    </div>
  );
}
