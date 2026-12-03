"use client";

import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Cta = { label: string; href: string };
/** Where the text sits on a wide screen: left, right, or centred at the top. The picture sits on the opposite side. */
type Layout = "left" | "right" | "center" | "top-right";
/** A full-bleed campaign banner: the photograph under a dark fade, white headline, yellow button. */
type PhotoSlide = { kind: "photo"; id: string; eyebrow?: string; a: string; b: string; text: string; cta: Cta; img: string; imgM: string; pos: [number, number]; alt: string; bg: string; shade: boolean; layout: Layout; look: Look; card: string; ink: string; accent: string };
/** A cut-out model on a pastel field with a bold shape behind (off by default, see SHOW_CUTOUT_CAMPAIGNS). */
type Campaign = { kind: "campaign"; id: string; a: string; b: string; text: string; cta: Cta; img: string; alt: string; bg: string; shape: "lifestyle" | "energy" | "minimal" };
type Slide = PhotoSlide | Campaign;

const NAVY = "#0c0f2e";
const BRAND = "Abija Exports · Erode, Tamil Nadu";

/** One banner as the admin saved it: a wide picture (the 2200:1228 shape) and optionally a 9:16 phone picture. */
export type BannerSlide = { label: string; title: string; highlight: string; text: string; buttonLabel: string; buttonLink: string; image: string; imagePhone: string; focus: string; alt: string; shade?: boolean; layout?: Layout; look?: Look; card?: string; ink?: string; accent?: string };

const toPhoto = (s: BannerSlide, n: number): PhotoSlide => ({
  kind: "photo",
  id: `${n}-${s.image}`,
  eyebrow: s.label || undefined,
  a: s.title,
  b: s.highlight,
  text: s.text,
  cta: { label: s.buttonLabel, href: s.buttonLink },
  img: s.image,
  imgM: s.imagePhone || s.image,
  pos: s.focus.split(" ").map((v) => Number.parseInt(v, 10)) as [number, number],
  alt: s.alt,
  bg: "#ece5da",
  shade: s.shade !== false,
  layout: s.layout ?? "left",
  look: s.look ?? "pill",
  card: s.card ?? "#f4efe6",
  ink: s.ink ?? "#26201a",
  accent: s.accent ?? "#b4532a",
});

// The pastel cut-out campaign slides. They carry the same messages as the first photo banners, so they are off by default.
// Set to true to play them after the photo banners.
const SHOW_CUTOUT_CAMPAIGNS = false;
const CAMPAIGNS: Campaign[] = [
  { kind: "campaign", id: "lifestyle", a: "Everyday Wear.", b: "Made to Move.", text: "Discover thoughtfully crafted apparel for everyday comfort and style.", cta: { label: "Shop Collection", href: "/shop" }, img: "/hero/banner-gents.webp", alt: "Model in a LESPARO polo and relaxed trousers", bg: "linear-gradient(115deg,#cfe3fb 0%,#eef3fb 45%,#fbe6d8 100%)", shape: "lifestyle" },
  { kind: "campaign", id: "energy", a: "Move Better.", b: "Live Brighter.", text: "Premium casualwear for every generation.", cta: { label: "Shop Collection", href: "/collections/gents-tracks" }, img: "/hero/banner-move.webp", alt: "Model in a LESPARO tee and cargo track pants", bg: "linear-gradient(115deg,#b9d4f6 0%,#dbe8fa 60%,#eaf2fc 100%)", shape: "energy" },
  { kind: "campaign", id: "minimal", a: "Style in", b: "Every Stitch.", text: "Knitted & woven fabrics from Erode.", cta: { label: "Shop Collection", href: "/shop" }, img: "/hero/banner-beige.webp", alt: "Model in a LESPARO tee and cargo pants", bg: "linear-gradient(115deg,#f8f2ea 0%,#efe9f6 55%,#e6ecfa 100%)", shape: "minimal" },
];
const THUMBS = [
  { src: "/looks/c5.jpg", label: "T-shirts", href: "/shop" },
  { src: "/looks/c1.jpg", label: "Track pants", href: "/collections/gents-tracks" },
  { src: "/looks/c4.jpg", label: "Cargo wear", href: "/collections/gents-tracks" },
];
const MS = 4000;
const SUN = "#ffd23f";
/**
 * Hero banner: full-bleed banners in one format, set in the admin (Homepage). A counter with a progress line, pause, arrows and
 * swipe control them, and the controls are light because every banner is dark. It advances by itself (every 4 seconds), stops only
 * when the pause button is pressed (hovering does not pause it). Reduced motion keeps the automatic advance (with a plain fade) but
 * removes the entrance and drift animation.
 */
