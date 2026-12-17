import { describe, expect, it } from "vitest";
import { quoteShipping, ShippingError, shippingCharge, shippingZone, type ShippingZone } from "@/lib/shipping";

// A PIN in each zone, parcels leaving Erode.
const PIN: Record<ShippingZone, string> = { local: "638001", state: "636001", metro: "400001", other: "302001" };
const ZONES: ShippingZone[] = ["local", "state", "metro", "other"];

// quantity -> [local, state, metro, other], from the tariff image.
const EXPECTED: Record<number, number[]> = {
  1: [32, 37, 40, 41],
  2: [37, 52, 60, 67],
  3: [42, 68, 83, 94],
  4: [53, 94, 118, 136],
  5: [67, 118, 148, 171],
  6: [67, 118, 148, 171],
  7: [81, 142, 177, 207],
  8: [81, 142, 177, 207],
  9: [96, 165, 207, 242],
  10: [96, 165, 207, 242],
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
    expect(shippingCharge(1500, "other").charge).toBe(94);
    expect(shippingCharge(2000, "other").charge).toBe(136);
    expect(shippingCharge(2001, "other").charge).toBe(171);
    expect(shippingCharge(3000, "other").charge).toBe(171);
    expect(shippingCharge(3500, "metro").charge).toBe(177);
    expect(shippingCharge(4500, "metro").charge).toBe(207);
    expect(shippingCharge(5000, "state").charge).toBe(165);
  });
});

describe("above 5 kg: each extra kilogram or part of one, once", () => {
  it("adds the extra-kg rate per started kilogram", () => {
    expect(shippingCharge(5001, "other").charge).toBe(242 + 35);
    expect(shippingCharge(5500, "other").charge).toBe(242 + 35);
    expect(shippingCharge(6000, "other").charge).toBe(242 + 35);
    expect(shippingCharge(6500, "other").charge).toBe(242 + 70);
    expect(shippingCharge(7000, "other").charge).toBe(242 + 70);
    expect(shippingCharge(6000, "local").charge).toBe(96 + 18);
    expect(shippingCharge(7000, "state").charge).toBe(165 + 48);
    expect(shippingCharge(7000, "metro").charge).toBe(207 + 60);
  });
  it("quotes 11 and 12 products", () => {
    expect(quoteShipping(11, "302001").charge).toBe(277);
    expect(quoteShipping(12, "302001").charge).toBe(277);
    expect(quoteShipping(13, "302001").charge).toBe(312);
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
  it("adds nothing on top, as the tariff already includes GST, and the total equals the charge", () => {
    const q = quoteShipping(2, "302001");
    expect(q.tax).toBe(0);
    expect(q.total).toBe(67);
  });
});
