# DEVELOPMENT_LOG

## 2026-12-27 (2차) — 「슬라임 연대기」 문제점 수정·개선 요청(1~8절) 반영 · 라이브 재배포

### 요청 (꼬룸 문서 `12월 > 27일` 탭)
하율 님이 올린 『슬라임 연대기 — 기존 게임 문제점 수정 및 개선 요청』 8절:
① BASIC 막대기 무료 지급·자동 장착, ② 세이브 보호 확인창, ③ 메인 퀘스트 순서 오류 수정, ④ 지역 1 메인 퀘스트 흐름 개편, ⑤(2절) 킹 슬라임 2페이즈 개별 HP 바 + 블랙 레드 분열 진행, ⑥ 레드·블랙 레드·분열체 정사각형 도트, ⑦ 빛나는 전리품 1개→강화석 10개 교환·분열 보상 지연 지급, ⑧ 기존 시스템 유지 + 7절 12항목 실전 검증.

### 수정 파일
- `js/config.js` — `SHINY_EXCHANGE_INPUT:1` · `SHINY_EXCHANGE_STONES:10`(기존 `SHINY_EXCHANGE_COUNT:10` 삭제), `MAIN_QUESTS` 개편(2단계 = 1-1/1-2/1-3 탐사 3/3, `explore` 목록), 문구 정리.
- `js/engine.js` —
  - `newGame()`: BASIC 막대기 1개 지급·자동 장착, `flags.starterStick=true`. `loadGame()`: 막대기 지급 이전 예전 세이브에 막대기 1개 지급·장착(호환) · `main` 재계산.
  - 메인 퀘스트: `isMainGoalMet` / `autoAdvanceMain` / `completeMain` 순서 엄격 유지 + 달성 기록(`flags.visited`·`flags.kingSlain`·`flags.pathOpen`) 기반 자동 연속 진행. `enterMap`·`kingDefeated`·`checkSealedGate`·`loadGame`에서 호출. 기존 `mq2`(그린 5마리) 카운터 제거.
  - 분열 보상 지연: `killMonster()`는 분열 시 `r.rewarded=false`만 두고, `killShard()` 마지막 분열체 처치 시 `grantKillRewards()` 1회(EXP·점액·5% 빛나는 판정·처치 통계·퀘스트 카운트) + 리스폰 타이머 시작. `rewarded` 세이브 저장. 분열체 배치 오프셋 `SHARD_OFFSETS=[-24,-8,8,24]`(간격 16px).
  - `exchangeShiny()`: 빛나는 전리품 1개 소모 → 해당 계열 강화석 10개 지급(10개 소모 버그 수정).
  - `SIZES.red/b_red` 20×20/22×22, `b_shard` 10×10(히트박스도 정사각형 비주얼과 일치).
- `js/ui.js` — 새 모험 시작 확인 모달(`confirmNewGame`/`doNewGame`), 2페이즈 보스 UI 갱신(`#boss-phase2` 3종 개별 HP 바·수치·완료 표시 + `#boss-red-sub` 분열체 처치/남은 수), 개편 메인 퀘스트 진행 문구, 빛나는 전리품 교환 UI(1개→10개).
- `js/art.js` — `drawSquareSlime()` 신규(레드 20×20·블랙 레드 22×22, 사각 뿔·분노 눈·windup 경고·attack 잔상에도 정사각형 유지), `drawShard()` 작은 정사각형 10×10 재작성(적색/검보라 계열). 다른 몬스터(그린·옐로우·블랙 그린/옐로우)는 기존 `drawBlob` 그대로.
- `js/world.js` — 대장장이 대사 “빛나는 전리품 1개 → 강화석 10개”.
- `index.html` · `css/style.css` — `#boss-bar` 2페이즈 마크업(`#boss-track`/`#boss-hp-text`/`#boss-phase2`/`#boss-red-sub`), 모바일 보스 바를 HUD 아래로 배치(겹침 제거), 캐시 무효화 `?v=20261227b`(CSS + JS 8개).
- 문서: `README.md`, `docs/GAME_DESIGN.md`, `docs/TECHNICAL_ARCHITECTURE.md`, `docs/ART_GUIDE.md`, `docs/DEVELOPMENT_LOG.md`.
- 테스트: `tests/test_fix_20261227.py` 신규(68항목 + 7절 체크리스트 12항목), `tests/test_full.py` 신규 사양 반영(116항목), `tests/test_mobile.py` 13항목, `tests/test_live.py` 재작성.

### 검증 결과 (로컬)
- `tests/verify_formulas.py`: **ALL PASS**
- `tests/test_fix_20261227.py` (PC 1280×720): **68 / 68 PASS** · 7절 체크리스트 **12 / 12 PASS** · 콘솔 에러 0 · 실패 요청 0
  - 설정 단위 검증(등급·교환 상수·공식·몬스터·스폰·리스폰) / ① 막대기 지급·장착·평타 15·스킬 30·상점 무제한 / ② 확인창 취소·확인·초기화 2단계·예전 세이브 호환 / ③④ 보스 선행 처치·길 선행 개방 기록 후 1-3 방문 시 메인 2→3→4 자동 연속 진행, 정상 순서 진행, 자유 이동 / ⑤ 2페이즈 3종 HP 바·즉시 갱신·블랙 레드 분열 0/4→4/4 / ⑥ 정사각형 실루엣 픽셀 검사(레드 22×22·windup·attack·블랙 레드 24×24·분열체 10×10·그린/옐로우 블롭 유지) / ⑦ 5% 드롭·1개→10개 교환(4계열)·10배 판매·교환/판매 택1·분열체 보상 지연(EXP 15·점액·5%·통계·서브 카운트·15초 타이머)·블랙 레드 동일 / 개체별 리스폰 위치·시간(그린 10·옐로우 12·레드 15·킹 300초) / 새로고침·이어하기(분열 도중 상태 포함) 유지.
- `tests/test_full.py`: **116 / 116 PASS** (콘솔 에러 0 · 실패 요청 0)
- `tests/test_mobile.py` (390×844): **13 / 13 PASS** (막대기 지급·보스 2P 바 HUD와 겹침 없음·분열 표시·확인창·콘솔 에러 0)

### 배포 · 라이브 검증
- 커밋 `0e85ce3` — `main`·`gh-pages` 동기화 푸시(`f119832..0e85ce3`). GitHub Pages 빌드 후 라이브 `index.html`에서 `?v=20261227b` 확인.
- `tests/test_live.py` 라이브 검증 **22 / 22 PASS** — HTTP 200 · 콘솔 에러 0 · 실패 요청 0 · 옛 명칭 0 · 캐시 쿼리 9개 · ① 막대기 지급·장착(ATK 15) · ② 평타 15/스킬 30 · ④ 메인 2 탐사 자동 완료 · ③⑦ 레드 분열 시점 보상 0 → 분열체 전멸 시 보상 1회 · ⑤ 2페이즈 3종 HP 바·블랙 레드 분열 진행 즉시 갱신 · ⑤ 1개→10개 교환 · ② 확인창 취소/이어하기 복구.
- 라이브: https://watashihayool.github.io/pixel-rpg-chronicle/
- 라이브 스크린샷: `/workspace/work/slime-rpg-shots/fix_live_01_title.png` … `fix_live_08_save_confirm.png`

## 2026-12-27 — 새 2D 슬라임 RPG 제작 · 기존 게임 완전 교체 배포

### 요청
하율 님이 꼬룸 문서 `12월 > 27일` 탭에 『2D 횡스크롤 RPG 게임 개요서 (기획안 v0.1)』과 함께 남긴 요청:

> "그냥 새롭게 만들어줘 / 기존에 있던 [이전 게임] 삭제하고 그 사이트에 내가 지금 보낸 내용대로 새로운 게임을 만들어서 넣어줘"

### 조치
1. 기존 저장소(`watashihayool/pixel-rpg-chronicle`)의 이전 게임 파일(`index.html`, `css/`, `js/` 9개, `docs/`, `README.md`, `server/`, `infra/`, `.env.example`)을 `git rm`으로 삭제.
2. 기획안 v0.1만으로 새 게임을 백지에서 제작:
   - `js/config.js` — 기획서 수치·공식 전부 + `PROVISIONAL`(미정 항목) 블록.
   - `js/world.js` — 초록샘 마을 / 1-1 초원 / 1-2 습지 / 1-3 붉은 둥지 / BOSS 왕의 영역, NPC 6명, 고정 스폰.
   - `js/art.js` · `js/render.js` — 480×270 `fillRect` 클린 도트 + 고해상도 한글 텍스트 레이어.
   - `js/audio.js` — Web Audio 칩튠 SFX/BGM.
   - `js/engine.js` — 물리·전투·몬스터 AI·분열·개별 리스폰·킹 2페이즈·퀘스트·상점·무한 강화·세이브.
   - `js/ui.js` · `js/main.js` · `index.html` · `css/style.css` — 타이틀/HUD/패널/터치.
3. 문서·테스트 정비: `README.md`, `docs/GAME_DESIGN.md`, `docs/TECHNICAL_ARCHITECTURE.md`, `docs/ART_GUIDE.md`, `tests/verify_formulas.py`, `tests/test_full.py`, `tests/test_mobile.py`.
4. `main`·`gh-pages` 브랜치 교체 푸시 → GitHub Pages `built` 확인 → 라이브 Playwright 검증.

### 검증 결과
- `tests/verify_formulas.py`: **ALL PASS** — 레벨 EXP 표(150…2295 / 누적 13,475), 레벨별 스탯 표(1~15), 강화 공격력 증가율(+1 10% … +10 550%), 추가 능력 증가율(+10 → 55%, 치명 10%→15.5%), 성공/실패/파괴 확률 표(+1~+10, +20), 강화석 소모량 표(COMMON~LEGEND, +1/+5/+10/+20), 몬스터·아이템 상수.
- `tests/test_full.py` (PC 1280×720): **106 / 106 PASS**
  - 타이틀·새 게임·이어하기·세이브 초기화, 옛 명칭 0건(HTML+CSS+JS), 콘솔 에러 0건, 실패 요청 0건.
  - 이동(D/← 64px/s) · 점프(실측 37.5px ≈ 2.5타일) · 점프 중 공격 · 좌클릭 평타 · 우클릭 스킬(200%·쿨다운) · 방향 판정.
  - 상점: 막대기 50G 구매·무제한·자동 장착(최종 ATK 15), 물약 15G·최대 3개·30% 회복.
  - 몬스터: 그린 근접(12−2=10) · 옐로우 가시(24−2=22) · 레드 돌진(40−2=38)·4분열(24HP)·전멸 후 15초 리스폰·보상 1회 · 맵 이탈 후 상태 유지 · 개별 리스폰 10초 · 빛나는 전리품 5%.
  - 킹 슬라임: 모션 순서 compress→leap→mark→fall→shock, 도약 120px, 착지 52−2=50(충격파 중복 없음), 충격파 30−2=28, 2페이즈 3종(300/250/450)+블랙레드 분열체(50HP), 완전 처치 100 EXP·칠흑빛 점액·300초 리스폰, 재등장 HP 1200.
  - 봉인된 길 개방(메인 4 완료)·지역 2 미개발 안내, 전리품 판매(점액 3G, 빛나는 30G=×10), 칠흑빛 점액 최소 1개 보호(3개→2개 판매 200G, 1개 유지), 빛나는 전리품 10개→일반 강화석 10개.
  - 강화: +1~+10 연속 성공(소모량 [1,2,2,2,2,2,3,3,4,4]), +10 ATK 550%(5→32.5, 최종 42.5), +11 실패 유지, +11 파괴 구간에서 무기 소멸·장착 해제·강화석 소모.
  - 추가 능력 로직: +10 강화 시 공속 0.4→0.62 · 치명 10→15.5% · 관통 20→31%, 치명타 1.5배(42.5→63.75), 화상 2.125/s·3초 종료.
  - 레벨업 표 전체(1~15)·최대 레벨 고정, 메인 퀘스트 4단계 자동 진행, 서브 퀘스트 4종 수령·보고·보상(30/45/35/60G).
  - 세이브/이어하기 복원, 세이브 초기화, 포탈 자유 이동(마을↔초원↔습지↔둥지↔보스 왕복).
