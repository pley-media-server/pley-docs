<p align="center"><a href="https://pley.media/docs/"><img src="src/app/icon.svg" width="96" height="96" alt=""></a></p>

<h1 align="center">Pley docs</h1>

<p align="center">The site at <a href="https://pley.media/docs/">pley.media/docs</a>: how to install, set up and use <a href="https://github.com/pley-media-server/pley">Pley</a>,<br>the self-hosted media server for movies, shows, music, audiobooks and live TV.</p>

<p align="center">
<a href="https://github.com/pley-media-server/pley-docs/actions/workflows/ci.yml"><img src="https://github.com/pley-media-server/pley-docs/actions/workflows/ci.yml/badge.svg?branch=master" alt="CI"></a>
<a href="https://pley.media/docs/"><img src="https://img.shields.io/badge/docs-pley.media-0284C7" alt="Read the docs"></a>
<a href="https://discord.gg/wSsVdRRnT3"><img src="https://img.shields.io/badge/discord-join-5865F2?logo=discord&logoColor=white" alt="Pley's Discord"></a>
</p>

<p align="center">
<a href="https://pley.media/docs/quick-start/">Quick start</a> ·
<a href="https://pley.media/docs/install/docker/">Docker</a> ·
<a href="https://pley.media/docs/apps/">Apps</a> ·
<a href="https://pley.media/docs/moving-from-plex/">Moving from Plex</a> ·
<a href="https://pley.media/docs/api/reference/">API reference</a> ·
<a href="https://pley.media/docs/troubleshooting/">Troubleshooting</a>
</p>

## Fix or add a page

