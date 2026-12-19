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

First set the ids in `PARAM_IDS` (`routes.ts`) to real ids from staging, then build the app with the
real staging API (`VITE_API_URL=$E2E_API_URL`), serve it as above, and run:

```sh
cd apps/inventory
E2E_EMAIL=... E2E_PASSWORD=... E2E_API_URL=https://<staging-api>/api/v1 npx tsx e2e/record-har.ts
```

Then rebuild with the fake host (step 1) before testing. Without `har/staging.har`,
`har/RECORDED_AT` and `har/storage.json` the whole suite skips with a message.

## 3. Baselines (only from `main`)

Baselines are only ever created from unchanged `main`, inside Docker so fonts match:

```sh
cd apps/inventory
docker run --rm -e PW_BASE_URL=http://host.docker.internal:4318 -v $PWD/../..:/w -w /w/apps/inventory \
  mcr.microsoft.com/playwright:v1.66.1-noble \
  npx playwright test -c e2e/playwright.config.ts --update-snapshots \
  --project=laptop-1024 --project=laptop-1280
```

After every rebase onto a newer `main`, retake the baselines from that `main` before comparing.

## 4. Compare

Same command without `--update-snapshots` (all four projects). Overflow bugs that are not fixed yet
go in `KNOWN_OVERFLOW` (`routes.ts`); those tests assert the overflow still exists and fail once it is fixed: remove the entry then.
