import clsx from "clsx";
import Image from "next/image";
import type { ProductImage } from "@/lib/catalogue/queries";
import { featureIcons } from "./feature-icons";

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
 * Icon, title and one line for each feature, scrolling past a fabric close-up that stays on screen. The close-up is the
 * product's first photo, zoomed in on the garment. On phones it sits above the list.
 */
export function ProductFeatures({ features, image, category, label }: { features: string[]; image?: ProductImage; category: string; label: string }) {
  const icons = featureIcons(features.map((f) => parse(f).title), "size-6 lg:size-7");

  return (
    <section aria-labelledby="features-heading" className="mt-16 lg:mt-24">
      <h2 id="features-heading" className="sr-only">
        Features
      </h2>
      <div className={clsx("grid gap-6", image && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-10")}>
        {image && (
          <div className="lg:order-2 lg:sticky lg:top-32 lg:self-start">
            <div className="relative mx-auto aspect-square w-full overflow-hidden rounded-3xl bg-[#eceef5] lg:max-w-[min(44rem,calc(100dvh-9rem))]">
              <Image src={image.url} alt="" fill sizes="(min-width: 1024px) 1200px, 200vw" className="object-cover" style={closeUp(category)} />
              <p className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-4 pb-5 pt-20 text-center font-display text-2xl font-bold tracking-tight text-white">{label}</p>
            </div>
          </div>
        )}

        <ul className={clsx(!image && "grid gap-x-12 sm:grid-cols-2")}>
          {features.map((f, i) => {
            const { title, text } = parse(f);
            return (
              <li key={f} data-reveal="up" className={clsx("border-b border-line py-6 last:border-b-0", image && "lg:flex lg:min-h-[16rem] lg:flex-col lg:justify-center lg:border-b-0")}>
                <h3 className="flex items-center gap-4 font-display text-[clamp(1.3rem,1rem+1.2vw,2rem)] font-bold leading-tight tracking-tight text-indigo-deep">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-indigo text-white lg:size-14">{icons[i]}</span>
                  {title}
                </h3>
                {text && <p className="mt-3 max-w-md text-[clamp(1rem,0.9rem+0.4vw,1.3rem)] leading-relaxed text-ink">{text}</p>}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
