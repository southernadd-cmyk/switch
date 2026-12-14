#!/usr/bin/env bash
set -euo pipefail
mkdir -p site/fonts site/previews
convert -background none favicon.svg -resize 32x32 site/favicon.png
convert -background none favicon.svg -resize 180x180 site/apple-touch-icon.png
convert -background none social-preview.svg site/social-preview.png
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/atkinsonhyperlegible/AtkinsonHyperlegible-Regular.ttf' -o site/fonts/AtkinsonHyperlegible-Regular.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/atkinsonhyperlegible/AtkinsonHyperlegible-Bold.ttf' -o site/fonts/AtkinsonHyperlegible-Bold.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/atkinsonhyperlegible/AtkinsonHyperlegible-Italic.ttf' -o site/fonts/AtkinsonHyperlegible-Italic.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/atkinsonhyperlegible/AtkinsonHyperlegible-BoldItalic.ttf' -o site/fonts/AtkinsonHyperlegible-BoldItalic.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/atkinsonhyperlegible/OFL.txt' -o site/fonts/Atkinson-OFL.txt
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/kablammo/Kablammo%5BMORF%5D.ttf' -o site/fonts/Kablammo.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/kablammo/OFL.txt' -o site/fonts/Kablammo-OFL.txt
for f in favicon.png apple-touch-icon.png social-preview.png fonts/Kablammo.ttf fonts/Kablammo-OFL.txt fonts/AtkinsonHyperlegible-Regular.ttf fonts/AtkinsonHyperlegible-Bold.ttf fonts/AtkinsonHyperlegible-Italic.ttf fonts/AtkinsonHyperlegible-BoldItalic.ttf fonts/Atkinson-OFL.txt; do test -s "site/$f"; done
