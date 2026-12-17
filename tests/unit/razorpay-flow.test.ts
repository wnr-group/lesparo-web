/**
 * The payment flow against a real PostgreSQL database (TEST_DATABASE_URL, a throwaway one) with every migration applied, and a fake Razorpay.
 * No network and no real money: the gateway is a controllable stub.
 */
import { execSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { GatewayPayment } from "@/lib/payments/core";
import { GatewayRejected, type GatewayRefund, type RazorpayGateway } from "@/lib/payments/razorpay";

vi.mock("server-only", () => ({}));

const KEY_SECRET = "test_key_secret_not_real";
const WEBHOOK_SECRET = "test_webhook_secret_not_real";
const dir = mkdtempSync(join(tmpdir(), "lesparo-pay-"));

type Svc = typeof import("@/lib/services/payments");
type Db = typeof import("@/lib/db");
let svc: Svc;
let prisma: Db["prisma"];

/** A controllable stand-in for Razorpay. */
class FakeGateway implements RazorpayGateway {
  created: { amount: number; currency: string; receipt: string }[] = [];
  payments = new Map<string, GatewayPayment>();
  failCreate = false;
  failFetch = false;
  async createOrder(input: { amount: number; currency: string; receipt: string }) {
    if (this.failCreate) throw new Error("timeout");
    this.created.push(input);
    return { id: `order_${this.created.length}_${randomUUID().slice(0, 6)}`, amount: input.amount, currency: input.currency };
  }
  async fetchPayment(id: string) {
    if (this.failFetch) throw new Error("timeout");
    const p = this.payments.get(id);
    if (!p) throw new Error("not found");
    return p;
  }
  failFetchOrder = false;
  async fetchOrderPayments(orderId: string) {
    if (this.failFetchOrder) throw new Error("timeout");
    return [...this.payments.values()].filter((p) => p.order_id === orderId);
  }
  refunds = new Map<string, GatewayRefund>();
  refundCalls = 0;
  /** ok: Razorpay accepts it. reject: a 4xx. timeout: no answer (outcome unknown). */
  refundMode: "ok" | "reject" | "timeout" | "timeout-but-created" = "ok";
  refundStatus = "pending";
  async createRefund(paymentId: string, input: { amount: number; receipt: string; notes: Record<string, string> }) {
    this.refundCalls++;
    if (this.refundMode === "reject") throw new GatewayRejected("The refund amount is greater than the amount captured.");
    if ([...this.refunds.values()].some((r) => r.payment_id === paymentId && r.receipt === input.receipt)) throw new GatewayRejected("Duplicate receipt.");
    const r: GatewayRefund = { id: `rfnd_${randomUUID().slice(0, 10)}`, payment_id: paymentId, amount: input.amount, status: this.refundStatus, receipt: input.receipt, notes: input.notes };
    if (this.refundMode === "timeout") throw new Error("timeout");
    this.refunds.set(r.id, r);
    if (this.refundMode === "timeout-but-created") throw new Error("timeout");
    return r;
  }
  failFetchRefunds = false;
  async fetchPaymentRefunds(paymentId: string) {
    if (this.failFetchRefunds) throw new Error("timeout");
    return [...this.refunds.values()].filter((r) => r.payment_id === paymentId);
  }
}

let gw: FakeGateway;
let ip = 0;
const client = () => `10.0.0.${++ip}`;

beforeAll(async () => {
  // The project runs on Postgres: point TEST_DATABASE_URL at a throwaway database (see tests/integration/admin-auth.test.ts).
  const url = process.env.TEST_DATABASE_URL ?? `file:${join(dir, "test.db").replace(/\\/g, "/")}`;
  process.env.DATABASE_URL = url;
  Object.assign(process.env, { NEXT_PUBLIC_SITE_URL: "http://localhost:3000", RATE_LIMIT_SALT: "test-salt-123456", RAZORPAY_KEY_ID: "rzp_test_dummy", RAZORPAY_KEY_SECRET: KEY_SECRET, RAZORPAY_WEBHOOK_SECRET: WEBHOOK_SECRET });
  execSync("npx prisma migrate deploy", { env: { ...process.env, DATABASE_URL: url }, stdio: "pipe" });
  prisma = (await import("@/lib/db")).prisma;
  svc = await import("@/lib/services/payments");
  if (process.env.TEST_DATABASE_URL) {
    // A reused database still holds the last run's webhook event ids and orders: start from none.
    await prisma.paymentEvent.deleteMany();
    await prisma.payment.deleteMany();
    await prisma.retailOrder.deleteMany();
    await prisma.rateLimit.deleteMany();
  }
}, 120_000);

afterAll(async () => {
  await prisma?.$disconnect();
  rmSync(dir, { recursive: true, force: true });
});

beforeEach(() => {
  gw = new FakeGateway();
});

async function makeOrder(over: { method?: string; unitPrice?: number; quantity?: number; paymentStatus?: string } = {}) {
  const token = `tok_${randomUUID().replace(/-/g, "")}`;
  const n = `ORD-T-${randomUUID().slice(0, 8)}`;
  const order = await prisma.retailOrder.create({
    data: {
      order_number: n,
      idempotency_key: randomUUID(),
      customer_name: "Test Buyer",
      email: "buyer@example.com",
      phone: "9000000000",
      address_line: "1 Test Street",
      city: "Erode",
      state: "Tamil Nadu",
      postcode: "638001",
      payment_method: over.method ?? "razorpay",
      payment_status: over.paymentStatus ?? "pending",
      access_token: token,
      subtotal: (over.unitPrice ?? 499) * (over.quantity ?? 2),
      items: { create: [{ product_name: "Test Shorts", size: "M", quantity: over.quantity ?? 2, unit_price: over.unitPrice ?? 499 }] },
    },
  });
  return { order, token, number: n };
}

/** Starts payment for an order and returns the Razorpay order id. */
async function start(number: string, token: string) {
  const s = await svc.createPaymentSession(number, token, client(), gw);
  if (!s.ok || s.alreadyPaid) throw new Error("expected a payment session");
  return s;
}

function capture(session: { razorpayOrderId: string; amount: number }, over: Partial<GatewayPayment> = {}) {
  const p: GatewayPayment = { id: `pay_${randomUUID().slice(0, 8)}`, order_id: session.razorpayOrderId, amount: session.amount, currency: "INR", status: "captured", ...over };
  gw.payments.set(p.id, p);
  return p;
}
const sign = (orderId: string, paymentId: string) => createHmac("sha256", KEY_SECRET).update(`${orderId}|${paymentId}`).digest("hex");
const verifyInput = (number: string, token: string, session: { razorpayOrderId: string }, p: GatewayPayment, signature?: string) => ({ orderNumber: number, token, razorpayOrderId: session.razorpayOrderId, razorpayPaymentId: p.id, razorpaySignature: signature ?? sign(session.razorpayOrderId, p.id) });
const row = (id: string) => prisma.retailOrder.findUniqueOrThrow({ where: { id } });

describe("creating the Razorpay order", () => {
  it("computes the amount on the server from stored prices, in paise", async () => {
    const { number, token } = await makeOrder({ unitPrice: 499.5, quantity: 3 });
    const s = await start(number, token);
    expect(s.amount).toBe(149850);
    expect(gw.created[0]).toMatchObject({ amount: 149850, currency: "INR", receipt: number });
    expect(s.keyId).toBe("rzp_test_dummy");
    expect(JSON.stringify(s)).not.toContain(KEY_SECRET);
  });

  it("reuses the same Razorpay order on repeat calls instead of creating duplicates", async () => {
    const { number, token } = await makeOrder();
    const a = await start(number, token);
    const b = await start(number, token);
    expect(b.razorpayOrderId).toBe(a.razorpayOrderId);
    expect(gw.created).toHaveLength(1);
  });

  it("refuses a wrong token, an unknown order and a cash-on-delivery order", async () => {
    const { number, token } = await makeOrder();
    expect(await svc.createPaymentSession(number, "x".repeat(24), client(), gw)).toMatchObject({ ok: false, status: 404 });
    expect(await svc.createPaymentSession("ORD-NOPE-1", token, client(), gw)).toMatchObject({ ok: false, status: 404 });
    const cod = await makeOrder({ method: "cod" });
    expect(await svc.createPaymentSession(cod.number, cod.token, client(), gw)).toMatchObject({ ok: false, status: 400 });
  });

  it("survives a Razorpay timeout: the order stays saved and a retry works", async () => {
    const { order, number, token } = await makeOrder();
    gw.failCreate = true;
    expect(await svc.createPaymentSession(number, token, client(), gw)).toMatchObject({ ok: false, status: 502 });
    expect((await row(order.id)).razorpay_order_id).toBeNull();
    gw.failCreate = false;
    expect((await svc.createPaymentSession(number, token, client(), gw)).ok).toBe(true);
  });

  it("does not start a second payment for an order that is already paid", async () => {
    const { number, token } = await makeOrder({ paymentStatus: "paid" });
    expect(await svc.createPaymentSession(number, token, client(), gw)).toEqual({ ok: true, alreadyPaid: true });
    expect(gw.created).toHaveLength(0);
  });

  it("rate limits payment creation", async () => {
    const { number, token } = await makeOrder();
    const same = "203.0.113.7";
    let last;
    for (let i = 0; i < 22; i++) last = await svc.createPaymentSession(number, token, same, gw);
    expect(last).toMatchObject({ ok: false, status: 429 });
  });
});

describe("verifying the checkout callback", () => {
  it("marks the order paid only after a valid signature and a captured payment of the right amount", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const p = capture(s);
    expect(await svc.verifyCheckoutPayment(verifyInput(number, token, s, p), client(), gw)).toEqual({ ok: true, paymentStatus: "paid" });
    const after = await row(order.id);
    expect(after).toMatchObject({ payment_status: "paid", payment_verified: true, razorpay_payment_id: p.id });
    expect(after.paid_at).not.toBeNull();
  });

  it("is idempotent: a duplicate callback neither errors nor creates a second payment record", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const p = capture(s);
    const input = verifyInput(number, token, s, p);
    await svc.verifyCheckoutPayment(input, client(), gw);
    expect(await svc.verifyCheckoutPayment(input, client(), gw)).toEqual({ ok: true, paymentStatus: "paid" });
    expect(await prisma.payment.count({ where: { order_id: order.id } })).toBe(1);
  });

  it("rejects an invalid signature and leaves the order unpaid", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const p = capture(s);
    const res = await svc.verifyCheckoutPayment(verifyInput(number, token, s, p, "0".repeat(64)), client(), gw);
    expect(res).toMatchObject({ ok: false, status: 400 });
    expect((await row(order.id)).payment_status).toBe("pending");
  });

  it("rejects a callback naming a different Razorpay order (order-ID substitution)", async () => {
    const a = await makeOrder();
    const b = await makeOrder();
    const sa = await start(a.number, a.token);
    const sb = await start(b.number, b.token);
    const pb = capture(sb);
    // A genuine signature for B's payment, submitted against A's order.
    const res = await svc.verifyCheckoutPayment({ orderNumber: a.number, token: a.token, razorpayOrderId: sb.razorpayOrderId, razorpayPaymentId: pb.id, razorpaySignature: sign(sb.razorpayOrderId, pb.id) }, client(), gw);
    expect(res).toMatchObject({ ok: false, status: 400 });
    expect((await row(a.order.id)).payment_status).toBe("pending");
    expect(sa.razorpayOrderId).not.toBe(sb.razorpayOrderId);
  });

  it("refuses to mark an order paid when the captured amount differs (tampered amount)", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const p = capture(s, { amount: 100 });
    const res = await svc.verifyCheckoutPayment(verifyInput(number, token, s, p), client(), gw);
    expect(res).toMatchObject({ ok: false, status: 400 });
    const after = await row(order.id);
    expect(after.payment_status).not.toBe("paid");
    expect(after.payment_status).toBe("verifying");
  });

  it("refuses a wrong buyer token", async () => {
    const { number, token } = await makeOrder();
    const s = await start(number, token);
    const p = capture(s);
    expect(await svc.verifyCheckoutPayment(verifyInput(number, "y".repeat(24), s, p), client(), gw)).toMatchObject({ ok: false });
  });

  it("keeps an authorized-but-not-captured payment as verifying, not paid", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const p = capture(s, { status: "authorized" });
    expect(await svc.verifyCheckoutPayment(verifyInput(number, token, s, p), client(), gw)).toEqual({ ok: true, paymentStatus: "verifying" });
    expect((await row(order.id)).payment_status).toBe("verifying");
  });

  it("falls back to verifying when Razorpay cannot be reached after a valid signature", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const p = capture(s);
    gw.failFetch = true;
    expect(await svc.verifyCheckoutPayment(verifyInput(number, token, s, p), client(), gw)).toEqual({ ok: true, paymentStatus: "verifying" });
    expect((await row(order.id)).payment_status).toBe("verifying");
  });

  it("lets a failed attempt be retried on the same order, then settles", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const failed = capture(s, { status: "failed" });
    await svc.verifyCheckoutPayment(verifyInput(number, token, s, failed), client(), gw);
    expect((await row(order.id)).payment_status).toBe("failed");
    const again = await start(number, token);
    expect(again.razorpayOrderId).toBe(s.razorpayOrderId);
    expect(gw.created).toHaveLength(1);
    expect((await row(order.id)).payment_status).toBe("pending");
    const ok = capture(again);
    expect(await svc.verifyCheckoutPayment(verifyInput(number, token, again, ok), client(), gw)).toEqual({ ok: true, paymentStatus: "paid" });
  });

  it("flags a second capture on an already-paid order as a duplicate instead of paying twice", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const first = capture(s);
    await svc.verifyCheckoutPayment(verifyInput(number, token, s, first), client(), gw);
    const second = capture(s);
    await svc.verifyCheckoutPayment(verifyInput(number, token, s, second), client(), gw);
    const after = await row(order.id);
    expect(after.razorpay_payment_id).toBe(first.id);
    expect((await prisma.payment.findUniqueOrThrow({ where: { razorpay_payment_id: second.id } })).duplicate).toBe(true);
  });
});

