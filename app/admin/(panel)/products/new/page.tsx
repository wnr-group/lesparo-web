import { ProductEditor } from "@/components/admin/product-editor";
import { PageHeader, Panel } from "@/components/admin/ui";
import { Alert } from "@/components/ui/primitives";
import { getStaffSession, requireStaffPage } from "@/lib/auth/staff";
import { saveProduct } from "../actions";
import { categoryOptions } from "../shared";

export default async function NewProductPage() {
  await requireStaffPage();
  const session = await getStaffSession();
  if (!session?.isAdmin) return <Alert tone="warning" title="Administrator access is required to add products." />;
  const categories = await categoryOptions();
  return (
    <>
      <PageHeader back={{ href: "/admin/products", label: "Products" }} title="New product" description="Fill it in as customers will see it, then publish when it is ready." />
      <Panel>
        <ProductEditor action={saveProduct.bind(null, null)} product={null} categories={categories} isNew />
      </Panel>
    </>
  );
}
