import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { InventoryItem, VendorPurchaseInvoiceDetail } from '@inventory-platform/product/types';
import { VendorInvoiceExpandedBody } from './VendorInvoiceExpandedBody';

// jsdom here has no localStorage and the api client reads it on import.
vi.hoisted(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    value: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
    configurable: true,
  });
});

afterEach(cleanup);

const detail = {
  invoiceNo: 'INV-1',
  lines: [{ lineIndex: 0, name: 'ADDYZOA', inventoryId: 'a', count: 24 }],
} as VendorPurchaseInvoiceDetail;

describe('VendorInvoiceExpandedBody', () => {
  it('shows the purchase scheme and discount entered for a line', () => {
    const inv = {
      purchaseSchemeType: 'FIXED_UNITS',
      purchaseSchemePayFor: 10,
      purchaseSchemeFree: 1,
      purchaseAdditionalDiscount: 5,
    } as InventoryItem;
    render(
      <VendorInvoiceExpandedBody
        detail={detail}
        inventoryById={{ a: inv }}
        inventoryLoading={false}
      />,
    );
    expect(screen.getByRole('columnheader', { name: 'Scheme' })).toBeTruthy();
    expect(screen.getByRole('cell', { name: '10 + 1' })).toBeTruthy();
    expect(screen.getByRole('cell', { name: '5%' })).toBeTruthy();
  });
});
