import Image from "next/image";
import Link from "next/link";
import { BUSINESS, formattedAddress } from "@/lib/business";
import { getCategoryTree } from "@/lib/catalogue/queries";

export async function Footer() {
  const tree = await getCategoryTree();
  // Fabric Unstitched (and its sub-categories) is not listed in the footer.
  const hidden = ["fabric-unstitched"];
  const collections = tree.flatMap((t) => (hidden.includes(t.slug) ? [] : [t, ...t.children.filter((c) => !hidden.includes(c.slug))]));

  return (
    <footer className="mt-auto">
      {/* Call-to-action band: one last route to buy before the page ends. */}
      <div className="bg-mist">
        <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-5 px-4 py-10 sm:px-6 lg:px-10">
          <p className="font-display text-[clamp(1.6rem,1rem+2vw,2.6rem)] font-extrabold uppercase leading-tight tracking-tight text-ink">Stocking a showroom? Get a quote.</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/wholesale#enquire" className="inline-flex h-12 items-center rounded-full bg-ink px-7 text-sm font-bold text-white transition-colors hover:bg-indigo-deep">
              Request a quote
            </Link>
            <a href={BUSINESS.phone.href} className="inline-flex h-12 items-center rounded-full bg-white px-7 text-sm font-bold text-ink shadow-sm hover:bg-ink hover:text-white">
              Call {BUSINESS.phone.display}
            </a>
          </div>
        </div>
      </div>
      <div className="overflow-hidden bg-footer text-ink">
      <div className="mx-auto grid max-w-page gap-12 px-4 py-16 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-10">
        <div>
          <div className="inline-flex rounded-2xl bg-white p-4">
            <Image src="/lesparo-logo-v3.png" alt="LESPARO" width={875} height={460} className="aspect-[875/460] h-24 w-auto" />
          </div>
          <p className="mt-6 max-w-xs font-display text-3xl font-bold tracking-tight text-ink">{BUSINESS.tagline}</p>
          <address className="mt-6 text-sm not-italic leading-relaxed">
            {BUSINESS.displayName}
            {formattedAddress().map((l) => (
              <span key={l} className="block">
                {l}
              </span>
            ))}
          </address>
        </div>

        <div>
          <h2 className="text-sm font-extrabold uppercase tracking-[0.12em] text-ink">Collections</h2>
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
          <h2 className="text-sm font-extrabold uppercase tracking-[0.12em] text-ink">Company</h2>
          <ul className="mt-5 space-y-2.5 text-sm">
            {[
              ["About LESPARO", "/about"],
              ["Wholesale enquiries", "/wholesale"],
              ["Contact", "/contact"],
              ["Quality policy", "/policies/quality"],
              ["Terms of use", "/policies/terms"],
              ["Privacy", "/policies/privacy"],
              ["Shipping & returns", "/policies/shipping-returns"],
            ].map(([label, href]) => (
              <li key={href}>
                <Link href={href} className="link-draw hover:text-ink">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-extrabold uppercase tracking-[0.12em] text-ink">Talk to us</h2>
          <ul className="mt-5 space-y-3 text-sm">
            <li>
              <span className="block text-ink">Office</span>
              <a href={BUSINESS.phone.href} className="link-draw font-semibold text-ink">
                {BUSINESS.phone.display}
              </a>
            </li>
            <li>
              <span className="block text-ink">Customer care · {BUSINESS.customerCare.hours}</span>
              <a href={BUSINESS.customerCare.href} className="link-draw font-semibold text-ink">
                {BUSINESS.customerCare.display}
              </a>
            </li>
            <li>
              <span className="block text-ink">Email</span>
              <a href={`mailto:${BUSINESS.email}`} className="link-draw break-all font-semibold text-ink">
                {BUSINESS.email}
              </a>
            </li>
          </ul>
          <ul className="mt-6 flex gap-5 text-sm">
            {BUSINESS.social.map((s) => (
              <li key={s.href}>
                <a href={s.href} target="_blank" rel="noopener noreferrer" className="link-draw font-semibold text-ink">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-ink/20">
        <p className="mx-auto max-w-page px-4 py-6 text-xs text-ink sm:px-6 lg:px-10">LESPARO is a device trademark of Y. Sathish, trading as Abija Exports (Application 3620885, Class 25).</p>
      </div>
      </div>
    </footer>
  );
}
