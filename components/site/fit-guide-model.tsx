"use client";

import { useState } from "react";
import { FIT_GUIDE } from "@/lib/catalogue/size-charts";

/**
 * Trouser fit guide drawn as vector line art, like a tech-pack spec sheet.
 * Every measurement shown comes from FIT_GUIDE in lib/catalogue/size-charts.ts, so that is the one place to edit them.
 * Leg widths are drawn from the same numbers, so the shapes follow the data.
 */

const FITS = [
  { hemY: 292, note: "Closest to the leg, with the narrowest opening." },
  { hemY: 292, note: "Straight and easy from thigh to ankle." },
  { hemY: 262, note: "Tapered, and ends above the ankle." },
];

const CX = 130;
const BAND_TOP = 40;
const BAND_BOTTOM = 54;
const CROTCH_Y = 112;
const THIGH_Y = 122;
const KNEE_Y = 206;
const PX_PER_INCH = 1.6;
const WAIST_HALF = 38;

/** "16¾"" -> 16.75 */
function inches(v: string): number {
  const frac: Record<string, number> = { "¼": 0.25, "½": 0.5, "¾": 0.75 };
  const n = parseFloat(v) || 0;
  const f = Object.keys(frac).find((k) => v.includes(k));
  return n + (f ? frac[f] : 0);
}

