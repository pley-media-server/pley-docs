import type { Metadata } from "next";
import { BASE_PATH, cardHref, DESCRIPTION, DOCS_URL, pageHref, SITE_NAME, SITE_URL } from "@/lib/site";

type About = {
  /** Where it is under /docs. Empty for the front page. */
  path?: string;
  /** Without the site's name, which is added. */
  title: string;
  description: string;
  /** The page as Markdown, if it has one. */
  markdown?: string;
};

/** A page's title, description, canonical address and link preview. For the API reference's pages too. */
export function pageMetadata({ path, title, description, markdown }: About): Metadata {
  const url = pageHref(path);
  const image = { url: cardHref(path), width: 1200, height: 630, alt: path ? `${title}, in Pley's docs` : "Pley docs: install, set up and use Pley" };
  return {
    // Next adds the site's name to a page's title, and not to the front page's own.
    title,
    description,
    alternates: { canonical: url, ...(markdown ? { types: { "text/markdown": markdown } } : {}) },
    openGraph: { type: path ? "article" : "website", url, title, description, siteName: SITE_NAME, locale: "en_US", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

const WEBSITE = { "@type": "WebSite", "@id": `${DOCS_URL}/#website`, name: SITE_NAME, url: `${DOCS_URL}/`, description: DESCRIPTION, inLanguage: "en" };
const PUBLISHER = { "@type": "Organization", name: "Pley", url: SITE_URL, logo: `${SITE_URL}${BASE_PATH}/apple-icon.png` };

/** Structured data for search engines, as one <script>. */
export function JsonLd({ data }: { data: object[] }) {
  const json = JSON.stringify({ "@context": "https://schema.org", "@graph": data });
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json.replace(/</g, "\\u003c") }} />;
}

export const websiteData = () => ({ ...WEBSITE, publisher: PUBLISHER });

/** `crumbs`: the pages above it, and itself last, as the page shows them. */
export function articleData({ path, title, description, updated, crumbs }: About & { path: string; updated?: string; crumbs: { name: string; href: string }[] }) {
  const url = SITE_URL + pageHref(path);
  return [
    {
      "@type": "TechArticle",
      headline: title,
      description,
      url,
      mainEntityOfPage: url,
      image: SITE_URL + cardHref(path),
      ...(updated ? { dateModified: updated } : {}),
      inLanguage: "en",
      isPartOf: WEBSITE,
      author: PUBLISHER,
      publisher: PUBLISHER,
    },
    {
      "@type": "BreadcrumbList",
      // Each needs an address of its own, which a group of pages doesn't have: it's only a place on the front page.
      itemListElement: crumbs
        .filter((crumb) => !crumb.href.includes("#"))
        .map((crumb, index) => ({ "@type": "ListItem", position: index + 1, name: crumb.name, item: SITE_URL + crumb.href })),
    },
  ];
}
