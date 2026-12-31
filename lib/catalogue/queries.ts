import { arrangeColours, COLOUR_LABEL, coloursFor, photoKey } from "./product-colours";
import "server-only";
import type { Prisma } from "@prisma/client";
import { cacheLife, cacheTag } from "next/cache";
import { offeredSizes } from "@/lib/catalogue/size-price";
import { prisma } from "@/lib/db";
import { publicMediaUrl } from "@/lib/storage";
import { HOME_PAGE_KEY, readHome, type HomeContent } from "@/lib/validation/home-page";
import { ABOUT_KEY, CONTACT_KEY, readAbout, readContact, readWhy, WHY_KEY, type AboutContent, type ContactContent, type WhyContent } from "@/lib/validation/pages";
import { countingHolds } from "@/lib/inventory/reservations";
import { liveQuantities, stockInfo, type StockInfo } from "@/lib/inventory/status";
import type { Spec } from "./legacy-description";
import { searchProducts } from "./search";
import { byWeight, readWeights, SHOP_WEIGHT_KEY } from "./shop-weight";

/** Every catalogue read is tagged; admin mutations call updateTag(CATALOGUE_TAG), and scripts that write directly show after the cache expires. */
export const CATALOGUE_TAG = "catalogue";
export const CONTENT_TAG = "site-content";

function cacheCatalogue() {
  // Short: a stock hold that runs out changes nothing in the database, so only the clock can refresh it.
  cacheLife("minutes");
  cacheTag(CATALOGUE_TAG);
}

export const PAGE_SIZE = 24;
export const SORTS = { featured: "Featured", newest: "Newest", "name-asc": "Name, A–Z", "name-desc": "Name, Z–A", "price-asc": "Price, low to high", "price-desc": "Price, high to low" } as const;
export type SortKey = keyof typeof SORTS;

export type ProductImage = { url: string; alt: string; width: number | null; height: number | null };

export type ProductCard = {
  id: string;
  name: string;
  slug: string;
  fabric: string | null;
  sizes: string[];
  packing: string | null;
  description: string | null;
  quoteEnabled: boolean;
  retailEnabled: boolean;
  price: number | null;
  /** Price of 3XL, 4XL and 5XL when they cost more. */
  priceLarge?: number | null;
  currency: string;
  category: { name: string; slug: string } | null;
  images: ProductImage[];
  /** Colours of the product, each with its first photo, for choosing one from a product card. */
  colours?: { name: string; image: string | null }[];
  /** Low / out-of-stock state; level is "untracked" for products whose stock is not managed. */
  stock: StockInfo;
  /** Sizes with nothing left (only for products with tracked stock). */
  soldOutSizes: string[];
};

export type ProductDetail = ProductCard & {
  sku: string | null;
  specs: Spec[];
  seoTitle: string | null;
  seoDescription: string | null;
  categoryId: string | null;
};

export type Category = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  parentId: string | null;
  coverUrl: string | null;
  isFeatured: boolean;
  displayOrder: number;
};

export type CategoryNode = Category & { children: CategoryNode[] };

const cardInclude = () => ({
  category: { select: { name: true, slug: true } },
  // The photo marked Primary in the admin leads, on the card and on the product page.
  images: { orderBy: [{ is_primary: "desc" }, { display_order: "asc" }], select: { storage_path: true, alt_text: true, width: true, height: true } },
  stock: { select: { size: true, quantity: true } },
  reservations: { where: countingHolds(), select: { size: true, quantity: true } },
}) satisfies Prisma.ProductInclude;

type CardRow = Prisma.ProductGetPayload<{ include: ReturnType<typeof cardInclude> }>;

/** Published and not archived. */
const VISIBLE = { is_published: true, archived_at: null } satisfies Prisma.ProductWhereInput;

/** Puts products that have a photo ahead of those without. */
const byPhoto = (a: CardRow, b: CardRow) => Number(b.images.length > 0) - Number(a.images.length > 0);

