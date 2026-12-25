// ============================================================
//  모험왕국 v2.1 — 진입점 · 입력(PC/모바일) · 루프 · 타이틀 배경
// ============================================================
(function () {
  const AK = window.AK;
  const A = AK.Art, G = AK.G, UI = AK.UI, Snd = AK.Sound;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const $ = (id) => document.getElementById(id);

  // ---------------- 타이틀 배경 애니메이션 (깔끔한 플랫 풍경) ----------------
  function renderTitleScene(c, t) {
    const W = 640, H = 360;
    c.imageSmoothingEnabled = false;
    // 하늘
    const g = c.createLinearGradient(0, 0, 0, 330);
    g.addColorStop(0, '#78c0e6'); g.addColorStop(0.6, '#b8e2ee'); g.addColorStop(1, '#eef6e8');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // 해
    const sx = 520, sy = 70;
    const sg = c.createRadialGradient(sx, sy, 10, sx, sy, 86);
    sg.addColorStop(0, 'rgba(255,250,220,.6)'); sg.addColorStop(1, 'rgba(255,250,220,0)');
    c.fillStyle = sg; c.fillRect(sx - 86, sy - 86, 172, 172);
    c.fillStyle = '#fff8dc'; c.beginPath(); c.arc(sx, sy, 24, 0, Math.PI * 2); c.fill();
    // 구름 (3개, 단색 실루엣)
    const cloud = (cx, cy, s) => {
      c.fillStyle = 'rgba(255,255,255,.82)';
      c.beginPath(); c.ellipse(cx, cy, 34 * s, 12 * s, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(cx - 14 * s, cy - 6 * s, 16 * s, 11 * s, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(cx + 12 * s, cy - 8 * s, 19 * s, 12 * s, 0, 0, Math.PI * 2); c.fill();
    };
    for (const [bx, by, s] of [[110, 52, 0.9], [330, 38, 0.72], [520, 96, 0.6]]) {
      const cx = ((bx + t * 0.006 * (1 + (bx % 3) * 0.15)) % 760 + 760) % 760 - 60;
      cloud(cx, by, s);
    }
    // 먼 언덕 (2색 면)
    for (let i = 0; i < 7; i++) {
      const hx = ((i * 210 - t * 0.004) % 1470 + 1470) % 1470 - 110;
      c.fillStyle = '#b7dcc7'; c.beginPath(); c.ellipse(hx, 296, 160, 84, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#c6e4d2'; c.beginPath(); c.ellipse(hx + 40, 288, 96, 52, 0, 0, Math.PI * 2); c.fill();
    }
    // 중경 언덕 + 작은 마을
    const houseAt = (x, y) => {
      c.fillStyle = '#f2e6c8'; c.fillRect(x, y, 30, 26);
      c.fillStyle = '#dccba6'; c.fillRect(x + 24, y, 6, 26);
      c.fillStyle = '#c46a48'; c.beginPath(); c.moveTo(x - 5, y); c.lineTo(x + 15, y - 12); c.lineTo(x + 35, y); c.closePath(); c.fill();
      c.fillStyle = '#8a5a36'; c.fillRect(x + 11, y + 11, 8, 15);
      c.fillStyle = '#bfe4f8'; c.fillRect(x + 4, y + 6, 6, 6); c.fillRect(x + 21, y + 6, 6, 6);
    };
    const treeAt = (x, y, s) => {
      c.fillStyle = '#7a5230'; c.fillRect(x - 2 * s, y - 1, 4 * s, 20 * s);
      c.fillStyle = '#4f9c4c'; c.beginPath(); c.arc(x, y - 8 * s, 16 * s, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#6ab860'; c.beginPath(); c.arc(x - 4 * s, y - 14 * s, 11 * s, 0, Math.PI * 2); c.fill();
    };
    const millAt = (x, y) => {
      c.fillStyle = '#eadcc0'; c.fillRect(x - 7, y - 34, 14, 34);
      c.fillStyle = '#c8b492'; c.fillRect(x + 2, y - 34, 5, 34);
      c.fillStyle = '#b06a44'; c.beginPath(); c.moveTo(x - 10, y - 34); c.lineTo(x, y - 43); c.lineTo(x + 10, y - 34); c.closePath(); c.fill();
      const rot = t / 1800;
      for (let k = 0; k < 4; k++) { c.save(); c.translate(x, y - 36); c.rotate(rot + k * Math.PI / 2); c.fillStyle = '#f6ecd6'; c.fillRect(0, -2, 22, 4); c.restore(); }
      c.fillStyle = '#7a5230'; c.beginPath(); c.arc(x, y - 36, 2.5, 0, Math.PI * 2); c.fill();
    };
    for (let i = 0; i < 7; i++) {
      const hx = ((i * 230 - t * 0.008) % 1610 + 1610) % 1610 - 120;
      c.fillStyle = '#8cc084'; c.beginPath(); c.ellipse(hx, 336, 150, 66, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#9dcc93'; c.beginPath(); c.ellipse(hx + 50, 326, 92, 44, 0, 0, Math.PI * 2); c.fill();
      if (i % 2 === 0) houseAt(hx - 22, 284);
      if (i === 3) millAt(hx + 64, 294);
      if (i % 3 === 1) treeAt(hx + 74, 302, 0.9);
    }
    // 땅 + 잔디 (깔끔한 3색 면)
    c.fillStyle = '#7c5a38'; c.fillRect(0, 318, W, 42);
    c.fillStyle = '#6fbd55'; c.fillRect(0, 304, W, 16);
    c.fillStyle = '#8ed86a'; c.fillRect(0, 304, W, 4);
    c.fillStyle = '#4f9a40'; c.fillRect(0, 318, W, 2);
    const bg = c.createLinearGradient(0, 320, 0, 360);
    bg.addColorStop(0, 'rgba(30,18,8,0)'); bg.addColorStop(1, 'rgba(30,18,8,.22)');
    c.fillStyle = bg; c.fillRect(0, 320, W, 40);
    // 오른쪽 나무 + 덤불
    c.fillStyle = '#7a5230'; c.fillRect(556, 292, 9, 38); c.fillStyle = '#96693e'; c.fillRect(556, 292, 3, 38);
    c.fillStyle = '#438843'; c.beginPath(); c.arc(560, 268, 30, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#57a253'; c.beginPath(); c.arc(552, 258, 21, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#78c268'; c.beginPath(); c.arc(548, 250, 12, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#4f9c4c'; c.beginPath(); c.ellipse(500, 322, 18, 11, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#6ab860'; c.beginPath(); c.ellipse(496, 318, 11, 7, 0, 0, Math.PI * 2); c.fill();
    // 캐릭터들: 영웅 + 슬라임 + 달팽이
    const shadow = (x, w) => { c.fillStyle = 'rgba(28,18,8,.18)'; c.beginPath(); c.ellipse(x, 330, w, w * 0.26, 0, 0, Math.PI * 2); c.fill(); };
    shadow(150, 17);
    const hero = A.heroFrame('idle', Math.floor(t / 420) % 4, A.defaultGear(AK.DEFAULT_LOOK), AK.DEFAULT_LOOK);
    c.drawImage(hero, 0, 0, 48, 64, 126, 266, 48, 64);
    shadow(226, 15); c.save(); c.translate(226, 330); A.drawMonster(c, 'slime', t, { state: 'idle', animT: 0, hurt: 0 }); c.restore();
    shadow(80, 17); c.save(); c.translate(80, 330); c.scale(-1, 1); A.drawMonster(c, 'snail', t, { state: 'idle', animT: 0, hurt: 0 }); c.restore();
  }

  // ---------------- 입력: PC ----------------
  const KEYS = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], run: ['ShiftLeft', 'ShiftRight'] };
  function modalOpen() { return !$('modal').classList.contains('hidden') || !$('npc-dialog').classList.contains('hidden'); }
  function flashSlot(id) { const el = document.querySelector(`#quick-bar .qslot[data-skill="${id}"]`); if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } }

  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    // 컷신 진행
    if (G.cutscene) {
      if (['Enter', 'Space', 'KeyW', 'ArrowUp'].includes(e.code)) { e.preventDefault(); G.advanceCutscene(); }
      if (e.code === 'Escape') UI.skipCutscene();
      return;
    }
    if (G.scene !== 'play') {
      if (G.scene === 'create' && e.code === 'Enter') { const b = $('btn-create-go'); if (b) b.click(); }
      else if (G.scene === 'title' && e.code === 'Enter') { const b = $('btn-continue'); if (b && !b.disabled) b.click(); else $('btn-guest').click(); }
      return;
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) { if (KEYS.left.includes(e.code)) G.keys.left = true; if (KEYS.right.includes(e.code)) G.keys.right = true; if (KEYS.down.includes(e.code)) G.keys.down = true; return; }
    if (modalOpen()) {
      if (e.code === 'Escape') { if (UI.modal.kind) UI.closeModal(); else UI.closeNpc(); }
      if (UI.modal.kind === 'inventory' && e.code === 'KeyI') UI.closeModal();
      if (UI.modal.kind === 'quests' && e.code === 'KeyJ') UI.closeModal();
      if (UI.modal.kind === 'character' && e.code === 'KeyC') UI.closeModal();
      if (UI.modal.kind === 'world' && e.code === 'KeyM') UI.closeModal();
      if (UI.modal.kind === 'customize' && e.code === 'KeyV') UI.closeModal();
      return;
    }
    for (const k in KEYS) if (KEYS[k].includes(e.code)) { G.keys[k] = true; }
    if (KEYS.up.includes(e.code)) G.pressUp();
    switch (e.code) {
      case 'Space': G.jumpQueued = true; break;
      case 'KeyX': G.trySkill('basic'); flashSlot('basic'); break;
      case 'KeyQ': G.trySkill('q'); flashSlot('q'); break;
      case 'KeyE': G.trySkill('e'); flashSlot('e'); break;
      case 'KeyR': G.trySkill('r'); flashSlot('r'); break;
      case 'KeyF': G.trySkill('f'); flashSlot('f'); break;
      case 'KeyZ': G.pickup(); break;
      case 'Digit1': G.usePotion('hp'); break;
      case 'Digit2': G.usePotion('mp'); break;
      case 'KeyI': UI.openModal('inventory'); break;
      case 'KeyK': UI.openModal('skills'); break;
      case 'KeyC': UI.openModal('character'); break;
      case 'KeyJ': UI.openModal('quests'); break;
      case 'KeyM': UI.openModal('world'); break;
      case 'KeyV': UI.openModal('customize'); break;
      case 'Escape': UI.openModal('settings'); break;
      case 'Enter': { const ci = $('chat-input'); ci.focus(); break; }
    }
  });
  window.addEventListener('keyup', (e) => {
    for (const k in KEYS) if (KEYS[k].includes(e.code)) G.keys[k] = false;
  });
  window.addEventListener('blur', () => { G.keys.left = G.keys.right = G.keys.up = G.keys.down = G.keys.run = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.scene === 'play') G.save(true); });
  window.addEventListener('beforeunload', () => { if (G.scene === 'play') G.save(true); });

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
      else if (key === 'potion_hp') { G.usePotion('hp'); }
      else if (key === 'potion_mp') { G.usePotion('mp'); }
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
  $('stage').addEventListener('pointerdown', () => { Snd.init(); }, { passive: true });

  // ---------------- 루프 ----------------
  let last = performance.now(), acc = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (G.scene === 'play' && G.S && G.p) {
      if (!G.paused && !G.cutscene) {
        acc += dt; let steps = 0;
        while (acc >= 1 / 60 && steps < 4) { G.update(1 / 60); acc -= 1 / 60; steps++; }
        if (steps >= 4) acc = 0;
      }
      if (G.map) AK.Render.render(ctx, now);
      if (G.cutscene && UI.renderCutscene) { /* 컷신 중에는 렌더된 월드 위에 오버레이 */ }
    } else if (G.scene === 'title' || G.scene === 'create') {
      renderTitleScene(ctx, now);
    }
    UI.tickPreview(dt);
    requestAnimationFrame(frame);
  }

  // ---------------- 부트 ----------------
  function boot() {
    A.buildTiles();
    UI.init();
    try {
      const raw = localStorage.getItem(AK.SAVE_PREFIX + 'guest') || localStorage.getItem(AK.LEGACY_SAVE_KEY);
      if (raw) { const s = JSON.parse(raw); if (s.settings) { Snd.bgmOn = s.settings.bgm !== false; Snd.sfxOn = s.settings.sfx !== false; } }
    } catch (e) { }
    UI.showTitle();
    AK.Auth.onChange((info) => {
      UI.updateAccountUI(info);
      if (G.scene === 'title') UI.refreshTitleSaveState();
    });
    AK.Auth.init();
    requestAnimationFrame(frame);
  }

  // ---------------- 자동 검증용 훅 (window.__AK__) ----------------
  window.__AK__ = {
    G, UI, A, Snd, AK, Auth: AK.Auth,
    showTitle() { UI.showTitle(); },
    showCreate() { UI.showCreate(); },
    newGame(name, look) {
      if (G.scene !== 'title') UI.showTitle();
      UI.showCreate();
      if (look) { UI.lookDraft = Object.assign({}, AK.DEFAULT_LOOK, look); UI.renderLookOptions($('look-options'), UI.lookDraft); }
      if (name) $('create-name').value = name;
      $('btn-create-go').click();
    },
    startNew(name) { this.newGame(name || '하율'); },
    continueGame() { $('btn-continue').click(); },
    teleport(mapId, tx, ty) {
      G.loadMap(mapId, tx, ty); G.p.x = tx * 32 + 16; G.p.y = ty * 32 + 32; G.p.vx = 0; G.p.vy = 0;
      Snd.bgm(AK.MAPS[mapId].bgm); UI.refreshAll();
    },
    setLevel(lv) { const S = G.S; S.lv = lv; S.statPoints += (lv - 1) * 3; const st = G.calcStats(); S.hp = st.maxHp; S.mp = st.maxMp; UI.refreshAll(); },
    heal() { const st = G.calcStats(); G.S.hp = st.maxHp; G.S.mp = st.maxMp; UI.refreshAll(); },
    give(id, n) { G.addItem(id, n || 1); UI.refreshAll(); },
    equipById(id) { const i = G.S.inventory.findIndex((it) => it.id === id); if (i >= 0) UI.equipInv(i); },
    acceptQuest(id) { G.acceptQuest(id); UI.refreshAll(); },
    completeQuest(id) { G.completeQuest(id); UI.refreshAll(); },
    killAll() { for (const m of G.monsters.slice()) if (!m.dead) G.killMonster(m); },
    skipCutscene() { UI.skipCutscene(); },
    setLook(look) { G.applyLook(Object.assign({}, G.S.look, look)); },
    state() {
      const S = G.S; if (!S) return { scene: G.scene };
      return {
        scene: G.scene, map: G.mapId, x: Math.round(G.p.x), y: Math.round(G.p.y), lv: S.lv, exp: S.exp, expNext: G.expNext(S.lv),
        hp: Math.round(S.hp), mp: Math.round(S.mp), gold: S.gold, inv: S.inventory.length,
        equip: Object.fromEntries(Object.entries(S.equip).map(([k, v]) => [k, v ? v.id + (v.enh ? '+' + v.enh : '') : null])),
        look: S.look, trackedQuest: S.trackedQuest, chapter: G.currentChapter(), seenChapter: S.seenChapter,
        quests: S.quests, boss: G.boss ? { hp: Math.round(G.boss.hp), phase: G.boss.phase, state: G.boss.state } : null,
        monsters: G.monsters.filter((m) => !m.dead).length, drops: G.drops.length, paused: G.paused,
        modal: UI.modal.kind, npc: G.npc, cutscene: G.cutscene ? G.cutscene.key : null, pendingCutscene: G.pendingCutscene,
        saveKey: G.saveKey(), bossDefeated: !!S.bossDefeated,
      };
    },
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
