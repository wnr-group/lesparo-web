import { COLOUR_LABEL, colourSpecs, savedColours, type ProductColour } from "./product-colours";

import type { Spec } from "./legacy-description";

/**
 * A product's `specs` list holds ordered label/value pairs. Some labels have their own section on the product page and their own
 * fields in the admin; every other label is shown under "Key highlights".
 */
export const SPEC_LABELS = { feature: "Feature", suitable: "Suitable for", care: "Care instruction", sizeGuide: "Size guide", colour: COLOUR_LABEL } as const;

const SECTION_LABELS = new Set<string>(Object.values(SPEC_LABELS));

export type Feature = { title: string; text: string };
export type SpecParts = { features: Feature[]; suitable: string; care: string; sizeGuide: string; others: Spec[]; /** Absent until an admin edits them. */ colours?: ProductColour[] };

/** A feature is stored as "Title: text". Without a short title before ": ", the whole line is the title. */
export function parseFeature(value: string): Feature {
  const cut = value.indexOf(": ");
  return cut > 0 && cut < 70 ? { title: value.slice(0, cut), text: value.slice(cut + 2) } : { title: value, text: "" };
}

export const specValues = (specs: Spec[], label: string) => specs.filter((s) => s.label === label).map((s) => s.value);
export const highlightSpecs = (specs: Spec[]) => specs.filter((s) => !SECTION_LABELS.has(s.label));

/** The admin form's view of the list. */
export function splitSpecs(specs: Spec[]): SpecParts {
  return {
    features: specValues(specs, SPEC_LABELS.feature).map(parseFeature),
    suitable: specValues(specs, SPEC_LABELS.suitable).join(", "),
    care: specValues(specs, SPEC_LABELS.care).join("\n"),
    sizeGuide: specValues(specs, SPEC_LABELS.sizeGuide).join("\n"),
    others: highlightSpecs(specs),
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
  ];
}
