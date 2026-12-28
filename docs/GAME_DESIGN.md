# GAME_DESIGN — 기획안 v0.1 대응표

이 문서는 『2D 횡스크롤 RPG 게임 개요서 (기획안 v0.1)』(지역 1)의 절별 내용이 코드 어디에 어떻게 구현됐는지 정리합니다.

## 1. 게임 기본 정보
- 판타지 성장형 RPG · 2D 횡스크롤 · 실시간 전투 · 좌우 이동/점프 · 레벨업/무기 구매/무기 강화 · 개체별 고정 위치 스폰 · 자동 메인 퀘스트 + NPC 서브 퀘스트.
- 현재 지역 1, 최대 레벨 15. 플레이 사이클: 마을 → 사냥터 → 성장 → 보스 → (다음 마을 = 미개발 안내).
- **시작 장비(2026-12-27 → 7차 명칭 정리)**: 새 게임 시작 시 `COMMON ★1` 막대기(STICK) 1개를 무료 지급하고 자동 장착(최종 ATK 15). 무기 상점의 막대기 구매(무제한 재고)는 그대로 유지. 막대기 무료 지급 이전 세이브는 `flags.starterStick`이 없으면 이어하기 시 막대기를 1개 지급·장착한다.
- **세이브 보호**: 기존 세이브가 있을 때 타이틀의 「새 모험 시작」을 누르면 확인창(`#confirm-new-yes` / `#confirm-new-cancel`)을 띄우고, 「새로 시작」을 눌렀을 때만 새 게임을 생성한다. 「취소」·Esc·바깥 클릭은 기존 세이브를 그대로 둔다. 「세이브 초기화」는 기존대로 2회 클릭 확인.

## 2. 조작 및 전투
| 조작 | 구현 |
| --- | --- |
| A / D, ← / → | `Engine.updatePhysics` — 초당 4타일(64px/s) |
| Space | `rt.jumpReq` → `vy = −√(2·g·h)` (g=1150, h=40px → 점프 약 2.5타일) |
| 마우스 좌클릭 / `[` | 캔버스 `pointerdown` → `Engine.attack()` · 누르고 있으면 `UI.attackHeld()`로 공속마다 반복. `[`(BracketLeft)도 동일(채팅 입력·모달·사망 중 차단) |
| 마우스 우클릭 / `]` | `contextmenu` 차단 후 `Engine.skill()`. `]`(BracketRight)도 동일(맨손·쿨타임·채팅·모달·사망 중 무발동) |
| 1·2·3 | 단축키 슬롯(물약 등) `Engine.useQuickSlot()` |
| Z / X / C / V | 하단 독 패널 토글 — 상태 / 무기 / 인벤토리 / 퀘스트 (채팅 입력·강화 연출 중 차단) |
| Tab | 소통창 접기/펼치기 토글 (채팅 입력 중·모달 위에서는 차단) |

- 공격은 캐릭터가 바라보는 방향(`P.facing`)의 히트박스로 판정, 점프 중에도 가능(공중에서 `attack()` 호출 가능).
- 기본 공격 주기 = `1 / (1 + 무기 공속 증가)` 초.
- 몬스터 공격은 **모션(예고)과 판정 분리**: 그린/분열체는 움찔+점프 예고 후 착지 히트박스, 옐로우는 0.55초 예고 후 가시 투사체, 레드는 0.5초 준비 후 돌진 히트박스, 킹은 압축→도약→착지 마커→낙하→충격파. 예고 중에는 몸이 커지거나 깜빡입니다.

