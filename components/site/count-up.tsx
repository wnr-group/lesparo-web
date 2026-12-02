"use client";

import { useEffect, useRef } from "react";

/**
 * Renders the final number (server HTML, screen readers and reduced motion all get it as is),
 * then counts up from `from` the first time it scrolls into view. Uses tabular figures so the
 * width never changes while counting.
 */
const fmtNumber = (n: number, group: boolean) => (group ? n.toLocaleString("en-IN") : String(n));

export function CountUp({ value, from = 0, duration = 1400, className, group = false }: { value: number; from?: number; duration?: number; className?: string; /** Thousands separators, Indian style: 5,000. */ group?: boolean }) {
  const fmt = (n: number) => fmtNumber(n, group);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - t, 4);
          el.textContent = fmt(Math.round(from + (value - from) * eased));
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        el.textContent = fmt(from);
        frame = requestAnimationFrame(tick);
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
      el.textContent = fmt(value);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fmt only wraps fmtNumber with group
  }, [value, from, duration, group]);

  return (
    <span className={className}>
      <span className="sr-only">{fmt(value)}</span>
      <span ref={ref} aria-hidden className="tabular-nums">
        {fmt(value)}
      </span>
    </span>
  );
}
