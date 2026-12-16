import { describe, expect, it } from "vitest";
import { quoteShipping, ShippingError, shippingCharge, shippingZone, type ShippingZone } from "@/lib/shipping";

// A PIN in each zone, parcels leaving Erode.
const PIN: Record<ShippingZone, string> = { local: "638001", state: "636001", metro: "400001", other: "302001" };
const ZONES: ShippingZone[] = ["local", "state", "metro", "other"];

// quantity -> [local, state, metro, other], from the tariff image.
const EXPECTED: Record<number, number[]> = {
  1: [27, 31, 34, 35],
  2: [31, 44, 51, 57],
  3: [36, 58, 70, 80],
  4: [45, 80, 100, 115],
  5: [57, 100, 125, 145],
  6: [57, 100, 125, 145],
  7: [69, 120, 150, 175],
  8: [69, 120, 150, 175],
  9: [81, 140, 175, 205],
  10: [81, 140, 175, 205],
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
    expect(shippingCharge(1500, "other").charge).toBe(80);
    expect(shippingCharge(2000, "other").charge).toBe(115);
    expect(shippingCharge(2001, "other").charge).toBe(145);
    expect(shippingCharge(3000, "other").charge).toBe(145);
    expect(shippingCharge(3500, "metro").charge).toBe(150);
    expect(shippingCharge(4500, "metro").charge).toBe(175);
    expect(shippingCharge(5000, "state").charge).toBe(140);
  });
});

describe("above 5 kg: each extra kilogram or part of one, once", () => {
  it("adds the extra-kg rate per started kilogram", () => {
    expect(shippingCharge(5001, "other").charge).toBe(205 + 30);
    expect(shippingCharge(5500, "other").charge).toBe(205 + 30);
    expect(shippingCharge(6000, "other").charge).toBe(205 + 30);
    expect(shippingCharge(6500, "other").charge).toBe(205 + 60);
    expect(shippingCharge(7000, "other").charge).toBe(205 + 60);
    expect(shippingCharge(6000, "local").charge).toBe(81 + 15);
    expect(shippingCharge(7000, "state").charge).toBe(140 + 40);
    expect(shippingCharge(7000, "metro").charge).toBe(175 + 50);
  });
  it("quotes 11 and 12 products", () => {
    expect(quoteShipping(11, "302001").charge).toBe(235);
    expect(quoteShipping(12, "302001").charge).toBe(235);
    expect(quoteShipping(13, "302001").charge).toBe(265);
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
  it("refuses an empty order", () => {
    expect(() => quoteShipping(0, "638001")).toThrow(ShippingError);
  });
});

describe("tax", () => {
  it("is zero until a GST rate is configured, and the total equals the charge", () => {
    const q = quoteShipping(2, "302001");
    expect(q.tax).toBe(0);
    expect(q.total).toBe(57);
  });
});
