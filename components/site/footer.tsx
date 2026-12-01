import { getCategoryTree, getHomePage } from "@/lib/catalogue/queries";
import { FooterView, type FooterCollection } from "./footer-view";

/** The categories the footer lists, taken from the catalogue. */
export async function getFooterCollections(): Promise<FooterCollection[]> {
  const tree = await getCategoryTree();
  // Fabric Unstitched (and its sub-categories) is not listed in the footer.
  const hidden = ["fabric-unstitched"];
  return tree.flatMap((t) => (hidden.includes(t.slug) ? [] : [t, ...t.children.filter((c) => !hidden.includes(c.slug))])).map(({ id, name, slug }) => ({ id, name, slug }));
}

export async function Footer() {
  const [{ quote, footer }, collections] = await Promise.all([getHomePage(), getFooterCollections()]);
  return <FooterView quote={quote} footer={footer} collections={collections} />;
}
