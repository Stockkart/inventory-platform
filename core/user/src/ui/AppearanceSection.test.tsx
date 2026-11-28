// Feature: themes, R5: Appearance tab and header menu show and set the same choice.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeMenu, ThemeProvider } from '@inventory-platform/ui-kit';
import { AppearanceSection } from './AppearanceSection';

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderBoth() {
  render(
    <ThemeProvider>
      <ThemeMenu />
      <AppearanceSection />
    </ThemeProvider>,
  );
  return userEvent.setup();
}

describe('AppearanceSection', () => {
  it('shows the current mode and accent, and says it is saved on this device', () => {
    renderBoth();
    expect(screen.getByRole('radio', { name: 'System' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radio', { name: 'Navy' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText(/saved on this device only/i)).toBeInTheDocument();
  });

  it('applies a pick everywhere and the header menu agrees (R5.4)', async () => {
    const user = renderBoth();
    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    await user.click(screen.getByRole('radio', { name: 'Rose' }));

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-accent')).toBe('rose');
    expect(screen.getByRole('button', { name: 'Theme: Dark, Rose' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Theme: Dark, Rose' }));
    const menuRose = screen
      .getAllByRole('radio', { name: 'Rose' })
      .filter((radio) => radio.getAttribute('aria-checked') === 'true');
    expect(menuRose).toHaveLength(2);
  });

  it('shows a preview built from real components', () => {
    renderBoth();
    expect(screen.getByRole('button', { name: 'New bill' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View details' })).toBeInTheDocument();
    expect(screen.getByText('Owner')).toBeInTheDocument();
  });
});
