# @inventory-platform/product

**Status:** Migrated

Inventory and sell flows: product registration, search, stock corrections, scan-sell / checkout, returns, and purchase history.

## Owns

- Routes: `product-registration`, `import`, `product-search`, `stock-corrections`, `vendor-invoices`, `scan-sell`, `estimates`, `checkout`, `history`, `refund`, `vendor-return`, `m/upload`
- Nav groups **Products & Sales** (including History), **Returns**
- Product/inventory APIs + Query hooks
- Scan Sell UI and related widgets (`ui/`, `vertical/`)

## Does not own

- Cafe menu / ingredient manual stock (`plugins/cafe`)
- Pricing edit screens (`core/pricing`) — product may link into them
- Checkout domain package (`core/checkout` is still a scaffold; checkout route lives here today)

## Layout

`api/` · `queries/` · `pages/` · `ui/` · `vertical/` · `lib/` · `routes.ts` · `nav.ts`

### Public entry points

`@inventory-platform/product` (the barrel) · `/types` · `/api` · `/print`

`/print` is deliberately narrow. `lib/printDocument.ts` is how every PDF document in this app
reaches a printer (dot matrix is the exception, below) — the server renders a PDF, `openPdfPreview` opens it, and the operator
prints from the viewer, falling back to a download when a popup blocker refuses the tab.
Invoices, credit notes and cafe kitchen tickets all go through it, so they cannot drift apart.
It is its own subpath rather than part of the barrel because the barrel pulls in `api/` and so
`apiClient`, which reads `localStorage` at module load — importing it from a plugin (or a test)
that only wants to print would drag a session dependency along with it.

### Open balance on the Sell screen

`ui/CustomerBalanceTag.tsx` shows the picked customer's open balance beside their name ("Due" or
"Advance", nothing at zero or without the plan feature) and opens a modal with it. A balance that
fails to load says so, because an empty space would read as nothing due. In cafe the modal also
lists the customer's last 3 bills, with "See more" to Customer Analytics for logins that may open
it, and the tag reads "Past purchases" when nothing is due. The cafe Dine In order cards show the same tag. Cafe order lines still carry no history.

### Kitchen note on a cafe line

A menu line in Sell has **Add note** ("less sugar"), saved with `cartApi.setLineNote` and printed on the kitchen ticket like a
phone guest's note. It goes away once the whole line is with the kitchen. Stock items sold as they are have none.

### Sell for a cafe table

With a table in the address (`lib/tableSell.ts`), `ScanSellPage` sells on that table's bill and has no
Save button. Opening it makes no bill; the first item does, and the bill's id then goes into the address.

- Every write goes through `lib/saveQueue.ts`, one at a time. The screen shows what the API answered,
  never a guess, because other cashiers and guests' phones change the same bill.
- **Dine In**, **New bill**, **Process Payment** and Print KOT (`SellActionSlotProps.flushSaves`) wait for
  the queue and stop when a save failed. After a failed write the bill is read again.
- A bill found settled or being paid takes no more writes on that screen. A bill that cannot be read when
  the table is opened takes none either.
- **Process Payment** pressed just before leaving does not start the payment.
- Each visit is a new screen (`key` in `ScanSellPage`), so no bill or customer reaches another table.
- The checkout address carries the table too. Back returns to the same bill in Sell, a paid bill returns to
  Dine In, and a bill that cannot be loaded goes to Dine In with a message, never to another bill.
- After the payment, if that party still has food in Cooking, checkout asks **Has all the food been served?**
  (`ui/FoodServedDialog.tsx`). Yes marks all of it delivered, phone orders with their own bill included, which
  frees the table; Not yet leaves it as Paid. Other parties at the table are not touched, and a failure here
  never undoes the payment.
- Everywhere else, table bills stay out of the open bills while the cafe has `CAFE_QR_ORDERING`
  (`useNormalSellBills` in `queries/tableBills.queries.ts`). Without the feature they are listed as before.

### Menu portions on the Sell screen

A menu item may be sold in named portions — Qtr / Half / Full, each with its own name and price,
set in cafe Menu admin. `ui/CafeSellCatalogPanel.tsx` is the only place they are chosen.

