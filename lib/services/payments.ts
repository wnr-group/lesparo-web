import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/db";
import { decideSettlement, SETTLED_STATUSES, mergePaymentStatus, nextOrderPaymentStatus, orderAmountPaise, safeEqualText, verifyCheckoutSignature, verifyWebhookSignature, type GatewayPayment, type Settlement } from "@/lib/payments/core";
import { createGateway, razorpayConfig, type RazorpayGateway } from "@/lib/payments/razorpay";
import { recordRemoteRefund, syncOrderRefunds } from "@/lib/services/refunds";
import { notifyOrderPlaced, notifyPaymentFailed, notifyPaymentSuccess } from "@/lib/email/notifications";
import { notifyWhatsappPaid } from "@/lib/whatsapp/notifications";
import { HOLD_MS, holdStock, lockHolds, orderLines, paymentDeadline, releaseHolds, sellStock } from "@/lib/inventory/reservations";
import { OutOfStockError } from "@/lib/inventory/stock";
import { hitRateLimit, rateLimitKey } from "@/lib/services/enquiries";

/** Never include card, UPI or signature data in a log line: ids and short reasons only. */
const log = (msg: string, extra?: Record<string, string | number | boolean | null>) => console.warn(`[razorpay] ${msg}`, extra ?? "");

function gateway(): RazorpayGateway | null {
  const config = razorpayConfig();
  return config ? createGateway(config) : null;
}

/** Looks the order up by its number and checks the buyer's secret in constant time. Null for both "no such order" and "wrong token". */
async function findOrderForBuyer(orderNumber: string, token: string) {
  const order = await prisma.retailOrder.findUnique({ where: { order_number: orderNumber }, include: { items: true } });
  if (!order || !safeEqualText(order.access_token, token)) return null;
  return order;
}

type OrderRow = NonNullable<Awaited<ReturnType<typeof findOrderForBuyer>>>;

// ---------------------------------------------------------------------------
// 1. Create (or reuse) the Razorpay order for an existing internal order
// ---------------------------------------------------------------------------

export type PaymentSession =
  | { ok: true; alreadyPaid: true }
  | { ok: true; alreadyPaid: false; keyId: string; razorpayOrderId: string; amount: number; currency: string; name: string; description: string; prefill: { name: string; email: string; contact: string }; /** The payment window closes itself after this long, when the hold ends. */ timeoutSeconds: number }
  | { ok: false; status: number; message: string };

