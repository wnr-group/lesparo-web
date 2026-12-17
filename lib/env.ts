import "server-only";
import { z } from "zod";

/**
 * Server-only configuration. Public values (NEXT_PUBLIC_*) are read directly where needed;
 * everything secret is validated here and must never be imported by client components.
 * DATABASE_URL, SUPABASE_SECRET_KEY and SUPABASE_PUBLISHABLE_KEY are read by lib/db.ts, lib/storage.ts and
 * lib/supabase/config.ts.
 */
/** A blank value in .env.local (KEY=) means "not set", not an invalid value. */
const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const optional = <T extends z.ZodType>(t: T) => z.preprocess(blankToUndefined, t.optional());

const schema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url(),
  RATE_LIMIT_SALT: z.string().min(8),
  // "abija" sends enquiries to the Abija Exports CRM. Stays off (none) until the test results are approved. See docs/integrations.md.
  CRM_PROVIDER: z.enum(["none", "mock", "abija"]).default("none"),
  // Abija Exports "New Enquiry" API. Both are required when CRM_PROVIDER=abija. The key is server-only.
  ABIJA_ENQUIRY_API_URL: optional(z.url().refine((u) => new URL(u).protocol === "https:", "must be an https URL")),
  ABIJA_ENQUIRY_API_KEY: optional(z.string().min(8)),
  EMAIL_PROVIDER: z.enum(["none", "mock", "smtp"]).default("none"),
  // SMTP (EMAIL_PROVIDER=smtp). Server-side only; never prefix these with NEXT_PUBLIC_.
  SMTP_HOST: optional(z.string().min(1)),
  SMTP_PORT: optional(z.coerce.number().int().min(1).max(65535)),
  SMTP_SECURE: optional(z.enum(["true", "false"]).transform((v) => v === "true")),
  SMTP_USER: optional(z.string().min(1)),
  SMTP_PASSWORD: optional(z.string().min(1)),
  SMTP_FROM_EMAIL: optional(z.email()),
  SMTP_FROM_NAME: optional(z.string().min(1)),
  SALES_NOTIFICATION_EMAIL: optional(z.email()),
  // Razorpay: online payment stays off until both the key pair is set. The webhook secret is needed to receive payment events.
  RAZORPAY_KEY_ID: optional(z.string().min(1)),
  RAZORPAY_KEY_SECRET: optional(z.string().min(1)),
  RAZORPAY_WEBHOOK_SECRET: optional(z.string().min(1)),
  // WhatsApp order updates (whatapi.in). Off until all three are set. Server-only.
  WHATSAPP_API_URL: optional(z.string().min(1)),
  WHATSAPP_ACCESS_TOKEN: optional(z.string().min(1)),
  WHATSAPP_PHONE_NUMBER_ID: optional(z.string().min(1)),
}).superRefine((env, ctx) => {
  if (env.CRM_PROVIDER !== "abija") return;
  for (const name of ["ABIJA_ENQUIRY_API_URL", "ABIJA_ENQUIRY_API_KEY"] as const) {
    if (!env[name]) ctx.addIssue({ code: "custom", path: [name], message: "required when CRM_PROVIDER=abija" });
  }
});

export type ServerEnv = z.infer<typeof schema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid server configuration: ${missing}. See .env.example.`);
  }
  if (process.env.NODE_ENV === "production" && (parsed.data.CRM_PROVIDER === "mock" || parsed.data.EMAIL_PROVIDER === "mock")) {
    throw new Error("Mock integration providers are not allowed in production.");
  }
  const d = parsed.data;
  if (d.EMAIL_PROVIDER === "smtp" && (!d.SMTP_HOST || !d.SMTP_PORT || !d.SMTP_FROM_EMAIL)) throw new Error("EMAIL_PROVIDER=smtp needs SMTP_HOST, SMTP_PORT and SMTP_FROM_EMAIL. See .env.example.");
  cached = parsed.data;
  return cached;
}
