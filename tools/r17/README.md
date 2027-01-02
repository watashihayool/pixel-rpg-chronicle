# tools/r17 — 라운드 17 메이플풍 3/4 SD 손그림 픽셀 스프라이트 스튜디오

`js/art.js` 꼬리의 `R17` 스프라이트 데이터(43프레임 = 플레이어 29 + NPC 14)를 **다시 굽는** 파이썬 파이프라인입니다.
게임 런타임은 굽힌 레이어를 블릿만 하므로, 그림을 고치려면 여기서 다시 굽고 `apply_to_repo.py` 로 `js/art.js` 꼬리를 교체합니다.

> **라운드 19 (`?v=20270101g`) 폴리싱 반영** — 규격(88×80 · 기준점 42,73 · 프레임 43 · 레이어 8종)은 그대로 두고
> ① 머리 생성기를 `player_head.build_head()` 하나로 통합(플레이어·NPC 6인 공용) ② 실루엣 외곽선 1px 정리 + 셀렉티브(컬러드) 아웃라인
> ③ 내부 명암 그라데이션·수동 AA ④ 29프레임 머리 높이·목 정합 교정 ⑤ 보호구·NPC 의상 곡선 폴리싱.

## 파일
| 파일 | 역할 |
| --- | --- |
| `r17lib.py` | 픽셀 캔버스(`Spr`) — ASCII 파츠·원·캡슐·외곽선·시트 미리보기 |
| `player_pal.py` | 플레이어 팔레트(셀렉티브 아웃라인 `O`/`o` + 라운드 19 새 톤 `7` 란닝구 소프트 셰이드 `#eef1ee` · `@` 밝은 옷 셀아웃 `#b39a86` · `#` 데님 셀아웃 `#3d5c8c` · 3~5단 램프 · 보호구 4종 색 · 몽둥이 나무 3단) |
| `player_head.py` | **공용 머리 생성기 `build_head()`** — 타원 돔(1px 곡선 외곽선) + 3단 광택 아크(h→J→G) + 열당 ±1px `FRINGE_P` 앞머리 웨이브 + `TAIL` 옆머리 띀 + 타원 얼굴(오른쪽 그늘·아래 턱 그늘) + 눈(하이라이트 2×2·아이리스 그라데이션) + 눈썹·코·입·홍조. 플레이어는 `build(expr)`, NPC 는 `build_head(dome=, bangs=…)` 로 공유 |
| `player_rig.py` | 프레임 조립(68×64 작도 → 88×80 프레임): 몸통(원통 그라데이션 `shade_torso`)·반바지 ASCII + 둥근 캡슐 팔/다리 + 단화 + `selout()`(옷 경계 셀아웃: 흰 옷→`@`, 데님→`#`) + `make_helmet()`(머리 돔 중심에 맞춘 안전모) + 몽둥이 레이어 |
| `player_club.py` | 굵은 나무 몽둥이 — 각도별 래스터(그립 감개·옹이·하이라이트·외곽선) |
| `player_poses.py` | 29프레임 포즈: idle 3 · walk 4 · jump/fall/land/hurt · attack_over 6 · attack_rise 6 · skill 6 — **모든 프레임 `hy = wy − 34`, `hx = 목 중심 − 17`(턱 중심이 목 중심보다 0.6px 왼쪽)로 정렬** |
| `npc_pal.py` · `npc_rig.py` | NPC 6인(마커스·브론·알데릭·실비아·스누즈 섬/앉음·경호원) + 눈 깜빡임 프레임. 머리는 `build_head` 공유, `_fin()` 에서 `selout` 적용 |
| `export.py` | 레이어 → `_r17_data.js` (프레임·팔레트·손 피벗 메타) |
| `tail_template.js` | `js/art.js` 에 들어가는 R17 런타임 코드 템플릿(`__R17_DATA__` 자리표시자) |
| `apply_to_repo.py` | `_r17_data.js` + 템플릿 → `js/art.js` 꼬리 교체 |
| `preview.py` | 확대 시트 미리보기(리파인용) |

## 다시 굽기
```bash
cd tools/r17
python3 export.py              # → _r17_data.js
python3 apply_to_repo.py       # → ../../js/art.js 꼬리 교체
python3 preview.py attack      # (선택) _poses_attack.png 미리보기
```

