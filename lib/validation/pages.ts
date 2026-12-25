import { z } from "zod";
import { BUSINESS, formattedAddress } from "@/lib/business";
import { linkSchema } from "@/lib/validation/content";
import { WHY_CATEGORIES } from "@/lib/why-lesparo";

/**
 * The words on the About, Why LESPARO and Contact pages, edited in the admin under "About page", "Why LESPARO page" and "Contact page".
 * Each is stored as JSON in site_content. Pictures and films stay in the page code; lists keep their order and photos by position.
 * Every default below is what the page said before it became editable, so nothing changes until someone edits it.
 */
export const ABOUT_KEY = "about_page";
export const CONTACT_KEY = "contact_page";
export const WHY_KEY = "why_page";

const t = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);
const seo = z.object({ title: t(70), description: t(220) });

export const aboutSchema = z.object({
  seo,
  intro: z.object({ eyebrow: t(60), headingA: t(80), headingB: t(60), text: t(500) }),
  stats: z.array(z.object({ value: t(20), label: t(60) })).max(3),
  vision: z.object({ label: t(40), text: t(400), measuresLabel: t(40), measures: z.array(t(40)).max(4) }),
  history: z.object({ label: t(40), heading: t(80), text: t(400), items: z.array(z.object({ year: t(8), title: t(60), body: t(600), caption: t(80) })).max(7) }),
  ranges: z.object({ label: t(40), heading: t(80), items: z.array(z.object({ name: t(40), link: linkSchema, note: t(140) })).max(3) }),
  quality: z.object({ label: t(40), headingA: t(60), headingB: t(60), points: z.array(t(220)).max(4), readLabel: t(40), fullA: t(900), fullB: t(900) }),
  trademark: z.object({ label: t(40), heading: t(80), rows: z.array(z.object({ key: t(40), value: t(100) })).max(8) }),
  visit: z.object({ label: t(40), shopLabel: t(30), wholesaleLabel: t(40) }),
});
export type AboutContent = z.infer<typeof aboutSchema>;

const email = z.union([z.email("Enter a full email address."), z.literal("")]);
export const contactSchema = z.object({
  seo,
  banner: z.object({ eyebrow: t(40), heading: t(60), text: t(160) }),
  call: z.object({ heading: t(30), officeLabel: t(40), officePhone: t(30), careLabel: t(40), carePhone: t(30), careHours: t(40) }),
  write: z.object({ heading: t(30), email, timingLabel: t(40), hours: t(40), social: z.array(z.object({ label: t(30), href: linkSchema })).max(5) }),
  visit: z.object({ heading: t(30), name: t(80), address: z.array(t(100)).max(8), adminLabel: t(40), adminAddress: z.array(t(100)).max(8), mapLabel: t(40) }),
  bulk: z.object({ text: t(300), buttonLabel: t(40), buttonLink: linkSchema }),
});
export type ContactContent = z.infer<typeof contactSchema>;

const block = z.object({ eyebrow: t(60), heading: t(100), text: t(500), quote: t(200) });
export const whySchema = z.object({
  seo,
  hero: block.extend({ buttonLabel: t(40) }),
  production: block.extend({ cards: z.array(z.object({ title: t(60), value: t(12), suffix: t(6), unit: t(20), note: t(200) })).max(3) }),
  reach: block.extend({ states: z.array(z.object({ title: t(40), text: t(200) })).max(4) }),
  showrooms: block.extend({ count: t(12), suffix: t(6) }),
  range: block.extend({ items: z.array(z.object({ name: t(40), note: t(80) })).max(5) }),
  cta: z.object({ eyebrow: t(60), heading: t(100), text: t(400), primaryLabel: t(40), partnerLabel: t(40), enquiryLabel: t(40) }),
});
export type WhyContent = z.infer<typeof whySchema>;

