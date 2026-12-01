import { HomeView } from "@/components/site/home-view";
import { pickLaunches } from "@/lib/catalogue/launches";
import { getCategories, getHomePage, getLaunchProducts } from "@/lib/catalogue/queries";

/** The home page. Its sections, words and pictures are set in the admin (Homepage). */
export default async function HomePage() {
  const [content, categories, products] = await Promise.all([getHomePage(), getCategories(), getLaunchProducts()]);

  return <HomeView content={content} launches={pickLaunches(products, content.launches.products)} published={categories.map((c) => c.slug)} />;
}