## 3. 지역 및 사냥터
- `js/world.js` `MAP_DATA` — town(60타일) · meadow(72) · swamp(72) · nest(72) · boss(42타일).
- 입장 조건·해금 없음: 각 맵 좌우 끝 포탈 존(폭 10px)에 닿으면 자동 이동, `portalLock` 0.7초로 왕복 방지.
- 3-1 개체별 스폰: `green_A~E`(초원 214/388/572/748/986) · `yellow_A~C`(습지 306/590/852) · `red_A~B`(둥지 372/868). 각 개체 런타임/세이브에 `alive · hp · respawnAt(epoch ms)` 보관. 맵 전환 시 살아 있는 개체만 제자리로 복귀하고 처치 상태·타이머·HP는 유지.
- 리스폰: 그린 10초 · 옐로우 12초 · 레드 15초(분열체 전멸 후 시작). 다른 개체는 영향 없음.
- 3-2 분열: `killMonster()`에서 레드/블랙 레드 처치 시 분열체 4마리 생성(오프셋 `SHARD_OFFSETS = [-24, -8, 8, 24]`). 분열체 사망 시 `killShard()` — 2026-12-28 8차 통합: 레드 분열체 1마리마다 막타 플레이어에게 EXP +4 · 적색빛 점액(`slime_red`, 4G) +1 지급(블랙 레드 분열체는 보상 없음, 4마리 = 적색빛 점액 4개 = 16G), 4마리 전멸 시 원본 `respawnAt` 설정. **원본 1회성 보상(EXP 15·5% 빛나는 전리품 판정·처치 통계·퀘스트 카운트·리스폰 타이머 시작)은 분열체 4마리를 모두 처치한 시점에 `grantKillRewards()`로 원본 개체당 1회만** 지급(`r.rewarded` 플래그 · 세이브에 저장). 레드 원본 사이클에서는 적색빛 점액을 추가 지급하지 않는다(분열체 4마리가 1개씩 떨어뜨린 몫이 전부). 구 세이브 `slime_shard`는 로드 시 `slime_red`로 합산·키 삭제, 단축키 슬롯도 치환(`migrateShardItems`).
- 3-3 보스: 보스방 중앙 고정(336px) · 1마리 · 3페이즈(1페이즈 본체 → 2페이즈 블랙 3종+분열체 → 3페이즈 최후의 발악 킹 슬라임) · 최종 격퇴 후 300초 뒤 재등장. 보스 이탈 5초 디스폰 시 `“킹 슬라임” 격퇴 실패…` 공지 + 1페이즈 HP 1,200 초기화.

## 4. 몬스터 능력치 (`CFG.MONSTERS`)
그린 90/12/1.8/3EXP/10초 · 옐로우 150/30/2.5/6EXP/12초 · 레드 360/45(돌진)/40(충격파)/2.4/15EXP/15초 · 분열체 30/9/1.5/4EXP+적색빛 점액 1 · 킹 1200/52(착지)/30(충격파)/~4.5초/100EXP/300초 · 최후의 발악 킹 슬라임(3페이즈) 200/55(구르기)/헤롱헤롱 3초 · 블랙 그린 300/22/1.8 · 블랙 옐로우 250/28/2.3 · 블랙 레드 450/40/2.2→분열체 50/12/1.5. **DEF 수치 없음** — 플레이어 피해는 `max(1, atk)` 그대로 HP에서 깎인다.

킹 슬라임 1페이즈 상태 기계 (`updateKing`): `idle → compress(0.45s) → leap(0.5s, 높이 120px) → mark(0.65s, 착지 위치 targetX = 플레이어 x 고정, 붉은 기둥 예고) → fall(수직 낙하) → shock(0.45s, 반경 92px 확산) → recover(0.5s) → idle(cd 4.5s)`.
- 착지 판정: `|P.x − k.x| < 40` 이고 플레이어가 지면 근처 → 52 피해, `hitDirect = true`.
- 충격파 판정: `hitDirect`가 아니고 충격 반경 안 지면 플레이어 → 30 피해. 두 피해 중복 불가(테스트로 검증).
- 2페이즈: `startPhase2()` — 블랙 3종을 중앙 −96/0/+96에 배치, 초기 공격 타이머 0.6/1.3/2.0초로 엇갈림. `checkBossDefeat()`가 3종+분열체 전멸을 확인하면 **`startPhase3()` — 「최후의 발악 킹 슬라임」(HP 200)**: 둥근 공이 되어 플레이어 방향으로 구르기(`rollVx ±155`, 최대 1.5초/벽 충돌, 접촉 피해 55·구르기당 1회) → 멈추면 헤롱헤롱(`dizzy` 3.0초: X자 눈·별 궤도·좌우 흔들림) → 다시 구르기. 3페이즈 HP가 0이면 `kingDefeated()`(100 EXP, 칠흑빛 점액 1, 빛나는 칠흑빛 5% 1회, 5분 타이머, `flags.kingSlain=true` 후 `autoAdvanceMain()`, 막타 이름으로 격퇴 공지).
- 보스 HP UI(`#boss-bar`, `ui.js` `updateHud`): 1페이즈는 킹 슬라임 단일 바 + `현재 / 최대` 수치. **2페이즈는 단일 바 대신 블랙 그린/블랙 옐로우/블랙 레드 3종의 개별 HP 바(현재/최대·너비)** 를 즉시 갱신하고, 블랙 레드가 분열하면 `블랙 레드 분열체 — 처치 n / 4 · 남은 n마리` 진행 줄을 표시(분열 전에는 숨김, 다른 블랙 슬라임이 남아 있는 동안 4 / 4 · 0마리까지 표시). 블랙 3종이 모두 쓰러지면 보스 바를 숨김.

