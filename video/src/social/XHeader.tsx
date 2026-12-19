import type { ReactNode } from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { C } from "../brand";
import { Grain } from "../kit/Grain";

/**
 * @unison_fi's header (1500 × 500), in the brand's Nocturne light: the pool and the market swing apart like the fork's
 * tines, then run as one line. Chosen by the founder on 19 Dec 2026 from four directions. X's crop dialog keeps
 * about the central 1250 px of the width; phones lose about 60 px top and bottom; the avatar covers the lower left
 * (x 40 to 380, below y 420). So whatever must be read sits in x 125 to 1375, y 60 to 420, away from the lower left.
 */

const W = 1500;
const H = 500;
const LOCKUP_RATIO = 11541.34 / 2334.1;

function Night({ children, light = C.champagne, x = 50, y = 46, strength = 0.14 }: { children: ReactNode; light?: string; x?: number; y?: number; strength?: number }) {
  return (
    <AbsoluteFill style={{ background: C.deep, overflow: "hidden", color: C.ink }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 55% 80% at ${x}% ${y}%, color-mix(in oklch, ${light} ${Math.round(strength * 100)}%, transparent), transparent 72%)` }} />
      {children}
      <Grain opacity={0.045} />
    </AbsoluteFill>
  );
}

const line = (f: (x: number) => number, x0 = -20, x1 = W + 20, step = 5) => {
  let d = `M${x0},${f(x0).toFixed(1)}`;
  for (let x = x0 + step; x <= x1; x += step) d += ` L${x},${f(x).toFixed(1)}`;
  return d;
};

/** The header: two lines, the pool and the market, swinging apart like the fork's tines, then one line. */
export const XHeader = () => {
  const yc = 250;
  const smooth = (a: number, b: number, v: number) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const amp = (x: number) => 118 * (1 - smooth(0.18, 0.7, x / W)) + 2;
  const wave = (x: number) => Math.sin((2 * Math.PI * x) / 330 + 0.6);
  const market = line((x) => yc - amp(x) * wave(x), -20, W + 20, 3);
  const pool = line((x) => yc + amp(x) * wave(x), -20, W + 20, 3);
  const FEED = "oklch(0.74 0.1 250)";
  const POOL = "oklch(0.8 0.08 82)";
  const h = 44;
  return (
    <Night strength={0.1} x={74} y={50} light={C.accent}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <filter id="un-glow" x="-5%" y="-50%" width="110%" height="200%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
          <linearGradient id="un-in" x1="0" x2="1">
            <stop offset="0" stopColor="white" stopOpacity="0.1" />
            <stop offset="0.25" stopColor="white" stopOpacity="1" />
          </linearGradient>
          <mask id="un-mask">
            <rect width={W} height={H} fill="url(#un-in)" />
          </mask>
        </defs>
        <g mask="url(#un-mask)" fill="none" strokeLinecap="round">
          <path d={market} stroke={FEED} strokeWidth={10} opacity={0.4} filter="url(#un-glow)" />
          <path d={pool} stroke={POOL} strokeWidth={10} opacity={0.35} filter="url(#un-glow)" />
          <path d={market} stroke={FEED} strokeWidth={2.4} />
          <path d={pool} stroke={POOL} strokeWidth={2.4} />
        </g>
      </svg>
      <Img src={staticFile("brand/unison-lockup-porcelain.svg")} style={{ position: "absolute", left: 1340 - h * LOCKUP_RATIO, top: 150, height: h, opacity: 0.92 }} />
    </Night>
  );
};
