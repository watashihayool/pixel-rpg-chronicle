# 모험왕국 — 기술 아키텍처 (TECHNICAL ARCHITECTURE)

## v2.0 클라이언트·인증·저장 구조 (2026-12-24)

- **모듈 순서**: `config.js → maps.js → art.js → art_v2.js → audio.js → auth.js → engine.js → render.js → ui.js → main.js` (모두 전역 `window.AK` 네임스페이스).
- **Google 로그인** (`js/auth.js` → `AK.Auth`): Firebase JS SDK **compat 11.0.2**를 CDN에서 동적 로드.
  - Firebase 프로젝트: `bible-quiz-racing` (기존 게임과 공유, `watashihayool.github.io` 승인 도메인).
  - `ALLOWED_DOMAIN = null` → 모든 Google 계정 허용. `signInWithPopup` 실패/차단 시 `signInWithRedirect` 폴백.
  - CDN/네트워크 실패 시 `status='offline'`으로 조용히 전환 → 게스트 플레이 유지. RTDB는 읽지도 쓰지도 않음(다른 게임 데이터와 분리).
- **세이브 스키마**: `localStorage['ak_save_v2_u_<uid>']`(로그인) / `localStorage['ak_save_v2_guest']`(게스트). 통합 `AK.Auth.saveKey(uid)`.
  - v2 상태 필드: `v:2, look{hair,hairColor,skin,eyes,eyeColor,outfit,outfitColor}, trackedQuest, seenChapter, epilogueSeen, flags{cut_*}, quests, openedChests, bossDefeated, ...`
- **스토리/퀘스트 엔진** (`engine.js`): `G.currentChapterFor(S)`, `G.refreshChapter()`, `G.playCutscene(key, cb)`/`G.advanceCutscene()`, `G.questGuide(id)`(맵·타일 목표), `G.portalTowards(map)`(포탈 방향).
- **전투 feel**: 코요테 타임 0.1s, 점프 버퍼 0.13s, 3타 콤보(3타 +30%), 히트스톱 30~60ms, 방어 MP 회복 +3, `usePotion('hp'|'mp')`.
- **검증**: `work/ak-tests/play_full_v2.py`(106 체크) · `live_check_v2.py`(라이브) · `mobile_check_v2.py`.

## 1. 개요
| 항목 | 내용 |
|---|---|
| 클라이언트 | HTML5 `<canvas>` 2D · **순수 JavaScript (ES2020, 모듈 번들러 없음)** · CSS |
| 렌더 해상도 | 논리 640×360 (타일 32px) → CSS로 1280×720(PC) / 390×844(모바일) 스케일, `image-rendering: pixelated` |
| 사운드 | Web Audio API (오실레이터·노이즈 버퍼·스케줄러로 칩튠 BGM/효과음 합성, 외부 음원 0) |
| 저장 | `localStorage` (JSON) — 싱글플레이 세이브 |
| 호스팅 | GitHub Pages (정적, `gh-pages` 브랜치) |
| 멀티플레이 서버 | **설계 산출물만 포함 (`server/`, `infra/`) — 이 배포에서는 구동되지 않음** |

### 왜 Phaser 같은 엔진/빌드 도구를 쓰지 않았나?
- 이 작업 환경에는 Node.js/npm/Vite/TypeScript 툴체인이 없었습니다(`node`, `npm`, `npx` 미설치).
- Phaser 4 CDN은 사용 가능했지만, ① 픽셀 단위 커스텀 렌더링(타일·패럴랙스·스프라이트시트·텔레그래프·HUD)을 세밀히 제어해야 하고 ② 외부 CDN 의존 없이 오프라인에서도 완전히 동작해야 하며 ③ 빌드 없이 `index.html`을 정적 서버로 열면 즉시 실행되는 이점이 커서 **의존성 없는 Canvas 2D + 순수 JS**로 구현했습니다.
- 모든 아트는 런타임에 오프스크린 캔버스로 **절차 생성(procedural)** → 깨지는 외부 이미지 0개, 로딩 실패 0건.

## 2. 클라이언트 모듈 구조
```
config.js  →  maps.js  →  art.js  →  audio.js  →  engine.js  →  render.js  →  ui.js  →  main.js
(데이터)     (타일맵)     (아트)     (사운드)     (시뮬레이션)   (렌더러)      (DOM UI)   (입력/루프)
```
전역 네임스페이스 `window.AK` 아래에 모듈을 부착하는 IIFE 패턴. 빌드 도구가 없으므로 `<script>` 순서로 의존성을 보장합니다.

