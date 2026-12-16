/**
 * Shipping charge from the India Post Parcel Contractual tariff (rupees).
 * Pure and shared: the checkout shows the quote, the server recomputes it when the order is placed and stores the result.
 * The tariff values below are copied from the client's tariff image and must not be changed without a new tariff.
 */

/** Every product is packed at 500 g, whatever it is: weight = total quantity x 500 g. */
export const UNIT_WEIGHT_GRAMS = 500;

/**
 * GST on the shipping charge, in percent. 0 until the client confirms the tax treatment: the tariff note says only
 * "Goods and Services Tax shall be levied as applicable". The tariff values are treated as GST-exclusive, so a rate
 * set here is added on top of them.
 */
export const SHIPPING_GST_PERCENT = 0;

export type ShippingZone = "local" | "state" | "metro" | "other";

export const ZONE_LABEL: Record<ShippingZone, string> = { local: "Local", state: "Within state", metro: "Zone / Metro", other: "Other states" };

/** Slab upper limits in grams, then the rate per zone. */
const SLABS: { upTo: number; label: string; rate: Record<ShippingZone, number> }[] = [
  { upTo: 500, label: "Up to 500 g", rate: { local: 27, state: 31, metro: 34, other: 35 } },
  { upTo: 1000, label: "501–1000 g", rate: { local: 31, state: 44, metro: 51, other: 57 } },
  { upTo: 1500, label: "1001–1500 g", rate: { local: 36, state: 58, metro: 70, other: 80 } },
  { upTo: 2000, label: "1501–2000 g", rate: { local: 45, state: 80, metro: 100, other: 115 } },
  { upTo: 3000, label: "2001–3000 g", rate: { local: 57, state: 100, metro: 125, other: 145 } },
  { upTo: 4000, label: "3001–4000 g", rate: { local: 69, state: 120, metro: 150, other: 175 } },
  { upTo: 5000, label: "4001–5000 g", rate: { local: 81, state: 140, metro: 175, other: 205 } },
];
/** Added for each further kilogram, or part of one, above 5 kg. */
const EXTRA_PER_KG: Record<ShippingZone, number> = { local: 15, state: 20, metro: 25, other: 30 };

/**
 * The delivery PIN code decides the zone (the postal service prices by PIN, and the typed state can be misspelt).
 * Parcels leave from Erode (PIN 638xxx). Tamil Nadu is PIN 600–643. Metro cities outside Tamil Nadu are matched by
 * their PIN prefix. Chennai (600xxx) is inside Tamil Nadu, so it is priced as Within state.
 */
const LOCAL_PREFIXES = ["638"];
const STATE_RANGE: [number, number] = [600, 643];
const METRO_PREFIXES = ["110", "400", "700", "560", "500", "380", "411"]; // Delhi, Mumbai, Kolkata, Bengaluru, Hyderabad, Ahmedabad, Pune

export class ShippingError extends Error {}

const cleanPin = (pin: string) => pin.replace(/\s+/g, "");

/** The zone for a PIN code. Throws for anything that is not a valid 6-digit PIN, so a wrong tariff is never picked silently. */
export function shippingZone(postcode: string): ShippingZone {
  const pin = cleanPin(postcode);
  if (!/^[1-9]\d{5}$/.test(pin)) throw new ShippingError("Enter a valid 6 digit PIN code to work out delivery.");
  const prefix = pin.slice(0, 3);
  if (LOCAL_PREFIXES.includes(prefix)) return "local";
  const n = Number(prefix);
  if (n >= STATE_RANGE[0] && n <= STATE_RANGE[1]) return "state";
  if (METRO_PREFIXES.includes(prefix)) return "metro";
  return "other";
}

export function shippingCharge(totalGrams: number, zone: ShippingZone): { charge: number; slab: string } {
  if (!Number.isInteger(totalGrams) || totalGrams <= 0) throw new ShippingError("Nothing to ship.");
  const slab = SLABS.find((s) => totalGrams <= s.upTo);
  if (slab) return { charge: slab.rate[zone], slab: slab.label };
  const last = SLABS[SLABS.length - 1];
  const extraKg = Math.ceil((totalGrams - last.upTo) / 1000);
  return { charge: last.rate[zone] + extraKg * EXTRA_PER_KG[zone], slab: `Above 5 kg: 4001–5000 g rate + ${extraKg} extra kg` };
}

export type ShippingQuote = {
  quantity: number;
  weightGrams: number;
  zone: ShippingZone;
  slab: string;
  /** The tariff amount before tax. */
  charge: number;
  tax: number;
  /** Charge plus tax: what the buyer pays for delivery. */
  total: number;
};

const paisa = (n: number) => Math.round(n * 100) / 100;

/** The delivery quote for a whole order: total quantity across every line, one weight, one tariff. */
export function quoteShipping(totalQuantity: number, postcode: string): ShippingQuote {
  if (!Number.isInteger(totalQuantity) || totalQuantity <= 0) throw new ShippingError("Nothing to ship.");
  const zone = shippingZone(postcode);
  const weightGrams = totalQuantity * UNIT_WEIGHT_GRAMS;
  const { charge, slab } = shippingCharge(weightGrams, zone);
  const tax = paisa((charge * SHIPPING_GST_PERCENT) / 100);
  return { quantity: totalQuantity, weightGrams, zone, slab, charge, tax, total: paisa(charge + tax) };
}