- `tests/test_mobile.py` (390×844): **8 / 8 PASS** — 터치·독·HUD 겹침 없음, 터치 이동/공격/점프, 모달 화면 안, 콘솔 에러 0.
- 스크린샷 20여 장을 직접 눈으로 확인 (`/workspace/work/slime-rpg-shots/`).

### 배포 · 라이브 검증
- 커밋 `66b97a6` — `main`·`gh-pages` 모두 교체 푸시 (`920c43f..66b97a6`).
- GitHub Pages `built` 확인 후 라이브 Playwright 검증 **13 / 13 PASS**: HTTP 200 · 타이틀 「슬라임 연대기」 · 라이브 HTML+CSS+JS 옛 명칭 0건 · 새 게임(초록샘 마을 Lv.1 HP100) · 이동 · 좌클릭 평타(90→75) · 우클릭 스킬(75→45) · 보스방 킹 HP 1200 · 2페이즈 분열 · 전리품 상인 칠흑빛 보호 표시 · 콘솔 에러 0 · 실패 요청 0.
- 라이브: https://watashihayool.github.io/pixel-rpg-chronicle/
- 라이브 스크린샷: `/workspace/work/slime-rpg-shots/50_live_title.png`, `51_live_town.png`, `52_live_meadow.png`, `53_live_boss_p2.png`

---

## 2026-12-28 — 캐릭터·인벤토리·스킬 모션·소통창·로그인·디자인 1~18번 개선

### 근본 원인과 주요 수정
- **이동 시 캐릭터 사라짐**: `js/render.js` 의 플레이어 그리기 호출이 카메라 오프셋(`− camX`)을 빼지 않아, 카메라가 스크롤되는 순간(맵 중앙 이후) 월드 좌표에 그려져 화면 밖으로 밀려났다. → 화면 좌표(`P.x − camX`)로 수정. 피격 무적 깜빡임도 캐릭터 전체를 `return` 으로 숨기던 것을 항상 선명하게 그리며 반짝임 픽셀만 토글하도록 변경.
- **캐릭터 검은 배경**: `drawHeroBase`·`drawNpc` 가 실루엣 외곽선 대용으로 16×24 `#1c1a24` 사각형을 통째로 채우고 있었다. → 16×28 그리드 2~2.5등신 도트(둥근 계단형 머리·눈 하이라이트·볼터치·머리칼·스카프 펄럭임·벨트·부츠·팔다리 흔들림·점프/공격/스킬 포즈)로 전면 재작성하고 몸 실루엣 주변에만 1px 어두운 외곽선(`#2a2030`)을 둔다. NPC 6명도 같은 도트 톤으로 정리(레드·블랙 레드 정사각형은 유지).
- **인벤토리**: 보유 0개(`×0`) 숨김, 정사각형 슬롯(픽셀 아이콘 16×16 + 수량 배지 + 하단 한글 이름), 우클릭 `contextmenu` `preventDefault` 설명 툴팁(모바일은 탭/길게 누르기), 화면 안 위치 보정·Esc/바깥 클릭 닫기.
- **스킬 모션·타격감**: 평타는 팔·무기를 뻗는 포즈 + 호형(arc) 베기 궤적, 무기 스킬은 시전 준비(기 모으기)→큰 초승달 참격+전방 충격파. 타격 시 넉백(벽 경계 clamp)·흰색 피격 플래시·squash·히트스파크·굵은 데미지 숫자·가벼운 히트스톱(0.03~0.065초)·화면 흔들림. 몬스터 머리 위 HP 바 + 남은 HP 숫자 + 지연(ghost) 잔상 바.
- **디자인**: 바닥 잔디·흙 타일 결, 포탈 기둥 아치, 슬롯/모달/툴팁 정리, 보스 2페이즈 `블랙 옐로우` 한 줄 고정(`white-space: nowrap`, 이름 칸 6.4em), 데스크톱 HUD-보스바 겹침 제거(HUD 최대 폭 제한).
- **로그인·이름·멀티**: `js/net.js` — Firebase Auth(Google, 모든 계정) + RTDB(`rooms/slimeRpg_lobby/events/{chat,presence}`) 동적 import 어댑터. 계정별 세이브 키(`slime_rpg_save_v1_u_<uid>`) 분리, 게스트 병행·닉네임 저장. HUD `Lv.N 이름`, 캐릭터 머리 위 이름표(얇은 외곽선, 배경 박스 없음), 좌하단 소통창(접기/펼치기, 입력 중 A/D/Space 가드, Enter 전송, 말풍선, 시스템 안내). RTDB 권한 거부 시 로컬 채팅으로 폴백하고 상태를 `로컬 (권한 없음)` 으로 정직하게 표시.
- **메인 퀘스트 보상**: 1단계 일반 강화석 3개 / 2단계 80 G + 일반 5 + 정제 1 / 3단계 150 G + 정제 3 + 희귀 2 / 4단계 300 G + 영웅 2 + 전설 1. (기존 EXP·레벨 밸런스 표를 해치지 않도록 EXP 보상은 제외.)
- **내부 문구 제거**: 강화 공식·확률 식·`기획서 12절`·`임시 설정`·`PROVISIONAL`·`추후` 등 개발자용 문구를 플레이어 UI에서 전부 제거.
- **마을 회복**: 초록샘 마을에서 1초마다 최대 HP 5% 자동 회복(+N 팝업·회복 이펙트), 최대 HP 도달 시 중단, 사냥터·보스방 미적용.
- **추가 정리**: 좌하단 조작 키 안내 삭제, 우하단 정사각형 스킬 슬롯 2개(`좌클릭·평타` / `우클릭·무기 스킬`) + `conic-gradient` 시계형 쿨타임 오버레이 + 중앙 남은 초.

### 검증
- `tests/verify_formulas.py` ALL PASS
- `tests/test_fix_20261227.py` 68/68 PASS (7절 12항목 체크리스트 12/12 PASS)
- `tests/test_full.py` 116/116 PASS
- `tests/test_mobile.py` 13/13 PASS
- `tests/test_polish_20261228.py` 69/69 PASS (1~18번 신규 검증 + 모바일 390×844)
- `tests/test_live.py` 라이브 검증 (GitHub Pages) 결과는 `tests/report_live.json` 참조.

### 라이브 검증 (GitHub Pages)
- `tests/test_live.py`: **30 / 30 PASS** — HTTP 200 · `?v=20261228a` 10개 · 타이틀 로그인/게스트 UI · 새 게임(막대기·ATK 15) · 메인1 보상 강화석 3개 · 좌하단 키 안내 삭제 · 소통창/스킬 슬롯/HUD 이름 · 마을 회복(HP 50→55, 약 1초) · 평타 15피해·넉백(214→222) · 스킬 30피해 · 시계형 쿨타임(conic-gradient, 3.4초) · 인벤토리 x0 숨김·정사각형 슬롯·우클릭 툴팁 · 메인2 보상(+80G·일반5·정제1) · 레드 분열·보상 지연 · 보스 2페이즈 개별 HP 바·`블랙 옐로우` 한 줄 · 빛나는 전리품 1→10 교환 · 강화 UI 내부 문구 0건 · 채팅 입력 가드·Enter 전송 · Firebase SDK 로드/Auth 초기화 및 토큰 없는 RTDB 요청 거부 시 로컬 채팅 폴백 · 세이브 보호 확인창·이어하기 복구 · 콘솔 에러 0 · 실패 요청 0.
- **직접 플레이 점검(`work/slime-tests/playthrough.py`)**: 마을 NPC 6명 클릭 대화 → 서브 퀘스트 수령 → 포탈 도보 이동(마을↔초원↔습지↔둥지↔마을) → 그린 사냥/레드 4분열·분열체 처치 → 대장장이 교환·강화(+3 성공) → 인벤토리/툴팁 → 채팅 전송·focus 후 blur 이동 → 보스 2페이즈 처치 → 봉인된 길 개방 → 새로고침·이어하기까지 진행. 이 과정에서 찾아 고친 디테일:
  - 채팅창이 `#hud{pointer-events:none}`에 가려 클릭이 캔버스로 통과되던 문제(`#chat-panel`/`#skill-slots`에 pointer-events auto).
  - 강화 슬롯 쿨타임 숫자(`cd-text`)가 `display:block`으로 바뀌어 좌상단 배지와 겹치던 문제(flex 정렬 + 하단 패딩).
  - 시계형 쿨타임 밝아지는 방향을 12시 기준 시계 방향으로 수정.
  - 빛나는 전리품 교환 시 토스트가 두 번(엔진+UI) 뜨던 중복 제거.
  - 데스크톱 「대화」 버튼이 우하단 스킬 슬롯과 겹치던 문제(bottom 8.8em).
  - 보스전에서 긴 퀘스트 문구로 좌상단 HUD 폭이 커져 보스 바와 겹치던 문제(HUD 최대 폭 21.5em).
  - 분열체 HP 바 4개가 좁은 간격에서 겹치던 문제(바 폭 13px·남은 HP 숫자만 표시).
  - 채팅 전송 후 입력창 포커스가 남아 이동키가 막히던 문제(전송 후 blur).
  - 모바일에서 소통창이 하단 dock과 겹치던 문제(bottom 120px)와 모바일 배지·쿨타임 글자 크기 보정.
  - 말풍선이 뜬 동안 NPC 대화 힌트가 겹치던 문제(말풍선 표시 중 힌트 숨김).
  - 모달 스크롤 시 툴팁이 떨어져 남던 문제(스크롤 시 툴팁 닫기).
