import { ArrowUpRight, Mail, MapPin, Phone } from "lucide-react";
import type { Metadata } from "next";
import { CollectionBanner } from "@/components/site/collection-banner";
import { SplitWords } from "@/components/site/split-words";
import { ButtonLink } from "@/components/ui/button";
import { getContactPage } from "@/lib/catalogue/queries";
import { telHref } from "@/lib/validation/pages";

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getContactPage();
  return { title: seo.title, description: seo.description, alternates: { canonical: "/contact" } };
}

const link = "hline font-semibold";

export default async function ContactPage() {
  const c = await getContactPage();
  const mapQuery = encodeURIComponent(`${c.visit.name}, ${c.visit.address.join(", ")}`);
  const mapHref = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;
  return (
    <>
      <CollectionBanner slug="contact">
        <p className="text-sm text-white/60">{c.banner.eyebrow}</p>
        <h1 className="mt-3 font-display text-[clamp(2rem,1.2rem+2.6vw,3.4rem)] font-extrabold uppercase leading-[0.98] tracking-tight">
          <SplitWords onLoad>{c.banner.heading}</SplitWords>
        </h1>
        <p className="mt-4 max-w-sm text-white/70">{c.banner.text}</p>
      </CollectionBanner>

      <section aria-label="Ways to reach LESPARO" className="mx-auto max-w-page px-4 py-14 sm:px-6 lg:px-10 lg:py-20">
        <div className="grid gap-10 md:grid-cols-3 md:gap-8">
          <div data-reveal="up" className="border-t-2 border-ink pt-5">
            <Phone aria-hidden className="size-5" />
            <h2 className="mt-3 font-display text-lg font-bold uppercase tracking-tight">{c.call.heading}</h2>
            <dl className="mt-3 space-y-4 text-[0.95rem]">
              {c.call.officePhone && (
                <div>
                  <dt className="text-muted">{c.call.officeLabel}</dt>
                  <dd>
                    <a href={telHref(c.call.officePhone)} className={`${link} text-xl`}>
                      {c.call.officePhone}
                    </a>
                  </dd>
                </div>
              )}
              {c.call.carePhone && (
                <div>
                  <dt className="text-muted">
                    {c.call.careLabel}
                    {c.call.careHours ? ` · ${c.call.careHours}` : ""}
                  </dt>
                  <dd>
                    <a href={telHref(c.call.carePhone)} className={`${link} text-xl`}>
                      {c.call.carePhone}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <div data-reveal="up" style={{ ["--delay" as string]: "80ms" }} className="border-t-2 border-ink pt-5">
            <Mail aria-hidden className="size-5" />
            <h2 className="mt-3 font-display text-lg font-bold uppercase tracking-tight">{c.write.heading}</h2>
            {c.write.email && (
              <p className="mt-3">
                <a href={`mailto:${c.write.email}`} className={`${link} break-all text-lg`}>
                  {c.write.email}
                </a>
              </p>
            )}
            {c.write.hours && (
              <p className="mt-1 text-[0.95rem] text-muted">
                {c.write.timingLabel}: {c.write.hours}
              </p>
            )}
            <ul className="mt-5 flex gap-5 text-sm font-semibold">
              {c.write.social.map((s) => (
                <li key={s.href}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="group inline-flex items-center gap-1">
                    <span className="hline">{s.label}</span>
                    <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:rotate-45" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div data-reveal="up" style={{ ["--delay" as string]: "160ms" }} className="border-t-2 border-ink pt-5">
            <MapPin aria-hidden className="size-5" />
            <h2 className="mt-3 font-display text-lg font-bold uppercase tracking-tight">{c.visit.heading}</h2>
            <address className="mt-3 text-[0.95rem] not-italic leading-relaxed text-ink-soft">
              <span className="font-semibold text-ink">{c.visit.name}</span>
              {c.visit.address.filter(Boolean).map((l) => (
                <span key={l} className="block">
                  {l}
                </span>
              ))}
            </address>
            {c.visit.adminAddress.some(Boolean) && (
              <address className="mt-4 text-[0.95rem] not-italic leading-relaxed text-ink-soft">
                <span className="font-semibold text-ink">{c.visit.adminLabel}</span>
                {c.visit.adminAddress.filter(Boolean).map((l) => (
                  <span key={l} className="block">
                    {l}
                  </span>
                ))}
              </address>
            )}
            <a href={mapHref} target="_blank" rel="noopener noreferrer" className="group mt-4 inline-flex items-center gap-1 text-sm font-semibold">
              <span className="hline">{c.visit.mapLabel}</span>
              <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:rotate-45" aria-hidden />
            </a>
          </div>
        </div>

        <div data-reveal="up" className="mt-14 flex flex-col items-start justify-between gap-5 bg-mist p-6 sm:flex-row sm:items-center sm:p-8">
          <p className="max-w-xl text-ink-soft">{c.bulk.text}</p>
          <ButtonLink href={c.bulk.buttonLink}>{c.bulk.buttonLabel}</ButtonLink>
        </div>
      </section>
    </>
  );
}
