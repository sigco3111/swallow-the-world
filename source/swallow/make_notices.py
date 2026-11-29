"""Writes NOTICES.html (full third-party license texts) next to the built game.
Runs automatically at the end of `npm run build:swallow`.
Use --rebuild-font only when intentionally rebuilding the bundled notice font.
"""
import html
import subprocess, shutil, sys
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
parts.extend([
 ("KayKit City Builder Bits 1.0 (CC0), Kay Lousberg", open('swallow/licenses/kaykit-city-builder.txt').read()),
 ("Kenney Car Kit 1.4 (CC0)", open('swallow/licenses/kenney-car-kit.txt').read()),
 ("Kenney Coaster Kit 1.0 (CC0)", open('swallow/licenses/kenney-coaster-kit.txt').read()),
 ("KayKit Space Base Bits 1.0 (CC0)", open("swallow/licenses/kaykit-space-base.txt").read()),
 ("Cube World people and KayKit solar panel source record", open("swallow/licenses/people-solar-source.txt").read()),
 ("Municipal Snowplough Truck by Polyfork (CC BY 4.0), attribution and changes", open("swallow/licenses/polyfork-snowplow-source.txt").read()),
 ("Creative Commons Attribution 4.0 International legal code", open("swallow/licenses/cc-by-4.0.txt").read()),
 ("Kenney Racing Kit (archive 2.0, CC0)", open("swallow/licenses/kenney-racing-kit.txt").read()),
 ("Racing pylon source record", open("swallow/licenses/racing-source.txt").read()),
 ("Kenney City Kit Industrial 2.0 (CC0)", open("swallow/licenses/kenney-industrial.txt").read()),
 ("Industrial tank source record", open("swallow/licenses/industrial-source.txt").read()),
 ("Kenney Holiday Kit (archive 2.0, CC0)", open("swallow/licenses/kenney-holiday-kit.txt").read()),
 ("Holiday model source record", open("swallow/licenses/holiday-source.txt").read()),
 ("Kenney Space Kit 2.0 (CC0)", open("swallow/licenses/kenney-space-kit.txt").read()),
 ("Kenney Survival Kit 2.0 (CC0)", open("swallow/licenses/kenney-survival-kit.txt").read()),
 ("Facility and prop asset source record", open("swallow/licenses/kenney-replacements-source.txt").read()),
 ("Kenney Nature Kit 2.1 (CC0)", open('swallow/licenses/kenney-nature-kit.txt').read()),
 ("Quaternius Farm Buildings Pack (CC0), source record, not an original pack license", open('swallow/licenses/quaternius-farm-source.txt').read() + "\nPublisher license checked at https://quaternius.com/packs/farmbuildings.html on 2026-11-28. The page links CC0 1.0. The repacked archive contains a collector source record, not an original license file."),
 ("Quaternius Cube World Kit (CC0), Dog/Sheep/Chicken source record", open("swallow/licenses/quaternius-cube-world-source.txt").read()),
 ("이 게임에서 만든 그림과 물체", "등장인물 4명의 웹툰풍 초상화와 12개 장소의 장 선택 일러스트는 이 게임을 위해 생성했습니다. 장소 일러스트는 실제 플레이 화면이 아닙니다. 아직 외부 에셋으로 바꾸지 않은 후반 작업 구역의 물체, 바닥 무늬와 마법진은 게임 코드로 만들었습니다. 로켓·안테나·탐사차·화물선·우주 작업대·운석·발사 구조물은 Kenney Space Kit, 나무 상자·작업대·장작·이정표·천막·드럼통은 Kenney Survival Kit의 모델을 사용합니다. 사람·외곽 작업자와 강아지·양·닭은 Quaternius Cube World Kit의 모델입니다. 눈 마을 제설차는 Polyfork의 CC BY 4.0 모델입니다. 주차장 안전콘은 Kenney Racing Kit의 모델입니다. 사막 외곽과 주유소의 저장탱크는 Kenney City Kit Industrial의 모델입니다. 태양광 패널·사막 펌프의 패널 부분과 사막 시추기는 KayKit Space Base Bits의 모델입니다. 눈사람·눈 덮인 전나무·썰매·눈 마을 통나무집은 Kenney Holiday Kit의 모델입니다. 생활동작용 운반상자는 KayKit City Builder Bits의 상자 모델입니다. 점검판·망원경·깃발은 게임 코드로 만들었습니다. 외부 게임의 그림이나 복셀 물체를 복사하지 않았습니다."),
])
body = ''.join('<h2>%s</h2><pre>%s</pre>' % (html.escape(a), html.escape('\n'.join(line.rstrip() for line in b.splitlines()))) for a, b in parts)
# Build a separate, complete subset for these Korean notice labels when the source TTF is available.
font='swallow/fonts/noto-sans-kr-notices-700.woff2'
if '--rebuild-font' in sys.argv:
    open('/tmp/swallow-notice-glyphs.txt','w').write('오픈소스 고지'+''.join(a+b for a,b in parts))
    subprocess.run(['fonttools','varLib.instancer','/downloads/ast/NotoSansKR.ttf','wght=700','-o','/tmp/swallow-notices-700.ttf'],check=True,stdout=subprocess.PIPE)
    subprocess.run(['pyftsubset','/tmp/swallow-notices-700.ttf','--text-file=/tmp/swallow-notice-glyphs.txt','--flavor=woff2','--output-file='+font],check=True)
shutil.copyfile(font,'dist-swallow/notices-font.woff2')
open('dist-swallow/NOTICES.html', 'w').write('<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>오픈소스 고지</title><style>@font-face{font-family:NoticeKR;src:url(notices-font.woff2) format("woff2");font-weight:700}body{overflow-wrap:anywhere;word-break:break-word;font-family:NoticeKR,system-ui,"Noto Sans KR","Malgun Gothic",sans-serif;max-width:760px;margin:0 auto;padding:16px;line-height:1.5}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px;background:#f3f3f3;padding:10px;border-radius:8px}</style></head><body><h1>오픈소스 고지</h1>' + body + '</body></html>')
