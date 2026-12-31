"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { AuthorizationError, requireStaff } from "@/lib/auth/staff";
import { prisma } from "@/lib/db";
import { releaseStock } from "@/lib/inventory/stock";
import { updateTag } from "next/cache";
import { CATALOGUE_TAG } from "@/lib/catalogue/queries";
import { releaseHolds } from "@/lib/inventory/reservations";
import { blocksCancel } from "@/lib/services/order-lifecycle";
import { reconcileOrder } from "@/lib/services/payments";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "@/lib/validation/order";
import { notifyWhatsapp } from "@/lib/whatsapp/notifications";

export type ActionState = { ok?: boolean; error?: string; fields?: Record<string, string> };

const optionalText = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const schema = z.object({
  status: z.enum(ORDER_STATUSES),
  paymentStatus: z.enum(PAYMENT_STATUSES),
  trackingCarrier: optionalText(80),
  trackingNumber: optionalText(80),
  trackingUrl: optionalText(500).refine((v) => v === null || /^https?:\/\//i.test(v), "Use a full link starting with https://"),
});

/**
 * Staff can move an order through fulfilment. Payment status on an online (Razorpay) order is owned by the
 * verified payment flow and by Razorpay refund reports, and every change is written to the audit log.
 * Anything else about a Razorpay payment is corrected with "Check with Razorpay", which asks Razorpay rather than trusting a typed value.
 */
export async function updateOrder(id: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const session = await requireStaff();
    const parsed = schema.safeParse(Object.fromEntries(fd.entries()));
    if (!parsed.success) return { error: parsed.error.issues.some((i) => i.path[0] === "trackingUrl") ? "The tracking link must start with https://" : "Choose a valid status." };
    const orderId = z.uuid().parse(id);
    const { status, paymentStatus } = parsed.data;
    const actor = session.email ?? session.userId;
    // Cancelling an unpaid online order follows the buyer's rule: Razorpay is asked first, and no payment may be in progress.
    if (status === "cancelled") {
      const current = await prisma.retailOrder.findUnique({ where: { id: orderId }, select: { status: true, payment_status: true, payment_method: true } });
      if (current && current.payment_method === "razorpay" && current.status !== "cancelled" && ["pending", "failed", "verifying"].includes(current.payment_status)) {
        const blocked = await blocksCancel(orderId);
        if (blocked) return { error: blocked };
      }
    }
    // One transaction with the order row locked: a payment arriving now waits for this save (and then sees it), and the status
    // change, its audit entries and the units going back to stock all succeed or all fail together.
    const saved = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM retail_orders WHERE id = ${orderId} FOR UPDATE`;
    const order = await tx.retailOrder.findUnique({ where: { id: orderId }, select: { status: true, payment_status: true, payment_method: true } });
    if (!order) return { error: "Order not found." };
    const cancelling = status === "cancelled" && order.status !== "cancelled";
    // Money was taken for an order that will not be sent, so it is flagged as owed back.
    const nextPayment = cancelling && paymentStatus === "paid" ? "refund_due" : paymentStatus;
    const paymentChanged = nextPayment !== order.payment_status;
    // Cancelling returned the order's units to stock. Reopening it would leave a live order with no stock behind it,
    // so a cancelled order stays cancelled: place a new order instead.
    if (order.status === "cancelled" && status !== "cancelled") return { error: "A cancelled order cannot be reopened because its stock was returned. Place a new order instead." };
    // Razorpay orders are never marked refunded by typing it: staff refund in the Razorpay Dashboard and the order becomes refunded only when Razorpay reports it processed.
    if (order.payment_method === "razorpay" && paymentStatus !== order.payment_status) return { error: "This payment is managed through Razorpay. Use “Check with Razorpay” to refresh it, or refund it in the Razorpay Dashboard." };

    if (order.payment_method === "razorpay" && status !== order.status && (status === "shipped" || status === "delivered") && !["paid", "partially_refunded"].includes(order.payment_status))
      return { error: "This order has not been paid, so it cannot be marked shipped or delivered." };

      await tx.retailOrder.update({ where: { id: orderId }, data: { status, payment_status: nextPayment, tracking_carrier: parsed.data.trackingCarrier, tracking_number: parsed.data.trackingNumber, tracking_url: parsed.data.trackingUrl, ...(cancelling ? { cancelled_at: new Date(), cancel_reason: `Cancelled by ${actor}` } : {}) } });
      if (status !== order.status) await tx.orderAudit.create({ data: { order_id: orderId, actor, action: "order_status", from_value: order.status, to_value: status } });
      if (paymentChanged) await tx.orderAudit.create({ data: { order_id: orderId, actor, action: "payment_status", from_value: order.payment_status, to_value: nextPayment } });
      if (cancelling) {
        await releaseHolds(tx, orderId, "cancelled");
        await releaseStock(tx, orderId, actor);
      }
      return { error: null, changed: status !== order.status, cancelling };
    }, { timeout: 20_000, maxWait: 10_000 });
    if (saved.error !== null) return { error: saved.error };
    const { changed, cancelling } = saved;
    // On every save while shipped, so tracking added later still goes out. The send log stops a second message.
    if (status === "shipped") notifyWhatsapp("order_dispatched", orderId);
    // The cancelled order's units are back on sale, so the shop tags update straight away.
    if (cancelling) updateTag(CATALOGUE_TAG);
    refresh();
    return { ok: true };
  } catch (err) {
    if (err instanceof AuthorizationError) return { error: err.message };
    console.error("[admin/orders]", err);
    return { error: "Something went wrong. Please try again." };
  }
}

/** Asks Razorpay what happened to this order's payments and applies it with the same rules as the webhook. */
export async function reconcileOrderAction(id: string): Promise<ActionState> {
  try {
    const session = await requireStaff();
    const orderId = z.uuid().parse(id);
    const result = await reconcileOrder(orderId);
    if (!result.ok) return { error: result.message };
    await prisma.orderAudit.create({ data: { order_id: orderId, actor: session.email ?? session.userId, action: "reconcile", from_value: null, to_value: result.message } });
    refresh();
    return { ok: true };
  } catch (err) {
    if (err instanceof AuthorizationError) return { error: err.message };
    console.error("[admin/orders/reconcile]", err);
    return { error: "Something went wrong. Please try again." };
  }
}
