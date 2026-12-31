import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuthStore } from '@inventory-platform/session';
import { GuidedTour } from '@inventory-platform/ui-kit';
import { DIALOG_OVER_PAGE } from './pageShortcuts';
import {
  onPageGuideStartRequest,
  useActivePageGuide,
  type ActivePageGuide,
  type PageGuideStep,
} from '@inventory-platform/routing';

/** Time the page gets to settle (lists load, the cursor lands) before a tour starts by itself. */
export const PAGE_GUIDE_AUTO_START_DELAY_MS = 700;

/**
 * A dialog, drawer or alert is open: a tour must not start on top of it. A screen shown as a
 * layer over its page is a page for this purpose (it has the tour).
 */
function somethingIsOpen(): boolean {
  return document.querySelector(DIALOG_OVER_PAGE) !== null;
}

interface RunningGuide {
  id: string;
  steps: PageGuideStep[];
  returnFocusTo: () => HTMLElement | null;
  onClose: () => void;
}

/**
 * Tours that already started by themselves during this app load. A tour whose "seen" could not be
 * saved is offered again on a later app load, never twice in one sitting.
 */
const startedThisLoad = new Set<string>();

/** Test helper. */
export function resetPageGuideHostForTests() {
  startedThisLoad.clear();
}

/**
 * Runs the open page's tour (see `pageGuides.ts`). Mounted once in the dashboard layout.
 *
 * By itself, once per page visit, when all of these hold: the page is ready, the user has not
 * seen this tour (checked against the server once per app load, because the stored copy of the
 * user can be behind another device), the page allows it (`canAutoStart`), and no dialog is open.
 * Finish and Skip both save "seen" on the account.
 *
 * On request ("Show me around" in the help panel): always, seen or not.
 */
export function PageGuideHost() {
  const guide = useActivePageGuide();
  const userId = useAuthStore((s) => s.user?.userId ?? null);
  const [running, setRunning] = useState<RunningGuide | null>(null);
  const runningRef = useRef<RunningGuide | null>(null);
  useEffect(() => {
    runningRef.current = running;
  }, [running]);
  const guideRef = useRef<ActivePageGuide | null>(guide);
  useEffect(() => {
    guideRef.current = guide;
  }, [guide]);

  const start = useCallback((entry: ActivePageGuide) => {
    const steps = entry.steps();
    if (steps.length === 0) return;
    setRunning({
      id: entry.id,
      steps,
      returnFocusTo: entry.returnFocusTo,
      onClose: entry.onClose,
    });
  }, []);

  // By itself, on the first visit.
  const guideId = guide?.id ?? null;
  const guideReady = guide?.ready ?? false;
  useEffect(() => {
    if (!guide || !guideReady || !userId || startedThisLoad.has(guide.id)) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const { user, refreshSeenGuides } = useAuthStore.getState();
      if (cancelled || !user || user.seenGuides?.includes(guide.id)) return;
      void refreshSeenGuides().then((seen) => {
        // `seen === null`: not known (older server, offline). Better no tour than one every visit.
        if (cancelled || !seen || seen.includes(guide.id)) return;
        if (runningRef.current || guideRef.current !== guide) return;
        if (somethingIsOpen() || !guide.canAutoStart()) return;
        startedThisLoad.add(guide.id);
        start(guide);
      });
    }, PAGE_GUIDE_AUTO_START_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // One attempt per registration of the page's guide: `guide` changes identity only when the
    // page mounts again or its `ready` flips.
  }, [guide, guideId, guideReady, userId, start]);

  // On request.
  useEffect(
    () =>
      onPageGuideStartRequest(() => {
        const entry = guideRef.current;
        if (entry && !runningRef.current) start(entry);
      }),
    [start],
  );

  // The page changed under a running tour: close it without marking anything.
  useEffect(() => {
    if (running && running.id !== guideId) setRunning(null);
  }, [running, guideId]);

  const close = useCallback((markSeen: boolean) => {
    const current = runningRef.current;
    setRunning(null);
    current?.onClose();
    if (current && markSeen) void useAuthStore.getState().markGuideSeen(current.id);
  }, []);

  if (!running) return null;
  return (
    <GuidedTour
      open
      steps={running.steps}
      onFinish={() => close(true)}
      onSkip={() => close(true)}
      // None of its parts is on the page (another layout): not seen, offered again another time.
      onUnavailable={() => close(false)}
      returnFocusTo={running.returnFocusTo}
    />
  );
}
