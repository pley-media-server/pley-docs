const SMALL = /^(a|am|an|and|are|at|be|can|could|did|do|does|for|from|got|has|have|how|i|i['’]?m|in|is|it|many|me|much|my|of|on|or|please|pley|should|the|there|this|to|want|we|what|when|where|why|will|with|you|your)$/i;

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

// Words people look for and often mistype. None is a letter away from another word of the guide.
const HARD = ["subtitles", "password", "jellyfin", "buffering", "synology", "unraid", "transcoding", "tautulli", "kometa", "crosswatch", "samsung", "sideload", "chromecast", "airplay", "tailscale", "radarr", "sonarr", "troubleshooting", "audiobooks", "metadata", "invitation"];

/** Whether a word is another with one letter wrong, missing, too many, or swapped with the next. */
function slipped(typed: string, word: string) {
  let i = 0;
  while (i < typed.length && typed[i] === word[i]) i++;
  const [a, b] = [typed.slice(i), word.slice(i)];
  if (!a) return false; // the word's beginning: they're still typing it
  return a.slice(1) === b.slice(1) || a.slice(1) === b || a === b.slice(1) || (a[0] === b[1] && a[1] === b[0] && a.slice(2) === b.slice(2));
}

const corrected = (word: string) => HARD.find((hard) => slipped(word.toLowerCase(), hard)) ?? word;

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
  const line = ` ${typed.join(" ")} `;
  if (all.some((name) => name.join(" ") === typed.join(" "))) return inTitle ? 3.5 : 3;
  if (inTitle || all.some((name) => name.length > 1 && line.includes(` ${name.join(" ")} `))) return 2;
  return all.some(begin) ? 1 : 0;
}

/** What to search for: what a reader typed, in the guide's words ("sign in", never "log in"), without the small ones or a common slip. */
export function searchWords(typed: string) {
  if (typed.includes('"')) return typed;
  const signed = typed.replace(/\blog(?:ging)?[ -]?(in|out)\b/gi, "sign $1");
  // "in" alone at the end would light up half of every page.
  return withoutSmallWords(signed.replace(/\bsign in\s*$/i, "sign")).replace(/\p{L}{5,}/gu, corrected);
}
