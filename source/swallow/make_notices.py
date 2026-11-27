"""Writes NOTICES.html (full third-party license texts) next to the built game.
Run from the source/ folder after `npm ci && npm run build:swallow`:  python3 swallow/make_notices.py
"""
import html
R = './'
parts = [
 ("elements-ko (MIT) https://github.com/sigco3111/elements-ko  LICENSE", open(R + 'LICENSE').read()),
 ("Ultra Elements (MIT) LICENSE", open(R + 'lib/ultra-elements/LICENSE').read()),
 ("Ultra Elements THIRD_PARTY_NOTICES.md", open(R + 'lib/ultra-elements/THIRD_PARTY_NOTICES.md').read()),
 ("three.js (MIT) LICENSE", open(R + 'node_modules/three/LICENSE').read()),
 ("Noto Sans KR (SIL Open Font License 1.1), subset used in the game page", open(R + 'swallow/fonts/OFL-noto-sans-kr.txt').read()),
 ("이 게임에서 바꾼 부분 / Changes made to elements-ko",
  "elements-ko 라이브러리를 이 게임용으로 고쳤습니다: (1) lib/ultra-elements/src/spells/wind.js 의 placeCyclone 에 follow 훅 추가(회오리 바닥이 구멍을 따라감), "
  "(2) lib/ultra-elements/src/vfx/FxTarget.js 합성 셰이더의 void-collapse 음영 블록을 꺼 둠(이 렌더에서 화면 전체가 보라색이 되는 문제). "
  "게임 코드(swallow/game.js, swallow/main.js, swallow/index.html)는 이 저장소에서 새로 만들었습니다."),
]
body = ''.join('<h2>%s</h2><pre>%s</pre>' % (html.escape(a), html.escape(b)) for a, b in parts)
open('dist-swallow/NOTICES.html', 'w').write('<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>오픈소스 고지</title><style>body{font-family:system-ui,"Noto Sans KR","Malgun Gothic",sans-serif;max-width:760px;margin:0 auto;padding:16px;line-height:1.5}pre{white-space:pre-wrap;font-size:12px;background:#f3f3f3;padding:10px;border-radius:8px}</style></head><body><h1>오픈소스 고지</h1>' + body + '</body></html>')
