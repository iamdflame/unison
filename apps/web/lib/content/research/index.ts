/**
 * What the research pages draw: one file per Monday Gap weekend, written by
 * `node apps/web/scripts/research/monday-gap.mjs --in <saved run> --web lib/content/research/monday-gap-<n>.json`.
 * Server components and the chart islands that need the series import this module; facts.ts (read by client
 * components everywhere) carries only the headline numbers, so the series never ride along in a shared bundle.
 * test/facts.test.ts checks each file's totals against its report in docs/evidence.
 */
import one from "./monday-gap-1.json";
import two from "./monday-gap-2.json";
import three from "./monday-gap-3.json";

/** A Chainlink print: [observed at (unix s), price]. */
export type Print = [t: number, price: number];
/** The pool in one 5-minute step: [step start (unix s), last price, lowest, highest]. */
export type PoolStep = [t: number, last: number, lo: number, hi: number];
/** The pool's price in the jump's zoom: [time (unix s), last price in that 10 s]. */
export type PoolTick = [t: number, price: number];

export interface Phase {
  name: string;
  from: string;
  to: string;
  swaps: number;
  volumeUsd: number;
  feesUsd: number;
  atLatestUsd: number;
  atNextUsd: number;
  atOpenUsd: number;
  lpNetShares: number;
}

export interface Lag {
  swaps: number;
  /** pool / print - 1, the furthest of the phase */
  furthest: number;
  furthestAt: string;
  pool: number;
  feed: number;
  /** swaps more than 1% from the print, in how many separate runs */
  pastLag: number;
  runs: number;
  firstPast: string | null;
  lastPast: string | null;
}

export interface GapRun {
  source: string;
  pool: { manager: string; id: string; usdc: string; stock: string; feed: string };
  window: { from: string; to: string; open: string; blocks: number[] };
  swaps: number;
  signCheck: { agree: number; disagree: number; swapperSide: boolean };
  feePips: Record<string, number>;
  reference: { what: string; price: number; observedAt: string };
  freeze: { from: string; to: string; hours: number; feedFroze: number; feedReopened: number; poolBeforeReopen: number | null };
  jump: {
    from: string;
    to: string;
    minutes: number;
    swaps: number;
    atNextUsd: number;
    atLatestUsd: number;
    worstLag: number;
    worstAt: string;
    worstPool: number;
    worstFeed: number;
  } | null;
  beforeOpen: Omit<Phase, "name" | "from" | "to">;
  phases: Phase[];
  lags: { afterClose: Lag | null; frozen: Lag | null; reopened: Lag | null };
  band: {
    settings: { maxAge: number; floorBps: number; capBps: number; horizon: number };
    swapsUnderBand: number;
    refused: number;
    refusedVolumeUsd: number;
    furthest: { at: string; lag: number; band: number; beyond: number; ageHours: number } | null;
  };
  series: { step: number; pool: PoolStep[]; feed: Print[] };
  zoom: { from: number; to: number; feed: Print[]; pool: PoolTick[] } | null;
}

/** Every published weekend, by its number in the series. */
export const GAP_RUNS: Record<1 | 2 | 3, GapRun> = {
  1: one as unknown as GapRun,
  2: two as unknown as GapRun,
  3: three as unknown as GapRun,
};

export const gapRun = (n: number): GapRun | null => GAP_RUNS[n as 1 | 2 | 3] ?? null;
