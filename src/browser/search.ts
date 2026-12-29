import { names, searchWords } from "@/lib/query";
import { BASE_PATH, REFERENCE } from "@/lib/site";
import { find, findAll } from "./dom";

// The search dialog (src/components/search.tsx) over Pagefind's index, which `pagefind --site out` writes after a
// build. Pagefind is only downloaded when someone opens the dialog.

type Section = { title: string; url: string; excerpt: string; weighted_locations: { balanced_score: number }[] };
type Page = { url: string; excerpt: string; meta: { title: string; /** An API page's own title, which counts for less. */ name?: string; group?: string; keywords?: string }; sub_results: Section[] };
type Pagefind = {
  options(options: Record<string, unknown>): Promise<void>;
  init(): Promise<void>;
  search(query: string): Promise<{ results: { id: string; score: number; data(): Promise<Page> }[] }>;
  /** Null when a later search took over. */
  debouncedSearch(query: string, options: object, wait: number): Promise<Awaited<ReturnType<Pagefind["search"]>> | null>;
};

const PAGES = 8;
/** How many of Pagefind's pages are looked at, for one whose name is what was typed. */
const LOOKED_AT = 14;
const SECTIONS = 3;

/** How well a section matches: Pagefind lists a page's sections in the page's order. */
const score = (section: Section) => section.weighted_locations.reduce((sum, { balanced_score }) => sum + balanced_score, 0);

const isReference = (page: Page) => page.url.startsWith(`${BASE_PATH}/${REFERENCE}/`);

/** How well the query names the page. The API's pages only count for someone who says API: few readers look for it. */
const named = (page: Page, typed: string, words: string) => {
  if (isReference(page)) return /\bapi\b/i.test(typed) ? names(typed, page.meta.name ?? "", []) : -1;
  const keywords = page.meta.keywords?.split(", ") ?? [];
  return Math.max(names(typed, page.meta.title, keywords), names(words, page.meta.title, keywords));
};

const wordsOf = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Whether a page has a word that begins as one of the query's does: its first three letters, or all of a shorter one. */
function answers(page: Page, query: string) {
  const marked = [page, ...page.sub_results].flatMap(({ excerpt }) => [...excerpt.matchAll(/<mark>(.*?)<\/mark>/g)].map((match) => match[1]));
  const words = wordsOf([...marked, page.meta.title, page.meta.name, page.meta.keywords].join(" "));
  return wordsOf(query).some((typed) => words.some((word) => word.startsWith(typed.slice(0, 3))));
}

/**
 * Pagefind's own HTML: some of the page's words, escaped, with <mark> around the ones searched for. It can open with
 * the section's title, which is already above it, and it stops at a number of words.
 */
function fillExcerpt(span: HTMLElement, excerpt: string, title: string) {
  span.innerHTML = excerpt;
  if ((span.textContent ?? "").startsWith(`${title}. `)) {
    const range = document.createRange();
    range.setStart(span, 0);
    let left = title.length + 2;
    const texts = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const text = texts.currentNode as Text;
      if (text.length >= left) {
        range.setEnd(text, left);
        break;
      }
      left -= text.length;
    }
    range.deleteContents();
  } else if (/^[\p{Ll}\p{N},;:)]/u.test(span.textContent ?? "")) span.prepend("… ");
  if (!/[.!?:]$/.test((span.textContent ?? "").trim())) span.append(" …");
}

type Result = Awaited<ReturnType<Pagefind["search"]>>["results"][number];

/** The first results' pages. For a word it doesn't have, Pagefind looks for its first letters, down to one: those don't count. */
const read = async (results: Result[], words: string) =>
  (await Promise.all(results.slice(0, LOOKED_AT).map((result) => result.data()))).filter((page) => answers(page, words));

/** The results of each word by itself, those of the most words first. */
async function withMostWords(engine: Pagefind, words: string) {
  const every = await Promise.all(words.split(/\s+/).map((word) => engine.search(word)));
  const counts = new Map<string, { result: Result; score: number }>();
  for (const { results } of every) {
    const best = results[0]?.score || 1;
    for (const result of results) {
      const known = counts.get(result.id);
      counts.set(result.id, { result, score: (known?.score ?? 0) + 1 + result.score / best });
    }
  }
  return [...counts.values()].sort((a, b) => b.score - a.score).map(({ result }) => result);
}

