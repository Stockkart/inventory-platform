import { useEffect, useState } from 'react';
import { shopsApi } from '../api/shops.api';
import type { InvoiceBrandingKind } from '@inventory-platform/user/types';

export interface InvoiceBrandingThumbnail {
  /** `none`: nothing stored. `failed`: stored, but the image could not be fetched. */
  status: 'none' | 'loading' | 'ready' | 'failed';
  url: string | null;
}

/**
 * The stored bill image as something an `<img>` can show. The image URL needs the session, so
 * a plain `src` cannot load it: the bytes are fetched like any other call and shown from an
 * object URL, which is revoked when the image changes or the card goes away.
 *
 * `version` is null when nothing is stored, and changes whenever the stored image does.
 */
export function useInvoiceBrandingThumbnail(
  kind: InvoiceBrandingKind,
  version: string | null,
): InvoiceBrandingThumbnail {
  const [loaded, setLoaded] = useState<{ version: string; url: string | null } | null>(null);

  useEffect(() => {
    if (version === null) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    shopsApi
      .getInvoiceBrandingImage(kind)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setLoaded({ version, url: objectUrl });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ version, url: null });
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [kind, version]);

  if (version === null) return { status: 'none', url: null };
  // A result for an older version points at a revoked URL; never hand it out.
  if (!loaded || loaded.version !== version) return { status: 'loading', url: null };
  return loaded.url ? { status: 'ready', url: loaded.url } : { status: 'failed', url: null };
}
