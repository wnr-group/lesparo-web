/**
 * Garment measurements from the client's SPEC SHEET and hoodies chart (inches, garment laid flat).
 * Only the measurements a customer can compare are listed; factory details such as pocket bag or drawcord length are not.
 * A product with no matching chart on the sheet (jacket, boxer, loose fits we cannot identify) returns null.
 */
const SIZES = ["M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];

type Row = [label: string, values: number[]];
export type SizeChart = { sizes: string[]; rows: { label: string; values: (number | string)[] }[] };

const WAIST = "Waist (half, relaxed)";
const HIP = "Hip (half)";
const LENGTH = "Full length";

const WAIST_REGULAR = [12.5, 13.5, 14.5, 15.5, 16.5, 17.5, 18.5];
const HIP_REGULAR = [19.75, 20.75, 21.75, 22.75, 23.75, 24.75, 25.75];
const bottom = (length: number[], waist = WAIST_REGULAR, hip = HIP_REGULAR): Row[] => [[WAIST, waist], [HIP, hip], [LENGTH, length]];

const TEE_LENGTH: Row = ["Front length", [27, 28, 29, 30, 31, 32, 33]];
const CHEST: Row = ["Chest (half)", [20, 21, 22, 23, 24, 25, 26]];

/** Junior sizes are chest numbers, so they have their own columns. */
const JUNIOR_SIZES = ["20", "22", "24", "26", "28", "30", "32", "34", "36"];
const JUNIOR_HOODIES: Row[] = [
  ["Front length", [17, 18, 19, 20, 21, 22, 23, 24, 25]],
  ["Chest and bottom (half)", [10, 11, 12, 13, 14, 15, 16, 17, 18]],
  ["Shoulder", [10.5, 11, 11.5, 12, 12.5, 13, 13.5, 14, 14.5]],
];

const CHARTS = {
  hoodies: [TEE_LENGTH, CHEST, ["Shoulder", [17, 17.5, 18.5, 19.5, 21, 22, 23]], ["Armhole", [9.5, 10, 10.5, 11, 11.5, 12, 12.5]]] as Row[],
  track: bottom([40, 42, 42, 42, 43, 43, 43]),
  shorts: bottom([18.5, 19.5, 20.5, 21.5, 22.5, 22.5, 22.5]),
  threeQuarter: bottom([24, 25, 26, 27, 28, 29, 30]),
  airy: bottom([40, 42, 42, 42], [12.5, 13.5, 14.5, 15.5], [21, 22, 23, 24]),
  baggy: bottom([40, 42, 42, 42], [14, 15, 16, 17], [19, 20, 21, 22]),
  tee: [TEE_LENGTH, CHEST, ["Shoulder", [16.5, 17.25, 18, 18.75, 19.5, 20.25, 21]], ["Sleeve length", [8, 8.5, 9, 9.5, 9.75, 10, 10.25]]] as Row[],
  fullSleeve: [TEE_LENGTH, CHEST, ["Shoulder", [16.5, 17.25, 18, 18.75, 19.5, 20.25, 21]]] as Row[],
  sleeveless: [TEE_LENGTH, CHEST, ["Shoulder", [15, 15.75, 16.5, 17.25, 18, 18.75, 19.5]], ["Armhole", [9.5, 10, 10.5, 11, 11.5, 12, 12.5]]] as Row[],
};

function chartFor(slug: string, category: string): Row[] | null {
  // The sheet says the regular track chart must not be used for the Trooper track.
  if (/boxer|jacket|^trooper-gents-track/.test(slug)) return null;
  if (category === "hoodies") return CHARTS.hoodies;
  if (category === "gents-shorts") return CHARTS.shorts;
  if (category === "gents-3-4th") return CHARTS.threeQuarter;
  if (category === "gents-tracks") return slug.startsWith("airy-") ? CHARTS.airy : slug.startsWith("baggy-") ? CHARTS.baggy : CHARTS.track;
  if (category === "gents-t-shirt") return slug.includes("sleeveless") ? CHARTS.sleeveless : slug.includes("full-sleeve") ? CHARTS.fullSleeve : CHARTS.tee;
  return null;
}

/** The chart for a product, narrowed to the sizes it is sold in. Hoodies show every size on the sheet, as the client asked. */
export function getSizeChart(slug: string, category: string, productSizes: string[]): SizeChart | null {
  const junior = category === "hoodies" && productSizes.some((s) => JUNIOR_SIZES.includes(s));
  const rows = junior ? JUNIOR_HOODIES : chartFor(slug, category);
  if (!rows) return null;
  const sizes = junior ? JUNIOR_SIZES : SIZES;
  const sold = productSizes.filter((s) => sizes.indexOf(s) >= 0 && sizes.indexOf(s) < rows[0][1].length);
  const columns = category === "hoodies" && sold.length ? sizes : sold;
  if (!columns.length) return null;
  return { sizes: columns, rows: rows.map(([label, values]) => ({ label, values: columns.map((s) => values[sizes.indexOf(s)]) })) };
}

/** Fit comparison from the client's in-store fit board (inches, for a size 34 waist). */
export const FIT_GUIDE = {
  fits: ["Slim fit", "Classic fit", "Crop fit"],
  rows: [
    { label: "Waist size", values: ['34"', '34"', '34"'] },
    { label: "Thighs", values: ['25"', '25½"', '25½"'] },
    { label: "Knees", values: ['16¾"', '17¼"', '17¼"'] },
    { label: "Bottom opening", values: ['14½"', '15¾"', '13¼"'] },
  ],
};

/** The fit board shows trousers, so it goes with the tracks. */
export const hasFitGuide = (category: string) => category === "gents-tracks";
