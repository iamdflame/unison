#!/usr/bin/env node
/**
 * The Monday Gap: what a weekend and its reopening cost the liquidity in a tokenized-stock pool on Monad, read from
 * the chain alone.
 *
 *   node apps/web/scripts/research/monday-gap.mjs [--from 2026-11-20T21:00:00Z] [--to 2026-11-23T18:00:00Z]
 *        [--open 2026-11-23T14:30:00Z] [--rpc URL] [--out run.json] [--in run.json] [--card card.json]
 *
 * For every swap in the Uniswap v4 wNVDAx/USDC pool between Friday's close and Monday, it takes the liquidity
 * providers' side (the opposite of the swapper's delta) and values it two ways:
 *
 *  - at Chainlink's NEXT print after the swap: what the swapper knew that the pool's price didn't yet show. This is
 *    the loss a better pricing rule can prevent; it is also how Unison prices every auction (the first observation
 *    after the seal).
 *  - at the first print after Monday's regular open: the total, which adds the plain cost of having sold stock
 *    before it rose. No pricing rule prevents that part.
 *
 * Fees are inside the swap amounts, so both are net of fees. The weekend freeze is found from the feed itself (its
 * longest silence), and "the jump" is the run of swaps that left the pool more than 1% away from the feed's latest
 * print, through the swap that brought it back.
 *
 * Read-only: it sends nothing. --out saves every swap and round; --in re-analyses a saved run without the chain (in
 * the run's own window unless --from, --to or --open say otherwise); --card writes the small summary the video card
 * draws (video/src/data/monday-gap-nvda.json); --web writes what the website draws for one report
 * (apps/web/lib/content/research/monday-gap-<n>.json): the whole window in 5-minute steps, the jump in full, the
 * phases and the lags.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createPublicClient, erc20Abi, fallback, http, parseAbi, parseAbiItem } from "viem";

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : d;
};
const RPC = opt("--rpc", process.env.RPC_URL ?? "https://rpc.monad.xyz");
let FROM = Date.parse(opt("--from", "2026-11-20T21:00:00Z")) / 1000; // Fri 16:00 ET, the close
let TO = Date.parse(opt("--to", "2026-11-23T18:00:00Z")) / 1000; // Mon 13:00 ET
let OPEN = Date.parse(opt("--open", "2026-11-23T14:30:00Z")) / 1000; // Mon 09:30 ET, the regular open
const OUT = opt("--out", null);
const IN = opt("--in", null);
const CARD = opt("--card", null);
const WEB = opt("--web", null);
const LAG = 0.01; // "behind the feed" means more than 1% away from its latest print

// From Backed's public API and GeckoTerminal (read 26 Nov 2026)
const POOL_MANAGER = "0x188d586ddcf52439676ca21a244753fa19f9ea8e";
const POOL_ID = opt("--pool", "0xfec2b24da703c99e209abd38a9d473f85ecde77bca61d9e99129bfd1fd088a88");
const USDC = "0x754704bc059f8c67012fed69bc8a327a5aafb603";
const STOCK = opt("--token", "0xa8ddb5cd96b5222afe198316e9a57caa642850d5"); // wNVDAx
const FEED = opt("--feed", "0x03ffa4673c060339E6a8E5Ba1a12B3301c966bf0"); // Chainlink wNVDAx-USD, 24/5
const usdcIs0 = USDC.toLowerCase() < STOCK.toLowerCase(); // v4 sorts the pair by address

const iso = (t) => new Date(t * 1000).toISOString().replace(".000Z", "Z");
const usd = (v) => `${v < 0 ? "-" : "+"}$${Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

async function measure() {
  // Public endpoints fail now and then (a Cloudflare 520 stopped the first run): each call falls through to the next
  const RPCS = [RPC, "https://rpc-mainnet.monadinfra.com", "https://rpc.ankr.com/monad_mainnet", "https://monad-mainnet.drpc.org"].filter((u, i, a) => a.indexOf(u) === i);
  const client = createPublicClient({ transport: fallback(RPCS.map((u) => http(u, { retryCount: 3, retryDelay: 400, timeout: 30_000 }))) });
  /** One more layer of patience on top of the fallback: a whole round of endpoints can fail together (a DNS fault
   *  ended an 8-hour run on 11 Dec), so the wait doubles each try, up to 30 s. */
  async function patient(fn, tries = 10) {
    for (let i = 1; ; i++) {
      try {
        return await fn();
      } catch (e) {
        if (i >= tries) throw e;
        await new Promise((r) => setTimeout(r, Math.min(30_000, 1000 * 2 ** (i - 1))));
      }
    }
  }
  const swapEvent = parseAbiItem(
    "event Swap(bytes32 indexed id, address indexed sender, int128 amount0, int128 amount1, uint160 sqrtPriceX96, uint128 liquidity, int24 tick, uint24 fee)",
  );
  const feedAbi = parseAbi([
    "function latestRoundData() view returns (uint80, int256, uint256, uint256, uint80)",
    "function getRoundData(uint80) view returns (uint80, int256, uint256, uint256, uint80)",
    "function decimals() view returns (uint8)",
  ]);

  const blockTime = new Map();
  async function timeOf(n) {
    if (!blockTime.has(n)) blockTime.set(n, Number((await patient(() => client.getBlock({ blockNumber: n }))).timestamp));
    return blockTime.get(n);
  }
  /** The first block at or after a unix time. */
  async function blockAt(t) {
    let lo = 1n;
    let hi = await client.getBlockNumber();
    while (lo < hi) {
      const mid = (lo + hi) / 2n;
      if ((await timeOf(mid)) < t) lo = mid + 1n;
      else hi = mid;
    }
    return lo;
  }

  const [usdcDec, stockDec, feedDec] = await Promise.all([
    client.readContract({ address: USDC, abi: erc20Abi, functionName: "decimals" }).then(Number),
    client.readContract({ address: STOCK, abi: erc20Abi, functionName: "decimals" }).then(Number),
    client.readContract({ address: FEED, abi: feedAbi, functionName: "decimals" }).then(Number),
  ]);

  // Chainlink's rounds over the window. Round ids run 1, 2, 3… inside a phase (the high 16 bits), so the first round
  // of the window is found by binary search, then the window is read forward in parallel batches
  const roundAt = (rid) => patient(() => client.readContract({ address: FEED, abi: feedAbi, functionName: "getRoundData", args: [rid] }));
  const [latestId] = await client.readContract({ address: FEED, abi: feedAbi, functionName: "latestRoundData" });
  const phase = latestId >> 64n;
  const idOf = (n) => (phase << 64n) | n;
  const START = FROM - 6 * 3600;
  let lo = 1n;
  let hi = latestId & 0xffffffffffffffffn;
  if (Number((await roundAt(idOf(lo)))[2]) > START) throw new Error("the feed's current phase starts inside the window; this script reads one phase only");
  while (lo < hi) {
    const mid = (lo + hi + 1n) / 2n;
    if (Number((await roundAt(idOf(mid)))[2]) <= START) lo = mid;
    else hi = mid - 1n;
  }
  const rounds = [];
  const lastAgg = latestId & 0xffffffffffffffffn;
  for (let n = lo, done = false; n <= lastAgg && !done; n += 25n) {
    const ids = [];
    for (let k = n; k < n + 25n && k <= lastAgg; k++) ids.push(idOf(k));
    for (const [id, answer, startedAt, updatedAt] of await Promise.all(ids.map(roundAt))) {
      if (Number(startedAt) > TO + 3600) {
        done = true;
        break;
      }
      rounds.push({ round: id.toString(), price: Number(answer) / 10 ** feedDec, observedAt: Number(startedAt), landedAt: Number(updatedAt) });
    }
  }
  console.log(`${rounds.length} Chainlink rounds`);

  // The pool's swaps
  const fromBlock = await blockAt(FROM);
  const toBlock = await blockAt(TO);
  console.log(`window ${iso(FROM)} → ${iso(TO)}: blocks ${fromBlock}–${toBlock}`);
  const logs = [];
  let step = 1000n;
  let faults = 0;
  for (let b = fromBlock; b <= toBlock; ) {
    const end = b + step - 1n < toBlock ? b + step - 1n : toBlock;
    try {
      const got = await patient(() => client.getLogs({ address: POOL_MANAGER, event: swapEvent, args: { id: POOL_ID }, fromBlock: b, toBlock: end }), 3);
      logs.push(...got);
      b = end + 1n;
      faults = 0;
    } catch (e) {
      if (step > 100n) step = step / 2n < 100n ? 100n : step / 2n; // the public endpoint caps the range; narrow and retry
      else if (++faults > 10) throw e;
      else await new Promise((r) => setTimeout(r, 15_000)); // already at the floor, so it's the network: wait it out
    }
  }
  console.log(`${logs.length} swaps`);

  // sqrtPriceX96² is raw currency1 per raw currency0; turn it into USDC per share
  const Q96 = 2n ** 96n;
  const priceOf = (sqrtP) => {
    const p = Number(sqrtP) / Number(Q96);
    return usdcIs0 ? 1 / (p * p * 10 ** (usdcDec - stockDec)) : p * p * 10 ** (stockDec - usdcDec);
  };
  // Which way does the event count? When the share price rises, someone paid USDC; if that USDC amount is negative,
  // the event reports the swapper's side.
  let agree = 0;
  let disagree = 0;
  let prev = null;
  for (const l of logs) {
    const px = priceOf(l.args.sqrtPriceX96);
    const usdcAmt = usdcIs0 ? l.args.amount0 : l.args.amount1;
    if (prev !== null && px !== prev) {
      if ((px > prev) === (usdcAmt < 0n)) agree++;
      else disagree++;
    }
    prev = px;
  }
  const swapperSide = agree >= disagree;
  console.log(`sign check: ${agree} swaps fit "amounts are the swapper's side", ${disagree} don't`);

  const swaps = [];
  for (const l of logs) {
    const s = swapperSide ? -1 : 1; // flip the swapper's side to the LPs'
    const [aU, aS] = usdcIs0 ? [l.args.amount0, l.args.amount1] : [l.args.amount1, l.args.amount0];
    swaps.push({
      // Monad's endpoints return each log's block time; ask for the block only when one doesn't
      t: l.blockTimestamp != null ? Number(l.blockTimestamp) : await timeOf(l.blockNumber),
      block: Number(l.blockNumber),
      tx: l.transactionHash,
      lpUsdc: (s * Number(aU)) / 10 ** usdcDec, // the LPs' USDC change
      lpNvda: (s * Number(aS)) / 10 ** stockDec, // the LPs' share change (named for the first pool measured)
      poolPrice: priceOf(l.args.sqrtPriceX96),
      fee: l.args.fee, // hundredths of a basis point: 100 = 0.01%
    });
  }
  return {
    pool: { manager: POOL_MANAGER, id: POOL_ID, usdc: USDC, stock: STOCK, feed: FEED },
    window: { from: iso(FROM), to: iso(TO), open: iso(OPEN), blocks: [Number(fromBlock), Number(toBlock)] },
    signCheck: { agree, disagree, swapperSide },
    chainlinkRounds: rounds.map((r) => ({ ...r, observedAtIso: iso(r.observedAt) })),
    swaps,
  };
}

