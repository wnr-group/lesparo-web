import { describe, expect, it } from "vitest";
import { pickLaunches } from "@/lib/catalogue/launches";

const newest = ["a", "b", "c", "d", "e", "f"].map((slug) => ({ slug }));
const row = (chosen: string[]) => pickLaunches(newest, chosen).map((p) => p.slug);

describe("new launches cards", () => {
  it("shows the four newest when nothing is picked", () => {
    expect(row([])).toEqual(["a", "b", "c", "d"]);
  });

  it("keeps each picked product in its card and fills the others without repeating", () => {
    expect(row(["", "f", "", "a"])).toEqual(["b", "f", "c", "a"]);
  });

  it("replaces a product that is no longer on sale, and copes with a small catalogue", () => {
    expect(row(["gone", "b"])).toEqual(["a", "b", "c", "d"]);
    expect(pickLaunches([{ slug: "only" }], ["", "", "only"]).map((p) => p.slug)).toEqual(["only"]);
  });
});
