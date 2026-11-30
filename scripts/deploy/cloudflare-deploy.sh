#!/usr/bin/env bash
# Build the frontend for one Cloudflare environment and deploy it as a Worker.
#
# Usage:   scripts/deploy/cloudflare-deploy.sh <sha>
#
# Environment:
#   CLOUDFLARE_API_TOKEN   API token with "Workers Scripts: Edit" (secret)
#   CLOUDFLARE_ACCOUNT_ID  Cloudflare account id
#   CLOUDFLARE_ENV         staging | production — selects the Worker in apps/inventory/wrangler.jsonc
#   VITE_API_URL           backend URL baked into the build (plus the optional VITE_* below)
#   WEB_URL                public URL of the environment (optional; used for the previous sha)
#
# Outputs: deployment_url (Cloudflare dashboard page of the Worker's deployments),
#          version_id     (Worker version id Wrangler reports),
#          previous_sha   (build-sha the environment served before, if it could be read)
#
# Must run from the repository root of the commit being deployed, with dependencies installed
# (pnpm install). Wrangler comes from the repo's devDependencies and needs Node.js 22+.
# Steps:
#   1. read what WEB_URL serves now (for the rollback hint in the summary)
#   2. nx build inventory with VITE_BUILD_SHA=<sha> and CLOUDFLARE_ENV, so the page carries the sha
#      and the build writes the config of the chosen Worker to build/server/wrangler.json
#   3. wrangler deploy (in apps/inventory, which follows that build config)
# https://developers.cloudflare.com/workers/vite-plugin/reference/cloudflare-environments/

# shellcheck source=scripts/deploy/lib.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

SHA=${1:-}
require_sha "$SHA"
require_env CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID CLOUDFLARE_ENV VITE_API_URL
require_cmd pnpm curl
[[ "$CLOUDFLARE_ENV" == "staging" || "$CLOUDFLARE_ENV" == "production" ]] ||
  die "CLOUDFLARE_ENV must be 'staging' or 'production', got '${CLOUDFLARE_ENV}'"

APP_DIR=apps/inventory
[[ -f "${APP_DIR}/wrangler.jsonc" ]] ||
  die "commit ${SHA} has no ${APP_DIR}/wrangler.jsonc: it predates Cloudflare hosting and cannot be deployed there"

export CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID CLOUDFLARE_ENV
export VITE_BUILD_SHA="$SHA"
export WRANGLER_SEND_METRICS=false

# --- 1. remember what is live now (for the rollback hint) --------------------
PREVIOUS_SHA=""
if [[ -n "${WEB_URL:-}" ]]; then
  page=$(curl -fsS --max-time 20 --user-agent "$DEPLOY_USER_AGENT" "${WEB_URL%/}/" 2>/dev/null || true)
  PREVIOUS_SHA=$(grep -Eo '<meta[^>]*name="build-sha"[^>]*>' <<<"$page" | grep -Eo 'content="[^"]*"' |
    head -1 | sed -E 's/content="([^"]*)"/\1/' || true)
  log "Cloudflare: ${WEB_URL} serves '${PREVIOUS_SHA:-<unknown>}' now"
fi

# --- 2. build ------------------------------------------------------------------
log "Cloudflare: building ${SHA} for the '${CLOUDFLARE_ENV}' Worker"
pnpm exec nx build inventory --skip-nx-cache >&2
BUILD_CONFIG="${APP_DIR}/build/server/wrangler.json"
[[ -f "$BUILD_CONFIG" ]] || die "the build did not write ${BUILD_CONFIG}; is @cloudflare/vite-plugin in vite.config.mts?"
WORKER_NAME=$(grep -Eo '"name":"[^"]*"' "$BUILD_CONFIG" | head -1 | sed -E 's/"name":"([^"]*)"/\1/')
[[ -n "$WORKER_NAME" ]] || die "could not read the Worker name from ${BUILD_CONFIG}"
log "Cloudflare: built Worker '${WORKER_NAME}'"

# --- 3. deploy -----------------------------------------------------------------
log "Cloudflare: deploying ${WORKER_NAME}"
DEPLOY_LOG=$(mktemp)
if ! (cd "$APP_DIR" && pnpm exec wrangler deploy \
  --message "sha ${SHA} run ${GITHUB_RUN_ID:-local}" 2>&1) | tee "$DEPLOY_LOG" >&2; then
  die "wrangler deploy failed (see the log above)"
fi
VERSION_ID=$(grep -Eio 'version id: *[0-9a-f-]+' "$DEPLOY_LOG" | head -1 | sed -E 's/.*: *//' || true)
rm -f "$DEPLOY_LOG"

DEPLOYMENT_URL="https://dash.cloudflare.com/${CLOUDFLARE_ACCOUNT_ID}/workers/services/view/${WORKER_NAME}/production/deployments"
log "Cloudflare: version ${VERSION_ID:-<unknown>} of ${WORKER_NAME} is live"
emit_output deployment_url "$DEPLOYMENT_URL"
emit_output version_id "$VERSION_ID"
emit_output previous_sha "$PREVIOUS_SHA"
