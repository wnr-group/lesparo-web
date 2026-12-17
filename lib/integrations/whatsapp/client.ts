import { PermanentIntegrationError, fetchWithTimeout } from "@/lib/integrations/errors";

/**
 * Template messages through the WhatsApp provider (whatapi.in), which passes Meta's Cloud API through for "Channel V2" numbers. Meta only allows business-initiated messages that use an
 * approved template, so each send names a template and fills its {{1}}, {{2}}… in order. See docs/integrations.md.
 */
export type WhatsappConfig = { url: string; token: string; phoneNumberId: string };

/** Indian mobile numbers only, as the checkout collects them: country code then the 10 digits, no plus sign. */
export function whatsappNumber(phone: string): string | null {
  const digits = phone.replace(/\D/g, "").slice(-10);
  return /^[6-9]\d{9}$/.test(digits) ? `91${digits}` : null;
}

export function templatePayload(to: string, name: string, params: string[]) {
  return {
    messaging_product: "whatsapp",
    to,
    recipient_type: "individual",
    type: "template",
    template: {
      language: { code: "en" },
      name,
      // WhatsApp rejects line breaks, tabs and long runs of spaces inside a variable.
      components: [{ type: "body", parameters: params.map((p) => ({ type: "text", text: p.replace(/\s+/g, " ").trim() })) }],
    },
  };
}

export async function sendTemplate(config: WhatsappConfig, to: string, name: string, params: string[]): Promise<{ providerId: string }> {
  const base = config.url.trim().replace(/\/+$/, "");
  if (!base.startsWith("https://")) throw new PermanentIntegrationError("WHATSAPP_API_URL must start with https://");
  const res = await fetchWithTimeout(`${base}/meta/v19.0/${encodeURIComponent(config.phoneNumberId)}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(templatePayload(to, name, params)),
    // Never carry the token on to another address.
    redirect: "error",
  });
  // This provider answers 200 even to a bad request, so only a message or queue id counts as sent. It queues messages and
  // replies { message: { queue_id, message_status: "queued" } }; Meta's own reply is { messages: [{ id }] }.
  const reply = await res.text();
  let providerId: string | undefined;
  try {
    const body = JSON.parse(reply) as { messages?: { id?: string }[]; message?: { queue_id?: string; message_status?: string } };
    providerId = body.messages?.[0]?.id ?? (body.message?.message_status === "queued" ? body.message.queue_id : undefined);
  } catch {
    // Not JSON: reported below.
  }
  if (!providerId) throw new PermanentIntegrationError(`Provider did not confirm the message. Reply: ${reply.slice(0, 200)}`);
  return { providerId };
}
