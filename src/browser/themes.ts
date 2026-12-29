import { ACCENT_KEY, DARK, LIGHT, THEME_KEY } from "@/lib/themes";
import { find, findAll } from "./dom";
import { drawScenes } from "./scenes";

const root = document.documentElement;
const light = matchMedia("(prefers-color-scheme: light)");

const picked = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

/** Puts the picks on the page, and marks them in the picker (src/components/theme-picker.tsx). */
function show(theme: string, accent: string) {
  const choices = findAll<HTMLInputElement>("#ui-themes input");
  const known = (name: string, value: string) => choices.some((input) => input.name === name && input.value === value);
  if (!known("theme", theme)) theme = "";
  if (!known("accent", accent)) accent = "";

  root.dataset.theme = theme || (light.matches ? LIGHT : DARK);
  if (accent) root.dataset.accent = accent;
  else delete root.dataset.accent;
  // An accent's color depends on the theme, so each swatch wears the page's.
  for (const swatch of findAll("#ui-themes [data-accent]")) swatch.dataset.theme = root.dataset.theme;

  for (const input of choices) input.checked = input.value === (input.name === "theme" ? theme : accent);
  // The browser's own bar on a phone takes the page's color.
  const color = getComputedStyle(root).getPropertyValue("--color-bg").trim();
  for (const meta of findAll<HTMLMetaElement>('meta[name="theme-color"]')) meta.content = color;
}

const showPicked = () => show(picked(THEME_KEY) ?? "", picked(ACCENT_KEY) ?? "");

export function themes() {
  showPicked();
  // The system went light or dark, or a pick was made in another tab, or on the home page before coming back here.
  light.addEventListener("change", showPicked);
  addEventListener("storage", showPicked);
  addEventListener("pageshow", showPicked);

  find("#ui-themes")?.addEventListener("beforetoggle", drawScenes, { once: true });
  find("#ui-themes")?.addEventListener("change", ({ target }) => {
    const { name, value } = target as HTMLInputElement;
    const key = name === "theme" ? THEME_KEY : ACCENT_KEY;
    const other = find<HTMLInputElement>(`#ui-themes input[name="${name === "theme" ? "accent" : "theme"}"]:checked`)?.value ?? "";
    try {
      if (value) localStorage.setItem(key, value);
      else localStorage.removeItem(key);
    } catch {}
    if (name === "theme") show(value, other);
    else show(other, value);
  });
}
