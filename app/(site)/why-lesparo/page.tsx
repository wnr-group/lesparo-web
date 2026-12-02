import type { Metadata } from "next";
import { WhyStory } from "@/components/site/why-story";
import { getCategories } from "@/lib/catalogue/queries";

export const metadata: Metadata = {
  title: "Why choose LESPARO",
  description: "More than garments, a partner in your growth. LESPARO (Abija Exports, Erode) supplies textile showrooms across Tamil Nadu, Kerala and Karnataka with knitted and woven apparel.",
  alternates: { canonical: "/why-lesparo" },
};

export default async function WhyLesparoPage() {
  const categories = await getCategories();
  return <WhyStory published={categories.map((c) => c.slug)} />;
}
