import { Cormorant_Garamond, Playfair_Display } from "next/font/google";
import Image from "next/image";

const heading = Playfair_Display({ subsets: ["latin"], weight: "600", style: "italic", display: "swap" });
const serif = Cormorant_Garamond({ subsets: ["latin"], weight: "600", style: "italic", display: "swap" });

/** A fixed pseudo-random sequence, so the gold leaf is the same on the server and in the browser. */
function random(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

/**
 * Flakes of gold leaf scattered along a quarter circle in a 100 × 100 box whose centre is the far corner, so a box half the
 * frame's width follows its rounded end exactly. Thickest in the middle of the arc, like a brush that pressed and lifted.
 */
function flakes(seed: number, count: number, from: number, to: number, spread: number, size: number) {
  const r = random(seed);
  const f = (n: number) => n.toFixed(2);
  return Array.from({ length: count }, () => {
    const t = (r() + r()) / 2;
    const angle = ((from + (to - from) * t) * Math.PI) / 180;
    const weight = Math.sin(t * Math.PI);
    const radius = 100 + (r() - 0.5) * (r() - 0.2) * spread * (0.4 + weight);
    const x = 100 + radius * Math.cos(angle);
    const y = 100 + radius * Math.sin(angle);
    const s = size * (0.25 + r() ** 3 * 1.8) * (0.45 + weight);
    const points = Array.from({ length: 5 }, (_, i) => {
      const a = (i / 5) * Math.PI * 2 + r();
      const d = s * (0.35 + r());
      return `${f(x + Math.cos(a) * d)},${f(y + Math.sin(a) * d)}`;
    }).join(" ");
    return { points, shade: Math.floor(r() * 4) };
  });
}

const GOLD = ["#f7e3a6", "#e3bd63", "#b8862f", "#fff4cf"];
const TOP = flakes(41, 140, 176, 262, 20, 1.3);
const FOOT = flakes(97, 340, 202, 264, 18, 1.3);

function Leaf({ list, className }: { list: typeof TOP; className: string }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" className={`pointer-events-none absolute aspect-square w-1/2 overflow-visible lg:h-1/2 lg:w-auto ${className}`}>
      {list.map((p, i) => (
        <polygon key={i} points={p.points} fill={GOLD[p.shade]} />
      ))}
    </svg>
  );
}

/** One gold thread of the silk: the same sweeping curve, nudged by `i` so a bundle of them fans out and crosses. */
const thread = (i: number, lift: number) => `M -40 ${400 - lift + i * 9} C 180 ${250 - lift + i * 16}, 330 ${520 - lift - i * 5}, 600 ${400 - lift + i * 4} S 1000 ${90 - lift + i * 17}, 1240 ${130 - lift + i * 7}`;

/** Navy silk: broad soft folds, two bundles of fine gold threads sweeping across them and a little gold dust. */
function Silk() {
  const r = random(7);
  return (
    <svg aria-hidden viewBox="0 0 1200 460" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 size-full">
      <defs>
        <linearGradient id="silk-gold" x1="0" x2="1">
          <stop offset="0" stopColor="#b8862f" />
          <stop offset="0.3" stopColor="#f7e3a6" />
          <stop offset="0.55" stopColor="#a87a28" />
          <stop offset="0.82" stopColor="#f4d98e" />
          <stop offset="1" stopColor="#b8862f" />
        </linearGradient>
        <filter id="silk-soft" x="-30%" y="-60%" width="160%" height="220%">
          <feGaussianBlur stdDeviation="26" />
        </filter>
      </defs>
      <g fill="none" filter="url(#silk-soft)" strokeLinecap="round">
        <path d={thread(0, 40)} stroke="#2f3b8f" strokeWidth="90" opacity="0.75" />
        <path d={thread(4, 330)} stroke="#27327c" strokeWidth="110" opacity="0.65" />
        <path d={thread(0, -40)} stroke="#04061a" strokeWidth="80" opacity="0.7" />
        <path d={thread(1, 4)} stroke="#c99a3c" strokeWidth="22" opacity="0.3" />
      </g>
      <g fill="none" stroke="url(#silk-gold)">
        {Array.from({ length: 7 }, (_, i) => (
          <path key={i} d={thread(i, 20)} strokeWidth={i === 2 ? 2.4 : 0.7} opacity={i === 2 ? 0.95 : 0.5} />
        ))}
        {Array.from({ length: 5 }, (_, i) => (
          <path key={`t${i}`} d={thread(i, 325)} strokeWidth={i === 1 ? 1.6 : 0.6} opacity={i === 1 ? 0.8 : 0.4} />
        ))}
      </g>
      <g fill="#f4d98e">
        {Array.from({ length: 130 }, (_, i) => {
          const x = r() * 1200;
          // Dust gathers along the lower bundle of threads, which rises from left to right.
          const y = 430 - x * 0.25 + (r() - 0.5) * (r() * 190);
          return <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r={(0.4 + r() ** 3 * 2).toFixed(2)} opacity={(0.25 + r() * 0.65).toFixed(2)} />;
        })}
      </g>
    </svg>
  );
}

