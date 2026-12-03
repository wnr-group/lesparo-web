"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { BannerSlide } from "./hero-banner";

const MS = 5600;
/** Phones move on sooner. */
const PHONE_MS = 3200;
const DEFAULT = { card: "#f4efe6", ink: "#26201a", accent: "#b4532a" };
const dir = "/images/homepage-banners";

/**
 * Per picture: the cut-out of the person (same size as the picture, so it lines up exactly), the colour of the giant headline
 * (chosen for contrast with the photo behind it) and where the headline sits. The headline fills the free space beside the
 * person and only its last edge slips behind them. Positions are percentages of the banner width, the size is in cqw
 * (1% of the banner width). A "split" headline puts the first line on one side of the person and the second on the other.
 * A picture with no cut-out keeps its headline in front.
 */
type Box = { top?: number; part: "both" | "title" | "highlight"; left?: number; right?: number; w: number; align: "left" | "right" | "center" };
/** How a headline is set: each banner has its own type so no two read alike. */
type Type = { fam: string; w: number; up: boolean; it: boolean; ls: string; lh: number; hlFam?: string; hlIt?: boolean; hlW?: number; hollow?: boolean; hlUp?: boolean; hlScale?: number; rot?: number; hlLs?: string; titleW?: number };
const SANS = "var(--font-display), system-ui, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";
const MONO = "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace";
const TYPE: Record<string, Type> = {
  "lesparo-gym-premium": { fam: SANS, w: 800, up: true, it: false, ls: "-0.035em", lh: 0.9 },
  "lesparo-basketball-premium": { fam: SANS, w: 900, up: true, it: true, ls: "-0.03em", lh: 0.88, hlScale: 1.25, rot: -3 },
  "lesparo-street-premium": { fam: SANS, w: 300, up: true, it: false, ls: "0.1em", lh: 1.05, hlW: 900, hlScale: 1.3, hlLs: "0.02em" },
  "lesparo-casual-premium": { fam: SERIF, w: 400, up: false, it: false, ls: "-0.02em", lh: 0.95, hlFam: SERIF, hlIt: true, hlW: 400, hlScale: 1.35 },
  "lesparo-hoodie-premium": { fam: SERIF, w: 700, up: false, it: false, ls: "-0.03em", lh: 1, hlIt: true },
  "lesparo-fitness-premium": { fam: SANS, w: 700, up: false, it: false, ls: "-0.05em", lh: 0.95, hlFam: SERIF, hlIt: true, hlW: 400 },
};
/** Headline colours, picked as strong contrasts to the photograph behind each one: the first line, the second line and a thin outline of the opposite tone. No backing shapes. */
export const PAIR: Record<string, { fg: string; hl: string; edge: string; tag?: string }> = {
  "lesparo-gym-premium": { fg: "#fff4e4", hl: "#ffb067", edge: "#14100c", tag: "#fff4e4" },
  "lesparo-basketball-premium": { fg: "#2a1608", hl: "#b8460f", edge: "#fff3df" },
  "lesparo-street-premium": { fg: "#2a1d16", hl: "#b23a28", edge: "#fff4ea" },
  "lesparo-casual-premium": { fg: "#1f3a31", hl: "#b4532a", edge: "#ffffff" },
  "lesparo-hoodie-premium": { fg: "#3a2418", hl: "#8a3a1a", edge: "#fff4e4" },
  "lesparo-fitness-premium": { fg: "#2b2118", hl: "#8a3f1c", edge: "#fff6ea" },
};
const DEPTH: Record<string, { cut?: string; tone: string; edge: string; fs: number; boxes: Box[]; tagCenter?: boolean }> = {
  "lesparo-gym-premium": { cut: "lesparo-gym-premium", tone: "#fff4e4", edge: "#14100c", fs: 6.2, boxes: [{ part: "both", left: 4, w: 46, align: "left" }] },
  "lesparo-basketball-premium": { cut: "lesparo-basketball-premium", tone: "#2a1608", edge: "#fff3df", fs: 6.6, boxes: [{ part: "both", right: 4, w: 50, align: "right" }] },
  "lesparo-street-premium": { cut: "lesparo-street-premium", tone: "#2a1d16", edge: "#fff4ea", fs: 5.4, boxes: [{ part: "both", left: 4, w: 42, align: "left" }] },
  "lesparo-casual-premium": { cut: "lesparo-casual-premium", tone: "#1f3a31", edge: "#ffffff", fs: 5.2, boxes: [{ part: "both", left: 3, w: 38, align: "left" }] },
  "lesparo-hoodie-premium": { cut: "lesparo-hoodie-premium", tone: "#3a2418", edge: "#fff4e4", fs: 6, boxes: [{ part: "both", left: 4, w: 48, align: "left" }] },
  // The brand picture carries its own bird and logo, so it has no headline over it: only the card.
  "lesparo-brand-thread-bird-big-logo": { tone: "#3b2a22", edge: "#fff4e4", fs: 5, boxes: [] },
  "lesparo-fitness-premium": { cut: "lesparo-fitness-premium", tone: "#2b2118", edge: "#fff6ea", fs: 5.6, boxes: [{ part: "both", left: 4, w: 50, align: "left", top: 36 }] },
};
/**
 * Square phone pictures (public/images/homepage-banners/phone), with clear room above the people for the headline.
 * The value is the side the headline sits on. A picture the admin uploads as "Phone picture" takes their place.
 */
