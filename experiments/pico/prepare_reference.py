"""Capture real upstream model inputs, without reimplementing its phonemizer."""
import hashlib
import importlib.metadata
import json
import shutil
from pathlib import Path
import numpy as np
import onnxruntime as ort
from huggingface_hub import HfApi, hf_hub_download, snapshot_download
from kittenml import KittenTTS
import soundfile as sf

REPO = "KittenML/kitten-tts-2-pico"
OUT = Path("pico-benchmark")
OUT.mkdir(exist_ok=True)
revision = HfApi().model_info(REPO).sha
assert revision and len(revision) == 40
filename = "kitten_tts_2_pico_en_int4.onnx"
directory = snapshot_download(REPO, revision=revision, allow_patterns=[
    "config.json", "vocab.json", filename, "voices_en.npz", "g2p/*", "g2p/**/*", "LICENSE*", "README.md"
])
model_path = Path(directory) / filename
original = ort.InferenceSession.run
captures = []

def capture(session, output_names, input_feed, *args, **kwargs):
    names = {"input_ids", "style", "speed"}
    if names.issubset(input_feed):
        captures.append({key: np.asarray(input_feed[key]).copy() for key in names})
    return original(session, output_names, input_feed, *args, **kwargs)

ort.InferenceSession.run = capture
try:
    model = KittenTTS(directory, weights="int4")
    phrase = "Select profile."
    pcm = np.asarray(model.generate(phrase, voice="Eleanor", speed=1.0))
finally:
    ort.InferenceSession.run = original
assert len(captures) == 1, f"Expected exactly one speech graph invocation, got {len(captures)}"
f = captures[0]
assert f["input_ids"].ndim == 2 and f["input_ids"].shape[0] == 1
assert f["style"].shape == (1, 256)
assert f["speed"].size == 1 and float(f["speed"].item()) == 1.0
assert pcm.size and np.isfinite(pcm).all() and np.max(np.abs(pcm)) > 0.00001
shutil.copyfile(model_path, OUT / "model.onnx")
(OUT / "fixture.json").write_text(json.dumps({
    "text": phrase, "voice": "Eleanor", "ids": f["input_ids"].reshape(-1).tolist(),
    "style": f["style"].reshape(-1).tolist(), "revision": revision,
    "modelSha256": hashlib.sha256(model_path.read_bytes()).hexdigest()
}), encoding="utf-8")
sf.write(OUT / "reference.wav", pcm.reshape(-1), model.sample_rate)
(OUT / "provenance.json").write_text(json.dumps({
    "repository": REPO, "revision": revision, "filename": filename,
    "modelBytes": model_path.stat().st_size,
    "kittenml": importlib.metadata.version("kittenml"),
    "onnxruntime": ort.__version__,
    "referenceSamples": int(pcm.size), "sampleRate": model.sample_rate
}, indent=2))
for licence in Path(directory).glob("LICENSE*"):
    if licence.is_file():
        shutil.copyfile(licence, OUT / licence.name)
print((OUT / "provenance.json").read_text())
