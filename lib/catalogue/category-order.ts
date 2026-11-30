/**
 * Categories in the order customers meet them. A category is on the website only when it and every category above it is
 * published (the same rule the customer pages follow). Those come first, as a tree in display order; the hidden ones follow.
 */
export type CategoryRow = { id: string; parent_id: string | null; name: string; display_order: number; is_published: boolean };

export type OrderedCategory<T> = {
  category: T;
  /** Levels below the top of the tree. */
  depth: number;
  /** The full path, e.g. "Garments › Gents › Shorts". */
  label: string;
  visible: boolean;
};

export function customerOrder<T extends CategoryRow>(all: T[]): OrderedCategory<T>[] {
  const out: OrderedCategory<T>[] = [];
  const walk = (parent: string | null, depth: number, path: string[], shown: boolean) =>
    all
      .filter((c) => c.parent_id === parent)
      .sort((a, b) => a.display_order - b.display_order || a.name.localeCompare(b.name))
      .forEach((category) => {
        const trail = [...path, category.name];
        const visible = shown && category.is_published;
        out.push({ category, depth, label: trail.join(" › "), visible });
        walk(category.id, depth + 1, trail, visible);
      });
  walk(null, 0, [], true);
  return [...out.filter((c) => c.visible), ...out.filter((c) => !c.visible)];
}
