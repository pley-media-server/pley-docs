/** A picture opens over the page at its full size. Without this script, its link opens the file. */
export function pictures() {
  document.addEventListener("click", (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>("a.picture");
    const small = link?.querySelector("img");
    if (!link || !small || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();

    const dialog = document.createElement("dialog");
    dialog.className = "viewer";
    dialog.setAttribute("aria-label", "Picture");
    const width = Number(small.getAttribute("width"));
    const height = Number(small.getAttribute("height"));
    // The guide's pictures have two pixels for each of the screen's: at half their size, their words are as large as in
    // the app. A wider window shows them larger, a phone scrolls.
    const shown = Math.max(width / 2, Math.min(width, innerWidth - 32));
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
  });
}
