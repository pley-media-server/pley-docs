import { find } from "./dom";

/**
 * The menu on phones and tablets: the page's own sidebar, moved into a <dialog>. The browser keeps the focus in a
 * dialog, closes it on Escape, and gives the focus back to the button after.
 */
export function drawer() {
  const dialog = find<HTMLDialogElement>("#ui-drawer");
  const button = find("[data-menu]");
  const nav = find("#ui-sidebar");
  const home = nav?.parentElement;
  const room = dialog && find("[data-room]", dialog);
  if (!dialog || !button || !nav || !home || !room) return;

  const close = () => dialog.close();
  button.addEventListener("click", (event) => {
    event.preventDefault(); // without this script it's a link to the front page's list
    room.append(nav);
    dialog.showModal();
    find("[aria-current]", nav)?.scrollIntoView({ block: "center" });
  });
  // A link that is a button answers the space bar too.
  button.addEventListener("keydown", (event) => {
    if (event.key !== " ") return;
    event.preventDefault();
    button.click();
  });
  dialog.addEventListener("close", () => home.prepend(nav));
  dialog.addEventListener("click", ({ target }) => {
    // The dialog itself is only pressed outside its panel.
    if (target === dialog || (target as Element).closest("[data-close]")) close();
  });
  // Turning a tablet can bring the sidebar back, and the browser's Back button can bring back this page.
  matchMedia("(min-width: 64rem)").addEventListener("change", close);
  addEventListener("pagehide", close);
}
