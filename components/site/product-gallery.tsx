"use client";

import clsx from "clsx";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import Image from "next/image";
import { useRef, useState, ViewTransition } from "react";
import type { ProductImage } from "@/lib/catalogue/queries";
import { BirdBlink } from "./bird-blink";
import { ImagePlaceholder } from "./image-placeholder";

/** Warm studio neutral behind the catalogue photos. */
const STAGE = "bg-[#eceef5] rounded-xl";
/**
 * The main photo: portrait. On desktop its width follows the window height (3:4), so the whole garment is in view without
 * scrolling. Sized by width, not height, so the frame can never collapse inside its auto-sized column. The thumbnail
 * column's max height below is the same range multiplied by 4/3.
 */
const FRAME = "aspect-[3/4] w-full lg:w-[clamp(24rem,calc((100dvh-7.5rem)*0.75),min(40rem,44vw))]";
const ARROW = "absolute top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white text-ink shadow-[0_4px_14px_-4px_rgb(18_22_76/0.35)] transition-transform hover:scale-105";

export function ProductGallery({ images, name, productId }: { images: ProductImage[]; name: string; productId: string }) {
  const [active, setActive] = useState(0);
  const [seen, setSeen] = useState([0]);
  const [loaded, setLoaded] = useState<number[]>([]);
  const [zoomed, setZoomed] = useState(false);
  const viewer = useRef<HTMLDialogElement>(null);
  const touchX = useRef<number | null>(null);
  const count = images.length;

  if (!count) {
    return <div className={clsx("relative", FRAME, STAGE)}><ImagePlaceholder label="Photo coming soon" /></div>;
  }

  const show = (n: number) => {
    setSeen((s) => (s.includes(n) ? s : [...s, n]));
    setActive(n);
    setZoomed(false);
  };
  const go = (d: number) => show((active + d + count) % count);
  /** The photo on show and the one either side of it, ready for the arrows. */
  const near = (i: number) => [0, 1, count - 1].includes(Math.abs(i - active));
  const current = images[Math.min(active, count - 1)];
  /** A photo that failed counts as done too, so the bird never blinks for ever. */
  const done = (i: number) => setLoaded((l) => (l.includes(i) ? l : [...l, i]));
  const onKeys = (e: React.KeyboardEvent) => {
    if (count < 2) return;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      go(1);
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      go(-1);
    }
  };
  const swipe = (e: React.TouchEvent) => {
    if (touchX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  };

  return (
    <div className="flex min-w-0 flex-col-reverse gap-3 lg:flex-row lg:gap-4">
      {count > 1 && (
        <ul className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] lg:max-h-[clamp(32rem,calc(100dvh-7.5rem),min(53.33rem,58.66vw))] lg:w-[4.75rem] lg:shrink-0 lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden lg:pb-0 [&::-webkit-scrollbar]:hidden" aria-label={`${name} images`}>
          {images.map((img, i) => (
            <li key={img.url} className="shrink-0">
              <button
                type="button"
                onClick={() => show(i)}
                onKeyDown={onKeys}
                aria-label={`Show image ${i + 1} of ${count}`}
                aria-current={i === active}
                className={clsx("relative block aspect-[3/4] w-16 overflow-hidden border-2 transition-colors duration-300 lg:w-full", STAGE, i === active ? "border-indigo-deep" : "border-transparent hover:border-indigo-200")}
              >
                <Image src={img.url} alt="" fill sizes="80px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <ViewTransition name={`product-${productId}`} share="morph" default="none">
        <div
          className={clsx("relative min-w-0 max-w-full overflow-hidden lg:flex-none", FRAME, STAGE)}
          onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
          onTouchEnd={swipe}
          onKeyDown={onKeys}
        >
          {!loaded.includes(active) && <BirdBlink className="absolute inset-0" />}
          {/* Photos are fetched as they come within one step of view, then stay mounted, so switching is a crossfade. */}
          {images.map((img, i) => (seen.includes(i) || near(i)) && (
            <Image
              key={img.url}
              src={img.url}
              alt={i === active ? img.alt : ""}
              aria-hidden={i !== active}
              fill
              priority={i === 0}
              onLoad={() => done(i)}
              onError={() => done(i)}
              sizes="(min-width: 1024px) 40vw, 100vw"
              className={clsx("object-contain transition-opacity duration-500 ease-[var(--ease-atelier)]", i === active ? "opacity-100" : "opacity-0")}
            />
          ))}
          <button type="button" onClick={() => viewer.current?.showModal()} aria-label="View full screen and zoom" className="absolute inset-0 cursor-zoom-in focus-visible:outline-offset-[-4px]" />
          <span aria-hidden className="pointer-events-none absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-white text-ink shadow-sm">
            <Maximize2 className="size-4" />
          </span>
          {count > 1 && (
            <>
              <button type="button" onClick={() => go(-1)} aria-label="Previous image" className={clsx(ARROW, "left-3")}>
                <ChevronLeft className="size-5" aria-hidden />
              </button>
              <button type="button" onClick={() => go(1)} aria-label="Next image" className={clsx(ARROW, "right-3")}>
                <ChevronRight className="size-5" aria-hidden />
              </button>
              <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/45 px-3 py-1 text-xs font-medium tabular-nums text-white">
                {active + 1} / {count}
              </span>
            </>
          )}
        </div>
      </ViewTransition>

      <dialog
        ref={viewer}
        onClose={() => setZoomed(false)}
        onKeyDown={onKeys}
        aria-label={`${name}, full screen`}
        className={clsx("m-0 h-dvh max-h-none w-dvw max-w-none !rounded-none p-0 text-ink backdrop:bg-black/60", STAGE)}
      >
        <div
          className={clsx("relative h-full w-full overflow-hidden", zoomed ? "cursor-zoom-out" : "cursor-zoom-in")}
          onClick={() => setZoomed((z) => !z)}
          onMouseMove={(e) => {
            if (!zoomed) return;
            const r = e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty("--zx", `${((e.clientX - r.left) / r.width) * 100}%`);
            e.currentTarget.style.setProperty("--zy", `${((e.clientY - r.top) / r.height) * 100}%`);
          }}
        >
          <Image
            key={current.url}
            src={current.url}
            alt={current.alt}
            fill
            sizes="100vw"
           
            className={clsx("cutout object-contain p-6 transition-transform duration-500 ease-[var(--ease-out-soft)] sm:p-10", zoomed ? "scale-[2.2]" : "scale-100")}
            style={{ transformOrigin: "var(--zx, 50%) var(--zy, 50%)" }}
          />
        </div>
        <button type="button" onClick={() => viewer.current?.close()} aria-label="Close" className="absolute right-4 top-4 grid size-11 place-items-center bg-white/90 hover:bg-white">
          <X className="size-5" aria-hidden />
        </button>
        {count > 1 && (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Previous image" className="absolute left-4 top-1/2 grid size-11 -translate-y-1/2 place-items-center bg-white/90 hover:bg-white">
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Next image" className="absolute right-4 top-1/2 grid size-11 -translate-y-1/2 place-items-center bg-white/90 hover:bg-white">
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </>
        )}
        <p className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 text-xs text-ink/60">Click to zoom · {active + 1} / {count}</p>
      </dialog>
    </div>
  );
}