- **로그인 확인 범위**: 라이브(`watashihayool.github.io`)에서 「Google 로그인」 클릭 시 팝업이 `accounts.google.com` 로그인 화면까지 정상적으로 열림(승인 도메인·Google 제공업체 동작). 실제 계정 자격 증명 입력과 로그인 후 RTDB 쓰기(접속자/채팅)는 이번 검증에서 로그인을 완료하지 않아 **미검증**이며, 토큰 없는 요청은 규칙에 따라 `PERMISSION_DENIED` → 화면은 `로컬 (권한 없음)`으로 정직하게 폴백한다. (기존 12-16/12-21 도트 아레나에서 확인된 `rooms/$roomCode/events` 의 `auth != null` 읽기/쓰기 규칙을 그대로 사용.)

---

## 2026-12-28 (2차) — 맨손 무기 스킬 빈칸 · 강화석 5종 별 1~5 · m ≤ n 강화 · 강화석 합성/분해

### 사용자 요청 (12월 > 28일 탭, 13:54~13:58 KST)
- 맨손일 때 무기 스킬 그냥 빈칸으로.
- 강화석 5종류 · 별 1~5까지. 무기 별 수 m, 강화석 별 수 n 이면 m ≤ n 이면 강화 가능 — 지금 정제 강화석으로 일반 무기도 강화 가능해야 함.
- 일반 5개 → 정제 1개 합성 추가. 반대 방향(정제 → 일반)은 5개가 아니라 **2개**로(왕복 이득 방지). 게임 화면에 에너지 설정 같은 장황한 설명은 넣지 않음.

### 수정 파일
- `js/config.js`: `STONES[*].stars = 1..5`(일반 ★1 … 전설 ★5) · 설명 문구를 "별 N개 이하 무기" 기준으로 갱신. `weaponStars(def)`(BASIC은 표시 별 없음 0 유지, 강화 규칙상 m=1; COMMON 1 · UNCOMMON 2 · RARE 3 · EPIC 4 · LEGEND 5) · `canEnhanceWith(def, stone)` · `STONE_ORDER` · `STONE_RULES`(합성 5→1 · 분해 1→2).
- `js/engine.js`:
  - `skill()`: 맨손(무기 미장착)이면 토스트·효과음 없이 `false` — 발동·쿨타임 없음.
  - `enhanceWeapon(uid, stoneType)`: 강화석 직접 선택 + 엔진 검증(`n < m` → `star` 거부, 보유 부족 → `stones`). 선택 강화석만 필요 수량만큼 차감. 공격력/확률/파괴/소모량 공식 그대로.
  - `defaultEnhanceStone(w)` · `enhanceStonesFor(w)` · `enhanceCostFor(w)` 공개.
  - `synthesizeStone(key)`(5→1) · `decomposeStone(key)`(1→2) · `debug.giveWeapon(defId)`.
- `js/ui.js`:
  - 스킬 슬롯: 맨손이면 `#slot-skill`에 `empty` 클래스(빈칸 프레임 · 아이콘/배지/쿨타임 숨김 · 라벨 유지 · 클릭 무시), 재장착 시 즉시 복구·시계형 쿨타임.
  - 인벤토리 강화석 정사각형 슬롯에 별(`★`~`★★★★★`) 표시 + 툴팁에 별·"사용 가능: 별 N개 이하 무기".
  - 대장장이 강화 탭: `사용할 강화석` 5종 목록(아이콘·이름·별·보유/필요) 직접 선택, 보유 부족·별 부족은 비활성/흐림. 요약에 선택 강화석·확률·공격력 변화·필요 강화석.
  - `강화석 합성·분해` 탭 추가: 5종 행 + `합성 5개→1개` / `분해 1개→2개` 버튼(보유 부족 시 비활성, 일반은 합성만·전설은 분해만).
  - 빛나는 전리품 교환 결과에 별 표시.
- `css/style.css`: 빈 스킬 슬롯 프레임(`.skill-slot.empty`), 인벤토리 별(`.inv-stars`), 강화석 선택 목록(`.enh-stone*`), 합성·분해 목록(`.stone-row*`), `.m-tabs` 줄바꿈 허용.
- `index.html`: 캐시 쿼리 `?v=20261228b`.
- `tests/test_stone_unarmed_20261228.py`: 신규 44개 검증.
- `tests/test_live.py`: `?v=20261228b` + 라이브 신규 기능 검증 4개 추가.

### 검증
- `verify_formulas.py` ALL PASS · `test_fix_20261227.py` 68/68 · `test_full.py` 116/116 · `test_mobile.py` 13/13 · `test_polish_20261228.py` 69/69
- `test_stone_unarmed_20261228.py` **44/44 PASS** — 맨손 빈 슬롯(우클릭·슬롯 클릭·모바일 스킬 버튼 무발동) / 재장착 복구 / 인벤토리 별 5종 / 정제 ★2로 막대기(★1) 실제 강화 성공(+1, ATK 15→15.5) / m>n 비활성·거부 / 합성 5→1·분해 1→2·왕복 무이득 / 모바일 390×844 잘림·겹침 0.
- 스크린샷(`/workspace/work/slime-rpg-shots/`): `stone_unarmed_slot*.png`, `stone_inventory_stars.png`, `stone_inventory_tooltip.png`, `stone_enhance_select*.png`, `stone_enhance_m_gt_n_blocked.png`, `stone_combine_*.png`, `mobile_stone_*.png`.
- `tests/test_live.py` (GitHub Pages): **34 / 34 PASS** — HTTP 200 · `?v=20261228b` 10개 · 강화 UI 강화석 5종 별 표시 · 막대기(★1)+정제(★2) 실제 강화 성공(+1 · ATK 15→15.5) · 합성 5→1 · 분해 1→2 · 맨손 빈 스킬 슬롯 · 콘솔 에러 0 · 실패 요청 0. 라이브 커밋 `886e06f`.

---

## 2026-12-28 (3차) — 하단 dock 정리 · 물약 20G/무제한 · 단축키 슬롯 1·2·3 · 강화석 사용량 조정

### 사용자 요청 (12월 > 28일 탭, 14:14 KST)
- 하단 dock에서 물약·강화 버튼 없애기(강화는 대장장이 NPC로).
- 물약 개수 제한 없애고 20G로 인상.
- 인벤토리에서 단축키 등록(물약뿐 아니라 사용 불가 아이템도) → 중앙 하단 정사각형 슬롯 1·2·3 (좌상단 숫자 · 가운데 아이콘·이름 없음 · 우하단 x34 형식).
- 사용 가능 아이템이면 즉시 사용, 불가 아이템은 "사용할 수 있는 아이템이 아닙니다.", 보유 0개면 "보유한 아이템이 없습니다.". 채팅 입력 중 키 가드.
- 강화석 사용량을 1,2,3,4,5개(+6 이상은 완만한 거듭제곱 곡선)로 조정.

### 수정 파일
- `js/config.js`: `PROVISIONAL.POTION_PRICE: 20` · `PLAYER.potionMax: Infinity` · `POTION.max: Infinity` · `Enhance.stoneCost(n, C)` 새 공식(`n<=5 ? n : 5 + 1.5(n-5) + 0.15(n-5)²`, ceil 후 계수 C 곱) — 기본 무기 +1~+10 = 1,2,3,4,5,7,9,11,14,17.
- `js/engine.js`: `quickSlots: [null,null,null]` 상태(세이브 자동 저장·로드 검증) · `setQuickSlot` · `useQuickSlot` · `quickSlotCount` · `validQuickId` · `buyPotion` 개수 제한 제거 · 메인 퀘스트 보상 물약 상한 제거 · `debug.state().quickSlots`.
- `js/ui.js`: 하단 dock 물약/강화 버튼 제거(`updateHud` dock-potion null 가드) · 인벤토리 '소비 아이템' 물약 슬롯 · 툴팁 `단축키 1/2/3`(등록된 슬롯은 `해제`) 버튼(물약·전리품·강화석 모두) · 중앙 하단 단축키 슬롯 렌더(`updateQuickSlots`) · 키 `1/2/3` 및 슬롯 클릭/터치 실행(입력창 포커스 가드) · 물약 상점 문구 갱신.
- `js/world.js`: 물약 상인 대사 20G/무제한으로 수정.
- `index.html`: dock 버튼 3개, `#quick-slots` 3칸 추가, 타이틀 조작 안내(`1·2·3 단축키`), `?v=20261228c`.
- `css/style.css`: `#quick-slots`(데스크톱·모바일 배치, 모바일 소통창 펼침 시 숨김), `.tip-quick`/`.tip-qbtn`, `.inv-slot.potion`.
- `tests/test_quickslot_potion_20261228.py`(신규 32개), `tests/test_stone_unarmed_20261228.py`, `tests/verify_formulas.py`, `tests/test_full.py`, `tests/test_fix_20261227.py`, `tests/test_live.py` 갱신.
- `README.md` 갱신.

### 검증
- `verify_formulas.py` ALL PASS (새 소모량 표 +1/+5/+10/+20, +1~+5 = 1..5)
- `test_full.py` 116/116 · `test_fix_20261227.py` 68/68 · `test_polish_20261228.py` 69/69 · `test_mobile.py` 13/13 · `test_stone_unarmed_20261228.py` 45/45
- `test_quickslot_potion_20261228.py` **32/32 PASS** — dock 3버튼 · 물약 20G×5 구매 · 단축키 등록(물약·점액·강화석) · 슬롯 표시(숫자/아이콘/xN) · 키 1/2/3 및 클릭 실행 · 불가/0개 토스트 · 입력창 가드 · 새로고침 유지 · 강화석 소모 1,2,3,4,5,7 · 모바일 390×844 겹침 0.
- 스크린샷(`/workspace/work/slime-rpg-shots/`): `quick_empty_slots.png`, `quickslot_inventory*.png`, `quickslot_filled.png`, `quickslot_unusable_toast.png`, `potion_shop_20g.png`, `enhance_cost_new_curve.png`, `mobile_quick_slots*.png`.
- `tests/test_live.py` (GitHub Pages): **38 / 38 PASS** — `?v=20261228c` 10개 · dock 3버튼 · 단축키 3칸 · 물약 20G×4 구매 · 1키 물약 사용 · 불가 아이템 토스트 · 강화석 소모 1,2,3,4,5,7 · 맨손 빈 스킬 슬롯 · 강화석 별/합성/분해 · 콘솔 에러 0 · 실패 요청 0. 라이브 커밋 `b49eee2`.

---

## 2026-12-28 (4차) — 레드 점프 충격파 · 옐로우 HP 100 · 강화 경제 조정 · 하위 HP 물약(10%·쿨타임 5초) · 보스 권장 Lv.10

### 사용자 요청 (12월 > 28일 탭, 14:34~14:48 KST)
- 레드 슬라임돌진만 있어 쉬움 → 돌진 말고 "점프해서 충격파" 패턴 추가(정사각형 실루엣 유지). 옐로우 HP 100.
- 5레벨에 보스가 깨짐 → 빛나는 전리품 → 강화석 **3개**, 합성 하위 **3개** → 상위 1개, 분해 1개 → 하위 2개 유지.
- 물약: 이름 **하위 HP 물약**, 가격 20G, 회복량 최대 HP **10%**, **쿨타임 5초**(단축키 슬롯에도 시계형 쿨타임·남은 초).
- 보스 권장 클리어 레벨 **Lv.10** 안내.

