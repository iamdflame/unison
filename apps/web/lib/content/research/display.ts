/**
 * How the research pages say what the Monday Gap files hold: times in New York, signed dollars, the frozen band, and
 * the phase rows each published report shows. No series and no JSON imports here, so client islands can use it.
 */
import type { GapRun, Phase } from "./index";

const NY = "America/New_York";
const at = (t: string | number) => (typeof t === "number" ? new Date(t * 1000) : new Date(t));

/** "09:00:50" (seconds: true) or "09:00", New York time */
export function etTime(t: string | number, seconds = false): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: NY, hour: "2-digit", minute: "2-digit", ...(seconds ? { second: "2-digit" } : {}) }).format(at(t));
}

/** "Sun" */
export function etDay(t: string | number): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: NY, weekday: "short" }).format(at(t));
}

/** "Sun 15:09" */
export const etDayTime = (t: string | number, seconds = false) => `${etDay(t)} ${etTime(t, seconds)}`;

/** "23 November 2026" */
export function etDate(t: string | number): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: NY, day: "numeric", month: "long", year: "numeric" }).format(at(t));
}

/** "20–23 Nov 2026", the weekend a report covers (Friday's close to Monday's open) */
export function weekendSpan(run: GapRun): string {
  const f = (t: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: NY, ...o }).format(new Date(t));
  return `${f(run.window.from, { day: "numeric" })}–${f(run.window.open, { day: "numeric", month: "short", year: "numeric" })}`;
}

const MINUS = "−";

/** "$1,586,975" */
export const dollars = (n: number) => `$${Math.round(Math.abs(n)).toLocaleString("en-US")}`;

/** "+$83", "−$3,877", "$0": what the liquidity providers won or lost */
export const signedDollars = (n: number) => (Math.round(n) === 0 ? "$0" : `${n > 0 ? "+" : MINUS}${dollars(n)}`);

/** "$147.73" */
export const price = (n: number) => `$${n.toFixed(2)}`;

/** a fraction as "7.85%" (digits after the point), signed with a true minus when asked */
export function pct(fraction: number, digits = 2, signed = false): string {
  const s = `${(Math.abs(fraction) * 100).toFixed(digits)}%`;
  return signed ? `${fraction < 0 ? MINUS : "+"}${s}` : s;
}

/** "42,763" */
export const count = (n: number) => n.toLocaleString("en-US");

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

/** "eleven" for small counts a sentence says in words, digits beyond; `capital` for the start of a sentence */
export function spell(n: number, capital = false): string {
  const w = WORDS[n] ?? count(n);
  return capital ? w.charAt(0).toUpperCase() + w.slice(1) : w;
}

/** "once", "twice", "three times" */
export const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${spell(n)} times`);

/** how far a is from b, as "0.4%" (or "0.04%" when it is under a tenth of a percent) */
export const away = (a: number, b: number) => {
  const d = Math.abs(a / b - 1);
  return pct(d, d < 0.001 ? 2 : 1);
};

/**
 * Rule 2's half-width as a fraction, `age` seconds after the last print: the floor, widening with √age to the cap at
 * the horizon (UnisonHook's `_band`). Applies only once the print is older than `maxAge`.
 */
export function bandAt(age: number, s: GapRun["band"]["settings"]): number {
  const grown = s.capBps * Math.sqrt(Math.min(Math.max(age, 0), s.horizon) / s.horizon);
  return Math.max(s.floorBps, grown) / 10_000;
}

export interface PhaseRow {
  /** "Fri 16:00 to 19:59" */
  when: string;
  /** "after the close, feed still printing" */
  what: string;
  phase: Omit<Phase, "name" | "from" | "to">;
}

const sum = (ps: Phase[]): Omit<Phase, "name" | "from" | "to"> => ({
  swaps: ps.reduce((a, p) => a + p.swaps, 0),
  volumeUsd: ps.reduce((a, p) => a + p.volumeUsd, 0),
  feesUsd: ps.reduce((a, p) => a + p.feesUsd, 0),
  atLatestUsd: ps.reduce((a, p) => a + p.atLatestUsd, 0),
  atNextUsd: ps.reduce((a, p) => a + p.atNextUsd, 0),
  atOpenUsd: ps.reduce((a, p) => a + p.atOpenUsd, 0),
  lpNetShares: ps.reduce((a, p) => a + p.lpNetShares, 0),
});

/**
 * The rows a report's table shows, Friday's close to Monday's open, as docs/evidence/monday-gap*.md print them. The
 * script always splits Sunday night around its largest run of swaps more than 1% off the feed; a weekend whose run
 * isn't a jump (`jumped` false, as hookFacts.mondayGap says) shows that stretch as one row, the way its report does.
 */
export function phaseRows(run: GapRun, jumped: boolean): PhaseRow[] {
  const before = run.phases.filter((p) => p.name !== "after the open");
  const span = (from: string, to: string, short: boolean) =>
    `${etDayTime(from, short)} to ${etDay(from) === etDay(to) ? etTime(to, short) : etDayTime(to, short)}`;
  const row = (ps: Phase[], what: string): PhaseRow => {
    const from = ps[0]!.from;
    const to = ps[ps.length - 1]!.to;
    // a stretch of minutes (the jump) is timed to the second, as its report times it
    const short = new Date(to).getTime() - new Date(from).getTime() < 900_000;
    return { when: span(from, to, short), what, phase: sum(ps) };
  };
  const named = (name: string) => before.filter((p) => p.name === name);
  const rows: PhaseRow[] = [
    row(named("after the close, feed still printing"), "after the close, feed still printing"),
    row(named("weekend, feed frozen"), `the weekend, feed frozen for ${run.freeze.hours.toFixed(1)} h`),
  ];
  if (jumped) {
    rows.push(row(named("feed back, before the jump"), "feed back, before the jump"));
    rows.push(row(named("the jump"), "the jump"));
    rows.push(row(named("after the jump, before the open"), "after the jump, before the open"));
  } else {
    const back = before.filter((p) => ["feed back, before the jump", "the jump", "after the jump, before the open"].includes(p.name));
    rows.push(row(back, "feed back, before the open"));
  }
  return rows.filter((r) => r.phase.swaps > 0);
}
