import { useEffect, useState } from 'react';
import { useLoaderData, useNavigate } from 'react-router';
import { Download, Keyboard, RefreshCw, ScanBarcode } from 'lucide-react';
import {
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  FeatureCard,
  FeatureGrid,
  Icon,
  Inline,
  Link,
  MarketingCtaBand,
  MarketingHero,
  MarketingSection,
  SectionHeading,
  Stack,
  Text,
} from '@inventory-platform/ui-kit';
import {
  DESKTOP_DOWNLOADS,
  DESKTOP_LATEST_RELEASE_API,
  type DesktopDownload,
  detectDesktopPlatform,
  downloadPath,
  formatMegabytes,
  type LatestRelease,
  parseLatestRelease,
} from '../model/downloads';
import { Header } from '../ui/Header';
import { Footer } from '../ui/Footer';

export function meta() {
  return [
    { title: 'Download StockKart for Windows - StockKart' },
    {
      name: 'description',
      content:
        'Install StockKart on your counter PC: scans go straight into the bill, every action has a key, and updates install themselves.',
    },
  ];
}

/**
 * Version and installer sizes, read from GitHub on the server. Cached for five minutes at the
 * edge (Cloudflare `cf` options; ignored by the Node dev server) so a busy page never reaches
 * GitHub's unauthenticated rate limit. Any failure means "no version shown", never a broken page.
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

/** Scan & Sell in the desktop app on a demo shop: three scanned lines and the key strip, per theme. */
const screenshot = {
  light: '/assets/home/desktop-scan-sell-light.webp',
  dark: '/assets/home/desktop-scan-sell-dark.webp',
  alt: 'StockKart desktop app on Scan and Sell: three scanned products in the bill and the key strip at the bottom',
  width: 2600,
  height: 1640,
};

const WHAT_IT_ADDS = [
  {
    icon: ScanBarcode,
    title: 'Scan, and it is in the bill',
    description:
      'A barcode scan adds the product at once; the cursor stays in the scan box for the next one. No clicks between items.',
  },
  {
    icon: Keyboard,
    title: 'A key for every action',
    description:
      'F2 new bill, F4 customer, F7 quantity, F8 payment, F9 clear. Shown at the bottom of the screen, so nothing has to be remembered.',
  },
  {
    icon: RefreshCw,
    title: 'Updates itself',
    description:
      'New versions download in the background and install when the app restarts. Nothing to download again, ever.',
  },
] as const;

function formatReleaseDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
}

function startDownload(download: DesktopDownload) {
  window.location.assign(downloadPath(download.platform));
}

/** The one line under the button: version, date and size, whatever is known. */
function releaseLine(download: DesktopDownload, release: LatestRelease | null): string {
  const parts = [download.requirement];
  if (release) {
    parts.push(`Version ${release.version}`);
    const date = formatReleaseDate(release.publishedAt);
    if (date) parts.push(date);
    const size = formatMegabytes(release.sizes[download.fileName]);
    if (size) parts.push(size);
  }
  return parts.join(' · ');
}

