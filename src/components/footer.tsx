import { DISCORD, GITHUB, ISSUES, RELEASES, SITE_URL } from "@/lib/site";

const LINKS = [
  { href: SITE_URL, label: "pley.media" },
  { href: RELEASES, label: "Releases" },
  { href: ISSUES, label: "Report a problem" },
  { href: DISCORD, label: "Discord" },
  { href: GITHUB, label: "GitHub" },
];

export function Footer() {
  return (
    <footer className="border-t border-border print:hidden">
      <div className="mx-auto flex max-w-(--page) flex-col gap-x-8 gap-y-2 px-4 pt-6 pb-28 text-sm text-subtle sm:px-6 lg:flex-row-reverse lg:items-center lg:justify-between lg:px-8 lg:pb-6">
        <ul className="-mx-2.5 flex flex-wrap sm:-mx-3">
          {LINKS.map((link) => (
            <li key={link.label}>
              <a href={link.href} className="flex h-11 items-center px-2.5 text-muted transition-colors hover:text-fg sm:px-3">
                {link.label}
              </a>
            </li>
          ))}
        </ul>
        <p className="text-muted">Copyright © 2026 Pley Media</p>
      </div>
    </footer>
  );
}
