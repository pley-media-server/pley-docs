import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/** What scripts/sync.ts writes beside the files it fetched. Paths are from the root of the Pley repository. */
export type Source = {
  /** Every file in the repository, fetched or not: links to them are checked against this list. */
  files: string[];
  /** When each fetched file last changed (ISO 8601). Empty without Git. */
  updated: Record<string, string>;
};

export const SOURCE_FILE = "source.json";

/** Where scripts/sync.ts puts Pley's docs. */
const CONTENT = join(process.cwd(), "content", "pley");

/** A fetched file's place on this computer. */
export const contentPath = (file: string) => join(CONTENT, file);
export const isFetched = (file: string) => existsSync(contentPath(file));

/**
 * Remembers what a file was turned into until the file changes: a build reads each page once, and `bun run dev` shows
 * an edit after `bun run sync`.
 */
export function perFile<T>(make: (text: string, file: string) => T): (file: string) => T {
  const made = new Map<string, { changed: number; value: T }>();
  return (file) => {
    const changed = statSync(contentPath(file)).mtimeMs;
    const known = made.get(file);
    if (known?.changed === changed) return known.value;
    const value = make(readFileSync(contentPath(file), "utf8").replaceAll("\r\n", "\n"), file);
    made.set(file, { changed, value });
    return value;
  };
}

const readSource = perFile((text) => {
  const { files, updated } = JSON.parse(text) as Source;
  const folders = new Set<string>();
  for (const file of files) {
    for (let at = file.indexOf("/"); at !== -1; at = file.indexOf("/", at + 1)) folders.add(file.slice(0, at));
  }
  return { files: new Set(files), folders, updated };
});

export function source() {
  if (!isFetched(SOURCE_FILE)) throw new Error("Pley's docs aren't here yet: run `bun run sync`.");
  return readSource(SOURCE_FILE);
}
