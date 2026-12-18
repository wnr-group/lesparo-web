import { ArrowRight, Factory, MapPin, Store } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CountUp } from "@/components/site/count-up";
import { whySans } from "@/components/site/why-font";
import { DEFAULT_WHY, type WhyContent } from "@/lib/validation/pages";
import { whyImage } from "@/lib/why-lesparo";

/**
 * The home page preview of the Why choose LESPARO page, in the same soft pastel manner: a pale ground, a bold heading, three
 * highlight cards with a small icon and a dark rounded button to the full page. Figures come from the Why LESPARO page's content;
 * if no production capacity has been entered, that card says what is known (knitted and woven, made in Erode) instead of a number.
 */
const DARK = "#17302a";

const Count = ({ value }: { value: string }) => (/^\d+$/.test(value.replace(/,/g, "")) ? <CountUp value={Number(value.replace(/,/g, ""))} group /> : <>{value}</>);

export function WhyPreview({ content = DEFAULT_WHY }: { content?: WhyContent }) {
  const capacity = content.production.cards[0]?.value ? content.production.cards[0] : null;
  const { count, suffix } = content.showrooms;
  const cards = [
    {
      icon: Factory,
      tint: "#f6e6dc",
      label: "Production capacity",
      big: capacity ? <><Count value={capacity.value} />{capacity.suffix}</> : <>Erode</>,
      sub: capacity ? capacity.unit || "Manufacturing strength" : "Knitted and woven, made in Erode",
    },
    { icon: MapPin, tint: "#e6eee4", label: "South India presence", big: <>4 states</>, sub: "Andhra Pradesh | Tamil Nadu | Kerala | Karnataka" },
    count !== "" && { icon: Store, tint: "#ece6f2", label: "Textile showrooms", big: <><Count value={count} />{suffix}</>, sub: "Trusted retail partners" },
  ].filter(Boolean) as { icon: typeof Factory; tint: string; label: string; big: React.ReactNode; sub: string }[];
  return (
    <section aria-labelledby="why-home-heading" className={`${whySans.className} py-16 lg:py-24`} style={{ color: "#16201c", background: "linear-gradient(180deg, #f8f1f3 0%, #fbf6ee 55%, #eef3ec 100%)" }}>
      <div className="mx-auto grid w-full max-w-page grid-cols-1 items-center gap-12 px-5 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:px-12">
        <div>
          <p data-reveal="up" className="text-[0.78rem] font-semibold uppercase tracking-[0.28em] text-[#16201c]/70">Why LESPARO</p>
          <h2 id="why-home-heading" data-reveal="mask" className="mt-4 text-[clamp(2.2rem,1.3rem+3.2vw,4rem)] font-semibold leading-[1.04] tracking-[-0.02em]">Why Businesses Choose LESPARO</h2>
          <p data-reveal="up" className="mt-5 max-w-lg text-[1.12rem] leading-[1.75] text-[#16201c]/75">Manufacturing strength. Regional reach. Trusted partnerships.</p>
          <ul className="mt-8 grid gap-3">
            {cards.map((c, k) => (
              <li key={c.label} data-reveal="up" style={{ background: c.tint, ["--delay" as string]: `${k * 70}ms` }} className="flex items-center gap-3 rounded-3xl px-4 py-5 sm:gap-5 sm:px-6">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/80 text-[#17302a] shadow-sm">
                  <c.icon className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold uppercase tracking-[0.06em] text-[#16201c]/65 sm:tracking-[0.14em]">{c.label}</p>
                  <p className="text-sm text-[#16201c]/60">{c.sub}</p>
                </div>
                <p className="text-[clamp(1.8rem,1.4rem+1.4vw,2.6rem)] font-semibold leading-none tracking-tight">{c.big}</p>
              </li>
            ))}
          </ul>
          <div data-reveal="up" className="mt-9">
            <Link href="/why-lesparo" className="inline-flex h-14 items-center gap-3 rounded-2xl px-8 text-[0.85rem] font-bold uppercase tracking-[0.14em] text-white shadow-[0_14px_28px_-14px_rgba(23,48,42,0.7)] transition-transform hover:-translate-y-0.5" style={{ background: DARK }}>
              Discover Why LESPARO <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </div>
        <div data-reveal="clip" className="relative mx-auto aspect-[4/5] w-full max-w-lg overflow-hidden rounded-[2.5rem] lg:max-w-none">
          <Image src={whyImage("adventure-sleeveless-t-shirt-mens")} alt="A man in a LESPARO sleeveless T-shirt and shorts" fill sizes="(min-width:1024px) 40vw, 90vw" className="object-cover" style={{ objectPosition: "50% 25%" }} />
        </div>
      </div>
    </section>
  );
}
