import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '../utils/cn';
import styles from './overlay.module.css';

export interface ScreenPanelProps {
  /** Names the panel for screen readers: "Order for T4". */
  label: string;
  /** A click on the dimmed page around the panel. */
  onBackdrop?: () => void;
  children: ReactNode;
  className?: string;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), ' +
  'textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Another dialog, an option list or a menu: places that look after their own focus. */
const OWN_FOCUS = '[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]';

/**
 * A whole working screen shown as a layer over the page it was opened from: nearly the full
 * window on a desktop or tablet, with the dimmed page showing at the edges; the full screen on
 * a phone. Unlike `Modal` it does not close on Esc (the screen inside owns its keys), it keeps
 * Tab inside itself, and the page behind does not scroll. It is marked `data-page-layer`, so
 * page shortcuts declared as a layer's run in it.
 *
 * Rendered in place (no portal), like `Modal`; dialogs opened by the screen inside sit above it.
 */
export function ScreenPanel({ label, onBackdrop, children, className }: ScreenPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const panel = panelRef.current;
    // The screen inside usually takes the focus itself (its search box); this is the fallback.
    if (panel && !panel.contains(document.activeElement)) panel.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !panel) return;
      const active = document.activeElement;
      const inside = active instanceof Node && panel.contains(active);
      if (!inside && active instanceof Element && active.closest(OWN_FOCUS)) return;
      // A dialog opened inside the panel holds the Tab key for itself.
      if (inside && active instanceof Element && active.closest(OWN_FOCUS) !== panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.getAttribute('aria-hidden') !== 'true',
      );
      if (items.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey) {
        if (!inside || active === first || active === panel) {
          event.preventDefault();
          last.focus();
        }
      } else if (!inside || active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <div
      className={styles.screenBackdrop}
      onClick={(event) => {
        if (event.target === event.currentTarget) onBackdrop?.();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        data-page-layer=""
        tabIndex={-1}
        className={cn(styles.screenPanel, className)}
      >
        {children}
      </div>
    </div>
  );
}
