"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive, ArchiveRestore, CalendarRange, Check, Flag, GraduationCap, History,
  Pencil, Play, Plus, Rocket, Sparkles, Users,
} from "lucide-react";
import { api } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import {
  fmtDate, fmtNum, fmtPct, TBtn, TCard, TChip, TConfirm, TDialog, TEmpty, TErr,
  TField, TGem, TIconBtn, TSkel, TStat, TScreen,
} from "./kit";

/* ============================================================
   DM4 YEARS — the calendar spine. Open, switch, re-date and
   archive years — and run the year-end promotion: atomic,
   audited, once per year.
   ============================================================ */

type YearRow = {
  id: string; name: string; startDate: string; endDate: string; isCurrent: boolean; archived: boolean;
  terms: { id: string; name: string; isCurrent: boolean; startDate: string; endDate: string }[];
  counts: { terms: number; enrollments: number; assignments: number; conduct: number };
};
type PromoPreview = {
  currentYear: { id: string; name: string; endDate: string };
  nextYear: { id: string; name: string };
  movements: {
    fromGrade: string; fromLevel: number; toGrade: string | null; toLevel: number | null; studentCount: number;
    sections: { from: string; to: string | null; isNew: boolean; roster: number }[];
  }[];
  graduates: { count: number; withDistinction: number; top: { id: string; fullName: string; average: number | null; sectionId: string }[] };
  carried: { assignments: number; timetableSlots: number; teachers: number };
  blockers: {
    unpublishedCount: number;
    unpublishedAssessments: { id: string; name: string; status: string; teacher: string; sectionLabel: string; subject: string; date: string }[];
    pendingRequests: number;
  };
  totals: { promoting: number; graduating: number; newSections: string[] };
};

