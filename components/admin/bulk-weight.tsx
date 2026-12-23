"use client";

import { useRef, useState, useTransition } from "react";
import { buttonClass } from "@/components/ui/button";

type ActionState = { ok?: boolean; error?: string };

/**
 * Gives many products one weightage. Wraps the products table: every row checkbox named "pick" inside it counts.
 * `matching` is every product the current filters find, across all pages.
 */
export function BulkWeight({ matching, max, action, children }: { matching: string[]; max: number; action: (ids: string[], weight: number) => Promise<ActionState>; children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [everything, setEverything] = useState(false);
  const [wholePage, setWholePage] = useState(false);
  const [weight, setWeight] = useState("");
  const [message, setMessage] = useState<ActionState & { count?: number }>({});
  const [pending, start] = useTransition();

  const boxes = () => [...(root.current?.querySelectorAll<HTMLInputElement>('input[name="pick"]') ?? [])];
  const read = () => {
    const all = boxes();
    const ticked = all.filter((b) => b.checked).map((b) => b.value);
    setPicked(ticked);
    setWholePage(ticked.length > 0 && ticked.length === all.length);
  };
  const tickPage = (checked: boolean) => {
    boxes().forEach((b) => (b.checked = checked));
    setEverything(false);
    read();
  };

  const chosen = everything ? matching : picked;
  const value = Number(weight);
  const valid = weight.trim() !== "" && Number.isFinite(value) && value >= 0 && value <= max;

  const apply = () => {
    if (!chosen.length || !valid) return;
    start(async () => {
      const result = await action(chosen, value);
      setMessage({ ...result, count: chosen.length });
      if (result.ok) tickPage(false);
    });
  };

  return (
    <div
      ref={root}
      onChange={(e) => {
        if ((e.target as HTMLInputElement).name !== "pick") return;
        setEverything(false);
        setMessage({});
        read();
      }}
    >
      <div className="sticky top-0 z-10 mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-plate px-4 py-3 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" className="accent-indigo" checked={!everything && wholePage} onChange={(e) => tickPage(e.target.checked)} />
          Select all on this page
        </label>
        {matching.length > 0 && !everything && (
          <button type="button" className="font-semibold text-indigo hover:underline" onClick={() => (tickPage(true), setEverything(true))}>
            Select all {matching.length} matching
          </button>
        )}
        <span className="font-semibold tabular-nums">{chosen.length} selected</span>
        {chosen.length > 0 && (
          <button type="button" className="text-muted hover:underline" onClick={() => tickPage(false)}>
            Clear
          </button>
        )}
        <span className="ml-auto flex items-center gap-2">
          <label htmlFor="bulk-weight">Priority (higher shows first)</label>
          <input id="bulk-weight" type="number" step="any" min={0} max={max} value={weight} onChange={(e) => setWeight(e.target.value)} onKeyDown={(e) => e.key === "Enter" && apply()} className="field h-9 w-24 py-0 tabular-nums" />
          <button type="button" className={buttonClass("primary", "sm")} disabled={pending || !chosen.length || !valid} onClick={apply}>
            {pending ? "Applying…" : "Apply"}
          </button>
        </span>
        <span role="status" className="w-full empty:hidden">
          {message.ok && <span className="text-success">Priority set on {message.count} products.</span>}
          {message.error && <span className="text-danger">{message.error}</span>}
        </span>
      </div>
      {children}
    </div>
  );
}
