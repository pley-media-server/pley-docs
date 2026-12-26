import { GROUPS_KEY, SIDEBAR_KEY } from "@/lib/early";
import { find, recall, remember } from "./dom";

/** Remembers the groups someone opens and closes, and where the sidebar was scrolled. */
export function sidebar() {
  const nav = find("#ui-sidebar");
  if (!nav) return;
  nav.addEventListener("click", ({ target }) => {
    const group = (target as Element).closest("summary")?.parentElement as HTMLDetailsElement | null | undefined;
    // The click comes before the group opens or closes.
    if (group) remember(GROUPS_KEY, { ...recall<Record<string, boolean>>(GROUPS_KEY, {}), [group.dataset.group ?? ""]: !group.open });
  });
  addEventListener("pagehide", () => {
    try {
      sessionStorage.setItem(SIDEBAR_KEY, String(nav.parentElement?.scrollTop ?? 0));
    } catch {}
  });
}
