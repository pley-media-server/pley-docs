// Checks Pley's docs, then writes the files the site serves as they are into public/, which Git ignores: the docs'
// pictures, each page as Markdown, llms.txt, the script every page loads, and Cloudflare's _redirects and _headers.
//
//   bun scripts/prepare.ts          stops at anything wrong with the docs (`bun run build`)
//   bun scripts/prepare.ts --warn   says what's wrong and goes on (`bun run dev`)
//   bun scripts/prepare.ts --check  only checks (`bun run check:docs`)
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { AFTER, START } from "../src/lib/front";
import { checkGuide, guide, pageMarkdown, targets } from "../src/lib/guide";
import { areaTitle, OPENAPI_FILE, reference, REFERENCE_LABEL } from "../src/lib/openapi";
import { checkRedirects, REDIRECTS, redirectLines } from "../src/lib/redirects";
import { BASE_PATH, DESCRIPTION, markdownHref, OPENAPI_HREF, pageHref, SITE_NAME, SITE_URL } from "../src/lib/site";
import { contentPath, isFetched } from "../src/lib/source";

const PUBLIC = resolve(import.meta.dir, "..", "public");
const only = (flag: string) => process.argv.includes(flag);

const { groups, pages, byPath } = guide();

const api = reference();
const problems = await checkGuide();
problems.push(
  ...checkRedirects(REDIRECTS, (path) => {
    const page = byPath.get(path);
    return page && (targets.ids(page.file) ?? new Set());
  }).map((message) => `src/lib/redirects.ts: ${message}`),
  ...(api?.problems ?? []).map((message) => `the API's description: ${message}`),
  ...[...START, ...AFTER].filter(({ path }) => !byPath.has(path)).map(({ path }) => `src/lib/front.ts: the guide has no page ${path}`),
);
if (problems.length > 0) {
  console.error(`\n${problems.length} ${problems.length === 1 ? "problem" : "problems"} in the docs:\n`);
  for (const problem of problems) console.error(`  ${problem}`);
  console.error("");
  if (!only("--warn")) process.exit(1);
}
if (only("--check")) {
  console.log(`${pages.length} pages, no problems`);
  process.exit(0);
}

function write(file: string, text: string) {
  const to = join(PUBLIC, file);
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, text);
}

rmSync(PUBLIC, { recursive: true, force: true });
mkdirSync(PUBLIC, { recursive: true });

if (isFetched("docs/images")) cpSync(contentPath("docs/images"), join(PUBLIC, "images"), { recursive: true });
for (const page of pages) if (isFetched(page.file)) write(`${page.path}.md`, pageMarkdown(page));

write(
  "llms.txt",
  [
    `# ${SITE_NAME}`,
    `> ${DESCRIPTION}`,
    ...groups.map((group) =>
      [`## ${group.title}`, "", ...group.pages.map((page) => `- [${page.label}](${SITE_URL}${markdownHref(page.path)}): ${page.description}`)].join("\n"),
    ),
    ...(api
      ? [
          [
            `## ${REFERENCE_LABEL}`,
            "",
            `- [OpenAPI file](${SITE_URL}${OPENAPI_HREF}): The whole HTTP API as OpenAPI 3.1.`,
            ...api.areas.map((area) => `- [${areaTitle(area)}](${SITE_URL}${pageHref(area.path)}): ${area.description}`),
          ].join("\n"),
        ]
      : []),
  ].join("\n\n") + "\n",
);

if (api) write("api/openapi.json", readFileSync(contentPath(OPENAPI_FILE), "utf8"));

async function script(source: string, file: string) {
  const built = await Bun.build({ entrypoints: [resolve(import.meta.dir, "../src/browser", source)], minify: true, target: "browser" });
  if (!built.success) throw new AggregateError(built.logs, `${file} doesn't build`);
  write(file, await built.outputs[0].text());
}
// The one script pages load. Its address carries a hash of it (src/app/layout.tsx), so browsers can keep it for good.
await script("main.ts", "site.js");
// What it loads when someone opens the search.
await script("find.ts", "find.js");

write("_redirects", `${redirectLines(REDIRECTS, pageHref).join("\n")}\n`);

const SAFE = [
  "X-Content-Type-Options: nosniff",
  "Referrer-Policy: strict-origin-when-cross-origin",
  "X-Frame-Options: DENY",
  "Content-Security-Policy: base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'none'",
];
const FOREVER = "  Cache-Control: public, max-age=31536000, immutable";
write(
  "_headers",
  [
    // Files whose names or addresses change with their contents.
    ...["_next/static/*", "site.js", "pagefind/index/*", "pagefind/fragment/*"].map((path) => `${BASE_PATH}/${path}\n${FOREVER}`),
    // Nothing here is meant to be shown inside another site, or to load a page's scripts from elsewhere by a <base>.
    `${BASE_PATH}/*\n${SAFE.map((line) => `  ${line}`).join("\n")}`,
    // The pages as Markdown are for people and assistants to read; search engines get the pages themselves.
    ...["*.md", "llms.txt"].map((path) => `${BASE_PATH}/${path}\n  X-Robots-Tag: noindex`),
    // Tools that run in a browser, such as API explorers, can load the description from here.
    `${OPENAPI_HREF}\n  Access-Control-Allow-Origin: *\n  X-Robots-Tag: noindex`,
  ].join("\n\n") + "\n",
);

console.log(`${pages.length} pages ready`);
