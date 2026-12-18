import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Code } from "@/components/code/Code";
import { BandChart } from "@/components/research/BandChart";
import { Hallmark } from "@/components/ui/Hallmark";
import { hookFacts } from "@/lib/content/hookFacts";
import { GAP_RUNS, gapRun } from "@/lib/content/research";
import { dollars, pct, price, spell } from "@/lib/content/research/display";
import { site } from "@/lib/content/site";

/**
 * UnisonHook's page: what docs/HOOK.md says, on the site. The two rules, who decides what, what the fork tests
 * measured, the limits and how to run it. Every number is hookFacts.hook's (test/facts.test.ts holds it to HOOK.md) or
 * computed from it; the band chart draws the published Monday Gap weekends.
 */
export const metadata: Metadata = {
  title: "UnisonHook",
  description: `A Uniswap v4 hook for tokenized-stock pools. While Chainlink's feed is live, the swap that closes a stale-price gap pays it to the liquidity providers; while it is frozen, the pool stays inside a band. Fork-tested on Monad's PoolManager. Not audited, not deployed.`,
  alternates: { canonical: "/hook" },
};

const SOURCE = `${site.repo}/blob/main/contracts/src/hooks/UnisonHook.sol`;
const TESTS = `${site.repo}/blob/main/contracts/test/fork/UnisonHookFork.t.sol`;
const RUN = `forge test --fork-url https://rpc.monad.xyz \\
  --match-contract UnisonHookForkTest -vv`;

