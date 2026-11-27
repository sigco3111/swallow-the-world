# 삼켜라, 세상 끝까지

낮은 회오리를 움직여 물체를 삼키고 커지는 쿼터뷰 게임입니다. 90초 안에 구멍 지름 8m를 만들면 성공합니다. 브라우저에서 바로 실행되며 WebGL2가 필요합니다.

- 조작: 화면을 끌어 이동(모바일), 방향키 또는 WASD(PC)
- 규칙: 구멍보다 충분히 작은 물체만 빨려들고, 큰 물체는 밀려납니다. 연속으로 먹으면 점수 배수가 올라갑니다.
- 모드: 기본(90초, 지름 8m), 속전속결(60초, 6m), 마라톤(150초, 12m), 세상 삼키기(180초, 16m, 성장 x1.3), 오늘의 도전(시간, 목표, 규칙 변형이 날짜로 정해짐).
- 아이템: 금빛 구슬은 삼키면 +5초, 빨간 가시 폭탄은 삼키면 구멍이 줄어듭니다(커지지는 않음, 노란 고리가 있는 2개는 좌우 또는 앞뒤로 움직임, 흰 고리가 커지면 약 2초 뒤 새 폭탄이 떨어져 약 10초 남음), 보라 보석은 삼키면 +250점(점수 배수 적용), 하늘색 고리 자석은 6초간 작은 물체(폭탄 제외)를 멀리서 끌어당깁니다.
- 기록: 이 기기의 브라우저(localStorage)에만 저장됩니다. 최근 200판, 평생 누적(경험치, 레벨)은 따로 보관합니다. 서버로 보내지 않습니다.
- 오늘의 도전 날짜 기준: 이 기기의 현지 날짜입니다. 자정이 지나면 바뀌고, 기기마다 시간대가 다르면 같은 순간에 다른 날의 도전이 나올 수 있습니다. 하루의 규칙이 바뀌면 규칙 버전(RV, 현재 8)을 올려 이전 기록과 섞이지 않게 합니다. 날짜마다 달라지는 것은 시간, 목표, 규칙 변형, 구슬, 폭탄, 보석, 자석 24개의 위치뿐이고 도시는 그대로입니다.
- 지도: 공원 두 모서리에 주차장(자동차 6대)과 작업장(쓰레기통과 물탱크 6개)이 있어 중간 성장 단계의 먹을거리입니다. 구슬, 폭탄, 보석, 자석은 이 구역을 피해 놓입니다.
- 후반 먹이: 공원 안쪽에 큰 건물 4채(지름 약 9m 이상일 때 삼킬 수 있음)가 있어, 모든 물체를 삼켰을 때의 이론상 지름 상한이 올라갑니다(성장 x1.3 기준 18.7m에서 21.2m, 스크립트 계산).
- 상태: 2단계 확장 개발 중입니다. 실기기 성능, 작은 화면 배치, 사람 기준 난이도는 아직 검증하지 않았습니다. 이전 버전의 오류로 일부 시간 기록은 복원할 수 없어 "저장된 최근 기록 기준"으로 표시합니다.

## 폴더

- 저장소 루트의 `index.html`, `assets/`, `NOTICES.html`: 빌드 결과입니다. GitHub Pages가 이 루트를 그대로 서비스합니다.
- `source/`: 수정 가능한 소스입니다. 게임 코드는 `source/swallow/`(`game.js`, `main.js`, `index.html`), 회오리 효과 라이브러리는 [elements-ko](https://github.com/sigco3111/elements-ko)(MIT, 안에 Ultra Elements)를 가져온 것입니다.

## 빌드

```
cd source
npm ci
npm run build:swallow          # source/dist-swallow 에 결과 생성
python3 swallow/make_notices.py  # dist-swallow/NOTICES.html 생성
```

결과(`dist-swallow`의 내용)와 `.nojekyll`을 저장소 루트에 복사해 올립니다. 개발 중 확인은 `npm run dev:swallow`.

한글 글꼴은 Noto Sans KR 굵기 700에서 이 화면에 쓰는 글자만 뽑아 넣었습니다(`source/swallow/fonts/`). 화면 문구를 바꾸면 `source/swallow/make_font.sh NotoSansKR.ttf`로 글꼴을 다시 뽑아야 새 글자가 보입니다(글자 목록은 index.html, main.js, game.js에서 자동으로 모읍니다).

## 서드파티 고지와 수정 사항

- elements-ko, Ultra Elements, three.js, Noto Sans KR의 라이선스 전문은 게임 화면 우하단 "오픈소스 고지"(`NOTICES.html`)와 `source/LICENSE`, `source/lib/ultra-elements/`, `source/swallow/fonts/OFL-noto-sans-kr.txt`에 있습니다.
- 라이브러리 수정(2곳): (1) `source/lib/ultra-elements/src/spells/wind.js` 의 `placeCyclone` 에 `follow` 훅을 추가해 회오리 바닥이 구멍을 따라가게 했습니다. (2) `source/lib/ultra-elements/src/vfx/FxTarget.js` 합성 셰이더의 void-collapse 음영 블록을 꺼 두었습니다(소프트웨어 GL 렌더에서 화면 전체가 보라색이 되는 문제). 둘 다 `Patch(demo)` 주석으로 표시되어 있습니다. 이 블록이 실제 GPU에서도 문제인지는 확인하지 못했습니다.
- 게임 코드 자체의 라이선스는 아직 정하지 않았습니다.
