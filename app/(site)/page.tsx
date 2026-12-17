import { HomeView } from "@/components/site/home-view";
import { pickLaunches } from "@/lib/catalogue/launches";
import { getCategories, getHomePage, getLaunchProducts, getWhyPage } from "@/lib/catalogue/queries";

/** The home page. Its sections, words and pictures are set in the admin (Homepage). */
export default async function HomePage() {
  const [content, categories, products, why] = await Promise.all([getHomePage(), getCategories(), getLaunchProducts(), getWhyPage()]);

  return <HomeView content={content} why={why} launches={pickLaunches(products, content.launches.products)} published={categories.map((c) => c.slug)} />;
}
