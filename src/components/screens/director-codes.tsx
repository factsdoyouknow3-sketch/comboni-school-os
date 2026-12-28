"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Ban, Check, Copy, KeyRound, Loader2, RefreshCcw, Search, Share2, Undo2, Vault, X, Zap,
} from "lucide-react";
import { api } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import "./director-os.css";
import {
  EmptyState, ErrorState, Pill, Pod, SkeletonBlock, ZoneScreen, fmtNum,
} from "./director-kit";

/* ============================================================
   CODES VAULT — cobalt zone.
   One-tap generator bar, live status pills, copy / share /
   rotate / revoke on every row. Zero prose, search is the way.
   ============================================================ */

type CodeStatus = "ACTIVE" | "USED" | "EXPIRED" | "NO CODE" | "REVOKED";
type TabKey = "students" | "teachers" | "guardians" | "leadership";
type GenRole = "STUDENT" | "TEACHER";

type CodeRow = {
  userId: string;
  name: string;
  role: string;
  code: string | null;
  status: CodeStatus;
  scope: string;
  personId: string | null;
  yearBound: string | null;
  signedIn: boolean;
  mustResetPassword: boolean;
  createdAt: string;
};

type CodesData = {
  yearId: string;
  rows: CodeRow[];
  counts: { total: number; active: number; used: number; expired: number; revoked: number; noCode: number };
};

type IssuedItem = { id: string; name: string; code: string; section?: string; homerooms?: string[] };

const ROW_CAP = 120;
const LEADERSHIP_ROLES = new Set(["DIRECTOR", "ACADEMIC_ADMIN", "SUPER_ADMIN"]);
const ROLE_LABEL: Record<string, string> = {
  STUDENT: "Student", TEACHER: "Teacher", GUARDIAN: "Guardian", CLASS_TEACHER: "Class teacher",
  DIRECTOR: "Director", ACADEMIC_ADMIN: "Academic admin", SUPER_ADMIN: "Super admin",
};
const STATUS_RANK: Record<CodeStatus, number> = { ACTIVE: 0, USED: 1, EXPIRED: 2, REVOKED: 3, "NO CODE": 4 };
const STATUS_TONE: Record<CodeStatus, "ok" | "zone" | "warn" | "fix"> = {
  ACTIVE: "ok", USED: "zone", EXPIRED: "warn", REVOKED: "fix", "NO CODE": "zone",
};
const TABS: { key: TabKey; label: string }[] = [
  { key: "students", label: "Students" },
  { key: "teachers", label: "Teachers" },
  { key: "guardians", label: "Guardians" },
  { key: "leadership", label: "Leadership" },
];
/** Inline zone override for the destructive revoke pod. */
const DESTRUCTIVE = { ["--zx" as string]: "#b3261e", ["--zx-deep" as string]: "#8c1d16" } as React.CSSProperties;

type IconCmp = React.ComponentType<{ className?: string; strokeWidth?: number }>;

/* ---------- segmented control (44px targets) ---------- */
function Seg<T extends string>({ value, options, onChange, className, fill, ariaLabel }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void;
  className?: string; fill?: boolean; ariaLabel?: string;
}) {
  return (
    <div className={cn("dx-seg min-w-0", className)} role="group" aria-label={ariaLabel}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value}
          className={cn("!h-11 !px-2 !text-[11.5px]", fill && "flex-1", o.value === value && "dx-on")}
          onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- compact square icon pod (44x44 target) ---------- */
function IconPod({ icon: Icon, title, onClick, busy, disabled, soft, destructive }: {
  icon: IconCmp; title: string; onClick: () => void;
  busy?: boolean; disabled?: boolean; soft?: boolean; destructive?: boolean;
}) {
  return (
    <button type="button" title={title} aria-label={title} onClick={onClick} disabled={disabled || busy}
      data-state={busy ? "saving" : undefined}
      className={cn("dx-pod dx-press !h-11 !w-11 !p-0", soft && "dx-pod--soft")}
      style={destructive ? DESTRUCTIVE : undefined}>
      {busy ? (
        <Loader2 className="h-[17px] w-[17px] animate-spin" strokeWidth={2.3} />
      ) : (
        <Icon className="h-[17px] w-[17px]" strokeWidth={2.2} />
      )}
    </button>
  );
}

/* ---------- section filter chip ---------- */
function Chip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cn("dx-pill dx-press !min-h-11 shrink-0 !py-1", active && "dx-pill--solid")}>
      {label}
    </button>
  );
}