## 라운드 19 리파인 메모
- **머리 실루엣**: 옛 `r>0.88 → O`(2~3px 뭉침) 대신 마스크 경계에 1px 외곽선을 한 겹만 — 실측 최대 연속 외곽선 6px → 3px, 평균 1.84 → 1.19.
- **광택 아크**: `rd`·각도 밴드로 G(심지) ← J ← h(바깥) 3단 아크 한 줄. 끝은 가늘게.
- **앞머리**: `FRINGE_P` 는 이웃 열 차이가 1px 이하인 웨이브(깊은 곳 x≈4~5·16·23, 얕은 곳 x≈11~12·19~20·27) — 예전 2px 점프가 만들던 톱니 제거.
- **셀렉티브 아웃라인**: `selout()` 이 `o` 외곽선을 안쪽 옷색에 맞춰 바꾼다(살갗·머리·가죽·장화에 닿으면 `o` 유지).
- **안전모**: 옛 27×12 ASCII 는 머리 중심보다 2px 왼쪽이었다 → 돔 타원(15.4, 12.3, 13.75, 12.0)에 맞춘 셸 + 챙(10~11행)으로 재작도.
- **자세 정합**: 공격 프레임의 머리 `hy` +1px 처짐, 목↔턱 3~4px 어긋남을 전부 −0.6px 로 통일(피격 반동만 +2.4 유지).

## 라운드 20 리파인 메모 (2027-01-02 · `?v=20270102a`)
하율 님 요청 **"캐릭터 좀만 더 자연스럽게 신경써줘"** — 규격·프레임·팔레트 키는 그대로 두고 실루엣·연결·표정을 다듬었습니다.
- **앞머리**: 이마를 드러내는 얕은 구간(y 10~11)과 눈썹 위로 흘러내리는 락 3개(관자놀이 x≈4~5 · 가운데 x≈15~16 · 오른쪽 x≈24~25)로 다시 잡은 `FRINGE_P`(이웃 열 ±1px 유지). 옆머리 `TAIL` 은 굵은 기둥 → 볼 옆으로 가늘게 흘러내리며 끝이 좁아지는 잔머리(24행 1px).
- **머리 광택**: 머리띠처럼 보이던 3단 아크 → 왼쪽 위 짧은 하이라이트 한 줄(J) + 밝은 점(G, 3px) + 아래 h 한 줄.
- **눈**: 네모난 블록 → 위 눈꺼풀 한 줄(`.EEE.`) + 2×2 흰 하이라이트 + 아래·오른쪽으로 밝아지는 홍채(`EWWII / EWWII / EIIii / .Eii.`). 눈꺼풀 컷을 `(기본, 기울기)` 두 값으로 분리해 힘준 눈이 자연스럽게 비스듬해집니다. 눈썹은 3px 아치(기본 `brow_y` 13).
- **표정**: 입꼬리 올라간 6px 미소(`m M M m` + 양 끝 m), 홍조는 볼 옆 3px(`b B b`)로 한 줄 내려 눈과 분리.
- **몸통·어깨**: `TORSO` 2·3행을 1px씩 좁혀 둥근 어깨 경사, `SHORTS` 8행 → 6행(허벅지가 드러나 반바지로 읽힘), `shade_torso` 는 점박이 없이 오른쪽 3열 그라데이션 + 밑단 두 줄.
- **팔**: 기본 폭 4.2 → 3.6·손 2.6 → 2.4, 어깨 기준을 몸통 어깨선(`ty+4`)에 맞춤, 포즈별로 `hw` 를 안 준 경우의 기본값도 3.6 으로 통일.
- **시어**: `torso_rows_shift` 를 정수 픽셀 이동(`int(round(lean*t))`)으로 바꿔 기울인 프레임의 몸통 구멍(배경색 점) 제거.
- **NPC**: 알데릭 — 2~3px 링 → 정확히 1px 얇은 둥근 안경(0.90~1.07 밴드, 렌즈는 비워 눈이 보임) + 장부를 몸 옆 낮게(9×11). 브론 — 콧수염·수염을 입이 보이는 턱수염으로 다시 그리고(가장자리 `d`), 망치는 손(45,44)에 자루를 쥐고 머리 크기 14×9로 줄여 각도 −1.18rad. 마커스 — 턱선 수염 + 세워 든 검(칼날 세로·가드·폼멜). 실비아 — 9마디 가는 랕기 + A라인 스커트 주름. 경호원 — 돔 타원(15.4, 9.6, 12.9, 8.2) 반구 모자 + 챙. 스누즈 — 얇아진 감은 눈·둥근 어깨 로브. 전 NPC 발밑 그림자 `ground_shadow`.