/** Both valuations, the freeze, the jump and the phases, from a measured run. */
function analyse(run) {
  const rounds = run.chainlinkRounds;
  const swaps = run.swaps;
  const openRef = rounds.find((r) => r.observedAt >= OPEN);
  if (!openRef) throw new Error("no Chainlink print after the open inside the window: widen --to");

  // the weekend freeze: the feed's longest silence
  let freeze = null;
  for (let i = 1; i < rounds.length; i++) {
    const gap = rounds[i].observedAt - rounds[i - 1].observedAt;
    if (!freeze || gap > freeze.seconds) freeze = { last: rounds[i - 1], first: rounds[i], seconds: gap };
  }

  // each swap: its value at the next print and at the open, and how far the pool sat from the feed's latest print
  let next = 0;
  let last = -1;
  const fees = { known: 0, assumed: 0 };
  for (const s of swaps) {
    while (next < rounds.length && rounds[next].observedAt <= s.t) next++;
    while (last + 1 < rounds.length && rounds[last + 1].observedAt <= s.t) last++;
    s.atNext = next < rounds.length ? s.lpUsdc + s.lpNvda * rounds[next].price : null;
    s.atOpen = s.lpUsdc + s.lpNvda * openRef.price;
    s.feedPrice = last >= 0 ? rounds[last].price : null;
    s.printLanded = last >= 0 ? rounds[last].landedAt : null;
    s.lag = s.feedPrice ? s.poolPrice / s.feedPrice - 1 : null;
    // valued at the latest print the swap could see: the part of the loss a rule reading the live feed can charge for
    s.atLatest = s.feedPrice ? s.lpUsdc + s.lpNvda * s.feedPrice : null;
    // older saved runs lack the fee field; every swap sampled from this pool paid 100 (0.01%)
    const pips = s.fee ?? Number(opt("--fee", 100));
    fees[s.fee === undefined ? "assumed" : "known"]++;
    s.feeUsd = (Math.abs(s.lpUsdc) * pips) / 1e6;
  }

  // the jump: after the freeze, before the open, the run of swaps that left the pool more than 1% from the feed,
  // through the swap that brought it back; the costliest run if there are several
  let jump = null;
  let open = null;
  const live = swaps.filter((s) => s.t > freeze.first.observedAt && s.t < OPEN && s.lag !== null);
  for (let i = 0; i < live.length; i++) {
    const s = live[i];
    if (Math.abs(s.lag) > LAG) {
      if (!open) open = { from: i };
    } else if (open) {
      const run = live.slice(open.from, i + 1);
      const loss = run.reduce((a, r) => a + (r.atNext ?? 0), 0);
      if (!jump || loss < jump.loss) jump = { run, loss };
      open = null;
    }
  }

  const sum = (rows) => ({
    swaps: rows.length,
    volumeUsd: rows.reduce((a, r) => a + Math.abs(r.lpUsdc), 0),
    feesUsd: rows.reduce((a, r) => a + r.feeUsd, 0),
    atLatestUsd: rows.reduce((a, r) => a + (r.atLatest ?? 0), 0),
    atNextUsd: rows.reduce((a, r) => a + (r.atNext ?? 0), 0),
    atOpenUsd: rows.reduce((a, r) => a + r.atOpen, 0),
    lpNetShares: rows.reduce((a, r) => a + r.lpNvda, 0),
  });
  const j0 = jump ? jump.run[0].t : OPEN;
  const j1 = jump ? jump.run.at(-1).t : OPEN;
  // the jump is cut by position, not by time: block timestamps are whole seconds and several blocks share one
  const i0 = jump ? swaps.indexOf(jump.run[0]) : Infinity;
  const i1 = jump ? swaps.indexOf(jump.run.at(-1)) : Infinity;
  const cut = [
    ["after the close, feed still printing", FROM, freeze.last.observedAt, (s) => s.t >= FROM && s.t < freeze.last.observedAt],
    ["weekend, feed frozen", freeze.last.observedAt, freeze.first.observedAt, (s) => s.t >= freeze.last.observedAt && s.t < freeze.first.observedAt],
    ["feed back, before the jump", freeze.first.observedAt, j0, (s, i) => s.t >= freeze.first.observedAt && i < i0 && s.t < OPEN],
    ["the jump", j0, j1, (s, i) => i >= i0 && i <= i1],
    ["after the jump, before the open", j1, OPEN, (s, i) => i > i1 && s.t < OPEN],
    ["after the open", OPEN, TO, (s) => s.t >= OPEN],
  ];
  const phases = cut.map(([name, a, b, keep]) => ({ name, from: iso(a), to: iso(b), ...sum(swaps.filter(keep)) }));

  // how far the pool sat from the feed: from its latest print while it printed (Friday after the close; Sunday's
  // reopen to the open), and from the frozen print while it was frozen. "Runs" counts separate stretches past 1%.
  const lagOf = (rows) => {
    if (!rows.length) return null;
    const far = rows.reduce((w, s) => (Math.abs(s.lag) > Math.abs(w.lag) ? s : w));
    const over = rows.filter((s) => Math.abs(s.lag) > LAG);
    let runs = 0;
    let inside = false;
    for (const s of rows) {
      const o = Math.abs(s.lag) > LAG;
      if (o && !inside) runs++;
      inside = o;
    }
    return {
      swaps: rows.length,
      furthest: far.lag,
      furthestAt: iso(far.t),
      pool: far.poolPrice,
      feed: far.feedPrice,
      pastLag: over.length,
      runs,
      firstPast: over.length ? iso(over[0].t) : null,
      lastPast: over.length ? iso(over.at(-1).t) : null,
    };
  };
  const seen = swaps.filter((s) => s.lag !== null);
  const lags = {
    afterClose: lagOf(seen.filter((s) => s.t >= FROM && s.t < freeze.last.observedAt)),
    frozen: lagOf(seen.filter((s) => s.t >= freeze.last.observedAt && s.t < freeze.first.observedAt)),
    reopened: lagOf(seen.filter((s) => s.t >= freeze.first.observedAt && s.t < OPEN)),
  };

  // UnisonHook's rule 2 held against the pool's own path, swap by swap. Once the last print is older than maxAge, no
  // swap may leave the pool outside cap·√(min(age, horizon)/horizon) of it (at least the floor), unless it moves the
  // pool back toward it. NVDA's settings as the fork tests set them (contracts/test/fork/UnisonHookFork.t.sol). This
  // counts what the rule would have refused on the path that happened; it doesn't model the path the hook would cause.
  const BAND = { maxAge: 3900, floorBps: 100, capBps: 726, horizon: 172_800 };
  const bandAt = (age) => Math.max(BAND.floorBps, BAND.capBps * Math.sqrt(Math.min(age, BAND.horizon) / BAND.horizon)) / 1e4;
  let prev = null;
  const held = [];
  for (const s of seen) {
    const age = s.t - s.printLanded;
    if (age > BAND.maxAge) {
      const w = bandAt(age);
      const before = prev && prev.feedPrice === s.feedPrice ? Math.abs(prev.lag) : 0;
      held.push({ s, w, refused: Math.abs(s.lag) > w && Math.abs(s.lag) > before });
    }
    prev = s;
  }
  const refused = held.filter((h) => h.refused);
  const most = refused.reduce((m, h) => (!m || Math.abs(h.s.lag) - h.w > Math.abs(m.s.lag) - m.w ? h : m), null);
  const band = {
    settings: BAND,
    swapsUnderBand: held.length,
    refused: refused.length,
    refusedVolumeUsd: refused.reduce((x, h) => x + Math.abs(h.s.lpUsdc), 0),
    furthest: most && { at: iso(most.s.t), lag: most.s.lag, band: most.w, beyond: Math.abs(most.s.lag) - most.w, ageHours: (most.s.t - most.s.printLanded) / 3600 },
  };
  const worst = jump ? jump.run.reduce((w, s) => (Math.abs(s.lag) > Math.abs(w.lag) ? s : w)) : null;
  const before = swaps.filter((s) => s.t < OPEN);
  const lastBeforeReopen = [...swaps].reverse().find((s) => s.t < freeze.first.observedAt);

  return {
    reference: { what: "Chainlink, first print at or after the regular open", price: openRef.price, observedAt: openRef.observedAtIso },
    freeze: {
      from: freeze.last.observedAtIso,
      to: freeze.first.observedAtIso,
      hours: freeze.seconds / 3600,
      feedFroze: freeze.last.price,
      feedReopened: freeze.first.price,
      poolBeforeReopen: lastBeforeReopen?.poolPrice ?? null,
    },
    jump: jump && {
      from: iso(j0),
      to: iso(j1),
      minutes: (j1 - j0) / 60,
      swaps: jump.run.length,
      atNextUsd: jump.loss,
      atLatestUsd: jump.run.reduce((a, r) => a + (r.atLatest ?? 0), 0),
      worstLag: worst.lag,
      worstAt: iso(worst.t),
      worstPool: worst.poolPrice,
      worstFeed: worst.feedPrice,
    },
    beforeOpen: sum(before),
    phases,
    lags,
    band,
    fees,
  };
}