The words aren't here. They are in the Pley repository, in
[docs/guide](https://github.com/pley-media-server/pley/tree/master/docs/guide):
to change a page, change its file there. This repository turns them into the
site, so come here to change how the docs look, search or build.

[What a page can hold](#what-a-page-can-hold) has the Markdown a page can use,
and how to add one to the sidebar.

## What the site does

- Search that forgives a typo, and runs in the browser
- An API reference made from the server's OpenAPI description
- The same themes as [pley.media](https://pley.media), and the reader's choice
  kept between the two
- Each page as Markdown too, with an
  [llms.txt](https://pley.media/docs/llms.txt) that lists them
- Plain HTML pages, with about 7 KB of JavaScript
- A build that stops at a broken link, a missing picture or a picture without
  alt text

It is built with [Next.js](https://nextjs.org) 16 and
[Tailwind CSS](https://tailwindcss.com) 4, run with [Bun](https://bun.sh),
searched with [Pagefind](https://pagefind.app), and hosted on Cloudflare as
static files.

## Run it

With [Bun](https://bun.sh) installed:

```sh
git clone https://github.com/pley-media-server/pley-docs.git
cd pley-docs
bun install
bun run preview
```

The site is then at <http://localhost:8787/docs/>, with search.

| Command | What it does |
|---|---|
| `bun run preview` | Builds the site and serves it, with search |
| `bun run dev` | Serves it at <http://localhost:3000/docs/> as you change it, without search |
| `bun run check:docs` | Fetches the docs and checks them, without building |
| `bun run check` | Checks the types |
| `bun run lint` | Runs ESLint |
| `bun test` | Runs the tests |

## Preview docs that aren't pushed yet

`PLEY_DIR` takes the docs from a folder on your computer, as they are, with
changes you haven't committed:

```sh
PLEY_DIR=../pley bun run preview
```

In PowerShell: `$env:PLEY_DIR = "..\pley"; bun run preview`.

Without it, the docs come from GitHub. `PLEY_REF` picks a branch or a tag
(`master` if it isn't set), and `PLEY_REPO` another clone.

`bun run dev` keeps the docs it has. With `PLEY_DIR` set it copies them again
each time it starts, and `bun run sync` does the same while it runs. After a
build, start `wrangler dev` again: a running one keeps the old list of files.

## What a page can hold

`docs/guide/pages.json` lists the pages, by group, in the sidebar's order:

| Field | What |
|---|---|
| `path` | The address: `install/docker` is pley.media/docs/install/docker/, and its file is `docs/guide/install/docker.md` |
| `label` | Its name in the sidebar |
| `description` | One sentence for search engines, up to 155 characters |
| `title` | Optional: a longer title for search results |
| `file` | Optional: another Markdown file of the Pley repository |
| `beta` | Optional: `true` puts "Beta" beside its name |
| `keywords` | Optional: other words people search for. Only the site's search sees them |

A page is GitHub Flavored Markdown and reads well on GitHub too. It can also
have:

- Alerts: `> [!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` and `[!CAUTION]`.
- A title on a block of code: ` ```yaml title="compose.yaml" `.
- Tabs: `<!-- tabs -->`, `####` headings, one for each tab, and
  `<!-- /tabs -->`. A picked tab is picked on every page that has one with the
  same name.
- `<details>`, `<kbd>`, and pictures from `docs/images`, with alt text.

A link to another `.md` file goes to its page here, or to GitHub if it has
none.

The build stops, and names the file and the line, when a link, a `#fragment`
or a picture leads nowhere, a picture has no alt text, a file isn't in
`pages.json`, or a description is missing or too long.

## The API reference

`/docs/api/reference/` is made from the OpenAPI description in
`apps/server/openapi` in the Pley repository: `openapi.json` if there is one,
or else its YAML files, joined. Each tag is a page. The whole description is
also at `/docs/api/openapi.json`. Without a description, the site is built
without the reference.

## How it's built

`bun run build` runs these in order:

1. `scripts/sync.ts` fetches the docs into `content/pley/`, with the date each
   file last changed.
2. `scripts/prepare.ts` checks them, and writes what is served as it is into
   `public/`: the pictures, each page as Markdown, `llms.txt`, the API's
   description, the browser scripts, `_redirects` and `_headers`.
3. `next build` renders the pages into `out/`.
4. `scripts/finish.ts` takes Next.js's own scripts out of the pages, and prints
   what a page weighs.
5. `pagefind` indexes `out/` for search.
6. `scripts/words.ts` lists the docs' words beside the index, for the search to
   know a slip by.

Git ignores the three folders.

The pages are plain HTML. React only runs in the build, so a component with
`"use client"` would do nothing, and a test refuses it. What the browser runs
is `src/browser/`: one script, about 7 KB compressed. Opening the search loads
the rest: `src/browser/find.ts` and the list of words, about 9 KB together, and
the parts of Pagefind's index it needs.

Pagefind only finds pages that have every word. `src/browser/find.ts` also asks
it for each word by itself and puts the pages in order: by their titles,
`keywords` and headings, then by how many of the words they have. A word the
docs don't have is read as the nearest one they do, a letter or two away, so
`keywords` needs no misspellings or British spellings.

## Where things are

| Path | What |
|---|---|
| `src/lib/redirects.ts` | Where the docs' old addresses go |
| `src/lib/front.ts` | The front page's three starting points |
| `src/lib/pages.ts` | Reads and checks `pages.json` |
| `src/lib/markdown.ts`, `links.ts`, `highlight.ts` | Markdown to HTML, its links and its code |
| `src/lib/openapi.ts`, `src/components/reference.tsx` | The API reference |
| `src/lib/themes.ts`, `src/app/themes.css` | The themes, the same as the home page's, which shares the reader's choice with the docs |
| `src/app/[...slug]/page.tsx` | A page |
| `src/app/og/` | The picture a link to a page shows |
| `src/browser/` | The browser scripts: menu, search, tabs, themes, copy buttons |
| `src/lib/query.ts`, `src/lib/words.ts` | What a search looks for, and the docs' words |
| `test/` | Tests of all of the above |

To move or remove a page, change it in the Pley repository, and say in
`REDIRECTS` in `src/lib/redirects.ts` where its old address goes. The build
stops if that leads nowhere.

## Deploying to Cloudflare

The site is a Worker with only static files, on the route `pley.media/docs*`.
The home page is another Worker, and gets everything else.

Pushing to `master` deploys it, once the repository is connected in the
Cloudflare dashboard: Workers & Pages → pley-docs → Settings → Builds, with the
branch `master`, the build command `bun run build` and the deploy command
`bunx wrangler deploy`.

By hand: `bunx wrangler login` once, then `bun run deploy`.

A change in the Pley repository reaches the site with the next deploy.
