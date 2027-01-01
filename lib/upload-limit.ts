/**
 * Vercel refuses a request over 4.5 MB before it reaches the app, so everything sent in one form has to fit under this.
 * Photos are shrunk in the browser first; PDFs and videos are sent as they are.
 */
export const UPLOAD_LIMIT_BYTES = 4 * 1024 * 1024;

/** Videos go from the browser straight to storage, so they are not bound by the limit above. 50 MB is the most storage takes. */
export const VIDEO_LIMIT_BYTES = 50 * 1024 * 1024;
export const VIDEO_TOO_LARGE = "The video must be under 50 MB. Shorten it or compress it first.";

export const UPLOAD_TOO_LARGE = "The files are too large to send together (4 MB at most). Choose fewer or smaller files.";

/** Photos under this are left as they are. */
const SMALL_ENOUGH = 500 * 1024;

async function shrinkImage(file: File, maxEdge: number): Promise<File> {
  if (file.size <= SMALL_ENOUGH || !/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const encode = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.85));
    let blob = await encode("image/webp");
    // A browser that cannot write WebP hands back a PNG. A JPG is used instead, except where that would lose transparency.
    if (blob?.type !== "image/webp") blob = await encode(file.type === "image/png" ? "image/png" : "image/jpeg");
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.${blob.type.split("/")[1].replace("jpeg", "jpg")}`, { type: blob.type });
  } catch {
    // Not a readable picture: the server checks it and says so.
    return file;
  }
}

/** Shrinks the photos inside a form before it is sent. Returns false when what is left still cannot be sent. */
export async function shrinkUploads(fd: FormData, maxEdge = 1600): Promise<boolean> {
  let total = 0;
  for (const key of new Set(fd.keys())) {
    const values = fd.getAll(key);
    if (!values.some((v) => v instanceof File)) continue;
    fd.delete(key);
    for (const value of values) {
      const next = value instanceof File ? await shrinkImage(value, maxEdge) : value;
      if (next instanceof File) total += next.size;
      fd.append(key, next);
    }
  }
  return total <= UPLOAD_LIMIT_BYTES;
}
