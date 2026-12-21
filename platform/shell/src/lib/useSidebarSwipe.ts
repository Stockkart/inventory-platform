import { useEffect } from 'react';

/** Distance in px from the left screen edge where an "open" swipe may start. */
export const EDGE_ZONE_PX = 24;
/** Horizontal travel in px that counts as a swipe. */
export const SWIPE_MIN_PX = 60;

export type SwipeDecision = 'open' | 'close' | null;

/**
 * Decides what a finished touch means. Pure so it can be tested without a DOM.
 * Open: starts in the left edge zone, moves right. Close: starts on the sidebar (or its backdrop),
 * moves left. Either way the move must be mostly horizontal, so scrolling never counts.
 */
export function decideSwipe(input: {
  startX: number;
  dx: number;
  dy: number;
  open: boolean;
  startedInSidebar: boolean;
}): SwipeDecision {
  const { startX, dx, dy, open, startedInSidebar } = input;
  if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return null;
  if (!open && dx > 0 && startX <= EDGE_ZONE_PX) return 'open';
  if (open && dx < 0 && startedInSidebar) return 'close';
  return null;
}

/**
 * Touch screens below laptop width: swipe right from the left edge opens the sidebar (the drawer
 * on a phone, the full panel on an iPad); swipe left on it closes it (drawer shut, or back to the
 * icon strip). Mouse and trackpad are untouched. Sidebar and backdrop carry data-sk-sidebar.
 */
export function useSidebarSwipe({
  enabled,
  open,
  onOpen,
  onClose,
}: {
  enabled: boolean;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!enabled) return;
    let start: { x: number; y: number; inSidebar: boolean } | null = null;

    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      start =
        e.touches.length === 1 && t
          ? {
              x: t.clientX,
              y: t.clientY,
              inSidebar: e.target instanceof Element && !!e.target.closest('[data-sk-sidebar]'),
            }
          : null;
    };
    const onEnd = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (!start || !t) return;
      const decision = decideSwipe({
        startX: start.x,
        dx: t.clientX - start.x,
        dy: t.clientY - start.y,
        open,
        startedInSidebar: start.inSidebar,
      });
      start = null;
      if (decision === 'open') onOpen();
      else if (decision === 'close') onClose();
    };

    document.addEventListener('touchstart', onStart, { passive: true });
    document.addEventListener('touchend', onEnd, { passive: true });
    return () => {
      document.removeEventListener('touchstart', onStart);
      document.removeEventListener('touchend', onEnd);
    };
  }, [enabled, open, onOpen, onClose]);
}
