"use client";

import { ArrowDown, ArrowUp, ChevronDown, ImagePlus, Loader2, Plus, Trash2, Video } from "lucide-react";
import { useId, useState, useTransition, type ReactNode } from "react";
import { sniffVideoType } from "@/lib/services/file-sniff";
import { shrinkUploads, UPLOAD_TOO_LARGE, VIDEO_LIMIT_BYTES, VIDEO_TOO_LARGE } from "@/lib/upload-limit";
import { startHomeVideoUpload, uploadHomeImage } from "@/app/admin/(panel)/content/actions";

/** The form pieces used by the home page editor. Every one is controlled, so the preview can follow each keystroke. */

export function Text({ label, value, onChange, max, rows, placeholder }: { label: string; value: string; onChange: (v: string) => void; max: number; rows?: number; placeholder?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs text-muted">
        {label}
      </label>
      {rows ? (
        <textarea id={id} value={value} rows={rows} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className="field text-sm" />
      ) : (
        <input id={id} value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className="field h-9 py-0 text-sm" />
      )}
    </div>
  );
}

/** A page on this site, chosen from the list or typed. */
export function LinkField({ label = "Link", value, onChange }: { label?: string; value: string; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs text-muted">
        {label}
      </label>
      <input id={id} list="home-links" value={value} maxLength={300} placeholder="/shop" onChange={(e) => onChange(e.target.value)} className="field h-9 py-0 text-sm" />
    </div>
  );
}

