// Finds the docs' pages in Pagefind's index. The search (./search.ts) loads this when someone opens it.
//
// Pagefind only lists pages that have every word. Few questions are in the docs' own words, so here a page can miss
// some: each word is also asked for by itself, and a page's place comes from the words it has, and where it has them.
import { corrected, names, searchWords } from "@/lib/query";
import { BASE_PATH, REFERENCE } from "@/lib/site";
import { unpack, type Words } from "@/lib/words";

export { unpack };

type Page = {
  url: string;
  content: string;
  /** `location` counts the content's words, as a result's `words` do. */
  anchors: { element: string; id: string; text?: string; location: number }[];
  meta: { title: string; /** An API page's own title, which counts for less. */ name?: string; group?: string; keywords?: string };
};
type Result = { id: string; score: number; /** Where the page has what was asked for. */ words: number[]; data(): Promise<Page> };
type Results = { results: Result[] };
export type Engine = { search(query: string): Promise<Results> };

/** Some of a page's words. Every second piece is one that was typed. */
type Excerpt = string[];
type Listed = { title: string; url: string; excerpt: Excerpt };
export type Answer = {
  pages: (Listed & { group?: string; sections: Listed[] })[];
  total: number;
  /** What was searched for, if a word looked like a slip. */
  instead?: string;
};

const PAGES = 8;
const SECTIONS = 3;
/** How many pages are read, to find the best ones among them. */
const READ = 16;
/** How many words an excerpt has. */
const LENGTH = 18;

const lettersOf = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const sum = (numbers: number[]) => numbers.reduce((total, one) => total + one, 0);

/** Whether a word is the typed one or a form of it, such as its plural, and not just a word that begins with it. */
function isForm(word: string, typed: string) {
  let same = 0;
  while (same < typed.length && word[same] === typed[same]) same++;
  const ending = word.slice(same);
  return typed.length < 4 ? same === typed.length && /^s?$/.test(ending) : same > 2 && /^(|e?s|e|r|y|ies|ly|.?(ed|ers?|ing))$/.test(ending);
}
/** For a word it doesn't have, Pagefind looks for its first letters, down to one. That's too few. */
const isBeginning = (word: string, typed: string) => word.startsWith(typed.replace(/s$/, "").slice(0, 4));

/** The part of a text that was typed, with what is before and after it: all of "Wi-Fi", or one of a path's names. */
function cut(text: string, typed: string, matches: typeof isForm): Excerpt | undefined {
  if (matches(lettersOf(text), typed)) return /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u.exec(text)?.slice(1);
  for (const { 0: part, index } of text.matchAll(/[\p{L}\p{N}]+/gu)) {
    if (matches(part.toLowerCase(), typed)) return [text.slice(0, index), part, text.slice(index + part.length)];
  }
}

/** Where a page has which of the typed words, by its place in the text. */
type Hits = Map<number, { word: number; pieces: Excerpt }>;

function hitsOf(texts: string[], words: string[], places: number[][]) {
  const hits: Hits = new Map();
  words.forEach((typed, word) => {
    const mark = (matches: typeof isForm) => {
      let any = false;
      for (const place of places[word]) {
        const pieces = cut(texts[place] ?? "", typed, matches);
        if (pieces) hits.set(place, { word, pieces });
        any ||= pieces !== undefined;
      }
      return any;
    };
    // The last word may be half typed. Another short one, such as "no", isn't the beginning of anything.
    if (!mark(isForm) && (typed.length > 3 || word === words.length - 1)) mark(isBeginning);
  });
  return hits;
}