- A portioned tile shows a **price range** (`₹180.00 – ₹320.00`) and how many portions there are,
  never one price that is only true of one portion.
- Tapping it opens a small `Modal` listing every portion as its **own name beside its own price**
  (`Half  ₹180.00`). A bare name next to a range would make the cashier infer the price, and an
  inference at the counter becomes a wrong bill. Dismissed by Escape, the backdrop, the header ×
  or Cancel; dismissing adds nothing.
- Choosing a portion calls `onAddMenuItem(item, rate)`. `ScanSellPage`'s `handleAddMenuItem`
  refuses a portioned item that arrives with no portion, so the picker really is the only way in.
- The portion rides **inside the sellable ref**: `menu:<itemId>@<rateId>` (`menuSellableRef`).
  Only the frozen rate id travels — never the display name (a rename must orphan nothing) and
  never the price (resolved server-side from the menu). Because the cart keys lines by ref, Half
  and Full of one dish are two separate lines with no further arrangement.
- An unportioned item is unchanged: one price on the tile, one tap, no modal.

### Menu extras on the Sell screen

A dish may carry shared extra groups (crust, toppings) from `menu.extraGroups`, attached by
`extraGroupIds`. `ui/ExtrasDialog.tsx` is the only place they are chosen, opened by
`CafeSellCatalogPanel` after the portion picker (or straight from the tile when there is no
portion).

- One card per group in the dish's own order: radios for a pick-one group, checkboxes up to
  `max` otherwise; a sold-out option is shown greyed out. "Add to order" stays off until every
  required group has its picks.
- The picks ride in the ref (`menuSellableRefWithChoices`): `menu:<itemId>@<portionId>~<groupId>=<optionId>…`,
  or `menu:<itemId>@~…` with no portion, sorted by (group, option) by code unit exactly as the
  API's `MenuChoices` sorts them. One choice is one ref, so the cart merges a repeat and a
  different choice is a new line.
- No money here: the dialog shows each option's menu price and no total; the cart line the API
  returns is the total, with its `extras` names listed under the dish. Checkout, History (sales,
  estimates and customer returns) and the Return screen list them the same way.
- A dish whose required group has fewer available options than it needs is sold out: the API
  leaves it out of the Sell catalogue, and the panel hides it too (`extrasSoldOut`).

### Dot matrix printing (local print bridge)

Normal and thermal invoices print from a PDF the server renders. Dot matrix is the exception:
the printer needs raw ESC/P bytes, which a browser cannot send, so it goes through the
**print bridge**, a small app on the shop PC listening on loopback (`http://127.0.0.1:9110` by
default). The address and the timeouts come from the backend (`GET /print-bridge/connection`),
never from this package.

**The backend decides; this package carries.** Every print decision lives in `inventory-api`
(`GET /print-bridge/connection`, `POST /print-jobs`, `POST /print-jobs/outcome`,
`POST /print-bridge/status`): where the bridge listens and how long to wait on it, whether a
bridge counts as present, whether to print or download, invoice or estimate, copies, the
`.prn` filename, how long to watch the job and what a result means. Nothing here reads the
bridge payload or decides an outcome.

- `ui/useDotMatrixPrint.ts` is shared by `PrintInvoiceModal` (`SALE`) and
  `PrintCreditNoteModal` (`REFUND`, `VENDOR_RETURN`).
