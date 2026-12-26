import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoyaltySettingsSection } from './LoyaltySettingsSection';

const api = vi.hoisted(() => ({ settings: vi.fn(), updateSettings: vi.fn() }));
vi.mock('../api/loyalty.api', () => ({ loyaltyApi: api }));

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <LoyaltySettingsSection />
    </QueryClientProvider>,
  );
}

describe('LoyaltySettingsSection', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('switches loyalty on', async () => {
    api.settings.mockResolvedValue({ enabled: false, available: true });
    api.updateSettings.mockResolvedValue({ enabled: true, available: true });
    show();

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Loyalty program is on' }));

    await waitFor(() => expect(api.updateSettings).toHaveBeenCalledWith(true));
  });

  it('asks for the add-on when the plan lacks loyalty', async () => {
    api.settings.mockResolvedValue({ enabled: false, available: false });
    show();

    expect(await screen.findByText(/CRM \+ Loyalty add-on/)).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});
