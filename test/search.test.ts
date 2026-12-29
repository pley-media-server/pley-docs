import { describe, expect, test } from "bun:test";
import { type Engine, find } from "@/browser/find";
import { corrected, names, searchWords, withoutSmallWords } from "@/lib/query";
import { pack, unpack, type Words, wordsIn } from "@/lib/words";

test("search leaves out small words, which few pages have together", () => {
  expect(withoutSmallWords("how do i reset my password")).toBe("reset password");
  expect(withoutSmallWords("move from plex to")).toBe("move plex to");
  expect(withoutSmallWords("the")).toBe("the");
});

test("search looks for the guide's words", () => {
  expect(searchWords("how do I log in on my tv")).toBe("sign tv");
  // Without "in", which would light up in half of every page.
  expect(searchWords("login")).toBe("sign");
  expect(searchWords("Logout")).toBe("sign out");
  expect(searchWords("a log file")).toBe("log file");
  expect(searchWords("two films as one")).toBe("two movies one");
  expect(searchWords("POST /api/auth/login")).toBe("POST /api/auth/login");
});

test("a page that is named what was typed comes before one that only says it", () => {
  const apps = names("jellyfin", "Use Jellyfin apps with Pley", ["Infuse", "Jellyfin"]);
  const api = names("jellyfin", "Plex and Jellyfin APIs", ["endpoints"]);
  expect(apps).toBeGreaterThan(api);
  expect(api).toBeGreaterThan(names("jellyfin", "Connect other tools to Pley", ["Jellyfin API"]));
  expect(names("jellyfin", "Quick start", ["install"])).toBe(0);
  // Plurals, apostrophes and small words don't matter, nor what else is in the question.
  expect(names("How do I install Pley?", "Quick start", ["install"])).toBe(3);
  expect(names("cant log in", "Can't connect or sign in to Pley", ["can't log in"])).toBe(3);
  expect(names("my movie not showing up", "Missing or wrong titles", ["movie not showing"])).toBe(2);
  expect(names("free tv channels", "Live TV", ["free channels"])).toBe(2);
});

test("the list of words comes back from its text as it was", () => {
  const counts: Words = new Map([["subtitles", 40], ["subtitle", 9], ["sub", 1], ["müller", 2], ["getserver", 0]]);
  expect([...unpack(pack(counts))]).toEqual([["getserver", 0], ["müller", 1], ["sub", 1], ["subtitle", 2], ["subtitles", 3]]);
  expect(unpack("").size).toBe(0);
  expect(wordsIn("Wi-Fi isn't on: open Settings → Network")).toEqual(["wifi", "isnt", "open", "settings", "network"]);
});

describe("a slip in a word", () => {
  const known: Words = new Map([["docker", 4], ["library", 5], ["color", 1], ["colors", 2], ["kodi", 3], ["skip", 3], ["acceleration", 2], ["change", 5], ["channel", 4], ["license", 1], ["update", 4], ["listeners", 0]]);
  const read = (word: string, typing = false) => corrected(word, known, typing);

  test("is read as the docs' word: a letter wrong, missing, too many or swapped", () => {
    expect(["dokcer", "libary", "libraray", "updste", "kdoi"].map((word) => read(word))).toEqual(["docker", "library", "library", "update", "kodi"]);
    // Two of them, in a long word.
    expect(read("acelleration")).toBe("acceleration");
    // The commonest word of those as near.
    expect(read("chanel")).toBe("channel");
    expect(["colour", "Licence"].map((word) => read(word))).toEqual(["colors", "license"]);
  });

  test("isn't seen in the docs' own words, short ones, or a word's beginning", () => {
    for (const word of ["Docker", "libraries2", "chan", "ship", "tv", "/api/items", "listeners", "podcast"]) expect(read(word)).toBe(word);
    expect(read("librar", true)).toBe("librar");
    expect(read("licens", true)).toBe("licens");
    expect(read("librari", true)).toBe("library");
  });
});

