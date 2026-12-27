import { BASE_PATH } from "@/lib/site";
import { findAll } from "./dom";

const pairs = (text: string) => {
  const letters = text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return new Set(Array.from({ length: Math.max(letters.length - 1, 0) }, (_, at) => letters.slice(at, at + 2)));
};

/** How alike two addresses are, from 0 to 1: the pairs of letters they share. */
function alike(one: string, other: string) {
  const [a, b] = [pairs(one), pairs(other)];
  if (a.size + b.size === 0) return 0;
  return (2 * [...a].filter((pair) => b.has(pair)).length) / (a.size + b.size);
}

/** On the "no page here" page: the pages whose addresses are like the one asked for (src/app/not-found.tsx). */
export function near() {
  const box = document.getElementById("ui-near");
  if (!box) return;
  const asked = decodeURI(location.pathname.slice(BASE_PATH.length)).replace(/\.\w+$/, "");
  const last = (path: string) => path.split("/").filter(Boolean).at(-1) ?? "";
  const found = findAll<HTMLAnchorElement>("a", box)
    .map((link) => {
      const path = link.dataset.path ?? "";
      return { link, score: Math.max(alike(asked, path), 0.95 * alike(last(asked), last(path))) };
    })
    .sort((a, b) => b.score - a.score)
    // Alike enough to be meant, and about as alike as the best one.
    .filter(({ score }, _, [best]) => score >= 0.45 && score >= 0.8 * best.score)
    .slice(0, 3);
  const list = box.querySelector("ul");
  if (!list || found.length === 0) return;
  list.replaceChildren(
    ...found.map(({ link }) => {
      const row = link.closest("li") as HTMLLIElement;
      row.hidden = false;
      return row;
    }),
  );
  box.hidden = false;
}
