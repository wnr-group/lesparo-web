"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cancelOrderAction } from "@/app/(site)/checkout/status/actions";

export function CancelOrder({ orderNumber, token }: { orderNumber: string; token: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const cancel = () =>
    start(async () => {
      const result = await cancelOrderAction(orderNumber, token);
      setMessage(result.ok ? "" : result.message);
      setAsking(false);
      router.refresh();
    });

  return (
    <div className="mt-4 text-center text-sm">
      {message && (
        <p role="alert" className="mb-3 text-danger">
          {message}
        </p>
      )}
      {asking ? (
        <p className="flex flex-wrap items-center justify-center gap-3">
          <span>Cancel this order?</span>
          <button type="button" onClick={cancel} disabled={pending} className="font-semibold text-danger underline disabled:opacity-60">
            {pending ? "Cancelling…" : "Yes, cancel it"}
          </button>
          <button type="button" onClick={() => setAsking(false)} disabled={pending} className="font-semibold underline">
            Keep it
          </button>
        </p>
      ) : (
        <button type="button" onClick={() => setAsking(true)} className="font-semibold text-ink-soft underline hover:text-ink">
          Cancel order
        </button>
      )}
    </div>
  );
}
