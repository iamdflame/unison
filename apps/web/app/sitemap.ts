import type { MetadataRoute } from "next";
import { site } from "@/lib/content/site";
import { GAP_NUMBERS } from "@/lib/content/research/story";

/** The public, indexable pages. The trading app and the lab are not indexed. */
export default function sitemap(): MetadataRoute.Sitemap {
  const weekly = new Set(["", "/research"]);
  const pages: [string, number][] = [
    ["", 1],
    ["/hook", 0.9],
    ["/research", 0.9],
    ...GAP_NUMBERS.map((n): [string, number] => [`/research/monday-gap-${n}`, 0.7]),
    ["/auction", 0.5],
    ["/fairness", 0.5],
    ["/developers", 0.5],
    ["/challenge", 0.5],
    ["/status", 0.3],
    ["/brand", 0.4],
    ["/legal/terms", 0.2],
    ["/legal/privacy", 0.2],
    ["/legal/risk", 0.3],
  ];
  return pages.map(([path, priority]) => ({ url: `${site.url}${path}`, changeFrequency: weekly.has(path) ? "weekly" : "monthly", priority }));
}
