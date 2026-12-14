#!/usr/bin/env bash
set -euo pipefail
mkdir -p site/fonts site/previews
convert -background none favicon.svg -resize 32x32 site/favicon.png
convert -background none favicon.svg -resize 180x180 site/apple-touch-icon.png
convert -background none social-preview.svg site/social-preview.png
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/silkscreen/Silkscreen-Regular.ttf' -o site/fonts/Silkscreen-Regular.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/silkscreen/OFL.txt' -o site/fonts/Silkscreen-OFL.txt
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/yanonekaffeesatz/YanoneKaffeesatz%5Bwght%5D.ttf' -o site/fonts/YanoneKaffeesatz.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/yanonekaffeesatz/OFL.txt' -o site/fonts/Yanone-OFL.txt
for f in favicon.png apple-touch-icon.png social-preview.png fonts/Silkscreen-Regular.ttf fonts/YanoneKaffeesatz.ttf; do test -s "site/$f"; done
