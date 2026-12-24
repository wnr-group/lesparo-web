"use client";

import { ArrowRight, Check, ClipboardPlus, Plus } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import clsx from "clsx";
import { useChosenColour, useChosenSize } from "./product-colours";

/**
 * The wholesale "enquiry list": the quote-led equivalent of a cart. Buyers collect
 * products while browsing; the enquiry form starts with them pre-filled. Stored only in
 * this browser (it is a convenience, not an order) and validated again on submission.
 */
export type ListedProduct = { id: string; slug: string; name: string; colour?: string; size?: string };

/** The same product in another colour or size is a line of its own. */
const same = (a: ListedProduct, b: ListedProduct) => a.id === b.id && a.colour === b.colour && a.size === b.size;

const KEY = "lesparo.enquiry-list.v1";
const listeners = new Set<() => void>();
let snapshot: ListedProduct[] = [];
let loaded = false;

function read(): ListedProduct[] {
  if (!loaded) {
    loaded = true;
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      snapshot = Array.isArray(parsed) ? parsed.filter((p) => p && typeof p.id === "string").slice(0, 20) : [];
    } catch {
      snapshot = [];
    }
  }
  return snapshot;
}

function write(next: ListedProduct[]) {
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
      loaded = false;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const EMPTY: ListedProduct[] = [];

/** Current list straight from storage (useful in effects that run before hydration settles). */
export function readEnquiryList(): ListedProduct[] {
  return read();
}

export function useEnquiryList() {
  const items = useSyncExternalStore(subscribe, read, () => EMPTY);
  return {
    items,
    has: (p: ListedProduct) => items.some((i) => same(i, p)),
    // Choosing a size completes a line added before one was chosen, rather than adding a second.
    add: (p: ListedProduct) => !items.some((i) => same(i, p)) && write([...items.filter((i) => !(p.size && !i.size && i.id === p.id && i.colour === p.colour)), p].slice(0, 20)),
    remove: (p: ListedProduct) => write(items.filter((i) => !same(i, p))),
    clear: () => write([]),
  };
}

/** Opens the enquiry form with this product, in the colour and size chosen on its page. */
export function EnquireNowLink({ slug }: { slug: string }) {
  const colour = useChosenColour()?.name;
  const [size] = useChosenSize();
  const query = new URLSearchParams({ product: slug, ...(colour && { colour }), ...(size && { size }) });
  return (
    <Link
      href={`/wholesale?${query}#enquire`}
      className="group/e inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ink px-5 text-[0.85rem] font-semibold text-white transition-colors duration-300 hover:bg-indigo"
    >
      Enquire now <ArrowRight className="size-4 transition-transform duration-300 group-hover/e:translate-x-1" aria-hidden />
    </Link>
  );
}

export function AddToEnquiryButton({ product: base, variant = "full" }: { product: ListedProduct; variant?: "full" | "compact" | "flat" | "icon" }) {
  const list = useEnquiryList();
  const colour = useChosenColour()?.name;
  const [size] = useChosenSize();
  const product = { ...base, colour, size: size ?? undefined };
  const added = list.has(product);
  return (
    <button
      type="button"
      onClick={() => (added ? list.remove(product) : list.add(product))}
      aria-pressed={added}
      title={variant === "icon" ? (added ? "In your enquiry" : "Add to enquiry") : undefined}
      className={clsx(
        "inline-flex items-center justify-center gap-2 font-semibold transition-colors duration-300",
        variant !== "flat" && variant !== "icon" && "rounded-full",
        variant === "icon"
          ? "size-9 rounded-full bg-white text-ink shadow-[0_6px_16px_-6px_rgb(18_22_76/0.45)] ring-1 ring-line hover:bg-indigo hover:text-white"
          : variant === "flat"
          ? "h-12 w-full rounded-full border border-ink/20 px-5 text-[0.88rem] hover:border-ink hover:bg-ink hover:text-white"
          : variant === "full"
          ? "h-13 w-full border border-ink/15 px-6 text-[0.9rem] hover:border-ink hover:bg-ink hover:text-white"
          : "h-9 w-full bg-white/95 px-3 text-[0.78rem] text-ink shadow-[0_8px_20px_-8px_rgb(18_22_76/0.35)] ring-1 ring-line backdrop-blur hover:bg-indigo hover:text-white",
        added && variant !== "icon" && "border-indigo !bg-indigo-soft text-indigo hover:!bg-indigo hover:text-white",
        added && variant === "icon" && "!bg-indigo !text-white",
      )}
    >
      {added ? <Check className="size-4" aria-hidden /> : variant === "compact" || variant === "icon" ? <ClipboardPlus className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
      {variant === "icon" ? <span className="sr-only">{added ? "Remove from your enquiry" : "Add to enquiry"}</span> : added ? "In your enquiry" : variant === "full" ? "Add to enquiry list" : "Add to enquiry"}
    </button>
  );
}

export function EnquiryListLink({ className }: { className?: string }) {
  const { items } = useEnquiryList();
  return (
    <Link href="/wholesale#enquire" className={className}>
      Enquiry
      {/* Fixed-width counter so the header never shifts when the count changes. */}
      <span
        className={clsx(
          "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[0.7rem] tabular-nums transition-colors",
          items.length ? "bg-sun font-bold text-ink" : "bg-white/15 text-white/80",
        )}
        aria-label={`${items.length} products in your enquiry list`}
      >
        {items.length}
      </span>
    </Link>
  );
}
