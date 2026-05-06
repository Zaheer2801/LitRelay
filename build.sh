#!/usr/bin/env bash
# Packages litrelay-extension into a Chrome Web Store ready zip.
# Usage:  ./build.sh
# Output: dist/litrelay-v1.2.0.zip

set -e

VERSION=$(grep '"version"' litrelay-extension/manifest.json | grep -o '[0-9]*\.[0-9]*\.[0-9]*')
OUT="dist/litrelay-v${VERSION}.zip"

echo "📦 Building LitRelay v${VERSION}..."

rm -rf dist && mkdir -p dist

cd litrelay-extension

zip -r "../${OUT}" . \
  --exclude "*.DS_Store" \
  --exclude "__MACOSX/*" \
  --exclude "*.map" \
  --exclude "node_modules/*" \
  --exclude ".git/*" \
  --exclude "*.test.js" \
  --exclude "*.spec.js"

cd ..

echo "✅  Built: ${OUT}"
echo "📐 Size:  $(du -sh "${OUT}" | cut -f1)"
echo ""
echo "Next steps:"
echo "  1. Go to https://chrome.google.com/webstore/devconsole"
echo "  2. Click 'New item' and upload ${OUT}"
echo "  3. Fill in the store listing (see STORE_LISTING.md)"
echo "  4. Set privacy policy URL to your GitHub Pages URL + /privacy-policy.html"
echo "  5. Submit for review (~1-3 days)"
