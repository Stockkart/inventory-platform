import { describe, expect, it } from 'vitest';
import { restockOrderHtml } from './printRestockOrder';

const lines = [
  {
    name: 'Paracetamol <500mg>',
    companyName: 'Cipla & Co',
    quantity: '247 packs',
    baseQuantity: '2,470 tablets',
  },
  { name: 'ORS Powder', companyName: null, quantity: '210 pieces', baseQuantity: null },
];

describe('restockOrderHtml', () => {
  it('names the vendor and the shop, and lists each product with its quantity', () => {
    const html = restockOrderHtml({
      shopName: 'City Care Pharmacy',
      vendorName: 'Karnataka Traders',
      printedAt: '10 Dec 2026',
      lines,
    });

    expect(html).toContain('<h1>Order for Karnataka Traders</h1>');
    expect(html).toContain('From City Care Pharmacy · 10 Dec 2026 · 2 products');
    expect(html).toContain('247 packs<span class="base">2,470 tablets</span>');
    expect(html).toContain('210 pieces</td>');
  });

  it('escapes names, so a product name cannot break the page', () => {
    const html = restockOrderHtml({ printedAt: 'today', lines });

    expect(html).toContain('Paracetamol &lt;500mg&gt;');
    expect(html).toContain('Cipla &amp; Co');
    expect(html).not.toContain('<500mg>');
  });

  it('leaves out the vendor and the shop when they are not known', () => {
    const html = restockOrderHtml({ printedAt: '10 Dec 2026', lines: lines.slice(1) });

    expect(html).toContain('<h1>Order</h1>');
    expect(html).toContain('<div class="meta">10 Dec 2026 · 1 product</div>');
    expect(html).not.toContain('From ');
  });
});
