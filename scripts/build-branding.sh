#!/usr/bin/env bash
set -euo pipefail
mkdir -p site/fonts site/previews
convert -background none favicon.svg -resize 32x32 site/favicon.png
convert -background none favicon.svg -resize 180x180 site/apple-touch-icon.png
convert -background none social-preview.svg site/social-preview.png
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/214da10a99e5a6d390cb7465c4bd217f4d3f41ce/ofl/atkinsonhyperlegible/AtkinsonHyperlegible-Regular.ttf' -o site/fonts/AtkinsonHyperlegible-Regular.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/214da10a99e5a6d390cb7465c4bd217f4d3f41ce/ofl/atkinsonhyperlegible/AtkinsonHyperlegible-Bold.ttf' -o site/fonts/AtkinsonHyperlegible-Bold.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/214da10a99e5a6d390cb7465c4bd217f4d3f41ce/ofl/atkinsonhyperlegible/AtkinsonHyperlegible-Italic.ttf' -o site/fonts/AtkinsonHyperlegible-Italic.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/214da10a99e5a6d390cb7465c4bd217f4d3f41ce/ofl/atkinsonhyperlegible/AtkinsonHyperlegible-BoldItalic.ttf' -o site/fonts/AtkinsonHyperlegible-BoldItalic.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/214da10a99e5a6d390cb7465c4bd217f4d3f41ce/ofl/atkinsonhyperlegible/OFL.txt' -o site/fonts/Atkinson-OFL.txt
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/214da10a99e5a6d390cb7465c4bd217f4d3f41ce/ofl/kablammo/Kablammo%5BMORF%5D.ttf' -o site/fonts/Kablammo.ttf
curl -fL --retry 3 'https://raw.githubusercontent.com/google/fonts/214da10a99e5a6d390cb7465c4bd217f4d3f41ce/ofl/kablammo/OFL.txt' -o site/fonts/Kablammo-OFL.txt
(cd site/fonts && sha256sum --check --strict) <<'SUMS'
7fb917c89019896d0b52ee84b7cbb3304c18cb90b19a62f5e32712bd23e97669  AtkinsonHyperlegible-Regular.ttf
5a3b0c8cc8ca545155150b4512a1fa248298df121c50d6557e651e61fbdab92f  AtkinsonHyperlegible-Bold.ttf
021beda4d3c6edfc78872e436d74009f9a1bcb294331908fe5747c61d3dcc514  AtkinsonHyperlegible-Italic.ttf
7a46f1b0ef2f64b61065c1a6b5a11fcb9b019b44062d88ba121a083cc39e86bf  AtkinsonHyperlegible-BoldItalic.ttf
f32d22b3908fcad2c86a74000614ec22e6a7f66ea7e867e616026a27aebdc143  Atkinson-OFL.txt
900c8c183efc8d913da30dceb9e4e9886888bbd48847455343f12ce85a334925  Kablammo.ttf
f993b906272c2c0f13f12bc8fef1367a39164853dc69fc808fd26ec343fe58e8  Kablammo-OFL.txt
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
for f in favicon.png apple-touch-icon.png social-preview.png fonts/Kablammo.woff2 fonts/Kablammo-OFL.txt fonts/AtkinsonHyperlegible-Regular.woff2 fonts/AtkinsonHyperlegible-Bold.woff2 fonts/AtkinsonHyperlegible-Italic.woff2 fonts/AtkinsonHyperlegible-BoldItalic.woff2 fonts/Atkinson-OFL.txt; do test -s "site/$f"; done
