"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check, Images, Loader2, Newspaper, Pencil, Plus, Star, Trash2, Upload, X,
} from "lucide-react";
import { api, useNav } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  PAvatar, PButton, PCard, PChip, PConfirm, PEmpty, PGem, PGlassDialog, PScreen, PSecHead,
  PSkeleton, PTabs, fmtDate, fmtNum,
} from "./kit";

/* ============================================================
   NEWS & GALLERY — the publishing desk. Write stories, build
   albums, upload photographs, feature and unfeature. Every
   action lands in the real news + gallery systems.
   ============================================================ */

type NewsResp = {
  articles: {
    id: string; title: string; excerpt: string; body: string; category: string;
    coverPhoto: string; photos: string[]; featured: boolean;
    author: string; avatarColor: string | null; publishedAt: string;
  }[];
};
type GalleryResp = {
  albums: {
    id: string; title: string; description: string; category: string;
    coverPhoto: string; photos: string[]; featured: boolean; eventDate: string | null; createdAt: string;
  }[];
};

const NEWS_CATS = ["ACHIEVEMENT", "FAITH", "SPORT", "ACADEMIC", "COMMUNITY", "ADMISSIONS"];
const GALLERY_CATS = ["SPORTS", "ACADEMIC", "FAITH", "TRIPS", "AWARDS", "GRADUATION", "CLUBS", "CAMPUS"];

