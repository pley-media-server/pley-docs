/** A code block's text. From a terminal session, only the commands, without their prompts or what they printed. */
function codeOf(button: Element) {
  const block = button.parentElement?.querySelector("pre");
  const text = block?.textContent ?? "";
  if (!/^(console|shellsession)$/.test(block?.dataset.language ?? "")) return text;
  const commands = text.split("\n").filter((line) => /^[$#>] /.test(line));
  return commands.length > 0 ? commands.map((line) => line.slice(2)).join("\n") : text;
}

/** The address of the section the button is in. */
const linkOf = (button: Element) => new URL(`#${button.closest("section")?.querySelector("h2")?.id ?? ""}`, location.href).href;

async function pageOf(button: HTMLElement) {
  const response = await fetch(button.dataset.copy ?? "");
  if (!response.ok) throw new Error(String(response.status));
  return response.text();
}

/** The copy buttons: `data-copy="code"` on a block of code, `"link"` in a section, or the address of the page's Markdown. */
export function copyButtons() {
  document.addEventListener("click", async ({ target }) => {
    const button = (target as Element).closest<HTMLElement>("[data-copy]");
    if (!button) return;
    const label = button.querySelector("span") ?? button;
    const words = (button.dataset.words ??= label.textContent ?? "");
    try {
      if (button.dataset.copy === "link") await navigator.clipboard.writeText(linkOf(button));
      else if (button.dataset.copy === "code") await navigator.clipboard.writeText(codeOf(button));
      else {
        // Safari only copies during the press, so it's handed the page before it has arrived.
        const page = pageOf(button).then((text) => new Blob([text], { type: "text/plain" }));
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": page })]);
      }
      label.textContent = "Copied";
    } catch {
      label.textContent = "Couldn't copy";
    }
    const said = document.getElementById("ui-said");
    if (said) said.textContent = label.textContent;
    setTimeout(() => {
      label.textContent = words;
      if (said) said.textContent = "";
    }, 1800);
  });
}
