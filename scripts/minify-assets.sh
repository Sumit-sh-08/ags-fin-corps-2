#!/bin/sh
# Regenerates minified production CSS/JS from the editable sources in
# css/ and js/. Run this after editing any stylesheet or script, then
# run scripts/version-assets.py (also invoked at the end) so the ?v=
# content hashes in HTML/CSS references stay current.
#
# The homepage CSS files are additionally concatenated, in their
# original cascade order, into css/home.min.css, which index.html
# loads as a single request instead of seven.
set -eu
cd "$(dirname "$0")/.."

for f in css/*.css; do
  case "$f" in *.min.css) continue ;; esac
  npx -y clean-css-cli -o "${f%.css}.min.css" "$f"
done

tmp="$(mktemp)"
cat \
  css/base.css \
  css/layout.css \
  css/components.css \
  css/pages.css \
  css/motion.css \
  css/scroll-services.css \
  css/testimonials-scroll.css \
  > "$tmp"
npx -y clean-css-cli -o css/home.min.css "$tmp"
rm -f "$tmp"

for f in js/*.js; do
  case "$f" in *.min.js) continue ;; esac
  npx -y terser "$f" -c -m -o "${f%.js}.min.js"
done

python3 scripts/version-assets.py
echo "Minified assets regenerated."