export const DEFAULT_WHY: WhyContent = {
  seo: {
    title: "Why choose LESPARO",
    description: "More than garments, a partner in your growth. LESPARO (Abija Exports, Erode) supplies textile showrooms across Andhra Pradesh, Tamil Nadu, Kerala and Karnataka with knitted and woven apparel.",
  },
  hero: {
    eyebrow: "Why choose LESPARO",
    heading: "More Than Garments. A Partner in Your Growth.",
    text: "From manufacturing to market delivery, LESPARO brings together textile experience, diverse apparel collections and dependable supply to support retail businesses.",
    quote: "Built on textile experience. Driven by quality. Ready for your showroom.",
    buttonLabel: "Discover our strengths",
  },
  production: {
    eyebrow: "01 · Production capacity",
    heading: "Built to Produce. Ready to Deliver.",
    text: "With manufacturing experience and dedicated production capabilities, LESPARO focuses on delivering diverse garment collections to meet the needs of retail businesses.",
    quote: "Made in volume. Finished with care.",
    // A figure left empty is not shown: nothing unconfirmed is presented as fact.
    cards: [
      { title: "Annual production capacity", value: "", suffix: "", unit: "", note: "Our annual capacity figure will be shown here once it is confirmed." },
      { title: "Monthly production capacity", value: "", suffix: "", unit: "", note: "Our monthly capacity figure will be shown here once it is confirmed." },
      { title: "Manufacturing experience", value: "40", suffix: "+", unit: "years", note: "Years of family textile experience behind every LESPARO garment." },
    ],
  },
  reach: {
    eyebrow: "02 · Product availability",
    heading: "Closer to Retailers. Across South India.",
    text: "LESPARO supplies textile showrooms across Andhra Pradesh, Tamil Nadu, Kerala and Karnataka, helping retail businesses access diverse apparel collections.",
    quote: "Your shelf stays full, close to home.",
    states: [
      { title: "Tamil Nadu", text: "Our home state. The office and production base are in Erode." },
      { title: "Andhra Pradesh", text: "Textile showrooms across Andhra Pradesh are supplied from Erode." },
      { title: "Kerala", text: "Textile showrooms across Kerala are supplied from Erode." },
      { title: "Karnataka", text: "Textile showrooms across Karnataka are supplied from Erode." },
    ],
  },
  showrooms: {
    eyebrow: "03 · Textile showrooms",
    heading: "Trusted by 5,000+ Textile Showrooms.",
    text: "Every partnership represents trust, consistency and shared growth. LESPARO is proud to serve textile showrooms and support their everyday apparel business needs.",
    quote: "Happy showrooms, season after season.",
    count: "5000",
    suffix: "+",
  },
  range: {
    eyebrow: "04 · Product variety",
    heading: "One Partner. Multiple Collections.",
    text: "From everyday casualwear to essential textile products, LESPARO offers collections for different customer segments and retail requirements.",
    quote: "One partner to call. Many collections to sell.",
    items: WHY_CATEGORIES.map((c) => ({ name: c.name, note: c.note })),
  },
  cta: {
    eyebrow: "07 · Business partnership",
    heading: "Let’s Grow Your Business Together.",
    text: "Looking for a dependable garment manufacturing and wholesale supply partner? Connect with LESPARO and explore business opportunities.",
    primaryLabel: "Explore B2B Sales",
    partnerLabel: "Become a Business Partner",
    enquiryLabel: "Send Wholesale Enquiry",
  },
};

export const DEFAULT_ABOUT: AboutContent = {
  seo: {
    title: "About LESPARO",
    description: "From R. Yuvaraj in 1979 to Abija Exports and LESPARO in 2017: four decades of textiles from Erode, Tamil Nadu. Our vision, history, trademark and quality policy.",
  },
  intro: {
    eyebrow: "About LESPARO",
    headingA: "Forty years of textiles",
    headingB: "from Erode.",
    text: "Built on four decades of hands-on textile experience, LESPARO today supplies textile showrooms across Andhra Pradesh, Tamil Nadu, Kerala and Karnataka, with the aim of taking the brand across India.",
  },
  stats: [
    { value: "1979", label: "Family trade begins" },
    { value: "4 states", label: "Andhra Pradesh, Tamil Nadu, Kerala, Karnataka" },
    { value: "2017", label: "LESPARO launches" },
  ],
  vision: {
    label: "Vision",
    text: "Our vision is to build India’s most dependable\ncustomer centric apparel company,\nmeasured by repeat trust, comfort & dignified\nstyle for all situations",
    measuresLabel: "Measured by",
    measures: ["Repeat trust", "Comfort", "Dignified style"],
  },
  history: {
    label: "Company history",
    heading: "One family, seven chapters.",
    text: "Choose a year, or let it turn by itself. The large photograph is illustrative of each era; the small one is where that story continues today, in the LESPARO range.",
    items: [
      { year: "1979", title: "R. Yuvaraj, Erode", body: "Mr. Yuvaraj founds R. Yuvaraj in Erode, a city known for textiles. The business begins by supplying lungis, dhoties and mull cloth to Kerala.", caption: "A weaver at a hand loom" },
      { year: "1999", title: "The next generation", body: "His son, Y. Sathish, joins as a trainee after a business administration degree, and soon takes a leading role in the company’s growth and expansion.", caption: "A handloom and its striped cloth" },
      { year: "2001", title: "Y. Sathish & Co.", body: "After about two years in the family business, he starts Y. Sathish & Co.: churidar materials, Kerala special dhoties and Kerala sarees, sold to showrooms, chain stores and wholesalers in Kerala and Tamil Nadu.", caption: "Rolls of cloth, ready for showrooms" },
      { year: "2017", title: "Abija Exports and LESPARO", body: "After his own market survey, he launches Abija Exports, the unit behind LESPARO: knitted and woven casual wear. Shorts, 3/4th pants and track suits for leisure, sports and ethnic wear.", caption: "Yarn cones on a mill rack" },
      { year: "2020", title: "Building the range", body: "LESPARO keeps building its everyday wear for men, with attention to comfortable fabric, a good fit and neat stitching.", caption: "A T-shirt and track pants in training" },
      { year: "2023", title: "Growing with our showrooms", body: "The brand grows alongside the showrooms that stock it, listening to what their customers ask for and keeping quality at the centre.", caption: "Everyday track pants and T-shirt" },
      { year: "2026", title: "LESPARO today", body: "LESPARO now brings its men’s wear online: shorts, track pants, 3/4th pants, T-shirts and hoodies. Showrooms across Andhra Pradesh, Tamil Nadu, Kerala and Karnataka buy from us, and the road ahead leads to every part of India.", caption: "Men’s casual wear" },
    ],
  },
  ranges: {
    label: "What we make",
    heading: "Garments made in Erode.",
    items: [
      { name: "Gents", link: "/collections/gents", note: "Shorts, tracks, 3/4th and T-shirts for men." },
      { name: "Hoodies", link: "/collections/hoodies", note: "Hoodies for cooler days, with and without a zip." },
      { name: "New Arrivals", link: "/collections/new-styles", note: "The newest styles from LESPARO." },
    ],
  },
  quality: {
    label: "Quality policy",
    headingA: "Made to be worn,",
    headingB: "and trusted.",
    points: [
      "Good-quality wearables, to the agreed requirement, details and price.",
      "An unforgettable wearing experience.",
      "Customer satisfaction, through quality procedures that meet or exceed international standards.",
      "A replacement policy that stands behind it: maximum effort, a high standard of quality parameters.",
    ],
    readLabel: "Read the policy in full",
    fullA: "To provide the customer with good-quality wearables and an unforgettable wearing experience, to the agreed requirement, in accordance with the details and price. The company is committed to achieving customer satisfaction through quality procedures operated to meet or exceed the requirements of international standards.",
    fullB: "Our replacement policy speaks to our quality assurance: we are trying to meet international quality with maximum effort and a high standard of quality parameters.",
  },
  trademark: {
    label: "Trademark",
    heading: "The mark is registered.",
    rows: [
      { key: "Application ID", value: "3620885" },
      { key: "Class", value: "25 (clothing)" },
      { key: "Filed", value: "26 August 2017, Chennai IP office" },
      { key: "Registered to", value: "Y. Sathish, trading as Abija Exports" },
      { key: "Status (as listed)", value: "Accepted & advertised" },
    ],
  },
  visit: { label: "Visit or call", shopLabel: "Shop the range", wholesaleLabel: "Wholesale enquiries" },
};

