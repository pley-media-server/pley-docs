import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { names, searchWords, withoutSmallWords } from "@/lib/query";
import { ACCENTS, DARK, LIGHT, THEMES } from "@/lib/themes";

const SRC = resolve(import.meta.dir, "../src");
const read = (file: string) => readFileSync(join(SRC, file), "utf8");

test("no component asks for React in the browser, which the built pages don't have", () => {
  const files = [...new Bun.Glob("**/*.{ts,tsx}").scanSync({ cwd: SRC })];
  expect(files.filter((file) => /^\s*["']use client["']/m.test(read(file)))).toEqual([]);
});

/**
 * The colors of a theme as the browser works them out: each rule of the stylesheets that applies to <html> with that
 * theme and accent, in order, then the variables in the values.
 */
function colors(theme: string, accent?: string) {
  const values = new Map<string, string>();
  const applies = (selector: string) =>
    selector === ":root" ||
    selector === `[data-theme="${theme}"]` ||
    (accent !== undefined && (selector === `[data-accent="${accent}"]` || selector === `[data-theme="${theme}"][data-accent="${accent}"]`));
  for (const file of ["app/themes.css", "app/globals.css", "app/code.css"]) {
    const css = read(file).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!selectors.split(",").some((selector) => applies(selector.trim()))) continue;
      for (const [, name, value] of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) values.set(name, value.trim());
    }
  }
  const work = (value: string): string => {
    const name = /^var\((--[\w-]+)(?:,\s*([\s\S]+))?\)$/.exec(value);
    if (!name) return value;
    const own = values.get(name[1]);
    return work(own ?? name[2] ?? "");
  };
  return (name: string) => {
    const value = work(values.get(name) ?? "");
    if (!/^#[0-9a-f]{6}$/i.test(value)) throw new Error(`${theme}: ${name} is "${value}"`);
    return [1, 3, 5].map((at) => Number.parseInt(value.slice(at, at + 2), 16));
  };
}

const light = (color: number[]) => {
  const [r, g, b] = color.map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: number[], b: number[]) => {
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

test("search leaves out small words, which few pages have together", () => {
  expect(withoutSmallWords("how do i reset my password")).toBe("reset password");
  expect(withoutSmallWords("move from plex to")).toBe("move plex to");
  expect(withoutSmallWords('"back up the server"')).toBe('"back up the server"');
  expect(withoutSmallWords("the")).toBe("the");
});

test("search looks for the guide's words", () => {
  expect(searchWords("how do I log in on my tv")).toBe("sign tv");
  // Without "in", which would light up in half of every page.
  expect(searchWords("login")).toBe("sign");
  expect(searchWords("Logout")).toBe("sign out");
  expect(searchWords("a log file")).toBe("log file");
  expect(searchWords('"log in"')).toBe('"log in"');
});

test("a page that is named what was typed comes before one that only says it", () => {
  const apps = names("jellyfin", "Use Jellyfin apps with Pley", ["Infuse", "Jellyfin"]);
  const api = names("jellyfin", "Plex and Jellyfin APIs", ["endpoints"]);
  expect(apps).toBeGreaterThan(api);
  expect(api).toBeGreaterThan(names("jellyfin", "Connect other tools to Pley", ["Jellyfin API"]));
  expect(names("jellyfin", "Quick start", ["install"])).toBe(0);
  // Plurals, apostrophes and small words don't matter, nor what else is in the question.
  expect(names("How do I install Pley?", "Quick start", ["install"])).toBe(3);
  expect(names("cant log in", "Can't connect or sign in to Pley", ["can't log in"])).toBe(3);
  expect(names("my movie not showing up", "Missing or wrong titles", ["movie not showing"])).toBe(2);
});

test("search reads past one wrong letter in a word that is hard to spell", () => {
  expect(searchWords("subtitels")).toBe("subtitles");
  expect(searchWords("reset pasword")).toBe("reset password");
  expect(searchWords("jelyfin bufering")).toBe("jellyfin buffering");
  expect(searchWords("Sinology")).toBe("synology");
  // Words that are right, or half typed.
  for (const word of ["subtit", "subtitle", "samsung", "metal", "radar"]) expect(searchWords(word)).toBe(word);
});

describe("every theme is readable (WCAG AA, 4.5:1)", () => {
  test("the docs' own first themes are among them", () => {
    expect(THEMES.map(({ id }) => id)).toContain(LIGHT);
    expect(THEMES.map(({ id }) => id)).toContain(DARK);
  });

  for (const { id } of THEMES) {
    test(id, () => {
      const plain = colors(id);
      const faint: string[] = [];
      const check = (words: string, behind: string, color = plain) => {
        const ratio = contrast(color(words), color(behind));
        if (ratio < 4.5) faint.push(`${words} on ${behind}: ${ratio.toFixed(2)}`);
      };
      for (const behind of ["--color-bg", "--color-surface"]) {
        for (const words of ["--color-fg", "--color-muted", "--color-subtle"]) check(words, behind);
        for (const accent of [undefined, ...ACCENTS]) check("--color-accent", behind, colors(id, accent?.id));
      }
      for (const kind of ["keyword", "string", "constant", "function", "parameter", "comment"]) check(`--code-${kind}`, "--color-surface");
      for (const tone of ["success", "warning", "danger", "info"]) check(`--color-${tone}`, "--color-surface");
      expect(faint).toEqual([]);
    });
  }
});
