/** The home page, and the path the docs are served under: keep it in step with next.config.ts and wrangler.jsonc. */
export const SITE_URL = "https://pley.media";
export const BASE_PATH = "/docs";
export const DOCS_URL = `${SITE_URL}${BASE_PATH}`;

export const SITE_NAME = "Pley docs";
export const DESCRIPTION =
  "How to install, set up and use Pley, the free, open-source media server for movies, shows, music and live TV.";

/** A page's address on this site, always with the trailing slash; the front page's when there's no path. */
export const pageHref = (path?: string) => (path ? `${BASE_PATH}/${path}/` : `${BASE_PATH}/`);

/** Where the API reference is (src/lib/openapi.ts). */
export const REFERENCE = "api/reference";
/** The whole description of the API, as a file (scripts/prepare.ts). */
export const OPENAPI_HREF = `${BASE_PATH}/api/openapi.json`;

/** The same page as Markdown (scripts/prepare.ts writes it), and its picture for link previews (src/app/og). */
export const markdownHref = (path: string) => `${BASE_PATH}/${path}.md`;
export const cardHref = (path = "docs") => `${BASE_PATH}/og/${path}.jpg`;

export const GITHUB = "https://github.com/pley-media-server/pley";
export const RELEASES = `${GITHUB}/releases`;
export const ISSUES = `${GITHUB}/issues`;

/** A permanent invite to the Pley Discord, landing in #welcome. */
export const DISCORD = "https://discord.gg/wSsVdRRnT3";

/** The branch readers' links to GitHub open, whichever branch the docs were fetched from. */
const BRANCH = "master";
export const githubFile = (file: string) => `${GITHUB}/blob/${BRANCH}/${file}`;
export const githubFolder = (folder: string) => `${GITHUB}/tree/${BRANCH}/${folder}`;
export const githubEdit = (file: string) => `${GITHUB}/edit/${BRANCH}/${file}`;
