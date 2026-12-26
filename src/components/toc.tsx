import { ChevronIcon } from "@/components/icons";
import type { Heading } from "@/lib/markdown";

function List({ headings }: { headings: Heading[] }) {
  return (
    <ul>
      {headings.map((heading) => (
        <li key={heading.id} className={heading.depth === 3 ? "sub" : undefined}>
          <a href={`#${heading.id}`}>{heading.text}</a>
        </li>
      ))}
    </ul>
  );
}

/** The page's sections beside it, on wide screens. src/browser/sections.ts marks the one being read. */
export function Toc({ headings }: { headings: Heading[] }) {
  return (
    <aside className="toc">
      {headings.length > 1 ? (
        <nav id="ui-toc" aria-labelledby="ui-toc-title">
          <p id="ui-toc-title">On this page</p>
          <List headings={headings} />
        </nav>
      ) : null}
    </aside>
  );
}

/** The same list above the page, closed, on smaller screens. */
export function TocBox({ headings }: { headings: Heading[] }) {
  if (headings.length < 2) return null;
  return (
    <details className="toc-box">
      <summary>
        On this page
        <ChevronIcon className="size-3.5" />
      </summary>
      <nav aria-label="On this page">
        <List headings={headings} />
      </nav>
    </details>
  );
}
