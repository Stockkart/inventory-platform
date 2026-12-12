import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../utils/cn';
import { Button } from '../forms/Button';
import styles from './overlay.module.css';

export interface GuidedTourStep {
  /** CSS selector of the part of the page this step points at. */
  target: string;
  title: string;
  /** One or two short sentences. */
  body: ReactNode;
}

export interface GuidedTourProps {
  open: boolean;
  steps: readonly GuidedTourStep[];
  /** The user pressed Done on the last step. */
  onFinish: () => void;
  /** The user pressed Skip or Esc. */
  onSkip: () => void;
  /** The tour opened but none of its steps is on the page; nothing was shown. */
  onUnavailable?: () => void;
  /** Where the cursor goes when the tour closes. Default: where it was before the tour. */
  returnFocusTo?: () => HTMLElement | null;
}

/** Space between the target and the lit-up edge around it. */
const SPOT_PAD = 6;
/** Space between the lit-up edge and the note. */
const NOTE_GAP = 12;
const VIEWPORT_MARGIN = 8;
/** At this width and narrower the note is a sheet across the screen instead of a floating box. */
const SHEET_MAX_WIDTH = 600;

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface Layout {
  spot: Box;
  viewport: { width: number; height: number };
}

/** The step's element, when it is on the page and takes up space; null otherwise. */
function resolveTarget(selector: string): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  let el: Element | null;
  try {
    el = document.querySelector(selector);
  } catch {
    return null;
  }
  if (!(el instanceof HTMLElement)) return null;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0 ? el : null;
}

function measure(el: HTMLElement): Layout {
  const rect = el.getBoundingClientRect();
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  // The lit-up box never leaves the screen, even around a part taller than the screen.
  const top = Math.max(rect.top - SPOT_PAD, VIEWPORT_MARGIN / 2);
  const left = Math.max(rect.left - SPOT_PAD, VIEWPORT_MARGIN / 2);
  const bottom = Math.min(rect.bottom + SPOT_PAD, viewport.height - VIEWPORT_MARGIN / 2);
  const right = Math.min(rect.right + SPOT_PAD, viewport.width - VIEWPORT_MARGIN / 2);
  return {
    spot: { top, left, width: Math.max(right - left, 0), height: Math.max(bottom - top, 0) },
    viewport,
  };
}

/**
 * Where the floating note goes: below the lit-up part, else above it, else beside it, else pinned
 * to the bottom corner. Exported for tests.
 */
export function placeTourNote(
  spot: Box,
  note: { width: number; height: number },
  viewport: { width: number; height: number },
): { top: number; left: number } {
  const clampX = (x: number) =>
    Math.max(VIEWPORT_MARGIN, Math.min(x, viewport.width - note.width - VIEWPORT_MARGIN));
  const clampY = (y: number) =>
    Math.max(VIEWPORT_MARGIN, Math.min(y, viewport.height - note.height - VIEWPORT_MARGIN));

  const below = spot.top + spot.height + NOTE_GAP;
  if (below + note.height <= viewport.height - VIEWPORT_MARGIN) {
    return { top: below, left: clampX(spot.left) };
  }
  const above = spot.top - NOTE_GAP - note.height;
  if (above >= VIEWPORT_MARGIN) {
    return { top: above, left: clampX(spot.left) };
  }
  const right = spot.left + spot.width + NOTE_GAP;
  if (right + note.width <= viewport.width - VIEWPORT_MARGIN) {
    return { top: clampY(spot.top), left: right };
  }
  const left = spot.left - NOTE_GAP - note.width;
  if (left >= VIEWPORT_MARGIN) {
    return { top: clampY(spot.top), left };
  }
  return {
    top: clampY(viewport.height),
    left: clampX(viewport.width),
  };
}

const FOCUSABLE = 'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

/**
 * A step-by-step tour of a page: the page is dimmed, one part is lit up, and a note beside it
 * explains it with Skip / Back / Next. Steps whose part is not on the page are left out.
 *
 * Keys: Right arrow = Next, Left arrow = Back, Esc = Skip; Enter or Space presses the focused
 * button (Next has the focus). While the tour is open the page under it cannot be clicked and
 * gets no key presses.
 */
