import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoyaltyMemberBox } from './LoyaltyMemberBox';

const api = vi.hoisted(() => ({
  settings: vi.fn(),
  lookup: vi.fn(),
  sendJoinCode: vi.fn(),
  join: vi.fn(),
  attach: vi.fn(),
}));
vi.mock('../api/loyalty.api', () => ({ loyaltyApi: api }));

function show(phone: string, name: string, purchaseId?: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LoyaltyMemberBox phone={phone} name={name} purchaseId={purchaseId} />
    </QueryClientProvider>,
  );
}

describe('LoyaltyMemberBox', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.settings.mockResolvedValue({ enabled: true, available: true });
    api.lookup.mockResolvedValue({ enabled: true, member: false });
    api.sendJoinCode.mockResolvedValue({ expiresInSeconds: 600, resendAfterSeconds: 60 });
    api.join.mockResolvedValue({ enabled: true, member: true, name: 'Priya' });
  });
  afterEach(cleanup);

  it('joins a new customer with the emailed code', async () => {
    show('9876543210', 'Priya');

    const email = await screen.findByLabelText('Email for loyalty');
    expect((email as HTMLInputElement).value).toBe('');
    fireEvent.change(email, { target: { value: 'priya@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send code' }));
    fireEvent.change(await screen.findByLabelText('Code'), { target: { value: '123456' } });
    api.lookup.mockResolvedValue({ enabled: true, member: true, name: 'Priya' });
    fireEvent.click(screen.getByRole('button', { name: 'Join' }));

    await screen.findByText('Loyalty member');
    expect(api.sendJoinCode).toHaveBeenCalledWith({
      name: 'Priya',
      phone: '9876543210',
      email: 'priya@example.com',
    });
    expect(api.join).toHaveBeenCalledWith('priya@example.com', '123456');
  });

  it('uses the email a member gives on this bill, and says when it does not match', async () => {
    api.lookup.mockResolvedValue({ enabled: true, member: true, name: 'Priya' });
    api.attach.mockResolvedValue({ status: 'EMAIL_MISMATCH' });
    show('9876543210', 'Priya', 'p-1');

    const email = await screen.findByLabelText('Email for loyalty');
    expect((email as HTMLInputElement).value).toBe('');
    fireEvent.change(email, { target: { value: 'x@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Use loyalty' }));
    expect(await screen.findByText(/Email does not match/)).toBeTruthy();

    api.attach.mockResolvedValue({ status: 'MATCHED', balance: 12 });
    fireEvent.change(email, { target: { value: 'priya@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Use loyalty' }));
    expect(await screen.findByText(/12 points so far/)).toBeTruthy();
    expect(api.attach).toHaveBeenLastCalledWith('p-1', 'priya@example.com');
  });

  it('asks for a real name before joining', async () => {
    show('9876543210', '9876543210');

    expect(await screen.findByText(/Add the customer's name/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Send code' })).toBeNull();
  });

  it('shows nothing without a full phone number or with loyalty off', async () => {
    const { container } = show('98765', 'Priya');
    await waitFor(() => expect(api.settings).toHaveBeenCalled());
    expect(container.textContent).toBe('');
    expect(api.lookup).not.toHaveBeenCalled();
    cleanup();

    api.settings.mockResolvedValue({ enabled: false, available: true });
    const off = show('9876543210', 'Priya');
    await waitFor(() => expect(api.settings).toHaveBeenCalledTimes(2));
    expect(off.container.textContent).toBe('');
  });
});
