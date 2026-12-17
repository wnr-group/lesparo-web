/**
 * Business details verified on lesparo.com (Contact Us, footer, Company History pages,
 * crawled 2026-10-19). Change only with business confirmation.
 */
export const BUSINESS = {
  brand: "LESPARO",
  legalName: "Abija Exports",
  displayName: "LESPARO — Abija Exports",
  tagline: "Accomplish Great Things",
  address: {
    lines: ["110/6, SVC Prime - Veerappampalayam", "Thindal Post"],
    city: "Erode",
    postcode: "638012",
    region: "Tamil Nadu",
    country: "India",
  },
  /** The corporate office is `address` above; this is the admin office. */
  adminAddress: ["5, 5A, 5B, N.M.S. Compound", "Erode – 638001, Tamil Nadu"],
  phone: { display: "86087 46046", href: "tel:+918608746046" },
  customerCare: { display: "93425 46046", href: "tel:+919342546046", hours: "9:30 AM – 6:30 PM" },
  contactHours: "9:30 AM – 6:30 PM",
  email: "company@abijaexports.com",
  social: [
    { label: "Instagram", href: "https://www.instagram.com/lesparofashions" },
    { label: "Facebook", href: "https://www.facebook.com/lesparofashions" },
  ],
} as const;

/** Both offices under their headings, for the footer. */
export const OFFICE_HEADINGS = ["Admin", "Corporate Office"] as const;
export function officeLines() {
  const a = BUSINESS.address;
  return [OFFICE_HEADINGS[0], ...BUSINESS.adminAddress, OFFICE_HEADINGS[1], ...a.lines, `${a.city} – ${a.postcode}, ${a.region}`];
}

export function formattedAddress() {
  const a = BUSINESS.address;
  return [...a.lines, `${a.city} – ${a.postcode}`, `${a.region}, ${a.country}`];
}
