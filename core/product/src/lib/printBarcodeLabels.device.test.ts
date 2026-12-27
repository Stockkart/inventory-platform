// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openBarcodeLabelPrintWindow } from './printBarcodeLabels';
import type { LabelLayoutResponse } from '../model/labelLayout.types';

const { printHtmlOnDevice, error } = vi.hoisted(() => ({
  printHtmlOnDevice: vi.fn(),
  error: vi.fn(),
}));
vi.mock('./printOnDevice', () => ({ canPrintOnDevice: () => true, printHtmlOnDevice }));
vi.mock('@inventory-platform/session', () => ({
  useAuthStore: { subscribe: vi.fn() },
  useNotify: { error },
}));
vi.mock('../api/barcodeLabelLayout.api', () => ({ barcodeLabelLayoutApi: { get: vi.fn() } }));
vi.mock('jsbarcode', () => ({ default: vi.fn() }));

const layout: LabelLayoutResponse = {
  enabledFields: [],
  stickerSize: '38x38',
  stickerSizeSpec: { size: '38x38', widthMm: 38, heightMm: 38, maxLines: 4 },
  showBarcodeText: true,
  showFieldLabels: false,
  blankValueBehavior: 'HIDE_LINE',
  printMedia: 'ROLL',
  isDefault: false,
  shopType: 'RETAILER',
};
const rollSpec = {
  labelsAcross: 2,
  columnGapMm: 3,
  pageWidthMm: 79,
  pageHeightMm: 38,
  pitchMm: 41,
};
const labels = [{ code: '8900000000017', name: 'Sample', companyName: 'Co', values: {} }];

describe('labels in the desktop app', () => {
  beforeEach(() => vi.clearAllMocks());

  it('sends the finished page at the roll page size and leaves no frame behind', async () => {
    const open = vi.spyOn(window, 'open');
    openBarcodeLabelPrintWindow(labels, { ...layout, rollSpec });
    await vi.waitFor(() => expect(printHtmlOnDevice).toHaveBeenCalled());
    const [type, html, , page] = printHtmlOnDevice.mock.calls[0];
    expect(type).toBe('label');
    expect(html).toContain('<svg');
    expect(page).toEqual({ widthMm: 79, heightMm: 38 });
    expect(open).not.toHaveBeenCalled();
    expect(document.querySelector('iframe')).toBeNull();
  });

  it('prints nothing without a roll size', async () => {
    openBarcodeLabelPrintWindow(labels, layout);
    await vi.waitFor(() => expect(error).toHaveBeenCalled());
    expect(printHtmlOnDevice).not.toHaveBeenCalled();
  });
});
