/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { BarcodesPage } from './BarcodesPage';
import type { BarcodePoolItem } from '../model/types';

// jsdom here has no localStorage and the api client reads it on import.
vi.hoisted(() => {
  const store: Record<string, string> = {};
  globalThis.localStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
    removeItem: (k: string) => void delete store[k],
  } as Storage;
});

const api = vi.hoisted(() => ({
  list: vi.fn(),
  generate: vi.fn(),
  attach: vi.fn(),
  deleteCodes: vi.fn(),
  requestDelete: vi.fn(),
  rejectDelete: vi.fn(),
}));
vi.mock('../api/barcodes.api', () => ({ barcodesApi: api }));
vi.mock('../api/product.api', () => ({
  productApi: { suggest: vi.fn(), searchSuggestions: vi.fn() },
}));
vi.mock('../ui/PrintBarcodeLabelsModal', () => ({ PrintBarcodeLabelsModal: () => null }));
vi.mock('@inventory-platform/routing', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  usePageGuide: () => undefined,
}));
const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
const session = vi.hoisted(() => ({ owner: true, loaded: true }));
vi.mock('@inventory-platform/session', () => ({
  useNotify: notify,
  useAuthStore: () => ({ user: { shopId: 's1' } }),
  useShopAccessStore: (select: (state: unknown) => unknown) =>
    select({ byShopId: session.loaded ? { s1: { owner: session.owner } } : {} }),
}));

function row(overrides: Partial<BarcodePoolItem>): BarcodePoolItem {
  return {
    id: overrides.code ?? 'id',
    code: 'SK1',
    status: 'UNUSED',
    source: 'GENERATED',
    labelName: null,
    labelCompany: null,
    ...overrides,
  };
}

const UNUSED = row({ code: 'SK-UNUSED' });
const ATTACHED = row({ code: 'SK-ATTACHED', status: 'ATTACHED', labelName: 'MEDAL 2ND' });
const ASKED = row({
  code: 'SK-ASKED',
  deleteRequestedAt: '2026-12-21T10:00:00Z',
  deleteRequestedByName: 'Ravi',
});
const EXISTING = row({
  id: null,
  code: '8901234567890',
  status: 'ATTACHED',
  source: 'EXISTING',
  labelName: 'ZANDU BALM',
  productCount: 2,
});

async function rowOf(code: string): Promise<HTMLElement> {
  const cell = await screen.findByText(code);
  const found = cell.closest('tr');
  if (!(found instanceof HTMLElement)) throw new Error(`no row for ${code}`);
  return found;
}

function pick(label: string, option: string) {
  fireEvent.click(screen.getByLabelText(label));
  fireEvent.click(screen.getByRole('option', { name: option }));
}

beforeEach(() => {
  session.owner = true;
  session.loaded = true;
  Object.values(api).forEach((fn) => fn.mockReset());
  notify.success.mockReset();
  notify.error.mockReset();
  notify.info.mockReset();
  api.list.mockImplementation(async (params: { source?: string }) =>
    params.source === 'EXISTING' ? [EXISTING] : [UNUSED, ATTACHED, ASKED],
  );
  api.deleteCodes.mockResolvedValue({ deleted: 1, skipped: 0 });
  api.requestDelete.mockResolvedValue({ requested: 1 });
  api.rejectDelete.mockResolvedValue({ requested: 1 });
});

afterEach(() => cleanup());

describe('BarcodesPage layout', () => {
  async function renderPage() {
    api.list.mockResolvedValue([
      {
        id: 'b1',
        code: 'SK0001',
        status: 'UNUSED',
        labelName: 'Paracetamol',
        labelCompany: 'Acme',
        batchId: 'Shelf A',
      },
    ]);
    const view = render(<BarcodesPage />);
    await screen.findByText('SK0001');
    return view;
  }

  it('labels pool cells with their column header', async () => {
    const { container } = await renderPage();
    const headers = Array.from(container.querySelectorAll('thead th')).map((th) => th.textContent);
    const labels = Array.from(container.querySelectorAll('tbody td')).map((td) =>
      td.getAttribute('data-label'),
    );
    // The select and action columns have no header text, so their cells carry no label.
    expect(labels).toEqual([null, ...headers.slice(1, 5), null]);
    expect(container.querySelector('table')?.className).toMatch(/tableCardsEntry/);
  });

  it('sets no inline style on the controls it renders', async () => {
    const { container } = await renderPage();
    expect(container.querySelectorAll('[style]')).toHaveLength(0);
  });

  it('shows the Generate button', async () => {
    await renderPage();
    expect(screen.getByRole('button', { name: /Generate/ })).toBeTruthy();
    await waitFor(() => expect(api.list).toHaveBeenCalled());
  });
});

