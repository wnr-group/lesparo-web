"use client";

import { ArrowDown, ArrowUp, Eye, ImagePlus, Plus, Star, Trash2, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { BUSINESS } from "@/lib/business";
import { DELIVERY_POINTS, PLACEHOLDER_CARE, PLACEHOLDER_SIZE_NOTE } from "@/lib/catalogue/placeholder-content";
import { composeSpecs, splitSpecs, type SpecParts } from "@/lib/catalogue/product-specs";
import { DEFAULT_LOW_STOCK, liveQuantities, stockInfo, stockLabel } from "@/lib/inventory/status";
import { offeredSizes } from "@/lib/catalogue/size-price";
import { slugify } from "@/lib/validation/catalogue";
import { getSizeChart } from "@/lib/catalogue/size-charts";
import { photoKey, startingColours, type ProductColour } from "@/lib/catalogue/product-colours";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { CardPreview } from "./card-preview";
import { FilePicker } from "./file-picker";
import { SizeChartFields } from "./size-chart-fields";
import { ActionButton, ActionForm, FieldError } from "./forms";
import { ProductPagePreview, type PagePreview } from "./product-page-preview";

type ActionState = { ok?: boolean; error?: string; fields?: Record<string, string> };
type Spec = { label: string; value: string };

export type EditableProduct = {
  name: string;
  slug: string;
  sku: string | null;
  categoryId: string | null;
  description: string | null;
  fabric: string | null;
  sizes: string[];
  packing: string | null;
  specs: Spec[];
  quoteEnabled: boolean;
  retailEnabled: boolean;
  price: number | null;
  priceLarge?: number | null;
  isPublished: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  trackInventory: boolean;
  lowStockThreshold: number;
  stock: { size: string; quantity: number }[];
};

const EMPTY: EditableProduct = {
  name: "",
  slug: "",
  sku: null,
  categoryId: null,
  description: null,
  fabric: null,
  sizes: [],
  packing: null,
  specs: [],
  quoteEnabled: true,
  retailEnabled: false,
  price: null,
  isPublished: false,
  seoTitle: null,
  seoDescription: null,
  trackInventory: false,
  lowStockThreshold: DEFAULT_LOW_STOCK,
  stock: [],
};

function L({ htmlFor, children, hint }: { htmlFor: string; children: React.ReactNode; hint?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-xs text-muted">
      {children}
      {hint && <span className="ml-1 text-muted/80">— {hint}</span>}
    </label>
  );
}

/** A heading drawn like the section headings on the product page. */
function Heading({ children, note }: { children: string; note?: string }) {
  return (
    <div className="mb-3">
      <h3 className="flex items-center gap-2.5 text-base font-bold text-indigo-deep">
        <span aria-hidden className="h-5 w-1.5 rounded-full bg-indigo-deep" />
        {children}
      </h3>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  );
}

/** One of the expandable panels at the foot of the product page. */
function Fold({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group border-b border-line last:border-b-0">
      <summary className="flex cursor-pointer list-none items-center justify-between py-3.5 text-[0.95rem] font-semibold text-indigo-deep [&::-webkit-details-marker]:hidden">
        {title}
        <ArrowDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}

type StockDraft = { track: boolean; threshold: string; counts: Record<string, string> };

/**
 * The same stock numbers as the Inventory page. Each count carries what was saved when the page was drawn, so a sale made while
 * the form is open is never overwritten. The parent gives this a key made from the saved numbers: when they change, it starts again.
 */
function StockFields({ sizes, saved, productId, onChange }: { sizes: string[]; saved: EditableProduct; productId?: string; onChange: (draft: StockDraft) => void }) {
  const [draft, setDraft] = useState<StockDraft>({ track: saved.trackInventory, threshold: String(saved.lowStockThreshold), counts: {} });
  useEffect(() => onChange(draft), [draft, onChange]);
  const stored = (size: string) => saved.stock.find((s) => s.size === size)?.quantity ?? 0;
  const keys = sizes.length ? [...new Set(sizes)] : [""];
  const total = keys.reduce((n, k) => n + (Number(draft.counts[k] ?? stored(k)) || 0), 0);

  return (
    <section className="border-t border-line pt-5">
      <Heading note="The same numbers as under Inventory. A change in either place shows in both.">Stock</Heading>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="track" checked={draft.track} onChange={(e) => setDraft((d) => ({ ...d, track: e.target.checked }))} className="mt-1 accent-indigo" />
        <span>
          <span className="font-medium">Track stock for this product</span>
          <span className="block text-xs text-muted">Orders are limited to the quantity here, and the shop shows “Only N left” and “Out of stock”.</span>
        </span>
      </label>
      {draft.track ? (
        <div className="mt-4 space-y-4">
          <div>
            <p className="mb-2 text-sm font-medium">{sizes.length ? "Quantity for each size" : "Quantity"}</p>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
              {keys.map((k) => (
                <div key={k || "one"}>
                  <input type="hidden" name={`was:${k}`} value={stored(k)} readOnly />
                  <label htmlFor={`qty:${k}`} className="mb-1 block text-xs text-muted">
                    {k || "Pieces"}
                  </label>
                  <input id={`qty:${k}`} name={`qty:${k}`} type="number" min={0} step={1} value={draft.counts[k] ?? String(stored(k))} onChange={(e) => setDraft((d) => ({ ...d, counts: { ...d.counts, [k]: e.target.value } }))} className="field h-10 py-0 tabular-nums" />
                  <FieldError name={`qty:${k}`} />
                </div>
              ))}
            </div>
            <p className="mt-2 text-sm">
              Total: <strong className="tabular-nums">{total}</strong>
            </p>
          </div>
          <div>
            <L htmlFor="threshold">Show “Only N left” when the total is this or fewer</L>
            <input id="threshold" name="threshold" type="number" min={0} step={1} value={draft.threshold} onChange={(e) => setDraft((d) => ({ ...d, threshold: e.target.value }))} className="field h-10 w-32 py-0" />
            <FieldError name="threshold" />
          </div>
        </div>
      ) : (
        <input type="hidden" name="threshold" value={draft.threshold} readOnly />
      )}
      {productId && (
        <Link href={`/admin/inventory/${productId}`} className="mt-3 inline-block text-xs font-semibold text-indigo hover:underline">
          See stock history →
        </Link>
      )}
    </section>
  );
}

/** The colours shoppers can pick, and which saved photos show each one. A photo belongs to one colour at a time. */
function ColourFields({ colours, images, onChange }: { colours: ProductColour[]; images: { url: string; alt: string }[]; onChange: (next: ProductColour[]) => void }) {
  const set = (i: number, next: Partial<ProductColour>) => onChange(colours.map((c, j) => (j === i ? { ...c, ...next } : c)));
  const toggle = (i: number, key: string) =>
    onChange(colours.map((c, j) => ({ ...c, photos: j !== i ? c.photos.filter((k) => k !== key) : c.photos.includes(key) ? c.photos.filter((k) => k !== key) : [...c.photos, key] })));

  return (
    <section className="border-t border-line pt-5">
      <Heading note="Each colour appears beside the sizes. Click the photos that show it; the first one clicked is its picture.">Colour</Heading>
      <ul className="space-y-3">
        {colours.map((c, i) => (
          <li key={i} className="rounded-lg border border-line p-3">
            <div className="flex items-center gap-2">
              <input aria-label={`Colour ${i + 1} name`} value={c.name} onChange={(e) => set(i, { name: e.target.value })} placeholder="Navy Blue" maxLength={40} className="field h-9 min-w-0 flex-1 py-0 text-sm" />
              <button type="button" onClick={() => onChange(colours.filter((_, j) => j !== i))} className="px-2 text-muted hover:text-danger" aria-label={`Remove colour ${c.name || i + 1}`}>
                <X className="size-4" aria-hidden />
              </button>
            </div>
            {images.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {images.map((img, n) => {
                  const key = photoKey(img.url);
                  const order = c.photos.indexOf(key);
                  return (
                    <button key={img.url} type="button" onClick={() => toggle(i, key)} aria-pressed={order >= 0} aria-label={`Photo ${n + 1} shows ${c.name || "this colour"}`} className={`relative h-16 w-12 overflow-hidden rounded-md border-2 bg-[#eceef5] ${order >= 0 ? "border-indigo" : "border-transparent opacity-45 hover:opacity-100"}`}>
                      <Image src={img.url} alt="" fill sizes="48px" className="object-cover" />
                      {order === 0 && <span className="absolute inset-x-0 bottom-0 bg-indigo text-[0.55rem] font-semibold text-white">Picture</span>}
                    </button>
                  );
                })}
              </div>
            )}
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => onChange([...colours, { name: "", photos: [] }])} className="mt-3 inline-flex items-center gap-1 text-sm text-indigo hover:underline">
        <Plus className="size-4" aria-hidden /> Add colour
      </button>
      {!images.length && <p className="mt-2 text-xs text-muted">Once the product has saved photos, you can choose which ones show each colour.</p>}
    </section>
  );
}

/** New products: choose photos and click the one that should be the main photo, shown on the product card. */
function PhotoPicker({ urls, main, onMain, onPick }: { urls: string[]; main: number; onMain: (i: number) => void; onPick: (files: File[]) => void }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-medium">Photos</h3>
      <input type="hidden" name="mainImage" value={main} />
      <div className="flex flex-wrap items-start gap-3">
        {urls.map((u, i) => (
          <button key={u} type="button" onClick={() => onMain(i)} aria-pressed={i === main} title="Make this the main photo" className={`relative aspect-[3/4] w-20 overflow-hidden rounded-lg bg-[#eceef5] ${i === main ? "ring-2 ring-indigo" : "ring-1 ring-line"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a local preview of a file not uploaded yet */}
            <img src={u} alt={`Photo ${i + 1}`} className="size-full object-cover" />
            {i === main && <span className="absolute inset-x-0 bottom-0 bg-indigo-deep/90 py-0.5 text-center text-[0.6rem] font-semibold uppercase tracking-wider text-white">Primary</span>}
          </button>
        ))}
        <label htmlFor="new-images" className="grid aspect-[3/4] w-28 cursor-pointer place-items-center rounded-lg border border-dashed border-sand bg-[#eceef5] px-2 text-center text-xs text-ink-soft has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-indigo">
          <span>
            <ImagePlus aria-hidden className="mx-auto mb-1 size-6 text-indigo" />
            {urls.length ? "Choose again" : "Add product photos"}
          </span>
          <input id="new-images" name="images" type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => onPick([...(e.target.files ?? [])])} />
        </label>
      </div>
      <p className="mt-2 text-xs text-muted">JPG, PNG or WebP, up to 12. Large photos are made smaller before they are sent. Click a photo to make it Primary: it shows first on the product card. You can reorder them after saving.</p>
    </div>
  );
}

export function ProductEditor({
  action,
  product,
  categories,
  isNew,
  images = [],
  productId,
}: {
  action: (state: ActionState, fd: FormData) => Promise<ActionState>;
  product: EditableProduct | null;
  categories: { id: string; slug: string; label: string; visible: boolean }[];
  isNew: boolean;
  /** The saved product, for the link to its stock history. */
  productId?: string;
  /** Photos already saved on the product, for the preview. */
  images?: { url: string; alt: string }[];
}) {
  const p = product ?? EMPTY;
  const [name, setName] = useState(p.name);
  const [slug, setSlug] = useState(p.slug);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [parts, setParts] = useState<SpecParts>(() => splitSpecs(p.specs));
  const [retail, setRetail] = useState(p.retailEnabled);
  const [categoryId, setCategoryId] = useState(p.categoryId ?? "");
  const [sizes, setSizes] = useState(p.sizes.join(", "));
  const [quote, setQuote] = useState(p.quoteEnabled);
  const [price, setPrice] = useState(p.price?.toString() ?? "");
  const [priceLarge, setPriceLarge] = useState(p.priceLarge?.toString() ?? "");
  const [fabric, setFabric] = useState(p.fabric ?? "");
  const [packing, setPacking] = useState(p.packing ?? "");
  const [description, setDescription] = useState(p.description ?? "");
  const [sku, setSku] = useState(p.sku ?? "");
  const [stockDraft, setStockDraft] = useState<StockDraft>({ track: p.trackInventory, threshold: String(p.lowStockThreshold), counts: {} });
  const [photos, setPhotos] = useState<string[]>([]);
  const [mainPhoto, setMainPhoto] = useState(0);
  const [view, setView] = useState<"page" | "card">("page");
  const large = useRef<HTMLDialogElement>(null);
  useEffect(() => () => photos.forEach((u) => URL.revokeObjectURL(u)), [photos]);
  const wrap = useRef<HTMLDivElement>(null);

  const change = (next: Partial<SpecParts>) => setParts((old) => ({ ...old, ...next }));
  const setHighlight = (i: number, next: Partial<Spec>) => change({ others: parts.others.map((s, j) => (j === i ? { ...s, ...next } : s)) });
  const setFeature = (i: number, next: Partial<SpecParts["features"][number]>) => change({ features: parts.features.map((f, j) => (j === i ? { ...f, ...next } : f)) });
  const moveFeature = (i: number, by: -1 | 1) => {
    const features = [...parts.features];
    [features[i], features[i + by]] = [features[i + by], features[i]];
    change({ features });
  };
  const sizeList = offeredSizes(sizes.split(",").map((s) => s.trim().toUpperCase()).filter(Boolean), Number(priceLarge) || null);
  const uses = [...new Set(parts.suitable.split(",").map((s) => s.trim()).filter(Boolean))];
  const categoryName = categories.find((c) => c.id === categoryId)?.label.split(" › ").pop();

  const standardChart = getSizeChart(slug, categories.find((c) => c.id === categoryId)?.slug ?? "", sizeList);
  const shownImages = isNew ? [...photos.slice(mainPhoto, mainPhoto + 1), ...photos.filter((_, i) => i !== mainPhoto)].map((url, i) => ({ url, alt: `Photo ${i + 1}` })) : images;
  // The tag the shop would show for these numbers.
  const stockText = stockLabel(
    stockInfo(
      stockDraft.track,
      Number(stockDraft.threshold) || 0,
      liveQuantities(sizeList, (sizeList.length ? sizeList : [""]).map((size) => ({ size, quantity: Number(stockDraft.counts[size] ?? p.stock.find((s) => s.size === size)?.quantity ?? 0) || 0 }))),
    ),
  );
  const preview: PagePreview = {
    stockText,
    images: shownImages,
    name,
    categoryName: categoryName ?? null,
    retail,
    price,
    quote,
    sizes: sizeList,
    uses,
    fabric,
    packing,
    highlights: parts.others,
    description,
    care: parts.care.split("\n").map((l) => l.trim()).filter(Boolean),
    sizeGuide: parts.sizeGuide,
    sizeChart: parts.sizeChart === undefined ? standardChart : parts.sizeChart,
    origin: parts.origin ?? "",
    type: parts.type ?? "",
    delivery: parts.delivery ?? {},
    features: parts.features,
    sku,
  };

  // React empties a form after its action runs, even when saving failed. Keep what was typed and the photos chosen.
  useEffect(() => {
    const form = wrap.current?.closest("form");
    const keep = (e: Event) => e.preventDefault();
    form?.addEventListener("reset", keep);
    return () => form?.removeEventListener("reset", keep);
  }, []);

  return (
    <ActionForm action={action} submitLabel={isNew ? "Create product" : "Save product"}>
      <div ref={wrap} className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,25rem)]">
        <div className="min-w-0 space-y-8">
        <input type="hidden" name="specs" value={JSON.stringify(composeSpecs(parts))} />
        <button type="button" onClick={() => large.current?.showModal()} className={`${buttonClass("secondary", "sm")} xl:hidden`}>
          <Eye className="size-4" aria-hidden /> Preview product page
        </button>

        {/* Breadcrumb: Shop › category › name */}
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <span>Shop</span>
          <span aria-hidden>›</span>
          <label htmlFor="categoryId" className="sr-only">
            Category
          </label>
          <select id="categoryId" name="categoryId" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="field h-9 w-auto max-w-full py-0 text-sm">
            <option value="">Choose a category</option>
            {[true, false].map((visible) => (
              <optgroup key={String(visible)} label={visible ? "On the website" : "Hidden from customers"}>
                {categories
                  .filter((c) => c.visible === visible)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          <span aria-hidden>›</span>
          <span className="min-w-0 truncate text-ink">{name || "New product"}</span>
          <FieldError name="categoryId" />
        </div>

        {isNew && <PhotoPicker urls={photos} main={mainPhoto} onMain={setMainPhoto} onPick={(files) => (setMainPhoto(0), setPhotos(files.map((f) => URL.createObjectURL(f))))} />}

        <div>
          <div className="min-w-0 space-y-6">
            <div>
              <L htmlFor="name">Product name</L>
              <input
                id="name"
                name="name"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!slugTouched) setSlug(slugify(e.target.value));
                }}
                placeholder="Product name"
                className="field h-12 py-0 text-xl font-semibold text-indigo-deep"
              />
              <FieldError name="name" />
              <div className="mt-2 flex items-center gap-2">
                <label htmlFor="slug" className="shrink-0 text-xs text-muted">
                  Web address: /products/
                </label>
                <input
                  id="slug"
                  name="slug"
                  required
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                  className="field h-8 min-w-0 flex-1 py-0 font-mono text-xs"
                />
              </div>
              <FieldError name="slug" />
            </div>

            <section className="border-t border-line pt-5">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" name="retailEnabled" checked={retail} onChange={(e) => setRetail(e.target.checked)} className="accent-indigo" /> Retail: show price, Add to cart and Buy now
              </label>
              {retail && (
                <div className="mt-3">
                  <L htmlFor="price">Price (₹)</L>
                  <div className="flex flex-wrap items-center gap-3">
                    <input id="price" name="price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0" className="field h-12 w-40 py-0 text-2xl font-extrabold text-indigo-deep" />
                    <span className="text-xs font-semibold text-offer">(Inclusive of taxes)</span>
                    <span className="text-xs text-muted">per piece</span>
                  </div>
                  <FieldError name="price" />
                  <div className="mt-4">
                    <L htmlFor="priceLarge">Price for 3XL, 4XL and 5XL (₹)</L>
                    <input id="priceLarge" name="priceLarge" inputMode="decimal" value={priceLarge} onChange={(e) => setPriceLarge(e.target.value)} placeholder="Same as above" className="field h-10 w-40 py-0" />
                    <FieldError name="priceLarge" />
                    <p className="mt-1 text-xs text-muted">Filling this in also sells 3XL, 4XL and 5XL; there is no need to type them under Size.</p>
                  </div>
                </div>
              )}
            </section>

            <section className="border-t border-line pt-5">
              <label htmlFor="sizes" className="mb-1 block text-base font-semibold text-indigo-deep">
                Size
              </label>
              <input id="sizes" name="sizes" value={sizes} onChange={(e) => setSizes(e.target.value)} placeholder="M, L, XL, 2XL" className="field h-10 py-0" />
              <p className="mt-1 text-xs text-muted">Separate sizes with commas.</p>
            </section>

            <ColourFields colours={parts.colours ?? startingColours(p.slug)} images={images} onChange={(colours) => change({ colours })} />

            <StockFields key={JSON.stringify([p.trackInventory, p.lowStockThreshold, p.stock])} sizes={sizeList} saved={p} productId={productId} onChange={setStockDraft} />

            <section className="border-t border-line pt-5">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" name="quoteEnabled" checked={quote} onChange={(e) => setQuote(e.target.checked)} className="accent-indigo" /> Wholesale &amp; bulk: show “Buying for a shop?” and Enquire now
              </label>
              <FieldError name="quoteEnabled" />
            </section>

            <section className="border-t border-line pt-5">
              <Heading note="Separate with commas. Each becomes a tile; its icon is picked from the words.">Suitable for</Heading>
              <input aria-label="Suitable for" value={parts.suitable} onChange={(e) => change({ suitable: e.target.value })} placeholder="Daily wear, Sports, Travel" className="field h-10 py-0" />
            </section>

            <section className="border-t border-line pt-5">
              <Heading note="Greyed lines fill in by themselves.">Key highlights</Heading>
              <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                <div>
                  <L htmlFor="origin">Country of origin</L>
                  <input id="origin" value={parts.origin ?? ""} maxLength={60} onChange={(e) => change({ origin: e.target.value })} placeholder="India" className="field h-10 py-0" />
                </div>
                <div>
                  <L htmlFor="productType">Product type</L>
                  <input id="productType" value={parts.type ?? ""} maxLength={80} onChange={(e) => change({ type: e.target.value })} placeholder={categoryName ?? "From the category"} className="field h-10 py-0" />
                </div>
                <div>
                  <p className="mb-1 text-xs text-muted">Sizes</p>
                  <p className="flex min-h-10 items-center rounded-lg bg-linen px-3 py-1.5 text-sm text-ink-soft">{sizeList.join(", ") || "From the sizes above"}</p>
                </div>
                <div>
                  <L htmlFor="fabric">Fabric</L>
                  <input id="fabric" name="fabric" value={fabric} onChange={(e) => setFabric(e.target.value)} placeholder="Cotton single jersey" className="field h-10 py-0" />
                </div>
                <div>
                  <L htmlFor="packing">Packing</L>
                  <input id="packing" name="packing" value={packing} onChange={(e) => setPacking(e.target.value)} placeholder="Set of six pcs" className="field h-10 py-0" />
                </div>
              </div>
              <ul className="mt-3 space-y-2">
                {parts.others.map((s, i) => (
                  <li key={i} className="grid grid-cols-[10rem_minmax(0,1fr)_auto] gap-2">
                    <input aria-label={`Highlight ${i + 1} label`} value={s.label} onChange={(e) => setHighlight(i, { label: e.target.value })} placeholder="Fit" className="field h-9 py-0 text-sm" />
                    <input aria-label={`Highlight ${i + 1} value`} value={s.value} onChange={(e) => setHighlight(i, { value: e.target.value })} placeholder="Regular" className="field h-9 py-0 text-sm" />
                    <button type="button" onClick={() => change({ others: parts.others.filter((_, j) => j !== i) })} className="px-2 text-muted hover:text-danger" aria-label={`Remove highlight ${i + 1}`}>
                      <X className="size-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => change({ others: [...parts.others, { label: "", value: "" }] })} className="mt-3 inline-flex items-center gap-1 text-sm text-indigo hover:underline">
                <Plus className="size-4" aria-hidden /> Add highlight
              </button>
            </section>

            <div className="rounded-xl border border-line bg-white px-5">
              <Fold title="Product details" open>
                <label htmlFor="description" className="sr-only">
                  Description
                </label>
                <textarea id="description" name="description" rows={5} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the product" className="field text-sm" />
              </Fold>
              <Fold title="Care instructions" open>
                <textarea aria-label="Care instructions" rows={4} value={parts.care} onChange={(e) => change({ care: e.target.value })} placeholder={PLACEHOLDER_CARE.join("\n")} className="field text-sm" />
                <p className="mt-1 text-xs text-muted">One per line. Left empty, the page shows the standard lines in grey.</p>
              </Fold>
              <Fold title="Size guide" open>
                <SizeChartFields saved={parts.sizeChart} standard={standardChart} sizes={sizeList} onChange={(sizeChart) => change({ sizeChart })} />
                <label htmlFor="sizeGuide" className="mb-1 mt-4 block text-xs text-muted">
                  Note under the chart
                </label>
                <textarea id="sizeGuide" rows={3} value={parts.sizeGuide} onChange={(e) => change({ sizeGuide: e.target.value })} placeholder={standardChart ? "Optional" : PLACEHOLDER_SIZE_NOTE} className="field text-sm" />
              </Fold>
              <Fold title="Delivery, returns & wholesale">
                <p className="mb-2 text-xs text-muted">Left empty, the page shows the standard text in grey. What you type here is for this product only.</p>
                <div className="space-y-3">
                  {DELIVERY_POINTS.map((d) => (
                    <label key={d.title} className="block text-sm">
                      <span className="mb-1 block font-semibold">{d.title}</span>
                      <textarea rows={2} maxLength={1000} value={parts.delivery?.[d.title] ?? ""} onChange={(e) => change({ delivery: { ...parts.delivery, [d.title]: e.target.value } })} placeholder={d.body} className="field text-sm" />
                    </label>
                  ))}
                </div>
              </Fold>
              <Fold title="Questions?">
                <p className="text-sm text-ink-soft">
                  The same on every product: email us at {BUSINESS.email}.
                </p>
              </Fold>
            </div>

            <div className="ml-auto max-w-xs">
              <L htmlFor="sku">SKU ID</L>
              <input id="sku" name="sku" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="LSP-000" className="field h-10 py-0" />
              <FieldError name="sku" />
            </div>
          </div>
        </div>

        <section className="border-t border-line pt-6">
          <Heading note="Shown further down the page beside a close-up of the first photo. The page shows the first sentence of each description.">Features</Heading>
          <ul className="space-y-3">
            {parts.features.map((f, i) => (
              <li key={i} className="grid gap-2 rounded-xl border border-line p-3 md:grid-cols-[14rem_minmax(0,1fr)_auto] md:items-start">
                <input aria-label={`Feature ${i + 1} title`} value={f.title} maxLength={69} onChange={(e) => setFeature(i, { title: e.target.value })} placeholder="Title" className="field h-10 py-0 text-sm font-semibold" />
                <textarea aria-label={`Feature ${i + 1} description`} value={f.text} rows={2} onChange={(e) => setFeature(i, { text: e.target.value })} placeholder="Description" className="field text-sm" />
                <span className="flex items-center text-muted">
                  <button type="button" disabled={i === 0} onClick={() => moveFeature(i, -1)} className="p-1.5 hover:text-ink disabled:opacity-30" aria-label={`Move feature ${i + 1} up`}>
                    <ArrowUp className="size-4" aria-hidden />
                  </button>
                  <button type="button" disabled={i === parts.features.length - 1} onClick={() => moveFeature(i, 1)} className="p-1.5 hover:text-ink disabled:opacity-30" aria-label={`Move feature ${i + 1} down`}>
                    <ArrowDown className="size-4" aria-hidden />
                  </button>
                  <button type="button" onClick={() => change({ features: parts.features.filter((_, j) => j !== i) })} className="p-1.5 hover:text-danger" aria-label={`Remove feature ${i + 1}`}>
                    <X className="size-4" aria-hidden />
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => change({ features: [...parts.features, { title: "", text: "" }] })} className="mt-3 inline-flex items-center gap-1 text-sm text-indigo hover:underline">
            <Plus className="size-4" aria-hidden /> Add feature
          </button>
          <FieldError name="specs" />
        </section>

        <fieldset className="flex flex-wrap gap-6 border border-line p-4">
          <legend className="px-1 text-sm font-medium">Visibility</legend>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="isPublished" defaultChecked={p.isPublished} className="accent-indigo" /> Published on the website
          </label>
        </fieldset>

        <details className="border border-line p-4">
          <summary className="cursor-pointer text-sm font-medium">Search engine settings</summary>
          <div className="mt-4 grid gap-4">
            <div>
              <L htmlFor="seoTitle" hint="max 70 characters">
                SEO title
              </L>
              <input id="seoTitle" name="seoTitle" maxLength={70} defaultValue={p.seoTitle ?? ""} className="field h-10 py-0" />
            </div>
            <div>
              <L htmlFor="seoDescription" hint="max 170 characters">
                SEO description
              </L>
              <textarea id="seoDescription" name="seoDescription" maxLength={170} rows={2} defaultValue={p.seoDescription ?? ""} className="field" />
            </div>
          </div>
        </details>
        </div>

        <aside aria-label="Preview" className="hidden xl:sticky xl:top-16 xl:flex xl:max-h-[calc(100dvh-5rem)] xl:flex-col xl:self-start">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex gap-1 rounded-full bg-linen p-1 text-xs font-semibold">
              {(["page", "card"] as const).map((v) => (
                <button key={v} type="button" onClick={() => setView(v)} aria-pressed={view === v} className={`rounded-full px-3 py-1.5 ${view === v ? "bg-ink text-white" : "text-ink-soft"}`}>
                  {v === "page" ? "Product page" : "Shop card"}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => large.current?.showModal()} className="text-xs font-semibold text-indigo hover:underline">
              Large preview
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto rounded-2xl border border-line bg-white p-4">
            {view === "page" ? (
              <ProductPagePreview data={preview} />
            ) : (
              <CardPreview
                draft={{ name, fabric, description, categoryId, price, quoteEnabled: quote, retailEnabled: retail }}
                images={shownImages.map((i) => ({ ...i, width: null, height: null }))}
                categories={categories.map((c) => ({ id: c.id, name: c.label.split(" › ").pop() ?? c.label, slug: "" }))}
              />
            )}
          </div>
        </aside>

        <dialog ref={large} aria-label="Product page preview" className="m-auto max-h-[92dvh] w-[min(68rem,94vw)] rounded-2xl p-0 backdrop:bg-black/60">
          <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-white px-5 py-3">
            <p className="text-sm font-semibold">Preview: how customers will see it</p>
            <button type="button" onClick={() => large.current?.close()} className={buttonClass("secondary", "sm")}>
              <X className="size-4" aria-hidden /> Close
            </button>
          </div>
          <div className="p-5">
            <ProductPagePreview data={preview} wide />
          </div>
        </dialog>
      </div>
    </ActionForm>
  );
}

export type ManagedImage = { id: string; url: string; alt: string; isPrimary: boolean };

export function ImageManager({
  images,
  uploadAction,
  updateAction,
}: {
  images: ManagedImage[];
  uploadAction: (state: ActionState, fd: FormData) => Promise<ActionState>;
  updateAction: (id: string, change: { alt?: string; move?: -1 | 1; primary?: true; remove?: true }) => Promise<ActionState>;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (id: string, change: Parameters<typeof updateAction>[1]) =>
    start(async () => {
      const r = await updateAction(id, change);
      setError(r.error ?? null);
    });

  return (
    <div aria-busy={pending}>
      {images.length ? (
        <ol className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {images.map((img, i) => (
            <li key={img.id} className="border border-line bg-ivory p-2">
              <div className="relative aspect-[513/655] bg-plate">
                <Image src={img.url} alt={img.alt} fill sizes="200px" className="object-contain" />
                {img.isPrimary && <span className="absolute left-1 top-1 bg-indigo px-1.5 py-0.5 text-[0.65rem] uppercase tracking-wider text-paper">Primary</span>}
              </div>
              <label className="sr-only" htmlFor={`alt-${img.id}`}>
                Alt text
              </label>
              <input
                id={`alt-${img.id}`}
                defaultValue={img.alt}
                placeholder="Describe the image"
                onBlur={(e) => e.target.value !== img.alt && run(img.id, { alt: e.target.value })}
                className="field mt-2 h-8 py-0 text-xs"
              />
              <div className="mt-2 flex items-center justify-between text-muted">
                <span className="flex gap-1">
                  <button type="button" disabled={i === 0} onClick={() => run(img.id, { move: -1 })} className="p-1 hover:text-ink disabled:opacity-30" aria-label="Move earlier">
                    <ArrowUp className="size-4" aria-hidden />
                  </button>
                  <button type="button" disabled={i === images.length - 1} onClick={() => run(img.id, { move: 1 })} className="p-1 hover:text-ink disabled:opacity-30" aria-label="Move later">
                    <ArrowDown className="size-4" aria-hidden />
                  </button>
                  {!img.isPrimary && (
                    <button type="button" onClick={() => run(img.id, { primary: true })} className="p-1 hover:text-brass" aria-label="Make primary image">
                      <Star className="size-4" aria-hidden />
                    </button>
                  )}
                </span>
                <ActionButton action={() => updateAction(img.id, { remove: true })} confirmText="Delete?" variant="ghost">
                  <Trash2 className="size-4" aria-label="Delete image" />
                </ActionButton>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted">No images yet. The product shows “Image coming soon” until one is added.</p>
      )}
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      <div className="mt-6 border-t border-line pt-4">
        <ActionForm action={uploadAction} submitLabel="Upload" successMessage="Uploaded." resetOnSuccess>
          <p className="mb-2 text-xs text-muted">Add images (JPG, PNG or WebP). Large photos are made smaller before they are sent.</p>
          <FilePicker id="images" name="images" multiple accept="image/jpeg,image/png,image/webp" label="Choose images" />
        </ActionForm>
      </div>
    </div>
  );
}
