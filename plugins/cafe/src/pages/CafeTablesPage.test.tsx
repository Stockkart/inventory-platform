/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CafeTablesPage } from './CafeTablesPage';
import type { CafeQrSettings, CafeTable } from '../types/tables';

const api = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  regenerateQr: vi.fn(),
  getSettings: vi.fn(),
  saveSettings: vi.fn(),
}));
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../api/cafe-tables.api', () => ({ cafeTablesApi: api }));
// tables.ts shares the poll interval with tableOrders.ts, whose api needs localStorage.
vi.mock('../api/cafe-table-orders.api', () => ({ cafeTableOrdersApi: {} }));
vi.mock('@inventory-platform/session', () => ({ useNotify: notify }));

const table = (id: string, name: string): CafeTable => ({
  id,
  name,
  active: true,
  sortOrder: 0,
  qrToken: `tok-${id}`,
  orderUrl: `https://app.example.in/t/tok-${id}`,
  createdAt: '',
  updatedAt: '',
});

const settings: CafeQrSettings = {
  enabled: false,
  paymentTiming: 'PAY_LAST',
  showUpi: false,
  upiId: null,
  upiQrImageUrl: null,
  updatedAt: null,
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <CafeTablesPage />
    </QueryClientProvider>,
  );
}

describe('CafeTablesPage', () => {
  beforeEach(() => {
    api.list.mockResolvedValue([table('1', 'Table 1'), table('2', 'Garden')]);
    api.getSettings.mockResolvedValue(settings);
    api.create.mockResolvedValue(table('3', 'Counter'));
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('lists the shop tables', async () => {
    renderPage();
    expect(await screen.findByText('Garden')).toBeTruthy();
    expect(screen.getByText('Table 1')).toBeTruthy();
  });

  it('adds a table by name and says so', async () => {
    renderPage();
    await screen.findByText('Garden');
    fireEvent.change(screen.getByLabelText('New table name'), { target: { value: ' Counter ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add table' }));
    await waitFor(() => expect(api.create).toHaveBeenCalledWith({ name: 'Counter' }));
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('Table added'));
  });

  it('keeps Add table off until a name is typed', async () => {
    renderPage();
    await screen.findByText('Garden');
    expect((screen.getByRole('button', { name: 'Add table' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it('shows the server error when the add fails', async () => {
    api.create.mockRejectedValue(new Error('A table with that name already exists'));
    renderPage();
    await screen.findByText('Garden');
    fireEvent.change(screen.getByLabelText('New table name'), { target: { value: 'Garden' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add table' }));
    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledWith('A table with that name already exists'),
    );
  });

  it("saves a table's own colour, and goes back to the app's", async () => {
    api.list.mockResolvedValue([{ ...table('1', 'Table 1'), color: 'teal' }]);
    api.update.mockResolvedValue(table('1', 'Table 1'));
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Colour for Table 1' }));
    expect(screen.getByRole('radio', { name: 'Teal' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('radio', { name: 'Rose' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('1', { color: 'rose' }));
    await waitFor(() => expect(screen.queryByRole('radio', { name: 'Rose' })).toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'Colour for Table 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Same as the app' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('1', { color: '' }));
  });

  it('saves the QR ordering settings as edited', async () => {
    api.saveSettings.mockResolvedValue({ ...settings, enabled: true });
    renderPage();
    await screen.findByText('Garden');
    fireEvent.click(screen.getByLabelText('Guests can order from their phone'));
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));
    await waitFor(() =>
      expect(api.saveSettings).toHaveBeenCalledWith(expect.objectContaining({ enabled: true })),
    );
  });

  it('allows several customers per table unless the shop switches it off', async () => {
    api.saveSettings.mockResolvedValue({ ...settings, multipleCustomersPerTable: false });
    renderPage();
    const toggle = (await screen.findByLabelText(
      'Allow orders from more than one customer at the same table',
    )) as HTMLInputElement;
    expect(toggle.checked).toBe(true);
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }));
    await waitFor(() =>
      expect(api.saveSettings).toHaveBeenCalledWith(
        expect.objectContaining({ multipleCustomersPerTable: false }),
      ),
    );
  });
});