/* ---------- shared row info: name + status / code + scope ---------- */
function RowInfo({ row }: { row: CodeRow }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-[13px] font-extrabold text-[color:var(--dx-ink)]" title={row.name}>{row.name}</span>
        <Pill tone={STATUS_TONE[row.status]} className="shrink-0">{row.status}</Pill>
      </span>
      <span className="mt-1 flex min-w-0 items-center gap-2">
        <span className="dx-pill dx-num shrink-0 !py-1 !px-3 font-mono !text-[13px] font-bold tracking-[0.1em]"
          title={row.code ?? "No code set"}>
          {row.code ?? "—"}
        </span>
        <span className="min-w-0 flex-1 truncate text-[9.5px] font-bold uppercase tracking-[0.12em] text-[color:var(--dx-ink-2)]">
          {ROLE_LABEL[row.role] ?? row.role} · {row.scope || "—"}
        </span>
      </span>
    </span>
  );
}

type RowActions = {
  copy: (r: CodeRow) => void; share: (r: CodeRow) => void; rotate: (r: CodeRow) => void;
  revoke: (r: CodeRow) => void; restore: (r: CodeRow) => void;
  busy: string | null; busyAction: "rotate" | "revoke" | "restore" | null;
};

/* ---------- browse row: info + copy/share/rotate/revoke pods ---------- */
function VaultRow({ row, actions }: { row: CodeRow; actions: RowActions }) {
  const revoked = row.status === "NO CODE" || row.status === "REVOKED";
  const spinning = (a: "rotate" | "revoke" | "restore") => actions.busy === row.userId && actions.busyAction === a;
  return (
    <div className="dx-vrow">
      <RowInfo row={row} />
      <div className="mt-1.5 flex justify-end gap-1.5">
        <IconPod icon={Copy} title={`Copy ${row.name}'s code`} onClick={() => actions.copy(row)} disabled={!row.code} soft />
        <IconPod icon={Share2} title={`Share ${row.name}'s code`} onClick={() => actions.share(row)} disabled={!row.code} soft />
        <IconPod icon={RefreshCcw} title="Rotate this code" onClick={() => actions.rotate(row)} busy={spinning("rotate")} />
        {revoked ? (
          <IconPod icon={Undo2} title="Restore this code" onClick={() => actions.restore(row)} busy={spinning("restore")} />
        ) : (
          <IconPod icon={Ban} title="Revoke this code" onClick={() => actions.revoke(row)} busy={spinning("revoke")} destructive />
        )}
      </div>
    </div>
  );
}

/* ---------- select row: whole row toggles selection ---------- */
function SelectRow({ row, checked, onToggle }: { row: CodeRow; checked: boolean; onToggle: () => void }) {
  return (
    <button type="button" onClick={onToggle} aria-pressed={checked} className="dx-vrow dx-press flex w-full items-center gap-2.5 text-left">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 transition-colors"
        style={checked
          ? { borderColor: "transparent", background: "var(--zx)", color: "#fff", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.4), 0 4px 10px -4px color-mix(in srgb, var(--zx-deep) 55%, transparent)" }
          : { borderColor: "color-mix(in srgb, var(--zx) 40%, transparent)" }}>
        {checked ? <Check className="h-[18px] w-[18px]" strokeWidth={2.6} /> : null}
      </span>
      <RowInfo row={row} />
    </button>
  );
}

