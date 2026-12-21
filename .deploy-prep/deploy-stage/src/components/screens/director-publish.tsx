"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronRight, ClipboardCheck, Download, FileSpreadsheet, Lock, RefreshCcw, Stamp, Unlock,
} from "lucide-react";
import { api, useNav, type Module } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  EmptyState, ErrorState, Pill, Pod, SkeletonBlock, ZoneScreen, fmtNum, fmtWhen, useRefreshAll,
} from "./director-kit";
import "./director-os.css";

/* ============================================================
   PUBLISH, PRINT & SYNC — zone navy with gold trim. The ship
   desk: pre-flight readiness, the fix-now checklist, the
   semester seal desk, a verified CSV export + stamp, and the
   one-pod sync-everything action. Zero prose, 360px-first.
   ============================================================ */

type Check = {
  id: string; label: string; status: "ok" | "warn" | "fix"; count: number;
  detail: string; fixModule?: string;
};
type PreflightData = {
  yearId: string;
  term: { id: string; name: string; isCurrent: boolean } | null;
  ready: boolean;
  openItems: number;
  checks: Check[];
  stats: { sections: number; classesWithSubjects: number; students: number; sealed: number; withResults: number };
  serverTime: string;
};
type HomeLite = {
  pulse: { pendingSyncs: number };
  pending: { unpublishedAssessments: number; unfinishedSignoffs: number };
};
type Assignment = {
  assignmentId: string; sectionId: string; sectionLabel: string; gradeLevel: number;
  subject: { id: string; name: string; code: string; color: string; icon: string };
  teacher: string | null; teacherId: string | null;
  finished: boolean; finishedAt: string | null; hasPublishedResults: boolean;
};
type CompletionData = { termId: string; assignments: Assignment[] };

/** gold trim for the navy world — gem/pod/pill re-shade for free. */
const goldStyle = { ["--zx" as string]: "#d97706", ["--zx-deep" as string]: "#9a5d07" } as React.CSSProperties;

function StatCell({ value, label }: { value: string; label: string }) {
  return (
    <div className="min-w-0">
      <b className="dx-num block truncate text-[20px] leading-none text-[color:var(--zx-ink)]">{value}</b>
      <span className="mt-1 block truncate text-[9.5px] font-bold uppercase tracking-[0.14em] text-[color:var(--dx-ink-2)]">{label}</span>
    </div>
  );
}

