# @inventory-platform/plugin-registry

**Status:** Active

Composes dashboard **nav** and **routes** from core contributions + the active vertical plugin. Owns public (pre-auth) route wiring helpers used by the inventory app.

## Owns

- Vertical plugin loader registration (`registerVerticalPluginLoader`, `loadVerticalPlugin`)
- Composed nav (`COMPOSED_DASHBOARD_MENU_GROUPS`, role filters, merge helpers)
- Re-export of `useShopEntitlementsQuery` and `PlanLockedScreen` from `@inventory-platform/plan`, so the app layout can load plan entitlements and the upgrade screen for the shell without importing a domain package
- Composed dashboard routes / sell-surface helpers
- The My Plan route (`routes/plan-status.tsx`), in place of core/plan's own: `PlanStatusPage` with core/hr's `ExpiredStaffPanel`, fed the staff count from the plan entitlements, which it asks for again after someone is marked as left
- Public routes module for journeys (login, marketing, onboarding entry)
- Composed Profile tabs (`profile-tabs.ts`): Barcode labels, Product cards and Rate rules, registered into `core/user`'s tab registry after the Invoice tab in that order. The Rate rules tab renders `RateRulesSection` from `@inventory-platform/product` and is hidden when the API says rate rules are off for the shop's vertical (`enabled: false`, e.g. cafe), through the extension's `useVisible` hook (`useRateRulesAvailable`). While the rules load, or if they fail to load, the tab shows. A `?tab=rate-rules` link on a shop where the tab is hidden opens the Shop tab instead.
- An HR-only shop's Profile lists a composed tab only if it registers with `hrShops: true` (HR, Appearance).

## Does not own

- Plugin page implementations (`plugins/cafe`, …)
- Dashboard layout chrome (`platform/shell`)
- Domain `nav.ts` / `routes.ts` contents (`core/*`)

## Usage

1. Domains export `NavContribution` + `RouteModule[]`.
2. Registry merges core nav and, when a vertical is active, loads that plugin and merges its routes/nav.
3. Shell renders the composed menu; the app route tree mounts composed modules.

## Related

- `@inventory-platform/routing` — types
- `@inventory-platform/shell` — layout
- `@inventory-platform/plugin-cafe` — first vertical

## Tests

`nx test plugin-registry` runs `src/**/*.test.ts(x)` in jsdom, with the setup copied from `core/plan`.
