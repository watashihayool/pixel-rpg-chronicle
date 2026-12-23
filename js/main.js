// ============================================================
//  재의 성역 : 픽셀 연대기 — 입력 / 루프 / 부트
// ============================================================
(function () {
  const R = window.RPG;
  const Snd = R.Sound;
  const $ = (id) => document.getElementById(id);

  // ---------- 키보드 ----------
  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  };

  function firstGesture() { Snd.init(); }

  window.addEventListener('keydown', (e) => {
    Snd.init();
    const dir = KEYMAP[e.code];
    if (dir) {
      e.preventDefault();
      if (!e.repeat) R.input[dir] = true;
      return;
    }
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyZ') {
      e.preventDefault();
      if (!e.repeat) R.pressConfirm();
      return;
    }
    if (e.code === 'Escape' || e.code === 'KeyX' || e.code === 'KeyM') {
      e.preventDefault();
      if (!e.repeat) R.pressCancel();
      return;
    }
    const m = /^Digit([1-9])$/.exec(e.code);
    if (m && R.dlg.choices) {
      const b = document.querySelector(`#dlg-choices button[data-act="choice-${+m[1] - 1}"]`);
      if (b) b.click();
    }
  });
  window.addEventListener('keyup', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) R.input[dir] = false;
  });
  window.addEventListener('blur', () => { R.input.up = R.input.down = R.input.left = R.input.right = false; });

  // ---------- 터치 ----------
  function bindTouch() {
    document.querySelectorAll('.dbtn').forEach((btn) => {
      const dir = btn.dataset.dir;
      const on = (e) => { e.preventDefault(); Snd.init(); R.input[dir] = true; btn.classList.add('on'); };
      const off = () => { R.input[dir] = false; btn.classList.remove('on'); };
      btn.addEventListener('pointerdown', on);
      btn.addEventListener('pointerup', off);
      btn.addEventListener('pointercancel', off);
      btn.addEventListener('pointerleave', off);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    const a = $('btn-a'), b = $('btn-b');
    if (a) a.addEventListener('click', (e) => { e.preventDefault(); Snd.init(); R.pressConfirm(); });
    if (b) b.addEventListener('click', (e) => { e.preventDefault(); Snd.init(); R.pressCancel(); });
  }
  document.addEventListener('pointerdown', firstGesture, { once: true });

  // ---------- 루프 ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(48, now - last);
    last = now;
    try {
      if (R.scene === 'title') {
        R.renderTitle(now);
      } else if (R.scene === 'battle') {
        R.Battle.render(now);
      } else if (R.S) {
        if (R.scene === 'overworld') R.update(dt);
        R.render(now);
      }
    } catch (err) {
      // 렌더 오류가 나도 루프는 유지하되 콘솔에 남긴다
      console.error(err);
    }
    requestAnimationFrame(frame);
  }

  // ---------- 테스트 훅 (?test=1 에서만) ----------
  function installTestHook() {
    const T = window.__RPG_TEST__ = {};
    T.state = () => R.S;
    T.instant = (v) => { R.dlgInstant = v !== false; };
    T.level = (n) => { R.S.lv = n; R.recalc(true); R.updateHUD(); };
    T.relics = (n) => { R.S.flags.relics = n; R.updateHUD(); };
    T.quest = (n) => { R.S.quest = n; R.updateHUD(); };
    T.gold = (n) => { R.S.gold = n; R.updateHUD(); };
    T.heal = () => { const st = R.stats(); R.S.hp = st.maxHp; R.S.mp = st.maxMp; R.updateHUD(); };
    T.item = (id, n) => { R.addItem(id, n || 1); R.updateHUD(); };
    T.equip = (id) => { R.addEquip(id); R.equipItem(id); R.updateHUD(); };
    T.teleport = (map, x, y, dir) => { R.S.map = map; R.S.px = x; R.S.py = y; R.S.dir = dir || 'down'; R.mv.active = false; R.onEnterMap(map); R.updateHUD(); };
    T.setPos = (x, y, dir) => { R.S.px = x; R.S.py = y; if (dir) R.S.dir = dir; };
    T.talk = async (id) => { const npc = R.npcById[id] || R.NPCS.find((n) => n.id === id); if (npc) await R.talkTo(npc); };
    T.interact = async () => { await R.interact(); };
    T.confirm = () => R.pressConfirm();
    T.cancel = () => R.pressCancel();
    T.choose = (i) => { const b = document.querySelector(`#dlg-choices button[data-act="choice-${i}"]`); if (b) b.click(); return !!b; };
    T.evolve = async (id) => { const tier = R.CLASSES[id].tier; await R.performChange(id, tier); };
    T.openClassChange = async (tier) => { R.endDialogue(); await R.openClassChange(tier); };
    T.battle = (enemies, opts) => { R.startBattle(Object.assign({ enemies, bgKey: R.S.map, bgm: 'battle', canFlee: true }, opts || {})); };
    T.boss = async (bossId) => { const o = R.OBJECTS.find((x) => x.id === bossId); if (o) await R.engageBoss(o); };
    T.battleState = () => R.Battle.active ? { enemies: R.Battle.enemies.map((e) => ({ name: e.name, hp: e.hp, maxHp: e.maxHp, alive: e.alive, phase: e.phase, x: e.bx, y: e.by, scale: e.scale })), player: { hp: R.Battle.player.hp, mp: R.Battle.player.mp, maxHp: R.Battle.player.maxHp, maxMp: R.Battle.player.maxMp }, awaiting: R.Battle.awaiting, canSpecial: document.querySelector('#battle-cmds [data-act="b-special"]') ? true : false, result: R.Battle.result } : null;
    T.setBossHp = (pct) => { R.Battle.enemies.forEach((e) => { if (e.alive) { e.hp = Math.max(1, Math.round(e.maxHp * pct)); } }); };
    T.killAll = () => { R.Battle.enemies.forEach((e) => { if (e.alive) { e.hp = 1; } }); };
    T.tank = (hp) => { R.Battle.enemies.forEach((e) => { e.maxHp = hp; e.hp = hp; e.alive = true; }); };
    T.rage = () => { R.Battle.player.hp = R.Battle.player.maxHp; R.Battle.player.mp = R.Battle.player.maxMp; };
    T.classList = () => Object.keys(R.CLASSES);
    T.renderScene = () => R.scene;
    T.menuTab = (t) => R.setMenuTab(t);
  }

  // ---------- 부트 ----------
  function boot() {
    R.Sprites.buildTiles();
    R.init();
    bindTouch();
    requestAnimationFrame((t) => { last = t; frame(t); });
    if (location.search.includes('test')) installTestHook();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
