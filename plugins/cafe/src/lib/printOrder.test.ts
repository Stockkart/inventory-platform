import { afterEach, describe, expect, it, vi } from 'vitest';
import { printOrder, reprintBill } from './printOrder';

const device = vi.hoisted(() => ({
  canPrintOnDevice: vi.fn(),
  printPdfOnDevice: vi.fn(),
  NotPrintedError: class extends Error {},
}));
const api = vi.hoisted(() => ({ printPdf: vi.fn(), printParts: vi.fn() }));
const open = vi.hoisted(() => vi.fn());
const invoice = vi.hoisted(() => vi.fn());

vi.mock('@inventory-platform/product/print', () => device);
vi.mock('@inventory-platform/product', () => ({ cartApi: { getInvoicePdf: invoice } }));
vi.mock('../api/cafe-table-orders.api', () => ({ cafeTableOrdersApi: api }));
vi.mock('./printKot', () => ({ openForPrinting: open }));

describe('printOrder', () => {
  afterEach(() => vi.clearAllMocks());

  it('gives the browser one PDF', async () => {
    const blob = new Blob(['pdf']);
    device.canPrintOnDevice.mockReturnValue(false);
    api.printPdf.mockResolvedValue(blob);
    await printOrder('o1', 7);
    expect(open).toHaveBeenCalledWith(blob, 'order_7.pdf');
    expect(api.printParts).not.toHaveBeenCalled();
  });

  it('gives the desktop printer each document as its own job, in order', async () => {
    device.canPrintOnDevice.mockReturnValue(true);
    api.printParts.mockResolvedValue([btoa('ticket'), btoa('bill')]);
    await printOrder('o1', 7);
    expect(device.printPdfOnDevice.mock.calls.map((c) => [c[0], c[2]])).toEqual([
      ['kitchen', 'order_7_1.pdf'],
      ['kitchen', 'order_7_2.pdf'],
    ]);
    expect(await (device.printPdfOnDevice.mock.calls[1][1] as Blob).text()).toBe('bill');
  });

  it('asks for tickets only when the bill is not wanted', async () => {
    device.canPrintOnDevice.mockReturnValue(false);
    api.printPdf.mockResolvedValue(new Blob());
    await printOrder('o1', 7, { bill: false, reprint: true });
    expect(api.printPdf).toHaveBeenCalledWith('o1', false, true);
  });

  it('says nothing was sent only when the first document never left', async () => {
    device.canPrintOnDevice.mockReturnValue(true);
    api.printParts.mockResolvedValue([btoa('ticket'), btoa('bill')]);
    const notSent = new device.NotPrintedError('offline');
    device.printPdfOnDevice.mockRejectedValueOnce(notSent);
    await expect(printOrder('o1', 7)).rejects.toBe(notSent);

    device.printPdfOnDevice.mockResolvedValueOnce(undefined).mockRejectedValueOnce(notSent);
    const half = await printOrder('o1', 7).catch((error: unknown) => error);
    expect(half).not.toBeInstanceOf(device.NotPrintedError);
  });

  it('reprints the bill in the shop layout, on the bill printer in the desktop app', async () => {
    const blob = new Blob(['bill']);
    device.canPrintOnDevice.mockReturnValue(true);
    invoice.mockResolvedValue(blob);
    await reprintBill('p1');
    expect(invoice).toHaveBeenCalledWith('p1');
    expect(device.printPdfOnDevice).toHaveBeenCalledWith('bill', blob, 'bill_p1.pdf');
  });
});
