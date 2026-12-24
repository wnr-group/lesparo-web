/** The chosen colour and size of a cart or order line, set large enough to read at a glance. */
export function VariantLine({ colour, size }: { colour?: string | null; size?: string | null }) {
  if (!colour && !size) return null;
  return <span className="mt-1 block whitespace-pre-wrap text-[0.9em] font-semibold text-ink">{[colour && `Colour: ${colour}`, size && `Size: ${size}`].filter(Boolean).join("  |  ")}</span>;
}
