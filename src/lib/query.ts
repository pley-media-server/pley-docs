const SMALL = /^(a|an|and|are|at|can|do|does|for|from|how|i|in|is|it|my|of|on|or|the|to|what|where|with)$/i;

/**
 * What a reader typed, without the small words: search only finds pages that have every word, and few say "how do i
 * reset my password". Words in quotes, and a search of small words alone, stay as they are.
 */
export function withoutSmallWords(typed: string) {
  if (typed.includes('"')) return typed;
  const words = typed.split(/\s+/);
  // The last word may be the start of another one.
  const kept = words.filter((word, index) => index === words.length - 1 || !SMALL.test(word));
  return kept.join(" ");
}

/** What to search for: what a reader typed, in the guide's words ("sign in", never "log in"), without the small ones. */
export function searchWords(typed: string) {
  if (typed.includes('"')) return typed;
  return withoutSmallWords(typed.replace(/\blog(?:ging)?[ -]?(in|out)\b/gi, "sign $1"));
}
