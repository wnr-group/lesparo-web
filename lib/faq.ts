import { BUSINESS } from "@/lib/business";

export type FaqItem = { question: string; answer: string };

/** Common buying questions added after the ones saved from the admin. */
const EXTRA: FaqItem[] = [
  { question: "How do I find my size?", answer: "Each product page has a Size guide with the garment measurements. Compare them with a piece that already fits you well." },
  { question: "How do I place an order?", answer: "Choose a size on the product page, add it to your cart and check out with your mobile number and delivery address." },
  { question: "How can I pay?", answer: "The payment options available are shown on the checkout page before you place the order." },
  { question: "Do you make customised T-shirts?", answer: `Yes, we take customised T-shirt orders of 100 pieces or more. For further details, call us on ${BUSINESS.phone.display}.` },
];

const PHONE = /\d{5}[\s-]?\d{5}/;

/**
 * The questions shown on the home page and in the help box. Phone numbers are listed on the Contact page, so a saved
 * answer that quotes one is replaced with the email address. The customised T-shirt answer above quotes one on purpose.
 */
export function faqItems(saved: FaqItem[]): FaqItem[] {
  const clean = saved.map((i) => (PHONE.test(i.answer) ? { ...i, answer: `Write to us at ${BUSINESS.email}, or see the Contact page.` } : i));
  return [...clean, ...EXTRA.filter((e) => !clean.some((i) => i.question.trim().toLowerCase() === e.question.toLowerCase()))];
}
