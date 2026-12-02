// Adding several holidays by hand in one go, saved through the bulk endpoint.
import type { ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@inventory-platform/session';
import { AddHolidaysModal, holidayRowProblems } from './AddHolidaysModal';

const settingsApi = vi.hoisted(() => ({ bulkCreateHolidays: vi.fn() }));
vi.mock('../api/settings.api', () => ({ hrSettingsApi: settingsApi }));

function renderWith(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

beforeEach(() => useAuthStore.setState({ user: { shopId: 'shop-1' } } as never));
afterEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ user: null } as never);
});

describe('holidayRowProblems', () => {
  it('ignores empty rows and flags bad dates, missing names and repeated dates', () => {
    const p = holidayRowProblems(
      [
        { key: 1, date: '2026-01-26', name: 'Republic Day' },
        { key: 2, date: '', name: '' },
        { key: 3, date: '2026-01-26', name: 'Again' },
        { key: 4, date: '2026-08-15', name: '  ' },
        { key: 5, date: '', name: 'No date' },
        { key: 6, date: '1999-12-31', name: 'Old' },
      ].map((r) => ({ ...r, touched: true })),
    );
    expect(p.get(1)).toBeUndefined();
    expect(p.get(2)).toBeUndefined();
    expect(p.get(3)).toEqual({ field: 'date', message: 'This date is already in the list' });
    expect(p.get(4)?.field).toBe('name');
    expect(p.get(5)?.message).toBe('Pick a date');
    expect(p.get(6)?.message).toMatch(/2000 and 2100/);
    // A row the user never typed in (a fresh "Add another") is ignored.
    expect(holidayRowProblems([{ key: 7, date: '2026-01-27', name: '' }]).size).toBe(0);
  });
});

describe('AddHolidaysModal', () => {
  it('adds several rows, the next one starting the day after, and saves them together', async () => {
    settingsApi.bulkCreateHolidays.mockResolvedValue({ added: 1, skipped: 1 });
    const onClose = vi.fn();
    const onAdded = vi.fn();
    renderWith(<AddHolidaysModal open year={2026} onClose={onClose} onAdded={onAdded} />);

    const firstDate = screen.getByLabelText('Date 1');
    await userEvent.clear(firstDate);
    await userEvent.type(firstDate, '2026-11-08');
    await userEvent.type(screen.getByLabelText('Holiday name 1'), 'Diwali');
    await userEvent.click(screen.getByRole('button', { name: 'Add another' }));
    expect(screen.getByLabelText('Date 2')).toHaveValue('2026-11-09');
    await userEvent.type(screen.getByLabelText('Holiday name 2'), 'Govardhan Puja');
    // A spare empty row is ignored.
    await userEvent.click(screen.getByRole('button', { name: 'Add another' }));

    await userEvent.click(screen.getByRole('button', { name: 'Add 2 holidays' }));
    await waitFor(() =>
      expect(settingsApi.bulkCreateHolidays).toHaveBeenCalledWith([
        { date: '2026-11-08', name: 'Diwali' },
        { date: '2026-11-09', name: 'Govardhan Puja' },
      ]),
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(onAdded).toHaveBeenCalledWith(2026);
  });

  it('shows the problem under the row and sends nothing', async () => {
    renderWith(<AddHolidaysModal open year={2026} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add holiday' }));
    expect(await screen.findByText('Enter a name')).toBeInTheDocument();
    expect(screen.getByText('Please fix the highlighted rows.')).toBeInTheDocument();
    expect(settingsApi.bulkCreateHolidays).not.toHaveBeenCalled();
  });

  it('removes a row, but never the last one', async () => {
    renderWith(<AddHolidaysModal open year={2026} onClose={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Remove row 1' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Add another' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove row 2' }));
    expect(screen.queryByLabelText('Date 2')).toBeNull();
  });
});
