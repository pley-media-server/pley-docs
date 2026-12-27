import { CloseIcon, GithubIcon, MenuIcon, SearchIcon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { ThemePicker } from "@/components/theme-picker";
import { GITHUB, pageHref, SITE_URL } from "@/lib/site";

const ROUND =
  "flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-fg/[0.06] hover:text-fg lg:size-10";

/** `menu`: whether the page has a sidebar, for the button that opens it on phones and tablets. */
export function Header({ menu }: { menu: boolean }) {
  return (
    <header className="sticky top-0 z-40 h-(--header) border-b border-border bg-bg/85 backdrop-blur-xl backdrop-saturate-150 print:hidden">
      <div className="mx-auto flex h-full max-w-(--page) items-center gap-1 px-2 sm:px-4 lg:gap-4 lg:px-8">
        {menu ? (
          // Without its script it leads to the front page, which lists every page.
          <a href={pageHref()} data-menu role="button" aria-label="Menu" aria-haspopup="dialog" className={`${ROUND} text-fg lg:hidden`}>
            <MenuIcon className="size-[1.375rem]" />
          </a>
        ) : null}
        <div className={`flex items-center lg:w-(--sidebar-width) lg:shrink-0 ${menu ? "" : "pl-2 lg:pl-0"}`}>
          <a href={SITE_URL} className="flex h-11 items-center rounded-lg" aria-label="Pley home page">
            <Logo id="ui-logo-header" />
          </a>
          {/* With very large text on a phone there is room for one of the two. */}
          <span aria-hidden className="mx-3 h-5 w-px bg-border-strong max-[17rem]:hidden" />
          <a
            href={pageHref()}
            className="flex h-11 items-center rounded-lg text-[1.05rem] font-medium tracking-[-0.015em] text-muted transition-colors hover:text-fg max-[17rem]:hidden"
          >
            Docs
          </a>
        </div>

        <button
          type="button"
          data-search
          aria-haspopup="dialog"
          className="needs-js header-search hidden h-11 min-w-0 max-w-md flex-1 items-center gap-2.5 rounded-xl border border-border bg-surface px-3.5 text-left text-sm text-muted transition-colors hover:border-border-strong hover:text-fg md:mx-4 md:flex lg:mx-0 lg:h-10"
        >
          <SearchIcon className="size-4 shrink-0" />
          <span className="flex-1 truncate">Search the docs</span>
          <Keys />
        </button>

        <div className="ml-auto flex items-center">
          <a href={GITHUB} className={`${ROUND} max-sm:hidden`} aria-label="Pley on GitHub">
            <GithubIcon className="size-[1.15rem]" />
          </a>
          <button type="button" popoverTarget="ui-themes" aria-label="Theme" className={`needs-js ${ROUND}`}>
            {/* The theme's own colors, as on the home page's button. */}
            <span aria-hidden className="theme-disc size-[1.15rem] rounded-full ring-1 ring-fg/25 forced-color-adjust-none" />
          </button>
          <ThemePicker />
        </div>
      </div>
    </header>
  );
}

/** The search shortcut. The browser script writes ⌘ on Apple's computers. */
export function Keys() {
  return (
    <span aria-hidden className="flex gap-1 font-sans text-[0.6875rem] font-medium text-subtle pointer-coarse:hidden">
      <kbd className="flex h-5 min-w-5 items-center justify-center rounded border border-current/35 px-1 font-sans" data-ctrl="">
        Ctrl
      </kbd>
      <kbd className="flex h-5 min-w-5 items-center justify-center rounded border border-current/35 px-1 font-sans">K</kbd>
    </span>
  );
}

/** Search within a thumb's reach, on phones and tablets. Round, so that it covers little of the page. */
export function SearchPill() {
  return (
    <button
      type="button"
      data-search
      aria-label="Search the docs"
      aria-haspopup="dialog"
      className="needs-js search-pill fixed right-4 z-30 flex size-[3.25rem] items-center justify-center rounded-full border border-border-strong bg-surface text-accent lg:hidden print:hidden"
    >
      <SearchIcon className="size-5" />
    </button>
  );
}

/** The menu on phones and tablets. src/browser/drawer.ts moves the sidebar into it. */
export function Drawer() {
  return (
    <dialog id="ui-drawer" aria-label="Menu" className="drawer">
      <div className="flex h-full flex-col bg-surface text-fg">
        <div className="flex h-(--header) shrink-0 items-center justify-between border-b border-border pr-2 pl-5">
          <Logo id="ui-logo-drawer" />
          <button type="button" data-close className={ROUND} aria-label="Close the menu">
            <CloseIcon className="size-[1.375rem]" />
          </button>
        </div>
        <div data-room className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pt-3 pb-10" />
      </div>
    </dialog>
  );
}
