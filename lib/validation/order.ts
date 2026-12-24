import { z } from "zod";
import { mobileField, pinField } from "./contact";
import { GSTIN_PATTERN } from "./enquiry";

export const ORDER_STATUSES = ["new", "confirmed", "shipped", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = { new: "New", confirmed: "Confirmed", shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled" };

export const PAYMENT_STATUSES = ["pending", "verifying", "paid", "failed", "refund_due", "partially_refunded", "refunded"] as const;
// "cod" is no longer offered; its label stays for orders already placed that way.
export const PAYMENT_METHODS = { cod: "Cash on delivery", razorpay: "Pay online (Razorpay)", online_pending: "Pay online (we will send a payment link)" } as const;

const text = (max: number, min = 1, msg = "This field is required.") => z.string().trim().min(min, msg).max(max);

export const orderItemSchema = z.object({
  productId: z.uuid(),
  size: z.string().trim().max(20).nullable().optional(),
  colour: z.string().trim().max(60).nullable().optional(),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1.").max(20, "Up to 20 per item. For larger quantities please enquire for wholesale."),
});

export const orderSchema = z.object({
  idempotencyKey: z.uuid(),
  customerName: text(120, 2, "Enter your name."),
  email: z.email("Enter a valid email address.").trim().max(200),
  phone: mobileField,
  addressLine: text(300, 5, "Enter your address."),
  city: text(80, 2, "Enter your city."),
  state: text(80, 2, "Enter your state."),
  postcode: pinField,
  gstNumber: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => !v || GSTIN_PATTERN.test(v), "Enter a valid 15-character GST number, for example 33ABCDE1234F1Z5, or leave it empty.")
    .transform((v) => v || undefined)
    .optional(),
  notes: z.string().trim().max(500).optional().transform((v) => v || null),
  /** The checkbox sends "on" when ticked and nothing when not. */
  whatsappOptIn: z.string().optional(),
  paymentMethod: z.enum(["razorpay", "online_pending"]),
  /** Honeypot: real visitors never fill this. */
  website: z.string().max(0).optional(),
  items: z.array(orderItemSchema).min(1, "Your cart is empty.").max(30),
});
export type OrderInput = z.infer<typeof orderSchema>;
