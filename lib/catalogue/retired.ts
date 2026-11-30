/**
 * Ranges the business has taken off the website. Their categories are unpublished and their products archived; the admin also
 * leaves these categories (and everything under them) out of its lists. Nothing is deleted: to bring a range back, remove its
 * slug here, publish its categories and restore its products.
 */
export const RETIRED_RANGES = ["fabric-unstitched", "kids", "boys", "women"];

/** The categories without the retired ones. `keepId` stays listed, so an old product still shows the category it is in. */
export function withoutRetired<T extends { id: string; parent_id: string | null; slug: string }>(all: T[], keepId?: string | null): T[] {
  const byId = new Map(all.map((c) => [c.id, c]));
  const retired = (c: T | undefined): boolean => !!c && (RETIRED_RANGES.includes(c.slug) || retired(c.parent_id ? byId.get(c.parent_id) : undefined));
  return all.filter((c) => c.id === keepId || !retired(c));
}
