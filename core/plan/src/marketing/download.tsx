import { useEffect, useState } from 'react';
import { useLoaderData, useNavigate } from 'react-router';
import { Check, Copy, Download, Keyboard, RefreshCw, ScanBarcode } from 'lucide-react';
import {
  AppleLogo,
  Badge,
  Box,
  Button,
  Card,
  CardBody,
  FeatureCard,
  FeatureGrid,
  Grid,
  Icon,
  Inline,
  Link,
  MarketingCtaBand,
  MarketingHero,
  MarketingSection,
  SectionHeading,
  Stack,
  Text,
  WindowsLogo,
} from '@inventory-platform/ui-kit';
import {
  DESKTOP_DOWNLOADS,
  DESKTOP_LATEST_RELEASE_API,
  type DesktopDownload,
  detectDesktopPlatform,
  downloadPath,
  formatMegabytes,
  type LatestRelease,
  MAC_NEEDS_TERMINAL_STEP,
  MAC_UNQUARANTINE_COMMAND,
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

function OsMark({ download, size }: { download: DesktopDownload; size: number }) {
  return download.family === 'windows' ? <WindowsLogo size={size} /> : <AppleLogo size={size} />;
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

/** Version and size, whatever is known: "Version 0.1.1 · 85 MB". */
function versionLine(download: DesktopDownload, release: LatestRelease | null): string | null {
  if (!release) return null;
  return [`Version ${release.version}`, formatMegabytes(release.sizes[download.fileName])]
    .filter(Boolean)
    .join(' · ');
}

export default function DownloadPage() {
  const { release } = useLoaderData<typeof loader>();
  const navigate = useNavigate();
  const available = DESKTOP_DOWNLOADS.filter((d) => d.available);
  // Decided after mount: the server does not know the visitor's computer. Phones get the Windows
  // installer by default: that is the file they will send to the counter PC.
  const [primary, setPrimary] = useState<DesktopDownload | null>(available[0] ?? null);
  const [visitorPlatform, setVisitorPlatform] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    const platform = detectDesktopPlatform(navigator.userAgent);
    setVisitorPlatform(platform);
    const match = DESKTOP_DOWNLOADS.find((d) => d.platform === platform && d.available);
    if (match) setPrimary(match);
  }, []);
  const releaseDate = formatReleaseDate(release?.publishedAt ?? null);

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
                  variant="brand"
                  size="lg"
                  leftIcon={<OsMark download={primary} size={18} />}
                  onClick={() => startDownload(primary)}
                >
                  Download for {primary.label}
                </Button>
                <Text variant="caption" color="secondary">
                  {[primary.requirement, versionLine(primary, release), releaseDate]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
                {visitorPlatform === null ? (
                  <Text variant="caption" color="secondary">
                    On a phone? Open <Text as="strong">stockkart.co.in/download</Text> on the
                    shop&apos;s computer to install.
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
            lead="One installer per computer. Not sure which Mac? Apple menu → About This Mac shows “Chip: Apple M…” or “Processor: Intel”."
          />
          <Grid columns={3} gap="md" width="full">
            {DESKTOP_DOWNLOADS.map((download) => (
              <Card key={download.platform}>
                <CardBody>
                  <Stack gap="md" height="full" justify="between">
                    <Inline gap="md" align="center">
                      <Box
                        display="flex"
                        align="center"
                        justify="center"
                        bg="muted"
                        rounded="lg"
                        padding="sm"
                      >
                        <OsMark download={download} size={28} />
                      </Box>
                      <Stack gap="none">
                        <Text variant="heading4" as="h3">
                          {download.label}
                        </Text>
                        <Text variant="caption" color="secondary">
                          {download.requirement}
                        </Text>
                      </Stack>
                    </Inline>
                    {download.available ? (
                      <Stack gap="xs">
                        <Button
                          variant={download === primary ? 'brand' : 'outline'}
                          size="md"
                          leftIcon={<Icon icon={Download} size="sm" />}
                          onClick={() => startDownload(download)}
                        >
                          Download for {download.family === 'windows' ? 'Windows' : 'Mac'}
                        </Button>
                        <Text variant="caption" color="secondary">
                          {versionLine(download, release) ?? download.fileName}
                        </Text>
                        {download.family === 'mac' && MAC_NEEDS_TERMINAL_STEP ? (
                          <Text variant="caption" color="secondary">
                            First open needs one Terminal line, see{' '}
                            <Link href="#install-mac">Installing on Mac</Link>.
                          </Text>
                        ) : null}
                      </Stack>
                    ) : (
                      <Stack gap="xs">
                        <Badge variant="info">Coming soon</Badge>
                        <Text variant="caption" color="secondary">
                          Until then, StockKart works in your browser at stockkart.co.in.
                        </Text>
                      </Stack>
                    )}
                  </Stack>
                </CardBody>
              </Card>
            ))}
          </Grid>
        </MarketingSection>

        <MarketingSection id="what-it-adds" tone="canvas" density="snug">
          <SectionHeading
            title="What the app adds"
            lead="Everything from the website, plus what a counter needs."
          />
          <FeatureGrid columns={3}>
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
          <SectionHeading title="Installing" lead="A minute on either computer." />
          <Grid columns={2} gap="md" width="full">
            <Card>
              <CardBody>
                <Stack gap="md">
                  <Inline gap="sm" align="center">
                    <WindowsLogo size={20} />
                    <Text variant="heading4" as="h3">
                      Windows
                    </Text>
                  </Inline>
                  <Stack as="ol" gap="md" pl="none" margin="none">
                    <Step n={1} title="Open the downloaded file">
                      <Text color="secondary">
                        Double-click <Text as="strong">StockKart-Setup.exe</Text> in your Downloads
                        folder.
                      </Text>
                    </Step>
                    <Step n={2} title="Allow it once">
                      <Text color="secondary">
                        If Windows shows &quot;Windows protected your PC&quot;, click{' '}
                        <Text as="strong">More info</Text>, then <Text as="strong">Run anyway</Text>
                        . Only the first time; no administrator password needed.
                      </Text>
                    </Step>
                    <Step n={3} title="Sign in">
                      <Text color="secondary">
                        Your StockKart email and password. New versions install themselves from here
                        on.
                      </Text>
                    </Step>
                  </Stack>
                </Stack>
              </CardBody>
            </Card>
            <Card>
              <CardBody>
                <Stack gap="md" id="install-mac">
                  <Inline gap="sm" align="center">
                    <AppleLogo size={20} />
                    <Text variant="heading4" as="h3">
                      Mac
                    </Text>
                  </Inline>
                  <Stack as="ol" gap="md" pl="none" margin="none">
                    <Step n={1} title="Drag it to Applications">
                      <Text color="secondary">
                        Open the downloaded <Text as="strong">.dmg</Text> and drag StockKart into
                        the Applications folder.
                      </Text>
                    </Step>
                    {MAC_NEEDS_TERMINAL_STEP ? (
                      <Step n={2} title="Allow it once">
                        <Stack gap="xs">
                          <Text color="secondary">
                            macOS may say the app is &quot;damaged&quot; because it is not yet
                            verified by Apple. Open <Text as="strong">Terminal</Text> (press ⌘
                            Space, type Terminal), paste this line and press Return:
                          </Text>
                          <CommandLine command={MAC_UNQUARANTINE_COMMAND} />
                        </Stack>
                      </Step>
                    ) : (
                      <Step n={2} title="Open it">
                        <Text color="secondary">
                          Open StockKart from Applications like any other app.
                        </Text>
                      </Step>
                    )}
                    <Step n={3} title="Sign in">
                      <Text color="secondary">
                        Your StockKart email and password. When a new version is out, the app shows
                        a download link.
                      </Text>
                    </Step>
                  </Stack>
                </Stack>
              </CardBody>
            </Card>
          </Grid>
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
      <Stack gap="xs" flex="1" minWidth="0">
        <Text weight="semibold">{title}</Text>
        {children}
      </Stack>
    </Inline>
  );
}

/** A command to paste, with a copy button that confirms itself for a moment. */
function CommandLine({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the text is selectable, the user copies by hand.
    }
  };
  return (
    <Inline gap="sm" align="center" justify="between" bg="muted" rounded="md" padding="sm" border>
      <Box
        as="code"
        flex="1"
        minWidth="0"
        style={{
          overflowWrap: 'anywhere',
          fontFamily: 'var(--sk-font-mono)',
          fontSize: '0.8125rem',
        }}
      >
        {command}
      </Box>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => void copy()}
        leftIcon={<Icon icon={copied ? Check : Copy} size="sm" />}
        aria-label="Copy command"
      >
        {copied ? 'Copied' : 'Copy'}
      </Button>
    </Inline>
  );
}
