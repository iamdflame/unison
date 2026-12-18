import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { JumpChart } from "@/components/research/JumpChart";
import { PhaseTable } from "@/components/research/PhaseTable";
import { WeekendChart } from "@/components/research/WeekendChart";
import { Hallmark } from "@/components/ui/Hallmark";
import { gapRun, type GapRun, type Lag } from "@/lib/content/research";
import { away, count, dollars, etDayTime, etTime, pct, price, signedDollars, spell, times, weekendSpan } from "@/lib/content/research/display";
import { busiestSoFar, frozenPhase, GAP_NUMBERS, gapHeadline, gapReport, type GapReport } from "@/lib/content/research/story";
import { site } from "@/lib/content/site";

/**
 * One Monday Gap report: a weekend of the wNVDAx/USDC pool on Monad, Friday's close to Monday's open, drawn from
 * lib/content/research/monday-gap-<n>.json. Every number on the page is computed from that file or hookFacts.mondayGap;
 * the sentences are docs/evidence/monday-gap*.md's, the files test/facts.test.ts holds them to.
 */
export const dynamicParams = false;

const DOCS: Record<number, string> = { 1: "monday-gap.md", 2: "monday-gap-2.md", 3: "monday-gap-3.md" };

const load = (slug: string) => gapReport(Number(/^monday-gap-(\d+)$/.exec(slug)?.[1]));

export function generateStaticParams() {
  return GAP_NUMBERS.map((n) => ({ report: `monday-gap-${n}` }));
}

export async function generateMetadata({ params }: { params: Promise<{ report: string }> }): Promise<Metadata> {
  const r = load((await params).report);
  if (!r) return {};
  return {
    title: `The Monday Gap #${r.n}`,
    description: `${gapHeadline(r)} The wNVDAx/USDC pool on Monad, ${weekendSpan(r.run)}, swap by swap against Chainlink's feed.`,
    alternates: { canonical: `/research/monday-gap-${r.n}` },
  };
}

function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className="mx-auto max-w-[1440px] scroll-mt-24 px-5 py-14 sm:px-8 lg:px-12 lg:py-20">
      <h2 id={id ? `${id}-title` : undefined} className="text-display-m max-w-3xl text-ink">
        {title}
      </h2>
      <div className="mt-8">{children}</div>
    </section>
  );
}

function Finding({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="grid gap-2 border-t border-line py-6 lg:grid-cols-12 lg:gap-12">
      <p className="font-semibold text-ink lg:col-span-4">{title}</p>
      <div className="max-w-2xl leading-relaxed text-ink-2 lg:col-span-8">{children}</div>
    </li>
  );
}

/** the furthest the pool got from Chainlink's latest print while the feed was printing, and when it passed 1% */
function whileLive(run: GapRun) {
  const live = [run.lags.afterClose, run.lags.reopened].filter((l): l is Lag => !!l);
  const furthest = live.reduce((a, b) => (Math.abs(b.furthest) > Math.abs(a.furthest) ? b : a));
  const passed = live.find((l) => l.runs > 0) ?? null;
  return { furthest, passed };
}

