# @inventory-platform/hr

**Status:** Scaffold (HR module in progress, spec `.kiro/specs/hr-module`)

Staff records, attendance, leave, payroll, salary advances and staff self-service ("My HR").

## Owns

- Routes `/dashboard/hr/*` (employees, attendance, leave, payroll, advances, me) — not registered yet
- Nav group **HR** (`hrNav`) — not wired into `plugins/registry` yet
- `useHrAccess` (`can(permission)`, `employeeId`, `isOwner`) for showing/hiding buttons
- HR APIs + Query hooks (keys always start `['hr', shopId, ...]`)

## Plan staff limit

When the plan covers no more staff, adding or approving an employee answers `HR_STAFF_LIMIT_REACHED` (8053, 402). `ui/StaffLimitAlert.tsx` shows the API's message with **Buy extra staff** (`EXTRA_STAFF_PAYMENT_PATH`), or "Ask the owner to buy extra staff." for a login without the Payment module (`useHrAccess().canPay`). The error toast stays too, because the alert can be scrolled out of sight. A bulk approval lists the API's message per request.

## Does not own

- Permission types in `/shops/me/access` (`HrAccess`, `HrPermission` live in `@inventory-platform/access`)
- Nav/path gating (`platform/shell/src/lib/accessNav.ts`)
- Shared calendar, month picker and permission grid widgets (`@inventory-platform/ui-kit`)

## Layout

`access/` · `api/` · `model/` · `queries/` · `pages/` · `ui/` · `routes/` · `routes.ts` · `nav.ts`

## Tests

Vitest (config copied from `core/user`): `src/ui/**` runs in jsdom, everything else in node
(hook tests opt into jsdom with `// @vitest-environment jsdom`).
