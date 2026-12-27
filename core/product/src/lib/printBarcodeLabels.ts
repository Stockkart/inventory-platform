import JsBarcode from 'jsbarcode';
import { useNotify } from '@inventory-platform/session';
import { barcodeLabelLayoutApi } from '../api/barcodeLabelLayout.api';
import { canPrintOnDevice, printHtmlOnDevice } from './printOnDevice';
import { fitBarcodeSvgToDots, usableWidthMmOf } from './barcodeDots';
import { labelLayoutSession } from './labelLayoutSession';
import {
  renderBarcodeLabelsHtml,
  repeatLabels,
  type RenderOptions,
} from './renderBarcodeLabelsHtml';
import {
  DEFAULT_LAYOUT,
  type EffectiveLabelLayout,
  type LabelData,
} from '../model/labelLayout.types';

/**
 * Opens a printable sticker sheet rendered by the pure `renderBarcodeLabelsHtml`
 * and draws Code128 bars into each `svg.bars[data-idx]`.
 *
 * Layout resolution (Req 7.8, 7.9, 7.10): explicit `layout` (from the labels
 * response) → session-cached layout → `DEFAULT_LAYOUT`.
 * Rendering errors (e.g. an empty list, Req 7.13) are thrown before any window opens.
 *
 * `opts.startPosition` (Req 10.9) is forwarded to the renderer; it only affects
 * `SHEET` layouts and is ignored for `ROLL`. `opts.copies` repeats each label in
 * the print job, so every sticker on a multi-across roll row is used.
 */
export function openBarcodeLabelPrintWindow(
  labels: LabelData[],
  layout?: EffectiveLabelLayout | null,
  opts?: RenderOptions,
): void {
  if (canPrintOnDevice()) {
    printLabelsOnDevice(labels, layout ?? labelLayoutSession.get(), opts).catch((err: unknown) =>
      useNotify.error(err instanceof Error ? err.message : 'Failed to print labels'),
    );
    return;
  }
  const effective: EffectiveLabelLayout = layout ?? labelLayoutSession.get() ?? DEFAULT_LAYOUT;
  const result = renderBarcodeLabelsHtml(labels, effective, opts);
  if (!result.ok) {
    throw new Error(result.error);
  }

  const win = window.open('', '_blank');
  if (!win) {
    throw new Error('Pop-up blocked. Allow pop-ups to print labels.');
  }
  win.document.open();
  win.document.write(result.html);
  win.document.close();

  // `data-idx` counts printed stickers (after `copies`), not input labels.
  const printed = repeatLabels(labels, opts?.copies);
  const draw = () => {
    try {
      drawBars(win, printed);
      win.focus();
      win.print();
    } catch (err) {
      win.close();
      throw err instanceof Error ? err : new Error('Failed to render barcodes');
    }
  };

  setTimeout(draw, 50);
}

/** Draws Code128 bars into each `svg.bars[data-idx]` of a rendered sticker document. */
function drawBars(view: Window, printed: LabelData[]): void {
  const nodes = view.document.querySelectorAll<SVGSVGElement>('svg.bars[data-idx]');
  nodes.forEach((node) => {
    const idx = Number(node.getAttribute('data-idx'));
    const code = node.dataset.code || printed[idx]?.code;
    if (!code) return;
    // One CSS px per module so the svg's width attribute is the module count;
    // the height is a placeholder because the sticker CSS stretches the bars.
    JsBarcode(node, code, {
      format: 'CODE128',
      displayValue: false,
      margin: 0,
      height: 50,
      width: 1,
    });
    // Thermal printers rasterise on a fixed dot grid: pin every module to a
    // whole number of dots or the bars print 1-or-2 dots wide and never scan.
    const usable = usableWidthMmOf(node, view);
    if (usable !== null) fitBarcodeSvgToDots(node, usable);
  });
}

/**
 * The desktop app prints without a window: the stickers are laid out in a hidden frame, the bars
 * drawn there (their width depends on the layout) and the finished page handed to the printer.
 */
async function printLabelsOnDevice(
  labels: LabelData[],
  known: EffectiveLabelLayout | null | undefined,
  opts?: RenderOptions,
): Promise<void> {
  const layout = known ?? (await barcodeLabelLayoutApi.get());
  const spec = layout.printMedia === 'SHEET' ? layout.sheetSpec : layout.rollSpec;
  if (!spec) {
    throw new Error(
      'Set the label roll size in Profile, Barcode labels (or ask the shop owner to set it).',
    );
  }
  const result = renderBarcodeLabelsHtml(labels, layout, opts);
  if (!result.ok) throw new Error(result.error);

  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:220mm;height:300mm;border:0';
  document.body.appendChild(frame);
  try {
    const view = frame.contentWindow;
    if (!view) throw new Error('Failed to render barcodes');
    view.document.open();
    view.document.write(result.html);
    view.document.close();
    drawBars(view, repeatLabels(labels, opts?.copies));
    printHtmlOnDevice(
      'label',
      `<!DOCTYPE html>${view.document.documentElement.outerHTML}`,
      `Labels ${labels[0]?.code ?? ''}`.trim(),
      { widthMm: spec.pageWidthMm, heightMm: spec.pageHeightMm },
    );
  } finally {
    frame.remove();
  }
}

/**
 * Print stickers for one or more raw codes with optional local text (no API).
 * Uses the session-cached layout when one exists, else `DEFAULT_LAYOUT` (Req 7.9, 7.10).
 */
export function openLocalBarcodeLabelPrint(
  items: Array<{
    code: string;
    name?: string | null;
    companyName?: string | null;
    price?: number | null;
  }>,
): void {
  const labels: LabelData[] = items.map((item) => ({
    code: item.code,
    name: item.name,
    companyName: item.companyName,
    price: item.price,
    values: {
      productName: item.name ?? '',
      companyName: item.companyName ?? '',
      ...(item.price != null ? { mrp: `₹${item.price.toFixed(2)}` } : {}),
    },
  }));
  openBarcodeLabelPrintWindow(labels);
}