### 수정 파일
- `js/config.js`: `MONSTERS.yellow.hp 70→100` · `red`/`b_red`에 `shockDmg: 30, shockRadius: 46/50` · `SHINY_EXCHANGE_STONES 10→3` · `STONE_RULES.synthSame 5→3`(분해 1→2 유지) · `POTION`: `name '하위 HP 물약' · healPct 0.10 · cooldown 5` · `PLAYER.potionHealPct 0.10` · `MAIN_QUESTS[2].desc`에 `(권장 레벨 Lv.10)` · 강화석/빛나는 전리품 설명 3개로 갱신.
- `js/engine.js`: charge AI에 2번째 패턴 `jwindup(웅크림 예고 0.42s) → jump(포물선 0.62s, 최고 약 43px) → shock(충격파 0.45s, 피해 30·넉백) → recover` 추가, `pattern` 토글로 돌진↔점프 번갈아 발동 · 예고 fx `shockmark`, 착지 fx `shock(red)` · `usePotion`: 회복 `max(1, floor(hpMax×0.10))`, 쿨타임 `CFG.POTION.cooldown`(5s), 쿨타임 중 남은 초 토스트 · `useQuickSlot` 물약 → `usePotion` 위임.
- `js/art.js`: `drawSquareSlime` — jwindup(붉은 깜빡임+화살표)·shock(반짝임) 상태 추가하되 **정사각형 실루엣(w0×h0)은 모든 상태에서 유지** · `drawShockFx` red 색상 · `drawShockMark`(바닥 충격파 예고선·진행 채움·낙하 화살표) 신규.
- `js/render.js`: `shock`/`shockmark` fx에 카메라 보정 좌표 전달.
- `js/ui.js`: 물약 상점/툴팁 문구(하위 HP 물약·10%·쿨타임 5초) · 단축키 슬롯 시계형 쿨타임(conic-gradient + 남은 초) · 퀘스트 진행 문구에 `권장 Lv.10`.
- `js/world.js`: 물약 상인 대사 · 1-3 둥지 `보스 권장 Lv.10` · 보스방 `권장 레벨 Lv.10` 표지판.
- `index.html`: 단축키 슬롯에 쿨타임 오버레이/남은초 span 추가, `?v=20261228d`.
- `css/style.css`: 단축키 슬롯 쿨타임 레이어 z-index.
- `tests/test_red_balance_20261228.py`(신규 18개) · `test_quickslot_potion_20261228.py`(35개) · `test_stone_unarmed_20261228.py`(44개) · `test_full`/`test_fix_20261227`/`test_polish_20261228`/`test_live`/`verify_formulas` 갱신 · `README.md`.

### 검증
- `verify_formulas.py` ALL PASS
- `test_full.py` 116/116 · `test_fix_20261227.py` 68/68 · `test_polish_20261228.py` 69/69 · `test_mobile.py` 13/13
- `test_stone_unarmed_20261228.py` 44/44 · `test_quickslot_potion_20261228.py` 35/35 · `test_red_balance_20261228.py` **18/18**
  - 레드: jwindup→jump(최고 45.6px)→shock 발동, shockmark(46)·shock(red·46) fx, 피해 28·넉백 24px, 돌진↔점프 번갈아, 정사각형 22×22 유지(모든 상태), 블랙 레드 24×24
  - 옐로우 최대 HP 100 / 교환 1→3 / 합성 3→1(2개 이하면 비활성) / 분해 1→2 / 권장 Lv.10 표시
  - 물약: 하위 HP 물약 · 20G · 최대 HP 10%(50→60) · 쿨타임 5초(재사용 차단 토스트·슬롯 conic-gradient·남은 초·5초 뒤 재사용)
- 스크린샷(`/workspace/work/slime-rpg-shots/`): `red_jump_telegraph*.png`, `red_shockwave*.png`, `yellow_hp_100.png`, `exchange_3_stones.png`, `synth3_decomp2_*.png`, `potion_cooldown_slot.png`, `boss_sign_recommend_lv10.png`, `quickslot_*.png`, `mobile_quick_slots*.png`.
- `tests/test_live.py` (GitHub Pages): **39 / 39 PASS** — `?v=20261228d` 10개 · 레드 점프 충격파(웅크림→점프 45.6px→충격파, markFx/shockFx, HP 999→971) · 옐로우 HP 100 · 교환 1→3 · 합성 3→1 · 분해 1→2 · 하위 HP 물약 20G/10%/쿨타임 5초(슬롯 conic-gradient 4.8초) · dock 3버튼 · 단축키 1·2·3 · 맨손 빈 스킬 슬롯 · 강화석 별/선택 · 콘솔 에러 0 · 실패 요청 0. 라이브 커밋 `6667dd4`.

## 2026-12-28 (5차) — 등급 정리(COMMON·RARE…) · 강화석 1:1 매칭 · 2단계 강화 창 + 연출 · 무기 파괴 방지권 · 보스 점프/카운트다운 · 충격파 수정 · 강화석 드랍 · 인벤 6열

### 요청 (꼬룸 문서 `12월 > 28일` 탭 · 15:10 이후 추가 요청 포함)
① 기본 무기를 COMMON ★1로 · 일반 강화석은 COMMON만 / 정제 강화석은 UNCOMMON만 · UNCOMMON 등급 이름 RARE로 변경
② 일반 몬스터 리스폰 대기 텍스트 삭제 · 보스는 처치 직후 맵 가운데 `리스폰까지 / 남은 시간 / 5:00` 카운트다운
③ 킹 슬라임 점프 패턴: 높이 뛰어 화면 밖으로 사라졌다가 플레이어 위치에 빨간 사정 범위 바운더리 → 낙하 · 가끔 충격파 이미지가 잘못되는 버그 수정
④ 무기 파괴 방지권 500G 판매 + 강화 단계별 필요 장수 · 강화창 2단계 플로우(무기 선택 → 강화 실행) · 성공/실패/파괴(방지)별 강화 연출
⑤ 몬스터 강화석 드랍: 그린 일반 1 · 옐로우 일반 2 · 레드 일반 3(분열체 전멸 시 1회) · 킹 정제 1
⑥ 인벤토리 정사각형 슬롯 축소 — 데스크톱 한 줄 6칸

### 수정 파일
- `js/config.js`
  - `GRADES`: BASIC 제거 · `COMMON ★1 / RARE ★2 / EPIC ★3 / LEGEND ★4 / ★5(5차 당시 임시 명칭)` → 7차에서 `COMMON ★1 · UNCOMMON ★2 · RARE ★3 · EPIC ★4 · LEGEND ★5` 5단계로 재정리 · `GRADE_ORDER` · `gradeForStars()`.
  - `WEAPONS.STICK`: `grade 'COMMON', stars 1` · `PROVISIONAL.STICK_ENHANCE_STONE/COEFF`.
  - `weaponStars()` = 별 수 그대로, `canEnhanceWith()` = `it.stars === m` (1:1 매칭).
  - `PROTECT = { price: 500, need(n): +6~+8 1 · +9~+11 2 · +12~+14 3 · +15~+19 4 · +20+ 5, +1~+5 0 }` · `ITEMS.protect`(무기 파괴 방지권 · 500G · 판매 불가 `noSell`).
  - `MONSTERS.green/yellow/red/king.stoneDrop` · 강화석 설명을 \"같은 별(등급) 전용\"으로 갱신.
- `js/engine.js`
  - `enhanceStonesFor/enhanceWeapon`: `stoneStar !== weaponStar` → 거부(`reason:'star'`). `enhanceWeapon(uid, stone, { protect })` — `roll`이 파괴 구간이고 보호 중이면 `result:'protected'`(무기 유지·필요 장수만 차감), 부족하면 `reason:'protect'`. 성공·실패는 방지권 미차감. `buyProtect()`.
  - `KING`: `leapHeight 300 · leapTime 0.7 · markTime 1.15 · fallG 1700 · landHalfW 46`. 모드 `compress → leap(화면 밖으로) → mark(빨간 바운더리, targetX 고정) → fall(바운더리 안 52 피해) → shock` · `markTotal/landHalfW/targetX/yOff` 상태.
  - `grantKillRewards()` 강화석 확정 드랍 + `일반 강화석 +N` 플로팅 · `kingDefeated()` 정제 강화석 1 + 토스트.
  - `killShard()` \"N초 후 재생성\" · `reviveMonster()` \"등장!\" 텍스트 삭제(리스폰 타이머·규칙 유지).
  - 레드 점프: `r.jumpFromX → targetX` 보간으로 넉백 중에도 예고 위치에 정확히 착지(점프 중 x 이동·넉백 무시), 착지 충격파·예고 fx에 `owner` 부착 · `clearFx(owner)`로 처치/중단/맵 이탈 시 유령 이펙트 제거.
  - `debug.state()`에 king `yOff/targetX/markTotal/landHalfW/x`·`fxOwners()` 추가.
- `js/art.js`: `drawShockFx` 재작성(시간·반지름 0..1 클램프, 빈틈 없는 픽셀 반원 아치 + 바닥 링 + 파편) · `drawShockMark` 재작성(빨간 4변 바운더리 + 진행 채움 + 화살표) · `drawKing` 그림자 높이 비례·`drawLandZone`(빨간 사정 범위 바운더리 34px 높이 · 아래에서 차오르는 채움 · 임박 깜빡임 · 낙하 화살표) · `drawItemIcon('protect')` 파란 방패 아이콘.
- `js/render.js`: `drawBossRespawnCountdown()`(보스방 맵 가운데 패널 · `리스폰까지/남은 시간/M:SS` · 10초 이하 깜빡임) · `Render.debugCountdown()`.
- `js/ui.js`: 강화 창 2단계(`enhStep: select → enhance`) — 1단계 장착/다른 무기 카드· 강화하기 · 2단계 확률 3칸·강화석 5종(등급 불일치 비활성)·방지권 토글·강화하기·뒤로가기 · 강화 시도 0.8초 연출 후 성공/실패/파괴/방지 연출(중복 클릭 차단·파괴 시 1단계 복귀) · 무기 창 등급 표기 · 인벤토리 6열 대응·`강화 보조`(방지권) 슬롯·툴팁 · 무기 상인 상점 방지권 행.
- `js/world.js`: 무기 상인 대사(COMMON ★1 · 방지권 500G).
- `css/style.css`: 2단계 강화 창·강화석 5버튼·방지권 토글·연출 4종 keyframes(`enhHammerSwing`, `enhFlashGold`, `enhBounceUp`, `enhSparkFly`, `enhShakeSoft`, `enhSmokeUp`, `enhShakeHard`, `enhShardFly`, `enhShieldRing` 등) · `.inv-grid` 6열(모바일 4열)·슬롯 크기 조정.
- `index.html`: `?v=20261228e`.
- `tests/test_stone_unarmed_20261228.py`(5차 갱신 51개) · `tests/test_round5_20261228.py`(신규 31개) · `test_full`/`test_fix_20261227`/`test_polish_20261228`/`test_quickslot_potion_20261228`/`test_live` 갱신 · `README.md` · `docs/GAME_DESIGN.md`.

