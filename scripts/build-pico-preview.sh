#!/usr/bin/env bash
set -euo pipefail
destination="${1:-site/pico}"
mkdir -p "$destination"
python experiments/pico/build_frontend.py
for asset in model.onnx lexicon.json vocab.json labels.json eleanor.bin edith.bin otis.bin frank.bin; do
  cp "pico-frontend/$asset" "$destination/"
done
# Content-derived version allows clients to refresh only changed tables.
(cd "$destination" && sha256sum lexicon.json labels.json | sha256sum | cut -d' ' -f1) > "$destination/pronunciation-version.txt"
for asset in engine.mjs frontend.mjs cache-worker.js preview.mjs; do
  cp "experiments/pico/$asset" "$destination/"
done
printf '%s\n' '<!doctype html><html lang="en"><meta charset="utf-8"><title>Enhanced voice assets</title><p>Return to the hub to preview voices.</p></html>' > "$destination/index.html"
for asset in ort.wasm.min.mjs ort-wasm-simd-threaded.mjs ort-wasm-simd-threaded.wasm; do
  curl --fail --silent --show-error --location --retry 3 "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/$asset" -o "$destination/$asset"
done
# Include upstream notices alongside the optional download assets.
python - "$destination" <<'PY'
import pathlib, shutil, sys
from huggingface_hub import hf_hub_download
dest=pathlib.Path(sys.argv[1])
shutil.copyfile(hf_hub_download("KittenML/kitten-tts-2-pico","README.md",revision="a5632deac7d92f6178db814d933eba746a97f2dc"),dest/"MODEL-README.md")
PY
curl --fail --silent --show-error --location --retry 3 https://raw.githubusercontent.com/microsoft/onnxruntime/v1.22.0/LICENSE -o "$destination/ONNXRUNTIME-LICENSE.txt"
(cd "$destination" && sha256sum --check --strict) <<'SUMS'
6ef726f355b791129f7ddf3f62e7877a16b9b777abe87004b8ab306e6b9cf265  ort.wasm.min.mjs
30dd851d9c00622940500f71ddd2ff8820c5cb65270816080175b958705385a8  ort-wasm-simd-threaded.mjs
71aef04959c5c1b6de461b6538e2058e306610034a85aad2742d0c7fd4533fe4  ort-wasm-simd-threaded.wasm
2f07c72751aed99790b8a4869cf2311df85a860b22ded05fa22803587a48922c  ONNXRUNTIME-LICENSE.txt
SUMS
