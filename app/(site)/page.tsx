import { ArrowRight, RefreshCw, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { BrandFilm } from "@/components/site/brand-film";
import { HeroBanner } from "@/components/site/hero-banner/hero-banner";
import { CATEGORY_CIRCLES, RANGE_TILES, type PhotoTile } from "@/components/site/home-photos";
import { NewLaunches, ShopByRange, TopCollections } from "@/components/site/home-sections";
import { BrandStatement, BrandStory } from "@/components/site/brand-sections";
import { BuyerFaq, DetailPanels, StudioLooks } from "@/components/site/more-sections";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/primitives";
import { BUSINESS } from "@/lib/business";
import { getCategoryBySlug, getCategoryTree, getHomepageContent, listProducts } from "@/lib/catalogue/queries";

const STEPS = [
  ["Browse", "Add products to your enquiry list as you explore the catalogue."],
  ["Specify", "Share quantities, sizes, colours and any reference images."],
  ["Review", "Our sales team reviews your requirement and follows up."],
  ["Quotation", "Receive pricing and supply details for your order."],
];

export default async function HomePage() {
  const [content, tree] = await Promise.all([getHomepageContent(), getCategoryTree()]);
  const { sections } = content;
  // New launches: the newest products that have a photo from Gents, Hoodies and Boys (3 + 3 + 2). A card reading "Image coming soon"
  // does not belong on the home page, so products without a photo are skipped.
  const launches = await Promise.all(
    [["gents", 3], ["hoodies", 3], ["boys", 2]].map(async ([slug, take]) => {
      const cat = await getCategoryBySlug(slug as string);
      if (!cat) return [];
      const { products } = await listProducts({ sort: "newest", pageSize: 40, categoryIds: cat.subtreeIds });
      return products.filter((p) => p.images.length > 0).slice(0, take as number);
    }),
  );
  const newest = launches.flat();

  // "Explore the range": the categories listed in CATEGORY_CIRCLES, in that order. Names and links come from the catalogue.
  const flatten = (nodes: typeof tree): typeof tree => nodes.flatMap((n) => [n, ...flatten(n.children)]);
  const categories = flatten(tree);
  const circleTiles: PhotoTile[] = Object.entries(CATEGORY_CIRCLES).flatMap(([slug, photo]) => {
    const c = categories.find((x) => x.slug === slug);
    return c ? [{ name: c.name, href: `/collections/${c.slug}`, src: photo.src, pos: photo.pos }] : [];
  });

  return (
    <>
      {/* ---------------------------------------------------------------- hero */}
      <HeroBanner />


      {/* ---------------------------------------------------------- categories */}
      {sections.categories && (
        <>
          <TopCollections items={circleTiles} />
          <ShopByRange items={RANGE_TILES} />
          <NewLaunches products={newest} />
        </>
      )}

      {/* ------------------------------------------------------- campaign film: Move Freely */}
      <BrandFilm open src="/videos/active-life.mp4" title="LESPARO: Move freely" />

      <BrandStatement />
      <BrandStory />

      {/* ------------------------------------------------------------ lookbook film */}
      <BrandFilm src="/lesparo-video-1.mp4" title="The LESPARO lookbook" />

      <DetailPanels />


      {/* ------------------------------------------------------- quality promise */}
      {sections.story && (
        <section aria-labelledby="quality-heading" className="bg-white py-20 lg:py-32">
          <Container>
            <div className="grid items-stretch gap-12 lg:grid-cols-12 lg:gap-16">
              <div className="flex flex-col justify-center lg:col-span-7">
                <p data-reveal="up" className="eyebrow">
                  Quality promise
                </p>
                <h2 id="quality-heading" data-reveal="mask" style={{ ["--delay" as string]: "80ms" }} className="mt-5 font-display text-[clamp(2.3rem,1.2rem+4vw,5rem)] font-extrabold leading-[0.96] tracking-[-0.045em]">
                  Good-quality wearables, and an <span className="text-indigo">unforgettable wearing experience.</span>
                </h2>
                <ul data-reveal="stagger" style={{ ["--delay" as string]: "200ms" }} className="mt-10 divide-y divide-line border-y border-line">
                  {[
                    { icon: ShieldCheck, title: "Quality policy", text: "We commit to the agreed requirement, details and price, and to customer satisfaction through quality procedures that meet or exceed international standards." },
                    { icon: RefreshCw, title: "Replacement policy", text: "Our replacement policy speaks to our quality assurance: we make every effort to meet international quality, to a high standard of quality parameters." },
                  ].map(({ icon: Icon, title, text }) => (
                    <li key={title} className="flex gap-5 py-6">
                      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-indigo-soft">
                        <Icon className="size-5 text-indigo" aria-hidden />
                      </span>
                      <div>
                        <h3 className="font-display text-xl font-bold tracking-tight">{title}</h3>
                        <p className="mt-1.5 max-w-xl leading-relaxed text-ink-soft">{text}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                <div data-reveal="up" className="mt-8">
                  <ButtonLink href="/about" variant="secondary">
                    About LESPARO <ArrowRight className="size-4" aria-hidden />
                  </ButtonLink>
                </div>
              </div>

              {/* One calm panel: the range standing together. */}
              <div data-reveal="clip" className="relative min-h-[26rem] overflow-hidden rounded-[2rem] bg-night lg:col-span-5 lg:min-h-[34rem]">
                <p className="absolute left-6 top-6 z-10 rounded-full bg-white px-4 py-2 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-indigo shadow-sm">Abija Exports · Erode</p>
                <Image src="/collections/kavi.jpg" alt="A LESPARO polo in brown knit" fill sizes="(min-width:1024px) 40vw, 100vw" className="object-cover" style={{ objectPosition: "50% 30%" }} />
              </div>
            </div>
          </Container>
        </section>
      )}

      <StudioLooks />


      <BuyerFaq />

      {/* ----------------------------------------------------------- wholesale */}
      {sections.wholesale && (
        <section className="py-20 lg:py-28">
          <Container>
            {/* The panel opens out from an inset window as it enters, then its steps follow in sequence. */}
            <div data-reveal="clip" className="relative isolate overflow-hidden rounded-[2rem] bg-indigo px-6 py-14 text-white sm:px-12 lg:px-16 lg:py-20">
              <div aria-hidden className="pointer-events-none absolute -right-32 -top-32 -z-10 size-[30rem] rounded-full bg-sun opacity-25 blur-[110px]" />
              <div aria-hidden className="pointer-events-none absolute -bottom-40 -left-24 -z-10 size-[26rem] rounded-full bg-indigo-deep opacity-80 blur-[90px]" />
              <div className="grid gap-12 lg:grid-cols-[1.1fr_1fr]">
                <div>
                  <p className="eyebrow !text-sun">Wholesale</p>
                  <h2 className="mt-4 font-display text-headline font-bold">Supplying showrooms, retailers and wholesalers.</h2>
                  <p className="mt-6 max-w-lg leading-relaxed text-white/75">
                    LESPARO supplies textile showrooms across Tamil Nadu, Kerala and Karnataka. Tell us what you need (products, quantities, sizes and colours) and our sales team will come back to
                    you with a quotation.
                  </p>
                  <div className="mt-10 flex flex-wrap items-center gap-3">
                    <ButtonLink href="/wholesale#enquire" size="lg" variant="accent">
                      Request a quote <ArrowRight className="size-4" aria-hidden />
                    </ButtonLink>
                    <a href={BUSINESS.phone.href} className="inline-flex h-13 items-center px-3 text-sm font-medium text-white/80 hover:text-white">
                      or call {BUSINESS.phone.display}
                    </a>
                  </div>
                </div>
                <ol data-reveal="stagger" style={{ ["--delay" as string]: "350ms" }} className="grid gap-3 self-center sm:grid-cols-2">
                  {STEPS.map(([t, d], i) => (
                    <li key={t} className="rounded-2xl bg-white/[0.07] p-6 ring-1 ring-white/15 backdrop-blur">
                      <span className="flex size-8 items-center justify-center rounded-full bg-sun text-sm font-bold text-ink">{i + 1}</span>
                      <p className="mt-4 font-display text-2xl font-bold">{t}</p>
                      <p className="mt-1.5 text-sm leading-relaxed text-white/70">{d}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </Container>
        </section>
      )}
    </>
  );
}
