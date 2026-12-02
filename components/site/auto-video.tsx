"use client";

import { useEffect, useRef } from "react";

/**
 * A muted, looping video that plays by itself while it is on screen (and, when `active` is false, stays paused), and pauses
 * when scrolled away. With reduced motion it waits for the viewer to press play on the controls.
 */
export function AutoVideo({ src, poster, label, active = true, controls = false, className }: { src: string; poster?: string; label: string; active?: boolean; controls?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const seen = useRef(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sync = () => {
      if (!still && active && seen.current) void v.play().catch(() => {});
      else v.pause();
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        seen.current = entry.isIntersecting;
        sync();
      },
      { threshold: 0.3 },
    );
    io.observe(v);
    sync();
    return () => io.disconnect();
  }, [active]);

  return <video ref={ref} src={src} poster={poster} muted loop playsInline preload="metadata" controls={controls} aria-label={label} className={className} />;
}