/** Reads a Json column holding string[] (sizes). */
export function jsonStrings(v: Prisma.JsonValue): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

function toCard(row: CardRow): ProductCard {
  const images = row.images.map((i) => ({ url: publicMediaUrl(i.storage_path)!, alt: i.alt_text || row.name, width: i.width, height: i.height }));
  const colours = arrangeColours(coloursFor(row.slug, (Array.isArray(row.specs) ? row.specs : []) as Spec[]), images.map((i) => i.url)).map((c) => ({ name: c.name, image: images.find((i) => photoKey(i.url) === c.photos[0])?.url ?? null }));
  const stock = row.stock.map((r) => ({ size: r.size, quantity: Math.max(0, r.quantity - row.reservations.filter((h) => h.size === r.size).reduce((n, h) => n + h.quantity, 0)) }));
  return {
    colours,
    id: row.id,
    name: row.name,
    slug: row.slug,
    fabric: row.fabric,
    sizes: offeredSizes(jsonStrings(row.sizes), row.price_large),
    packing: row.packing,
    description: row.description,
    quoteEnabled: row.quote_enabled,
    retailEnabled: row.retail_enabled,
    price: row.price,
    priceLarge: row.price_large,
    currency: row.currency,
    category: row.category,
    images,
    stock: stockInfo(row.track_inventory, row.low_stock_threshold, liveQuantities(offeredSizes(jsonStrings(row.sizes), row.price_large), stock)),
    soldOutSizes: row.track_inventory ? offeredSizes(jsonStrings(row.sizes), row.price_large).filter((z) => !(stock.find((r) => r.size === z)?.quantity ?? 0)) : [],
  };
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheCatalogue();
  const rows = await prisma.category.findMany({ where: { is_published: true }, orderBy: { display_order: "asc" } });
  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description,
    parentId: c.parent_id,
    coverUrl: publicMediaUrl(c.cover_image_path),
    isFeatured: c.is_featured,
    displayOrder: c.display_order,
  }));
}

export async function getCategoryTree(): Promise<CategoryNode[]> {
  "use cache";
  cacheCatalogue();
  const all = await getCategories();
  const build = (parentId: string | null): CategoryNode[] =>
    all.filter((c) => c.parentId === parentId).map((c) => ({ ...c, children: build(c.id) }));
  return build(null);
}

export async function getCategoryBySlug(slug: string) {
  "use cache";
  cacheCatalogue();
  const all = await getCategories();
  const category = all.find((c) => c.slug === slug);
  if (!category) return null;
  const trail: Category[] = [];
  for (let c: Category | undefined = category; c; c = all.find((p) => p.id === c!.parentId)) trail.unshift(c);
  const descendants = (id: string): string[] => [id, ...all.filter((c) => c.parentId === id).flatMap((c) => descendants(c.id))];
  return { category, trail, subtreeIds: descendants(category.id), children: all.filter((c) => c.parentId === category.id) };
}