| 모듈 | 책임 |
|---|---|
| `js/config.js` | `TITLE/VER`, 등급, 직업(5, 검사만 playable), 스킬(검사 5종), 아이템 60여 종, 슬롯 9, 상점 목록, 몬스터 8종 정의, 스포너(지역별 등장 구역), NPC 7명, 퀘스트 13종, 월드맵 카드 |
| `js/maps.js` | 4개 지역의 문자 타일맵(`#` 흙/잔디, `S` 바위, `-` 한 방향 발판, `H` 사다리, `R` 밧줄, `~` 물), 포탈·상자·소품·스폰 좌표 |
| `js/art.js` | 타일/배경 패럴랙스/용사 스프라이트시트/몬스터/보스/아이콘/초상화/NPC 외형을 Canvas API로 절차 생성. 프레임 캐시(용사·초상화·아이콘 Map 캐시) |
| `js/audio.js` | 트랙 6종(타이틀·마을·숲·언덕·둥지·보스) 32스텝 시퀀서, 효과음 30여 종, BGM/SFX 게인 토글 |
| `js/engine.js` | 세이브 상태, 파생 스탯, 물리/충돌, 등반, 스킬 액션 상태머신, 몬스터 AI 7계열, 보스 상태머신·텔레그래프, 드롭/줍기, 퀘스트 진행, 상점/강화 로직 보조(NPC 대화는 UI) |
| `js/render.js` | 카메라, 배경→소품→타일→엔티티(깊이 정렬)→이펙트→팝업 순서의 월드 렌더, 화면 흔들림/플래시/저체력 비네트 |
| `js/ui.js` | HUD 갱신, 초상화, 미니맵, 퀵슬롯 쿨타임, NPC 대화/퀘스트 옵션, 모달(인벤토리·스킬·캐릭터·퀘스트·월드맵·상점·강화·설정·메뉴), 토스트/배너, 타이틀·캐릭터 생성 |
| `js/main.js` | 키보드/터치 입력 → 엔진 명령, 고정 타임스텝 루프(1/60), 타이틀 배경 애니메이션, `window.__AK__` 자동 검증 훅(UI 비노출) |

### 게임 루프
- `requestAnimationFrame` 기반. 프레임 간격 `dt = min(0.05s, now-last)`.
- 일시정지(모달/대화 열림)가 아니면 `acc += dt; while (acc >= 1/60 && steps < 4) G.update(1/60)` — 최대 4스텝(프레임 드랍 시 스파이럴 방지).
- 렌더는 매 rAF: `AK.Render.render(ctx, now)` (2~3ms/프레임 측정).

## 3. 물리와 충돌
- 플레이어 히트박스 22×50, 발 위치 `(x, y)` 기준. 스프라이트 48×64를 `(x-24, y-64)`에 그림.
- 상수: 중력 1250 px/s², 점프 560 px/s(최고 ~125px = 약 3.9타일), 걷기 175, 달리기(Shift) 255, 가속 1500, 감속 1900, 등반 92, 최대 낙하 720.
- **X축**: 고체 타일(`#`,`S`)과만 충돌. **Y축**: 고체 + 한 방향 발판(`-`, 하강 중이고 직전 발이 발판 윗면 위일 때만 착지). `↓+Space`로 0.22초 발판 무시(드롭).
- **등반**: `W`를 누르면 몸통 위치의 사다리/밧줄 타일(또는 발밑)을 감지해 기둥 중심으로 스냅. 연속된 등반 타일 구간의 최상단에 닿으면 위 타일이 발판/고체일 때 넘어 올라가고, 최하단에서는 지면에 내려선다. `Space`로 탈출, 좌우 키로 하차.
- 몬스터는 같은 충돌 함수를 재사용하며 발판 가장자리에서 떨어지지 않도록 전방 지형을 검사해 회전.

## 4. 전투 상태머신
- 플레이어 액션: `p.action = {type:'attack'|'q'|'e'|'r', t, dur, hits:Set}`. 프레임 시간 구간(active window)에서 히트박스를 계산해 `hits` 집합으로 중복 타격을 막음.
  - attack: 0.06~0.20초, 전방 6~56px, 위력 100%
  - q: 0.08/0.24/0.40초 3회, 위력 82%×3, 약간 전진
  - e: 0.14~0.30초, 좌우 ±74px 광역, 위력 150%, 넉백
  - r: 0~0.30초 돌진(540px/s, 무적), 위력 180%, 강한 넉백
  - f: 즉시 발동형 가드(3.5초, 피해 ×0.3, 피격 시 MP+2), 쿨타임 10초
