/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CafeTablesPage } from './CafeTablesPage';
import type { CafeQrSettings, CafeTable } from '../types/tables';

const api = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  regenerateQr: vi.fn(),
  shopQr: vi.fn(),
  regenerateShopQr: vi.fn(),
  uploadMenuLogo: vi.fn(),
  hasInvoiceLogo: vi.fn(),
  invoiceLogo: vi.fn(),
  getSettings: vi.fn(),
  saveSettings: vi.fn(),
}));
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('../api/cafe-tables.api', () => ({ cafeTablesApi: api }));
// tables.ts shares the poll interval with tableOrders.ts, whose api needs localStorage.
vi.mock('../api/cafe-table-orders.api', () => ({ cafeTableOrdersApi: {} }));
vi.mock('@inventory-platform/session', () => ({ useNotify: notify }));
const upload = vi.hoisted(() => ({ uploadPhoto: vi.fn(), photoBlob: vi.fn() }));
vi.mock('@inventory-platform/product/api', () => ({ shopMenuApi: upload }));
vi.mock('@inventory-platform/product', () => ({
  compressInvoiceImage: async (f: File) => f,
  pickedImageProblem: () => null,
}));
const printer = vi.hoisted(() => ({ print: vi.fn() }));
vi.mock('../lib/printTableQrs', () => ({ printTableQrs: printer.print }));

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
    api.list.mockResolvedValue([table('1', 'T1'), table('2', 'T2'), table('3', 'Garden')]);
    api.getSettings.mockResolvedValue(settings);
    api.shopQr.mockResolvedValue({ ...table('sq', 'Shop QR'), shopQr: true });
    api.hasInvoiceLogo.mockResolvedValue(false);
    api.create.mockImplementation(async ({ name }: { name: string }) => table(name, name));
    api.update.mockResolvedValue(table('1', 'T1'));
    api.saveSettings.mockImplementation(async (input: CafeQrSettings) => ({
      ...settings,
      ...input,
    }));
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  const tile = (name: string) => within(screen.getByRole('group', { name }));
  const menu = async (name: string, item: string) => {
    fireEvent.click(await screen.findByRole('button', { name: `More for ${name}` }));
    fireEvent.click(screen.getByRole('menuitem', { name: item }));
  };

  it('shows each table as a tile with its QR code, state and one Print button', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Tables · 3' })).toBeTruthy();
    const t1 = tile('T1');
    expect(t1.getByText('Taking phone orders')).toBeTruthy();
    fireEvent.click(t1.getByRole('button', { name: 'Print QR for T1' }));
    expect(printer.print).toHaveBeenCalledWith([expect.objectContaining({ id: '1' })], null);
    fireEvent.click(screen.getByRole('button', { name: 'Print all QR' }));
    expect(printer.print).toHaveBeenLastCalledWith(
      expect.arrayContaining([expect.anything()]),
      null,
    );
  });

  it('adds many tables in one go, numbered after the highest one', async () => {
    renderPage();
    await screen.findByText('Garden');
    fireEvent.click(screen.getByRole('button', { name: 'Add tables' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add tables' }));
    expect((dialog.getByLabelText('From') as HTMLInputElement).value).toBe('3');
    fireEvent.change(dialog.getByLabelText('To'), { target: { value: '5' } });
    expect(dialog.getByText('Adds 3 tables: T3, T4, T5')).toBeTruthy();
    fireEvent.click(dialog.getByRole('button', { name: 'Add 3 tables' }));
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('3 tables added'));
    expect(api.create.mock.calls.map(([input]) => input.name)).toEqual(['T3', 'T4', 'T5']);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('will not add names that are already tables', async () => {
    renderPage();
    await screen.findByText('Garden');
    fireEvent.click(screen.getByRole('button', { name: 'Add tables' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add tables' }));
    fireEvent.change(dialog.getByLabelText('From'), { target: { value: '1' } });
    expect(dialog.getByText('Already a table: T1, T2')).toBeTruthy();
    expect(dialog.getByRole('button', { name: /^Add/ })).toHaveProperty('disabled', true);
  });

  it('adds one table by name, and stops with the reason when the server refuses', async () => {
    api.create.mockRejectedValueOnce(new Error('A table with that name already exists'));
    renderPage();
    await screen.findByText('Garden');
    fireEvent.click(screen.getByRole('button', { name: 'Add tables' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Add tables' }));
    fireEvent.click(dialog.getByRole('button', { name: 'One table' }));
    fireEvent.change(dialog.getByLabelText('Table name'), { target: { value: ' Window ' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Add table' }));
    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledWith('Window: A table with that name already exists'),
    );
    expect(screen.getByRole('dialog', { name: 'Add tables' })).toBeTruthy();
    fireEvent.click(dialog.getByRole('button', { name: 'Add table' }));
    await waitFor(() => expect(notify.success).toHaveBeenCalledWith('Window added'));
  });

  it('edits the name and colour together, sending only what changed', async () => {
    api.list.mockResolvedValue([{ ...table('1', 'T1'), color: 'teal' }]);
    renderPage();
    await menu('T1', 'Edit name and colour');
    const dialog = within(await screen.findByRole('dialog', { name: 'Edit T1' }));
    expect(dialog.getByRole('radio', { name: 'Teal' }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(dialog.getByRole('radio', { name: 'Rose' }));
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('1', { color: 'rose' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    await menu('T1', 'Edit name and colour');
    const again = within(await screen.findByRole('dialog', { name: 'Edit T1' }));
    fireEvent.change(again.getByLabelText(/Table name/), { target: { value: 'Window 1' } });
    fireEvent.click(again.getByRole('button', { name: 'No colour' }));
    fireEvent.click(again.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(api.update).toHaveBeenLastCalledWith('1', { name: 'Window 1', color: '' }),
    );
  });

  it('stops and restarts phone orders from the menu', async () => {
    renderPage();
    await menu('T1', 'Stop phone orders');
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('1', { active: false }));
    expect(notify.success).toHaveBeenCalledWith('T1: phone orders stopped');
  });

  it('asks before making a new QR code or deleting', async () => {
    api.regenerateQr.mockResolvedValue(table('1', 'T1'));
    api.remove.mockResolvedValue(undefined);
    renderPage();
    await menu('T1', 'New QR code');
    expect(api.regenerateQr).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('button', { name: 'Make new code' }));
    await waitFor(() => expect(api.regenerateQr).toHaveBeenCalledWith('1'));
    await menu('Garden', 'Delete table');
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(api.remove).toHaveBeenCalledWith('3'));
  });

  it('sums the QR settings up in one line, and saves each change as it is made', async () => {
    renderPage();
    const head = await screen.findByRole('button', { name: /QR ordering/ });
    expect(head.textContent).toContain('Off: guests cannot order from their phone');
    fireEvent.click(head);
    fireEvent.click(screen.getByLabelText('Guests can order from their phone'));
    await waitFor(() =>
      expect(api.saveSettings).toHaveBeenCalledWith(expect.objectContaining({ enabled: true })),
    );
    expect(notify.success).toHaveBeenCalledWith('QR ordering is on');
    fireEvent.click(screen.getByLabelText('More than one guest can order at a table'));
    await waitFor(() =>
      expect(api.saveSettings).toHaveBeenLastCalledWith(
        expect.objectContaining({ multipleCustomersPerTable: false }),
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Before cooking' }));
    await waitFor(() =>
      expect(api.saveSettings).toHaveBeenLastCalledWith(
        expect.objectContaining({ paymentTiming: 'PAY_FIRST' }),
      ),
    );
    expect(head.textContent).toContain('On · Pay first · One guest a table · UPI hidden');
  });

  it('turns UPI on only once there is an id or a picture, and undoes a refused change', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /QR ordering/ }));
    fireEvent.click(screen.getByLabelText("Show my UPI on the guest's phone"));
    expect(screen.getByText('Add a UPI id or a scanner picture to show it.')).toBeTruthy();
    expect(api.saveSettings).not.toHaveBeenCalled();
    const id = screen.getByLabelText('UPI id');
    fireEvent.change(id, { target: { value: 'cafe@okaxis' } });
    fireEvent.blur(id);
    await waitFor(() =>
      expect(api.saveSettings).toHaveBeenCalledWith(
        expect.objectContaining({ showUpi: true, upiId: 'cafe@okaxis' }),
      ),
    );
    api.saveSettings.mockRejectedValueOnce(new Error('Server said no'));
    fireEvent.click(screen.getByLabelText('Guests can order from their phone'));
    await waitFor(() => expect(notify.error).toHaveBeenCalledWith('Server said no'));
    expect(
      (screen.getByLabelText('Guests can order from their phone') as HTMLInputElement).checked,
    ).toBe(false);
  });

  it('uploads a scanner picture and saves it', async () => {
    upload.uploadPhoto.mockResolvedValue({ photoKey: 'shops/s1/menu/dish-abc.png' });
    upload.photoBlob.mockResolvedValue(new Blob());
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /QR ordering/ }));
    fireEvent.click(screen.getByLabelText("Show my UPI on the guest's phone"));
    const file = new File(['x'], 'scanner.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('UPI scanner picture'), { target: { files: [file] } });
    await waitFor(() =>
      expect(api.saveSettings).toHaveBeenCalledWith(
        expect.objectContaining({ showUpi: true, upiQrPhotoKey: 'shops/s1/menu/dish-abc.png' }),
      ),
    );
    expect(notify.success).toHaveBeenCalledWith('Scanner picture saved');
  });

  describe('shop logo on the guest menu', () => {
    it('opens a picked logo in the edit dialog before anything is sent', async () => {
      renderPage();
      fireEvent.click(await screen.findByRole('button', { name: /QR ordering/ }));
      const file = new File(['x'], 'logo.png', { type: 'image/png' });
      fireEvent.change(screen.getByLabelText('Shop logo'), { target: { files: [file] } });
      expect(await screen.findByRole('dialog', { name: 'Edit logo' })).toBeTruthy();
      expect(api.uploadMenuLogo).not.toHaveBeenCalled();
    });

    it('copies the invoice logo to the menu in one tap', async () => {
      api.hasInvoiceLogo.mockResolvedValue(true);
      api.invoiceLogo.mockResolvedValue(new Blob(['png'], { type: 'image/png' }));
      api.uploadMenuLogo.mockResolvedValue({ photoKey: 'shops/s1/menu/dish-logo.png' });
      upload.photoBlob.mockResolvedValue(new Blob());
      renderPage();
      fireEvent.click(await screen.findByRole('button', { name: /QR ordering/ }));
      fireEvent.click(await screen.findByRole('button', { name: 'Use my invoice logo' }));
      await waitFor(() =>
        expect(api.saveSettings).toHaveBeenCalledWith(
          expect.objectContaining({ logoPhotoKey: 'shops/s1/menu/dish-logo.png' }),
        ),
      );
      expect(api.uploadMenuLogo).toHaveBeenCalledWith(expect.any(Blob), 'logo.png');
      expect(notify.success).toHaveBeenCalledWith('Invoice logo is on the menu');
    });

    it('removes the logo by saving it empty, and offers no copy without an invoice logo', async () => {
      api.getSettings.mockResolvedValue({
        ...settings,
        logoPhotoKey: 'shops/s1/menu/dish-logo.png',
      });
      upload.photoBlob.mockResolvedValue(new Blob());
      renderPage();
      fireEvent.click(await screen.findByRole('button', { name: /QR ordering/ }));
      expect(screen.queryByRole('button', { name: 'Use my invoice logo' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
      await waitFor(() =>
        expect(api.saveSettings).toHaveBeenCalledWith(
          expect.objectContaining({ logoPhotoKey: '' }),
        ),
      );
    });
  });

  it('offers Any time beside After eating and Before cooking', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /QR ordering/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Any time' }));
    await waitFor(() =>
      expect(api.saveSettings).toHaveBeenLastCalledWith(
        expect.objectContaining({ paymentTiming: 'PAY_ANY' }),
      ),
    );
    expect(screen.getByText(/Guests can pay before or after eating/)).toBeTruthy();
  });

  it('closes Add tables on Esc', async () => {
    renderPage();
    await screen.findByText('Garden');
    fireEvent.click(screen.getByRole('button', { name: 'Add tables' }));
    await screen.findByRole('dialog', { name: 'Add tables' });
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  describe('Shop QR', () => {
    it('shows the Shop QR above the tables with Print, and keeps it out of the tables', async () => {
      renderPage();
      const card = within(await screen.findByRole('group', { name: 'Shop QR' }));
      expect(card.getByText('Shop QR')).toBeTruthy();
      expect(card.getByText('Taking phone orders')).toBeTruthy();
      fireEvent.click(card.getByRole('button', { name: 'Print the Shop QR' }));
      expect(printer.print).toHaveBeenCalledWith([expect.objectContaining({ id: 'sq' })], null);
    });

    it('stops phone orders on the Shop QR and makes a new code after a question', async () => {
      api.regenerateShopQr.mockResolvedValue({ ...table('sq', 'Shop QR'), shopQr: true });
      renderPage();
      await menu('the Shop QR', 'Stop phone orders');
      await waitFor(() => expect(api.update).toHaveBeenCalledWith('sq', { active: false }));

      await menu('the Shop QR', 'New QR code');
      fireEvent.click(screen.getByRole('button', { name: 'Make new code' }));
      await waitFor(() => expect(api.regenerateShopQr).toHaveBeenCalled());
    });
  });
});
