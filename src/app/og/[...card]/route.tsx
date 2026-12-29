/* eslint-disable @next/next/no-img-element, jsx-a11y/alt-text -- drawn into a picture, not into a page */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { guide, pageTitle } from "@/lib/guide";
import { areaTitle, reference, REFERENCE_LABEL } from "@/lib/openapi";
import { REFERENCE } from "@/lib/site";

// The picture each page shows when it's shared: its title and its group over the front page's planet, drawn when
// the site is built. /docs/og/<path>.jpg, and /docs/og/docs.jpg for the front page (cardHref in src/lib/site.ts).
export const dynamic = "force-static";
export const dynamicParams = false;

const FRONT = "docs";
const WIDTH = 1200;
const HEIGHT = 630;

/** Every page's title, and the words above it. */
function cards() {
  const api = reference();
  return new Map<string, { title: string; above?: string }>([
    [FRONT, { title: "Install, set up and use Pley" }],
    ...guide().pages.map((page) => [page.path, { title: pageTitle(page), above: page.group }] as const),
    ...(api ? [[REFERENCE, { title: REFERENCE_LABEL, above: "Reference" }] as const] : []),
    ...(api?.areas ?? []).map((area) => [area.path, { title: areaTitle(area), above: REFERENCE_LABEL }] as const),
  ]);
}

export const generateStaticParams = () => [...cards().keys()].map((path) => ({ card: `${path}.jpg`.split("/") }));

/** Geist as a TTF, which is what the drawing reads. next/font also takes its fonts from Google when the site is built. */
async function geist(weight: number) {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Geist:wght@${weight}`)).text();
  const address = /src: url\((.+?)\)/.exec(css)?.[1];
  if (!address) throw new Error("Google Fonts has no Geist");
  const data = Buffer.from(await (await fetch(address)).arrayBuffer());
  // Without its kerning, a table of the font called GPOS: it's drawn but not measured, so a long word would leave a gap.
  const kerning = data.subarray(0, 12 + 16 * data.readUInt16BE(4)).indexOf("GPOS");
  if (kerning > 0) data.write("none", kerning);
  return { name: "Geist", weight: weight as 500 | 600, style: "normal" as const, data };
}

let assets: ReturnType<typeof load> | undefined;
async function load() {
  const [medium, semibold, sky, mark] = await Promise.all([
    geist(500),
    geist(600),
    sharp(join(process.cwd(), "src/assets/planet-wide.webp")).extract({ left: 534, top: 0, width: 1706, height: 896 }).resize(WIDTH, HEIGHT).jpeg({ quality: 90 }).toBuffer(),
    readFile(join(process.cwd(), "src/app/icon.svg")),
  ]);
  return {
    fonts: [medium, semibold],
    sky: `data:image/jpeg;base64,${sky.toString("base64")}`,
    mark: `data:image/svg+xml;base64,${mark.toString("base64")}`,
  };
}

export async function GET(_: Request, { params }: RouteContext<"/og/[...card]">) {
  const path = (await params).card.join("/").replace(/\.jpg$/, "");
  const { title, above } = cards().get(path) ?? { title: "" };
  const { fonts, sky, mark } = await (assets ??= load());

  const drawn = new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", position: "relative", fontFamily: "Geist", color: "#eef1f5" }}>
        <img src={sky} width={WIDTH} height={HEIGHT} style={{ position: "absolute", inset: 0 }} />
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: "linear-gradient(to top, rgba(5,5,14,0.94) 8%, rgba(5,5,14,0.62) 42%, rgba(5,5,14,0) 78%)",
          }}
        />
        <div style={{ position: "absolute", left: 72, top: 60, display: "flex", alignItems: "center", gap: 16 }}>
          <img src={mark} width={52} height={52} />
          <span style={{ fontSize: 40, fontWeight: 600, letterSpacing: -1.4 }}>Pley</span>
          <span style={{ fontSize: 40, fontWeight: 500, letterSpacing: -1, color: "#a3abb8" }}>Docs</span>
        </div>
        <div style={{ position: "absolute", left: 72, right: 72, bottom: 64, display: "flex", flexDirection: "column" }}>
          {above ? <span style={{ fontSize: 32, fontWeight: 500, letterSpacing: -0.4, color: "#7dd3fc" }}>{above}</span> : null}
          <span
            style={{
              marginTop: 14,
              fontSize: title.length > 44 ? 66 : 84,
              fontWeight: 600,
              lineHeight: 1.06,
              letterSpacing: title.length > 44 ? -2.4 : -3.4,
              textWrap: "balance",
            }}
          >
            {title}
          </span>
        </div>
      </div>
    ),
    { width: WIDTH, height: HEIGHT, fonts },
  );
  // A JPEG stays well under the size some apps (WhatsApp, iMessage) fetch for a preview.
  const jpeg = await sharp(Buffer.from(await drawn.arrayBuffer())).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { "Content-Type": "image/jpeg" } });
}
