import Link from "next/link";
import { notFound } from "next/navigation";
import { AUDIENCE, AudienceTag } from "@/components/admin/audience";
import { VariantLine } from "@/components/site/variant-line";
import { splitItemName } from "@/lib/catalogue/product-colours";
import { ActionForm } from "@/components/admin/forms";
import { formatDate, PageHeader, Panel } from "@/components/admin/ui";
import { requestDb } from "@/lib/db";
import { ORDER_STATUSES, ORDER_STATUS_LABELS, PAYMENT_METHODS, PAYMENT_STATUSES } from "@/lib/validation/order";
import { reconcileOrderAction, refundOrderAction, updateOrder } from "../actions";
import { refundableAmount } from "@/lib/payments/core";
import { requireStaffPage } from "@/lib/auth/staff";

const REFUND_LABEL: Record<string, string> = { requested: "Refund requested", processing: "Refund processing", processed: "Refund completed", failed: "Refund failed" };

const money = (n: number, c: string) => new Intl.NumberFormat("en-IN", { style: "currency", currency: c, maximumFractionDigits: 0 }).format(n);

export default async function OrderPage(props: PageProps<"/admin/orders/[id]">) {
  await requireStaffPage();
  const { id } = await props.params;
  const db = await requestDb();
  const order = await db.retailOrder.findUnique({ where: { id }, include: { items: true, refunds: { orderBy: { created_at: "asc" } }, payments: { orderBy: { created_at: "asc" } }, audits: { orderBy: { created_at: "desc" }, take: 20 } } });
  if (!order) notFound();
  const online = order.payment_method === "razorpay";
  // One key per page load: a double click or a resubmit of this form cannot refund twice.
  const refundKey = crypto.randomUUID();
  const whatsapp = order.whatsapp_opt_in ? await db.whatsappLog.findMany({ where: { order_id: order.id }, orderBy: { created_at: "asc" } }) : [];
  const method = PAYMENT_METHODS[order.payment_method as keyof typeof PAYMENT_METHODS] ?? order.payment_method;

  return (
    <>
      <PageHeader title={order.order_number} description={`Placed ${formatDate(order.created_at, true)}`} back={{ href: "/admin/orders", label: "Retail orders" }} tag={<AudienceTag type="retail">Retail order</AudienceTag>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">
          <Panel title="Items">
            <ul className="divide-y divide-line text-sm">
              {order.items.map((i) => (
                <li key={i.id} className="flex justify-between gap-4 py-3">
                  <span>
                    {splitItemName(i.product_name).name}
                      <VariantLine colour={splitItemName(i.product_name).colour} size={i.size} />
                      <span className="block text-xs text-muted">
                      {money(i.unit_price, order.currency)} × {i.quantity}
                    </span>
                  </span>
                  <span className="tabular-nums">{money(i.unit_price * i.quantity, order.currency)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex justify-between border-t border-line pt-3 text-sm">
              <span>Subtotal</span>
              <span className="tabular-nums">{money(order.subtotal, order.currency)}</span>
            </p>
            <p className="mt-1 flex justify-between text-sm">
              <span>Delivery (India Post){order.shipping_zone ? ` · ${order.shipping_zone}, ${order.shipping_weight_g} g, ${order.shipping_slab}` : ""}</span>
              <span className="tabular-nums">{money(order.shipping, order.currency)}</span>
            </p>
            <p className="mt-1 flex justify-between font-bold">
              <span>Total</span>
              <span className="tabular-nums">{money(order.subtotal + order.shipping, order.currency)}</span>
            </p>
            <p className="mt-2 text-xs text-muted">Prices are those in force when the order was placed.</p>
          </Panel>
          <Panel
            title="Retail customer and delivery"
            className={AUDIENCE.retail.edge}
            actions={
              <Link href={`/admin/customers/${order.customer_id ?? order.id}?type=retail`} className="text-xs font-medium text-indigo hover:underline">
                View customer
              </Link>
            }
          >
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted">Name</dt>
                <dd>{order.customer_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Contact</dt>
                <dd>
                  <a className="underline" href={`tel:${order.phone}`}>
                    {order.phone}
                  </a>
                  <br />
                  <a className="underline" href={`mailto:${order.email}`}>
                    {order.email}
                  </a>
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs text-muted">Address</dt>
                <dd>
                  {order.address_line}, {order.city}, {order.state} {order.postcode}
                </dd>
              </div>
              {order.gst_number && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted">GST number</dt>
                  <dd>{order.gst_number}</dd>
                </div>
              )}
              {order.notes && (
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted">Notes</dt>
                  <dd className="whitespace-pre-wrap">{order.notes}</dd>
                </div>
              )}
            </dl>
          </Panel>
        </div>
        <div className="space-y-6">
          {online && (
            <Panel title="Online payment">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Payment status</dt>
                  <dd className="font-semibold capitalize">{order.payment_status}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Signature verified</dt>
                  <dd>{order.payment_verified ? "Yes" : "No"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Paid</dt>
                  <dd>{order.paid_at ? formatDate(order.paid_at, true) : "Not yet"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">Amount sent</dt>
                  <dd className="tabular-nums">{order.razorpay_amount !== null ? money(order.razorpay_amount / 100, order.currency) : "Not started"}</dd>
                </div>
                <div>
                  <dt className="text-muted">Razorpay order</dt>
                  <dd className="break-all font-mono text-xs">{order.razorpay_order_id ?? "None yet"}</dd>
                </div>
                <div>
                  <dt className="text-muted">Razorpay payment</dt>
                  <dd className="break-all font-mono text-xs">{order.razorpay_payment_id ?? "None yet"}</dd>
                </div>
              </dl>
              {order.payments.length > 0 && (
                <ul className="mt-4 divide-y divide-line border-t border-line text-xs">
                  {order.payments.map((p) => (
                    <li key={p.id} className="py-2">
                      <span className="font-mono">{p.razorpay_payment_id}</span> · {p.status}
                      {p.method ? ` · ${p.method}` : ""}
                      {p.duplicate ? " · DUPLICATE: refund in Razorpay Dashboard" : ""}
                      {p.error_description ? <span className="block text-muted">{p.error_description}</span> : null}
                    </li>
                  ))}
                </ul>
              )}
              {order.payment_status === "refund_due" && <p className="mt-4 border border-danger/40 bg-paper p-3 text-xs text-danger">Payment was received after this order was cancelled. It must be refunded: an automatic refund is attempted; if it does not complete, use the Refund form below.</p>}
              {order.refunds.length > 0 && (
                <ul className="mt-4 divide-y divide-line border-t border-line text-xs">
                  {order.refunds.map((r) => (
                    <li key={r.id} className="py-2">
                      <span className="font-semibold">{REFUND_LABEL[r.status] ?? r.status}</span> · {money(r.amount / 100, r.currency)} · {formatDate(r.created_at, true)}
                      <span className="block text-muted">by {r.requested_by}{r.reason ? ` · ${r.reason}` : ""}</span>
                      {r.razorpay_refund_id ? <span className="block break-all font-mono text-muted">{r.razorpay_refund_id}</span> : null}
                      {r.error ? <span className="block text-danger">{r.error}</span> : null}
                    </li>
                  ))}
                </ul>
              )}
              {order.razorpay_payment_id && order.razorpay_amount !== null && ["paid", "refund_due", "partially_refunded"].includes(order.payment_status) && refundableAmount(order.razorpay_amount, order.refunds) > 0 && (
                <div className="mt-4 border-t border-line pt-4">
                  <p className="mb-2 text-xs text-muted">Refundable now: {money(refundableAmount(order.razorpay_amount, order.refunds) / 100, order.currency)}. The order shows as refunded only when Razorpay reports the refund as completed.</p>
                  <ActionForm action={refundOrderAction.bind(null, order.id)} submitLabel="Refund through Razorpay" successMessage="Refund requested." className="space-y-2">
                    <input type="hidden" name="key" value={refundKey} />
                    <input name="amount" inputMode="decimal" placeholder="Amount in rupees (empty = refund all)" aria-label="Refund amount in rupees" className="field h-10 w-full py-0 text-sm" />
                    <input name="reason" maxLength={200} placeholder="Reason (optional)" aria-label="Refund reason" className="field h-10 w-full py-0 text-sm" />
                  </ActionForm>
                </div>
              )}
              <div className="mt-4">
                <ActionForm action={reconcileOrderAction.bind(null, order.id)} submitLabel="Check with Razorpay" successMessage="Checked with Razorpay.">
                  <p className="text-xs text-muted">Re-reads this order&apos;s payments from Razorpay and settles the order the same way the webhook does.</p>
                </ActionForm>
              </div>
            </Panel>
          )}
          <Panel title="Fulfilment">
          <p className="mb-4 text-sm text-ink-soft">Payment method: {method}</p>
          <ActionForm action={updateOrder.bind(null, order.id)} submitLabel="Update order">
            <label htmlFor="status" className="mb-1 block text-xs text-muted">
              Order status
            </label>
            <select id="status" name="status" defaultValue={order.status} className="field h-10 w-full py-0">
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {ORDER_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
            <label htmlFor="paymentStatus" className="mb-1 mt-4 block text-xs text-muted">
              Payment status
            </label>
            <select id="paymentStatus" name="paymentStatus" defaultValue={order.payment_status} className="field h-10 w-full py-0 capitalize">
              {PAYMENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <p className="mb-1 mt-5 text-xs font-semibold text-ink-soft">Shipment tracking (shown to the customer)</p>
            <label htmlFor="trackingCarrier" className="mb-1 block text-xs text-muted">
              Carrier
            </label>
            <input id="trackingCarrier" name="trackingCarrier" defaultValue={order.tracking_carrier ?? ""} maxLength={80} className="field h-10 w-full" />
            <label htmlFor="trackingNumber" className="mb-1 mt-3 block text-xs text-muted">
              Tracking number
            </label>
            <input id="trackingNumber" name="trackingNumber" defaultValue={order.tracking_number ?? ""} maxLength={80} className="field h-10 w-full" />
            <label htmlFor="trackingUrl" className="mb-1 mt-3 block text-xs text-muted">
              Tracking link
            </label>
            <input id="trackingUrl" name="trackingUrl" type="url" defaultValue={order.tracking_url ?? ""} maxLength={500} placeholder="https://" className="field h-10 w-full" />
            <p className="mt-2 text-xs text-muted">Add tracking before marking the order Shipped: the customer is emailed once when the status changes.</p>
          </ActionForm>
          <p className="mt-3 text-xs text-muted">
            {order.whatsapp_opt_in ? "WhatsApp updates: yes. The dispatch message goes once the order is Shipped and both carrier and tracking number are filled in, so check them before saving." : "WhatsApp updates: the customer did not ask for them."}
          </p>
          {whatsapp.map((m) => (
            <p key={m.id} className={`mt-1 text-xs ${m.status === "failed" ? "text-danger" : "text-muted"}`}>
              {m.template}: {m.status} · {formatDate(m.sent_at ?? m.updated_at, true)}
              {m.last_error ? ` · ${m.last_error}` : ""}
            </p>
          ))}
          {online && <p className="mt-3 text-xs text-muted">Payment status on online orders is set by Razorpay. Refund an online order with the Refund form.</p>}
        </Panel>
        {order.audits.length > 0 && (
          <Panel title="Change log">
            <ul className="divide-y divide-line text-xs">
              {order.audits.map((a) => (
                <li key={a.id} className="py-2">
                  {formatDate(a.created_at, true)} · {a.actor}
                  <span className="block text-muted">
                    {a.action.replace("_", " ")}: {a.from_value ? `${a.from_value} → ` : ""}
                    {a.to_value}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        )}
        </div>
      </div>
    </>
  );
}
