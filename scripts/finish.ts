// Takes Next.js's browser code out of the built pages, after `next build` and before Pagefind reads them.
//
// Every page is a server component: Next.js has nothing left to do in the browser, but it still adds React, its router
// and a second copy of each page's contents, some 200 KB. What a page needs is in src/browser, one small script.
// So a component marked "use client" would do nothing here: test/site.test.ts refuses them.
import { readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { FOLD_SCRIPT, SIDEBAR_SCRIPT, TABS_SCRIPT, THEME_SCRIPT } from "../src/lib/early";
import { BASE_PATH } from "../src/lib/site";

const OUT = resolve(import.meta.dir, "..", "out");
const files = (pattern: string, onlyFiles = true) => [...new Bun.Glob(pattern).scanSync({ cwd: OUT, onlyFiles })].map((file) => file.replaceAll("\\", "/"));

const OWN = new Set([FOLD_SCRIPT, THEME_SCRIPT, SIDEBAR_SCRIPT, TABS_SCRIPT]);
/** What Next.js and React write: the page's contents for their router, and the mark that they're ready. */
const THEIRS = /__next_f|__next_r|\$R[A-Z]|"TURBOPACK"/;

const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;
const PRELOADS = /<link\b(?=[^>]*\brel="preload")(?=[^>]*\bas="script")[^>]*>/g;
const FONT = /<link\b(?=[^>]*\brel="preload")(?=[^>]*\bas="font")[^>]*>/g;

function strip(html: string, file: string) {
  const scripts = html.replace(PRELOADS, "").replace(SCRIPT, (tag, attributes: string, code: string) => {
    if (/type="(application\/ld\+json|speculationrules)"/.test(attributes) || OWN.has(code)) return tag;
    const src = /\bsrc="([^"]*)"/.exec(attributes)?.[1];
    if (src?.startsWith(`${BASE_PATH}/site.js`)) return tag;
    if (src?.startsWith(`${BASE_PATH}/_next/`) || (!src && THEIRS.test(code))) return "";
    throw new Error(`${file}: a script this step doesn't know: ${tag.slice(0, 200)}`);
  });
  // The second font is the one for code (src/app/layout.tsx): a page without any doesn't fetch it early.
  if (/<(code|pre)\b/.test(scripts)) return scripts;
  let fonts = 0;
  return scripts.replace(FONT, (tag) => (fonts++ === 0 ? tag : ""));
}

/** The site's own ids start with "ui-", so that a heading such as "Search" can have its own. */
function checkIds(html: string, file: string) {
  const ids = new Set<string>();
  for (const [, id] of html.matchAll(/<[a-z][^>]*?\sid="([^"]+)"/g)) {
    if (ids.has(id)) throw new Error(`${file}: two things have the id "${id}"`);
    ids.add(id);
  }
}

// "404" and "_not-found" are the not-found page at addresses of its own; Cloudflare uses 404.html.
for (const folder of ["404", "_not-found"]) rmSync(join(OUT, folder), { recursive: true, force: true });

const pages = files("**/*.html");
const sizes = pages.map((file) => {
  const path = join(OUT, file);
  const html = strip(readFileSync(path, "utf8"), file);
  checkIds(html, file);
  writeFileSync(path, html);
  return { file, size: html.length, gzip: gzipSync(html).length };
});

// The router's copies of the pages, and the code nothing loads any more.
for (const file of files("**/*.txt")) if (file !== "llms.txt") rmSync(join(OUT, file));
for (const file of files("**/__next.*", false)) rmSync(join(OUT, file), { recursive: true, force: true });
for (const file of files("_next/**/*.js")) rmSync(join(OUT, file));

const kb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;
const weigh = (list: string[]) => list.reduce((sum, file) => sum + gzipSync(readFileSync(join(OUT, file))).length, 0);
const middle = sizes.sort((a, b) => a.gzip - b.gzip)[Math.floor(sizes.length / 2)];
const largest = sizes[sizes.length - 1];
console.log(
  `${pages.length} pages. Compressed: ${kb(weigh(["site.js"]))} of JavaScript (${kb(statSync(join(OUT, "site.js")).size)} before), ` +
    `${kb(weigh(files("_next/static/**/*.css")))} of CSS, ${kb(middle.gzip)} for a middling page, ${kb(largest.gzip)} for the largest (${largest.file})`,
);
