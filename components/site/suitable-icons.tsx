import {
  Activity, Armchair, BadgeCheck, Backpack, Bike, Briefcase, Building2, Bus, CalendarCheck, CalendarDays, Coffee, Compass, Dumbbell, Flag, Flame, Footprints, Gem, Goal,
  GraduationCap, Heart, HeartPulse, House, Luggage, MapPin, Medal, Moon, Mountain, PartyPopper, Plane, Shirt, Smile, Snowflake, Sofa, Sparkles, Star, Sun, Sunrise, Timer,
  TreePalm, Trees, Trophy, Users, Watch, Zap, type LucideIcon,
} from "lucide-react";
import { createElement, type ReactNode } from "react";

/** Wording in a "Suitable for" entry, with the icons that mean it, best first. Specific words come before general ones. */
const RULES: [RegExp, LucideIcon[]][] = [
  [/golf/i, [Flag]],
  [/tennis|racquet/i, [Medal, Trophy]],
  [/football|games/i, [Goal, Trophy]],
  [/cycl|biking/i, [Bike]],
  [/resort|vacation|holiday/i, [TreePalm, Luggage]],
  [/festiv|cultural|social|event|occasion/i, [PartyPopper, Users]],
  [/college|youth|school/i, [GraduationCap]],
  [/office|work(?!out)/i, [Briefcase]],
  [/smart|formal/i, [Watch, Gem]],
  [/warm[- ]?up|cool[- ]?down/i, [Flame]],
  [/morning/i, [Sunrise]],
  [/evening|night/i, [Moon]],
  [/summer|warm[- ]weather/i, [Sun]],
  [/cool[- ]weather|winter/i, [Snowflake]],
  [/gym/i, [Dumbbell, HeartPulse]],
  [/run|jog/i, [Timer, Footprints]],
  [/walk/i, [Footprints]],
  [/workout|fitness/i, [HeartPulse, Dumbbell]],
  [/exercise|training|practice/i, [Activity, HeartPulse]],
  [/commut/i, [Bus, Plane]],
  [/street/i, [Building2]],
  [/travel/i, [Plane, Luggage, Compass]],
  [/home/i, [House, Sofa]],
  [/lounge|relax/i, [Sofa, Armchair]],
  [/weekend/i, [CalendarDays, Coffee]],
  [/outing/i, [MapPin, Compass]],
  [/sport/i, [Trophy, Medal]],
  [/outdoor/i, [Trees, Mountain]],
  [/athleisure|activewear|\bactive\b/i, [Zap, Activity]],
  [/leisure/i, [Coffee, Armchair]],
  [/activit/i, [Activity, Zap]],
  [/daily|everyday/i, [CalendarCheck, Shirt]],
  [/premium/i, [Gem]],
  [/lifestyle|fashion|styl/i, [Sparkles, Star]],
  [/utility/i, [Backpack]],
  [/comfort/i, [Heart, Smile]],
  [/casual|wear/i, [Shirt, Smile]],
];

/** Used when every icon for an entry is already on the page. */
const SPARE: LucideIcon[] = [Star, Sparkles, Smile, Compass, Heart, Coffee, Users, Gem, Mountain, Armchair, Medal, BadgeCheck, Shirt, Backpack, MapPin];

/** One icon per entry, matched to its wording, never the same icon twice in a list. */
export function suitableIcons(uses: string[], className: string): { use: string; icon: ReactNode }[] {
  const taken = new Set<LucideIcon>();
  return uses.map((use) => {
    const wanted = RULES.filter(([word]) => word.test(use)).flatMap(([, icons]) => icons);
    const Icon = [...wanted, ...SPARE].find((i) => !taken.has(i)) ?? BadgeCheck;
    taken.add(Icon);
    return { use, icon: createElement(Icon, { className, strokeWidth: 1.8, "aria-hidden": true }) };
  });
}
