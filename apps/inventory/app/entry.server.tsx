/**
 * Server render for Cloudflare Workers: web streams (`renderToReadableStream`), no Node.js APIs.
 * Same behaviour as the Node entry it replaces: browsers get the HTML as soon as the shell is
 * ready, bots (and SPA-mode renders) wait for all content so they index the full page.
 * Reference: https://github.com/cloudflare/templates/blob/main/react-router-starter-template/app/entry.server.tsx
 */
import type { AppLoadContext, EntryContext } from 'react-router';
import { ServerRouter } from 'react-router';
import { isbot } from 'isbot';
import { renderToReadableStream } from 'react-dom/server';

export const streamTimeout = 5_000;

export default async function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
  _loadContext: AppLoadContext,
) {
  let shellRendered = false;
  const userAgent = request.headers.get('user-agent');

  const body = await renderToReadableStream(
    <ServerRouter context={routerContext} url={request.url} />,
    {
      // Give rejected boundaries time to flush, then stop the stream.
      signal: AbortSignal.timeout(streamTimeout + 1000),
      onError(error: unknown) {
        responseStatusCode = 500;
        // Errors before the shell renders reject the promise above and are logged by
        // React Router; only log the ones that happen while streaming.
        if (shellRendered) {
          console.error(error);
        }
      },
    },
  );
  shellRendered = true;

  if ((userAgent && isbot(userAgent)) || routerContext.isSpaMode) {
    await body.allReady;
  }

  responseHeaders.set('Content-Type', 'text/html');
  return new Response(body, {
    headers: responseHeaders,
    status: responseStatusCode,
  });
}
