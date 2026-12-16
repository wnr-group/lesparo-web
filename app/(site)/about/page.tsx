import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { BrandFilm } from "@/components/site/brand-film";
import { CollectionBanner } from "@/components/site/collection-banner";
import { CountUp } from "@/components/site/count-up";
import { HistoryTabs } from "@/components/site/history-tabs";
import { Magnetic, Tilt } from "@/components/site/pointer-fx";
import { SplitWords } from "@/components/site/split-words";
import { ButtonLink } from "@/components/ui/button";
import { BUSINESS } from "@/lib/business";
import { getAboutPage } from "@/lib/catalogue/queries";
import { DEFAULT_ABOUT } from "@/lib/validation/pages";
import "./about.css";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getAboutPage();
  return { title: seo.title, description: seo.description, alternates: { canonical: "/about" } };
}

/*
 * Content source: lesparo.com (About Us, Company History, Trademark, Vision, Quality Policy, Contact; read 2026-10-27).
 * Vision and Quality Policy are images on the old site; their wording is transcribed from them. The old About Us text says
 * "established in 1988", which contradicts its own Company History page (1979), so that claim is deliberately not used here;
 * confirm with the business which date is right. There are no certificates or test reports on the old site or in this project,
 * so none are shown.
 *
 * The page, top to bottom: the introduction and brand film, the vision, the company history (a film, then the year rail),
 * the three ranges, the quality policy (a film and four short lines), the trademark, and where to find us.
 */
/** Photographs for each chapter, by position. The words come from the admin (About page). */
const HISTORY_PHOTOS: { photo: { src: string; pos: string; fit?: "contain" }; range?: { src: string; pos: string; label: string; href: string } }[] = [
  { photo: { src: "/history/1979.jpg", pos: "50% 55%" } },
  { photo: { src: "/history/1999-loom.jpg", pos: "50% 50%" }, range: { src: "/history/today-gents.jpg", pos: "50% 50%", label: "Gents wear", href: "/collections/gents" } },
  { photo: { src: "/history/2001.jpg", pos: "50% 50%" } },
  { photo: { src: "/history/2017.jpg", pos: "50% 38%" }, range: { src: "/history/today-tracks.jpg", pos: "50% 50%", label: "Gents tracks", href: "/collections/gents-tracks" } },
  { photo: { src: "/history/2020.jpg", pos: "50% 50%" } },
  { photo: { src: "/history/2023.jpg", pos: "50% 50%" } },
  { photo: { src: "/history/2026.jpg", pos: "50% 50%" } },
];

/** Range card pictures, by position. The names, links and notes come from the admin (About page). */
const RANGE_PHOTOS = [
  { src: "/collections/gents.jpg", pos: "50% 28%" },
  { src: "/menu/hoodies.jpg", pos: "50% 20%" },
  { src: "/looks/pattern-tee.jpg", pos: "50% 18%" },
];

