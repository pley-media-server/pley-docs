<p align="center"><img src="src/app/icon.svg" width="96" height="96" alt=""></p>

<h1 align="center">Pley docs</h1>

The source of [pley.media/docs](https://pley.media/docs/), the documentation
for [Pley](https://github.com/pley-media-server/pley).

The pages are Markdown files in the Pley repository, under
[docs/guide](https://github.com/pley-media-server/pley/tree/master/docs/guide).
Edit them there. This repository builds the site from them, with Next.js,
Tailwind CSS and [Pagefind](https://pagefind.app).

## Development

```sh
bun install
bun run preview    # build and serve, with search: http://localhost:8787/docs/
bun run dev        # http://localhost:3000/docs/, without search
bun run check      # type-check
bun run lint
bun test
bun run check:docs # check the docs without building
```

The docs come from GitHub. To use a local copy, with its uncommitted changes:

```sh
PLEY_DIR=../pley bun run preview
```

`PLEY_REF` picks another branch or tag, and `PLEY_REPO` another clone.
While `bun run dev` runs, `bun run sync` copies the docs again.

## Pages

`docs/guide/pages.json` lists the pages in the sidebar's order:

| Field | What |
|---|---|
| `path` | The address: `install/docker` is `docs/guide/install/docker.md` |
| `label` | The name in the sidebar |
| `description` | One sentence for search engines, up to 155 characters |
| `title` | Optional: a longer title for search results |
| `file` | Optional: another Markdown file in the Pley repository |
| `beta` | Optional: `true` shows "Beta" beside the name |
| `keywords` | Optional: other words people search for |

Pages are GitHub Flavored Markdown, plus:

- Alerts, such as `> [!NOTE]`
- Code titles: ` ```yaml title="compose.yaml" `
- Tabs: `<!-- tabs -->`, a `####` heading for each tab, then `<!-- /tabs -->`
- `<details>`, `<kbd>`, and pictures from `docs/images`, with alt text

The build fails on broken links, missing alt text and pages that aren't in
`pages.json`.

When a page moves or is removed, add its old address to
`src/lib/redirects.ts`.

The API reference is built from `apps/server/openapi` in the Pley repository.

## Deploying

Pushing to `master` deploys the site once the repository is connected in
Cloudflare, under Workers & Pages → pley-docs → Settings → Builds, with the
build command `bun run build` and the deploy command `bunx wrangler deploy`.

To deploy by hand, run `bunx wrangler login` once, then `bun run deploy`.

Changes in the Pley repository appear with the next deploy.
