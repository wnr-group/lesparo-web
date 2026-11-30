"use client";

import { useEffect, useRef, useState } from "react";
import type { HomeContent } from "@/lib/validation/home-page";

export type PreviewState = { content: HomeContent; section: string; slide?: number };

const WIDTHS = { computer: 1440, phone: 390 } as const;

/**
 * The real home page in a frame, drawn at a computer or phone width and scaled to fit. The frame says when it is ready; from
 * then on it is sent the content as it stands in the form, with the section being edited so it can scroll there.
 */
export function HomePreviewFrame({ state, device }: { state: PreviewState; device: keyof typeof WIDTHS }) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [ready, setReady] = useState(0);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    const hear = (e: MessageEvent) => {
      if (e.origin === location.origin && e.source === frame.current?.contentWindow && e.data?.type === "home-preview-ready") setReady((n) => n + 1);
    };
    window.addEventListener("message", hear);
    return () => window.removeEventListener("message", hear);
  }, []);

  useEffect(() => {
    if (ready) frame.current?.contentWindow?.postMessage({ type: "home-draft", ...state }, location.origin);
  }, [state, ready]);

  const width = WIDTHS[device];
  const scale = Math.min(1, size.width / width) || 0.5;
  return (
    <div ref={box} className="relative size-full overflow-hidden rounded-xl border border-line bg-white">
      <iframe
        ref={frame}
        src="/home-preview"
        title="Home page preview"
        className="absolute top-0 origin-top-left border-0"
        style={{ width, height: size.height / scale || "100%", left: Math.max(0, (size.width - width * scale) / 2), transform: `scale(${scale})` }}
      />
    </div>
  );
}