export const DEFAULT_CONTACT: ContactContent = {
  seo: {
    title: "Contact",
    description: "Contact LESPARO (Abija Exports), 110/6 SVC Prime, Veerappampalayam, Thindal Post, Erode 638012. Phone, email and visiting details.",
  },
  banner: { eyebrow: "Contact", heading: "Talk to us", text: "Visit, call or write. We’re happy to help." },
  call: { heading: "Call", officeLabel: "Office", officePhone: BUSINESS.phone.display, careLabel: "Customer care", carePhone: BUSINESS.customerCare.display, careHours: BUSINESS.customerCare.hours },
  write: { heading: "Write", email: BUSINESS.email, timingLabel: "Contact timing", hours: BUSINESS.contactHours, social: BUSINESS.social.map((s) => ({ label: s.label, href: s.href })) },
  visit: { heading: "Visit", name: `${BUSINESS.displayName} (Corporate Office)`, address: formattedAddress(), adminLabel: "Admin Office", adminAddress: [...BUSINESS.adminAddress], mapLabel: "Open in Google Maps" },
  bulk: { text: "For bulk orders and quotations, the wholesale enquiry form reaches our sales team directly and gives you a reference number.", buttonLabel: "Send a wholesale enquiry", buttonLink: "/wholesale#enquire" },
};

/** Saved content laid over the defaults section by section, so one bad or missing section never blanks the page. */
function readSections<T extends z.ZodObject>(schema: T, fallback: z.infer<T>, data: unknown): z.infer<T> {
  const saved = (data ?? {}) as Record<string, unknown>;
  const base = fallback as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(schema.shape).map(([key, part]) => {
      const parsed = (part as z.ZodType).safeParse({ ...(base[key] as object), ...((saved[key] ?? {}) as object) });
      return [key, parsed.success ? parsed.data : base[key]];
    }),
  ) as z.infer<T>;
}
export const readAbout = (data: unknown) => readSections(aboutSchema, DEFAULT_ABOUT, data);
export const readContact = (data: unknown) => readSections(contactSchema, DEFAULT_CONTACT, data);
export const readWhy = (data: unknown) => readSections(whySchema, DEFAULT_WHY, data);

/** A phone number as shown ("86087 46046") to a tel: link. Ten digits are Indian mobile numbers. */
export function telHref(shown: string) {
  const digits = shown.replace(/\D/g, "");
  if (!digits) return "";
  return `tel:${digits.length === 10 ? "+91" : "+"}${digits}`;
}