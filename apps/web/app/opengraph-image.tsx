import { ogCard, OG_SIZE } from "@/lib/og/card";

/** The site's card: what Unison makes now, and what is true of it today. */
export const alt = "Unison: a Uniswap v4 hook for tokenized-stock pools. The swap that closes a stale-price gap pays it to the liquidity providers.";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return ogCard({
    title: ["A Uniswap v4 hook for", "tokenized-stock pools."],
    sub: "The swap that closes a stale-price gap pays it to the LPs. Fork-tested on Monad. Not audited, not deployed.",
  });
}
