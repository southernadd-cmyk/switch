#!/usr/bin/env bash
set -euo pipefail
mkdir -p site/fonts site/previews
convert -background none favicon.svg -resize 32x32 site/favicon.png
convert -background none favicon.svg -resize 180x180 site/apple-touch-icon.png
convert -background none social-preview.svg site/social-preview.png
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/lexend/Lexend%5Bwght%5D.ttf' -o site/fonts/Lexend.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/lexend/OFL.txt' -o site/fonts/Lexend-OFL.txt
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/mooli/Mooli-Regular.ttf' -o site/fonts/Mooli-Regular.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/mooli/OFL.txt' -o site/fonts/Mooli-OFL.txt
(cd site/fonts && sha256sum --check --strict) <<'SUMS'
3add53e641fbc81da64da4bb254285e2831b52b029527bc0714e2b9610832ee6  Lexend.ttf
5da8505887d0fa7fe963445fd58852707fda34adfeb65af25c99d152bab285bd  Lexend-OFL.txt
1ab6e242c359f16f2a30741c21634c9f4a4183426730928f9545a2aeeb14078a  Mooli-Regular.ttf
12c5c11cf37c77a574ef3964fd27f117aa1e1dc4c1569b723cfe45c3d474306e  Mooli-OFL.txt
SUMS
# Compress the original font outlines without changing glyph coverage or variation axes.
if ! command -v woff2_compress >/dev/null; then
  sudo apt-get update -qq
  sudo apt-get install -y woff2
fi
for font in site/fonts/*.ttf; do
  woff2_compress "$font"
  test -s "${font%.ttf}.woff2"
  rm "$font"
done
for f in favicon.png apple-touch-icon.png social-preview.png fonts/Lexend.woff2 fonts/Lexend-OFL.txt fonts/Mooli-Regular.woff2 fonts/Mooli-OFL.txt; do test -s "site/$f"; done
