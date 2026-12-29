/** The front page's starting points. Each path is a page of the guide, checked by scripts/prepare.ts. */
export const START = [
  { path: "quick-start", title: "Set up a server", body: "Install Pley and play your first movie." },
  { path: "join-a-server", title: "Join someone's server", body: "Make your account from an invitation, and get an app." },
  { path: "moving-from-plex", title: "Move from Plex", body: "Bring your libraries, people and watch history." },
];

/** What people do next, once the server runs. Checked like START. */
export const AFTER = [
  { path: "apps", title: "Get an app" },
  { path: "libraries/naming", title: "Name your files" },
  { path: "server/people", title: "Add family and friends" },
  { path: "server/remote-access", title: "Watch away from home" },
  { path: "server/transcoding", title: "Use your graphics card" },
  { path: "troubleshooting", title: "Fix a problem" },
];

/** The install guides are the pages under this path. Those for a platform it has an icon for are shown (src/components/icons.tsx). */
export const INSTALL = "install/";
