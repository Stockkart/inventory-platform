/**
 * Cloudflare Worker entry: hands every request that is not a static file to React Router's
 * server render. Static files (build/client) are served by Cloudflare before this runs, for free.
 * The app has no Worker bindings (KV, D1, secrets), so `env` carries nothing today.
 */
import { createRequestHandler } from 'react-router';

interface WorkerContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

declare module 'react-router' {
  interface AppLoadContext {
    cloudflare: { env: Record<string, unknown>; ctx: WorkerContext };
  }
}

const requestHandler = createRequestHandler(
  // Provided by @react-router/dev at build time.
  () => import('virtual:react-router/server-build'),
  import.meta.env.MODE,
);

export default {
  fetch(request: Request, env: Record<string, unknown>, ctx: WorkerContext) {
    return requestHandler(request, { cloudflare: { env, ctx } });
  },
};
