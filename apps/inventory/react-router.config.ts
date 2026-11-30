import type { Config } from '@react-router/dev/config';

export default {
  ssr: true,
  // Send the whole route manifest with the first page instead of asking /__manifest
  // (a server round trip) as links appear. RouteChunkPreloader in platform/shell
  // needs every route in the client manifest to preload screens.
  routeDiscovery: { mode: 'initial' },
  // Required by the Cloudflare Vite plugin (vite.config.mts). Renamed v8_viteEnvironmentApi in
  // React Router 7.10; this repo is on 7.9.
  future: { unstable_viteEnvironmentApi: true },
} satisfies Config;
