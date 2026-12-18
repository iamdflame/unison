import type { GapRun, Print } from "@/lib/content/research";
import { bandAt, etDay, etDayTime, etTime, pct, price } from "@/lib/content/research/display";
import { ChartHover, type Reading } from "./ChartHover";

/** the plot's own units: 1000 × 1000, stretched to the box (strokes keep their width: non-scaling) */
const U = 1000;
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Chainlink's latest print at or before t (the first print, before any) */
export function feedAt(feed: Print[], t: number): number {
  let a = 0;
  let b = feed.length - 1;
  if (t < feed[0]![0]) return feed[0]![1];
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (feed[m]![0] <= t) a = m;
    else b = m;
  }
  return feed[b]![0] <= t ? feed[b]![1] : feed[a]![1];
}

/** 4 to 6 round price ticks across [lo, hi] */
export function priceTicks(lo: number, hi: number): number[] {
  const span = hi - lo;
  const step = [1, 2, 2.5, 5, 10, 20, 25, 50].find((s) => span / s <= 6) ?? 100;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

/**
 * One weekend, Friday's close to Monday's open: the pool's range and last price every 5 minutes, Chainlink's prints
 * as the step it holds between them, the stretch the feed was frozen, and over it the corridor UnisonHook's rule 2
 * would have kept the pool inside. Drawn on the server; ChartHover adds the reading under the pointer.
 */
export function WeekendChart({ run, jumpHref }: { run: GapRun; jumpHref?: string }) {
  const t0 = Date.parse(run.window.from) / 1000;
  const t1 = Date.parse(run.window.open) / 1000;
  const fz0 = Date.parse(run.freeze.from) / 1000;
  const fz1 = Date.parse(run.freeze.to) / 1000;
  const s = run.band.settings;
  const pool = run.series.pool.filter(([t]) => t >= t0 && t < t1);
  const feed = run.series.feed;
  const frozenAt = run.freeze.feedFroze;

  // rule 2's corridor: once the last print is older than maxAge, ± the band around it, every 15 minutes
  const corridor: [number, number, number][] = [];
  for (let t = fz0 + s.maxAge; t <= fz1; t += 900) {
    const w = bandAt(t - fz0, s);
    corridor.push([t, frozenAt * (1 + w), frozenAt * (1 - w)]);
  }
  const wEnd = bandAt(fz1 - fz0, s);
  corridor.push([fz1, frozenAt * (1 + wEnd), frozenAt * (1 - wEnd)]);

  const feedIn = feed.filter(([t]) => t >= t0 && t <= t1);
  const values = [...pool.flatMap(([, , lo, hi]) => [lo, hi]), ...feedIn.map(([, p]) => p), ...corridor.flatMap(([, a, b]) => [a, b])];
  const pad = (Math.max(...values) - Math.min(...values)) * 0.06;
  const lo = Math.min(...values) - pad;
  const hi = Math.max(...values) + pad;

  const X = (t: number) => r1(((t - t0) / (t1 - t0)) * U);
  const Y = (p: number) => r1((1 - (p - lo) / (hi - lo)) * U);
  const xPct = (t: number) => ((t - t0) / (t1 - t0)) * 100;
  const yPct = (p: number) => (1 - (p - lo) / (hi - lo)) * 100;

  const poolLine = pool.map(([t, last], i) => `${i ? "L" : "M"}${X(t)} ${Y(last)}`).join("");
  const poolRange = `${pool.map(([t, , , hi]) => `${X(t)},${Y(hi)}`).join(" ")} ${[...pool].reverse().map(([t, , lo]) => `${X(t)},${Y(lo)}`).join(" ")}`;
  // the feed holds its price until the next print: a step line from the close to the open
  let feedPath = `M0 ${Y(feedAt(feed, t0))}`;
  for (const [t, p] of feedIn) feedPath += `H${X(t)}V${Y(p)}`;
  feedPath += `H${U}`;
  const band = `${corridor.map(([t, up]) => `${X(t)},${Y(up)}`).join(" ")} ${[...corridor].reverse().map(([t, , dn]) => `${X(t)},${Y(dn)}`).join(" ")}`;
  const bandUp = corridor.map(([t, up], i) => `${i ? "L" : "M"}${X(t)} ${Y(up)}`).join("");
  const bandDn = corridor.map(([t, , dn], i) => `${i ? "L" : "M"}${X(t)} ${Y(dn)}`).join("");

  const midnights = pool.filter(([t]) => etTime(t) === "00:00").map(([t]) => t);
  const ticks = priceTicks(lo, hi);
  const furthest = run.band.furthest && run.band.furthest.ageHours > 6 ? run.band.furthest : null;
  const furthestT = furthest ? Date.parse(furthest.at) / 1000 : 0;
  const furthestP = furthest ? frozenAt * (1 + furthest.lag) : 0;
  const cents = (n: number) => Math.round(n * 100) / 100;
  const rows: Reading[] = pool.map(([t, last]) => [t, cents(last), cents(feedAt(feed, t))]);

  return (
    <figure>
      <figcaption className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-ink-2">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="h-[1.5px] w-5 bg-ink" />
          The pool, every 5 minutes, with its range
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="h-[2px] w-5 bg-accent" />
          Chainlink&apos;s latest print
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="h-3 w-5 rounded-[2px] bg-accent-soft" />
          Rule 2&apos;s band while the feed is frozen
        </span>
      </figcaption>

      <div className="relative mt-6 ml-12 h-[300px] sm:ml-14 sm:h-[380px] lg:h-[460px]">
        <svg
          viewBox={`0 0 ${U} ${U}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
          role="img"
          aria-label={`The pool and Chainlink's feed from ${etDayTime(t0)} to ${etDayTime(t1)} ET. The feed was frozen at ${price(frozenAt)} for ${run.freeze.hours.toFixed(1)} hours.`}
        >
          <rect x={X(fz0)} y={0} width={X(fz1) - X(fz0)} height={U} className="fill-sunken" />
          {ticks.map((v) => (
            <line key={v} x1={0} x2={U} y1={Y(v)} y2={Y(v)} className="stroke-line" vectorEffect="non-scaling-stroke" strokeWidth={1} />
          ))}
          {midnights.map((t) => (
            <line key={t} x1={X(t)} x2={X(t)} y1={0} y2={U} className="stroke-line" vectorEffect="non-scaling-stroke" strokeWidth={1} />
          ))}
          <polygon points={band} className="fill-accent-soft" />
          <path d={bandUp} className="fill-none stroke-accent/50" vectorEffect="non-scaling-stroke" strokeWidth={1} />
          <path d={bandDn} className="fill-none stroke-accent/50" vectorEffect="non-scaling-stroke" strokeWidth={1} />
          <polygon points={poolRange} className="fill-ink/12" />
          <path d={poolLine} className="fill-none stroke-ink" vectorEffect="non-scaling-stroke" strokeWidth={1.25} strokeLinejoin="round" />
          <path d={feedPath} className="fill-none stroke-accent" vectorEffect="non-scaling-stroke" strokeWidth={2} strokeLinejoin="round" />
        </svg>

        {/* prices, in the gutter */}
        {ticks.map((v) => (
          <span key={v} aria-hidden className="tnum absolute right-[calc(100%+10px)] -translate-y-1/2 text-[11px] text-ink-3" style={{ top: `${yPct(v)}%` }}>
            {price(v).replace(".00", "")}
          </span>
        ))}

        {/* days along the bottom */}
        <span aria-hidden className="tnum absolute top-[calc(100%+10px)] left-0 hidden text-[11px] text-ink-3 sm:block">
          {etDayTime(t0)}
        </span>
        {midnights.map((t) => (
          <span key={t} aria-hidden className="absolute top-[calc(100%+10px)] -translate-x-1/2 text-[11px] text-ink-3" style={{ left: `${xPct(t)}%` }}>
            {etDay(t)}
          </span>
        ))}
        <span aria-hidden className="tnum absolute top-[calc(100%+10px)] right-0 hidden text-[11px] text-ink-3 sm:block">
          Open {etTime(t1)}
        </span>

        {/* the freeze, named where it is */}
        <span
          aria-hidden
          className="dial-label absolute top-3 -translate-x-1/2 text-[10px] whitespace-nowrap text-ink-3"
          style={{ left: `${xPct((fz0 + fz1) / 2)}%` }}
        >
          Feed frozen · {run.freeze.hours.toFixed(1)} h
        </span>

        {furthest && (
          <>
            <span
              aria-hidden
              className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink ring-2 ring-bg"
              style={{ left: `${xPct(furthestT)}%`, top: `${yPct(furthestP)}%` }}
            />
            <span
              aria-hidden
              className="absolute hidden w-56 pr-3 text-right text-xs leading-snug text-ink-2 sm:block"
              style={{ left: `${xPct(furthestT)}%`, top: `${yPct(furthestP)}%`, transform: "translate(-100%, -50%)" }}
            >
              {etDayTime(furthestT)} ET: the pool {pct(Math.abs(furthest.lag))} {furthest.lag > 0 ? "above" : "below"} the frozen print; the band was{" "}
              {pct(furthest.band)}
            </span>
          </>
        )}

        {jumpHref && run.jump && (
          <a
            href={jumpHref}
            className="absolute bottom-3 z-20 -translate-x-full whitespace-nowrap rounded-[var(--radius-xs)] bg-raised px-2 py-1 text-xs text-ink shadow-sm hairline hover-fine:text-accent"
            style={{ left: `${xPct(Date.parse(run.jump.from) / 1000)}%` }}
          >
            The jump, {etTime(run.jump.from)} ET ↓
          </a>
        )}

        <ChartHover from={t0} to={t1} lo={lo} hi={hi} rows={rows} />
      </div>
    </figure>
  );
}
