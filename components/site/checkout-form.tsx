"use client";

import { CheckCircle2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CheckoutState } from "@/app/(site)/checkout/actions";
import { ButtonLink } from "@/components/ui/button";
import { orderKeys } from "@/lib/checkout-key";
import { formatPrice } from "@/lib/format";
import { quoteShipping, ShippingError } from "@/lib/shipping";
import { MOBILE_HINT, MOBILE_PATTERN, PIN_HINT, PIN_PATTERN } from "@/lib/validation/contact";
import { isGstin } from "@/lib/validation/enquiry";
import { AccountPrompt, type AccountDefaults } from "./account-prompt";
import { useCart } from "./cart";
import { VariantLine } from "./variant-line";
import { BackLink } from "@/components/ui/back-link";

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label} <span className="text-danger">*</span>
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

const PAYMENTS_ONLINE = [
  ["razorpay", "Pay online", "UPI, cards, netbanking and wallets, securely through Razorpay."],
];
const PAYMENTS_OFFLINE = [
  ["online_pending", "Pay online", "We will send you a secure payment link after confirming your order."],
];

const noSubscribe = () => () => {};

export type CheckoutPrefill = { customerName?: string; phone?: string; email?: string; addressLine?: string; city?: string; state?: string; postcode?: string };

type Props = { action: (s: CheckoutState, fd: FormData) => Promise<CheckoutState>; onlinePayments?: boolean; prefill?: CheckoutPrefill; signedIn?: boolean };

const GST_MESSAGE = "Enter a valid GST number";

/**
 * Next keeps a page's state while the buyer is elsewhere on the site. After an order is saved that would bring them back to the
 * old confirmation with no way to order again, so the next visit then starts a fresh form. An unsent form is kept, and so is
 * the confirmation when the browser's Back button returns to it.
 */
export function CheckoutForm(props: Props) {
  // A new id for each visit by a link or a redirect; Back and Forward bring the old one back.
  const { bfcacheId } = useRouter();
  const [form, setForm] = useState<{ round: number; savedOn: string | null }>({ round: 0, savedOn: null });
  if (form.savedOn !== null && form.savedOn !== bfcacheId) setForm({ round: form.round + 1, savedOn: null });
  return <OrderForm key={form.round} {...props} onSaved={() => setForm((f) => ({ ...f, savedOn: bfcacheId }))} />;
}