export async function createPaymentSession(orderNumber: string, token: string, clientId: string, gw: RazorpayGateway | null = gateway()): Promise<PaymentSession> {
  const config = razorpayConfig();
  if (!config || !gw) return { ok: false, status: 503, message: "Online payment is not available right now. Please call us to complete your order." };
  if (!(await hitRateLimit(rateLimitKey(`pay-create:${clientId}`), 20, 600))) return { ok: false, status: 429, message: "Too many attempts. Please wait a few minutes and try again." };

  const order = await findOrderForBuyer(orderNumber, token);
  if (!order) return { ok: false, status: 404, message: "We could not find that order." };
  if (order.payment_method !== "razorpay") return { ok: false, status: 400, message: "This order is not set up for online payment." };
  if (["paid", "partially_refunded", "refunded"].includes(order.payment_status)) return { ok: true, alreadyPaid: true };
  if (order.status === "cancelled") return { ok: false, status: 409, message: "This order was cancelled." };
  if (order.currency !== "INR") return { ok: false, status: 400, message: "Online payment supports INR orders only." };

  // One payment at a time: Razorpay is asked first. A payment that is paid, authorized or still pending means no new attempt.
  if (order.razorpay_order_id) {
    const earlier = await syncPayments(order.id, gw);
    if (!earlier.ok) return { ok: false, status: 503, message: "We could not check your earlier payment attempt. Please try again in a moment." };
    const fresh = await prisma.retailOrder.findUnique({ where: { id: order.id }, select: { payment_status: true } });
    if (earlier.live || SETTLED_STATUSES.includes(fresh?.payment_status ?? "")) return { ok: true, alreadyPaid: true };
  } else if (order.payment_status === "verifying") return { ok: true, alreadyPaid: true };

  const secondsLeft = () => Math.floor(((order.payment_due_at?.getTime() ?? Date.now() + HOLD_MS) - Date.now()) / 1000);
  if (secondsLeft() < MIN_WINDOW_SECONDS) {
    // Once a window has been opened, syncPayments above decides when the hold goes; with none, nothing can be on its way.
    if (!order.razorpay_order_id) await prisma.$transaction((tx) => releaseHolds(tx, order.id, "expired"));
    return { ok: false, status: 409, message: "This order has expired. Please place it again." };
  }
  // The units must still be held before anyone is asked to pay for them.
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM retail_orders WHERE id = ${order.id} FOR UPDATE`;
      await holdStock(tx, order.id, await orderLines(tx, order.id), { expiresAt: order.payment_due_at ?? paymentDeadline() });
    }, TX);
  } catch (err) {
    if (err instanceof OutOfStockError) return { ok: false, status: 409, message: `Sorry, ${err.productName}${err.size ? ` in size ${err.size}` : ""} has just sold out.` };
    throw err;
  }

  let razorpayOrderId = order.razorpay_order_id;
  let amount = order.razorpay_amount;

  if (!razorpayOrderId || amount === null) {
    // The amount is rebuilt from the stored line prices, which were read from the database when the order was placed.
    const computed = orderAmountPaise(order.items, order.shipping);
    let created;
    try {
      created = await gw.createOrder({ amount: computed, currency: "INR", receipt: order.order_number, notes: { order_number: order.order_number } });
    } catch (err) {
      // The Razorpay SDK rejects with a plain object ({ statusCode, error: { code, description } }), not an Error, so read both shapes.
      const e = err as { statusCode?: number; error?: { code?: string; description?: string } };
      log("order creation failed", { order: order.order_number, status: e?.statusCode ?? null, code: e?.error?.code ?? null, reason: e?.error?.description ?? (err instanceof Error ? err.message : "unknown") });
      return { ok: false, status: 502, message: "The payment service did not respond. Your order is saved; please try again in a moment." };
    }
    // Two tabs can race here: only the first write wins, the loser reuses the winner's Razorpay order.
    const won = await prisma.retailOrder.updateMany({ where: { id: order.id, razorpay_order_id: null }, data: { razorpay_order_id: created.id, razorpay_amount: computed } });
    if (won.count === 1) {
      razorpayOrderId = created.id;
      amount = computed;
    } else {
      const fresh = await prisma.retailOrder.findUnique({ where: { id: order.id }, select: { razorpay_order_id: true, razorpay_amount: true } });
      razorpayOrderId = fresh?.razorpay_order_id ?? null;
      amount = fresh?.razorpay_amount ?? null;
    }
    if (!razorpayOrderId || amount === null) return { ok: false, status: 500, message: "We could not start the payment. Please try again." };
  }

  // The payment window is about to open: from now the hold counts until Razorpay says nothing is coming.
  await prisma.$transaction((tx) => lockHolds(tx, order.id));
  if (order.payment_status === "failed") await prisma.retailOrder.updateMany({ where: { id: order.id, payment_status: "failed" }, data: { payment_status: "pending" } });

  return {
    ok: true,
    alreadyPaid: false,
    keyId: config.keyId,
    razorpayOrderId,
    amount,
    currency: order.currency,
    name: "LESPARO",
    description: `Order ${order.order_number}`,
    prefill: { name: order.customer_name, email: order.email, contact: order.phone },
    timeoutSeconds: Math.max(1, secondsLeft()),
  };
}

// ---------------------------------------------------------------------------
// Shared settlement: used by checkout verification, webhooks and admin reconcile
// ---------------------------------------------------------------------------

type OrderForApply = Pick<OrderRow, "id" | "payment_status" | "razorpay_order_id" | "razorpay_amount" | "currency" | "razorpay_payment_id">;

/** Payment states in which an order is still waiting for money. */
const AWAITING = ["pending", "verifying", "failed"];

const TX = { timeout: 20_000, maxWait: 10_000 };
/** The payment window is told to close when the hold ends. A paused browser timer can run late, so the units are kept a little longer. */
const RELEASE_GRACE_MS = 2 * 60 * 1000;
/** Too little time left to be worth opening a payment window. */
const MIN_WINDOW_SECONDS = 60;
/** A payment in one of these states may still take, or has taken, the buyer's money. */
const LIVE = ["created", "authorized", "captured"];

/** Records the payment attempt and moves the order forward according to decideSettlement. Safe to call any number of times. */
async function applyPayment(order: OrderForApply, payment: GatewayPayment, extra: { method?: string | null; errorCode?: string | null; errorDescription?: string | null } = {}): Promise<Settlement> {
  // Set inside the transaction, acted on only after it commits. The emails are deduplicated per order / payment, so repeats are harmless.
  let notice = null as "paid" | "failed" | null;
  const settled = await prisma.$transaction(async (tx) => {
    // Deliveries for one order queue here ("authorized" and "captured" arrive almost together), so none can overwrite another.
    await tx.$queryRaw`SELECT id FROM retail_orders WHERE id = ${order.id} FOR UPDATE`;
    // Re-read inside the transaction so two concurrent deliveries decide against the same, latest state.
    const current = await tx.retailOrder.findUnique({ where: { id: order.id }, select: { status: true, payment_status: true, razorpay_order_id: true, razorpay_amount: true, currency: true, razorpay_payment_id: true } });
    if (!current) return { action: "ignore" } as Settlement;
    const settlement = decideSettlement(current, payment);
    if (settlement.action === "reject" && settlement.reason === "order_mismatch") {
      // Not ours: store nothing against this order.
      log("payment does not belong to order", { order: order.id, payment: payment.id });
      return settlement;
    }

    const existing = await tx.payment.findUnique({ where: { razorpay_payment_id: payment.id }, select: { status: true, duplicate: true } });
    const status = mergePaymentStatus(existing?.status, payment.status);
    await tx.payment.upsert({
      where: { razorpay_payment_id: payment.id },
      create: { order_id: order.id, razorpay_order_id: payment.order_id ?? "", razorpay_payment_id: payment.id, amount: payment.amount, currency: payment.currency, status, method: extra.method ?? null, error_code: extra.errorCode ?? null, error_description: extra.errorDescription ?? (settlement.action === "reject" ? settlement.reason : null), duplicate: settlement.action === "duplicate_capture" },
      update: { status, method: extra.method ?? undefined, error_code: extra.errorCode ?? undefined, error_description: extra.errorDescription ?? undefined, duplicate: existing?.duplicate || settlement.action === "duplicate_capture" },
    });

    const next = nextOrderPaymentStatus(current.payment_status, settlement);
    /** Money arrived for a cancelled order (its stock is already back on sale): flag it for staff to refund, never treat it as a sale. */
    const flagRefundDue = async () => {
      const moved = await tx.retailOrder.updateMany({ where: { id: order.id, payment_status: { in: AWAITING } }, data: { payment_status: "refund_due", payment_verified: true, razorpay_payment_id: payment.id, paid_at: new Date() } });
      if (moved.count !== 1) return;
      await tx.orderAudit.create({ data: { order_id: order.id, actor: "system", action: "payment_after_cancel", from_value: "cancelled", to_value: `captured ${payment.id}: refund due` } });
    };
    if (settlement.action === "mark_paid") {
      // Conditional on the order not being cancelled and still awaiting payment, so a cancellation that commits first wins at the row
      // and a payment that commits first stops the cancellation (which has the same kind of condition).
      const moved = await tx.retailOrder.updateMany({ where: { id: order.id, status: { not: "cancelled" }, payment_status: { in: AWAITING } }, data: { payment_status: "paid", payment_verified: true, razorpay_payment_id: payment.id, paid_at: new Date() } });
      if (moved.count === 1) {
        notice = "paid";
        // The sale: units leave the shelf, once. "short" means the money arrived after the last units went to someone else;
        // staff are told so they can refund it, and no stock is made negative.
        // Nothing will be sold from this order's holds, so they are freed; the emails and the order page read the audit entry.
        if ((await sellStock(tx, order.id)) === "short") {
          await releaseHolds(tx, order.id, "paid_without_stock");
          await tx.orderAudit.create({ data: { order_id: order.id, actor: "system", action: "paid_without_stock", from_value: null, to_value: `captured ${payment.id}: items are out of stock` } });
        }
      } else {
        const now = await tx.retailOrder.findUnique({ where: { id: order.id }, select: { status: true, payment_status: true, razorpay_payment_id: true } });
        if (now?.status === "cancelled" && AWAITING.includes(now.payment_status)) await flagRefundDue();
        // Another payment settled the order first (two captures at the same moment): this one is a duplicate and needs a refund.
        else if (now && SETTLED_STATUSES.includes(now.payment_status) && now.razorpay_payment_id !== payment.id) {
          await tx.payment.update({ where: { razorpay_payment_id: payment.id }, data: { duplicate: true } });
          log("duplicate capture: refund needed", { order: order.id, payment: payment.id });
        }
      }
    } else if (settlement.action === "captured_after_cancel") {
      await flagRefundDue();
    } else if (next !== current.payment_status) {
      // Conditional as well: an admin edit does not come through this function.
      await tx.retailOrder.updateMany({ where: { id: order.id, payment_status: current.payment_status }, data: { payment_status: next } });
    }
    if (next === "failed" && current.payment_status !== "failed" && settlement.action !== "reject") notice = "failed";
    // Money is set aside: the hold counts until it is captured or returned.
    if (settlement.action === "verifying") await lockHolds(tx, order.id);
    if (settlement.action === "reject") log("payment rejected", { order: order.id, payment: payment.id, reason: settlement.reason });
    if (settlement.action === "duplicate_capture") log("duplicate capture: refund needed", { order: order.id, payment: payment.id });
    return settlement;
  }, { timeout: 20_000, maxWait: 10_000 });
  if (notice === "paid") {
    notifyOrderPlaced(order.id);
    notifyPaymentSuccess(order.id);
    notifyWhatsappPaid(order.id);
  } else if (notice === "failed") notifyPaymentFailed(order.id, payment.id);
  return settled;
}

const ORDER_FOR_APPLY = { id: true, payment_status: true, razorpay_order_id: true, razorpay_amount: true, currency: true, razorpay_payment_id: true } as const;

/**
 * Brings one order in line with what Razorpay holds: records its payments, and releases the hold once the time to pay has
 * run out with no live payment. A failed attempt alone releases nothing: the buyer can try again in the window that is still
 * open, or in a new one, and an earlier failure says nothing about that attempt. Missed webhooks are recovered through this.
 */
export async function syncPayments(orderId: string, gw: RazorpayGateway | null = gateway()): Promise<{ ok: false } | { ok: true; count: number; live: boolean }> {
  const order = await prisma.retailOrder.findUnique({ where: { id: orderId }, select: ORDER_FOR_APPLY });
  if (!order) return { ok: true, count: 0, live: false };
  let payments: GatewayPayment[] = [];
  if (order.razorpay_order_id) {
    if (!gw) return { ok: false };
    try {
      payments = await gw.fetchOrderPayments(order.razorpay_order_id);
    } catch {
      return { ok: false };
    }
  }
  // Captured payments first, so a paid order is settled before any other attempt is looked at.
  for (const p of [...payments].sort((a, b) => Number(b.status === "captured") - Number(a.status === "captured"))) {
    await applyPayment(order, p);
  }
  const live = payments.some((p) => LIVE.includes(p.status));
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM retail_orders WHERE id = ${orderId} FOR UPDATE`;
    const o = await tx.retailOrder.findUnique({ where: { id: orderId }, select: { status: true, payment_status: true, payment_due_at: true } });
    if (!o) return;
    const unpaid = o.status !== "cancelled" && AWAITING.includes(o.payment_status);
    let status = o.payment_status;
    if (unpaid && live) {
      await lockHolds(tx, orderId);
      // Pending or authorized: the order page says the payment is being confirmed, and offers no second attempt.
      status = "verifying";
    } else if (unpaid) {
      const expired = !!o.payment_due_at && o.payment_due_at.getTime() + RELEASE_GRACE_MS <= Date.now();
      if (expired) await releaseHolds(tx, orderId, "expired");
      if (status === "verifying") status = payments.some((p) => p.status === "failed") ? "failed" : "pending";
    }
    await tx.retailOrder.update({ where: { id: orderId }, data: { gateway_checked_at: new Date(), payment_status: status } });
  }, TX);
  return { ok: true, count: payments.length, live };
}

