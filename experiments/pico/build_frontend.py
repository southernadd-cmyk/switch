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
phrases.extend(['Voice: System default (Device)','Select profile','Recently played','Achievements','Accessibility settings','About','Play Switch Cab','The Office','Switch Cab','Dead Signal','Oh No, Pipes!','Merlin','Test and calibrate switches','Advanced accessibility','Getting started','Teachers and carers','Back to games','Switch practice. With one switch, wait for the highlight and press your switch to choose. With two switches, Next moves and Select chooses.','Automatic scanning: On','Automatic scanning: Off','Pause switch: On','Pause switch: Off','Speech: On','Speech: Off'])
# Fixed UI labels are extracted from actual string arguments, not manually sampled.
source=pathlib.Path('app.js').read_text(encoding='utf-8')
import re
for match in re.finditer(r"\b(?:button\(\w+,|say(?:Label)?\(|add\(|nav\(\s*['\"][^'\"]+['\"],)\s*(['\"])(.*?)\1",source):
    label=match.group(2)
    if label and re.fullmatch(r"[A-Za-z][A-Za-z ,.!?:-]*",label) and len(label)<120:
        phrases.append(label)
# Use the exact JavaScript narration path for every bundled game and save policy.
import subprocess
description_chunks=json.loads(subprocess.check_output(["node","scripts/game-description-speech.mjs"],text=True))
phrases.extend(description_chunks)
phrases.extend(json.loads(pathlib.Path('experiments/pico/game-speech-fixtures.json').read_text(encoding='utf-8')))
phrases=list(dict.fromkeys(phrases))
words=set("zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand point minus plus and percent oh hours pounds seconds minutes north south east west s c p kappa area merlin eleanor edith otis frank".split())
import re
for phrase in phrases:
    words.update(re.findall(r"[a-z]+",phrase.lower()))
# Extract candidate vocabulary from the hub's own source. Keep it bounded and
# deterministic; code identifiers are candidates, not guaranteed spoken words.
from collections import Counter
counts=Counter()
for path in [pathlib.Path(n) for n in ("app.js","core.js","protocol.js","catalogue.js","index.html")]:
    if path.is_file():
        counts.update(re.findall(r"\b[a-zA-Z]{2,30}\b",path.read_text(encoding="utf-8").lower()))
words.update(w for w,_ in sorted(counts.items(),key=lambda item:(-item[1],item[0]))[:3000])
# The carers area is long-form text, so every word in it is needed, however rare.
words.update(re.findall(r"[^\W\d_]+",pathlib.Path('carers.js').read_text(encoding='utf-8').lower()))
from source_vocabulary import collect
words.update(collect())
# Explicit accent aliases retain the pronunciation supplied by upstream G2P.
accent_aliases={'brontë':'bronte','tomás':'tomas','tía':'tia',"tía's":"tia's"}
words.update(["cryptoadz","talking's",'twenty','two','fourteen'])
words.update(accent_aliases.values())
# Decades and centuries in story text: "the 1970s", "the 1500s".
words.update("million pound to nil week ay b c d tens hundreds thousands twenties thirties forties fifties sixties seventies eighties nineties".split())
# Representative dynamic game labels, not a claim of full game coverage.
heldout=["Recruit a wrestler.","Return to the main menu.","Water enters row 3, column 1.","Turn right in 25 metres.","Your shields are low.","Raise the dead.","You have 100 pounds.","Scan speed is 12 seconds.","Select player two."]
for p in heldout:
    words.update(re.findall(r"[a-z]+",p.lower()))
phrases.extend(heldout)
lex={}
import unicodedata
plain_letters=str.maketrans({'ø':'o','ð':'d','þ':'th','ł':'l','đ':'d','æ':'ae','œ':'oe','ß':'ss'})
def unaccented(word):
    return ''.join(c for c in unicodedata.normalize('NFD',word.translate(plain_letters)) if not unicodedata.combining(c))
for word in sorted(words):
    # English pronunciation rules do not know accented letters, so say those names without them.
    chunks=m.phonemize(unaccented(word),language="en")
    if len(chunks)==1 and chunks[0] and all(c in m.vocab for c in chunks[0]):
        lex[word]=chunks[0]
for accented,plain in accent_aliases.items():
    chunks=m.phonemize(accented,language="en")
    if len(chunks)==1 and chunks[0] and all(c in m.vocab for c in chunks[0]):
        lex[accented]=chunks[0]
reference={p:m._tokens(m.phonemize(p,language="en")[0]) for p in phrases}
# Fail the asset build if any fixed menu label cannot fit the supported model.
for p in phrases:
    if p not in heldout:
        chunks=m.phonemize(p,language="en")
        assert len(chunks)==1 and 2 < len(reference[p]) <= 352, f"Unsupported contextual label: {p}"
# Preserve contextual pronunciation for known complete labels. Keep held-out
# phrases out of this map so dynamic composition can be evaluated independently.
labels={key:reference[p] for p in phrases if p not in heldout for key in (p.lower(),p.lower().rstrip('.'))}
(out/"labels.json").write_text(json.dumps(labels,separators=(",",":")))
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
