/** Sizes that can carry their own price (Product.price_large). */
export const LARGE_SIZES = ["3XL", "4XL", "5XL"];

/** What one piece of this size costs. */
export function unitPrice(price: number, priceLarge: number | null | undefined, size: string | null): number {
  return priceLarge != null && size !== null && LARGE_SIZES.includes(size) ? priceLarge : price;
}

/**
 * The sizes a product is sold in: those saved on it, plus 3XL to 5XL once they have a price.
 * Every place that shows sizes, takes orders or counts stock reads them through this.
 */
export function offeredSizes(sizes: string[], priceLarge: number | null | undefined): string[] {
  return priceLarge != null && sizes.length ? [...sizes, ...LARGE_SIZES.filter((s) => !sizes.includes(s))] : sizes;
}
