import { useEffect, useState } from 'react';
import { media } from '../tokens/breakpoints';

export type EntryLayout = 'grid' | 'cards';

export const ENTRY_LAYOUT_STORAGE_KEY = 'sk-entry-layout';
export const ENTRY_LAYOUT_ATTR = 'data-entry-layout';
const CHANGE_EVENT = 'sk-entry-layout-change';

const isLayout = (v: unknown): v is EntryLayout => v === 'grid' || v === 'cards';

export function getEntryLayout(): EntryLayout {
  if (typeof window === 'undefined') return 'grid';
  try {
    const saved = window.localStorage.getItem(ENTRY_LAYOUT_STORAGE_KEY);
    if (isLayout(saved)) return saved;
  } catch {
    // storage blocked: use the media default
  }
  return window.matchMedia?.(media.entryCards)?.matches ? 'cards' : 'grid';
}

export function setEntryLayout(value: EntryLayout | null): void {
  if (typeof window === 'undefined') return;
  const root = document.documentElement;
  try {
    if (value) window.localStorage.setItem(ENTRY_LAYOUT_STORAGE_KEY, value);
    else window.localStorage.removeItem(ENTRY_LAYOUT_STORAGE_KEY);
  } catch {
    // storage blocked: the attribute and event still apply for this tab
  }
  if (value) root.setAttribute(ENTRY_LAYOUT_ATTR, value);
  else root.removeAttribute(ENTRY_LAYOUT_ATTR);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useEntryLayout(): EntryLayout {
  const [layout, setLayout] = useState<EntryLayout>('grid');

  useEffect(() => {
    const read = () => setLayout(getEntryLayout());
    const onStorage = (e: StorageEvent) => {
      if (e.key !== null && e.key !== ENTRY_LAYOUT_STORAGE_KEY) return;
      // Another tab chose: mirror the attribute so CSS and the hook agree here too.
      const root = document.documentElement;
      if (isLayout(e.newValue)) root.setAttribute(ENTRY_LAYOUT_ATTR, e.newValue);
      else root.removeAttribute(ENTRY_LAYOUT_ATTR);
      read();
    };
    // jsdom and old browsers have no matchMedia: stay on the grid there.
    const mql = window.matchMedia?.(media.entryCards);
    read();
    mql?.addEventListener('change', read);
    window.addEventListener(CHANGE_EVENT, read);
    window.addEventListener('storage', onStorage);
    return () => {
      mql?.removeEventListener('change', read);
      window.removeEventListener(CHANGE_EVENT, read);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return layout;
}

export const ENTRY_LAYOUT_BOOT_SCRIPT = `(function(){try{var v=localStorage.getItem(${JSON.stringify(
  ENTRY_LAYOUT_STORAGE_KEY,
)});if(v==='grid'||v==='cards')document.documentElement.setAttribute(${JSON.stringify(
  ENTRY_LAYOUT_ATTR,
)},v);}catch(e){}})();`;
