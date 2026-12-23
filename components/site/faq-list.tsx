"use client";

import { ChevronDown, Plus } from "lucide-react";
import { useState } from "react";

/** How many questions show before the shopper asks for the rest. */
const FIRST = 3;

/** The questions as plain disclosure widgets. Opening the third one, or pressing the button, brings in the rest. */
export function FaqList({ items }: { items: { question: string; answer: string }[] }) {
  const [all, setAll] = useState(false);
  const rest = items.length - FIRST;
  return (
    // Fills the column, so the button can sit level with the one beside the heading.
    <div className="flex h-full flex-col">
      <div className="divide-y divide-line border-y border-line">
        {items.map(({ question, answer }, i) => (
          // Hidden questions stay in the page, so search engines still read them.
          <details key={question + i} className="group py-5" hidden={!all && i >= FIRST} onToggle={(e) => i === FIRST - 1 && e.currentTarget.open && setAll(true)}>
            <summary className="flex cursor-pointer transition-colors hover:text-indigo list-none items-center justify-between gap-6 font-display text-lg font-bold sm:text-xl [&::-webkit-details-marker]:hidden">
              {question}
              <Plus className="size-5 shrink-0 transition-transform duration-300 group-open:rotate-45" aria-hidden />
            </summary>
            <p className="mt-3 max-w-2xl leading-relaxed text-ink-soft">{answer}</p>
          </details>
        ))}
      </div>
      {rest > 0 && (
        <div className="mt-auto pt-6">
          <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="inline-flex h-12 items-center gap-2 rounded-full border border-ink/20 px-6 text-sm font-bold transition-colors hover:bg-ink hover:text-white">
            {all ? "Show fewer questions" : `View all questions (${rest} more)`}
            <ChevronDown className={`size-4 transition-transform duration-300 ${all ? "rotate-180" : ""}`} aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}
