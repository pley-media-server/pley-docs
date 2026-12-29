import { BASE_PATH } from "@/lib/site";
import { find, findAll } from "./dom";
import type { Answer, Engine } from "./find";

// The search dialog (src/components/search.tsx). What looks for the pages (./find.ts), Pagefind's index, which
// `pagefind --site out` writes after a build, and the list of the docs' words (scripts/words.ts) are only downloaded
// when someone opens it.

type Pagefind = Engine & { options(options: Record<string, unknown>): Promise<void>; init(): Promise<void> };

async function download() {
  const from = (file: string) => `${BASE_PATH}/${file}`;
  const [finder, engine, words] = await Promise.all([
    import(from("find.js")) as Promise<typeof import("./find")>,
    import(from("pagefind/pagefind.js")) as Promise<Pagefind>,
    fetch(from("pagefind/words.txt")).then((answer) => (answer.ok ? answer.text() : "")),
  ]);
  // A page's extra words (`keywords` in pages.json) count for more than its text, and for half as much as its title.
  // The API reference's titles are in `name` (src/components/reference.tsx), so the guide's pages come first.
  await engine.options({ baseUrl: `${BASE_PATH}/`, ranking: { metaWeights: { title: 5, keywords: 4, name: 1.5, group: 0 } } });
  await engine.init();
  const known = finder.unpack(words);
  return (query: string) => finder.find(engine, known, query);
}

/** How long to wait for the next letter, in milliseconds. */
const WAIT = 100;

const marked = (text: string) => {
  const mark = document.createElement("mark");
  mark.textContent = text;
  return mark;
};

export function search() {
  const dialog = find<HTMLDialogElement>("#ui-search");
  const input = dialog && find<HTMLInputElement>("input", dialog);
  const list = document.getElementById("ui-results");
  const status = document.getElementById("ui-results-status");
  if (!dialog || !input || !list || !status) return;

  const start = list.innerHTML; // the pages listed before anything is typed
  let finder: ReturnType<typeof download> | undefined;
  const load = () =>
    (finder ??= download().catch((problem) => {
      finder = undefined; // the next search tries again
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

  /** With Ctrl or ⌘ the browser opens a new tab, as for any link. */
  const go = (link: HTMLAnchorElement | undefined, { ctrlKey, metaKey }: KeyboardEvent) =>
    link?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey, metaKey }));

  let shown = "";
  let latest = 0;
  /** Enter came before the results of what was typed. They open once they're here. */
  let entered: KeyboardEvent | undefined;
  async function run() {
    const query = (input as HTMLInputElement).value.trim();
    const turn = ++latest;
    if (query === shown) return;
    if (!query) {
      shown = "";
      (list as HTMLElement).innerHTML = start;
      mark(undefined);
      say("");
      return;
    }
    let answer: Answer | undefined;
    try {
      const look = await load();
      await new Promise((done) => setTimeout(done, WAIT));
      if (turn !== latest) return;
      answer = await look(query);
    } catch {}
    if (turn !== latest) return;
    shown = query;
    let count = 0;
    (list as HTMLElement).replaceChildren(
      ...(answer?.pages ?? []).map(({ title, url, group: label, excerpt, sections }) => {
        const group = document.createElement("div");
        group.setAttribute("role", "group");
        group.setAttribute("aria-label", title);
        group.append(option(count++, url, title, excerpt, label), ...sections.map((section) => option(count++, section.url, section.title, section.excerpt)));
        return group;
      }),
    );
    (list as HTMLElement).scrollTop = 0;
    mark(options()[0], false);
    if (!answer) say("Search isn't available here. It needs the built site.", true);
    else if (answer.total === 0) say(`Nothing found for “${query}”`, true);
    else {
      const { pages, total, instead } = answer;
      say((total > pages.length ? `The first ${pages.length} of ${total} pages` : total === 1 ? "1 page" : `${total} pages`) + (instead ? ` for “${instead}”` : ""));
    }
    if (entered) go(options()[0], entered);
    entered = undefined;
  }

  const say = (words: string, alone = false) => {
    status.textContent = words;
    status.toggleAttribute("data-alone", alone);
  };

  function option(index: number, url: string, title: string, excerpt: string[], group?: string) {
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
    if (excerpt.length > 0) add("result-text", (span) => span.append(...excerpt.map((text, index) => (index % 2 === 0 ? text : marked(text)))));
    return link;
  }

  input.addEventListener("input", () => {
    entered = undefined;
    void run();
  });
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
    else if (event.key === "Enter" && !(event.target as Element).closest("[data-close]")) {
      if (input.value.trim() === shown) go(all[at], event);
      else entered = event;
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
  dialog.addEventListener("close", () => (entered = undefined));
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
