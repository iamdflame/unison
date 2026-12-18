import type { GapRun } from "@/lib/content/research";
import { count, dollars, phaseRows, signedDollars } from "@/lib/content/research/display";

/** what the LPs won or lost, in ink: a gain carries "+", a loss "−", never colour alone */
const Lp = ({ n, strong = false }: { n: number; strong?: boolean }) => (
  <td className={`tnum px-4 py-4 text-right ${strong ? "font-semibold text-ink" : "text-ink"}`}>{signedDollars(n)}</td>
);

/**
 * A weekend phase by phase, Friday's close to Monday's open, the table its report in docs/evidence prints. On a
 * phone the two answers stay as columns and swaps, volume and fees fold under each phase's name.
 */
export function PhaseTable({ run, jumped }: { run: GapRun; jumped: boolean }) {
  const rows = phaseRows(run, jumped);
  const t = run.beforeOpen;
  return (
    <div className="overflow-hidden rounded-[var(--radius-lg)] bg-raised shadow-sm hairline">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">What the pool&apos;s liquidity providers won or lost, phase by phase, Friday&apos;s close to Monday&apos;s open</caption>
        <thead>
          <tr className="border-b border-line text-xs text-ink-3">
            <th scope="col" className="px-5 py-3.5 font-medium sm:px-6">
              Phase (ET)
            </th>
            <th scope="col" className="hidden px-4 py-3.5 text-right font-medium sm:table-cell">
              Swaps
            </th>
            <th scope="col" className="hidden px-4 py-3.5 text-right font-medium md:table-cell">
              Volume
            </th>
            <th scope="col" className="hidden px-4 py-3.5 text-right font-medium md:table-cell">
              Fees
            </th>
            <th scope="col" className="px-4 py-3.5 text-right font-medium">
              LPs, at the next print
            </th>
            <th scope="col" className="px-4 py-3.5 pr-5 text-right font-medium sm:pr-6">
              LPs, at the open
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.when} className="border-b border-line">
              <th scope="row" className="px-5 py-4 font-normal sm:px-6">
                <span className="tnum block text-ink">{r.when}</span>
                <span className="block text-ink-3">{r.what}</span>
                <span className="tnum mt-1 block text-xs text-ink-3 md:hidden">
                  <span className="sm:hidden">{count(r.phase.swaps)} swaps · </span>
                  {dollars(r.phase.volumeUsd)} traded · {dollars(r.phase.feesUsd)} fees
                </span>
              </th>
              <td className="tnum hidden px-4 py-4 text-right text-ink-2 sm:table-cell">{count(r.phase.swaps)}</td>
              <td className="tnum hidden px-4 py-4 text-right text-ink-2 md:table-cell">{dollars(r.phase.volumeUsd)}</td>
              <td className="tnum hidden px-4 py-4 text-right text-ink-2 md:table-cell">{dollars(r.phase.feesUsd)}</td>
              <Lp n={r.phase.atNextUsd} />
              <Lp n={r.phase.atOpenUsd} />
            </tr>
          ))}
          <tr>
            <th scope="row" className="px-5 py-4 font-semibold text-ink sm:px-6">
              Friday&apos;s close to Monday&apos;s open
              <span className="tnum mt-1 block text-xs font-normal text-ink-3 md:hidden">
                <span className="sm:hidden">{count(t.swaps)} swaps · </span>
                {dollars(t.volumeUsd)} traded · {dollars(t.feesUsd)} fees
              </span>
            </th>
            <td className="tnum hidden px-4 py-4 text-right font-semibold text-ink sm:table-cell">{count(t.swaps)}</td>
            <td className="tnum hidden px-4 py-4 text-right font-semibold text-ink md:table-cell">{dollars(t.volumeUsd)}</td>
            <td className="tnum hidden px-4 py-4 text-right font-semibold text-ink md:table-cell">{dollars(t.feesUsd)}</td>
            <Lp n={t.atNextUsd} strong />
            <Lp n={t.atOpenUsd} strong />
          </tr>
        </tbody>
      </table>
    </div>
  );
}
