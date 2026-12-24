import { ArrowRight, BadgeCheck, RefreshCw, ShieldCheck } from "lucide-react";
import Image from "next/image";
import { BrandFilm } from "@/components/site/brand-film";
import { BrandStatement, BrandStory } from "@/components/site/brand-sections";
import { HeroDepth } from "@/components/site/hero-banner/hero-depth";
import { HOME_LOOK } from "@/components/site/hero-banner/home-look";
import { WhyPreview } from "@/components/site/why-preview";
import { Worn3D } from "@/components/site/worn-3d/worn-3d";
import { PunchLine } from "@/components/site/punch-line";
import { Innovations } from "@/components/site/innovations";
import { CompanyFilm } from "@/components/site/company-film";
import { NewLaunches, ShopByRange, TopCollections } from "@/components/site/home-sections";
import { BuyerFaq, DetailPanels, StudioLooks } from "@/components/site/more-sections";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/primitives";
import { faqItems } from "@/lib/faq";
import { BUSINESS } from "@/lib/business";
import type { ProductCard } from "@/lib/catalogue/queries";
import type { HomeContent } from "@/lib/validation/home-page";
import type { WhyContent } from "@/lib/validation/pages";

const QUALITY_ICONS = [ShieldCheck, RefreshCw, BadgeCheck];

