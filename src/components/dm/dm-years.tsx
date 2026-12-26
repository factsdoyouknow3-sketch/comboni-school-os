"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive, ArchiveRestore, CalendarRange, Check, ChevronRight, Flag, Pencil, Plus, Star, X,
} from "lucide-react";
import { api } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  DmButton, DmCard, DmEmpty, DmPill, DmScreen, DmSectionHead, DmSkeleton, fmtDate, fmtNum,
} from "./dm-kit";

/* ============================================================
   DM YEARS — the calendar spine of the school.
   Every year with live counts; create with carry-forward,
   select (switch the whole school), rename, re-date, archive
   and restore. History is never touched — archived years
   simply leave the selectors.
   ============================================================ */

type Year = {
  id: string; name: string; startDate: string; endDate: string;
  isCurrent: boolean; archived: boolean;
  terms: { id: string; name: string; isCurrent: boolean; startDate: string; endDate: string }[];
  counts: { terms: number; enrollments: number; assignments: number; conduct: number };
};

export function DmYears({ focus }: { focus?: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [creating, setCreating] = React.useState(focus === "create");
  const [editing, setEditing] = React.useState<Year | null>(null);

  const { data, isLoading } = useQuery<{ years: Year[] }>({
    queryKey: ["dm-years"],
    queryFn: () => api("/api/dm/years"),
    staleTime: 10_000,
  });

  const act = useMutation({
    mutationFn: (body: Record<string, unknown>) => api("/api/dm/years", { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: (_d, body) => {
      qc.invalidateQueries();
      const what = body.action === "select" ? `${body.id} is now the school year`
        : body.action === "archive" ? `${body.id} archived — its records stay intact`
        : body.action === "restore" ? `${body.id} restored`
        : "Year updated";
      toast({ title: "Done", description: what });
    },
    onError: (e: Error) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  async function selectYear(y: Year) {
    if (y.isCurrent) return;
    if (!window.confirm(`Switch the whole school to ${y.id}? Every screen will read this year.`)) return;
    act.mutate({ id: y.id, action: "select" });
  }

  return (
    <DmScreen
      zone="plum"
      overline="School · Calendar"
      title="Academic Years"
      icon={Flag}
      pills={data ? <DmPill tone="mute">{data.years.length} years on record</DmPill> : undefined}
    >
      <div className="flex items-center gap-2 dmv-rise">
        <span className="min-w-0 flex-1" />
        <DmButton icon={Plus} onClick={() => setCreating(true)}>New year</DmButton>
      </div>

      {isLoading && <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <DmSkeleton key={i} h={120} />)}</div>}

      <section className="grid gap-3 dmv-rise-2" aria-label="Academic years">
        {data?.years.map((y) => (
          <DmCard key={y.id} className={cn(y.archived && "opacity-75")} hero={y.isCurrent}
            style={y.isCurrent ? { borderColor: "color-mix(in srgb, var(--z) 48%, transparent)" } : undefined}
          >
            <div className="flex flex-wrap items-center gap-2.5">
              <span className={cn("dmg-em", y.isCurrent && "dmg-em--solid")}><CalendarRange className="h-[18px] w-[18px]" strokeWidth={2} /></span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="dmv-title text-[17px] leading-tight text-[color:var(--dmc-ink)]">{y.id}</p>
                  {y.isCurrent && <DmPill tone="ok" dot>current</DmPill>}
                  {y.archived && <DmPill tone="mute">archived</DmPill>}
                </div>
                <p className="dmv-num text-[10.5px] text-[color:var(--dmc-ink3)]">
                  {fmtDate(y.startDate)} → {fmtDate(y.endDate)} · {y.terms.length} semester{y.terms.length === 1 ? "" : "s"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {!y.isCurrent && !y.archived && (
                  <DmButton size="sm" variant="ghost" icon={Star} onClick={() => selectYear(y)} busy={act.isPending} title={`Make ${y.id} the current year`}>
                    Select
                  </DmButton>
                )}
                <DmButton size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(y)}>Edit</DmButton>
                {y.archived ? (
                  <DmButton size="sm" variant="ghost" icon={ArchiveRestore} onClick={() => act.mutate({ id: y.id, action: "restore" })} busy={act.isPending}>
                    Restore
                  </DmButton>
                ) : (
                  !y.isCurrent && (
                    <DmButton size="sm" variant="danger" icon={Archive} onClick={() => {
                      if (window.confirm(`Archive ${y.id}? Its records stay; it just leaves the selectors.`)) act.mutate({ id: y.id, action: "archive" });
                    }} busy={act.isPending}>
                      Archive
                    </DmButton>
                  )
                )}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
              <YearStat label="Enrollments" value={fmtNum(y.counts.enrollments)} />
              <YearStat label="Assignments" value={fmtNum(y.counts.assignments)} />
              <YearStat label="Conduct" value={fmtNum(y.counts.conduct)} />
              <YearStat label="Semesters" value={fmtNum(y.counts.terms)} />
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {y.terms.map((t) => (
                <DmPill key={t.id} tone={t.isCurrent ? "info" : "mute"} dot={t.isCurrent}>
                  {t.name}
                </DmPill>
              ))}
            </div>
          </DmCard>
        ))}
        {data?.years.length === 0 && <DmEmpty icon={CalendarRange} title="No years yet" hint="Create the first academic year." />}
      </section>

      {creating && <CreateYearDialog open onClose={() => setCreating(false)} years={data?.years ?? []} onDone={() => qc.invalidateQueries()} />}
      {editing && <EditYearDialog year={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); qc.invalidateQueries(); }} />}
    </DmScreen>
  );
}

function YearStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="dmc dmc--flat dmc--sq !rounded-xl px-3 py-2.5 text-center">
      <p className="dmv-num text-[17px] leading-none text-[color:var(--dmc-ink)]">{value}</p>
      <p className="mt-1 text-[8.5px] font-bold uppercase tracking-[0.1em] text-[color:var(--dmc-ink3)]">{label}</p>
    </div>
  );
}

