import { describe, expect, test } from "bun:test";
import { readPages } from "@/lib/pages";
import { checkRedirects, OLD_PAGES, REDIRECTS, redirectLines } from "@/lib/redirects";
import { pageHref } from "@/lib/site";

const FILES = new Set(["docs/guide/pages.json", "docs/guide/quick-start.md", "docs/guide/install/docker.md", "docs/API.md"]);
const start = { path: "quick-start", label: "Quick start", description: "Install Pley and play a movie." };
const docker = { path: "install/docker", label: "Docker", description: "Run Pley from its image.", beta: true, keywords: ["Portainer"] };
const api = { path: "develop/api", label: "API", description: "Every request.", file: "docs/API.md", title: "The HTTP API" };
const read = (...pages: object[]) => readPages({ groups: [{ title: "Get started", pages }] }, FILES);

describe("pages.json", () => {
  test("lists the pages in groups, with where each one's file is", () => {
    const { groups, problems } = read(start, docker, api);
    expect(problems).toEqual([]);
    expect(groups[0]).toMatchObject({ title: "Get started", id: "get-started" });
    expect(groups[0].pages[1]).toMatchObject({ file: "docs/guide/install/docker.md", beta: true, keywords: ["Portainer"], group: "Get started" });
    expect(groups[0].pages[2]).toMatchObject({ file: "docs/API.md", title: "The HTTP API", beta: false, keywords: [] });
  });

  test("has every file of the guide, and no page without one", () => {
    expect(read(start).problems).toEqual(["docs/guide/install/docker.md isn't in pages.json"]);
    expect(read(start, docker, { ...start, path: "gone", label: "Gone", description: "Gone." }).problems).toEqual(["gone: there's no file docs/guide/gone.md"]);
  });

  test("describes each page once, in the length search results show", () => {
    const problems = (page: object) => read(start, { ...docker, ...page }).problems;
    expect(problems({ description: "" })).toEqual(["install/docker: it has no description"]);
    expect(problems({ description: "a".repeat(156) })[0]).toContain("156 characters");
    expect(problems({ description: start.description })[0]).toContain("another one has the description");
    expect(problems({ label: "quick START" })[0]).toContain("another one has the label");
    expect(problems({ keywords: "Portainer" })[0]).toContain("keywords");
    expect(problems({ beta: "yes" })[0]).toContain("beta");
  });

  test("can name the page to read after one", () => {
    const { groups, problems } = read({ ...start, next: "install/docker" }, docker);
    expect(problems).toEqual([]);
    expect(groups[0].pages[0].next).toBe("install/docker");
    expect(read({ ...start, next: "gone" }, docker).problems[0]).toContain("gone, isn't another page");
    expect(read({ ...start, next: "quick-start" }, docker).problems[0]).toContain("isn't another page");
  });

  test("keeps to addresses the site can use", () => {
    expect(read(start, docker, { ...api, path: "API" }).problems[0]).toContain("lowercase");
    expect(read(start, docker, { ...api, path: "api/reference" }).problems[0]).toContain("something else");
    expect(read(start, docker, { ...api, path: "quick-start" }).problems[0]).toContain("another one has the path");
  });
});

describe("redirects", () => {
  const pages: Record<string, string[]> = { apps: [], "server/remote-access": ["tailscale"] };
  const ids = (path: string) => (pages[path] ? new Set(pages[path]) : undefined);

  test("go to a page, or a section of one", () => {
    expect(checkRedirects({ apps: "apps", "remote-access": "server/remote-access#tailscale", features: "" }, ids)).toEqual([]);
    expect(checkRedirects({ old: "gone" }, ids)).toEqual(["old goes to gone, which isn't a page"]);
    expect(checkRedirects({ old: "server/remote-access#gone" }, ids)[0]).toContain("no heading #gone");
    expect(checkRedirects({ gone: "gone" }, ids)[0]).toContain("isn't a page any more");
    expect(checkRedirects({ apps: "server/remote-access" }, ids)[0]).toContain("would hide it");
  });

  test("answer the address with and without its last slash", () => {
    expect(redirectLines({ apps: "apps", "remote-access": "server/remote-access#tailscale", features: "" }, pageHref)).toEqual([
      "/docs/remote-access /docs/server/remote-access/#tailscale 301",
      "/docs/remote-access/ /docs/server/remote-access/#tailscale 301",
      "/docs/features /docs/ 301",
      "/docs/features/ /docs/ 301",
    ]);
  });

  test("can leave the docs", () => {
    const redirects = { features: "https://pley.media/features" };
    expect(checkRedirects(redirects, ids)).toEqual([]);
    expect(redirectLines(redirects, pageHref)[0]).toBe("/docs/features https://pley.media/features 301");
  });

  test("cover every page the docs had", () => {
    expect(OLD_PAGES.filter((path) => !(path in REDIRECTS))).toEqual([]);
  });
});