export function GuidedTour({
  open,
  steps,
  onFinish,
  onSkip,
  onUnavailable,
  returnFocusTo,
}: GuidedTourProps) {
  const titleId = useId();
  const bodyId = useId();
  const noteRef = useRef<HTMLDivElement>(null);
  /** Indexes into `steps` of the steps that are on the page; null while the tour is not showing. */
  const [order, setOrder] = useState<number[] | null>(null);
  const [position, setPosition] = useState(0);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [noteStyle, setNoteStyle] = useState<CSSProperties | null>(null);

  // Latest props for handlers and effects that must not re-run when a parent re-renders.
  const latest = useRef({ steps, onFinish, onSkip, onUnavailable, returnFocusTo });
  useEffect(() => {
    latest.current = { steps, onFinish, onSkip, onUnavailable, returnFocusTo };
  });

  // Opening: work out which steps can be shown.
  useEffect(() => {
    if (!open) {
      setOrder(null);
      setLayout(null);
      setNoteStyle(null);
      return;
    }
    const available = latest.current.steps
      .map((step, index) => (resolveTarget(step.target) ? index : -1))
      .filter((index) => index >= 0);
    if (available.length === 0) {
      setOrder(null);
      latest.current.onUnavailable?.();
      return;
    }
    setPosition(0);
    setOrder(available);
  }, [open]);

  const active = open && order !== null;
  const step = active ? steps[order[position]] : undefined;
  const isLast = active && position === order.length - 1;

  /** Move to the nearest step in that direction that is still on the page. */
  const move = useCallback(
    (direction: 1 | -1) => {
      if (!order) return;
      let next = position + direction;
      while (next >= 0 && next < order.length) {
        const candidate = latest.current.steps[order[next]];
        if (candidate && resolveTarget(candidate.target)) {
          setPosition(next);
          return;
        }
        next += direction;
      }
      // Nothing left ahead: the tour is over. Nothing left behind: stay.
      if (direction === 1) latest.current.onFinish();
    },
    [order, position],
  );

  const next = useCallback(() => {
    if (!order) return;
    if (position >= order.length - 1) latest.current.onFinish();
    else move(1);
  }, [move, order, position]);

  const back = useCallback(() => move(-1), [move]);

  // Bring the step's part into view and keep the lit-up box on it while the page moves.
  const target = step?.target;
  useEffect(() => {
    if (!active || !target) return;
    const el = resolveTarget(target);
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const offScreen =
      rect.top < VIEWPORT_MARGIN ||
      rect.bottom > window.innerHeight - VIEWPORT_MARGIN ||
      rect.left < 0 ||
      rect.right > window.innerWidth;
    if (offScreen && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({
        block: rect.height > window.innerHeight * 0.6 ? 'start' : 'center',
        inline: 'nearest',
      });
    }
    setLayout(measure(el));

    let frame: number | null = null;
    const update = () => {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        const current = resolveTarget(target);
        if (current) setLayout(measure(current));
      });
    };
    window.addEventListener('resize', update);
    // Capture: the page scrolls inside its own container, and scroll events do not bubble.
    document.addEventListener('scroll', update, true);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(document.body);
    observer?.observe(el);
    return () => {
      window.removeEventListener('resize', update);
      document.removeEventListener('scroll', update, true);
      observer?.disconnect();
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [active, target]);

  const sheet =
    layout && layout.viewport.width <= SHEET_MAX_WIDTH
      ? layout.spot.top + layout.spot.height / 2 > layout.viewport.height / 2
        ? 'top'
        : 'bottom'
      : null;

  // Place the floating note once it has a size. useLayoutEffect so it never paints in the wrong spot.
  useLayoutEffect(() => {
    if (!active || !layout || sheet) {
      setNoteStyle(null);
      return;
    }
    const rect = noteRef.current?.getBoundingClientRect();
    if (!rect) return;
    setNoteStyle(
      placeTourNote(layout.spot, { width: rect.width, height: rect.height }, layout.viewport),
    );
  }, [active, layout, sheet, position]);

  // The cursor: on the main button for each step, back to the page when the tour closes.
  useEffect(() => {
    if (!active) return;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      const to = latest.current.returnFocusTo?.() ?? before;
      to?.focus({ preventScroll: true });
    };
  }, [active]);

  // The floating note stays hidden for its first frame while it is being placed, and a browser
  // will not focus a hidden button, so the cursor moves in once the note is placed.
  const placed = sheet !== null || noteStyle !== null;
  useEffect(() => {
    if (!active || !placed) return;
    noteRef.current
      ?.querySelector<HTMLElement>('[data-tour-primary]')
      ?.focus({ preventScroll: true });
  }, [active, placed, position]);

  // Keep the cursor in the note. A page may move it on its own while the tour runs (Scan & Sell
  // puts it back in the scan box whenever its bill reloads); typing, or a barcode scan, would then
  // land in the page behind the tour.
  useEffect(() => {
    if (!active) return;
    const onFocusIn = (event: FocusEvent) => {
      const note = noteRef.current;
      if (!note || !(event.target instanceof Node) || note.contains(event.target)) return;
      note.querySelector<HTMLElement>('[data-tour-primary]')?.focus({ preventScroll: true });
    };
    document.addEventListener('focusin', onFocusIn, true);
    return () => document.removeEventListener('focusin', onFocusIn, true);
  }, [active]);

  // Keys. On `window` in the capture phase and stopped there, so neither the page's keys nor the
  // dashboard's (search, help, calculator) run under the tour.
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (event: KeyboardEvent) => {
      event.stopPropagation();
      // Whatever has the cursor, nothing typed (or scanned) reaches the page behind the tour.
      const inNote =
        event.target instanceof Node && noteRef.current?.contains(event.target) === true;
      if (!inNote && event.key !== 'Tab') event.preventDefault();
      if (event.key === 'Escape') {
        event.preventDefault();
        latest.current.onSkip();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        next();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        back();
      } else if (event.key === 'Tab') {
        const note = noteRef.current;
        if (!note) return;
        const focusable = Array.from(note.querySelectorAll<HTMLElement>(FOCUSABLE));
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const current = document.activeElement;
        if (!note.contains(current)) {
          event.preventDefault();
          first.focus();
        } else if (event.shiftKey && current === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && current === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [active, next, back]);

  if (!active || !step || !order || typeof document === 'undefined') return null;

  const spot = layout?.spot;

  return createPortal(
    <div className={styles.tourRoot} data-guided-tour="">
      <div className={styles.tourBlocker} aria-hidden="true" />
      {spot ? (
        <div
          className={styles.tourSpotlight}
          aria-hidden="true"
          style={{ top: spot.top, left: spot.left, width: spot.width, height: spot.height }}
        />
      ) : null}
      <div
        ref={noteRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className={cn(
          styles.tourNote,
          sheet && styles.tourNoteSheet,
          sheet === 'top' && styles.tourNoteSheetTop,
        )}
        style={sheet ? undefined : { ...noteStyle, visibility: placed ? 'visible' : 'hidden' }}
      >
        <div aria-live="polite">
          <p className={styles.tourCount}>
            {position + 1} of {order.length}
          </p>
          <h2 id={titleId} className={styles.tourTitle}>
            {step.title}
          </h2>
          <p id={bodyId} className={styles.tourBody}>
            {step.body}
          </p>
        </div>
        <div className={styles.tourActions}>
          {isLast ? (
            <span />
          ) : (
            <Button variant="ghost" size="sm" onClick={() => latest.current.onSkip()}>
              Skip
            </Button>
          )}
          <span className={styles.tourActionsEnd}>
            {position > 0 ? (
              <Button variant="outline" size="sm" onClick={back}>
                Back
              </Button>
            ) : null}
            <Button size="sm" onClick={next} data-tour-primary="">
              {isLast ? 'Done' : 'Next'}
            </Button>
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
