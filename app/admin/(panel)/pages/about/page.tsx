import Link from "next/link";
import { AboutEditor } from "@/components/admin/pages-editor";
import { formatDate, PageHeader } from "@/components/admin/ui";
import { Alert } from "@/components/ui/primitives";
import { getStaffSession, requireStaffPage } from "@/lib/auth/staff";
import { requestDb } from "@/lib/db";
import { ABOUT_KEY, readAbout } from "@/lib/validation/pages";

export default async function AboutPageAdmin() {
  await requireStaffPage();
  const session = await getStaffSession();
  if (!session?.isAdmin) return <Alert tone="warning" title="Administrator access is required to edit the About page." />;
  const row = await (await requestDb()).siteContent.findUnique({ where: { key: ABOUT_KEY }, select: { data: true, updated_at: true } });
  return (
    <>
      <PageHeader
        title="About page"
        description={<>The words on the About page, section by section. Pictures and films stay as they are. {row ? `Last saved ${formatDate(row.updated_at, true)}.` : "Showing the page as designed; nothing saved yet."}</>}
        actions={
          <Link href="/about" target="_blank" className="text-sm text-muted hover:text-ink">
            View the page ↗
          </Link>
        }
      />
      <AboutEditor initial={readAbout(row?.data)} />
    </>
  );
}
