#!/usr/bin/env bash
# Prints /cv/ from the built site to assets/CV.pdf, so the PDF can't fall behind the page.
set -euo pipefail
site=${1:-_site}; port=${PORT:-4173}
python3 -m http.server "$port" --bind 127.0.0.1 --directory "$site" >/dev/null 2>&1 & server=$!
trap 'kill $server' EXIT
for _ in $(seq 40); do curl -sfo /dev/null "http://127.0.0.1:$port/cv/" && break; sleep 0.1; done
chrome=$(command -v google-chrome || command -v chromium || command -v chromium-browser)
"$chrome" --headless=new --no-sandbox --disable-gpu --no-pdf-header-footer --virtual-time-budget=5000 \
  --print-to-pdf="$site/assets/CV.pdf" "http://127.0.0.1:$port/cv/" 2>/dev/null
[ "$(wc -c < "$site/assets/CV.pdf")" -gt 30000 ] || { echo "The CV came out empty."; exit 1; }
