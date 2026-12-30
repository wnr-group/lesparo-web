import Link from "next/link";
import { taxIdLabel } from "@/lib/validation/enquiry";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AUDIENCE, AudienceTag } from "@/components/admin/audience";
import { EnquiryStatusBadge, formatDate, formatMoney, PageHeader, Panel } from "@/components/admin/ui";
import { Badge } from "@/components/ui/primitives";
import { requestDb } from "@/lib/db";
import { accountColumns, buildBuyers, emailKey, enquiryColumns, orderColumns } from "@/lib/services/buyers";
import type { EnquiryStatus } from "@/lib/validation/enquiry";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/validation/order";
import { requireStaffPage } from "@/lib/auth/staff";

/**
 * One buyer, with their retail orders and B2B enquiries kept apart. The id is an account id, or for a guest the id of one of
 * their orders or enquiries, so that no email address ever appears in the address bar.
 */
export default async function CustomerPage(props: PageProps<"/admin/customers/[id]">) {
  await requireStaffPage();
  const { id } = await props.params;
  const { type } = await props.searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await requestDb();

  let account = await db.customer.findUnique({ where: { id }, select: accountColumns });
  let email = account?.email;
  if (!account) {
    const record =
      (await db.retailOrder.findUnique({ where: { id }, select: { email: true, customer_id: true } })) ??
      (await db.wholesaleEnquiry.findUnique({ where: { id }, select: { email: true, customer_id: true } }));
    if (!record) notFound();
    account = record.customer_id
      ? await db.customer.findUnique({ where: { id: record.customer_id }, select: accountColumns })
      : await db.customer.findUnique({ where: { email: emailKey(record.email) }, select: accountColumns });
    email = account?.email ?? record.email;
  }
  const key = emailKey(email!);

  const where = { OR: [...(account ? [{ customer_id: account.id }] : []), { email: { equals: key, mode: "insensitive" as const } }] };
  const [foundOrders, foundEnquiries, addresses] = await Promise.all([
    db.retailOrder.findMany({ where, select: { ...orderColumns, payment_status: true, currency: true }, orderBy: { created_at: "desc" } }),
    db.wholesaleEnquiry.findMany({ where, select: enquiryColumns, orderBy: { created_at: "desc" } }),
    account ? db.customerAddress.findMany({ where: { customer_id: account.id }, orderBy: [{ is_default: "desc" }, { created_at: "asc" }] }) : [],
  ]);
  // The database match on email is loose; keep exactly this buyer's rows and never another account's.
  const mine = (r: { customer_id: string | null; email: string }) => (r.customer_id ? r.customer_id === account?.id : emailKey(r.email) === key);
  const orders = foundOrders.filter(mine);
  const enquiries = foundEnquiries.filter(mine);

  const { retail, b2b } = buildBuyers(account ? [account] : [], orders, enquiries);
  const shopper = retail[0];
  const business = b2b[0];
  // A guest may have typed different names on orders and enquiries: show the one that matches the list they came from.
  const fromB2b = type === "b2b";
  const name = account?.name ?? (fromB2b ? (business?.name ?? shopper?.name) : (shopper?.name ?? business?.name)) ?? "Customer";
  const phone = account?.phone ?? shopper?.phone ?? business?.phone;
  const back = fromB2b ? { href: "/admin/customers?type=b2b", label: "B2B customers" } : { href: "/admin/customers?type=retail", label: "Retail customers" };

  const ordersPanel = (
    <Panel key="retail" title={`Retail orders (${orders.length})`} className={AUDIENCE.retail.edge} actions={<AudienceTag type="retail" />}>
      {orders.length ? (
        <ul className="divide-y divide-line text-sm">
          {orders.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-4 py-3">
              <span>
                <Link href={`/admin/orders/${o.id}`} className="font-medium text-indigo hover:underline">
                  {o.order_number}
                </Link>
                <span className="block text-xs text-muted">
                  {formatDate(o.created_at, true)} · payment {o.payment_status}
                  {account && !o.customer_id ? " · ordered as guest" : ""}
                </span>
              </span>
              <span className="flex items-center gap-3">
                <span className="tabular-nums">{formatMoney(o.subtotal, o.currency)}</span>
                <Badge tone={o.status === "new" ? "indigo" : o.status === "cancelled" ? "danger" : o.status === "delivered" ? "success" : "brass"}>{ORDER_STATUS_LABELS[o.status as OrderStatus] ?? o.status}</Badge>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">No retail orders.</p>
      )}
    </Panel>
  );
  const enquiriesPanel = (
    <Panel key="b2b" title={`B2B enquiries (${enquiries.length})`} className={AUDIENCE.b2b.edge} actions={<AudienceTag type="b2b" />}>
      {enquiries.length ? (
        <ul className="divide-y divide-line text-sm">
          {enquiries.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-4 py-3">
              <span>
                <Link href={`/admin/enquiries/${e.id}`} className="font-medium text-teal-700 hover:underline">
                  {e.enquiry_number}
                </Link>
                <span className="block text-xs text-muted">
                  {formatDate(e.created_at, true)} · {e.price_list_request ? "B2B price list" : "Quotation"}
                  {account && !e.customer_id ? " · sent as guest" : ""}
                </span>
              </span>
              <EnquiryStatusBadge status={e.status as EnquiryStatus} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">No B2B enquiries.</p>
      )}
    </Panel>
  );

  return (
    <>
      <PageHeader
        title={(fromB2b || !shopper ? business?.shop : null) ?? name}
        back={back}
        tag={
          <span className="flex flex-wrap gap-2">
            {shopper && <AudienceTag type="retail">Retail customer</AudienceTag>}
            {business && <AudienceTag type="b2b">B2B customer</AudienceTag>}
            {!shopper && !business && <Badge tone="neutral">No orders yet</Badge>}
          </span>
        }
        description={account ? `Website account, joined ${formatDate(account.created_at)}` : "Guest with no website account. Records are matched by email."}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-6">{fromB2b ? [enquiriesPanel, ordersPanel] : [ordersPanel, enquiriesPanel]}</div>
        <div className="space-y-6">
          <Panel title="Contact">
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-muted">Name</dt>
                <dd>{name}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Email</dt>
                <dd className="break-all">
                  <a className="underline" href={`mailto:${email}`}>
                    {email}
                  </a>{" "}
                  {account && (account.email_verified_at ? <Badge tone="success">Verified</Badge> : <Badge tone="brass">Not verified</Badge>)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Mobile</dt>
                <dd>
                  {phone ? (
                    <a className="underline" href={`tel:${phone}`}>
                      {phone}
                    </a>
                  ) : (
                    "Not given"
                  )}
                </dd>
              </div>
            </dl>
          </Panel>
          {business && (
            <Panel title="Business details" className={AUDIENCE.b2b.edge}>
              <dl className="space-y-3 text-sm">
                {[
                  ["Shop", business.shop],
                  [business.gst ? taxIdLabel(business.gst) : "GSTIN / IEC", business.gst],
                  ["Address", business.address],
                  ["Price list", business.priceList ? "Asked for it" : "Not asked"],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs text-muted">{label}</dt>
                    <dd>{value ?? "Not given"}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
          )}
          {account && (
            <Panel title={`Saved addresses (${addresses.length})`}>
              {addresses.length ? (
                <ul className="space-y-4 text-sm">
                  {addresses.map((a) => (
                    <li key={a.id}>
                      <p className="font-medium">
                        {a.label} {a.is_default && <Badge tone="indigo">Default</Badge>}
                      </p>
                      <p className="text-ink-soft">
                        {a.full_name}, {a.phone}
                        <br />
                        {a.line}, {a.city}, {a.state} {a.postcode}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">No saved addresses.</p>
              )}
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
