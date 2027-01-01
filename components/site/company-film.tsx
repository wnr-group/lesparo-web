import { Play } from "lucide-react";
import Image from "next/image";
import { AutoVideo } from "@/components/site/auto-video";
import type { HomeContent } from "@/lib/validation/home-page";

/** The company film with a few words beside it. With no video set in the admin, a placeholder stands in for it. */
export function CompanyFilm({ data }: { data: HomeContent["companyFilm"] }) {
  return (
    <section aria-labelledby="film-heading" className="bg-white py-16 lg:py-24">
      <div className="mx-auto w-full max-w-[84rem] px-4 sm:px-6 lg:px-10">
        <div className="grid items-center gap-10 lg:grid-cols-[1.5fr_1fr] lg:gap-12">
          <div data-reveal="clip" className="relative aspect-[16/10] overflow-hidden rounded-[2rem] bg-[#2b1d16] shadow-[0_40px_80px_-40px_rgba(60,30,15,0.6)]">
            {data.video ? (
              <AutoVideo src={data.video} poster={data.image} label={data.heading} sound={data.sound !== false} soundButton className="size-full object-cover" />
            ) : (
              <>
                <Image src={data.image} alt="" fill sizes="(min-width:1024px) 55vw, 100vw" className="object-cover" style={{ objectPosition: data.focus }} />
                <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
                <div className="absolute inset-0 grid place-items-center">
                  <span aria-hidden className="grid size-[5.5rem] place-items-center rounded-full bg-[#fff1e0]/95 text-[#b4532a] shadow-xl ring-8 ring-white/25">
                    <Play className="ml-1 size-9 fill-current" />
                  </span>
                </div>
                <p className="absolute inset-x-0 bottom-6 text-center text-sm font-semibold uppercase tracking-[0.22em] text-white">Company film coming soon</p>
              </>
            )}
          </div>
          <div>
            {data.label && <p data-reveal="up" className="text-[0.8rem] font-semibold uppercase tracking-[0.26em] text-[#b4532a]">{data.label}</p>}
            <h2 id="film-heading" data-reveal="up" className="mt-4 font-display text-[clamp(2rem,1.3rem+2.6vw,3.4rem)] font-extrabold leading-[1.02] tracking-[-0.03em] text-[#2a1710]">{data.heading}</h2>
            {data.text && <p data-reveal="up" className="mt-5 text-[clamp(1.05rem,1rem+0.25vw,1.2rem)] leading-relaxed text-[#2a1710]/80">{data.text}</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
