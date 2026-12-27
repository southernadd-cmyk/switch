"""Split the standalone garage into ordered local scripts for index.html."""
from pathlib import Path
import re

html = Path("Scrapzilla-Garage-v2.html").read_text()
scripts = re.findall(r'<script>(.*?)</script>', html, re.S)
assert len(scripts)==62
folder = Path('runtime')
folder.mkdir(exist_ok=True)
chunks = []
for script in scripts:
    if not chunks or sum(map(len,chunks[-1])) + len(script) > 1450000:
        chunks.append([])
    chunks[-1].append(script)
# Preserve the exact JS statement order and delimiters.
tags=[]
for i,chunk in enumerate(chunks):
    path=folder / f'garage-{i:02}.js'
    path.write_text(';\n'.join(chunk))
    tags.append(f'<script src="{path.as_posix()}"></script>')
page=html[:html.index('<script>')]+ '\n'.join(tags)+html[html.rindex('</script>')+9:]
Path('index.html').write_text(page)
assert ';\n'.join(scripts)==';\n'.join(Path(p).read_text() for p in re.findall('src="(runtime/[^"]+)"',page))