/** The words from one place to another that have the most of what was typed, from a sentence's beginning if they can. */
function excerptOf(texts: string[], from: number, to: number, hits: Hits, weights: number[]): Excerpt {
  const begins = (at: number) => at === from || /[.!?:]$/.test(texts[at - 1]);
  let start = from;
  let most = -1;
  for (let at = from; at === from || at + LENGTH <= to; at++) {
    const inside = [...hits].filter(([place]) => place >= at && place < Math.min(at + LENGTH, to)).map(([, { word }]) => word);
    const worth = sum([...new Set(inside)].map((word) => weights[word])) + inside.length / 100 + (begins(at) ? 0.5 : 0);
    if (worth > most) [start, most] = [at, worth];
  }
  const end = Math.min(start + LENGTH, to);
  const excerpt = [begins(start) ? "" : "… "];
  for (let at = start; at < end; at++) {
    const [before, typed, after] = hits.get(at)?.pieces ?? [texts[at]];
    excerpt[excerpt.length - 1] += before;
    if (typed) excerpt.push(typed, after);
    excerpt[excerpt.length - 1] += " ";
  }
  // After a space that keeps it on the last word's line.
  if (end > start && !/[.!?:]$/.test(texts[end - 1])) excerpt[excerpt.length - 1] = `${excerpt[excerpt.length - 1].slice(0, -1)}\u00a0…`;
  return excerpt;
}

/** A section: its first word, the first one after its heading, and where the next section starts. */
type Section = { title: string; url: string; start: number; from: number; to: number };

function sectionsOf({ url, anchors }: Page, texts: string[]): Section[] {
  const headings = anchors.filter(({ element, text }) => /^h\d$/.test(element) && text).sort((a, b) => a.location - b.location);
  return headings.map(({ id, text = "", location: start }, index) => {
    const to = headings[index + 1]?.location ?? texts.length;
    // An operation of the API has its name before its heading.
    const words = texts.slice(start, to).join(" ");
    const from = start + words.slice(0, words.indexOf(text) + text.length).split(" ").length;
    return { title: text, url: `${url}#${id}`, start, from, to };
  });
}

type Question = { typed: string; /** Without slips. */ text: string; /** Without small words too. */ searched: string; words: string[]; /** How much each word says. */ weights: number[] };

/** A page that may be one to list. `all` and `shares` compare it with the best page for the words together, and for each. */
type Candidate = { result: Result; all: number; shares: number[]; places: number[][]; /** Where it has the text word for word, and what that is worth. */ phrase: number[]; said: number };

async function read({ result, all, shares, places, phrase, said }: Candidate, { typed, text, searched, words, weights }: Question) {
  const page = await result.data();
  const texts = page.content.split(/\s+/);
  const sections = sectionsOf(page, texts);
  const hits = hitsOf(texts, words, places);
  const title = page.meta.name ?? page.meta.title;
  const keywords = page.meta.keywords?.split(", ") ?? [];

  // Few readers look for the API's pages, but one who types an address of it, or "API", does.
  const address = /\/api\b/.test(text);
  const reference = page.url.startsWith(`${BASE_PATH}/${REFERENCE}/`);
  const reader = !reference ? 0 : address ? 2 : /\bapi\b/i.test(text) ? 1 : -3;
  const name = address || reader < 0 ? 0 : Math.max(names(typed, title, keywords), names(searched, title, keywords));

  // The best place the page has each word in. An operation's address is as good as its heading.
  const own = [title, ...keywords].join(" ").split(/[\s/-]+/).map(lettersOf);
  const inHeading = (place: number) => sections.some(({ start, from }) => place >= start && place < from + (reference ? 2 : 0));
  const worth = words.map((typed, word) => {
    // The last word may be half typed.
    if (own.some((one) => isForm(one, typed) || (word === words.length - 1 && one.startsWith(typed)))) return 2;
    const at = [...hits].filter(([, hit]) => hit.word === word);
    return at.some(([place]) => inHeading(place)) ? 1.2 : at.length > 0 ? 0 : undefined;
  });
  const has = worth.map((place, word) => (place === undefined ? 0 : weights[word] / sum(weights)));
  const score = 1.5 * name + said + reader + all * sum(has) + sum(has.map((weight, word) => weight * (shares[word] + (worth[word] ?? 0))));
  return { page, title, texts, sections, hits, phrase, found: name > 0 || sum(has) > 0, score };
}

