#!/bin/bash
# Prepares a Claude Code cloud container for this repository (#164):
#
#   bash scripts/cloud-setup.sh
#
# Run it once, right after the repository is cloned or attached and before any
# agent starts: it installs into /opt/pw-browsers, which every process in the
# container shares. It works from whichever repository the session started in,
# is safe to run again, and reports each step and moves on. The last line says
# which steps failed, and the exit code is 1 if any did.
set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 1

failed=()

# 1. Node from .nvmrc. The image's default is an older major than CI runs.
want=$(tr -d '[:space:]' < .nvmrc)
export NVM_DIR="${NVM_DIR:-/opt/nvm}"
if [ "$(node -v 2>/dev/null)" != "v$want" ]; then
  if [ -s "$NVM_DIR/nvm.sh" ]; then
    set +u
    . "$NVM_DIR/nvm.sh"
    nvm install "$want" && nvm alias default "$want"
    set -u
  fi
  if [ "$(node -v 2>/dev/null)" = "v$want" ]; then
    echo "cloud-setup: later shells need: export PATH=\"$(dirname "$(command -v node)"):\$PATH\""
  else
    failed+=("node $want")
  fi
fi

# 2. Dependencies.
pnpm install --frozen-lockfile || failed+=("pnpm install")

# 3. The Chromium the lockfile's @playwright/test pins, installed only when it
#    does not start. Launching it is the check, because a headless launch uses
#    a second download that a look for the browser's own file would miss.
#    CHROME_PATH points `pnpm map:home` at another browser instead.
starts() { node -e 'require("@playwright/test").chromium.launch().then((b) => b.close()).catch(() => process.exit(1))'; }
if ! starts; then
  pnpm exec playwright install --with-deps chromium
  starts || failed+=("Playwright's Chromium does not start")
fi

# 4. Chromium trusts the egress proxy's CA, or every HTTPS load in it fails
#    with net::ERR_CERT_AUTHORITY_INVALID. It reads its own store, not the
#    system's.
ca=/root/.ccr/agent-proxy-ca.crt
if [ -s "$ca" ]; then
  command -v certutil >/dev/null || apt-get install -y -q libnss3-tools \
    || { apt-get update -q && apt-get install -y -q libnss3-tools; }
  db="$HOME/.pki/nssdb"
  mkdir -p "$db"
  [ -f "$db/cert9.db" ] || certutil -N -d "sql:$db" --empty-password
  pems=$(mktemp -d)
  awk -v d="$pems" '/BEGIN CERTIFICATE/{n++} n{print > (d "/" n ".pem")}' "$ca"
  for pem in "$pems"/*.pem; do
    print=$(openssl x509 -in "$pem" -noout -fingerprint -sha256 | cut -d= -f2 | tr -d ':' | cut -c1-16)
    certutil -A -d "sql:$db" -n "ccr-proxy-ca-$print" -t "C,," -i "$pem" || failed+=("proxy CA $print")
  done
  rm -r "$pems"
fi

if [ "${#failed[@]}" -gt 0 ]; then
  printf 'cloud-setup: FAILED: %s\n' "${failed[@]}"
  exit 1
fi
echo "cloud-setup: ready. Node's fetch ignores the proxy unless NODE_USE_ENV_PROXY=1 is set, which SSR and the build's prerender need here."
