import Link from "next/link";
import { HomeEditor } from "@/components/admin/home-editor";
import { formatDate, PageHeader } from "@/components/admin/ui";
import { Alert } from "@/components/ui/primitives";
import { getStaffSession, requireStaffPage } from "@/lib/auth/staff";
import { customerOrder } from "@/lib/catalogue/category-order";
import { getLaunchProducts } from "@/lib/catalogue/queries";
import { requestDb } from "@/lib/db";
import { HOME_PAGE_KEY, readHome } from "@/lib/validation/home-page";

export default async function ContentPage() {
  await requireStaffPage();
  const session = await getStaffSession();
  if (!session?.isAdmin) return <Alert tone="warning" title="Administrator access is required to edit the home page." />;
  const db = await requestDb();
  const [row, categories, products] = await Promise.all([
    db.siteContent.findUnique({ where: { key: HOME_PAGE_KEY }, select: { data: true, updated_at: true } }),
    db.category.findMany({ select: { id: true, name: true, slug: true, parent_id: true, display_order: true, is_published: true } }),
    getLaunchProducts(),
  ]);

  return (
    <>
      <PageHeader
        title="Homepage"
        description={<>Every section of the home page, in order. {row ? `Last saved ${formatDate(row.updated_at, true)}.` : "Showing the page as designed; nothing saved yet."}</>}
        actions={
          <Link href="/" target="_blank" className="text-sm text-muted hover:text-ink">
            View the website ↗
          </Link>
        }
      />
      <HomeEditor
        initial={readHome(row?.data)}
        products={products.map((p) => ({ slug: p.slug, name: p.name, category: p.category?.name ?? "Other", image: p.images[0].url }))}
        categories={customerOrder(categories)
          .filter((c) => c.visible)
          .map((c) => ({ slug: c.category.slug, label: c.label }))}
      />
    </>
  );
}
