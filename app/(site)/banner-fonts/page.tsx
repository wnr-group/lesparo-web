import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LOOKS } from "@/components/site/hero-banner/banner-looks";
import { HeroDepth } from "@/components/site/hero-banner/hero-depth";
import { getHomePage } from "@/lib/catalogue/queries";

export const metadata: Metadata = { title: "Banner fonts", robots: { index: false, follow: false } };

/** Staging only: the home banner in other fonts and colours, to choose from. 404 on the live site. */
export default async function BannerFonts() {
  if (process.env.NODE_ENV === "production") notFound();
  const { banner } = await getHomePage();
  const label = (t: string) => <p className="bg-ink px-4 py-2 text-center text-sm font-bold text-white">{t}</p>;
  return (
    <>
      {LOOKS.map((look) => (
        <div key={look.id} id={look.id}>
          {label(`${look.name}. ${look.note}`)}
          <HeroDepth slides={banner.slides} look={look} />
        </div>
      ))}
      <div id="current">
        {label("Current")}
        <HeroDepth slides={banner.slides} />
      </div>
    </>
  );
}
