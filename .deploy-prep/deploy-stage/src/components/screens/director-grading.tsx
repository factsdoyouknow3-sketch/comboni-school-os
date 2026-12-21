"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight, ChartSpline, Clock, Layers, Minus, Plus, RefreshCcw, Scale, ShieldAlert, Stamp, Target, X,
} from "lucide-react";
import { api } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  EmptyState, ErrorState, Pill, Pod, SkeletonBlock, ZoneScreen, fmtNum, fmtWhen,
} from "./director-kit";
import "./director-os.css";

/* ============================================================
   GRADING, RANKS & ATTENDANCE — zone plum. The Director-owned
   rule set every report card, gradebook and ranking reads.
   Band editor + pass line + late credit + tie-break, with a
   nothing-persisted delta preview before propagating live.
   The editor remounts (React key) whenever the server rules
   change, so local edits are never clobbered by refetches.
   Zero prose, micro-labels only, mobile-first 360px.
   ============================================================ */

type Band = { min: number; label: string };
type Rules = { passMark: number; bands: Band[]; lateCredit: number; rankTieBreak: "roll" | "none" };

type ConductTier = { key: string; label: string; weight: number };
type ConductRules = { startingScore: number; tiers: ConductTier[] };
type ConductConfigData = { rules: ConductRules; defaults: ConductRules; updatedAt: string | null; customized: boolean };

type GradingData = { rules: Rules; defaults: Rules; updatedAt: string | null; customized: boolean };

type PreviewData = {
  studentsCounted: number;
  changedStudents: number;
  passMarkBefore: number;
  passMarkAfter: number;
  failingBefore: number;
  failingAfter: number;
  perSection: { section: string; before: Record<string, number>; after: Record<string, number> }[];
};

const STEP = 5;
const PASS_PRESETS = [40, 45, 50, 55, 60];
const LATE_PRESETS = [0, 0.25, 0.5, 0.75, 1];
const MAX_BANDS = 8;

/* ---------- pure helpers ---------- */
const sortBands = (bands: Band[]): Band[] => [...bands].sort((a, b) => b.min - a.min);
const cloneRules = (r: Rules): Rules => ({ ...r, bands: r.bands.map((b) => ({ ...b })) });
const rulesKey = (r: Rules): string =>
  JSON.stringify({ ...r, bands: sortBands(r.bands).map((b) => `${Math.round(b.min)}|${b.label.trim()}`) });
const bandCode = (label: string): string => (label.split(/[\s—–-]/)[0] || "?").slice(0, 4);

/** Compact per-section band deltas: "B 4→6" only where the count moves. */
function bandDeltas(before: Record<string, number>, after: Record<string, number>) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((k) => (before[k] ?? 0) !== (after[k] ?? 0))
    .map((k) => ({ code: bandCode(k), b: before[k] ?? 0, a: after[k] ?? 0 }));
}

/* ---------- bottom sheet (portaled, plum clay, hydration-safe) ---------- */
const subscribeNoop = () => () => {};
function useMounted(): boolean {
  return React.useSyncExternalStore(subscribeNoop, () => true, () => false);
}

