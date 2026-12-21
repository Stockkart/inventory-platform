// Feature: responsive layout — join requests become labelled cards on a phone; actions stay.
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { JoinRequestList } from './JoinRequestList';

const api = vi.hoisted(() => ({ getJoinRequests: vi.fn(), processJoinRequest: vi.fn() }));
vi.mock('../api/shops.api', () => ({ shopsApi: api }));

describe('<JoinRequestList>', () => {
  it('labels every cell and keeps approve and reject reachable', async () => {
    api.getJoinRequests.mockResolvedValue([
      {
        requestId: 'r1',
        userName: 'Asha',
        userEmail: 'asha@x.in',
        message: null,
        requestedRole: 'CASHIER',
        status: 'PENDING',
        shopName: 'Sample Pharmacy',
        createdAt: '2026-12-01T00:00:00Z',
        reviewedAt: null,
      },
    ]);
    render(<JoinRequestList shopId="s1" />);
    expect((await screen.findByText('Asha')).closest('td')).toHaveAttribute(
      'data-label',
      'Requester',
    );
    expect(screen.getByText('Sample Pharmacy').closest('td')).toHaveAttribute('data-label', 'Shop');
    expect(screen.getByText('—').closest('td')).toHaveAttribute('data-label', 'Reviewed');
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
  });
});
