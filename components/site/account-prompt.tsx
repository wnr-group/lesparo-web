"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LoginForm, RegisterForm } from "@/components/account/auth-forms";

export type AccountDefaults = { name: string; email: string; phone: string };

/** Shown when a guest presses "Place order": an order needs an account. The cart is kept while they sign in or create one. */
export function AccountPrompt({ defaults, onClose }: { defaults: AccountDefaults; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="account-prompt-title" className="m-auto max-h-[92dvh] w-[min(30rem,94vw)] overflow-y-auto rounded-2xl bg-white p-6 text-ink backdrop:bg-ink/45 sm:p-8">
      <div className="flex items-start justify-between gap-4">
        <h2 id="account-prompt-title" className="font-display text-2xl font-bold">
          {creating ? "Create your account" : "Sign in to order"}
        </h2>
        <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full border border-line hover:border-ink">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <p className="mb-5 mt-2 text-sm text-ink-soft">{creating ? "We will email you a link to confirm your address. Then sign in to place your order. Your cart is saved." : "Sign in to place your order. Your cart is saved."}</p>
      {creating ? <RegisterForm next="/checkout" defaults={defaults} /> : <LoginForm next="/checkout" />}
      <p className="mt-5 text-center text-sm">
        {creating ? "Already have an account?" : "New here?"}{" "}
        <button type="button" onClick={() => setCreating((v) => !v)} className="font-semibold text-indigo hover:underline">
          {creating ? "Sign in" : "Create an account"}
        </button>
      </p>
    </dialog>
  );
}
