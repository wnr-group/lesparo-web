"use client";

import clsx from "clsx";
import { useLinkStatus } from "next/link";
import { BirdBlink } from "./bird-blink";

/** Goes inside a product's <Link>: from the click until the product page opens, the blinking bird covers the clicked photo. */
export function PhotoPending({ className }: { className?: string }) {
  const { pending } = useLinkStatus();
  return pending ? <BirdBlink className={clsx("absolute bg-white/70", className)} /> : null;
}
