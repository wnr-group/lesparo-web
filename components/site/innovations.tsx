"use client";

import clsx from "clsx";
import { ArrowRight, ChevronLeft, ChevronRight, Play, Volume2, VolumeX } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import { AutoVideo } from "@/components/site/auto-video";
import type { HomeContent } from "@/lib/validation/home-page";

/**
 * Fabric innovations: a coverflow of short videos. The centre card is large, its neighbours step back; use the arrows, swipe,
 * the arrow keys or the names underneath. A card with a video plays it muted and looping while it is the centre card; one
 * without shows its picture with a "video coming soon" mark. Everything here is edited from the admin home page editor.
 */
export function Innovations({ data }: { data: HomeContent["innovations"] }) {
  const [i, setI] = useState(0);
  const [quiet, setQuiet] = useState(false); // the visitor turned the sound off
  const [audible, setAudible] = useState<Record<number, boolean>>({}); // which cards can be heard right now
  const touch = useRef<number | null>(null);
  const items = data.items;
  const n = items.length;
  if (n === 0) return null;
  const at = Math.min(i, n - 1);
  const cur = items[at];
  const go = (d: number) => setI((v) => (Math.min(v, n - 1) + d + n) % n);
  return (
    <section aria-labelledby="innov-heading" className="relative overflow-clip bg-[#f7e4cf] py-16 lg:py-24">
      <div className="mx-auto w-full max-w-page px-4 sm:px-6 lg:px-10">
        {data.label && <p data-reveal="up" className="text-center text-[0.72rem] font-semibold uppercase tracking-[0.26em] text-[#b4532a]">{data.label}</p>}
        <h2 id="innov-heading" data-reveal="mask" className="mt-3 text-center font-display text-[clamp(2rem,1.2rem+3vw,3.6rem)] font-extrabold leading-none tracking-[-0.03em] text-[#2a1710]">
          {data.heading}
        </h2>
      </div>

      <div
        className="relative mx-auto mt-10 h-[26rem] max-w-[90rem] outline-none sm:h-[30rem] lg:h-[34rem]"
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label={data.heading}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") go(-1);
          if (e.key === "ArrowRight") go(1);
        }}
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touch.current === null) return;
          const d = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(d) > 40) go(d < 0 ? 1 : -1);
          touch.current = null;
        }}
      >
        {items.map((it, k) => {
          let off = k - at;
          if (off > n / 2) off -= n;
          if (off < -n / 2) off += n;
          const a = off === 0;
          return (
            <div
              key={k}
              aria-hidden={!a}
              className="absolute left-1/2 top-1/2 aspect-[4/5] h-[88%] transition-all duration-700 ease-[cubic-bezier(.2,.8,.2,1)] sm:aspect-[5/6] lg:aspect-[16/11] lg:h-[94%]"
              style={{ transform: `translate(calc(-50% + ${off * 62}%), -50%) scale(${a ? 1 : 0.78})`, opacity: Math.abs(off) > 1 ? 0 : a ? 1 : 0.85, zIndex: 10 - Math.abs(off), pointerEvents: a ? "auto" : "none" }}
            >
              <button type="button" tabIndex={-1} onClick={() => !a && setI(k)} className="relative block size-full overflow-hidden rounded-2xl bg-[#2b1d16] shadow-[0_30px_60px_-30px_rgba(60,30,15,0.55)]">
                {it.video ? (
                  <AutoVideo src={it.video} poster={it.image} label={`${it.name} video`} active={a} sound={it.sound !== false && !quiet} onAudible={(on) => setAudible((s) => ({ ...s, [k]: on }))} className="absolute inset-0 size-full object-cover" />
                ) : (
                  <>
                    <Image src={it.image} alt="" fill sizes="(min-width:1024px) 45vw, 80vw" className="object-cover" style={{ objectPosition: it.focus }} />
                    <span aria-hidden className="absolute inset-0 grid place-items-center">
                      <span className="film-pulse grid size-16 place-items-center rounded-full bg-[#fff1e0]/95 text-[#b4532a] shadow-xl ring-8 ring-white/30">
                        <Play className="ml-1 size-7 fill-current" />
                      </span>
                    </span>
                    {a && <span className="absolute right-4 top-4 rounded-full bg-[#fff1e0]/90 px-3 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.16em] text-[#b4532a]">Video coming soon</span>}
                  </>
                )}
                <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                <span className="absolute inset-x-6 bottom-6 text-left text-white">
                  {it.tag && <span className="block text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-[#ffd23f]">{it.tag}</span>}
                  <span className="mt-1 block font-display text-[clamp(1.5rem,1rem+1.8vw,2.6rem)] font-extrabold leading-none tracking-tight">{it.name}</span>
                </span>
              </button>
              {a && it.video && it.sound !== false && (
                <button type="button" aria-pressed={!!audible[k]} aria-label={audible[k] ? "Turn the sound off" : "Turn the sound on"} onClick={() => setQuiet(!!audible[k])} className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-[#fff1e0]/95 text-[#b4532a] shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sun">
                  {audible[k] ? <Volume2 className="size-5" aria-hidden /> : <VolumeX className="size-5" aria-hidden />}
                </button>
              )}
            </div>
          );
        })}
        {n > 1 && (
          <>
            <button type="button" aria-label="Previous" onClick={() => go(-1)} className="absolute left-3 top-1/2 z-20 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-[#b4532a] text-white shadow-lg transition-transform hover:scale-105 sm:left-6">
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button type="button" aria-label="Next" onClick={() => go(1)} className="absolute right-3 top-1/2 z-20 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-[#b4532a] text-white shadow-lg transition-transform hover:scale-105 sm:right-6">
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </>
        )}
      </div>

      <div className="mx-auto mt-8 w-full max-w-4xl px-4 text-center">
        <ul role="tablist" aria-label={data.heading} className="flex flex-wrap justify-center gap-x-7 gap-y-2">
          {items.map((it, k) => (
            <li key={k}>
              <button type="button" role="tab" aria-selected={k === at} onClick={() => setI(k)} className={clsx("border-b-2 pb-1 text-[1.02rem] font-semibold transition-colors", k === at ? "border-[#b4532a] text-[#b4532a]" : "border-transparent text-[#2a1710]/45 hover:text-[#2a1710]/80")}>
                {it.name}
              </button>
            </li>
          ))}
        </ul>
        {cur.line && <p aria-live="polite" className="mx-auto mt-4 max-w-xl text-[1.02rem] leading-relaxed text-[#2a1710]/75">{cur.line}</p>}
        <Link href={cur.link} className="mt-7 inline-flex h-12 items-center gap-2.5 rounded-full bg-[#b4532a] px-8 text-[0.92rem] font-semibold text-white transition-transform hover:-translate-y-0.5">
          {cur.tag ? `Shop ${cur.tag.toLowerCase()}` : "Shop now"} <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <style>{`.film-pulse { animation: film-pulse 2.4s ease-in-out infinite; } @keyframes film-pulse { 50% { transform: scale(1.08); } } @media (prefers-reduced-motion: reduce) { .film-pulse { animation: none; } }`}</style>
    </section>
  );
}
