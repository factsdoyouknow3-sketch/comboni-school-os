"use client";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BellRing, Camera, Check, Feather, ImagePlus, Loader2, Lock, Megaphone,
  PenLine, Send, Sparkles, SquareArrowOutUpRight, Star, X,
} from "lucide-react";
import { api, getClientSessionToken, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

/* ==================================================================
   NEWS COMPOSE — the newsroom dispatch, v7.0.
   A clean, grouped composer for directors, teachers and permitted
   students, sized to the room's word-limit contract so every story
   lands elegant on the carousel: a headline (<= 12 words), a card
   paragraph (<= 35 words) and the full blackboard story (<= 220
   words), each with a live word counter. One hero photograph plus
   up to four supporting photographs ride POST /api/uploads; the
   category, pin and Illustrated-card modes travel with the story.
   ================================================================== */

const NEWS_CATEGORIES = ["ACHIEVEMENT", "FAITH", "SPORT", "ACADEMIC", "COMMUNITY", "ADMISSIONS"];
const catLabel = (c: string) => c.charAt(0) + c.slice(1).toLowerCase();

const MAX_TITLE_WORDS = 12;
const MAX_PARA_WORDS = 35;
const MAX_DETAIL_WORDS = 220;
const MAX_EXTRA = 4;

const countWords = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);
/** keep the first `max` words, whitespace preserved */
function clampWords(text: string, max: number): string {
  const parts = text.split(/(\s+)/);
  let count = 0;
  const out: string[] = [];
  for (const w of parts) {
    if (w === "" || /^\s+$/.test(w)) { out.push(w); continue; }
    if (count < max) { out.push(w); count++; }
  }
  return out.join("");
}

type Boot = {
  user: {
    role: string; displayName: string;
    teacher?: { canPostNews: boolean } | null;
    student?: { canUploadNews: boolean } | null;
  };
};
type Photo = { id: string; preview: string; url: string | null; uploading: boolean; error: string | null };

const ROLE_BADGE: Record<string, string> = {
  DIRECTOR: "Director", TEACHER: "Teacher", CLASS_TEACHER: "Teacher",
  STUDENT: "Student", ACADEMIC_ADMIN: "School Office", SUPER_ADMIN: "School Office",
};

/** single-photo upload — FileAsset id → servable URL */
async function uploadPhoto(file: File): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  const token = getClientSessionToken();
  const res = await fetch("/api/uploads", {
    method: "POST",
    headers: token ? { "x-session-token": token } : undefined,
    body: fd,
  });
  if (!res.ok) {
    let message = "The photo could not be uploaded";
    try {
      const data = (await res.json()) as { error?: string };
      if (data?.error) message = data.error;
    } catch {}
    throw new Error(message);
  }
  const asset = (await res.json()) as { id: string };
  return `/api/files/${asset.id}`;
}

