import { z } from "zod";
import { BUSINESS, officeLines } from "@/lib/business";
import { linkSchema } from "@/lib/validation/content";

/**
 * Everything on the home page that the admin can change, in page order. Stored as JSON in site_content under HOME_PAGE_KEY;
 * until something is saved, DEFAULT_HOME keeps the page exactly as designed.
 */
export const HOME_PAGE_KEY = "home_page";

const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);
const needed = (max: number) => text(max).min(1, "This cannot be empty.");

/** A picture shipped with the site (starts with "/") or one uploaded to the public media bucket. */
export const imageSchema = z
  .string()
  .min(1, "Add a picture.")
  .max(500)
  .refine((v) => (v.startsWith("/") && !v.startsWith("//")) || /^https:\/\/[^/\s]+\/storage\/v1\/object\/public\/product-media\/\S+$/.test(v), "Upload the picture here.");

/** CSS object-position, e.g. "50% 30%": which part of a picture stays in view when it is cropped. */
const focus = z.string().regex(/^\d{1,3}% \d{1,3}%$/);

const tile = z.object({ name: needed(40), link: linkSchema, image: imageSchema, focus });
const picture = z.object({ title: needed(60), text: text(240), image: imageSchema, focus });
/** A link for the announcement bar: a site path, an https address or a mailto, or nothing. */
const barHref = z.string().trim().max(300).refine((v) => v === "" || (v.startsWith("/") && !v.startsWith("//")) || /^https:\/\/[^\s]+$/.test(v) || /^mailto:[^\s@]+@[^\s@]+$/.test(v), { message: "Use a site path like /shop, an https:// address or mailto:name@example.com." });
const button = { buttonLabel: text(40), buttonLink: linkSchema };
/** Empty hides it. Spaces, brackets, dashes and a leading + are allowed. */
const phone = text(30).regex(/^(\+?[\d\s()-]{6,})?$/, "Enter a phone number using digits.");
/** A video file on this site (starts with "/") or a hosted https link. Empty means no video yet. */
const video = z.union([z.literal(""), z.string().trim().max(500).regex(/^(\/(?!\/)\S+|https:\/\/\S+)$/, "Use a file on this site, like /videos/fabric.mp4, or a full https link.")]);
const namedLink = z.object({ label: needed(40), link: linkSchema });

