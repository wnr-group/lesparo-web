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
import type { GatewayRefund, RazorpayGateway } from "@/lib/payments/razorpay";

vi.mock("server-only", () => ({}));
const mail = vi.hoisted(() => ({ notifyOrderPlaced: vi.fn(), notifyPaymentSuccess: vi.fn(), notifyPaymentFailed: vi.fn() }));
vi.mock("@/lib/email/notifications", () => mail);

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
  /** A refund staff made in the Razorpay Dashboard. */
  dashboardRefund(paymentId: string, amount: number, status = "processed") {
    const r: GatewayRefund = { id: `rfnd_${randomUUID().slice(0, 10)}`, payment_id: paymentId, amount, status };
    this.refunds.set(r.id, r);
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

describe("payment emails", () => {
  it("sends the order and payment received emails once, only after the payment is captured", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const input = verifyInput(number, token, s, capture(s));
    vi.clearAllMocks();
    await svc.verifyCheckoutPayment(input, client(), gw);
    await svc.verifyCheckoutPayment(input, client(), gw);
    expect(mail.notifyPaymentSuccess.mock.calls).toEqual([[order.id]]);
    expect(mail.notifyOrderPlaced.mock.calls).toEqual([[order.id]]);
    expect(mail.notifyPaymentFailed).not.toHaveBeenCalled();
  });

  it("sends the payment failed email when an attempt fails", async () => {
    const { order, number, token } = await makeOrder();
    const s = await start(number, token);
    const p = capture(s, { status: "failed" });
    vi.clearAllMocks();
    await svc.syncPayments(order.id, gw);
    expect(mail.notifyPaymentFailed).toHaveBeenCalledWith(order.id, p.id);
    expect(mail.notifyPaymentSuccess).not.toHaveBeenCalled();
    expect(mail.notifyOrderPlaced).not.toHaveBeenCalled();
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

  it("keeps an authorized payment as verifying, not paid, until it is captured", async () => {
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
    return svc.processWebhook(body, createHmac("sha256", secret).update(body).digest("hex"), eventId, gw);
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
// Holds, payment, cancellation and recovery, without any scheduled job
// ---------------------------------------------------------------------------

describe("stock holds", () => {
  type Orders = typeof import("@/lib/services/orders");
  type Life = typeof import("@/lib/services/order-lifecycle");
  let orders: Orders;
  let life: Life;
  beforeAll(async () => {
    orders = await import("@/lib/services/orders");
    life = await import("@/lib/services/order-lifecycle");
  });

  async function product(initial = 10) {
    const p = await prisma.product.create({ data: { name: `P ${randomUUID().slice(0, 5)}`, slug: `p-${randomUUID()}`, is_published: true, retail_enabled: true, price: 500, sizes: ["M"], track_inventory: true, low_stock_threshold: 1 } });
    await prisma.productStock.create({ data: { product_id: p.id, size: "M", quantity: initial } });
    return p.id;
  }
  const buy = (productId: string, quantity = 1) =>
    orders.placeOrder({ idempotencyKey: randomUUID(), customerName: "Test Buyer", email: "b@example.com", phone: "9000000000", addressLine: "1 Test Street", city: "Erode", state: "Tamil Nadu", postcode: "638001", notes: null, paymentMethod: "razorpay", items: [{ productId, size: "M", quantity }] } as never, client());
  async function order(productId: string, quantity = 1) {
    const r = await buy(productId, quantity);
    if (!r.ok || !r.orderId || !r.accessToken) throw new Error("order failed");
    return { orderId: r.orderId, number: r.orderNumber, token: r.accessToken };
  }
  const onHand = async (productId: string) => (await prisma.productStock.findUniqueOrThrow({ where: { product_id_size: { product_id: productId, size: "M" } } })).quantity;
  const holds = (orderId: string) => prisma.stockReservation.findMany({ where: { order_id: orderId }, orderBy: { created_at: "asc" } });
  const sales = (orderId: string) => prisma.stockMovement.count({ where: { order_id: orderId, reason: "order" } });
  /** The 30 minutes and the grace after them have passed (and Razorpay was not asked recently). */
  async function lapse(orderId: string, ago = 5 * 60_000) {
    const past = new Date(Date.now() - ago);
    await prisma.retailOrder.update({ where: { id: orderId }, data: { payment_due_at: past, gateway_checked_at: null } });
    await prisma.stockReservation.updateMany({ where: { order_id: orderId, status: "active" }, data: { expires_at: past } });
  }
  const hook = (event: string, p: GatewayPayment) => {
    const body = JSON.stringify({ event, payload: { payment: { entity: p } } });
    return svc.processWebhook(body, createHmac("sha256", WEBHOOK_SECRET).update(body).digest("hex"), `evt_${randomUUID()}`, gw);
  };
  const audits = (orderId: string, action: string) => prisma.orderAudit.count({ where: { order_id: orderId, action } });

  it("an authorized payment keeps the order: it cannot be cancelled", async () => {
    const id = await product(1);
    const o = await order(id);
    const s = await start(o.number, o.token);
    capture(s, { status: "authorized" }); // no webhook or callback has reached the site yet
    expect(await life.cancelUnpaidOrder(o.orderId, "customer", gw)).toMatchObject({ ok: false });
    expect((await row(o.orderId)).payment_status).toBe("verifying");
  });

  it("an unpaid order from before holds, whose unit was already taken, can still be paid", async () => {
    const id = await product(1);
    const o = await order(id);
    // As the old code left it: the unit off the shelf, an "order" movement, no hold.
    await prisma.stockReservation.deleteMany({ where: { order_id: o.orderId } });
    await prisma.productStock.update({ where: { product_id_size: { product_id: id, size: "M" } }, data: { quantity: 0 } });
    await prisma.stockMovement.create({ data: { product_id: id, size: "M", delta: -1, quantity_after: 0, reason: "order", order_id: o.orderId } });
    const s = await start(o.number, o.token);
    await hook("payment.captured", capture(s));
    expect((await row(o.orderId)).payment_status).toBe("paid");
    expect(await onHand(id)).toBe(0);
    expect(await sales(o.orderId)).toBe(1);
  });

  it("placing an order holds the unit without taking it off the shelf, and only one of two buyers gets the last one", async () => {
    const id = await product(1);
    const [a, b] = await Promise.all([buy(id), buy(id)]);
    expect([a.ok, b.ok].filter(Boolean)).toHaveLength(1);
    expect(await onHand(id)).toBe(1);
    expect(await prisma.stockReservation.count({ where: { product_id: id, status: "active" } })).toBe(1);
  });

  it("a captured payment takes the units off stock, once", async () => {
    const id = await product(5);
    const o = await order(id, 2);
    const s = await start(o.number, o.token);
    const p = capture(s);
    const input = verifyInput(o.number, o.token, s, p);
    const results = await Promise.all([svc.verifyCheckoutPayment(input, client(), gw), hook("payment.captured", p), svc.verifyCheckoutPayment(input, client(), gw)]);
    expect(results[0]).toMatchObject({ ok: true });
    await hook("order.paid", p);
    expect((await row(o.orderId)).payment_status).toBe("paid");
    expect(await onHand(id)).toBe(3);
    expect(await sales(o.orderId)).toBe(1);
    expect((await holds(o.orderId)).map((h) => h.status)).toEqual(["sold"]);
  });

  it("the payment window is told to close when the hold ends, and is not opened with under a minute left", async () => {
    const id = await product(1);
    const o = await order(id);
    const s = await start(o.number, o.token);
    expect(s.timeoutSeconds).toBeGreaterThan(29 * 60);
    expect(s.timeoutSeconds).toBeLessThanOrEqual(30 * 60);
    await prisma.retailOrder.update({ where: { id: o.orderId }, data: { payment_due_at: new Date(Date.now() + 5 * 60_000) } });
    expect((await start(o.number, o.token)).timeoutSeconds).toBeLessThanOrEqual(5 * 60);
    await prisma.retailOrder.update({ where: { id: o.orderId }, data: { payment_due_at: new Date(Date.now() + 20_000) } });
    expect(await svc.createPaymentSession(o.number, o.token, client(), gw)).toMatchObject({ ok: false, status: 409 });
    expect((await holds(o.orderId)).map((h) => h.status)).toEqual(["active"]);
  });

  it("an opened window keeps its hold for a short grace after the time is up", async () => {
    const id = await product(1);
    const o = await order(id);
    await start(o.number, o.token);
    await lapse(o.orderId, 60_000);
    expect(await life.releaseDueHolds({ productIds: [id] }, gw)).toBe(0);
    expect(await svc.createPaymentSession(o.number, o.token, client(), gw)).toMatchObject({ ok: false, status: 409 });
    expect((await buy(id)).ok).toBe(false);
    await lapse(o.orderId);
    expect(await life.releaseDueHolds({ productIds: [id] }, gw)).toBe(1);
    expect((await buy(id)).ok).toBe(true);
  });

  it("a failed payment keeps the hold for the retry, so nobody else can buy the unit meanwhile", async () => {
    const id = await product(1);
    const o = await order(id);
    const s = await start(o.number, o.token);
    await hook("payment.failed", capture(s, { status: "failed" })); // the Razorpay window stays open for another try
    expect((await holds(o.orderId)).map((h) => h.status)).toEqual(["active"]);
    expect((await buy(id)).ok).toBe(false);
    await hook("payment.captured", capture(s));
    expect((await row(o.orderId)).payment_status).toBe("paid");
    expect(await onHand(id)).toBe(0);
    expect(await audits(o.orderId, "paid_without_stock")).toBe(0);
  });

  it("an earlier failure does not release the hold while a retry window is open", async () => {
    const id = await product(1);
    const o = await order(id);
    const s = await start(o.number, o.token);
    const failed = capture(s, { status: "failed" });
    await hook("payment.failed", failed);
    await start(o.number, o.token); // a new window
    await prisma.retailOrder.update({ where: { id: o.orderId }, data: { gateway_checked_at: null } });
    await life.recoverOrder(o.orderId, gw); // someone opens the order page
    await hook("payment.failed", failed); // and the old failure is delivered late
    expect((await holds(o.orderId)).map((h) => h.status)).toEqual(["active"]);
    expect((await buy(id)).ok).toBe(false);
  });

  it("after a failed payment the unit is freed once the time to pay has run out, or on cancelling", async () => {
    const id = await product(2);
    const late = await order(id);
    const gone = await order(id);
    for (const o of [late, gone]) await hook("payment.failed", capture(await start(o.number, o.token), { status: "failed" }));
    await lapse(late.orderId);
    expect(await life.releaseDueHolds({ productIds: [id] }, gw)).toBe(1);
    expect(await life.cancelUnpaidOrder(gone.orderId, "customer", gw)).toMatchObject({ ok: true });
    expect((await buy(id, 2)).ok).toBe(true);
  });

  it("money that arrives for a cancelled order is marked for refund, not sold", async () => {
    const id = await product(1);
    const o = await order(id);
    const s = await start(o.number, o.token);
    expect(await life.cancelUnpaidOrder(o.orderId, "customer", gw)).toMatchObject({ ok: true });
    await hook("payment.captured", capture(s));
    expect((await row(o.orderId)).payment_status).toBe("refund_due");
    expect(await onHand(id)).toBe(1);
  });

  it("a hold whose payment was never opened stops counting by itself", async () => {
    const id = await product(1);
    const o = await order(id);
    expect((await buy(id)).ok).toBe(false);
    await lapse(o.orderId);
    expect((await buy(id)).ok).toBe(true); // no job, no check: the sum simply ignores it
  });

  it("an opened but abandoned payment is freed on the next visit, after asking Razorpay", async () => {
    const id = await product(1);
    const o = await order(id);
    await start(o.number, o.token);
    await lapse(o.orderId);
    expect((await buy(id)).ok).toBe(false); // nobody has asked Razorpay yet
    expect(await life.releaseDueHolds({ productIds: [id] }, gw)).toBe(1);
    expect((await buy(id)).ok).toBe(true);
  });

  it("keeps the hold while Razorpay cannot be reached", async () => {
    const id = await product(1);
    const o = await order(id);
    await start(o.number, o.token);
    await lapse(o.orderId);
    gw.failFetchOrder = true;
    expect(await life.releaseDueHolds({ productIds: [id] }, gw)).toBe(0);
    expect(await life.cancelUnpaidOrder(o.orderId, "customer", gw)).toMatchObject({ ok: false });
    expect((await buy(id)).ok).toBe(false);
  });

  it("a UPI payment pending for hours keeps the unit: no release, no second payment, no cancel", async () => {
    const id = await product(1);
    const o = await order(id);
    const s = await start(o.number, o.token);
    capture(s, { status: "created" });
    await lapse(o.orderId);
    await prisma.retailOrder.update({ where: { id: o.orderId }, data: { payment_due_at: new Date(Date.now() - 10 * 3_600_000) } });
    expect(await life.releaseDueHolds({ productIds: [id] }, gw)).toBe(0);
    expect((await buy(id)).ok).toBe(false);
    expect(await svc.createPaymentSession(o.number, o.token, client(), gw)).toEqual({ ok: true, alreadyPaid: true });
    expect(await life.cancelUnpaidOrder(o.orderId, "admin", gw)).toMatchObject({ ok: false, message: expect.stringContaining("processed") });
    expect((await row(o.orderId)).payment_status).toBe("verifying");
  });

  it("a payment that arrives after the hold ran out is sold if the unit is still there", async () => {
    const id = await product(1);
    const o = await order(id);
    const s = await start(o.number, o.token);
    await lapse(o.orderId);
    await life.releaseDueHolds({ productIds: [id] }, gw);
    await hook("payment.captured", capture(s));
    expect((await row(o.orderId)).payment_status).toBe("paid");
    expect(await onHand(id)).toBe(0);
  });

  it("and is flagged for staff if the unit has gone to someone else, without making stock negative", async () => {
    const id = await product(1);
    const late = await order(id);
    const s = await start(late.number, late.token);
    await lapse(late.orderId);
    await life.releaseDueHolds({ productIds: [id] }, gw);
    const other = await order(id);
    const s2 = await start(other.number, other.token);
    await hook("payment.captured", capture(s2));
    await hook("payment.captured", capture(s));
    expect(await onHand(id)).toBe(0);
    expect(await audits(late.orderId, "paid_without_stock")).toBe(1);
    expect(await audits(other.orderId, "paid_without_stock")).toBe(0);
    // Nothing of the late order stays held, and its page does not claim that all is well.
    expect((await holds(late.orderId)).filter((h) => h.status === "active")).toEqual([]);
    expect(await svc.getOrderStatusView(late.number, late.token)).toMatchObject({ paymentStatus: "paid", soldOut: true });
    expect(await svc.getOrderStatusView(other.number, other.token)).toMatchObject({ soldOut: false });
  });

  it("a buyer who closed the browser is settled when the order is next looked at", async () => {
    const id = await product(3);
    const o = await order(id);
    const s = await start(o.number, o.token);
    capture(s); // no callback, no webhook
    await life.recoverOrder(o.orderId, gw);
    expect((await row(o.orderId)).payment_status).toBe("paid");
    expect(await onHand(id)).toBe(2);
  });

  it("a payment captured without the callback is recorded from the webhook", async () => {
    const id = await product(3);
    const o = await order(id);
    const s = await start(o.number, o.token);
    await hook("payment.captured", capture(s));
    expect((await row(o.orderId)).payment_status).toBe("paid");
    expect(await onHand(id)).toBe(2);
  });

  it("returning after expiry, the order cannot be paid and says so", async () => {
    const id = await product(1);
    const o = await order(id);
    await lapse(o.orderId);
    expect(await svc.createPaymentSession(o.number, o.token, client(), gw)).toMatchObject({ ok: false, status: 409 });
    expect((await svc.getOrderStatusView(o.number, o.token))?.expired).toBe(true);
    expect((await holds(o.orderId)).map((h) => h.status)).toEqual(["released"]);
  });

  it("webhooks repeated and out of order sell the units once", async () => {
    const id = await product(5);
    const o = await order(id);
    const s = await start(o.number, o.token);
    const p = capture(s);
    const early = { ...p, status: "authorized" };
    const failed = capture(s, { status: "failed" });
    await Promise.all([hook("payment.authorized", early), hook("payment.failed", failed), hook("payment.captured", p), hook("payment.captured", p)]);
    await hook("payment.failed", failed);
    await hook("payment.authorized", early);
    expect((await row(o.orderId)).payment_status).toBe("paid");
    expect(await onHand(id)).toBe(4);
    expect(await sales(o.orderId)).toBe(1);
  });

  it("cancelling while a payment is being settled never leaves a cancelled order that is plainly paid", async () => {
    for (let i = 0; i < 8; i++) {
      const id = await product(2);
      const o = await order(id);
      const s = await start(o.number, o.token);
      const p = capture(s);
      await Promise.all([life.cancelUnpaidOrder(o.orderId, "customer", gw), hook("payment.captured", p), buy(id)]);
      const after = await row(o.orderId);
      expect(["new/paid", "cancelled/refund_due"]).toContain(`${after.status}/${after.payment_status}`);
    }
  });

  it("a second captured payment is flagged and the order stays paid", async () => {
    const id = await product(5);
    const o = await order(id);
    const s = await start(o.number, o.token);
    await svc.verifyCheckoutPayment(verifyInput(o.number, o.token, s, capture(s)), client(), gw);
    const second = capture(s);
    await svc.verifyCheckoutPayment(verifyInput(o.number, o.token, s, second), client(), gw);
    expect((await prisma.payment.findMany({ where: { order_id: o.orderId, duplicate: true } }))).toHaveLength(1);
    expect(await prisma.refund.count({ where: { order_id: o.orderId } })).toBe(0);
    gw.dashboardRefund(second.id, s.amount);
    await svc.reconcileOrder(o.orderId, gw);
    expect((await row(o.orderId)).payment_status).toBe("paid");
    expect(await onHand(id)).toBe(4);
  });
});

describe("refunds made in the Razorpay Dashboard", () => {
  async function paid(unitPrice = 500, quantity = 2) {
    const { order, number, token } = await makeOrder({ unitPrice, quantity });
    const s = await start(number, token);
    const p = capture(s);
    await svc.verifyCheckoutPayment(verifyInput(number, token, s, p), client(), gw);
    return { order, number, token, s, p, paise: s.amount };
  }
  const refundWebhook = (event: string, r: { id: string; payment_id: string; amount: number; status: string }, eventId = `evt_${randomUUID().slice(0, 8)}`, secret = WEBHOOK_SECRET) => {
    const body = JSON.stringify({ event, payload: { refund: { entity: r }, payment: { entity: { id: r.payment_id } } } });
    return svc.processWebhook(body, createHmac("sha256", secret).update(body).digest("hex"), eventId, gw);
  };

  it("a part refund, then the rest, move the order to partially refunded and refunded", async () => {
    const o = await paid();
    await refundWebhook("refund.processed", { id: "rfnd_part0001", payment_id: o.p.id, amount: 30000, status: "processed" });
    expect((await row(o.order.id)).payment_status).toBe("partially_refunded");
    await refundWebhook("refund.processed", { id: "rfnd_part0002", payment_id: o.p.id, amount: o.paise - 30000, status: "processed" });
    expect((await row(o.order.id)).payment_status).toBe("refunded");
    expect(await prisma.refund.findFirstOrThrow({ where: { razorpay_refund_id: "rfnd_part0001" } })).toMatchObject({ requested_by: "razorpay dashboard", amount: 30000 });
    expect((await prisma.payment.findUniqueOrThrow({ where: { razorpay_payment_id: o.p.id } })).status).toBe("refunded");
  });

  it("bad signature rejected, duplicates ignored, out-of-order never un-processes", async () => {
    const o = await paid();
    const entity = { id: `rfnd_${randomUUID().slice(0, 8)}`, payment_id: o.p.id, amount: o.paise };
    expect(await refundWebhook("refund.processed", { ...entity, status: "processed" }, "evt_x", "wrong-secret")).toMatchObject({ status: 400 });
    expect((await row(o.order.id)).payment_status).toBe("paid");
    await refundWebhook("refund.processed", { ...entity, status: "processed" }, "evt_r1");
    expect(await refundWebhook("refund.processed", { ...entity, status: "processed" }, "evt_r1")).toMatchObject({ body: "duplicate" });
    await refundWebhook("refund.created", { ...entity, status: "pending" }, "evt_r2");
    await refundWebhook("refund.failed", { ...entity, status: "failed" }, "evt_r3");
    expect((await row(o.order.id)).payment_status).toBe("refunded");
    expect(await prisma.refund.count({ where: { order_id: o.order.id } })).toBe(1);
  });

  it("a refund that fails is recorded and the order stays paid", async () => {
    const o = await paid();
    await refundWebhook("refund.failed", { id: "rfnd_fail0001", payment_id: o.p.id, amount: o.paise, status: "failed" });
    expect((await prisma.refund.findFirstOrThrow({ where: { order_id: o.order.id } })).status).toBe("failed");
    expect((await row(o.order.id)).payment_status).toBe("paid");
  });

  it("an event for a payment we do not know is acknowledged and stores nothing", async () => {
    expect(await refundWebhook("refund.processed", { id: "rfnd_ghost01", payment_id: "pay_unknown", amount: 100, status: "processed" })).toMatchObject({ status: 200 });
    expect(await prisma.refund.count({ where: { razorpay_refund_id: "rfnd_ghost01" } })).toBe(0);
  });

  it("'Check with Razorpay' finds a refund whose webhook never arrived", async () => {
    const o = await paid();
    gw.dashboardRefund(o.p.id, o.paise);
    expect((await svc.reconcileOrder(o.order.id, gw)).ok).toBe(true);
    expect((await row(o.order.id)).payment_status).toBe("refunded");
  });
});