export function Dm3News() {
  const nav = useNav();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [tab, setTab] = React.useState("news");
  const [composeOpen, setComposeOpen] = React.useState(false);
  const [albumOpen, setAlbumOpen] = React.useState(false);
  const [editArticle, setEditArticle] = React.useState<NewsResp["articles"][number] | null>(null);
  const [delArticle, setDelArticle] = React.useState<NewsResp["articles"][number] | null>(null);
  const [delAlbum, setDelAlbum] = React.useState<GalleryResp["albums"][number] | null>(null);
  const [preview, setPreview] = React.useState<NewsResp["articles"][number] | null>(null);

  const newsQ = useQuery<NewsResp>({
    queryKey: ["dm-news"],
    queryFn: () => api<NewsResp>("/api/dm/news"),
    staleTime: 15_000,
  });
  const galleryQ = useQuery<GalleryResp>({
    queryKey: ["dm-gallery"],
    queryFn: () => api<GalleryResp>("/api/dm/gallery"),
    staleTime: 15_000,
  });

  const patchArticle = useMutation({
    mutationFn: (v: Record<string, unknown>) => api("/api/dm/news", { method: "PATCH", body: JSON.stringify(v) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dm-news"] });
      toast({ title: "Story updated" });
    },
    onError: (e: Error) => toast({ title: "Update failed", description: e.message, variant: "destructive" }),
  });
  const patchAlbum = useMutation({
    mutationFn: (v: Record<string, unknown>) => api("/api/dm/gallery", { method: "PATCH", body: JSON.stringify(v) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dm-gallery"] });
      toast({ title: "Album updated" });
    },
    onError: (e: Error) => toast({ title: "Update failed", description: e.message, variant: "destructive" }),
  });
  const deleteArticle = useMutation({
    mutationFn: (id: string) => api(`/api/dm/news?id=${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dm-news"] });
      setDelArticle(null);
      toast({ title: "Story deleted" });
    },
    onError: (e: Error) => toast({ title: "Delete failed", description: e.message, variant: "destructive" }),
  });
  const deleteAlbum = useMutation({
    mutationFn: (id: string) => api(`/api/dm/gallery?id=${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["dm-gallery"] });
      setDelAlbum(null);
      toast({ title: "Album deleted" });
    },
    onError: (e: Error) => toast({ title: "Delete failed", description: e.message, variant: "destructive" }),
  });

  const articles = newsQ.data?.articles ?? [];
  const albums = galleryQ.data?.albums ?? [];
  const featuredCount = articles.filter((a) => a.featured).length + albums.filter((a) => a.featured).length;

  return (
    <PScreen
      zone="tang"
      overline="Director · Communications"
      title="News & Gallery"
      icon={Images}
      pills={
        <>
          <PChip dot>{articles.length} stories</PChip>
          <PChip>{albums.length} albums</PChip>
          {featuredCount > 0 && <PChip tone="warn">{featuredCount} featured</PChip>}
        </>
      }
    >
      {/* ---------- CTA strip ---------- */}
      <section className="grid gap-2.5 sm:grid-cols-2 pv-rise">
        <PCard tint className="flex items-center gap-3 !p-4">
          <PGem icon={Newspaper} size="sm" solid />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold">A school story</p>
            <p className="text-[11px] font-semibold" style={{ color: "var(--ink-2)" }}>Short writing · up to 4 photos</p>
          </div>
          <PButton icon={Plus} onClick={() => setComposeOpen(true)}>Write</PButton>
        </PCard>
        <PCard tint className="flex items-center gap-3 !p-4">
          <PGem icon={Images} size="sm" solid />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold">A photo album</p>
            <p className="text-[11px] font-semibold" style={{ color: "var(--ink-2)" }}>Event photographs · campus life</p>
          </div>
          <PButton icon={Plus} onClick={() => setAlbumOpen(true)}>Create</PButton>
        </PCard>
      </section>

      <PTabs
        className="pv-rise-2"
        value={tab}
        onChange={setTab}
        tabs={[
          { key: "news", label: "Stories", icon: Newspaper, badge: articles.length || undefined },
          { key: "gallery", label: "Albums", icon: Images, badge: albums.length || undefined },
        ]}
      />

      {/* ================= NEWS ================= */}
      {tab === "news" && (
        <div className="pv-rise-3 space-y-2.5">
          {newsQ.isLoading && Array.from({ length: 4 }).map((_, i) => <PSkeleton key={i} h={84} className="rounded-[22px]" />)}
          {articles.length === 0 && !newsQ.isLoading && (
            <PCard><PEmpty icon={Newspaper} title="No stories yet" hint="The first story takes under a minute." action={<PButton icon={Plus} onClick={() => setComposeOpen(true)}>Write a story</PButton>} /></PCard>
          )}
          {articles.map((a) => (
            <PCard key={a.id} className="!p-4">
              <div className="flex items-start gap-3.5">
                {a.coverPhoto ? (
                   
                  <img src={a.coverPhoto} alt="" className="h-16 w-16 shrink-0 rounded-[16px] object-cover" style={{ boxShadow: "0 6px 14px -6px rgba(30,25,15,.4)" }} />
                ) : (
                  <span className="pgem"><Newspaper className="h-[16px] w-[16px]" strokeWidth={2.1} /></span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <PChip>{a.category.toLowerCase()}</PChip>
                    {a.featured && <PChip tone="warn">featured</PChip>}
                    <span className="pv-num ml-auto text-[10px] font-bold" style={{ color: "var(--ink-2)" }}>{fmtDate(a.publishedAt)}</span>
                  </div>
                  <p className="mt-1 truncate text-[14px] font-bold">{a.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-[11.5px] font-medium" style={{ color: "var(--ink-2)" }}>{a.excerpt}</p>
                  <div className="mt-2 flex items-center gap-1.5">
                    <PAvatar name={a.author} color={a.avatarColor} size="sm" />
                    <span className="pv-num text-[10px]" style={{ color: "var(--ink-3)" }}>{a.author} · {a.photos.length} {a.photos.length === 1 ? 'photo' : 'photos'}</span>
                    <span className="flex-1" />
                    <PButton size="sm" variant="ghost" onClick={() => setPreview(a)}>Preview</PButton>
                    <PButton size="sm" variant="ghost" icon={Pencil} onClick={() => setEditArticle(a)} ariaLabel="Edit story" title="Edit" />
                    <PButton
                      size="sm" variant="ghost"
                      onClick={() => patchArticle.mutate({ id: a.id, featured: !a.featured })}
                      ariaLabel={a.featured ? "Unfeature story" : "Feature story"}
                      title={a.featured ? "Unfeature" : "Feature"}
                    >
                      <Star className={cn("h-3.5 w-3.5", a.featured && "fill-current")} strokeWidth={2.2} />
                    </PButton>
                    <PButton size="sm" variant="ghost" icon={Trash2} onClick={() => setDelArticle(a)} ariaLabel="Delete story" title="Delete" className="!text-red-600" />
                  </div>
                </div>
              </div>
            </PCard>
          ))}
        </div>
      )}

      {/* ================= GALLERY ================= */}
      {tab === "gallery" && (
        <div className="pv-rise-3 grid gap-2.5 sm:grid-cols-2">
          {galleryQ.isLoading && Array.from({ length: 4 }).map((_, i) => <PSkeleton key={i} h={180} className="rounded-[22px]" />)}
          {albums.length === 0 && !galleryQ.isLoading && (
            <PCard className="sm:col-span-2"><PEmpty icon={Images} title="No albums yet" hint="Build the first album from event photos." action={<PButton icon={Plus} onClick={() => setAlbumOpen(true)}>Create album</PButton>} /></PCard>
          )}
          {albums.map((al) => (
            <PCard key={al.id} className="!p-0 overflow-hidden">
              {al.coverPhoto ? (
                 
                <img src={al.coverPhoto} alt="" className="h-28 w-full object-cover" />
              ) : (
                <div className="grid h-28 place-items-center" style={{ background: "color-mix(in srgb, var(--z) 10%, transparent)" }}>
                  <PGem icon={Images} size="lg" />
                </div>
              )}
              <div className="p-4 pt-3">
                <div className="flex items-center gap-2">
                  <PChip>{al.category.toLowerCase()}</PChip>
                  {al.featured && <PChip tone="warn">featured</PChip>}
                  <span className="pv-num ml-auto text-[10px]" style={{ color: "var(--ink-3)" }}>{fmtNum(al.photos.length)} {al.photos.length === 1 ? "photo" : "photos"}</span>
                </div>
                <p className="mt-1 truncate text-[14px] font-bold">{al.title}</p>
                {al.description && <p className="mt-0.5 line-clamp-1 text-[11.5px] font-medium" style={{ color: "var(--ink-2)" }}>{al.description}</p>}
                <div className="mt-2 flex items-center gap-1.5">
                  <span className="flex-1" />
                  <PButton
                    size="sm" variant="ghost"
                    onClick={() => patchAlbum.mutate({ id: al.id, featured: !al.featured })}
                    ariaLabel={al.featured ? "Unfeature album" : "Feature album"}
                    title={al.featured ? "Unfeature" : "Feature"}
                  >
                    <Star className={cn("h-3.5 w-3.5", al.featured && "fill-current")} strokeWidth={2.2} />
                  </PButton>
                  <PButton size="sm" variant="ghost" icon={Trash2} onClick={() => setDelAlbum(al)} ariaLabel="Delete album" title="Delete" className="!text-red-600" />
                </div>
              </div>
            </PCard>
          ))}
        </div>
      )}

      {/* ---------- dialogs ---------- */}
      <ComposeNewsDialog
        open={composeOpen || !!editArticle}
        article={editArticle}
        onOpenChange={(v) => { setComposeOpen(v); if (!v) setEditArticle(null); }}
        onDone={() => qc.invalidateQueries({ queryKey: ["dm-news"] })}
      />
      <CreateAlbumDialog
        open={albumOpen}
        onOpenChange={setAlbumOpen}
        onDone={() => qc.invalidateQueries({ queryKey: ["dm-gallery"] })}
      />
      <PGlassDialog open={!!preview} onOpenChange={(v) => !v && setPreview(null)} title={preview?.title ?? ""} icon={Newspaper} zone="tang" wide>
        {preview && (
          <div>
            <div className="flex items-center gap-2 mb-3">
              <PChip>{preview.category.toLowerCase()}</PChip>
              <PAvatar name={preview.author} color={preview.avatarColor} size="sm" />
              <span className="pv-num text-[10.5px]" style={{ color: "var(--ink-3)" }}>{preview.author} · {fmtDate(preview.publishedAt)}</span>
            </div>
            {preview.coverPhoto && (
               
              <img src={preview.coverPhoto} alt="" className="mb-3 h-40 w-full rounded-[18px] object-cover" />
            )}
            <p className="text-[13.5px] font-semibold leading-relaxed" style={{ color: "var(--ink-2)" }}>{preview.body}</p>
            {preview.photos.length > 1 && (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {preview.photos.slice(1).map((p, i) => (
                   
                  <img key={i} src={p} alt="" className="h-20 w-full rounded-[12px] object-cover" />
                ))}
              </div>
            )}
          </div>
        )}
      </PGlassDialog>
      <PConfirm
        open={!!delArticle}
        onOpenChange={(v) => !v && setDelArticle(null)}
        title="Delete this story?"
        message={`"${delArticle?.title ?? ""}" will be removed from the school feed permanently.`}
        confirmLabel="Delete story"
        danger
        busy={deleteArticle.isPending}
        onConfirm={() => delArticle && deleteArticle.mutate(delArticle.id)}
      />
      <PConfirm
        open={!!delAlbum}
        onOpenChange={(v) => !v && setDelAlbum(null)}
        title="Delete this album?"
        message={`"${delAlbum?.title ?? ""}" and its ${delAlbum?.photos.length ?? 0} ${delAlbum?.photos.length === 1 ? "photo" : "photos"} will be removed from the gallery.`}
        confirmLabel="Delete album"
        danger
        busy={deleteAlbum.isPending}
        onConfirm={() => delAlbum && deleteAlbum.mutate(delAlbum.id)}
      />
    </PScreen>
  );
}

/* ================= photo uploader ================= */
export function usePhotoUpload(initial?: string[]) {
  const { toast } = useToast();
  const [photos, setPhotos] = React.useState<{ url: string; uploading: boolean }[]>(
    () => (initial ?? []).map((url) => ({ url, uploading: false })),
  );

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    for (const file of Array.from(files)) {
      /* append one placeholder per file, then replace the first uploading slot */
      setPhotos((p) => [...p, { url: "", uploading: true }]);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch("/api/uploads", { method: "POST", body: fd });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error ?? "Upload failed");
        }
        const asset = await res.json() as { id: string };
        const url = `/api/files/${asset.id}`;
        setPhotos((p) => {
          const i = p.findIndex((x) => x.uploading);
          if (i < 0) return [...p, { url, uploading: false }];
          const next = [...p];
          next[i] = { url, uploading: false };
          return next;
        });
      } catch (e) {
        setPhotos((p) => {
          const i = p.findIndex((x) => x.uploading);
          return i < 0 ? p : p.filter((_, idx) => idx !== i);
        });
        toast({ title: "Upload failed", description: (e as Error).message, variant: "destructive" });
      }
    }
  }

  function reset() { setPhotos([]); }

  return { photos, setPhotos, onFiles, reset };
}