describe("webhooks", () => {
  const send = (event: string, payment: GatewayPayment, eventId = `evt_${randomUUID().slice(0, 8)}`, secret = WEBHOOK_SECRET) => {
    const body = JSON.stringify({ event, payload: { payment: { entity: { ...payment, method: "upi" } } } });
    return svc.processWebhook(body, createHmac("sha256", secret).update(body).digest("hex"), eventId);
  };

  it("rejects a bad signature without touching the order", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const p = capture(s);
    expect(await send("payment.captured", p, "evt_bad", "wrong-secret")).toMatchObject({ status: 400 });
    expect((await row(order.id)).payment_status).toBe("pending");
    void number;
    void token;
  });

  it("settles on payment.captured even when the browser never called back", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const p = capture(s);
    expect(await send("payment.captured", p)).toMatchObject({ status: 200 });
    expect(await row(order.id)).toMatchObject({ payment_status: "paid", payment_verified: true });
  });

  it("deduplicates a repeated delivery of the same event", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const p = capture(s);
    await send("payment.captured", p, "evt_same");
    expect(await send("payment.captured", p, "evt_same")).toEqual({ status: 200, body: "duplicate" });
    expect(await prisma.payment.count({ where: { order_id: order.id } })).toBe(1);
    expect(await prisma.paymentEvent.count({ where: { event_id: "evt_same" } })).toBe(1);
  });

  it("webhook before the frontend callback, then the callback: one paid order, one payment", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const p = capture(s);
    await send("payment.captured", p);
    expect(await svc.verifyCheckoutPayment(verifyInput(number, token, s, p), client(), gw)).toEqual({ ok: true, paymentStatus: "paid" });
    expect(await prisma.payment.count({ where: { order_id: order.id } })).toBe(1);
  });

  it("callback before the webhook, then the webhook: nothing changes", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const p = capture(s);
    await svc.verifyCheckoutPayment(verifyInput(number, token, s, p), client(), gw);
    await send("payment.captured", p);
    expect((await row(order.id)).payment_status).toBe("paid");
    expect(await prisma.payment.count({ where: { order_id: order.id } })).toBe(1);
  });

  it("handles out-of-order delivery: a late payment.failed never un-pays a paid order", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const p = capture(s);
    await send("payment.captured", p);
    await send("payment.failed", { ...p, status: "failed" });
    expect((await row(order.id)).payment_status).toBe("paid");
    expect((await prisma.payment.findUniqueOrThrow({ where: { razorpay_payment_id: p.id } })).status).toBe("captured");
  });

  it("payment.failed on an unpaid order records the failure; a later capture still pays it", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const bad = capture(s, { status: "failed" });
    await send("payment.failed", bad);
    expect((await row(order.id)).payment_status).toBe("failed");
    const good = capture(s);
    await send("payment.captured", good);
    expect((await row(order.id)).payment_status).toBe("paid");
  });

  it("does not mark a webhook capture with the wrong amount as paid", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const p = capture(s, { amount: 1 });
    await send("payment.captured", p);
    expect((await row(order.id)).payment_status).toBe("verifying");
    void number;
    void token;
  });

  it("acknowledges unknown orders and unhandled events without error", async () => {
    const stray: GatewayPayment = { id: "pay_stray", order_id: "order_unknown", amount: 100, currency: "INR", status: "captured" };
    expect(await send("payment.captured", stray)).toMatchObject({ status: 200 });
    expect(await send("refund.created", stray)).toMatchObject({ status: 200 });
  });
});

