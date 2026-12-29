import type { Comment, Element, ElementContent, Root, RootContent } from "hast";
import type { Root as MarkdownRoot } from "mdast";
import GithubSlugger from "github-slugger";
import { toString } from "hast-util-to-string";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { SKIP, visit } from "unist-util-visit";
import { highlight } from "@/lib/highlight";

export type Heading = { depth: 2 | 3; id: string; text: string };

/** Something wrong in a file, and the line it's on. */
export type Problem = { file: string; line?: number; message: string };

/** A Markdown file, read: its structure as HTML, not yet with this site's links and pictures. */
export type Parsed = {
  file: string;
  /** The first heading. It isn't in `tree`: the page shows it itself. */
  title: string;
  /** The sections, for "On this page". */
  headings: Heading[];
  /** Every #fragment a link can point at. */
  ids: Set<string>;
  tree: Root;
  problems: Problem[];
};

/** Where links and pictures go on this site. Each answers undefined when there's nothing at the address. */
export type Resolver = {
  link(url: string, from: string): { href: string; label?: string } | { problem: string } | undefined;
  picture(url: string, from: string): Promise<{ src: string; width: number; height: number } | undefined>;
  /** Where a name written as code leads, for text about an API: `GET /api/items`. */
  code?(code: string): string | undefined;
};

type Parent = Root | Element;

const isElement = (node: RootContent | ElementContent | undefined, ...tags: string[]): node is Element =>
  node?.type === "element" && (tags.length === 0 || tags.includes(node.tagName));

const isBlank = (node: RootContent) => node.type === "text" && !node.value.trim();

const element = (tagName: string, properties: Element["properties"], ...children: ElementContent[]): Element => ({
  type: "element",
  tagName,
  properties,
  children,
});

const text = (value: string): ElementContent => ({ type: "text", value });

const classes = (node: Element) => (Array.isArray(node.properties.className) ? node.properties.className.map(String) : []);

// ---------------------------------------------------------------------------------------------------------------------
// Reading

/** `title="compose.yaml"` after a code block's language, kept through to the HTML. */
function codeTitles() {
  return (tree: MarkdownRoot) => {
    visit(tree, "code", (node) => {
      const title = /(?:^|\s)title=(?:"([^"]*)"|'([^']*)')/.exec(node.meta ?? "");
      if (title) node.data = { ...node.data, hProperties: { dataTitle: title[1] ?? title[2] } };
    });
  };
}

const parser = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(codeTitles)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(rehypeRaw)
  // GitHub's own list of the HTML allowed in Markdown. Ids stay as written, so links to them work, and comments stay
  // until the tabs are read from them.
  .use(rehypeSanitize, {
    ...defaultSchema,
    clobberPrefix: "",
    allowComments: true,
    attributes: { ...defaultSchema.attributes, code: [...(defaultSchema.attributes?.code ?? []), "dataTitle"] },
  });

const ALERTS: Record<string, string> = {
  NOTE: "Note",
  TIP: "Tip",
  IMPORTANT: "Important",
  WARNING: "Warning",
  CAUTION: "Caution",
};

const comment = (node: RootContent, value: string) => node.type === "comment" && (node as Comment).value.trim().toLowerCase() === value;

