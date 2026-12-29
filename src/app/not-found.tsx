import type { Metadata } from "next";
import { SearchIcon } from "@/components/icons";
import { Shell } from "@/components/shell";
import { guide } from "@/lib/guide";
import { pageHref } from "@/lib/site";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <Shell guess>
      <main id="ui-content" tabIndex={-1} className="mx-auto w-full max-w-[1180px] px-4 py-24 sm:px-8 sm:py-32">
        <p className="text-sm font-medium text-accent">404</p>
        <h1 className="mt-3 text-[2.25rem] leading-tight font-semibold tracking-[-0.035em] sm:text-5xl">Page not found</h1>
        <p className="mt-4 max-w-md text-lg leading-relaxed text-muted">The page may have moved. Search for it, or look through the list of pages.</p>
        {/* Every page, for src/browser/near.ts to show the ones whose addresses are like the one asked for. */}
        <div id="ui-near" hidden className="mt-8 max-w-md">
          <p className="text-sm font-medium text-muted">Did you mean</p>
          <ul className="mt-2">
            {guide().pages.map((page) => (
              <li key={page.path} hidden>
                <a href={pageHref(page.path)} data-path={page.path} className="inline-flex min-h-11 items-center text-lg font-medium text-accent hover:underline">
                  {page.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            data-search
            data-in-view
            aria-haspopup="dialog"
            className="needs-js inline-flex h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
          >
            <SearchIcon className="size-4" />
            Search the docs
          </button>
          <a
            href={pageHref()}
            className="inline-flex h-11 items-center rounded-full bg-fg/[0.06] px-5 text-sm font-semibold text-fg ring-1 ring-fg/10 transition-colors ring-inset hover:bg-fg/[0.1]"
          >
            All pages
          </a>
        </div>
      </main>
    </Shell>
  );
}
