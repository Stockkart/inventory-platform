import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { StickyActionBar } from './StickyActionBar';

const PROP = '--sk-keyboard-inset';
const read = () => document.documentElement.style.getPropertyValue(PROP);

describe('StickyActionBar', () => {
  beforeEach(() => {
    document.documentElement.style.removeProperty(PROP);
    const vv = Object.assign(new EventTarget(), { height: 400, offsetTop: 0 });
    Object.defineProperty(window, 'visualViewport', { value: vv, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
  });
  afterEach(() => {
    Object.defineProperty(window, 'visualViewport', { value: undefined, configurable: true });
  });

  it('renders children', () => {
    render(<StickyActionBar>Save</StickyActionBar>);
    expect(screen.getByText('Save')).toBeTruthy();
  });

  it('sets keyboard inset while mounted', () => {
    const { unmount } = render(<StickyActionBar>Save</StickyActionBar>);
    expect(read()).toBe('400px');
    unmount();
    expect(read()).toBe('');
  });
});
