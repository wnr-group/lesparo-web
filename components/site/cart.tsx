"use client";

import clsx from "clsx";
import { Check, Minus, Plus, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { photoKey } from "@/lib/catalogue/product-colours";
import { unitPrice } from "@/lib/catalogue/size-price";
import { formatPrice } from "@/lib/format";
import { useId, useState, useSyncExternalStore } from "react";
import { useChosenColour } from "./product-colours";

/**
 * The retail (B2C) cart. Wholesale buyers use the enquiry list instead (enquiry-list.tsx); the two are
 * deliberately separate. Stored only in this browser. Prices kept here are for display: checkout
 * re-reads every price from the database, so editing localStorage cannot change what is charged.
 */
export type CartLine = { productId: string; slug: string; name: string; image: string | null; size: string | null; colour?: string; price: number; currency: string; quantity: number };

const KEY = "lesparo.cart.v1";
export const MAX_QTY = 20;
const listeners = new Set<() => void>();
let snapshot: CartLine[] = [];
let loaded = false;

type LineKey = Pick<CartLine, "productId" | "size" | "colour">;
const sameLine = (a: LineKey, b: LineKey) => a.productId === b.productId && a.size === b.size && a.colour === b.colour;

function read(): CartLine[] {
  if (!loaded) {
    loaded = true;
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      snapshot = Array.isArray(parsed)
        ? parsed
            .filter((l) => l && typeof l.productId === "string" && typeof l.price === "number" && Number.isInteger(l.quantity) && l.quantity > 0)
            .map((l) => ({ ...l, quantity: Math.min(MAX_QTY, l.quantity) }))
            .slice(0, 30)
        : [];
    } catch {
      snapshot = [];
    }
  }
  return snapshot;
}

