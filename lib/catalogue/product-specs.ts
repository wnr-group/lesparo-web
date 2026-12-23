import { COLOUR_LABEL, colourSpecs, savedColours, type ProductColour } from "./product-colours";

import type { Spec } from "./legacy-description";
import { DELIVERY_POINTS } from "./placeholder-content";
import type { SizeChart } from "./size-charts";

/**
 * A product's `specs` list holds ordered label/value pairs. Some labels have their own section on the product page and their own
 * fields in the admin; every other label is shown under "Key highlights".
 */
export const SPEC_LABELS = { feature: "Feature", suitable: "Suitable for", care: "Care instruction", sizeGuide: "Size guide", colour: COLOUR_LABEL, origin: "Country of origin", type: "Product type", chartSizes: "Size chart sizes", chartRow: "Size chart row" } as const;

/** A product's own wording for a delivery point is stored under its title. */
const noteLabel = (title: string) => `${title} note`;

const SECTION_LABELS = new Set<string>([...Object.values(SPEC_LABELS), ...DELIVERY_POINTS.map((d) => noteLabel(d.title))]);

export type Feature = { title: string; text: string };
export type SpecParts = { features: Feature[]; suitable: string; care: string; sizeGuide: string; others: Spec[]; /** Empty means the standard value. */ origin?: string; type?: string; /** By delivery point title; only the ones reworded for this product. */ delivery?: Record<string, string>; /** Absent means the standard chart, null means no chart. */ sizeChart?: SizeChart | null; /** Absent until an admin edits them. */ colours?: ProductColour[] };

/** A feature is stored as "Title: text". Without a short title before ": ", the whole line is the title. */
export function parseFeature(value: string): Feature {
  const cut = value.indexOf(": ");
  return cut > 0 && cut < 70 ? { title: value.slice(0, cut), text: value.slice(cut + 2) } : { title: value, text: "" };
}

export const specValues = (specs: Spec[], label: string) => specs.filter((s) => s.label === label).map((s) => s.value);
export const highlightSpecs = (specs: Spec[]) => specs.filter((s) => !SECTION_LABELS.has(s.label));

/** The product's own size chart: undefined when it uses the standard one, null when it is hidden. */
export function savedSizeChart(specs: Spec[]): SizeChart | null | undefined {
  const [sizes] = specValues(specs, SPEC_LABELS.chartSizes);
  if (sizes === undefined) return undefined;
  if (sizes === "none") return null;
  const names = sizes.split("|");
  return {
    sizes: names,
    rows: specValues(specs, SPEC_LABELS.chartRow).map((row) => {
      const [label, ...values] = row.split("|");
      return { label, values: names.map((_, i) => values[i] ?? "") };
    }),
  };
}

function sizeChartSpecs(chart: SizeChart | null | undefined): Spec[] {
  if (chart === undefined) return [];
  const clean = (v: number | string) => String(v).replaceAll("|", " ").trim();
  const rows = (chart?.rows ?? []).filter((r) => clean(r.label));
  if (!chart?.sizes.length || !rows.length) return [{ label: SPEC_LABELS.chartSizes, value: "none" }];
  return [
    { label: SPEC_LABELS.chartSizes, value: chart.sizes.map((s) => clean(s) || "-").join("|") },
    ...rows.map((r) => ({ label: SPEC_LABELS.chartRow, value: [r.label, ...chart.sizes.map((_, i) => r.values[i] ?? "")].map(clean).join("|") })),
  ];
}

/** The delivery points as this product words them. */
export const deliveryPoints = (own: Record<string, string> = {}) => DELIVERY_POINTS.map((d) => ({ title: d.title, body: own[d.title]?.trim() || d.body }));

export const savedDelivery = (specs: Spec[]): Record<string, string> =>
  Object.fromEntries(DELIVERY_POINTS.flatMap((d) => specValues(specs, noteLabel(d.title)).map((v) => [d.title, v])));

/** The admin form's view of the list. */
export function splitSpecs(specs: Spec[]): SpecParts {
  return {
    features: specValues(specs, SPEC_LABELS.feature).map(parseFeature),
    suitable: specValues(specs, SPEC_LABELS.suitable).join(", "),
    care: specValues(specs, SPEC_LABELS.care).join("\n"),
    sizeGuide: specValues(specs, SPEC_LABELS.sizeGuide).join("\n"),
    others: highlightSpecs(specs),
    origin: specValues(specs, SPEC_LABELS.origin)[0] ?? "",
    type: specValues(specs, SPEC_LABELS.type)[0] ?? "",
    delivery: savedDelivery(specs),
    ...(savedSizeChart(specs) !== undefined && { sizeChart: savedSizeChart(specs) }),
    ...(savedColours(specs) && { colours: savedColours(specs)! }),
  };
}

/** Back to the stored list; blank fields are left out. */
export function composeSpecs(parts: SpecParts): Spec[] {
  const spec = (label: string, value: string): Spec[] => (value.trim() ? [{ label, value: value.trim() }] : []);
  return [
    ...spec(SPEC_LABELS.suitable, parts.suitable),
    ...parts.features.flatMap(({ title, text }) => spec(SPEC_LABELS.feature, [title.trim(), text.trim()].filter(Boolean).join(": "))),
    ...parts.others.filter((s) => s.label.trim() && s.value.trim()),
    ...parts.care.split("\n").flatMap((line) => spec(SPEC_LABELS.care, line)),
    ...spec(SPEC_LABELS.sizeGuide, parts.sizeGuide),
    ...colourSpecs(parts.colours ?? null),
    ...spec(SPEC_LABELS.origin, parts.origin ?? ""),
    ...spec(SPEC_LABELS.type, parts.type ?? ""),
    ...DELIVERY_POINTS.flatMap((d) => spec(noteLabel(d.title), parts.delivery?.[d.title] ?? "")),
    ...sizeChartSpecs(parts.sizeChart),
  ];
}
