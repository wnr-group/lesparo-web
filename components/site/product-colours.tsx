"use client";

import clsx from "clsx";
import { Check } from "lucide-react";
import Image from "next/image";
import { createContext, useContext, useState, type ComponentProps } from "react";
import { photoKey, type ProductColour } from "@/lib/catalogue/product-colours";
import type { ProductImage } from "@/lib/catalogue/queries";
import { ProductGallery } from "./product-gallery";

type Choice = { colours: ProductColour[]; selected: number; select: (n: number) => void; size: string | null; setSize: (size: string) => void };
const ColourContext = createContext<Choice>({ colours: [], selected: 0, select: () => {}, size: null, setSize: () => {} });

/** The photos of one colour, in the order the colour lists them. */
const photosOf = (images: ProductImage[], colour: ProductColour) =>
  colour.photos.flatMap((key) => images.filter((i) => photoKey(i.url) === key));

/** Holds the chosen colour and size, so the gallery, the purchase box and the enquiry buttons stay in step. */
export function ColourProvider({ colours, initialSize = null, children }: { colours: ProductColour[]; /** Set when there is only one size to choose. */ initialSize?: string | null; children: React.ReactNode }) {
  const [selected, select] = useState(0);
  const [size, setSize] = useState(initialSize);
  return <ColourContext value={{ colours, selected, select, size, setSize }}>{children}</ColourContext>;
}

/** The size picked on this product page. */
export function useChosenSize() {
  const { size, setSize } = useContext(ColourContext);
  return [size, setSize] as const;
}

/** The colour picked on this product page, if the product has colours. */
export function useChosenColour(): ProductColour | undefined {
  const { colours, selected } = useContext(ColourContext);
  return colours[selected];
}

/** The product gallery, showing the chosen colour's photos. A product without colours shows all of them. */
export function ColourGallery(props: ComponentProps<typeof ProductGallery>) {
  const { colours, selected } = useContext(ColourContext);
  const own = colours[selected]?.photos ?? [];
  // A photo not given to any colour (one just uploaded, say) stays visible whatever is chosen.
  const taken = new Set(colours.flatMap((c) => c.photos));
  const shown = props.images.filter((i) => own.includes(photoKey(i.url)) || !taken.has(photoKey(i.url)));
  return <ProductGallery key={selected} {...props} images={own.length ? shown : props.images} />;
}

const SWATCH = "relative block cursor-pointer rounded-lg border-2 border-line transition-colors hover:border-indigo-200 peer-checked:border-[#f97316] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo";

/** One photo swatch per colour. Every colour stays in view; the chosen one is outlined and ticked. */
export function ColourPicker({ images }: { images: ProductImage[] }) {
  const { colours, selected, select } = useContext(ColourContext);
  const swatches = colours.map((c, n) => ({ name: c.name, n, src: photosOf(images, c)[0]?.url }));
  if (!swatches.length) return null;
  return (
    <fieldset className="mt-6 border-t border-line pt-5">
      <legend className="sr-only">Colour</legend>
      <p aria-hidden className="text-base font-semibold text-indigo-deep">
        Colour: <span className="font-bold text-ink">{colours[selected]?.name}</span>
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        {swatches.map((s) => (
          <label key={s.name} title={s.name} className="relative">
            <input type="radio" name="colour" value={s.name} checked={selected === s.n} onChange={() => select(s.n)} className="peer sr-only" />
            {s.src ? (
              <>
                <span className={`h-24 w-[4.5rem] overflow-hidden bg-[#eceef5] ${SWATCH}`}>
                  <Image src={s.src} alt="" fill sizes="72px" className="object-cover" />
                </span>
                <span className="sr-only">{s.name}</span>
              </>
            ) : (
              // A colour with no photo is chosen by its name.
              <span className={`px-4 py-2.5 text-sm font-medium text-ink ${SWATCH}`}>{s.name}</span>
            )}
            <span aria-hidden className={clsx("pointer-events-none absolute -right-1.5 -top-1.5 size-5 place-items-center rounded-full bg-[#f97316] text-white ring-2 ring-white", selected === s.n ? "grid" : "hidden")}>
              <Check className="size-3" strokeWidth={3.5} />
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
