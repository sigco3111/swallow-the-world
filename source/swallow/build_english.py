"""Generate a separate English entry from the maintained Korean source.
No runtime text observers; both entries share the same origin and save keys.
"""
import json,re,shutil
from pathlib import Path
root=Path(__file__).resolve().parent
out=root.parent/'swallow-en'
if out.exists():shutil.rmtree(out)
out.mkdir()
rows=json.loads((root/'english.json').read_text())
translations={r['ko']:r['en'] for r in rows}
pat=re.compile(r'''(['"])(?:\\.|(?!\1).)*?\1''')
for p in root.glob('*.js'):
 def convert(m):
  text=m.group()[1:-1]
  if not re.search('[가-힣]',text):return m.group()
  if text not in translations:raise ValueError('Missing English: '+p.name+': '+text)
  return json.dumps(translations[text],ensure_ascii=False)
 text=pat.sub(convert,p.read_text())
 text=text.replace("'./models/","'../models/").replace('"./models/','"../models/')
 (out/p.name).write_text(text)
html=(root/'index.html').read_text()
ht=json.loads((root/'english-html.json').read_text())
for ko,en in sorted(ht.items(),key=lambda a:-len(a[0])):html=html.replace(ko,en)
html=html.replace('<html lang="ko"','<html lang="en"').replace('href="./NOTICES.html"','href="../NOTICES.html"')
html=html.replace('href="./en/index.html?lang=en"','href="./index.html?lang=en"').replace('href="./index.html?lang=ko"','href="../index.html?lang=ko"')
html=html.replace('낮은 회오리를 움직여 물체를 삼키고 커지는 쿼터뷰 게임. 제한 시간 안에 목표 지름을 만드세요.','A quarter-view swallowing game. Grow from tiny whirlwind to city-sized storm, recover the stars across 12 chapters, and keep going with carried bonuses.')
(out/'index.html').write_text(html)
shutil.copyfile(root/'model-bounds.json',out/'model-bounds.json')
for name in ['fonts','portraits','scenes','thumbs']:(out/name).symlink_to(root/name,target_is_directory=True)
(out/'portrait-popo.png').symlink_to(root/'portrait-popo.png')
print('English entry generated:',len(translations),'JS strings,',len(ht),'HTML strings')
