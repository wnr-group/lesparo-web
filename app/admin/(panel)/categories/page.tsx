import { Trash2 } from "lucide-react";
import Link from "next/link";
import { ActionButton } from "@/components/admin/forms";
import { PageHeader, Table } from "@/components/admin/ui";
import { buttonClass } from "@/components/ui/button";
import { Badge } from "@/components/ui/primitives";
import { getStaffSession } from "@/lib/auth/staff";
import { customerOrder } from "@/lib/catalogue/category-order";
import { withoutRetired } from "@/lib/catalogue/retired";
import { requestDb } from "@/lib/db";
import { deleteCategory } from "./actions";

export default async function AdminCategoriesPage() {
  const isAdmin = (await getStaffSession())?.isAdmin ?? false;
  const db = await requestDb();
  const [rowsFound, products] = await Promise.all([
    db.category.findMany({ select: { id: true, name: true, slug: true, parent_id: true, display_order: true, is_published: true, is_featured: true } }),
    db.product.findMany({ where: { archived_at: null }, select: { category_id: true, is_published: true } }),
  ]);
  const all = withoutRetired(rowsFound);
  const ordered = customerOrder(all);
  const shown = ordered.filter((c) => c.visible);
  const hidden = ordered.filter((c) => !c.visible);

  // What a category page lists for customers: published products in it and in the sub-categories that are on the website.
  const visibleIds = new Set(shown.map((c) => c.category.id));
  const onSite = (id: string): number =>
    products.filter((p) => p.category_id === id && p.is_published).length + all.filter((c) => c.parent_id === id && visibleIds.has(c.id)).reduce((sum, c) => sum + onSite(c.id), 0);
  const direct = (id: string, published?: boolean) => products.filter((p) => p.category_id === id && (published === undefined || p.is_published === published)).length;

  const rows = (list: typeof ordered, onWebsite: boolean) =>
    list.map(({ category: c, depth, label }) => (
      <tr key={c.id} className="hover:bg-ivory">
        <td className="px-4 py-2.5" style={onWebsite ? { paddingLeft: `${1 + depth * 1.5}rem` } : undefined}>
          {onWebsite && depth > 0 && <span className="mr-2 text-sand">└</span>}
          <Link href={`/admin/categories/${c.id}`} className="font-medium text-indigo hover:underline">
            {onWebsite ? c.name : label}
          </Link>
        </td>
        <td className="px-4 py-2.5 font-mono text-xs text-muted">{c.slug}</td>
        {onWebsite ? (
          <td className="px-4 py-2.5 tabular-nums">{onSite(c.id)}</td>
        ) : (
          <td className="px-4 py-2.5 tabular-nums">
            {direct(c.id)}
            {direct(c.id, true) > 0 && <span className="ml-2 text-xs font-semibold text-warning">{direct(c.id, true)} published</span>}
          </td>
        )}
        <td className="px-4 py-2.5 tabular-nums text-muted">{c.display_order}</td>
        <td className="space-x-1 px-4 py-2.5">
          {onWebsite ? <Badge tone="success">Published</Badge> : c.is_published ? <Badge tone="warning">Parent hidden</Badge> : <Badge tone="warning">Hidden</Badge>}
          {c.is_featured && <Badge tone="brass">Featured</Badge>}
        </td>
        <td className="px-4 py-2.5 text-right">
          {isAdmin && <ActionButton action={deleteCategory.bind(null, c.id, false)} confirmText="Delete permanently?" variant="danger" icon={<Trash2 className="size-4" aria-hidden />} label="Delete category" />}
        </td>
      </tr>
    ));

  return (
    <>
      <PageHeader
        title="Categories"
        description="The first table matches the website: the same categories, in the same order."
        actions={
          <Link href="/admin/categories/new" className={buttonClass("primary", "sm")}>
            Add category
          </Link>
        }
      />
      <h2 className="mb-3 text-lg font-semibold">On the website ({shown.length})</h2>
      <Table head={["Category", "Slug", "Products customers see", "Order", "Status", ""]}>{rows(shown, true)}</Table>

      {hidden.length > 0 && (
        <>
          <h2 className="mb-1 mt-10 text-lg font-semibold">Hidden from customers ({hidden.length})</h2>
          <p className="mb-3 text-sm text-muted">These have no category page or menu link. Open one and tick Published to show it.</p>
          <Table head={["Category", "Slug", "Products", "Order", "Status", ""]}>{rows(hidden, false)}</Table>
        </>
      )}
    </>
  );
}
