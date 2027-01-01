import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAuthStore } from '@inventory-platform/session';
import {
  HR_PERMISSIONS,
  HR_PERMISSION_REQUIRES,
  type HrRolePermissionsResponse,
} from '@inventory-platform/hr/types';
import { HrMemberPermissionsModal } from './HrMemberPermissionsModal';

const api = vi.hoisted(() => ({ getRolePermissions: vi.fn(), updateMemberPermissions: vi.fn() }));
vi.mock('../api/settings.api', () => ({ hrSettingsApi: api }));

const GRID = {
  roles: { MANAGER: ['VIEW_ATTENDANCE', 'VIEW_EMPLOYEES'] },
  requires: HR_PERMISSION_REQUIRES,
  members: [],
} as unknown as HrRolePermissionsResponse;

const onClose = vi.fn();

function open(grid: HrRolePermissionsResponse = GRID) {
  api.getRolePermissions.mockResolvedValue(grid);
  api.updateMemberPermissions.mockResolvedValue(grid);
  useAuthStore.setState({ user: { shopId: 'shop-1' } } as never);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <HrMemberPermissionsModal userId="u2" name="Asha" role="MANAGER" onClose={onClose} />
    </QueryClientProvider>,
  );
}

const box = (name: string) => screen.getByRole('checkbox', { name }) as HTMLInputElement;

describe('<HrMemberPermissionsModal>', () => {
  beforeEach(() => vi.clearAllMocks());

  it('offers every permission once, starting from the role', async () => {
    open();
    const employees = await screen.findByRole('group', { name: 'Employees' });

    expect(within(employees).getAllByRole('checkbox')).toHaveLength(3);
    // self check-in is the one permission no screen offers any more
    expect(screen.getAllByRole('checkbox')).toHaveLength(HR_PERMISSIONS.length - 1);
    expect(box('View employees').checked).toBe(true);
    expect(box('Run payroll').checked).toBe(false);
    expect(screen.queryByRole('button', { name: /reset to/i })).toBeNull();
  });

  it('ticks and locks what a permission needs, then saves', async () => {
    open();
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Run payroll' }));
    expect(box('View salaries').checked).toBe(true);
    expect(box('View salaries').disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /^save/i }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(api.updateMemberPermissions).toHaveBeenCalledWith('u2', {
      permissions: ['VIEW_ATTENDANCE', 'VIEW_EMPLOYEES', 'VIEW_SALARIES', 'RUN_PAYROLL'],
      knownPermissions: HR_PERMISSIONS.filter((p) => p !== 'SELF_CHECK_IN'),
    });
  });

  it('shows their own access and resets it to the role', async () => {
    open({ ...GRID, members: [{ userId: 'u2', role: 'MANAGER', permissions: ['SEND_NOTICES'] }] });
    fireEvent.click(await screen.findByRole('button', { name: 'Reset to Manager access' }));

    expect(box('Send notices').checked).toBe(true);
    expect(box('View employees').checked).toBe(false);
    await waitFor(() => expect(api.updateMemberPermissions).toHaveBeenCalledWith('u2', null));
  });

  it('ignores access saved for a role they no longer have', async () => {
    open({ ...GRID, members: [{ userId: 'u2', role: 'ADMIN', permissions: ['RUN_PAYROLL'] }] });
    await screen.findByRole('group', { name: 'Payroll' });

    expect(box('Run payroll').checked).toBe(false);
  });
});
