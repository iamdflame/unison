import type { Metadata } from "next";
import Link from "next/link";
import { Sparkline } from "@/components/research/Sparkline";
import { facts } from "@/lib/content/facts";
import { count, dollars, signedDollars, weekendSpan } from "@/lib/content/research/display";
import { GAP_NUMBERS, gapHeadline, gapReport } from "@/lib/content/research/story";
import { site } from "@/lib/content/site";

export const metadata: Metadata = {
  title: "Research",
  description:
    "The Monday Gap: every weekend, what the liquidity providers of Monad's wNVDAx/USDC pool won or lost while the market was closed, swap by swap against Chainlink's feed.",
  alternates: { canonical: "/research" },
};

/** The record: one row per published weekend, newest first, each linking to its report. */
export default function Research() {
  const reports = GAP_NUMBERS.map((n) => gapReport(n)!).reverse();
  const w = facts.weekend;
  return (
    <>
      <header className="mx-auto max-w-[1440px] px-5 pt-36 pb-14 sm:px-8 lg:px-12 lg:pt-44">
        <h1 className="text-display-xl max-w-4xl text-ink">The Monday Gap.</h1>
        <p className="text-lede mt-7 max-w-2xl text-ink-2">
          Every weekend, what the liquidity providers of Monad&apos;s wNVDAx/USDC pool won or lost while Wall Street was closed. Each swap is valued at
          Chainlink&apos;s next print: what the swapper knew that the pool&apos;s price didn&apos;t show yet.
        </p>
      </header>

      <section aria-label="Every weekend" className="mx-auto max-w-[1440px] px-5 pb-20 sm:px-8 lg:px-12">
        <ol className="border-b border-line">
          {reports.map((r) => (
            <li key={r.n} className="border-t border-line">
              <Link
                href={`/research/monday-gap-${r.n}`}
                className="group grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-4 py-8 lg:grid-cols-12 lg:gap-x-10"
              >
                <span className="numerals text-[40px] leading-none text-ink-3 lg:col-span-1">#{r.n}</span>
                <span className="min-w-0 lg:col-span-5">
                  <span className="tnum block text-sm text-ink-3">{weekendSpan(r.run)}</span>
                  <span className="mt-1 block text-lg leading-snug text-ink transition-colors hover-fine:group-hover:text-accent">{gapHeadline(r)}</span>
                  <span className="tnum mt-2 block text-sm text-ink-3">
                    {count(r.row.swaps)} swaps · {dollars(r.row.volumeUsd)} traded · {dollars(r.row.feesUsd)} in fees · feed frozen {r.row.frozenH.toFixed(1)} h
                  </span>
                </span>
                <Sparkline run={r.run} className="col-span-2 h-16 w-full lg:col-span-4 lg:h-20" />
                <span className="col-span-2 flex items-baseline justify-between gap-4 lg:col-span-2 lg:block lg:text-right">
                  <span className="text-xs text-ink-3 lg:block">LPs, at the next print</span>
                  <span className="numerals text-[32px] leading-none text-ink lg:mt-1 lg:block">{signedDollars(r.row.atNextUsd)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
        <p className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-ink-3">
          <span className="inline-flex items-center gap-2">
            <span aria-hidden className="h-px w-5 bg-ink" />
            The pool
          </span>
          <span className="inline-flex items-center gap-2">
            <span aria-hidden className="h-[1.5px] w-5 bg-accent" />
            Chainlink&apos;s latest print
          </span>
          <span className="inline-flex items-center gap-2">
            <span aria-hidden className="h-3 w-5 rounded-[2px] bg-sunken hairline" />
            Feed frozen
          </span>
        </p>
      </section>

      <section aria-labelledby="method" className="mx-auto max-w-[1440px] border-t border-line px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-12">
          <h2 id="method" className="text-display-m text-ink lg:col-span-4">
            How it&apos;s measured
          </h2>
          <div className="grid max-w-4xl gap-6 leading-relaxed text-ink-2 sm:grid-cols-2 lg:col-span-8">
            <p>
              <span className="font-semibold text-ink">From the chain.</span> Every swap the pool made from Friday&apos;s close to Monday&apos;s open, read from
              Monad mainnet, and every round of Chainlink&apos;s wNVDAx-USD feed over the same window.
            </p>
            <p>
              <span className="font-semibold text-ink">At the next print.</span> Each swap&apos;s side for the liquidity providers is valued at Chainlink&apos;s
              next print after it. That is the part a pricing rule can prevent; the reports also value it at Monday&apos;s open.
            </p>
            <p>
              <span className="font-semibold text-ink">Why weekends.</span> Over five years, {w.nvdaMondaysGappedPct}% of NVDA&apos;s weekends opened more than{" "}
              {w.gapThresholdPct}% from Friday&apos;s close. The cost of a stale pool is rare and concentrated, so it takes many weekends to see.
            </p>
            <p>
              <span className="font-semibold text-ink">Reproduce it.</span> The script is read-only and its defaults reproduce every number:{" "}
              <a href={`${site.repo}/blob/main/apps/web/scripts/research/monday-gap.mjs`} className="text-accent underline decoration-line-strong underline-offset-4 hover-fine:decoration-current">
                monday-gap.mjs
              </a>
              . The reports as published:{" "}
              <a href={`${site.repo}/tree/main/docs/evidence`} className="text-accent underline decoration-line-strong underline-offset-4 hover-fine:decoration-current">
                docs/evidence
              </a>
              .
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
