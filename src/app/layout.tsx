import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { THEME_SCRIPT } from "@/lib/early";
import { BASE_PATH, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  applicationName: SITE_NAME,
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
};

// Midday's and Midnight's backgrounds (src/app/globals.css). The browser script sets a picked theme's.
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f5f8" },
    { media: "(prefers-color-scheme: dark)", color: "#05070a" },
  ],
};

/** The browser script (scripts/prepare.ts), at an address that changes when it does, so browsers can keep it. */
function siteScript() {
  const file = join(process.cwd(), "public", "site.js");
  const hash = existsSync(file) ? createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 10) : "0";
  return `${BASE_PATH}/site.js?v=${hash}`;
}

/** The next page is fetched and drawn while the pointer rests on its link, where the browser can (Chrome, Edge). */
const SPECULATION = {
  prerender: [
    {
      where: { and: [{ href_matches: `${BASE_PATH}/*` }, { not: { href_matches: `${BASE_PATH}/*.*` } }] },
      eagerness: "moderate",
    },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme script sets data-theme and data-accent before React looks at the page in `next dev`.
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {children}
        <script defer src={siteScript()} />
        <script type="speculationrules" dangerouslySetInnerHTML={{ __html: JSON.stringify(SPECULATION) }} />
      </body>
    </html>
  );
}
