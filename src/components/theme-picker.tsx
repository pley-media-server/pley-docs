import { CheckIcon } from "@/components/icons";
import { ACCENTS, THEMES } from "@/lib/themes";

/**
 * Pley's themes in a panel under the header's button. A popover, so the browser opens it, and closes it on Escape or a
 * press elsewhere; src/browser/themes.ts puts the pick on the page and keeps it, and
 * src/browser/scenes.ts draws each theme as a small landscape.
 */
export function ThemePicker() {
  return (
    <div id="ui-themes" popover="auto" role="dialog" aria-label="Theme" className="themes">
      <fieldset>
        <legend className="mb-3 text-sm font-semibold text-fg">Theme</legend>
        <label className="choice mb-4 flex h-11 items-center gap-3 px-3 text-sm font-medium text-fg">
          <input type="radio" name="theme" value="" defaultChecked className="sr-only" />
          <span aria-hidden className="flex overflow-hidden rounded-full ring-1 ring-fg/20">
            <span data-theme="midday" className="h-4 w-2 bg-surface" />
            <span data-theme="midnight" className="h-4 w-2 bg-surface" />
          </span>
          Same as system
          <Mark />
        </label>
        <div className="grid grid-cols-3 gap-x-3 gap-y-3.5">
          {THEMES.map((theme) => (
            <label key={theme.id} className="landscape cursor-pointer text-center text-xs font-medium">
              <input type="radio" name="theme" value={theme.id} className="sr-only" />
              <span className="frame block rounded-xl">
                <span data-theme={theme.id} aria-hidden className="scene block aspect-[3/2] overflow-hidden rounded-xl bg-bg bg-(image:--glow) ring-1 ring-fg/10 ring-inset" />
              </span>
              <span className="mt-2 block">{theme.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-4">
        <legend className="mb-1 text-sm font-semibold text-fg">Accent</legend>
        <div className="grid grid-cols-7 justify-items-center">
          {[{ id: "", name: "The theme's own" }, ...ACCENTS].map((accent) => (
            <label key={accent.id} title={accent.name} className="swatch flex h-11 w-full cursor-pointer items-center justify-center rounded-full">
              <input type="radio" name="accent" value={accent.id} defaultChecked={!accent.id} className="sr-only" aria-label={accent.name} />
              {/* Colored by the theme's own CSS, so the swatch is the color the page will have; the theme script names the theme
                  on it, before React looks at the page in `next dev`. */}
              <span data-accent={accent.id || "own"} suppressHydrationWarning aria-hidden className="flex size-7 items-center justify-center rounded-full text-accent-fg">
                <CheckIcon className="size-3.5" />
              </span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

const Mark = () => (
  <span aria-hidden className="mark ml-auto flex size-5 items-center justify-center rounded-full bg-accent text-accent-fg">
    <CheckIcon className="size-3" />
  </span>
);