## 5. 플레이어 성장
- `CFG.statsAt(lv)` = HP 100+10(lv−1) / ATK 10+2(lv−1) (DEF 없음 — 6차 제거 · 표 1~15 일치).
- `CFG.expNeed(lv)` = 150+45(lv−1)+10(lv−1)(lv−2) → 150,195,260,…,2295. Lv.15는 `Infinity`(최대).
- `gainExp()` — 다단 레벨업 처리, 레벨업 시 HP 전부 회복, Lv.15 초과 경험치 무시.
- 기본값: 공속 1/s · 이속 4타일/s · 점프 2.5타일 · 물약 최대 HP 30% · 최대 3개.
- EXP: 그린 3 · 옐로우 6 · 레드 15 · 킹 100(2페이즈 완료 시) · 분열체 0 · 블랙 3종 0.

## 6. 무기 시스템
- `CFG.GRADES`(2026-12-28 7차 5단계) — COMMON(1★, 일반 강화석, 계수 1) · UNCOMMON(2★, 정제, 2) · RARE(3★, 희귀, 3) · EPIC(4★, 영웅, 5) · LEGEND(5★, 전설, 8). BASIC 없음. 상위 등급은 상수/구조만 있고 획득 수단 없음(무기 뽑기권 보류).
- `CFG.WEAPONS.STICK` — COMMON ★1 · atk +5 · 가격 PROVISIONAL · 강화 가능 · 고유 스킬 `STICK_SKILL` · 추가 능력 `PROVISIONAL.STICK_ADVANCED_STATS`(전부 0, 미정).
- **강화석 1:1 매칭**: `canEnhanceWith(def, stone)` = `stone.stars === weaponStars(def)` — 일반 ★1은 COMMON ★1 전용, 정제 ★2는 UNCOMMON ★2 전용, 희귀 ★3은 RARE ★3, 영웅 ★4는 EPIC ★4, 전설 ★5는 LEGEND ★5 전용. 엔진은 `m !== n`이면 `reason:'star'`로 거부.
- **등급별 파괴 방지권(`CFG.PROTECT`, `CFG.ITEMS.protect_1..5`, 7차)**: `★ 방지권(protect_1)` ~ `★★★★★ 방지권(protect_5)`. 각 방지권은 `stars` 이하 등급 무기에 적용(`ticket.stars >= weaponStars` · 상위 등급은 하위 무기에도 사용 가능) — ★→COMMON ★1 / ★★→UNCOMMON ★2까지 / ★★★→RARE ★3까지 / ★★★★→EPIC ★4까지 / ★★★★★→LEGEND ★5까지. `need(n) = n <= 5 ? 0 : 1` — +6 이상 파괴 판정에서 적용 가능한 것 중 **가장 낮은 등급 1장**만 소모(`CFG.PROTECT.pick`), 성공·실패 시 미차감, 무기·강화 수치 유지·실패 처리(`result:'protected'`). 미보유 시 `reason:'protect'` · `사용할 수 있는 파괴 방지권이 없습니다.`. **가격은 기존 ★ 방지권(`protect_1`) 500 G만 유지하고 ★★~★★★★★는 가격 없음(상점 미판매, 추후 결정)**. 구 세이브 `items.protect`/`protectTicket` → `protect_1` 자동 마이그레이션(`migrateProtectItems`).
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
- UI(대장장이 패널)는 2단계입니다(2026-12-28 7차 갱신): ① 무기 선택(장착 중 / 다른 무기 → 클릭 → 강화하기) → ② 강화 실행(성공/실패/파괴 확률 3칸 · 같은 별 강화석(다른 별은 `등급 불일치` 비활성) · +6 이상 **방지권 보유 현황 5종(★~★★★★★ 종류·수량·적용 가능 최저 등급)** + `파괴 방지권 사용` 체크박스 · 강화하기 · 뒤로가기). 체크박스는 0장이어도 항상 조작 가능하고, 체크 상태에서 적용 가능한 방지권이 없으면 강화 버튼 비활성 + `사용할 수 있는 파괴 방지권이 없습니다.` 안내(체크 해제 시 방지권 없이 강화 가능). 강화 연출 중에는 체크박스·버튼·강화석 비활성. 강화하기를 누르면 약 0.8초 시도 연출(중복 클릭 차단) 후 성공/실패/파괴/파괴 방지 연출이 각각 다르게 재생됩니다. 강화는 대장장이 곁(52px)에서만 실행됩니다.
- 막대기의 강화석 종류/계수는 미정이므로 `PROVISIONAL.STICK_ENHANCE_STONE='common'`, `STICK_ENHANCE_COEFF=1`로 분리.

