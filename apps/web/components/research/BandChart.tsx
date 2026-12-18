import type { GapRun } from "@/lib/content/research";
import { bandAt, etDayTime, pct } from "@/lib/content/research/display";

const U = 1000;
const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Rule 2 as a shape: the corridor around the last print, ± the band, widening with √(time since that print) from the
 * floor to the cap at 48 hours. Over it, each published weekend's pool as it really moved while the feed was frozen,
 * every 5 minutes, measured against the price the feed froze at. Where a path leaves the corridor, the hook would have
 * refused the swaps that took it further.
 */
export function BandChart({ runs }: { runs: { n: number; run: GapRun }[] }) {
  const s = runs[0]!.run.band.settings;
  const H = Math.ceil(Math.max(...runs.map(({ run }) => run.freeze.hours)) / 4) * 4; // hours across
  const live = s.maxAge / 3600;
  const paths = runs.map(({ n, run }) => {
    const fz0 = Date.parse(run.freeze.from) / 1000;
    const fz1 = Date.parse(run.freeze.to) / 1000;
    const pts = run.series.pool.filter(([t]) => t >= fz0 && t <= fz1).map(([t, last]) => [(t - fz0) / 3600, last / run.freeze.feedFroze - 1] as const);
    return { n, run, pts };
  });
  const top = Math.max(s.capBps / 10_000, ...paths.flatMap(({ pts }) => pts.map(([, d]) => Math.abs(d)))) * 1.12;
  const X = (h: number) => r1((h / H) * U);
  const Y = (d: number) => r1((0.5 - d / (2 * top)) * U);
  const xPct = (h: number) => (h / H) * 100;
  const yPct = (d: number) => (0.5 - d / (2 * top)) * 100;

  const curve: [number, number][] = [];
  for (let h = live; h <= H; h += 0.25) curve.push([h, bandAt(h * 3600, s)]);
  const corridor = `${curve.map(([h, w]) => `${X(h)},${Y(w)}`).join(" ")} ${[...curve].reverse().map(([h, w]) => `${X(h)},${Y(-w)}`).join(" ")}`;
  const edge = (sign: 1 | -1) => curve.map(([h, w], i) => `${i ? "L" : "M"}${X(h)} ${Y(sign * w)}`).join("");
  const marks = [12, 24, 48].filter((h) => h <= H);
  const pctTicks = [-6, -4, -2, 0, 2, 4, 6].filter((p) => Math.abs(p / 100) < top);
  const worst = paths.map(({ n, run }) => ({ n, f: run.band.furthest })).find(({ f }) => f && f.ageHours > 6);

  return (
    <figure>
      <figcaption className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-ink-2">
        <span className="w-full text-ink-3">The real pool on each frozen weekend, every 5 minutes, against the price the feed froze at.</span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="h-3 w-5 rounded-[2px] bg-accent-soft ring-1 ring-accent/50" />
          Where rule 2 lets the pool trade
        </span>
        {worst && (
          <span className="inline-flex items-center gap-2">
            <span aria-hidden className="h-[1.5px] w-5 bg-ink" />
            #{worst.n}, the furthest from the frozen print
          </span>
        )}
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="h-px w-5 bg-ink-3" />
          {paths.filter(({ n }) => n !== worst?.n).map(({ n }) => `#${n}`).join(" and ")}
        </span>
      </figcaption>

      <div className="relative mt-6 ml-11 h-[280px] sm:ml-12 sm:h-[360px] lg:h-[420px]">
        <svg
          viewBox={`0 0 ${U} ${U}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
          role="img"
          aria-label={`Rule 2's band: ${pct(bandAt(s.maxAge, s))} either side of the last print once it is ${s.maxAge / 60} minutes old, widening to ${pct(s.capBps / 10_000)} at ${s.horizon / 3600} hours.`}
        >
          <rect x={0} y={0} width={X(live)} height={U} className="fill-sunken" />
          {pctTicks.map((p) => (
            <line key={p} x1={0} x2={U} y1={Y(p / 100)} y2={Y(p / 100)} className={p === 0 ? "stroke-line-strong" : "stroke-line"} vectorEffect="non-scaling-stroke" strokeWidth={1} />
          ))}
          <polygon points={corridor} className="fill-accent-soft" />
          <path d={edge(1)} className="fill-none stroke-accent" vectorEffect="non-scaling-stroke" strokeWidth={1.5} />
          <path d={edge(-1)} className="fill-none stroke-accent" vectorEffect="non-scaling-stroke" strokeWidth={1.5} />
          {paths.map(({ n, pts }) => (
            <path
              key={n}
              d={pts.map(([h, d], i) => `${i ? "L" : "M"}${X(h)} ${Y(d)}`).join("")}
              className={`fill-none ${n === worst?.n ? "stroke-ink" : "stroke-ink-3"}`}
              vectorEffect="non-scaling-stroke"
              strokeWidth={n === worst?.n ? 1.5 : 1}
              strokeLinejoin="round"
            />
          ))}
        </svg>

        {pctTicks.map((p) => (
          <span key={p} aria-hidden className="tnum absolute right-[calc(100%+10px)] -translate-y-1/2 text-[11px] text-ink-3" style={{ top: `${yPct(p / 100)}%` }}>
            {p > 0 ? "+" : p < 0 ? "−" : ""}
            {Math.abs(p)}%
          </span>
        ))}
        {[0, ...marks].map((h) => (
          <span key={h} aria-hidden className="tnum absolute top-[calc(100%+10px)] -translate-x-1/2 text-[11px] text-ink-3 first:translate-x-0" style={{ left: `${xPct(h)}%` }}>
            {h === 0 ? "Last print" : `${h} h`}
          </span>
        ))}

        <span aria-hidden className="absolute bottom-3 left-2 hidden max-w-[9rem] text-[11px] leading-snug text-ink-3 lg:block">
          First {s.maxAge / 60} min: the feed still counts as live
        </span>

        {marks.map((h) => (
          <span key={h} aria-hidden className="absolute" style={{ left: `${xPct(h)}%`, top: `${yPct(bandAt(h * 3600, s))}%` }}>
            <span className="absolute size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-bg" />
            <span className="tnum absolute bottom-2 -translate-x-1/2 text-xs font-semibold whitespace-nowrap text-accent">±{pct(bandAt(h * 3600, s))}</span>
          </span>
        ))}

        {worst?.f && (
          <span
            aria-hidden
            className="absolute hidden w-56 pr-3 text-right text-xs leading-snug text-ink-2 sm:block"
            style={{ left: `${xPct(worst.f.ageHours)}%`, top: `${yPct(worst.f.lag)}%`, transform: "translate(-100%, -120%)" }}
          >
            #{worst.n}, {etDayTime(worst.f.at)} ET: the pool {pct(Math.abs(worst.f.lag))} from the print, the band {pct(worst.f.band)}
          </span>
        )}
      </div>
    </figure>
  );
}
