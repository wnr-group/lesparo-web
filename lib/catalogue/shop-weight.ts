/**
 * How far forward a product sits on the Shop all and category pages (the default "Featured" sort). A higher weightage shows
 * first; products with the same weightage show newest first. Set in the admin's Products table and saved in site content.
 */
export const SHOP_WEIGHT_KEY = "shop-weight";
export const MAX_WEIGHT = 9999;

/** Weightage by product id. A product not listed has 0; anything unreadable is ignored. */
export function readWeights(data: unknown): Record<string, number> {
  const weights = (data as { weights?: unknown } | null | undefined)?.weights;
  if (!weights || typeof weights !== "object") return {};
  return Object.fromEntries(Object.entries(weights).filter((e): e is [string, number] => typeof e[1] === "number" && Number.isFinite(e[1])));
}

type Ranked = { id: string; created_at: Date; images: unknown[] };

/** Highest weightage first, then products with a photo, then the most recently added. */
export const byWeight = (weights: Record<string, number>) => (a: Ranked, b: Ranked) =>
  (weights[b.id] ?? 0) - (weights[a.id] ?? 0) ||
  Number(b.images.length > 0) - Number(a.images.length > 0) ||
  b.created_at.getTime() - a.created_at.getTime() ||
  a.id.localeCompare(b.id);
