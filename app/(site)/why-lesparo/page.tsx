import type { Metadata } from "next";
import { WhyStory } from "@/components/site/why-story";
import { getCategories, getWhyPage } from "@/lib/catalogue/queries";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getWhyPage();
  return { title: seo.title, description: seo.description, alternates: { canonical: "/why-lesparo" } };
}

export default async function WhyLesparoPage() {
  const [categories, content] = await Promise.all([getCategories(), getWhyPage()]);
  return <WhyStory content={content} published={categories.map((c) => c.slug)} />;
}
