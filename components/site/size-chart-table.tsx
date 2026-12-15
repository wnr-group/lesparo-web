import type { SizeChart } from "@/lib/catalogue/size-charts";

export function SizeChartTable({ chart, unlisted }: { chart: SizeChart; /** Sizes the product is sold in that the chart does not cover. */ unlisted: string[] }) {
  return (
    <div>
      <div className="overflow-x-auto rounded-xl ring-1 ring-line">
        <table className="w-full border-collapse text-center text-sm">
          <caption className="sr-only">Size chart in inches</caption>
          <thead>
            <tr className="bg-indigo-deep text-white">
              <th scope="col" className="px-3 py-2.5 text-left font-semibold">
                Size
              </th>
              {chart.sizes.map((s) => (
                <th key={s} scope="col" className="px-2.5 py-2.5 font-semibold">
                  {s}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {chart.rows.map((r) => (
              <tr key={r.label} className="border-t border-line even:bg-indigo-50">
                <th scope="row" className="px-3 py-2.5 text-left font-medium text-ink">
                  {r.label}
                </th>
                {r.values.map((v, i) => (
                  <td key={chart.sizes[i]} className="px-2.5 py-2.5 tabular-nums text-ink-soft">
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[0.8rem] leading-relaxed text-muted">
        Garment measurements in inches, taken with the piece laid flat. Waist, hip and chest are one side only, so double them for the full round. Allow about half an inch of difference.
        {unlisted.length > 0 && ` For size ${unlisted.join(", ")}, please ask us.`}
      </p>
    </div>
  );
}
