import { ACCENTS, ACCENT_KEY, DARK, LIGHT, THEME_KEY, THEMES } from "@/lib/themes";

// Short scripts written into the page itself, so what a visitor picked before is there when the page first
// draws. Everything else waits for src/browser/main.ts.

/** What the browser remembers about the docs. */
export const GROUPS_KEY = "pley.docs.groups";
export const SIDEBAR_KEY = "pley.docs.sidebar";
export const TABS_KEY = "pley.docs.tabs";

const ids = (list: readonly { id: string }[]) => JSON.stringify(list.map(({ id }) => id));

/** In <head>: the theme and the accent. `data-js` shows the buttons that need a script. */
export const THEME_SCRIPT = `(function(){var d=document.documentElement,t,a;try{t=localStorage.getItem("${THEME_KEY}");a=localStorage.getItem("${ACCENT_KEY}")}catch(e){}if(${ids(THEMES)}.indexOf(t)<0)t=matchMedia("(prefers-color-scheme: light)").matches?"${LIGHT}":"${DARK}";d.setAttribute("data-theme",t);if(${ids(ACCENTS)}.indexOf(a)>=0)d.setAttribute("data-accent",a);d.setAttribute("data-js","")})()`;

/** After the sidebar: the groups left open, how far it was scrolled, and the current page in view. */
export const SIDEBAR_SCRIPT = `(function(){var n=document.getElementById("ui-sidebar"),b=n.parentElement,g={},y=0;try{g=JSON.parse(localStorage.getItem("${GROUPS_KEY}"))||{};y=+sessionStorage.getItem("${SIDEBAR_KEY}")||0}catch(e){}n.querySelectorAll("details").forEach(function(d){if(g[d.dataset.group])d.open=true});b.scrollTop=y;var c=n.querySelector("[aria-current]");if(c){var r=c.getBoundingClientRect(),o=b.getBoundingClientRect();if(r.top<o.top+40||r.bottom>o.bottom-40)b.scrollTop+=r.top-o.top-o.height/2}})()`;

/**
 * After an article with tabs: in each group, the tab picked last, or else the one for the reader's computer. The quick
 * start's first tab is Windows, so only a Mac and Linux need one.
 */
export const TABS_SCRIPT = `(function(){var p=[],u=navigator.userAgent;try{p=JSON.parse(localStorage.getItem("${TABS_KEY}"))||[]}catch(e){}if(/Macintosh/.test(u))p=p.concat("Mac","macOS");else if(/Linux|X11/.test(u)&&!/Android/.test(u))p=p.concat("Docker","Linux");document.querySelectorAll(".tablist").forEach(function(l){var t=[].slice.call(l.children),n=t.map(function(b){return b.textContent}),i=p.map(function(x){return n.indexOf(x)}).filter(function(x){return x>=0})[0];if(i)t.forEach(function(b,k){var s=k===i,q=document.getElementById(b.getAttribute("aria-controls"));b.setAttribute("aria-selected",s);b.tabIndex=s?0:-1;if(s)q.removeAttribute("hidden");else q.setAttribute("hidden","until-found")})})})()`;

/** After the front page's list of every page: a phone folds its groups, all but the one the address names. */
export const FOLD_SCRIPT = `(function(){var w=matchMedia("(width >= 40rem)"),f=function(){document.querySelectorAll("#ui-pages details").forEach(function(d){d.open=w.matches||"#"+d.id===location.hash;d.firstElementChild.tabIndex=w.matches?-1:0})};f();w.addEventListener("change",f);addEventListener("hashchange",f)})()`;
