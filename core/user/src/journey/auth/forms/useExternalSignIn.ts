import { useSyncExternalStore } from 'react';
import { getDevice } from '@inventory-platform/device';

const noChanges = () => () => undefined;

/**
 * Whether to offer Google sign-in here (`device.externalSignIn`). The server renders as a browser
 * would (true); in the desktop shell the page then re-renders without it right after hydration,
 * so the server HTML and the first client render never disagree (desktop-live-screens L5).
 */
export function useExternalSignIn(): boolean {
  return useSyncExternalStore(
    noChanges,
    () => getDevice().externalSignIn,
    () => true,
  );
}