export function parseMarkdown(markdown: string, file: string): Parsed {
  const problems: Problem[] = [];
  const report = (node: { position?: { start: { line: number } } } | undefined, message: string) =>
    problems.push({ file, line: node?.position?.start.line, message });

  const tree = parser.runSync(parser.parse(markdown)) as Root;

  // Headings get GitHub's ids, counted over the whole file as GitHub counts them.
  const ids = new Set<string>();
  const slugger = new GithubSlugger();
  visit(tree, "element", (node) => {
    if (/^h[1-6]$/.test(node.tagName)) {
      const id = slugger.slug(toString(node).trim());
      if (typeof node.properties.id === "string") ids.add(node.properties.id);
      node.properties.id = id;
      ids.add(id);
    } else {
      for (const name of [node.properties.id, node.tagName === "a" ? node.properties.name : undefined]) {
        if (typeof name === "string") ids.add(name);
      }
    }
  });

  // The first heading is the page's title.
  const first = tree.children.find((node) => !isBlank(node) && node.type !== "comment");
  let title = "";
  if (isElement(first, "h1")) {
    title = toString(first).trim();
    tree.children.splice(tree.children.indexOf(first), 1);
  } else {
    report(first, "the file must start with its title, a # heading");
  }

  dropContents(tree);
  readTabs(tree, report);

  let depth = 1;
  const headings: Heading[] = [];
  visit(tree, "element", (node) => {
    if (classes(node).includes("tabpanel")) return SKIP;
    if (!/^h[1-6]$/.test(node.tagName)) return;
    const level = Number(node.tagName[1]);
    const name = toString(node).trim();
    if (level === 1) report(node, `"${name}" is a second title: a page has one # heading`);
    else if (level > depth + 1) report(node, `"${name}" skips a heading level: ${"#".repeat(level)} after ${"#".repeat(depth)}`);
    if (!name) report(node, "a heading with no words");
    depth = level;
    if (level === 2 || level === 3) headings.push({ depth: level, id: String(node.properties.id), text: name });
  });

  visit(tree, "element", (node, index, parent) => {
    if (node.tagName === "blockquote" && parent && index !== undefined) {
      const alert = readAlert(node, report);
      if (alert) parent.children[index] = alert;
    } else if (node.tagName === "img" && !String(node.properties.alt ?? "").trim()) {
      report(node, `the picture ${node.properties.src} has no alternative text`);
    } else if (node.tagName === "code" && classes(node).includes("language-mermaid")) {
      report(node, "Mermaid diagrams aren't drawn here: use a picture");
    }
  });

  visit(tree, "comment", (_, index, parent) => {
    if (!parent || index === undefined) return;
    parent.children.splice(index, 1);
    return index;
  });

  return { file, title, headings, ids, tree, problems };
}

/**
 * The #fragments of a file that isn't a page here, for the links to it on GitHub. It reads only the headings: the
 * developer docs are long, and reading all of them takes many times as long as the whole guide.
 */
