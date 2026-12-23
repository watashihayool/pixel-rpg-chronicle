// ============================================================
//  모험왕국 — 진입점 · 입력(PC/모바일) · 루프 · 타이틀 배경
// ============================================================
(function () {
  const AK = window.AK;
  const A = AK.Art, G = AK.G, UI = AK.UI, Snd = AK.Sound;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // ---------------- 타이틀 배경 애니메이션 ----------------
  function renderTitleScene(c, t) {
    const W = 640, H = 360;
    c.imageSmoothingEnabled = false;
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#7fd0ff'); g.addColorStop(0.55, '#c9f0ff'); g.addColorStop(1, '#fff2c8');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // sun
    c.fillStyle = 'rgba(255,250,200,0.6)'; c.beginPath(); c.ellipse(520, 72, 46, 46, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,235,0.92)'; c.beginPath(); c.ellipse(520, 72, 32, 32, 0, 0, Math.PI * 2); c.fill();
    // clouds
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 150 + t * 0.012 * (1 + i % 2)) % 780) - 70, cy = 36 + (i * 47) % 80;
      c.fillStyle = 'rgba(255,255,255,0.95)';
      for (const [ox, oy, rx, ry] of [[0, 0, 28, 12], [-20, 5, 17, 9], [20, 5, 20, 9], [4, -5, 15, 8]]) { c.beginPath(); c.ellipse(cx + ox, cy + oy, rx, ry, 0, 0, Math.PI * 2); c.fill(); }
    }
    // far hills
    for (let i = 0; i < 8; i++) {
      const hx = ((i * 180 - t * 0.004) % 1440 + 1440) % 1440 - 120;
      c.fillStyle = '#a8d8b0'; c.beginPath(); c.ellipse(hx, 280, 130, 86, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#93c8a0'; c.beginPath(); c.ellipse(hx + 70, 286, 90, 62, 0, 0, Math.PI * 2); c.fill();
    }
    // mid hills + houses
    for (let i = 0; i < 7; i++) {
      const hx = ((i * 210 - t * 0.009) % 1470 + 1470) % 1470 - 140;
      c.fillStyle = '#6fb86a'; c.beginPath(); c.ellipse(hx, 330, 140, 74, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#82c878'; c.beginPath(); c.ellipse(hx + 60, 322, 90, 56, 0, 0, Math.PI * 2); c.fill();
      if (i % 2 === 0) {
        const bx = hx - 26, by = 274;
        c.fillStyle = '#f4e2bc'; c.fillRect(bx, by, 34, 26); c.fillStyle = '#d86a4a'; c.beginPath(); c.moveTo(bx - 6, by); c.lineTo(bx + 17, by - 16); c.lineTo(bx + 40, by); c.closePath(); c.fill();
        c.fillStyle = '#a8703c'; c.fillRect(bx + 13, by + 10, 8, 16); c.fillStyle = '#bfe8ff'; c.fillRect(bx + 4, by + 8, 7, 7); c.fillRect(bx + 24, by + 8, 7, 7);
        c.fillStyle = '#8a5a34'; c.fillRect(bx + 30, by - 26, 5, 14); c.fillStyle = '#98888a'; c.fillRect(bx + 29, by - 28, 7, 4);
      }
      if (i % 3 === 1) {
        const tx = hx + 62, ty = 286;
        c.fillStyle = '#8a5a34'; c.fillRect(tx, ty, 6, 26); c.fillStyle = '#3f9a3c'; c.beginPath(); c.ellipse(tx + 3, ty - 6, 22, 18, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#5fbf4a'; c.beginPath(); c.ellipse(tx, ty - 10, 13, 10, 0, 0, Math.PI * 2); c.fill();
      }
    }
    // ground
    c.fillStyle = '#6cc44a'; c.fillRect(0, 312, W, 48);
    c.fillStyle = '#8fe066'; c.fillRect(0, 312, W, 6);
    c.fillStyle = '#4f9a3c'; c.fillRect(0, 318, W, 4);
    for (let i = 0; i < 60; i++) { const fx = (i * 23) % W, s = Math.sin(t / 700 + i) * 2; c.fillStyle = i % 4 === 0 ? '#ffe07a' : i % 4 === 1 ? '#ff9ab0' : '#3f8f34'; c.fillRect(fx + s, 314 + (i % 3) * 4, 3, i % 4 < 2 ? 4 : 3); }
    // hero & slime standing
    const hero = A.heroFrame('idle', Math.floor(t / 360) % 4, Object.assign(A.defaultGear(), { weapon: 'wood', top: 'top_cloth', cape: 'cloak_init' }));
    c.save(); c.imageSmoothingEnabled = false;
    c.fillStyle = 'rgba(40,24,10,0.25)'; c.beginPath(); c.ellipse(200, 332, 18, 5, 0, 0, Math.PI * 2); c.fill();
    c.drawImage(hero, 0, 0, 48, 64, 176, 268, 48, 64); c.restore();
    const slime = document.createElement('canvas'); // draw slime via A.drawMonster on temp? draw directly:
    c.save(); c.translate(262, 334); c.imageSmoothingEnabled = false;
    A.drawMonster(c, 'slime', t, { state: 'idle', animT: 0, hurt: 0 });
    c.restore();
    c.save(); c.translate(110, 334); c.scale(-1, 1); c.imageSmoothingEnabled = false;
    A.drawMonster(c, 'snail', t, { state: 'idle', animT: 0, hurt: 0 }); c.restore();
    // butterflies
    for (let i = 0; i < 5; i++) {
      const bx = 60 + i * 118 + Math.sin(t / 800 + i * 2) * 40, by = 210 + Math.cos(t / 600 + i) * 22;
      const fl = Math.sin(t / 90 + i * 3);
      c.fillStyle = i % 2 ? '#fff0a0' : '#ffb0d0'; c.fillRect(bx - 3, by, 3, 2 + Math.abs(fl) * 2); c.fillRect(bx + 1, by, 3, 2 + Math.abs(fl) * 2);
    }
    // vinette
    const vg = c.createRadialGradient(320, 180, 200, 320, 180, 430);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(70,36,10,0.25)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  }

  // ---------------- 입력: PC ----------------
  const KEYS = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], run: ['ShiftLeft', 'ShiftRight'] };
  function active() { return G.scene === 'play'; }
  function modalOpen() { return !document.getElementById('modal').classList.contains('hidden') || !document.getElementById('npc-dialog').classList.contains('hidden'); }

  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (!active()) {
      if (e.code === 'Enter' && G.scene === 'title') { const b = document.getElementById('btn-new'); if (b) b.click(); }
      return;
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) { if (KEYS.left.includes(e.code)) G.keys.left = true; if (KEYS.right.includes(e.code)) G.keys.right = true; if (KEYS.down.includes(e.code)) G.keys.down = true; return; }
    if (modalOpen()) {
      if (e.code === 'Escape') { if (UI.modal.kind) UI.closeModal(); else UI.closeNpc(); }
      if (e.code === 'KeyI' && UI.modal.kind === 'inventory') UI.closeModal();
      return;
    }
    for (const k in KEYS) if (KEYS[k].includes(e.code)) { G.keys[k] = true; }
    if (KEYS.up.includes(e.code)) { if (!G.p || !G.p.climb) G.pressUp(); else G.pressUp(); }
    switch (e.code) {
      case 'Space': G.jumpQueued = true; break;
      case 'KeyX': G.trySkill('basic'); flashSlot('basic'); break;
      case 'KeyQ': G.trySkill('q'); flashSlot('q'); break;
      case 'KeyE': G.trySkill('e'); flashSlot('e'); break;
      case 'KeyR': G.trySkill('r'); flashSlot('r'); break;
      case 'KeyF': G.trySkill('f'); flashSlot('f'); break;
      case 'KeyZ': G.pickup(); break;
      case 'KeyI': UI.openModal('inventory'); break;
      case 'KeyK': UI.openModal('skills'); break;
      case 'KeyC': UI.openModal('character'); break;
      case 'KeyJ': UI.openModal('quests'); break;
      case 'KeyM': UI.openModal('world'); break;
      case 'Escape': UI.openModal('settings'); break;
      case 'Enter': { const ci = document.getElementById('chat-input'); ci.focus(); break; }
    }
  });
  window.addEventListener('keyup', (e) => {
    for (const k in KEYS) if (KEYS[k].includes(e.code)) G.keys[k] = false;
  });
  window.addEventListener('blur', () => { G.keys.left = G.keys.right = G.keys.up = G.keys.down = G.keys.run = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.scene === 'play') G.save(true); });
  window.addEventListener('beforeunload', () => { if (G.scene === 'play') G.save(true); });

  function flashSlot(id) { const el = document.querySelector(`#quick-bar .qslot[data-skill="${id}"]`); if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } }

  // ---------------- 입력: 모바일 터치 ----------------
  document.querySelectorAll('#touch [data-key]').forEach((b) => {
    const key = b.dataset.key;
    const down = (e) => {
      e.preventDefault(); Snd.init();
      if (G.scene !== 'play' || G.paused) return;
      b.classList.add('on');
      if (key === 'left' || key === 'right' || key === 'down') { G.keys[key] = true; }
      else if (key === 'up') { G.keys.up = true; G.pressUp(); }
      else if (key === 'jump') { G.jumpQueued = true; }
      else if (key === 'attack') { G.trySkill('basic'); flashSlot('basic'); }
      else if (key === 'pickup') { G.pickup(); }
    };
    const up = (e) => {
      b.classList.remove('on');
      if (key === 'left' || key === 'right' || key === 'up' || key === 'down') G.keys[key] = false;
    };
    b.addEventListener('pointerdown', down);
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });
  document.querySelectorAll('#touch [data-skill]').forEach((b) => {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault(); Snd.init(); if (G.scene !== 'play' || G.paused) return;
      G.trySkill(b.dataset.skill); flashSlot(b.dataset.skill);
    });
  });
  document.getElementById('stage').addEventListener('pointerdown', () => { Snd.init(); }, { passive: true });

  // ---------------- 루프 ----------------
  let last = performance.now(), acc = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (G.scene === 'play' && G.S && G.p) {
      if (!G.paused) {
        acc += dt; let steps = 0;
        while (acc >= 1 / 60 && steps < 4) { G.update(1 / 60); acc -= 1 / 60; steps++; }
        if (steps >= 4) acc = 0;
      }
      if (G.map) AK.Render.render(ctx, now);
      UI.tickCharPreview();
    } else {
      renderTitleScene(ctx, now);
    }
    requestAnimationFrame(frame);
  }

  // ---------------- 부트 ----------------
  function boot() {
    A.buildTiles();
    UI.init();
    // 저장된 설정(사운드) 반영
    try {
      const raw = localStorage.getItem(AK.SAVE_KEY);
      if (raw) { const s = JSON.parse(raw); if (s.settings) { Snd.bgmOn = s.settings.bgm !== false; Snd.sfxOn = s.settings.sfx !== false; } }
    } catch (e) { }
    UI.showTitle();
    requestAnimationFrame(frame);
  }

  // ---------------- 자동 검증용 훅 (게임 UI에는 노출되지 않음, window.__AK__로만 접근) ----------------
  window.__AK__ = {
    G, UI, A, Snd, AK,
    startNew(name) { document.getElementById('title-name').value = name || '하율'; document.getElementById('btn-new').click(); document.getElementById('btn-create-go').click(); },
    continueGame() { document.getElementById('btn-continue').click(); },
    teleport(mapId, tx, ty) { G.loadMap(mapId, tx, ty); G.p.x = tx * 32 + 16; G.p.y = ty * 32 + 32; G.p.vx = 0; G.p.vy = 0; Snd.bgm(AK.MAPS[mapId].bgm); UI.refreshAll(); },
    setLevel(lv) { const S = G.S; S.lv = lv; S.statPoints += (lv - 1) * 3; const st = G.calcStats(); S.hp = st.maxHp; S.mp = st.maxMp; UI.refreshAll(); },
    heal() { const st = G.calcStats(); G.S.hp = st.maxHp; G.S.mp = st.maxMp; UI.refreshAll(); },
    give(id, n) { G.addItem(id, n || 1); UI.refreshAll(); },
    equipById(id) { const i = G.S.inventory.findIndex((it) => it.id === id); if (i >= 0) UI.equipInv(i); },
    acceptQuest(id) { G.acceptQuest(id); },
    completeQuest(id) { G.completeQuest(id); },
    killAll() { for (const m of G.monsters.slice()) if (!m.dead) G.killMonster(m); },
    state() {
      const S = G.S; if (!S) return { scene: G.scene };
      return {
        scene: G.scene, map: G.mapId, x: Math.round(G.p.x), y: Math.round(G.p.y), lv: S.lv, exp: S.exp, hp: Math.round(S.hp), mp: Math.round(S.mp),
        gold: S.gold, inv: S.inventory.length, equip: Object.fromEntries(Object.entries(S.equip).map(([k, v]) => [k, v ? v.id + (v.enh ? '+' + v.enh : '') : null])),
        gear: AK.ART_GEAR, quests: S.quests, boss: G.boss ? { hp: Math.round(G.boss.hp), phase: G.boss.phase, state: G.boss.state } : null,
        monsters: G.monsters.filter((m) => !m.dead).length, drops: G.drops.length, paused: G.paused,
        modal: UI.modal.kind, npc: G.npc,
      };
    },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
