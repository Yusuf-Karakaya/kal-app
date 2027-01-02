#!/usr/bin/env bash
# Pazı'nın bütün hızlı denetimleri, aynı anda. Kullanım: tools/check.sh   (yaklaşık 1,5 dakika)
# Telefon uygulamasının ekranları ayrıdır: cd mobile && npx expo export --platform web --output-dir <klasör>, sonra tools/checks/mobile.mjs <klasör>
set -uo pipefail
cd "$(dirname "$0")/.."
[ -d mobile/node_modules ] || (cd mobile && npm ci --no-audit --no-fund) || exit 1
(cd mobile && npm run -s build:web -- --log-level=warning) || { echo "✗ çekirdek derlenmedi"; exit 1; }
LOG=$(mktemp -d); pids=(); names=()
run() { local n=$1; shift; names+=("$n"); ("$@") >"$LOG/$n" 2>&1 & pids+=($!); }
core() { cd mobile && npm run -s test:core; }
types() { cd mobile && npx tsc --noEmit; }
relay() { cd worker && node --test; }
run cekirdek core
run tipler types
run araci relay
run fatsecret node tools/checks/fatsecret.mjs
run program node tools/checks/start.mjs
run tasima node tools/checks/move.mjs
run uygulama node tools/checks/app.mjs
bad=0
for i in "${!pids[@]}"; do
  if wait "${pids[$i]}"; then echo "✓ ${names[$i]}"; else bad=1; echo "✗ ${names[$i]}"; grep -v '^✓' "$LOG/${names[$i]}" | tail -25; fi
done
rm -rf "$LOG"
[ $bad = 0 ] && echo "Hepsi tamam" || echo "Geçmeyen denetim var"
exit $bad
