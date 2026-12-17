import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const env: Record<string, string | undefined> = {};
vi.mock("@/lib/env", () => ({ serverEnv: () => env }));

const db = vi.hoisted(() => ({
  retailOrder: { findUnique: vi.fn() },
  whatsappLog: { createMany: vi.fn(), updateMany: vi.fn(), update: vi.fn(), findMany: vi.fn() },
}));
vi.mock("@/lib/db", () => ({ prisma: db }));

import { sendTemplate, templatePayload, whatsappNumber } from "@/lib/integrations/whatsapp/client";
import { sendWhatsapp } from "@/lib/whatsapp/notifications";

const order = {
  id: "o1",
  order_number: "ORD-2026-00001",
  customer_name: "Test Buyer",
  phone: "9876543210",
  whatsapp_opt_in: true,
  status: "new",
  payment_method: "cod",
  payment_status: "pending",
  subtotal: 1200,
  shipping: 80,
  tracking_carrier: null as string | null,
  tracking_number: null as string | null,
  audits: [] as { created_at: Date }[],
};
const fetchMock = vi.fn();
const sentBody = () => JSON.parse(fetchMock.mock.calls[0][1].body);
const sentValues = () => sentBody().template.components[0].parameters.map((p: { text: string }) => p.text);
const give = (over: Partial<typeof order> = {}) => db.retailOrder.findUnique.mockResolvedValue({ ...order, ...over });

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  // A new reply each call: a body can only be read once.
  fetchMock.mockImplementation(async () => new Response(JSON.stringify({ messages: [{ id: "wamid.1" }] })));
  db.whatsappLog.createMany.mockResolvedValue({ count: 1 });
  db.whatsappLog.updateMany.mockResolvedValue({ count: 0 });
  env.WHATSAPP_API_URL = "https://wa.example.test/";
  env.WHATSAPP_ACCESS_TOKEN = "test-token-not-real";
  env.WHATSAPP_PHONE_NUMBER_ID = "100200300";
});

describe("WhatsApp client", () => {
  it("formats Indian mobile numbers and rejects others", () => {
    expect(whatsappNumber("9876543210")).toBe("919876543210");
    expect(whatsappNumber("+91 98765 43210")).toBe("919876543210");
    expect(whatsappNumber("12345")).toBeNull();
  });

  it("keeps line breaks out of template variables", () => {
    expect(templatePayload("919876543210", "t", ["a\nb\t  c "]).template.components[0].parameters[0].text).toBe("a b c");
  });

  it("posts to the phone number's messages address with the token", async () => {
    await sendTemplate({ url: "https://wa.example.test/api/", token: "k", phoneNumberId: "100" }, "919876543210", "t", ["x"]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://wa.example.test/api/meta/v19.0/100/messages");
    expect(init.headers.Authorization).toBe("Bearer k");
    expect(JSON.parse(init.body).messaging_product).toBe("whatsapp");
    expect(init.redirect).toBe("error");
  });

  it("counts the provider's queued reply as sent", async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ messaging_channel: "whatsapp", message: { queue_id: "q1", message_status: "queued" } })));
    await expect(sendTemplate({ url: "https://wa.example.test", token: "k", phoneNumberId: "100" }, "919876543210", "t", [])).resolves.toEqual({ providerId: "q1" });
  });

  it("does not count a 200 without a message id as sent", async () => {
    for (const reply of ["{}", '{"success":false,"error":"API key is required"}', "<html>"]) {
      fetchMock.mockResolvedValueOnce(new Response(reply));
      await expect(sendTemplate({ url: "https://wa.example.test", token: "k", phoneNumberId: "100" }, "919876543210", "t", [])).rejects.toThrow("did not confirm");
    }
  });

  it("never sends the token over plain http", async () => {
    await expect(sendTemplate({ url: "http://wa.example.test", token: "k", phoneNumberId: "100" }, "919876543210", "t", [])).rejects.toThrow("https");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("WhatsApp order updates", () => {
  it("does nothing without configuration or without consent", async () => {
    give({ whatsapp_opt_in: false });
    await sendWhatsapp("order_placed", "o1");
    env.WHATSAPP_ACCESS_TOKEN = undefined;
    give();
    await sendWhatsapp("order_placed", "o1");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the order received template and records it", async () => {
    give();
    await sendWhatsapp("order_placed", "o1");
    expect(sentBody().template.name).toBe("web_site_order_recieved");
    expect(sentValues()).toEqual(["Test Buyer", "ORD-2026-00001"]);
    expect(db.whatsappLog.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "sent", provider_id: "wamid.1" }) }));
  });

  it("holds the order received message of an online order until it is paid", async () => {
    give({ payment_method: "razorpay" });
    await sendWhatsapp("order_placed", "o1");
    expect(fetchMock).not.toHaveBeenCalled();
    give({ payment_method: "razorpay", payment_status: "paid" });
    await sendWhatsapp("order_placed", "o1");
    expect(sentValues()).toEqual(["Test Buyer", "ORD-2026-00001"]);
  });

  it("sends the amount with delivery, only once the order is paid", async () => {
    give();
    await sendWhatsapp("payment_received", "o1");
    expect(fetchMock).not.toHaveBeenCalled();
    give({ payment_status: "paid" });
    await sendWhatsapp("payment_received", "o1");
    expect(sentValues()).toEqual(["Test Buyer", "1,280"]);
  });

  it("waits for both courier and tracking number before the dispatch message", async () => {
    give({ status: "shipped", tracking_carrier: "India Post" });
    await sendWhatsapp("order_dispatched", "o1");
    expect(fetchMock).not.toHaveBeenCalled();
    give({ status: "shipped", tracking_carrier: "India Post", tracking_number: "EX123", audits: [{ created_at: new Date("2026-12-17T06:00:00Z") }] });
    await sendWhatsapp("order_dispatched", "o1");
    expect(sentValues()).toEqual(["Test Buyer", "ORD-2026-00001", "India Post", "EX123", "17 Dec 2026"]);
  });

  it("does not send the same message twice", async () => {
    give();
    db.whatsappLog.createMany.mockResolvedValue({ count: 0 });
    await sendWhatsapp("order_placed", "o1");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("records a refusal as final and a server error as retryable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    give();
    fetchMock.mockResolvedValueOnce(new Response("no", { status: 401 }));
    await sendWhatsapp("order_placed", "o1");
    expect(db.whatsappLog.update.mock.calls[0][0].data).toMatchObject({ status: "failed", attempts: 5 });
    fetchMock.mockResolvedValueOnce(new Response("no", { status: 503 }));
    await sendWhatsapp("order_placed", "o1");
    expect(db.whatsappLog.update.mock.calls[1][0].data.attempts).toBeUndefined();
  });
});
