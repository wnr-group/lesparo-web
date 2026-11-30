import { describe, expect, it } from "vitest";
import { buildBuyers, matchesSearch, type AccountRow, type EnquiryRow, type OrderRow } from "@/lib/services/buyers";

const day = (n: number) => new Date(Date.UTC(2026, 0, n));
const account: AccountRow = { id: "acc-1", name: "Asha", email: "asha@example.com", phone: "9000000001", email_verified_at: null, created_at: day(1) };
const order = (over: Partial<OrderRow>): OrderRow => ({ id: "o", order_number: "R-1", customer_id: null, customer_name: "Ravi", email: "ravi@example.com", phone: "9000000002", city: "Erode", subtotal: 100, status: "new", created_at: day(2), ...over });
const enquiry = (over: Partial<EnquiryRow>): EnquiryRow => ({ id: "e", enquiry_number: "E-1", customer_id: null, customer_name: "Ravi", company_name: null, gst_number: null, email: "ravi@example.com", phone: "9000000002", address: null, price_list_request: false, status: "new", created_at: day(3), ...over });

describe("retail and B2B buyers", () => {
  it("lists a buyer under the kind of activity they have, and under both when they have both", () => {
    const { retail, b2b } = buildBuyers([], [order({}), order({ id: "o2", email: "meena@example.com" })], [enquiry({}), enquiry({ id: "e2", email: "kumar@example.com" })]);
    expect(retail.map((b) => [b.key, b.alsoB2b]).sort()).toEqual([["meena@example.com", false], ["ravi@example.com", true]]);
    expect(b2b.map((b) => [b.key, b.alsoRetail]).sort()).toEqual([["kumar@example.com", false], ["ravi@example.com", true]]);
  });

  it("merges guest rows by email, ignoring case, and leaves cancelled orders out of the value", () => {
    const { retail } = buildBuyers([], [order({ email: "Ravi@Example.com", subtotal: 200, created_at: day(2) }), order({ id: "o2", subtotal: 50, status: "cancelled", city: "Salem", created_at: day(5) })], []);
    expect(retail).toHaveLength(1);
    expect(retail[0]).toMatchObject({ orders: 2, value: 200, city: "Salem", account: null });
  });

  it("counts signed-in orders under the account even when another email was typed at checkout", () => {
    const { retail, accounts } = buildBuyers([account], [order({ customer_id: "acc-1", email: "office@example.com" }), order({ id: "o2", email: "asha@example.com" })], []);
    expect(retail).toHaveLength(1);
    expect(retail[0]).toMatchObject({ key: "asha@example.com", name: "Asha", orders: 2 });
    expect(accounts[0]).toMatchObject({ retail: true, b2b: false });
  });

  it("keeps the newest shop name and GSTIN given, and counts only open enquiries as open", () => {
    const { b2b, retail } = buildBuyers([account], [], [
      enquiry({ company_name: "Ravi Textiles", gst_number: "33AAAAA0000A1Z5", status: "closed", created_at: day(2) }),
      enquiry({ id: "e2", price_list_request: true, created_at: day(6) }),
    ]);
    expect(retail).toHaveLength(0);
    expect(b2b[0]).toMatchObject({ shop: "Ravi Textiles", gst: "33AAAAA0000A1Z5", enquiries: 2, open: 1, priceList: true });
  });

  it("searches the filled-in details", () => {
    expect(matchesSearch("textiles", "Ravi Textiles", null)).toBe(true);
    expect(matchesSearch("salem", "Erode", undefined)).toBe(false);
    expect(matchesSearch("  ", null)).toBe(true);
  });
});
