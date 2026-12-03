/**
 * Uploads the pictures the home banner shows (desktop, depth cut-outs and square phone art) to the public media bucket,
 * under site/homepage-banners/. Re-running overwrites the same names.
 *
 *   npx tsx --conditions=react-server --env-file=.env.local scripts/upload-home-banners.ts
 */
import { readFile } from "node:fs/promises";
import { publicMediaUrl, saveFile } from "../lib/storage";

const SLIDES = ["gym-premium", "basketball-premium", "street-premium", "casual-premium", "hoodie-premium", "fitness-premium", "brand-thread-bird-big-logo"].map((n) => `lesparo-${n}.webp`);
const FILES = [
  ...SLIDES,
  ...SLIDES.map((f) => `phone/${f}`),
  // The brand slide has no cut-out.
  ...SLIDES.slice(0, -1).map((f) => `depth/${f}`),
];

async function main() {
  for (const f of FILES) {
    await saveFile("media", `site/homepage-banners/${f}`, await readFile(`public/images/homepage-banners/${f}`));
    const url = publicMediaUrl(`site/homepage-banners/${f}`);
    const res = await fetch(url!, { method: "HEAD" });
    console.log(res.status, url);
  }
  console.log(FILES.length + " file(s) uploaded.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
