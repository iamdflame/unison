/**
 * Each Monday Gap weekend's one fact, as its report and the series index say it. Reads the published runs, so it is
 * for server components only (the series stay out of client bundles).
 */
import { hookFacts } from "../hookFacts";
import { GAP_RUNS, gapRun, type GapRun } from "./index";
import { dollars, signedDollars, spell } from "./display";

export const GAP_NUMBERS = Object.keys(GAP_RUNS)
  .map(Number)
  .sort((a, b) => a - b);

export type GapRow = (typeof hookFacts.mondayGap)[number];

export interface GapReport {
  n: number;
  run: GapRun;
  row: GapRow;
}

export function gapReport(n: number): GapReport | null {
  const run = gapRun(n);
  const row = hookFacts.mondayGap.find((r) => r.n === n);
  return run && row ? { n, run, row } : null;
}

export const frozenPhase = (run: GapRun) => run.phases.find((p) => p.name === "weekend, feed frozen")!;

/**
 * true when this weekend's frozen stretch traded half as much again as every earlier one: worth a headline. (#2 edged
 * past #1 by 3% and its report calls it a quiet holiday weekend; #3 traded twice #2.)
 */
export const busiestSoFar = (n: number, run: GapRun) =>
  n > 1 && GAP_NUMBERS.filter((m) => m < n).every((m) => frozenPhase(gapRun(m)!).volumeUsd * 1.5 <= frozenPhase(run).volumeUsd);

/** the report's headline */
export function gapHeadline({ n, run, row }: GapReport): string {
  if (row.jump) return `${spell(Math.round(row.jump.minutes), true)} minutes before the open cost the LPs ${dollars(row.jump.atNextUsd)}.`;
  if (busiestSoFar(n, run)) return `The busiest frozen weekend so far, and the LPs came out ${signedDollars(row.atNextUsd)}.`;
  return `A quiet weekend: the LPs came out ${signedDollars(row.atNextUsd)} and kept their fees.`;
}
