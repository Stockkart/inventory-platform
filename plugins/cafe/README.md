# @inventory-platform/plugin-cafe

**Status:** Active

Cafe vertical plugin: ingredient-oriented stock, menu admin, and sell (ScanSellPage
cafe layout with menu catalog + quotations) — loaded by `verticalId` via the plugin registry.

## Owns

- Routes: menu, menu-sell (→ ScanSellPage cafe layout), manual-stock (ingredient search), cafe-recipes,
  cafe-throw-away, cafe-count
- Nav contribution **Cafe** (ingredient registration/search labels, Menu, Sell)
- Cafe-specific page UI under `pages/` (MenuAdmin, ManualStock; Sell reuses core ScanSellPage)
- Kitchen tickets (KOT): punch API, print queue (with dedupe), the ticket strip
  (`ui/KotTicketStrip.tsx`), and the Print KOT action mounted on the Sell screen through
  `VerticalPlugin.sellActions` (`ui/CafeKotBar.tsx`)

### Print KOT on the Sell screen

There is one cafe order surface, and it is the Sell screen. `ui/CafeKotBar.tsx` sits with the
order it punches — below the Current order card, above the totals — and is mounted through
`VerticalPlugin.sellActions`, rendered by `VerticalSellActions` from
`@inventory-platform/routing`, because `core/product` is `type:core` and may not import this
package. Process Payment stays the final step and is untouched; estimates are not orders and
get no bar.

