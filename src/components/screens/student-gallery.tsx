"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Check, ChevronLeft, ChevronRight, Images, Loader2, Plus, RotateCcw, Sparkles, X,
} from "lucide-react";
import { api, getClientSessionToken } from "@/lib/store";
import { shrinkImageForUpload } from "@/lib/client-upload";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  Scaffold, ScreenHead, Gem, Plate, Well, Key, ChipIn, Engrave,
  ScSkeleton, ScError, ScEmpty,
} from "@/components/student/kit";

/* ================================================================
   GALLERY — THE MOMENT CASCADE (student edition, magenta world).
   The wall of albums as a staggered cascade of photo panels —
   mixed heights, cut corners and a slight stacked tilt, each
   carrying its title under a scrim with a photo-count pin.
   Tapping the photograph pops the sculpted viewer; tapping the
   title opens the collection as a full-screen sheet with its own
   photo river. The viewer keeps the school's own navigation:
   wrap-around stepping, swipe, keyboard and the side keys, with
   the counter engraved. The composer stays exactly where the
   role gate puts it — directors, admins and teachers granted
   canPostGallery — with the same upload queue and publish call.
   ================================================================ */

type Album = {
  id: string;
  title: string;
  description: string;
  category: string;
  coverPhoto: string;
  photos: string[];
  featured: boolean;
  eventDate: string | null;
};

type GalleryPayload = { albums: Album[]; categories: string[] };

type BootUser = { role: string; teacher?: { canPostGallery?: boolean } | null };

type LightboxState = { album: Album; index: number; dir: 1 | -1 };

type Draft = {
  key: string;
  file: File;
  preview: string;
  status: "uploading" | "done" | "error";
  url: string | null;
  message: string | null;
};

const fmtShot = (v: string | null) =>
  v ? new Date(v).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" }) : "";

const photoAlt = (a: Album, i: number) => `${a.title} — photograph ${i + 1} of ${a.photos.length}, Comboni School gallery`;
const photoCount = (n: number) => `${n} ${n === 1 ? "photo" : "photos"}`;

/** each photograph's own aspect ratio, remembered across opens */
const aspectCache = new Map<string, number>();

/* the cascade's varied geometry — heights, widths, tilts, cuts */
const PANEL_HEIGHTS = [178, 206, 156, 190] as const;
const PANEL_WIDTHS = ["w-full", "ml-auto w-[88%]", "w-[96%]", "w-[84%]"] as const;
const PANEL_TILTS = [-1.8, 1.4, -1.1, 1.8] as const;
const PANEL_CUTS = ["sc-cut-tr", "sc-cut-bl", "sc-cut-both", "sc-cut-step"] as const;
const TILE_CUTS = ["sc-cut-tr", "sc-cut-bl", "sc-cut-both", ""] as const;
const TILE_RATIOS = ["4 / 3", "3 / 4", "1 / 1"] as const;

/* ================================================================
   THE SCREEN
   ================================================================ */