/** Normalises free-text search input: strips punctuation, collapses spaces, caps length. */
export function sanitiseSearch(q: string): string {
  return q.replace(/[,()%*\\:"'.]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
}

export type ProductQuery = {
  q?: string;
  categoryIds?: string[];
  fabric?: string;
  size?: string;
  /** Retail price bounds, in the product currency. Products without a price are excluded while either is set. */
  minPrice?: number;
  maxPrice?: number;
  sort?: SortKey;
  page?: number;
  pageSize?: number;
};

/** Round-robin across categories, keeping each category's own order. Categories take their turn in the order they first appear. */
function interleaveByCategory<T extends { category_id: string | null }>(rows: T[]): T[] {
  const groups = new Map<string | null, T[]>();
  for (const r of rows) groups.set(r.category_id, [...(groups.get(r.category_id) ?? []), r]);
  if (groups.size < 2) return rows;
  const lists = [...groups.values()];
  const out: T[] = [];
  for (let i = 0; out.length < rows.length; i++) for (const l of lists) if (i < l.length) out.push(l[i]);
  return out;
}

export async function listProducts(query: ProductQuery) {
  "use cache";
  cacheCatalogue();
  const pageSize = query.pageSize ?? PAGE_SIZE;
  const page = Math.max(1, query.page ?? 1);

  let rows = await prisma.product.findMany({
    where: {
      ...VISIBLE,
      ...(query.categoryIds?.length && { category_id: { in: query.categoryIds } }),
      ...(query.fabric && { fabric: query.fabric }),
      ...((query.minPrice !== undefined || query.maxPrice !== undefined) && { price: { ...(query.minPrice !== undefined && { gte: query.minPrice }), ...(query.maxPrice !== undefined && { lte: query.maxPrice }) } }),
    },
    include: cardInclude(),
  });
  if (query.q)
    rows = searchProducts(rows, query.q, (r) => {
      const specs = (Array.isArray(r.specs) ? r.specs : []) as Spec[];
      return {
        name: r.name,
        sku: r.sku,
        category: r.category?.name ?? null,
        colours: coloursFor(r.slug, specs).map((c) => c.name),
        details: [r.fabric ?? "", r.description ?? "", ...specs.filter((s) => s.label !== COLOUR_LABEL).map((s) => s.value)],
      };
    });
  // Sizes are a JSON list: filter in memory (the catalogue is small).
  if (query.size) rows = rows.filter((r) => offeredSizes(jsonStrings(r.sizes), r.price_large).includes(query.size!));

  const byId = (a: CardRow, b: CardRow) => a.id.localeCompare(b.id);
  const sort = query.sort ?? "featured";
  const sorters: Record<SortKey, (a: CardRow, b: CardRow) => number> = {
    newest: (a, b) => b.created_at.getTime() - a.created_at.getTime() || byId(a, b),
    "name-asc": (a, b) => a.name.localeCompare(b.name) || byId(a, b),
    "name-desc": (a, b) => b.name.localeCompare(a.name) || byId(a, b),
    "price-asc": (a, b) => (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER) || byId(a, b),
    "price-desc": (a, b) => (b.price ?? -1) - (a.price ?? -1) || byId(a, b),
    featured: byWeight(sort === "featured" ? readWeights((await prisma.siteContent.findUnique({ where: { key: SHOP_WEIGHT_KEY } }))?.data) : {}),
  };
  // While browsing, products with a photo lead. A name or price sort is followed exactly.
  // "Featured" is the weightage set in the admin, which handles photos itself.
  rows.sort((a, b) => (sort === "newest" ? byPhoto(a, b) : 0) || sorters[sort](a, b));
  // Newest: take one product from each type in turn, so no type runs on in a block.
  if (sort === "newest") rows = interleaveByCategory(rows);

  const total = rows.length;
  const from = (page - 1) * pageSize;
  return { products: rows.slice(from, from + pageSize).map(toCard), total, page, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Distinct filter values among published products (optionally within categories). */
export async function getFacets(categoryIds?: string[]) {
  "use cache";
  cacheCatalogue();
  const data = await prisma.product.findMany({
    where: { ...VISIBLE, ...(categoryIds?.length && { category_id: { in: categoryIds } }) },
    select: { fabric: true, sizes: true, price: true, price_large: true },
  });
  const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
  const fabrics = [...new Set(data.map((r) => r.fabric).filter((f): f is string => !!f))].sort();
  const sizes = [...new Set(data.flatMap((r) => offeredSizes(jsonStrings(r.sizes), r.price_large)))].sort((a, b) => {
    const ia = SIZE_ORDER.indexOf(a);
    const ib = SIZE_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b, undefined, { numeric: true });
  });
  const prices = data.map((r) => r.price).filter((p): p is number => p !== null);
  return { fabrics, sizes, price: prices.length ? { min: Math.floor(Math.min(...prices)), max: Math.ceil(Math.max(...prices)) } : null };
}

export async function getProductBySlug(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheCatalogue();
  const row = await prisma.product.findFirst({ where: { ...VISIBLE, slug }, include: cardInclude() });
  if (!row) return null;
  return {
    ...toCard(row),
    sku: row.sku,
    specs: (Array.isArray(row.specs) ? row.specs : []) as Spec[],
    seoTitle: row.seo_title,
    seoDescription: row.seo_description,
    categoryId: row.category_id,
  };
}

export async function getRelatedProducts(categoryId: string | null, excludeId: string, limit = 4) {
  "use cache";
  cacheCatalogue();
  if (!categoryId) return [];
  const rows = await prisma.product.findMany({
    where: { ...VISIBLE, category_id: categoryId, id: { not: excludeId } },
    include: cardInclude(),
    orderBy: { legacy_id: "asc" },
  });
  return rows.sort(byPhoto).slice(0, limit).map(toCard);
}

export async function getProductsBySlugs(slugs: string[]) {
  "use cache";
  cacheCatalogue();
  if (!slugs.length) return [];
  const rows = await prisma.product.findMany({ where: { ...VISIBLE, slug: { in: slugs } }, include: cardInclude() });
  const cards = rows.map(toCard);
  return slugs.map((s) => cards.find((c) => c.slug === s)).filter((c): c is ProductCard => !!c);
}

/** Lightweight list used by the enquiry form's product picker. */
export async function getQuotableProducts() {
  "use cache";
  cacheCatalogue();
  const rows = await prisma.product.findMany({
    where: { ...VISIBLE, quote_enabled: true },
    select: { id: true, name: true, slug: true, sizes: true, price_large: true, specs: true, category: { select: { name: true } } },
    orderBy: { name: "asc" },
  });
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    slug: p.slug,
    category: p.category?.name ?? null,
    sizes: offeredSizes(jsonStrings(p.sizes), p.price_large),
    colours: coloursFor(p.slug, (Array.isArray(p.specs) ? p.specs : []) as Spec[]).map((c) => c.name),
  }));
}

