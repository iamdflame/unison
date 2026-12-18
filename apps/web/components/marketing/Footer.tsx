import Link from "next/link";
import { StaticEmblem } from "@/components/brand/StaticEmblem";
import { site } from "@/lib/content/site";

const COLUMNS = [
  { title: "Product", links: [["Hook", "/hook"], ["Research", "/research"], ["Pilot", "/hook#pilot"], ["Contact", "mailto:hello@unisonfi.com"]] },
  { title: "Evidence", links: [["The evidence folder", `${site.repo}/tree/main/docs/evidence`], ["Contract source", `${site.repo}/blob/main/contracts/src/hooks/UnisonHook.sol`], ["Fork tests", `${site.repo}/blob/main/contracts/test/fork/UnisonHookFork.t.sol`], ["Source", site.repo]] },
  { title: "Archive", links: [["The auction", "/auction"], ["The challenge", "/challenge"], ["Fairness", "/fairness"], ["Developers", "/developers"], ["Status", "/status"]] },
  { title: "Unison", links: [["Brand", "/brand"], ["Terms", "/legal/terms"], ["Privacy", "/legal/privacy"], ["Risk", "/legal/risk"]] },
] as const;

/** The caseback: everything engraved, nothing loud. */
export function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto max-w-[1440px] px-5 pt-20 pb-10 sm:px-8 lg:px-12">
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-4">
          {COLUMNS.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <p className="text-sm font-semibold text-ink">{c.title}</p>
              <ul className="mt-4 space-y-2.5">
                {c.links.map(([label, href]) => (
                  <li key={label}>
                    <Link href={href} className="text-sm text-ink-2 transition-colors duration-150 hover-fine:text-ink">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        {/* a colophon, as on a caseback: the mark and the calibre under one champagne rule, nothing louder */}
        <div className="mt-24 flex flex-col items-center gap-4 text-center">
          <span aria-hidden className="h-px w-[120px] bg-champagne" />
          <StaticEmblem size={28} jewel className="text-ink" />
          <p className="dial-label text-[11px] text-ink-3">Unison · Calibre U-300</p>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6 text-xs text-ink-3">
          <p>
            UnisonHook: {site.hook.status} The sealed-auction exchange&apos;s mainnet beta ran from {site.beta} and has concluded.
          </p>
          <p>MIT licensed · Built for the Monad Metropolis hackathon</p>
        </div>
      </div>
    </footer>
  );
}