/** The statement with each measured-by phrase picked out in yellow, matched ignoring case. */
function highlight(text: string, marks: string[]) {
  const words = marks.map((m) => m.trim()).filter(Boolean).map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!words.length) return text;
  return text.split(new RegExp(`(${words.join("|")})`, "i")).map((part, i) =>
    i % 2 ? (
      <span key={i} className="text-sun-300">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

export default async function AboutPage() {
  const c = await getAboutPage();
  const history = HISTORY_PHOTOS.map((p, i) => ({ ...DEFAULT_ABOUT.history.items[i], ...c.history.items[i], ...p })).filter((_, i) => c.history.items[i]);
  return (
    <>
      {/* ============================================================ introduction */}
      <CollectionBanner slug="about">
        <p className="eyebrow !text-white/60">{c.intro.eyebrow}</p>
        <h1 id="about-heading" className="mt-4 font-display text-[clamp(2.4rem,1.4rem+4.4vw,5.4rem)] font-extrabold uppercase leading-[0.95] tracking-tight">
          <SplitWords onLoad>{c.intro.headingA}</SplitWords> <SplitWords onLoad className="text-white/55">{c.intro.headingB}</SplitWords>
        </h1>
        <p className="mt-5 max-w-lg text-white/70">{c.intro.text}</p>
      </CollectionBanner>

      <section aria-label="LESPARO in numbers" className="py-10 lg:py-14">
        <dl data-reveal="stagger" className="mx-auto grid max-w-page grid-cols-3 gap-4 px-4 sm:px-6 lg:px-10">
          {c.stats.map(({ value: v, label: l }) => (
            <div key={v} className="border-t-2 border-ink pt-4">
              <dd className="font-display text-[clamp(1.8rem,1.1rem+3vw,3.6rem)] font-extrabold leading-none tabular-nums tracking-tight">{/^\d{1,3} \D+$/.test(v) ? <><CountUp value={Number(v.split(" ")[0])} /> {v.slice(v.indexOf(" ") + 1)}</> : v}</dd>
              <dt className="mt-2 text-xs leading-snug text-muted sm:text-sm">{l}</dt>
            </div>
          ))}
        </dl>
      </section>

      {/* The brand film: a loom, a tailor, a runner at a temple, a family, and the line "40 Years in Every Thread". */}
      <BrandFilm open src="/videos/brand-film.mp4" title="LESPARO: 40 years in every thread" />

      {/* ========================================================== vision */}
      {/* A split panel: brand indigo with the statement on one side, the photograph on the other with a white card of the three points overlapping it. Nothing blurred. */}
      <section aria-labelledby="vision-heading" className="bg-white px-4 py-12 sm:px-6 lg:px-10 lg:py-20">
        <div className="mx-auto grid max-w-6xl overflow-hidden rounded-[1.75rem] bg-indigo-deep shadow-[0_34px_70px_-36px_rgb(18_22_76/0.7)] lg:grid-cols-2 lg:rounded-[2.25rem]">
          <div className="relative flex flex-col justify-center px-7 py-12 text-white sm:px-12 lg:px-14 lg:py-16" style={{ backgroundImage: "repeating-linear-gradient(115deg, rgb(255 255 255 / 0.035) 0 1px, transparent 1px 22px)" }}>
            <p data-reveal="up" className="flex items-center gap-3 text-xs font-bold uppercase tracking-[0.3em] text-sun">
              <span aria-hidden className="size-2 rotate-45 bg-sun" />
              {c.vision.label}
            </p>
            <h2 id="vision-heading" data-reveal="up" className="mt-6 font-display text-[clamp(1.4rem,1rem+1.5vw,2.25rem)] font-semibold leading-[1.28] tracking-tight">
              {highlight(c.vision.text, c.vision.measures)}
            </h2>
          </div>
          <div className="relative min-h-[18rem] sm:min-h-[22rem] lg:min-h-[28rem]">
            <Image src="/spotlight/tee-detail.jpg" alt="A man in a LESPARO textured T-shirt" fill sizes="(min-width:1024px) 48vw, 100vw" className="object-cover" style={{ objectPosition: "50% 6%" }} />
            {c.vision.measures.length > 0 && (
              <div data-reveal="up" className="absolute inset-x-4 bottom-4 rounded-2xl bg-white p-4 shadow-[0_20px_40px_-20px_rgb(0_0_0/0.5)] sm:inset-x-auto sm:bottom-6 sm:left-6 sm:max-w-xs sm:p-5">
                {c.vision.measuresLabel && <p className="text-[0.68rem] font-bold uppercase tracking-[0.26em] text-muted">{c.vision.measuresLabel}</p>}
                <ul className="mt-3 space-y-2.5">
                  {c.vision.measures.map((m, i) => (
                    <li key={i} className="flex items-center gap-3 font-display text-base font-extrabold tracking-tight">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-sun text-ink">
                        <Check className="size-3.5" strokeWidth={3} aria-hidden />
                      </span>
                      {m}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ======================================================== history */}
      <section aria-labelledby="history-heading" className="bg-white py-20 lg:py-28">
        <div className="mx-auto max-w-page px-4 sm:px-6 lg:px-10">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <p data-reveal="up" className="eyebrow">
                {c.history.label}
              </p>
              <h2 id="history-heading" className="mt-4 font-display text-[clamp(2.2rem,1.2rem+4vw,5rem)] font-extrabold uppercase leading-[0.95] tracking-tight">
                <SplitWords>{c.history.heading}</SplitWords>
              </h2>
            </div>
            <p data-reveal="up" className="max-w-md leading-relaxed text-ink-soft lg:col-span-5 lg:justify-self-end">
              {c.history.text}
            </p>
          </div>

          <div className="mt-14 lg:mt-20">
            <HistoryTabs items={history.map((h) => ({ year: h.year, title: h.title, body: h.body, photo: h.photo, caption: h.caption, range: h.range }))} />
          </div>
        </div>
      </section>

      {/* =========================================================== range */}
      <section aria-labelledby="range-heading" className="overflow-x-clip bg-mist py-20 lg:py-28">
        <div className="mx-auto max-w-page px-4 sm:px-6 lg:px-10">
          <p data-reveal="up" className="eyebrow">
            {c.ranges.label}
          </p>
          <h2 id="range-heading" className="mt-4 max-w-4xl font-display text-[clamp(2.2rem,1.2rem+4vw,5rem)] font-extrabold uppercase leading-[0.95] tracking-tight">
            <SplitWords>{c.ranges.heading}</SplitWords>
          </h2>
          <ul className="mt-12 grid gap-4 md:grid-cols-3 md:gap-6 lg:mt-16">
            {c.ranges.items.map(({ name, link: href, note }, ri) => {
              const { src, pos } = RANGE_PHOTOS[ri] ?? RANGE_PHOTOS[0];
              return (
              <li key={name} className="ab-fan" style={{ ["--k" as string]: ri - 1 }}>
                <Link href={href} className="group flex h-full flex-col overflow-hidden rounded-3xl bg-white ring-1 ring-line transition-shadow duration-500 hover:shadow-[0_24px_50px_-28px_rgb(18_22_76/0.35)]">
                  <div className="relative aspect-[4/3] overflow-hidden bg-night md:aspect-[4/5]">
                    {/* unoptimized: these are already-sized HD crops; the optimiser would re-encode them at quality 75. */}
                    <Image src={src} alt="" fill unoptimized sizes="(min-width:768px) 36vw, 90vw" className="hz object-cover" style={{ objectPosition: pos }} />
                  </div>
                  <div className="flex items-end justify-between gap-4 p-6">
                    <div>
                      <p className="font-display text-2xl font-extrabold uppercase tracking-tight">{name}</p>
                      <p className="mt-2 max-w-[22rem] text-sm leading-relaxed text-ink-soft">{note}</p>
                    </div>
                    <ArrowUpRight className="size-6 shrink-0 text-ink transition-transform duration-500 group-hover:rotate-45" aria-hidden />
                  </div>
                </Link>
              </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ======================================================== quality */}
      <section aria-labelledby="quality-heading" className="bg-white py-20 lg:py-28">
        <div className="mx-auto grid max-w-page gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-16 lg:px-10">
          <div data-reveal="clip" className="lg:col-span-6">
            <div className="relative aspect-[4/3] overflow-hidden bg-night lg:aspect-[5/4]">
              <Image src="/spotlight/waist.jpg" alt="Close-up of the waistband, drawcord and stitching on LESPARO track pants" fill sizes="(min-width:1024px) 50vw, 100vw" className="object-cover" style={{ objectPosition: "50% 25%" }} />
            </div>
          </div>
          <div className="lg:col-span-6">
            <p data-reveal="up" className="eyebrow">
              {c.quality.label}
            </p>
            <h2 id="quality-heading" className="mt-4 font-display text-[clamp(2rem,1.2rem+3.4vw,4.4rem)] font-extrabold uppercase leading-[0.95] tracking-tight">
              <SplitWords>{c.quality.headingA}</SplitWords> <SplitWords className="text-ink/45">{c.quality.headingB}</SplitWords>
            </h2>
            <ul data-reveal="stagger" className="mt-8 divide-y divide-ink/15 border-y border-ink/15">
              {c.quality.points.map((q, i) => (
                <li key={q} className="flex gap-4 py-4">
                  <span className="font-display text-sm font-bold tabular-nums text-muted">{String(i + 1).padStart(2, "0")}</span>
                  <span className="leading-snug">{q}</span>
                </li>
              ))}
            </ul>
            <details className="group mt-5 text-sm">
              <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 font-semibold [&::-webkit-details-marker]:hidden">
                <span className="hline">{c.quality.readLabel}</span>
                <ArrowRight className="size-4 transition-transform duration-300 group-open:rotate-90" aria-hidden />
              </summary>
              <div className="mt-3 max-w-prose space-y-3 leading-relaxed text-ink-soft">
                {c.quality.fullA && <p>{c.quality.fullA}</p>}
                {c.quality.fullB && <p>{c.quality.fullB}</p>}
              </div>
            </details>
          </div>
        </div>
      </section>

      {/* ===================================================== trademark */}
      <section id="trademark" aria-labelledby="trademark-heading" className="scroll-mt-24 bg-mist py-20 lg:py-28">
        <div className="mx-auto grid max-w-page gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-16 lg:px-10">
          <div className="lg:col-span-6">
            {/* The registered device mark, unaltered, on a plate that tilts a few degrees toward the pointer. */}
            <Tilt className="relative grid aspect-[4/3] place-items-center overflow-clip bg-white ring-1 ring-line" max={4}>
              <Image src="/lesparo-bird.png" alt="" aria-hidden width={700} height={700} className="pointer-events-none absolute -right-10 top-1/2 h-[130%] w-auto -translate-y-1/2 opacity-[0.06]" />
              <div role="img" aria-label="The LESPARO registered device mark" className="relative flex w-full max-w-md items-center justify-center gap-6">
                <Image src="/lesparo-logo-bird.png" alt="" width={270} height={350} className="h-28 w-auto shrink-0 sm:h-36" />
                <Image src="/lesparo-wordmark.png" alt="" width={700} height={205} className="h-auto w-[62%] min-w-0" />
              </div>
            </Tilt>
          </div>
          <div className="lg:col-span-6">
            <p data-reveal="up" className="eyebrow">
              {c.trademark.label}
            </p>
            <h2 id="trademark-heading" className="mt-4 font-display text-[clamp(2rem,1.2rem+3.4vw,4.4rem)] font-extrabold uppercase leading-[0.95] tracking-tight">
              <SplitWords>{c.trademark.heading}</SplitWords>
            </h2>
            <dl data-reveal="stagger" className="mt-8 divide-y divide-ink/15 border-y border-ink/15">
              {c.trademark.rows.map(({ key: k, value: v }) => (
                <div key={k} className="grid grid-cols-[9rem_1fr] gap-4 py-3 text-[0.95rem]">
                  <dt className="text-muted">{k}</dt>
                  <dd className="font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* ===================================================== visit + close */}
      <section aria-label="Visit or call" className="bg-white py-16 lg:py-24">
        <div className="mx-auto grid max-w-page gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-end lg:gap-16 lg:px-10">
          <div className="lg:col-span-7">
            <p className="eyebrow">{c.visit.label}</p>
            <address className="mt-5 not-italic leading-relaxed text-ink-soft">
              <span className="font-semibold text-ink">{BUSINESS.displayName}</span>
              <br />
              {BUSINESS.address.lines.join(", ")}
              <br />
              {BUSINESS.address.city} – {BUSINESS.address.postcode}, {BUSINESS.address.region}
            </address>
            <p className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
              <a href={`mailto:${BUSINESS.email}`} className="hover:underline">{BUSINESS.email}</a>
            </p>
          </div>
          <div className="flex flex-wrap gap-3 lg:col-span-5 lg:justify-end">
            <Magnetic>
              <ButtonLink href="/shop" size="lg">
                {c.visit.shopLabel} <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
            </Magnetic>
            <ButtonLink href="/wholesale#enquire" size="lg" variant="secondary">
              {c.visit.wholesaleLabel}
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
