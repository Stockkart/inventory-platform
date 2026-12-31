import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AccessControlPage } from './AccessControlPage';

const mocks = vi.hoisted(() => ({ hrShop: false, getAdmin: vi.fn(), updateMember: vi.fn() }));
vi.mock('../api/shop-access.api', () => ({
  shopAccessApi: { getAdmin: mocks.getAdmin, updateMember: mocks.updateMember },
}));
vi.mock('@inventory-platform/hr', () => ({
  HrMemberPermissionsModal: ({ name, role }: { name: string; role: string }) =>
    `HR window: ${name}, ${role}`,
}));
vi.mock('@inventory-platform/routing', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@inventory-platform/routing')>()),
  usePageGuide: vi.fn(),
}));
vi.mock('@inventory-platform/session', () => {
  const access = { byShopId: { s1: { canManageAccess: true } }, fetchAccess: vi.fn() };
  return {
    useAuthStore: () => ({ user: { userId: 'u1', shopId: 's1' } }),
    useIsHrShop: () => mocks.hrShop,
    useNotify: { success: vi.fn(), error: vi.fn() },
    useShopAccessStore: (select: (s: typeof access) => unknown) => select(access),
  };
});

const modules = {
  accounting: true,
  analytics: false,
  mis: true,
  taxes: false,
  stockCorrection: true,
  marketing: false,
  paymentPlan: false,
  productSearchEdit: true,
  rateRulesEdit: false,
  hr: true,
};

function admin(productSearchEditMode: string) {
  return {
    productSearchEditMode,
    members: [
      {
        userId: 'u2',
        name: 'Asha',
        email: 'asha@example.com',
        role: 'MANAGER',
        relationship: 'MEMBER',
        effectiveAccess: { modules },
      },
    ],
  };
}

const columns = () => screen.getAllByRole('columnheader').map((h) => h.textContent);

describe('<AccessControlPage>', () => {
  beforeEach(() => {
    mocks.hrShop = false;
    mocks.getAdmin.mockResolvedValue(admin('FULL_EDIT'));
    mocks.updateMember.mockReset().mockResolvedValue(undefined);
  });

  it('shows an HR-only shop the HR and Plan switches and nothing about products', async () => {
    mocks.hrShop = true;
    mocks.getAdmin.mockResolvedValue(admin('PERMISSION_BASED'));
    render(<AccessControlPage />);
    await screen.findByText('Asha');

    expect(columns()).toEqual(['Member', 'HR', 'Plan', '']);
    expect(screen.queryByText(/product|stock corrections|field access/i)).toBeNull();
  });

  it('leaves the hidden switches as they were when an HR-only shop saves', async () => {
    mocks.hrShop = true;
    render(<AccessControlPage />);
    fireEvent.click(await screen.findByLabelText('Payment & plan for Asha'));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(mocks.updateMember).toHaveBeenCalledWith('s1', 'u2', {
        modules: { ...modules, paymentPlan: true },
      }),
    );
  });

  it('keeps every switch and product editing for other shops', async () => {
    render(<AccessControlPage />);
    await screen.findByText('Asha');

    expect(columns()).toHaveLength(11);
    expect(screen.getByText('Product search editing')).toBeTruthy();
    expect(screen.getByText(/stock corrections/)).toBeTruthy();
  });

  it('opens the HR pages of a person whose HR switch is on', async () => {
    render(<AccessControlPage />);
    const customise = (await screen.findByRole('button', {
      name: 'Customise HR for Asha',
    })) as HTMLButtonElement;
    fireEvent.click(customise);
    expect(await screen.findByText(/HR window: Asha, MANAGER/)).toBeTruthy();

    fireEvent.click(screen.getByLabelText('HR for Asha'));
    expect(customise.disabled).toBe(true);
  });
});
