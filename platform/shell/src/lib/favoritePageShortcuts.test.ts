import type { DashboardNavRow } from '@inventory-platform/routing';
import { describe, expect, it } from 'vitest';
import { visibleFavoriteShortcuts } from './favoritePageShortcuts';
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