/**
 * The vision inside an arched frame on navy silk, edged with gold leaf: the Abija mark on the left, the statement in the
 * middle and what it is measured by on the right. On narrow screens they stack. The frame's ends are half circles, which the gold leaf follows.
 */
export function VisionFrame({ label, text, measuresLabel, measures }: { label: string; text: string; measuresLabel: string; measures: string[] }) {
  return (
    <section aria-labelledby="vision-heading" className="bg-white px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
      <div className="relative mx-auto max-w-page overflow-hidden rounded-[1.25rem] px-3 py-5 shadow-[0_44px_90px_-44px_rgb(9_12_44/0.85)] sm:px-8 sm:py-7 lg:px-14" style={{ background: "linear-gradient(135deg, #1b2262 0%, #10143f 50%, #080b26 100%)" }}>
        <Silk />
        {/* The frame: a capsule pressed into the paint, with a stepped rim. */}
        <div className="relative mx-auto max-w-[30rem] lg:max-w-none">
          <div aria-hidden className="absolute inset-0 rounded-full border border-[#e3bd63]/25 bg-[#0a0e2e]/80 shadow-[inset_0_18px_50px_rgb(2_3_14/0.75),0_0_0_10px_rgb(255_255_255/0.035),0_0_0_11px_rgb(227_189_99/0.28),0_26px_60px_-20px_rgb(2_3_14/0.8)]" />
          <div aria-hidden className="absolute inset-3 rounded-full border border-[#e3bd63]/30 sm:inset-4" />
          <Leaf list={TOP} className="left-0 top-0" />
          <Leaf list={FOOT} className="bottom-0 right-0 rotate-180" />

          <div className="relative flex flex-col items-center gap-6 px-5 pb-12 pt-8 text-center sm:px-10 lg:flex-row lg:gap-8 lg:px-20 lg:py-11 xl:gap-12 xl:px-24">
            <div data-reveal="up" className="grid size-24 shrink-0 place-items-center rounded-full bg-[#fffaf0] shadow-[0_0_0_6px_rgb(227_189_99/0.28),0_18px_36px_-16px_rgb(0_0_0/0.7)] lg:size-40 xl:size-48">
              <Image src="/abija-logo.png" alt="Abija: Accomplish Great Things" width={579} height={556} sizes="9rem" className="h-auto w-[70%] -translate-y-[3%]" />
            </div>
            <div className="min-w-0 flex-1">
              <p data-reveal="up" className={`${heading.className} flex items-center justify-center gap-3 text-[#e9c877] text-[1.6rem] uppercase tracking-[0.3em] lg:text-[1.9rem]`}>
                <span aria-hidden className="h-px w-8 bg-gradient-to-r from-transparent to-[#e3bd63] lg:w-12" />
                <span className="-mr-[0.3em]">{label}</span>
                <span aria-hidden className="h-px w-8 bg-gradient-to-l from-transparent to-[#e3bd63] lg:w-12" />
              </p>
              {/* On a wide screen the lines break where the statement has them, as on the printed card. */}
              <h2 id="vision-heading" data-reveal="up" className={`${serif.className} mt-3 text-balance text-[#f3dfaa] xl:whitespace-pre-line text-[clamp(0.95rem,0.65rem+0.65vw,1.3rem)] uppercase leading-[2] tracking-[0.04em]`}>
                {text}
              </h2>
            </div>
            {measures.length > 0 && (
              <div data-reveal="up" className="shrink-0 border-t border-[#e3bd63]/30 pt-5 text-left lg:border-l lg:border-t-0 lg:py-3 lg:pl-8">
                <p className="text-[0.78rem] font-bold uppercase tracking-[0.24em] text-[#e3bd63]/80">{measuresLabel}</p>
                <ul className={`${serif.className} mt-3 space-y-2.5 text-[#fdf6e3] text-[1.05rem] uppercase tracking-[0.05em]`}>
                  {measures.map((m) => (
                    <li key={m} className="flex items-center gap-3">
                      <span aria-hidden className="size-1.5 shrink-0 rotate-45 bg-[#e3bd63]" />
                      {m}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