export function StudentGallery() {
  const [selected, setSelected] = useState<Album | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);

  const navLightbox = (dir: 1 | -1) =>
    setLightbox((l) =>
      l ? { ...l, dir, index: (l.index + dir + l.album.photos.length) % l.album.photos.length } : l);

  const { data, isLoading, error, refetch } = useQuery<GalleryPayload>({
    queryKey: ["gallery"],
    queryFn: () => api("/api/gallery"),
  });

  /* who may publish — the admin trio always, plus teachers granted the flag */
  const { data: boot } = useQuery<{ user: BootUser }>({
    queryKey: ["bootstrap"],
    queryFn: () => api<{ user: BootUser }>("/api/bootstrap"),
    staleTime: 30_000,
  });
  const user = boot?.user;
  const canCompose =
    !!user &&
    (user.role === "ACADEMIC_ADMIN" || user.role === "SUPER_ADMIN" || user.role === "DIRECTOR" || !!user.teacher?.canPostGallery);

  /* lightbox keys: ← → navigate, Esc closes; lock body scroll while popped */
  useEffect(() => {
    if (!lightbox) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
      else if (e.key === "ArrowRight") navLightbox(1);
      else if (e.key === "ArrowLeft") navLightbox(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [lightbox]);

  /* the collection sheet rests the page beneath it; Escape seats it —
     unless the lightbox is up, which owns the keys */
  useEffect(() => {
    if (!selected) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (lightbox) return;
      if (e.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [selected, lightbox]);

  /** pop a photograph in place */
  const openPhoto = (album: Album, index: number) =>
    setLightbox({ album, index, dir: 1 });

  if (isLoading) return <GallerySkeleton />;

  if (error) {
    return (
      <Scaffold accent="magenta" className="pb-10">
        <ScreenHead overline="Moments" title="Gallery" tone="magenta" />
        <ScError message={error instanceof Error ? error.message : "The gallery could not be loaded."} onRetry={refetch} />
      </Scaffold>
    );
  }

  const albums = data?.albums ?? [];
  const totalPhotos = albums.reduce((n, a) => n + a.photos.length, 0);

  return (
    <Scaffold accent="magenta" className="pb-10">
      <ScreenHead
        overline="Moments"
        title="Gallery"
        tone="magenta"
        action={canCompose ? (
          <button
            onClick={() => setComposerOpen(true)}
            className="sc-key sc-key-gold sc-focus grid h-11 w-11 place-items-center"
            style={{ borderRadius: 15 }}
            aria-label="Create a new album"
          >
            <Plus className="h-[19px] w-[19px]" strokeWidth={2.2} />
          </button>
        ) : (
          <ChipIn className="text-[color:var(--sc-ink-faint)]">{albums.length} {albums.length === 1 ? "collection" : "collections"}</ChipIn>
        )}
      />

      {/* the tally — engraved data under the masthead rule */}
      {albums.length > 0 && (
        <p className="sc-data sc-in sc-in-2 mb-5 text-[10px] font-bold uppercase tracking-[0.16em] text-[color:var(--sc-ink-faint)]">
          {totalPhotos.toLocaleString()} moments · {albums.length} {albums.length === 1 ? "collection" : "collections"}
        </p>
      )}

      {albums.length === 0 ? (
        <ScEmpty
          icon={Images}
          title="No albums yet"
          hint="School life photographs land here."
        />
      ) : (
        /* the cascade — a staggered descent of photo panels */
        <div className="space-y-4">
          {albums.map((a, i) => (
            <AlbumPanel
              key={a.id}
              album={a}
              index={i}
              onOpenAlbum={() => setSelected(a)}
              onPopPhoto={(idx) => openPhoto(a, idx)}
            />
          ))}
        </div>
      )}

      {/* the collection sheet — the whole screen given over to one album */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {selected && (
            <motion.div
              key="album-sheet"
              role="dialog"
              aria-modal="true"
              aria-label={`Collection — ${selected.title}`}
              className="fixed inset-0 z-[70] flex flex-col"
              style={{ background: "var(--sc-page)" }}
              initial={{ opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 26 }}
              transition={{ duration: 0.26, ease: "easeOut" }}
            >
              <AlbumSheet
                album={selected}
                onClose={() => setSelected(null)}
                onOpenPhoto={(index) => openPhoto(selected, index)}
              />
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}

      {/* the album composer — photos first, details after (publishers only) */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {composerOpen && (
            <AlbumComposer key="album-composer" open={composerOpen} onOpenChange={setComposerOpen} />
          )}
        </AnimatePresence>,
        document.body,
      )}

      {/* the lightbox — the photograph itself, alone, full-screen */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {lightbox && (
            <ScLightbox
              key="gallery-lightbox"
              album={lightbox.album}
              index={lightbox.index}
              dir={lightbox.dir}
              onClose={() => setLightbox(null)}
              onNav={navLightbox}
            />
          )}
        </AnimatePresence>,
        document.body,
      )}
    </Scaffold>
  );
}

/* ================================================================
   THE ALBUM PANEL — one panel of the cascade. The photograph
   pops the viewer; the title scrim beneath opens the collection;
   the photo-count pin floats as gold hardware on the corner.
   ================================================================ */
function AlbumPanel({ album, index, onOpenAlbum, onPopPhoto }: {
  album: Album; index: number; onOpenAlbum: () => void; onPopPhoto: (idx: number) => void;
}) {
  const reduce = !!useReducedMotion();
  const count = album.photos.length;
  const date = album.eventDate ? fmtShot(album.eventDate) : "";
  const cover = album.photos[0] ?? album.coverPhoto;
  const height = PANEL_HEIGHTS[index % 4];
  const tilt = PANEL_TILTS[index % 4];
  const cut = PANEL_CUTS[index % 4];

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 22, rotate: tilt * 2.2 }}
      animate={{ opacity: 1, y: 0, rotate: tilt }}
      transition={{ type: "spring", stiffness: 300, damping: 26, delay: Math.min(index * 0.06, 0.42) }}
      className={PANEL_WIDTHS[index % 4]}
      aria-label={`${album.title} — ${photoCount(count)}`}
    >
      <div className="sc-drop-2 relative" style={{ height }}>
        {/* the cover photograph — pops the viewer from this exact panel */}
        <button
          type="button"
          onClick={count > 0 ? () => onPopPhoto(0) : onOpenAlbum}
          aria-label={count > 0 ? `Open photograph 1 of ${count} — ${album.title}` : `Open collection ${album.title}`}
          className="sc-focus absolute inset-0 h-full w-full p-0"
        >
          <div className={cn(cut, "h-full w-full overflow-hidden")} style={{ borderRadius: 22 }}>
            {cover ? (
              <img
                src={cover}
                alt={photoAlt(album, 0)}
                loading="lazy"
                decoding="async"
                draggable={false}
                className="h-full w-full select-none object-cover"
              />
            ) : (
              <div className="grid h-full w-full place-items-center" style={{ background: "var(--sc-well)" }}>
                <Gem icon={Images} size="lg" style={{ color: "var(--sc-magenta)" }} />
              </div>
            )}
            <span
              aria-hidden
              className="absolute inset-0"
              style={{ background: "linear-gradient(184deg, transparent 42%, rgba(16,13,20,.74))" }}
            />
          </div>
        </button>

        {/* the photo-count pin — floating gold hardware */}
        {count > 1 && (
          <span
            className="sc-capsule absolute right-3 top-3 z-[3] inline-flex items-center gap-1.5 px-2.5 py-1 text-[9.5px] font-extrabold tracking-[0.1em] text-[#332406]"
            style={{
              background: "linear-gradient(180deg, var(--sc-gold-3), var(--sc-gold-2))",
              boxShadow: "inset 0 1px 0 rgba(255,255,255,.65), 0 2px 6px -1px rgba(0,0,0,.5)",
            }}
            aria-label={`${photoCount(count)} inside`}
          >
            <Images className="h-3 w-3" strokeWidth={2.2} />
            {count}
          </span>
        )}

        {/* the title scrim — its own reserved row, opens the collection */}
        <button
          type="button"
          onClick={onOpenAlbum}
          aria-label={`Open collection ${album.title}`}
          className="sc-focus absolute inset-x-0 bottom-0 z-[2] p-3.5 pt-10 text-left"
        >
          <p className="sc-label" style={{ color: "rgba(246,238,221,.8)" }}>{album.category}</p>
          <p className="sc-display mt-1 truncate text-[15.5px] leading-tight text-[#f7f1e2]">{album.title}</p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="sc-data truncate text-[9px] font-bold uppercase tracking-[0.12em] text-[#f7f1e2]/75">
              {date || photoCount(count)}
            </span>
            <span className="sc-data shrink-0 text-[9px] font-bold uppercase tracking-[0.12em] text-[#f7f1e2]/75">
              {photoCount(count)}
            </span>
          </div>
        </button>
      </div>
    </motion.div>
  );
}

