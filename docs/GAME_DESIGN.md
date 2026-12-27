# GAME_DESIGN — 기획안 v0.1 대응표

이 문서는 『2D 횡스크롤 RPG 게임 개요서 (기획안 v0.1)』(지역 1)의 절별 내용이 코드 어디에 어떻게 구현됐는지 정리합니다.

## 1. 게임 기본 정보
- 판타지 성장형 RPG · 2D 횡스크롤 · 실시간 전투 · 좌우 이동/점프 · 레벨업/무기 구매/무기 강화 · 개체별 고정 위치 스폰 · 자동 메인 퀘스트 + NPC 서브 퀘스트.
- 현재 지역 1, 최대 레벨 15. 플레이 사이클: 마을 → 사냥터 → 성장 → 보스 → (다음 마을 = 미개발 안내).

## 2. 조작 및 전투
| 조작 | 구현 |
| --- | --- |
| A / D, ← / → | `Engine.updatePhysics` — 초당 4타일(64px/s) |
| Space | `rt.jumpReq` → `vy = −√(2·g·h)` (g=1150, h=40px → 점프 약 2.5타일) |
| 마우스 좌클릭 | 캔버스 `pointerdown` → `Engine.attack()` · 누르고 있으면 `UI.attackHeld()`로 공속마다 반복 |
| 마우스 우클릭 | `contextmenu` 차단 후 `Engine.skill()` |
| 1 / 물약 버튼 | `Engine.usePotion()` |

- 공격은 캐릭터가 바라보는 방향(`P.facing`)의 히트박스로 판정, 점프 중에도 가능(공중에서 `attack()` 호출 가능).
- 기본 공격 주기 = `1 / (1 + 무기 공속 증가)` 초.
- 몬스터 공격은 **모션(예고)과 판정 분리**: 그린/분열체는 움찔+점프 예고 후 착지 히트박스, 옐로우는 0.55초 예고 후 가시 투사체, 레드는 0.5초 준비 후 돌진 히트박스, 킹은 압축→도약→착지 마커→낙하→충격파. 예고 중에는 몸이 커지거나 깜빡입니다.

## 3. 지역 및 사냥터
- `js/world.js` `MAP_DATA` — town(60타일) · meadow(72) · swamp(72) · nest(72) · boss(42타일).
- 입장 조건·해금 없음: 각 맵 좌우 끝 포탈 존(폭 10px)에 닿으면 자동 이동, `portalLock` 0.7초로 왕복 방지.
- 3-1 개체별 스폰: `green_A~E`(초원 214/388/572/748/986) · `yellow_A~C`(습지 306/590/852) · `red_A~B`(둥지 372/868). 각 개체 런타임/세이브에 `alive · hp · respawnAt(epoch ms)` 보관. 맵 전환 시 살아 있는 개체만 제자리로 복귀하고 처치 상태·타이머·HP는 유지.
- 리스폰: 그린 10초 · 옐로우 12초 · 레드 15초(분열체 전멸 후 시작). 다른 개체는 영향 없음.
- 3-2 분열: `killMonster()`에서 레드/블랙 레드 처치 시 분열체 4마리 생성(위치 ±21/±7). 분열체 사망 시 `killShard()` — 보상 0, 전멸 시 원본 `respawnAt` 설정. 보상(EXP·점액·5% 빛나는 전리품)은 원본 처치 시 1회.
- 3-3 보스: 보스방 중앙 고정(336px) · 1마리 · 2페이즈 · 처치 완료(2페이즈의 3종+분열체 전멸) 후 300초 뒤 재등장.

## 4. 몬스터 능력치 (`CFG.MONSTERS`)
그린 90/12/1.8/3EXP/10초 · 옐로우 70/24/2.5/6EXP/12초 · 레드 300/40/2.4/15EXP/15초 · 분열체 24/9/1.5/0 · 킹 1200/52(착지)/30(충격파)/~4.5초/100EXP/300초 · 블랙 그린 300/22/1.8 · 블랙 옐로우 250/28/2.3 · 블랙 레드 450/40/2.2→분열체 50/12/1.5. 공격력은 방어력 적용 전 수치이며 플레이어 피해 `max(1, atk − DEF)`.

