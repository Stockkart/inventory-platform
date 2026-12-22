// Feature: responsive layout — customer rows become labelled cards on a phone.
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { CustomersPage } from './CustomersPage';

const api = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock('../api/customers.api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/customers.api')>()),
  customersApi: api,
}));
vi.mock('@inventory-platform/routing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/routing')>()),
  usePageGuide: vi.fn(),
  useResolvedSellPath: () => '/sell',
}));

describe('<CustomersPage>', () => {
  it('labels each cell so the phone card shows what the value is', async () => {
    api.list.mockResolvedValue({
      data: [
        {
          customerId: 'c1',
          name: 'Asha Medicals',
          phone: '9000000001',
          address: 'Gaya',
          email: null,
          dlNo: 'DL-1',
          isGeneral: false,
        },
      ],
      total: 1,
      totalPages: 1,
    });
    render(
      <MemoryRouter>
        <CustomersPage />
      </MemoryRouter>,
    );
    const cell = await screen.findByText('Asha Medicals');
    expect(cell).toHaveAttribute('data-label', 'Name');
    expect(screen.getByText('9000000001')).toHaveAttribute('data-label', 'Phone');
    expect(screen.getByText('Gaya')).toHaveAttribute('data-label', 'Address');
    expect(screen.getByText('DL-1')).toHaveAttribute('data-label', 'DL no.');
  });
});
