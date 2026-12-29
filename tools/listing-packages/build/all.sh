#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
python3 build/check_corrections.py
python3 build/fetch_originals.py
python3 build/extract.py
python3 build/flood_verdicts.py
python3 build/make_jobs.py
pids=()
# A map process that fails ends this script; the others must not run on (#292).
trap 'kill "${pids[@]}" 2>/dev/null || true' EXIT
for k in 0 1 2; do node build/maps.mjs "build/jobs-$k.json" & pids+=($!); done
# -n: whichever ends first, so a failure stops the rest at once. Then the trap goes: these ids are free again,
# and the build below starts many processes that could be given one.
for _ in "${pids[@]}"; do wait -n; done
trap - EXIT
python3 build/postfix.py
UIDS=$(python3 -c "import json;print(' '.join(sorted(json.load(open('build/filenames.json')))))")
for u in $UIDS; do python3 build/pkg.py "$u"; done
node build/print.mjs $UIDS
python3 build/assemble.py $UIDS
