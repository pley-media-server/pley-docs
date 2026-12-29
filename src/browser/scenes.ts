import type { ThemeId } from "@/lib/themes";
import { findAll } from "./dom";

// The themes as small landscapes, each in its own colors: the website's (src/components/theme-scene.tsx in
// pley-website), drawn here when the picker first opens, so that no page carries them.

const STAR = "M0-16C1.6-4.6 4.6-1.6 16 0 4.6 1.6 1.6 4.6 0 16-1.6 4.6-4.6 1.6-16 0-4.6-1.6-1.6-4.6 0-16z";
const star = (at: string) => `<path transform="translate(${at})" d="${STAR}"/>`;
const circle = (x: number, y: number, r: number, more = "") => `<circle cx="${x}" cy="${y}" r="${r}" ${more}/>`;

const STARS = `<g fill="var(--color-fg)" opacity=".6">${[
  [18, 82, 0.9],
  [33, 97, 0.7],
  [47, 78, 0.8],
  [98, 80, 0.8],
  [106, 98, 0.7],
]
  .map(([x, y, r]) => circle(x, y, r))
  .join("")}</g>`;

const AURORA = ["M-10 116C22 80 40 112 58 92s34-4 74-34", "M-10 112C22 76 40 108 58 88s34-4 74-34", "M-10 110C22 74 40 106 58 86s34-4 74-34"];

/** What's in each sky, and where its light comes from. */
const SKIES: Record<ThemeId, { at: [number, number]; day?: boolean; flip?: boolean; sky: (orb: string) => string }> = {
  midnight: {
    at: [76, 94],
    sky: (orb) => `${STARS}<path transform="translate(63 80) scale(1.15)" d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z" ${orb}/>`,
  },
  midday: {
    at: [48, 92],
    day: true,
    sky: (orb) =>
      `${circle(48, 92, 12, orb)}<path d="M54 107a6 6 0 0 1 .8-11.9 9 9 0 0 1 16.9-1.6A7 7 0 0 1 84 97.6a4.8 4.8 0 0 1-.6 9.4z" fill="var(--color-surface)"/>`,
  },
  twilight: { at: [60, 112], sky: (orb) => STARS + circle(60, 112, 17, orb) },
  starlight: {
    at: [62, 94],
    day: true,
    sky: (orb) => `<g ${orb}>${star("62 95")}${star("35 86) scale(.42")}${star("88 82) scale(.3")}</g>`,
  },
  moonlight: {
    at: [48, 97],
    flip: true,
    sky: (orb) =>
      `${STARS}${circle(48, 97, 14, orb)}<g fill="var(--color-bg)" opacity=".16">${circle(43, 93, 3.2)}${circle(53, 100, 2.4)}${circle(51, 89, 1.6)}</g>`,
  },
  nightshade: {
    at: [60, 100],
    sky: () =>
      `${STARS}<g fill="none" stroke="var(--color-accent)"><path d="${AURORA[0]}" stroke-width="13" opacity=".22"/><path d="${AURORA[1]}" stroke-width="5" opacity=".5"/><path d="${AURORA[2]}" stroke-width="1.6" stroke="var(--color-brand-light)"/></g>`,
  },
  greenlight: { at: [76, 94], day: true, flip: true, sky: (orb) => circle(76, 95, 11, `${orb} opacity=".8"`) },
  sunshine: {
    at: [60, 94],
    day: true,
    sky: () =>
      `<g fill="var(--color-brand-light)" stroke="var(--color-brand-light)" stroke-width="2.6" stroke-linecap="round">${Array.from(
        { length: 12 },
        (_, i) => `<path transform="rotate(${i * 30} 60 95)" d="M60 79v-4.5"/>`,
      ).join("")}${circle(60, 95, 11, 'stroke="none"')}</g>`,
  },
  blacklight: {
    at: [60, 96],
    sky: () =>
      `${STARS}<g fill="var(--color-bg)" stroke="var(--color-fg)">${circle(60, 96, 15.5, 'stroke-width="5" opacity=".22"')}${circle(60, 96, 14, 'stroke-width="1.8"')}</g>`,
  },
};

/** Hills from the far one to the near one: at night the near one is darkest, by day the far one is palest. */
const HILLS = [
  "M0 121C16 109 33 112 50 118S86 103 120 113V150H0z",
  "M0 131C24 119 46 127 66 131S102 121 120 127V150H0z",
  "M0 141C30 132 60 139 84 141S110 136 120 138V150H0z",
];
const NIGHT = [30, 17, 7];
const DAY = [26, 48, 78];
const PINES = "M22 134l5-13 5 13zM31 135l4-10 4 10zM87 131l5.5-15 5.5 15z";

const hill = (percent: number) => `fill="color-mix(in oklab, var(--color-accent) ${percent}%, var(--color-bg))"`;
const stop = (offset: number, color: string, opacity = 1) => `<stop offset="${offset}" stop-color="var(--color-${color})" stop-opacity="${opacity}"/>`;

function scene(theme: ThemeId): string {
  const { at, day, flip, sky } = SKIES[theme];
  const id = `scene-${theme}`;
  return `<svg viewBox="0 70 120 80" preserveAspectRatio="xMidYMax slice"><defs>
<linearGradient id="${id}-sky" x2="0" y2="1">${stop(0.35, "accent", 0)}${stop(1, "accent", day ? 0.3 : 0.45)}</linearGradient>
<radialGradient id="${id}-light">${stop(0, "accent", day ? 0.38 : 0.5)}${stop(1, "accent", 0)}</radialGradient>
<linearGradient id="${id}-orb" x2="1" y2="1">${stop(0, "brand-light")}${stop(1, "accent")}</linearGradient></defs>
<rect width="120" height="150" fill="url(#${id}-sky)"/>${circle(at[0], at[1], 44, `fill="url(#${id}-light)"`)}${sky(`fill="url(#${id}-orb)"`)}
<g ${flip ? 'transform="matrix(-1 0 0 1 120 0)"' : ""}>${HILLS.map((d, i) => `<path d="${d}" ${hill((day ? DAY : NIGHT)[i])}/>`).join("")}</g>${
    theme === "greenlight" ? `<path d="${PINES}" ${hill(78)}/>` : ""
  }</svg>`;
}

/** Fills the picker's frames. */
export function drawScenes() {
  for (const frame of findAll("#ui-themes .scene")) {
    if (!frame.firstChild) frame.innerHTML = scene(frame.dataset.theme as ThemeId);
  }
}