export function Dm4Years({ focus }: { focus?: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(focus === "create");
  const [confirmSelect, setConfirmSelect] = useState<YearRow | null>(null);
  const [confirmArchive, setConfirmArchive] = useState<YearRow | null>(null);
  const [confirmRestore, setConfirmRestore] = useState<YearRow | null>(null);
  const [promoOpen, setPromoOpen] = useState(false);

  const q = useQuery<{ years: YearRow[] }>({
    queryKey: ["dm4-years"],
    queryFn: () => api<{ years: YearRow[] }>("/api/dm/years"),
    staleTime: 20_000,
  });

  const patch = useMutation({
    mutationFn: (v: { id: string; action: string; name?: string; startDate?: string; endDate?: string }) =>
      api("/api/dm/years", { method: "PATCH", body: JSON.stringify(v) }),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["dm4-years"] });
      qc.invalidateQueries({ queryKey: ["dm4-years-lite"] });
      qc.invalidateQueries({ queryKey: ["dm4-overview"] });
      toast({ title: "Year updated" });
      if (v.action === "select") qc.invalidateQueries();
    },
    onError: (e) => toast({ title: "Update failed", description: (e as Error).message, variant: "destructive" }),
  });

  const years = q.data?.years ?? [];
  const current = years.find((y) => y.isCurrent) ?? null;
  const live = years
    .filter((y) => !y.archived)
    .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.startDate.localeCompare(a.startDate));
  const archived = years.filter((y) => y.archived);

  return (
    <TScreen zone="amber" overline="Director Mode · School" title="Academic Years" icon={Flag}
      sub={current ? `${current.id} live · ends ${fmtDate(current.endDate)}` : undefined}
      pills={
        <>
          {current ? <TChip tone="ok" dot>{current.id} live</TChip> : <TChip tone="fix" dot>no current year</TChip>}
          <TChip tone="mute">{fmtNum(live.length)} open · {fmtNum(archived.length)} archived</TChip>
          <TBtn size="sm" icon={Plus} onClick={() => setCreateOpen(true)}>New year</TBtn>
        </>
      }
    >
      {/* ---------- promotion workspace ---------- */}
      <div className="tcard tcard--hero mt-4 p-5 sm:p-6 relative overflow-hidden">
        <span className="tv-blob" style={{ width: 320, height: 320, right: -80, top: -110 }} aria-hidden />
        <div className="relative flex flex-wrap items-center gap-4">
          <TGem icon={Rocket} />
          <div className="min-w-0 flex-1">
            <p className="tv-eyebrow">Year end</p>
            <p className="font-[800] font-bricolage text-[16px] leading-tight mt-0.5">Promotion workspace</p>
            <p className="tv-sub mt-1 max-w-[560px]">
              Rolls every student into the next grade, graduates Grade 12, carries classes and the timetable.
              Atomic, audited, once per year.
            </p>
          </div>
          <TBtn icon={Rocket} onClick={() => setPromoOpen(true)}>Run promotion</TBtn>
        </div>
      </div>

      {/* ---------- open years ---------- */}
      <div className="tv-sec">Open years</div>
      <div className="flex flex-col gap-3">
        {q.isLoading && Array.from({ length: 3 }).map((_, i) => <TSkel key={i} h={140} />)}
        {q.isError && <TErr msg={(q.error as Error).message} retry={() => q.refetch()} />}
        {!q.isLoading && !q.isError && live.length === 0 && (
          <TCard className="p-4">
            <TEmpty icon={Flag} cap="No open years" sub="Open the first academic year."
              action={<TBtn size="sm" icon={Plus} onClick={() => setCreateOpen(true)}>New year</TBtn>} />
          </TCard>
        )}
        {live.map((y) => (
          <YearCard key={y.id} y={y} busy={patch.isPending}
            onPatch={patch.mutate}
            onSelect={() => setConfirmSelect(y)}
            onArchive={() => setConfirmArchive(y)} />
        ))}
      </div>

      {/* ---------- archive ---------- */}
      {archived.length > 0 && (
        <>
          <div className="tv-sec">Archive</div>
          <TCard className="p-4">
            <div className="flex flex-col gap-1.5">
              {archived.map((y) => (
                <div key={y.id} className="trow !cursor-default">
                  <span className="tgem tgem--sm tgem--soft"><History className="h-[13px] w-[13px]" strokeWidth={2.2} /></span>
                  <span className="tv-num w-[74px] shrink-0 text-[13px] font-[700]">{y.id}</span>
                  <span className="tv-num hidden sm:block text-[10.5px] text-[var(--tv-ink-3)] truncate">
                    {fmtNum(y.counts.enrollments)} students{y.counts.assignments > 0 ? ` · ${fmtNum(y.counts.assignments)} lessons` : ""}
                  </span>
                  <span className="flex-1" />
                  <TBtn size="sm" variant="ghost" icon={ArchiveRestore} onClick={() => setConfirmRestore(y)}>Restore</TBtn>
                </div>
              ))}
            </div>
          </TCard>
        </>
      )}

      <p className="mt-5 text-center text-[10.5px] font-[600] text-[var(--tv-ink-3)]">
        Prior years keep every record — the promotion archives a rich snapshot per student.
      </p>

      {/* ---------- dialogs ---------- */}
      <CreateYearDialog open={createOpen} onOpenChange={setCreateOpen} years={years}
        onDone={() => qc.invalidateQueries({ queryKey: ["dm4-years"] })} />
      <PromotionDialog open={promoOpen} onOpenChange={setPromoOpen} />

      <TConfirm open={!!confirmSelect} onOpenChange={(v) => !v && setConfirmSelect(null)} busy={patch.isPending}
        icon={Play} title={`Switch the school to ${confirmSelect?.id ?? ""}?`}
        body="Every screen — rosters, results, analytics, conduct — will read this year. Nothing is lost; switch back any time."
        confirmLabel={`Switch to ${confirmSelect?.id ?? ""}`}
        onConfirm={() => { if (confirmSelect) patch.mutate({ id: confirmSelect.id, action: "select" }); setConfirmSelect(null); }} />
      <TConfirm open={!!confirmArchive} onOpenChange={(v) => !v && setConfirmArchive(null)} busy={patch.isPending} danger
        icon={Archive} title={`Archive ${confirmArchive?.id ?? ""}?`}
        body="It leaves the selectors with every record intact. Restore it any time."
        confirmLabel="Archive"
        onConfirm={() => { if (confirmArchive) patch.mutate({ id: confirmArchive.id, action: "archive" }); setConfirmArchive(null); }} />
      <TConfirm open={!!confirmRestore} onOpenChange={(v) => !v && setConfirmRestore(null)} busy={patch.isPending}
        icon={ArchiveRestore} title={`Restore ${confirmRestore?.id ?? ""}?`}
        body="It returns to the year selectors with all of its records."
        confirmLabel="Restore"
        onConfirm={() => { if (confirmRestore) patch.mutate({ id: confirmRestore.id, action: "restore" }); setConfirmRestore(null); }} />
    </TScreen>
  );
}