describe("what a buyer can see", () => {
  it("returns the order with its delivery address but no phone or email, and only for the right token", async () => {
    const { number, token } = await makeOrder();
    const view = await svc.getOrderStatusView(number, token);
    expect(view).toMatchObject({ orderNumber: number, paymentStatus: "pending", currency: "INR" });
    const text = JSON.stringify(view);
    expect(view?.delivery).toMatchObject({ address: "1 Test Street", city: "Erode", postcode: "638001" });
    for (const secret of ["9000000000", "buyer@example.com", token]) expect(text).not.toContain(secret);
    expect(await svc.getOrderStatusView(number, "z".repeat(24))).toBeNull();
  });
});

describe("staff reconcile", () => {
  it("settles an order from Razorpay's own records", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    capture(s);
    expect((await svc.reconcileOrder(order.id, gw)).ok).toBe(true);
    expect((await row(order.id)).payment_status).toBe("paid");
  });
});

// ---------------------------------------------------------------------------
// Cancellation racing a payment, inventory, safeToCancelOrder, refunds
// ---------------------------------------------------------------------------

describe("cancellation, payment and stock", () => {
  type Orders = typeof import("@/lib/services/orders");
  type Life = typeof import("@/lib/services/order-lifecycle");
  let orders: Orders;
  let life: Life;
  beforeAll(async () => {
    orders = await import("@/lib/services/orders");
    life = await import("@/lib/services/order-lifecycle");
  });

  const stockOf = async (productId: string) => (await prisma.productStock.findUniqueOrThrow({ where: { product_id_size: { product_id: productId, size: "M" } } })).quantity;
  async function stockedOrder(quantity = 2, initial = 10) {
    const p = await prisma.product.create({ data: { name: `P ${randomUUID().slice(0, 5)}`, slug: `p-${randomUUID()}`, is_published: true, retail_enabled: true, price: 500, sizes: ["M"], track_inventory: true, low_stock_threshold: 1 } });
    await prisma.productStock.create({ data: { product_id: p.id, size: "M", quantity: initial } });
    const r = await orders.placeOrder({ idempotencyKey: randomUUID(), customerName: "Test Buyer", email: "b@example.com", phone: "9000000000", addressLine: "1 Test Street", city: "Erode", state: "Tamil Nadu", postcode: "638001", notes: null, paymentMethod: "razorpay", items: [{ productId: p.id, size: "M", quantity }] } as never, client());
    if (!r.ok || !r.orderId || !r.accessToken) throw new Error("order failed");
    return { productId: p.id, orderId: r.orderId, number: r.orderNumber, token: r.accessToken, initial, quantity };
  }
  /** Makes the order overdue and runs the cancellation job on it, the way the job route does. */
  const cancelNow = async (orderId: string, safe?: (id: string) => Promise<boolean>) => {
    await prisma.retailOrder.update({ where: { id: orderId }, data: { payment_due_at: new Date(Date.now() - 60_000) } });
    return life.expireUnpaidOrders(new Date(), 50, safe);
  };
  const releasedCount = (orderId: string) => prisma.stockMovement.count({ where: { order_id: orderId, reason: "order_cancelled" } });

  it("a payment captured after cancellation is flagged refund_due, refunded in full, and never treated as a sale", async () => {
    const o = await stockedOrder();
    const s = await start(o.number, o.token);
    await cancelNow(o.orderId);
    expect(await stockOf(o.productId)).toBe(o.initial); // units went back once
    const p = capture(s);
    const res = await svc.verifyCheckoutPayment(verifyInput(o.number, o.token, s, p), client(), gw);
    expect(res).toMatchObject({ ok: true, paymentStatus: "refund_due" });
    const after = await row(o.orderId);
    expect(after).toMatchObject({ status: "cancelled", payment_status: "refund_due" });
    expect(after.payment_status).not.toBe("paid");
    // the server started the full refund itself
    expect(gw.refundCalls).toBe(1);
    const refunds = await prisma.refund.findMany({ where: { order_id: o.orderId } });
    expect(refunds).toHaveLength(1);
    expect(refunds[0]).toMatchObject({ amount: s.amount, requested_by: "system", status: "processing" });
    // stock was not released or allocated again
    expect(await stockOf(o.productId)).toBe(o.initial);
    expect(await releasedCount(o.orderId)).toBe(1);
    // an audit entry says what happened
    expect(await prisma.orderAudit.count({ where: { order_id: o.orderId, action: "payment_after_cancel" } })).toBe(1);
  });

  it("the same late capture arriving again by webhook changes nothing and refunds once", async () => {
    const o = await stockedOrder();
    const s = await start(o.number, o.token);
    await cancelNow(o.orderId);
    const p = capture(s);
    const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { ...p, method: "upi" } } } });
    const sig = createHmac("sha256", WEBHOOK_SECRET).update(body).digest("hex");
    await svc.processWebhook(body, sig, "evt_late_1", gw);
    await svc.processWebhook(body, sig, "evt_late_2", gw); // a different event id for the same payment
    await svc.verifyCheckoutPayment(verifyInput(o.number, o.token, s, p), client(), gw);
    expect((await row(o.orderId)).payment_status).toBe("refund_due");
    expect(await prisma.refund.count({ where: { order_id: o.orderId } })).toBe(1);
    expect(gw.refundCalls).toBe(1);
  });

  it("cancellation and capture at the same moment never leave a cancelled order that is plainly paid", async () => {
    const outcomes = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const o = await stockedOrder();
      const s = await start(o.number, o.token);
      const p = capture(s);
      await prisma.retailOrder.update({ where: { id: o.orderId }, data: { payment_due_at: new Date(Date.now() - 60_000) } });
      await Promise.all([life.expireUnpaidOrders(new Date(), 50), svc.verifyCheckoutPayment(verifyInput(o.number, o.token, s, p), client(), gw)]);
      const after = await row(o.orderId);
      const key = `${after.status}/${after.payment_status}`;
      outcomes.add(key);
      // Only two end states are allowed: a normal paid order, or a cancelled order whose money is being refunded.
      expect(["new/paid", "cancelled/refund_due"]).toContain(key);
      const released = await releasedCount(o.orderId);
      const stock = await stockOf(o.productId);
      if (key === "new/paid") {
        expect(released).toBe(0);
        expect(stock).toBe(o.initial - o.quantity);
      } else {
        expect(released).toBe(1);
        expect(stock).toBe(o.initial);
        expect(await prisma.refund.count({ where: { order_id: o.orderId } })).toBe(1);
      }
    }
    expect(outcomes.size).toBeGreaterThan(0);
  });

  it("concurrent verification of the same payment pays the order once with one payment row", async () => {
    const o = await stockedOrder();
    const s = await start(o.number, o.token);
    const p = capture(s);
    const results = await Promise.all([1, 2, 3, 4].map(() => svc.verifyCheckoutPayment(verifyInput(o.number, o.token, s, p), client(), gw)));
    for (const r of results) expect(r).toMatchObject({ ok: true, paymentStatus: "paid" });
    expect(await prisma.payment.count({ where: { order_id: o.orderId } })).toBe(1);
    expect((await row(o.orderId)).razorpay_payment_id).toBe(p.id);
  });

  it("two different payments verified together: one pays the order, the other is flagged duplicate", async () => {
    const o = await stockedOrder();
    const s = await start(o.number, o.token);
    const a = capture(s);
    const b = capture(s);
    await Promise.all([svc.verifyCheckoutPayment(verifyInput(o.number, o.token, s, a), client(), gw), svc.verifyCheckoutPayment(verifyInput(o.number, o.token, s, b), client(), gw)]);
    const after = await row(o.orderId);
    expect(after.payment_status).toBe("paid");
    expect([a.id, b.id]).toContain(after.razorpay_payment_id);
    const dupes = await prisma.payment.findMany({ where: { order_id: o.orderId, duplicate: true } });
    expect(dupes).toHaveLength(1);
  });

  describe("safeToCancelOrder (regression)", () => {
    it("settles an order that was paid at Razorpay when both callback and webhook were lost, instead of cancelling it", async () => {
      const o = await stockedOrder();
      const s = await start(o.number, o.token);
      capture(s); // paid at Razorpay, never reported to us
      const cancelled = await cancelNow(o.orderId, (id) => svc.safeToCancelOrder(id, gw));
      expect(cancelled).not.toContain(o.orderId);
      expect(await row(o.orderId)).toMatchObject({ status: "new", payment_status: "paid" });
      expect(await stockOf(o.productId)).toBe(o.initial - o.quantity);
    });
    it("leaves the order alone when Razorpay cannot be reached", async () => {
      const o = await stockedOrder();
      await start(o.number, o.token);
      gw.failFetchOrder = true;
      const cancelled = await cancelNow(o.orderId, (id) => svc.safeToCancelOrder(id, gw));
      expect(cancelled).not.toContain(o.orderId);
      expect((await row(o.orderId)).status).toBe("new");
    });
    it("cancels an order that really was not paid, and one that never reached Razorpay", async () => {
      const a = await stockedOrder();
      await start(a.number, a.token); // a Razorpay order exists, nothing was paid
      const b = await stockedOrder(); // payment never started
      const cancelledA = await cancelNow(a.orderId, (id) => svc.safeToCancelOrder(id, gw));
      const cancelledB = await cancelNow(b.orderId, (id) => svc.safeToCancelOrder(id, gw));
      expect(cancelledA).toContain(a.orderId);
      expect(cancelledB).toContain(b.orderId);
      expect(await stockOf(a.productId)).toBe(a.initial);
    });
  });
});

