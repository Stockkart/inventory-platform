import { useState, useContext, useEffect, useRef, useCallback, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import {
  useAuthStore,
  useIsHrShop,
  useShopVerticalId,
  useNotify,
  useShopCapabilitiesStore,
  useShopAccessStore,
} from '@inventory-platform/session';
import { useNotifications } from './useNotifications';
import { useFullscreen } from './useFullscreen';
import { keepToastOffLayers } from './keepToastOffLayers';
import { shopsApi } from '@inventory-platform/user/shops';
import { isWorkerRole } from '@inventory-platform/access';
import type { DashboardLayoutProps } from '@inventory-platform/shell/types';
import type { HeaderNotificationSource, ReminderNotification } from '@inventory-platform/contracts';
import type { Location as LocationType } from '@inventory-platform/user/types';
import {
  Alert,
  AppShell,
  media,
  useMatchMedia,
  Avatar,
  Box,
  BrandLogo,
  Button,
  CenteredLoader,
  FormField,
  Grid,
  IconButton,
  Inline,
  Input,
  Label,
  Link as UiLink,
  Modal,
  navGroupBlockClassName,
  navGroupChevronClassName,
  navGroupClassName,
  navGroupIconClassName,
  navGroupLabelClassName,
  navItemClassName,
  navItemCollapsedClassName,
  navItemIconClassName,
  navItemLabelClassName,
  navSubListClassName,
  PopoverPanel,
  PremiumCrown,
  shellChrome,
  Stack,
  Text,
  cn,
  ThemeMenu,
} from '@inventory-platform/ui-kit';
import { ToastProvider } from './ToastProvider';
import { getDashboardMenuGroupsWithCapabilities } from './capabilityNav';
import { ShopRequestsEndedContext } from './shopRequestsEnded';
import { lockedPlanFeatureForPath } from './planEntitlementNav';
import { CommandPalette } from './CommandPalette';
import { KeyboardShortcutsModal } from './KeyboardShortcutsModal';
import { useSidebarSwipe } from './useSidebarSwipe';
import {
  DASHBOARD_HOTKEY,
  getDashboardModLabel,
  isCalculatorToggle,
  isFullscreenHotkey,
  isModLetter,
  isQuickNavSlash,
  isShortcutsHelp,
} from './dashboardHotkeys';
import { DashboardCalculator } from './DashboardCalculator';
import { UserMenuShopSection } from './UserMenuShopSection';
import {
  favoriteShortcutMatches,
  keepHiddenFavorites,
  loadFavoritePageShortcuts,
  refreshFavoriteLabels,
  saveFavoritePageShortcuts,
  visibleFavoriteShortcuts,
} from './favoritePageShortcuts';
import type { FavoritePageShortcut } from './favoritePageShortcuts';
import {
  KEYBOARD_NAV_GRID,
  KEYBOARD_NAV_SKIP,
  runFormKeyboardNavigation,
  shouldSkipGlobalMainKeyboardNav,
} from './formKeyboardNav';
import {
  Menu,
  Bell,
  Headphones,
  Phone,
  Mail,
  MessageCircle,
  ChevronDown,
  ChevronUp,
  Calculator,
  Keyboard,
  Info,
  LogOut,
  TriangleAlert,
  CalendarClock,
  User,
  Maximize,
  Minimize,
  Search,
  Users,
  X,
} from 'lucide-react';
import { ContextualHelpPanel } from './ContextualHelpPanel';
import { NavIcon } from './NavIcon';
import { RouteChunkPreloader } from './RouteChunkPreloader';
import { UpdateNotice } from './UpdateNotice';
import { PrinterPrompt } from './PrinterPrompt';
import { PageKeyStrip } from './PageKeyStrip';
import { PageGuideHost } from './PageGuideHost';
import { SHELL_GUIDE_MARKS } from '@inventory-platform/routing';
import { usePageShortcutList } from './pageShortcuts';

/**
 * Discovery hint, once per browser *session*. sessionStorage rather than
 * localStorage on purpose: a permanent flag that gets set without the toast ever
 * being seen silently kills the hint forever, with no in-app way to reset it.
 * Transition toasts are not gated by this at all — they fire every time.
 */
const FULLSCREEN_HINT_SHOWN = 'sk.fullscreen.hintShown';

/** sessionStorage throws in some privacy modes; a hint must never break the shell. */
function readSessionFlag(key: string): boolean {
  try {
    return sessionStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeSessionFlag(key: string): void {
  try {
    sessionStorage.setItem(key, '1');
  } catch {
    /* hint was shown anyway; it will simply offer itself again */
  }
}

function isTypingInField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  // The calculator owns its own keys. This listener is capture-phase, so it would
  // otherwise take '/' and '?' before the panel ever sees them.
  if (target.closest('[data-sk-keyboard-scope="calculator"]')) return true;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return Boolean(target.closest('[contenteditable="true"]'));
}

function navItemMatchesCurrentPath(itemPath: string, currentPath: string): boolean {
  return (
    currentPath === itemPath ||
    (itemPath !== '/dashboard' && currentPath.startsWith(`${itemPath}/`))
  );
}

function bestMatchingNavItemPath(
  items: Array<{ path: string }>,
  currentPath: string,
): string | undefined {
  return items
    .filter((i) => navItemMatchesCurrentPath(i.path, currentPath))
    .sort((a, b) => b.path.length - a.path.length)[0]?.path;
}

const NO_DOMAIN_NOTIFICATIONS: HeaderNotificationSource = {
  items: [],
  markRead: () => undefined,
  clearAll: () => undefined,
};
const NO_STOCK_ROWS: ReminderNotification[] = [];

function useNoDomainNotifications(): HeaderNotificationSource {
  return NO_DOMAIN_NOTIFICATIONS;
}

/** One row of the header bell: a reminder, a low-stock alert or a domain (HR) notification. */
type BellRow = {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  read: boolean;
  kind: 'low-stock' | 'reminder' | 'domain';
  path?: string;
};

function newestFirst(a: BellRow, b: BellRow) {
  return (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0);
}

export function DashboardLayout({
  children,
  verticalPlugin = null,
  baseMenuGroups,
  planEntitlements = null,
  renderPlanLocked,
  useDomainNotifications = useNoDomainNotifications,
}: DashboardLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, shop, logout, isLoading } = useAuthStore();
  const fetchCapabilities = useShopCapabilitiesStore((s) => s.fetchCapabilities);
  const shopCapabilities = useShopCapabilitiesStore((s) =>
    user?.shopId ? s.byShopId[user.shopId] : undefined,
  );
  const hrShop = useIsHrShop();
  const shopVerticalId = useShopVerticalId();
  const fetchAccess = useShopAccessStore((s) => s.fetchAccess);
  const shopAccess = useShopAccessStore((s) =>
    user?.shopId ? s.byShopId[user.shopId] : undefined,
  );

  useEffect(() => {
    if (user?.shopId) {
      void fetchCapabilities();
      void fetchAccess();
    }
  }, [user?.shopId, fetchCapabilities, fetchAccess]);

  useEffect(() => {
    const onFocus = () => {
      if (user?.shopId) {
        void fetchAccess({ force: true });
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [user?.shopId, fetchAccess]);

  const [sidebarOpen, setSidebarOpen] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia(media.belowLaptop).matches ? false : true,
  );
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [showNotificationMenu, setShowNotificationMenu] = useState(false);
  const [contextualHelpOpen, setContextualHelpOpen] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(
    () => new Set(['overview', 'products']),
  );
  const [supportOpen, setSupportOpen] = useState(false);
  const [chatMessage, setChatMessage] = useState('');
  const [chatMessages, setChatMessages] = useState<{ text: string; from: 'user' | 'support' }[]>(
    [],
  );
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editTagline, setEditTagline] = useState('');
  const [editLocation, setEditLocation] = useState<LocationType>({
    primaryAddress: '',
    secondaryAddress: '',
    state: '',
    city: '',
    pin: '',
    country: 'IND',
  });

  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [shortcutsHelpOpen, setShortcutsHelpOpen] = useState(false);
  const [calculatorOpen, setCalculatorOpen] = useState(false);

  const {
    isFullscreen,
    isSupported: fullscreenSupported,
    toggleFullscreen,
    exitFullscreen,
  } = useFullscreen();
  // Keys the open page declared; the strip at the bottom shows them (platform/shell pageShortcuts).
  const pageShortcuts = usePageShortcutList();
  // null means "first render", so mounting outside full screen is not mistaken
  // for having just exited it.
  const prevFullscreen = useRef<boolean | null>(null);

  const [favoritePageShortcuts, setFavoritePageShortcuts] = useState<FavoritePageShortcut[]>(() =>
    loadFavoritePageShortcuts(),
  );

  const userMenuRef = useRef<HTMLElement>(null);
  const notificationMenuRef = useRef<HTMLElement>(null);
  const mainContentRef = useRef<HTMLElement>(null);

  const modLabel = useMemo(() => getDashboardModLabel(), []);

  // Names the hotkey rather than Esc: Esc is reserved by the browser for *leaving*
  // full screen and grants no user activation, so it can never start it.
  const fullscreenEnterHint = `Press ${modLabel}+Shift+F for full screen`;
  const fullscreenExitHint = 'Press Esc to exit full screen';

  /*
   * Driven by `isFullscreen` changing rather than by the click, so every route in
   * and out is covered — the header button, the hotkey, Esc, the macOS green
   * button — without any of them needing their own toast call. The browser raises
   * `fullscreenchange`, useFullscreen syncs state, and this reacts.
   */
  useEffect(() => {
    // Stay quiet while unauthenticated — no point advertising shortcuts to someone
    // who is about to be redirected to login.
    if (!user || !fullscreenSupported) return;

    if (prevFullscreen.current === null) {
      // First render: discovery hint, once per browser session rather than
      // forever, so it can resurface instead of being lost to a stale flag.
      if (!isFullscreen && !readSessionFlag(FULLSCREEN_HINT_SHOWN)) {
        useNotify.info(fullscreenEnterHint);
        writeSessionFlag(FULLSCREEN_HINT_SHOWN);
      }
    } else if (prevFullscreen.current !== isFullscreen) {
      // A real transition, in either direction.
      useNotify.info(isFullscreen ? fullscreenExitHint : fullscreenEnterHint);
    }

    prevFullscreen.current = isFullscreen;
  }, [isFullscreen, user, fullscreenSupported, fullscreenEnterHint, fullscreenExitHint]);

  // The tip sits in the top corner, over a page layer's header and close button (Dine In's order
  // panel): while a layer is open it is taken away (cafe-dine-in-ux F8).
  useEffect(() => keepToastOffLayers(fullscreenEnterHint), [fullscreenEnterHint]);

  const filteredMenuGroups = useMemo(
    () =>
      getDashboardMenuGroupsWithCapabilities(
        baseMenuGroups,
        user?.role,
        shopCapabilities ?? null,
        shopAccess ?? null,
        verticalPlugin ?? null,
        planEntitlements,
        hrShop,
      ),
    [
      baseMenuGroups,
      user?.role,
      shopCapabilities,
      shopAccess,
      verticalPlugin,
      planEntitlements,
      hrShop,
    ],
  );

  // A screen the plan lacks stays reachable from the menu; its page is replaced by the upgrade
  // screen, so it never asks the API and shows a refusal.
  const lockedFeature = lockedPlanFeatureForPath(
    baseMenuGroups,
    location.pathname,
    planEntitlements,
  );

  const navRowsForPalette = useMemo(
    () =>
      filteredMenuGroups.flatMap((group) =>
        group.items.map((item) => ({ ...item, groupLabel: group.label })),
      ),
    [filteredMenuGroups],
  );

  const favoritesNav = useMemo(
    () => visibleFavoriteShortcuts(favoritePageShortcuts, navRowsForPalette),
    [favoritePageShortcuts, navRowsForPalette],
  );

  useEffect(() => {
    saveFavoritePageShortcuts(favoritePageShortcuts);
  }, [favoritePageShortcuts]);

  // An HR-only shop still needs the live stream (HR signals), but not its stock and reminder rows.
  // Those are stored per device, so they can be another shop's: hidden here, never cleared.
  const stockBell = useNotifications(user?.shopId ?? undefined);
  const { markAsRead, clearAll } = stockBell;
  // A worker's page is not held for the shop type, so these rows are, until it is known or both
  // requests for it have ended.
  const shopRequestsEnded = useContext(ShopRequestsEndedContext);
  const holdStockRows =
    hrShop || (isWorkerRole(user?.role) && shopVerticalId === undefined && !shopRequestsEnded);
  const notifications = holdStockRows ? NO_STOCK_ROWS : stockBell.notifications;
  const unreadCount = holdStockRows ? 0 : stockBell.unreadCount;
  const domainNotifications = useDomainNotifications();
  const bellRows = useMemo<BellRow[]>(
    () =>
      [
        ...notifications.map((n) => ({
          ...n,
          kind: n.type === 'INVENTORY_LOW' ? ('low-stock' as const) : ('reminder' as const),
        })),
        ...domainNotifications.items.map((n) => ({ ...n, kind: 'domain' as const })),
      ].sort(newestFirst),
    [notifications, domainNotifications.items],
  );
  const bellUnread = unreadCount + domainNotifications.items.filter((n) => !n.read).length;

  useEffect(() => {
    if (shop?.name) {
      localStorage.setItem('shopName', shop.name);
    }
  }, [shop]);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setUserMenuOpen(false);
      }
      if (notificationMenuRef.current && !notificationMenuRef.current.contains(target)) {
        setShowNotificationMenu(false);
      }
    };

    if (userMenuOpen || showNotificationMenu) {
      document.addEventListener('mousedown', handleOutside);
    }

    return () => document.removeEventListener('mousedown', handleOutside);
  }, [userMenuOpen, showNotificationMenu]);

  const handleNotificationClick = useCallback(
    (row: BellRow) => {
      if (row.kind === 'domain') {
        if (!row.read) domainNotifications.markRead(row.id);
        setShowNotificationMenu(false);
        if (row.path) navigate(row.path);
        return;
      }
      const id = row.id;
      const n = notifications.find((n) => n.id === id);
      if (!n) return;

      markAsRead(id);

      if (n.type === 'REMINDER_DUE') {
        navigate('/dashboard/reminders', {
          state: { fromNotification: true, reminderId: id },
        });
      }

      if (n.type === 'INVENTORY_LOW') {
        navigate('/dashboard/inventory-alert', {
          state: { fromNotification: true, inventoryId: id },
        });
      }

      setShowNotificationMenu(false);
    },
    [notifications, markAsRead, navigate, domainNotifications],
  );

  const currentPath = location.pathname;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Cmd/Ctrl+Shift+F drives the Fullscreen API, so the header icon and the
      // exit hint track it. Handled before the typing guard on purpose: the combo
      // types no character, so it should work with the cursor in an input.
      if (isFullscreenHotkey(e)) {
        e.preventDefault();
        void toggleFullscreen();
        return;
      }
      if (isModLetter(e, DASHBOARD_HOTKEY.quickNavToggleModKey)) {
        e.preventDefault();
        setCommandPaletteOpen((open) => !open);
        setShortcutsHelpOpen(false);
        return;
      }
      if (commandPaletteOpen || shortcutsHelpOpen) return;

      // Browsers are meant to leave fullscreen on Escape on their own. When that
      // does not happen the user is stuck with only the header button, so exit
      // explicitly. No-ops when not in fullscreen, and no preventDefault, so any
      // other Escape consumer still gets the key.
      if (e.key === DASHBOARD_HOTKEY.closeOverlay) {
        void exitFullscreen();
      }

      // Not gated on `inField`: Alt+C types no character, and reaching for the
      // calculator with the cursor in a price field is the point of the shortcut.
      if (isCalculatorToggle(e)) {
        e.preventDefault();
        setCalculatorOpen((open) => !open);
        return;
      }

      const inField = isTypingInField(e.target);
      if (isModLetter(e, DASHBOARD_HOTKEY.toggleSidebarModKey)) {
        if (inField) return;
        e.preventDefault();
        setSidebarOpen((s) => !s);
        return;
      }
      if (!inField && isQuickNavSlash(e)) {
        e.preventDefault();
        setCommandPaletteOpen(true);
        return;
      }
      if (!inField && isShortcutsHelp(e)) {
        e.preventDefault();
        setShortcutsHelpOpen(true);
        return;
      }
      if (!inField) {
        const fav = favoritesNav.find((f) => favoriteShortcutMatches(e, f));
        if (fav) {
          e.preventDefault();
          navigate(fav.path);
        }
      } else {
        const fav = favoritesNav.find(
          (f) => f.binding.kind === 'fn' && favoriteShortcutMatches(e, f),
        );
        if (fav) {
          e.preventDefault();
          navigate(fav.path);
        }
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [
    commandPaletteOpen,
    shortcutsHelpOpen,
    favoritesNav,
    navigate,
    toggleFullscreen,
    exitFullscreen,
  ]);

  // Sidebar search: a page matches on its own name or its group's name.
  const [navQuery, setNavQuery] = useState('');
  const navSearchRef = useRef<HTMLInputElement>(null);
  const navSearchGroups = useMemo(() => {
    const q = navQuery.trim().toLowerCase();
    if (!q) return filteredMenuGroups;
    return filteredMenuGroups
      .map((group) =>
        group.label.toLowerCase().includes(q)
          ? group
          : { ...group, items: group.items.filter((i) => i.label.toLowerCase().includes(q)) },
      )
      .filter((group) => group.items.length > 0);
  }, [filteredMenuGroups, navQuery]);
  const navSearchMatches = useMemo(
    () => (navQuery.trim() ? navSearchGroups.flatMap((g) => g.items) : []),
    [navSearchGroups, navQuery],
  );

  const allMenuItems = useMemo(
    () => filteredMenuGroups.flatMap((g) => g.items),
    [filteredMenuGroups],
  );

  const preloadPaths = useMemo(() => allMenuItems.map((i) => i.path), [allMenuItems]);

  const activeNavPath = useMemo(
    () => bestMatchingNavItemPath(allMenuItems, currentPath),
    [allMenuItems, currentPath],
  );

  const currentPageLabel = useMemo(() => {
    const match = allMenuItems.find((i) => i.path === activeNavPath);
    return match?.label ?? 'Dashboard';
  }, [allMenuItems, activeNavPath]);

  const isPathInGroup = useCallback(
    (groupId: string, path: string) => {
      const group = filteredMenuGroups.find((g) => g.id === groupId);
      return group?.items.some((i) => navItemMatchesCurrentPath(i.path, path)) ?? false;
    },
    [filteredMenuGroups],
  );

  useEffect(() => {
    const groupWithPath = filteredMenuGroups.find((g) =>
      g.items.some((i) => navItemMatchesCurrentPath(i.path, currentPath)),
    );
    if (groupWithPath) {
      setExpandedGroups(new Set([groupWithPath.id]));
    }
  }, [currentPath, filteredMenuGroups]);

  const toggleGroup = useCallback((groupId: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate('/login');
    }
  };

  const closeEditModal = useCallback(() => {
    setEditModalOpen(false);
    setEditError(null);
  }, []);

  useEffect(() => {
    if (!editModalOpen || !user?.shopId) return;
    setEditLoading(true);
    setEditError(null);
    shopsApi
      .getShop(user.shopId)
      .then((shop) => {
        setEditTagline(shop.tagline ?? '');
        setEditLocation(
          shop.location
            ? {
                primaryAddress: shop.location.primaryAddress ?? '',
                secondaryAddress: shop.location.secondaryAddress ?? '',
                state: shop.location.state ?? '',
                city: shop.location.city ?? '',
                pin: shop.location.pin ?? '',
                country: shop.location.country ?? 'IND',
              }
            : {
                primaryAddress: '',
                secondaryAddress: '',
                state: '',
                city: '',
                pin: '',
                country: 'IND',
              },
        );
      })
      .catch((err) => {
        setEditError(err instanceof Error ? err.message : 'Failed to load shop');
      })
      .finally(() => setEditLoading(false));
  }, [editModalOpen, user?.shopId]);

  const handleSaveEdit = useCallback(async () => {
    if (!user?.shopId) return;
    setEditSaving(true);
    setEditError(null);
    try {
      await shopsApi.updateShop(user.shopId, {
        tagline: editTagline.trim() || undefined,
        location: {
          primaryAddress: editLocation.primaryAddress.trim(),
          secondaryAddress: editLocation.secondaryAddress?.trim() || undefined,
          state: editLocation.state.trim(),
          city: editLocation.city.trim(),
          pin: editLocation.pin.trim(),
          country: editLocation.country.trim() || 'IND',
        },
      });
      closeEditModal();
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update shop');
    } finally {
      setEditSaving(false);
    }
  }, [user?.shopId, editTagline, editLocation, closeEditModal]);

  const handleChatSend = () => {
    if (!chatMessage.trim()) return;
    setChatMessages((prev) => [...prev, { text: chatMessage.trim(), from: 'user' }]);
    setChatMessage('');
    setTimeout(() => {
      setChatMessages((prev) => [
        ...prev,
        {
          text: 'Thanks for reaching out! Our team will respond shortly. (Chat integration coming soon)',
          from: 'support',
        },
      ]);
    }, 500);
  };

  const isMobile = useMatchMedia(media.phone);
  const belowLaptop = useMatchMedia(media.belowLaptop);
  const isTouch = useMatchMedia(media.touch);
  useSidebarSwipe({
    enabled: belowLaptop && isTouch,
    open: sidebarOpen,
    onOpen: () => setSidebarOpen(true),
    onClose: () => setSidebarOpen(false),
  });

  return (
    <>
      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        navRows={navRowsForPalette}
        modLabel={modLabel}
      />
      <KeyboardShortcutsModal
        open={shortcutsHelpOpen}
        onClose={() => setShortcutsHelpOpen(false)}
        modLabel={modLabel}
        navRows={navRowsForPalette}
        favorites={favoritesNav}
        onFavoritesChange={(next) =>
          setFavoritePageShortcuts((saved) =>
            keepHiddenFavorites(
              saved,
              favoritesNav,
              refreshFavoriteLabels(next, navRowsForPalette),
            ),
          )
        }
      />
      <ContextualHelpPanel
        open={contextualHelpOpen}
        onClose={() => setContextualHelpOpen(false)}
        currentPath={currentPath}
        pageLabel={currentPageLabel}
      />
      <PageGuideHost />
      <ToastProvider />
      <RouteChunkPreloader navPaths={preloadPaths} />
      {/* Keyed by shop: a switch saves the old shop's tape and loads the new one's. */}
      <DashboardCalculator
        key={user?.shopId ?? 'no-shop'}
        shopId={user?.shopId ?? null}
        open={calculatorOpen}
        onOpenChange={setCalculatorOpen}
      />
      <AppShell
        collapsed={!sidebarOpen}
        mobileOpen={sidebarOpen && isMobile}
        onMobileClose={() => setSidebarOpen(false)}
        footer={pageShortcuts.length > 0 ? <PageKeyStrip /> : undefined}
        mobileMenuButton={
          !sidebarOpen && isMobile ? (
            <IconButton
              label="Open menu"
              size="sm"
              className={shellChrome.mobileMenuFab}
              onClick={() => setSidebarOpen(true)}
            >
              <Menu size={18} />
            </IconButton>
          ) : undefined
        }
        sidebar={
          <>
            <Inline
              justify={sidebarOpen ? 'between' : 'center'}
              align="center"
              gap="xs"
              width="full"
              className={
                sidebarOpen
                  ? shellChrome.sidebarHeader
                  : `${shellChrome.sidebarHeader} ${shellChrome.sidebarHeaderCollapsed}`
              }
            >
              <Link
                to="/"
                className={
                  sidebarOpen
                    ? shellChrome.sidebarBrandLink
                    : `${shellChrome.sidebarBrandLink} ${shellChrome.sidebarBrandLinkCollapsed}`
                }
              >
                <BrandLogo
                  variant={sidebarOpen ? 'wordmark' : 'mark'}
                  className={
                    sidebarOpen
                      ? shellChrome.sidebarLogo
                      : `${shellChrome.sidebarLogo} ${shellChrome.sidebarLogoCollapsed}`
                  }
                />
              </Link>

              <IconButton
                label="Toggle sidebar"
                size="sm"
                className={
                  sidebarOpen
                    ? shellChrome.sidebarToggle
                    : `${shellChrome.sidebarToggle} ${shellChrome.sidebarToggleCollapsed}`
                }
                onClick={() => setSidebarOpen((s) => !s)}
              >
                <Menu size={18} />
              </IconButton>
            </Inline>

            {/* Sidebar search: typing filters the menu below in place. */}
            <Box
              className={shellChrome.sidebarSearchWrap}
              data-guide={SHELL_GUIDE_MARKS.pageSearch}
            >
              {sidebarOpen ? (
                <Box className={shellChrome.sidebarSearch}>
                  <Search size={15} className={shellChrome.sidebarSearchIcon} aria-hidden />
                  <Input
                    ref={navSearchRef}
                    type="search"
                    value={navQuery}
                    onChange={(e) => setNavQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.stopPropagation();
                        setNavQuery('');
                      } else if (e.key === 'Enter' && navSearchMatches.length > 0) {
                        e.preventDefault();
                        navigate(navSearchMatches[0].path);
                        setNavQuery('');
                        navSearchRef.current?.blur();
                      }
                    }}
                    placeholder="Search pages"
                    aria-label="Search pages"
                    autoComplete="off"
                    spellCheck={false}
                    className={shellChrome.sidebarSearchInput}
                  />
                  {navQuery && (
                    <IconButton
                      label="Clear search"
                      size="sm"
                      className={shellChrome.sidebarSearchClear}
                      onClick={() => {
                        setNavQuery('');
                        navSearchRef.current?.focus();
                      }}
                    >
                      <X size={14} />
                    </IconButton>
                  )}
                </Box>
              ) : (
                <IconButton
                  label="Search pages"
                  size="sm"
                  className={shellChrome.sidebarSearchCollapsedButton}
                  onClick={() => {
                    setSidebarOpen(true);
                    requestAnimationFrame(() => navSearchRef.current?.focus());
                  }}
                >
                  <Search size={15} />
                </IconButton>
              )}
            </Box>

            <Box as="nav" className={shellChrome.sidebarNav} data-guide={SHELL_GUIDE_MARKS.menu}>
              {sidebarOpen && navQuery.trim() && navSearchGroups.length === 0 ? (
                <Text variant="micro" className={shellChrome.sidebarSearchEmpty}>
                  No pages match
                </Text>
              ) : sidebarOpen ? (
                navSearchGroups.map((group) => {
                  const isExpanded =
                    Boolean(navQuery.trim()) ||
                    expandedGroups.has(group.id) ||
                    isPathInGroup(group.id, currentPath);
                  return (
                    <Box key={group.id} className={navGroupBlockClassName}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => toggleGroup(group.id)}
                        aria-expanded={isExpanded}
                        fullWidth
                        align="start"
                        className={navGroupClassName()}
                      >
                        <Box as="span" className={navGroupIconClassName}>
                          <NavIcon name={group.icon} size="sm" />
                        </Box>
                        <Text as="span" variant="micro" className={navGroupLabelClassName}>
                          {group.label}
                        </Text>
                        <ChevronDown
                          size={13}
                          strokeWidth={1.75}
                          className={navGroupChevronClassName(isExpanded)}
                        />
                      </Button>
                      {isExpanded && (
                        <Box className={navSubListClassName}>
                          {group.items.map((item) => (
                            <Link
                              key={item.path}
                              to={item.path}
                              className={navItemClassName(item.path === activeNavPath)}
                              onClick={() => setNavQuery('')}
                            >
                              <Box
                                as="span"
                                className={navItemIconClassName(item.path === activeNavPath)}
                              >
                                <NavIcon name={item.icon} size="sm" />
                              </Box>
                              <Text as="span" variant="micro" className={navItemLabelClassName}>
                                {item.label}
                              </Text>
                              {item.planLocked ? (
                                <PremiumCrown
                                  label="Upgrade to unlock"
                                  className={shellChrome.navItemCrown}
                                />
                              ) : null}
                            </Link>
                          ))}
                        </Box>
                      )}
                    </Box>
                  );
                })
              ) : (
                <Stack gap="xs" padding="sm">
                  {allMenuItems.map((item) => (
                    <Link
                      key={item.path}
                      to={item.path}
                      title={item.planLocked ? `${item.label} (upgrade to unlock)` : item.label}
                      className={navItemCollapsedClassName(item.path === activeNavPath)}
                    >
                      <Box as="span" className={navItemIconClassName(false, true)}>
                        <NavIcon name={item.icon} size="sm" />
                      </Box>
                      {item.planLocked ? (
                        <PremiumCrown className={shellChrome.navItemCrownCollapsed} />
                      ) : null}
                    </Link>
                  ))}
                </Stack>
              )}
            </Box>

            <Box className={shellChrome.sidebarFooter}>
              <Button
                type="button"
                variant="ghost"
                fullWidth
                align={sidebarOpen ? 'start' : 'center'}
                className={
                  sidebarOpen
                    ? shellChrome.supportToggle
                    : `${shellChrome.supportToggle} ${shellChrome.supportToggleCollapsed}`
                }
                onClick={() => {
                  if (!sidebarOpen) {
                    setSidebarOpen(true);
                    setSupportOpen(true);
                  } else {
                    setSupportOpen((o) => !o);
                  }
                }}
                aria-expanded={supportOpen}
                title="Support"
              >
                <Headphones size={16} className={shellChrome.supportIcon} />
                {sidebarOpen && (
                  <>
                    <Text as="span" variant="micro" className={shellChrome.supportToggleLabel}>
                      Support
                    </Text>
                    {supportOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </>
                )}
              </Button>

              {supportOpen && sidebarOpen && (
                <Box
                  padding="sm"
                  rounded="md"
                  border
                  className={shellChrome.supportPanel}
                  {...{ 'data-keyboard-nav': KEYBOARD_NAV_SKIP }}
                >
                  <Stack gap="md">
                    <Stack gap="xs">
                      <Inline gap="xs" align="center">
                        <Phone size={14} className={shellChrome.supportIcon} />
                        <Text variant="overline" color="secondary">
                          Call us
                        </Text>
                      </Inline>
                      <UiLink href="tel:+919828606899">+91-9828606899</UiLink>
                      <UiLink href="tel:+918800107393">+91-8800107393</UiLink>
                    </Stack>

                    <Stack gap="xs">
                      <Inline gap="xs" align="center">
                        <Mail size={14} className={shellChrome.supportIcon} />
                        <Text variant="overline" color="secondary">
                          Email
                        </Text>
                      </Inline>
                      <UiLink href="mailto:stockkartofficial@gmail.com">
                        stockkartofficial@gmail.com
                      </UiLink>
                    </Stack>

                    <Stack gap="xs">
                      <Inline gap="xs" align="center">
                        <MessageCircle size={14} className={shellChrome.supportIcon} />
                        <Text variant="overline" color="secondary">
                          Instant online support
                        </Text>
                      </Inline>
                      <Stack gap="sm" mt="sm">
                        <Box padding="sm" rounded="sm" className={shellChrome.chatThread}>
                          {chatMessages.length === 0 ? (
                            <Text variant="caption" color="secondary">
                              Start a conversation. We&apos;ll integrate with backend soon.
                            </Text>
                          ) : (
                            chatMessages.map((m, i) => (
                              <Box
                                key={i}
                                className={`${shellChrome.chatBubble} ${
                                  m.from === 'user'
                                    ? shellChrome.chatBubbleUser
                                    : shellChrome.chatBubbleSupport
                                }`}
                              >
                                {m.text}
                              </Box>
                            ))
                          )}
                        </Box>
                        <Inline gap="sm" width="full">
                          <Input
                            type="text"
                            placeholder="Type your message..."
                            value={chatMessage}
                            onChange={(e) => setChatMessage(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleChatSend()}
                            className={shellChrome.chatInput}
                          />
                          <Button
                            type="button"
                            variant="solid"
                            size="sm"
                            onClick={handleChatSend}
                            aria-label="Send message"
                          >
                            Send
                          </Button>
                        </Inline>
                      </Stack>
                    </Stack>
                  </Stack>
                </Box>
              )}
            </Box>
          </>
        }
        header={
          <Box
            className={
              isMobile
                ? `${shellChrome.headerBar} ${shellChrome.headerBarCompact}`
                : shellChrome.headerBar
            }
          >
            <Inline justify="between" align="center" gap="md" height="full" width="full">
              <Text
                as="span"
                role="heading"
                aria-level={1}
                variant="title"
                weight="semibold"
                className={shellChrome.headerTitle}
              >
                {currentPageLabel}
              </Text>

              <Inline align="center" gap="none" className={shellChrome.headerActions}>
                <Inline gap="xs" align="center" data-guide={SHELL_GUIDE_MARKS.tools}>
                  <IconButton
                    label="Help for this page"
                    size="sm"
                    shape="circle"
                    className={shellChrome.headerIconButton}
                    onClick={() => {
                      setShowNotificationMenu(false);
                      setContextualHelpOpen(true);
                    }}
                    title="Help for this page"
                  >
                    <Info size={18} aria-hidden />
                  </IconButton>

                  <Box ref={notificationMenuRef} position="relative">
                    <IconButton
                      label="Notifications"
                      size="sm"
                      shape="circle"
                      className={shellChrome.headerIconButton}
                      onClick={() => {
                        setUserMenuOpen(false);
                        setShowNotificationMenu((o) => !o);
                      }}
                    >
                      <Bell size={18} aria-hidden />
                      {bellUnread > 0 ? (
                        <Box
                          as="span"
                          className={shellChrome.notificationBadge}
                          aria-label={`${bellUnread} unread notifications`}
                        >
                          {bellUnread > 99 ? '99+' : bellUnread}
                        </Box>
                      ) : null}
                    </IconButton>

                    {showNotificationMenu && (
                      <PopoverPanel variant="notification">
                        <Box className={shellChrome.notificationPanelHeader}>
                          <Text as="h2" className={shellChrome.notificationPanelTitle}>
                            Notifications
                          </Text>
                          <Box className={shellChrome.notificationPanelMeta}>
                            {bellUnread > 0 ? (
                              <Box as="span" className={shellChrome.notificationUnreadCount}>
                                {bellUnread > 99 ? '99+' : bellUnread}
                              </Box>
                            ) : null}
                            {bellRows.length > 0 ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className={shellChrome.notificationClearBtn}
                                onClick={() => {
                                  if (!holdStockRows) clearAll();
                                  domainNotifications.clearAll();
                                }}
                              >
                                Clear all
                              </Button>
                            ) : null}
                          </Box>
                        </Box>

                        {bellRows.length === 0 ? (
                          <Box className={shellChrome.notificationEmpty}>
                            <Text as="p" className={shellChrome.notificationEmptyTitle}>
                              You’re all caught up
                            </Text>
                            <Text as="p" className={shellChrome.notificationEmptyHint}>
                              {hrShop
                                ? 'HR requests show up here.'
                                : 'Low-stock alerts, reminders and HR requests show up here.'}
                            </Text>
                          </Box>
                        ) : (
                          <Box className={shellChrome.notificationPanelList}>
                            {bellRows.map((n) => {
                              const isLowStock = n.kind === 'low-stock';
                              return (
                                <Button
                                  key={n.id}
                                  type="button"
                                  variant="ghost"
                                  fullWidth
                                  align="start"
                                  className={cn(
                                    shellChrome.notificationRow,
                                    !n.read && shellChrome.notificationRowUnread,
                                  )}
                                  onClick={() => handleNotificationClick(n)}
                                >
                                  <Box
                                    as="span"
                                    className={cn(
                                      shellChrome.notificationTypeIcon,
                                      isLowStock
                                        ? shellChrome.notificationTypeIconLow
                                        : shellChrome.notificationTypeIconReminder,
                                    )}
                                    aria-hidden
                                  >
                                    {isLowStock ? (
                                      <TriangleAlert size={14} strokeWidth={2.25} />
                                    ) : n.kind === 'domain' ? (
                                      <Users size={14} strokeWidth={2.25} />
                                    ) : (
                                      <CalendarClock size={14} strokeWidth={2.25} />
                                    )}
                                  </Box>
                                  <Box className={shellChrome.notificationRowBody}>
                                    <Box className={shellChrome.notificationRowTop}>
                                      <Text as="span" className={shellChrome.notificationRowTitle}>
                                        {n.title}
                                      </Text>
                                      {!n.read ? (
                                        <Box className={shellChrome.unreadDot} aria-hidden />
                                      ) : null}
                                    </Box>
                                    {n.message ? (
                                      <Text as="p" className={shellChrome.notificationRowMessage}>
                                        {n.message}
                                      </Text>
                                    ) : null}
                                  </Box>
                                </Button>
                              );
                            })}
                          </Box>
                        )}
                      </PopoverPanel>
                    )}
                  </Box>

                  <IconButton
                    label="Calculator"
                    size="sm"
                    shape="circle"
                    aria-pressed={calculatorOpen}
                    className={shellChrome.headerIconButton}
                    onClick={() => setCalculatorOpen((open) => !open)}
                    title="Calculator (Alt+C)"
                  >
                    <Calculator size={18} aria-hidden />
                  </IconButton>

                  <IconButton
                    label="Keyboard shortcuts"
                    size="sm"
                    shape="circle"
                    className={`${shellChrome.headerIconButton} ${shellChrome.headerIconDesktopOnly}`}
                    onClick={() => setShortcutsHelpOpen(true)}
                    title={`Keyboard shortcuts (${DASHBOARD_HOTKEY.shortcutsHelp})`}
                  >
                    <Keyboard size={18} aria-hidden />
                  </IconButton>

                  <IconButton
                    label={isFullscreen ? 'Exit full screen' : 'Full screen'}
                    size="sm"
                    shape="circle"
                    aria-pressed={isFullscreen}
                    className={`${shellChrome.headerIconButton} ${shellChrome.headerIconDesktopOnly}`}
                    onClick={() => void toggleFullscreen()}
                    title={
                      isFullscreen
                        ? `Exit full screen (Esc or ${modLabel}+Shift+F)`
                        : `Full screen (${modLabel}+Shift+F)`
                    }
                  >
                    {isFullscreen ? (
                      <Minimize size={18} aria-hidden />
                    ) : (
                      <Maximize size={18} aria-hidden />
                    )}
                  </IconButton>
                </Inline>

                <Box aria-hidden className={shellChrome.headerDivider} />

                <Inline gap="sm" align="center" minWidth="0">
                  <ThemeMenu
                    size="sm"
                    variant="outline"
                    className={shellChrome.headerThemeToggle}
                  />

                  <Box ref={userMenuRef} position="relative" minWidth="0">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => setUserMenuOpen((o) => !o)}
                      disabled={isLoading}
                      className={shellChrome.headerUserTrigger}
                    >
                      <Avatar name={user?.name || user?.email || 'User'} size="sm" />
                      <Text
                        as="span"
                        variant="caption"
                        weight="medium"
                        truncate
                        className={shellChrome.headerUserName}
                      >
                        {user?.name || user?.email || 'User'}
                      </Text>
                    </Button>

                    {userMenuOpen && (
                      <PopoverPanel variant="userMenu">
                        <Box className={shellChrome.menuSection}>
                          <Inline gap="md" align="center">
                            <Avatar name={user?.name || user?.email || 'User'} size="md" />
                            <Stack gap="none" minWidth="0">
                              <Text as="p" className={shellChrome.menuUserName}>
                                {user?.name || 'User'}
                              </Text>
                              {user?.email ? (
                                <Text as="p" className={shellChrome.menuUserEmail}>
                                  {user.email}
                                </Text>
                              ) : null}
                            </Stack>
                          </Inline>
                        </Box>

                        <UserMenuShopSection onClose={() => setUserMenuOpen(false)} />

                        {isWorkerRole(user?.role) ? null : (
                          <Button
                            type="button"
                            variant="ghost"
                            fullWidth
                            align="start"
                            leftIcon={<User size={16} aria-hidden />}
                            className={`${shellChrome.menuItem} ${shellChrome.menuItemBordered}`}
                            onClick={() => {
                              setUserMenuOpen(false);
                              navigate('/dashboard/profile');
                            }}
                          >
                            View profile
                          </Button>
                        )}

                        <Button
                          type="button"
                          variant="ghost"
                          fullWidth
                          align="start"
                          leftIcon={<LogOut size={16} aria-hidden />}
                          className={`${shellChrome.menuItem} ${shellChrome.menuItemDanger}`}
                          onClick={handleLogout}
                        >
                          Logout
                        </Button>
                      </PopoverPanel>
                    )}
                  </Box>
                </Inline>
              </Inline>
            </Inline>
          </Box>
        }
      >
        <Box
          as="main"
          ref={mainContentRef}
          className={shellChrome.mainSurface}
          onKeyDownCapture={(e) => {
            const mainEl = mainContentRef.current;
            if (!mainEl) return;
            const active = document.activeElement;
            if (active?.closest(`[data-keyboard-nav="${KEYBOARD_NAV_GRID}"]`)) {
              return;
            }
            if (shouldSkipGlobalMainKeyboardNav(active)) return;
            runFormKeyboardNavigation(e, mainEl, 'list');
          }}
        >
          <UpdateNotice />
          {lockedFeature && renderPlanLocked ? renderPlanLocked(lockedFeature) : children}
        </Box>
      </AppShell>

      {hrShop ? null : <PrinterPrompt />}

      <Modal open={editModalOpen} onClose={closeEditModal}>
        <Modal.Header title="Edit tagline & location" onClose={closeEditModal} />
        <Modal.Body>
          {editLoading ? (
            <CenteredLoader minHeight="8rem" />
          ) : (
            <Stack gap="md">
              {editError ? <Alert variant="danger">{editError}</Alert> : null}
              <Stack gap="md">
                <FormField label="Tagline (optional)" id="edit-tagline">
                  <Input
                    id="edit-tagline"
                    type="text"
                    value={editTagline}
                    onChange={(e) => setEditTagline(e.target.value)}
                    placeholder="e.g. Your Trusted Pharmacy"
                  />
                </FormField>
                <Label>Location</Label>
                <Input
                  type="text"
                  placeholder="Primary address *"
                  value={editLocation.primaryAddress}
                  onChange={(e) =>
                    setEditLocation((prev) => ({
                      ...prev,
                      primaryAddress: e.target.value,
                    }))
                  }
                />
                <Input
                  type="text"
                  placeholder="Secondary address"
                  value={editLocation.secondaryAddress ?? ''}
                  onChange={(e) =>
                    setEditLocation((prev) => ({
                      ...prev,
                      secondaryAddress: e.target.value,
                    }))
                  }
                />
                <Grid columns={2} gap="md">
                  <Input
                    type="text"
                    placeholder="City *"
                    value={editLocation.city}
                    onChange={(e) =>
                      setEditLocation((prev) => ({
                        ...prev,
                        city: e.target.value,
                      }))
                    }
                  />
                  <Input
                    type="text"
                    placeholder="State *"
                    value={editLocation.state}
                    onChange={(e) =>
                      setEditLocation((prev) => ({
                        ...prev,
                        state: e.target.value,
                      }))
                    }
                  />
                </Grid>
                <Grid columns={2} gap="md">
                  <Input
                    type="text"
                    placeholder="PIN *"
                    value={editLocation.pin}
                    onChange={(e) =>
                      setEditLocation((prev) => ({
                        ...prev,
                        pin: e.target.value,
                      }))
                    }
                  />
                  <Input
                    type="text"
                    placeholder="Country *"
                    value={editLocation.country}
                    onChange={(e) =>
                      setEditLocation((prev) => ({
                        ...prev,
                        country: e.target.value,
                      }))
                    }
                  />
                </Grid>
              </Stack>
            </Stack>
          )}
        </Modal.Body>
        {!editLoading && (
          <Modal.Footer>
            <Button type="button" variant="outline" onClick={closeEditModal}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="solid"
              onClick={handleSaveEdit}
              disabled={editSaving}
              loading={editSaving}
            >
              {editSaving ? 'Saving…' : 'Save'}
            </Button>
          </Modal.Footer>
        )}
      </Modal>
    </>
  );
}
