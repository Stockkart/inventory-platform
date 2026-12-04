import { redirect, type LoaderFunctionArgs } from 'react-router';
import { desktopDownload, latestDownloadUrl } from '../model/downloads';

/**
 * `/download/windows`, `/download/mac`, `/download/mac-intel`: the links the website, flyers and
 * messages carry. Each answers with a redirect to the newest installer on GitHub Releases, so the
 * browser starts the download at once and the printed link never changes when the files move.
 */
export async function loader({ params }: LoaderFunctionArgs) {
  const download = desktopDownload(params.platform);
  if (!download) {
    throw new Response('No such download', { status: 404 });
  }
  return redirect(latestDownloadUrl(download), 302);
}

/** Never rendered: the loader always redirects or throws. */
export default function DownloadRedirect() {
  return null;
}
