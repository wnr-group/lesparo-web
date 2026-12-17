"use client";

import { useEffect, useState } from "react";
import { FooterView, type FooterCollection } from "@/components/site/footer-view";
import { HomeView } from "@/components/site/home-view";
import { pickLaunches } from "@/lib/catalogue/launches";
import type { ProductCard } from "@/lib/catalogue/queries";
import type { HomeContent } from "@/lib/validation/home-page";
import type { WhyContent } from "@/lib/validation/pages";

/** What runs inside the admin's preview frame: the home page, redrawn from each draft the editor sends. */
export function HomePreviewPage({ saved, products, published, collections, why }: { why: WhyContent; saved: HomeContent; products: ProductCard[]; published: string[]; collections: FooterCollection[] }) {
  const [draft, setDraft] = useState<{ content: HomeContent; section: string; slide?: number }>({ content: saved, section: "" });

  useEffect(() => {
    const hear = (e: MessageEvent) => {
      if (e.origin === location.origin && e.source === window.parent && e.data?.type === "home-draft") setDraft(e.data);
    };
    // Nothing in the preview can be followed, so the frame never leaves this page.
    const stay = (e: MouseEvent) => {
      if ((e.target as Element).closest?.("a[href]")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("message", hear);
    document.addEventListener("click", stay, true);
    window.parent.postMessage({ type: "home-preview-ready" }, location.origin);
    return () => {
      window.removeEventListener("message", hear);
      document.removeEventListener("click", stay, true);
    };
  }, []);

  useEffect(() => {
    if (!draft.section) return;
    const el = document.querySelector(`[data-home="${CSS.escape(draft.section)}"]`);
    if (el) window.scrollTo({ top: draft.section === "banner" ? 0 : el.getBoundingClientRect().top + window.scrollY - 100, behavior: "instant" });
  }, [draft.section]);

  const launches = pickLaunches(products, draft.content.launches.products);

  return (
    <>
      {/* Scroll-in animations are skipped here, so a section being edited is always visible. */}
      <style>{`:root[data-reveal-on] [data-reveal], :root[data-reveal-on] [data-reveal] > *, :root[data-reveal-on] [data-reveal] .sw-word { opacity: 1 !important; transform: none !important; translate: none !important; clip-path: none !important; }
      /* The saved footer from the site layout gives way to the one drawn from the draft. */
      [data-site-footer="live"] { display: none; }`}</style>
      <HomeView why={why} content={draft.content} launches={launches} published={published} slide={draft.section === "banner" ? draft.slide : undefined} />
      <FooterView preview quote={draft.content.quote} footer={draft.content.footer} collections={collections} />
    </>
  );
}