/* ================================================================
   THE COLLECTION SHEET — the whole screen given over to one
   album: a back key, the title and its story, then the album's
   photographs as a river of cut-corner tiles of varied aspect.
   ================================================================ */
function AlbumSheet({ album, onClose, onOpenPhoto }: {
  album: Album; onClose: () => void; onOpenPhoto: (index: number) => void;
}) {
  const reduce = !!useReducedMotion();
  const count = album.photos.length;
  const shot = album.eventDate ? fmtShot(album.eventDate) : "";

  return (
    <>
      <div
        className="shrink-0 border-b px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] pr-16"
        style={{ borderColor: "var(--sc-line)", background: "linear-gradient(180deg, var(--sc-plate-hi), var(--sc-plate))" }}
      >
        <button
          onClick={onClose}
          className="sc-key sc-focus absolute right-4 top-[max(1rem,env(safe-area-inset-top))] grid h-11 w-11 place-items-center"
          style={{ borderRadius: 15 }}
          aria-label="Close collection"
        >
          <X className="h-[18px] w-[18px]" strokeWidth={2.2} />
        </button>

        <div className="flex items-center gap-2.5">
          <span className="sc-rule" style={{ width: 18, height: 14 }} aria-hidden />
          <p className="sc-label" style={{ color: "var(--sc-magenta-ink)" }}>From the gallery</p>
        </div>
        <h2 className="sc-display mt-2 text-[clamp(1.35rem,5.6vw,1.7rem)] leading-[1.05] text-[color:var(--sc-ink)]">
          {album.title}
        </h2>
        {album.description && (
          <p className="mt-2 line-clamp-2 text-[12.5px] leading-relaxed text-[color:var(--sc-ink-soft)]">
            {album.description}
          </p>
        )}
        <p className="sc-data mt-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[color:var(--sc-ink-faint)]">
          {shot ? `${shot} · ` : ""}{photoCount(count)}
        </p>
      </div>

      {/* the spread — a staggered river of photographs */}
      <div className="sc-scroll flex-1 overflow-y-auto overscroll-contain px-4 pb-16 pt-4">
        <div className="grid grid-cols-2 gap-3.5">
          {album.photos.map((src, i) => {
            const wide = i % 5 === 0;
            const cut = TILE_CUTS[i % 4];
            return (
              <motion.button
                key={`${src}-${i}`}
                type="button"
                initial={reduce ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.045, 0.4), duration: 0.26, ease: "easeOut" }}
                onClick={() => onOpenPhoto(i)}
                aria-label={`Open photograph ${i + 1} of ${count} — ${album.title}`}
                className={cn("sc-drop-1 relative overflow-hidden p-0", wide && "col-span-2")}
                style={{ aspectRatio: wide ? "16 / 9" : TILE_RATIOS[i % 3], borderRadius: 18 }}
              >
                <div className={cn("h-full w-full overflow-hidden", cut)}>
                  <img
                    src={src}
                    alt={photoAlt(album, i)}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    className="h-full w-full select-none object-cover"
                  />
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </>
  );
}

/* ================================================================
   THE SCULPTED LIGHTBOX — the photograph alone on the night.
   It settles to its own remembered aspect ratio; swipe, keys
   and the side keys step through the album (wrap-around); the
   caption rides an ivory plate with the counter engraved.
   ================================================================ */
function ScLightbox({ album, index, dir, onClose, onNav }: {
  album: Album; index: number; dir: 1 | -1; onClose: () => void; onNav: (dir: 1 | -1) => void;
}) {
  const reduce = !!useReducedMotion();
  const total = album.photos.length;
  const [ratio, setRatio] = useState<number>(() => aspectCache.get(album.photos[index]) ?? 4 / 3);

  const go = (d: 1 | -1) => {
    if (total > 1) onNav(d);
  };

  const onImgLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.naturalWidth && img.naturalHeight) {
      const r = img.naturalWidth / img.naturalHeight;
      aspectCache.set(album.photos[index], r);
      setRatio(r);
    }
  };

  return (
    <motion.div
      className="pointer-events-auto fixed inset-0 z-[95] flex flex-col items-center justify-center px-4"
      style={{
        background:
          "radial-gradient(120% 90% at 50% 30%, color-mix(in srgb, var(--sc-night-2) 88%, #fff 6%) 0%, var(--sc-night) 68%)",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0 : 0.2 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Photograph"
    >
      {/* the close key — gold hardware */}
      <button
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        className="sc-key sc-key-gold sc-focus absolute right-3 top-[max(0.9rem,env(safe-area-inset-top))] z-10 grid h-11 w-11 place-items-center"
        style={{ borderRadius: 15 }}
        aria-label="Close photo"
      >
        <X className="h-[18px] w-[18px]" strokeWidth={2.2} />
      </button>

      {/* the print — settles to its own aspect ratio */}
      <motion.div
        className="relative overflow-hidden"
        style={{
          width: `min(92vw, 720px, calc(76dvh * ${ratio}))`,
          aspectRatio: String(ratio),
          background: "#0c0d13",
          borderRadius: 18,
          boxShadow: "0 18px 44px -18px rgba(0,0,0,.7)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <AnimatePresence initial={false} custom={dir}>
          <motion.img
            key={`${album.id}-${index}`}
            src={album.photos[index]}
            alt={photoAlt(album, index)}
            custom={dir}
            variants={{
              enter: (d: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: d * 52 }),
              center: { opacity: 1, x: 0, transition: { duration: reduce ? 0 : 0.26, ease: "easeOut" } },
              exit: { opacity: 0, transition: { duration: 0.14 } },
            }}
            initial="enter"
            animate="center"
            exit="exit"
            onLoad={onImgLoad}
            drag={total > 1 ? "x" : false}
            dragDirectionLock
            dragElastic={0.2}
            dragMomentum={false}
            dragConstraints={{ left: 0, right: 0 }}
            onDragEnd={(_, info) => {
              if (info.offset.x < -72 || info.velocity.x < -480) go(1);
              else if (info.offset.x > 72 || info.velocity.x > 480) go(-1);
            }}
            className="absolute inset-0 h-full w-full touch-pan-y select-none object-cover"
            draggable={false}
            decoding="async"
          />
        </AnimatePresence>

        {/* the walking keys — night hardware flanking the print */}
        {total > 1 && (
          <>
            <button
              onClick={(e) => { e.stopPropagation(); go(-1); }}
              className="sc-key sc-key-night sc-focus absolute left-2.5 top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center"
              style={{ borderRadius: 15 }}
              aria-label="Previous photo"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={2.25} />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); go(1); }}
              className="sc-key sc-key-night sc-focus absolute right-2.5 top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center"
              style={{ borderRadius: 15 }}
              aria-label="Next photo"
            >
              <ChevronRight className="h-5 w-5" strokeWidth={2.25} />
            </button>
          </>
        )}
      </motion.div>

      {/* the caption plate — album title and the engraved counter */}
      <div className="mt-3.5 flex max-w-[92vw] items-center gap-2.5 px-2" onClick={(e) => e.stopPropagation()}>
        <Plate shape="flag" elev="sm" className="flex items-center gap-3 px-4 py-2.5">
          <p className="sc-display max-w-[44vw] truncate text-[13px] leading-none text-[color:var(--sc-ink)]">{album.title}</p>
          {total > 1 && (
            <Well shape="capsule" shallow className="grid shrink-0 place-items-center px-2.5 py-1.5">
              <span className="flex items-baseline gap-1">
                <Engrave value={index + 1} size="sm" className="leading-none text-[color:var(--sc-ink)]" />
                <span className="sc-data text-[10px] font-bold text-[color:var(--sc-ink-faint)]">/ {total}</span>
              </span>
            </Well>
          )}
        </Plate>
      </div>
    </motion.div>
  );
}

