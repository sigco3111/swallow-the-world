#!/bin/sh
# Rebuild the bundled Korean font from every character used in the page text.
# Needs Noto Sans KR variable TTF (OFL) as $1 and fonttools (pip install fonttools brotli).
set -e
SRC=${1:-NotoSansKR.ttf}
cd "$(dirname "$0")"
python3 - <<'PY'
import re,io,glob
t=''.join(open(f,encoding='utf-8').read() for f in ['index.html']+glob.glob('*.js'))
chars=sorted(set(c for c in t if ord(c)>=0x20 and ord(c)!=0x7f)|set(map(chr,range(0x20,0x7f)))|set('·×°…'))
open('fonts/glyphs.txt','w',encoding='utf-8').write(''.join(chars))
PY
fonttools varLib.instancer "$SRC" wght=700 -o /tmp/nsk700.ttf
pyftsubset /tmp/nsk700.ttf --text-file=fonts/glyphs.txt --flavor=woff2 --layout-features='*' --output-file=fonts/noto-sans-kr-swallow-700.woff2