/* ================= one year card ================= */
function YearCard({ y, onPatch, onSelect, onArchive, busy }: {
  y: YearRow;
  onPatch: (v: { id: string; action: string; name?: string; startDate?: string; endDate?: string }) => void;
  onSelect: () => void;
  onArchive: () => void;
  busy: boolean;
}) {
  const [renameOpen, setRenameOpen] = useState(false);
  const [datesOpen, setDatesOpen] = useState(false);
  const [name, setName] = useState(y.name);
  const [startDate, setStartDate] = useState(y.startDate.slice(0, 10));
  const [endDate, setEndDate] = useState(y.endDate.slice(0, 10));

  return (
    <TCard className={y.isCurrent ? "p-5 tcard--hero" : "p-5"}>
      <div className="flex flex-wrap items-center gap-3">
        <TGem icon={CalendarRange} soft={!y.isCurrent} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="tv-num text-[20px] leading-none">{y.id}</p>
            {y.isCurrent && <TChip tone="ok" dot>current</TChip>}
          </div>
          <p className="tv-sub mt-1">{fmtDate(y.startDate)} → {fmtDate(y.endDate)} · {y.name}</p>
        </div>
        <div className="flex items-center gap-1.5">
          {!y.isCurrent && (
            <TBtn size="sm" icon={Play} busy={busy} onClick={onSelect} title={`Make ${y.id} the current year`}>Make current</TBtn>
          )}
          <TIconBtn icon={Pencil} title="Rename year" onClick={() => setRenameOpen(true)} />
          <TIconBtn icon={CalendarRange} title="Adjust dates" onClick={() => setDatesOpen(true)} />
          {!y.isCurrent && <TIconBtn icon={Archive} title="Archive year" onClick={onArchive} />}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {y.terms.map((t) => (
          <TChip key={t.id} tone={t.isCurrent ? "ok" : "mute"} dot={t.isCurrent} title={`${fmtDate(t.startDate)} → ${fmtDate(t.endDate)}`}>
            {t.name}
          </TChip>
        ))}
        <span className="flex-1" />
        <TChip tone="mute" title="Active students"><Users className="h-3 w-3" strokeWidth={2.4} />{fmtNum(y.counts.enrollments)} students</TChip>
        {y.counts.assignments > 0 && <TChip tone="mute" title="Teaching assignments">{fmtNum(y.counts.assignments)} lessons</TChip>}
        {y.counts.conduct > 0 && <TChip tone="warn">{fmtNum(y.counts.conduct)} ticks</TChip>}
      </div>

      <TDialog open={renameOpen} onOpenChange={setRenameOpen} icon={Check} zone="amber"
        title={`Rename ${y.id}`} sub="the display name only"
        footer={<>
          <TBtn variant="ghost" onClick={() => setRenameOpen(false)}>Cancel</TBtn>
          <TBtn icon={Check} disabled={!name.trim()} onClick={() => { onPatch({ id: y.id, action: "rename", name }); setRenameOpen(false); }}>Save</TBtn>
        </>}>
        <TField label="Display name" value={name} onChange={setName} placeholder={`${y.id} Academic Year`} />
      </TDialog>

      <TDialog open={datesOpen} onOpenChange={setDatesOpen} icon={CalendarRange} zone="amber"
        title={`Re-date ${y.id}`} sub="terms keep their own dates"
        footer={<>
          <TBtn variant="ghost" onClick={() => setDatesOpen(false)}>Cancel</TBtn>
          <TBtn icon={Check} disabled={!startDate || !endDate}
            onClick={() => { onPatch({ id: y.id, action: "dates", startDate, endDate }); setDatesOpen(false); }}>Save</TBtn>
        </>}>
        <div className="grid grid-cols-2 gap-3">
          <TField label="First day" type="date" value={startDate} onChange={setStartDate} />
          <TField label="Last day" type="date" value={endDate} onChange={setEndDate} />
        </div>
      </TDialog>
    </TCard>
  );
}

