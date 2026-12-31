import { describe, expect, it } from "vitest";
import { formDataToEnquiryInput, parseEnquiryForm } from "@/lib/services/enquiry-form";

const PRODUCT = "8e0ecdc8-b83e-4e33-bc6a-c3739c573935";

function form(overrides: Record<string, string | null> = {}) {
  const base: Record<string, string> = {
    idempotencyKey: "0b8e9c5e-3a52-4f63-9a35-2d6c8f9a1b11",
    customerName: "Test Buyer",
    companyName: "Test Traders",
    gstNumber: "33abcde1234f1z7",
    email: "buyer@example.com",
    phone: "+91 90000 00000",
    message: "Need 600 pieces delivered to Coimbatore.",
    consent: "on",
    "items.0.productId": PRODUCT,
    "items.0.quantity": "600",
  };
  const fd = new FormData();
  for (const [k, v] of Object.entries({ ...base, ...overrides })) if (v !== null) fd.set(k, v);
  return fd;
}

describe("wholesale enquiry validation", () => {
  it("accepts a complete enquiry", () => {
    const r = parseEnquiryForm(form());
    expect(r.success).toBe(true);
    expect(r.data?.items[0]).toMatchObject({ productId: PRODUCT, quantity: 600 });
  });

  it("requires a shop name and a valid GST number, and uppercases the GST", () => {
    expect(parseEnquiryForm(form()).data).toMatchObject({ companyName: "Test Traders", gstNumber: "33ABCDE1234F1Z7", priceListRequest: false });
    expect(parseEnquiryForm(form({ companyName: "" })).error?.issues[0].path).toEqual(["companyName"]);
    expect(parseEnquiryForm(form({ gstNumber: "" })).success).toBe(false);
    expect(parseEnquiryForm(form({ gstNumber: "NOT-A-GSTIN" })).success).toBe(false);
  });

  it("accepts an IEC in place of a GST number", () => {
    for (const iec of ["abcde1234f", "0312345678"]) expect(parseEnquiryForm(form({ gstNumber: iec })).data?.gstNumber).toBe(iec.toUpperCase());
    for (const bad of ["ABCDE1234", "ABCDEFGHIJ"]) expect(parseEnquiryForm(form({ gstNumber: bad })).success, bad).toBe(false);
  });

  it("records the chosen colour and size with the notes", () => {
    const r = parseEnquiryForm(form({ "items.0.colour": "Black", "items.0.size": "XL", "items.0.specifications": "no print" }));
    expect(r.data?.items[0].specifications).toBe("Colour: Black, Size: XL, no print");
  });

  it("flags the enquiry as a B2B price list request from the submit button", () => {
    expect(parseEnquiryForm(form({ intent: "price_list" })).data?.priceListRequest).toBe(true);
  });

  it("treats a blank quantity as not given (regression: '' coerced to 0)", () => {
    const r = parseEnquiryForm(form({ "items.1.productId": PRODUCT, "items.1.quantity": "" }));
    expect(r.success).toBe(true);
    expect(r.data?.items[1].quantity).toBeUndefined();
  });

  it("accepts quantities typed with thousands separators", () => {
    expect(parseEnquiryForm(form({ "items.0.quantity": "1,20,000" })).data?.items[0].quantity).toBe(120000);
  });

  it("rejects zero, negative and fractional quantities", () => {
    for (const q of ["0", "-5", "2.5"]) expect(parseEnquiryForm(form({ "items.0.quantity": q })).success).toBe(false);
  });

  it("requires a product or a described custom requirement on each line", () => {
    const r = parseEnquiryForm(form({ "items.0.productId": "", "items.0.specifications": "cotton" }));
    expect(r.success).toBe(false);
    expect(r.error?.issues.some((i) => i.path.join(".") === "items.0.productName")).toBe(true);
    expect(parseEnquiryForm(form({ "items.0.productId": "", "items.0.productName": "White towels 30x60" })).success).toBe(true);
  });

  it("drops untouched blank lines but requires at least one line", () => {
    const fd = form({ "items.0.productId": "", "items.0.quantity": "" });
    expect(formDataToEnquiryInput(fd).items).toHaveLength(0);
    expect(parseEnquiryForm(fd).success).toBe(false);
  });

  it("requires consent, a valid email and a plausible phone", () => {
    expect(parseEnquiryForm(form({ consent: null })).success).toBe(false);
    expect(parseEnquiryForm(form({ email: "not-an-email" })).success).toBe(false);
    expect(parseEnquiryForm(form({ phone: "call me" })).success).toBe(false);
  });

  it("keeps the optional address and drops it when blank", () => {
    expect(parseEnquiryForm(form({ address: "  12 Mill Road, Erode, Tamil Nadu " })).data?.address).toBe("12 Mill Road, Erode, Tamil Nadu");
    expect(parseEnquiryForm(form({ address: "" })).data?.address).toBeUndefined();
    expect(parseEnquiryForm(form()).data?.address).toBeUndefined();
    expect(parseEnquiryForm(form({ address: "x".repeat(301) })).success).toBe(false);
  });

  it("takes the estimated enquiry value as a plain number (the Abija CRM needs a number)", () => {
    const v = (value: string) => parseEnquiryForm(form({ targetBudget: value }));
    expect(v("50000").data?.targetBudget).toBe("50000");
    expect(v("50,000").data?.targetBudget).toBe("50000");
    expect(v("₹ 1,25,000").data?.targetBudget).toBe("125000");
    expect(v("Rs. 4000").data?.targetBudget).toBe("4000");
    expect(v("2500.50").data?.targetBudget).toBe("2500.50");
    expect(v("").data?.targetBudget).toBeUndefined();
    expect(parseEnquiryForm(form()).data?.targetBudget).toBeUndefined();
  });

  it("rejects an estimated value that is not a number", () => {
    for (const bad of ["5 lakh", "180 per piece", "USD 5000", "to be discussed", "-100", "1e9"]) {
      const r = parseEnquiryForm(form({ targetBudget: bad }));
      expect(r.success, bad).toBe(false);
      expect(r.error?.issues.some((i) => i.path[0] === "targetBudget")).toBe(true);
    }
  });

  it("flags the honeypot field", () => {
    const r = parseEnquiryForm(form({ website: "http://spam.example" }));
    expect(r.success).toBe(false);
    expect(r.error?.issues.some((i) => i.path[0] === "website")).toBe(true);
  });

  it("rejects a malformed idempotency key", () => {
    expect(parseEnquiryForm(form({ idempotencyKey: "abc" })).success).toBe(false);
  });
});
