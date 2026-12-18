import { ArrowRight, ArrowUpRight, CalendarDays, Factory, History, MapPin } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { CountUp } from "@/components/site/count-up";
import { whySans } from "@/components/site/why-font";
import type { WhyContent } from "@/lib/validation/pages";
import { WHY_CATEGORIES, whyImage } from "@/lib/why-lesparo";

/**
 * Why choose LESPARO, in the calm "Why choose us" manner of a wellness-brand page: a soft pastel ground, a small spaced eyebrow, a bold
 * geometric heading, a short paragraph, a pull-quote in a pale box with a dark rule, a dark rounded button, and numbered cards with a
 * small icon on the right. Seven parts for textile showroom owners: capacity, South India, 5,000+ showrooms, the range, heritage,
 * quality and partnership. The words and figures are edited in the admin under "Why LESPARO page": a figure left empty is not shown. Garment photographs are LESPARO's own; the yarn and history pictures are stock illustrations and are
 * captioned so. No certifications, testimonials, showroom names or delivery times are claimed.
 */
const DARK = "#17302a";
const INKTEXT = "#16201c";
const TINTS = ["#f6e6dc", "#e6eee4", "#ece6f2", "#f3ead9"];
const shell = "mx-auto w-full max-w-page px-5 sm:px-8 lg:px-12";

function Eyebrow({ children }: { children: string }) {
  return (
    <p data-reveal="up" className="text-[0.78rem] font-semibold uppercase tracking-[0.28em] text-[#16201c]/70">
      {children}
    </p>
  );
}

function Heading({ id, as: Tag = "h2", children }: { id: string; as?: "h1" | "h2"; children: ReactNode }) {
  return (
    <Tag id={id} data-reveal="mask" className="mt-4 text-[clamp(2.3rem,1.4rem+3.4vw,4.4rem)] font-semibold leading-[1.04] tracking-[-0.02em]" style={{ color: INKTEXT }}>
      {children}
    </Tag>
  );
}

function Lead({ children }: { children: ReactNode }) {
  return (
    <p data-reveal="up" className="mt-6 max-w-xl text-[1.12rem] leading-[1.75] text-[#16201c]/75">
      {children}
    </p>
  );
}

/** A pull-quote in a pale box with a dark rule down its left edge. */
function Quote({ children }: { children: ReactNode }) {
  return (
    <blockquote data-reveal="up" className="mt-8 max-w-xl rounded-r-2xl border-l-4 bg-[#16201c]/[0.05] px-7 py-6 text-[1.2rem] italic leading-relaxed" style={{ borderColor: DARK, color: INKTEXT }}>
      &ldquo;{children}&rdquo;
    </blockquote>
  );
}

function DarkButton({ href, children, ghost = false }: { href: string; children: ReactNode; ghost?: boolean }) {
  return (
    <Link href={href} className={`inline-flex h-14 items-center gap-3 rounded-2xl px-8 text-[0.85rem] font-bold uppercase tracking-[0.14em] shadow-[0_14px_28px_-14px_rgba(23,48,42,0.7)] transition-transform duration-300 hover:-translate-y-0.5 ${ghost ? "bg-white/70 ring-1 ring-[#17302a]/25" : "text-white"}`} style={ghost ? { color: DARK } : { background: DARK }}>
      {children}
    </Link>
  );
}

/** A numbered card: small icon square, a numbered title, a line of text. */
function NumCard({ n, icon: Icon, title, text, tint, big }: { n: number; icon: LucideIcon; title: string; text?: string; tint: string; big?: ReactNode }) {
  return (
    <li data-reveal="up" style={{ ["--delay" as string]: `${n * 70}ms`, background: tint }} className="rounded-3xl p-6 sm:p-7">
      <div className="flex items-center gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/80 text-[#17302a] shadow-sm">
          <Icon className="size-5" aria-hidden />
        </span>
        <h3 className="text-[1.25rem] font-semibold tracking-tight">
          {n}. {title}
        </h3>
      </div>
      {big && <div className="mt-5">{big}</div>}
      {text && <p className="mt-4 leading-relaxed text-[#16201c]/70">{text}</p>}
    </li>
  );
}

/** A figure: a plain number counts up, anything else ("12 lakh") shows as written. */
function Count({ value }: { value: string }) {
  const digits = value.replace(/,/g, "");
  return /^\d+$/.test(digits) ? <CountUp value={Number(digits)} group /> : <>{value}</>;
}

function Figure({ value, suffix, unit }: { value: string; suffix: string; unit: string }) {
  return (
    <p className="text-[clamp(2.6rem,2rem+2vw,3.8rem)] font-semibold leading-none tracking-tight">
      <Count value={value} />
      {suffix}
      {unit && <span className="ml-2 text-base font-medium opacity-60">{unit}</span>}
    </p>
  );
}