function Findings({ n, run, row }: GapReport) {
  const fz = run.freeze;
  const reopenMove = fz.feedReopened / fz.feedFroze - 1;
  const frozen = run.lags.frozen;
  const weekend = frozenPhase(run);
  const total = run.beforeOpen;
  const openMove = run.reference.price / fz.feedReopened - 1;
  const shares = Math.round(Math.abs(total.lpNetShares));
  const { furthest, passed } = whileLive(run);
  const passSeconds = passed?.firstPast && passed.lastPast ? (Date.parse(passed.lastPast) - Date.parse(passed.firstPast)) / 1000 : 0;
  const j = row.jump;

  return (
    <ul className="border-b border-line">
      <Finding title="The freeze">
        The feed froze at {price(fz.feedFroze)} on {etDayTime(fz.from)} ET and reopened at {price(fz.feedReopened)} on {etDayTime(fz.to)} ET,{" "}
        {pct(Math.abs(reopenMove), 1)} {reopenMove >= 0 ? "higher" : "lower"}. The pool&apos;s last price before the reopen was{" "}
        {price(fz.poolBeforeReopen ?? 0)}, {away(fz.poolBeforeReopen ?? 0, fz.feedReopened)} away.
      </Finding>
      <Finding title={busiestSoFar(n, run) ? "The weekend ran hot" : "The weekend"}>
        {count(weekend.swaps)} swaps traded {dollars(weekend.volumeUsd)} over the {fz.hours.toFixed(1)} hours the feed said nothing
        {busiestSoFar(n, run) ? ", the most of any frozen weekend so far" : ""}.
        {frozen && (
          <>
            {" "}
            The pool went as far as {pct(Math.abs(frozen.furthest))} {frozen.furthest > 0 ? "above" : "below"} the frozen print ({price(frozen.pool)} against{" "}
            {price(frozen.feed)}, {etDayTime(frozen.furthestAt)} ET).
          </>
        )}{" "}
        The LPs: {signedDollars(weekend.atNextUsd)} at the next print.
      </Finding>
      {j && run.jump ? (
        <Finding title={`${spell(Math.round(j.minutes), true)} minutes on Monday were not`}>
          NVDA rose {j.movePct}% before the open. From {etTime(run.jump.from, true)} to {etTime(run.jump.to, true)} ET the pool was more than 1% behind
          Chainlink&apos;s feed, as far as {pct(Math.abs(j.lagPct / 100))} ({price(j.pool)} against {price(j.feed)} at {etTime(run.jump.worstAt, true)} ET). Those{" "}
          {j.swaps} swaps cost the LPs {dollars(j.atNextUsd)} at the next print: {Math.round((j.atNextUsd / row.atNextUsd) * 100)}% of the period&apos;s{" "}
          {dollars(row.atNextUsd)}, and {Math.round(j.atNextUsd / -row.feesUsd)} times the {dollars(row.feesUsd)} in fees the pool earned from Friday&apos;s close to
          the open. {dollars(j.visibleUsd)} of it ({Math.round((j.visibleUsd / j.atNextUsd) * 100)}%) was visible before each swap: the gap between the pool and
          Chainlink&apos;s latest print.
        </Finding>
      ) : (
        <Finding title="No jump">
          While the feed was printing, the pool was never more than {pct(Math.abs(furthest.furthest))} from its latest print.
          {passed?.firstPast && (
            <>
              {" "}
              It passed 1% {times(passed.runs)}, all within{" "}
              {Math.max(1, Math.round(passSeconds))} seconds on {etDayTime(passed.firstPast)} ET.
            </>
          )}
        </Finding>
      )}
      <Finding title={openMove < 0 ? "Monday opened lower" : "Monday opened higher"}>
        The first print after the open was {price(run.reference.price)}, {pct(Math.abs(openMove), 1)} {openMove < 0 ? "below" : "above"} Sunday&apos;s reopen. On net,
        the LPs {total.lpNetShares < 0 ? "sold" : "bought"} {count(shares)} wNVDAx before the open. The at-the-open column counts what that inventory gained or
        lost; no pricing rule prevents it.
      </Finding>
      <Finding title={row.atNextUsd >= 0 ? "The LPs came out ahead" : "The LPs lost"}>
        {signedDollars(row.atNextUsd)} at the next print, Friday&apos;s close to Monday&apos;s open, against {dollars(row.feesUsd)} earned in fees.
      </Finding>
    </ul>
  );
}

