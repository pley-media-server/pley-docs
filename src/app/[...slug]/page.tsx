import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Beta } from "@/components/beta";
import { CopyIcon } from "@/components/icons";
import { BUTTON, Neighbors, TITLE, TopRow } from "@/components/page";
import { ReferencePage } from "@/components/reference";
import { Shell } from "@/components/shell";
import { Toc, TocBox } from "@/components/toc";
import { TABS_SCRIPT } from "@/lib/early";
import { guide, loadPage, pageTitle } from "@/lib/guide";
import { groupOf, navigation, neighbors } from "@/lib/navigation";
import { areaDescription, areaTitle, reference, REFERENCE_DESCRIPTION, REFERENCE_LABEL } from "@/lib/openapi";
import { articleData, JsonLd, pageMetadata } from "@/lib/seo";
import { githubEdit, markdownHref, pageHref, REFERENCE } from "@/lib/site";

// Only the pages in docs/guide/pages.json exist, and the API reference's; any other address is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  const api = reference();
  return [...guide().pages, ...(api ? [{ path: REFERENCE }, ...api.areas] : [])].map(({ path }) => ({ slug: path.split("/") }));
}

export async function generateMetadata({ params }: PageProps<"/[...slug]">): Promise<Metadata> {
  const path = (await params).slug.join("/");
  const page = guide().byPath.get(path);
  if (page) return pageMetadata({ path, title: page.title ?? pageTitle(page), description: page.description, markdown: markdownHref(path) });
  const area = reference()?.byPath.get(path);
  if (area) return pageMetadata({ path, title: areaTitle(area), description: areaDescription(area) });
  return pageMetadata({ path, title: `Pley ${REFERENCE_LABEL}`, description: REFERENCE_DESCRIPTION });
}

/** The page of the guide for when something goes wrong. */
const HELP = "troubleshooting";

const DATE = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

export default async function DocPage({ params }: PageProps<"/[...slug]">) {
  const path = (await params).slug.join("/");
  const entry = guide().byPath.get(path);
  const api = reference();
  if (!entry && api && (path === REFERENCE || api.byPath.has(path))) return <ReferencePage path={path} api={api} />;
  if (!entry) notFound();
  const page = await loadPage(entry);
  const crumbs = [
    { name: "Docs", href: pageHref() },
    { name: page.group, href: `${pageHref()}#${groupOf(path)?.id}` },
    { name: page.label, href: pageHref(page.path) },
  ];

  return (
    <Shell groups={navigation()} active={page.path}>
      <main id="ui-content" tabIndex={-1} className="column">
        <TopRow crumbs={crumbs.slice(0, -1)}>
          <button type="button" data-copy={markdownHref(page.path)} className={`needs-js -mr-3 shrink-0 print:hidden ${BUTTON}`}>
            <CopyIcon className="size-4" />
            <span>Copy page</span>
          </button>
        </TopRow>

        {/* Search reads its extra words from an attribute, where nobody else meets them. */}
        <article
          data-pagefind-body
          data-words={page.keywords.join(", ") || undefined}
          data-pagefind-meta={`${page.keywords.length > 0 ? "keywords[data-words], " : ""}group:${page.group}`}
        >
          <h1 className={TITLE}>
            <span data-pagefind-meta="title">{page.heading}</span>
            {page.beta ? (
              <span data-pagefind-ignore>
                {" "}
                <Beta />
              </span>
            ) : null}
          </h1>
          <div data-pagefind-ignore>
            <TocBox headings={page.headings} />
          </div>
          {/* src/browser changes it before React looks, in development. The built pages have no React. */}
          <div className="prose mt-6" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: page.html }} />
        </article>
        {page.html.includes('role="tablist"') ? <script dangerouslySetInnerHTML={{ __html: TABS_SCRIPT }} /> : null}

        <div className="mt-14 flex flex-wrap items-center justify-between gap-x-6 border-t border-border pt-3 print:hidden">
          <div className="-ml-3 flex flex-wrap">
            <a href={githubEdit(page.file)} className={BUTTON}>
              Edit this page
            </a>
            <a href={markdownHref(page.path)} className={BUTTON}>
              View as Markdown
            </a>
          </div>
          {page.updated ? (
            <p className="text-sm text-muted">
              Last updated <time dateTime={page.updated}>{DATE.format(new Date(page.updated))}</time>
            </p>
          ) : null}
        </div>

        <Neighbors {...neighbors(page.path)} />
        {groupOf(HELP)?.id === groupOf(page.path)?.id ? null : (
          <p className="mt-8 text-center text-[0.9375rem] text-muted print:hidden">
            Something not working?{" "}
            <a href={pageHref(HELP)} className="font-medium text-accent underline-offset-4 hover:underline">
              Troubleshooting
            </a>
          </p>
        )}
        <JsonLd
          data={articleData({ path: page.path, title: page.title ?? page.heading, description: page.description, updated: page.updated, crumbs })}
        />
      </main>
      <Toc headings={page.headings} />
    </Shell>
  );
}
