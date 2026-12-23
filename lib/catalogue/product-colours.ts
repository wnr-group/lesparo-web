/**
 * Colours of a product and which of its photos show each one.
 *
 * An admin sets them on the product form; they are saved in the product's specs as "Colour" lines. A product nobody has
 * edited uses the starting list below, whose names were read off the photos.
 */
export type ProductColour = { name: string; photos: string[] };

type Spec = { label: string; value: string };

export const COLOUR_LABEL = "Colour";
/** Saved when an admin removes every colour, so the starting list does not come back. */
const NONE = "-";

/** A short, stable name for a photo, from its file name or address. */
export const photoKey = (fileOrUrl: string) => (fileOrUrl.split("?")[0].split("/").pop() ?? "").replace(/\.\w+$/, "").slice(0, 12);

/** The colours saved on the product, or null when nobody has set any. */
export function savedColours(specs: Spec[]): ProductColour[] | null {
  const lines = specs.filter((s) => s.label === COLOUR_LABEL);
  if (!lines.length) return null;
  return lines
    .filter((s) => s.value !== NONE)
    .map((s) => {
      const [name, photos = ""] = s.value.split("|");
      return { name, photos: photos.split(",").filter(Boolean) };
    });
}

export function colourSpecs(colours: ProductColour[] | null): Spec[] {
  if (!colours) return [];
  const lines = colours
    .filter((c) => c.name.trim())
    .map((c) => ({ label: COLOUR_LABEL, value: [c.name.replaceAll("|", " ").trim(), c.photos.map(photoKey).join(",")].filter(Boolean).join("|") }));
  return lines.length ? lines : [{ label: COLOUR_LABEL, value: NONE }];
}

export const startingColours = (slug: string): ProductColour[] => (PRODUCT_COLOURS[slug] ?? []).map((c) => ({ name: c.name, photos: c.photos.map(photoKey) }));

export const coloursFor = (slug: string, specs: Spec[]) => savedColours(specs) ?? startingColours(slug);

