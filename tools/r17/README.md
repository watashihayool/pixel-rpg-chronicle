# tools/r17 — 라운드 17 메이플풍 3/4 SD 손그림 픽셀 스프라이트 스튜디오

`js/art.js` 꼬리의 `R17` 스프라이트 데이터(43프레임 = 플레이어 29 + NPC 14)를 **다시 굽는** 파이썬 파이프라인입니다.
게임 런타임은 굽힌 레이어를 블릿만 하므로, 그림을 고치려면 여기서 다시 굽고 `apply_to_repo.py` 로 `js/art.js` 꼬리를 교체합니다.

## 파일
| 파일 | 역할 |
| --- | --- |
| `r17lib.py` | 픽셀 캔버스(`Spr`) — ASCII 파츠·원·캡슐·외곽선·시트 미리보기 |
| `player_pal.py` | 플레이어 팔레트(셀렉티브 아웃라인 · 3~5단 램프 · 보호구 4종 색 · 몽둥이 나무 3단) |
| `player_head.py` | 3/4 SD 머리: 둥근 돔 + 광택 아크(글로스 밴드 `#f0bc7c`) + 컬 앞머리(깊이 프로파일) + 표정 5종(open/blink/focus/shout/hurt) |
| `player_rig.py` | 프레임 조립(68×64 작도 → 88×80 프레임): 몸통·반바지 ASCII + 둥근 캡슐 팔/다리 + 단화 + 보호구 오버레이(안전모·조끼·청바지·운동화) + 몽둥이 레이어 |
| `player_club.py` | 굵은 나무 몽둥이 — 각도별 래스터(그립 감개·옹이·하이라이트·외곽선) |
| `player_poses.py` | 29프레임 포즈: idle 3 · walk 4 · jump/fall/land/hurt · attack_over 6 · attack_rise 6 · skill 6 |
| `npc_pal.py` · `npc_rig.py` | NPC 6인(마커스·브론·알데릭·실비아·스누즈 섬/앉음·경호원) + 눈 깜빡임 프레임 |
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