const run = IN ? JSON.parse(readFileSync(IN, "utf8")) : await measure();
if (IN) {
  // a saved run carries its own window: re-analyse it there unless a flag says otherwise
  if (!args.includes("--from")) FROM = Date.parse(run.window.from) / 1000;
  if (!args.includes("--to")) TO = Date.parse(run.window.to) / 1000;
  if (!args.includes("--open")) OPEN = Date.parse(run.window.open) / 1000;
}
const a = analyse(run);
if (OUT && !IN) writeFileSync(OUT, JSON.stringify({ ...run, analysis: a }, null, 2));

console.log(`\nsign check: ${run.signCheck.agree} agree, ${run.signCheck.disagree} disagree · ${run.swaps.length} swaps`);
console.log(`feed froze at $${a.freeze.feedFroze.toFixed(2)} (${a.freeze.from}) for ${a.freeze.hours.toFixed(1)} h; reopened at $${a.freeze.feedReopened.toFixed(2)} (${a.freeze.to}); the pool's last price before that $${a.freeze.poolBeforeReopen?.toFixed(2)}`);
console.log(`reference at the open: $${a.reference.price.toFixed(2)} (${a.reference.observedAt})\n`);
console.log(`${"phase".padEnd(38)} ${"swaps".padStart(6)} ${"volume".padStart(11)} ${"fees".padStart(7)} ${"at next print".padStart(14)} ${"at the open".padStart(12)}`);
for (const p of a.phases) console.log(`${p.name.padEnd(38)} ${String(p.swaps).padStart(6)} ${("$" + Math.round(p.volumeUsd).toLocaleString("en-US")).padStart(11)} ${("$" + Math.round(p.feesUsd)).padStart(7)} ${usd(p.atNextUsd).padStart(14)} ${usd(p.atOpenUsd).padStart(12)}`);
const b = a.beforeOpen;
console.log(`${"before the open".padEnd(38)} ${String(b.swaps).padStart(6)} ${("$" + Math.round(b.volumeUsd).toLocaleString("en-US")).padStart(11)} ${("$" + Math.round(b.feesUsd)).padStart(7)} ${usd(b.atNextUsd).padStart(14)} ${usd(b.atOpenUsd).padStart(12)}`);
if (a.jump) {
  const j = a.jump;
  console.log(`\nthe jump: ${j.from} → ${j.to} (${j.minutes.toFixed(1)} min, ${j.swaps} swaps): LPs ${usd(j.atNextUsd)} at the next print`);
  console.log(`  of which ${usd(j.atLatestUsd)} was the gap to the latest print each swap could see; ${usd(j.atNextUsd - j.atLatestUsd)} came from the next print moving further`);
  console.log(`worst: pool $${j.worstPool.toFixed(2)} vs feed $${j.worstFeed.toFixed(2)} (${(j.worstLag * 100).toFixed(2)}%) at ${j.worstAt}`);
}
if (a.fees.assumed) console.log(`fees: ${a.fees.assumed} swaps had no fee field in the saved run; counted at --fee ${opt("--fee", 100)} (0.01%)`);
const feePips = {};
for (const s of run.swaps) feePips[s.fee ?? "none"] = (feePips[s.fee ?? "none"] ?? 0) + 1;
console.log(`fee field: ${Object.entries(feePips).map(([k, v]) => `${v} swaps at ${k}`).join(", ")}`);
console.log("\nhow far the pool sat from the feed (latest print while it printed; the frozen print while frozen):");
for (const [name, x] of Object.entries(a.lags)) {
  if (!x) continue;
  const past = x.pastLag ? `${x.pastLag} swaps past 1% in ${x.runs} run${x.runs === 1 ? "" : "s"}, ${x.firstPast} to ${x.lastPast}` : "never past 1%";
  console.log(`  ${name.padEnd(11)} ${String(x.swaps).padStart(6)} swaps; furthest ${(x.furthest * 100).toFixed(2)}% at ${x.furthestAt} (pool $${x.pool.toFixed(2)}, feed $${x.feed.toFixed(2)}); ${past}`);
}
{
  const b = a.band;
  const f = b.furthest;
  console.log(
    `\nthe hook's frozen band against this path: ${b.swapsUnderBand} swaps while the print was over ${b.settings.maxAge} s old; it would have refused ${b.refused} ($${Math.round(b.refusedVolumeUsd).toLocaleString("en-US")})` +
      (f ? `; furthest past it ${(f.beyond * 100).toFixed(2)} points at ${f.at} (pool ${(f.lag * 100).toFixed(2)}% from the print, band ${(f.band * 100).toFixed(2)}% at ${f.ageHours.toFixed(1)} h)` : ""),
  );
}

