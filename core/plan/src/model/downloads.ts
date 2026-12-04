/**
 * Where the desktop app's installers come from and how the website links to them.
 *
 * The installers are published to the repo's GitHub Releases by `.github/workflows/desktop-release.yml`
 * under fixed file names (apps/desktop/electron-builder.yml), so GitHub's "latest" alias always
 * points at the newest release. The website never shows a GitHub URL: it links to
 * `/download/<platform>`, which redirects (see marketing/download-platform.tsx), so the printed
 * links never change if the files move.
 */

export const DESKTOP_RELEASES_REPO = 'Stockkart/inventory-platform';
export const DESKTOP_RELEASES_PAGE = `https://github.com/${DESKTOP_RELEASES_REPO}/releases`;
export const DESKTOP_LATEST_RELEASE_API = `https://api.github.com/repos/${DESKTOP_RELEASES_REPO}/releases/latest`;

export type DesktopPlatform = 'windows' | 'mac' | 'mac-intel';

export interface DesktopDownload {
  platform: DesktopPlatform;
  /** Button label: "Windows". */
  label: string;
  /** One line under the label: "Windows 10 or 11, 64-bit". */
  requirement: string;
  /** Fixed asset name in every release. */
  fileName: string;
  /** Offered on the download page (false hides the card's button and shows "Coming soon"). */
  available: boolean;
  /** Which install steps apply. */
  family: 'windows' | 'mac';
}

export const DESKTOP_DOWNLOADS: readonly DesktopDownload[] = [
  {
    platform: 'windows',
    label: 'Windows',
    requirement: 'Windows 10 or 11, 64-bit',
    fileName: 'StockKart-Setup.exe',
    available: true,
    family: 'windows',
  },
  {
    platform: 'mac',
    label: 'Mac (Apple Silicon)',
    requirement: 'macOS 12 or newer on M1, M2, M3, M4',
    fileName: 'StockKart-mac-arm64.dmg',
    available: true,
    family: 'mac',
  },
  {
    platform: 'mac-intel',
    label: 'Mac (Intel)',
    requirement: 'macOS 12 or newer on an Intel Mac',
    fileName: 'StockKart-mac-x64.dmg',
    available: true,
    family: 'mac',
  },
];

export function desktopDownload(platform: string | undefined): DesktopDownload | null {
  return DESKTOP_DOWNLOADS.find((d) => d.platform === platform) ?? null;
}

/** GitHub's permanent "newest release" URL for a fixed file name. */
export function latestDownloadUrl(download: DesktopDownload): string {
  return `${DESKTOP_RELEASES_PAGE}/latest/download/${download.fileName}`;
}

/** The path on our own site the website links to. */
export function downloadPath(platform: DesktopPlatform): string {
  return `/download/${platform}`;
}

/**
 * Best guess of the visitor's platform from the browser's user agent. Browsers do not reveal
 * whether a Mac is Apple Silicon or Intel, so a Mac gets `mac` (most Macs sold since 2020) and
 * the page offers the Intel file underneath. Phones and Linux get null: no desktop app there.
 */
export function detectDesktopPlatform(userAgent: string): DesktopPlatform | null {
  const ua = userAgent.toLowerCase();
  if (/iphone|ipad|ipod|android|mobile/.test(ua)) return null;
  if (/windows nt/.test(ua)) return 'windows';
  if (/mac os x|macintosh/.test(ua)) return 'mac';
  return null;
}

export interface LatestRelease {
  /** `0.2.0` */
  version: string;
  /** ISO date of publication. */
  publishedAt: string | null;
  /** Installer sizes in bytes by fixed file name, for the "85 MB" hint. */
  sizes: Record<string, number>;
}

/** Read what the download page needs from GitHub's "latest release" answer; null when it is not a release. */
export function parseLatestRelease(json: unknown): LatestRelease | null {
  if (!json || typeof json !== 'object') return null;
  const tag = (json as { tag_name?: unknown }).tag_name;
  if (typeof tag !== 'string') return null;
  const version = tag.replace(/^desktop\//, '').replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+/.test(version)) return null;
  const publishedAt = (json as { published_at?: unknown }).published_at;
  const assets = (json as { assets?: unknown }).assets;
  const sizes: Record<string, number> = {};
  if (Array.isArray(assets)) {
    for (const asset of assets) {
      const name = (asset as { name?: unknown }).name;
      const size = (asset as { size?: unknown }).size;
      if (typeof name === 'string' && typeof size === 'number') sizes[name] = size;
    }
  }
  return { version, publishedAt: typeof publishedAt === 'string' ? publishedAt : null, sizes };
}

/** "85 MB" from bytes; null below 1 MB (nothing worth saying). */
export function formatMegabytes(bytes: number | undefined): string | null {
  if (!bytes || bytes < 1_000_000) return null;
  return `${Math.round(bytes / 1_000_000)} MB`;
}

/**
 * Until the Mac build is signed and notarised by Apple, macOS refuses to open it ("StockKart is
 * damaged") and offers no "Open Anyway"; this one Terminal line clears the download mark.
 * Remove it from the page (and `MAC_NEEDS_TERMINAL_STEP`) once notarisation is in place.
 */
export const MAC_NEEDS_TERMINAL_STEP = true;
export const MAC_UNQUARANTINE_COMMAND =
  'xattr -dr com.apple.quarantine /Applications/StockKart.app';
