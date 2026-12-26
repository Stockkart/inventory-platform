/** Customer REST paths. */
export const CUSTOMER_ENDPOINTS = {
  BASE: '/customers',
  SEARCH: '/customers/search',
  BY_ID: (id: string) => `/customers/${id}`,
} as const;

/** Vendor REST paths. */
export const VENDOR_ENDPOINTS = {
  BASE: '/vendors',
  SEARCH: '/vendors/search',
  BY_ID: (id: string) => `/vendors/${id}`,
} as const;

/** Served by the taxation module (same precedent as product's HSN rate lookup). */
export const GSTIN_ENDPOINTS = {
  SETTINGS: '/taxation/gstin/settings',
  LOOKUP: (gstin: string) => `/taxation/gstin/${encodeURIComponent(gstin)}`,
  REVERIFY: (gstin: string) => `/taxation/gstin/${encodeURIComponent(gstin)}/reverify`,
} as const;

/** Shop RBAC / access paths. */
export const SHOP_ACCESS_ENDPOINTS = {
  ME_ACCESS: '/shops/me/access',
  RBAC: (shopId: string) => `/shops/${shopId}/rbac`,
  RBAC_POLICY: (shopId: string) => `/shops/${shopId}/rbac/policy`,
  RBAC_MEMBER: (shopId: string, userId: string) => `/shops/${shopId}/rbac/members/${userId}`,
  INVITATIONS: (shopId: string) => `/shops/${shopId}/invitations`,
  USERS_ALL: (shopId: string) => `/shops/${shopId}/users/all`,
} as const;

/** Invitation accept path. */
export const INVITATION_ENDPOINTS = {
  ACCEPT: (invitationId: string) => `/invitations/${invitationId}/accept`,
  MY_INVITATIONS: '/users/invitations',
} as const;

/** Shop registration and join-request paths. */
export const SHOP_ENDPOINTS = {
  REGISTER: '/shops/register',
  ACTIVE_SHOP: '/shops/active-shop',
  INVOICE_SETTINGS: '/shops/active-shop/invoice-settings',
  INVOICE_SETTINGS_PREVIEW: '/shops/active-shop/invoice-settings/preview',
  /** `kind` is `logo`, `signature` or `watermark`: PUT uploads, DELETE removes, GET is the image. */
  INVOICE_BRANDING_IMAGE: (kind: string) => `/shops/active-shop/invoice-settings/branding/${kind}`,
  INVOICE_SERIES: '/shops/active-shop/invoice-series',
  BY_ID: (shopId: string) => `/shops/${shopId}`,
  BY_OWNER_EMAIL: '/shops/by-owner-email',
  JOIN_REQUEST: '/shops/join-request',
  JOIN_REQUESTS: '/shops/join-requests',
  PROCESS_JOIN_REQUEST: (requestId: string) => `/shops/join-requests/${requestId}/process`,
  REFERRAL_VALIDATE: '/referrals/validate',
} as const;

/** User lookup paths (vendor/customer linking). */
export const USER_ENDPOINTS = {
  SEARCH: '/users/search',
} as const;

/** Served by the loyalty module. */
export const LOYALTY_ENDPOINTS = {
  SETTINGS: '/loyalty/settings',
  LOOKUP: '/loyalty/members/lookup',
  JOIN_CODE: '/loyalty/members/code',
  MEMBERS: '/loyalty/members',
  BILL: (purchaseId: string) => `/cart/${encodeURIComponent(purchaseId)}/loyalty`,
} as const;
