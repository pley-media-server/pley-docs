import type { Metadata } from "next";
import tall from "@/assets/planet-tall.webp";
import wide from "@/assets/planet-wide.webp";
import { Beta } from "@/components/beta";
import { Keys } from "@/components/header";
import { APPS, ArrowIcon, ChevronIcon, platformIcon, SearchIcon } from "@/components/icons";
import { Shell } from "@/components/shell";
import { FOLD_SCRIPT } from "@/lib/early";
import { AFTER, INSTALL, START } from "@/lib/front";
import { guide, pageAt } from "@/lib/guide";
import { navigation } from "@/lib/navigation";
import { JsonLd, pageMetadata, websiteData } from "@/lib/seo";
import { DESCRIPTION, pageHref } from "@/lib/site";

export const metadata: Metadata = {
  ...pageMetadata({ title: "Pley docs", description: DESCRIPTION }),
  title: { absolute: "Pley docs: install, set up and use the Pley media server" },
};

const HEADING = "text-xl font-semibold tracking-[-0.02em]";

/** The front page. Search leaves it out (no data-pagefind-body). */
export default function DocsHome() {
  const { pages } = guide();
  const groups = navigation();
  const platforms = pages.flatMap((page) => {
    const Icon = page.path.startsWith(INSTALL) ? platformIcon(page.path) : undefined;
    return Icon ? [{ ...page, Icon }] : [];
  });

  return (
    <Shell>
      <main id="ui-content" tabIndex={-1} className="mx-auto w-full max-w-[1180px] px-4 pt-4 pb-20 sm:px-8 sm:pt-8">
        {/* Midnight in every theme: the words are on the night of space. */}
        <header
          data-theme="midnight"
          className="relative isolate flex min-h-[32rem] flex-col overflow-hidden rounded-3xl bg-[#05050f] px-6 pt-10 text-white sm:min-h-[27rem] sm:justify-center sm:px-12 sm:py-12"
        >
          <picture>
            <source media="(width >= 40rem)" srcSet={wide.src} width={wide.width} height={wide.height} />
            <img
              src={tall.src}
              width={tall.width}
              height={tall.height}
              alt=""
              fetchPriority="high"
              className="absolute inset-x-0 bottom-0 -z-10 h-auto w-full sm:inset-0 sm:h-full sm:object-cover sm:object-[45%_50%] lg:object-[72%_50%]"
            />
          </picture>
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-linear-to-b from-[#05050f] from-28% via-[#05050f]/45 via-46% to-transparent to-62% sm:bg-linear-to-r sm:from-[#05050f]/75 sm:from-0% sm:via-[#05050f]/40 sm:to-62%"
          />
          <h1 className="text-[2.75rem] leading-none font-semibold tracking-[-0.04em] sm:text-6xl">Pley docs</h1>
          <p className="mt-4 max-w-md sm:max-w-sm lg:max-w-md text-lg leading-relaxed text-pretty text-white/85 sm:mt-5">
            Set up Pley on your computer or NAS, then watch on your TV, on your phone or in a browser.
          </p>
          <button
            type="button"
            data-search
            data-in-view
            aria-haspopup="dialog"
            className="needs-js mt-7 flex h-14 w-full items-center sm:max-w-sm lg:max-w-md gap-3 rounded-2xl border border-white/20 bg-[#0b0b1e]/65 px-5 text-left text-white/85 backdrop-blur-md transition-colors hover:border-white/40 hover:text-white sm:mt-8"
          >
            <SearchIcon className="size-5 shrink-0" />
            <span className="flex-1">Search the docs</span>
            <Keys />
          </button>
        </header>

        <nav aria-label="Apps" className="mt-6 sm:mt-8">
          <ul className="flex flex-wrap items-center justify-center gap-y-3 lg:justify-between lg:px-4">
            {APPS.map(({ path, name, size, Icon }) => (
              <li key={name} className="w-1/5 sm:w-auto">
                <a
                  href={pageHref(pageAt(path).path)}
                  aria-label={name}
                  title={name}
                  className="flex h-12 items-center justify-center rounded-xl text-subtle transition-colors hover:text-fg sm:px-3"
                >
                  <Icon className={size} />
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <ul className="mt-6 sm:mt-8 grid gap-4 md:grid-cols-3">
          {START.map(({ path, title, body }) => (
            <li key={path}>
              <a href={pageHref(pageAt(path).path)} className="card group block h-full rounded-2xl p-6 transition-colors hover:border-border-strong">
                <span className="flex items-start justify-between gap-4 text-lg font-semibold tracking-[-0.015em] text-fg">
                  {title}
                  <ArrowIcon className="mt-[0.3125rem] size-[1.125rem] shrink-0 text-subtle transition group-hover:translate-x-0.5 group-hover:text-accent" />
                </span>
                <span className="mt-2 block leading-relaxed text-pretty text-muted">{body}</span>
              </a>
            </li>
          ))}
        </ul>

        {platforms.length > 0 ? (
          <section className="mt-14">
            <h2 className={HEADING}>Install the server</h2>
            <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {platforms.map(({ Icon, ...page }) => (
                <li key={page.path}>
                  <a
                    href={pageHref(page.path)}
                    className="card group flex h-14 items-center gap-3 rounded-xl px-4 text-[0.9375rem] font-medium text-fg transition-colors hover:border-border-strong"
                  >
                    <Icon className="size-5 shrink-0 text-muted transition-colors group-hover:text-accent" />
                    <span className="truncate">{page.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="mt-14">
          <h2 className={HEADING}>Once it&rsquo;s running</h2>
          <ul className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
            {AFTER.map(({ path, title }) => (
              <li key={path}>
                <a
                  href={pageHref(pageAt(path).path)}
                  className="card group flex h-full min-h-14 items-center justify-between gap-3 rounded-xl px-4 py-3 text-[0.9375rem] leading-snug font-medium text-fg transition-colors hover:border-border-strong"
                >
                  {title}
                  <ArrowIcon className="size-4 shrink-0 text-subtle transition group-hover:translate-x-0.5 group-hover:text-accent max-sm:hidden" />
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-14">
          <h2 className={HEADING}>All pages</h2>
          <div id="ui-pages" className="mt-5 gap-4 sm:columns-2 lg:columns-3">
            {groups.map((group) => (
              // A phone folds the groups (FOLD_SCRIPT). Anywhere else they're open, and their titles are only titles.
              <details key={group.id} id={group.id} open className="group card mb-3 scroll-mt-24 break-inside-avoid rounded-2xl px-5 sm:mb-4 sm:px-6 sm:pt-5 sm:pb-4" suppressHydrationWarning>
                <summary className="flex min-h-14 cursor-pointer items-center justify-between font-semibold text-fg sm:pointer-events-none sm:min-h-0" suppressHydrationWarning>
                  <h3>{group.title}</h3>
                  <ChevronIcon className="size-4 shrink-0 text-subtle transition-transform group-open:rotate-90 sm:hidden" />
                </summary>
                <ul className="pb-3 sm:mt-2 sm:pb-0">
                  {group.pages.map((page) => (
                    <li key={page.path}>
                      <a
                        href={pageHref(page.path)}
                        className="flex min-h-11 items-center gap-2 py-1.5 text-[0.9375rem] leading-snug text-muted transition-colors hover:text-accent lg:min-h-9"
                      >
                        {page.label}
                        {page.beta ? <Beta /> : null}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
          <script dangerouslySetInnerHTML={{ __html: FOLD_SCRIPT }} />
        </section>
      </main>
      <JsonLd data={[websiteData()]} />
    </Shell>
  );
}
