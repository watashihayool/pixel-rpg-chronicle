# TECHNICAL_ARCHITECTURE

## 개요
- 순수 정적 웹 게임: `index.html` + `css/style.css` + `js/*.js` (8개, 전역 `SL` 네임스페이스). 번들러·외부 라이브러리·외부 이미지·폰트 요청 없음.
- 렌더: `<canvas id="game" width="480" height="270">` (가상 버퍼, CSS 확대 + `image-rendering:pixelated`)와 `<canvas id="text-layer">` (스테이지 CSS 크기 × DPR, 한글 텍스트 전용 고해상도 레이어) 2장.
- UI/HUD/패널은 DOM (픽셀 테두리 CSS). 스테이지 크기는 JS `UI.resize()`가 16:9로 맞추고 `--k`(배율)를 CSS 변수로 넣어 em 기반 UI가 함께 확대됩니다. 모바일(≤760px)은 캔버스를 상단에 두고 하단 dock/터치 버튼을 `position:fixed`로 분리.

## 모듈

| 파일 | 책임 |
| --- | --- |
| `js/config.js` | `SL.CFG` — PROVISIONAL(미정 항목), VIEW/PLAYER, EXP·스탯 표, `Enhance` 공식, GRADES/STONES/WEAPONS/SKILLS, MONSTERS, ITEMS, MAPS, MAIN/SUB QUESTS, SAVE_KEY |
| `js/world.js` | `SL.World` — `NPCS` 6명, `MAP_DATA`(맵별 폭·발판·포탈·표지·고정 스폰·봉인된 길), `MONSTER_IDS` |
| `js/audio.js` | `SL.Audio` — Web Audio 오실레이터/노이즈 SFX 25종 + 3트랙(마을/필드/보스) 스텝 시퀀서, 음소거 |
| `js/art.js` | `SL.Art` — `fillRect` 전용 픽셀 아트: 슬라임/분열체/킹, 히어로, NPC 6종+소품, 타운/필드 건물·나무·바위·기둥·봉인문·포탈, 하늘·언덕·바닥·발판, 아이템 아이콘 |
| `js/engine.js` | `SL.Engine` — 상태·런타임, 물리/원웨이 발판, 플레이어 공격·스킬·피격·사망, 몬스터 AI·분열·리스폰·킹 상태기계, 투사체, 화상, 퀘스트, 상점·강화, 세이브/로드, `debug` API |
| `js/render.js` | `SL.Render` — 타이틀 장면, 맵 장면 합성(카메라·셰이크), 이펙트, 텍스트 레이어(이름표·포탈·데미지·말풍선), 아이템 아이콘 dataURL |
| `js/ui.js` | `SL.UI` — 타이틀/HUD/미니맵, 토스트, 모달 패널(무기·인벤·퀘스트·강화/교환·상점·NPC 대화), 입력(키보드·마우스·터치) |
| `js/main.js` | 부트, rAF 루프: `UI.attackHeld` 반복 공격, `Engine.update(dt, paused)`, `Render.draw()`, `UI.updateHud()`; `window.__SLIME__` 디버그 핸들 |

## 상태와 런타임

```
state = {
  player: { lv, exp, hp, gold, potions, map, x, facing, equippedUid },
  items: { slime_*, shiny_* }, stones: { common..legend },
  weapons: [ { uid, defId:'STICK', enh, stats? } ], nextUid,
  monsters: { id: { type, map, alive, hp, respawnAt, shards?:[{alive,hp}] } },
  king: { phase, alive, hp, respawnAt },
  quests: { main, mainDone[4], mq2, subs:{sq1..sq4}, subProg:{sq1..sq4} },
  flags: { visited, pathOpen, mainCleared },
  stats: { killed:{green,yellow,red,king,shard}, deaths }, settings: { mute }
}
```

- `rt`(런타임, 저장 안 함): `monsters{id→rt}`, `king`, `projectiles[]`, `fx[]`, `floats[]`, `cam{x,shake}`, `input{left,right}`, `jumpReq`, `portalLock`, `nearbyNpc`, `saveT`.
- `state.monsters`·`state.king`는 `save()` 직전 `syncRuntimeToState()`로 런타임에서 스냅샷되고, 로드 시 `buildRuntimes()`가 런타임을 복원합니다.
- 리스폰은 `respawnAt`(epoch ms)을 `Date.now()`와 비교해 어떤 맵에 있든(패널 열림으로 일시정지 중에도) 진행됩니다. 단, 몬스터 AI·투사체·플레이어 물리는 현재 맵이면서 일시정지가 아닐 때만 갱신.
- 맵 진입 `enterMap(mapId, x, opts)`: 플레이어 배치, 해당 맵 몬스터의 일시 상태 초기화(생존 개체는 home으로, 살아 있는 분열체는 home 주변), 투사체/fx 정리, `portalLock=now+700`, 방문 퀘스트 갱신, BGM 전환, 카메라 스냅.
- 세이브: `localStorage['slime_rpg_save_v1']`, 4초마다 + 처치/구매/강화/퀘스트/맵 이동/사망 시 즉시 저장, `visibilitychange`·`beforeunload`에서 저장. 타이틀 「세이브 초기화」는 2회 클릭 확인 후 키 삭제.

