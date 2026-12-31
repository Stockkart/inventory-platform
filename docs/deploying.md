# Deploying the frontend

Everything deploys through GitHub Actions. The frontend runs on **Cloudflare Workers**
(Workers Paid plan, $5/month): pages are server-rendered by a Worker, and every file in
`apps/inventory/build/client` (JS, CSS, images) is served by Cloudflare directly, free and
uncounted. There are two Workers, defined in `apps/inventory/wrangler.jsonc`:

| Environment | Worker                  | URL variable | Deployed by                                                                         |
| ----------- | ----------------------- | ------------ | ----------------------------------------------------------------------------------- |
| staging     | `stockkart-web-staging` | `WEB_URL`    | every merge to `main`; any PR labelled `deploy:staging`                             |
| production  | `stockkart-web`         | `WEB_URL`    | every merge to `main` after staging is verified; `promote-to-production` (approval) |

The build picks the Worker with `CLOUDFLARE_ENV` (`staging` or `production`) and writes its
config to `apps/inventory/build/server/wrangler.json`; `wrangler deploy` in
`apps/inventory` uploads exactly that. Build-time variables (`VITE_API_URL`,
`VITE_GOOGLE_CLIENT_ID`, …) are GitHub **environment variables** of each environment (every
`VITE_*` value is public in the bundle, so none of them is a secret). The pipeline adds
`VITE_BUILD_SHA=<commit>`, which `apps/inventory/app/root.tsx` renders as
`<meta name="build-sha">` so the deploy can be verified.

## The normal release

1. A pull request is merged to `main` (branch protection: PR + green CI).
2. `Release` workflow: test/build/typecheck → build + deploy to the staging project →
   verify → build + deploy to the production project → verify. No approval step;
   merging is the decision to ship.
3. "Verify" means the pipeline fetches the environment's `WEB_URL` and checks the
   page carries `<meta name="build-sha" content="<sha>">`. If staging fails,
   production is not touched.
4. Each deploy writes a summary (sha, previous sha, Worker version and a link to its
   deployments in the Cloudflare dashboard). The
   repo's **Environments** page shows "what is where".

Backend and frontend release independently. When a change needs both, merge the
backend PR first, wait for its release run to go green, then merge the frontend PR.

The desktop app ([docs/desktop.md](./desktop.md)) shows the live website from shell version
0.3.0 on, so its screens and the API move together with the web deploy. Shells up to 0.2.x
still carry their own bundled copy of the frontend (origin `app://stockkart`) until they update
themselves: until no 0.2.x shell is in use, **API changes must keep working for that bundled
frontend** (add fields and endpoints freely; rename or remove only later), and the API's
`CLIENT_URL` keeps `app://stockkart`. The website itself must keep working with an older shell
(a missing bridge function means that feature is off).

## Trying a branch on staging

Add the label `deploy:staging` to the pull request. The PR's head commit is built
and deployed to the staging project; a comment on the PR shows the sha and links,
and is updated on every push while the label stays on. Remove the label to stop.

Staging is shared and newest wins: a newer push cancels an older staging deploy job
and deploys itself. The next merge to `main` takes staging back. Pull requests from forks cannot be deployed (fork workflows get no secrets).
Branch deploys never reach production.

## Promoting a pull request to production (hotfix path)

Once the PR is on staging and you have tested it, add the label **`deploy:production`**.
The **PR → production** workflow:

1. checks that staging is _currently serving that exact commit_ (so staging cannot
   be skipped);
2. comments on the PR with a link to the "Review deployments" button and waits for
   a reviewer of the `production-manual` environment;
3. builds for the production project, deploys, verifies, then removes the label and
   comments with the result.

Production is then running an unmerged commit: merge the PR soon, because any other
merge to `main` would replace it.

## Putting an arbitrary commit in production (rollback, re-deploy)

Actions → **promote-to-production** → Run workflow, with the full 40-character
`sha` and a `reason`. The workflow checks the commit exists, deploys it to
**staging** and verifies it there, then waits for a reviewer of the
`production-manual` environment to approve, then builds for production, deploys
and verifies.

Only commits from the move to Cloudflare onwards (they have
`apps/inventory/wrangler.jsonc`) can be promoted; older commits are refused up front. The
deploy scripts are always taken from the workflow's own commit, so an older application commit
is deployed with current tooling.

