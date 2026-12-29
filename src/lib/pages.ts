/** One page of the guide, as docs/guide/pages.json lists it. */
export type Page = {
  /** Its address under /docs, with no slash at either end. */
  path: string;
  /** Its name in the sidebar, and in links that name it. */
  label: string;
  /** One sentence for search engines. */
  description: string;
  /** A longer title for search results, instead of the page's own. */
  title?: string;
  /** Whether what it's about is still being tried out: "Beta" stands beside its name. */
  beta: boolean;
  /** Other words people search for, such as another product's name for it. Only search uses them. */
  keywords: string[];
  /** The page a reader needs after it, when that isn't the one below it in the sidebar. */
  next?: string;
  /** Its Markdown file, from the root of the Pley repository. */
  file: string;
  /** The title of its group in the sidebar. */
  group: string;
};

export type Group = { title: string; /** Its #fragment on the front page. */ id: string; pages: Page[] };

export const GUIDE = "docs/guide";
export const PAGES_FILE = `${GUIDE}/pages.json`;
export const DESCRIPTION_LENGTH = 155;

/** Addresses the site keeps for itself: pictures, search, link previews, Next's files, and the API reference. */
const RESERVED = /^(images|pagefind|og|_next|404|docs|llms\.txt|api\/reference)(\/|$)/;
const PATH = /^[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)*$/;

export const slug = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * Reads pages.json, and says everything that's wrong with it. `files` lists the repository's files: every page needs
 * one, and every Markdown file of the guide needs a page.
 */
export function readPages(data: unknown, files: ReadonlySet<string>): { groups: Group[]; problems: string[] } {
  const problems: string[] = [];
  const groups: Group[] = [];
  const written = (data as { groups?: unknown })?.groups;
  if (!Array.isArray(written) || written.length === 0) return { groups, problems: ["there are no groups"] };

  const seen = new Set<string>();
  const nexts: { path: string; next: string }[] = [];
  const once = (kind: string, value: string, where: string) => {
    const key = `${kind} ${value}`.toLowerCase();
    if (seen.has(key)) problems.push(`${where}: another one has the ${kind} "${value}"`);
    seen.add(key);
  };

  for (const group of written as { title?: unknown; pages?: unknown }[]) {
    const title = typeof group.title === "string" ? group.title.trim() : "";
    if (!title) problems.push("a group has no title");
    else once("group title", title, title);
    if (!Array.isArray(group.pages) || group.pages.length === 0) {
      problems.push(`${title || "a group"}: it has no pages`);
      continue;
    }
    const pages: Page[] = [];
    for (const page of group.pages as Record<string, unknown>[]) {
      const { path, label, description, title: longer, beta = false, keywords = [], next } = page;
      if (typeof path !== "string" || !PATH.test(path)) {
        problems.push(`${title}: the path ${JSON.stringify(path)} isn't lowercase words joined by hyphens and slashes`);
        continue;
      }
      const report = (message: string) => problems.push(`${path}: ${message}`);
      const file = typeof page.file === "string" ? page.file : `${GUIDE}/${path}.md`;
      if (RESERVED.test(path)) report("the site uses this address for something else");
      if (typeof label !== "string" || !label.trim()) report("it has no label");
      // Two groups can each have a "Live TV" page; their paths and titles differ.
      else once(`label in ${title}`, label, path);
      if (typeof description !== "string" || !description.trim()) report("it has no description");
      else {
        once("description", description, path);
        if (description.length > DESCRIPTION_LENGTH) report(`its description has ${description.length} characters, and search results show ${DESCRIPTION_LENGTH}`);
      }
      if (longer !== undefined && (typeof longer !== "string" || !longer.trim())) report("its title is empty");
      if (next !== undefined && typeof next !== "string") report("its next page isn't a path");
      if (typeof next === "string") nexts.push({ path, next });
      if (typeof beta !== "boolean") report("beta is true or false");
      const words = Array.isArray(keywords) ? keywords.filter((word) => typeof word === "string" && word.trim()) : [];
      if (!Array.isArray(keywords) || words.length !== keywords.length) report("its keywords aren't a list of words");
      if (!files.has(file)) report(`there's no file ${file}`);
      once("path", path, path);
      once("file", file, path);
      pages.push({
        path,
        label: String(label ?? path),
        description: String(description ?? ""),
        ...(typeof longer === "string" ? { title: longer } : {}),
        beta: beta === true,
        keywords: words as string[],
        ...(typeof next === "string" ? { next } : {}),
        file,
        group: title,
      });
    }
    groups.push({ title, id: slug(title), pages });
  }

  for (const { path, next } of nexts) {
    if (next === path || !seen.has(`path ${next}`)) problems.push(`${path}: its next page, ${next}, isn't another page`);
  }
  for (const file of files) {
    if (file.startsWith(`${GUIDE}/`) && file.endsWith(".md") && !seen.has(`file ${file}`.toLowerCase())) {
      problems.push(`${file} isn't in pages.json`);
    }
  }
  return { groups, problems };
}
