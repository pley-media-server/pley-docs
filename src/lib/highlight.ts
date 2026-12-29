import type { ElementContent } from "hast";
import { unified } from "unified";
import rehypeStringify from "rehype-stringify";
import { type BundledLanguage, bundledLanguages, createCssVariablesTheme, createHighlighter } from "shiki";

/** Shiki's theme whose colors are CSS variables. Each becomes a class of one letter, colored in src/app/code.css. */
const theme = createCssVariablesTheme({ name: "pley", variablePrefix: "--" });
const CLASSES: Record<string, string> = {
  "var(--token-keyword)": "k",
  "var(--token-string)": "s",
  "var(--token-string-expression)": "s",
  "var(--token-comment)": "c",
  "var(--token-constant)": "n",
  "var(--token-function)": "f",
  "var(--token-parameter)": "p",
  "var(--token-punctuation)": "u",
  "var(--token-link)": "s",
};

const highlighter = createHighlighter({ themes: [theme], langs: [] });

/** Code as text and colored spans. A language Shiki doesn't know, or none, stays plain. */
export async function highlight(code: string, language = "text"): Promise<ElementContent[]> {
  const plain: ElementContent[] = [{ type: "text", value: code }];
  if (!(language in bundledLanguages)) return plain;
  const shiki = await highlighter;
  await shiki.loadLanguage(language as BundledLanguage);
  const { tokens } = shiki.codeToTokens(code, { lang: language as BundledLanguage, theme: "pley" });

  const nodes: ElementContent[] = [];
  let last: string | undefined;
  const add = (value: string, name: string | undefined) => {
    const previous = nodes.at(-1);
    // Spaces take any color, and neighbors of one color share a span: less HTML.
    if (previous && (last === name || !value.trim())) {
      const text = previous.type === "element" ? previous.children[0] : previous;
      if (text.type === "text") text.value += value;
      return;
    }
    nodes.push(
      name
        ? { type: "element", tagName: "span", properties: { className: [name] }, children: [{ type: "text", value }] }
        : { type: "text", value },
    );
    last = name;
  };
  tokens.forEach((line, index) => {
    if (index > 0) add("\n", undefined);
    for (const token of line) add(token.content, CLASSES[token.color ?? ""]);
  });
  return nodes.length > 0 ? nodes : plain;
}

const stringifier = unified().use(rehypeStringify);

/** The same, as HTML. */
export const highlightHtml = async (code: string, language?: string) => stringifier.stringify({ type: "root", children: await highlight(code, language) });
