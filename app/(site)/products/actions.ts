"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { CATALOGUE_TAG } from "@/lib/catalogue/queries";
import { releaseDueHolds } from "@/lib/services/order-lifecycle";

/**
 * Asked by a product page showing something sold out: holds on it that have run out are checked with Razorpay and freed.
 * It only ever releases what is already due, and each order is asked about at most every half minute.
 */
export async function releaseExpiredHolds(productId: string): Promise<boolean> {
  const id = z.uuid().safeParse(productId);
  if (!id.success || !(await releaseDueHolds({ productIds: [id.data] }))) return false;
  updateTag(CATALOGUE_TAG);
  return true;
}
