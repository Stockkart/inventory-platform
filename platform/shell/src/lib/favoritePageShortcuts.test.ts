import type { DashboardNavRow } from '@inventory-platform/routing';
import { describe, expect, it, vi } from 'vitest';
import {
  addOrUpdateFavoritePageShortcut,
  keepHiddenFavorites,
  loadFavoritePageShortcuts,
  removeFavoritePageShortcut,
  saveFavoritePageShortcuts,
  visibleFavoriteShortcuts,
} from './favoritePageShortcuts';
import type { FavoritePageShortcut } from './favoritePageShortcuts';

function row(path: string, label: string): DashboardNavRow {
  return { path, label, groupLabel: 'Group' } as DashboardNavRow;
}

const saved: FavoritePageShortcut[] = [
  { id: '1', path: '/dashboard/access', label: 'Old name', binding: { kind: 'fn', fn: 'F2' } },
  {
    id: '2',
    path: '/dashboard/accounting',
    label: 'Accounting',
    binding: { kind: 'chord', mod: false, alt: true, shift: false, key: 'g' },
  },
];

describe('visibleFavoriteShortcuts', () => {
  it('hides favourites whose page is not in the menu yet, without changing the saved list', () => {
    const shown = visibleFavoriteShortcuts(saved, [row('/dashboard/access', 'Access control')]);
    expect(shown).toEqual([{ ...saved[0], label: 'Access control' }]);
    expect(saved).toHaveLength(2);
  });

  it('shows them all again once the menu has loaded', () => {
    const shown = visibleFavoriteShortcuts(saved, [
      row('/dashboard/access', 'Access control'),
      row('/dashboard/accounting', 'Accounting'),
    ]);
    expect(shown.map((s) => s.id)).toEqual(['1', '2']);
  });
});

describe('keepHiddenFavorites', () => {
  const [shownFav, hiddenFav] = saved;
  const shown = [{ ...shownFav, label: 'Access control' }];
  const add = (fn: string) => {
    const result = addOrUpdateFavoritePageShortcut(shown, '/dashboard/hr/leave', 'Leave', {
      kind: 'fn',
      fn,
    });
    if (!result.ok) throw new Error(result.message);
    return result.next;
  };

  it('keeps a hidden favourite, with its own label, when one is added', () => {
    const next = keepHiddenFavorites(saved, shown, add('F9'));
    expect(next.map((f) => [f.path, f.label])).toEqual([
      ['/dashboard/access', 'Access control'],
      ['/dashboard/hr/leave', 'Leave'],
      ['/dashboard/accounting', 'Accounting'],
    ]);
  });

  it('keeps it when a shown one is removed, and does not bring the removed one back', () => {
    const next = keepHiddenFavorites(saved, shown, removeFavoritePageShortcut(shown, shownFav.id));
    expect(next).toEqual([hiddenFav]);
  });

  it('drops a hidden favourite whose key was just given to a shown page', () => {
    const f7 = { ...hiddenFav, binding: { kind: 'fn' as const, fn: 'F7' } };
    const next = keepHiddenFavorites([shownFav, f7], shown, add('F7'));
    expect(next.map((f) => f.path)).toEqual(['/dashboard/access', '/dashboard/hr/leave']);
  });

  it('saves them all, also when shown and hidden together pass the limit of one window', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
    const many = Array.from({ length: 30 }, (_, i) => ({ ...hiddenFav, id: `${i}` }));
    saveFavoritePageShortcuts(many);
    expect(loadFavoritePageShortcuts()).toHaveLength(30);
    vi.unstubAllGlobals();
  });
});
