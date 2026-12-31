# @inventory-platform/plan

**Status:** Migrated

Subscription plans: status, payment flow, and marketing/landing plan surfaces.

## Owns

- Routes `/dashboard/plan-status`, `/dashboard/plan-payment`, `/dashboard/plan-payment/result`
- Nav group **Plan & Billing**
- Plans API, payment helpers, guards
- Shop entitlements query (`useShopEntitlementsQuery`, key `planKeys.shopEntitlements(shopId)`). The dashboard layout passes it to the shell, which marks locked nav items with a crown and shows `PlanLockedScreen` (ui-kit `UpgradeLock`, **Upgrade plan** to My Plan with `?locked=<FEATURE>`) in place of a locked screen. A verified payment invalidates `planKeys.all`, so the nav shows the new plan without a reload. The key carries the shop id, so a shop switch or a login as another shop never reads the previous shop's entitlements.
- Marketing UI pieces used on public/plan pages

## Does not own

- Auth/session plan-status store (session may mirror status for gating)
- Generic marketing chrome primitives (`ui-kit` Marketing\*)

## Layout

`api/` · `queries/` · `pages/` · `ui/` · `marketing/` · `payment/` · `guards/` · `routes.ts` · `nav.ts`

## UI chrome

Use ui-kit marketing patterns (`PlanCard`, `MarketingHero`, …) and solid buttons for in-dashboard actions.

My Plan (`PlanStatusPage`) uses the `surfaceChrome.planStatus*` / `planUsage*` / `planFeature*` classes: a brand-navy current-plan card, one row of usage tiles, and a tick-list of features, following the 2026 brochure.

The landing-page carousel (ui-kit `PlanCard`) and the `/plans` cards (`surfaceChrome.planCard*`) share the brochure look: amber "Most popular" pill, 2px navy border on the highlighted plan, navy plan name, green tick circles. Change both together.

## Trial length

Trial badges and the My Plan trial line read the trial length from the API (`trialDays` on the plan list and on plan status, inventory-api `plan.trial-days`) through `trialLabel` / `freeTrialLabel` (`ui/trialLabel.ts`); an older API without the field shows "Free trial" with no number. ui-kit `PlanCard` takes the text as `trialLabel`.

## Related

- `@inventory-platform/contracts` — plan types / guards
- `@inventory-platform/session` — plan status for access

## Sale banner

`CampaignBanner` shows the active campaign as a scrolling strip on My Plan and on the public landing and plans pages. It has no close button, so the offer stays visible while the campaign runs. The campaign's `dismissible` field is still stored by the API but the UI no longer reads it.

## Plan comparison

`buildPlanComparison` (`ui/planPricing.ts`) builds the `/plans` table in the 2026 brochure's sections. "Billing & stock" rows are fixed text because every plan includes them; every other row comes from the plan API: `features`, `roleLimit` ("Limited (2 roles)" / "Advanced") and `attendanceUserLimit` ("Up to 4 users"), needing inventory-api #341. Rows no plan includes are hidden, so the table degrades cleanly on an older API.

Plan cards (`buildPlanFeatures`, `ui/PlanGrid.tsx`, used by `PlanGrid` and the landing carousel) list everything the table includes for that plan: the limits (an empty billing or bill limit reads "Unlimited billing" / "Unlimited bills", as in the table), every "Billing & stock" line from `CORE_FEATURES`, then the gated `features` the plan has. Gated features a plan lacks are left off the card; the table shows them as "—".

## HR shops

A shop of the HR business type (`useIsHrShop`) has its own plans, sold with a number of staff, and extra staff per person per year.

- **Which plans:** the dashboard pages load `GET /plans/shop/available` (`useShopPlansQuery`, key per shop); an API without it (404) answers with the public `GET /plans`, from which an HR shop is shown nothing. `/plans` and the landing page keep `usePlansQuery`, which never holds HR plans; a signed-in HR shop is sent from `/plans` to My Plan and sees no landing prices. A `planId` link to a plan of the other kind shows "Select a plan".
- **Extra staff** is an add-on with `grantType: 'STAFF'` and its plan's `planCode`. `eligibleAddOns` / `topUpAddOns` keep it only for an HR shop and only with that plan. `EXTRA_STAFF_PAYMENT_PATH` (contracts, `?addOn=extra-staff`) opens the add-on-only purchase of the current plan's extra staff; core/hr links there too.
- **Not enough staff:** `STAFF_NOT_COVERED` (409) from quote or checkout shows the API's message and **Add N extra staff** in place of **Try again**. `extraNeeded` is the total the cart must hold, so the button sets the stepper to it (`readStaffNotCovered`).
- **Years:** a line with `years` above 1 reads "1 staff x 2 years" (`staffYearsLabel`) with the API's amount, in the order summary, past purchases and the result page.
- **My Plan** shows "8 of 8 staff used" when the API sends a limit, and **Buy extra staff** at the limit when add-ons can be bought alone. Billing, bills, SMS, WhatsApp and scan tiles, features no HR plan has, and the sale banner are left out. Plan cards start with the staff covered and have no billing or stock lines.
- **After expiry** My Plan shows the `expiredStaffPanel` prop above the plan cards, for an HR shop whose plan or trial has ended and nobody else, so the shop can mark staff as left and renew for fewer. The panel is core/hr's; `plugins/registry` passes it in.

