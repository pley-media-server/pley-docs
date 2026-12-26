/**
 * The Pley mark: three posters on a shelf, play cut out of the front one (apps/web/public/favicon.svg in the Pley
 * repository). It is drawn in the theme's logo colors, as in the apps: the front poster a gradient from
 * brand-light to brand, the middle one brand-deep, the back one brand-far.
 */
export function LogoMark({ id, className }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="12" y1="15" x2="34" y2="49" gradientUnits="userSpaceOnUse">
          <stop offset="0" style={{ stopColor: "var(--color-brand-light)" }} />
          <stop offset="1" style={{ stopColor: "var(--color-brand)" }} />
        </linearGradient>
      </defs>
      <g transform="translate(-16 -16) scale(1.5)">
        <path className="fill-brand-far" d="M46 21.5h3a3 3 0 0 1 3 3v15a3 3 0 0 1-3 3h-3z" />
        <path className="fill-brand-deep" d="M36 18.5h4.5a3.5 3.5 0 0 1 3.5 3.5v20a3.5 3.5 0 0 1-3.5 3.5H36z" />
        <path
          fill={`url(#${id})`}
          fillRule="evenodd"
          d="M16 15.5h14a4 4 0 0 1 4 4v25a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4v-25a4 4 0 0 1 4-4zM19 27v10a1 1 0 0 0 1.51.86l8.5-5a1 1 0 0 0 0-1.72l-8.5-5A1 1 0 0 0 19 27z"
        />
      </g>
    </svg>
  );
}

export function Logo({ id, className = "" }: { id: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark id={id} className="size-7 shrink-0" />
      <span className="text-[1.25rem] font-bold tracking-[-0.03em] text-fg">Pley</span>
    </span>
  );
}
