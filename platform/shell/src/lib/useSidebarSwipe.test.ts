import { describe, expect, it } from 'vitest';
import { decideSwipe } from './useSidebarSwipe';

const base = { startX: 5, dx: 100, dy: 4, open: false, startedInSidebar: false };

describe('decideSwipe', () => {
  it('opens on a rightward swipe from the left edge', () => {
    expect(decideSwipe(base)).toBe('open');
  });
  it('ignores a rightward swipe that starts away from the edge (table scrolling)', () => {
    expect(decideSwipe({ ...base, startX: 120 })).toBeNull();
  });
  it('ignores short moves and mostly vertical moves', () => {
    expect(decideSwipe({ ...base, dx: 30 })).toBeNull();
    expect(decideSwipe({ ...base, dx: 70, dy: 80 })).toBeNull();
  });
  it('closes on a leftward swipe that started on the sidebar', () => {
    expect(decideSwipe({ startX: 150, dx: -100, dy: 3, open: true, startedInSidebar: true })).toBe(
      'close',
    );
  });
  it('does not close from a swipe on the page content', () => {
    expect(
      decideSwipe({ startX: 150, dx: -100, dy: 3, open: true, startedInSidebar: false }),
    ).toBeNull();
  });
  it('does not open when already open, nor close when closed', () => {
    expect(decideSwipe({ ...base, open: true })).toBeNull();
    expect(
      decideSwipe({ startX: 150, dx: -100, dy: 0, open: false, startedInSidebar: true }),
    ).toBeNull();
  });
});
