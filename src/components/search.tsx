import { SearchIcon } from "@/components/icons";
import { START } from "@/lib/front";
import { pageAt } from "@/lib/guide";
import { pageHref } from "@/lib/site";

/**
 * The search dialog, filled in by src/browser/search.ts. Before anything is typed it lists the starting points.
 * `guess`: open with the words of the address, on the page for addresses that lead nowhere.
 */
export function Search({ guess = false }: { guess?: boolean }) {
  return (
    <dialog id="ui-search" aria-label="Search the docs" className="search" data-guess={guess ? "" : undefined}>
      <div className="search-box">
        <div className="flex shrink-0 items-center gap-3 border-b border-border pr-2 pl-4">
          <SearchIcon className="size-5 shrink-0 text-muted" />
          <input
            type="search"
            role="combobox"
            aria-label="Search the docs"
            aria-expanded="true"
            aria-controls="ui-results"
            aria-autocomplete="list"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="go"
            placeholder="Search the docs"
          />
          <button type="button" data-close className="h-11 shrink-0 rounded-lg px-3 text-sm font-medium text-muted transition-colors hover:text-fg">
            Close
          </button>
        </div>
        <div id="ui-results" role="listbox" aria-label="Pages">
          {START.map(({ path, body }, index) => {
            const page = pageAt(path);
            return (
              <a key={path} id={`start-${index}`} href={pageHref(path)} role="option" aria-selected="false" tabIndex={-1} className="result">
                <span className="result-title">{page.label}</span>
                <span className="result-group">{page.group}</span>
                <span className="result-text">{body}</span>
              </a>
            );
          })}
        </div>
        <p id="ui-results-status" role="status" />
      </div>
    </dialog>
  );
}
