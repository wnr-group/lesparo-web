"use server";

import { headers } from "next/headers";
import { updateTag } from "next/cache";
import { CATALOGUE_TAG } from "@/lib/catalogue/queries";
import { getCustomer } from "@/lib/auth/customer";
import { notifyOrderPlaced } from "@/lib/email/notifications";
import { fieldErrors } from "@/lib/services/enquiry-form";
import { releaseDueHolds } from "@/lib/services/order-lifecycle";
import { placeOrder } from "@/lib/services/orders";
import { orderSchema } from "@/lib/validation/order";
import { notifyWhatsapp } from "@/lib/whatsapp/notifications";

export type CheckoutState =
  | { status: "idle" }
  | { status: "error"; message: string; fields: Record<string, string> }
  | { status: "success"; orderNumber: string; subtotal: number; shipping: number; currency: string }
  /** Order saved: the browser moves on to its confirmation page, which also takes an online payment. */
  | { status: "placed"; orderNumber: string; accessToken: string; online: boolean };

export async function placeOrderAction(_prev: CheckoutState, fd: FormData): Promise<CheckoutState> {
  let items: unknown = [];
  try {
    items = JSON.parse(String(fd.get("items") ?? "[]"));
  } catch {
    return { status: "error", message: "Your cart could not be read. Please review it and try again.", fields: {} };
  }
  const parsed = orderSchema.safeParse({ ...Object.fromEntries(fd.entries()), items });
  if (!parsed.success) {
    const fields = fieldErrors(parsed.error);
    // A filled honeypot means a bot: respond as if accepted, store nothing.
    if (fields.website) return { status: "success", orderNumber: "—", subtotal: 0, shipping: 0, currency: "INR" };
    return { status: "error", message: fields.items ?? "Please check the highlighted fields.", fields };
  }
  // Only a signed-in customer can order; the form asks a guest to create an account before it gets here.
  const me = await getCustomer();
  if (!me) return { status: "error", message: "Please create an account or sign in to place your order.", fields: {} };
  const h = await headers();
  const clientId = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  let result;
  try {
    // Holds that ran out on the products in this cart are checked with Razorpay and freed before stock is looked at.
    if (await releaseDueHolds({ productIds: parsed.data.items.map((i) => i.productId) })) updateTag(CATALOGUE_TAG);
    result = await placeOrder(parsed.data, clientId, me.id);
  } catch (err) {
    console.error("[checkout]", err);
    return { status: "error", message: "We could not place your order just now. Please try again, or call us to order by phone.", fields: {} };
  }
  if (!result.ok) return { status: "error", message: result.message, fields: {} };
  // Confirmation email (deduplicated per order, so a double submit sends one).
  if (result.orderId && result.created) {
    // An online order is not announced until its payment is captured (lib/services/payments.ts): a buyer who closes the
    // payment window hears nothing.
    if (result.paymentMethod !== "razorpay") {
      notifyOrderPlaced(result.orderId);
      notifyWhatsapp("order_placed", result.orderId);
    }
    // Units were just taken or held: refresh the cached shop pages so "Only N left" tags are current.
    updateTag(CATALOGUE_TAG);
  }
  if (result.accessToken) return { status: "placed", orderNumber: result.orderNumber, accessToken: result.accessToken, online: result.paymentMethod === "razorpay" };
  return { status: "success", orderNumber: result.orderNumber, subtotal: result.subtotal, shipping: result.shipping, currency: result.currency };
}
