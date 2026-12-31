import { z } from "zod";
import { UPLOAD_LIMIT_BYTES } from "@/lib/upload-limit";

export const ENQUIRY_STATUSES = [
  "new",
  "under_review",
  "info_required",
  "quotation_prepared",
  "quotation_sent",
  "accepted",
  "rejected",
  "closed",
] as const;

export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const ENQUIRY_STATUS_LABELS: Record<EnquiryStatus, string> = {
  new: "New",
  under_review: "Under review",
  info_required: "Additional information required",
  quotation_prepared: "Quotation prepared",
  quotation_sent: "Quotation sent",
  accepted: "Accepted",
  rejected: "Rejected",
  closed: "Closed",
};

export const ATTACHMENT_RULES = {
  maxFiles: 3,
  /** All the files together: the host refuses larger requests. */
  maxBytes: UPLOAD_LIMIT_BYTES,
  accept: ".jpg,.jpeg,.png,.webp,.pdf",
} as const;

const trimmed = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) =>
  trimmed(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const enquiryItemSchema = z
  .object({
    productId: z.uuid().optional().or(z.literal("").transform(() => undefined)),
    productName: optionalText(160),
    // Blank means "not given": without the preprocess, "" would coerce to 0 and fail min(1).
    quantity: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? undefined : typeof v === "string" ? v.replace(/[,\s]/g, "") : v),
      z.coerce
        .number({ error: "Enter a quantity in pieces." })
        .int("Use whole pieces.")
        .min(1, "Quantity must be at least 1.")
        .max(10_000_000, "That quantity looks too large.")
        .optional(),
    ),
    specifications: optionalText(1000),
  })
  .refine((item) => item.productId || item.productName, {
    message: "Choose a product or describe what you need.",
    path: ["productName"],
  });

/**
 * Estimated total value of the enquiry in rupees, as a plain number (the Abija CRM's `value` must be numeric).
 * Accepts "50000", "50,000" and "₹ 50,000"; blank means not given. Stored as digits.
 */
const estimatedValue = z
  .preprocess(
    (v) => {
      if (typeof v !== "string") return v;
      const s = v.replace(/[₹,\s]|\brs\.?|\binr\b/gi, "");
      return s === "" ? undefined : s;
    },
    z.string().regex(/^\d{1,12}(\.\d{1,2})?$/, "Enter the value as a number in rupees, for example 50000.").optional(),
  )
  .transform((v) => (v ? v : undefined));

/** GSTIN: 2-digit state code, 10-character PAN, entity number, "Z", check character. */
export const GSTIN_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Right shape and right check character (the 15th, worked out from the other 14). Does not tell whether the number is registered. */
export function isGstin(value: string) {
  if (!GSTIN_PATTERN.test(value)) return false;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const n = GSTIN_CHARS.indexOf(value[i]) * ((i % 2) + 1);
    sum += Math.floor(n / 36) + (n % 36);
  }
  return value[14] === GSTIN_CHARS[(36 - (sum % 36)) % 36];
}

/** IEC: the holder's PAN, or 10 digits on codes issued before PAN was used. */
export const IEC_PATTERN = /^([A-Z]{5}\d{4}[A-Z]|\d{10})$/;

/** Enquiries keep either number in `gst_number`; a GSTIN has 15 characters and an IEC 10. */
export const taxIdLabel = (value: string) => (IEC_PATTERN.test(value) ? "IEC" : "GSTIN");

export const enquirySchema = z.object({
  idempotencyKey: z.uuid(),
  customerName: trimmed(120).min(2, "Please enter your name."),
  companyName: trimmed(160).min(2, "Please enter your shop name."),
  gstNumber: trimmed(15)
    .transform((v) => v.toUpperCase())
    .pipe(z.string().refine((v) => isGstin(v) || IEC_PATTERN.test(v), "Enter a valid 15-character GST number or 10-character IEC.")),
  priceListRequest: z.boolean().default(false),
  email: z.email("Enter a valid email address.").trim().max(200),
  phone: trimmed(32)
    .min(7, "Enter a phone number with country code.")
    .regex(/^\+?[0-9 ()-]{7,}$/, "Use digits, spaces and an optional leading +."),
  country: optionalText(80),
  address: optionalText(300),
  message: trimmed(4000).min(10, "Tell us a little about your requirement (at least 10 characters)."),
  targetBudget: estimatedValue,
  items: z.array(enquiryItemSchema).min(1, "Add at least one product or requirement.").max(20, "Up to 20 lines per enquiry."),
  consent: z.literal(true, { error: "Please confirm we may contact you about this enquiry." }),
  // Honeypot: real users never fill this.
  website: z.string().max(0).optional(),
});

export type EnquiryInput = z.infer<typeof enquirySchema>;

export const enquiryUpdateSchema = z.object({
  status: z.enum(ENQUIRY_STATUSES),
  quotationAmount: z.coerce.number().min(0).max(1e12).optional(),
  quotationCurrency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Use a 3-letter currency code, e.g. INR.")
    .optional(),
  quotationValidUntil: z.iso.date().optional(),
  quotationDetails: optionalText(4000),
  followUpAt: z.iso.datetime({ local: true }).optional(),
  followUpOutcome: optionalText(1000),
});

export const enquiryNoteSchema = z.object({
  note: trimmed(4000).min(1, "Note cannot be empty."),
});
