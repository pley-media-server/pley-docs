// Checks Pley's docs, then writes the files the site serves as they are into public/, which Git ignores: the docs'
// pictures, each page as Markdown, llms.txt, the script every page loads, and Cloudflare's _redirects and _headers.
//
//   bun scripts/prepare.ts          stops at anything wrong with the docs (`bun run build`)
//   bun scripts/prepare.ts --warn   says what's wrong and goes on (`bun run dev`)
//   bun scripts/prepare.ts --check  only checks (`bun run check:docs`)
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { START } from "../src/lib/front";
import { checkGuide, guide, pageMarkdown, targets } from "../src/lib/guide";
import { checkRedirects, REDIRECTS, redirectLines } from "../src/lib/redirects";
import { BASE_PATH, DESCRIPTION, markdownHref, pageHref, SITE_NAME, SITE_URL } from "../src/lib/site";
import { contentPath, isFetched } from "../src/lib/source";

const PUBLIC = resolve(import.meta.dir, "..", "public");
const only = (flag: string) => process.argv.includes(flag);

const { groups, pages, byPath } = guide();

const problems = await checkGuide();
problems.push(
  ...checkRedirects(REDIRECTS, (path) => {
    const page = byPath.get(path);
    return page && (targets.ids(page.file) ?? new Set());
  }).map((message) => `src/lib/redirects.ts: ${message}`),
  ...START.filter(({ path }) => !byPath.has(path)).map(({ path }) => `src/lib/front.ts: the guide has no page ${path}`),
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
  ].join("\n\n") + "\n",
);

// The one script pages load. Its address carries a hash of it (src/app/layout.tsx), so browsers can keep it for good.
const built = await Bun.build({ entrypoints: [resolve(import.meta.dir, "../src/browser/main.ts")], minify: true, target: "browser" });
if (!built.success) throw new AggregateError(built.logs, "The browser script doesn't build");
write("site.js", await built.outputs[0].text());

write("_redirects", `${redirectLines(REDIRECTS, pageHref).join("\n")}\n`);

const FOREVER = "  Cache-Control: public, max-age=31536000, immutable";
write(
  "_headers",
  [
    // Files whose names or addresses change with their contents.
    ...["_next/static/*", "site.js", "pagefind/index/*", "pagefind/fragment/*"].map((path) => `${BASE_PATH}/${path}\n${FOREVER}`),
    // The pages as Markdown are for people and assistants to read; search engines get the pages themselves.
    `${BASE_PATH}/*.md\n  X-Robots-Tag: noindex`,
  ].join("\n\n") + "\n",
);

console.log(`${pages.length} pages ready`);
