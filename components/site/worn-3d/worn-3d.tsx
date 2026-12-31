"use client";

import { ZoomOut } from "lucide-react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import "./worn-3d.css";

const Viewer = dynamic(() => import("@/components/site/spotlight-hero/garment-3d-premium"), { ssr: false });

const PIECES = [
  { id: "tee", name: "Textured polo", photo: "/spotlight/polo-worn-logo.webp", pos: "50% 4%", poster: "/spotlight/polo-front.jpg", href: "/shop", line: "A raised knit with an open cream collar, banded sleeves and hem.", mark: { u: 0.67, v: 0.72, size: 0.055 } },
  { id: "pants", name: "Cargo track pant", photo: "/spotlight/model.jpg", pos: "50% 62%", poster: "/spotlight/front.webp", href: "/collections/gents-tracks", line: "A tapered leg with a drawstring waist and side cargo pockets." },
];

type Side = "front" | "back" | "left" | "right";
const point = (key: string, label: string, side: Side, u: number, v: number, note: string, features: string[]) => ({ key, label, side, u, v, note, features });
/** Close-up of each point, cut from a studio photograph: [photo, height/width, x, y]. */
const SHOTS: Record<string, [string, number, number, number]> = {
  brand: ["polo-front", 1.174, 0.7, 0.34],
  collar: ["polo-front", 1.174, 0.5, 0.11],
  knit: ["polo-front", 1.174, 0.52, 0.5],
  cuff: ["polo-front", 1.174, 0.84, 0.49],
  hem: ["polo-front", 1.174, 0.52, 0.92],
  waist: ["front", 1.5, 0.495, 0.1],
  cargo: ["front", 1.5, 0.27, 0.36],
  fabric: ["front", 1.5, 0.62, 0.56],
  back: ["side", 1.5, 0.57, 0.16],
};
const ZOOM = 3.2;
function closeUp(key: string) {
  // The brand point shows the bird mark itself.
  if (key === "brand") return { backgroundColor: "#2c1c12", backgroundImage: "url(/lesparo-bird.png)", backgroundSize: "auto 70%", backgroundPosition: "center" };
  const [file, ratio, x, y] = SHOTS[key];
  const at = (c: number, size: number, box: number) => Math.min(1, Math.max(0, (c * size - box / 2) / (size - box))) * 100;
  // The picture box is 4:3.
  return {
    backgroundImage: `url(/spotlight/${file}.jpg)`,
    backgroundSize: `${ZOOM * 100}% auto`,
    backgroundPosition: `${at(x, ZOOM, 1)}% ${at(y, ZOOM * ratio, 0.75)}%`,
  };
}
const AZ: Record<Side, number> = { front: 0, right: Math.PI / 2, back: Math.PI, left: -Math.PI / 2 };
/** The points pinned on each 3D garment. */
const POINTS = {
  tee: [
    point("brand", "LESPARO brand", "front", 0.67, 0.72, "The small LESPARO bird on the chest.", ["Bird mark, the brand sign","Placed on the chest","Stands out on the cocoa body"]),
    point("collar", "Polo collar", "front", 0.64, 0.9, "An open polo collar in cream.", ["Open neckline, no buttons","Cream against the cocoa body","Sits flat"]),
    point("knit", "Textured knit", "front", 0.4, 0.55, "A raised knit that gives the cloth depth.", ["Raised, woven-look texture","Rich cocoa colour","Visible up close"]),
    point("cuff", "Contrast cuff", "right", 0.5, 0.62, "A cream cuff on each short sleeve.", ["Short sleeve","Cream band at the edge","Matches the collar and hem"]),
    point("hem", "Cream hem", "front", 0.5, 0.06, "A cream band finishes the bottom edge.", ["Banded hem","Cream contrast","Matches the cuffs"]),
  ],
  pants: [
    point("waist", "Drawstring waistband", "front", 0.5, 0.95, "A drawstring lets you adjust the fit.", ["Adjustable drawstring","Gathered waistband","Tie it your way"]),
    point("cargo", "Cargo pocket", "right", 0.5, 0.62, "A side pocket for carrying small things.", ["Cargo style","On the side of the leg","Flap closure"]),
    point("fabric", "Textured fabric", "front", 0.64, 0.5, "A fine, even texture that shows up close.", ["Fine, even texture","Deep brown shade","Tapered leg"]),
    point("back", "Back pocket", "back", 0.42, 0.88, "A back pocket with neat stitching.", ["Set at the back","Neat stitching","Keeps the front clean"]),
  ],
};

