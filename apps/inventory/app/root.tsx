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
} from '@inventory-platform/shell';
import { QueryProvider } from '@inventory-platform/query';
import '../styles.css';

export const meta: MetaFunction = () => [
  {
    title: 'StockKart - Complete Inventory Management Solution',
  },
  {
    name: 'description',
    content:
      'Streamline your business operations with our comprehensive inventory management platform.',
  },
];

// Set by the deploy pipeline (VITE_BUILD_SHA=<commit>) so verify-frontend.sh can
// prove which commit is live. 'local' for dev builds. Rendered directly in Layout
// (not via the `meta` export) because a route's own `meta` replaces the root's.
const BUILD_SHA = import.meta.env.VITE_BUILD_SHA || 'local';

export const links: LinksFunction = () => [
  { rel: 'icon', href: '/assets/icons/favicon-32.png', type: 'image/png', sizes: '32x32' },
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
      </head>
      <body>
        <GoogleOAuthProvider clientId={import.meta.env.VITE_GOOGLE_CLIENT_ID || ''}>
          <QueryProvider>
            <ThemeProvider>
              <AuthInitializer>{children}</AuthInitializer>
            </ThemeProvider>
          </QueryProvider>
        </GoogleOAuthProvider>
        <ScrollbarReveal />
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}