if (WEB) {
  // what the website draws for one report: the window in 5-minute steps (the pool's last, lowest and highest price in
  // each, the feed's last print in each), the jump in full like the card, and the tables, rounded for the page
  const STEP = 300;
  const r2 = (x) => Math.round(x * 100) / 100;
  const pool = new Map();
  for (const s of run.swaps) {
    const k = Math.floor(s.t / STEP) * STEP;
    const b = pool.get(k);
    if (!b) pool.set(k, [k, s.poolPrice, s.poolPrice, s.poolPrice]);
    else {
      b[1] = s.poolPrice;
      b[2] = Math.min(b[2], s.poolPrice);
      b[3] = Math.max(b[3], s.poolPrice);
    }
  }
  const feed = new Map();
  for (const r of run.chainlinkRounds) if (r.observedAt >= FROM - 3600 && r.observedAt <= TO) feed.set(Math.floor(r.observedAt / STEP), [r.observedAt, r2(r.price)]);
  const money = (p) => ({
    swaps: p.swaps,
    volumeUsd: Math.round(p.volumeUsd),
    feesUsd: Math.round(p.feesUsd),
    atLatestUsd: Math.round(p.atLatestUsd),
    atNextUsd: Math.round(p.atNextUsd),
    atOpenUsd: Math.round(p.atOpenUsd),
    lpNetShares: r2(p.lpNetShares),
  });
  const j = a.jump;
  let zoom = null;
  if (j) {
    const c0 = Date.parse(j.from) / 1000 - 6 * 60;
    const c1 = Date.parse(j.to) / 1000 + 8 * 60;
    const zp = new Map();
    for (const s of run.swaps) if (s.t >= c0 && s.t <= c1) zp.set(Math.floor(s.t / 10), [s.t, r2(s.poolPrice)]);
    zoom = {
      from: c0,
      to: c1,
      feed: run.chainlinkRounds.filter((r) => r.observedAt >= c0 - 120 && r.observedAt <= c1).map((r) => [r.observedAt, r2(r.price)]),
      pool: [...zp.values()],
    };
  }
  const lag = (x) => x && { ...x, furthest: Math.round(x.furthest * 1e4) / 1e4, pool: r2(x.pool), feed: r2(x.feed) };
  writeFileSync(
    WEB,
    JSON.stringify({
      source: "apps/web/scripts/research/monday-gap.mjs",
      pool: run.pool,
      window: { from: iso(FROM), to: iso(TO), open: iso(OPEN), blocks: run.window.blocks },
      swaps: run.swaps.length,
      signCheck: run.signCheck,
      feePips,
      reference: { ...a.reference, price: r2(a.reference.price) },
      freeze: { ...a.freeze, hours: Math.round(a.freeze.hours * 10) / 10, feedFroze: r2(a.freeze.feedFroze), feedReopened: r2(a.freeze.feedReopened), poolBeforeReopen: a.freeze.poolBeforeReopen && r2(a.freeze.poolBeforeReopen) },
      jump: j && { ...j, minutes: Math.round(j.minutes * 10) / 10, atNextUsd: Math.round(j.atNextUsd), atLatestUsd: Math.round(j.atLatestUsd), worstLag: Math.round(j.worstLag * 1e4) / 1e4, worstPool: r2(j.worstPool), worstFeed: r2(j.worstFeed) },
      beforeOpen: money(a.beforeOpen),
      phases: a.phases.map((p) => ({ name: p.name, from: p.from, to: p.to, ...money(p) })),
      lags: { afterClose: lag(a.lags.afterClose), frozen: lag(a.lags.frozen), reopened: lag(a.lags.reopened) },
      band: {
        ...a.band,
        refusedVolumeUsd: Math.round(a.band.refusedVolumeUsd),
        furthest: a.band.furthest && {
          ...a.band.furthest,
          lag: Math.round(a.band.furthest.lag * 1e4) / 1e4,
          band: Math.round(a.band.furthest.band * 1e4) / 1e4,
          beyond: Math.round(a.band.furthest.beyond * 1e4) / 1e4,
          ageHours: Math.round(a.band.furthest.ageHours * 10) / 10,
        },
      },
      series: { step: STEP, pool: [...pool.values()].map(([t, l, lo, hi]) => [t, r2(l), r2(lo), r2(hi)]), feed: [...feed.values()] },
      zoom,
    }),
  );
  console.log(`web data → ${WEB}`);
}

