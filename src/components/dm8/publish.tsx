"use client";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ImagePlus, Images, Megaphone, Plus, RotateCw, Send, X,
  type LucideIcon,
} from "lucide-react";
import { StudentNewsCoverflow } from "@/components/screens/news-coverflow";
import { GalleryScreen } from "@/components/screens/gallery";
import { api } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import {
  D8Header, D8Popup, FieldRow, Gel, Spin, uploadImages, useImagePicker, useScreenTheme,
  type PickedImage, type ThemeT,
} from "./kit";

/* ============================================================
   PUBLISH — News & Gallery.
   The Director reads the exact rooms the students read
   (StudentNewsCoverflow / GalleryScreen, rendered untouched
   below the header) and adds one power on top: crisp publish
   pills. Publishing writes through the audited admin APIs and
   invalidates the student-facing caches, so the story or album
   is live in every mode the moment it lands.
   ============================================================ */

const IMG_MAX_BYTES = 6 * 1024 * 1024;
const NEWS_MAX_TITLE = 60;
const NEWS_MAX_BODY = 140;

/* ============================================================
   POPUP SCOPE — D8Popup portals to <body>, escaping the
   screen's [data-t] theme and the accent ring, so every publish
   modal carries a marker div and re-themes the portaled frame
   (dark = accent ring on obsidian; light = creamy accent room)
   through :has() rules. Mirrors the other dm8 flows' pattern.
   ============================================================ */

function PopScope({ mark, theme, accent, accentDeep, children }: {
  mark: string; theme: ThemeT; accent: string; accentDeep: string; children: ReactNode;
}) {
  return (
    <>
      <style>{
`.d8-pop-backdrop:has(.${mark}[data-t="dark"]) {
  color: #eef0f6;
  --pop-ring-outer: linear-gradient(150deg, color-mix(in srgb, ${accent} 72%, #fff), ${accentDeep} 55%, color-mix(in srgb, ${accent} 50%, #cfd3e8));
}
.d8-pop-backdrop:has(.${mark}[data-t="light"]) {
  color: #241f31;
  --pop-bg: linear-gradient(170deg, #fffdf8, #fbf4ec);
  --pop-ring-outer: linear-gradient(150deg, ${accent}, ${accentDeep} 78%);
  --pop-ring-inner: color-mix(in srgb, ${accent} 45%, transparent);
  --pop-backdrop: rgba(36,25,54,0.42);
  --pop-head-bg: color-mix(in srgb, ${accent} 7%, transparent);
  --pop-edge: rgba(24,20,31,0.09);
  --sec-bg: #faf5ea;
  --sec-edge: rgba(24,20,31,0.08);
  --key-ink: #241f31;
  --chip-ink: #3a3448;
  --input-ink: #1c1728;
  --input-bg: #ffffff;
  --input-edge: rgba(24,20,31,0.12);
  --input-ph: #8a8494;
  --input-focus: color-mix(in srgb, ${accent} 60%, transparent);
  --input-focus-ring: color-mix(in srgb, ${accent} 18%, transparent);
}
.d8-pop-backdrop:has(.${mark}[data-t="light"]) .d8-key {
  background: linear-gradient(180deg, #ffffff, #f2f0ea);
  border-color: rgba(24,20,31,0.12);
  color: #241f31;
  box-shadow: inset 0 1px 0 #ffffff, 0 6px 16px rgba(24,20,31,0.09);
}
.d8-pop-backdrop:has(.${mark}[data-t="light"]) .d8-chip {
  background: rgba(255,255,255,0.72);
  border-color: rgba(24,20,31,0.1);
  color: #3a3448;
}
.d8-pop-backdrop:has(.${mark}[data-t="light"]) .d8-pp-add {
  background: rgba(24,20,31,0.04);
}`
      }</style>
      <div className={mark} data-t={theme}>{children}</div>
    </>
  );
}

