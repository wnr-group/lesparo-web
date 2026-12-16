import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { getHomePage } from "@/lib/catalogue/queries";

/**
 * A slim strip above the header that rolls through its messages one at a time (the .ticker styles in globals.css).
 * The messages are edited in the admin under Homepage, Announcement bar. The first message is repeated at the end so the loop is seamless.
 */
export async function AnnouncementBar() {
  const { show, messages: all } = (await getHomePage()).announcement;
  const messages = all.filter((m) => m.text || m.linkLabel);
  if (!show || messages.length === 0) return null;
  const linkClass = "underline decoration-sun underline-offset-4 hover:text-sun";
  const body = (m: (typeof messages)[number]) => (
    <>
      {m.text}
      {m.text && m.linkLabel ? " " : ""}
      {m.linkLabel && !m.href && <span className="font-semibold text-sun">{m.linkLabel}</span>}
      {m.linkLabel && m.href &&
        (m.href.startsWith("/") ? (
          <Link href={m.href} className={`inline-flex items-center gap-1 ${linkClass}`}>
            {m.linkLabel} <ArrowRight className="size-3" aria-hidden />
          </Link>
        ) : (
          <a href={m.href} className={linkClass}>
            {m.linkLabel}
          </a>
        ))}
    </>
  );
  const rolling = messages.length > 1;
  const list = rolling ? [...messages, messages[0]] : messages;
  return (
    <div className="bg-indigo-deep text-white">
      <div className="ticker mx-auto max-w-page px-4 text-center text-[0.74rem] font-semibold tracking-wide sm:text-[0.8rem]" style={{ marginBlock: "0.4rem" }}>
        <ul data-count={rolling ? messages.length : undefined}>
          {list.map((m, i) => (
            // The repeated first message is only there for the loop: hidden from assistive tech and the tab order.
            <li key={i} aria-hidden={rolling && i === messages.length ? true : undefined} inert={rolling && i === messages.length ? true : undefined} className="flex items-center justify-center truncate leading-6">
              <span className="truncate">{body(m)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
