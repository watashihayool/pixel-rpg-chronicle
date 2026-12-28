# TECHNICAL_ARCHITECTURE

## 개요
- 순수 정적 웹 게임: `index.html` + `css/style.css` + `js/*.js` (8개, 전역 `SL` 네임스페이스). 번들러·외부 라이브러리·외부 이미지·폰트 요청 없음.
- 렌더: `<canvas id="game" width="480" height="270">` (가상 버퍼, CSS 확대 + `image-rendering:pixelated`)와 `<canvas id="text-layer">` (스테이지 CSS 크기 × DPR, 한글 텍스트 전용 고해상도 레이어) 2장.
- UI/HUD/패널은 DOM (픽셀 테두리 CSS). 스테이지 크기는 JS `UI.resize()`가 16:9로 맞추고 `--k`(배율)를 CSS 변수로 넣어 em 기반 UI가 함께 확대됩니다. 모바일(≤760px)은 캔버스를 상단에 두고 하단 dock/터치 버튼을 `position:fixed`로 분리.

## 모듈

| 파일 | 책임 |
| --- | --- |
| `js/config.js` | `SL.CFG` — PROVISIONAL(미정 항목), VIEW/PLAYER, EXP·스탯 표, `Enhance` 공식, GRADES/STONES/WEAPONS/SKILLS, MONSTERS, ITEMS, MAPS, MAIN/SUB QUESTS, SAVE_KEY |
| `js/world.js` | `SL.World` — `NPCS` 6명, `MAP_DATA`(맵별 폭·포탈·표지·고정 스폰·봉인된 길), `MONSTER_IDS` |
| `js/audio.js` | `SL.Audio` — Web Audio 오실레이터/노이즈 SFX 25종 + 3트랙(마을/필드/보스) 스텝 시퀀서, 음소거 |
| `js/art.js` | `SL.Art` — `fillRect` 전용 픽셀 아트: 슬라임/분열체/킹, 히어로, NPC 6종+소품, 타운/필드 건물·나무·바위·기둥·봉인문·포탈, 하늘·언덕·바닥, 아이템 아이콘 |
| `js/engine.js` | `SL.Engine` — 상태·런타임, 물리(평지), 플레이어 공격·스킬·피격·사망(아이템 15% 소실·흑백 카운트다운·부활 모션), 몬스터 AI·분열·리스폰·디스폰·킹 3페이즈 상태기계, 투사체, 화상, 퀘스트, 상점·강화·교환, 공유 월드 발행/수신, 세이브/로드, `debug` API |
| `js/render.js` | `SL.Render` — 타이틀 장면, 맵 장면 합성(카메라·셰이크), 이펙트, 텍스트 레이어(이름표·포탈·데미지·말풍선), 아이템 아이콘 dataURL |
| `js/ui.js` | `SL.UI` — 타이틀/HUD/미니맵, 토스트, 모달 패널(무기·인벤·퀘스트·강화/교환·상점·NPC 대화), 입력(키보드·마우스·터치) |
| `js/main.js` | 부트, rAF 루프: `UI.attackHeld` 반복 공격, `Engine.update(dt, paused)`, `Render.draw()`, `UI.updateHud()`; `window.__SLIME__` 디버그 핸들 |

## 상태와 런타임

```
state = {
  player: { lv, exp, hp, gold, potions, map, x, facing, equippedUid },
  items: { slime_*, shiny_*, protect_1..protect_5 }, stones: { common..legend },
  weapons: [ { uid, defId:'STICK', enh, stats? } ], nextUid,
  monsters: { id: { type, map, alive, hp, respawnAt, rewarded?, dispawned?, dispawnAt?, shards?:[{alive,hp}] } },
  king: { phase, alive, hp, respawnAt },
  quests: { main, mainDone[4], subs:{sq1..sq4}, subProg:{sq1..sq4} },
  flags: { visited, pathOpen, mainCleared, kingSlain, starterStick },
  stats: { killed:{green,yellow,red,king,shard}, deaths }, settings: { mute }
}
```

