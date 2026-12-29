import { Beta } from "@/components/beta";
import { ChevronIcon } from "@/components/icons";
import { SIDEBAR_SCRIPT } from "@/lib/early";
import type { Entry, EntryGroup } from "@/lib/navigation";
import { pageHref } from "@/lib/site";

const holds = (page: Entry, path: string): boolean => page.path === path || Boolean(page.pages?.some((one) => holds(one, path)));

/** Every page, by group. The current page's group is open, and so are the ones the reader opened before. */
export function Sidebar({ groups, active }: { groups: EntryGroup[]; active: string }) {
  return (
    <div className="sidebar">
      <nav id="ui-sidebar" aria-label="Docs">
        {groups.map((group) => (
          // The browser script opens groups before React looks at the page in `next dev`.
          <details key={group.id} data-group={group.id} open={group.pages.some((page) => holds(page, active))} suppressHydrationWarning>
            <summary>
              {group.title}
              <ChevronIcon className="size-3.5 shrink-0" />
            </summary>
            <Pages pages={group.pages} active={active} />
          </details>
        ))}
      </nav>
      <script dangerouslySetInnerHTML={{ __html: SIDEBAR_SCRIPT }} />
    </div>
  );
}

const Pages = ({ pages, active }: { pages: Entry[]; active: string }) => (
  <ul>
    {pages.map((page) => (
      <li key={page.path}>
        <a href={pageHref(page.path)} aria-current={page.path === active ? "page" : undefined}>
          {page.label}
          {page.beta ? <Beta /> : null}
        </a>
        {page.pages && holds(page, active) ? <Pages pages={page.pages} active={active} /> : null}
      </li>
    ))}
  </ul>
);
