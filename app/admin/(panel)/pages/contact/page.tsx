import Link from "next/link";
import { ContactEditor } from "@/components/admin/pages-editor";
import { formatDate, PageHeader } from "@/components/admin/ui";
import { Alert } from "@/components/ui/primitives";
import { getStaffSession, requireStaffPage } from "@/lib/auth/staff";
import { requestDb } from "@/lib/db";
import { CONTACT_KEY, readContact } from "@/lib/validation/pages";

export default async function ContactPageAdmin() {
  await requireStaffPage();
  const session = await getStaffSession();
  if (!session?.isAdmin) return <Alert tone="warning" title="Administrator access is required to edit the Contact page." />;
  const row = await (await requestDb()).siteContent.findUnique({ where: { key: CONTACT_KEY }, select: { data: true, updated_at: true } });
  return (
    <>
      <PageHeader
        title="Contact page"
        description={<>The words, phone numbers, email, address and social links on the Contact page. {row ? `Last saved ${formatDate(row.updated_at, true)}.` : "Showing the page as designed; nothing saved yet."}</>}
        actions={
          <Link href="/contact" target="_blank" className="text-sm text-muted hover:text-ink">
            View the page ↗
          </Link>
        }
      />
      <ContactEditor initial={readContact(row?.data)} />
    </>
  );
}
