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

## Expired plan

After an HR shop's plan or trial ends, the API answers only `GET /hr/employees` and `POST /hr/employees/{id}/exit` (leaving date today or earlier, Asia/Kolkata); any other HR call gets a 402 that the shell treats as plan-expired. `ui/ExpiredStaffPanel.tsx` works within that: it lists staff not marked as left, page by page, and marks one as left after a confirmation. It must call nothing else, so it saves with `useExpiredShopExitMutation`, which fetches only the employee list again (the dialog stays saving until it is fresh), and it lets the API's 403 decide who may ("Ask the owner to do this."). The signed-in user's own record has no **Mark as left**. `plugins/registry` puts it on My Plan and passes the staff count. The dialog, `ui/ExitEmployeeModal.tsx`, is the one the employee's Profile tab uses.

## Does not own

- Permission types in `/shops/me/access` (`HrAccess`, `HrPermission` live in `@inventory-platform/access`)
- Nav/path gating (`platform/shell/src/lib/accessNav.ts`)
- Shared calendar, month picker and permission grid widgets (`@inventory-platform/ui-kit`)

## Layout

`access/` · `api/` · `model/` · `queries/` · `pages/` · `ui/` · `routes/` · `routes.ts` · `nav.ts`

## Tests

Vitest (config copied from `core/user`): `src/ui/**` runs in jsdom, everything else in node
(hook tests opt into jsdom with `// @vitest-environment jsdom`).