export function HeroBanner({ slides: banners, hold }: { slides: BannerSlide[]; /** Admin preview: stay on this banner. */ hold?: number }) {
  const slides: Slide[] = [...banners.filter((s) => s.image).map(toPhoto), ...(SHOW_CUTOUT_CAMPAIGNS ? CAMPAIGNS : [])];
  const total = slides.length;
  const [turn, setI] = useState(0);
  const i = hold !== undefined && hold < total ? hold : turn < total ? turn : 0;
  // The srcset next/image would use for the first banner's wide picture, for the media-scoped preload below.
  const first = slides[0]?.kind === "photo" ? getImageProps({ src: slides[0].img, alt: "", fill: true, sizes: "100vw" }).props : null;
  const [userPaused, setUserPaused] = useState(false);
  const touch = useRef(0);
  // Only the banner on screen asks for its pictures at first, so they do not compete with the one that decides how fast the page
  // looks loaded. The neighbouring banners start loading once the page itself has finished, well before the 4 second turn.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const go = () => (typeof requestIdleCallback === "function" ? requestIdleCallback(() => setReady(true), { timeout: 1500 }) : setTimeout(() => setReady(true), 300));
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
    return () => window.removeEventListener("load", go);
  }, []);
  // The banners keep turning on their own, even with the pointer over them. Only the pause button stops them.
  const running = !userPaused && hold === undefined;
  // Photo banners are dark, so the controls turn light while one is showing.
  const light = slides[i]?.kind === "photo";

  const go = (n: number) => setI(((n % total) + total) % total);
  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => setI((v) => (v + 1) % total), MS);
    return () => clearTimeout(t);
  }, [i, running, total]);

  const pad = (n: number) => String(n).padStart(2, "0");
  if (!total) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="LESPARO campaigns and categories"
      className="hb relative overflow-hidden py-3 sm:py-5"
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const d = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(d) > 50) go(i + (d < 0 ? 1 : -1));
      }}
    >
      {/* The first banner's wide picture is fetched early on wide screens only. A plain priority hint cannot say "not on phones", so a
          media-scoped preload does it: phones download just their own tall picture. */}
      {first && <link rel="preload" as="image" media="(min-width: 640px)" imageSrcSet={first.srcSet} imageSizes="100vw" fetchPriority="high" />}
      <div className="relative mx-auto h-[40rem] w-[calc(100%-1.5rem)] overflow-hidden rounded-[1.5rem] sm:h-[min(46rem,calc(100svh-6.5rem))] sm:min-h-[32rem] sm:w-[calc(100%-2.5rem)] sm:rounded-[2rem]">
        {slides.map((s, n) => {
          const on = n === i;
          const near = n === i || (ready && (Math.abs(n - i) <= 1 || (i === 0 && n === total - 1) || (i === total - 1 && n === 0)));
          const photo = s.kind === "photo";
          return (
            <div key={s.id} role="group" aria-roledescription="slide" aria-label={`${n + 1} of ${total}`} aria-hidden={!on} data-on={on} className="hb-slide absolute inset-0" style={{ background: s.bg, ...(s.kind === "photo" ? { ["--card" as string]: s.card, ["--ink" as string]: s.ink, ["--acc" as string]: s.accent } : {}) }}>
              {s.kind === "photo" && (
                <>
                  {/* The photograph fills the whole banner, sharp. Its focus point decides what stays in view when the banner is wider than the picture. */}
                  {near && (
                    <>
                      <Image src={s.img} alt={on ? s.alt : ""} fill sizes="(min-width:640px) 100vw, 0px" className="hb-photo hidden object-cover sm:block" style={{ objectPosition: `${s.pos[0]}% ${s.pos[1]}%` }} />
                      <Image src={s.imgM} alt={on ? s.alt : ""} fill priority={n === 0} sizes="(min-width:640px) 0px, 100vw" className="hb-photo object-cover sm:hidden" />
                    </>
                  )}
                </>
              )}
              {s.kind === "campaign" && s.shape === "lifestyle" && (
                <>
                  <span aria-hidden className="hb-circle" style={{ right: "4%", top: "-14%", width: "34rem", height: "34rem", background: "rgba(255,255,255,.55)" }} />
                  <span aria-hidden className="hb-circle" style={{ right: "26%", bottom: "-24%", width: "26rem", height: "26rem", background: "rgba(251,214,196,.7)" }} />
                </>
              )}
              {s.kind === "campaign" && s.shape === "energy" && <span aria-hidden className="hb-band" />}
              {s.kind === "campaign" && s.shape === "minimal" && <span aria-hidden className="hb-arch" />}

              {s.kind === "campaign" && (
                <div className="hb-fig absolute bottom-0 right-0 h-[58%] w-full sm:h-[62%] lg:right-[5%] lg:h-[96%] lg:w-[48%]">
                  {near && <Image src={s.img} alt={on ? s.alt : ""} fill sizes="(min-width:1024px) 46vw, 90vw" className="object-contain object-bottom drop-shadow-[0_30px_30px_rgba(38,46,134,0.25)]" />}
                </div>
              )}

              {s.kind === "photo" && <PhotoText s={s} on={on} />}
              {s.kind === "campaign" && (
                <div className="relative z-10 mx-auto flex h-full max-w-[88rem] flex-col justify-start px-5 pt-9 sm:px-8 lg:justify-center lg:pt-0">
                  <p className="hb-up text-[0.72rem] font-semibold uppercase tracking-[0.22em] text-ink-soft">LESPARO by Abija Exports</p>
                  <p role="heading" aria-level={2} className="hb-up font-display mt-4 max-w-[44rem] font-bold leading-[0.98] tracking-[-0.04em] text-ink" style={{ ["--d" as string]: "90ms", fontSize: "clamp(2.6rem, 1rem + 4vw, 5rem)" }}>
                    {s.a}
                    <span className="block text-indigo">{s.b}</span>
                  </p>
                  <p className="hb-up mt-4 max-w-sm text-base leading-relaxed text-ink-soft sm:text-lg" style={{ ["--d" as string]: "190ms" }}>
                    {s.text}
                  </p>
                  <div className="hb-up mt-6 flex flex-wrap gap-3" style={{ ["--d" as string]: "290ms" }}>
                    {s.cta.label && (
                      <Link href={s.cta.href} tabIndex={on ? 0 : -1} className="hb-cta inline-flex bg-ink text-white hover:bg-indigo">
                        {s.cta.label} <ArrowRight className="size-4" aria-hidden />
                      </Link>
                    )}
                    <Link href="/wholesale#enquire" tabIndex={on ? 0 : -1} className="hb-cta inline-flex border border-ink/25 bg-white/50 text-ink hover:border-ink hover:bg-white">
                      Wholesale Enquiry <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  </div>
                </div>
              )}

              {s.kind === "campaign" && s.shape === "minimal" && (
                <ul className="hb-up absolute right-5 top-1/2 z-10 hidden -translate-y-1/2 flex-col gap-3 lg:flex xl:right-10" style={{ ["--d" as string]: "420ms" }}>
                  {THUMBS.map((t) => (
                    <li key={t.label}>
                      <Link href={t.href} tabIndex={on ? 0 : -1} aria-label={t.label} className="relative block size-20 overflow-hidden rounded-2xl bg-white shadow-[0_14px_30px_-16px_rgba(38,46,134,0.5)] ring-1 ring-white transition-transform hover:-translate-y-1">
                        <Image src={t.src} alt="" fill sizes="80px" className="object-cover" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}

        {/* Controls: counter with a progress line, pause and arrows. The counter is light over a photograph. */}
        <div className="absolute inset-x-5 bottom-5 z-20 flex items-center justify-between gap-4 sm:inset-x-8 lg:bottom-6">
          <div className={`flex items-center gap-3 text-[0.72rem] font-semibold tabular-nums tracking-[0.14em] transition-colors duration-500 ${light ? "rounded-full bg-white/90 px-3.5 py-2 text-[#26201a]" : "text-ink"}`}>
            <span aria-live="off">{pad(i + 1)}</span>
            <span aria-hidden className={`block h-[3px] w-20 overflow-hidden rounded-full transition-colors duration-500 sm:w-32 ${light ? "bg-black/15" : "bg-ink/20"}`}>
              <span key={`${i}-${running}`} className="block h-full rounded-full" style={{ background: light ? "#26201a" : NAVY, ...(running ? { animation: `hb-fill ${MS}ms linear forwards` } : { width: "100%" }) }} />
            </span>
            <span className={light ? "text-black/45" : "text-ink/50"}>{pad(total)}</span>
          </div>
          <div className="flex gap-2">
            <button type="button" aria-label={userPaused ? "Play banner" : "Pause banner"} onClick={() => setUserPaused((p) => !p)} className="hb-arrow">
              {userPaused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
            </button>
            <button type="button" aria-label="Previous banner" onClick={() => go(i - 1)} className="hb-arrow">
              <ArrowLeft className="size-4" aria-hidden />
            </button>
            <button type="button" aria-label="Next banner" onClick={() => go(i + 1)} className="hb-arrow">
              <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>

      <style>{`
        .hb-slide { opacity: 0; pointer-events: none; transition: opacity .8s var(--ease-out-soft); }
        .hb-slide[data-on="true"] { opacity: 1; pointer-events: auto; }
        .hb-circle { position: absolute; border-radius: 50%; }
        .hb-band { position: absolute; inset: 0 0 0 auto; width: 62%; background: #ffd23f; clip-path: polygon(34% 0, 82% 0, 44% 100%, 0 100%); }
        .hb-arch { position: absolute; right: 12%; bottom: 0; width: min(30rem, 42vw); height: 88%; border-radius: 999px 999px 0 0; background: linear-gradient(180deg, #e5dcf6, #d6e4fa); }
        @media (max-width: 1023px) { .hb-band { width: 100%; clip-path: polygon(30% 35%, 100% 35%, 100% 100%, 0 100%); } .hb-arch { right: 8%; width: 70vw; height: 62%; } }
        .hb-fig { transform: translateX(8%); opacity: 0; }
        .hb-slide[data-on="true"] .hb-fig { animation: hb-in 1.1s var(--ease-out-soft) .15s forwards; }
        .hb-slide[data-on="true"] .hb-band { animation: hb-wipe 1s var(--ease-out-soft) both; }
        @keyframes hb-in { to { opacity: 1; transform: none; } }
        @keyframes hb-wipe { from { transform: translateX(14%); opacity: 0; } }
        .hb-up { opacity: 0; transform: translateY(22px); }
        .hb-slide[data-on="true"] .hb-up { animation: hb-rise .9s var(--ease-out-soft) var(--d, 0ms) forwards; }
        @keyframes hb-rise { to { opacity: 1; transform: none; } }
        @keyframes hb-fill { from { width: 0; } to { width: 100%; } }

        /* Photo banners. */

        .hb-cta { align-items: center; gap: .6rem; height: 3rem; padding: 0 1.5rem; border-radius: 999px; font-size: .85rem; font-weight: 600; transition: background-color .3s, color .3s, border-color .3s, transform .3s var(--ease-out-soft); }
        .hb-cta:active { transform: scale(.97); }
        .hb-arrow { display: grid; place-items: center; width: 2.5rem; height: 2.5rem; border-radius: 999px; background: #fff; color: #0c0f2e; box-shadow: 0 8px 20px -10px rgb(12 15 46 / .5); transition: transform .3s var(--ease-out-soft); }
        .hb-arrow:hover { transform: scale(1.08); }
        @media (prefers-reduced-motion: reduce) { .hb-fig, .hb-up { opacity: 1; transform: none; animation: none !important; } .hb-band { animation: none !important; } .hb-photo { transform: none; transition: none; } }
      `}</style>
    </section>
  );
}

/** How a photo banner's text is dressed. Each banner can use a different one so the slides do not all read the same way. */
type Look = "pill" | "chip" | "editorial" | "lines" | "outline" | "marker" | "stack" | "minimal";

function PhotoText({ s, on }: { s: PhotoSlide; on: boolean }) {
  const L = s.look;
  const side = s.layout === "right" ? "sm:right-[4%]" : "sm:left-[4%]";
  const D = (ms: string) => ({ ["--d" as string]: ms });
  const hd = "hb-up font-display mt-3 tracking-[-0.03em]";
  const small = { fontSize: "clamp(1.9rem, 0.9rem + 2.5vw, 3.5rem)" };

  const eyebrow = !s.eyebrow ? null : L === "chip" ? (
    <p className="hb-up w-fit rounded-[4px] px-2.5 py-1 text-[0.68rem] font-extrabold uppercase tracking-[0.12em]" style={{ background: "var(--acc)", color: "var(--card)" }}>{s.eyebrow}</p>
  ) : L === "editorial" ? (
    <p className="hb-up flex items-center gap-3 text-[0.92rem] italic" style={{ color: "var(--ink)", fontFamily: "Georgia, 'Times New Roman', serif" }}>
      <span aria-hidden className="h-px w-8" style={{ background: "var(--acc)" }} />
      {s.eyebrow}
    </p>
  ) : L === "lines" ? (
    <p className="hb-up flex items-center gap-3 text-[0.66rem] font-semibold uppercase tracking-[0.24em]" style={{ color: "var(--ink)" }}>
      <span aria-hidden className="h-px w-6" style={{ background: "var(--acc)" }} />
      {s.eyebrow}
    </p>
  ) : L === "outline" ? (
    <p className="hb-up w-fit -skew-x-6 border-l-4 pl-2.5 text-[0.74rem] font-black uppercase italic tracking-[0.1em]" style={{ borderColor: "var(--acc)", color: "var(--ink)" }}>{s.eyebrow}</p>
  ) : L === "marker" ? (
    <p className="hb-up text-[0.7rem] font-bold uppercase tracking-[0.18em]" style={{ color: "var(--ink)" }}>{s.eyebrow} <span style={{ color: "var(--acc)" }}>/</span></p>
  ) : L === "stack" ? (
    <p className="hb-up text-[0.7rem] font-semibold uppercase tracking-[0.28em]" style={{ color: "var(--acc)" }}>{s.eyebrow}</p>
  ) : L === "minimal" ? (
    <p className="hb-up text-[0.66rem] font-medium uppercase tracking-[0.3em]" style={{ color: "var(--ink)", opacity: 0.7 }}>{s.eyebrow}</p>
  ) : (
    <p className="hb-up flex w-fit items-center gap-2 rounded-full px-3 py-1 text-[0.66rem] font-semibold uppercase tracking-[0.14em]" style={{ background: "var(--acc)", color: "var(--card)" }}>{s.eyebrow}</p>
  );

  const heading =
    L === "chip" ? (
      <p role="heading" aria-level={2} className={`${hd} font-extrabold uppercase leading-[0.95]`} style={{ ...D("90ms"), ...small, color: "var(--ink)" }}>
        {s.a}
        <span className="block" style={{ color: "var(--acc)" }}>{s.b}</span>
      </p>
    ) : L === "editorial" ? (
      <p role="heading" aria-level={2} className={`${hd} font-light leading-[1.02]`} style={{ ...D("90ms"), ...small, color: "var(--ink)" }}>
        {s.a}
        <span className="block font-normal italic" style={{ color: "var(--acc)", fontFamily: "Georgia, 'Times New Roman', serif" }}>{s.b}</span>
      </p>
    ) : L === "lines" ? (
      <p role="heading" aria-level={2} className={`${hd} font-bold leading-[1.04]`} style={{ ...D("90ms"), ...small, color: "var(--ink)" }}>
        {s.a} <span style={{ color: "var(--acc)" }}>{s.b}</span>
      </p>
    ) : L === "outline" ? (
      <p role="heading" aria-level={2} className={`${hd} font-black uppercase italic leading-[0.92]`} style={{ ...D("90ms"), ...small, color: "var(--ink)" }}>
        {s.a}
        <span className="block" style={{ color: "transparent", WebkitTextStroke: "2px var(--acc)" }}>{s.b}</span>
      </p>
    ) : L === "marker" ? (
      <p role="heading" aria-level={2} className={`${hd} font-bold leading-[1.05]`} style={{ ...D("90ms"), ...small, color: "var(--ink)" }}>
        {s.a}
        <span className="mt-2 block w-fit px-3 pb-1" style={{ background: "var(--acc)", color: "var(--card)", transform: "skewX(-6deg)" }}>
          <span className="inline-block" style={{ transform: "skewX(6deg)" }}>{s.b}</span>
        </span>
      </p>
    ) : L === "stack" ? (
      <p role="heading" aria-level={2} className={`${hd} flex flex-col leading-none`} style={D("90ms")}>
        <span className="text-[0.95rem] font-semibold uppercase tracking-[0.26em]" style={{ color: "var(--ink)" }}>{s.a}</span>
        <span className="mt-2 font-extrabold tracking-[-0.05em]" style={{ color: "var(--acc)", fontSize: "clamp(2.8rem, 1rem + 4.6vw, 5.4rem)" }}>{s.b}</span>
      </p>
    ) : L === "minimal" ? (
      <p role="heading" aria-level={2} className={`${hd} font-light uppercase leading-[1.15] tracking-[0.1em]`} style={{ ...D("90ms"), fontSize: "clamp(1.6rem, 0.8rem + 1.9vw, 2.8rem)", color: "var(--ink)" }}>
        {s.a}
        <span className="block font-semibold" style={{ color: "var(--acc)" }}>{s.b}</span>
      </p>
    ) : (
      <p role="heading" aria-level={2} className={`${hd} font-bold leading-[0.98]`} style={{ ...D("90ms"), ...small, color: "var(--ink)" }}>
        {s.a}
        <span className="block" style={{ color: "var(--acc)" }}>{s.b}</span>
      </p>
    );

  const btn = {
    editorial: "border-b-2 pb-1",
    chip: "rounded-md",
    outline: "rounded-sm",
    minimal: "border",
  } as Record<string, string>;

  return (
    <div
      className={`hb-card absolute inset-x-3 bottom-16 z-10 rounded-2xl p-5 sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:w-[min(28%,25rem)] sm:-translate-y-1/2 sm:rounded-3xl sm:p-6 lg:p-7 ${side}`}
      style={{ background: "var(--card)", color: "var(--ink)" }}
    >
      {eyebrow}
      {heading}
      <p className={`hb-up mt-3 hidden text-[0.95rem] leading-relaxed sm:block ${L === "editorial" ? "italic" : ""} ${L === "minimal" ? "font-light tracking-wide" : ""}`} style={{ ...D("190ms"), color: "var(--ink)", opacity: 0.82 }}>
        {s.text}
      </p>
      <div className="hb-up mt-4 flex flex-wrap items-center gap-x-5 gap-y-2" style={D("290ms")}>
        {s.cta.label &&
          (L === "editorial" ? (
            <Link href={s.cta.href} tabIndex={on ? 0 : -1} className="inline-flex h-11 items-center gap-2 border-b-2 text-[0.92rem] font-semibold" style={{ borderColor: "var(--acc)", color: "var(--ink)" }}>
              {s.cta.label} <ArrowRight className="size-4" aria-hidden />
            </Link>
          ) : (
            <Link
              href={s.cta.href}
              tabIndex={on ? 0 : -1}
              className={`hb-cta inline-flex ${btn[L] ?? ""}`}
              style={L === "minimal" ? { borderColor: "var(--ink)", color: "var(--ink)", borderRadius: 999 } : { background: "var(--ink)", color: "var(--card)", ...(btn[L] ? { borderRadius: L === "chip" ? 6 : 3 } : {}) }}
            >
              {s.cta.label} <ArrowRight className="size-4" aria-hidden />
            </Link>
          ))}
        <Link href="/wholesale#enquire" tabIndex={on ? 0 : -1} className="hidden text-[0.8rem] font-semibold underline underline-offset-4 sm:inline" style={{ color: "var(--ink)", opacity: 0.75 }}>
          Wholesale enquiry
        </Link>
      </div>
    </div>
  );
}