/** A tile that points at a category which is not on the website is left out, so the home page never links to a missing page. */
export function liveTiles<T extends { link: string; image: string }>(tiles: T[], published: string[]) {
  return tiles.filter((t) => {
    const slug = /^\/collections\/([^/?#]+)/.exec(t.link)?.[1];
    return t.image && (!slug || published.includes(slug));
  });
}

/**
 * The home page, top to bottom, drawn from the admin's content. The website and the admin preview both use it, so what is
 * previewed is what customers get.
 */
export function HomeView({ content, launches, published, why, slide }: { content: HomeContent; launches: ProductCard[]; published: string[]; why?: WhyContent; /** Preview only: hold the banner on this slide. */ slide?: number }) {
  const { banner, explore, shopBy, statement, story, details, quality, looks, faq, wholesale } = content;
  return (
    <>
      <div data-home="banner">{banner.show && <HeroDepth slides={banner.slides} hold={slide} look={HOME_LOOK} />}</div>

      <div data-home="spotlight">
        <Worn3D />
      </div>

      <div data-home="explore">{explore.show && <TopCollections heading={explore.heading} items={liveTiles(explore.tiles, published).map((t) => ({ name: t.name, href: t.link, src: t.image, pos: t.focus }))} />}</div>
      <PunchLine>Wear it once. Reach for it every day.</PunchLine>

      <div data-home="shopBy">{shopBy.show && <ShopByRange heading={shopBy.heading} items={liveTiles(shopBy.tiles, published).map((t) => ({ name: t.name, href: t.link, src: t.image, pos: t.focus }))} />}</div>
      <div data-home="launches">{content.launches.show && <NewLaunches heading={content.launches.heading} products={launches} />}</div>

      <PunchLine>New on the rack. Ready for your shelf.</PunchLine>

      <div data-home="film1">{content.film1.show && <BrandFilm open src="/videos/active-life.mp4" title="LESPARO: Move freely" />}</div>

      <div data-home="statement">{statement.show && <BrandStatement data={statement} />}</div>
      <div data-home="story">{story.show && <BrandStory data={story} />}</div>

      <PunchLine>Rooted in Erode. Worn across South India.</PunchLine>

      <div data-home="why">
        <WhyPreview content={why} />
      </div>

      <div data-home="innovations">{content.innovations.show && <Innovations data={content.innovations} />}</div>

      <PunchLine>Good cloth does the talking.</PunchLine>

      <div data-home="companyFilm">{content.companyFilm.show && <CompanyFilm data={content.companyFilm} />}</div>

      <div data-home="film2">{content.film2.show && <BrandFilm whole skipFrom={16.2} skipTo={17.5} src="/lesparo-video-1.mp4" title="The LESPARO lookbook" />}</div>

      <div data-home="details">{details.show && <DetailPanels data={details} />}</div>

      <div data-home="quality">
        {quality.show && (
          <section aria-labelledby="quality-heading" className="bg-white py-20 lg:py-32">
            <Container>
              <div className="grid items-stretch gap-12 lg:grid-cols-12 lg:gap-16">
                <div className="flex flex-col justify-center lg:col-span-7">
                  {quality.label && (
                    <p data-reveal="up" className="eyebrow">
                      {quality.label}
                    </p>
                  )}
                  <h2 id="quality-heading" data-reveal="mask" style={{ ["--delay" as string]: "80ms" }} className="mt-5 font-display text-[clamp(2.3rem,1.2rem+4vw,5rem)] font-extrabold leading-[0.96] tracking-[-0.045em]">
                    {quality.heading} <span className="text-indigo">{quality.highlight}</span>
                  </h2>
                  <ul data-reveal="stagger" style={{ ["--delay" as string]: "200ms" }} className="mt-10 divide-y divide-line border-y border-line">
                    {quality.points.map(({ title, text }, i) => {
                      const Icon = QUALITY_ICONS[i] ?? BadgeCheck;
                      return (
                        <li key={title + i} className="flex gap-5 py-6">
                          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-indigo-soft">
                            <Icon className="size-5 text-indigo" aria-hidden />
                          </span>
                          <div>
                            <h3 className="font-display text-xl font-bold tracking-tight">{title}</h3>
                            <p className="mt-1.5 max-w-xl leading-relaxed text-ink-soft">{text}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  {quality.buttonLabel && (
                    <div data-reveal="up" className="mt-8">
                      <ButtonLink href={quality.buttonLink} variant="secondary">
                        {quality.buttonLabel} <ArrowRight className="size-4" aria-hidden />
                      </ButtonLink>
                    </div>
                  )}
                </div>

                {/* One calm panel: the range standing together. */}
                <div data-reveal="clip" className="relative min-h-[26rem] overflow-hidden rounded-[2rem] bg-night lg:col-span-5 lg:min-h-[34rem]">
                  {quality.badge && <p className="absolute left-6 top-6 z-10 rounded-full bg-white px-4 py-2 text-[0.7rem] font-bold uppercase tracking-[0.14em] text-indigo shadow-sm">{quality.badge}</p>}
                  {quality.image && <Image src={quality.image} alt="" fill sizes="(min-width:1024px) 40vw, 100vw" className="object-cover" style={{ objectPosition: quality.focus }} />}
                </div>
              </div>
            </Container>
          </section>
        )}
      </div>

      <div data-home="looks">{looks.show && <StudioLooks data={looks} />}</div>

      <div data-home="faq">{faq.show && <BuyerFaq data={{ ...faq, items: faqItems(faq.items) }} />}</div>

      <div data-home="wholesale">
        {wholesale.show && (
          <section className="pb-20 pt-8 lg:pb-28 lg:pt-10">
            <Container>
              {/* The panel opens out from an inset window as it enters, then its steps follow in sequence. */}
              <div data-reveal="clip" className="relative isolate overflow-hidden rounded-[2rem] bg-[#17235a] px-6 py-14 text-white sm:px-12 lg:px-16 lg:py-20">
                <div aria-hidden className="pointer-events-none absolute -right-32 -top-32 -z-10 size-[30rem] rounded-full bg-sun opacity-10 blur-[110px]" />
                <div aria-hidden className="pointer-events-none absolute -bottom-40 -left-24 -z-10 size-[26rem] rounded-full bg-[#0e1743] opacity-80 blur-[90px]" />
                <div className="grid gap-12 lg:grid-cols-[1.1fr_1fr]">
                  <div>
                    {wholesale.label && <p className="eyebrow !text-sun">{wholesale.label}</p>}
                    <h2 className="mt-4 font-display text-headline font-bold">{wholesale.heading}</h2>
                    <p className="mt-6 max-w-lg leading-relaxed text-white/75">{wholesale.text}</p>
                    <div className="mt-10 flex flex-wrap items-center gap-3">
                      {wholesale.buttonLabel && (
                        <ButtonLink href={wholesale.buttonLink} size="lg" variant="accent">
                          {wholesale.buttonLabel} <ArrowRight className="size-4" aria-hidden />
                        </ButtonLink>
                      )}
                      <a href={`mailto:${BUSINESS.email}`} className="inline-flex h-13 items-center px-3 text-sm font-medium text-white/80 hover:text-white">
                        or email {BUSINESS.email}
                      </a>
                    </div>
                  </div>
                  <ol data-reveal="stagger" style={{ ["--delay" as string]: "350ms" }} className="grid gap-3 self-center sm:grid-cols-2">
                    {wholesale.steps.map(({ title, text }, i) => (
                      <li key={title + i} className="rounded-2xl bg-white/[0.07] p-6 ring-1 ring-white/15 backdrop-blur">
                        <span className="flex size-8 items-center justify-center rounded-full bg-sun text-sm font-bold text-ink">{i + 1}</span>
                        <p className="mt-4 font-display text-2xl font-bold">{title}</p>
                        <p className="mt-1.5 text-sm leading-relaxed text-white/70">{text}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </Container>
          </section>
        )}
      </div>
    </>
  );
}
