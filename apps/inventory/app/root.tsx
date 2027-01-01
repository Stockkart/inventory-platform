import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  type MetaFunction,
  type LinksFunction,
} from 'react-router';
import { GoogleOAuthProvider } from '@react-oauth/google';
import {
  ThemeProvider,
  AuthInitializer,
  ScrollbarReveal,
  THEME_PRE_PAINT_SCRIPT,
  ENTRY_LAYOUT_BOOT_SCRIPT,
  themeScope,
} from '@inventory-platform/shell';
import { QueryProvider } from '@inventory-platform/query';
import { useAuthStore } from '@inventory-platform/session';
// Base styles shared with the desktop app (apps/desktop).
import '@inventory-platform/shell/app-base.css';

export const meta: MetaFunction = () => [
  {
    title: 'StockKart - ERP and POS Software for Shops and Businesses',
  },
  {
    name: 'description',
    content:
      'Billing, stock, purchases, GST, accounting and staff in one place. ERP and POS software for shops and businesses in India.',
  },
];

// Set by the deploy pipeline (VITE_BUILD_SHA=<commit>) so verify-frontend.sh can
// prove which commit is live. 'local' for dev builds. Rendered directly in Layout
// (not via the `meta` export) because a route's own `meta` replaces the root's.
const BUILD_SHA = import.meta.env.VITE_BUILD_SHA || 'local';

export const links: LinksFunction = () => [
  // The navy building on light tab bars, a light one when the device is in dark mode.
  {
    rel: 'icon',
    href: '/assets/icons/favicon-32.png',
    type: 'image/png',
    sizes: '32x32',
    media: '(prefers-color-scheme: light)',
  },
  {
    rel: 'icon',
    href: '/assets/icons/favicon-32-dark.png',
    type: 'image/png',
    sizes: '32x32',
    media: '(prefers-color-scheme: dark)',
  },
  { rel: 'apple-touch-icon', href: '/assets/icons/apple-touch-icon.png', sizes: '180x180' },
  { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
  {
    rel: 'preconnect',
    href: 'https://fonts.gstatic.com',
    crossOrigin: 'anonymous',
  },
  {
    rel: 'stylesheet',
    href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,400..800;1,400..800&display=swap',
  },
];

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="build-sha" content={BUILD_SHA} />
        <Meta />
        <Links />
        <script dangerouslySetInnerHTML={{ __html: THEME_PRE_PAINT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: ENTRY_LAYOUT_BOOT_SCRIPT }} />
      </head>
      <body>
        <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || ''}>
          <QueryProvider>
            <UserShopThemeProvider>
              <AuthInitializer>{children}</AuthInitializer>
            </UserShopThemeProvider>
          </QueryProvider>
        </GoogleOAuthProvider>
        <ScrollbarReveal />
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

/** Each signed-in user keeps a theme per shop; signed-out pages use the device-wide one. */
function UserShopThemeProvider({ children }: { children: React.ReactNode }) {
  const scope = useAuthStore((s) => themeScope(s.user?.userId, s.user?.shopId));
  return <ThemeProvider scope={scope}>{children}</ThemeProvider>;
}

export default function App() {
  return <Outlet />;
}
