import {
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  type LinksFunction,
  type MetaFunction,
} from 'react-router';
import {
  AuthInitializer,
  ScrollbarReveal,
  THEME_PRE_PAINT_SCRIPT,
  ThemeProvider,
  themeScope,
} from '@inventory-platform/shell';
import { QueryProvider } from '@inventory-platform/query';
import { useAuthStore } from '@inventory-platform/session';
// Base styles shared with the web app (apps/inventory).
import '@inventory-platform/shell/app-base.css';

export const meta: MetaFunction = () => [{ title: 'StockKart' }];

// The desktop release carries the commit it was built from, like the web (VITE_BUILD_SHA set by
// the release workflow); 'local' for dev builds. Rendered directly in Layout because a route's
// own `meta` replaces the root's.
const BUILD_SHA = import.meta.env.VITE_BUILD_SHA || 'local';

export const links: LinksFunction = () => [
  { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
  { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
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
        <QueryProvider>
          <UserShopThemeProvider>
            <AuthInitializer>{children}</AuthInitializer>
          </UserShopThemeProvider>
        </QueryProvider>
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

/** Shown in the static index.html before the client router takes over; the shell paints at once. */
export function HydrateFallback() {
  return null;
}

export default function App() {
  return <Outlet />;
}
