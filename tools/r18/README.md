# tools/r18 — 라운드 18 킹 슬라임 픽셀 스튜디오 (메이플풍 로열 에메랄드 젤리 보스)

`js/art.js` 의 `R18` 스프라이트 데이터(대형 10프레임 + 3페이즈 미니 킹 7프레임)를 **다시 굽는** 파이썬 파이프라인입니다.
게임 런타임은 굽힌 레이어를 블릿만 하므로, 그림을 고치려면 여기서 다시 굽고 `apply_to_repo.py` 로 `js/art.js` 의 킹 블록을 교체합니다.

## 파일
| 파일 | 역할 |
| --- | --- |
| `r18lib.py` | 픽셀 캔버스(`Spr`) — 좌표→팔레트 문자, 아웃라인, 미리보기 |
| `king_pal.py` | 팔레트 `k`(로열 에메랄드-틸 몸통 · 청록 아웃라인 · 골드 5단 왕관 · 밤색 왕관 외곽 · 루비/사파이어/에메랄드 · 눈/입) + `r`(광폭화 크림슨-바이올렛, `RAGE_MAP`) |
| `king_body.py` | 젤리 돔 래스터: 타원 돔 + 쿠션형 바닥 접지 + 셀 밴드(빛 필드+가장자리 가중) + 바닥 투과광 림 + 초승달 글로스 + 기포 + 접지 점액 + 셀렉티브 아웃라인 |
| `king_face.py` | 표정 세트: 각진 눈썹 · 골드 링 눈동자 + 흰 하이라이트 2개 · 입(idle 도도한 미소 / focus·slam 이빨 활짝 / roar·jump 크게 벌린 아가리 / hurt `><`) · 볼 홍조 |
| `king_crown.py` | 입체 곡선 금관: 5봉우리(가운데 최고) + 금구슬 팁 + 밴드 그라데이션 + 진홍 벨벳 아치 + 루비/사파이어/에메랄드 보석 + 리벳 + 밤색 외곽 |
| `king_mini.py` | 3페이즈 미니 킹: `dizzy`(26×22 몸통 + 기울인 작은 왕관 + 분홍 X 눈 + 별) · `roll`(26Ø 공 + 회전하는 금빛 왕관 띠·보석 + 작은 눈) |
| `king_art.py` | 프레임 조립(몸통 → 셀 밴드 → 림 → 글로스 → 기포 → 얼굴 → 아웃라인 → 접지 → 왕관 그림자 → 왕관) |
| `king_frames.py` | 프레임 정의(`BIG`: idle0~3·squash·jump·slam·recover·hurt·roar) + 미니 7프레임 조립 |
| `export.py` | 프레임 레이어 ASCII → `_r18_data.js` (프레임·팔레트·왕관 밑단 `cb`·보석 글린트 `gl` 메타) |
| `king_block.js` | `js/art.js` 에 들어가는 R18 런타임 템플릿(`__R18_DATA__` 자리표시자) — r18Bake/r18DrawSet/r18Flash/r18DrawScaled/r18GemGlint/r18RageAura/r18KingFrame + drawKing/drawKingFinal/drawKingBody/drawKingCrown |
| `apply_to_repo.py` | `_r18_data.js` + `king_block.js` → `js/art.js` 킹 블록 교체 + `SL.Art` 공개 목록 추가 |
| `preview.py` | 보스방 배경색 위 확대 미리보기 (`python3 preview.py big|mini|all`) |

## 다시 굽기
```bash
cd tools/r18
python3 export.py            # → _r18_data.js
python3 apply_to_repo.py     # → ../../js/art.js 킹 블록 교체
python3 preview.py big       # (선택) _preview_idle0.png … 미리보기
```
`apply_to_repo.py` 는 기본으로 이 저장소(`tools/r18/../..`)의 `js/art.js` 를 고칩니다. 다른 경로는 `RPG_REPO=/path` 로 지정합니다.
