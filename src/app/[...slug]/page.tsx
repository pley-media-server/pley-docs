import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Beta } from "@/components/beta";
import { ArrowIcon, CopyIcon } from "@/components/icons";
import { Shell } from "@/components/shell";
import { Toc, TocBox } from "@/components/toc";
import { TABS_SCRIPT } from "@/lib/early";
import { guide, loadPage, pageTitle } from "@/lib/guide";
import { articleData, JsonLd, pageMetadata } from "@/lib/seo";
import { githubEdit, markdownHref, pageHref } from "@/lib/site";

// Only the pages in docs/guide/pages.json exist; any other address is a 404.
export const dynamicParams = false;

export const generateStaticParams = () => guide().pages.map((page) => ({ slug: page.path.split("/") }));

const find = async (params: PageProps<"/[...slug]">["params"]) => guide().byPath.get((await params).slug.join("/"));

export async function generateMetadata({ params }: PageProps<"/[...slug]">): Promise<Metadata> {
  const page = await find(params);
  if (!page) return {};
  return pageMetadata({
    path: page.path,
    title: page.title ?? pageTitle(page),
    description: page.description,
    markdown: markdownHref(page.path),
  });
}

const DATE = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });
const BUTTON =
  "inline-flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium text-muted transition-colors hover:bg-fg/[0.06] hover:text-fg lg:h-9 lg:rounded-lg";

export default async function DocPage({ params }: PageProps<"/[...slug]">) {
  const entry = await find(params);
  if (!entry) notFound();
  const page = await loadPage(entry);
  const { groups, pages } = guide();
  const at = pages.indexOf(entry);
  const group = groups.find(({ title }) => title === page.group);
  const crumbs = [
    { name: "Docs", href: pageHref() },
    { name: page.group, href: `${pageHref()}#${group?.id}` },
    { name: page.label, href: pageHref(page.path) },
  ];

  return (
    <Shell groups={groups} active={page.path}>
      <main id="content" tabIndex={-1} className="column">
        <div className="flex min-h-11 items-center justify-between gap-4 lg:min-h-9">
          <nav aria-label="Breadcrumbs" className="min-w-0 text-sm text-muted">
            <ol className="flex flex-wrap items-center gap-x-2">
              {crumbs.slice(0, -1).map((crumb, index) => (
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
          <button type="button" data-copy={markdownHref(page.path)} className={`needs-js -mr-3 shrink-0 print:hidden ${BUTTON}`}>
            <CopyIcon className="size-4" />
            <span>Copy page</span>
          </button>
        </div>

        {/* Search reads its extra words from an attribute, where nobody else meets them. */}
        <article
          data-pagefind-body
          data-words={page.keywords.join(", ") || undefined}
          data-pagefind-meta={`${page.keywords.length > 0 ? "keywords[data-words], " : ""}group:${page.group}`}
        >
          <h1 className="mt-2 text-[2rem] leading-[1.15] font-semibold tracking-[-0.03em] text-balance sm:text-[2.5rem]">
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
          <div className="prose mt-6" dangerouslySetInnerHTML={{ __html: page.html }} />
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

        <nav aria-label="Previous and next pages" className="mt-6 grid gap-3 sm:grid-cols-2 print:hidden">
          <Neighbor page={pages[at - 1]} way="Previous" />
          <Neighbor page={pages[at + 1]} way="Next" />
        </nav>
        <JsonLd
          data={articleData({ path: page.path, title: page.title ?? page.heading, description: page.description, updated: page.updated, crumbs })}
        />
      </main>
      <Toc headings={page.headings} />
    </Shell>
  );
}

function Neighbor({ page, way }: { page?: { path: string; label: string }; way: "Previous" | "Next" }) {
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
