#!/usr/bin/env bash
# Starts the API, the outside shop, or both, on a container host. JB_SERVICE says which.
#   api   (default) the API on $PORT
#   shop  the outside shop on $PORT
#   all   both in one container: the shop on 4021, the API on $PORT, talking over localhost
set -euo pipefail
cd "$(dirname "$0")/.."

# Writes .secrets/wallet.json (and any packed state) from the environment when they are not there yet.
node scripts/seed-secrets.mjs

case "${JB_SERVICE:-api}" in
  api)
    exec pnpm --filter @jellybean/api start
    ;;
  shop)
    exec pnpm --filter @jellybean/merchant-outside start
    ;;
  all)
    api_port="${PORT:-4020}"
    PORT=4021 FACILITATOR_URL="http://localhost:${api_port}/facilitator" pnpm --filter @jellybean/merchant-outside start &
    PORT="${api_port}" OUTSIDE_MERCHANT_URL="http://localhost:4021" pnpm --filter @jellybean/api start &
    # If either stops, stop the container so the host restarts both.
    wait -n
    exit 1
    ;;
  *)
    echo "start-hosted: JB_SERVICE must be api, shop or all (got \"${JB_SERVICE}\")" >&2
    exit 1
    ;;
esac
