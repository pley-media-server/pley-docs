import { posix } from "node:path";
import type { Page } from "@/lib/pages";
import { DOCS_URL, GITHUB, githubFile, githubFolder, pageHref, REFERENCE } from "@/lib/site";

/** What a link can point at: the site's pages, and the files of the Pley repository. Paths are from its root. */
export type Targets = {
  pageOf(file: string): Page | undefined;
  pageAt(path: string): Page | undefined;
  /** The #fragments of a Markdown file, or undefined if it wasn't fetched. */
  ids(file: string): ReadonlySet<string> | undefined;
  isFile(path: string): boolean;
  isFolder(path: string): boolean;
  /**
   * The #fragments of a page of the API reference, by its path, or undefined if it has no such page. Left out when Pley's
   * docs came without an API description, so there is no reference.
   */
  reference?(path: string): ReadonlySet<string> | undefined;
};

export type Link = { href: string; label?: string } | { problem: string };

const ABSOLUTE = /^[a-z][a-z0-9+.-]*:|^\/\//i;
/** A file of the Pley repository on GitHub, by its full address: its path, and its #fragment. */
const ON_GITHUB = new RegExp(`^${GITHUB.replaceAll(".", "\\.")}/(?:blob|tree)/(?:master|main)/([^#?]+)(#.*)?$`);
/** A page of this site, by its full address. */
const ON_SITE = new RegExp(`^${DOCS_URL.replaceAll(".", "\\.")}(?:/([^#?]*))?(#.*)?$`);

function decode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** A relative address in the file `from`, as a path from the repository's root. Undefined if it leaves it. */
export function repositoryPath(url: string, from: string) {
  const target = posix.normalize(posix.join(posix.dirname(from), decode(url))).replace(/\/$/, "");
  return target.startsWith("..") ? undefined : target;
}

/**
 * Where a link written in the file `from` goes on this site: a page's file is the page, any other file of the
 * repository is on GitHub, and other sites stay as they are (undefined).
 */
export function resolveLink(url: string, from: string, targets: Targets): Link | undefined {
  const site = ON_SITE.exec(url);
  if (site) {
    const path = (site[1] ?? "").replace(/\/$/, "");
    if (!path) return { href: pageHref() + (site[2] ?? "") };
    if (path === REFERENCE || path.startsWith(`${REFERENCE}/`)) return toReference(path, site[2] ?? "", targets);
    const page = targets.pageAt(path);
    return page ? toPage(page, site[2] ?? "", targets) : { problem: `the docs have no page /${path}/` };
  }

  const github = ON_GITHUB.exec(url);
  if (!github && ABSOLUTE.test(url)) return undefined;
  if (url.startsWith("/")) return { problem: "it starts with a slash, which GitHub can't follow: write it relative to this file" };

  const hashAt = url.indexOf("#");
  const hash = github ? (github[2] ?? "") : hashAt === -1 ? "" : url.slice(hashAt);
  const relative = hashAt === -1 ? url : url.slice(0, hashAt);
  const path = github ? decode(github[1]).replace(/\/$/, "") : relative ? repositoryPath(relative, from) : from;
  if (path === undefined) return { problem: "it leaves the Pley repository" };

  const page = targets.pageOf(path);
  if (page) return path === from && !relative && !github ? (known(path, hash, targets) ?? { href: hash }) : toPage(page, hash, targets);
  if (path.startsWith("docs/guide/") && path.endsWith(".md")) {
    return { problem: targets.isFile(path) ? "that file isn't in pages.json" : "the guide has no such page" };
  }
  if (targets.isFile(path)) return known(path, hash, targets) ?? { href: githubFile(path) + hash };
  if (targets.isFolder(path)) return { href: githubFolder(path) + hash };
  return { problem: `the Pley repository has no ${path}` };
}

function toReference(path: string, hash: string, targets: Targets): Link {
  // Without a reference, the long document it came from stands in for it.
  if (!targets.reference) return { href: githubFile("docs/API.md") };
  const ids = targets.reference(path);
  if (!ids) return { problem: `the API reference has no page /${path}/` };
  if (hash && !ids.has(decode(hash.slice(1)))) return { problem: `/${path}/ has nothing at ${hash}` };
  return { href: pageHref(path) + hash };
}

function toPage(page: Page, hash: string, targets: Targets): Link {
  return known(page.file, hash, targets) ?? { href: pageHref(page.path) + hash, label: page.label };
}

/** The problem with a #fragment, if it's not in the file. */
function known(file: string, hash: string, targets: Targets) {
  const id = decode(hash.slice(1));
  const ids = id ? targets.ids(file) : undefined;
  return ids && !ids.has(id) ? { problem: `${file} has no heading #${id}` } : undefined;
}
