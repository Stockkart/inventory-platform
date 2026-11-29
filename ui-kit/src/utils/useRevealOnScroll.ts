import { useEffect, useRef, useState } from 'react';

/** `idle`: no animation (already on screen, reduced motion, or no JS). */
export type RevealState = 'idle' | 'hidden' | 'shown';

/**
 * Fades a block up once when it first scrolls into view. Blocks already on screen when the page
 * loads, and every block for users who ask for reduced motion, stay `idle` and simply show, so
 * nothing is ever hidden before JavaScript runs or for search engines.
 */
export function useRevealOnScroll<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [state, setState] = useState<RevealState>('idle');

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    setState('hidden');
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setState('shown');
          observer.disconnect();
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, reveal: state };
}
