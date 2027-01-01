"use server";

import { randomUUID } from "node:crypto";
import { refresh, updateTag } from "next/cache";
import { AuthorizationError, requireAdmin } from "@/lib/auth/staff";
import { CONTENT_TAG } from "@/lib/catalogue/queries";
import { prisma } from "@/lib/db";
import { saveUploadedImage, UploadError } from "@/lib/services/admin-upload";
import { createUploadUrl, publicMediaUrl } from "@/lib/storage";
import { HOME_PAGE_KEY, homeSchema } from "@/lib/validation/home-page";

export type ActionState = { ok?: boolean; error?: string; fields?: Record<string, string> };

const SECTION_NAMES: Record<string, string> = {
  announcement: "Announcement bar",
  banner: "Banner",
  explore: "Explore the range",
  shopBy: "Shop by category",
  launches: "New launches",
  statement: "Promise",
  story: "Our story",
  innovations: "Fabric innovations",
  companyFilm: "Company film",
  details: "In the detail",
  quality: "Quality promise",
  looks: "Studio edit",
  faq: "Questions",
  wholesale: "Wholesale",
  quote: "Quote strip",
  footer: "Footer",
};

/** "Banner › slides 2 › title: This cannot be empty." */
function describe(path: PropertyKey[], message: string) {
  const [section, ...rest] = path;
  return `${[SECTION_NAMES[String(section)] ?? String(section), ...rest.map((p) => (typeof p === "number" ? String(p + 1) : String(p)))].join(" › ")}: ${message}`;
}

export async function saveHomePage(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const session = await requireAdmin();
    let sent: unknown;
    try {
      sent = JSON.parse(String(fd.get("content") ?? ""));
    } catch {
      return { error: "The page content could not be read. Reload and try again." };
    }
    const parsed = homeSchema.safeParse(sent);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return { error: describe(issue.path, issue.message) };
    }
    // Uploaded pictures must be ones in this site's own storage.
    const own = publicMediaUrl("x")!.slice(0, -1);
    const foreign = JSON.stringify(parsed.data).match(/https:\/\/[^"]+\/storage\/v1\/object\/public\/[^"]+/g)?.find((url) => !url.startsWith(own));
    if (foreign) return { error: "A picture comes from another site. Upload it here instead." };

    await prisma.siteContent.upsert({
      where: { key: HOME_PAGE_KEY },
      create: { key: HOME_PAGE_KEY, data: parsed.data, updated_by: session.userId },
      update: { data: parsed.data, updated_by: session.userId },
    });
    updateTag(CONTENT_TAG);
    refresh();
    return { ok: true };
  } catch (err) {
    if (err instanceof AuthorizationError) return { error: err.message };
    console.error("[admin/content]", err);
    return { error: "Something went wrong. Please try again." };
  }
}

/** Stores one picture for the home page and returns the address to show it from. The page changes only when it is saved. */
export async function uploadHomeImage(fd: FormData): Promise<{ url?: string; error?: string }> {
  try {
    await requireAdmin();
    return { url: publicMediaUrl(await saveUploadedImage(fd, "image", "site/home"))! };
  } catch (err) {
    if (err instanceof AuthorizationError || err instanceof UploadError) return { error: err.message };
    console.error("[admin/content]", err);
    return { error: "The upload failed. Please try again." };
  }
}

/**
 * Gives the browser a one-time address to upload one home page film to, and the address to play it from afterwards.
 * The film does not pass through the app, which would limit it to 4 MB. The bucket enforces the size and type.
 */
export async function startHomeVideoUpload(ext: "mp4" | "webm"): Promise<{ uploadUrl?: string; url?: string; error?: string }> {
  try {
    await requireAdmin();
    const path = `site/home/${randomUUID()}.${ext === "webm" ? "webm" : "mp4"}`;
    return { uploadUrl: await createUploadUrl("media", path), url: publicMediaUrl(path)! };
  } catch (err) {
    if (err instanceof AuthorizationError) return { error: err.message };
    console.error("[admin/content]", err);
    return { error: "The upload failed. Please try again." };
  }
}