describe('BarcodesPage', () => {
  it('offersNoDeleteActionUntilShopAccessHasLoaded', async () => {
    session.loaded = false;
    render(<BarcodesPage />);
    const unused = within(await rowOf('SK-UNUSED'));

    expect(unused.queryByRole('button', { name: 'Delete' })).toBeNull();
    expect(unused.queryByRole('button', { name: 'Request delete' })).toBeNull();
  });

  it('switchingTypeClearsTheSelection', async () => {
    render(<BarcodesPage />);
    fireEvent.click(within(await rowOf('SK-UNUSED')).getByRole('checkbox'));
    expect(screen.getByRole('button', { name: 'Print selected (1)' })).toBeTruthy();

    pick('Type', 'Existing');

    await rowOf('8901234567890');
    expect(screen.getByRole('button', { name: 'Print selected (0)' })).toBeTruthy();
  });

  it('typeFilterDefaultsToGeneratedAndSendsSource', async () => {
    render(<BarcodesPage />);
    await rowOf('SK-UNUSED');
    expect(api.list).toHaveBeenLastCalledWith(expect.objectContaining({ source: 'GENERATED' }));

    pick('Type', 'Existing');

    await rowOf('8901234567890');
    expect(api.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: 'EXISTING', status: undefined }),
    );
  });

  it('existingRowShowsTagAndStickerCountButNoAttachOrDelete', async () => {
    render(<BarcodesPage />);
    await rowOf('SK-UNUSED');
    pick('Type', 'Existing');

    const existing = within(await rowOf('8901234567890'));
    expect(existing.getByText('Existing')).toBeTruthy();
    expect(existing.getByText('Prints 2 stickers')).toBeTruthy();
    expect(existing.getByRole('button', { name: 'Print' })).toBeTruthy();
    expect(existing.queryByRole('button', { name: 'Attach' })).toBeNull();
    expect(existing.queryByRole('button', { name: 'Delete' })).toBeNull();
  });

  it('ownerDeletesAnUnusedRowAfterConfirming', async () => {
    render(<BarcodesPage />);
    fireEvent.click(within(await rowOf('SK-UNUSED')).getByRole('button', { name: 'Delete' }));

    expect(
      screen.getByText(
        'Permanently delete 1 unused barcode(s)? Stickers already printed for these codes will no longer be recognised. This cannot be undone.',
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Delete permanently' }));

    await waitFor(() => expect(api.deleteCodes).toHaveBeenCalledWith(['SK-UNUSED']));
    await waitFor(() => expect(api.list).toHaveBeenCalledTimes(2));
    expect(within(await rowOf('SK-ATTACHED')).queryByRole('button', { name: 'Delete' })).toBeNull();
  });

  it('deleteSelectedCountsOnlyVisibleSelectedUnusedCodes', async () => {
    render(<BarcodesPage />);
    for (const code of ['SK-UNUSED', 'SK-ATTACHED', 'SK-ASKED']) {
      fireEvent.click(within(await rowOf(code)).getByRole('checkbox'));
    }
    expect(screen.getByRole('button', { name: 'Delete selected (2)' })).toBeTruthy();

    pick('Type', 'Existing');
    await rowOf('8901234567890');
    expect(screen.queryByRole('button', { name: /Delete selected/ })).toBeNull();
  });

  it('skippedCodesAreReported', async () => {
    api.deleteCodes.mockResolvedValue({ deleted: 0, skipped: 1 });
    render(<BarcodesPage />);
    fireEvent.click(within(await rowOf('SK-UNUSED')).getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete permanently' }));

    await waitFor(() =>
      expect(notify.error).toHaveBeenCalledWith(
        '1 code was attached or already gone and was not deleted',
      ),
    );
  });

  it('ownerRejectsARequest', async () => {
    render(<BarcodesPage />);
    const asked = within(await rowOf('SK-ASKED'));
    expect(asked.getByText('Delete requested')).toBeTruthy();
    expect(asked.getByText('Requested by Ravi')).toBeTruthy();

    fireEvent.click(asked.getByRole('button', { name: 'Reject' }));

    await waitFor(() => expect(api.rejectDelete).toHaveBeenCalledWith(['SK-ASKED']));
  });

  it('askingAgainForACodeAlreadyWaitingSaysSo', async () => {
    session.owner = false;
    api.requestDelete.mockResolvedValue({ requested: 0 });
    render(<BarcodesPage />);
    fireEvent.click(
      within(await rowOf('SK-UNUSED')).getByRole('button', { name: 'Request delete' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));

    await waitFor(() =>
      expect(notify.info).toHaveBeenCalledWith(
        'Already waiting for the owner, or no longer unused',
      ),
    );
    expect(notify.success).not.toHaveBeenCalled();
  });

  it('cashierSendsADeleteRequestInsteadOfDeleting', async () => {
    session.owner = false;
    render(<BarcodesPage />);
    const unused = within(await rowOf('SK-UNUSED'));
    expect(unused.queryByRole('button', { name: 'Delete' })).toBeNull();
    expect(within(await rowOf('SK-ASKED')).queryByRole('button', { name: 'Reject' })).toBeNull();

    fireEvent.click(unused.getByRole('button', { name: 'Request delete' }));
    expect(screen.getByText('Send 1 barcode(s) to the owner for deletion?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Send request' }));

    await waitFor(() => expect(api.requestDelete).toHaveBeenCalledWith(['SK-UNUSED']));
    expect(api.deleteCodes).not.toHaveBeenCalled();
  });
});
