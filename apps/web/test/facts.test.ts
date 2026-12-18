import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { facts } from "../lib/content/facts.ts";
import { hookFacts } from "../lib/content/hookFacts.ts";
import { MARKETS } from "../lib/content/markets.ts";
import { gapRun } from "../lib/content/research/index.ts";
import { away, count, dollars, etTime, phaseRows, signedDollars } from "../lib/content/research/display.ts";

const repo = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const n = (x: number) => x.toLocaleString("en-US");

describe("every site number is backed by the evidence files", () => {
  const fairness = repo("docs/evidence/fairness.md");
  const gas = repo("docs/evidence/gas.md");
  const gaps = repo("docs/evidence/weekend-gaps.md");
  const audit = JSON.parse(repo("cre/unison/workflows/audit/config.production.json"));
  const halts = JSON.parse(repo("cre/unison/workflows/halts/config.production.json"));

  it("sniper P&L per venue", () => {
    expect(fairness).toMatch(new RegExp(String.raw`xy=k AMM[^|]*\| \$${n(facts.sniper.xyk)} \|`));
    expect(fairness).toMatch(new RegExp(String.raw`Push-oracle AMM[^|]*\| \$${n(facts.sniper.pushOracleAmm)} \|`));
    expect(fairness).toMatch(new RegExp(String.raw`CLOB \+ market makers[^|]*\| \$${n(facts.sniper.clob)} \|`));
    expect(fairness).toMatch(/\*\*Unison\*\* \(vault ±2 bp, fee 1 bp\) \| \*\*\$0\*\*/);
  });

  it("the whole benchmark table, row by row", () => {
    const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // a table cell, bold or not: "| $6,171 " or "| **$0** "
    const cell = (v: string) => `\\| (?:\\*\\*)?${esc(v)}(?:\\*\\*)? `;
    for (const r of facts.fairnessTable) {
      const row = new RegExp(`${esc(r.key)}[^\\n]*${cell(`$${n(r.sniper)}`)}${cell(`$${n(r.lp)}`)}${cell(`${r.noiseBps.toFixed(1)} bp`)}${cell(n(r.sniperFills))}\\|`);
      expect(fairness, r.key).toMatch(row);
    }
  });

  it("LP earnings at the same spread", () => {
    expect(fairness).toContain(`${facts.lp.multiple}×`);
    expect(fairness).toContain(`$${facts.lp.unisonVault}/day`);
    expect(fairness).toContain(`$${facts.lp.clobMakers}/day`);
    expect(fairness).toMatch(new RegExp(`${facts.noiseCostBps.unison} bp`));
  });

  it("gas and dollar costs", () => {
    expect(gas).toContain(n(facts.gas.clearMonad));
    expect(gas).toContain(n(facts.gas.clearEthereumRules));
    expect(gas).toContain(`${facts.gas.savingPct}% cheaper`);
    expect(gas).toContain(n(facts.gas.orderSteadyState));
    expect(gas).toContain(`$${facts.gas.batch200Usd}`);
    expect(gas).toContain(`$${facts.gas.orderUsd}`);
    expect(gas).toContain(`${facts.gas.baseFeeGwei} gwei minimum base fee and MON ≈ $${facts.gas.monUsd}`);
  });

  it("weekend gaps", () => {
    expect(gaps).toMatch(new RegExp(String.raw`\| NVDA \|[^\n]*\| ${facts.weekend.nvdaMondaysGappedPct}% \|`));
    expect(gaps).toMatch(new RegExp(String.raw`\| MSTR \|[^\n]*\| ${facts.weekend.mstrMondaysGappedPct}% \|`));
  });

  it("Chainlink CRE cadence and threshold", () => {
    expect(audit.schedule).toBe(`*/${facts.cre.auditEverySec} * * * * *`);
    expect(audit.maxDeviationBps).toBe(facts.cre.haltAboveBps);
    expect(halts.schedule).toBe("0 * * * * *");
    const sentinel = JSON.parse(repo("cre/unison/workflows/sentinel/config.production.json"));
    expect(sentinel.schedule).toBe(`*/${facts.sentinel.everySec} * * * * *`);
    expect(sentinel.maxDeviationBps).toBe(facts.sentinel.haltAboveBps);
    expect(sentinel.maxSilentSec).toBe(facts.sentinel.silentSec);
    expect(sentinel.causalReference).toBe(JSON.parse(repo("deployments/monad-mainnet.json")).causalReference);
  });

  it("the sniper replayed on both rules, at its live settings", () => {
    const doc = repo("docs/evidence/challenge.md");
    const k = facts.challenge;
    const bp = (x: number) => `${x < 0 ? "−" : "+"}${Math.abs(x).toFixed(1)}`;
    expect(doc).toContain(`${n(k.trades)} trades`);
    expect(doc).toContain(`${n(k.rounds)} rounds`);
    // the live settings' row, in bold: threshold, gap, then the control's and Unison's cells in the table's order
    const row = doc.split("\n").find((l) => l.startsWith(`| **${k.thresholdBps} bp** | **${k.gapMin} min** |`));
    const cells = row?.split("|").map((c) => c.trim().replace(/\*\*/g, ""));
    expect(cells?.[5]).toBe(bp(k.oldRule.edgeBps));
    expect(cells?.[7]).toBe(`${k.oldRule.winsPct}%`);
    expect(cells?.[8]).toBe(`${k.oldRule.qualifiesH} h`);
    expect(cells?.[10]).toBe(bp(k.causal.edgeBps));
    expect(cells?.[13]).toBe(bp(k.causal.bestPrefixBps));
    // the bot runs at the settings the page quotes
    const bot = repo("services/adversary/src/main.ts");
    expect(bot).toContain(`env("THRESHOLD_BPS", "${k.thresholdBps}")`);
    expect(bot).toContain(`env("MIN_GAP_SEC", "${k.gapMin * 60}")`);
  });

  it("the causal clock: waits and the old rule's gap, from Chainlink's history", () => {
    const causal = repo("docs/evidence/causal.md");
    const k = facts.causal;
    expect(causal).toMatch(new RegExp(String.raw`WMON/AUSD \| [^\n]*\| \*\*${k.wait["WMON/AUSD"]!.p50}\*\* \| ${k.wait["WMON/AUSD"]!.p90} \|`));
    expect(causal).toMatch(new RegExp(String.raw`in US market hours \| aNVDA/AUSD \|[^\n]*\*\*${k.wait["aNVDA/AUSD"]!.p50}\*\* \| ${k.wait["aNVDA/AUSD"]!.p90} \|`));
    expect(causal).toContain(`${k.wait["aNVDA/AUSD"]!.offHours}`);
    expect(causal).toContain(`over ${k.oldRuleGap.overBps} bp (WMON vault 20 bp + fee 3 bp): **${k.oldRuleGap.pctOfRounds}% of rounds, ${k.oldRuleGap.perHour} an hour**`);
    expect(causal).toContain(`${n(k.roundsChecked)} rounds`);
    expect(causal).toContain(`typically ${k.landsAfterSec} s before`);
    const cfg = JSON.parse(repo("deploy/monad-mainnet-causal.json"));
    expect(cfg.skewSec).toBe(k.skewSec);
  });

  it("the challenge's final result, as the record states it", () => {
    const doc = repo("docs/evidence/challenge.md");
    const f = facts.challenge.final;
    const bp = (x: number) => `${x < 0 ? "−" : "+"}${Math.abs(x).toFixed(2)} bp`;
    expect(doc).toContain(`| Our sniper's counted fills | ${f.unison.fills} | ${f.control.fills} |`);
    // the edges' row: Unison's cell, then the control's
    const edges = doc.split("\n").find((l) => l.startsWith("| Its edge after fees"))?.split("|").map((c) => c.trim());
    expect(edges?.[2]?.startsWith(`${bp(f.unison.edgeBps)} (`)).toBe(true);
    expect(edges?.[3]?.startsWith(`${bp(f.control.edgeBps)} (`)).toBe(true);
    expect(doc).toContain(`| The pot | ${f.unison.potAusd} AUSD, never claimed | ${f.control.potAusd} AUSD, paid to the sniper`);
    expect(f.unison.paid).toBe(false);
    expect(f.control.paid).toBe(true);
    expect(doc).toContain(f.control.claimTx);
    // the film and the cards read the same result
    const live = JSON.parse(repo("video/src/data/challenge-live.json"));
    expect(live.unison).toMatchObject({ fills: f.unison.fills, bps: f.unison.edgeBps, paid: false, pot: f.unison.potAusd });
    expect(live.control).toMatchObject({ fills: f.control.fills, bps: f.control.edgeBps, paid: true, claimTx: f.control.claimTx });
    expect(live.asOf.slice(0, 10)).toBe(f.scoredAt);
  });

  it("the beta, start to finish", () => {
    const doc = repo("docs/evidence/mainnet.md");
    const b = facts.beta;
    expect(doc).toContain(`The mainnet beta ran from ${b.from} to ${b.to}.`);
    expect(doc).toContain(`| Fills | ${b.fills}, all the team's`);
    expect(doc).toContain(`| Outside traders | ${b.outsideTraders} |`);
  });

  it("calendar arithmetic", () => {
    expect((3_600_000 / facts.beatMs)).toBe(facts.batchesPerHour);
    expect(facts.hours.regularPerWeek).toBe(6.5 * 5);
  });

  it("UnisonHook: the settings the site states are the fork tests'", () => {
    const t = repo("contracts/test/fork/UnisonHookFork.t.sol");
    const h = hookFacts.hook;
    // pips are hundredths of a basis point: 1e6 = 100%
    expect(t).toContain(`c.baseFee = ${Math.round(h.baseFeePct * 1e4)};`);
    expect(t).toContain(`c.allowance = ${Math.round(h.allowancePct * 1e4)};`);
    expect(t).toContain(`c.maxAge = ${h.frozenAfterMin * 60};`);
    expect(t).toContain(`c.bandFloorBps = ${Math.round(h.band.floorPct * 100)};`);
    expect(t).toContain(`c.bandCapBps = ${Math.round(h.band.capPct * 100)};`);
    expect(t).toContain(`c.bandHorizon = ${h.band.horizonH * 3600};`);
  });

  it("UnisonHook: what the fork tests measured, as HOOK.md states it", () => {
    const doc = repo("docs/HOOK.md");
    const h = hookFacts.hook;
    const cents = (x: number) => `$${x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    expect(doc).toContain(`| Closing the worst gap: pool $${h.worstGap.pool}, feed $${h.worstGap.feed} | ${cents(h.worstGap.plainUsd)} | ${cents(h.worstGap.hookedUsd)} |`);
    expect(doc).toContain(`| 23 Nov replay, valued at the print each swap could see | ${cents(h.replay.atSeen.plainUsd)} | ${cents(h.replay.atSeen.hookedUsd)} |`);
    expect(doc).toContain(`| 23 Nov replay, valued at the next print | ${cents(h.replay.atNext.plainUsd)} | ${cents(h.replay.atNext.hookedUsd)} |`);
    expect(doc).toContain(`Chainlink's ${h.replay.prints} prints`);
    expect(doc).toContain(`Chainlink's ${h.replay.prints} prints from ${h.replay.fromEt} to ${h.replay.toEt} ET`);
    expect(doc).toContain(`liquidity on 23 November: ${h.fork.liquidity}, unchanged through all ${h.fork.realSwaps} swaps`);
    expect(doc).toContain(`It took ${h.replay.hookedSwaps} swaps on the hooked pool`);
    expect(doc).toContain(`within ${h.replay.trackPct}% of the feed`);
    expect(doc).toContain(`$${n(h.replay.betweenPrintsUsd)} of $${n(Math.round(h.replay.atNext.hookedUsd))}`);
    expect(doc).toContain(`allowance (${h.allowancePct}% here)`);
    expect(doc).toContain(`base fee (${h.baseFeePct}%, the real pool's fee)`);
    expect(doc).toContain(`no print for ${h.frozenAfterMin} minutes`);
    expect(doc).toContain(`from ${h.band.floorPct}% up to ${h.band.capPct}% after ${h.band.horizonH} hours`);
    const w = h.weekends;
    expect(doc).toContain(`${n(w.swapsUnderBand)} swaps came while the band applied`);
    expect(doc).toContain(
      `refused ${w.refused} of them (${w.refusedPct}%): ${w.refusedByWeekend[0]} on #1's weekend, none on #2's, ${w.refusedByWeekend[2]} on #3's`,
    );
    expect(doc).toContain(`${w.overshootPct.toFixed(2)}% above the frozen print`);
    expect(doc).toContain(`${w.bandThenPct}% wide`);
    expect(w.refusedByWeekend[1]).toBe(0);
    expect(w.refusedByWeekend.reduce<number>((a, b) => a + b, 0)).toBe(w.refused);
    expect(Math.round((w.refused / w.swapsUnderBand) * 1000) / 10).toBe(w.refusedPct);
  });

  it("the Monday Gap: each weekend's totals, in its report and in the chart data", () => {
    const docs = ["docs/evidence/monday-gap.md", "docs/evidence/monday-gap-2.md", "docs/evidence/monday-gap-3.md"];
    const signed = (x: number) => `${x < 0 ? "−" : "+"}$${n(Math.abs(x))}`;
    let underBand = 0;
    for (const g of hookFacts.mondayGap) {
      const doc = repo(docs[g.n - 1]!);
      expect(doc, `#${g.n}`).toContain(
        `| **Friday's close to Monday's open** | **${n(g.swaps)}** | **$${n(g.volumeUsd)}** | **$${n(g.feesUsd)}** | **${signed(g.atNextUsd)}** | **${signed(g.atOpenUsd)}** |`,
      );
      expect(doc, `#${g.n}`).toContain(`feed frozen for ${g.frozenH.toFixed(1)} h`);
      // the chart data comes from the same script and run
      const data = JSON.parse(repo(`apps/web/lib/content/research/monday-gap-${g.n}.json`));
      expect(data.beforeOpen, `#${g.n}`).toMatchObject({ swaps: g.swaps, volumeUsd: g.volumeUsd, feesUsd: g.feesUsd, atNextUsd: g.atNextUsd, atOpenUsd: g.atOpenUsd });
      expect(data.freeze.hours, `#${g.n}`).toBe(g.frozenH);
      expect(data.window.from.slice(0, 10), `#${g.n}`).toBe(g.from);
      expect(data.window.to.slice(0, 10), `#${g.n}`).toBe(g.to);
      expect(data.band.refused, `#${g.n}`).toBe(hookFacts.hook.weekends.refusedByWeekend[g.n - 1]);
      underBand += data.band.swapsUnderBand;
    }
    expect(underBand).toBe(hookFacts.hook.weekends.swapsUnderBand);
    const third = JSON.parse(repo("apps/web/lib/content/research/monday-gap-3.json"));
    expect(third.band.furthest.lag * 100).toBeCloseTo(hookFacts.hook.weekends.overshootPct, 2);
    expect(third.band.furthest.band * 100).toBeCloseTo(hookFacts.hook.weekends.bandThenPct, 2);

    // #1's jump, as its report states it and its data holds it
    const j = hookFacts.mondayGap[0]!.jump!;
    const one = repo(docs[0]!);
    expect(one).toContain(`by as much as ${Math.abs(j.lagPct)}% ($${j.pool} against $${j.feed}`);
    expect(one).toContain(`Those ${j.swaps} swaps cost the liquidity providers $${n(-j.atNextUsd)} at the next print`);
    expect(one).toContain(`$${n(-j.visibleUsd)} of it`);
    expect(one).toContain(`(+${j.movePct}%)`);
    const data = JSON.parse(repo("apps/web/lib/content/research/monday-gap-1.json"));
    expect(data.jump).toMatchObject({ minutes: j.minutes, swaps: j.swaps, atNextUsd: j.atNextUsd, atLatestUsd: j.visibleUsd, worstPool: j.pool, worstFeed: j.feed });
    expect(data.jump.worstLag * 100).toBeCloseTo(j.lagPct, 2);
    // the jump's 11 minutes are drawn in full
    expect(data.zoom.feed.length).toBeGreaterThan(30);
  });

  it("the Monday Gap pages: each report's phase table, row for row as its doc prints it", () => {
    const docs = ["docs/evidence/monday-gap.md", "docs/evidence/monday-gap-2.md", "docs/evidence/monday-gap-3.md"];
    for (const g of hookFacts.mondayGap) {
      const doc = repo(docs[g.n - 1]!);
      const run = gapRun(g.n)!;
      const rows = phaseRows(run, !!g.jump);
      expect(rows.length, `#${g.n}`).toBe(g.jump ? 5 : 3);
      for (const r of rows) {
        const p = r.phase;
        expect(doc, `#${g.n} ${r.when}`).toContain(
          `| ${r.when}, ${r.what} | ${count(p.swaps)} | ${dollars(p.volumeUsd)} | ${dollars(p.feesUsd)} | ${signedDollars(p.atNextUsd)} | ${signedDollars(p.atOpenUsd)} |`,
        );
      }
      // what the report page says of the freeze
      expect(doc, `#${g.n}`).toContain(`froze at $${run.freeze.feedFroze.toFixed(2)} on Friday at ${etTime(run.freeze.from)} ET`);
      expect(doc, `#${g.n}`).toContain(`was $${run.freeze.poolBeforeReopen!.toFixed(2)}, ${away(run.freeze.poolBeforeReopen!, run.freeze.feedReopened)} away`);
    }
  });

  it("the night cadence is the contract's", () => {
    // UnisonExchange's default discovery cadence, and every market the site lists uses it
    expect(repo("contracts/src/core/UnisonExchange.sol")).toMatch(new RegExp(`g\\.discCadence = ${facts.discoveryBlocks};`));
    for (const m of MARKETS) expect(m.regime.discCadence, m.ticker).toBe(facts.discoveryBlocks);
  });
});