function Photo({ src, alt, pos, className = "", sizes = "(min-width:1024px) 45vw, 100vw", priority = false }: { src: string; alt: string; pos?: string; className?: string; sizes?: string; priority?: boolean }) {
  return (
    <div className={`relative overflow-hidden rounded-[2rem] bg-[#16201c]/5 ${className}`}>
      <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="object-cover" style={{ objectPosition: pos }} />
    </div>
  );
}

const CARD_ICONS = [Factory, CalendarDays, History];

export function WhyStory({ content, published }: { content: WhyContent; published: string[] }) {
  const { hero, production, reach, showrooms, range, cta } = content;
  const gallery = WHY_CATEGORIES.map((c, i) => ({ ...c, ...range.items[i] })).filter((c) => published.includes(c.slug));
  const span = ["lg:col-span-5 lg:row-span-2", "lg:col-span-4", "lg:col-span-3", "lg:col-span-3", "lg:col-span-4", "lg:col-span-5"];
  return (
    <div className={`${whySans.className} overflow-clip`} style={{ color: INKTEXT, background: "linear-gradient(180deg, #f8f1f3 0%, #fbf6ee 22%, #eef3ec 52%, #f6eee6 78%, #f1ecf5 100%)" }}>
      {/* hero */}
      <section aria-labelledby="why-heading" className="py-14 lg:py-24">
        <div className={`${shell} grid items-center gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16`}>
          <div>
            <Eyebrow>{hero.eyebrow}</Eyebrow>
            <Heading id="why-heading" as="h1">
              {hero.heading}
            </Heading>
            <Lead>{hero.text}</Lead>
            {hero.quote && <Quote>{hero.quote}</Quote>}
            <div data-reveal="up" className="mt-9">
              <DarkButton href="#production">
                {hero.buttonLabel} <ArrowRight className="size-4" aria-hidden />
              </DarkButton>
            </div>
          </div>
          <div data-reveal="clip" className="grid grid-cols-5 gap-4">
            <Photo src="/looks/pink-zip-tee.jpg" alt="A man in a LESPARO pink zip T-shirt" pos="50% 25%" priority sizes="(min-width:1024px) 30vw, 60vw" className="col-span-3 h-[26rem] sm:h-[34rem]" />
            <div className="col-span-2 grid gap-4">
              <Photo src={whyImage("alpha-with-out-zip-without-print")} alt="A man in a blue LESPARO zip hoodie" pos="50% 25%" sizes="(min-width:1024px) 20vw, 40vw" className="h-[12.5rem] sm:h-[16.5rem]" />
              <Photo src={whyImage("titanium-with-print")} alt="A man in a grey LESPARO T-shirt" pos="50% 30%" sizes="(min-width:1024px) 20vw, 40vw" className="h-[12.5rem] sm:h-[16.5rem]" />
            </div>
          </div>
        </div>
      </section>

      {/* 01 production */}
      <section id="production" aria-labelledby="production-heading" className="scroll-mt-24 py-14 lg:py-24">
        <div className={`${shell} grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16`}>
          <div>
            <Eyebrow>{production.eyebrow}</Eyebrow>
            <Heading id="production-heading">{production.heading}</Heading>
            <Lead>{production.text}</Lead>
            {production.quote && <Quote>{production.quote}</Quote>}
          </div>
          <ol className="grid gap-4">
            {/* The two capacity cards show their note only until a figure is entered. */}
            {production.cards.map((c, k) => (
              <NumCard key={k} n={k + 1} icon={CARD_ICONS[k] ?? Factory} title={c.title} tint={TINTS[k]} big={c.value ? <Figure value={c.value} suffix={c.suffix} unit={c.unit} /> : undefined} text={k === 2 || !c.value ? c.note : undefined} />
            ))}
          </ol>
        </div>
      </section>

      {/* 02 south india: three state cards */}
      <section aria-labelledby="reach-heading" className="py-14 lg:py-24">
        <div className={shell}>
          <div className="grid items-end gap-6 lg:grid-cols-[1.1fr_1fr]">
            <div>
              <Eyebrow>{reach.eyebrow}</Eyebrow>
              <Heading id="reach-heading">{reach.heading}</Heading>
            </div>
            <Lead>{reach.text}</Lead>
          </div>
          <ol className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {reach.states.map((st, k) => (
              <NumCard key={k} n={k + 1} icon={MapPin} title={st.title} tint={TINTS[k]} text={st.text} />
            ))}
          </ol>
          {reach.quote && <Quote>{reach.quote}</Quote>}
        </div>
      </section>

      {/* 03 five thousand showrooms */}
      {showrooms.count && (
        <section aria-labelledby="showrooms-heading" className="py-14 lg:py-24">
          <div className={`${shell} grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16`}>
            <div>
              <Eyebrow>{showrooms.eyebrow}</Eyebrow>
              <Heading id="showrooms-heading">{showrooms.heading}</Heading>
              <p aria-hidden className="mt-6 text-[clamp(5rem,2.5rem+11vw,11rem)] font-semibold leading-[0.88] tracking-[-0.04em]" style={{ color: DARK }}>
                <Count value={showrooms.count} />
                {showrooms.suffix}
              </p>
              <Lead>{showrooms.text}</Lead>
            {showrooms.quote && <Quote>{showrooms.quote}</Quote>}
            </div>
            <div>
              <Photo src={whyImage("agniq-mens-track")} alt="A man in a white tee and LESPARO track pants" pos="50% 30%" className="aspect-[4/5] shadow-[0_40px_70px_-40px_rgba(23,48,42,0.7)]" />
            </div>
          </div>
        </section>
      )}

      {/* 04 product variety */}
      <section aria-labelledby="range-heading" className="py-14 lg:py-24">
        <div className={shell}>
          <div className="grid items-end gap-6 lg:grid-cols-[1.1fr_1fr]">
            <div>
              <Eyebrow>{range.eyebrow}</Eyebrow>
              <Heading id="range-heading">{range.heading}</Heading>
            </div>
            <Lead>{range.text}</Lead>
          </div>
          <ul data-reveal="stagger" className="mt-12 grid grid-cols-2 gap-4 lg:auto-rows-[15rem] lg:grid-cols-12">
            {gallery.map((c, k) => (
              <li key={c.slug} className={`${span[k] ?? "lg:col-span-4"} min-h-[14rem]`}>
                <Link href={`/collections/${c.slug}`} className="group relative block size-full overflow-hidden rounded-[1.75rem]" style={{ background: TINTS[k % 4] }}>
                  <Image src={c.src} alt="" fill sizes="(min-width:1024px) 34vw, 50vw" className="object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.05]" style={{ objectPosition: c.pos }} />
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#16201c]/75 via-transparent to-transparent" />
                  <span className="absolute inset-x-5 bottom-5 flex items-end justify-between text-white">
                    <span>
                      <span className="block text-[clamp(1.2rem,1rem+0.8vw,1.7rem)] font-semibold leading-none">{c.name}</span>
                      <span className="mt-1.5 block translate-y-1 text-sm opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-85">{c.note}</span>
                    </span>
                    <ArrowUpRight className="size-5 shrink-0 transition-transform duration-500 group-hover:-translate-y-1 group-hover:translate-x-1" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {range.quote && <Quote>{range.quote}</Quote>}
        </div>
      </section>

      {/* 07 partnership */}
      <section aria-labelledby="cta-heading" className="py-14 lg:py-24">
        <div className={shell}>
          <div className="relative isolate grid items-center overflow-clip rounded-[2.5rem] text-white lg:grid-cols-[1.2fr_1fr]" style={{ background: DARK }}>
            <div className="p-8 sm:p-12 lg:p-16">
              <p data-reveal="up" className="text-[0.78rem] font-semibold uppercase tracking-[0.28em] text-white/70">{cta.eyebrow}</p>
              <h2 id="cta-heading" data-reveal="mask" className="mt-4 text-[clamp(2.2rem,1.3rem+3.4vw,4.2rem)] font-semibold leading-[1.04] tracking-[-0.02em]">
                {cta.heading}
              </h2>
              <p data-reveal="up" className="mt-5 max-w-md text-[1.08rem] leading-relaxed text-white/75">{cta.text}</p>
              <div data-reveal="up" className="mt-9 flex flex-wrap gap-3">
                <Link href="/wholesale" className="inline-flex h-14 items-center gap-3 rounded-2xl bg-white px-7 text-[0.82rem] font-bold uppercase tracking-[0.12em] transition-transform hover:-translate-y-0.5" style={{ color: DARK }}>
                  {cta.primaryLabel} <ArrowRight className="size-4" aria-hidden />
                </Link>
                <Link href="/wholesale#enquire" className="inline-flex h-14 items-center rounded-2xl px-7 text-[0.82rem] font-bold uppercase tracking-[0.12em] ring-1 ring-white/45 transition-colors hover:bg-white/10">
                  {cta.partnerLabel}
                </Link>
                <Link href="/wholesale#enquire" className="inline-flex h-14 items-center rounded-2xl px-7 text-[0.82rem] font-bold uppercase tracking-[0.12em] ring-1 ring-white/45 transition-colors hover:bg-white/10">
                  {cta.enquiryLabel}
                </Link>
              </div>
            </div>
            <div className="relative h-72 lg:h-full lg:min-h-[26rem]">
              <Image src={whyImage("hyper-sleeveless-t-shirt-mens")} alt="A man in a light blue LESPARO sleeveless T-shirt" fill sizes="(min-width:1024px) 40vw, 100vw" className="object-cover" style={{ objectPosition: "50% 25%" }} />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