export async function getHomePage(): Promise<HomeContent> {
  "use cache";
  cacheLife("hours");
  cacheTag(CONTENT_TAG);
  const row = await prisma.siteContent.findUnique({ where: { key: HOME_PAGE_KEY } });
  return readHome(row?.data);
}

/** Every product on sale that has a photo, newest first: a card reading "Image coming soon" does not belong on the home page. */
export async function getLaunchProducts() {
  const { products } = await listProducts({ sort: "newest", pageSize: 1000 });
  return products.filter((p) => p.images.length > 0);
}

export async function getAllPublishedSlugs() {
  "use cache";
  cacheCatalogue();
  const [products, categories] = await Promise.all([
    prisma.product.findMany({ where: VISIBLE, select: { slug: true, updated_at: true } }),
    prisma.category.findMany({ where: { is_published: true }, select: { slug: true, updated_at: true } }),
  ]);
  const iso = (rows: { slug: string; updated_at: Date }[]) => rows.map((r) => ({ slug: r.slug, updated_at: r.updated_at.toISOString() }));
  return { products: iso(products), categories: iso(categories) };
}

export async function getAboutPage(): Promise<AboutContent> {
  "use cache";
  cacheLife("hours");
  cacheTag(CONTENT_TAG);
  const row = await prisma.siteContent.findUnique({ where: { key: ABOUT_KEY } });
  return readAbout(row?.data);
}

export async function getWhyPage(): Promise<WhyContent> {
  "use cache";
  cacheLife("hours");
  cacheTag(CONTENT_TAG);
  const row = await prisma.siteContent.findUnique({ where: { key: WHY_KEY } });
  return readWhy(row?.data);
}

export async function getContactPage(): Promise<ContactContent> {
  "use cache";
  cacheLife("hours");
  cacheTag(CONTENT_TAG);
  const row = await prisma.siteContent.findUnique({ where: { key: CONTACT_KEY } });
  return readContact(row?.data);
}