// ---------------------------------------------------------------------------
// 2. Verify the Checkout callback
// ---------------------------------------------------------------------------

export type VerifyInput = { orderNumber: string; token: string; razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string };
export type VerifyResult = { ok: true; paymentStatus: string } | { ok: false; status: number; message: string };

export async function verifyCheckoutPayment(input: VerifyInput, clientId: string, gw: RazorpayGateway | null = gateway()): Promise<VerifyResult> {
  const config = razorpayConfig();
  if (!config || !gw) return { ok: false, status: 503, message: "Online payment is not available right now." };
  if (!(await hitRateLimit(rateLimitKey(`pay-verify:${clientId}`), 30, 600))) return { ok: false, status: 429, message: "Too many attempts. Please wait a few minutes." };

  const order = await findOrderForBuyer(input.orderNumber, input.token);
  // The Razorpay order id comes from our record, never from the browser: a callback for some other order is rejected.
  if (!order || !order.razorpay_order_id || order.razorpay_order_id !== input.razorpayOrderId) return { ok: false, status: 400, message: "This payment does not match the order." };

  // Repeat callback for a payment we already settled: report the stored result.
  if (order.payment_status === "paid" && order.razorpay_payment_id === input.razorpayPaymentId) {
    notifyWhatsappPaid(order.id);
    return { ok: true, paymentStatus: "paid" };
  }

  if (!verifyCheckoutSignature(input.razorpayOrderId, input.razorpayPaymentId, input.razorpaySignature, config.keySecret)) {
    log("invalid checkout signature", { order: order.order_number });
    return { ok: false, status: 400, message: "We could not verify this payment. If money was deducted, it will be reconciled automatically or refunded." };
  }

  // The signature proves the callback is genuine; the payment's real state and amount still come from Razorpay.
  let payment: GatewayPayment;
  try {
    payment = await gw.fetchPayment(input.razorpayPaymentId);
  } catch (err) {
    log("payment lookup failed after valid signature", { order: order.order_number, reason: err instanceof Error ? err.message : "unknown" });
    await prisma.retailOrder.updateMany({ where: { id: order.id, payment_status: { in: ["pending", "failed"] } }, data: { payment_status: "verifying" } });
    return { ok: true, paymentStatus: "verifying" };
  }

  if ((await applyPayment(order, payment)).action === "reject") return { ok: false, status: 400, message: "This payment does not match the order." };
  const fresh = await prisma.retailOrder.findUnique({ where: { id: order.id }, select: { payment_status: true } });
  if (fresh?.payment_status === "paid") notifyWhatsappPaid(order.id);
  return { ok: true, paymentStatus: fresh?.payment_status ?? "verifying" };
}

