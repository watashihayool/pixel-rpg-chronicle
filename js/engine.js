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
    attackCd: 0, skillCd: 0, potionCd: 0,
    attackAnim: 0, skillAnim: 0, hurtAnim: 0,
    knockT: 0, invulnUntil: 0, animT: 0, moving: false,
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
    bubble: null,
    townHealAcc: 0,
  };

  const SIZES = {
    green: { w: 16, h: 12 }, yellow: { w: 16, h: 12 }, red: { w: 20, h: 20 }, shard: { w: 10, h: 10 },
    b_green: { w: 18, h: 14 }, b_yellow: { w: 18, h: 14 }, b_red: { w: 22, h: 22 }, b_shard: { w: 10, h: 10 },
  };
  // 분열체 4마리가 서로 겹치지 않고 구분되도록 좌우로 떨어뜨리는 간격 (중심 기준 오프셋)
  const SHARD_OFFSETS = [-24, -8, 8, 24];
  const KING = {
    w: 56, h: 44,
    compressTime: 0.45, leapTime: 0.7, leapHeight: 300, markTime: 1.15, fallG: 1700,
    shockTime: 0.45, recoverTime: 0.5, landHalfW: 46,
  };
  // 레드 계열(kind: 'charge') 2번째 패턴 — 웅크려 예고 → 점프 → 착지 충격파
  const JUMP = { teleTime: 0.42, airTime: 0.62, g: 900, shockTime: 0.45 };
  const DEFAULT_ASSIGN = [0.6, 1.3, 2.0];

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
  function fmt2(v) { return String(Math.floor(v * 100) / 100); }
  function toast(msg) { if (global.SL.UI && global.SL.UI.toast) global.SL.UI.toast(msg); }
  function sfx(n) { Audio.play(n); }

  /* ---------- 상태 초기값 ---------- */
  function freshMonsters() {
    const m = {};
    Object.values(W.MAP_DATA).forEach(function (map) {
      (map.spawns || []).forEach(function (sp) {
        const def = CFG.MONSTERS[sp.type];
        const o = { type: sp.type, map: map.id, alive: true, hp: def.hp, respawnAt: 0 };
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
      const o = { type: id, map: 'boss', alive: false, hp: def.hp, respawnAt: 0 };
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

  function newGame() {
    state = {
      version: CFG.VERSION,
      createdAt: Date.now(),
      player: { lv: 1, exp: 0, hp: CFG.PLAYER.baseHp, gold: 0, potions: 0, map: 'town', x: 70, facing: 1, equippedUid: null },
      items: {}, stones: { common: 0, uncommon: 0, rare: 0, epic: 0, legend: 0 },
      weapons: [], nextUid: 1,
      quickSlots: [null, null, null],
      monsters: freshMonsters(),
      king: { phase: 1, alive: true, hp: CFG.MONSTERS.king.hp, respawnAt: 0 },
      quests: {
        main: 0, mainDone: [false, false, false, false],
        subs: { sq1: 'available', sq2: 'locked', sq3: 'available', sq4: 'locked' },
        subProg: { sq1: 0, sq2: 0, sq3: 0, sq4: 0 },
      },
      flags: { visited: { town: true }, pathOpen: false, mainCleared: false, kingSlain: false, starterStick: true },
      stats: { killed: { green: 0, yellow: 0, red: 0, king: 0, shard: 0 }, deaths: 0 },
      settings: { mute: false },
    };
    Object.keys(CFG.ITEMS).forEach(function (k) { state.items[k] = 0; });
    // ① BASIC 막대기(STICK) 1개 무료 지급 + 자동 장착 (상점 무제한 구매는 그대로 유지)
    const starter = { uid: state.nextUid++, defId: 'STICK', enh: 0 };
    state.weapons.push(starter);
    state.player.equippedUid = starter.uid;
    resetRuntime();
    buildRuntimes();
    P.hp = CFG.PLAYER.baseHp;
    enterMap('town', 70, { silent: true, facing: 1 });
    completeMain(0);
    save();
  }

  function resetRuntime() {
    P.vx = 0; P.vy = 0; P.facing = 1; P.onGround = true;
    P.attackCd = 0; P.skillCd = 0; P.potionCd = 0;
    P.attackAnim = 0; P.skillAnim = 0; P.hurtAnim = 0; P.knockT = 0; P.invulnUntil = 0;
    rt.projectiles.length = 0; rt.fx.length = 0; rt.floats.length = 0;
    rt.input.left = false; rt.input.right = false; rt.jumpReq = false;
    rt.hitstop = 0; rt.bubble = null; rt.townHealAcc = 0;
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
            r.shards.push({ alive: !!ss.alive, hp: ss.hp != null ? ss.hp : shDef.hp, hpGhost: null, x: sp.x + SHARD_OFFSETS[i], y: GY, vx: 0, jy: 0, jvy: 0, facing: -1, state: 'idle', t: 0, cd: 0.4 + i * 0.15, hitFlash: 0, burn: null, knockT: 0, knockVx: 0 });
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
          r.shards.push({ alive: !!ss.alive, hp: ss.hp != null ? ss.hp : shDef.hp, hpGhost: null, x: r.homeX + SHARD_OFFSETS[k], y: GY, vx: 0, jy: 0, jvy: 0, facing: -1, state: 'idle', t: 0, cd: 0.4 + k * 0.15, hitFlash: 0, burn: null, knockT: 0, knockVx: 0 });
          r.shards[k].hpGhost = r.shards[k].hp;
        }
        if (s.rewarded !== undefined) r.rewarded = !!s.rewarded;
        else r.rewarded = !s.alive && r.shards.every(function (x) { return !x.alive; });
      }
      rt.monsters[id] = r;
    });
    const ks = state.king || {};
    rt.king = {
      phase: ks.phase || 1, alive: ks.alive !== undefined ? !!ks.alive : true,
      hp: ks.hp != null ? ks.hp : CFG.MONSTERS.king.hp, maxHp: CFG.MONSTERS.king.hp,
      respawnAt: ks.respawnAt || 0,
      x: bossCenter(), y: GY, yOff: 0, vy: 0, facing: -1,
      mode: 'idle', t: 0, cd: 1.4, targetX: bossCenter(), landHalfW: KING.landHalfW, markTotal: 0,
      hitDirect: false, hitShock: false, shockR: 0,
      hitFlash: 0, burn: null, hpGhost: null, knockT: 0, knockVx: 0,
    };
    rt.king.hpGhost = rt.king.hp;
  }
  function bossCenter() { return CFG.MAPS.boss.w / 2; }

  function syncRuntimeToState() {
    if (!state) return;
    state.player.x = P.x; state.player.facing = P.facing; state.player.map = state.player.map;
    Object.values(rt.monsters).forEach(function (r) {
      const o = { type: r.type, map: r.map, alive: r.alive, hp: Math.max(0, r.hp), respawnAt: r.respawnAt || 0 };
      if (r.shards) { o.rewarded = !!r.rewarded; o.shards = r.shards.map(function (s) { return { alive: s.alive, hp: Math.max(0, s.hp) }; }); }
      state.monsters[r.id] = o;
    });
    state.king = { phase: rt.king.phase, alive: rt.king.alive, hp: Math.max(0, rt.king.hp), respawnAt: rt.king.respawnAt || 0 };
  }

  /* ---------- 세이브 ---------- */
  function save() {
    if (!state) return;
    syncRuntimeToState();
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
    state.player = Object.assign({ lv: 1, exp: 0, hp: 100, gold: 0, potions: 0, map: 'town', x: 70, facing: 1, equippedUid: null }, s.player);
    state.player.lv = clamp(state.player.lv | 0 || 1, 1, CFG.PLAYER.maxLevel);
    state.items = state.items || {};
    Object.keys(CFG.ITEMS).forEach(function (k) { if (state.items[k] == null) state.items[k] = 0; });
    state.stones = Object.assign({ common: 0, uncommon: 0, rare: 0, epic: 0, legend: 0 }, state.stones);
    // 단축키 슬롯(1·2·3) — 모르는 아이디는 NULL 로 정리
    state.quickSlots = [0, 1, 2].map(function (i) {
      const id = Array.isArray(state.quickSlots) ? state.quickSlots[i] : null;
      return validQuickId(id) ? id : null;
    });
    state.weapons = Array.isArray(state.weapons) ? state.weapons : [];
    state.nextUid = state.nextUid || (state.weapons.reduce(function (m, w) { return Math.max(m, w.uid || 0); }, 0) + 1);
    if (!state.monsters) state.monsters = freshMonsters();
    if (!state.king) state.king = { phase: 1, alive: true, hp: CFG.MONSTERS.king.hp, respawnAt: 0 };
    state.quests = Object.assign({ main: 0, mainDone: [false, false, false, false], subs: { sq1: 'available', sq2: 'locked', sq3: 'available', sq4: 'locked' }, subProg: { sq1: 0, sq2: 0, sq3: 0, sq4: 0 } }, state.quests || {});
    state.quests.mainDone = Array.isArray(state.quests.mainDone) ? state.quests.mainDone.slice(0, CFG.MAIN_QUESTS.length) : [];
    while (state.quests.mainDone.length < CFG.MAIN_QUESTS.length) state.quests.mainDone.push(false);
    state.quests.main = 0; while (state.quests.main < CFG.MAIN_QUESTS.length && state.quests.mainDone[state.quests.main]) state.quests.main++;
    state.flags = Object.assign({ visited: { town: true }, pathOpen: false, mainCleared: false, kingSlain: false, starterStick: false }, state.flags || {});
    state.flags.visited = Object.assign({ town: true }, state.flags.visited || {});
    // ① 기존 세이브(막대기 무료 지급 이전) 호환: 무기가 하나도 없으면 BASIC 막대기 1개 지급·장착
    if (!state.flags.starterStick) {
      if (state.weapons.length === 0) {
        const starter = { uid: state.nextUid++, defId: 'STICK', enh: 0 };
        state.weapons.push(starter);
        state.player.equippedUid = starter.uid;
      }
      state.flags.starterStick = true;
    }
    state.stats = Object.assign({ killed: { green: 0, yellow: 0, red: 0, king: 0, shard: 0 }, deaths: 0 }, state.stats || {});
    state.settings = Object.assign({ mute: false }, state.settings || {});
    resetRuntime();
    buildRuntimes();
    const mapId = CFG.MAPS[state.player.map] ? state.player.map : 'town';
    P.hp = clamp(state.player.hp, 1, CFG.statsAt(state.player.lv).hp);
    P.facing = state.player.facing || 1;
    enterMap(mapId, state.player.x || 70, { silent: true, keepFacing: true });
    Audio.setMuted(!!state.settings.mute);
    autoAdvanceMain();
    return true;
  }

  /* ---------- 스탯 ---------- */
  function equippedWeapon() {
    if (!state || state.player.equippedUid == null) return null;
    return state.weapons.find(function (w) { return w.uid === state.player.equippedUid; }) || null;
  }
  function playerStats() {
    const lv = state.player.lv;
    const base = CFG.statsAt(lv);
    const w = equippedWeapon();
    let wAtk = 0, atkSpeedBonus = 0, critRate = 0, burnRate = 0, armorPen = 0;
    if (w) {
      const def = CFG.WEAPONS[w.defId];
      const ws = Object.assign({}, def.stats, w.stats || {});
      wAtk = CFG.Enhance.weaponAtk(def.atk, w.enh);
      atkSpeedBonus = ws.attackSpeed ? CFG.Enhance.bonusStat(ws.attackSpeed, w.enh, false) : 0;
      critRate = ws.critRate ? CFG.Enhance.bonusStat(ws.critRate, w.enh, true) : 0;
      burnRate = ws.burnRate ? CFG.Enhance.bonusStat(ws.burnRate, w.enh, true) : 0;
      armorPen = ws.armorPen ? CFG.Enhance.bonusStat(ws.armorPen, w.enh, false) : 0;
    }
    const atkSpeed = CFG.PLAYER.atkSpeed + atkSpeedBonus;
    const finalAtk = base.atk + wAtk;
    return {
      lv: lv, hpMax: base.hp, atkBase: base.atk, weaponAtk: wAtk, finalAtk: finalAtk,
      def: base.def, atkSpeed: atkSpeed, critRate: Math.min(100, critRate), burnRate: Math.min(100, burnRate), armorPen: armorPen,
      expNeed: CFG.expNeed(lv),
    };
  }
  function weaponDisplay(w) {
    const def = CFG.WEAPONS[w.defId];
    return (w.enh > 0 ? '+' + w.enh + ' ' : '') + def.name;
  }
  function weaponAtkDisplay(w) {
    const def = CFG.WEAPONS[w.defId];
    return fmt2(CFG.Enhance.weaponAtk(def.atk, w.enh));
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
          if (s.alive) { s.x = clamp(r.homeX + SHARD_OFFSETS[i], 14, mapWidth(mapId) - 14); s.y = GY; }
        });
      }
      if (r.alive && !r.def.isBoss) { r.x = r.homeX; r.y = GY; }
    });
    if (mapId === 'boss') {
      const k = rt.king;
      k.mode = 'idle'; k.t = 0; k.yOff = 0; k.vy = 0; k.x = bossCenter(); k.cd = Math.max(k.cd, 1.4); k.shockR = 0;
      k.targetX = bossCenter(); k.markTotal = 0; k.landHalfW = KING.landHalfW;
      clearFx('king');
    }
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
    rt.portalLock = Date.now() + 700;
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
    const enterX = pt.side === 'right' ? 30 : dest.w - 30;
    enterMap(pt.to, enterX, { facing: pt.side === 'right' ? 1 : -1 });
  }

  /* ---------- 퀘스트 ----------
   * 메인 퀘스트는 순서 고정: 앞선 퀘스트를 완료하지 않았으면 다음 퀘스트는
   * 완료 처리하지 않는다. 다만 목표 달성 "기록"은 flags/stats에 남아 있고,
   * 앞선 퀘스트가 끝나는 순간 이미 달성한 조건을 반영해 자동으로 이어서 진행한다.
   */
  function isMainGoalMet(idx) {
    if (!state) return false;
    if (idx === 0) return true;
    if (idx === 1) {
      const maps = CFG.MAIN_QUESTS[1].explore || ['meadow', 'swamp', 'nest'];
      return maps.every(function (m) { return !!(state.flags.visited && state.flags.visited[m]); });
    }
    if (idx === 2) return !!(state.flags.kingSlain || (state.stats.killed && state.stats.killed.king > 0));
    if (idx === 3) return !!state.flags.pathOpen;
    return false;
  }
  let mainAdvancing = false;
  function autoAdvanceMain() {
    if (!state) return;
    if (mainAdvancing) return;
    mainAdvancing = true;
    try {
      while (state.quests.main < CFG.MAIN_QUESTS.length) {
        if (state.quests.mainDone[state.quests.main]) { state.quests.main++; continue; }
        if (!isMainGoalMet(state.quests.main)) break;
        if (!completeMain(state.quests.main)) break;
      }
      if (state.quests.main >= CFG.MAIN_QUESTS.length) state.flags.mainCleared = true;
    } finally { mainAdvancing = false; }
  }
  function grantMainReward(rw) {
    if (!rw || !state) return;
    if (rw.gold) state.player.gold += rw.gold;
    if (rw.potions) state.player.potions += rw.potions;
    if (rw.stones) Object.keys(rw.stones).forEach(function (k) { state.stones[k] = (state.stones[k] || 0) + rw.stones[k]; });
    if (rw.exp) gainExp(rw.exp);
  }
  function completeMain(idx) {
    if (!state || state.quests.mainDone[idx]) return false;
    // 순서 엄격 유지: 현재 진행 중인 메인 퀘스트가 아니면 완료 처리하지 않는다
    if (idx !== state.quests.main || !isMainGoalMet(idx)) return false;
    state.quests.mainDone[idx] = true;
    state.quests.main = idx + 1;
    const q = CFG.MAIN_QUESTS[idx];
    grantMainReward(q.reward);
    const rtxt = CFG.rewardText(q.reward);
    if (idx < CFG.MAIN_QUESTS.length - 1) {
      toast('메인 퀘스트 완료: 「' + q.title + '」 → 다음 「' + CFG.MAIN_QUESTS[idx + 1].title + '」' + (rtxt ? ' · 보상: ' + rtxt : ''));
    } else {
      toast('지역 1 메인 퀘스트 완료! 「새로운 길」이 열렸어요. (다음 지역은 아직 준비 중)' + (rtxt ? ' · 보상: ' + rtxt : ''));
      state.flags.mainCleared = true;
    }
    sfx('quest');
    save();
    if (!mainAdvancing) autoAdvanceMain();
    return true;
  }
  function refreshSubReady() {
    CFG.SUB_QUESTS.forEach(function (q) {
      if (state.quests.subs[q.id] !== 'active') return;
      if (q.type === 'collect' && state.items[q.item] >= q.count) state.quests.subs[q.id] = 'ready';
      if (q.type === 'kill' && state.quests.subProg[q.id] >= q.count) state.quests.subs[q.id] = 'ready';
      if (q.type === 'visit' && state.quests.subProg[q.id] >= 1) state.quests.subs[q.id] = 'ready';
    });
  }
  function findSub(id) { return CFG.SUB_QUESTS.find(function (q) { return q.id === id; }); }
  function npcSubQuest(npcId) {
    const list = CFG.SUB_QUESTS.filter(function (q) { return q.npc === npcId; });
    for (let i = 0; i < list.length; i++) if (state.quests.subs[list[i].id] !== 'done') return list[i];
    return null;
  }
  function acceptSub(id) {
    if (state.quests.subs[id] !== 'available') return false;
    state.quests.subs[id] = 'active';
    state.quests.subProg[id] = 0;
    refreshSubReady();
    const q = findSub(id);
    toast('서브 퀘스트 수령: 「' + q.title + '」');
    sfx('quest'); save();
    return true;
  }
  function reportSub(id) {
    if (state.quests.subs[id] !== 'ready') return false;
    const q = findSub(id);
    if (q.type === 'collect') {
      if (state.items[q.item] < q.count) return false;
      state.items[q.item] -= q.count;
    }
    state.quests.subs[id] = 'done';
    state.player.gold += q.reward;
    // 같은 NPC의 다음 서브 퀘스트 해금
    const list = CFG.SUB_QUESTS.filter(function (x) { return x.npc === q.npc; });
    const idx = list.findIndex(function (x) { return x.id === id; });
    if (idx >= 0 && list[idx + 1] && state.quests.subs[list[idx + 1].id] === 'locked') state.quests.subs[list[idx + 1].id] = 'available';
    toast('보고 완료: 「' + q.title + '」 — 보상 ' + q.reward + 'G');
    sfx('coin'); save();
    return true;
  }

  /* ---------- 아이템 / 경험치 ---------- */
  function addItem(key, n) {
    if (!CFG.ITEMS[key]) return;
    state.items[key] = (state.items[key] || 0) + n;
    pushFloat(P.x, P.y - 36, '+' + CFG.ITEMS[key].name, CFG.ITEMS[key].shiny === true ? '#fff08a' : CFG.ITEMS[key].color);
    refreshSubReady();
  }
  function gainExp(n) {
    if (n <= 0) return;
    pushFloat(P.x, P.y - 30, '+' + n + ' EXP', '#ffe066');
    const pl = state.player;
    if (pl.lv >= CFG.PLAYER.maxLevel) { pl.exp = 0; return; }
    pl.exp += n;
    let leveled = false;
    while (pl.lv < CFG.PLAYER.maxLevel && pl.exp >= CFG.expNeed(pl.lv)) {
      pl.exp -= CFG.expNeed(pl.lv);
      pl.lv++;
      leveled = true;
      const st = CFG.statsAt(pl.lv);
      state.player.hp = st.hp;
      pushFloat(P.x, P.y - 44, 'LEVEL UP! Lv.' + pl.lv, '#ffd94a');
    }
    if (pl.lv >= CFG.PLAYER.maxLevel) pl.exp = 0;
    if (leveled) {
      const st = CFG.statsAt(pl.lv);
      toast('레벨 업! Lv.' + pl.lv + ' — HP ' + st.hp + ' / ATK ' + st.atk + ' / DEF ' + st.def);
      sfx('levelup');
    }
    save();
  }

  /* ---------- 이펙트 ---------- */
  function pushFloat(x, y, text, color, opt) {
    opt = opt || {};
    rt.floats.push({ x: x, y: y, text: text, color: color || '#ffffff', t: 0, life: opt.life || 1.0, vy: opt.vy || -26, size: opt.size || 7 });
  }
  function addFx(o) { rt.fx.push(o); }
  // 특정 주인(몬스터 id / 'king')이 남긴 이펙트를 지운다 — 죽거나 맵을 벗어난 몬스터의 충격파·예고가 유령처럼 남지 않게
  function clearFx(owner) {
    if (!owner) return 0;
    let n = 0;
    for (let i = rt.fx.length - 1; i >= 0; i--) {
      if (rt.fx[i].owner === owner) { rt.fx.splice(i, 1); n++; }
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
  function shardRect(sh) { return { x: sh.x - 5, y: GY - 10, w: 10, h: 10 }; }
  function kingRect() {
    const k = rt.king;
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
    if (mapId === 'boss' && rt.king.alive && rt.king.phase === 1) list.push({ kind: 'king', rect: kingRect() });
    return list;
  }

  function attack() {
    if (P.attackCd > 0) return false;
    const s = playerStats();
    P.attackCd = 1 / s.atkSpeed;
    P.attackAnim = 0.22;
    addFx({ type: 'slash', x: P.x, y: P.y, dir: P.facing, t: 0, life: 0.2 });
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
    if (anyHit) { rt.hitstop = Math.max(rt.hitstop, 0.03); shake(0.3); }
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
    if (anyHit) { rt.hitstop = Math.max(rt.hitstop, 0.065); shake(1.25); }
    return true;
  }

  function dealDamage(t, baseDmg) {
    const s = playerStats();
    let dmg = baseDmg, crit = false;
    if (s.critRate > 0 && Math.random() * 100 < s.critRate) { dmg *= 1.5; crit = true; }
    // 방어력 관통: 몬스터 방어력(기획서상 0) * (1 - 관통%)
    const mdef = 0;
    dmg = Math.max(1, dmg - mdef * (1 - s.armorPen / 100));
    let holder, cxp, cyp;
    if (t.kind === 'monster') { holder = t.rt; }
    else if (t.kind === 'shard') { holder = t.rt.shards[t.idx]; }
    else { holder = rt.king; }
    if (holder.hpGhost == null) holder.hpGhost = holder.hp;
    if (holder.hpGhost < holder.hp) holder.hpGhost = holder.hp;
    holder.hp -= dmg; holder.hitFlash = 0.16;
    cxp = t.rect.x + t.rect.w / 2; cyp = t.rect.y - 2;
    pushFloat(cxp, cyp - 4, (crit ? '치명 ' : '') + fmt2(Math.round(dmg * 100) / 100), crit ? '#ffd94a' : '#ffffff', { size: crit ? 10 : 8.2, life: 0.72, vy: -32 });
    addFx({ type: 'spark', x: cxp, y: cyp + 6, t: 0, life: 0.22, crit: !!crit });
    sfx(crit ? 'crit' : 'hit');
    // 확실한 타격 피드백: 공격 방향으로 넉백 (보스는 약하게, 벽 경계는 updateMonsterAI 에서 clamp)
    const kdir = P.facing >= 0 ? 1 : -1;
    if (t.kind === 'monster') {
      const isBoss = !!t.rt.def.black;
      t.rt.knockVx = kdir * (isBoss ? 66 : (t.rt.type === 'red' ? 82 : 128));
      t.rt.knockT = 0.16;
    } else if (t.kind === 'shard') {
      const sh = t.rt.shards[t.idx];
      sh.knockVx = kdir * 150; sh.knockT = 0.15;
    }
    // 화상 확률: 3초 지속, 초당 공격력의 5%
    if (s.burnRate > 0 && !holder.burn && Math.random() * 100 < s.burnRate) {
      holder.burn = { dps: s.finalAtk * 0.05, until: Date.now() + 3000, acc: 0 };
    }
    if (holder.hp <= 0) {
      holder.hp = 0;
      if (t.kind === 'monster') killMonster(t.rt);
      else if (t.kind === 'shard') killShard(t.rt, t.idx);
      else startPhase2();
    }
    return true;
  }

  function tickBurn(holder, dt, onZero) {
    if (!holder.burn) return;
    if (Date.now() > holder.burn.until) { holder.burn = null; return; }
    holder.burn.acc += dt;
    while (holder.burn.acc >= 0.5) {
      holder.burn.acc -= 0.5;
      const d = holder.burn.dps * 0.5;
      holder.hp -= d;
      pushFloat(P.x + (Math.random() * 16 - 8), P.y - 44, '🔥' + fmt2(Math.round(d * 100) / 100), '#ff9a3c');
      if (holder.hp <= 0) { holder.hp = 0; holder.burn = null; onZero(); return; }
    }
  }

  /* ---------- 몬스터 처치 ---------- */
  // 처치 보상 1회 지급: EXP · 일반 점액 · 빛나는 전리품 5% 판정 · 처치 통계 · 서브 퀘스트 카운트
  function grantKillRewards(r) {
    const def = r.def;
    if (def.exp > 0) gainExp(def.exp);
    if (def.drop) {
      addItem(def.drop, 1);
      if (Math.random() < CFG.SHINY_CHANCE) addItem(CFG.ITEMS[def.drop].shinyDrop, 1);
    }
    // 강화석 확정 드랍: 그린 → 일반 1개 · 옐로우 → 일반 2개 · 레드(원본, 분열체 전멸 시) → 일반 3개
    if (def.stoneDrop && def.stoneDrop.qty > 0) {
      const sd = def.stoneDrop;
      state.stones[sd.stone] = (state.stones[sd.stone] || 0) + sd.qty;
      pushFloat(P.x, P.y - 46, CFG.STONES[sd.stone].name + ' +' + sd.qty, '#bfe6ff', { life: 1.25, size: 7.6 });
    }
    // 통계
    let statKey = r.type;
    if (r.type === 'b_green') statKey = 'green';
    else if (r.type === 'b_yellow') statKey = 'yellow';
    else if (r.type === 'b_red') statKey = 'red';
    if (state.stats.killed[statKey] != null) state.stats.killed[statKey]++;
    // 서브 퀘스트 (일반 그린/레드만)
    if (r.type === 'green' || r.type === 'red') {
      CFG.SUB_QUESTS.forEach(function (q) {
        if (q.type === 'kill' && q.target === r.type && state.quests.subs[q.id] === 'active') {
          state.quests.subProg[q.id] = (state.quests.subProg[q.id] || 0) + 1;
          refreshSubReady();
          if (state.quests.subs[q.id] === 'ready') toast('퀘스트 목표 달성: 「' + q.title + '」 — ' + W.NPCS[q.npc].name + '에게 보고하세요');
        }
      });
    }
  }

  function killMonster(r) {
    const def = r.def;
    r.alive = false; r.respawnAt = 0; r.burn = null;
    clearFx(r.id);
    if (def.split) {
      // 분열체는 개별 보상 없음. 원본의 보상(EXP·점액·5% 빛나는 판정·처치 통계·쿠스트 카운트·리스폰 타이머)은
      // 분열체 4마리를 모두 처치한 시점에 원본 개체당 1회만 지급한다.
      r.rewarded = false;
      const shDef = shardDefForType(r.type);
      r.shards.forEach(function (sh, i) {
        sh.alive = true; sh.hp = shDef.hp; sh.hpGhost = shDef.hp; sh.burn = null;
        sh.x = clamp(r.x + SHARD_OFFSETS[i], 14, mapWidth(r.map) - 14); sh.y = GY;
        sh.vx = 0; sh.jy = 0; sh.jvy = 0; sh.state = 'idle'; sh.t = 0; sh.knockT = 0; sh.knockVx = 0;
        sh.cd = 0.35 + i * 0.18; sh.facing = r.facing; sh.hitFlash = 0;
      });
      pushFloat(r.x, GY - 30, def.name + ' 분열!', '#ffb3a0');
    } else {
      grantKillRewards(r);
      if (def.respawn > 0) r.respawnAt = Date.now() + def.respawn * 1000;
    }
    sfx('kill');
    save();
  }

  function killShard(r, idx) {
    const sh = r.shards[idx];
    sh.alive = false; sh.hp = 0; sh.burn = null;
    if (state.stats.killed.shard != null) state.stats.killed.shard++;
    sfx('hit');
    const allDead = r.shards.every(function (s) { return !s.alive; });
    if (allDead) {
      // 분열체 4마리 전멸 = 원본 처치 사이클 완료 → 이 시점에 원본 보상 1회 지급
      if (!r.rewarded) { r.rewarded = true; grantKillRewards(r); }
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
  function startPhase2() {
    const k = rt.king;
    if (k.phase === 2) return;
    k.phase = 2; k.alive = false; k.mode = 'idle'; k.yOff = 0; k.vy = 0; k.hp = 0; k.burn = null; k.t = 0;
    k.markTotal = 0; k.shockR = 0; k.targetX = k.x;
    clearFx('king');
    ['b_green', 'b_yellow', 'b_red'].forEach(function (id, i) {
      const r = rt.monsters[id];
      r.alive = true; r.hp = r.def.hp; r.hpGhost = r.def.hp; r.x = r.homeX; r.y = GY; r.jy = 0; r.jvy = 0; r.vx = 0;
      r.state = 'idle'; r.t = 0; r.cd = DEFAULT_ASSIGN[i]; r.hitFlash = 0; r.burn = null; r.hitDone = false; r.knockT = 0; r.knockVx = 0;
      r.pattern = 0; r.targetX = null; r.shockR = 0; r.hitShock = false;
      clearFx(id);
      if (r.shards) {
        const shDef = shardDefForType(id);
        r.rewarded = false;
        r.shards.forEach(function (s) { s.alive = false; s.hp = shDef.hp; s.hpGhost = shDef.hp; s.burn = null; s.knockT = 0; s.knockVx = 0; });
      }
    });
    toast('킹 슬라임이 검은 슬라임 3종으로 분열했다! (2페이즈)');
    sfx('bossRoar'); shake(1);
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
    if (allDead) kingDefeated();
  }
  function kingDefeated() {
    const k = rt.king;
    k.phase = 1; k.alive = false; k.respawnAt = Date.now() + CFG.MONSTERS.king.respawn * 1000; k.yOff = 0; k.vy = 0; k.mode = 'idle'; k.shockR = 0; k.burn = null; k.hpGhost = 0; k.markTotal = 0;
    clearFx('king');
    state.stats.killed.king = (state.stats.killed.king || 0) + 1;
    gainExp(CFG.MONSTERS.king.exp);
    addItem('slime_black', 1);
    if (Math.random() < CFG.SHINY_CHANCE) addItem('shiny_black', 1);
    // 킹 슬라임 → 정제 강화석 1개 확정 드랍
    const ksd = CFG.MONSTERS.king.stoneDrop;
    if (ksd && ksd.qty > 0) {
      state.stones[ksd.stone] = (state.stones[ksd.stone] || 0) + ksd.qty;
      pushFloat(P.x, P.y - 46, CFG.STONES[ksd.stone].name + ' +' + ksd.qty, '#bfe6ff', { life: 1.25, size: 7.6 });
    }
    toast('킹 슬라임 2페이즈까지 처치 완료! 100 EXP + 칠흑빛 점액 획득! + ' + CFG.STONES[ksd.stone].name + ' ' + ksd.qty + '개');
    sfx('levelup');
    state.flags.kingSlain = true;
    autoAdvanceMain();
    save();
  }

  function updateKing(dt, now) {
    const k = rt.king;
    k.hitFlash = Math.max(0, k.hitFlash - dt);
    if (k.hpGhost == null) k.hpGhost = k.hp;
    if (k.hpGhost > k.hp) k.hpGhost = Math.max(k.hp, k.hpGhost - dt * k.maxHp * 2.8); else k.hpGhost = k.hp;
    tickBurn(k, dt, function () { if (k.phase === 1 && k.alive) startPhase2(); });
    // 5분 리스폰
    if (k.phase === 1 && !k.alive && k.respawnAt > 0 && now >= k.respawnAt) {
      k.alive = true; k.hp = CFG.MONSTERS.king.hp; k.hpGhost = CFG.MONSTERS.king.hp; k.respawnAt = 0; k.mode = 'idle'; k.cd = 1.5; k.x = bossCenter(); k.yOff = 0; k.vy = 0; k.markTotal = 0;
      if (state.player.map === 'boss') { toast('킹 슬라임이 다시 나타났다!'); sfx('bossRoar'); }
      save();
    }
    if (state.player.map !== 'boss') return;
    if (k.phase === 2) { checkBossDefeat(); return; }
    if (!k.alive) return;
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
          k.landHalfW = KING.landHalfW;
          sfx('deny');
        }
        break;
      }
      case 'mark': {
        // 화면 밖에서 대기하며, 착지 지점에 빨간 사정 범위 바운더리가 차오른다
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
          // 낙하 피해: 빨간 바운더리(사정 범위)와 같은 범위로 판정
          if (Math.abs(P.x - k.x) <= KING.landHalfW + 2 && P.y > GY - 70) { if (hurtPlayer(CFG.MONSTERS.king.landDmg, k.x)) k.hitDirect = true; }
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
        if (!k.hitDirect && !k.hitShock && Math.abs(P.x - k.x) <= k.shockR && P.y >= GY - 26) {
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
  function updateMonsterAI(r, dt) {
    const def = r.def;
    const mw = mapWidth(r.map);
    r.hitFlash = Math.max(0, r.hitFlash - dt);
    r.cd = Math.max(0, r.cd - dt);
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
        const box = { x: r.x - 8, y: GY + r.jy - 16, w: 16, h: 16 };
        if (!r.hitDone && overlap(box, playerRect())) { if (hurtPlayer(def.atk, r.x)) r.hitDone = true; else r.hitDone = false; }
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
          rt.projectiles.push({ x: r.x + dir * 10, y: GY - 8, vx: dir * 175, vy: 0, w: 9, h: 5, dmg: def.atk, life: 2.4, kind: 'spike', black: !!def.black });
          r.state = 'recover'; r.t = 0.25; r.cd = def.interval;
          sfx('swing');
        }
      } else if (r.state === 'recover') {
        r.t -= dt;
        if (r.t <= 0) r.state = 'idle';
      }
    } else if (def.kind === 'charge') {
      const shockR = def.shockRadius || 46;
      if (r.state === 'idle') {
        if (adx > 46 && adx < def.aggro) { r.vx = dir * def.speed; r.facing = dir; }
        else r.vx = 0;
        if (r.cd <= 0 && adx < 210 && playerOnGround) {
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
        const box = { x: r.x - 10, y: GY - 15, w: 20, h: 15 };
        if (!r.hitDone && overlap(box, playerRect())) { if (hurtPlayer(def.atk, r.x)) r.hitDone = true; }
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
        if (!r.hitShock && Math.abs(P.x - r.x) <= r.shockR && P.y >= GY - 26) {
          if (hurtPlayer(def.shockDmg || def.atk, r.x)) r.hitShock = true;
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
    // 리스폰 (모든 맵)
    Object.values(rt.monsters).forEach(function (r) {
      if (!r.alive && r.respawnAt > 0 && now >= r.respawnAt) reviveMonster(r, now);
      // 분열체가 전부 죽었는데 타이머가 비어 있으면 시작 (로드 직후 등 · 예전 세이브 호환)
      if (!r.alive && r.respawnAt === 0 && r.shards && r.shards.length && r.shards.every(function (s) { return !s.alive; })) {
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
      if (adx > 22 && adx < def.aggro) { sh.vx = dir * def.speed; sh.facing = dir; } else sh.vx = 0;
      if (adx < 24 && sh.cd <= 0 && P.y >= GY - 26) { sh.state = 'windup'; sh.t = 0.3; sh.vx = 0; sh.facing = dir; }
    } else if (sh.state === 'windup') {
      sh.t -= dt;
      if (sh.t <= 0) { sh.state = 'attack'; sh.t = 0.3; sh.hitDone = false; sh.vx = dir * 170; sh.jvy = -120; sh.jy = -0.01; sh.facing = dir; }
    } else if (sh.state === 'attack') {
      sh.t -= dt;
      const box = { x: sh.x - 5, y: GY + sh.jy - 10, w: 10, h: 10 };
      if (!sh.hitDone && overlap(box, playerRect())) { if (hurtPlayer(def.atk, sh.x)) sh.hitDone = true; }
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
  function hurtPlayer(rawAtk, srcX) {
    const now = Date.now();
    if (now < P.invulnUntil) return false;
    if (state.player.map === 'town') return false;
    const s = playerStats();
    const dmg = Math.max(1, rawAtk - s.def);
    state.player.hp = Math.max(0, state.player.hp - dmg);
    P.invulnUntil = now + CFG.PLAYER.invulnMs;
    P.hurtAnim = 0.25;
    if (srcX != null) {
      P.vx = (P.x >= srcX ? 1 : -1) * 120; P.vy = -120; P.onGround = false; P.knockT = 0.2;
    }
    pushFloat(P.x, P.y - 26, '-' + dmg, '#ff6b6b');
    sfx('hurt'); shake(0.5);
    if (state.player.hp <= 0) onPlayerDeath();
    else save();
    return true;
  }

  function onPlayerDeath() {
    state.stats.deaths = (state.stats.deaths || 0) + 1;
    const st = CFG.statsAt(state.player.lv);
    state.player.hp = st.hp;
    enterMap('town', 70, { silent: true, facing: 1 });
    P.invulnUntil = Date.now() + 1500;
    toast('쓰러졌어요… 초록샘 마을에서 다시 일어났어요.');
    sfx('deny');
    save();
  }

  /* ---------- 포탈 · 봉인된 길 ---------- */
  function checkPortals(now) {
    const mapId = state.player.map;
    const mw = mapWidth(mapId);
    const portals = mapData(mapId).portals || [];
    if (now < rt.portalLock) return;
    for (let i = 0; i < portals.length; i++) {
      const pt = portals[i];
      if ((pt.side === 'left' && P.x <= 10) || (pt.side === 'right' && P.x >= mw - 10)) { enterPortal(pt); return; }
    }
  }

  function checkSealedGate(now) {
    if (state.player.map !== 'boss') return;
    if (!state.flags.pathOpen) {
      if (P.x >= 588 && state.items.slime_black >= 1) {
        state.flags.pathOpen = true;
        addFx({ type: 'shock', x: 628, y: GY, t: 0, life: 0.5, radius: 70 });
        toast('칠흑빛 점액이 봉인을 풀었다! 새로운 길이 열렸다!');
        sfx('quest'); shake(0.7);
        autoAdvanceMain();
        save();
      }
    } else if (P.x >= 652 && now > rt.gateMsgAt) {
      rt.gateMsgAt = now + 3000;
      toast('지역 2는 아직 준비 중이에요. 다음 업데이트를 기다려 주세요!');
      sfx('portal');
    }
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
    sfx('coin'); save();
    return { ok: true };
  }
  function buyProtect() {
    const price = CFG.PROTECT.price;
    if (state.player.gold < price) return { ok: false, reason: 'gold', need: price };
    state.player.gold -= price; state.items.protect = (state.items.protect || 0) + 1;
    sfx('coin'); toast('무기 파괴 방지권을 구매했어요!'); save();
    return { ok: true };
  }
  function usePotion() {
    if (P.potionCd > 0) { toast('하위 HP 물약 쿨타임 중 — ' + Math.ceil(P.potionCd) + '초 남았어요.'); sfx('deny'); return false; }
    if (state.player.potions <= 0) { toast('하위 HP 물약이 없어요. 물약 상인에게서 구매하세요.'); sfx('deny'); return false; }
    const s = playerStats();
    if (state.player.hp >= s.hpMax) { toast('체력이 이미 가득 찼어요.'); return false; }
    const heal = Math.max(1, Math.floor(s.hpMax * CFG.POTION.healPct));
    state.player.hp = Math.min(s.hpMax, state.player.hp + heal);
    state.player.potions--;
    P.potionCd = CFG.POTION.cooldown;
    pushFloat(P.x, P.y - 28, '+' + heal + ' HP', '#7ee36b');
    sfx('potion'); save();
    return true;
  }
  /* ---------- 단축키 슬롯 (1·2·3) ---------- */
  // 아이디 규칙: 물약 'potion' · 전리품/빛나는 전리품 CFG.ITEMS 키 · 강화석 CFG.STONES 키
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
    if (id === 'potion') {
      const used = usePotion();
      if (used) return { ok: true, used: 'potion' };
      return { ok: false, reason: P.potionCd > 0 ? 'cd' : 'potion' };
    }
    toast('사용할 수 있는 아이템이 아닙니다.'); sfx('deny');
    return { ok: false, reason: 'unusable' };
  }
  function itemSellable(key) {
    const it = CFG.ITEMS[key];
    if (!it || it.noSell) return 0;
    const have = state.items[key] || 0;
    if (it.protectedMin != null) return Math.max(0, have - it.protectedMin);
    return have;
  }
  function sellItem(key, qty) {
    const it = CFG.ITEMS[key];
    if (!it) return { ok: false, reason: 'item' };
    const max = itemSellable(key);
    if (max <= 0) return { ok: false, reason: it.protectedMin != null ? 'protected' : 'none' };
    const n = Math.min(qty == null ? max : qty, max);
    if (n <= 0) return { ok: false, reason: 'none' };
    state.items[key] -= n;
    state.player.gold += it.price * n;
    sfx('coin'); save();
    return { ok: true, qty: n, gold: it.price * n };
  }
  function exchangeShiny(key) {
    const it = CFG.ITEMS[key];
    if (!it || !it.shiny) return { ok: false, reason: 'item' };
    const need = CFG.PROVISIONAL.SHINY_EXCHANGE_INPUT;   // 빛나는 전리품 1개 소모
    const gain = CFG.PROVISIONAL.SHINY_EXCHANGE_STONES;  // 해당 계열 강화석 10개 지급
    if ((state.items[key] || 0) < need) return { ok: false, reason: 'items', need: need };
    state.items[key] -= need;
    const stone = it.stone;
    state.stones[stone] = (state.stones[stone] || 0) + gain;
    sfx('enhanceOk');
    toast(CFG.STONES[stone].name + ' ' + gain + '개로 교환했어요!');
    save();
    return { ok: true, stone: stone, qty: gain, used: need };
  }
  // 강화에 쓸 수 있는 강화석: 무기 별 수(m)와 강화석 별 수(n)가 같은 것만 (1:1 매칭)
  function enhanceStonesFor(w) {
    const def = CFG.WEAPONS[w.defId];
    const m = CFG.weaponStars(def);
    if (!m) return [];
    return Object.keys(CFG.STONES).filter(function (k) { return CFG.STONES[k].stars === m; });
  }
  function enhanceCostFor(w) {
    const def = CFG.WEAPONS[w.defId];
    const coeff = def.coeff != null ? def.coeff : CFG.PROVISIONAL.STICK_ENHANCE_COEFF;
    return CFG.Enhance.stoneCost(w.enh + 1, coeff);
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
  function protectHave() { return (state.items && state.items.protect) || 0; }
  /* opts: { protect: boolean } — 방지권은 파괴가 일어날 때만 필요 장수를 차감한다 (성공·실패 시 미차감) */
  function enhanceWeapon(uid, stoneType, opts) {
    opts = opts || {};
    const w = state.weapons.find(function (x) { return x.uid === uid; });
    if (!w) return { ok: false, reason: 'weapon' };
    const def = CFG.WEAPONS[w.defId];
    const stone = stoneType || defaultEnhanceStone(w);
    if (!stone || !CFG.STONES[stone]) return { ok: false, reason: 'stone' };
    const stoneStar = CFG.STONES[stone].stars;
    const weaponStar = CFG.weaponStars(def);
    // 무기 별 수(m)와 강화석 별 수(n)가 정확히 같을 때만 강화 가능 (1:1 매칭)
    if (stoneStar !== weaponStar) return { ok: false, reason: 'star', stone: stone, stoneStar: stoneStar, needStar: weaponStar };
    const n = w.enh + 1;
    const cost = enhanceCostFor(w);
    if ((state.stones[stone] || 0) < cost) return { ok: false, reason: 'stones', need: cost, stone: stone };
    const need = protectNeed(n);
    const useProtect = !!(opts.protect && need > 0);
    if (useProtect && protectHave() < need) return { ok: false, reason: 'protect', need: need, have: protectHave() };
    // 내부 계산은 버림 전 정밀값 사용
    const ps = CFG.Enhance.successRate(n);
    const pd = CFG.Enhance.destroyRate(n);
    const pf = CFG.Enhance.failRate(n);
    state.stones[stone] -= cost;
    const roll = Math.random() * 100;
    let result, protectUsed = 0;
    if (roll < ps) { w.enh = n; result = 'success'; }
    else if (roll < ps + pd) {
      if (useProtect) {
        // 방지권 발동: 무기를 살리고 필요 장수만 차감 (단계 유지)
        protectUsed = need;
        state.items.protect = Math.max(0, protectHave() - need);
        result = 'protected';
      } else {
        result = 'destroy';
        state.weapons = state.weapons.filter(function (x) { return x.uid !== uid; });
        if (state.player.equippedUid === uid) state.player.equippedUid = null;
      }
    } else { result = 'fail'; }
    sfx(result === 'success' ? 'enhanceOk' : (result === 'destroy' || result === 'protected') ? 'destroy' : 'enhanceFail');
    save();
    return { ok: true, result: result, n: n, cost: cost, stone: stone, stoneStar: stoneStar, ps: ps, pf: pf, pd: pd, roll: roll, protectNeed: need, protectUsed: protectUsed, protected: result === 'protected' };
  }
  // 강화석 합성: 같은 단계 5개 → 바로 위 단계 1개
  function synthesizeStone(key) {
    const order = CFG.STONE_ORDER;
    const i = order.indexOf(key);
    if (i < 0 || i >= order.length - 1) return { ok: false, reason: 'stone' };
    const used = CFG.STONE_RULES.synthSame;
    const got = CFG.STONE_RULES.synthOut;
    if ((state.stones[key] || 0) < used) return { ok: false, reason: 'stones', need: used, stone: key };
    const to = order[i + 1];
    state.stones[key] -= used;
    state.stones[to] = (state.stones[to] || 0) + got;
    sfx('enhanceOk');
    toast(CFG.STONES[key].name + ' ' + used + '개 → ' + CFG.STONES[to].name + ' ' + got + '개');
    save();
    return { ok: true, from: key, to: to, used: used, got: got };
  }
  // 강화석 분해: 같은 단계 1개 → 바로 아래 단계 2개
  function decomposeStone(key) {
    const order = CFG.STONE_ORDER;
    const i = order.indexOf(key);
    if (i <= 0) return { ok: false, reason: 'stone' };
    const used = CFG.STONE_RULES.decompSame;
    const got = CFG.STONE_RULES.decompOut;
    if ((state.stones[key] || 0) < used) return { ok: false, reason: 'stones', need: used, stone: key };
    const to = order[i - 1];
    state.stones[key] -= used;
    state.stones[to] = (state.stones[to] || 0) + got;
    sfx('enhanceOk');
    toast(CFG.STONES[key].name + ' ' + used + '개 → ' + CFG.STONES[to].name + ' ' + got + '개');
    save();
    return { ok: true, from: key, to: to, used: used, got: got };
  }
  function setEquip(uid) {
    const has = state.weapons.some(function (w) { return w.uid === uid; });
    state.player.equippedUid = has ? uid : null;
    sfx('equip'); save();
    return true;
  }

  /* ---------- NPC 근접/클릭 ---------- */
  function updateNearbyNpc() {
    rt.nearbyNpc = null;
    if (state.player.map !== 'town') return;
    let best = null, bd = 42;
    mapData('town').npcs.forEach(function (id) {
      const n = W.NPCS[id];
      const d = Math.abs(n.x - P.x);
      if (d < bd) { bd = d; best = id; }
    });
    rt.nearbyNpc = best;
  }
  function npcAtWorld(wx, wy) {
    if (state.player.map !== 'town') return null;
    const ids = mapData('town').npcs;
    for (let i = 0; i < ids.length; i++) {
      const n = W.NPCS[ids[i]];
      if (Math.abs(n.x - wx) <= 16 && wy >= GY - 30 && wy <= GY + 6) return ids[i];
    }
    return null;
  }

  /* ---------- 프레임 업데이트 ---------- */
  function updatePhysics(dt) {
    const mapW = mapWidth(state.player.map);
    const s = playerStats();
    if (P.knockT > 0) P.knockT -= dt;
    else {
      const dir = (rt.input.right ? 1 : 0) - (rt.input.left ? 1 : 0);
      P.vx = dir * CFG.PLAYER.moveSpeed;
    }
    if (P.vx > 1) P.facing = 1; else if (P.vx < -1) P.facing = -1;
    P.moving = Math.abs(P.vx) > 1;
    if (rt.jumpReq) {
      rt.jumpReq = false;
      if (P.onGround) { P.vy = -CFG.PLAYER.jumpVel; P.onGround = false; sfx('jump'); addFx({ type: 'dust', x: P.x, y: P.y, dir: 0, t: 0, life: 0.22 }); }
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
    // 바닥 / 발판 (원웨이)
    P.onGround = false;
    if (P.y >= GY) { P.y = GY; P.vy = 0; P.onGround = true; }
    const plats = mapData(state.player.map).platforms || [];
    for (let i = 0; i < plats.length; i++) {
      const pl = plats[i];
      if (P.vy >= 0 && prevY <= pl.y + 1 && P.y >= pl.y && P.x >= pl.x - 3 && P.x <= pl.x + pl.w + 3) {
        if (!P.onGround || pl.y < P.y) { P.y = pl.y; P.vy = 0; P.onGround = true; }
      }
    }
    if (wasAir && P.onGround) addFx({ type: 'dust', x: P.x, y: P.y, dir: 0, t: 0, life: 0.2 });
  }

  function updateProjectiles(dt) {
    const mw = mapWidth(state.player.map);
    for (let i = rt.projectiles.length - 1; i >= 0; i--) {
      const pr = rt.projectiles[i];
      pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.life -= dt;
      const box = { x: pr.x - pr.w / 2, y: pr.y - pr.h / 2, w: pr.w, h: pr.h };
      let remove = false;
      if (overlap(box, playerRect())) { hurtPlayer(pr.dmg, pr.x); remove = true; }
      if (pr.life <= 0 || pr.x < 0 || pr.x > mw) remove = true;
      if (remove) rt.projectiles.splice(i, 1);
    }
  }

  function updateFx(dt) {
    for (let i = rt.fx.length - 1; i >= 0; i--) { rt.fx[i].t += dt; if (rt.fx[i].t >= rt.fx[i].life) rt.fx.splice(i, 1); }
    for (let i = rt.floats.length - 1; i >= 0; i--) {
      const f = rt.floats[i]; f.t += dt; f.y += f.vy * dt; f.vy *= 0.96;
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
    if (rt.hitstop > 0) { rt.hitstop = Math.max(0, rt.hitstop - dt); updateCamera(dt); return; }
    const now = Date.now();
    // 쿨다운/애니메이션
    P.attackCd = Math.max(0, P.attackCd - dt);
    P.skillCd = Math.max(0, P.skillCd - dt);
    P.potionCd = Math.max(0, P.potionCd - dt);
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
    // 마을(초록샘 마을) 체력 자동 회복 — 1초마다 최대 HP의 5%
    if (state.player.map === 'town') {
      const ps = playerStats();
      if (state.player.hp < ps.hpMax) {
        rt.townHealAcc += dt;
        while (rt.townHealAcc >= CFG.PROVISIONAL.TOWN_HEAL_INTERVAL) {
          rt.townHealAcc -= CFG.PROVISIONAL.TOWN_HEAL_INTERVAL;
          if (state.player.hp >= ps.hpMax) { rt.townHealAcc = 0; break; }
          const heal = Math.max(1, Math.floor(ps.hpMax * CFG.PROVISIONAL.TOWN_HEAL_PCT));
          state.player.hp = Math.min(ps.hpMax, state.player.hp + heal);
          pushFloat(P.x, P.y - 34, '+' + heal, '#7ee36b', { size: 7.4, life: 0.9, vy: -24 });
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
        quickSlots: (state.quickSlots || [null, null, null]).slice(),
        items: Object.assign({}, state.items), stones: Object.assign({}, state.stones),
        stats: s, quests: JSON.parse(JSON.stringify(state.quests)), flags: JSON.parse(JSON.stringify(state.flags)),
        king: { phase: rt.king.phase, alive: rt.king.alive, hp: rt.king.hp, ghost: Math.round((rt.king.hpGhost != null ? rt.king.hpGhost : rt.king.hp) * 100) / 100, mode: rt.king.mode, respawnAt: rt.king.respawnAt, x: Math.round(rt.king.x * 10) / 10, yOff: Math.round((rt.king.yOff || 0) * 10) / 10, targetX: rt.king.targetX != null ? Math.round(rt.king.targetX * 10) / 10 : null, markTotal: rt.king.markTotal || 0, landHalfW: rt.king.landHalfW || 0, t: Math.round((rt.king.t || 0) * 1000) / 1000 },
        monsters: Object.keys(rt.monsters).reduce(function (o, id) {
          const r = rt.monsters[id];
          o[id] = { alive: r.alive, hp: r.hp, ghost: Math.round((r.hpGhost != null ? r.hpGhost : r.hp) * 100) / 100, x: Math.round(r.x), respawnAt: r.respawnAt, state: r.state, knockT: r.knockT || 0, pattern: r.pattern || 0, shockR: Math.round((r.shockR || 0) * 10) / 10, shards: r.shards ? r.shards.map(function (sh) { return { alive: sh.alive, hp: sh.hp, ghost: Math.round((sh.hpGhost != null ? sh.hpGhost : sh.hp) * 100) / 100, x: Math.round(sh.x) }; }) : undefined };
          return o;
        }, {}),
        projectiles: rt.projectiles.length,
        nearbyNpc: rt.nearbyNpc,
        killed: Object.assign({}, state.stats.killed),
      };
    },
    stats: function () { return playerStats(); },
    warp: function (mapId, x) { enterMap(mapId, x == null ? 60 : x, { silent: true }); },
    setPos: function (x) { P.x = x; P.y = GY; P.vy = 0; },
    hurt: function (id, dmg) {
      if (id === 'king') { rt.king.hp = Math.max(0, rt.king.hp - dmg); if (rt.king.hp <= 0) startPhase2(); return rt.king.hp; }
      const r = rt.monsters[id];
      if (!r || !r.alive) return null;
      r.hp = Math.max(0, r.hp - dmg);
      if (r.hp <= 0) killMonster(r);
      return r.hp;
    },
    hurtShard: function (id, idx, dmg) {
      const r = rt.monsters[id]; if (!r || !r.shards || !r.shards[idx].alive) return null;
      const sh = r.shards[idx]; sh.hp = Math.max(0, sh.hp - dmg);
      if (sh.hp <= 0) killShard(r, idx);
      return sh.hp;
    },
    setRespawn: function (id, ms) {
      if (id === 'king') { rt.king.respawnAt = Date.now() + ms; return rt.king.respawnAt; }
      const r = rt.monsters[id]; if (!r) return null; r.respawnAt = Date.now() + ms; return r.respawnAt;
    },
    fxOwners: function () { return rt.fx.map(function (f) { return { type: f.type, owner: f.owner || null, x: Math.round(f.x), t: Math.round(f.t * 1000) / 1000, life: f.life, radius: f.radius || 0 }; }); },
    grantGold: function (n) { state.player.gold += n; save(); },
    grantItem: function (k, n) { state.items[k] = (state.items[k] || 0) + (n == null ? 1 : n); refreshSubReady(); save(); },
    grantStone: function (type, n) { state.stones[type] = (state.stones[type] || 0) + (n == null ? 1 : n); save(); },
    setLevel: function (lv) { state.player.lv = clamp(lv, 1, 15); state.player.exp = 0; state.player.hp = CFG.statsAt(state.player.lv).hp; save(); },
    setEnh: function (uid, n) { const w = state.weapons.find(function (x) { return x.uid === uid; }); if (w) { w.enh = n; save(); } },
    weaponStats: function (uid, patch) { const w = state.weapons.find(function (x) { return x.uid === uid; }); if (w) { w.stats = Object.assign({}, w.stats || {}, patch); save(); } },
    setHp: function (hp) { state.player.hp = hp; save(); },
    giveStick: function () { const w = { uid: state.nextUid++, defId: 'STICK', enh: 0 }; state.weapons.push(w); if (state.player.equippedUid == null) state.player.equippedUid = w.uid; save(); return w; },
    giveWeapon: function (defId) { const w = { uid: state.nextUid++, defId: defId, enh: 0 }; state.weapons.push(w); if (state.player.equippedUid == null) state.player.equippedUid = w.uid; save(); return w; },
    openPath: function () { state.flags.pathOpen = true; save(); },
    finishPhase2: function () { ['b_green', 'b_yellow', 'b_red'].forEach(function (id) { const r = rt.monsters[id]; if (r) { r.alive = false; r.hp = 0; if (r.shards) r.shards.forEach(function (s) { s.alive = false; s.hp = 0; }); } }); checkBossDefeat(); },
    refreshQuests: function () { refreshSubReady(); },
    gainExp: function (n) { gainExp(n); },
    thunder: function () { return rt.projectiles.length; },
  };

  global.SL.Engine = {
    P: P, rt: rt,
    getState: function () { return state; },
    setProfile: setProfile, playerName: playerName, getProfile: function () { return Object.assign({}, profile); },
    newGame: newGame, loadGame: loadGame, save: save, hasSave: hasSave, resetSave: resetSave,
    enterMap: enterMap,
    update: update, updateCamera: updateCamera,
    attack: attack, skill: skill, usePotion: usePotion,
    playerStats: playerStats, equippedWeapon: equippedWeapon, weaponDisplay: weaponDisplay, weaponAtkDisplay: weaponAtkDisplay,
    profits: null,
    buyStick: buyStick, buyPotion: buyPotion, buyProtect: buyProtect, sellItem: sellItem, itemSellable: itemSellable, exchangeShiny: exchangeShiny,
    setQuickSlot: setQuickSlot, useQuickSlot: useQuickSlot, quickSlotCount: quickSlotCount,
    enhanceWeapon: enhanceWeapon, defaultEnhanceStone: defaultEnhanceStone, enhanceStonesFor: enhanceStonesFor, enhanceCostFor: enhanceCostFor, setEquip: setEquip,
    synthesizeStone: synthesizeStone, decomposeStone: decomposeStone,
    acceptSub: acceptSub, reportSub: reportSub, npcSubQuest: npcSubQuest, findSub: findSub, completeMain: completeMain, autoAdvanceMain: autoAdvanceMain, isMainGoalMet: isMainGoalMet, refreshSubReady: refreshSubReady,
    npcAtWorld: npcAtWorld, mapWidth: mapWidth, mapData: mapData,
    bossCenter: bossCenter, KING: KING, SIZES: SIZES, GY: GY,
    debug: debug,
  };
})(window);
