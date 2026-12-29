/* ============================================================
   CLIENT-SIDE UPLOAD PREP — shrink photos before they leave the
   browser.

   Why: phone photos are 4–10 MB, but Vercel serverless functions
   cap the request body at ~4.5 MB — anything bigger is rejected by
   the platform before our 15 MB route limit is ever reached, and
   the user just sees "the photo could not be uploaded". Re-encoding
   to ≤1600px JPEG (~0.3–1 MB) fits comfortably and still looks
   sharp in the school's news, gallery and chat cards.

   Non-images (PDF, CSV, …), tiny images, GIFs (animation would be
   flattened) and anything the browser fails to decode pass
   through untouched.
   ============================================================ */

const MAX_SIDE = 1600; // long edge cap — plenty for card-sized media
const JPEG_QUALITY = 0.85;
const SKIP_BELOW = 1_200_000; // already comfortably small — don't touch

export async function shrinkImageForUpload(file: File): Promise<File> {
  if (typeof document === "undefined") return file; // SSR safety
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  if (file.size <= SKIP_BELOW) return file;

  try {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("decode failed"));
        img.src = url;
      });
      const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.drawImage(img, 0, 0, w, h);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY),
      );
      // only use the re-encode when it actually helped
      if (!blob || blob.size >= file.size) return file;
      const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
      return new File([blob], name, { type: "image/jpeg", lastModified: Date.now() });
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return file; // never block an upload on optimisation
  }
}
