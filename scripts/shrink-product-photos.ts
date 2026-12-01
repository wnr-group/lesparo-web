/**
 * Makes lighter copies of large product photos in storage and points the products at them. The originals are never deleted or
 * overwritten, and every change is recorded in backups/product-photo-links.json so it can be undone.
 *
 *   tsx --conditions=react-server --env-file=.env.local scripts/shrink-product-photos.ts             report only, changes nothing
 *   ... scripts/shrink-product-photos.ts --apply --product=<slug>                                    one product
 *   ... scripts/shrink-product-photos.ts --apply --all                                               every product
 *   ... scripts/shrink-product-photos.ts --undo --product=<slug> | --undo --all                      back to the originals
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { shrinkPhoto } from "../lib/services/shrink-image";
import { publicMediaUrl, saveFile } from "../lib/storage";
import { db } from "./db";

/** Photos above this size get a lighter copy. */
const LARGE = 500 * 1024;
const LOG = path.join(process.cwd(), "backups", "product-photo-links.json");

type Change = { imageId: string; product: string; oldPath: string; newPath: string; oldWidth: number | null; oldHeight: number | null; oldBytes: number; newBytes: number; at: string };

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const undo = args.includes("--undo");
const all = args.includes("--all");
const only = args.find((a) => a.startsWith("--product="))?.slice("--product=".length);

const readLog = (): Change[] => (existsSync(LOG) ? (JSON.parse(readFileSync(LOG, "utf8")) as Change[]) : []);
/** Written beside the record and swapped in, so an interrupted run never leaves half a file. */
const writeLog = (changes: Change[]) => {
  mkdirSync(path.dirname(LOG), { recursive: true });
  writeFileSync(`${LOG}.tmp`, JSON.stringify(changes, null, 2) + "\n");
  renameSync(`${LOG}.tmp`, LOG);
};

/** Only one run may change photos at a time: two writing the same record would damage it. */
function lock() {
  const file = `${LOG}.lock`;
  mkdirSync(path.dirname(LOG), { recursive: true });
  if (existsSync(file)) {
    const pid = Number(readFileSync(file, "utf8"));
    let running = true;
    try {
      process.kill(pid, 0); // signal 0 only asks whether the process exists
    } catch {
      running = false;
    }
    if (running) throw new Error(`Another run (process ${pid}) is still working. Wait for it, or end it first.`);
    rmSync(file);
  }
  writeFileSync(file, String(process.pid), { flag: "wx" });
  process.on("exit", () => rmSync(file, { force: true }));
}
const mb = (n: number) => `${(n / 1048576).toFixed(1)} MB`;
const kb = (n: number) => `${Math.round(n / 1024)} KB`;

async function inBatches<T, R>(items: T[], size: number, work: (item: T) => Promise<R>) {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(work))));
  return out;
}

async function sizeOf(storagePath: string) {
  const res = await fetch(publicMediaUrl(storagePath)!, { method: "HEAD" });
  return res.ok ? Number(res.headers.get("content-length") ?? 0) : null;
}