describe("refunds", () => {
  type Refunds = typeof import("@/lib/services/refunds");
  let refunds: Refunds;
  beforeAll(async () => {
    refunds = await import("@/lib/services/refunds");
  });

  async function paid(unitPrice = 500, quantity = 2) {
    const { order, number, token } = await makeOrder({ unitPrice, quantity });
    const s = await start(number, token);
    const p = capture(s);
    await svc.verifyCheckoutPayment(verifyInput(number, token, s, p), client(), gw);
    return { order, number, token, s, p, paise: s.amount };
  }
  const ask = (orderId: string, amountPaise: number | null, key = `k_${randomUUID()}`) => refunds.requestRefund({ orderId, amountPaise, reason: "test", actor: "admin@x", idempotencyKey: key }, gw);
  const refundWebhook = (event: string, r: { id: string; payment_id: string; amount: number; status: string; notes?: unknown }, eventId = `evt_${randomUUID().slice(0, 8)}`, secret = WEBHOOK_SECRET) => {
    const body = JSON.stringify({ event, payload: { refund: { entity: r }, payment: { entity: { id: r.payment_id } } } });
    return svc.processWebhook(body, createHmac("sha256", secret).update(body).digest("hex"), eventId, gw);
  };

  it("a full refund is requested through Razorpay but the order is not 'refunded' until Razorpay says processed", async () => {
    const o = await paid();
    const r = await ask(o.order.id, null);
    expect(r).toMatchObject({ ok: true, status: "processing" });
    expect(gw.refundCalls).toBe(1);
    expect((await row(o.order.id)).payment_status).toBe("paid"); // asked, not done
    const saved = await prisma.refund.findFirstOrThrow({ where: { order_id: o.order.id } });
    expect(saved).toMatchObject({ amount: o.paise, status: "processing", requested_by: "admin@x" });
    expect(saved.razorpay_refund_id).toMatch(/^rfnd_/);
    // Razorpay reports it processed
    expect(await refundWebhook("refund.processed", { id: saved.razorpay_refund_id!, payment_id: o.p.id, amount: o.paise, status: "processed" })).toMatchObject({ status: 200 });
    expect((await row(o.order.id)).payment_status).toBe("refunded");
    expect((await prisma.refund.findUniqueOrThrow({ where: { id: saved.id } })).status).toBe("processed");
    expect((await prisma.payment.findUniqueOrThrow({ where: { razorpay_payment_id: o.p.id } })).status).toBe("refunded");
  });

  it("a refund Razorpay completes immediately marks the order refunded", async () => {
    gw.refundStatus = "processed";
    const o = await paid();
    expect(await ask(o.order.id, null)).toMatchObject({ ok: true, status: "processed" });
    expect((await row(o.order.id)).payment_status).toBe("refunded");
  });

  it("supports partial refunds, validates the refundable amount, and only refunds the total once", async () => {
    gw.refundStatus = "processed";
    const o = await paid(500, 2); // 100000 paise
    expect(await ask(o.order.id, 30000)).toMatchObject({ ok: true });
    expect((await row(o.order.id)).payment_status).toBe("partially_refunded");
    expect(await ask(o.order.id, 80000)).toMatchObject({ ok: false }); // only 70000 left
    expect(await ask(o.order.id, 0)).toMatchObject({ ok: false });
    expect(await ask(o.order.id, -5)).toMatchObject({ ok: false });
    expect(await ask(o.order.id, 12.5)).toMatchObject({ ok: false });
    expect(await ask(o.order.id, 70000)).toMatchObject({ ok: true });
    expect((await row(o.order.id)).payment_status).toBe("refunded");
    expect(await ask(o.order.id, 100)).toMatchObject({ ok: false }); // nothing left
    expect(gw.refundCalls).toBe(2);
  });

  it("a repeated request with the same key returns the first and sends nothing to Razorpay again", async () => {
    const o = await paid();
    const key = `k_${randomUUID()}`;
    const a = await ask(o.order.id, 10000, key);
    const b = await ask(o.order.id, 10000, key);
    expect(a).toMatchObject({ ok: true, repeated: false });
    expect(b).toMatchObject({ ok: true, repeated: true });
    expect(gw.refundCalls).toBe(1);
    expect(await prisma.refund.count({ where: { order_id: o.order.id } })).toBe(1);
  });

  it("two simultaneous full refunds with different keys: exactly one goes through", async () => {
    const o = await paid();
    const results = await Promise.all([ask(o.order.id, null), ask(o.order.id, null), ask(o.order.id, null)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(gw.refundCalls).toBe(1);
    expect(await prisma.refund.count({ where: { order_id: o.order.id } })).toBe(1);
  });

  it("refuses orders that were not paid, cash orders, and unknown orders", async () => {
    const unpaid = await makeOrder();
    expect(await ask(unpaid.order.id, null)).toMatchObject({ ok: false });
    const cod = await makeOrder({ method: "cod", paymentStatus: "paid" });
    expect(await ask(cod.order.id, null)).toMatchObject({ ok: false });
    expect(await ask(randomUUID(), null)).toMatchObject({ ok: false });
    expect(gw.refundCalls).toBe(0);
  });

  it("a refund Razorpay rejects is recorded as failed and the money is refundable again", async () => {
    const o = await paid();
    gw.refundMode = "reject";
    const r = await ask(o.order.id, null);
    expect(r).toMatchObject({ ok: false });
    expect((await prisma.refund.findFirstOrThrow({ where: { order_id: o.order.id } })).status).toBe("failed");
    expect((await row(o.order.id)).payment_status).toBe("paid");
    gw.refundMode = "ok";
    expect(await ask(o.order.id, null)).toMatchObject({ ok: true });
  });

  it("no answer from Razorpay keeps the request pending and holds its amount, so it cannot be doubled", async () => {
    const o = await paid();
    gw.refundMode = "timeout-but-created"; // Razorpay created it but we never heard
    const r = await ask(o.order.id, null);
    expect(r).toMatchObject({ ok: true, status: "requested" });
    expect(await ask(o.order.id, null)).toMatchObject({ ok: false }); // amount is held
    expect((await row(o.order.id)).payment_status).toBe("paid");
    // Check with Razorpay finds the refund and links it
    gw.refundMode = "ok";
    await refunds.syncOrderRefunds(o.order.id, gw);
    const saved = await prisma.refund.findFirstOrThrow({ where: { order_id: o.order.id } });
    expect(saved.razorpay_refund_id).toMatch(/^rfnd_/);
    expect(saved.status).toBe("processing");
    expect(gw.refundCalls).toBe(1);
  });

  it("a request Razorpay has no record of is marked failed after ten minutes, freeing the amount", async () => {
    const o = await paid();
    gw.refundMode = "timeout"; // never created
    await ask(o.order.id, null);
    await refunds.syncOrderRefunds(o.order.id, gw); // too soon: still pending
    expect((await prisma.refund.findFirstOrThrow({ where: { order_id: o.order.id } })).status).toBe("requested");
    await refunds.syncOrderRefunds(o.order.id, gw, new Date(Date.now() + 11 * 60_000));
    expect((await prisma.refund.findFirstOrThrow({ where: { order_id: o.order.id } })).status).toBe("failed");
    gw.refundMode = "ok";
    expect(await ask(o.order.id, null)).toMatchObject({ ok: true });
  });

  it("refund webhooks: bad signature rejected, duplicates ignored, out-of-order never un-processes, failure recorded", async () => {
    const o = await paid();
    await ask(o.order.id, null);
    const saved = await prisma.refund.findFirstOrThrow({ where: { order_id: o.order.id } });
    const rid = saved.razorpay_refund_id!;
    const entity = { id: rid, payment_id: o.p.id, amount: o.paise };
    expect(await refundWebhook("refund.processed", { ...entity, status: "processed" }, "evt_x", "wrong-secret")).toMatchObject({ status: 400 });
    expect((await row(o.order.id)).payment_status).toBe("paid");
    expect(await refundWebhook("refund.processed", { ...entity, status: "processed" }, "evt_r1")).toMatchObject({ status: 200 });
    expect(await refundWebhook("refund.processed", { ...entity, status: "processed" }, "evt_r1")).toMatchObject({ body: "duplicate" });
    // a delayed "created" (pending) and a stray "failed" after processed
    await refundWebhook("refund.created", { ...entity, status: "pending" }, "evt_r2");
    await refundWebhook("refund.failed", { ...entity, status: "failed" }, "evt_r3");
    expect((await prisma.refund.findUniqueOrThrow({ where: { id: saved.id } })).status).toBe("processed");
    expect((await row(o.order.id)).payment_status).toBe("refunded");
    expect(await prisma.refund.count({ where: { order_id: o.order.id } })).toBe(1);
  });

  it("a refund that fails at Razorpay is recorded as failed and the order stays paid", async () => {
    const o = await paid();
    await ask(o.order.id, null);
    const saved = await prisma.refund.findFirstOrThrow({ where: { order_id: o.order.id } });
    await refundWebhook("refund.failed", { id: saved.razorpay_refund_id!, payment_id: o.p.id, amount: o.paise, status: "failed" });
    expect((await prisma.refund.findUniqueOrThrow({ where: { id: saved.id } })).status).toBe("failed");
    expect((await row(o.order.id)).payment_status).toBe("paid");
    expect(await ask(o.order.id, null)).toMatchObject({ ok: true }); // can be tried again
  });

  it("a refund made in the Razorpay Dashboard is picked up from its webhook", async () => {
    const o = await paid(500, 2);
    await refundWebhook("refund.processed", { id: "rfnd_dash0001", payment_id: o.p.id, amount: 20000, status: "processed" });
    const r = await prisma.refund.findFirstOrThrow({ where: { order_id: o.order.id } });
    expect(r).toMatchObject({ requested_by: "razorpay dashboard", amount: 20000, status: "processed" });
    expect((await row(o.order.id)).payment_status).toBe("partially_refunded");
  });

  it("a refund event for a payment we do not know is acknowledged and stores nothing", async () => {
    expect(await refundWebhook("refund.processed", { id: "rfnd_ghost01", payment_id: "pay_unknown", amount: 100, status: "processed" })).toMatchObject({ status: 200 });
    expect(await prisma.refund.count({ where: { razorpay_refund_id: "rfnd_ghost01" } })).toBe(0);
  });

  it("'Check with Razorpay' completes a refund whose webhook never arrived", async () => {
    const o = await paid();
    await ask(o.order.id, null);
    for (const r of gw.refunds.values()) r.status = "processed";
    expect((await svc.reconcileOrder(o.order.id, gw)).ok).toBe(true);
    expect((await row(o.order.id)).payment_status).toBe("refunded");
  });
});