킹 슬라임 1페이즈 상태 기계 (`updateKing`): `idle → compress(0.45s) → leap(0.5s, 높이 120px) → mark(0.65s, 착지 위치 targetX = 플레이어 x 고정, 붉은 기둥 예고) → fall(수직 낙하) → shock(0.45s, 반경 92px 확산) → recover(0.5s) → idle(cd 4.5s)`.
- 착지 판정: `|P.x − k.x| < 40` 이고 플레이어가 지면 근처 → 52 피해, `hitDirect = true`.
- 충격파 판정: `hitDirect`가 아니고 충격 반경 안 지면 플레이어 → 30 피해. 두 피해 중복 불가(테스트로 검증).
- 2페이즈: `startPhase2()` — 블랙 3종을 중앙 −96/0/+96에 배치, 초기 공격 타이머 0.6/1.3/2.0초로 엇갈림. `checkBossDefeat()`가 3종+분열체 전멸을 확인하면 `kingDefeated()`(100 EXP, 칠흑빛 점액 1, 빛나는 칠흑빛 5% 1회, 5분 타이머, 메인 퀘스트 3 완료).

## 5. 플레이어 성장
- `CFG.statsAt(lv)` = HP 100+10(lv−1) / ATK 10+2(lv−1) / DEF 2+⌊(lv−1)/3⌋ (표 1~15 일치).
- `CFG.expNeed(lv)` = 150+45(lv−1)+10(lv−1)(lv−2) → 150,195,260,…,2295. Lv.15는 `Infinity`(최대).
- `gainExp()` — 다단 레벨업 처리, 레벨업 시 HP 전부 회복, Lv.15 초과 경험치 무시.
- 기본값: 공속 1/s · 이속 4타일/s · 점프 2.5타일 · 물약 최대 HP 30% · 최대 3개.
- EXP: 그린 3 · 옐로우 6 · 레드 15 · 킹 100(2페이즈 완료 시) · 분열체 0 · 블랙 3종 0.

## 6. 무기 시스템
- `CFG.GRADES` — BASIC(0★) · COMMON(1★, 일반 강화석, 계수 1) · UNCOMMON(2★, 정제, 2) · RARE(3★, 희귀, 3) · EPIC(4★, 영웅, 5) · LEGEND(5★, 전설, 8). 상위 등급은 상수/구조만 있고 획득 수단 없음(무기 뽑기권 보류).
- `CFG.WEAPONS.STICK` — BASIC · atk +5 · 가격 PROVISIONAL · 강화 가능 · 고유 스킬 `STICK_SKILL` · 추가 능력 `PROVISIONAL.STICK_ADVANCED_STATS`(전부 0, 미정).
- `playerStats()` — 최종 ATK = 레벨 ATK + `Enhance.weaponAtk(5, enh)`. 추가 능력은 `Enhance.bonusStat(기본값, enh, 확률형여부)`로 강화 반영.
- `dealDamage()` — 치명타 확률 굴림 시 ×1.5, 방어력 관통은 `몬스터DEF × (1 − 관통%/100)` 만큼 무시(몬스터 DEF는 기획서상 없어 0), 화상 확률 성공 시 3초간 초당 최종 ATK 5% 지속 피해(`tickBurn`, 0.5초 단위).

## 7. 무기 강화 (`CFG.Enhance`, `Engine.enhanceWeapon`)
| 함수 | 식 |
| --- | --- |
| `atkPct(n)` | `5·n(n+1)` % |
| `addPct(n)` | `0.5·n(n+1)` % |
| `fixed2(x)` | `Math.floor(x*100)/100` (표시 전용) |
| `successRate(n)` | `100 / (1 + 0.0075·n(n−1))` |
| `destroyRate(n)` | n≤5 ? 0 : `20(1 − e^(−0.08(n−5)))` |
| `failRate(n)` | `100 − successRate − destroyRate` |
| `stoneCost(n,C)` | `Math.ceil(C·(1 + 0.1(n−1) + 0.02(n−1)²))` |
| `weaponAtk(base,n)` | `base·(1 + atkPct(n)/100)` (정밀값) |
| `bonusStat(base,n,isChance)` | `base·(1 + addPct(n)/100)` (확률형 min 100) |

