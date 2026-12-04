import { describe, expect, it } from 'vitest';
import {
  DESKTOP_DOWNLOADS,
  desktopDownload,
  detectDesktopPlatform,
  downloadPath,
  formatMegabytes,
  latestDownloadUrl,
  parseLatestRelease,
} from './downloads';

describe('desktop downloads', () => {
  it('builds the permanent GitHub URL from the fixed file name', () => {
    expect(latestDownloadUrl(desktopDownload('windows')!)).toBe(
      'https://github.com/Stockkart/inventory-platform/releases/latest/download/StockKart-Setup.exe',
    );
    expect(downloadPath('mac-intel')).toBe('/download/mac-intel');
    expect(desktopDownload('linux')).toBeNull();
    expect(desktopDownload(undefined)).toBeNull();
    expect(DESKTOP_DOWNLOADS.map((d) => d.platform)).toEqual(['windows', 'mac', 'mac-intel']);
  });

  it('guesses the platform from the user agent', () => {
    expect(detectDesktopPlatform('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120')).toBe(
      'windows',
    );
    expect(
      detectDesktopPlatform('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605'),
    ).toBe('mac');
    expect(
      detectDesktopPlatform('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'),
    ).toBeNull();
    expect(detectDesktopPlatform('Mozilla/5.0 (Linux; Android 14) Mobile Chrome/120')).toBeNull();
    expect(detectDesktopPlatform('Mozilla/5.0 (X11; Linux x86_64) Firefox/120')).toBeNull();
  });

  it('reads the version, date and installer sizes out of a release', () => {
    expect(
      parseLatestRelease({
        tag_name: 'v0.2.0',
        published_at: '2026-12-04T10:00:00Z',
        assets: [
          { name: 'StockKart-Setup.exe', size: 85_000_000 },
          { name: 'latest.yml', size: 400 },
        ],
      }),
    ).toEqual({
      version: '0.2.0',
      publishedAt: '2026-12-04T10:00:00Z',
      sizes: { 'StockKart-Setup.exe': 85_000_000, 'latest.yml': 400 },
    });
    expect(parseLatestRelease({ tag_name: 'desktop/v1.4.0' })).toEqual({
      version: '1.4.0',
      publishedAt: null,
      sizes: {},
    });
    expect(parseLatestRelease({ tag_name: 'nightly' })).toBeNull();
    expect(parseLatestRelease({ message: 'Not Found' })).toBeNull();
    expect(parseLatestRelease(null)).toBeNull();
  });

  it('formats installer sizes', () => {
    expect(formatMegabytes(85_400_000)).toBe('85 MB');
    expect(formatMegabytes(400)).toBeNull();
    expect(formatMegabytes(undefined)).toBeNull();
  });
});
