/** The front page's starting points. Each path is a page of the guide, checked by scripts/prepare.ts. */
export const START = [
  { path: "quick-start", title: "Set up a server", body: "Install Pley on your computer or NAS, and add your media." },
  { path: "join-a-server", title: "Join someone's server", body: "Accept an invitation, get an app and sign in." },
  { path: "moving-from-plex", title: "Move from Plex", body: "Import your libraries, users and watch history." },
];

/** The install guides are the pages under this path. Those for a platform it has an icon for are shown (src/components/icons.tsx). */
export const INSTALL = "install/";
