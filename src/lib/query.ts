import type { Words } from "./words";

const SMALL =
  /^(a|about|after|all|am|an|and|any|are|as|at|be|been|but|by|can|cannot|could|did|do|does|for|from|get|gets|getting|got|had|has|have|how|i|i['’]?m|if|in|into|is|it|its|just|many|me|much|my|of|on|or|our|please|pley|should|so|some|that|the|their|them|then|there|these|they|this|to|want|was|we|were|what|when|where|which|while|who|why|will|with|would|you|your)$/i;

/**
 * What a reader typed, without the small words, which are on every page: few say "how do i reset my password". A
 * search of small words alone stays as it is.
 */
export function withoutSmallWords(typed: string) {
  const words = typed.split(/\s+/);
  // The last word may be the start of another one.
  const kept = words.filter((word, index) => index === words.length - 1 || !SMALL.test(word));
  return kept.join(" ");
}

/** What to search for: what a reader typed, in the guide's words ("sign in" and "movie", never "log in" or "film"), without the small ones. */
export function searchWords(typed: string) {
  // Not in an address of the API, such as /api/auth/login.
  const signed = typed.replace(/(?<![/\w])log(?:ging)?[ -]?(in|out)\b/gi, "sign $1").replace(/\bfilm(s?)\b/gi, "movie$1");
  // "in" alone at the end would light up half of every page.
  return withoutSmallWords(signed.replace(/\bsign in\s*$/i, "sign"));
}

/** Whether a word is another with this many letters wrong, missing, too many, or swapped with the next. */
function slipped(typed: string, word: string, slips: number): boolean {
  let i = 0;
  while (i < typed.length && typed[i] === word[i]) i++;
  const [a, b] = [typed.slice(i), word.slice(i)];
  if (slips === 0 || !a || !b) return Math.max(a.length, b.length) <= slips;
  if (Math.abs(a.length - b.length) > slips) return false;
  return (
    slipped(a.slice(1), b.slice(1), slips - 1) ||
    slipped(a.slice(1), b, slips - 1) ||
    slipped(a, b.slice(1), slips - 1) ||
    (a[0] === b[1] && a[1] === b[0] && slipped(a.slice(2), b.slice(2), slips - 1))
  );
}

const single = (word: string) => word.replace(/s$/, "");
const ordered = (word: string) => [...word].sort().join("");

/**
 * A word as the docs have it: the commonest of theirs that is a slip away, or two for a long word. Their own words stay
 * as they are, and so does the beginning of one that is still being typed. British spellings are mostly such slips.
 */
export function corrected(typed: string, known: Words, typing = false) {
  const word = typed.toLowerCase().replace(/['’]/g, "");
  if (word.length < 4 || !/^\p{L}+$/u.test(word)) return typed;
  const american = word.replace(/^grey$/, "gray").replace(/ogue(?=s?$)/, "og").replace(/amme(?=s?$)/, "am");
  if (known.has(american) || known.has(single(american))) return american === word ? typed : american;
  if (typing && [...known.keys()].some((other) => other.startsWith(word))) return typed;
  for (const slips of word.length > 8 ? [1, 2] : [1]) {
    const near = [...known].filter(
      ([other, often]) =>
        // Few slips are in a word's first letter, and too many words of four letters are one letter from another.
        often > 0 && other[0] === word[0] && slipped(single(word), single(other), slips) && (word.length > 4 || ordered(word) === ordered(other)),
    );
    if (near.length > 0) return near.reduce((best, next) => (next[1] > best[1] ? next : best))[0];
  }
  return typed;
}

/** A name or a query as its bare words: without the small ones, case, punctuation or a plural's ending. */
function bare(text: string) {
  const words = text.toLowerCase().match(/[\p{L}\p{N}.’']+/gu) ?? [];
  const kept = words.filter((word) => !SMALL.test(word));
  return (kept.length > 0 ? kept : words).map((word) => word.replace(/[’']/g, "")).map((word) => (word.length > 3 ? word.replace(/s$/, "") : word));
}

/**
 * How well a query names a page, from its title and its extra words (`keywords` in pages.json): 3 when it is one of
 * them, 2 when it holds one of several words or begins the title's, 1 when it begins the words of one, and a little
 * more when the title has it too.
 */
export function names(query: string, title: string, keywords: string[]) {
  const typed = bare(query);
  if (typed.length === 0) return 0;
  const begin = (name: string[]) => typed.every((word) => name.some((other) => other.startsWith(word)));
  const heading = bare(title);
  const inTitle = begin(heading);
  const all = [heading, ...keywords.map(bare)];
  if (all.some((name) => name.join(" ") === typed.join(" "))) return inTitle ? 3.5 : 3;
  if (inTitle || all.some((name) => name.length > 1 && name.every((word) => typed.includes(word)))) return 2;
  return all.some(begin) ? 1 : 0;
}
