// ============================================================
//  재의 성역 : 픽셀 연대기 — 모험 / 대화 / 맵 / 메뉴 / 엔딩
// ============================================================
(function () {
  const R = window.RPG;
  const Sp = R.Sprites;
  const Snd = R.Sound;

  // ---------- 유틸 ----------
  const $ = (id) => document.getElementById(id);
  R.el = $;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  R.sleep = (ms) => new Promise((res) => setTimeout(res, ms));
  R.clamp = clamp;

  const SAVE_KEY = 'ash_sanctum_save_v1';
  const SOUND_KEY = 'ash_sanctum_sound_v1';

  R.HERO_NAME = '하율';
  R.S = null;
  R.scene = 'title';
  R.dlg = { active: false, typing: false, full: '', idx: 0, timer: null, resolveNext: null, choices: false };
  R.dlgInstant = false;
  R.menu = { open: false, tab: 'status', exitArm: false };
  R.shop = { open: false, type: 'gear', msg: '' };
  R.trans = { alpha: 0, busy: false };
  R.flashA = 0;
  R.mv = { active: false, fx: 0, fy: 0, tx: 0, ty: 0, t: 0, dur: 150, dir: 'down' };
  R.input = { up: false, down: false, left: false, right: false };
  R.time = 0;
  R.playT = 0;

  // ---------- 기본 상태 ----------
  function defaultState() {
    return {
      v: 1, lv: 1, exp: 0, classId: 'apprentice', hp: 49, mp: 12, gold: 80,
      items: { potion_s: 3, antidote: 1 },
      equip: { weapon: 'old_dagger', armor: 'cloth_robe', acc: null },
      owned: ['cloth_robe', 'old_dagger'],
      flags: { relics: 0, bosses: {}, chests: {}, changed: 0, ending: null, opened: {} },
      quest: 0, doll: 0,
      map: 'village', px: 16, py: 13, dir: 'down',
      soundOn: true, playtime: 0, steps: 0, lastBattleStep: 0,
    };
  }

  // ---------- 스탯 ----------
  R.expNext = function (lv) { return Math.floor(12 + 8 * lv + 2.2 * lv * lv); };

  R.stats = function () {
    const S = R.S;
    const c = R.CLASSES[S.classId];
    const lv = S.lv - 1;
    const p = c.passive || {};
    let hp = (c.base.hp + c.grow.hp * lv) * (p.hpMul || 1);
    let mp = (c.base.mp + c.grow.mp * lv) * (p.mpMul || 1);
    let atk = c.base.atk + c.grow.atk * lv;
    let def = (c.base.def + c.grow.def * lv) * (p.defMul || 1) + (p.defFlat || 0);
    let spd = c.base.spd + c.grow.spd * lv + (p.spdFlat || 0);
    let crit = c.base.crit + c.grow.crit * lv + (p.critFlat || 0);
    let eva = c.base.eva + c.grow.eva * lv + (p.evaFlat || 0);
    for (const slot of ['weapon', 'armor', 'acc']) {
      const id = S.equip[slot];
      if (!id) continue;
      const e = R.EQUIP[id];
      if (!e) continue;
      hp += e.hp || 0; mp += e.mp || 0; atk += e.atk || 0; def += e.def || 0; spd += e.spd || 0; crit += e.crit || 0;
    }
    return {
      maxHp: Math.max(1, Math.round(hp)), maxMp: Math.max(1, Math.round(mp)), atk: Math.round(atk),
      def: Math.round(def), spd: Math.round(spd), crit: Math.round(crit), eva: Math.round(eva),
    };
  };
  R.recalc = function (fullHeal) {
    const st = R.stats();
    R.S.hp = fullHeal ? st.maxHp : clamp(R.S.hp, 1, st.maxHp);
    R.S.mp = fullHeal ? st.maxMp : clamp(R.S.mp, 0, st.maxMp);
  };
  R.heroLook = function () { return R.CLASSES[R.S ? R.S.classId : 'apprentice'].look; };
  R.npcById = {};
  R.npcsByIdMap = function () {
    R.npcById = {};
    R.NPCS.forEach((n) => { R.npcById[n.id] = n; });
  };
  R.npcLook = function (id) { return R.npcById[id] ? R.npcById[id].look : null; };

  // ---------- 아이템 / 장비 ----------
  R.itemCount = (id) => (R.S.items[id] || 0);
  R.addItem = function (id, n) {
    n = n || 1;
    R.S.items[id] = (R.S.items[id] || 0) + n;
  };
  R.removeItem = function (id, n) {
    n = n || 1;
    if (!R.S.items[id]) return false;
    R.S.items[id] -= n;
    if (R.S.items[id] <= 0) delete R.S.items[id];
    return true;
  };
  R.addEquip = function (id) {
    if (!R.S.owned.includes(id)) { R.S.owned.push(id); return true; }
    return false;
  };
  R.isEquipped = function (id) {
    return R.S.equip.weapon === id || R.S.equip.armor === id || R.S.equip.acc === id;
  };
  R.equipItem = function (id) {
    const e = R.EQUIP[id]; if (!e) return;
    R.S.equip[e.slot] = id;
    const st = R.stats();
    R.S.hp = clamp(R.S.hp, 1, st.maxHp); R.S.mp = clamp(R.S.mp, 0, st.maxMp);
  };
  R.unequipSlot = function (slot) {
    if (slot === 'armor') return; // 천 옷은 벗지 않는다
    R.S.equip[slot] = null;
    const st = R.stats(); R.S.hp = clamp(R.S.hp, 1, st.maxHp); R.S.mp = clamp(R.S.mp, 0, st.maxMp);
  };

  // 전투 외 아이템 사용
  R.applyItem = function (id) {
    const it = R.ITEMS[id]; if (!it) return '알 수 없는 아이템이다.';
    const st = R.stats();
    if (it.kind !== 'use') return '지금은 쓸 수 없다.';
    if (it.recall) { R.removeItem(id); R.enterMap('village', 14, 15, 'left', { recall: true }); return '귀환의 깃털이 빛나며 마을로 돌아왔다!'; }
    let msg = '';
    if (it.heal) { const before = R.S.hp; R.S.hp = Math.min(st.maxHp, R.S.hp + it.heal); msg = `HP가 ${R.S.hp - before} 회복됐다.`; }
    if (it.mp) { const before = R.S.mp; R.S.mp = Math.min(st.maxMp, R.S.mp + it.mp); msg = `MP가 ${R.S.mp - before} 회복됐다.`; }
    if (it.full) { R.S.hp = st.maxHp; R.S.mp = st.maxMp; msg = 'HP와 MP가 완전히 회복됐다!'; }
    if (it.cure) msg = '몸속의 독기가 가셨다.';
    R.removeItem(id);
    Snd.sfx('heal');
    R.updateHUD();
    return msg;
  };

  // ---------- 저장 / 불러오기 ----------
  R.hasSave = function () {
    try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
  };
  R.saveGame = function (silent) {
    if (!R.S) return;
    try {
      R.S.playtime = Math.floor(R.playT / 1000);
      localStorage.setItem(SAVE_KEY, JSON.stringify(R.S));
      if (!silent) R.toast('기록했다.');
    } catch (e) { /* ignore */ }
  };
  R.loadGame = function () {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const d = defaultState();
      const p = JSON.parse(raw);
      const S = Object.assign(d, p);
      S.flags = Object.assign(d.flags, p.flags || {});
      S.flags.bosses = Object.assign({}, (p.flags && p.flags.bosses) || {});
      S.flags.chests = Object.assign({}, (p.flags && p.flags.chests) || {});
      S.items = Object.assign({}, p.items || {});
      S.equip = Object.assign(d.equip, p.equip || {});
      S.owned = Array.isArray(p.owned) ? p.owned : d.owned;
      R.S = S;
      R.playT = (S.playtime || 0) * 1000;
      R.recalc(false);
      if (R.S.hp <= 0) R.S.hp = R.stats().maxHp;
      return true;
    } catch (e) { return false; }
  };
  R.deleteSave = function () { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } };

  // ---------- HUD ----------
  R.updateHUD = function () {
    const S = R.S; if (!S) return;
    const st = R.stats();
    const c = R.CLASSES[S.classId];
    $('hud-map').textContent = R.MAP_META[S.map].name;
    $('hud-class').textContent = `${c.name} · Lv.${S.lv}`;
    $('hud-gold').textContent = `🪙 ${S.gold} G`;
    $('bar-hp').style.width = clamp(S.hp / st.maxHp * 100, 0, 100) + '%';
    $('bar-mp').style.width = clamp(S.mp / st.maxMp * 100, 0, 100) + '%';
    const need = R.expNext(S.lv);
    $('bar-exp').style.width = clamp(S.exp / need * 100, 0, 100) + '%';
    $('txt-hp').textContent = `HP ${S.hp}/${st.maxHp}`;
    $('txt-mp').textContent = `MP ${S.mp}/${st.maxMp}`;
    $('txt-exp').textContent = `EXP ${S.exp}/${need}`;
    let qt = `◆ ${R.QUEST_TEXT[S.quest] || ''}`;
    if ((S.doll === 1 || S.doll === 2) && R.DOLL_QUEST_TEXT[S.doll]) qt += `<span class="sub"> ✦ ${R.DOLL_QUEST_TEXT[S.doll]}</span>`;
    if (S.flags.ending) qt += `<span class="sub"> ✦ 엔딩: ${S.flags.ending === 'true' ? '진 엔딩 「기억의 이름」' : '일반 엔딩 「잿빛 새벽」'}</span>`;
    $('hud-quest').innerHTML = qt;
    const info = $('hint-info');
    if (info) {
      let evo = '';
      if (c.tier === 0) evo = R.canEvolve(1) ? '<b>1차 전직 가능!</b> 신관 아렌에게' : '1차 전직: Lv.3+ · 기억의 조각 I';
      else if (c.tier === 1) evo = R.canEvolve(2) ? '<b>2차 전직 가능!</b> 신관 아렌에게' : '2차 전직: Lv.7+ · 기억의 조각 II';
      else evo = '최종 전직 완료';
      info.innerHTML = `<span class="chip gold">✦ 기억의 조각 <b>${S.flags.relics}/3</b></span><span class="chip">${S.classId === 'apprentice' ? '견습 모험가' : c.name} · <b>${c.title}</b></span><span class="chip">${evo}</span><span class="chip tip">회복샘: 회복 + 저장</span>` +
        `<div id="hint-tip">${R.MAP_TIP[S.map] || ''}</div>`;
    }
  };
  R.MAP_TIP = {
    village: '안내 — 촌장 말든: 동쪽 집 앞 · 신관 아렌: 신전 앞 · 대장장이 브란: 대장간 앞 · 잡화상 밀라: 광장 서쪽 · 회복샘: 광장 남쪽 · 북쪽 출구: 속삭이는 숲',
    forest: '안내 — 정찰병 리나: 남쪽 입구 · 기억의 샘: 남서쪽 · 보스 타락한 정령왕: 숲 북쪽 큰 나무 앞 · 북쪽 출구: 무너진 시계탑 유적',
    ruins: '안내 — 기억 잃은 기사 카일: 남쪽 입구 · 기억의 샘: 남서쪽 · 보스 시계 수호자: 북쪽 제단(붉은 카펫 끝) · 동쪽 출구: 잿빛 협곡',
    canyon: '안내 — 기억의 샘: 서쪽 입구 근처 · 보스 잿빛 파수꾼: 북쪽 다리 앞 · 북쪽 출구: 균열의 첨탑 · 동쪽 다리 건너: 보물상자',
    spire: '안내 — 기억의 샘: 남쪽 입구 근처 · 최종 보스 균열의 옛 수호자: 첨탑 북쪽 제단 · 보랏빛 수풀은 조우 구역',
  };

  // ---------- 패널 모드 ----------
  R.setPanel = function (mode) {
    const ids = { dialogue: 'dialogue', battle: 'battle-ui', shop: 'shop-ui', hint: 'hint-bar' };
    for (const k in ids) $(ids[k]).classList.toggle('hidden', k !== mode);
  };

  // ---------- 초상화 ----------
  R.drawPortrait = function (look, art) {
    const cvs = $('portrait'); if (!cvs) return;
    const ctx = cvs.getContext('2d'); ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 48, 48);
    if (art) {
      ctx.fillStyle = '#1a1028'; ctx.fillRect(0, 0, 48, 48);
      ctx.fillStyle = '#2a1c40'; for (let i = 0; i < 48; i += 4) ctx.fillRect(0, i, 48, 2);
      ctx.fillStyle = art.c2 || '#e8c368'; ctx.fillRect(0, 0, 48, 2); ctx.fillRect(0, 46, 48, 2);
      const sz = Sp.ENEMY_SIZE[art.type] || [24, 24];
      const src = Sp.enemyArt(art, 1);
      const scale = Math.max(1, Math.floor(44 / Math.max(sz[0], sz[1])));
      const w = sz[0] * scale, h = sz[1] * scale;
      ctx.drawImage(src, Math.floor((48 - w) / 2), Math.floor((48 - h) / 2), w, h);
    } else {
      const p = Sp.portrait(look || R.heroLook(), 2);
      ctx.drawImage(p, 0, 0);
    }
  };

  // ---------- 대화 시스템 ----------
  R.say = function (name, text, look, art) {
    return new Promise((res) => {
      const d = R.dlg;
      d.active = true; d.typing = true; d.idx = 0; d.full = text; d.resolveNext = res; d.choices = false;
      R.setPanel('dialogue');
      $('dialogue').classList.remove('choosing');
      $('dlg-name').textContent = name || '';
      $('dlg-text').textContent = '';
      $('dlg-choices').innerHTML = '';
      $('dlg-next').style.visibility = 'hidden';
      R.drawPortrait(look, art);
      clearInterval(d.timer);
      if (R.dlgInstant) {
        d.idx = text.length; d.typing = false;
        $('dlg-text').textContent = text; $('dlg-next').style.visibility = 'visible';
        return;
      }
      d.timer = setInterval(() => {
        d.idx++;
        $('dlg-text').textContent = text.slice(0, d.idx);
        if (d.idx >= text.length) {
          clearInterval(d.timer); d.typing = false; $('dlg-next').style.visibility = 'visible';
        }
      }, 18);
    });
  };
  R.advanceDialogue = function () {
    const d = R.dlg; if (!d.active || d.choices) return;
    if (d.typing) {
      clearInterval(d.timer); d.idx = d.full.length; d.typing = false;
      $('dlg-text').textContent = d.full; $('dlg-next').style.visibility = 'visible';
      return;
    }
    if (d.resolveNext) { const r = d.resolveNext; d.resolveNext = null; d.active = false; r(); }
  };
  R.choose = function (options) {
    return new Promise((res) => {
      const d = R.dlg; d.active = true; d.typing = false; d.choices = true; d.resolveNext = null;
      R.setPanel('dialogue');
      $('dialogue').classList.add('choosing');
      $('dlg-next').style.visibility = 'hidden';
      const box = $('dlg-choices'); box.innerHTML = '';
      box.classList.toggle('grid2', options.length > 3);
      options.forEach((o, i) => {
        const b = document.createElement('button');
        b.dataset.act = 'choice-' + i;
        b.textContent = `${i + 1}. ${o.label}`;
        b.addEventListener('click', () => {
          if (!d.choices) return;
          d.choices = false; box.innerHTML = ''; d.active = false;
          $('dialogue').classList.remove('choosing');
          Snd.sfx('confirm'); res(o);
        });
        box.appendChild(b);
      });
    });
  };
  R.endDialogue = function () {
    const d = R.dlg; clearInterval(d.timer); d.typing = false; d.active = false; d.choices = false; d.resolveNext = null;
    $('dlg-choices').innerHTML = '';
    $('dialogue').classList.remove('choosing');
    if (R.scene === 'overworld' && !R.shop.open && !R.menu.open) R.setPanel('hint');
  };

  // ---------- 퀘스트 ----------
  R.setQuest = function (stage, force) {
    if (!R.S) return;
    if (force || stage > R.S.quest) { R.S.quest = stage; R.updateHUD(); }
  };

  // ---------- 토스트/배너/플래시 ----------
  let toastTimer = null;
  R.toast = function (msg) {
    const b = $('banner');
    b.innerHTML = `<span style="font-size:16px;letter-spacing:.04em">${msg}</span>`;
    b.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => b.classList.remove('show'), 1300);
  };
  let bannerTimer = null;
  R.showBanner = function (title, sub) {
    const b = $('banner');
    b.innerHTML = `${title}${sub ? `<small>${sub}</small>` : ''}`;
    b.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => b.classList.remove('show'), 1900);
  };
  R.flash = function (a) { R.flashA = a; };

  // ---------- 맵 데이터 ----------
  R.tileAt = function (map, x, y) {
    const m = R.RPG_MAPS[map];
    if (!m || x < 0 || y < 0 || x >= m.w || y >= m.h) return '#';
    return m.rows[y][x];
  };
  const BLOCK = new Set(['T', 'w', '#', 'L', 'c', 'm', '=']);
  R.BLOCK = BLOCK;
  R.buildingAt = function (map, x, y) {
    for (const b of R.BUILDINGS) {
      if (b.map !== map) continue;
      if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return b;
    }
    return null;
  };
  R.npcAt = function (map, x, y) {
    for (const n of R.NPCS) if (n.map === map && n.x === x && n.y === y) return n;
    return null;
  };
  R.objectAt = function (map, x, y) {
    for (const o of R.OBJECTS) {
      if (o.map !== map || o.x !== x || o.y !== y) continue;
      if (o.type === 'boss' && R.S.flags.bosses[o.id]) continue;
      return o;
    }
    return null;
  };
  R.isWalkable = function (map, x, y) {
    const m = R.RPG_MAPS[map];
    if (x < 0 || y < 0 || x >= m.w || y >= m.h) return false;
    const ch = m.rows[y][x];
    if (BLOCK.has(ch)) return false;
    if (R.buildingAt(map, x, y)) return false;
    if (R.npcAt(map, x, y)) return false;
    if (R.objectAt(map, x, y)) return false;
    return true;
  };

  // ---------- 맵 진입 / 전환 ----------
  R.ambient = [];
  function initAmbient(map) {
    const kind = R.MAP_META[map].ambient;
    const arr = [];
    let seed = map.length * 977 + 13;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const n = kind === 'rift' || kind === 'embers' ? 34 : 26;
    for (let i = 0; i < n; i++) {
      arr.push({ x: rnd() * 480, y: rnd() * 270, vx: 0, vy: 0, ph: rnd() * 6.28, sp: 0.4 + rnd() * 0.9, size: rnd() < 0.3 ? 2 : 1, kind });
    }
    R.ambient = arr;
  }

  function fadeTo(target, ms) {
    return new Promise((res) => {
      const start = R.trans.alpha, t0 = performance.now();
      const step = () => {
        const k = Math.min(1, (performance.now() - t0) / ms);
        R.trans.alpha = start + (target - start) * k;
        if (k < 1) requestAnimationFrame(step); else res();
      };
      step();
    });
  }
  R.enterMap = async function (map, x, y, dir, opts) {
    opts = opts || {};
    R.trans.busy = true;
    Snd.sfx('transition');
    if (!opts.instant) await fadeTo(1, 220);
    R.S.map = map; R.S.px = x; R.S.py = y; R.S.dir = dir || 'down';
    R.mv.active = false;
    R.onEnterMap(map);
    await R.sleep(40);
    await fadeTo(0, 240);
    R.trans.busy = false;
    if (!opts.noSave) R.saveGame(true);
  };
  R.onEnterMap = function (map) {
    const S = R.S;
    initAmbient(map);
    // 퀘스트 자동 진행
    if (map === 'forest' && S.quest === 1) R.setQuest(2);
    if (map === 'ruins' && S.quest === 5) R.setQuest(6);
    if (map === 'canyon' && S.quest === 9) R.setQuest(10);
    if (map === 'spire' && (S.quest === 11 || S.quest === 12)) R.setQuest(13);
    Snd.bgm(R.MAP_META[map].bgm);
    R.showBanner(R.MAP_META[map].name);
    R.updateHUD();
    R.setPanel('hint');
  };

  // ---------- 이동/상호작용 ----------
  const DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  R.pressConfirm = function () {
    if (R.scene === 'title' || R.scene === 'battle' || R.scene === 'ending') return;
    if (R.menu.open) return;
    if (R.shop.open) return;
    if (R.dlg.active) { R.advanceDialogue(); return; }
    if (R.trans.busy) return;
    R.interact();
  };
  R.pressCancel = function () {
    if (R.scene !== 'overworld' && R.scene !== 'battle') return;
    if (R.scene === 'battle') return;
    if (R.dlg.active) return;
    if (R.shop.open) { R.closeShop(); return; }
    if (R.menu.open) { R.closeMenu(); return; }
    R.openMenu('status');
  };

  R.interact = async function () {
    const S = R.S;
    const [dx, dy] = DIRV[S.dir];
    const tx = S.px + dx, ty = S.py + dy;
    if (tx < 0 || ty < 0) return;
    const npc = R.npcAt(S.map, tx, ty);
    if (npc) { await R.talkTo(npc); return; }
    const obj = R.objectAt(S.map, tx, ty);
    if (obj) { await R.useObject(obj); return; }
    const b = R.buildingAt(S.map, tx, ty);
    if (b) {
      if (b.style === 'temple') await R.say('신전', '고요한 빛이 감도는 신전이다. 신관 아렌이 문 앞에 서 있다.', null);
      else if (b.id === 'elder') await R.say('촌장의 집', '문이 굳게 닫혀 있다. 촌장 말든은 집 앞 마당에 있다.', null);
      else await R.say('대장장이', '뜨거운 화로 소리가 들린다. 브란이 밖에 서 있다.', null);
      R.endDialogue();
      return;
    }
    const ch = R.tileAt(S.map, tx, ty);
    if (ch === 'w') { await R.say('이야기', '맑은 물이 잔잔히 반짝인다.', null); R.endDialogue(); }
    else if (ch === 'c') { await R.say('이야기', '보랏빛 수정이 낮게 울린다.', null); R.endDialogue(); }
  };

  R.useObject = async function (obj) {
    const S = R.S;
    if (obj.type === 'spring') {
      const st = R.stats();
      const wasHurt = S.hp < st.maxHp || S.mp < st.maxMp;
      S.hp = st.maxHp; S.mp = st.maxMp;
      Snd.sfx('heal');
      R.flash(0.25);
      R.updateHUD();
      await R.say(obj.name, wasHurt ? '샘물의 빛이 상처를 감싼다. HP와 MP가 모두 회복되고, 모험이 기록되었다.' : '샘물이 잔잔히 빛난다. 모험이 기록되었다.', null);
      R.endDialogue();
      R.saveGame(true);
      R.toast('회복 완료 · 자동 저장');
      return;
    }
    if (obj.type === 'chest') {
      if (S.flags.chests[obj.id]) {
        await R.say('보물상자', '텅 빈 상자다.', null); R.endDialogue(); return;
      }
      S.flags.chests[obj.id] = true;
      Snd.sfx('chest');
      const loot = obj.loot || {};
      const parts = [];
      if (loot.gold) { S.gold += loot.gold; parts.push(`🪙 ${loot.gold} G`); }
      if (loot.item) {
        R.addItem(loot.item, loot.n || 1);
        parts.push(`${R.ITEMS[loot.item].name} ×${loot.n || 1}`);
        if (loot.item === 'doll' && S.doll === 1) S.doll = 2;
        if (loot.item === 'doll' && S.doll === 0) S.doll = 2;
      }
      if (loot.equip) { R.addEquip(loot.equip); parts.push(`장비 【${R.EQUIP[loot.equip].name}】`); }
      R.updateHUD();
      await R.say('보물상자', `상자를 열었다! ${parts.join(', ')}을(를) 얻었다.`, null);
      R.endDialogue();
      R.saveGame(true);
      return;
    }
    if (obj.type === 'boss') {
      await R.engageBoss(obj);
      return;
    }
  };

  // ---------- NPC 대화 스크립트 ----------
  R.talkTo = async function (npc) {
    const S = R.S;
    const fn = TALK[npc.id];
    if (fn) await fn(npc);
    else { await R.say(npc.name, '…', npc.look); }
    if (R.dlg.active) R.endDialogue();
  };

  const TALK = {
    async elder() {
      const S = R.S, look = R.npcLook('elder');
      if (S.quest === 0) {
        await R.say('촌장 말든', '하율아, 잘 왔구나. 요즘 마을 사람들이 이유 없이 소중한 기억을 하나씩 잃어 가고 있단다.', look);
        await R.say('촌장 말든', '300년 전 「황혼의 균열」을 봉인한 네 수호자의 유물이 흩어지면서, 북쪽 속삭이는 숲의 정령이 뒤틀리기 시작했지.', look);
        await R.say('하율', '제가 가서 살펴보고 올게요. 견습이지만 도망치는 법은 안 배웠으니까요.', R.heroLook());
        await R.say('촌장 말든', '고맙다. 숲 입구의 정찰병 리나가 기다리고 있을 게다. 숲 북쪽에는 「기억의 조각」이 잠들어 있다더군.', look);
        R.setQuest(1, true);
        await R.say('이야기', '【퀘스트】 여명의 마을 북쪽, 속삭이는 숲으로 향하자.', null);
      } else if (S.quest === 1 || S.quest === 2) {
        await R.say('촌장 말든', '숲 남쪽 입구의 정찰병 리나가 기다리네. 숲 깊은 곳의 정령왕이 뒤틀렸다니 조심하게.', look);
      } else if (S.quest === 3) {
        await R.say('촌장 말든', '숲의 정령왕은 불에 약하다더군. 마을 대장간에서 장비를 챙기고 가게.', look);
      } else if (S.quest === 4) {
        await R.say('촌장 말든', '기억의 조각 I을 되찾아 왔구나! 신전 앞의 신관 아렌에게 가 보게. 전직의 길이 열릴 걸세.', look);
      } else if (S.quest >= 5 && S.quest <= 7) {
        await R.say('촌장 말든', '무너진 시계탑 유적이라… 내 어릴 적에도 시계가 멈추지 않던 곳이었지. 조심하게.', look);
      } else if (S.quest === 8) {
        await R.say('촌장 말든', '두 번째 조각이라니! 신관 아렌이 기다리고 있네. 2차 전직은 모험가의 꿈이지.', look);
      } else if (S.quest >= 9 && S.quest <= 13) {
        await R.say('촌장 말든', '잿빛 협곡과 균열의 첨탑… 옛 수호자의 전설이 떠오르는군. 부디 살아 돌아오게.', look);
      } else if (S.quest === 14) {
        await R.say('촌장 말든', S.flags.ending === 'true' ? '아르케스… 그 이름을 기억하는 이가 남았다는 것이 이렇게 따뜻할 줄이야. 고맙네, 하율.' : '기억은 돌아오지 않았지만, 우리는 계속 나아갈 수 있네. 고맙네, 하율.', look);
      } else {
        await R.say('촌장 말든', '마을은 평화롭다네. 자네 덕분이지.', look);
      }
    },
    async priest() {
      const S = R.S, look = R.npcLook('priest');
      const cls = R.CLASSES[S.classId];
      if (cls.tier === 0) {
        if (S.lv < 3 || S.flags.relics < 1) {
          await R.say('신관 아렌', '전직의 길은 준비된 자에게 열린다네. Lv.3 이상이 되고, 숲의 「기억의 조각 I」을 되찾아 오게.', look);
          await R.say('신관 아렌', `지금 자네는 Lv.${S.lv}, 기억의 조각 ${S.flags.relics}개라네. 부족한 것을 채우고 다시 오게.`, look);
        } else {
          await R.say('신관 아렌', '기억의 조각이 빛나고 있군! 이제 그대의 길을 선택할 때가 되었네.', look);
          await R.say('신관 아렌', '검사·마법사·궁수·도적 — 어떤 길을 걸어 보겠나? (1차 전직)', look);
          R.endDialogue();
          await R.openClassChange(1);
          return;
        }
      } else if (cls.tier === 1) {
        if (S.lv < 7 || S.flags.relics < 2) {
          await R.say('신관 아렌', '2차 전직은 Lv.7 이상, 그리고 유적의 「기억의 조각 II」가 필요하다네.', look);
          await R.say('신관 아렌', `지금은 Lv.${S.lv}, 기억의 조각 ${S.flags.relics}개라네. 유적의 시계 수호자를 쓰러뜨리고 다시 오게.`, look);
        } else {
          await R.say('신관 아렌', '유적의 톱니가 잠잠해졌군… 기억의 조각 두 개가 공명한다. 2차 전직의 문이 열렸네!', look);
          await R.say('신관 아렌', `${cls.name}의 길에서, 이제 둘 중 하나의 길을 선택하게.`, look);
          R.endDialogue();
          await R.openClassChange(2);
          return;
        }
      } else {
        await R.say('신관 아렌', `그대는 이미 【${cls.name}】. 별에 닿은 빛이로군. 부디 잃어버린 기억들을 되찾아 주게.`, look);
      }
      R.endDialogue();
    },
    async smith() {
      await R.say('대장장이 브란', '어이! 내가 직접 벼린 물건만 팔지. 뭐 사 갈래?', R.npcLook('smith'));
      R.endDialogue();
      R.openShop('gear');
    },
    async merchant() {
      await R.say('잡화상 밀라', '여행 준비물은 챙기셨나요? 회복약에 마나수, 해독초까지 모두 있어요.', R.npcLook('merchant'));
      R.endDialogue();
      R.openShop('items');
    },
    async pio() {
      const S = R.S, look = R.npcLook('pio');
      if (S.doll === 2 || R.itemCount('doll') > 0) {
        await R.say('아이 피오', '앗! 내 인형!! 어디서 찾았어? 고마워!!', look);
        R.removeItem('doll');
        S.doll = 3;
        S.gold += 150; R.addItem('potion_m', 2);
        Snd.sfx('chest');
        await R.say('아이 피오', '이건 내가 아껴 둔 용돈이야. 150 G랑 회복약도 줄게!', look);
        await R.say('이야기', '【서브 퀘스트 완료】 잃어버린 인형 — 🪙 150 G, 회복약(중) ×2을 받았다.', null);
        R.updateHUD(); R.saveGame(true);
      } else if (S.doll === 0) {
        await R.say('아이 피오', '숲에서 놀다가 내 인형을 잃어버렸어… 초록 리본이 달린 인형인데.', look);
        const c = await R.choose([{ label: '내가 찾아 줄게', v: 'yes' }, { label: '나중에', v: 'no' }]);
        if (c.v === 'yes') {
          S.doll = 1; R.updateHUD();
          await R.say('아이 피오', '정말?! 숲 어딘가에 떨어졌을 거야! 상자 같은 데 있을지도 몰라!', look);
        } else {
          await R.say('아이 피오', '으응… 나중에 꼭 찾아 줘!', look);
        }
      } else if (S.doll === 1) {
        await R.say('아이 피오', '내 인형 찾았어? 숲 어딘가의 상자에 있을지도 몰라!', look);
      } else {
        await R.say('아이 피오', '인형이 이제 안 슬퍼 보여! 고마워, 하율 형아!', look);
      }
    },
    async lina() {
      const S = R.S, look = R.npcLook('lina');
      if (S.quest <= 1) {
        await R.say('정찰병 리나', '촌장님이 보낸 견습생이구나? 나는 숲을 지키는 정찰병 리나야.', look);
        R.setQuest(2);
      }
      if (S.quest <= 2) {
        await R.say('정찰병 리나', '숲 남쪽은 아직 조용하지만, 북쪽 큰 나무 곁에 타락한 정령왕 모르간이 있어.', look);
        await R.say('정찰병 리나', '모르간은 불에 약하고, 물리 공격과 얼음을 막아. 그리고 체력이 절반이 되면 더 흉폭해져.', look);
        await R.say('정찰병 리나', '숲 곳곳의 수풀을 지날 때마다 정령들이 달려들 테니, 기억의 샘에서 준비하고 가!', look);
        R.setQuest(3, true);
        await R.say('이야기', '【퀘스트】 숲 깊은 곳, 타락한 정령왕 모르간을 쓰러뜨리자.', null);
      } else if (S.quest === 3) {
        await R.say('정찰병 리나', '모르간은 숲 북쪽, 큰 나무 둥치 앞에 있어. 불 공격이 효과적이야!', look);
      } else {
        await R.say('정찰병 리나', '숲이 다시 숨을 쉬고 있어. 고마워, 모험가님!', look);
      }
    },
    async kyle() {
      const S = R.S, look = R.npcLook('kyle');
      if (S.quest <= 4) {
        await R.say('기억 잃은 기사 카일', '…누구신가. 나는… 내 이름조차 기억나지 않는다네.', look);
        await R.say('기억 잃은 기사 카일', '이 유적 깊은 곳에 시계 수호자가 있다. 먼저 마을의 신관에게서 전직하는 게 좋겠군.', look);
      } else if (S.quest <= 6) {
        await R.say('기억 잃은 기사 카일', '…여행자여. 나는 이 유적에서 이름을 잃은 기사다. 기억은 없어도 검은 잊지 않았지.', look);
        await R.say('기억 잃은 기사 카일', '시계탑 깊은 곳의 크로노스는 번개에 약하고 물리·얼음을 막는다. 체력이 절반이 되면 시간을 멈춰 버리니 주의하게.', look);
        await R.say('기억 잃은 기사 카일', '그리고… 이 탑의 시계가 멈춘 건, 누군가 봉인을 지키려 시간을 붙잡았기 때문일지도 모르지.', look);
        R.setQuest(7, true);
        await R.say('이야기', '【퀘스트】 시계탑 깊은 곳, 시계 수호자 크로노스를 쓰러뜨리자.', null);
      } else if (S.quest <= 7) {
        await R.say('기억 잃은 기사 카일', '크로노스는 북쪽 카펫 끝에 있다. 번개가 통할 걸세.', look);
      } else if (S.quest === 8) {
        await R.say('기억 잃은 기사 카일', '두 번째 조각을 얻었군! Lv.7 이상이라면 마을의 신관 아렌에게서 2차 전직을 할 수 있네.', look);
      } else if (S.quest <= 13) {
        await R.say('기억 잃은 기사 카일', '…아르케스. 그 이름이 떠오르는군. 300년 전 황혼의 균열을 봉인한 네 번째 수호자…', look);
        await R.say('기억 잃은 기사 카일', '그를 베지 말게. 마지막 순간, 기억의 이름을 불러 주게. 진실은 거기 있네.', look);
      } else {
        await R.say('기억 잃은 기사 카일', '…고맙네. 내 기억이 돌아오는 것 같군. 나는 카일, 여명의 수호 기사였다.', look);
      }
    },
  };

  // ---------- 1차 / 2차 전직 ----------
  R.canEvolve = function (tier) {
    const S = R.S, cls = R.CLASSES[S.classId];
    if (cls.tier !== tier - 1) return false;
    const req = R.EVOLVE_REQ[tier - 1];
    return S.lv >= req.lv && S.flags.relics >= req.relics;
  };
  R.openClassChange = async function (tier) {
    const S = R.S, cls = R.CLASSES[S.classId];
    const options = cls.next.map((id) => {
      const c = R.CLASSES[id];
      return { label: `${c.name} — ${c.title}`, v: id };
    });
    options.push({ label: '취소 (나중에 다시)', v: null });
    $('dlg-name').textContent = '신관 아렌 — 전직 의식';
    const detail = cls.next.map((id) => {
      const c = R.CLASSES[id];
      return `· ${c.name}(${c.title}): ${c.skills.map((s) => R.SKILLS[s].name).join(', ')}`;
    }).join('\n');
    $('dlg-text').textContent = (tier === 1 ? '어떤 길을 걷겠는가? 길을 고르면 전용 스킬이 열린다.\n' : '2차 전직 — 하나의 길만 고를 수 있다.\n') + detail;
    R.drawPortrait(R.npcLook('priest'));
    R.setPanel('dialogue');
    const c = await R.choose(options);
    if (!c.v) { await R.say('신관 아렌', '그렇다면 준비가 되었을 때 다시 오게.', R.npcLook('priest')); R.endDialogue(); return; }
    await R.performChange(c.v, tier);
  };
  R.performChange = async function (newId, tier) {
    const S = R.S;
    const c = R.CLASSES[newId];
    S.classId = newId;
    S.flags.changed = (S.flags.changed || 0) + 1;
    R.recalc(true);
    R.flash(1);
    Snd.stopBgm();
    Snd.sfx('classup');
    R.updateHUD();
    await R.say('— 전직 —', `찬란한 빛기둥이 솟아오른다! ${R.HERO_NAME}은(는) 【${c.name}】이(가) 되었다!`, R.heroLook());
    await R.say(c.name, `칭호 【${c.title}】 — ${c.desc}`, R.heroLook());
    if (tier === 1) {
      if (S.quest <= 4) R.setQuest(5, true);
      await R.say('신관 아렌', '전직을 축하하네! 이제 숲 북쪽, 무너진 시계탑 유적으로 향하게.', R.npcLook('priest'));
    } else {
      if (S.quest <= 8) R.setQuest(9, true);
      await R.say('신관 아렌', '2차 전직을 축하하네! 이제 유적 동쪽의 잿빛 협곡으로 향하게. 그리고… 균열의 첨탑에서 진실을 마주하게 될 걸세.', R.npcLook('priest'));
    }
    R.endDialogue();
    R.showBanner(c.name, c.title);
    Snd.bgm(R.MAP_META[S.map].bgm);
    await R.sleep(400);
    R.saveGame(true);
  };

  // ---------- 상점 ----------
  R.shopStock = function (type) {
    const S = R.S;
    if (type === 'items') {
      let list = R.SHOP_ITEMS.base.slice();
      if (S.flags.relics >= 2) list = list.concat(R.SHOP_ITEMS.ch3);
      return list.map((id) => ({ id, kind: 'item' }));
    }
    let gear = R.SHOP_GEAR.base.slice();
    if (S.flags.relics >= 1) gear = gear.concat(R.SHOP_GEAR.t2);
    if (S.flags.relics >= 2) gear = gear.concat(R.SHOP_GEAR.t3);
    return gear.map((id) => ({ id, kind: 'equip' }));
  };
  R.openShop = function (type) {
    R.shop.open = true; R.shop.type = type; R.shop.msg = '';
    R.renderShop();
    R.setPanel('shop');
    Snd.sfx('confirm');
    R.updateHUD();
  };
  R.closeShop = function () {
    R.shop.open = false;
    R.setPanel('hint');
    Snd.sfx('cancel');
  };
  R.renderShop = function () {
    const S = R.S;
    const stock = R.shopStock(R.shop.type);
    $('shop-title').textContent = (R.shop.type === 'items' ? '잡화상 밀라' : '대장장이 브란') + (R.shop.msg ? ` — ${R.shop.msg}` : '');
    $('shop-gold').textContent = `🪙 ${S.gold} G`;
    const box = $('shop-list'); box.innerHTML = '';
    stock.forEach((row) => {
      const def = row.kind === 'item' ? R.ITEMS[row.id] : R.EQUIP[row.id];
      const owned = row.kind === 'equip' && S.owned.includes(row.id);
      const div = document.createElement('div'); div.className = 'shop-row';
      const stats = row.kind === 'equip' ? equipStatText(def) : '';
      div.innerHTML = `<span class="nm">${def.name}</span><span class="ds">${row.kind === 'equip' ? stats + ' · ' : ''}${def.desc}</span><span class="pr">${def.price} G</span>`;
      const btn = document.createElement('button');
      btn.dataset.buy = row.id; btn.dataset.kind = row.kind;
      btn.textContent = owned ? '보유 중' : '구매';
      btn.disabled = owned || S.gold < def.price;
      div.appendChild(btn);
      box.appendChild(div);
    });
  };
  function equipStatText(e) {
    const a = [];
    if (e.atk) a.push('공+' + e.atk); if (e.def) a.push('방+' + e.def); if (e.hp) a.push('HP+' + e.hp);
    if (e.mp) a.push('MP+' + e.mp); if (e.spd) a.push('속+' + e.spd); if (e.crit) a.push('치+' + e.crit + '%');
    return a.join(' ');
  }
  R.equipStatText = equipStatText;
  R.buy = function (id, kind) {
    const S = R.S;
    const def = kind === 'item' ? R.ITEMS[id] : R.EQUIP[id];
    if (S.gold < def.price) { R.shop.msg = '골드가 부족하다!'; return; }
    if (kind === 'equip' && S.owned.includes(id)) { R.shop.msg = '이미 보유 중이다.'; return; }
    S.gold -= def.price;
    if (kind === 'item') { R.addItem(id, 1); R.shop.msg = `${def.name} 구매 완료`; }
    else { R.addEquip(id); R.shop.msg = `${def.name} 구매 완료 — 가방(장비)에서 장착하자`; }
    Snd.sfx('item');
    R.updateHUD(); R.renderShop();
  };

  // ---------- 메뉴 ----------
  R.openMenu = function (tab) {
    R.menu.open = true; R.menu.tab = tab || 'status'; R.menu.exitArm = false;
    $('menu-screen').classList.remove('hidden');
    R.renderMenu();
    Snd.sfx('confirm');
  };
  R.closeMenu = function () {
    R.menu.open = false;
    $('menu-screen').classList.add('hidden');
    Snd.sfx('cancel');
  };
  R.setMenuTab = function (tab) {
    R.menu.tab = tab; R.menu.exitArm = false; R.renderMenu(); Snd.sfx('cursor');
  };
  R.renderMenu = function () {
    document.querySelectorAll('#menu-tabs .tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === R.menu.tab));
    const S = R.S, st = R.stats(), cls = R.CLASSES[S.classId];
    const body = $('menu-body');
    let h = '';
    if (R.menu.tab === 'status') {
      const need = R.expNext(S.lv);
      const nxt = cls.next ? cls.next.map((id) => R.CLASSES[id].name).join(', ') : '— (최종 전직 완료)';
      h += `<div class="m-section"><h4>모험가 정보</h4>
        <div class="m-row"><span class="nm">${S.classId === 'apprentice' ? '견습 모험가' : cls.name}</span><span class="ds">칭호: ${cls.title} · Lv.${S.lv} · EXP ${S.exp}/${need}</span></div>
        <div class="m-stats">
          <span>HP <b>${S.hp}/${st.maxHp}</b></span><span>MP <b>${S.mp}/${st.maxMp}</b></span><span>공격력 <b>${st.atk}</b></span>
          <span>방어력 <b>${st.def}</b></span><span>속도 <b>${st.spd}</b></span><span>치명타 <b>${st.crit}%</b></span>
          <span>회피 <b>${st.eva}%</b></span><span>골드 <b>${S.gold} G</b></span><span>기억의 조각 <b>${S.flags.relics}/3</b></span>
        </div></div>`;
      h += `<div class="m-section"><h4>직업 안내</h4><div class="m-note">${cls.desc}<br>다음 전직: ${nxt}<br>전직 조건 — 1차: Lv.3 이상 + 기억의 조각 I / 2차: Lv.7 이상 + 기억의 조각 II (여명의 신전 · 신관 아렌)</div></div>`;
      const skills = cls.skills.map((sid) => { const s = R.SKILLS[sid]; return `<div class="m-row"><span class="nm">${s.name} <small style="color:#8fd0ff">MP ${s.mp}</small></span><span class="ds">${s.desc}</span></div>`; }).join('');
      h += `<div class="m-section"><h4>보유 스킬</h4>${skills}</div>`;
      const pass = cls.passive || {};
      const pTxt = [];
      if (pass.hpMul) pTxt.push(`최대 HP +${Math.round((pass.hpMul - 1) * 100)}%`);
      if (pass.mpMul) pTxt.push(`최대 MP +${Math.round((pass.mpMul - 1) * 100)}%`);
      if (pass.defMul) pTxt.push(`방어력 +${Math.round((pass.defMul - 1) * 100)}%`);
      if (pass.defFlat) pTxt.push(`방어력 +${pass.defFlat}`);
      if (pass.spdFlat) pTxt.push(`속도 +${pass.spdFlat}`);
      if (pass.critFlat) pTxt.push(`치명타 +${pass.critFlat}%`);
      if (pass.critDmg) pTxt.push(`치명타 피해 +${Math.round(pass.critDmg * 100)}%`);
      if (pass.evaFlat) pTxt.push(`회피 +${pass.evaFlat}%`);
      if (pass.lowHpAtk) pTxt.push(`HP 35% 이하 공격력 +${Math.round(pass.lowHpAtk * 100)}%`);
      if (pass.counter) pTxt.push(`${Math.round(pass.counter * 100)}% 확률 반격`);
      if (pass.statusBonus) pTxt.push(`상태이상 위력 +${Math.round(pass.statusBonus * 100)}%`);
      if (pass.spellPower) pTxt.push(`원소 마법 위력 +${Math.round((pass.spellPower - 1) * 100)}%`);
      if (pass.elemBonus) pTxt.push(`속성 피해 +${Math.round(pass.elemBonus * 100)}%`);
      if (pass.dmgTakenMul) pTxt.push(`받는 피해 -${Math.round((1 - pass.dmgTakenMul) * 100)}%`);
      if (pass.mpRegen) pTxt.push(`매 턴 MP ${pass.mpRegen} 회복`);
      h += `<div class="m-section"><h4>패시브</h4><div class="m-note">${pTxt.length ? pTxt.join(' · ') : '없음'}</div></div>`;
      h += `<div class="m-section"><h4>퀘스트</h4><div class="m-note">◆ ${R.QUEST_TEXT[S.quest] || ''}${R.DOLL_QUEST_TEXT[S.doll] ? '<br>✦ ' + R.DOLL_QUEST_TEXT[S.doll] : ''}</div></div>`;
    } else if (R.menu.tab === 'bag') {
      const keys = Object.keys(S.items);
      h += `<div class="m-section"><h4>소지품</h4>`;
      if (!keys.length) h += `<div class="m-note">가방이 비어 있다.</div>`;
      keys.forEach((id) => {
        const it = R.ITEMS[id]; if (!it) return;
        const usable = it.kind === 'use';
        h += `<div class="m-row"><span class="nm">${it.name}</span><span class="ds">${it.desc}</span><span class="cnt">×${S.items[id]}</span>${usable ? `<button data-use="${id}" data-act="menu-use-${id}">사용</button>` : ''}</div>`;
      });
      h += `</div><div class="m-section"><h4>보유 장비</h4>`;
      S.owned.forEach((id) => {
        const e = R.EQUIP[id]; if (!e) return;
        const eq = R.isEquipped(id);
        h += `<div class="m-row"><span class="nm">${e.name}</span><span class="ds">[${slotName(e.slot)}] ${equipStatText(e)}</span>${eq ? `<span class="cnt" style="min-width:44px">장착 중</span>` : `<button data-equip="${id}" data-act="menu-equip-${id}">장착</button>`}</div>`;
      });
      h += `</div>`;
    } else if (R.menu.tab === 'equip') {
      ['weapon', 'armor', 'acc'].forEach((slot) => {
        const id = S.equip[slot];
        const e = id ? R.EQUIP[id] : null;
        h += `<div class="m-section"><h4>${slotName(slot)}</h4>`;
        if (e) {
          h += `<div class="m-row"><span class="nm">${e.name}</span><span class="ds">${equipStatText(e)} — ${e.desc}</span>${slot !== 'armor' ? `<button data-unequip="${slot}" data-act="menu-unequip-${slot}">해제</button>` : ''}</div>`;
        } else h += `<div class="m-note">장착된 ${slotName(slot)}이(가) 없다.</div>`;
        h += `</div>`;
      });
      h += `<div class="m-section"><h4>장착 가능한 장비</h4>`;
      S.owned.forEach((id) => {
        const e = R.EQUIP[id]; if (!e || R.isEquipped(id)) return;
        h += `<div class="m-row"><span class="nm">${e.name}</span><span class="ds">[${slotName(e.slot)}] ${equipStatText(e)}</span><button data-equip="${id}" data-act="menu-equip-${id}">장착</button></div>`;
      });
      h += `</div>`;
    } else if (R.menu.tab === 'save') {
      h += `<div class="m-section"><h4>모험 저장</h4>
        <div class="m-note">현재 진행 상황을 브라우저(localStorage)에 저장해요. 맵 이동·전투 승리·회복샘 이용 시에도 자동 저장돼요.</div>
        <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
          <button class="m-big" data-mact="save" data-act="menu-save">지금 저장하기</button>
          <button class="m-big warn" data-mact="title" data-act="menu-title">${R.menu.exitArm ? '한 번 더 누르면 타이틀로' : '타이틀로 돌아가기'}</button>
        </div></div>`;
      h += `<div class="m-section"><h4>진행 요약</h4><div class="m-note">Lv.${S.lv} ${cls.name} · ${R.MAP_META[S.map].name} · 기억의 조각 ${S.flags.relics}/3<br>플레이 시간: ${Math.floor(R.playT / 60000)}분</div></div>`;
      h += `<div class="m-section"><h4>도움말</h4><div class="m-note">• 대화·조사: Space / Z / Enter (모바일 A)<br>• 메뉴: Esc / X / M (모바일 B)<br>• 약점 속성을 찌르면 1.6배 피해!<br>• 「방어」는 받는 피해 55% 감소 + MP 소량 회복<br>• 전직: 신관 아렌 (Lv.3+ / Lv.7+)</div></div>`;
    }
    body.innerHTML = h;
    body.scrollTop = 0;
  };
  function slotName(s) { return s === 'weapon' ? '무기' : s === 'armor' ? '방어구' : '장신구'; }

  R.useItemMenu = function (id) {
    const msg = R.applyItem(id);
    R.saveGame(true);
    if (R.shop.open) return;
    if (id === 'recall') { R.closeMenu(); R.toast(msg); return; }
    R.toast(msg);
    R.renderMenu();
  };
  R.equipFromMenu = function (id) {
    if (!R.S.owned.includes(id)) return;
    R.equipItem(id); Snd.sfx('item'); R.updateHUD(); R.renderMenu();
    R.toast(`${R.EQUIP[id].name} 장착 완료`);
  };

  // ---------- 보스 전투 ----------
  R.engageBoss = async function (obj) {
    const S = R.S;
    voiceline: {
      if (obj.id === 'boss_forest') {
        await R.say('타락한 정령왕 모르간', '…내 기억을… 돌려… 놔…!', null, R.ENEMIES.treant.art);
        await R.say('이야기', '거대한 나무 왕이 뒤틀린 뿌리를 들어 올린다!', null);
      } else if (obj.id === 'boss_ruins') {
        await R.say('시계 수호자 크로노스', '…시간은… 여기서… 멈춰 있다…', null, R.ENEMIES.chronos.art);
        await R.say('이야기', '톱니가 삐걱이며 거대한 시계 기사가 일어선다!', null);
      } else if (obj.id === 'boss_canyon') {
        await R.say('잿빛 파수꾼 이그니스', '재가 되어라, 잿빛의 순례자여.', null, R.ENEMIES.ignis.art);
        await R.say('이야기', '용암이 끓어오르며 재의 거인이 앞을 막아선다!', null);
      } else if (obj.id === 'boss_spire') {
        await R.say('균열의 옛 수호자 아르케스', '또 한 명의 잊힌 자가 왔는가. 나는 이 봉인 위에서 300년을 버텼다.', null, R.ENEMIES.arkes.art);
        await R.say('하율', '당신이… 황혼의 균열을 봉인한 수호자라고요?', R.heroLook());
        await R.say('아르케스', '이름은 잊혔다. 하지만 봉인은 아직 내 안에 있다. 검을 들어라. 흔들리는 봉인은 누군가의 기억을 먹는다.', null, R.ENEMIES.arkes.art);
        await R.say('아르케스', '증명해 보여라. 네가 그 기억들을 감당할 수 있는지.', null, R.ENEMIES.arkes.art);
        await R.say('이야기', '최종 결전 — 균열의 첨탑 꼭대기!', null);
      }
    }
    R.endDialogue();
    const cfg = {
      boss_forest: { bgm: 'boss', onWin: winForest },
      boss_ruins: { bgm: 'boss', onWin: winRuins },
      boss_canyon: { bgm: 'boss', onWin: winCanyon },
      boss_spire: { bgm: 'boss', onWin: winSpire },
    }[obj.id];
    R.startBattle({
      enemies: [obj.enemy], boss: obj.id, bgKey: S.map, bgm: cfg.bgm, canFlee: false, onWin: cfg.onWin,
    });
  };

  async function winForest() {
    const S = R.S;
    S.flags.bosses.boss_forest = true;
    S.flags.relics = Math.max(S.flags.relics, 1);
    await R.say('이야기', '모르간의 뒤틀린 가지가 스르르 풀리며, 작은 숲의 정령이 깊은 잠에 들었다.', null);
    await R.say('이야기', '✦ 기억의 조각 I — 「숲의 인장」을 얻었다!', null);
    await R.say('이야기', '숲 북쪽의 길이 열렸다. 마을 신관 아렌에게 가면 1차 전직을 할 수 있다. (Lv.3 이상)', null);
    R.endDialogue();
    R.setQuest(4, true);
    R.saveGame(true);
  }
  async function winRuins() {
    const S = R.S;
    S.flags.bosses.boss_ruins = true;
    S.flags.relics = Math.max(S.flags.relics, 2);
    await R.say('이야기', '크로노스의 거대한 시곗바늘이 멈추고, 탑 안에 흐르지 않던 시간이 다시 흐르기 시작했다.', null);
    await R.say('이야기', '✦ 기억의 조각 II — 「시간의 톱니」를 얻었다!', null);
    await R.say('이야기', '동쪽으로 난 문이 열렸다. Lv.7 이상이라면 신관 아렌에게서 2차 전직을 할 수 있다.', null);
    R.endDialogue();
    R.setQuest(8, true);
    R.saveGame(true);
  }
  async function winCanyon() {
    const S = R.S;
    S.flags.bosses.boss_canyon = true;
    S.flags.relics = Math.max(S.flags.relics, 3);
    await R.say('이야기', '이그니스의 불꽃 심장이 잦아들며, 재의 장막이 걷혔다.', null);
    await R.say('이야기', '✦ 기억의 조각 III — 「재의 성물」을 얻었다!', null);
    await R.say('이야기', '세 조각이 공명한다. 협곡 북쪽, 균열의 첨탑으로 향하자.', null);
    R.endDialogue();
    R.setQuest(11, true);
    R.saveGame(true);
  }
  async function winSpire(res) {
    R.S.flags.bosses.boss_spire = true;
    R.showEndingAndSave(!!(res && res.trueEnding));
  }

  // ---------- 엔딩 ----------
  R.showEndingAndSave = function (trueEnd) {
    const S = R.S;
    S.flags.ending = trueEnd ? 'true' : 'normal';
    S.flags.bosses.boss_spire = true;
    S.quest = 14;
    Snd.stopBgm();
    Snd.bgm(trueEnd ? 'ending' : 'title');
    R.endDialogue();
    $('ending-kicker').textContent = trueEnd ? 'TRUE ENDING' : 'ENDING';
    $('ending-title').textContent = trueEnd ? '「기억의 이름」' : '「잿빛 새벽」';
    $('ending-body').textContent = trueEnd
      ? `빛이 꺼져 가는 첨탑 위에서, 하율은 검을 내렸다.

아르케스 — 300년 전 황혼의 균열을 봉인한 네 번째 수호자.
봉인을 유지하기 위해 스스로 균열 속에 이름을 묻었던 그는,
기억을 잃고 타락한 것이 아니라 스스로 잊혀지길 택했던 것이다.

"아르케스. 당신은 잊히지 않았습니다."

이름을 되찾은 순간, 부서진 기억의 조각 세 개가 하나로 이어져 별빛이 되었다.
황혼의 균열은 다시 잠들었고, 여명의 마을 사람들은 그날의 약속을 떠올렸다.
누군가는 기억을 되찾았고, 누군가는 처음으로 이름을 불러 주었다.

그리고 지금 — 하율의 새로운 연대기가 시작된다.`
      : `마지막 일격이 첨탑의 심장을 갈랐다.
균열은 잠들었지만, 아르케스의 마지막 말은 바람에 흩어졌다.

"…이름…을…"

기억의 조각은 빛을 잃고 재가 되었다. 마을 사람들은 서로를 알아보지만,
무언가를 잃은 듯한 기분을 지울 수 없었다.
누군가의 기억을 꺼내 아무도 모르는 이의 이름을 불러 주었다면 —
다른 결말이 있었을지도 모른다.`;
    $('ending-credits').textContent = `재의 성역 : 픽셀 연대기\n기억의 조각 3/3 · Lv.${S.lv} ${R.CLASSES[S.classId].name}\n\n엔딩을 보셨습니다. 자유 탐험으로 계속 모험할 수 있어요.\n플레이해 주셔서 감사합니다!`;
    $('ending-screen').classList.remove('hidden');
    $('frame').dataset.mode = 'ending';
    R.scene = 'ending';
    R.saveGame(true);
  };
  R.closeEnding = function () {
    $('ending-screen').classList.add('hidden');
    $('frame').dataset.mode = 'play';
    R.scene = 'overworld';
    const S = R.S;
    S.quest = 14;
    const st = R.stats(); S.hp = st.maxHp; S.mp = st.maxMp;
    R.S.map = 'village'; R.S.px = 14; R.S.py = 15; R.S.dir = 'left';
    initAmbient('village');
    Snd.bgm('village');
    R.showBanner('여명의 마을', '자유 탐험');
    R.setPanel('hint');
    R.updateHUD();
    R.saveGame(true);
  };

  // ---------- 패배 ----------
  R.onDefeat = async function () {
    const S = R.S;
    S.gold = Math.floor(S.gold * 0.9);
    const st = R.stats(); S.hp = st.maxHp; S.mp = st.maxMp;
    S.map = 'village'; S.px = 14; S.py = 15; S.dir = 'left';
    R.mv.active = false;
    initAmbient('village');
    R.scene = 'overworld';
    $('frame').dataset.mode = 'play';
    R.setPanel('dialogue');
    await R.say('이야기', '기억이 흩어지려는 순간, 회복샘의 빛이 하율을 끌어당겼다…', null);
    await R.say('이야기', '여명의 마을에서 눈을 떴다. HP와 MP는 회복되었지만, 골드의 10%를 잃었다.', null);
    R.endDialogue();
    Snd.bgm('village');
    R.showBanner('여명의 마을', '다시 일어서자');
    R.updateHUD();
    R.saveGame(true);
  };

  // ---------- 오프닝 / 새 게임 ----------
  R.startNewGame = async function () {
    R.S = defaultState();
    R.playT = 0;
    R.recalc(true);
    $('title-screen').classList.add('hidden');
    $('menu-screen').classList.add('hidden');
    $('ending-screen').classList.add('hidden');
    $('frame').dataset.mode = 'play';
    R.scene = 'overworld';
    R.S.map = 'village'; R.S.px = 16; R.S.py = 13; R.S.dir = 'down';
    R.mv.active = false; R.trans.alpha = 0;
    R.onEnterMap('village');
    R.updateHUD();
    Snd.bgm('village');
    R.setPanel('dialogue');
    await R.say('이야기', '300년 전, 「황혼의 균열」이 세상을 삼킬 뻔했다. 네 명의 수호자가 목숨을 걸고 균열을 봉인했고, 세계는 평화를 되찾았다.', null);
    await R.say('이야기', '그러나 세월이 흐르며 수호자들의 유물이 흩어졌고, 다시 마력이 뒤틀리기 시작했다. 사람들은 소중한 기억을 하나씩 잃어 가고 있다.', null);
    await R.say('이야기', '여명의 마을, 견습 모험가 하율. 오늘도 평범한 하루가 시작되려는 찰나—', null);
    await R.say('이야기', '마을 광장에 나가 촌장 말든을 만나 보자. (이동: WASD/방향키 · 대화: Space/Z · 메뉴: Esc/M)', null);
    R.endDialogue();
    R.saveGame(true);
  };

  // ---------- 타이틀 ----------
  R.showTitle = function () {
    R.scene = 'title';
    $('frame').dataset.mode = 'title';
    $('title-screen').classList.remove('hidden');
    $('menu-screen').classList.add('hidden');
    $('ending-screen').classList.add('hidden');
    R.refreshTitle();
    Snd.bgm('title');
  };
  R.refreshTitle = function () {
    const btn = $('btn-continue');
    if (R.hasSave()) {
      btn.disabled = false;
      try {
        const p = JSON.parse(localStorage.getItem(SAVE_KEY));
        const c = R.CLASSES[p.classId] || R.CLASSES.apprentice;
        btn.textContent = `이어하기 — Lv.${p.lv} ${c.name}`;
      } catch (e) { btn.textContent = '이어하기'; }
    } else { btn.disabled = true; btn.textContent = '이어하기 (저장 없음)'; }
    $('btn-sound').textContent = `소리: ${Snd.on ? 'ON' : 'OFF'}`;
  };
  R.continueGame = async function () {
    if (!R.loadGame()) { R.showTitle(); return; }
    $('title-screen').classList.add('hidden');
    $('frame').dataset.mode = 'play';
    R.scene = 'overworld';
    R.mv.active = false; R.trans.alpha = 0;
    R.onEnterMap(R.S.map);
    R.updateHUD();
    Snd.bgm(R.MAP_META[R.S.map].bgm);
    R.setPanel('hint');
  };

  // ---------- 전투 시작 (battle.js가 구현) ----------
  R.startBattleEnemies = function (map) {
    const enc = R.ENCOUNTERS[map];
    if (!enc) return null;
    const pool = enc.list;
    const n = (R.S.lv >= 3 && Math.random() < 0.22) ? 2 : 1;
    const arr = [];
    for (let i = 0; i < n; i++) arr.push(pool[Math.floor(Math.random() * pool.length)]);
    return arr;
  };

  // ---------- 오버월드 업데이트 ----------
  R.update = function (dt) {
    const S = R.S; if (!S) return;
    if (R.scene !== 'overworld') return;
    R.playT += dt;
    R.mv.active && stepMove(dt);
    if (R.mv.active) return;
    if (R.dlg.active || R.menu.open || R.shop.open || R.trans.busy || R.dlg.active) return;
    let d = null;
    if (R.input.up) d = 'up'; else if (R.input.down) d = 'down'; else if (R.input.left) d = 'left'; else if (R.input.right) d = 'right';
    if (d) tryMove(d);
  };
  function tryMove(d) {
    const S = R.S;
    S.dir = d;
    const [dx, dy] = DIRV[d];
    const nx = S.px + dx, ny = S.py + dy;
    if (R.isWalkable(S.map, nx, ny)) {
      R.mv.active = true; R.mv.fx = S.px; R.mv.fy = S.py; R.mv.tx = nx; R.mv.ty = ny; R.mv.t = 0; R.mv.dur = 148; R.mv.dir = d;
    }
  }
  function stepMove(dt) {
    const mv = R.mv, S = R.S;
    mv.t += dt / mv.dur;
    if (mv.t >= 1) {
      mv.active = false;
      S.px = mv.tx; S.py = mv.ty; S.dir = mv.dir;
      onStepDone();
    }
  }
  function onStepDone() {
    const S = R.S;
    S.steps++;
    const ex = R.EXITS.find((e) => e.map === S.map && e.x === S.px && e.y === S.py);
    if (ex) {
      if (ex.lock && !S.flags.bosses[ex.lock]) {
        (async () => { await R.say('이야기', ex.lockMsg, null); R.endDialogue(); })();
        return;
      }
      R.enterMap(ex.to, ex.tx, ex.ty, ex.dir);
      return;
    }
    // 조우 판정
    const ch = R.tileAt(S.map, S.px, S.py);
    let enc = R.ENCOUNTERS[S.map];
    if (!enc) return;
    let inGrass = false;
    if (S.map === 'forest' || S.map === 'spire') inGrass = (ch === ',' || ch === 'x');
    else if (S.map === 'canyon') inGrass = (ch === 'x');
    else if (S.map === 'ruins') inGrass = ((ch === 'r' || ch === '_') && S.py <= 20);
    if (inGrass && S.steps - S.lastBattleStep >= 4 && Math.random() < enc.rate) {
      S.lastBattleStep = S.steps;
      const enemies = R.startBattleEnemies(S.map);
      if (enemies && enemies.length) {
        Snd.sfx('encounter');
        R.flash(0.6);
        R.startBattle({ enemies, boss: null, bgKey: S.map, bgm: enc.bgm, canFlee: true, onWin: async () => { R.saveGame(true); } });
      }
    }
  }

  // ---------- 오버월드 렌더 ----------
  R.buildingCanvas = {};
  R.buildAssets = function () {
    R.BUILDINGS.forEach((b) => { R.buildingCanvas[b.id] = Sp.buildBuilding(b); });
    R.npcsByIdMap();
  };

  function variantIndex(map, x, y, n) {
    if (n <= 1) return 0;
    return ((((x * 73856093) ^ (y * 19349663)) >>> 0) % n);
  }

  R.render = function (t) {
    const cvs = $('canvas'); const ctx = R._ctx || (R._ctx = cvs.getContext('2d'));
    ctx.imageSmoothingEnabled = false;
    const S = R.S;
    if (!S) return;
    const map = S.map, m = R.RPG_MAPS[map];
    const mw = m.w * 16, mh = m.h * 16;
    // player pixel pos
    let ppx = S.px * 16, ppy = S.py * 16;
    if (R.mv.active) {
      const k = R.mv.t;
      ppx = (R.mv.fx + (R.mv.tx - R.mv.fx) * k) * 16;
      ppy = (R.mv.fy + (R.mv.ty - R.mv.fy) * k) * 16;
    }
    const camX = clamp(Math.round(ppx + 8 - 240), 0, Math.max(0, mw - 480));
    const camY = clamp(Math.round(ppy + 8 - 135), 0, Math.max(0, mh - 270));
    R.camX = camX; R.camY = camY;

    ctx.fillStyle = '#0a0812'; ctx.fillRect(0, 0, 480, 270);

    // tiles
    const tx0 = Math.max(0, Math.floor(camX / 16)), tx1 = Math.min(m.w - 1, Math.ceil((camX + 480) / 16));
    const ty0 = Math.max(0, Math.floor(camY / 16)), ty1 = Math.min(m.h - 1, Math.ceil((camY + 270) / 16));
    const T = Sp.TILES;
    for (let ty = ty0; ty <= ty1; ty++) {
      const row = m.rows[ty];
      for (let tx = tx0; tx <= tx1; tx++) {
        let ch = row[tx];
        if (map === 'spire' && ch === ',') ch = 'X';
        const set = T[ch] || T['.'];
        let c;
        if (ch === 'w' || ch === 'L') c = set[Math.floor(t / 150) % set.length];
        else if (ch === 'V') c = set[Math.floor(t / 480) % set.length];
        else c = set[variantIndex(map, tx, ty, set.length)];
        ctx.drawImage(c, tx * 16 - camX, ty * 16 - camY);
      }
    }
    // buildings
    for (const b of R.BUILDINGS) {
      if (b.map !== map) continue;
      const bc = R.buildingCanvas[b.id];
      if (bc) ctx.drawImage(bc, b.x * 16 - camX, b.y * 16 - camY);
    }
    // entity list
    const ents = [];
    for (const n of R.NPCS) {
      if (n.map !== map) continue;
      ents.push({ kind: 'npc', y: n.y * 16 + 16, n });
    }
    for (const o of R.OBJECTS) {
      if (o.map !== map) continue;
      if (o.type === 'boss' && S.flags.bosses[o.id]) continue;
      ents.push({ kind: 'obj', y: o.y * 16 + 16, o });
    }
    ents.push({ kind: 'player', y: ppy + 16 });
    ents.sort((a, b) => a.y - b.y);

    for (const e of ents) {
      if (e.kind === 'npc') {
        const n = e.n;
        const sx = n.x * 16 - camX, sy = n.y * 16 + 16 - camY - 24;
        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(sx + 3, sy + 22, 10, 2);
        ctx.drawImage(Sp.humanoid(n.look, n.dir || 'down', 0), sx, sy);
        if (npcHasMark(n.id)) drawMark(ctx, sx + 6, sy - 8, t);
      } else if (e.kind === 'obj') {
        const o = e.o;
        const sx = o.x * 16 - camX, sy = o.y * 16 - camY;
        if (o.type === 'chest') drawChest(ctx, sx, sy, !!S.flags.chests[o.id]);
        else if (o.type === 'spring') drawSpring(ctx, sx, sy, t);
        else if (o.type === 'boss') drawBossEntity(ctx, o, sx, sy, t);
      } else {
        const look = R.heroLook();
        const dir = R.mv.active ? R.mv.dir : S.dir;
        const frame = R.mv.active ? (Math.floor(R.mv.t * 4) % 2) : 0;
        const sx = ppx - camX, sy = ppy + 16 - camY - 24;
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(sx + 3, sy + 22, 10, 2);
        if (look.aura) {
          ctx.fillStyle = look.aura;
          for (let i = 0; i < 4; i++) {
            const a = t / 520 + i * 1.57;
            const ax = Math.round(sx + 8 + Math.cos(a) * 11), ay = Math.round(sy + 12 + Math.sin(a * 1.3) * 12);
            ctx.globalAlpha = 0.45 + 0.3 * Math.sin(t / 180 + i); ctx.fillRect(ax, ay, 1, 1);
          }
          ctx.globalAlpha = 1;
        }
        ctx.drawImage(Sp.humanoid(look, dir, frame), sx, sy);
      }
    }

    // ambient particles
    drawAmbient(ctx, t, dtApprox());

    // dark edge vignette
    const grad = ctx.createRadialGradient(240, 135, 130, 240, 135, 290);
    grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 480, 270);

    // flash
    if (R.flashA > 0.01) {
      ctx.fillStyle = `rgba(255,250,235,${R.flashA})`; ctx.fillRect(0, 0, 480, 270);
      R.flashA *= 0.9;
    }
    // transition fade
    if (R.trans.alpha > 0.001) {
      ctx.fillStyle = `rgba(5,4,10,${R.trans.alpha})`; ctx.fillRect(0, 0, 480, 270);
    }
  };
  let lastT = 0;
  function dtApprox() { return 16; }

  function npcHasMark(id) {
    const S = R.S;
    if (id === 'elder' && S.quest <= 1) return true;
    if (id === 'priest' && (R.canEvolve(1) || R.canEvolve(2))) return true;
    if (id === 'lina' && S.quest <= 2) return true;
    if (id === 'kyle' && S.quest === 5) return true;
    if (id === 'pio' && (S.doll === 2 || (S.doll === 0 && S.quest >= 1))) return true;
    return false;
  }
  function drawMark(ctx, x, y, t) {
    const oy = Math.round(Math.sin(t / 220) * 1.5);
    ctx.fillStyle = '#0a0812'; ctx.fillRect(x - 1, y - 1 + oy, 6, 10);
    ctx.fillStyle = '#ffe06a'; ctx.fillRect(x, y + oy, 2, 5); ctx.fillRect(x, y + 6 + oy, 2, 2);
    ctx.fillStyle = '#b08a2a'; ctx.fillRect(x + 2, y + oy, 1, 5); ctx.fillRect(x + 2, y + 7 + oy, 1, 1);
  }
  function drawChest(ctx, sx, sy, opened) {
    if (!opened) {
      ctx.fillStyle = '#3e2716'; ctx.fillRect(sx + 1, sy + 4, 14, 11);
      ctx.fillStyle = '#9a6a32'; ctx.fillRect(sx + 2, sy + 5, 12, 9);
      ctx.fillStyle = '#c8964a'; ctx.fillRect(sx + 2, sy + 5, 12, 2);
      ctx.fillStyle = '#3e2716'; ctx.fillRect(sx + 2, sy + 9, 12, 1);
      ctx.fillStyle = '#ffd76a'; ctx.fillRect(sx + 7, sy + 8, 2, 3); ctx.fillStyle = '#7a5a10'; ctx.fillRect(sx + 7, sy + 9, 1, 1);
    } else {
      ctx.fillStyle = '#2e1e12'; ctx.fillRect(sx + 1, sy + 8, 14, 7);
      ctx.fillStyle = '#6e4a24'; ctx.fillRect(sx + 2, sy + 9, 12, 5);
      ctx.fillStyle = '#4a3018'; ctx.fillRect(sx + 2, sy + 3, 12, 3);
      ctx.fillStyle = '#1a120c'; ctx.fillRect(sx + 3, sy + 6, 10, 2);
    }
  }
  function drawSpring(ctx, sx, sy, t) {
    ctx.fillStyle = '#2b2440'; ctx.fillRect(sx, sy + 2, 16, 14);
    ctx.fillStyle = '#6a6284'; ctx.fillRect(sx + 1, sy + 3, 14, 12);
    ctx.fillStyle = '#4a4464'; ctx.fillRect(sx + 2, sy + 4, 12, 10);
    const c = Math.floor(t / 220) % 2 ? '#6fd8ff' : '#9fe8ff';
    ctx.fillStyle = '#256aa8'; ctx.fillRect(sx + 3, sy + 6, 10, 7);
    ctx.fillStyle = c; ctx.fillRect(sx + 4, sy + 7, 4, 1); ctx.fillRect(sx + 8, sy + 10, 3, 1);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(sx + 6 + (Math.floor(t / 300) % 4), sy + 8, 1, 1);
    ctx.fillStyle = '#c8b0ff'; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t / 250);
    ctx.fillRect(sx + 7, sy - 4, 2, 1); ctx.fillRect(sx + 4, sy - 7, 1, 1); ctx.fillRect(sx + 10, sy - 6, 1, 1);
    ctx.globalAlpha = 1;
  }
  function drawBossEntity(ctx, o, sx, sy, t) {
    const def = R.ENEMIES[o.enemy];
    const sz = Sp.ENEMY_SIZE[def.art.type];
    const sc = 2;
    const w = sz[0] * sc, h = sz[1] * sc;
    const bob = Math.round(Math.sin(t / 420) * 2);
    const dx = sx + 8 - Math.floor(w / 2), dy = sy + 16 - h + 2 + bob;
    // dark aura
    ctx.fillStyle = 'rgba(80,20,120,0.28)';
    ctx.fillRect(dx + 4, dy + h - 8, w - 8, 4); ctx.fillRect(dx, dy + h - 14, w, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(sx - 2, sy + 12, 20, 4);
    ctx.drawImage(Sp.enemyArt(def.art, 1), dx, dy, w, h);
    // sparkles
    ctx.fillStyle = def.art.c3;
    for (let i = 0; i < 3; i++) {
      const a = t / 600 + i * 2.1;
      ctx.globalAlpha = 0.4 + 0.4 * Math.sin(t / 200 + i * 2);
      ctx.fillRect(Math.round(sx + 8 + Math.cos(a) * (w * 0.55)), Math.round(dy + h * 0.45 + Math.sin(a) * (h * 0.4)), 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  function drawAmbient(ctx, t, dt) {
    if (!R.ambient || !R.ambient.length) return;
    for (const p of R.ambient) {
      const kind = p.kind;
      let x = p.x, y = p.y, col = '#fff', alpha = 0.7, w = p.size, h = p.size;
      if (kind === 'pollen') {
        x += Math.sin(t / 1400 + p.ph) * 14; y += Math.sin(t / 900 + p.ph * 2) * 8;
        col = '#ffe9a8'; alpha = 0.35 + 0.3 * Math.sin(t / 500 + p.ph);
      } else if (kind === 'leaves') {
        p.y += p.sp * 0.5 + 0.3; p.x += Math.sin(t / 700 + p.ph) * 0.7 - 0.3;
        if (p.y > 280) { p.y = -4; p.x = (p.x + 197) % 480; }
        x = p.x; y = p.y; col = p.size > 1 ? '#d8a04a' : '#6fbf5a'; alpha = 0.8; w = 2; h = 2;
      } else if (kind === 'dust') {
        x += Math.sin(t / 1800 + p.ph) * 10; y += Math.cos(t / 2200 + p.ph) * 6; col = '#b8b0d0'; alpha = 0.25 + 0.2 * Math.sin(t / 600 + p.ph);
      } else if (kind === 'embers') {
        p.y -= p.sp * 0.9; p.x += Math.sin(t / 600 + p.ph) * 0.8;
        if (p.y < -4) { p.y = 274; p.x = (p.x + 311) % 480; }
        x = p.x; y = p.y; col = p.size > 1 ? '#ffd24a' : '#ff8a3a'; alpha = 0.5 + 0.4 * Math.sin(t / 200 + p.ph);
      } else if (kind === 'rift') {
        p.y -= p.sp * 0.7; p.x += Math.sin(t / 800 + p.ph) * 0.6;
        if (p.y < -4) { p.y = 274; p.x = (p.x + 271) % 480; }
        x = p.x; y = p.y; col = p.size > 1 ? '#e0c8ff' : '#9a7ae8'; alpha = 0.45 + 0.45 * Math.sin(t / 300 + p.ph);
      }
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h);
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 타이틀 배경 렌더 ----------
  const titleStars = (() => {
    let s = 987654321; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    return Array.from({ length: 70 }, () => ({ x: rnd() * 480, y: rnd() * 150, ph: rnd() * 6.28, sp: 0.3 + rnd() * 0.8, sz: rnd() < 0.2 ? 2 : 1 }));
  })();
  const titleEmbers = (() => {
    let s = 1234567; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    return Array.from({ length: 40 }, () => ({ x: rnd() * 480, y: rnd() * 270, sp: 6 + rnd() * 16, ph: rnd() * 6.28, sz: rnd() < 0.3 ? 2 : 1 }));
  })();
  R.renderTitle = function (t) {
    const cvs = $('canvas'); const ctx = R._ctx || (R._ctx = cvs.getContext('2d'));
    ctx.imageSmoothingEnabled = false;
    // sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, 270);
    sky.addColorStop(0, '#060513'); sky.addColorStop(0.3, '#120e30'); sky.addColorStop(0.55, '#2a1a56');
    sky.addColorStop(0.68, '#5a2868'); sky.addColorStop(0.78, '#2a1440'); sky.addColorStop(1, '#0a0818');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 480, 270);
    // distant stars haze stripes
    ctx.fillStyle = 'rgba(180,140,255,0.05)';
    for (let i = 0; i < 5; i++) ctx.fillRect(0, 120 + i * 8, 480, 2);
    // stars
    for (const s of titleStars) {
      ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(t / 900 * s.sp + s.ph));
      ctx.fillStyle = s.sz > 1 ? '#d8c8ff' : '#a89ad0';
      ctx.fillRect(Math.round(s.x), Math.round(s.y), s.sz, s.sz);
    }
    ctx.globalAlpha = 1;
    // rift moon
    const cx = 240, cy = 58;
    for (let r = 66; r > 0; r -= 6) {
      ctx.globalAlpha = 0.045 + 0.012 * Math.sin(t / 600 + r);
      ctx.fillStyle = '#a86aff';
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#1a0e2e'; ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a4ae0'; ctx.beginPath(); ctx.arc(cx, cy, 27, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c89aff'; ctx.beginPath(); ctx.arc(cx - 5, cy - 5, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f0e0ff'; ctx.beginPath(); ctx.arc(cx - 9, cy - 9, 10, 0, Math.PI * 2); ctx.fill();
    // crack across moon
    ctx.fillStyle = '#3a1e66';
    ctx.fillRect(cx - 2, cy - 20, 2, 13); ctx.fillRect(cx - 4, cy - 9, 6, 2); ctx.fillRect(cx, cy - 7, 2, 14); ctx.fillRect(cx - 4, cy + 6, 6, 2);
    // spire silhouette
    const drawSpire = (sx, base, w, hgt, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(sx - w / 2, base - hgt, w, hgt);
      ctx.fillRect(sx - w / 2 - 3, base - hgt + 8, w + 6, 4);
      ctx.fillRect(sx - w * 0.2, base - hgt - 18, w * 0.4, 20);
      ctx.fillRect(sx - 2, base - hgt - 34, 4, 18);
      ctx.fillRect(sx - 8, base - hgt - 30, 16, 3);
    };
    drawSpire(240, 214, 26, 112, '#120c26');
    drawSpire(205, 214, 12, 58, '#160f2e');
    drawSpire(276, 214, 12, 68, '#160f2e');
    // spire windows
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#ffd76a' : '#b06aff';
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t / 400 + i);
      ctx.fillRect(238, 112 + i * 18, 4, 5);
    }
    ctx.globalAlpha = 1;
    // mountain / ground silhouette
    ctx.fillStyle = '#0a0818';
    ctx.beginPath(); ctx.moveTo(0, 214);
    ctx.lineTo(60, 190); ctx.lineTo(120, 205); ctx.lineTo(180, 196); ctx.lineTo(240, 214);
    ctx.lineTo(310, 194); ctx.lineTo(380, 208); ctx.lineTo(440, 188); ctx.lineTo(480, 204);
    ctx.lineTo(480, 270); ctx.lineTo(0, 270); ctx.closePath(); ctx.fill();
    // hero silhouette on hill
    ctx.fillStyle = '#06050e'; ctx.fillRect(120, 200, 10, 16); ctx.fillRect(121, 194, 8, 8); ctx.fillRect(126, 188, 2, 10);
    // embers
    for (const e of titleEmbers) {
      e.y -= e.sp * 0.016; e.x += Math.sin(t / 900 + e.ph) * 0.15;
      if (e.y < -4) { e.y = 274; }
      ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(t / 500 + e.ph));
      ctx.fillStyle = e.sz > 1 ? '#ffd76a' : '#b06aff';
      ctx.fillRect(Math.round(e.x), Math.round(e.y), e.sz, e.sz);
    }
    ctx.globalAlpha = 1;
  };

  // ---------- 초기화 ----------
  R.init = function () {
    R.buildAssets();
    // 소리 설정
    try {
      const s = localStorage.getItem(SOUND_KEY);
      if (s === '0') { Snd.on = false; Snd.setEnabled(false); }
      else { Snd.on = true; }
    } catch (e) { }
    document.querySelectorAll('#menu-tabs .tab-btn').forEach((b) => {
      b.addEventListener('click', () => R.setMenuTab(b.dataset.tab));
    });
    $('btn-menu-close').addEventListener('click', () => R.closeMenu());
    $('btn-shop-close').addEventListener('click', () => R.closeShop());
    $('shop-list').addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b || b.disabled) return;
      R.buy(b.dataset.buy, b.dataset.kind);
    });
    $('menu-body').addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      const d = b.dataset;
      if (d.use) { R.useItemMenu(d.use); return; }
      if (d.equip) { R.equipFromMenu(d.equip); return; }
      if (d.unequip) { R.unequipSlot(d.unequip); Snd.sfx('cancel'); R.updateHUD(); R.renderMenu(); return; }
      if (d.mact === 'save') { R.saveGame(); Snd.sfx('confirm'); R.renderMenu(); R.toast('모험을 저장했다.'); return; }
      if (d.mact === 'title') {
        if (!R.menu.exitArm) { R.menu.exitArm = true; R.renderMenu(); return; }
        R.closeMenu(); R.saveGame(true); R.showTitle();
      }
    });
    // 타이틀 버튼
    $('btn-new').addEventListener('click', async () => {
      Snd.init(); Snd.sfx('confirm');
      if (R.hasSave()) {
        // 기존 세이브 덮어쓰기 확인
        $('title-help').classList.remove('hidden');
        $('title-help').innerHTML = '이미 저장된 모험이 있어요. 새 게임을 시작하면 기존 저장을 덮어씁니다. 한 번 더 누르면 시작합니다!';
        $('btn-new').dataset.armed = '1';
        if (R._newArm) { R._newArm = false; $('btn-new').textContent = '새 게임'; delete $('btn-new').dataset.armed; R.startNewGame(); return; }
        R._newArm = true;
        return;
      }
      R.startNewGame();
    });
    $('btn-continue').addEventListener('click', async () => { Snd.init(); Snd.sfx('confirm'); await R.continueGame(); });
    $('btn-sound').addEventListener('click', () => {
      Snd.init();
      Snd.setEnabled(!Snd.on);
      try { localStorage.setItem(SOUND_KEY, Snd.on ? '1' : '0'); } catch (e) { }
      $('btn-sound').textContent = `소리: ${Snd.on ? 'ON' : 'OFF'}`;
      Snd.sfx('cursor');
      if (R.S) R.S.soundOn = Snd.on;
    });
    $('btn-help').addEventListener('click', () => { $('title-help').classList.toggle('hidden'); Snd.sfx('cursor'); });
    $('btn-ending-close').addEventListener('click', () => { Snd.sfx('confirm'); R.closeEnding(); });
    // 대화창 클릭으로 진행
    $('dialogue').addEventListener('click', (ev) => {
      if (ev.target.closest('#dlg-choices')) return;
      if (R.dlg.active) R.advanceDialogue();
    });
    // 캔버스 클릭 (전투 타겟 지정 / 대화 진행)
    $('canvas').addEventListener('click', (ev) => {
      const rect = $('canvas').getBoundingClientRect();
      const x = (ev.clientX - rect.left) / rect.width * 480, y = (ev.clientY - rect.top) / rect.height * 270;
      if (R.scene === 'battle' && R.Battle && R.Battle.clickAt) R.Battle.clickAt(x, y);
    });
    R.showTitle();
  };

  // 테스트 훅(URL ?test=1 일 때만 main.js가 연결)
})();
