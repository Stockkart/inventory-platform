import { type RouteConfig, route } from '@react-router/dev/routes';
import { composedDashboardRoutes, publicRoutes } from '@inventory-platform/plugin-registry/routes';

// The same routes as apps/inventory, minus the two that need the web server (favicon, Chrome
// devtools manifest): this build has no server. Adding a page means adding it to the registry,
// never here.
export default [
  ...publicRoutes({ webOnly: false }),
  route('dashboard', './routes/dashboard._layout.tsx', composedDashboardRoutes()),
] satisfies RouteConfig;
