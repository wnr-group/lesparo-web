import Image from "next/image";
import { ArrowRight, BadgePercent, Building2, CheckCircle2, FileText, Handshake, Headset, Mail, MapPin, Phone, ShieldCheck, Store, Truck } from "lucide-react";
import { LoopVideo } from "@/components/site/loop-video";
import { ButtonLink } from "@/components/ui/button";
import { BUSINESS } from "@/lib/business";

const BENEFITS = [
  { icon: BadgePercent, title: "Wholesale prices", text: "Request our B2B price list for retailers, showrooms and wholesalers." },
  { icon: FileText, title: "Quotations for your quantities", text: "Tell us what you need and receive a written quotation from our sales team." },
  { icon: Truck, title: "Direct from the maker", text: "Garments made in Erode." },
  { icon: Headset, title: "A team you can call", text: "Reach our sales team by phone or email and speak to people who know the range." },
  { icon: ShieldCheck, title: "Quality you can rely on", text: "Quality and replacement policies backed by Abija Exports." },
  { icon: Building2, title: "Supplying since 1979", text: "Showrooms across Tamil Nadu, Kerala and Karnataka buy from us." },
];

const PARTNERS = [
  { icon: MapPin, title: "Across a region", image: "/menu/men-movement.jpg", text: "If your supply network reaches many shops, our range can travel with it.", points: ["B2B price list", "Written quotation for your quantities", "Supplied direct from the maker in Erode"] },
  { icon: Handshake, title: "In your town", image: "/menu/men-tee.jpg", text: "Every town has its favourite names. LESPARO could be one of yours.", points: ["B2B price list", "Shorts, track pants, T-shirts and hoodies", "A sales team you can call"] },
  { icon: Store, title: "On your shelves", image: "/menu/men-casual.jpg", text: "Give your customers comfortable everyday wear they can come back for.", points: ["B2B price list", "Quality and replacement policy", "A sales team you can call"] },
];

const PARTNER_FACTS = [
  ["1979", "Making garments in Erode since"],
  ["3", "States buying from us today"],
  ["5", "Product types, from shorts to hoodies"],
];

const STEPS = [
  ["Tell us about your shop", "Enter your shop name and GST number to begin."],
  ["Add your requirement", "Contact details, the products you stock and rough quantities."],
  ["Request the B2B price list", "Send the form. You get a reference number straight away."],
  ["We get back to you", "Our sales team sends the price list and a quotation if you asked for one."],
];

