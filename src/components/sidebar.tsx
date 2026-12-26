import { Beta } from "@/components/beta";
import { ChevronIcon } from "@/components/icons";
import type { Group } from "@/lib/pages";
import { SIDEBAR_SCRIPT } from "@/lib/early";
import { pageHref } from "@/lib/site";

/**
 * Every page, by group. The current page's group is open, and so are the ones the reader opened before. Takes any
 * groups, so the API reference can show its own.
 */
export function Sidebar({ groups, active }: { groups: Group[]; active: string }) {
  return (
    <div className="sidebar">
      <nav id="sidebar" aria-label="Docs">
        {groups.map((group) => (
          // The browser script opens groups before React looks at the page in `next dev`.
          <details key={group.id} data-group={group.id} open={group.pages.some((page) => page.path === active)} suppressHydrationWarning>
            <summary>
              {group.title}
              <ChevronIcon className="size-3.5 shrink-0" />
            </summary>
            <ul>
              {group.pages.map((page) => (
                <li key={page.path}>
                  <a href={pageHref(page.path)} aria-current={page.path === active ? "page" : undefined}>
                    {page.label}
                    {page.beta ? <Beta /> : null}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </nav>
      <script dangerouslySetInnerHTML={{ __html: SIDEBAR_SCRIPT }} />
    </div>
  );
}
