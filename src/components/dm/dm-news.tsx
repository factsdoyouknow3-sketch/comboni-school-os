"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Camera, Check, Images, Newspaper, Pencil, Plus, Star, Trash2, Upload, X,
} from "lucide-react";
import { api, getClientSessionToken } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DmButton, DmCard, DmEmpty, DmPill, DmScreen, DmSectionHead, DmSkeleton, DmTabs, fmtDate,
} from "./dm-kit";

/* ============================================================
   DM NEWS & GALLERY — the publishing desk.
   Two managers in one console: news stories and photo albums.
   Create, edit, feature, unfeature, delete, preview. Photos
   ride the existing upload + file pipeline.
   ============================================================ */

type Article = {
  id: string; title: string; excerpt: string; body: string; category: string;
  coverPhoto: string; photos: string[]; featured: boolean;
  author: string; avatarColor: string | null; publishedAt: string;
};
type Album = {
  id: string; title: string; description: string; category: string;
  coverPhoto: string; photos: string[]; featured: boolean; eventDate: string | null; createdAt: string;
};

const NEWS_CATEGORIES = ["ACHIEVEMENT", "FAITH", "SPORT", "ACADEMIC", "COMMUNITY", "ADMISSIONS"];
const ALBUM_CATEGORIES = ["SPORTS", "ACADEMIC", "FAITH", "TRIPS", "AWARDS", "GRADUATION", "CLUBS", "CAMPUS"];

async function uploadPhoto(file: File): Promise<string> {
  const fd = new FormData();
  fd.append("file", file);
  const token = getClientSessionToken();
  const res = await fetch("/api/uploads", {
    method: "POST",
    headers: token ? { "x-session-token": token } : undefined,
    body: fd,
  });
  if (!res.ok) throw new Error("The photo could not be uploaded");
  const asset = (await res.json()) as { id: string };
  return `/api/files/${asset.id}`;
}

