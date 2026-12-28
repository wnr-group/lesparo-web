import type { Metadata } from "next";
import { WishlistView } from "@/components/site/wishlist-view";
import { Container } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Your wishlist", robots: { index: false } };

export default function WishlistPage() {
  return (
    <div className="bg-white text-black [--color-indigo-deep:#000] [--color-indigo:#e10613] [--color-ink:#000] [--color-ink-soft:#000] [--color-muted:#000] [--color-sun:#e10613] [--color-success:#000] [--color-success-soft:#fff] [&_article_span.uppercase]:!text-black">
    <Container className="min-h-[60vh] py-12 lg:py-16">
      <p className="eyebrow">Retail</p>
      <h1 className="mt-3 font-display text-headline font-bold">Your wishlist</h1>
      <WishlistView />
    </Container>
    </div>
  );
}
