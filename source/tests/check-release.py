"""Check a built game without browser or third-party Python packages.
Optional --fonts uses fontTools to audit the saved fonts against current text.
"""
import argparse
import hashlib
from html.parser import HTMLParser
from pathlib import Path
import re
import struct
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
p = argparse.ArgumentParser(description=__doc__)
p.add_argument('--dist', type=Path, default=ROOT / 'dist-swallow')
p.add_argument('--fonts', action='store_true')
args = p.parse_args()
dist = args.dist.resolve()
errors = []
checked = set()

def require(path):
    if not path.is_file() or not path.stat().st_size:
        errors.append('missing or empty: ' + str(path))
        return False
    return True

def reference(base, raw):
    url = urlsplit(raw)
    if url.scheme or url.netloc or not url.path:
        return
    path = (dist / unquote(url.path.lstrip('/'))) if url.path.startswith('/') else (base.parent / unquote(url.path))
    path = path.resolve()
    if not path.is_relative_to(dist):
        errors.append('reference outside build: ' + str(path))
    elif path not in checked:
        checked.add(path)
        require(path)

class References(HTMLParser):
    def __init__(self, file):
        super().__init__()
        self.file = file
    def handle_starttag(self, tag, attrs):
        for key, val in attrs:
            if key in ('src', 'href') and val:
                reference(self.file, val)

def digest(path):
    return hashlib.sha256(path.read_bytes()).digest()

for name in ('index.html', 'en/index.html', 'NOTICES.html'):
    file = dist / name
    if require(file):
        text = file.read_text(encoding='utf-8')
        References(file).feed(text)
        for val in re.findall(r'url\([\s\'"]*([^\s)\'"]+)', text):
            reference(file, val)
        if name == 'NOTICES.html':
            for label in ('three.js', 'Ultra Elements', 'Noto Sans KR', 'Kenney Car Kit', 'Kenney Coaster Kit', 'Kenney Nature Kit', 'KayKit City Builder', 'Quaternius Farm Buildings'):
                if label not in text:
                    errors.append('notice missing: ' + label)

for css in list((dist / 'assets').glob('*.css')) + list((dist / 'en/assets').glob('*.css')):
    for val in re.findall(r'url\([\s\'"]*([^\s)\'"]+)', css.read_text()):
        reference(css, val)

for name, candidates in (
    ('noto-sans-kr-swallow-700.woff2', list((dist / 'assets').glob('noto-sans-kr-swallow-700-*.woff2'))),
    ('noto-sans-kr-notices-700.woff2', [dist / 'notices-font.woff2']),
):
    source = ROOT / 'swallow/fonts' / name
    if require(source) and not any(c.is_file() and digest(c) == digest(source) for c in candidates):
        errors.append('saved font not copied exactly: ' + name)

# Verify source-model completeness and any external GLB texture/buffer paths.
models = list((ROOT / 'swallow/models').rglob('*.glb'))
if not models:
    errors.append('source model inventory is empty')
import json
for original in models:
    file = dist / original.relative_to(ROOT / 'swallow')
    if not require(file):
        continue
    data = file.read_bytes()
    try:
        magic, version, length = struct.unpack_from('<4sII', data)
        chunk_len, chunk_type = struct.unpack_from('<II', data, 12)
        if magic != b'glTF' or version != 2 or length != len(data) or chunk_type != 0x4e4f534a:
            raise ValueError('invalid GLB header')
        doc = json.loads(data[20:20 + chunk_len])
        for row in doc.get('images', []) + doc.get('buffers', []):
            if 'uri' in row:
                reference(file, row['uri'])
    except (ValueError, struct.error) as exc:
        errors.append(str(file) + ': ' + str(exc))

if args.fonts:
    try:
        from fontTools.ttLib import TTFont
    except ImportError:
        raise SystemExit('--fonts requires fonttools and brotli; normal build/check does not')
    game = (ROOT / 'swallow/index.html').read_text() + ''.join(p.read_text() for p in (ROOT / 'swallow').glob('*.js'))
    notice = (dist / 'NOTICES.html').read_text()
    class Text(HTMLParser):
        def __init__(self):
            super().__init__(); self.parts = []
        def handle_data(self, value):
            self.parts.append(value)
    parser = Text(); parser.feed(notice)
    for name, text in (('noto-sans-kr-swallow-700.woff2', game), ('noto-sans-kr-notices-700.woff2', ''.join(parser.parts))):
        with TTFont(ROOT / 'swallow/fonts' / name) as font:
            cmap = set().union(*(table.cmap.keys() for table in font['cmap'].tables))
        # Korean syllables and jamo only. JS source includes symbols never shown as UI.
        needed = {ord(c) for c in text if 0xac00 <= ord(c) <= 0xd7a3 or 0x1100 <= ord(c) <= 0x11ff or 0x3130 <= ord(c) <= 0x318f}
        missing = needed - cmap
        print(name + ': Korean missing=' + str(len(missing)))
        if missing:
            errors.append(name + ': missing ' + ''.join(map(chr, sorted(missing))))

for error in errors:
    print('FAIL ' + error)
print('release check: models=' + str(len(models)) + ', local references=' + str(len(checked)) + ', errors=' + str(len(errors)))
raise SystemExit(bool(errors))
