import clsx from "clsx";
import Image from "next/image";
import type { ProductImage } from "@/lib/catalogue/queries";
import { featureIcons } from "./feature-icons";
import "./product-features.css";

/** A "Title: text" feature, cut down to its title and first sentence so it reads at a glance. */
function parse(feature: string) {
  const cut = feature.indexOf(": ");
  const title = cut > 0 && cut < 70 ? feature.slice(0, cut) : "";
  const text = (title ? feature.slice(cut + 2) : feature).split(/(?<=[.!?])\s+/)[0];
  return { title: title || text, text: title ? text : "" };
}

/**
 * Zoom for the close-up, so it lands on the garment: lower on the photo for trousers, higher for tops. Shorts sit at very
 * different heights from one photo shoot to the next, so they are zoomed less.
 */
function closeUp(category: string): React.CSSProperties {
  const [scale, origin] = /t-shirt|hoodie|jacket/.test(category) ? [2, "50% 8%"] : /shorts|3-4th/.test(category) ? [1.6, "50% 34%"] : [2, "50% 80%"];
  return { transform: `scale(${scale})`, transformOrigin: origin };
}

/**
 * Icon, title and one line for each feature, in a compact list that sits within the height of a fabric close-up beside it.
 * The close-up is the product's first photo, zoomed in on the garment. On phones it sits above the list.
 */
export function ProductFeatures({ features, image, category, label }: { features: string[]; image?: ProductImage; category: string; label: string }) {
  const icons = featureIcons(features.map((f) => parse(f).title), "size-5");

  return (
    <section aria-labelledby="features-heading" className="mt-8 lg:mt-10">
      <h2 id="features-heading" className="sr-only">
        Features
      </h2>
      <div className={clsx("grid gap-6", image && "lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center lg:gap-10")}>
        {image && (
          <div className="lg:order-2">
            <div data-reveal="clip" className="pf-photo relative mx-auto aspect-square w-full overflow-hidden rounded-3xl bg-[#eceef5] lg:max-w-[min(38rem,calc(100dvh-9rem))]">
              <Image src={image.url} alt="" fill sizes="(min-width: 1024px) 1200px, 200vw" className="object-cover" style={closeUp(category)} />
              <p className="pf-label absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-4 pb-5 pt-16 text-center font-display text-xl font-bold tracking-tight text-white">{label}</p>
            </div>
          </div>
        )}

        <ul className={clsx(!image && "grid gap-x-12 sm:grid-cols-2")}>
          {features.map((f, i) => {
            const { title, text } = parse(f);
            return (
              <li key={f} data-reveal="up" style={{ ["--delay" as string]: `${i * 90}ms` }} className="pf-item flex items-center gap-3.5 border-b border-line py-2.5 last:border-b-0">
                <span className="pf-icon grid size-10 shrink-0 place-items-center rounded-xl bg-indigo text-white">{icons[i]}</span>
                <div className="pf-text min-w-0">
                  <h3 className="font-display text-[1.1rem] font-bold leading-tight tracking-tight text-indigo-deep">{title}</h3>
                  {text && <p className="mt-0.5 text-[0.92rem] leading-snug text-ink-soft">{text}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
