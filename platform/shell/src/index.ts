export { shellOverviewRoutes } from './routes';
export { OverviewPage } from './lib/OverviewPage';
export { ThemeProvider, THEME_PRE_PAINT_SCRIPT, themeScope } from './lib/ThemeProvider';
export { ThemeMenu } from '@inventory-platform/ui-kit';
export { DashboardLayout } from './lib/DashboardLayout';
export { Toast } from './lib/Toast';
export { ToastProvider } from './lib/ToastProvider';
export {
  getDashboardMenuGroupsWithCapabilities,
  resolveSellPath,
  isCustomerReturnEnabled,
  isVendorReturnEnabled,
} from './lib/capabilityNav';
export {
  useResolvedSellPath,
  useDashboardVerticalPlugin,
  VerticalPluginProvider,
} from '@inventory-platform/routing';
export {
  filterDashboardMenuGroupsByAccess,
  canAccessDashboardPath,
  WORKER_HOME_PATH,
} from './lib/accessNav';
export { NotInShopPage, NOT_IN_SHOP_MESSAGE } from './lib/NotInShopPage';
export { AuthInitializer } from './lib/AuthInitializer';
export { ScrollbarReveal } from './lib/ScrollbarReveal';
export { CommandPalette } from './lib/CommandPalette';
export { KeyboardShortcutsModal } from './lib/KeyboardShortcutsModal';
export {
  DASHBOARD_HOTKEY,
  getDashboardModLabel,
  getQuickNavFooterHints,
  isModLetter,
  isQuickNavSlash,
  isShortcutsHelp,
  isScanSellHidePurchaseKey,
  shouldSkipScanSellHidePurchaseKey,
} from './lib/dashboardHotkeys';
export {
  favoriteShortcutMatches,
  loadFavoritePageShortcuts,
  refreshFavoriteLabels,
  saveFavoritePageShortcuts,
  type FavoritePageShortcut,
} from './lib/favoritePageShortcuts';
export {
  KEYBOARD_NAV_GRID,
  KEYBOARD_NAV_SKIP,
  runFormKeyboardNavigation,
  shouldSkipGlobalMainKeyboardNav,
  shouldSkipNestedFormKeyboardNav,
} from './lib/formKeyboardNav';
export { FormKeyboardNavScope } from './lib/FormKeyboardNavScope';
export {
  DashboardRouteGuard,
  useDashboardRouteGuard,
  type DashboardRouteGuardState,
} from './guards';
export { UserMenuShopSection } from './lib/UserMenuShopSection';
export { ShopSwitcher } from './lib/ShopSwitcher';
export { ContextualHelpPanel } from './lib/ContextualHelpPanel';
export { YouTubeHelpModal } from './lib/YouTubeHelpModal';
export { useCapabilityFeatureGuard } from './lib/useCapabilityFeatureGuard';
export { UpdateNotice, useDeviceUpdateStatus } from './lib/UpdateNotice';
export {
  usePageShortcuts,
  usePageShortcutList,
  type PageShortcut,
  type ResolvedShortcut,
} from './lib/pageShortcuts';
export { PageKeyStrip } from './lib/PageKeyStrip';
export {
  usePageGuide,
  useActivePageGuide,
  requestPageGuideStart,
  guideTarget,
  PAGE_KEYS_GUIDE,
  type PageGuide,
  type PageGuideStep,
} from './lib/pageGuides';
export { PageGuideHost } from './lib/PageGuideHost';
