import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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

  it('forwards extra DOM props to the wrapper', () => {
    render(<StickyActionBar data-guide="save-mark">Save</StickyActionBar>);
    expect(document.querySelector('[data-guide="save-mark"]')?.textContent).toBe('Save');
  });

  it('lifts above the shell footer via its height variable', () => {
    const css = readFileSync(resolve(__dirname, 'StickyActionBar.module.css'), 'utf8');
    const shell = readFileSync(resolve(__dirname, 'AppShell.module.css'), 'utf8');
    expect(css).toContain('var(--sk-shell-footer-height, 0px)');
    expect(shell).toMatch(/\.mainColumnWithFooter \{[^}]*--sk-shell-footer-height: 2\.5rem/);
    expect(shell).toMatch(
      /max-width: 767\.98px\)[\s\S]*\.mainColumnWithFooter \{\s*--sk-shell-footer-height: 0px/,
    );
  });

  it('sets keyboard inset while mounted', () => {
    const { unmount } = render(<StickyActionBar>Save</StickyActionBar>);
    expect(read()).toBe('400px');
    unmount();
    expect(read()).toBe('');
  });
});
