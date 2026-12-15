import { Cormorant_Garamond, Oswald, Outfit } from "next/font/google";

/** Trial fonts and colours for the home banner, compared on /banner-fonts. The home page does not use these until one is picked. */
const serif = Cormorant_Garamond({ subsets: ["latin"], weight: ["600", "700"], style: ["normal", "italic"], display: "swap" });
const modern = Outfit({ subsets: ["latin"], weight: ["300", "500", "600", "700"], display: "swap" });
const tall = Oswald({ subsets: ["latin"], weight: ["500", "600"], display: "swap" });

export type BannerLook = {
  id: string;
  name: string;
  note: string;
  /** Headline face; `scale` evens out how large each face looks. */
  type: { fam: string; w: number; up: boolean; it: boolean; ls: string; lh: number; hlW: number; hlIt?: boolean };
  scale: number;
  /** Face of the sentence and button. */
  text: string;
  /** Card text and button colour. */
  ink: string;
  /** First and second headline line, per picture. */
  pair: Record<string, { fg: string; hl: string }>;
};

/** Every look uses the same two-colour pairs on all pictures: one for light backgrounds, one for dark ones. */
const pairs = (light: { fg: string; hl: string }, dark: { fg: string; hl: string }) => ({
  "lesparo-gym-premium": dark,
  "lesparo-basketball-premium": light,
  "lesparo-street-premium": light,
  "lesparo-casual-premium": light,
  "lesparo-hoodie-premium": light,
  "lesparo-fitness-premium": dark,
});

export const LOOKS: BannerLook[] = [
  {
    id: "editorial",
    name: "Option A: Editorial serif",
    note: "Cormorant Garamond, second line in italics. Espresso and cognac.",
    type: { fam: serif.style.fontFamily, w: 700, up: false, it: false, ls: "-0.01em", lh: 0.98, hlW: 600, hlIt: true },
    scale: 1.18,
    text: modern.style.fontFamily,
    ink: "#33231a",
    pair: pairs({ fg: "#2b1d14", hl: "#8c4a24" }, { fg: "#fff8ee", hl: "#f0d3a8" }),
  },
  {
    id: "modern",
    name: "Option B: Clean modern",
    note: "Outfit, light first line and bold second line. One colour only, charcoal or ivory.",
    type: { fam: modern.style.fontFamily, w: 300, up: true, it: false, ls: "0.02em", lh: 1.06, hlW: 700 },
    scale: 0.9,
    text: modern.style.fontFamily,
    ink: "#1c1b1a",
    pair: pairs({ fg: "#1c1b1a", hl: "#1c1b1a" }, { fg: "#fbf8f2", hl: "#fbf8f2" }),
  },
  {
    id: "tall",
    name: "Option C: Tall fashion",
    note: "Oswald, upright narrow capitals. Deep green with a brick accent.",
    type: { fam: tall.style.fontFamily, w: 600, up: true, it: false, ls: "0.005em", lh: 1.08, hlW: 500 },
    scale: 1.08,
    text: modern.style.fontFamily,
    ink: "#14332a",
    pair: pairs({ fg: "#14332a", hl: "#a63d22" }, { fg: "#fdf6e9", hl: "#ffc9a3" }),
  },
];