function PlumSheet({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const mounted = useMounted();
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="Rule change preview">
      <button type="button" aria-label="Close preview" onClick={onClose} className="absolute inset-0 h-full w-full bg-black/55" />
      <div className="dx-root dx-z--plum absolute inset-x-0 bottom-0 w-full">
        <div className="dx-clay dx-clay--hero mx-auto flex max-h-[86vh] w-full max-w-[560px] flex-col gap-3 overflow-y-auto rounded-t-[30px] p-4 pb-[calc(16px+env(safe-area-inset-bottom))] sm:p-5">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function DirectorGrading() {
  const { data, isLoading, isError, refetch } = useQuery<GradingData>({
    queryKey: ["director-grading"],
    queryFn: () => api<GradingData>("/api/admin/grading"),
    staleTime: 15_000,
  });

  /* the editor remounts when the server rule set itself changes */
  const serverKey = data ? rulesKey(data.rules) : "";

  return (
    <ZoneScreen
      zone="plum"
      overline="Director · Rules"
      title="Grading, Ranks & Attendance"
      icon={ChartSpline}
      pills={
        <>
          <Pill dot tone={data?.customized ? "ok" : "zone"}>{data?.customized ? "customized" : "default rules"}</Pill>
          {data && <Pill>updated {fmtWhen(data.updatedAt)}</Pill>}
        </>
      }
    >
      {isLoading && (
        <>
          <SkeletonBlock className="h-44" />
          <SkeletonBlock className="h-24" />
        </>
      )}
      {isError && <ErrorState onRetry={() => refetch()} />}
      {data && <GradingEditor key={serverKey} rules={data.rules} />}
      <ConductSeverityEditor />
    </ZoneScreen>
  );
}

/* ================================================================== */
/* CONDUCT SEVERITY — the discipline weights (score = starting − sum) */
/* ================================================================== */
function ConductSeverityEditor() {
  const { data, isLoading, isError, refetch } = useQuery<ConductConfigData>({
    queryKey: ["conduct-config"],
    queryFn: () => api<ConductConfigData>("/api/admin/conduct/config"),
    staleTime: 15_000,
  });
  const serverKey = data ? JSON.stringify(data.rules) : "";

  if (isLoading) return <SkeletonBlock className="h-40" />;
  if (isError) return <ErrorState onRetry={() => refetch()} />;
  if (!data) return null;
  return <ConductEditorInner key={serverKey} rules={data.rules} />;
}

function ConductEditorInner({ rules }: { rules: ConductRules }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [working, setWorking] = React.useState<ConductRules>(() => ({
    startingScore: rules.startingScore,
    tiers: rules.tiers.map((t) => ({ ...t })),
  }));

  const dirty = JSON.stringify(working) !== JSON.stringify(rules);
  const loadedKeys = new Map(rules.tiers.map((t) => [t.key, t.weight]));
  const iconPod = "shrink-0 !min-h-[44px] !min-w-[44px] !px-2 !gap-0";

  const saveMut = useMutation({
    mutationFn: (next: ConductRules) =>
      api<{ rules: ConductRules }>("/api/admin/conduct/config", { method: "PUT", body: JSON.stringify(next) }),
    onSuccess: () => {
      toast({ title: "Conduct weights live", description: "Report cards and School Pulse now read the new severity ladder." });
      qc.invalidateQueries();
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const bumpWeight = (i: number, d: number) =>
    setWorking((w) => ({ ...w, tiers: w.tiers.map((t, j) => (j === i ? { ...t, weight: Math.min(50, Math.max(0, t.weight + d)) } : t)) }));
  const setLabel = (i: number, label: string) =>
    setWorking((w) => ({ ...w, tiers: w.tiers.map((t, j) => (j === i ? { ...t, label } : t)) }));
  const removeTier = (i: number) =>
    setWorking((w) => (w.tiers.length > 2 ? { ...w, tiers: w.tiers.filter((_, j) => j !== i) } : w));
  const addTier = () =>
    setWorking((w) => {
      if (w.tiers.length >= 6) return w;
      const n = w.tiers.length + 1;
      return { ...w, tiers: [...w.tiers, { key: `LEVEL${n}`, label: `Level ${n}`, weight: Math.max(1, (w.tiers[w.tiers.length - 1]?.weight ?? 5) + 5) }] };
    });

  return (
    <section className="dx-clay p-4 sm:p-5" aria-label="Conduct severity weights">
      <div className="flex items-center gap-3">
        <span className="dx-gem dx-gem--sm">
          <ShieldAlert className="h-4 w-4" strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-extrabold text-[color:var(--zx-ink)]">Conduct severity</p>
          <p className="text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">score = {working.startingScore} − active tick weights</p>
        </div>
        <Pill className="dx-num">{working.tiers.length}/6</Pill>
      </div>

      <div className="mt-3 space-y-1.5">
        {working.tiers.map((t, i) => {
          const loaded = loadedKeys.get(t.key);
          const rowDirty = loaded === undefined || loaded !== t.weight || rules.tiers[i]?.label !== t.label;
          return (
            <div key={t.key} className="relative rounded-2xl">
              {rowDirty && <span className="dx-dirty" aria-hidden />}
              <div className="flex items-center gap-1.5">
                <Pod label="" icon={Minus} title={`Lower ${t.label} weight`} className={iconPod} onClick={() => bumpWeight(i, -1)} disabled={t.weight <= 0} />
                <div className="min-w-0 flex-1 text-center">
                  <b className="dx-num block text-[22px] leading-none text-[color:var(--zx-ink)]">−{t.weight}</b>
                  <span className="block text-[9px] font-bold uppercase tracking-[0.12em] text-[color:var(--dx-ink-2)]">{t.key}</span>
                </div>
                <Pod label="" icon={Plus} title={`Raise ${t.label} weight`} className={iconPod} onClick={() => bumpWeight(i, 1)} disabled={t.weight >= 50} />
                <Pod label="" icon={X} soft title="Remove tier" className={iconPod} onClick={() => removeTier(i)} disabled={working.tiers.length <= 2} />
              </div>
              <input
                className="dx-input mt-1.5 w-full !py-2.5 !text-[13px]"
                value={t.label}
                maxLength={18}
                placeholder="Tier label"
                aria-label={`${t.key} label`}
                onChange={(e) => setLabel(i, e.target.value)}
              />
            </div>
          );
        })}
        <Pod label="Add severity tier" icon={Plus} soft className="w-full" onClick={addTier} disabled={working.tiers.length >= 6} />
      </div>

      <div className="mt-3">
        <Pod
          label="Save conduct weights"
          icon={Stamp}
          className="w-full"
          state={saveMut.isPending ? "saving" : dirty ? "idle" : "synced"}
          disabled={!dirty}
          onClick={() => saveMut.mutate(working)}
        />
      </div>
    </section>
  );
}

/* ================================================================== */
/* THE EDITOR — working copy vs the loaded rule snapshot              */
/* ================================================================== */
function GradingEditor({ rules }: { rules: Rules }) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [working, setWorking] = React.useState<Rules>(() => cloneRules(rules));
  const [sheetOpen, setSheetOpen] = React.useState(false);

  const loaded = sortBands(rules.bands);
  const dirty = rulesKey(working) !== rulesKey(rules);

  /* preview only while the delta sheet is open */
  const workingKey = rulesKey(working);
  const preview = useQuery<PreviewData>({
    queryKey: ["director-grading", "preview", workingKey],
    queryFn: () =>
      api<PreviewData>("/api/admin/grading/preview", { method: "POST", body: JSON.stringify(working) }),
    enabled: sheetOpen,
    staleTime: 0,
  });

  const applyMut = useMutation({
    mutationFn: (next: Rules) =>
      api<{ rules: Rules }>("/api/admin/grading", { method: "PUT", body: JSON.stringify(next) }),
    onSuccess: () => {
      toast({ title: "Rules live", description: "Every report card now renders the new bands." });
      setSheetOpen(false);
      qc.invalidateQueries();
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  /* ---------- working-copy editors ---------- */
  const patch = (p: Partial<Rules>) => setWorking((w) => ({ ...w, ...p }));
  const bumpMin = (i: number, d: number) =>
    setWorking((w) => ({ ...w, bands: sortBands(w.bands.map((b, j) => (j === i ? { ...b, min: Math.min(100, Math.max(0, b.min + d)) } : b))) }));
  const setLabel = (i: number, label: string) =>
    setWorking((w) => ({ ...w, bands: w.bands.map((b, j) => (j === i ? { ...b, label } : b)) }));
  const removeBand = (i: number) =>
    setWorking((w) => (w.bands.length > 2 ? { ...w, bands: w.bands.filter((_, j) => j !== i) } : w));
  const addBand = () =>
    setWorking((w) => {
      if (w.bands.length >= MAX_BANDS) return w;
      const used = new Set(w.bands.map((b) => b.min));
      let min = STEP;
      while (used.has(min) && min < 100) min += STEP;
      return { ...w, bands: sortBands([...w.bands, { min: Math.min(min, 100), label: "New band" }]) };
    });
  const bumpPass = (d: number) =>
    setWorking((w) => ({ ...w, passMark: Math.min(100, Math.max(0, w.passMark + d)) }));

  const pv = preview.data;
  const iconPod = "shrink-0 !min-h-[44px] !min-w-[44px] !px-2 !gap-0";

  return (
    <>
      {/* ---------- band editor ---------- */}
      <section className="dx-clay p-4 sm:p-5" aria-label="Grade bands">
        <div className="flex items-center gap-3">
          <span className="dx-gem dx-gem--sm">
            <Layers className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-extrabold text-[color:var(--zx-ink)]">Grade bands</p>
            <p className="text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">first band the average clears wins</p>
          </div>
          <Pill className="dx-num">{working.bands.length}/{MAX_BANDS}</Pill>
        </div>

        <div className="mt-3 space-y-1.5">
          {sortBands(working.bands).map((b, i) => {
            const lb = loaded[i];
            const rowDirty = !lb || lb.min !== b.min || lb.label !== b.label;
            return (
              <div key={i} className="relative rounded-2xl">
                {rowDirty && <span className="dx-dirty" aria-hidden />}
                <div className="flex items-center gap-1.5">
                  <Pod label="" icon={Minus} title="Lower threshold 5" className={iconPod} onClick={() => bumpMin(i, -STEP)} disabled={b.min <= 0} />
                  <div className="min-w-0 flex-1 text-center">
                    <b className="dx-num block text-[22px] leading-none text-[color:var(--zx-ink)]">{b.min}</b>
                    <span className="block text-[9px] font-bold uppercase tracking-[0.12em] text-[color:var(--dx-ink-2)]">min ≥</span>
                  </div>
                  <Pod label="" icon={Plus} title="Raise threshold 5" className={iconPod} onClick={() => bumpMin(i, STEP)} disabled={b.min >= 100} />
                  <Pod label="" icon={X} soft title="Remove band" className={iconPod} onClick={() => removeBand(i)} disabled={working.bands.length <= 2} />
                </div>
                <input
                  className="dx-input mt-1.5 w-full !py-2.5 !text-[13px]"
                  value={b.label}
                  maxLength={40}
                  placeholder="Band label"
                  aria-label={`Band ${i + 1} label`}
                  onChange={(e) => setLabel(i, e.target.value)}
                />
              </div>
            );
          })}
          <Pod label="Add band" icon={Plus} soft className="w-full" onClick={addBand} disabled={working.bands.length >= MAX_BANDS} />
        </div>
      </section>

      {/* ---------- pass mark ---------- */}
      <section className="dx-clay dx-clay--sq p-4 sm:p-5" aria-label="Pass mark">
        <div className="flex items-center gap-3">
          <span className="dx-gem dx-gem--sm">
            <Target className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-extrabold text-[color:var(--zx-ink)]">Pass mark</p>
            <p className="text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">E floor / report card pass line</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Pod label="" icon={Minus} title="Lower pass mark" className={iconPod} onClick={() => bumpPass(-STEP)} disabled={working.passMark <= 0} />
            <b className="dx-num w-[52px] text-center text-[24px] leading-none text-[color:var(--zx-ink)]">{working.passMark}</b>
            <Pod label="" icon={Plus} title="Raise pass mark" className={iconPod} onClick={() => bumpPass(STEP)} disabled={working.passMark >= 100} />
          </div>
        </div>
        <div className="dx-seg mt-3 w-full">
          {PASS_PRESETS.map((p) => (
            <button key={p} className={cn("flex-1 !px-1.5", working.passMark === p && "dx-on")} onClick={() => patch({ passMark: p })}>
              {p}
            </button>
          ))}
        </div>
      </section>

      {/* ---------- attendance late credit ---------- */}
      <section className="dx-clay dx-clay--sq p-4 sm:p-5" aria-label="Late day credit">
        <div className="flex items-center gap-3">
          <span className="dx-gem dx-gem--sm">
            <Clock className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-extrabold text-[color:var(--zx-ink)]">Late day credit</p>
            <p className="text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">how much a LATE day counts toward the attendance rate</p>
          </div>
        </div>
        <div className="dx-seg mt-3 w-full">
          {LATE_PRESETS.map((v) => (
            <button key={v} className={cn("flex-1 !px-1", working.lateCredit === v && "dx-on")} onClick={() => patch({ lateCredit: v })}>
              {Math.round(v * 100)}%
            </button>
          ))}
        </div>
      </section>

      {/* ---------- rank tie-break ---------- */}
      <section className="dx-glass p-4 sm:p-5" aria-label="Rank tie-break">
        <div className="flex items-center gap-3">
          <span className="dx-gem dx-gem--sm">
            <Scale className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-extrabold text-[color:var(--zx-ink)]">Rank tie-break</p>
            <p className="text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">how equal averages are ordered</p>
          </div>
        </div>
        <div className="dx-seg mt-3 w-full">
          <button className={cn("flex-1 !px-1 !text-[11px]", working.rankTieBreak === "none" && "dx-on")} onClick={() => patch({ rankTieBreak: "none" })}>
            Ties by average only
          </button>
          <button className={cn("flex-1 !px-1 !text-[11px]", working.rankTieBreak === "roll" && "dx-on")} onClick={() => patch({ rankTieBreak: "roll" })}>
            Ties break by roll no
          </button>
        </div>
      </section>

      {/* ---------- propagate ---------- */}
      <Pod label="Recalculate & Propagate" icon={RefreshCcw} className="w-full sm:w-auto" onClick={() => setSheetOpen(true)} />

      {/* ---------- unsaved-changes float (sticky in flow, never fixed) ---------- */}
      {dirty && (
        <div className="pointer-events-none sticky bottom-2 z-30 flex justify-center" role="status">
          <span className="dx-pill dx-pill--warn !py-2 !pl-3.5 !pr-4 !text-[11.5px] !shadow-lg">
            <span className="dx-dirty !static" aria-hidden />
            Unsaved changes
          </span>
        </div>
      )}

      {/* ---------- delta preview sheet ---------- */}
      {sheetOpen && (
        <PlumSheet onClose={() => setSheetOpen(false)}>
          <div className="flex items-center gap-3">
            <span className="dx-gem dx-gem--sm">
              <RefreshCcw className="h-4 w-4" strokeWidth={2.2} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14.5px] font-extrabold text-[color:var(--zx-ink)]">Rule change preview</p>
              <p className="truncate text-[11px] font-semibold text-[color:var(--dx-ink-2)]">
                {pv ? `${fmtNum(pv.studentsCounted)} students read · nothing persisted` : "nothing persisted"}
              </p>
            </div>
            <Pod label="" icon={X} soft title="Close preview" className={iconPod} onClick={() => setSheetOpen(false)} />
          </div>

          {preview.isLoading && (
            <div className="space-y-2">
              <SkeletonBlock className="h-16" />
              <SkeletonBlock className="h-16" />
            </div>
          )}
          {preview.isError && <ErrorState onRetry={() => preview.refetch()} />}

          {pv && (
            <>
              <div className="dx-grid dx-grid--stats">
                <div>
                  <b className="dx-num block text-[26px] leading-none text-[color:var(--zx-ink)]">{fmtNum(pv.changedStudents)}</b>
                  <span className="mt-1 block text-[9.5px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">band moves</span>
                </div>
                <div>
                  <span className="flex items-center gap-1.5">
                    <b className="dx-num text-[22px] leading-none text-[color:var(--dx-ink)]">{fmtNum(pv.failingBefore)}</b>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[color:var(--zx)]" strokeWidth={2.4} />
                    <b className="dx-num text-[22px] leading-none text-[color:var(--zx-ink)]">{fmtNum(pv.failingAfter)}</b>
                  </span>
                  <span className="mt-1 block text-[9.5px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">below pass line</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="dx-pill dx-num">pass {pv.passMarkBefore} → {pv.passMarkAfter}</span>
                <span className="dx-pill dx-num">{fmtNum(pv.studentsCounted)} read</span>
              </div>

              <hr className="dx-hairline" />

              {pv.perSection.length === 0 ? (
                <EmptyState title="No students counted yet" hint="Publish assessments first" />
              ) : (
                <div className="dx-scroll space-y-1">
                  {pv.perSection.map((s) => {
                    const deltas = bandDeltas(s.before, s.after);
                    return (
                      <div key={s.section} className="flex min-h-[32px] items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-[12px] font-bold text-[color:var(--dx-ink)]">{s.section}</span>
                        {deltas.length > 0 ? (
                          <span className="flex shrink-0 flex-wrap justify-end gap-1">
                            {deltas.map((d) => (
                              <span
                                key={d.code}
                                className={cn("dx-pill dx-num !py-0.5 !text-[10px]", d.a > d.b ? "dx-pill--ok" : d.a < d.b ? "dx-pill--warn" : "")}
                              >
                                {d.code} {d.b}→{d.a}
                              </span>
                            ))}
                          </span>
                        ) : (
                          <span className="shrink-0 text-[10px] font-semibold text-[color:var(--dx-ink-2)]">no band moves</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <Pod
                label="Apply rules"
                icon={Stamp}
                className="w-full"
                state={applyMut.isPending ? "saving" : "idle"}
                onClick={() => applyMut.mutate(working)}
              />
            </>
          )}
        </PlumSheet>
      )}
    </>
  );
}
