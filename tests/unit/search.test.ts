import { describe, expect, it } from "vitest";
import { searchProducts, type SearchableProduct } from "@/lib/catalogue/search";

const item = (name: string, category: string, colours: string[] = [], details: string[] = []): SearchableProduct => ({ name, category, colours, details, sku: null });

const rows = [
  item("Fusion T - Shirt", "T-Shirt", ["Black"], ["A polo-style tee. Pairs with track pants."]),
  item("Dosth Gents Shorts", "Shorts", ["Grey Melange"], ["Cotton rich. Wear with polos, black sneakers."]),
  item("Neve Mens Track", "Tracks", ["Black"]),
  item("Iron Hoodie", "Hoodies", ["Navy Blue"]),
  item("Air Force Gents 3/4th", "3/4th"),
];
const find = (q: string) => searchProducts(rows, q, (r) => r).map((r) => r.name);

describe("shop search", () => {
  it.each(["T-shirts", "t-shirt", "tshirt", "t shirt", "tee"])("reads %s as T-shirt", (q) => expect(find(q)).toEqual(["Fusion T - Shirt"]));
  it.each(["hoodie", "Hoodies"])("handles the plural in %s", (q) => expect(find(q)).toEqual(["Iron Hoodie"]));
  it.each(["track pants", "trackpants", "tracks"])("reads %s as tracks", (q) => expect(find(q)).toEqual(["Neve Mens Track"]));
  it.each(["3/4", "3/4th"])("finds %s", (q) => expect(find(q)).toEqual(["Air Force Gents 3/4th"]));
  it("searches descriptions and colours", () => {
    expect(find("cotton")).toEqual(["Dosth Gents Shorts"]);
    expect(find("polo")).toEqual(["Fusion T - Shirt"]);
    expect(find("black")).toEqual(["Fusion T - Shirt", "Neve Mens Track"]);
    expect(find("grey shorts")).toEqual(["Dosth Gents Shorts"]);
  });
  it("ignores men's, and shows everything for punctuation alone", () => {
    expect(find("men's shorts")).toEqual(["Dosth Gents Shorts"]);
    expect(find("%%")).toHaveLength(rows.length);
  });
});
