import { useEffect, useState } from 'react';
import { Link as RouterLink, useLoaderData } from 'react-router';
import { Download } from 'lucide-react';
import {
  Box,
  Button,
  Card,
  CardBody,
  Icon,
  Inline,
  Link,
  Stack,
  Text,
  surfaceChrome,
} from '@inventory-platform/ui-kit';
import {
  DESKTOP_DOWNLOADS,
  DESKTOP_LATEST_RELEASE_API,
  type DesktopDownload,
  detectDesktopPlatform,
  downloadPath,
  type LatestRelease,
  parseLatestRelease,
} from '../model/downloads';
import { Header } from '../ui/Header';
import { Footer } from '../ui/Footer';

export function meta() {
  return [
    { title: 'Download StockKart for Windows and Mac - StockKart' },
    {
      name: 'description',
      content:
        'Install StockKart on your counter PC: faster scanning, keys for every action, and automatic updates.',
    },
  ];
}

/**
 * Version shown on the page, read from GitHub on the server. Cached for five minutes at the edge
 * (Cloudflare `cf` options; ignored by the Node dev server) so a busy page never reaches GitHub's
 * unauthenticated rate limit. Any failure means "no version shown", never a broken page.
 */
export async function loader(): Promise<{ release: LatestRelease | null }> {
  try {
    const init: RequestInit & { cf?: Record<string, unknown> } = {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'stockkart-web (+https://stockkart.co.in)',
      },
      signal: AbortSignal.timeout(3000),
      cf: { cacheTtl: 300, cacheEverything: true },
    };
    const response = await fetch(DESKTOP_LATEST_RELEASE_API, init);
    if (!response.ok) return { release: null };
    return { release: parseLatestRelease(await response.json()) };
  } catch {
    return { release: null };
  }
}

function formatReleaseDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

function startDownload(download: DesktopDownload) {
  window.location.assign(downloadPath(download.platform));
}

export default function DownloadPage() {
  const { release } = useLoaderData<typeof loader>();
  // Decided after mount: the server does not know the visitor's computer.
  const [detected, setDetected] = useState<DesktopDownload | null>(null);
  useEffect(() => {
    const platform = detectDesktopPlatform(navigator.userAgent);
    setDetected(DESKTOP_DOWNLOADS.find((d) => d.platform === platform) ?? null);
  }, []);
  const others = DESKTOP_DOWNLOADS.filter((d) => d !== detected);
  const releaseDate = formatReleaseDate(release?.publishedAt ?? null);

  return (
    <Box bg="canvas" display="flex" flexDirection="column" minHeight="screen">
      <Header />
      <Box as="main" flex="1" className={surfaceChrome.planPageMain}>
        <Stack gap="lg" maxWidth="lg" mx="auto">
          <RouterLink to="/">
            <Text color="secondary">← Back to home</Text>
          </RouterLink>
          <Stack gap="xs">
            <Text variant="heading2" as="h1">
              StockKart for your counter PC
            </Text>
            <Text color="secondary">
              The same StockKart as the website, installed as an app: scans go straight into the
              bill, every action has a key, and updates install themselves.
              {release ? (
                <>
                  {' '}
                  Current version {release.version}
                  {releaseDate ? `, released ${releaseDate}` : ''}.
                </>
              ) : null}
            </Text>
          </Stack>

          <Card>
            <CardBody>
              <Stack gap="lg">
                {detected ? (
                  <Stack gap="sm">
                    <Button
                      variant="brand"
                      size="lg"
                      leftIcon={<Icon icon={Download} size="sm" />}
                      onClick={() => startDownload(detected)}
                    >
                      Download for {detected.label}
                    </Button>
                    <Text variant="caption" color="secondary">
                      {detected.requirement}
                      {release ? ` · version ${release.version}` : ''}
                    </Text>
                  </Stack>
                ) : (
                  <Text color="secondary">
                    The desktop app is for Windows and Mac computers. On a phone or tablet, use the
                    website or the StockKart Team app.
                  </Text>
                )}

                <Stack gap="sm">
                  <Text variant="label" color="secondary">
                    {detected ? 'Other computers' : 'Downloads'}
                  </Text>
                  <Stack gap="xs">
                    {others.map((download) => (
                      <Inline key={download.platform} gap="sm" align="center" justify="between">
                        <Stack gap="none">
                          <Link href={downloadPath(download.platform)}>{download.label}</Link>
                          <Text variant="caption" color="secondary">
                            {download.requirement}
                          </Text>
                        </Stack>
                      </Inline>
                    ))}
                  </Stack>
                  <Text variant="caption" color="secondary">
                    Not sure which Mac? Apple menu → About This Mac shows &quot;Chip: Apple M…&quot;
                    (Apple Silicon) or &quot;Processor: Intel&quot;.
                  </Text>
                </Stack>
              </Stack>
            </CardBody>
          </Card>

          <Card>
            <CardBody>
              <Stack gap="md">
                <Text variant="heading4" as="h2">
                  Installing
                </Text>
                <Stack gap="xs">
                  <Text>
                    <Text as="strong">Windows:</Text> open the downloaded StockKart-Setup.exe. If
                    Windows shows &quot;Windows protected your PC&quot;, click{' '}
                    <Text as="strong">More info</Text>, then <Text as="strong">Run anyway</Text>.
                    The app installs for your user only and needs no administrator password.
                  </Text>
                  <Text>
                    <Text as="strong">Mac:</Text> open the .dmg and drag StockKart to Applications.
                    The first time, right-click the app and choose <Text as="strong">Open</Text> (or
                    System Settings → Privacy &amp; Security → Open Anyway).
                  </Text>
                  <Text>
                    Sign in with your StockKart email and password. The app keeps itself up to date:
                    new versions download in the background and install when you restart it.
                  </Text>
                </Stack>
              </Stack>
            </CardBody>
          </Card>
        </Stack>
      </Box>
      <Footer />
    </Box>
  );
}
