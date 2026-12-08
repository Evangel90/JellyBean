#!/bin/sh
set -eu
if [ -n "${VERIFIER_EXPORT_B64:-}" ]; then
  mkdir -p /keys
  printf '%s' "$VERIFIER_EXPORT_B64" | base64 -d > /keys/verifier.export
  chmod 0600 /keys/verifier.export
fi
exec /usr/local/bin/credential-verification-service