const PHONE_ART: Record<string, "left" | "right"> = {
  "lesparo-gym-premium": "left",
  "lesparo-basketball-premium": "right",
  "lesparo-street-premium": "left",
  "lesparo-casual-premium": "right",
  "lesparo-hoodie-premium": "left",
  "lesparo-fitness-premium": "left",
  "lesparo-brand-thread-bird-big-logo": "left",
};
/** Drops the full stop at the end of a line, so headlines and tags read cleanly. */
export const dot = (t: string) => t.replace(/\.+$/, "");
/** A headline set letter by letter: each letter springs up in turn, then floats gently. Words stay whole, so lines never break mid-word. */
function Letters({ text }: { text: string }) {
  let n = 0;
  return (
    <>
      {text.split(" ").map((w, wi) => (
        <span key={wi}>
          {wi > 0 && " "}
          <span className="inline-block whitespace-nowrap">
            {[...w].map((ch, ci) => (
              <span key={ci} className="hd-ch" style={{ ["--i" as string]: n++ }}>
                {ch}
              </span>
            ))}
          </span>
        </span>
      ))}
    </>
  );
}
export const keyOf = (image: string) => image.split("/").pop()?.replace(/\.webp$/, "") ?? "";

/**
 * Banner variant "depth": a magazine-cover banner. The headline is set huge across the picture and the person stands in
 * front of the letters; it drifts a little as the pointer moves. The words never hide the product, because the product is in
 * front. A small colour card holds the sentence and the button. No blur, shade or zoom.
 */
