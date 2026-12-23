"use client";

import { useState, useTransition } from "react";

type ActionState = { ok?: boolean; error?: string };

/** A product's weightage, saved on Enter or on leaving the box. */
export function ShopWeight({ name, weight, max, action }: { name: string; weight: number; max: number; action: (weight: number) => Promise<ActionState> }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const save = (input: HTMLInputElement) => {
    const next = input.value.trim() === "" ? 0 : Number(input.value);
    if (!Number.isFinite(next) || next < 0 || next > max || next === weight) {
      input.value = String(weight);
      return;
    }
    start(async () => setError((await action(next)).error ?? null));
  };

  return (
    <>
      <input
        // Remounts when the saved weightage changes, so the box always shows the current one.
        key={weight}
        type="number"
        step="any"
        min={0}
        max={max}
        defaultValue={weight}
        readOnly={pending}
        aria-label={`Priority of ${name}`}
        className={`field h-9 w-20 py-0 text-sm tabular-nums ${pending ? "opacity-50" : ""}`}
        onBlur={(e) => save(e.currentTarget)}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      {error && <span className="mt-1 block text-xs text-danger">{error}</span>}
    </>
  );
}
