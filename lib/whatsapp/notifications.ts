import "server-only";
import { prisma } from "@/lib/db";
import { deferEmail as defer } from "@/lib/email/send";
import { serverEnv } from "@/lib/env";
import { isTransient, safeErrorMessage } from "@/lib/integrations/errors";
import { sendTemplate, whatsappNumber, type WhatsappConfig } from "@/lib/integrations/whatsapp/client";

/**
 * WhatsApp order updates, sent only to buyers who ticked the box at checkout. Each message is keyed by what it announces and
 * the order, so a repeated webhook or a re-saved admin form cannot send it twice. Off until the three WHATSAPP_ variables are set.
 */
export const WHATSAPP_KINDS = ["order_placed", "payment_received", "order_dispatched"] as const;
export type WhatsappKind = (typeof WHATSAPP_KINDS)[number];

/** The names exactly as approved in the provider's dashboard ("recieved" is spelled that way there). */
export const WHATSAPP_TEMPLATES: Record<WhatsappKind, string> = {
  order_placed: "web_site_order_recieved",
  payment_received: "payment_receipt",
  order_dispatched: "website_order_dispatch",
};

const MAX_ATTEMPTS = 5;

function config(): WhatsappConfig | null {
  const env = serverEnv();
  const { WHATSAPP_API_URL: url, WHATSAPP_ACCESS_TOKEN: token, WHATSAPP_PHONE_NUMBER_ID: phoneNumberId } = env;
  return url && token && phoneNumberId ? { url, token, phoneNumberId } : null;
}

async function loadOrder(orderId: string) {
  return prisma.retailOrder.findUnique({
    where: { id: orderId },
    include: { audits: { where: { action: "order_status", to_value: "shipped" }, orderBy: { created_at: "desc" }, take: 1 } },
  });
}
type Order = NonNullable<Awaited<ReturnType<typeof loadOrder>>>;

/** The template's variables in order, or null when the message is not (or no longer) due. */
export function templateParams(kind: WhatsappKind, o: Order): string[] | null {
  if (o.status === "cancelled") return null;
  // An online order counts as received once it is paid for, not while the payment window is still open.
  if (kind === "order_placed") return o.payment_method === "razorpay" && o.payment_status !== "paid" ? null : [o.customer_name, o.order_number];
  if (kind === "payment_received") {
    // The template already says "Rs.", so only the figure goes in.
    return o.payment_status === "paid" ? [o.customer_name, new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(o.subtotal + o.shipping)] : null;
  }
  // The dispatch template has a line each for courier and tracking number, and WhatsApp refuses an empty variable.
  if (o.status !== "shipped" || !o.tracking_carrier || !o.tracking_number) return null;
  const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(o.audits[0]?.created_at ?? new Date());
  return [o.customer_name, o.order_number, o.tracking_carrier, o.tracking_number, date];
}

/** Takes the right to send one message: a new row, or a failed one with attempts left. */
async function claim(key: string, template: string, orderId: string) {
  const created = await prisma.whatsappLog.createMany({ data: [{ idempotency_key: key, template, order_id: orderId }], skipDuplicates: true });
  if (created.count) return true;
  const retaken = await prisma.whatsappLog.updateMany({ where: { idempotency_key: key, status: "failed", attempts: { lt: MAX_ATTEMPTS } }, data: { status: "sending", attempts: { increment: 1 } } });
  return retaken.count > 0;
}

export async function sendWhatsapp(kind: WhatsappKind, orderId: string) {
  const cfg = config();
  if (!cfg) return;
  const o = await loadOrder(orderId);
  if (!o?.whatsapp_opt_in) return;
  const params = templateParams(kind, o);
  const to = whatsappNumber(o.phone);
  if (!params || !to) return;
  const key = `${kind}:${o.id}`;
  if (!(await claim(key, WHATSAPP_TEMPLATES[kind], o.id))) return;
  try {
    const { providerId } = await sendTemplate(cfg, to, WHATSAPP_TEMPLATES[kind], params);
    await prisma.whatsappLog.update({ where: { idempotency_key: key }, data: { status: "sent", provider_id: providerId, last_error: null, sent_at: new Date() } });
  } catch (err) {
    const error = safeErrorMessage(err);
    // After a timeout the provider may already have the message, so it is not sent again.
    const retry = isTransient(err) && !/TimeoutError|AbortError/.test(error);
    await prisma.whatsappLog.update({ where: { idempotency_key: key }, data: { status: "failed", last_error: error, ...(!retry && { attempts: MAX_ATTEMPTS }) } });
    console.error("[whatsapp] send failed:", error);
  }
}

/** Run after the response. Errors are logged, never thrown: WhatsApp must not break checkout, payments or the admin. */
export const notifyWhatsapp = (kind: WhatsappKind, orderId: string) => defer(() => sendWhatsapp(kind, orderId));

/** The two messages a paid online order gets. Safe to call more than once: the send log stops repeats. */
export const notifyWhatsappPaid = (orderId: string) =>
  defer(async () => {
    await sendWhatsapp("order_placed", orderId);
    await sendWhatsapp("payment_received", orderId);
  });

/** Re-sends failed messages from the scheduled job run, waiting longer after each attempt. */
export async function retryFailedWhatsapp(limit = 25) {
  if (!config()) return 0;
  const rows = await prisma.whatsappLog.findMany({
    where: { status: "failed", attempts: { lt: MAX_ATTEMPTS } },
    orderBy: { updated_at: "asc" },
    take: limit,
    select: { idempotency_key: true, attempts: true, updated_at: true },
  });
  let retried = 0;
  for (const r of rows) {
    if (Date.now() - r.updated_at.getTime() < 2 ** r.attempts * 60_000) continue;
    const [kind, orderId] = r.idempotency_key.split(":");
    if (!(WHATSAPP_KINDS as readonly string[]).includes(kind)) continue;
    await sendWhatsapp(kind as WhatsappKind, orderId);
    retried++;
  }
  return retried;
}