if (CARD) {
  // what the card draws: the feed's prints and the pool's price (last swap in each 10 s) around the jump
  const j = a.jump;
  const c0 = Date.parse(j.from) / 1000 - 6 * 60;
  const c1 = Date.parse(j.to) / 1000 + 8 * 60;
  const feed = run.chainlinkRounds.filter((r) => r.observedAt >= c0 - 120 && r.observedAt <= c1).map((r) => [r.observedAt, +r.price.toFixed(2)]);
  const buckets = new Map();
  for (const s of run.swaps) if (s.t >= c0 && s.t <= c1) buckets.set(Math.floor(s.t / 10), [s.t, +s.poolPrice.toFixed(2)]);
  const quiet = a.phases.slice(0, 3);
  writeFileSync(
    CARD,
    JSON.stringify(
      {
        source: "apps/web/scripts/research/monday-gap.mjs",
        pool: "Uniswap v4 wNVDAx/USDC on Monad",
        feed: "Chainlink wNVDAx-USD on Monad",
        quiet: {
          from: quiet[0].from,
          to: quiet[2].to,
          hours: +((Date.parse(quiet[2].to) - Date.parse(quiet[0].from)) / 3.6e6).toFixed(1),
          swaps: quiet.reduce((x, p) => x + p.swaps, 0),
          atNextUsd: Math.round(quiet.reduce((x, p) => x + p.atNextUsd, 0)),
        },
        weekend: { ...a.freeze, swaps: a.phases[1].swaps, atNextUsd: Math.round(a.phases[1].atNextUsd) },
        jump: { ...j, atNextUsd: Math.round(j.atNextUsd), atLatestUsd: Math.round(j.atLatestUsd) },
        beforeOpen: { swaps: b.swaps, volumeUsd: Math.round(b.volumeUsd), feesUsd: Math.round(b.feesUsd), atNextUsd: Math.round(b.atNextUsd), atOpenUsd: Math.round(b.atOpenUsd) },
        series: { from: c0, to: c1, feed, pool: [...buckets.values()] },
      },
      null,
      1,
    ),
  );
  console.log(`card data → ${CARD}`);
}
