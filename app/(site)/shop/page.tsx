import type { Metadata } from "next";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { CatalogueBrowser, CatalogueSkeleton } from "@/components/site/catalogue-browser";
import type { CategoryOption } from "@/components/site/catalogue-filters";
import { getCategoryTree, type CategoryNode } from "@/lib/catalogue/queries";
import { SplitWords } from "@/components/site/split-words";
import { CollectionBanner } from "@/components/site/collection-banner";

export const metadata: Metadata = {
  title: "Shop all products",
  description: "Browse the full LESPARO catalogue: gents shorts, tracks, 3/4ths and hoodies.",
  alternates: { canonical: "/shop" },
};

/** The shop promo film, if one has been added at public/videos/shop-banner.mp4. Without it the banner keeps its photograph. */
const shopVideo = () => (existsSync(join(process.cwd(), "public", "videos", "shop-banner.mp4")) ? "/videos/shop-banner.mp4" : undefined);

/** A category followed by everything beneath it, each indented one step further (Gents, then Shorts, Tracks ...). */
const asOptions = (node: CategoryNode, depth: number): CategoryOption[] => [{ slug: node.slug, name: node.name, depth }, ...node.children.flatMap((c) => asOptions(c, depth + 1))];

async function ShopCatalogue({ searchParams }: { searchParams: PageProps<"/shop">["searchParams"] }) {
  const tree = await getCategoryTree();
  // Fabric Unstitched is not offered as a shop filter.
  const categoryOptions = tree.filter((t) => t.slug !== "fabric-unstitched").flatMap((t) => asOptions(t, 0));
  return <CatalogueBrowser searchParams={searchParams} basePath="/shop" categoryOptions={categoryOptions} />;
}

export default function ShopPage(props: PageProps<"/shop">) {
  return (
    <>
      <CollectionBanner video={shopVideo()}>
        <p className="eyebrow !text-white/60">Catalogue</p>
        <h1 className="mt-3 font-display text-[clamp(2.4rem,1.4rem+4vw,5rem)] font-extrabold uppercase leading-[0.95] tracking-tight">
          <SplitWords onLoad>All</SplitWords> <SplitWords onLoad className="text-white/55">products</SplitWords>
        </h1>
        <p className="mt-5 max-w-md text-white/70">The full LESPARO range. Search, filter by category, fabric, size or price, or send us a wholesale enquiry for bulk pricing.</p>
        <div className="mt-8">
          <Link href="/wholesale#enquire" className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-bold text-ink transition-transform hover:-translate-y-0.5">
            Wholesale enquiry <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </CollectionBanner>
      <div className="mx-auto mt-10 max-w-page px-4 pb-16 sm:px-6 lg:px-10 lg:pb-20">
        <Suspense fallback={<CatalogueSkeleton />}>
          <ShopCatalogue searchParams={props.searchParams} />
        </Suspense>
      </div>
    </>
  );
}
