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

# The Office's actual identity generator uses three bounded literal arrays.
# Keep their rare names regardless of the frequency cutoff. Never execute source.
def office_identity_values(source):
    values = []
    for name in ("BRITISH_PEOPLE", "BRITISH_HISTORIC_GROUPS", "BRITISH_HOMAGE_STABLES"):
        match = re.search(r"const\s+" + name + r"\s*=\s*Object\.freeze\(\[(.*?)\]\)", source, re.S)
        if not match:
            raise RuntimeError("Missing Office identity pool: " + name)
        pool = re.findall(r"'([^'\n]+)'", match.group(1))
        if not pool:
            raise RuntimeError("Empty Office identity pool: " + name)
        values.extend(pool)
    return values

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
            files = 0
            records = []
            excluded = collections.Counter()
            for rel in subprocess.check_output(["git", "-C", str(root), "ls-files", "-z"]).decode().split("\0"):
                p = pathlib.Path(rel)
                if not rel:
                    continue
                if p.suffix.lower() not in EXT or SKIP.intersection(p.parts):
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
            if name == "wrestler":
                identities = office_identity_values((root / "assets/js/career.js").read_text(encoding="utf-8"))
                identity_words = {w.lower().replace('’', "'") for value in identities for w in WORDS.findall(value)}
                selected.update(identity_words)
                print(f"Office identity vocabulary: {len(identities)} values, {len(identity_words)} words", flush=True)
                if audit:
                    pathlib.Path('hub-audit').mkdir(exist_ok=True)
                    pathlib.Path('hub-audit/office-identity-values.json').write_text(json.dumps(identities, ensure_ascii=False), encoding='utf-8')
            result.update(selected)
            print(f"Game vocabulary {name} {sha}: {files} files, {len(selected)}/{len(counts)} candidate words", flush=True)
            if audit:
                inventory.append({'game': name, 'revision': sha, 'files': files, 'excluded': dict(excluded), 'records': records})
    if audit:
        pathlib.Path('hub-audit').mkdir(exist_ok=True)
        pathlib.Path('hub-audit/game-speech-source-inventory.json').write_text(json.dumps(inventory, ensure_ascii=False), encoding='utf-8')
    return result
