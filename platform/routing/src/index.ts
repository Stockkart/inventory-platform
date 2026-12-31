export type { NavIconName } from './lib/nav-icon-name';
export { NAV_ICON_NAMES } from './lib/nav-icon-name';
export type {
  LazyRouteModule,
  RouteModule,
  NavContribution,
  NavContributionItem,
  VerticalPlugin,
  VerticalPluginLoader,
  VerticalPluginSellSurface,
  VerticalPluginSellAction,
  SellActionSlotProps,
  SellActionControls,
  SellActionTable,
  SellActionCounter,
} from './lib/types';
export { VerticalSellActions } from './lib/VerticalSellActions';
export {
  DEFAULT_SKU_SCAN_SELL_PATH,
  DEFAULT_MENU_LIST_SELL_PATH,
  resolveSellPath,
  type SellPathPlugin,
} from './lib/sell-surface';
export {
  VerticalPluginProvider,
  useDashboardVerticalPlugin,
  useResolvedSellPath,
} from './lib/VerticalPluginContext';
export {
  composeDashboardRouteEntries,
  flattenRouteModules,
  joinRoutePath,
  type ComposedRouteEntry,
  type RoutePackageRegistration,
} from './lib/compose-routes';
export {
  mergeNavContributions,
  getDashboardNavRows,
  type DashboardMenuGroup,
  type DashboardMenuItem,
  type DashboardNavRow,
} from './lib/dashboard-nav';
export {
  KEYBOARD_NAV_ATTR,
  KEYBOARD_NAV_SKIP,
  KEYBOARD_NAV_GRID,
  runFormKeyboardNavigation,
  shouldSkipGlobalMainKeyboardNav,
  shouldSkipNestedFormKeyboardNav,
  shouldSkipContainerKeyboardNav,
} from './lib/formKeyboardNav';
export { FormKeyboardNavScope } from './lib/FormKeyboardNavScope';
export { isCustomerReturnEnabled, isVendorReturnEnabled } from './lib/capability-guards';
export { useCapabilityFeatureGuard } from './lib/useCapabilityFeatureGuard';
export {
  isScanSellHidePurchaseKey,
  shouldSkipScanSellHidePurchaseKey,
} from './lib/scan-sell-hotkeys';
export {
  usePageGuide,
  useActivePageGuide,
  requestPageGuideStart,
  onPageGuideStartRequest,
  resetPageGuidesForTests,
  guideTarget,
  PAGE_KEYS_GUIDE,
  SHELL_GUIDE_MARKS,
  type PageGuide,
  type PageGuideStep,
  type PageGuideStepAction,
  type ActivePageGuide,
} from './lib/pageGuides';
