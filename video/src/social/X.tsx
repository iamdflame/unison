import type { ReactNode } from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { C, F } from "../brand";
import { CHALLENGE, CHALLENGE_RESULT, PHOTO_FINISH } from "../data/chain";
import waits from "../data/causal-waits.json";
import gap from "../data/monday-gap-nvda.json";
import { glow } from "../kit/Fx";
import { Grain } from "../kit/Grain";

/**
 * The X account's look (@unison_fi): its avatar, its header, and the cards its first posts carry. X shows the avatar
 * as a circle (400 × 400) and crops the header (1500 × 500) on phones by about 60 px top and bottom, with the avatar
 * over its lower left, so everything that matters sits in the central band. Every number is the films' own (src/data).
 */

function Ground({ light = C.champagne, x = 50, y = 40, strength = 0.18, children }: { light?: string; x?: number; y?: number; strength?: number; children?: ReactNode }) {
  return (
    <AbsoluteFill style={{ background: C.deep, overflow: "hidden", color: C.ink }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 60% 75% at ${x}% ${y}%, color-mix(in oklch, ${light} ${Math.round(strength * 100)}%, transparent), transparent 72%)` }} />
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 50% 60% at ${100 - x}% ${100 - y}%, color-mix(in oklch, ${C.accent} 8%, transparent), transparent 70%)` }} />
      {children}
      <Grain opacity={0.045} />
    </AbsoluteFill>
  );
}

/** The avatar: the mark alone, inside a seal's ring, read at 48 px in a circle. */
export const XAvatar = () => (
  <AbsoluteFill style={{ background: C.deep, overflow: "hidden" }}>
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 44%, color-mix(in oklch, ${C.champagne} 16%, transparent), transparent 62%)` }} />
    <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 82%, color-mix(in oklch, ${C.accent} 14%, transparent), transparent 40%)` }} />
    {/* the seal's ring, inside X's circle */}
    <div style={{ position: "absolute", left: 80, top: 80, width: 840, height: 840, borderRadius: "50%", border: `5px solid color-mix(in oklch, ${C.champagne} 55%, transparent)`, boxShadow: `inset 0 0 60px color-mix(in oklch, ${C.champagne} 12%, transparent), ${glow(C.champagne, 0.35)}` }} />
    <div style={{ position: "absolute", left: 104, top: 104, width: 792, height: 792, borderRadius: "50%", border: `1.5px solid color-mix(in oklch, ${C.champagne} 25%, transparent)` }} />
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <Img src={staticFile("brand/unison-mark-porcelain.svg")} style={{ height: 560, marginTop: 10, filter: `drop-shadow(0 0 28px color-mix(in oklch, ${C.champagne} 45%, transparent)) drop-shadow(0 12px 30px rgba(0,0,0,0.6))` }} />
    </AbsoluteFill>
    <Grain opacity={0.04} />
  </AbsoluteFill>
);

/**
 * The header: UnisonHook's claim beside the eleven minutes it answers. 23 November on Monad's wNVDAx/USDC pool:
 * Chainlink's price jumps, the pool lags behind it, and the gap between them is what the LPs paid. The proof line is
 * the fork test's (docs/HOOK.md); the lines are the Monday Gap's own data (src/data/monday-gap-nvda.json).
 */
