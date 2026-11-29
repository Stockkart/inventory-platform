// Feature: themes: provider (R2), header theme menu (R3, R4).
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeMenu } from './ThemeMenu';
import { ThemeProvider, useTheme } from './ThemeProvider';
import { THEME_ACCENT_KEY, THEME_MODE_KEY, themeScope } from './themeStorage';

/** A matchMedia stand-in whose dark preference the test can flip. */
function installMatchMedia(initialDark: boolean) {
  let dark = initialDark;
  const listeners = new Set<() => void>();
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      get matches() {
        return dark;
      },
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    })),
  );
  return {
    setDark(next: boolean) {
      dark = next;
      listeners.forEach((fn) => fn());
    },
  };
}

const root = () => document.documentElement;

function Probe() {
  const { theme, mode, accent } = useTheme();
  return <output aria-label="state">{`${theme} ${mode} ${accent}`}</output>;
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  root().removeAttribute('data-theme');
  root().removeAttribute('data-accent');
});

describe('ThemeProvider', () => {
  it('loads the saved choice and writes it onto <html>', () => {
    installMatchMedia(false);
    localStorage.setItem(THEME_MODE_KEY, 'dark');
    localStorage.setItem(THEME_ACCENT_KEY, 'teal');
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('state')).toHaveTextContent('dark dark teal');
    expect(root().getAttribute('data-theme')).toBe('dark');
    expect(root().getAttribute('data-accent')).toBe('teal');
  });

  it('in System mode follows the device without a reload (R2.1)', () => {
    const media = installMatchMedia(false);
    localStorage.setItem(THEME_MODE_KEY, 'system');
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(root().getAttribute('data-theme')).toBe('light');
    act(() => media.setDark(true));
    expect(root().getAttribute('data-theme')).toBe('dark');
    expect(screen.getByLabelText('state')).toHaveTextContent('dark system navy');
  });

  it('follows a choice made in another tab (R2.3)', () => {
    installMatchMedia(false);
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    act(() => {
      localStorage.setItem(THEME_MODE_KEY, 'dark');
      localStorage.setItem(THEME_ACCENT_KEY, 'amber');
      window.dispatchEvent(new StorageEvent('storage', { key: THEME_ACCENT_KEY }));
    });
    expect(screen.getByLabelText('state')).toHaveTextContent('dark dark amber');
    expect(root().getAttribute('data-accent')).toBe('amber');
  });

  it('starts on Dark / Navy and keeps a choice per user + shop', () => {
    installMatchMedia(false);
    const ravi = themeScope('ravi', 'shop-a');
    const raviOther = themeScope('ravi', 'shop-b');
    function Pick() {
      const { setMode, setAccent } = useTheme();
      return (
        <button
          type="button"
          onClick={() => {
            setMode('light');
            setAccent('teal');
          }}
        >
          Pick light teal
        </button>
      );
    }
    const { rerender } = render(
      <ThemeProvider scope={ravi}>
        <Probe />
        <Pick />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('state')).toHaveTextContent('dark dark navy');
    act(() => screen.getByRole('button', { name: 'Pick light teal' }).click());
    expect(screen.getByLabelText('state')).toHaveTextContent('light light teal');

    // Same person, other shop: nothing chosen there yet.
    rerender(
      <ThemeProvider scope={raviOther}>
        <Probe />
        <Pick />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('state')).toHaveTextContent('dark dark navy');
    expect(root().getAttribute('data-theme')).toBe('dark');

    // Signed out: the device-wide choice (untouched by the picks above).
    rerender(
      <ThemeProvider scope={null}>
        <Probe />
        <Pick />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('state')).toHaveTextContent('dark dark navy');
    expect(localStorage.getItem(THEME_MODE_KEY)).toBeNull();

    // Back in the first shop: the earlier pick is still there.
    rerender(
      <ThemeProvider scope={ravi}>
        <Probe />
        <Pick />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('state')).toHaveTextContent('light light teal');
    expect(root().getAttribute('data-accent')).toBe('teal');
  });

  it('does not save picks when Storybook fixes the theme', () => {
    installMatchMedia(false);
    render(
      <ThemeProvider defaultMode="dark" defaultAccent="rose">
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByLabelText('state')).toHaveTextContent('dark dark rose');
    expect(localStorage.getItem(THEME_MODE_KEY)).toBeNull();
  });
});

describe('ThemeMenu', () => {
  function renderMenu() {
    installMatchMedia(false);
    render(
      <ThemeProvider>
        <ThemeMenu />
        <Probe />
        <button type="button">Elsewhere</button>
      </ThemeProvider>,
    );
    return userEvent.setup();
  }

  it('names the current mode and accent', () => {
    renderMenu();
    expect(screen.getByRole('button', { name: 'Theme: Dark, Navy' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('applies picks at once, saves them, and stays open (R3.3, R3.4, R4.3)', async () => {
    const user = renderMenu();
    await user.click(screen.getByRole('button', { name: /^Theme:/ }));
    const panel = screen.getByRole('dialog', { name: 'Theme' });
    expect(panel).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Light' }));
    await user.click(screen.getByRole('radio', { name: 'Indigo' }));

    expect(screen.getByRole('dialog', { name: 'Theme' })).toBeInTheDocument();
    expect(screen.getByLabelText('state')).toHaveTextContent('light light indigo');
    expect(root().getAttribute('data-accent')).toBe('indigo');
    expect(localStorage.getItem(THEME_MODE_KEY)).toBe('light');
    expect(localStorage.getItem(THEME_ACCENT_KEY)).toBe('indigo');
    expect(screen.getByRole('radio', { name: 'Indigo' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('button', { name: 'Theme: Light, Indigo' })).toBeInTheDocument();
  });

  it('moves between accents with the arrow keys (R4.4)', async () => {
    const user = renderMenu();
    await user.click(screen.getByRole('button', { name: /^Theme:/ }));
    screen.getByRole('radio', { name: 'Navy' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('radio', { name: 'Teal' })).toHaveFocus();
    expect(screen.getByLabelText('state')).toHaveTextContent('dark dark teal');
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(screen.getByRole('radio', { name: 'Amber' })).toHaveFocus();
  });

  it('closes on Escape and returns focus to the button', async () => {
    const user = renderMenu();
    const trigger = screen.getByRole('button', { name: /^Theme:/ });
    await user.click(trigger);
    // Focus starts on the current mode.
    expect(screen.getByRole('button', { name: 'Dark' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('closes on an outside click and on the button again', async () => {
    const user = renderMenu();
    const trigger = screen.getByRole('button', { name: /^Theme:/ });
    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(trigger);
    await user.click(trigger);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
