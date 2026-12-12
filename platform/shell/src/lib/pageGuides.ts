/**
 * Page guides: a page declares its tour (steps that point at parts of the page) while it is open;
 * the shell starts it by itself on a user's first visit (`PageGuideHost`) and offers it again
 * under "Help for this page" (`ContextualHelpPanel`). Modelled on `pageShortcuts.ts`.
 *
 * A step points at an element marked `data-guide="<name>"`; `guideTarget(name)` gives its
 * selector. A step whose element is not on the page is left out by the tour itself.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';

export interface PageGuideStep {
  /** CSS selector of the part the step points at; use `guideTarget('scan-sell.search')`. */
  target: string;
  title: string;
  /** One or two short sentences. */
  body: string;
}

export interface PageGuide {
  /**
   * Stable id saved on the user's account once seen, e.g. `scan-sell`. Lower-case letters, digits,
   * dots and hyphens only (the API refuses anything else).
   */
  id: string;
  steps: PageGuideStep[];
  /** False while the page is still loading; the automatic start waits. Default: true. */
  ready?: boolean;
  /**
   * Asked just before the tour starts by itself; say no while the user is in the middle of
   * something (a bill with items). Replay from Help does not ask. Default: allowed.
   */
  canAutoStart?: () => boolean;
  /** Where the cursor goes when the tour closes. Default: where it was before. */
  returnFocusTo?: () => HTMLElement | null;
}

/** The open page's guide as the shell sees it; the functions always read the page's latest state. */
export interface ActivePageGuide {
  id: string;
  ready: boolean;
  steps: () => PageGuideStep[];
  canAutoStart: () => boolean;
  returnFocusTo: () => HTMLElement | null;
}

/** `data-guide` name of the key strip at the bottom of the dashboard (`PageKeyStrip`). */
export const PAGE_KEYS_GUIDE = 'page-keys';

/** Selector of the element marked `data-guide="<name>"`. */
export function guideTarget(name: string): string {
  return `[data-guide="${name}"]`;
}

// ---------------------------------------------------------------------------
// Store: the guides of the pages currently mounted (normally one).
// ---------------------------------------------------------------------------

const registrations = new Set<ActivePageGuide>();
const subscribers = new Set<() => void>();
let snapshot: ActivePageGuide | null = null;

function recompute() {
  // The page mounted last wins, as with a route change where the old page unmounts a tick later.
  let last: ActivePageGuide | null = null;
  for (const entry of registrations) last = entry;
  snapshot = last;
  for (const notify of subscribers) notify();
}

function subscribe(notify: () => void) {
  subscribers.add(notify);
  return () => subscribers.delete(notify);
}

/** The guide of the page that is open, or null when the page has none. */
export function useActivePageGuide(): ActivePageGuide | null {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => null,
  );
}

/**
 * Declare the tour of the current page; pass null for a page state that has none (another
 * layout of the same page). The latest `steps`, `canAutoStart` and `returnFocusTo` are used even
 * when the object changes on every render, so they may close over fresh state.
 */
export function usePageGuide(guide: PageGuide | null): void {
  const latest = useRef(guide);
  useEffect(() => {
    latest.current = guide;
  });

  const id = guide?.id ?? null;
  const ready = guide?.ready ?? true;
  useEffect(() => {
    if (!id) return;
    const entry: ActivePageGuide = {
      id,
      ready,
      steps: () => latest.current?.steps ?? [],
      canAutoStart: () => latest.current?.canAutoStart?.() ?? true,
      returnFocusTo: () => latest.current?.returnFocusTo?.() ?? null,
    };
    registrations.add(entry);
    recompute();
    return () => {
      registrations.delete(entry);
      recompute();
    };
  }, [id, ready]);
}

// ---------------------------------------------------------------------------
// Replay: "Show me around" asks the host to start the open page's guide.
// ---------------------------------------------------------------------------

const startListeners = new Set<() => void>();

/** Ask the host to start the open page's tour now, seen or not. No-op when the page has none. */
export function requestPageGuideStart(): void {
  for (const listener of startListeners) listener();
}

/** For the host: called on every `requestPageGuideStart()`. Returns the unsubscribe function. */
export function onPageGuideStartRequest(listener: () => void): () => void {
  startListeners.add(listener);
  return () => {
    startListeners.delete(listener);
  };
}

/** Test helper. */
export function resetPageGuidesForTests() {
  registrations.clear();
  startListeners.clear();
  snapshot = null;
}
