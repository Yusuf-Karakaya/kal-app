#!/usr/bin/env bash
# Pazı'yı yayınlar: güncel kodu herkese açık kal-app deposuna aktarır, siteyi yeniler, sonucu doğrular.
# Kullanım: tools/release.sh <commit iletisi dosyası> [kal-app klasörü]
#   PROVA=1      göndermeden ne değişeceğini gösterir
#   SAYFA=<dosya> claude.ai sayfası için tek dosyalık sürümü buraya yazar
# Önce tools/check.sh geçmiş ve değişiklikler çalışma dalına gönderilmiş olmalı.
set -euo pipefail
[ $# -ge 1 ] && [ -f "$1" ] || { sed -n '2,6p' "$0"; exit 2; }
MSG=$(realpath "$1"); ARG=${2:-}
cd "$(dirname "$0")/.."
APP=$(realpath "${ARG:-../kal-app}" 2>/dev/null || true)
stop() { echo "✗ $1" >&2; exit 1; }
g() { git -C "$APP" "$@"; }
[ -d "$APP/.git" ] || stop "kal-app deposu bulunamadı: ikinci değer olarak klasörünü ver"

# 1. İki depo da temiz mi, çekirdek güncel mi
[ -d mobile/node_modules ] || (cd mobile && npm ci --no-audit --no-fund >/dev/null)
(cd mobile && npm run -s build:web >/dev/null 2>&1) || stop "çekirdek derlenmedi"
[ -z "$(git status --porcelain)" ] || { git status --short; stop "kaydedilmemiş değişiklik var (app/core.js eski kalmış olabilir); önce commit'le"; }
[ -z "$(g status --porcelain)" ] || stop "kal-app klasöründe kaydedilmemiş değişiklik var"
g fetch -q origin main gh-pages
g checkout -q main && g merge -q --ff-only origin/main

# 2. Herkese açılmaması gereken bir şey var mı
pub() { git ls-files | grep -v -e '^README\.md$' -e '^CLAUDE\.md$' -e '^\.claude/'; }
if pub | grep -v '^app/vendor/' | tr '\n' '\0' | xargs -0 grep -nIE '[A-Za-z0-9._%+-]+@(gmail|hotmail|outlook|icloud|yahoo)\.|sk-ant-[A-Za-z0-9]{6}|claude\.ai/(artifact|chat)/[A-Za-z0-9]' | grep -v '^tools/release\.sh:'; then
  stop "yukarıdaki satırlar herkese açık depoya gidemez"
fi

# 3. Aktar
pub | tar -cf - -T - | tar -xf - -C "$APP"
cat README.md tools/release/kal-app-readme.md > "$APP/README.md"
cp tools/release/index.html "$APP/index.html" # site kökü: uygulamaya yönlendirir
comm -13 <(git ls-files | sort) <(g ls-files | sort) | grep -v -x -e '\.nojekyll' -e 'index\.html' -e 'plan/index\.html' | while read -r f; do
  if [ -n "$(git log --oneline -1 -- "$f")" ]; then g rm -q -- "$f"; else echo "! yalnızca kal-app'te duruyor, dokunulmadı: $f"; fi
done || true
g add -A
if g diff --cached --quiet; then echo "Yayınlanacak değişiklik yok"; exit 0; fi
cache() { grep -o "CACHE = '[^']*'" | cut -d"'" -f2; }
OLD=$(g show origin/gh-pages:app/sw.js | cache); NEW=$(cache < app/sw.js)
if ! g diff --cached --quiet origin/gh-pages -- app && [ "$OLD" = "$NEW" ]; then
  g reset -q --hard HEAD; stop "app/ değişti ama app/sw.js içindeki CACHE hâlâ $OLD: bir artır, commit'le, yeniden çalıştır"
fi
g diff --cached --stat | tail -12
if [ -n "${PROVA:-}" ]; then g reset -q --hard HEAD; echo "Prova: hiçbir şey gönderilmedi"; exit 0; fi

# 4. Gönder ve doğrula
g commit -q -F "$MSG"
g push -q origin main main:gh-pages
SHA=$(g rev-parse HEAD); REPO=$(g remote get-url origin | sed -E 's#(\.git)?/?$##' | grep -oE '[^/:]+/[^/]+$')
echo "Gönderildi: ${SHA:0:7} ($OLD → $NEW)"
[ -z "${SAYFA:-}" ] || python3 tools/build_single.py "$SAYFA"
for _ in $(seq 20); do
  R=$(gh api "repos/$REPO/actions/runs?head_sha=$SHA&per_page=1" --jq '.workflow_runs[0] | "\(.status) \(.conclusion)"' 2>/dev/null || true)
  case "$R" in "completed success") break;; completed*) stop "site yenilenmedi: $R";; esac
  sleep 6
done
LIVE=$(gh api "repos/$REPO/contents/app/sw.js?ref=gh-pages" --jq .content | base64 -d | cache)
[ "$R" = "completed success" ] && [ "$LIVE" = "$NEW" ] || stop "site durumu belirsiz: $R, yayındaki sürüm $LIVE"
echo "✓ Yayında: $LIVE"
