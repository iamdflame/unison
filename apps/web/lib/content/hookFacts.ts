/**
 * UnisonHook's numbers and the Monday Gap's rows. They live apart from facts.ts because only server pages read
 * them, and facts.ts reaches the browser on every page (site.ts names the beta's dates from it). test/facts.test.ts
 * holds every value to docs/HOOK.md and docs/evidence/monday-gap*.md.
 */
export const hookFacts = {
  /**
   * UnisonHook, the Uniswap v4 hook for tokenized-stock pools (contracts/src/hooks/UnisonHook.sol): NVDA's settings as
   * the fork tests set them (contracts/test/fork/UnisonHookFork.t.sol) and what the tests measured. docs/HOOK.md.
   * Fork-tested on Monad mainnet's PoolManager; not audited, not deployed.
   */
  hook: {
    /** the part of a gap left to whoever moves the pool, so arbitrageurs still move it (1,000 pips) */
    allowancePct: 0.1,
    /** the real pool's fee, paid by swaps away from the feed */
    baseFeePct: 0.01,
    /** a print older than this means the feed is frozen (maxAge 3,900 s) */
    frozenAfterMin: 65,
    /** the frozen band's half-width: the floor just after the last print, widening with √t to the cap at the horizon */
    band: { floorPct: 1, capPct: 7.26, horizonH: 48 },
    /** the worst moment of 23 Nov, closed by one arbitrageur on each pool: what it took from the LPs */
    worstGap: { pool: 147.73, feed: 160.32, plainUsd: 1_334.03, hookedUsd: 16.61 },
    /** both test pools get the real pool's in-range liquidity on 23 Nov, unchanged through the real swaps of 08:50 to 09:10 ET */
    fork: { liquidity: "63,148,259,920,903,344", realSwaps: 673 },
    /** Chainlink's 34 prints from 08:49:48 to 09:10:19 ET on 23 Nov, replayed on both pools */
    replay: {
      prints: 34,
      fromEt: "08:49:48",
      toEt: "09:10:19",
      hookedSwaps: 288,
      /** valued at the print each swap could see: the part a rule reading the latest print charges for */
      atSeen: { plainUsd: 1_173.21, hookedUsd: 52.41 },
      /** valued at the next print: what's left includes the move between prints */
      atNext: { plainUsd: 2_602.22, hookedUsd: 1_481.6 },
      /** of the hooked pool's loss at the next print, the move between prints, which no rule reading the latest print sees */
      betweenPrintsUsd: 1_430,
      /** after every print both pools sit within this of the feed */
      trackPct: 0.2,
    },
    /** rule 2 held against the real pool's path on the three weekends from 20 Nov to 7 Dec (docs/evidence/monday-gap-3.md) */
    weekends: { swapsUnderBand: 59_314, refused: 190, refusedPct: 0.3, refusedByWeekend: [48, 0, 142], overshootPct: 7.5, bandThenPct: 6.88 },
  },

  /**
   * The Monday Gap: every swap in the wNVDAx/USDC pool on Monad from Friday's close to Monday's open, valued at
   * Chainlink's next print and at the open. One row per published weekend (docs/evidence/monday-gap.md, -2.md, -3.md);
   * the charts' data is lib/content/research/monday-gap-<n>.json, from the same script.
   */
  mondayGap: [
    {
      n: 1,
      from: "2026-11-20",
      to: "2026-11-23",
      swaps: 42_763,
      volumeUsd: 1_586_975,
      feesUsd: 159,
      atNextUsd: -3_877,
      atOpenUsd: -14_910,
      frozenH: 48.0,
      jump: { minutes: 11.1, swaps: 206, atNextUsd: -3_527, visibleUsd: -3_000, movePct: 21, lagPct: -7.85, pool: 147.73, feed: 160.32 },
    },
    { n: 2, from: "2026-11-27", to: "2026-11-30", swaps: 22_962, volumeUsd: 1_360_781, feesUsd: 136, atNextUsd: 83, atOpenUsd: 105, frozenH: 51.2, jump: null },
    { n: 3, from: "2026-12-04", to: "2026-12-07", swaps: 43_304, volumeUsd: 2_905_272, feesUsd: 291, atNextUsd: 20, atOpenUsd: -713, frozenH: 48.0, jump: null },
  ],
} as const;
