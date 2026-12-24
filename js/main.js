// ============================================================
//  모험왕국 v2.0 — 진입점 · 입력(PC/모바일) · 루프 · 타이틀 배경
// ============================================================
(function () {
  const AK = window.AK;
  const A = AK.Art, G = AK.G, UI = AK.UI, Snd = AK.Sound;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const $ = (id) => document.getElementById(id);

  // ---------------- 타이틀 배경 애니메이션 (살아 움직이는 초록마을 풍경) ----------------
  function renderTitleScene(c, t) {
    const W = 640, H = 360;
    c.imageSmoothingEnabled = false;
    // 하늘
    const g = c.createLinearGradient(0, 0, 0, 320);
    g.addColorStop(0, '#6fbfe6'); g.addColorStop(0.55, '#bfe4f0'); g.addColorStop(1, '#eef6e6');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // 해
    const sx = 520, sy = 74;
    const sg = c.createRadialGradient(sx, sy, 6, sx, sy, 96);
    sg.addColorStop(0, 'rgba(255,250,214,0.85)'); sg.addColorStop(0.45, 'rgba(255,246,190,0.26)'); sg.addColorStop(1, 'rgba(255,246,190,0)');
    c.fillStyle = sg; c.fillRect(sx - 96, sy - 96, 192, 192);
    c.fillStyle = '#fffbe4'; c.beginPath(); c.ellipse(sx, sy, 24, 24, 0, 0, Math.PI * 2); c.fill();
    // 구름
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 160 + t * 0.008 * (1 + i % 2)) % 860) - 110, cy = 28 + (i * 37) % 72;
      c.fillStyle = 'rgba(232,244,250,0.85)';
      for (const [ox, oy, rx, ry] of [[0, 2, 30, 11], [-20, 6, 17, 8], [20, 6, 19, 9]]) { c.beginPath(); c.ellipse(cx + ox, cy + oy, rx, ry, 0, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,0.92)';
      for (const [ox, oy, rx, ry] of [[3, -4, 17, 9], [-9, 1, 12, 6]]) { c.beginPath(); c.ellipse(cx + ox, cy + oy, rx, ry, 0, 0, Math.PI * 2); c.fill(); }
    }
    // 새 두 마리
    for (let i = 0; i < 3; i++) {
      const bx = ((t * 0.022 * (1 + i * 0.3) + i * 240) % 760) - 60, by = 84 + i * 22 - Math.sin(t / 900 + i) * 10;
      c.strokeStyle = 'rgba(70, 80, 90, .55)'; c.lineWidth = 1.5;
      const flap = Math.sin(t / 180 + i * 2) * 4;
      c.beginPath(); c.moveTo(bx - 6, by + flap); c.quadraticCurveTo(bx - 2, by - 3, bx, by); c.quadraticCurveTo(bx + 2, by - 3, bx + 6, by + flap); c.stroke();
    }
    // 먼 산
    for (let i = 0; i < 9; i++) {
      const hx = ((i * 170 - t * 0.004) % 1530 + 1530) % 1530 - 130;
      c.fillStyle = '#b6d8c6'; c.beginPath(); c.ellipse(hx, 290, 150, 86, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#c4e0cc'; c.beginPath(); c.ellipse(hx + 54, 288, 100, 60, 0, 0, Math.PI * 2); c.fill();
    }
    const hz = c.createLinearGradient(0, 190, 0, 320);
    hz.addColorStop(0, 'rgba(238,248,236,0)'); hz.addColorStop(0.7, 'rgba(238,248,236,0.42)'); hz.addColorStop(1, 'rgba(238,248,236,0)');
    c.fillStyle = hz; c.fillRect(0, 190, W, 130);
    // 중경 언덕 + 마을
    for (let i = 0; i < 8; i++) {
      const hx = ((i * 220 - t * 0.008) % 1760 + 1760) % 1760 - 140;
      c.fillStyle = '#8cc084'; c.beginPath(); c.ellipse(hx, 336, 150, 68, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#9ecb90'; c.beginPath(); c.ellipse(hx + 58, 328, 96, 48, 0, 0, Math.PI * 2); c.fill();
      if (i % 2 === 0) {
        const bx = hx - 22, by = 284;
        c.fillStyle = '#f4e6c6'; c.fillRect(bx, by, 30, 22);
        c.fillStyle = '#c9704c'; c.fillRect(bx - 4, by - 3, 38, 8); c.fillRect(bx + 2, by - 10, 26, 8);
        c.fillStyle = '#8a5a34'; c.fillRect(bx + 11, by + 9, 8, 13);
        c.fillStyle = '#bfe4f8'; c.fillRect(bx + 4, by + 8, 6, 6); c.fillRect(bx + 20, by + 8, 6, 6);
        // 굴뚝 연기
        for (let k = 0; k < 3; k++) { const sy2 = by - 14 - k * 7 - ((t / 30 + k * 8) % 8); c.fillStyle = `rgba(244,240,232,${Math.max(0, 0.28 - k * 0.08)})`; c.beginPath(); c.arc(bx + 24 + Math.sin(t / 400 + k) * 3, sy2, 3 + k * 0.8, 0, Math.PI * 2); c.fill(); }
      }
      if (i % 3 === 1) {
        const tx = hx + 58, ty = 300;
        c.fillStyle = '#7a5230'; c.fillRect(tx, ty, 5, 26);
        c.fillStyle = '#5a9c54'; c.beginPath(); c.ellipse(tx + 2, ty - 2, 21, 17, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#72b866'; c.beginPath(); c.ellipse(tx - 1, ty - 7, 13, 10, 0, 0, Math.PI * 2); c.fill();
      }
      if (i === 4) { // 풍차
        const wx = hx + 100, wy = 290, rot = t / 1700;
        c.fillStyle = '#e2d2b2'; c.fillRect(wx - 8, wy - 34, 16, 34); c.fillStyle = '#c07a4c'; c.fillRect(wx - 11, wy - 40, 22, 8);
        for (let k = 0; k < 4; k++) { c.save(); c.translate(wx, wy - 34); c.rotate(rot + k * Math.PI / 2); c.fillStyle = '#f6ecd4'; c.fillRect(0, -3, 24, 6); c.restore(); }
      }
    }
    // 땅 + 잔디
    c.fillStyle = '#7c5a38'; c.fillRect(0, 318, W, 42);
    for (let i = 0; i < 26; i++) { const gx = (i * 53) % W, gy = 324 + (i * 17) % 30; c.fillStyle = i % 3 ? '#8c6a46' : '#6c4c2e'; c.fillRect(gx, gy, 5 + (i % 3) * 2, 2); }
    c.fillStyle = '#6cba52'; c.fillRect(0, 306, W, 14);
    c.fillStyle = '#8fd668'; c.fillRect(0, 306, W, 4);
    c.fillStyle = '#4f9a40'; c.fillRect(0, 319, W, 2);
    for (let i = 0; i < 32; i++) { const fx = (i * 23 + 7) % W; c.fillStyle = i % 3 === 0 ? '#8fd668' : '#5aa648'; c.fillRect(fx, 309, 2, 3); }
    for (let i = 0; i < 6; i++) { const fx = 30 + i * 111; c.fillStyle = '#ffe27a'; c.fillRect(fx, 304, 2, 2); c.fillStyle = '#ff9cbc'; c.fillRect(fx + 66, 303, 2, 2); }
    const bg = c.createLinearGradient(0, 320, 0, 360);
    bg.addColorStop(0, 'rgba(30,18,8,0)'); bg.addColorStop(1, 'rgba(30,18,8,0.34)');
    c.fillStyle = bg; c.fillRect(0, 320, W, 40);
    // 캐릭터들: 영웅 + 소피 + 토토 + 슬라임 + 달팽이
    const shadow = (x, w) => { c.fillStyle = 'rgba(28,18,8,0.22)'; c.beginPath(); c.ellipse(x, 329, w, w * 0.28, 0, 0, Math.PI * 2); c.fill(); };
    c.save();
    shadow(122, 17);
    const hero = A.heroFrame('idle', Math.floor(t / 420) % 4, A.defaultGear(AK.DEFAULT_LOOK), AK.DEFAULT_LOOK);
    c.drawImage(hero, 0, 0, 48, 64, 98, 265, 48, 64);
    shadow(178, 15);
    c.save(); c.translate(178, 328); A.drawMonster(c, 'slime', t, { state: 'idle', animT: 0, hurt: 0 }); c.restore();
    shadow(58, 17);
    c.save(); c.translate(58, 329); c.scale(-1, 1); A.drawMonster(c, 'snail', t, { state: 'idle', animT: 0, hurt: 0 }); c.restore();
    // 소피와 토토가 마을을 지켜보는 중
    if (t > 600) {
      shadow(246, 14);
      c.drawImage(A.npcFrame('sophie', Math.floor(t / 420) % 4), 246 - 24, 329 - 62);
      shadow(300, 12);
      c.drawImage(A.npcFrame('toto', Math.floor(t / 420) % 4), 300 - 24, 329 - 60);
    }
    c.restore();
    // 나무 + 덤불
    c.fillStyle = '#7a5230'; c.fillRect(566, 292, 8, 38); c.fillStyle = '#9a6c40'; c.fillRect(566, 292, 3, 38);
    c.fillStyle = '#3a7f3f'; c.beginPath(); c.ellipse(572, 272, 32, 24, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#4a9548'; c.beginPath(); c.ellipse(566, 264, 25, 19, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#5fae54'; c.beginPath(); c.ellipse(562, 256, 17, 12, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#73c162'; c.beginPath(); c.ellipse(566, 250, 11, 7, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#3a7f3f'; c.beginPath(); c.ellipse(536, 318, 16, 10, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#5fae54'; c.beginPath(); c.ellipse(532, 314, 10, 6, 0, 0, Math.PI * 2); c.fill();
    // 날리는 꽃잎
    for (let i = 0; i < 6; i++) {
      const px = (i * 137 + t * 0.012 * (1 + i % 2)) % 660 - 10, py = 150 + (i * 47) % 120 + Math.sin(t / 900 + i) * 8;
      c.fillStyle = i % 2 ? 'rgba(255,214,226,0.75)' : 'rgba(255,244,248,0.75)'; c.fillRect(Math.round(px), Math.round(py), 2, 2);
    }
    const vg = c.createRadialGradient(320, 170, 240, 320, 170, 440);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(40,24,10,0.14)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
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
