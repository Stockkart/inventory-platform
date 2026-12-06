import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { PlanLockedScreen } from './PlanLockedScreen';

// This jsdom has no Web Storage; the api client (imported through the plan helpers) reads
// localStorage on import.
vi.hoisted(() => {
  const data = new Map<string, string>();
  const memory: Storage = {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k: string) => data.get(k) ?? null,
    key: (i: number) => [...data.keys()][i] ?? null,
    removeItem: (k: string) => void data.delete(k),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
  };
  Object.defineProperty(globalThis, 'localStorage', { value: memory, configurable: true });
});

function CurrentUrl() {
  const location = useLocation();
  return <output data-testid="url">{`${location.pathname}${location.search}`}</output>;
}

function renderAt(feature: string) {
  render(
    <MemoryRouter initialEntries={['/dashboard/accounting']}>
      <Routes>
        <Route path="/dashboard/accounting" element={<PlanLockedScreen feature={feature} />} />
        <Route path="/dashboard/plan-status" element={<CurrentUrl />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('PlanLockedScreen', () => {
  it('names the feature from the plan wording', () => {
    renderAt('ACCOUNTING');
    expect(screen.getByRole('heading', { name: 'Upgrade to unlock' })).toBeTruthy();
    expect(screen.getByText('Accounting (journal, ledgers, reports)')).toBeTruthy();
  });

  it('opens My Plan with the feature highlighted', () => {
    renderAt('BARCODE_GENERATOR');
    fireEvent.click(screen.getByRole('button', { name: 'Upgrade plan' }));
    expect(screen.getByTestId('url').textContent).toBe(
      '/dashboard/plan-status?locked=BARCODE_GENERATOR',
    );
  });

  it('falls back to the raw key for a feature this build does not know', () => {
    renderAt('NEW_FEATURE');
    expect(screen.getByText('NEW_FEATURE')).toBeTruthy();
  });
});
