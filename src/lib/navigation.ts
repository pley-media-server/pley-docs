import { guide } from "@/lib/guide";
import { areaTitle, reference, REFERENCE_LABEL } from "@/lib/openapi";
import { REFERENCE } from "@/lib/site";

/** A page as the sidebar and the front page list it. */
export type Entry = { path: string; label: string; beta?: boolean; /** Shown under it while the reader is in it. */ pages?: Entry[] };
export type EntryGroup = { title: string; id: string; pages: Entry[] };

/** The guide's page that the API reference comes after. Without one, the reference ends the last group. */
const BEFORE_REFERENCE = "develop/api";

/** Every page, by group: the guide's, and the API reference if there is one. */
export function navigation(): EntryGroup[] {
  const groups: EntryGroup[] = guide().groups.map((group) => ({ ...group, pages: [...group.pages] }));
  const api = reference();
  if (!api) return groups;
  const entry = { path: REFERENCE, label: REFERENCE_LABEL, pages: api.areas.map(({ path, name }) => ({ path, label: name })) };
  const group = groups.find(({ pages }) => pages.some(({ path }) => path === BEFORE_REFERENCE)) ?? groups[groups.length - 1];
  const at = group.pages.findIndex(({ path }) => path === BEFORE_REFERENCE);
  group.pages.splice(at === -1 ? group.pages.length : at + 1, 0, entry);
  return groups;
}

/**
 * The pages before and after one, in the sidebar's order, or the page its `next` in pages.json names. The guide's own
 * pages pass over the reference's areas.
 */
export function neighbors(path: string) {
  const inReference = path === REFERENCE || path.startsWith(`${REFERENCE}/`);
  const areas = ({ pages = [] }: Entry) => (inReference ? pages.map((one) => ({ ...one, label: areaTitle({ name: one.label }) })) : []);
  const all = navigation().flatMap(({ pages }) => pages.flatMap((page) => [page, ...areas(page)]));
  const at = all.findIndex((page) => page.path === path);
  const next = guide().byPath.get(path)?.next;
  return { previous: all[at - 1], next: next === undefined ? all[at + 1] : all.find((page) => page.path === next) };
}

/** The group a page is in. */
export const groupOf = (path: string) => navigation().find(({ pages }) => pages.some((page) => page.path === path || page.pages?.some((one) => one.path === path)));
