"use server";

import { z } from "zod";
import { getProductsBySlugs } from "@/lib/catalogue/queries";

const slugsSchema = z.array(z.string().max(200)).max(60);

/** Today's price, stock and photos for the saved products. Ones no longer published are left out. */
export async function wishlistProducts(slugs: string[]) {
  const parsed = slugsSchema.safeParse(slugs);
  return parsed.success ? getProductsBySlugs(parsed.data) : [];
}
