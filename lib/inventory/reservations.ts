/**
 * Stock holds. `product_stock.quantity` is what is really on the shelf. An unpaid order only HOLDS units; they leave the
 * shelf when its payment is captured. Available = on the shelf minus the holds that count.
 *
 * A hold counts while it is unexpired, or while it is "locked": a payment window was opened, so money may be on its way
 * and only Razorpay can say otherwise. An unlocked hold stops counting by itself when it expires: no job is involved.
 */
import "server-only";
import type { Prisma } from "@prisma/client";
import { countingHolds, OutOfStockError, sizeKey } from "@/lib/inventory/stock";

export { countingHolds };

type Tx = Prisma.TransactionClient;

/** How long an order's units are held for payment. */
export const HOLD_MS = 30 * 60 * 1000;
export const paymentDeadline = (from = new Date()) => new Date(from.getTime() + HOLD_MS);

export type Line = { product_id: string; product_name: string; size: string | null; quantity: number };
type Wanted = { product_id: string; product_name: string; size: string; quantity: number };

export const holdKey = (productId: string, size: string) => `${productId}|${size}`;

/** The units an order needs from tracked stock, one entry per product and size, in a fixed order so locks never deadlock. */
async function wantedUnits(tx: Tx, lines: Line[]): Promise<Wanted[]> {
  const tracked = await tx.product.findMany({ where: { id: { in: lines.map((l) => l.product_id) }, track_inventory: true }, select: { id: true } });
  const ids = new Set(tracked.map((p) => p.id));
  const wanted = new Map<string, Wanted>();
  for (const l of lines) {
    if (!ids.has(l.product_id)) continue;
    const key = holdKey(l.product_id, sizeKey(l.size));
    const w = wanted.get(key);
    if (w) w.quantity += l.quantity;
    else wanted.set(key, { product_id: l.product_id, product_name: l.product_name, size: sizeKey(l.size), quantity: l.quantity });
  }
  return [...wanted.values()].sort((a, b) => holdKey(a.product_id, a.size).localeCompare(holdKey(b.product_id, b.size)));
}

export async function orderLines(tx: Tx, orderId: string): Promise<Line[]> {
  const items = await tx.retailOrderItem.findMany({ where: { order_id: orderId, product_id: { not: null } }, select: { product_id: true, product_name: true, size: true, quantity: true } });
  return items.map((i) => ({ ...i, product_id: i.product_id! }));
}

/** Locks the stock row, then returns what is on the shelf and what OTHER orders hold of it. */
async function lockStock(tx: Tx, w: Wanted, orderId: string) {
  await tx.$queryRaw`SELECT id FROM product_stock WHERE product_id = ${w.product_id} AND size = ${w.size} FOR UPDATE`;
  const row = await tx.productStock.findUnique({ where: { product_id_size: { product_id: w.product_id, size: w.size } }, select: { quantity: true } });
  const held = await tx.stockReservation.aggregate({ _sum: { quantity: true }, where: { ...countingHolds(), product_id: w.product_id, size: w.size, order_id: { not: orderId } } });
  return { onHand: row?.quantity ?? 0, held: held._sum.quantity ?? 0 };
}

/**
 * Holds an order's units, inside the caller's transaction. Existing live holds of this order are kept (and locked if asked).
 * Throws OutOfStockError when the units are not available, which rolls everything back.
 */
export async function holdStock(tx: Tx, orderId: string, lines: Line[], { expiresAt, lock = false }: { expiresAt: Date; lock?: boolean }) {
  const now = new Date();
  // An order whose units already left the shelf (placed before holds existed) needs no hold on top.
  const taken = await tx.stockMovement.findFirst({ where: { order_id: orderId, reason: "order" }, select: { id: true } });
  if (taken) return;
  const wanted = await wantedUnits(tx, lines);
  const mine = await tx.stockReservation.findMany({ where: { order_id: orderId, status: "active" } });
  const live = new Set(mine.filter((r) => r.locked_at || r.expires_at > now).map((r) => holdKey(r.product_id, r.size)));
  const missing = wanted.filter((w) => !live.has(holdKey(w.product_id, w.size)));
  for (const w of missing) {
    const { onHand, held } = await lockStock(tx, w, orderId);
    const available = onHand - held;
    if (available < w.quantity) throw new OutOfStockError(w.product_name, w.size, Math.max(0, available));
  }
  if (missing.length) {
    // An expired hold of this order stays as history and a new one takes its place.
    await tx.stockReservation.updateMany({ where: { order_id: orderId, status: "active", locked_at: null, expires_at: { lte: now } }, data: { status: "released", resolved_at: now, release_reason: "expired" } });
    await tx.stockReservation.createMany({ data: missing.map((w) => ({ order_id: orderId, product_id: w.product_id, size: w.size, quantity: w.quantity, expires_at: expiresAt })) });
  }
  if (lock) await tx.stockReservation.updateMany({ where: { order_id: orderId, status: "active", locked_at: null }, data: { locked_at: now } });
}

/** A payment may be on its way: the order's live holds now count until Razorpay says otherwise. */
export async function lockHolds(tx: Tx, orderId: string) {
  await tx.stockReservation.updateMany({ where: { order_id: orderId, status: "active", locked_at: null, expires_at: { gt: new Date() } }, data: { locked_at: new Date() } });
}

export async function releaseHolds(tx: Tx, orderId: string, reason: string): Promise<number> {
  const r = await tx.stockReservation.updateMany({ where: { order_id: orderId, status: "active" }, data: { status: "released", resolved_at: new Date(), release_reason: reason } });
  return r.count;
}

/**
 * Turns an order into a sale: units leave the shelf, once. "short" means they are not there to take (nothing is changed).
 * Call it with the order row locked.
 */
export async function sellStock(tx: Tx, orderId: string): Promise<"sold" | "already" | "short"> {
  if (await tx.stockMovement.findFirst({ where: { order_id: orderId, reason: "order" }, select: { id: true } })) return "already";
  const wanted = await wantedUnits(tx, await orderLines(tx, orderId));
  for (const w of wanted) {
    const { onHand, held } = await lockStock(tx, w, orderId);
    if (onHand - held < w.quantity) return "short";
  }
  for (const w of wanted) {
    const row = await tx.productStock.update({ where: { product_id_size: { product_id: w.product_id, size: w.size } }, data: { quantity: { decrement: w.quantity } }, select: { quantity: true } });
    await tx.stockMovement.create({ data: { product_id: w.product_id, size: w.size, delta: -w.quantity, quantity_after: row.quantity, reason: "order", order_id: orderId } });
    const sold = await tx.stockReservation.updateMany({ where: { order_id: orderId, product_id: w.product_id, size: w.size, status: "active" }, data: { status: "sold", resolved_at: new Date() } });
    if (!sold.count) await tx.stockReservation.create({ data: { order_id: orderId, product_id: w.product_id, size: w.size, quantity: w.quantity, status: "sold", expires_at: new Date(), resolved_at: new Date() } });
  }
  return "sold";
}
