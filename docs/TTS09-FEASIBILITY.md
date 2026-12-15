# TTS09A — Small neural speech feasibility

Research date: 15 December 2026.

## Findings

- KittenTTS 2 Pico English INT4: approximately 4 MB model, 7.2M parameters. INT8: 8 MB. Nano INT4: 8.8 MB. Sizes exclude runtime, phonemizer and voice data.
- Pico's English voice choices are Eleanor, Edith, Otis and Frank. Apache-2.0 model, voice and G2P assets; verify exact pinned release licences before redistribution.
- The documented KittenTTS Web SDK currently lists the 0.8 models, smallest 25 MB nano-int8; do not assume compatibility with the newer Pico architecture. The installation documentation also says the SDK must be built from source, not fetched from a public npm release.
- Pico's INT4 export requires ONNX Runtime >=1.20 in the Python documentation. This is not proof that all graph operations execute in the browser WASM backend.
- No measured browser download size, synthesis latency, intelligibility or browser compatibility yet.

## Sources

- https://github.com/KittenML/KittenTTS
- https://github.com/KittenML/KittenTTS/blob/main/docs/kitten-tts-2-tiny.md
- https://huggingface.co/KittenML/kitten-tts-2-pico
- https://github.com/KittenML/KittenTTS-web
- https://docs.kittenml.com/sdks/web/installation

## Proposed proof of concept

1. Pin model and runtime versions; inspect model inputs/outputs, voice pack and text frontend.
2. Reproduce English text synthesis against the reference implementation.
3. Test the INT4 graph in ONNX Runtime Web WASM with single-thread execution on ordinary static hosting; no GPU requirement, no privileged installation, no external inference service.
4. Measure actual cold-cache transferred bytes for every dependency, including runtime, voice data, frontend and model. Target <=15 MB total. Test INT8 only if INT4 fails and budget allows.
5. Measure cold initialization, warm time to first playable audio, total generation and peak memory; use short navigation labels, coordinates, numbers, names and long instructions. Proposed warm short-label latency target <=500 ms, subject to real hardware evidence.
6. Test Chrome/Edge on ordinary Windows computers, mobile browsers and offline cache reuse. Check browser audio activation and cancellation.
7. Provide an explicit opt-in demo. No auto-download from hub startup. Preserve existing device voice as default and immediate fallback; no game changes until the proof of concept passes.

## Alternative if download or latency fails

Prioritise installed natural browser voices and optionally pre-generated compressed clips for fixed phrases. Keep dynamic speech on the existing device voice engine. Do not rely on unofficial cloud speech endpoints or expose API credentials.

## Decision

Proceed to TTS09B isolated measurement prototype, not production integration. No verified total download or demonstrated synthesis yet. The 15 MB budget and 500 ms warm target are proposed engineering gates, not measured results.


## TTS09D — Measured fixed-phrase results

Successful CI run: https://github.com/southernadd-cmyk/switch/actions/runs/49528297890
Artifacts: https://github.com/southernadd-cmyk/switch/actions/runs/49528297890/artifacts/16873175563

Chromium 141, Ubuntu 24.04 CI runner, ONNX Runtime Web 1.22.0, WASM single-thread, English INT4 Pico, Eleanor, "Select profile." Reference preparation uses kittenml 0.9.9.

| Metric | Measured |
| --- | ---: |
| Model bytes (local file) | 3,969,655 |
| Reference fixture bytes | 5,425 |
| Cold runtime wire bytes (CDP) | 1,861,914 |
| Fixed-fixture transfer estimate | 5,836,994 |
| Initialisation | 1,056.1 ms |
| Cold inference | 307.1 ms |
| Warm inference runs | 247.6, 246.8, 249.8 ms |
| Mean warm inference | 248.1 ms |
| Browser audio duration | 1.575 s |
| Remaining 15 MB budget | 9,163,006 bytes |

The browser graph executed and produced finite non-silent PCM. This is not an acoustic quality judgement. The reference WAV and browser WAV are available in the CI artifact for listening. The model and fixture were loaded locally; only the runtime transfer was directly measured on the network. The complete arbitrary-text frontend, voice packs, shell, audio playback delay and cache behaviour are not included. No guarantee of comparable speed on older PCs or mobile devices.

## Decision

Proceed with a bounded arbitrary-text frontend feasibility experiment. Inspect the upstream English phonemizer and voice style data; measure exact transferred assets, compare token sequences against the reference on numbers, coordinates, names, punctuation and ordinary phrases. Avoid a large Python/NLP runtime or remote inference service. Reject unsupported input safely rather than inventing pronunciation data. Keep device speech as the default and fallback. Do not integrate into production until end-to-end download and latency gates, intelligibility, cancellation, and offline caching are verified. If the complete frontend exceeds the budget, investigate compact dictionary/rule-based frontend or pre-generated clips instead.

The fixed-phrase result passes the provisional graph-level size and timing targets; full TTS acceptance remains pending.