// ---------------------------------------------------------------------------
// 3. Webhooks
// ---------------------------------------------------------------------------

export type WebhookResult = { status: number; body: string };

type WebhookPayload = {
  event?: string;
  payload?: { payment?: { entity?: Record<string, unknown> }; refund?: { entity?: Record<string, unknown> }; order?: { entity?: Record<string, unknown> } };
};

const str = (v: unknown) => (typeof v === "string" ? v : null);

export async function processWebhook(rawBody: string, signature: string, eventIdHeader: string | null, gw: RazorpayGateway | null = gateway()): Promise<WebhookResult> {
  const config = razorpayConfig();
  if (!config?.webhookSecret) return { status: 503, body: "webhook not configured" };
  // The signature is checked against the exact bytes received, before any parsing.
  if (!verifyWebhookSignature(rawBody, signature, config.webhookSecret)) return { status: 400, body: "invalid signature" };

  let data: WebhookPayload;
  try {
    data = JSON.parse(rawBody) as WebhookPayload;
  } catch {
    return { status: 400, body: "invalid payload" };
  }
  const type = data.event ?? "unknown";
  const entity = data.payload?.payment?.entity;
  const eventId = eventIdHeader || `body:${createHash("sha256").update(rawBody).digest("hex")}`;
  const razorpayPaymentId = str(entity?.id);
  const razorpayOrderId = str(entity?.order_id) ?? str(data.payload?.order?.entity?.id);

  const seen = await prisma.paymentEvent.findUnique({ where: { event_id: eventId }, select: { processed_at: true } });
  if (seen?.processed_at) return { status: 200, body: "duplicate" };
  if (!seen) {
    try {
      await prisma.paymentEvent.create({ data: { event_id: eventId, event_type: type, razorpay_order_id: razorpayOrderId, razorpay_payment_id: razorpayPaymentId } });
    } catch {
      // A parallel delivery of the same event inserted it first; carry on, applyPayment is idempotent.
    }
  }

  let outcome = "ignored";
  const refundEntity = data.payload?.refund?.entity;
  if (type.startsWith("refund.") && refundEntity) {
    // refund.created / processed / failed: the refund's own status says what happened, so the event name only decides whether to look.
    const id = str(refundEntity.id);
    const paymentId = str(refundEntity.payment_id) ?? razorpayPaymentId;
    if (id && paymentId && type !== "refund.speed_changed") {
      const notes = refundEntity.notes && typeof refundEntity.notes === "object" ? (refundEntity.notes as Record<string, unknown>) : null;
      outcome = `refund:${await recordRemoteRefund({ id, payment_id: paymentId, amount: Number(refundEntity.amount), status: str(refundEntity.status) ?? "", receipt: str(refundEntity.receipt), notes }, "razorpay")}`;
    }
    await prisma.paymentEvent.updateMany({ where: { event_id: eventId }, data: { processed_at: new Date(), outcome } });
    return { status: 200, body: "ok" };
  }
  const handled = ["payment.captured", "payment.failed", "payment.authorized", "order.paid"];
  if (handled.includes(type) && entity && razorpayPaymentId && razorpayOrderId) {
    const order = await prisma.retailOrder.findUnique({ where: { razorpay_order_id: razorpayOrderId }, select: { id: true, payment_status: true, razorpay_order_id: true, razorpay_amount: true, currency: true, razorpay_payment_id: true } });
    if (!order) {
      outcome = "unknown_order";
    } else {
      const payment: GatewayPayment = { id: razorpayPaymentId, order_id: razorpayOrderId, amount: Number(entity.amount), currency: str(entity.currency) ?? "", status: str(entity.status) ?? "" };
      const settlement = await applyPayment(order, payment, { method: str(entity.method), errorCode: str(entity.error_code), errorDescription: str(entity.error_description) });
      outcome = settlement.action === "reject" ? `rejected:${settlement.reason}` : settlement.action;
      // A failed check answers 500 and stays unprocessed, so Razorpay sends the event again.
      if (settlement.action === "failed" && !(await syncPayments(order.id, gw)).ok) return { status: 500, body: "could not check the order" };
    }
  }

  await prisma.paymentEvent.updateMany({ where: { event_id: eventId }, data: { processed_at: new Date(), outcome } });
  return { status: 200, body: "ok" };
}