function Panel({ index }: { index: number }) {
  const { hemY, note } = FITS[index];
  const name = FIT_GUIDE.fits[index];
  const val = (row: number) => FIT_GUIDE.rows[row].values[index];

  // Width of one leg at each level, from the measurements.
  const thighW = inches(val(1)) * PX_PER_INCH;
  const kneeW = inches(val(2)) * PX_PER_INCH;
  const hemW = inches(val(3)) * PX_PER_INCH;
  // How far the inner edge sits from the centre line at each level.
  const gap = { thigh: 1.5, knee: 3, hem: 4.5 };

  const out = { waist: CX - WAIST_HALF, thigh: CX - gap.thigh - thighW, knee: CX - gap.knee - kneeW, hem: CX - gap.hem - hemW };
  const inn = { thigh: CX - gap.thigh, knee: CX - gap.knee, hem: CX - gap.hem };

  const leg = `M${out.waist} ${BAND_BOTTOM} Q${out.thigh - 3} 92 ${out.thigh} ${THIGH_Y} L${out.knee} ${KNEE_Y} L${out.hem} ${hemY} L${inn.hem} ${hemY} L${inn.knee} ${KNEE_Y} L${inn.thigh} ${THIGH_Y} L${CX} ${CROTCH_Y} L${CX} ${BAND_BOTTOM} Z`;
  const mirror = `matrix(-1 0 0 1 ${CX * 2} 0)`;

  const rows = [
    { label: "Waist size", y: (BAND_TOP + BAND_BOTTOM) / 2, x: out.waist },
    { label: "Thighs", y: THIGH_Y, x: out.thigh },
    { label: "Knees", y: KNEE_Y, x: out.knee },
    { label: "Bottom opening", y: hemY - 5, x: out.hem },
  ];

  return (
    <figure className="flex flex-col rounded-lg border border-line bg-white">
      <figcaption className="mx-auto -mt-px w-[62%] rounded-b-md bg-indigo-deep py-1.5 text-center text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-white">
        {name}
      </figcaption>

      <svg viewBox="0 0 260 306" role="img" aria-label={`${name}: ${FIT_GUIDE.rows.map((r) => `${r.label} ${r.values[index]}`).join(", ")}`} className="mx-auto mt-1 w-full max-w-[24rem]">
        {/* Trousers */}
        {[0, 1].map((side) => (
          <path key={side} d={leg} transform={side ? mirror : undefined} className="fill-indigo-deep" stroke="#12164c" strokeWidth="1" strokeLinejoin="round" />
        ))}
        <rect x={out.waist} y={BAND_TOP} width={WAIST_HALF * 2} height={BAND_BOTTOM - BAND_TOP} rx="2" className="fill-indigo-deep" />
        <g fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="1" strokeLinecap="round">
          <path d={`M${CX} ${BAND_BOTTOM} L${CX} ${CROTCH_Y - 14} C${CX} ${CROTCH_Y - 4} ${CX + 5} ${CROTCH_Y - 2} ${CX + 9} ${CROTCH_Y}`} />
          <path d={`M${CX} ${BAND_TOP + 7} L${CX - 5} ${BAND_BOTTOM + 14} M${CX} ${BAND_TOP + 7} L${CX + 5} ${BAND_BOTTOM + 14}`} />
          <path d={`M${out.waist + 5} ${BAND_BOTTOM + 1} C${out.waist + 8} ${BAND_BOTTOM + 16} ${out.waist + 14} ${BAND_BOTTOM + 26} ${out.waist + 20} ${BAND_BOTTOM + 30}`} />
          <path d={`M${CX * 2 - out.waist - 5} ${BAND_BOTTOM + 1} C${CX * 2 - out.waist - 8} ${BAND_BOTTOM + 16} ${CX * 2 - out.waist - 14} ${BAND_BOTTOM + 26} ${CX * 2 - out.waist - 20} ${BAND_BOTTOM + 30}`} />
          <path d={`M${out.hem + 1} ${hemY - 7} L${inn.hem - 1} ${hemY - 7} M${CX * 2 - out.hem - 1} ${hemY - 7} L${CX * 2 - inn.hem + 1} ${hemY - 7}`} strokeOpacity="0.25" />
        </g>

        {/* Measurement guides: label on the left, value on the right */}
        <g fontSize="9.5">
          {rows.map((r, i) => (
            <g key={r.label}>
              <path d={`M6 ${r.y} H${r.x} M${CX * 2 - r.x} ${r.y} H254`} stroke="#8a8fa8" strokeWidth="0.8" />
              <circle cx={r.x} cy={r.y} r="2" fill="#fff" stroke="#8a8fa8" strokeWidth="1" />
              <circle cx={CX * 2 - r.x} cy={r.y} r="2" fill="#fff" stroke="#8a8fa8" strokeWidth="1" />
              <text x="6" y={r.y - 4} className="fill-ink-soft" letterSpacing="0.3">
                {r.label}
              </text>
              <text x="254" y={r.y - 4} textAnchor="end" fontWeight="700" fontSize="11" className="fill-ink">
                {val(i)}
              </text>
            </g>
          ))}
        </g>
      </svg>

      <p className="px-3 pb-3 text-center text-[0.78rem] leading-relaxed text-muted">{note}</p>
    </figure>
  );
}

/** One trouser fit at a time, chosen with the toggle, with its waist, thigh, knee and hem measurements marked. */
export function FitGuideModel() {
  const [fit, setFit] = useState(0);

  return (
    <section aria-labelledby="fit-guide-title" className="mt-6 rounded-xl border border-line bg-white p-3">
      <h3 id="fit-guide-title" className="mb-3 text-center text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-ink-soft">
        Trouser fit guide
      </h3>

      <div role="group" aria-label="Choose a fit" className="mx-auto grid max-w-sm grid-cols-3 gap-1 rounded-full bg-indigo-50 p-1">
        {FIT_GUIDE.fits.map((name, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={fit === i}
            onClick={() => setFit(i)}
            className={`h-9 rounded-full text-[0.8rem] font-semibold transition-colors ${fit === i ? "bg-indigo-deep text-white" : "text-indigo-deep hover:bg-white"}`}
          >
            {name}
          </button>
        ))}
      </div>

      <div className="mx-auto mt-3 max-w-md">
        <Panel index={fit} />
      </div>
      <p className="mt-3 text-center text-[0.75rem] text-muted">Measurements in inches, for a size 34 waist.</p>
    </section>
  );
}
