#!/usr/bin/env bash
# Opens the front page in Chrome and makes sure the hallway draws and has every paper to hand.
set -euo pipefail
site=${1:-_site}; port=${PORT:-4174}
python3 -m http.server "$port" --bind 127.0.0.1 --directory "$site" >/dev/null 2>&1 & server=$!
trap 'kill $server' EXIT
for _ in $(seq 40); do curl -sfo /dev/null "http://127.0.0.1:$port/" && break; sleep 0.1; done
chrome=$(command -v google-chrome || command -v chromium || command -v chromium-browser)
want=$(grep -o '<li value="[0-9]*" data-topics' "$site/publications/index.html" | wc -l | tr -d ' ')
page=$("$chrome" --headless=new --no-sandbox --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --virtual-time-budget=12000 \
  --dump-dom "http://127.0.0.1:$port/" 2>/dev/null | head -c 1500)
got=$(grep -o 'data-papers="[0-9]*"' <<<"$page" | tr -dc 0-9 || true)
grep -q 'data-ready="hall"' <<<"$page" || { echo "The front page didn't draw its hallway."; exit 1; }
[ "$got" = "$want" ] || { echo "The front page has $got papers and the Papers page has $want."; exit 1; }
echo "front page: hallway drawn, $got papers"
