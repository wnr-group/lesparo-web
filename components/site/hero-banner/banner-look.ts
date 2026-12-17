/** Lettering and colours for the home banner (used by hero-depth and home-look). */
export type BannerLook = {
  id: string;
  name: string;
  note: string;
  /** Headline face; `scale` evens out how large each face looks. */
  type: { fam: string; w: number; up: boolean; it: boolean; ls: string; lh: number; hlW: number; hlIt?: boolean; hlFam?: string; hlScale?: number; hlLs?: string };
  /** Quiet sportswear-label layout: small bold title, hairline, light spaced tagline, no card, outline button. */
  minimal?: boolean;
  /** Per-banner overrides of the fields above, keyed by picture name, so each banner can have its own lettering. */
  by?: Record<string, Partial<Pick<BannerLook, "type" | "scale" | "eyebrow" | "text" | "mixTitle" | "mixHl" | "ornament" | "eyebrowAccent" | "sentenceColor" | "split" | "titleImage">>>;
  /** Headline: first word(s) sit on the left, the last word on the right. */
  split?: boolean;
  /** Colour of the sentence under the headline when the picture behind it is dark. */
  sentenceColor?: string;
  titleImage?: { src: string; width: string; ratio: number };
  /** Weight and colour of the first and last word of the title, and of the second line. */
  mixTitle?: [{ w: number; c?: string }, { w: number; c?: string }];
  mixHl?: [{ w: number; c?: string }, { w: number; c?: string }];
  /** A hairline with a diamond between the lines. */
  ornament?: boolean;
  /** The first sentence of the small line above the headline takes this colour. */
  eyebrowAccent?: string;
  scale: number;
  /** The small line above the headline: its weight and letter spacing. */
  eyebrow?: { w: number; ls: string };
  /** Face of the sentence and button. */
  text: string;
  /** Card text and button colour. */
  ink: string;
  /** First and second headline line, per picture. */
  pair: Record<string, { fg: string; hl: string }>;
};
