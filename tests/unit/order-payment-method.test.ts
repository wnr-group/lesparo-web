import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ prisma: { retailOrder: { findUnique: async () => null } } }));
const enabled = vi.hoisted(() => ({ value: true }));
vi.mock("@/lib/payments/razorpay", () => ({ razorpayEnabled: () => enabled.value }));

import { placeOrder } from "@/lib/services/orders";

const order = (paymentMethod: "razorpay" | "online_pending") => ({ idempotencyKey: "k", paymentMethod }) as Parameters<typeof placeOrder>[0];

describe("payment method at checkout", () => {
  it("refuses an unpaid order while online payment is on", async () => {
    enabled.value = true;
    expect(await placeOrder(order("online_pending"), "c")).toMatchObject({ ok: false, message: expect.stringContaining("pay online") });
  });

  it("refuses online payment while it is off", async () => {
    enabled.value = false;
    expect(await placeOrder(order("razorpay"), "c")).toMatchObject({ ok: false, message: expect.stringContaining("not available") });
  });
});
