"use client";

import clsx from "clsx";
import { Check, ShoppingBag, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { unitPrice } from "@/lib/catalogue/size-price";
import { formatPrice } from "@/lib/format";
import { useCart, type BuyableProduct } from "./cart";

/**
 * "Add to cart" on a product card: a round bag button. One click puts the product in the cart. With several sizes it goes in
 * as the first one in stock, and a side panel opens to say so and to swap the size.
 */
export function QuickAddButton({ product }: { product: BuyableProduct }) {
  const cart = useCart();
  /** The size just added while the panel is open. */
  const [added, setAdded] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const colours = product.colours ?? [];
  const [colour, setColour] = useState(colours[0]);
  const several = product.sizes.length > 1 || colours.length > 1;

  const line = (size: string | null, chosen = colour) => ({ productId: product.id, slug: product.slug, name: product.name, image: chosen?.image ?? product.image, size, colour: chosen?.name, price: unitPrice(product.price, product.priceLarge, size), currency: product.currency, quantity: 1 });
  const addNow = () => {
    const size = product.sizes.find((s) => !product.soldOutSizes?.includes(s)) ?? null;
    if (product.sizes.length && size === null) return;
    cart.add(line(size));
    if (several) return setAdded(size ?? "");
    setDone(true);
    window.setTimeout(() => setDone(false), 1800);
  };
  /** Takes back the one just added and adds the chosen size instead, leaving any earlier ones in the cart. */
  const swap = (size: string, chosen = colour) => {
    if (added === null || (size === added && chosen?.name === colour?.name)) return;
    const old = { productId: product.id, size: added || null, colour: colour?.name };
    const quantity = cart.lines.find((l) => l.productId === old.productId && l.size === old.size && l.colour === old.colour)?.quantity ?? 0;
    if (quantity > 1) cart.setQuantity(old, quantity - 1);
    else cart.remove(old);
    cart.add(line(size || null, chosen));
    setAdded(size);
    setColour(chosen);
  };

  return (
    <>
      <button
        type="button"
        aria-label={`Add ${product.name} to cart`}
        aria-haspopup={several ? "dialog" : undefined}
        onClick={addNow}
        title="Add to cart"
        className="grid size-9 place-items-center rounded-full bg-white text-ink shadow-[0_6px_16px_-6px_rgb(18_22_76/0.45)] ring-1 ring-line transition-colors hover:bg-indigo hover:text-white"
      >
        {done ? <Check className="size-4" aria-hidden /> : <ShoppingBag className="size-4" aria-hidden />}
      </button>
      <span role="status" className="sr-only">
        {done ? `${product.name} added to your cart` : ""}
      </span>
      {added !== null && <SizePanel product={product} size={added} onSize={(s) => swap(s)} colour={colour} onColour={(c) => swap(added, c)} onClose={() => setAdded(null)} />}
    </>
  );
}

/** A panel from the right (from the bottom on phones) confirming what went into the cart, with the other sizes to swap to. */
type Colour = NonNullable<BuyableProduct["colours"]>[number];
function SizePanel({ product, size, onSize, colour, onColour, onClose }: { product: BuyableProduct; size: string; onSize: (size: string) => void; colour?: Colour; onColour: (colour: Colour) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const soldOut = (s: string) => product.soldOutSizes?.includes(s) ?? false;

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const close = () => dialog.current?.close();
  const secondary = "inline-flex h-12 flex-1 items-center justify-center rounded-full border border-indigo-deep text-[0.86rem] font-semibold text-indigo-deep transition-colors hover:bg-indigo-deep hover:text-white";
  const primary = "inline-flex h-12 flex-1 items-center justify-center rounded-full bg-indigo-deep text-[0.86rem] font-semibold text-white transition-colors hover:bg-indigo";

  // On the page body, so no card transform or clipping can touch it.
  return createPortal(
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && close()}
      aria-label={`${product.name} added to your cart`}
      className="m-0 mt-auto max-h-[88dvh] w-full max-w-none overflow-hidden rounded-t-3xl bg-white p-0 text-ink backdrop:bg-ink/45 open:flex open:animate-[rise_0.3s_var(--ease-out-soft)] open:flex-col sm:ml-auto sm:mt-0 sm:h-dvh sm:max-h-none sm:w-[26rem] sm:rounded-l-3xl sm:rounded-tr-none"
    >
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-5">
        <div className="flex justify-end">
          <button type="button" onClick={close} aria-label="Close" className="grid size-9 place-items-center rounded-full border border-line hover:border-ink">
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <div className="mt-3 flex gap-4 border-b border-line pb-5">
          {(colour?.image ?? product.image) && <Image src={(colour?.image ?? product.image)!} alt="" width={96} height={128} sizes="6rem" className="h-32 w-24 shrink-0 rounded-xl bg-[#eceef5] object-cover" />}
          <div>
            <p className="text-[1rem] font-semibold leading-snug text-indigo-deep">{product.name}</p>
            <p className="mt-2 font-sport text-[1.4rem] font-extrabold tabular-nums text-indigo-deep">{formatPrice(unitPrice(product.price, product.priceLarge, size), product.currency)}</p>
          </div>
        </div>
        {colour && (
          <>
            <p className="mt-5 text-[0.95rem] font-semibold">Colour: {colour.name}</p>
            <div role="group" aria-label="Colour" className="mt-3 flex flex-wrap gap-2.5">
              {product.colours!.map((c) => (
                <button key={c.name} type="button" aria-pressed={c.name === colour.name} onClick={() => onColour(c)} className={clsx("h-11 rounded-xl border px-3 text-[0.84rem] font-semibold transition-colors", c.name === colour.name ? "border-ink bg-ink text-white" : "border-sand hover:border-ink")}>
                  {c.name}
                </button>
              ))}
            </div>
          </>
        )}
        {product.sizes.length > 0 && <p className="mt-5 text-[0.95rem] font-semibold">Size: {size}</p>}
        {product.sizes.length > 0 && <p className="mt-0.5 text-[0.8rem] text-muted">Tap another size to change it.</p>}
        <div role="group" aria-label="Size" className="mt-3 flex flex-wrap gap-2.5">
          {product.sizes.map((s) => (
            <button
              key={s}
              type="button"
              disabled={soldOut(s)}
              aria-pressed={size === s}
              aria-label={`Size ${s}${soldOut(s) ? " (sold out)" : ""}`}
              onClick={() => onSize(s)}
              className={clsx("grid h-12 min-w-12 place-items-center rounded-xl border px-2 text-[0.84rem] font-semibold transition-colors disabled:cursor-not-allowed disabled:border-line disabled:bg-paper disabled:text-muted disabled:line-through", size === s ? "border-ink bg-ink text-white" : "border-sand hover:border-ink")}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      <div className="border-t border-line p-4">
        <p role="status" className="mb-3 flex items-center justify-center gap-1.5 text-[0.82rem] font-semibold text-success">
          <Check className="size-4" aria-hidden />
          Added to your cart{colour ? `, ${colour.name}` : ""}{size ? `, size ${size}` : ""}
        </p>
        <div className="flex gap-3">
          <button type="button" onClick={close} className={secondary}>
            Continue shopping
          </button>
          <Link href="/cart" onClick={close} className={primary}>
            View cart
          </Link>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
