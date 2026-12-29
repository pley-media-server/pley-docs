import { find, findAll } from "./dom";

/** From the window's top to where a heading stops when it's linked to, and a little more. */
const TOP = 112;

/** Marks the section being read in "On this page", and closes the box that lists them on smaller screens. */
export function sections() {
  // Before the browser moves to the section, or the page would shift under it.
  const box = find<HTMLDetailsElement>(".toc-box");
  box?.addEventListener("click", ({ target }) => {
    if ((target as Element).closest("a")) box.open = false;
  });

  const links = findAll<HTMLAnchorElement>("#ui-toc a");
  const headings = links.map((link) => document.getElementById(decodeURIComponent(link.hash.slice(1))));
  const toc = document.getElementById("ui-toc");
  if (!toc || links.length === 0) return;

  let current = -1;
  let waiting = false;
  // A section someone went to by its link stays marked until they scroll: near the page's end, it can't reach the top.
  let chosen = -1;
  const choose = () => {
    chosen = location.hash ? links.findIndex((link) => link.hash === location.hash) : -1;
    soon();
  };
  const mark = () => {
    waiting = false;
    if (!toc.offsetParent) return; // hidden on smaller screens
    const tops = headings.map((heading) => heading?.getBoundingClientRect().top ?? Infinity);
    let at = tops.findLastIndex((top) => top < TOP);
    // The page's last sections never reach the top: over its last screen, the line goes down to meet them.
    const left = document.documentElement.scrollHeight - innerHeight - scrollY;
    if (chosen !== -1) at = chosen;
    else if (left < innerHeight && !(tops[at] > 0)) at = tops.findLastIndex((top) => top < innerHeight - (left / innerHeight) * (innerHeight - TOP));
    if (at === current) return;
    links[current]?.removeAttribute("aria-current");
    links[at]?.setAttribute("aria-current", "true");
    current = at;
    // A list longer than the window follows along, without moving the page.
    const link = links[Math.max(at, 0)];
    const box = toc.parentElement as HTMLElement;
    const top = link.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (top < 40 || top > box.clientHeight - 60) box.scrollTop += top - box.clientHeight / 2;
  };
  const soon = () => {
    if (!waiting) requestAnimationFrame(mark);
    waiting = true;
  };
  addEventListener("scroll", soon, { passive: true });
  addEventListener("resize", soon);
  addEventListener("hashchange", choose);
  toc.addEventListener("click", ({ target }) => {
    const link = (target as Element).closest("a");
    if (link && link.hash === location.hash) choose(); // no hashchange for a second press
  });
  for (const kind of ["wheel", "touchmove", "keydown", "pointerdown"]) {
    addEventListener(kind, (event) => (event as KeyboardEvent).key !== "Enter" && !toc.contains(event.target as Node) && (chosen = -1), { passive: true });
  }
  choose();
}
