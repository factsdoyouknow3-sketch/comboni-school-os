"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive, ArchiveRestore, CalendarRange, Check, Flag, History, Play, Plus, Sparkles, Users,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  PButton, PCard, PChip, PConfirm, PEmpty, PGem, PGlassDialog, PScreen, PSecHead,
  PSkeleton, fmtDate, fmtNum,
} from "./kit";

/* ============================================================
   ACADEMIC YEARS — the calendar spine. Create with
   carry-forward, switch, re-date, archive. Prior years keep
   their records; every screen respects the selected year.
   ============================================================ */

type YearRow = {
  id: string; name: string; startDate: string; endDate: string; isCurrent: boolean; archived: boolean;
  terms: { id: string; name: string; isCurrent: boolean; startDate: string; endDate: string }[];
  counts: { terms: number; enrollments: number; assignments: number; conduct: number };
};

export function Dm3Years({ focus }: { focus?: string }) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = React.useState(focus === "create");
  const [confirmSelect, setConfirmSelect] = React.useState<YearRow | null>(null);

  const { data, isLoading, refetch } = useQuery<{ years: YearRow[] }>({
    queryKey: ["dm3-years"],
    queryFn: () => api<{ years: YearRow[] }>("/api/dm/years"),
    staleTime: 20_000,
  });

  const patch = useMutation({
    mutationFn: (v: Record<string, unknown>) => api("/api/dm/years", { method: "PATCH", body: JSON.stringify(v) }),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["dm3-years"] });
      qc.invalidateQueries({ queryKey: ["dm-years-quick"] });
      qc.invalidateQueries({ queryKey: ["dm-overview"] });
      toast({ title: "Year updated" });
      if (v.action === "select") {
        qc.invalidateQueries();
      }
    },
    onError: (e: Error) => toast({ title: "Update failed", description: e.message, variant: "destructive" }),
  });

  const years = data?.years ?? [];
  const live = years.filter((y) => !y.archived);
  const archived = years.filter((y) => y.archived);
  const current = years.find((y) => y.isCurrent) ?? null;

  return (
    <PScreen
      zone="plum"
      overline="Director · School"
      title="Academic Years"
      icon={Flag}
      pills={
        <>
          <PChip dot>{current ? `${current.id} live` : "no current year"}</PChip>
          <PChip tone="mute">{fmtNum(live.length)} open · {fmtNum(archived.length)} archived</PChip>
        </>
      }
    >
      {/* ---------- create CTA ---------- */}
      <section className="pc pc--tint flex flex-wrap items-center gap-3 p-4 pv-rise">
        <PGem icon={Sparkles} solid />
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-bold">Open a new school year</p>
          <p className="text-[11px] font-semibold" style={{ color: "var(--ink-2)" }}>Two semesters auto-created · optional student carry-forward</p>
        </div>
        <PButton icon={Plus} onClick={() => setCreateOpen(true)}>New year</PButton>
      </section>

      {/* ---------- the year timeline ---------- */}
      <section className="space-y-2.5 pv-rise-2" aria-label="Academic years">
        {isLoading && Array.from({ length: 3 }).map((_, i) => <PSkeleton key={i} h={150} className="rounded-[24px]" />)}
        {live.map((y) => (
          <YearCard key={y.id} y={y} onPatch={patch.mutate} onSelect={() => setConfirmSelect(y)} busy={patch.isPending} />
        ))}
        {live.length === 0 && !isLoading && (
          <PCard><PEmpty icon={Flag} title="No open years" hint="Create the first academic year." action={<PButton icon={Plus} onClick={() => setCreateOpen(true)}>New year</PButton>} /></PCard>
        )}
      </section>

      {/* ---------- archived ---------- */}
      {archived.length > 0 && (
        <PCard className="pv-rise-3">
          <PSecHead icon={Archive} title="Archive" hint="closed years — records intact, out of selectors" />
          <div className="space-y-1">
            {archived.map((y) => (
              <div key={y.id} className="prow !py-2">
                <span className="pgem pgem--sm opacity-70"><History className="h-[13px] w-[13px]" strokeWidth={2.2} /></span>
                <span className="pv-num w-[72px] shrink-0 text-[12.5px] font-bold">{y.id}</span>
                <span className="pv-num hidden sm:block text-[10.5px]" style={{ color: "var(--ink-3)" }}>{fmtNum(y.counts.enrollments)} students · {fmtNum(y.counts.assignments)} classes</span>
                <span className="flex-1" />
                <PButton size="sm" variant="ghost" icon={ArchiveRestore} onClick={() => patch.mutate({ id: y.id, action: "restore" })}>Restore</PButton>
              </div>
            ))}
          </div>
        </PCard>
      )}

      {/* ---------- create dialog ---------- */}
      <CreateYearDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        years={years}
        onDone={() => {
          qc.invalidateQueries({ queryKey: ["dm3-years"] });
          refetch();
        }}
      />

      {/* ---------- switch confirm ---------- */}
      <PConfirm
        open={!!confirmSelect}
        onOpenChange={(v) => !v && setConfirmSelect(null)}
        title={`Switch the school to ${confirmSelect?.id ?? ""}?`}
        message="Every screen — rosters, results, analytics, conduct — will read this year. Nothing is lost; you can switch back any time."
        confirmLabel={`Switch to ${confirmSelect?.id ?? ""}`}
        zone="plum"
        busy={patch.isPending}
        onConfirm={() => { if (confirmSelect) patch.mutate({ id: confirmSelect.id, action: "select" }); setConfirmSelect(null); }}
      />
      <p className="pv-rise-3 text-center text-[10.5px] font-semibold" style={{ color: "var(--ink-3)" }}>
        Promotion of students into the next grade runs from here after the year closes.
      </p>
    </PScreen>
  );
}

