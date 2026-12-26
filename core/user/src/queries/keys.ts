import { createQueryKeyFactory } from '@inventory-platform/query';
import type { CustomersListParams } from '../api/customers.api';
import type { VendorsListParams } from '../api/vendors.api';

const base = createQueryKeyFactory('user');

export const userKeys = {
  ...base,
  customers: (params: CustomersListParams) => [...base.all, 'customers', params] as const,
  vendors: (params: VendorsListParams) => [...base.all, 'vendors', params] as const,
  shopRbacAdmin: (shopId: string) => [...base.all, 'shop-rbac', shopId] as const,
  gstinSettings: () => [...base.all, 'gstin-settings'] as const,
  gstinLookup: (gstin: string) => [...base.all, 'gstin', gstin] as const,
};

export const USER_MODULE_VERSION = '0.1.0';

export const loyaltyKeys = {
  settings: () => [...base.all, 'loyalty-settings'] as const,
  member: (phone: string) => [...base.all, 'loyalty-member', phone] as const,
};
