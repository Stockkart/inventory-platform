import { useEffect } from 'react';

const PROP = '--sk-keyboard-inset';
// Module-level so overlapping users share one listener set; the last one out cleans up.
let users = 0;
let detach: (() => void) | null = null;

function attach(vv: VisualViewport) {
  const update = () => {
    const inset = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
    document.documentElement.style.setProperty(PROP, `${inset}px`);
  };
  vv.addEventListener('resize', update);
  vv.addEventListener('scroll', update);
  update();
  return () => {
    vv.removeEventListener('resize', update);
    vv.removeEventListener('scroll', update);
    document.documentElement.style.removeProperty(PROP);
  };
}

/** While `active`, publishes the on-screen keyboard height as `--sk-keyboard-inset` on <html>. */
export function useKeyboardInset(active: boolean): void {
  useEffect(() => {
    const vv = typeof window !== 'undefined' ? window.visualViewport : null;
    if (!active || !vv) return;
    if (users++ === 0) detach = attach(vv);
    return () => {
      if (--users === 0) {
        detach?.();
        detach = null;
      }
    };
  }, [active]);
}