export function Picture({ label, value, focus, onChange, onFocus, optional }: { label: string; value: string; focus?: string; onChange: (url: string) => void; onFocus?: (focus: string) => void; optional?: boolean }) {
  const id = useId();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [x = "50%", y = "50%"] = (focus ?? "").split(" ");
  const upload = (file: File | undefined) => {
    if (!file) return;
    const fd = new FormData();
    fd.set("image", file);
    start(async () => {
      // Banners are shown wide, so they keep more pixels than product photos.
      if (!(await shrinkUploads(fd, 2400))) return setError(UPLOAD_TOO_LARGE);
      const result = await uploadHomeImage(fd);
      setError(result.error ?? null);
      if (result.url) onChange(result.url);
    });
  };
  return (
    <div className="flex items-start gap-3">
      <div className="relative aspect-[4/5] w-16 shrink-0 overflow-hidden rounded-lg bg-mist ring-1 ring-line">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element -- a small admin thumbnail
          <img src={value} alt="" className="size-full object-cover" style={{ objectPosition: focus }} />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-center text-[0.6rem] text-muted">None</span>
        )}
        {busy && (
          <span className="absolute inset-0 grid place-items-center bg-white/70">
            <Loader2 className="size-4 animate-spin" aria-hidden />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted">{label}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <label htmlFor={id} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-plate px-3 text-xs font-medium hover:border-ink has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-indigo">
            <ImagePlus className="size-3.5" aria-hidden /> {value ? "Replace" : "Upload"}
            <input
              id={id}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              className="sr-only"
              onChange={(e) => {
                upload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {optional && value && (
            <button type="button" onClick={() => onChange("")} className="text-xs text-muted hover:text-danger">
              Remove
            </button>
          )}
        </div>
        {onFocus && value && (
          <label className="mt-2 flex items-center gap-2 text-[0.7rem] text-muted">
            Position: top
            <input type="range" min={0} max={100} value={Number.parseInt(y, 10)} onChange={(e) => onFocus(`${x} ${e.target.value}%`)} aria-label={`${label}: which part stays in view`} className="w-full max-w-40 accent-indigo" />
            bottom
          </label>
        )}
        {error && (
          <p role="alert" className="mt-1 text-xs text-danger">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

/** A list the admin can add to, remove from and reorder. */
export function Items<T>({ name, items, onChange, blank, max, onPick, children }: { name: string; items: T[]; onChange: (items: T[]) => void; blank: () => T; max: number; onPick?: (index: number) => void; children: (item: T, set: (change: Partial<T>) => void, index: number) => ReactNode }) {
  const move = (i: number, by: -1 | 1) => {
    const next = [...items];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
    onPick?.(i + by);
  };
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <fieldset key={i} onFocusCapture={() => onPick?.(i)} className="space-y-3 rounded-xl border border-line p-3">
          <div className="flex items-center justify-between">
            <legend className="float-left text-xs font-semibold">
              {name} {i + 1}
            </legend>
            <span className="flex items-center text-muted">
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="p-1 hover:text-ink disabled:opacity-30" aria-label={`Move ${name} ${i + 1} up`}>
                <ArrowUp className="size-4" aria-hidden />
              </button>
              <button type="button" disabled={i === items.length - 1} onClick={() => move(i, 1)} className="p-1 hover:text-ink disabled:opacity-30" aria-label={`Move ${name} ${i + 1} down`}>
                <ArrowDown className="size-4" aria-hidden />
              </button>
              <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} className="p-1 hover:text-danger" aria-label={`Remove ${name} ${i + 1}`}>
                <Trash2 className="size-4" aria-hidden />
              </button>
            </span>
          </div>
          {children(item, (change) => onChange(items.map((x, j) => (j === i ? { ...x, ...change } : x))), i)}
        </fieldset>
      ))}
      {items.length < max && (
        <button type="button" onClick={() => { onChange([...items, blank()]); onPick?.(items.length); }} className="inline-flex items-center gap-1 text-sm text-indigo hover:underline">
          <Plus className="size-4" aria-hidden /> Add {name.toLowerCase()}
        </button>
      )}
    </div>
  );
}

/** One home page section: what it is, its show switch and, when opened, its fields. */
export function Section({ title, help, show, onShow, open, onOpen, children }: { title: string; help: string; show: boolean; /** Left out for a part that is always shown. */ onShow?: (show: boolean) => void; open: boolean; onOpen: () => void; children?: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-plate">
      <div className="flex items-center gap-3 px-4">
        <button type="button" onClick={onOpen} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-2 py-3 text-left text-sm font-semibold">
          <ChevronDown aria-hidden className={`size-4 shrink-0 transition-transform ${open ? "" : "-rotate-90"}`} />
          <span className="min-w-0">
            <span className={`block ${show ? "" : "text-muted line-through"}`}>{title}</span>
            <span className="block text-xs font-normal text-muted">{show ? help : "Hidden from customers"}</span>
          </span>
        </button>
        {onShow && (
          <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted">
            <input type="checkbox" checked={show} onChange={(e) => onShow(e.target.checked)} className="accent-indigo" /> Show
          </label>
        )}
      </div>
      {open && children && <div className="space-y-4 border-t border-line p-4">{children}</div>}
    </section>
  );
}

/** A film for the home page: upload an MP4 or WebM (up to 50 MB), preview it, or remove it. Empty means no video yet. */
export function VideoUpload({ label, value, onChange, sound, onSound }: { label: string; value: string; onChange: (url: string) => void; sound: boolean; onSound: (sound: boolean) => void }) {
  const id = useId();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const upload = (file: File | undefined) => {
    if (!file) return;
    if (file.size > VIDEO_LIMIT_BYTES) return setError(VIDEO_TOO_LARGE);
    setError(null);
    start(async () => {
      try {
        const type = sniffVideoType(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
        if (!type) return setError("Use an MP4 or WebM video.");
        const result = await startHomeVideoUpload(type.ext);
        if (!result.uploadUrl || !result.url) return setError(result.error ?? "The upload failed. Please try again.");
        const res = await fetch(result.uploadUrl, { method: "PUT", headers: { "Content-Type": type.mime, "Cache-Control": "max-age=31536000" }, body: file });
        if (!res.ok) return setError("The upload failed. Please try again.");
        onChange(result.url);
      } catch {
        setError("The upload failed. Check your connection and try again.");
      }
    });
  };
  return (
    <div className="flex items-start gap-3">
      <div className="relative aspect-video w-44 shrink-0 overflow-hidden rounded-lg bg-mist ring-1 ring-line">
        {value ? (
          <video src={value} muted autoPlay loop playsInline preload="metadata" className="size-full object-cover" />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-center text-[0.6rem] text-muted">No video yet</span>
        )}
        {busy && (
          <span className="absolute inset-0 grid place-items-center bg-white/70">
            <Loader2 className="size-4 animate-spin" aria-hidden />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted">{label}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <label htmlFor={id} className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-plate px-3 text-xs font-medium hover:border-ink has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-indigo">
            <Video className="size-3.5" aria-hidden /> {value ? "Replace video" : "Upload video"}
            <input
              id={id}
              type="file"
              accept="video/mp4,video/webm"
              disabled={busy}
              className="sr-only"
              onChange={(e) => {
                upload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {value && (
            <button type="button" onClick={() => onChange("")} className="text-xs text-muted hover:text-danger">
              Remove
            </button>
          )}
        </div>
        <p className="mt-1 text-[0.7rem] text-muted">{busy ? "Uploading… keep this page open." : "MP4 or WebM, up to 50 MB. It plays by itself and loops."}</p>
        <label className="mt-2 flex items-center gap-1.5 text-xs">
          <input type="checkbox" checked={sound} onChange={(e) => onSound(e.target.checked)} className="accent-indigo" /> Play with sound
        </label>
        <p className="mt-1 text-[0.7rem] text-muted">{sound ? "Browsers allow sound only after a visitor clicks or taps the page. Until then it plays silently." : "Plays silently for everyone."}</p>
        {error && (
          <p role="alert" className="mt-1 text-xs text-danger">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
