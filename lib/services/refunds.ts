import "server-only";
import { prisma } from "@/lib/db";
import { mergeRefundStatus, paymentStatusAfterRefunds, refundStatusFrom } from "@/lib/payments/core";
import { defaultGateway, type GatewayRefund, type RazorpayGateway } from "@/lib/payments/razorpay";

/**
 * Refunds are made by staff in the Razorpay Dashboard: the site never sends money back itself. This records what Razorpay
 * reports, so the order shows what has really been returned.
 */

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/**
 * Moves the order's payment status from the refunds that have really been processed. A request, or a refund still
 * processing, never changes it: only Razorpay saying "processed" does. Only refunds of the payment that settled the order
 * count: returning an accidental second payment leaves the order paid.
 */
async function applyRefundTotals(tx: Tx, orderId: string, paymentId: string, actor: string) {
  const order = await tx.retailOrder.findUnique({ where: { id: orderId }, select: { payment_status: true, razorpay_amount: true, razorpay_payment_id: true } });
  if (!order || order.razorpay_amount === null) return;
  const processed = (await tx.refund.findMany({ where: { order_id: orderId, razorpay_payment_id: paymentId, status: "processed" }, select: { amount: true } })).reduce((n, r) => n + r.amount, 0);
  if (paymentId !== order.razorpay_payment_id) {
    await tx.payment.updateMany({ where: { razorpay_payment_id: paymentId, duplicate: true, amount: { lte: processed } }, data: { status: "refunded" } });
    return;
  }
  const next = paymentStatusAfterRefunds(order.razorpay_amount, processed, order.payment_status);
  if (next === order.payment_status) return;
  await tx.retailOrder.update({ where: { id: orderId }, data: { payment_status: next } });
  await tx.orderAudit.create({ data: { order_id: orderId, actor, action: "payment_status", from_value: order.payment_status, to_value: next } });
  if (next === "refunded" && order.razorpay_payment_id) await tx.payment.updateMany({ where: { razorpay_payment_id: order.razorpay_payment_id }, data: { status: "refunded" } });
}

/**
 * Applies a refund as Razorpay reports it (a webhook or a lookup). A refund seen for the first time gets its own row.
 * Safe to repeat or receive out of order: a status only moves forward.
 */
export async function recordRemoteRefund(remote: GatewayRefund, actor = "razorpay"): Promise<string> {
  const incoming = refundStatusFrom(remote.status);
  return prisma.$transaction(async (tx) => {
    let row = await tx.refund.findUnique({ where: { razorpay_refund_id: remote.id } });
    if (!row) {
      const pay = await tx.payment.findUnique({ where: { razorpay_payment_id: remote.payment_id }, select: { order_id: true, currency: true } });
      if (!pay) return "ignored";
      await tx.$queryRaw`SELECT id FROM retail_orders WHERE id = ${pay.order_id} FOR UPDATE`;
      row = await tx.refund.upsert({
        where: { idempotency_key: `rzp:${remote.id}` },
        create: { order_id: pay.order_id, razorpay_payment_id: remote.payment_id, razorpay_refund_id: remote.id, amount: remote.amount, currency: pay.currency, status: "requested", reason: "Made in the Razorpay Dashboard", requested_by: "razorpay dashboard", idempotency_key: `rzp:${remote.id}` },
        update: {},
      });
    }
    const status = mergeRefundStatus(row.status, incoming);
    const changed = status !== row.status || row.razorpay_refund_id !== remote.id;
    if (changed) {
      await tx.refund.update({ where: { id: row.id }, data: { status, razorpay_refund_id: remote.id, error: status === "failed" ? "Razorpay could not complete this refund." : null, processed_at: status === "processed" ? row.processed_at ?? new Date() : row.processed_at } });
      if (status !== row.status) await tx.orderAudit.create({ data: { order_id: row.order_id, actor, action: "refund_status", from_value: row.status, to_value: `${status} (${(row.amount / 100).toFixed(2)})` } });
    }
    await applyRefundTotals(tx, row.order_id, row.razorpay_payment_id, actor);
    return status;
  }, { timeout: 20_000, maxWait: 10_000 });
}

/** Asks Razorpay for this order's refunds (both payments, if it was paid twice) and brings ours in line. */
export async function syncOrderRefunds(orderId: string, gw: RazorpayGateway | null = defaultGateway()): Promise<{ ok: boolean; checked: number }> {
  if (!gw) return { ok: false, checked: 0 };
  const order = await prisma.retailOrder.findUnique({ where: { id: orderId }, select: { razorpay_payment_id: true } });
  const extra = await prisma.payment.findMany({ where: { order_id: orderId, duplicate: true }, select: { razorpay_payment_id: true } });
  const ids = [...new Set([order?.razorpay_payment_id, ...extra.map((p) => p.razorpay_payment_id)])].filter((id): id is string => !!id);
  if (!ids.length) return { ok: true, checked: 0 };
  let remote: GatewayRefund[];
  try {
    remote = (await Promise.all(ids.map((id) => gw.fetchPaymentRefunds(id)))).flat();
  } catch {
    return { ok: false, checked: 0 };
  }
  for (const r of remote) await recordRemoteRefund(r, "system");
  return { ok: true, checked: remote.length };
}
