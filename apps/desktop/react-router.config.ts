import type { Config } from '@react-router/dev/config';

// The desktop app ships the frontend as a static single-page build inside the installer; there is
// no server to render pages, so ssr is off. Routes and screens are the same as apps/inventory.
export default {
  ssr: false,
  // Send the whole route manifest with the first page; RouteChunkPreloader in platform/shell
  // needs every route in the client manifest to preload screens (same as apps/inventory).
  routeDiscovery: { mode: 'initial' },
} satisfies Config;
