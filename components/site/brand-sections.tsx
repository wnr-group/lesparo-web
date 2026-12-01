import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CountUp } from "@/components/site/count-up";
import { Magnetic } from "@/components/site/pointer-fx";
import { SplitWords } from "@/components/site/split-words";
import type { HomeContent } from "@/lib/validation/home-page";

/** The brand line, large, on a light panel beside a studio photograph. */
export function BrandStatement({ data }: { data: HomeContent["statement"] }) {
  return (
    <section aria-labelledby="brand-line" className="mx-auto max-w-page px-4 py-6 sm:px-6 lg:px-10">
      <div className="grid overflow-clip rounded-[1.6rem] bg-mist lg:min-h-[32rem] lg:grid-cols-[1.15fr_0.85fr]">
        <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16 lg:py-16">
          {data.label && <p className="eyebrow">{data.label}</p>}
          <h2 id="brand-line" className="mt-5 font-display text-[clamp(2.4rem,1.2rem+4.6vw,5.4rem)] font-extrabold uppercase leading-[0.95] tracking-tight">
            <SplitWords key={data.heading}>{data.heading}</SplitWords>
          </h2>
          <ul data-reveal="stagger" className="mt-10 space-y-3">
            {data.points.map((t, i) => (
              <li key={t + i} className="flex items-center gap-3 border-t border-ink/15 pt-3 text-lg text-ink-soft">
                <span aria-hidden className="size-2 rounded-full bg-ink" />
                {t}
              </li>
            ))}
          </ul>
          {data.buttonLabel && <Magnetic className="mt-10 w-fit">
          <Link href={data.buttonLink} className="group/btn inline-flex h-12 w-fit items-center gap-2 rounded-full bg-ink px-6 text-sm font-bold text-white transition-[background-color,transform] hover:-translate-y-0.5 hover:bg-indigo-deep">
            {data.buttonLabel} <ArrowRight className="size-4 transition-transform duration-300 group-hover/btn:translate-x-1" aria-hidden />
          </Link>
          </Magnetic>}
        </div>
        <div className="group relative min-h-80 overflow-clip lg:min-h-0">
          {data.image && <Image src={data.image} alt="" fill sizes="(min-width:1024px) 38vw, 100vw" className="scrub-parallax hz object-cover" style={{ objectPosition: data.focus }} />}
        </div>
      </div>
    </section>
  );
}

/** The story in one screen: a tall photograph beside the dates that are on the About page, and a way in to read more. */
export function BrandStory({ data }: { data: HomeContent["story"] }) {
  return (
    <section aria-labelledby="brand-story" className="py-16 lg:py-24">
      <div className="mx-auto grid max-w-page items-center gap-10 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20 lg:px-10">
        <div data-reveal="clip" className="group relative aspect-[4/5] lg:sticky lg:top-32 lg:self-start overflow-clip rounded-[1.6rem] bg-night">
          {data.image && <Image src={data.image} alt="" fill sizes="(min-width:1024px) 42vw, 100vw" className="scrub-parallax hz object-cover" style={{ objectPosition: data.focus }} />}
        </div>
        <div>
          {data.label && <p data-reveal="up" className="eyebrow">
            {data.label}
          </p>}
          <h2 id="brand-story" className="mt-4 font-display text-[clamp(2rem,1.2rem+3.4vw,4.2rem)] font-extrabold uppercase leading-[0.98] tracking-tight">
            <SplitWords key={data.heading}>{data.heading}</SplitWords>
          </h2>
          <p data-reveal="up" className="mt-6 max-w-lg leading-relaxed text-ink-soft">
            {data.text}
          </p>
          <dl data-reveal="stagger" className="mt-10 divide-y divide-line border-y border-line">
            {data.facts.map(({ value, text }, i) => {
              // A figure like "3 states" counts up; anything else is shown as written.
              const [, count, unit] = /^(\d{1,3})\s+(\D+)$/.exec(value) ?? [];
              return (
                <div key={value + i} className="grid grid-cols-[8.5rem_1fr] items-baseline gap-4 py-5">
                  <dt className="font-display text-3xl font-extrabold tabular-nums tracking-tight sm:text-4xl">{count ? <><CountUp value={Number(count)} /> {unit}</> : value}</dt>
                  <dd className="text-ink-soft">{text}</dd>
                </div>
              );
            })}
          </dl>
          {data.buttonLabel && <Magnetic className="mt-8">
          <Link href={data.buttonLink} className="group/btn inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-bold text-white transition-[background-color,transform] hover:-translate-y-0.5 hover:bg-indigo-deep">
            {data.buttonLabel} <ArrowRight className="size-4 transition-transform duration-300 group-hover/btn:translate-x-1" aria-hidden />
          </Link>
          </Magnetic>}
        </div>
      </div>
    </section>
  );
}
