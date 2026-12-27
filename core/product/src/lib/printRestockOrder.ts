import { canPrintOnDevice, printHtmlOnDevice } from './printOnDevice';
import type { OrderLine } from './purchaseSuggestions';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** The printable order as an HTML page: who it is for, who it is from, and the quantities. */
export function restockOrderHtml(args: {
  shopName?: string | null;
  vendorName?: string | null;
  printedAt: string;
  lines: OrderLine[];
}): string {
  // No shop name is better than a wrong one: the line is left out when the name is not known.
  const shop = args.shopName?.trim();
  const vendor = args.vendorName?.trim();
  const rows = args.lines
    .map(
      (line, index) => `
      <tr>
        <td class="num">${index + 1}</td>
        <td>${escapeHtml(line.name)}</td>
        <td>${escapeHtml(line.companyName || '')}</td>
        <td class="qty">${escapeHtml(line.quantity)}${
        line.baseQuantity ? `<span class="base">${escapeHtml(line.baseQuantity)}</span>` : ''
      }</td>
      </tr>`,
    )
    .join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Order${vendor ? ` - ${escapeHtml(vendor)}` : ''}</title>
  <style>
    @page { margin: 12mm; }
    body { font-family: system-ui, sans-serif; margin: 0; color: #111; }
    h1 { font-size: 18px; margin: 0 0 4px; }
    .meta { font-size: 12px; color: #333; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #222; padding: 6px 8px; text-align: left; vertical-align: middle; }
    th { background: #f3f4f6; }
    .num { text-align: right; width: 2.5rem; font-variant-numeric: tabular-nums; }
    .qty { text-align: right; width: 9rem; font-weight: 600; font-variant-numeric: tabular-nums; }
    .base { display: block; font-weight: 400; color: #444; }
    @media print {
      body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <h1>Order${vendor ? ` for ${escapeHtml(vendor)}` : ''}</h1>
  <div class="meta">${shop ? `From ${escapeHtml(shop)} · ` : ''}${escapeHtml(args.printedAt)} · ${
    args.lines.length
  } product${args.lines.length === 1 ? '' : 's'}</div>
  <table>
    <thead>
      <tr>
        <th class="num">#</th>
        <th>Product</th>
        <th>Company</th>
        <th class="qty">Quantity</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>`;
}

/** Opens the order in a new window and asks the browser to print it (or save it as a PDF). */
export function openRestockOrderPrintWindow(args: Parameters<typeof restockOrderHtml>[0]): void {
  if (!args.lines.length) {
    throw new Error('Nothing to order for this vendor');
  }
  if (canPrintOnDevice()) {
    printHtmlOnDevice('sheet', restockOrderHtml(args), 'Restock order');
    return;
  }
  const win = window.open('', '_blank');
  if (!win) {
    throw new Error('Pop-up blocked. Allow pop-ups to print the order.');
  }
  win.document.open();
  win.document.write(restockOrderHtml(args));
  win.document.close();
  win.focus();
  win.print();
}
