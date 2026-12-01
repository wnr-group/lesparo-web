import "server-only";
import type { Prisma } from "@prisma/client";
import { z } from "zod";

type Tx = Prisma.TransactionClient;

/** Stock is kept per size; products without sizes use one row with an empty size. */
export const sizeKey = (size: string | null | undefined) => size ?? "";

export class OutOfStockError extends Error {
  constructor(public productName: string, public size: string, public available: number) {
    super(`${productName}${size ? ` (${size})` : ""} has only ${available} left.`);
  }
}

/**
 * Takes stock for the lines of a new order, inside the order's transaction. Only products with tracked inventory are touched.
 * The decrement is conditional (quantity >= wanted), so two simultaneous orders can never take the same last unit.
 * Throws OutOfStockError, which rolls the whole order back.
 */
export async function reserveStock(tx: Tx, orderId: string, lines: { product_id: string; product_name: string; size: string | null; quantity: number }[]) {
  const tracked = await tx.product.findMany({ where: { id: { in: lines.map((l) => l.product_id) }, track_inventory: true }, select: { id: true } });
  const trackedIds = new Set(tracked.map((p) => p.id));
  // Same product and size on two lines is taken together.
  const wanted = new Map<string, { product_id: string; product_name: string; size: string; quantity: number }>();
  for (const l of lines) {
    if (!trackedIds.has(l.product_id)) continue;
    const key = `${l.product_id}|${sizeKey(l.size)}`;
    const w = wanted.get(key);
    if (w) w.quantity += l.quantity;
    else wanted.set(key, { product_id: l.product_id, product_name: l.product_name, size: sizeKey(l.size), quantity: l.quantity });
  }
  for (const w of wanted.values()) {
    const res = await tx.productStock.updateMany({ where: { product_id: w.product_id, size: w.size, quantity: { gte: w.quantity } }, data: { quantity: { decrement: w.quantity } } });
    if (res.count !== 1) {
      const row = await tx.productStock.findUnique({ where: { product_id_size: { product_id: w.product_id, size: w.size } }, select: { quantity: true } });
      throw new OutOfStockError(w.product_name, w.size, row?.quantity ?? 0);
    }
    const after = await tx.productStock.findUniqueOrThrow({ where: { product_id_size: { product_id: w.product_id, size: w.size } }, select: { quantity: true } });
    await tx.stockMovement.create({ data: { product_id: w.product_id, size: w.size, delta: -w.quantity, quantity_after: after.quantity, reason: "order", order_id: orderId } });
  }
}

/** Puts an order's units back when it is cancelled. Safe to call twice: it does nothing if the order was already returned. */
export async function releaseStock(tx: Tx, orderId: string, actor: string | null) {
  // Lock the order row first: two cancellations at the same moment queue up here, so the "already returned?" check below
  // always sees the first one's result and the units go back once.
  await tx.$queryRaw`SELECT id FROM retail_orders WHERE id = ${orderId} FOR UPDATE`;
  const taken = await tx.stockMovement.findMany({ where: { order_id: orderId, reason: "order" } });
  if (!taken.length) return;
  if (await tx.stockMovement.findFirst({ where: { order_id: orderId, reason: "order_cancelled" }, select: { id: true } })) return;
  for (const m of taken) {
    const row = await tx.productStock.upsert({
      where: { product_id_size: { product_id: m.product_id, size: m.size } },
      create: { product_id: m.product_id, size: m.size, quantity: -m.delta },
      update: { quantity: { increment: -m.delta } },
      select: { quantity: true },
    });
    await tx.stockMovement.create({ data: { product_id: m.product_id, size: m.size, delta: -m.delta, quantity_after: row.quantity, reason: "order_cancelled", order_id: orderId, actor } });
  }
}

// ---------------------------------------------------------------------------
// Counts typed by an admin, on the Inventory page or the product form.
// ---------------------------------------------------------------------------

