"""Collect bounded vocabulary from tracked public game source, without executing it."""
import collections
import json
import os
import pathlib
import re
import subprocess
import tempfile
import unicodedata
from concurrent.futures import ThreadPoolExecutor

SKIP = {"node_modules", "vendor", "dist", "build", "assets", "tests", "test", "docs", "coverage", "third_party"}
# Research notes and build tools in the later games hold words no player hears.
# Build and Tools are where Unity games keep the engine and old parts. Their own words are in Assets.
SKIP_LATER = {"Build", "Tools", "research", "tools", "harness", "scripts", "licences", "RulesTests"}
SCRIPT = {".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".html"}
EXT = SCRIPT | {".json", ".cs"}
# Latin letters, including accented ones in players' names.
LETTER = r"[A-Za-zÀ-ÖØ-öø-ž]"
WORDS = re.compile(r"\b" + LETTER + r"{1,30}(?:['’]" + LETTER + r"{1,30})*\b")
# Games whose spoken text is kept in other kinds of file.
TEXT_FILES = {"civ2": re.compile(r"data/native/(?:text/(?!.*CREDITS).+|lang/en)\.txt|src/game/rules_default\.cpp", re.I)}
CAMEL = re.compile(r"[a-z][A-Z]")
CS_STRING = re.compile(r'"((?:[^"\\\n]|\\.)*)"')

def words_in(text, later):
    # A line break written as \n in code is not the first letter of the next word.
    text = re.sub(r"\\[nrt]", " ", text)
    # camelCase names in code are never spoken; McDonald and the like are.
    return [w.lower().replace('’', "'") for w in WORDS.findall(unicodedata.normalize('NFC', text))
            if not later or not CAMEL.search(w) or w.startswith(('Mc', 'Mac', 'De', 'Di', 'La', 'Le', 'Van', 'Fitz'))]

def read_source(f):
    data = f.read_bytes()
    try:
        return data.decode('utf-8')
    except UnicodeDecodeError:
        return data.decode('cp1252', errors='replace')

def clone(name, root, revision):
    subprocess.run(["git", "clone", "--quiet", "--depth=1", "--single-branch", "--no-tags",
                    "https://github.com/southernadd-cmyk/" + name + ".git", str(root)],
                   check=True, timeout=300)
    head = ["git", "-C", str(root), "rev-parse", "HEAD"]
    sha = subprocess.check_output(head, text=True).strip()
    if revision and sha != revision:
        subprocess.run(['git', '-C', str(root), 'fetch', '--depth=1', 'origin', revision], check=True, timeout=300)
        subprocess.run(['git', '-C', str(root), 'checkout', '--detach', revision], check=True, timeout=60)
        sha = subprocess.check_output(head, text=True).strip()
        if sha != revision:
            raise RuntimeError('Unexpected source revision: ' + name)
    return sha

def inventory_script(game, rel, source_text):
    data = json.loads(subprocess.check_output(['node', 'scripts/inventory-game-speech.mjs'], input=json.dumps({'game': game, 'path': rel, 'text': source_text}), encoding='utf-8', timeout=60))
    return {'path': rel, **data}

def collect():
    result = set()
    inventory = []
    audit = os.environ.get('PICO_SOURCE_AUDIT') == '1'
    expected = json.loads(os.environ.get('PICO_GAME_REVISIONS', '{}'))
    listed = json.loads(subprocess.check_output(['node', 'experiments/pico/game-repos.mjs'], text=True, timeout=90))
    repos = list(expected) or listed['repos']
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp, ThreadPoolExecutor(4) as pool:
        # Downloads and script parsing are independent, so a few run at a time.
        clones = {name: pool.submit(clone, name, pathlib.Path(tmp) / name, expected.get(name)) for name in repos}
        for name in repos:
            root = pathlib.Path(tmp) / name
            sha = clones[name].result()
            later = name not in listed['original']
            skip = SKIP | SKIP_LATER if later else SKIP
            counts = collections.Counter()
            identity_words = set()
            office_words = set()
            office_names = {'alex', 'morgan'}
            files = 0
            records = []
            excluded = collections.Counter()
            for rel in subprocess.check_output(["git", "-C", str(root), "ls-files", "-z"]).decode().split("\0"):
                p = pathlib.Path(rel)
                if not rel:
                    continue
                text_file = name in TEXT_FILES and TEXT_FILES[name].fullmatch(rel)
                if (p.suffix.lower() not in EXT and not text_file) or (skip.intersection(p.parts) and not (name == 'wrestler' and rel.startswith('assets/js/')) ):
                    excluded['extension_or_directory'] += 1
                    continue
                if p.name in {"package-lock.json", "tsconfig.json"} or ".min." in p.name:
                    excluded['generated_or_config'] += 1
                    continue
                f = root / p
                if f.is_symlink() or not f.is_file() or f.stat().st_size > 2_000_000:
                    excluded['size_or_file_type'] += 1
                    continue
                # Include identifiers as candidates; no game code is executed.
                source_text = read_source(f)
                counts.update(words_in(source_text, later))
                if name == 'wrestler' and rel.startswith('assets/js/'):
                    office_words.update(w.lower().replace('’', "'") for w in WORDS.findall(source_text))
                if name == 'wrestler' and rel in ('assets/js/data.js', 'assets/js/roster-registry.js', 'assets/js/rival-managers.js'):
                    for match in re.finditer(r"""(?:\b(?:name|short|finisher)|["'](?:name|short|finisher)["'])\s*:\s*(["'])(.*?)\1""", source_text):
                        office_names.update(w.lower() for w in WORDS.findall(match.group(2)) if "'" not in w and '’' not in w)
                if name == 'wrestler' and rel == 'assets/js/career.js':
                    # Generated manager and stable names must survive the frequency cap.
                    for key in ('BRITISH_PEOPLE', 'BRITISH_HISTORIC_GROUPS', 'BRITISH_HOMAGE_STABLES'):
                        block = re.search(r'const '+key+r'\s*=\s*Object\.freeze\(\[(.*?)\]\)', source_text, re.S)
                        if not block:
                            raise RuntimeError('Missing Office identity pool: '+key)
                        identity_words.update(w.lower().replace('’', "'") for w in WORDS.findall(block.group(1)))
                if audit:
                    if p.suffix.lower() in SCRIPT:
                        records.append(pool.submit(inventory_script, name, rel, source_text))
                    elif p.suffix.lower() in {'.cs', '.cpp'}:
                        records.append({'path': rel, 'entries': [{'kind': 'authored-candidate', 'text': m.group(1)} for m in CS_STRING.finditer(source_text)], 'parseErrors': []})
                    elif text_file:
                        records.append({'path': rel, 'entries': [{'kind': 'authored-candidate', 'text': line.strip()} for line in source_text.splitlines() if re.match(r'\s*[A-Za-z"]', line)], 'parseErrors': []})
                    elif p.suffix.lower() == '.json':
                        def strings(value, key='root'):
                            if isinstance(value, str):
                                yield {'kind': 'authored-candidate', 'text': value, 'key': key}
                            elif isinstance(value, list):
                                for i, item in enumerate(value):
                                    yield from strings(item, key + '[' + str(i) + ']')
                            elif isinstance(value, dict):
                                for k, item in value.items():
                                    yield from strings(item, key + '.' + k)
                        try:
                            records.append({'path': rel, 'entries': list(strings(json.loads(source_text))), 'parseErrors': []})
                        except ValueError as error:
                            records.append({'path': rel, 'entries': [], 'parseErrors': [{'message': str(error)}]})
                    else:
                        records.append({'path': rel, 'entries': [], 'parseErrors': [], 'unprocessed': 'Content not parsed in this stage'})
                files += 1
            if not files or not counts:
                raise RuntimeError("No source vocabulary: " + name)
            selected = {w for w, _ in sorted(counts.items(), key=lambda x: (-x[1], x[0]))[:25000]}
            selected.update(identity_words)
            # Preserve rare Office vocabulary rather than letting frequency alone discard it.
            selected.update(office_words)
            if name == 'wrestler':
                selected.update(w+"'s" for w in office_names | identity_words if "'" not in w)
                selected.update(office_names)
            if audit and name == 'wrestler':
                pathlib.Path('hub-audit').mkdir(exist_ok=True)
                subprocess.run(['node', 'scripts/capture-office-speech.cjs', str(root), 'hub-audit/office-speech-corpus.json'], check=True, timeout=180)
            result.update(selected)
            print(f"Game vocabulary {name} {sha}: {files} files, {len(selected)}/{len(counts)} candidate words", flush=True)
            if audit:
                records = [r if isinstance(r, dict) else r.result() for r in records]
                inventory.append({'game': name, 'revision': sha, 'files': files, 'excluded': dict(excluded), 'records': records})
    if audit:
        pathlib.Path('hub-audit').mkdir(exist_ok=True)
        pathlib.Path('hub-audit/game-speech-source-inventory.json').write_text(json.dumps(inventory, ensure_ascii=False), encoding='utf-8')
    return result
