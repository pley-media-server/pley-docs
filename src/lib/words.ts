// The words of the docs, for the search: one that isn't among them may be a slip of one that is. scripts/words.ts
// writes the list after a build, and the browser reads it when someone opens the search.

/** The words, each with how often the guide has it, from 1 to 5. It is 0 for a word that only the API reference has. */
export type Words = Map<string, number>;

/** A text's words of four letters or more. "Wi-Fi" is also "wifi". */
export function wordsIn(text: string) {
  const found = text.toLowerCase().match(/\p{L}+(?:[-'’]\p{L}+)*/gu) ?? [];
  return found.flatMap((word) => [...new Set([word.replace(/[-'’]/g, ""), ...word.split(/[-'’]/)])]).filter((word) => word.length > 3 && word.length < 25);
}

/** The list as text, in half the space: a word is a letter for how much of the last one it begins with, the rest of it, and how often it's there. */
export function pack(counts: Words) {
  let last = "";
  return [...counts]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([word, count]) => {
      let same = 0;
      while (same < last.length && word[same] === last[same]) same++;
      last = word;
      return String.fromCharCode(65 + same) + word.slice(same) + (count && Math.min(Math.ceil(Math.log2(count + 1) / 2), 5));
    })
    .join("");
}

export function unpack(text: string): Words {
  let last = "";
  return new Map([...text.matchAll(/([A-Z])(\D*)(\d)/g)].map(([, same, rest, often]) => [(last = last.slice(0, same.charCodeAt(0) - 65) + rest), Number(often)]));
}
