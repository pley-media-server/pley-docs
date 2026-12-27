import { findAll } from "./dom";

/** Says on a table's box (src/app/prose.css) on which side there is more of it, and lets the arrow keys scroll it. */
export function tables() {
  const boxes = findAll(".table-scroll");
  if (boxes.length === 0) return;
  const measure = (box: HTMLElement) => {
    const wide = box.scrollWidth > box.clientWidth + 1;
    const outer = box.parentElement as HTMLElement;
    outer.toggleAttribute("data-before", wide && box.scrollLeft > 1);
    outer.toggleAttribute("data-after", wide && box.scrollLeft + box.clientWidth < box.scrollWidth - 1);
    if (wide) box.tabIndex = 0;
    else box.removeAttribute("tabindex");
  };
  const sizes = new ResizeObserver((entries) => entries.forEach(({ target }) => measure(target.closest<HTMLElement>(".table-scroll")!)));
  for (const box of boxes) {
    sizes.observe(box);
    // The table gets narrower or wider than its box by itself when the page's font arrives.
    if (box.firstElementChild) sizes.observe(box.firstElementChild);
    box.addEventListener("scroll", () => measure(box), { passive: true });
  }
}
