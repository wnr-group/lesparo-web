import "server-only";
import { randomBytes } from "node:crypto";
import { coloursFor, itemName } from "@/lib/catalogue/product-colours";
import { offeredSizes, unitPrice } from "@/lib/catalogue/size-price";
import { prisma } from "@/lib/db";
import { holdStock, paymentDeadline, sellStock } from "@/lib/inventory/reservations";
import { OutOfStockError } from "@/lib/inventory/stock";
import { razorpayEnabled } from "@/lib/payments/razorpay";
import { quoteShipping, ShippingError } from "@/lib/shipping";
import { hitRateLimit, rateLimitKey } from "@/lib/services/enquiries";
import type { OrderInput } from "@/lib/validation/order";

export type PlaceOrderResult = { ok: true; orderId?: string; /** False when a repeated submit returned the existing order. */ created?: boolean; orderNumber: string; subtotal: number; shipping: number; currency: string; paymentMethod: string; accessToken: string | null } | { ok: false; message: string };

/**
 * Creates a retail order. Prices, names and availability are read from the database here; nothing the
 * browser sends about money is trusted. Idempotent on idempotencyKey so a double submit places one order.
 */
export async function placeOrder(input: OrderInput, clientId: string, customerId: string | null = null): Promise<PlaceOrderResult> {
  const existing = await prisma.retailOrder.findUnique({ where: { idempotency_key: input.idempotencyKey }, select: { order_number: true, subtotal: true, shipping: true, currency: true, payment_method: true, access_token: true, status: true, payment_status: true, payment_due_at: true } });
  const lapsed = existing && (existing.status === "cancelled" || (["pending", "failed"].includes(existing.payment_status) && !!existing.payment_due_at && existing.payment_due_at <= new Date()));
  if (lapsed) return { ok: false, message: "That order has expired or was cancelled. Please press Place order again." };
  if (existing) return { ok: true, orderNumber: existing.order_number, subtotal: existing.subtotal, shipping: existing.shipping, currency: existing.currency, paymentMethod: existing.payment_method, accessToken: existing.access_token };

  // "We will send a payment link" is offered only while online payment is off. Accepted otherwise, it would be an order
  // nobody has paid for and that never expires.
  if (input.paymentMethod === "online_pending" && razorpayEnabled()) return { ok: false, message: "Please pay online to place your order. Reload the page and try again." };
  if (input.paymentMethod === "razorpay" && !razorpayEnabled()) return { ok: false, message: "Online payment is not available right now. Please try again later, or call us to order." };

  if (!(await hitRateLimit(rateLimitKey(`order:${clientId}`), 10, 3600))) return { ok: false, message: "Too many orders from this connection. Please try again later." };

  const ids = [...new Set(input.items.map((i) => i.productId))];
  const products = await prisma.product.findMany({
    where: { id: { in: ids }, is_published: true, archived_at: null, retail_enabled: true, price: { not: null } },
    select: { id: true, name: true, price: true, price_large: true, currency: true, sizes: true, slug: true, specs: true },
  });
  const byId = new Map(products.map((p) => [p.id, p]));

  const lines: { product_id: string; product_name: string; size: string | null; quantity: number; unit_price: number }[] = [];
  for (const item of input.items) {
    const p = byId.get(item.productId);
    if (!p || p.price === null) return { ok: false, message: "A product in your cart is no longer available for direct purchase. Please review your cart." };
    const sizes = offeredSizes(Array.isArray(p.sizes) ? (p.sizes as string[]) : [], p.price_large);
    const size = item.size || null;
    if (sizes.length && (!size || !sizes.includes(size))) return { ok: false, message: `Please choose a valid size for ${p.name}.` };
    const colour = item.colour || null;
    const colours = coloursFor(p.slug, (Array.isArray(p.specs) ? p.specs : []) as { label: string; value: string }[]);
    if (colour && !colours.some((c) => c.name === colour)) return { ok: false, message: `That colour of ${p.name} is no longer available. Please add it to your cart again.` };
    // The colour is kept with the product name, so it shows wherever the order is listed (order pages, admin, emails).
    lines.push({ product_id: p.id, product_name: itemName(p.name, colour), size, quantity: item.quantity, unit_price: unitPrice(p.price, p.price_large, size) });
  }
  const subtotal = lines.reduce((n, l) => n + l.unit_price * l.quantity, 0);
  let quote;
  try {
    quote = quoteShipping(lines.reduce((n, l) => n + l.quantity, 0), input.postcode);
  } catch (err) {
    if (err instanceof ShippingError) return { ok: false, message: err.message };
    throw err;
  }
  const shipping = quote.total;
  const currency = products[0]?.currency ?? "INR";
  if (input.paymentMethod === "razorpay" && currency !== "INR") return { ok: false, message: "Online payment supports INR orders only." };
  // The buyer's private key to this order's status and payment page.
  const accessToken = randomBytes(24).toString("base64url");

  let order: { id: string; order_number: string };
  try {
    order = await prisma.$transaction(async (tx) => {
    const counter = await tx.counter.upsert({ where: { name: "order_number" }, create: { name: "order_number", value: 1 }, update: { value: { increment: 1 } } });
    const year = new Intl.DateTimeFormat("en-IN", { year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date());
    return tx.retailOrder.create({
      data: {
        customer_id: customerId,
        order_number: `ORD-${year}-${String(counter.value).padStart(5, "0")}`,
        idempotency_key: input.idempotencyKey,
        customer_name: input.customerName,
        email: input.email,
        phone: input.phone,
        address_line: input.addressLine,
        city: input.city,
        state: input.state,
        postcode: input.postcode,
        notes: input.notes,
        gst_number: input.gstNumber,
        whatsapp_opt_in: input.whatsappOptIn === "on",
        payment_method: input.paymentMethod,
        payment_due_at: input.paymentMethod === "razorpay" ? paymentDeadline() : null,
        access_token: accessToken,
        currency,
        subtotal,
        shipping,
        shipping_tax: quote.tax,
        shipping_weight_g: quote.weightGrams,
        shipping_zone: quote.zone,
        shipping_slab: quote.slab,
        items: { create: lines },
      },
      select: { id: true, order_number: true },
    }).then(async (o) => {
      // Online payment: the units are only held until it is captured. Without it, the order takes them now.
      await holdStock(tx, o.id, lines, { expiresAt: paymentDeadline() });
      if (input.paymentMethod !== "razorpay" && (await sellStock(tx, o.id)) === "short") throw new Error("stock changed while placing the order");
      return o;
    });
  });
  } catch (err) {
    if (err instanceof OutOfStockError) return { ok: false, message: err.available > 0 ? `Sorry, only ${err.available} of ${err.productName}${err.size ? ` in size ${err.size}` : ""} left. Please lower the quantity in your cart.` : `Sorry, ${err.productName}${err.size ? ` in size ${err.size}` : ""} is out of stock. Please remove it from your cart.` };
    throw err;
  }
  return { ok: true, orderId: order.id, created: true, orderNumber: order.order_number, subtotal, shipping, currency, paymentMethod: input.paymentMethod, accessToken };
}