/* ================= year card ================= */
function YearCard({ y, onPatch, onSelect, busy }: {
  y: YearRow;
  onPatch: (v: Record<string, unknown>) => void;
  onSelect: () => void;
  busy: boolean;
}) {
  const [editOpen, setEditOpen] = React.useState(false);
  const [name, setName] = React.useState(y.name);
  const [startDate, setStartDate] = React.useState(y.startDate.slice(0, 10));
  const [endDate, setEndDate] = React.useState(y.endDate.slice(0, 10));

  return (
    <PCard hero={y.isCurrent} tint={!y.isCurrent} className="pv-rise">
      <div className="flex flex-wrap items-center gap-3">
        <span className={cn("pgem", y.isCurrent && "pgem--solid")}>
          <CalendarRange className="h-[16px] w-[16px]" strokeWidth={2.1} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="pv-title truncate text-[17px] leading-none">{y.id}</p>
            {y.isCurrent && <PChip tone="ok" dot>current</PChip>}
          </div>
          <p className="pv-num mt-1 text-[10.5px]" style={{ color: "var(--ink-2)" }}>
            {fmtDate(y.startDate)} → {fmtDate(y.endDate)} · {y.name}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {!y.isCurrent && (
            <PButton size="sm" icon={Play} onClick={onSelect} busy={busy} title={`Make ${y.id} the current year`}>Select</PButton>
          )}
          <PButton size="sm" variant="ghost" onClick={() => setEditOpen(true)}>Edit</PButton>
          {!y.isCurrent && (
            <PButton size="sm" variant="ghost" onClick={() => onPatch({ id: y.id, action: "archive" })} busy={busy}>Archive</PButton>
          )}
        </div>
      </div>

      {/* terms + counts */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {y.terms.map((t) => (
          <PChip key={t.id} tone={t.isCurrent ? "ok" : "mute"} dot={t.isCurrent} title={`${fmtDate(t.startDate)} → ${fmtDate(t.endDate)}`}>
            {t.name}
          </PChip>
        ))}
        <span className="flex-1" />
        <PChip tone="mute" title="Enrolled students"><Users className="h-3 w-3" />{fmtNum(y.counts.enrollments)}</PChip>
        <PChip tone="mute">{fmtNum(y.counts.assignments)} classes</PChip>
        {y.counts.conduct > 0 && <PChip tone="warn">{fmtNum(y.counts.conduct)} ticks</PChip>}
      </div>

      <PGlassDialog open={editOpen} onOpenChange={setEditOpen} title={`Edit ${y.id}`} icon={CalendarRange} zone="plum">
        <div className="space-y-2.5">
          <div>
            <label className="pf-label" htmlFor="ye-name">Display name</label>
            <input id="ye-name" className="pf" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="pf-label" htmlFor="ye-start">Starts</label>
              <input id="ye-start" className="pf" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div>
              <label className="pf-label" htmlFor="ye-end">Ends</label>
              <input id="ye-end" className="pf" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <PButton variant="ghost" onClick={() => setEditOpen(false)}>Cancel</PButton>
          <PButton
            icon={Check}
            onClick={() => {
              onPatch({ id: y.id, action: "rename", name });
              onPatch({ id: y.id, action: "dates", startDate, endDate });
              setEditOpen(false);
            }}
          >
            Save
          </PButton>
        </div>
      </PGlassDialog>
    </PCard>
  );
}

/* ================= create year ================= */
function CreateYearDialog({ open, onOpenChange, years, onDone }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  years: YearRow[];
  onDone: () => void;
}) {
  return (
    <PGlassDialog open={open} onOpenChange={onOpenChange} title="Open a new academic year" icon={Sparkles} zone="plum">
      {open && <CreateYearForm years={years} onDone={onDone} onClose={() => onOpenChange(false)} />}
    </PGlassDialog>
  );
}

