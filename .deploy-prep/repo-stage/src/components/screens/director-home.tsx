"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Command, Users, GraduationCap, BookOpen, KeyRound, RefreshCcw, UserPlus,
  Network, DoorOpen, Stamp, Radio, ScrollText, Activity, ChevronRight,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useSchoolYear } from "@/lib/use-school-year";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  ZoneScreen, PulsePill, ActionTile, Pill, Pod, fmtWhen, fmtNum, zoneClass,
} from "./director-kit";

/* ============================================================
   COMMAND HOME — the Director's bento deck.
   One glance: five live pulses, five tactile quick-actions,
   the propagation radar and the recent change tape.
   Zero prose, zero scroll fatigue, zero AI.
   ============================================================ */

type HomeData = {
  yearId: string;
  termId: string;
  pulse: {
    students: number;
    teachers: number;
    subjects: number;
    sections: number;
    activeCodes: number;
    activeCodesByRole: Record<string, number>;
    pendingSyncs: number;
  };
  pending: { unpublishedAssessments: number; unfinishedSignoffs: number };
  propagation: {
    lastAuditAt: string | null;
    surfaces: { id: string; label: string; lastChange: string | null; by: string | null; changes24h: number; live: boolean }[];
  };
  recent: { id: string; action: string; detail: string; by: string; when: string }[];
  serverTime: string;
};