export function DmNews() {
  const [tab, setTab] = React.useState<string>("news");
  const [editing, setEditing] = React.useState<{ kind: "news" | "album"; id: string } | null>(null);
  const [creating, setCreating] = React.useState<"news" | "album" | null>(null);
  const [deleting, setDeleting] = React.useState<{ kind: "news" | "album"; id: string; title: string } | null>(null);

  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: news, isLoading: newsLoading } = useQuery<{ articles: Article[] }>({
    queryKey: ["dm-news"],
    queryFn: () => api("/api/dm/news"),
    staleTime: 10_000,
  });
  const { data: gallery, isLoading: galleryLoading } = useQuery<{ albums: Album[] }>({
    queryKey: ["dm-gallery"],
    queryFn: () => api("/api/dm/gallery"),
    staleTime: 10_000,
  });

  const feature = useMutation({
    mutationFn: (v: { kind: "news" | "album"; id: string; featured: boolean }) =>
      v.kind === "news"
        ? api("/api/dm/news", { method: "PATCH", body: JSON.stringify({ id: v.id, featured: v.featured }) })
        : api("/api/dm/gallery", { method: "PATCH", body: JSON.stringify({ id: v.id, featured: v.featured }) }),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: [v.kind === "news" ? "dm-news" : "dm-gallery"] });
      toast({ title: v.featured ? "Featured" : "Unfeatured" });
    },
    onError: (e: Error) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const remove = useMutation({
    mutationFn: (v: { kind: "news" | "album"; id: string }) =>
      v.kind === "news"
        ? api(`/api/dm/news?id=${v.id}`, { method: "DELETE" })
        : api(`/api/dm/gallery?id=${v.id}`, { method: "DELETE" }),
    onSuccess: (_d, v) => {
      setDeleting(null);
      qc.invalidateQueries({ queryKey: [v.kind === "news" ? "dm-news" : "dm-gallery"] });
      toast({ title: "Deleted", description: "The school feed updates instantly." });
    },
    onError: (e: Error) => toast({ title: "Delete failed", description: e.message, variant: "destructive" }),
  });

  return (
    <DmScreen
      zone="tang"
      overline="Communications · Publishing"
      title={tab === "news" ? "Newsroom" : "Gallery"}
      icon={Images}
      pills={
        <>
          <DmPill tone="mute">{news?.articles.length ?? 0} stories</DmPill>
          <DmPill tone="mute">{gallery?.albums.length ?? 0} albums</DmPill>
        </>
      }
    >
      <div className="flex items-center gap-2 dmv-rise">
        <DmTabs
          tabs={[
            { key: "news", label: "News", icon: Newspaper },
            { key: "gallery", label: "Gallery", icon: Images },
          ]}
          value={tab}
          onChange={setTab}
          className="flex-1"
        />
        <DmButton icon={Plus} onClick={() => setCreating(tab === "news" ? "news" : "album")}>
          New
        </DmButton>
      </div>

      {/* ============ NEWS ============ */}
      {tab === "news" && (
        <section className="grid gap-2.5 dmv-rise-2" aria-label="News stories">
          {newsLoading && Array.from({ length: 4 }).map((_, i) => <DmSkeleton key={i} h={92} />)}
          {news?.articles.length === 0 && <DmEmpty icon={Newspaper} title="No stories yet" hint="Publish the first story — it lands on every student's feed." />}
          {news?.articles.map((a) => (
            <DmCard key={a.id} flat className="!p-3.5">
              <div className="flex items-start gap-3">
                {a.coverPhoto ? (
                  <img src={a.coverPhoto} alt="" className="h-16 w-20 shrink-0 rounded-[14px] object-cover" style={{ boxShadow: "0 6px 12px -8px rgba(20,15,40,.4), inset 0 1px 0 rgba(255,255,255,.4)" }} />
                ) : (
                  <span className="dmg-em"><Newspaper className="h-[18px] w-[18px]" strokeWidth={2} /></span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <DmPill tone="mute" className="shrink-0">{a.category.toLowerCase()}</DmPill>
                    {a.featured && <DmPill tone="warn" className="shrink-0"><Star className="h-2.5 w-2.5" strokeWidth={2.6} />featured</DmPill>}
                    <span className="dmv-num ml-auto shrink-0 text-[9.5px] text-[color:var(--dmc-ink3)]">{fmtDate(a.publishedAt)}</span>
                  </div>
                  <p className="mt-1.5 truncate text-[13.5px] font-bold text-[color:var(--dmc-ink)]">{a.title}</p>
                  <p className="line-clamp-2 text-[11px] font-medium text-[color:var(--dmc-ink2)]">{a.excerpt}</p>
                  <p className="mt-1 text-[9.5px] font-semibold text-[color:var(--dmc-ink3)]">by {a.author} · {a.photos.length + (a.coverPhoto ? 1 : 0)} photo{a.photos.length + (a.coverPhoto ? 1 : 0) === 1 ? "" : "s"}</p>
                </div>
              </div>
              <div className="mt-2.5 flex items-center gap-1.5">
                <button className="dmp cursor-pointer dmv-press" onClick={() => setEditing({ kind: "news", id: a.id })} type="button">
                  <span className="inline-flex items-center gap-1"><Pencil className="h-3 w-3" strokeWidth={2.4} />Edit</span>
                </button>
                <button className={cn("dmp cursor-pointer dmv-press", a.featured && "dmp--warn")} onClick={() => feature.mutate({ kind: "news", id: a.id, featured: !a.featured })} type="button">
                  <span className="inline-flex items-center gap-1"><Star className="h-3 w-3" strokeWidth={2.6} />{a.featured ? "Unfeature" : "Feature"}</span>
                </button>
                <span className="min-w-0 flex-1" />
                <button className="dmp dmp--fix cursor-pointer dmv-press" onClick={() => setDeleting({ kind: "news", id: a.id, title: a.title })} type="button">
                  <span className="inline-flex items-center gap-1"><Trash2 className="h-3 w-3" strokeWidth={2.4} />Delete</span>
                </button>
              </div>
            </DmCard>
          ))}
        </section>
      )}

      {/* ============ GALLERY ============ */}
      {tab === "gallery" && (
        <section className="grid gap-2.5 dmv-rise-2 sm:grid-cols-2" aria-label="Photo albums">
          {galleryLoading && Array.from({ length: 4 }).map((_, i) => <DmSkeleton key={i} h={140} />)}
          {gallery?.albums.length === 0 && <DmEmpty icon={Camera} title="No albums yet" hint="Upload the first album of school life." />}
          {gallery?.albums.map((al) => (
            <DmCard key={al.id} flat className="!p-3.5">
              <div className="relative overflow-hidden rounded-[16px]" style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,.35), 0 8px 16px -10px rgba(20,15,40,.4)" }}>
                <img src={al.coverPhoto} alt={al.title} className="h-32 w-full object-cover" />
                <span className="dmp absolute left-2 top-2" style={{ background: "rgba(20,16,28,.55)", color: "#fff", borderColor: "transparent" }}>{al.category.toLowerCase()}</span>
                {al.featured && <span className="dmp dmp--warn absolute right-2 top-2"><Star className="h-2.5 w-2.5" strokeWidth={2.6} /></span>}
              </div>
              <p className="mt-2.5 truncate text-[13.5px] font-bold text-[color:var(--dmc-ink)]">{al.title}</p>
              <p className="line-clamp-1 text-[11px] font-medium text-[color:var(--dmc-ink2)]">{al.description || "—"}</p>
              <p className="dmv-num mt-1 text-[9.5px] text-[color:var(--dmc-ink3)]">{al.photos.length} photos{al.eventDate ? ` · ${fmtDate(al.eventDate)}` : ""}</p>
              <div className="mt-2.5 flex items-center gap-1.5">
                <button className="dmp cursor-pointer dmv-press" onClick={() => setEditing({ kind: "album", id: al.id })} type="button">
                  <span className="inline-flex items-center gap-1"><Pencil className="h-3 w-3" strokeWidth={2.4} />Edit</span>
                </button>
                <button className={cn("dmp cursor-pointer dmv-press", al.featured && "dmp--warn")} onClick={() => feature.mutate({ kind: "album", id: al.id, featured: !al.featured })} type="button">
                  <span className="inline-flex items-center gap-1"><Star className="h-3 w-3" strokeWidth={2.6} />{al.featured ? "Unfeature" : "Feature"}</span>
                </button>
                <span className="min-w-0 flex-1" />
                <button className="dmp dmp--fix cursor-pointer dmv-press" onClick={() => setDeleting({ kind: "album", id: al.id, title: al.title })} type="button">
                  <span className="inline-flex items-center gap-1"><Trash2 className="h-3 w-3" strokeWidth={2.4} />Delete</span>
                </button>
              </div>
            </DmCard>
          ))}
        </section>
      )}

      {/* ---------- editors ---------- */}
      {creating === "news" && <NewsEditor open onDone={() => { setCreating(null); qc.invalidateQueries({ queryKey: ["dm-news"] }); }} />}
      {creating === "album" && <AlbumEditor open onDone={() => { setCreating(null); qc.invalidateQueries({ queryKey: ["dm-gallery"] }); }} />}
      {editing?.kind === "news" && <NewsEditor open article={news?.articles.find((a) => a.id === editing.id)} onDone={() => { setEditing(null); qc.invalidateQueries({ queryKey: ["dm-news"] }); }} />}
      {editing?.kind === "album" && <AlbumEditor open album={gallery?.albums.find((a) => a.id === editing.id)} onDone={() => { setEditing(null); qc.invalidateQueries({ queryKey: ["dm-gallery"] }); }} />}

      {/* ---------- delete confirm ---------- */}
      <AlertDialog open={!!deleting} onOpenChange={(v) => !v && setDeleting(null)}>
        <AlertDialogContent className="rounded-[24px] border p-0 overflow-hidden" style={{ background: "var(--dmc-base)", borderColor: "color-mix(in srgb, #e2574c 32%, transparent)" }}>
          <AlertDialogHeader className="p-4 pb-2">
            <AlertDialogTitle className="dmv-title text-[16px]">Delete “{deleting?.title}”?</AlertDialogTitle>
            <AlertDialogDescription className="text-[12px] text-[color:var(--dmc-ink2)]">
              This removes it from every feed permanently. There is no undo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row gap-2 p-3 pt-0">
            <AlertDialogCancel className="rounded-[14px]">Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="rounded-[14px]"
              style={{ background: "linear-gradient(170deg,#e86a60,#b03930)", color: "#fff" }}
              onClick={(e) => { e.preventDefault(); if (deleting) remove.mutate(deleting); }}
            >
              Delete permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DmScreen>
  );
}

