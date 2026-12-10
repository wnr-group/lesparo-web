import Image from "next/image";
import Link from "next/link";
import type { HomeContent } from "@/lib/validation/home-page";

export type FooterCollection = { id: string; name: string; slug: string };

/** A dialling link from a number as written: Indian numbers get +91 in place of the leading 0. */
export function telHref(display: string) {
  const digits = display.replace(/\D/g, "");
  if (display.trim().startsWith("+")) return `tel:+${digits}`;
  const local = digits.length === 11 && digits.startsWith("0") ? digits.slice(1) : digits;
  return local.length === 10 ? `tel:+91${local}` : `tel:${digits}`;
}

const HEADING = "text-sm font-extrabold uppercase tracking-[0.12em] text-ink";
const STRONG = "link-draw font-semibold text-ink";

/** A site page opens in place; a full https address opens in a new tab. */
function FooterLink({ href, className, children }: { href: string; className: string; children: React.ReactNode }) {
  return href.startsWith("/") ? (
    <Link href={href} className={className}>
      {children}
    </Link>
  ) : (
    <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

/** QR pictures only open these accounts, so one goes away if its saved address changes. */
const SOCIAL_QR = [
  { account: "instagram.com/lesparofashions", src: "/images/instagram-qr.png" },
  { account: "facebook.com/lesparofashions", src: "/images/facebook-qr.png" },
];

/** The brand mark beside a social link, picked from its address. Other addresses show words only. */
function SocialIcon({ link }: { link: string }) {
  const svg = { viewBox: "0 0 24 24", className: "size-5 shrink-0", "aria-hidden": true } as const;
  if (link.includes("instagram.com"))
    return (
      <svg {...svg} fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.2" cy="6.8" r="1.2" fill="currentColor" stroke="none" />
      </svg>
    );
  if (link.includes("facebook.com"))
    return (
      <svg {...svg} fill="currentColor">
        <path d="M24 12a12 12 0 1 0-13.9 11.85v-8.38H7.05V12h3.05V9.36c0-3.01 1.79-4.67 4.53-4.67 1.31 0 2.69.23 2.69.23v2.95h-1.52c-1.49 0-1.95.93-1.95 1.87V12h3.32l-.53 3.47h-2.79v8.38A12 12 0 0 0 24 12Z" />
      </svg>
    );
  return null;
}

/**
 * The bottom of every page, drawn from the content saved in the admin (Homepage). Also used by the admin's live preview, so it
 * must stay free of server-only code. Anything left empty is not shown.
 */
export function FooterView({ quote, footer, collections, preview = false }: { quote: HomeContent["quote"]; footer: HomeContent["footer"]; collections: FooterCollection[]; preview?: boolean }) {
  const address = footer.address.filter((line) => line.trim());
  const contacts = footer.officePhone || footer.carePhone || footer.email;
  return (
    <footer className="mt-auto" data-site-footer={preview ? "preview" : "live"}>
      {/* Call-to-action band: one last route to buy before the page ends. */}
      {quote.show && (
        <div data-home="quote" className="bg-mist">
          <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-5 px-4 py-10 sm:px-6 lg:px-10">
            <p className="font-display text-[clamp(1.6rem,1rem+2vw,2.6rem)] font-extrabold uppercase leading-tight tracking-tight text-ink">{quote.heading}</p>
            <div className="flex flex-wrap gap-3">
              {quote.buttonLabel && (
                <FooterLink href={quote.buttonLink} className="inline-flex h-12 items-center rounded-full bg-ink px-7 text-sm font-bold text-white transition-colors hover:bg-indigo-deep">
                  {quote.buttonLabel}
                </FooterLink>
              )}
              {quote.callLabel && footer.officePhone && (
                <a href={telHref(footer.officePhone)} className="inline-flex h-12 items-center rounded-full bg-white px-7 text-sm font-bold text-ink shadow-sm hover:bg-ink hover:text-white">
                  {quote.callLabel} {footer.officePhone}
                </a>
              )}
            </div>
          </div>
        </div>
      )}
      <div data-home="footer" className="overflow-hidden bg-footer text-ink">
        <div className="mx-auto grid max-w-page gap-12 px-4 py-16 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.25fr] lg:px-10">
          <div>
            <Image src="/lesparo-logo-v3.png" alt="LESPARO" width={875} height={460} className="aspect-[875/460] h-24 w-auto" />
            {footer.tagline && <p className="mt-6 max-w-xs font-display text-3xl font-bold tracking-tight text-ink">{footer.tagline}</p>}
            <address className="mt-6 text-sm not-italic leading-relaxed">
              {address.map((line, i) => (
                <span key={i} className="block">
                  {line}
                </span>
              ))}
            </address>
          </div>

          <div>
            <h2 className={HEADING}>{footer.collectionsHeading}</h2>
            <ul className="mt-5 space-y-2.5 text-sm">
              {collections.map((c) => (
                <li key={c.id}>
                  <Link href={`/collections/${c.slug}`} className="link-draw hover:text-ink">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className={HEADING}>{footer.companyHeading}</h2>
            <ul className="mt-5 space-y-2.5 text-sm">
              {footer.links.map((l, i) => (
                <li key={i}>
                  <FooterLink href={l.link} className="link-draw hover:text-ink">
                    {l.label}
                  </FooterLink>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className={HEADING}>{footer.contactHeading}</h2>
            {contacts && (
              <ul className="mt-5 space-y-3 text-sm">
                {footer.officePhone && (
                  <li>
                    <span className="block text-ink">Office</span>
                    <a href={telHref(footer.officePhone)} className={STRONG}>
                      {footer.officePhone}
                    </a>
                  </li>
                )}
                {footer.carePhone && (
                  <li>
                    <span className="block text-ink">{[footer.careLabel, footer.careHours].filter(Boolean).join(" · ")}</span>
                    <a href={telHref(footer.carePhone)} className={STRONG}>
                      {footer.carePhone}
                    </a>
                  </li>
                )}
                {footer.email && (
                  <li>
                    <span className="block text-ink">Email</span>
                    <a href={`mailto:${footer.email}`} className={`${STRONG} break-all`}>
                      {footer.email}
                    </a>
                  </li>
                )}
              </ul>
            )}
            <ul className="mt-6 grid max-w-64 grid-cols-2 items-end gap-4 text-sm">
              {footer.social.map((s, i) => {
                const qr = SOCIAL_QR.find((q) => s.link.includes(q.account));
                return (
                  <li key={i}>
                    <FooterLink href={s.link} className="flex flex-col items-center gap-2.5">
                      {qr && <Image src={qr.src} alt={`QR code for LESPARO on ${s.label}`} width={900} height={900} className="aspect-square w-full rounded-lg" />}
                      <span className={`${STRONG} inline-flex items-center gap-2`}>
                        <SocialIcon link={s.link} />
                        {s.label}
                      </span>
                    </FooterLink>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
        {footer.trademark && (
          <div className="border-t border-ink/20">
            <p className="mx-auto max-w-page px-4 py-6 text-xs text-ink sm:px-6 lg:px-10">{footer.trademark}</p>
          </div>
        )}
      </div>
    </footer>
  );
}
