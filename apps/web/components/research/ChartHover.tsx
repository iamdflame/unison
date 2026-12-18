"use client";

import { useRef, useState } from "react";
import { etDayTime, pct, price } from "@/lib/content/research/display";

/** One reading under the pointer: [unix s, the pool's price, Chainlink's latest print at that moment]. */
export type Reading = [t: number, pool: number, feed: number];

/**
 * The reading layer over a server-drawn chart: move across it and a hairline finds the nearest step, with the time
 * in New York, the pool, Chainlink's latest print and the gap between them. The chart itself is static SVG; this is
 * the only script it ships, and the table under each chart says the same for keyboards and screen readers.
 */
export function ChartHover({ from, to, lo, hi, rows, seconds = false }: { from: number; to: number; lo: number; hi: number; rows: Reading[]; seconds?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [i, setI] = useState<number | null>(null);

  const find = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r || rows.length === 0) return;
    const t = from + ((clientX - r.left) / r.width) * (to - from);
    let a = 0;
    let b = rows.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (rows[m]![0] <= t) a = m;
      else b = m;
    }
    setI(Math.abs(rows[a]![0] - t) <= Math.abs(rows[b]![0] - t) ? a : b);
  };

  const row = i === null ? null : rows[i];
  const x = row ? ((row[0] - from) / (to - from)) * 100 : 0;
  const y = row ? (1 - (row[1] - lo) / (hi - lo)) * 100 : 0;
  const gap = row ? row[1] / row[2] - 1 : 0;

  return (
    <div
      ref={box}
      aria-hidden
      className="absolute inset-0 touch-pan-y"
      onPointerMove={(e) => find(e.clientX)}
      onPointerDown={(e) => find(e.clientX)}
      onPointerLeave={() => setI(null)}
    >
      {row && (
        <>
          <div className="pointer-events-none absolute inset-y-0 w-px bg-line-strong" style={{ left: `${x}%` }} />
          <div
            className="pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink ring-2 ring-bg"
            style={{ left: `${x}%`, top: `${y}%` }}
          />
          <div
            className="pointer-events-none absolute top-2 z-10 w-max rounded-[var(--radius-sm)] bg-raised px-3 py-2 text-xs shadow-md hairline"
            style={x > 62 ? { right: `${100 - x}%`, marginRight: 10 } : { left: `${x}%`, marginLeft: 10 }}
          >
            <p className="tnum text-ink-3">{etDayTime(row[0], seconds)} ET</p>
            <p className="tnum mt-1 text-ink">
              Pool <span className="font-semibold">{price(row[1])}</span>
            </p>
            <p className="tnum text-accent">
              Chainlink <span className="font-semibold">{price(row[2])}</span>
            </p>
            <p className="tnum mt-1 text-ink-2">
              {Math.abs(gap) < 0.00005 ? "In tune" : `${pct(gap, 2)} ${gap < 0 ? "below" : "above"} the print`}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
