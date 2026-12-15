"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { BannerLook } from "./banner-looks";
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
const SERIF = "var(--font-banner), Georgia, serif";
/** The sportswear campaign look: heavy slanted capitals on every banner. */
const SPEED = "var(--font-promo), var(--font-display), system-ui, sans-serif";
const CAMPAIGN: Type = { fam: SPEED, w: 900, up: true, it: true, ls: "-0.015em", lh: 1, hlW: 900 };
const TYPE: Record<string, Type> = {};
/** Headline colours, taken from each photograph: the first line, the second line and the soft glow that lifts them off the picture. No outlines or backing shapes. */
export const PAIR: Record<string, { fg: string; hl: string; edge: string; tag?: string; /** The second line sits white on a solid strip of this colour. */ strip?: string; /** First line on phones, where the headline sits on a different part of the picture. */ phoneFg?: string }> = {
  "lesparo-gym-premium": { fg: "#ffffff", hl: "#c6f24e", edge: "#14100c" },
  "lesparo-basketball-premium": { fg: "#231a47", hl: "#c4122f", edge: "#fbf3e6" },
  "lesparo-street-premium": { fg: "#2a1d16", hl: "#8a3b24", edge: "#fbf4ec" },
  "lesparo-casual-premium": { fg: "#231a47", hl: "#0f7c7e", edge: "#fbf8f2" },
  "lesparo-hoodie-premium": { fg: "#231a47", hl: "#7b2d8e", edge: "#f6efe4" },
  "lesparo-fitness-premium": { fg: "#fff8ef", hl: "#2b1208", edge: "#fbf6ee" },
};
/** The strip behind a second line, slightly slanted at the ends like the lettering. */
const strip = (c?: string): React.CSSProperties => (c ? { background: c, padding: "0.02em 0.22em", textShadow: "none", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone", lineHeight: 1.25 } : {});
/** Raise this when the brand artwork file is replaced, so no browser keeps showing the old picture. */
const BRAND_VERSION = "?v=7";

const DEPTH: Record<string, { cut?: string; focus?: string; /** Serve the picture file as it is, for full sharpness on a very wide picture. */ full?: boolean; /** Phones: the person stands to one side, so the headline is a narrow column beside them and the button moves to the same side. */ phoneColumn?: boolean; /** Wide screens: the card sits under a centred headline instead of in the corner. */ cardUnder?: boolean; /** The brand banner. From laptop width it shows the brand artwork, with the card as a slim strip in the clear space above the logo. Narrower screens use the square phone picture and show only the button. */ brand?: boolean; tone: string; edge: string; fs: number; boxes: Box[]; tagCenter?: boolean; /** Wide screens: the headline, sentence and button are stacked at the bottom left, above the arrows. */ alongBottom?: boolean; /** A busy photo behind the words: set the headline on a solid light panel. */ plate?: boolean }> = {
  "lesparo-gym-premium": { cut: "lesparo-gym-premium", tone: "#fff4e4", edge: "#14100c", fs: 4.3, boxes: [{ part: "both", left: 4, w: 46, align: "left" }] },
  "lesparo-basketball-premium": { focus: "35% 75%", phoneColumn: true, tone: "#2a1608", edge: "#fff3df", fs: 4.6, boxes: [{ part: "both", right: 4, w: 50, align: "right" }] },
  "lesparo-street-premium": { focus: "100% 100%", full: true, tone: "#2a1d16", edge: "#fff4ea", fs: 4.2, boxes: [{ part: "both", left: 4, w: 44, align: "left" }] },
  "lesparo-casual-premium": { cut: "lesparo-casual-premium", tone: "#1f3a31", edge: "#ffffff", fs: 3.9, boxes: [{ part: "both", left: 3, w: 38, align: "left" }] },
  "lesparo-hoodie-premium": { focus: "100% 50%", tone: "#3a2418", edge: "#fff4e4", fs: 4.6, cardUnder: true, boxes: [{ part: "both", left: 4, w: 66, align: "center", top: 24 }] },
  // The brand picture carries its own bird and logo, so it has no headline over it: only the card.
  "lesparo-brand-thread-bird-big-logo": { brand: true, tone: "#3b2a22", edge: "#fff4e4", fs: 5, boxes: [] },
  // The words are centred on the open wall, between the window and the man.
  "lesparo-fitness-premium": { focus: "30% 50%", tone: "#2b1208", edge: "#fff6ea", fs: 3.9, boxes: [{ part: "both", left: 4, w: 54, align: "center", top: 9 }] },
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
export function HeroDepth({ slides, hold, look }: { slides: BannerSlide[]; /** Admin preview: stay on this banner. */ hold?: number; /** Trial fonts and colours (see banner-looks.ts). */ look?: BannerLook }) {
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
      <div ref={root} onPointerMove={drift} tabIndex={0} onKeyDown={(e) => { if (e.key === "ArrowRight") go(i + 1); if (e.key === "ArrowLeft") go(i - 1); }} onTouchStart={(e) => (touch.current = e.touches[0].clientX)} onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1)); }} className={`hd relative mx-auto [container-type:inline-size] aspect-square w-[calc(100%-1.5rem)] overflow-hidden rounded-[1rem] sm:aspect-auto sm:h-[min(43.5rem,calc(100svh-7rem))] sm:min-h-[28rem] sm:w-[calc(100%-2.5rem)] sm:rounded-[2rem]`} style={{ background: "#e9e1d4", ...(look ? ({ "--hd-ink": look.ink, "--hd-text": look.text } as React.CSSProperties) : {}) }}>
        {slides.map((s, n) => {
          const on = n === i;
          const d = DEPTH[keyOf(s.image)] ?? { tone: s.ink ?? DEFAULT.ink, edge: s.card ?? DEFAULT.card, fs: 5, boxes: [{ part: "both" as const, left: 5, w: 40, align: "left" as const }] };
          const rightCard = s.layout === "right";
          const centerCard = s.layout === "center";
          const topRightCard = s.layout === "top-right";
          const tag = dot(s.label ?? "");
          const base = PAIR[keyOf(s.image)] ?? { fg: "#231a47", hl: "#c94f06", edge: "#fbf4e6" };
          const pr = { ...base, ...look?.pair[keyOf(s.image)] };
          const ty: Type = look?.type ?? TYPE[keyOf(s.image)] ?? CAMPAIGN;
          const fs = d.fs * (look?.scale ?? 1);
          const art = PHONE_ART[keyOf(s.image)];
          const phoneSrc = s.imagePhone || (art ? `${dir}/phone/${keyOf(s.image)}.webp` : s.image);
          return (
            <div key={s.image} role="group" aria-roledescription="slide" aria-label={`${n + 1} of ${total}`} aria-hidden={!on} data-on={on} className="hd-layer absolute inset-0">
              {/* 1. the photograph (portrait crop on phones) */}
              {d.brand ? (
                // The client's artwork, whole. The file has spare soft backdrop above and below, so trimming to the banner shape never reaches the design.
                <Image src={s.image + BRAND_VERSION} alt={on ? s.alt : ""} fill priority={n === 0} unoptimized sizes="(min-width:1024px) 100vw, 0px" className="hidden object-cover lg:block" />
              ) : (
                <Image src={s.image} unoptimized={d.full} alt={on ? s.alt : ""} fill priority={n === 0} sizes="(min-width:640px) 100vw, 0px" className="hidden object-cover sm:block" style={{ objectPosition: d.focus ?? s.focus }} />
              )}
              <Image src={d.brand ? phoneSrc + BRAND_VERSION : phoneSrc} alt={on ? s.alt : ""} fill priority={n === 0} sizes={d.brand ? "(min-width:1024px) 0px, 100vw" : "(min-width:640px) 0px, 100vw"} className={`${d.brand ? "lg:hidden" : "sm:hidden"} ${s.imagePhone || art ? "object-cover" : "object-contain"}`} />

              {/* Phones: the headline sits on the picture itself, in the clear space above the people. */}
              {d.boxes.length > 0 && (
                <div className={`pointer-events-none absolute top-[4%] z-[4] ${d.phoneColumn ? "max-w-[56%]" : "max-w-[72%]"} sm:hidden ${art === "right" ? "right-4 text-right" : "left-4"}`}>
                  {tag && (
                    <p className="mb-1.5 font-sans text-[0.68rem] font-extrabold tracking-[0.2em]" style={{ color: pr.phoneFg ?? pr.tag ?? pr.fg, textShadow: "none" }}>
                      {tag}
                    </p>
                  )}
                  {/* The same lettering as the desktop headline, sized to the phone picture. */}
                  <p role="heading" aria-level={2} style={{ color: pr.phoneFg ?? pr.fg, fontSize: `${(fs * (d.phoneColumn ? 1.4 : 1.6)).toFixed(1)}cqw`, textWrap: "balance", transform: ty.rot ? `rotate(${ty.rot}deg)` : undefined, fontFamily: ty.fam, fontWeight: ty.w, fontStyle: ty.it ? "italic" : "normal", textTransform: ty.up ? "uppercase" : "none", letterSpacing: ty.ls, lineHeight: ty.lh, textShadow: "none" }}>
                    <span className="block">{dot(s.title)}</span>
                    <span className="mt-0.5 block" style={{ color: pr.hl, fontWeight: ty.hlW, fontStyle: ty.hlIt ? "italic" : undefined }}><span style={strip(pr.strip)}>{dot(s.highlight)}</span></span>
                  </p>
                </div>
              )}

              {/* 2. the giant headline, behind the person */}
              <div className="hd-text pointer-events-none absolute inset-0 z-[4] hidden sm:block" style={{ color: pr.fg }}>
                {d.tagCenter && tag && (
                  <div className="absolute left-0 right-0 top-[5%] text-center font-sans font-bold uppercase tracking-[0.22em]" style={{ fontSize: "max(0.7rem, 1.02cqw)", color: pr.tag ?? pr.fg, textShadow: "none" }}>
                    <span className="hd-rise block" style={{ ["--d" as string]: "0ms" }}>{tag}</span>
                  </div>
                )}
                {d.boxes.map((bx, bi) => (
                  <div key={bx.part} className={d.tagCenter ? "absolute top-[12%]" : "absolute top-[10%]"} style={{ left: bx.left !== undefined ? "2rem" : undefined, right: bx.right !== undefined ? "2rem" : undefined, top: bx.top !== undefined ? `${bx.top}%` : undefined, width: `${bx.w}%`, textAlign: bx.align, fontSize: `${fs}cqw`, textWrap: "balance", transform: ty.rot ? `rotate(${ty.rot}deg)` : undefined, transformOrigin: bx.align === "right" ? "100% 50%" : "0 50%", fontFamily: ty.fam, fontWeight: ty.w, fontStyle: ty.it ? "italic" : "normal", textTransform: ty.up ? "uppercase" : "none", letterSpacing: ty.ls, lineHeight: ty.lh, textShadow: "none", ...(d.plate ? { width: "max-content", background: pr.edge, borderRadius: "0.35em", padding: "0.35em 0.5em 0.4em", textShadow: "none" } : {}), ...(d.alongBottom ? { top: "auto", bottom: "5.25rem", width: "max-content" } : {}) }}>
                    {bi === 0 && tag && !d.tagCenter && (
                      <span className="hd-rise mb-3 block font-sans" style={{ ["--d" as string]: "0ms", fontSize: "0px", lineHeight: 1.2 }}>
                        <span className="inline-block rounded-full font-extrabold tracking-[0.2em]" style={{ color: pr.tag ?? pr.fg, fontSize: "max(0.8rem, 1.3cqw)", padding: "0", textShadow: "none" }}>
                          {tag}
                        </span>
                      </span>
                    )}
                    {(bx.part === "both" || bx.part === "title") && <span className="block" style={{ ["--d" as string]: "70ms" }}><Letters text={dot(s.title)} /></span>}
                    {(bx.part === "both" || bx.part === "highlight") && <span className="block" style={{ ["--d" as string]: "420ms", fontFamily: ty.hlFam, fontStyle: ty.hlIt ? "italic" : undefined, fontWeight: ty.hlW, fontSize: ty.hlScale ? `${ty.hlScale}em` : undefined, letterSpacing: ty.hlLs }}><span style={{ color: pr.hl, ...strip(pr.strip) }}><Letters text={dot(s.highlight)} /></span></span>}
                    {/* The sentence and link follow straight on from the headline, as one block. */}
                    {bi === d.boxes.length - 1 && (
                      <span className="hd-rise mt-4 block w-fit max-w-full rounded-2xl bg-[#fffaf2] px-5 py-4 font-sans not-italic normal-case shadow-lg" style={{ ["--d" as string]: "600ms", letterSpacing: "normal", lineHeight: 1.35, textShadow: "none", color: "var(--hd-ink, #231a47)", fontFamily: "var(--hd-text, var(--font-sans))", marginLeft: bx.align === "left" ? 0 : "auto", marginRight: bx.align === "right" ? 0 : "auto" }}>
                        <span className="block font-medium" style={{ fontSize: "max(1rem, 1.15cqw)" }}>
                          {dot(s.text)}
                        </span>
                        <Link href={s.buttonLink} tabIndex={on ? 0 : -1} className={`mt-3 flex h-11 w-fit items-center gap-2.5 rounded-full bg-[var(--hd-ink,#231a47)] px-6 font-bold text-white transition-colors hover:brightness-125 ${on ? "pointer-events-auto" : ""}`} style={{ textShadow: "none", fontSize: "max(0.9rem, 0.95cqw)", marginLeft: bx.align === "left" ? 0 : "auto", marginRight: bx.align === "right" ? 0 : "auto" }}>
                          {s.buttonLabel} <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden />
                        </Link>
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {/* 3. the person, cut out of the same picture, in front of the letters */}
              {d.cut && <Image src={`${dir}/depth/${d.cut}.webp`} alt="" aria-hidden fill sizes="(min-width:640px) 100vw, 0px" className="pointer-events-none z-[3] hidden object-cover sm:block" style={{ objectPosition: d.focus ?? s.focus }} />}

              {/* 4. the card */}
              <div className={d.brand ? "hd-card absolute bottom-3 left-3 z-10 sm:bottom-[4.75rem] sm:left-8 lg:bottom-auto lg:left-auto lg:right-8 lg:top-5 lg:flex lg:items-center lg:gap-5 lg:whitespace-nowrap lg:rounded-2xl lg:bg-[#fffaf2] lg:py-3 lg:pl-6 lg:pr-3 lg:shadow-lg" : `hd-card absolute bottom-3 ${d.boxes.length ? "sm:hidden" : ""} ${d.phoneColumn ? "right-3" : "left-3"} z-10 sm:rounded-2xl sm:bg-[#fffaf2] sm:p-4 sm:shadow-lg ${topRightCard ? "sm:bottom-auto sm:top-8" : rightCard || centerCard ? "sm:bottom-6" : "sm:bottom-[4.75rem]"} sm:w-[min(19rem,34%)] ${d.cardUnder ? "sm:!top-auto sm:!bottom-[12%] sm:!left-[calc(2rem+34%)] sm:!w-[24rem] sm:!-ml-[12rem] sm:text-center" : ""} ${centerCard ? "sm:left-1/2 sm:right-auto sm:-translate-x-1/2" : rightCard || topRightCard ? "sm:left-auto sm:right-8" : "sm:left-8 sm:right-auto"}`} style={{ color: "var(--hd-ink, #231a47)", fontFamily: "var(--hd-text, var(--font-sans))" }}>
                <p className={`hidden text-[1.05rem] font-medium leading-snug ${d.brand ? "lg:block" : "sm:block"}`}>
                  {dot(s.text)}
                </p>
                <Link href={s.buttonLink} tabIndex={on ? 0 : -1} className={`inline-flex h-11 items-center gap-2.5 whitespace-nowrap rounded-full bg-[var(--hd-ink,#231a47)] px-6 text-[0.92rem] font-bold text-white shadow-lg transition-colors hover:brightness-125 ${d.brand ? "lg:mt-0 lg:shadow-none" : "sm:mt-3 sm:shadow-none"}`}>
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
        .hd-ch { display: inline-block; opacity: 0; transform: translateY(0.35em); }
        .hd-layer[data-on="true"] .hd-ch { animation: hd-ch .8s cubic-bezier(.2,.7,.2,1) calc(var(--d, 0ms) + var(--i) * 22ms) forwards; }
        @keyframes hd-ch { to { opacity: 1; transform: none; } }
        @media (prefers-reduced-motion: reduce) { .hd-ch, .hd-rise, .hd-card { opacity: 1; transform: none; } .hd-layer[data-on="true"] .hd-ch, .hd-layer[data-on="true"] .hd-rise, .hd-layer[data-on="true"] .hd-card { animation: none; } .hd-text { transition: none; } }
      `}</style>
    </section>
  );
}
