import clsx from "clsx";
import Link from "next/link";
import { AUDIENCE, AudienceTag } from "@/components/admin/audience";
import { formatDate, formatMoney, PageHeader, Pagination, Table } from "@/components/admin/ui";
import { Badge, EmptyState } from "@/components/ui/primitives";
import { requestDb } from "@/lib/db";
import { loadBuyers, matchesSearch, type Audience } from "@/lib/services/buyers";
import { ENQUIRY_STATUS_LABELS, type EnquiryStatus } from "@/lib/validation/enquiry";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/validation/order";
import { requireStaffPage } from "@/lib/auth/staff";

const PAGE_SIZE = 25;
type View = Audience | "accounts";

const VIEWS: Record<View, { title: string; about: string; empty: string; search: string }> = {
  retail: { title: "Retail customers", about: "People who ordered through the cart, with or without an account. Matched by email.", empty: "Buyers appear here after their first retail order.", search: "Name, email, mobile or city" },
  b2b: { title: "B2B customers", about: "Shops and bulk buyers who sent a wholesale enquiry. Matched by email.", empty: "Buyers appear here after their first wholesale enquiry.", search: "Shop, name, email, mobile, GSTIN or IEC" },
  accounts: { title: "Website accounts", about: "Everyone who signed up on the website. The tags show what each of them has done.", empty: "Accounts created on the website will appear here.", search: "Name, email or mobile" },
};

const AccountTag = ({ account }: { account: unknown }) => <Badge tone="neutral">{account ? "Account" : "Guest"}</Badge>;