export const homeSchema = z.object({
  /** The slim strip above the header, on every page. Up to 5 messages roll one at a time. */
  announcement: z.object({ show: z.boolean(), messages: z.array(z.object({ text: text(120), linkLabel: text(40), href: barHref, /** Shorter wording for narrow screens; empty uses the full wording. */ phoneText: text(30).optional(), phoneLinkLabel: text(24).optional() })).max(5) }),
  banner: z.object({
    show: z.boolean(),
    slides: z
      .array(
        z.object({
          label: text(60),
          title: needed(40),
          highlight: text(40),
          text: text(160),
          ...button,
          image: imageSchema,
          imagePhone: z.union([imageSchema, z.literal("")]),
          focus,
          alt: text(200),
          /** false: show the picture as it is, without the dark shade that keeps the headline readable on a photograph. */
          shade: z.boolean().optional(),
          /** Where the text card sits on a wide screen: left (default) or right. Pick a picture whose subject is on the other side. */
          layout: z.enum(["left", "right", "center", "top-right"]).optional(),
          /** How the text is dressed (headline, tag and button style), so banners need not all read the same way. Default: pill. */
          look: z.enum(["pill", "chip", "editorial", "lines", "outline", "marker", "stack", "minimal"]).optional(),
          /** Colours of the text card: the card, the text on it, and the accent (second headline line, buttons, tag). Hex, for example #f4efe6. */
          card: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
          ink: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
          accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
        }),
      )
      .min(1, "Keep at least one banner, or switch the banner off.")
      .max(10),
  }),
  explore: z.object({ show: z.boolean(), heading: needed(60), tiles: z.array(tile).max(12) }),
  shopBy: z.object({ show: z.boolean(), heading: needed(60), tiles: z.array(tile).max(4) }),
  /** One product (by its web address name) for each card; an empty one is filled with the newest product. */
  launches: z.object({ show: z.boolean(), heading: needed(60), products: z.array(z.string().max(160)).max(4) }),
  film1: z.object({ show: z.boolean() }),
  statement: z.object({ show: z.boolean(), label: text(60), heading: needed(80), points: z.array(needed(100)).max(5), ...button, image: imageSchema, focus }),
  story: z.object({ show: z.boolean(), label: text(60), heading: needed(100), text: text(500), facts: z.array(z.object({ value: needed(20), text: text(100) })).max(4), ...button, image: imageSchema, focus }),
  /** Fabric innovations: a carousel of short videos (a picture shows until a video is added). */
  innovations: z.object({
    show: z.boolean(),
    label: text(60),
    heading: needed(60),
    items: z.array(z.object({ name: needed(40), tag: text(40), line: text(200), link: linkSchema, image: imageSchema, focus, video })).max(8),
  }),
  /** The company film with a few words beside it. No video yet shows a placeholder. */
  companyFilm: z.object({ show: z.boolean(), label: text(60), heading: needed(60), text: text(400), video, image: imageSchema, focus }),
  film2: z.object({ show: z.boolean() }),
  details: z.object({ show: z.boolean(), label: text(60), heading: needed(100), panels: z.array(picture).max(3) }),
  quality: z.object({ show: z.boolean(), label: text(60), heading: needed(100), highlight: text(100), points: z.array(z.object({ title: needed(60), text: text(300) })).max(3), ...button, badge: text(60), image: imageSchema, focus }),
  looks: z.object({ show: z.boolean(), heading: needed(60), ...button, items: z.array(z.object({ title: needed(40), link: linkSchema, image: imageSchema, focus })).max(8) }),
  faq: z.object({ show: z.boolean(), label: text(60), heading: needed(80), ...button, items: z.array(z.object({ question: needed(150), answer: needed(800) })).max(12) }),
  wholesale: z.object({ show: z.boolean(), label: text(40), heading: needed(120), text: text(500), ...button, steps: z.array(z.object({ title: needed(40), text: text(200) })).max(4) }),
  /** The strip above the footer. It and the footer appear at the bottom of every page, not only the home page. */
  quote: z.object({ show: z.boolean(), heading: needed(80), ...button, callLabel: text(20) }),
  footer: z.object({
    tagline: text(80),
    address: z.array(text(100)).max(8),
    collectionsHeading: needed(40),
    companyHeading: needed(40),
    links: z.array(namedLink).max(10),
    contactHeading: needed(40),
    officePhone: phone,
    careLabel: text(40),
    carePhone: phone,
    careHours: text(40),
    email: z.union([z.email("Enter a full email address."), z.literal("")]),
    social: z.array(namedLink).max(5),
    trademark: text(240),
  }),
});

export type HomeContent = z.infer<typeof homeSchema>;

const slide = (id: string, label: string, title: string, highlight: string, body: string, buttonLabel: string, buttonLink: string, focusAt: string, alt: string) => ({
  label,
  title,
  highlight,
  text: body,
  buttonLabel,
  buttonLink,
  image: `/hero-bg/banner-${id}.webp`,
  imagePhone: `/hero-bg/banner-${id}-mobile.webp`,
  focus: focusAt,
  alt,
});
/** Designed banners keep their own colours: the headline side is already plain enough to read on. */
const unshaded = (s: ReturnType<typeof slide>) => ({ ...s, shade: false });
const range = (name: string, slug: string, file: string) => ({ name, link: `/collections/${slug}`, image: `/range/${file}.webp`, focus: "50% 50%" });

/**
 * The new campaign banners, waiting for client approval. To put them on the home page, set DEFAULT_HOME.banner.slides to this
 * list (their pictures are already in public/hero-bg).
 */
