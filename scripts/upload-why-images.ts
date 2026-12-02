/**
 * Uploads the pictures used on the Why choose LESPARO page and its home page preview to the public media bucket, under site/why/.
 * They are then served from storage like the other site images (see whyImage in lib/why-lesparo.ts), not from the repository.
 * Re-running overwrites the same names.
 *
 *   npx tsx --conditions=react-server --env-file=.env.local scripts/upload-why-images.ts <folder with the .webp files>
 */
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { saveFile } from "../lib/storage";

async function main() {
  const dir = process.argv[2];
  if (!dir) throw new Error("Pass the folder that holds the .webp files.");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".webp"));
  for (const f of files) {
    await saveFile("media", `site/why/${f}`, await readFile(path.join(dir, f)));
    console.log("uploaded site/why/" + f);
  }
  console.log(files.length + " file(s) uploaded.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
