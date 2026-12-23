"use client";

import { Plus, X } from "lucide-react";
import type { SizeChart } from "@/lib/catalogue/size-charts";

const REMOVE = "p-1 text-muted hover:text-danger";
const ADD = "inline-flex items-center gap-1 text-sm text-indigo hover:underline";

/**
 * The size chart as an editable table. `saved` is undefined while the product still uses the standard chart, which is shown
 * filled in; the first change makes it the product's own. null means the chart is hidden.
 */
export function SizeChartFields({ saved, standard, sizes, onChange }: { saved: SizeChart | null | undefined; standard: SizeChart | null; sizes: string[]; onChange: (next: SizeChart | null | undefined) => void }) {
  const chart = saved === undefined ? standard : saved;
  const reset = saved !== undefined && (
    <button type="button" onClick={() => onChange(undefined)} className="text-sm text-muted hover:underline">
      Use the standard chart
    </button>
  );

  if (!chart)
    return (
      <div className="flex flex-wrap items-center gap-4">
        <span className="text-sm text-muted">No size chart is shown.</span>
        <button type="button" onClick={() => onChange({ sizes: sizes.length ? sizes : ["M"], rows: [{ label: "", values: (sizes.length ? sizes : ["M"]).map(() => "") }] })} className={ADD}>
          <Plus className="size-4" aria-hidden /> Add a chart
        </button>
        {reset}
      </div>
    );

  const set = (next: Partial<SizeChart>) => onChange({ ...chart, ...next });
  const setRow = (i: number, next: Partial<SizeChart["rows"][number]>) => set({ rows: chart.rows.map((r, j) => (j === i ? { ...r, ...next } : r)) });

  return (
    <div>
      <div className="overflow-x-auto rounded-lg border border-line">
        <table className="w-full text-sm">
          <thead className="bg-ivory">
            <tr>
              <th scope="col" className="px-2 py-2 text-left text-xs font-semibold">
                Measurement
              </th>
              {chart.sizes.map((size, c) => (
                <th key={c} scope="col" className="px-1 py-2">
                  <span className="flex items-center">
                    <input aria-label={`Size ${c + 1}`} value={size} maxLength={8} onChange={(e) => set({ sizes: chart.sizes.map((s, j) => (j === c ? e.target.value : s)) })} className="field h-8 w-16 px-1 py-0 text-center text-xs font-semibold" />
                    <button type="button" onClick={() => set({ sizes: chart.sizes.filter((_, j) => j !== c), rows: chart.rows.map((r) => ({ ...r, values: r.values.filter((_, j) => j !== c) })) })} className={REMOVE} aria-label={`Remove size ${size || c + 1}`}>
                      <X className="size-3" aria-hidden />
                    </button>
                  </span>
                </th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {chart.rows.map((row, i) => (
              <tr key={i} className="border-t border-line">
                <td className="px-2 py-1.5">
                  <input aria-label={`Measurement ${i + 1} name`} value={row.label} maxLength={40} onChange={(e) => setRow(i, { label: e.target.value })} placeholder="Chest (half)" className="field h-8 w-40 px-2 py-0 text-xs" />
                </td>
                {chart.sizes.map((size, c) => (
                  <td key={c} className="px-1 py-1.5">
                    <input aria-label={`${row.label || "Measurement"} for size ${size}`} value={row.values[c] ?? ""} maxLength={12} onChange={(e) => setRow(i, { values: chart.sizes.map((_, j) => (j === c ? e.target.value : (row.values[j] ?? ""))) })} className="field h-8 w-16 px-1 py-0 text-center text-xs tabular-nums" />
                  </td>
                ))}
                <td className="px-1">
                  <button type="button" onClick={() => set({ rows: chart.rows.filter((_, j) => j !== i) })} className={REMOVE} aria-label={`Remove measurement ${row.label || i + 1}`}>
                    <X className="size-4" aria-hidden />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-4">
        <button type="button" onClick={() => set({ rows: [...chart.rows, { label: "", values: chart.sizes.map(() => "") }] })} className={ADD}>
          <Plus className="size-4" aria-hidden /> Add measurement
        </button>
        <button type="button" onClick={() => set({ sizes: [...chart.sizes, ""], rows: chart.rows.map((r) => ({ ...r, values: [...r.values, ""] })) })} className={ADD}>
          <Plus className="size-4" aria-hidden /> Add size
        </button>
        <button type="button" onClick={() => onChange(null)} className="text-sm text-muted hover:text-danger hover:underline">
          Hide the chart
        </button>
        {reset}
      </div>
      <p className="mt-1 text-xs text-muted">Inches, garment laid flat.</p>
    </div>
  );
}
