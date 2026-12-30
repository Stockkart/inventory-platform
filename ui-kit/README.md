# @inventory-platform/ui-kit

StockKart design system — presentation-only React components, tokens, and **chrome** class maps.

**Rule:** ui-kit must **not** import API clients, session stores, routing, or domain packages.

## Commands

```bash
pnpm nx storybook ui-kit
pnpm nx build-storybook ui-kit
```

## Import

```tsx
import {
  Button,
  FormField,
  Stack,
  PageHeader,
  Table,
  journeyChrome,
  chartChrome,
  shellChrome,
} from '@inventory-platform/ui-kit';
```

Theme: wrap with `ThemeProvider`, or `@import '@inventory-platform/ui-kit/theme/tokens.css'`. Put `THEME_PRE_PAINT_SCRIPT` in an inline `<head>` script so the saved theme applies before the first paint.

A theme is a **mode** (Light, Dark, System) and an **accent** (Navy, Teal, Indigo, Rose, Amber), saved in the browser (`sk-theme-mode`, `sk-theme-accent`) and written to `<html data-theme data-accent>`. `ThemeMenu` is the header control; `ThemeModePicker` and `ThemeAccentPicker` are the larger controls used on Profile → Appearance. `useTheme()` gives `theme`, `mode`, `accent`, `setMode`, `setAccent`.

**Accent vs text tokens.** `--sk-color-accent` (and `-brand`) is a fill: put `--sk-color-on-accent` text on it. Accent-coloured text on a surface is `--sk-color-accent-text`; links are `--sk-color-link`. Status colours follow the same split: `--sk-color-danger` fills, `--sk-color-danger-text` text. No colour literals outside `theme/tokens.css` (enforced by `theme/noHardcodedColours.test.ts`).

## Layers

| Layer       | Location                                     | Examples                                                                                                                                                                                                                                                               |
| ----------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tokens      | `theme/`, `tokens/`                          | `--sk-*` CSS variables                                                                                                                                                                                                                                                 |
| Primitives  | `forms/`, `layout/`, `feedback/`, `overlay/` | `Button`, `Box`, `Alert`, `Drawer`, `FloatingPanel`                                                                                                                                                                                                                    |
| Patterns    | `patterns/`                                  | `PageHeader`, `PaginationBar`, `AppShell`, `CalculatorPanel`, `ComparisonTable` (plan feature grid, pinned label column), `SaleBanner` (scrolling sale strip, no close button), `UpgradeLock` + `PremiumCrown` (screen a plan lacks; lime crown, `--sk-color-premium`) |
| Chrome maps | `patterns/*Chrome*`                          | CSS module class bags for domains                                                                                                                                                                                                                                      |

Dense grids with shop-set column layouts use `GridColGroup` + `denseDataGrid.tableFixed` (fixed
widths, sideways scroll), `ResizableHeaderCell` (drag or arrow-key resize, optional drag-to-reorder)
and `ColumnManager` (drawer to reorder and show/hide columns; locked columns cannot be hidden), whose
rows are also exported as `ColumnList` (with optional px width fields) for settings pages.
They are presentation only: the caller owns widths, order and saving.

Domain widgets and pages stay in `core/*/ui` and `core/*/pages`.

**Promo palette.** `--sk-color-promo` / `-promo-hover` / `-promo-text` are the brochure amber of the one headline promo (`Button variant="promo"`, the "Most popular" pills); `--sk-color-on-dark` is text on surfaces that stay dark in both themes (sale strip, My Plan hero). Same values in light and dark.

**Logo.** `BrandLogo` (`variant="wordmark" | "mark"`) draws the StockKart logo in one solid colour (`--sk-color-brand-logo`): navy `#1e3a5f` in light mode, white in dark mode, whatever the accent. The logo PNGs in `icons/brand/` are one flat colour used as a CSS mask; the consumer's class sets the height only. The sale strip (`SaleBanner`) is filled with `--sk-color-brand-hover`, so it follows the accent too.

