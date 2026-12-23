import { useEffect, useState } from 'react';
import { shopMenuApi } from '@inventory-platform/product/api';

export interface MenuPhotoThumbnail {
  /** `none`: no photo. `failed`: there is one, but it could not be fetched. */
  status: 'none' | 'loading' | 'ready' | 'failed';
  url: string | null;
}

/**
 * A dish photo as something an `<img>` can show. The photo needs the session, so a plain `src`
 * cannot load it: the bytes are fetched like any other call and shown from an object URL, which
 * is revoked when the photo changes or the row goes away. A photo key is never reused, so the key
 * is the version.
 */
export function useMenuPhotoThumbnail(photoKey: string | null | undefined): MenuPhotoThumbnail {
  const key = photoKey || null;
  const [loaded, setLoaded] = useState<{ key: string; url: string | null } | null>(null);

  useEffect(() => {
    if (key === null) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    shopMenuApi
      .photoBlob(key)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setLoaded({ key, url: objectUrl });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key, url: null });
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [key]);

  if (key === null) return { status: 'none', url: null };
  // A result for an older key points at a revoked URL; never hand it out.
  if (!loaded || loaded.key !== key) return { status: 'loading', url: null };
  return loaded.url ? { status: 'ready', url: loaded.url } : { status: 'failed', url: null };
}
