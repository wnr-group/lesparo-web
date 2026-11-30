"use client";

import { Check, Share2 } from "lucide-react";
import { useState } from "react";

/** Opens the phone's share sheet; where there is none, copies the page link. */
export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) return await navigator.share({ title, url });
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // The visitor closed the share sheet, or the browser blocked the clipboard: nothing to do.
    }
  };

  return (
    <div className="flex shrink-0 items-center gap-2">
      <span role="status" className="text-xs font-medium text-muted">
        {copied ? "Link copied" : ""}
      </span>
      <button type="button" onClick={share} aria-label="Share this product" className="grid size-10 place-items-center rounded-full text-indigo-deep transition-colors hover:bg-indigo-50">
        {copied ? <Check className="size-5" aria-hidden /> : <Share2 className="size-5" aria-hidden />}
      </button>
    </div>
  );
}