/* ---------- issued-codes reveal sheet ---------- */
function IssuedSheet({ items, onClose, onCopyAll, onCopyRow }: {
  items: IssuedItem[]; onClose: () => void; onCopyAll: () => void; onCopyRow: (i: IssuedItem) => void;
}) {
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  /* portaled to <body> — the sheet must stack globally above the bottom dock */
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label="Issued codes"
        className="relative z-10 w-full max-w-xl p-3 pb-[calc(10px+env(safe-area-inset-bottom,0px))]">
        <div className="dx-clay dx-clay--hero flex max-h-[76vh] flex-col p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span className="dx-gem">
              <KeyRound className="h-[20px] w-[20px]" strokeWidth={2} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="dx-overline">Codes issued</p>
              <p className="dx-headline dx-num truncate text-[17px] text-[color:var(--zx-ink)]">
                {fmtNum(items.length)} sign-in code{items.length === 1 ? "" : "s"}
              </p>
            </div>
            <IconPod icon={X} title="Close" onClick={onClose} soft />
          </div>

          <div className="dx-scroll mt-3 min-h-0 flex-1 space-y-2">
            {items.length === 0 ? (
              <EmptyState icon={KeyRound} title="No new codes" hint="Everyone in scope already had a code — none were rotated." />
            ) : (
              items.map((i) => (
                <div key={i.id} className="dx-radar-row">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-bold text-[color:var(--dx-ink)]" title={i.name}>{i.name}</span>
                    <span className="dx-num block truncate font-mono !text-[16px] font-extrabold tracking-[0.14em] text-[color:var(--zx-ink)]">{i.code}</span>
                    <span className="block truncate text-[9.5px] font-bold uppercase tracking-[0.12em] text-[color:var(--dx-ink-2)]">
                      {i.section ?? ((i.homerooms && i.homerooms.length ? i.homerooms.join(", ") : "") || "—")}
                    </span>
                  </span>
                  <IconPod icon={Copy} title={`Copy ${i.name}'s code`} onClick={() => onCopyRow(i)} soft />
                </div>
              ))
            )}
          </div>

          {items.length > 0 && (
            <div className="mt-3 flex gap-2">
              <Pod label="Copy all" icon={Copy} onClick={onCopyAll} className="flex-1 !py-3" />
              <Pod label="Done" icon={Check} onClick={onClose} soft className="!py-3" />
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ============================================================ */

export function DirectorCodes({ focus }: { focus?: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const [tab, setTab] = React.useState<TabKey>("students");
  const [q, setQ] = React.useState("");
  const [genRole, setGenRole] = React.useState<GenRole>("STUDENT");
  const [prefix, setPrefix] = React.useState("");
  const [expiry, setExpiry] = React.useState<"year" | "permanent">("year");
  const [rot, setRot] = React.useState<"yes" | "no">("yes");
  /* focus=generate → open the generator flow on mount: preselect scope + pulse once */
  const [selectMode, setSelectMode] = React.useState(focus === "generate");
  const [pulse, setPulse] = React.useState(focus === "generate");
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [section, setSection] = React.useState<string | null>(null);
  const [issued, setIssued] = React.useState<IssuedItem[] | null>(null);

  const { data, isLoading, isError, refetch } = useQuery<CodesData>({
    queryKey: ["director-codes"],
    queryFn: () => api<CodesData>("/api/admin/codes"),
    staleTime: 10_000,
  });

  React.useEffect(() => {
    if (!pulse) return;
    const t = window.setTimeout(() => setPulse(false), 2000);
    return () => window.clearTimeout(t);
  }, [pulse]);

  /* ---------- derived list ----------
     class teachers ARE teachers — they live on the Teachers tab (they used
     to hide under Leadership, where the Director could never find them) */
  const tabRows = React.useMemo(
    () =>
      (data?.rows ?? []).filter((r) =>
        tab === "students" ? r.role === "STUDENT"
          : tab === "teachers" ? r.role === "TEACHER" || r.role === "CLASS_TEACHER"
          : tab === "guardians" ? r.role === "GUARDIAN"
          : LEADERSHIP_ROLES.has(r.role),
      ),
    [data, tab],
  );

  const sections = React.useMemo(
    () => Array.from(new Set(tabRows.filter((r) => r.role === "STUDENT").map((r) => r.scope).filter((s) => s && s !== "—"))).sort(),
    [tabRows],
  );

  const visibleRows = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    let rows = tabRows;
    if (needle) {
      rows = rows.filter((r) => r.name.toLowerCase().includes(needle) || (r.code ?? "").toLowerCase().includes(needle));
    }
    if (selectMode && tab === "students" && section) rows = rows.filter((r) => r.scope === section);
    return [...rows].sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || a.name.localeCompare(b.name));
  }, [tabRows, q, selectMode, tab, section]);

  const capped = visibleRows.length > ROW_CAP;
  const shown = visibleRows.slice(0, ROW_CAP);

  /* person ids behind the current selection (ST-… / TC-…) */
  const selectedPersonIds = React.useMemo(() => {
    if (!selectMode || selected.size === 0 || !data) return [] as string[];
    const personOf = new Map(data.rows.map((r) => [r.userId, r.personId]));
    return Array.from(selected).flatMap((id) => {
      const p = personOf.get(id);
      return p ? [p] : [];
    });
  }, [selectMode, selected, data]);

  /* ---------- mutations ---------- */
  function invalidateAll() {
    void qc.invalidateQueries({ queryKey: ["director-codes"] });
    void qc.invalidateQueries({ queryKey: ["director-home"] });
    void qc.invalidateQueries({ queryKey: ["bootstrap"] });
  }

  const genMut = useMutation({
    mutationFn: (p: { role: GenRole; ids?: string[]; prefix?: string; rotate?: boolean; permanent?: boolean }) =>
      api<{ issued: IssuedItem[] }>("/api/admin/codes", { method: "POST", body: JSON.stringify(p) }),
    onSuccess: (resp) => {
      setIssued(resp.issued);
      setSelected(new Set());
      setSelectMode(false);
      setSection(null);
      invalidateAll();
      toast({
        title: "Codes issued",
        description: resp.issued.length > 0
          ? `${fmtNum(resp.issued.length)} code${resp.issued.length === 1 ? "" : "s"} ready to share.`
          : "Everyone in scope already had a code — none were rotated.",
      });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const patchMut = useMutation({
    mutationFn: (p: { userId: string; action: "rotate" | "revoke" | "restore"; prefix?: string }) =>
      api<{ done: boolean; code?: string; status?: string }>("/api/admin/codes", { method: "PATCH", body: JSON.stringify(p) }),
    onSuccess: (r, v) => {
      invalidateAll();
      const title = v.action === "rotate" ? "Code rotated" : v.action === "revoke" ? "Code revoked" : "Code restored";
      toast({ title, description: r.code ? `New code: ${r.code}` : "The vault is refreshed." });
    },
    onError: (e) => toast({ title: "Failed", description: (e as Error).message }),
  });

  const canGenerate = !genMut.isPending && (!selectMode || (selected.size > 0 && selectedPersonIds.length > 0));

  function generate() {
    if (!canGenerate || genMut.isPending) return;
    genMut.mutate({
      role: genRole,
      ids: selectMode ? selectedPersonIds : undefined,
      prefix: prefix.trim() ? prefix.trim() : undefined,
      rotate: rot === "yes",
      permanent: expiry === "permanent",
    });
  }

  function patch(row: CodeRow, action: "rotate" | "revoke" | "restore") {
    patchMut.mutate({ userId: row.userId, action, prefix: prefix.trim() ? prefix.trim() : undefined });
  }

  function switchTab(t: TabKey) {
    setTab(t);
    setSelected(new Set());
    setSection(null);
    if (t === "students") setGenRole("STUDENT");
    if (t === "teachers") setGenRole("TEACHER");
  }

  function toggleRow(userId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  }

  /* ---------- clipboard / share ---------- */
  async function copyText(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: `${what} copied` });
    } catch {
      toast({ title: "Copy failed", description: "Select the text and copy it manually.", variant: "destructive" });
    }
  }

  async function shareRow(row: CodeRow) {
    if (!row.code) return;
    const text = `${row.name} — sign-in code: ${row.code}`;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: "Comboni access code", text });
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    void copyText(text, "Share text");
  }

  const rowActions: RowActions = {
    copy: (r) => { if (r.code) void copyText(r.code, `${r.name.split(" ")[0]}'s code`); },
    share: (r) => { void shareRow(r); },
    rotate: (r) => patch(r, "rotate"),
    revoke: (r) => patch(r, "revoke"),
    restore: (r) => patch(r, "restore"),
    busy: patchMut.isPending ? patchMut.variables?.userId ?? null : null,
    busyAction: patchMut.isPending ? patchMut.variables?.action ?? null : null,
  };

  /* ============================================================ */

  return (
    <ZoneScreen
      zone="cobalt"
      overline="Director · Access"
      title="Codes Vault"
      icon={KeyRound}
      pills={data ? (
        <>
          <Pill tone="ok" dot>Active {fmtNum(data.counts.active)}</Pill>
          <Pill dot>Used {fmtNum(data.counts.used)}</Pill>
          <Pill tone="warn" dot>Expired {fmtNum(data.counts.expired)}</Pill>
          <Pill tone="fix" dot>Revoked {fmtNum(data.counts.revoked)}</Pill>
          <Pill dot>No code {fmtNum(data.counts.noCode ?? 0)}</Pill>
        </>
      ) : undefined}
    >
      {/* ---------- role tabs ---------- */}
      <div className="dx-seg w-full" role="tablist" aria-label="Vault role tabs">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key}
            className={cn("!h-11 flex-1 !px-1.5 !text-[11px]", tab === t.key && "dx-on")}
            onClick={() => switchTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ---------- instant search ---------- */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[17px] w-[17px] -translate-y-1/2 text-[color:var(--dx-ink-2)]" strokeWidth={2.2} />
        <input className="dx-input !pl-10" placeholder="Search name or code" value={q}
          onChange={(e) => setQ(e.target.value)} aria-label="Search the vault by name or code" />
      </div>

      {/* ---------- generator hero ---------- */}
      <section className={cn("dx-clay dx-clay--hero dx-sheen p-4 sm:p-5", pulse && "animate-pulse")} aria-label="Code generator">
        <div className="flex items-center gap-3">
          <span className="dx-gem">
            <Zap className="h-[20px] w-[20px]" strokeWidth={2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-extrabold text-[color:var(--zx-ink)]">Code generator</p>
            <p className="text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">one tap — fresh sign-in codes</p>
          </div>
          <Pill dot className="shrink-0">
            {selectMode ? `${fmtNum(selected.size)} selected` : genRole === "STUDENT" ? "All students" : "All teachers"}
          </Pill>
        </div>

        <div className="mt-3 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <input className="dx-input w-[104px]! shrink-0" placeholder="e.g. 9A" maxLength={3} value={prefix}
              onChange={(e) => setPrefix(e.target.value)} aria-label="Code prefix, 3 characters max" />
            <Seg fill className="min-w-0 flex-1" ariaLabel="Expiry" value={expiry}
              options={[{ value: "year", label: "This year" }, { value: "permanent", label: "Permanent" }]} onChange={setExpiry} />
          </div>
          <div className="flex items-center gap-2.5">
            <p className="dx-overline w-[52px] shrink-0 self-center">Role</p>
            <Seg fill className="min-w-0 flex-1" ariaLabel="Issue to role" value={genRole}
              options={[{ value: "STUDENT", label: "Students" }, { value: "TEACHER", label: "Teachers" }]} onChange={setGenRole} />
          </div>
          <div className="flex items-center gap-2.5">
            <p className="dx-overline w-[52px] shrink-0 self-center">Rotate</p>
            <Seg fill className="min-w-0 flex-1" ariaLabel="Rotate existing codes" value={rot}
              options={[{ value: "yes", label: "Yes — fresh codes" }, { value: "no", label: "No — keep existing" }]} onChange={setRot} />
          </div>
          <div className="flex items-center gap-2.5">
            <p className="dx-overline w-[52px] shrink-0 self-center">Scope</p>
            <Seg fill className="min-w-0 flex-1" ariaLabel="Issuance scope" value={selectMode ? "selected" : "whole"}
              options={[{ value: "whole", label: "Whole role" }, { value: "selected", label: "Selected" }]}
              onChange={(v) => setSelectMode(v === "selected")} />
          </div>
          <Pod label="Generate" icon={Zap} onClick={generate} disabled={!canGenerate} state={genMut.isPending ? "saving" : "idle"}
            className="w-full !py-3.5"
            title={selectMode ? "Generate for the selected people" : "Generate codes for the whole role"} />
        </div>
      </section>

      {/* ---------- vault list ---------- */}
      <section className="dx-clay p-4 sm:p-5" aria-label="Code vault">
        <div className="flex items-center gap-2.5">
          <span className="dx-gem dx-gem--sm">
            <Vault className="h-4 w-4" strokeWidth={2.2} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-extrabold text-[color:var(--zx-ink)]">Vault</p>
            <p className="dx-num text-[10.5px] font-semibold text-[color:var(--dx-ink-2)]">
              {fmtNum(visibleRows.length)} in {TABS.find((t) => t.key === tab)?.label.toLowerCase()}
            </p>
          </div>
          <div className="dx-seg shrink-0" role="group" aria-label="Vault mode">
            <button type="button" className={cn("!h-11 !px-3 !text-[11.5px]", !selectMode && "dx-on")} onClick={() => setSelectMode(false)}>Browse</button>
            <button type="button" className={cn("!h-11 !px-3 !text-[11.5px]", selectMode && "dx-on")} onClick={() => setSelectMode(true)}>Select</button>
          </div>
        </div>

        {/* section chips — students, select mode */}
        {selectMode && tab === "students" && sections.length > 0 && (
          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
            <Chip label="All sections" active={section === null} onClick={() => setSection(null)} />
            {sections.map((s) => (
              <Chip key={s} label={s} active={section === s} onClick={() => setSection(s)} />
            ))}
          </div>
        )}

        <hr className="dx-hairline my-3" />

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => <SkeletonBlock key={i} className="h-16" />)}
          </div>
        ) : isError ? (
          <ErrorState onRetry={() => { void refetch(); }} />
        ) : (
          <div className="dx-scroll space-y-2">
            {shown.length === 0 ? (
              tabRows.length === 0 && !q.trim() ? (
                <EmptyState icon={KeyRound} title="No codes in this tab" hint="Generate a batch with the bar above." />
              ) : (
                <EmptyState icon={Search} title="No codes match" hint="Try another name, code or tab." />
              )
            ) : (
              <>
                {shown.map((row) =>
                  selectMode ? (
                    <SelectRow key={row.userId} row={row} checked={selected.has(row.userId)} onToggle={() => toggleRow(row.userId)} />
                  ) : (
                    <VaultRow key={row.userId} row={row} actions={rowActions} />
                  ),
                )}
                {capped && (
                  <p className="dx-num py-2 text-center text-[10px] font-bold uppercase tracking-[0.12em] text-[color:var(--dx-ink-2)]">
                    showing {fmtNum(ROW_CAP)} of {fmtNum(visibleRows.length)}
                  </p>
                )}
              </>
            )}

            {/* sticky selection bar */}
            {selectMode && selected.size > 0 && (
              <div className="dx-clay dx-clay--flat sticky bottom-0 z-10 mt-2 flex items-center gap-2 !rounded-2xl p-1.5">
                <Pill dot className="shrink-0">{fmtNum(selected.size)} selected</Pill>
                <div className="ml-auto flex items-center gap-1.5">
                  <Pod label={`Generate ${selected.size}`} icon={Zap} onClick={generate} disabled={!canGenerate}
                    state={genMut.isPending ? "saving" : "idle"} className="!py-3" title="Generate for the selected people" />
                  <IconPod icon={X} title="Clear selection" soft onClick={() => setSelected(new Set())} />
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* ---------- issued reveal sheet ---------- */}
      {issued && (
        <IssuedSheet
          items={issued}
          onClose={() => setIssued(null)}
          onCopyAll={() => {
            const text = ["Comboni sign-in codes", ...issued.map((i) => `${i.name} — ${i.code}`)].join("\n");
            void copyText(text, "All codes");
          }}
          onCopyRow={(i) => { void copyText(i.code, `${i.name.split(" ")[0]}'s code`); }}
        />
      )}
    </ZoneScreen>
  );
}