function PhotoStrip({ photos, setPhotos, onFiles, max = 4 }: {
  photos: { url: string; uploading: boolean }[];
  setPhotos: React.Dispatch<React.SetStateAction<{ url: string; uploading: boolean }[]>>;
  onFiles: (files: FileList | null) => void;
  max?: number;
}) {
  const done = photos.filter((p) => !p.uploading && p.url);
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {done.map((p, i) => (
          <div key={p.url + i} className="relative">
            { }
            <img src={p.url} alt="" className="h-16 w-16 rounded-[14px] object-cover" style={{ boxShadow: "0 6px 14px -6px rgba(30,25,15,.4)" }} />
            <button
              className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full text-white"
              style={{ background: "#dc2626" }}
              onClick={() => setPhotos(photos.filter((x) => x.url !== p.url))}
              aria-label="Remove photo"
              type="button"
            >
              <X className="h-3 w-3" strokeWidth={2.8} />
            </button>
          </div>
        ))}
        {photos.filter((p) => p.uploading).map((_, i) => (
          <div key={i} className="grid h-16 w-16 place-items-center rounded-[14px]" style={{ background: "color-mix(in srgb, var(--z) 10%, transparent)" }}>
            <Loader2 className="h-4 w-4 animate-spin" style={{ color: "var(--z)" }} />
          </div>
        ))}
        {done.length + photos.filter((p) => p.uploading).length < max && (
          <button
            className="grid h-16 w-16 place-items-center rounded-[14px] border-2 border-dashed transition-colors"
            style={{ borderColor: "color-mix(in srgb, var(--ink) 22%, transparent)" }}
            onClick={() => document.getElementById("pv-photo-input")?.click()}
            aria-label="Upload photo"
            type="button"
          >
            <Upload className="h-4 w-4" style={{ color: "var(--ink-3)" }} strokeWidth={2.2} />
          </button>
        )}
      </div>
      <input id="pv-photo-input" type="file" accept="image/*" multiple className="hidden" onChange={(e) => { onFiles(e.target.files); e.currentTarget.value = ""; }} />
    </div>
  );
}

