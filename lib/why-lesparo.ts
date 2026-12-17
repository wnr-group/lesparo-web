/** The pictures of the Why LESPARO page. Its words and figures are edited in the admin (lib/validation/pages.ts). */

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