export function DirectorHome() {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { yearLabel } = useSchoolYear();
  const { data, isLoading, isError, refetch } = useQuery<HomeData>({
    queryKey: ["director-home"],
    queryFn: () => api<HomeData>("/api/admin/home"),
    staleTime: 10_000,
  });

  async function syncAll() {
    try {
      await qc.invalidateQueries();
      await refetch();
      toast({ title: "All surfaces re-synced", description: "Every workspace now reads the live school state." });
    } catch {
      toast({ title: "Sync failed", description: "The server did not answer. Try again." });
    }
  }

  const pulse = data?.pulse;

  return (
    <ZoneScreen
      zone="indigo"
      overline="Director · Command"
      title="Command Deck"
      icon={Command}
      pills={
        <>
          <Pill dot>{yearLabel || "—"}</Pill>
          {data && <Pill tone={data.pulse.pendingSyncs > 0 ? "warn" : "ok"} dot>{data.pulse.pendingSyncs > 0 ? `${data.pulse.pendingSyncs} pending` : "all synced"}</Pill>}
        </>
      }
    >
      {/* ---------- hero bento — the command rail ---------- */}
      <section className="dx-clay dx-clay--hero dx-sheen flex items-center gap-4 p-4 sm:p-5" aria-label="School pulse">
        <span className="dx-gem dx-gem--lg">
          <Activity className="h-[25px] w-[25px]" strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="dx-overline">Live school state</p>
          <p className="dx-num dx-headline text-[24px] leading-none text-[color:var(--zx-ink)] sm:text-[30px]">
            {pulse ? fmtNum(pulse.students) : "—"}
            <span className="text-[13px] font-bold tracking-[0.16em] text-[color:var(--dx-ink-2)]"> STUDENTS</span>
          </p>
          <p className="mt-1.5 text-[11px] font-semibold text-[color:var(--dx-ink-2)]">
            {pulse ? `${fmtNum(pulse.sections)} classes · last change ${fmtWhen(data?.propagation.lastAuditAt)}` : "reading the school\u2019s live tables…"}
          </p>
        </div>
        <div className="hidden shrink-0 sm:flex flex-col items-end gap-2">
          <span className="dx-radar-row">
            <span className="dx-live-dot" aria-hidden />
            <span className="text-[10.5px] font-bold uppercase tracking-[0.14em]">live</span>
          </span>
          <Pill>last change {fmtWhen(data?.propagation.lastAuditAt)}</Pill>
        </div>
      </section>

      {/* ---------- live pulse strip ---------- */}
      <section className="dx-grid dx-grid--stats" aria-label="Pulse metrics">
        {isLoading
          ? Array.from({ length: 5 }).map((_, i) => <div key={i} className="dx-pulse"><div className="dx-skeleton h-8 w-full" /></div>)
          : pulse ? (
            <>
              <PulsePill icon={Users} value={fmtNum(pulse.students)} label="Students" onClick={() => nav.navigate("director-people")} />
              <PulsePill icon={GraduationCap} value={fmtNum(pulse.teachers)} label="Teachers" onClick={() => nav.navigate("director-people", { tab: "teachers" })} />
              <PulsePill icon={BookOpen} value={fmtNum(pulse.subjects)} label="Subjects" onClick={() => nav.navigate("director-curriculum")} />
              <PulsePill icon={KeyRound} value={fmtNum(pulse.activeCodes)} label="Active codes" onClick={() => nav.navigate("director-codes")} />
              <PulsePill icon={RefreshCcw} value={fmtNum(pulse.pendingSyncs)} label="Pending syncs" onClick={() => nav.navigate("director-publish")} />
            </>
          ) : null}
      </section>

      {/* ---------- quick-fill action dock ---------- */}
      <section aria-label="Quick actions">
        <div className="mb-2 flex items-center justify-between px-1">
          <p className="dx-overline">Quick dock</p>
        </div>
        <div className="dx-grid dx-grid--tiles">
          <ActionTile icon={UserPlus} label="Add Student" hint="Quick enroll" zone="emerald" onClick={() => nav.navigate("director-people", { focus: "add" })} />
          <ActionTile icon={Network} label="Assign Subjects" hint="Curriculum matrix" zone="gold" onClick={() => nav.navigate("director-curriculum", { focus: "assign" })} />
          <ActionTile icon={KeyRound} label="Generate Code" hint="Access vault" zone="cobalt" onClick={() => nav.navigate("director-codes", { focus: "generate" })} />
          <ActionTile icon={DoorOpen} label="Set Room" hint="Rooms grid" zone="coral" onClick={() => nav.navigate("director-timetable", { focus: "room" })} />
          <ActionTile icon={Stamp} label="Publish Term" hint="Pre-flight & seal" zone="navy" onClick={() => nav.navigate("director-publish", { focus: "preflight" })} />
        </div>
      </section>

      {/* ---------- propagation radar ---------- */}
      <section className="dx-clay p-4 sm:p-5" aria-label="Propagation radar">
        <div className="flex items-center gap-3">
          <span className="dx-gem dx-gem--sm">
            <Radio className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-extrabold text-[color:var(--zx-ink)]">Propagation radar</p>
            <p className="text-[11px] font-semibold text-[color:var(--dx-ink-2)]">every surface reads the live tables</p>
          </div>
          <Pod label="Sync all" icon={RefreshCcw} onClick={syncAll} />
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {(data?.propagation.surfaces ?? []).map((s) => (
            <div key={s.id} className="dx-radar-row" title={s.by ? `last change by ${s.by}` : undefined}>
              <span className="dx-live-dot" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-bold text-[color:var(--dx-ink)]">{s.label}</span>
                <span className="block truncate text-[10.5px] font-medium text-[color:var(--dx-ink-2)]">
                  {s.lastChange ? `changed ${fmtWhen(s.lastChange)}` : "no changes yet"}
                </span>
              </span>
              {s.changes24h > 0 && <Pill tone="ok">{s.changes24h}/24h</Pill>}
            </div>
          ))}
          {isLoading && Array.from({ length: 4 }).map((_, i) => <div key={i} className="dx-radar-row"><div className="dx-skeleton h-6 w-full" /></div>)}
        </div>
      </section>

      {/* ---------- recent change tape ---------- */}
      <section className={cn("dx-clay p-4 sm:p-5", zoneClass("plum"))} aria-label="Recent changes">
        <div className="flex items-center gap-3">
          <span className="dx-gem dx-gem--sm">
            <ScrollText className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-extrabold text-[color:var(--zx-ink)]">Change tape</p>
            <p className="text-[11px] font-semibold text-[color:var(--dx-ink-2)]">every write, audited</p>
          </div>
          <button
            onClick={() => nav.navigate("admin-audit")}
            className="dx-pill dx-press"
            aria-label="Open the full audit log"
          >
            Inspect all <ChevronRight className="h-3 w-3" strokeWidth={2.6} />
          </button>
        </div>
        <div className="dx-scroll mt-3 space-y-1.5">
          {isLoading && Array.from({ length: 5 }).map((_, i) => <div key={i} className="dx-skeleton h-9 w-full" />)}
          {isError && <p className="px-1 py-3 text-[12px] font-semibold text-[color:var(--dx-ink-2)]">Change tape unavailable — retrying.</p>}
          {(data?.recent ?? []).map((r) => (
            <div key={r.id} className="dx-radar-row !py-2">
              <Pill className="!text-[8.5px] !px-1.5 !py-0 max-w-[86px] shrink-0 truncate">{r.action.replace(/_/g, " ").toLowerCase()}</Pill>
              <span className="min-w-0 flex-1 truncate text-[11.5px] font-medium text-[color:var(--dx-ink)]" title={`${r.detail} · ${r.by}`}>{r.detail}</span>
              <span className="shrink-0 dx-num text-[10px] font-bold text-[color:var(--dx-ink-2)]">{fmtWhen(r.when)}</span>
            </div>
          ))}
          {data && data.recent.length === 0 && (
            <p className="px-1 py-3 text-[12px] font-semibold text-[color:var(--dx-ink-2)]">No changes recorded yet.</p>
          )}
        </div>
      </section>
    </ZoneScreen>
  );
}
