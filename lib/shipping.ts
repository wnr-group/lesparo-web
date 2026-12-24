/**
 * Shipping charge from the India Post Parcel Contractual tariff (rupees), GST included.
 * Pure and shared: the checkout shows the quote, the server recomputes it when the order is placed and stores the result.
 * The tariff values below are copied from the client's tariff image and must not be changed without a new tariff.
 */

/** Every product is packed at 500 g, whatever it is: weight = total quantity x 500 g. */
export const UNIT_WEIGHT_GRAMS = 500;

/** GST added on top of the tariff, in percent. It stays 0: the tariff values below already include 18% GST. */
export const SHIPPING_GST_PERCENT = 0;

export type ShippingZone = "local" | "state" | "metro" | "other";

export const ZONE_LABEL: Record<ShippingZone, string> = { local: "Local", state: "Within state", metro: "Zone / Metro", other: "Other states" };

/** Slab upper limits in grams, then the rate per zone. */
const SLABS: { upTo: number; label: string; rate: Record<ShippingZone, number> }[] = [
  { upTo: 500, label: "Up to 500 g", rate: { local: 33, state: 42, metro: 47, other: 55 } },
  { upTo: 1000, label: "501–1000 g", rate: { local: 37, state: 58, metro: 77, other: 84 } },
  { upTo: 1500, label: "1001–1500 g", rate: { local: 42, state: 76, metro: 130, other: 177 } },
  { upTo: 2000, label: "1501–2000 g", rate: { local: 53, state: 105, metro: 165, other: 224 } },
  { upTo: 3000, label: "2001–3000 g", rate: { local: 67, state: 131, metro: 224, other: 295 } },
  { upTo: 4000, label: "3001–4000 g", rate: { local: 81, state: 157, metro: 277, other: 360 } },
  { upTo: 5000, label: "4001–5000 g", rate: { local: 96, state: 184, metro: 325, other: 413 } },
];
/** Added for each further kilogram, or part of one, above 5 kg. */
const EXTRA_PER_KG: Record<ShippingZone, number> = { local: 18, state: 30, metro: 71, other: 77 };

/**
 * The delivery PIN code decides the zone (the postal service prices by PIN, and the typed state can be misspelt).
 * Parcels leave from Erode (PIN 638xxx). Tamil Nadu is PIN 600–643. Metro cities outside Tamil Nadu are matched by
 * their PIN prefix. Chennai (600xxx) is inside Tamil Nadu, so it is priced as Within state.
 */
const LOCAL_PREFIXES = ["638"];
const STATE_RANGE: [number, number] = [600, 643];
const METRO_PREFIXES = ["110", "400", "700", "560", "500", "380", "411"]; // Delhi, Mumbai, Kolkata, Bengaluru, Hyderabad, Ahmedabad, Pune

/**
 * First two digits that no delivery region uses: unallocated numbers, and 90 to 99 (Army Post Office), which cannot be placed
 * on a map. These are refused rather than priced as "Other states".
 */
const UNKNOWN_PREFIX = /^(10|29|35|54|55|65|66|8[6-9]|9\d)/;

export class ShippingError extends Error {}

const cleanPin = (pin: string) => pin.replace(/\s+/g, "");

/** The zone for a PIN code. Throws for anything that is not a valid 6-digit PIN, so a wrong tariff is never picked silently. */
export function shippingZone(postcode: string): ShippingZone {
  const pin = cleanPin(postcode);
  if (!/^[1-9]\d{5}$/.test(pin)) throw new ShippingError("Enter a valid 6 digit PIN code to work out delivery.");
  if (UNKNOWN_PREFIX.test(pin)) throw new ShippingError("We cannot work out delivery for this PIN code. Please check it, or contact us to order.");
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
  /** The tariff amount, GST included. */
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