export const NEW_BANNERS: HomeContent["banner"]["slides"] = [
  unshaded(slide("court", "", "Game Day.", "Every Day.", "Tees, shorts and cargos that keep moving.", "Shop now", "/collections/gents", "50% 50%", "A man in two LESPARO looks, a black tee with brown shorts and a beige tee with brown cargo pants, holding a basketball")),
  unshaded(slide("arches", "", "Smart Casuals.", "Easy Style.", "Polos, tees and relaxed trousers for every day.", "Shop now", "/shop", "50% 50%", "A man in two LESPARO looks, a sage green polo with white trousers and a rust brown tee with beige trousers")),
  unshaded(slide("weekend", "", "Weekend Casuals.", "Easy Does It.", "Easy tees and polos for days off.", "Shop now", "/shop", "50% 50%", "A man in two LESPARO looks, a cream zip tee with black pants and a grey polo with white trousers")),
  unshaded(slide("disc", "", "Relaxed Fits.", "All Day Style.", "Full sleeves, tees and track pants.", "Shop now", "/collections/gents", "50% 50%", "A man in two LESPARO looks, a dusty pink full sleeve tee with black pants and a white tee with maroon track pants")),
  unshaded(slide("gym", "", "Gym Ready.", "Push Your Limit.", "Training tees, shorts and track pants.", "Shop now", "/collections/gents", "50% 50%", "A man holding a weight plate in two LESPARO looks, a black tee with slate shorts and a white tee with olive track pants")),
  unshaded(slide("feature", "", "Track Pants.", "Built to Move.", "Ribbed fabric with an elastic waistband.", "Shop track pants", "/collections/gents-tracks", "50% 50%", "A man in a white tee and maroon LESPARO track pants, with close-ups of the elastic waistband and ribbed fabric")),
  unshaded(slide("street", "", "Street Style.", "Own the Look.", "Tees, polos and wide trousers.", "Shop now", "/shop", "50% 50%", "A man in two LESPARO looks, a cream zip tee with black pants and a grey polo with white trousers, against a purple brick wall")),
];

type Layout = "left" | "right" | "center" | "top-right";
type Look = "pill" | "chip" | "editorial" | "lines" | "outline" | "marker" | "stack" | "minimal";
/** A banner in the rounded-card design: the whole picture, and a solid coloured text card on the side opposite the people. */
const cardBanner = (file: string, title: string, highlight: string, body: string, buttonLabel: string, buttonLink: string, focusAt: string, alt: string, tag: string, layout: Layout, look: Look, card: string, ink: string, accent: string) => ({
  layout,
  look,
  card,
  ink,
  accent,
  label: tag,
  title,
  highlight,
  text: body,
  buttonLabel,
  buttonLink,
  image: `/images/homepage-banners/${file}.webp`,
  imagePhone: "",
  focus: focusAt,
  alt,
});

/**
 * The six plain-photo banners (2026-12-02) in the rounded-card design. They show on the home page only while
 * HOME_BANNERS_FROM_CODE=1 (see readHome); to make them the real banners, set DEFAULT_HOME.banner.slides to this list.
 */
