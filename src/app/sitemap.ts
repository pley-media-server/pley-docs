import type { MetadataRoute } from "next";
import { guide, pageUpdated } from "@/lib/guide";
import { reference } from "@/lib/openapi";
import { pageHref, REFERENCE, SITE_URL } from "@/lib/site";

// Built once, as out/sitemap.xml: pley.media/docs/sitemap.xml.
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const { pages } = guide();
  const api = reference();
  const dates = pages.map(pageUpdated).filter((date) => date !== undefined);
  // The front page lists every page, so it's as new as the newest.
  const newest = dates.map((date) => new Date(date)).sort((a, b) => b.getTime() - a.getTime())[0];
  return [
    { url: SITE_URL + pageHref(), ...(newest ? { lastModified: newest } : {}) },
    ...pages.map((page) => {
      const updated = pageUpdated(page);
      return { url: SITE_URL + pageHref(page.path), ...(updated ? { lastModified: updated } : {}) };
    }),
    ...(api ? [REFERENCE, ...api.areas.map(({ path }) => path)] : []).map((path) => ({ url: SITE_URL + pageHref(path) })),
  ];
}
