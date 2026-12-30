import { describe, expect, it } from "vitest";
import { createSubmissionKeys } from "@/lib/checkout-key";

const form = (values: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
};
const keys = () => {
  let n = 0;
  return createSubmissionKeys(() => `key-${++n}`);
};
const order = { items: '[{"productId":"a","quantity":1}]', city: "Erode" };

describe("checkout idempotency key", () => {
  it("keeps the key when the same order is sent again", () => {
    const k = keys();
    expect(k.keyFor(form(order))).toBe(k.keyFor(form({ ...order, idempotencyKey: "key-1" })));
  });

  it("uses a new key when the cart or the address changes", () => {
    const k = keys();
    const first = k.keyFor(form(order));
    const cart = k.keyFor(form({ ...order, items: '[{"productId":"b","quantity":2}]' }));
    const address = k.keyFor(form({ ...order, city: "Salem" }));
    expect(new Set([first, cart, address]).size).toBe(3);
  });

  it("uses a new key for the next order, even an identical one", () => {
    const k = keys();
    const first = k.keyFor(form(order));
    k.done();
    expect(k.keyFor(form(order))).not.toBe(first);
  });
});