export const NATURAL_BANNERS: HomeContent["banner"]["slides"] = [
  cardBanner("lesparo-gym-premium", "Gym Ready.", "Push Your Limit.", "Training tees, shorts and track pants for every rep.", "Shop shorts", "/collections/gents-shorts", "75% 30%", "Two men in LESPARO training wear holding dumbbells in a gym", "Sweat now. Look good later.", "left", "chip", "#f3eee6", "#262a22", "#b45f1c"),
  cardBanner("lesparo-basketball-premium", "Game Day.", "Every Day.", "Tees and shorts for the court and the street.", "Shop now", "/shop", "35% 60%", "A man in a black LESPARO tee and khaki shorts holding a basketball on a rooftop court", "Run the court. Own the street.", "right", "outline", "#efe3d3", "#2a1c14", "#b23a28"),
  cardBanner("lesparo-street-premium", "Street Style.", "Own the Look.", "Tees, cargos and relaxed trousers for the city.", "Shop now", "/shop", "100% 100%", "Three men in LESPARO tees, cargo pants and trousers in a beige studio with an arch", "Three looks. Zero effort.", "left", "marker", "#c4553b", "#fff4ea", "#fff4ea"),
  cardBanner("lesparo-casual-premium", "Smart Casuals.", "Easy Style.", "Zip tees and textured tees with easy black trousers for every day.", "Shop now", "/shop", "75% 35%", "Two men in a LESPARO sage green zip tee and a maroon textured tee with black track pants on a whitewashed villa terrace", "Dress easy. Walk tall.", "left", "editorial", "#2f5a4d", "#f6efe2", "#f2a98c"),
  cardBanner("lesparo-hoodie-premium", "Layer Up.", "Stay Cool.", "Soft zip hoodies and easy tops for cooler days.", "Shop hoodies", "/collections/hoodies", "70% 35%", "Two men in a LESPARO black zip hoodie and a grey sleeveless tee standing in a bright brick loft room", "Cold mornings, covered.", "left", "lines", "#6e3a22", "#fbeee0", "#f4b58d"),
  cardBanner("lesparo-fitness-premium", "Move Better.", "Live Brighter.", "Light training tops and soft white track pants.", "Shop track pants", "/collections/gents-tracks", "75% 30%", "A man in a LESPARO sleeveless tee and white track pants holding a kettlebell in an outdoor calisthenics plaza", "Stretch. Lift. Repeat.", "left", "stack", "#efe6d9", "#2b2118", "#8a5a34"),
  cardBanner("lesparo-brand-thread-bird-big-logo", "Born in Erode.", "Worn Everywhere.", "Comfortable everyday wear, made with care.", "Our story", "/about", "50% 50%", "A bird made of coloured embroidery threads flying out of thread spools towards the LESPARO logo", "Stitched with care", "top-right", "minimal", "#f7ece0", "#3b2a22", "#c75b45"),
];

