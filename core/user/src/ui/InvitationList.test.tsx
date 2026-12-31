// Feature: responsive layout — my-invitations rows become labelled cards on a phone; Accept stays.
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { InvitationList } from './InvitationList';

const api = vi.hoisted(() => ({
  getMyInvitations: vi.fn(),
  acceptInvitation: vi.fn(),
}));
vi.mock('../api/invitations.api', () => ({ invitationsApi: api }));

const invitation = {
  invitationId: 'i1',
  shopName: 'Sample Pharmacy',
  inviteeEmail: 'me@x.in',
  inviteeName: 'Me',
  role: 'MANAGER',
  status: 'PENDING',
  inviterName: 'Ramesh',
  inviterUserId: 'u1',
  createdAt: '2026-12-01T00:00:00Z',
  expiresAt: '2099-12-01T00:00:00Z',
  acceptedAt: null,
};

describe('<InvitationList>', () => {
  it('labels every cell and keeps Accept in the card on my invitations', async () => {
    api.getMyInvitations.mockResolvedValue([invitation]);
    render(<InvitationList showMyInvitations showAcceptButton />);
    const shop = (await screen.findByText('Sample Pharmacy')).closest('td');
    expect(shop).toHaveAttribute('data-label', 'Business');
    expect(screen.getByText('Ramesh').closest('td')).toHaveAttribute('data-label', 'Invited by');
    expect(screen.getByText('—').closest('td')).toHaveAttribute('data-label', 'Accepted');
    expect(screen.getByRole('button', { name: 'Accept' })).toBeInTheDocument();
  });
});
