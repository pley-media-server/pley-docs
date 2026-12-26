import type { Root } from "mdast";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { visit } from "unist-util-visit";

const parser = unified().use(remarkParse).use(remarkGfm);

/**
 * A page's Markdown to read away from this site ("Copy page", /docs/<path>.md): as it's written, with its links made
 * whole addresses and without the comments that mark tabs.
 */
export function exportMarkdown(markdown: string, address: (url: string, picture: boolean) => string): string {
  const edits: { start: number; end: number; text: string }[] = [];
  visit(parser.parse(markdown) as Root, (node) => {
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) return;
    const written = markdown.slice(start, end);
    if (node.type === "link" || node.type === "image" || node.type === "definition") {
      const to = address(node.url, node.type === "image");
      // The address is the last thing in a link, after its words.
      const at = written.lastIndexOf(node.url);
      if (to !== node.url && at !== -1) edits.push({ start: start + at, end: start + at + node.url.length, text: to });
    } else if (node.type === "html") {
      const text = written
        .replace(/<!--[\s\S]*?-->\n?/g, "")
        .replace(/\b(href|src)="([^"]+)"/g, (_, name: string, url: string) => `${name}="${address(url, name === "src")}"`);
      if (text !== written) edits.push({ start, end, text });
    }
  });
  let out = markdown;
  for (const edit of edits.sort((a, b) => b.start - a.start)) out = out.slice(0, edit.start) + edit.text + out.slice(edit.end);
  return `${out.replace(/\n{3,}/g, "\n\n").trim()}\n`;
}
