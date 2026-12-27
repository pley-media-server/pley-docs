import type { Metadata } from "next";
import tall from "@/assets/lighthouse-tall.webp";
import wide from "@/assets/lighthouse-wide.webp";
import { Beta } from "@/components/beta";
import { Keys } from "@/components/header";
import { APPS, ArrowIcon, platformIcon, SearchIcon } from "@/components/icons";
import { Shell } from "@/components/shell";
import { INSTALL, START } from "@/lib/front";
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
        {/* Midnight in every theme: the words are on a night sky. */}
        <header
          data-theme="midnight"
          className="relative isolate flex min-h-[32rem] flex-col overflow-hidden rounded-3xl bg-[#0b1429] px-6 pt-10 text-white sm:min-h-[27rem] sm:justify-center sm:px-12 sm:py-12"
        >
          <picture>
            <source media="(width >= 40rem)" srcSet={wide.src} width={wide.width} height={wide.height} />
            <img
              src={tall.src}
              width={tall.width}
              height={tall.height}
              alt=""
              fetchPriority="high"
              className="absolute inset-x-0 bottom-0 -z-10 h-auto w-full sm:inset-0 sm:h-full sm:object-cover sm:object-[70%_50%]"
            />
          </picture>
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-linear-to-b from-[#0b1429] from-26% via-[#0b1429]/45 via-50% to-transparent to-65% sm:bg-linear-to-r sm:from-[#070d20]/80 sm:from-0% sm:via-[#070d20]/45 sm:to-70%"
          />
          <h1 className="text-[2.75rem] leading-none font-semibold tracking-[-0.04em] sm:text-6xl">Pley docs</h1>
          <p className="mt-4 max-w-md sm:max-w-sm lg:max-w-md text-lg leading-relaxed text-pretty text-white/85 sm:mt-5">
            Set up Pley Media Server on your computer or NAS, and watch on your TV, phone and browser.
          </p>
          <button
            type="button"
            data-search
            data-in-view
            aria-haspopup="dialog"
            className="needs-js mt-7 flex h-14 w-full items-center sm:max-w-sm lg:max-w-md gap-3 rounded-2xl border border-white/20 bg-[#0a1226]/70 px-5 text-left text-white/85 backdrop-blur-md transition-colors hover:border-white/40 hover:text-white sm:mt-8"
          >
            <SearchIcon className="size-5 shrink-0" />
            <span className="flex-1">Search the docs</span>
            <Keys />
          </button>
        </header>

        <nav aria-label="Apps" className="mt-6 sm:mt-8">
          <ul className="flex flex-wrap justify-center gap-y-3 lg:justify-between">
            {APPS.map(({ path, name, size, Icon }) => (
              <li key={name} className="w-1/5 max-[350px]:w-1/3 sm:w-[5.5rem]">
                <a
                  href={pageHref(pageAt(path).path)}
                  className="group flex flex-col items-center gap-1.5 rounded-xl py-1.5 text-muted transition-colors hover:text-fg"
                >
                  <span className="flex h-8 items-center justify-center">
                    <Icon className={size} />
                  </span>
                  <span className="text-[0.6875rem] whitespace-nowrap text-subtle sm:text-xs transition-colors group-hover:text-fg">{name}</span>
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
            <h2 className={HEADING}>Install</h2>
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
          <h2 className={HEADING}>All pages</h2>
          <div className="mt-5 gap-4 sm:columns-2 lg:columns-3">
            {groups.map((group) => (
              <div key={group.id} id={group.id} className="card mb-4 scroll-mt-24 break-inside-avoid rounded-2xl px-6 pt-5 pb-4">
                <h3 className="font-semibold text-fg">{group.title}</h3>
                <ul className="mt-2">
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
              </div>
            ))}
          </div>
        </section>
      </main>
      <JsonLd data={[websiteData()]} />
    </Shell>
  );
}
