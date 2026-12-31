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

- A menu-based shop (`sellSurface: MENU_LIST`) gets three sections in place of Products & Sales: Sales, Menu and Stock (`capabilityNav.ts`). Barcode-selling and estimate screens are left out.
- Nothing is hidden for a plan. When the backend enforces (`ENFORCE`) and the plan lacks a nav item's `requiresFeature`, the item stays in the menu marked `planLocked` and shows a `PremiumCrown` (`planEntitlementNav.ts`).
- Opening a locked path (or anything under it) renders `renderPlanLocked(feature)` in place of the page, so the page never calls the API. The app passes `PlanLockedScreen` from plugin-registry: "Upgrade to unlock", the feature's name, and **Upgrade plan** to `/dashboard/plan-status?locked=<FEATURE>`. The route guard no longer redirects for plan features.
- While the entitlements load, or if the load fails, nothing is locked. The backend check is the real gate.
- An expired plan or trial sends every dashboard path except the renewal screens (`PLAN_EXPIRY_ALLOWED_PATHS` in contracts) to `/dashboard/plan-status`. The guard learns of it from the plan status or from any call the API answers with a plan-expired 402: `AuthInitializer` (always mounted) registers the api-client handler, which records it in `usePlanStatusStore`. While redirecting, the guard renders a loader instead of the screen, so no screen fetches, fails and toasts; the redirect is re-sent after every navigation (`planExpiryRedirect.ts`). A login that may not open My Plan (no Payment access) rests on Shops.
- The API also refuses shop access and the shop schema while a shop is expired. When the plan goes from expired to live, however it was renewed, the guard asks for both again, so the menu comes back without a reload.

## HR-only shops

A shop whose business type is HR only (`isHrShop`, in contracts) sees HR, Team & Collaboration, Shops, Profile and Plan & Billing, and nothing else.

- `hrShop.ts` holds the allow-list and the home page. A new module stays hidden from these shops until its path is added there. The list only removes: shop access and plan rules apply on top.
- `useIsHrShop` (in `platform/session`) reads the business type from the plan status, or from the shop schema when the plan status failed. An API that sends none leaves the shop a normal one.
- `DashboardRouteGuard` renders no page until one of the two has answered or both requests have ended, once per shop. It then sends an HR-only shop from any other page to HR Attendance, else to the first HR page the login may open, else to Profile.
- The sidebar, palette, favourite keys and preloading all read the filtered menu (`capabilityNav.ts`). The bell drops stock and reminder rows, and the printer question is not mounted.
- A worker's page is not held for the shop type, so its bell holds the stock and reminder rows until the type is known or both requests have ended (`ShopRequestsEndedContext`).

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