- `rt`(런타임, 저장 안 함): `monsters{id→rt}`, `king`, `projectiles[]`, `fx[]`, `floats[]`, `cam{x,shake}`, `input{left,right}`, `jumpReq`, `portalLock`, `nearbyNpc`, `saveT`, `occ/occInit`(접속 맵·인원), `bossDispawnAt`, `lastAnnounce`, `worldPubSeen`(공유 월드 diff), `death`(모션/카운트다운 타이머·잃은 아이템), `reviveT`.
- `state.monsters`·`state.king`는 `save()` 직전 `syncRuntimeToState()`로 런타임에서 스냅샷되고, 로드 시 `buildRuntimes()`가 런타임을 복원합니다.
- 리스폰은 `respawnAt`(epoch ms)을 `Date.now()`와 비교해 어떤 맵에 있든(패널 열림으로 일시정지 중에도) 진행됩니다. 단, 몬스터 AI·투사체·플레이어 물리는 현재 맵이면서 일시정지가 아닐 때만 갱신.
- 맵 진입 `enterMap(mapId, x, opts)`: 플레이어 배치, 해당 맵 몬스터의 일시 상태 초기화(생존 개체는 home으로, 살아 있는 분열체는 home 주변), 투사체/fx 정리, `portalLock=now+700`, 방문 퀘스트 갱신, BGM 전환, 카메라 스냅.
- 세이브: `localStorage['slime_rpg_save_v1']`, 4초마다 + 처치/구매/강화/퀘스트/맵 이동/사망 시 즉시 저장, `visibilitychange`·`beforeunload`에서 저장. 타이틀 「세이브 초기화」는 2회 클릭 확인 후 키 삭제.
- **7차 세이브 마이그레이션**: `Engine.migrateProtectItems(st)`가 `items.protect` · `items.protectTicket` · 루트 `protectTicket`을 `items.protect_1`(★ 방지권)로 합산하고 원래 키를 삭제합니다(로드·저장 시 호출, 멱등). `loadGame()`이 마이그레이션 시 즉시 저장.
- **8차 세이브 마이그레이션**: `Engine.migrateShardItems(st)`가 구 `items.slime_shard`(분열체 점액) 수량을 `items.slime_red`(적색빛 점액)에 합산하고 원래 키를 삭제, `quickSlots`의 `'slime_shard'`도 `'slime_red'`로 치환합니다(로드·저장 시 호출, 멱등 · `loadGame()`이 변경 시 즉시 저장). 분열체 `drop`은 `slime_red`, 레드 원본 사이클 완료(`grantKillRewards`)는 적색빛 점액을 중복 지급하지 않고 EXP 15·빛나는 적색빛 5% 판정·처치 통계·퀘스트·리스폰만 1회 지급합니다.
- **7차 UI 구조**: `UI.activePanel`(status/weapon/inventory/quests)로 독 패널 토글 · `openModal/closeModal`에서 `.modal-box` 클래스 초기화 후 `openInventory()`가 `.modal-box-inv`(50em) 적용 · `buildStatus()`(Lv·이름·HP/EXP·스탯·장착 무기·통계) · `buildEnhanceStep2()`의 `.enh2-protect-box`(보유 5종 칩 + `#enh-protect` 체크박스 — 0장에도 조작 가능, busy 중만 disabled) · `buildInventory()` 강화 보조 슬롯 `protect_1..5`.
- **세이브 보호(2026-12-27)**: `UI.startNewGame()`은 `Engine.hasSave()`이면 바로 시작하지 않고 확인 모달(`#confirm-new-yes`/`#confirm-new-cancel`)을 띄운다. 「새로 시작」 → `doNewGame()` → `Engine.newGame()`, 「취소」/Esc/배경 클릭 → `closeModal()`로 기존 세이브 유지. `newGame()`은 COMMON ★1 막대기(`{uid: nextUid++, defId:'STICK', enh:0}`)를 지급하고 `player.equippedUid`에 장착, `flags.starterStick=true`. `loadGame()`은 `flags.starterStick`이 없는 예전 세이브에서 무기가 하나도 없으면 막대기를 1개 지급·장착한다.
- **메인 퀘스트 순서/자동 진행**: `isMainGoalMet(idx)`(0=true, 1=`flags.visited`에 meadow/swamp/nest 모두, 2=`flags.kingSlain` 또는 `stats.killed.king>0`, 3=`flags.pathOpen`) · `completeMain(idx)`는 `idx === quests.main`이고 목표가 충족됐을 때만 완료 처리 · `autoAdvanceMain()`은 이미 완료된 인덱스를 건너뛰고 목표가 충족된 다음 퀘스트를 연속 완료(재진입 방지 `mainAdvancing`). `enterMap()`(방문 기록 후), `kingDefeated()`, `checkSealedGate()`, `loadGame()`에서 호출. 순서를 건너뛴 예전 세이브는 로드 시 `mainDone` 앞부분부터 `main`을 재계산하고 자동 진행으로 메운다.
- **분열 보상 지연**: `killMonster()`는 `def.split`이면 `r.rewarded=false`로 두고 분열체만 생성. `killShard()`는 마지막 분열체가 쓰러질 때 `grantKillRewards(r)`를 1회 실행(EXP·일반 점액·5% 빛나는 판정·처치 통계·퀘스트 카운트)한 뒤 원본 `respawnAt`을 설정(블랙 레드는 `checkBossDefeat()`). `rewarded`는 세이브에 포함되므로 분열 도중 새로고침해도 보상이 중복/누락되지 않는다.

