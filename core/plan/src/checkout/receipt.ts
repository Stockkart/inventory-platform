import type { PlanOrderResultResponse } from '@inventory-platform/plan/types';
import { formatPlanDate } from '../ui/planDate';
import { lineAmount, lineLabel, summaryRows } from './orderSummary';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function row(label: string, value: string, strong = false): string {
  return `<tr${strong ? ' class="strong"' : ''}><td>${escapeHtml(
    label,
  )}</td><td class="num">${escapeHtml(value)}</td></tr>`;
}

/**
 * The receipt as a stand-alone printable page: transaction id, what was bought and the money
 * rows exactly as the API sent them. Everything that came from the order is escaped.
 */
export function buildReceiptHtml(order: PlanOrderResultResponse): string {
  const paidOn = formatPlanDate(order.paidAt);
  const details: string[] = [];
  if (order.transactionId) details.push(row('Transaction ID', order.transactionId));
  if (order.provider === 'wallet') details.push(row('Payment', 'Paid from wallet'));
  if (paidOn) details.push(row('Paid on', paidOn));

  const lines = (order.items ?? []).map((line) => row(lineLabel(line), lineAmount(line)));
  const totals = summaryRows(order).map((r) => row(r.label, r.value, r.strong));

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Payment receipt</title>
  <style>
    @page { margin: 14mm; }
    body { font-family: system-ui, sans-serif; margin: 0; color: #111; }
    h1 { font-size: 20px; margin: 0 0 2px; }
    h2 { font-size: 14px; margin: 22px 0 6px; }
    .sub { font-size: 12px; color: #444; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    td { padding: 6px 0; border-bottom: 1px solid #ddd; vertical-align: top; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .strong td { font-weight: 700; border-bottom: 2px solid #111; }
    .foot { margin-top: 28px; font-size: 11px; color: #555; }
    @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
  </style>
</head>
<body>
  <h1>Payment receipt</h1>
  <div class="sub">StockKart</div>
  <table>${details.join('')}</table>
  <h2>What you bought</h2>
  <table>${lines.join('')}${totals.join('')}</table>
  <div class="foot">stockkart.co.in | for all kind of shops | call: 9828606899</div>
</body>
</html>`;
}

/**
 * Opens the receipt in a new window and its print dialog, where the shop saves it as a PDF. Throws
 * when a pop-up blocker refuses the window, so the page can say so.
 */
export function openReceiptPrintWindow(order: PlanOrderResultResponse): void {
  const win = window.open('', '_blank');
  if (!win) {
    throw new Error('Pop-up blocked. Allow pop-ups to download the receipt.');
  }
  win.document.open();
  win.document.write(buildReceiptHtml(order));
  win.document.close();
  win.focus();
  win.print();
}