## 라운드 21 메모 (2027-01-02 · `?v=20270102b`)
하율 님 요청 **“캐릭터 좀만 더 열심히 해줘 솔직히 바뀐게 없즎아”** — 1~2px 손질이 아니라 전면 재작성.
- `player_head.py`: 3/4 측면 실루엣(`TOP`·`FRINGE_P`·`LOCKS_P`·`TAIL`·`AHOGE_P`) · 왼쪽 가르마(`D`)에서 흘러내리는 끝 갈라진 앞머리 락 3갈래 · 작은 세로 타원 눈 3×4(`EYE_NEAR`/`EYE_FAR`, `EYE_NEAR_FOCUS`, `EYE_HURT`, blink) · 4px 아치 눈썹 · 1px 코 · 작은 미소 · 2px 홍조. `build_head(top=, fringe=, locks=, tailmap=, eye_n=, eye_f=, brow_y=…)` 를 플레이어·NPC 6인이 공유.
- `player_rig.py`: 20칸 `TORSO`(둥근 어깨선 흰 티) · `make_shorts()`(하늘빛+흰 가로 줄 2 + 커프스 + 허리 끈 + 포켓, 오른쪽 'o' 셀아웃) · `BOOT`/`SNEAKER` 11×6 · `draw_arm()` 이 어깨 5px 를 흰 티 소매로 덮는다 · `make_helmet()` 새 정수리(리브·앞챙) · `make_vest()` 반사띠 2+1줄·지퍼.
- `player_poses.py`: 걷기 4프레임 큰 보폭 스트라이드 + 팔 스윙, `over3` lean 6 · `over4` lean 5 · `skl3` lean 7 (`hx` 재정렬, `hy=wy−34` 유지).
- `npc_rig.py`: `npc_head_blinkable()` 래퍼 · `add_beard()`(neat/full) · 마커스(판금·견갑 금테·망토·장검) · 브론(민소매 근육 팔·앞치마·어깨 뒤 망치) · 알데릭(테두리 픽셀 링 안경 `_ring`·조끼·넥타이·장부) · 실비아(긴 머리·땋은머리·앞치마 원피스·물약) · 경호원(투구 볏·방패·창 `_spear`) · 스누즈(`_snooze_hat` 별 마법사 모자·감은 눈·수염·수정 지팡이, 앉음/섬).
- 다시 굽기: `python3 export.py && python3 apply_to_repo.py` → `../r18`: `python3 export.py && python3 apply_to_repo.py` (R18 블록 sha256 동일 확인).

