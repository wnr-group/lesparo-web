/** The home page's "New launches" row is this many cards. */
export const LAUNCH_CARDS = 4;

/**
 * Fills the New launches cards. `chosen[i]` is the product the admin picked for card i; a card left empty (or whose product is
 * no longer on sale) takes the newest product not already in the row. `newest` must be newest first.
 */
export function pickLaunches<T extends { slug: string }>(newest: T[], chosen: string[]): T[] {
  const bySlug = new Map(newest.map((p) => [p.slug, p]));
  const cards = Array.from({ length: LAUNCH_CARDS }, (_, i) => bySlug.get(chosen[i] ?? ""));
  const used = new Set(cards.flatMap((p) => (p ? [p.slug] : [])));
  return cards.flatMap((card) => {
    if (card) return [card];
    const next = newest.find((p) => !used.has(p.slug));
    if (!next) return [];
    used.add(next.slug);
    return [next];
  });
}
