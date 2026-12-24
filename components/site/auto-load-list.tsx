"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/** A list that shows its first items and adds the next batch by itself as the shopper scrolls near the end. */
export function AutoLoadList({ items, step, className }: { items: React.ReactNode[]; step: number; className: string }) {
  const [shown, setShown] = useState(step);
  const end = useRef<HTMLDivElement>(null);
  const more = shown < items.length;

  useEffect(() => {
    const el = end.current;
    if (!el) return;
    // Watching again after each batch also covers a screen tall enough to still see the end.
    const watch = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setShown((n) => n + step), { rootMargin: "600px 0px" });
    watch.observe(el);
    return () => watch.disconnect();
  }, [shown, step]);

  return (
    <>
      <ul className={className}>{items.slice(0, shown)}</ul>
      {more && (
        <div ref={end} className="mt-10 flex justify-center">
          <Loader2 className="size-6 animate-spin text-muted" aria-label="Loading more products" />
        </div>
      )}
    </>
  );
}