### 검증
- `verify_formulas.py` ALL PASS
- `test_stone_unarmed_20261228.py` 51/51 · `test_round5_20261228.py` 31/31 · `test_full.py` 116/116 · `test_fix_20261227.py` 68/68(체크리스트 12/12) · `test_polish_20261228.py` 69/69 · `test_quickslot_potion_20261228.py` 35/35 · `test_red_balance_20261228.py` 18/18 · `test_mobile.py` 13/13
- 스크린샷(`/workspace/work/slime-rpg-shots/`): `r5_enhance_step1/step2`, `r5_enhance_anim_attempt/success/fail/destroy/protected`, `r5_inventory_6col`, `r5_shop_weapon_merchant`, `r5_boss_red_boundary`, `r5_boss_leap_hidden`, `r5_boss_fall`, `r5_boss_shock_0~2`, `r5_boss_countdown_*`, `r5_red_shock_f0~3`, `r5_mobile_*`.
- `tests/test_live.py`: 라이브 검증 결과는 아래 커밋 기록 참고.

### 라이브 검증 (2026-12-28 5차)
- `tests/test_live.py` (GitHub Pages): **41 / 41 PASS** — HTTP 200 · `?v=20261228e` 10개 · 새 게임 COMMON ★1 막대기(COMMON/1) · 콘솔 에러 0 · 실패 요청 0 · HTTP 4xx/5xx 0.
  - 2단계 강화 창(무기 선택 → 강화하기): 확률 3칸 · 강화석 5종 1:1(일반만 활성, 4종 `등급 불일치`) · 시도 연출(anim-attempt) → 일반 강화석 성공(+1 · 3→2 · ATK 15→15.5) · 배너.
  - 보스 중앙 카운트다운(`리스폰까지 / 남은 시간 / 5:00`) · 그린 슬라임 처치 시 일반 강화석 +1 드랍 · 빛나는 전리품 1→3 교환 · 합성 3→1 · 분해 1→2 · 맨손 빈 스킬 슬롯 · dock 3버튼 · 단축키 1·2·3 · 물약 20G/10%/쿨타임 5초 · 소통창 · Firebase 로컬 폴백 · 세이브 보호 확인창·이어하기.
- 라이브 커밋 `77b7d8b` (`main` = `gh-pages`, GitHub Pages `built`).

---

## 2026-12-28 (6차) — DEF 제거 · 발판 제거 · 몬스터 스탯 · 권장 레벨 제거 · 디스폰 · 소통창 필터 · 공유 월드/막타 · 3페이즈 최후의 발악 · 사망 시스템 · 강화석 직접 드랍 0/교환 매핑 · 방지권 공식

### 요청 요약
① 등급별 이름 안내 ② DEF 수치 없앰 ③ 발판 없앰 ④ 그린 HP 90/ATK 12 · 옐로우 150/30 · 레드 360(돌진 45·충격파 40) · 분열체 30/9 ⑤ 권장 레벨 표시 안 함 ⑥ 서버 최적화 디스폰(사냥터 풀피 즉시·피격 60초 / 보스 이탈 5초) ⑦ 소통창은 플레이어 소통 + `(이름)이/가 “킹 슬라임” 격퇴!`·`“킹 슬라임” 격퇴 실패…`만 ⑧ 모든 사냥터·보스 타이머 공유 ⑨ 전리품은 막타 플레이어 귀속 ⑩ 킹 슬라임 3페이즈 「최후의 발악 킹 슬라임」 HP 200. 추가 지침: 사망 시 아이템 1개당 15% 소실·죽는 모션 1~2초·흑백 `사망하였습니다`·`리스폰까지 남은 시간` 5.0→0.0초·0.0초에 초록샘 마을 부활 모션 / 레드 분열체 1마리마다 EXP+4·분열체 점액(4G) 1개·전멸 시 원본 보상 / 방지권 `목표 단계 − 5장` / 강화석은 몬스터 직접 드랍 없이 빛나는 전리품 교환으로만(녹색→일반 1 · 황색→일반 2 · 적색→일반 3 · 칠흑→정제 1).

### 수정한 파일
- `js/config.js`: PLAYER/LEVEL_TABLE에서 `def` 제거 → `statsAt(lv) = {hp, atk}`. `josaIGa(str)` 추가. `MONSTERS`: yellow 150/30 · red 360/45/shockDmg 40 · shard 30/9/exp 4/drop `slime_shard` · **모든 몬스터 `stoneDrop` 삭제** · `KING_FINAL = { name:'최후의 발악 킹 슬라임', hp:200, rollDmg:55, rollSpeed:155, rollTime:1.5, dizzyTime:3.0 }`. `ITEMS.slime_shard`(분열체 점액 · 4G) 추가, shiny 4종 설명·`stone` 갱신, `PROVISIONAL.SHINY_EXCHANGE`(녹색→일반 1 · 황색→일반 2 · 적색→일반 3 · 칠흑→정제 1), `PROTECT.need(n) = n <= 5 ? 0 : n - 5`, 메인 3 설명 권장 레벨 문구 삭제.
- `js/world.js`: 모든 맵 `platforms` 삭제(바닥 평지), 둥지·보스방 레벨 표지판 삭제, 대장장이 대사 새 교환값.
- `js/engine.js`: `playerStats` def 제거, `hurtPlayer` 피해 `max(1, rawAtk)`. 디스폰(`onMapLeave/onMapEnter/updateDispawn/resetBossAfterDispawn/syncOccupancy`, `dispawned/dispawnAt/bossDispawnAt`, `debug.debugAdvanceTimers`). 공지(`emitAnnounce/announceKingDefeat/announceKingFail`). 막타(`lastHitBy`, `grantKillRewards(r, by)`, `grantShardRewards`). 3페이즈(`startPhase3/startRoll/updateKingPhase3/kingDefeated`). 강화석 직접 드랍 블록 삭제·`exchangeShiny` 새 매핑. 사망(`applyDeathItemLoss/onPlayerDeath/updateDeath/doRevive`, `DEATH`, `debug.killPlayer/advanceDeath/applyDeathLoss/simulateDeathLoss`). 공유 월드(`publishSharedState/applyRemoteWorld/mapPlayerCount/spawnsSnapshot/bossSnapshot`).
- `js/net.js`: `WORLD_PATH = rooms/slimeRpg_lobby/events/world`, world 구독·`publishWorld` outbox(로컬 폴백)·`Net.world()/worldOutbox()/worldWritable()/debugSimulateWorld()/debugClearOutbox()`.
- `js/render.js`: 발판 렌더 삭제, `deathburst/revive` fx, 죽는 모션 회전 낙하·부활 하늘에서 내려오기, 3페이즈 킹 렌더.
- `js/art.js`: 플랫폼 테마/`drawPlatform` 삭제, `drawKingFinal`(구르기 회전 공 / 헤롱헤롱 X자 눈·빙빙 도는 별·흔들림), `slime_shard` 아이콘.
- `js/ui.js`: 토스트에서 `chatPush` 제거 · `chatPush` me/other/notice만 · `UI.chatNotice` 허용 2종 필터(+`📢`) · world 수신 연결 · HUD DEF 제거 · 보스 바 3페이즈 · 사망 오버레이/흑백 갱신 · 교환/방지권 문구 · 미니맵 발판 제거 · `LOOT_ORDER`에 `slime_shard`.
- `index.html`: HUD DEF 삭제, `#death-overlay` 추가, `?v=20261228f`.
- `css/style.css`: `.chat-line.notice`, `#stage.death-bw` 흑백 필터(오버레이 제외), 사망 오버레이 스타일(빨간 `사망하였습니다` 3.1em · 흰색 `리스폰까지 남은 시간` · `5.0 초` · 잃은 아이템).
- 테스트: `tests/test_round6_20261228.py` **신규 87개** · `verify_formulas.py`(ALL PASS) · `test_full.py`(117/117) · `test_fix_20261227.py`(69/69 + 체크리스트 12/12) · `test_polish_20261228.py`(69/69) · `test_stone_unarmed_20261228.py`(51/51) · `test_round5_20261228.py`(36/36) · `test_red_balance_20261228.py`(18/18) · `test_quickslot_potion_20261228.py`(35/35) · `test_mobile.py`(13/13) 갱신.
- 문서: `README.md` · `docs/GAME_DESIGN.md` · `docs/DEVELOPMENT_LOG.md` · `docs/TECHNICAL_ARCHITECTURE.md`.

### 검증
- `verify_formulas.py` ALL PASS
- `test_round6_20261228.py` **87/87 PASS** — DEF 0건 · 발판 0건 · 스탯 4종 · 권장 레벨 0건 · 디스폰(즉시/60초/보스 5초→실패 공지·초기화/복귀 취소/5:00 유지/즉시 스폰) · 소통창 필터+조사 이/가 · 공유 월드 outbox·원격 스냅샷 반영 · 막타 귀속 · 3페이즈(발동→구르기 55→헤롱헤롱 3초→재돌진→격퇴→5:00·공지) · 강화석 직접 드랍 0·교환 매핑·분열체 보상 · 사망(15% 통계 0.1497·모션 1.5초·조작 잠금·흑백·빨간 제목·흰 부제·0.1초 감소·마을 부활 모션) · 방지권 `목표 단계 − 5장`.
- `test_full.py` 117/117 · `test_fix_20261227.py` 69/69(+체크리스트 12/12) · `test_polish_20261228.py` 69/69 · `test_stone_unarmed_20261228.py` 51/51 · `test_round5_20261228.py` 36/36 · `test_red_balance_20261228.py` 18/18 · `test_quickslot_potion_20261228.py` 35/35 · `test_mobile.py` 13/13.
- 스크린샷(`/workspace/work/slime-rpg-shots/`): `r6_meadow_no_platforms`, `r6_swamp_no_platforms`, `r6_hud_no_def`, `r6_no_stone_drop`, `r6_shard_reward`, `r6_chat_notice`, `r6_boss_p3_roll`, `r6_boss_p3_dizzy`, `r6_boss_countdown`, `r6_boss_no_recommend_ok`, `r6_death_motion`, `r6_death_bw_countdown`, `r6_revive_town`, `r6_mobile` — 직접 확인 완료.
- `tests/test_live.py` (GitHub Pages): **45 / 45 PASS** — HTTP 200 · `?v=20261228f` 10개 · 라이브 소스 DEF 0건/platform·발판 0건/권장 레벨 0건 · 새 게임 COMMON ★1 막대기 · 옐로우 150/30 · 레드 360/45/충격파 40 · 분열체 1마리 EXP+4·분열체 점액 4G·강화석 0 · 2페이즈 블랙 3종 300/250/450 · 3페이즈 「최후의 발악 킹 슬라임」 HP 200/200·보스 바 `3페이즈 · 구르기` · 최종 격퇴 후 5:00 카운트다운 · 소통창 `📢 게스트가 “킹 슬라임” 격퇴!` · 그린 처치 강화석 직접 드랍 0 · 빛나는 녹색 1→일반 1 교환(UI 1/2/3·정제 1) · 2단계 강화 창·1:1 강화석·강화 성공 ATK 15.5 · 합성/분해 · 맨손 빈 슬롯 · dock 3 · 단축키 1·2·3·물약 20G/10%/5초 · 채팅 가드·전송 · Firebase 로컬 폴백 · 세이브 확인창·이어하기 · 콘솔 에러 0 · 실패 요청 0 · HTTP 4xx/5xx 0.
- 라이브 커밋 `9088a96` (`main` = `gh-pages`, GitHub Pages `built`).