/** Pagefind, as far as the search needs it: it finds the pages with every word, or, in quotes, with the words in a row. */
function engineOf(pages: { url: string; title: string; keywords?: string; sections: [string, string][] }[]): Engine {
  const bare = (word: string) => word.toLowerCase().replace(/[^a-z0-9]|s\W*$/g, "");
  const built = pages.map(({ url, title, keywords, sections }) => {
    const words = `${title}.`.split(" ");
    const anchors = sections.map(([heading, text], index) => {
      const location = words.length;
      words.push(...`${heading}. ${text}`.split(" "));
      return { element: "h2", id: `s${index + 1}`, text: heading, location };
    });
    return { url, content: words.join(" "), anchors, meta: { title, keywords } };
  });
  return {
    search: async (query) => {
      const asked = query.replace(/"/g, "").split(" ").map(bare);
      const results = built.flatMap((page) => {
        const words = page.content.split(" ").map(bare);
        const at = query.startsWith('"')
          ? words.flatMap((_, from) => (asked.every((word, index) => words[from + index] === word) ? asked.map((_, index) => from + index) : []))
          : words.flatMap((word, place) => (asked.some((one) => word.startsWith(one)) ? [place] : []));
        const all = asked.every((one) => at.some((place) => words[place].startsWith(one)) || bare(page.meta.keywords ?? "").includes(one));
        return all ? [{ id: page.url, score: 1 + at.length, words: at, data: async () => page }] : [];
      });
      return { results: results.sort((a, b) => b.score - a.score) };
    },
  };
}

describe("search", () => {
  const engine = engineOf([
    {
      url: "/docs/troubleshooting/",
      title: "Playback problems",
      sections: [
        ["Transcoding is slow", "The server converts the video. The server needs a graphics card for that. Look at the server again."],
        ["A video doesn't start", "The server is already running its maximum of 4 transcodes. Wait for someone to finish."],
        ["No sound", "Choose another audio track. Nothing else is normal, and sound comes back."],
      ],
    },
    { url: "/docs/subtitles/", title: "Subtitles and audio", keywords: "captions, subs", sections: [["Change how subtitles look", "Choose a size. Subtitles can have a background."]] },
    { url: "/docs/api/reference/items/", title: "Items API", sections: [["Add subtitles", "POST /api/items/{id}/subtitles Adds subtitles to a movie. Subtitles are files."]] },
  ]);
  const known: Words = new Map([["subtitles", 3], ["sound", 2]]);
  const ask = (query: string) => find(engine, known, query);
  const places = async (query: string) => (await ask(query)).pages.map(({ url, sections }) => [url, ...sections.map((section) => section.url.split("#")[1])].join(" "));

  test("finds nothing for a word that isn't there", async () => {
    expect(await ask("podcast")).toEqual({ pages: [], total: 0 });
    expect(await ask("?")).toEqual({ pages: [], total: 0 });
  });

  test("lists a page that misses one of the words", async () => {
    expect((await places("burned in subtitles"))[0]).toStartWith("/docs/subtitles/");
  });

  test("says what it looked for instead of a slip", async () => {
    const { pages, instead } = await ask("subtitels");
    expect(instead).toBe("subtitles");
    expect(pages[0].url).toBe("/docs/subtitles/");
    expect((await ask("subtitles")).instead).toBeUndefined();
  });

  test("puts the API's pages first only for someone who asks for them", async () => {
    expect((await places("subtitles"))[0]).toBe("/docs/subtitles/ s1");
    expect((await places("/api/items/{id}/subtitles"))[0]).toBe("/docs/api/reference/items/ s1");
  });

  test("finds a page by a half-typed word of its name", async () => {
    for (const typed of ["subt", "capt", "play"]) expect((await places(typed))[0]).toStartWith(typed === "play" ? "/docs/troubleshooting/" : "/docs/subtitles/");
  });

  test("puts the section that has a message, or its heading, before the others", async () => {
    expect((await places("The server is already running its maximum of 4 transcodes"))[0]).toStartWith("/docs/troubleshooting/ s2");
    expect((await places("no sound"))[0]).toStartWith("/docs/troubleshooting/ s3");
  });

  test("shows a section's words without its heading, and marks only what was typed", async () => {
    const [{ sections }] = (await ask("no sound")).pages;
    expect(sections[0]).toEqual({
      title: "No sound",
      url: "/docs/troubleshooting/#s3",
      excerpt: ["Choose another audio track. Nothing else is normal, and ", "sound", " comes back. "],
    });
  });

  test("finds words in quotes only side by side", async () => {
    expect(await places('"graphics card"')).toEqual(["/docs/troubleshooting/ s1"]);
  });
});