- 몬스터 AI: `hop`(슬라임) / `patrol`(달팽이) / `ranged`(나무버섯: 조준 발사체) / `charge`(늑대: 0.42초 windup → 330px/s 돌진) / `roll`(고슴도치: 1.4초 구르기) / `slam`(골렘: 0.65초 windup 원형 텔레그래프 → 반경 82 강타) / `flyer`(박쥐: 선회·추격).
- 보스 `morgan`: 상태 `intro → idle → windup/volley → recover`, `roar → phase2`, `dead`. `telegraphs[]`에 `{kind:'circle'|'rect'|'quake', t, warn, power}`를 쌓고, `t>=warn`에 판정·이펙트·흔들림 발동.
- 스폰/리스폰: `AK.SPAWNERS[map]`의 구역 안 임의 열에서 최상단 지형을 찾아 배치. 처치 후 7초 뒤 `respawn` 큐에서 재등장.

## 5. 렌더 파이프라인 (render.js / art.js)
1. `Art.drawBackground`: 하늘 그라디언트 + 태양 + 원경(0.15x) · 중경(0.4x) 패럴랙스 언덕/나무/풍차 + 구름(0.25x) + 빛줄기. 큰 타원은 `ctx.ellipse` 경로로 그려 비용 절감.
2. 월드 변환(카메라 + 흔들림) 후 ① 소품(집·나무·우물·풍차·버섯 등) ② 타일(뷰포트 컬링, 윗면 잔디 변형 4종 해시 선택) ③ 포탈(회전 글로우)·상자 ④ 보스 텔레그래프 ⑤ 드롭 ⑥ 엔티티(y 정렬: 몬스터·NPC·보스·플레이어) ⑦ 발사체 ⑧ 이펙트 ⑨ 데미지 팝업.
3. `Art.drawForeground`: 전경 풀 실루엣(1.25x 패럴랙스)·지역별 파티클(꽃잎/포자/바람/재)·비네트.
4. 화면 플래시, 저체력 적색 비네트.

### 스프라이트 (art.js)
- 용사 48×64, 2.5등신 치비. 애니메이션별 프레임 수: idle 4 / walk 6 / run 8 / jump 2 / fall 2 / attack 5 / q 6 / e 6 / r 6 / f 4 / climb 4 / sit 4 / dead 2.
- 포즈 함수 `pose(anim, f)`가 `bob, lean, legA/B, wAngle, spin, capeSway…`를 계산 → `heroFrameRaw()`가 몸통·머리·장비(무기 6종·투구 4종·상의 4종·망토 등)를 그림 → `(anim, frame, gearKey)` 캐시.
- 몬스터/보스는 `A.drawMonster(ctx, type, t, opt)` / `A.drawBoss(ctx, t, opt)` — 발밑 원점 기준으로 매 프레임 직접 드로잉(상태·시간 기반 절차 애니메이션).
- 아이콘 32×32(`A.icon(iconKey)`), 초상화 64×64(`A.portrait(lookId)`), 타일 32×32(`A.buildTiles()` 1회 생성).

## 6. 저장 스키마 (localStorage)
```jsonc
{
  "v": 1, "name": "하율", "classId": "swordsman",
  "lv": 1, "exp": 0, "statPoints": 0,
  "stats": { "STR": 6, "DEX": 4, "INT": 2, "VIT": 6 },
  "hp": 156, "mp": 56, "gold": 120,
  "map": "village", "x": 400, "y": 480, "facing": 1,
  "inventory": [ { "id": "potion_hp_s", "n": 3 }, { "id": "iron_sword", "n": 1, "uid": "u12", "enh": 1 } ],
  "equip": { "weapon": { "id": "wood_sword", "uid": "u1", "enh": 0 }, "helmet": null, "...": "9슬롯" },
  "quests": { "q01": "done", "q02": { "active": true, "progress": 3 } },
  "openedChests": { "ch_village_top": true }, "bossDefeated": false,
  "settings": { "bgm": true, "sfx": true, "shake": true },
  "chatLog": [ { "text": "...", "type": "sys", "t": 12.3 } ],
  "playtime": 123, "uid": 14, "startedAt": 1798000000000
}
```
- 적재 시 `newState()` 기본값에 깊은 병합 후 HP/MP를 최대치로 클램프.
- 장비 변경 시 `A.gearFromEquip()`이 `AK.ART_GEAR`(외형 키)를 갱신 → 스프라이트·HUD 초상화 즉시 반영.

