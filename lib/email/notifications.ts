import "server-only";
import { prisma } from "@/lib/db";
import { PAYMENT_METHODS } from "@/lib/validation/order";
import { deferEmail, sendEmail, siteUrl } from "./send";
import { templates } from "./templates";

/**
 * The only order emails a customer gets: order received, payment received and payment failed (none about shipping). Each is keyed
 * by what it announces (order id, payment id), so a webhook that arrives twice or a retried job never sends the same message twice. A failed send is
 * recorded in the email log and is not sent again on its own.
 */
async function loadOrder(orderId: string) {
  return prisma.retailOrder.findUnique({ where: { id: orderId }, include: { items: true } });
}
type Order = NonNullable<Awaited<ReturnType<typeof loadOrder>>>;

const statusUrl = (o: Order) => (o.access_token ? `${siteUrl()}/checkout/status?o=${encodeURIComponent(o.order_number)}&t=${encodeURIComponent(o.access_token)}` : null);
const accountUrl = (o: Order) => (o.customer_id ? `${siteUrl()}/account/orders/${encodeURIComponent(o.order_number)}` : statusUrl(o));

const paidSoldOut = async (orderId: string) => !!(await prisma.orderAudit.findFirst({ where: { order_id: orderId, action: "paid_without_stock" }, select: { id: true } }));

export async function sendOrderPlaced(orderId: string) {
  const o = await loadOrder(orderId);
  if (!o) return;
  // An online order is confirmed only by its payment, and not at all if an item sold out before the money arrived.
  if (o.payment_method === "razorpay" && (o.payment_status !== "paid" || (await paidSoldOut(o.id)))) return;
  const rendered = templates.orderPlaced({
    name: o.customer_name,
    orderNumber: o.order_number,
    currency: o.currency,
    subtotal: o.subtotal,
    shipping: o.shipping,
    paymentMethod: PAYMENT_METHODS[o.payment_method as keyof typeof PAYMENT_METHODS] ?? o.payment_method,
    items: o.items.map((i) => ({ name: i.product_name, size: i.size, quantity: i.quantity, unitPrice: i.unit_price })),
    shipTo: `${o.address_line}, ${o.city}, ${o.state} ${o.postcode}`,
    gstNumber: o.gst_number,
    siteUrl: siteUrl(),
    statusUrl: accountUrl(o),
  });
  await sendEmail({ to: o.email, rendered, template: "order_placed", key: `order_placed:${o.id}`, entityId: o.id });
}

export async function sendPaymentSuccess(orderId: string) {
  const o = await loadOrder(orderId);
  if (!o) return;
  const data = { name: o.customer_name, orderNumber: o.order_number, currency: o.currency, amount: o.subtotal + o.shipping, siteUrl: siteUrl(), statusUrl: accountUrl(o) };
  // Paid after the last units went: the buyer must not be told that all is well.
  const rendered = (await paidSoldOut(o.id)) ? templates.paidSoldOut(data) : templates.paymentSuccess(data);
  await sendEmail({ to: o.email, rendered, template: "payment_success", key: `payment_success:${o.id}`, entityId: o.id });
}

export async function sendPaymentFailed(orderId: string, paymentId: string) {
  const o = await loadOrder(orderId);
  // A later successful payment makes a failure notice misleading.
  if (!o || ["paid", "refund_due", "partially_refunded", "refunded"].includes(o.payment_status)) return;
  const rendered = templates.paymentFailed({ name: o.customer_name, orderNumber: o.order_number, siteUrl: siteUrl(), statusUrl: statusUrl(o) });
  await sendEmail({ to: o.email, rendered, template: "payment_failed", key: `payment_failed:${o.id}:${paymentId}`, entityId: o.id });
}

// Fire-and-forget wrappers used from checkout, payments and admin actions.
export const notifyOrderPlaced = (orderId: string) => deferEmail(() => sendOrderPlaced(orderId));
export const notifyPaymentSuccess = (orderId: string) => deferEmail(() => sendPaymentSuccess(orderId));
export const notifyPaymentFailed = (orderId: string, paymentId: string) => deferEmail(() => sendPaymentFailed(orderId, paymentId));