/* ================= photo picker (shared) ================= */
function PhotoPicker({ photos, onChange, max = 5 }: {
  photos: { url: string; uploading: boolean }[];
  onChange: (next: { url: string; uploading: boolean }[]) => void;
  max?: number;
}) {
  const { toast } = useToast();
  const inputRef = React.useRef<HTMLInputElement>(null);

  async function add(files: FileList) {
    const slots = Math.min(files.length, max - photos.length);
    if (slots <= 0) { toast({ title: `Up to ${max} photos`, variant: "destructive" }); return; }
    const next = [...photos];
    for (let i = 0; i < slots; i++) {
      const idx = next.push({ url: "", uploading: true }) - 1;
      onChange([...next]);
      try {
        const url = await uploadPhoto(files[i]);
        next[idx] = { url, uploading: false };
      } catch (e) {
        next.splice(idx, 1);
        toast({ title: "Upload failed", description: (e as Error).message, variant: "destructive" });
      }
      onChange([...next]);
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {photos.map((p, i) => (
          <div key={i} className="relative h-20 w-24 shrink-0 overflow-hidden rounded-[14px]" style={{ boxShadow: "0 6px 12px -8px rgba(20,15,40,.4), inset 0 1px 0 rgba(255,255,255,.4)" }}>
            {p.uploading ? (
              <div className="grid h-full w-full place-items-center" style={{ background: "color-mix(in srgb, var(--z) 12%, transparent)" }}>
                <Upload className="h-4 w-4 animate-pulse text-[color:var(--z)]" strokeWidth={2.2} />
              </div>
            ) : (
              <>
                <img src={p.url} alt="" className="h-full w-full object-cover" />
                <button
                  className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full text-white"
                  style={{ background: "rgba(20,16,28,.62)" }}
                  onClick={() => onChange(photos.filter((_, j) => j !== i))}
                  aria-label={`Remove photo ${i + 1}`}
                  type="button"
                >
                  <X className="h-3 w-3" strokeWidth={2.8} />
                </button>
                {i === 0 && <span className="dmp absolute bottom-1 left-1" style={{ background: "rgba(20,16,28,.55)", color: "#fff", borderColor: "transparent", fontSize: 8 }}>cover</span>}
              </>
            )}
          </div>
        ))}
        {photos.length < max && (
          <button
            className="grid h-20 w-24 shrink-0 place-items-center gap-1 rounded-[14px] border-2 border-dashed transition-colors hover:border-[color:var(--z)]"
            style={{ borderColor: "color-mix(in srgb, var(--z) 35%, transparent)", color: "var(--dmc-ink3)" }}
            onClick={() => inputRef.current?.click()}
            type="button"
          >
            <Plus className="h-4 w-4" strokeWidth={2.4} />
            <span className="text-[9px] font-bold uppercase tracking-[0.1em]">photo</span>
          </button>
        )}
      </div>
      <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => e.target.files && add(e.target.files)} aria-label="Choose photos" />
      <p className="mt-1.5 text-[10px] font-semibold text-[color:var(--dmc-ink3)]">First photo becomes the cover · up to {max}.</p>
    </div>
  );
}