## 전투 계산
- 플레이어 히트박스: `{x±6, y−20 .. y}` (w12,h20). 근접 공격: 바라보는 방향 `x+2 … x+36`(range 34) × `y−24 … y+4`. 스킬: 전방 range 52 × height 46 박스, 모든 대상 1회씩.
- 대상 판정 `getTargets()` — 현재 맵의 살아 있는 개체 + 레드/블랙레드 분열체 + 보스방의 킹(1페이즈).
- `dealDamage(target, baseDmg)`: 치명타(×1.5) → HP 감소 → `lastHitBy = { uid, name }` 기록 → 데미지 표기·스파크·화상 확률 굴림 → 사망 처리(`killMonster` / `killShard` / `startPhase2` / 3페이즈 `kingDefeated`).
- `hurtPlayer(rawAtk, srcX)`: `now < invulnUntil` 무시, `dmg = max(1, rawAtk)`(DEF 없음), 650ms 무적, 넉백, 사망 시 `onPlayerDeath()`(1.5초 모션 → 흑백 5.0초 카운트다운 → 초록샘 마을 부활 모션).
- 화상: `holder.burn = {dps: finalAtk*0.05, until: now+3000, acc}` → 0.5초마다 `dps*0.5`.

## 몬스터 AI 요약
- melee(green/shard/b_green/b_shard): 접근 → 사거리 30 이내 & cd 0 → windup 0.42s → 공중 돌진(vx 135, jvy −150) 히트박스 16×16 → recover 0.25s → cd = interval.
- ranged(yellow/b_yellow): 거리 유지(78 미만 후퇴 / 190 초과 접근) → windup 0.55s → 가시 투사체(vx ±175, 9×5, 피해 atk) → recover.
- charge(red/b_red): 접근 → 210 이내 windup 0.5s → dash 0.48s(vx ±240, 20×15 히트박스) → recover 0.3s.
- 분열체: windup 0.3s → 돌진(vx 170, jvy −120) → recover 0.2s · 속도 64/68.
- 킹: 위 상태 기계. 착지/충격파 중복 방지 플래그 `hitDirect/hitShock`.

## 입력 흐름
- 키보드 `keydown/keyup`(ui.js): A/D/←/→ → `rt.input`, Space → `rt.jumpReq`(점프 중 재입력 무시), 1·2·3 → `useQuickSlot`, Esc → 모달 닫기. 7차: `Z/X/C/V` → `togglePanel(status/weapon/inventory/quests)`(채팅 입력·강화 연출 중 차단) · `Tab` → `preventDefault` + `toggleChat()`(채팅 입력 중·모달 위 차단) · `[`(BracketLeft) → `Engine.attack()`+`attackHeld`, `]`(BracketRight) → 맨손 아니면 `Engine.skill()`(채팅·모달·사망 중 차단). `isTypingTarget`은 텍스트 입력만(체크박스 등 제외).
- 캔버스 `pointerdown`: 우클릭(`button===2`) → `skill()` + `contextmenu` 차단. 좌클릭: 마을에서는 NPC 판정 `npcAtWorld(worldX,worldY)` 또는 `rt.nearbyNpc` → 대화창, 그 외 맵에서는 `attack()` + `attackHeld=true`(루프에서 반복).
- 터치 버튼(`#touch-left/right`): PointerEvent `pointerdown/up/leave/cancel`으로 hold/tap 바인딩.

## 렌더 순서
`drawGame()`: 하늘 → 언덕 → 바닥 → (마을/필드 장식: 카메라 translate) → 발판 → 포탈 반짝임 → NPC(소품→본체) → 몬스터(그림자·blob·부위별) → 킹(크라운·착지 예고 마커) → 투사체 → 플레이어(무기 스윙 각도·무적 깜빡임) → fx(slash/skill/spark/shock) → `beginText` 후 텍스트 레이어(표지·NPC 이름표·퀘스트 배지·포탈 라벨·봉인문 라벨·대화 힌트·floating 숫자). 카메라는 `cam.x = clamp(P.x − 240, 0, mapW−480)`을 지수 보간, 셰이크는 감쇠.

## 테스트·디버그
- `window.__SLIME__ = { CFG, Engine, UI, Render, Audio }`; `Engine.debug`에 `state(), stats(), warp(map,x), setPos(x), hurt(id,dmg), hurtShard(id,idx,dmg), setRespawn(id,ms), grantGold/Item/Stone, setLevel, setEnh, weaponStats, setHp, giveStick, openPath, finishPhase2, gainExp` 등. 게임 플레이에는 노출되지 않음(콘솔/테스트 전용).
- `tests/verify_formulas.py` (공식), `tests/test_full.py` (PC 종합 116 항목), `tests/test_fix_20261227.py` (2026-12-27 수정 요청 1~8절·7절 체크리스트 12항목, 1280×720), `tests/test_mobile.py` (모바일 390×844 13 항목), `tests/test_live.py` (라이브 GitHub Pages).