## Add-ons & top-ups (add-on-only orders)

On an active paid plan (plan status `canBuyAddOnsAlone`, decided by the API) My Plan shows a collapsed **Add-ons & top-ups** disclosure above "Available plans". It renders nothing on a trial, an expired plan or no plan. Opening it loads `GET /plans/addons` and lists the add-ons from `GET /plans/shop/addon-options` that the API marks eligible (`topUpAddOns`). Each card shows the catalogue price label and what one unit gives (`addOnGrantLabel`); stackable add-ons get a stepper capped at `maxQuantity` (UI bound only, the API validates).

**Buy** opens `/dashboard/plan-payment?addOn=CODE&qty=N` with no `planId`. `readAddOnOnlyIntent` reads that as an add-on-only order: the page builds a cart with no plan (`buildAddOnOnlyRequest`), prices it with `POST /plans/orders/quote`, shows the server's lines and totals, and checks out through Razorpay, then returns to My Plan. The link is never trusted as-is: `resolveAddOnOnlyIntent` waits for plan status and the catalogue, shows "Back to My Plan" with an explanation when the shop cannot buy add-ons alone (trial, expired, no plan), shows "This add-on isn't available for your plan" and leaves the cart empty when the code is not a buyable top-up (already included, unknown, or coming soon), and otherwise seeds the cart once with the quantity held to the stepper cap. When the quote carries `termEndsAt` (annual add-ons end on the current plan's term, full price, no proration), the page shows "Valid until <date>" (Indian calendar day, `formatTermEnd`); older APIs omit it and nothing is shown. API errors (for example "Add-ons can be bought on their own only on an active paid plan") show in an Alert. A `planId` in the URL always means the plan flow, unchanged. Add-on-only orders have no term (quote `durationMonths: 0`, stored order `null`), so no duration is shown; an empty cart is never sent (the API would answer "Choose a plan or at least one add-on"). Needs the inventory-api add-on-only quote/checkout (`addOnOnly` on the responses). Only vouchers lower an order: the page has no wallet switch and the API ignores a wallet request (owner decision 2026-12-04).

## Payment page states

- Pay button text and caption come from `pricedPayLabel` / `payCaption` (`checkout/payButton.ts`), fed only by server totals. A ₹0 order (wallet and/or vouchers cover it) is "Pay with wallet credit" or "Confirm order", never "Pay ₹0", and does not mention Razorpay: the API settles it with provider `wallet`.
- A failed quote shows "Could not price your order" on the button and a **Try again** button (`refetch`). A `VOUCHER_REJECTED` that names no voucher clears every applied voucher (`vouchersAfterRejection`). A rejection that leaves nothing to drop (the code is not applied) is shown as a quote failure with **Try again** (`quoteFailureMessage`), so the button never stays on "Pricing your order…".
- The idempotency key covers the cart and the quoted `grandTotal` / `walletCredit` (`checkoutFingerprint`): the same cart at the same price replays the open order, a changed price opens a new one. After a failed or closed checkout the wallet and quote are refetched, since the abandoned order can hold wallet credit.
- The order `phase` from checkout and cancel decides what happens next (`orderStage`, `checkout/orderState.ts`; the raw `status` on an older API): AWAITING_PAYMENT opens Razorpay; PROCESSING and FULFILLED go to the result page (`leavesForResult`), never reopening Razorpay (a replayed idempotency key returns the order as it is now); FAILED / ENDED say the order was closed and the next attempt opens a new one.
- Closing the Razorpay window cancels the unpaid order (`POST /plans/orders/{orderId}/cancel`), so its wallet credit and vouchers come back at once. If that cancel fails, the order stays open and the next Pay replays it with the same idempotency key at the price it was opened at. A failed attempt inside the Razorpay window no longer ends the checkout; its message is shown only once the window is closed (`PaymentDismissedError.lastFailure`).
- Once Razorpay took the payment, the page always goes to the result page, whatever verify answers (`verifyThenResultPath`). When verify got no final answer (network, 5xx, 401, 403) the Razorpay result is kept in session storage per order (`checkout/pendingVerify.ts`) so the result page can offer **Confirm payment**; a 400/404 (bad signature, order mismatch, no such order) saves nothing. A wallet-paid order goes there too.
- If the checkout `amount` of a new order differs from the quoted `grandTotal`, Razorpay is not opened: that order is cancelled, the quote is refetched and the new total shown, to pay again.
- After paying, plan queries are invalidated except quotes (`isPlanDataExceptQuote`), so the paid cart is not priced again on the way out. Payment errors show under the Pay button.

