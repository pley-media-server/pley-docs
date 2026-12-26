/**
 * Pley's themes and accents, as the home page has them (src/lib/themes.ts in its repository), with the names the apps
 * use. Their colors are in src/app/themes.css.
 */
export const THEMES = [
  { id: "midnight", name: "Midnight" },
  { id: "midday", name: "Midday" },
  { id: "twilight", name: "Twilight" },
  { id: "starlight", name: "Starlight" },
  { id: "moonlight", name: "Moonlight" },
  { id: "nightshade", name: "Nightshade" },
  { id: "greenlight", name: "Greenlight" },
  { id: "sunshine", name: "Sunshine" },
  { id: "blacklight", name: "Blacklight" },
] as const;

export const ACCENTS = [
  { id: "sky", name: "Sky" },
  { id: "violet", name: "Violet" },
  { id: "miami", name: "Miami" },
  { id: "gold", name: "Gold" },
  { id: "mint", name: "Mint" },
  { id: "amber", name: "Amber" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

/** What the docs wear until someone picks a theme: the system's light or dark. */
export const LIGHT: ThemeId = "midday";
export const DARK: ThemeId = "midnight";

/** Where the browser keeps the pick. The home page is on the same origin and uses the same keys. */
export const THEME_KEY = "pley.site.theme";
export const ACCENT_KEY = "pley.site.accent";
