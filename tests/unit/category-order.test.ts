import { describe, expect, it } from "vitest";
import { customerOrder } from "@/lib/catalogue/category-order";

const cat = (id: string, parent_id: string | null, display_order: number, is_published = true) => ({ id, parent_id, name: id, display_order, is_published });

describe("categories in the customer's order", () => {
  const ordered = customerOrder([cat("Fabric", null, 9), cat("Kids", "Garments", 1, false), cat("Kids Shorts", "Kids", 2), cat("Garments", null, 0), cat("Hoodies", "Garments", 5), cat("Gents", "Garments", 3)]);

  it("lists what is on the website first, as a tree in display order", () => {
    expect(ordered.filter((c) => c.visible).map((c) => [c.category.id, c.depth])).toEqual([["Garments", 0], ["Gents", 1], ["Hoodies", 1], ["Fabric", 0]]);
  });

  it("puts hidden categories last, including published ones under a hidden parent", () => {
    expect(ordered.slice(4).map((c) => c.label)).toEqual(["Garments › Kids", "Garments › Kids › Kids Shorts"]);
    expect(ordered.slice(4).every((c) => !c.visible)).toBe(true);
  });
});
