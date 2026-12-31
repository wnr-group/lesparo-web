import { describe, expect, it, vi } from "vitest";

const placeOrder = vi.fn();
const notifyOrderPlaced = vi.fn();
let customer: { id: string } | null = null;
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/cache", () => ({ updateTag: vi.fn() }));
vi.mock("@/lib/auth/customer", () => ({ getCustomer: async () => customer }));
vi.mock("@/lib/services/orders", () => ({ placeOrder }));
vi.mock("@/lib/services/order-lifecycle", () => ({ releaseDueHolds: vi.fn() }));
vi.mock("@/lib/email/notifications", () => ({ notifyOrderPlaced }));
vi.mock("@/lib/whatsapp/notifications", () => ({ notifyWhatsapp: vi.fn() }));
vi.mock("@/lib/catalogue/queries", () => ({ CATALOGUE_TAG: "catalogue" }));

function orderForm() {
  const fd = new FormData();
  const fields = { idempotencyKey: crypto.randomUUID(), customerName: "Test Buyer", email: "buyer@example.com", phone: "9876543210", addressLine: "12 Test Street", city: "Erode", state: "Tamil Nadu", postcode: "638001", paymentMethod: "razorpay" };
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  fd.set("items", JSON.stringify([{ productId: crypto.randomUUID(), quantity: 1 }]));
  return fd;
}

describe("checkout and accounts", () => {
  it("places no order for a guest, even if the form is sent directly", async () => {
    const { placeOrderAction } = await import("@/app/(site)/checkout/actions");
    expect(await placeOrderAction({ status: "idle" }, orderForm())).toMatchObject({ status: "error", message: expect.stringMatching(/account/) });
    expect(placeOrder).not.toHaveBeenCalled();
  });

  it("sends no order email when an online order is only placed, before any payment", async () => {
    const { placeOrderAction } = await import("@/app/(site)/checkout/actions");
    customer = { id: crypto.randomUUID() };
    placeOrder.mockResolvedValue({ ok: true, orderId: "o1", created: true, paymentMethod: "razorpay", accessToken: "t", orderNumber: "ORD-1" });
    await placeOrderAction({ status: "idle" }, orderForm());
    expect(placeOrder).toHaveBeenCalled();
    expect(notifyOrderPlaced).not.toHaveBeenCalled();
  });
});
