import sharp from "sharp";

/** The longest side a product photo is stored at: sharp enough for the zoom view, a few hundred KB instead of several MB. */
export const PHOTO_MAX_EDGE = 1600;

export type ShrunkPhoto = { bytes: Uint8Array; ext: string; width: number; height: number };

/**
 * Scales a JPG, PNG or WebP photo down to PHOTO_MAX_EDGE and re-saves it compactly, upright, keeping its colour profile. A photo
 * that is already small enough and would not get lighter is returned untouched. A PNG without transparency becomes a JPG.
 */
export async function shrinkPhoto(bytes: Uint8Array, ext: string): Promise<ShrunkPhoto> {
  const meta = await sharp(bytes).metadata();
  const turned = (meta.orientation ?? 1) >= 5; // EXIF orientations 5 to 8 swap width and height
  const width = (turned ? meta.height : meta.width) ?? 0;
  const height = (turned ? meta.width : meta.height) ?? 0;

  const type = ext === "png" ? (meta.hasAlpha ? "webp" : "jpg") : ext;
  const resized = sharp(bytes).rotate().resize({ width: PHOTO_MAX_EDGE, height: PHOTO_MAX_EDGE, fit: "inside", withoutEnlargement: true }).keepIccProfile();
  const encoded = type === "webp" ? resized.webp({ quality: 84 }) : resized.jpeg({ quality: 82, mozjpeg: true });
  const { data, info } = await encoded.toBuffer({ resolveWithObject: true });

  if (Math.max(width, height) <= PHOTO_MAX_EDGE && data.byteLength >= bytes.byteLength) return { bytes, ext, width, height };
  return { bytes: new Uint8Array(data), ext: type, width: info.width, height: info.height };
}
