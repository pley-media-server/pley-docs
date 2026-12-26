import { posix } from "node:path";
import sharp from "sharp";
import { exportMarkdown } from "@/lib/export";
import { repositoryPath, resolveLink, type Targets } from "@/lib/links";
import { checkLinks, headingIds, parseMarkdown, renderMarkdown, type Problem, type Resolver } from "@/lib/markdown";
import { reference, referenceIds } from "@/lib/openapi";
import { type Group, type Page, PAGES_FILE, readPages } from "@/lib/pages";
import { BASE_PATH, pageHref, SITE_URL } from "@/lib/site";
import { contentPath, isFetched, perFile, source } from "@/lib/source";

const readGuide = perFile((text) => {
  const { groups, problems } = readPages(JSON.parse(text), source().files);
  const pages = groups.flatMap((group) => group.pages);
  return {
    groups,
    pages,
    problems,
    byPath: new Map(pages.map((page) => [page.path, page])),
    byFile: new Map(pages.map((page) => [page.file, page])),
  };
});

/** The guide's groups and pages, in the sidebar's order. */
export function guide() {
  if (!isFetched(PAGES_FILE)) {
    throw new Error(`The Pley repository has no ${PAGES_FILE}. PLEY_DIR=<folder> or PLEY_REF=<branch> picks another copy: see README.md.`);
  }
  return readGuide(PAGES_FILE);
}

/** A page named in this site's own code. A path that has no page stops the build. */
export function pageAt(path: string): Page {
  const page = guide().byPath.get(path);
  if (!page) throw new Error(`The guide has no page "${path}".`);
  return page;
}

const readDoc = perFile(parseMarkdown);
const readIds = perFile(headingIds);

const targets: Targets = {
  pageOf: (file) => guide().byFile.get(file),
  pageAt: (path) => guide().byPath.get(path),
  ids: (file) => {
    if (!file.endsWith(".md") || !isFetched(file)) return undefined;
    return guide().byFile.has(file) ? readDoc(file).ids : readIds(file);
  },
  isFile: (path) => source().files.has(path),
  isFolder: (path) => source().folders.has(path),
  get reference() {
    return reference() && referenceIds;
  },
};

/** docs/images/ in the repository is /docs/images/ here (scripts/prepare.ts copies it). */
const IMAGES = "docs/images/";

const resolver: Resolver = {
  link: (url, from) => resolveLink(url, from, targets),
  async picture(url, from) {
    const file = repositoryPath(url, from);
    if (!file?.startsWith(IMAGES) || !isFetched(file)) return undefined;
    const { width = 0, height = 0 } = await sharp(contentPath(file)).metadata();
    return { src: `${BASE_PATH}/images/${posix.relative(IMAGES, file)}`, width, height };
  },
};

/** A page's title: its first heading. */
export const pageTitle = (page: Page) => readDoc(page.file).title;

/** When a page last changed (ISO 8601), if Git said. */
export const pageUpdated = (page: Page): string | undefined => source().updated[page.file];

export async function loadPage(page: Page) {
  const parsed = readDoc(page.file);
  return {
    ...page,
    heading: parsed.title,
    headings: parsed.headings,
    updated: pageUpdated(page),
    html: await renderMarkdown(parsed, resolver),
  };
}

/** A page's Markdown, with whole addresses, for /docs/<path>.md. */
export const pageMarkdown = (page: Page) => perFileMarkdown(page.file);

const perFileMarkdown = perFile((text, file) =>
  exportMarkdown(text, (url, picture) => {
    if (picture) {
      const path = repositoryPath(url, file);
      return path?.startsWith(IMAGES) ? `${SITE_URL}${BASE_PATH}/images/${posix.relative(IMAGES, path)}` : url;
    }
    const link = resolveLink(url, file, targets);
    if (!link || "problem" in link) return url;
    if (link.href.startsWith("#")) return `${SITE_URL}${pageHref(guide().byFile.get(file)?.path)}${link.href}`;
    return link.href.startsWith("/") ? SITE_URL + link.href : link.href;
  }),
);

/** Everything wrong with the guide: pages.json, and each page's structure, links and pictures. */
export async function checkGuide(): Promise<string[]> {
  const { pages, problems } = guide();
  const found = problems.map((message) => `${PAGES_FILE}: ${message}`);
  const titles = new Map<string, Page>();
  for (const page of pages) {
    if (!isFetched(page.file)) {
      if (source().files.has(page.file)) found.push(`${PAGES_FILE}: ${page.path}: scripts/sync.ts doesn't fetch ${page.file}`);
      continue;
    }
    const parsed = readDoc(page.file);
    found.push(...[...parsed.problems, ...(await checkLinks(parsed, resolver))].map(describe));
    // Search engines show one title per page, so two pages can't share one.
    const title = (page.title ?? parsed.title).toLowerCase();
    const other = titles.get(title);
    if (other) found.push(`${page.file}: ${other.path} has the same title, "${page.title ?? parsed.title}"`);
    titles.set(title, page);
  }
  return found;
}

const describe = ({ file, line, message }: Problem) => `${file}${line ? `:${line}` : ""}: ${message}`;

export { type Group, type Page, targets };
