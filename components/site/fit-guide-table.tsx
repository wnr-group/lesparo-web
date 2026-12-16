import { FIT_GUIDE } from "@/lib/catalogue/size-charts";

export function FitGuideTable() {
  return (
    <div className="mt-6">
      <h3 className="mb-2 text-sm font-semibold text-ink">Fit guide</h3>
      <div className="overflow-x-auto rounded-xl ring-1 ring-line">
        <table className="w-full border-collapse text-center text-sm">
          <caption className="sr-only">Slim, classic and crop fit measurements in inches</caption>
          <thead>
            <tr className="bg-indigo-deep text-white">
              <th scope="col" className="px-3 py-2.5 text-left font-semibold">
                Measurement
              </th>
              {FIT_GUIDE.fits.map((f) => (
                <th key={f} scope="col" className="px-2.5 py-2.5 font-semibold">
                  {f}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FIT_GUIDE.rows.map((r) => (
              <tr key={r.label} className="border-t border-line even:bg-indigo-50">
                <th scope="row" className="px-3 py-2.5 text-left font-medium text-ink">
                  {r.label}
                </th>
                {r.values.map((v, i) => (
                  <td key={FIT_GUIDE.fits[i]} className="px-2.5 py-2.5 tabular-nums text-ink-soft">
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[0.8rem] leading-relaxed text-muted">Measurements in inches for a size 34 waist. Slim sits closest to the leg, classic is straight, crop ends above the ankle.</p>
    </div>
  );
}
