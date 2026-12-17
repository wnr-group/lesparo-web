import "server-only";
import { prisma } from "@/lib/db";
import { mergeRefundStatus, paymentStatusAfterRefunds, refundableAmount, refundStatusFrom } from "@/lib/payments/core";
import { defaultGateway, GatewayRejected, type GatewayRefund, type RazorpayGateway } from "@/lib/payments/razorpay";

/** Ids and short reasons only: never card, UPI or signature data. */
const log = (msg: string, extra?: Record<string, string | number | boolean | null>) => console.warn(`[razorpay refund] ${msg}`, extra ?? "");

/** Money has been received for the order, so it can be refunded. */
const REFUNDABLE_STATUSES = ["paid", "refund_due", "partially_refunded"];

/** A refund request that Razorpay never confirmed and that cannot be found there after this long is treated as not created. */
const UNCONFIRMED_AFTER_MS = 10 * 60 * 1000;

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/**
 * Moves the order's payment status from the refunds that have really been processed. A request, or a refund still
 * processing, never changes it: only Razorpay saying "processed" does.
 */
async function applyRefundTotals(tx: Tx, orderId: string, actor: string) {
  const order = await tx.retailOrder.findUnique({ where: { id: orderId }, select: { payment_status: true, razorpay_amount: true, razorpay_payment_id: true } });
  if (!order || order.razorpay_amount === null) return;
  const processed = (await tx.refund.findMany({ where: { order_id: orderId, status: "processed" }, select: { amount: true } })).reduce((n, r) => n + r.amount, 0);
  const next = paymentStatusAfterRefunds(order.razorpay_amount, processed, order.payment_status);
  if (next === order.payment_status) return;
  await tx.retailOrder.update({ where: { id: orderId }, data: { payment_status: next } });
  await tx.orderAudit.create({ data: { order_id: orderId, actor, action: "payment_status", from_value: order.payment_status, to_value: next } });
  if (next === "refunded" && order.razorpay_payment_id) await tx.payment.updateMany({ where: { razorpay_payment_id: order.razorpay_payment_id }, data: { status: "refunded" } });
}

export type RefundRequest = { orderId: string; /** Paise. Null refunds everything still refundable. */ amountPaise: number | null; reason: string | null; actor: string; idempotencyKey: string };
export type RefundResult = { ok: true; refundId: string; status: string; repeated: boolean; message: string } | { ok: false; message: string };

/**
 * Starts a Razorpay refund. The order row is locked while the request is saved, so two requests at the same moment queue up
 * and the second sees the first one's amount as already taken. The same idempotency key returns the first request instead of
 * refunding again. The order only becomes "refunded" later, when Razorpay reports the refund as processed.
 */
