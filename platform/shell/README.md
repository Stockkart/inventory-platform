# @inventory-platform/shell

**Status:** Active

Authenticated app chrome: dashboard layout, sidebar/nav rendering, header actions, toasts, command palette hooks, contextual help, and overview widgets.

## Owns

- `DashboardLayout` and related shell UI
- Notification panel UI (data wiring may stay here until `core/notifications` exists)
- Contextual help drawer + tutorial resources API usage
- Shell routes (e.g. dashboard home) via `routes.ts`
- Composition helpers consumed with `plugin-registry`

## Does not own

- Domain pages (imported via route modules)
- Design tokens / primitives (`ui-kit`)
- Auth journey pages (`core/user`)

## Plan gating

`DashboardLayout` and `DashboardRouteGuard` take the shop's plan entitlements as a `planEntitlements` prop. The shell holds no copy of them: the app layout (`apps/inventory/app/routes/dashboard._layout.tsx`) loads them with `useShopEntitlementsQuery` from `@inventory-platform/plan` (re-exported by `plugin-registry`) and passes them in.

- A menu-based shop (`sellSurface: MENU_LIST`) sees its vertical's screens first, then History, then the remaining product screens; barcode-selling and estimate screens are left out (`capabilityNav.ts`).
- Nothing is hidden for a plan. When the backend enforces (`ENFORCE`) and the plan lacks a nav item's `requiresFeature`, the item stays in the menu marked `planLocked` and shows a `PremiumCrown` (`planEntitlementNav.ts`).
- Opening a locked path (or anything under it) renders `renderPlanLocked(feature)` in place of the page, so the page never calls the API. The app passes `PlanLockedScreen` from plugin-registry: "Upgrade to unlock", the feature's name, and **Upgrade plan** to `/dashboard/plan-status?locked=<FEATURE>`. The route guard no longer redirects for plan features.
- While the entitlements load, or if the load fails, nothing is locked. The backend check is the real gate.
- An expired plan or trial sends every dashboard path except the renewal screens (`PLAN_EXPIRY_ALLOWED_PATHS` in contracts) to `/dashboard/plan-status`. The guard learns of it from the plan status or from any call the API answers with a plan-expired 402: `AuthInitializer` (always mounted) registers the api-client handler, which records it in `usePlanStatusStore`. While redirecting, the guard renders a loader instead of the screen, so no screen fetches, fails and toasts; the redirect is re-sent after every navigation (`planExpiryRedirect.ts`).

## Calculator

A desk calculator opens from the header button or `Alt+C` on every dashboard screen. It is a non-modal `FloatingPanel`, so the page underneath stays usable.

- `calculatorEngine.ts` — the arithmetic: chain evaluation left to right, contextual percent, memory, tape. Pure, tested in `calculatorEngine.test.ts`.
- `DashboardCalculator.tsx` — state, and persistence through `calculatorPanelState.ts` (tape, memory, position and open flag in `localStorage`, one key per shop). `DashboardLayout` keys it by shop id, so a shop switch saves the old shop's tape and loads the new one's.
- A panel left open comes back open on reload without taking focus.
- `isTypingInField` treats the panel as a typing surface, so `/`, `?` and single-key favourite shortcuts do not fire while it has focus. `Alt+C` is reserved against favourite-page shortcuts.

The calculator is a scratch tool. It never computes a bill, tax or total; those come from the API.

## Screen preloading

`RouteChunkPreloader` (mounted by `DashboardLayout`) downloads every sidebar screen's code in the background, so the first visit to a screen opens without waiting on the network.

- After `window` load and an idle callback (`routeChunkPreload.ts`; timer fallback for Safari), it renders React Router's `PrefetchPageLinks` for each path in the permission-filtered nav. Each adds `modulepreload` links for the route module and all its imports.
- It also renders `<link rel=prefetch as=style>` for every route's `css` from the manifest (`UNSAFE_FrameworkContext`). React Router waits for that CSS on a click, and `PrefetchPageLinks` skips it: it only prefetches CSS from a route's `links()` export.
- Needs `routeDiscovery: { mode: 'initial' }` in `apps/inventory/react-router.config.ts`, since `PrefetchPageLinks` only sees routes in the client manifest.
- Files under `/assets` are cached as immutable (`apps/inventory/public/_headers`), so this is one download per device per deploy.
- Screens reached only from inside another screen (e.g. checkout from Scan and Sell) are not in the nav, so they still load on first visit.

## UI chrome

`AppShell`, `shellChrome` from `@inventory-platform/ui-kit`.

## Related

- `@inventory-platform/plugin-registry` — composed nav + vertical routes
- `@inventory-platform/session`
- `@inventory-platform/routing` — types