export const XHeader = () => {
  const { series, jump } = gap;
  const FEED = "oklch(0.66 0.14 266)"; // the pair XGap checked on this surface
  const POOL = "oklch(0.66 0.12 80)";
  const LOSS = C.sell;
  const j0 = Date.parse(jump.from) / 1000;
  const j1 = Date.parse(jump.to) / 1000;
  const t0 = j0 - 240;
  const t1 = j1 + 180;
  const at = (pts: number[][], t: number) => {
    let v = pts[0]![1]!;
    for (const [pt, p] of pts) if (pt! <= t) v = p!;
    return v;
  };
  const seen = [...series.feed, ...series.pool].filter(([t]) => t! >= t0 && t! <= t1).map(([, p]) => p!);
  const lo = Math.min(...seen) - 1.5;
  const hi = Math.max(...seen) + 1.5;
  const x0 = 800, x1 = 1420, top = 100, base = 348;
  const X = (t: number) => x0 + ((t - t0) / (t1 - t0)) * (x1 - x0);
  const Y = (p: number) => base - ((p - lo) / (hi - lo)) * (base - top);
  // a print (or a swap) holds until the next one
  const stepPath = (pts: number[][]) => {
    let d = `M${x0},${Y(at(pts, t0)).toFixed(1)}`;
    for (const [t, p] of pts) if (t! > t0 && t! <= t1) d += ` H${X(t!).toFixed(1)} V${Y(p!).toFixed(1)}`;
    return `${d} H${x1}`;
  };
  const upper: string[] = [];
  const lower: string[] = [];
  for (let t = j0; t <= j1; t += 2) {
    const f = at(series.feed, t);
    upper.push(`${X(t).toFixed(1)},${Y(f).toFixed(1)}`);
    lower.unshift(`${X(t).toFixed(1)},${Y(Math.min(f, at(series.pool, t))).toFixed(1)}`);
  }
  const wt = Date.parse(jump.worstAt) / 1000;
  const et = (t: number) => new Date((t - 5 * 3600) * 1000).toISOString().slice(11, 16); // EST in November
  const legend = [
    { label: "Chainlink's price", color: FEED, fill: false },
    { label: "the pool's price", color: POOL, fill: false },
    { label: "the gap LPs paid", color: LOSS, fill: true },
  ];
  return (
    <Ground light={C.champagne} x={24} y={44} strength={0.13}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 34% 60% at 76% 50%, color-mix(in oklch, ${LOSS} 9%, transparent), transparent 70%)` }} />
      <div style={{ position: "absolute", left: 92, top: 84, width: 640 }}>
        <div style={{ fontFamily: F.text, fontWeight: 600, fontSize: 19, letterSpacing: "0.28em", color: C.champagne }}>UNISONHOOK · BUILT ON MONAD</div>
        <div style={{ fontFamily: F.display, fontSize: 62, lineHeight: 1.04, marginTop: 18, color: C.ink, textShadow: glow(C.champagne, 0.4) }}>
          The swap that
          <br />
          closes the gap
          <br />
          pays the LPs.
        </div>
        <div style={{ fontFamily: F.text, fontSize: 23, lineHeight: 1.36, color: C.ink2, marginTop: 18, width: 560 }}>
          23 Nov on a fork: $1,334.03 taken from a plain pool&apos;s LPs, $16.61 with the hook.
        </div>
      </div>
      <svg width={1500} height={500} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <filter id="xh-glow" x="-5%" y="-20%" width="110%" height="140%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>
        {/* the baseline and the window's two ends, as hairlines */}
        <line x1={x0} x2={x1} y1={base + 14} y2={base + 14} stroke={C.line} strokeWidth={1.5} />
        <polygon points={[...upper, ...lower].join(" ")} fill={`color-mix(in oklch, ${LOSS} 34%, transparent)`} />
        <path d={stepPath(series.pool)} fill="none" stroke={POOL} strokeWidth={2.6} strokeLinejoin="round" />
        <path d={stepPath(series.feed)} fill="none" stroke={FEED} strokeWidth={8} opacity={0.45} filter="url(#xh-glow)" strokeLinejoin="round" />
        <path d={stepPath(series.feed)} fill="none" stroke={FEED} strokeWidth={3} strokeLinejoin="round" />
        {/* the worst moment: the pool furthest behind the feed */}
        <line x1={X(wt)} x2={X(wt)} y1={Y(jump.worstFeed)} y2={Y(jump.worstPool)} stroke={C.ink} strokeWidth={1.5} strokeDasharray="3 4" opacity={0.8} />
        <circle cx={X(wt)} cy={Y(jump.worstFeed)} r={5} fill={FEED} stroke={C.deep} strokeWidth={2} />
        <circle cx={X(wt)} cy={Y(jump.worstPool)} r={5} fill={POOL} stroke={C.deep} strokeWidth={2} />
      </svg>
      <div style={{ position: "absolute", left: X(wt) + 14, top: (Y(jump.worstFeed) + Y(jump.worstPool)) / 2 - 15, fontFamily: F.text, fontSize: 20, color: C.ink, whiteSpace: "nowrap" }}>
        {(Math.abs(jump.worstLag) * 100).toFixed(2)}% behind
      </div>
      <div style={{ position: "absolute", left: x0, top: base + 28, display: "flex", gap: 26, fontFamily: F.text, fontSize: 18, color: C.ink2 }}>
        {legend.map((l) => (
          <div key={l.label} style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <span style={{ width: l.fill ? 14 : 22, height: l.fill ? 14 : 3, borderRadius: l.fill ? 3 : 2, background: l.fill ? `color-mix(in oklch, ${l.color} 55%, transparent)` : l.color }} />
            {l.label}
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: x0, right: 1500 - x1, top: base + 58, display: "flex", justifyContent: "space-between", fontFamily: F.text, fontSize: 17, color: C.ink3 }}>
        <span>
          NVDA on Monad · 23 Nov 2026 · {et(t0)} to {et(t1)} ET
        </span>
        <span style={{ fontFamily: F.mono }}>unisonfi.com</span>
      </div>
    </Ground>
  );
};

/** A post card: how an order is priced, on the photo finish's real auction. */
export const XHow = () => {
  const u = PHOTO_FINISH.unison;
  const steps = [
    { n: "1", label: "Sealed", big: u.sealedAt, note: `UTC. Your order is in, sealed in block ${u.upTo.toLocaleString("en-US")}. Its price doesn't exist yet.`, color: C.champagne },
    { n: "2", label: "Observed", big: "+6 s", note: `Chainlink observes MON/USD at ${u.observedAt}, after the seal. The contract proves it is the first.`, color: C.accent },
    { n: "3", label: "One price", big: `$${u.price}`, note: "for everyone in the auction. Nobody saw it first, not even us.", color: C.buy },
  ];
  return (
    <Ground light={C.champagne} x={50} y={28} strength={0.15}>
      <Img src={staticFile("brand/unison-lockup-porcelain.svg")} style={{ position: "absolute", left: 70, top: 62, height: 40 }} />
      <div style={{ position: "absolute", left: 70, right: 70, top: 150 }}>
        <div style={{ fontFamily: F.display, fontSize: 104, lineHeight: 1.02 }}>Sealed before its price exists.</div>
        <div style={{ fontFamily: F.text, fontSize: 32, color: C.ink2, marginTop: 14 }}>How every Unison auction is priced, on a real one: Monad mainnet, 6 October 2026.</div>
      </div>
      <div style={{ position: "absolute", left: 70, right: 70, top: 440, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 34 }}>
        {steps.map((s) => (
          <div key={s.n} style={{ borderRadius: 26, padding: "30px 34px", background: `linear-gradient(150deg, color-mix(in oklch, ${s.color} 14%, ${C.raised}), ${C.sunken})`, border: `1.5px solid color-mix(in oklch, ${s.color} 55%, transparent)`, boxShadow: glow(s.color, 0.3), minHeight: 300 }}>
            <div style={{ fontFamily: F.text, fontWeight: 600, fontSize: 24, letterSpacing: "0.16em", textTransform: "uppercase", color: s.color }}>
              {s.n} · {s.label}
            </div>
            <div style={{ fontFamily: F.display, fontSize: 84, lineHeight: 1.05, marginTop: 14, color: C.ink, textShadow: glow(s.color, 0.5) }}>{s.big}</div>
            <div style={{ fontFamily: F.text, fontSize: 27, lineHeight: 1.35, color: C.ink2, marginTop: 14 }}>{s.note}</div>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", right: 70, top: 68, fontFamily: F.mono, fontSize: 24, color: C.ink3 }}>unisonfi.com</div>
    </Ground>
  );
};

/** A post card: the two powers exchange v3 took from the team (Monad mainnet, 10 October 2026). */
export const XPowers = () => {
  const powers = [
    { gone: "Trap your orders", now: "Pause, halt or delist a market, and every waiting order goes back at once. No oracle needed." },
    { gone: "Let someone new act for your account", now: "That now takes an upgrade. Next, every upgrade waits 7 days in public." },
  ];
  return (
    <Ground light={C.champagne} x={50} y={24} strength={0.14}>
      <Img src={staticFile("brand/unison-lockup-porcelain.svg")} style={{ position: "absolute", left: 70, top: 62, height: 40 }} />
      <div style={{ position: "absolute", right: 70, top: 68, fontFamily: F.mono, fontSize: 24, color: C.ink3 }}>unisonfi.com</div>
      <div style={{ position: "absolute", left: 70, right: 70, top: 150 }}>
        <div style={{ fontFamily: F.text, fontWeight: 600, fontSize: 26, letterSpacing: "0.16em", textTransform: "uppercase", color: C.champagne }}>Exchange v3 · live on Monad mainnet</div>
        <div style={{ fontFamily: F.display, fontSize: 104, lineHeight: 1.02, marginTop: 12 }}>Two powers we gave up today.</div>
      </div>
      <div style={{ position: "absolute", left: 70, right: 70, top: 398, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 40 }}>
        {powers.map((p) => (
          <div key={p.gone} style={{ borderRadius: 28, padding: "34px 40px", background: `linear-gradient(150deg, color-mix(in oklch, ${C.sell} 9%, ${C.raised}), ${C.sunken})`, border: `1.5px solid color-mix(in oklch, ${C.sell} 42%, transparent)`, minHeight: 340, display: "flex", flexDirection: "column" }}>
            <div style={{ fontFamily: F.text, fontWeight: 600, fontSize: 22, letterSpacing: "0.16em", textTransform: "uppercase", color: C.sell }}>Gone</div>
            <div style={{ fontFamily: F.text, fontWeight: 500, fontSize: 48, lineHeight: 1.2, marginTop: 12, color: C.ink2, textDecorationLine: "line-through", textDecorationColor: C.sell, textDecorationThickness: 4 }}>{p.gone}</div>
            <div style={{ fontFamily: F.text, fontSize: 28, lineHeight: 1.38, color: C.ink, marginTop: "auto", paddingTop: 22 }}>{p.now}</div>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: 70, bottom: 54, fontFamily: F.text, fontSize: 24, color: C.ink3 }}>
        Block 112,255,125 · rehearsed on a fork of live mainnet first · verified on Sourcify · the record: github.com/iamdflame/unison
      </div>
    </Ground>
  );
};

/** A post card: the same sniper judged by both challenge contracts. The old rule paid it; Unison's pot stands. */
export const XPaid = () => {
  const r = CHALLENGE_RESULT;
  const sides = [
    { rule: "Old rule · the control", sign: "+", v: `${r.control.bps.toFixed(2)} bp`, fills: r.control.fills, verdict: "Paid out", when: `on ${r.control.paidOn}`, color: C.sell },
    { rule: "Unison", sign: "−", v: `${Math.abs(r.unison.bps).toFixed(2)} bp`, fills: r.unison.fills, verdict: `${r.unison.pot} pot stands`, when: `open until ${r.unison.until}`, color: C.accent },
  ];
  return (
    <Ground light={C.sell} x={28} y={44} strength={0.1}>
      <Img src={staticFile("brand/unison-lockup-porcelain.svg")} style={{ position: "absolute", left: 70, top: 62, height: 40 }} />
      <div style={{ position: "absolute", right: 70, top: 68, fontFamily: F.mono, fontSize: 24, color: C.ink3 }}>unisonfi.com</div>
      <div style={{ position: "absolute", left: 70, right: 70, top: 150 }}>
        <div style={{ fontFamily: F.text, fontWeight: 600, fontSize: 26, letterSpacing: "0.16em", textTransform: "uppercase", color: C.champagne }}>Same bot · same signal · same Chainlink feed</div>
        <div style={{ fontFamily: F.display, fontSize: 96, lineHeight: 1.04, marginTop: 12, whiteSpace: "nowrap" }}>The contract paid our own sniper.</div>
      </div>
      <div style={{ position: "absolute", left: 70, right: 70, top: 392, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 40 }}>
        {sides.map((x) => (
          <div key={x.rule} style={{ borderRadius: 28, padding: "30px 40px", background: `linear-gradient(150deg, color-mix(in oklch, ${x.color} 13%, ${C.raised}), ${C.sunken})`, border: `1.5px solid color-mix(in oklch, ${x.color} 55%, transparent)` }}>
            <div style={{ fontFamily: F.text, fontWeight: 600, fontSize: 24, letterSpacing: "0.16em", textTransform: "uppercase", color: x.color }}>{x.rule}</div>
            <div style={{ fontFamily: F.display, fontSize: 132, lineHeight: 1, marginTop: 14, color: x.color, textShadow: glow(x.color, 0.8) }}>
              <span style={{ fontFamily: F.text, fontWeight: 500, fontSize: 112, marginRight: 6 }}>{x.sign}</span>
              {x.v}
            </div>
            <div style={{ fontFamily: F.text, fontSize: 28, color: C.ink2, marginTop: 10 }}>its edge over {x.fills} fills, after fees</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 14, marginTop: 24, paddingTop: 20, borderTop: `1px solid color-mix(in oklch, ${x.color} 30%, transparent)` }}>
              <span style={{ fontFamily: F.text, fontWeight: 600, fontSize: 32, color: C.ink }}>{x.verdict}</span>
              <span style={{ fontFamily: F.text, fontSize: 26, color: C.ink3 }}>{x.when}</span>
            </div>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: 70, bottom: 54, fontFamily: F.text, fontSize: 24, color: C.ink3 }}>
        WMON/AUSD on Monad mainnet. Each contract marks every fill to Chainlink's price a minute later and pays above +2 bp over 30 fills.
      </div>
    </Ground>
  );
};

/** A post card: how long each mainnet auction waited for its price, from the public tape (src/data/causal-waits.json). */
export const XWait = () => {
  const BIN = 4;
  const LAST = 40; // one column gathers everything from 40 s up
  const n = LAST / BIN + 1;
  const counts = Array.from({ length: n }, () => 0);
  for (const w of waits.waits) counts[Math.min(Math.floor(w / BIN), n - 1)]++;
  const top = Math.max(...counts);
  const ceil = Math.ceil(top / 10) * 10;
  // the plot: columns grow from one baseline; capped thickness, the rest of each slot is air
  const x0 = 150, x1 = 1530, base = 752, h = 280;
  const slot = (x1 - x0) / n;
  const barW = 60;
  const xAt = (sec: number) => x0 + (sec / BIN) * slot; // a bin edge, in seconds
  const yAt = (count: number) => base - (count / ceil) * h;
  const BAR = "oklch(0.66 0.14 266)"; // the accent's hue at a data-mark step: passes the palette checks on this surface
  const median = waits.observedAfterSeal.p50;
  return (
    <Ground light={C.accent} x={50} y={30} strength={0.12}>
      <Img src={staticFile("brand/unison-lockup-porcelain.svg")} style={{ position: "absolute", left: 70, top: 62, height: 40 }} />
      <div style={{ position: "absolute", right: 70, top: 68, fontFamily: F.mono, fontSize: 24, color: C.ink3 }}>unisonfi.com</div>
      <div style={{ position: "absolute", left: 70, right: 70, top: 150 }}>
        <div style={{ fontFamily: F.text, fontWeight: 600, fontSize: 26, letterSpacing: "0.16em", textTransform: "uppercase", color: C.champagne }}>{waits.auctions} auctions on Monad mainnet · 6 to 14 October</div>
        <div style={{ fontFamily: F.display, fontSize: 96, lineHeight: 1.04, marginTop: 12 }}>Sealed first. Priced {median} s later.</div>
        <div style={{ fontFamily: F.text, fontSize: 30, color: C.ink2, marginTop: 12 }}>Seconds from each auction's seal to Chainlink's first observation after it.</div>
      </div>
      <svg width={1600} height={900} style={{ position: "absolute", inset: 0 }}>
        {[10, 20, 30].filter((g) => g <= ceil).map((g) => (
          <g key={g}>
            <line x1={x0} x2={x1} y1={yAt(g)} y2={yAt(g)} stroke={C.ink3} strokeOpacity={0.18} strokeWidth={1.5} />
            <text x={x0 - 18} y={yAt(g) + 8} textAnchor="end" fontFamily="Mona Sans" fontSize={22} fill={C.ink3}>{g}</text>
          </g>
        ))}
        <text x={x0 - 18} y={yAt(ceil) - 26} textAnchor="end" fontFamily="Mona Sans" fontSize={20} fill={C.ink3}>auctions</text>
        {counts.map((c, i) => {
          const cx = x0 + slot * (i + 0.5);
          const y = yAt(c);
          const r = Math.min(8, base - y);
          return c ? <path key={i} d={`M${cx - barW / 2},${base} V${y + r} Q${cx - barW / 2},${y} ${cx - barW / 2 + r},${y} H${cx + barW / 2 - r} Q${cx + barW / 2},${y} ${cx + barW / 2},${y + r} V${base} Z`} fill={BAR} /> : null;
        })}
        <line x1={x0} x2={x1} y1={base} y2={base} stroke={C.ink3} strokeOpacity={0.5} strokeWidth={1.5} />
        {counts.slice(0, -1).map((_, i) => (
          <text key={i} x={x0 + slot * i} y={base + 34} textAnchor="middle" fontFamily="Mona Sans" fontSize={22} fill={C.ink3}>{i * BIN}</text>
        ))}
        <text x={x0 + slot * (n - 0.5)} y={base + 34} textAnchor="middle" fontFamily="Mona Sans" fontSize={22} fill={C.ink3}>40+</text>
        {/* the median, labelled; nothing else is */}
        <line x1={xAt(median)} x2={xAt(median)} y1={base} y2={yAt(ceil) - 10} stroke={C.ink} strokeWidth={2} />
        <line x1={xAt(median)} x2={1060} y1={yAt(ceil) - 10} y2={yAt(ceil) - 10} stroke={C.ink} strokeOpacity={0.5} strokeWidth={1.5} />
        <text x={1076} y={yAt(ceil) - 2} fontFamily="Mona Sans" fontWeight={600} fontSize={30} fill={C.ink}>Median {median} s</text>
        <text x={1076} y={yAt(ceil) + 34} fontFamily="Mona Sans" fontSize={24} fill={C.ink2}>fastest {waits.observedAfterSeal.min} s · 9 in 10 within {Math.round(waits.observedAfterSeal.p90)} s</text>
      </svg>
      <div style={{ position: "absolute", left: 70, bottom: 44, fontFamily: F.text, fontSize: 24, color: C.ink3 }}>
        Every WMON/AUSD auction since the causal cutover, from the public tape. Each then cleared on chain a median {Math.round(waits.clearedAfterSeal.p50)} s after its seal.
      </div>
    </Ground>
  );
};

/**
 * A post card: the Monday Gap #1. Where the liquidity in the NVDA pool on Monad lost money over the weekend of
 * 20 November 2026: not the weekend, but the eleven minutes of Monday's pre-market jump, when the pool sat behind
 * Chainlink's feed. Every number is from src/data/monday-gap-nvda.json, written by
 * apps/web/scripts/research/monday-gap.mjs from the chain.
 */
export const XGap = () => {
  const { series, jump, quiet } = gap;
  const FEED = "oklch(0.66 0.14 266)"; // blued steel at a data-mark step
  const POOL = "oklch(0.66 0.12 80)"; // champagne at the same step: the pair passes the palette checks on this surface
  const LOSS = C.sell;
  const x0 = 800, x1 = 1520, top = 214, base = 724, lo = 130, hi = 170;
  const X = (t: number) => x0 + ((t - series.from) / (series.to - series.from)) * (x1 - x0);
  const Y = (p: number) => base - ((p - lo) / (hi - lo)) * (base - top);
  const at = (pts: number[][], t: number) => {
    let v = pts[0]![1]!;
    for (const [pt, p] of pts) if (pt! <= t) v = p!;
    return v;
  };
  // each series as a step line: a print (or a swap) holds until the next one
  const stepPath = (pts: number[][], from: number) => {
    let d = `M${X(from).toFixed(1)},${Y(at(pts, from)).toFixed(1)}`;
    for (const [t, p] of pts) if (t! > from && t! <= series.to) d += ` H${X(t!).toFixed(1)} V${Y(p!).toFixed(1)}`;
    return `${d} H${x1}`;
  };
  const j0 = Date.parse(jump.from) / 1000;
  const j1 = Date.parse(jump.to) / 1000;
  // what the LPs gave away: the space between the feed and a pool below it, during the jump
  const upper: string[] = [];
  const lower: string[] = [];
  for (let t = j0; t <= j1; t += 2) {
    const f = at(series.feed, t);
    upper.push(`${X(t).toFixed(1)},${Y(f).toFixed(1)}`);
    lower.unshift(`${X(t).toFixed(1)},${Y(Math.min(f, at(series.pool, t))).toFixed(1)}`);
  }
  const before = at(series.feed, j0 - 1);
  const peak = Math.max(...series.feed.filter(([t]) => t! >= j0 && t! <= j1).map(([, p]) => p!));
  const rise = Math.round((peak / before - 1) * 100);
  const wt = Date.parse(jump.worstAt) / 1000;
  const et = (t: number) => new Date((t - 5 * 3600) * 1000).toISOString().slice(11, 16); // EST in November
  const ticks: number[] = [];
  for (let t = Math.ceil(series.from / 300) * 300; t <= series.to; t += 300) ticks.push(t);
  const money = (v: number) => `$${Math.abs(v).toLocaleString("en-US")}`;
  return (
    <Ground light={C.sell} x={70} y={46} strength={0.1}>
      <Img src={staticFile("brand/unison-lockup-porcelain.svg")} style={{ position: "absolute", left: 70, top: 62, height: 40 }} />
      <div style={{ position: "absolute", right: 70, top: 68, fontFamily: F.mono, fontSize: 24, color: C.ink3 }}>unisonfi.com</div>
      <div style={{ position: "absolute", left: 70, width: 640, top: 150 }}>
        <div style={{ fontFamily: F.text, fontWeight: 600, fontSize: 26, color: C.champagne }}>The Monday Gap · NVDA on Monad · 23 November</div>
        <div style={{ fontFamily: F.display, fontSize: 80, lineHeight: 1.04, marginTop: 14 }}>
          Not the weekend.
          <br />
          Eleven minutes
          <br />
          on Monday.
        </div>
        {[
          { v: money(quiet.atNextUsd), label: `lost over ${Math.round(quiet.hours)} hours, from Friday's close to ${et(j0)} ET Monday`, ink: C.ink2, mark: false },
          { v: money(jump.atNextUsd), label: `lost in the next ${Math.round(jump.minutes)} minutes, as NVDA jumped ${rise}%`, ink: C.ink, mark: true },
        ].map((r, i) => (
          <div key={r.v} style={{ position: "relative", marginTop: i ? 26 : 42, display: "grid", gridTemplateColumns: "236px 1fr", alignItems: "center", gap: 16 }}>
            {r.mark ? <span style={{ position: "absolute", left: -30, top: "50%", marginTop: -24, width: 12, height: 48, borderRadius: 4, background: `color-mix(in oklch, ${LOSS} 55%, transparent)` }} /> : null}
            <div style={{ fontFamily: F.display, fontSize: 66, lineHeight: 1, color: r.ink }}>{r.v}</div>
            <div style={{ fontFamily: F.text, fontSize: 24, lineHeight: 1.34, color: r.mark ? C.ink2 : C.ink3 }}>{r.label}</div>
          </div>
        ))}
      </div>
      <svg width={1600} height={900} style={{ position: "absolute", inset: 0 }}>
        {/* the legend, above the plot */}
        {[
          { label: "Chainlink's feed", kind: "line", color: FEED },
          { label: "The pool's price", kind: "line", color: POOL },
          { label: "What LPs lost", kind: "fill", color: LOSS },
        ].reduce<{ x: number; els: ReactNode[] }>(
          (acc, l) => {
            const w = l.label.length * 11.2 + 74;
            acc.els.push(
              <g key={l.label}>
                {l.kind === "line" ? <line x1={acc.x} x2={acc.x + 34} y1={160} y2={160} stroke={l.color} strokeWidth={4} strokeLinecap="round" /> : <rect x={acc.x} y={150} width={34} height={20} rx={4} fill={l.color} fillOpacity={0.5} />}
                <text x={acc.x + 46} y={168} fontFamily="Mona Sans" fontSize={22} fill={C.ink2}>{l.label}</text>
              </g>,
            );
            acc.x += w;
            return acc;
          },
          { x: x0, els: [] },
        ).els}
        {[140, 150, 160, 170].map((g) => (
          <g key={g}>
            <line x1={x0} x2={x1} y1={Y(g)} y2={Y(g)} stroke={C.ink3} strokeOpacity={0.16} strokeWidth={1.5} />
            <text x={x0 - 16} y={Y(g) + 8} textAnchor="end" fontFamily="Mona Sans" fontSize={22} fill={C.ink3}>${g}</text>
          </g>
        ))}
        <polygon points={[...upper, ...lower].join(" ")} fill={LOSS} fillOpacity={0.32} />
        <path d={stepPath(series.feed, series.from)} fill="none" stroke={FEED} strokeWidth={4} strokeLinejoin="round" />
        <path d={stepPath(series.pool, series.pool[0]![0]!)} fill="none" stroke={POOL} strokeWidth={4} strokeLinejoin="round" />
        {/* the widest gap, labelled; nothing else is */}
        <line x1={X(wt)} x2={X(wt)} y1={Y(jump.worstFeed) + 6} y2={Y(jump.worstPool) + 22} stroke={C.ink} strokeWidth={2} />
        <text x={X(wt) - 8} y={Y(jump.worstPool) + 58} fontFamily="Mona Sans" fontWeight={600} fontSize={28} fill={C.ink}>{(Math.abs(jump.worstLag) * 100).toFixed(2)}% behind</text>
        <text x={X(wt) - 8} y={Y(jump.worstPool) + 90} fontFamily="Mona Sans" fontSize={21} fill={C.ink2}>${jump.worstPool.toFixed(2)} against ${jump.worstFeed.toFixed(2)} at {et(wt)}:{new Date(wt * 1000).toISOString().slice(17, 19)} ET</text>
        <text x={x1} y={Y(166.4)} textAnchor="end" fontFamily="Mona Sans" fontSize={22} fill={C.ink2}>Chainlink's feed</text>
        <text x={x1} y={Y(157.6)} textAnchor="end" fontFamily="Mona Sans" fontSize={22} fill={C.ink2}>the pool</text>
        <line x1={x0} x2={x1} y1={base} y2={base} stroke={C.ink3} strokeOpacity={0.5} strokeWidth={1.5} />
        {ticks.map((t, i) => (
          <text key={t} x={X(t)} y={base + 34} textAnchor="middle" fontFamily="Mona Sans" fontSize={22} fill={C.ink3}>{et(t)}{i === ticks.length - 1 ? " ET" : ""}</text>
        ))}
      </svg>
      <div style={{ position: "absolute", left: 70, right: 70, bottom: 40, fontFamily: F.text, fontSize: 22, lineHeight: 1.4, color: C.ink3 }}>
        Each swap's side for the liquidity providers, valued at Chainlink's next print after it, net of the pool's 0.01% fee. Uniswap v4 wNVDAx/USDC and Chainlink wNVDAx-USD on Monad mainnet, read from the chain. Script: github.com/iamdflame/unison
      </div>
    </Ground>
  );
};

/** A post card: the week of real prices, replayed under both rules. */
export const XWeek = () => {
  const r = CHALLENGE.replay;
  return (
    <Ground light={C.sell} x={30} y={46} strength={0.12}>
      <Img src={staticFile("brand/unison-lockup-porcelain.svg")} style={{ position: "absolute", left: 70, top: 62, height: 40 }} />
      <div style={{ position: "absolute", right: 70, top: 68, fontFamily: F.mono, fontSize: 24, color: C.ink3 }}>unisonfi.com</div>
      <div style={{ position: "absolute", left: 70, right: 70, top: 150 }}>
        <div style={{ fontFamily: F.text, fontWeight: 600, fontSize: 26, letterSpacing: "0.16em", textTransform: "uppercase", color: C.champagne }}>A week of real MON prices, replayed</div>
        <div style={{ fontFamily: F.display, fontSize: 80, lineHeight: 1.05, marginTop: 12, whiteSpace: "nowrap" }}>Same sniper. Same signal. Two rules.</div>
      </div>
      <div style={{ position: "absolute", left: 70, right: 70, top: 400, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 40 }}>
        {[
          { v: `+${r.oldBps.toFixed(1)} bp`, label: "a trade for the sniper", sub: "on the old rule: price at the last observation on chain", color: C.sell },
          { v: `−${Math.abs(r.causalBps).toFixed(1)} bp`, label: "a trade for the sniper", sub: "on Unison: price at the first observation after the seal", color: C.accent },
        ].map((x) => (
          <div key={x.v} style={{ borderRadius: 28, padding: "34px 40px", background: `linear-gradient(150deg, color-mix(in oklch, ${x.color} 13%, ${C.raised}), ${C.sunken})`, border: `1.5px solid color-mix(in oklch, ${x.color} 55%, transparent)` }}>
            <div style={{ fontFamily: F.display, fontSize: 150, lineHeight: 1, color: x.color, textShadow: glow(x.color, 0.9) }}>{x.v}</div>
            <div style={{ fontFamily: F.text, fontWeight: 600, fontSize: 32, color: C.ink, marginTop: 16 }}>{x.label}</div>
            <div style={{ fontFamily: F.text, fontSize: 26, color: C.ink2, marginTop: 6 }}>{x.sub}</div>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: 70, bottom: 54, fontFamily: F.text, fontSize: 24, color: C.ink3 }}>
        {r.trades.toLocaleString("en-US")} Coinbase trades and {r.rounds.toLocaleString("en-US")} Chainlink rounds, replayed. The evidence: docs/evidence/challenge.md on github.com/iamdflame/unison
      </div>
    </Ground>
  );
};
