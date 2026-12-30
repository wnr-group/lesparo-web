import Link from "next/link";
import { WhyEditor } from "@/components/admin/pages-editor";
import { formatDate, PageHeader } from "@/components/admin/ui";
import { Alert } from "@/components/ui/primitives";
import { getStaffSession, requireStaffPage } from "@/lib/auth/staff";
import { requestDb } from "@/lib/db";
import { readWhy, WHY_KEY } from "@/lib/validation/pages";

export default async function WhyPageAdmin() {
  await requireStaffPage();
  const session = await getStaffSession();
  if (!session?.isAdmin) return <Alert tone="warning" title="Administrator access is required to edit the Why LESPARO page." />;
  const row = await (await requestDb()).siteContent.findUnique({ where: { key: WHY_KEY }, select: { data: true, updated_at: true } });
  return (
    <>
      <PageHeader
        title="Why LESPARO page"
        description={<>The words and figures on the Why LESPARO page, section by section. Pictures stay as they are. {row ? `Last saved ${formatDate(row.updated_at, true)}.` : "Showing the page as designed; nothing saved yet."}</>}
        actions={
          <Link href="/why-lesparo" target="_blank" className="text-sm text-muted hover:text-ink">
            View the page ↗
          </Link>
        }
      />
      <WhyEditor initial={readWhy(row?.data)} />
    </>
  );
}
