import {
  Activity, Award, BadgeCheck, Ban, Blend, Box, Cable, CalendarCheck, CircleCheck, CircleDashed, CircleOff, Cloud, Columns3, Component, Contrast, Diamond, Droplets, Expand,
  Eye, Feather, Gem, Grid2x2, Grid3x3, Grip, GripHorizontal, Hammer, Hand, Heart, Hexagon, Layers, LayoutGrid, Leaf, Link2, Minimize2, Moon, Mountain, Move, MoveHorizontal,
  Palette, PersonStanding, Printer, Rows3, Ruler, ScanSearch, Shapes, ShieldCheck, Shirt, Shrink, Slash, Smile, Sparkle, Sparkles, Spline, Star, StretchHorizontal, Sun,
  SunDim, Tag, Trophy, Waves, Waypoints, Wind, Zap, type LucideIcon,
} from "lucide-react";
import { createElement, type ReactNode } from "react";

/**
 * Wording in a feature title, with the icons that mean it, best first. The order matters: "Non-Mesh Texture" must read as
 * "no mesh" before it reads as "mesh", and a specific word before a general one.
 */
const RULES: [RegExp, LucideIcon[]][] = [
  [/\bnon-|\bno heavy/i, [Ban, CircleOff]],
  [/waist/i, [CircleDashed, Ruler]],
  [/draw ?string|draw ?cord/i, [Cable, Spline]],
  [/dry|moisture|sweat|absorb/i, [Droplets]],
  [/print-friendly/i, [Printer]],
  [/pattern|geometric|abstract/i, [Shapes, Palette]],
  [/heather|m[eé]lange|tone|colou?r/i, [Palette, Blend]],
  [/waffle|grid|cell|piqu/i, [Grid3x3, LayoutGrid, Hexagon]],
  [/diagonal|twill/i, [Slash, Rows3]],
  [/horizontal/i, [Rows3]],
  [/rib|linear|line|ridge|channel|vertical|horizontal/i, [Columns3, Rows3]],
  [/raised|relief|dimension/i, [Mountain, Box]],
  [/breath|mesh|airflow/i, [Wind]],
  [/stretch|recovery/i, [MoveHorizontal, Expand, StretchHorizontal]],
  [/movement|flex|pliab/i, [Move, PersonStanding, Activity]],
  [/drape|fold|fall|fluid/i, [Waves, Spline]],
  [/matte/i, [Moon, Contrast, SunDim]],
  [/sheen/i, [Sun, SunDim, Sparkles]],
  [/light ?weight|light-to|weight/i, [Feather]],
  [/thick|body|structured/i, [Layers, Box]],
  [/cotton|natural/i, [Leaf]],
  [/comfort|easy[- ]wear/i, [Heart, Smile]],
  [/wrinkle|crisp|crease/i, [Shrink]],
  [/hand|touch|feel/i, [Hand, Cloud]],
  [/soft/i, [Cloud, Hand, Feather]],
  [/smooth/i, [Sparkle, Waves]],
  [/jersey|knit|loop/i, [Waypoints, Link2]],
  [/woven|weave/i, [Grid2x2, Component]],
  [/grain|texture|brushed/i, [ScanSearch, Grip, GripHorizontal]],
  [/compact|closely|uniform|even/i, [Minimize2, LayoutGrid, Component]],
  [/construct|structure|durab|strong/i, [ShieldCheck, Hammer, Layers]],
  [/premium|refined/i, [Gem, Diamond]],
  [/sport|athletic|performance|technical/i, [Trophy, Zap]],
  [/everyday|wear/i, [CalendarCheck, Shirt]],
  [/fabric/i, [Tag, Shirt]],
  [/appearance|look|aesthetic|character|visual/i, [Eye, Star]],
  [/finish|face|clean|surface/i, [Sparkles, CircleCheck]],
];

/** Used when every icon for a title is already on the page. */
const SPARE: LucideIcon[] = [BadgeCheck, CircleCheck, Award, Star, Sparkles, Eye, Shirt, Layers, ScanSearch, Component, Diamond, Gem, Tag, Grip, Hexagon, Box, Smile, Zap];

/** One icon per feature title, matched to its wording, never the same icon twice on a product. */
export function featureIcons(titles: string[], className: string): ReactNode[] {
  const taken = new Set<LucideIcon>();
  return titles.map((title) => {
    const wanted = RULES.filter(([word]) => word.test(title)).flatMap(([, icons]) => icons);
    const Icon = [...wanted, ...SPARE].find((i) => !taken.has(i)) ?? BadgeCheck;
    taken.add(Icon);
    return createElement(Icon, { className, strokeWidth: 1.5, "aria-hidden": true });
  });
}