Rule with no exceptions: **nothing reaches production without having been verified
on staging first** — a merge to `main` does both in one run, the PR label requires
staging to be serving that commit, and promote deploys to staging before asking for
approval.

## Rolling back

Open the last successful production run; its summary ends with
`Rollback: run promote-to-production with sha=<previous>`. Run promote with that
sha and a reason such as `rollback: <what broke>`. Approve.

## Running the deploy scripts by hand

Wrangler needs Node.js 22.12 or later.

```bash
pnpm install --frozen-lockfile
export CLOUDFLARE_API_TOKEN=… CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_ENV=staging   # or production
export VITE_API_URL=https://<backend>/api/v1 WEB_URL=https://<host>
scripts/deploy/cloudflare-deploy.sh <sha>       # nx build → wrangler deploy
scripts/deploy/verify-frontend.sh "$WEB_URL" <sha> 5
```

Run from the repository root. To try the built Worker locally without deploying:
`pnpm exec nx build inventory`, then `pnpm exec wrangler dev` in `apps/inventory`.
`nx dev inventory` stays on React Router's Node dev server (the Alpine dev image cannot run
Cloudflare's runtime).

## GitHub configuration this relies on

| Environment         | Reviewers                          | Deployment branches | Secrets                | Variables                                                         |
| ------------------- | ---------------------------------- | ------------------- | ---------------------- | ----------------------------------------------------------------- |
| `staging`           | none                               | any                 | `CLOUDFLARE_API_TOKEN` | `WEB_URL`, `VITE_API_URL` (staging backend), optional `VITE_*`    |
| `production`        | none                               | `main` only         | `CLOUDFLARE_API_TOKEN` | `WEB_URL`, `VITE_API_URL` (production backend), optional `VITE_*` |
| `production-manual` | team `stockkart-release-approvers` | any                 | `CLOUDFLARE_API_TOKEN` | same as `production`                                              |

Optional `VITE_*` variables: `VITE_MOBILE_API_URL`, `VITE_GOOGLE_CLIENT_ID`,
`VITE_FACEBOOK_APP_ID`, `VITE_RAZORPAY_KEY_ID`. Repository variable: `CLOUDFLARE_ACCOUNT_ID`.
Labels: `deploy:staging`, `deploy:production` (kept in sync from `.github/labels.yml`). The
deploy job checks these settings first and names every missing one.

`production` and `production-manual` deploy the same Worker; two environments exist only
because GitHub attaches reviewers per environment. The `main`-only branch rule on
`production` is what keeps a branch commit from skipping the approval.

Cloudflare side, once:

1. Subscribe the account to **Workers Paid** ($5/month; a home page render takes about 20 ms
   of CPU and the Free plan allows 10 ms). Set a spending limit under Workers & Pages →
   Plans.
2. Create an API token from the **Edit Cloudflare Workers** template, scoped to this account.
3. The first deploy creates both Workers. Their `*.workers.dev` URLs go into `WEB_URL` until
   the domain is moved.
4. The domain `stockkart.co.in` (registrar: Hostinger): its DNS zone must be active on
   Cloudflare (add the domain on the Free plan, keep the non-website records such as
   `google-site-verification`, delete the old apex/`www` A and AAAA records, then set the two
   Cloudflare nameservers at the registrar). The production Worker's `routes` in
   `wrangler.jsonc` then attach `stockkart.co.in` and `www.stockkart.co.in` on deploy, with
   DNS records and certificates; `www` redirects to the bare domain. Production `WEB_URL` is
   `https://stockkart.co.in`.
5. Backend: set each environment's `CLIENT_URL` (the one CORS origin) to the new `WEB_URL`.

Secret scanning and push protection are enabled on the repository, and `CI hygiene` fails
any PR that tracks a `.env` file.

## Workflows

| File                                    | Trigger                                              | Purpose                                                    |
| --------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------- |
| `release.yml`                           | push to `main`                                       | test → staging → production                                |
| `branch-staging.yml`                    | PR labelled `deploy:staging` / pushes while labelled | PR head → staging → PR comment                             |
| `promote.yml`                           | manual                                               | any commit → production, with approval                     |
| `ci-hygiene.yml`                        | PR, push to `main`                                   | actionlint, shellcheck, no `.env`                          |
| `_deploy.yml`                           | called by the above                                  | the one build-and-deploy job, parameterised by environment |
| `ci.yml`, `eslint.yml`, `format.yml`, … | PR                                                   | unchanged existing checks                                  |
