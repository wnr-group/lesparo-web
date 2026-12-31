"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { offeredSizes } from "@/lib/catalogue/size-price";
import { AuthorizationError, requireAdmin } from "@/lib/auth/staff";
import { CATALOGUE_TAG } from "@/lib/catalogue/queries";
import { MAX_WEIGHT, readWeights, SHOP_WEIGHT_KEY } from "@/lib/catalogue/shop-weight";
import { prisma } from "@/lib/db";
import { applyStock, readStockForm, StockConflict, TRANSACTION } from "@/lib/inventory/stock";
import { fieldErrors } from "@/lib/services/enquiry-form";
import { sniffFileType } from "@/lib/services/file-sniff";
import { shrinkPhoto } from "@/lib/services/shrink-image";
import { removeFile, saveFile } from "@/lib/storage";
import { UPLOAD_LIMIT_BYTES } from "@/lib/upload-limit";
import { productSchema } from "@/lib/validation/catalogue";

export type ActionState = { ok?: boolean; error?: string; fields?: Record<string, string> };

function failure(err: unknown): ActionState {
  if (err instanceof AuthorizationError) return { error: err.message };
  if (err instanceof StockConflict) {
    refresh(); // show the latest numbers
    return { error: err.message };
  }
  if ((err as { code?: string }).code === "P2002") return { error: "That slug or SKU is already used by another product.", fields: { slug: "Already in use." } };
  console.error("[admin/products]", err);
  return { error: "Something went wrong. Please try again." };
}

function done() {
  updateTag(CATALOGUE_TAG);
  refresh();
}


type PreparedImage = { bytes: Uint8Array; ext: string };

const imageFiles = (fd: FormData) => fd.getAll("images").filter((f): f is File => f instanceof File && f.size > 0);

/** Checks every file (count, size, real file type) before anything is written, so a bad file never leaves a half-saved product. */
async function prepareImages(files: File[]): Promise<{ error: string } | { images: PreparedImage[] }> {
  if (files.length > 12) return { error: "Upload up to 12 images at a time." };
  const images: PreparedImage[] = [];
  for (const file of files) {
    if (file.size > UPLOAD_LIMIT_BYTES) return { error: `${file.name} is larger than 4 MB.` };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffFileType(bytes);
    if (!type || type.mime === "application/pdf") return { error: `${file.name} is not a JPG, PNG or WebP image.` };
    images.push({ bytes, ext: type.ext });
  }
  return { images };
}

async function attachImages(productId: string, slug: string, name: string, images: PreparedImage[], firstOrder: number, hasPrimary: boolean) {
  let order = firstOrder;
  for (const img of images) {
    // Camera originals run to several MB; the shop stores a lighter copy so photos open quickly.
    const photo = await shrinkPhoto(img.bytes, img.ext);
    const path = `products/${slug}/${randomUUID()}.${photo.ext}`;
    await saveFile("media", path, photo.bytes);
    await prisma.productImage.create({ data: { product_id: productId, storage_path: path, width: photo.width, height: photo.height, alt_text: name, display_order: order++, is_primary: !hasPrimary } });
    hasPrimary = true;
  }
}

export async function saveProduct(id: string | null, _prev: ActionState, fd: FormData): Promise<ActionState> {
  let newId: string | null = null;
  try {
    const session = await requireAdmin();
    let specs: unknown = [];
    try {
      specs = JSON.parse(String(fd.get("specs") ?? "[]"));
    } catch {
      return { error: "Specifications could not be read.", fields: { specs: "Invalid specifications." } };
    }
    const parsed = productSchema.safeParse({ ...Object.fromEntries(fd.entries()), specs });
    if (!parsed.success) return { error: "Please check the highlighted fields.", fields: fieldErrors(parsed.error) };
    const p = parsed.data;
    // Counts are only saved while stock is tracked; switching tracking off leaves them as they are.
    const stock = readStockForm(fd, offeredSizes([...new Set(p.sizes)], p.priceLarge), fd.get("track") === "on");
    if ("error" in stock) return stock;
    const saved = { note: "Updated from the product form", actor: session.email ?? session.userId };
    // New products can come with their photos; they are checked first so a bad file cannot leave a half-saved product behind.
    let prepared: PreparedImage[] = [];
    if (!id) {
      const result = await prepareImages(imageFiles(fd));
      if ("error" in result) return { error: result.error };
      // The photo picked as main goes first, which also marks it Primary.
      const main = Number(fd.get("mainImage")) || 0;
      prepared = [...result.images.slice(main, main + 1), ...result.images.filter((_, i) => i !== main)];
    }
    const row = {
      name: p.name,
      slug: p.slug,
      sku: p.sku,
      category_id: p.categoryId,
      description: p.description,
      fabric: p.fabric,
      sizes: p.sizes,
      packing: p.packing,
      specs: p.specs,
      quote_enabled: p.quoteEnabled,
      retail_enabled: p.retailEnabled,
      price: p.price,
      // The field is only on the form while retail is on; a hidden one must not clear the saved price.
      ...(fd.has("priceLarge") && { price_large: p.priceLarge }),
      is_published: p.isPublished,
      seo_title: p.seoTitle,
      seo_description: p.seoDescription,
    };
    // The product and its stock are saved together: if the stock cannot be applied, nothing changes.
    const pid = await prisma.$transaction(async (tx) => {
      const target = id ? (await tx.product.update({ where: { id: z.uuid().parse(id) }, data: row, select: { id: true } })).id : (await tx.product.create({ data: row, select: { id: true } })).id;
      await applyStock(tx, target, stock.input, saved);
      return target;
    }, TRANSACTION);
    if (!id) {
      newId = pid;
      await attachImages(newId, p.slug, p.name, prepared, 0, false);
    }
    done();
  } catch (err) {
    return failure(err);
  }
  if (newId) redirect(`/admin/products/${newId}?created=1`);
  return { ok: true };
}

