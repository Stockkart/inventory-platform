# StockKart Desktop

The desktop app is the same StockKart as the website, installed on a shop's counter PC. It is
built mainly for Windows; a Mac build is produced on every release for testing. Everything a user
sees comes from the shared code (`core/*`, `platform/*`, `plugins/*`); `apps/desktop` holds only
the shell around it: the window, the menu, the keys a browser would keep, self-updates.

Spec: `.kiro/specs/desktop-app/` (requirements, design, tasks).

## What is where

| Path                                    | What                                                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `apps/desktop/app/`                     | Renderer entry: the same route list as `apps/inventory` (`publicRoutes({ webOnly: false })`), built in SPA mode.   |
| `apps/desktop/src/main/`                | Main process (Node): window, `app://stockkart` protocol, shortcuts, menu, updater, IPC.                            |
| `apps/desktop/src/preload/`             | Exposes `window.stockkartDevice` to the page: exactly the functions in `src/shared/bridge.types.ts`, nothing else. |
| `apps/desktop/src/renderer/`            | `createDesktopDevice()`: the desktop implementation of the shared `Device` interface.                              |
| `platform/device/`                      | The `Device` interface (`host`, `canCapture`, `externalSignIn`, `updates`) and its web implementation.             |
| `apps/desktop/electron-builder.yml`     | Installer settings (Windows NSIS x64, Mac dmg for Apple Silicon and Intel) and the GitHub Releases publish target. |
| `.github/workflows/desktop-release.yml` | Builds and publishes a release when a tag `desktop/vX.Y.Z` is pushed.                                              |

How the pieces fit:

```
┌──────────── StockKart window (Electron) ─────────────┐
│ Renderer: shared React app, loaded from app://stockkart │  ← identical screens to the web
│   uses getDevice() → createDesktopDevice()             │
│          │ window.stockkartDevice (preload)            │
├──────────┼─────────────────────────────────────────────┤
│ Main process: window, menu, shortcuts, updater, IPC    │  ← desktop only
└──────────┴─────────────────────────────────────────────┘
                     │ HTTPS
              StockKart API (CLIENT_URL must list app://stockkart)
```

Rule: no `if (isElectron)` in shared code. Anything host-specific goes through the `Device`
interface so a screen never knows which host it runs in.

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

Electron does not run inside the Alpine dev container, so this runs on your own machine:

```sh
pnpm install                       # once; downloads Electron (~100 MB)
cp apps/desktop/.env.example apps/desktop/.env   # VITE_API_URL=http://localhost:8080/api/v1
pnpm nx dev @inventory-platform/desktop
```

That starts the renderer on Vite (port 4210, hot reload), rebuilds the main process on change and
opens Electron pointed at the dev server. Sign in needs the API running with
`CLIENT_URL` including `http://localhost:4210`.

Other commands:

```sh
pnpm nx build @inventory-platform/desktop     # build/client (renderer) + dist/main, dist/preload
pnpm nx test @inventory-platform/desktop      # unit tests of the main-process logic
pnpm nx package @inventory-platform/desktop   # installer for this OS into apps/desktop/release/
```

The dev container skips the Electron download (`ELECTRON_SKIP_BINARY_DOWNLOAD=1` in
`Dockerfile.dev`); `nx dev inventory` is unaffected.

## Releasing

Releases are cut on purpose, not on every merge: each one is a download for every shop.

1. Bump `version` in `apps/desktop/package.json` (for example `0.1.0` → `0.2.0`) in a PR and merge it.
2. Tag that commit and push the tag:
   ```sh
   git tag desktop/v0.2.0 && git push origin desktop/v0.2.0
   ```
3. The **Desktop release** workflow checks that the tag and `package.json` agree, runs the checks,
   builds the Windows installer and the Mac disk image from that commit (renderer built with the
   production API from the repository variable `DESKTOP_API_URL` and `VITE_BUILD_SHA=<commit>`),
   and publishes GitHub Release `v0.2.0` with:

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

Both routes need the web server, so they are `webOnly` in the route registry and absent from the
desktop build.

Rollback: there is none in place; publish a new version. Every release names its commit in
Help → About (and in `<meta name="build-sha">`).

## One-time setup (owner)

- Repository variable `DESKTOP_API_URL` = the production API base, e.g. `https://api.stockkart.co.in/api/v1`.
- API: `CLIENT_URL` becomes a comma-separated list that includes `app://stockkart`.
- Nothing else for phase 1. Code signing (below) comes later.

## Printing (Windows)

The app prints without a dialog. Screens ask `getDevice().printing` (`platform/device`); when it
is absent (browser, Mac build) they print as before.

- `apps/desktop/src/main/print/`: printer choice and state, one job at a time per printer, a hidden
  window per job, choices saved in `printers.json` in the app's data folder (per Windows login).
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
- **Online only.** The window opens without internet, but every screen needs the API.
- Cash drawer and weighing scale (phase 2) and the keyboard-first billing screen (phase 3) have
  their own specs.
