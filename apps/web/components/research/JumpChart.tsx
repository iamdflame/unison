import type { GapRun } from "@/lib/content/research";
import { etTime, pct, price } from "@/lib/content/research/display";
import { ChartHover, type Reading } from "./ChartHover";
import { feedAt, priceTicks } from "./WeekendChart";

const U = 1000;
const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * The jump at 10-second resolution: every Chainlink print as it landed, the pool trailing it, and the gap between
 * them shaded. That gap is what each swap could see on chain before it traded, and what it took from the LPs.
 * Server-drawn; ChartHover adds the reading under the pointer.
 */
export function JumpChart({ run }: { run: GapRun }) {
  const z = run.zoom;
  const j = run.jump;
  if (!z || !j) return null;
  const t0 = z.from;
  const t1 = z.to;
  const values = [...z.pool.map(([, p]) => p), ...z.feed.map(([, p]) => p)];
  const pad = (Math.max(...values) - Math.min(...values)) * 0.06;
  const lo = Math.min(...values) - pad;
  const hi = Math.max(...values) + pad;
  const X = (t: number) => r1(((t - t0) / (t1 - t0)) * U);
  const Y = (p: number) => r1((1 - (p - lo) / (hi - lo)) * U);
  const xPct = (t: number) => ((t - t0) / (t1 - t0)) * 100;
  const yPct = (p: number) => (1 - (p - lo) / (hi - lo)) * 100;

  const feedIn = z.feed.filter(([t]) => t >= t0 && t <= t1);
  let feedPath = `M0 ${Y(feedAt(z.feed, t0))}`;
  for (const [t, p] of feedIn) feedPath += `H${X(t)}V${Y(p)}`;
  feedPath += `H${U}`;
  const poolPath = z.pool.map(([t, p], i) => `${i ? "L" : "M"}${X(t)} ${Y(p)}`).join("");
  // the gap: between the pool and the print it could see, tick by tick
  const gap = `${z.pool.map(([t, p]) => `${X(t)},${Y(p)}`).join(" ")} ${[...z.pool].reverse().map(([t]) => `${X(t)},${Y(feedAt(z.feed, t))}`).join(" ")}`;

  const jf = Date.parse(j.from) / 1000;
  const jt = Date.parse(j.to) / 1000;
  const wt = Date.parse(j.worstAt) / 1000;
  const ticks = priceTicks(lo, hi);
  const minutes: number[] = [];
  for (let t = Math.ceil(t0 / 300) * 300; t <= t1; t += 300) minutes.push(t);
  const cents = (n: number) => Math.round(n * 100) / 100;
  const rows: Reading[] = z.pool.map(([t, p]) => [t, cents(p), cents(feedAt(z.feed, t))]);

  return (
    <figure>
      <figcaption className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-ink-2">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="h-[1.5px] w-5 bg-ink" />
          The pool, every 10 seconds
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="size-2 rounded-full bg-accent" />
          Each Chainlink print, as it landed
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="h-3 w-5 rounded-[2px] bg-sell-soft" />
          The gap any swap could see
        </span>
      </figcaption>

      <div className="relative mt-6 ml-12 h-[320px] sm:ml-14 sm:h-[420px] lg:h-[520px]">
        <svg
          viewBox={`0 0 ${U} ${U}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
          role="img"
          aria-label={`From ${etTime(j.from, true)} to ${etTime(j.to, true)} ET the pool was more than 1% behind Chainlink's feed, as far as ${pct(Math.abs(j.worstLag))} at ${etTime(j.worstAt, true)}: ${price(j.worstPool)} against ${price(j.worstFeed)}.`}
        >
          <rect x={X(jf)} y={0} width={X(jt) - X(jf)} height={U} className="fill-sunken" />
          {ticks.map((v) => (
            <line key={v} x1={0} x2={U} y1={Y(v)} y2={Y(v)} className="stroke-line" vectorEffect="non-scaling-stroke" strokeWidth={1} />
          ))}
          <polygon points={gap} className="fill-sell-soft" />
          <line x1={X(wt)} x2={X(wt)} y1={Y(j.worstFeed)} y2={Y(j.worstPool)} className="stroke-ink" vectorEffect="non-scaling-stroke" strokeWidth={1} />
          <path d={poolPath} className="fill-none stroke-ink" vectorEffect="non-scaling-stroke" strokeWidth={1.5} strokeLinejoin="round" />
          <path d={feedPath} className="fill-none stroke-accent" vectorEffect="non-scaling-stroke" strokeWidth={2} strokeLinejoin="round" />
        </svg>

        {feedIn.map(([t, p]) => (
          <span
            key={t}
            aria-hidden
            className="absolute size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-bg"
            style={{ left: `${xPct(t)}%`, top: `${yPct(p)}%` }}
          />
        ))}

        {ticks.map((v) => (
          <span key={v} aria-hidden className="tnum absolute right-[calc(100%+10px)] -translate-y-1/2 text-[11px] text-ink-3" style={{ top: `${yPct(v)}%` }}>
            {price(v).replace(".00", "")}
          </span>
        ))}
        {minutes.map((t) => (
          <span key={t} aria-hidden className="tnum absolute top-[calc(100%+10px)] -translate-x-1/2 text-[11px] text-ink-3" style={{ left: `${xPct(t)}%` }}>
            {etTime(t)}
          </span>
        ))}

        <span aria-hidden className="dial-label absolute bottom-3 -translate-x-1/2 text-[10px] whitespace-nowrap text-ink-3" style={{ left: `${xPct((jf + jt) / 2)}%` }}>
          {j.minutes.toFixed(1)} min · {j.swaps} swaps
        </span>

        {/* the worst moment, said beside it */}
        <span
          aria-hidden
          className="absolute hidden w-56 pr-4 text-right text-xs leading-snug text-ink-2 sm:block"
          style={{ left: `${xPct(wt)}%`, top: `${(yPct(j.worstPool) + yPct(j.worstFeed)) / 2}%`, transform: "translate(-100%, -50%)" }}
        >
          <span className="tnum text-ink">{etTime(j.worstAt, true)} ET</span>
          <br />
          Pool {price(j.worstPool)}, Chainlink {price(j.worstFeed)}: the pool {pct(Math.abs(j.worstLag))} behind
        </span>

        <ChartHover from={t0} to={t1} lo={lo} hi={hi} rows={rows} seconds />
      </div>
    </figure>
  );
}