export const DEFAULT_HOME: HomeContent = {
  banner: {
    show: true,
    slides: [
      slide("lifestyle", "", "Everyday Wear.", "Made to Move.", "Soft cotton knits for men, women and kids.", "Shop the look", "/shop", "50% 55%", "A young woman and man laughing together on old stone steps, wearing LESPARO tees and track pants"),
      slide("sprint", "", "Move Better.", "Live Brighter.", "Plain, rib and jogger track pants that keep up.", "Shop track pants", "/collections/gents-tracks", "55% 28%", "A runner mid-stride on a track in a mustard LESPARO tee and navy track pants"),
      slide("minimal", "", "Style in", "Every Stitch.", "Everyday and training tees you will live in.", "Shop T-shirts", "/collections/gents-t-shirt", "55% 42%", "A woman seated in front of colourful arches, wearing a mauve LESPARO tee"),
      slide("category-hoodies", "Hoodies Collection", "Layer Up.", "Stay Cool.", "Hoodies for cooler days.", "Shop Hoodies", "/collections/hoodies", "50% 50%", "A man in a slate-blue LESPARO zip hoodie standing on a city overpass"),
      slide("category-new-styles", "New Arrivals", "Just In.", "Fresh Looks.", "The newest styles from LESPARO.", "Shop New Arrivals", "/collections/new-styles", "50% 50%", "A man in a cream LESPARO tee and black trousers posing against pastel colour blocks and arches"),
    ],
  },
  explore: {
    show: true,
    heading: "Explore the range",
    tiles: [
      range("Gents", "gents", "gents"),
      range("Shorts", "gents-shorts", "shorts"),
      range("Tracks", "gents-tracks", "tracks"),
      range("3/4th", "gents-3-4th", "three-quarter"),
      range("Hoodies", "hoodies", "hoodies"),
      range("New Arrivals", "new-styles", "new-styles"),
    ],
  },
  shopBy: {
    show: true,
    heading: "Shop by category",
    tiles: [
      { name: "Gents", link: "/collections/gents", image: "/looks/pink-zip-tee.jpg", focus: "50% 30%" },
      { name: "Track pants", link: "/collections/gents-tracks", image: "/collections/tracks.jpg", focus: "50% 75%" },
      { name: "Shorts", link: "/collections/gents-shorts", image: "/collections/shorts.jpg", focus: "50% 60%" },
      { name: "Tees", link: "/collections/gents-t-shirt", image: "/looks/tee-knee.jpg", focus: "50% 30%" },
    ],
  },
  launches: { show: true, heading: "Our new launches", products: [] },
  film1: { show: true },
  statement: {
    show: true,
    label: "The LESPARO promise",
    heading: BUSINESS.tagline,
    points: ["Gents wear", "Textiles from the family trade", "Made in Erode, supplied across four states"],
    buttonLabel: "Shop the range",
    buttonLink: "/shop",
    image: "/looks/training.jpg",
    focus: "50% 30%",
  },
  story: {
    show: true,
    label: "Our story",
    heading: "Four decades of cloth, one new name.",
    text: "LESPARO grows out of a family textile trade in Erode. Today it brings gents casual wear to showrooms.",
    facts: [
      { value: "1979", text: "The family cloth trade begins in Erode" },
      { value: "2017", text: "LESPARO launches as its own brand" },
      { value: "4 states", text: "Andhra Pradesh, Tamil Nadu, Kerala and Karnataka" },
    ],
    buttonLabel: "Read our story",
    buttonLink: "/about",
    image: "/looks/rust-tee.jpg",
    focus: "50% 25%",
  },
  innovations: {
    show: true,
    label: "Fabric innovation",
    heading: "LESPARO Innovations",
    items: [
      { name: "Fine-gauge jersey", tag: "T-shirts", line: "Smooth, compact knit for T-shirts that sit soft and keep their shape.", link: "/collections/gents-t-shirt", image: "/spotlight/tee-detail.jpg", focus: "50% 55%", video: "" },
      { name: "Rib knit", tag: "Track pants", line: "Stretch and recovery for waistbands and cuffs that stay comfortable all day.", link: "/collections/gents-tracks", image: "/collections/tracks.jpg", focus: "50% 70%", video: "" },
      { name: "Piqué and textured knits", tag: "Polos and tees", line: "A raised surface that gives polos and tees depth, with the LESPARO bird on the chest.", link: "/collections/gents", image: "/looks/pattern-tee.jpg", focus: "50% 22%", video: "" },
      { name: "Soft hoodie knit", tag: "Hoodies", line: "A soft, dense knit for cooler days, in zip and pullover hoodies.", link: "/collections/hoodies", image: "/menu/hoodies.jpg", focus: "50% 22%", video: "" },
      { name: "Contrast trims", tag: "Gents wear", line: "Collars and cuffs in a second colour, finished with care for a smart-casual look.", link: "/collections/gents", image: "/looks/sage-polo.jpg", focus: "50% 25%", video: "" },
    ],
  },
  companyFilm: {
    show: true,
    label: "Company film",
    heading: "Behind the Scenes",
    text: "A look inside LESPARO: the family, the cloth and the care that goes into every garment. Our company film is on its way, and it will play right here.",
    video: "",
    image: "/looks/slate-tee.jpg",
    focus: "50% 30%",
  },
  film2: { show: true },
  details: {
    show: true,
    label: "In the detail",
    heading: "Look closer at the cloth.",
    panels: [
      { title: "Drawcord waistband", text: "A soft elasticated waist with a woven drawcord, set into a fine textured knit.", image: "/spotlight/waist.jpg", focus: "50% 25%" },
      { title: "Textured jacquard knit", text: "A raised, crinkled surface knitted into the cloth, with the LESPARO bird on the chest.", image: "/spotlight/tee-detail.jpg", focus: "50% 55%" },
      { title: "Contrast collar and cuffs", text: "A sage textured knit polo, trimmed in blue at the collar and sleeves.", image: "/looks/sage-polo-collar.jpg", focus: "50% 25%" },
    ],
  },
  quality: {
    show: true,
    label: "Quality promise",
    heading: "Good-quality wearables, and an",
    highlight: "unforgettable wearing experience.",
    points: [
      { title: "Quality policy", text: "We commit to the agreed requirement, details and price, and to customer satisfaction through quality procedures that meet or exceed international standards." },
      { title: "Replacement policy", text: "Our replacement policy speaks to our quality assurance: we make every effort to meet international quality, to a high standard of quality parameters." },
    ],
    buttonLabel: "About LESPARO",
    buttonLink: "/about",
    badge: "Abija Exports · Erode",
    image: "/looks/pink-full-sleeve.jpg",
    focus: "50% 30%",
  },
  looks: {
    show: true,
    heading: "The studio edit",
    buttonLabel: "Shop everything",
    buttonLink: "/shop",
    items: [
      { title: "Everyday tee", link: "/collections/gents-t-shirt", image: "/looks/grey-tee.jpg", focus: "50% 30%" },
      { title: "Cargo track pants", link: "/collections/gents-tracks", image: "/looks/cargo-pants.jpg", focus: "50% 60%" },
      { title: "Tee and cargos", link: "/shop", image: "/looks/beige-tee.jpg", focus: "50% 35%" },
      { title: "Training fit", link: "/collections/gents", image: "/looks/white-tee.jpg", focus: "50% 35%" },
    ],
  },
  faq: {
    show: true,
    label: "Buying from LESPARO",
    heading: "Questions, answered.",
    buttonLabel: "Ask us directly",
    buttonLink: "/contact",
    items: [
      { question: "How do I get wholesale prices?", answer: "Wholesale rates are quoted, not listed. Add products to your enquiry list or send a wholesale enquiry with quantities, sizes and colours, and our sales team will come back with a quotation." },
      { question: "Can I buy a single piece online?", answer: "Products that show a retail price can be added to the cart and bought online. Everything else is by enquiry." },
      { question: "Where do you supply?", answer: "LESPARO supplies textile showrooms across Andhra Pradesh, Tamil Nadu, Kerala and Karnataka, from Erode." },
      { question: "What does the range include?", answer: "Gents T-shirts, shorts, track pants, 3/4ths and hoodies." },
      { question: "How can I reach you?", answer: `Call the office on ${BUSINESS.phone.display}, or customer care on ${BUSINESS.customerCare.display} (${BUSINESS.customerCare.hours}). You can also write to ${BUSINESS.email}.` },
    ],
  },
  wholesale: {
    show: true,
    label: "Wholesale",
    heading: "Supplying showrooms, retailers and wholesalers.",
    text: "LESPARO supplies textile showrooms across Andhra Pradesh, Tamil Nadu, Kerala and Karnataka. Tell us what you need (products, quantities, sizes and colours) and our sales team will come back to you with a quotation.",
    buttonLabel: "Request a quote",
    buttonLink: "/wholesale#enquire",
    steps: [
      { title: "Browse", text: "Add products to your enquiry list as you explore the catalogue." },
      { title: "Specify", text: "Share quantities, sizes, colours and any reference images." },
      { title: "Review", text: "Our sales team reviews your requirement and follows up." },
      { title: "Quotation", text: "Receive pricing and supply details for your order." },
    ],
  },
  announcement: {
    show: true,
    messages: [
      { text: "Men’s wear, now online ·", linkLabel: "shop online", href: "/shop" },
      { text: "Supplying showrooms across Andhra Pradesh, Tamil Nadu, Kerala & Karnataka ·", linkLabel: "Get a wholesale quote", href: "/wholesale#enquire", phoneText: "For showrooms ·" },
      { text: "Write to us ·", linkLabel: BUSINESS.email, href: `mailto:${BUSINESS.email}` },
    ],
  },
  quote: { show: true, heading: "Stock LESPARO. Become a business partner.", buttonLabel: "Request a quote", buttonLink: "/wholesale#enquire", callLabel: "Call" },
  footer: {
    tagline: BUSINESS.tagline,
    address: [BUSINESS.displayName, ...officeLines()],
    collectionsHeading: "Collections",
    companyHeading: "Company",
    links: [
      { label: "About LESPARO", link: "/about" },
      { label: "Wholesale enquiries", link: "/wholesale" },
      { label: "Contact", link: "/contact" },
      { label: "Quality policy", link: "/policies/quality" },
      { label: "Terms of use", link: "/policies/terms" },
      { label: "Privacy", link: "/policies/privacy" },
      { label: "Shipping & returns", link: "/policies/shipping-returns" },
    ],
    contactHeading: "Talk to us",
    officePhone: BUSINESS.phone.display,
    careLabel: "Customer care",
    carePhone: BUSINESS.customerCare.display,
    careHours: BUSINESS.customerCare.hours,
    email: BUSINESS.email,
    social: BUSINESS.social.map((s) => ({ label: s.label, link: s.href })),
    trademark: "LESPARO is a device trademark of Y. Sathish, trading as Abija Exports (Application 3620885, Class 25).",
  },
};

