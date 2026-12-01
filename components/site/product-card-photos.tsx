"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { ProductImage } from "@/lib/catalogue/queries";

const PHOTO = "object-cover object-center transition-[opacity,transform] duration-700 ease-[var(--ease-out-soft)] group-hover:scale-[1.04]";

/**
 * A catalogue tile's photos. The second one is shown on hover, so it is only fetched once the pointer or keyboard focus reaches
 * the card: a page of tiles loads half as many pictures. The first stays in place until the second has arrived.
 */
export function ProductCardPhotos({ primary, secondary, sizes, priority }: { primary: ProductImage; secondary?: ProductImage; sizes: string; priority: boolean }) {
  const [wanted, setWanted] = useState(false);
  const [ready, setReady] = useState(false);
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const card = marker.current?.closest("article");
    if (!card) return;
    const want = () => setWanted(true);
    card.addEventListener("pointerenter", want, { once: true });
    card.addEventListener("focusin", want, { once: true });
    return () => {
      card.removeEventListener("pointerenter", want);
      card.removeEventListener("focusin", want);
    };
  }, []);

  return (
    <>
      <span ref={marker} hidden />
      <Image src={primary.url} alt={primary.alt} fill priority={priority} sizes={sizes} className={`${PHOTO} ${ready ? "group-hover:opacity-0" : ""}`} />
      {secondary && wanted && <Image src={secondary.url} alt="" aria-hidden fill sizes={sizes} onLoad={() => setReady(true)} className={`${PHOTO} opacity-0 ${ready ? "group-hover:opacity-100" : ""}`} />}
    </>
  );
}
