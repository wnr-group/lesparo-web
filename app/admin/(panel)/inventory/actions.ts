"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { offeredSizes } from "@/lib/catalogue/size-price";
import { AuthorizationError, requireAdmin } from "@/lib/auth/staff";
import { CATALOGUE_TAG, jsonStrings } from "@/lib/catalogue/queries";
import { prisma } from "@/lib/db";
import { applyStock, readStockForm, StockConflict, TRANSACTION } from "@/lib/inventory/stock";

export type ActionState = { ok?: boolean; error?: string; fields?: Record<string, string> };

/** Saves a product's inventory settings and per-size counts (see applyStock for how clashes with sales are avoided). */
export async function saveStock(productId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const session = await requireAdmin();
    const id = z.uuid().parse(productId);
    const product = await prisma.product.findUnique({ where: { id }, select: { sizes: true, price_large: true } });
    if (!product) return { error: "Product not found." };
    const read = readStockForm(fd, offeredSizes(jsonStrings(product.sizes), product.price_large));
    if ("error" in read) return read;

    const note = String(fd.get("note") ?? "").trim().slice(0, 200) || null;
    await prisma.$transaction((tx) => applyStock(tx, id, read.input, { note, actor: session.email ?? session.userId }), TRANSACTION);
    updateTag(CATALOGUE_TAG);
    refresh();
    return { ok: true };
  } catch (err) {
    if (err instanceof AuthorizationError) return { error: err.message };
    if (err instanceof StockConflict) {
      refresh();
      return { error: err.message };
    }
    console.error("[admin/inventory]", err);
    return { error: "Something went wrong. Please try again." };
  }
}