## 전투 계산
- 플레이어 히트박스: `{x±6, y−20 .. y}` (w12,h20). 근접 공격: 바라보는 방향 `x+2 … x+36`(range 34) × `y−24 … y+4`. 스킬: 전방 range 52 × height 46 박스, 모든 대상 1회씩.
- 대상 판정 `getTargets()` — 현재 맵의 살아 있는 개체 + 레드/블랙레드 분열체 + 보스방의 킹(1페이즈).
- `dealDamage(target, baseDmg)`: 치명타(×1.5) → 몬스터 방어력/관통 → HP 감소 → 데미지 표기·스파크·화상 확률 굴림 → 사망 처리(`killMonster` / `killShard` / `startPhase2`).
- `hurtPlayer(rawAtk, srcX)`: `now < invulnUntil` 무시, `dmg = max(1, rawAtk − DEF)`, 650ms 무적, 넉백, 사망 시 `onPlayerDeath()`(마을 부활).
- 화상: `holder.burn = {dps: finalAtk*0.05, until: now+3000, acc}` → 0.5초마다 `dps*0.5`.

## 몬스터 AI 요약
- melee(green/shard/b_green/b_shard): 접근 → 사거리 30 이내 & cd 0 → windup 0.42s → 공중 돌진(vx 135, jvy −150) 히트박스 16×16 → recover 0.25s → cd = interval.
- ranged(yellow/b_yellow): 거리 유지(78 미만 후퇴 / 190 초과 접근) → windup 0.55s → 가시 투사체(vx ±175, 9×5, 피해 atk) → recover.
- charge(red/b_red): 접근 → 210 이내 windup 0.5s → dash 0.48s(vx ±240, 20×15 히트박스) → recover 0.3s.
- 분열체: windup 0.3s → 돌진(vx 170, jvy −120) → recover 0.2s · 속도 64/68.
- 킹: 위 상태 기계. 착지/충격파 중복 방지 플래그 `hitDirect/hitShock`.

## 입력 흐름
- 키보드 `keydown/keyup`(ui.js): A/D/←/→ → `rt.input`, Space → `rt.jumpReq`(점프 중 재입력 무시), 1 → `usePotion`, Esc → 모달 닫기.
- 캔버스 `pointerdown`: 우클릭(`button===2`) → `skill()` + `contextmenu` 차단. 좌클릭: 마을에서는 NPC 판정 `npcAtWorld(worldX,worldY)` 또는 `rt.nearbyNpc` → 대화창, 그 외 맵에서는 `attack()` + `attackHeld=true`(루프에서 반복).
- 터치 버튼(`#touch-left/right`): PointerEvent `pointerdown/up/leave/cancel`으로 hold/tap 바인딩.

## 렌더 순서
`drawGame()`: 하늘 → 언덕 → 바닥 → (마을/필드 장식: 카메라 translate) → 발판 → 포탈 반짝임 → NPC(소품→본체) → 몬스터(그림자·blob·부위별) → 킹(크라운·착지 예고 마커) → 투사체 → 플레이어(무기 스윙 각도·무적 깜빡임) → fx(slash/skill/spark/shock) → `beginText` 후 텍스트 레이어(표지·NPC 이름표·퀘스트 배지·포탈 라벨·봉인문 라벨·대화 힌트·floating 숫자). 카메라는 `cam.x = clamp(P.x − 240, 0, mapW−480)`을 지수 보간, 셰이크는 감쇠.

## 테스트·디버그
- `window.__SLIME__ = { CFG, Engine, UI, Render, Audio }`; `Engine.debug`에 `state(), stats(), warp(map,x), setPos(x), hurt(id,dmg), hurtShard(id,idx,dmg), setRespawn(id,ms), grantGold/Item/Stone, setLevel, setEnh, weaponStats, setHp, giveStick, openPath, finishPhase2, gainExp` 등. 게임 플레이에는 노출되지 않음(콘솔/테스트 전용).
- `tests/verify_formulas.py` (공식), `tests/test_full.py` (PC 106 항목), `tests/test_mobile.py` (모바일 8 항목).
