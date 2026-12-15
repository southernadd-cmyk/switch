# Isolated Pico graph benchmark (TTS09B)

Serve this directory with a static HTTP server. It is not included in the production hub build. No hub startup assets or dependencies change.

Obtain the English INT4 model from https://huggingface.co/KittenML/kitten-tts-2-pico (kitten_tts_2_pico_en_int4.onnx). A reference fixture must contain {"ids":[...], "style":[...]} with the exact input token sequence and 256-dimensional style vector from the upstream Python inference for a short English phrase. Do not use invented IDs or zero embeddings as evidence of real speech.

The browser experiment uses pinned ONNX Runtime Web 1.22.0, WASM-only single-thread execution, model session creation and four inference runs. It validates finite nonsilent waveform output and provides playable WAV and resource timing. It loads its CDN runtime only when explicitly started. It does not yet implement English text normalization, phonemization, voice-pack selection or offline caching. Reference fixture extraction must be completed and actual model execution verified before this is called a working TTS prototype.

No model, voice or third-party binary is redistributed in this commit. Upstream model and runtime licence notices must be included if assets are bundled later. The exact Hugging Face revision and SHA256 should be recorded alongside the fixture before measurements. No production download or latency claim.

Source architecture: https://github.com/KittenML/KittenTTS/blob/main/docs/kitten-tts-2-tiny.md
Runtime deployment: https://onnxruntime.ai/docs/tutorials/web/deploy.html