export function NewsCompose() {
  const reduce = useReducedMotion();
  const nav = useNav();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const mainFileRef = useRef<HTMLInputElement>(null);
  const extraFileRef = useRef<HTMLInputElement>(null);

  /* permission — the admin trio and directors always; teachers with
     the director's canPostNews; students with canUploadNews */
  const bootQ = useQuery({
    queryKey: ["bootstrap"],
    queryFn: () => api<Boot>("/api/bootstrap"),
  });
  const user = bootQ.data?.user;
  const canPost =
    !user ||
    user.role === "ACADEMIC_ADMIN" ||
    user.role === "SUPER_ADMIN" ||
    user.role === "DIRECTOR" ||
    user.teacher?.canPostNews === true ||
    user.student?.canUploadNews === true;
  const badge = user ? ROLE_BADGE[user.role] ?? "School Office" : "…";

  const [title, setTitle] = useState("");
  const [para, setPara] = useState("");
  const [detail, setDetail] = useState("");
  const [category, setCategory] = useState("COMMUNITY");
  const [featured, setFeatured] = useState(false);
  const [illustrated, setIllustrated] = useState(false);
  const [main, setMain] = useState<Photo | null>(null);
  const [extras, setExtras] = useState<Photo[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tw = countWords(title);
  const pw = countWords(para);
  const dw = countWords(detail);
  const anyUploading = main?.uploading || extras.some((p) => p.uploading);
  const canSend =
    tw > 0 && pw > 0 && dw > 0 && !sending && !anyUploading &&
    (illustrated || (!!main && !!main.url)) &&
    extras.every((p) => p.url);

  /* ---------- the pickers ---------- */
  async function pickMain(files: FileList | null) {
    if (!files || files.length === 0) return;
    setNote(null);
    const file = files[0];
    if (!file.type.startsWith("image/")) { setNote("That file is not a photograph."); return; }
    if (file.size > 15 * 1024 * 1024) { setNote("Too large — 15 MB max per photo."); return; }
    const staged: Photo = {
      id: `${Date.now()}-main-${Math.random().toString(36).slice(2, 7)}`,
      preview: URL.createObjectURL(file), url: null, uploading: true, error: null,
    };
    setMain((prev) => { if (prev?.preview) URL.revokeObjectURL(prev.preview); return staged; });
    try {
      const url = await uploadPhoto(file);
      setMain((m) => (m && m.id === staged.id ? { ...m, url, uploading: false } : m));
    } catch (e) {
      setMain((m) => (m && m.id === staged.id ? { ...m, uploading: false, error: e instanceof Error ? e.message : "The photo could not be uploaded" } : m));
    }
    if (mainFileRef.current) mainFileRef.current.value = "";
  }

  async function pickExtras(files: FileList | null) {
    if (!files || files.length === 0) return;
    setNote(null);
    const room = MAX_EXTRA - extras.length;
    if (room <= 0) { setNote(`Up to ${MAX_EXTRA} supporting photographs travel with one story.`); return; }
    const list = [...files].filter((f) => f.type.startsWith("image/")).slice(0, room);
    if (list.length === 0) { setNote("Those files are not photographs."); return; }
    const tooBig = list.find((f) => f.size > 15 * 1024 * 1024);
    if (tooBig) { setNote("Too large — 15 MB max per photo."); return; }
    const staged: Photo[] = list.map((f, i) => ({
      id: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
      preview: URL.createObjectURL(f), url: null, uploading: true, error: null,
    }));
    setExtras((prev) => [...prev, ...staged].slice(0, MAX_EXTRA));
    await Promise.all(
      list.map(async (file, i) => {
        const slot = staged[i];
        try {
          const url = await uploadPhoto(file);
          setExtras((prev) => prev.map((p) => (p.id === slot.id ? { ...p, url, uploading: false } : p)));
        } catch (e) {
          setExtras((prev) =>
            prev.map((p) => (p.id === slot.id ? { ...p, uploading: false, error: e instanceof Error ? e.message : "The photo could not be uploaded" } : p)),
          );
        }
      }),
    );
    if (extraFileRef.current) extraFileRef.current.value = "";
  }

  function removeExtra(id: string) {
    setExtras((prev) => {
      const p = prev.find((x) => x.id === id);
      if (p?.preview) URL.revokeObjectURL(p.preview);
      return prev.filter((x) => x.id !== id);
    });
  }

  function removeMain() {
    setMain((prev) => { if (prev?.preview) URL.revokeObjectURL(prev.preview); return null; });
  }

  /* a supporting photograph can be promoted to the hero — it swaps
     places with the current hero (or claims an empty hero slot) */
  function promoteToMain(id: string) {
    const extra = extras.find((x) => x.id === id);
    if (!extra) return;
    const hero = main;
    setExtras((prev) => {
      const without = prev.filter((p) => p.id !== id);
      return hero ? [...without, hero] : without;
    });
    setMain(extra);
  }

  /* ⌘/Ctrl + Enter sends the dispatch from any field */
  function sendFromKey(e: React.KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void send();
    }
  }

  async function send() {
    if (sending) return;
    if (tw === 0 || pw === 0 || dw === 0) { setError("A headline, a card paragraph and the full story are needed."); return; }
    if (!illustrated && !main) { setError("A main photograph is needed — or switch on the Illustrated card."); return; }
    if (anyUploading) { setError("A photograph is still uploading."); return; }
    if (!illustrated && !main?.url) { setError("The main photograph did not finish uploading — replace it or try again."); return; }
    const failedExtra = extras.find((p) => !p.url);
    if (failedExtra) { setError("Remove the photograph that failed to upload, or try again."); return; }
    setError(null);
    setSending(true);
    try {
      await api("/api/admin/news", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          excerpt: para.trim(),
          body: detail.trim(),
          category,
          featured,
          illustrated,
          coverPhoto: illustrated ? "" : (main?.url ?? ""),
          photos: illustrated ? [] : extras.map((p) => p.url as string),
        }),
      });
      toast({ title: "Story published", description: "The story is on the newsroom floor." });
      void queryClient.invalidateQueries({ queryKey: ["news"] });
      void queryClient.invalidateQueries({ queryKey: ["feed-news"] });
      nav.navigate("news");
    } catch (e) {
      setError(e instanceof Error ? e.message : "The story could not be published");
    } finally {
      setSending(false);
    }
  }

  /* ---------- tiny lock state for accounts without the keys ---------- */
  if (user && !canPost) {
    return (
      <div className="op-acc-gold mx-auto w-full max-w-xl px-4 pb-6 pt-7">
        <motion.section
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 340, damping: 26 }}
          className="op-card op-wash flex flex-col items-center gap-3.5 px-6 py-16 text-center"
        >
          <span className="op-gem op-pop"><Lock className="h-[18px] w-[18px]" strokeWidth={2.1} /></span>
          <div>
            <p className="text-[14px] font-bold">News posting is off for this account</p>
            <p className="mt-1 text-[11.5px] font-semibold text-muted-foreground">
              A director can switch it on from the staff console.
            </p>
          </div>
        </motion.section>
      </div>
    );
  }

  return (
    <div className="nc-wrap mx-auto w-full max-w-xl px-4 pb-6 pt-7">
      {/* ============ masthead — the newsroom dispatch ============ */}
      <motion.header
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 340, damping: 26 }}
        className="nc-head op-press-flat"
      >
        <span aria-hidden className="nc-head-bar" />
        <span className="nc-head-gem">
          <Feather className="h-[17px] w-[17px]" strokeWidth={2.2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="nc-rail">Newsroom</p>
          <h1 className="font-bricolage text-[20px] font-extrabold leading-tight">
            Compose a <span className="nc-gold">Story</span>
          </h1>
        </div>
        <span className="nc-author-badge">
          <PenLine className="h-3 w-3" strokeWidth={2.4} aria-hidden />
          {user ? user.displayName : "…"} · {badge}
        </span>
      </motion.header>

      {/* ============ the writing — three fields, three word budgets ============ */}
      <motion.section
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05, type: "spring", stiffness: 340, damping: 28 }}
        className="nc-card"
      >
        <p className="nc-rail">The writing · word budgets keep the cards elegant</p>

        {/* headline */}
        <div className="mt-2.5">
          <div className="mb-1.5 flex items-end justify-between gap-3">
            <label htmlFor="nc-title" className="nc-rail nc-rail-strong">Headline</label>
            <WordCounter value={tw} max={MAX_TITLE_WORDS} />
          </div>
          <input
            id="nc-title"
            className="nc-input"
            value={title}
            onChange={(e) => setTitle(clampWords(e.target.value, MAX_TITLE_WORDS))}
            onKeyDown={sendFromKey}
            placeholder="e.g. Comboni debaters take the regional title"
          />
        </div>

        {/* the card paragraph */}
        <div className="mt-3.5">
          <div className="mb-1.5 flex items-end justify-between gap-3">
            <label htmlFor="nc-para" className="nc-rail nc-rail-strong">Card paragraph</label>
            <WordCounter value={pw} max={MAX_PARA_WORDS} />
          </div>
          <textarea
            id="nc-para"
            className="nc-input resize-none leading-relaxed"
            rows={3}
            value={para}
            onChange={(e) => setPara(clampWords(e.target.value, MAX_PARA_WORDS))}
            onKeyDown={sendFromKey}
            placeholder="The concise summary shown on the carousel card — a few clean lines."
          />
        </div>

        {/* the full story */}
        <div className="mt-3.5">
          <div className="mb-1.5 flex items-end justify-between gap-3">
            <label htmlFor="nc-detail" className="nc-rail nc-rail-strong">Detailed story · "See More"</label>
            <WordCounter value={dw} max={MAX_DETAIL_WORDS} progress />
          </div>
          <textarea
            id="nc-detail"
            className="nc-input resize-none leading-relaxed"
            rows={7}
            value={detail}
            onChange={(e) => setDetail(clampWords(e.target.value, MAX_DETAIL_WORDS))}
            onKeyDown={sendFromKey}
            placeholder="The full story, shown on the Blackboard view — up to 220 words."
          />
          <div className="nc-progress" aria-hidden>
            <span className="nc-progress-fill" style={{ width: `${Math.min(100, (dw / MAX_DETAIL_WORDS) * 100)}%` }} />
          </div>
        </div>
      </motion.section>

      {/* ============ category & modes ============ */}
      <motion.section
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.09, type: "spring", stiffness: 340, damping: 28 }}
        className="nc-card mt-4"
      >
        <p className="nc-rail">Category &amp; modes</p>
        <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Story category">
          {NEWS_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={category === c}
              onClick={() => setCategory(c)}
              className={cn("nc-cat", category === c && "nc-cat-on")}
            >
              {catLabel(c)}
            </button>
          ))}
        </div>

        <div className="mt-3.5 flex flex-col gap-2.5">
          <FlagRow
            on={featured}
            onToggle={() => setFeatured(!featured)}
            icon={<BellRing className="h-3.5 w-3.5" strokeWidth={2.3} aria-hidden />}
            title="Pin / priority"
            hint="Pin the story with a gold star beside its date"
          />
          <FlagRow
            on={illustrated}
            onToggle={() => setIllustrated(!illustrated)}
            icon={<Sparkles className="h-3.5 w-3.5" strokeWidth={2.3} aria-hidden />}
            title="Illustrated card"
            hint="Render a 3D category illustration instead of photographs"
          />
        </div>

        {illustrated && (
          <p className="nc-note mt-3">
            <Megaphone className="h-3.5 w-3.5 shrink-0" strokeWidth={2.3} aria-hidden />
            Illustrated mode — the story renders as a sculpted 3D category illustration card; no photographs needed.
          </p>
        )}
      </motion.section>

      {/* ============ the photographs — one hero + up to four supports ============ */}
      {!illustrated && (
        <motion.section
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.13, type: "spring", stiffness: 340, damping: 28 }}
          className="nc-card mt-4"
        >
          <div className="flex items-end justify-between gap-3">
            <p className="nc-rail">Photographs · 1 main + up to {MAX_EXTRA} supporting</p>
            <span className="nc-count-nums">{extras.length} / {MAX_EXTRA}</span>
          </div>

          {/* the main photograph — a wide hero slot with preview & replace */}
          <input ref={mainFileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { void pickMain(e.target.files); }} />
          <div className="nc-hero-slot">
            {main ? (
              <>
                {/* plain <img> is intentional: blob previews, no optimizer needed */}
                <img src={main.preview} alt="Main photograph" className="h-full w-full object-cover" draggable={false} />
                <span className="nc-tag nc-tag-main">Main</span>
                {main.uploading && (
                  <span className="nc-slot-busy"><Loader2 className="h-5 w-5 animate-spin" strokeWidth={2.4} aria-hidden /></span>
                )}
                {!main.uploading && main.url && (
                  <span className="nc-tag nc-tag-ok" aria-label="Uploaded"><Check className="h-2.5 w-2.5" strokeWidth={3.5} aria-hidden /></span>
                )}
                {!main.uploading && main.error && <span className="nc-tag nc-tag-err">{main.error}</span>}
                <div className="nc-slot-actions">
                  <button type="button" onClick={() => mainFileRef.current?.click()} className="nc-slot-btn" aria-label="Replace the main photograph">
                    <Camera className="h-3.5 w-3.5" strokeWidth={2.3} aria-hidden /> Replace
                  </button>
                  <button type="button" onClick={removeMain} className="nc-slot-btn nc-slot-btn-x" aria-label="Remove the main photograph">
                    <X className="h-3.5 w-3.5" strokeWidth={2.6} aria-hidden /> Remove
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={() => mainFileRef.current?.click()}
                className="nc-hero-empty"
                aria-label="Choose the main photograph"
              >
                <span className="nc-head-gem"><ImagePlus className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden /></span>
                <span className="text-[12px] font-extrabold">Main photograph</span>
                <span className="text-[10.5px] font-semibold opacity-80">required · shown large on the card</span>
              </button>
            )}
          </div>

          {/* the supporting photographs */}
          <input ref={extraFileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void pickExtras(e.target.files); }} />
          <div className="mt-2.5 grid grid-cols-4 gap-2">
            <AnimatePresence initial={false}>
              {extras.map((p, i) => (
                <motion.div
                  key={p.id}
                  initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.18 }}
                  className="nc-extra"
                >
                  <img src={p.preview} alt={`Supporting photograph ${i + 2}`} className="h-full w-full object-cover" draggable={false} />
                  {p.uploading && (
                    <span className="nc-slot-busy"><Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.4} aria-hidden /></span>
                  )}
                  {!p.uploading && p.url && (
                    <span className="nc-tag nc-tag-ok" aria-label="Uploaded"><Check className="h-2.5 w-2.5" strokeWidth={3.5} aria-hidden /></span>
                  )}
                  {!p.uploading && p.error && <span className="nc-tag nc-tag-err" title={p.error}>!</span>}
                  <button
                    type="button" onClick={() => promoteToMain(p.id)} className="nc-extra-btn"
                    aria-label={`Promote photograph ${i + 2} to main`}
                  >
                    <Star className="h-3 w-3" strokeWidth={2.6} aria-hidden />
                  </button>
                  <button
                    type="button" onClick={() => removeExtra(p.id)} className="nc-extra-btn nc-extra-btn-x"
                    aria-label={`Remove photograph ${i + 2}`}
                  >
                    <X className="h-3 w-3" strokeWidth={2.6} aria-hidden />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
            {extras.length < MAX_EXTRA && (
              <motion.button
                initial={reduce ? false : { opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.05 }}
                whileTap={reduce ? undefined : { scale: 0.95 }}
                type="button"
                onClick={() => extraFileRef.current?.click()}
                className="nc-extra-add"
                aria-label={`Add supporting photographs — ${MAX_EXTRA - extras.length} more possible`}
              >
                <ImagePlus className="h-4 w-4" strokeWidth={2.2} aria-hidden />
                <span className="text-[9.5px] font-extrabold">Add</span>
              </motion.button>
            )}
          </div>
          {note && <p className="nc-note mt-2" role="alert">{note}</p>}
        </motion.section>
      )}

      {error && (
        <p className="nc-error mt-4" role="alert">{error}</p>
      )}

      {/* ============ publish ============ */}
      <motion.button
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.17, type: "spring", stiffness: 340, damping: 28 }}
        whileTap={reduce ? undefined : { scale: 0.97 }}
        type="button"
        onClick={() => void send()}
        disabled={!canSend}
        className="nc-send"
        style={{ opacity: canSend ? 1 : 0.55, cursor: canSend ? "pointer" : "not-allowed" }}
      >
        {sending
          ? <Loader2 className="h-[18px] w-[18px] animate-spin" strokeWidth={2.4} aria-hidden />
          : <Send className="h-[18px] w-[18px]" strokeWidth={2.4} aria-hidden />}
        {sending ? "Publishing…" : "Publish the story"}
        {!sending && <SquareArrowOutUpRight className="h-4 w-4" strokeWidth={2.2} aria-hidden />}
      </motion.button>
    </div>
  );
}

