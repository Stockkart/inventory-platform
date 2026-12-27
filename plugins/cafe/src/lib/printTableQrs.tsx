import { renderToStaticMarkup } from 'react-dom/server';
import { QRCodeSVG } from 'qrcode.react';
import { canPrintOnDevice, printHtmlOnDevice } from '@inventory-platform/product/print';
import type { CafeTable } from '../types/tables';

/** Stockkart's own credit, on every printed document and never behind a shop setting. */
const MAKER_CREDIT = 'stockkart.co.in | for all kind of shops | call: 9828606899';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Builds the printable page: one card per table, two per row, each ready to cut and stand up. */
export function buildTableQrSheetHtml(tables: CafeTable[], shopName: string | null): string {
  const cards = tables
    .map((table) => {
      const svg = renderToStaticMarkup(
        <QRCodeSVG value={table.orderUrl} size={220} level="M" includeMargin />,
      );
      return `<section class="card">
        <h2>${escapeHtml(table.name)}</h2>
        ${svg}
        <p>Scan to order</p>
      </section>`;
    })
    .join('');
  const shop = shopName?.trim() ? `<h1>${escapeHtml(shopName.trim())}</h1>` : '';
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Table QR codes</title>
  <style>
    @page { margin: 10mm; }
    body { font-family: system-ui, sans-serif; margin: 0; color: #111; }
    h1 { font-size: 18px; margin: 0 0 10px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10mm; }
    .card { border: 1px dashed #888; padding: 8mm; text-align: center; break-inside: avoid; }
    .card h2 { font-size: 22px; margin: 0 0 6px; }
    .card p { margin: 6px 0 0; font-size: 14px; }
    .credit { margin-top: 8mm; font-size: 11px; color: #555; text-align: center; }
  </style>
</head>
<body>
  ${shop}
  <div class="grid">${cards}</div>
  <p class="credit">${MAKER_CREDIT}</p>
</body>
</html>`;
}

/** Opens the print dialog for one table, or for all of them (the sheet). */
export function printTableQrs(tables: CafeTable[], shopName: string | null): void {
  if (!tables.length) {
    throw new Error('Add a table before printing its QR code');
  }
  if (canPrintOnDevice()) {
    printHtmlOnDevice('sheet', buildTableQrSheetHtml(tables, shopName), 'Table QR codes');
    return;
  }
  const win = window.open('', '_blank');
  if (!win) {
    throw new Error('Pop-up blocked. Allow pop-ups to print the QR codes.');
  }
  win.document.open();
  win.document.write(buildTableQrSheetHtml(tables, shopName));
  win.document.close();
  win.focus();
  win.print();
}
