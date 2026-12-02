/** A short line set like a quotation between home page sections: a yellow bar, the words in bold italic sport type, nothing else. */
export function PunchLine({ children }: { children: string }) {
  return (
    <figure className="mx-auto max-w-page px-4 py-12 text-center sm:px-6 lg:px-10 lg:py-16">
      <span aria-hidden className="mx-auto block h-1 w-14 rounded-full bg-sun" />
      <blockquote data-reveal="up" className="mx-auto mt-6 max-w-3xl font-sport text-[clamp(1.5rem,1rem+1.8vw,2.6rem)] font-extrabold italic leading-[1.15] tracking-tight text-ink">
        &ldquo;{children}&rdquo;
      </blockquote>
    </figure>
  );
}
