import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Next.js renders a page at the same time as its layout, so the layout's staff check does not stop the page's data
// from being sent. Every admin panel page has to check for itself, before it does anything else.
const root = join(process.cwd(), "app", "admin", "(panel)");
const pages = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith("page.tsx"));

describe("admin panel pages", () => {
  it("are found", () => expect(pages.length).toBeGreaterThan(10));

  it.each(pages)("%s checks the staff role first", (page) => {
    const source = readFileSync(join(root, page), "utf8");
    expect(source).toMatch(/^export default async function [^\n]*\{\r?\n {2}(const session = )?await requireStaffPage\(\);/m);
  });
});