## 2026-12-28 (7차) — 인벤토리 확대 · 등급 5단계 · 등급별 방지권 5종 · 독 아이콘(Z/X/C/V) · 상태 창 · Tab · `[`/`]`
요청 원문 `work/slime_rpg_round7_req_20261228.txt` + 추가 steering(`[` 좌클릭·`]` 우클릭).
### 수정한 파일
- `js/config.js`: 등급 5단계(`COMMON·UNCOMMON·RARE·EPIC·LEGEND`) · 강화석 설명 등급명 통일 · `PROTECT_ORDER`/`PROTECT`(starsOf·applicable·applicableKeys·pick·countApplicable·need(n)=n<=5?0:1) · `ITEMS.protect_1~protect_5`(★~★★★★★ 방지권 · `protect_1`만 500G, 나머지 `price:null` · `noSell`).
- `js/engine.js`: `migrateProtectItems()`(구 `protect`/`protectTicket` → `protect_1` 멱등 마이그레이션, load/save) · `buyProtect()` → `protect_1` · `enhanceWeapon()` 등급별 방지권 — 파괴 판정 시 적용 가능한 가장 낮은 등급 **정확히 1장** 소모, 성공/실패 미소모, 결과 메시지(`강화에 성공했습니다!` / `강화에 실패했습니다.` / `파괴 방지권이 발동했습니다! 무기가 파괴되지 않았습니다.` / 미보유 `reason:'protect'`·`사용할 수 있는 파괴 방지권이 없습니다.`), `protectKey`·`message` 반환 · `debug.protectFor` · `grantItem` 구 키 호환.
- `js/ui.js`: 상태 창 `openStatus/buildStatus`(Lv·이름·지역·HP/EXP 바·ATK/G·장착 무기·통계) · `activePanel`/`togglePanel` + 독 클릭·`Z/X/C/V` 토글(채팅 입력·강화 연출 중 차단) · `Tab` 소통창 토글 `toggleChat()`(버튼·localStorage 공유, 모달 위 차단) · `[`(BracketLeft)·`]`(BracketRight) → `attack()`/`skill()`(채팅·모달·사망 중 차단) · `isTypingTarget` 체크박스 예외 · 인벤토리 모달 `.modal-box-inv`·방지권 5종 슬롯·툴팁(`적용 가능 무기`·`파괴 판정 시 1장`) · 강화 2단계 방지권 보유 현황 칩 5종·소모 예정·`파괴 방지권 사용` 체크박스(0장에도 조작 가능, 체크+미보유 시 강화 비활성+안내, 연출 중 disabled) · 결과 배너/토스트 문구 갱신 · 무기 상점 ★ 방지권 행.
- `js/art.js`: `protect_1..5` 등급별 방패 아이콘(등급 색 + 별 개수 점).
- `js/world.js`: 무기 상인 대사(★ 방지권 500G · ★★~★★★★★ 추후).
- `index.html`: 하단 독 4종 인라인 픽셀 SVG(사람·검·가방·두루마리) + `.dock-key` Z/X/C/V + `title`/`aria-label` · 스킬 슬롯 `.skill-key` `[`/`]` + aria/title · 타이틀 안내 · `?v=20261228g`.
- `css/style.css`: 독 정사각형 노란(`#e5b832`)·검정(`#111111`) SVG 스타일 · 1·2·3 슬롯 간격(독 위 4.2em, 모바일 132px) · 인벤토리 모달 50em/글자 확대(이름 0.86em·×N 0.78em·`.inv-slot{font-size:1em}`) · 상태 창 · 방지권 현황/칩/노트 · `.skill-key` · 모바일 독 30px·채팅 bottom 128px.
- `README.md`, `docs/GAME_DESIGN.md`, `docs/TECHNICAL_ARCHITECTURE.md`, `docs/ART_GUIDE.md`: 등급·방지권·독·단축키·세이브 마이그레이션 갱신.
- `tests/test_round7_20261228.py`(신규 66항목), 기존 9종 테스트 갱신.
### 수정 사항
1. **인벤토리 확대**: 모달 443px → 821px(50em) · 6열 유지 · 슬롯 65px → 124px · 이름 7.2px → 14.1px · ×N 6.7px → 12.8px. 모바일 4열·이름 9.8px·×N 9.5px, 이름/별/배지 잘림 0.
2. **등급 5단계**: COMMON ★1 · UNCOMMON ★2 · RARE ★3 · EPIC ★4 · LEGEND ★5. 앱 소스·UI·문서에 `MYTHIC` 0건. 막대기 COMMON ★1 유지.
3. **등급별 파괴 방지권**: `protect_1~protect_5`(★~★★★★★ 방지권) · 적용표 `★→COMMON / ★★→UNCOMMON까지 / ★★★→RARE까지 / ★★★★→EPIC까지 / ★★★★★→LEGEND까지` · 상위 등급 하위 무기 적용 · 소모 우선순위 "적용 가능한 것 중 가장 낮은 등급 1장" · 확률·강화석 소모·비용 공식 불변. UI: 보유 5종 칩(★~★★★★★·수량)·적용 가능 최저 등급/소모 예정·`파괴 방지권 사용` 체크박스. 체크박스는 미보유·부족에도 항상 조작 가능(연출 중만 disabled), 체크+적용 가능 0장이면 강화 버튼 비활성+`사용할 수 있는 파괴 방지권이 없습니다.`+해제 안내, 해제 시 방지권 없이 강화 가능. 방지권 1장 발동 후 0장이 된 다음 화면에서도 체크 상태 유지·조작 가능·해제 후 강화 성공 확인.
4. **가격**: ★ 방지권(`protect_1`) 1장 = 500 G 상점 판매 유지(기존 호환). ★★~★★★★★ 방지권은 상점에 추가하지 않음(`price:null`, 툴팁 `비매품 · 획득처 추후 결정`).
5. **세이브**: 새로고침 후 수량·강화 단계 유지, `protectTicket`(루트)·`items.protect` → `protect_1` 합산 마이그레이션(재접속 중복 증가 0).
6. **하단 독 4종**: `상태(Z)` 사람 · `무기(X)` 검 · `인벤토리(C)` 가방 · `퀘스트(V)` 두루마리 — 노란 `#e5b832` 정사각형 버튼 + 검정 픽셀 SVG, 좌측 상단 단축키 글자, 버튼엔 글자 라벨 없음. 클릭·키보드 토글(같은 키 다시 누르면 닫힘, 다른 키로 전환). 채팅 입력 중 Z/X/C/V·Tab 차단. 1·2·3 슬롯은 독 위로 간격 정돈(겹침 0). 상태 창 내용 검증(Lv.7·HP 160/160·EXP 30/720·최종 ATK 37.5·1234 G·+6 막대기 COMMON ★·메가 스매시·통계).
7. **Tab 소통창 토글**: `preventDefault` 후 접기/펼치기, `접기/펼치기` 버튼·localStorage와 동기화. 모달 위에서는 소통창 상태 유지.
8. **`[` / `]` 추가 요청**: `[` → 좌클릭 평타(초원 그린 90→75, slash 이펙트, attackCd), `]` → 우클릭 무기 스킬(90→60, 200%, skill 이펙트, 슬롯 시계형 쿨타임 3.4), 채팅 입력·모달·사망 중 차단. 우하단 슬롯 우측 상단 `[`/`]` 보조 표기.
### 테스트 결과 (모두 실행·통과)
- `verify_formulas.py` ALL PASS (공식 불변)
- `test_round7_20261228.py` **66 / 66 PASS** — 인벤 확대(PC/모바일), 등급 5단계·MYTHIC 0건, 방지권 5종/적용/우선순위/가격, 방지권 없이 파괴, 체크+파괴 보존·1장 소모·발동 연출, 성공/실패 미소모, 상위 등급 적용·소비, 0장 체크박스/비활성/해제, 1장→0장 다음 화면, 연출 중 비활성, 새로고침/마이그레이션, 독 4종·Z/X/C/V·상태 창·채팅 차단, Tab, `[`/`]` 평타·스킬·차단, 모바일.
- `test_full.py` **117/117** · `test_fix_20261227.py` **69/69**(체크리스트 12/12) · `test_polish_20261228.py` **69/69** · `test_stone_unarmed_20261228.py` **51/51** · `test_round5_20261228.py` **36/36** · `test_round6_20261228.py` **87/87** · `test_red_balance_20261228.py` **18/18** · `test_quickslot_potion_20261228.py` **35/35** · `test_mobile.py` **13/13**.
- 라이브 `test_live.py` (GitHub Pages): **51 / 51 PASS** — HTTP 200 · `?v=20261228g` 10개 · MYTHIC 0건 · 등급 5단계·방지권 5종(★만 500G) · 독 4종 정사각형 노란 아이콘(Z/X/C/V) · Z 상태 창 토글 · Tab 소통창 토글 · `[`/`]` 평타·스킬 발동 · 슬롯 `[`/`]` 보조 표기 · 2단계 강화 성공 `강화에 성공했습니다!` · 콘솔 에러 0 · 실패 요청 0 · HTTP 4xx/5xx 0. 최종 커밋 `fe49455` (`main`·`gh-pages` 동기화, Pages `built`).
### 스크린샷 (`/workspace/work/slime-rpg-shots/`, `read_file` 직접 확인)
`r7_inventory_enlarged.png`, `r7_inventory_enlarged_protect.png`, `r7_dock_icons.png`, `r7_dock_full.png`, `r7_status_panel.png`, `r7_grades_weapon.png`, `r7_shop_protect.png`, `r7_enhance_protect_ui.png`, `r7_protect_trigger.png`, `r7_protect_lack_checked.png`, `r7_protect_after_zero.png`, `r7_enhance_busy.png`, `r7_enhance_success.png`, `r7_enhance_destroy_no_protect.png`, `r7_chat_tab_closed.png`, `r7_bracket_attack.png`, `r7_bracket_skill.png`, `r7_mobile.png`, `r7_mobile_inventory.png`, `r7_inventory_after_reload.png`.
### 남은 문제·확인 메모
- ★★~★★★★★ 방지권은 상점·드랍 등 획득처가 없어(요청대로 가격·획득처 임의 추가 안 함) 실제 플레이에서는 아직 얻을 수 없음 — 테스트는 `debug.grantItem`으로 지급해 검증.
- 기본 무기(막대기)가 COMMON ★1뿐이라 `protect_2~5`의 "하위 등급 무기 적용"은 COMMON ★1 무기로, 적용 불가 경계는 `CFG.PROTECT.applicable/pick` 단위 검증으로 확인(상위 등급 무기는 아직 미구현).
- 모달이 열린 상태의 `Tab`은 소통창을 건드리지 않도록 처리(모달 뒤 토글 방지). 요청이 "모달에서도 토글"이면 한 줄 수정 가능.
- 브라우저 테스트 환경에서 `[` / `]` 는 Playwright `keyboard.press('[')`/`(']')`로 실제 keydown(BracketLeft/Right) 검증.


