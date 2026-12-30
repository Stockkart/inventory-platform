import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useNotify } from '@inventory-platform/session';
import { CustomerSearchPanel } from './CustomerSearchPanel';

const api = vi.hoisted(() => ({ search: vi.fn(), create: vi.fn() }));
vi.mock('@inventory-platform/user/customers', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/user/customers')>()),
  customersApi: api,
}));

const created = { customerId: 'c1', name: 'Priya', phone: '9800000001', email: 'old@x.in' };

async function createCustomer() {
  const onSelect = vi.fn();
  // GSTIN settings are not part of this test, so the query never runs
  const client = new QueryClient({ defaultOptions: { queries: { enabled: false } } });
  render(
    <QueryClientProvider client={client}>
      <CustomerSearchPanel
        selected={null}
        onSelect={onSelect}
        onClear={vi.fn()}
        walkInName="Priya"
      />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Save as new customer' }));
  fireEvent.change(screen.getByLabelText(/phone/i), { target: { value: '9800000001' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create customer' }));
  await waitFor(() => expect(onSelect).toHaveBeenCalled());
  return onSelect;
}

describe('<CustomerSearchPanel>', () => {
  beforeEach(() => {
    api.search.mockResolvedValue([]);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('tells the cashier when the typed email was not saved', async () => {
    const info = vi.spyOn(useNotify, 'info');
    api.create.mockResolvedValue({ ...created, emailNotSaved: true });

    const onSelect = await createCustomer();

    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ customerId: 'c1' }));
    expect(info).toHaveBeenCalledTimes(1);
    expect(info).toHaveBeenCalledWith("This email couldn't be saved");
  });

  it('says nothing when everything was saved', async () => {
    const info = vi.spyOn(useNotify, 'info');
    api.create.mockResolvedValue(created);

    await createCustomer();

    expect(info).not.toHaveBeenCalled();
  });
});
