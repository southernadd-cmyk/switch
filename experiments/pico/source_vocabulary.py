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
WORDS = re.compile(r"\b[A-Za-z]{2,30}\b")

def collect():
    result = set()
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
            for rel in subprocess.check_output(["git", "-C", str(root), "ls-files", "-z"]).decode().split("\0"):
                p = pathlib.Path(rel)
                if not rel or p.suffix.lower() not in EXT or SKIP.intersection(p.parts):
                    continue
                if p.name in {"package-lock.json", "tsconfig.json"} or ".min." in p.name:
                    continue
                f = root / p
                if f.is_symlink() or not f.is_file() or f.stat().st_size > 2_000_000:
                    continue
                # Include identifiers as candidates; no game code is executed.
                counts.update(w.lower() for w in WORDS.findall(f.read_text(encoding="utf-8", errors="replace")))
                files += 1
            if not files or not counts:
                raise RuntimeError("No source vocabulary: " + name)
            selected = {w for w, _ in sorted(counts.items(), key=lambda x: (-x[1], x[0]))[:12000]}
            result.update(selected)
            print(f"Game vocabulary {name} {sha}: {files} files, {len(selected)}/{len(counts)} candidate words", flush=True)
    return result