/** A page as the search lists it, with its best sections. */
function listed({ page, title, texts, sections, hits, phrase }: Awaited<ReturnType<typeof read>>, weights: number[]) {
  const worth = ({ start, from, to }: Section) => {
    const inside = [...hits].filter(([place]) => place >= start && place < to);
    if (inside.length === 0) return 0;
    const inText = new Set(inside.map(([, { word }]) => word));
    const inHeading = new Set(inside.filter(([place]) => place < from).map(([, { word }]) => word));
    const said = phrase.some((place) => place >= start && place < to) ? sum(weights) : 0;
    // Of two sections with the same words, the one that has them sooner.
    const soon = 1 / (1 + Math.min(...inside.map(([place]) => place)) - start);
    return sum([...inText, ...inHeading].map((word) => weights[word])) + said + soon;
  };
  const best = sections
    .map((section) => ({ ...section, worth: worth(section) }))
    .filter(({ worth }) => worth > 0)
    .sort((a, b) => b.worth - a.worth)
    .slice(0, SECTIONS);
  return {
    title,
    url: page.url,
    group: page.meta.group,
    excerpt: best.length > 0 ? [] : excerptOf(texts, title.split(" ").length, sections[0]?.start ?? texts.length, hits, weights),
    sections: best.map(({ title, url, from, to }) => ({ title, url, excerpt: excerptOf(texts, from, to, hits, weights) })),
  };
}

export async function find(engine: Engine, known: Words, query: string): Promise<Answer> {
  const parts = query.replace(/["“”]/g, " ").trim().split(/\s+/);
  const typed = parts.join(" ");
  const text = parts.map((word, index) => corrected(word, known, index === parts.length - 1)).join(" ");
  const searched = searchWords(text);
  const asked = [...new Set(searched.split(" "))].filter(lettersOf);
  if (asked.length === 0) return { pages: [], total: 0 };

  const [all, phrase, ...each] = await Promise.all([
    engine.search(searched),
    parts.length > 1 ? engine.search(`"${text}"`) : ({ results: [] } as Results),
    ...(asked.length > 1 ? asked.map((word) => engine.search(word)) : []),
  ]);
  const every = asked.length > 1 ? each : [all];
  // What few pages have says more than what most have.
  const rare = ({ results }: Results) => 7 - Math.log(results.length + 1);
  // Two words are often side by side by chance. More of them are a heading, a setting's name or a message.
  const said = ((parts.length > 2 ? 5 : 2) * rare(phrase)) / 7;

  const candidates = new Map<string, Candidate>();
  const candidate = (result: Result) => {
    const one = candidates.get(result.id) ?? { result, all: 0, shares: asked.map(() => 0), places: asked.map(() => []), phrase: [], said: 0 };
    candidates.set(result.id, one);
    return one;
  };
  for (const result of all.results) candidate(result).all = result.score / all.results[0].score;
  for (const result of phrase.results) Object.assign(candidate(result), { phrase: result.words, said });
  every.forEach(({ results }, word) => {
    for (const result of results) {
      const { shares, places } = candidate(result);
      shares[word] = result.score / results[0].score;
      places[word] = result.words;
    }
  });

  const question = { typed, text, searched, words: asked.map(lettersOf), weights: every.map(rare) };
  const likely = ({ all, shares, said }: Candidate) => all + said + sum(shares.map((share, word) => share * question.weights[word])) / sum(question.weights);
  // Words in quotes are wanted side by side, if any page has them so.
  const quoted = /^\s*["“].*["”]\s*$/.test(query) && phrase.results.length > 0;
  const wanted = [...candidates.values()].filter(({ said }) => !quoted || said > 0).sort((a, b) => likely(b) - likely(a));
  const pages = (await Promise.all(wanted.slice(0, READ).map((one) => read(one, question))))
    .filter(({ found }) => found)
    .sort((a, b) => b.score - a.score)
    .slice(0, PAGES)
    .map((page) => listed(page, question.weights));
  return {
    pages,
    total: pages.length < PAGES ? pages.length : Math.max(PAGES, (quoted ? phrase : all).results.length),
    ...(text !== typed && { instead: text }),
  };
}