export function search() {
  const dialog = find<HTMLDialogElement>("#ui-search");
  const input = dialog && find<HTMLInputElement>("input", dialog);
  const list = document.getElementById("ui-results");
  const status = document.getElementById("ui-results-status");
  if (!dialog || !input || !list || !status) return;

  const start = list.innerHTML; // the pages listed before anything is typed
  let pagefind: Promise<Pagefind> | undefined;
  const load = () =>
    (pagefind ??= (async () => {
      const address = `${BASE_PATH}/pagefind/pagefind.js`;
      const loaded = (await import(address)) as Pagefind;
      // A page's extra words (`keywords` in pages.json) count for more than its text, and for half as much as its title.
      // The API reference's titles are in `name` (src/components/reference.tsx), so the guide's pages come first.
      await loaded.options({ baseUrl: `${BASE_PATH}/`, excerptLength: 18, ranking: { metaWeights: { title: 5, keywords: 4, name: 1.5, group: 0 } } });
      await loaded.init();
      return loaded;
    })().catch((problem) => {
      pagefind = undefined; // the next search tries again
      throw problem;
    }));

  const open = () => {
    if (dialog.open) return;
    // On the "no page here" page, the words of the address are a first guess.
    if (!input.value && dialog.dataset.guess !== undefined) {
      input.value = decodeURI(location.pathname.slice(BASE_PATH.length)).replace(/\.\w+$/, "").replace(/[/_-]+/g, " ").trim();
    }
    dialog.showModal();
    input.focus();
    input.select();
    load().catch(() => {});
    void run();
  };

  const options = () => findAll<HTMLAnchorElement>("a", list);
  const mark = (to: HTMLAnchorElement | undefined, scroll = true) => {
    for (const option of options()) option.setAttribute("aria-selected", String(option === to));
    if (to) input.setAttribute("aria-activedescendant", to.id);
    else input.removeAttribute("aria-activedescendant");
    if (to && scroll) to.scrollIntoView({ block: "nearest" });
  };

  let shown = "";
  async function run() {
    const query = (input as HTMLInputElement).value.trim();
    if (query === shown) return;
    if (!query) {
      shown = "";
      (list as HTMLElement).innerHTML = start;
      mark(undefined);
      say("");
      return;
    }
    try {
      const words = searchWords(query);
      const engine = await load();
      const found = await engine.debouncedSearch(words, {}, 120);
      if (!found) return;
      let results = found.results;
      let first = await read(results, words);
      // No page has every word: those that have the most of them.
      if (first.length === 0 && /\s/.test(words) && !words.includes('"')) {
        results = await withMostWords(engine, words);
        first = await read(results, words);
      }
      const ranks = new Map(first.map((page) => [page, named(page, query, words)]));
      const pages = first.sort((a, b) => (ranks.get(b) ?? 0) - (ranks.get(a) ?? 0)).slice(0, PAGES);
      if ((input as HTMLInputElement).value.trim() !== query) return;
      shown = query;
      let count = 0;
      (list as HTMLElement).replaceChildren(
        ...pages.map((page) => {
          const group = document.createElement("div");
          group.setAttribute("role", "group");
          const title = page.meta.name ?? page.meta.title;
          group.setAttribute("aria-label", title);
          const sections = page.sub_results.filter((section) => section.url !== page.url).sort((a, b) => score(b) - score(a));
          const hit = option(count++, page.url, title, sections.length > 0 ? "" : page.excerpt, page.meta.group);
          group.append(hit, ...sections.slice(0, SECTIONS).map((section) => option(count++, section.url, section.title, section.excerpt)));
          return group;
        }),
      );
      (list as HTMLElement).scrollTop = 0;
      mark(options()[0], false);
      const total = Math.max(pages.length, results.length);
      say(
        total === 0 ? `Nothing found for “${query}”` : total === 1 ? "1 page" : total > pages.length ? `The first ${pages.length} of ${total} pages` : `${total} pages`,
        total === 0,
      );
    } catch {
      shown = query;
      (list as HTMLElement).replaceChildren();
      say("Search isn't available here. It needs the built site.", true);
    }
  }

  const say = (words: string, alone = false) => {
    status.textContent = words;
    status.toggleAttribute("data-alone", alone);
  };

  function option(index: number, url: string, title: string, excerpt: string, group?: string) {
    const link = document.createElement("a");
    link.href = url;
    link.id = `ui-result-${index}`;
    link.tabIndex = -1;
    link.setAttribute("role", "option");
    link.setAttribute("aria-selected", "false");
    link.className = group === undefined ? "result section" : "result";
    const add = (name: string, fill: (span: HTMLElement) => void) => {
      const span = document.createElement("span");
      span.className = name;
      fill(span);
      link.append(span);
    };
    add("result-title", (span) => (span.textContent = title));
    if (group) add("result-group", (span) => (span.textContent = group));
    if (excerpt) add("result-text", (span) => fillExcerpt(span, excerpt, title));
    return link;
  }

  input.addEventListener("input", () => void run());
  dialog.addEventListener("keydown", (event) => {
    // A search box clears itself on the first Escape, and closes on the second.
    if (event.key === "Escape") {
      event.preventDefault();
      dialog.close();
      return;
    }
    const all = options();
    const at = all.findIndex((link) => link.getAttribute("aria-selected") === "true");
    if (event.key === "ArrowDown") mark(all[(at + 1) % all.length]);
    else if (event.key === "ArrowUp") mark(all[at <= 0 ? all.length - 1 : at - 1]);
    else if (event.key === "Enter" && event.target === input) {
      // With Ctrl or ⌘ the browser opens a new tab, as for any link.
      all[at]?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: event.ctrlKey, metaKey: event.metaKey }));
    } else return;
    event.preventDefault();
  });
  list.addEventListener("pointermove", ({ target }) => {
    const over = (target as Element).closest("a");
    if (over && over.getAttribute("aria-selected") !== "true") mark(over, false);
  });
  dialog.addEventListener("click", (event) => {
    const target = event.target as Element;
    // A result on this page only moves it, so the dialog has to go; so does a press outside.
    if (target === dialog || target.closest("[data-close]") || (target.closest("a") && !event.ctrlKey && !event.metaKey)) dialog.close();
  });
  addEventListener("pagehide", () => dialog.close());

  for (const button of findAll("[data-search]")) {
    button.addEventListener("click", open);
    button.addEventListener("pointerenter", () => load().catch(() => {}), { once: true });
  }
  // The front page has a search of its own: the ones that follow the page appear once it's out of sight.
  const own = find("[data-search][data-in-view]");
  if (own) new IntersectionObserver(([entry]) => own.toggleAttribute("data-in-view", entry.isIntersecting), { rootMargin: "-64px 0px 0px" }).observe(own);

  document.addEventListener("keydown", (event) => {
    const typing = (event.target as Element).closest("input, textarea, select, [contenteditable]");
    if ((event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey)) || (event.key === "/" && !typing && !event.ctrlKey && !event.metaKey)) {
      event.preventDefault();
      open();
    }
  });
  if (/Mac|iPhone|iPad/.test(navigator.platform)) for (const key of findAll("[data-ctrl]")) key.textContent = "⌘";
}
