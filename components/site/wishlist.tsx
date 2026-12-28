"use client";

import clsx from "clsx";
import { Heart } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";

/** The wishlist: the slugs of saved products, newest first, kept only in this browser (like the cart). */
const KEY = "lesparo.wishlist.v1";
export const MAX_WISHLIST = 60;
const EMPTY: string[] = [];
const listeners = new Set<() => void>();
let snapshot: string[] | null = null;

function read(): string[] {
  if (!snapshot) {
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      snapshot = Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === "string").slice(0, MAX_WISHLIST) : [];
    } catch {
      snapshot = [];
    }
  }
  return snapshot;
}

function write(next: string[]) {
  snapshot = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable (private mode): the list still works for this page view.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      snapshot = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useWishlist() {
  const slugs = useSyncExternalStore(subscribe, read, () => EMPTY);
  return {
    slugs,
    toggle: (slug: string) => write(read().includes(slug) ? read().filter((s) => s !== slug) : [slug, ...read()].slice(0, MAX_WISHLIST)),
    /** Drops saved products that are no longer sold. */
    keep: (live: string[], asked: string[]) => write(read().filter((s) => live.includes(s) || !asked.includes(s))),
  };
}

/** The heart on a product: filled once saved. */
export function WishlistButton({ slug, name, className }: { slug: string; name: string; className?: string }) {
  const { slugs, toggle } = useWishlist();
  const saved = slugs.includes(slug);
  return (
    <button type="button" onClick={() => toggle(slug)} aria-pressed={saved} aria-label={`Save ${name} to wishlist`} title={saved ? "Remove from wishlist" : "Add to wishlist"} className={clsx("grid size-8 shrink-0 place-items-center rounded-full bg-white shadow-[0_4px_12px_-4px_rgb(0_0_0/0.35)] transition-transform hover:scale-110 active:scale-90", className)}>
      <Heart className={clsx("size-[1.25rem]", saved ? "fill-[#e10613] text-[#e10613]" : "text-black")} strokeWidth={2} aria-hidden />
    </button>
  );
}

export function WishlistLink({ className }: { className?: string }) {
  const { slugs } = useWishlist();
  const count = slugs.length;
  return (
    <Link href="/wishlist" className={clsx("relative", className)} aria-label={`Wishlist, ${count} item${count === 1 ? "" : "s"}`}>
      <Heart className="size-[1.3rem] text-black" strokeWidth={1.7} aria-hidden />
      {count > 0 && (
        <span aria-hidden className="absolute -right-1 -top-0.5 flex h-[1.15rem] min-w-[1.15rem] items-center justify-center rounded-full bg-[#e10613] px-1 text-[0.65rem] font-bold leading-none tabular-nums text-white shadow-sm ring-2 ring-white">
          {count}
        </span>
      )}
    </Link>
  );
}