- 굴림은 `roll = Math.random()*100`. `roll < Ps` 성공(+1) · `roll < Ps+Pd` 파괴(무기 삭제·장착 해제) · 그 외 실패(유지). 강화석은 세 결과 모두 소모. `Ps/Pd/Pf`는 버림 전 정밀값으로 판정합니다.
- 키스톤을 막기 위해 단계 제한은 없습니다.
- UI(대장장이 패널)는 다음 단계 n의 성공/실패/파괴 확률(`fixed2`), 공격력 변화(`+n → +n+1`), 누적 증가율, 필요/보유 강화석, 결과 로그를 표시합니다. 강화는 대장장이 곁(52px)에서만 실행됩니다.
- BASIC 막대기의 강화석 종류/계수는 미정이므로 `PROVISIONAL.BASIC_ENHANCE_STONE='common'`, `BASIC_ENHANCE_COEFF=1`로 분리하고 UI에 "임시 설정(기획서 12절)"이라 표기.

## 8. 아이템·재화
- `CFG.ITEMS` — slime_green(3G) · slime_yellow(6G) · slime_red(15G) · slime_black(임시 100G, `protectedMin:1`) · shiny_*(30/60/150/1000G, `shiny:true`, `stone` 매핑).
- 5% 빛나는 전리품: `killMonster()`에서 `Math.random() < 0.05` → `addItem(ITEMS[drop].shinyDrop, 1)`. 분열체는 `killMonster`를 타지 않아 판정 없음. 킹은 완전 처치 시 1회.
- 판매: `Engine.sellItem(key, qty)` — `itemSellable()`은 보호 수량(`protectedMin`)을 뺀 초과분만 허용(칠흑빛 점액 최소 1개 보호).
- 교환: `Engine.exchangeShiny(key)` — 10개 소모 → `SHINY_STONE_FAMILY[key]` 강화석 10개.

## 9. 마을 NPC 6명 (`SL.World.NPCS`, `js/ui.js`)
무기 상인(shop) · 대장장이(smith) · 전리품 상인(loot) · 물약 상인(potion) · 마을 주민(quest) · 여행자(quest).
캔버스 클릭/탭(또는 모바일 「대화」 버튼, 데스크톱 하단 근접 프롬프트)으로 대화 → 역할별 상점/강화/퀘스트 패널. 픽셀 초상화 + 대사.

## 10. 퀘스트 & 스토리
- 메인 (`CFG.MAIN_QUESTS`, `completeMain`) — NPC 보고 없이 자동 진행.
  1. 초록샘 마을 (시작 즉시 완료) → 2. 수상한 슬라임 (그린 슬라임 5마리 처치) → 3. 초원의 왕 (킹 2페이즈 처치 + 칠흑빛 점액) → 4. 새로운 길 (봉인된 길 개방 → 지역 2 미개발 안내).
- 서브 (`CFG.SUB_QUESTS`, `acceptSub` / `reportSub`) — `available → active → ready → done` 상태, 같은 NPC의 다음 퀘스트는 보고 후 해금. 수집형은 보고 시 아이템 차감.
- 스토리 문구: 초록샘 마을 주변 슬라임이 공격적으로 변했고, 가장 깊은 곳의 킹 슬라임이 칠흑빛 점액(오래된 길목을 작동시키는 힘)을 가지고 있다는 가벼운 흐름.

## 11. 보류 항목
무기 뽑기권 · 무기 파괴 방지권 · 전직 · 지역 2 이후 · 레벨 확장 · 상위 강화석 획득 — 모두 미구현. (레벨 확장만 `PLAYER.maxLevel=15` 상수로 닫혀 있고, 강화석 5등급 상수·교환 매핑은 준비.)

## 12. 미정 항목 (`PROVISIONAL`)
`js/config.js` 상단 `PROVISIONAL` 블록 — README의 "미정 항목 임시 설정" 표와 1:1. 코드·UI·README·개발 보고 모두에서 "임시 설정(기획서 12절)"으로 구분 표기.

## 13. 방향성 체크
사냥(고정 위치 개체·개별 리스폰) · 성장(레벨·무기 구매·무한 강화) · 수집(점액·빛나는 전리품·강화석·무기) · 탐험(사냥터 4곳+마을, 이전보다 강한 몬스터·보스)의 네 축을 그대로 구현.
