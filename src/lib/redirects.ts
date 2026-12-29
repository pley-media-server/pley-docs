/** Every page the docs had before the guide in docs/guide. Their addresses keep working. */
export const OLD_PAGES = [
  "quick-start",
  "requirements",
  "install/docker",
  "install/unraid",
  "install/synology",
  "install/windows",
  "install/macos",
  "install/linux",
  "first-start",
  "naming-media",
  "moving-from-plex",
  "remote-access",
  "apps",
  "apps/android",
  "apps/samsung",
  "apps/lg",
  "apps/roku",
  "apps/kodi",
  "configuration",
  "quality",
  "storage",
  "features",
  "compatibility",
  "api",
  "development",
  "transcoder",
  "ffmpeg",
  "releasing",
] as const;

/**
 * Where each old page went: a path in docs/guide/pages.json, with a #fragment if it's now part of a page. The same
 * path means the page is still there. An empty string is the front page, and an https:// address a page outside the
 * docs. A page that moves later goes here too.
 */
export const REDIRECTS: Record<(typeof OLD_PAGES)[number], string> & Record<string, string> = {
  "quick-start": "quick-start",
  requirements: "requirements",
  "install/docker": "install/docker",
  "install/unraid": "install/unraid",
  "install/synology": "install/synology",
  "install/windows": "install/windows",
  "install/macos": "install/macos",
  "install/linux": "install/linux",
  "first-start": "quick-start",
  "naming-media": "libraries/naming",
  "moving-from-plex": "moving-from-plex",
  "remote-access": "server/remote-access",
  apps: "apps",
  "apps/android": "apps/android",
  "apps/samsung": "apps/samsung",
  "apps/lg": "apps/lg",
  "apps/roku": "apps/roku",
  "apps/kodi": "apps/kodi",
  configuration: "reference/configuration",
  quality: "watch/playback",
  storage: "reference/data-folder",
  features: "https://pley.media/features",
  compatibility: "develop/compatibility",
  api: "develop/api",
  development: "develop/contributing",
  transcoder: "develop/contributing",
  ffmpeg: "develop/contributing",
  releasing: "develop/contributing",
  // Never a page, but an address people try.
  plex: "moving-from-plex",
};

const outside = (path: string) => path.startsWith("https://");

/** What's wrong with a map of redirects. `ids` answers a page's #fragments, or undefined if there's no such page. */
export function checkRedirects(redirects: Record<string, string>, ids: (path: string) => ReadonlySet<string> | undefined) {
  const problems: string[] = [];
  for (const [from, to] of Object.entries(redirects)) {
    const [path, hash] = to.split("#");
    if (path === from) {
      if (!ids(from)) problems.push(`${from} isn't a page any more: say where it went`);
      continue;
    }
    if (ids(from)) problems.push(`${from} is a page, and the redirect to ${to || "the front page"} would hide it`);
    if (!path || outside(path)) continue;
    const found = ids(path);
    if (!found) problems.push(`${from} goes to ${path}, which isn't a page`);
    else if (hash && !found.has(hash)) problems.push(`${from} goes to ${to}, and that page has no heading #${hash}`);
  }
  return problems;
}

/**
 * Cloudflare's _redirects file (https://developers.cloudflare.com/workers/static-assets/redirects/), read from the
 * assets folder before any asset is looked up. Addresses are written in full, with the /docs that wrangler.jsonc sets
 * as base_path. Each page has two lines: Cloudflare matches the address with and without the last slash separately.
 */
export function redirectLines(redirects: Record<string, string>, href: (path?: string) => string) {
  return Object.entries(redirects).flatMap(([from, to]) => {
    const [path, hash] = to.split("#");
    if (path === from) return [];
    const target = (outside(path) ? path : href(path)) + (hash ? `#${hash}` : "");
    return [`${href(from).slice(0, -1)} ${target} 301`, `${href(from)} ${target} 301`];
  });
}