## 8. 아이템·재화
- `CFG.ITEMS` — slime_green(3G) · slime_yellow(6G) · slime_red(적색빛 점액 4G) · slime_black(임시 100G, `protectedMin:1`) · shiny_*(30/60/40/1000G, `shiny:true`, `stone`/`qty` 매핑) · protect_1(★ 방지권 500G, `noSell`) · protect_2~5(★★~★★★★★ 방지권, `price:null`, `noSell`).
- **강화석 직접 드랍 없음(6차)**: 모든 몬스터(그린·옐로우·레드·분열체·킹·블랙 3종·3페이즈)는 처치 시 강화석을 직접 드랍하지 않는다. 강화석은 빛나는 전리품 교환(녹색→일반 1 · 황색→일반 2 · 적색→일반 3 · 칠흑→정제 1)과 합성·분해로만 얻는다.
- 5% 빛나는 전리품: `grantKillRewards()`에서 `Math.random() < 0.05` → `addItem(ITEMS[drop].shinyDrop, 1)`. 분열체는 `grantKillRewards`를 타지 않아 판정 없음(원본 사이클 완료 시 1회). 킹은 완전 처치 시 1회.
- 판매: `Engine.sellItem(key, qty)` — `itemSellable()`은 보호 수량(`protectedMin`)을 뺀 초과분만 허용(칠흑빛 점액 최소 1개 보호). 빛나는 전리품은 일반 판매가 ×10(30/60/40/1000G).
- 교환: `Engine.exchangeShiny(key)` — **빛나는 전리품 1개(`PROVISIONAL.SHINY_EXCHANGE_INPUT`) 소모 → `PROVISIONAL.SHINY_EXCHANGE[key]`의 강화석 `qty`개 지급** (녹색→일반 1 · 황색→일반 2 · 적색→일반 3 · 칠흑→정제 1). 교환과 판매는 같은 재고를 나눠 쓰므로 1개당 둘 중 하나만 선택 가능. 칠흑빛 점액(비-빛나는)은 교환 대상이 아니다.

## 9. 마을 NPC 6명 (`SL.World.NPCS`, `js/ui.js`)
무기 상인(shop) · 대장장이(smith) · 전리품 상인(loot) · 물약 상인(potion) · 마을 주민(quest) · 여행자(quest).
캔버스 클릭/탭(또는 모바일 「대화」 버튼, 데스크톱 하단 근접 프롬프트)으로 대화 → 역할별 상점/강화/퀘스트 패널. 픽셀 초상화 + 대사.

