import type { GapRun } from "@/lib/content/research";
import { feedAt } from "./WeekendChart";

const U = 1000;
const r1 = (n: number) => Math.round(n * 10) / 10;

/** A weekend at a glance for the series index: the pool against Chainlink's print, the frozen stretch shaded. */
export function Sparkline({ run, className = "" }: { run: GapRun; className?: string }) {
  const t0 = Date.parse(run.window.from) / 1000;
  const t1 = Date.parse(run.window.open) / 1000;
  const fz0 = Date.parse(run.freeze.from) / 1000;
  const fz1 = Date.parse(run.freeze.to) / 1000;
  // every 15 minutes is enough at this size
  const pool = run.series.pool.filter(([t]) => t >= t0 && t < t1).filter((_, i) => i % 3 === 0);
  const feedIn = run.series.feed.filter(([t]) => t >= t0 && t <= t1);
  const values = [...pool.map(([, last]) => last), ...feedIn.map(([, p]) => p)];
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const X = (t: number) => r1(((t - t0) / (t1 - t0)) * U);
  const Y = (p: number) => r1((0.92 - ((p - lo) / (hi - lo)) * 0.84) * U);
  let feed = `M0 ${Y(feedAt(run.series.feed, t0))}`;
  for (const [t, p] of feedIn) feed += `H${X(t)}V${Y(p)}`;
  feed += `H${U}`;
  return (
    <svg viewBox={`0 0 ${U} ${U}`} preserveAspectRatio="none" aria-hidden className={className}>
      <rect x={X(fz0)} y={0} width={X(fz1) - X(fz0)} height={U} className="fill-sunken" />
      <path d={pool.map(([t, last], i) => `${i ? "L" : "M"}${X(t)} ${Y(last)}`).join("")} className="fill-none stroke-ink" vectorEffect="non-scaling-stroke" strokeWidth={1} />
      <path d={feed} className="fill-none stroke-accent" vectorEffect="non-scaling-stroke" strokeWidth={1.5} />
    </svg>
  );
}