/* ---------- a flag row — the pin and the illustrated mode ---------- */
function FlagRow({ on, onToggle, icon, title, hint }: {
  on: boolean; onToggle: () => void; icon: React.ReactNode; title: string; hint: string;
}) {
  return (
    <div className="nc-flag">
      <span className={cn("nc-flag-gem", on && "nc-flag-gem-on")}>{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-bold leading-tight">{title}</p>
        <p className="mt-0.5 text-[10.5px] font-semibold text-muted-foreground">{hint}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={title}
        onClick={onToggle}
        className={cn("nc-switch", on && "nc-switch-on")}
      >
        <span className="nc-switch-knob" style={{ left: on ? 22 : 2 }} />
      </button>
    </div>
  );
}

/* ---------- the live word counter — quiet, then amber, then red ---------- */
function WordCounter({ value, max, progress }: { value: number; max: number; progress?: boolean }) {
  const pct = value / max;
  const tone =
    value > max ? "var(--danger, #e11d48)"
    : pct >= 0.85 ? "#b45309"
    : undefined;
  return (
    <span className="nc-wc" style={tone ? { color: tone } : undefined} aria-live="polite">
      {value} / {max} words
      {progress && <span className="nc-wc-sub">{value > max ? "over budget" : `${Math.max(0, max - value)} left`}</span>}
    </span>
  );
}
