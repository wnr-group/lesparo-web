"use client";

import clsx from "clsx";
import { ChevronDown, ChevronRight, Globe, ImageIcon, Info, Layers, Package, RotateCcw, Ruler, ShieldCheck, Shirt, Store, Truck, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { featureIcons } from "@/components/site/feature-icons";
import { suitableIcons } from "@/components/site/suitable-icons";
import { BUSINESS } from "@/lib/business";
import { PLACEHOLDER_CARE, PLACEHOLDER_FEATURES, PLACEHOLDER_SIZE_NOTE, placeholderDescription } from "@/lib/catalogue/placeholder-content";
import { SizeChartTable } from "@/components/site/size-chart-table";
import { deliveryPoints, type Feature } from "@/lib/catalogue/product-specs";
import type { SizeChart } from "@/lib/catalogue/size-charts";
import { formatPrice } from "@/lib/format";

export type PagePreview = {
  images: { url: string; alt: string }[];
  name: string;
  categoryName: string | null;
  retail: boolean;
  price: string;
  quote: boolean;
  sizes: string[];
  uses: string[];
  fabric: string;
  packing: string;
  highlights: { label: string; value: string }[];
  description: string;
  care: string[];
  sizeGuide: string;
  sizeChart: SizeChart | null;
  origin: string;
  type: string;
  delivery: Record<string, string>;
  features: Feature[];
  sku: string;
  /** "Only 3 left" or "Out of stock", when the shop would show it. */
  stockText: string | null;
};

const ICONS: Record<string, LucideIcon> = { "Country of origin": Globe, "Product type": Shirt, Fabric: Layers, Sizes: Ruler, Packing: Package };

function Title({ children }: { children: string }) {
  return (
    <p className="flex items-center gap-2 text-[0.95rem] font-bold text-indigo-deep">
      <span aria-hidden className="h-4 w-1.5 rounded-full bg-indigo-deep" />
      {children}
    </p>
  );
}

function Fold({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group/f border-b border-line last:border-b-0">
      <summary className="flex cursor-pointer list-none items-center justify-between py-3 text-sm font-semibold text-indigo-deep [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown aria-hidden className="size-4 transition-transform group-open/f:rotate-180" />
      </summary>
      <div className="pb-4 text-[0.82rem] leading-relaxed text-ink-soft">{children}</div>
    </details>
  );
}

/**
 * The product details page as customers will see it, drawn from what is in the admin form right now. Nothing in it can be
 * ordered or followed. `wide` is the computer layout (photos beside the details); otherwise the phone layout.
 */
export function ProductPagePreview({ data, wide = false }: { data: PagePreview; wide?: boolean }) {
  const [shown, setShown] = useState(0);
  const image = data.images[shown] ?? data.images[0];
  const name = data.name.trim() || "Product name";
  const price = Number.parseFloat(data.price);
  const retail = data.retail && Number.isFinite(price);
  const features = data.features.filter((f) => f.title.trim() || f.text.trim());
  const highlights = [
    { label: "Country of origin", value: data.origin.trim() || "India" },
    { label: "Product type", value: data.type.trim() || (data.categoryName ?? "Garment") },
    { label: "Fabric", value: data.fabric.trim() },
    { label: "Sizes", value: data.sizes.join(", ") },
    { label: "Packing", value: data.packing.trim() },
    ...data.highlights,
  ].filter((h) => h.label.trim() && h.value.trim());
  const firstSentence = (text: string) => text.split(/(?<=[.!?])\s+/)[0];

  return (
    <div className="space-y-5 bg-white text-left">
      <p className="flex flex-wrap items-center gap-1 text-xs text-muted">
        Shop
        {data.categoryName && (
          <>
            <ChevronRight className="size-3" aria-hidden /> {data.categoryName}
          </>
        )}
        <ChevronRight className="size-3" aria-hidden /> <span className="text-ink">{name}</span>
      </p>

      <div className={clsx("grid gap-5", wide && "md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]")}>
        <div className={clsx("flex gap-2", wide ? "md:self-start" : "flex-col-reverse")}>
          {data.images.length > 1 && (
            <ul className={clsx("flex shrink-0 gap-2 overflow-auto", wide ? "max-h-[29rem] w-14 flex-col" : "w-full")}>
              {data.images.map((img, i) => (
                <li key={img.url} className="w-12 shrink-0">
                  <button type="button" onClick={() => setShown(i)} aria-label={`Show photo ${i + 1}`} className={clsx("block aspect-[3/4] w-full overflow-hidden rounded-lg bg-[#eceef5] ring-1", i === shown ? "ring-2 ring-indigo-deep" : "ring-line")}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- may be a local file not uploaded yet */}
                    <img src={img.url} alt="" className="size-full object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="relative aspect-[3/4] min-w-0 flex-1 overflow-hidden rounded-xl bg-[#eceef5]">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element -- may be a local file not uploaded yet
              <img src={image.url} alt={image.alt} className="absolute inset-0 size-full object-contain" />
            ) : (
              <span className="absolute inset-0 grid place-items-center text-xs text-muted">
                <span className="text-center">
                  <ImageIcon className="mx-auto mb-2 size-7" aria-hidden />
                  Image coming soon
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="min-w-0 space-y-4">
          <p className="break-words text-xl font-semibold leading-snug text-indigo-deep">{name}</p>
          {retail && (
            <p className="flex flex-wrap items-baseline gap-x-3">
              <span className="font-sport text-2xl font-extrabold tabular-nums text-indigo-deep">{formatPrice(price, "INR")}</span>
              <span className="text-xs font-semibold text-offer">(Inclusive of taxes)</span>
              <span className="text-xs text-muted">per piece</span>
            </p>
          )}
          {data.stockText && <p className="inline-block rounded-full bg-[#fff1cc] px-3 py-1 text-xs font-bold text-[#8a5a12] ring-1 ring-[#f0c35a]">{data.stockText}</p>}
          {data.quote && (
            <p className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-100 to-indigo-50 px-3 py-2 text-xs text-indigo-deep">
              <Store className="size-4 shrink-0 text-indigo" aria-hidden />
              <span>
                Buying for a shop? <strong className="font-semibold">Get bulk and wholesale rates</strong> on this style.
              </span>
            </p>
          )}

          {data.sizes.length > 0 && (
            <div className="border-t border-line pt-4">
              <p className="text-sm font-semibold text-indigo-deep">Size</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {data.sizes.map((z, i) => (
                  <li key={z + i} className="grid h-10 min-w-10 place-items-center rounded-lg px-2.5 text-xs font-semibold ring-1 ring-line">
                    {z}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {retail && (
            <div aria-hidden className="grid grid-cols-2 gap-2">
              <span className="grid h-11 place-items-center rounded-full bg-indigo-deep text-sm font-semibold text-white">Add to cart</span>
              <span className="grid h-11 place-items-center rounded-full text-sm font-semibold ring-1 ring-ink">Buy now</span>
            </div>
          )}
          {data.quote && (
            <div className="border-t border-line pt-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-indigo-deep">
                <Store className="size-4" aria-hidden /> Wholesale &amp; bulk
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-soft">Shops, showrooms and resellers: ask for bulk pricing, pack sizes and supply details. Wholesale rates are quoted, not listed.</p>
              <div aria-hidden className="mt-2 grid grid-cols-2 gap-2">
                <span className="grid h-10 place-items-center rounded-full bg-ink text-xs font-semibold text-white">Enquire now</span>
                <span className="grid h-10 place-items-center rounded-full text-xs font-semibold ring-1 ring-line">Add to enquiry</span>
              </div>
            </div>
          )}

          {data.uses.length > 0 && (
            <div className="border-t border-line pt-4">
              <Title>Suitable for</Title>
              <ul className="mt-3 grid grid-cols-2 gap-2">
                {suitableIcons(data.uses, "size-3.5").map(({ use, icon }) => (
                  <li key={use} className="flex items-center gap-1.5 rounded-xl bg-indigo-50 p-1 text-[0.7rem] font-semibold leading-snug ring-1 ring-indigo-100">
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-indigo-deep text-white">{icon}</span>
                    <span className="min-w-0 break-words">{use}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="border-t border-line pt-4">
            <Title>Key highlights</Title>
            <dl className="mt-1 grid grid-cols-2 gap-x-5">
              {highlights.map((h, i) => {
                const Icon = ICONS[h.label] ?? Info;
                return (
                  <div key={h.label + i} className="relative min-w-0 border-b border-line py-2.5 pl-7">
                    <dt className="text-[0.7rem] text-muted">
                      <Icon aria-hidden className="absolute left-0 top-1/2 size-[1.1rem] -translate-y-1/2 text-indigo/70" strokeWidth={1.5} />
                      {h.label}
                    </dt>
                    <dd className="break-words text-xs font-semibold text-indigo-deep">{h.value}</dd>
                  </div>
                );
              })}
            </dl>
          </div>

          <ul className="grid grid-cols-3 gap-2 rounded-2xl bg-indigo-50 px-2 py-3 text-center ring-1 ring-indigo-100">
            {[
              { icon: ShieldCheck, label: "Quality checked", note: "Made in Erode" },
              { icon: Truck, label: "Ships across India", note: "Details at checkout" },
              { icon: RotateCcw, label: "Easy support", note: BUSINESS.email },
            ].map(({ icon: Icon, label, note }) => (
              <li key={label}>
                <Icon aria-hidden className="mx-auto size-4 text-indigo" />
                <span className="mt-1 block text-[0.68rem] font-bold leading-tight text-indigo-deep">{label}</span>
                <span className="block text-[0.62rem] leading-tight text-ink-soft">{note}</span>
              </li>
            ))}
          </ul>

          <div className="rounded-xl px-4 ring-1 ring-line">
            <Fold title="Product details" open>
              <p className="whitespace-pre-line break-words">{data.description.trim() || placeholderDescription({ name, category: data.categoryName ? { name: data.categoryName, slug: "" } : null })}</p>
              {features.length === 0 && (
                <ul className="mt-2 list-disc pl-4">
                  {PLACEHOLDER_FEATURES.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              )}
            </Fold>
            <Fold title="Care instructions">
              {data.fabric.trim() && <p className="mb-2 font-medium text-ink">{data.fabric}</p>}
              <ul className="list-disc space-y-1 pl-4">
                {(data.care.length ? data.care : PLACEHOLDER_CARE).map((c, i) => (
                  <li key={c + i} className="break-words">
                    {c}
                  </li>
                ))}
              </ul>
            </Fold>
            <Fold title="Size guide">
              {data.sizeChart && <SizeChartTable chart={data.sizeChart} unlisted={data.sizes.filter((size) => !data.sizeChart!.sizes.includes(size))} />}
              {(data.sizeGuide.trim() || !data.sizeChart) && (
                <p className="mt-2 whitespace-pre-line first:mt-0">
                  {!data.sizeChart && data.sizes.length ? `Sizes: ${data.sizes.join(", ")}. ` : ""}
                  {data.sizeGuide.trim() || PLACEHOLDER_SIZE_NOTE}
                </p>
              )}
            </Fold>
            <Fold title="Delivery, returns & wholesale">
              <dl className="space-y-2">
                {deliveryPoints(data.delivery).map((d) => (
                  <div key={d.title}>
                    <dt className="font-semibold text-ink">{d.title}</dt>
                    <dd>{d.body}</dd>
                  </div>
                ))}
              </dl>
            </Fold>
            <Fold title="Questions?">
              Email us at {BUSINESS.email}.
            </Fold>
          </div>
          {data.sku.trim() && <p className="text-right text-xs font-medium text-indigo-deep">SKU ID: {data.sku}</p>}
        </div>
      </div>

      {features.length > 0 && (
        <ul className={clsx("grid gap-4 border-t border-line pt-5", wide && "md:grid-cols-2")}>
          {featureIcons(features.map((f) => f.title || f.text), "size-5").map((icon, i) => (
            <li key={i} className="min-w-0">
              <p className="flex items-center gap-3 text-base font-bold leading-tight text-indigo-deep">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo text-white">{icon}</span>
                <span className="min-w-0 break-words">{features[i].title || firstSentence(features[i].text)}</span>
              </p>
              {features[i].title && features[i].text && <p className="mt-1.5 text-[0.82rem] leading-relaxed text-ink">{firstSentence(features[i].text)}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
