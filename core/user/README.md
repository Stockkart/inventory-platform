# @inventory-platform/user

**Status:** Migrated

Identity, shops, CRM contacts, team collaboration, and public/auth **journeys** (login, signup, onboarding).

## Owns

### Dashboard

- Customers, vendors, shops, profile
- Profile tabs: built-ins plus tabs other packages register (`registerProfileTab`, `ui/profileTabRegistry.ts`); `?tab=<id>` opens one. A registered tab may pass `useVisible`; when it says no the tab button is hidden and its content (`ProfileTabPanel`) renders nothing and sends the page back to the Shop tab, so a deep link to a hidden tab (Rate rules on a cafe) lands on Shop. An HR-only shop (`isHrShop`) has the Shop tab and the registered tabs that pass `hrShops: true` (HR, Appearance), nothing else; its Shop tab leaves out shop type, drug and food licence, and holds the logo and signature for payslips (`ui/ShopBrandingSection`).
- Invitations, my-invitations, join-requests, shop-users, access-control
- WhatsApp marketing
- Nav groups: Overview, Contact, Team & Collaboration, Marketing

### Journeys (pre-dashboard)

- Auth forms (login, signup, forgot/reset password)
- Shop selection, onboarding registration, request-join, requests/invitations

## Does not own

- Accounting party ledgers (`core/accounting`)
- Session stores (`platform/session`) — user pages consume them
- Marketing header chrome primitives (`ui-kit` + `journeyChrome`)

## Layout

`api/` · `queries/` · `pages/` · `ui/` · `journey/` · `routes.ts` · `nav.ts`

Public subpaths may include `./shops`, `./customers`, `./vendors`, etc. (see `package.json` exports).

## UI chrome

Auth / onboarding: `journeyChrome` from ui-kit. Profile and lists: `surfaceChrome` / standard list patterns.

## Related

- `@inventory-platform/session` — auth + shop
- `@inventory-platform/shell` — dashboard chrome after login
- `@inventory-platform/schema` — onboarding vertical fields

### Vendor form: GSTIN first

`VendorEditForm` starts with the GSTIN. As soon as 15 valid characters are typed (offline check in `model/gstin.ts`, same algorithm as the backend) it calls `GET /taxation/gstin/{gstin}` through `useGstinLookupQuery`, shows the registration status, and fills the empty fields (company name, address, city, state, pincode) from the record — never overwriting what was typed; "Use these details" does. The State dropdown (`model/gst-states.ts`) is locked to the GSTIN's state; without a GSTIN it is required, because the backend needs a valid GSTIN or `postalAddress.stateCode` to decide IGST vs CGST/SGST (`vendorIsPlaceable`).

### Access control: "Edit rate rules and rates"

Each member's module toggles include `rateRulesEdit` ("Edit rate rules and rates"), next to the other module grants. The Access control page shows it as a toggle; it lets that member edit the shop's rate rules and change a rule rate's discount % or scheme (the server enforces it). `lib/memberModules.ts` (`modulesFromMember`) builds the toggle state from a member: the stored grant where one is set, otherwise the effective access the server reports. Add any new module permission there as well as to the toggle list.

### Onboarding for an HR-only shop

The type list asks the API for HR too (`include`); "HR only" shows only when the API lists it. `journey/onboarding/onboardingSteps.ts` gives the steps per type: HR skips shop type, tagline and invoice numbering, and its business details are GSTIN and PAN only. Registration leaves out anything typed for another type.

### Onboarding referral code

A referrer shares `/signup?ref=CODE` (built by `core/plan` `referralShareLink`). Sign-up and onboarding keep `?ref=` in `sessionStorage` (`rememberReferralCode`, `journey/onboarding/referral.ts`), because login and shop selection drop the query string; the onboarding referral step prefills from the URL first, then the kept code (`initialReferralCode`), and forgets it once the shop is created. Blocked storage only loses the prefill. The API checks the code; the frontend only normalises case and spaces.

## Shop vouchers

Paid (CRM + Loyalty). `ui/ShopVoucherSettings` is the "Vouchers" profile tab. Customers apply vouchers on the cafe QR order page; the cashier does not. The tab is listed only when the API marks the viewer `manageable` (owner of a cafe with QR ordering).

## Invoice settings: receipt roll

The default printer can be a 3-inch (80mm) or a 2-inch (58mm) thermal roll. The API lays out both;
this package only offers the choice and sizes the preview paper. In a cafe, kitchen tickets and
table-order bills print on the 2-inch roll when it is the default, and on 3-inch otherwise.

## Invoice settings: token number

"Token number (thermal and A4 bills)" is listed only for a cafe (`verticalId` on the toggle in
`model/invoice-settings.types.ts`). It saves as `showTokenNo`; the API prints the token.

### Access control: "Customise" under HR

Next to each member's HR switch, **Customise** opens `HrMemberPermissionsModal` from `@inventory-platform/hr`: ticks per HR page for that person, used instead of their role's row (Profile → HR). It is shown for Admin, Manager and Cashier, is off while the HR switch is off, and saves on its own, not with the row's **Save**. The server enforces the ticks and drops them when the person's role changes.