export const PRODUCT_COLOURS: Record<string, ProductColour[]> = {
  "adventure-sleeveless-t-shirt-mens": [
    { name: "Navy", photos: ["01-1600.jpg"] },
    { name: "Grey Melange", photos: ["02-1600.jpg"] },
    { name: "Teal Green", photos: ["03-1600.jpg"] },
    { name: "Brown", photos: ["04-1600.jpg"] },
  ],
  "adventure-t-shirt-mens": [
    { name: "Grey Melange", photos: ["01-1600.jpg", "02-1600.jpg", "03-1600.jpg", "04-1600.jpg", "05-1600.jpg", "06-1600.jpg", "07-1600.jpg", "08-1600.jpg"] },
  ],
  "agniq-mens-shorts": [
    { name: "Khaki", photos: ["01-1600.jpg", "02-1600.jpg"] },
    { name: "Black", photos: ["04-1600.jpg", "03-1600.jpg"] },
    { name: "Light Grey", photos: ["05-1600.jpg"] },
    { name: "Dark Brown", photos: ["06-1600.jpg"] },
  ],
  "agniq-mens-track": [
    { name: "Black", photos: ["02-1600.jpg", "04-1600.jpg", "01-1600.jpg"] },
    { name: "Dark Brown", photos: ["03-1600.jpg"] },
    { name: "Olive Brown", photos: ["05-1600.jpg"] },
  ],
  "air-force-gents-3-4th": [
    { name: "Light Grey", photos: ["01.jpg"] },
    { name: "Grey Blue", photos: ["06.jpg", "02.jpg"] },
    { name: "Teal Blue", photos: ["07.jpg", "03.jpg"] },
    { name: "Olive Green", photos: ["04.jpg", "08.jpg"] },
    { name: "Maroon", photos: ["05.jpg"] },
  ],
  "air-force-gents-shorts": [
    { name: "Grey Blue", photos: ["01.jpg", "02.jpg", "03.jpg", "04.jpg", "05.jpg", "06.jpg", "07.jpg", "08.jpg"] },
  ],
  "air-force-gents-track": [
    { name: "Navy Blue", photos: ["01.jpg", "02.jpg", "03.jpg", "04.jpg", "05.jpg", "06.jpg", "07.jpg", "08.jpg"] },
  ],
  "airy-mens-track": [
    { name: "Olive Green", photos: ["ca033a27-21e9-4851-8910-f87a38a87c67.jpg", "604860bd-dbad-4689-b4a7-6c399ae5aeb6.jpg", "50c0e747-3326-4635-9f1c-56247397f400.jpg", "1fd81a78-c93d-4f21-ac85-e87b8a0b0fca.jpg", "4ba3960b-e02f-43e3-801c-5e9ddaed6837.jpg", "bd477c07-e0ef-4b6d-9e9b-94fca93ade26.jpg"] },
  ],
  "alien-mens-shorts": [
    { name: "Navy Blue", photos: ["01-1600.jpg", "02-1600.jpg", "03-1600.jpg", "04-1600.jpg", "05-1600.jpg", "06-1600.jpg", "07-1600.jpg"] },
    { name: "Grey", photos: ["08-1600.jpg"] },
  ],
  "alpha-with-out-zip-without-print": [
    { name: "Blue", photos: ["01-1600.jpg"] },
    { name: "Coral Pink", photos: ["02-1600.jpg", "08-1600.jpg"] },
    { name: "Light Grey", photos: ["03.jpg", "07-1600.jpg"] },
    { name: "Olive Green", photos: ["04.jpg"] },
    { name: "Red", photos: ["05.jpg"] },
    { name: "Royal Blue", photos: ["06-1600.jpg"] },
  ],
  "alpha-with-zip-with-print": [
    { name: "Blue", photos: ["01-1600.jpg", "06-1600.jpg"] },
    { name: "Coral Pink", photos: ["02.jpg"] },
    { name: "Light Grey", photos: ["03-1600.jpg", "07-1600.jpg", "08-1600.jpg"] },
    { name: "Olive Green", photos: ["04-1600.jpg"] },
    { name: "Red", photos: ["05-1600.jpg"] },
  ],
  "armour-mens-with-out-zip": [
    { name: "Navy Blue", photos: ["01.jpg", "04.jpg"] },
    { name: "Rust Brown", photos: ["02.jpg"] },
    { name: "Teal Blue", photos: ["03.jpg", "08.jpg"] },
    { name: "Grey", photos: ["07.jpg", "05.jpg"] },
    { name: "Olive Green", photos: ["06.jpg"] },
  ],
  "armour-mens-with-zip": [
    { name: "Navy Blue", photos: ["01-1600.jpg", "04-1600.jpg"] },
    { name: "Black", photos: ["03-1600.jpg", "02-1600.jpg"] },
    { name: "Grey", photos: ["05-1600.jpg"] },
  ],
  "arrow-track-with-without-rib": [
    { name: "Navy Blue", photos: ["04.jpg", "01.jpg", "06.jpg", "07.jpg"] },
    { name: "Maroon", photos: ["05.jpg", "02.jpg", "08.jpg"] },
    { name: "Grey", photos: ["03.jpg"] },
  ],
  "beat-mens-shorts": [
    { name: "Navy Blue", photos: ["06.jpg", "01.jpg"] },
    { name: "Black", photos: ["02.jpg", "07.jpg"] },
    { name: "Royal Blue", photos: ["08.jpg", "03.jpg"] },
    { name: "Olive Green", photos: ["04.jpg"] },
    { name: "Slate Grey", photos: ["05.jpg"] },
  ],
  "bespoke-gents-t-shirt": [
    { name: "Dusty Brown", photos: ["81ee210e-34a4-44f3-9947-5f06fc22e59a.jpg", "1ff9f4c9-5f72-4b0c-8c06-db8b3d700966.jpg", "8ac30ff7-95e9-4a4d-b227-5fe0682e404a.jpg", "1051cf38-54a9-45b3-a75d-84467d9589ad.jpg", "3757cdea-eb56-43d6-a95a-2dc75e06a435.jpg"] },
    { name: "Beige", photos: ["cba7308e-d275-4475-a880-bfed657671e6.jpg", "bc030006-39c6-4fa3-be95-8b0adf419555.jpg", "7d069e15-4253-477d-984c-e6bffe3a3c82.jpg"] },
  ],
  "bull-gents-3-4": [
    { name: "Charcoal Grey", photos: ["01.jpg", "02.jpg", "08.jpg"] },
    { name: "Maroon", photos: ["03.jpg"] },
    { name: "Black", photos: ["04.jpg", "05.jpg", "07.jpg"] },
    { name: "Blue Grey", photos: ["06.jpg"] },
  ],
  "bull-gents-jogger": [
    { name: "Black", photos: ["01.jpg", "06.jpg"] },
    { name: "Navy Blue", photos: ["08.jpg", "02.jpg"] },
    { name: "Charcoal Grey", photos: ["03.jpg"] },
    { name: "Blue Melange", photos: ["04.jpg", "07.jpg"] },
    { name: "Maroon", photos: ["05.jpg"] },
  ],
  "bull-gents-shorts": [
    { name: "Black", photos: ["01.jpg", "04.jpg", "08.jpg"] },
    { name: "Charcoal Grey", photos: ["02.jpg", "07.jpg"] },
    { name: "Light Grey", photos: ["03.jpg"] },
    { name: "Blue Melange", photos: ["05.jpg"] },
    { name: "Navy Blue", photos: ["06.jpg"] },
  ],
  "bull-gents-track": [
    { name: "Black", photos: ["08.jpg", "07.jpg", "01.jpg", "05.jpg"] },
    { name: "Charcoal Grey", photos: ["06.jpg", "02.jpg"] },
    { name: "Navy Blue", photos: ["04.jpg", "03.jpg"] },
  ],
  "cascade-t-shirt-with-without-print": [
    { name: "Turquoise", photos: ["01-1600.jpg", "02-1600.jpg", "03-1600.jpg", "04-1600.jpg", "05-1600.jpg", "06-1600.jpg", "07-1600.jpg", "08.jpg"] },
  ],
  "celebrity-gents-jogger": [
    { name: "Charcoal Grey", photos: ["01.jpg", "02.jpg", "03.jpg", "04.jpg", "05.jpg", "07-1600.jpg"] },
    { name: "Navy Blue", photos: ["06.jpg", "08.jpg"] },
  ],
  "classy-gents-t-shirt": [
    { name: "Peach Pink", photos: ["7f9e46e7-0824-467d-b096-42fc9a002412.jpg", "ce3365f5-3053-44e2-b439-f22b61f3fd84.jpg", "850c25f9-a70c-4020-8216-1df6f5ef139e.jpg", "f23ab90f-0f3c-4b67-9b7f-85eb5a0ea5d3.jpg"] },
    { name: "Lilac", photos: ["45dc7f3f-7201-4560-9a0a-f31382301c88.jpg", "cd99675c-1802-49f8-b90c-1067599438eb.jpg", "509edd75-590f-4d0a-9c14-b195ca98f252.jpg", "838ca652-6c6f-44b2-8f61-4542c13435a8.jpg"] },
  ],
  "craft-gents-t-shirt-full-sleeve": [
    { name: "Black", photos: ["e5dee079-9ae4-4e76-9db7-db9f384239ae.jpg", "05029a65-391b-403f-a56f-67b2be17dd99.jpg", "76bd3b2c-dc48-4313-b97a-9503452213f9.jpg"] },
    { name: "Blue", photos: ["b1fe6d29-ae20-44b1-9124-3a1b0604dd95.jpg"] },
    { name: "Brown", photos: ["815d37ff-0767-45e6-9384-86b320633756.jpg"] },
    { name: "Grey", photos: ["ef8bc18d-92b6-45af-bcad-8a682b7c03b5.jpg"] },
    { name: "Off White", photos: ["74726d29-837c-4448-98b3-9c691ecb1e71.jpg", "8d6153b0-70bd-443a-9734-2dc5e586b999.jpg"] },
  ],
  "craft-gents-t-shirt-half-sleeve": [
    { name: "Black", photos: ["039393f6-60c0-4f09-ad80-e607f44f1772.jpg", "ce0eb982-4d54-4d81-bd35-343b9cda0c41.jpg", "9cda86e4-6dbd-470a-85ba-4735c1c1ca30.jpg"] },
    { name: "Beige", photos: ["61149299-1bae-4f6e-80f9-a4b9a0c38818.jpg"] },
    { name: "Off White", photos: ["56644bc1-c05c-4a7e-abfa-63013aa99786.jpg"] },
    { name: "Brown", photos: ["9895167b-442a-4906-a322-c295e96ce355.jpg", "a2ae8a62-a8ae-4fa2-ad2d-8cf293fe5566.jpg"] },
    { name: "Blue", photos: ["5f5ce28a-02a7-4d02-b80f-5d0d01449bc0.jpg"] },
  ],
  "dosth-gents-shorts": [
    { name: "Black", photos: ["c6b40ad2-7247-472f-814f-9dcea3b78437.jpg", "d06b5625-161a-40fe-912d-d58b429b1477.jpg", "72bab0b7-4da5-4331-b351-0f90ea565b6f.jpg"] },
    { name: "Charcoal Grey", photos: ["dc5adb55-6c5d-4aa6-8cb1-3492d7c3eef0.jpg"] },
    { name: "Dark Olive", photos: ["c9cd3968-84e0-4332-86f6-e3e018bfb0cf.jpg"] },
    { name: "Light Grey", photos: ["f0543479-5841-499a-a5b6-a55f2537a680.jpg"] },
    { name: "Teal Blue", photos: ["d79f6881-e941-426d-99ed-408de06da4c8.jpg"] },
    { name: "Navy Blue", photos: ["738da976-b75d-41c2-aea7-dab483d6b0de.jpg"] },
  ],
  "dosth-gents-track": [
    { name: "Olive Green", photos: ["85e04344-ca99-4617-beaa-5d1ebc4d4346.jpg", "a0807d4a-3b31-400e-a266-92293a40b27c.jpg", "e3764e22-bdb0-42c5-82d9-2de2b1aba3f0.jpg"] },
    { name: "Light Grey", photos: ["773dd152-80a5-4308-b859-e23b2308bdec.jpg"] },
    { name: "Navy Blue", photos: ["6f1404f2-7395-4774-9740-df1539f80fe9.jpg"] },
    { name: "Charcoal Grey", photos: ["81000afc-1e5f-4392-99d2-32357af67b25.jpg"] },
    { name: "Black", photos: ["0f6568c6-264a-4ffa-8bdb-c575e2289eab.jpg"] },
    { name: "Dark Olive", photos: ["48b90604-a88f-4aa6-b2ef-7af6e8dc79dc.jpg"] },
  ],
  "edge-t-shirt": [
    { name: "Pink", photos: ["d31bd0f8-ce76-4377-a215-c462092a2bfc.jpg", "71425e4e-2c1a-491b-bed3-011717ebe2bf.jpg", "5f9bc9db-8914-4acb-9e69-0608e0c1392f.jpg", "c70d3d68-5865-43d6-8571-33cf0ff8712f.jpg"] },
    { name: "Sage Green", photos: ["a28e4e28-c58e-4d9f-b2ff-8f82adf43fe4.jpg", "8a4f7cd3-a0e5-4ae9-a643-6a153cd5b206.jpg", "200de711-5b55-4a1e-a25d-3c3daaa8d5c3.jpg", "5066bf73-ceb1-4dae-9c72-0b6c5a17dbc2.jpg"] },
  ],
  "elegant-t-shirt-with-without-print": [
    { name: "Turquoise", photos: ["01-1600.jpg", "02.jpg", "03-1600.jpg", "04-1600.jpg", "05-1600.jpg", "06-1600.jpg"] },
    { name: "Grey", photos: ["07-1600.jpg", "08-1600.jpg"] },
  ],
  "fa0001-gents-t-shirt": [
    { name: "Brown Print", photos: ["c5f772f7-2ae5-4e01-8236-f67ae458a402.jpg", "84c2b2d6-f735-4a91-a803-a352f7f60a4e.jpg", "7a7d33ba-180d-4b27-ac0f-0484e7e81903.jpg", "45d2ad3a-9358-4c3d-9ff6-b91d5a257bd3.jpg", "2d203145-9e71-4058-89f5-c6bbb4c13c49.jpg"] },
    { name: "Cream Print", photos: ["13e56bc7-cc29-4e00-8870-e5940ef907f1.jpg", "63a0575e-7dc0-406a-9c53-5083c77167dd.jpg", "42383dea-a3a1-4d5a-b5a3-7a036a09a04e.jpg"] },
  ],
  "fa0002-gents-t-shirt": [
    { name: "Brown", photos: ["ef415f1c-801c-45de-8f02-2e073fcf670a.jpg", "caa31290-02c0-4508-b051-7512abdc4330.jpg", "8d4e3205-05a3-432e-81bd-d9e66675ecc3.jpg", "bbc813fe-77b3-495c-a109-a0662e924fe8.jpg"] },
    { name: "Sage Green", photos: ["2bd7a18b-bee7-46db-a76b-8f121e292df9.jpg", "86184b8f-d5dd-47c0-9f25-ebca9e08319a.jpg", "256601e7-72ef-41f8-8856-a0959c6e0017.jpg", "24d7e401-8b65-401a-8ad4-16e5837af13f.jpg"] },
  ],
  "fa0003-gents-t-shirt": [
    { name: "Cream", photos: ["33af750b-2022-47e0-bcc9-95a2476f1c66.jpg", "dcf60dff-b9d7-40a4-9aae-c0230226a73e.jpg", "2c54ba32-4013-4abf-98f0-b1f753989108.jpg", "0a2e42d1-deba-4577-9352-2544ee5d0471.jpg", "d659041d-1694-44ef-a3b0-4be9d6d2c439.jpg", "8b578c43-7d17-460b-8088-ab4d92c839e5.jpg"] },
    { name: "Taupe", photos: ["2dc8f04e-6cd0-4f8a-a784-97551c360ce8.jpg", "be83d635-89d7-43f7-88a1-230ad3e20be5.jpg"] },
  ],
  "fine-comfort-3-4-th": [
    { name: "Beige", photos: ["05-1600.jpg", "01.jpg"] },
    { name: "Grey", photos: ["02-1600.jpg", "07.jpg"] },
    { name: "Black", photos: ["03.jpg"] },
    { name: "Navy Blue", photos: ["04-1600.jpg", "08-1600.jpg"] },
    { name: "Light Grey", photos: ["06-1600.jpg"] },
  ],
  "fine-comfort-tracks": [
    { name: "Beige", photos: ["01.jpg", "07-1600.jpg"] },
    { name: "Black", photos: ["02.jpg", "06.jpg"] },
    { name: "Grey", photos: ["03-1600.jpg"] },
    { name: "Light Grey", photos: ["04-1600.jpg", "08-1600.jpg"] },
    { name: "Navy Blue", photos: ["05-1600.jpg"] },
  ],
  "fiv-sleeve-iris-t-shirt": [
    { name: "Pink", photos: ["49947d3c-ea60-417d-8d5b-fb0de38ec296.jpg", "8b341582-36d0-4e73-936f-8415217c31ab.jpg", "f27734c4-19f5-4956-9f0c-c11b269921f8.jpg", "d8dbc07c-cd52-432e-9534-f884f2298ffa.jpg"] },
    { name: "Brown", photos: ["6d43cf28-be0e-4ad8-b938-75383ffa0793.jpg", "0cf53704-ad51-4f91-b405-3e3489fcb1e3.jpg", "781abeeb-3968-41a3-8528-11e0a9850c60.jpg", "57b8b155-3723-447e-8d94-e5cadeb2ef51.jpg"] },
  ],
  "fusion-t-shirt-with-without-print": [
    { name: "Sage Green", photos: ["01.jpg", "07-1600.jpg"] },
    { name: "Teal Blue", photos: ["02.jpg", "08.jpg"] },
    { name: "Light Aqua", photos: ["03.jpg"] },
    { name: "Sky Blue", photos: ["04.jpg"] },
    { name: "Dark Green", photos: ["05.jpg"] },
    { name: "Mustard", photos: ["06.jpg"] },
  ],
  "g-o-a-t-gents-jogger": [
    { name: "Maroon", photos: ["01.jpg", "07.jpg"] },
    { name: "Black", photos: ["08.jpg", "05.jpg", "02.jpg"] },
    { name: "Navy Blue", photos: ["03.jpg", "04.jpg"] },
  ],
  "glow-mens-t-shirt": [
    { name: "Taupe", photos: ["016f2e87-b5d3-492c-90c6-f840d3ec9cf9.jpg", "f0ea18ca-44f2-4ac2-8107-773bda7d8ca3.jpg", "423de6d2-4aa5-48e9-bd3c-6b079f1dd21c.jpg"] },
  ],
  "harley-mens-jogger": [
    { name: "Black", photos: ["01-1600.jpg"] },
    { name: "Navy Blue", photos: ["02-1600.jpg"] },
    { name: "Olive Green", photos: ["03-1600.jpg"] },
    { name: "Light Grey", photos: ["04-1600.jpg"] },
  ],
  "harmony-rider-jacket": [
    { name: "Navy Blue", photos: ["01.jpg", "05.jpg"] },
    { name: "Royal Blue", photos: ["02.jpg", "06.jpg"] },
    { name: "Olive Green", photos: ["03.jpg", "07.jpg"] },
    { name: "Black", photos: ["04.jpg", "08.jpg"] },
  ],
  "heaven-gents-t-shirt": [
    { name: "Black", photos: ["06.jpg", "01.jpg"] },
    { name: "White", photos: ["07.jpg", "02.jpg"] },
    { name: "Pink", photos: ["03.jpg", "08.jpg"] },
    { name: "Grey", photos: ["04.jpg"] },
    { name: "Navy Blue", photos: ["05.jpg"] },
  ],
  "hyper-sleeveless-t-shirt-mens": [
    { name: "Sky Blue", photos: ["01-1600.jpg"] },
    { name: "Plum", photos: ["02-1600.jpg"] },
    { name: "Black", photos: ["03-1600.jpg"] },
    { name: "Light Grey", photos: ["04-1600.jpg"] },
  ],
  "hyper-tee-shirt": [
    { name: "Grey", photos: ["01.jpg"] },
    { name: "Sky Blue", photos: ["03.jpg", "04.jpg", "05.jpg", "02.jpg"] },
    { name: "Mustard", photos: ["07.jpg", "06.jpg", "08.jpg"] },
  ],
  "iron-cut-with-print": [
    { name: "Peach", photos: ["01-1600.jpg", "02-1600.jpg", "03-1600.jpg", "04-1600.jpg", "05-1600.jpg", "06-1600.jpg", "07-1600.jpg", "08-1600.jpg"] },
  ],
  "iron-cut-without-print": [
    { name: "Peach", photos: ["01-1600.jpg", "02-1600.jpg", "03-1600.jpg", "04-1600.jpg", "05-1600.jpg", "06-1600.jpg", "07-1600.jpg", "08-1600.jpg"] },
  ],
  "jersy-king-shorts": [
    { name: "Light Grey", photos: ["08-1600.jpg", "01-1600.jpg"] },
    { name: "Royal Blue", photos: ["02-1600.jpg"] },
    { name: "Black and Red", photos: ["03-1600.jpg", "06.jpg"] },
    { name: "Purple", photos: ["04-1600.jpg", "07.jpg"] },
    { name: "Black and Blue", photos: ["05.jpg"] },
  ],
  "lesparo-gents-boxer": [
    { name: "Red Print", photos: ["dsc00539-1600.jpg", "dsc00540-1600.jpg", "dsc00542.jpg", "dsc00543.jpg", "dsc00544-1600.jpg", "dsc00548-1600.jpg", "dsc00546-1600.jpg"] },
    { name: "Navy Blue", photos: ["dsc00531-1600.jpg", "dsc00532-1600.jpg", "dsc00533-1600.jpg", "dsc00535-1600.jpg", "dsc00536.jpg", "dsc00537-1600.jpg"] },
    { name: "Brown", photos: ["dsc00528-1600.jpg", "dsc00530.jpg", "dsc00524.jpg", "dsc00525-1600.jpg"] },
    { name: "Light Grey Print", photos: ["dsc00516-1600.jpg", "dsc00517-1600.jpg", "dsc00518-1600.jpg", "dsc00519.jpg", "dsc00520.jpg", "dsc00521-1600.jpg", "dsc00522-1600.jpg", "dsc00523-1600.jpg"] },
  ],
  "loom-don-3-4th-with-without-rib": [
    { name: "Charcoal Brown", photos: ["01.jpg"] },
    { name: "Olive Green", photos: ["02-1600.jpg", "05-1600.jpg"] },
    { name: "Blue Melange", photos: ["08.jpg", "03-1600.jpg"] },
    { name: "Navy Blue", photos: ["04-1600.jpg", "06.jpg"] },
    { name: "Charcoal Grey", photos: ["07.jpg"] },
  ],
  "loom-don-shorts-arrow": [
    { name: "Light Grey", photos: ["01-1600.jpg", "07.jpg"] },
    { name: "Black", photos: ["02-1600.jpg"] },
    { name: "Navy Blue", photos: ["08.jpg", "03-1600.jpg", "04-1600.jpg"] },
    { name: "Charcoal Grey", photos: ["05-1600.jpg"] },
    { name: "Maroon", photos: ["06.jpg"] },
  ],
  "loom-don-track-with-without-rib": [
    { name: "Grey and Red", photos: ["02-1600.jpg", "01-1600.jpg"] },
    { name: "Charcoal Brown", photos: ["03-1600.jpg"] },
    { name: "Navy Blue", photos: ["04-1600.jpg"] },
    { name: "Light Grey", photos: ["05.jpg"] },
    { name: "Blue Melange", photos: ["06-1600.jpg"] },
    { name: "Black", photos: ["07.jpg"] },
    { name: "Charcoal Grey", photos: ["08.jpg"] },
  ],
  "luxus-gents-shorts": [
    { name: "Navy Blue", photos: ["02.jpg", "03.jpg", "01.jpg", "04.jpg", "05.jpg", "06.jpg"] },
    { name: "Maroon", photos: ["07.jpg", "08.jpg"] },
  ],
  "luxus-gents-track": [
    { name: "Black", photos: ["96d6b5cd-2f8d-4439-af80-e51ded982666.jpg", "e76afa92-fe0b-4a24-b71e-3d75158f4345.jpg", "c2055aaf-98c1-4e4e-aaed-e25ba6a75585.jpg"] },
    { name: "Navy Blue", photos: ["c13138d7-6024-4d96-9931-050180692188.jpg"] },
    { name: "Light Grey", photos: ["5459bada-78c4-4172-94fe-8b0d9baa828e.jpg"] },
    { name: "Charcoal Grey", photos: ["786ad9fc-b330-427c-b20f-d14f779a3cc3.jpg"] },
    { name: "Grey", photos: ["03808e7f-7efe-4877-800d-01bdbfe871ac.jpg"] },
    { name: "Olive Green", photos: ["73a3c5e4-0605-4ec1-a004-9aa578905632.jpg"] },
  ],
  "maison-t-shirt": [
    { name: "Steel Blue", photos: ["d94e910f-2d1d-470d-a841-79cac8b8c09a.jpg", "21ee3085-bbc5-49f7-ae72-9a46376e0dfe.jpg", "2cb433f8-4787-4636-b9b7-b62985928e9c.jpg", "09b6f3e6-d474-4f8e-8276-0f17263ee808.jpg", "0be1aebd-ac41-4e4b-b4d0-a798698635c4.jpg"] },
    { name: "Grey", photos: ["7222e02c-2ea2-407d-b8b2-16afdecc6e87.jpg"] },
    { name: "Brown", photos: ["99ab13ad-4ff2-43c5-a9ef-302cffe7c870.jpg", "bfb1cba6-9bcd-45e2-8027-38019576c0b5.jpg"] },
  ],
  "military-mens-cargo-track": [
    { name: "Grey Camo", photos: ["e6f88526-17e0-45d8-899c-4ec052f767ad.jpg", "76454c48-69ce-4427-a144-8840133a78a0.jpg", "ae007bfd-f051-45ed-9115-dec097f82580.jpg", "38ea503c-4edb-4a32-8c7d-63c2156738c9.jpg"] },
    { name: "Brown Camo", photos: ["a03b9fb9-6964-463b-8ab7-f7f073213362.jpg", "28487715-735a-48ac-88d8-7b657351accb.jpg", "63b8c3f2-50ec-436d-9cde-b339cff03a2e.jpg", "c0307939-d214-4518-a3f8-2f916e9a736b.jpg"] },
  ],
  "miller-gents-t-shirt": [
    { name: "Beige", photos: ["06ef12d5-7329-4321-9cb4-e3a439a74bf7.jpg"] },
    { name: "Olive Brown", photos: ["6b448fd2-4136-47ae-890d-1e56c7862635.jpg"] },
    { name: "Sage Green", photos: ["4523af10-4059-4f46-b935-510ae3d49289.jpg"] },
    { name: "Peach", photos: ["b479612e-c785-4bfa-86f9-7cd877cae104.jpg"] },
    { name: "Sky Blue", photos: ["6417b632-7519-492e-b684-b0dd09764e37.jpg"] },
    { name: "Turquoise", photos: ["94c17b9f-2cc8-4fd3-a4a8-c314abaa0086.jpg"] },
    { name: "Grey", photos: ["18001eb7-4cb0-4b2b-b7b0-98ad2e534e1e.jpg"] },
    { name: "Navy Blue", photos: ["313e91c3-5ff2-4005-8953-e546e41b921d.jpg"] },
  ],
  "millionaire-gents-shorts": [
    { name: "Charcoal Grey", photos: ["01.jpg", "05.jpg"] },
    { name: "Teal Blue", photos: ["02.jpg", "08-1600.jpg"] },
    { name: "Light Grey", photos: ["03.jpg"] },
    { name: "Teal Green", photos: ["04-1600.jpg"] },
    { name: "Navy Blue", photos: ["07.jpg", "06.jpg"] },
  ],
  "millionaire-gents-track-jogger": [
    { name: "Teal Blue", photos: ["01.jpg"] },
    { name: "Light Grey", photos: ["07.jpg", "02.jpg"] },
    { name: "Teal Green", photos: ["03.jpg"] },
    { name: "Navy Blue", photos: ["04.jpg", "08.jpg"] },
    { name: "Black", photos: ["05.jpg"] },
    { name: "Charcoal Grey", photos: ["06.jpg"] },
  ],
  "milo-gents-shorts": [
    { name: "Beige", photos: ["7a03ae0c-8dae-4c77-9be8-d9e760590272.jpg", "42a4cb33-ef63-487e-b7c1-bc4eca8fefa1.jpg", "332fe0a4-fab5-4543-9bb4-0a8a3bc97434.jpg"] },
    { name: "Grey Blue", photos: ["b1559ca5-edec-40bc-9515-9992831ce5b1.jpg"] },
    { name: "Black", photos: ["fed891ee-3e73-4c87-9de2-75dce67c82e3.jpg"] },
    { name: "Navy Blue", photos: ["44bcb254-67a7-4a42-a154-8ff4c4a37126.jpg", "e105fd83-34eb-430f-99c0-f653139f96fd.jpg"] },
    { name: "Charcoal Grey", photos: ["173dbd21-a2a2-4ac2-843c-badf3b163b07.jpg"] },
  ],
  "neve-mens-track": [
    { name: "Brown", photos: ["18300cc9-8801-46fb-89b6-33f6f42f433f.jpg", "50de3580-340a-4f25-966b-0c3673b9b574.jpg", "011cb813-92a2-4b49-bb62-4d67e9aaefe6.jpg", "4043fee6-f910-4463-803b-5aafe28c1de0.jpg", "e29c4e8e-e540-466c-845b-ba97ea72d6b2.jpg", "a54f518b-77eb-4bbe-ad92-f51e14863db8.jpg", "3e9aaf09-c521-4ac2-be9e-e68e688e0d06.jpg", "4a277f66-0d66-407e-ae66-06857444644c.jpg"] },
  ],
  "prime-fit-gents-jogger-track": [
    { name: "Dark Green", photos: ["01.jpg", "02.jpg", "06.jpg", "07.jpg"] },
    { name: "Slate Blue", photos: ["03.jpg", "08.jpg"] },
    { name: "Navy Blue", photos: ["04.jpg", "05.jpg"] },
  ],
  "prime-fit-gents-shorts": [
    { name: "Black", photos: ["01-1600.jpg"] },
    { name: "Light Grey", photos: ["02.jpg", "03-1600.jpg", "04.jpg", "06.jpg", "08-1600.jpg"] },
    { name: "Dark Green", photos: ["07.jpg", "05-1600.jpg"] },
  ],
  "pulse-gents-jogger": [
    { name: "Dark Brown", photos: ["01-1600.jpg"] },
    { name: "Black", photos: ["02-1600.jpg"] },
    { name: "Steel Blue", photos: ["03-1600.jpg"] },
    { name: "Charcoal Grey", photos: ["04-1600.jpg"] },
    { name: "Navy Blue", photos: ["05-1600.jpg"] },
    { name: "Light Grey", photos: ["06-1600.jpg"] },
  ],
  "raw-mens-shorts": [
    { name: "Brown", photos: ["01-1600.jpg", "02-1600.jpg", "08-1600.jpg"] },
    { name: "Dark Brown", photos: ["03-1600.jpg", "06-1600.jpg"] },
    { name: "Sage Green", photos: ["04-1600.jpg", "07-1600.jpg"] },
    { name: "Black", photos: ["05-1600.jpg"] },
  ],
  "stylia-shorts": [
    { name: "Teal Blue", photos: ["df83b2f6-d4f4-43b7-9cb9-b2097cae0074.jpg", "05652ce9-68a1-46ae-bc4a-c5fefe6f0719.jpg", "a980fc99-78bc-4d80-830f-3fd7c91ed121.jpg", "d409a411-68e9-4d5d-8e3f-f93a9ef7d6d1.jpg"] },
    { name: "Khaki", photos: ["cbee531d-6836-499a-b4db-7c225aaaff29.jpg", "67e7db68-03e7-41ba-a50e-4e30cc36c26b.jpg", "f4820a99-129c-4432-bc39-f8980fae0ef3.jpg", "5703fa1a-5654-46f7-9c8b-0384d6e21060.jpg"] },
  ],
  "sun-beam-shorts": [
    { name: "Brown", photos: ["d9fe9dca-9ec3-44d1-aee8-66e54ea3210b.jpg", "bd1fb885-b322-4861-874d-9e1f375c2978.jpg", "3b56e73c-c582-4bec-adb1-9b852ac31ab4.jpg", "bcf5160d-96b9-41a3-8d83-9430ed6bec86.jpg"] },
    { name: "Beige", photos: ["928a67f1-10a1-44f0-ac89-20c8046ff339.jpg", "30ff2816-4839-417e-9a09-ead7d32c88dd.jpg", "c632208e-df6d-487d-a660-0fb7971d63a0.jpg", "9c7ff236-2e1d-4100-a41f-14dde63dc8a4.jpg"] },
  ],
  "thrive-mens-track": [
    { name: "Black", photos: ["3db286e5-af6e-4b6d-88ce-e0de255d9830.jpg", "f6649451-02b0-466a-a5e8-973dd3892322.jpg", "84e991ff-1491-48c5-aa3c-5726a968de61.jpg", "12700456-ee7e-465f-8607-63a197c059d9.jpg"] },
    { name: "Rust Brown", photos: ["f0682002-ee6a-481a-a435-4c854a31435e.jpg", "bf8b6c1f-9dfb-4e86-90f6-f7bc02db03ee.jpg", "1ece0be0-0565-4385-8e36-1e64a94c8c78.jpg", "0f59c7b7-6154-4e58-a547-59f295de8514.jpg"] },
  ],
  "titanium-with-print": [
    { name: "Grey", photos: ["01-1600.jpg", "02-1600.jpg", "03-1600.jpg", "04-1600.jpg", "05-1600.jpg", "06-1600.jpg", "07-1600.jpg", "08-1600.jpg"] },
  ],
  "titanium-without-print": [
    { name: "Blue Melange", photos: ["01.jpg", "08.jpg"] },
    { name: "Navy Blue", photos: ["02.jpg"] },
    { name: "Olive Green", photos: ["03.jpg"] },
    { name: "Light Green", photos: ["04.jpg"] },
    { name: "Red", photos: ["05.jpg"] },
    { name: "White", photos: ["06.jpg"] },
    { name: "Royal Blue", photos: ["07.jpg"] },
  ],
  "triangle-gents-track": [
    { name: "Black", photos: ["01.jpg", "03.jpg"] },
    { name: "Navy Blue", photos: ["05.jpg", "02.jpg"] },
    { name: "Maroon", photos: ["07.jpg", "04.jpg"] },
    { name: "Olive Green", photos: ["08.jpg", "06-1600.jpg"] },
  ],
  "triangle-shorts": [
    { name: "Black", photos: ["07.jpg", "01.jpg", "05.jpg", "06.jpg"] },
    { name: "Navy Blue", photos: ["02.jpg", "04.jpg", "08.jpg"] },
    { name: "Grey", photos: ["03.jpg"] },
  ],
  "trooper-gents-shorts": [
    { name: "Black", photos: ["01-1600.jpg", "03-1600.jpg", "04-1600.jpg", "07-1600.jpg"] },
    { name: "Olive Green", photos: ["02-1600.jpg", "08-1600.jpg"] },
    { name: "Grey", photos: ["05-1600.jpg"] },
    { name: "Navy Blue", photos: ["06-1600.jpg"] },
  ],
  "trooper-gents-track-jogger": [
    { name: "Dark Olive", photos: ["01-1600.jpg", "06-1600.jpg"] },
    { name: "Light Grey", photos: ["02-1600.jpg", "07-1600.jpg"] },
    { name: "Blue", photos: ["03-1600.jpg", "08-1600.jpg"] },
    { name: "Black", photos: ["04-1600.jpg", "05-1600.jpg"] },
  ],
  "urban-aura-gents-t-shirt": [
    { name: "Brown", photos: ["d6454f9b-91a0-4a0c-abc9-f958ba7d0b25.jpg", "2bbda000-b130-4644-91ba-fb72f33d8638.jpg", "040270aa-3115-4953-ad35-32612884397e.jpg", "6f3894bd-9b0b-47d2-9a67-b122063cb0a1.jpg"] },
    { name: "Grey", photos: ["d41ac5c4-dced-4baa-ac19-0385ea425c27.jpg", "050d395f-3179-47ed-bdac-dce4928febc0.jpg", "e5447875-2bea-4c40-a39f-b53bdf8d9e67.jpg", "1e9add05-fb5f-491d-b023-dd3f922b2b81.jpg"] },
  ],
  "vibrant-gents-t-shirt": [
    { name: "Slate Blue", photos: ["f6a2b8ea-e9a9-456a-bab6-b1434d7d492f.jpg", "3460f67d-ffb7-4244-941e-7609f1c41ba5.jpg", "4fe82a8e-4529-4c94-976b-04481d909ea9.jpg"] },
    { name: "Navy Blue", photos: ["dc6cf5d9-ea72-4bb7-9933-34a15902e084.jpg"] },
    { name: "Olive Green", photos: ["b1d5ab40-0fd7-47b4-86ca-6f0005f96f44.jpg"] },
    { name: "Black", photos: ["ee65b325-1507-4569-bfb2-b0a5158e9429.jpg"] },
    { name: "Rust Brown", photos: ["954a05d2-bc33-484a-8ffe-e08181d36a6f.jpg", "7f0bcd30-f27b-472a-b190-f7b6ff9e19b5.jpg"] },
  ],
  "viva-cargo-track": [
    { name: "Dark Brown", photos: ["d7624355-33ad-4612-ae30-ff219e359ca4.jpg", "50e4c19c-1bbb-43e1-b813-a733d8b01948.jpg", "3fcd6340-a261-4d5d-b86d-1b499bc1f2f8.jpg", "5a3bbe74-5b04-47d3-9134-08048d468081.jpg"] },
    { name: "Beige", photos: ["d639981b-a3a9-4127-b0d0-8d837b0160ab.jpg", "f0c4757d-0c05-4c6c-9503-096c6e5ad962.jpg"] },
    { name: "Coffee Brown", photos: ["17aabd91-fb2c-4351-8c01-ebbd626385f6.jpg", "356ed61d-070c-401e-9fb5-0ad523715695.jpg"] },
  ],
};

/** The name an order item is saved under, with the chosen colour, and the way back to its two parts. */
export const itemName = (name: string, colour?: string | null) => (colour ? `${name} (Colour: ${colour})` : name);
export function splitItemName(saved: string): { name: string; colour?: string } {
  const m = saved.match(/^(.*) \(Colour: (.+)\)$/);
  return m ? { name: m[1], colour: m[2] } : { name: saved };
}

/**
 * Puts each colour's photos in the product's own photo order (the one the admin arranges), and the colour that owns
 * the first photo first, so a product opens on its leading picture.
 */
export function arrangeColours(colours: ProductColour[], urls: string[]): ProductColour[] {
  const keys = urls.map(photoKey);
  const at = (c: ProductColour) => (c.photos.length ? keys.indexOf(c.photos[0]) : keys.length);
  return colours.map((c) => ({ ...c, photos: keys.filter((k) => c.photos.includes(k)) })).sort((a, b) => at(a) - at(b));
}