export function HeroDepth({ slides, hold }: { slides: BannerSlide[]; /** Admin preview: stay on this banner. */ hold?: number }) {
  const total = slides.length;
  const [turn, setI] = useState(0);
  const i = hold !== undefined && hold < total ? hold : turn < total ? turn : 0;
  const root = useRef<HTMLDivElement>(null);
  const touch = useRef(0);
  useEffect(() => {
    if (hold !== undefined || total < 2) return;
    const ms = window.matchMedia("(max-width: 639px)").matches ? PHONE_MS : MS;
    const t = setTimeout(() => setI((v) => (v + 1) % total), ms);
    return () => clearTimeout(t);
  }, [i, hold, total]);
  if (!total) return null;
  const go = (n: number) => setI(((n % total) + total) % total);
  const pad = (n: number) => String(n).padStart(2, "0");

  const drift = (e: React.PointerEvent) => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--px", `${(-(e.clientX - r.left) / r.width + 0.5) * 36}px`);
  };

  return (
    <section aria-roledescription="carousel" aria-label="LESPARO campaigns" className="py-3 sm:py-5">
      <div ref={root} onPointerMove={drift} tabIndex={0} onKeyDown={(e) => { if (e.key === "ArrowRight") go(i + 1); if (e.key === "ArrowLeft") go(i - 1); }} onTouchStart={(e) => (touch.current = e.touches[0].clientX)} onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1)); }} className={`hd relative mx-auto [container-type:inline-size] aspect-square w-[calc(100%-1.5rem)] overflow-hidden rounded-[1rem] sm:aspect-auto sm:h-[min(43.5rem,calc(100svh-7rem))] sm:min-h-[28rem] sm:w-[calc(100%-2.5rem)] sm:rounded-[2rem]`} style={{ background: "#e9e1d4" }}>
        {slides.map((s, n) => {
          const on = n === i;
          const d = DEPTH[keyOf(s.image)] ?? { tone: s.ink ?? DEFAULT.ink, edge: s.card ?? DEFAULT.card, fs: 5, boxes: [{ part: "both" as const, left: 5, w: 40, align: "left" as const }] };
          const c = { ...DEFAULT, ...Object.fromEntries(Object.entries({ card: s.card, ink: s.ink, accent: s.accent }).filter(([, v]) => v)) };
          const rightCard = s.layout === "right";
          const centerCard = s.layout === "center";
          const topRightCard = s.layout === "top-right";
          const tag = dot(s.label ?? "");
          const pr = PAIR[keyOf(s.image)] ?? { fg: "#1a110a", hl: "#7a2e00", edge: "#fff6e8" };
          const ty = TYPE[keyOf(s.image)] ?? TYPE["lesparo-gym-premium"];
          const art = PHONE_ART[keyOf(s.image)];
          const phoneSrc = s.imagePhone || (art ? `${dir}/phone/${keyOf(s.image)}.webp` : s.image);
          return (
            <div key={s.image} role="group" aria-roledescription="slide" aria-label={`${n + 1} of ${total}`} aria-hidden={!on} data-on={on} className="hd-layer absolute inset-0">
              {/* 1. the photograph (portrait crop on phones) */}
              <Image src={s.image} alt={on ? s.alt : ""} fill priority={n === 0} sizes="(min-width:640px) 100vw, 0px" className="hidden object-cover sm:block" style={{ objectPosition: s.focus }} />
              <Image src={phoneSrc} alt={on ? s.alt : ""} fill priority={n === 0} sizes="(min-width:640px) 0px, 100vw" className={`sm:hidden ${s.imagePhone || art ? "object-cover" : "object-contain"}`} />

              {/* Phones: the headline sits on the picture itself, in the clear space above the people. */}
              {d.boxes.length > 0 && (
                <div className={`pointer-events-none absolute top-[4%] z-[4] max-w-[72%] sm:hidden ${art === "right" ? "right-4 text-right" : "left-4"}`}>
                  {tag && (
                    <p className="mb-1.5 font-sans text-[0.68rem] font-extrabold tracking-[0.2em]" style={{ color: pr.tag ?? pr.fg, WebkitTextStroke: `3px ${pr.edge}`, paintOrder: "stroke fill" }}>
                      {tag}
                    </p>
                  )}
                  {/* The same lettering as the desktop headline, sized to the phone picture. */}
                  <p role="heading" aria-level={2} style={{ color: d.tone, fontSize: `${(d.fs * 1.6).toFixed(1)}cqw`, textWrap: "balance", transform: ty.rot ? `rotate(${ty.rot}deg)` : undefined, fontFamily: ty.fam, fontWeight: ty.w, fontStyle: ty.it ? "italic" : "normal", textTransform: ty.up ? "uppercase" : "none", letterSpacing: ty.ls, lineHeight: ty.lh, WebkitTextStroke: `3px ${d.edge}`, paintOrder: "stroke fill" }}>
                    <span className="block">{dot(s.title)}</span>
                    <span className="block" style={{ color: pr.hl, WebkitTextStroke: `3px ${pr.edge}`, fontFamily: ty.hlFam, fontStyle: ty.hlIt ? "italic" : undefined, fontWeight: ty.hlW, fontSize: ty.hlScale ? `${ty.hlScale}em` : undefined, letterSpacing: ty.hlLs }}>{dot(s.highlight)}</span>
                  </p>
                </div>
              )}

              {/* 2. the giant headline, behind the person */}
              <div aria-hidden className="hd-text pointer-events-none absolute inset-0 z-[2] hidden sm:block" style={{ color: d.tone }}>
                {d.tagCenter && tag && (
                  <div className="absolute left-0 right-0 top-[5%] text-center font-sans font-bold uppercase tracking-[0.22em]" style={{ fontSize: "max(0.7rem, 1.02cqw)", color: pr.tag ?? pr.fg, WebkitTextStroke: `0.1cqw ${pr.edge}`, paintOrder: "stroke fill" }}>
                    <span className="hd-rise block" style={{ ["--d" as string]: "0ms" }}>{tag}</span>
                  </div>
                )}
                {d.boxes.map((bx, bi) => (
                  <div key={bx.part} className={d.tagCenter ? "absolute top-[12%]" : "absolute top-[10%]"} style={{ left: bx.left !== undefined ? "2rem" : undefined, right: bx.right !== undefined ? "2rem" : undefined, top: bx.top !== undefined ? `${bx.top}%` : undefined, width: `${bx.w}%`, textAlign: bx.align, fontSize: `${d.fs}cqw`, textWrap: "balance", transform: ty.rot ? `rotate(${ty.rot}deg)` : undefined, transformOrigin: bx.align === "right" ? "100% 50%" : "0 50%", fontFamily: ty.fam, fontWeight: ty.w, fontStyle: ty.it ? "italic" : "normal", textTransform: ty.up ? "uppercase" : "none", letterSpacing: ty.ls, lineHeight: ty.lh, WebkitTextStroke: ty.hollow ? `${(d.fs * 0.075).toFixed(2)}cqw ${d.edge}` : `${(d.fs * 0.06).toFixed(2)}cqw ${d.edge}`, paintOrder: "stroke fill" }}>
                    {bi === 0 && tag && !d.tagCenter && (
                      <span className="hd-rise mb-3 block font-sans" style={{ ["--d" as string]: "0ms", fontSize: "0px", lineHeight: 1.2 }}>
                        <span className="inline-block rounded-full font-extrabold tracking-[0.2em]" style={{ color: pr.tag ?? pr.fg, fontSize: "max(0.8rem, 1.3cqw)", padding: "0", WebkitTextStroke: `0.28cqw ${pr.edge}`, paintOrder: "stroke fill" }}>
                          {tag}
                        </span>
                      </span>
                    )}
                    {(bx.part === "both" || bx.part === "title") && <span className="block" style={{ ["--d" as string]: "70ms" }}><Letters text={dot(s.title)} /></span>}
                    {(bx.part === "both" || bx.part === "highlight") && <span className="block" style={{ ["--d" as string]: "420ms", fontFamily: ty.hlFam, fontStyle: ty.hlIt ? "italic" : undefined, fontWeight: ty.hlW, fontSize: ty.hlScale ? `${ty.hlScale}em` : undefined, letterSpacing: ty.hlLs }}><span style={{ color: pr.hl, WebkitTextStroke: `${(d.fs * 0.075).toFixed(2)}cqw ${pr.edge}`, paintOrder: "stroke fill", ...(ty.hollow ? { color: "transparent", WebkitTextStroke: `${(d.fs * 0.045).toFixed(2)}cqw ${pr.hl}` } : {}) }}><Letters text={dot(s.highlight)} /></span></span>}
                  </div>
                ))}
              </div>

              {/* 3. the person, cut out of the same picture, in front of the letters */}
              {d.cut && <Image src={`${dir}/depth/${d.cut}.webp`} alt="" aria-hidden fill sizes="(min-width:640px) 100vw, 0px" className="pointer-events-none z-[3] hidden object-cover sm:block" style={{ objectPosition: s.focus }} />}

              {/* 4. the card */}
              <div className={`hd-card absolute bottom-3 left-3 z-10 rounded-2xl sm:bg-[var(--card)] sm:p-4 ${topRightCard ? "sm:bottom-auto sm:top-8" : rightCard || centerCard ? "sm:bottom-6" : "sm:bottom-[4.75rem]"} sm:w-[min(19rem,34%)] ${centerCard ? "sm:left-1/2 sm:right-auto sm:-translate-x-1/2" : rightCard || topRightCard ? "sm:left-auto sm:right-8" : "sm:left-8 sm:right-auto"}`} style={{ ["--card" as string]: c.card, color: c.ink }}>
                <p className="hidden text-[1rem] leading-relaxed sm:block" style={{ opacity: 0.88 }}>
                  {dot(s.text)}
                </p>
                <Link href={s.buttonLink} tabIndex={on ? 0 : -1} className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full px-5 text-[0.88rem] shadow-lg sm:mt-3 sm:shadow-none font-semibold" style={{ background: c.ink, color: c.card }}>
                  {s.buttonLabel} <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </div>
          );
        })}

        {/* Arrows, bottom left */}
        {total > 1 && (
          <div className="absolute z-20 hidden gap-2 sm:bottom-6 sm:flex sm:left-8">
            <button type="button" aria-label="Previous banner" onClick={() => go(i - 1)} className="grid size-11 place-items-center rounded-full bg-white/90 text-[#26201a] shadow-md transition-transform hover:scale-105">
              <ArrowLeft className="size-5" aria-hidden />
            </button>
            <button type="button" aria-label="Next banner" onClick={() => go(i + 1)} className="grid size-11 place-items-center rounded-full bg-white/90 text-[#26201a] shadow-md transition-transform hover:scale-105">
              <ArrowRight className="size-5" aria-hidden />
            </button>
          </div>
        )}
      </div>
      <style>{`
        .hd-layer { opacity: 0; z-index: 1; pointer-events: none; transition: opacity 0s linear .3s; }
        .hd-layer[data-on="true"] { opacity: 1; z-index: 2; pointer-events: auto; transition: opacity .25s ease-out 0s; }
        .hd-text { transform: translate3d(var(--px, 0px), 0, 0); transition: transform .35s ease-out; }
        .hd-rise { transform: translateY(40px); opacity: 0; }
        .hd-layer[data-on="true"] .hd-rise { animation: hd-up .9s cubic-bezier(.2,.7,.2,1) var(--d, 0ms) forwards; }
        .hd-card { opacity: 0; transform: translateY(14px); }
        .hd-layer[data-on="true"] .hd-card { animation: hd-card .7s cubic-bezier(.2,.7,.2,1) .35s forwards; }
        @keyframes hd-up { to { transform: none; opacity: 1; } }
        @keyframes hd-card { to { opacity: 1; transform: none; } }
        .hd-ch { display: inline-block; opacity: 0; transform: translateY(0.9em) rotate(8deg); transform-origin: 0 100%; }
        .hd-layer[data-on="true"] .hd-ch { animation: hd-ch .85s cubic-bezier(.2,1.25,.3,1) calc(var(--d, 0ms) + var(--i) * 40ms) forwards, hd-float 3.6s ease-in-out calc(1.6s + var(--i) * 90ms) infinite alternate; }
        @keyframes hd-ch { to { opacity: 1; transform: none; } }
        @keyframes hd-float { from { translate: 0 0; } to { translate: 0 -0.05em; } }
        @media (prefers-reduced-motion: reduce) { .hd-ch, .hd-rise, .hd-card { opacity: 1; transform: none; } .hd-layer[data-on="true"] .hd-ch, .hd-layer[data-on="true"] .hd-rise, .hd-layer[data-on="true"] .hd-card { animation: none; } .hd-text { transition: none; } }
      `}</style>
    </section>
  );
}
