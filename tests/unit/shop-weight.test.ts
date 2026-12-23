import { describe, expect, it } from "vitest";
import { byWeight, readWeights } from "@/lib/catalogue/shop-weight";

const row = (id: string, day: number, photos = 1) => ({ id, created_at: new Date(2026, 0, day), images: Array(photos).fill(0) });
const order = (rows: ReturnType<typeof row>[], weights: Record<string, number>) => [...rows].sort(byWeight(weights)).map((r) => r.id);

describe("shop weightage", () => {
  const rows = [row("old", 1), row("new", 9), row("bare", 10, 0)];
  it("shows the newest first when nothing is weighted, products without a photo last", () => {
    expect(order(rows, {})).toEqual(["new", "old", "bare"]);
  });
  it("puts a higher weightage ahead of a newer product", () => {
    expect(order(rows, { old: 5 })).toEqual(["old", "new", "bare"]);
  });
  it("reads only numbers", () => {
    expect(readWeights({ weights: { a: 3, b: "x" } })).toEqual({ a: 3 });
    expect(readWeights(null)).toEqual({});
  });
});

it("orders decimal priorities between whole ones", () => {
  const rows = [row("one", 1), row("half", 2), row("two", 3)];
  expect(order(rows, { one: 1, half: 1.5, two: 2 })).toEqual(["two", "half", "one"]);
});
