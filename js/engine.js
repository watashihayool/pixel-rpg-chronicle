// ============================================================
//  모험왕국 — 게임 엔진 (물리 · 전투 · 몬스터 · 보스 · 아이템 · 퀘스트)
// ============================================================
(function () {
  const AK = window.AK;
  const A = AK.Art;
  const Snd = AK.Sound;
  const T = 32, VIEW_W = 640, VIEW_H = 360;
  const GRAV = 1250, JUMP_V = 560, WALK_SPEED = 175, RUN_SPEED = 255, ACCEL = 1500, DECEL = 1900, CLIMB_SPEED = 92, MAX_FALL = 720;

  const G = AK.G = {
    S: null, map: null, mapId: 'village', rows: [], mw: 0, mh: 0,
    p: null, cam: { x: 0, y: 0 }, camPan: null,
    monsters: [], spawners: [], projectiles: [], drops: [], effects: [], popups: [], chests: [], portals: [], npcs: [], props: [],
    boss: null, bossIntro: 0, bossDefeated: false,
    keys: { left: false, right: false, up: false, down: false, run: false },
    jumpQueued: false,
    time: 0, dt: 0, shake: 0, flash: 0, flashColor: '#fff',
    paused: false, scene: 'title', opening: false, chatFocus: false,
    lastSave: 0, idleT: 0, inCombatT: 0,
    hitStop: 0, cutscene: null, pendingCutscene: null,
    onEvent: null,
  };

  // ---------------- helpers ----------------
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const ri = (a, b) => Math.floor(rand(a, b + 1));
  G.clamp = clamp;

  G.tileAt = function (tx, ty) {
    if (tx < 0 || ty < 0 || tx >= G.mw || ty >= G.mh) return '#';
    return G.rows[ty][tx];
  };
  const isSolid = (ch) => ch === '#' || ch === 'S';
  const isPlat = (ch) => ch === '-';
  const isClimb = (ch) => ch === 'H' || ch === 'R';

  // ---------------- state ----------------
  G.newState = function (name, look) {
    return {
      v: 2, name: name || '모험가', classId: 'swordsman',
      look: Object.assign({}, AK.DEFAULT_LOOK, look || {}),
      lv: 1, exp: 0, statPoints: 0,
      stats: { STR: 6, DEX: 4, INT: 2, VIT: 6 },
      hp: 100, mp: 50, gold: 120,
      map: 'village', x: 12 * 32 + 16, y: 15 * 32, facing: 1,
      inventory: [], equip: { weapon: null, helmet: null, armor: null, pants: null, gloves: null, shoes: null, cape: null, necklace: null, ring: null },
      quests: {}, trackedQuest: null, openedChests: {}, bossDefeated: false,
      seenChapter: 1, epilogueSeen: false, flags: {},
      settings: { bgm: true, sfx: true, shake: true },
      chatLog: [], playtime: 0, uid: 1, startedAt: Date.now(), selClass: 'swordsman',
    };
  };
  // v2 레벨 곡선: Lv.1→2 60, 2→3 110, 3→4 180 … 8→9 900 … 19→20 8000 (총 필요 EXP ≈ 35,300)
  G.EXP_TABLE = [0, 60, 110, 180, 280, 400, 540, 700, 900, 1150, 1450, 1800, 2200, 2700, 3300, 4000, 4800, 5700, 6800, 8000];
  G.expNext = (lv) => G.EXP_TABLE[lv] || 0;

  G.uid = function () { const s = G.S; return 'u' + (s.uid++); };

  G.addItem = function (id, n, opts) {
    n = n || 1; opts = opts || {};
    const S = G.S, def = AK.ITEMS[id]; if (!def) return false;
    const stackable = def.kind !== 'equip';
    if (stackable) {
      const ex = S.inventory.find((it) => it.id === id && !it.uid);
      if (ex) { ex.n += n; return true; }
    }
    let left = n;
    while (left > 0) {
      if (S.inventory.length >= 40) { G.log('가방이 가득 찼다!', 'warn'); return false; }
      if (stackable) { S.inventory.push({ id, n: left }); left = 0; }
      else { S.inventory.push({ id, n: 1, uid: opts.uid || G.uid(), enh: opts.enh || 0 }); left--; }
    }
    return true;
  };
  G.countItem = (id) => G.S.inventory.reduce((a, it) => a + (it.id === id ? (it.n || 1) : 0), 0);
  G.removeItemById = function (id, n) {
    n = n || 1; const S = G.S;
    for (let i = S.inventory.length - 1; i >= 0 && n > 0; i--) {
      const it = S.inventory[i];
      if (it.id !== id) continue;
      const take = Math.min(n, it.n || 1);
      if (it.n) { it.n -= take; if (it.n <= 0) S.inventory.splice(i, 1); }
      else { S.inventory.splice(i, 1); }
      n -= take;
    }
    return n === 0;
  };
  G.removeItemByUid = function (uid) {
    const i = G.S.inventory.findIndex((it) => it.uid === uid);
    if (i < 0) return null;
    return G.S.inventory.splice(i, 1)[0];
  };

  // ---------------- derived stats ----------------
  G.gearBonus = function () {
    const S = G.S; const b = { atk: 0, def: 0, hp: 0, mp: 0, crit: 0, spd: 0 };
    for (const slot in S.equip) {
      const it = S.equip[slot]; if (!it) continue;
      const d = AK.ITEMS[it.id]; if (!d) continue;
      b.atk += d.atk || 0; b.def += d.def || 0; b.hp += d.hp || 0; b.mp += d.mp || 0; b.crit += d.crit || 0; b.spd += d.spd || 0;
      if (it.enh) { if (slot === 'weapon') b.atk += it.enh * 2; else b.def += it.enh; }
    }
    return b;
  };
  G.calcStats = function () {
    const S = G.S, st = S.stats, gb = G.gearBonus();
    return {
      maxHp: Math.round(120 + (S.lv - 1) * 18 + st.VIT * 6 + gb.hp),
      maxMp: Math.round(50 + (S.lv - 1) * 8 + st.INT * 3 + gb.mp),
      atk: Math.round(12 + (S.lv - 1) * 2 + st.STR * 1.6 + st.DEX * 0.4 + gb.atk),
      def: Math.round(4 + (S.lv - 1) * 1.2 + st.VIT * 0.8 + gb.def),
      crit: Math.round((5 + st.DEX * 0.35 + gb.crit) * 10) / 10,
      speed: clamp(175 + (gb.spd || 0) * 0.6, 150, 240),
      gear: gb,
    };
  };
  G.gear = function () {
    AK.ART_LOOK = Object.assign({}, AK.DEFAULT_LOOK, (G.S && G.S.look) || {});
    AK.ART_GEAR = A.gearFromEquip(Object.fromEntries(Object.entries(G.S.equip).map(([k, v]) => [k, v ? v.id : null])), AK.ART_LOOK);
    return AK.ART_GEAR;
  };

  // ---------------- save / load ----------------
  G.saveKey = function (uid) { return AK.Auth ? AK.Auth.saveKey(uid) : (AK.SAVE_PREFIX + (uid ? 'u_' + uid : 'guest')); };
  G.save = function (silent) {
    if (!G.S || G.scene === 'title' || G.scene === 'create') return;
    try {
      G.S.playtime = Math.floor(G.time);
      G.S.chatLog = (G.S.chatLog || []).slice(-24);
      localStorage.setItem(G.saveKey(), JSON.stringify(G.S));
      if (!silent) { G.toast('모험을 저장했어요!'); }
    } catch (e) { /* ignore */ }
  };
  G.hasSave = function (uid) { try { return !!localStorage.getItem(G.saveKey(uid)); } catch (e) { return false; } };
  G.peekSave = function (uid) {
    try { const raw = localStorage.getItem(G.saveKey(uid)); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  };
  G.load = function () {
    try {
      const raw = localStorage.getItem(G.saveKey()); if (!raw) return false;
      const d = G.newState();
      const s = Object.assign(d, JSON.parse(raw));
      s.v = 2;
      s.look = Object.assign({}, d.look, s.look || {});
      s.stats = Object.assign(d.stats, s.stats || {});
      s.equip = Object.assign(d.equip, s.equip || {});
      s.settings = Object.assign(d.settings, s.settings || {});
      s.flags = Object.assign({}, s.flags || {});
      s.inventory = Array.isArray(s.inventory) ? s.inventory : [];
      if (!s.seenChapter) s.seenChapter = G.currentChapterFor(s);
      s.trackedQuest = s.trackedQuest || null;
      G.S = s;
      G.time = s.playtime || 0;
      G.cutscene = null; G.pendingCutscene = null; G.hitStop = 0;
      const st = G.calcStats(); s.hp = clamp(s.hp, 1, st.maxHp); s.mp = clamp(s.mp, 0, st.maxMp);
      return true;
    } catch (e) { return false; }
  };
  G.wipeSave = function (uid) { try { localStorage.removeItem(G.saveKey(uid)); } catch (e) { } };

  // ---------------- map loading ----------------
  G.loadMap = function (mapId, tx, ty) {
    const M = AK.MAPS[mapId];
    G.mapId = mapId; G.map = M; G.rows = M.rows; G.mw = M.w; G.mh = M.h;
    G.chests = M.chests.map((c) => Object.assign({ opened: !!G.S.openedChests[c.id] }, c));
    G.portals = M.portals.map((p) => Object.assign({}, p));
    G.npcs = Object.values(AK.NPCS).filter((n) => n.map === mapId);
    G.props = M.props || [];
    G.projectiles = []; G.drops = []; G.effects = []; G.popups = [];
    G.boss = null; G.bossIntro = 0; G.camPan = null;
    const px = tx !== undefined ? tx * T + 16 : M.spawn.x * T + 16;
    const py = ty !== undefined ? ty * T + 32 : M.spawn.y * T + 32;
    G.p.x = px; G.p.y = py; G.p.vx = 0; G.p.vy = 0; G.p.onGround = true; G.p.action = null; G.p.climb = null; G.p.facing = 1; G.p.state = 'idle'; G.p.stateT = 0; G.p.guardT = 0; G.p.dropTimer = 0; G.p.invuln = 0;
    G.p.coyote = 0; G.p.jumpBuf = 0; G.p.combo = 0; G.p.comboT = 0;
    G.p.x = px; G.p.y = py;
    G.S.map = mapId; G.S.x = px; G.S.y = py;
    G.cam.x = clamp(px - VIEW_W / 2, 0, Math.max(0, G.mw * T - VIEW_W));
    G.cam.y = clamp(py - VIEW_H * 0.62, 0, Math.max(0, G.mh * T - VIEW_H));
    // spawners & monsters
    G.monsters = []; G.spawners = [];
    const sp = AK.SPAWNERS[mapId] || [];
    for (const s of sp) {
      const spw = { type: s.type, x0: s.x0, x1: s.x1, count: s.count, air: !!s.air, alive: 0, respawn: [] };
      for (let i = 0; i < s.count; i++) spawnMonster(spw, true);
      G.spawners.push(spw);
    }
    // boss
    if (mapId === 'nest' && !G.S.bossDefeated && M.bossSpawn) {
      G.bossPending = true;
    } else G.bossPending = false;
    G.chat('[' + M.name + ']에 도착했어요.');
  };

  function surfaceYAt(tx, fromRow) {
    for (let ty = (fromRow || 0); ty < G.mh; ty++) {
      const ch = G.tileAt(tx, ty);
      if (isSolid(ch) || isPlat(ch)) return ty * T;
    }
    return (G.mh - 1) * T;
  }
  function spawnMonster(spw, initial) {
    const def = AK.MONSTERS[spw.type]; if (!def) return null;
    const tx = ri(spw.x0, spw.x1);
    let x = tx * T + 16, y;
    if (spw.air || def.flying) { y = ri(Math.max(3, Math.floor((G.mh * 0.25))), Math.floor(G.mh * 0.55)) * T; }
    else if (def.ai === 'boss') { y = surfaceYAt(tx); }
    else { y = surfaceYAt(tx); x = tx * T + 16; }
    const m = {
      id: 'm' + (G._mid = (G._mid || 0) + 1), def, type: spw.type, x, y, vx: 0, vy: 0, dir: Math.random() < 0.5 ? -1 : 1,
      hp: def.hp, maxHp: def.hp, onGround: false, state: 'idle', stateT: 0, aiT: Math.random() * 1.5, hurtT: 0, deadT: 0, dead: false,
      homeX: x, homeY: y, patrolMin: spw.x0 * T - 20, patrolMax: spw.x1 * T + 40, attackCd: 0, cd: 0, aggro: false, sh: spw, spw,
    };
    G.monsters.push(m); spw.alive++;
    return m;
  }
  G.spawnMonster = spawnMonster;
  G.surfaceYAt = surfaceYAt;

  // ---------------- logging / chat / toast ----------------
  G.log = function (text, type) {
    G.chat(text, type);
  };
  G.chat = function (text, type) {
    if (!G.S) return;
    const S = G.S; S.chatLog = S.chatLog || [];
    S.chatLog.push({ text, type: type || 'sys', t: G.time });
    if (S.chatLog.length > 40) S.chatLog.shift();
    if (G.onEvent) G.onEvent('chat');
  };
  G.toast = function (msg) { if (G.onEvent) G.onEvent('toast', msg); };
  G.banner = function (title, sub, color) { if (G.onEvent) G.onEvent('banner', { title, sub, color }); };

  // ---------------- player init ----------------
  G.initPlayer = function () {
    const S = G.S;
    const st = G.calcStats();
    if (!S.hp || S.hp > st.maxHp) S.hp = st.maxHp;
    if (!S.mp || S.mp > st.maxMp) S.mp = st.maxMp;
    G.p = {
      x: S.x, y: S.y, vx: 0, vy: 0, facing: S.facing || 1, onGround: false, onPlat: false,
      state: 'idle', stateT: 0, animT: 0, action: null, climb: null, guardT: 0, dropTimer: 0,
      invuln: 0, hitFlash: 0, cd: { basic: 0, q: 0, e: 0, r: 0, f: 0 }, comboT: 0, combo: 0, coyote: 0, jumpBuf: 0,
      dead: false, deadT: 0, lastGroundY: S.y,
    };
    G.time = S.playtime || 0;
  };

  // ---------------- interactable detection ----------------
  function nearPortal() {
    const p = G.p;
    for (const pt of G.portals) {
      const px = pt.x * T + 16, py = pt.y * T + 32;
      if (Math.abs(p.x - px) < 30 && Math.abs((p.y - 20) - (py - 22)) < 40) return pt;
    }
    return null;
  }
  function nearNpc() {
    const p = G.p; let best = null, bd = 1e9;
    for (const n of G.npcs) {
      const nx = n.x * T + 16, ny = n.y * T + 32;
      const d = Math.abs(p.x - nx) + Math.abs((p.y - 24) - (ny - 28)) * 0.6;
      if (d < 62 && d < bd) { bd = d; best = n; }
    }
    return best;
  }
  function nearChest() {
    const p = G.p;
    for (const c of G.chests) {
      if (c.opened) continue;
      const cx = c.x * T + 16, cy = c.y * T + 32;
      if (Math.abs(p.x - cx) < 40 && Math.abs(p.y - cy) < 46) return c;
    }
    return null;
  }
  G.interact = function () {
    if (G.p.dead || G.p.action) return false;
    const npc = nearNpc();
    if (npc) { if (AK.UI && AK.UI.openNpc) AK.UI.openNpc(npc.id); G.p.vx = 0; return true; }
    const chest = nearChest();
    if (chest) { openChest(chest); return true; }
    const portal = nearPortal();
    if (portal) { G.travel(portal); return true; }
    return false;
  };
  function openChest(c) {
    c.opened = true; G.S.openedChests[c.id] = true;
    if (G.onChestOpen) G.onChestOpen(c.id);
    Snd.sfx('pickup'); G.effects.push({ type: 'chestburst', x: c.x * T + 16, y: c.y * T + 16, t: 0, life: 500 });
    if (c.gold) dropGold(c.gold, c.x * T + 16, c.y * T + 4);
    if (c.item) dropItem(c.item.id, c.item.n || 1, c.x * T + 32, c.y * T + 4);
    G.log(`보물상자를 열었어요! 내용물이 바닥에 떨어졌어요 (Z: 줍기)`, 'quest');
    G.save(true);
  }
  G.travel = function (portal) {
    if (G.p.action) return;
    Snd.sfx('portal'); G.flash = 0.7; G.flashColor = '#fff6d0';
    const to = portal.to;
    G.loadMap(to, portal.tx, portal.ty);
    G.save(true);
    G.banner(AK.MAPS[to].name, '');
    Snd.bgm(AK.MAPS[to].bgm);
    if (AK.UI) AK.UI.refreshAll();
  };

  // ---------------- drops ----------------
  function dropGold(amount, x, y) {
    const n = clamp(Math.round(amount / 40), 1, 4); let left = amount;
    for (let i = 0; i < n; i++) {
      const g = Math.floor(left / (n - i)); left -= g;
      G.drops.push({ kind: 'gold', gold: g, x, y, vx: rand(-70, 70), vy: rand(-200, -130), t: 0, landed: false, life: 90 });
    }
  }
  function dropItem(id, n, x, y, opts) {
    G.drops.push({ kind: 'item', id, n: n || 1, uid: opts && opts.uid, enh: opts && opts.enh, x, y, vx: rand(-60, 60), vy: rand(-210, -140), t: 0, landed: false, life: 90 });
  }
  G.dropGold = dropGold; G.dropItem = dropItem;

  G.pickup = function () {
    const p = G.p; if (p.dead) return;
    let best = null, bd = 1e9;
    for (const d of G.drops) {
      if (d.picked) continue;
      const dd = Math.abs(d.x - p.x) + Math.abs(d.y - (p.y - 10)) * 0.5;
      if (dd < 58 && dd < bd) { bd = dd; best = d; }
    }
    if (!best) { G.toast('주울 아이템이 없어요'); return; }
    best.picked = true;
    if (best.kind === 'gold') {
      G.S.gold += best.gold; Snd.sfx('coin'); G.popup(best.x, best.y - 16, `+${best.gold}G`, '#ffd84a');
      G.log(`골드 ${best.gold}G를 주웠어요.`, 'loot');
    } else {
      const def = AK.ITEMS[best.id];
      if (!G.addItem(best.id, best.n, { uid: best.uid, enh: best.enh })) { best.picked = false; return; }
      Snd.sfx('pickup'); G.popup(best.x, best.y - 16, `${def.name}${best.n > 1 ? ' ×' + best.n : ''}`, AK.GRADES[def.grade].glow);
      G.log(`【${AK.GRADES[def.grade].name}】 ${def.name}${best.n > 1 ? ' ×' + best.n : ''} 획득!`, 'loot');
      if (def.kind === 'equip') G.toast(`${def.name} 획득! (I: 인벤토리)`);
    }
    if (AK.UI) AK.UI.refreshAll();
    G.save(true);
  };

  // ---------------- popups & effects ----------------
  G.popup = function (x, y, text, color, big) {
    G.popups.push({ x, y, text: String(text), color: color || '#fff', t: 0, life: big ? 780 : 660, big: !!big, vy: -26, vx: rand(-5, 5) });
    if (G.popups.length > 12) G.popups.splice(0, G.popups.length - 12);
  };

  // ---------------- player actions ----------------
  function startAction(type, def) {
    const p = G.p;
    const dur = { attack: 0.36, q: 0.62, e: 0.58, r: 0.38, f: 0.22 }[type];
    let combo = 0;
    if (type === 'attack') { combo = (p.comboT > 0) ? (p.combo + 1) % 3 : 0; p.combo = combo; p.comboT = 0.72; }
    p.action = { type, t: 0, dur, hits: new Set(), skill: def || null, dashed: 0, combo };
    p.state = type === 'attack' ? 'attack' : type;
    p.stateT = 0;
    if (type === 'attack') { p.cd.basic = 0.06; }
    if (type === 'q') p.cd.q = AK.SKILLS.q.cd / 1000;
    if (type === 'e') p.cd.e = AK.SKILLS.e.cd / 1000;
    if (type === 'r') { p.cd.r = AK.SKILLS.r.cd / 1000; p.invuln = Math.max(p.invuln, 0.42); }
    if (type === 'f') { p.cd.f = AK.SKILLS.f.cd / 1000; p.guardT = 3.5; p.action = null; Snd.sfx('guard'); G.effects.push({ type: 'guardRing', x: p.x, y: p.y - 20, t: 0, life: 400 }); }
  }
  G.trySkill = function (id) {
    const p = G.p, S = G.S; if (!p || p.dead) return;
    if (p.climb) return;
    if (p.action) return;
    const def = AK.SKILLS[id]; if (!def) return;
    if (p.cd[id] > 0) { G.toast(`${def.name} 쿨타임 ${(p.cd[id]).toFixed(1)}초`); Snd.sfx('error'); return; }
    if (S.mp < def.mp) { G.toast('MP가 부족해요!'); Snd.sfx('error'); return; }
    S.mp -= def.mp;
    if (id === 'basic') { Snd.sfx('slash'); startAction('attack', def); }
    else if (id === 'q') { Snd.sfx('skill_q'); startAction('q', def); G.effects.push({ type: 'qrush', x: p.x, y: p.y - 22, t: 0, life: 460, dir: p.facing }); }
    else if (id === 'e') { Snd.sfx('skill_e'); startAction('e', def); G.effects.push({ type: 'spinRing', x: p.x, y: p.y - 20, t: 0, life: 460, follow: true }); }
    else if (id === 'r') { Snd.sfx('skill_r'); startAction('r', def); }
    else if (id === 'f') { startAction('f', def); }
    if (AK.UI) AK.UI.refreshAll();
  };

  function hitMonster(m, dmg, crit, kbx, kby) {
    m.hp -= dmg; m.hurtT = 0.16;
    m.vx += kbx; if (kby && !m.def.flying) m.vy = Math.min(m.vy, kby);
    G.popup(m.x + rand(-5, 5), m.y - m.def.h - 8, dmg, crit ? '#ffd85a' : '#ffffff', crit);
    G.effects.push({ type: 'hitSpark', x: m.x, y: m.y - m.def.h * 0.6, t: 0, life: 200, crit });
    G.inCombatT = 6;
    G.hitStop = Math.max(G.hitStop, crit ? 0.055 : 0.03);
    if (m.hp <= 0) killMonster(m);
  }

  G.damageMonster = function (m, basePower, opts) {
    opts = opts || {};
    const S = G.S, st = G.calcStats();
    let raw = st.atk * basePower * rand(0.9, 1.12);
    raw = Math.max(1, raw - m.def.def * 0.55);
    // level penalty
    if (S.lv + 4 < m.def.lv) raw *= 0.75;
    let crit = Math.random() * 100 < st.crit + (opts.critBonus || 0);
    if (crit) raw *= 1.75;
    const dmg = Math.max(1, Math.round(raw));
    hitMonster(m, dmg, crit, (opts.kbx !== undefined ? opts.kbx : (G.p.facing * 160)), opts.kby);
    if (dmg > 0) { Snd.sfx(crit ? 'crit' : 'hit'); G.shake = Math.max(G.shake, crit ? 7 : 4); }
    if (m.type === 'slime' && !opts.noStun) m.stateT = Math.max(m.stateT, 0.1);
    return dmg;
  };

  function killMonster(m) {
    if (m.dead) return;
    m.dead = true; m.deadT = 0; m.state = 'dead'; m.hp = 0;
    Snd.sfx('monster_die');
    G.effects.push({ type: 'poof', x: m.x, y: m.y - m.def.h * 0.5, t: 0, life: 420, color: m.type === 'slime' ? '#8fe070' : m.type === 'wolf' ? '#c8d4e8' : '#f0d8a0' });
    m.spw.alive--;
    // drops
    const def = m.def;
    if (def.gold) dropGold(ri(def.gold[0], def.gold[1]), m.x, m.y - 10);
    for (const d of def.drops || []) if (Math.random() < d.p) dropItem(d.id, 1, m.x, m.y - 14);
    // exp & quests
    G.gainExp(def.exp);
    G.onKill(m.type);
    if (m.spw) m.spw.respawn.push(G.time + 7);
    G.inCombatT = 6;
  }
  G.killMonster = killMonster;

  // ---------------- boss ----------------
  function spawnBoss() {
    const M = AK.MAPS.nest, bs = M.bossSpawn; const def = AK.MONSTERS.morgan;
    G.boss = {
      x: bs.x * T + 16, y: bs.y * T + 32, def, hp: def.hp, maxHp: def.hp, phase: 1,
      state: 'intro', stateT: 0, atkCd: 1.2, hitFlash: 0, dead: false, deadT: 0, facing: -1, pattern: 0, cycle: 0,
      telegraphs: [], deadReward: false, attackCd: 0, quakeT: 0, animT: 0,
    };
    G.bossIntro = 2.0; G.bossPending = false;
    G.camPan = { x: G.boss.x - 200, y: clamp(G.boss.y - 260, 0, Math.max(0, G.mh * T - VIEW_H)), t: 0 };
    Snd.stopBgm(); Snd.sfx('roar'); Snd.bgm('boss');
    G.banner('고목의 수호자 모르가', '오래된 고목이 깨어난다…', '#ffb04a');
    G.shake = 8;
  }
  function damageBoss(dmg, crit) {
    const b = G.boss; if (!b || b.dead) return;
    b.hp = Math.max(0, b.hp - dmg); b.hitFlash = 0.15;
    // 빠른 연타 데미지는 하나의 숫자로 합산해 전투 화면을 깔끔하게 유지
    let pp = G.popups.find((q) => q.boss && q.t < 320);
    if (pp) {
      pp.val = (pp.val || 0) + dmg; pp.text = String(pp.val); pp.crit = pp.crit || crit;
      pp.color = pp.crit ? '#ffd85a' : '#ffffff'; pp.big = pp.big || crit; pp.t = 0; pp.life = 780; pp.y = b.y - 132;
    } else {
      G.popup(b.x + rand(-8, 8), b.y - 132, dmg, crit ? '#ffd85a' : '#ffffff', crit);
      pp = G.popups[G.popups.length - 1]; pp.boss = true; pp.val = dmg;
    }
    G.effects.push({ type: 'hitSpark', x: b.x + rand(-20, 20), y: b.y - 90, t: 0, life: 220, crit });
    Snd.sfx(crit ? 'crit' : 'hit'); G.shake = Math.max(G.shake, crit ? 8 : 5); G.inCombatT = 6;
    G.hitStop = Math.max(G.hitStop, crit ? 0.06 : 0.035);
    if (b.phase === 1 && b.hp <= b.maxHp * 0.5) {
      b.phase = 2; b.state = 'roar'; b.stateT = 0; b.telegraphs = [];
      G.shake = 12; G.flash = 0.5; G.flashColor = '#ffb080'; Snd.sfx('roar');
      G.banner('모르가가 분노한다!', '2단계 — 뿌리와 불씨가 폭주한다', '#ff6a4a');
    }
    if (b.hp <= 0 && !b.dead) {
      b.dead = true; b.state = 'dead'; b.stateT = 0; b.telegraphs = [];
      Snd.stopBgm(); Snd.sfx('roar'); G.shake = 14;
    }
  }

  // ---------------- exp / level ----------------
  G.gainExp = function (n) {
    const S = G.S; if (S.lv >= AK.MAX_LEVEL) return;
    S.exp += n; G.popup(G.p.x, G.p.y - 70, `+${n} EXP`, '#b8f0ff');
    while (S.lv < AK.MAX_LEVEL && S.exp >= G.expNext(S.lv)) {
      S.exp -= G.expNext(S.lv); S.lv++; S.statPoints += 3;
      const st = G.calcStats(); S.hp = st.maxHp; S.mp = st.maxMp;
      Snd.sfx('levelup');
      G.banner('LEVEL UP!', `Lv.${S.lv} — 능력치 포인트 +3 (C: 캐릭터 정보)`, '#ffe06a');
      G.effects.push({ type: 'levelup', x: G.p.x, y: G.p.y - 30, t: 0, life: 900 });
      G.log(`레벨 업! Lv.${S.lv}이(가) 되었어요. 능력치 포인트 +3`, 'sys');
    }
    if (S.lv >= AK.MAX_LEVEL) S.exp = 0;
    if (AK.UI) AK.UI.refreshAll();
  };

  // ---------------- quests ----------------
  const PREREQ = {};
  (function buildPrereq() {
    for (const id in AK.QUESTS) {
      const q = AK.QUESTS[id];
      for (const n of q.next || []) { (PREREQ[n] = PREREQ[n] || []).push(id); }
    }
  })();
  AK.QUEST_PREREQ = PREREQ;
  G.questState = function (id) {
    const S = G.S, q = S.quests[id];
    if (q === 'done') return 'done';
    if (q && q.active) return 'active';
    const pre = PREREQ[id] || [];
    if (pre.every((p) => S.quests[p] === 'done')) return 'available';
    return 'locked';
  };
  G.currentChapterFor = function (S) {
    if (!S) return 1;
    if (S.bossDefeated) return 5;
    const done = (id) => S.quests[id] === 'done', act = (id) => S.quests[id] && S.quests[id].active;
    if (done('q14') || act('q16')) return 4;
    if (done('q06') || act('q12') || done('q12') || act('q15')) return 3;
    if (done('q03') || act('q06') || act('q04') || done('q04') || act('q05')) return 2;
    return 1;
  };
  G.currentChapter = function () { return G.currentChapterFor(G.S); };
  G.questProgress = function (id) {
    const S = G.S, q = AK.QUESTS[id], st = S.quests[id]; if (!st || !st.active) return 0;
    if (q.type === 'kill') return Math.min(q.count, st.progress || 0);
    if (q.type === 'collect') return Math.min(q.count, G.countItem(q.target));
    if (q.type === 'deliver') return G.countItem(q.item) > 0 ? q.count : 0;
    if (q.type === 'chest') return S.openedChests[q.target] ? q.count : 0;
    return 1;
  };
  G.questComplete = function (id) {
    const q = AK.QUESTS[id];
    return G.questState(id) === 'active' && G.questProgress(id) >= q.count;
  };
  G.activeQuests = function () {
    const S = G.S; return Object.keys(AK.QUESTS).filter((id) => S.quests[id] && S.quests[id].active);
  };
  G.trackedQuestId = function () {
    const S = G.S; if (!S) return null;
    if (S.trackedQuest && S.quests[S.trackedQuest] && S.quests[S.trackedQuest].active) return S.trackedQuest;
    const act = G.activeQuests(); return act[0] || null;
  };
  G.setTracked = function (id) {
    const S = G.S; if (!S || !AK.QUESTS[id]) return;
    S.trackedQuest = (S.trackedQuest === id) ? null : id;
    if (AK.UI) AK.UI.refreshAll(); G.save(true);
  };
  G.refreshChapter = function (silent) {
    const S = G.S; if (!S) return 1;
    const ch = G.currentChapter();
    if (ch > (S.seenChapter || 1)) {
      S.seenChapter = ch;
      const C = AK.CHAPTERS[ch];
      if (C && !silent) G.banner(C.title, C.sub, ch >= 5 ? '#ffe06a' : '#fff2c8');
      if (ch >= 2 && ch <= 4 && !S.flags['cut_ch' + ch] && AK.CUTSCENES['ch' + ch]) {
        S.flags['cut_ch' + ch] = true; G.pendingCutscene = 'ch' + ch;
      }
      if (AK.UI && AK.UI.refreshAll) AK.UI.refreshAll();
      G.save(true);
    }
    return ch;
  };
  // 퀘스트 목표 가이드(맵·타일) — 미니맵 하이라이트·포탈 방향에 사용
  G.questGuide = function (id) {
    const q = AK.QUESTS[id]; if (!q) return null;
    const giver = AK.NPCS[q.giver];
    if (q.type === 'deliver') { const n = AK.NPCS[q.target]; return n ? { map: n.map, tx: n.x, ty: n.y } : null; }
    const mapId = q.map || (giver ? giver.map : G.mapId);
    let tx = null, ty = null;
    if (q.type === 'talk') { const n = AK.NPCS[q.target]; if (n) { tx = n.x; ty = n.y; } }
    else if (q.type === 'chest') { const c = (AK.MAPS[mapId].chests || []).find((c) => c.id === q.target); if (c) { tx = c.x; ty = c.y; } }
    else if (q.target === 'morgan') { tx = AK.MAPS.nest.bossSpawn.x; ty = AK.MAPS.nest.bossSpawn.y - 1; }
    else {
      const mons = Object.values(AK.MONSTERS).filter((m) => m.id === q.target || (m.drops || []).some((d) => d.id === q.target));
      const sp = (AK.SPAWNERS[mapId] || []).find((s) => mons.some((m) => m.id === s.type));
      if (sp) { tx = Math.round((sp.x0 + sp.x1) / 2); ty = mapId === 'forest' ? 23 : (mapId === 'hill' ? 21 : 14); }
    }
    if (G.questComplete(id) && q.type !== 'talk' && giver) return { map: giver.map, tx: giver.x, ty: giver.y };
    return { map: mapId, tx, ty };
  };
  G.portalTowards = function (targetMap) {
    const order = AK.MAP_ORDER || ['village', 'forest', 'hill', 'nest'];
    const ci = order.indexOf(G.mapId), ti = order.indexOf(targetMap);
    if (ci < 0 || ti < 0 || ci === ti) return null;
    const next = order[ci + (ti > ci ? 1 : -1)];
    return G.portals.find((pt) => pt.to === next) || null;
  };
  G.acceptQuest = function (id) {
    const S = G.S, q = AK.QUESTS[id];
    if (G.questState(id) !== 'available') return false;
    if (q.type === 'talk') {
      S.quests[id] = 'done';
      G.giveQuestReward(id);
      G.log(`퀘스트 수락: 【${q.title}】 — 대화로 바로 완료!`, 'quest');
      Snd.sfx('quest');
    } else {
      S.quests[id] = { active: true, progress: 0 };
      if (q.type === 'deliver') G.addItem(q.item, 1);
      if (q.type === 'chest' && S.openedChests[q.target]) S.quests[id].progress = q.count;
      if (!S.trackedQuest) S.trackedQuest = id;
      G.log(`퀘스트 수락: 【${q.title}】 — ${q.region}에서 목표를 확인하세요!`, 'quest');
      G.chat(`✦ 새 퀘스트: 【${q.title}】 — ${q.story}`, 'quest');
      Snd.sfx('quest');
    }
    G.refreshChapter();
    if (AK.UI) AK.UI.refreshAll(); G.save(true);
    return true;
  };
  G.giveQuestReward = function (id) {
    const S = G.S, q = AK.QUESTS[id], r = q.reward || {};
    if (r.exp) G.gainExp(r.exp);
    if (r.gold) { S.gold += r.gold; G.popup(G.p.x, G.p.y - 90, `+${r.gold}G`, '#ffd84a'); }
    for (const it of r.items || []) { G.addItem(it.id, it.n || 1); G.log(`보상 획득: ${AK.ITEMS[it.id].name}${it.n > 1 ? ' ×' + it.n : ''}`, 'loot'); }
    if (AK.UI) AK.UI.refreshAll();
  };
  G.completeQuest = function (id) {
    const S = G.S, q = AK.QUESTS[id];
    if (!G.questComplete(id)) return false;
    if (q.type === 'collect') G.removeItemById(q.target, q.count);
    if (q.type === 'deliver') G.removeItemById(q.item, 1);
    S.quests[id] = 'done';
    G.giveQuestReward(id);
    Snd.sfx('quest');
    G.log(`퀘스트 완료: 【${q.title}】!`, 'quest');
    G.banner('퀘스트 완료!', q.title, '#ffe06a');
    if (S.trackedQuest === id) { const nextA = G.activeQuests()[0]; S.trackedQuest = nextA || null; }
    G.refreshChapter();
    if (AK.UI) AK.UI.refreshAll(); G.save(true);
    return true;
  };
  G.onChestOpen = function (chestId) {
    const S = G.S;
    for (const id in AK.QUESTS) {
      const q = AK.QUESTS[id], st = S.quests[id];
      if (q.type === 'chest' && q.target === chestId && st && st.active) {
        st.progress = q.count;
        G.log(`[퀘스트] ${q.title}: 보물상자 확인!`, 'quest');
        G.chat(`✦ 【${q.title}】 완료 조건 달성! ${AK.NPCS[q.giver].name}에게 보고하세요.`, 'quest');
      }
    }
  };
  G.onKill = function (type) {
    const S = G.S;
    for (const id in AK.QUESTS) {
      const q = AK.QUESTS[id], st = S.quests[id];
      if (q.type === 'kill' && q.target === type && st && st.active) {
        st.progress = Math.min(q.count, (st.progress || 0) + 1);
        G.log(`[퀘스트] ${q.title}: ${st.progress}/${q.count}`, 'quest');
        if (st.progress >= q.count) G.chat(`✦ 【${q.title}】 완료 조건 달성! ${AK.NPCS[q.giver].name}에게 돌아가세요.`, 'quest');
      }
    }
    if (type === 'morgan') { S.bossDefeated = true; }
  };
  // ---------------- 스토리 컷신 ----------------
  G.playCutscene = function (key, onDone) {
    const lines = AK.CUTSCENES && AK.CUTSCENES[key]; if (!lines || G.cutscene) return false;
    G.cutscene = { key, lines, idx: 0, onDone: onDone || null };
    G.paused = true;
    if (G.p) { G.p.vx = 0; G.p.action = null; }
    if (AK.UI && AK.UI.showCutscene) AK.UI.showCutscene(G.cutscene);
    return true;
  };
  G.advanceCutscene = function () {
    const c = G.cutscene; if (!c) return;
    c.idx++;
    if (c.idx >= c.lines.length) {
      const cb = c.onDone; G.cutscene = null; G.paused = false;
      if (AK.UI && AK.UI.hideCutscene) AK.UI.hideCutscene();
      if (cb) cb();
      if (AK.UI && AK.UI.refreshAll) AK.UI.refreshAll();
      G.save(true);
    } else if (AK.UI && AK.UI.renderCutscene) AK.UI.renderCutscene();
  };
  // ---------------- 빠른 물약 (1/2) ----------------
  G.usePotion = function (kind) {
    const S = G.S; if (!S || !G.p || G.p.dead) return false;
    const st = G.calcStats();
    if (kind === 'mp') {
      if (S.mp >= st.maxMp - 1) { G.toast('MP가 이미 가득해요'); return false; }
      const deficit = st.maxMp - S.mp;
      const id = (deficit > 70 && G.countItem('potion_mp_m') > 0) ? 'potion_mp_m' : (G.countItem('potion_mp_s') > 0 ? 'potion_mp_s' : (G.countItem('potion_mp_m') > 0 ? 'potion_mp_m' : null));
      if (!id) { G.toast('마나 물약이 없어요'); Snd.sfx('error'); return false; }
      const d = AK.ITEMS[id], b = S.mp; S.mp = Math.min(st.maxMp, S.mp + d.mp); G.removeItemById(id, 1);
      G.popup(G.p.x, G.p.y - 70, `+${Math.round(S.mp - b)} MP`, '#8fc8ff'); Snd.sfx('potion');
    } else {
      if (S.hp >= st.maxHp - 1) { G.toast('HP가 이미 가득해요'); return false; }
      const deficit = st.maxHp - S.hp;
      let id = (deficit > 110 && G.countItem('potion_hp_m') > 0) ? 'potion_hp_m' : null;
      if (!id) { if (G.countItem('potion_hp_s') > 0) id = 'potion_hp_s'; else if (G.countItem('potion_hp_m') > 0) id = 'potion_hp_m'; else if (G.countItem('apple') > 0) id = 'apple'; }
      if (!id) { G.toast('회복 아이템이 없어요'); Snd.sfx('error'); return false; }
      const d = AK.ITEMS[id], b = S.hp; S.hp = Math.min(st.maxHp, S.hp + (d.heal || 0)); G.removeItemById(id, 1);
      G.popup(G.p.x, G.p.y - 70, `+${Math.round(S.hp - b)}`, '#8fe87a'); Snd.sfx('potion');
    }
    if (AK.UI) AK.UI.refreshAll(); G.save(true);
    return true;
  };
  // 커스터마이징 즉시 반영
  G.applyLook = function (look) {
    const S = G.S; if (!S) return;
    S.look = Object.assign({}, AK.DEFAULT_LOOK, look || S.look || {});
    G.gear();
    if (AK.UI) AK.UI.refreshAll();
    G.save(true);
  };

  // ---------------- damage to player ----------------
  G.hurtPlayer = function (rawAtk, srcX, power, opts) {
    const p = G.p, S = G.S; if (p.dead || p.invuln > 0) return;
    opts = opts || {};
    const st = G.calcStats();
    let dmg = Math.max(1, Math.round(rawAtk * power * rand(0.9, 1.12) - st.def * 0.55));
    if (p.guardT > 0) {
      dmg = Math.max(1, Math.round(dmg * 0.3));
      S.mp = Math.min(st.maxMp, S.mp + 3);
      Snd.sfx('block');
      G.popup(p.x, p.y - 62, `가드! ${dmg}`, '#9fd4ff');
      G.effects.push({ type: 'guardSpark', x: p.x + p.facing * 16, y: p.y - 20, t: 0, life: 220 });
    } else {
      Snd.sfx('hurt');
      G.popup(p.x, p.y - 62, dmg, '#ff6a5a');
      G.effects.push({ type: 'hitSpark', x: p.x, y: p.y - 30, t: 0, life: 200, red: true });
    }
    S.hp = Math.max(0, S.hp - dmg);
    p.hitFlash = 0.25; p.invuln = 0.9; G.shake = Math.max(G.shake, 6);
    const kdir = srcX !== undefined ? Math.sign(p.x - srcX) || 1 : -p.facing;
    p.vx = kdir * (opts.kb || 210); if (!opts.noAir && p.onGround) p.vy = -180;
    if (!p.action || p.action.type !== 'r') { /* keep action */ }
    G.inCombatT = 6;
    if (S.hp <= 0) { p.dead = true; p.deadT = 0; Snd.sfx('die'); G.log('쓰러졌어요… 초록마을에서 다시 일어나요.', 'warn'); }
    if (AK.UI) AK.UI.refreshAll();
  };

  // ---------------- update ----------------
  G.update = function (dt) {
    if (G.scene !== 'play' || G.paused || !G.S) return;
    if (G.cutscene) return;
    if (G.hitStop > 0) { G.hitStop -= dt; if (AK.UI) AK.UI.tickHud(dt); return; }
    G.dt = dt; G.time += dt; G.S.playtime = Math.floor(G.time);
    if (G.inCombatT > 0) G.inCombatT -= dt;
    const p = G.p, S = G.S, st = G.calcStats();

    // timers
    p.invuln = Math.max(0, p.invuln - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.cd.basic = Math.max(0, p.cd.basic - dt);
    for (const k of ['q', 'e', 'r', 'f']) p.cd[k] = Math.max(0, p.cd[k] - dt);
    if (p.guardT > 0) p.guardT -= dt;
    p.dropTimer = Math.max(0, p.dropTimer - dt);
    p.jumpBuf = Math.max(0, (p.jumpBuf || 0) - dt);
    p.comboT = Math.max(0, (p.comboT || 0) - dt);
    p.coyote = p.onGround ? 0.1 : Math.max(0, (p.coyote || 0) - dt);
    for (const m of G.monsters) { m.hurtT = Math.max(0, m.hurtT - dt); m.attackCd = Math.max(0, m.attackCd - dt); }
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 30);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2.2);

    // passive regen (out of combat)
    if (!p.dead) {
      if (G.inCombatT <= 0) {
        S.hp = Math.min(st.maxHp, S.hp + st.maxHp * 0.02 * dt);
        S.mp = Math.min(st.maxMp, S.mp + (2 + st.maxMp * 0.015) * dt);
      } else {
        S.mp = Math.min(st.maxMp, S.mp + 1.2 * dt);
      }
    }
    if (p.dead) {
      p.deadT += dt;
      if (p.deadT > 1.6) revivePlayer();
      G.updateWorld(dt);
      return;
    }

    // player control
    updatePlayer(dt);
    // monsters / boss / drops / projectiles
    G.updateWorld(dt);
    // camera
    updateCamera(dt);
    // spawner respawn
    for (const sp of G.spawners) {
      while (sp.respawn.length && sp.respawn[0] <= G.time) { sp.respawn.shift(); if (sp.alive < sp.count) spawnMonster(sp); }
    }
    // boss trigger (스토리 컷신 후 등장)
    if (G.mapId === 'nest' && G.bossPending && !G.boss && !S.bossDefeated && p.x > AK.MAPS.nest.bossTriggerX * T) {
      if (!S.flags.cut_boss) { S.flags.cut_boss = true; G.playCutscene('boss', () => { if (G.mapId === 'nest' && !G.boss && !G.S.bossDefeated) spawnBoss(); }); return; }
      spawnBoss();
    }
    // 대기 중인 스토리 컷신
    if (G.pendingCutscene && !G.cutscene) { const key = G.pendingCutscene; G.pendingCutscene = null; if (G.playCutscene(key)) return; }

    // autosave
    if (G.time - G.lastSave > 8) { G.lastSave = G.time; G.save(true); }
    if (AK.UI) AK.UI.tickHud(dt);
  };

  function revivePlayer() {
    const S = G.S; const st = G.calcStats();
    S.hp = st.maxHp; S.mp = st.maxMp;
    G.loadMap('village', AK.MAPS.village.spawn.x, AK.MAPS.village.spawn.y);
    G.p.dead = false; G.p.deadT = 0; G.p.invuln = 1.2;
    Snd.bgm('village');
    G.banner('초록마을', '다시 일어섰어요!');
    if (AK.UI) AK.UI.refreshAll();
  }

  function updatePlayer(dt) {
    const p = G.p, S = G.S, st = G.calcStats();
    // action handling
    if (p.action) {
      const a = p.action; a.t += dt;
      const facing = p.facing;
      const hitRect = (x0, x1, y0, y1) => {
        const bx0 = facing > 0 ? p.x + x0 : p.x - x1, bx1 = facing > 0 ? p.x + x1 : p.x - x0;
        const by0 = p.y + y0, by1 = p.y + y1;
        for (const m of G.monsters) {
          if (m.dead) continue;
          const mw = m.def.w, mh = m.def.h;
          if (bx1 >= m.x - mw / 2 && bx0 <= m.x + mw / 2 && by1 >= m.y - mh && by0 <= m.y) return m;
        }
        return null;
      };
      const hitAllAround = (x0, x1, y0, y1) => {
        const list = [];
        const bx0 = facing > 0 ? p.x + x0 : p.x - x1, bx1 = facing > 0 ? p.x + x1 : p.x - x0;
        for (const m of G.monsters) {
          if (m.dead) continue;
          const mw = m.def.w, mh = m.def.h;
          if (bx1 >= m.x - mw / 2 && bx0 <= m.x + mw / 2 && (p.y + y1) >= m.y - mh && (p.y + y0) <= m.y) list.push(m);
        }
        return list;
      };
      const bossInRect = (x0, x1, y0, y1) => {
        const b = G.boss; if (!b || b.dead) return false;
        const bx0 = facing > 0 ? p.x + x0 : p.x - x1, bx1 = facing > 0 ? p.x + x1 : p.x - x0;
        return bx1 >= b.x - 62 && bx0 <= b.x + 62 && (p.y + y1) >= b.y - 150 && (p.y + y0) <= b.y;
      };
      const doHit = (key, power, opts) => {
        if (a.hits.has(key)) return;
        const list = [];
        const r = opts.rect;
        const ms = opts.aoe ? hitAllAround(r[0], r[1], r[2], r[3]) : [hitRect(r[0], r[1], r[2], r[3])].filter(Boolean);
        for (const m of ms) {
          if (a.hits.has(key + m.id)) continue;
          a.hits.add(key + m.id);
          G.damageMonster(m, power, { critical: opts.crit, kbx: opts.kb * facing, kby: opts.kby });
        }
        if (bossInRect(r[0], r[1], r[2], r[3]) && (!opts.single || !G.boss._hitKey || G.boss._hitKey !== key + a.hitTag)) {
          if (!a.hits.has(key + 'boss')) {
            a.hits.add(key + 'boss');
            const bst = G.calcStats();
            let raw = bst.atk * power * rand(0.9, 1.12) - G.boss.def.def * 0.55; raw = Math.max(1, raw);
            const crit = Math.random() * 100 < bst.crit + (opts.crit || 0);
            damageBoss(Math.round(raw * (crit ? 1.75 : 1)), crit);
          }
        }
      };
      if (a.type === 'attack') {
        // active 0.06~0.20
        if (a.t >= 0.06 && a.t <= 0.2) doHit('a', 1.0 + (a.combo === 2 ? 0.3 : 0), { rect: [6, 56, -58, -6], kb: 130 });
        if (!a.fxDone && a.t >= 0.05) { a.fxDone = true; G.effects.push({ type: 'slashArc', x: p.x + p.facing * 30, y: p.y - 22, t: 0, life: 130, dir: p.facing, i: a.combo === 2 ? 1 : 0 }); }
        p.vx = p.vx * 0.8;
      } else if (a.type === 'q') {
        const wins = [[0.08, 0.16], [0.24, 0.32], [0.40, 0.48]];
        wins.forEach((w, i) => { if (a.t >= w[0] && a.t <= w[1]) { p.vx = p.facing * 60; doHit('q' + i, 0.82, { rect: [4, 62, -60, -6], kb: 100, crit: 0 }); G.effects.push({ type: 'slashArc', x: p.x + p.facing * 34, y: p.y - 24, t: 0, life: 150, dir: p.facing, i }); } });
        if (a.t > 0.5) p.vx *= 0.7;
      } else if (a.type === 'e') {
        if (a.t >= 0.14 && a.t <= 0.30) {
          if (!a.hits.has('e')) {
            a.hits.add('e');
            for (const m of hitAllAround(-74, 74, -70, 4)) {
              if (a.hits.has('e' + m.id)) continue; a.hits.add('e' + m.id);
              G.damageMonster(m, 1.5, { kbx: (Math.sign(m.x - p.x) || 1) * 300, kby: -220 });
            }
            if (bossInRect(-84, 84, -80, 6) && !a.hits.has('eboss')) { a.hits.add('eboss'); const bst = G.calcStats(); let raw = Math.max(1, bst.atk * 1.5 * rand(0.9, 1.1) - G.boss.def.def * 0.55); const crit = Math.random() * 100 < bst.crit; damageBoss(Math.round(raw * (crit ? 1.75 : 1)), crit); }
            G.effects.push({ type: 'spinBurst', x: p.x, y: p.y - 20, t: 0, life: 300 });
            G.shake = Math.max(G.shake, 6);
          }
        }
        p.vx *= 0.75;
      } else if (a.type === 'r') {
        if (a.t <= 0.30) {
          p.vx = p.facing * 540; p.vy = 0; p.invuln = Math.max(p.invuln, 0.05);
          G.effects.push({ type: 'dashGhost', x: p.x, y: p.y, t: 0, life: 220, facing: p.facing });
          if (!a.fxDone) { a.fxDone = true; G.effects.push({ type: 'slashArc', x: p.x + p.facing * 26, y: p.y - 22, t: 0, life: 140, dir: p.facing, i: 1 }); }
          doHit('r', 1.8, { rect: [-12, 50, -58, -4], kb: 260, kby: -160 });
        } else { p.vx *= 0.72; }
      }
      if (a.t >= a.dur) { p.action = null; p.state = 'idle'; }
    }

    // climb logic & movement
    if (!p.action) {
      const climb = updateClimb(dt, st);
      if (!climb) {
        // horizontal
        const k = G.keys;
        let dir = 0;
        if (k.left && !k.right) dir = -1; else if (k.right && !k.left) dir = 1;
        if (dir !== 0) p.facing = dir;
        const run = k.run ? 1 : 0;
        const maxSp = (run ? RUN_SPEED : WALK_SPEED) * (st.speed / 175) * (p.guardT > 0 ? 0.55 : 1) * (p.action ? 0 : 1);
        const target = dir * maxSp;
        if (dir !== 0) p.vx += clamp(target - p.vx, -ACCEL * dt, ACCEL * dt);
        else p.vx += clamp(0 - p.vx, -DECEL * dt, DECEL * dt);
        if (Math.abs(p.vx) < 3) p.vx = 0;
        // jump (코요테 타임 + 점프 버퍼링)
        if (G.jumpQueued) { G.jumpQueued = false; p.jumpBuf = 0.13; }
        if (p.jumpBuf > 0 && (p.onGround || p.coyote > 0)) {
          if (G.keys.down && p.onPlat && p.onGround) { p.dropTimer = 0.22; p.vy = 40; p.onGround = false; p.y += 2; }
          else { p.vy = -JUMP_V; p.onGround = false; p.onPlat = false; p.coyote = 0; p.jumpBuf = 0; Snd.sfx('jump'); G.effects.push({ type: 'jumpDust', x: p.x, y: p.y, t: 0, life: 240 }); }
        }
        // gravity
        p.vy = Math.min(MAX_FALL, p.vy + GRAV * dt);
        moveBody(p, dt, st);
      }
    } else {
      // during action still apply small gravity/ground
      if (p.action.type !== 'r') { p.vy = Math.min(MAX_FALL, p.vy + GRAV * dt); moveBody(p, dt, st); }
      else { moveBodyDash(p, dt); }
    }

    // idle sit
    G.idleT = (Math.abs(p.vx) < 1 && !p.action && !p.climb && p.onGround) ? G.idleT + dt : 0;

    // drop through one-way handled in move; state anim
    if (!p.action) {
      if (p.climb) p.state = 'climb';
      else if (!p.onGround) p.state = p.vy < 0 ? 'jump' : 'fall';
      else if (Math.abs(p.vx) > 205) p.state = 'run';
      else if (Math.abs(p.vx) > 12) p.state = 'walk';
      else p.state = (G.idleT > 10) ? 'sit' : 'idle';
    }
    p.animT += dt;
    // portal/npc hints (rendered on canvas); interaction via W handled in main
    S.x = p.x; S.y = p.y; S.facing = p.facing;
  }

  function updateClimb(dt, st) {
    const p = G.p, k = G.keys;
    // start climbing?
    if (!p.climb) {
      const cx = Math.floor(p.x / T), cyMid = Math.floor((p.y - 22) / T);
      const chMid = G.tileAt(cx, cyMid);
      const chBelow = G.tileAt(cx, Math.floor((p.y + 4) / T));
      const wantUp = k.up, wantDown = k.down && !p.onGround;
      if ((wantUp && isClimb(chMid)) || (wantUp && isClimb(chBelow) && p.onGround) || (wantDown && isClimb(chBelow) && p.onGround)) {
        p.climb = { col: cx, top: null, bottom: null };
        p.vx = 0; p.vy = 0; p.action = null;
        p.x = cx * T + 16;
        return true;
      }
      return false;
    }
    // continuing climb
    const c = p.climb;
    const col = c.col;
    // compute contiguous range
    let top = Math.floor((p.y - 1) / T), bot = top;
    while (isClimb(G.tileAt(col, top - 1))) top--;
    while (isClimb(G.tileAt(col, bot + 1))) bot++;
    c.top = top; c.bottom = bot;
    // move
    let dy = 0;
    if (k.up) dy -= CLIMB_SPEED * dt; else if (k.down) dy += CLIMB_SPEED * dt;
    p.y += dy; p.vy = 0; p.vx = 0;
    // clamp within [top*T, bottom*T+T]
    const minY = top * T;  // feet at top of topmost climb tile
    const maxY = bot * T + T; // feet at bottom of lowest tile
    if (p.y <= minY) {
      p.y = minY;
      if (k.up) {
        // try climb over: platform/solid above?
        const above = G.tileAt(col, top - 1);
        if (above === '-' || isSolid(above)) { p.y = (top - 1) * T; p.climb = null; p.onGround = true; p.vy = 0; return true; }
        // also allow hopping onto adjacent solid if very close? no
      }
      if (k.down) p.y += 2;
    }
    if (p.y >= maxY) {
      p.y = maxY;
      const below = G.tileAt(col, bot + 1);
      if (k.down && (isSolid(below) || isPlat(below) || below === '.')) {
        // touch ground: check actual floor
        const fy = surfaceYAt(col, bot + 1);
        if (fy - p.y <= 4) { p.y = fy; p.climb = null; p.onGround = true; return true; }
        if (below === '.' && fy - p.y > 40) { p.climb = null; p.onGround = false; return false; }
      }
      if (k.up) p.y -= 2;
    }
    // jump off
    if (G.jumpQueued) {
      G.jumpQueued = false;
      const dir = k.left ? -1 : k.right ? 1 : p.facing;
      p.facing = dir; p.climb = null; p.vy = -JUMP_V * 0.82; p.vx = dir * WALK_SPEED * 1.05; p.onGround = false;
      Snd.sfx('jump'); return false;
    }
    // leave with left/right (hold opposite)
    if ((k.left && p.facing > 0) || (k.right && p.facing < 0)) { p.climb = null; p.onGround = false; }
    if (k.left && !k.right) p.facing = -1; if (k.right && !k.left) p.facing = 1;
    return true;
  }

  function collideX(b, dt) {
    const nx = b.x + b.vx * dt;
    const hw = 11, hh = 50;
    const dir = Math.sign(b.vx);
    if (dir !== 0) {
      const edgeX = nx + dir * hw;
      const tx = Math.floor(edgeX / T);
      const ty0 = Math.floor((b.y - hh + 2) / T), ty1 = Math.floor((b.y - 2) / T);
      for (let ty = ty0; ty <= ty1; ty++) {
        if (isSolid(G.tileAt(tx, ty))) {
          b.x = dir > 0 ? tx * T - hw - 0.01 : (tx + 1) * T + hw + 0.01;
          b.vx = 0; return true;
        }
      }
    }
    b.x = nx; return false;
  }
  function collideY(b, dt, opts) {
    const hw = 11, hh = 50;
    const prevY = b.y;
    let ny = b.y + b.vy * dt;
    // solids
    const tx0 = Math.floor((b.x - hw + 1) / T), tx1 = Math.floor((b.x + hw - 1) / T);
    if (b.vy >= 0) {
      const ty = Math.floor(ny / T);
      for (let tx = tx0; tx <= tx1; tx++) {
        if (isSolid(G.tileAt(tx, ty))) { ny = ty * T; b.vy = 0; if (opts) { opts.onGround = true; opts.onPlat = false; } return ny; }
      }
      // one-way platforms
      if (!(opts && opts.ignorePlat)) {
        const tyP = Math.floor(ny / T);
        for (let tx = tx0; tx <= tx1; tx++) {
          if (isPlat(G.tileAt(tx, tyP)) && prevY <= tyP * T + 6) { ny = tyP * T; b.vy = 0; if (opts) { opts.onGround = true; opts.onPlat = true; } return ny; }
        }
      }
    } else {
      const ty = Math.floor((ny - hh) / T);
      for (let tx = tx0; tx <= tx1; tx++) {
        if (isSolid(G.tileAt(tx, ty))) { ny = (ty + 1) * T + hh; b.vy = 0; return ny; }
      }
    }
    return ny;
  }
  function moveBody(p, dt, st) {
    collideX(p, dt);
    const wasGround = p.onGround, fallV = p.vy;
    p.onGround = false; p.onPlat = false;
    p.y = collideY(p, dt, { ignorePlat: p.dropTimer > 0, onGround: false });
    // note: collideY sets opts flags; do manual
    // recompute ground state
    if (p.vy === 0) {
      const tyBelow = Math.floor((p.y + 1) / T);
      const tx0 = Math.floor((p.x - 10) / T), tx1 = Math.floor((p.x + 10) / T);
      for (let tx = tx0; tx <= tx1; tx++) {
        const ch = G.tileAt(tx, tyBelow);
        if (isSolid(ch)) { p.onGround = true; p.onPlat = false; break; }
        if (isPlat(ch) && !(p.dropTimer > 0) && Math.abs(tyBelow * T - p.y) < 1.5) { p.onGround = true; p.onPlat = true; }
      }
    }
    if (p.onGround && !wasGround && fallV > 260) { Snd.sfx('land'); G.effects.push({ type: 'landDust', x: p.x, y: p.y, t: 0, life: 240 }); if (fallV > 520) G.shake = Math.max(G.shake, 3); }
    // fall out of world safety
    if (p.y > G.mh * T + 60) { p.y = G.mh * T - 32; p.vy = 0; p.x = G.S.x; }
  }
  function moveBodyDash(p, dt) {
    // dash: ignore normal collisions? still collide with solids
    collideX(p, dt);
    p.y = collideY(p, dt, {});
    if (p.vy === 0) p.onGround = true;
    else p.onGround = false;
  }

  // ---------------- camera ----------------
  function updateCamera(dt) {
    let targetX;
    if (G.boss && !G.boss.dead) {
      // 보스전: 플레이어와 보스가 함께 보이도록 중간 지점을 프레이밍
      const mid = G.p.x * 0.64 + G.boss.x * 0.36;
      targetX = clamp(mid - VIEW_W / 2, 0, Math.max(0, G.mw * T - VIEW_W));
    } else targetX = clamp(G.p.x - VIEW_W / 2 + G.p.facing * 36, 0, Math.max(0, G.mw * T - VIEW_W));
    const targetY = clamp(G.p.y - VIEW_H * 0.64, 0, Math.max(0, G.mh * T - VIEW_H));
    if (G.bossIntro > 0) {
      G.bossIntro -= dt;
      const bx = G.boss ? G.boss.x - VIEW_W / 2 + 70 : targetX;
      const by = G.boss ? clamp(G.boss.y - VIEW_H * 0.72, 0, Math.max(0, G.mh * T - VIEW_H)) : targetY;
      G.cam.x += (clamp(bx, 0, Math.max(0, G.mw * T - VIEW_W)) - G.cam.x) * 0.08;
      G.cam.y += (by - G.cam.y) * 0.08;
      return;
    }
    G.cam.x += (targetX - G.cam.x) * Math.min(1, dt * 9);
    G.cam.y += (targetY - G.cam.y) * Math.min(1, dt * 7);
  }

  // ---------------- world update ----------------
  G.updateWorld = function (dt) {
    const p = G.p, S = G.S, st = G.calcStats();
    // monsters
    for (const m of G.monsters) {
      if (m.dead) { m.deadT += dt; continue; }
      updateMonster(m, dt, st);
    }
    G.monsters = G.monsters.filter((m) => !(m.dead && m.deadT > 0.7));
    // boss
    if (G.boss) updateBoss(dt, st);
    // projectiles
    for (const pr of G.projectiles) {
      pr.t += dt;
      pr.x += pr.vx * dt; pr.y += pr.vy * dt;
      if (pr.kind === 'shock') {
        if (Math.abs(pr.x - p.x) < 26 && Math.abs((p.y - 20) - (pr.y - 20)) < 34) { G.hurtPlayer(pr.atk, pr.x, pr.power, { kb: 260 }); pr.dead = true; }
      } else {
        if (Math.abs(pr.x - p.x) < 22 && Math.abs((pr.y) - (p.y - 28)) < 32) { G.hurtPlayer(pr.atk, pr.x - pr.vx, pr.power); pr.dead = true; }
      }
      const tx = Math.floor(pr.x / T), ty = Math.floor((pr.y - (pr.kind === 'shock' ? 8 : 0)) / T);
      if (isSolid(G.tileAt(tx, ty)) || pr.t > (pr.life || 4)) { pr.dead = true; G.effects.push({ type: 'poof', x: pr.x, y: pr.y, t: 0, life: 220, color: pr.color || '#d8f0a0' }); }
    }
    G.projectiles = G.projectiles.filter((pr) => !pr.dead);
    // drops
    for (const d of G.drops) {
      if (d.picked) continue;
      d.t += dt; d.life -= dt;
      if (!d.landed) {
        d.vy += GRAV * 0.7 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vx *= 0.97;
        // land on solid/platform
        const tx = Math.floor(d.x / T), ty = Math.floor(d.y / T);
        if (isSolid(G.tileAt(tx, ty)) || isPlat(G.tileAt(tx, ty))) { d.y = ty * T; d.landed = true; d.vy = 0; }
        if (d.y > G.mh * T - 10) { d.y = (G.mh - 1) * T; d.landed = true; }
      }
    }
    G.drops = G.drops.filter((d) => !d.picked && d.life > 0);
    // effects & popups (life는 ms 단위 — dt(초)를 ms로 환산해 누적)
    for (const e of G.effects) e.t += dt * 1000;
    G.effects = G.effects.filter((e) => e.t < e.life);
    for (const pp of G.popups) { pp.t += dt * 1000; pp.y += pp.vy * dt; pp.x += pp.vx * dt; pp.vy += 30 * dt; }
    G.popups = G.popups.filter((pp) => pp.t < pp.life);
    // chests proximity etc nothing
  };

  function monsterGroundY(m, fromRow) { return surfaceYAt(Math.floor(m.x / T), fromRow || 0); }
  function updateMonster(m, dt, st) {
    const p = G.p, def = m.def; const t = G.time;
    m.aiT += dt; m.stateT += dt;
    const dx = p.x - m.x, dy = p.y - m.y;
    const dist = Math.hypot(dx, dy);
    if (m.hurtT > 0 && m.state !== 'charge') { /* keep */ }
    // aggro
    m.aggro = !p.dead && dist < (def.ai === 'charge' ? 200 : def.ai === 'ranged' ? 250 : def.ai === 'flyer' ? 190 : 150) && ((def.flying) ? true : Math.abs(dy) < 110);
    // gravity
    if (!def.flying) { m.vy = Math.min(MAX_FALL, m.vy + GRAV * dt); }

    const turn = () => { m.dir *= -1; };
    const canMove = (dir) => {
      const nx = m.x + dir * 14;
      const tx = Math.floor((nx + dir * (def.w / 2)) / T);
      const ty = Math.floor((m.y - 4) / T);
      if (isSolid(G.tileAt(tx, ty))) return false;
      // edge check (only when on ground)
      if (m.onGround) {
        const ahead = Math.floor((m.x + dir * (def.w / 2 + 10)) / T);
        const below = G.tileAt(ahead, Math.floor((m.y + 6) / T));
        if (!isSolid(below) && !isPlat(below)) return false;
      }
      return true;
    };
    switch (def.ai) {
      case 'hop': {
        if (m.onGround) {
          m.vx *= 0.7;
          if (m.aiT > (m.aggro ? 0.75 : 1.4)) {
            m.aiT = 0;
            if (m.aggro) m.dir = Math.sign(dx) || 1;
            m.vy = -270; m.vx = m.dir * (m.aggro ? 105 : 55); m.onGround = false; m.state = 'move';
          } else m.state = 'idle';
        }
        break;
      }
      case 'patrol': {
        m.state = 'move';
        if (m.aggro) m.dir = Math.abs(dx) > 6 ? Math.sign(dx) : m.dir;
        if (m.x < m.patrolMin) m.dir = 1; if (m.x > m.patrolMax) m.dir = -1;
        if (!m.aggro && m.aiT > 1.6) { m.aiT = 0; if (Math.random() < 0.35) turn(); }
        if (canMove(m.dir)) m.vx = m.dir * (m.aggro ? def.speed * 1.3 : def.speed); else { m.vx = 0; if (Math.random() < 0.5) turn(); }
        break;
      }
      case 'ranged': {
        m.vx = 0; m.state = 'idle';
        if (m.aggro && m.aiT > 2.4) {
          m.aiT = 0; m.state = 'attack'; m.stateT = 0;
          m.dir = Math.sign(dx) || 1;
          const aim = Math.atan2((p.y - 28) - (m.y - 24), p.x - m.x);
          G.projectiles.push({ kind: 'spore', x: m.x + m.dir * 14, y: m.y - 26, vx: Math.cos(aim) * 165, vy: Math.sin(aim) * 165, atk: def.atk, power: 0.95, color: '#e8ff8a', life: 4, t: 0 });
          Snd.sfx('shoot');
        }
        break;
      }
      case 'charge': {
        if (m.state === 'charge') {
          m.vx = m.dir * 330; m.stateT += 0;
          if (m.stateT > 0.55 || !canMove(m.dir)) { m.state = 'idle'; m.stateT = 0; m.aiT = 0; m.cd = 1.3; m.vx = 0; }
        } else if (m.state === 'windup') {
          m.vx = 0; m.dir = Math.sign(dx) || m.dir;
          if (m.stateT > 0.42) { m.state = 'charge'; m.stateT = 0; Snd.sfx('charge'); }
        } else {
          m.cd = Math.max(0, m.cd - dt);
          if (m.aggro && m.cd <= 0 && Math.abs(dy) < 70 && dist < 210) { m.state = 'windup'; m.stateT = 0; }
          else {
            m.state = 'move';
            if (m.aggro) m.dir = Math.sign(dx) || m.dir;
            if (m.x < m.patrolMin) m.dir = 1; if (m.x > m.patrolMax) m.dir = -1;
            if (m.aggro && Math.abs(dx) < 46) m.vx = 0;
            else if (canMove(m.dir)) m.vx = m.dir * def.speed * 1.2; else { m.vx = 0; turn(); }
          }
        }
        break;
      }
      case 'roll': {
        m.cd = Math.max(0, m.cd - dt);
        if (m.state === 'charge') {
          m.vx = m.dir * 200; m.stateT += 0;
          if (m.stateT > 1.4) { m.state = 'idle'; m.stateT = 0; m.cd = 1.0; }
          if (!canMove(m.dir)) { turn(); }
        } else {
          if (m.aggro && m.cd <= 0 && Math.abs(dy) < 60) { m.state = 'charge'; m.stateT = 0; m.dir = Math.sign(dx) || m.dir; Snd.sfx('charge'); }
          else {
            m.state = 'move';
            if (m.aggro) m.dir = Math.sign(dx) || m.dir;
            if (m.x < m.patrolMin) m.dir = 1; if (m.x > m.patrolMax) m.dir = -1;
            if (canMove(m.dir)) m.vx = m.dir * def.speed; else { m.vx = 0; turn(); }
          }
        }
        break;
      }
      case 'slam': {
        m.cd = Math.max(0, m.cd - dt);
        if (m.state === 'windup') {
          m.vx = 0;
          if (m.stateT >= 0.65) {
            m.state = 'attack'; m.stateT = 0;
            Snd.sfx('slam'); G.shake = Math.max(G.shake, 7);
            const hx = m.x + m.dir * 42;
            G.effects.push({ type: 'quakeRing', x: hx, y: m.y, t: 0, life: 400, r: 82 });
            if (Math.abs(p.x - hx) < 82 && Math.abs((p.y) - m.y) < 70) G.hurtPlayer(def.atk, m.x, 1.5, { kb: 280 });
            m.cd = 2.4;
          }
        } else if (m.state === 'attack') {
          m.vx = 0; if (m.stateT > 0.4) { m.state = 'idle'; m.stateT = 0; }
        } else {
          if (m.aggro && dist < 74 && m.cd <= 0 && Math.abs(dy) < 60) { m.state = 'windup'; m.stateT = 0; m.dir = Math.sign(dx) || m.dir; }
          else if (m.aggro && dist < 260 && Math.abs(dy) < 90) {
            m.state = 'move'; m.dir = Math.sign(dx) || m.dir;
            if (Math.abs(dx) > 56 && canMove(m.dir)) m.vx = m.dir * def.speed; else m.vx = 0;
          } else { m.state = 'idle'; m.vx *= 0.7; }
        }
        break;
      }
      case 'flyer': {
        m.state = 'move';
        m.vy = 0;
        const homeX = m.homeX, tgtY = m.homeY;
        if (m.aggro) {
          const ang = Math.atan2((p.y - 34) - m.y, p.x - m.x);
          m.vx = Math.cos(ang) * 95; m.vy = Math.sin(ang) * 95;
          if (m.vx > 0) m.dir = 1; else m.dir = -1;
        } else {
          m.vx = Math.cos(m.aiT * 0.7) * 50 + (homeX - m.x) * 0.3;
          m.vy = Math.sin(m.aiT * 1.3) * 26 + (tgtY - m.y) * 0.4;
          if (m.vx > 0) m.dir = 1; else m.dir = -1;
        }
        break;
      }
    }
    // integrate
    if (!def.flying) {
      collideX(m, dt);
      m.onGround = false;
      m.y = collideY(m, dt, {});
      if (m.vy === 0) {
        const tyBelow = Math.floor((m.y + 1) / T);
        const tx0 = Math.floor((m.x - def.w / 2 + 2) / T), tx1 = Math.floor((m.x + def.w / 2 - 2) / T);
        for (let tx = tx0; tx <= tx1; tx++) {
          const ch = G.tileAt(tx, tyBelow);
          if (isSolid(ch) || (isPlat(ch) && Math.abs(tyBelow * T - m.y) < 1.5)) { m.onGround = true; break; }
        }
      }
    } else {
      m.x += m.vx * dt; m.y += m.vy * dt;
      m.x = clamp(m.x, def.w, G.mw * T - def.w); m.y = clamp(m.y, 40, G.mh * T - 40);
    }
    m.x = clamp(m.x, 12, G.mw * T - 12);
    // contact damage
    const overlap = Math.abs(p.x - m.x) < (def.w / 2 + 14) && (p.y - 46) < m.y && p.y > (m.y - def.h);
    if (overlap && m.attackCd <= 0 && !p.dead) {
      let pw = 1.0;
      if (m.state === 'charge') pw = def.ai === 'charge' ? 1.25 : 1.1;
      else if (def.ai === 'slam' || def.ai === 'roll') pw = 1.0;
      G.hurtPlayer(def.atk, m.x, pw);
      m.attackCd = 1.0;
    }
  }

  // ---------------- boss update ----------------
  function updateBoss(dt, st) {
    const b = G.boss, p = G.p, S = G.S; const def = b.def;
    b.hitFlash = Math.max(0, b.hitFlash - dt);
    b.stateT += dt; b.animT += dt;
    if (b.state === 'intro') {
      if (b.stateT > 1.8) { b.state = 'idle'; b.stateT = 0; b.atkCd = 0.8; }
      return;
    }
    if (b.state === 'dead') {
      b.deadT += dt;
      if (b.deadT > 1.1 && !b.deadReward) {
        b.deadReward = true;
        // rewards
        dropItem('morgan_blade', 1, b.x - 40, b.y - 40);
        dropItem('guardian_top', 1, b.x + 10, b.y - 40);
        dropItem('morgan_leaf', 2, b.x + 50, b.y - 40);
        dropItem('enhance_shard', 3, b.x - 10, b.y - 30);
        dropItem('potion_hp_m', 2, b.x + 80, b.y - 30);
        dropGold(1500, b.x, b.y - 60);
        S.bossDefeated = true;
        G.gainExp(def.exp);
        G.onKill('morgan');
        G.banner('토벌 완료!', '고목의 수호자 모르가를 잠재웠다!', '#ffe06a');
        G.log('모르가가 쓰러졌다! 전리품이 바닥에 떨어졌어요 (Z: 줍기)', 'quest');
        Snd.bgm('nest');
        if (!S.flags.cut_epi) { S.flags.cut_epi = true; G.pendingCutscene = 'epilogue'; }
        G.refreshChapter(true);
        G.save(true);
      }
      if (b.deadT > 2.2) { G.boss = null; }
      return;
    }
    if (b.state === 'roar') {
      if (b.stateT > 1.0) { b.state = 'idle'; b.stateT = 0; b.atkCd = 0.5; }
      return;
    }
    // moving telegraph timers
    for (const tg of b.telegraphs) tg.t += dt;
    const activeTg = b.telegraphs.filter((tg) => tg.t < tg.warn);
    const strikeTgs = b.telegraphs.filter((tg) => tg.t >= tg.warn && !tg.done);
    for (const tg of strikeTgs) {
      tg.done = true;
      if (tg.kind === 'circle') {
        G.effects.push({ type: 'quakeRing', x: tg.x, y: tg.y, t: 0, life: 380, r: tg.r, color: '#ffb04a' });
        if (Math.abs(p.x - tg.x) < tg.r && Math.abs(p.y - tg.y) < tg.r * 0.9) G.hurtPlayer(def.atk, tg.x, tg.power || 1.5, { kb: 300 });
      } else if (tg.kind === 'rect') {
        G.effects.push({ type: 'sweepFx', x: tg.x, y: tg.y, w: tg.w, h: tg.h, dir: tg.dir, t: 0, life: 320 });
        const bx0 = tg.dir > 0 ? tg.x : tg.x - tg.w, bx1 = tg.dir > 0 ? tg.x + tg.w : tg.x;
        if (p.x + 12 > bx0 && p.x - 12 < bx1 && p.y > tg.y && p.y - 50 < tg.y + tg.h) G.hurtPlayer(def.atk, b.x, tg.power || 1.4, { kb: 340 });
      } else if (tg.kind === 'quake') {
        G.projectiles.push({ kind: 'shock', x: tg.x - 40, y: p.y > b.y ? b.y : tg.y, vx: -250, vy: 0, atk: def.atk, power: 1.2, life: 2.4, t: 0, color: '#ffb04a' });
        G.projectiles.push({ kind: 'shock', x: tg.x + 40, y: p.y > b.y ? b.y : tg.y, vx: 250, vy: 0, atk: def.atk, power: 1.2, life: 2.4, t: 0, color: '#ffb04a' });
        Snd.sfx('slam'); G.shake = Math.max(G.shake, 10);
      }
    }
    b.telegraphs = b.telegraphs.filter((tg) => tg.t < tg.warn + 0.5);
    if (b.state === 'windup' || b.state === 'volley') {
      if (b.stateT > (b.state === 'volley' ? 1.15 : 1.0)) { b.state = 'recover'; b.stateT = 0; }
      return;
    }
    if (b.state === 'recover') {
      if (b.stateT > 0.45) { b.state = 'idle'; b.stateT = 0; b.atkCd = b.phase >= 2 ? 1.25 : 1.9; }
      return;
    }
    // idle: face player, countdown
    b.facing = p.x < b.x ? -1 : 1;
    b.atkCd -= dt;
    if (b.atkCd <= 0 && !p.dead) {
      const cyc1 = ['slam', 'sweep', 'volley'];
      const cyc2 = ['quake', 'slam', 'sweep', 'volley', 'quake', 'slam'];
      const cyc = b.phase >= 2 ? cyc2 : cyc1;
      const atk = cyc[b.cycle++ % cyc.length];
      if (atk === 'slam') {
        const tx = clamp(p.x, 6 * T, 44 * T);
        b.telegraphs.push({ kind: 'circle', x: tx, y: surfaceYAt(Math.floor(tx / T), 12), r: 74, t: 0, warn: 0.95, power: 1.5 });
        b.state = 'windup'; b.stateT = 0; Snd.sfx('charge');
      } else if (atk === 'volley') {
        const xs = [p.x, p.x - 95, p.x + 95].map((x) => clamp(x, 6 * T, 44 * T));
        for (const tx of xs) b.telegraphs.push({ kind: 'circle', x: tx, y: surfaceYAt(Math.floor(tx / T), 12), r: 56, t: 0, warn: 1.1, power: 1.35 });
        b.state = 'volley'; b.stateT = 0; Snd.sfx('shoot');
      } else if (atk === 'sweep') {
        const dir = b.facing;
        const sx = b.x + dir * 30;
        const gy = surfaceYAt(Math.floor(b.x / T), 12);
        b.telegraphs.push({ kind: 'rect', x: dir > 0 ? sx : sx, y: gy - 92, w: 236, h: 96, dir, t: 0, warn: 0.85, power: 1.45 });
        b.state = 'windup'; b.stateT = 0; Snd.sfx('charge');
      } else if (atk === 'quake') {
        const gy = surfaceYAt(Math.floor(b.x / T), 12);
        b.telegraphs.push({ kind: 'quake', x: b.x, y: gy - 30, t: 0, warn: 0.9 });
        b.state = 'windup'; b.stateT = 0; Snd.sfx('charge');
      }
    }
    // contact damage
    if (b.attackCd <= 0 && Math.abs(p.x - b.x) < 62 + 12 && p.y > b.y - 150 && p.y - 46 < b.y) {
      G.hurtPlayer(def.atk, b.x, 1.1, { kb: 240 }); b.attackCd = 1.0;
    }
    b.attackCd = Math.max(0, b.attackCd - (G.boss ? dt * 0 : 0));
  }

  // damage boss from player hit already handled inside action via damageBoss

  // expose internals used by actions
  G._damageBoss = damageBoss;
  G._hitMonster = hitMonster;

  // callbacks from main on W/Up press
  G.pressUp = function () {
    if (G.scene !== 'play' || G.paused) return;
    if (G.p.dead) return;
    // if climbing handled via keys; interact check first when not climbing
    if (!G.p.climb) G.interact();
  };

  // start game from state (new or loaded)
  G.startPlay = function () {
    G.scene = 'play';
    AK.ART_LOOK = Object.assign({}, AK.DEFAULT_LOOK, G.S.look || {});
    AK.ART_GEAR = G.gear();
    G.initPlayer();
    G.loadMap(G.S.map, Math.floor(G.S.x / T), Math.floor(G.S.y / T) - 1);
    // precise position restore
    G.p.x = G.S.x; G.p.y = G.S.y; G.p.facing = G.S.facing || 1; G.p.onGround = true;
    G.cam.x = clamp(G.p.x - VIEW_W / 2, 0, Math.max(0, G.mw * T - VIEW_W));
    G.cam.y = clamp(G.p.y - VIEW_H * 0.64, 0, Math.max(0, G.mh * T - VIEW_H));
    Snd.bgm(AK.MAPS[G.mapId].bgm);
    G.log(`모험왕국에 오신 것을 환영합니다, ${G.S.name}님! (A/D 이동 · Space 점프 · 좌클릭/X 공격 · Q/E/R/F 스킬 · G/T 물약 · Z 줍기 · V 커마)`, 'sys');
    G.refreshChapter(true);
  };
})();
