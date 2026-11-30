import clsx from "clsx";
import { ShoppingBag, Store } from "lucide-react";
import type { Audience } from "@/lib/services/buyers";

/** One colour and icon for each kind of buyer, used across the admin so the two are never mistaken for each other. */
export const AUDIENCE = {
  retail: { tag: "Retail", icon: ShoppingBag, solid: "bg-indigo text-white", soft: "bg-indigo-soft text-indigo", text: "text-indigo", edge: "border-t-4 border-t-indigo", dot: "bg-indigo" },
  b2b: { tag: "B2B", icon: Store, solid: "bg-teal-700 text-white", soft: "bg-teal-50 text-teal-800", text: "text-teal-700", edge: "border-t-4 border-t-teal-700", dot: "bg-teal-700" },
} as const;

export function AudienceTag({ type, children, className }: { type: Audience; children?: React.ReactNode; className?: string }) {
  const { tag, icon: Icon, solid } = AUDIENCE[type];
  return (
    <span className={clsx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[0.7rem] font-semibold uppercase tracking-[0.1em]", solid, className)}>
      <Icon className="size-3.5" aria-hidden />
      {children ?? tag}
    </span>
  );
}
