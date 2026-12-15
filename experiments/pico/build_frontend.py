"""Build a bounded English pronunciation dictionary using real upstream phonemes."""
import json, pathlib, shutil
import numpy as np
from kittenml import KittenTTS
from huggingface_hub import snapshot_download
revision="a5632deac7d92f6178db814d933eba746a97f2dc"
root=pathlib.Path(snapshot_download("KittenML/kitten-tts-2-pico",revision=revision,allow_patterns=["config.json","vocab.json","kitten_tts_2_pico_en_int4.onnx","voices_en.npz","g2p/*","g2p/**/*","LICENSE*"]))
out=pathlib.Path("pico-frontend")
out.mkdir(exist_ok=True)
m=KittenTTS(str(root),weights="int4")
# A deliberately bounded first vocabulary, not a claim of arbitrary English support.
phrases=["Select profile.","Accessibility settings.","Back to games.","Scanning paused.","Scanning parked.","Water enters row three, column one.","Choose a spell.","Your ship is ready.","The crowd is cheering.","Turn left at the next junction.","I need help.","Speech is on.","Speech is off.","Player two.","Move to row five, column seven.","The wizard casts a magic bolt.","Welcome to the game hub."]
words=set("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand point minus and percent pounds seconds minutes north south east west merlin eleanor edith otis frank".split())
import re
for phrase in phrases:
    words.update(re.findall(r"[a-z]+",phrase.lower()))
lex={}
for word in sorted(words):
    chunks=m.phonemize(word,language="en")
    if len(chunks)==1:
        lex[word]=chunks[0]
reference={p:m._tokens(m.phonemize(p,language="en")[0]) for p in phrases}
(out/"lexicon.json").write_text(json.dumps(lex,ensure_ascii=False,separators=(",",":")))
(out/"reference.json").write_text(json.dumps(reference))
shutil.copyfile(root/"vocab.json",out/"vocab.json")
shutil.copyfile(root/"kitten_tts_2_pico_en_int4.onnx",out/"model.onnx")
with np.load(root/"voices_en.npz") as packs:
    for name in ["eleanor","edith","otis","frank"]:
        pack=np.asarray(packs[name],dtype="<f4")
        assert pack.shape==(510,256)
        # 353 rows cover the experimental maximum 352 input tokens.
        (out/(name+".bin")).write_bytes(pack[:353].tobytes())
print(json.dumps({"revision":revision,"words":len(lex),"assets":{p.name:p.stat().st_size for p in out.iterdir()}},indent=2))
