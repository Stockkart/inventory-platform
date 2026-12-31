import { createElement } from 'react';
import {
  AppearanceSection,
  ShopVoucherSettings,
  registerProfileTab,
  useVouchersTabVisible,
} from '@inventory-platform/user';
import {
  BarcodeLabelLayoutSection,
  ProductCardLayoutSection,
  GRID_IDS,
  RateRulesSection,
  ShopLayoutColumnsSection,
  useRateRulesAvailable,
  PrintersSection,
  canPrintOnDevice,
} from '@inventory-platform/product';
import { HrSettingsSection } from '@inventory-platform/hr';

/**
 * Profile tabs contributed by domain packages that `core/user` must not import
 * directly (dependency direction: product → user is not allowed to be reversed).
 * The registry is the composition layer, so the wiring lives here.
 */
export const BARCODE_LABELS_PROFILE_TAB_ID = 'labels';
export const PRODUCT_CARDS_PROFILE_TAB_ID = 'cards';
export const PRODUCT_ENTRY_COLUMNS_PROFILE_TAB_ID = 'entry-columns';
export const RATE_RULES_PROFILE_TAB_ID = 'rate-rules';
/** Shop vouchers (`?tab=vouchers`); listed only for the owner of a cafe with table QR ordering. */
export const VOUCHERS_PROFILE_TAB_ID = 'vouchers';
/** HR settings tab (`?tab=hr`); always listed, the section itself handles read-only and access. */
export const HR_SETTINGS_PROFILE_TAB_ID = 'hr';
/** Printers of this computer (`?tab=printers`); listed only in the desktop app. */
export const PRINTERS_PROFILE_TAB_ID = 'printers';
/** Mode and accent for this browser (`?tab=appearance`); always listed, always last. */
export const APPEARANCE_PROFILE_TAB_ID = 'appearance';

let registered = false;

/**
 * Registers composed profile tabs into `core/user`'s profile tab registry.
 * Idempotent: safe to call from multiple modules / on both server and client
 * (the registry is a plain module, so calling at module load keeps SSR and
 * hydration of `/dashboard/profile` in sync).
 *
 * Extensions anchored on the same built-in tab keep registration order, so
 * "Product cards" lands directly after "Barcode labels", then "Product entry columns", then
 * "Rate rules".
 */
export function registerComposedProfileTabs(): void {
  if (registered) return;
  registered = true;
  registerProfileTab({
    id: BARCODE_LABELS_PROFILE_TAB_ID,
    label: 'Barcode labels',
    after: 'invoice',
    render: () => createElement(BarcodeLabelLayoutSection),
  });
  registerProfileTab({
    id: PRODUCT_CARDS_PROFILE_TAB_ID,
    label: 'Product cards',
    after: 'invoice',
    render: () => createElement(ProductCardLayoutSection),
  });
  registerProfileTab({
    id: PRODUCT_ENTRY_COLUMNS_PROFILE_TAB_ID,
    label: 'Product entry columns',
    after: 'invoice',
    render: () =>
      createElement(ShopLayoutColumnsSection, {
        gridId: GRID_IDS.PRODUCT_ENTRY,
        title: 'Product entry columns',
        description:
          'Choose the columns everyone in this shop sees on Product Entry. Hidden columns are hidden in grid and list view; order and width apply to grid view. Columns with a lock are required and cannot be hidden. Some columns only appear for certain billing or pricing modes.',
      }),
  });
  registerProfileTab({
    id: RATE_RULES_PROFILE_TAB_ID,
    label: 'Rate rules',
    after: 'invoice',
    render: () => createElement(RateRulesSection),
    // Hidden where the API says rate rules are off for the shop's vertical (cafe).
    useVisible: useRateRulesAvailable,
  });
  registerProfileTab({
    id: PRINTERS_PROFILE_TAB_ID,
    label: 'Printers',
    after: 'invoice',
    render: () => createElement(PrintersSection),
    useVisible: canPrintOnDevice,
  });
  registerProfileTab({
    id: VOUCHERS_PROFILE_TAB_ID,
    label: 'Vouchers',
    render: () => createElement(ShopVoucherSettings),
    useVisible: useVouchersTabVisible,
  });
  // No `after` anchor: HR goes last, after every built-in and product tab.
  registerProfileTab({
    id: HR_SETTINGS_PROFILE_TAB_ID,
    label: 'HR',
    render: () => createElement(HrSettingsSection),
    hrShops: true,
  });
  // Registered after HR with no anchor, so it is the last tab.
  registerProfileTab({
    id: APPEARANCE_PROFILE_TAB_ID,
    label: 'Appearance',
    render: () => createElement(AppearanceSection),
    hrShops: true,
  });
}
