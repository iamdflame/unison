import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ReactNode } from "react";
import { ImageResponse } from "next/og";
import { MARK_PARTS } from "@/components/brand/geometry";
import { WORDMARK } from "@/components/brand/glyphs";

/**
 * The card a link unfurls into, in Nocturne: the mark with a lume ball and the wordmark, a small line naming the
 * page, the one sentence or number set in Bodoni, a line under it, and a champagne rule. Image files can't read
 * the site's CSS tokens, so the Nocturne values are spelled here once (globals.css is the source).
 */
export const OG_SIZE = { width: 1200, height: 630 };
export const NOCTURNE = { bg: "#0b0c10", ink: "#eef0f4", ink2: "#a9b0bc", ink3: "#888d92", accent: "#92aae1", lume: "#b6e4fd", champagne: "#d8c9a4" };

const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));

export async function ogCard({ kicker, title, titleSize = 88, sub, figure }: { kicker?: string; title: string[]; titleSize?: number; sub?: string; figure?: ReactNode }) {
  const [bodoni, mona] = await Promise.all([font("BodoniModa-96-400.ttf"), font("MonaSans-400.ttf")]);
  const w = WORDMARK.display;
  const c = NOCTURNE;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: c.bg, color: c.ink, padding: "60px 76px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
            <svg width="44" height="44" viewBox="0 0 48 48">
              {MARK_PARTS.map((p, i) => (
                <path key={i} d={p.d} fill={p.role === "ball" ? c.lume : c.ink} />
              ))}
            </svg>
            <svg width={(w.width / 1550) * 24} height="24" viewBox={`${w.left} ${w.top} ${w.width} ${w.bottom - w.top}`}>
              <path d={w.d} fill={c.ink} />
            </svg>
          </div>
          {kicker && <div style={{ fontFamily: "Mona", fontSize: 24, color: c.ink3 }}>{kicker}</div>}
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {title.map((t, i) => (
            <div key={i} style={{ fontFamily: "Bodoni", fontSize: titleSize, lineHeight: 1.04, letterSpacing: "-0.02em" }}>
              {t}
            </div>
          ))}
          {figure && <div style={{ display: "flex", marginTop: 30 }}>{figure}</div>}
          {sub && <div style={{ fontFamily: "Mona", fontSize: 27, lineHeight: 1.35, color: c.ink2, marginTop: 30, maxWidth: 1000 }}>{sub}</div>}
        </div>
        <div style={{ display: "flex", height: 1, background: `linear-gradient(90deg, ${c.champagne} 0%, rgba(216,201,164,0) 70%)` }} />
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Bodoni", data: bodoni, weight: 400, style: "normal" },
        { name: "Mona", data: mona, weight: 400, style: "normal" },
      ],
    },
  );
}