/* a crisp accent pill for the header's right slot — reads on both themes */
function HeadPill({ icon: Icon, label, c1, c2, onClick }: {
  icon: LucideIcon; label: string; c1: string; c2: string; onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="d8-key d8-press"
      style={{
        padding: "9px 13px",
        fontSize: "0.72rem",
        color: "#fff",
        whiteSpace: "nowrap",
        border: "1px solid rgba(255,255,255,0.24)",
        background: `radial-gradient(120% 150% at 16% 6%, rgba(255,255,255,0.26), transparent 44%), linear-gradient(168deg, ${c1}, ${c2})`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.3), 0 10px 20px -8px ${c1}99`,
      }}
    >
      <Icon size={13.5} strokeWidth={2.6} />
      {label}
    </button>
  );
}

/* labeled field head without label semantics — image pickers need no focus-forwarding */
function FieldHead({ label, hint }: { label: string; hint?: string }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-2">
      <span className="d8-label opacity-60">{label}</span>
      {hint && <span className="text-[0.66rem] font-bold opacity-45">{hint}</span>}
    </div>
  );
}

/* one thumbnail frame with its remove × — shared by both composers */
function PickThumb({ url, onRemove, accent }: { url: string; onRemove: () => void; accent: string }) {
  return (
    <span className="relative inline-block" style={{ width: 70, height: 70 }}>
      <span className="d8-pick block h-full w-full">
        <img src={url} alt="" draggable={false} className="h-full w-full select-none object-cover" />
      </span>
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remove photo"
        className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full"
        style={{ background: accent, color: "#fff", border: "1.5px solid rgba(255,255,255,0.7)", boxShadow: "0 3px 10px rgba(0,0,0,0.55)" }}
      >
        <X size={11} strokeWidth={2.8} />
      </button>
    </span>
  );
}

/* the dashed "add more" tile next to the thumbnails — owns its file-dialog trigger */
function PickAdd({ inputRef, ariaLabel }: {
  inputRef: React.RefObject<HTMLInputElement | null>; ariaLabel: string;
}) {
  return (
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      aria-label={ariaLabel}
      className="d8-pick d8-pp-add grid place-items-center"
      style={{ width: 70, height: 70, borderStyle: "dashed", background: "rgba(255,255,255,0.04)" }}
    >
      <ImagePlus size={19} strokeWidth={2} className="opacity-60" />
    </button>
  );
}

/* ============================================================
   NEWS — the students' reading room + the publish pen.
   ============================================================ */

export function D8NewsView({ onBack, unreadNotifications }: { onBack: () => void; unreadNotifications: number }) {
  const { theme, toggle } = useScreenTheme("publish", "dark");
  const [open, setOpen] = useState(false);

  return (
    <div className="d8-publish d8-scroll absolute inset-0 flex flex-col pb-[calc(112px+env(safe-area-inset-bottom))]" data-t={theme}>
      <D8Header
        title="News"
        subtitle="Latest Updates"
        titleSize="1.28rem"
        theme={theme}
        onToggleTheme={toggle}
        unreadNotifications={unreadNotifications}
        back={{ onClick: onBack, label: "Back to School hub" }}
        right={<HeadPill icon={Plus} label="Add News" c1="#e11d48" c2="#881337" onClick={() => setOpen(true)} />}
      />
      {/* the students' own carousel reading room — untouched, exactly as student mode renders it */}
      <div className="relative min-h-0 flex-1">
        <StudentNewsCoverflow />
      </div>
      <NewsComposer open={open} onClose={() => setOpen(false)} theme={theme} />
    </div>
  );
}

function NewsComposer({ open, onClose, theme }: { open: boolean; onClose: () => void; theme: ThemeT }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);
  const { images: picked, pick, remove, clear } = useImagePicker();
  const fileInput = useRef<HTMLInputElement>(null);

  const dirty = title.trim() !== "" || desc.trim() !== "" || picked.length > 0;

  const close = () => {
    if (busy) return; /* never drop an upload mid-flight */
    setTitle("");
    setDesc("");
    clear(); /* revokes the object URLs */
    onClose();
  };

  const onFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    if (picked.length >= 5) {
      toast({ title: "Five photos is the deck's limit", description: "Remove one before attaching another.", variant: "destructive" });
      return;
    }
    const bad = Array.from(list).filter((f) => !f.type.startsWith("image/") || f.size > IMG_MAX_BYTES);
    if (bad.length > 0) {
      toast({
        title: "Some files were skipped",
        description: "Only photographs up to 6 MB each can be attached.",
        variant: "destructive",
      });
    }
    pick(list, { limit: 5 });
  };

  const submit = async () => {
    const t = title.trim();
    const d = desc.trim();
    if (!t) {
      toast({ title: "Add a title first", description: "The headline is required.", variant: "destructive" });
      return;
    }
    if (!d) {
      toast({ title: "Add a description first", description: "The story text is required.", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const photos = picked.length > 0 ? await uploadImages(picked) : [];
      await api("/api/admin/news", {
        method: "POST",
        body: JSON.stringify({
          title: t,
          excerpt: d.slice(0, NEWS_MAX_BODY),
          body: d,
          category: "COMMUNITY",
          coverPhoto: photos[0] ?? "",
          photos,
        }),
      });
      toast({ title: "News published — live in all modes" });
      setTitle("");
      setDesc("");
      clear();
      onClose();
      /* the school feed is shared — every news reader refetches (coverflow, feed) */
      void qc.invalidateQueries({
        predicate: (q) =>
          Array.isArray(q.queryKey) && q.queryKey.some((k) => typeof k === "string" && k.toLowerCase().includes("news")),
      });
      void qc.invalidateQueries({ queryKey: ["feed-events"] });
    } catch (e) {
      toast({
        title: "Could not publish",
        description: e instanceof Error ? e.message : "Something went wrong — your story is still here.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <D8Popup
      open={open}
      onClose={close}
      title="Add News"
      subtitle="One shared feed · students, teachers, directors"
      variant="analysis"
      accent="#e11d48"
      accentDeep="#881337"
      maxW={480}
      dirty={dirty || busy}
      ariaLabel="Add News"
      medallion={<Gel size={40} color="#e11d48" color2="#881337" glow="rgba(225,29,72,0.55)"><Megaphone size={18} strokeWidth={2.2} /></Gel>}
      footer={
        <>
          <button type="button" onClick={close} disabled={busy} className="d8-key">Cancel</button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={busy || title.trim() === "" || desc.trim() === ""}
            className="d8-key"
            style={{
              color: "#fff",
              border: "1px solid rgba(255,255,255,0.24)",
              background: "radial-gradient(120% 150% at 16% 6%, rgba(255,255,255,0.26), transparent 44%), linear-gradient(168deg, #e11d48, #881337)",
              boxShadow: "inset 0 1px 0 rgba(255,255,255,0.3), 0 10px 20px -8px rgba(225,29,72,0.6)",
            }}
          >
            {busy ? <Spin size={14} /> : <Send size={14} strokeWidth={2.4} />}
            {busy ? "Publishing…" : "Publish"}
          </button>
        </>
      }
    >
      <PopScope mark="d8-pp-news" theme={theme} accent="#e11d48" accentDeep="#881337">
        <div className="space-y-4">
          <FieldRow label="Title">
            <input
              className="d8-input"
              value={title}
              maxLength={NEWS_MAX_TITLE}
              placeholder="The headline of the story"
              onChange={(e) => setTitle(e.target.value)}
            />
          </FieldRow>
          <FieldRow label="Description" hint="The first 140 characters become the story line">
            <textarea
              className="d8-input"
              value={desc}
              maxLength={NEWS_MAX_BODY}
              rows={4}
              placeholder="What happened? Keep it short and bright."
              onChange={(e) => setDesc(e.target.value)}
            />
          </FieldRow>
          <div>
            <input
              ref={fileInput}
              type="file"
              multiple
              accept="image/*"
              className="hidden"
              onChange={(e) => { onFiles(e.target.files); e.currentTarget.value = ""; }}
            />
            <FieldHead label="Images" hint="Optional · up to 5 · ≤ 6 MB each" />
            <div className="flex flex-wrap gap-2.5">
              {picked.map((img) => (
                <PickThumb key={img.id} url={img.url} accent="#e11d48" onRemove={() => remove(img.id)} />
              ))}
              <PickAdd ariaLabel="Attach photos" inputRef={fileInput} />
            </div>
          </div>
          <p className="text-[0.7rem] font-semibold leading-relaxed opacity-50">
            Every mode reads this one shared feed — students, teachers and directors see the story the moment it is published.
          </p>
        </div>
      </PopScope>
    </D8Popup>
  );
}

/* ============================================================
   GALLERY — the students' wall + the album pen.
   ============================================================ */

export function D8GalleryView({ onBack, unreadNotifications }: { onBack: () => void; unreadNotifications: number }) {
  const { theme, toggle } = useScreenTheme("publish", "dark");
  const [open, setOpen] = useState(false);

  return (
    <div className="d8-publish d8-scroll absolute inset-0 flex flex-col pb-[calc(112px+env(safe-area-inset-bottom))]" data-t={theme}>
      <D8Header
        title="Gallery"
        subtitle="Our Moments"
        titleSize="1.24rem"
        theme={theme}
        onToggleTheme={toggle}
        unreadNotifications={unreadNotifications}
        back={{ onClick: onBack, label: "Back to School hub" }}
        right={<HeadPill icon={Plus} label="Add Gallery" c1="#2563eb" c2="#1e3a8a" onClick={() => setOpen(true)} />}
      />
      {/* the students' own gallery page — untouched, exactly as student mode renders it */}
      <div className="relative min-h-0 flex-1">
        <GalleryScreen />
      </div>
      <GalleryComposer open={open} onClose={() => setOpen(false)} theme={theme} />
    </div>
  );
}

type MainImage = { url: string; file: File };

function GalleryComposer({ open, onClose, theme }: { open: boolean; onClose: () => void; theme: ThemeT }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);
  const [main, setMain] = useState<MainImage | null>(null);
  const mainInput = useRef<HTMLInputElement>(null);
  const { images: extras, pick: pickExtra, remove: removeExtra, clear: clearExtra } = useImagePicker();
  const extraInput = useRef<HTMLInputElement>(null);

  /* the single main slot's object URL is revoked whenever it is replaced or cleared */
  useEffect(() => () => { if (main) URL.revokeObjectURL(main.url); }, [main]);

  const dirty = title.trim() !== "" || desc.trim() !== "" || !!main || extras.length > 0;

  const close = () => {
    if (busy) return; /* never drop an upload mid-flight */
    setTitle("");
    setDesc("");
    setMain(null);
    clearExtra(); /* revokes the object URLs */
    onClose();
  };

  const onMainFile = (list: FileList | null) => {
    const f = list?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      toast({ title: "Images only", description: "The main shot must be a photograph.", variant: "destructive" });
      return;
    }
    if (f.size > IMG_MAX_BYTES) {
      toast({ title: "Too large", description: "Photos must be 6 MB or smaller.", variant: "destructive" });
      return;
    }
    setMain({ url: URL.createObjectURL(f), file: f });
  };

  const onExtraFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    if (extras.length >= 12) {
      toast({ title: "Twelve is the album's limit", description: "Remove one before attaching another.", variant: "destructive" });
      return;
    }
    const bad = Array.from(list).filter((f) => !f.type.startsWith("image/") || f.size > IMG_MAX_BYTES);
    if (bad.length > 0) {
      toast({
        title: "Some files were skipped",
        description: "Only photographs up to 6 MB each can be attached.",
        variant: "destructive",
      });
    }
    pickExtra(list, { limit: 12 });
  };

  const submit = async () => {
    const t = title.trim();
    const d = desc.trim();
    if (!t) {
      toast({ title: "Add a title first", description: "The album needs its name.", variant: "destructive" });
      return;
    }
    if (!d) {
      toast({ title: "Add a description first", description: "Say a word about these moments.", variant: "destructive" });
      return;
    }
    if (!main) {
      toast({ title: "Choose the main photo", description: "The album needs its cover shot.", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const mainUp: PickedImage = { id: "main", url: main.url, file: main.file };
      const mainUrl = (await uploadImages([mainUp]))[0];
      const others = extras.length > 0 ? await uploadImages(extras) : [];
      await api("/api/admin/gallery", {
        method: "POST",
        body: JSON.stringify({
          title: t,
          description: d,
          category: "CAMPUS",
          coverPhoto: mainUrl,
          photos: [mainUrl, ...others],
        }),
      });
      toast({ title: "Album broadcast to every mode" });
      setTitle("");
      setDesc("");
      setMain(null);
      clearExtra();
      onClose();
      /* the school gallery is shared — the wall refetches in every mode */
      void qc.invalidateQueries({ queryKey: ["gallery"] });
    } catch (e) {
      toast({
        title: "Could not send",
        description: e instanceof Error ? e.message : "Something went wrong — the album is still here.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const sendReady = !busy && !!main && title.trim() !== "" && desc.trim() !== "";

  return (
    <D8Popup
      open={open}
      onClose={close}
      title="Add Gallery"
      subtitle="One shared wall · every mode at once"
      variant="analysis"
      accent="#2563eb"
      accentDeep="#1e3a8a"
      maxW={480}
      dirty={dirty || busy}
      ariaLabel="Add Gallery"
      medallion={<Gel size={40} color="#2563eb" color2="#1e3a8a" glow="rgba(37,99,235,0.55)"><Images size={18} strokeWidth={2.2} /></Gel>}
      footer={
        <>
          <button type="button" onClick={close} disabled={busy} className="d8-key">Cancel</button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!sendReady}
            className="d8-key"
            style={{
              color: "#fff",
              border: "1px solid rgba(255,255,255,0.24)",
              background: "radial-gradient(120% 150% at 16% 6%, rgba(255,255,255,0.26), transparent 44%), linear-gradient(168deg, #2563eb, #1e3a8a)",
              boxShadow: "inset 0 1px 0 rgba(255,255,255,0.3), 0 10px 20px -8px rgba(37,99,235,0.6)",
            }}
          >
            {busy ? <Spin size={14} /> : <Send size={14} strokeWidth={2.4} />}
            Send
          </button>
        </>
      }
    >
      <PopScope mark="d8-pp-gal" theme={theme} accent="#2563eb" accentDeep="#1e3a8a">
        <div className="space-y-4">
          <FieldRow label="Title">
            <input
              className="d8-input"
              value={title}
              maxLength={60}
              placeholder="Name this collection of moments"
              onChange={(e) => setTitle(e.target.value)}
            />
          </FieldRow>
          <FieldRow label="Description">
            <textarea
              className="d8-input"
              value={desc}
              rows={3}
              placeholder="A line about these photographs."
              onChange={(e) => setDesc(e.target.value)}
            />
          </FieldRow>

          {/* the main image — strictly one 16:10 slot, required */}
          <div>
            <input
              ref={mainInput}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => { onMainFile(e.target.files); e.currentTarget.value = ""; }}
            />
            <FieldHead label="Main Image" hint="Required — the album cover" />
            {main ? (
              <div className="relative block w-full" style={{ aspectRatio: "16 / 10" } as CSSProperties}>
                <span className="d8-pick block h-full w-full">
                  <img src={main.url} alt="Main photo preview" draggable={false} className="h-full w-full select-none object-cover" />
                </span>
                <div className="absolute bottom-2 right-2 flex gap-1.5">
                  <button
                    type="button"
                    className="d8-key"
                    style={{ padding: "5px 10px", fontSize: "0.66rem" }}
                    disabled={busy}
                    onClick={() => mainInput.current?.click()}
                  >
                    <RotateCw size={11} strokeWidth={2.4} /> Replace
                  </button>
                  <button
                    type="button"
                    className="d8-key"
                    style={{ padding: "5px 10px", fontSize: "0.66rem", color: "#e11d48" }}
                    disabled={busy}
                    onClick={() => setMain(null)}
                  >
                    <X size={11} strokeWidth={2.6} /> Clear
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => mainInput.current?.click()}
                className="d8-press w-full"
                style={{
                  aspectRatio: "16 / 10",
                  borderRadius: 16,
                  border: "1.5px dashed rgba(37,99,235,0.6)",
                  background: "rgba(37,99,235,0.08)",
                  display: "grid",
                  placeItems: "center",
                } as CSSProperties}
                aria-label="Choose main photo"
              >
                <span className="flex flex-col items-center gap-1.5">
                  <ImagePlus size={22} strokeWidth={2} className="opacity-60" />
                  <span className="text-[0.74rem] font-bold opacity-65">Choose main photo</span>
                </span>
              </button>
            )}
            {!main && (
              <p className="mt-1.5 text-[0.68rem] font-bold" style={{ color: "#e11d48" }}>
                A main photo is required before sending.
              </p>
            )}
          </div>

          {/* additional images — optional */}
          <div>
            <input
              ref={extraInput}
              type="file"
              multiple
              accept="image/*"
              className="hidden"
              onChange={(e) => { onExtraFiles(e.target.files); e.currentTarget.value = ""; }}
            />
            <FieldHead label="Additional Images" hint="Optional · up to 12 · ≤ 6 MB each" />
            <div className="flex flex-wrap gap-2.5">
              {extras.map((img) => (
                <PickThumb key={img.id} url={img.url} accent="#2563eb" onRemove={() => removeExtra(img.id)} />
              ))}
              <PickAdd ariaLabel="Attach more photos" inputRef={extraInput} />
            </div>
          </div>
          <p className="text-[0.7rem] font-semibold leading-relaxed opacity-50">
            One shared gallery — the album lands in every mode the moment it is sent.
          </p>
        </div>
      </PopScope>
    </D8Popup>
  );
}
