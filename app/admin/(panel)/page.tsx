import clsx from "clsx";
import Link from "next/link";
import { AUDIENCE, AudienceTag } from "@/components/admin/audience";
import { EnquiryStatusBadge, formatDate, formatMoney, PageHeader, Panel } from "@/components/admin/ui";
import { buttonClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { requestDb } from "@/lib/db";
import { loadBuyers, type Audience } from "@/lib/services/buyers";
import type { EnquiryStatus } from "@/lib/validation/enquiry";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/validation/order";
import { requireStaffPage } from "@/lib/auth/staff";

type Stat = { label: string; value: number; href: string };

function Stats({ stats, audience }: { stats: Stat[]; audience?: Audience }) {
  return (
    <ul className="grid grid-cols-3 gap-px border border-line bg-line">
      {stats.map((s) => (
        <li key={s.label} className="bg-plate">
          <Link href={s.href} className="block h-full p-4 hover:bg-ivory lg:p-5">
            <p className={clsx("font-display text-4xl font-semibold tabular-nums lining-nums", audience && AUDIENCE[audience].text)}>{s.value}</p>
            <p className="mt-1 text-xs uppercase tracking-[0.1em] text-muted">{s.label}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function DashboardPage() {
  await requireStaffPage();
  const db = await requestDb();

  const [published, drafts, categories, newOrders, toShip, newEnquiries, awaiting, orders, enquiries, buyers] = await Promise.all([
    db.product.count({ where: { is_published: true, archived_at: null } }),
    db.product.count({ where: { is_published: false, archived_at: null } }),
    db.category.count({ where: { is_published: true } }),
    db.retailOrder.count({ where: { status: "new" } }),
    db.retailOrder.count({ where: { status: "confirmed" } }),
    db.wholesaleEnquiry.count({ where: { status: "new" } }),
    db.wholesaleEnquiry.count({ where: { status: { in: ["under_review", "info_required", "quotation_prepared"] } } }),
    db.retailOrder.findMany({ select: { id: true, order_number: true, customer_name: true, subtotal: true, currency: true, status: true, created_at: true }, orderBy: { created_at: "desc" }, take: 6 }),
    db.wholesaleEnquiry.findMany({ select: { id: true, enquiry_number: true, customer_name: true, company_name: true, status: true, created_at: true }, orderBy: { created_at: "desc" }, take: 6 }),
    loadBuyers(db),
  ]);

  return (
    <>
      <PageHeader
        title="Dashboard"
        actions={
          <Link href="/admin/products/new" className={buttonClass("secondary", "sm")}>
            Add product
          </Link>
        }
      />

      <section aria-labelledby="store-heading" className="mb-10 space-y-4">
        <h2 id="store-heading" className="text-lg font-semibold">
          Store
        </h2>
        <Stats
          stats={[
            { label: "Published products", value: published, href: "/admin/products?status=published" },
            { label: "Draft products", value: drafts, href: "/admin/products?status=draft" },
            { label: "Published categories", value: categories, href: "/admin/categories" },
          ]}
        />
      </section>

      <div className="grid gap-8 xl:grid-cols-2">
        <section aria-labelledby="retail-heading" className="space-y-4">
          <h2 id="retail-heading" className="flex items-center gap-3 text-lg font-semibold">
            <AudienceTag type="retail" /> Retail orders
          </h2>
          <Stats
            audience="retail"
            stats={[
              { label: "New orders", value: newOrders, href: "/admin/orders?status=new" },
              { label: "To ship", value: toShip, href: "/admin/orders?status=confirmed" },
              { label: "Retail customers", value: buyers.retail.length, href: "/admin/customers?type=retail" },
            ]}
          />
          <Panel title="Recent retail orders" className={AUDIENCE.retail.edge} actions={<Link href="/admin/orders" className="text-xs text-muted hover:text-ink">View all</Link>}>
            {orders.length ? (
              <ul className="-my-3 divide-y divide-line">
                {orders.map((o) => (
                  <li key={o.id}>
                    <Link href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:text-indigo">
                      <span>
                        <span className="font-medium tabular-nums">{o.order_number}</span> · {o.customer_name}
                        <span className="block text-xs text-muted">
                          {formatDate(o.created_at, true)} · {formatMoney(o.subtotal, o.currency)}
                        </span>
                      </span>
                      <Badge tone={o.status === "new" ? "indigo" : o.status === "cancelled" ? "danger" : o.status === "delivered" ? "success" : "brass"}>{ORDER_STATUS_LABELS[o.status as OrderStatus] ?? o.status}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No retail orders yet.</p>
            )}
          </Panel>
        </section>

        <section aria-labelledby="b2b-heading" className="space-y-4">
          <h2 id="b2b-heading" className="flex items-center gap-3 text-lg font-semibold">
            <AudienceTag type="b2b" /> B2B enquiries
          </h2>
          <Stats
            audience="b2b"
            stats={[
              { label: "New enquiries", value: newEnquiries, href: "/admin/enquiries?status=new" },
              { label: "Awaiting quotation", value: awaiting, href: "/admin/enquiries?status=active" },
              { label: "B2B customers", value: buyers.b2b.length, href: "/admin/customers?type=b2b" },
            ]}
          />
          <Panel title="Recent B2B enquiries" className={AUDIENCE.b2b.edge} actions={<Link href="/admin/enquiries" className="text-xs text-muted hover:text-ink">View all</Link>}>
            {enquiries.length ? (
              <ul className="-my-3 divide-y divide-line">
                {enquiries.map((e) => (
                  <li key={e.id}>
                    <Link href={`/admin/enquiries/${e.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:text-teal-700">
                      <span>
                        <span className="font-medium tabular-nums">{e.enquiry_number}</span> · {e.company_name ?? e.customer_name}
                        <span className="block text-xs text-muted">{formatDate(e.created_at, true)}</span>
                      </span>
                      <EnquiryStatusBadge status={e.status as EnquiryStatus} />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">No enquiries yet. They appear here as soon as buyers submit the wholesale form.</p>
            )}
          </Panel>
        </section>
      </div>
    </>
  );
}
