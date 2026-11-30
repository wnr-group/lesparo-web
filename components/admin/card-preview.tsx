"use client";

import { ProductCard } from "@/components/site/product-card";
import type { ProductCard as Product, ProductImage } from "@/lib/catalogue/queries";

/** The card-relevant fields as the form currently has them. */
export type Draft = { name: string; fabric: string; description: string; categoryId: string; price: string; quoteEnabled: boolean; retailEnabled: boolean };

/** The product card exactly as the shop draws it, updating as the form is edited. Clicks are inert; hover still works. */
export function CardPreview({ draft, images, categories }: { draft: Draft; images: ProductImage[]; categories: { id: string; name: string; slug: string }[] }) {
  const category = categories.find((c) => c.id === draft.categoryId) ?? null;
  const price = Number.parseFloat(draft.price);
  const product: Product = {
    id: "preview",
    name: draft.name.trim() || "Product name",
    slug: "preview",
    fabric: draft.fabric.trim() || null,
    sizes: [],
    packing: null,
    description: draft.description.trim() || null,
    quoteEnabled: draft.quoteEnabled,
    retailEnabled: draft.retailEnabled,
    price: draft.retailEnabled && Number.isFinite(price) ? price : null,
    currency: "INR",
    category: category ? { name: category.name, slug: category.slug } : null,
    images,
    stock: { level: "untracked", total: 0 },
    soldOutSizes: [],
  };

  return (
    <div>
      <div
        className="mx-auto max-w-[19rem]"
        onClickCapture={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <ProductCard product={product} />
      </div>
      <ul className="mt-4 space-y-1 text-xs text-muted">
        <li>Updates as you edit. Hover the card to see the second photo and the action buttons.</li>
        {images.length === 0 && <li>No photos yet: add them and they appear here.</li>}
        {images.length === 1 && <li>Add a second photo to get the hover swap.</li>}
        {draft.retailEnabled && !Number.isFinite(price) && <li>Retail is on but no price is set, so the card shows no price.</li>}
        <li>Sizes are not shown on the card; they appear on the product page.</li>
      </ul>
    </div>
  );
}
