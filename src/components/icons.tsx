import type { ReactNode } from "react";
import {
  siAndroid,
  siApple,
  siDiscord,
  siDocker,
  siGithub,
  siGoogletv,
  siHomeassistant,
  siKodi,
  siKubernetes,
  siLg,
  siLinux,
  siProxmox,
  siQnap,
  siRaspberrypi,
  siRoku,
  siSamsung,
  siTruenas,
  siUnraid,
} from "simple-icons";

type Props = { className?: string };

const brand = (path: string) =>
  function Brand({ className = "size-5" }: Props) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
        <path d={path} />
      </svg>
    );
  };

const line = (children: ReactNode, strokeWidth = 1.75) =>
  function Line({ className = "size-5" }: Props) {
    return (
      <svg
        viewBox="0 0 24 24"
        className={className}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        {children}
      </svg>
    );
  };

export const GithubIcon = brand(siGithub.path);
export const DiscordIcon = brand(siDiscord.path);

export const SearchIcon = line(
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </>,
  2,
);
export const MenuIcon = line(<path d="M4 7h16M4 12h16M4 17h16" />);
export const CloseIcon = line(<path d="M6 6l12 12M18 6 6 18" />);
export const ChevronIcon = line(<path d="m9 6 6 6-6 6" />, 2);
export const ArrowIcon = line(<path d="M5 12h14M13 6l6 6-6 6" />);
export const CopyIcon = line(
  <>
    <rect x="9" y="9" width="11" height="11" rx="2.5" />
    <path d="M15 5.5A2.5 2.5 0 0 0 12.5 3h-7A2.5 2.5 0 0 0 3 5.5v7A2.5 2.5 0 0 0 5.5 15" />
  </>,
);
export const CheckIcon = line(<path d="m5 12.5 4.5 4.5L19 7.5" />, 3);

/**
 * Simple Icons has no Windows mark, its Synology is a word too small to read here, and its Unraid is too thin: the first
 * two are drawn, the last is thickened.
 */
const PLATFORMS: Record<string, (props: Props) => ReactNode> = {
  docker: brand(siDocker.path),
  unraid: function Unraid({ className = "size-5" }) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" stroke="currentColor" strokeWidth={1} aria-hidden>
        <path d={siUnraid.path} />
      </svg>
    );
  },
  synology: line(
    <>
      <rect x="4" y="2.5" width="16" height="19" rx="2.5" />
      <path d="M8 7v7M12 7v7M16 7v7M8 18h.01M12 18h4" />
    </>,
  ),
  qnap: brand(siQnap.path),
  truenas: brand(siTruenas.path),
  proxmox: brand(siProxmox.path),
  kubernetes: brand(siKubernetes.path),
  windows: brand("M3 3h8.5v8.5H3zM12.5 3H21v8.5h-8.5zM3 12.5h8.5V21H3zM12.5 12.5H21V21h-8.5z"),
  macos: brand(siApple.path),
  linux: brand(siLinux.path),
  "raspberry-pi": brand(siRaspberrypi.path),
  "home-assistant": brand(siHomeassistant.path),
};

/** An install page's mark, by the last part of its path. Undefined for pages that aren't a platform's. */
export const platformIcon = (path: string) => PLATFORMS[path.split("/").at(-1) ?? ""];

/** The platforms with an app, for the front page's row of logos. A wide mark is drawn larger, to look as big as the others. */
export const APPS: { path: string; name: string; size: string; Icon: (props: Props) => ReactNode }[] = [
  { path: "apps/android-tv", name: "Android TV", size: "size-6 sm:size-7", Icon: brand(siGoogletv.path) },
  { path: "apps/samsung", name: "Samsung TV", size: "size-[3.75rem] sm:size-20", Icon: brand(siSamsung.path) },
  { path: "apps/lg", name: "LG TV", size: "size-10 sm:size-12", Icon: brand(siLg.path) },
  { path: "apps/roku", name: "Roku", size: "size-[3.25rem] sm:size-16", Icon: brand(siRoku.path) },
  { path: "apps/kodi", name: "Kodi", size: "size-6 sm:size-7", Icon: brand(siKodi.path) },
  { path: "apps/android", name: "Android", size: "size-7 sm:size-8", Icon: brand(siAndroid.path) },
  { path: "apps/desktop", name: "Windows", size: "size-6 sm:size-7", Icon: PLATFORMS.windows },
  { path: "apps/desktop", name: "macOS", size: "size-6 sm:size-7", Icon: PLATFORMS.macos },
  { path: "apps/desktop", name: "Linux", size: "size-6 sm:size-7", Icon: PLATFORMS.linux },
];