/* ================= news editor ================= */
function NewsEditor({ open, article, onDone }: { open: boolean; article?: Article; onDone: () => void }) {
  const { toast } = useToast();
  const [title, setTitle] = React.useState(article?.title ?? "");
  const [excerpt, setExcerpt] = React.useState(article?.excerpt ?? "");
  const [body, setBody] = React.useState(article?.body ?? "");
  const [category, setCategory] = React.useState(article?.category ?? "COMMUNITY");
  const [photos, setPhotos] = React.useState<{ url: string; uploading: boolean }[]>(
    [...(article?.coverPhoto ? [{ url: article.coverPhoto, uploading: false }] : []), ...(article?.photos ?? []).map((url) => ({ url, uploading: false }))],
  );
  const [busy, setBusy] = React.useState(false);

  async function save() {
    if (!title.trim() || !body.trim()) { toast({ title: "Title and story are required", variant: "destructive" }); return; }
    setBusy(true);
    try {
      const cover = photos[0]?.url ?? "";
      const rest = photos.slice(1).map((p) => p.url);
      if (article) {
        await api("/api/dm/news", { method: "PATCH", body: JSON.stringify({ id: article.id, title, excerpt, body, category, coverPhoto: cover, photos: rest }) });
        toast({ title: "Story updated" });
      } else {
        await api("/api/admin/news", { method: "POST", body: JSON.stringify({ title, excerpt, body, category, coverPhoto: cover, photos: rest }) });
        toast({ title: "Story published", description: "It is live on every feed." });
      }
      onDone();
    } catch (e) {
      toast({ title: "Could not save", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <div className={cn("fixed inset-0 z-50 grid place-items-center bg-black/45 p-4", !open && "hidden")} role="dialog" aria-modal="true" aria-label={article ? "Edit story" : "New story"}>
      <div className="dmc dmv--tang dmv-scroll max-h-[90vh] w-full max-w-[560px] overflow-y-auto !p-5">
        <p className="dmv-title text-[17px] text-[color:var(--dmc-ink)]">{article ? "Edit story" : "New story"}</p>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="dmf-label" htmlFor="ne-title">Title</label>
            <input id="ne-title" className="dmf" maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Science fair sweeps the region" />
          </div>
          <div>
            <label className="dmf-label" htmlFor="ne-cat">Category</label>
            <select id="ne-cat" className="dmf" value={category} onChange={(e) => setCategory(e.target.value)}>
              {NEWS_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="dmf-label" htmlFor="ne-excerpt">Deck (140 max)</label>
            <input id="ne-excerpt" className="dmf" maxLength={140} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} placeholder="One-line teaser" />
          </div>
          <div className="sm:col-span-2">
            <label className="dmf-label" htmlFor="ne-body">Story (140 max — the deck format)</label>
            <textarea id="ne-body" className="dmf !min-h-[84px]" maxLength={140} value={body} onChange={(e) => setBody(e.target.value)} placeholder="The story in two sentences…" />
          </div>
          <div className="sm:col-span-2">
            <label className="dmf-label">Photos</label>
            <PhotoPicker photos={photos} onChange={setPhotos} max={5} />
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <DmButton variant="ghost" icon={X} onClick={onDone}>Cancel</DmButton>
          <DmButton icon={Check} onClick={save} busy={busy}>{article ? "Save changes" : "Publish story"}</DmButton>
        </div>
      </div>
    </div>
  );
}

/* ================= album editor ================= */
function AlbumEditor({ open, album, onDone }: { open: boolean; album?: Album; onDone: () => void }) {
  const { toast } = useToast();
  const [title, setTitle] = React.useState(album?.title ?? "");
  const [description, setDescription] = React.useState(album?.description ?? "");
  const [category, setCategory] = React.useState(album?.category ?? "CAMPUS");
  const [photos, setPhotos] = React.useState<{ url: string; uploading: boolean }[]>(
    [...(album?.coverPhoto ? [{ url: album.coverPhoto, uploading: false }] : []), ...(album?.photos ?? []).filter((u) => u !== album?.coverPhoto).map((url) => ({ url, uploading: false }))],
  );
  const [busy, setBusy] = React.useState(false);

  async function save() {
    if (!title.trim()) { toast({ title: "A title is required", variant: "destructive" }); return; }
    if (photos.length === 0 || photos.some((p) => p.uploading)) { toast({ title: "At least one photo (uploads finished)", variant: "destructive" }); return; }
    setBusy(true);
    try {
      const cover = photos[0].url;
      const rest = photos.map((p) => p.url);
      if (album) {
        await api("/api/dm/gallery", { method: "PATCH", body: JSON.stringify({ id: album.id, title, description, category, coverPhoto: cover, photos: rest }) });
        toast({ title: "Album updated" });
      } else {
        await api("/api/admin/gallery", { method: "POST", body: JSON.stringify({ title, description, category, coverPhoto: cover, photos: rest }) });
        toast({ title: "Album published" });
      }
      onDone();
    } catch (e) {
      toast({ title: "Could not save", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <div className={cn("fixed inset-0 z-50 grid place-items-center bg-black/45 p-4", !open && "hidden")} role="dialog" aria-modal="true" aria-label={album ? "Edit album" : "New album"}>
      <div className="dmc dmv--tang dmv-scroll max-h-[90vh] w-full max-w-[560px] overflow-y-auto !p-5">
        <p className="dmv-title text-[17px] text-[color:var(--dmc-ink)]">{album ? "Edit album" : "New album"}</p>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="dmf-label" htmlFor="al-title">Title</label>
            <input id="al-title" className="dmf" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="The Hawks take the field" />
          </div>
          <div>
            <label className="dmf-label" htmlFor="al-cat">Category</label>
            <select id="al-cat" className="dmf" value={category} onChange={(e) => setCategory(e.target.value)}>
              {ALBUM_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="dmf-label" htmlFor="al-desc">Description</label>
            <input id="al-desc" className="dmf" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Three frames from the final" />
          </div>
          <div className="sm:col-span-2">
            <label className="dmf-label">Photos</label>
            <PhotoPicker photos={photos} onChange={setPhotos} max={12} />
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          <DmButton variant="ghost" icon={X} onClick={onDone}>Cancel</DmButton>
          <DmButton icon={Check} onClick={save} busy={busy}>{album ? "Save changes" : "Publish album"}</DmButton>
        </div>
      </div>
    </div>
  );
}
