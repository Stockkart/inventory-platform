import { useToastStore } from '@inventory-platform/session';

/**
 * Takes the toast with `message` away while a page layer (`data-page-layer`, e.g. Dine In's order
 * panel) is open, whether the layer opens before the toast or after it. The page is watched only
 * while that toast is on screen. Returns the clean-up.
 */
export function keepToastOffLayers(message: string): () => void {
  let watching: MutationObserver | null = null;
  const sync = () => {
    const store = useToastStore.getState();
    const shown = store.toasts.filter((t) => t.message === message);
    if (!shown.length) {
      watching?.disconnect();
      watching = null;
    } else if (document.querySelector('[data-page-layer]')) {
      shown.forEach((t) => store.remove(t.id));
    } else if (!watching) {
      watching = new MutationObserver(sync);
      watching.observe(document.body, { childList: true, subtree: true });
    }
  };
  sync();
  const unsubscribe = useToastStore.subscribe(sync);
  return () => {
    unsubscribe();
    watching?.disconnect();
  };
}