export function DirectorPublish({ focus }: { focus?: string }) {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const refreshAll = useRefreshAll();
  const [syncing, setSyncing] = React.useState(false);

  const preQ = useQuery<PreflightData>({
    queryKey: ["director-publish", "preflight"],
    queryFn: () => api<PreflightData>("/api/admin/preflight"),
    staleTime: 10_000,
  });
  const homeQ = useQuery<HomeLite>({
    queryKey: ["director-home"],
    queryFn: () => api<HomeLite>("/api/admin/home"),
    staleTime: 10_000,
  });
  const sealListQ = useQuery<CompletionData>({
    queryKey: ["director-publish", "term-completion"],
    queryFn: () => api<CompletionData>("/api/admin/term-completion"),
    staleTime: 10_000,
  });

  const sealMut = useMutation({
    mutationFn: (v: { assignmentId: string; sealed: boolean }) =>
      api<{ done: boolean; sealed: boolean }>("/api/admin/term-completion", { method: "PATCH", body: JSON.stringify(v) }),
    onSuccess: (_r, v) => {
      toast({
        title: v.sealed ? "Semester sealed" : "Seal lifted",
        description: v.sealed ? "The subject's term results are locked for printing." : "The subject's results can be finished again.",
      });
      qc.invalidateQueries();
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  async function syncNow() {
    setSyncing(true);
    try {
      await refreshAll();
      await Promise.all([preQ.refetch(), homeQ.refetch(), sealListQ.refetch()]);
      toast({ title: "All surfaces re-synced", description: "Readiness, seals and the stamp now read live school state." });
    } catch (e) {
      toast({ title: "Failed", description: (e as Error).message });
    } finally {
      setSyncing(false);
    }
  }

  /* focus=preflight → bring the readiness strip into view + glow once */
  const heroRef = React.useRef<HTMLDivElement | null>(null);
  const [glow, setGlow] = React.useState(focus === "preflight");
  React.useEffect(() => {
    if (focus !== "preflight") return;
    heroRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    const t = window.setTimeout(() => setGlow(false), 2600);
    return () => window.clearTimeout(t);
  }, [focus]);

  const pre = preQ.data;
  const iconPod = "shrink-0 !min-h-[44px] !min-w-[44px] !px-2 !gap-0";
  const sealRows = (sealListQ.data?.assignments ?? [])
    .filter((a) => a.hasPublishedResults)
    .sort((a, b) => a.sectionLabel.localeCompare(b.sectionLabel) || a.subject.name.localeCompare(b.subject.name));

  return (
    <ZoneScreen
      zone="navy"
      overline="Director · Ship"
      title="Publish, Print & Sync"
      icon={Stamp}
      pills={
        <>
          {pre?.term && <Pill dot>{pre.term.name}</Pill>}
          {homeQ.data && (
            <Pill tone={homeQ.data.pulse.pendingSyncs > 0 ? "warn" : "ok"} dot>
              {homeQ.data.pulse.pendingSyncs > 0 ? `${homeQ.data.pulse.pendingSyncs} pending syncs` : "all synced"}
            </Pill>
          )}
        </>
      }
    >
      {preQ.isLoading && (
        <>
          <SkeletonBlock className="h-28" />
          <SkeletonBlock className="h-40" />
          <SkeletonBlock className="h-40" />
        </>
      )}
      {preQ.isError && <ErrorState onRetry={() => preQ.refetch()} />}

      {pre && (
        <>
          {/* ---------- readiness strip ---------- */}
          <section
            ref={heroRef}
            className={cn("dx-clay dx-clay--hero dx-sheen p-4 sm:p-5", glow && "ring-4 ring-[#d97706]/60 ring-offset-2")}
            aria-label="Readiness"
          >
            <div className="flex items-center gap-3.5">
              <span className="dx-gem dx-gem--lg" style={goldStyle}>
                <Stamp className="h-[25px] w-[25px]" strokeWidth={2} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="dx-overline">Publish pre-flight</p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {pre.ready ? <Pill tone="ok" dot>READY</Pill> : <Pill tone="warn" dot>{pre.openItems} open</Pill>}
                  {pre.term && <Pill>{pre.term.name}</Pill>}
                </div>
              </div>
              {homeQ.data && (
                <div className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
                  <Pill className="dx-num">{homeQ.data.pending.unpublishedAssessments} unpublished</Pill>
                  <Pill className="dx-num">{homeQ.data.pending.unfinishedSignoffs} signoffs due</Pill>
                </div>
              )}
            </div>
            <div className="dx-grid dx-grid--stats mt-3">
              <StatCell value={fmtNum(pre.stats.sections)} label="Classes" />
              <StatCell value={fmtNum(pre.stats.classesWithSubjects)} label="Subjects" />
              <StatCell value={fmtNum(pre.stats.students)} label="Students" />
              <StatCell value={`${pre.stats.sealed}/${pre.stats.withResults}`} label="Sealed" />
            </div>
          </section>

          {/* ---------- checklist ---------- */}
          <section className="dx-clay p-4 sm:p-5" aria-label="Pre-flight checklist">
            <div className="flex items-center gap-3">
              <span className="dx-gem dx-gem--sm">
                <ClipboardCheck className="h-4 w-4" strokeWidth={2.2} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-extrabold text-[color:var(--zx-ink)]">Pre-flight checklist</p>
                <p className="text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">tap a row to jump to its fix desk</p>
              </div>
            </div>

            <div className="mt-2">
              {pre.checks.map((c, i) => (
                <React.Fragment key={c.id}>
                  {i > 0 && <hr className="dx-hairline" />}
                  <button
                    type="button"
                    onClick={() => c.fixModule && nav.navigate(c.fixModule as Module)}
                    className="flex min-h-[48px] w-full items-center gap-2.5 py-2 text-left dx-press disabled:cursor-default"
                    disabled={!c.fixModule}
                  >
                    <Pill tone={c.status} dot>{c.status}</Pill>
                    <span className="min-w-0 flex-1">
                      <span className="flex min-w-0 items-baseline gap-1.5">
                        <span className="min-w-0 truncate text-[12.5px] font-extrabold text-[color:var(--dx-ink)]">{c.label}</span>
                        <b className="dx-num shrink-0 text-[13px] font-extrabold text-[color:var(--zx-ink)]">{fmtNum(c.count)}</b>
                      </span>
                      <span className="block truncate text-[10.5px] font-medium text-[color:var(--dx-ink-2)]" title={c.detail}>{c.detail}</span>
                    </span>
                    {c.fixModule && (
                      <span className="dx-pill dx-press shrink-0 !min-h-[44px] !py-2">
                        Fix <ChevronRight className="h-3 w-3" strokeWidth={2.6} />
                      </span>
                    )}
                  </button>
                </React.Fragment>
              ))}
            </div>
          </section>

          {/* ---------- semester seal desk ---------- */}
          <section className="dx-clay dx-clay--sq p-4 sm:p-5" aria-label="Semester seal desk">
            <div className="flex items-center gap-3">
              <span className="dx-gem dx-gem--sm">
                <Lock className="h-4 w-4" strokeWidth={2.2} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-extrabold text-[color:var(--zx-ink)]">Semester seal</p>
                <p className="text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">results-bearing subjects · seal before printing</p>
              </div>
              <Pill className="dx-num">{pre.stats.sealed}/{pre.stats.withResults}</Pill>
            </div>

            <div className="dx-scroll mt-2 space-y-0.5">
              {sealListQ.isLoading && Array.from({ length: 5 }).map((_, i) => <div key={i} className="dx-skeleton h-12 w-full" />)}
              {sealListQ.isError && <ErrorState onRetry={() => sealListQ.refetch()} />}
              {sealListQ.data && sealRows.length === 0 && (
                <EmptyState icon={Lock} title="No subjects with published results yet" hint="Publish assessments first" />
              )}
              {sealRows.map((a) => (
                <div key={a.assignmentId} className="flex min-h-[52px] items-center gap-2.5 py-1">
                  <span
                    className="h-7 w-7 shrink-0 rounded-[10px] border border-black/10 dark:border-white/15"
                    style={{ background: a.subject.color }}
                    title={`${a.subject.name} · ${a.subject.code}`}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-bold text-[color:var(--dx-ink)]">{a.subject.name}</span>
                    <span className="mt-0.5 flex min-w-0 items-center gap-1.5">
                      <Pill className="!text-[9.5px]">{a.sectionLabel}</Pill>
                      <span className="min-w-0 truncate text-[10px] font-semibold text-[color:var(--dx-ink-2)]">{a.teacher ?? "no teacher"}</span>
                    </span>
                  </span>
                  {a.finished ? (
                    <span className="flex shrink-0 flex-col items-end gap-0.5">
                      <Pill tone="ok">sealed</Pill>
                      <span className="dx-num text-[9.5px] font-bold text-[color:var(--dx-ink-2)]">{fmtWhen(a.finishedAt)}</span>
                    </span>
                  ) : (
                    <Pill tone="warn" className="shrink-0">open</Pill>
                  )}
                  <span className="shrink-0" style={a.finished ? undefined : goldStyle}>
                    <Pod
                      label=""
                      icon={a.finished ? Unlock : Lock}
                      soft={a.finished}
                      title={a.finished ? "Lift the seal" : "Seal the semester"}
                      className={iconPod}
                      state={sealMut.isPending && sealMut.variables?.assignmentId === a.assignmentId ? "saving" : "idle"}
                      onClick={() => sealMut.mutate({ assignmentId: a.assignmentId, sealed: !a.finished })}
                    />
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* ---------- export & stamp ---------- */}
          <section className="dx-glass p-4 sm:p-5" aria-label="Export and stamp">
            <div className="flex items-center gap-3">
              <span className="dx-gem dx-gem--sm">
                <FileSpreadsheet className="h-4 w-4" strokeWidth={2.2} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-extrabold text-[color:var(--zx-ink)]">Export & stamp</p>
                <p className="text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">verified CSV of the live term results</p>
              </div>
            </div>

            <a
              href="/api/admin/export/results"
              download
              className="dx-pod dx-pod--soft mt-3 w-full !min-h-[48px] text-[13px]"
              aria-label="Export results CSV"
            >
              <Download className="h-[15px] w-[15px]" strokeWidth={2.2} />
              <span className="whitespace-nowrap">Export results CSV</span>
            </a>

            <div className="mt-3 rounded-2xl border border-dashed border-[#d97706]/50 p-3">
              <p className="dx-overline">Verification stamp</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="dx-pill dx-num">generated {fmtWhen(pre.serverTime)}</span>
                <span className="dx-pill dx-num">{fmtNum(pre.stats.students)} students</span>
                <span className="dx-pill dx-num">{pre.stats.sealed}/{pre.stats.withResults} sealed</span>
              </div>
            </div>

            <Pod label="Sync all now" icon={RefreshCcw} className="mt-3 w-full" state={syncing ? "saving" : "idle"} onClick={syncNow} />
          </section>
        </>
      )}
    </ZoneScreen>
  );
}
