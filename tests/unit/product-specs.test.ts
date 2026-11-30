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
