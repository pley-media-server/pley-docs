import { TABS_KEY } from "@/lib/early";
import { findAll, recall, remember } from "./dom";

const tabsOf = (list: Element) => [...list.children] as HTMLButtonElement[];
const panelOf = (tab: Element) => document.getElementById(tab.getAttribute("aria-controls") ?? "");

function select(tab: HTMLButtonElement) {
  for (const other of tabsOf(tab.parentElement as Element)) {
    const selected = other === tab;
    other.setAttribute("aria-selected", String(selected));
    other.tabIndex = selected ? 0 : -1;
    if (selected) panelOf(other)?.removeAttribute("hidden");
    else panelOf(other)?.setAttribute("hidden", "until-found");
  }
}

/** A tab someone picks opens in every group that has one by the same name, here and on the next pages. */
function pick(tab: HTMLButtonElement) {
  const name = tab.textContent ?? "";
  const before = tab.getBoundingClientRect().top;
  for (const list of findAll(".tablist")) {
    const same = list === tab.parentElement ? tab : tabsOf(list).find((other) => other.textContent === name);
    if (same) select(same);
  }
  // Groups above can change height: the tab stays under the pointer.
  scrollBy({ top: tab.getBoundingClientRect().top - before, behavior: "instant" });
  remember(TABS_KEY, [name, ...recall<string[]>(TABS_KEY, []).filter((other) => other !== name)].slice(0, 12));
}

/** The tab whose panel holds the address's #fragment. */
function showTarget() {
  const target = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  const panel = target && target.closest('[role="tabpanel"][hidden]');
  const tab = panel && document.getElementById(panel.getAttribute("aria-labelledby") ?? "");
  if (!tab) return;
  select(tab as HTMLButtonElement);
  target.scrollIntoView();
}

export function tabs() {
  const lists = findAll(".tablist");
  if (lists.length === 0) return;
  for (const list of lists) {
    list.addEventListener("click", ({ target }) => {
      const tab = (target as Element).closest<HTMLButtonElement>('[role="tab"]');
      if (tab) pick(tab);
    });
    list.addEventListener("keydown", (event) => {
      const all = tabsOf(list);
      const at = all.indexOf(document.activeElement as HTMLButtonElement);
      const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: all.length - 1 }[event.key];
      if (to === undefined || at === -1) return;
      event.preventDefault();
      const tab = all[(to + all.length) % all.length];
      tab.focus();
      pick(tab);
    });
    // The browser's own find, or a link to words, opens a tab that wasn't showing.
    for (const tab of tabsOf(list)) panelOf(tab)?.addEventListener("beforematch", () => select(tab));
  }
  showTarget();
  addEventListener("hashchange", showTarget);
}
