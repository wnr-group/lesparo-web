import type { PrismaClient } from "@prisma/client";

/**
 * The two kinds of buyer the admin deals with, worked out from what they actually did: retail = placed an order through the cart,
 * b2b = sent a wholesale enquiry. One person can be both. Signed-in activity counts under the account; guests are matched by email.
 */
export type Audience = "retail" | "b2b";

export type AccountRow = { id: string; name: string; email: string; phone: string; email_verified_at: Date | null; created_at: Date };
export type OrderRow = { id: string; order_number: string; customer_id: string | null; customer_name: string; email: string; phone: string; city: string; subtotal: number; status: string; created_at: Date };
export type EnquiryRow = { id: string; enquiry_number: string; customer_id: string | null; customer_name: string; company_name: string | null; gst_number: string | null; email: string; phone: string; address: string | null; price_list_request: boolean; status: string; created_at: Date };

type Buyer = { key: string; account: AccountRow | null; name: string; email: string; phone: string };
export type RetailBuyer = Buyer & { city: string; orders: number; value: number; latest: OrderRow; alsoB2b: boolean };
export type B2bBuyer = Buyer & { shop: string | null; gst: string | null; address: string | null; enquiries: number; open: number; priceList: boolean; latest: EnquiryRow; alsoRetail: boolean };

export const emailKey = (email: string) => email.trim().toLowerCase();

/** An enquiry the sales team still has to act on. */
export const isOpenEnquiry = (status: string) => !["accepted", "rejected", "closed"].includes(status);

/** Groups rows by buyer. Groups, and the rows inside them, come out newest first. */
function groupByBuyer<T extends { customer_id: string | null; email: string; created_at: Date }>(rows: T[], accounts: Map<string, AccountRow>) {
  const groups = new Map<string, T[]>();
  for (const row of [...rows].sort((a, b) => b.created_at.getTime() - a.created_at.getTime())) {
    const key = emailKey((row.customer_id ? accounts.get(row.customer_id)?.email : undefined) ?? row.email);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return groups;
}

export function buildBuyers(accounts: AccountRow[], orders: OrderRow[], enquiries: EnquiryRow[]) {
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const byEmail = new Map(accounts.map((a) => [emailKey(a.email), a]));
  const orderGroups = groupByBuyer(orders, byId);
  const enquiryGroups = groupByBuyer(enquiries, byId);

  const retail: RetailBuyer[] = [...orderGroups].map(([key, rows]) => {
    const account = byEmail.get(key) ?? null;
    const latest = rows[0];
    return {
      key,
      account,
      name: account?.name ?? latest.customer_name,
      email: account?.email ?? latest.email,
      phone: latest.phone,
      city: latest.city,
      orders: rows.length,
      value: rows.filter((o) => o.status !== "cancelled").reduce((sum, o) => sum + o.subtotal, 0),
      latest,
      alsoB2b: enquiryGroups.has(key),
    };
  });

  const b2b: B2bBuyer[] = [...enquiryGroups].map(([key, rows]) => {
    const account = byEmail.get(key) ?? null;
    const latest = rows[0];
    return {
      key,
      account,
      name: latest.customer_name,
      email: account?.email ?? latest.email,
      phone: latest.phone,
      // The newest value they gave: a later enquiry may leave the shop name or GSTIN blank.
      shop: rows.find((e) => e.company_name)?.company_name ?? null,
      gst: rows.find((e) => e.gst_number)?.gst_number ?? null,
      address: rows.find((e) => e.address)?.address ?? null,
      enquiries: rows.length,
      open: rows.filter((e) => isOpenEnquiry(e.status)).length,
      priceList: rows.some((e) => e.price_list_request),
      latest,
      alsoRetail: orderGroups.has(key),
    };
  });

  const accountList = [...accounts]
    .sort((a, b) => b.created_at.getTime() - a.created_at.getTime())
    .map((a) => ({ ...a, retail: orderGroups.has(emailKey(a.email)), b2b: enquiryGroups.has(emailKey(a.email)) }));

  return { retail, b2b, accounts: accountList };
}

/** Case-insensitive "contains" over whichever of a buyer's details are filled in. */
export function matchesSearch(q: string, ...values: (string | null | undefined)[]) {
  const needle = q.trim().toLowerCase();
  return !needle || values.some((v) => v?.toLowerCase().includes(needle));
}

export const accountColumns = { id: true, name: true, email: true, phone: true, email_verified_at: true, created_at: true } as const;
export const orderColumns = { id: true, order_number: true, customer_id: true, customer_name: true, email: true, phone: true, city: true, subtotal: true, status: true, created_at: true } as const;
export const enquiryColumns = { id: true, enquiry_number: true, customer_id: true, customer_name: true, company_name: true, gst_number: true, email: true, phone: true, address: true, price_list_request: true, status: true, created_at: true } as const;

/** Only safe account columns are read: the password hash and session data never leave the database. */
export async function loadBuyers(db: PrismaClient) {
  const [accounts, orders, enquiries] = await Promise.all([
    db.customer.findMany({ select: accountColumns }),
    db.retailOrder.findMany({ select: orderColumns }),
    db.wholesaleEnquiry.findMany({ select: enquiryColumns }),
  ]);
  return buildBuyers(accounts, orders, enquiries);
}
