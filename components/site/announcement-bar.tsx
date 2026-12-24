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
  /** The phone wording below the sm breakpoint, where one has been given. */
  const fit = (full: string, short?: string) =>
    short ? (
      <>
        <span className="sm:hidden">{short}</span>
        <span className="max-sm:hidden">{full}</span>
      </>
    ) : (
      full
    );
  // The link never shrinks: if space runs out, the message before it is what gets cut.
  const body = (m: (typeof messages)[number]) => (
    <>
      {m.text && <span className="truncate">{fit(m.text, m.phoneText)}</span>}
      {m.linkLabel && !m.href && <span className="shrink-0 font-semibold text-sun">{fit(m.linkLabel, m.phoneLinkLabel)}</span>}
      {m.linkLabel && m.href &&
        (m.href.startsWith("/") ? (
          <Link href={m.href} className={`inline-flex shrink-0 items-center gap-1 ${linkClass}`}>
            {fit(m.linkLabel, m.phoneLinkLabel)} <ArrowRight className="size-3" aria-hidden />
          </Link>
        ) : (
          <a href={m.href} className={`shrink-0 ${linkClass}`}>
            {fit(m.linkLabel, m.phoneLinkLabel)}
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
            <li key={i} aria-hidden={rolling && i === messages.length ? true : undefined} inert={rolling && i === messages.length ? true : undefined} className="flex items-center justify-center gap-1 whitespace-nowrap leading-6">
              {body(m)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