/** The promotional top of /wholesale: hero (with the textile journey film), why buy from us, and how the request works. The form follows on the page. */
export function WholesaleLanding() {
  return (
    <>
      {/* Hero: the textile journey film as the background, copy on top. */}
      <section className="relative isolate overflow-hidden bg-indigo-deep text-white">
        {/* The film covers the whole hero. It plays only while on screen and has its own pause button. */}
        <div className="absolute inset-0">
          <LoopVideo src="/videos/textile-journey.mp4" label="LESPARO's textile journey: Erode, since 1979" className="size-full" />
        </div>
        {/* Keeps the text readable over any frame: strong on the left and on small screens, lighter on the right. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-indigo-deep/95 via-indigo-deep/75 to-indigo-deep/35 max-lg:from-indigo-deep/90 max-lg:to-indigo-deep/70" />
        <div className="pointer-events-none relative mx-auto flex min-h-[34rem] max-w-page items-center px-4 py-16 sm:px-6 lg:min-h-[40rem] lg:px-10 lg:py-24">
          <div className="pointer-events-auto max-w-2xl">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-sun ring-1 ring-white/20">
              <Building2 className="size-3.5" aria-hidden /> B2B sales
            </p>
            <h1 className="mt-6 font-display text-[clamp(2.1rem,1.4rem+3vw,3.6rem)] font-extrabold leading-[1.04] tracking-tight">
              Wholesale for <span className="text-sun">retailers and showrooms.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/80">
              Abija Exports has supplied showrooms, retailers and wholesalers across South India from Erode since 1979. Send your shop details and we will share our B2B price list.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href="#enquire" variant="accent" size="lg">
                <FileText className="size-4" aria-hidden /> Request B2B Price List
              </ButtonLink>
              <a href={BUSINESS.phone.href} className="inline-flex h-13 items-center gap-2 rounded-full border border-white/40 px-7 text-sm font-semibold text-white transition-colors hover:bg-white/10">
                <Phone className="size-4" aria-hidden /> {BUSINESS.phone.display}
              </a>
            </div>
            <p className="mt-4 text-sm text-white/60">Keep your GST number handy. Shopping as a customer is not affected.</p>
            <ul className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-sm text-white/85">
              {["Since 1979, Erode", "Quality and replacement policy", "Direct from the maker"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-sun" aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </div>

        </div>
      </section>

      {/* Open call for new partners. */}
      <section aria-labelledby="b2b-partners" className="mx-auto max-w-page px-4 pt-16 sm:px-6 lg:px-10 lg:pt-24">
        <div className="mx-auto max-w-3xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full bg-indigo-soft px-4 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-indigo">
            <Handshake className="size-3.5" aria-hidden /> Grow with LESPARO
          </p>
          <h2 id="b2b-partners" className="mt-6 text-balance font-display text-[clamp(2rem,1.2rem+3vw,3.6rem)] font-extrabold leading-[1.08] tracking-tight">
            Your market could be the next home <span className="text-indigo">for LESPARO.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-xl leading-relaxed text-ink-soft">
            Showrooms across Tamil Nadu, Kerala and Karnataka already stock our garments. Wherever you do business in India, there is room for us to grow together.
          </p>
        </div>

        <ul className="mt-12 grid gap-6 md:grid-cols-3 lg:mt-14">
          {PARTNERS.map(({ icon: Icon, title, text, points, image }, i) => (
            <li key={title} data-reveal="up" style={{ ["--delay" as string]: `${i * 90}ms` }} className="group flex flex-col rounded-[1.75rem] border border-line bg-white p-3 shadow-[0_18px_50px_-36px_rgb(18_22_76/0.45)] transition-[translate,box-shadow] duration-300 hover:-translate-y-1.5 hover:shadow-[0_34px_64px_-34px_rgb(18_22_76/0.5)]">
              <div className="relative aspect-[2/3] overflow-hidden rounded-[1.25rem] bg-linen">
                <Image src={image} alt="" fill sizes="(min-width: 768px) 30vw, 100vw" className="object-cover" />
              </div>
              <div className="relative flex flex-1 flex-col px-4 pb-4 pt-10">
                <span className="absolute -top-7 left-4 grid size-14 place-items-center rounded-2xl bg-indigo text-white ring-[6px] ring-white">
                  <Icon className="size-6" aria-hidden />
                </span>
                <h3 className="font-display text-2xl font-extrabold tracking-tight">{title}</h3>
                <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-soft md:min-h-[3.25rem]">{text}</p>
                <ul className="mt-5 flex-1 space-y-2.5 border-t border-line pt-5 text-sm">
                  {points.map((point) => (
                    <li key={point} className="flex items-start gap-3">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-indigo" aria-hidden /> {point}
                    </li>
                  ))}
                </ul>
                <a href="#enquire" aria-label={`Know more: ${title}`} className="mt-6 inline-flex h-12 items-center justify-center gap-2 rounded-full bg-indigo-soft text-sm font-semibold text-indigo transition-colors duration-300 group-hover:bg-indigo group-hover:text-white">
                  Know more <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
                </a>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-6 flex flex-col gap-8 rounded-[1.75rem] bg-indigo-soft p-7 lg:flex-row lg:items-center lg:justify-between lg:px-10 lg:py-8">
          <dl className="grid grid-cols-3 divide-x divide-indigo/15 lg:w-[34rem]">
            {PARTNER_FACTS.map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse px-4 first:pl-0 sm:px-6">
                <dt className="mt-1 text-xs leading-snug text-ink-soft">{label}</dt>
                <dd className="font-display text-3xl font-extrabold tracking-tight text-indigo">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap gap-3">
            <a href="#enquire" className="inline-flex h-13 items-center gap-2 rounded-full bg-indigo px-7 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5">
              <FileText className="size-4" aria-hidden /> Start a conversation
            </a>
            <a href={BUSINESS.phone.href} className="inline-flex h-13 items-center gap-2 rounded-full bg-white px-7 text-sm font-semibold text-indigo transition-transform hover:-translate-y-0.5">
              <Phone className="size-4" aria-hidden /> {BUSINESS.phone.display}
            </a>
          </div>
        </div>
      </section>

      {/* Why buy from us */}
      <section aria-labelledby="b2b-benefits" className="mx-auto max-w-page px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
        <div className="max-w-2xl">
          <p className="eyebrow">Why buy from us</p>
          <h2 id="b2b-benefits" className="mt-3 font-display text-[clamp(1.8rem,1.2rem+2.2vw,3rem)] font-extrabold leading-tight tracking-tight">
            What you get as a business buyer.
          </h2>
        </div>
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} data-reveal="up" style={{ ["--delay" as string]: `${i * 60}ms` }} className="rounded-2xl border border-line bg-plate p-6 transition-shadow hover:shadow-[0_20px_40px_-24px_rgb(18_22_76/0.35)]">
              <span className="grid size-12 place-items-center rounded-2xl bg-indigo-soft">
                <Icon className="size-5 text-indigo" aria-hidden />
              </span>
              <h3 className="mt-5 font-display text-xl font-bold tracking-tight">{title}</h3>
              <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-soft">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* How it works */}
      <section aria-labelledby="b2b-steps" className="bg-mist">
        <div className="mx-auto max-w-page px-4 py-16 sm:px-6 lg:px-10 lg:py-24">
          <div className="max-w-2xl">
            <p className="eyebrow">How it works</p>
            <h2 id="b2b-steps" className="mt-3 font-display text-[clamp(1.8rem,1.2rem+2.2vw,3rem)] font-extrabold leading-tight tracking-tight">
              Four steps to your price list.
            </h2>
          </div>
          <ol className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([title, text], i) => (
              <li key={title} data-reveal="up" style={{ ["--delay" as string]: `${i * 80}ms` }} className="relative rounded-2xl bg-white p-6 shadow-sm">
                <span className="grid size-10 place-items-center rounded-full bg-indigo font-display text-lg font-bold text-white">{i + 1}</span>
                <h3 className="mt-4 font-display text-lg font-bold tracking-tight">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}

/** Closing panel after the form: talk to the sales team. */
export function WholesaleContact() {
  return (
    <section aria-labelledby="b2b-cta" className="mx-auto max-w-page px-4 pb-16 sm:px-6 lg:px-10 lg:pb-24">
      <div className="relative overflow-hidden rounded-[2rem] bg-indigo-deep px-6 py-12 text-white sm:px-12 lg:px-16 lg:py-16">
        <div aria-hidden className="absolute -bottom-24 -left-16 size-80 rounded-full bg-sun/20 blur-3xl" />
        <div className="relative grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-center">
          <div>
            <h2 id="b2b-cta" className="font-display text-[clamp(1.8rem,1.2rem+2.2vw,3rem)] font-extrabold leading-tight tracking-tight">
              Prefer to talk it through?
            </h2>
            <p className="mt-4 max-w-xl text-white/75">Call or email our sales team. We can walk you through the range, minimum quantities and delivery.</p>
          </div>
          <div className="space-y-3 rounded-2xl bg-white/10 p-6 text-sm ring-1 ring-white/15">
            <p className="font-display text-lg font-bold">Talk to our sales team</p>
            <a href={BUSINESS.phone.href} className="flex items-center gap-3 text-white/85 hover:text-white">
              <Phone className="size-4 text-sun" aria-hidden /> {BUSINESS.phone.display}
            </a>
            <a href={BUSINESS.customerCare.href} className="flex items-center gap-3 text-white/85 hover:text-white">
              <Headset className="size-4 text-sun" aria-hidden /> {BUSINESS.customerCare.display} ({BUSINESS.customerCare.hours})
            </a>
            <a href={`mailto:${BUSINESS.email}`} className="flex items-center gap-3 text-white/85 hover:text-white">
              <Mail className="size-4 text-sun" aria-hidden /> {BUSINESS.email}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