- `queries/hooks.ts` `usePrintBridgeStatusQuery` reads the connection, probes the bridge when
  the dot matrix option is chosen (the backend's health timeout, never retried) and asks the
  backend what it found:
  `NOT_DETECTED`, `OUTDATED` (still prints) or `CONNECTED`, with the download link.
  `ui/PrintBridgeNotice.tsx` shows Install, Update or Connected from that verdict.
- `usePrintDocumentMutation` runs the four steps: ask the backend for a plan, send its
  `bridgeRequest` to the bridge unchanged, poll the bridge's job history for as long as the
  plan says, and report what was seen. The backend's verdict comes back as a code;
  `lib/printMessages.ts` words it. A refusal that may already have printed offers no file,
  so one click cannot produce two physical invoices.
- `lib/printJobCache.ts` keeps the jobs this browser sent and has not seen finish, in
  `localStorage` per shop (`sk.printJobs.v1.<shopId>`), for the backend's `inFlightTtlMs`
  (2 minutes). The backend stores nothing. A second print of the same document sends the
  entry's age as `pendingAgeMs` and the backend answers `IN_PROGRESS`; a job still queued when
  its modal closed is checked again the next time a print modal probes the bridge
  (`useSettleCachedPrintJobsMutation`), reported, and shown as a toast such as
  "Invoice T001148 printed" (`describeLatePrint`). One past its time without a result is
  reported `EXPIRED` and shown as unconfirmed. Two tabs racing fall back to the bridge's own
  409; two PCs are not deduplicated.
- `lib/printBridge.ts` is the only raw `fetch` in this package, on purpose: the bridge is a
  loopback app, not the StockKart API, so `apiClient`'s base URL and auth headers would be wrong
  there. Everything that talks to the StockKart API goes through `api/print.api.ts`.
- `lib/printDocument.ts` saves the printer file and opens PDF previews for both modals.
- Open follow-up: the `.prn` fallback does not set the printer's pitch (the bridge adds that),
  so without a bridge the operator sets it on the printer.

### Advanced product search (`search/`, `ui/search/`)

Product Search and Scan & Sell call `POST /inventory/search` (`inventoryApi.searchAdvanced`, `useInventorySearchQuery`): text + filter groups + facet counts + sort + paging in one request. The filter panel is built from `GET /inventory/search/fields` (`useSearchFieldsQuery`), so a vertical field marked `searchable` in its schema appears with no frontend change.

- `search/searchState.ts` — the page state and pure helpers (`toggleValue`, `setRange`, `clearFilters`, …); a group never has zero values.
- `search/searchUrl.ts` — the only code that reads or writes the URL (`?q=&f=field:op:payload&sort=&page=&size=&dump=`); property-tested round trip.
- `search/useProductSearch.ts` — the page's state machine. An empty URL is the **default search** (everything in the shop, default sort, first page of 20), so the page opens on products rather than an empty form. Filter ticks apply after 250 ms, sort/page at once, text waits for Search; every change goes to the URL, which is the source of truth. Leaving the default search pushes a history entry (Back returns to it); refining replaces.
- `ui/search/` — `SearchFilterStrip` (one dropdown per filter under the search bar, sort at the right end), `ActiveFilterChips` (plain-English wording in `search/filterChips.ts`), `SortSelect`, `CompanyChips` (Scan & Sell; Alt+1…5 picks a chip).

### Supplier bills: tax treatment, preview and corrections

- **Tax treatment.** Stock-in asks whether the bill's line amounts already include GST
  (`EXCLUSIVE` / `INCLUSIVE`). Left blank, the server reads it from the rows (cost at MRP: inclusive; below MRP: exclusive), else the vendor's `defaultTaxTreatment`, and the page shows which under the dropdown (`taxTreatmentSource`). A choice (or vendor default) the rows contradict shows the server's `taxTreatmentConflict` as a warning with a confirm checkbox; stock-in sends `confirmTaxTreatment` only when it is ticked and refuses otherwise. The type is
  owned by `@inventory-platform/user` (vendors) and re-exported from `/types`.
- **Bill preview.** The header subtotal, tax, invoice total and the summary bar come from
  `POST /vendor-purchase-invoices/preview-totals` (`usePurchaseTaxPreviewQuery`, debounced). The
  page sends the same rows as stock-in (`buildBulkItems`) and shows what comes back; it does not
  compute GST, schemes, discounts or totals itself. Line subtotal, tax total and invoice total are
  read-only, filled from the preview, and sent on stock-in so the bill stores them; the server
  works out any that are missing. Needs
  inventory-api #190 deployed first.
- **GST rate from the HSN.** Once a row's HSN is typed, `HsnGstRateSelect` (`ui/`) offers the
  rates the CBIC notifications allow for it, from `GET /taxation/hsn-gst-rates`
  (`useHsnGstRatesQuery`). Picking one fills CGST and SGST with the halves the server sends;
  both stay editable, and a rate typed by hand shows as "Custom". Used in the stock-in grid and
  the product detail form.
- **HSN box.** The stock-in grid and the product detail form keep only digits, at most 8
  (`lib/hsnInput`). The API requires a 4, 6 or 8 digit HSN on every GST (non-BASIC) item and
  refuses to blank one, and its message is shown as is (inventory-api `feat/hsn-validation`).
- **HSN must be in the GST HSN list.** A code with the right shape can still be one the GST
  portal rejects (`30049009` failed Kuber's GSTR-1). The API refuses to save a lot whose HSN is
  not an exact 4, 6 or 8 digit entry of the official list with a 400,
  `HSN code <code> is not in the GST HSN list` (a bulk stock-in names the row), and that message
  is shown like any other save error. To say so before saving, `HsnCheckHint` (`ui/`) sits under
  every HSN box: the stock-in grid, the product detail form in Product Entry, the product edit
  form (`InventoryAlertDetails`) and the HSN column of the Excel import preview. It reads `known` and `description` from the
  same `GET /taxation/hsn-gst-rates` answer as `HsnGstRateSelect` (one cached request per code)
  and shows "Not in GST HSN list" when `known` is false, the official description when it is
  true, and nothing under four digits or while the answer is on its way. The list and the rule
  live only in the API.
- **Correcting a header.** `VendorInvoicesPage` → `AmendInvoiceHeaderForm` sends
  `PATCH /vendor-purchase-invoices/{id}` through `useAmendVendorPurchaseInvoiceMutation`. Header
  only (bill discount, round off, tax treatment), with a required reason. While the form is open
  it shows the saved figures beside the corrected ones from `POST .../{id}/amend-preview`
  (`useInvoiceAmendmentPreviewQuery`), marks the ones that change and says the journal will be
  reposted; Save is off when nothing would change. After saving, the toast and the "Last
  corrected" line give the invoice total and tax before and after.

### Rate rules (`ui/rateRules/`, `queries/rateRules.queries.ts`)

- **Profile → Rate rules** (`RateRulesSection`, registered by `plugins/registry`) edits the shop's
  ordered rate rules: name, base, discount % and scheme (`SchemeInput`, shared with Scan & Sell).
  Rules keep the order they were added in; "Save rules" (the only save button) sends
  `PUT /shops/active-shop/rate-rules` and then refetches the rules and reloads this shop's
  capabilities (`features.rateRules`) in place, keeping the old value until the new one arrives
  (`fetchCapabilities({ force: true })`). A 403 reloads the rules, so the section turns
  read-only; a 409 (`RATE_RULES_CONFLICT`, someone else saved first) shows the server's message
  and loads the rules now saved. The draft helpers live in `lib/rateRulesDraft.ts`.
- **The backend decides; this package carries.** Base choices come only from the API's
  `baseOptions` (the picker is hidden when there is one), never from the shop type. Each rule's
  row shows its sample, matched by name from what `POST /rate-rules/preview` returns for the
  draft, price, GST label and `termsText` as sent; the screen does no rate, discount, scheme or
  tax arithmetic. A rule that cannot be generated shows "Not generated" with the server's reason
  in words (`skippedReasonText`).
- **Access.** When `enabled` is false (cafe) the registry hides the Profile tab
  (`useRateRulesAvailable`) and the section renders nothing; it is read-only (no inputs, no
  Save) when `canEdit` is false. The owner grants editing per person under Access Control
  ("Edit rate rules and rates", `rateRulesEdit`).

### Rate rules display (`ui/rateRules/`)

`GeneratedRatesList` shows rule-generated rates exactly as the API returns them: price, `termsText`, a GST label (`INCLUSIVE` "incl. GST", `EXCLUSIVE` "+ GST"), an "overridden" marker when `manual` is set, an "unsaved" marker on rates whose terms were edited and not saved (`pendingEdit`), and rules skipped or left below cost (`BELOW_COST` is worded "below cost"; a `REPLACED_BY_RULE` warning says the rule now sets a rate that was typed by hand). Input ids come from `useId`, never from rate names. Given `canEdit` (the `rateRulesEdit` grant) a rule rate offers its discount % and scheme (`SchemeInput`), never its price, plus "Reset to rule" on an overridden rate. Those sit on one row under the rate's name and terms (it wraps on a narrow screen, Reset at its end), with the "schemes can't be removed by override" note under the row. Nothing here works out a price.

- `EntryRatePreview` is the Product Entry block: it fetches the preview itself (debounced `useRateRulesPreviewQuery` on the typed PTR / MRP / selling price / cost / GST, plus `costPriceIncludesTax` from the bill's server-resolved tax treatment; `lib/ratePreviewRequest.ts` builds the request) and shows the result read-only. Overrides cannot clear a discount or scheme (the server treats blank as unchanged), so the editor restores the saved value and points to "Reset to rule". Term overrides exist only on a saved batch, so a new batch has no edit action (the backend ignores terms on create).
- On Product Entry the hand-typed "Rates (optional)" editor and "Default rate" select stay distributor-only. Any non-cafe shop whose backend flag `features.rateRules` is true (never by counting rules), retailers included, sees `EntryRatePreview` instead (`lib/entryRateFlags.ts`).
- `core/pricing` imports `GeneratedRatesList` (and `isRuleRate`, exported from `lib/pricingRate.ts`) from the barrel for the price edit page; the Profile → Rate rules sample rows use it read-only too.

### Scan & Sell rate picker (`ui/scanSell/`, `lib/scanSellRatePick.ts`)

- `RatePicker` is the rate dropdown on each cart line (list and grid views): ui-kit `FilterDropdown block` with a `ChoiceList`, as Product Search's sort, not a native `select`. It reads `Rate: <option>`, or `Rate: Custom` when the line's price matches no option (Custom is not offered as a choice); picking the option already shown does nothing. Options come from `buildRateOptions`: MRP / PTR / Cost and the batch's rates. Each option's value is unique (`system:priceToRetail`, `rate:Rate-A`), so a rate named like a system option can never be taken for it (the API also reserves MRP / PTR / Cost as rule names). A rule rate is labelled `Rate-A · 83.64/unit + GST · PTR less 8%, 10+1` from the API's `price`, `gstMode` and `termsText`. System options and legacy rates keep the labels they had before rate rules: `PTR (₹100.00)` in the grid (table) view and `PTR · ₹100.00` in the list (card) view. Formatting only, no arithmetic.
- **A pick sends `{ id, unit, rateName }` and nothing else** (`ratePickRequest`). On a shop with rate rules (`features.rateRules` from the shop capabilities store) MRP / PTR / Cost send their system name (`maximumRetailPrice`, `priceToRetail`, `costPrice`): the cart puts that batch field on the line, per sale unit; on a line at a rule rate disc and scheme go back to the batch's own sale defaults, on any other line they stay (a typed disc survives a PTR pick). On a shop without rate rules MRP / PTR / Cost send what they sent before rate rules, the option's batch price as `{ priceToRetail }` (the price path), so those shops do not depend on an API that knows system names. A rule rate sends its name: the cart puts the rate's base price, disc and scheme on the line. The page takes price, disc and scheme from the response, and the line's typed disc is dropped (`clearDiscountOverride`) so the next quantity sync does not resend it. A legacy hand-typed rate keeps the price path (`priceToRetail`). `rateName` is never sent with a unit change (the API returns 400).
- **What the picker shows** comes from the cart line's `appliedRateName` (`appliedRateNamesByLine`, `selectedRateValue`): a system key shows MRP / PTR / Cost, a rate name shows that rate, even though the line carries the base (PTR 100) or a per-tablet price rather than the option's figure. When it is null (a manual price, disc or scheme edit cleared it, or the line is on the batch's own price) the picker matches system and legacy options by the line price, as before; rule rates are never matched by price. Only for a cart response without the field (an older API) does the page fall back to the rule rate picked here (`pickedRateNames`, dropped for lines no longer in the cart by `prunePickedRateNames`). Only rule-rate names are stored there (`pickedRuleRateName`); an MRP / PTR / Cost pick forgets the line's entry and is never stored as a system key.
- **Every shop gets the picker, rules or not** (it is not gated on `features.rateRules`). Since the API keeps a line's own price, disc and scheme on +, scan-again and unit switch for all shops, picking MRP / PTR / Cost is how a line goes back to the batch's price after a manual price edit. With rate rules on it also takes a rule-rate line back to the batch's disc and scheme, and the system pick bills per sale unit on a sub-unit line.
- **First add of a lot** sends only a disc the user typed, never the batch's own (`saleDiscountToSend`), and no scheme, so the backend applies the batch's default rule rate (or, without one, the batch's own disc and scheme, as before). Lines already in the cart keep resending their disc as today.
- Cart errors (400 / 404, such as an unknown rate, a unit switch under one whole unit or a lot missing from the cart) show the server's message in a toast and reload the cart.

### Barcodes page (`pages/BarcodesPage.tsx`)

- **Type: Generated or Existing.** Generated (default) lists the shop's `barcode_pool` codes
  (made here, or attached with Attach). Existing lists barcodes saved only on products, such as
  manufacturer codes, for products whose Available is above zero. The API works out Available;
  the page only sends `source`. Existing rows can be selected and printed, never attached or
  deleted. "Prints N stickers" shows when a shared code prints one sticker per product.
- **Status** (Generated only): All, Unused, Attached, Delete requested.
- **Delete unused codes.** The shop owner deletes for good (`POST /barcodes/delete`) after a
  confirm that warns printed stickers stop being recognised. Anyone else sends a request
  (`POST /barcodes/delete-requests`); requested rows show "Delete requested" and who asked, and
  the owner approves with Delete or turns it down with Reject. Owner-ness comes from
  `useShopAccessStore` (display only; the API checks it). No delete action shows until shop
  access has loaded.
- **Selection.** Rows are keyed by `code`. Switching Type clears the selection. "Delete selected"
  counts only the selected unused codes on screen.

### Barcode sticker printing (`lib/renderBarcodeLabelsHtml.ts`, `ui/labelLayout/`)

- **Layout comes from the server.** Profile → Barcode labels edits a draft; the field catalog
  (`GET /barcode-label-layout/field-catalog`) supplies sticker sizes (incl. `38x38`), sheet presets
  and `rollLimits`, and the live preview reads the draft's resolved layout from
  `POST /barcode-label-layout/preview` (`useLabelLayoutPreviewQuery`). The screen does not compute
  sticker, sheet or roll geometry, and does not range-check the roll fields; the server does and the
  preview shows its message.
- **Multi-across rolls.** For `ROLL`, "Labels across the roll" and "Gap between columns" are saved
  as `rollLabelsAcross` / `rollColumnGapMm`. The layout then carries `rollSpec` (page box for one
  roll row plus `pitchMm`, the column pitch snapped to 203 dpi dots by the server), and the
  renderer prints one roll row per page with `@page { size: <row>; margin: 0 }`. Without a
  `rollSpec` the old single-column roll output is unchanged. Needs inventory-api #239 deployed.
- **Compact template.** Prints values only (no "PRODUCT NAME:" prefix) unless a field's label is
  switched on; the server resolves this per field (`showLabel`). Left-column values wrap at word
  breaks to two lines, the header and the price stay on one line, and nothing grows past the
  sticker size (checked for 2-up 38x38). The right column is as wide as its longest value (up to
  60%), so "₹350.00" prints whole instead of "₹350…". The header line and the bars are centred
  across the sticker.
- **Lines per sticker.** The server's `maxLines` follows the sticker height: 4 on 25 mm
  (`38x25`, `50x25`), 6 on `38x38`, 8 on `100x50`. When the lines do not fit beside 38% bars,
  `fitStackedSticker` shortens the bars (down to 7 mm) and only then shrinks the text (down to
  6.5 pt). Layouts that already fit print exactly as before. Needs the matching inventory-api
  change deployed, or Save rejects more than the old limits.
- **Long lines wrap when there is room (Stacked).** A line too wide for one row (estimated per
  character, `estimateTextWidthMm`) breaks at word breaks onto a second line instead of ending in
  "…", but only if the sticker still fits it: `planStackedSticker` counts the wrapped line twice
  and accepts it only while the bars stay at least 7 mm and the text at least 8 pt
  (`MIN_WRAP_LINE_PT`). Lines are tried in print order, so the product name usually wins; a line
  past that keeps its "…", and nothing goes past two lines. A 2-up 38x38 Sports King sticker
  prints "LEGGINGS ELASTANO N (S)" whole on two lines; a 25 mm sticker with four lines has no
  room and keeps the "…". The layout preview uses the same renderer, so it shows the same lines.
- **Barcode position.** `TOP` (default) or `BOTTOM` applies to both templates. On Stacked, `BOTTOM`
  prints the field lines first, then the bars with the code under them.
- **Copies of each sticker.** The Print barcode stickers popup asks how many copies of each
  sticker to print (default 1); the renderer repeats each label in place (`RenderOptions.copies`),
  so one product printed 6 times on a 2-across roll fills 3 full rows. Use this instead of the
  printer dialog's Copies, which reprints a whole page and leaves the right column empty.
- **Bars a scanner can read.** Thermal printers print whole dots (0.125 mm at 203 dpi).
  `lib/barcodeDots.ts` sizes each printed Code128 module to a whole number of dots, measured
  against the sticker in the print window (≈24 mm wide for a 14-character code on 38 mm), with
  6 mm bars and crisp edges. A symbol stretched to the label prints cleanly but does not scan.
  This is print rendering against the laid-out DOM, so it stays in the frontend.
- **Printer driver (TSC TE244).** Stock = full roll row (e.g. 3.11 × 1.50 in for 2-up 38x38 with a
  3 mm gap), Graphics → Dithering **None**, Direct Thermal, Chrome print scale 100 %.

### Shop-shared grid columns (`ui/shopLayoutGrid/`, `lib/gridLayoutModel.ts`)

- **Layout comes from the server, per shop.** Column order, widths and hidden columns in the
  product entry **grid** view are one shared layout for the shop
  (`GET/PATCH/DELETE /shops/active-shop/grid-layouts/product-entry`, `useGridLayoutQuery`).
  Scroll position stays in the browser; columns keep their width on any screen and the grid
  scrolls sideways instead of squeezing them. List view follows the same **hidden** columns
  (optional fields disappear from each product's form) but has no widths or order of its own.
- **One column list.** `ProductEntryPage` builds `gridColumns` (key, header, fill-row control,
  row cell) once; `ShopLayoutGrid` draws the header, the "Fill all" row and every row from it,
  so order and widths always line up. Keys match the backend `GridColumnCatalog`
  (`field:<schemaKey>` for vertical schema fields), so a vertical's own fields need no grid code.
- **Rules from the server.** The catalog says which columns are `required` (to save), `hideable`,
  `reorderable` and pinned `FIRST`/`LAST` (`#`, Actions). Required fields (including Packaging,
  which both views now check on save) cannot be hidden. Only owners and admins (`canEdit`) see
  the resize handles, header dragging and the **Columns** drawer (`ShopLayoutColumnsBar`, in
  both views; list view's drawer shows/hides only); everyone else sees the shop's layout
  read-only.
- **Profile → Product entry columns** (`ShopLayoutColumnsSection` for `product-entry`, registered in
  `plugins/registry/src/profile-tabs.ts`) lists every catalog column with the server's `label`:
  show/hide, move up/down and width in px, plus Reset to defaults. Read-only for non-admins.
- **Another screen.** `ShopLayoutGrid`, `ShopLayoutColumnsBar`, `ShopLayoutColumnsSection` and the
  `gridLayout` queries all take a `gridId`. Add the id to `GRID_IDS` (and a `GridCatalog` on the
  backend), build that screen's column list, and render `<ShopLayoutGrid gridId=… />`.
- **One change per save.** A resize, move or show/hide is sent as one `PATCH` change; the cache
  updates first (`applyGridLayoutChange`) and the server's answer, which includes anything other
  members saved meanwhile, replaces it. Needs the matching inventory-api change deployed; until
  the layout loads the grid renders with content-sized columns as before.

## UI chrome

Prefer `productChrome` / `registrationChrome` from ui-kit for Scan Sell, carts, and registration grids.

## Related

- `@inventory-platform/schema` — vertical field inputs
- `@inventory-platform/plugin-cafe` — cafe sell surface overlay
- `@inventory-platform/pricing` — price edit
