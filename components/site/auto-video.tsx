"use client";

import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * A looping video that plays by itself while it is on screen (and, when `active` is false, stays paused), and pauses when
 * scrolled away. With `sound` it plays aloud. Browsers refuse that until the visitor has clicked or tapped the page, so until
 * then it plays muted and the first click turns the sound on. No control bar or timer is shown; `soundButton` adds a speaker
 * button (the parent must be positioned). With reduced motion the controls appear, for the viewer to press play.
 */
export function AutoVideo({ src, poster, label, active = true, sound = false, onAudible, soundButton = false, className }: { src: string; poster?: string; label: string; active?: boolean; sound?: boolean; onAudible?: (audible: boolean) => void; soundButton?: boolean; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const seen = useRef(false);
  /** Muted only because the browser refused sound, not because anyone chose it. */
  const blocked = useRef(false);

  const [quiet, setQuiet] = useState(false);
  const [audible, setAudible] = useState(false);
  const wanted = sound && !quiet;

  useEffect(() => {
    if (!ref.current) return;
    ref.current.muted = !wanted;
    blocked.current = false;
  }, [wanted]);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    v.controls = still;
    const sync = () => {
      if (still || !active || !seen.current) return v.pause();
      if (blocked.current) v.muted = false;
      void v.play().then(
        () => {
          if (!v.muted) blocked.current = false;
        },
        (error: Error) => {
          if (error.name !== "NotAllowedError" || v.muted) return;
          blocked.current = true;
          v.muted = true;
          void v.play().catch(() => {});
        },
      );
    };
    const unblock = () => {
      if (!blocked.current || v.paused) return;
      blocked.current = false;
      v.muted = false;
    };
    const gestures = ["click", "touchend", "keydown"] as const;
    gestures.forEach((g) => window.addEventListener(g, unblock, true));
    const io = new IntersectionObserver(
      ([entry]) => {
        seen.current = entry.isIntersecting;
        sync();
      },
      { threshold: 0.3 },
    );
    io.observe(v);
    sync();
    return () => {
      io.disconnect();
      gestures.forEach((g) => window.removeEventListener(g, unblock, true));
    };
  }, [active]);

  return (
    <>
      <video
        ref={ref}
        src={src}
        poster={poster}
        loop
        playsInline
        preload="metadata"
        aria-label={label}
        onVolumeChange={(e) => {
          setAudible(!e.currentTarget.muted);
          onAudible?.(!e.currentTarget.muted);
        }}
        className={className}
      />
      {soundButton && sound && (
        <button type="button" aria-pressed={audible} aria-label={audible ? "Turn the sound off" : "Turn the sound on"} onClick={() => setQuiet(audible)} className="absolute bottom-4 right-4 grid size-11 place-items-center rounded-full bg-[#fff1e0]/95 text-[#b4532a] shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sun">
          {audible ? <Volume2 className="size-5" aria-hidden /> : <VolumeX className="size-5" aria-hidden />}
        </button>
      )}
    </>
  );
}
