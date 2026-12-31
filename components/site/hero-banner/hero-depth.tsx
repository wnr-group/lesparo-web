"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { BannerLook } from "./banner-look";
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
export const PAIR: Record<string, { fg: string; hl: string; edge: string; tag?: string; /** The second line sits white on a solid strip of this colour. */ strip?: string; /** First line on phones, where the headline sits on a different part of the picture. */ phoneFg?: string; /** Second line on phones, where its desktop colour would be lost. */ phoneHl?: string }> = {
  "lesparo-gym-premium": { fg: "#ffffff", hl: "#c6f24e", edge: "#14100c" },
  "lesparo-basketball-premium": { fg: "#231a47", hl: "#c4122f", edge: "#fbf3e6", phoneHl: "#231a47" },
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
/**
 * Headline sizes on phones and tablets, in cqw (1% of the banner width), so the words grow and shrink with the screen. Each is
 * set to stay inside the banner and in the clear space above the people: t the first line, h the second, w the block width in %.
 */
const PHONE_TYPE: Record<string, { t: number; h: number; w: number }> = {
  "lesparo-gym-premium": { t: 15, h: 5, w: 92 },
  "lesparo-basketball-premium": { t: 13, h: 4.4, w: 42 },
  "lesparo-street-premium": { t: 10.5, h: 3.4, w: 92 },
  "lesparo-casual-premium": { t: 10.5, h: 5, w: 92 },
  "lesparo-hoodie-premium": { t: 8, h: 8, w: 92 },
  "lesparo-fitness-premium": { t: 9, h: 4.6, w: 64 },
};
/** Drops the full stop at the end of a line, so headlines and tags read cleanly. */
export const dot = (t: string) => t.replace(/\.+$/, "");
/** A headline set letter by letter: each letter springs up in turn, then floats gently. Words stay whole, so lines never break mid-word. */
function Letters({ text, mix }: { text: string; mix?: [{ w: number; c?: string }, { w: number; c?: string }] }) {
  let n = 0;
  const words = text.split(" ");
  return (
    <>
      {words.map((w, wi) => {
        const m = mix && words.length > 1 && (wi === 0 || wi === words.length - 1) ? mix[wi === 0 ? 0 : 1] : mix && words.length === 1 ? mix[0] : undefined;
        return (
        <span key={wi}>
          {wi > 0 && " "}
          <span className="inline-block whitespace-nowrap" style={m ? { fontWeight: m.w, color: m.c } : undefined}>
            {[...w].map((ch, ci) => (
              <span key={ci} className="hd-ch" style={{ ["--i" as string]: n++ }}>
                {ch}
              </span>
            ))}
          </span>
        </span>
        );
      })}
    </>
  );
}
export const keyOf = (image: string) => image.split("/").pop()?.replace(/\.webp$/, "") ?? "";

/**
 * Banner variant "depth": a magazine-cover banner. The headline is set huge across the picture and the person stands in
 * front of the letters; it drifts a little as the pointer moves. The words never hide the product, because the product is in
 * front. A small colour card holds the sentence and the button. No blur, shade or zoom.
 */
export function HeroDepth({ slides, hold, look }: { slides: BannerSlide[]; /** Admin preview: stay on this banner. */ hold?: number; /** Lettering and colours (see banner-look.ts). */ look?: BannerLook }) {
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
      <div ref={root} onPointerMove={drift} tabIndex={0} onKeyDown={(e) => { if (e.key === "ArrowRight") go(i + 1); if (e.key === "ArrowLeft") go(i - 1); }} onTouchStart={(e) => (touch.current = e.touches[0].clientX)} onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1)); }} className={`hd relative mx-auto [container-type:inline-size] aspect-square w-[min(100%-1.5rem,max(20rem,100svh-9rem))] overflow-hidden rounded-[1rem] sm:rounded-[2rem] lg:aspect-auto lg:h-[min(43.5rem,calc(100svh-7rem),52vw)] lg:min-h-[28rem] lg:w-[calc(100%-2.5rem)]`} style={{ background: "#e9e1d4", ...(look ? ({ "--hd-ink": look.ink, "--hd-text": look.text } as React.CSSProperties) : {}) }}>
        {slides.map((s, n) => {
          const on = n === i;
          const d = DEPTH[keyOf(s.image)] ?? { tone: s.ink ?? DEFAULT.ink, edge: s.card ?? DEFAULT.card, fs: 5, boxes: [{ part: "both" as const, left: 5, w: 40, align: "left" as const }] };
          const lk = look ? { ...look, ...look.by?.[keyOf(s.image)] } : undefined;
          const rightCard = s.layout === "right";
          const centerCard = s.layout === "center";
          const topRightCard = s.layout === "top-right";
          const tag = dot(s.label ?? "");
          const base = PAIR[keyOf(s.image)] ?? { fg: "#231a47", hl: "#c94f06", edge: "#fbf4e6" };
          const pr = { ...base, ...look?.pair[keyOf(s.image)] };
          const ty: Type = lk?.type ?? TYPE[keyOf(s.image)] ?? CAMPAIGN;
          const fs = d.fs * (lk?.scale ?? 1);
          const art = PHONE_ART[keyOf(s.image)];
          const phoneSrc = s.imagePhone || (art ? `${dir}/phone/${keyOf(s.image)}.webp` : s.image);
          return (
            <div key={s.image} role="group" aria-roledescription="slide" aria-label={`${n + 1} of ${total}`} aria-hidden={!on} data-on={on} className="hd-layer absolute inset-0">
              {/* 1. the photograph (portrait crop on phones) */}
              {d.brand ? (
                // The client's artwork, whole. The file has spare soft backdrop above and below, so trimming to the banner shape never reaches the design.
                <Image src={s.image + BRAND_VERSION} alt={on ? s.alt : ""} fill fetchPriority={n === 0 ? "high" : "auto"} unoptimized sizes="(min-width:1024px) 100vw, 0px" className="hidden object-cover lg:block" />
              ) : (
                <Image src={s.image} unoptimized={d.full} alt={on ? s.alt : ""} fill fetchPriority={n === 0 ? "high" : "auto"} sizes="(min-width:1024px) 100vw, 0px" className="hidden object-cover lg:block" style={{ objectPosition: d.focus ?? s.focus }} />
              )}
              <Image src={d.brand ? phoneSrc + BRAND_VERSION : phoneSrc} alt={on ? s.alt : ""} fill fetchPriority={n === 0 ? "high" : "auto"} sizes="(min-width:1024px) 0px, 100vw" className={`lg:hidden ${s.imagePhone || art ? "object-cover" : "object-contain"}`} />

              {/* Phones and tablets: the headline sits on the picture itself, in the clear space above the people. */}
              {d.boxes.length > 0 && (() => {
                const size = PHONE_TYPE[keyOf(s.image)] ?? { t: 11, h: 5, w: 80 };
                const fg = pr.phoneFg ?? pr.fg;
                // A thin halo in the opposite tone keeps the letters readable over any part of the photograph.
                const light = /^#(f|e)/i.test(fg);
                const halo = light ? "0 1px 2px rgb(20 12 8 / 0.75), 0 0 14px rgb(20 12 8 / 0.45)" : "0 1px 2px rgb(255 255 255 / 0.9), 0 0 14px rgb(255 255 255 / 0.7)";
                const mixed = (text: string, mix?: [{ w: number; c?: string }, { w: number; c?: string }]) =>
                  mix ? text.split(" ").map((w, k, all) => <span key={k} style={{ fontWeight: mix[k === all.length - 1 && k ? 1 : 0].w > 400 ? 800 : 400, color: mix[k === all.length - 1 && k ? 1 : 0].c }}>{k ? " " : ""}{w}</span>) : text;
                return (
                  <div className={`pointer-events-none absolute top-[4%] z-[4] lg:hidden ${art === "right" ? "right-[4%] text-right" : "left-[4%]"}`} style={{ width: `${size.w}%`, textShadow: halo }}>
                    {tag && (
                      <p className="mb-[1.6cqw] font-sans font-bold tracking-[0.14em]" style={{ fontSize: "max(0.7rem, 3cqw)", lineHeight: 1.3, color: pr.tag ?? fg }}>
                        {tag}
                      </p>
                    )}
                    <p role="heading" aria-level={2} style={{ color: fg, fontSize: `${size.t}cqw`, fontFamily: ty.fam, fontWeight: Math.max(ty.w, 400), fontStyle: ty.it ? "italic" : "normal", textTransform: ty.up ? "uppercase" : "none", letterSpacing: ty.ls, lineHeight: 1.08, textWrap: "balance" }}>
                      {lk?.titleImage ? (
                        <>
                          <span className="sr-only">{dot(s.title)}</span>
                          <img src={lk.titleImage.src} alt="" aria-hidden width={1400} height={Math.round(1400 * lk.titleImage.ratio)} className={art === "right" ? "ml-auto" : ""} style={{ width: "62cqw", height: "auto", marginBottom: "-4cqw" }} />
                        </>
                      ) : (
                        <span className="block">{mixed(dot(s.title), lk?.mixTitle)}</span>
                      )}
                      <span className="mt-[1.4cqw] block" style={{ color: pr.phoneHl ?? pr.hl, fontSize: `${size.h}cqw`, fontFamily: ty.hlFam, fontWeight: Math.max(ty.hlW ?? 500, 500), fontStyle: ty.hlIt ? "italic" : undefined, letterSpacing: `min(${ty.hlLs ?? "0em"}, 0.2em)`, textTransform: lk?.minimal ? "uppercase" : undefined, lineHeight: 1.25 }}>
                        <span style={strip(pr.strip)}>{mixed(dot(s.highlight), lk?.mixHl)}</span>
                      </span>
                    </p>
                  </div>
                );
              })()}

              {/* 2. the giant headline, behind the person */}
              <div className="hd-text pointer-events-none absolute inset-0 z-[4] hidden lg:block" style={{ color: pr.fg }}>
                {d.tagCenter && tag && (
                  <div className="absolute left-0 right-0 top-[5%] text-center font-sans font-bold uppercase tracking-[0.22em]" style={{ fontSize: "max(0.7rem, 1.02cqw)", color: pr.tag ?? pr.fg, textShadow: "none" }}>
                    <span className="hd-rise block" style={{ ["--d" as string]: "0ms" }}>{tag}</span>
                  </div>
                )}
                {d.boxes.map((bx, bi) => (
                  <div key={bx.part} className={d.tagCenter ? "absolute top-[12%]" : "absolute top-[10%]"} style={{ left: bx.left !== undefined ? "2rem" : undefined, right: bx.right !== undefined ? "2rem" : undefined, top: bx.top !== undefined ? `${bx.top}%` : undefined, width: `${bx.w}%`, textAlign: bx.align, fontSize: `${fs}cqw`, textWrap: "balance", transform: ty.rot ? `rotate(${ty.rot}deg)` : undefined, transformOrigin: bx.align === "right" ? "100% 50%" : "0 50%", fontFamily: ty.fam, fontWeight: ty.w, fontStyle: ty.it ? "italic" : "normal", textTransform: ty.up ? "uppercase" : "none", letterSpacing: ty.ls, lineHeight: ty.lh, textShadow: "none", ...(d.plate ? { width: "max-content", background: pr.edge, borderRadius: "0.35em", padding: "0.35em 0.5em 0.4em", textShadow: "none" } : {}), ...(d.alongBottom ? { top: "auto", bottom: "5.25rem", width: "max-content" } : {}) }}>
                    {bi === 0 && tag && !d.tagCenter && (
                      <span className="hd-rise mb-3 block font-sans" style={{ ["--d" as string]: "0ms", fontSize: "0px", lineHeight: 1.2 }}>
                        <span className="inline-block rounded-full font-extrabold tracking-[0.2em]" style={{ color: pr.tag ?? pr.fg, fontSize: "max(0.8rem, 1.3cqw)", padding: "0", textShadow: "none", ...(lk?.eyebrow && { fontWeight: lk.eyebrow.w, letterSpacing: lk.eyebrow.ls }) }}>
                          {lk?.eyebrowAccent && tag.includes(". ") ? (<><span style={{ color: lk.eyebrowAccent }}>{tag.slice(0, tag.indexOf(". ") + 1)}</span>{tag.slice(tag.indexOf(". ") + 1)}</>) : tag}
                        </span>
                      </span>
                    )}
                    {(bx.part === "both" || bx.part === "title") && <span className="block" style={{ ["--d" as string]: "70ms" }}>{lk?.titleImage ? (<><span className="sr-only">{dot(s.title)}</span><img src={lk.titleImage.src} alt="" aria-hidden width={1400} height={Math.round(1400 * lk.titleImage.ratio)} style={{ width: lk.titleImage.width, height: "auto", maxWidth: "none", display: "block", marginBottom: "-0.5em" }} /></>) : lk?.split ? (() => { const w = dot(s.title).split(" "); const last = w.pop() ?? ""; return (<><span className="block text-left"><Letters text={w.join(" ")} mix={lk.mixTitle} /></span><span className="block text-right"><Letters text={last} mix={lk.mixTitle} /></span></>); })() : <Letters text={dot(s.title)} mix={lk?.mixTitle} />}</span>}
                    {lk?.minimal && lk.ornament && <span aria-hidden className="my-[0.7em] flex w-full items-center gap-[0.8em] opacity-80" style={{ fontSize: "0.3em" }}><i className="h-px flex-1" style={{ background: "currentColor" }} /><i className="size-[0.28em] rotate-45" style={{ background: "currentColor" }} /><i className="h-px flex-1" style={{ background: "currentColor" }} /></span>}
                    {lk?.minimal && !lk.ornament && <span aria-hidden className="my-[0.7em] block h-px w-[5em] opacity-70" style={{ fontSize: "0.3em", background: "currentColor", marginLeft: bx.align === "left" ? 0 : "auto", marginRight: bx.align === "right" ? 0 : "auto" }} />}
                    {(bx.part === "both" || bx.part === "highlight") && <span className="block" style={{ ["--d" as string]: "420ms", fontFamily: ty.hlFam, fontStyle: ty.hlIt ? "italic" : undefined, fontWeight: ty.hlW, fontSize: ty.hlScale ? `${ty.hlScale}em` : undefined, letterSpacing: ty.hlLs, ...(lk?.minimal && { textTransform: "uppercase" }) }}><span style={{ color: pr.hl, ...strip(pr.strip) }}><Letters text={dot(s.highlight)} mix={lk?.mixHl} /></span></span>}
                    {/* The sentence follows the headline as plain text on the picture: no white card, no button. */}
                    {bi === d.boxes.length - 1 && !d.brand && (
                      <span className="hd-rise mt-4 block max-w-full font-sans not-italic normal-case" style={{ ["--d" as string]: "600ms", letterSpacing: "normal", lineHeight: 1.4, fontSize: "max(0.8rem, 1.15cqw)", fontWeight: 500, textShadow: "none", color: lk?.sentenceColor ?? pr.fg, fontFamily: "var(--hd-text, var(--font-sans))", marginLeft: bx.align === "left" ? 0 : "auto", marginRight: bx.align === "right" ? 0 : "auto" }}>
                        {dot(s.text)}
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {/* 3. the person, cut out of the same picture, in front of the letters */}
              {d.cut && <Image src={`${dir}/depth/${d.cut}.webp`} alt="" aria-hidden fill sizes="(min-width:1024px) 100vw, 0px" className="pointer-events-none z-[3] hidden object-cover lg:block" style={{ objectPosition: d.focus ?? s.focus }} />}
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
        .hd-text { transform: none; }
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
