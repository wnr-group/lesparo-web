import { Trash2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { offeredSizes } from "@/lib/catalogue/size-price";
import { ActionButton } from "@/components/admin/forms";
import { PageHeader, Pagination, Table } from "@/components/admin/ui";
import { buttonClass } from "@/components/ui/button";
import { Badge, EmptyState } from "@/components/ui/primitives";
import type { Prisma } from "@prisma/client";
import { getStaffSession } from "@/lib/auth/staff";
import { jsonStrings, sanitiseSearch } from "@/lib/catalogue/queries";
import { liveQuantities, stockInfo } from "@/lib/inventory/status";
import { requestDb } from "@/lib/db";
import { publicMediaUrl } from "@/lib/storage";
import { deleteProduct } from "./actions";
import { categoryOptions } from "./shared";

const PAGE_SIZE = 30;

/** Pieces on hand, size by size, linking to the product's inventory page. */
function StockCell({ id, track, threshold, sizes, stock }: { id: string; track: boolean; threshold: number; sizes: string[]; stock: { size: string; quantity: number }[] }) {
  const info = stockInfo(track, threshold, liveQuantities(sizes, stock));
  return (
    <Link href={`/admin/inventory/${id}`} className="block hover:underline">
      {info.level === "untracked" ? (
        <span className="text-xs text-muted">Not tracked</span>
      ) : (
        <>
          <span className="font-semibold tabular-nums">{info.total}</span>
          {info.level !== "in" && <Badge tone={info.level === "out" ? "danger" : "warning"} className="ml-2">{info.level === "out" ? "Out" : "Low"}</Badge>}
          {sizes.length > 0 && <span className="block whitespace-nowrap text-xs text-muted">{sizes.map((z) => `${z}: ${stock.find((s) => s.size === z)?.quantity ?? 0}`).join(" · ")}</span>}
        </>
      )}
    </Link>
  );
}

export default async function AdminProductsPage(props: PageProps<"/admin/products">) {
  const sp = await props.searchParams;
  const q = typeof sp.q === "string" ? sanitiseSearch(sp.q) : "";
  const status = typeof sp.status === "string" ? sp.status : "";
  const category = typeof sp.category === "string" ? sp.category : "";
  const page = Math.max(1, Number(sp.page) || 1);

  const isAdmin = (await getStaffSession())?.isAdmin ?? false;
  const db = await requestDb();
  const categories = await categoryOptions();
  const where: Prisma.ProductWhereInput = {
    ...(q && { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { slug: { contains: q, mode: "insensitive" as const } }, { sku: { contains: q, mode: "insensitive" as const } }, { fabric: { contains: q, mode: "insensitive" as const } }] }),
    ...(status === "published"
      ? { is_published: true, archived_at: null }
      : status === "draft"
        ? { is_published: false, archived_at: null }
        : status === "archived"
          ? { archived_at: { not: null } }
          : { archived_at: null }),
    ...(category && { category_id: category }),
  };

  const [data, count] = await Promise.all([
    db.product.findMany({
      where,
      select: {
        id: true, name: true, slug: true, fabric: true, sizes: true, price_large: true, track_inventory: true, low_stock_threshold: true, stock: { select: { size: true, quantity: true } }, is_published: true, is_featured: true, archived_at: true, quote_enabled: true, retail_enabled: true,
        category: { select: { name: true } },
        images: { select: { storage_path: true, is_primary: true }, orderBy: { display_order: "asc" } },
      },
      // Published products first, then drafts; the most recently changed first within each.
      orderBy: [{ is_published: "desc" }, { updated_at: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.product.count({ where }),
  ]);
  const href = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    if (category) params.set("category", category);
    if (p > 1) params.set("page", String(p));
    return `/admin/products${params.size ? `?${params}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Products"
        description={`${count} matching`}
        actions={
          <Link href="/admin/products/new" className={buttonClass("primary", "sm")}>
            Add product
          </Link>
        }
      />
      <form className="mb-4 flex flex-wrap items-end gap-3" action="/admin/products">
        <div>
          <label htmlFor="q" className="mb-1 block text-xs text-muted">
            Search
          </label>
          <input id="q" name="q" defaultValue={q} placeholder="Name, slug, SKU, fabric" className="field h-9 w-64 py-0 text-sm" />
        </div>
        <div>
          <label htmlFor="status" className="mb-1 block text-xs text-muted">
            Status
          </label>
          <select id="status" name="status" defaultValue={status} className="field h-9 py-0 text-sm">
            <option value="">Active (not archived)</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </div>
        <div>
          <label htmlFor="category" className="mb-1 block text-xs text-muted">
            Category
          </label>
          <select id="category" name="category" defaultValue={category} className="field h-9 py-0 text-sm">
            <option value="">All</option>
            {[true, false].map((visible) => (
              <optgroup key={String(visible)} label={visible ? "On the website" : "Hidden from customers"}>
                {categories
                  .filter((c) => c.visible === visible)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </div>
        <button type="submit" className="h-9 rounded-full bg-ink px-5 text-sm text-paper transition-colors hover:bg-indigo">
          Filter
        </button>
      </form>

      {data.length ? (
        <Table head={["", "Product", "Category", "Fabric", "Ordering", "Quantity", "Status", ""]}>
          {data.map((p) => {
            const img = p.images.find((i) => i.is_primary) ?? p.images[0];
            return (
              <tr key={p.id} className="hover:bg-ivory">
                <td className="w-14 px-4 py-2">
                  <div className="relative aspect-[513/655] w-10 bg-plate ring-1 ring-line">
                    {img && <Image src={publicMediaUrl(img.storage_path)!} alt="" fill sizes="40px" className="object-contain" />}
                  </div>
                </td>
                <td className="px-4 py-2">
                  <Link href={`/admin/products/${p.id}`} className="font-medium text-indigo hover:underline">
                    {p.name}
                  </Link>
                  <span className="block text-xs text-muted">/{p.slug}</span>
                </td>
                <td className="px-4 py-2 text-ink-soft">{p.category?.name ?? "—"}</td>
                <td className="px-4 py-2 text-ink-soft">{p.fabric ?? "—"}</td>
                <td className="px-4 py-2 text-xs text-ink-soft">{[p.quote_enabled && "Wholesale", p.retail_enabled && "Retail"].filter(Boolean).join(" · ")}</td>
                <td className="px-4 py-2">
                  <StockCell id={p.id} track={p.track_inventory} threshold={p.low_stock_threshold} sizes={offeredSizes(jsonStrings(p.sizes), p.price_large)} stock={p.stock} />
                </td>
                <td className="space-x-1 px-4 py-2">
                  {p.archived_at ? <Badge>Archived</Badge> : p.is_published ? <Badge tone="success">Published</Badge> : <Badge tone="warning">Draft</Badge>}
                  {p.is_featured && <Badge tone="brass">Featured</Badge>}
                </td>
                <td className="px-4 py-2 text-right">
                  {isAdmin && (
                    <ActionButton action={deleteProduct.bind(null, p.id, false)} confirmText="Delete permanently?" variant="danger" icon={<Trash2 className="size-4" aria-hidden />} label="Delete product" />
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      ) : (
        <EmptyState title="No products match">
          <Link href="/admin/products" className="underline">
            Clear filters
          </Link>
        </EmptyState>
      )}
      <Pagination page={page} pageCount={Math.max(1, Math.ceil(count / PAGE_SIZE))} href={href} />
    </>
  );
}
