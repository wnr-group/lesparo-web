import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { telHref } from "@/components/site/footer-view";
import { DEFAULT_HOME,homeSchema, imageSchema, readHome } from "@/lib/validation/home-page";

describe("home page content", () => {
  it("has valid defaults whose pictures are all in the project", () => {
    expect(homeSchema.safeParse(DEFAULT_HOME).error?.issues ?? []).toEqual([]);
    const pictures = [...new Set(JSON.stringify(DEFAULT_HOME).match(/"\/[a-z0-9-]+\/[a-z0-9/-]+\.(jpg|webp|png)"/g) ?? [])].map((p) => p.slice(1, -1));
    expect(pictures.length).toBeGreaterThan(20);
    expect(pictures.filter((p) => !existsSync(join(process.cwd(), "public", p)))).toEqual([]);
  });

  it("shows the designed page until something is saved, and only replaces a section that is unusable", () => {
    expect(readHome(undefined)).toEqual(DEFAULT_HOME);
    const read = readHome({ faq: { ...DEFAULT_HOME.faq, heading: "Ask away" }, banner: { slides: "broken" }, film1: { show: false } });
    expect(read.faq.heading).toBe("Ask away");
    expect(read.film1.show).toBe(false);
    expect(read.banner).toEqual(DEFAULT_HOME.banner);
  });

  it("keeps a saved footer, allows empty contact details and refuses unusable ones", () => {
    const footer = { ...DEFAULT_HOME.footer, tagline: "New slogan", carePhone: "", email: "" };
    expect(readHome({ footer }).footer).toEqual(footer);
    for (const bad of [{ email: "not-an-address" }, { officePhone: "call us" }, { social: [{ label: "X", link: "javascript:alert(1)" }] }]) {
      expect(readHome({ footer: { ...footer, ...bad } }).footer).toEqual(DEFAULT_HOME.footer);
    }
  });

  it("turns a written phone number into a dialling link", () => {
    expect(telHref("094430 22044")).toBe("tel:+919443022044");
    expect(telHref("93425 46046")).toBe("tel:+919342546046");
    expect(telHref("+44 20 7946 0958")).toBe("tel:+442079460958");
  });

  it("accepts only site pictures and uploads to the media bucket", () => {
    for (const ok of ["/looks/a.jpg", "https://x.supabase.co/storage/v1/object/public/product-media/site/home/a.jpg"]) expect(imageSchema.safeParse(ok).success).toBe(true);
    for (const bad of ["", "//evil.example/a.jpg", "javascript:alert(1)", "https://evil.example/a.jpg"]) expect(imageSchema.safeParse(bad).success).toBe(false);
  });
});