/* ================= compose news ================= */
function ComposeNewsDialog({ open, article, onOpenChange, onDone }: {
  open: boolean;
  article: NewsResp["articles"][number] | null;
  onOpenChange: (v: boolean) => void;
  onDone: () => void;
}) {
  return (
    <PGlassDialog open={open} onOpenChange={onOpenChange} title={article ? "Edit story" : "Write a story"} icon={Newspaper} zone="tang" wide>
      {open && <ComposeNewsForm key={article?.id ?? "new"} article={article} onDone={onDone} onClose={() => onOpenChange(false)} />}
    </PGlassDialog>
  );
}

function ComposeNewsForm({ article, onDone, onClose }: {
  article: NewsResp["articles"][number] | null;
  onDone: () => void;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const editing = !!article;
  const [title, setTitle] = React.useState(article?.title ?? "");
  const [category, setCategory] = React.useState(article?.category ?? "COMMUNITY");
  const [body, setBody] = React.useState(article?.body ?? "");
  const [featured, setFeatured] = React.useState(article?.featured ?? false);
  const [busy, setBusy] = React.useState(false);
  const [err, setErr] = React.useState("");
  const up = usePhotoUpload(article?.photos);

  async function publish() {
    if (title.trim().length < 3) { setErr("A title is required (3+ characters)."); return; }
    if (body.trim().length < 10) { setErr("The story needs at least one sentence."); return; }
    const urls = up.photos.filter((p) => !p.uploading && p.url).map((p) => p.url);
    if (up.photos.some((p) => p.uploading)) { setErr("Wait for the uploads to finish."); return; }
    setErr("");
    setBusy(true);
    try {
      if (editing && article) {
        await api("/api/dm/news", {
          method: "PATCH",
          body: JSON.stringify({ id: article.id, title, category, body, featured, photos: urls, coverPhoto: urls[0] ?? "" }),
        });
        toast({ title: "Story updated" });
      } else {
        await api("/api/admin/news", {
          method: "POST",
          body: JSON.stringify({ title, excerpt: body.slice(0, 120), body, category, coverPhoto: urls[0] ?? "", photos: urls, featured }),
        });
        toast({ title: "Story published", description: "Live in the school feed." });
      }
      onClose();
      onDone();
    } catch (e) {
      toast({ title: "Publish failed", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <div>
      <div className="space-y-2.5">
        <div>
          <label className="pf-label" htmlFor="nw-title">Title</label>
          <input id="nw-title" className="pf" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="A moment worth sharing" autoFocus={!editing} />
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label className="pf-label" htmlFor="nw-cat">Category</label>
            <select id="nw-cat" className="pf" value={category} onChange={(e) => setCategory(e.target.value)}>
              {NEWS_CATS.map((c) => <option key={c} value={c}>{c[0] + c.slice(1).toLowerCase()}</option>)}
            </select>
          </div>
          <label className="pc pc--tray flex items-center gap-2.5 px-3.5 self-end cursor-pointer" style={{ minHeight: 42 }}>
            <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} className="h-4 w-4 accent-current" style={{ accentColor: "var(--z)" }} />
            <span className="text-[12.5px] font-bold">Feature this story</span>
          </label>
        </div>
        <div>
          <label className="pf-label" htmlFor="nw-body">Story (140 chars · deck format)</label>
          <textarea id="nw-body" className="pf" rows={3} maxLength={140} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Short, warm, specific — one idea." />
          <p className="mt-1 pv-num text-[10px] text-right" style={{ color: "var(--ink-3)" }}>{body.length}/140</p>
        </div>
        <div>
          <p className="pf-label">Photographs ({up.photos.filter((p) => !p.uploading).length}/4)</p>
          <PhotoStrip photos={up.photos} setPhotos={up.setPhotos} onFiles={up.onFiles} max={4} />
        </div>
      </div>
      {err && <p role="alert" className="pp pp--fix !h-auto w-full mt-3 !justify-start" style={{ whiteSpace: "normal" }}>{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <PButton variant="ghost" onClick={onClose}>Cancel</PButton>
        <PButton icon={Check} onClick={publish} busy={busy}>{editing ? "Save" : "Publish"}</PButton>
      </div>
    </div>
  );
}

/* ================= create album ================= */
function CreateAlbumDialog({ open, onOpenChange, onDone }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onDone: () => void;
}) {
  const { toast } = useToast();
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [category, setCategory] = React.useState("CAMPUS");
  const [eventDate, setEventDate] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const up = usePhotoUpload();

  async function create() {
    if (title.trim().length < 3) { toast({ title: "Album title is required", variant: "destructive" }); return; }
    const urls = up.photos.filter((p) => !p.uploading && p.url).map((p) => p.url);
    if (!urls.length) { toast({ title: "At least one photo is required", variant: "destructive" }); return; }
    if (up.photos.some((p) => p.uploading)) { toast({ title: "Wait for uploads to finish", variant: "destructive" }); return; }
    setBusy(true);
    try {
      await api("/api/admin/gallery", {
        method: "POST",
        body: JSON.stringify({ title, description, category, coverPhoto: urls[0], photos: urls, eventDate: eventDate || undefined }),
      });
      toast({ title: "Album published", description: `${urls.length} photographs live.` });
      setTitle(""); setDescription(""); setEventDate(""); up.reset();
      onOpenChange(false);
      onDone();
    } catch (e) {
      toast({ title: "Could not create album", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <PGlassDialog open={open} onOpenChange={onOpenChange} title="Create an album" icon={Images} zone="tang" wide>
      <div className="space-y-2.5">
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label className="pf-label" htmlFor="al-title">Title</label>
            <input id="al-title" className="pf" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Sports Day 2027" autoFocus />
          </div>
          <div>
            <label className="pf-label" htmlFor="al-cat">Category</label>
            <select id="al-cat" className="pf" value={category} onChange={(e) => setCategory(e.target.value)}>
              {GALLERY_CATS.map((c) => <option key={c} value={c}>{c[0] + c.slice(1).toLowerCase()}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="pf-label" htmlFor="al-desc">Description</label>
          <input id="al-desc" className="pf" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="One line about the event" />
        </div>
        <div>
          <label className="pf-label" htmlFor="al-date">Event date (optional)</label>
          <input id="al-date" className="pf !w-[190px]" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
        </div>
        <div>
          <p className="pf-label">Photographs ({up.photos.filter((p) => !p.uploading).length})</p>
          <PhotoStrip photos={up.photos} setPhotos={up.setPhotos} onFiles={up.onFiles} max={12} />
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <PButton variant="ghost" onClick={() => onOpenChange(false)}>Cancel</PButton>
        <PButton icon={Check} onClick={create} busy={busy}>Publish album</PButton>
      </div>
    </PGlassDialog>
  );
}