const cents = (x: number) => `$${x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const A = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} className="text-accent underline decoration-line-strong underline-offset-4 hover-fine:decoration-current">
    {children}
  </a>
);

function Chapter({ id, title, lede, children }: { id: string; title: string; lede?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="mx-auto max-w-[1440px] scroll-mt-24 border-t border-line px-5 py-16 sm:px-8 lg:px-12 lg:py-24">
      <div className="grid grid-cols-1 gap-x-12 gap-y-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h2 id={id} className="text-display-m text-ink">
            {title}
          </h2>
          {lede && <div className="mt-5 leading-relaxed text-ink-2">{lede}</div>}
        </div>
        <div className="min-w-0 lg:col-span-8">{children}</div>
      </div>
    </section>
  );
}

const List = ({ children }: { children: ReactNode }) => <ul className="space-y-3 leading-relaxed text-ink-2 [&>li]:relative [&>li]:pl-5 [&>li]:before:absolute [&>li]:before:top-[0.7em] [&>li]:before:left-0 [&>li]:before:h-px [&>li]:before:w-2.5 [&>li]:before:bg-ink-3">{children}</ul>;

export default function HookPage() {
  const h = hookFacts.hook;
  const jump = hookFacts.mondayGap[0].jump!;
  const w = h.weekends;
  // rule 1 at the worst moment of 23 Nov: the fee that leaves whoever closes the gap only the allowance
  const ratio = h.worstGap.feed / h.worstGap.pool;
  const fee = 1 - (1 + h.allowancePct / 100) / ratio;
  const manager = gapRun(1)!.pool.manager;
  const runs = Object.keys(GAP_RUNS).map((k) => ({ n: Number(k), run: gapRun(Number(k))! }));

  return (
    <>
      <header className="mx-auto grid max-w-[1440px] gap-x-16 gap-y-14 px-5 pt-36 pb-16 sm:px-8 lg:grid-cols-12 lg:items-end lg:px-12 lg:pt-44 lg:pb-24">
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            <Hallmark>Fork-tested</Hallmark>
            <Hallmark>Not audited</Hallmark>
            <Hallmark>Not deployed</Hallmark>
          </div>
          <h1 className="text-display-xl mt-8 text-ink">A Uniswap v4 hook for tokenized-stock pools.</h1>
          <p className="text-lede mt-7 max-w-2xl text-ink-2">
            UnisonHook reads Chainlink&apos;s price for the stock. While the feed is live, the swap that closes a gap between the pool and the feed pays it to the
            liquidity providers. While the feed is frozen, the pool stays inside a band around the last print.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-3">
            <a href="#pilot" className="press rounded-[var(--radius-sm)] bg-ink px-6 py-3.5 text-[15px] font-semibold text-bg">
              Run a protected pool
            </a>
            <a href={SOURCE} className="press rounded-[var(--radius-sm)] px-6 py-3.5 text-[15px] font-semibold text-ink hairline">
              Read the contract
            </a>
          </div>
        </div>
        {/* the result, drawn to scale: the hooked pool's bar is the plain pool's, shrunk by what the hook kept */}
        <figure className="lg:col-span-5 lg:pb-2">
          <figcaption className="text-sm text-ink-3">
            On a fork of Monad, what closing 23 November&apos;s worst gap took from the LPs
          </figcaption>
          {(
            [
              ["A plain pool", h.worstGap.plainUsd, "bg-ink"],
              ["The same pool with UnisonHook", h.worstGap.hookedUsd, "bg-accent"],
            ] as const
          ).map(([label, usd, bar]) => (
            <div key={label} className="mt-7 border-t border-line pt-4">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-ink-2">{label}</span>
                <span className="numerals text-[clamp(36px,4.4vw,56px)] leading-none text-ink">{cents(usd)}</span>
              </div>
              <div className="mt-4 h-1.5 w-full rounded-full bg-sunken">
                <div className={`h-full min-w-1.5 rounded-full ${bar}`} style={{ width: `${(usd / h.worstGap.plainUsd) * 100}%` }} />
              </div>
            </div>
          ))}
          <p className="tnum mt-5 text-xs text-ink-3">
            Pool {price(h.worstGap.pool)} against Chainlink {price(h.worstGap.feed)}, {pct(1 - h.worstGap.pool / h.worstGap.feed)} behind. The real pool&apos;s
            liquidity; not audited, not deployed.
          </p>
        </figure>
      </header>

      <Chapter
        id="why"
        title="Why"
        lede={
          <>
            Measured swap by swap in <Link href="/research/monday-gap-1" className="text-accent underline decoration-line-strong underline-offset-4 hover-fine:decoration-current">the Monday Gap #1</Link>.
          </>
        }
      >
        <p className="text-lede max-w-3xl text-ink">
          On 23 November 2026, NVDA rose {jump.movePct}% in {spell(Math.round(jump.minutes))} minutes of pre-market trading. Monad&apos;s wNVDAx/USDC pool fell up to {pct(Math.abs(jump.lagPct) / 100)} behind
          Chainlink&apos;s feed, and its liquidity providers lost {dollars(jump.atNextUsd)}.
        </p>
        <p className="mt-6 max-w-3xl leading-relaxed text-ink-2">
          {dollars(jump.visibleUsd)} of it ({Math.round((jump.visibleUsd / jump.atNextUsd) * 100)}%) was a gap anyone could see on chain: the pool&apos;s price
          against Chainlink&apos;s latest print at the moment of each swap. That is the part rule 1 charges for. The rest came from the next print moving further.
        </p>
      </Chapter>

      <Chapter id="rule-1" title="Rule 1: the swap that closes a gap pays for it" lede="While the feed is live.">
        <List>
          <li>A swap that moves the pool toward Chainlink&apos;s latest print pays the gap as its LP fee.</li>
          <li>It pays the gap less a small allowance ({h.allowancePct}% here), so arbitrageurs still move the pool, in smaller steps.</li>
          <li>A swap the other way pays the base fee ({h.baseFeePct}%, the real pool&apos;s fee).</li>
          <li>The fee goes to the LPs in range, like any v4 LP fee. The hook holds no funds and takes no cut.</li>
        </List>
        <figure className="mt-10 rounded-[var(--radius-lg)] bg-raised p-6 shadow-sm hairline sm:p-8">
          <p className="text-xs text-ink-3">The fee solves</p>
          <p className="tnum mt-3 text-[clamp(20px,3vw,30px)] leading-tight text-ink">
            (hi ÷ lo) × (1 − fee) = 1 + allowance
          </p>
          <p className="mt-3 text-sm text-ink-3">where hi ÷ lo is the ratio between the pool&apos;s price and the feed&apos;s.</p>
          <div className="mt-8 grid gap-6 border-t border-line pt-6 sm:grid-cols-3">
            <div>
              <p className="text-xs text-ink-3">23 Nov, the worst moment</p>
              <p className="tnum mt-1 text-ink">
                Pool {price(h.worstGap.pool)}
                <br />
                Chainlink {price(h.worstGap.feed)}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-3">hi ÷ lo</p>
              <p className="numerals mt-1 text-[28px] leading-none text-ink">{ratio.toFixed(4)}</p>
            </div>
            <div>
              <p className="text-xs text-ink-3">A swap toward the feed pays</p>
              <p className="numerals mt-1 text-[28px] leading-none text-accent">{pct(fee)}</p>
            </div>
          </div>
          <figcaption className="mt-6 text-sm leading-relaxed text-ink-2">
            The buyer who closes that gap pays {pct(fee)} to the LPs, and keeps at most the {h.allowancePct}% allowance for moving the pool.
          </figcaption>
        </figure>
      </Chapter>

      <Chapter
        id="rule-2"
        title="Rule 2: a closed market's pool stays inside a band"
        lede={`While the feed is frozen: no print for ${h.frozenAfterMin} minutes, as on nights, weekends and holidays.`}
      >
        <List>
          <li>No swap can push the pool outside a band around the last print. A swap that moves it back toward the band is always allowed.</li>
          <li>
            The band widens with √(time since the last print), from {h.band.floorPct}% up to {h.band.capPct}% after {h.band.horizonH} hours. {h.band.capPct}% is
            NVDA&apos;s 99th-percentile weekend gap over five years.
          </li>
          <li>When the feed prints again, rule 1 prices the gap to the new print.</li>
        </List>
        <div className="mt-12">
          <BandChart runs={runs} />
        </div>
        <p className="mt-14 max-w-3xl leading-relaxed text-ink-2">
          <span className="font-semibold text-ink">Against three real weekends.</span> Held against the real pool&apos;s path swap by swap, {w.swapsUnderBand.toLocaleString("en-US")}{" "}
          swaps came while the band applied. It would have refused {w.refused} of them ({w.refusedPct}%): {w.refusedByWeekend[0]} on #1&apos;s weekend, none on
          #2&apos;s, {w.refusedByWeekend[2]} on #3&apos;s. The weekend market keeps trading, just not arbitrarily far from the last price. This counts refusals on
          the path that happened; it doesn&apos;t model the path the hook would cause.
        </p>
      </Chapter>

      <Chapter id="who" title="Who decides what">
        <List>
          <li>An admin lists each pool and its feed before the pool is created.</li>
          <li>A pool must use a dynamic fee and this hook.</li>
          <li>A feed that returns no usable answer stops the pool&apos;s swaps instead of letting it trade unprotected.</li>
        </List>
      </Chapter>

      <Chapter
        id="tests"
        title="What the tests show"
        lede={
          <>
            On Monad mainnet&apos;s own PoolManager, <code className="font-mono text-[13px]">{manager.slice(0, 6)}…{manager.slice(-5)}</code>, on a fork.
          </>
        }
      >
        <div className="overflow-hidden rounded-[var(--radius-lg)] bg-raised shadow-sm hairline">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">What the arbitrageur took from the LPs, on a plain pool and on the same pool with the hook</caption>
            <thead>
              <tr className="border-b border-line text-xs text-ink-3">
                <th scope="col" className="px-5 py-3.5 font-medium sm:px-6">
                  What the arbitrageur took from the LPs
                </th>
                <th scope="col" className="px-4 py-3.5 text-right font-medium">
                  Plain {h.baseFeePct}% pool
                </th>
                <th scope="col" className="px-5 py-3.5 text-right font-medium sm:px-6">
                  With the hook
                </th>
              </tr>
            </thead>
            <tbody>
              {[
                [`Closing the worst gap: pool ${price(h.worstGap.pool)}, feed ${price(h.worstGap.feed)}`, h.worstGap.plainUsd, h.worstGap.hookedUsd],
                ["23 Nov replay, valued at the print each swap could see", h.replay.atSeen.plainUsd, h.replay.atSeen.hookedUsd],
                ["23 Nov replay, valued at the next print", h.replay.atNext.plainUsd, h.replay.atNext.hookedUsd],
              ].map(([what, plain, hooked]) => (
                <tr key={what as string} className="border-b border-line last:border-0">
                  <th scope="row" className="px-5 py-4 font-normal text-ink-2 sm:px-6">
                    {what}
                  </th>
                  <td className="tnum px-4 py-4 text-right text-ink">{cents(plain as number)}</td>
                  <td className="tnum px-5 py-4 text-right font-semibold text-ink sm:px-6">{cents(hooked as number)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-10 grid gap-x-10 gap-y-6 leading-relaxed text-ink-2 md:grid-cols-2">
          <p>
            <span className="font-semibold text-ink">The setup.</span> Each test builds a plain {h.baseFeePct}% pool like the real one, and the same pool with
            the hook. Both get the real pool&apos;s in-range liquidity on 23 November ({h.fork.liquidity}), unchanged through all {h.fork.realSwaps} real swaps
            between 08:50 and 09:10 ET. Tokens and feed are stand-ins with the real decimals.
          </p>
          <p>
            <span className="font-semibold text-ink">The arbitrageur</span> knows only the feed&apos;s latest print. On each print it trades each pool as far as
            pays, net of that pool&apos;s fee. The replay covers Chainlink&apos;s {h.replay.prints} prints from {h.replay.fromEt} to {h.replay.toEt} ET, as they
            were; it took {h.replay.hookedSwaps} swaps on the hooked pool. After every print both pools sit within {h.replay.trackPct}% of the feed, so the hooked
            pool still tracks the market.
          </p>
        </div>
        <p className="mt-10 text-xs text-ink-3">Also tested</p>
        <ul className="mt-3 flex flex-wrap gap-2 text-sm text-ink-2">
          {[
            "The fee matches its formula",
            "The other direction pays the base fee",
            "While frozen, the band refuses drift and widens with time",
            "A swap back toward the band is allowed",
            "At the reopen, the first print is priced in",
            "Only listed, dynamic-fee pools can use the hook",
            "A feed with no answer stops the pool",
            "The real Chainlink feed matches the real pool's units",
          ].map((t) => (
            <li key={t} className="rounded-full px-3 py-1.5 hairline">
              {t}
            </li>
          ))}
        </ul>
      </Chapter>

      <Chapter id="limits" title="Limits">
        <dl className="grid gap-x-10 gap-y-8 leading-relaxed md:grid-cols-2">
          {(
            [
              [
                "Between prints",
                <>
                  The feed prints about every 30 seconds in a fast market. In a steady climb, an arbitrageur who expects the next print still earns the move
                  between prints: {dollars(h.replay.betweenPrintsUsd)} of the replay&apos;s {dollars(h.replay.atNext.hookedUsd)}. A rule that reads the latest
                  print can&apos;t see it. The fix is a faster price: Chainlink Data Streams, about once a second. Unison&apos;s Streams adapter is built and tested
                  against Chainlink&apos;s verifier on a Monad fork.
                </>,
              ],
              [
                "A model, not a counterfactual",
                <>
                  Real arbitrageurs on 23 November were slower than this one: the real pool fell {pct(Math.abs(jump.lagPct) / 100)} behind, and its LPs lost{" "}
                  {dollars(jump.atNextUsd)} at the next print. The replay compares two pools under the same model.
                </>,
              ],
              [
                "Ordinary traders pay the gap too",
                "Someone buying toward the feed pays about the feed's price instead of the stale one. That is the point, but routers will see a higher fee on those swaps.",
              ],
              [
                "New pools only",
                "A v4 pool's hook is fixed when the pool is created. The existing wNVDAx/USDC pool can't add it; its LPs would move to a new pool beside it.",
              ],
              ["One admin key", "One key lists pools, as every Unison admin power does today."],
            ] as [string, ReactNode][]
          ).map(([k, v]) => (
            <div key={k} className="border-t border-line pt-4">
              <dt className="font-semibold text-ink">{k}</dt>
              <dd className="mt-2 text-ink-2">{v}</dd>
            </div>
          ))}
        </dl>
      </Chapter>

      <Chapter id="run" title="Run it" lede={<>From <code className="font-mono text-[13px]">contracts/</code>. Without a fork the suite skips: it needs Monad&apos;s PoolManager.</>}>
        <Code code={RUN} lang="bash" title="The fork tests" />
        <p className="mt-6 text-ink-2">
          <A href={SOURCE}>UnisonHook.sol</A> · <A href={TESTS}>UnisonHookFork.t.sol</A> · <Link href="/research" className="text-accent underline decoration-line-strong underline-offset-4 hover-fine:decoration-current">the Monday Gap series</Link>
        </p>
      </Chapter>

      <section id="pilot" aria-labelledby="pilot-title" className="scroll-mt-24 border-t border-line bg-sunken">
        <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-20 sm:px-8 lg:grid-cols-12 lg:px-12 lg:py-28">
          <h2 id="pilot-title" className="text-display-l text-ink lg:col-span-7">
            Run a protected pool beside yours.
          </h2>
          <div className="lg:col-span-5">
            <p className="text-lede text-ink-2">
              We deploy the hook, list your pool and its feed, and publish each weekend&apos;s Monday Gap for both pools side by side. You keep your LPs and your
              fee; the hook takes no cut.
            </p>
            <a href="mailto:hello@unisonfi.com" className="press mt-8 inline-block rounded-[var(--radius-sm)] bg-ink px-6 py-3.5 text-[15px] font-semibold text-bg">
              hello@unisonfi.com
            </a>
            <p className="mt-4 text-sm text-ink-3">Fork-tested on Monad&apos;s PoolManager. Not audited. Not deployed.</p>
          </div>
        </div>
      </section>
    </>
  );
}
