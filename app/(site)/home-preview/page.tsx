import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { HomePreviewPage } from "@/components/admin/home-preview-page";
import { getStaffSession } from "@/lib/auth/staff";
import { getCategories, getHomePage, getLaunchProducts } from "@/lib/catalogue/queries";

export const metadata: Metadata = { title: "Home page preview", robots: { index: false, follow: false } };

/** The home page the admin editor shows in its preview frame. Staff only; everyone else gets "not found". */
async function Preview() {
  if (!(await getStaffSession())) notFound();
  const [saved, categories, products] = await Promise.all([getHomePage(), getCategories(), getLaunchProducts()]);
  return <HomePreviewPage saved={saved} products={products} published={categories.map((c) => c.slug)} />;
}

export default function HomePreviewRoute() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted">Loading preview…</div>}>
      <Preview />
    </Suspense>
  );
}