function write(next: CartLine[]) {
  snapshot = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable (private mode): the cart still works for this page view.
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

const EMPTY: CartLine[] = [];


export function useCart() {
  const lines = useSyncExternalStore(subscribe, read, () => EMPTY);
  return {
    lines,
    count: lines.reduce((n, l) => n + l.quantity, 0),
    subtotal: lines.reduce((n, l) => n + l.price * l.quantity, 0),
    add: (line: CartLine) => {
      const current = read();
      const i = current.findIndex((l) => sameLine(l, line));
      if (i < 0) write([...current, { ...line, quantity: Math.min(MAX_QTY, line.quantity) }].slice(0, 30));
      else write(current.map((l, j) => (j === i ? { ...l, quantity: Math.min(MAX_QTY, l.quantity + line.quantity), price: line.price } : l)));
    },
    setQuantity: (line: LineKey, quantity: number) =>
      write(read().map((l) => (sameLine(l, line) ? { ...l, quantity: Math.max(1, Math.min(MAX_QTY, quantity)) } : l))),
    remove: (line: LineKey) => write(read().filter((l) => !sameLine(l, line))),
    clear: () => write([]),
  };
}

export function CartLink({ className }: { className?: string }) {
  const { count } = useCart();
  return (
    <Link href="/cart" className={clsx("relative", className)} aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}>
      <ShoppingBag className="size-[1.3rem]" strokeWidth={1.7} aria-hidden />
      {/* The count sits on the top corner of the icon. It is absolutely placed so the header never shifts, and hidden while the cart is empty. */}
      {count > 0 && (
        <span aria-hidden className="absolute -right-1.5 -top-0.5 flex h-[1.15rem] min-w-[1.15rem] items-center justify-center rounded-full bg-sun px-1 text-[0.65rem] font-bold leading-none tabular-nums text-ink shadow-sm ring-2 ring-white">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}

export type BuyableProduct = { id: string; slug: string; name: string; image: string | null; price: number; priceLarge?: number | null; currency: string; sizes: string[]; /** Sizes with no stock left; shown but not selectable. */ soldOutSizes?: string[]; colours?: { name: string; image: string | null }[] };

/** Product page purchase box: size, quantity, Add to cart and Buy now. */
export function RetailPurchase({ product, photos = [] }: { product: BuyableProduct; /** All the product's photos, to show the chosen colour's picture in the cart. */ photos?: { url: string }[] }) {
  const cart = useCart();
  const colour = useChosenColour();
  const router = useRouter();
  const uid = useId();
  const [size, setSize] = useState<string | null>(product.sizes.length === 1 && !product.soldOutSizes?.includes(product.sizes[0]) ? product.sizes[0] : null);
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState("");
  const [justAdded, setJustAdded] = useState(false);

  const line = (): CartLine | null => {
    if (product.sizes.length && !size) {
      setError("Choose a size first.");
      return null;
    }
    setError("");
    return { productId: product.id, slug: product.slug, name: product.name, image: photos.find((i) => photoKey(i.url) === colour?.photos[0])?.url ?? product.image, size, colour: colour?.name, price: unitPrice(product.price, product.priceLarge, size), currency: product.currency, quantity };
  };

  return (
    <div id="buy" className="scroll-mt-28">
      {product.sizes.length > 0 && (
        <fieldset>
          <legend className="flex w-full items-baseline justify-between text-base font-semibold text-indigo-deep">
            <span>
              Size <span className="text-danger">*</span>
            </span>
            {(size || colour) && <span className="text-indigo-deep">{[colour?.name, size].filter(Boolean).join("  |  ")}</span>}
          </legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {product.sizes.map((s) => {
              const soldOut = product.soldOutSizes?.includes(s) ?? false;
              return (
              <label key={s} className="relative">
                <input type="radio" name={`${uid}-size`} value={s} checked={size === s} disabled={soldOut} onChange={() => (setSize(s), setError(""))} className="peer sr-only" />
                <span className={clsx("flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-sand bg-white px-3 text-sm font-semibold transition-[border-color,background-color,color] duration-200 hover:border-indigo-deep peer-checked:border-indigo-deep peer-checked:bg-indigo-deep peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo", soldOut && "!cursor-not-allowed !border-line !bg-paper text-muted line-through hover:!border-line")}>
                  {s}
                </span>
              </label>
              );
            })}
          </div>
        </fieldset>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="mt-5 flex items-center gap-3">
        <div role="group" aria-label="Quantity" className="inline-flex h-12 items-center rounded-md border border-sand bg-white">
          <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity((q) => Math.max(1, q - 1))} className="grid size-12 place-items-center rounded-md transition-colors hover:bg-paper disabled:opacity-40">
            <Minus className="size-4" aria-hidden />
          </button>
          <span aria-live="polite" className="w-8 text-center font-semibold tabular-nums">
            {quantity}
          </span>
          <button type="button" aria-label="Increase quantity" disabled={quantity >= MAX_QTY} onClick={() => setQuantity((q) => Math.min(MAX_QTY, q + 1))} className="grid size-12 place-items-center rounded-md transition-colors hover:bg-paper disabled:opacity-40">
            <Plus className="size-4" aria-hidden />
          </button>
        </div>
        <p className="text-sm text-muted">
          Total <span className="font-display text-lg font-bold tabular-nums text-ink">{formatPrice(unitPrice(product.price, product.priceLarge, size) * quantity, product.currency)}</span>
        </p>
      </div>

      <div className="mt-5 grid max-w-md gap-2.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => {
            const l = line();
            if (!l) return;
            cart.add(l);
            setJustAdded(true);
            window.setTimeout(() => setJustAdded(false), 2200);
          }}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-indigo-deep px-6 text-[0.9rem] font-semibold text-white transition-[background-color,transform] duration-300 hover:bg-indigo active:scale-[0.99]"
        >
          {justAdded ? <Check className="size-4" aria-hidden /> : <ShoppingBag className="size-4" aria-hidden />}
          {justAdded ? "Added to cart" : "Add to cart"}
        </button>
        <button
          type="button"
          onClick={() => {
            const l = line();
            if (!l) return;
            cart.add(l);
            router.push("/checkout");
          }}
          className="inline-flex h-12 items-center justify-center rounded-full border border-ink px-6 text-[0.9rem] font-semibold text-ink transition-[background-color,color,transform] duration-300 hover:bg-ink hover:text-white active:scale-[0.99]"
        >
          Buy now
        </button>
      </div>
      <p className="sr-only" role="status">
        {justAdded ? `${product.name} added to your cart` : ""}
      </p>
    </div>
  );
}
