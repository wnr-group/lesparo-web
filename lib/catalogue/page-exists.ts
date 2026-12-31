import "server-only";
import { prisma } from "@/lib/db";

/** How long a found address is remembered, so most page views ask the database nothing. */
const REMEMBER_MS = 60_000;
const found = new Map<string, number>();

/** Whether a product or collection address leads anywhere. The same rules as the pages use (lib/catalogue/queries.ts). */
export async function pageExists(kind: "products" | "collections", slug: string): Promise<boolean> {
  const key = `${kind}/${slug}`;
  if ((found.get(key) ?? 0) > Date.now()) return true;
  const row =
    kind === "products"
      ? await prisma.product.findFirst({ where: { slug, is_published: true, archived_at: null }, select: { id: true } })
      : await prisma.category.findFirst({ where: { slug, is_published: true }, select: { id: true } });
  // Only real pages are remembered, so made-up addresses cannot fill the memory.
  if (row) found.set(key, Date.now() + REMEMBER_MS);
  return !!row;
}
