/**
 * Signals the server sends on the shop's live stream (`/events/stream`, backend `ShopSignals`).
 * A signal has a name only, never data: every tab of the shop hears it, whatever its permissions,
 * so each listener re-fetches what it may see through its own API. In `session` because both the
 * shell and the domain packages already depend on it.
 *
 * The shell owns the one stream and re-dispatches each signal as a `window` event, so a domain
 * package can listen without importing the shell (FE layering: domains never import the shell).
 */
export const SERVER_SIGNALS = ['HR_NOTIFICATIONS_CHANGED', 'PHONE_SCANNER'] as const;

export type ServerSignal = (typeof SERVER_SIGNALS)[number];

/** `window` event the shell dispatches; `detail` is the {@link ServerSignal}. */
export const SERVER_SIGNAL_EVENT = 'sk:server-signal';

/** Re-dispatch a signal from the stream (shell). */
export function dispatchServerSignal(signal: ServerSignal): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<ServerSignal>(SERVER_SIGNAL_EVENT, { detail: signal }));
}

/** Listen for one signal (domain packages); returns the unsubscribe function. */
export function onServerSignal(signal: ServerSignal, listener: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = (e: Event) => {
    if ((e as CustomEvent<ServerSignal>).detail === signal) listener();
  };
  window.addEventListener(SERVER_SIGNAL_EVENT, handler);
  return () => window.removeEventListener(SERVER_SIGNAL_EVENT, handler);
}