## 10. 퀘스트 & 스토리
- 메인 (`CFG.MAIN_QUESTS`, `completeMain` / `autoAdvanceMain`) — NPC 보고 없이 자동 진행. **순서 고정**: 현재 진행 중인 메인 퀘스트(`quests.main`)가 아니거나 목표가 충족되지 않았으면 완료 처리하지 않음. 목표 달성 "기록"은 `flags`·`stats`에 남고, 앞선 퀘스트가 끝나는 순간 이미 달성한 조건을 반영해 다음 퀘스트가 자동으로 이어서 진행됨.
  1. **초록샘 마을** (시작 즉시 완료) → 2. **수상한 슬라임** (초원 지대 이상 행동 조사 — 1-1 초원·1-2 습지·1-3 붉은 둥지 탐사 3/3, `flags.visited`) → 3. **초원의 왕** (킹 슬라임 처치 — `flags.kingSlain`) → 4. **새로운 길** (칠흑빛 점액으로 봉인된 길 개방 — `flags.pathOpen` → 지역 2 미개발 안내).
  - 보스를 먼저 처치하거나 길을 먼저 열어도 처치·개방 기록은 저장되며, 앞선 퀘스트를 완료하면 자동으로 연달아 진행됩니다. 1-1/1-2/1-3 사냥터 이동은 퀘스트 순서와 별개로 항상 자유입니다.
- 서브 (`CFG.SUB_QUESTS`, `acceptSub` / `reportSub`) — `available → active → ready → done` 상태, 같은 NPC의 다음 퀘스트는 보고 후 해금. 수집형은 보고 시 아이템 차감.
- 스토리 문구: 초록샘 마을 주변 슬라임이 공격적으로 변했고, 가장 깊은 곳의 킹 슬라임이 칠흑빛 점액(오래된 길목을 작동시키는 힘)을 가지고 있다는 가벼운 흐름.

## 11. 보류 항목
무기 뽑기권 · 등급별 파괴 방지권 ★★~★★★★★의 획득처·가격 · 전직 · 지역 2 이후 · 레벨 확장 · 상위 강화석 획득 — 모두 미구현/추후 결정. (레벨 확장만 `PLAYER.maxLevel=15` 상수로 닫혀 있고, 강화석 5등급 상수·교환 매핑은 준비. ★ 방지권은 500 G 상점 판매.)

## 12. 미정 항목 (`PROVISIONAL`)
`js/config.js` 상단 `PROVISIONAL` 블록 — README의 "미정 항목 임시 설정" 표와 1:1. 코드·UI·README·개발 보고 모두에서 "임시 설정(기획서 12절)"으로 구분 표기.

## 13. 방향성 체크
사냥(고정 위치 개체·개별 리스폰) · 성장(레벨·무기 구매·무한 강화) · 수집(점액·빛나는 전리품·강화석·무기) · 탐험(사냥터 4곳+마을, 이전보다 강한 몬스터·보스)의 네 축을 그대로 구현.


## 9. 보스·연출 메모 (2026-12-28 5차)
- 킹 슬라임 점프: `compress(0.45s) → leap(0.7s, 도약 300px — 화면 위쪽 밖으로 완전히 사라짐) → mark(1.15s, targetX=플레이어 위치 고정 · 반폭 46px 빨간 사각 바운더리 아래에서 차오름) → fall(중력 1700, 바운더리 안이면 52 피해) → shock(반경 92 충격파)`.
- 보스 리스폰 카운트다운: 보스방(`mapId==='boss'`)에서 `king.phase===1 && !alive && respawnAt>0`일 때 맵 가운데(x=336, world) 패널에 `리스폰까지 / 남은 시간 / M:SS`(ceil 기준, 5:00 → 4:59 → … → 0:00). 리스폰되면 사라짐.
- 일반 몬스터는 리스폰·재등장 텍스트를 띄우지 않는다.
- 충격파 fx는 `owner`(몬스터 id / 'king')를 가지며 처치·중단·맵 이탈 시 `clearFx(owner)`로 즉시 제거. 레드 점프는 `jumpFromX → targetX` 보간이라 넉백 중에도 예고한 위치에 정확히 착지한다.
- 인벤토리: 데스크톱 `.inv-grid` 6열(`repeat(6, minmax(0,1fr))`), 모바일 4열.

