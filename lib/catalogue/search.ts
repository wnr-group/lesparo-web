/**
 * Shop search. Every word typed must be found somewhere on the product; plurals, hyphens and spaces do not matter.
 *
 * A product type ("shorts") is looked for only in the name and category, and a colour ("black") only in the name and
 * colours. Descriptions mention other garments and shades ("wear with track pants"), which would bring up the wrong
 * products. Every other word ("cotton", "polo") is looked for in all of the text.
 */
export type SearchableProduct = {
  name: string;
  sku: string | null;
  category: string | null;
  colours: string[];
  /** Fabric, feature lines and description. */
  details: string[];
};

const GARMENTS = ["tshirt", "short", "track", "hoodie", "34th"];

/** Other ways of writing the same thing, applied to the text and to what is typed. */
const SAME: [RegExp, string][] = [
  [/\bt ?shirt/g, "tshirt"],
  [/\btee ?shirt/g, "tshirt"],
  [/\b(tee|shirt)(s?)\b/g, "tshirt$2"],
  [/\btrack ?(pant|suit)s?\b/g, "track"],
  [/\b(jogger|lower)s?\b/g, "track"],
  [/\b(hoody|hoodys)\b/g, "hoodie"],
  [/\bsweat ?tshirts?\b/g, "hoodie"],
  [/\bgray\b/g, "grey"],
];

const singular = (w: string) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);

/** Lower-case words with punctuation removed: "T-Shirts" and "t shirt" both become "tshirt", "3/4th" becomes "34th". */
export function searchWords(text: string): string[] {
  let t = text.toLowerCase().replace(/['’/]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  for (const [from, to] of SAME) t = t.replace(from, to);
  return t.split(" ").filter(Boolean).map(singular);
}

const startsAny = (words: string[], w: string) => words.some((x) => x.startsWith(w));

/** Returns the products that match, in the order given. A query with no letters or digits matches everything. */
export function searchProducts<T>(rows: T[], query: string, read: (row: T) => SearchableProduct): T[] {
  // The range is all menswear, so "men's" or "gents" narrows nothing down.
  const typed = searchWords(query.slice(0, 60)).filter((w) => !["men", "mens", "gent", "male"].includes(w));
  if (!typed.length) return rows;

  const indexed = rows.map((row) => {
    const p = read(row);
    return { row, sku: (p.sku ?? "").toLowerCase().replace(/[^a-z0-9]/g, ""), name: searchWords(p.name), category: searchWords(p.category ?? ""), colours: searchWords(p.colours.join(" ")), details: searchWords(p.details.join(" ")) };
  });
  const colourWords = new Set(indexed.flatMap((p) => p.colours));

  return indexed
    .filter((p) =>
      typed.every((w, i) => {
        // "short sleeve" describes a sleeve, it does not ask for shorts.
        const garment = GARMENTS.includes(w) && !typed[i + 1]?.startsWith("sleeve");
        if (garment) return startsAny(p.name, w) || startsAny(p.category, w);
        // Shorts and tracks are described as going well with polos; only a T-shirt can be one.
        if (w === "polo" && !p.category.includes("tshirt")) return p.name.includes(w);
        if (colourWords.has(w)) return p.name.includes(w) || p.colours.includes(w);
        return startsAny(p.name, w) || startsAny(p.category, w) || startsAny(p.colours, w) || startsAny(p.details, w) || (w.length > 2 && p.sku.includes(w));
      }),
    )
    .map((p) => p.row);
}
