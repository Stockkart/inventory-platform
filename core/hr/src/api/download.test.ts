// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deliverHrFile } from './download';

const file = { blob: new Blob(['x']), filename: 'f.pdf' };

beforeEach(() => {
  vi.restoreAllMocks();
  window.URL.createObjectURL = vi.fn(() => 'blob:x');
  window.URL.revokeObjectURL = vi.fn();
});

describe('deliverHrFile', () => {
  it('hands a PDF to the share function and waits for it', async () => {
    const sharePdf = vi.fn().mockResolvedValue(undefined);
    const open = vi.spyOn(window, 'open');
    const p = deliverHrFile(file, 'pdf', sharePdf);
    expect(p).toBeInstanceOf(Promise);
    await p;
    expect(sharePdf).toHaveBeenCalledWith(file.blob, 'f.pdf');
    expect(open).not.toHaveBeenCalled();
  });

  it('opens a PDF in a tab when no share function is given', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue({} as Window);
    await deliverHrFile(file, 'pdf');
    expect(open).toHaveBeenCalledWith('blob:x', '_blank');
  });

  it('downloads xlsx and never shares', async () => {
    const sharePdf = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    await deliverHrFile({ ...file, filename: 'f.xlsx' }, 'xlsx', sharePdf);
    expect(click).toHaveBeenCalled();
    expect(sharePdf).not.toHaveBeenCalled();
  });
});
