// Lists the words of the docs beside Pagefind's index, from the texts in it, for the search to know a slip by
// (src/lib/words.ts).
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { corrected } from "../src/lib/query";
import { REFERENCE } from "../src/lib/site";
import { pack, type Words, wordsIn } from "../src/lib/words";

const INDEX = resolve(import.meta.dir, "..", "out", "pagefind");

const counts: Words = new Map();
for (const file of new Bun.Glob("fragment/*").scanSync({ cwd: INDEX })) {
  // A few letters of Pagefind's own come before the JSON.
  const text = gunzipSync(readFileSync(join(INDEX, file))).toString();
  const { url, content, meta } = JSON.parse(text.slice(text.indexOf("{"))) as { url: string; content: string; meta: Record<string, string> };
  const worth = url.startsWith(`/${REFERENCE}/`) ? 0 : 1;
  for (const word of wordsIn([content, meta.title, meta.keywords].join(" "))) counts.set(word, (counts.get(word) ?? 0) + worth);
}
if (counts.size === 0) throw new Error("Pagefind's index has no words");

// Of the API reference's own words, only those that would be taken for a slip of the guide's.
const guide: Words = new Map([...counts].filter(([, count]) => count > 0));
const kept: Words = new Map([...counts].filter(([word, count]) => count > 0 || corrected(word, guide) !== word));
const list = pack(kept);
writeFileSync(join(INDEX, "words.txt"), list);
console.log(`${kept.size} words for the search, ${(gzipSync(list).length / 1024).toFixed(1)} KB compressed`);
