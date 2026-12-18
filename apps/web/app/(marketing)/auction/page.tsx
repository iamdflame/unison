import type { Metadata } from "next";
import { AuctionStory } from "@/components/marketing/AuctionStory";
import { site } from "@/lib/content/site";

export const metadata: Metadata = {
  title: "The auction (archive)",
  description: `Unison's sealed-auction exchange for tokenized stocks, whose mainnet beta ran from ${site.beta}. Its contracts stay on Monad and its results are public.`,
  alternates: { canonical: "/auction" },
};

/** The concluded beta's homepage, kept whole: every chapter, the simulation and the links that were shared. */
export default function Auction() {
  return <AuctionStory archive />;
}
