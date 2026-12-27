import { describe, expect, test } from "bun:test";
import { exportMarkdown } from "@/lib/export";
import { resolveLink, type Targets } from "@/lib/links";
import { checkLinks, headingIds, parseMarkdown, renderMarkdown, type Resolver } from "@/lib/markdown";
import type { Page } from "@/lib/pages";

const FILE = "docs/guide/server/backups.md";

const page = (path: string, label: string): Page => ({
  path,
  label,
  description: "",
  beta: false,
  keywords: [],
  file: `docs/guide/${path}.md`,
  group: "Run the server",
});
const pages = [page("server/backups", "Backups"), page("install/docker", "Docker")];
const ids: Record<string, string[]> = { "docs/guide/server/backups.md": ["restore"], "docs/guide/install/docker.md": ["update"], "SECURITY.md": ["reports"] };
const targets: Targets = {
  pageOf: (file) => pages.find((one) => one.file === file),
  pageAt: (path) => pages.find((one) => one.path === path),
  ids: (file) => ids[file] && new Set(ids[file]),
  isFile: (path) => path in ids || ["docs/guide/draft.md", "docs/API.md", "scripts/reload.ps1"].includes(path),
  isFolder: (path) => path === "deploy",
  reference: (path) => (path === "api/reference" ? new Set() : path === "api/reference/playlists" ? new Set(["createPlaylist"]) : undefined),
};
const resolver: Resolver = {
  link: (url, from) => resolveLink(url, from, targets),
  picture: async (url) => (url.endsWith("home.webp") ? { src: "/docs/images/home.webp", width: 1600, height: 900 } : undefined),
};

const parse = (markdown: string) => parseMarkdown(`# Title\n\n${markdown}`, FILE);
const html = async (markdown: string) => (await renderMarkdown(parse(markdown), resolver)).trim();
/** What's wrong with some Markdown, with the line in it. */
const wrong = async (markdown: string) => {
  const parsed = parse(markdown);
  return [...parsed.problems, ...(await checkLinks(parsed, resolver))].map(({ line, message }) => `${(line ?? 0) - 2}: ${message}`);
};

describe("headings", () => {
  test("the first is the title, and the others are the page's sections with GitHub's ids", () => {
    const parsed = parse("## Set it up\n\n### On `Linux`\n\n## Set it up\n\n#### Detail");
    expect(parsed.title).toBe("Title");
    expect(parsed.headings).toEqual([
      { depth: 2, id: "set-it-up", text: "Set it up" },
      { depth: 3, id: "on-linux", text: "On Linux" },
      { depth: 2, id: "set-it-up-1", text: "Set it up" },
    ]);
    expect(parsed.problems.map(({ message }) => message)).toEqual(['"Detail" skips a heading level: #### after ##']);
  });

  test("a file without a title, and one with two, are problems", async () => {
    expect(parseMarkdown("Words", FILE).problems).toHaveLength(1);
    expect(await wrong("# Another")).toEqual(['1: "Another" is a second title: a page has one # heading']);
  });

  test("each links to itself", async () => {
    expect(await html("## Restore")).toBe('<h2 id="restore"><a href="#restore" class="anchor">Restore</a></h2>');
  });

  test("the quick reading of a long file finds the same ids", () => {
    const markdown = "# One\n\n## Two `three`\n\n```sh\n# not a heading\n```\n\n## Two `three`\n\n<a id=\"own\"></a>\n";
    expect([...headingIds(markdown)].sort()).toEqual([...parseMarkdown(markdown, FILE).ids].sort());
  });
});

describe("links", () => {
  const to = (url: string) => resolveLink(url, FILE, targets);

  test("to a page's file go to the page, and to any other file go to GitHub", () => {
    expect(to("../install/docker.md#update")).toEqual({ href: "/docs/install/docker/#update", label: "Docker" });
    expect(to("../../../SECURITY.md#reports")).toEqual({ href: "https://github.com/pley-media-server/pley/blob/master/SECURITY.md#reports" });
    expect(to("../../../scripts/reload.ps1")).toEqual({ href: "https://github.com/pley-media-server/pley/blob/master/scripts/reload.ps1" });
    expect(to("../../../deploy/")).toEqual({ href: "https://github.com/pley-media-server/pley/tree/master/deploy" });
    expect(to("https://example.com/a.md")).toBeUndefined();
  });

  test("by a whole address come back to the site", () => {
    expect(to("https://pley.media/docs/install/docker/#update")).toEqual({ href: "/docs/install/docker/#update", label: "Docker" });
    expect(to("https://github.com/pley-media-server/pley/blob/master/docs/guide/install/docker.md")).toEqual({
      href: "/docs/install/docker/",
      label: "Docker",
    });
    expect(to("https://pley.media/docs/api/reference/playlists/#createPlaylist")).toEqual({ href: "/docs/api/reference/playlists/#createPlaylist" });
  });

  test("to the API reference go to GitHub when the docs came without one", () => {
    expect(resolveLink("https://pley.media/docs/api/reference/", FILE, { ...targets, reference: undefined })).toEqual({
      href: "https://github.com/pley-media-server/pley/blob/master/docs/API.md",
    });
  });

  test("that lead nowhere are named, with their line", async () => {
    expect(await wrong("[a](../nothing.md)\n\n[b](../install/docker.md#gone)\n\n[c](#gone)\n\n[d](/docs/apps/)\n\n[e](../draft.md)\n\n[f](https://pley.media/docs/gone/)\n\n[g](https://pley.media/docs/api/reference/gone/)")).toEqual([
      "1: the link to ../nothing.md: the guide has no such page",
      "3: the link to ../install/docker.md#gone: docs/guide/install/docker.md has no heading #gone",
      "5: the link to #gone: docs/guide/server/backups.md has no heading #gone",
      "7: the link to /docs/apps/: it starts with a slash, which GitHub can't follow: write it relative to this file",
      "9: the link to ../draft.md: that file isn't in pages.json",
      "11: the link to https://pley.media/docs/gone/: the docs have no page /gone/",
      "13: the link to https://pley.media/docs/api/reference/gone/: the API reference has no page /api/reference/gone/",
    ]);
  });

  test("named by a file's path take the page's name", async () => {
    expect(await html("[docker.md](../install/docker.md)")).toBe('<p><a href="/docs/install/docker/">Docker</a></p>');
  });
});

