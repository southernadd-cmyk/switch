#!/usr/bin/env bash
set -euo pipefail
mkdir -p site/fonts site/previews
convert -background none favicon.svg -resize 32x32 site/favicon.png
convert -background none favicon.svg -resize 180x180 site/apple-touch-icon.png
convert -background none social-preview.svg site/social-preview.png
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/sniglet/Sniglet-Regular.ttf' -o site/fonts/Sniglet-Regular.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/sniglet/Sniglet-ExtraBold.ttf' -o site/fonts/Sniglet-ExtraBold.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/sniglet/OFL.txt' -o site/fonts/Sniglet-OFL.txt
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/atkinsonhyperlegible/AtkinsonHyperlegible-Regular.ttf' -o site/fonts/AtkinsonHyperlegible-Regular.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/atkinsonhyperlegible/AtkinsonHyperlegible-Bold.ttf' -o site/fonts/AtkinsonHyperlegible-Bold.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/atkinsonhyperlegible/AtkinsonHyperlegible-Italic.ttf' -o site/fonts/AtkinsonHyperlegible-Italic.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/atkinsonhyperlegible/AtkinsonHyperlegible-BoldItalic.ttf' -o site/fonts/AtkinsonHyperlegible-BoldItalic.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/atkinsonhyperlegible/OFL.txt' -o site/fonts/Atkinson-OFL.txt
for f in favicon.png apple-touch-icon.png social-preview.png fonts/Sniglet-Regular.ttf fonts/Sniglet-ExtraBold.ttf fonts/Sniglet-OFL.txt fonts/AtkinsonHyperlegible-Regular.ttf fonts/AtkinsonHyperlegible-Bold.ttf fonts/AtkinsonHyperlegible-Italic.ttf fonts/AtkinsonHyperlegible-BoldItalic.ttf fonts/Atkinson-OFL.txt; do test -s "site/$f"; done
