/** A picture opens over the page at its full size. Without this script, its link opens the file. */
export function pictures() {
  document.addEventListener("click", (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>("a.picture");
    const small = link?.querySelector("img");
    if (!link || !small || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();

    const dialog = document.createElement("dialog");
    dialog.className = "viewer";
    dialog.tabIndex = -1;
    dialog.setAttribute("aria-label", "Picture");
    const width = Number(small.getAttribute("width"));
    const height = Number(small.getAttribute("height"));
    // The guide's pictures have two pixels for each of the screen's: at half their size, their words are as large as in
    // the app. A wider window shows them larger, a phone scrolls.
    // The room is the window without the padding of `.viewer img` (src/app/prose.css).
    const shown = Math.max(width / 2, Math.min(width, innerWidth - 32, ((innerHeight - 88) * width) / height));
    const picture = new Image(shown, (shown / width) * height);
    picture.src = link.href;
    picture.alt = small.alt;
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "Close";
    dialog.append(picture, close);
    dialog.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
    dialog.focus(); // for the arrow keys to scroll it: Close isn't in what scrolls
  });
}