function CreateYearForm({ years, onDone, onClose }: {
  years: YearRow[];
  onDone: () => void;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const guess = React.useMemo(() => {
    const latest = years.filter((y) => !y.archived).sort((a, b) => b.startDate.localeCompare(a.startDate))[0];
    if (latest) {
      const start = new Date(latest.startDate);
      start.setUTCFullYear(start.getUTCFullYear() + 1);
      const end = new Date(latest.endDate);
      end.setUTCFullYear(end.getUTCFullYear() + 1);
      return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10), carry: latest.id };
    }
    const now = new Date();
    return { start: `${now.getUTCFullYear() + 1}-09-01`, end: `${now.getUTCFullYear() + 2}-06-30`, carry: "" };
  }, [years]);

  const [startDate, setStartDate] = React.useState(guess.start);
  const [endDate, setEndDate] = React.useState(guess.end);
  const [makeCurrent, setMakeCurrent] = React.useState(false);
  const [carryFrom, setCarryFrom] = React.useState(guess.carry);
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState<{ id: string; carried: number } | null>(null);

  async function create() {
    if (!startDate || !endDate) { toast({ title: "Pick both dates", variant: "destructive" }); return; }
    setBusy(true);
    try {
      const res = await api<{ id: string; carried: number }>("/api/dm/years", {
        method: "POST",
        body: JSON.stringify({ startDate, endDate, makeCurrent, carryFrom: carryFrom || undefined }),
      });
      setResult(res);
      toast({ title: `${res.id} opened`, description: res.carried ? `${res.carried} students carried forward.` : "Two semesters created." });
      onDone();
    } catch (e) {
      toast({ title: "Could not create year", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <div>
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="pf-label" htmlFor="ny-start">First day</label>
            <input id="ny-start" className="pf" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <label className="pf-label" htmlFor="ny-end">Last day</label>
            <input id="ny-end" className="pf" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>
        <p className="text-[10.5px] font-semibold" style={{ color: "var(--ink-3)" }}>
          The id (e.g. 2027/28) and two semesters are generated from the dates.
        </p>
        <label className="pc pc--tray flex items-center gap-2.5 px-3.5 py-2.5 cursor-pointer">
          <input type="checkbox" checked={makeCurrent} onChange={(e) => setMakeCurrent(e.target.checked)} className="h-4 w-4" style={{ accentColor: "var(--z)" }} />
          <span className="text-[12.5px] font-bold">Make it the current year immediately</span>
        </label>
        <div>
          <label className="pf-label" htmlFor="ny-carry">Carry students forward from</label>
          <select id="ny-carry" className="pf" value={carryFrom} onChange={(e) => setCarryFrom(e.target.value)}>
            <option value="">Start empty</option>
            {years.filter((y) => !y.archived).map((y) => <option key={y.id} value={y.id}>{y.id} · {y.counts.enrollments} students</option>)}
          </select>
          <p className="mt-1 text-[10.5px] font-semibold" style={{ color: "var(--ink-3)" }}>
            Carried students keep their grade & section — promote them into the next grade afterwards.
          </p>
        </div>
      </div>
      {result && (
        <div className="pc pc--tint mt-4 p-3 flex items-center gap-2.5">
          <PGem icon={Check} size="sm" />
          <p className="text-[12.5px] font-bold">{result.id} opened · {result.carried} students carried</p>
        </div>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <PButton variant="ghost" onClick={onClose}>Close</PButton>
        <PButton icon={Sparkles} onClick={create} busy={busy}>Create year</PButton>
      </div>
    </div>
  );
}
