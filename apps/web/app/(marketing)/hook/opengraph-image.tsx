import { hookFacts } from "@/lib/content/hookFacts";
import { ogCard, OG_SIZE } from "@/lib/og/card";

const h = hookFacts.hook;
const cents = (x: number) => `$${x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** /hook's card: the fork test's headline result, plain pool against hooked pool. */
export const alt = `UnisonHook on a fork of Monad: closing 23 November's worst gap took ${cents(h.worstGap.plainUsd)} from a plain pool's LPs and ${cents(h.worstGap.hookedUsd)} with the hook.`;
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return ogCard({
    kicker: "UnisonHook",
    title: [`${cents(h.worstGap.plainUsd)} → ${cents(h.worstGap.hookedUsd)}`],
    titleSize: 104,
    sub: `What closing 23 November's worst gap took from the LPs: a plain pool, then the same pool with the hook. On a fork of Monad, with the real pool's liquidity. Not audited, not deployed.`,
  });
}
