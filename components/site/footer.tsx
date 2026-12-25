import { getCategoryTree, getHomePage, type CategoryNode } from "@/lib/catalogue/queries";
import { FooterView, type FooterCollection } from "./footer-view";

/** Catalogue groupings that hold the ranges but are not collections to list by name. */
const GROUPINGS = new Set(["garments", "gents"]);

/** The collections the footer lists: every category in the catalogue, at any depth, apart from the groupings. */
export async function getFooterCollections(): Promise<FooterCollection[]> {
  const flatten = (nodes: CategoryNode[]): CategoryNode[] => nodes.flatMap((n) => [n, ...flatten(n.children)]);
  return flatten(await getCategoryTree())
    .filter((c) => !GROUPINGS.has(c.slug))
    .map(({ id, name, slug }) => ({ id, name, slug }));
}

export async function Footer() {
  const [{ quote, footer }, collections] = await Promise.all([getHomePage(), getFooterCollections()]);
  return <FooterView quote={quote} footer={footer} collections={collections} />;
}