/* ================= create year (with carry-forward) ================= */
function CreateYearDialog({ open, onClose, years, onDone }: {
  open: boolean; onClose: () => void; years: Year[]; onDone: () => void;
}) {
  const { toast } = useToast();
  const nextId = React.useMemo(() => {
    if (!years.length) return "";
    const latest = years.map((y) => Number(y.id.split("/")[0])).sort((a, b) => b - a)[0];
    return `${latest + 1}/${String(latest + 2).slice(2)}`;
  }, [years]);
  const [id, setId] = React.useState(nextId);
  const [name, setName] = React.useState("");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [makeCurrent, setMakeCurrent] = React.useState(false);
  const [carryFrom, setCarryFrom] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  /* keep the suggested id in sync while untouched (render-phase adjust) */
  const [lastSuggest, setLastSuggest] = React.useState(nextId);
  if (nextId !== lastSuggest) {
    setLastSuggest(nextId);
    setId(nextId);
  }

  async function create() {
    if (!id.trim() || !startDate || !endDate) { toast({ title: "Year id, start and end dates are required", variant: "destructive" }); return; }
    setBusy(true);
    try {
      const res = await api<{ id: string; carried: number }>("/api/dm/years", {
        method: "POST",
        body: JSON.stringify({ id: id.trim(), name: name.trim() || undefined, startDate, endDate, makeCurrent, carryFrom: carryFrom || undefined }),
      });
      toast({
        title: `${res.id} created`,
        description: res.carried > 0 ? `${res.carried} students carried forward (same grade · section · roll).` : "Two semesters were set up.",
      });
      onDone();
      onClose();
    } catch (e) {
      toast({ title: "Could not create", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <div className={cn("fixed inset-0 z-50 grid place-items-center bg-black/45 p-4", !open && "hidden")} onClick={onClose} role="dialog" aria-modal="true" aria-label="New academic year">
      <div className="dmc dmv--plum dmv-scroll max-h-[90vh] w-full max-w-[480px] overflow-y-auto !p-5" onClick={(e) => e.stopPropagation()}>
        <p className="dmv-title text-[17px] text-[color:var(--dmc-ink)]">New academic year</p>
        <p className="mt-0.5 text-[11.5px] font-semibold text-[color:var(--dmc-ink2)]">
          Two semesters are created automatically. Students keep their ID forever.
        </p>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          <div>
            <label className="dmf-label" htmlFor="ny-id">Year id</label>
            <input id="ny-id" className="dmf" value={id} onChange={(e) => setId(e.target.value)} placeholder="2027/28" />
          </div>
          <div>
            <label className="dmf-label" htmlFor="ny-name">Display name (optional)</label>
            <input id="ny-name" className="dmf" value={name} onChange={(e) => setName(e.target.value)} placeholder="2027/28 Academic Year" />
          </div>
          <div>
            <label className="dmf-label" htmlFor="ny-start">Starts</label>
            <input id="ny-start" className="dmf" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <label className="dmf-label" htmlFor="ny-end">Ends</label>
            <input id="ny-end" className="dmf" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <label className="dmf-label" htmlFor="ny-carry">Carry students forward from</label>
            <select id="ny-carry" className="dmf" value={carryFrom} onChange={(e) => setCarryFrom(e.target.value)}>
              <option value="">No carry (empty year)</option>
              {years.filter((y) => !y.archived).map((y) => (
                <option key={y.id} value={y.id}>{y.id} — {y.counts.enrollments} students (same grade)</option>
              ))}
            </select>
            <p className="mt-1 text-[10px] font-semibold text-[color:var(--dmc-ink3)]">
              Grade-to-grade promotion stays in the year-end flow — carry keeps everyone in place.
            </p>
          </div>
          <button
            className={cn("dmc dmc--sq flex items-center gap-2.5 p-3 text-left dmv-press sm:col-span-2", makeCurrent && "!border-[color:var(--z)]")}
            onClick={() => setMakeCurrent(!makeCurrent)}
            role="switch"
            aria-checked={makeCurrent}
            type="button"
          >
            <span className={cn("dmg-em dmg-em--sm", makeCurrent && "dmg-em--solid")}>
              {makeCurrent ? <Check className="h-[13px] w-[13px]" strokeWidth={2.8} /> : <X className="h-[13px] w-[13px]" strokeWidth={2.6} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12.5px] font-bold text-[color:var(--dmc-ink)]">Make this the current year</span>
              <span className="block text-[10.5px] font-semibold text-[color:var(--dmc-ink3)]">Every screen in the school switches to it</span>
            </span>
          </button>
        </div>
        <div className="mt-4 flex gap-2">
          <DmButton variant="ghost" icon={X} onClick={onClose}>Cancel</DmButton>
          <DmButton icon={Plus} onClick={create} busy={busy}>Create year</DmButton>
        </div>
      </div>
    </div>
  );
}

/* ================= edit year ================= */
function EditYearDialog({ year, onClose, onDone }: { year: Year; onClose: () => void; onDone: () => void }) {
  const { toast } = useToast();
  const [name, setName] = React.useState(year.name);
  const [startDate, setStartDate] = React.useState(year.startDate.slice(0, 10));
  const [endDate, setEndDate] = React.useState(year.endDate.slice(0, 10));
  const [busy, setBusy] = React.useState(false);

  async function save() {
    setBusy(true);
    try {
      if (name !== year.name) {
        await api("/api/dm/years", { method: "PATCH", body: JSON.stringify({ id: year.id, action: "rename", name }) });
      }
      if (startDate !== year.startDate.slice(0, 10) || endDate !== year.endDate.slice(0, 10)) {
        await api("/api/dm/years", { method: "PATCH", body: JSON.stringify({ id: year.id, action: "dates", startDate, endDate }) });
      }
      toast({ title: "Year updated" });
      onDone();
    } catch (e) {
      toast({ title: "Could not save", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label={`Edit ${year.id}`}>
      <div className="dmc dmv--plum w-full max-w-[420px] !p-5" onClick={(e) => e.stopPropagation()}>
        <p className="dmv-title text-[17px] text-[color:var(--dmc-ink)]">Edit {year.id}</p>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="dmf-label" htmlFor="ey-name">Display name</label>
            <input id="ey-name" className="dmf" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className="dmf-label" htmlFor="ey-start">Starts</label>
            <input id="ey-start" className="dmf" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <label className="dmf-label" htmlFor="ey-end">Ends</label>
            <input id="ey-end" className="dmf" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <DmButton variant="ghost" icon={X} onClick={onClose}>Cancel</DmButton>
          <DmButton icon={Check} onClick={save} busy={busy}>Save</DmButton>
        </div>
      </div>
    </div>
  );
}
