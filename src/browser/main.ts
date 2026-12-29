// The docs' one script, bundled into public/site.js by scripts/prepare.ts. The pages are plain HTML and work without
// it: it adds search, the drawer, the pickers and the copy buttons. Keep it small.
import { copyButtons } from "./copy";
import { drawer } from "./drawer";
import { near } from "./near";
import { pictures } from "./pictures";
import { search } from "./search";
import { sidebar } from "./sidebar";
import { tables } from "./tables";
import { tabs } from "./tabs";
import { themes } from "./themes";
import { sections } from "./sections";

themes();
sidebar();
drawer();
search();
tabs();
sections();
tables();
copyButtons();
pictures();
near();
