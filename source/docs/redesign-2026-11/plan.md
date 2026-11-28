# 리뉴얼 구성안 (2026-11-28, 사용자 13:30 요청 4항목)

상태: 시안 사용자 피드백 대기. 승인 가정 금지. 신규 4항목은 구현 0%/검증 0%에서 추적.

## 1. UI: "완구 상자(toybox)" 방향
- 종이 바탕 #f6efe2, 잉크 #2b2a26 테두리 2.5px, 하드 섀도(단색 오프셋), 둥근 카드. 그라데이션/글래스/글로우 금지.
- 시안 렌더: ui-mock.html (390x844 2화면: 메인 메뉴, 이야기 12장).

## 2. 12장 독립 맵 (지형·도로망·중심 구조·전용 오브젝트 모두 별도, 변형 맵 없음)
1 동네 공원 / 2 중앙 광장 / 3 주차장 단지 / 4 시가지 / 5 항구 창고 / 6 공사 현장 / 7 놀이공원 / 8 숲 마을 / 9 사막 주유소 / 10 농장 / 11 설산 마을 / 12 우주 기지
- 상세(중심 구조·전용 오브젝트)는 메인 보고 13:36 메시지 참조. 에셋: 사용자 에셋 카탈로그 CC0 팩(KayKit Space Base/Forest/Holiday, Kenney Fantasy Town/Castle/Car Kit/Nature, Quaternius Farm Animals/Posed Humans/Animal Pack Vol.2). Adventurers·Space Base는 다운로드+렌더 확인 완료, 나머지는 HTTP 206 확인.

## 3. 캐릭터 일러스트 + 대사
- 해설 캐릭터 '구멍지기 마법사 포포'(KayKit Adventurers Mage 버스트 렌더, th_char.png). 조연 2~3인(Knight/Barbarian/Rogue) 추가 렌더 예정.
- 대사: 장 시작/별 획득/실패 시 말풍선 오버레이, 장당 2~4개, 데이터 테이블 분리.

## 4. 생활 동선
- 차량: 도로 경로 주행+신호 대기. 보행자: 보도 왕복, 구멍 접근 시 도망. 동물: 맵별 서식.
- 애니메이션 에셋 후보: Posed Humans, Farm Animals, Animal Pack Vol.2, Procedural Animals(three.js 코드, 사용자 자산).