const qty = z.coerce.number().int("Whole numbers only.").min(0, "Cannot be negative.").max(1_000_000, "Too large.");

/** A save writes a few rows per size to a remote database: allow more than the default five seconds. */
export const TRANSACTION = { timeout: 20_000, maxWait: 10_000 };

/** Thrown inside the save transaction so everything it already wrote is rolled back. */
export class StockConflict extends Error {}

/** A required whole number: a blank field is an error, never silently zero. */
function whole(raw: FormDataEntryValue | null) {
  if (raw === null || String(raw).trim() === "") return { success: false as const, message: "Enter a number (0 or more)." };
  const r = qty.safeParse(String(raw).trim());
  return r.success ? { success: true as const, value: r.data } : { success: false as const, message: r.error.issues[0].message };
}

export type StockInput = { track: boolean; threshold: number; wanted: Map<string, { next: number; was: number }> };

/**
 * Reads the stock fields (track, threshold, qty:SIZE, was:SIZE). Sizes come from the product, never from the form, so a crafted
 * post cannot invent sizes. With `quantities` false only the settings are read and counts are left alone.
 */
export function readStockForm(fd: FormData, sizes: string[], quantities = true): { input: StockInput } | { error: string; fields?: Record<string, string> } {
  const threshold = whole(fd.get("threshold"));
  const fields: Record<string, string> = {};
  if (!threshold.success) fields.threshold = threshold.message;

  const wanted: StockInput["wanted"] = new Map();
  for (const k of quantities ? (sizes.length ? sizes : [""]) : []) {
    const next = whole(fd.get(`qty:${k}`));
    const was = whole(fd.get(`was:${k}`));
    if (!next.success) fields[`qty:${k}`] = next.message;
    else if (!was.success) return { error: "This page is out of date. Reload it and try again." };
    else wanted.set(k, { next: next.value, was: was.value });
  }
  if (!threshold.success || Object.keys(fields).length) return { error: "Please check the highlighted fields.", fields };
  return { input: { track: fd.get("track") === "on", threshold: threshold.value, wanted } };
}

/**
 * Saves a product's inventory settings and per-size counts, inside the caller's transaction.
 *  - Each size carries the quantity the admin saw. A size left unchanged is not touched, so saving with an old page can never
 *    overwrite sales made since. A size that was changed is applied only if the stock is still what the admin saw; otherwise
 *    StockConflict rolls the whole save back and they reload.
 *  - The product row is locked and the current counts are read inside the transaction, so two admins saving at once queue up
 *    and every movement records the true change (new minus what was really there).
 */
export async function applyStock(tx: Tx, productId: string, { track, threshold, wanted }: StockInput, { note, actor }: { note: string | null; actor: string }) {
  // Saves on the same product queue here.
  await tx.$queryRaw`SELECT id FROM products WHERE id = ${productId} FOR UPDATE`;
  await tx.product.update({ where: { id: productId }, data: { track_inventory: track, low_stock_threshold: threshold } });
  const rows = await tx.productStock.findMany({ where: { product_id: productId }, select: { size: true, quantity: true } });
  const current = new Map(rows.map((r) => [r.size, r.quantity]));
  for (const [size, { next, was }] of wanted) {
    if (next === was) continue; // not changed by this admin: leave whatever the stock is now
    const now = current.get(size);
    if ((now ?? 0) !== was) throw new StockConflict(`Stock for ${size || "this product"} changed from ${was} to ${now ?? 0} since you opened this page. Reload to see the latest numbers, then try again.`);
    await tx.productStock.upsert({ where: { product_id_size: { product_id: productId, size } }, create: { product_id: productId, size, quantity: next }, update: { quantity: next } });
    await tx.stockMovement.create({ data: { product_id: productId, size, delta: next - (now ?? 0), quantity_after: next, reason: now === undefined ? "initial" : "adjustment", note, actor } });
  }
}