export function headingIds(markdown: string): Set<string> {
  const headings: string[] = [];
  const ids = new Set<string>();
  let fence: string | undefined;
  for (const line of markdown.split("\n")) {
    const mark = /^ {0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (mark && (!fence || mark.startsWith(fence))) fence = fence ? undefined : mark;
    if (fence) continue;
    if (/^ {0,3}#{1,6}\s/.test(line)) headings.push(line);
    for (const [, id] of line.matchAll(/<[a-z][^>]*\s(?:id|name)="([^"]+)"/gi)) ids.add(id);
  }
  const slugger = new GithubSlugger();
  const tree = parser.runSync(parser.parse(headings.join("\n\n"))) as Root;
  for (const node of tree.children) if (isElement(node)) ids.add(slugger.slug(toString(node).trim()));
  return ids;
}

/** Developer docs list their own sections under "Contents"; the page has "On this page" for that. */
function dropContents(tree: Root) {
  const start = tree.children.findIndex((node) => isElement(node, "h2") && toString(node).trim() === "Contents");
  if (start === -1) return;
  const length = tree.children.slice(start + 1).findIndex((node) => isElement(node, "h2"));
  tree.children.splice(start, length === -1 ? Infinity : length + 1);
}

/**
 * Tabs, written as comments around #### headings, which GitHub shows as plain sections:
 *
 *   <!-- tabs -->
 *   #### Linux
 *   #### Windows
 *   <!-- /tabs -->
 *
 * Each heading names its tab, and its #fragment opens it.
 */
function readTabs(tree: Root, report: (node: RootContent | undefined, message: string) => void) {
  let count = 0;
  let above: string | undefined;

  const read = (parent: Parent) => {
    const children = parent.children as RootContent[];
    for (let at = 0; at < children.length; at++) {
      const node = children[at];
      if (isElement(node, "h2", "h3")) above = String(node.properties.id);
      if (comment(node, "/tabs")) report(node, "<!-- /tabs --> without <!-- tabs --> before it");
      if (!comment(node, "tabs")) {
        if (isElement(node)) read(node);
        continue;
      }
      const end = children.findIndex((other, index) => index > at && comment(other, "/tabs"));
      if (end === -1) {
        report(node, "<!-- tabs --> isn't closed with <!-- /tabs -->");
        continue;
      }
      const inside = children.slice(at + 1, end).filter((child) => !isBlank(child));
      const tabs: { label: string; id: string; children: ElementContent[] }[] = [];
      for (const child of inside) {
        if (isElement(child, "h4")) tabs.push({ label: toString(child).trim(), id: String(child.properties.id), children: [] });
        else if (comment(child, "tabs")) report(child, "tabs inside tabs");
        else if (isElement(child, "h1", "h2", "h3")) report(child, `"${toString(child).trim()}" is inside tabs: a tab's name is a #### heading`);
        else if (tabs.length === 0) report(child, "text between <!-- tabs --> and its first #### heading");
        else tabs[tabs.length - 1].children.push(child as ElementContent);
      }
      if (tabs.length < 2) report(node, "tabs need two #### headings or more");
      if (new Set(tabs.map((tab) => tab.label)).size !== tabs.length) report(node, "two tabs with one name");
      children.splice(at, end - at + 1, tabGroup(tabs, ++count, above));
    }
  };
  read(tree);
}

function tabGroup(tabs: { label: string; id: string; children: ElementContent[] }[], group: number, above?: string) {
  const buttons = tabs.map((tab, index) =>
    element(
      "button",
      {
        type: "button",
        role: "tab",
        id: `tab-${group}-${index + 1}`,
        ariaControls: [tab.id],
        ariaSelected: index === 0 ? "true" : "false",
        tabIndex: index === 0 ? 0 : -1,
      },
      text(tab.label),
    ),
  );
  const panels = tabs.map((tab, index) =>
    element(
      "div",
      {
        role: "tabpanel",
        id: tab.id,
        className: ["tabpanel"],
        dataName: tab.label,
        ariaLabelledBy: [`tab-${group}-${index + 1}`],
        // Not a plain "hidden": the browser's own find still reaches the words, and opens the tab they're in.
        ...(index === 0 ? {} : { hidden: "until-found" as unknown as boolean }),
      },
      ...tab.children,
    ),
  );
  const label: Element["properties"] = above ? { ariaLabelledBy: [above] } : { ariaLabel: "Choices" };
  return element("div", { className: ["tabs"] }, element("div", { role: "tablist", className: ["tablist"], ...label }, ...buttons), ...panels);
}

/** GitHub's alerts: a quote whose first line is [!NOTE], [!TIP], [!IMPORTANT], [!WARNING] or [!CAUTION]. */
function readAlert(quote: Element, report: (node: Element, message: string) => void) {
  const first = quote.children.find((child) => isElement(child));
  const opening = isElement(first, "p") ? first.children[0] : undefined;
  if (!isElement(first) || opening?.type !== "text") return undefined;
  const mark = /^\s*\[!(\w+)\]([^\n]*)(\n|$)/.exec(opening.value);
  if (!mark) return undefined;
  const kind = mark[1].toUpperCase();
  const name = ALERTS[kind];
  if (!name) {
    report(quote, `[!${mark[1]}] isn't one of GitHub's alerts: ${Object.keys(ALERTS).join(", ")}`);
    return undefined;
  }
  if (mark[2].trim() || (!mark[3] && first.children.length > 1)) {
    report(quote, `[!${mark[1]}] must be alone on its line, or GitHub shows a plain quote`);
    return undefined;
  }
  opening.value = opening.value.slice(mark[0].length);
  const rest = first.children.every((child) => child.type === "text" && !child.value.trim())
    ? quote.children.filter((child) => child !== first)
    : quote.children;
  if (!rest.some((child) => isElement(child))) report(quote, `[!${mark[1]}] with nothing in it`);
  return element(
    "div",
    { className: ["callout", `callout-${kind.toLowerCase()}`], role: "note" },
    element("p", { className: ["callout-title"] }, text(name)),
    ...rest.filter((child) => isElement(child)),
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Writing

/** The file's links that lead nowhere, and its pictures that aren't there. */
export async function checkLinks(parsed: Parsed, resolver: Resolver): Promise<Problem[]> {
  const problems: Problem[] = [];
  const links: Element[] = [];
  visit(parsed.tree, "element", (node) => {
    if (node.tagName === "a" || node.tagName === "img") links.push(node);
  });
  for (const node of links) {
    const report = (message: string) => problems.push({ file: parsed.file, line: node.position?.start.line, message });
    const { href, src } = node.properties;
    if (typeof href === "string") {
      const found = resolver.link(href, parsed.file);
      if (found && "problem" in found) report(`the link to ${href}: ${found.problem}`);
    } else if (typeof src === "string" && !(await resolver.picture(src, parsed.file))) {
      report(`the picture ${src} isn't in docs/images`);
    }
  }
  return problems;
}

const stringifier = unified().use(rehypeStringify);

/** The page's HTML: links and pictures on this site, code colored, and tables that scroll in their own box. */
export async function renderMarkdown(parsed: Parsed, resolver: Resolver): Promise<string> {
  const tree = structuredClone(parsed.tree);
  const work: Promise<void>[] = [];

  visit(tree, "element", (node, index, parent) => {
    const { properties } = node;
    if (node.tagName === "a" && typeof properties.href === "string") {
      const found = resolver.link(properties.href, parsed.file);
      if (!found || "problem" in found) return;
      properties.href = found.href;
      // Developer docs name a file by its path, "[TRANSCODER.md](TRANSCODER.md)": here it's the page's name.
      if (found.label && /^[\w./-]+\.md$/.test(toString(node).trim())) node.children = [text(found.label)];
    } else if (node.tagName === "img" && typeof properties.src === "string") {
      const linked = isElement(parent as Element, "a");
      work.push(
        resolver.picture(properties.src, parsed.file).then((picture) => {
          if (!picture) return;
          node.properties = {
            src: picture.src,
            alt: properties.alt,
            // Its own size, so the page doesn't move when it arrives.
            width: picture.width,
            height: picture.height,
            loading: "lazy",
            decoding: "async",
          };
          // As wide as the text, up to its own width or the one written in the file, and never taller than most screens.
          const widest = properties.width ? Number.parseInt(String(properties.width), 10) : picture.width;
          const style = `max-width:min(100%,${widest}px,calc(38rem*${picture.width}/${picture.height}))`;
          if (linked || !parent || index === undefined) {
            node.properties.style = style;
            return;
          }
          // A press opens the picture on its own, at its full size.
          parent.children[index] = element("a", { href: picture.src, className: ["picture"], style }, node);
        }),
      );
      return SKIP;
    } else if (node.tagName === "table" && parent && index !== undefined) {
      labelCells(node);
      parent.children[index] = element("div", { className: ["table-box"] }, element("div", { className: ["table-scroll"] }, node));
      // Its cells can hold links, so they're still visited, from inside the box.
      return;
    } else if (node.tagName === "pre" && parent && index !== undefined) {
      const code = node.children.find((child) => isElement(child, "code"));
      if (!isElement(code)) return;
      work.push(
        codeBlock(code).then((block) => {
          parent.children[index] = block;
        }),
      );
      return SKIP;
    } else if (node.tagName === "code" && parent && index !== undefined && !isElement(parent as Element, "a")) {
      if (toString(node).length <= SHORT) node.properties.className = ["short"];
      const href = resolver.code?.(toString(node));
      if (href) parent.children[index] = element("a", { href }, node);
      return SKIP;
    } else if (/^h[2-6]$/.test(node.tagName) && node.properties.id && !hasLink(node)) {
      // The heading is a link to itself: something to copy, or to press on a phone.
      node.children = [element("a", { href: `#${node.properties.id}`, className: ["anchor"] }, ...node.children)];
      return SKIP;
    }
  });
  await Promise.all(work);
  return stringifier.stringify(tree);
}

/** A name written as code stays on one line up to this many characters. */
const SHORT = 24;

/**
 * What a table needs to be a list of rows on a phone (src/app/prose.css): each cell carries its column's name, and the
 * roles that `display: block` takes away.
 */
function labelCells(table: Element) {
  table.properties.role = "table";
  let labels: string[] = [];
  visit(table, "element", (node) => {
    if (node.tagName === "thead" || node.tagName === "tbody") node.properties.role = "rowgroup";
    // In search results, the columns' names would run into the first row.
    if (node.tagName === "thead") node.properties.dataPagefindIgnore = "";
    if (node.tagName !== "tr") return;
    node.properties.role = "row";
    const cells = node.children.filter((child) => isElement(child, "th", "td")) as Element[];
    const head = cells.every((cell) => cell.tagName === "th");
    if (head) labels = cells.map((cell) => toString(cell).trim());
    cells.forEach((cell, at) => {
      cell.properties.role = head ? "columnheader" : "cell";
      // "What it does" says nothing beside a sentence that does.
      if (!head && at > 0 && labels[at] && labels[at] !== "What it does") cell.properties.dataLabel = labels[at];
    });
  });
}

function hasLink(node: Element) {
  let found = false;
  visit(node, "element", (child) => {
    if (child.tagName === "a") found = true;
  });
  return found;
}

/** A code block with its title and its copy button (src/browser/copy.ts). */
async function codeBlock(code: Element) {
  const language = classes(code)
    .find((name) => name.startsWith("language-"))
    ?.slice("language-".length);
  const title = code.properties.dataTitle;
  const lines = await highlight(toString(code).replace(/\n$/, ""), language);
  const block = element("pre", { ...(language ? { dataLanguage: language } : {}) }, element("code", {}, ...lines));
  const copy = element("button", { type: "button", className: ["copy"], dataCopy: "code", dataPagefindIgnore: "" }, text("Copy"));
  if (!title) return element("div", { className: ["code"] }, block, copy);
  return element("figure", { className: ["code", "titled"] }, element("figcaption", {}, text(String(title))), text("\n"), copy, block);
}