## 7. 접근성·반응형·입력
- 키보드: `keydown/keyup` → `G.keys` 및 명령(`trySkill`, `pickup`, `pressUp`). 입력창 포커스 중에는 전파 차단.
- 터치: Pointer Events (`pointerdown/up/cancel/leave`), `touch-action: none` 버튼으로 스크롤/줌 방지. D-패드·스킬 4·줍기·점프·공격.
- CSS: `#frame` 1280px 상한, `#stage` 16:9 `aspect-ratio`, 미디어 쿼리로 ≤700px(모바일 세로), ≤480px 높이 + coarse(가로) 레이아웃, `pointer: coarse`에서 터치 컨트롤 표시.
- 한글 가독성: `"Jua","Gowun Dodum","Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR", sans-serif` 폴백. 캔버스 라벨은 3px 외곽선.

## 8. (설계 산출물) 멀티플레이 서버 아키텍처 — **이 배포에서는 미구동**
> 아래는 5직업/전직/MMO 로드맵을 위한 설계이며, GitHub Pages 정적 배포판에는 포함·구동되지 않습니다. `server/`, `infra/`, `.env.example`은 참고용 구조입니다.

### 목표 구성
```
[Browser 클라이언트] ──HTTPS/REST──> [API 서버 (Node.js + Fastify/Express)]
        │                                  │  Prisma ORM
        └──WebSocket(Colyseus)──> [게임 서버 룸] ──> [PostgreSQL 16]
                                     │
                                 [Redis] (세션/방 매칭, 선택)
```
- **실시간 게임 서버**: Colyseus 룸 — `TownRoom`(마을 채팅·거래·NPC), `FieldRoom`(사냥터 인스턴스), `BossRoom`(모르가 레이드). 권위(authoritative) 서버가 이동·전투 판정을 검증하고 20Hz 스냅샷 브로드캐스트, 클라이언트 보간.
- **API 서버**: 계정/캐릭터 CRUD, 인벤토리·퀘스트 저장(서버 권위), 상점/거래 트랜잭션, 랭킹.
- **DB(PostgreSQL, Prisma)**: `User`, `Character`, `ItemInstance`, `InventorySlot`, `EquipmentSlot`, `QuestProgress`, `ServerLog` — 스키마 예시는 `server/prisma/schema.prisma`.
- **인증**: 이메일/비밀번호 또는 OAuth → JWT(액세스 15분/리프레시 14일, httpOnly 쿠키). 비밀번호는 argon2id.
- **현재 클라이언트와의 호환**: 클라이언트 엔진은 `AK` 데이터 주도 구조라 `G.save/load` 계층만 REST 어댑터로 교체하면 서버 세이브로 전환 가능하고, `chat` 계층은 소켓 전송 어댑터로 확장 가능하도록 분리되어 있습니다.
- **실행 방법(서버 구현 후)**: `.env.example`을 `.env`로 복사 → `docker compose -f infra/docker-compose.yml up` → `server/`의 `npm run prisma:migrate && npm start`.
- **미구현 명시**: 위 서버 코드는 스텁/스키마 수준이며 실행 검증되지 않았습니다. 실제 온라인 기능은 로드맵 단계입니다.

## 9. 배포·운영
- GitHub Pages: `gh-pages` 브랜치 루트를 그대로 서비스 (`build_type: legacy`). `main`과 동일 트리.
- 워크플로(`.github/workflows`)는 저장소 토큰의 `workflows` 권한이 없어 사용하지 않으며, `gh-pages` 브랜치 푸시로 배포합니다.
- 캐시: GitHub Pages 기본 캐시. 파일명 해시 없이 배포하므로 업데이트 직후 새로고침이 필요할 수 있음(향후 버전 쿼리스트링 도입 권장).

## 10. 검증
- Playwright(Chromium headless) 자동 플레이 테스트: 타이틀→생성→이동/점프/달리기→NPC 대화→퀘스트 수락/완료→상점 구매→장비 장착(외형 변화)→포털 이동→사다리/밧줄 등반→전투·스킬 4종·가드→처치·레벨업·드롭 줍기→보물상자→보스 등장·2페이즈·격파·전리품→모달 6종→강화→저장/재접속 복원→모바일 터치·레이아웃.
- 결과·수치는 `docs/DEVELOPMENT_LOG.md` 참고.