Pressing it punches the whole cart: `POST /cafe/purchases/{purchaseId}/kots` with a
non-blank `Idempotency-Key`, and `{ orderType: 'TAKE_AWAY' }` as the body only when **Take away** is
ticked (the slip then prints TAKE AWAY; no body means dine in). **The server computes the delta** — everything on the order
that the kitchen has not already been sent — so a second press after two more items sends only
those two, and a press with nothing new creates nothing and says so plainly ("Nothing new to
send"). A no-op dressed as an error makes a cashier press again.

- **One press, one round.** `punch.isPending` disables the button only after React re-renders,
  so a synchronous in-flight ref guards the window a double click or an impatient second tap
  on a slow connection lands in.
- **A failed punch is stated, never swallowed** — it is an order the kitchen never sees.
- **A punch whose response is lost resumes on the next mount.** The idempotency key is parked
  in `sessionStorage` (`lib/punchKeyStore.ts`) before the request goes out; on mount the bar
  finds the parked round, replays it under the same key, prints what the server replays, and
  says so. The slot is keyed by `purchaseId`, so switching carts remounts the bar and that
  cart's stranded round is picked up in turn — no cart is skipped because another was
  stranded first.
- **The Take away tick belongs to the cart's next rounds.** It starts off for each cart. While a press
  has no answer yet it is locked on that press's choice, which is parked with the key: the replay
  returns that round, so a changed tick would be ignored.
- **A replayed ticket does not print twice.** One set of already-queued kotIds decides both
  the strip and the print queue: only `/reprint` stamps a slip REPRINT, so a second unstamped
  copy of the same KOT number is exactly what a cook reads as a second order.
- **One row per ticket, its action at the end** (`KOT 4 · BEVERAGE · Printed  [Reprint]`). READY
  prints, FAILED retries, and only a ticket already on paper offers Reprint — the PDF opened is the
  blob `/reprint` returned, the only render carrying the REPRINT stamp. The bill's earlier rounds
  (`GET /cafe/purchases/{purchaseId}/kots`) are listed below as `Sent`, so a slip lost before a
  reload or cart switch can still be reprinted.

### Dine In: New, Cooking, Delivered

`pages/CafeOrdersPage.tsx`. A fully paid order's button reads **Print KOT + bill**: one press sends
the ticket, the API bills and completes that order, and both print (`lib/printOrder.ts`). The browser
gets one PDF. The desktop app gets each ticket and the bill as its own print job, because one job has
one paper length. If the bill fails, the ticket still prints and the order stays in New to retry. That order can be
rejected, not refunded, until it is billed. Reprint KOT always asks for a REPRINT stamp; after a
`NotPrintedError` (nothing reached the printer) Print ticket again asks for none.

The desktop app carries its own copy of these screens, so it needs a release to get them.

Sent orders of the last 24 hours show under Cooking and Delivered, with Reprint KOT (stamped REPRINT
by the API), Reprint bill once billed, Delivered and Undo. A billed order offers no Hand back money.

### Menu portions

An item is priced **either** by one `sellingPrice` **or** by a list of portions (`rates`), never
both. `pages/MenuAdminPage.tsx` edits portions as rows of **name + price**, the same shape the
pricing screen uses for custom rates (`core/pricing/src/pages/PriceEditPage.tsx`): Add portion,
type a name and a price, × to remove. Once an item has a named portion the single price field
steps aside. Items reach a cart only from the Sell screen, whose picker asks which portion; the
card's own button is **Save**, the same save as the header's Save menu.

- **Portion rows are keyed by position.** The id freezes on the first letter typed, so a row keyed
  by it remounted mid-keystroke and dropped the cursor after one character.

- **The id is frozen, the name is not.** A portion's id is a slug of the name it was first given
  (`Half Cup` → `half-cup`, de-duplicated within the item) and is never regenerated. It is what
  rides in `menu:<itemId>@<rateId>`, so renaming `Half` to `Half plate` changes only what the
  shop reads; every cart line and kitchen ticket still points at the same portion.
- **The dirty check includes `rates`.** `normalizeSectionsForCompare` must compare the portions
  or Save stays grey over an edit the cashier can see on screen — exactly the bug that shipped
  when `department` was added. `pages/MenuAdminPage.test.tsx` asserts it against the real
  button's real disabled state, and the assertion was confirmed to fail when `rates` is dropped
  from the comparison.

### Shared extras

`ui/ExtraGroupsEditor.tsx` ("Shared extras" on Menu admin, owner, manager or admin only; a cashier still sees only the
availability list) edits the menu's `extraGroups`: a group has a name, Required (pick exactly one: `min 1, max 1`) or
optional up to N (`min 0, max N`), and options with a name, a price, an optional veg / egg / non-veg mark and
an available switch. Each dish card then ticks the groups it offers (`extraGroupIds`, in tick order).

- **Ids are never made here.** A new group or option is sent without an id and the server derives a frozen slug on
  save; a rename changes only the name, so no ref on a bill breaks. A new group can be ticked on a dish once saved.
- **A save always sends the groups and every dish's `extraGroupIds` as loaded** when they were not touched, so the
  editor never depends on the server keeping what it was not sent. The dirty check covers both.
- **Deleting a group a dish still uses is refused by the API**, naming the dishes; the page shows that message.
- Ship order: this editor goes live only after the guest app and the Sell screen support extras. The old platform guest
  page (`t/:qrToken`, below) cannot show extras and must not stay reachable once a shop uses required groups.

### Stock items in menu sections

A sell-direct stock lot (Lassi, Coca-Cola) can be **placed** in a menu section from Menu admin
("+ Add stock item"). A placement is a `MenuItem` with `sellMode: 'direct'` and `inventoryId`;
no new collection. The lot keeps owning price and stock: a placed row
(`ui/LinkedStockRow.tsx`) shows them read-only and edits only **Station** and availability, and
the server strips any price, portions or GST sent on a placement.

- **The Sell screen still sells the lot, not the placement.** `CafeSellCatalogPanel` renders the
  lot inside its section and adds it by its `inventory:` ref, so checkout, stock decrement and
  refunds are unchanged. A lot placed anywhere drops out of the Direct stock group. A placement's
  `menu:` ref is refused for sale — priced from the menu it would be free.
- **Station is frozen on the cart line** when the line is written, from the placement; an
  unplaced lot keeps `KITCHEN`. A later menu edit never re-routes a line already on the bill.
- **"No ticket" is a real station (`NONE`).** The item is billed and claimed by the punch like any
  other, but no KOT is created and no number is burned. `ui/StationSelect.tsx` offers Kitchen,
  the stations the menu already uses, No ticket, and New station….
- **One placement per lot**, enforced on save; a placement whose lot was deleted stays saveable
  and shows "Stock item missing". The picker lists only unplaced sell-direct lots, read through
  `queries/sellDirectLots.ts`.

### Known gap — a withdrawal is not told to the kitchen

Reducing or removing a menu line on the Sell screen that the kitchen already has creates a
CANCEL ticket server-side, correctly stamped and routed to the station. **Nothing prints it.**
The browser is the only printer in this system (`lib/printKot.ts` is the only transport; the Go
print bridge is deferred), and no code path fetches that ticket, because
`CartLineReductionPort.lineReduced` is `void` and `CheckoutResponse` carries no ticket ids, so
the cancel `kotId` never reaches the client.

So the cook keeps cooking. Until the reduction path returns the cancel ticket id, the
confirmation in `core/product/src/ui/ScanSellMenuCartLine.tsx` tells the cashier plainly that
the bill changed and the station was **not** told, and to tell them. It used to say "that food
will be thrown away", which is worse than no confirmation: it converts uncertainty into false
confidence.

### Tables and QR ordering (shop side)

`pages/CafeTablesPage.tsx` (route `cafe-tables`, nav "Tables & QR", plan feature `CAFE_QR_ORDERING`) manages the shop's
tables and the QR ordering settings: on or off, one customer per table or several, pay first or pay last, and whether the guest's phone shows the shop UPI
id or scanner. Each table has a secret `qrToken`; the printed QR encodes the table's `orderUrl`, built by the server.
"New QR code" replaces the token, so the old printed code stops working. `lib/printTableQrs.tsx` prints one code or the
whole sheet, with the stockkart.co.in credit line. Tokens, names and rules come from the API; nothing is computed here.

### Dine In

`pages/CafeOrdersPage.tsx` (route `cafe-orders`) opens on the **Tables** tab (`ui/TableBoard.tsx`): every table, free or
taken, from the table board API, which also says whether a table takes one customer or several. **All** / **Taken** filter it
and **Add table** adds one. A tap opens the table's bill on the Sell screen (its checkout once payment was started). A table
with several sessions, a waiting or unfinished order, or only paid orders opens `ui/TablePanel.tsx` instead: Open bill,
New bill, Merge, Free table and that table's waiting orders. A paid order's own completed bill opens in
History with **View bill**. With one customer per table, **Add items** shows for a
session with no bill yet (prepaid orders): the new bill joins that session. `lib/tableBoardView.ts` decides which; names, counts and
amounts due are the API's. Selling on a table is described in `core/product`'s README.

A taken table is a card (`ui/TableCard.tsx`): its name as a header in the theme colour, or the table's own picked with
**Colour** on Tables & QR (the tap above), then per customer
the name (popup to change it, until payment starts), time open as hours:minutes (tap it for when they came), the amount (starts payment), **View**
(`ui/BillViewDialog.tsx`, what was ordered) and **Print**. A phone order
has no bill until its ticket prints: its amount takes payment on the order, and its name opens the panel. Print sends a waiting order (ticket, plus its bill when prepaid);
otherwise it punches the bill's unsent items, and prints the bill too when the guest has prepaid.

A paid table stays taken until its food is marked **Served** (the API's rule, cafe-dine-in-ux G1). **Captain** says who
serves the table: the guest block's small "Captain: Ravi" / "Pick captain" line, the Guest sheet and the order panel's
header open the picker (`ui/CaptainPicker.tsx`): the shop's active employees and logins in one searchable list
(`GET cafe/captain-choices`), the shop's recent captains first, any typed name (60 letters at most) or No captain.
The guest line (name, phone mark, time and item count) opens the Guest sheet (`ui/GuestSheet.tsx`): name and phone, Captain,
when the guest came, Print bill and the guest's other actions (Not served yet, Free table, Pay, Move, Merge).

The guest page warns a phone with no session when its table is already taken (`tableTaken` on the guest menu). Ordering
stays possible, because the same customer may have lost their session; the API refuses anyone else.

### Orders waiting (New tab)

The page reads the queue every 5 seconds and shows one card per guest order, grouped by
table: items, total, paid, and "Collect ₹X" or "Return ₹X" straight from the server balance. Actions: add payment, edit
quantities, move, merge session, reject, hand back money, close session, and **Print KOT**, which calls the order's kot endpoint and
prints each returned ticket through `lib/printKot.ts` (the same path as Sell). Nothing reaches the kitchen without that press. A
switch turns on a beep when the waiting count rises (browsers allow sound only after a click).

An order from an existing customer carries the same balance tag as Sell (`CustomerBalanceTag` from
`@inventory-platform/product`): "Due", "Advance" or "Past purchases", opening the balance and last 3 bills.

A line with extras (crust, toppings) lists their names under the dish, with one amount for the whole line. Edit order
labels each line with its extras, so two lines of one dish read apart, and sends each line's ref unchanged, so the
extras stay as the guest chose them.

### Guest ordering page (public)

`pages/TableOrderPage.tsx` is what a table QR opens: `/t/:qrToken`, no login, registered with the public routes
(`plugins/registry/src/public-routes.ts`) and kept out of `cafeRoutes` so it never gets dashboard nav. It calls the public API with its
own axios client (`api/cafe-guest.api.ts`), never `apiClient`, which would send a bearer token and bounce a 401 to login. The phone
remembers the guest's name and phone, and the session secret per table (`lib/guestStorage.ts`); a 410 means the cashier closed the
session, so the secret is dropped. Each order attempt carries one Idempotency-Key until it succeeds. Prices and every total come from
the API; the cart shows quantities only, and the total appears once the order is placed.

### Recipes (owner and managers)

`pages/CafeRecipesPage.tsx` (route `cafe-recipes`, nav "Recipes") lists every dish portion and extra option from
`GET /cafe/recipes` in menu order, with its status (Missing recipe, No ingredients to track, Recipe set) and a
"Missing recipe only" switch that asks the API for `?missing=true`; the missing count comes from the API.
`ui/RecipeEditor.tsx` edits one slot: ingredients are found with the registration product search
(`productApi.suggest` from `@inventory-platform/product`), each line takes a whole number per plate in the
ingredient's base unit, and "No ingredients to track" saves an empty recipe that counts as set. Save is
`PUT /cafe/recipes`, delete `DELETE /cafe/recipes?target=`; the target (`menu:<item>[@<portion>]`,
`extra:<group>=<option>`) never goes in the path. Units and amounts are checked by the API only: an ingredient
counted in kg, L or a pack is refused with the API's message (register it again in g / ml / pcs), shown as is.

Only the owner, an admin or a manager may open it: `platform/shell` `accessNav.ts` hides the nav item and blocks
the route unless `stockCorrection.canApprove` (the rule the API applies too). The sidebar item appears only once
the backend's `CafeUiContributor` lists `/dashboard/cafe-recipes`.

### Recipe suggestions (owner and managers)

The Recipes page has a **Suggestions** tab (`ui/RecipeSuggestionsPanel.tsx`), shown only with
`stockCorrection.canApprove` and loaded only when opened, because `GET /cafe/recipes/suggestions` reads 90 days
of counts and sales like Restock. One card per ingredient: the API's `expected` and `realUse` ("Potato: recipe
10000 g, real use ~5000 g"), the two counts and plates, the API's `note` when the ingredient is in several
recipes, and each recipe with its `current` and `suggested` amount. Accept (`POST …/suggestions/accept`) and
Ignore (`POST …/suggestions/ignore`) send `{ countId: closingCountId, target, productId }` for that one recipe;
a refusal shows the API message on that row and both buttons stay usable. Nothing is applied on its own and no
amount or ratio is worked out here. Restock shows no usage-based mark: the API sends no flag for it.

### Throw away (all staff) and stock count (owner and managers)

`pages/CafeThrowAwayPage.tsx` (route `cafe-throw-away`, nav "Throw away") is open to every staff member, cashiers
included: find the ingredient (`productApi.suggest`, as in Recipes), a whole quantity in its base unit, a reason
(Rotten, Spilled, Expired, Other) and an optional note, sent as `POST /cafe/waste`. The `requestId` is made when the
form opens and kept on every retry, so a double tap or a lost response is stored once; only a stored entry starts a
new one. The result shows the API's `deducted`, and its `shortfall` when more was thrown away than system stock held.

`pages/CafeCountPage.tsx` (route `cafe-count`, nav "Count") is for the owner, an admin or a manager, gated in
`platform/shell` `accessNav.ts` like Recipes. It lists `GET /cafe/counts/sheet` with system stock, reloaded every 15 s while the tab is visible; only the lines
given a count are sent (`POST /cafe/counts`), each with the system stock shown when that line was first counted, so a
sheet that reloads mid-count does not change it. Same `requestId` rule as Throw away. The saved count shows the API's
gap (`loss`, negative = found extra) and stock change (`applied`); nothing is worked out here.
`ui/CafeStockReportPanel.tsx` compares two of the latest 20 counts (`GET /cafe/counts/report?from=&to=`, count ids,
the two latest by default): received, recipe estimate used, thrown away and loss per ingredient, read-only.

Both sidebar items appear only once the backend's `CafeUiContributor` lists their paths.

## Does not own

- Core product registration implementation (`core/product` — cafe may deep-link / reuse paths)
- Plugin loader / nav merge (`plugin-registry`)

## Layout

`api/` · `queries/` · `lib/` · `pages/` · `ui/` · `routes/` · `routes.ts` · `nav.ts` · `types/` · `index.ts`

## Notes

- Ensure the dashboard layout loads the vertical plugin so cafe nav icons/labels resolve.
- Prefer `productChrome` for stock/search cards consistent with medical Scan Sell.
- `core/product` is `type:core` and may not import this package. Sell-screen UI owned by
  cafe is contributed through `VerticalPlugin.sellActions` and rendered by
  `VerticalSellActions` from `@inventory-platform/routing`.

## Related

- `@inventory-platform/plugin-registry`
- `@inventory-platform/routing` — `VerticalPlugin` type
- `@inventory-platform/contracts` — cafe menu types when shared