/* ================================================================
   THE COMPOSER — photos first, details after. The upload queue
   (one photograph at a time), the per-photo retry, and the
   publish call to /api/admin/gallery are the school's own.
   ================================================================ */
async function uploadPhoto(file: File, signal: AbortSignal): Promise<string> {
  file = await shrinkImageForUpload(file); // photos ≤1600px — fits the serverless body cap
  const fd = new FormData();
  fd.append("file", file);
  const token = getClientSessionToken();
  // FormData sets its own Content-Type — never set it manually here
  const res = await fetch("/api/uploads", {
    method: "POST",
    headers: token ? { "x-session-token": token } : undefined,
    body: fd,
    signal,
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

function AlbumComposer({ open: _open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  void _open;
  const reduce = !!useReducedMotion();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const queueRef = useRef<{ key: string; file: File }[]>([]);
  const runningRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  const done = drafts.filter((d) => d.status === "done" && d.url);
  const uploadingCount = drafts.filter((d) => d.status === "uploading").length;

  function addFiles(files: FileList | File[]) {
    const fresh: Draft[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) continue;
      const tooBig = file.size > 15 * 1024 * 1024;
      const key = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      fresh.push({
        key,
        file,
        preview: URL.createObjectURL(file),
        status: tooBig ? "error" : "uploading",
        url: null,
        message: tooBig ? "Too large — 15 MB max" : null,
      });
      if (!tooBig) queueRef.current.push({ key, file });
    }
    if (fresh.length === 0) return;
    setDrafts((ds) => [...ds, ...fresh]);
    if (fresh.some((d) => d.status === "uploading")) void runQueue();
  }

  /** photos go up strictly one at a time, chips flip uploading → done */
  async function runQueue() {
    if (runningRef.current) return;
    runningRef.current = true;
    abortRef.current = new AbortController();
    try {
      while (queueRef.current.length) {
        const job = queueRef.current.shift()!;
        try {
          const url = await uploadPhoto(job.file, abortRef.current.signal);
          setDrafts((ds) => ds.map((d) => (d.key === job.key ? { ...d, status: "done", url } : d)));
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") break;
          const message = e instanceof Error ? e.message : "The photo could not be uploaded";
          setDrafts((ds) => ds.map((d) => (d.key === job.key ? { ...d, status: "error", message } : d)));
        }
      }
    } finally {
      runningRef.current = false;
    }
  }

  function retry(key: string) {
    const draft = drafts.find((d) => d.key === key);
    if (!draft) return;
    setDrafts((ds) => ds.map((d) => (d.key === key ? { ...d, status: "uploading", message: null } : d)));
    queueRef.current.push({ key, file: draft.file });
    void runQueue();
  }

  function removeDraft(key: string) {
    setDrafts((ds) => {
      const target = ds.find((d) => d.key === key);
      if (target) URL.revokeObjectURL(target.preview);
      return ds.filter((d) => d.key !== key);
    });
    queueRef.current = queueRef.current.filter((j) => j.key !== key);
  }

  function resetComposer() {
    abortRef.current?.abort();
    queueRef.current = [];
    setDrafts((ds) => {
      ds.forEach((d) => URL.revokeObjectURL(d.preview));
      return [];
    });
    setTitle("");
    setCaption("");
    setError(null);
    setSubmitting(false);
    setDragOver(false);
  }

  function requestClose(v: boolean) {
    if (!v) resetComposer();
    onOpenChange(v);
  }

  async function publish() {
    if (submitting) return;
    if (done.length === 0) { setError("Add at least one photo first."); return; }
    if (!title.trim()) { setError("Give the album a title."); return; }
    if (uploadingCount > 0) { setError("Still uploading — one moment."); return; }
    setError(null);
    setSubmitting(true);
    try {
      await api("/api/admin/gallery", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          description: caption.trim(),
          coverPhoto: done[0].url,
          photos: done.map((d) => d.url),
        }),
      });
      toast({ title: "Album published", description: `${photoCount(done.length)} added to The Gallery for the whole school.` });
      resetComposer();
      onOpenChange(false);
      void queryClient.invalidateQueries({ queryKey: ["gallery"] });
    } catch (e) {
      setError(e instanceof Error ? e.message : "The album could not be published");
    } finally {
      setSubmitting(false);
    }
  }

  const hint = submitting
    ? ""
    : uploadingCount > 0
      ? `${uploadingCount} ${uploadingCount === 1 ? "photo" : "photos"} still uploading`
      : done.length === 0
        ? "Add photos to publish"
        : !title.trim()
          ? "Add a title next"
          : `${photoCount(done.length)} ready`;

  const inputClass =
    "sc-well sc-s2 sc-focus w-full px-3.5 py-3 text-[13px] font-semibold text-[color:var(--sc-ink)] placeholder:font-medium placeholder:text-[color:var(--sc-ink-faint)]";

  return (
    <>
      <motion.div
        key="composer-backdrop"
        className="fixed inset-0 z-[75] bg-black/45"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => requestClose(false)}
        aria-hidden
      />
      <motion.div
        key="composer-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="New album"
        className="fixed inset-x-0 bottom-0 z-[80] mx-auto w-full max-w-[440px] px-3"
        style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}
        initial={{ y: "104%" }}
        animate={{ y: 0 }}
        exit={{ y: "104%" }}
        transition={reduce ? { duration: 0.18 } : { type: "spring", stiffness: 380, damping: 40 }}
      >
        <Plate shape="s1" className="sc-acc-magenta flex max-h-[90dvh] flex-col overflow-hidden p-3">
          <div className="mb-2 flex items-center justify-between px-2 pt-1">
            <span className="sc-sheet-grab" aria-hidden />
            <button
              onClick={() => requestClose(false)}
              aria-label="Close the composer"
              className="sc-chip sc-focus grid h-9 w-9 place-items-center"
            >
              <X className="h-4 w-4 text-[color:var(--sc-ink-soft)]" strokeWidth={2.4} />
            </button>
          </div>

          <div className="px-2 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="sc-rule" style={{ width: 16, height: 12 }} aria-hidden />
              <p className="sc-label" style={{ color: "var(--sc-magenta-ink)" }}>Gallery</p>
            </div>
            <h2 className="sc-display mt-1.5 text-[22px] leading-tight text-[color:var(--sc-ink)]">New album</h2>
            <p className="mt-1 text-[12px] font-medium text-[color:var(--sc-ink-soft)]">
              Photos first — the details take seconds.
            </p>
          </div>

          <div className="sc-scroll flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
            {/* ① the drop zone — first and biggest action */}
            <motion.button
              type="button"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); if (e.dataTransfer.files) addFiles(e.dataTransfer.files); }}
              whileTap={reduce ? undefined : { scale: 0.985 }}
              className="sc-well sc-s1 flex min-h-[168px] w-full flex-col items-center justify-center gap-2.5 text-center"
              style={{
                borderWidth: 2,
                borderStyle: "dashed",
                borderColor: dragOver ? "var(--sc-magenta)" : "color-mix(in srgb, var(--sc-magenta) 45%, transparent)",
                transition: "border-color 160ms ease",
              }}
              aria-label="Add photos — opens the photo picker"
            >
              <Gem icon={Images} size="lg" on />
              <span className="sc-display text-[16px] text-[color:var(--sc-ink)]">Add photos</span>
              <span className="text-[11.5px] font-medium text-[color:var(--sc-ink-soft)]">Tap to choose — up to 15 MB each</span>
            </motion.button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = "";
              }}
              aria-hidden
            />

            {/* per-photo progress tiles */}
            {drafts.length > 0 && (
              <div className="mt-4 grid grid-cols-4 gap-2">
                {drafts.map((d) => (
                  <div
                    key={d.key}
                    className="sc-drop-1 relative aspect-square overflow-hidden"
                    style={{ borderRadius: 14, background: "var(--sc-well)" }}
                  >
                    <img src={d.preview} alt={d.file.name} className="h-full w-full object-cover" draggable={false} />
                    {d.status === "uploading" && (
                      <div className="absolute inset-0 grid place-items-center bg-black/50">
                        <Loader2 className="h-5 w-5 animate-spin text-white" aria-label="Uploading" />
                      </div>
                    )}
                    {d.status === "done" && (
                      <span
                        className="sc-gem sc-gem-on absolute bottom-1 left-1 grid h-5 w-5 place-items-center"
                        style={{ ["--sc-acc" as string]: "var(--sc-green)" }}
                      >
                        <Check className="relative z-10 h-3 w-3" strokeWidth={3} />
                      </span>
                    )}
                    {d.status === "error" && (
                      <button
                        type="button"
                        onClick={() => retry(d.key)}
                        className="absolute inset-0 grid place-items-center"
                        style={{ background: "color-mix(in srgb, var(--sc-coral) 62%, transparent)" }}
                        aria-label={`Retry uploading ${d.file.name}${d.message ? ` — ${d.message}` : ""}`}
                        title={d.message ?? "Retry"}
                      >
                        <RotateCcw className="h-4 w-4 text-white" strokeWidth={2} />
                      </button>
                    )}
                    {d.status !== "uploading" && (
                      <button
                        type="button"
                        onClick={() => removeDraft(d.key)}
                        className="sc-chip absolute right-1 top-1 grid h-6 w-6 place-items-center"
                        aria-label={`Remove ${d.file.name}`}
                      >
                        <X className="h-3 w-3 text-[color:var(--sc-ink)]" strokeWidth={2.5} />
                      </button>
                    )}
                  </div>
                ))}
                {/* add more */}
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="grid aspect-square place-items-center"
                  style={{
                    borderWidth: 2,
                    borderStyle: "dashed",
                    borderRadius: 14,
                    borderColor: "color-mix(in srgb, var(--sc-magenta) 40%, transparent)",
                    color: "var(--sc-magenta-ink)",
                  }}
                  aria-label="Add more photos"
                >
                  <Plus className="h-5 w-5" strokeWidth={2} />
                </button>
              </div>
            )}

            {/* ② details — revealed once the photos exist */}
            {done.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: reduce ? 0 : 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reduce ? 0 : 0.3 }}
                className="mt-5 space-y-3.5"
              >
                <input
                  className={cn(inputClass, "sc-display text-[14px]")}
                  placeholder="Album title — e.g. Sports Day"
                  value={title}
                  maxLength={80}
                  onChange={(e) => setTitle(e.target.value)}
                  aria-label="Album title"
                />
                <textarea
                  className={cn(inputClass, "resize-none")}
                  placeholder="Caption (optional)"
                  value={caption}
                  rows={2}
                  maxLength={220}
                  onChange={(e) => setCaption(e.target.value)}
                  aria-label="Album caption"
                />
              </motion.div>
            )}

            {error && (
              <p role="alert" className="mt-4 text-center text-[12px] font-semibold" style={{ color: "var(--sc-coral-ink)" }}>
                {error}
              </p>
            )}
          </div>

          {/* ③ publish — the one big key */}
          <div className="shrink-0 px-2 pb-1 pt-3">
            <Key
              variant="gold"
              onClick={() => void publish()}
              disabled={submitting || done.length === 0 || !title.trim() || uploadingCount > 0}
              className="h-14 w-full text-[15px]"
              style={submitting || done.length === 0 || !title.trim() || uploadingCount > 0
                ? { filter: "saturate(0.4) opacity(0.62)" }
                : undefined}
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" strokeWidth={1.9} />}
              {submitting ? "Publishing…" : "Publish album"}
            </Key>
            {hint && (
              <p className="mt-2 text-center text-[11px] font-medium text-[color:var(--sc-ink-faint)]">{hint}</p>
            )}
          </div>
        </Plate>
      </motion.div>
    </>
  );
}

/* ---------------- loading — the cascade's ghosts ---------------- */
function GallerySkeleton() {
  return (
    <Scaffold accent="magenta" className="pb-10">
      <div className="mb-5 pt-1">
        <ScSkeleton className="h-2.5 w-24" />
        <ScSkeleton className="mt-2.5 h-8 w-32" style={{ borderRadius: 16 }} />
      </div>
      <ScSkeleton className="h-[178px] w-full" style={{ borderRadius: 22 }} />
      <ScSkeleton className="mt-4 ml-auto h-[158px] w-[88%]" style={{ borderRadius: 22 }} />
      <ScSkeleton className="mt-4 h-[190px] w-[96%]" style={{ borderRadius: 22 }} />
      <ScSkeleton className="mt-4 h-[168px] w-[84%]" style={{ borderRadius: 22 }} />
    </Scaffold>
  );
}