describe("pictures", () => {
  test("get their size, so the page doesn't move as they arrive", async () => {
    const out = await html("![The home page](../../images/home.webp)");
    expect(out).toContain('src="/docs/images/home.webp" alt="The home page" width="1600" height="900" loading="lazy"');
  });

  test("need words for people who can't see them, and a file", async () => {
    expect(await wrong("![](../../images/home.webp)")).toEqual(["1: the picture ../../images/home.webp has no alternative text"]);
    expect((await wrong("![Gone](../../images/gone.webp)"))[0]).toContain("gone.webp");
  });
});

describe("alerts", () => {
  test("are callouts with their name", async () => {
    expect(await html("> [!WARNING]\n> Back up first.")).toBe(
      '<div class="callout callout-warning" role="note"><p class="callout-title">Warning</p><p>Back up first.</p></div>',
    );
  });

  test("hold more than words", async () => {
    const out = await html("> [!TIP]\n> One:\n>\n> - `a`\n");
    expect(out).toContain('callout-tip"');
    expect(out).toContain('<li><code class="short">a</code></li>');
  });

  test("that GitHub wouldn't show are problems, and other quotes stay quotes", async () => {
    expect((await wrong("> [!DANGER]\n> No."))[0]).toContain("isn't one of GitHub's alerts");
    expect((await wrong("> [!NOTE] Words here"))[0]).toContain("alone on its line");
    expect(await html("> A quote.")).toContain("<blockquote>");
  });
});

describe("tabs", () => {
  const TABS = "## Install\n\n<!-- tabs -->\n\n#### Linux\n\nOne\n\n#### Windows\n\nTwo\n\n<!-- /tabs -->\n\nAfter";

  test("are #### headings between comments, the first one open", async () => {
    const out = await html(TABS);
    expect(out).toContain('<div role="tablist" class="tablist" aria-labelledby="install">');
    expect(out).toContain('<button type="button" role="tab" id="tab-1-1" aria-controls="linux" aria-selected="true" tabindex="0">Linux</button>');
    expect(out).toContain('id="windows" class="tabpanel" data-name="Windows" aria-labelledby="tab-1-2" hidden="until-found"');
    expect(out).not.toContain("<h4");
    expect(out).not.toContain("<!--");
    expect(out.endsWith("<p>After</p>")).toBe(true);
  });

  test("keep their fragments, and stay out of the page's sections", () => {
    const parsed = parse(TABS);
    expect(parsed.ids.has("windows")).toBe(true);
    expect(parsed.headings.map(({ text }) => text)).toEqual(["Install"]);
  });

  test("written wrong are problems", async () => {
    expect((await wrong("## A\n\n<!-- tabs -->\n\n#### One\n"))[0]).toContain("isn't closed");
    expect((await wrong("## A\n\n<!-- tabs -->\n\n#### One\n\nx\n\n<!-- /tabs -->"))[0]).toContain("two #### headings or more");
    expect((await wrong("## A\n\n<!-- tabs -->\n\nWords\n\n#### One\n\n#### Two\n\n<!-- /tabs -->"))[0]).toContain("its first #### heading");
  });
});

describe("tables and code", () => {
  test("a table is in a box that scrolls, with its columns as they're aligned", async () => {
    const out = await html("| A | B |\n|---|:-:|\n| [x](../install/docker.md) | 2 |");
    expect(out).toStartWith('<div class="table-box"><div class="table-scroll"><table role="table">');
    // On a phone a row is a list: its cells say their column, and keep what they are for screen readers.
    expect(out).toContain('<td align="center" role="cell" data-label="B">2</td>');
    expect(out).toContain('<th role="columnheader">A</th>');
    expect(out).toContain('<a href="/docs/install/docker/">x</a>');
  });

  test("code has its language's colors, a title and a copy button", async () => {
    const out = await html('```yaml title="compose.yaml"\nimage: pley # latest\n```');
    expect(out).toContain('<figure class="code titled"><figcaption>compose.yaml</figcaption>');
    expect(out).toContain('data-copy="code"');
    expect(out).toContain('<pre data-language="yaml">');
    expect(out).toContain('<span class="c"># latest</span>');
    expect(out).not.toContain("style=");
  });

  test("scripts and styles in the Markdown don't get through", async () => {
    const out = await html('<script>alert(1)</script>\n\n<p onclick="x()" style="color:red">Words</p>\n\n<details><summary>More</summary>\n\nPress <kbd>K</kbd>\n\n</details>');
    expect(out).not.toMatch(/script|onclick|style/);
    expect(out).toContain("<details><summary>More</summary>");
    expect(out).toContain("<kbd>K</kbd>");
  });
});

test("the copy for reading elsewhere has whole addresses, and no comments", () => {
  const out = exportMarkdown("# A\n\n<!-- tabs -->\n#### Linux\n\n[Docker](../install/docker.md) and `[not](a.md)`\n\n<!-- /tabs -->\n", (url) => `https://pley.media/${url}`);
  expect(out).toBe("# A\n\n#### Linux\n\n[Docker](https://pley.media/../install/docker.md) and `[not](a.md)`\n");
});