export default async function Report({ params }: { params: Promise<{ report: string }> }) {
  const r = load((await params).report);
  if (!r) notFound();
  const { n, run, row } = r;
  const prev = gapRun(n - 1) ? n - 1 : null;
  const next = gapRun(n + 1) ? n + 1 : null;
  const b = run.band;
  const s = b.settings;

  return (
    <>
      <header className="mx-auto max-w-[1440px] px-5 pt-36 pb-10 sm:px-8 lg:px-12 lg:pt-44">
        <p className="text-sm text-ink-3">
          <Link href="/research" className="hover-fine:text-ink">
            The Monday Gap
          </Link>{" "}
          · #{n} · {weekendSpan(run)}
        </p>
        <h1 className="text-display-xl mt-6 max-w-5xl text-ink">{gapHeadline(r)}</h1>
        <p className="text-lede mt-7 max-w-2xl text-ink-2">
          Every swap in Monad&apos;s wNVDAx/USDC pool on Uniswap v4, from Friday&apos;s close to Monday&apos;s open, valued at Chainlink&apos;s next print: what each
          swapper knew that the pool&apos;s price didn&apos;t show yet.
        </p>
        <dl className="mt-10 grid max-w-4xl grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-4">
          {[
            ["LPs, at the next print", signedDollars(row.atNextUsd)],
            ["Fees earned", dollars(row.feesUsd)],
            ["Swaps", count(row.swaps)],
            ["Feed frozen", `${row.frozenH.toFixed(1)} h`],
          ].map(([k, v]) => (
            <div key={k} className="border-t border-line pt-3">
              <dt className="text-xs text-ink-3">{k}</dt>
              <dd className="numerals mt-1 text-[28px] leading-none text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      </header>

      <section aria-label="The weekend, drawn" className="mx-auto max-w-[1440px] px-5 pb-20 sm:px-8 lg:px-12">
        <WeekendChart run={run} jumpHref={row.jump ? "#jump" : undefined} />
      </section>

      {row.jump && (
        <Section id="jump" title="The jump, print by print">
          <JumpChart run={run} />
        </Section>
      )}

      <Section title="What happened">
        <Findings {...r} />
      </Section>

      <Section title="Phase by phase">
        <PhaseTable run={run} jumped={!!row.jump} />
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-ink-3">
          Both columns are net of the pool&apos;s 0.01% fee, which is inside the swap amounts. &ldquo;At the open&rdquo; values each swap at the first print after
          Monday&apos;s open, {price(run.reference.price)} at {etTime(run.reference.observedAt, true)} ET: it adds the plain cost of the inventory the LPs ended up
          holding.
        </p>
      </Section>

      <Section title="UnisonHook's band against this weekend">
        <div className="grid gap-10 lg:grid-cols-12">
          <dl className="grid grid-cols-2 gap-x-8 gap-y-6 lg:col-span-5">
            <div className="border-t border-line pt-3">
              <dt className="text-xs text-ink-3">Swaps under the band</dt>
              <dd className="numerals mt-1 text-[28px] leading-none text-ink">{count(b.swapsUnderBand)}</dd>
            </div>
            <div className="border-t border-line pt-3">
              <dt className="text-xs text-ink-3">Refused</dt>
              <dd className="numerals mt-1 text-[28px] leading-none text-ink">
                {count(b.refused)}
                <span className="ml-2 font-sans text-sm text-ink-3">{pct(b.refused / b.swapsUnderBand, 1)}</span>
              </dd>
            </div>
          </dl>
          <div className="max-w-2xl leading-relaxed text-ink-2 lg:col-span-7">
            <p>
              <Link href="/hook" className="text-accent underline decoration-line-strong underline-offset-4 hover-fine:decoration-current">
                UnisonHook
              </Link>
              &apos;s rule 2, held against the pool&apos;s own path swap by swap with NVDA&apos;s settings: a {pct(s.floorBps / 10_000, 0)} floor, widening with √time to{" "}
              {pct(s.capBps / 10_000)} at {s.horizon / 3600} hours, once the last print is over {s.maxAge / 60} minutes old.
            </p>
            <p className="mt-4">
              {b.refused === 0
                ? "The pool never left the band: it would have refused nothing."
                : `It would have refused ${count(b.refused)} swaps (${dollars(b.refusedVolumeUsd)} of volume), the ones that left the pool outside the band and further from the print than before.`}
              {b.furthest &&
                ` The furthest: ${etDayTime(b.furthest.at)} ET, the pool ${pct(Math.abs(b.furthest.lag))} from the print when the band, ${b.furthest.ageHours.toFixed(1)} hours in, was ${pct(b.furthest.band)} wide.`}
            </p>
            <p className="mt-4 text-sm text-ink-3">This counts what the rule would have refused on the path that happened. It doesn&apos;t model the path the hook would have caused.</p>
          </div>
        </div>
      </Section>

      <Section title="Method and limits">
        <div className="grid max-w-5xl gap-x-12 gap-y-6 leading-relaxed text-ink-2 lg:grid-cols-2">
          <p>
            <span className="font-semibold text-ink">Data, all from Monad mainnet.</span> Every <code className="font-mono text-[13px]">Swap</code> event of the
            pool (PoolManager <code className="font-mono text-[13px]">{run.pool.manager.slice(0, 6)}…{run.pool.manager.slice(-4)}</code>) and every round of
            Chainlink&apos;s wNVDAx-USD feed over the window. The event&apos;s side is checked on every swap that moved the price: {count(run.signCheck.agree)}{" "}
            agree, {count(run.signCheck.disagree)} disagree.
          </p>
          <p>
            <span className="font-semibold text-ink">&ldquo;Next print&rdquo; counts only what the next official observation revealed.</span> The feed prints
            about every 30 seconds while it is live; a slower drift after that isn&apos;t counted, so this measures the stale-price loss, not every loss. One
            pool.
          </p>
          <p className="lg:col-span-2">
            <span className="font-semibold text-ink">Reproduce it.</span> The script is read-only:{" "}
            <a href={`${site.repo}/blob/main/apps/web/scripts/research/monday-gap.mjs`} className="text-accent underline decoration-line-strong underline-offset-4 hover-fine:decoration-current">
              monday-gap.mjs
            </a>
            . The report as published:{" "}
            <a href={`${site.repo}/blob/main/docs/evidence/${DOCS[n]}`} className="text-accent underline decoration-line-strong underline-offset-4 hover-fine:decoration-current">
              docs/evidence/{DOCS[n]}
            </a>
            .
          </p>
        </div>
      </Section>

      <nav aria-label="Other weekends" className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 border-t border-line px-5 py-10 sm:px-8 lg:px-12">
        {prev ? (
          <Link href={`/research/monday-gap-${prev}`} className="text-ink hover-fine:text-accent">
            ← The Monday Gap #{prev}
          </Link>
        ) : (
          <span />
        )}
        <Hallmark>Weekly</Hallmark>
        {next ? (
          <Link href={`/research/monday-gap-${next}`} className="text-ink hover-fine:text-accent">
            The Monday Gap #{next} →
          </Link>
        ) : (
          <Link href="/research" className="text-ink hover-fine:text-accent">
            Every weekend →
          </Link>
        )}
      </nav>
    </>
  );
}
