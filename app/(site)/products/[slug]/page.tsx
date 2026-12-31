import { stockLabel } from "@/lib/inventory/status";
import { ReleaseHolds } from "@/components/site/release-holds";
import { ArrowRight, ChevronDown, ChevronRight, ClipboardList, Flame, Globe, Heart, HelpCircle, Info, Layers, Package, RotateCcw, Ruler, ShieldCheck, Shirt, Store, Truck, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BirdBlink } from "@/components/site/bird-blink";
import { RetailPurchase } from "@/components/site/cart";
import { LARGE_SIZES } from "@/lib/catalogue/size-price";
import { AddToEnquiryButton, EnquireNowLink } from "@/components/site/enquiry-list";
import { ColourGallery, ColourPicker, ColourProvider } from "@/components/site/product-colours";
import { ProductFeatures } from "@/components/site/product-features";
import { ShareButton } from "@/components/site/product-share";
import { suitableIcons } from "@/components/site/suitable-icons";
import { RelatedProduct } from "@/components/site/product-related";
import { WishlistButton } from "@/components/site/wishlist";
import { Container } from "@/components/ui/primitives";
import { BUSINESS } from "@/lib/business";
import { arrangeColours, coloursFor } from "@/lib/catalogue/product-colours";
import { formatPrice } from "@/lib/format";
import { PLACEHOLDER_CARE, PLACEHOLDER_FEATURES, PLACEHOLDER_SIZE_NOTE, placeholderDescription } from "@/lib/catalogue/placeholder-content";
import { deliveryPoints, highlightSpecs, savedDelivery, savedSizeChart, SPEC_LABELS, specValues } from "@/lib/catalogue/product-specs";
import { getAllPublishedSlugs, getProductBySlug, getRelatedProducts } from "@/lib/catalogue/queries";
import { SizeChartTable } from "@/components/site/size-chart-table";
import { FitGuideModel } from "@/components/site/fit-guide-model";
import { getSizeChart, hasFitGuide } from "@/lib/catalogue/size-charts";

