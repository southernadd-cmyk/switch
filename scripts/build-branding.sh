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
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/apache/chewy/Chewy-Regular.ttf' -o site/fonts/Chewy-Regular.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/apache/chewy/LICENSE.txt' -o site/fonts/Chewy-LICENSE.txt
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/sniglet/Sniglet-Regular.ttf' -o site/fonts/Sniglet-Regular.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/sniglet/Sniglet-ExtraBold.ttf' -o site/fonts/Sniglet-ExtraBold.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/main/ofl/sniglet/OFL.txt' -o site/fonts/Sniglet-OFL.txt
for f in fonts/Chewy-Regular.ttf fonts/Chewy-LICENSE.txt fonts/Sniglet-Regular.ttf fonts/Sniglet-ExtraBold.ttf fonts/Sniglet-OFL.txt; do test -s "site/$f"; done
for f in favicon.png apple-touch-icon.png social-preview.png fonts/Silkscreen-Regular.ttf fonts/YanoneKaffeesatz.ttf; do test -s "site/$f"; done
