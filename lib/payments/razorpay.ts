import "server-only";
import Razorpay from "razorpay";
import type { GatewayPayment } from "./core";

export type RazorpayConfig = { keyId: string; keySecret: string; webhookSecret: string | null };

/** Null when the Key ID and Key Secret are not both set, which keeps online payment switched off. */
export function razorpayConfig(): RazorpayConfig | null {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret, webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || null };
}

export const razorpayEnabled = () => razorpayConfig() !== null;

export type GatewayOrder = { id: string; amount: number; currency: string };

/** A refund as Razorpay reports it: pending, processed or failed. `receipt` and `notes` carry our own refund id back. */
export type GatewayRefund = { id: string; payment_id: string; amount: number; status: string; receipt?: string | null; notes?: Record<string, unknown> | null };

/** Razorpay answered and refused (a 4xx): the refund definitely was not created. Anything else (timeout, 5xx) is an unknown outcome. */
export class GatewayRejected extends Error {}

/** The slice of Razorpay the app uses. Tests pass a fake; production uses the official SDK. */
export interface RazorpayGateway {
  createOrder(input: { amount: number; currency: string; receipt: string; notes: Record<string, string> }): Promise<GatewayOrder>;
  fetchPayment(paymentId: string): Promise<GatewayPayment>;
  fetchOrderPayments(orderId: string): Promise<GatewayPayment[]>;
  /** Refund (all or part of) a captured payment. The receipt is our refund id: Razorpay refuses a second refund with the same receipt on a payment. */
  createRefund(paymentId: string, input: { amount: number; receipt: string; notes: Record<string, string> }): Promise<GatewayRefund>;
  fetchPaymentRefunds(paymentId: string): Promise<GatewayRefund[]>;
}

const TIMEOUT_MS = 15_000;

function withTimeout<T>(work: Promise<T>, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Razorpay ${what} timed out`)), TIMEOUT_MS);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

type RawPayment = { id: string; order_id?: string | null; amount: number | string; currency: string; status: string };
const toGatewayPayment = (p: RawPayment): GatewayPayment => ({ id: p.id, order_id: p.order_id ?? null, amount: Number(p.amount), currency: p.currency, status: p.status });

type RawRefund = { id: string; payment_id: string; amount: number | string; status: string; receipt?: string | null; notes?: unknown };
const toGatewayRefund = (r: RawRefund): GatewayRefund => ({ id: r.id, payment_id: r.payment_id, amount: Number(r.amount), status: r.status, receipt: r.receipt ?? null, notes: r.notes && typeof r.notes === "object" && !Array.isArray(r.notes) ? (r.notes as Record<string, unknown>) : null });

export function createGateway(config: RazorpayConfig): RazorpayGateway {
  const client = new Razorpay({ key_id: config.keyId, key_secret: config.keySecret });
  return {
    async createOrder(input) {
      const o = await withTimeout(client.orders.create({ amount: input.amount, currency: input.currency, receipt: input.receipt, notes: input.notes }), "order creation");
      return { id: o.id, amount: Number(o.amount), currency: o.currency };
    },
    async fetchPayment(paymentId) {
      return toGatewayPayment((await withTimeout(client.payments.fetch(paymentId), "payment lookup")) as RawPayment);
    },
    async fetchOrderPayments(orderId) {
      const res = await withTimeout(client.orders.fetchPayments(orderId), "order payments lookup");
      return (res.items as RawPayment[]).map(toGatewayPayment);
    },
    async createRefund(paymentId, input) {
      try {
        // A normal-speed refund of exactly this amount; the receipt makes a repeat of the same request fail at Razorpay instead of refunding twice.
        const r = await withTimeout(client.payments.refund(paymentId, { amount: input.amount, speed: "normal", receipt: input.receipt, notes: input.notes }), "refund");
        return toGatewayRefund(r as unknown as RawRefund);
      } catch (err) {
        const e = err as { statusCode?: number; error?: { description?: string } };
        if (typeof e?.statusCode === "number" && e.statusCode >= 400 && e.statusCode < 500) throw new GatewayRejected(e.error?.description ?? "Razorpay refused the refund.");
        throw err;
      }
    },
    async fetchPaymentRefunds(paymentId) {
      const res = await withTimeout(client.payments.fetchMultipleRefund(paymentId, { count: 100 }), "refund lookup");
      return (res.items as unknown as RawRefund[]).map(toGatewayRefund);
    },
  };
}

/** The live gateway, or null while online payment is switched off. */
export function defaultGateway(): RazorpayGateway | null {
  const config = razorpayConfig();
  return config ? createGateway(config) : null;
}