/** Sets how far forward products sit on the shop pages; 0 is the normal place. */
export async function setShopWeight(ids: string[], weight: number): Promise<ActionState> {
  try {
    const session = await requireAdmin();
    const pids = z.array(z.uuid()).min(1).max(2000).parse(ids);
    const value = z.number().min(0).max(MAX_WEIGHT).parse(weight);
    const weights = readWeights((await prisma.siteContent.findUnique({ where: { key: SHOP_WEIGHT_KEY } }))?.data);
    for (const pid of pids) {
      if (value) weights[pid] = value;
      else delete weights[pid];
    }
    await prisma.siteContent.upsert({
      where: { key: SHOP_WEIGHT_KEY },
      create: { key: SHOP_WEIGHT_KEY, data: { weights }, updated_by: session.userId },
      update: { data: { weights }, updated_by: session.userId },
    });
    done();
    return { ok: true };
  } catch (err) {
    return failure(err);
  }
}

export async function setArchived(id: string, archived: boolean): Promise<ActionState> {
  try {
    await requireAdmin();
    await prisma.product.update({
      where: { id: z.uuid().parse(id) },
      data: { archived_at: archived ? new Date() : null, ...(archived && { is_published: false }) },
    });
    done();
    return { ok: true };
  } catch (err) {
    return failure(err);
  }
}

/**
 * Permanently deletes a product and its photos. A product that is on an order or an enquiry cannot be deleted (it would break that
 * history); it has to be archived instead. `thenGoToList` is for the edit page, where the product no longer exists afterwards.
 */
export async function deleteProduct(id: string, thenGoToList: boolean): Promise<ActionState> {
  try {
    await requireAdmin();
    const pid = z.uuid().parse(id);
    const product = await prisma.product.findUnique({
      where: { id: pid },
      select: { images: { select: { storage_path: true } }, _count: { select: { enquiry_items: true, order_items: true } } },
    });
    if (!product) return { error: "Product not found." };
    if (product._count.enquiry_items || product._count.order_items) {
      return { error: "This product is on an order or an enquiry, so it cannot be deleted. Archive it instead." };
    }
    await prisma.product.delete({ where: { id: pid } });
    // Photos are removed best-effort: the product is already gone, and a missing file must not block that.
    await Promise.allSettled(product.images.filter((i) => !i.storage_path.startsWith("/")).map((i) => removeFile("media", i.storage_path)));
    done();
  } catch (err) {
    return failure(err);
  }
  if (thenGoToList) redirect("/admin/products");
  return { ok: true };
}

export async function uploadImages(productId: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    await requireAdmin();
    const pid = z.uuid().parse(productId);
    const files = imageFiles(fd);
    if (!files.length) return { error: "Choose at least one image." };
    const prepared = await prepareImages(files);
    if ("error" in prepared) return { error: prepared.error };

    const product = await prisma.product.findUnique({ where: { id: pid }, select: { slug: true, name: true, images: { select: { display_order: true, is_primary: true } } } });
    if (!product) return { error: "Product not found." };
    await attachImages(pid, product.slug, product.name, prepared.images, Math.max(-1, ...product.images.map((i) => i.display_order)) + 1, product.images.some((i) => i.is_primary));
    done();
    return { ok: true };
  } catch (err) {
    return failure(err);
  }
}

export async function updateImage(imageId: string, change: { alt?: string; move?: -1 | 1; primary?: true; remove?: true }): Promise<ActionState> {
  try {
    await requireAdmin();
    const img = await prisma.productImage.findUnique({ where: { id: z.uuid().parse(imageId) } });
    if (!img) return { error: "Image not found." };

    if (change.remove) {
      await prisma.productImage.delete({ where: { id: img.id } });
      await removeFile("media", img.storage_path);
      if (img.is_primary) {
        const next = await prisma.productImage.findFirst({ where: { product_id: img.product_id }, orderBy: { display_order: "asc" }, select: { id: true } });
        if (next) await prisma.productImage.update({ where: { id: next.id }, data: { is_primary: true } });
      }
    } else if (change.primary) {
      await prisma.$transaction([
        prisma.productImage.updateMany({ where: { product_id: img.product_id, is_primary: true }, data: { is_primary: false } }),
        prisma.productImage.update({ where: { id: img.id }, data: { is_primary: true } }),
      ]);
    } else if (change.move) {
      const list = await prisma.productImage.findMany({ where: { product_id: img.product_id }, orderBy: { display_order: "asc" }, select: { id: true } });
      const idx = list.findIndex((s) => s.id === img.id);
      if (list[idx + change.move]) {
        // Re-number densely so swaps are always well-defined.
        const reordered = [...list];
        [reordered[idx], reordered[idx + change.move]] = [reordered[idx + change.move], reordered[idx]];
        await prisma.$transaction(reordered.map((s, i) => prisma.productImage.update({ where: { id: s.id }, data: { display_order: i } })));
      }
    } else if (change.alt !== undefined) {
      const alt = z.string().trim().max(200).parse(change.alt);
      await prisma.productImage.update({ where: { id: img.id }, data: { alt_text: alt } });
    }
    done();
    return { ok: true };
  } catch (err) {
    return failure(err);
  }
}
