/**
 * Policy pages. `status: "verified"` text is copied from lesparo.com; everything else is
 * still pending business approval. Do not publish invented policies.
 */
export type Policy = {
  slug: string;
  title: string;
  status: "verified" | "pending";
  source?: string;
  sections: { heading?: string; body: string[] }[];
};

/** lesparo.com publishes this same text as both its quality policy and its terms and conditions. */
const QUALITY_SECTIONS: Policy["sections"] = [
  {
    heading: "QP-1",
    body: [
      "It is our Abija Exports quality policy to provide the customer with good quality wearables and an unforgettable wearing experience, to the agreed requirement in accordance with the details and price. The company is committed to achieving customer satisfaction by the use of quality procedures which will be operated to meet or exceed the requirements of international standards.",
    ],
  },
  {
    heading: "QP-2",
    body: [
      "Our replacement policy speaks for our quality assurance, and our company tries to meet international quality with maximum effort and standard quality parameters.",
    ],
  },
];

export const POLICIES: Policy[] = [
  {
    slug: "quality",
    title: "Quality policy",
    status: "verified",
    source: "https://lesparo.com/en/content/3-terms-and-conditions-of-use",
    sections: QUALITY_SECTIONS,
  },
  {
    slug: "privacy",
    title: "Privacy",
    status: "pending",
    sections: [
      {
        heading: "What we collect",
        body: [
          "Orders: your name, email, mobile number, delivery address, the items you buy and, if you give it, your GST number.",
          "Accounts: your name, email, mobile number and saved addresses. Your password is kept protected, so our staff cannot read it.",
          "Wholesale enquiries: your name, shop name, GST number or IEC, email, phone, address, country, the products and quantities you ask about, your message and any reference files you attach.",
        ],
      },
      {
        heading: "How we use it",
        body: [
          "We use these details to process and deliver your orders, answer your enquiries, manage your account and send you messages about them. Order updates are sent on WhatsApp only if you tick that option at checkout.",
        ],
      },
      {
        heading: "Payments",
        body: [
          "Online payments are handled by Razorpay. Your card, UPI and bank details are entered with Razorpay and are not stored on this website.",
        ],
      },
      {
        heading: "Who sees it",
        body: [
          "Your details are visible to authorised LESPARO staff. We share what is needed with the services that run the website and fulfil your order, such as the companies that handle our website, payments, delivery, email and WhatsApp messages. Files you attach are kept private.",
        ],
      },
      {
        heading: "Cookie Policy",
        body: [
          "Your phone or computer remembers that you are signed in, along with your cart, wishlist and enquiry list. To stop misuse of our forms, we also count for a short time how often they are sent, without noting who you are.",
        ],
      },
      {
        heading: "Questions",
        body: [
          "To ask about, correct or remove your details, contact us using the details on our Contact page.",
        ],
      },
    ],
  },
  {
    slug: "terms",
    title: "Terms of use",
    status: "verified",
    source: "https://lesparo.com/en/content/3-terms-and-conditions-of-use",
    sections: QUALITY_SECTIONS,
  },
  {
    slug: "shipping-returns",
    title: "Shipping & returns",
    status: "pending",
    sections: [
      {
        heading: "Delivery charges",
        body: [
          "Parcels are sent from Erode, Tamil Nadu. The delivery charge depends on your PIN code and the weight of your order, counted as 500 g for each item. It follows India Post parcel rates, includes GST and is shown at checkout once you enter your PIN code.",
        ],
      },
      {
        heading: "Payment before dispatch",
        body: [
          "Online orders must be paid within 30 minutes of being placed. An unpaid order is cancelled automatically.",
        ],
      },
      {
        heading: "Returns, replacements and refunds",
        body: [
          "If an item arrives damaged or is not what you ordered, please contact us with your order number. Our team will confirm the replacement or refund terms with you.",
        ],
      },
      {
        heading: "Wholesale orders",
        body: [
          "Delivery and replacement terms for wholesale orders are agreed directly with our sales team.",
        ],
      },
    ],
  },
];