/* ================= create year ================= */
function CreateYearDialog({ open, onOpenChange, years, onDone }: {
  open: boolean; onOpenChange: (v: boolean) => void; years: YearRow[]; onDone: () => void;
}) {
  return (
    <TDialog open={open} onOpenChange={onOpenChange} icon={Sparkles} zone="amber"
      title="Open a new academic year" sub="two semesters auto-created">
      {open && <CreateYearForm years={years} onClose={() => onOpenChange(false)} onDone={onDone} />}
    </TDialog>
  );
}

function CreateYearForm({ years, onClose, onDone }: { years: YearRow[]; onClose: () => void; onDone: () => void }) {
  const { toast } = useToast();
  const guess = useMemo(() => {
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

  const [startDate, setStartDate] = useState(guess.start);
  const [endDate, setEndDate] = useState(guess.end);
  const [name, setName] = useState("");
  const [makeCurrent, setMakeCurrent] = useState(false);
  const [carryFrom, setCarryFrom] = useState(guess.carry);
  const [made, setMade] = useState<{ id: string; carried: number } | null>(null);

  const create = useMutation({
    mutationFn: () =>
      api<{ id: string; carried: number }>("/api/dm/years", {
        method: "POST",
        body: JSON.stringify({
          startDate, endDate,
          ...(name.trim() ? { name: name.trim() } : {}),
          makeCurrent,
          ...(carryFrom ? { carryFrom } : {}),
        }),
      }),
    onSuccess: (res) => {
      setMade(res);
      onDone();
      toast({
        title: `${res.id} opened`,
        description: res.carried ? `${res.carried} students carried forward.` : "Two semesters created.",
      });
    },
    onError: (e) => toast({ title: "Could not create year", description: (e as Error).message, variant: "destructive" }),
  });

  return (
    <div className="flex flex-col gap-3">
      {made ? (
        <div className="tcard p-4 flex items-center gap-3">
          <TGem icon={Check} sm />
          <div className="min-w-0">
            <p className="font-[800] font-bricolage text-[14px]">{made.id} opened</p>
            <p className="tv-sub">{made.carried} students carried — same grade and class; promote them at year end.</p>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <TField label="First day" type="date" value={startDate} onChange={setStartDate} />
            <TField label="Last day" type="date" value={endDate} onChange={setEndDate} />
          </div>
          <p className="text-[10.5px] font-[600] text-[var(--tv-ink-3)]">
            The id (e.g. 2027/28) and two semesters are generated from the dates.
          </p>
          <TField label="Display name (optional)" value={name} onChange={setName} placeholder="2027/28 Academic Year" />
          <label className="flex items-center gap-2.5 px-3.5 rounded-[12px] cursor-pointer select-none"
            style={{ background: "var(--z-soft)", minHeight: 38 }}>
            <input type="checkbox" checked={makeCurrent} onChange={(e) => setMakeCurrent(e.target.checked)}
              className="h-4 w-4" style={{ accentColor: "var(--z)" }} />
            <span className="text-[12px] font-[700]">Make it the current year immediately</span>
          </label>
          <div>
            <TField label="Carry students forward from" type="select" value={carryFrom} onChange={setCarryFrom}
              options={[{ value: "", label: "Start empty" },
                ...years.filter((y) => !y.archived).map((y) => ({ value: y.id, label: `${y.id} · ${y.counts.enrollments} students` }))]} />
            <p className="mt-1 text-[10.5px] font-[600] text-[var(--tv-ink-3)]">
              Carried students keep their grade and class — promotion moves them up afterwards.
            </p>
          </div>
        </>
      )}
      <div className="flex justify-end gap-2">
        {made ? (
          <TBtn onClick={onClose}>Done</TBtn>
        ) : (
          <>
            <TBtn variant="ghost" onClick={onClose}>Cancel</TBtn>
            <TBtn icon={Sparkles} busy={create.isPending} disabled={!startDate || !endDate} onClick={() => create.mutate()}>
              Create year
            </TBtn>
          </>
        )}
      </div>
    </div>
  );
}

/* ================= promotion workspace ================= */
function PromotionDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const pv = useQuery<PromoPreview>({
    queryKey: ["dm4-promotion-preview"],
    queryFn: () => api<PromoPreview>("/api/admin/promotion/preview"),
    enabled: open,
    retry: false,
    refetchOnWindowFocus: false,
  });

  return (
    <TDialog open={open} onOpenChange={onOpenChange} icon={Rocket} zone="amber" size="lg"
      title={pv.data ? `${pv.data.currentYear.id} → ${pv.data.nextYear.id}` : "Year-end promotion"}
      sub={pv.data ? `${fmtNum(pv.data.totals.promoting)} students move up · atomic, audited, once per year` : "the dry run loads first"}>
      {pv.isLoading ? (
        <div className="flex flex-col gap-2">{Array.from({ length: 5 }).map((_, i) => <TSkel key={i} h={62} />)}</div>
      ) : pv.isError ? (
        <TErr msg={(pv.error as Error).message} retry={() => pv.refetch()} cap="Preview failed" />
      ) : pv.data ? (
        <PromoBody data={pv.data} onClose={() => onOpenChange(false)} />
      ) : null}
    </TDialog>
  );
}

function PromoBody({ data: d, onClose }: { data: PromoPreview; onClose: () => void }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [ack, setAck] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const needAck = d.blockers.unpublishedCount > 0;
  const ready = confirmText.trim() === "PROMOTE" && (!needAck || ack);

  const run = useMutation({
    mutationFn: () =>
      api<{ promotedTo: string; promoted: number; graduated: number; archivedOther: number; newSections: string[]; snapshotsWritten: number }>(
        "/api/admin/promotion/execute", {
          method: "POST",
          body: JSON.stringify({
            confirm: "PROMOTE",
            expectedCurrentYear: d.currentYear.id,
            ...(needAck && ack ? { acknowledgeUnpublished: true } : {}),
          }),
        }),
    onSuccess: (res) => {
      toast({
        title: `The school is now in ${res.promotedTo}`,
        description: `${res.promoted} promoted · ${res.graduated} graduated · ${res.snapshotsWritten} snapshots written.`,
      });
      qc.invalidateQueries({ queryKey: ["dm4-years"] });
      qc.invalidateQueries({ queryKey: ["dm4-years-lite"] });
      qc.invalidateQueries({ queryKey: ["dm4-overview"] });
      onClose();
    },
    onError: (e) => toast({ title: "Promotion refused", description: (e as Error).message, variant: "destructive" }),
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-2">
        <TStat icon={Users} label="Promoting" value={fmtNum(d.totals.promoting)} />
        <TStat icon={GraduationCap} label="Graduating" value={fmtNum(d.totals.graduating)} />
        <TStat icon={Sparkles} label="New classes" value={fmtNum(d.totals.newSections.length)} />
      </div>

      <div>
        <p className="font-[800] font-bricolage text-[13px] mb-1.5">Movements</p>
        <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto tv-scroll pr-1">
          {d.movements.map((m) => (
            <div key={m.fromGrade} className="trow !cursor-default">
              <span className="tv-num w-[86px] shrink-0 text-[12.5px] font-[700]">
                G{m.fromLevel} → {m.toLevel ? `G${m.toLevel}` : "grad."}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11px] font-[600] text-[var(--tv-ink-2)]">
                  {m.sections.map((s) => `${s.from} → ${s.to ?? "graduate"}`).join("  ·  ")}
                </span>
                <span className="block text-[9.5px] font-[600] text-[var(--tv-ink-3)]">{m.studentCount} students</span>
              </span>
              {m.sections.filter((s) => s.isNew).length > 0 && (
                <TChip tone="warn" dot>{m.sections.filter((s) => s.isNew).length} new</TChip>
              )}
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="flex flex-wrap gap-1.5 mb-1.5">
          <TChip tone="ok" dot>{d.graduates.count} graduating</TChip>
          <TChip tone="info">{d.graduates.withDistinction} with distinction</TChip>
        </div>
        {d.graduates.top.length > 0 && (
          <div className="flex flex-col gap-1">
            {d.graduates.top.map((g, i) => (
              <div key={g.id} className="trow !cursor-default">
                <span className="tv-num w-5 text-center text-[11px] text-[var(--tv-ink-3)]">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-[12px] font-[700]">{g.fullName}</span>
                <span className="tv-num text-[12px]" style={{ color: "var(--z)" }}>
                  {g.average != null ? fmtPct(g.average) : "—"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        <TChip tone="mute">carried · {fmtNum(d.carried.assignments)} assignments</TChip>
        <TChip tone="mute">{fmtNum(d.carried.timetableSlots)} timetable slots</TChip>
        <TChip tone="mute">{fmtNum(d.carried.teachers)} teachers</TChip>
      </div>

      {needAck && (
        <div>
          <div className="flex flex-wrap gap-1.5 mb-1.5">
            <TChip tone="fix" dot>{d.blockers.unpublishedCount} unpublished assessments</TChip>
          </div>
          <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto tv-scroll pr-1 mb-2">
            {d.blockers.unpublishedAssessments.map((a) => (
              <div key={a.id} className="trow !cursor-default">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-[700]">{a.name}</span>
                  <span className="block truncate text-[10px] text-[var(--tv-ink-3)]">{a.teacher} · {a.sectionLabel} · {a.subject}</span>
                </span>
                <TChip tone="warn">{a.status.toLowerCase()}</TChip>
              </div>
            ))}
          </div>
          <label className="flex items-center gap-2.5 px-3.5 py-2 rounded-[12px] cursor-pointer select-none" style={{ background: "var(--z-soft)" }}>
            <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)}
              className="h-4 w-4" style={{ accentColor: "var(--z)" }} />
            <span className="text-[12px] font-[700]">Acknowledge unpublished work and proceed</span>
          </label>
        </div>
      )}
      {d.blockers.pendingRequests > 0 && (
        <TChip tone="warn" dot>{d.blockers.pendingRequests} pending requests carry over</TChip>
      )}

      <div>
        <TField label="Confirmation" value={confirmText} onChange={setConfirmText} placeholder="Type PROMOTE" hint="the school flips years the moment you execute" />
      </div>
      <div className="flex justify-end gap-2">
        <TBtn variant="ghost" onClick={onClose}>Cancel</TBtn>
        <TBtn icon={Rocket} busy={run.isPending} disabled={!ready} onClick={() => run.mutate()}>Execute</TBtn>
      </div>
    </div>
  );
}