async function download(storagePath: string) {
  const res = await fetch(publicMediaUrl(storagePath)!);
  if (!res.ok) throw new Error(`Could not read ${storagePath}: ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

const extOf = (p: string) => {
  const e = p.split(".").pop()!.toLowerCase();
  return e === "jpeg" ? "jpg" : e;
};

async function restore() {
  if (!all && !only) throw new Error("Say which: --product=<slug> or --all");
  const log = readLog();
  const picked = log.filter((c) => all || c.product === only);
  const done = new Set<Change>();
  for (const c of picked) {
    // Only rows still pointing at the lighter copy are changed back, so a photo replaced since then is left alone.
    await db.productImage.updateMany({ where: { id: c.imageId, storage_path: c.newPath }, data: { storage_path: c.oldPath, width: c.oldWidth, height: c.oldHeight } });
    done.add(c);
  }
  writeLog(log.filter((c) => !done.has(c)));
  console.log(`Restored ${done.size} photo link(s) to the originals.`);
}

async function main() {
  if (apply || undo) lock();
  if (undo) return restore();
  if (apply && !all && !only) throw new Error("Say which: --product=<slug> or --all");

  const rows = await db.productImage.findMany({
    where: only ? { product: { slug: only } } : {},
    include: { product: { select: { slug: true } } },
    orderBy: [{ product_id: "asc" }, { display_order: "asc" }],
  });
  // Only photos kept in storage; local development paths and outside links are left as they are.
  const stored = rows.filter((r) => !r.storage_path.startsWith("/") && !/^https?:/.test(r.storage_path));
  const paths = [...new Set(stored.map((r) => r.storage_path))];
  const sizes = new Map((await inBatches(paths, 12, async (p) => [p, await sizeOf(p)] as const)).filter((e): e is readonly [string, number] => e[1] !== null));
  const large = stored.filter((r) => (sizes.get(r.storage_path) ?? 0) > LARGE);
  const largePaths = [...new Set(large.map((r) => r.storage_path))];
  const total = (list: string[]) => list.reduce((sum, p) => sum + (sizes.get(p) ?? 0), 0);

  if (!apply) {
    console.log(`Photos in storage: ${paths.length} (${mb(total(paths))}) across ${new Set(stored.map((r) => r.product_id)).size} products. Unreadable: ${paths.length - sizes.size}.`);
    console.log(`Over ${kb(LARGE)}: ${largePaths.length} photos (${mb(total(largePaths))}) in ${new Set(large.map((r) => r.product_id)).size} products.`);
    const bySize = [...largePaths].sort((a, b) => sizes.get(b)! - sizes.get(a)!);
    // A spread of sizes, shrunk in memory only, to estimate the saving.
    const sample = Array.from({ length: Math.min(8, bySize.length) }, (_, i) => bySize[Math.floor((i * bySize.length) / Math.min(8, bySize.length))]);
    let before = 0;
    let after = 0;
    for (const p of sample) {
      const bytes = await download(p);
      const small = await shrinkPhoto(bytes, extOf(p));
      before += bytes.byteLength;
      after += small.bytes.byteLength;
      console.log(`  sample: ${kb(bytes.byteLength)} -> ${kb(small.bytes.byteLength)} (${small.width}x${small.height})`);
    }
    if (before) console.log(`Estimated size of the large photos after: ${mb((total(largePaths) * after) / before)} (from ${mb(total(largePaths))}).`);
    const worst = new Map<string, number>();
    for (const r of large) worst.set(r.product.slug, (worst.get(r.product.slug) ?? 0) + sizes.get(r.storage_path)!);
    console.log("Heaviest products:", [...worst].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([slug, n]) => `${slug} (${mb(n)})`).join(", "));
    return;
  }

  // One job per file: rows that share a file get the same copy. Several files are worked on at once.
  const jobs = new Map<string, typeof large>();
  for (const r of large) {
    if (/-1600\.\w+$/.test(r.storage_path)) continue; // already a lighter copy
    jobs.set(r.storage_path, [...(jobs.get(r.storage_path) ?? []), r]);
  }
  let changed = 0;
  const failed: string[] = [];
  await inBatches([...jobs], 6, async ([oldPath, users]) => {
    try {
      const original = await download(oldPath);
      const small = await shrinkPhoto(original, extOf(oldPath));
      if (small.bytes.byteLength >= original.byteLength * 0.8) return; // not worth a second file
      const newPath = oldPath.replace(/\.\w+$/, `-1600.${small.ext}`);
      if (newPath === oldPath) throw new Error("the copy would replace the original");
      await saveFile("media", newPath, small.bytes);
      if ((await sizeOf(newPath)) !== small.bytes.byteLength) throw new Error("the copy did not arrive complete");
      for (const r of users) {
        // Recorded before the product is changed, so there is always a way back.
        writeLog([...readLog(), { imageId: r.id, product: r.product.slug, oldPath, newPath, oldWidth: r.width, oldHeight: r.height, oldBytes: sizes.get(oldPath)!, newBytes: small.bytes.byteLength, at: new Date().toISOString() }]);
        await db.productImage.update({ where: { id: r.id }, data: { storage_path: newPath, width: small.width, height: small.height } });
        changed++;
        console.log(`${r.product.slug}: ${kb(sizes.get(oldPath)!)} -> ${kb(small.bytes.byteLength)}`);
      }
    } catch (e) {
      // One photo failing leaves it on its original; the rest carry on, and a second run picks it up.
      failed.push(`${oldPath}: ${e instanceof Error ? e.message : e}`);
    }
  });
  if (failed.length) {
    console.log([`Not changed (${failed.length}):`, ...failed].join("\n  "));
    process.exitCode = 1;
  }
  console.log(`Done. ${changed} photo(s) now use a lighter copy.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