## 라운드 22 메모 (2027-01-02 · `?v=20270102c`)
하율 님 요청 **“머리랑 따로 놀고 그렇잖아”** — 머리·목·몸통 일체화와 전 프레임 마감.
- `player_head.py`: `CHIN_CX, CHIN_Y = 17.4, 24.6` 턱 기준점 · `tilt_sprite(spr, tilt, pivot, top_y)` 행별 정수 가로 시어 · `build_head(..., tilt=0.0)` · `build(expr, tilt)`. 두개골 돔 `TOP`(5~27열 · 정수리 y=2 · 이웃 차 ≤3px) · 헤어라인 `FRINGE_P` 이웃 ±1px · 락 `LOCKS_P` 3갈래 · 목선 `TAIL {6:(13,15),7:(15,18),8:(18,21),9:(19,20)}` · `AHOGE_P {(18,1),(19,1),(20,1)}`. outline 을 y=26 까지 허용(턱 밑선).
- `player_rig.py`: `TORSO` 크루넥 구멍(9~13열, 행0~3·행4 10~12열, `@` 테두리) · `torso_dx(wx)` · `head_frame(p)` (ty·shoulder_x·neck_x·chin_y·hx·hy·tilt·collar_y) · `neck_center_col` · `_neck_cell` · `draw_neck` · `neck_straight` · `pose()` 가 `hx,hy` 를 유도하고 `neck_x, chin_y` 기록 · `make_helmet` 새 돔(17.0,12.2,12.5,11.6) · `make_vest` 넥라인 테두리 보존 · `build_layers`: 목→몸통→머리(`tilt`)→앞팔, 안전모에 같은 `tilt_sprite`.
- `player_poses.py`: `hx/hy` 제거 → `head_fwd`(기본 0 · hurt +3) · `head_dip`(−1 jump/skl2/rise3/rise4, +1 land/hurt/over3/over4/rise1/skl3/skl4/idle1/walk1/walk3) · `tilt`(over3·skl3 +3, over4 +3, walk0/2 +2, over1/rise1/skl1 −2, hurt/rise3 −2 …).
- `npc_rig.py`: 헤어 맵 6인 새 돔 기준 재작성 · `fr.paste(R.neck_straight(35, 33, 42, 36))` 목을 몸통보다 먼저 · `fr.paste(head, 18, 11)` · 스누즈 `hy0 = 11 + LIFT`.
- 다시 굽기: `python3 export.py && python3 apply_to_repo.py` → `../r18`: `python3 export.py && python3 apply_to_repo.py` (R18 블록 sha256 동일 확인).
- 검증: `tests/test_round22_head_body_unity_20270102.py` (16/16) — 29프레임 넥라인 구멍 빈칸 0 · 목 노출 ≥6px · 턱↔목 중심 정렬 · tilt 분포 · 돔 실루엣 · 보호구 정합.

## 라운드 23 메모 (2027-01-02 · `?v=20270102d`)
하율 님 요청 **“머리 및 머리카락좀 어떻게 해봐 / 캐릭터 엄청 역동적으로 안해도 되니까 매끄럽게만”** — 머리 가로 시어를 전면 폐기하고 두상·머리카락을 매끄러운 원호로 다시 구웠습니다.
- `player_head.py`: **`tilt_sprite()` 삭제 · `build_head()`/`build()` 에서 `tilt` 인자 제거**(`build(expr='normal')`). `TOP` = 원호 표 `{6:9, 7:8, 8:7, 9:6, 10:5, 11:4, 12:4, 13:3, 14..20:2, 21:3, 22:4, 23:4, 24:5, 25:6, 26:7, 27:8, 28:9}` (23열 · 정수리 y=2 · 이웃 차 ≤1). `FRINGE_P` = 열별 한 줄기 머리선 `{6:13, 7:16, 8:19, 9:20, 10:15, 11:12, 12:11, 13:10, 14:10, 15:10, 16:11, 17:12, 18:12, 19:11, 20:10, 21:10, 22:10, 23:11, 24:12, 25:14, 26:16, 27:16, 28:13}`. `LOCKS_P = []` · `TAIL = {}` · `AHOGE_P = set()`(삐침 폐기). `face_mask()` 턱 U자(24행 13..22 · 25행 15..20). 셰이딩: 3톤(H/h/d) + `J` 밴드 + `G` 3px(`(15,3),(16,3),(17,3)`), 가르마 결 한 줄.
- `player_rig.py`: `head_frame()['tilt']` 는 항상 `0.0` · `PH.build(p['expr'])` · `make_helmet()` 무시어 그대로.
- `player_poses.py`: 모든 `tilt=` 제거, 차분한 `lean`(`over3/skl3 3 · over4/skl4 2 · over1 -1 · rise3 2 · walk 1/0 · hurt -1`) · `hurt head_fwd 1.5`.
- `npc_rig.py`: NPC 6인 머리선 표 전면 재작성(돔 열 6..28 · 이마 창 ≤2px · 1px 바늘 0 · LOCKS/TAIL 없음). 브론 `TOP` 1칸 높음(y=1) · 실비아 6~8·26~27열 19~25행.
- 다시 굽기: `python3 export.py && python3 apply_to_repo.py` → `../r18`: `python3 export.py && python3 apply_to_repo.py` (R18 블록 sha256 동일 확인).
- 검증: `tests/test_round23_smooth_head_hair_20270102.py` (17/17) — 전 29프레임 tilt==0 · 안전모 전 프레임 동일 · 두상 원호·머리선 곡선 실측 · NPC 6인 헤어 표 · 킹슬라임 sha256 불변.