**Categorical palette.** `--sk-color-category-1` … `-6` (light and dark values in `theme/tokens.css`) tell sibling groups apart, e.g. cafe menu sections. They are not status colours; use `--sk-color-success` / `-warning` / `-danger` / `-info` for state.

## Chrome map

| Export               | Use for                                                                                                                                                                                                                                                     |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `shellChrome`        | Dashboard header, sidebar, notifications, help panel                                                                                                                                                                                                        |
| `journeyChrome`      | Auth + onboarding / shop registration                                                                                                                                                                                                                       |
| `chartChrome`        | Analytics filters, KPIs, chart frames (`plot` = fixed height)                                                                                                                                                                                               |
| `productChrome`      | Scan Sell, carts, cafe stock lines, barcode page fields (`barcodeCountField`, `barcodeBatchField`, `poolStatusField`, `poolSearchField`, `barcodeAttachList`, `barcodeAttachItemSelected`; full width on a phone)                                           |
| `accountingChrome`   | Ledger / journal layouts                                                                                                                                                                                                                                    |
| `surfaceChrome`      | Generic dashboard surfaces, profile tiles, profile settings tabs (`invoiceSettings*`, `cardBuilder*`, `rateRules*`), My Plan (`plan*`)                                                                                                                      |
| `searchChrome`       | Filter strip under a search bar: `FilterStrip` + `FilterDropdown` pills, `FacetCheckboxList` inside; `CollapsibleGroup` for vertical panels. `FilterDropdown block` + `ChoiceList` is the custom single-choice dropdown for a form row (no native `select`) |
| `registrationChrome` | Product registration grids / vendor cards                                                                                                                                                                                                                   |

### Plan surfaces

- `PlanCard` `features` take plain strings or `{ label, comingSoon }`; `comingSoon` adds an amber "Coming soon" badge (story: _Patterns/Plan card → With coming soon lines_). The dashboard equivalent is `surfaceChrome.planComingSoon` on a `Badge variant="warning"`.
- `surfaceChrome.planTopUp*` is the My Plan "Add-ons & top-ups" disclosure: `planTopUpToggle` goes on a `Button variant="ghost"` with `aria-expanded` / `aria-controls`, `planTopUpBody` on the controlled panel, `planTopUpGrid` / `planTopUpCard*` for the add-on cards.

## Dropdowns

No native `<select>` or `<datalist>`, here or in any package (ESLint bans them). `Select` is the StockKart dropdown: a field-styled button that opens `ChoiceList` in an `AnchoredPortal` panel (out of scroll containers, over modals, flips up near the bottom). It keeps the native props (`value`, `onChange` with `event.target.value`, `options` or `<option>` children, `id`, `name`, `required`). Filter pills use `FilterDropdown` + `ChoiceList`.

## Button language

- **In-app actions:** `variant="solid"`
- **Marketing CTAs:** `variant="brand"`
- **Headline promo CTA** (one per hero, e.g. "Start Free Trial"): `variant="promo"`, brochure amber matching the "Most popular" pill

## Migration recipes

### List page

`PageHeader` + `SearchInput` + `Table` (+ loading/empty rows) + `PaginationBar` + `EditModal`. Prefer these over raw `<table>` / search inputs when touching a file.

### Tables on tablet and phone

`Table` scrolls sideways inside its own box; under 1024px its first column stays pinned. `DenseTable` does the same for its first column. Laptops are unchanged.

For a list page that should read as cards on a phone (under 768px), pass `cards` to `Table` and a `label` to every `TableCell` (`DenseTableCell` accepts `label` and renders it as `data-label`, but `DenseTable` has no phone card layout yet, so the label is not shown): `<Table cards>` ... `<TableCell label="Phone">`. The header row stays for screen readers; each cell shows its label above the value. A cell without `label` shows the value alone. Phase 3 pages should render a dash for empty values so a label never sits beside nothing.

