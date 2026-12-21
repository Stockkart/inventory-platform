// Feature: responsive layout — vendor rows become labelled cards on a phone.
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { VendorsPage } from './VendorsPage';

const api = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('../api/vendors.api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/vendors.api')>()),
  vendorsApi: api,
}));
vi.mock('@inventory-platform/routing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/routing')>()),
  usePageGuide: vi.fn(),
}));

describe('<VendorsPage>', () => {
  it('labels each cell so the phone card shows what the value is', async () => {
    api.list.mockResolvedValue({
      data: [
        {
          vendorId: 'v1',
          name: 'Shree Distributors',
          contactPhone: '9000000002',
          address: 'Patna',
          dlNo: 'DL-2',
          gstinUin: '10AAAAA0000A1Z5',
        },
      ],
      total: 1,
      totalPages: 1,
    });
    render(
      <MemoryRouter>
        <VendorsPage />
      </MemoryRouter>,
    );
    const labelOf = (text: string) => screen.getByText(text).closest('td')?.dataset.label;
    await screen.findByText('Shree Distributors');
    expect(labelOf('Shree Distributors')).toBe('Name');
    expect(labelOf('9000000002')).toBe('Phone');
    expect(labelOf('Patna')).toBe('Address');
    expect(labelOf('DL-2')).toBe('DL no.');
    expect(labelOf('10AAAAA0000A1Z5')).toBe('GSTIN');
  });
});
