import { describe, expect, it } from "vitest";
import { orderAmountPaise } from "@/lib/payments/core";
import { quoteShipping, ShippingError, shippingCharge, shippingZone, type ShippingZone } from "@/lib/shipping";
import { orderSchema } from "@/lib/validation/order";

// A PIN in each zone, parcels leaving Erode.
const PIN: Record<ShippingZone, string> = { local: "638001", state: "636001", metro: "400001", other: "302001" };
const ZONES: ShippingZone[] = ["local", "state", "metro", "other"];

// quantity -> [local, state, metro, other], from the tariff image.
const EXPECTED: Record<number, number[]> = {
  1: [33, 42, 47, 55],
  2: [37, 58, 77, 84],
  3: [42, 76, 130, 177],
  4: [53, 105, 165, 224],
  5: [67, 131, 224, 295],
  6: [67, 131, 224, 295],
  7: [81, 157, 277, 360],
  8: [81, 157, 277, 360],
  9: [96, 184, 325, 413],
  10: [96, 184, 325, 413],
};

describe("tariff by quantity (500 g each)", () => {
  for (const [qty, rates] of Object.entries(EXPECTED))
    it(`${qty} product(s)`, () => {
      ZONES.forEach((z, i) => expect(quoteShipping(Number(qty), PIN[z]).charge, `${qty} x ${z}`).toBe(rates[i]));
    });
  it("weighs total quantity x 500 g", () => {
    for (const q of [1, 2, 3, 6, 8, 10, 12]) expect(quoteShipping(q, "638001").weightGrams).toBe(q * 500);
  });
});

describe("slab boundaries", () => {
  it("picks the slab for exact and just-over weights", () => {
    expect(shippingCharge(500, "local").slab).toBe("Up to 500 g");
    expect(shippingCharge(501, "local").slab).toBe("501–1000 g");
  });
  it("charges every slab at both ends, in all four zones", () => {
    const slabs: [number, number, number[]][] = [
      [1, 500, [33, 42, 47, 55]],
      [501, 1000, [37, 58, 77, 84]],
      [1001, 1500, [42, 76, 130, 177]],
      [1501, 2000, [53, 105, 165, 224]],
      [2001, 3000, [67, 131, 224, 295]],
      [3001, 4000, [81, 157, 277, 360]],
      [4001, 5000, [96, 184, 325, 413]],
    ];
    for (const [from, to, rates] of slabs)
      ZONES.forEach((z, i) => {
        for (const grams of [from, to]) expect(shippingCharge(grams, z).charge, `${grams} g ${z}`).toBe(rates[i]);
      });
  });
});

describe("above 5 kg: each extra kilogram or part of one, once", () => {
  it("adds the extra-kg rate per started kilogram", () => {
    const base = [96, 184, 325, 413];
    const perKg = [18, 30, 71, 77];
    for (const [grams, kg] of [[5001, 1], [5500, 1], [6000, 1], [6001, 2], [7000, 2], [10000, 5]])
      ZONES.forEach((z, i) => expect(shippingCharge(grams, z).charge, `${grams} g ${z}`).toBe(base[i] + kg * perKg[i]));
  });
  it("quotes 11 and 12 products", () => {
    expect(quoteShipping(11, "302001").charge).toBe(490);
    expect(quoteShipping(12, "302001").charge).toBe(490);
    expect(quoteShipping(13, "302001").charge).toBe(567);
  });
});

describe("zone from PIN", () => {
  it("classifies PINs", () => {
    expect(shippingZone("638001")).toBe("local");
    expect(shippingZone("638 052")).toBe("local");
    expect(shippingZone("641001")).toBe("state");
    expect(shippingZone("600001")).toBe("state");
    for (const p of ["110001", "400001", "700001", "560001", "500001"]) expect(shippingZone(p)).toBe("metro");
    expect(shippingZone("682001")).toBe("other");
  });
  it("refuses an invalid PIN instead of guessing a tariff", () => {
    for (const bad of ["", "63800", "6380011", "038001", "ABCDEF"]) expect(() => shippingZone(bad)).toThrow(ShippingError);
  });
  it("refuses a PIN it cannot place, rather than charging the Other states rate", () => {
    for (const bad of ["100001", "290001", "350001", "540001", "650001", "870001", "900001", "999999"]) expect(() => shippingZone(bad), bad).toThrow(ShippingError);
  });
  it("still accepts PINs next to the unused numbers", () => {
    for (const good of ["110001", "282001", "360001", "530001", "560001", "641001", "670001", "851101"]) expect(() => shippingZone(good), good).not.toThrow();
  });
  it("refuses an empty order", () => {
    expect(() => quoteShipping(0, "638001")).toThrow(ShippingError);
  });
});

describe("tax", () => {
  it("adds nothing on top, as the tariff already includes GST, and the total equals the charge", () => {
    const q = quoteShipping(2, "302001");
    expect(q.tax).toBe(0);
    expect(q.total).toBe(84);
  });
});

describe("what the buyer is charged", () => {
  it("sends Razorpay the products plus the delivery charge, in paise", () => {
    const { total } = quoteShipping(3, "400001");
    expect(orderAmountPaise([{ unit_price: 499, quantity: 3 }], total)).toBe((499 * 3 + 130) * 100);
  });
  it("ignores any delivery charge or total sent by the browser", () => {
    const parsed = orderSchema.parse({
      idempotencyKey: "3f0c1f4e-8a2b-4c1d-9e5f-1a2b3c4d5e6f",
      items: [{ productId: "3f0c1f4e-8a2b-4c1d-9e5f-1a2b3c4d5e6f", size: "M", quantity: 1 }],
      customerName: "Test Buyer",
      phone: "9876543210",
      email: "buyer@example.com",
      addressLine: "1 Test Street",
      city: "Erode",
      state: "Tamil Nadu",
      postcode: "638001",
      paymentMethod: "razorpay",
      shipping: 0,
      total: 1,
    });
    expect(parsed).not.toHaveProperty("shipping");
    expect(parsed).not.toHaveProperty("total");
    expect(orderSchema.shape.paymentMethod.safeParse("cod").success).toBe(false);
  });
});
