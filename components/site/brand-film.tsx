"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import "./film.css";

/**
 * The LESPARO film: plays silently on a loop, with a visible pause button. `open` adds the scroll-linked opening, used once, straight after the hero.
 * Nothing downloads until the film nears the screen; it plays while in view and pauses when scrolled away, so a page with
 * two films never streams both at once. A viewer's own pause sticks, and with reduced motion it waits for the play button.
 */
export function BrandFilm({ src, title, open = false, whole = false, skipFrom, skipTo }: { src: string; title: string; open?: boolean; /** Show the entire frame, its background carried out to both edges, instead of cropping it to fill the width. */ whole?: boolean; /** Seconds of a `whole` film to jump over. */ skipFrom?: number; skipTo?: number }) {
  const video = useRef<HTMLVideoElement>(null);
  const userPaused = useRef(false);
  const backdrop = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const v = video.current;
    if (!v || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !userPaused.current) void v.play().catch(() => {});
        else if (!entry.isIntersecting && !v.paused) v.pause();
      },
      { threshold: 0.25 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, []);

  // Fills the space beside a `whole` film by stretching the outermost column of each side of the current frame. A busy edge
  // (a close-up of fabric or an arm reaching the side) would stretch into streaks, so that side gets one plain colour instead.
  useEffect(() => {
    const v = video.current;
    const c = backdrop.current;
    const ctx = c?.getContext("2d");
    if (!v || !c || !ctx) return;
    let frame = 0;
    const draw = () => {
      const { videoWidth: vw, videoHeight: vh } = v;
      if (v.readyState < 2 || !v.clientHeight) return;
      const height = 180;
      const width = Math.round((height * v.clientWidth) / v.clientHeight);
      if (c.width !== width || c.height !== height) {
        c.width = width;
        c.height = height;
      }
      const side = Math.ceil(Math.max(0, width - (height * vw) / vh) / 2) + 2;
      ctx.drawImage(v, 0, 0, 2, vh, 0, 0, side, height);
      ctx.drawImage(v, vw - 2, 0, 2, vh, width - side, 0, side, height);
      flatten(0, side, height);
      flatten(width - side, side, height);
    };
    // A studio backdrop changes gently from pixel to pixel; a sharp step means an arm or fabric is on the edge.
    const flatten = (x: number, side: number, height: number) => {
      const { data } = ctx.getImageData(x, 0, 1, height);
      let step = 0;
      for (let i = 4; i < data.length; i += 4) for (let k = 0; k < 3; k++) step = Math.max(step, Math.abs(data[i + k] - data[i + k - 4]));
      if (step <= 12) return;
      // The middle value of each channel is the colour most of the edge has, so a passing arm doesn't tint it.
      const middle = [0, 1, 2].map((k) => Array.from({ length: height }, (_, y) => data[y * 4 + k]).sort((m, n) => m - n)[height >> 1]);
      ctx.fillStyle = `rgb(${middle.join(" ")})`;
      ctx.fillRect(x, 0, side, height);
    };
    const loop = () => {
      if (skipFrom !== undefined && skipTo !== undefined && v.currentTime >= skipFrom && v.currentTime < skipTo) v.currentTime = skipTo;
      draw();
      frame = v.paused ? 0 : requestAnimationFrame(loop);
    };
    const start = () => {
      if (!frame) loop();
    };
    const events = ["loadeddata", "seeked", "pause"] as const;
    events.forEach((e) => v.addEventListener(e, draw));
    v.addEventListener("play", start);
    window.addEventListener("resize", draw);
    if (!v.paused) start();
    else draw();
    return () => {
      cancelAnimationFrame(frame);
      events.forEach((e) => v.removeEventListener(e, draw));
      v.removeEventListener("play", start);
      window.removeEventListener("resize", draw);
    };
  }, [whole, skipFrom, skipTo]);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    userPaused.current = !v.paused;
    if (v.paused) void v.play();
    else v.pause();
  };

  return (
    <section aria-label={title} className="bg-white">
      {/* Full width at a capped height: the 16:9 footage is cropped top and bottom, keeping the upper part of the frame (head and torso). A `whole` film keeps the same height and is not cropped. */}
      <div className={`relative ${whole ? "bg-white" : "bg-night"} ${open ? "film-open" : ""}`}>
        {whole && <canvas ref={backdrop} aria-hidden className="absolute inset-0 size-full" />}
        <video
          ref={video}
          src={src}
          aria-label={title}
          muted
          loop
          playsInline
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          className={`relative mx-auto block aspect-video w-full ${whole ? "max-h-[min(calc(100svh-6rem),60rem)] object-contain" : "max-h-[min(72vh,48rem)] object-cover object-[50%_28%]"}`}
        />
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause the film" : "Play the film"}
          className="absolute bottom-4 right-4 grid size-11 place-items-center rounded-full border border-white/50 bg-indigo-deep/80 text-white backdrop-blur transition-colors hover:bg-white hover:text-indigo-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sun sm:bottom-6 sm:right-6"
        >
          {playing ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
        </button>
      </div>
    </section>
  );
}
