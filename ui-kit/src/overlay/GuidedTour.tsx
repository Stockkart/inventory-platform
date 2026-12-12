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
  /**
   * Runs just before the step shows, to bring its part on screen: switch a tab, open a folded
   * section. It must only change what is shown, never data. The tour waits up to
   * `STEP_PREPARE_WAIT_MS` for the part to appear and leaves the step out when it does not.
   */
  prepare?: () => void;
  /**
   * The part is there only sometimes (a list that has items only mid-task). The step still runs
   * `prepare`, but waits only `STEP_OPTIONAL_WAIT_MS` before leaving itself out, so a tour where
   * the part is missing does not pause on it.
   */
  optional?: boolean;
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
/** Space kept above a part scrolled to the top of the screen (the dashboard header is 64 px). */
const SCROLL_ROOM_TOP = 80;
/** How long a step that `prepare`s its part waits for it to appear. */
export const STEP_PREPARE_WAIT_MS = 1500;
/** How long an `optional` step waits after `prepare`: enough for the page to switch, no more. */
export const STEP_OPTIONAL_WAIT_MS = 250;
const STEP_PREPARE_POLL_MS = 50;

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

/** The least height a lit-up part keeps when it is cut short to make room for the note. */
const MIN_TRIMMED_SPOT = 96;

/**
 * Where the floating note goes: below the lit-up part, else above it, else beside it. A part too
 * big for any of those (a long list) is lit only from its top, as far as leaves room for the note
 * under it; `spot` in the answer is the lit-up box to draw. Last resort: pinned to the bottom
 * corner. Exported for tests.
 */
export function placeTourNote(
  spot: Box,
  note: { width: number; height: number },
  viewport: { width: number; height: number },
): { top: number; left: number; spot: Box } {
  const clampX = (x: number) =>
    Math.max(VIEWPORT_MARGIN, Math.min(x, viewport.width - note.width - VIEWPORT_MARGIN));
  const clampY = (y: number) =>
    Math.max(VIEWPORT_MARGIN, Math.min(y, viewport.height - note.height - VIEWPORT_MARGIN));

  const below = spot.top + spot.height + NOTE_GAP;
  if (below + note.height <= viewport.height - VIEWPORT_MARGIN) {
    return { top: below, left: clampX(spot.left), spot };
  }
  const above = spot.top - NOTE_GAP - note.height;
  if (above >= VIEWPORT_MARGIN) {
    return { top: above, left: clampX(spot.left), spot };
  }
  const right = spot.left + spot.width + NOTE_GAP;
  if (right + note.width <= viewport.width - VIEWPORT_MARGIN) {
    return { top: clampY(spot.top), left: right, spot };
  }
  const left = spot.left - NOTE_GAP - note.width;
  if (left >= VIEWPORT_MARGIN) {
    return { top: clampY(spot.top), left, spot };
  }
  const room = viewport.height - VIEWPORT_MARGIN - note.height - NOTE_GAP - spot.top;
  if (room >= MIN_TRIMMED_SPOT) {
    const trimmed = { ...spot, height: Math.min(spot.height, room) };
    return { top: trimmed.top + trimmed.height + NOTE_GAP, left: clampX(spot.left), spot: trimmed };
  }
  return {
    top: clampY(viewport.height),
    left: clampX(viewport.width),
    spot,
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
  /** The lit-up box as drawn: the part, or its top when the part is cut short for the note. */
  const [drawnSpot, setDrawnSpot] = useState<Box | null>(null);
  /** The tour has its steps and still has to show the first one. */
  const [pendingStart, setPendingStart] = useState(false);
  /** Bumped to cancel a step that is still waiting for its part to appear. */
  const attemptRef = useRef(0);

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
      setDrawnSpot(null);
      return;
    }
    // A step that prepares its part (opens a tab) cannot be checked yet; it is tried when reached.
    const available = latest.current.steps
      .map((step, index) => (step.prepare || resolveTarget(step.target) ? index : -1))
      .filter((index) => index >= 0);
    if (available.length === 0) {
      setOrder(null);
      latest.current.onUnavailable?.();
      return;
    }
    setOrder(available);
    setPosition(-1);
    setPendingStart(true);
  }, [open]);

  const active = open && order !== null && position >= 0;
  const step = active ? steps[order[position]] : undefined;
  const isLast = active && position === order.length - 1;

  /**
   * Show the nearest step from `from` in that direction whose part is on the page, preparing it
   * first when it says how. A step whose part does not appear is dropped from the tour (and from
   * the count). Nothing left ahead finishes the tour; nothing left behind keeps the current step.
   */
  const goTo = useCallback((list: number[], from: number, direction: 1 | -1) => {
    const attempt = ++attemptRef.current;
    const drop = (index: number): number[] => {
      const shorter = list.filter((_, i) => i !== index);
      setOrder(shorter);
      // the step on show keeps showing when one before it is dropped
      setPosition((current) => (current > index ? current - 1 : current));
      return shorter;
    };
    let next = from;
    while (next >= 0 && next < list.length) {
      const candidate = latest.current.steps[list[next]];
      if (!candidate) break;
      if (candidate.prepare) {
        candidate.prepare();
        const index = next;
        const startedAt = Date.now();
        const wait = () => {
          if (attempt !== attemptRef.current) return;
          if (resolveTarget(candidate.target)) {
            setPosition(index);
            return;
          }
          const limit = candidate.optional ? STEP_OPTIONAL_WAIT_MS : STEP_PREPARE_WAIT_MS;
          if (Date.now() - startedAt < limit) {
            window.setTimeout(wait, STEP_PREPARE_POLL_MS);
            return;
          }
          const shorter = drop(index);
          goToRef.current(shorter, direction === 1 ? index : index - 1, direction);
        };
        wait();
        return;
      }
      if (resolveTarget(candidate.target)) {
        setPosition(next);
        return;
      }
      next += direction;
    }
    if (direction === 1) latest.current.onFinish();
  }, []);
  const goToRef = useRef(goTo);
  useEffect(() => {
    goToRef.current = goTo;
  }, [goTo]);

  useEffect(() => {
    if (!pendingStart || !order) return;
    setPendingStart(false);
    goTo(order, 0, 1);
  }, [pendingStart, order, goTo]);

  // A closed tour cancels a step still waiting for its part.
  useEffect(() => {
    if (!open) attemptRef.current += 1;
  }, [open]);

  const move = useCallback(
    (direction: 1 | -1) => {
      if (!order) return;
      goTo(order, position + direction, direction);
    },
    [goTo, order, position],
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
      // Room above the part for a sticky page header, so a long list is not scrolled under it.
      const before = el.style.scrollMarginTop;
      el.style.scrollMarginTop = `${SCROLL_ROOM_TOP}px`;
      el.scrollIntoView({
        block: rect.height > window.innerHeight * 0.6 ? 'start' : 'center',
        inline: 'nearest',
      });
      el.style.scrollMarginTop = before;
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
      setDrawnSpot(null);
      return;
    }
    const rect = noteRef.current?.getBoundingClientRect();
    if (!rect) return;
    const placed = placeTourNote(
      layout.spot,
      { width: rect.width, height: rect.height },
      layout.viewport,
    );
    setNoteStyle({ top: placed.top, left: placed.left });
    setDrawnSpot(placed.spot);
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

  // A sheet sits over the screen edge, so the whole part stays lit; a floating note may have cut it.
  const spot = sheet || !drawnSpot ? layout?.spot : drawnSpot;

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
