/**
 * `app://stockkart/…` serves the renderer build (build/client). A custom scheme rather than
 * file:// so absolute asset paths and history routing work, and rather than a loopback HTTP
 * server so nothing else on the PC can reach it and no port is needed.
 *
 * The decision of what a request maps to is a pure function (`resolveRequest`) so it can be
 * tested without Electron; `registerAppProtocol` wires it to Electron's `protocol.handle`.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';

export const APP_SCHEME = 'app';
export const APP_HOST = 'stockkart';
export const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;

export type Resolution =
  | { kind: 'file'; filePath: string; immutable: boolean }
  | { kind: 'spa'; filePath: string }
  | { kind: 'not-found' };

/**
 * Map a request path to a file in `root`.
 * - a path that names an existing file inside `root` → that file (immutable when under /assets/)
 * - a path with no file extension (a route like /dashboard/sell) → index.html, the SPA fallback
 * - anything else, including any path that would escape `root` → 404
 */
export function resolveRequest(
  root: string,
  requestPath: string,
  exists: (filePath: string) => boolean = (p) => fs.existsSync(p) && fs.statSync(p).isFile(),
): Resolution {
  const rootDir = path.resolve(root);
  let decoded: string;
  try {
    decoded = decodeURIComponent(requestPath.split('?')[0].split('#')[0]);
  } catch {
    return { kind: 'not-found' };
  }
  if (decoded.includes('\0')) return { kind: 'not-found' };

  const relative = path.posix.normalize('/' + decoded.replace(/\\/g, '/')).replace(/^\/+/, '');
  const filePath = path.resolve(rootDir, relative);
  const inside = filePath === rootDir || filePath.startsWith(rootDir + path.sep);
  if (!inside) return { kind: 'not-found' };

  if (relative !== '' && exists(filePath)) {
    return {
      kind: 'file',
      filePath,
      immutable: relative.startsWith('assets/'),
    };
  }

  const lastSegment = relative.split('/').pop() ?? '';
  const looksLikeFile = lastSegment.includes('.');
  if (looksLikeFile) return { kind: 'not-found' };

  return { kind: 'spa', filePath: path.join(rootDir, 'index.html') };
}

/** Register the scheme as privileged. Must run before `app.whenReady()` resolves. */
export function registerAppSchemePrivileges(
  protocol: Pick<Electron.Protocol, 'registerSchemesAsPrivileged'>,
) {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: APP_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
        stream: true,
      },
    },
  ]);
}

/** Serve `root` on app://stockkart. Call after the app is ready. */
export function registerAppProtocol(
  protocol: Pick<Electron.Protocol, 'handle'>,
  net: Pick<Electron.Net, 'fetch'>,
  root: string,
) {
  protocol.handle(APP_SCHEME, async (request) => {
    const url = new URL(request.url);
    if (url.host !== APP_HOST) {
      return new Response('Not found', { status: 404 });
    }
    const resolved = resolveRequest(root, url.pathname);
    if (resolved.kind === 'not-found') {
      return new Response('Not found', { status: 404 });
    }
    const response = await net.fetch(pathToFileURL(resolved.filePath).toString());
    if (resolved.kind === 'file' && resolved.immutable) {
      const headers = new Headers(response.headers);
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      return new Response(response.body, { status: response.status, headers });
    }
    return response;
  });
}