## Payment result page

`/dashboard/plan-payment/result?orderId=…` (`PlanPaymentResultPage`) shows one order from `GET /plans/orders/{orderId}` (inventory-api #359). The API decides everything shown: `result` (SUCCESS, PENDING, PROCESSING, FAILED, EXPIRED, REFUNDED) and its fixed `message`, `polling`, the bought lines and totals, `validTill`, `retryPlanId`, and the GST rows (only when the API sends `gstAmount`). The page never reads `status`. Layout: one centred column (`surfaceChrome.planResult*` in ui-kit), like a thank-you screen. A tone-coloured hero (green, blue, amber or red, by result) with a check badge on success, the heading, "Thank you for choosing StockKart" on success, the API's message and the **transaction id** (Razorpay payment id, with Copy; the order id is a Mongo id and is not shown; wallet-paid orders say "Paid from wallet"); **Download receipt** (when the API says `receiptAvailable`); "Items you bought" rows ("Items in this order" with prices when nothing was paid); the money rows (`checkout/orderSummary.ts`); then the Continue / Skip actions.

- While `polling` is true it asks every 3 s for up to 2 minutes (`checkout/resultPolling.ts`), then shows "Payment is still processing" with **Check again**.
- A saved, unconfirmed Razorpay payment for the order shows **Confirm payment** (re-runs verify) and never **Try again**, whatever the order says: verify on an expired order is accepted as a late payment. A 400/404 from verify drops it.
- SUCCESS waits for plan status and the shop's entitlements (so the nav shows the new plan), then goes to My Plan after 15 s or on **Continue to My Plan** (other states keep **Skip**). REFUNDED counts down too. FAILED and EXPIRED have no countdown; **Try again** opens `/dashboard/plan-payment?planId=…` (`retryPath`), or My Plan for add-on orders.
- No `orderId`, or not the shop's order (404): "Order not found".

**Download receipt** (shown when the API says `receiptAvailable`, i.e. the payment went through, so also while a paid order is still being applied) asks the API for the PDF (`GET /plans/orders/{orderId}/receipt`, `plansApi.downloadReceipt`) and saves it as `StockKart-receipt-SKR-2026-27-000123.pdf` (`api/download.ts`; the number comes from the order's `receiptNumber`, the file name header is not readable cross-origin). The receipt, its number and its design belong to the API; the frontend builds nothing. A failed download shows "Could not download the receipt. Try again." There is no Share button. A buyer **reward** line is planned but not built: no buyer reward exists in the API yet.

## Coming soon: SMS, WhatsApp and CRM + loyalty

StockKart does not send SMS or WhatsApp yet. Every SMS / WhatsApp allowance carries the amber "Coming soon" badge (`surfaceChrome.planComingSoon`): plan card lines (`buildPlanFeatures` returns `{ label, comingSoon }`, rendered by `PlanGrid` and the ui-kit `PlanCard`), the "SMS per month" / "WhatsApp per month" rows of the comparison table, the My Plan usage tiles, and `grantType: 'SMS'` add-ons (shown, but Buy and the checkout checkbox are disabled; the API rejects them with "SMS packs are coming soon").

Plan features that are sold but not live (`COMING_SOON_FEATURES` in `ui/planPricing.ts`: `MARKETING`, `CRM_LOYALTY`) carry the same badge on plan cards, in the comparison table and under "What your plan includes" on My Plan. Remove a feature from that list when it ships.

## Past purchases

`PlanPaymentPage` lists purchases with `PastPurchases` (replacing "Transaction History"), newest first as the API returns them: plan orders, add-on-only orders and admin-assigned plans (amount shown as "—"). `purchaseHistory.ts` only formats labels (title, period with "≈" when the term is estimated, refund text, status tag such as "Processing" / "Needs attention"); every figure comes from `GET /plans/shop/transactions`. The row amount is the full price (`totalAmount`, wallet part included; `amount` from an older API), with "₹300.00 wallet + ₹200.00 Razorpay" under it, or "Paid from wallet" when Razorpay took nothing (`paymentSplitLabel`, from the API's `walletAmount` and `gatewayAmount`); the breakdown's "Paid" row is the Razorpay part. Dates use `formatPlanDate`. Expanding a row shows the line breakdown when the API kept one. A row backed by the shop's own paid order has a **Receipt** button (`receiptAvailable` and `paymentOrderId` from the API; one row per order) that downloads the same PDF as the result page. `VoucherField` shows "Applies to <plan>" for a plan-target voucher and "₹X off <plan>" once the quote carries that voucher's line discount.

## Tests

`nx test plan` runs `src/**/*.test.ts(x)` with the same setup as `core/user` (`vitest.config.ts`, `vitest.setup.ts`, `tsconfig.spec.json`): `src/ui/**` and every `.test.tsx` in jsdom, everything else in node. This jsdom has no Web Storage and reports the page hidden: render tests that need them stub storage with `vi.hoisted` and call `focusManager.setFocused(true)` (`pages/PlanPaymentResultPage.test.tsx`). CI runs it with every other test target.

## Usage tiles

The seat and scan tiles on My Plan turn red only on the API's `seatLimitReached` / `ocrLimitReached` (entitlements response); the page never compares usage with limits itself. The one exception is the Staff tile of an HR shop: the API sends only `staffCount` and `staffLimit`, so the tile is at its limit when the count reaches the limit.

The tiles read "Used 3 of 5 seats" and "Used 0 of 100 scans" (`usageOfLimit`; "Used 1,200 scans" when unlimited). While bought scan credits remain, the scan tile adds "500 bought scans left" from the entitlements `ocrTopUpRemaining` (`boughtScansLeftLabel`); an older API without the field shows nothing extra.

## Plan cards on My Plan

Plan status `planOptions` (inventory-api) gives each catalogue plan an `action`: `CURRENT` ("Renew plan"), `UPGRADE` ("Upgrade", a higher plan) or `BUY` ("Buy", a lower plan, or any plan without a paid plan). `planCardCta` (`ui/planCardCta.ts`) only maps that to the button; the page never compares prices or plan order. While the paid plan has days left the API marks other plans `actionAvailable: false` (a plan change waits for the paid plan to end, `PLAN_CHANGE_NOT_ALLOWED`): the button is disabled and its reason and "Available from <date>" show under it. The reason sits in its own row of the card (`planCardNote`; the card is a two-row CSS subgrid of the grid), so every button in a row of cards stays on one line whether or not it has a reason. The trial badge shows only when plan status says `trialAvailable`. Without `planOptions` (an older API, or the public `/plans` page) the cards keep the caller's `ctaLabel`.

## Wallet history

The Referrals page lists `GET /plans/shop/wallet` entries with their `availableDelta` and `availableAfter`. The API returns only rows that moved the available balance, so a paid order shows one "Used at checkout" row (its `ORDER_RESERVATION`) and no "+₹0.00" "Spent on a plan" row; an unpaid order that ended adds "Checkout hold released". Amounts use `formatRupees` (two decimals).

## Decisions from the API

The plan screens show what the API decides and never re-derive it: plan selection leaves out plans with `selectable: false`; add-ons offered in a plan cart come from `GET /plans/addons?planCode=X` and top-ups from `GET /plans/shop/addon-options`, keeping those with `eligible !== false`; the My Plan top-up section shows only when plan status says `canBuyAddOnsAlone`; the billing limit text is the plan's `billingLimitLabel`; quote lines show `grossAmount`.

## Dates

Every plan-area date (My Plan "Renews"/"Expires", "Available from" on plan cards, past purchases, wallet history, add-on "Valid until") goes through `formatPlanDate` (`ui/planDate.ts`): the Indian calendar day as "21 Nov 2027", the day-month-year style the rest of the app shows. The API sends ISO instants only.

## Legal pages

`/privacy`, `/terms`, `/security`, `/refund-policy`, `/about` and `/contact` are public pages (no sign-in), linked from the marketing header and footer and the sign-up consent line; the legal ones are given to Razorpay. Their text lives in `model/legal.ts`; `ui/LegalPage.tsx` renders any of them with the marketing header and footer. Keep every claim true of the running product and change `LEGAL_LAST_UPDATED` with the text. They are pre-registration drafts: no company name, registered office or GST wording.