export default async function CustomersPage(props: PageProps<"/admin/customers">) {
  await requireStaffPage();
  const sp = await props.searchParams;
  const view: View = sp.type === "b2b" || sp.type === "accounts" ? sp.type : "retail";
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const verified = view === "accounts" && (sp.verified === "yes" || sp.verified === "no") ? sp.verified : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const buyers = await loadBuyers(await requestDb());

  const retail = buyers.retail.filter((b) => matchesSearch(q, b.name, b.email, b.phone, b.city));
  const b2b = buyers.b2b.filter((b) => matchesSearch(q, b.shop, b.name, b.email, b.phone, b.gst));
  const accounts = buyers.accounts.filter((a) => matchesSearch(q, a.name, a.email, a.phone) && (!verified || (verified === "yes") === !!a.email_verified_at));

  const count = { retail, b2b, accounts }[view].length;
  const pageCount = Math.max(1, Math.ceil(count / PAGE_SIZE));
  const slice = <T,>(rows: T[]) => rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const href = (p: number) => `/admin/customers?${new URLSearchParams({ type: view, ...(q && { q }), ...(verified && { verified }), ...(p > 1 && { page: String(p) }) })}`;
  const profile = (id: string, type: Audience) => `/admin/customers/${id}?type=${type}`;
  const filtered = !!(q || verified);
  const info = VIEWS[view];

  return (
    <>
      <PageHeader title={info.title} tag={view === "accounts" ? undefined : <AudienceTag type={view} />} description={`${count} ${filtered ? "matching" : "in total"}. ${info.about}`} />

      <nav aria-label="Customer type" className="mb-5 flex flex-wrap gap-2">
        {(Object.keys(VIEWS) as View[]).map((v) => (
          <Link
            key={v}
            href={`/admin/customers?type=${v}`}
            aria-current={v === view ? "page" : undefined}
            className={clsx("rounded-full border px-4 py-2 text-sm font-medium transition-colors", v === view ? clsx("border-transparent", v === "accounts" ? "bg-ink text-paper" : AUDIENCE[v].solid) : "border-line bg-plate text-ink-soft hover:border-ink")}
          >
            {VIEWS[v].title} <span className="tabular-nums opacity-70">({buyers[v].length})</span>
          </Link>
        ))}
      </nav>

      <form className="mb-4 flex flex-wrap items-end gap-3" action="/admin/customers">
        <input type="hidden" name="type" value={view} />
        <div>
          <label htmlFor="q" className="mb-1 block text-xs text-muted">
            Search
          </label>
          <input id="q" name="q" defaultValue={q} placeholder={info.search} className="field h-9 w-72 py-0 text-sm" />
        </div>
        {view === "accounts" && (
          <div>
            <label htmlFor="verified" className="mb-1 block text-xs text-muted">
              Email
            </label>
            <select id="verified" name="verified" defaultValue={verified} className="field h-9 py-0 text-sm">
              <option value="">All</option>
              <option value="yes">Verified</option>
              <option value="no">Not verified</option>
            </select>
          </div>
        )}
        <button type="submit" className="h-9 rounded-full bg-ink px-5 text-sm text-paper transition-colors hover:bg-indigo">
          Filter
        </button>
      </form>

      {!count ? (
        <EmptyState title={filtered ? "No customers match" : "No customers yet"}>
          {filtered ? <Link href={`/admin/customers?type=${view}`} className="underline">Clear filters</Link> : info.empty}
        </EmptyState>
      ) : view === "retail" ? (
        <Table head={["Customer", "Mobile", "City", "Orders", "Order value", "Last order"]}>
          {slice(retail).map((b) => (
            <tr key={b.key} className="hover:bg-ivory">
              <td className="px-4 py-3">
                <Link href={profile(b.account?.id ?? b.latest.id, "retail")} className="font-medium text-indigo hover:underline">
                  {b.name}
                </Link>
                <span className="block text-xs text-muted">{b.email}</span>
                <span className="mt-1 flex flex-wrap gap-1.5">
                  <AccountTag account={b.account} />
                  {b.alsoB2b && <AudienceTag type="b2b">Also B2B</AudienceTag>}
                </span>
              </td>
              <td className="px-4 py-3 text-ink-soft">{b.phone}</td>
              <td className="px-4 py-3 text-ink-soft">{b.city}</td>
              <td className="px-4 py-3 tabular-nums">{b.orders}</td>
              <td className="px-4 py-3 font-medium tabular-nums">{formatMoney(b.value)}</td>
              <td className="px-4 py-3 text-ink-soft">
                {formatDate(b.latest.created_at)}
                <span className="block text-xs text-muted">{ORDER_STATUS_LABELS[b.latest.status as OrderStatus] ?? b.latest.status}</span>
              </td>
            </tr>
          ))}
        </Table>
      ) : view === "b2b" ? (
        <Table head={["Shop / buyer", "Mobile", "GSTIN / IEC", "Enquiries", "Open", "Last enquiry"]}>
          {slice(b2b).map((b) => (
            <tr key={b.key} className="hover:bg-ivory">
              <td className="px-4 py-3">
                <Link href={profile(b.account?.id ?? b.latest.id, "b2b")} className="font-medium text-teal-700 hover:underline">
                  {b.shop ?? b.name}
                </Link>
                <span className="block text-xs text-muted">
                  {b.shop ? `${b.name} · ` : ""}
                  {b.email}
                </span>
                <span className="mt-1 flex flex-wrap gap-1.5">
                  <AccountTag account={b.account} />
                  {b.priceList && <Badge tone="brass">Asked for price list</Badge>}
                  {b.alsoRetail && <AudienceTag type="retail">Also retail</AudienceTag>}
                </span>
              </td>
              <td className="px-4 py-3 text-ink-soft">{b.phone}</td>
              <td className="px-4 py-3 text-ink-soft">{b.gst ?? "Not given"}</td>
              <td className="px-4 py-3 tabular-nums">{b.enquiries}</td>
              <td className="px-4 py-3 tabular-nums">{b.open}</td>
              <td className="px-4 py-3 text-ink-soft">
                {formatDate(b.latest.created_at)}
                <span className="block text-xs text-muted">{ENQUIRY_STATUS_LABELS[b.latest.status as EnquiryStatus] ?? b.latest.status}</span>
              </td>
            </tr>
          ))}
        </Table>
      ) : (
        <Table head={["Account", "Mobile", "Joined", "Type", "Email"]}>
          {slice(accounts).map((a) => (
            <tr key={a.id} className="hover:bg-ivory">
              <td className="px-4 py-3">
                <Link href={profile(a.id, a.b2b && !a.retail ? "b2b" : "retail")} className="font-medium text-indigo hover:underline">
                  {a.name}
                </Link>
                <span className="block text-xs text-muted">{a.email}</span>
              </td>
              <td className="px-4 py-3 text-ink-soft">{a.phone}</td>
              <td className="px-4 py-3 text-ink-soft">{formatDate(a.created_at)}</td>
              <td className="px-4 py-3">
                <span className="flex flex-wrap gap-1.5">
                  {a.retail && <AudienceTag type="retail" />}
                  {a.b2b && <AudienceTag type="b2b" />}
                  {!a.retail && !a.b2b && <Badge tone="neutral">No orders yet</Badge>}
                </span>
              </td>
              <td className="px-4 py-3">{a.email_verified_at ? <Badge tone="success">Verified</Badge> : <Badge tone="brass">Not verified</Badge>}</td>
            </tr>
          ))}
        </Table>
      )}
      <Pagination page={page} pageCount={pageCount} href={href} />
    </>
  );
}
