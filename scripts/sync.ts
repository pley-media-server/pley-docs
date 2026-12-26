// Fetches Pley's docs into content/pley: the guide, its pictures, the API's description, and the other Markdown files
// a page can show. Git ignores the folder.
//
//   bun scripts/sync.ts               from GitHub
//   bun scripts/sync.ts --if-missing  only if nothing was fetched yet (for `bun run dev`)
//
// PLEY_DIR=<folder> copies them from a working folder instead, as it is on the disk, uncommitted files too.
// PLEY_REF picks another branch or tag. PLEY_REPO points at another clone: a URL or a local folder.
import { cpSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { OPENAPI_FILE } from "../src/lib/openapi";
import { type Source, SOURCE_FILE } from "../src/lib/source";
import { readOpenApi } from "./openapi";

const CONTENT = resolve(import.meta.dir, "..", "content", "pley");
const folder = process.env.PLEY_DIR;
const repo = process.env.PLEY_REPO || "https://github.com/pley-media-server/pley.git";
const ref = process.env.PLEY_REF || "master";

/** Where the Pley repository describes its HTTP API. */
const API = "apps/server/openapi";
/** What's fetched, as Git's sparse checkout names it. */
const PATTERNS = ["/docs/guide/", "/docs/images/", "/docs/*.md", "/deploy/**/README.md", "/*.md", `/${API}/`];
/** The same, for a folder's files. */
const WANTED = /^(docs\/(guide|images)\/.+|docs\/[^/]+\.md|deploy\/(.+\/)?README\.md|[^/]+\.md|apps\/server\/openapi\/.+)$/;

if (process.argv.includes("--if-missing") && !folder && existsSync(join(CONTENT, SOURCE_FILE))) process.exit(0);

function git(args: string[], cwd?: string) {
  const result = Bun.spawnSync(["git", "-c", "core.quotePath=false", ...args], { cwd, stdout: "pipe", stderr: "pipe" });
  return result.exitCode === 0 ? result.stdout.toString().trim() : undefined;
}

function mustGit(args: string[], cwd?: string) {
  const output = git(args, cwd);
  if (output !== undefined) return output;
  console.error(`git ${args[0]} failed for ${folder ?? repo}`);
  process.exit(1);
}

const lines = (output: string) => output.split("\n").filter(Boolean);

/** When each file last changed: one pass over the history, newest first, so the first time a file is named counts. */
function lastChanges(cwd: string) {
  const updated: Record<string, string> = {};
  // Without rename detection, which would download every version of every file.
  const log = git(["log", "--no-renames", "--format=%x00%cI", "--name-only", "--relative", "--", "docs", "deploy", ":(glob)*.md"], cwd);
  let date = "";
  for (const line of lines(log ?? "")) {
    if (line.startsWith("\0")) date = line.slice(1);
    else if (WANTED.test(line)) updated[line] ??= date;
  }
  return updated;
}

function copyFolder(from: string): Source {
  if (!existsSync(from) || !statSync(from).isDirectory()) {
    console.error(`PLEY_DIR isn't a folder: ${from}`);
    process.exit(1);
  }
  // What Git tracks, and new files it doesn't ignore. A folder without Git gives up every file it has.
  const tracked = git(["ls-files", "--cached", "--others", "--exclude-standard"], from);
  const files = tracked === undefined ? [...new Bun.Glob("**/*").scanSync({ cwd: from, dot: true })].map((file) => file.replaceAll("\\", "/")) : lines(tracked);
  const present = files.filter((file) => existsSync(join(from, file)));
  for (const file of present.filter((name) => WANTED.test(name))) {
    mkdirSync(dirname(join(CONTENT, file)), { recursive: true });
    cpSync(join(from, file), join(CONTENT, file));
  }
  return { files: present, updated: lastChanges(from) };
}

function clone(): Source {
  // A clone of a local folder needs a file:// address to be a partial one.
  const source = existsSync(repo) ? pathToFileURL(resolve(repo)).href : repo;
  // Every commit, for the dates, but only the files the site shows.
  mustGit(["clone", "--quiet", "--filter=blob:none", "--sparse", "--single-branch", "--branch", ref, source, CONTENT]);
  mustGit(["sparse-checkout", "set", "--no-cone", ...PATTERNS], CONTENT);
  const files = lines(mustGit(["ls-tree", "-r", "--name-only", "HEAD"], CONTENT));
  const updated = lastChanges(CONTENT);
  rmSync(join(CONTENT, ".git"), { recursive: true, force: true });
  return { files, updated };
}

rmSync(CONTENT, { recursive: true, force: true });
mkdirSync(folder ? CONTENT : dirname(CONTENT), { recursive: true });
const source = folder ? copyFolder(resolve(folder)) : clone();
writeFileSync(join(CONTENT, SOURCE_FILE), JSON.stringify(source));

const api = readOpenApi(join(CONTENT, API));
if (api) writeFileSync(join(CONTENT, OPENAPI_FILE), JSON.stringify(api, null, 2));

const count = source.files.filter((file) => WANTED.test(file)).length;
console.log(`${count} files from ${folder ? resolve(folder) : `${repo} (${ref})`}`);
