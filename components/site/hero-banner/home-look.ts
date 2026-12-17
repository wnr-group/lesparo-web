import { Bodoni_Moda, Cormorant_Garamond, Jost, Josefin_Sans, Kaushan_Script, Lexend_Zetta, Marcellus, Montserrat, Outfit, Water_Brush } from "next/font/google";
import type { BannerLook } from "./banner-look";

/**
 * The home banner lettering: every banner has its own style (serif, brush script, wide sans with light and bold words,
 * thin spaced capitals), in the spirit of the client's reference pictures but not copies of them. No card and no button.
 * Banners without an entry here use the base style.
 */
const bodoni = Bodoni_Moda({ subsets: ["latin"], weight: ["600", "700"], display: "swap" });
const brush = Water_Brush({ subsets: ["latin"], weight: "400", display: "swap" });
const zetta = Lexend_Zetta({ subsets: ["latin"], weight: ["200", "800"], display: "swap" });
const mont = Montserrat({ subsets: ["latin"], weight: ["300", "400"], display: "swap" });
const classic = Marcellus({ subsets: ["latin"], weight: "400", display: "swap" });
const josefin = Josefin_Sans({ subsets: ["latin"], weight: ["300", "500"], display: "swap" });
const corm = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "700"], display: "swap" });
const jost = Jost({ subsets: ["latin"], weight: ["300", "400"], display: "swap" });
const kaushan = Kaushan_Script({ subsets: ["latin"], weight: "400", display: "swap" });
const sans = Outfit({ subsets: ["latin"], weight: ["300", "400"], display: "swap" });

const gold = "#e0b43a";
const ink = "#101a3a";

export const HOME_LOOK: BannerLook = {
  id: "home",
  name: "Home banner",
  note: "",
  minimal: true,
  type: { fam: mont.style.fontFamily, w: 400, up: true, it: false, ls: "0.2em", lh: 1.1, hlW: 300, hlFam: mont.style.fontFamily, hlScale: 0.78, hlLs: "0.5em" },
  scale: 1.35,
  eyebrow: { w: 300, ls: "0.34em" },
  text: sans.style.fontFamily,
  ink,
  pair: {
    "lesparo-gym-premium": { fg: "#ffffff", hl: "#ffffff" },
    "lesparo-basketball-premium": { fg: ink, hl: "#ffffff" },
    "lesparo-street-premium": { fg: ink, hl: ink },
    "lesparo-casual-premium": { fg: "#1f3a2e", hl: "#9a5b3a" },
    "lesparo-hoodie-premium": { fg: ink, hl: ink },
    "lesparo-fitness-premium": { fg: "#ffffff", hl: "#ffffff" },
  },
  by: {
    // Game Day: high-contrast serif capitals, a diamond rule, spaced tagline.
    "lesparo-basketball-premium": { type: { fam: corm.style.fontFamily, w: 500, up: true, it: false, ls: "0", lh: 1, hlW: 700, hlFam: corm.style.fontFamily, hlScale: 0.4, hlLs: "0.42em" }, scale: 1.6, ornament: true, sentenceColor: "#ffffff", text: corm.style.fontFamily, eyebrow: { w: 600, ls: "0.3em" } },
    // Gym Ready: brush script, white then gold, spaced serif capitals under it.
    "lesparo-gym-premium": { type: { fam: brush.style.fontFamily, w: 400, up: false, it: false, ls: "0", lh: 1.05, hlW: 400, hlFam: classic.style.fontFamily, hlScale: 0.25, hlLs: "0.3em" }, scale: 2.3, titleImage: { src: "/images/homepage-banners/gym-ready-title.webp", width: "3.6em", ratio: 608 / 1400 }, eyebrowAccent: gold, eyebrow: { w: 400, ls: "0.3em" }, mixTitle: [{ w: 400, c: "#ffffff" }, { w: 400, c: gold }], ornament: false },
    // Layer Up: a wide sans, light and bold words.
    "lesparo-hoodie-premium": { type: { fam: zetta.style.fontFamily, w: 200, up: true, it: false, ls: "-0.02em", lh: 1.08, hlW: 200, hlFam: zetta.style.fontFamily, hlScale: 1, hlLs: "-0.02em" }, scale: 0.95, eyebrow: { w: 300, ls: "0.4em" }, mixTitle: [{ w: 200 }, { w: 800 }], mixHl: [{ w: 200 }, { w: 800 }] },
    // Move Better: thin capitals with very wide spacing.
    "lesparo-fitness-premium": { type: { fam: jost.style.fontFamily, w: 400, up: true, it: false, ls: "0.14em", lh: 1.15, hlW: 300, hlFam: jost.style.fontFamily, hlScale: 0.7, hlLs: "0.34em" }, scale: 0.95, eyebrow: { w: 300, ls: "0.5em" } },
    // Street Style: a classic serif with a diamond rule.
    "lesparo-street-premium": { type: { fam: kaushan.style.fontFamily, w: 400, up: false, it: false, ls: "0", lh: 1.05, hlW: 400, hlFam: jost.style.fontFamily, hlScale: 0.26, hlLs: "0.5em" }, scale: 1.6, eyebrow: { w: 400, ls: "0.3em" }, mixTitle: [{ w: 400, c: ink }, { w: 400, c: "#b4532a" }] },
    // Casual: thin geometric capitals.
    "lesparo-casual-premium": { type: { fam: corm.style.fontFamily, w: 700, up: true, it: false, ls: "0.02em", lh: 0.98, hlW: 500, hlFam: jost.style.fontFamily, hlScale: 0.32, hlLs: "0.45em" }, scale: 1.75, split: true, eyebrow: { w: 500, ls: "0.3em" }, sentenceColor: "#1f3a2e" },
  },
};
