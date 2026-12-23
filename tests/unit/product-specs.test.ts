import { describe, expect, it } from "vitest";
import { composeSpecs, highlightSpecs, splitSpecs } from "@/lib/catalogue/product-specs";
import { productSchema } from "@/lib/validation/catalogue";

describe("product details in the admin form", () => {
  const stored = [
    { label: "Suitable for", value: "Daily wear, Travel" },
    { label: "Feature", value: "Soft cotton: Feels easy. Lasts well." },
    { label: "Feature", value: "Elastic waistband" },
    { label: "Fit", value: "Regular" },
    { label: "Care instruction", value: "Wash cold" },
    { label: "Care instruction", value: "Dry in shade" },
    { label: "Size guide", value: "M: 30 in\nL: 32 in" },
  ];

  it("comes back unchanged after being split into fields and saved", () => {
    expect(composeSpecs(splitSpecs(stored))).toEqual(stored);
  });

  it("keeps each page section out of the highlights, and drops blank fields", () => {
    expect(highlightSpecs(stored)).toEqual([{ label: "Fit", value: "Regular" }]);
    expect(composeSpecs({ features: [{ title: " ", text: "" }], suitable: "", care: "\n \n", sizeGuide: " ", others: [{ label: "Fit", value: "" }] })).toEqual([]);
  });

  it("reports a line that is too long instead of silently saving nothing", () => {
    const input = { name: "Test", slug: "test", categoryId: "", quoteEnabled: "on", specs: [{ label: "Feature", value: "x".repeat(1001) }] };
    expect(productSchema.safeParse(input).success).toBe(false);
  });
});

describe("size chart, origin and delivery wording", () => {
  it("keeps a product's own values through a save", () => {
    const parts = { ...splitSpecs([]), origin: "Bangladesh", delivery: { Delivery: "Ships in 2 days" }, sizeChart: { sizes: ["M", "L"], rows: [{ label: "Chest", values: [20, ""] }] } };
    const again = splitSpecs(composeSpecs(parts));
    expect(again.origin).toBe("Bangladesh");
    expect(again.delivery).toEqual({ Delivery: "Ships in 2 days" });
    expect(again.sizeChart).toEqual({ sizes: ["M", "L"], rows: [{ label: "Chest", values: ["20", ""] }] });
    expect(again.others).toEqual([]);
  });
  it("tells a hidden chart from the standard one", () => {
    expect(splitSpecs(composeSpecs({ ...splitSpecs([]), sizeChart: null })).sizeChart).toBeNull();
    expect(splitSpecs(composeSpecs(splitSpecs([]))).sizeChart).toBeUndefined();
  });
});