## 14. 2026-12-28 6차 추가 메모
- **디스폰**: `onMapLeave/onMapEnter/updateDispawn` — 사냥터는 빈 맵에서 `hp >= maxHp` 즉시 디스폰, 피격 개체는 `dispawnAt = now + 60000`(60초) 뒤 디스폰. 보스는 활성 상태에서 이탈 시 `bossDispawnAt = now + 5000`(5초) → 만료 시 실패 공지 + `resetBossAfterDispawn()`. `dispawned` 상태는 세이브에 저장되며 빈 사냥터 재진입 시 즉시 스폰(`reviveMonster`), `debug.debugAdvanceTimers(sec)`로 검증.
- **소통창**: `UI.chatPush`는 `me/other/notice`만 허용, `UI.chatNotice(text)`는 `(이름)이/가 “킹 슬라임” 격퇴!` 또는 `“킹 슬라임” 격퇴 실패…`만 통과(`CFG.josaIGa` 받침 판별). 다른 안내는 토스트(`#toast-wrap`)에만 표시.
- **공유 월드**: `Engine.publishSharedState()` → `Net.publishWorld('maps/{id}', {playerCount, spawns})` / `('boss', {phase, alive, hp, maxHp, respawnAt, playerCount, lastAnnounce})`, `Net.debugSimulateWorld()` 수신 시 `Engine.applyRemoteWorld()`가 원격 보스/스폰 상태와 새 공지를 반영. RTDB 경로 `rooms/slimeRpg_lobby/events/world`(권한 거부 시 로컬 outbox 폴백).
- **막타 귀속**: `localHitBy()` = `{uid: profile.uid || 'local', name: playerName()}`. `dealDamage`에서 `lastHitBy` 기록, `grantKillRewards(r, by)`는 `isLocalHit(by)`일 때만 지급. 공지 이름은 막타 플레이어.
- **사망**: `onPlayerDeath()` → `applyDeathItemLoss()`(state.items·stones·potions 각 단위 15% · weapons 제외 · 칠흑빛 점액 protectedMin 1 보호) → `rt.death = {phase:'motion'(1.5s) → 'countdown'(5.0s)}` → `doRevive()`(초록샘 마을 x=70 · HP 100% · `reviveT 0.95s` 빛기둥 모션 · 무적 1.5초). `debug.killPlayer/advanceDeath/applyDeathLoss/simulateDeathLoss`.
- **방지권(7차 개편)**: `CFG.PROTECT.need(n) = n <= 5 ? 0 : 1` · 등급별 5종(`protect_1..5`) · 적용 가능한 가장 낮은 등급 1장 소모(파괴 판정 시에만) · `CFG.PROTECT.applicable/pick/countApplicable`.

## 15. 2026-12-28 7차 추가 메모
- **인벤토리 확대**: `.modal-box.modal-box-inv` 폭 50em(1280×720에서 821px) · 글자 크기 `.inv-name` 0.86em(14.1px) · `.inv-qty` 0.78em(12.8px) · 6열 유지(모바일 4열 · 이름 9.8px). `.inv-slot { font-size: 1em }`으로 버튼 기본 폰트(13.33px) 대신 모달 기준 em 상속.
- **하단 독 4종·Z/X/C/V**: `#bottom-dock .dock-btn` — 노란 배경 `#e5b832` · 검정(`#111111`) 인라인 SVG 픽셀 실루엣 4종(사람·검·가방·두루마리) · 좌측 상단 `.dock-key`(Z/X/C/V) · `title`/`aria-label` 유지 · `data-open=status|weapon|inventory|quests` · `UI.togglePanel`(열기/닫기 토글) · `UI.openStatus()` 상태 창(Lv·이름·지역·HP/EXP 바·ATK/G·장착 무기·통계).
- **Tab 소통창 토글**: `onKeyDown` Tab → `preventDefault` + `UI.toggleChat()`(버튼·localStorage `slime_rpg_chat_collapsed`와 공유). 채팅 입력 중에는 통과, 모달 위에서는 `preventDefault`만 하고 상태 유지.
- **`[` / `]` 키**: `e.code === 'BracketLeft' || e.key === '['` → `Engine.attack()`(+`attackHeld`), `BracketRight || ']'` → 맨손 아니면 `Engine.skill()`. 채팅 입력(`isTypingTarget`)·모달·사망(`rt.death`) 중 차단. 우하단 스킬 슬롯에 `.skill-key` `[` / `]` 보조 표기.
- **세이브**: `Engine.migrateProtectItems()` — `items.protect`·`items.protectTicket`·루트 `protectTicket` → `protect_1` 합산 후 원래 키 삭제(로드·저장 시 멱등).
