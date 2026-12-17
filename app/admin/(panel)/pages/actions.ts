"use server";

import { refresh, updateTag } from "next/cache";
import type { z } from "zod";
import { AuthorizationError, requireAdmin } from "@/lib/auth/staff";
import { CONTENT_TAG } from "@/lib/catalogue/queries";
import { prisma } from "@/lib/db";
import { ABOUT_KEY, aboutSchema, CONTACT_KEY, contactSchema, WHY_KEY, whySchema } from "@/lib/validation/pages";

export type ActionState = { ok?: boolean; error?: string; fields?: Record<string, string> };

/** "Quality policy › points 2: Keep this under 220 characters." */
function describe(path: PropertyKey[], message: string) {
  return `${path.map((p) => (typeof p === "number" ? String(p + 1) : String(p))).join(" › ")}: ${message}`;
}

async function save(key: string, schema: z.ZodType, fd: FormData): Promise<ActionState> {
  try {
    const session = await requireAdmin();
    let sent: unknown;
    try {
      sent = JSON.parse(String(fd.get("content") ?? ""));
    } catch {
      return { error: "The page content could not be read. Reload and try again." };
    }
    const parsed = schema.safeParse(sent);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return { error: describe(issue.path, issue.message) };
    }
    await prisma.siteContent.upsert({
      where: { key },
      create: { key, data: parsed.data as object, updated_by: session.userId },
      update: { data: parsed.data as object, updated_by: session.userId },
    });
    updateTag(CONTENT_TAG);
    refresh();
    return { ok: true };
  } catch (err) {
    if (err instanceof AuthorizationError) return { error: err.message };
    console.error("[admin/pages]", err);
    return { error: "Something went wrong. Please try again." };
  }
}

export const saveAboutPage = async (_prev: ActionState, fd: FormData) => save(ABOUT_KEY, aboutSchema, fd);
export const saveWhyPage = async (_prev: ActionState, fd: FormData) => save(WHY_KEY, whySchema, fd);
export const saveContactPage = async (_prev: ActionState, fd: FormData) => save(CONTACT_KEY, contactSchema, fd);