## 2026-12-28 (8차) — 분열체 점액 → 적색빛 점액 통합 · 4G · 4마리 = 4개 = 16G · 세이브 마이그레이션
요청 원문 (`꼬룸` 문서 `12월 > 28일` 탭, 2026-12-28 19:10): "오해한게 있어. 분열체의 점액이 적색빛 점액이야 / 너가 적색이랑 분열체의 점액이랑 다른게 아니야! / 적색빛 점액이 4G / 레드 슬라임이 분열체 4개가 되고 점액 1개씩 총 4개 떨어뜨리니까 총 16G"
### 수정한 파일
- `js/config.js`: `MONSTERS.shard.drop` `slime_shard` → `slime_red`(EXP 4 유지) · `ITEMS.slime_shard` 삭제 · `ITEMS.slime_red.price` 15 → **4**, 설명을 “분열체 4마리가 하나씩 · 4개(16골드)”로 갱신 · `ITEMS.shiny_red.price` 150 → **40** (기획서 8-2 빛나는 전리품 = 일반 판매가 ×10 규칙 유지).
- `js/engine.js`: `migrateShardItems(st)` 추가 — 구 `items.slime_shard` 수량을 `items.slime_red`에 합산·키 삭제, `quickSlots`의 `slime_shard` → `slime_red` 치환(멱등 · `save()`/`loadGame()` 호출 · 변경 시 즉시 저장 · `Engine.migrateShardItems` 노출). `grantKillRewards()` — 분열형 레드(블랙 아님)의 원본 사이클 완료 시 `def.drop`(적색빛 점액)을 중복 지급하지 않고 EXP 15·5% 빛나는 적색빛 판정·처치 통계·퀘스트·리스폰만 1회 지급. `grantShardRewards()` 주석 갱신(분열체 1마리 = EXP +4 · 적색빛 점액 1개).
- `js/art.js`: `slime_shard`(쪼개진 빨간 조각) 아이콘 분기 삭제 — 적색빛 점액은 기존 `slime_` 점액 방울 아이콘 사용.
- `js/ui.js`: `LOOT_ORDER`에서 `slime_shard` 제거(적색빛 점액은 기존 `slime_red` 자리 그대로).
- `index.html`: 캐시 버전 `?v=20261228g` → **`?v=20261228h`** (CSS+JS 10개).
- `README.md` · `docs/GAME_DESIGN.md` · `docs/TECHNICAL_ARCHITECTURE.md`: 적색빛 점액 4G·분열체 드랍·4마리 16G·빛나는 적색빛 40G·`migrateShardItems` 반영.
- 테스트: `tests/test_round8_20261228.py` **신규 25항목** · `verify_formulas.py` · `test_full.py` · `test_fix_20261227.py` · `test_round5_20261228.py` · `test_round6_20261228.py` · `test_live.py` 갱신.
### 수정 사항
1. **아이템 통합**: `slime_shard`(분열체 점액) 삭제, 레드 슬라임 분열체 드랍 = `slime_red`(적색빛 점액). 앱 소스(config·art·ui·engine 마이그레이션 제외)에 `slime_shard`/「분열체 점액」 잔재 0건.
2. **가격**: 적색빛 점액 판매가 4 G. 빛나는 적색빛 점액은 일반가 ×10 규칙에 따라 40 G(전리품 상인 표시 `개당 40 G (일반 판매가 ×10)`).
3. **드랍**: 레드 분열체 1마리 = 막타 플레이어 EXP +4 · 적색빛 점액 1개. 3마리 시점 EXP +12 · 적색빛 점액 +3. 4마리 전멸 시 EXP +31(분열체 16 + 원본 15) · 적색빛 점액 +4(원본 중복 없음) = 16 G · 빛나는 적색빛 5% 1회 · 처치 통계 +1 · 퀘스트 카운트 +1 · 15초 리스폰. 블랙 레드(보스 2페이즈)는 기존대로 분열체 보상 없음·원본 1회 보상.
4. **UI**: 인벤토리 「적색빛 점액 ×4」 툴팁 `판매가 4 G` · 전리품 상인 「적색빛 점액 개당 4 G」 `전부(4)` 판매 시 토스트 `적색빛 점액 4개 판매 → +16 G` · 「분열체 점액」 항목/`data-sell="slime_shard"` 0.
5. **마이그레이션**: `slime_shard 3 + slime_red 2` → `slime_red 5`, 저장 키 `slime_shard` 삭제, `quickSlots` `['slime_shard','slime_red',null]` → `['slime_red','slime_red',null]`. 재로드해도 5 유지(중복 합산 0), 0개 키도 삭제.
### 테스트 결과 (모두 실행·통과)
- `verify_formulas.py` ALL PASS (점액 3/6/4 G · 빛나는 30/60/40 G)
- `test_round8_20261228.py` **25 / 25 PASS** — 설정·가격·드랍·플로팅·막타 귀속·4마리 16G·원본 중복 없음·인벤토리/툴팁/상점/판매 토스트·마이그레이션(합산·키 삭제·단축키 치환·멱등·0개 키)·앱 소스 잔재 0·`?v=20261228h` 10개·콘솔 에러 0·실패 요청 0.
- `test_full.py` **117/117** · `test_fix_20261227.py` **69/69**(체크리스트 12/12) · `test_polish_20261228.py` **69/69** · `test_stone_unarmed_20261228.py` **51/51** · `test_round5_20261228.py` **36/36** · `test_round6_20261228.py` **87/87** · `test_round7_20261228.py` **66/66** · `test_red_balance_20261228.py` **18/18** · `test_quickslot_potion_20261228.py` **35/35** · `test_mobile.py` **13/13**.
- 스크린샷(`/workspace/work/slime-rpg-shots/`, `read_file` 직접 확인): `r8_shard_drop.png`(분열체 처치 `+4 EXP` `+적색빛 점액`), `r8_inventory_red_slime.png`(적색빛 점액 ×4 · 툴팁 판매가 4 G · 4개(16골드)), `r8_loot_shop_4g.png`(전리품 상인 적색빛 점액 ×4 개당 4 G · 빛나는 적색빛 점액 개당 40 G), `r8_migrated_inventory.png`(마이그레이션 후 적색빛 점액 ×5 · 단축키 슬롯 2칸 치환 확인).
- 라이브 `test_live.py` (GitHub Pages): **51 / 51 PASS** — HTTP 200 · `?v=20261228h` 10개 · 라이브 분열체 3마리 시점 EXP +12 · 적색빛 점액 +3 · 4마리 전멸 시 총 EXP +31 · 적색빛 점액 +4(16G, 원본 중복 없음) · 15초 타이머 · 콘솔 에러 0 · 실패 요청 0 · HTTP 4xx/5xx 0. 배포 커밋 `8d340f8` (`main`·`gh-pages` 동기화, Pages `built`).
### 남은 문제·확인 메모
- 빛나는 적색빛 점액 판매가는 요청에 직접 수치가 없어 기획서 8-2의 “일반 판매가 ×10” 규칙에 따라 150 G → 40 G로 함께 조정했다. 150 G 유지가 원하는 방향이면 `ITEMS.shiny_red.price` 한 줄만 되돌리면 된다.
- 원본 레드 슬라임 사이클 완료 시 적색빛 점액을 추가 지급하지 않도록 했다(요청 “총 4개 = 16G” 기준). 원본에서도 1개를 더 주길 원하면 `grantKillRewards()`의 `dropViaShards` 분기만 제거하면 된다.


