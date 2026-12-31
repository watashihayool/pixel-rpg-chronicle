/* ============================================================
 * js/engine.js : 게임 상태 · 전투 · 몬스터 AI · 퀘스트 · 세이브
 * ============================================================ */
(function (global) {
  'use strict';
  const CFG = global.SL.CFG;
  const W = global.SL.World;
  const Audio = global.SL.Audio;
  const V = CFG.VIEW;
  const GY = V.GROUND_Y;

  let state = null;
  /* 플레이어 프로필(게스트 / Google 로그인 계정) — 계정별 세이브 분리 */
  const profile = { uid: null, name: '게스트', saveKey: CFG.SAVE_KEY };
  function setProfile(p) {
    if (!p) return;
    if ('uid' in p) profile.uid = p.uid || null;
    if ('name' in p) profile.name = (p.name && String(p.name).trim()) || '게스트';
    if ('saveKey' in p) profile.saveKey = p.saveKey || CFG.SAVE_KEY;
  }
  function playerName() { return profile.name || '게스트'; }

  /* 플레이어 런타임 (물리) */
  const P = {
    x: 70, y: GY, vx: 0, vy: 0, w: 12, h: 20,
    facing: 1, onGround: true,
    attackCd: 0, skillCd: 0, potionCd: 0, capsuleCd: 0,
    attackAnim: 0, skillAnim: 0, hurtAnim: 0,
    // 2027-01-01 라운드 16: 공격 모션 변주(1타 오버헤드 ↔ 2타 올려치기) · 착지 스쿼시 · 치명타 강조 (표현 전용 상태)
    attackKind: 'over', attackSeq: 0, lastAttackAt: 0, landT: 0,
    knockT: 0, invulnUntil: 0, animT: 0, moving: false,
    // 2026-12-29 라운드 13: 화면 이탈 무적 보호막 · 신속 물약 버프
    shieldUntil: 0, away: false, speedUntil: 0,
  };

  /* 런타임 */
  const rt = {
    monsters: {},          // id -> runtime
    king: null,
    projectiles: [],
    fx: [],
    floats: [],
    cam: { x: 0, shake: 0 },
    input: { left: false, right: false },
    jumpReq: false,
    portalLock: 0,
    saveT: 0,
    gateMsgAt: 0,
    nearbyNpc: null,
    hitstop: 0,
    lastCrit: false,       // 라운드 16: 방금 타격이 치명타였는지 (히트스톱·흔들림·임팩트 연출 강도용)
    bubble: null,
    townHealAcc: 0,
    occ: {},               // 맵별 플레이어 점유 여부 (syncOccupancy)
    occInit: false,
    bossDispawnAt: 0,      // 보스방 이탈 5초 디스폰 타이머
    lastAnnounce: null,    // 마지막 보스 공지 { text, ts, by }
    worldPubSeen: {},      // 공유 월드 상태 마지막 발행 JSON (변경분만 발행)
    death: null,           // 사망 연출 상태 { phase, t, total, motionTotal, lost, lostText }
    reviveT: 0,            // 부활 모션 남은 시간
    cutscene: null,        // 보스 페이즈 전환 컷신 상태 { kind: 'p1to2'|'p2to3', t, total } (라운드 12 · 3초)
    snoozeEvent: false,    // 포탈지기 스누즈가 포탈을 막고 대화 중 (라운드 13)
    snoozeArmed: true,     // 스누즈 이벤트 재발동 가능
    snoozeStand: false,    // 스누즈가 일어선 상태 (연출)
  };
  // 사망·부활 상수 (2026-12-28 6차 추가 요청)
  const DEATH = {
    motionTime: 1.5,        // 죽는 모션 시간 (초)
    respawnTime: 5.0,       // 흑백 카운트다운 (5.0 → 0.0 초)
    reviveTime: 0.95,       // 초록샘 마을 부활 모션 시간 (초)
    lossRate: 0.15,         // 아이템 1개당 소실 확률 15% (무기 제외)
    townSpawnX: 44,         // 초록샘 마을 스폰 지점 (라운드 14n: 마을 왼쪽 끝 — 마커스 118 과 74px)
  };
  // 디스폰 최적화 상수 (2026-12-28 6차)
  const FIELD_DISPAWN_MS = 60000;   // HP가 깎인 사냥터 몬스터 유지 시간 (1분)
  const BOSS_DISPAWN_MS = 5000;     // 보스방 이탈 후 보스 디스폰까지 (5초)

  /* 2026-12-29 라운드 14t: 몬스터 히트박스 = 확대된 시각 크기와 정확히 일치 (CFG.WORLD_SCALE)
   *  · 일반 슬라임 1.75× : 그린·옐로우 16×12 → 28×21 · 레드 20×20 → 35×35 · 분열체 10×10 → 18×18
   *  · 블랙 3종 1.75×    : 그린·옐로우 18×14 → 32×25 · 레드 22×22 → 39×39
   *  · 킹 슬라임 1.8×   : 56×44 → 101×79 */
  const WS = CFG.WORLD_SCALE;
  function wsSize(w, h, sc) { return { w: Math.round(w * sc), h: Math.round(h * sc) }; }
  const SIZES = {
    green: wsSize(16, 12, WS.slime), yellow: wsSize(16, 12, WS.slime), red: wsSize(20, 20, WS.slime), shard: wsSize(10, 10, WS.shard),
    b_green: wsSize(18, 14, WS.slime), b_yellow: wsSize(18, 14, WS.slime), b_red: wsSize(22, 22, WS.slime), b_shard: wsSize(10, 10, WS.shard),
  };
  // 분열체 4마리가 서로 겹치지 않고 구분되도록 좌우로 떨어뜨리는 간격 (중심 기준 오프셋) — 14t: 1.75× 확대에 맞춰 [-24,-8,8,24] → [-42,-14,14,42]
  const SHARD_OFFSETS = [-24, -8, 8, 24].map(function (v) { return Math.round(v * WS.shard); });
  const SHARD_MARGIN = Math.round(14 * WS.shard);   // 분열체 스폰 좌우 여백 (14 → 25)
  const KING = {
    w: Math.round(56 * WS.king), h: Math.round(44 * WS.king),
    compressTime: 0.45, leapTime: 0.7, leapHeight: 300, markTime: 1.15, fallG: 1700,
    shockTime: 0.45, recoverTime: 0.5,
    // 2026-12-28 라운드 12: 빨간 경고 돔도 실제 낙하 피해·충격파와 같은 반지름(킹 shockRadius 115)을 쓴다.
    landHalfW: CFG.MONSTERS.king.shockRadius,
  };
  // 레드 계열(kind: 'charge') 2번째 패턴 — 웅크려 예고 → 점프 → 착지 충격파
  const JUMP = { teleTime: 0.42, airTime: 0.62, g: 900, shockTime: 0.45 };
  const DEFAULT_ASSIGN = [0.6, 1.3, 2.0];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
  // 2026-12-28 라운드 12: 표시 숫자 공통 규칙 — 일반 수치 1자리 내림 · k/m 축약 · 강화 확률 2자리 내림
  function fmt2(v) { return CFG.Fmt.num(v); }
  function fmtProb(v) { return CFG.Fmt.prob(v); }
  // 점프 충격파 판정 — 플레이어 발 위치(P.x, P.y)가 반지름 rx 의 돔(반타원) 안이면 피격 (빨간 경고와 완전히 같은 모양·같은 식)
  function shockHitPlayer(rx, x) { return CFG.shockZoneHit(Math.abs(P.x - x), GY - P.y, rx); }
  function toast(msg) { if (global.SL.UI && global.SL.UI.toast) global.SL.UI.toast(msg); }
  function sfx(n) { Audio.play(n); }

  /* ---------- 소통창 공지 (2026-12-28 6차) ----------
   * 소통창 크기/필터: 플레이어 채팅 + 아래 두 공지만. 시스템 안내·퀘스트·강화 결과 등은 토스트로만 보인다.
   *   ① (플레이어 이름)이/가 “킹 슬라임” 격퇴!
   *   ② “킹 슬라임” 격퇴 실패…
   */
  function announceNotice(text) {
    if (global.SL.UI && global.SL.UI.chatNotice) global.SL.UI.chatNotice(text);
    else if (global.SL.UI && global.SL.UI.chatPush) global.SL.UI.chatPush('notice', null, text);
  }
  function emitAnnounce(text) {
    rt.lastAnnounce = { text: text, ts: Date.now(), by: profile.uid || 'local' };
    announceNotice(text);
    publishSharedState();
  }
  function announceKingDefeat(name) {
    const nm = String(name || playerName());
    emitAnnounce(nm + CFG.josaIGa(nm) + ' “킹 슬라임” 격퇴!');
  }
  function announceKingFail() {
    emitAnnounce('“킹 슬라임” 격퇴 실패…');
  }

  /* ---------- 사냥터·보스 공유 상태 (2026-12-28 6차) ----------
   * 모든 사냥터/보스 타이머·스폰·보스 단계는 모든 플레이어가 공유한다.
   * RTDB 경로(Net.publishWorld): maps/{meadow|swamp|nest} · boss.
   * 로그인 전이거나 권한이 없으면 Net 은 로컬(outbox)에만 기록하고 게임은 로컬 폴백으로 계속 동작한다.
   */
  function mapPlayerCount(mapId) {
    let n = (state && state.player.map === mapId) ? 1 : 0;
    const others = (global.SL.Net && global.SL.Net.players) || [];
    const now = Date.now(), myUid = profile.uid || 'local';
    others.forEach(function (p) {
      if (!p || p.map !== mapId || p.uid === myUid) return;
      if (p.ts && now - p.ts > 20000) return;
      n++;
    });
    return n;
  }
  function spawnsSnapshot(mapId) {
    const o = {};
    Object.values(rt.monsters).forEach(function (r) {
      if (r.map !== mapId) return;
      o[r.id] = { alive: r.alive, hp: Math.round(r.hp * 100) / 100, respawnAt: r.respawnAt || 0, dispawned: !!r.dispawned };
    });
    return o;
  }
  function bossSnapshot() {
    const k = rt.king;
    return {
      phase: k.phase, alive: k.alive, hp: Math.round(k.hp * 100) / 100, maxHp: k.maxHp,
      respawnAt: k.respawnAt || 0, playerCount: mapPlayerCount('boss'), lastAnnounce: rt.lastAnnounce || null,
    };
  }
  function sharedWorldSnapshot() {
    const maps = {};
    ['meadow', 'swamp', 'nest'].forEach(function (m) { maps[m] = { playerCount: mapPlayerCount(m), spawns: spawnsSnapshot(m) }; });
    return { maps: maps, boss: bossSnapshot() };
  }
  function publishSharedState() {
    const Net = global.SL.Net;
    if (!Net || !Net.publishWorld || !rt.monsters || !rt.king) return;
    if (!rt.worldPubSeen) rt.worldPubSeen = {};
    const seen = rt.worldPubSeen;
    function send(path, val) {
      let j; try { j = JSON.stringify(val); } catch (e) { return; }
      if (seen[path] === j) return;
      seen[path] = j;
      Net.publishWorld(path, val);
    }
    ['meadow', 'swamp', 'nest'].forEach(function (m) { send('maps/' + m, { playerCount: mapPlayerCount(m), spawns: spawnsSnapshot(m) }); });
    send('boss', bossSnapshot());
  }
  /* 다른 클라이언트가 공유 월드에 올린 스냅샷을 로컬 상태에 반영 (검증용으로 직접 호출도 가능) */
  function applyRemoteWorld(w) {
    if (!w || typeof w !== 'object' || !state || !rt.king) return false;
    const myUid = profile.uid || 'local';
    const b = w.boss;
    if (b && typeof b === 'object') {
      const la = b.lastAnnounce;
      if (la && la.text && la.by !== myUid && (!rt.lastAnnounce || (la.ts || 0) > (rt.lastAnnounce.ts || 0))) {
        rt.lastAnnounce = { text: la.text, ts: la.ts || Date.now(), by: la.by || null };
        announceNotice(la.text);
      }
      if (state.player.map !== 'boss') {
        // 보스를 직접 싸우지 않고 있을 때 — 공유 보스 상태(단계·HP·5:00 리스폰 타이머)를 따른다
        const k = rt.king;
        if (typeof b.phase === 'number') {
          const phase = b.phase === 3 ? 3 : (b.phase === 2 ? 2 : 1);
          const maxHp = phase === 3 ? CFG.KING_FINAL.hp : CFG.MONSTERS.king.hp;
          const hp = typeof b.hp === 'number' ? Math.min(b.hp, maxHp) : maxHp;
          k.phase = phase; k.maxHp = maxHp; k.hp = hp; k.hpGhost = hp; k.alive = !!b.alive;
          k.respawnAt = b.respawnAt || 0;
          if (phase === 3 && k.mode !== 'roll' && k.mode !== 'dizzy') { k.mode = 'dizzy'; k.t = CFG.KING_FINAL.dizzyTime; }
          if (phase === 1 && k.alive) { k.mode = 'idle'; }
        } else if (typeof b.respawnAt === 'number' && b.respawnAt > 0 && k.phase === 1 && !k.alive) {
          k.respawnAt = b.respawnAt;   // 보스 리스폰 타이머도 모든 플레이어가 공유
        }
      }
    }
    if (w.maps && typeof w.maps === 'object') {
      Object.keys(w.maps).forEach(function (mapId) {
        if (state.player.map === mapId) return;   // 내가 있는 사냥터는 로컬 시뮬레이션이 우선
        const ms = w.maps[mapId]; if (!ms || !ms.spawns) return;
        Object.keys(ms.spawns).forEach(function (id) {
          const r = rt.monsters[id], s = ms.spawns[id];
          if (!r || !s || r.map !== mapId) return;
          if (typeof s.hp === 'number') { r.hp = Math.min(r.def.hp, Math.max(0, s.hp)); r.hpGhost = r.hp; }
          r.respawnAt = s.respawnAt || 0; r.dispawned = !!s.dispawned; r.alive = !!s.alive;
        });
      });
    }
    return true;
  }

  /* 막타(last hit) 귀속 — 마지막으로 피해를 입힌 플레이어 기록 */
  function localHitBy() { return { uid: profile.uid || 'local', name: playerName() }; }
  function isLocalHit(by) { return !by || by.uid === (profile.uid || 'local'); }

  /* ---------- 상태 초기값 ---------- */
  function freshMonsters() {
    const m = {};
    Object.values(W.MAP_DATA).forEach(function (map) {
      (map.spawns || []).forEach(function (sp) {
        const def = CFG.MONSTERS[sp.type];
        const o = { type: sp.type, map: map.id, alive: true, hp: def.hp, respawnAt: 0, dispawned: false };
        if (def.split) {
          const shDef = shardDefForType(sp.type);
          o.shards = [];
          for (let i = 0; i < def.split; i++) o.shards.push({ alive: false, hp: shDef.hp });
        }
        m[sp.id] = o;
      });
    });
    ['b_green', 'b_yellow', 'b_red'].forEach(function (id) {
      const def = CFG.MONSTERS[id];
      const o = { type: id, map: 'boss', alive: false, hp: def.hp, respawnAt: 0, dispawned: false };
      if (def.split) {
        const shDef = shardDefForType(id);
        o.shards = [];
        for (let i = 0; i < def.split; i++) o.shards.push({ alive: false, hp: shDef.hp });
      }
      m[id] = o;
    });
    return m;
  }
  function shardDefForType(type) { return type === 'b_red' ? CFG.MONSTERS.b_shard : CFG.MONSTERS.shard; }

  function newQuestState() {
    return {
      main: 0,
      mainDone: CFG.MAIN_QUESTS.map(function () { return false; }),
      mainProg: CFG.MAIN_QUESTS.map(function () { return 0; }),
      subs: CFG.SUB_QUESTS.reduce(function (o, q) { o[q.id] = 'locked'; return o; }, {}),
    };
  }

  function newGame() {
    state = {
      version: CFG.VERSION,
      questVersion: CFG.SAVE_QUEST_VERSION,
      createdAt: Date.now(),
      player: {
        lv: 1, exp: 0, hp: CFG.PLAYER.baseHp, gold: 0, potions: 0, map: 'town', x: 44, facing: 1, equippedUid: null,
        armor: { head: null, body: null, legs: null, feet: null }, title: null,
      },
      items: {}, stones: { common: 0, uncommon: 0, rare: 0, epic: 0, legend: 0 },
      weapons: [], armors: [], nextUid: 1,
      equipHidden: equipHiddenDefaults(),
      titles: [],
      quickSlots: [null, null, null],
      monsters: freshMonsters(),
      king: { phase: 1, alive: true, hp: CFG.MONSTERS.king.hp, respawnAt: 0 },
      quests: newQuestState(),
      flags: {
        visited: { town: true }, pathOpen: false, gateUnlocked: false, mainCleared: false, kingSlain: false,
        diedOnce: false, scrollBoughtOnce: false, sylviaIntro1: false, sylviaIntro2: false, guardShown: false,
        sylviaM5Intro: false, sylviaGiftShown: false,
      },
      stats: { killed: { green: 0, yellow: 0, red: 0, king: 0, shard: 0 }, deaths: 0, playTime: 0, goldEarned: 0, hpHealed: 0, dmgDealt: 0 },
      settings: { mute: false },
    };
    Object.keys(CFG.ITEMS).forEach(function (k) { state.items[k] = 0; });
    // 2026-12-29 라운드 13: 막대기 ★ 는 메인 퀘스트 1 「마커스에게 말을 걸어보자!」 보상으로 지급된다 (기본 지급 없음)
    resetRuntime();
    buildRuntimes();
    P.hp = CFG.PLAYER.baseHp;
    enterMap('town', 44, { silent: true, facing: 1 });
    save();
  }

  function resetRuntime() {
    P.vx = 0; P.vy = 0; P.facing = 1; P.onGround = true;
    P.attackCd = 0; P.skillCd = 0; P.potionCd = 0; P.capsuleCd = 0;
    P.attackAnim = 0; P.skillAnim = 0; P.hurtAnim = 0; P.knockT = 0; P.invulnUntil = 0;
    P.shieldUntil = 0; P.away = false; P.speedUntil = 0;
    rt.projectiles.length = 0; rt.fx.length = 0; rt.floats.length = 0;
    rt.input.left = false; rt.input.right = false; rt.jumpReq = false;
    rt.hitstop = 0; rt.bubble = null; rt.townHealAcc = 0;
    rt.occ = {}; rt.occInit = false; rt.bossDispawnAt = 0;
    rt.cutscene = null;
    rt.death = null; rt.reviveT = 0;
    rt.snoozeEvent = false; rt.snoozeArmed = true; rt.snoozeStand = false;
  }

  /* ---------- 런타임 생성 ---------- */
  function buildRuntimes() {
    rt.monsters = {};
    const sv = state.monsters || {};
    Object.values(W.MAP_DATA).forEach(function (map) {
      (map.spawns || []).forEach(function (sp) {
        const def = CFG.MONSTERS[sp.type];
        const s = sv[sp.id] || {};
        const r = {
          id: sp.id, type: sp.type, def: def, map: map.id,
          homeX: sp.x, x: sp.x, y: GY, facing: -1,
          alive: s.alive !== undefined ? !!s.alive : true,
          hp: s.hp != null ? s.hp : def.hp, maxHp: def.hp,
          respawnAt: s.respawnAt || 0,
          dispawned: s.dispawned !== undefined ? !!s.dispawned : false, dispawnAt: 0, lastHitBy: null,
          vx: 0, vy: 0, jy: 0, jvy: 0, onGround: true,
          state: 'idle', t: 0, cd: 0.4, hitDone: false, hitFlash: 0, burn: null,
          pattern: 0, targetX: null, shockR: 0, hitShock: false,
          shards: null, rewarded: true, knockT: 0, knockVx: 0, hpGhost: null,
        };
        r.hpGhost = r.hp;
        if (def.split) {
          const shDef = shardDefForType(sp.type);
          r.shards = [];
          for (let i = 0; i < def.split; i++) {
            const ss = (s.shards && s.shards[i]) || {};
            r.shards.push({ alive: !!ss.alive, hp: ss.hp != null ? ss.hp : shDef.hp, hpGhost: null, x: sp.x + SHARD_OFFSETS[i], y: GY, vx: 0, jy: 0, jvy: 0, facing: -1, state: 'idle', t: 0, cd: 0.4 + i * 0.15, hitFlash: 0, burn: null, knockT: 0, knockVx: 0, lastHitBy: null });
            r.shards[i].hpGhost = r.shards[i].hp;
          }
          // 보상 지급 여부: 새 세이브는 rewarded, 예전 세이브는 "원본 사망 + 분열체 전멸"이면 이미 지급된 것으로 본다
          if (s.rewarded !== undefined) r.rewarded = !!s.rewarded;
          else r.rewarded = s.alive === false && r.shards.every(function (x) { return !x.alive; });
        }
        rt.monsters[sp.id] = r;
      });
    });
    ['b_green', 'b_yellow', 'b_red'].forEach(function (id, i) {
      const def = CFG.MONSTERS[id];
      const s = sv[id] || {};
      const cx = bossCenter();
      const r = {
        id: id, type: id, def: def, map: 'boss',
        homeX: cx + [-96, 0, 96][i], x: cx + [-96, 0, 96][i], y: GY, facing: -1,
        alive: !!s.alive, hp: s.hp != null ? s.hp : def.hp, maxHp: def.hp, respawnAt: 0,
        dispawned: false, dispawnAt: 0, lastHitBy: null,
        vx: 0, vy: 0, jy: 0, jvy: 0, onGround: true,
        state: 'idle', t: 0, cd: DEFAULT_ASSIGN[i], hitDone: false, hitFlash: 0, burn: null, shards: null, rewarded: true,
        pattern: 0, targetX: null, shockR: 0, hitShock: false,
        knockT: 0, knockVx: 0, hpGhost: null,
      };
      r.hpGhost = r.hp;
      if (def.split) {
        const shDef = shardDefForType(id);
        r.shards = [];
        for (let k = 0; k < def.split; k++) {
          const ss = (s.shards && s.shards[k]) || {};
          r.shards.push({ alive: !!ss.alive, hp: ss.hp != null ? ss.hp : shDef.hp, hpGhost: null, x: r.homeX + SHARD_OFFSETS[k], y: GY, vx: 0, jy: 0, jvy: 0, facing: -1, state: 'idle', t: 0, cd: 0.4 + k * 0.15, hitFlash: 0, burn: null, knockT: 0, knockVx: 0, lastHitBy: null });
          r.shards[k].hpGhost = r.shards[k].hp;
        }
        if (s.rewarded !== undefined) r.rewarded = !!s.rewarded;
        else r.rewarded = !s.alive && r.shards.every(function (x) { return !x.alive; });
      }
      rt.monsters[id] = r;
    });
    const ks = state.king || {};
    const kphase = ks.phase || 1;
    const kmax = kphase === 3 ? CFG.KING_FINAL.hp : CFG.MONSTERS.king.hp;
    rt.king = {
      phase: kphase, alive: ks.alive !== undefined ? !!ks.alive : true,
      hp: ks.hp != null ? ks.hp : kmax, maxHp: kmax,
      respawnAt: ks.respawnAt || 0,
      x: bossCenter(), y: GY, yOff: 0, vy: 0, facing: -1,
      mode: 'idle', t: 0, cd: 1.4, targetX: bossCenter(), landHalfW: KING.landHalfW, markTotal: 0,
      hitDirect: false, hitShock: false, shockR: 0,
      hitFlash: 0, burn: null, hpGhost: null, knockT: 0, knockVx: 0,
      rollVx: 0, rollRot: 0, lastHitBy: null,
    };
    rt.king.hpGhost = rt.king.hp;
  }
  function bossCenter() { return CFG.MAPS.boss.w / 2; }

  function syncRuntimeToState() {
    if (!state) return;
    state.player.x = P.x; state.player.facing = P.facing; state.player.map = state.player.map;
    Object.values(rt.monsters).forEach(function (r) {
      const o = { type: r.type, map: r.map, alive: r.alive, hp: Math.max(0, r.hp), respawnAt: r.respawnAt || 0, dispawned: !!r.dispawned };
      if (r.shards) { o.rewarded = !!r.rewarded; o.shards = r.shards.map(function (s) { return { alive: s.alive, hp: Math.max(0, s.hp) }; }); }
      state.monsters[r.id] = o;
    });
    state.king = { phase: rt.king.phase, alive: rt.king.alive, hp: Math.max(0, rt.king.hp), respawnAt: rt.king.respawnAt || 0 };
  }

  /* ---------- 세이브 ---------- */
  /* 2026-12-28 12.28 최종: 등급별 5종 방지권(protect_1~protect_5) 복원.
   *  - 9차 중간 세이브의 단일 키(protectTicket · protect · 최상위 protectTicket)는 ★ 방지권(protect_1)으로 합산 이전.
   *  - protect_1~protect_5 수량은 그대로 보존한다. 키는 지운다. 여러 번 호출해도 중복 증가 없음. */
  function migrateProtectItems(st) {
    if (!st) return 0;
    st.items = st.items || {};
    let moved = 0, changed = 0;
    const addTo1 = function (v) { moved += Math.max(0, Number(v) || 0); };
    if (Object.prototype.hasOwnProperty.call(st.items, 'protect')) { addTo1(st.items.protect); delete st.items.protect; changed += 1; }
    if (Object.prototype.hasOwnProperty.call(st.items, 'protectTicket')) { addTo1(st.items.protectTicket); delete st.items.protectTicket; changed += 1; }
    if (st.protectTicket != null && typeof st.protectTicket !== 'object') { addTo1(st.protectTicket); delete st.protectTicket; changed += 1; }
    if (moved > 0) st.items.protect_1 = (st.items.protect_1 || 0) + moved;
    ['protect_1', 'protect_2', 'protect_3', 'protect_4', 'protect_5'].forEach(function (k) { if (st.items[k] == null) st.items[k] = 0; });
    if (moved > 0) return moved;
    return changed > 0 ? 1 : 0;
  }
  /* 2026-12-28 8차: 구 분열체 점액(slime_shard) → 적색빛 점액(slime_red) 통합 마이그레이션.
   *  slime_shard 수량을 slime_red에 합산하고 원래 키를 지운다. 단축키 슬롯의 slime_shard도 slime_red로 치환.
   *  한 번만 옮기므로 여러 번 호출해도 중복 증가 없음. 바뀐 항목 수를 반환한다. */
  function migrateShardItems(st) {
    if (!st) return 0;
    st.items = st.items || {};
    let changed = 0;
    if (Object.prototype.hasOwnProperty.call(st.items, 'slime_shard')) {
      const moved = Math.max(0, Number(st.items.slime_shard) || 0);
      delete st.items.slime_shard;
      if (moved > 0) st.items.slime_red = (st.items.slime_red || 0) + moved;
      changed += 1;
    }
    if (Array.isArray(st.quickSlots)) {
      st.quickSlots = st.quickSlots.map(function (id) {
        if (id === 'slime_shard') { changed += 1; return 'slime_red'; }
        return id;
      });
    }
    return changed;
  }
  function save() {
    if (!state) return;
    syncRuntimeToState();
    migrateProtectItems(state);
    migrateShardItems(state);
    try { localStorage.setItem(profile.saveKey || CFG.SAVE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  function hasSave() { try { return !!localStorage.getItem(profile.saveKey || CFG.SAVE_KEY); } catch (e) { return false; } }
  function resetSave() { try { localStorage.removeItem(profile.saveKey || CFG.SAVE_KEY); } catch (e) {} }

  function loadGame() {
    let raw; try { raw = localStorage.getItem(profile.saveKey || CFG.SAVE_KEY); } catch (e) { return false; }
    if (!raw) return false;
    let s; try { s = JSON.parse(raw); } catch (e) { return false; }
    if (!s || !s.player) return false;
    state = s;
    state.player = Object.assign({ lv: 1, exp: 0, hp: 100, gold: 0, potions: 0, map: 'town', x: 44, facing: 1, equippedUid: null }, s.player);
    state.player.lv = clamp(state.player.lv | 0 || 1, 1, CFG.PLAYER.maxLevel);
    state.items = state.items || {};
    Object.keys(CFG.ITEMS).forEach(function (k) { if (state.items[k] == null) state.items[k] = 0; });
    // 7차: 예전 세이브의 단일 방지권(protect · protectTicket)을 ★ 방지권(protect_1)으로 옮긴다
    const legacyProtect = migrateProtectItems(state);
    // 8차: 예전 세이브의 분열체 점액(slime_shard)을 적색빛 점액(slime_red)으로 합치고 단축키 슬롯도 치환
    const legacyShard = migrateShardItems(state);
    state.stones = Object.assign({ common: 0, uncommon: 0, rare: 0, epic: 0, legend: 0 }, state.stones);
    // 단축키 슬롯(1·2·3) — 모르는 아이디는 NULL 로 정리
    state.quickSlots = [0, 1, 2].map(function (i) {
      const id = Array.isArray(state.quickSlots) ? state.quickSlots[i] : null;
      return validQuickId(id) ? id : null;
    });
    state.weapons = Array.isArray(state.weapons) ? state.weapons : [];
    state.armors = Array.isArray(state.armors) ? state.armors : [];
    state.nextUid = state.nextUid || 1;
    state.weapons.forEach(function (w) { state.nextUid = Math.max(state.nextUid, (w.uid || 0) + 1); });
    state.armors.forEach(function (a) { state.nextUid = Math.max(state.nextUid, (a.uid || 0) + 1); });
    state.player.armor = Object.assign({ head: null, body: null, legs: null, feet: null }, state.player.armor || {});
    // 장착 중인 보호구가 없어진 경우 정리
    CFG.ARMOR_SLOT_ORDER.forEach(function (sl) {
      const uid = state.player.armor[sl];
      if (uid != null && !state.armors.some(function (a) { return a.uid === uid && CFG.ARMORS[a.defId] && CFG.ARMORS[a.defId].slot === sl; })) state.player.armor[sl] = null;
    });
    // 14f: 보호구 4종 외형 보이기/숨기기 토글 (기본 모두 false = 보임 · 예전 세이브 호환)
    state.equipHidden = Object.assign(equipHiddenDefaults(), state.equipHidden || {});
    EQUIP_HIDDEN_KEYS.forEach(function (k) { state.equipHidden[k] = !!state.equipHidden[k]; });
    state.titles = Array.isArray(state.titles) ? state.titles.filter(function (t) { return !!CFG.TITLES[t]; }) : [];
    if (state.player.title && state.titles.indexOf(state.player.title) < 0) state.player.title = state.titles[0] || null;
    if (!state.monsters) state.monsters = freshMonsters();
    if (!state.king) state.king = { phase: 1, alive: true, hp: CFG.MONSTERS.king.hp, respawnAt: 0 };
    // 2026-12-29 라운드 13: 기존 메인/서브 퀘스트 삭제 → 새 퀘스트(메인 11 + 서브 2)로 깔끔히 교체
    if (state.questVersion !== CFG.SAVE_QUEST_VERSION) {
      state.quests = newQuestState();
      state.questVersion = CFG.SAVE_QUEST_VERSION;
    } else {
      const nq = newQuestState();
      const old = state.quests || {};
      state.quests = nq;
      state.quests.main = clamp(old.main | 0, 0, CFG.MAIN_QUESTS.length);
      CFG.MAIN_QUESTS.forEach(function (q, i) { state.quests.mainDone[i] = !!(old.mainDone && old.mainDone[i]); state.quests.mainProg[i] = (old.mainProg && old.mainProg[i]) | 0; });
      CFG.SUB_QUESTS.forEach(function (q) { if (old.subs && old.subs[q.id]) state.quests.subs[q.id] = old.subs[q.id]; });
      state.quests.main = 0; while (state.quests.main < CFG.MAIN_QUESTS.length && state.quests.mainDone[state.quests.main]) state.quests.main++;
    }
    state.flags = Object.assign({ visited: { town: true }, pathOpen: false, gateUnlocked: false, mainCleared: false, kingSlain: false, diedOnce: false, scrollBoughtOnce: false, sylviaIntro1: false, sylviaIntro2: false, guardShown: false, sylviaM5Intro: false, sylviaGiftShown: false }, state.flags || {});
    if (state.flags.pathOpen && !state.flags.gateUnlocked) state.flags.gateUnlocked = true;
    state.flags.visited = Object.assign({ town: true }, state.flags.visited || {});
    state.stats = Object.assign({ killed: { green: 0, yellow: 0, red: 0, king: 0, shard: 0 }, deaths: 0, playTime: 0, goldEarned: 0, hpHealed: 0, dmgDealt: 0 }, state.stats || {});
    state.stats.killed = Object.assign({ green: 0, yellow: 0, red: 0, king: 0, shard: 0 }, state.stats.killed || {});
    state.settings = Object.assign({ mute: false }, state.settings || {});
    // 0.2v 수정(HP=0 사망 버그): 사망 연출 중 저장된 세이브(hp 0)로 다시 불러와도 HP 0 인 생존 상태가 되지 않도록 최소 1 로 보정
    if (!(state.player.hp > 0)) state.player.hp = Math.min(CFG.statsAt(state.player.lv).hp, 1);
    resetRuntime();
    buildRuntimes();
    const mapId = CFG.MAPS[state.player.map] ? state.player.map : 'town';
    P.hp = clamp(state.player.hp, 1, fullMaxHp());
    P.facing = state.player.facing || 1;
    enterMap(mapId, state.player.x || 70, { silent: true, keepFacing: true });
    Audio.setMuted(!!state.settings.mute);
    autoAdvanceMain();
    if (legacyProtect > 0 || legacyShard > 0) save();
    return true;
  }

  /* ---------- 스탯 ---------- */
  function equippedWeapon() {
    if (!state || state.player.equippedUid == null) return null;
    return state.weapons.find(function (w) { return w.uid === state.player.equippedUid; }) || null;
  }
  // 2026-12-29 라운드 13: 보호구(머리/몸통/다리/발) 장착 및 칭호
  function equippedArmor(slot) {
    if (!state || !state.player.armor) return null;
    const uid = state.player.armor[slot];
    if (uid == null) return null;
    return state.armors.find(function (a) { return a.uid === uid; }) || null;
  }
  function equippedArmors() {
    const out = {};
    CFG.ARMOR_SLOT_ORDER.forEach(function (sl) { out[sl] = equippedArmor(sl); });
    return out;
  }
  /* 14f: 장비 창 눈 모양 토글 — 보호구 4종 외형만 숨긴다 (스탯·방어·이동속도·보호막은 equippedArmor/armorBonus 그대로) */
  const EQUIP_HIDDEN_KEYS = ['helmet', 'armor', 'pants', 'shoes'];
  const EQUIP_HIDDEN_SLOT = { head: 'helmet', body: 'armor', legs: 'pants', feet: 'shoes' };
  function equipHiddenDefaults() { return { helmet: false, armor: false, pants: false, shoes: false }; }
  function equipHiddenState() {
    const o = equipHiddenDefaults();
    if (state && state.equipHidden) EQUIP_HIDDEN_KEYS.forEach(function (k) { o[k] = !!state.equipHidden[k]; });
    return o;
  }
  function setEquipHidden(key, hidden) {
    if (!state || EQUIP_HIDDEN_KEYS.indexOf(key) < 0) return null;
    state.equipHidden = equipHiddenState();
    state.equipHidden[key] = !!hidden;
    save();
    return state.equipHidden[key];
  }
  function toggleEquipHidden(key) {
    const o = equipHiddenState();
    if (EQUIP_HIDDEN_KEYS.indexOf(key) < 0) return null;
    return setEquipHidden(key, !o[key]);
  }
  // 렌더 전용: 숨김(true) 슬롯은 null — 장착 상태·스탯은 그대로
  function armorVisuals() {
    const out = {}; const hid = equipHiddenState();
    CFG.ARMOR_SLOT_ORDER.forEach(function (sl) {
      const a = equippedArmor(sl);
      out[sl] = (a && !hid[EQUIP_HIDDEN_SLOT[sl]]) ? a : null;
    });
    return out;
  }
  function titleOf() { return (state && state.player.title && CFG.TITLES[state.player.title]) || null; }
  function titlePrefix() { return CFG.titlePrefix(state && state.player.title); }
  // 채팅·이름표·상태 창의 표시 이름: [모험가] 전하율
  function displayName() { const p = titlePrefix(); return (p ? p + ' ' : '') + playerName(); }
  function armorBonus() {
    const o = { addHp: 0, movePct: 0, critPct: 0, shieldPct: 0 };
    CFG.ARMOR_SLOT_ORDER.forEach(function (sl) {
      const a = equippedArmor(sl); if (!a) return;
      const def = CFG.ARMORS[a.defId]; if (!def) return;
      if (def.addHp) o.addHp += CFG.Enhance.addHp(def.addHp, a.enh);
      if (def.moveSpeedPct) o.movePct += CFG.Enhance.moveSpeedPct(def.moveSpeedPct, a.enh);
      if (def.critPct) o.critPct += CFG.Enhance.critPct(def.critPct, a.enh);
      if (def.shieldPct) o.shieldPct += CFG.Enhance.shieldPct(def.shieldPct, a.enh);
    });
    return o;
  }
  function weaponEffects(w) {
    const def = CFG.WEAPONS[w.defId];
    const eff = (def && def.effects) || {};
    const o = { burnRate: 0, poisonRate: 0, freezeRate: 0, stunRate: 0, stunDur: 0, lifestealPct: 0, shield: null };
    if (eff.burn) o.burnRate = CFG.Enhance.procPct('burn', eff.burn.chance || eff.burn.base || 0, w.enh);
    if (eff.poison) o.poisonRate = CFG.Enhance.procPct('poison', eff.poison.chance || eff.poison.base || 0, w.enh);
    if (eff.freeze) o.freezeRate = CFG.Enhance.procPct('freeze', eff.freeze.chance || eff.freeze.base || 0, w.enh);
    if (eff.stun) {
      o.stunRate = CFG.Enhance.procPct('stun', eff.stun.chance || eff.stun.base || 0, w.enh);
      o.stunDur = CFG.Enhance.stunDuration(eff.stun.duration || 1, w.enh);   // 라운드 14p: 기본 지속시간 + 강화 추가 지속시간
    }
    if (eff.lifesteal) o.lifestealPct = eff.lifesteal.pct || 0;
    if (eff.shield) o.shield = { reduce: CFG.Enhance.shieldPct(eff.shield.base || 0, w.enh), duration: eff.shield.duration || 0 };
    return o;
  }
  function playerStats() {
    const lv = state.player.lv;
    const base = CFG.statsAt(lv);
    const w = equippedWeapon();
    let wAtk = 0, atkSpeedBonus = 0, critRate = 0, armorPen = 0;
    let burnRate = 0, poisonRate = 0, freezeRate = 0, stunRate = 0, stunDur = 0, lifestealPct = 0, shield = null;
    if (w) {
      const def = CFG.WEAPONS[w.defId];
      const ws = Object.assign({}, def.stats || {}, w.stats || {});
      wAtk = CFG.Enhance.weaponAtk(def.addAtk != null ? def.addAtk : def.atk, w.enh);
      atkSpeedBonus = ws.attackSpeed ? ws.attackSpeed : 0;
      armorPen = ws.armorPen ? ws.armorPen : 0;
      if (ws.critRate) critRate += CFG.Enhance.critPct(ws.critRate, w.enh);
      if (ws.burnRate) burnRate += CFG.Enhance.procPct('burn', ws.burnRate, w.enh);
      const we = weaponEffects(w);
      burnRate += we.burnRate; poisonRate = we.poisonRate; freezeRate = we.freezeRate; stunRate = we.stunRate; stunDur = we.stunDur;
      lifestealPct = we.lifestealPct; shield = we.shield;
    }
    const ab = armorBonus();
    const atkSpeed = CFG.PLAYER.atkSpeed + atkSpeedBonus;
    const finalAtk = base.atk + wAtk;
    // 치명타 확률: 장비 기본 + 강화 추가 합산 · 최종 상한 30%
    const critRaw = critRate + ab.critPct;
    const crit = Math.min(CFG.PLAYER.critCap, critRaw);
    const hpMax = base.hp + ab.addHp;
    const now = Date.now();
    const speedBuff = now < (P.speedUntil || 0);
    const moveSpeed = CFG.PLAYER.moveSpeed * (1 + ab.movePct / 100) * (speedBuff ? CFG.PROVISIONAL.SPEED_POTION_MULT : 1);
    const ttl = titleOf();
    return {
      lv: lv, hpMax: hpMax, baseHp: base.hp, armorAddHp: ab.addHp,
      atkBase: base.atk, weaponAtk: wAtk, finalAtk: finalAtk,
      atkSpeed: atkSpeed, critRate: crit, critRaw: critRaw, critCap: CFG.PLAYER.critCap, critMult: CFG.PLAYER.critMult,
      burnRate: Math.min(100, burnRate), poisonRate: Math.min(100, poisonRate), freezeRate: Math.min(100, freezeRate), stunRate: Math.min(100, stunRate), stunDur: stunDur,
      armorPen: armorPen, lifestealPct: lifestealPct, shield: shield,
      armorMovePct: ab.movePct, movePct: ab.movePct, moveSpeed: moveSpeed, speedBuff: speedBuff,
      slimeDmgMult: ttl ? ttl.slimeDmgMult : 1,
      expNeed: CFG.expNeed(lv),
    };
  }
  // 2026-12-29 라운드 14t: 현재 최대 HP = 레벨 기본 HP + 보호구 추가 HP(playerStats().hpMax)
  //  · 마을 자동 회복·부활·레벨업·로드가 기본 HP(CFG.statsAt(lv).hp)만 참조해 추가 HP가 비던 문제를 막는다
  function fullMaxHp() { return playerStats().hpMax; }
  // 골드 획득(누적 획득 골드 통계 포함)
  function addGold(n) { if (!state || !(n > 0)) return; state.player.gold += n; state.stats.goldEarned = (state.stats.goldEarned || 0) + n; }
  // HP 회복(누적 회복 HP량 통계 포함)
  function healHp(amount) {
    const s = playerStats();
    const before = state.player.hp;
    state.player.hp = Math.min(s.hpMax, before + amount);
    const healed = state.player.hp - before;
    if (healed > 0) state.stats.hpHealed = (state.stats.hpHealed || 0) + healed;
    return healed;
  }
  function weaponDisplay(w) {
    return CFG.weaponDisplayName(w);
  }
  function weaponAtkDisplay(w) {
    const def = CFG.WEAPONS[w.defId];
    // 라운드 14t: 최종 결과만 소수점 첫째 자리 항상 내림 (5×2.25=11.25 → 11.2 · 5×16.05=80.25 → 80.2)
    return CFG.Fmt.fixed1(CFG.Enhance.weaponAtk(def.addAtk != null ? def.addAtk : def.atk, w.enh));
  }

  /* ---------- 맵 이동 ---------- */
  function mapWidth(id) { return CFG.MAPS[id].w; }
  function mapData(id) { return W.MAP_DATA[id]; }

  function resetMapMonsters(mapId) {
    Object.values(rt.monsters).forEach(function (r) {
      if (r.map !== mapId) return;
      r.vx = 0; r.vy = 0; r.jy = 0; r.jvy = 0; r.state = 'idle'; r.t = 0; r.hitDone = false; r.hitFlash = 0;
      r.pattern = 0; r.targetX = null; r.shockR = 0; r.hitShock = false;
      r.knockT = 0; r.knockVx = 0; r.hpGhost = r.hp;
      r.cd = Math.max(r.cd, 0.4 + Math.random() * 0.6);
      if (r.shards) {
        r.shards.forEach(function (s, i) {
          s.vx = 0; s.jy = 0; s.jvy = 0; s.state = 'idle'; s.t = 0; s.hitFlash = 0; s.knockT = 0; s.knockVx = 0; s.hpGhost = s.hp;
          if (s.alive) { s.x = clamp(r.homeX + SHARD_OFFSETS[i], SHARD_MARGIN, mapWidth(mapId) - SHARD_MARGIN); s.y = GY; }
        });
      }
      if (r.alive && !r.def.isBoss) { r.x = r.homeX; r.y = GY; }
    });
    if (mapId === 'boss') {
      const k = rt.king;
      if (k.phase === 3) {
        // 3페이즈(최후의 발악) — 입장 시 헤롱헤롱 상태에서 시작해 3초 뒤 다시 굴러온다
        k.mode = 'dizzy'; k.t = CFG.KING_FINAL.dizzyTime; k.rollVx = 0; k.rollRot = 0; k.hitDirect = false;
        k.yOff = 0; k.vy = 0; k.x = clamp(k.x, 46, mapWidth('boss') - 46); k.shockR = 0; k.targetX = k.x; k.markTotal = 0;
        clearFx('king');
      } else {
        k.mode = 'idle'; k.t = 0; k.yOff = 0; k.vy = 0; k.x = bossCenter(); k.cd = Math.max(k.cd, 1.4); k.shockR = 0;
        k.targetX = bossCenter(); k.markTotal = 0; k.landHalfW = KING.landHalfW;
        clearFx('king');
      }
    }
  }

  /* ---------- 디스폰 최적화 (2026-12-28 6차) ----------
   * 서버 최적화를 위해 사냥터/보스방에 플레이어가 없을 때 몬스터를 정리한다.
   *  · 사냥터: HP가 깨이지 않은(hp >= maxHp) 몬스터는 즉시 디스폰.
   *            HP가 깨인 몬스터는 이탈 시점부터 60초 유지 → 60초 안에 복귀하면 그대로, 지나면 디스폰.
   *  · 보스방: 보스가 활성(1·2·3페이즈)이면 이탈 시점부터 5초 후 디스폰 + 「“킹 슬라임” 격퇴 실패…」 공지 + 보스 초기화.
   *            이미 처치된 5:00 리스폰 카운트다운은 그대로 유지.
   *  · 빈 사냥터에서 리스폰 시간이 돈 개체는 즉시 스폰 대기(디스폰) 상태로 두었다가 플레이어가 들어오면 바로 스폰.
   */
  function dispawnMonster(r) {
    r.alive = false; r.hp = r.def.hp; r.hpGhost = r.def.hp; r.respawnAt = 0; r.dispawnAt = 0; r.dispawned = true;
    r.burn = null; r.hitFlash = 0; r.state = 'idle'; r.t = 0; r.vx = 0; r.vy = 0; r.jy = 0; r.jvy = 0; r.knockT = 0; r.knockVx = 0;
    r.pattern = 0; r.targetX = null; r.shockR = 0; r.hitShock = false; r.hitDone = false; r.cd = 0.4; r.lastHitBy = null;
    if (r.shards) {
      const shDef = shardDefForType(r.type);
      r.shards.forEach(function (s) {
        s.alive = false; s.hp = shDef.hp; s.hpGhost = shDef.hp; s.burn = null; s.state = 'idle'; s.t = 0; s.vx = 0; s.jy = 0; s.jvy = 0;
        s.knockT = 0; s.knockVx = 0; s.hitFlash = 0; s.lastHitBy = null;
      });
      r.rewarded = false;
    }
    clearFx(r.id);
  }

  function onMapLeave(mapId, now) {
    if (mapId === 'boss') {
      const k = rt.king;
      const active = (k.phase === 1 && k.alive) || k.phase === 2 || (k.phase === 3 && k.alive);
      if (active) rt.bossDispawnAt = now + BOSS_DISPAWN_MS;   // 이미 처치(리스폰 대기) 상태면 그 5:00 카운트다운은 건드리지 않는다
      return;
    }
    Object.values(rt.monsters).forEach(function (r) {
      if (r.map !== mapId) return;
      if (!r.alive) return;
      const damaged = (r.hp < r.maxHp) || !!(r.shards && r.shards.some(function (s) { return s.alive; }));
      if (damaged) r.dispawnAt = now + FIELD_DISPAWN_MS;
      else dispawnMonster(r);
    });
  }

  function onMapEnter(mapId, now) {
    if (mapId === 'boss') { rt.bossDispawnAt = 0; return; }   // 5초 안에 복귀하면 디스폰 취소
    Object.values(rt.monsters).forEach(function (r) {
      if (r.map !== mapId) return;
      r.dispawnAt = 0;                                       // 60초 안에 복귀하면 타이머 해제 · 그대로 유지
      if (!r.alive && r.respawnAt === 0 && r.dispawned) reviveMonster(r, now);
    });
  }

  function syncOccupancy(now) {
    // 사망 연출 중에는 어느 사냥터에도 플레이어가 없는 것으로 본다 (보스방이면 5초 뒤 디스폰·실패 공지)
    const curMap = rt.death ? '__dead__' : state.player.map;
    if (!rt.occInit) {
      rt.occInit = true; rt.occ = {};
      CFG.MAP_ORDER.forEach(function (m) {
        rt.occ[m] = (m === curMap);
        if (m === curMap) onMapEnter(m, now);
        else if (m !== 'boss') onMapLeave(m, now);   // 보스는 ‘이탈 전환’이 있을 때만 5초 타이머
      });
      return;
    }
    CFG.MAP_ORDER.forEach(function (m) {
      const cur = curMap === m;
      const was = !!rt.occ[m];
      if (cur && !was) onMapEnter(m, now);
      else if (!cur && was) onMapLeave(m, now);
      rt.occ[m] = cur;
    });
  }

  function updateDispawn(now) {
    Object.values(rt.monsters).forEach(function (r) {
      if (r.dispawnAt > 0 && now >= r.dispawnAt) dispawnMonster(r);
    });
    if (rt.bossDispawnAt > 0 && now >= rt.bossDispawnAt) {
      rt.bossDispawnAt = 0;
      announceKingFail();
      resetBossAfterDispawn();
      save();
    }
  }

  function resetBossAfterDispawn() {
    const k = rt.king;
    k.phase = 1; k.alive = true; k.maxHp = CFG.MONSTERS.king.hp; k.hp = CFG.MONSTERS.king.hp; k.hpGhost = k.hp;
    k.respawnAt = 0; k.x = bossCenter(); k.yOff = 0; k.vy = 0; k.mode = 'idle'; k.t = 0; k.cd = 1.4; k.markTotal = 0;
    k.shockR = 0; k.burn = null; k.hitFlash = 0; k.rollVx = 0; k.rollRot = 0; k.hitDirect = false; k.lastHitBy = null;
    k.targetX = bossCenter(); k.landHalfW = KING.landHalfW;
    clearFx('king');
    ['b_green', 'b_yellow', 'b_red'].forEach(function (id) {
      const r = rt.monsters[id]; if (!r) return;
      r.alive = false; r.hp = r.def.hp; r.hpGhost = r.def.hp; r.respawnAt = 0; r.burn = null; r.hitFlash = 0; r.state = 'idle'; r.t = 0;
      r.vx = 0; r.jy = 0; r.jvy = 0; r.knockT = 0; r.knockVx = 0; r.lastHitBy = null;
      if (r.shards) {
        const shDef = shardDefForType(id);
        r.shards.forEach(function (s) { s.alive = false; s.hp = shDef.hp; s.hpGhost = shDef.hp; s.burn = null; s.state = 'idle'; s.t = 0; s.knockT = 0; s.knockVx = 0; s.lastHitBy = null; });
        r.rewarded = false;
      }
      clearFx(id);
    });
  }

  function enterMap(mapId, x, opts) {
    opts = opts || {};
    state.player.map = mapId;
    P.x = clamp(x, 8, mapWidth(mapId) - 8);
    P.y = GY; P.vx = 0; P.vy = 0; P.onGround = true;
    if (opts.facing) P.facing = opts.facing;
    else if (!opts.keepFacing && x < 100) P.facing = 1;
    rt.projectiles.length = 0;
    rt.fx.length = 0;
    rt.townHealAcc = 0;
    rt.hitstop = 0;
    rt.cutscene = null;
    rt.portalLock = Date.now() + 700;
    if (mapId === 'town') { rt.snoozeArmed = true; rt.snoozeEvent = false; }
    if (mapId !== 'town') rt.snoozeStand = false;
    resetMapMonsters(mapId);
    state.flags.visited[mapId] = true;
    autoAdvanceMain();
    // 카메라 스냅
    const mw = mapWidth(mapId);
    rt.cam.x = clamp(P.x - V.W / 2, 0, Math.max(0, mw - V.W));
    // 방문 퀘스트
    CFG.SUB_QUESTS.forEach(function (q) {
      if (q.type === 'visit' && q.map === mapId && state.quests.subs[q.id] === 'active') {
        state.quests.subProg[q.id] = 1; refreshSubReady();
        if (state.quests.subs[q.id] === 'ready') toast('퀘스트 목표 달성: 「' + q.title + '」 — ' + W.NPCS[q.npc].name + '에게 보고하세요');
      }
    });
    // BGM
    if (mapId === 'town') Audio.playBgm('town');
    else if (mapId === 'boss') Audio.playBgm('boss');
    else Audio.playBgm('field');
    if (!opts.silent) { sfx('portal'); toast('→ ' + CFG.MAPS[mapId].name); save(); }
  }

  function enterPortal(pt) {
    const dest = W.MAP_DATA[pt.to];
    // 2026-12-29 라운드 14n: 마을(640px) — 초원에서 마을로 돌아오면 1-1 포탈지기 스누즈 곁(640-60=580)에 도착
    let enterX = pt.side === 'right' ? 30 : dest.w - 30;
    if (pt.to === 'town') enterX = dest.w - 60;
    enterMap(pt.to, enterX, { facing: pt.side === 'right' ? 1 : -1 });
  }

  /* ---------- 퀘스트 (라운드 13: 메인 11단계 + 서브 2개 전면 교체) ----------
   *  · 각 메인 퀘스트는 ‘진행 중일 때’ 일어난 행동만 진행도(quests.mainProg[i])로 센다.
   *  · NPC 해금: m1 완료 전 다른 NPC 불가 · 알데릭(m3 후) · 실비아(m4 후) · 브론(m5 후)
   */
  function mainGoalMet(idx) {
    const q = CFG.MAIN_QUESTS[idx];
    if (!q) return false;
    return (state.quests.mainProg[idx] || 0) >= (q.goal.count || 1);
  }
  function isMainGoalMet(idx) { return mainGoalMet(idx); }
  let mainAdvancing = false;
  function autoAdvanceMain() {
    if (!state) return;
    if (mainAdvancing) return;
    mainAdvancing = true;
    try {
      while (state.quests.main < CFG.MAIN_QUESTS.length) {
        if (state.quests.mainDone[state.quests.main]) { state.quests.main++; continue; }
        if (!mainGoalMet(state.quests.main)) break;
        if (!completeMain(state.quests.main)) break;
      }
      if (state.quests.main >= CFG.MAIN_QUESTS.length) state.flags.mainCleared = true;
    } finally { mainAdvancing = false; }
  }
  /* 현재 진행 중인 메인 퀘스트 목표에 진행도 기록 — kind/세부 대상이 일치할 때만 */
  function questProg(kind, detail, amount) {
    if (!state) return false;
    const idx = state.quests.main;
    const q = CFG.MAIN_QUESTS[idx];
    if (!q || !q.goal || q.goal.type !== kind) return false;
    if (detail != null && q.goal.target != null && detail !== q.goal.target) return false;
    if (detail != null && q.goal.item != null && detail !== q.goal.item) return false;
    if (detail != null && q.goal.npc != null && detail !== q.goal.npc) return false;
    if (detail != null && q.goal.defId != null && detail !== q.goal.defId) return false;
    const before = state.quests.mainProg[idx] || 0;
    state.quests.mainProg[idx] = Math.min(q.goal.count || 1, before + (amount == null ? 1 : amount));
    if (state.quests.mainProg[idx] !== before) { autoAdvanceMain(); return true; }
    return false;
  }
  function grantTitle(id) {
    if (!CFG.TITLES[id]) return;
    if (state.titles.indexOf(id) < 0) state.titles.push(id);
    if (id === 'adventurer' && !state.player.title) state.player.title = id;   // 모험가 칭호 자동 장착
  }
  function grantMainReward(rw) {
    if (!rw || !state) return;
    if (rw.gold) addGold(rw.gold);
    if (rw.potions) state.player.potions += rw.potions;
    if (rw.stones) Object.keys(rw.stones).forEach(function (k) { state.stones[k] = (state.stones[k] || 0) + rw.stones[k]; });
    if (rw.items) Object.keys(rw.items).forEach(function (k) { state.items[k] = (state.items[k] || 0) + rw.items[k]; });
    if (rw.weapon) {
      // 막대기 ★ 는 보상으로 받은 뒤 플레이어가 직접 장착해야 한다 (m2 몽둥이 마스터)
      state.weapons.push({ uid: state.nextUid++, defId: rw.weapon, enh: 0 });
    }
    if (rw.title) grantTitle(rw.title);
    if (rw.exp) gainExp(rw.exp);
  }
  function completeMain(idx) {
    if (!state || state.quests.mainDone[idx]) return false;
    if (idx !== state.quests.main || !mainGoalMet(idx)) return false;
    state.quests.mainDone[idx] = true;
    state.quests.main = idx + 1;
    const q = CFG.MAIN_QUESTS[idx];
    grantMainReward(q.reward);
    const rtxt = CFG.questRewardLabel(q);
    if (idx < CFG.MAIN_QUESTS.length - 1) {
      toast('메인 퀘스트 완료: 「' + q.title + '」' + (rtxt ? ' · 보수: ' + rtxt : '') + ' → 다음 「' + CFG.MAIN_QUESTS[idx + 1].title + '」');
    } else {
      toast('메인 퀘스트 완료! 「' + q.title + '」' + (rtxt ? ' · 보수: ' + rtxt : '') + ' (스테이지 2 준비 중)');
      state.flags.mainCleared = true;
    }
    sfx('quest');
    save();
    if (!mainAdvancing) autoAdvanceMain();
    return true;
  }
  // NPC 해금 규칙 (라운드 13)
  function npcLocked(npcId) {
    if (!state) return false;
    if (npcId === 'weapon_merchant' || npcId === 'snooze') return false;
    if (!state.quests.mainDone[0]) return true;          // 마커스에게 먼저 말을 걸어야 한다
    if (npcId === 'loot_merchant') return state.quests.main < 3;   // m3(그린 5) 완료 후
    if (npcId === 'potion_merchant') return state.quests.main < 4; // m4(슬라임 오타쿠) 완료 후
    if (npcId === 'blacksmith') return state.quests.main < 5;      // m5(양손에 포션!) 완료 후
    return false;
  }
  /* ---------- 서브 퀘스트 (실비아의 신약 개발 1·2) ---------- */
  function refreshSubReady() { /* 라운드 13: 서브 퀘스트는 ‘보여주기’ 방식 — 별도 준비 상태 없음 */ }
  function findSub(id) { return CFG.SUB_QUESTS.find(function (q) { return q.id === id; }); }
  function npcSubQuest() { return null; }
  function acceptSub() { return false; }
  function reportSub() { return false; }
  function subUnlockedPotion(id) { return state && state.quests.subs[id] === 'done'; }
  /* 실비아 대화 이벤트 판정: 신규 대사(intro) 또는 빛나는 점액 보여주기(show) */
  function sylviaEvent() {
    if (!state) return null;
    const lv = state.player.lv;
    for (let i = 0; i < CFG.SUB_QUESTS.length; i++) {
      const q = CFG.SUB_QUESTS[i];
      const stt = state.quests.subs[q.id];
      if (stt === 'locked' && lv >= q.reqLv) return { type: 'intro', id: q.id };
      if (stt === 'active' && (state.items[q.item] || 0) >= 1) return { type: 'show', id: q.id };
    }
    return null;
  }
  function sylviaIntro(id) {
    const q = findSub(id);
    if (!q || state.quests.subs[id] !== 'locked') return false;
    state.quests.subs[id] = 'active';
    state.flags[id === 'sq1' ? 'sylviaIntro1' : 'sylviaIntro2'] = true;
    toast('서브 퀘스트 수령: 「' + q.title + '」');
    sfx('quest'); save();
    return true;
  }
  // 빛나는 점액 보여주기 — 소모하지 않고 그대로 돌려준다 (회수) · 상점 해금
  function sylviaShow(id) {
    const q = findSub(id);
    if (!q || state.quests.subs[id] !== 'active') return { ok: false, reason: 'state' };
    if ((state.items[q.item] || 0) < 1) return { ok: false, reason: 'item' };
    state.quests.subs[id] = 'done';
    sfx('quest'); save();
    return { ok: true, id: id, unlockPotion: q.unlockPotion, item: q.item };
  }

  /* ---------- 아이템 / 경험치 ---------- */
  function addItem(key, n) {
    if (!CFG.ITEMS[key]) return;
    state.items[key] = (state.items[key] || 0) + n;
    pushFloat(P.x, P.y - 36, '+' + CFG.ITEMS[key].name, CFG.ITEMS[key].shiny === true ? '#fff08a' : CFG.ITEMS[key].color, { style: 'item', vy: -30 });
    refreshSubReady();
  }
  function gainExp(n) {
    if (n <= 0) return;
    pushFloat(P.x, P.y - 30, '+' + fmt2(n) + ' EXP', '#ffe066', { style: 'exp', vy: -34 });
    const pl = state.player;
    if (pl.lv >= CFG.PLAYER.maxLevel) { pl.exp = 0; return; }
    pl.exp += n;
    let leveled = false;
    while (pl.lv < CFG.PLAYER.maxLevel && pl.exp >= CFG.expNeed(pl.lv)) {
      pl.exp -= CFG.expNeed(pl.lv);
      pl.lv++;
      leveled = true;
      const st = CFG.statsAt(pl.lv);
      state.player.hp = fullMaxHp();   // 14t: 레벨업 때도 보호구 추가 HP까지 포함한 전체 HP로 회복
      pushFloat(P.x, P.y - 44, 'LEVEL UP! Lv.' + pl.lv, '#ffd94a', { style: 'levelup', life: 1.6, vy: -10 });
      addFx({ type: 'levelup', x: P.x, y: P.y, t: 0, life: 1.5 });
    }
    if (pl.lv >= CFG.PLAYER.maxLevel) pl.exp = 0;
    if (leveled) {
      const st = CFG.statsAt(pl.lv);
      toast('레벨 업! Lv.' + pl.lv + ' — HP ' + fmt2(fullMaxHp()) + ' / ATK ' + fmt2(st.atk));
      sfx('levelup');
    }
    save();
  }

  /* ---------- 이펙트 ---------- */
  function pushFloat(x, y, text, color, opt) {
    opt = opt || {};
    const style = opt.style || null;
    const f = { x: x, y: y, text: text, color: color || '#ffffff', t: 0, life: opt.life || 1.0, vy: opt.vy || -26, size: opt.size || 7, style: style, grav: opt.grav || 0 };
    // 2027-01-01 라운드 15: 연타 데미지 숫자는 최근에 뜬 같은 계열 숫자와 겹치지 않게 계단식으로 비켜 세운다
    if (style === 'dmg' || style === 'crit' || style === 'player') {
      let n = 0;
      for (let i = 0; i < rt.floats.length; i++) { const g = rt.floats[i]; if (g.style === style && g.t < 0.45) n++; }
      f.ox = n ? (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 7 : 0;
      f.oy = -(n % 3) * 9;
    }
    rt.floats.push(f);
  }
  function addFx(o) { rt.fx.push(o); }
  // 특정 주인(몬스터 id / 'king')이 남긴 이펙트를 지운다 — 죽거나 맵을 벗어난 몬스터의 충격파·예고가 유령처럼 남지 않게
  function clearFx(owner, type) {
    if (!owner) return 0;
    let n = 0;
    for (let i = rt.fx.length - 1; i >= 0; i--) {
      if (rt.fx[i].owner === owner && (!type || rt.fx[i].type === type)) { rt.fx.splice(i, 1); n++; }
    }
    return n;
  }
  function shake(v) { rt.cam.shake = Math.max(rt.cam.shake, v); }

  /* ---------- 플레이어 공격 ---------- */
  function playerRect() { return { x: P.x - P.w / 2, y: P.y - P.h, w: P.w, h: P.h }; }

  function monsterRect(r) {
    const sz = SIZES[r.type];
    return { x: r.x - sz.w / 2, y: GY + r.jy - sz.h, w: sz.w, h: sz.h };
  }
  function shardRect(sh) { const s = SIZES.shard; return { x: sh.x - s.w / 2, y: GY - s.h, w: s.w, h: s.h }; }   // 14t: 시각 크기(18×18)와 일치
  function kingRect() {
    const k = rt.king;
    // 2026-12-28 라운드 12: 3페이즈 「최후의 발악 킹 슬라임」은 축소된 시각 크기와 정확히 같은 히트박스를 쓴다 (점프로 넘을 수 있음)
    if (k.phase === 3) {
      const w = CFG.KING_FINAL.w, h = (k.mode === 'dizzy' ? CFG.KING_FINAL.dizzyH : CFG.KING_FINAL.h);
      return { x: k.x - w / 2, y: GY - h, w: w, h: h };
    }
    return { x: k.x - KING.w / 2, y: GY + k.yOff - KING.h, w: KING.w, h: KING.h };
  }

  function getTargets() {
    const list = [];
    const mapId = state.player.map;
    Object.values(rt.monsters).forEach(function (r) {
      if (r.map !== mapId) return;
      if (r.alive) list.push({ kind: 'monster', rt: r, rect: monsterRect(r) });
      if (r.shards) r.shards.forEach(function (sh, i) { if (sh.alive) list.push({ kind: 'shard', rt: r, idx: i, rect: shardRect(sh) }); });
    });
    if (mapId === 'boss' && rt.king.alive && (rt.king.phase === 1 || rt.king.phase === 3)) list.push({ kind: 'king', rect: kingRect() });
    return list;
  }

  function attack() {
    if (P.attackCd > 0) return false;
    const s = playerStats();
    P.attackCd = 1 / s.atkSpeed;
    P.attackAnim = 0.22;
    // 라운드 16: 연속 평타 콤보 변주 — 1타(오버헤드 내려치기) ↔ 2타(올려치기). 0.9초 안의 연속 공격이면 번갈아 나간다
    const nowAtk = Date.now();
    const seq = (nowAtk - (P.lastAttackAt || 0) < 900) ? ((P.attackSeq || 0) + 1) % 2 : 0;
    P.attackSeq = seq; P.lastAttackAt = nowAtk;
    P.attackKind = seq === 0 ? 'over' : 'rise';
    rt.lastCrit = false;
    addFx({ type: 'slash', x: P.x, y: P.y, dir: P.facing, kind: P.attackKind, t: 0, life: 0.24 });
    sfx('swing');
    const range = 34;
    const hb = P.facing > 0
      ? { x: P.x + 2, y: P.y - 24, w: range, h: 28 }
      : { x: P.x - 2 - range, y: P.y - 24, w: range, h: 28 };
    const hit = new Set();
    let anyHit = false;
    getTargets().forEach(function (t) {
      if (!overlap(hb, t.rect)) return;
      const key = t.kind + ':' + (t.rt ? t.rt.id : 'king') + ':' + (t.idx != null ? t.idx : '');
      if (hit.has(key)) return;
      hit.add(key);
      if (dealDamage(t, s.finalAtk)) anyHit = true;
    });
    if (anyHit) {
      // 라운드 16: 히트스톱 2~3프레임(치명타는 살짝 더 길고 진하게) + 치명타 카메라 흔들림
      const critHit = !!rt.lastCrit;
      rt.hitstop = Math.max(rt.hitstop, critHit ? 0.05 : 0.035);
      shake(critHit ? 0.6 : 0.3);
      // 임팩트 섬광은 히트스톱이 풀리는 순간(무기가 닿는 프레임)에 터진다 — t 를 음수로 두어 지연시킨다
      addFx({ type: 'impact', x: P.x + P.facing * 30, y: P.y - 15, dir: P.facing, kind: P.attackKind, crit: critHit, t: -(critHit ? 0.05 : 0.035), life: critHit ? 0.2 : 0.16 });
    }
    return true;
  }

  function skill() {
    if (P.skillCd > 0) return false;
    const w = equippedWeapon();
    if (!w) return false; // 맨손: 무기 스킬 없음 — 발동·쿨타임·안내 없이 빈칸
    const sk = CFG.SKILLS[CFG.WEAPONS[w.defId].skill];
    if (!sk) return false;
    const s = playerStats();
    P.skillCd = sk.cooldown;
    P.skillAnim = 0.42;
    const hb = P.facing > 0
      ? { x: P.x - 6, y: P.y - sk.height, w: sk.range + 6, h: sk.height + 4 }
      : { x: P.x - sk.range, y: P.y - sk.height, w: sk.range + 6, h: sk.height + 4 };
    addFx({ type: 'skill', x: P.x, y: P.y, dir: P.facing, range: sk.range, t: 0, life: 0.44 });
    sfx('skill'); shake(0.7);
    const base = s.finalAtk * sk.mult;
    const hit = new Set();
    let anyHit = false;
    getTargets().forEach(function (t) {
      if (!overlap(hb, t.rect)) return;
      const key = t.kind + ':' + (t.rt ? t.rt.id : 'king') + ':' + (t.idx != null ? t.idx : '');
      if (hit.has(key)) return;
      hit.add(key);
      if (dealDamage(t, base)) anyHit = true;
    });
    if (anyHit) {
      rt.hitstop = Math.max(rt.hitstop, 0.065); shake(rt.lastCrit ? 1.7 : 1.25);
      addFx({ type: 'impact', x: P.x + P.facing * (sk.range * 0.55), y: P.y - 14, dir: P.facing, kind: 'skill', crit: !!rt.lastCrit, t: -0.065, life: 0.26 });
    }
    return true;
  }

  function dealDamage(t, baseDmg) {
    if (rt.cutscene) return false;   // 페이즈 전환 컷신 동안 킹 슬라임(보스 측) 무적
    const s = playerStats();
    let dmg = baseDmg, crit = false;
    // 2026-12-29 라운드 13: 치명타 대미지 500% (×5) · 확률 상한 30%
    if (s.critRate > 0 && Math.random() * 100 < s.critRate) { dmg *= CFG.PLAYER.critMult; crit = true; }
    rt.lastCrit = crit;   // 라운드 16: attack() 가 히트스톱·흔들림·임팩트 강도를 정하는 데 쓴다
    const mdef = 0;
    dmg = Math.max(1, dmg - mdef * (1 - s.armorPen / 100));
    let holder, cxp, cyp;
    if (t.kind === 'monster') { holder = t.rt; }
    else if (t.kind === 'shard') { holder = t.rt.shards[t.idx]; }
    else { holder = rt.king; }
    // 칭호 「슬라임 박사」: 슬라임 몬스터에게 가하는 대미지 1.1배
    const isSlime = (t.kind === 'king') || !!(t.rt && t.rt.def && (t.rt.def.slime || t.rt.def.black || t.rt.def.isShard));
    if (isSlime && s.slimeDmgMult && s.slimeDmgMult !== 1) dmg *= s.slimeDmgMult;
    dmg = Math.round(dmg * 100) / 100;
    if (holder.hpGhost == null) holder.hpGhost = holder.hp;
    if (holder.hpGhost < holder.hp) holder.hpGhost = holder.hp;
    const applied = Math.min(dmg, Math.max(0, holder.hp));
    holder.hp -= dmg; holder.hitFlash = 0.16;
    state.stats.dmgDealt = (state.stats.dmgDealt || 0) + applied;
    holder.lastHitBy = localHitBy();
    cxp = t.rect.x + t.rect.w / 2; cyp = t.rect.y - 2;
    // 2027-01-01 라운드 15b: 데미지 숫자 시작 y 를 30px 위로 올린다 — 몬스터 HP 바·잔여 HP 숫자(텍스트 레이어)와 겹치지 않고
    //  · HP 바 위에서 또렷하게 떠오른다 (킹 슬라임 치명타도 눈을 가리지 않는다). 상승 폭·중력·연타 스태거는 기존 그대로.
    pushFloat(cxp, cyp - 34, (crit ? '치명 ' : '') + fmt2(Math.round(dmg * 100) / 100), crit ? '#ffd94a' : '#ffffff', { size: crit ? 10 : 8.2, life: 0.72, vy: crit ? -58 : -44, grav: 190, style: crit ? 'crit' : 'dmg' });
    addFx({ type: 'spark', x: cxp, y: cyp + 6, t: 0, life: 0.22, crit: !!crit });
    sfx(crit ? 'crit' : 'hit');
    const kdir = P.facing >= 0 ? 1 : -1;
    if (t.kind === 'monster') {
      const isBoss = !!t.rt.def.black;
      t.rt.knockVx = kdir * (isBoss ? 66 : (t.rt.type === 'red' ? 82 : 128));
      t.rt.knockT = 0.16;
    } else if (t.kind === 'shard') {
      const sh = t.rt.shards[t.idx];
      sh.knockVx = kdir * 150; sh.knockT = 0.15;
    }
    // 흡혈 (무기 고유 — 대미지 비례 HP 회복)
    if (s.lifestealPct > 0) {
      const heal = Math.max(1, Math.floor(applied * s.lifestealPct / 100));
      if (healHp(heal) > 0) pushFloat(P.x, P.y - 28, '+' + fmt2(heal) + ' HP', '#7ee36b', { style: 'heal', vy: -34 });
    }
    // 상태 이상 프레임워크 (2026-12-29): 화상 · 맹독 · 빙화 · 기절 — 같은 상태 이상은 중첩 없이 지속시간 갱신
    const nowT = Date.now();
    if (s.burnRate > 0 && holder.hp > 0 && Math.random() * 100 < s.burnRate) {
      holder.burn = { pct: CFG.STATUS_RULES.burnPctPerSec, until: nowT + CFG.STATUS_RULES.burnSeconds * 1000, acc: 0 };
    }
    if (s.poisonRate > 0 && holder.hp > 0 && Math.random() * 100 < s.poisonRate) {
      holder.poison = { pct: CFG.STATUS_RULES.poisonPctPerSec, until: nowT + CFG.STATUS_RULES.poisonSeconds * 1000, acc: 0 };
    }
    if (s.freezeRate > 0 && holder.hp > 0 && Math.random() * 100 < s.freezeRate) {
      holder.freezeUntil = nowT + CFG.STATUS_RULES.freezeLockSec * 1000;   // 3초 행동 불가 (이후 약화 33%는 프레임워크)
      holder.slowUntil = holder.freezeUntil + 3000;
    }
    if (s.stunRate > 0 && holder.hp > 0 && Math.random() * 100 < s.stunRate) {
      holder.stunUntil = nowT + Math.round((s.stunDur > 0 ? s.stunDur : 0.8) * 1000);
    }
    if (holder.hp <= 0) {
      holder.hp = 0;
      if (t.kind === 'monster') killMonster(t.rt);
      else if (t.kind === 'shard') killShard(t.rt, t.idx);
      else if (rt.king.phase === 3) kingDefeated();
      else startPhase2();
    }
    return true;
  }

  function tickBurn(holder, dt, onZero) {
    if (!holder.burn && !holder.poison) return;
    const mx = holder.maxHp || holder.def && holder.def.hp || 1;
    const now = Date.now();
    let dead = false;
    function tick(st, icon, color) {
      if (!st) return;
      if (now > st.until) return;
      st.acc += dt;
      while (st.acc >= 0.5) {
        st.acc -= 0.5;
        const d = mx * st.pct * 0.5;
        holder.hp -= d;
        pushFloat(P.x + (Math.random() * 16 - 8), P.y - 44, icon + fmt2(Math.round(d * 100) / 100), color, { style: 'dot', size: 6, life: 0.85 });
        if (holder.hp <= 0) { holder.hp = 0; dead = true; return; }
      }
    }
    if (holder.burn) { tick(holder.burn, '🔥', '#ff9a3c'); if (now > holder.burn.until) holder.burn = null; }
    if (dead) { holder.burn = null; holder.poison = null; onZero(); return; }
    if (holder.poison) { tick(holder.poison, '☠', '#9cff7a'); if (now > holder.poison.until) holder.poison = null; }
    if (dead) { holder.burn = null; holder.poison = null; onZero(); }
  }

  /* ---------- 몬스터 처치 ---------- */
  // 처치 보상 1회 지급: EXP · 일반 점액 · 빛나는 전리품 5% 판정 · 처치 통계 · 서브 퀘스트 카운트
  function grantKillRewards(r, by) {
    const def = r.def;
    by = by || r.lastHitBy || localHitBy();
    // 모든 전리품은 막타를 친 플레이어에게만 — 이 클라이언트 플레이어가 막타자가 아니면 지급하지 않는다
    if (!isLocalHit(by)) return;
    if (def.exp > 0) gainExp(def.exp);
    if (def.drop) {
      // 2026-12-28 8차: 레드 슬라임(분열형)의 적색빛 점액은 분열체 4마리가 1개씩 떨어뜨린다.
      // 원본 사이클 완료 시 중복 지급하지 않고, 빛나는 전리품 5% 판정만 원본 개체당 1회 그대로 수행한다.
      const dropViaShards = def.split && !def.black && shardDefForType(r.type).drop === def.drop;
      if (!dropViaShards) addItem(def.drop, 1);
      if (Math.random() < CFG.SHINY_CHANCE) addItem(CFG.ITEMS[def.drop].shinyDrop, 1);
    }
    // 2026-12-28 6차: 몬스터 처치 시 강화석 직접 드랍 없음 — 강화석은 빛나는 전리품 교환·합성·분해로만 얻는다.
    // 통계
    let statKey = r.type;
    if (r.type === 'b_green') statKey = 'green';
    else if (r.type === 'b_yellow') statKey = 'yellow';
    else if (r.type === 'b_red') statKey = 'red';
    if (state.stats.killed[statKey] != null) state.stats.killed[statKey]++;
    // 2026-12-29 라운드 13: 메인 퀘스트 진행 (그린 5 · 옐로우 5 · 레드 20[분열체] · 킹 1)
    if (r.type === 'green' || r.type === 'yellow' || r.type === 'red' || r.type === 'shard') questProg('kill', r.type, 1);
  }

  function killMonster(r) {
    const def = r.def;
    const hitBy = r.lastHitBy || localHitBy();
    r.alive = false; r.respawnAt = 0; r.burn = null;
    clearFx(r.id);
    if (def.split) {
      // 분열체는 개별 보상 없음. 원본의 1회성 보상(EXP·5% 빛나는 판정·처치 통계·퀘스트 카운트·리스폰 타이머)은
      // 분열체 4마리를 모두 처치한 시점에 ‘마지막 분열체 막타 플레이어’에게 원본 개체당 1회만 지급한다.
      // 레드 슬라임의 적색빛 점액은 분열체 1마리마다 1개씩(4마리 = 4개 = 16G) 떨어진다.
      r.rewarded = false;
      const shDef = shardDefForType(r.type);
      r.shards.forEach(function (sh, i) {
        sh.alive = true; sh.hp = shDef.hp; sh.hpGhost = shDef.hp; sh.burn = null;
        sh.x = clamp(r.x + SHARD_OFFSETS[i], SHARD_MARGIN, mapWidth(r.map) - SHARD_MARGIN); sh.y = GY;
        sh.vx = 0; sh.jy = 0; sh.jvy = 0; sh.state = 'idle'; sh.t = 0; sh.knockT = 0; sh.knockVx = 0;
        sh.cd = 0.35 + i * 0.18; sh.facing = r.facing; sh.hitFlash = 0; sh.lastHitBy = null;
      });
      pushFloat(r.x, GY - 46, def.name + ' 분열!', '#ffb3a0', { style: 'text' });
    } else {
      grantKillRewards(r, hitBy);
      if (def.respawn > 0) r.respawnAt = Date.now() + def.respawn * 1000;
    }
    sfx('kill');
    save();
  }

  // 분열체 1마리 처치 보상: 막타 플레이어에게 EXP +4 · 적색빛 점액(4G) 1개 (2026-12-28 8차 통합).
  // 블랙 레드 분열체(b_shard)는 보스 2페이즈 구성이라 exp 0 · drop null → 아무 것도 지급하지 않는다.
  function grantShardRewards(r, sh) {
    const def = shardDefForType(r.type);
    const by = sh.lastHitBy || r.lastHitBy || localHitBy();
    if (!isLocalHit(by)) return;
    if (def.exp > 0) gainExp(def.exp);
    if (def.drop) addItem(def.drop, 1);
  }

  function killShard(r, idx) {
    const sh = r.shards[idx];
    const hitBy = sh.lastHitBy || r.lastHitBy || localHitBy();
    sh.alive = false; sh.hp = 0; sh.burn = null; sh.poison = null;
    if (state.stats.killed.shard != null) state.stats.killed.shard++;
    grantShardRewards(r, sh);
    // 메인 퀘스트 「1 = 4」 — 레드 슬라임(분열체 기준) 20마리 처치
    if (!r.def.black) questProg('kill', 'shard', 1);
    sfx('hit');
    const allDead = r.shards.every(function (s) { return !s.alive; });
    if (allDead) {
      // 분열체 4마리 전멸 = 원본 처치 사이클 완료 → 마지막 분열체 막타 플레이어에게 원본 1회성 보상 지급
      // (EXP 15 · 빛나는 전리품 5% 판정 · 처치 통계 · 퀘스트 카운트 · 15초 리스폰. 레드 적색빛 점액은 분열체 4마리가 각 1개씩 지급)
      r.lastHitBy = hitBy;
      if (!r.rewarded) { r.rewarded = true; grantKillRewards(r, hitBy); }
      if (r.def.respawn > 0) {
        r.respawnAt = Date.now() + r.def.respawn * 1000;
        // 일반 몬스터는 리스폰 대기 텍스트를 띄우지 않는다 (보스만 중앙 카운트다운)
      } else {
        checkBossDefeat();
      }
    }
    save();
  }

  function reviveMonster(r, now) {
    r.alive = true; r.hp = r.def.hp; r.hpGhost = r.def.hp; r.x = r.homeX; r.y = GY;
    r.dispawned = false; r.dispawnAt = 0; r.lastHitBy = null;
    r.vx = 0; r.vy = 0; r.jy = 0; r.jvy = 0; r.state = 'idle'; r.t = 0; r.knockT = 0; r.knockVx = 0;
    r.cd = 0.4 + Math.random() * 0.6; r.respawnAt = 0; r.hitFlash = 0; r.burn = null; r.hitDone = false;
    r.pattern = 0; r.targetX = null; r.shockR = 0; r.hitShock = false;
    if (r.shards) {
      const shDef = shardDefForType(r.type);
      r.rewarded = false;
      r.shards.forEach(function (s) { s.alive = false; s.hp = shDef.hp; s.hpGhost = shDef.hp; s.burn = null; s.state = 'idle'; s.knockT = 0; s.knockVx = 0; });
    }
    clearFx(r.id);
    // 일반 몬스터는 재등장 텍스트를 띄우지 않는다
  }

  /* ---------- 킹 슬라임 ---------- */
  /* 2026-12-28 라운드 12: 페이즈 전환 컷신 (CFG.CUTSCENE.p1to2 = 1.9초 · p2to3 = 2.0초)
   *  · 컷신 동안: 몬스터·플레이어 갱신 정지, 조작(이동·점프·공격·스킬· 물약) 및 피격 차단(무적)
   *  · 페이즈 상태 자체는 컷신 시작 시점에 이미 바뀌므로(세이브·새로고침 호환) 컷신 중 종료되도 안전하다.
   */
  /* 2026-12-29 라운드 13: 페이즈 전환 컷신 약 3초 (p1to2 · p2to3)
   *  · 컷신 동안 킹 슬라임(및 보스 측 몬스터)은 무적 · 공격하지 않는다 (update에서 보스/몬스터 갱신 정지)
   *  · 플레이어는 이동·점프·회복(물약)·재장비 등 재정비 가능 (입력 잠금 해제)
   */
  function beginCutscene(kind) {
    const total = CFG.CUTSCENE[kind] || 3.0;
    rt.cutscene = { kind: kind, t: 0, total: total };
    P.invulnUntil = Math.max(P.invulnUntil, Date.now() + total * 1000 + 300);
  }
  function endCutscene() {
    const c = rt.cutscene;
    if (!c) return false;
    rt.cutscene = null;
    if (c.kind === 'p1to2') {
      toast('킹 슬라임이 검은 슬라임 3종으로 분열했다! (2페이즈)');
      checkBossDefeat();   // 컷신 중 이미 검은 슬라임이 모두 죽어 있으면(검증용 등) 합체 컷신으로 이어 준다
    } else if (c.kind === 'p2to3') {
      const k = rt.king;
      if (k.phase === 3 && k.alive) {
        // 합체 컷신이 끝나면 곧바로 정상 복귀 — 작아진 킹 슬라임이 둥글게 변해 굴러온다
        startRoll(k, true);
        toast('최후의 발악! 킹 슬라임이 둥글게 변해 굴러온다! (3페이즈 · HP ' + CFG.KING_FINAL.hp + ')');
        sfx('bossRoar'); shake(1.2);
      }
    }
    return true;
  }
  function updateCutscene(dt) {
    const c = rt.cutscene;
    if (!c) return;
    c.t += dt;
    if (c.t >= c.total) endCutscene();
  }
  function startPhase2() {
    const k = rt.king;
    if (k.phase === 2) return;
    k.phase = 2; k.alive = false; k.mode = 'idle'; k.yOff = 0; k.vy = 0; k.hp = 0; k.burn = null; k.t = 0;
    k.markTotal = 0; k.shockR = 0; k.targetX = k.x;
    clearFx('king');
    clearFx('b_green'); clearFx('b_yellow'); clearFx('b_red');
    ['b_green', 'b_yellow', 'b_red'].forEach(function (id, i) {
      const r = rt.monsters[id];
      r.alive = true; r.hp = r.def.hp; r.hpGhost = r.def.hp; r.x = r.homeX; r.y = GY; r.jy = 0; r.jvy = 0; r.vx = 0;
      r.state = 'idle'; r.t = 0; r.cd = DEFAULT_ASSIGN[i]; r.hitFlash = 0; r.burn = null; r.hitDone = false; r.knockT = 0; r.knockVx = 0;
      r.pattern = 0; r.targetX = null; r.shockR = 0; r.hitShock = false;
      if (r.shards) {
        const shDef = shardDefForType(id);
        r.rewarded = false;
        r.shards.forEach(function (s) { s.alive = false; s.hp = shDef.hp; s.hpGhost = shDef.hp; s.burn = null; s.knockT = 0; s.knockVx = 0; });
      }
    });
    // 컷신 1→2: 킹 슬라임이 터지며 검은 분열체 3마리로 갈라진다
    beginCutscene('p1to2');
    sfx('bossRoar'); shake(1.2);
    save();
  }
  function checkBossDefeat() {
    const k = rt.king;
    if (k.phase !== 2) return;
    const allDead = ['b_green', 'b_yellow', 'b_red'].every(function (id) {
      const r = rt.monsters[id];
      if (r.alive) return false;
      if (r.shards) return r.shards.every(function (s) { return !s.alive; });
      return true;
    });
    // 2페이즈 검은 슬라임 3마리를 모두 격퇴하면 보스 처치가 아니라 3페이즈 「최후의 발악 킹 슬라임」 발동!
    if (allDead) startPhase3();
  }

  /* ---------- 킹 슬라임 3페이즈 — 「최후의 발악 킹 슬라임」 (2026-12-28 6차) ----------
   * HP 200. 동그랗게 변해 굴러 돌진 → 멈춘 뒤 3초 헤롱헤롱 → 다시 돌진 반복.
   * 구르기 대미지는 CFG.KING_FINAL.rollDmg (55) — 방어력 제거 후 10레벨 HP 190 기준으로 직접 정한 값.
   */
  function startPhase3() {
    const k = rt.king;
    if (k.phase === 3) return;
    k.phase = 3; k.alive = true; k.maxHp = CFG.KING_FINAL.hp; k.hp = CFG.KING_FINAL.hp; k.hpGhost = k.hp;
    k.x = bossCenter(); k.yOff = 0; k.vy = 0; k.markTotal = 0; k.shockR = 0; k.burn = null; k.hitFlash = 0;
    k.rollRot = 0; k.lastHitBy = null; k.rollVx = 0; k.mode = 'gather'; k.t = 0;
    // 컷신 2→3: 흩어진 검은 점액들이 모여 작은 킹 슬라임으로 합체한다 · 끝나면 헤롱헤롱 1.2초 뒤 구르기 시작
    beginCutscene('p2to3');
    sfx('bossRoar'); shake(1.2);
    save();
  }
  function startRoll(k, silent) {
    const dir = P.x >= k.x ? 1 : -1;
    k.facing = dir;
    k.rollVx = dir * CFG.KING_FINAL.rollSpeed;
    k.mode = 'roll'; k.t = CFG.KING_FINAL.rollTime; k.hitDirect = false;
    k.dustT = 0;
    if (!silent) sfx('deny');
  }
  function updateKingPhase3(dt, now) {
    const k = rt.king;
    if (!k.alive) return;
    const mw = mapWidth('boss');
    if (k.mode === 'roll') {
      k.t -= dt;
      k.x += (k.rollVx || 0) * dt;
      k.rollRot = (k.rollRot || 0) + Math.abs(k.rollVx || 0) * dt * 0.19;
      // 굴러가는 먼지 이펙트
      k.dustT = (k.dustT || 0) - dt;
      if (k.dustT <= 0) {
        k.dustT = 0.07;
        addFx({ type: 'dust', x: k.x - Math.sign(k.rollVx || 1) * 18, y: GY, dir: -Math.sign(k.rollVx || 1), t: 0, life: 0.32, owner: 'king' });
      }
      // 타격 판정: 구르기 한 번에 최대 1회 (rollDmg)
      if (!k.hitDirect && overlap(kingRect(), playerRect())) {
        if (hurtPlayer(CFG.KING_FINAL.rollDmg, k.x)) k.hitDirect = true;
      }
      // 벽(또는 좌우 끝)에 닿거나 굴림 시간이 끝나면 멈춰서 헤롱헤롱
      let stopped = false;
      if (k.x <= 46) { k.x = 46; stopped = true; }
      else if (k.x >= mw - 46) { k.x = mw - 46; stopped = true; }
      if (stopped || k.t <= 0) {
        k.mode = 'dizzy'; k.t = CFG.KING_FINAL.dizzyTime; k.rollVx = 0; k.hitDirect = false;
        addFx({ type: 'dust', x: k.x, y: GY, dir: 0, t: 0, life: 0.38, owner: 'king' });
        sfx('deny'); shake(0.5);
      }
    } else if (k.mode === 'dizzy') {
      k.t -= dt;
      if (k.t <= 0) startRoll(k);
    } else {
      // 로드/입장 직후 등 상태가 비어 있으면 헤롱헤롱부터
      k.mode = 'dizzy'; k.t = CFG.KING_FINAL.dizzyTime; k.rollVx = 0;
    }
  }

  function kingDefeated() {
    const k = rt.king;
    const by = k.lastHitBy || localHitBy();   // 3페이즈 최후의 발악 막타 기준
    rt.cutscene = null;
    k.phase = 1; k.alive = false; k.maxHp = CFG.MONSTERS.king.hp; k.respawnAt = Date.now() + CFG.MONSTERS.king.respawn * 1000;
    k.yOff = 0; k.vy = 0; k.mode = 'idle'; k.shockR = 0; k.burn = null; k.hpGhost = 0; k.markTotal = 0; k.rollVx = 0; k.rollRot = 0; k.hitDirect = false; k.lastHitBy = null;
    clearFx('king');
    if (isLocalHit(by)) {
      state.stats.killed.king = (state.stats.killed.king || 0) + 1;
      gainExp(CFG.MONSTERS.king.exp);
      addItem('slime_black', 1);
      if (Math.random() < CFG.SHINY_CHANCE) addItem('shiny_black', 1);
      // 2026-12-28 6차: 킹 슬라임도 강화석 직접 드랍 없음 (빛나는 칠흑빛 점액 1개 → 정제 강화석 1개 교환으로만)
      toast('최후의 발악까지 격퇴! 100 EXP + 칠흑빛 점액 획득!');
    }
    sfx('levelup');
    state.flags.kingSlain = true;
    if (isLocalHit(by)) questProg('kill', 'king', 1);   // 메인 퀘스트 「KING OF SLIME」
    announceKingDefeat(by.name);
    autoAdvanceMain();
    save();
  }

  function updateKing(dt, now) {
    const k = rt.king;
    k.hitFlash = Math.max(0, k.hitFlash - dt);
    if (k.hpGhost == null) k.hpGhost = k.hp;
    if (k.hpGhost > k.hp) k.hpGhost = Math.max(k.hp, k.hpGhost - dt * k.maxHp * 2.8); else k.hpGhost = k.hp;
    tickBurn(k, dt, function () {
      if (k.phase === 1 && k.alive) startPhase2();
      else if (k.phase === 3 && k.alive) kingDefeated();
    });
    // 5분 리스폰
    if (k.phase === 1 && !k.alive && k.respawnAt > 0 && now >= k.respawnAt) {
      k.alive = true; k.hp = CFG.MONSTERS.king.hp; k.hpGhost = CFG.MONSTERS.king.hp; k.maxHp = CFG.MONSTERS.king.hp; k.respawnAt = 0; k.mode = 'idle'; k.cd = 1.5; k.x = bossCenter(); k.yOff = 0; k.vy = 0; k.markTotal = 0;
      if (state.player.map === 'boss') { toast('킹 슬라임이 다시 나타났다!'); sfx('bossRoar'); }
      save();
    }
    if (state.player.map !== 'boss') return;
    if (k.phase === 2) { checkBossDefeat(); return; }
    if (!k.alive) return;
    if (k.phase === 3) { updateKingPhase3(dt, now); return; }
    const mw = mapWidth('boss');
    k.cd = Math.max(0, k.cd - dt);
    if (k.x >= P.x) k.facing = -1; else k.facing = 1;
    switch (k.mode) {
      case 'idle': {
        const cx = bossCenter();
        k.x += (cx - k.x) * Math.min(1, dt * 2);
        if (k.cd <= 0) { k.mode = 'compress'; k.t = KING.compressTime; sfx('deny'); }
        break;
      }
      case 'compress': {
        k.t -= dt;
        if (k.t <= 0) { k.mode = 'leap'; k.t = KING.leapTime; }
        break;
      }
      case 'leap': {
        // 높이 뛰어올라 화면 위쪽 밖으로 완전히 사라진다
        k.t -= dt;
        const pr = 1 - Math.max(0, k.t) / KING.leapTime;
        k.yOff = -KING.leapHeight * Math.sin(Math.PI / 2 * Math.min(1, Math.max(0, pr)));
        if (k.t <= 0) {
          k.yOff = -KING.leapHeight;
          k.mode = 'mark'; k.t = KING.markTime; k.markTotal = KING.markTime;
          k.targetX = clamp(P.x, 60, mw - 60);
          k.landHalfW = CFG.MONSTERS.king.shockRadius;   // 라운드 12: 경고 반지름 = 실제 낙하·충격파 판정 반지름 (92×1.25=115)
          // 빨간 경고 돔을 fx로 그린다 (예고 mark + 낙하 fall 동안 유지 → 착지 순간 clearFx('king','shockmark'))
          addFx({ type: 'shockmark', x: k.targetX, y: GY, t: 0, life: KING.markTime + 0.7, radius: k.landHalfW, black: true, owner: 'king' });
          sfx('deny');
        }
        break;
      }
      case 'mark': {
        // 화면 밖에서 대기하며, 착지 지점에 빨간 경고 돔(shockmark fx)이 차오른다
        k.t -= dt;
        k.yOff = -KING.leapHeight;
        k.x = k.targetX;
        if (k.t <= 0) { k.x = k.targetX; k.mode = 'fall'; k.vy = 0; }
        break;
      }
      case 'fall': {
        k.vy += KING.fallG * dt;
        k.yOff += k.vy * dt;
        if (k.yOff >= 0) {
          k.yOff = 0; k.vy = 0; k.x = k.targetX;
          k.mode = 'shock'; k.t = KING.shockTime; k.shockR = 0;
          k.hitDirect = false; k.hitShock = false;
          // 낙하 피해: 빨간 경고 돔과 완전히 같은 돔 판정(shockHitPlayer)으로 변경
          if (shockHitPlayer(k.landHalfW, k.x)) { if (hurtPlayer(CFG.MONSTERS.king.landDmg, k.x)) k.hitDirect = true; }
          clearFx('king', 'shockmark');
          addFx({ type: 'shock', x: k.x, y: GY, t: 0, life: KING.shockTime, radius: CFG.MONSTERS.king.shockRadius, owner: 'king' });
          addFx({ type: 'dust', x: k.x, y: GY, dir: 0, t: 0, life: 0.4, owner: 'king' });
          sfx('slam'); shake(1.4);
        }
        break;
      }
      case 'shock': {
        k.t -= dt;
        const pr = 1 - Math.max(0, k.t) / KING.shockTime;
        k.shockR = CFG.MONSTERS.king.shockRadius * Math.min(1, pr / 0.75);
        if (!k.hitDirect && !k.hitShock && shockHitPlayer(k.shockR, k.x)) {
          if (hurtPlayer(CFG.MONSTERS.king.shockDmg, k.x)) k.hitShock = true;
        }
        if (k.t <= 0) { k.mode = 'recover'; k.t = KING.recoverTime; k.markTotal = 0; }
        break;
      }
      case 'recover': {
        k.t -= dt;
        if (k.t <= 0) { k.mode = 'idle'; k.cd = CFG.MONSTERS.king.interval; }
        break;
      }
    }
  }

  /* ---------- 몬스터 AI ---------- */
  // 라운드 14p: 화상 상태인 대상은 ATK 20% 감소 (화상 기본 효과 — 강화해도 변하지 않음)
  function monAtkOf(r, base) {
    const b = base || 0;
    if (r && r.burn && Date.now() < r.burn.until) return Math.round(b * (1 - CFG.STATUS_RULES.burnAtkCut) * 100) / 100;
    return b;
  }
  function updateMonsterAI(r, dt) {
    const def = r.def;
    const mw = mapWidth(r.map);
    r.hitFlash = Math.max(0, r.hitFlash - dt);
    r.cd = Math.max(0, r.cd - dt);
    // 상태 이상 프레임워크(2026-12-29): 빙화·기절 동안 행동 불가 (남은 시간만 감소)
    const nowF = Date.now();
    if (r.freezeUntil && nowF < r.freezeUntil) { r.vx = 0; return; }
    if (r.stunUntil && nowF < r.stunUntil) { r.vx = 0; return; }
    // 점프 오프셋 물리
    if (r.jy < 0 || r.jvy < 0) {
      r.jy += r.jvy * dt; r.jvy += 900 * dt;
      if (r.jy >= 0) { r.jy = 0; r.jvy = 0; if (r.state === 'attack') r.t = Math.min(r.t, 0.08); }
    }
    const dx = P.x - r.x, adx = Math.abs(dx), dir = dx >= 0 ? 1 : -1;
    const playerOnGround = P.y >= GY - 26;
    if (def.kind === 'melee') {
      if (r.state === 'idle') {
        if (adx > 26 && adx < def.aggro) { r.vx = dir * def.speed; r.facing = dir; }
        else r.vx = 0;
        if (adx < 30 && r.cd <= 0 && playerOnGround) { r.state = 'windup'; r.t = 0.42; r.vx = 0; r.facing = dir; }
      } else if (r.state === 'windup') {
        r.t -= dt;
        if (r.t <= 0) { r.state = 'attack'; r.t = 0.42; r.hitDone = false; r.vx = dir * 135; r.jvy = -150; r.jy = -0.01; r.facing = dir; }
      } else if (r.state === 'attack') {
        r.t -= dt;
        // 14t: 공격 판정 박스도 확대된 몸집(SIZES)에 맞춘다 — 기존 16×16 → 몸집 폭 × (몸집 높이 + 0.33)
        const msz = SIZES[r.type] || { w: 16, h: 12 };
        const mpd = Math.round(msz.h * 0.33);
        const box = { x: r.x - msz.w / 2, y: GY + r.jy - msz.h - mpd, w: msz.w, h: msz.h + mpd };
        if (!r.hitDone && overlap(box, playerRect())) { if (hurtPlayer(monAtkOf(r, def.atk), r.x)) r.hitDone = true; else r.hitDone = false; }
        if (r.t <= 0) { r.state = 'recover'; r.t = 0.25; r.vx = 0; }
      } else if (r.state === 'recover') {
        r.t -= dt;
        if (r.t <= 0) { r.state = 'idle'; r.cd = def.interval; }
      }
    } else if (def.kind === 'ranged') {
      if (r.state === 'idle') {
        if (adx < 78) r.vx = -dir * def.speed;
        else if (adx > 190 && adx < 380) r.vx = dir * def.speed;
        else r.vx = 0;
        r.facing = dir;
        if (r.cd <= 0 && adx < def.aggro) { r.state = 'windup'; r.t = 0.55; r.vx = 0; r.facing = dir; }
      } else if (r.state === 'windup') {
        r.t -= dt;
        if (r.t <= 0) {
          rt.projectiles.push({ x: r.x + dir * Math.round(10 * WS.projectile), y: GY - Math.round(8 * WS.projectile), vx: dir * 175, vy: 0, w: Math.round(9 * WS.projectile), h: Math.round(5 * WS.projectile), dmg: monAtkOf(r, def.atk), life: 2.4, kind: 'spike', black: !!def.black });
          r.state = 'recover'; r.t = 0.25; r.cd = def.interval;
          sfx('swing');
        }
      } else if (r.state === 'recover') {
        r.t -= dt;
        if (r.t <= 0) r.state = 'idle';
      }
    } else if (def.kind === 'charge') {
      const shockR = def.shockRadius || 46;
      // 2026-12-28 추가 요청: 돌진 스킬 사용 트리거 — 플레이어가 돌진 스킬 사정범위(dashRange 210)의 70%(147) 거리 내에 있을 때만 돌진.
      // (점프→충격파 패턴은 기존 사정범위 dashRange 그대로)
      const dashRange = 210;
      const dashTrigger = dashRange * 0.7;
      if (r.state === 'idle') {
        if (adx > 46 && adx < def.aggro) { r.vx = dir * def.speed; r.facing = dir; }
        else r.vx = 0;
        if (r.cd <= 0 && playerOnGround && (r.pattern === 1 ? adx < dashRange : adx <= dashTrigger)) {
          if (r.pattern === 1) {
            // 2번째 패턴: 웅크려 예고한 뒤 점프 → 착지 지점에 충격파
            r.state = 'jwindup'; r.t = JUMP.teleTime; r.vx = 0; r.facing = dir;
            r.targetX = clamp(P.x, 16, mw - 16);
            addFx({ type: 'shockmark', x: r.targetX, y: GY, t: 0, life: JUMP.teleTime + JUMP.airTime, radius: shockR, black: !!def.black, owner: r.id });
            sfx('deny');
          } else {
            r.state = 'windup'; r.t = 0.5; r.vx = 0; r.facing = dir;
          }
        }
      } else if (r.state === 'windup') {
        r.t -= dt;
        if (r.t <= 0) { r.state = 'attack'; r.t = 0.48; r.vx = dir * 240; r.hitDone = false; r.facing = dir; r.pattern = 1; }
      } else if (r.state === 'attack') {
        r.t -= dt;
        // 14t: 돌진 판정 박스도 확대된 몸집에 맞춘다 (기존 20×15 → 몸집 폭 × 몸집 높이의 0.75)
        const csz = SIZES[r.type] || { w: 20, h: 20 };
        const chh = Math.round(csz.h * 0.75);
        const box = { x: r.x - csz.w / 2, y: GY - chh, w: csz.w, h: chh };
        if (!r.hitDone && overlap(box, playerRect())) { if (hurtPlayer(monAtkOf(r, def.atk), r.x)) r.hitDone = true; }
        if (r.t <= 0) { r.state = 'recover'; r.t = 0.3; r.vx = 0; }
      } else if (r.state === 'jwindup') {
        r.t -= dt;
        r.vx = 0;
        if (r.t <= 0) {
          // 점프 시작: 착지 지점(targetX)까지 정확히 도달하도록 보간한다 (넉백에 밀려 엉뚱한 곳에 떨어지지 않음)
          r.state = 'jump'; r.t = JUMP.airTime;
          r.jvy = -JUMP.g * JUMP.airTime / 2; r.jy = -0.01;
          r.jumpFromX = r.x; r.vx = 0; r.knockT = 0; r.knockVx = 0;
          r.hitShock = false; r.shockR = 0;
          sfx('swing');
        }
      } else if (r.state === 'jump') {
        r.t -= dt;
        const pr = 1 - Math.max(0, r.t) / JUMP.airTime;
        // 예고한 빨간 바운더리 위치(targetX)에 정확히 착지한다
        r.x = clamp(r.jumpFromX + (r.targetX - r.jumpFromX) * Math.min(1, Math.max(0, pr)), 12, mw - 12);
        if (r.jy >= 0 && r.jvy === 0) {
          // 착지 → 붉은 충격파 (예고한 위치와 정확히 같은 곳)
          r.jy = 0; r.vx = 0; r.x = clamp(r.targetX, 12, mw - 12); r.knockT = 0; r.knockVx = 0;
          r.state = 'shock'; r.t = JUMP.shockTime; r.shockR = 0; r.hitShock = false;
          addFx({ type: 'shock', x: r.x, y: GY, t: 0, life: JUMP.shockTime, radius: shockR, red: true, black: !!def.black, owner: r.id });
          addFx({ type: 'dust', x: r.x, y: GY, dir: 0, t: 0, life: 0.32, owner: r.id });
          sfx('slam'); shake(0.9);
        }
      } else if (r.state === 'shock') {
        r.t -= dt;
        const pr = 1 - Math.max(0, r.t) / JUMP.shockTime;
        r.shockR = shockR * Math.min(1, pr / 0.75);
        // 2026-12-28 라운드 12: 실제 판정 = 빨간 경고 돔과 같은 반타원(가로 r.shockR · 높이 0.55×r.shockR)
        if (!r.hitShock && shockHitPlayer(r.shockR, r.x)) {
          if (hurtPlayer(monAtkOf(r, def.shockDmg != null ? def.shockDmg : def.atk), r.x)) r.hitShock = true;
        }
        if (r.t <= 0) { r.state = 'recover'; r.t = 0.35; r.vx = 0; r.pattern = 0; }
      } else if (r.state === 'recover') {
        r.t -= dt;
        if (r.t <= 0) { r.state = 'idle'; r.cd = def.interval; }
      }
    }
    if (r.knockT > 0) { r.knockT = Math.max(0, r.knockT - dt); r.x += r.knockVx * dt; r.knockVx *= 0.82; }
    if (r.state !== 'jump') r.x = clamp(r.x + r.vx * (r.knockT > 0 ? 0.2 : 1) * dt, 12, mw - 12);
  }

  function updateMonsters(dt, now) {
    const mapId = state.player.map;
    // HP 잔상 바 감소 (모든 맵 · 화면 밖 포함)
    Object.values(rt.monsters).forEach(function (r) {
      const mx = r.maxHp || r.def.hp;
      if (r.hpGhost == null) r.hpGhost = r.hp;
      if (r.hpGhost > r.hp) r.hpGhost = Math.max(r.hp, r.hpGhost - dt * mx * 2.8); else r.hpGhost = r.hp;
      if (r.shards) {
        const sm = shardDefForType(r.type).hp;
        r.shards.forEach(function (sh) {
          if (sh.hpGhost == null) sh.hpGhost = sh.hp;
          if (sh.hpGhost > sh.hp) sh.hpGhost = Math.max(sh.hp, sh.hpGhost - dt * sm * 2.8); else sh.hpGhost = sh.hp;
        });
      }
    });
    Object.values(rt.monsters).forEach(function (r) {
      if (r.map === mapId) {
        if (r.alive) {
          tickBurn(r, dt, function () { killMonster(r); });
          if (r.alive) updateMonsterAI(r, dt);
        }
        if (r.shards) {
          r.shards.forEach(function (sh, i) {
            if (!sh.alive) return;
            tickBurn(sh, dt, function () { killShard(r, i); });
            if (!sh.alive) return;
            updateShardAI(r, sh, i, dt);
          });
        }
      }
    });
    updateKing(dt, now);
    // 리스폰 (모든 맵) — 빈 사냥터에서 리스폰 시간이 돈 개체는 즉시 스폰 가능한 ‘디스폰’ 상태로 두었다가 플레이어가 들어오면 바로 스폰
    Object.values(rt.monsters).forEach(function (r) {
      const occupied = !!rt.occ[r.map];
      if (!r.alive && r.respawnAt > 0 && now >= r.respawnAt) {
        if (occupied) reviveMonster(r, now);
        else {
          r.respawnAt = 0; r.hp = r.def.hp; r.hpGhost = r.def.hp; r.alive = false; r.dispawned = true; r.dispawnAt = 0; r.burn = null;
          if (r.shards) {
            const shDef = shardDefForType(r.type);
            r.shards.forEach(function (s) { s.alive = false; s.hp = shDef.hp; s.hpGhost = shDef.hp; s.burn = null; });
            r.rewarded = false;
          }
        }
      }
      // 분열체가 전부 죽었는데 타이머가 비어 있으면 시작 (로드 직후 등 · 예전 세이브 호환 · 디스폰 상태는 제외)
      if (!r.alive && r.respawnAt === 0 && !r.dispawned && r.shards && r.shards.length && r.shards.every(function (s) { return !s.alive; })) {
        r.rewarded = true;
        if (r.def.respawn > 0) r.respawnAt = now + r.def.respawn * 1000;
      }
    });
  }

  function updateShardAI(r, sh, idx, dt) {
    const def = shardDefForType(r.type);
    const mw = mapWidth(r.map);
    sh.hitFlash = Math.max(0, sh.hitFlash - dt);
    sh.cd = Math.max(0, sh.cd - dt);
    if (sh.jy < 0 || sh.jvy < 0) {
      sh.jy += sh.jvy * dt; sh.jvy += 900 * dt;
      if (sh.jy >= 0) { sh.jy = 0; sh.jvy = 0; if (sh.state === 'attack') sh.t = Math.min(sh.t, 0.07); }
    }
    const dx = P.x - sh.x, adx = Math.abs(dx), dir = dx >= 0 ? 1 : -1;
    if (sh.state === 'idle') {
      // 14t: 분열체가 18px 로 커진 만큼 접근 정지·공격 시작 거리도 1.75배 (22→30 · 24→32)
      if (adx > Math.round(22 * WS.shard) && adx < def.aggro) { sh.vx = dir * def.speed; sh.facing = dir; } else sh.vx = 0;
      if (adx < Math.round(24 * WS.shard) && sh.cd <= 0 && P.y >= GY - 26) { sh.state = 'windup'; sh.t = 0.3; sh.vx = 0; sh.facing = dir; }
    } else if (sh.state === 'windup') {
      sh.t -= dt;
      if (sh.t <= 0) { sh.state = 'attack'; sh.t = 0.3; sh.hitDone = false; sh.vx = dir * 170; sh.jvy = -120; sh.jy = -0.01; sh.facing = dir; }
    } else if (sh.state === 'attack') {
      sh.t -= dt;
      const ssz = SIZES.shard; const box = { x: sh.x - ssz.w / 2, y: GY + sh.jy - ssz.h, w: ssz.w, h: ssz.h };   // 14t: 분열체 10×10 → 18×18
      if (!sh.hitDone && overlap(box, playerRect())) { if (hurtPlayer(monAtkOf(sh, def.atk), sh.x)) sh.hitDone = true; }
      if (sh.t <= 0) { sh.state = 'recover'; sh.t = 0.2; sh.vx = 0; }
    } else if (sh.state === 'recover') {
      sh.t -= dt;
      if (sh.t <= 0) { sh.state = 'idle'; sh.cd = def.interval; }
    }
    if (sh.knockT > 0) { sh.knockT = Math.max(0, sh.knockT - dt); sh.x += sh.knockVx * dt; sh.knockVx *= 0.82; }
    sh.x = clamp(sh.x + sh.vx * (sh.knockT > 0 ? 0.2 : 1) * dt, 12, mw - 12);
    sh.y = GY;
  }

  /* ---------- 플레이어 피격 ---------- */
  // 2026-12-29 라운드 13: 화면 이탈 보호막 — 화면을 벗어난 동안 + 복귀 후 3초간 무적
  function shieldActive() { return P.away || Date.now() < (P.shieldUntil || 0); }
  function onVisibilityHidden() {
    P.away = true;
    P.shieldUntil = Date.now() + 1000 * 60 * 60 * 24;
  }
  function onVisibilityVisible() {
    P.away = false;
    P.shieldUntil = Date.now() + CFG.PROVISIONAL.SHIELD_AFTER_RETURN_MS;
  }
  function hurtPlayer(rawAtk, srcX) {
    const now = Date.now();
    if (rt.death || rt.cutscene) return false;
    if (shieldActive()) return false;             // 화면 이탈·복귀 3초 보호막
    if (now < P.invulnUntil) return false;
    if (state.player.map === 'town') return false;
    // 2026-12-28 6차: 방어력 감산 없음 — 몬스터 공격력이 그대로 HP에서 깎인다
    const dmg = Math.max(1, rawAtk);
    state.player.hp = Math.max(0, state.player.hp - dmg);
    P.invulnUntil = now + CFG.PLAYER.invulnMs;
    P.hurtAnim = 0.25;
    if (srcX != null) {
      P.vx = (P.x >= srcX ? 1 : -1) * 120; P.vy = -120; P.onGround = false; P.knockT = 0.2;
    }
    pushFloat(P.x, P.y - 26, '-' + dmg, '#ff6b6b', { style: 'player', vy: -46, grav: 190, life: 0.8 });
    sfx('hurt'); shake(0.5);
    if (state.player.hp <= 0) onPlayerDeath();
    else save();
    return true;
  }

  /* ---------- 사망 · 아이템 소실 · 부활 (2026-12-28 6차 추가 요청) ----------
   *  · 12.28 21시 최율 님 요청("죽을 때 전리품만 잃게 해줘"): 사망 시 15% 확률로 소실되는 것은
   *    「전리품」(점액 4종 + 빛나는 전리품 4종) 1개마다 독립적으로만 적용된다.
   *    무기(weapons) · 강화석 · 하위 HP 물약 · 무기 파괴 방지권은 절대 잃지 않는다.
   *  · HP 0 → 1.5초 죽는 모션(조작 잠금) → 화면 흑백 + 「사망하였습니다」 빨간색 + 「리스폰까지 남은 시간」
   *    + 5.0 초 → 0.0 초 카운트다운 → 초록샘 마을 스폰 지점에서 부활 모션(빛기둥 · 0.95초)과 함께 HP 100% 회복.
   */
  function applyDeathItemLoss(randFn) {
    const rnd = typeof randFn === 'function' ? randFn : Math.random;
    const lost = [];
    function rollUnits(n) { let k = 0; for (let i = 0; i < n; i++) if (rnd() < DEATH.lossRate) k++; return k; }
    // 전리품(점액 4종 · 빛나는 전리품 4종)만 — 1개마다 15% 확률로 소실.
    // 강화석 · 하위 HP 물약 · 무기 파괴 방지권 · 무기(weapons)는 제외 — 절대 잃지 않는다.
    Object.keys(state.items).forEach(function (k) {
      const have = state.items[k] || 0; if (have <= 0) return;
      const it = CFG.ITEMS[k]; if (!it) return;
      if (it.kind !== '전리품' && it.kind !== '빛나는 전리품') return;   // 강화 보조(방지권) 등은 제외
      let lostN = Math.min(rollUnits(have), have);
      if (lostN > 0) { state.items[k] -= lostN; lost.push({ key: k, name: it.name, n: lostN }); }
    });
    const text = lost.length
      ? ('잃은 아이템: ' + lost.map(function (x) { return x.name + ' -' + x.n; }).join(', '))
      : '잃은 아이템 없음';
    refreshSubReady();
    return { list: lost, text: text };
  }

  function onPlayerDeath() {
    if (rt.death) return;
    state.stats.deaths = (state.stats.deaths || 0) + 1;
    state.flags.diedOnce = true;   // 라운드 13: 첫 사망 → 초록샘 마을 1-1 포탈지기 스누즈가 포탈을 막고 마을 귀환서를 판매
    state.player.hp = 0;
    rt.input.left = false; rt.input.right = false;
    rt.projectiles.length = 0;
    const lost = applyDeathItemLoss();
    rt.death = { phase: 'motion', t: DEATH.motionTime, motionTotal: DEATH.motionTime, total: DEATH.respawnTime, lost: lost.list, lostText: lost.text };
    addFx({ type: 'deathburst', x: P.x, y: GY - 14, t: 0, life: 0.6 });
    addFx({ type: 'dust', x: P.x, y: GY, dir: 0, t: 0, life: 0.32 });
    sfx('deny'); shake(0.9);
    save();
  }

  function updateDeath(dt) {
    const d = rt.death; if (!d) return;
    if (d.phase === 'motion') {
      d.t -= dt;
      if (d.t <= 0) { d.phase = 'countdown'; d.t = d.total; }
    } else if (d.phase === 'countdown') {
      d.t -= dt;
      if (d.t <= 0) { d.t = 0; doRevive(); }
    }
  }

  function doRevive() {
    const d = rt.death;
    const lostText = d && d.lostText ? d.lostText : '';
    // 14t: 부활도 「HP 100% 회복」 = 기본 HP + 보호구 추가 HP 전체(fullMaxHp)
    state.player.hp = fullMaxHp();
    rt.death = null;
    rt.reviveT = DEATH.reviveTime;                 // 부활 모션
    enterMap('town', DEATH.townSpawnX, { silent: true, facing: 1 });
    P.invulnUntil = Date.now() + 1500;
    P.vx = 0; P.vy = 0; P.onGround = true;
    addFx({ type: 'revive', x: DEATH.townSpawnX, y: GY, t: 0, life: DEATH.reviveTime });
    for (let i = 0; i < 5; i++) addFx({ type: 'dust', x: DEATH.townSpawnX + (i - 2) * 9, y: GY, dir: 0, t: 0, life: 0.28 + i * 0.05 });
    toast('초록샘 마을에서 부활했습니다! HP ' + fmt2(state.player.hp) + ' / ' + fmt2(fullMaxHp()) + (lostText ? ' · ' + lostText : ''));
    sfx('quest');
    save();
  }

  /* ---------- 포탈 · 봉인된 길 ---------- */
  /* 2026-12-29 라운드 14d: 포탈지기 스누즈 (초록샘 마을 1-1 초원 포탈 앞 · 라운드 14m x=412)
   *  · 플레이어가 처음으로 죽은 뒤(flags.diedOnce) 마을의 1-1 포탈 쪽으로 다가오면 일어서서 막고 대화를 시작한다.
   *  · 대화가 끝나면(endSnoozeEvent) 비켜 주고, 스누즈 곁을 벗어나면 다시 막을 준비를 한다.
   *  · 14e: 최초 구매(flags.scrollBoughtOnce)를 마친 뒤에는 자동으로 막거나 말 걸지 않는다 —
   *    다른 상인 NPC처럼 클릭/탭·상호작용 키(E/F)로 말을 걸 때만 대화/구매 창이 열린다.
   */
  function updateSnooze(now) {
    const n = W.NPCS.snooze;
    if (!n) return;
    if (!state.flags.diedOnce) { rt.snoozeStand = false; return; }
    if (state.flags.scrollBoughtOnce) {
      // 첫 구매 완료 후: 깨어 선 채로 대기하고, 자동 대화·이동 차단 없음
      rt.snoozeEvent = false;
      rt.snoozeStand = true;
      return;
    }
    if (rt.snoozeEvent) {
      // 대화 중에는 스누즈가 플레이어를 막는다 (플레이어가 있던 쪽에 머무르게)
      if (rt.snoozeSide > 0) { if (P.x < n.x + 10) P.x = n.x + 10; }
      else if (rt.snoozeSide < 0) { if (P.x > n.x - 10) P.x = n.x - 10; }
      return;
    }
    if (!rt.snoozeArmed) {
      if (Math.abs(P.x - n.x) >= 66) rt.snoozeArmed = true;
      return;
    }
    if (Math.abs(P.x - n.x) <= 22) {
      rt.snoozeArmed = false;
      rt.snoozeStand = true;
      rt.snoozeEvent = true;
      rt.snoozeSide = P.x >= n.x ? 1 : -1;
      rt.input.left = false; rt.input.right = false;
      if (global.SL.UI && global.SL.UI.onSnoozeBlock) global.SL.UI.onSnoozeBlock();
    }
  }
  function endSnoozeEvent() { rt.snoozeEvent = false; return true; }

  function checkPortals(now) {
    const mapId = state.player.map;
    const mw = mapWidth(mapId);
    const portals = mapData(mapId).portals || [];
    if (mapId === 'town') updateSnooze(now);
    if (now < rt.portalLock) return;
    for (let i = 0; i < portals.length; i++) {
      const pt = portals[i];
      if ((pt.side === 'left' && P.x <= 10) || (pt.side === 'right' && P.x >= mw - 10)) { enterPortal(pt); return; }
    }
  }

  function checkSealedGate(now) {
    // 12.28: 자동 개방 삭제 — 경호원에게 칠흑빛 점액 1개를 실제 제출해야 pathOpen 이 된다.
    //  해금 후에도 다음 지역(지역 2)은 아직 미개발이므로 «보유 중» 안내만 표시한다.
    if (state.player.map !== 'boss') return;
    if (state.flags.pathOpen && P.x >= 652 && now > rt.gateMsgAt) {
      rt.gateMsgAt = now + 3000;
      toast('다음 지역은 준비 중입니다.');
      sfx('portal');
    }
  }

  /* ---------- 경호원 입장 제출 (12.28) ----------
   *  모험가의 증표(칠흑빛 점액) 1개를 실제로 차감하고 다음 마을 입장을 최초 1회 해금한다.
   *  검증 실패 시 차감 없음. 해금 후에는 칠흑빛 점액을 모두 판매해도 유지되며 강제 퇴장 없음. */
  function submitGate() {
    if (!state) return { ok: false, reason: 'state' };
    if (state.flags.gateUnlocked || state.flags.pathOpen) {
      state.flags.gateUnlocked = true; state.flags.pathOpen = true;
      questProg('show_token', 'guard', 1); autoAdvanceMain();
      return { ok: true, already: true, used: 0, remain: state.items.slime_black || 0 };
    }
    if ((state.items.slime_black || 0) < 1) return { ok: false, reason: 'items', need: 1, have: state.items.slime_black || 0 };
    state.items.slime_black -= 1;
    state.flags.gateUnlocked = true;
    state.flags.pathOpen = true;
    state.flags.guardShown = true;
    addFx({ type: 'shock', x: 628, y: GY, t: 0, life: 0.5, radius: 70 });
    refreshSubReady();
    questProg('show_token', 'guard', 1);   // 메인 「진정한 모험가」
    autoAdvanceMain();
    sfx('quest'); shake(0.7);
    save();
    return { ok: true, already: false, used: 1, remain: state.items.slime_black || 0 };
  }

  /* ---------- 상점 / 강화 ---------- */
  function buyStick() {
    const def = CFG.WEAPONS.STICK;
    const price = CFG.PROVISIONAL.STICK_PRICE;
    if (state.player.gold < price) return { ok: false, reason: 'gold', need: price };
    state.player.gold -= price;
    const w = { uid: state.nextUid++, defId: 'STICK', enh: 0 };
    state.weapons.push(w);
    if (state.player.equippedUid == null) state.player.equippedUid = w.uid;
    sfx('equip'); toast('막대기를 구매했어요! (기본 공격력 +5)');
    save();
    return { ok: true, weapon: w };
  }
  function buyPotion() {
    const price = CFG.POTION.price;
    if (state.player.gold < price) return { ok: false, reason: 'gold', need: price };
    state.player.gold -= price; state.player.potions++;
    questProg('buy', 'potion', 1);   // 메인 「양손에 포션!」 — 하위 HP 물약 2개 구매
    sfx('coin'); save();
    return { ok: true };
  }
  function buyProtect() {
    const price = CFG.PROTECT.price;
    if (state.player.gold < price) return { ok: false, reason: 'gold', need: price };
    state.player.gold -= price;
    state.items[CFG.PROTECT_KEY] = (state.items[CFG.PROTECT_KEY] || 0) + 1;
    sfx('coin'); toast(CFG.ITEMS[CFG.PROTECT_KEY].name + '을 구매했어요!'); save();
    return { ok: true, ticket: CFG.PROTECT_KEY };
  }
  /* ---------- 보호구 구매(마커스 무기 상점) · 라운드 13 ---------- */
  function buyArmor(defId) {
    const def = CFG.ARMORS[defId];
    if (!def) return { ok: false, reason: 'item' };
    const price = def.price;
    if (state.player.gold < price) return { ok: false, reason: 'gold', need: price };
    state.player.gold -= price;
    const a = { uid: state.nextUid++, defId: defId, enh: 0 };
    state.armors.push(a);
    sfx('equip'); toast(def.name + '을 구매했어요! (' + def.slotName + ' 보호구)');
    save();
    return { ok: true, armor: a };
  }
  /* ---------- 신약 물약(실비아 서브 퀘스트 보상 해금) · 귀환서 ---------- */
  function buyCapsule() {
    if (state.quests.subs.sq2 !== 'done') return { ok: false, reason: 'locked' };
    const price = CFG.ITEMS.capsule_potion.price;
    if (state.player.gold < price) return { ok: false, reason: 'gold', need: price };
    state.player.gold -= price;
    state.items.capsule_potion = (state.items.capsule_potion || 0) + 1;
    sfx('coin'); save();
    return { ok: true };
  }
  function buySpeedPotion() {
    if (state.quests.subs.sq1 !== 'done') return { ok: false, reason: 'locked' };
    const price = CFG.ITEMS.speed_potion.price;
    if (state.player.gold < price) return { ok: false, reason: 'gold', need: price };
    state.player.gold -= price;
    state.items.speed_potion = (state.items.speed_potion || 0) + 1;
    sfx('coin'); save();
    return { ok: true };
  }
  function buyReturnScroll() {
    const price = CFG.PROVISIONAL.RETURN_SCROLL_PRICE;
    if (state.player.gold < price) return { ok: false, reason: 'gold', need: price };
    state.player.gold -= price;
    state.items.return_scroll = (state.items.return_scroll || 0) + 1;
    state.flags.scrollBoughtOnce = true;
    sfx('coin'); save();
    return { ok: true };
  }
  /* ---------- 소비·이동 아이템 사용 ---------- */
  function usePotion() {
    if (P.potionCd > 0) { toast('하위 HP 물약 쿨타임 중 — ' + Math.ceil(P.potionCd) + '초 남았어요.'); sfx('deny'); return false; }
    if (state.player.potions <= 0) { toast('하위 HP 물약이 없어요. 물약 상인에게서 구매하세요.'); sfx('deny'); return false; }
    const s = playerStats();
    if (state.player.hp >= s.hpMax) { toast('체력이 이미 가득 찼어요.'); return false; }
    const heal = Math.max(1, Math.floor(s.hpMax * CFG.POTION.healPct));
    const healed = healHp(heal);
    state.player.potions--;
    P.potionCd = CFG.POTION.cooldown;
    pushFloat(P.x, P.y - 28, '+' + fmt2(healed) + ' HP', '#7ee36b', { style: 'heal', vy: -34 });
    sfx('potion'); save();
    return true;
  }
  // 하위 캡슐형 HP 물약 — 최대 HP 5% 회복 · 쿨타임 2초 (별도 쿨타임)
  function useCapsule() {
    if (P.capsuleCd > 0) { toast('하위 캡슐형 HP 물약 쿨타임 중 — ' + Math.ceil(P.capsuleCd) + '초 남았어요.'); sfx('deny'); return false; }
    if ((state.items.capsule_potion || 0) <= 0) { toast('하위 캡슐형 HP 물약이 없어요.'); sfx('deny'); return false; }
    const s = playerStats();
    if (state.player.hp >= s.hpMax) { toast('체력이 이미 가득 찼어요.'); return false; }
    const heal = Math.max(1, Math.floor(s.hpMax * CFG.POTION_EXTRA.capsule.healPct));
    const healed = healHp(heal);
    state.items.capsule_potion--;
    P.capsuleCd = CFG.POTION_EXTRA.capsule.cooldown;
    pushFloat(P.x, P.y - 28, '+' + fmt2(healed) + ' HP', '#7ee36b', { style: 'heal', vy: -34 });
    sfx('potion'); save();
    return true;
  }
  // 하위 신속 물약 — 5분간 이동속도 ×1.2
  function useSpeedPotion() {
    if ((state.items.speed_potion || 0) <= 0) { toast('하위 신속 물약이 없어요.'); sfx('deny'); return false; }
    state.items.speed_potion--;
    P.speedUntil = Date.now() + CFG.POTION_EXTRA.speed.duration * 1000;
    toast('하위 신속 물약 효과! 5분간 이동속도 ×' + CFG.POTION_EXTRA.speed.mult + ' (현재 ' + fmt2(playerStats().moveSpeed) + 'px/s)');
    sfx('potion'); save();
    return true;
  }
  // 초록샘 마을 귀환서 — 사용 즉시 초록샘 마을로 이동 · 보스룸(왕의 영역)에서는 사용 불가
  function useReturnScroll() {
    if (state.player.map === 'boss') { toast('보스룸에서는 사용할 수 없어요.'); sfx('deny'); return false; }
    if ((state.items.return_scroll || 0) <= 0) { toast('초록샘 마을 귀환서가 없어요.'); sfx('deny'); return false; }
    state.items.return_scroll--;
    enterMap('town', DEATH.townSpawnX, { silent: true, facing: 1 });
    P.invulnUntil = Math.max(P.invulnUntil, Date.now() + 800);
    toast('초록샘 마을 귀환서를 사용했습니다! 초록샘 마을로 이동했습니다.');
    sfx('portal'); save();
    return true;
  }
  function useConsumable(key) {
    if (key === 'potion') return usePotion();
    if (key === 'capsule_potion') return useCapsule();
    if (key === 'speed_potion') return useSpeedPotion();
    if (key === 'return_scroll') return useReturnScroll();
    return false;
  }
  /* ---------- 단축키 슬롯 (1·2·3) ---------- */
  // 아이디 규칙: 물약 'potion' · 소비/이동 아이템 CFG.ITEMS 키 · 전리품/빛나는 전리품 CFG.ITEMS 키 · 강화석 CFG.STONES 키
  function validQuickId(id) {
    return !!(id && (id === 'potion' || CFG.ITEMS[id] || CFG.STONES[id]));
  }
  function quickSlotCount(id) {
    if (!id) return 0;
    if (id === 'potion') return state.player.potions || 0;
    if (CFG.STONES[id]) return state.stones[id] || 0;
    if (CFG.ITEMS[id]) return state.items[id] || 0;
    return 0;
  }
  function setQuickSlot(idx, id) {
    if (idx < 0 || idx > 2) return false;
    if (id == null) { state.quickSlots[idx] = null; save(); return true; }
    if (!validQuickId(id)) return false;
    state.quickSlots[idx] = id; save(); return true;
  }
  function useQuickSlot(idx) {
    const id = state.quickSlots ? state.quickSlots[idx] : null;
    if (!id) return { ok: false, reason: 'empty' };
    if (quickSlotCount(id) <= 0) { toast('보유한 아이템이 없습니다.'); sfx('deny'); return { ok: false, reason: 'none' }; }
    if (id === 'potion' || id === 'capsule_potion' || id === 'speed_potion' || id === 'return_scroll') {
      const used = useConsumable(id);
      if (used) return { ok: true, used: id };
      return { ok: false, reason: id === 'potion' && P.potionCd > 0 ? 'cd' : 'potion' };
    }
    toast('사용할 수 있는 아이템이 아닙니다.'); sfx('deny');
    return { ok: false, reason: 'unusable' };
  }
  function itemSellable(key) {
    const it = CFG.ITEMS[key];
    if (!it || it.noSell) return 0;
    // 12.28(D-3): 칠흑빛 점액 최소 1개 판매 보호 해제 — 보유량 전체를 판매할 수 있다
    return Math.max(0, state.items[key] || 0);
  }
  function sellItem(key, qty) {
    const it = CFG.ITEMS[key];
    if (!it || it.noSell) return { ok: false, reason: 'item' };
    const max = itemSellable(key);
    if (max <= 0) return { ok: false, reason: 'none' };
    const n = Math.min(qty == null ? max : qty, max);
    if (n <= 0) return { ok: false, reason: 'none' };
    state.items[key] -= n;
    addGold(it.price * n);
    questProg('sell', key, n);   // 메인 「슬라임 오타쿠」 — 녹색빛 점액 5개 판매
    sfx('coin'); save();
    return { ok: true, qty: n, gold: it.price * n };
  }
  function exchangeShiny(key) {
    const it = CFG.ITEMS[key];
    if (!it || !it.shiny) return { ok: false, reason: 'item' };
    const ex = CFG.PROVISIONAL.SHINY_EXCHANGE[key];
    if (!ex) return { ok: false, reason: 'item' };
    const need = CFG.PROVISIONAL.SHINY_EXCHANGE_INPUT;   // 빛나는 전리품 1개 소모
    const gain = ex.qty;                                  // 12.28(D-1): 계열별 강화석 10개
    if ((state.items[key] || 0) < need) return { ok: false, reason: 'items', need: need };
    state.items[key] -= need;
    const stone = ex.stone;
    state.stones[stone] = (state.stones[stone] || 0) + gain;
    questProg('exchange', null, 1);   // 메인 「반짝반짝 눈이부셔」
    sfx('enhanceOk');
    toast(CFG.STONES[stone].name + ' ' + fmt2(gain) + '개로 교환했어요!');
    save();
    return { ok: true, stone: stone, qty: gain, used: need, key: key };
  }
  /* 12.28: 스테이지 [전부 교환] — 해당 스테이지의 교환 가능한 빛나는 전리품을 한 번에 교환.
   *  다른 스테이지 아이템은 포함하지 않고, 보유량 0인 아이템은 제외한다. 처리 중 중복 클릭은 UI 잠금 + 여기서 재검증. */
  function exchangeShinyStage(stageId) {
    const stages = CFG.PROVISIONAL.SHINY_STAGES || [];
    const stage = stages.find(function (s) { return s.id === stageId; });
    if (!stage) return { ok: false, reason: 'stage' };
    const plan = [];
    stage.items.forEach(function (key) {
      const have = state.items[key] || 0;
      const ex = CFG.PROVISIONAL.SHINY_EXCHANGE[key];
      if (!ex || !CFG.ITEMS[key] || !CFG.ITEMS[key].shiny) return;
      const need = CFG.PROVISIONAL.SHINY_EXCHANGE_INPUT;
      const times = Math.floor(have / need);
      if (times > 0) plan.push({ key: key, used: times * need, stone: ex.stone, gain: times * ex.qty });
    });
    if (!plan.length) return { ok: false, reason: 'none' };
    // 검증 → 차감 → 지급 → 저장 (원자적)
    for (let i = 0; i < plan.length; i++) {
      if ((state.items[plan[i].key] || 0) < plan[i].used) return { ok: false, reason: 'items', key: plan[i].key };
    }
    plan.forEach(function (p) {
      state.items[p.key] -= p.used;
      state.stones[p.stone] = (state.stones[p.stone] || 0) + p.gain;
    });
    questProg('exchange', null, plan.reduce(function (s, p) { return s + Math.floor(p.used / (CFG.PROVISIONAL.SHINY_EXCHANGE_INPUT || 1)); }, 0));
    const summary = plan.map(function (p) {
      return CFG.ITEMS[p.key].name + ' ' + p.used + '개 교환 → ' + CFG.STONES[p.stone].name + ' ' + '★'.repeat(CFG.STONES[p.stone].stars) + ' ' + p.gain + '개';
    }).join(' / ');
    sfx('enhanceOk');
    toast(summary);
    save();
    return { ok: true, stage: stageId, plan: plan, summary: summary };
  }
  // 강화에 쓸 수 있는 강화석: 장비 별 수(m)와 강화석 별 수(n)가 같은 것만 (1:1 매칭)
  function enhanceStonesForStars(stars) {
    if (!stars) return [];
    return Object.keys(CFG.STONES).filter(function (k) { return CFG.STONES[k].stars === stars; });
  }
  function enhanceStonesFor(w) { return enhanceStonesForStars(CFG.weaponStars(w && CFG.WEAPONS[w.defId])); }
  function enhDefOf(kind, item) { return kind === 'armor' ? CFG.ARMORS[item.defId] : CFG.WEAPONS[item.defId]; }
  function enhanceCostFor(w) {
    const def = CFG.WEAPONS[w.defId] || CFG.ARMORS[w.defId];
    // 라운드 14p: 기본 수량표 × 등급 배율(★×1 ★★×2 ★★★×3 ★★★★×5 ★★★★★×8) — 장비 계수(coeff)는 ★1=1
    const mult = CFG.Enhance.gradeMult(CFG.weaponStars(def)) || (def && def.coeff != null ? def.coeff : 1);
    return CFG.Enhance.stoneCost(w.enh + 1, mult);
  }
  function defaultEnhanceStone(w) {
    if (!w) return null;
    const keys = enhanceStonesFor(w);
    if (!keys.length) return null;
    const cost = enhanceCostFor(w);
    let pick = keys.find(function (k) { return (state.stones[k] || 0) >= cost; });
    if (!pick) pick = keys.find(function (k) { return (state.stones[k] || 0) > 0; });
    return pick || keys[0];
  }
  function protectNeed(n) { return CFG.PROTECT.need(n); }
  function pickProtectTicket(itemStars) { return CFG.PROTECT.pick(state.items, itemStars); }
  function applicableProtectCount(itemStars) { return CFG.PROTECT.countApplicable(state.items, itemStars); }
  /* ============================================================
   * 강화 실행 (라운드 13 — +30 전면 개편 · 무기/보호구 공통)
   *  · 목표 강화 단계 n 기준 성공/실패/파괴 확률표 (합 100%)
   *  · 강화석 소모량·등급 배율은 기존 유지 · 별 수가 같은 강화석만 사용
   *  · 방지권: 파괴 판정이 실제로 났을 때만 need(n)장 소모 · 보존 시 실패 처리(단계 유지)
   *    필요 장수: +6~10 1장 · +11~15 2장 · +16~20 3장 · +21~25 4장 · +26~30 5장
   * ============================================================ */
  function enhanceEquipment(kind, uid, stoneType, opts) {
    opts = opts || {};
    const list = kind === 'armor' ? state.armors : state.weapons;
    const item = list.find(function (x) { return x.uid === uid; });
    if (!item) return { ok: false, reason: 'weapon' };
    const def = enhDefOf(kind, item);
    if (!def) return { ok: false, reason: 'weapon' };
    if ((item.enh | 0) >= CFG.Enhance.MAX) return { ok: false, reason: 'max', max: CFG.Enhance.MAX };
    const stone = stoneType || defaultEnhanceStone(item);
    if (!stone || !CFG.STONES[stone]) return { ok: false, reason: 'stone' };
    const stoneStar = CFG.STONES[stone].stars;
    const itemStar = CFG.weaponStars(def);
    if (stoneStar !== itemStar) return { ok: false, reason: 'star', stone: stone, stoneStar: stoneStar, needStar: itemStar };
    const prev = item.enh | 0;
    const n = prev + 1;
    const cost = enhanceCostFor(item);
    if ((state.stones[stone] || 0) < cost) return { ok: false, reason: 'stones', need: cost, stone: stone };
    const ps = CFG.Enhance.successRate(n);
    const pd = CFG.Enhance.destroyRate(n);
    const pf = CFG.Enhance.failRate(n);
    const canDestroy = pd > 0;
    const need = CFG.PROTECT.need(n);
    const useProtect = !!(opts.protect && canDestroy && need > 0);
    let tickets = null;
    if (useProtect) {
      tickets = CFG.PROTECT.take(state.items, itemStar, need);
      if (!tickets) {
        return { ok: false, reason: 'protect', need: need, have: applicableProtectCount(itemStar), message: '사용할 수 있는 파괴 방지권이 부족합니다. (보유 ' + applicableProtectCount(itemStar) + '장 / 필요 ' + need + '장)' };
      }
    }
    state.stones[stone] -= cost;
    const roll = Math.random() * 100;
    let result, protectUsed = 0, message = '';
    if (roll < ps) {
      item.enh = n; result = 'success'; message = '강화 성공!';
    } else if (roll < ps + pd) {
      if (useProtect && tickets) {
        tickets.forEach(function (tk) { state.items[tk] = Math.max(0, (state.items[tk] || 0) - 1); });
        protectUsed = need;
        result = 'protected';
        message = '파괴 방지권이 사용되어 장비가 보존되었습니다.';
      } else {
        result = 'destroy';
        message = '강화 실패... 장비가 파괴되었습니다.';
        if (kind === 'armor') {
          state.armors = state.armors.filter(function (x) { return x.uid !== uid; });
          if (state.player.armor[def.slot] === uid) state.player.armor[def.slot] = null;
          const s2 = playerStats(); state.player.hp = Math.min(state.player.hp, s2.hpMax);
        } else {
          state.weapons = state.weapons.filter(function (x) { return x.uid !== uid; });
          if (state.player.equippedUid === uid) state.player.equippedUid = null;
        }
      }
    } else { result = 'fail'; message = '강화 실패... 강화 단계가 유지됩니다.'; }
    // 메인 「강해져버린 몽둥이」 — 막대기 1회 강화 성공
    if (result === 'success' && kind === 'weapon') questProg('enhance', item.defId, 1);
    sfx(result === 'success' ? 'enhanceOk' : (result === 'destroy' || result === 'protected') ? 'destroy' : 'enhanceFail');
    save();
    return { ok: true, kind: kind, result: result, n: n, prev: prev, cost: cost, stone: stone, stoneStar: stoneStar, ps: ps, pf: pf, pd: pd, roll: roll,
      protectKey: result === 'protected' ? tickets[0] : null, protectKeys: result === 'protected' ? tickets.slice() : [], protectNeed: need, protectUsed: protectUsed, protected: result === 'protected', message: message, defId: item.defId };
  }
  function enhanceWeapon(uid, stoneType, opts) { return enhanceEquipment('weapon', uid, stoneType, opts); }
  function enhanceArmor(uid, stoneType, opts) { return enhanceEquipment('armor', uid, stoneType, opts); }
  // 강화석 합성: 같은 단계 3개 → 바로 위 단계 1개 (12.28: count개 입력 지원 — 3의 배수로 내림해 소비)
  //   synthesizeStone('common')          → 3개 소비 → 정제 1개 (기존 호출 호환)
  //   synthesizeStone('common', 10)      → 9개 소비 → 정제 3개 (남는 1개는 유지)
  function synthesizeStone(key, count) {
    const order = CFG.STONE_ORDER;
    const i = order.indexOf(key);
    if (i < 0 || i >= order.length - 1) return { ok: false, reason: 'stone' };
    const same = CFG.STONE_RULES.synthSame;
    const out = CFG.STONE_RULES.synthOut;
    let used, got;
    if (count == null) { used = same; got = out; }
    else {
      const c = Math.floor(Number(count) || 0);
      if (c < same) return { ok: false, reason: 'count', min: same, stone: key };
      used = Math.floor(c / same) * same;
      got = (used / same) * out;
    }
    if ((state.stones[key] || 0) < used) return { ok: false, reason: 'stones', need: used, stone: key };
    const to = order[i + 1];
    state.stones[key] -= used;
    state.stones[to] = (state.stones[to] || 0) + got;
    sfx('enhanceOk');
    toast(CFG.STONES[key].name + ' ' + fmt2(used) + '개 → ' + CFG.STONES[to].name + ' ' + fmt2(got) + '개');
    save();
    return { ok: true, from: key, to: to, used: used, got: got };
  }
  /* 강화석 분해 (2026-12-28 23:34 · 라운드 12)
   *  · 목표 등급 선택 분해: ★(원본) 강화석을 ★1 ~ ★(원본-1) 중 원하는 등급으로 분해
   *  · 결과 개수 = 입력 개수 × 2^(원본등급 - 목표등급)  (예: ★5 1개 = ★4 2개 = ★3 4개 = ★2 8개 = ★1 16개)
   *  · targetKey 생략 시 기존 호출과 같은 바로 아래 등급(1→2)으로 분해.
   */
  function decompTargets(key) {
    const order = CFG.STONE_ORDER;
    const i = order.indexOf(key);
    if (i <= 0) return [];
    const out = CFG.STONE_RULES.decompOut;   // 2
    const list = [];
    for (let j = i - 1; j >= 0; j--) list.push({ key: order[j], stars: j + 1, mult: Math.pow(out, i - j) });
    return list;
  }
  function decomposeStone(key, count, targetKey) {
    const order = CFG.STONE_ORDER;
    const i = order.indexOf(key);
    if (i <= 0) return { ok: false, reason: 'stone' };
    const same = CFG.STONE_RULES.decompSame;
    const out = CFG.STONE_RULES.decompOut;
    let ti;
    if (targetKey == null) ti = i - 1;
    else {
      ti = order.indexOf(targetKey);
      if (ti < 0 || ti >= i) return { ok: false, reason: 'target', from: key, to: targetKey };
    }
    let used, got;
    if (count == null) { used = same; }
    else {
      const c = Math.floor(Number(count) || 0);
      if (c < same) return { ok: false, reason: 'count', min: same, stone: key };
      used = c;
    }
    got = used * Math.pow(out, i - ti);
    if ((state.stones[key] || 0) < used) return { ok: false, reason: 'stones', need: used, stone: key };
    const to = order[ti];
    state.stones[key] -= used;
    state.stones[to] = (state.stones[to] || 0) + got;
    sfx('enhanceOk');
    toast(CFG.STONES[key].name + ' ' + fmt2(used) + '개 → ' + CFG.STONES[to].name + ' ' + fmt2(got) + '개');
    save();
    return { ok: true, from: key, to: to, used: used, got: got, mult: Math.pow(out, i - ti) };
  }
  function setEquip(uid) {
    const has = state.weapons.some(function (w) { return w.uid === uid; });
    state.player.equippedUid = has ? uid : null;
    const w = has ? state.weapons.find(function (x) { return x.uid === uid; }) : null;
    // 메인 「몽둥이 마스터」 — 막대기 장착
    if (w) questProg('equip', w.defId, 1);
    sfx('equip'); save();
    return true;
  }
  /* ---------- 보호구 장착 · 칭호 장착 (라운드 13) ---------- */
  function setEquipArmor(uid) {
    const a = state.armors.find(function (x) { return x.uid === uid; });
    if (!a) return false;
    const def = CFG.ARMORS[a.defId];
    if (!def) return false;
    state.player.armor[def.slot] = uid;
    sfx('equip'); save();
    return true;
  }
  function unequipArmor(slot) {
    if (!state.player.armor || state.player.armor[slot] == null) return false;
    state.player.armor[slot] = null;
    const s = playerStats(); state.player.hp = Math.min(state.player.hp, s.hpMax);
    sfx('equip'); save();
    return true;
  }
  function setTitle(id) {
    if (id == null) { state.player.title = null; save(); return true; }
    if (state.titles.indexOf(id) < 0) return false;
    state.player.title = id;
    save(); return true;
  }

  /* ---------- NPC 근접/클릭 ---------- */
  function mapNpcIds(mapId) { return (mapData(mapId) && mapData(mapId).npcs) || []; }
  function updateNearbyNpc() {
    rt.nearbyNpc = null;
    const ids = mapNpcIds(state.player.map);
    if (!ids.length) return;
    let best = null, bd = 42;
    ids.forEach(function (id) {
      const n = W.NPCS[id];
      if (!n) return;
      const d = Math.abs(n.x - P.x);
      if (d < bd) { bd = d; best = id; }
    });
    rt.nearbyNpc = best;
  }
  /* 2026-12-29 라운드 14r: NB2 6인 시트 캐릭터(43×57 · 반폭 21px) 키에 맞춘 클릭 히트박스 — 인물 전체(머리끝 GY-57 ~ 발밑 GY+6)가 클릭 영역. 시트에 없는 경호원(guard)은 기존 16×28 기준 유지 */
  function npcHitBox(n) {
    const N = (global.SL.Art && global.SL.Art.NB2) || null;
    const isNb2 = !!(N && n && N.look[n.look]);
    return isNb2 ? { half: 22, top: GY - 57, bottom: GY + 6 } : { half: 16, top: GY - 30, bottom: GY + 6 };
  }
  function npcAtWorld(wx, wy) {
    const ids = mapNpcIds(state.player.map);
    for (let i = 0; i < ids.length; i++) {
      const n = W.NPCS[ids[i]];
      if (!n) continue;
      const hb = npcHitBox(n);
      if (Math.abs(n.x - wx) <= hb.half && wy >= hb.top && wy <= hb.bottom) return ids[i];
    }
    return null;
  }

  /* ---------- 프레임 업데이트 ---------- */
  function updatePhysics(dt) {
    const mapW = mapWidth(state.player.map);
    const s = playerStats();
    if (P.landT > 0) P.landT = Math.max(0, P.landT - dt);   // 라운드 16: 착지 스쿼시 잔여 시간
    if (P.knockT > 0) P.knockT -= dt;
    else {
      let dir = (rt.input.right ? 1 : 0) - (rt.input.left ? 1 : 0);
      // 2026-12-29 라운드 13: 메인 「몽둥이 마스터」 — 막대기를 장착하기 전에는 이동할 수 없다
      if (movementLocked()) dir = 0;
      P.vx = dir * s.moveSpeed;
    }
    if (P.vx > 1) P.facing = 1; else if (P.vx < -1) P.facing = -1;
    P.moving = Math.abs(P.vx) > 1;
    if (rt.jumpReq) {
      rt.jumpReq = false;
      if (P.onGround && !movementLocked()) { P.vy = -CFG.PLAYER.jumpVel; P.onGround = false; sfx('jump'); addFx({ type: 'dust', x: P.x, y: P.y, dir: 0, t: 0, life: 0.22 }); }
    }
    const wasAir = !P.onGround;
    const prevY = P.y;
    P.vy += CFG.PLAYER.gravity * dt;
    P.x += P.vx * dt;
    P.y += P.vy * dt;
    // 좌우 한계
    let maxX = mapW - 8;
    if (state.player.map === 'boss' && !state.flags.pathOpen) maxX = 622; // 봉인된 길 벽
    P.x = clamp(P.x, 8, maxX);
    // 바닥 (평지)
    P.onGround = false;
    if (P.y >= GY) { P.y = GY; P.vy = 0; P.onGround = true; }
    if (wasAir && P.onGround) {
      addFx({ type: 'dust', x: P.x, y: P.y, dir: 0, t: 0, life: 0.2 });
      P.landT = 0.12;   // 라운드 16: 착지 스쿼시 포즈 (0.12초)
    }
  }

  function movementLocked() {
    if (!state) return false;
    // 메인 2 「몽둥이 마스터」 진행 중(막대기 미장착)에는 이동 불가
    return state.quests.main === 1 && !state.quests.mainDone[1] && !equippedWeapon();
  }

  function updateProjectiles(dt) {
    const mw = mapWidth(state.player.map);
    for (let i = rt.projectiles.length - 1; i >= 0; i--) {
      const pr = rt.projectiles[i];
      if (!pr) continue;
      pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
      const box = { x: pr.x - pr.w / 2, y: pr.y - pr.h / 2, w: pr.w, h: pr.h };
      let remove = false;
      if (overlap(box, playerRect())) { hurtPlayer(pr.dmg, pr.x); remove = true; }
      // 0.2v 수정(HP=0 사망 버그): 치명타 피격으로 onPlayerDeath() 가 rt.projectiles 를 통째로 비웠다.
      //  이 루프를 계속 돌면 다음 원소가 undefined 라 pr.x 에서 TypeError → frame() 의 rAF 가 끊겨 게임이 영구 정지
      //  (HP 0 · 사망 연출 없음) 했다. 배열이 비워졌으면 즉시 루프를 종료한다.
      if (rt.death || i >= rt.projectiles.length) return;
      if (pr.life <= 0 || pr.x < 0 || pr.x > mw) remove = true;
      if (remove) {
        const idx = rt.projectiles.indexOf(pr);
        if (idx >= 0) rt.projectiles.splice(idx, 1);
      }
    }
  }

  function updateFx(dt) {
    for (let i = rt.fx.length - 1; i >= 0; i--) { rt.fx[i].t += dt; if (rt.fx[i].t >= rt.fx[i].life) rt.fx.splice(i, 1); }
    for (let i = rt.floats.length - 1; i >= 0; i--) {
      const f = rt.floats[i]; f.t += dt; f.y += f.vy * dt;
      if (f.grav) f.vy += f.grav * dt; else f.vy *= 0.96;
      if (f.t >= f.life) rt.floats.splice(i, 1);
    }
  }

  function updateCamera(dt) {
    const mapW = mapWidth(state.player.map);
    const target = clamp(P.x - V.W / 2, 0, Math.max(0, mapW - V.W));
    rt.cam.x += (target - rt.cam.x) * Math.min(1, dt * 8);
    rt.cam.x = clamp(rt.cam.x, 0, Math.max(0, mapW - V.W));
    rt.cam.shake = Math.max(0, rt.cam.shake - dt * 2.6);
  }

  function update(dt, paused) {
    if (!state) return;
    dt = Math.min(0.05, dt);
    if (paused) { updateCamera(dt); return; }
    // 가벼운 히트스톱 (타격 순간 짧게 정지)
    //  · 2027-01-01 라운드 16: 세계는 얼어붙어도 플레이어의 공격 모션 타이머는 계속 흘러, 히트스톱이 끝날 때쯤
    //    무기가 슬라임에 닿는 임팩트 프레임에 닿는다 (파티클·숫자·몬스터는 그대로 정지).
    if (rt.hitstop > 0) {
      rt.hitstop = Math.max(0, rt.hitstop - dt);
      P.attackAnim = Math.max(0, P.attackAnim - dt);
      P.skillAnim = Math.max(0, P.skillAnim - dt);
      P.hurtAnim = Math.max(0, P.hurtAnim - dt);
      P.animT += dt;
      updateCamera(dt);
      return;
    }
    const now = Date.now();
    // 0.2v 수정(HP=0 사망 버그): HP가 0 이하인데 사망 처리가 걸리지 않은 상태가 있으면 즉시 사망 처리한다
    if (!rt.death && state.player.hp <= 0) onPlayerDeath();
    // 사망 연출(죽는 모션 1.5초 → 흑백 카운트다운 5.0초 → 부활 모션) 중에는 조작·전투를 잠그고 타이머만 흐음린다
    if (rt.death) {
      syncOccupancy(now);
      updateDispawn(now);
      updateDeath(dt);
      updateFx(dt);
      updateCamera(dt);
      publishSharedState();
      return;
    }
    if (rt.reviveT > 0) rt.reviveT = Math.max(0, rt.reviveT - dt);
    // 플레이 타임 누적 (HH:MM:SS 통계)
    state.stats.playTime = (state.stats.playTime || 0) + dt;
    // 보스 페이즈 전환 컷신(라운드 13 · 약 3초): 킹 슬라임은 무적·공격 안 함 · 플레이어는 이동·회복 등 재정비 가능
    if (rt.cutscene) {
      updateCutscene(dt);
      P.attackCd = Math.max(0, P.attackCd - dt);
      P.skillCd = Math.max(0, P.skillCd - dt);
      P.potionCd = Math.max(0, P.potionCd - dt);
      P.capsuleCd = Math.max(0, P.capsuleCd - dt);
      P.attackAnim = Math.max(0, P.attackAnim - dt);
      P.skillAnim = Math.max(0, P.skillAnim - dt);
      P.hurtAnim = Math.max(0, P.hurtAnim - dt);
      P.animT += dt;
      updatePhysics(dt);
      updateFx(dt);
      updateCamera(dt);
      publishSharedState();
      return;
    }
    // 맵 점유(플레이어 존재) 전환 처리 + 디스폰 타이머 (2026-12-28 6차)
    syncOccupancy(now);
    updateDispawn(now);
    publishSharedState();
    // 쿨다운/애니메이션
    P.attackCd = Math.max(0, P.attackCd - dt);
    P.skillCd = Math.max(0, P.skillCd - dt);
    P.potionCd = Math.max(0, P.potionCd - dt);
    P.capsuleCd = Math.max(0, P.capsuleCd - dt);
    P.attackAnim = Math.max(0, P.attackAnim - dt);
    P.skillAnim = Math.max(0, P.skillAnim - dt);
    P.hurtAnim = Math.max(0, P.hurtAnim - dt);
    P.animT += dt;
    updatePhysics(dt);
    checkPortals(now);
    checkSealedGate(now);
    updateNearbyNpc();
    updateMonsters(dt, now);
    updateProjectiles(dt);
    updateFx(dt);
    updateCamera(dt);
    // 마을(초록샘 마을) 체력 자동 회복 — 1초마다 전체 최대 HP(기본 HP + 보호구 추가 HP)의 5%
    //  2026-12-29 라운드 14t: 회복 한도는 반드시 fullMaxHp()(= playerStats().hpMax) — 기본 HP에서 멈추지 않는다
    if (state.player.map === 'town') {
      const ps = playerStats();
      const hpCap = fullMaxHp();
      if (state.player.hp < hpCap) {
        rt.townHealAcc += dt;
        while (rt.townHealAcc >= CFG.PROVISIONAL.TOWN_HEAL_INTERVAL) {
          rt.townHealAcc -= CFG.PROVISIONAL.TOWN_HEAL_INTERVAL;
          if (state.player.hp >= hpCap) { rt.townHealAcc = 0; break; }
          const heal = Math.max(1, Math.floor(hpCap * CFG.PROVISIONAL.TOWN_HEAL_PCT));
          const before = state.player.hp;
          state.player.hp = Math.min(hpCap, before + heal);
          pushFloat(P.x, P.y - 34, '+' + fmt2(state.player.hp - before), '#7ee36b', { size: 7.4, life: 0.9, vy: -24, style: 'heal' });
          addFx({ type: 'heal', x: P.x, y: P.y, t: 0, life: 0.5 });
        }
      } else rt.townHealAcc = 0;
    } else rt.townHealAcc = 0;
    // 자동 저장 (4초)
    rt.saveT += dt;
    if (rt.saveT >= 4) { rt.saveT = 0; save(); }
  }

  /* ---------- 디버그 (테스트용) ---------- */
  const debug = {
    state: function () {
      syncRuntimeToState();
      const s = playerStats();
      return {
        map: state.player.map, x: P.x, y: P.y, facing: P.facing, onGround: P.onGround,
        name: playerName(), profileUid: profile.uid, saveKey: profile.saveKey, hitstop: rt.hitstop,
        lv: state.player.lv, exp: state.player.exp, hp: state.player.hp, gold: state.player.gold, potions: state.player.potions,
        equipped: state.player.equippedUid, weapons: JSON.parse(JSON.stringify(state.weapons)),
        armors: JSON.parse(JSON.stringify(state.armors)), equippedArmor: Object.assign({}, state.player.armor),
        equipHidden: equipHiddenState(), armorVisuals: (function () { const v = armorVisuals(); return Object.keys(v).filter(function (sl) { return !!v[sl]; }); })(),
        titles: state.titles.slice(), title: state.player.title, displayName: displayName(),
        shield: { active: shieldActive(), away: !!P.away, until: P.shieldUntil || 0 },
        snooze: { event: !!rt.snoozeEvent, armed: !!rt.snoozeArmed, stand: !!rt.snoozeStand },
        capsuleCd: P.capsuleCd || 0, potionCd: P.potionCd || 0, speedUntil: P.speedUntil || 0, movementLocked: movementLocked(),
        fullStats: JSON.parse(JSON.stringify(state.stats)),
        quickSlots: (state.quickSlots || [null, null, null]).slice(),
        items: Object.assign({}, state.items), stones: Object.assign({}, state.stones),
        stats: s, quests: JSON.parse(JSON.stringify(state.quests)), flags: JSON.parse(JSON.stringify(state.flags)),
        king: { phase: rt.king.phase, alive: rt.king.alive, hp: rt.king.hp, maxHp: rt.king.maxHp, ghost: Math.round((rt.king.hpGhost != null ? rt.king.hpGhost : rt.king.hp) * 100) / 100, mode: rt.king.mode, respawnAt: rt.king.respawnAt, x: Math.round(rt.king.x * 10) / 10, yOff: Math.round((rt.king.yOff || 0) * 10) / 10, targetX: rt.king.targetX != null ? Math.round(rt.king.targetX * 10) / 10 : null, markTotal: rt.king.markTotal || 0, landHalfW: rt.king.landHalfW || 0, t: Math.round((rt.king.t || 0) * 1000) / 1000, rollVx: rt.king.rollVx || 0, facing: rt.king.facing, lastHitBy: rt.king.lastHitBy || null, bossDispawnAt: rt.bossDispawnAt || 0 },
        monsters: Object.keys(rt.monsters).reduce(function (o, id) {
          const r = rt.monsters[id];
          o[id] = { alive: r.alive, hp: r.hp, maxHp: r.maxHp, ghost: Math.round((r.hpGhost != null ? r.hpGhost : r.hp) * 100) / 100, x: Math.round(r.x), respawnAt: r.respawnAt, dispawned: !!r.dispawned, dispawnAt: r.dispawnAt || 0, state: r.state, knockT: r.knockT || 0, pattern: r.pattern || 0, shockR: Math.round((r.shockR || 0) * 10) / 10, lastHitBy: r.lastHitBy || null, shards: r.shards ? r.shards.map(function (sh) { return { alive: sh.alive, hp: sh.hp, ghost: Math.round((sh.hpGhost != null ? sh.hpGhost : sh.hp) * 100) / 100, x: Math.round(sh.x), lastHitBy: sh.lastHitBy || null }; }) : undefined };
          return o;
        }, {}),
        occupancy: Object.assign({}, rt.occ),
        bossDispawnAt: rt.bossDispawnAt || 0,
        death: rt.death ? { phase: rt.death.phase, t: Math.round(rt.death.t * 1000) / 1000, total: rt.death.total, lost: rt.death.lost, lostText: rt.death.lostText } : null,
        reviveT: rt.reviveT || 0,
        cutscene: rt.cutscene ? { kind: rt.cutscene.kind, t: Math.round(rt.cutscene.t * 1000) / 1000, total: rt.cutscene.total } : null,
        kingHit: (function () { const r = kingRect(); return { x: Math.round(r.x * 100) / 100, y: Math.round(r.y * 100) / 100, w: r.w, h: r.h }; })(),
        projectiles: rt.projectiles.length,
        nearbyNpc: rt.nearbyNpc,
        killed: Object.assign({}, state.stats.killed),
      };
    },
    stats: function () { return playerStats(); },
    warp: function (mapId, x) { enterMap(mapId, x == null ? 60 : x, { silent: true }); },
    setPos: function (x) { P.x = x; P.y = GY; P.vy = 0; },
    hurt: function (id, dmg) {
      const by = localHitBy();
      if (id === 'king') {
        if (rt.king.phase === 2) return rt.king.hp;
        rt.king.lastHitBy = by;
        rt.king.hp = Math.max(0, rt.king.hp - dmg);
        if (rt.king.hp <= 0) {
          if (rt.king.phase === 3) kingDefeated(); else startPhase2();
        }
        return rt.king.hp;
      }
      const r = rt.monsters[id];
      if (!r || !r.alive) return null;
      r.lastHitBy = by;
      r.hp = Math.max(0, r.hp - dmg);
      if (r.hp <= 0) killMonster(r);
      return r.hp;
    },
    hurtShard: function (id, idx, dmg) {
      const r = rt.monsters[id]; if (!r || !r.shards || !r.shards[idx].alive) return null;
      const sh = r.shards[idx]; sh.lastHitBy = localHitBy(); sh.hp = Math.max(0, sh.hp - dmg);
      if (sh.hp <= 0) killShard(r, idx);
      return sh.hp;
    },
    // 보스 3페이즈(최후의 발악) 즉시 격퇴 — 테스트·검증용
    finishPhase3: function () {
      const k = rt.king;
      if (k.phase === 2) startPhase3();
      if (k.phase !== 3) return false;
      k.lastHitBy = localHitBy(); k.hp = 0; kingDefeated();
      return true;
    },
    // 디스폰·리스폰 타이머를 sec 초만큼 앞당긴다 (테스트·검증용 — 실제 시계는 그대로)
    debugAdvanceTimers: function (sec) {
      const ms = Math.max(0, Number(sec) || 0) * 1000;
      Object.values(rt.monsters).forEach(function (r) {
        if (r.respawnAt > 0) r.respawnAt -= ms;
        if (r.dispawnAt > 0) r.dispawnAt -= ms;
      });
      if (rt.king.respawnAt > 0) rt.king.respawnAt -= ms;
      if (rt.bossDispawnAt > 0) rt.bossDispawnAt -= ms;
      return { sec: ms / 1000 };
    },
    setRespawn: function (id, ms) {
      if (id === 'king') { rt.king.respawnAt = Date.now() + ms; return rt.king.respawnAt; }
      const r = rt.monsters[id]; if (!r) return null; r.respawnAt = Date.now() + ms; return r.respawnAt;
    },
    fxOwners: function () { return rt.fx.map(function (f) { return { type: f.type, owner: f.owner || null, x: Math.round(f.x), t: Math.round(f.t * 1000) / 1000, life: f.life, radius: f.radius || 0 }; }); },
    grantGold: function (n) { state.player.gold += n; save(); },
    grantItem: function (k, n) {
      // 구 키 호환: protect · protectTicket → ★ 방지권(protect_1). protect_1~5 는 그대로.
      if (k === 'protect' || k === 'protectTicket') k = CFG.PROTECT_KEY;
      state.items[k] = (state.items[k] || 0) + (n == null ? 1 : n);
      refreshSubReady(); save();
    },
    // 12.28 최종: 방지권 적용 정보 (테스트·검증용) — 등급별 5종 · 구간별 필요 장수
    protectFor: function (uid) {
      const w = state.weapons.find(function (x) { return x.uid === uid; });
      if (!w) return null;
      const stars = CFG.weaponStars(CFG.WEAPONS[w.defId]);
      return { stars: stars, pick: CFG.PROTECT.pick(state.items, stars), count: CFG.PROTECT.countApplicable(state.items, stars), applicable: CFG.PROTECT.applicableKeys(stars), needNext: CFG.PROTECT.need(w.enh + 1) };
    },
    grantStone: function (type, n) { state.stones[type] = (state.stones[type] || 0) + (n == null ? 1 : n); save(); },
    setLevel: function (lv) { state.player.lv = clamp(lv, 1, 15); state.player.exp = 0; state.player.hp = fullMaxHp(); save(); },
    setEnh: function (uid, n) { const w = state.weapons.find(function (x) { return x.uid === uid; }); if (w) { w.enh = n; save(); } },
    weaponStats: function (uid, patch) { const w = state.weapons.find(function (x) { return x.uid === uid; }); if (w) { w.stats = Object.assign({}, w.stats || {}, patch); save(); } },
    setHp: function (hp) { state.player.hp = hp; save(); },
    giveStick: function () { const w = { uid: state.nextUid++, defId: 'STICK', enh: 0 }; state.weapons.push(w); if (state.player.equippedUid == null) state.player.equippedUid = w.uid; save(); return w; },
    giveWeapon: function (defId) { const w = { uid: state.nextUid++, defId: defId, enh: 0 }; state.weapons.push(w); if (state.player.equippedUid == null) state.player.equippedUid = w.uid; save(); return w; },
    openPath: function () { state.flags.pathOpen = true; state.flags.gateUnlocked = true; save(); },
    finishPhase2: function () { ['b_green', 'b_yellow', 'b_red'].forEach(function (id) { const r = rt.monsters[id]; if (r) { r.alive = false; r.hp = 0; if (r.shards) r.shards.forEach(function (s) { s.alive = false; s.hp = 0; }); } }); checkBossDefeat(); },
    refreshQuests: function () { refreshSubReady(); },
    gainExp: function (n) { gainExp(n); },
    thunder: function () { return rt.projectiles.length; },
    // 컷신 즉시 종료 (테스트·검증용)
    skipCutscene: function () { if (rt.cutscene) endCutscene(); return !rt.cutscene; },
    // 사망 연출 즉시 트리거 (테스트·검증용)
    killPlayer: function () { state.player.hp = 0; onPlayerDeath(); return !!rt.death; },
    // 사망 타이머를 sec 초만큼 앞당긴다 (죽는 모션 → 카운트다운 → 부활)
    advanceDeath: function (sec) {
      let left = Math.max(0, Number(sec) || 0);
      let guard = 0;
      while (rt.death && left > 0 && guard++ < 20) {
        const d = rt.death;
        if (left < d.t) { d.t -= left; left = 0; }
        else { left -= d.t; d.t = 0; updateDeath(0.0001); }
      }
      return rt.death ? { phase: rt.death.phase, t: rt.death.t } : { phase: 'revived', reviveT: rt.reviveT };
    },
    // 사망 아이템 소실 확률 통계 (결정적 LCG 시드 — 15% 검증용)
    simulateDeathLoss: function (trials, units, seed) {
      let s = (seed || 12345) >>> 0;
      function rnd() { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }
      let lost = 0, tot = 0;
      for (let t = 0; t < (trials || 1000); t++) for (let i = 0; i < (units || 20); i++) { tot++; if (rnd() < DEATH.lossRate) lost++; }
      return { trials: trials || 1000, units: units || 20, total: tot, lost: lost, rate: lost / tot, p: DEATH.lossRate };
    },
    setTitle: function (id) { return setTitle(id); },
    setEquipArmor: function (uid) { return setEquipArmor(uid); },
    unequipArmor: function (slot) { return unequipArmor(slot); },
    setEquipHidden: function (key, hidden) { return setEquipHidden(key, hidden); },
    toggleEquipHidden: function (key) { return toggleEquipHidden(key); },
    grantArmor: function (defId) { const a = { uid: state.nextUid++, defId: defId, enh: 0 }; state.armors.push(a); save(); return a; },
    setEnhArmor: function (uid, n) { const a = state.armors.find(function (x) { return x.uid === uid; }); if (a) { a.enh = n; save(); } },
    // 퀘스트 진행을 직접 조작 (테스트·검증용)
    setMainProg: function (n) { const i = state.quests.main; if (i < CFG.MAIN_QUESTS.length) { state.quests.mainProg[i] = n; autoAdvanceMain(); } return state.quests.main; },
    finishMain: function (n) { let guard = 0; while (state.quests.main < CFG.MAIN_QUESTS.length && guard++ < 20) { if (n != null && state.quests.main >= n) break; const i = state.quests.main; state.quests.mainProg[i] = CFG.MAIN_QUESTS[i].goal.count || 1; autoAdvanceMain(); if (state.quests.main === i) break; } return state.quests.main; },
    addGold: function (n) { addGold(n); save(); },
    setMain: function (i) { state.quests.main = i; save(); },
    setAway: function (on) { if (on) onVisibilityHidden(); else onVisibilityVisible(); },
    setSylviaDone: function (id) { state.quests.subs[id] = 'done'; save(); },
    setLevel: function (lv) { state.player.lv = clamp(lv, 1, 15); state.player.exp = 0; state.player.hp = fullMaxHp(); save(); },
    applyDeathLoss: function (randFn) { return applyDeathItemLoss(randFn); },
  };

  global.SL.Engine = {
    P: P, rt: rt,
    getState: function () { return state; },
    setProfile: setProfile, playerName: playerName, getProfile: function () { return Object.assign({}, profile); },
    displayName: displayName, titleOf: titleOf, titlePrefix: titlePrefix,
    newGame: newGame, loadGame: loadGame, save: save, hasSave: hasSave, resetSave: resetSave,
    enterMap: enterMap,
    update: update, updateCamera: updateCamera,
    attack: attack, skill: skill, usePotion: usePotion, useCapsule: useCapsule, useSpeedPotion: useSpeedPotion, useReturnScroll: useReturnScroll, useConsumable: useConsumable,
    playerStats: playerStats, equippedWeapon: equippedWeapon, weaponDisplay: weaponDisplay, weaponAtkDisplay: weaponAtkDisplay,
    equippedArmor: equippedArmor, equippedArmors: equippedArmors, equipHidden: equipHiddenState, setEquipHidden: setEquipHidden, toggleEquipHidden: toggleEquipHidden, armorVisuals: armorVisuals, armorBonus: armorBonus, weaponEffects: weaponEffects, npcHitBox: npcHitBox,
    profits: null,
    buyStick: buyStick, buyPotion: buyPotion, buyProtect: buyProtect, buyArmor: buyArmor, buyCapsule: buyCapsule, buySpeedPotion: buySpeedPotion, buyReturnScroll: buyReturnScroll,
    sellItem: sellItem, itemSellable: itemSellable, exchangeShiny: exchangeShiny, exchangeShinyStage: exchangeShinyStage, submitGate: submitGate,
    setQuickSlot: setQuickSlot, useQuickSlot: useQuickSlot, quickSlotCount: quickSlotCount,
    enhanceWeapon: enhanceWeapon, enhanceArmor: enhanceArmor, enhanceEquipment: enhanceEquipment, defaultEnhanceStone: defaultEnhanceStone, enhanceStonesFor: enhanceStonesFor, enhanceStonesForStars: enhanceStonesForStars, enhanceCostFor: enhanceCostFor, setEquip: setEquip, setEquipArmor: setEquipArmor, unequipArmor: unequipArmor, setTitle: setTitle,
    protectNeed: protectNeed, pickProtectTicket: pickProtectTicket, applicableProtectCount: applicableProtectCount, migrateProtectItems: migrateProtectItems, migrateShardItems: migrateShardItems,
    synthesizeStone: synthesizeStone, decomposeStone: decomposeStone, decompTargets: decompTargets,
    acceptSub: acceptSub, reportSub: reportSub, npcSubQuest: npcSubQuest, findSub: findSub, completeMain: completeMain, autoAdvanceMain: autoAdvanceMain, isMainGoalMet: isMainGoalMet, mainGoalMet: mainGoalMet, refreshSubReady: refreshSubReady, questProg: questProg,
    npcLocked: npcLocked, sylviaEvent: sylviaEvent, sylviaIntro: sylviaIntro, sylviaShow: sylviaShow,
    onVisibilityHidden: onVisibilityHidden, onVisibilityVisible: onVisibilityVisible, shieldActive: shieldActive, movementLocked: movementLocked, endSnoozeEvent: endSnoozeEvent,
    npcAtWorld: npcAtWorld, mapWidth: mapWidth, mapData: mapData,
    bossCenter: bossCenter, KING: KING, SIZES: SIZES, GY: GY, DEATH: DEATH,
    publishSharedState: publishSharedState, sharedWorldSnapshot: sharedWorldSnapshot, applyRemoteWorld: applyRemoteWorld,
    debug: debug,
  };
})(window);
