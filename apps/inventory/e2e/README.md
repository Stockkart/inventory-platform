# Responsive Playwright harness

Checks every route for horizontal overflow (phone 375, tablet 768, laptop 1024) and compares laptop
screenshots (1024, 1280) with baselines taken from `main`. API traffic is answered from a recorded
HAR, so nothing touches a real backend.

**Local only.** Needs Node >= 20.11 (`import.meta.dirname`). `har/` (including `storage.json`) holds sensitive shop data and must never leave this machine. The login email is redacted to `test-user@example.invalid` and tokens are scrubbed, but the shop data is real.

**Also local only:** `e2e/har/` and `e2e/*-snapshots/` hold staging shop data and are gitignored (this
repo is public). Never stage them.

## 1. Serve the app on the host

workerd binaries in `node_modules` are macOS builds, so the server runs on the host, not in Docker.
The API host is fake on purpose: only the HAR can answer.

```sh
cd apps/inventory
VITE_API_URL=https://staging-api.invalid/api/v1 ../../node_modules/.bin/react-router build
../../node_modules/.bin/wrangler dev -c build/server/wrangler.json --port 4318
```

## 2. Record the HAR (once, and when the screens change)

Needs a staging test shop login. GET-only: non-GET requests are aborted. Tokens, cookies and the API
host are scrubbed, and `har/RECORDED_AT` + `har/storage.json` are written next to the HAR.

First export real ids from staging for the `:param` routes (never edit them into `routes.ts`, this repo is public): `E2E_PARAM_ENTRY_ID`, `E2E_PARAM_ACCOUNT_ID`, `E2E_PARAM_PARTY_REF_ID`, `E2E_PARAM_EMPLOYEE_ID`, `E2E_PARAM_RUN_ID`, `E2E_PARAM_PRICING_ID` (same values when recording and when testing; unset ones fall back to a placeholder and render not-found). The recorder visits every route at 375, 768 and 1280 so the HAR holds whatever each layout fetches. Then build the app with the
real staging API (`VITE_API_URL=$E2E_API_URL`), serve it as above, and run:

```sh
cd apps/inventory
E2E_EMAIL=... E2E_PASSWORD=... E2E_API_URL=https://<staging-api>/api/v1 npx tsx e2e/record-har.ts
```

The recorded API must allow the origin `http://localhost:4318` (CORS). If login fails with a CORS error, point `E2E_API_URL` at an API that does, or record through a local proxy that adds the header.

Then rebuild with the fake host (step 1) before testing. Without `har/staging.har`,
`har/RECORDED_AT` and `har/storage.json` the whole suite skips with a message.

## 3. Baselines (only from `main`'s app)

`main` has no harness, so baselines come from main's app driven by THIS branch's harness: build and
serve main's app (`git worktree add ../main-wt origin/main`, then step 1 there), run the command
below from this branch's `apps/inventory`, then switch back to this branch's build (step 1 here).
Run in Docker so fonts match:

```sh
cd apps/inventory
docker run --rm -e PW_BASE_URL=http://host.docker.internal:4318 -v $PWD/../..:/w -w /w/apps/inventory \
  mcr.microsoft.com/playwright:v1.66.1-noble \
  npx playwright test -c e2e/playwright.config.ts --update-snapshots \
  --project=laptop-1024 --project=laptop-1280
```

After every rebase onto a newer `main`, retake the baselines from that `main` the same way before comparing.

## 4. Compare

Same command without `--update-snapshots` (all four projects). Overflow bugs that are not fixed yet
go in `KNOWN_OVERFLOW` (`routes.ts`); those tests assert the overflow still exists and fail once it is fixed: remove the entry then.

## Phase 3 routes

`routes.ts` already lists every Phase 3 screen (analytics, taxes, MIS, plan, pricing, accounting,
credit, reminders, public pages, HR except settings), so each gets the overflow check at 375, 768 and
1024 and the laptop screenshot compare. Routes with a `:param` use the `E2E_PARAM_*` ids above and
render not-found when unset.

**None of it has been run in a browser.** No HAR is recorded yet, so the suite skips; Phase 3 was
only checked with `playwright test --list` (every route and project is registered), type checks and
unit tests. Record the HAR and run sections 2 to 4 before trusting the overflow results; expect to
fill `KNOWN_OVERFLOW` after the first run.