export async function requestRefund(input: RefundRequest, gw: RazorpayGateway | null = defaultGateway()): Promise<RefundResult> {
  if (!gw) return { ok: false, message: "Razorpay is not configured." };
  if (input.amountPaise !== null && (!Number.isSafeInteger(input.amountPaise) || input.amountPaise <= 0)) return { ok: false, message: "Enter a refund amount greater than zero." };

  type Saved = { error: string } | { row: { id: string; razorpay_payment_id: string; amount: number; status: string }; repeated: boolean; orderNumber: string };
  const saved: Saved = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM retail_orders WHERE id = ${input.orderId} FOR UPDATE`;
    const again = await tx.refund.findUnique({ where: { idempotency_key: input.idempotencyKey } });
    if (again) return { row: again, repeated: true, orderNumber: "" };
    const order = await tx.retailOrder.findUnique({ where: { id: input.orderId }, select: { order_number: true, payment_method: true, payment_status: true, razorpay_payment_id: true, razorpay_amount: true, currency: true } });
    if (!order || order.payment_method !== "razorpay") return { error: "This order was not paid through Razorpay." };
    if (!order.razorpay_payment_id || order.razorpay_amount === null || !REFUNDABLE_STATUSES.includes(order.payment_status)) return { error: "Only an order with a captured Razorpay payment can be refunded." };
    const existing = await tx.refund.findMany({ where: { order_id: input.orderId }, select: { amount: true, status: true } });
    const refundable = refundableAmount(order.razorpay_amount, existing);
    if (refundable <= 0) return { error: "Everything paid for this order has already been refunded or is being refunded." };
    const amount = input.amountPaise ?? refundable;
    if (amount > refundable) return { error: `Only ${(refundable / 100).toFixed(2)} can still be refunded on this order.` };
    const row = await tx.refund.create({ data: { order_id: input.orderId, razorpay_payment_id: order.razorpay_payment_id, amount, currency: order.currency, status: "requested", reason: input.reason, requested_by: input.actor, idempotency_key: input.idempotencyKey } });
    await tx.orderAudit.create({ data: { order_id: input.orderId, actor: input.actor, action: "refund_requested", from_value: null, to_value: `${(amount / 100).toFixed(2)} ${order.currency}${input.reason ? `: ${input.reason}` : ""}` } });
    return { row, repeated: false, orderNumber: order.order_number };
  }, { timeout: 20_000, maxWait: 10_000 });

  if ("error" in saved) return { ok: false, message: saved.error };
  const { row } = saved;
  // A repeat of a request we already sent: report it, never send it again.
  if (saved.repeated) return { ok: true, refundId: row.id, status: row.status, repeated: true, message: "This refund request was already made." };

  let remote: GatewayRefund;
  try {
    remote = await gw.createRefund(row.razorpay_payment_id, { amount: row.amount, receipt: row.id, notes: { refund_ref: row.id, order_number: saved.orderNumber } });
  } catch (err) {
    if (err instanceof GatewayRejected) {
      // Razorpay answered and refused: nothing was refunded, and the amount is available again.
      await prisma.refund.update({ where: { id: row.id }, data: { status: "failed", error: err.message.slice(0, 300) } });
      return { ok: false, message: `Razorpay did not accept the refund: ${err.message}` };
    }
    // No answer: the refund may or may not exist at Razorpay. It stays "requested" and holds its amount until "Check with Razorpay" finds out.
    log("refund outcome unknown", { refund: row.id, reason: err instanceof Error ? err.message : "unknown" });
    await prisma.refund.update({ where: { id: row.id }, data: { error: "No answer from Razorpay. Use Check with Razorpay to see whether it was created." } });
    return { ok: true, refundId: row.id, status: "requested", repeated: false, message: "Razorpay did not answer. The refund may still be created: use Check with Razorpay in a few minutes." };
  }
  const status = await recordRemoteRefund(remote, input.actor);
  return { ok: true, refundId: row.id, status, repeated: false, message: status === "processed" ? "Refund completed." : "Refund requested. Razorpay is processing it." };
}

/**
 * Applies a refund as Razorpay reports it (the create response, a webhook, or a lookup). Finds our row by Razorpay's refund id,
 * or by the receipt we sent. A refund made directly in the Razorpay Dashboard has no row yet, so one is added to keep the books right.
 * Safe to repeat or receive out of order: a status only moves forward.
 */
export async function recordRemoteRefund(remote: GatewayRefund, actor = "razorpay"): Promise<string> {
  const incoming = refundStatusFrom(remote.status);
  const ref = (typeof remote.notes?.refund_ref === "string" ? remote.notes.refund_ref : null) ?? remote.receipt ?? null;
  return prisma.$transaction(async (tx) => {
    let row = await tx.refund.findUnique({ where: { razorpay_refund_id: remote.id } });
    if (!row && ref) row = await tx.refund.findFirst({ where: { id: ref, razorpay_payment_id: remote.payment_id } });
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
    await applyRefundTotals(tx, row.order_id, actor);
    return status;
  }, { timeout: 20_000, maxWait: 10_000 });
}

/**
 * Asks Razorpay for this order's refunds and brings ours in line. A request we saved but Razorpay never created (and cannot
 * find after ten minutes) is marked failed, which frees its amount.
 */
export async function syncOrderRefunds(orderId: string, gw: RazorpayGateway | null = defaultGateway(), now = new Date()): Promise<{ ok: boolean; checked: number }> {
  if (!gw) return { ok: false, checked: 0 };
  const order = await prisma.retailOrder.findUnique({ where: { id: orderId }, select: { razorpay_payment_id: true } });
  if (!order?.razorpay_payment_id) return { ok: true, checked: 0 };
  let remote: GatewayRefund[];
  try {
    remote = await gw.fetchPaymentRefunds(order.razorpay_payment_id);
  } catch {
    return { ok: false, checked: 0 };
  }
  for (const r of remote) await recordRemoteRefund(r, "system");
  const matched = new Set(remote.map((r) => (typeof r.notes?.refund_ref === "string" ? r.notes.refund_ref : r.receipt)).filter(Boolean));
  const stale = await prisma.refund.findMany({ where: { order_id: orderId, status: "requested", razorpay_refund_id: null, created_at: { lt: new Date(now.getTime() - UNCONFIRMED_AFTER_MS) } } });
  for (const s of stale) if (!matched.has(s.id)) await prisma.refund.updateMany({ where: { id: s.id, status: "requested", razorpay_refund_id: null }, data: { status: "failed", error: "Razorpay has no record of this request, so it was not created." } });
  return { ok: true, checked: remote.length };
}

/** Recovery for a payment captured after its order was cancelled: refund all of it, from the server, with no staff click. */
export async function refundCapturedAfterCancel(orderId: string, gw: RazorpayGateway | null = defaultGateway()): Promise<void> {
  try {
    // One key per order: however many times this runs, the money is refunded once.
    const r = await requestRefund({ orderId, amountPaise: null, reason: "Payment captured after the order was cancelled", actor: "system", idempotencyKey: `auto-cancel:${orderId}` }, gw);
    if (!r.ok) log("automatic refund not started", { order: orderId, reason: r.message });
  } catch (err) {
    log("automatic refund failed", { order: orderId, reason: err instanceof Error ? err.message : "unknown" });
  }
}