## 2026-12-28 (라운드 11) — 브론의 대장간 UI 세부 수정 (와이어프레임 1:1 대조)
요청 원문 (`꼬룸` 문서 `12월 > 28일` 탭 `t.a87l96hhox61`, 2026-12-28 22:00): 브론의 대장간 와이어프레임 + `"세부적인거 좀만 수정해줘"` (원문 파일 `work/slime_bron_ui_refine_20261228.txt`).
### 수정한 파일
- `js/world.js`: 브론 시작 대사 `나는 초록샘 마을의 최고 대장간 브론일세!` (기존 `최고의 대장장이, 브론일세!` → 원문 그대로). 인사 대사 `다음에 또 오라고! 크하하!` 유지.
- `js/ui.js`: 대장간 화면 스택 `root · weaponSelect · weaponEnhance · exchange · synth` 재구성 — 최상위 `[강화]`는 검(`무기 강화`)·흉갑(`방어구 강화`) 아이콘 버튼만, `무기 강화` 클릭 → 1단계 무기 선택 → `강화하기` → 2단계. 하위 창 `닫기`(하단·✕·ESC·배경)는 모두 이전 창으로, 최상위 `닫기`에서만 인사 대사 후 월드.
- 2단계 제목 `(무기 이름 [+n]) 강화` · **현재 효과 / 강화 효과** 추가(`ATK +6.5` → `ATK +8 (+1.5)`, 기존 `Enhance.weaponAtk` 공식 그대로) · `강화 재료` 제목 · 강화석 부족 시 `강화하기` 비활성 유지 · 기존 방지권 체크박스·확률·소모량·연출 불변.
- `[강화석]` 메뉴 라벨 `분해·합성` → `분해 합성` (전용 정사각형 픽셀 아이콘은 기존 `exchange`/`synth` 유지).
- 교환 행: `└ 빛나는 … [교환]` / 둘째 줄 `교환 시 … ~개로 교환`(들여쓰기) · `스테이지 1` 단일 아코디언 초기 접힘 `▼`↔`▲` 유지 · 비율(일강 1/2/3 · 정강 2) 불변.
- `분해 합성`: 빨간 문구 마침표 제거 `모든 칸을 채워주세요` · 개수 선택 창 ▲/숫자/▼ 세로 배치 · 분해/합성 선택 창 부가 설명 제거 · **결과 칸을 버튼으로 바꿔 결과 선택 창**(분해면 낮은 등급·합성이면 높은 등급 목록 `□`/`■`, 보유 `(xN)`) 추가 — 4칸을 모두 채워야 `분해하기`/`합성하기` 활성화 · 결과 창 제목 제거(획득 문구+`닫기`만) → 닫으면 빈 4칸 복귀.
- `css/style.css`: `.forge-type-big`(검/흉갑 큰 아이콘 버튼) · `.enh2-ecmp`/`.enh2-ediff`/`.enh2-mat-h` · `.ex-branch`/`.ex-top`/`.ex-area`/`.ex-sub` 들여쓰기 · `.sp-count-view` 세로 배치 · `.synth-slot.result.filled`.
- `index.html`: 캐시 버전 `?v=20261228k` → **`?v=20261228l`** (CSS+JS 10개).
- `README.md` · `docs/DEVELOPMENT_LOG.md` 갱신. 새 테스트 `tests/test_round11_bron_ui_20261228.py`(45항목) + `tests/report_round11.json`.
### 수정 사항 (와이어프레임 대조)
1. 시작/닫기 대사 원문 일치, 닫기 스택(하위 → 이전 창 / 최상위 → 인사 → 월드).
2. `[강화]` 최상위: 검·흉갑 정사각형 픽셀 아이콘 버튼 2개, 닫기 우하단.
3. 무기 강화 1단계(무기를 선택해주세요·장착 최상단·정렬 3종·선택 후 강화하기) / 2단계(제목·무기 모습·확률 3칸·현재/강화 효과·강화 재료·부족 시 회색 비활성·닫기로 1단계 복귀).
4. `[강화석]`: `교환` / `분해 합성` + 전용 정사각형 픽셀 아이콘.
5. 교환: 단일 `스테이지 1` 아코디언 ▼↔▲, `└ 빛나는 … [교환]` / `교환 시 … ~개로 교환`.
6. 분해 합성: 4칸 · 빨간 문구 · 강화석/개수/분해·합성/결과 선택 창 · 4칸 완성 시 실행 버튼 · 결과 창 → 초기화 복귀.
### 테스트 결과 (모두 PASS)
- `verify_formulas.py` ALL PASS · `test_round11_bron_ui_20261228.py` **45/45** · `test_round9_spec_20261228.py` **113/113** · `test_round5_20261228.py` 36/36 · `test_round6_20261228.py` 88/88 · `test_round7_20261228.py` 66/66 · `test_round8_20261228.py` 25/25 · `test_red_balance_20261228.py` 17/17 · `test_quickslot_potion_20261228.py` 35/35 · `test_polish_20261228.py` 69/69 · `test_fix_20261227.py` 69/69 · `test_full.py` 118/118 · `test_stone_unarmed_20261228.py` 57/57 · `test_mobile.py` 13/13
- 스크린샷(`/workspace/work/slime-rpg-shots/`, `read_file` 직접 확인): `r11_bron_enhance_tab.png`, `r11_bron_enhance_select.png`, `r11_bron_step2_effect.png`, `r11_bron_stone_tab.png`, `r11_bron_exchange_fold.png`, `r11_bron_exchange_open.png`, `r11_bron_synth_4slot.png`, `r11_bron_synth_result.png`, 모바일 `r11_mobile_*.png`
- 라이브 `test_live.py` (GitHub Pages, 최종 커밋 `80e9015` · `?v=20261228l`): **51 / 51 PASS** — HTTP 200 · 콘솔 에러 0 · 실패 요청 0. 추가 항목 라이브 스팟 확인: STICK_SKILL.cooldown 3 · engine.js `const dashRange = 210`/`dashRange * 0.7` · 개수 팝업 `-100(d) -10(d) +10 +100 Max` · +10 → 11 · +100 → 13 클램프 · -100 → 1 클램프.
### 추가 반영 (같은 날 꼬룸 문서 12월 > 28일 탭 추가 요청 · 같은 `?v=20261228l`)
- **막대기 무기 스킬(메가 스매시) 쿨타임 3.5초 → 3초**: `js/config.js` `PROVISIONAL.STICK_SKILL.cooldown: 3` · `js/ui.js` `skMax` 기본값 3 · 무기 패널/툴팁 문구는 `sk.cooldown`을 그대로 사용(`쿨다운 3초`).
- **레드 슬라임 돌진 사용 트리거**: `js/engine.js` charge 분기에 `const dashRange = 210; const dashTrigger = dashRange * 0.7;` 를 정의하고 돌진(pattern 0)은 `adx <= dashTrigger`(147px)일 때만 시작. 점프→충격파(pattern 1)는 기존 `adx < dashRange`. 같은 `charge` 분기를 쓰는 블랙 레드도 함께 적용.
- **분해 합성 개수 팝업 버튼**: `[1][10][100][Max]` → **`[-100]` `[-10]` `[+10]` `[+100]` `[Max]`**(현재 값에 더하기/빼기, 1~max 클램프). `1`에서 `[-100]`·`[-10]`·`▼` 비활성, `max`에서 `[+10]`·`[+100]`·`▲` 비활성, `Max`는 항상 동작.
- 새 테스트 `tests/test_round11_skill_dash_20261228.py`(14항목) · 카운트 팝업 테스트 3종(라운드9 G3 · stone_unarmed ⑥ · 라운드11 F5/F6) 새 버튼 기준으로 갱신 · 쿨타임 기대값 테스트(polish ⑮⑰ · round7 ⑬) 갱신.

---

## 2026-12-28 라운드 12 — 23:00(미실행) + 23:34 요청 통합 업데이트 (`?v=20261228m`)

### 수정 파일
- `js/config.js`: `Fmt`(`floorTo`·`num`·`prob`), `SHOCK { SCALE: 1.25, HEIGHT_RATIO: 0.55 }` · `shockZoneHit(dx, dy, r)`, `statsAt` 19n 공식, `BLACK_STAT_SCALE = 1.5` + 블랙 3종 원본 분리(`M_GREEN/M_YELLOW/M_RED` → `b_*` = 원본×1.5), `red.shockRadius = 46×1.25 = 57.5`, `king.shockRadius = 92×1.25 = 115`, `shard.exp = 5`, `KING_FINAL { w: 26, h: 26, dizzyH: 22 }`, `CUTSCENE { p1to2: 1.9, p2to3: 2.0 }`, `Enhance.fixed2 → Fmt.floorTo(2)`, 문구 5G 정리.
- `js/engine.js`: `fmt2 = Fmt.num`, `fmtProb`, `shockHitPlayer(rx, x)`(돔 판정), 레드 충격파·킹 낙하/충격파 판정을 돔으로 교체, 킹 낙하 예고에 `shockmark` fx(반지름 115) 추가, `kingRect()` 3페이즈 26×26(헤롱헤롱 26×22), `rt.cutscene` + `beginCutscene/updateCutscene/endCutscene`, `startPhase2`/`startPhase3` 컷신 연동, 입력·피해 가드, `decomposeStone(key, count, targetKey)` / `decompTargets(key)`, `debug.cutscene`·`debug.kingHit`·`debug.skipCutscene()`.
- `js/art.js`: `drawShockMark` 반타원 돔 경고(진행률 채움·테두리·화살표), `drawShockFx` 높이 비율 0.55, `drawKingFinal` 26×26, `drawBossCutscene`(p1to2 부풀기→폭발 플래시·링·스파크·파편 / p2to3 검은 점액 소용돌이 합체), `drawPixelRing` 헬퍼.
- `js/render.js`: 컷신 중 b_* 초기 숨김·HP바 숨김, `Art.drawBossCutscene` 호출, 컷신 자막, 몬스터 HP 텍스트 `Fmt.num`.
- `js/ui.js`: `f2 = Fmt.num`, `fprob = Fmt.prob` 전역 적용(HUD·상태·가방·상점·툴팁·교환·퀘스트·보상·보스바·강화 창), 분해 결과 선택 창 `★1~★(원본−1)` 목록(획득 개수 `.sp-gain` ×N 표시) + 결과 칸 `resOk` 처리, 개수 팝업 `[+10][+100][Max]` 3버튼만.
- `index.html`: `?v=20261228m` (10곳).
- `css/style.css`: `.sp-gain` 스타일.

### 항목별 수정 내용
1. 충격파 경고 = 실제 판정 돔(반타원) · 범위 1.25배(레드 57.5 · 킹 115 · 블랙 레드 86.25) · 높이 0.55×반지름.
2. 킹 3페이즈 크기 26×26(점프 40px로 회피) · 히트박스 일치.
3. 페이즈 전환 컷신(1→2 1.9초 분열 · 2→3 2.0초 합체) · 무적·입력 잠금 · 정상 복귀 · 재접속 호환.
4. 블랙 3종 = 원본 1.5배(135/18 · 225/45 · 540/67.5 · 충격파 60/86.25) · 간격·속도·드랍·분열체 유지.
5. 강화석 목표 등급 선택 분해 `입력 × 2^(원본−목표)` (★5 1개 = ★4 2 · ★3 4 · ★2 8 · ★1 16).
6. 개수 팝업 `[+10][+100][Max]` 만(현재 값에 추가·클램프).
7. 숫자 표시 전역 규칙(1자리 내림 · 확률만 2자리 내림 · k/m 축약 · 실제 값 유지).
8. 레드 슬라임 EXP·전리품 5 고정 — 원인 `MONSTERS.shard.exp = 4`(분열체 4마리 각 +4) → `5`로 수정(총 25 EXP).
9. 레벨업 공식 19n 확정(HP `(n²+19n)/2+100` · ATK `(n²+19n+100)/10`, Lv6 160부터 기존 ×1.1 표와 다름) · `+1e-9` EPS 보정.

### 테스트 결과 (모두 PASS)
- 신규 `tests/test_round12_20261228.py` **54/54** · `verify_formulas.py` ALL PASS.
- 회귀: `test_full` 118/118 · `test_fix_20261227` 69/69 · `test_round9_spec_20261228` 113/113 · `test_round6_20261228` 88/88 · `test_round7_20261228` 66/66 · `test_polish_20261228` 69/69 · `test_stone_unarmed_20261228` 57/57 · `test_round5_20261228` 36/36 · `test_round8_20261228` 25/25 · `test_red_balance_20261228` 17/17 · `test_quickslot_potion_20261228` 35/35 · `test_round11_bron_ui_20261228` 45/45 · `test_round11_skill_dash_20261228` 14/14 · `test_mobile` 13/13.
- 스크린샷(`/workspace/work/slime-rpg-shots/`): `r12_red_warning_dome.png`, `r12_red_shock_dome.png`, `r12_king_warning_dome.png`, `r12_king_shock_dome.png`, `r12_cutscene_p1to2_*.png`, `r12_cutscene_p2to3_*.png`, `r12_king_p3_small.png`, `r12_decomp_picker.png`, `r12_decomp_4slot.png`, `r12_decomp_result.png`, `r12_count_popup.png`, `r12_level_hud.png`, `r12_status_lv15.png`, `r12_enhance_probs.png`.
- 라이브 `test_live.py` (GitHub Pages, 최종 커밋 `84a9777` · `?v=20261228m`): **55 / 55 PASS** — R12 라이브 스팟(Fmt·19n·블랙 1.5배·분열체 EXP 5·킹 충격파 115·3페이즈 26×26·컷신 p1to2/p2to3) 포함.