/**
 * The saved home page still names the brown polo photos that repeated down the page. Each of those places gets its own picture
 * here, without writing to the database the live site shares. A picture the admin chooses instead is left alone.
 */
function freshPhotos(home: HomeContent): HomeContent {
  const swap = <T extends { image: string }>(item: T, old: string, next: Partial<T> & { image: string }): T => (item.image === old ? { ...item, ...next } : item);
  return {
    ...home,
    shopBy: { ...home.shopBy, tiles: home.shopBy.tiles.map((x) => swap(x, "/collections/gents.jpg", { image: "/looks/pink-zip-tee.jpg", focus: "50% 30%" })) },
    story: swap(home.story, "/collections/range.jpg", { image: "/looks/rust-tee.jpg", focus: "50% 25%" }),
    innovations: { ...home.innovations, items: home.innovations.items.map((x) => swap(x, "/collections/garments.jpg", { image: "/looks/sage-polo.jpg" })) },
    companyFilm: swap(home.companyFilm, "/collections/range.jpg", { image: "/looks/slate-tee.jpg" }),
    details: { ...home.details, panels: home.details.panels.map((x) => swap(x, "/collections/garments.jpg", { image: "/looks/sage-polo-collar.jpg", text: "A sage textured knit polo, trimmed in blue at the collar and sleeves." })) },
    quote: home.quote.heading === "Stocking a showroom? Get a quote." ? { ...home.quote, heading: "Stock LESPARO. Become a business partner." } : home.quote,
    footer: { ...home.footer, social: home.footer.social.map((s) => (/(twitter|x)[.]com[/]lesparofashions/.test(s.link) ? { label: "Facebook", link: "https://www.facebook.com/lesparofashions" } : s)) },
    quality: swap(home.quality, "/collections/kavi.jpg", { image: "/looks/pink-full-sleeve.jpg" }),
  };
}

/** Saved content laid over the defaults section by section, so one bad or missing section never blanks the whole page. */
export function readHome(data: unknown): HomeContent {
  const saved = (data ?? {}) as Record<string, unknown>;
  return freshPhotos(Object.fromEntries(
    Object.entries(homeSchema.shape).map(([key, schema]) => {
      // Local preview only: HOME_BANNERS_FROM_CODE=1 in .env.local shows the card banners from the code instead of the saved ones,
      // so the database (shared with the live site) is not touched.
      if (key === "banner" && process.env.HOME_BANNERS_FROM_CODE === "1") return [key, { ...DEFAULT_HOME.banner, slides: NATURAL_BANNERS }];
      const fallback = DEFAULT_HOME[key as keyof HomeContent];
      const parsed = schema.safeParse({ ...fallback, ...((saved[key] ?? {}) as object) });
      return [key, parsed.success ? parsed.data : fallback];
    }),
  ) as HomeContent);
}