function OrderForm({ action, onlinePayments = false, prefill = {}, signedIn, onSaved }: Props & { onSaved: () => void }) {
  const router = useRouter();
  const PAYMENTS = onlinePayments ? PAYMENTS_ONLINE : PAYMENTS_OFFLINE;
  const cart = useCart();
  // Done as soon as the server answers, not in an effect: an effect can still be waiting when the buyer clicks away, and would
  // then run on their next visit and empty the new cart.
  const [state, formAction, pending] = useActionState(
    async (previous: CheckoutState, fd: FormData) => {
      const result = await action(previous, fd);
      if (result.status === "success" || result.status === "placed") {
        // An unpaid online order keeps its key, so ordering the same cart again reopens it instead of holding more stock.
        if (!(result.status === "placed" && result.online)) orderKeys.done();
        onSaved();
        // An online order keeps its cart until the payment is confirmed (see payment-status.tsx).
        if (result.status === "success") cart.clear();
      }
      if (result.status === "error") orderKeys.done();
      return result;
    },
    { status: "idle" } as CheckoutState,
  );
  const [pin, setPin] = useState(prefill.postcode ?? "");
  const [gst, setGst] = useState("");
  const [gstTouched, setGstTouched] = useState(false);
  const gstWrong = gst !== "" && !isGstin(gst);
  // Say so once all 15 characters are in or the box is left, not on every keystroke.
  const gstProblem = gstWrong && (gstTouched || gst.length === 15) ? GST_MESSAGE : "";
  // A guest who tries to order is asked to create an account; what they typed is carried over to it.
  const [askAccount, setAskAccount] = useState<AccountDefaults | null>(null);
  const requireAccount = (e: React.FormEvent<HTMLFormElement>) => {
    if (signedIn !== false) return;
    // Stopping the submit here, not inside the action, keeps the form filled in.
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setAskAccount({ name: String(fd.get("customerName") ?? ""), email: String(fd.get("email") ?? ""), phone: String(fd.get("phone") ?? "") });
  };
  // A display estimate only: the server works the delivery charge out again when the order is placed.
  let quote: ReturnType<typeof quoteShipping> | null = null;
  let pinProblem = "";
  try {
    if (cart.count > 0) quote = quoteShipping(cart.count, pin);
  } catch (err) {
    // Say why only once a whole PIN has been typed, not on every keystroke.
    if (err instanceof ShippingError && pin.replace(/\s/g, "").length >= 6) pinProblem = err.message;
  }
  // The key is made when the order is sent, from what is being sent. Submitting needs JavaScript, so wait until it is running.
  const ready = useSyncExternalStore(noSubscribe, () => true, () => false);
  const submit = (fd: FormData) => {
    fd.set("idempotencyKey", orderKeys.keyFor(fd));
    formAction(fd);
  };
  const statusRef = useRef<HTMLDivElement>(null);
  const pushed = useRef(false);
  const f = state.status === "error" ? state.fields : {};

  useEffect(() => {
    // The order is saved; its confirmation page shows the details and, for online orders, takes the payment.
    if (state.status === "placed" && !pushed.current) {
      pushed.current = true;
      router.push(`/checkout/status?o=${encodeURIComponent(state.orderNumber)}&t=${encodeURIComponent(state.accessToken)}`);
    }
    if (state.status !== "idle") statusRef.current?.focus();
  });

  if (state.status === "placed")
    return (
      <div ref={statusRef} tabIndex={-1} role="status" className="mt-10 flex max-w-xl items-center gap-3 border border-line bg-paper p-8 outline-none">
        <Loader2 className="size-5 animate-spin" aria-hidden />
        <p className="font-semibold">Order saved. {state.online ? "Taking you to secure payment…" : "Opening your confirmation…"}</p>
      </div>
    );

  if (state.status === "success")
    return (
      <div ref={statusRef} tabIndex={-1} role="status" className="mt-10 max-w-xl border border-line bg-paper p-8 outline-none">
        <CheckCircle2 className="size-8 text-success" aria-hidden />
        <h2 className="mt-4 font-display text-3xl font-bold">Thank you, your order is placed</h2>
        <p className="mt-3 text-ink-soft">
          Order reference <strong className="font-bold text-ink">{state.orderNumber}</strong> · {formatPrice(state.subtotal + state.shipping, state.currency)}. We will confirm delivery details and payment with you by phone or email.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <ButtonLink href="/shop">Continue shopping</ButtonLink>
          <ButtonLink href="/" variant="secondary">
            Back to home
          </ButtonLink>
        </div>
      </div>
    );

  if (!cart.lines.length)
    return (
      <div className="mt-10 border border-line bg-paper p-8">
        <p className="font-display text-2xl font-bold">Your cart is empty</p>
        <ButtonLink href="/shop" className="mt-5">
          Browse the shop
        </ButtonLink>
      </div>
    );

  const items = JSON.stringify(cart.lines.map((l) => ({ productId: l.productId, size: l.size, colour: l.colour, quantity: l.quantity })));
  const currency = cart.lines[0].currency;
  const input = "field h-12";

  return (
    <>
    <form action={submit} onSubmit={requireAccount} className="mt-10 grid gap-10 lg:grid-cols-[1fr_22rem] lg:gap-14">
      <input type="hidden" name="items" value={items} />
      <div aria-hidden className="absolute -left-[9999px]">
        <label>
          Website <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <div className="space-y-8">
        {state.status === "error" && (
          <div ref={statusRef} tabIndex={-1} role="alert" className="border border-danger/40 bg-danger-soft p-4 text-sm text-danger outline-none">
            {state.message}
          </div>
        )}
        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 font-display text-xl font-bold">Contact</legend>
          <Field id="customerName" label="Full name" error={f.customerName}>
            <input id="customerName" name="customerName" defaultValue={prefill.customerName} autoComplete="name" required className={input} />
          </Field>
          <Field id="phone" label="Mobile number" error={f.phone}>
            <input id="phone" name="phone" type="tel" inputMode="tel" maxLength={17} pattern={MOBILE_PATTERN} title={MOBILE_HINT} placeholder="98765 43210" defaultValue={prefill.phone} autoComplete="tel" required className={input} />
          </Field>
          <div className="sm:col-span-2">
            <Field id="email" label="Email" error={f.email}>
              <input id="email" name="email" type="email" defaultValue={prefill.email} autoComplete="email" required className={input} />
            </Field>
          </div>
          <label className="flex cursor-pointer items-start gap-3 text-sm sm:col-span-2">
            <input type="checkbox" name="whatsappOptIn" className="mt-0.5 size-4 accent-indigo" />
            <span>Send me updates about this order on WhatsApp, to the mobile number above.</span>
          </label>
        </fieldset>
        <fieldset className="grid gap-5 sm:grid-cols-2">
          <legend className="mb-4 font-display text-xl font-bold">Delivery address</legend>
          <div className="sm:col-span-2">
            <Field id="addressLine" label="Address" error={f.addressLine}>
              <input id="addressLine" name="addressLine" defaultValue={prefill.addressLine} autoComplete="street-address" required className={input} />
            </Field>
          </div>
          <Field id="city" label="City" error={f.city}>
            <input id="city" name="city" defaultValue={prefill.city} autoComplete="address-level2" required className={input} />
          </Field>
          <Field id="state" label="State" error={f.state}>
            <input id="state" name="state" defaultValue={prefill.state} autoComplete="address-level1" required className={input} />
          </Field>
          <Field id="postcode" label="PIN code" error={f.postcode}>
            <input id="postcode" name="postcode" value={pin} onChange={(e) => setPin(e.target.value)} inputMode="numeric" maxLength={7} pattern={PIN_PATTERN} title={PIN_HINT} placeholder="638001" autoComplete="postal-code" required className={input} />
          </Field>
        </fieldset>
        <fieldset>
          <legend className="mb-4 font-display text-xl font-bold">Billing</legend>
          <label htmlFor="gstNumber" className="mb-1.5 block text-sm font-medium">
            GST number <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id="gstNumber"
            name="gstNumber"
            maxLength={15}
            value={gst}
            onChange={(e) => {
              const value = e.target.value.toUpperCase().replace(/\s/g, "");
              setGst(value);
              // The browser then refuses to submit a number with a wrong check digit.
              e.target.setCustomValidity(!value || isGstin(value) ? "" : GST_MESSAGE);
            }}
            onBlur={() => setGstTouched(true)}
            placeholder="Enter a valid GST number"
            autoCapitalize="characters"
            autoComplete="off"
            aria-invalid={gstProblem || f.gstNumber ? true : undefined}
            aria-describedby={gstProblem || f.gstNumber ? "gstNumber-error" : undefined}
            className={`${input} w-full uppercase placeholder:normal-case`}
          />
          {(gstProblem || f.gstNumber) && (
            <p id="gstNumber-error" role="alert" className="mt-1.5 text-xs text-danger">
              {gstProblem || f.gstNumber}
            </p>
          )}
        </fieldset>
        <fieldset>
          <legend className="mb-4 font-display text-xl font-bold">Payment</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {PAYMENTS.map(([v, t, d], i) => (
              <label key={v} className="flex cursor-pointer gap-3 border border-sand bg-white p-4 has-[:checked]:border-indigo has-[:checked]:bg-indigo-soft">
                <input type="radio" name="paymentMethod" value={v} defaultChecked={i === 0} className="mt-1 accent-indigo" />
                <span>
                  <span className="block font-semibold">{t}</span>
                  <span className="block text-sm text-muted">{d}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">{onlinePayments ? "Online payments are processed by Razorpay. Your order is saved first, so a closed or failed payment can be retried." : "Online card payment is not switched on yet: no payment is taken on this website."}</p>
        </fieldset>
        <div>
          <label htmlFor="notes" className="mb-1.5 block text-sm font-medium">
            Order notes <span className="font-normal text-muted">(optional)</span>
          </label>
          <textarea id="notes" name="notes" rows={3} maxLength={500} className="field" />
        </div>
      </div>

      <aside className="h-fit border border-line bg-paper p-6 lg:sticky lg:top-28">
        <h2 className="font-display text-xl font-bold">Your order</h2>
        <ul className="mt-4 divide-y divide-line text-sm">
          {cart.lines.map((l) => (
            <li key={`${l.productId}:${l.size}:${l.colour}`} className="flex justify-between gap-3 py-3">
              <span>
                {l.name}
                <VariantLine colour={l.colour} size={l.size} />
                <span className="block text-xs text-muted">Qty {l.quantity}</span>
              </span>
              <span className="tabular-nums">{formatPrice(l.price * l.quantity, l.currency)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 flex justify-between gap-3 border-t border-line pt-4 text-sm font-bold">
          <span>Product Total</span>
          <span className="tabular-nums">{formatPrice(cart.subtotal, currency)}</span>
        </p>
        <p className="mt-2 flex justify-between gap-3 text-sm text-muted">
          <span>Shipping Charges</span>
          <span className={quote ? "tabular-nums text-ink" : undefined}>{quote ? formatPrice(quote.total, currency) : "Enter PIN code"}</span>
        </p>
        {pinProblem && (
          <p role="alert" className="mt-1.5 text-xs text-danger">
            {pinProblem}
          </p>
        )}
        <p className="mt-3 flex justify-between gap-3 border-t border-line pt-3 text-[0.95rem] font-bold">
          <span>Total Amount</span>
          <span className="tabular-nums">{formatPrice(cart.subtotal + (quote?.total ?? 0), currency)}</span>
        </p>
        <p className="mt-2 text-xs text-muted">Final prices and delivery are confirmed from our current price list when your order is placed. The total includes delivery once you enter your PIN code.</p>
        <button type="submit" disabled={pending || !ready} className="mt-6 inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-indigo font-semibold text-white transition-colors hover:bg-indigo-deep disabled:opacity-60">
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {pending ? "Placing order…" : "Place order"}
        </button>
        <BackLink href="/cart" className="mt-3 w-full">
          Back to cart
        </BackLink>
      </aside>
    </form>
    {signedIn === false && askAccount && <AccountPrompt defaults={askAccount} onClose={() => setAskAccount(null)} />}
    </>
  );
}
