/**
 * The facts and figures behind the Why LESPARO page and the home page preview, in one place so the business can change them.
 *
 * Verified means the business has confirmed the figure. A figure whose `value` is null is not shown on the live site (it
 * appears as a dashed "to be confirmed" placeholder while developing), so nothing unconfirmed is ever presented as fact.
 *
 * - familyYears: the family textile trade began in Erode in 1979 (About page). "40+" is the business's own wording.
 * - established: LESPARO launched in 2017. This is separate from the family's years in textiles.
 * - showrooms: "5000+ textile showrooms" was given to us by the business owner on 2026-12-02. Confirm before wide publicity.
 * - capacity, monthlyCapacity: production capacity. Not supplied yet: set a value, a unit (for example "pieces") and verified: true,
 *   and they appear on the Why choose LESPARO page and the home page. Until then they are hidden (a dashed marker shows while developing).
 */
export type Figure = { value: number | null; suffix?: string; unit?: string; label: string; verified: boolean; note: string };

export const WHY_FIGURES: Record<"familyYears" | "established" | "showrooms" | "states" | "capacity" | "monthlyCapacity", Figure> = {
  familyYears: { value: 40, suffix: "+", unit: "years", label: "Years of family textile experience", verified: true, note: "Family cloth trade in Erode since 1979" },
  established: { value: 2017, label: "LESPARO established", verified: true, note: "LESPARO became its own brand in 2017" },
  showrooms: { value: 5000, suffix: "+", label: "Textile showrooms", verified: true, note: "Figure supplied by the business owner, to be re-confirmed" },
  states: { value: 3, label: "South Indian states served", verified: true, note: "Tamil Nadu, Kerala and Karnataka" },
  capacity: { value: null, unit: "", label: "Annual production capacity", verified: false, note: "Awaiting a verified figure from the business" },
  monthlyCapacity: { value: null, unit: "", label: "Monthly production capacity", verified: false, note: "Awaiting a verified figure from the business" },
};

/** A picture of this page, stored in the public media bucket under site/why/ (uploaded with scripts/upload-why-images.ts). */
export const whyImage = (name: string) => `${(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "")}/storage/v1/object/public/product-media/site/why/${name}.webp`;

/** Categories shown in the product gallery. Only those published in the catalogue are linked and shown. */
export const WHY_CATEGORIES = [
  { slug: "gents", name: "Gents wear", src: whyImage("adventure-t-shirt-mens"), pos: "50% 22%", note: "Polos, tees and trousers" },
  { slug: "hoodies", name: "Hoodies", src: whyImage("armour-mens-with-zip"), pos: "50% 22%", note: "Zip and pullover" },
  { slug: "gents-tracks", name: "Track pants", src: whyImage("celebrity-gents-jogger"), pos: "50% 45%", note: "Plain, rib and jogger" },
  { slug: "gents-shorts", name: "Shorts", src: whyImage("millionaire-gents-shorts"), pos: "50% 35%", note: "Everyday and sport" },
  { slug: "gents-3-4th", name: "3/4th pants", src: whyImage("air-force-gents-3-4th"), pos: "50% 45%", note: "Easy, relaxed fits" },
] as const;
