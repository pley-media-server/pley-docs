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

// Words people look for and often mistype. None is a letter away from another word of the guide.
const HARD = ["subtitles", "password", "jellyfin", "buffering", "synology", "unraid", "transcoding", "tautulli", "kometa", "crosswatch", "samsung", "chromecast", "airplay", "tailscale", "radarr", "sonarr", "troubleshooting", "audiobooks", "metadata", "invitation"];

/** Whether a word is another with one letter wrong, missing, too many, or swapped with the next. */
function slipped(typed: string, word: string) {
  let i = 0;
  while (i < typed.length && typed[i] === word[i]) i++;
  const [a, b] = [typed.slice(i), word.slice(i)];
  if (!a) return false; // the word's beginning: they're still typing it
  return a.slice(1) === b.slice(1) || a.slice(1) === b || a === b.slice(1) || (a[0] === b[1] && a[1] === b[0] && a.slice(2) === b.slice(2));
}

const corrected = (word: string) => HARD.find((hard) => slipped(word.toLowerCase(), hard)) ?? word;

/** What to search for: what a reader typed, in the guide's words ("sign in", never "log in"), without the small ones or a common slip. */
export function searchWords(typed: string) {
  if (typed.includes('"')) return typed;
  const signed = typed.replace(/\blog(?:ging)?[ -]?(in|out)\b/gi, "sign $1");
  // "in" alone at the end would light up half of every page.
  return withoutSmallWords(signed.replace(/\bsign in\s*$/i, "sign")).replace(/\p{L}{5,}/gu, corrected);
}