// ---------------------------------------------------------------------------
// 4. What the buyer may see about an order: what was bought and where it goes (no phone or email)
// ---------------------------------------------------------------------------

export type OrderStatusView = {
  orderNumber: string;
  paymentMethod: string;
  paymentStatus: string;
  status: string;
  currency: string;
  subtotal: number;
  shipping: number;
  items: { name: string; size: string | null; quantity: number; unitPrice: number }[];
  delivery: { name: string; address: string; city: string; state: string; postcode: string };
  gstNumber: string | null;
  /** The time to pay ran out before any payment arrived. */
  expired: boolean;
  /** Paid, but an item sold out before the payment arrived: staff will contact the buyer. */
  soldOut: boolean;
};

export async function getOrderStatusView(orderNumber: string, token: string): Promise<OrderStatusView | null> {
  const order = await findOrderForBuyer(orderNumber, token);
  if (!order) return null;
  return {
    orderNumber: order.order_number,
    paymentMethod: order.payment_method,
    paymentStatus: order.payment_status,
    status: order.status,
    currency: order.currency,
    subtotal: order.subtotal,
    shipping: order.shipping,
    items: order.items.map((i) => ({ name: i.product_name, size: i.size, quantity: i.quantity, unitPrice: i.unit_price })),
    delivery: { name: order.customer_name, address: order.address_line, city: order.city, state: order.state, postcode: order.postcode },
    gstNumber: order.gst_number,
    soldOut: order.payment_status === "paid" && !!(await prisma.orderAudit.findFirst({ where: { order_id: order.id, action: "paid_without_stock" }, select: { id: true } })),
    expired: order.status === "new" && ["pending", "failed"].includes(order.payment_status) && !!order.payment_due_at && order.payment_due_at <= new Date(),
  };
}

// ---------------------------------------------------------------------------
// 5. Staff reconcile: ask Razorpay what really happened on this order
// ---------------------------------------------------------------------------

export async function reconcileOrder(orderId: string, gw: RazorpayGateway | null = gateway()): Promise<{ ok: boolean; message: string }> {
  if (!gw) return { ok: false, message: "Razorpay is not configured." };
  const order = await prisma.retailOrder.findUnique({ where: { id: orderId }, select: { razorpay_order_id: true } });
  if (!order?.razorpay_order_id) return { ok: false, message: "This order has no Razorpay payment to reconcile." };
  const result = await syncPayments(orderId, gw);
  if (!result.ok) return { ok: false, message: "Razorpay did not respond. Try again shortly." };
  // Refunds made in the Razorpay Dashboard whose webhook never arrived.
  await syncOrderRefunds(orderId, gw);
  const after = await prisma.retailOrder.findUnique({ where: { id: orderId }, select: { payment_status: true } });
  return { ok: true, message: `Checked ${result.count} payment${result.count === 1 ? "" : "s"} with Razorpay. Payment status: ${after?.payment_status}.` };
}
