"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award, Eraser, Medal, MessageSquareText, Save, Search, Sparkles, Trash2, Trophy, UserSearch,
} from "lucide-react";
import { api } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  EmptyState, ErrorState, Pill, Pod, SkeletonBlock, ZoneScreen, fmtWhen,
} from "./director-kit";
import "./director-os.css";

/* ============================================================
   COMMENDATIONS & REMARKS — zone teal. The Director's voice
   on every report card: gold/silver/bronze ribbons that land
   in the student's bottom cards immediately, plus the
   hand-written term remark that overrides the derived one.
   One student picker drives both composers (they remount per
   student via a React key — clean reset, no effects).
   Zero prose, micro-labels only, mobile-first 360px.
   ============================================================ */

type Tier = "GOLD" | "SILVER" | "BRONZE";

type CommendationRow = {
  id: string; studentId: string; studentName: string; avatarColor: string | null;
  title: string; description: string | null; icon: string | null; tier: Tier; date: string;
};
type FeedData = { yearId: string; rows: CommendationRow[] };
type RemarkData = { termId: string; row: { text: string } | null };

type Student = {
  id: string; fullName: string; sex: string | null; status: string; email: string | null;
  avatarColor: string | null; sectionId: string; sectionLabel: string; rollNumber: number | null;
};
type StudentsData = { students: Student[]; total: number };

const TAG_PRESETS = [
  "Top of the class", "Perfect attendance", "Science fair star",
  "Most improved", "Sports medal", "Library hero",
];
const TIERS: Tier[] = ["GOLD", "SILVER", "BRONZE"];

/** gold zone override — gem/pod/solid-pill re-shade for free. */
const goldStyle = { ["--zx" as string]: "#d97706", ["--zx-deep" as string]: "#9a5d07" } as React.CSSProperties;

/* ---------- tier pill (GOLD = solid gold zone override) ---------- */
function TierPill({ tier }: { tier: Tier }) {
  if (tier === "GOLD") return <span className="dx-pill dx-pill--solid !text-[10px]" style={goldStyle}>{tier}</span>;
  if (tier === "SILVER") return <span className="dx-pill !text-[10px]">{tier}</span>;
  return <span className="dx-pill dx-pill--warn !text-[10px]">{tier}</span>;
}

/* ---------- bottom sheet (portaled, teal glass, hydration-safe) ---------- */
const subscribeNoop = () => () => {};
function useMounted(): boolean {
  return React.useSyncExternalStore(subscribeNoop, () => true, () => false);
}

