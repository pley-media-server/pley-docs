import type { ReactNode } from "react";
import { ArrowIcon } from "@/components/icons";
import { pageHref } from "@/lib/site";

// What every page has around its article: where it is, and the pages before and after it.

/** A quiet button, in the row above a page's title and the one under its article. */
export const BUTTON =
  "inline-flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium text-muted transition-colors hover:bg-fg/[0.06] hover:text-fg lg:h-9 lg:rounded-lg";

export const TITLE = "mt-2 text-[2rem] leading-[1.15] font-semibold tracking-[-0.03em] text-balance sm:text-[2.5rem]";

export type Crumb = { name: string; href: string };

/** The pages above this one, and beside them what the page offers, such as its copy button. */
export function TopRow({ crumbs, children }: { crumbs: Crumb[]; children?: ReactNode }) {
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 lg:min-h-9">
      <nav aria-label="Breadcrumbs" className="min-w-0 text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-x-2">
          {crumbs.map((crumb, index) => (
            <li key={crumb.href} className="flex items-center gap-2">
              {index > 0 ? (
                <span aria-hidden className="text-subtle">
                  /
                </span>
              ) : null}
              <a href={crumb.href} className="inline-flex min-h-11 items-center transition-colors hover:text-fg lg:min-h-0">
                {crumb.name}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      {children}
    </div>
  );
}

type Place = { path: string; label: string };

export function Neighbors({ previous, next }: { previous?: Place; next?: Place }) {
  return (
    <nav aria-label="Previous and next pages" className="mt-6 grid gap-3 sm:grid-cols-2 print:hidden">
      <Neighbor page={previous} way="Previous" />
      <Neighbor page={next} way="Next" />
    </nav>
  );
}

function Neighbor({ page, way }: { page?: Place; way: "Previous" | "Next" }) {
  if (!page) return <span className="max-sm:hidden" />;
  const next = way === "Next";
  return (
    <a
      href={pageHref(page.path)}
      rel={next ? "next" : "prev"}
      className={`card group flex items-center gap-4 rounded-2xl px-5 py-4 transition-colors hover:border-border-strong ${next ? "flex-row-reverse text-right" : ""}`}
    >
      <ArrowIcon className={`size-4 shrink-0 text-subtle transition-colors group-hover:text-accent ${next ? "" : "rotate-180"}`} />
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-muted">{way}</span>
        <span className="mt-0.5 block font-medium text-fg">{page.label}</span>
      </span>
    </a>
  );
}
