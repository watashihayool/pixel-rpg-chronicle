// ============================================================
//  모험왕국 v2.1 — 진입점 · 입력(PC/모바일) · 루프 · 타이틀 배경
// ============================================================
(function () {
  const AK = window.AK;
  const A = AK.Art, G = AK.G, UI = AK.UI, Snd = AK.Sound;
  const canvas = document.getElementById('game');
  canvas.width = 1280; canvas.height = 720;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.setTransform(2, 0, 0, 2, 0, 0); // 640×360 논리 좌표 → 1280×720 고해상도 렌더
  const $ = (id) => document.getElementById(id);

  // ---------------- 타이틀 배경 애니메이션 (시네마틱 파스텔 일러스트) ----------------
  function renderTitleScene(c, t) {
    const W = 640, H = 360, U = A.U;
    c.save();
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    // ---- 하늘 (따뜻한 파스텔 그라데이션) ----
    const g = c.createLinearGradient(0, 0, 0, 330);
    g.addColorStop(0, '#7fc6ee'); g.addColorStop(0.52, '#c6eaf5'); g.addColorStop(1, '#fff2d6');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // ---- 해 + 빛무리 ----
    const sx = 520, sy = 88;
    const sg = c.createRadialGradient(sx, sy, 10, sx, sy, 150);
    sg.addColorStop(0, 'rgba(255,248,206,.9)'); sg.addColorStop(0.35, 'rgba(255,238,170,.35)'); sg.addColorStop(1, 'rgba(255,238,170,0)');
    c.fillStyle = sg; c.fillRect(sx - 150, sy - 150, 300, 300);
    U.ell(c, sx, sy, 28, 28); c.fillStyle = '#fff7d6'; c.fill();
    // ---- 구름 ----
    const cloud = (cx, cy, sc, a) => {
      c.save(); c.globalAlpha = a;
      U.blobPath(c, [[-40, 6], [-34, -7], [-17, -15], [-2, -13], [12, -21], [29, -14], [42, -1], [34, 10], [10, 14], [-17, 13]].map(([px, py]) => [cx + px * sc, cy + py * sc]));
      c.fillStyle = '#ffffff'; c.fill();
      c.save(); c.clip(); U.ell(c, cx + 2, cy + 20 * sc, 50 * sc, 15 * sc); c.fillStyle = '#e8f2f8'; c.globalAlpha = a * 0.6; c.fill(); c.restore();
      U.ell(c, cx - 10 * sc, cy - 9 * sc, 14 * sc, 6 * sc); c.fillStyle = 'rgba(255,255,255,.95)'; c.fill();
      c.restore();
    };
    for (const [bx, by, sc] of [[110, 52, 0.95], [320, 38, 0.72], [470, 112, 0.6], [610, 64, 0.5]]) {
      const cx = ((bx + t * 0.005 * (1 + (bx % 3) * 0.15)) % 760 + 760) % 760 - 60;
      cloud(cx, by, sc, 0.94);
    }
    // ---- 먼 능선 (3겹 대기 원근) ----
    const ridge = (baseY, amp, wave, color, phase, par) => {
      const ox = t * par;
      c.beginPath(); c.moveTo(-10, H); c.lineTo(-10, baseY);
      for (let x = -10; x <= 650; x += 14) {
        const y = baseY - Math.sin((x + ox) * wave + phase) * amp - Math.sin((x + ox) * wave * 2.2 + phase * 1.4) * amp * 0.32;
        c.lineTo(x, Math.round(y * 10) / 10);
      }
      c.lineTo(650, H); c.closePath(); c.fillStyle = color; c.fill();
    };
    ridge(238, 42, 0.0075, '#bfe0d4', 0.6, 0.002);
    ridge(262, 34, 0.0095, '#a8d4bc', 2.2, 0.004);
    // ---- 중경 언덕 + 작은 마을 ----
    const hill = (cx, base, w, h, col, colL) => {
      c.beginPath(); c.moveTo(cx - w, H); c.quadraticCurveTo(cx - w * 0.45, base - h, cx + 6, base - h * 0.96);
      c.quadraticCurveTo(cx + w * 0.48, base - h * 0.9, cx + w, H); c.closePath(); c.fillStyle = col; c.fill();
      c.beginPath(); c.moveTo(cx - w * 0.3, base - h * 0.62); c.quadraticCurveTo(cx - w * 0.1, base - h * 1.02, cx + 24, base - h * 0.92);
      c.quadraticCurveTo(cx + 6, base - h * 0.8, cx - w * 0.3, base - h * 0.62); c.closePath(); c.fillStyle = colL; c.fill();
    };
    hill(120, 336, 240, 86, '#8ecb88', '#a6d99c');
    hill(410, 344, 250, 96, '#86c584', '#9fd496');
    hill(640, 338, 230, 90, '#93cf8e', '#aadd9f');
    // 마을 집 (둥근 지붕)
    const houseAt = (x, y, s, roof) => {
      c.fillStyle = 'rgba(40,30,16,.12)'; U.ell(c, x + 16 * s, y + 26 * s, 20 * s, 4 * s); c.fill();
      c.fillStyle = '#fbf1dc'; U.rr(c, x, y, 32 * s, 26 * s, 4 * s); c.fill();
      c.fillStyle = '#e8d8b8'; U.rr(c, x + 25 * s, y, 7 * s, 26 * s, 3 * s); c.fill();
      c.fillStyle = roof; c.beginPath(); c.moveTo(x - 5 * s, y + 1); c.quadraticCurveTo(x + 16 * s, y - 17 * s, x + 37 * s, y + 1); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,.25)'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 14 * s, y - 13 * s, x + 28 * s, y - 1 * s); c.closePath(); c.fill();
      c.fillStyle = '#9a6a42'; U.rr(c, x + 12 * s, y + 12 * s, 8 * s, 14 * s, 3 * s); c.fill();
      c.fillStyle = '#bfe6fa'; U.rr(c, x + 4 * s, y + 7 * s, 6 * s, 6 * s, 1.5 * s); c.fill(); U.rr(c, x + 22 * s, y + 7 * s, 6 * s, 6 * s, 1.5 * s); c.fill();
    };
    const treeAt = (x, y, s, col, colL) => {
      c.fillStyle = 'rgba(40,30,16,.14)'; U.ell(c, x, y + 1, 16 * s, 4 * s); c.fill();
      c.fillStyle = '#8a5e3a'; U.rr(c, x - 2.5 * s, y - 18 * s, 5 * s, 19 * s, 2 * s); c.fill();
      U.ell(c, x, y - 24 * s, 15 * s, 13 * s); c.fillStyle = col; c.fill();
      U.ell(c, x - 4 * s, y - 29 * s, 10 * s, 8 * s); c.fillStyle = colL; c.fill();
    };
    houseAt(70, 270, 1.0, '#d07a54');
    houseAt(118, 276, 0.86, '#b9644a');
    houseAt(372, 276, 0.95, '#c9724e');
    houseAt(418, 282, 0.8, '#a85a48');
    treeAt(40, 306, 1.0, '#4f9c56', '#72bb6c');
    treeAt(170, 310, 0.9, '#4a9552', '#6cb567');
    treeAt(348, 312, 0.95, '#4f9c56', '#72bb6c');
    treeAt(470, 314, 0.85, '#4a9552', '#6cb567');
    // 풍차
    const wx = 300, wy = 296;
    c.fillStyle = 'rgba(40,30,16,.12)'; U.ell(c, wx, wy + 1, 16, 4); c.fill();
    c.fillStyle = '#f2e8d2'; c.beginPath(); c.moveTo(wx - 9, wy); c.lineTo(wx - 6, wy - 34); c.lineTo(wx + 6, wy - 34); c.lineTo(wx + 9, wy); c.closePath(); c.fill();
    c.fillStyle = '#d8c8a8'; c.beginPath(); c.moveTo(wx + 1, wy); c.lineTo(wx + 2, wy - 34); c.lineTo(wx + 6, wy - 34); c.lineTo(wx + 9, wy); c.closePath(); c.fill();
    c.fillStyle = '#c07048'; c.beginPath(); c.moveTo(wx - 9, wy - 33); c.quadraticCurveTo(wx, wy - 46, wx + 9, wy - 33); c.closePath(); c.fill();
    c.fillStyle = '#9a6a42'; U.rr(c, wx - 3, wy - 11, 6, 11, 2); c.fill();
    const rot = t / 2200;
    for (let k = 0; k < 4; k++) {
      c.save(); c.translate(wx, wy - 36); c.rotate(rot + k * Math.PI / 2);
      c.fillStyle = '#fff8e6'; U.rr(c, 2, -3, 25, 6, 3); c.fill();
      c.fillStyle = '#e2b070'; U.rr(c, 2, -3, 7, 6, 3); c.fill();
      c.restore();
    }
    U.ell(c, wx, wy - 36, 3, 3); c.fillStyle = '#c8964a'; c.fill();

    // ---- 앞쪽 잔디 + 흙길 ----
    const fg = c.createLinearGradient(0, 300, 0, 360);
    fg.addColorStop(0, '#8ed672'); fg.addColorStop(0.18, '#6fc157'); fg.addColorStop(0.2, '#63b34f'); fg.addColorStop(1, '#3d8a42');
    c.fillStyle = fg; c.beginPath(); c.moveTo(0, 306);
    for (let x = 0; x <= 640; x += 20) c.lineTo(x, 305 + Math.sin(x * 0.02) * 2.5);
    c.lineTo(640, 360); c.lineTo(0, 360); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.moveTo(0, 306);
    for (let x = 0; x <= 640; x += 20) c.lineTo(x, 305 + Math.sin(x * 0.02) * 2.5);
    c.lineTo(640, 311); for (let x = 640; x >= 0; x -= 20) c.lineTo(x, 310 + Math.sin(x * 0.02) * 2.5);
    c.closePath(); c.fill();
    // 흙길
    c.fillStyle = '#c69a6c'; c.beginPath(); c.moveTo(0, 344); c.quadraticCurveTo(320, 334, 640, 346); c.lineTo(640, 360); c.lineTo(0, 360); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.moveTo(0, 344); c.quadraticCurveTo(320, 334, 640, 346); c.lineTo(640, 349); c.quadraticCurveTo(320, 338, 0, 347); c.closePath(); c.fill();
    // 꽃밭 (작은 꽃들)
    const flower = (fx, fy, col) => {
      c.strokeStyle = '#3f8a3f'; c.lineWidth = 1.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(fx, fy + 7); c.lineTo(fx, fy); c.stroke();
      for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5 - Math.PI / 2; U.ell(c, fx + Math.cos(a) * 2.4, fy + Math.sin(a) * 2.4, 2, 2); c.fillStyle = col; c.fill(); }
      U.ell(c, fx, fy, 1.6, 1.6); c.fillStyle = '#ffd04a'; c.fill();
    };
    const fls = [[26, 322, '#ff9cbc'], [58, 318, '#fff6d8'], [196, 322, '#ffd66a'], [286, 318, '#fff6d8'], [330, 324, '#ff9cbc'], [452, 322, '#ffd66a'], [502, 318, '#fff6d8'], [600, 324, '#ff9cbc'], [624, 318, '#ffd66a']];
    for (const [fx, fy, col] of fls) flower(fx, fy, col);
    // 디딤돌
    for (const [stx, sty, rx] of [[206, 348, 12], [244, 350, 9], [276, 346, 10], [462, 349, 11], [496, 347, 8]]) { U.ell(c, stx, sty, rx, rx * 0.32); c.fillStyle = 'rgba(232,220,196,.85)'; c.fill(); U.ell(c, stx - 2, sty - rx * 0.1, rx * 0.6, rx * 0.16); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(); }

    // ---- 오른쪽 큰 나무 + 덤불 ----
    const tx = 566;
    c.fillStyle = 'rgba(30,24,12,.2)'; U.ell(c, tx, 338, 40, 7); c.fill();
    c.fillStyle = '#8a5e3a'; U.rr(c, tx - 7, 292, 14, 48, 6); c.fill();
    c.fillStyle = '#a8784e'; U.rr(c, tx - 7, 292, 5, 48, 3); c.fill();
    const canopy = [[tx, 270, 34, 28, '#3f8a4a'], [tx - 18, 282, 20, 16, '#4a9a52'], [tx + 18, 282, 20, 16, '#3f8a4a'], [tx - 8, 258, 22, 18, '#57a85c'], [tx + 10, 262, 16, 13, '#66b868'], [tx - 12, 250, 10, 7, '#84cf7c']];
    for (const [bx, by, rx, ry, col] of canopy) { U.ell(c, bx, by, rx, ry); c.fillStyle = col; c.fill(); }
    for (const [bx, by, rx, ry] of [[510, 330, 20, 12]]) { U.ell(c, bx, by, rx, ry); c.fillStyle = '#4a9a52'; c.fill(); U.ell(c, bx - 6, by - 4, 11, 7); c.fillStyle = '#66b868'; c.fill(); }

    // ---- 캐릭터들 (부드러운 바닥 그림자) ----
    const floorShadow = (x, y, w) => {
      const sh = c.createRadialGradient(x, y, 1, x, y, w);
      sh.addColorStop(0, 'rgba(24,16,8,.32)'); sh.addColorStop(0.65, 'rgba(24,16,8,.16)'); sh.addColorStop(1, 'rgba(24,16,8,0)');
      c.save(); c.translate(x, y); c.scale(1, 0.3); c.translate(-x, -y); c.fillStyle = sh; c.beginPath(); c.arc(x, y, w, 0, Math.PI * 2); c.fill(); c.restore();
    };
    const fr = Math.floor(t / 480) % 4;
    floorShadow(80, 336, 20);
    c.save(); c.translate(80, 336); c.scale(-1, 1); A.drawMonster(c, 'snail', t, { state: 'idle', animT: 0, hurt: 0 }); c.restore();
    floorShadow(168, 336, 22);
    c.drawImage(A.heroFrame('idle', fr, A.defaultGear(AK.DEFAULT_LOOK), AK.DEFAULT_LOOK), 0, 0, 144, 192, 168 - 27, 336 - 72, 54, 72);
    floorShadow(240, 336, 18);
    c.save(); c.translate(240, 336); A.drawMonster(c, 'slime', t, { state: 'idle', animT: 0, hurt: 0 }); c.restore();
    floorShadow(414, 336, 18);
    c.drawImage(A.npcFrame('sophie', fr), 0, 0, 144, 192, 414 - 25, 336 - 66, 50, 66);
    floorShadow(472, 336, 16);
    c.drawImage(A.npcFrame('toto', (fr + 2) % 4), 0, 0, 144, 192, 472 - 23, 336 - 62, 46, 61);

    // ---- 아주 옅은 하단 그라데이션 ----
    const bg = c.createLinearGradient(0, 318, 0, 360);
    bg.addColorStop(0, 'rgba(20,14,8,0)'); bg.addColorStop(1, 'rgba(20,14,8,.26)');
    c.fillStyle = bg; c.fillRect(0, 318, W, 42);
    c.restore();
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