/** The same piece twice: photographed on the model, and in 3D to turn by hand. */
export function Worn3D() {
  const [p, setP] = useState(0);
  const piece = PIECES[p];
  const points = POINTS[piece.id as keyof typeof POINTS];
  const [picked, setPicked] = useState<string>("brand");
  const active = points.find((x) => x.key === picked);
  const [view, setView] = useState<{ id: string; n: number; az: number; zoom: number; aimY: number } | null>(null);
  const [resetKey, setResetKey] = useState(0);
  // The 3D viewer and its model are several megabytes: nothing is fetched until its box is about to be seen.
  const stage = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setNear(true);
      io.disconnect();
    }, { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const pick = (key: string) => {
    const x = points.find((q) => q.key === key);
    if (!x) return;
    setPicked(key);
    setView((old) => ({ id: key, n: (old?.n ?? 0) + 1, az: AZ[x.side], zoom: 0.6, aimY: (x.v - 0.5) * 0.7 }));
  };
  const zoomOut = () => {
    setPicked(points[0].key);
    setView(null);
    setResetKey((n) => n + 1);
  };

  return (
    <section aria-label="Worn and in 3D" className="w3">
      <figure className="w3-photo">
        <Image key={piece.id} src={piece.photo} alt={`${piece.name}, worn by a model`} fill sizes="(min-width:1024px) 50vw, 100vw" style={{ objectPosition: piece.pos }} />
        <figcaption>As worn</figcaption>
      </figure>

      <div className="w3-turn">
        <div role="group" aria-label="Garment" className="w3-tabs">
          {PIECES.map((x, i) => (
            <button key={x.id} type="button" aria-pressed={p === i} onClick={() => { setP(i); setPicked(POINTS[x.id as keyof typeof POINTS][0].key); setView(null); setResetKey(0); }}>
              {x.name}
            </button>
          ))}
        </div>
        <div className="w3-body">
        <div ref={stage} className="w3-model">
          {near ? (
            <Viewer key={piece.id} src={`/models/${piece.id}.glb`} label={piece.name} poster={piece.poster} controls={false} points={points} activeKey={picked} onPick={pick} view={view} mark={"mark" in piece ? piece.mark : undefined} onGrab={() => setView(null)} resetKey={resetKey} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- the same still picture the viewer shows while loading
            <img src={piece.poster} alt={piece.name} loading="lazy" className="size-full object-contain" />
          )}
          <button type="button" className="w3-zoom" aria-label="Zoom out" title="Zoom out" onClick={zoomOut}>
            <ZoomOut size={18} aria-hidden />
          </button>
        </div>
          <div className="w3-card" aria-live="polite">
            {active ? (
              <>
                <div className="w3-shot" role="img" aria-label={`Close-up: ${active.label}`} style={closeUp(active.key)} />
                <h3>{active.label}</h3>
                <p>{active.note}</p>
                <ul>
                  {active.features.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="w3-empty">Tap a point on the garment to see it close up.</p>
            )}
          </div>
        </div>
        <p className="w3-hint">Drag to turn · Tap a point</p>
        <div className="w3-foot">
          <div>
            <h2>{piece.name}</h2>
            <p>{piece.line}</p>
          </div>
          <Link href={piece.href}>View collection</Link>
        </div>
      </div>
    </section>
  );
}
