import { notFound } from "next/navigation";
import { weekendSpan } from "@/lib/content/research/display";
import { GAP_NUMBERS, gapHeadline, gapReport } from "@/lib/content/research/story";
import { NOCTURNE, ogCard, OG_SIZE } from "@/lib/og/card";

/** A report's card: its number and weekend, its headline, and the weekend drawn small (pool against Chainlink). */
export const alt = "The Monday Gap: one weekend of Monad's wNVDAx/USDC pool, swap by swap against Chainlink's feed.";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return GAP_NUMBERS.map((n) => ({ report: `monday-gap-${n}` }));
}

const W = 1048;
const H = 96;

export default async function Image({ params }: { params: Promise<{ report: string }> }) {
  const r = gapReport(Number(/^monday-gap-(\d+)$/.exec((await params).report)?.[1]));
  if (!r) notFound();
  const { run } = r;
  const t0 = Date.parse(run.window.from) / 1000;
  const t1 = Date.parse(run.window.open) / 1000;
  const fz0 = Date.parse(run.freeze.from) / 1000;
  const fz1 = Date.parse(run.freeze.to) / 1000;
  const pool = run.series.pool.filter(([t]) => t >= t0 && t < t1).filter((_, i) => i % 3 === 0);
  const feed = run.series.feed.filter(([t]) => t >= t0 && t <= t1);
  const values = [...pool.map(([, p]) => p), ...feed.map(([, p]) => p)];
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const X = (t: number) => (((t - t0) / (t1 - t0)) * W).toFixed(1);
  const Y = (p: number) => ((1 - (p - lo) / (hi - lo)) * (H - 6) + 3).toFixed(1);
  const first = run.series.feed.filter(([t]) => t <= t0).at(-1) ?? feed[0]!;
  let feedPath = `M0 ${Y(first[1])}`;
  for (const [t, p] of feed) feedPath += `H${X(t)}V${Y(p)}`;
  feedPath += `H${W}`;
  const c = NOCTURNE;
  const headline = gapHeadline(r);

  return ogCard({
    kicker: `The Monday Gap #${r.n} · ${weekendSpan(run)}`,
    title: [headline],
    titleSize: headline.length > 52 ? 64 : 76,
    figure: (
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <rect x={X(fz0)} y={0} width={Number(X(fz1)) - Number(X(fz0))} height={H} fill="rgba(255,255,255,0.05)" />
        <path d={pool.map(([t, p], i) => `${i ? "L" : "M"}${X(t)} ${Y(p)}`).join("")} fill="none" stroke={c.ink2} strokeWidth={1.5} />
        <path d={feedPath} fill="none" stroke={c.accent} strokeWidth={2.5} />
      </svg>
    ),
    sub: "Monad's wNVDAx/USDC pool, Friday's close to Monday's open, swap by swap against Chainlink's feed.",
  });
}
