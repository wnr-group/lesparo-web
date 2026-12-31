import "server-only";
import { prisma } from "@/lib/db";
import { releaseHolds } from "@/lib/inventory/reservations";
import { releaseStock } from "@/lib/inventory/stock";
import { SETTLED_STATUSES, safeEqualText } from "@/lib/payments/core";
import { defaultGateway, type RazorpayGateway } from "@/lib/payments/razorpay";
import { syncPayments } from "@/lib/services/payments";

/**
 * What happens to an unpaid order, without any scheduled job. Nothing here runs on a timer: a page visit or an action
 * that cares about the order (or about its stock) asks for it to be looked at.
 */

/** A page visit does not ask Razorpay about the same order again sooner than this. */
const RECHECK_MS = 30_000;

async function recover(orderId: string, gw: RazorpayGateway | null) {
  const o = await prisma.retailOrder.findUnique({ where: { id: orderId }, select: { payment_method: true, status: true, payment_status: true, gateway_checked_at: true } });
  if (!o || o.payment_method !== "razorpay" || o.status === "cancelled" || SETTLED_STATUSES.includes(o.payment_status)) return;
  if (o.gateway_checked_at && o.gateway_checked_at > new Date(Date.now() - RECHECK_MS)) return;
  await syncPayments(orderId, gw);
}

/** Catches up on one unpaid order: a missed webhook, an authorization waiting to be captured, or a hold that ran out. */
export async function recoverOrder(orderId: string, gw: RazorpayGateway | null = defaultGateway()): Promise<void> {
  try {
    await recover(orderId, gw);
  } catch (err) {
    console.error("[orders] recovery", err instanceof Error ? err.message : "unknown");
  }
}

/**
 * Looks at orders whose holds ran out while a payment window had been opened, optionally only for some products. A hold is
 * released only if Razorpay answers and nothing is pending, authorized or captured. Returns how many holds were freed.
 */
export async function releaseDueHolds({ productIds }: { productIds?: string[] } = {}, gw: RazorpayGateway | null = defaultGateway(), limit = 5): Promise<number> {
  try {
    const where = { status: "active", expires_at: { lte: new Date() }, ...(productIds ? { product_id: { in: productIds } } : {}) };
    // Longest unasked first, leaving out orders that cannot change or were just asked about, so none blocks the queue.
    const due = await prisma.retailOrder.findMany({
      where: { reservations: { some: where }, payment_status: { notIn: SETTLED_STATUSES }, OR: [{ gateway_checked_at: null }, { gateway_checked_at: { lte: new Date(Date.now() - RECHECK_MS) } }] },
      orderBy: { gateway_checked_at: { sort: "asc", nulls: "first" } },
      take: limit,
      select: { id: true },
    });
    if (!due.length) return 0;
    const before = await prisma.stockReservation.count({ where });
    for (const d of due) await recover(d.id, gw);
    return before - (await prisma.stockReservation.count({ where }));
  } catch (err) {
    console.error("[orders] releasing holds", err instanceof Error ? err.message : "unknown");
    return 0;
  }
}

/** Why an unpaid online order may not be cancelled right now, after asking Razorpay; null when it may. */
export async function blocksCancel(orderId: string, gw: RazorpayGateway | null = defaultGateway()): Promise<string | null> {
  const o = await prisma.retailOrder.findUnique({ where: { id: orderId }, select: { razorpay_order_id: true } });
  if (!o?.razorpay_order_id) return null;
  const result = await syncPayments(orderId, gw);
  if (!result.ok) return "Razorpay could not be reached, so we cannot be sure no payment is on its way. Please try again shortly.";
  const after = await prisma.retailOrder.findUnique({ where: { id: orderId }, select: { payment_status: true } });
  if (SETTLED_STATUSES.includes(after?.payment_status ?? "")) return "This order has been paid, so it cannot be cancelled here.";
  if (result.live) return "A payment for this order is still being processed. It cannot be cancelled until that finishes.";
  return null;
}

export type CancelResult = { ok: boolean; message: string };

/** Cancels an UNPAID order and frees its units. */
export async function cancelUnpaidOrder(orderId: string, actor: string, gw: RazorpayGateway | null = defaultGateway()): Promise<CancelResult> {
  const blocked = await blocksCancel(orderId, gw);
  if (blocked) return { ok: false, message: blocked };
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM retail_orders WHERE id = ${orderId} FOR UPDATE`;
    const o = await tx.retailOrder.findUnique({ where: { id: orderId }, select: { status: true, payment_status: true } });
    if (!o) return { ok: false, message: "We could not find that order." };
    if (o.status === "cancelled") return { ok: true, message: "This order is cancelled." };
    if (o.status !== "new" || !["pending", "failed"].includes(o.payment_status)) return { ok: false, message: "This order can no longer be cancelled here. Please call us." };
    await tx.retailOrder.update({ where: { id: orderId }, data: { status: "cancelled", cancelled_at: new Date(), cancel_reason: `Cancelled by ${actor}` } });
    await tx.orderAudit.create({ data: { order_id: orderId, actor, action: "order_status", from_value: o.status, to_value: "cancelled" } });
    await releaseHolds(tx, orderId, "cancelled");
    await releaseStock(tx, orderId, actor);
    return { ok: true, message: "Your order is cancelled." };
  }, { timeout: 20_000, maxWait: 10_000 });
}

/** The buyer's own order, proven by its private token. Null when either does not match. */
export async function orderIdForBuyer(orderNumber: string, token: string): Promise<string | null> {
  const o = await prisma.retailOrder.findUnique({ where: { order_number: orderNumber }, select: { id: true, access_token: true } });
  return o && safeEqualText(o.access_token, token) ? o.id : null;
}
