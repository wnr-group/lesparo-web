"use client";

import { Heart } from "lucide-react";
import { useEffect, useState } from "react";
import { wishlistProducts } from "@/app/(site)/wishlist/actions";
import { ButtonLink } from "@/components/ui/button";
import type { ProductCard } from "@/lib/catalogue/queries";
import { ProductGrid } from "./product-card";
import { useWishlist } from "./wishlist";

export function WishlistView() {
  const { slugs, keep } = useWishlist();
  const [products, setProducts] = useState<ProductCard[] | null>(null);
  const [failed, setFailed] = useState(false);
  const key = slugs.join(",");

  useEffect(() => {
    if (!key) return;
    let current = true;
    const asked = key.split(",");
    wishlistProducts(asked)
      .then((found) => {
        if (!current) return;
        setProducts(found);
        setFailed(false);
        if (found.length < asked.length) keep(found.map((p) => p.slug), asked);
      })
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
    // keep is recreated on every render; the saved list is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!slugs.length)
    return (
      <div className="mt-10 flex flex-col items-center gap-4 border-y border-black/15 px-6 py-20 text-center">
        <Heart className="size-10 text-[#e10613]" strokeWidth={1.2} aria-hidden />
        <h2 className="font-display text-2xl font-bold">Your wishlist is empty</h2>
        <p className="max-w-sm text-ink-soft">Tap the heart on any product to save it here.</p>
        <ButtonLink href="/shop" className="!bg-black before:!bg-[#e10613]">Browse products</ButtonLink>
      </div>
    );

  // Filtering here makes a removed product disappear at once, without waiting for the server.
  const shown = (products ?? []).filter((p) => slugs.includes(p.slug));
  return (
    <div className="mt-10">
      {failed && (
        <p role="alert" className="mb-4 text-sm text-danger">
          We could not load your wishlist. Please refresh the page.
        </p>
      )}
      {!products && !failed && <p className="text-muted">Loading your wishlist…</p>}
      <ProductGrid products={shown} />
    </div>
  );
}
