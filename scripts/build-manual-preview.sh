#!/usr/bin/env bash
set -euo pipefail
mkdir -p site/previews
# The supplied file is PNG despite its original .webp suffix.
# Read actual image format, preserve the full ultrawide frame and avoid stretching.
convert png:deadsignal.webp -background '#090e14' -alpha remove -alpha off -resize '1280x720>' -gravity center -extent 1280x720 -quality 88 webp:site/previews/deadsignal.webp
test "$(identify -format '%m %wx%h' site/previews/deadsignal.webp)" = 'WEBP 1280x720'
