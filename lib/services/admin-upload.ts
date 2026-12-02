import "server-only";
import { randomUUID } from "node:crypto";
import { sniffFileType, sniffVideoType } from "@/lib/services/file-sniff";
import { saveFile } from "@/lib/storage";

/** A picture the admin chose that cannot be used. */
export class UploadError extends Error {}

const MAX_BYTES = 8 * 1024 * 1024;
/** Kept under the server action body limit (26 MB) and the storage bucket limit (24 MB). */
export const MAX_VIDEO_BYTES = 24 * 1024 * 1024;

/**
 * Stores the picture sent in `field` under a new name in `folder` and returns its storage path. The file's real type is checked
 * from its bytes, and an upload never replaces an existing file.
 */
export async function saveUploadedImage(fd: FormData, field: string, folder: string): Promise<string> {
  const file = fd.get(field);
  if (!(file instanceof File) || file.size === 0) throw new UploadError("Choose a picture.");
  if (file.size > MAX_BYTES) throw new UploadError("The picture must be under 8 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffFileType(bytes);
  if (!type || type.mime === "application/pdf") throw new UploadError("Use a JPG, PNG or WebP picture.");
  const path = `${folder}/${randomUUID()}.${type.ext}`;
  await saveFile("media", path, bytes);
  return path;
}

/** Like saveUploadedImage, for a short MP4 or WebM film. */
export async function saveUploadedVideo(fd: FormData, field: string, folder: string): Promise<string> {
  const file = fd.get(field);
  if (!(file instanceof File) || file.size === 0) throw new UploadError("Choose a video.");
  if (file.size > MAX_VIDEO_BYTES) throw new UploadError("The video must be under 24 MB. Shorten it or compress it first.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffVideoType(bytes);
  if (!type) throw new UploadError("Use an MP4 or WebM video.");
  const path = `${folder}/${randomUUID()}.${type.ext}`;
  await saveFile("media", path, bytes);
  return path;
}
