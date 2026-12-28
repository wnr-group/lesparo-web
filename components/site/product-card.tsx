import { Flame } from "lucide-react";
import Link from "next/link";
import { ViewTransition } from "react";
import type { ProductCard as Product } from "@/lib/catalogue/queries";
import { deptClass } from "@/lib/departments";
import { formatPrice } from "@/lib/format";
import { stockLabel } from "@/lib/inventory/status";
import { ImagePlaceholder } from "./image-placeholder";
import { PhotoPending } from "./photo-pending";
import { ProductCardPhotos } from "./product-card-photos";
import { QuickAddButton } from "./quick-add";
import { AutoLoadList } from "./auto-load-list";
import { WishlistButton } from "./wishlist";

/**
 * Catalogue tile in the style of a modern sportswear store: a tall, softly rounded photograph on a grey plate, the second photo on
 * hover, a pill "Add to cart" that rises over the bottom of the photo on hover (always visible on touch screens), a dot per photo,
 * a two-line name and a bold price. The category is a small chip on the photograph.
 * The plate keeps the same view-transition name as the product page gallery, so it morphs across the navigation.
 */
export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const [primary, secondary] = product.images;
  const stockText = stockLabel(product.stock);
  // Out of stock: no one-tap add to cart (the order would be refused anyway).
  const retail = product.retailEnabled && product.price !== null;
  const sizes = "(min-width: 1536px) 18vw, (min-width: 1280px) 22vw, (min-width: 640px) 30vw, 46vw";
  const buyable = retail && product.stock.level !== "out" ? { id: product.id, slug: product.slug, name: product.name, image: primary?.url ?? null, price: product.price!, priceLarge: product.priceLarge, currency: product.currency, sizes: product.sizes, soldOutSizes: product.soldOutSizes, colours: product.colours } : null;
  return (
    <article className="group relative flex h-full flex-col">
      <ViewTransition name={`product-${product.id}`} share="morph" default="none">
        <div className="relative aspect-[2/3] overflow-hidden rounded-[1.25rem] bg-[#eceef5] ring-1 ring-[#e1e4f0] transition-shadow duration-500 group-hover:shadow-[0_22px_40px_-24px_rgb(18_22_76/0.55)]">
          {primary ? <ProductCardPhotos primary={primary} secondary={secondary} sizes={sizes} priority={priority} /> : <ImagePlaceholder />}

          {product.category && (
            <span className={`${deptClass(product.category.slug) ?? ""} absolute left-2.5 top-2.5 z-[5] rounded-full bg-white/90 px-2.5 py-1 text-[0.6rem] font-bold uppercase tracking-[0.14em] text-[var(--dept,var(--color-indigo))] backdrop-blur-sm max-sm:left-1.5 max-sm:top-1.5 max-sm:px-1.5 max-sm:py-0.5 max-sm:text-[0.48rem] max-sm:tracking-[0.06em]`}>
              {product.category.name}
            </span>
          )}

          <WishlistButton slug={product.slug} name={product.name} className="absolute right-2 top-2 z-10 max-sm:right-1.5 max-sm:top-1.5 max-sm:size-7 max-sm:[&_svg]:size-3.5" />

          {stockText && (
            <span className={`absolute bottom-3 left-2.5 z-[5] inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.66rem] font-bold ${product.stock.level === "out" ? "bg-danger text-white" : "bg-[#fff1cc] text-[#8a5a12] ring-1 ring-[#f0c35a]"}`}>
              {product.stock.level === "low" && <Flame aria-hidden className="size-3.5 fill-[#f59e0b] text-[#d9480f] motion-safe:animate-[flame_1.4s_ease-in-out_infinite]" />}
              {stockText}
            </span>
          )}

          {buyable && (
            // Hover or focus on pointer devices; always visible on touch screens, where there is no hover.
            <div className="absolute bottom-3 right-3 z-10 max-sm:bottom-1.5 max-sm:right-1.5 max-sm:[&_button]:size-7 max-sm:[&_button_svg]:size-3.5 transition-[opacity,transform] duration-300 [@media(hover:hover)]:translate-y-3 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:translate-y-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100">
              <QuickAddButton product={buyable} />
            </div>
          )}
        </div>
      </ViewTransition>

      {product.images.length > 1 && (
        <div aria-hidden className="mt-2.5 flex justify-center gap-1">
          {product.images.slice(0, 4).map((img, i) => (
            <span key={img.url} className={`size-1.5 rounded-full transition-colors duration-300 ${i === 0 ? "bg-indigo-deep group-hover:bg-sand" : i === 1 ? "bg-sand group-hover:bg-indigo-deep" : "bg-sand"}`} />
          ))}
        </div>
      )}

      <div className={`flex flex-1 flex-col px-0.5 ${product.images.length > 1 ? "mt-2" : "mt-3.5"}`}>
        <h3 className="line-clamp-2 min-h-[2.6em] text-[0.95rem] font-semibold leading-[1.3] text-indigo-deep">
          <Link href={`/products/${product.slug}`} className="after:absolute after:inset-0 after:content-['']">
            <span className="hline">{product.name}</span>
            {/* Placed against the card, so it lies exactly over the photograph above. */}
            <PhotoPending className="inset-x-0 top-0 z-[6] aspect-[2/3] rounded-[1.25rem]" />
          </Link>
        </h3>
        <p className="mt-0.5 truncate text-[0.78rem] text-muted">
          {product.fabric ?? product.category?.name ?? "LESPARO"}
          {product.sizes.length > 0 && ` · ${product.sizes.length} sizes`}
        </p>
        {/* The real description when the catalogue has one; otherwise a short placeholder line until it is written. */}
        <p className="mt-1.5 line-clamp-2 text-[0.8rem] leading-snug text-ink-soft">{product.description?.trim() || `${product.category?.name ?? "Garment"} from LESPARO, Erode. Details coming soon.`}</p>
        <p className="mt-auto flex flex-wrap items-baseline gap-x-2.5 gap-y-1 pt-2.5">
          {retail ? (
            <span className="font-sport text-[1.3rem] font-extrabold tabular-nums tracking-tight text-indigo-deep">{formatPrice(product.price!, product.currency)}</span>
          ) : (
            <span className="text-[0.85rem] font-semibold text-ink-soft">Price on enquiry</span>
          )}
          {product.quoteEnabled && retail && <span className="rounded-full bg-success-soft px-2 py-0.5 text-[0.66rem] font-bold text-success">Bulk rates on enquiry</span>}
        </p>
      </div>
    </article>
  );
}

/** Two columns on phones, three on tablets, four on desktop and wide screens. `reveal` rises each card in (quickly) as it scrolls into view. */
export function ProductGrid({ products, priorityCount = 0, reveal = false, step }: { products: Product[]; priorityCount?: number; reveal?: boolean; /** Show this many first, then more as the shopper scrolls. */ step?: number }) {
  const className = "grid-quick grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-4 xl:grid-cols-4 xl:gap-x-5 xl:gap-y-10";
  const items = products.map((p, i) => (
    <li key={p.id} data-reveal={reveal ? "up" : undefined} style={reveal ? { ["--delay" as string]: `${(i % 4) * 90}ms` } : undefined}>
      <ProductCard product={p} priority={i < priorityCount} />
    </li>
  ));
  return step ? <AutoLoadList items={items} step={step} className={className} /> : <ul className={className}>{items}</ul>;
}