function TealSheet({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const mounted = useMounted();
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Pick a student">
      <button type="button" aria-label="Close picker" onClick={onClose} className="absolute inset-0 h-full w-full bg-black/55" />
      <div className="dx-root dx-z--teal absolute inset-x-0 bottom-0 w-full">
        <div className="dx-glass mx-auto flex max-h-[82vh] w-full max-w-[560px] flex-col gap-3 rounded-t-[28px] p-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function DirectorCommendations() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [student, setStudent] = React.useState<Student | null>(null);
  const [pickOpen, setPickOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [debounced, setDebounced] = React.useState("");

  /* search debounce (~250ms) */
  React.useEffect(() => {
    const t = window.setTimeout(() => setDebounced(q), 250);
    return () => window.clearTimeout(t);
  }, [q]);

  const feed = useQuery<FeedData>({
    queryKey: ["director-commendations"],
    queryFn: () => api<FeedData>("/api/admin/commendations"),
    staleTime: 15_000,
  });

  const studentsQ = useQuery<StudentsData>({
    queryKey: ["director-commendations", "students", debounced],
    queryFn: () => api<StudentsData>(`/api/admin/students?q=${encodeURIComponent(debounced)}`),
    enabled: pickOpen,
    staleTime: 30_000,
  });

  const delMut = useMutation({
    mutationFn: (id: string) =>
      api<{ done: boolean }>(`/api/admin/commendations?id=${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      toast({ title: "Commendation removed" });
      qc.invalidateQueries();
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const iconPod = "shrink-0 !min-h-[44px] !min-w-[44px] !px-2 !gap-0";

  return (
    <ZoneScreen
      zone="teal"
      overline="Director · Voice"
      title="Commendations & Remarks"
      icon={Trophy}
      pills={feed.data ? <Pill dot>{feed.data.rows.length} this year</Pill> : undefined}
    >
      {/* ---------- the one student picker ---------- */}
      {!student ? (
        <button
          type="button"
          onClick={() => setPickOpen(true)}
          className="dx-clay dx-clay--sq dx-press flex min-h-[64px] w-full items-center gap-3 p-4 text-left"
          aria-label="Pick student"
        >
          <span className="dx-gem">
            <UserSearch className="h-[20px] w-[20px]" strokeWidth={2.1} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14.5px] font-extrabold text-[color:var(--zx-ink)]">Pick student</span>
            <span className="block truncate text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">by name · id · roll no</span>
          </span>
          <span className="dx-pill dx-press">Browse <Search className="h-3 w-3" strokeWidth={2.6} /></span>
        </button>
      ) : (
        <div className="dx-clay dx-clay--sq flex flex-wrap items-center gap-2 p-2.5">
          <span className="dx-gem dx-gem--sm">
            <UserSearch className="h-[17px] w-[17px]" strokeWidth={2.1} />
          </span>
          <b className="min-w-0 flex-1 truncate text-[15px] text-[color:var(--zx-ink)]">{student.fullName}</b>
          <Pill>{student.sectionLabel}</Pill>
          {student.rollNumber != null && <span className="dx-pill dx-num">roll {student.rollNumber}</span>}
          <Pod label="Change" soft className="!min-h-[44px] !py-2 !px-3 !text-[12px]" onClick={() => setPickOpen(true)} />
        </div>
      )}

      {feed.isLoading && <SkeletonBlock className="h-24" />}
      {feed.isError && <ErrorState onRetry={() => feed.refetch()} />}

      {student ? (
        <Composers key={student.id} student={student} />
      ) : (
        !feed.isLoading && !feed.isError && (
          <EmptyState icon={UserSearch} title="Pick a student first" hint="Ribbons and remarks are per-student" />
        )
      )}

      {/* ---------- ribbon feed ---------- */}
      <section className="dx-clay dx-clay--asym p-4 sm:p-5" aria-label="Latest commendations">
        <div className="flex items-center gap-3">
          <span className="dx-gem dx-gem--sm">
            <Sparkles className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-extrabold text-[color:var(--zx-ink)]">Ribbon feed</p>
            <p className="text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">latest 40 · this school year</p>
          </div>
        </div>

        <div className="dx-scroll mt-3 space-y-1">
          {feed.isLoading && Array.from({ length: 4 }).map((_, i) => <div key={i} className="dx-skeleton h-11 w-full" />)}
          {feed.isError && <ErrorState onRetry={() => feed.refetch()} />}
          {feed.data && feed.data.rows.length === 0 && (
            <EmptyState icon={Trophy} title="No commendations yet this year" hint="Award the first ribbon above" />
          )}
          {feed.data?.rows.map((r) => (
            <div key={r.id} className="flex min-h-[44px] items-center gap-2">
              <TierPill tier={r.tier} />
              <span className="min-w-0 flex-1">
                <span className="block break-words text-[12.5px] font-bold text-[color:var(--dx-ink)]" title={r.studentName}>{r.studentName}</span>
                <span className="block truncate text-[10.5px] font-medium text-[color:var(--dx-ink-2)]" title={r.description ?? r.title}>{r.title}</span>
              </span>
              <span className="dx-num shrink-0 text-[10px] font-bold text-[color:var(--dx-ink-2)]">{fmtWhen(r.date)}</span>
              <Pod
                label=""
                icon={Trash2}
                soft
                title="Remove commendation"
                className={iconPod}
                state={delMut.isPending && delMut.variables === r.id ? "saving" : "idle"}
                onClick={() => delMut.mutate(r.id)}
              />
            </div>
          ))}
        </div>
      </section>

      {/* ---------- student picker sheet ---------- */}
      {pickOpen && (
        <TealSheet onClose={() => setPickOpen(false)}>
          <div className="flex items-center gap-2.5">
            <span className="dx-gem dx-gem--sm">
              <Search className="h-4 w-4" strokeWidth={2.2} />
            </span>
            <input
              autoFocus
              className="dx-input !py-2.5"
              placeholder="Name · ID · roll no"
              value={q}
              aria-label="Search students"
              onChange={(e) => setQ(e.target.value)}
            />
          </div>

          <div className="dx-scroll min-h-0 flex-1 space-y-0.5">
            {studentsQ.isLoading && Array.from({ length: 6 }).map((_, i) => <div key={i} className="dx-skeleton h-12 w-full" />)}
            {studentsQ.isError && <ErrorState onRetry={() => studentsQ.refetch()} />}
            {studentsQ.data && studentsQ.data.students.length === 0 && (
              <EmptyState icon={Search} title="No students match" hint="Try the full name, ID or roll no" />
            )}
            {studentsQ.data?.students.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => { setStudent(s); setPickOpen(false); setQ(""); }}
                className="flex min-h-[48px] w-full items-center gap-2.5 px-2.5 py-2 text-left dx-press"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-bold text-[color:var(--dx-ink)]">{s.fullName}</span>
                  <span className="block truncate text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">{s.sectionLabel}</span>
                </span>
                {s.rollNumber != null && <span className="dx-pill dx-num !text-[10px]">roll {s.rollNumber}</span>}
              </button>
            ))}
          </div>

          {studentsQ.data && (
            <div className="flex items-center justify-between">
              <span className="dx-num text-[10px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">
                {studentsQ.data.total} on the roster
              </span>
              <Pod label="Close" soft className="!min-h-[44px] !py-2 !px-3 !text-[12px]" onClick={() => setPickOpen(false)} />
            </div>
          )}
        </TealSheet>
      )}
    </ZoneScreen>
  );
}

/* ================================================================== */
/* THE COMPOSERS — remount per student (keyed), so state resets       */
/* ================================================================== */
function Composers({ student }: { student: Student }) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [tier, setTier] = React.useState<Tier>("GOLD");
  const [title, setTitle] = React.useState("");
  const [desc, setDesc] = React.useState("");
  const [draft, setDraft] = React.useState<string | null>(null); // null = mirrors saved

  const remark = useQuery<RemarkData>({
    queryKey: ["director-commendations", "remark", student.id],
    queryFn: () => api<RemarkData>(`/api/admin/remarks?studentId=${encodeURIComponent(student.id)}`),
    staleTime: 10_000,
  });

  const commendMut = useMutation({
    mutationFn: (v: { studentId: string; title: string; tier: Tier; description?: string }) =>
      api<{ row: { id: string } }>("/api/admin/commendations", { method: "POST", body: JSON.stringify(v) }),
    onSuccess: (_r, v) => {
      toast({ title: "Ribbon awarded", description: `${v.title} is live on ${student.fullName}'s report card.` });
      setTitle("");
      setDesc("");
      qc.invalidateQueries();
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const remarkMut = useMutation({
    mutationFn: (v: { text: string; clear: boolean }) =>
      api<{ done: boolean }>("/api/admin/remarks", {
        method: "PUT",
        body: JSON.stringify({ studentId: student.id, termId: remark.data?.termId, text: v.text }),
      }),
    onSuccess: (_r, v) => {
      setDraft(null);
      toast({
        title: v.clear ? "Remark cleared" : "Remark saved",
        description: v.clear ? "The report card falls back to the auto remark." : "The report card now leads with the Director's remark.",
      });
      qc.invalidateQueries();
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  /* remark mirror: a typed draft wins over the saved text */
  const savedText = remark.data?.row?.text ?? "";
  const remarkText = draft ?? savedText;
  const remarkDirty = draft !== null && draft.trim() !== savedText.trim();
  const termId = remark.data?.termId;

  function award() {
    if (title.trim().length < 3) return;
    commendMut.mutate({ studentId: student.id, title: title.trim(), tier, description: desc.trim() || undefined });
  }

  return (
    <>
      {/* ---------- commendation composer ---------- */}
      <section className="dx-clay p-4 sm:p-5" aria-label="Commendation composer">
        <div className="flex items-center gap-3">
          <span className="dx-gem dx-gem--sm">
            <Award className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-extrabold text-[color:var(--zx-ink)]">Commendation</p>
            <p className="text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">lands on the report card immediately</p>
          </div>
        </div>

        <div className="dx-seg mt-3 w-full">
          {TIERS.map((t) => (
            <button key={t} className={cn("flex-1 !text-[11.5px]", tier === t && "dx-on")} onClick={() => setTier(t)}>
              {t === "GOLD" ? "Gold" : t === "SILVER" ? "Silver" : "Bronze"}
            </button>
          ))}
        </div>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {TAG_PRESETS.map((tag) => (
            <button
              key={tag}
              className={cn("dx-pill dx-press !min-h-[44px] !py-2 !text-[10px]", title === tag && "dx-pill--solid")}
              onClick={() => setTitle(tag)}
            >
              {tag}
            </button>
          ))}
        </div>

        <input
          className="dx-input mt-2.5"
          placeholder="Title — required"
          value={title}
          maxLength={60}
          aria-label="Commendation title"
          onChange={(e) => setTitle(e.target.value)}
        />
        <input
          className="dx-input mt-2"
          placeholder="Description — optional, one line"
          value={desc}
          maxLength={140}
          aria-label="Commendation description"
          onChange={(e) => setDesc(e.target.value)}
        />

        <Pod
          label="Award ribbon"
          icon={Medal}
          className="mt-3 w-full"
          state={commendMut.isPending ? "saving" : "idle"}
          onClick={award}
          disabled={title.trim().length < 3}
        />
      </section>

      {/* ---------- teacher's remark composer ---------- */}
      <section className="dx-glass relative p-4 sm:p-5" aria-label="Teacher's remark">
        {remarkDirty && <span className="dx-dirty" aria-hidden />}
        <div className="flex items-center gap-3">
          <span className="dx-gem dx-gem--sm">
            <MessageSquareText className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-extrabold text-[color:var(--zx-ink)]">Teacher's remark</p>
            <p className="text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">overrides the auto remark on the report card</p>
          </div>
          <Pill tone={remark.data?.row ? "ok" : "zone"} dot>{remark.data?.row ? "custom" : "auto-derived"}</Pill>
        </div>

        <textarea
          rows={3}
          className="dx-input mt-3 min-h-[92px] resize-none leading-relaxed"
          placeholder="This student's term remark…"
          value={remarkText}
          maxLength={300}
          aria-label="Teacher's remark"
          disabled={remark.isLoading}
          onChange={(e) => setDraft(e.target.value)}
        />

        <div className="mt-3 flex flex-wrap gap-2">
          <Pod
            label="Save remark"
            icon={Save}
            className="flex-1"
            state={remarkMut.isPending && remarkMut.variables?.clear === false ? "saving" : "idle"}
            onClick={() => remarkMut.mutate({ text: remarkText, clear: false })}
            disabled={!termId || !remarkDirty || !remarkText.trim()}
          />
          <Pod
            label="Clear to auto"
            soft
            icon={Eraser}
            className="flex-1"
            state={remarkMut.isPending && remarkMut.variables?.clear ? "saving" : "idle"}
            onClick={() => remarkMut.mutate({ text: "", clear: true })}
            disabled={!termId || !remark.data?.row}
          />
        </div>
      </section>
    </>
  );
}
