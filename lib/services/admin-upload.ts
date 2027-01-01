import "server-only";
import { randomUUID } from "node:crypto";
import { sniffFileType } from "@/lib/services/file-sniff";
import { saveFile } from "@/lib/storage";
import { UPLOAD_LIMIT_BYTES } from "@/lib/upload-limit";

/** A picture the admin chose that cannot be used. */
export class UploadError extends Error {}


/**
 * Stores the picture sent in `field` under a new name in `folder` and returns its storage path. The file's real type is checked
 * from its bytes, and an upload never replaces an existing file.
 */
export async function saveUploadedImage(fd: FormData, field: string, folder: string): Promise<string> {
  const file = fd.get(field);
  if (!(file instanceof File) || file.size === 0) throw new UploadError("Choose a picture.");
  if (file.size > UPLOAD_LIMIT_BYTES) throw new UploadError("The picture must be under 4 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffFileType(bytes);
  if (!type || type.mime === "application/pdf") throw new UploadError("Use a JPG, PNG or WebP picture.");
  const path = `${folder}/${randomUUID()}.${type.ext}`;
  await saveFile("media", path, bytes);
  return path;
}