export default function DownloadPage() {
  const { release } = useLoaderData<typeof loader>();
  const navigate = useNavigate();
  const available = DESKTOP_DOWNLOADS.filter((d) => d.available);
  const primaryDefault = available[0] ?? null;
  // Decided after mount: the server does not know the visitor's computer. A visitor on a platform
  // without a download (Mac for now, phones) still gets the Windows button: that is the file they
  // will send to the counter PC.
  const [primary, setPrimary] = useState<DesktopDownload | null>(primaryDefault);
  const [visitorPlatform, setVisitorPlatform] = useState<string | null>(null);
  const [detected, setDetected] = useState(false);
  useEffect(() => {
    const platform = detectDesktopPlatform(navigator.userAgent);
    setVisitorPlatform(platform);
    setDetected(true);
    const match = DESKTOP_DOWNLOADS.find((d) => d.platform === platform && d.available);
    if (match) setPrimary(match);
  }, []);

  return (
    <Box bg="canvas" display="flex" flexDirection="column" minHeight="screen">
      <Header />
      <Box as="main" flex="1">
        <MarketingHero
          screenshot={screenshot}
          headline="StockKart for your counter PC"
          support="The same StockKart as the website, installed as an app. Scans go straight into the bill, every action has a key, and it keeps itself up to date."
          actions={
            primary ? (
              <Stack gap="xs">
                <Button
                  variant="promo"
                  size="lg"
                  leftIcon={<Icon icon={Download} size="sm" />}
                  onClick={() => startDownload(primary)}
                >
                  Download for {primary.label}
                </Button>
                <Text variant="caption" color="secondary">
                  {releaseLine(primary, release)}
                </Text>
                {visitorPlatform === 'mac' ? (
                  <Text variant="caption" color="secondary">
                    You are on a Mac: the Mac version is coming soon. The Windows installer is for
                    the shop&apos;s Windows PC.
                  </Text>
                ) : null}
                {detected && visitorPlatform === null ? (
                  <Text variant="caption" color="secondary">
                    On a phone? Open <Text as="strong">stockkart.co.in/download</Text> on the
                    shop&apos;s Windows PC to install.
                  </Text>
                ) : null}
              </Stack>
            ) : (
              <Text color="secondary">The desktop app is being prepared. Check back soon.</Text>
            )
          }
        />

        <MarketingSection id="platforms" tone="canvas" density="snug">
          <SectionHeading
            title="Pick your computer"
            lead="Windows today. Mac follows once Apple has verified the app."
          />
          <FeatureGrid>
            {DESKTOP_DOWNLOADS.map((download) => (
              <Card key={download.platform}>
                <CardBody>
                  <Stack gap="md">
                    <Stack gap="xs" align="start">
                      <Text variant="heading4" as="h3">
                        {download.label}
                      </Text>
                      {download.available ? null : <Badge variant="info">Coming soon</Badge>}
                    </Stack>
                    <Text variant="caption" color="secondary">
                      {download.requirement}
                      {download.available && release
                        ? ` · ${[
                            `Version ${release.version}`,
                            formatMegabytes(release.sizes[download.fileName]),
                          ]
                            .filter(Boolean)
                            .join(' · ')}`
                        : ''}
                    </Text>
                    {download.available ? (
                      <Button
                        variant="brand"
                        size="md"
                        leftIcon={<Icon icon={Download} size="sm" />}
                        onClick={() => startDownload(download)}
                      >
                        Download
                      </Button>
                    ) : (
                      <Text variant="caption" color="secondary">
                        Until then, StockKart works in your browser at stockkart.co.in.
                      </Text>
                    )}
                  </Stack>
                </CardBody>
              </Card>
            ))}
          </FeatureGrid>
        </MarketingSection>

        <MarketingSection id="what-it-adds" tone="canvas" density="snug">
          <SectionHeading
            title="What the app adds"
            lead="Everything from the website, plus what a counter needs."
          />
          <FeatureGrid>
            {WHAT_IT_ADDS.map((item) => (
              <FeatureCard
                key={item.title}
                icon={item.icon}
                title={item.title}
                description={item.description}
              />
            ))}
          </FeatureGrid>
        </MarketingSection>

        <MarketingSection id="install" tone="canvas" density="snug">
          <SectionHeading title="Installing on Windows" lead="Three steps, about a minute." />
          <Box maxWidth="lg" mx="auto" width="full">
            <Card>
              <CardBody>
                <Stack as="ol" gap="md" pl="none" margin="none">
                  <Step n={1} title="Open the downloaded file">
                    Double-click <Text as="strong">StockKart-Setup.exe</Text> in your Downloads
                    folder.
                  </Step>
                  <Step n={2} title="Allow it once">
                    Windows may show &quot;Windows protected your PC&quot;. Click{' '}
                    <Text as="strong">More info</Text>, then <Text as="strong">Run anyway</Text>.
                    This appears only the first time; the app installs for your user and needs no
                    administrator password.
                  </Step>
                  <Step n={3} title="Sign in">
                    Use your StockKart email and password. The app opens on your dashboard; new
                    versions install themselves from here on.
                  </Step>
                </Stack>
              </CardBody>
            </Card>
          </Box>
        </MarketingSection>

        <MarketingCtaBand
          title="No app yet? StockKart works in your browser too."
          lead="Same account, same data. The app is a faster counter; the website is always there."
          actions={
            <>
              <Button variant="brand" size="lg" onClick={() => navigate('/login')}>
                Sign in
              </Button>
              <Button variant="outline" size="lg" onClick={() => navigate('/signup')}>
                Start free trial
              </Button>
            </>
          }
        />
        <Box textAlign="center" pb="lg">
          <Text variant="caption" color="secondary">
            Need help installing?{' '}
            <Link href="/contact" tone="muted">
              Contact us
            </Link>
          </Text>
        </Box>
      </Box>
      <Footer />
    </Box>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <Inline as="li" gap="md" align="start">
      <Badge variant="info">{n}</Badge>
      <Stack gap="none" flex="1">
        <Text weight="semibold">{title}</Text>
        <Text color="secondary">{children}</Text>
      </Stack>
    </Inline>
  );
}
