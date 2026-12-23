import "server-only";
import { customerOrder } from "@/lib/catalogue/category-order";
import { withoutRetired } from "@/lib/catalogue/retired";
import { requestDb } from "@/lib/db";

/** Category options labelled with their path, e.g. "Garments › Gents › Shorts": those on the website first, in its order. */
export async function categoryOptions(keepId?: string | null) {
  const db = await requestDb();
  const all = await db.category.findMany({ select: { id: true, name: true, slug: true, parent_id: true, display_order: true, is_published: true } });
  return customerOrder(withoutRetired(all, keepId)).map(({ category, label, visible }) => ({ id: category.id, slug: category.slug, label, visible }));
}