export async function generateStaticParams() {
  return (await getAllPublishedSlugs()).products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata(props: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await props.params;
  const p = await getProductBySlug(slug);
  if (!p) return { title: "Product not found" };
  const description =
    p.seoDescription ?? [p.name, p.fabric, p.sizes.length ? `sizes ${p.sizes.join(", ")}` : null, p.packing].filter(Boolean).join(" · ") + ". Wholesale enquiries welcome.";
  return {
    title: p.seoTitle ?? p.name,
    description,
    alternates: { canonical: `/products/${slug}` },
    openGraph: { title: p.name, description, images: p.images[0] ? [{ url: p.images[0].url, width: 513, height: 655 }] : [] },
  };
}

function Disclosure({ title, icon: Icon, children, open }: { title: string; icon: LucideIcon; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="acc group border-b border-line">
      <summary className="flex cursor-pointer list-none items-center gap-2.5 py-4 text-[0.95rem] font-semibold text-indigo-deep [&::-webkit-details-marker]:hidden">
        <Icon className="size-[1.15rem] shrink-0" aria-hidden />
        {title}
        <span aria-hidden className="ml-auto grid size-8 place-items-center rounded-full bg-white shadow-[0_2px_10px_-2px_rgb(18_22_76/0.2)]">
          <ChevronDown className="size-4 transition-transform duration-300 group-open:rotate-180" />
        </span>
      </summary>
      <div className="pb-5">{children}</div>
    </details>
  );
}

/** "Suitable for" uses the brand blue with black: a pale blue tile with a solid blue icon. */
const TILE = "bg-indigo-50 ring-indigo-100";
const TILE_ICON = "bg-indigo-deep text-white";

/** Heading with a short accent bar. */
function PanelTitle({ id, children }: { id: string; children: string }) {
  return (
    <h2 id={id} className="flex items-center gap-2.5 text-[1.05rem] font-bold text-indigo-deep">
      <span aria-hidden className="h-5 w-1.5 rounded-full bg-indigo-deep" />
      {children}
    </h2>
  );
}

const HIGHLIGHT_ICONS: Record<string, LucideIcon> = { "Country of origin": Globe, "Product type": Shirt, Fabric: Layers, Sizes: Ruler, Packing: Package };

async function ProductView({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) notFound();
  const related = await getRelatedProducts(p.categoryId, p.id);

  // Real content wins; where a product has none yet, neutral placeholders keep the page complete (see lib/catalogue/placeholder-content.ts).
  const features = p.specs.filter((s) => s.label === "Feature").map((f) => f.value);
  const description = p.description || placeholderDescription(p);
  const suitableFor = p.specs.find((s) => s.label === "Suitable for")?.value.split(",").map((s) => s.trim()).filter(Boolean) ?? [];

  const ownCare = specValues(p.specs, SPEC_LABELS.care);
  const care = ownCare.length ? ownCare : PLACEHOLDER_CARE;
  const ownSizeGuide = specValues(p.specs, SPEC_LABELS.sizeGuide)[0];
  // The chart saved on the product wins over the standard one; a saved "no chart" hides it.
  const ownChart = savedSizeChart(p.specs);
  const sizeChart = ownChart === undefined ? getSizeChart(p.slug, p.category?.slug ?? "", p.sizes) : ownChart;
  const sizeGuide = ownSizeGuide ?? (sizeChart ? null : PLACEHOLDER_SIZE_NOTE);

  // Key highlights: only facts we hold; anything the catalogue does not record is left out.
  const highlights = [
    { label: "Country of origin", value: specValues(p.specs, SPEC_LABELS.origin)[0] ?? "India" },
    { label: "Product type", value: specValues(p.specs, SPEC_LABELS.type)[0] ?? p.category?.name ?? "Garment" },
    p.fabric && { label: "Fabric", value: p.fabric },
    p.sizes.length > 0 && { label: "Sizes", value: p.sizes.join(", ") },
    p.packing && { label: "Packing", value: p.packing },
    ...highlightSpecs(p.specs),
  ].filter(Boolean) as { label: string; value: string }[];

  // Structured data: verified facts, plus the retail price only when the admin has switched retail on.
  const retail = p.retailEnabled && p.price !== null;
  const largeSizes = p.priceLarge != null ? p.sizes.filter((z) => LARGE_SIZES.includes(z)) : [];
  const stockText = stockLabel(p.stock);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    image: p.images.map((i) => i.url),
    brand: { "@type": "Brand", name: "LESPARO" },
    ...(p.category && { category: p.category.name }),
    ...(p.sku && { sku: p.sku }),
    ...(p.fabric && { material: p.fabric }),
    ...(retail && { offers: { "@type": "Offer", price: p.price, priceCurrency: p.currency, url: `/products/${p.slug}` } }),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="text-[0.8rem] text-muted">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link href="/shop" className="link-draw">
              Shop
            </Link>
          </li>
          {p.category && (
            <li className="flex items-center gap-1.5">
              <ChevronRight className="size-3.5" aria-hidden />
              <Link href={`/collections/${p.category.slug}`} className="link-draw">
                {p.category.name}
              </Link>
            </li>
          )}
          <li className="flex min-w-0 items-center gap-1.5">
            <ChevronRight className="size-3.5 shrink-0" aria-hidden />
            <span aria-current="page" className="truncate text-ink">
              {p.name}
            </span>
          </li>
        </ol>
      </nav>

      <ColourProvider key={p.id} initialSize={p.sizes.length === 1 && !p.soldOutSizes.includes(p.sizes[0]) ? p.sizes[0] : null} colours={arrangeColours(coloursFor(p.slug, p.specs), p.images.map((i) => i.url))}>
      <div className="mt-5 grid gap-8 lg:grid-cols-[auto_minmax(0,1fr)] xl:gap-12">
        <div className="min-w-0 lg:sticky lg:top-28 lg:self-start motion-safe:animate-[rise_0.8s_var(--ease-out-soft)_both]">
          <ColourGallery images={p.images} name={p.name} productId={p.id} />
        </div>

        <div className="min-w-0 motion-safe:animate-[rise_0.8s_var(--ease-out-soft)_0.12s_both]">
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-[clamp(1.35rem,1.15rem+0.7vw,1.7rem)] font-semibold leading-snug tracking-tight text-indigo-deep">{p.name}</h1>
            <div className="flex shrink-0 items-center gap-1">
              <WishlistButton slug={p.slug} name={p.name} />
              <ShareButton title={p.name} />
            </div>
          </div>
          {retail && (
            <p className="mt-2 flex flex-wrap items-baseline gap-x-3">
              <span className="font-sport text-[1.75rem] font-extrabold tabular-nums tracking-tight text-indigo-deep">{formatPrice(p.price!, p.currency)}</span>
              <span className="text-[0.82rem] font-semibold text-offer">(Inclusive of taxes)</span>
              <span className="text-xs text-muted">per piece</span>
            </p>
          )}
          {retail && largeSizes.length > 0 && <p className="mt-1 text-sm text-ink-soft">{`${largeSizes.join(", ")}: ${formatPrice(p.priceLarge!, p.currency)} per piece`}</p>}
          {(p.stock.level === "out" || p.soldOutSizes.length > 0) && <ReleaseHolds productId={p.id} />}
          {stockText && (
            <p className={`mt-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[0.78rem] font-bold ${p.stock.level === "out" ? "bg-danger text-white" : "bg-[#fff1cc] text-[#8a5a12] ring-1 ring-[#f0c35a]"}`}>
              {p.stock.level === "low" && <Flame aria-hidden className="size-4 fill-[#f59e0b] text-[#d9480f] motion-safe:animate-[flame_1.4s_ease-in-out_infinite]" />}
              {stockText}
            </p>
          )}

          {p.quoteEnabled && (
            <a href="#wholesale-heading" className="mt-4 flex w-fit max-w-full items-center gap-3 rounded-lg bg-gradient-to-r from-indigo-100 to-indigo-50 py-2.5 pl-3 pr-5 text-[0.85rem] text-indigo-deep transition-colors hover:from-indigo-200">
              <Store className="size-5 shrink-0 text-indigo" aria-hidden />
              <span>
                Buying for a shop? <strong className="font-semibold">Get bulk and wholesale rates</strong> on this style.
              </span>
            </a>
          )}

          <ColourPicker images={p.images} />

          {p.sizes.length > 0 && !retail && (
            <div className="mt-6 border-t border-line pt-5">
              <p className="text-base font-semibold text-indigo-deep">Size</p>
              <ul className="mt-3 flex flex-wrap gap-2.5">
                {p.sizes.map((z) => (
                  <li key={z} className="grid h-11 min-w-11 place-items-center rounded-lg bg-white px-3 text-sm font-semibold text-ink ring-1 ring-line">
                    {z}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {retail && (
            <div className="mt-6 border-t border-line pt-5">
              <RetailPurchase photos={p.images} product={{ id: p.id, slug: p.slug, name: p.name, image: p.images[0]?.url ?? null, price: p.price!, priceLarge: p.priceLarge, currency: p.currency, sizes: p.sizes, soldOutSizes: p.soldOutSizes }} />
            </div>
          )}

          {/* Right under the buy buttons, where the size is being chosen. */}
          <div className="mt-4 border-t border-line [&>details]:border-b-0">
            <Disclosure title="Size guide" icon={Ruler}>
              {sizeChart && <SizeChartTable chart={sizeChart} unlisted={p.sizes.filter((size) => !sizeChart.sizes.includes(size))} />}
              {hasFitGuide(p.category?.slug ?? "") && <FitGuideModel />}
              {sizeGuide && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-soft first:mt-0">{p.sizes.length && !sizeChart ? `Sizes: ${p.sizes.join(", ")}. ` : ""}{sizeGuide}</p>}
            </Disclosure>
          </div>

          {p.quoteEnabled && (
            <section aria-labelledby="wholesale-heading" className="border-t border-line pt-5" id={retail ? undefined : "buy"}>
              <h2 id="wholesale-heading" className="flex scroll-mt-28 items-center gap-2 text-base font-semibold text-indigo-deep">
                <Store className="size-[1.15rem]" aria-hidden /> Wholesale &amp; bulk
              </h2>
              <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-ink-soft">Shops, showrooms and resellers: ask for bulk pricing, pack sizes and supply details. Wholesale rates are quoted, not listed.</p>
              <div className="mt-3 grid max-w-md gap-2.5 sm:grid-cols-2">
                <EnquireNowLink slug={p.slug} />
                <AddToEnquiryButton variant="flat" product={{ id: p.id, slug: p.slug, name: p.name }} />
              </div>
            </section>
          )}

          {suitableFor.length > 0 && (
            <section aria-labelledby="suitable-for" className="mt-6 border-t border-line pt-5">
              <PanelTitle id="suitable-for">Suitable for</PanelTitle>
              <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {suitableIcons(suitableFor, "size-4").map(({ use, icon }) => (
                  <li key={use} className={`group/u flex items-center gap-2 rounded-xl p-1.5 text-[0.78rem] font-semibold leading-snug text-[#14151f] ring-1 transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-16px_rgb(20_21_31/0.45)] ${TILE}`}>
                    <span className={`grid size-8 shrink-0 place-items-center rounded-lg transition-transform duration-300 group-hover/u:-rotate-6 group-hover/u:scale-110 ${TILE_ICON}`}>
                      {icon}
                    </span>
                    {use}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="highlights" className="mt-6 border-t border-line pt-5">
            <PanelTitle id="highlights">Key highlights</PanelTitle>
            {/* Deliberately lighter than "Suitable for": no tiles, thin outline icons and hairlines between the rows. */}
            <dl className="mt-2 grid grid-cols-2 gap-x-8">
              {highlights.map((h) => {
                const Icon = HIGHLIGHT_ICONS[h.label] ?? Info;
                return (
                  <div key={h.label + h.value} className="relative border-b border-line py-3.5 pl-9">
                    <dt className="text-[0.8rem] text-muted">
                      <Icon aria-hidden className="absolute left-0 top-1/2 size-[1.35rem] -translate-y-1/2 text-indigo/70" strokeWidth={1.5} />
                      {h.label}
                    </dt>
                    <dd className="mt-0.5 text-[0.92rem] font-semibold text-indigo-deep">{h.value}</dd>
                  </div>
                );
              })}
            </dl>
          </section>

          <ul className="mt-5 grid gap-4 rounded-2xl bg-indigo-50 px-5 py-5 ring-1 ring-indigo-100 sm:grid-cols-3">
            {[
              { icon: ShieldCheck, label: "Quality checked", note: "Made in Erode" },
              { icon: Truck, label: "Ships across India", note: "Details at checkout" },
              { icon: RotateCcw, label: "Easy support", note: BUSINESS.email },
            ].map(({ icon: Icon, label, note }) => (
              <li key={label} className="flex items-center gap-3 sm:justify-center">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-indigo ring-1 ring-indigo-100">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="leading-tight">
                  <span className="block text-[0.85rem] font-bold text-indigo-deep">{label}</span>
                  <span className="mt-0.5 block text-[0.74rem] text-ink-soft">{note}</span>
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-6 rounded-xl bg-white px-5 ring-1 ring-line [&>details:last-child]:border-b-0">
            <Disclosure title="Product details" icon={ClipboardList} open>
              <p className="max-w-prose whitespace-pre-line text-sm leading-relaxed text-ink-soft">{description}</p>
              {/* Real features have their own section below; the short placeholder lines stay here. */}
              {features.length === 0 && (
                <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-soft marker:text-indigo">
                  {PLACEHOLDER_FEATURES.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              )}
            </Disclosure>
            <Disclosure title="Care instructions" icon={Heart}>
              {p.fabric && <p className="mb-3 text-sm font-medium text-ink">{p.fabric}</p>}
              <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-soft marker:text-indigo">
                {care.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </Disclosure>
            <Disclosure title="Delivery, returns & wholesale" icon={Truck}>
              <dl className="space-y-3 text-sm">
                {deliveryPoints(savedDelivery(p.specs)).map((d) => (
                  <div key={d.title}>
                    <dt className="flex items-center gap-2 font-semibold text-ink">
                      {d.title === "Wholesale" && <Store className="size-4 text-indigo" aria-hidden />}
                      {d.title}
                    </dt>
                    <dd className="mt-0.5 text-ink-soft">
                      {d.body}
                      {d.title === "Returns & exchange" && (
                        <span className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-medium">
                          <Link href="/policies/shipping-returns" className="text-indigo underline underline-offset-4">
                            Returns and exchange policy
                          </Link>
                          <a href={`mailto:${BUSINESS.email}?subject=${encodeURIComponent(`Return or exchange: ${p.name}`)}`} className="text-indigo underline underline-offset-4">
                            Email us about a return
                          </a>
                        </span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </Disclosure>
            <Disclosure title="Questions?" icon={HelpCircle}>
              <p className="text-sm leading-relaxed text-ink-soft">
                Email us at{" "}
                <a href={`mailto:${BUSINESS.email}`} className="font-medium text-ink underline underline-offset-4">{BUSINESS.email}</a>
                .
              </p>
            </Disclosure>
          </div>
          {p.sku && <p className="mt-3 text-right text-[0.78rem] font-medium text-indigo-deep">SKU ID: {p.sku}</p>}
        </div>
      </div>
      </ColourProvider>

      {features.length > 0 && <ProductFeatures features={features} image={p.images[0]} category={p.category?.slug ?? ""} label={p.fabric ?? p.name} />}

      {related.length > 0 && (
        <section className="mt-10 border-t border-line pt-8" aria-labelledby="related">
          <div className="flex items-end justify-between gap-6">
            <h2 id="related" className="font-display text-[clamp(1.5rem,1.1rem+1.5vw,2.3rem)] font-bold tracking-tight">
              More from {p.category?.name}
            </h2>
            {p.category && (
              <Link href={`/collections/${p.category.slug}`} className="link-draw hidden text-sm font-medium sm:inline">
                View all
              </Link>
            )}
          </div>
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
            {related.map((r, i) => (
              <li key={r.id} data-reveal="up" style={{ ["--delay" as string]: `${(i % 4) * 90}ms` }}>
                <RelatedProduct product={r} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Phones: the buy panel sits below the gallery, so keep the call to action in reach. */}
      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-4 border-t border-line bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <span className="min-w-0 truncate text-sm font-semibold">{retail ? formatPrice(p.price!, p.currency) : p.name}</span>
        <a href="#buy" className="inline-flex h-11 shrink-0 items-center rounded-md bg-ink px-6 text-sm font-semibold text-white">
          {retail ? "Buy now" : "Enquire"}
        </a>
      </div>
    </>
  );
}

export default function ProductPage(props: PageProps<"/products/[slug]">) {
  return (
    <Container className="py-8 pb-24 lg:py-12 lg:pb-14">
      <Suspense fallback={<BirdBlink className="min-h-[60vh]" />}>
        <ProductView params={props.params} />
      </Suspense>
    </Container>
  );
}
