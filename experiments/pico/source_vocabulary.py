"""Collect bounded vocabulary from tracked public game source, without executing it."""
import collections
import json
import os
import pathlib
import re
import subprocess
import tempfile

REPOS = ("wrestler", "taxi", "deadsignal", "pipes", "merlin")
SKIP = {"node_modules", "vendor", "dist", "build", "assets", "tests", "test", "docs", "coverage", "third_party"}
EXT = {".js", ".mjs", ".ts", ".tsx", ".jsx", ".json", ".html"}
WORDS = re.compile(r"\b[A-Za-z]{1,30}(?:['’][A-Za-z]{1,30})*\b")

def collect():
    result = set()
    inventory = []
    audit = os.environ.get('PICO_SOURCE_AUDIT') == '1'
    expected = json.loads(os.environ.get('PICO_GAME_REVISIONS', '{}'))
    with tempfile.TemporaryDirectory() as tmp:
        for name in REPOS:
            root = pathlib.Path(tmp) / name
            subprocess.run(["git", "clone", "--depth=1", "--single-branch", "--no-tags",
                            "https://github.com/southernadd-cmyk/" + name + ".git", str(root)],
                           check=True, timeout=180)
            sha = subprocess.check_output(["git", "-C", str(root), "rev-parse", "HEAD"], text=True).strip()
            if name in expected and sha != expected[name]:
                subprocess.run(['git', '-C', str(root), 'fetch', '--depth=1', 'origin', expected[name]], check=True, timeout=180)
                subprocess.run(['git', '-C', str(root), 'checkout', '--detach', expected[name]], check=True, timeout=60)
                sha = subprocess.check_output(['git', '-C', str(root), 'rev-parse', 'HEAD'], text=True).strip()
                if sha != expected[name]:
                    raise RuntimeError('Unexpected source revision: ' + name)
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
                if p.suffix.lower() not in EXT or (SKIP.intersection(p.parts) and not (name == 'wrestler' and rel.startswith('assets/js/')) ):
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
                source_text = f.read_text(encoding='utf-8', errors='replace')
                counts.update(w.lower().replace('’', "'") for w in WORDS.findall(source_text))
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
                    if p.suffix.lower() in {'.js', '.mjs', '.ts', '.tsx', '.jsx', '.html'}:
                        data = json.loads(subprocess.check_output(['node', 'scripts/inventory-game-speech.mjs'], input=json.dumps({'path': rel, 'text': source_text}), text=True, timeout=60))
                        records.append({'path': rel, **data})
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
                        records.append({'path': rel, 'entries': [], 'parseErrors': [], 'unprocessed': 'HTML content not parsed in this stage'})
                files += 1
            if not files or not counts:
                raise RuntimeError("No source vocabulary: " + name)
            selected = {w for w, _ in sorted(counts.items(), key=lambda x: (-x[1], x[0]))[:12000]}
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
                inventory.append({'game': name, 'revision': sha, 'files': files, 'excluded': dict(excluded), 'records': records})
    if audit:
        pathlib.Path('hub-audit').mkdir(exist_ok=True)
        pathlib.Path('hub-audit/game-speech-source-inventory.json').write_text(json.dumps(inventory, ensure_ascii=False), encoding='utf-8')
    return result