For an entry screen (Sales, Purchase, Product) pass `cards="entry"` instead: rows become cards below 1024px or on touch, `html[data-entry-layout="cards"]` forces cards at any width and `html[data-entry-layout="grid"]` turns them off (a saved Grid choice beats the touch default). A laptop with a mouse and no saved choice keeps the grid. `TableEmptyRow` / `TableLoadingRow` drop the card border in card mode (via `:has`; iOS before 15.4 still shows them as a bordered card). Put `EntryLayoutSwitch` on the screen so staff can pick Grid or Cards; it saves the choice per device and is hidden on a laptop with a mouse until a choice exists. Use `useEntryLayout()` when the page itself must render differently; the CSS and the hook read the same saved value.

### Sticky page actions

`StickyActionBar` holds a page's primary actions (Save, totals + Submit). On a laptop with a mouse it is a plain inline row. Under 1024px or on touch it sticks to the bottom (above the on-screen keyboard and the home indicator). Make it a direct child of the page scroll container; `position: sticky` does nothing inside a non-scrolling wrapper. Extra DOM props (`data-guide`, `aria-*`) go on its wrapper. Inside `AppShell` with a page key strip it lifts by `--sk-shell-footer-height` (2.5rem, 0 on a phone where the strip is hidden) so it never covers the F-keys.

### Simple form

`Stack` + `FormField` (+ `required` for the red asterisk — do not also put `*` in the label string) + `Button variant="solid"`.

On a phone (under 768px) `FormRow` collapses to one column; on touch devices inputs, buttons and the dropdown trigger are 44px tall with 16px text. Laptops with a mouse are unchanged.

### Dashboard section

`PageHeader` + `Card` / domain chrome classes — avoid nested card stacks without hierarchy.

## Overlays

| Export          | Use for                                                                                                    |
| --------------- | ---------------------------------------------------------------------------------------------------------- |
| `Modal`         | Exclusive dialogs — dims the page, closes on backdrop click and Escape                                     |
| `Drawer`        | Side sheets; locks body scroll, traps focus and returns it to the opener; `size="lg"` is 480 px            |
| `Popover`       | Anchored transient surfaces                                                                                |
| `FloatingPanel` | Persistent, **non-modal** surfaces the page keeps working underneath — draggable, portalled, no focus trap |

`sharePdfOrOpen(blob, filename, { layout, open })` (DOM-only) shares a PDF through the OS share sheet when `layout` is `'cards'` and the browser can share files, otherwise calls `open`. It resolves to `shared`, `cancelled` (sheet closed: nothing else happens), `opened`, or `needs-tap` with a `share()` closure to run from a fresh tap button (the tap expired during the download).

On phones (below 768px) `Modal` is a full-screen sheet with a sticky header and a footer that rides above the on-screen keyboard (`useKeyboardInset`, `--sk-keyboard-inset`); drawers are unchanged.

Reach for `FloatingPanel` only when the user needs the page while the surface is open (the calculator is the case it was built for). Anything exclusive is a `Modal`. Its `--sk-z-floating` sits below `--sk-z-modal`, so a real dialog covers it.

`FloatingPanel` takes focus when it opens; pass `autoFocus={false}` when restoring a panel that was left open, so a page load does not pull focus away from the page. The title bar drags it; the grip is a separate focusable handle that moves it with the arrow keys.

`CalculatorPanel` is a `FloatingPanel` with a keypad, readout and tape. It is presentation only: the host passes the formatted `display`, `pending`, `memory` and `tape`, and receives each press as a `CalculatorKey` through `onKey`. The arithmetic and persistence live in `platform/shell` (`calculatorEngine.ts`, `DashboardCalculator.tsx`).

## Storybook

Public exports should have stories under `src/**/*.stories.tsx`. Prefer `--sk-*` tokens in new CSS modules.
