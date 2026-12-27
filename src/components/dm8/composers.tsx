"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Images, Loader2, Megaphone, Plus, X } from "lucide-react";
import { api } from "@/lib/store";
import { cn } from "@/lib/utils";
import { PortalSheet, SheetCTA, Stamp, d8Toast } from "./kit";
import { useD8, useD8Refresh } from "./ui";

/* ============================================================
   D8 COMPOSERS — Add News & Add Gallery, strictly three inputs
   each (title, writing, images) + Cancel / Publish. Images come
   from the school's published photo library (durable public
   URLs) with a thumbnail strip, remove ✕ and reorder arrows.
   Double-submit is locked by an isPublishing guard + an
   idempotency key header.
   ============================================================ */

export function ComposerHost() {
  const d8 = useD8();
  if (d8.composer === "news") return <AddNewsSheet />;
  if (d8.composer === "gallery") return <AddGallerySheet />;
  return null;
}

function AddNewsSheet() {
  const d8 = useD8();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const library = usePhotoLibrary();

  const publish = async () => {
    if (busy) return;
    if (!title.trim() || description.trim().length < 3) {
      d8Toast("Title & description first", "Both fields are required", "warn");
      return;
    }
    setBusy(true);
    try {
      await api("/api/admin/news", {
        method: "POST",
        headers: { "Idempotency-Key": cryptoRandomKey() },
        body: JSON.stringify({
          title: title.trim(),
          body: description.trim(),
          excerpt: description.trim().slice(0, 140),
          category: "COMMUNITY",
          coverPhoto: picked[0] ?? "",
          photos: picked.slice(0, 4),
          featured: false,
        }),
      });
      /* fan-out: every dm8 surface + every mode's feed refetches */
      ["dm8-home", "dm8-photos", "dm8-news", "dm8-gallery"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      d8Toast("News published", "Broadcast to every Student & Teacher feed");
      close();
    } catch (e) {
      d8Toast("Could not publish", e instanceof Error ? e.message : "Try again", "risk");
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    setTitle("");
    setDescription("");
    setPicked([]);
    d8.setComposer(null);
  };

  return (
    <PortalSheet
      open
      onClose={close}
      eyebrow="Publish to the whole school"
      title="Add News"
      sub="Three inputs — title, description, images"
      dock
      leading={<span className="d8-cab" data-tone="copper"><Megaphone size={17} strokeWidth={2.3} /></span>}
      footer={
        <>
          <SheetCTA soft block={false} busy={false} onClick={close}><X size={14} strokeWidth={2.6} /> Cancel</SheetCTA>
          <SheetCTA busy={busy} onClick={publish} block>
            {busy ? <Loader2 size={14} className="d8-spin" /> : <Megaphone size={14} strokeWidth={2.4} />}
            Publish News
          </SheetCTA>
        </>
      }
    >
      <div>
        <label className="d8-field-label" htmlFor="d8-news-title">1 · Title</label>
        <input id="d8-news-title" className="d8-field" placeholder="e.g. Mid-term examination schedule" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div>
        <label className="d8-field-label" htmlFor="d8-news-desc">2 · Description</label>
        <textarea
          id="d8-news-desc"
          className="d8-field"
          rows={4}
          maxLength={140}
          placeholder="The story the school reads…"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <p className="d8-eyebrow mt-1" style={{ fontSize: 9 }}>{description.length}/140</p>
      </div>
      <PhotoPicker library={library} picked={picked} setPicked={setPicked} step="3" />
    </PortalSheet>
  );
}

function AddGallerySheet() {
  const d8 = useD8();
  const qc = useQueryClient();
  const [topic, setTopic] = useState("");
  const [writing, setWriting] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const library = usePhotoLibrary();

  const publish = async () => {
    if (busy) return;
    if (!topic.trim() || picked.length === 0) {
      d8Toast("Topic & photos first", "An album needs a topic and at least one photo", "warn");
      return;
    }
    setBusy(true);
    try {
      await api("/api/admin/gallery", {
        method: "POST",
        headers: { "Idempotency-Key": cryptoRandomKey() },
        body: JSON.stringify({
          title: topic.trim(),
          description: writing.trim(),
          category: "CAMPUS",
          coverPhoto: picked[0],
          photos: picked,
          featured: false,
        }),
      });
      ["dm8-home", "dm8-photos", "dm8-gallery"].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      d8Toast("Gallery published", `${picked.length} photos broadcast to every feed`);
      close();
    } catch (e) {
      d8Toast("Could not publish", e instanceof Error ? e.message : "Try again", "risk");
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    setTopic("");
    setWriting("");
    setPicked([]);
    d8.setComposer(null);
  };

  return (
    <PortalSheet
      open
      onClose={close}
      eyebrow="Publish a photo album"
      title="Add Gallery"
      sub="Three inputs — topic, caption, images"
      dock
      leading={<span className="d8-cab" data-tone="gold"><Images size={17} strokeWidth={2.3} /></span>}
      footer={
        <>
          <SheetCTA soft busy={false} onClick={close}><X size={14} strokeWidth={2.6} /> Cancel</SheetCTA>
          <SheetCTA busy={busy} onClick={publish} block>
            {busy ? <Loader2 size={14} className="d8-spin" /> : <Images size={14} strokeWidth={2.4} />}
            Publish Gallery
          </SheetCTA>
        </>
      }
    >
      <div>
        <label className="d8-field-label" htmlFor="d8-gal-topic">1 · Topic / title</label>
        <input id="d8-gal-topic" className="d8-field" placeholder="e.g. Sports Day on the field" value={topic} maxLength={60} onChange={(e) => setTopic(e.target.value)} />
      </div>
      <div>
        <label className="d8-field-label" htmlFor="d8-gal-writing">2 · Topic writing</label>
        <textarea id="d8-gal-writing" className="d8-field" rows={3} maxLength={240} placeholder="A short caption for the album…" value={writing} onChange={(e) => setWriting(e.target.value)} />
      </div>
      <PhotoPicker library={library} picked={picked} setPicked={setPicked} step="3" />
    </PortalSheet>
  );
}

/* ---------------- the shared photo picker ---------------- */
type Library = { photos: string[]; total: number };

function usePhotoLibrary() {
  const q = useQuery<Library>({
    queryKey: ["dm8-photos"],
    queryFn: () => api<Library>("/api/dm8/photo-library"),
    staleTime: 120_000,
    retry: 1,
  });
  return q;
}

function PhotoPicker({ library, picked, setPicked, step }: { library: ReturnType<typeof usePhotoLibrary>; picked: string[]; setPicked: (v: string[]) => void; step: string }) {
  const photos = library.data?.photos ?? [];
  const toggle = (url: string) => {
    if (picked.includes(url)) setPicked(picked.filter((p) => p !== url));
    else if (picked.length < 6) setPicked([...picked, url]);
    else d8Toast("Six photos max", "Remove one to add another", "warn");
  };
  const move = (i: number, dir: -1 | 1) => {
    const next = [...picked];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    setPicked(next);
  };

  const groups = useMemo(() => photos.slice(0, 30), [photos]);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <label className="d8-field-label m-0">{step} · Images</label>
        <Stamp tone={picked.length ? "pass" : "amber"}>{picked.length}/6</Stamp>
      </div>

      {/* selected thumbnail strip with remove ✕ and reorder */}
      {picked.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {picked.map((p, i) => (
            <span key={p} className="relative">
              <img src={p} alt={`Selected ${i + 1}`} className="size-[68px] rounded-xl object-cover" style={{ border: "1px solid var(--d8-hairline-2)" }} />
              <span className="d8-eyebrow absolute -left-1 -top-1 grid size-[17px] place-items-center rounded-full" style={{ fontSize: 8.5, background: "var(--d8-accent)", color: "#fff" }}>{i + 1}</span>
              <button type="button" aria-label={`Remove photo ${i + 1}`} className="absolute -right-1.5 -top-1.5 grid size-[19px] place-items-center rounded-full" style={{ background: "var(--d8-risk)", color: "#fff" }} onClick={() => setPicked(picked.filter((x) => x !== p))}>
                <X size={10} strokeWidth={3} />
              </button>
              <span className="absolute -bottom-1.5 left-1/2 flex -translate-x-1/2 gap-0.5">
                <button type="button" aria-label="Move earlier" className="grid size-[19px] place-items-center rounded-md" style={{ background: "var(--d8-surface-2)", border: "1px solid var(--d8-hairline)", color: "var(--d8-ink-2)" }} onClick={() => move(i, -1)} disabled={i === 0}>
                  <ChevronLeft size={10} strokeWidth={3} />
                </button>
                <button type="button" aria-label="Move later" className="grid size-[19px] place-items-center rounded-md" style={{ background: "var(--d8-surface-2)", border: "1px solid var(--d8-hairline)", color: "var(--d8-ink-2)" }} onClick={() => move(i, 1)} disabled={i === picked.length - 1}>
                  <ChevronRight size={10} strokeWidth={3} />
                </button>
              </span>
            </span>
          ))}
        </div>
      )}

      {/* the school photo library grid */}
      {library.isLoading ? (
        <p className="d8-micro">Loading the school photo library…</p>
      ) : groups.length === 0 ? (
        <p className="d8-micro">No published photos yet — publish a gallery first to grow the library.</p>
      ) : (
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-5">
          {groups.map((p) => {
            const on = picked.includes(p);
            return (
              <button
                key={p}
                type="button"
                onClick={() => toggle(p)}
                aria-pressed={on}
                aria-label={on ? "Unselect photo" : "Select photo"}
                className={cn("relative aspect-square overflow-hidden rounded-xl transition-transform active:scale-95")}
                style={{ border: `1px solid ${on ? "var(--d8-accent)" : "var(--d8-hairline)"}`, boxShadow: on ? "0 0 0 2px color-mix(in srgb, var(--d8-accent) 35%, transparent)" : undefined }}
              >
                <img src={p} alt="" loading="lazy" className="size-full object-cover" />
                {on && (
                  <span className="absolute inset-0 grid place-items-center" style={{ background: "rgba(234,88,12,.28)" }}>
                    <span className="grid size-5 place-items-center rounded-full" style={{ background: "var(--d8-accent)", color: "#fff" }}>✓</span>
                  </span>
                )}
                {!on && (
                  <span className="absolute bottom-1 right-1 grid size-4 place-items-center rounded" style={{ background: "rgba(0,0,0,.5)", color: "#fff" }}>
                    <Plus size={9} strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
      <p className="d8-eyebrow" style={{ fontSize: 9 }}>School photo library · {library.data?.total ?? 0} published photographs</p>
    </div>
  );
}

function cryptoRandomKey(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}
