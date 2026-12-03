import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@inventory-platform/session';
import type { HrSettingsResponse } from '@inventory-platform/hr/types';
import { StatutoryCard } from './StatutoryCard';

const api = vi.hoisted(() => ({ updateSettings: vi.fn() }));
vi.mock('../api/settings.api', () => ({ hrSettingsApi: api }));

const BASE: HrSettingsResponse = {
  saved: true,
  revision: 3,
  statutory: { pfEnabled: false, esiEnabled: false, ptEnabled: false, ptState: null },
};

function renderCard(settings: HrSettingsResponse, readOnly = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <StatutoryCard settings={settings} readOnly={readOnly} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  useAuthStore.setState({ user: { shopId: 'shop-1' } } as never);
  api.updateSettings.mockImplementation(async (body) => ({ ...BASE, ...body }));
});

afterEach(() => {
  vi.clearAllMocks();
  useAuthStore.setState({ user: null } as never);
});

describe('StatutoryCard (payroll statutory T1)', () => {
  it('is all off at first and saves PF and ESI', async () => {
    renderCard(BASE);
    expect(screen.getByLabelText('Provident fund (PF)')).not.toBeChecked();
    expect(screen.getByLabelText('ESI')).not.toBeChecked();
    expect(screen.getByText(/no professional tax is taken/)).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText('Provident fund (PF)'));
    await userEvent.click(screen.getByLabelText('ESI'));
    await userEvent.click(screen.getByRole('button', { name: 'Save PF, ESI and tax' }));
    expect(api.updateSettings).toHaveBeenCalledWith({
      statutory: { pfEnabled: true, esiEnabled: true, ptEnabled: false, ptState: null },
      revision: 3,
    });
  });

  it('shows the chosen state slabs and saves the state', async () => {
    renderCard(BASE);
    await userEvent.click(screen.getByLabelText('Professional tax'));
    await userEvent.click(screen.getByRole('button', { name: 'Karnataka' }));
    expect(screen.getByRole('button', { name: 'Karnataka' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText(/₹200 a month from ₹25,000/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Maharashtra' }));
    expect(screen.getByText(/₹175 a month above ₹7,500/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save PF, ESI and tax' }));
    expect(api.updateSettings).toHaveBeenCalledWith({
      statutory: { pfEnabled: false, esiEnabled: false, ptEnabled: true, ptState: 'MAHARASHTRA' },
      revision: 3,
    });
  });

  it('asks for a state before saving professional tax', async () => {
    renderCard(BASE);
    await userEvent.click(screen.getByLabelText('Professional tax'));
    await userEvent.click(screen.getByRole('button', { name: 'Save PF, ESI and tax' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Choose the state for professional tax');
    expect(api.updateSettings).not.toHaveBeenCalled();
  });

  it('is read-only without the settings permission', () => {
    renderCard(BASE, true);
    expect(screen.getByLabelText('Provident fund (PF)')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Save PF, ESI and tax' })).toBeNull();
  });
});
