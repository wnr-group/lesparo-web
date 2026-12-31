"use server";

import { headers } from "next/headers";
import { updateTag } from "next/cache";
import { z } from "zod";
import { CATALOGUE_TAG } from "@/lib/catalogue/queries";
import { hitRateLimit, rateLimitKey } from "@/lib/services/enquiries";
import { cancelUnpaidOrder, orderIdForBuyer } from "@/lib/services/order-lifecycle";

const input = z.object({ orderNumber: z.string().trim().min(3).max(40), token: z.string().trim().min(16).max(128) });

/** "Cancel order" on the buyer's own unpaid order. */
export async function cancelOrderAction(orderNumber: string, token: string): Promise<{ ok: boolean; message: string }> {
  const parsed = input.safeParse({ orderNumber, token });
  if (!parsed.success) return { ok: false, message: "Invalid request." };
  const h = await headers();
  const client = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  try {
    if (!(await hitRateLimit(rateLimitKey(`cancel:${client}`), 10, 600))) return { ok: false, message: "Too many attempts. Please wait a few minutes." };
    const id = await orderIdForBuyer(parsed.data.orderNumber, parsed.data.token);
    if (!id) return { ok: false, message: "We could not find that order." };
    const result = await cancelUnpaidOrder(id, "customer");
    // Refresh either way: the check with Razorpay may have just marked it paid.
    updateTag(CATALOGUE_TAG);
    return result;
  } catch (err) {
    console.error("[orders] cancel", err instanceof Error ? err.message : "unknown");
    return { ok: false, message: "We could not cancel the order just now. Please try again." };
  }
}
