# @inventory-platform/user

**Status:** Migrated

Identity, shops, CRM contacts, team collaboration, and public/auth **journeys** (login, signup, onboarding).

## Owns

### Dashboard

- Customers, vendors, shops, profile
- Profile tabs: built-ins plus tabs other packages register (`registerProfileTab`, `ui/profileTabRegistry.ts`); `?tab=<id>` opens one. A registered tab may pass `useVisible`; when it says no the tab button is hidden and its content (`ProfileTabPanel`) renders nothing and sends the page back to the Shop tab, so a deep link to a hidden tab (Rate rules on a cafe) lands on Shop.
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

### Onboarding referral code

A referrer shares `/signup?ref=CODE` (built by `core/plan` `referralShareLink`). Sign-up and onboarding keep `?ref=` in `sessionStorage` (`rememberReferralCode`, `journey/onboarding/referral.ts`), because login and shop selection drop the query string; the onboarding referral step prefills from the URL first, then the kept code (`initialReferralCode`), and forgets it once the shop is created. Blocked storage only loses the prefill. The API checks the code; the frontend only normalises case and spaces.

## Loyalty

Served by the API's loyalty module (paid: CRM + Loyalty).

- Profile tab "Loyalty" (`ui/LoyaltySettingsSection`, registered in `plugins/registry/src/profile-tabs.ts`): the owner's on/off switch. Without the add-on it shows what to buy.
- `ui/LoyaltyMemberBox`, on Sell under the customer: says "Loyalty member", or joins the customer with a code emailed to them. It shows nothing when loyalty is off, unavailable, or the phone is incomplete. The email field always starts empty: it must come from the customer.

The owner also sets the earning rules on that tab. On Sell a member types their email into `LoyaltyMemberBox` on each bill to earn (`POST /cart/{purchaseId}/loyalty`); the server does all the point maths.
