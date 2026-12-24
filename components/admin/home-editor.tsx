"use client";

import { Eye, Monitor, Smartphone, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { saveHomePage } from "@/app/admin/(panel)/content/actions";
import { buttonClass } from "@/components/ui/button";
import { LAUNCH_CARDS, pickLaunches } from "@/lib/catalogue/launches";
import type { HomeContent } from "@/lib/validation/home-page";
import { ActionForm } from "./forms";
import { Items, LinkField, Picture, Section, Text, VideoUpload } from "./home-editor-fields";
import { HomePreviewFrame } from "./home-preview-frame";

type Key = keyof HomeContent;
/** Sections with a Show box. The footer has none: it is always there. */
type Switchable = Exclude<Key, "footer">;

/** The home page, section by section in the order customers meet them, with the page itself previewed alongside. */
export function HomeEditor({ initial, categories, products }: { initial: HomeContent; categories: { slug: string; label: string }[]; /** Products that can appear under New launches, newest first. */ products: { slug: string; name: string; category: string; image: string }[] }) {
  const [content, setContent] = useState(initial);
  const [open, setOpen] = useState<Key | "">("banner");
  const [slide, setSlide] = useState(0);
  const [device, setDevice] = useState<"computer" | "phone">("computer");
  const [large, setLarge] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);

  // React empties a form after its action runs, which would un-tick boxes and reset pickers on screen. Keep them as chosen.
  useEffect(() => {
    const form = list.current?.closest("form");
    const keep = (e: Event) => e.preventDefault();
    form?.addEventListener("reset", keep);
    return () => form?.removeEventListener("reset", keep);
  }, []);

  const set = <K extends Key>(key: K, change: Partial<HomeContent[K]>) => setContent((c) => ({ ...c, [key]: { ...c[key], ...change } }));
  const preview = useMemo(() => ({ content, section: open, slide }), [content, open, slide]);
  const section = (key: Switchable, title: string, help: string) => ({
    title,
    help,
    show: content[key].show,
    onShow: (show: boolean) => set(key, { show } as Partial<HomeContent[Switchable]>),
    open: open === key,
    onOpen: () => setOpen((o) => (o === key ? "" : key)),
  });
  const { announcement, banner, launches, statement, story, innovations, companyFilm, details, quality, looks, faq, wholesale, quote, footer } = content;

  // What each New launches card shows right now, whether picked or automatic.
  const cards = pickLaunches(products, launches.products);
  const picked = Array.from({ length: LAUNCH_CARDS }, (_, i) => (products.some((p) => p.slug === launches.products[i]) ? launches.products[i] : ""));
  const groups = [...new Set(products.map((p) => p.category))].sort();

  /** "Explore the range" and "Shop by category" are both rows of named picture cards. */
  const tiles = (key: "explore" | "shopBy", max: number) => (
    <>
      <Text label="Section heading" value={content[key].heading} max={60} onChange={(heading) => set(key, { heading })} />
      <Items name="Card" max={max} items={content[key].tiles} onChange={(next) => set(key, { tiles: next })} blank={() => ({ name: "", link: "/shop", image: "", focus: "50% 50%" })}>
        {(t, change) => (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Text label="Name" value={t.name} max={40} onChange={(name) => change({ name })} />
              <LinkField value={t.link} onChange={(link) => change({ link })} />
            </div>
            <Picture label="Picture" value={t.image} focus={t.focus} onChange={(image) => change({ image })} onFocus={(focus) => change({ focus })} />
          </>
        )}
      </Items>
    </>
  );

  const button = (key: "statement" | "story" | "quality" | "looks" | "faq" | "wholesale" | "quote") => (
    <div className="grid gap-3 sm:grid-cols-2">
      <Text label="Button text (empty hides it)" value={content[key].buttonLabel} max={40} onChange={(buttonLabel) => set(key, { buttonLabel })} />
      <LinkField label="Button link" value={content[key].buttonLink} onChange={(buttonLink) => set(key, { buttonLink })} />
    </div>
  );

  /** The footer's company links and social links are both short lists of words with an address. */
  const links = (key: "links" | "social", name: string, max: number, placeholder: string) => (
    <Items name={name} max={max} items={footer[key]} onChange={(next) => set("footer", { [key]: next })} blank={() => ({ label: "", link: placeholder })}>
      {(l, change) => (
        <div className="grid gap-3 sm:grid-cols-2">
          <Text label="Words shown" value={l.label} max={40} onChange={(label) => change({ label })} />
          <LinkField value={l.link} onChange={(link) => change({ link })} />
        </div>
      )}
    </Items>
  );

  const devices = (
    <div className="flex gap-1 rounded-full bg-linen p-1 text-xs font-semibold">
      {(["computer", "phone"] as const).map((d) => (
        <button key={d} type="button" onClick={() => setDevice(d)} aria-pressed={device === d} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 capitalize ${device === d ? "bg-ink text-white" : "text-ink-soft"}`}>
          {d === "computer" ? <Monitor className="size-3.5" aria-hidden /> : <Smartphone className="size-3.5" aria-hidden />}
          {d}
        </button>
      ))}
    </div>
  );
  const showLarge = () => {
    setLarge(true);
    dialog.current?.showModal();
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
      <ActionForm action={saveHomePage} submitLabel="Save home page" successMessage="Saved. The website now shows this." className="min-w-0">
        <input type="hidden" name="content" value={JSON.stringify(content)} />
        <datalist id="home-links">
          <option value="/shop">All products</option>
          <option value="/collections">All collections</option>
          <option value="/about">About</option>
          <option value="/contact">Contact</option>
          <option value="/wholesale#enquire">Wholesale enquiry</option>
          {categories.map((c) => (
            <option key={c.slug} value={`/collections/${c.slug}`}>
              {c.label}
            </option>
          ))}
        </datalist>
        <button type="button" onClick={showLarge} className={`${buttonClass("secondary", "sm")} mb-3 xl:hidden`}>
          <Eye className="size-4" aria-hidden /> Preview home page
        </button>

        <div ref={list} className="space-y-3">
          <Section {...section("announcement", "Announcement bar", "The slim strip above the menu, on every page")}>
            <p className="rounded-lg bg-linen px-3 py-2 text-xs leading-relaxed text-ink-soft">Up to 5 messages. With more than one, they roll one at a time. The link is optional and follows the message. Phones have little room, so give long messages a shorter phone version. A link address can be a page like /shop, an https:// address or mailto:name@example.com.</p>
            <Items name="Message" max={5} items={announcement.messages} onChange={(messages) => set("announcement", { messages })} blank={(): (typeof announcement.messages)[number] => ({ text: "", linkLabel: "", href: "" })}>
              {(m, change) => (
                <>
                  <Text label="Message" value={m.text} max={120} onChange={(text) => change({ text })} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Text label="Link text (optional)" value={m.linkLabel} max={40} onChange={(linkLabel) => change({ linkLabel })} />
                    <Text label="Link address" value={m.href} max={300} placeholder="/shop" onChange={(href) => change({ href })} />
                    <Text label="Message on phones (optional)" value={m.phoneText ?? ""} max={30} placeholder="Shorter wording" onChange={(phoneText) => change({ phoneText })} />
                    <Text label="Link text on phones (optional)" value={m.phoneLinkLabel ?? ""} max={24} onChange={(phoneLinkLabel) => change({ phoneLinkLabel })} />
                  </div>
                </>
              )}
            </Items>
          </Section>

          <Section {...section("banner", "1. Banner", "The large sliding pictures at the top")}>
            <p className="text-xs text-muted">Wide pictures work best (about 2200 × 1228). The phone picture is tall (9:16).</p>
            <Items name="Banner" max={10} items={banner.slides} onChange={(slides) => set("banner", { slides })} onPick={setSlide} blank={() => ({ label: "", title: "", highlight: "", text: "", buttonLabel: "Shop now", buttonLink: "/shop", image: "", imagePhone: "", focus: "50% 50%", alt: "" })}>
              {(s, change) => (
                <>
                  <Picture label="Wide picture" value={s.image} focus={s.focus} onChange={(image) => change({ image })} onFocus={(focus) => change({ focus })} />
                  <Picture label="Phone picture (optional)" value={s.imagePhone} optional onChange={(imagePhone) => change({ imagePhone })} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Text label="Heading, white line" value={s.title} max={40} onChange={(title) => change({ title })} />
                    <Text label="Heading, yellow line" value={s.highlight} max={40} onChange={(highlight) => change({ highlight })} />
                  </div>
                  <Text label="Small text" value={s.text} max={160} onChange={(text) => change({ text })} />
                  <Text label="Label above the heading" value={s.label} max={60} placeholder="Abija Exports · Erode, Tamil Nadu" onChange={(label) => change({ label })} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Text label="Button text" value={s.buttonLabel} max={40} onChange={(buttonLabel) => change({ buttonLabel })} />
                    <LinkField label="Button link" value={s.buttonLink} onChange={(buttonLink) => change({ buttonLink })} />
                  </div>
                  <Text label="Picture description (for screen readers)" value={s.alt} max={200} onChange={(alt) => change({ alt })} />
                </>
              )}
            </Items>
          </Section>

          <Section {...section("explore", "2. Explore the range", "Small cards, one for each category")}>{tiles("explore", 12)}</Section>
          <Section {...section("shopBy", "3. Shop by category", "4 large picture cards")}>
            <p className="text-xs text-muted">Up to four large cards. They also show on the All collections page.</p>
            {tiles("shopBy", 4)}
          </Section>

          <Section {...section("launches", "4. New launches", "A row of 4 products")}>
            <Text label="Title shown above the products" value={launches.heading} max={60} onChange={(heading) => set("launches", { heading })} />
            <p className="rounded-lg bg-linen px-3 py-2 text-xs leading-relaxed text-ink-soft">
              The home page shows <strong>4 products</strong> here. For each card, choose a product, or leave it on <strong>Newest product</strong> and the website fills it in. Only products with a photo are listed.
            </p>
            {picked.map((slug, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className="relative aspect-[3/4] w-12 shrink-0 overflow-hidden rounded-lg bg-mist ring-1 ring-line">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a small admin thumbnail */}
                  {cards[i] && <img src={cards[i].image} alt="" className="size-full object-cover" />}
                </div>
                <label className="min-w-0 flex-1 text-xs text-muted">
                  Card {i + 1}
                  {!slug && cards[i] && <span> · now showing {cards[i].name}</span>}
                  <select value={slug} onChange={(e) => set("launches", { products: picked.map((s, j) => (j === i ? e.target.value : s)) })} className="field mt-1 h-9 w-full py-0 text-sm text-ink">
                    <option value="">Newest product (automatic)</option>
                    {groups.map((group) => (
                      <optgroup key={group} label={group}>
                        {products
                          .filter((p) => p.category === group)
                          .sort((a, b) => a.name.localeCompare(b.name))
                          .map((p) => (
                            // The same product cannot fill two cards.
                            <option key={p.slug} value={p.slug} disabled={p.slug !== slug && picked.includes(p.slug)}>
                              {p.name}
                            </option>
                          ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
              </div>
            ))}
          </Section>

          <Section {...section("film1", "5. Film: Move freely", "A video")}>
            <p className="text-xs text-muted">Use the Show box to show or hide this video.</p>
          </Section>

          <Section {...section("statement", "6. Our promise", "Big heading and points beside a picture")}>
            <Picture label="Picture" value={statement.image} focus={statement.focus} onChange={(image) => set("statement", { image })} onFocus={(focus) => set("statement", { focus })} />
            <Text label="Label" value={statement.label} max={60} onChange={(label) => set("statement", { label })} />
            <Text label="Heading" value={statement.heading} max={80} onChange={(heading) => set("statement", { heading })} />
            <Text label="Points, one per line (up to 5)" rows={4} value={statement.points.join("\n")} max={500} onChange={(v) => set("statement", { points: v.split("\n").slice(0, 5) })} />
            {button("statement")}
          </Section>

          <Section {...section("story", "7. Our story", "Picture, short story and key dates")}>
            <Picture label="Picture" value={story.image} focus={story.focus} onChange={(image) => set("story", { image })} onFocus={(focus) => set("story", { focus })} />
            <Text label="Label" value={story.label} max={60} onChange={(label) => set("story", { label })} />
            <Text label="Heading" value={story.heading} max={100} onChange={(heading) => set("story", { heading })} />
            <Text label="Text" rows={3} value={story.text} max={500} onChange={(text) => set("story", { text })} />
            <Items name="Fact" max={4} items={story.facts} onChange={(facts) => set("story", { facts })} blank={() => ({ value: "", text: "" })}>
              {(f, change) => (
                <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3">
                  <Text label="Figure" value={f.value} max={20} onChange={(value) => change({ value })} />
                  <Text label="Text" value={f.text} max={100} onChange={(text) => change({ text })} />
                </div>
              )}
            </Items>
            {button("story")}
          </Section>

          <Section {...section("innovations", "8. Fabric innovations", "A carousel of fabric videos")}>
            <p className="text-xs text-muted">Each card is a video. Until a video is uploaded, the picture shows with a &ldquo;video coming soon&rdquo; mark.</p>
            <Text label="Label" value={innovations.label} max={60} onChange={(label) => set("innovations", { label })} />
            <Text label="Heading" value={innovations.heading} max={60} onChange={(heading) => set("innovations", { heading })} />
            <Items name="Fabric" max={8} items={innovations.items} onChange={(items) => set("innovations", { items })} blank={() => ({ name: "", tag: "", line: "", link: "/shop", image: "", focus: "50% 50%", video: "" })}>
              {(f, change) => (
                <>
                  <Picture label="Picture (shown until the video loads)" value={f.image} focus={f.focus} onChange={(image) => change({ image })} onFocus={(focus) => change({ focus })} />
                  <VideoUpload label="Video" value={f.video} onChange={(video) => change({ video })} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Text label="Fabric name" value={f.name} max={40} onChange={(name) => change({ name })} />
                    <Text label="Used for (small text above the name)" value={f.tag} max={40} onChange={(tag) => change({ tag })} />
                  </div>
                  <Text label="One line about it" rows={2} value={f.line} max={200} onChange={(line) => change({ line })} />
                  <LinkField label="Shop button link" value={f.link} onChange={(link) => change({ link })} />
                </>
              )}
            </Items>
          </Section>

          <Section {...section("companyFilm", "9. Company film", "A video with a few words beside it")}>
            <p className="text-xs text-muted">With no video, a placeholder shows until one is uploaded.</p>
            <Picture label="Picture (shown until the video loads)" value={companyFilm.image} focus={companyFilm.focus} onChange={(image) => set("companyFilm", { image })} onFocus={(focus) => set("companyFilm", { focus })} />
            <VideoUpload label="Video" value={companyFilm.video} onChange={(video) => set("companyFilm", { video })} />
            <Text label="Label" value={companyFilm.label} max={60} onChange={(label) => set("companyFilm", { label })} />
            <Text label="Heading" value={companyFilm.heading} max={60} onChange={(heading) => set("companyFilm", { heading })} />
            <Text label="Text" rows={3} value={companyFilm.text} max={400} onChange={(text) => set("companyFilm", { text })} />
          </Section>

          <Section {...section("film2", "10. Film: Lookbook", "A video")}>
            <p className="text-xs text-muted">Use the Show box to show or hide this video.</p>
          </Section>

          <Section {...section("details", "11. In the detail", "3 close-up pictures of the cloth")}>
            <Text label="Label" value={details.label} max={60} onChange={(label) => set("details", { label })} />
            <Text label="Heading" value={details.heading} max={100} onChange={(heading) => set("details", { heading })} />
            <Items name="Close-up" max={3} items={details.panels} onChange={(panels) => set("details", { panels })} blank={() => ({ title: "", text: "", image: "", focus: "50% 50%" })}>
              {(p, change) => (
                <>
                  <Picture label="Picture" value={p.image} focus={p.focus} onChange={(image) => change({ image })} onFocus={(focus) => change({ focus })} />
                  <Text label="Title" value={p.title} max={60} onChange={(title) => change({ title })} />
                  <Text label="Text" rows={2} value={p.text} max={240} onChange={(text) => change({ text })} />
                </>
              )}
            </Items>
          </Section>

          <Section {...section("quality", "12. Quality promise", "Quality points beside a picture")}>
            <Picture label="Picture" value={quality.image} focus={quality.focus} onChange={(image) => set("quality", { image })} onFocus={(focus) => set("quality", { focus })} />
            <Text label="Badge on the picture" value={quality.badge} max={60} onChange={(badge) => set("quality", { badge })} />
            <Text label="Label" value={quality.label} max={60} onChange={(label) => set("quality", { label })} />
            <Text label="Heading" value={quality.heading} max={100} onChange={(heading) => set("quality", { heading })} />
            <Text label="Heading, coloured part" value={quality.highlight} max={100} onChange={(highlight) => set("quality", { highlight })} />
            <Items name="Point" max={3} items={quality.points} onChange={(points) => set("quality", { points })} blank={() => ({ title: "", text: "" })}>
              {(p, change) => (
                <>
                  <Text label="Title" value={p.title} max={60} onChange={(title) => change({ title })} />
                  <Text label="Text" rows={2} value={p.text} max={300} onChange={(text) => change({ text })} />
                </>
              )}
            </Items>
            {button("quality")}
          </Section>

          <Section {...section("looks", "13. Studio edit", "A row of model pictures")}>
            <Text label="Heading" value={looks.heading} max={60} onChange={(heading) => set("looks", { heading })} />
            {button("looks")}
            <Items name="Look" max={8} items={looks.items} onChange={(items) => set("looks", { items })} blank={() => ({ title: "", link: "/shop", image: "", focus: "50% 50%" })}>
              {(l, change) => (
                <>
                  <Picture label="Picture" value={l.image} focus={l.focus} onChange={(image) => change({ image })} onFocus={(focus) => change({ focus })} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Text label="Name" value={l.title} max={40} onChange={(title) => change({ title })} />
                    <LinkField value={l.link} onChange={(link) => change({ link })} />
                  </div>
                </>
              )}
            </Items>
          </Section>

          <Section {...section("faq", "14. Questions", "Questions and answers")}>
            <Text label="Label" value={faq.label} max={60} onChange={(label) => set("faq", { label })} />
            <Text label="Heading" value={faq.heading} max={80} onChange={(heading) => set("faq", { heading })} />
            {button("faq")}
            <Items name="Question" max={12} items={faq.items} onChange={(items) => set("faq", { items })} blank={() => ({ question: "", answer: "" })}>
              {(f, change) => (
                <>
                  <Text label="Question" value={f.question} max={150} onChange={(question) => change({ question })} />
                  <Text label="Answer" rows={3} value={f.answer} max={800} onChange={(answer) => change({ answer })} />
                </>
              )}
            </Items>
          </Section>

          <Section {...section("wholesale", "15. Wholesale", "Blue panel asking shops to get a quote")}>
            <Text label="Label" value={wholesale.label} max={40} onChange={(label) => set("wholesale", { label })} />
            <Text label="Heading" value={wholesale.heading} max={120} onChange={(heading) => set("wholesale", { heading })} />
            <Text label="Text" rows={3} value={wholesale.text} max={500} onChange={(text) => set("wholesale", { text })} />
            {button("wholesale")}
            <Items name="Step" max={4} items={wholesale.steps} onChange={(steps) => set("wholesale", { steps })} blank={() => ({ title: "", text: "" })}>
              {(s, change) => (
                <>
                  <Text label="Title" value={s.title} max={40} onChange={(title) => change({ title })} />
                  <Text label="Text" value={s.text} max={200} onChange={(text) => change({ text })} />
                </>
              )}
            </Items>
          </Section>

          <Section {...section("quote", "16. Quote strip", "The band above the footer, on every page")}>
            <Text label="Heading" value={quote.heading} max={80} onChange={(heading) => set("quote", { heading })} />
            {button("quote")}
            <Text label="Call button word (empty hides it). The office phone number follows it." value={quote.callLabel} max={20} onChange={(callLabel) => set("quote", { callLabel })} />
          </Section>

          <Section title="17. Footer" help="Shown at the bottom of every page" show open={open === "footer"} onOpen={() => setOpen((o) => (o === "footer" ? "" : "footer"))}>
            <p className="rounded-lg bg-linen px-3 py-2 text-xs leading-relaxed text-ink-soft">
              Changes here show on <strong>every page</strong>. Other places, such as the Contact page and the top bar, keep their own details. Leave a box empty to hide it.
            </p>
            <Text label="Slogan under the logo" value={footer.tagline} max={80} onChange={(tagline) => set("footer", { tagline })} />
            <Text label="Address, one line each (up to 8)" rows={6} value={footer.address.join("\n")} max={600} onChange={(v) => set("footer", { address: v.split("\n").slice(0, 8) })} />
            <Text label="Heading above the categories (the list fills itself)" value={footer.collectionsHeading} max={40} onChange={(collectionsHeading) => set("footer", { collectionsHeading })} />
            <Text label="Heading above the links" value={footer.companyHeading} max={40} onChange={(companyHeading) => set("footer", { companyHeading })} />
            {links("links", "Link", 10, "/about")}
            <Text label="Heading above the contact details" value={footer.contactHeading} max={40} onChange={(contactHeading) => set("footer", { contactHeading })} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Text label="Office phone" value={footer.officePhone} max={30} onChange={(officePhone) => set("footer", { officePhone })} />
              <Text label="Email" value={footer.email} max={120} onChange={(email) => set("footer", { email })} />
              <Text label="Second phone: name" value={footer.careLabel} max={40} onChange={(careLabel) => set("footer", { careLabel })} />
              <Text label="Second phone: number" value={footer.carePhone} max={30} onChange={(carePhone) => set("footer", { carePhone })} />
              <Text label="Second phone: hours" value={footer.careHours} max={40} onChange={(careHours) => set("footer", { careHours })} />
            </div>
            {links("social", "Social link", 5, "https://")}
            <Text label="Trademark line at the very bottom" rows={2} value={footer.trademark} max={240} onChange={(trademark) => set("footer", { trademark })} />
          </Section>
        </div>
      </ActionForm>

      <aside aria-label="Home page preview" className="hidden xl:sticky xl:top-16 xl:flex xl:h-[calc(100dvh-5rem)] xl:flex-col xl:self-start">
        <div className="mb-2 flex items-center justify-between gap-2">
          {devices}
          <button type="button" onClick={showLarge} className="text-xs font-semibold text-indigo hover:underline">
            Large preview
          </button>
        </div>
        <div className="min-h-0 flex-1">{!large && <HomePreviewFrame state={preview} device={device} />}</div>
      </aside>

      <dialog ref={dialog} aria-label="Home page preview" onClose={() => setLarge(false)} className="m-auto h-[94dvh] max-h-none w-[96vw] max-w-none rounded-2xl p-0 backdrop:bg-black/60">
        {large && (
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between gap-4 border-b border-line bg-white px-4 py-2.5">
              {devices}
              <button type="button" onClick={() => dialog.current?.close()} className={buttonClass("secondary", "sm")}>
                <X className="size-4" aria-hidden /> Close
              </button>
            </div>
            <div className="min-h-0 flex-1 p-3">
              <HomePreviewFrame state={preview} device={device} />
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
