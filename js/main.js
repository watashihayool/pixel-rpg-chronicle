// ============================================================
//  모험왕국 v2.2 — 진입점 · 입력(PC/모바일) · 루프 · 타이틀 배경
// ============================================================
(function () {
  const AK = window.AK;
  const A = AK.Art, G = AK.G, UI = AK.UI, Snd = AK.Sound;
  const canvas = document.getElementById('game');
  canvas.width = 1280; canvas.height = 720;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false; // v2.2 클린 도트: 니어리스트 확대, 안티에일리어싱 없음
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const $ = (id) => document.getElementById(id);

  // ---------------- 타이틀 배경 (클린 픽셀 아트 마을) ----------------
  const tbuf = document.createElement('canvas'); tbuf.width = 480; tbuf.height = 270;
  const tctx = tbuf.getContext('2d'); tctx.imageSmoothingEnabled = false;
  function titleHouse(c, x, bottom, w, h, roof, wall) {
    const P = A.P, poly = A.poly, line = A.line;
    const roofH = Math.round(h * 0.42), wallTop = bottom - (h - roofH);
    P(c, x + 1, wallTop, w - 2, bottom - wallTop, wall);
    P(c, x + 1, wallTop, w - 2, 2, A.shade(wall, 0.3));
    P(c, x + 1, bottom - 3, w - 2, 3, A.shade(wall, -0.16));
    P(c, x + 1, bottom - 1, w - 2, 1, '#33241a');
    P(c, x, wallTop, 1, bottom - wallTop, '#33241a'); P(c, x + w - 1, wallTop, 1, bottom - wallTop, '#33241a');
    const dw = 9, dh = Math.min(16, h - roofH - 4), dx = Math.round(x + w / 2 - dw / 2), dy = bottom - dh;
    P(c, dx, dy, dw, dh, '#33241a'); P(c, dx + 1, dy + 1, dw - 2, dh - 1, '#9a6a3c'); P(c, dx + 1, dy + 1, dw - 2, 2, '#b9844e'); P(c, dx + dw - 3, dy + Math.round(dh / 2), 1, 1, '#ffd75a');
    for (const s of [-1, 1]) {
      const wx = Math.round(x + w / 2 + s * w * 0.30 - 5), wy = wallTop + 6;
      if (wx < x + 2 || wx + 10 > x + w - 2) continue;
      P(c, wx, wy, 10, 9, '#fff4d8'); P(c, wx + 1, wy + 1, 8, 7, '#8fd0ec'); P(c, wx + 1, wy + 1, 3, 2, '#d8f4fc'); P(c, wx + 4, wy + 1, 2, 7, '#fff4d8'); P(c, wx + 1, wy + 4, 8, 1, '#fff4d8');
    }
    const cx = x + w / 2, rh = Math.round(w * 0.27), rt = wallTop - roofH;
    const pts = [[x - 2, wallTop + 2], [Math.round(cx - rh), rt], [Math.round(cx + rh), rt], [x + w + 1, wallTop + 2]];
    poly(c, pts, roof);
    P(c, Math.round(cx - rh), rt, rh * 2, 2, A.shade(roof, 0.3));
    P(c, x - 1, wallTop, w + 2, 2, A.shade(roof, -0.24));
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b2 = pts[(i + 1) % pts.length]; line(c, a[0], a[1], b2[0], b2[1], '#33241a', 1); }
  }
  function titleTree(c, x, bottom, s) {
    const P = A.P, PE = A.PE;
    const trunkH = Math.round(16 * s);
    P(c, x - 3, bottom - trunkH, 6, trunkH, '#8a5e3c'); P(c, x - 3, bottom - trunkH, 2, trunkH, '#a8784e'); P(c, x + 2, bottom - trunkH, 2, trunkH, '#6b462c');
    PE(c, x, bottom - trunkH - Math.round(10 * s), Math.round(20 * s), Math.round(14 * s), '#3f8a4c');
    PE(c, x, bottom - trunkH - Math.round(13 * s), Math.round(18 * s), Math.round(12 * s), '#4f9f58');
    PE(c, x - Math.round(5 * s), bottom - trunkH - Math.round(17 * s), Math.round(10 * s), Math.round(6 * s), '#6cc06a');
    P(c, x - Math.round(8 * s), bottom - trunkH - Math.round(22 * s), Math.max(2, Math.round(5 * s)), 2, '#92d886');
  }
  function renderTitleScene(c, t) {
    const B = tctx, W = 480, H = 270, T = A.THEMES.village, P = A.P, PE = A.PE, poly = A.poly, line = A.line;
    B.setTransform(1, 0, 0, 1, 0, 0); B.globalAlpha = 1; B.imageSmoothingEnabled = false;
    A.drawBackground(B, 'village', Math.floor((t * 0.012) % 760), 0, t);
    // 들판 (잔디 + 흙)
    P(B, 0, 186, W, 12, T.grass); P(B, 0, 186, W, 2, T.grassL); P(B, 0, 188, W, 4, '#6fc257');
    for (let x = 0; x < W; x += 4) P(B, x, 195, 4, 1 + ((A.hash(x, 3) >> 2) % 2), T.grassD);
    P(B, 0, 197, W, H - 197, T.dirt); P(B, 0, 197, W, 3, T.dirtL); P(B, 0, 248, W, H - 248, T.dirtD);
    // 흙길
    P(B, 0, 252, W, 18, '#c9a072'); P(B, 0, 252, W, 2, '#e0bc8c'); P(B, 0, 268, W, 2, '#9a7650');
    for (const sx of [40, 120, 210, 300, 400, 452]) { P(B, sx, 260, 8, 3, '#d8b88c'); P(B, sx, 262, 8, 1, '#a8845a'); }
    // 풍차 (뒤쪽 작게)
    const wmx = 252, wmy = 252;
    poly(B, [[wmx - 8, wmy], [wmx - 5, wmy - 34], [wmx + 5, wmy - 34], [wmx + 8, wmy]], '#ecdcc0');
    P(B, wmx - 6, wmy - 34, 3, 34, '#fbf2de'); P(B, wmx + 3, wmy - 34, 2, 34, '#c8b593');
    P(B, wmx - 3, wmy - 8, 6, 8, '#8a5a34'); P(B, wmx - 1, wmy - 24, 3, 4, '#9ad4f0');
    poly(B, [[wmx - 8, wmy - 34], [wmx, wmy - 44], [wmx + 8, wmy - 34]], '#c0693c');
    const rot = t / 2200;
    for (let k = 0; k < 4; k++) {
      const a = rot + k * Math.PI / 2, hx = wmx, hy = wmy - 38, R0 = 20;
      const ex = hx + Math.cos(a) * R0, ey = hy + Math.sin(a) * R0;
      line(B, hx, hy, ex, ey, '#33241a', 3); line(B, hx, hy, ex, ey, '#c89a66', 1);
      const px2 = -Math.sin(a), py2 = Math.cos(a);
      for (let j = 0; j < 3; j++) {
        const t0 = 0.42 + j * 0.2, cxp = hx + Math.cos(a) * R0 * (t0 + 0.1), cyp = hy + Math.sin(a) * R0 * (t0 + 0.1);
        poly(B, [[cxp + px2 * 1 + Math.cos(a) * 2, cyp + py2 * 1 + Math.sin(a) * 2], [cxp + px2 * 7, cyp + py2 * 7], [cxp + px2 * 7 - Math.cos(a) * 3, cyp + py2 * 7 - Math.sin(a) * 3], [cxp + px2 * 1 - Math.cos(a) * 3, cyp + py2 * 1 - Math.sin(a) * 3]], j % 2 ? '#fbf2de' : '#f4e8d0');
      }
    }
    PE(B, wmx, wmy - 38, 2.5, 2.5, '#c8a24a');
    // 나무 · 집
    titleTree(B, 22, 246, 0.8); titleTree(B, 172, 244, 0.62);
    titleTree(B, 388, 248, 0.7); titleTree(B, 440, 260, 1.15);
    titleHouse(B, 54, 246, 44, 34, '#d86a4a', '#f4e2bc');
    titleHouse(B, 112, 246, 34, 28, '#b9644a', '#f6e7c1');
    titleHouse(B, 296, 246, 40, 30, '#4a86d8', '#f6e7c1');
    titleHouse(B, 344, 246, 30, 26, '#c9724e', '#f6e7c1');
    // 꽃 (앞줄 + 길가 송이)
    const fl = [[30, 228, '#ff9cbc'], [92, 234, '#fff6d8'], [150, 230, '#ffd66a'], [200, 236, '#fff6d8'], [300, 232, '#ff9cbc'], [360, 234, '#ffd66a'], [408, 238, '#fff6d8'], [462, 230, '#ff9cbc'],
      [46, 252, '#ffd66a'], [128, 254, '#ff9cbc'], [206, 250, '#fff6d8'], [278, 254, '#ffd66a'], [338, 252, '#ff9cbc'], [396, 256, '#fff6d8'], [452, 254, '#ffd66a']];
    for (const [fx, fy, col] of fl) { P(B, fx, fy, 1, 3, '#3f8a3e'); P(B, fx - 1, fy - 2, 3, 2, col); P(B, fx, fy - 1, 1, 1, '#ffcf4a'); P(B, fx + 1, fy + 1, 1, 1, '#5fae52'); }
    // 잔디 삐죽잎 + 덤불
    for (const bx of [16, 104, 186, 270, 380, 430]) { P(B, bx, 183, 1, 3, '#4b9646'); P(B, bx + 2, 182, 1, 4, '#6fc257'); P(B, bx + 4, 184, 1, 2, '#4b9646'); }
    for (const [bx, by] of [[106, 250], [284, 252], [412, 254]]) { PE(B, bx, by - 5, 9, 5, '#3f8a4c'); PE(B, bx, by - 6, 8, 4, '#5aa85c'); PE(B, bx - 3, by - 8, 4, 2, '#7fc86a'); P(B, bx + 2, by - 7, 2, 2, '#ffe07a'); P(B, bx - 5, by - 6, 2, 2, '#ff9cbc'); }
    // 가로등 2개 (따뜻한 빛)
    for (const lx of [132, 418]) {
      P(B, lx, 222, 2, 30, '#6a5a48'); P(B, lx, 222, 1, 30, '#8a7864'); P(B, lx - 3, 250, 8, 2, '#5a4a3c');
      P(B, lx - 3, 214, 8, 3, '#6a5a48'); P(B, lx - 2, 217, 6, 5, '#ffe38a'); P(B, lx - 1, 218, 2, 3, '#fffbe0');
      P(B, lx - 5, 218, 2, 2, 'rgba(255,226,138,.35)'); P(B, lx + 5, 218, 2, 2, 'rgba(255,226,138,.35)'); P(B, lx - 4, 222, 2, 1, 'rgba(255,226,138,.25)');
    }
    // 굴뚝 연기 (오른쪽 집)
    for (let i = 0; i < 4; i++) {
      const k = ((t / 2400) + i * 0.25) % 1;
      const yy = Math.round(214 - k * 22), xx = Math.round(365 + Math.sin(k * 6 + i) * 3);
      B.globalAlpha = Math.max(0, 0.75 - k * 0.75);
      P(B, xx, yy, 3 + (i % 2), 3, '#f6f2ea');
      B.globalAlpha = 1;
    }
    // 나비 2마리 (팔랑팔랑)
    const bf = (bx, by, ph, c1, c2) => {
      const f = Math.sin(t / 140 + ph) > 0 ? 1 : 0;
      P(B, bx, by, 1, 2, '#3a2a1e');
      P(B, bx - 2 - f, by - f, 2, 2, c1); P(B, bx + 1, by - f, 2, 2, c1);
      P(B, bx - 2, by + 1, 1, 1, c2); P(B, bx + 2, by + 1, 1, 1, c2);
    };
    bf(152 + Math.round(Math.sin(t / 900) * 10), 206 + Math.round(Math.sin(t / 520) * 5), 0, '#ffe27a', '#ff9cbc');
    bf(330 + Math.round(Math.cos(t / 1100) * 12), 196 + Math.round(Math.sin(t / 610) * 5), 2, '#ffb4d0', '#fff6d8');
    // 캐릭터들
    const fr = Math.floor(t / 480) % 4;
    const sh = (x, y, w) => P(B, x - w, y - 1, w * 2, 2, 'rgba(20,14,8,.28)');
    sh(86, 258, 13); B.save(); B.translate(86, 258); B.scale(-1, 1); A.drawMonster(B, 'snail', t, { state: 'idle', animT: 0, hurt: 0 }); B.restore();
    sh(158, 258, 10); B.drawImage(A.heroFrame('idle', fr, A.defaultGear(AK.DEFAULT_LOOK), AK.DEFAULT_LOOK), 158 - A.AX, 258 - A.AY);
    sh(226, 258, 11); B.save(); B.translate(226, 258); A.drawMonster(B, 'slime', t, { state: 'idle', animT: 0, hurt: 0 }); B.restore();
    sh(322, 256, 10); B.drawImage(A.npcFrame('sophie', fr), 322 - A.AX, 256 - A.AY);
    sh(366, 256, 10); B.drawImage(A.npcFrame('toto', (fr + 2) % 4), 366 - A.AX, 256 - A.AY);
    // 버퍼 → 캔버스 (니어리스트)
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.imageSmoothingEnabled = false;
    c.drawImage(tbuf, 0, 0, 480, 270, 0, 0, 1280, 720);
    c.restore();
  }

  // ------------- 입력: PC (v2.3 왼손 밀집 키 배치) -------------
  //   Q 연속  W ↑  E 회전  R 돌진  T 마나물약
  //   A ←    S ↓  D →    F 방어  G 회복물약
  //   Z 줍기  X 평타 C …
  // 보조 호환: ←→↑↓ 이동, 1/2 물약, Tab 메뉴
  const KEYS = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], run: ['ShiftLeft', 'ShiftRight'] };
  function modalOpen() { return !$('modal').classList.contains('hidden') || !$('npc-dialog').classList.contains('hidden'); }
  function flashSlot(id) { const el = document.querySelector(`#quick-bar .qslot[data-skill="${id}"]`); if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } }
  function flashPotion(kind) { const el = document.querySelector(`#potion-bar .qslot[data-potion="${kind}"]`); if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); } }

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
      if (UI.modal.kind === 'menu' && e.code === 'Tab') { e.preventDefault(); UI.closeModal(); }
      return;
    }
    if (e.code === 'Tab') e.preventDefault();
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
      // 왼손 밀집 물약: G(회복)·T(마나). 기존 1/2는 보조 호환.
      case 'KeyG': case 'Digit1': G.usePotion('hp'); flashPotion('hp'); break;
      case 'KeyT': case 'Digit2': G.usePotion('mp'); flashPotion('mp'); break;
      case 'Tab': UI.openModal('menu'); break;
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
  window.addEventListener('blur', () => { G.keys.left = G.keys.right = G.keys.up = G.keys.down = G.keys.run = false; atkHold = null; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.scene === 'play') G.save(true); if (document.hidden) atkHold = null; });
  window.addEventListener('beforeunload', () => { if (G.scene === 'play') G.save(true); });

  // ---------------- 입력: PC 마우스 좌클릭 = 평타 ----------------
  // 캔버스 자체를 좌클릭하면 그 쪽을 바라보며 기본 공격(3타 콤보)을 발동하고,
  // 꾹 누르고 있으면 공격이 끝나는대로 연속 발동한다. UI·모달·대화·컷신 위 클릭은 무시.
  let atkHold = null; // { id, x } — 좌클릭을 누르고 있는 포인터
  function canCanvasAttack() {
    if (G.scene !== 'play' || !G.S || !G.p) return false;
    if (G.paused || G.cutscene) return false;
    if (modalOpen()) return false;
    if (document.hidden) return false;
    const title = $('title-screen'), create = $('create-screen');
    if (title && !title.classList.contains('hidden')) return false;
    if (create && !create.classList.contains('hidden')) return false;
    return true;
  }
  function aimByClientX(clientX) {
    const p = G.p; if (!p) return;
    const r = canvas.getBoundingClientRect(); if (!r.width) return;
    const lx = ((clientX - r.left) / r.width) * 640; // 캔버스 논리 좌표(640×360) → 월드 좌표
    const wx = G.cam.x + lx;
    if (wx < p.x - 6) p.facing = -1;
    else if (wx > p.x + 6) p.facing = 1;
  }
  function queueBasicAttack() {
    const p = G.p;
    if (!p || p.dead || p.climb || p.action || p.cd.basic > 0) return false;
    G.trySkill('basic'); flashSlot('basic');
    return true;
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target !== canvas) return;
    if (!canCanvasAttack()) return;
    atkHold = { id: e.pointerId, x: e.clientX };
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { }
    aimByClientX(e.clientX);
    queueBasicAttack();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!atkHold || e.pointerId !== atkHold.id) return;
    atkHold.x = e.clientX;
  });
  const endAtkHold = (e) => { if (!atkHold || e.pointerId === atkHold.id) atkHold = null; };
  canvas.addEventListener('pointerup', endAtkHold);
  canvas.addEventListener('pointercancel', endAtkHold);
  canvas.addEventListener('lostpointercapture', endAtkHold);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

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
    // 좌클릭을 꾹 누르고 있으면 평타 연속 발동
    if (atkHold) {
      if (!canCanvasAttack() || !G.p || G.p.dead) atkHold = null;
      else if (!G.p.action && !G.p.climb && G.p.cd.basic <= 0) { aimByClientX(atkHold.x); queueBasicAttack(); }
    }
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
        facing: G.p.facing, action: G.p.action ? G.p.action.type : null, combo: G.p.combo, hp: Math.round(S.hp), mp: Math.round(S.mp), gold: S.gold, inv: S.inventory.length,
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
