"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { saveAboutPage, saveContactPage, saveWhyPage } from "@/app/admin/(panel)/pages/actions";
import type { AboutContent, ContactContent, WhyContent } from "@/lib/validation/pages";
import { ActionForm } from "./forms";
import { Items, Section, Text } from "./home-editor-fields";

/** A list whose length is fixed by the page's pictures: its words can be edited but items are not added or removed. */
function Fixed<T>({ name, items, onChange, children }: { name: string; items: T[]; onChange: (items: T[]) => void; children: (item: T, set: (change: Partial<T>) => void, index: number) => ReactNode }) {
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <fieldset key={i} className="space-y-3 rounded-xl border border-line p-3">
          <legend className="text-xs font-semibold">
            {name} {i + 1}
          </legend>
          {children(item, (change) => onChange(items.map((x, j) => (j === i ? { ...x, ...change } : x))), i)}
        </fieldset>
      ))}
    </div>
  );
}

/** One form around the sections; the page content travels as one JSON field, as on the home page editor. */
function Shell<T>({ action, content, children }: { action: Parameters<typeof ActionForm>[0]["action"]; content: T; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  // React empties a form after its action runs: keep what is on screen.
  useEffect(() => {
    const form = box.current?.closest("form");
    const keep = (e: Event) => e.preventDefault();
    form?.addEventListener("reset", keep);
    return () => form?.removeEventListener("reset", keep);
  }, []);
  return (
    <ActionForm action={action} submitLabel="Save changes" successMessage="Saved. The page updates within moments.">
      <input type="hidden" name="content" value={JSON.stringify(content)} />
      <div ref={box} className="space-y-3">
        {children}
      </div>
    </ActionForm>
  );
}

function useOpen<K extends string>(first: K) {
  const [open, setOpen] = useState<K | "">(first);
  return (key: K, title: string, help: string) => ({ title, help, show: true, open: open === key, onOpen: () => setOpen((o) => (o === key ? "" : key)) });
}

export function AboutEditor({ initial }: { initial: AboutContent }) {
  const [c, setC] = useState(initial);
  const set = <K extends keyof AboutContent>(key: K, change: Partial<AboutContent[K]>) => setC((x) => ({ ...x, [key]: { ...x[key], ...change } }));
  const section = useOpen<keyof AboutContent>("intro");
  return (
    <Shell action={saveAboutPage} content={c}>
      <Section {...section("intro", "1. Introduction", "The large heading at the top, and the three numbers under it")}>
        <Text label="Small label above the heading" value={c.intro.eyebrow} max={60} onChange={(eyebrow) => set("intro", { eyebrow })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Text label="Heading, first part" value={c.intro.headingA} max={80} onChange={(headingA) => set("intro", { headingA })} />
          <Text label="Heading, second part (shown paler)" value={c.intro.headingB} max={60} onChange={(headingB) => set("intro", { headingB })} />
        </div>
        <Text label="Text under the heading" rows={3} value={c.intro.text} max={500} onChange={(text) => set("intro", { text })} />
        <p className="text-xs text-muted">The three numbers. A value like “3 states” counts up when it appears.</p>
        <Fixed name="Number" items={c.stats} onChange={(stats) => setC((x) => ({ ...x, stats }))}>
          {(s, change) => (
            <div className="grid gap-3 sm:grid-cols-2">
              <Text label="Value" value={s.value} max={20} onChange={(value) => change({ value })} />
              <Text label="Caption" value={s.label} max={60} onChange={(label) => change({ label })} />
            </div>
          )}
        </Fixed>
      </Section>

      <Section {...section("vision", "2. Our vision", "The vision statement and the points it is measured by")}>
        <Text label="Small label" value={c.vision.label} max={40} onChange={(label) => set("vision", { label })} />
        <Text label="Vision statement" rows={4} value={c.vision.text} max={400} onChange={(text) => set("vision", { text })} />
        <Text label="Words above the list (empty hides the list)" value={c.vision.measuresLabel} max={40} onChange={(measuresLabel) => set("vision", { measuresLabel })} />
        <Items name="Point" max={4} items={c.vision.measures.map((text) => ({ text }))} onChange={(rows) => set("vision", { measures: rows.map((r) => r.text) })} blank={() => ({ text: "" })}>
          {(p, change) => <Text label="Point" value={p.text} max={40} onChange={(text) => change({ text })} />}
        </Items>
      </Section>

      <Section {...section("history", "3. Company history", "The year-by-year story. The photographs stay with each position")}>
        <Text label="Small label" value={c.history.label} max={40} onChange={(label) => set("history", { label })} />
        <Text label="Heading" value={c.history.heading} max={80} onChange={(heading) => set("history", { heading })} />
        <Text label="Text beside the heading" rows={3} value={c.history.text} max={400} onChange={(text) => set("history", { text })} />
        <Fixed name="Chapter" items={c.history.items} onChange={(items) => set("history", { items })}>
          {(h, change) => (
            <>
              <div className="grid gap-3 sm:grid-cols-[6rem_1fr]">
                <Text label="Year" value={h.year} max={8} onChange={(year) => change({ year })} />
                <Text label="Title" value={h.title} max={60} onChange={(title) => change({ title })} />
              </div>
              <Text label="Story" rows={3} value={h.body} max={600} onChange={(body) => change({ body })} />
              <Text label="Photo caption" value={h.caption} max={80} onChange={(caption) => change({ caption })} />
            </>
          )}
        </Fixed>
      </Section>

      <Section {...section("ranges", "4. What we make", "Three cards linking to ranges. The pictures stay with each position")}>
        <Text label="Small label" value={c.ranges.label} max={40} onChange={(label) => set("ranges", { label })} />
        <Text label="Heading" value={c.ranges.heading} max={80} onChange={(heading) => set("ranges", { heading })} />
        <Fixed name="Card" items={c.ranges.items} onChange={(items) => set("ranges", { items })}>
          {(r, change) => (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Text label="Name" value={r.name} max={40} onChange={(name) => change({ name })} />
                <Text label="Link (for example /collections/gents)" value={r.link} max={300} onChange={(link) => change({ link })} />
              </div>
              <Text label="Short note" value={r.note} max={140} onChange={(note) => change({ note })} />
            </>
          )}
        </Fixed>
      </Section>

      <Section {...section("quality", "5. Quality policy", "Four short lines and the full policy")}>
        <Text label="Small label" value={c.quality.label} max={40} onChange={(label) => set("quality", { label })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Text label="Heading, first part" value={c.quality.headingA} max={60} onChange={(headingA) => set("quality", { headingA })} />
          <Text label="Heading, second part (shown paler)" value={c.quality.headingB} max={60} onChange={(headingB) => set("quality", { headingB })} />
        </div>
        <Items name="Line" max={4} items={c.quality.points.map((text) => ({ text }))} onChange={(rows) => set("quality", { points: rows.map((r) => r.text) })} blank={() => ({ text: "" })}>
          {(p, change) => <Text label="Line" value={p.text} max={220} onChange={(text) => change({ text })} />}
        </Items>
        <Text label="Words on the link that opens the full policy" value={c.quality.readLabel} max={40} onChange={(readLabel) => set("quality", { readLabel })} />
        <Text label="Full policy, first paragraph" rows={4} value={c.quality.fullA} max={900} onChange={(fullA) => set("quality", { fullA })} />
        <Text label="Full policy, second paragraph (empty hides it)" rows={3} value={c.quality.fullB} max={900} onChange={(fullB) => set("quality", { fullB })} />
      </Section>

      <Section {...section("trademark", "6. Trademark", "The registration details beside the logo")}>
        <Text label="Small label" value={c.trademark.label} max={40} onChange={(label) => set("trademark", { label })} />
        <Text label="Heading" value={c.trademark.heading} max={80} onChange={(heading) => set("trademark", { heading })} />
        <Items name="Row" max={8} items={c.trademark.rows} onChange={(rows) => set("trademark", { rows })} blank={() => ({ key: "", value: "" })}>
          {(r, change) => (
            <div className="grid gap-3 sm:grid-cols-2">
              <Text label="Name" value={r.key} max={40} onChange={(key) => change({ key })} />
              <Text label="Value" value={r.value} max={100} onChange={(value) => change({ value })} />
            </div>
          )}
        </Items>
      </Section>

      <Section {...section("visit", "7. Visit or call", "The closing block with the addresses. The addresses themselves are set under Contact page")}>
        <Text label="Small label" value={c.visit.label} max={40} onChange={(label) => set("visit", { label })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Text label="First button" value={c.visit.shopLabel} max={30} onChange={(shopLabel) => set("visit", { shopLabel })} />
          <Text label="Second button" value={c.visit.wholesaleLabel} max={40} onChange={(wholesaleLabel) => set("visit", { wholesaleLabel })} />
        </div>
      </Section>

      <Section {...section("seo", "Search results", "The page title and description that Google shows")}>
        <Text label="Page title" value={c.seo.title} max={70} onChange={(title) => set("seo", { title })} />
        <Text label="Description" rows={3} value={c.seo.description} max={220} onChange={(description) => set("seo", { description })} />
      </Section>
    </Shell>
  );
}

type Block = { eyebrow: string; heading: string; text: string; quote: string };

/** The four things most sections of the Why page start with. */
function BlockFields({ value, onChange }: { value: Block; onChange: (change: Partial<Block>) => void }) {
  return (
    <>
      <Text label="Small label" value={value.eyebrow} max={60} onChange={(eyebrow) => onChange({ eyebrow })} />
      <Text label="Heading" value={value.heading} max={100} onChange={(heading) => onChange({ heading })} />
      <Text label="Text" rows={3} value={value.text} max={500} onChange={(text) => onChange({ text })} />
      <Text label="Quote in the pale box (empty hides it)" value={value.quote} max={200} onChange={(quote) => onChange({ quote })} />
    </>
  );
}

export function WhyEditor({ initial }: { initial: WhyContent }) {
  const [c, setC] = useState(initial);
  const set = <K extends keyof WhyContent>(key: K, change: Partial<WhyContent[K]>) => setC((x) => ({ ...x, [key]: { ...x[key], ...change } }));
  const section = useOpen<keyof WhyContent>("hero");
  return (
    <Shell action={saveWhyPage} content={c}>
      <Section {...section("hero", "1. Introduction", "The large heading at the top")}>
        <BlockFields value={c.hero} onChange={(change) => set("hero", change)} />
        <Text label="Button words" value={c.hero.buttonLabel} max={40} onChange={(buttonLabel) => set("hero", { buttonLabel })} />
      </Section>

      <Section {...section("production", "2. Production capacity", "Three cards with figures")}>
        <BlockFields value={c.production} onChange={(change) => set("production", change)} />
        <p className="text-xs text-muted">Leave a figure empty until it is confirmed: it is then not shown, and the card shows its note instead. The first figure also appears on the home page.</p>
        <Fixed name="Card" items={c.production.cards} onChange={(cards) => set("production", { cards })}>
          {(card, change) => (
            <>
              <Text label="Title" value={card.title} max={60} onChange={(title) => change({ title })} />
              <div className="grid gap-3 sm:grid-cols-3">
                <Text label="Figure" value={card.value} max={12} onChange={(value) => change({ value })} />
                <Text label="After the figure (+)" value={card.suffix} max={6} onChange={(suffix) => change({ suffix })} />
                <Text label="Unit (pieces, years)" value={card.unit} max={20} onChange={(unit) => change({ unit })} />
              </div>
              <Text label="Note (on the first two cards, shown only while the figure is empty)" value={card.note} max={200} onChange={(note) => change({ note })} />
            </>
          )}
        </Fixed>
      </Section>

      <Section {...section("reach", "3. South India", "Three state cards")}>
        <BlockFields value={c.reach} onChange={(change) => set("reach", change)} />
        <Fixed name="Card" items={c.reach.states} onChange={(states) => set("reach", { states })}>
          {(st, change) => (
            <>
              <Text label="State" value={st.title} max={40} onChange={(title) => change({ title })} />
              <Text label="Line under it" value={st.text} max={200} onChange={(text) => change({ text })} />
            </>
          )}
        </Fixed>
      </Section>

      <Section {...section("showrooms", "4. Showrooms", "The large number. Leave it empty to hide this section")}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Text label="Number of showrooms" value={c.showrooms.count} max={12} onChange={(count) => set("showrooms", { count })} />
          <Text label="After the number (+)" value={c.showrooms.suffix} max={6} onChange={(suffix) => set("showrooms", { suffix })} />
        </div>
        <p className="text-xs text-muted">The heading below also mentions the number, so change both together.</p>
        <BlockFields value={c.showrooms} onChange={(change) => set("showrooms", change)} />
      </Section>

      <Section {...section("range", "5. Product variety", "The collection pictures. A card shows only while its category is published")}>
        <BlockFields value={c.range} onChange={(change) => set("range", change)} />
        <Fixed name="Picture" items={c.range.items} onChange={(items) => set("range", { items })}>
          {(r, change) => (
            <div className="grid gap-3 sm:grid-cols-2">
              <Text label="Name" value={r.name} max={40} onChange={(name) => change({ name })} />
              <Text label="Note shown on hover" value={r.note} max={80} onChange={(note) => change({ note })} />
            </div>
          )}
        </Fixed>
      </Section>

      <Section {...section("cta", "6. Partnership", "The dark block at the bottom")}>
        <Text label="Small label" value={c.cta.eyebrow} max={60} onChange={(eyebrow) => set("cta", { eyebrow })} />
        <Text label="Heading" value={c.cta.heading} max={100} onChange={(heading) => set("cta", { heading })} />
        <Text label="Text" rows={3} value={c.cta.text} max={400} onChange={(text) => set("cta", { text })} />
        <Text label="First button" value={c.cta.primaryLabel} max={40} onChange={(primaryLabel) => set("cta", { primaryLabel })} />
        <Text label="Second button" value={c.cta.partnerLabel} max={40} onChange={(partnerLabel) => set("cta", { partnerLabel })} />
        <Text label="Third button" value={c.cta.enquiryLabel} max={40} onChange={(enquiryLabel) => set("cta", { enquiryLabel })} />
      </Section>

      <Section {...section("seo", "Search results", "The page title and description that Google shows")}>
        <Text label="Page title" value={c.seo.title} max={70} onChange={(title) => set("seo", { title })} />
        <Text label="Description" rows={3} value={c.seo.description} max={220} onChange={(description) => set("seo", { description })} />
      </Section>
    </Shell>
  );
}

export function ContactEditor({ initial }: { initial: ContactContent }) {
  const [c, setC] = useState(initial);
  const set = <K extends keyof ContactContent>(key: K, change: Partial<ContactContent[K]>) => setC((x) => ({ ...x, [key]: { ...x[key], ...change } }));
  const section = useOpen<keyof ContactContent>("banner");
  return (
    <Shell action={saveContactPage} content={c}>
      <Section {...section("banner", "1. Top banner", "The heading at the top of the page")}>
        <Text label="Small label" value={c.banner.eyebrow} max={40} onChange={(eyebrow) => set("banner", { eyebrow })} />
        <Text label="Heading" value={c.banner.heading} max={60} onChange={(heading) => set("banner", { heading })} />
        <Text label="Text under the heading" value={c.banner.text} max={160} onChange={(text) => set("banner", { text })} />
      </Section>

      <Section {...section("call", "2. Call", "Phone numbers. Leave a number empty to hide it")}>
        <Text label="Heading" value={c.call.heading} max={30} onChange={(heading) => set("call", { heading })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Text label="First number: name" value={c.call.officeLabel} max={40} onChange={(officeLabel) => set("call", { officeLabel })} />
          <Text label="First number" value={c.call.officePhone} max={30} onChange={(officePhone) => set("call", { officePhone })} />
          <Text label="Second number: name" value={c.call.careLabel} max={40} onChange={(careLabel) => set("call", { careLabel })} />
          <Text label="Second number" value={c.call.carePhone} max={30} onChange={(carePhone) => set("call", { carePhone })} />
        </div>
        <Text label="Second number: hours" value={c.call.careHours} max={40} onChange={(careHours) => set("call", { careHours })} />
      </Section>

      <Section {...section("write", "3. Write", "Email, contact timing and social links")}>
        <Text label="Heading" value={c.write.heading} max={30} onChange={(heading) => set("write", { heading })} />
        <Text label="Email" value={c.write.email} max={120} onChange={(email) => set("write", { email })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Text label="Timing: name" value={c.write.timingLabel} max={40} onChange={(timingLabel) => set("write", { timingLabel })} />
          <Text label="Timing: hours" value={c.write.hours} max={40} onChange={(hours) => set("write", { hours })} />
        </div>
        <Items name="Social link" max={5} items={c.write.social} onChange={(social) => set("write", { social })} blank={() => ({ label: "", href: "https://" })}>
          {(s, change) => (
            <div className="grid gap-3 sm:grid-cols-2">
              <Text label="Name" value={s.label} max={30} onChange={(label) => change({ label })} />
              <Text label="Address (https://…)" value={s.href} max={300} onChange={(href) => change({ href })} />
            </div>
          )}
        </Items>
      </Section>

      <Section {...section("visit", "4. Visit", "The two office addresses and the map link")}>
        <Text label="Heading" value={c.visit.heading} max={30} onChange={(heading) => set("visit", { heading })} />
        <Text label="Corporate office: name shown above the address" value={c.visit.name} max={80} onChange={(name) => set("visit", { name })} />
        <Text label="Corporate office: address, one line each (up to 8)" rows={5} value={c.visit.address.join("\n")} max={600} onChange={(v) => set("visit", { address: v.split("\n").slice(0, 8) })} />
        <Text label="Admin office: name shown above the address" value={c.visit.adminLabel} max={40} onChange={(adminLabel) => set("visit", { adminLabel })} />
        <Text label="Admin office: address, one line each (empty hides it)" rows={3} value={c.visit.adminAddress.join("\n")} max={600} onChange={(v) => set("visit", { adminAddress: v.split("\n").slice(0, 8) })} />
        <Text label="Map link words (opens the corporate office)" value={c.visit.mapLabel} max={40} onChange={(mapLabel) => set("visit", { mapLabel })} />
      </Section>

      <Section {...section("bulk", "5. Wholesale note", "The grey strip at the bottom")}>
        <Text label="Text" rows={3} value={c.bulk.text} max={300} onChange={(text) => set("bulk", { text })} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Text label="Button words" value={c.bulk.buttonLabel} max={40} onChange={(buttonLabel) => set("bulk", { buttonLabel })} />
          <Text label="Button link" value={c.bulk.buttonLink} max={300} onChange={(buttonLink) => set("bulk", { buttonLink })} />
        </div>
      </Section>

      <Section {...section("seo", "Search results", "The page title and description that Google shows")}>
        <Text label="Page title" value={c.seo.title} max={70} onChange={(title) => set("seo", { title })} />
        <Text label="Description" rows={3} value={c.seo.description} max={220} onChange={(description) => set("seo", { description })} />
      </Section>
    </Shell>
  );
}