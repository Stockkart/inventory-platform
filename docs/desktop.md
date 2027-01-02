# StockKart Desktop

The desktop app is the same StockKart as the website, installed on a shop's counter PC. It is
built mainly for Windows; a Mac build is produced on every release for testing. Its window shows
the **live website** (https://stockkart.co.in); `apps/desktop` holds only the shell around it:
the window, the menu, the keys a browser would keep, printing to a chosen printer, self-updates.

Specs: `.kiro/specs/desktop-app/` (the shell) and `.kiro/specs/desktop-live-screens/` (showing
the live website instead of a bundled copy).

## What needs a desktop release

| Change                                                                                                                 | Desktop release?                                                                            |
| ---------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Any screen, route, text, style or rule in `core/*`, `platform/*`, `plugins/*`, `ui-kit`, `apps/inventory`              | **No.** It reaches desktop users with the web deploy (they press F5 or restart to load it). |
| `platform/device` (how the website reads the shell)                                                                    | No, but keep it working with older shells: check each bridge function before use.           |
| `apps/desktop/**` (main process, preload, menu, shortcuts, printing, updater, offline page, icons, installer settings) | **Yes**: bump the version and tag (below).                                                  |
| Electron upgrade, new bridge function, new permission the screens need                                                 | **Yes**.                                                                                    |

A new bridge function needs both: the shell release that adds it, and website code that uses it
only when it is there (`getDevice().printing`, `getDevice().updates`, … are undefined otherwise).

## What is where

| Path                                    | What                                                                                                                       |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `apps/desktop/src/main/`                | Main process (Node): window, trust rules (`trust.ts`, `harden.ts`), offline page, shortcuts, menu, updater, IPC, printing. |
| `apps/desktop/src/preload/`             | Puts `window.stockkartDevice` on the trusted website only: exactly the functions in `StockkartDeviceBridge`, nothing else. |
| `apps/desktop/src/print-page/`          | Hidden page that draws a PDF for the printer.                                                                              |
| `platform/device/`                      | The `Device` interface, its web and desktop implementations, and `detectHostDevice()`, which the website build runs.       |
| `apps/desktop/electron-builder.yml`     | Installer settings (Windows NSIS x64, Mac dmg for Apple Silicon and Intel) and the GitHub Releases publish target.         |
| `.github/workflows/desktop-release.yml` | Builds and publishes a release when a tag `desktop/vX.Y.Z` is pushed.                                                      |

How the pieces fit:

```
┌──────────── StockKart window (Electron) ──────────────────┐
│ https://stockkart.co.in  (the website, same build as Chrome) │
│   getDevice() → desktop, because the bridge is on the page   │
│          │ window.stockkartDevice (preload, this site only)  │
├──────────┼───────────────────────────────────────────────────┤
│ Main process: window, menu, shortcuts, printing, updater,    │  ← the only desktop code
│ IPC (every message checked: top frame of this site only)     │
└──────────┴───────────────────────────────────────────────────┘
```

Rule: no `if (isElectron)` in shared code. Anything host-specific goes through the `Device`
interface so a screen never knows which host it runs in. The website recognises the shell by the
bridge alone (`detectHostDevice` in `platform/device`): with it, sign-in is email only, the
update notice and printing work, F-keys and Ctrl+P reach the page; without it (any browser), the
website is exactly as before.

## Security

The window runs remote content, so it follows Electron's security checklist
(https://www.electronjs.org/docs/latest/tutorial/security):

- **One trusted origin**, fixed at build time (`DESKTOP_WEB_ORIGIN`, default
  `https://stockkart.co.in`; https only, or `http://localhost:<port>` for a test shell). Never
  read from the user, a file or the network. Origins are compared whole, never by prefix.
- **Navigation**: the window stays on that origin. Other https links, redirects off the site
  (e.g. `/download/windows` → GitHub) and `window.open` go to the default browser; http, file:,
  javascript: and custom schemes go nowhere. No second app window, no `<webview>`.
- **Bridge**: the preload exposes it only when the top document is the trusted origin; subframes
  never run the preload. The main process checks every IPC message again: the sender frame must
  be the top frame and its origin the trusted one, otherwise invoke calls fail and messages are
  dropped (`guardIpc`). Main → page messages go only to the trusted page.
- **Renderer**: `contextIsolation`, `sandbox`, no Node integration (page, subframes, workers),
  `webSecurity` on, no insecure content, no experimental features.
- **Permissions**: only `fullscreen`, `clipboard-sanitized-write` (copy buttons) and `geolocation`
  (HR settings: shop location), and `mailto:`/`tel:` links, for the site's top frame. Camera,
  microphone, notifications, clipboard reading, USB/serial/HID and everything else are refused,
  in every session.
- **Certificates**: errors are never ignored (no handler overrides Electron's refusal); a bad
  certificate shows the offline page. Downloads use the normal save dialog.
- **CSP** is the website's job (HTTP header). The offline page is a script-free `data:` page with
  `default-src 'none'`.

The website currently sends no `Content-Security-Policy` header; adding one there is the next
step to make an XSS on the site less useful (it would apply to browsers too).

## Offline

Without internet, or when the website is down (502/503/504 or a Cloudflare 52x), the window shows
"Can't reach StockKart. Check the internet connection." with a Retry button, and tries again by
itself every 5 seconds; it never shows a blank window. A screen already open keeps working as
far as the website itself allows (API calls fail as in a browser).

## Keyboard

All web shortcuts work unchanged (Ctrl+K, Ctrl+B, `?`, Alt+C, F-key favourite pages). The shell
owns only these (`src/main/shortcuts.ts`): F5 / Ctrl+R reload the screen, F11 (Mac: Ctrl+Cmd+F)
toggles full screen, Ctrl+W / N / T do nothing (no tabs here), Ctrl+Alt+Shift+I opens devtools.
Ctrl means Cmd on a Mac. Everything else, including F-keys and Ctrl+P, reaches the page, which is
what later phases (printing, the keyboard-first billing screen) build on through
`getDevice().canCapture(key)`.

The native menu (File, Edit, View, Help) shows the same keys, read from the shared
`DASHBOARD_HOTKEY` table; a menu click replays the shortcut in the page, so there is one handler
per action. On Windows the menu bar is hidden (it would sit as a strip under the title bar);
press Alt to show it. On a Mac it is in the system menu bar as usual.

### Page keys (counter screens)

Pages declare their own keys with `usePageShortcuts` (`platform/shell`); the shell binds them,
shows them in a strip at the bottom of the page and lists them under "This page" in the `?`
help. Each key has a desktop form and, where a browser reserves that key, a browser form; the
one in use is chosen with `getDevice().canCapture`. Spec: `.kiro/specs/keyboard-first-counter/`.

| Page          | Desktop | Browser    | Action                                                                |
| ------------- | ------- | ---------- | --------------------------------------------------------------------- |
| Scan & Sell   | F2      | Alt+N      | New bill (quotation)                                                  |
|               | F4      | Alt+C      | Customer section (focus its first field; again closes)                |
|               | F6      | Alt+R      | Price of the active line (last added or edited)                       |
|               | F7      | Alt+Q      | Quantity of the active line                                           |
|               | F8      | Alt+P      | Process payment                                                       |
|               | F9      | Alt+X      | Clear cart                                                            |
|               | Esc     | Esc        | Close the result list / back to the scan box                          |
| Checkout      | 1–6     | 1–6        | Tender: Cash, Online, Credit, Cash+Online, Online+Credit, Credit+Cash |
|               | Enter   | Enter      | Complete sale (F10 / Ctrl+Enter also inside a field)                  |
|               | Esc     | Esc        | Back to selling                                                       |
| Product Entry | F2      | Alt+N      | Add product (cursor lands in its name)                                |
|               | F10     | Ctrl+Enter | Register                                                              |

A scanned barcode (8+ digits) with one exact match goes straight into the cart; typed names show
the list, where ArrowUp/Down and Enter pick. After every action the cursor returns to the scan
box, so the next scan always lands. On a Mac, Alt is ⌥ and Ctrl is ⌘.

## Running it while developing

Electron does not run inside the Alpine dev container, so the shell runs on your own machine,
pointed at a website you run yourself:

```sh
pnpm install                                   # once; downloads Electron (~100 MB)
pnpm nx dev @inventory-platform/inventory      # the website on http://localhost:4200
pnpm nx dev @inventory-platform/desktop        # the shell, trusting http://localhost:4200
```

`DESKTOP_WEB_ORIGIN=http://localhost:4300 pnpm nx dev @inventory-platform/desktop` points it at
another local port. Sign-in needs the API's `CLIENT_URL` to include that origin.

### A test shell for a local or staging website

The address is baked in when the shell is built, so a test shell is a separate build:

```sh
# staging (any https origin)
DESKTOP_WEB_ORIGIN=https://stockkart-web-staging.stockkart.workers.dev pnpm nx build @inventory-platform/desktop
# or a website on this computer
DESKTOP_WEB_ORIGIN=http://localhost:4200 pnpm nx build @inventory-platform/desktop
cd apps/desktop && pnpm exec electron-builder --config electron-builder.yml --publish never   # installer for this OS
```

`apps/desktop/dist/build-info.json` says which origin a build trusts. Never publish such a build:
the release workflow refuses any origin other than `https://stockkart.co.in`. Help → About shows
the origin too. The API behind that website must allow its origin in `CLIENT_URL`.

### Smoke test

`scripts/smoke.mjs` starts a test shell under a virtual display against a local website and checks
the first screen and the bridge, that other origins are refused (and get no bridge, also in a
subframe), and that the offline page shows and recovers (automatically and with Retry):

```sh
DESKTOP_WEB_ORIGIN=http://localhost:47820 DESKTOP_SMOKE=1 pnpm nx build @inventory-platform/desktop
cd apps/desktop && pnpm exec electron-builder --config electron-builder.yml --linux --dir --publish never && cd ../..
xvfb-run -a node apps/desktop/scripts/smoke.mjs --packaged          # stand-in website (CI)
STOCKKART_SMOKE_UPSTREAM=http://127.0.0.1:4200 xvfb-run -a node apps/desktop/scripts/smoke.mjs --packaged
```

The second form proxies the real website dev server and also checks that the website recognised
the shell (no Google sign-in on the login page). `DESKTOP_SMOKE=1` is refused for the production
origin, and the smoke code is left out of builds without it.

Other commands:

```sh
pnpm nx build @inventory-platform/desktop     # dist/main, dist/preload, dist/print-page
pnpm nx test @inventory-platform/desktop      # unit tests of the main-process logic
pnpm nx package @inventory-platform/desktop   # installer for this OS into apps/desktop/release/
```

The dev container skips the Electron download (`ELECTRON_SKIP_BINARY_DOWNLOAD=1` in
`Dockerfile.dev`); `nx dev inventory` is unaffected.

## Releasing

Releases are cut on purpose, not on every merge: each one is a download for every shop, and
only shell changes need one (see "What needs a desktop release").

1. Bump `version` in `apps/desktop/package.json` (for example `0.1.0` → `0.2.0`) in a PR and merge it.
2. Tag that commit and push the tag:
   ```sh
   git tag desktop/v0.2.0 && git push origin desktop/v0.2.0
   ```
3. The **Desktop release** workflow checks that the tag and `package.json` agree, runs the checks,
   builds the Windows installer and the Mac disk image from that commit (`VITE_BUILD_SHA=<commit>`;
   it fails if the shell would trust anything but `https://stockkart.co.in`), and publishes GitHub
   Release `v0.2.0` with:

   - `StockKart-Setup.exe` and its `.blockmap` (differential updates), `latest.yml`
   - `StockKart-mac-arm64.dmg`, `StockKart-mac-x64.dmg`, the matching `.zip`s, `latest-mac.yml`

   File names carry no version on purpose: GitHub's
   `releases/latest/download/<file>` alias then always serves the newest release, and the
   website's links rely on that.

4. Installed apps check that page on start and every 4 hours. Windows downloads in the background
   and shows "Restart to update" in the dashboard; otherwise the update installs on next launch.

## Download links on the website

`stockkart.co.in/download` (core/plan `marketing/download.tsx`) shows the app on Scan & Sell,
one download button for the visitor's computer, a card per computer (Windows, Mac Apple
Silicon, Mac Intel) with the OS mark, version and installer size (GitHub's release API, read on
the server and cached five minutes), what the app adds, and the install steps for Windows
(SmartScreen) and Mac (the Terminal line until notarised) side by side. The buttons and every printed link point at
our own paths, which redirect to the newest installer on GitHub Releases
(`marketing/download-platform.tsx`), so the browser starts the download at once and the links
never change if the files move:

| Link                                         | Serves                    |
| -------------------------------------------- | ------------------------- |
| `https://stockkart.co.in/download/windows`   | `StockKart-Setup.exe`     |
| `https://stockkart.co.in/download/mac`       | `StockKart-mac-arm64.dmg` |
| `https://stockkart.co.in/download/mac-intel` | `StockKart-mac-x64.dmg`   |

Both routes need the web server (`webOnly` in the route registry). Inside the desktop window the
page works too: its download links redirect to GitHub, which opens in the default browser.

Rollback: there is none in place; publish a new version. Every shell names its commit in
Help → About; `<meta name="build-sha">` now names the website's commit.

## One-time setup (owner)

- API: `CLIENT_URL` = `https://stockkart.co.in,app://stockkart`. The shell now calls the API from
  `https://stockkart.co.in`; keep `app://stockkart` until no shell older than 0.3.0 is in use.
- The repository variable `DESKTOP_API_URL` is no longer read (the API address comes with the
  website); it can be deleted.
- Code signing (below) comes later.

## Printing (Windows)

The app prints without a dialog. Screens ask `getDevice().printing` (`platform/device`); when it
is absent (browser, Mac build) they print as before.

- `apps/desktop/src/main/print/`: printer choice and state, one job at a time per printer, a hidden
  window per job (the next PDF's window is opened ahead of time), choices saved in `printers.json` in the app's data folder (per Windows login).
- One PowerShell process stays open to answer questions about printers and jobs (`windows.ts`):
  starting it for every question took seconds per document.
- How long each step of a print took is in `%APPDATA%\StockKart\print-times.log`, which starts empty
  every time the app starts.
- `apps/desktop/src/print-page/`: draws a PDF's pages for the printer. Narrow rolls are printed
  black and white with the blank top and bottom trimmed.
- **Profile → Printers** picks a printer per document type; an unset type asks at its first print.

Not built yet: dot matrix (stays as in the browser), auto-print after a sale, and the REPRINT stamp
for a kitchen ticket Windows was holding (retrying it after the printer returns can print twice).

## Known limits of phase 1

- **Unsigned builds.** Windows shows a SmartScreen "unrecognised app" notice on first install
  (More info → Run anyway); the app then installs and self-updates normally. macOS refuses an
  unsigned app outright on current versions ("StockKart is damaged and can't be opened", no Open
  Anyway offered); only `xattr -dr com.apple.quarantine /Applications/StockKart.app` in the
  Terminal gets past it. The download page therefore shows that line as Mac step 2 with a copy
  button (`MAC_NEEDS_TERMINAL_STEP` in `core/plan/src/model/downloads.ts`; owner's choice to
  show the Mac downloads anyway). To remove the step: Apple Developer Program ($99/year),
  Developer ID certificate + app-specific password as GitHub secrets, `hardenedRuntime: true`
  and `notarize` in `electron-builder.yml`, `__MAC_UPDATES_INSTALLABLE__` set to `true` in
  `scripts/build-main.mjs`, then set `MAC_NEEDS_TERMINAL_STEP` to false. Windows: a code-signing
  certificate (~$200–400/year) removes the SmartScreen notice; optional.
- **Email + password sign-in only.** Google refuses OAuth inside embedded windows, so the Google
  button is hidden on the desktop (`device.externalSignIn`). A system-browser flow needs a backend
  change and is a separate piece of work.
- **Online only.** The window opens without internet but shows the offline page until the
  website answers. Updating to the first live-website shell (0.3.0) signs users out once: the
  session was stored under `app://stockkart`, and is now kept for `https://stockkart.co.in`.
- Cash drawer and weighing scale (phase 2) and the keyboard-first billing screen (phase 3) have
  their own specs.
