/**
 * Sends one approved template with sample values to a number you choose, to check the WhatsApp settings.
 * It sends a real, charged message. No database access.
 *
 *   npm run whatsapp:test -- 9876543210 [order_placed|payment_received|order_dispatched]
 */
import { sendTemplate, whatsappNumber } from "@/lib/integrations/whatsapp/client";

// Template names as approved in the dashboard, with sample variables.
const SAMPLES: Record<string, [string, string[]]> = {
  order_placed: ["web_site_order_recieved", ["Test Customer", "ORD-TEST-00001"]],
  payment_received: ["payment_receipt", ["Test Customer", "1,280"]],
  order_dispatched: ["website_order_dispatch", ["Test Customer", "ORD-TEST-00001", "India Post", "TEST123456", "17 Dec 2026"]],
};

async function main() {
  const [phone, kind = "order_placed"] = process.argv.slice(2);
  const to = phone ? whatsappNumber(phone) : null;
  const sample = SAMPLES[kind];
  if (!to || !sample) throw new Error(`Usage: npm run whatsapp:test -- <10 digit mobile> [${Object.keys(SAMPLES).join("|")}]`);
  const { WHATSAPP_API_URL: url, WHATSAPP_ACCESS_TOKEN: token, WHATSAPP_PHONE_NUMBER_ID: phoneNumberId } = process.env;
  if (!url || !token || !phoneNumberId) throw new Error("Set WHATSAPP_API_URL, WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID in .env.local first.");
  const { providerId } = await sendTemplate({ url, token, phoneNumberId }, to, sample[0], sample[1]);
  console.log(`Accepted by the provider (${sample[0]}), message id ${providerId}. Now check the phone.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
