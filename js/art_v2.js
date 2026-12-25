// ============================================================
//  모험왕국 v2.1 — 벡터 일러스트 아트
//  · 부드러운 곡선·그라데이션·컬러 아웃라인 (안티에일리어싱)
//  · 커스터마이징 영웅 · NPC 8명 · 보스 모르가
//  · 스프라이트는 3배 해상도(144×192)로 그려 고해상도 캔버스에 선명하게 표시
// ============================================================
(function () {
  const AK = window.AK;
  const A = AK.Art;
  const U = A.U;
  const OL = U.OL;
  const SC = 3;
  const mk = A.mk;
  const shade = A.shade;
  const WEAPON = A.WEAPON;

  const lg = (c, x0, y0, x1, y1, stops) => U.lingrad(c, x0, y0, x1, y1, stops);
  const rg = (c, x0, y0, r0, x1, y1, r1, stops) => U.radgrad(c, x0, y0, r0, x1, y1, r1, stops);
  const E = (c, cx, cy, rx, ry, fill, rot, lw) => { U.ell(c, cx, cy, rx, ry, rot || 0); U.fs(c, fill, OL, lw || 1.5); };
  const RR = (c, x, y, w, h, r, fill, lw) => { U.rr(c, x, y, w, h, r); U.fs(c, fill, OL, lw || 1.5); };
  const BL = (c, pts, fill, lw) => { U.blobPath(c, pts); U.fs(c, fill, OL, lw || 1.5); };
  const eNo = (c, cx, cy, rx, ry, fill, rot) => { U.ell(c, cx, cy, rx, ry, rot || 0); c.fillStyle = fill; c.fill(); };
  const rrNo = (c, x, y, w, h, r, fill) => { U.rr(c, x, y, w, h, r); c.fillStyle = fill; c.fill(); };
  const strokeC = (c, color, lw) => { c.strokeStyle = color; c.lineWidth = lw || 1.4; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); };

  function drawEye(c, x, y, rx, ry, ec, style, blink, skin) {
    if (blink) { c.strokeStyle = '#3a2a22'; c.lineWidth = 1.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - rx * 0.9, y + 0.6); c.quadraticCurveTo(x, y + 1.9, x + rx * 0.9, y + 0.6); c.stroke(); return; }
    U.ell(c, x, y, rx, ry); c.fillStyle = '#33241e'; c.fill();
    const g = c.createLinearGradient(x, y - ry * 0.5, x, y + ry);
    g.addColorStop(0, ec.c1); g.addColorStop(1, ec.c2);
    U.ell(c, x, y + ry * 0.22, rx * 0.78, ry * 0.82); c.fillStyle = g; c.fill();
    U.ell(c, x, y + ry * 0.12, rx * 0.42, ry * 0.56); c.fillStyle = 'rgba(20,14,12,.72)'; c.fill();
    U.ell(c, x - rx * 0.32, y - ry * 0.42, rx * 0.46, ry * 0.42); c.fillStyle = '#ffffff'; c.fill();
    U.ell(c, x + rx * 0.36, y + ry * 0.4, rx * 0.2, ry * 0.2); c.fillStyle = 'rgba(255,255,255,.85)'; c.fill();
    if (style === 1) {
      c.strokeStyle = '#33241e'; c.lineWidth = 1.5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - rx - 0.5, y - ry * 0.5); c.lineTo(x + rx + 0.5, y - ry * 0.9); c.stroke();
    } else if (style === 2) {
      U.ell(c, x + rx * 0.5, y - ry * 0.1, rx * 0.18, ry * 0.18); c.fillStyle = '#fff'; c.fill();
    } else if (style === 3) {
      c.fillStyle = skin; c.beginPath(); c.rect(x - rx - 0.6, y - ry - 0.6, (rx + 0.6) * 2, ry * 1.02); c.fill();
      c.strokeStyle = '#3a2a22'; c.lineWidth = 1.6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - rx, y - ry * 0.15); c.lineTo(x + rx, y - ry * 0.15); c.stroke();
      U.ell(c, x - rx * 0.35, y + ry * 0.15, rx * 0.3, ry * 0.22); c.fillStyle = 'rgba(255,255,255,.9)'; c.fill();
    }
  }

  function xArm(c, x0, y0, x1, y1, sleeve, hand) {
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); strokeC(c, OL, 8);
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); strokeC(c, sleeve, 5.2);
    E(c, x1, y1 + 1, 2.8, 2.8, hand, 0, 1.4);
  }

  // ------------------------------------------------------------
  //  장비 기본값 · 변환 (기존 로직 유지)
  // ------------------------------------------------------------
  A.defaultGear = function (look) {
    return {
      weapon: 'wood', helmet: null, top: 'outfit', pants: 'pants_base', gloves: 'gloves_base',
      shoes: 'shoes_base', cape: null, necklace: null, ring: null, look: look || AK.DEFAULT_LOOK,
    };
  };
  A.gearFromEquip = function (equip, look) {
    const g = A.defaultGear(look || AK.ART_LOOK);
    for (const slot in equip) {
      const id = equip[slot]; if (!id || !AK.ITEMS[id]) continue;
      const lk = AK.ITEMS[id].look;
      if (slot === 'weapon') g.weapon = lk;
      else if (slot === 'helmet') g.helmet = lk;
      else if (slot === 'armor') g.top = lk;
      else if (slot === 'pants') g.pants = lk;
      else if (slot === 'gloves') g.gloves = lk;
      else if (slot === 'shoes') g.shoes = lk;
      else if (slot === 'cape') g.cape = lk;
      else if (slot === 'necklace') g.necklace = lk;
      else if (slot === 'ring') g.ring = lk;
    }
    return g;
  };

  // ------------------------------------------------------------
  //  애니메이션 포즈 (기존 타이밍/각도 유지)
  // ------------------------------------------------------------
  const ANIM_FRAMES = { idle: 4, walk: 6, run: 8, jump: 2, fall: 2, attack: 5, q: 6, e: 6, r: 6, f: 4, hurt: 3, climb: 4, sit: 4, dead: 2 };
  A.ANIM_FRAMES = (anim) => ANIM_FRAMES[anim] || 1;

  function pose(anim, f) {
    const p = { bob: 0, lean: 0, legA: 0, legB: 0, armSwing: 0, wAngle: -35, wOffX: 0, wOffY: 0, squash: 1, headY: 0, blink: false, capeSway: 0, shield: false, spin: 1 };
    switch (anim) {
      case 'idle': p.bob = [0, -1, 0, 1][f % 4]; p.wAngle = -35; p.capeSway = [0, 1, 0, -1][f % 4]; if (f === 3) p.blink = true; break;
      case 'walk': p.bob = [0, -1, 0, 0, -1, 0][f % 6]; p.legA = [4, 2, -3, -4, -2, 3][f % 6]; p.legB = [-4, -2, 3, 4, 2, -3][f % 6]; p.armSwing = [3, 1, -3, -4, -1, 3][f % 6]; p.wAngle = -35 + [6, 3, -4, -6, -3, 4][f % 6]; p.capeSway = [1, 2, 1, 0, -1, -2][f % 6]; break;
      case 'run': p.bob = [-1, 0, -1, 0, -1, 0, -1, 0][f % 8]; p.lean = 3; p.legA = [6, 3, -4, -7, -4, 3, 6, 7][f % 8]; p.legB = [-6, -3, 4, 7, 4, -3, -6, -7][f % 8]; p.armSwing = [5, 2, -5, -8, -5, 2, 5, 8][f % 8]; p.wAngle = -20 + [12, 6, -8, -14, -8, 6, 12, 14][f % 8]; p.capeSway = [4, 5, 3, 2, 4, 5, 3, 2][f % 8]; break;
      case 'jump': p.bob = -2 - f; p.legA = 4; p.legB = -2 + f * 2; p.armSwing = -4; p.wAngle = -55; p.capeSway = 3; break;
      case 'fall': p.bob = -1 + f; p.legA = -3; p.legB = 4; p.armSwing = 4; p.wAngle = -70; p.capeSway = -3; break;
      case 'attack': {
        const set = [{ a: -140, ox: -2, oy: -6 }, { a: -90, ox: 2, oy: -4 }, { a: 10, ox: 6, oy: 2 }, { a: 60, ox: 5, oy: 4 }, { a: -30, ox: 1, oy: 0 }];
        const s = set[Math.min(4, f)]; p.wAngle = s.a; p.wOffX = s.ox; p.wOffY = s.oy; p.lean = f === 2 || f === 3 ? 3 : -1; p.legA = 2; p.legB = -2; p.bob = f === 2 ? 1 : 0; p.capeSway = 2; break;
      }
      case 'q': {
        const set = [{ a: -130, ox: 0, oy: -4 }, { a: 20, ox: 4, oy: 2 }, { a: -110, ox: 0, oy: -4 }, { a: 40, ox: 5, oy: 3 }, { a: -100, ox: 0, oy: -3 }, { a: 60, ox: 5, oy: 4 }];
        const s = set[Math.min(5, f)]; p.wAngle = s.a; p.wOffX = s.ox; p.wOffY = s.oy; p.lean = [0, 2, 0, 2, 0, 2][Math.min(5, f)]; p.legA = 3; p.legB = -3; p.capeSway = 3; break;
      }
      case 'e': { const set = [-90, -30, 30, 90, 30, -30]; p.wAngle = set[Math.min(5, f)]; p.spin = [0.6, 0.9, 1, 0.9, 0.6, 0.85][Math.min(5, f)]; p.bob = -1; p.legA = 2; p.legB = -2; p.capeSway = 4; break; }
      case 'r': { p.lean = 7; p.wAngle = [10, 6, 4, 4, 6, 0][Math.min(5, f)]; p.wOffX = 4; p.wOffY = 1; p.legA = 5; p.legB = -5; p.armSwing = -5; p.capeSway = 6; break; }
      case 'f': p.shield = true; p.wAngle = -100 + f * 2; p.lean = -2; p.legA = 3; p.legB = -3; p.bob = 0; p.capeSway = [0, 1, 0, -1][f % 4]; break;
      case 'hurt': p.bob = [1, 2, 1][f % 3]; p.lean = -4; p.wAngle = -50; p.legA = -2; p.legB = 3; p.blink = true; break;
      case 'climb': p.legA = [3, -3, 3, -3][f % 4]; p.legB = [-3, 3, -3, 3][f % 4]; p.armSwing = [-2, 2, -2, 2][f % 4]; p.wAngle = -80; p.capeSway = 0; p.bob = [0, -1, 0, -1][f % 4]; break;
      case 'sit': p.bob = [0, 0, -1, 0][f % 4]; p.legA = 6; p.legB = 6; p.wAngle = 80; p.wOffX = 1; p.wOffY = 5; p.lean = -2; break;
      case 'dead': p.bob = 3 + f * 2; p.lean = -6; p.legA = -5; p.legB = 5; p.wAngle = 90; break;
    }
    return p;
  }

  // ------------------------------------------------------------
  //  벡터 검
  // ------------------------------------------------------------
  function drawSword(c, type, hx, hy, angleDeg, scale) {
    if (!type || type === 'none') return;
    const w = WEAPON[type] || WEAPON.wood;
    const len = 25 * (scale || 1);
    c.save(); c.translate(hx, hy); c.rotate(angleDeg * Math.PI / 180);
    RR(c, -9.5, -2.1, 7.2, 4.2, 2, w.grip, 1.2);
    E(c, -9.8, 0, 2.2, 2.2, w.guard, 0, 1.2);
    c.beginPath(); c.moveTo(1.5, -3.7); c.lineTo(len - 5.5, -3.2); c.quadraticCurveTo(len + 1.5, 0, len - 5.5, 3.2); c.lineTo(1.5, 3.7); c.closePath();
    c.fillStyle = lg(c, 0, -3.7, 0, 3.7, [[0, w.edge], [0.35, w.blade], [1, shade(w.blade, -0.22)]]); c.fill(); strokeC(c, OL, 1.3);
    c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(4, -1.6); c.lineTo(len - 7, -1.3); c.stroke();
    RR(c, -2.4, -5.6, 4.6, 11.2, 2.2, lg(c, 0, -5.6, 0, 5.6, [[0, shade(w.guard, 0.3)], [0.5, w.guard], [1, shade(w.guard, -0.22)]]), 1.3);
    if (w.gem) E(c, 0, 0, 1.9, 1.9, w.gem, 0, 1);
    if (w.leaf) for (let i = 8; i < len - 5; i += 8) BL(c, [[i, -3.4], [i + 3, -6.2], [i + 6, -3.6], [i + 3, -2.2]], '#8fe07a', 1);
    c.restore();
  }

  // ------------------------------------------------------------
  //  영웅 (48×64 논리 좌표, 3배 해상도)
  // ------------------------------------------------------------
  const GEAR_COL = {
    top_cloth: { main: '#c8864a', light: '#e4b47a', dark: '#9a6234', trim: '#f0d090', sleeve: '#f4e8cc', sleeveD: '#dcc8a0' },
    top_leather: { main: '#a06a3a', light: '#c48c56', dark: '#744a26', trim: '#e0b06a', sleeve: '#e8d0a8', sleeveD: '#cbb086' },
    top_iron: { main: '#b8c4d4', light: '#e4ecf6', dark: '#7e8ca2', trim: '#e8f0f8', sleeve: '#8a98ac', sleeveD: '#6f7e94' },
    top_guardian: { main: '#4f8a4a', light: '#7cbc72', dark: '#33653a', trim: '#f0c85a', sleeve: '#8fd07a', sleeveD: '#6db05e' },
    pants_cloth: '#8a6a4a', pants_leather: '#7a5a3a', pants_iron: '#8a94a6',
    shoes_cloth: '#7a5232', shoes_leather: '#5c3a22', shoes_wind: '#4a9a8a',
    gloves_cloth: '#e8d8b8', gloves_leather: '#8a5a32', gloves_iron: '#a8b4c4',
    cloak_init: '#5aa84a', cloak_forest: '#3f8a5a', cape_hero: '#d84a4a',
  };

  function drawBangs(c, hs, hdx, hy, hair, hairL, hairD) {
    const capGrad = lg(c, 0, hy - 13, 0, hy + 1, [[0, hairL], [0.45, hair], [1, hairD]]);
    if (hs === 4) {
      for (const [sx, sy, ex, ey] of [[-8, -8, -12, -16], [-2, -11, -2, -19], [4, -11, 7, -18], [9, -7, 14, -13]]) {
        BL(c, [[hdx + sx - 3.6, hy + sy + 3], [hdx + ex, hy + ey], [hdx + sx + 4.2, hy + sy + 2]], lg(c, 0, hy + ey, 0, hy + sy + 3, [[0, hairL], [1, hair]]), 1.4);
      }
    }
    // 공통 캡
    E(c, hdx, hy - 6.6, 13.2, 7.4, capGrad, 0, 1.5);
    if (hs === 0) { // 단발: 옆머리가 볼을 감싸고 앞머리는 눈 위로
      BL(c, [[hdx - 13, hy - 5], [hdx - 12.8, hy + 4], [hdx - 10.2, hy + 9.5], [hdx - 8.4, hy + 5], [hdx - 9, hy - 1], [hdx - 9.8, hy - 6]], capGrad, 1.4);
      BL(c, [[hdx + 13, hy - 5], [hdx + 12.8, hy + 4], [hdx + 10.2, hy + 9.5], [hdx + 8.4, hy + 5], [hdx + 9, hy - 1], [hdx + 9.8, hy - 6]], capGrad, 1.4);
      BL(c, [[hdx - 8.6, hy - 6.4], [hdx - 6.4, hy - 2.8], [hdx - 2.8, hy - 1.1], [hdx + 0.4, hy - 3.2], [hdx + 1.8, hy - 6.4]], capGrad, 1.4);
    } else if (hs === 1) { // 뱅헤어: 눈썹 위로 가볍게 덮는 앞머리
      BL(c, [[hdx - 12.6, hy - 4.8], [hdx - 11.8, hy - 2.4], [hdx - 8.2, hy - 1.5], [hdx - 4.6, hy - 2.8], [hdx - 0.8, hy - 0.5], [hdx + 3.2, hy - 0.8], [hdx + 8.4, hy - 1.7], [hdx + 12.2, hy - 2.8], [hdx + 12.8, hy - 5.2], [hdx + 6, hy - 9.4], [hdx - 5, hy - 9.4]], capGrad, 1.5);
    } else if (hs === 2) { // 사이드 포니: 한쪽으로 쓸어 넘긴 앞머리
      BL(c, [[hdx - 12.8, hy - 4.8], [hdx - 12.2, hy - 2], [hdx - 8.2, hy - 1], [hdx - 3.4, hy - 2.8], [hdx + 3.4, hy - 2], [hdx + 9.4, hy - 1.2], [hdx + 12.6, hy - 3], [hdx + 12.8, hy - 5.4], [hdx + 5, hy - 9.6], [hdx - 5, hy - 9.4]], capGrad, 1.5);
      BL(c, [[hdx - 13, hy - 2], [hdx - 13.2, hy + 5], [hdx - 11, hy + 8], [hdx - 10.2, hy + 2], [hdx - 10.8, hy - 3]], capGrad, 1.3);
    } else if (hs === 3) { // 트윈테일: 가운데 가르마
      BL(c, [[hdx - 12.6, hy - 4.8], [hdx - 11.4, hy - 1.4], [hdx - 7.4, hy - 0.4], [hdx - 2.8, hy - 2.2], [hdx - 1, hy - 4.8], [hdx - 4.8, hy - 8.8], [hdx - 9.8, hy - 8]], capGrad, 1.5);
      BL(c, [[hdx + 12.6, hy - 4.8], [hdx + 11.4, hy - 1.4], [hdx + 7.4, hy - 0.4], [hdx + 2.8, hy - 2.2], [hdx + 1, hy - 4.8], [hdx + 4.8, hy - 8.8], [hdx + 9.8, hy - 8]], capGrad, 1.5);
    } else if (hs === 4) { // 스파이크: 뾰족 짧은 앞머리
      BL(c, [[hdx - 12.2, hy - 4.8], [hdx - 10.8, hy - 1.8], [hdx - 7.2, hy - 1.4], [hdx - 4.6, hy - 3.2], [hdx - 1.4, hy - 1], [hdx + 2.2, hy - 1.2], [hdx + 5.4, hy - 3.4], [hdx + 8.8, hy - 1.2], [hdx + 11.8, hy - 2.8], [hdx + 12.6, hy - 5.4], [hdx + 5, hy - 9.4], [hdx - 5, hy - 9.4]], capGrad, 1.5);
    } else if (hs === 5) { // 롱헤어: 가르마 + 긴 옆머리
      BL(c, [[hdx - 12.8, hy - 5], [hdx - 12.8, hy + 4], [hdx - 10.8, hy + 13], [hdx - 8, hy + 15], [hdx - 8.4, hy + 5], [hdx - 9.2, hy - 2.6], [hdx - 10.4, hy - 8]], capGrad, 1.5);
      BL(c, [[hdx + 12.8, hy - 5], [hdx + 12.8, hy + 4], [hdx + 10.8, hy + 13], [hdx + 8, hy + 15], [hdx + 8.4, hy + 5], [hdx + 9.2, hy - 2.6], [hdx + 10.4, hy - 8]], capGrad, 1.5);
      BL(c, [[hdx - 10.8, hy - 6.6], [hdx - 7, hy - 3], [hdx - 1.6, hy - 1.4], [hdx - 1, hy - 5.8], [hdx - 5, hy - 9.6]], capGrad, 1.4);
      BL(c, [[hdx + 10.8, hy - 6.6], [hdx + 7, hy - 3], [hdx + 1.6, hy - 1.4], [hdx + 1, hy - 5.8], [hdx + 5, hy - 9.6]], capGrad, 1.4);
    }
    eNo(c, hdx - 5.2, hy - 9.6, 4.2, 1.6, 'rgba(255,255,255,.4)', -0.35);
    eNo(c, hdx + 3.6, hy - 10.2, 2.6, 1.2, 'rgba(255,255,255,.28)', -0.3);
  }

  function drawHelmet(c, helm, hdx, hy) {
    if (helm === 'cap_cloth') {
      BL(c, [[hdx - 12.5, hy - 3], [hdx - 11, hy - 10], [hdx - 3, hy - 13], [hdx + 6, hy - 12], [hdx + 12.5, hy - 5], [hdx + 8, hy - 6], [hdx, hy - 8], [hdx - 8, hy - 6]], lg(c, 0, hy - 13, 0, hy - 2, [[0, '#8fe07a'], [0.5, '#5fae52'], [1, '#3f8640']]), 1.5);
      BL(c, [[hdx - 1, hy - 12], [hdx + 9, hy - 19], [hdx + 11, hy - 15], [hdx + 5, hy - 10]], '#fff2cc', 1.3);
      E(c, hdx + 1, hy - 6, 2.1, 2.1, '#ffd75a', 0, 1.1);
    } else if (helm === 'cap_leather') {
      BL(c, [[hdx - 13, hy - 3], [hdx - 11.5, hy - 10], [hdx - 3, hy - 13.4], [hdx + 6, hy - 12.4], [hdx + 13, hy - 5], [hdx + 8, hy - 6], [hdx, hy - 8], [hdx - 8, hy - 6]], lg(c, 0, hy - 13, 0, hy - 2, [[0, '#c89660'], [0.5, '#9a6a3c'], [1, '#744c2a']]), 1.5);
      rrNo(c, hdx - 12, hy - 8, 24, 2.6, 1.3, '#6a4424');
      E(c, hdx + 8.5, hy - 6.5, 1.7, 1.7, '#ffd75a', 0, 1.1);
    } else if (helm === 'helm_iron') {
      E(c, hdx, hy - 3.6, 13.6, 10.2, lg(c, 0, hy - 14, 0, hy + 4, [[0, '#f4f8ff'], [0.45, '#c4d0e2'], [1, '#8a97ac']]), 0, 1.6);
      RR(c, hdx - 13.4, hy - 2.6, 26.8, 3.6, 1.8, lg(c, 0, hy - 3, 0, hy + 1, [[0, '#d8e2f0'], [1, '#8f9cb2']]), 1.2);
      BL(c, [[hdx - 2.2, hy - 2], [hdx, hy - 15], [hdx + 2.2, hy - 2]], lg(c, 0, hy - 15, 0, hy - 2, [[0, '#ffe58a'], [1, '#e0a82a']]), 1.2);
      E(c, hdx, hy - 3.8, 2.4, 2.4, '#6ab4ff', 0, 1.1);
      BL(c, [[hdx - 13.2, hy - 1], [hdx - 11.6, hy + 7], [hdx - 9, hy + 5], [hdx - 9.2, hy - 1]], '#9ca9bc', 1.3);
      BL(c, [[hdx + 13.2, hy - 1], [hdx + 11.6, hy + 7], [hdx + 9, hy + 5], [hdx + 9.2, hy - 1]], '#8794a8', 1.3);
      eNo(c, hdx - 5, hy - 9, 4.6, 2, 'rgba(255,255,255,.55)', -0.4);
    } else if (helm === 'helm_guardian') {
      E(c, hdx, hy - 3.6, 13.8, 10.2, lg(c, 0, hy - 14, 0, hy + 4, [[0, '#9de08a'], [0.45, '#5aa852'], [1, '#367a3e']]), 0, 1.6);
      RR(c, hdx - 13.4, hy - 2.6, 26.8, 3.6, 1.8, lg(c, 0, hy - 3, 0, hy + 1, [[0, '#ffe690'], [1, '#d8a432']]), 1.2);
      BL(c, [[hdx - 11, hy - 4], [hdx - 18, hy - 9], [hdx - 16, hy - 13], [hdx - 9, hy - 9]], '#ffe08a', 1.2);
      BL(c, [[hdx + 11, hy - 4], [hdx + 18, hy - 9], [hdx + 16, hy - 13], [hdx + 9, hy - 9]], '#ffe08a', 1.2);
      E(c, hdx, hy - 4, 2.5, 2.5, '#fff0a8', 0, 1.1);
      eNo(c, hdx - 5, hy - 9, 4.4, 1.8, 'rgba(255,255,255,.5)', -0.4);
    }
  }

  function heroFrameRaw(anim, f, gear, look) {
    const [c, x] = mk(48 * SC, 64 * SC);
    x.scale(SC, SC);
    x.imageSmoothingEnabled = true;
    const p = pose(anim, f);
    const hc = AK.LOOK.hairColors[look.hairColor] || AK.LOOK.hairColors[2];
    const sk = AK.LOOK.skins[look.skin] || AK.LOOK.skins[1];
    const ec = AK.LOOK.eyeColors[look.eyeColor] || AK.LOOK.eyeColors[0];
    const oc = AK.LOOK.outfitColors[look.outfitColor] || AK.LOOK.outfitColors[0];
    const outfit = look.outfit | 0, hs = look.hair | 0, es = look.eyes | 0;
    const isOutfit = gear.top === 'outfit';
    const topC = isOutfit ? { main: oc.main, light: shade(oc.main, 0.26), dark: shade(oc.main, -0.24), trim: oc.trim, sleeve: shade(oc.trim, 0.05), sleeveD: shade(oc.trim, -0.14) } : (GEAR_COL[gear.top] || GEAR_COL.top_cloth);
    const pantsC = gear.pants === 'pants_base' ? oc.dark : (GEAR_COL[gear.pants] || '#8a6a4a');
    const bootsC = gear.shoes === 'shoes_base' ? '#6e4c32' : (GEAR_COL[gear.shoes] || '#7a5232');
    const gloveC = gear.gloves === 'gloves_base' ? oc.trim : (GEAR_COL[gear.gloves] || '#e8d8b8');
    const capeC = gear.cape ? GEAR_COL[gear.cape] : null;
    const skin = sk.base, skinD = sk.shade, skinL = sk.light;
    const hair = hc.main, hairL = hc.light, hairD = hc.dark;
    const cx = 24 + p.lean, bob = p.bob;
    const spinS = 0.86 + 0.14 * Math.max(0.5, Math.min(1, p.spin || 1));
    const headY = 18.4 + bob + p.headY;

    // ---------- 망토(뒤) ----------
    if (capeC && anim !== 'climb') {
      const sw = p.capeSway;
      BL(x, [[cx - 9, 30 + bob], [cx + 6, 30 + bob], [cx + 2 + sw * 1.4, 54 + bob], [cx - 12 + sw * 2, 55 + bob], [cx - 13 + sw * 1.2, 42 + bob]], lg(x, cx - 13, 30 + bob, cx + 4, 55 + bob, [[0, shade(capeC, 0.24)], [0.55, capeC], [1, shade(capeC, -0.28)]]), 1.5);
      x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(cx - 7, 34 + bob); x.quadraticCurveTo(cx - 9 + sw, 44 + bob, cx - 10 + sw * 1.5, 51 + bob); x.stroke();
    }

    // ---------- 뒤머리 ----------
    if (hs === 2) {
      BL(x, [[cx - 10, headY - 6], [cx - 17, headY + 2], [cx - 18.5, headY + 12], [cx - 14, headY + 17.5], [cx - 10.5, headY + 9], [cx - 9, headY + 1]], lg(x, cx - 19, headY, cx - 8, headY + 16, [[0, hairL], [0.5, hair], [1, hairD]]), 1.5);
      E(x, cx - 11.4, headY - 3, 2.6, 2.2, '#ff7a70', 0, 1.2);
    } else if (hs === 3) {
      for (const s of [-1, 1]) {
        BL(x, [[cx + s * 10, headY - 4], [cx + s * 17, headY + 0], [cx + s * 19.5, headY + 11], [cx + s * 15.5, headY + 15], [cx + s * 11.5, headY + 7], [cx + s * 9, headY + 1]], lg(x, cx + s * 10, headY, cx + s * 19, headY + 12, [[0, hairL], [0.5, hair], [1, hairD]]), 1.5);
        E(x, cx + s * 11.8, headY - 2.2, 2.1, 2.1, '#ffd75a', 0, 1.1);
      }
    } else if (hs === 5) {
      BL(x, [[cx - 13, headY - 2], [cx - 14.5, headY + 10], [cx - 12, headY + 24], [cx, headY + 28], [cx + 12, headY + 24], [cx + 14.5, headY + 10], [cx + 13, headY - 2], [cx, headY - 8]], lg(x, cx - 14, headY, cx + 14, headY + 26, [[0, hairL], [0.5, hair], [1, hairD]]), 1.5);
    } else if (hs === 0) {
      E(x, cx, headY + 1, 13.4, 11.6, hairD, 0, 1.5);
    }

    // ---------- 로브 자락 / 코트 꼬리 (몸통 뒤) ----------
    if (isOutfit && outfit === 2) {
      BL(x, [[cx - 8.5, 40 + bob], [cx + 8.5, 40 + bob], [cx + 11, 55 + bob], [cx - 11, 55 + bob]], lg(x, 0, 40 + bob, 0, 55 + bob, [[0, topC.main], [1, topC.dark]]), 1.5);
      rrNo(x, cx - 10.2, 52.6 + bob, 20.4, 2.4, 1.2, topC.trim);
    } else if (isOutfit && outfit === 5) {
      RR(x, cx - 10, 42 + bob, 7, 11, 3, lg(x, 0, 42 + bob, 0, 53 + bob, [[0, topC.main], [1, topC.dark]]), 1.4);
      RR(x, cx + 3, 42 + bob, 7, 11, 3, lg(x, 0, 42 + bob, 0, 53 + bob, [[0, shade(topC.main, -0.08)], [1, topC.dark]]), 1.4);
    }

    // ---------- 다리 + 부츠 ----------
    const legBase = 47.2 + bob;
    const backLegX = cx - 1.4 + p.legB * 0.35, frontLegX = cx - 6.8 + p.legA * 0.35;
    RR(x, backLegX, legBase + Math.max(0, -p.legB * 0.2), 5.6, 10.2, 2.8, shade(pantsC, -0.12), 1.4);
    RR(x, frontLegX, legBase + Math.max(0, -p.legA * 0.2), 5.6, 10.2, 2.8, lg(x, 0, legBase, 0, legBase + 10, [[0, shade(pantsC, 0.14)], [1, shade(pantsC, -0.1)]]), 1.4);
    const bootA = cx - 8 + Math.round(p.legA * 0.7), bootB = cx - 0.6 + Math.round(p.legB * 0.7);
    RR(x, bootA, 56.2 + bob, 7.6, 6.2, 3, lg(x, 0, 56 + bob, 0, 62 + bob, [[0, shade(bootsC, 0.32)], [0.5, bootsC], [1, shade(bootsC, -0.24)]]), 1.5);
    RR(x, bootB, 56.2 + bob, 7.6, 6.2, 3, lg(x, 0, 56 + bob, 0, 62 + bob, [[0, shade(bootsC, 0.22)], [0.5, shade(bootsC, -0.08)], [1, shade(bootsC, -0.3)]]), 1.5);
    if (gear.shoes === 'shoes_wind') { eNo(x, bootA + 2, 58.2 + bob, 1.6, 1.2, '#d8fff4'); eNo(x, bootB + 2, 58.2 + bob, 1.6, 1.2, '#d8fff4'); }

    // ---------- 몸통 ----------
    const torW = 17 * spinS, torX = cx - torW / 2, torY = 31 + bob;
    RR(x, torX, torY, torW, 17, 6.2, lg(x, 0, torY, 0, torY + 17, [[0, topC.light], [0.48, topC.main], [1, topC.dark]]), 1.6);
    rrNo(x, cx - 2.8, torY - 2.4, 5.6, 4.8, 2, skinD);
    x.save(); x.beginPath(); x.roundRect(torX, torY, torW, 17, 6.2); x.clip();
    eNo(x, torX + torW * 0.3, torY + 2.6, torW * 0.34, 3.4, 'rgba(255,255,255,.25)', -0.2);
    if (isOutfit) {
      if (outfit === 0) { // 여행자 튜닉
        x.strokeStyle = topC.trim; x.lineWidth = 2.2; x.lineCap = 'round'; x.beginPath(); x.moveTo(torX - 1, torY + 1.6); x.lineTo(torX + torW + 1, torY + 11); x.stroke();
        x.strokeStyle = 'rgba(60,40,20,.25)'; x.lineWidth = 1; x.beginPath(); x.moveTo(torX - 1, torY + 3.4); x.lineTo(torX + torW + 1, torY + 12.8); x.stroke();
        RR(x, cx + 0.6, torY + 9.2, 5.8, 4.6, 1.8, shade(topC.main, -0.3), 1.1); eNo(x, cx + 3.5, torY + 11.4, 1.1, 1.1, topC.trim);
      } else if (outfit === 1) { // 모험가 조끼
        rrNo(x, cx - 3, torY, 6, 17, 0, topC.trim);
        rrNo(x, torX, torY, 4.2, 17, 0, shade(topC.main, -0.2)); rrNo(x, torX + torW - 4.2, torY, 4.2, 17, 0, shade(topC.main, -0.14));
        E(x, cx, torY + 6.2, 1.5, 1.5, '#ffd75a', 0, 1);
        x.strokeStyle = shade(topC.main, -0.32); x.lineWidth = 1.1; x.beginPath(); x.moveTo(cx - 3, torY + 1); x.lineTo(cx - 3, torY + 15); x.moveTo(cx + 3, torY + 1); x.lineTo(cx + 3, torY + 15); x.stroke();
      } else if (outfit === 2) { // 마을 로브
        rrNo(x, cx - 10.5, torY, 21, 2.6, 0, topC.trim);
        rrNo(x, cx - 1.6, torY, 3.2, 17, 0, topC.trim);
        x.strokeStyle = shade(topC.main, -0.3); x.lineWidth = 1.2; x.beginPath(); x.moveTo(cx - 4, torY + 2.6); x.lineTo(cx, torY + 8.6); x.lineTo(cx + 4, torY + 2.6); x.stroke();
      } else if (outfit === 3) { // 레인저 재킷
        rrNo(x, torX - 1, torY, torW + 2, 6, 0, shade(topC.main, -0.2));
        rrNo(x, torX - 1, torY + 5, torW + 2, 2, 0, shade(topC.main, -0.4));
        rrNo(x, cx - 6, torY, 12, 3.6, 1.8, topC.trim);
        rrNo(x, cx + 3.2, torY + 2.6, 3.8, 8.4, 1.8, topC.trim);
      } else if (outfit === 4) { // 전사 휘갑
        x.strokeStyle = '#6e4a28'; x.lineWidth = 2.4; x.lineCap = 'round'; x.beginPath(); x.moveTo(torX + 0.6, torY + 2); x.lineTo(torX + torW - 0.6, torY + 13.5); x.stroke();
        x.beginPath(); x.moveTo(torX + torW - 0.6, torY + 2); x.lineTo(torX + 0.6, torY + 13.5); x.stroke();
        E(x, cx, torY + 7.8, 2.4, 2.4, lg(x, 0, torY + 5, 0, torY + 10, [[0, '#ffe58a'], [1, '#d8a02a']]), 0, 1.1);
      } else if (outfit === 5) { // 학자 코트
        rrNo(x, torX, torY, torW, 3.2, 0, topC.trim);
        rrNo(x, cx - 1.8, torY + 2, 3.6, 3.6, 0, shade(topC.main, -0.36));
        rrNo(x, cx - 1, torY + 5, 2, 9, 0, topC.trim);
        E(x, cx + 3.6, torY + 7, 1.2, 1.2, topC.trim); E(x, cx + 3.6, torY + 10.6, 1.2, 1.2, topC.trim);
      }
    } else if (gear.top === 'top_iron' || gear.top === 'top_guardian') {
      rrNo(x, cx - 1.4, torY, 2.8, 17, 0, topC.trim);
      rrNo(x, torX, torY + 9, torW, 1.8, 0, topC.trim);
      eNo(x, torX + 3.5, torY + 3.6, 3.4, 2.2, 'rgba(255,255,255,.4)', -0.3);
      if (gear.top === 'top_guardian') { E(x, cx - 4, torY + 5, 2, 2, '#ffe07a', 0, 1); E(x, cx + 4, torY + 5, 2, 2, '#ffe07a', 0, 1); }
    } else if (gear.top === 'top_leather') {
      x.strokeStyle = topC.trim; x.lineWidth = 2; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - 5, torY + 1); x.lineTo(cx - 5, torY + 11); x.moveTo(cx + 5, torY + 1); x.lineTo(cx + 5, torY + 11); x.stroke();
      rrNo(x, cx - 5, torY + 4.4, 10, 1.8, 0.9, topC.trim);
    } else {
      rrNo(x, cx - 6, torY, 12, 2.4, 1.2, topC.trim);
    }
    // 벨트
    rrNo(x, torX + 0.4, torY + 12.4, torW - 0.8, 3.2, 1.6, '#6e4826');
    E(x, cx, torY + 14, 2.1, 2.1, lg(x, 0, torY + 12, 0, torY + 16, [[0, '#ffe28a'], [1, '#d99a2a']]), 0, 1.1);
    x.restore();
    U.rr(x, torX, torY, torW, 17, 6.2); strokeC(x, OL, 1.6);
    // 어깨 철갑
    if (!isOutfit && (gear.top === 'top_iron' || gear.top === 'top_guardian')) {
      E(x, torX + 1.2, torY + 2.6, 4.6, 3.8, topC.light, -0.2, 1.4);
      E(x, torX + torW - 1.2, torY + 2.6, 4.6, 3.8, topC.main, 0.2, 1.4);
    }

    // ---------- 뒤팔 ----------
    const armSwing = p.armSwing;
    const bax = cx - 8.2 - armSwing * 0.25, bay = torY + 2.4 + armSwing * 0.35;
    const bhx = bax - 1.2 - armSwing * 0.2, bhy = bay + 8;
    x.beginPath(); x.moveTo(bax + 1.4, bay + 1); x.quadraticCurveTo(bax - 1.4, bay + 5, bhx, bhy); strokeC(x, OL, 7.4);
    x.beginPath(); x.moveTo(bax + 1.4, bay + 1); x.quadraticCurveTo(bax - 1.4, bay + 5, bhx, bhy); strokeC(x, topC.sleeveD || shade(topC.sleeve, -0.12), 4.6);
    E(x, bhx, bhy + 0.6, 2.7, 2.7, skinD, 0, 1.4);

    // ---------- 검 + 앞팔 ----------
    const hx = cx + 11.4 + p.wOffX, hy = 40.6 + bob + p.wOffY;
    if (anim !== 'climb') drawSword(x, gear.weapon, hx, hy, p.wAngle, 1);
    const sax = cx + 7.2, say = torY + 2.5;
    x.beginPath(); x.moveTo(sax, say); x.quadraticCurveTo(sax + 3.4, say + 3.4, hx - 0.6, hy - 0.8); strokeC(x, OL, 7.8);
    x.beginPath(); x.moveTo(sax, say); x.quadraticCurveTo(sax + 3.4, say + 3.4, hx - 0.6, hy - 0.8); strokeC(x, topC.sleeve || '#f0e0c0', 5);
    E(x, hx, hy, 3.2, 3.2, gloveC, 0, 1.5);

    // ---------- 머리 ----------
    const hdx = cx, hdy = headY;
    E(x, hdx - 12.2, hdy + 2.2, 2.5, 3.2, skinD, 0, 1.4);
    E(x, hdx + 12.2, hdy + 2.2, 2.5, 3.2, skin, 0, 1.4);
    E(x, hdx, hdy, 12.6, 11.9, lg(x, 0, hdy - 12, 0, hdy + 12, [[0, skinL], [0.45, skin], [1, skinD]]), 0, 1.6);
    eNo(x, hdx - 4, hdy + 6.5, 5.5, 3, 'rgba(255,255,255,.22)');
    // 얼굴
    const ey = hdy + 1.8, blink = p.blink || anim === 'hurt';
    const expr = (anim === 'attack' || anim === 'q' || anim === 'e' || anim === 'r');
    x.strokeStyle = hairD; x.lineWidth = 1.3; x.lineCap = 'round';
    if (es === 1) { x.beginPath(); x.moveTo(hdx - 8.4, ey - 4.4); x.lineTo(hdx - 2.8, ey - 5.2); x.stroke(); x.beginPath(); x.moveTo(hdx + 2.8, ey - 5.2); x.lineTo(hdx + 8.4, ey - 4.4); x.stroke(); }
    else { x.beginPath(); x.moveTo(hdx - 8.2, ey - 4.5); x.quadraticCurveTo(hdx - 5.5, ey - 5.5, hdx - 2.8, ey - 4.5); x.stroke(); x.beginPath(); x.moveTo(hdx + 2.8, ey - 4.5); x.quadraticCurveTo(hdx + 5.5, ey - 5.5, hdx + 8.2, ey - 4.5); x.stroke(); }
    const erx = es === 1 ? 2.7 : 3.0, ery = es === 3 ? 3.0 : 3.5;
    drawEye(x, hdx - 5.3, ey, erx, ery, ec, es, blink, skin);
    drawEye(x, hdx + 5.3, ey, erx, ery, ec, es, blink, skin);
    eNo(x, hdx - 8.9, ey + 4.7, 2.5, 1.5, 'rgba(255,130,140,.38)');
    eNo(x, hdx + 8.9, ey + 4.7, 2.5, 1.5, 'rgba(255,130,140,.38)');
    if (expr) { E(x, hdx + 0.3, ey + 6.6, 2.2, 1.9, '#8a3a34', 0, 1.1); eNo(x, hdx + 0.3, ey + 7.2, 1.3, 0.8, '#ff9a90'); }
    else if (blink) { E(x, hdx + 0.3, ey + 6.4, 1.6, 1.3, '#8a3a34', 0, 1.1); }
    else { x.strokeStyle = '#9a4a3c'; x.lineWidth = 1.2; x.beginPath(); x.arc(hdx + 0.3, ey + 5.6, 2.4, 0.25, Math.PI - 0.25); x.stroke(); }
    // 앞머리 / 투구
    if (!gear.helmet || gear.helmet === 'cap_cloth' || gear.helmet === 'cap_leather') drawBangs(x, hs, hdx, hdy, hair, hairL, hairD);
    if (gear.helmet) drawHelmet(x, gear.helmet, hdx, hdy);

    // 방어 자세 방패
    if (p.shield) {
      const sx = cx + 13, sy = 33 + bob;
      BL(x, [[sx - 8, sy], [sx + 8, sy], [sx + 7, sy + 14], [sx, sy + 22], [sx - 7, sy + 14]], lg(x, sx - 8, sy, sx + 8, sy + 22, [[0, '#ffe58a'], [0.5, '#e6b84a'], [1, '#b88828']]), 1.6);
      BL(x, [[sx - 5, sy + 3], [sx + 5, sy + 3], [sx + 4.4, sy + 13], [sx, sy + 18.4], [sx - 4.4, sy + 13]], lg(x, 0, sy + 3, 0, sy + 18, [[0, '#fff6dc'], [1, '#e2c88e']]), 1.1);
      E(x, sx, sy + 10, 2.4, 2.8, '#d8604a', 0, 1);
    }
    if (gear.necklace) { E(x, cx, torY + 0.8, 2.2, 1.8, gear.necklace === 'neck_silver' ? '#d8e0f0' : '#c08a4a', 0, 1); }
    if (gear.ring) { E(x, hx - 3.4, hy - 1.4, 1.5, 1.5, gear.ring === 'ring_ruby' ? '#e84a5a' : (gear.ring === 'ring_guard' ? '#5aa0e0' : '#e8a04a'), 0, 0.8); }

    if (anim === 'dead') { /* 이미 눕는 포즈 값이 적용됨 */ }
    return c;
  }

  const heroCache = new Map();
  A.heroFrame = function (anim, f, gear, look) {
    gear = gear || A.defaultGear();
    look = look || gear.look || AK.ART_LOOK || AK.DEFAULT_LOOK;
    const gk = [gear.weapon, gear.helmet, gear.top, gear.pants, gear.gloves, gear.shoes, gear.cape, gear.necklace, gear.ring].join(',') + '|' + [look.hair, look.hairColor, look.skin, look.eyes, look.eyeColor, look.outfit, look.outfitColor].join(',');
    const key = anim + '|' + f + '|' + gk;
    if (heroCache.has(key)) return heroCache.get(key);
    if (heroCache.size > 900) heroCache.clear();
    const c = heroFrameRaw(anim, f, gear, look);
    heroCache.set(key, c);
    return c;
  };

  // ============================================================
  //  NPC 8명 — 부드러운 벡터 일러스트 (48×64 논리, 3배 해상도)
  // ============================================================
  const NPC_PHASE = { sophie: 0.4, ben: 1.3, mia: 2.1, amel: 2.9, ria: 0.9, rowen: 1.8, toto: 2.5, bin: 0.2 };

  const NPC_DRAW = {
    // ---------- 로웬: 은발 길드장 · 콧수염 · 푸른 코트 · 금빛 견장 · 허리 검 ----------
    rowen(c, f, t) {
      const bob = [0, -1, 0, 1][f % 4], sway = [0, 1, 0, -1][f % 4];
      const hair = '#d4d8e2', hairL = '#f2f4fa', hairD = '#9aa0ae';
      const sk = { base: '#ffdcc0', shade: '#e8b28c', light: '#fff0e0' };
      // 코트 자락
      BL(c, [[14, 32 + bob], [34, 32 + bob], [39 + sway, 58], [9 + sway, 58]], lg(c, 0, 32 + bob, 0, 58, [[0, '#4a6ca8'], [0.5, '#3a5a94'], [1, '#2a4270']]), 1.6);
      // 다리 + 부츠
      RR(c, 17.5, 46 + bob, 6, 12, 2.8, '#2f3f62', 1.4); RR(c, 24.5, 46 + bob, 6, 12, 2.8, '#28375a', 1.4);
      RR(c, 16.5, 54.5 + bob, 8, 7, 3, '#4a3626', 1.5); RR(c, 23.5, 54.5 + bob, 8, 7, 3, '#3d2c20', 1.5);
      // 코트 몸통
      RR(c, 14.5, 28.5 + bob, 19, 20, 5.5, lg(c, 0, 28.5 + bob, 0, 48.5 + bob, [[0, '#5c80bc'], [0.45, '#3f62a0'], [1, '#2c4878']]), 1.6);
      BL(c, [[17, 30 + bob], [22.5, 30 + bob], [21.5, 44 + bob], [15, 42 + bob]], '#5a7eba', 1.2);
      RR(c, 21.8, 31 + bob, 4, 14.5, 2, lg(c, 0, 31 + bob, 0, 45 + bob, [[0, '#ffe58a'], [1, '#dba832']]), 1.1);
      E(c, 20.4, 36 + bob, 1.5, 1.5, '#ffe07a', 0, 1); E(c, 20.4, 41 + bob, 1.5, 1.5, '#ffe07a', 0, 1);
      RR(c, 15.5, 42.5 + bob, 17, 3.2, 1.6, '#5c3a20', 1.1); E(c, 24, 44.1 + bob, 2.3, 2.3, lg(c, 0, 42, 0, 46, [[0, '#ffe58a'], [1, '#d9a02a']]), 0, 1.1);
      BL(c, [[19, 29 + bob], [24, 33 + bob], [29, 29 + bob], [27, 28 + bob], [21, 28 + bob]], '#fffaf2', 1.2);
      // 금빛 견장
      RR(c, 9.5, 27.5 + bob, 10, 5.6, 2.8, lg(c, 0, 27.5 + bob, 0, 33 + bob, [[0, '#ffe89a'], [0.5, '#e6b84a'], [1, '#c8942a']]), 1.4);
      RR(c, 28.5, 27.5 + bob, 10, 5.6, 2.8, lg(c, 0, 27.5 + bob, 0, 33 + bob, [[0, '#ffe89a'], [0.5, '#d8aa40'], [1, '#b88624']]), 1.4);
      for (const ex of [12.5, 31.5]) { strokeC(c, '#b88624', 1.4); c.beginPath(); c.moveTo(ex, 32.5 + bob); c.lineTo(ex - 1.6, 36 + bob); c.stroke(); }
      // 팔
      xArm(c, 12.5, 33 + bob, 11.5, 44 + bob, '#3a5a94', '#ffd4b2');
      xArm(c, 35.5, 33 + bob, 36.5, 42 + bob, '#44669f', sk.base);
      // 허리 검
      c.save(); c.translate(35.5, 43 + bob); c.rotate(-0.95);
      RR(c, -1.6, -1.6, 13, 3.2, 1.6, lg(c, 0, -1.6, 0, 1.6, [[0, '#f4f8ff'], [1, '#b8c4d8']]), 1.2);
      RR(c, -3.4, -3.2, 3.2, 6.4, 1.4, '#e0b84a', 1.1);
      c.restore();
      // 머리
      E(c, 12, 20 + bob, 2.3, 3, sk.shade, 0, 1.3); E(c, 36, 20 + bob, 2.3, 3, sk.base, 0, 1.3);
      E(c, 24, 19 + bob, 9.8, 9.4, lg(c, 0, 9 + bob, 0, 29 + bob, [[0, sk.light], [0.45, sk.base], [1, sk.shade]]), 0, 1.6);
      const ey = 20.6 + bob;
      strokeC(c, hairD, 1.5); c.beginPath(); c.moveTo(17.4, ey - 4.2); c.lineTo(22.2, ey - 3.6); c.stroke(); c.beginPath(); c.moveTo(26.4, ey - 3.6); c.lineTo(31.2, ey - 4.2); c.stroke();
      drawEye(c, 19.6, ey, 2.5, 3.0, { c1: '#5a6a84', c2: '#9fb4d0' }, 1, f === 3, sk.base);
      drawEye(c, 28.4, ey, 2.5, 3.0, { c1: '#5a6a84', c2: '#9fb4d0' }, 1, f === 3, sk.base);
      // 콧수염
      BL(c, [[17, ey + 3.6], [21.4, ey + 2.4], [24, ey + 3.6], [26.6, ey + 2.4], [31, ey + 3.6], [29.6, ey + 5.6], [24, ey + 4.6], [18.4, ey + 5.6]], lg(c, 0, ey + 2, 0, ey + 6, [[0, hairL], [1, hair]]), 1.2);
      eNo(c, 16.6, ey + 5.4, 2, 1.1, 'rgba(255,130,140,.3)'); eNo(c, 31.4, ey + 5.4, 2, 1.1, 'rgba(255,130,140,.3)');
      // 은발 swept-back
      BL(c, [[14.2, 17 + bob], [14.8, 10.6 + bob], [19, 7 + bob], [24, 6.2 + bob], [29, 7 + bob], [33.2, 10.6 + bob], [33.8, 17 + bob], [30, 12.4 + bob], [24, 11.4 + bob], [18, 12.4 + bob]], lg(c, 0, 6 + bob, 0, 18 + bob, [[0, hairL], [0.5, hair], [1, hairD]]), 1.6);
      BL(c, [[17, 8 + bob], [20, 4.4 + bob], [24, 8.6 + bob], [28, 4 + bob], [31, 8 + bob], [28, 11 + bob], [24, 9.6 + bob], [20, 11 + bob]], hair, 1.3);
      eNo(c, 20, 8.4 + bob, 3.6, 1.4, 'rgba(255,255,255,.55)', -0.3);
    },
    // ---------- 소피: 금발 사이드 포니 · 깃털 모자 · 초록 망토 · 지도 두루마리 ----------
    sophie(c, f, t) {
      const bob = [0, -1, 0, 1][f % 4], sw = [0, 1, 2, 1][f % 4];
      const hair = '#ecb84c', hairL = '#fadf92', hairD = '#c28a2c';
      const sk = { base: '#ffe2c6', shade: '#ecb692', light: '#fff3e4' };
      BL(c, [[16, 30 + bob], [28, 30 + bob], [25, 58], [9 - sw * 0.6, 59], [12, 44 + bob]], lg(c, 0, 30 + bob, 0, 59, [[0, '#6fb874'], [0.5, '#47895a'], [1, '#2f6040']]), 1.6);
      BL(c, [[15, 16 + bob], [9, 18 + bob], [5.5, 30 + bob], [5, 42 + bob], [8.5, 43 + bob], [10.5, 32 + bob], [13, 24 + bob], [16, 21 + bob]], lg(c, 5, 16 + bob, 12, 44 + bob, [[0, hairL], [0.45, hair], [1, hairD]]), 1.6);
      E(c, 13.6, 16.4 + bob, 2.6, 2.4, '#ff7a6a', 0, 1.2);
      RR(c, 18.5, 46 + bob, 5.4, 11, 2.6, '#f6ecd6', 1.4); RR(c, 24.5, 46 + bob, 5.4, 11, 2.6, '#e8dcc0', 1.4);
      RR(c, 17.4, 54.4 + bob, 7.6, 7, 3, '#7a5030', 1.5); RR(c, 23.6, 54.4 + bob, 7.6, 7, 3, '#684226', 1.5);
      BL(c, [[17, 30 + bob], [31, 30 + bob], [33.5, 52 + bob], [14.5, 52 + bob]], lg(c, 0, 30 + bob, 0, 52 + bob, [[0, '#fffaf0'], [0.5, '#f6ecd6'], [1, '#e2d2b2']]), 1.6);
      RR(c, 18.4, 32.5 + bob, 11.2, 10.5, 3.2, lg(c, 0, 32 + bob, 0, 43 + bob, [[0, '#7cc47a'], [0.5, '#59a05c'], [1, '#3d7a48']]), 1.4);
      strokeC(c, '#f6e0a2', 1.2); c.beginPath(); c.moveTo(20, 34 + bob); c.lineTo(28, 34 + bob); c.moveTo(20, 38 + bob); c.lineTo(28, 38 + bob); c.stroke();
      xArm(c, 15.5, 33 + bob, 13.5, 42 + bob, '#fbf3e2', sk.base);
      xArm(c, 32.5, 34 + bob, 35, 41 + bob, '#fbf3e2', sk.base);
      c.save(); c.translate(35.5, 38 + bob); c.rotate(0.12);
      RR(c, -1, -4, 13, 8, 3, lg(c, 0, -4, 0, 4, [[0, '#fff8e6'], [1, '#e8d4a8']]), 1.4);
      strokeC(c, '#c8a86a', 1.1); c.beginPath(); c.moveTo(2, 0); c.lineTo(9, -1); c.stroke(); rrNo(c, 5, -4, 2.4, 8, 1, '#e8624e');
      c.restore();
      E(c, 12, 21 + bob, 2.2, 2.9, sk.shade, 0, 1.3); E(c, 36, 21 + bob, 2.2, 2.9, sk.base, 0, 1.3);
      E(c, 24, 20 + bob, 9.4, 9.0, lg(c, 0, 10 + bob, 0, 30 + bob, [[0, sk.light], [0.45, sk.base], [1, sk.shade]]), 0, 1.6);
      drawEye(c, 19.6, 21.6 + bob, 2.8, 3.3, { c1: '#2f6ad0', c2: '#7ab4ff' }, 2, f === 3, sk.base);
      drawEye(c, 28.4, 21.6 + bob, 2.8, 3.3, { c1: '#2f6ad0', c2: '#7ab4ff' }, 2, f === 3, sk.base);
      eNo(c, 16.4, 25.4 + bob, 2.2, 1.3, 'rgba(255,130,140,.4)'); eNo(c, 31.6, 25.4 + bob, 2.2, 1.3, 'rgba(255,130,140,.4)');
      strokeC(c, '#9a4a3c', 1.2); c.beginPath(); c.arc(24.2, 25.8 + bob, 2.2, 0.25, Math.PI - 0.25); c.stroke();
      E(c, 24, 13.4 + bob, 10.4, 6.6, lg(c, 0, 6 + bob, 0, 20 + bob, [[0, hairL], [0.5, hair], [1, hairD]]), 0, 1.6);
      BL(c, [[14, 14 + bob], [16.5, 10 + bob], [22, 14.5 + bob], [28, 11 + bob], [33.6, 14 + bob], [31.5, 18 + bob], [27, 16.4 + bob], [22.6, 17.6 + bob], [17, 16.2 + bob]], lg(c, 0, 10 + bob, 0, 18 + bob, [[0, hairL], [0.6, hair], [1, hairD]]), 1.4);
      BL(c, [[13, 12 + bob], [15, 6.4 + bob], [24, 5 + bob], [33, 7.4 + bob], [34.5, 12 + bob], [24, 10.6 + bob]], lg(c, 0, 5 + bob, 0, 12 + bob, [[0, '#7cc67a'], [0.5, '#52a058'], [1, '#357642']]), 1.6);
      E(c, 24, 11.2 + bob, 13.4, 2.8, lg(c, 0, 8 + bob, 0, 14 + bob, [[0, '#5fae62'], [1, '#3a7c48']]), 0, 1.4);
      rrNo(c, 14.5, 10 + bob, 19, 2.4, 1.2, '#2f6a3c'); E(c, 23.6, 11.2 + bob, 2, 2, '#ffd75a', 0, 1);
      BL(c, [[30, 8.4 + bob], [35, 2.4 + bob], [41, 0 + bob], [39, 5 + bob], [33, 9.4 + bob]], lg(c, 30, 8 + bob, 41, 0 + bob, [[0, '#fff6e0'], [1, '#f0dcae']]), 1.4);
      strokeC(c, '#c8a86a', 0.9); c.beginPath(); c.moveTo(31, 8 + bob); c.lineTo(39.4, 1.6 + bob); c.stroke();
    },
    // ---------- 벤: 넓은 어깨 · 수염 · 붉은 앞치마 · 대장장이 망치 ----------
    ben(c, f, t) {
      const bob = [0, 1, 0, 1][f % 4];
      const sk = { base: '#ecb88e', shade: '#cf946a', light: '#f8d4b4' };
      const hair = '#4a3020', hairL = '#6e4c32', hairD = '#32200f';
      c.save(); c.translate(38, 36 + bob); c.rotate(0.24);
      RR(c, -1.8, -30, 3.6, 38, 1.8, lg(c, -2, 0, 2, 0, [[0, '#b98c5a'], [0.5, '#8a6238'], [1, '#6a4826']]), 1.4);
      RR(c, -11, -36, 22, 12, 4, lg(c, 0, -36, 0, -24, [[0, '#e2e6ec'], [0.45, '#a8b0bc'], [1, '#6f7784']]), 1.6);
      rrNo(c, -8, -33.6, 16, 2.2, 1.1, 'rgba(255,255,255,.45)');
      c.restore();
      RR(c, 11.5, 47 + bob, 10, 12, 3.4, '#6a4a30', 1.5); RR(c, 26, 47 + bob, 10, 12, 3.4, '#5c3e28', 1.5);
      RR(c, 9.5, 55 + bob, 13.5, 7, 3.2, '#46301e', 1.6); RR(c, 24.5, 55 + bob, 13.5, 7, 3.2, '#3c281a', 1.6);
      RR(c, 8.5, 28 + bob, 31, 24, 9, lg(c, 0, 28 + bob, 0, 52 + bob, [[0, '#8ba678'], [0.5, '#6f8a5a'], [1, '#526b44']]), 1.7);
      BL(c, [[14, 30 + bob], [34, 30 + bob], [37.5, 58], [10.5, 58]], lg(c, 0, 30 + bob, 0, 58, [[0, '#c85a42'], [0.5, '#a8422e'], [1, '#7e2e20']]), 1.6);
      strokeC(c, '#7a3020', 2.4); c.beginPath(); c.moveTo(17, 30 + bob); c.lineTo(14, 17 + bob); c.stroke(); c.beginPath(); c.moveTo(31, 30 + bob); c.lineTo(34, 17 + bob); c.stroke();
      RR(c, 21, 41 + bob, 10, 8, 2.4, '#8a3524', 1.2); rrNo(c, 23, 43 + bob, 6, 1.2, 1, '#e0b06a');
      xArm(c, 7, 32 + bob, 5, 45 + bob, sk.base, sk.base); rrNo(c, 2.4, 39.5 + bob, 7.4, 4.4, 2, '#7a5230');
      xArm(c, 41, 32 + bob, 43, 45 + bob, sk.shade, sk.shade); rrNo(c, 39.6, 39.5 + bob, 7.4, 4.4, 2, '#6a4428');
      E(c, 13.4, 17 + bob, 2.2, 2.8, sk.shade, 0, 1.3); E(c, 34.6, 17 + bob, 2.2, 2.8, sk.base, 0, 1.3);
      E(c, 24, 16 + bob, 9.8, 9.2, lg(c, 0, 7 + bob, 0, 25 + bob, [[0, sk.light], [0.45, sk.base], [1, sk.shade]]), 0, 1.6);
      E(c, 24, 8.6 + bob, 9.8, 4.6, hair, 0, 1.5);
      rrNo(c, 14.4, 8 + bob, 19.2, 2.6, 1.3, '#7a3a2a'); E(c, 24, 9.2 + bob, 2.2, 2.2, '#e6b84a', 0, 1.1);
      // 얼굴
      drawEye(c, 19.8, 17.4 + bob, 2.4, 2.9, { c1: '#3a2a1a', c2: '#7a5a3a' }, 0, f === 3, sk.base);
      drawEye(c, 28.2, 17.4 + bob, 2.4, 2.9, { c1: '#3a2a1a', c2: '#7a5a3a' }, 0, f === 3, sk.base);
      strokeC(c, hairD, 2); c.beginPath(); c.moveTo(16.6, 13 + bob); c.lineTo(22, 13.4 + bob); c.stroke(); c.beginPath(); c.moveTo(26, 13.4 + bob); c.lineTo(31.4, 13 + bob); c.stroke();
      E(c, 24, 20.4 + bob, 3.2, 2.2, '#e0a07a', 0, 1.1);
      // 수염
      BL(c, [[15, 23 + bob], [19, 21.6 + bob], [24, 22 + bob], [29, 21.6 + bob], [33, 23 + bob], [34, 30 + bob], [30, 37 + bob], [24, 41 + bob], [18, 37 + bob], [14, 30 + bob]], lg(c, 0, 21 + bob, 0, 41 + bob, [[0, hairL], [0.45, hair], [1, hairD]]), 1.6);
      BL(c, [[17.6, 22.8 + bob], [21, 21.8 + bob], [24, 22.8 + bob], [27, 21.8 + bob], [30.4, 22.8 + bob], [28, 24.8 + bob], [24, 24 + bob], [20, 24.8 + bob]], '#7a5a3c', 1.1);
    },
    // ---------- 미아: 둥근 안경 · 보라 학자 모자 · 초록 물약 · 숄 ----------
    mia(c, f, t) {
      const bob = [0, -1, 0, 1][f % 4];
      const hair = '#cbb8e6', hairL = '#efe4fc', hairD = '#9c88c2';
      const sk = { base: '#ffe6d0', shade: '#ecb99c', light: '#fff5ea' };
      BL(c, [[15, 30 + bob], [33, 30 + bob], [39, 57], [9, 57]], lg(c, 0, 30 + bob, 0, 57, [[0, '#6a4e9e'], [0.5, '#4c3878'], [1, '#332654']]), 1.6);
      BL(c, [[17, 31 + bob], [31, 31 + bob], [34.5, 57], [13.5, 57]], lg(c, 0, 31 + bob, 0, 57, [[0, '#5a5494'], [0.5, '#403a72'], [1, '#2c2852']]), 1.6);
      rrNo(c, 24, 34 + bob, 2.2, 21, 1, '#7a72c0'); rrNo(c, 14.5, 55, 19, 2.4, 1.2, '#e0b85a');
      BL(c, [[15, 30 + bob], [22, 34 + bob], [17.5, 46 + bob], [11.5, 42 + bob]], '#7a5ab0', 1.4);
      BL(c, [[33, 30 + bob], [26, 34 + bob], [30.5, 46 + bob], [36.5, 42 + bob]], '#684a9c', 1.4);
      xArm(c, 14, 34 + bob, 12.5, 42 + bob, '#5a4a8c', sk.shade);
      xArm(c, 34, 34 + bob, 35.5, 41 + bob, '#4c3c7c', sk.base);
      E(c, 35.5, 46.5 + bob, 5.4, 5.4, lg(c, 31, 41 + bob, 40, 52 + bob, [[0, '#e8f4fa'], [1, '#b8d4e4']]), 0, 1.4);
      eNo(c, 35.5, 47.4 + bob, 4.1, 4.1, lg(c, 0, 43 + bob, 0, 52 + bob, [[0, '#a4ecaa'], [1, '#4fb864']]));
      eNo(c, 33.8, 45.4 + bob, 1.4, 1.2, 'rgba(255,255,255,.85)');
      RR(c, 33.8, 39.6 + bob, 3.4, 3, 1.2, '#8a5a34', 1.1);
      BL(c, [[13.5, 18 + bob], [9.8, 22 + bob], [9.6, 28 + bob], [13, 29 + bob], [15.4, 25 + bob], [15.6, 20 + bob]], hairD, 1.4);
      BL(c, [[34.5, 18 + bob], [38.2, 22 + bob], [38.4, 28 + bob], [35, 29 + bob], [32.6, 25 + bob], [32.4, 20 + bob]], hairD, 1.4);
      E(c, 24, 22 + bob, 9.4, 9.0, lg(c, 0, 12 + bob, 0, 32 + bob, [[0, sk.light], [0.45, sk.base], [1, sk.shade]]), 0, 1.6);
      E(c, 24, 15.6 + bob, 10.2, 5.8, lg(c, 0, 9 + bob, 0, 21 + bob, [[0, hairL], [0.5, hair], [1, hairD]]), 0, 1.5);
      BL(c, [[16, 16 + bob], [20, 19 + bob], [18, 22 + bob], [14, 20 + bob]], hair, 1.3);
      BL(c, [[32, 16 + bob], [28, 19 + bob], [30, 22 + bob], [34, 20 + bob]], hairD, 1.3);
      drawEye(c, 19.4, 22.6 + bob, 2.4, 2.9, { c1: '#6a4ac4', c2: '#b48cf2' }, 2, f === 3, sk.base);
      drawEye(c, 28.6, 22.6 + bob, 2.4, 2.9, { c1: '#6a4ac4', c2: '#b48cf2' }, 2, f === 3, sk.base);
      strokeC(c, '#e6bc4e', 1.7); c.beginPath(); c.arc(19.4, 22.6 + bob, 4.5, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(28.6, 22.6 + bob, 4.5, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(23.9, 22 + bob); c.lineTo(24.1, 22 + bob); c.stroke();
      c.fillStyle = 'rgba(170,225,255,.2)'; c.beginPath(); c.arc(19.4, 22.6 + bob, 3.9, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(28.6, 22.6 + bob, 3.9, 0, Math.PI * 2); c.fill();
      strokeC(c, '#9a4a3c', 1.2); c.beginPath(); c.arc(24, 26.6 + bob, 2.1, 0.25, Math.PI - 0.25); c.stroke();
      eNo(c, 15.4, 26.4 + bob, 2, 1.2, 'rgba(255,130,140,.4)'); eNo(c, 32.6, 26.4 + bob, 2, 1.2, 'rgba(255,130,140,.4)');
      E(c, 24, 10.6 + bob, 17.4, 4.2, lg(c, 0, 6 + bob, 0, 14 + bob, [[0, '#7a5ab0'], [1, '#4a327a']]), 0, 1.6);
      BL(c, [[15.4, 9.6 + bob], [20.5, 1 + bob], [23.4, 0.4 + bob], [27.5, 2.5 + bob], [32.6, 9.6 + bob]], lg(c, 0, 0 + bob, 0, 10 + bob, [[0, '#8a66c4'], [0.5, '#5e4296'], [1, '#432f72']]), 1.6);
      rrNo(c, 15.8, 6 + bob, 16.4, 2.6, 1.3, '#f0c455');
      c.fillStyle = '#ffe48a'; c.strokeStyle = OL; c.lineWidth = 1; c.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? 1.4 : 3.0; c.lineTo(28.4 + Math.cos(a) * rr2, 4.2 + bob + Math.sin(a) * rr2); }
      c.closePath(); c.fill(); c.stroke();
    },
    // ---------- 아멜: 긴 흰 수염 · 지팡이 · 금빛 장식 로브 ----------
    amel(c, f, t) {
      const bob = [0, 1, 0, 1][f % 4];
      const sk = { base: '#ffdcc0', shade: '#ecb894', light: '#fff0e0' };
      const white = '#f8f6f0', whiteD = '#dcd8ce';
      c.save(); c.translate(41.5, 36 + bob); c.rotate(0.04);
      RR(c, -1.6, -28, 3.2, 50, 1.6, lg(c, -1.6, 0, 1.6, 0, [[0, '#c89a66'], [0.5, '#96683c'], [1, '#6c4826']]), 1.5);
      const gl = c.createRadialGradient(0, -30, 1, 0, -30, 14);
      gl.addColorStop(0, 'rgba(255,236,150,.75)'); gl.addColorStop(1, 'rgba(255,236,150,0)');
      c.fillStyle = gl; c.fillRect(-15, -45, 30, 30);
      E(c, 0, -30, 4.4, 4.4, lg(c, 0, -34, 0, -26, [[0, '#fff6c0'], [0.5, '#ffd45a'], [1, '#e8a82a']]), 0, 1.3);
      eNo(c, -1.4, -31.4, 1.4, 1.2, '#fffce8');
      c.restore();
      BL(c, [[16, 33 + bob], [32, 33 + bob], [40, 61], [8, 61]], lg(c, 0, 33 + bob, 0, 61, [[0, '#fffaf0'], [0.5, '#f0e6d0'], [1, '#d6c6a4']]), 1.6);
      eNo(c, 19, 40 + bob, 5, 16, 'rgba(255,255,255,.4)', 0.05);
      rrNo(c, 8.6, 56.4, 30.4, 3.2, 1.6, '#e0b850'); rrNo(c, 22.4, 36 + bob, 3.4, 21, 1.4, '#d8b04a');
      xArm(c, 12, 36 + bob, 11, 46 + bob, '#e8dcc0', sk.base);
      xArm(c, 36, 36 + bob, 38, 44 + bob, '#f4ecda', sk.shade);
      E(c, 13, 22 + bob, 2.2, 2.8, sk.shade, 0, 1.3); E(c, 35, 22 + bob, 2.2, 2.8, sk.base, 0, 1.3);
      E(c, 24, 21.6 + bob, 9.4, 9.0, lg(c, 0, 12 + bob, 0, 31 + bob, [[0, sk.light], [0.45, sk.base], [1, sk.shade]]), 0, 1.6);
      E(c, 14.6, 20 + bob, 3.0, 4.2, white, 0, 1.4); E(c, 33.4, 20 + bob, 3.0, 4.2, whiteD, 0, 1.4);
      if (f === 3) { strokeC(c, '#5a4a3a', 1.4); c.beginPath(); c.moveTo(17.4, 22.4 + bob); c.lineTo(22, 22.4 + bob); c.stroke(); c.beginPath(); c.moveTo(26, 22.4 + bob); c.lineTo(30.6, 22.4 + bob); c.stroke(); }
      else { drawEye(c, 19.8, 22 + bob, 2.2, 2.6, { c1: '#5a4a3a', c2: '#9a8064' }, 0, false, sk.base); drawEye(c, 28.2, 22 + bob, 2.2, 2.6, { c1: '#5a4a3a', c2: '#9a8064' }, 0, false, sk.base); }
      strokeC(c, '#8a7868', 1.7); c.beginPath(); c.moveTo(17, 18.8 + bob); c.lineTo(22, 18.2 + bob); c.stroke(); c.beginPath(); c.moveTo(26, 18.2 + bob); c.lineTo(31, 18.8 + bob); c.stroke();
      E(c, 24, 23.6 + bob, 2.2, 1.8, sk.shade, 0, 1.1);
      BL(c, [[15.4, 25 + bob], [19, 23.6 + bob], [24, 24.4 + bob], [29, 23.6 + bob], [32.6, 25 + bob], [35, 37 + bob], [30, 49 + bob], [24, 55 + bob], [18, 49 + bob], [13, 37 + bob]], lg(c, 0, 24 + bob, 0, 55 + bob, [[0, '#ffffff'], [0.6, white], [1, whiteD]]), 1.6);
      eNo(c, 24, 38 + bob, 4.4, 11, 'rgba(255,255,255,.8)');
      BL(c, [[15.6, 26.4 + bob], [20, 24.4 + bob], [24, 26 + bob], [28, 24.4 + bob], [32.4, 26.4 + bob], [29, 28.6 + bob], [24, 27.4 + bob], [19, 28.6 + bob]], '#ffffff', 1.2);
      eNo(c, 15.4, 26.8 + bob, 2, 1.2, 'rgba(255,130,140,.36)'); eNo(c, 32.6, 26.8 + bob, 2, 1.2, 'rgba(255,130,140,.36)');
      rrNo(c, 15.4, 14.4 + bob, 17.2, 2.4, 1.2, '#e6bc4e'); E(c, 24, 13.4 + bob, 2.4, 2.4, '#fff0a8', 0, 1.1);
    },
    // ---------- 리아: 주황 양갈래 · 빨간 두건 · 가죽 앞치마 · 원형 방패 ----------
    ria(c, f, t) {
      const bob = [0, -1, 0, 1][f % 4];
      const hair = '#e8823c', hairL = '#f8ac62', hairD = '#b85c22';
      const sk = { base: '#ffe4cc', shade: '#f0b896', light: '#fff4e8' };
      BL(c, [[13, 14 + bob], [7.5, 12 + bob], [4.5, 20 + bob], [6.5, 30 + bob], [11, 30 + bob], [9.5, 21 + bob], [12.5, 17 + bob]], lg(c, 4, 12 + bob, 12, 30 + bob, [[0, hairL], [0.5, hair], [1, hairD]]), 1.6);
      BL(c, [[35, 14 + bob], [40.5, 12 + bob], [43.5, 20 + bob], [41.5, 30 + bob], [37, 30 + bob], [38.5, 21 + bob], [35.5, 17 + bob]], lg(c, 36, 12 + bob, 44, 30 + bob, [[0, hairL], [0.5, hair], [1, hairD]]), 1.6);
      E(c, 12.4, 12.6 + bob, 2.2, 2.2, '#ffd75a', 0, 1.1); E(c, 35.6, 12.6 + bob, 2.2, 2.2, '#ffd75a', 0, 1.1);
      RR(c, 18, 47 + bob, 5.8, 11, 2.6, '#7a5a3a', 1.4); RR(c, 24.4, 47 + bob, 5.8, 11, 2.6, '#6a4a30', 1.4);
      RR(c, 16.8, 54.5 + bob, 8, 7, 3, '#573a26', 1.5); RR(c, 23.4, 54.5 + bob, 8, 7, 3, '#4a3020', 1.5);
      RR(c, 16, 30 + bob, 16.4, 19, 5, lg(c, 0, 30 + bob, 0, 49 + bob, [[0, '#fff6e4'], [1, '#e8d4ae']]), 1.5);
      BL(c, [[18.4, 32 + bob], [31, 32 + bob], [34, 54.5 + bob], [15.6, 54.5 + bob]], lg(c, 0, 32 + bob, 0, 54 + bob, [[0, '#b07c48'], [0.5, '#8a5a34'], [1, '#664022']]), 1.6);
      eNo(c, 20.6, 42 + bob, 2.4, 9, 'rgba(255,200,140,.24)', 0.05);
      RR(c, 21, 41.6 + bob, 9.4, 6.6, 2, '#6e4628', 1.1); rrNo(c, 23, 43.6 + bob, 5.4, 1.2, 1, '#e6b46a');
      strokeC(c, '#6e4628', 2); c.beginPath(); c.moveTo(21.4, 32 + bob); c.lineTo(19.4, 24 + bob); c.stroke(); c.beginPath(); c.moveTo(28.6, 32 + bob); c.lineTo(30.6, 24 + bob); c.stroke();
      xArm(c, 13, 33 + bob, 11.6, 40 + bob, '#fff6e4', sk.base); rrNo(c, 8.6, 39 + bob, 6.4, 8.6, 3, sk.base);
      E(c, 35.4, 43 + bob, 9.4, 9.4, lg(c, 26, 34 + bob, 45, 53 + bob, [[0, '#d2dae6'], [0.5, '#a8b4c6'], [1, '#7a8698']]), 0, 1.6);
      E(c, 35.4, 43 + bob, 6.4, 6.4, lg(c, 30, 38 + bob, 41, 49 + bob, [[0, '#eef4fc'], [0.5, '#d4deec'], [1, '#a4b2c8']]), 0, 1.1);
      E(c, 35.4, 43 + bob, 2.7, 2.7, lg(c, 0, 40 + bob, 0, 46 + bob, [[0, '#ffe58a'], [1, '#d8a430']]), 0, 1.1);
      eNo(c, 31.8, 38.8 + bob, 2.4, 1.4, 'rgba(255,255,255,.65)', -0.5);
      E(c, 13, 20 + bob, 2.2, 2.8, sk.shade, 0, 1.3); E(c, 35, 20 + bob, 2.2, 2.8, sk.base, 0, 1.3);
      E(c, 24, 19.4 + bob, 9.4, 9.0, lg(c, 0, 10 + bob, 0, 29 + bob, [[0, sk.light], [0.45, sk.base], [1, sk.shade]]), 0, 1.6);
      E(c, 24, 13 + bob, 10.2, 6, lg(c, 0, 6 + bob, 0, 19 + bob, [[0, hairL], [0.5, hair], [1, hairD]]), 0, 1.5);
      BL(c, [[14.4, 15 + bob], [18.5, 17 + bob], [17.5, 21 + bob], [13.6, 20 + bob]], hair, 1.3);
      BL(c, [[33.6, 15 + bob], [29.5, 17 + bob], [30.5, 21 + bob], [34.4, 20 + bob]], hairD, 1.3);
      BL(c, [[14.6, 10.4 + bob], [24, 8.8 + bob], [33.4, 10.4 + bob], [33, 13.4 + bob], [24, 11.8 + bob], [15, 13.4 + bob]], lg(c, 0, 8 + bob, 0, 14 + bob, [[0, '#f07a62'], [0.5, '#d0503c'], [1, '#a8382a']]), 1.4);
      BL(c, [[32.8, 11.4 + bob], [37.6, 12.4 + bob], [35.6, 16.4 + bob], [32.4, 13.6 + bob]], '#c8483a', 1.2);
      drawEye(c, 19.8, 20.4 + bob, 2.8, 3.2, { c1: '#a85a20', c2: '#f0a850' }, 2, f === 3, sk.base);
      drawEye(c, 28.2, 20.4 + bob, 2.8, 3.2, { c1: '#a85a20', c2: '#f0a850' }, 2, f === 3, sk.base);
      eNo(c, 16.4, 24 + bob, 2.2, 1.3, 'rgba(255,130,140,.4)'); eNo(c, 31.6, 24 + bob, 2.2, 1.3, 'rgba(255,130,140,.4)');
      BL(c, [[21.6, 24.4 + bob], [26.4, 24.4 + bob], [25, 27.2 + bob], [23, 27.2 + bob]], '#b8483a', 1.1);
      rrNo(c, 22.4, 24.4 + bob, 3.2, 1.2, 0.6, '#fff');
    },
    // ---------- 토토: 작은 체구 · 버섯 갓 모자 · 배낭 · 나무 지팡이 ----------
    toto(c, f, t) {
      const bob = [0, -1, 0, 1][f % 4];
      const sk = { base: '#ffe6d0', shade: '#efb998', light: '#fff5ea' };
      RR(c, 7, 29 + bob, 13, 18, 5, lg(c, 7, 0, 20, 0, [[0, '#b98a58'], [0.5, '#8a6238'], [1, '#644424']]), 1.5);
      RR(c, 5.6, 26 + bob, 15.4, 5.6, 2.8, lg(c, 0, 26 + bob, 0, 32 + bob, [[0, '#84b074'], [1, '#5c8852']]), 1.4);
      RR(c, 19, 47 + bob, 5.4, 9, 2.6, '#5a8a52', 1.4); RR(c, 24.6, 47 + bob, 5.4, 9, 2.6, '#4c7a48', 1.4);
      RR(c, 17.8, 54.4 + bob, 7.4, 6.4, 2.8, '#70482a', 1.5); RR(c, 23.6, 54.4 + bob, 7.4, 6.4, 2.8, '#5e3c22', 1.5);
      RR(c, 16.6, 31.4 + bob, 14.8, 18.4, 5.6, lg(c, 0, 31 + bob, 0, 50 + bob, [[0, '#84c478'], [0.5, '#5c9e54'], [1, '#3f7a44']]), 1.5);
      strokeC(c, '#8a6238', 2); c.beginPath(); c.moveTo(20.2, 32 + bob); c.lineTo(20.2, 46 + bob); c.stroke(); c.beginPath(); c.moveTo(27.4, 32 + bob); c.lineTo(27.4, 46 + bob); c.stroke();
      rrNo(c, 17, 43.4 + bob, 14, 2.4, 1.2, '#6a4424'); E(c, 24, 44.6 + bob, 2.1, 2.1, '#ffd75a', 0, 1.1);
      xArm(c, 14, 35 + bob, 13, 43 + bob, '#6fb266', sk.base);
      c.save(); c.translate(35.5, 44 + bob); c.rotate(0.08);
      RR(c, -1.6, -18, 3.2, 34, 1.6, lg(c, -1.6, 0, 1.6, 0, [[0, '#c89a66'], [0.5, '#96683c'], [1, '#6c4826']]), 1.4);
      BL(c, [[1, -19], [6.6, -24], [8.4, -19], [3.6, -16]], '#7cc46e', 1.2);
      c.restore();
      xArm(c, 33.4, 36 + bob, 34.4, 43 + bob, '#6fb266', sk.base);
      E(c, 24, 25 + bob, 9.4, 8.8, lg(c, 0, 16 + bob, 0, 34 + bob, [[0, sk.light], [0.45, sk.base], [1, sk.shade]]), 0, 1.6);
      E(c, 15.6, 26 + bob, 2.2, 3.2, '#6a4a2c', 0, 1.3); E(c, 32.4, 26 + bob, 2.2, 3.2, '#54381e', 0, 1.3);
      drawEye(c, 20.2, 26 + bob, 3.1, 3.5, { c1: '#5a3a20', c2: '#a87840' }, 2, f === 3, sk.base);
      drawEye(c, 27.8, 26 + bob, 3.1, 3.5, { c1: '#5a3a20', c2: '#a87840' }, 2, f === 3, sk.base);
      eNo(c, 16.6, 29.6 + bob, 2.2, 1.3, 'rgba(255,130,140,.42)'); eNo(c, 31.4, 29.6 + bob, 2.2, 1.3, 'rgba(255,130,140,.42)');
      eNo(c, 18.2, 29.2 + bob, 0.7, 0.7, '#c88a6a'); eNo(c, 29.8, 29.2 + bob, 0.7, 0.7, '#c88a6a');
      strokeC(c, '#9a4a3c', 1.2); c.beginPath(); c.arc(24, 29.4 + bob, 2.2, 0.25, Math.PI - 0.25); c.stroke();
      c.beginPath(); c.moveTo(7.6, 15.4 + bob);
      c.bezierCurveTo(7.4, 4 + bob, 15, 0.8 + bob, 24, 0.8 + bob);
      c.bezierCurveTo(33, 0.8 + bob, 40.6, 4 + bob, 40.4, 15.4 + bob);
      c.quadraticCurveTo(24, 20 + bob, 7.6, 15.4 + bob); c.closePath();
      c.fillStyle = lg(c, 0, 0.8 + bob, 0, 19 + bob, [[0, '#ff9a62'], [0.45, '#e8703c'], [1, '#bf4e26']]); c.fill(); strokeC(c, OL, 1.7);
      E(c, 24, 15.4 + bob, 15.4, 3.4, '#f8e8c8', 0, 1.3);
      const spots = [[15.6, 9.6, 3.2, 2.4, -0.3], [27.6, 6.6, 3.8, 2.8, 0], [33.4, 12, 2.6, 2, 0.2], [21, 12.4, 2.4, 1.8, 0.1]];
      for (const s of spots) eNo(c, s[0], s[1] + bob, s[2], s[3], '#fff4e0', s[4]);
      eNo(c, 17.6, 5.6 + bob, 6, 2.2, 'rgba(255,255,255,.45)', -0.4);
    },
    // ---------- 빈: 마른 체형 · 초록 망토 · 주황 스카프 · 랜턴 · 고글 · 등에 창 ----------
    bin(c, f, t) {
      const bob = [0, -1, 0, 1][f % 4], sw = [0, 1, 2, 1][f % 4];
      const hair = '#43503f', hairL = '#687a5e', hairD = '#2f3a2c';
      const sk = { base: '#f4caa4', shade: '#d8a680', light: '#ffe0c4' };
      c.save(); c.translate(24, 32 + bob); c.rotate(-0.72);
      RR(c, -1.8, -30, 3.6, 62, 1.8, lg(c, -1.8, 0, 1.8, 0, [[0, '#c89a66'], [0.5, '#96683c'], [1, '#6c4826']]), 1.4);
      BL(c, [[0, -41], [5.6, -30], [2.4, -32], [0, -27], [-2.4, -32], [-5.6, -30]], lg(c, 0, -41, 0, -27, [[0, '#f4f8ff'], [0.5, '#c0cce0'], [1, '#8a98b0']]), 1.4);
      c.restore();
      BL(c, [[14, 30 + bob], [33, 30 + bob], [37 + sw, 55], [24, 58], [8 + sw, 55]], lg(c, 0, 30 + bob, 0, 58, [[0, '#5c8058'], [0.5, '#425c40'], [1, '#2c4230']]), 1.7);
      eNo(c, 20, 44 + bob, 5, 10, 'rgba(130,170,120,.2)', 0.3);
      strokeC(c, 'rgba(30,46,30,.4)', 1.2); c.beginPath(); c.moveTo(30, 34 + bob); c.quadraticCurveTo(32, 44, 33 + sw, 51); c.stroke();
      RR(c, 18.6, 49 + bob, 5.4, 10, 2.6, '#3d3e4a', 1.4); RR(c, 24.8, 49 + bob, 5.4, 10, 2.6, '#333440', 1.4);
      RR(c, 17.6, 56 + bob, 7.4, 5.6, 2.6, '#553a26', 1.4); RR(c, 24.2, 56 + bob, 7.4, 5.6, 2.6, '#48301e', 1.4);
      const gl = c.createRadialGradient(13, 52 + bob, 1, 13, 52 + bob, 12);
      gl.addColorStop(0, 'rgba(255,225,130,.55)'); gl.addColorStop(1, 'rgba(255,225,130,0)');
      c.fillStyle = gl; c.fillRect(1, 40 + bob, 24, 24);
      strokeC(c, OL, 1.8); c.beginPath(); c.moveTo(15.5, 41 + bob); c.lineTo(13.5, 47 + bob); c.stroke();
      RR(c, 9.2, 46.6 + bob, 9.2, 11.4, 3, lg(c, 9, 0, 19, 0, [[0, '#6e6252'], [1, '#463e34']]), 1.5);
      rrNo(c, 11, 48.4 + bob, 5.6, 7.8, 2, '#ffe490'); eNo(c, 12.4, 50.2 + bob, 1.4, 2.2, '#fffbe0');
      xArm(c, 15.5, 33 + bob, 13, 41 + bob, '#4f6c4a', sk.base);
      BL(c, [[14, 29 + bob], [24, 27.4 + bob], [34, 29 + bob], [34, 33 + bob], [24, 31.4 + bob], [14, 33 + bob]], lg(c, 0, 27 + bob, 0, 33 + bob, [[0, '#f09a62'], [0.5, '#d4783e'], [1, '#a85a2c']]), 1.5);
      BL(c, [[31, 30 + bob], [37 + sw, 33 + bob], [36 + sw, 42 + bob], [30.6, 36 + bob]], '#cf733c', 1.4);
      E(c, 14, 20 + bob, 2.2, 2.8, sk.shade, 0, 1.3); E(c, 34, 20 + bob, 2.2, 2.8, sk.base, 0, 1.3);
      E(c, 24, 19.4 + bob, 9.2, 8.8, lg(c, 0, 10 + bob, 0, 29 + bob, [[0, sk.light], [0.45, sk.base], [1, sk.shade]]), 0, 1.6);
      E(c, 24, 12.6 + bob, 9.8, 5.6, lg(c, 0, 6 + bob, 0, 18 + bob, [[0, hairL], [0.5, hair], [1, hairD]]), 0, 1.5);
      BL(c, [[14.8, 15 + bob], [20.4, 18 + bob], [18, 22 + bob], [13.8, 20 + bob]], hair, 1.3);
      BL(c, [[33.2, 15 + bob], [27.6, 18 + bob], [30, 22 + bob], [34.2, 20 + bob]], hairD, 1.3);
      rrNo(c, 14.4, 10.2 + bob, 19.2, 2.4, 1.2, '#5c4024');
      E(c, 19, 11.4 + bob, 3.2, 3.2, '#8a6238', 0, 1.2); eNo(c, 19, 11.4 + bob, 2.1, 2.1, lg(c, 17, 9 + bob, 21, 14 + bob, [[0, '#e2f6ff'], [1, '#8cc8ec']]));
      E(c, 29, 11.4 + bob, 3.2, 3.2, '#7a5630', 0, 1.2); eNo(c, 29, 11.4 + bob, 2.1, 2.1, lg(c, 27, 9 + bob, 31, 14 + bob, [[0, '#e2f6ff'], [1, '#8cc8ec']]));
      eNo(c, 18.2, 10.5 + bob, 0.9, 0.7, 'rgba(255,255,255,.85)'); eNo(c, 28.2, 10.5 + bob, 0.9, 0.7, 'rgba(255,255,255,.85)');
      drawEye(c, 20, 20.4 + bob, 2.6, 3.1, { c1: '#3f6a4a', c2: '#86c07c' }, 1, f === 3, sk.base);
      drawEye(c, 28, 20.4 + bob, 2.6, 3.1, { c1: '#3f6a4a', c2: '#86c07c' }, 1, f === 3, sk.base);
      strokeC(c, hairD, 1.5); c.beginPath(); c.moveTo(16.6, 16.6 + bob); c.lineTo(22.2, 17.2 + bob); c.stroke(); c.beginPath(); c.moveTo(25.8, 17.2 + bob); c.lineTo(31.4, 16.6 + bob); c.stroke();
      eNo(c, 16.4, 24 + bob, 2, 1.2, 'rgba(255,130,140,.36)'); eNo(c, 31.6, 24 + bob, 2, 1.2, 'rgba(255,130,140,.36)');
      strokeC(c, '#8a5a44', 1.2); c.beginPath(); c.arc(24, 24 + bob, 1.9, 0.25, Math.PI - 0.25); c.stroke();
    },
  };

  const npcCache = new Map();
  A.npcFrame = function (lookId, f) {
    const fr = ((f | 0) % 4 + 4) % 4;
    const key = 'npc3|' + lookId + '|' + fr;
    if (npcCache.has(key)) return npcCache.get(key);
    const [c, x] = mk(48 * SC, 64 * SC);
    x.scale(SC, SC); x.imageSmoothingEnabled = true;
    const fn = NPC_DRAW[lookId] || NPC_DRAW.sophie;
    fn(x, fr, fr * 420 + (NPC_PHASE[lookId] || 0) * 1000);
    if (npcCache.size > 200) npcCache.clear();
    npcCache.set(key, c);
    return c;
  };
  A.NPC_DRAW = NPC_DRAW;
  // NPC 전신(도감/시트 확인용) — 4배 해상도 192×256
  A.npcBig = function (lookId, f) {
    const [c, x] = mk(48 * 4, 64 * 4);
    x.scale(4, 4); x.imageSmoothingEnabled = true;
    const fn = NPC_DRAW[lookId] || NPC_DRAW.sophie;
    fn(x, (f | 0) % 4, (f | 0) * 420);
    return c;
  };

  // ------------------------------------------------------------
  //  초상화 (128×128 — 부드러운 클로즈업)
  // ------------------------------------------------------------
  A.portrait = function (lookId) {
    const gbk = lookId === 'hero' && AK.ART_GEAR ? Object.values(AK.ART_GEAR).join(',') + JSON.stringify(AK.ART_LOOK || {}) : '';
    const key = 'portrait3|' + lookId + '|' + gbk;
    if (heroCache.has(key)) return heroCache.get(key);
    const [c, x] = mk(128, 128);
    const bg = x.createLinearGradient(0, 0, 0, 128); bg.addColorStop(0, '#fffaf0'); bg.addColorStop(1, '#efdfc0');
    x.fillStyle = bg; x.fillRect(0, 0, 128, 128);
    const rad = x.createRadialGradient(64, 54, 8, 64, 64, 82);
    rad.addColorStop(0, 'rgba(255,255,255,.85)'); rad.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = rad; x.fillRect(0, 0, 128, 128);
    x.strokeStyle = 'rgba(190,158,106,.22)'; x.lineWidth = 6; x.beginPath(); x.arc(64, 66, 44, 0, Math.PI * 2); x.stroke();
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    if (lookId === 'hero') {
      const fr = A.heroFrame('idle', 0, AK.ART_GEAR || A.defaultGear(), AK.ART_LOOK);
      // 144×192 → 머리 영역(논리 8..40 × 1..33) = 24..120, 3..99
      x.drawImage(fr, 24, 2, 96, 100, 8, 6, 112, 117);
    } else {
      const fr = A.npcFrame(lookId, 0);
      x.drawImage(fr, 24, 2, 96, 100, 8, 6, 112, 117);
    }
    heroCache.set(key, c);
    return c;
  };

  // ============================================================
  //  보스 — 고목의 수호자 모르가 (부드러운 벡터 일러스트)
  //  origin: 발 중심. 가을빛 수관 · 둥근 손 · 빛나는 눈
  // ============================================================
  function bossBody(ctx, t, opt) {
    const phase = opt.phase || 1, state = opt.state || 'idle', animT = opt.animT || 0;
    const alive = state !== 'dead';
    const sway = Math.sin(t / 1500) * 2;
    const armL = state === 'windup' ? -Math.min(1, animT / 0.45) * 50 : (state === 'slam' ? 26 * Math.min(1, animT * 5) : 0);
    const armR = state === 'volley' ? -Math.min(1, animT / 0.4) * 36 : (state === 'sweep' ? -22 : armL * 0.55);
    const eyeC = phase >= 2 ? '#ff6a48' : '#ffd45a';
    const OLb = '#2f2218';
    const F = (fill, lw) => { ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = OLb; ctx.lineWidth = lw || 4.5; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); };
    const el = (cx, cy, rx, ry, fill, rot, lw) => { U.ell(ctx, cx, cy, rx, ry, rot || 0); F(fill, lw || 4.5); };
    const bl = (pts, fill, lw) => { U.blobPath(ctx, pts); F(fill, lw || 4.5); };

    // 2페이즈 오라
    if (phase >= 2 && alive) {
      const ag = ctx.createRadialGradient(0, -96, 24, 0, -96, 150);
      ag.addColorStop(0, `rgba(255,120,66,${0.16 + 0.04 * Math.sin(t / 300)})`); ag.addColorStop(1, 'rgba(255,120,66,0)');
      ctx.fillStyle = ag; ctx.fillRect(-160, -250, 320, 290);
    }
    // ---- 뿌리 ----
    el(-50, -7, 34, 15, lg(ctx, -80, -20, -20, 8, [[0, '#8a5d38'], [1, '#5c3c24']]), 0, 4.5);
    el(52, -7, 34, 15, lg(ctx, 24, -20, 84, 8, [[0, '#7c5332'], [1, '#523520']]), 0, 4.5);
    el(0, -10, 54, 19, lg(ctx, 0, -28, 0, 10, [[0, '#8a5d38'], [0.6, '#70492a'], [1, '#52341f']]), 0, 5);

    // ---- 몸통 ----
    const trunkPath = () => { ctx.beginPath(); ctx.moveTo(-40, -2); ctx.bezierCurveTo(-56, -30, -44, -78, -37, -108); ctx.bezierCurveTo(-32, -136, -18, -148, 0, -148); ctx.bezierCurveTo(18, -148, 32, -136, 37, -108); ctx.bezierCurveTo(44, -78, 56, -30, 40, -2); ctx.closePath(); };
    trunkPath(); F(lg(ctx, -50, 0, 50, 0, [[0, '#ad7c50'], [0.28, '#8f623c'], [0.65, '#734c2d'], [1, '#593a22']]), 5);
    ctx.save(); trunkPath(); ctx.clip();
    ctx.fillStyle = 'rgba(255,220,170,.12)'; U.rr(ctx, -44, -140, 14, 140, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(58,36,20,.38)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-24, -112 + sway * 0.2); ctx.quadraticCurveTo(-4, -102, 20, -110 + sway * 0.2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-20, -58); ctx.quadraticCurveTo(2, -50, 22, -58); ctx.stroke();
    U.ell(ctx, 22, -44, 7.5, 9.5); ctx.fillStyle = '#54361f'; ctx.fill(); U.ell(ctx, 22, -44, 3.6, 5.2); ctx.fillStyle = '#8a5d38'; ctx.fill();
    if (phase >= 2) {
      ctx.save(); ctx.globalAlpha = 0.8 + 0.15 * Math.sin(t / 240);
      for (const [lw, col] of [[8, 'rgba(255,120,60,.35)'], [3.2, '#ff9a5c']]) {
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-20, -106); ctx.lineTo(-14, -95); ctx.lineTo(-21, -83); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(18, -74); ctx.lineTo(12, -63); ctx.lineTo(18, -52); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
    // 이끼 패치
    bl([[-36, -34], [-24, -40], [-16, -34], [-22, -27], [-34, -27]], lg(ctx, 0, -40, 0, -26, [[0, '#8cc66a'], [1, '#5f9a44']]), 3.2);
    bl([[22, -94], [32, -96], [36, -88], [28, -84], [21, -87]], lg(ctx, 0, -96, 0, -84, [[0, '#8cc66a'], [1, '#5f9a44']]), 3);

    // ---- 팔 ----
    const drawArm = (sgn, angleDeg) => {
      ctx.save(); ctx.translate(sgn * 36, -96); ctx.rotate((sgn < 0 ? 1 : -1) * angleDeg * Math.PI / 180);
      const path = () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(sgn * 34, 12, sgn * 66, 2); };
      path(); strokeC(ctx, OLb, 30);
      path(); ctx.strokeStyle = lg(ctx, 0, -14, sgn * 66, 16, [[0, '#9a6c46'], [0.5, '#7e5634'], [1, '#5e3e24']]); ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.stroke();
      el(sgn * 72, 3, 17, 16, lg(ctx, sgn * 60, -12, sgn * 84, 18, [[0, '#9a6c46'], [1, '#6a4629']]), 0, 4.5);
      el(sgn * 64, -10, 8.5, 5.5, lg(ctx, 0, -16, 0, -4, [[0, '#96d072'], [1, '#64a04a']]), -0.2, 2.8);
      ctx.strokeStyle = 'rgba(50,32,18,.5)'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(sgn * 80, 8); ctx.lineTo(sgn * 78, 15); ctx.stroke();
      ctx.restore();
    };
    drawArm(-1, armL);
    drawArm(1, armR);

    // ---- 얼굴 ----
    el(-20, -100, 14.5, 11.5, '#33261a', 0, 3.8); el(20, -100, 14.5, 11.5, '#33261a', 0, 3.8);
    if (alive && phase >= 2) {
      ctx.save(); ctx.globalAlpha = 0.25 + 0.08 * Math.sin(t / 300);
      U.ell(ctx, -20, -100, 18, 14); ctx.fillStyle = '#ff7a4a'; ctx.fill(); U.ell(ctx, 20, -100, 18, 14); ctx.fillStyle = '#ff7a4a'; ctx.fill();
      ctx.restore();
    }
    for (const sgn of [-1, 1]) {
      const eg = ctx.createRadialGradient(sgn * 20 - 2, -102, 1, sgn * 20, -100, 8);
      eg.addColorStop(0, '#fff8d8'); eg.addColorStop(0.45, eyeC); eg.addColorStop(1, shade(eyeC, -0.35));
      U.ell(ctx, sgn * 20, -100, 7.2, 6.4); ctx.fillStyle = eg; ctx.fill();
    }
    // 눈썹 능선
    for (const sgn of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(sgn * 34, -118); ctx.quadraticCurveTo(sgn * 21, -122, sgn * 7, -116); strokeC(ctx, OLb, 9);
      ctx.beginPath(); ctx.moveTo(sgn * 34, -118); ctx.quadraticCurveTo(sgn * 21, -122, sgn * 7, -116); strokeC(ctx, '#8a5d38', 4.5);
    }
    // 입
    bl([[-18, -80], [-8, -86], [8, -86], [18, -80], [12, -72], [0, -70], [-12, -72]], '#33261a', 4);
    if (alive) {
      bl([[-10, -84], [-5, -83], [-6, -76], [-11, -78]], '#f4e6b8', 2); bl([[10, -84], [5, -83], [6, -76], [11, -78]], '#f4e6b8', 2);
      if (phase >= 2) { bl([[-4, -83], [0, -82], [-0.5, -76], [-4, -78]], '#fff6cc', 1.6); bl([[4, -83], [0, -82], [0.5, -76], [4, -78]], '#fff6cc', 1.6); }
    }
    // 이끼 수염
    bl([[-34, -66], [-22, -72], [-14, -64], [-22, -56], [-34, -58]], lg(ctx, 0, -72, 0, -56, [[0, '#94cc72'], [1, '#5f9a44']]), 3.4);
    bl([[34, -66], [22, -72], [14, -64], [22, -56], [34, -58]], lg(ctx, 0, -72, 0, -56, [[0, '#94cc72'], [1, '#5f9a44']]), 3.4);
    bl([[-18, -60], [0, -68], [18, -60], [12, -50], [0, -46], [-12, -50]], lg(ctx, 0, -68, 0, -46, [[0, '#a2d880'], [0.6, '#78b256'], [1, '#5c9442']]), 3.6);

    // ---- 가지 뿔 (수관 뒤) ----
    for (const sgn of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(sgn * 26, -162); ctx.quadraticCurveTo(sgn * 46, -184, sgn * 38, -213); strokeC(ctx, '#2f2218', 11);
      ctx.beginPath(); ctx.moveTo(sgn * 26, -162); ctx.quadraticCurveTo(sgn * 46, -184, sgn * 38, -213); strokeC(ctx, '#8a5d38', 6);
      ctx.beginPath(); ctx.moveTo(sgn * 41, -193); ctx.lineTo(sgn * 58, -203); strokeC(ctx, '#2f2218', 9);
      ctx.beginPath(); ctx.moveTo(sgn * 41, -193); ctx.lineTo(sgn * 58, -203); strokeC(ctx, '#8a5d38', 4.5);
      el(sgn * 59, -204, 5.5, 4.5, '#f2a84c', sgn * 0.4, 2.4);
    }
    // ---- 가을빛 수관 (둥근 잎 뭉치 여러 겹) ----
    el(-52, -156, 42, 33, lg(ctx, 0, -190, 0, -124, [[0, '#f6aa52'], [0.55, '#e28438'], [1, '#bf5c24']]), 0, 4.5);
    el(54, -157, 42, 33, lg(ctx, 0, -190, 0, -124, [[0, '#ee9c46'], [0.55, '#d6742e'], [1, '#ae5220']]), 0, 4.5);
    el(-27, -191, 27, 18, lg(ctx, 0, -210, 0, -172, [[0, '#ffd07a'], [0.6, '#f29a40'], [1, '#d8782e']]), -0.15, 4);
    el(29, -192, 26, 17, lg(ctx, 0, -210, 0, -172, [[0, '#ffc870'], [0.6, '#ec943c'], [1, '#cc6c2a']]), 0.15, 4);
    el(-2, -174, 48, 34, lg(ctx, 0, -208, 0, -138, [[0, '#ffd486'], [0.45, '#f49c42'], [1, '#cc6a2a']]), 0, 4.5);
    eNo(ctx, -30, -186, 16, 6, 'rgba(255,255,255,.25)', -0.3);
    eNo(ctx, 12, -190, 10, 4.5, 'rgba(255,255,255,.18)', -0.2);
    // 잎사귀 포인트
    el(-84, -142, 14, 8, '#a94c1e', -0.5, 3.2);
    el(86, -143, 14, 8, '#b95822', 0.5, 3.2);
    el(-2, -148, 10, 5, '#ffe2a0', 0, 2.2);
    // 늘어진 덩굴 2개
    for (const [lx, col] of [[-48, '#8cc668'], [44, '#e0863a']]) {
      const ex = lx + sway * 0.6;
      ctx.beginPath(); ctx.moveTo(lx, -140); ctx.quadraticCurveTo(lx + sway * 0.3, -130, ex, -120); strokeC(ctx, OLb, 7);
      ctx.beginPath(); ctx.moveTo(lx, -140); ctx.quadraticCurveTo(lx + sway * 0.3, -130, ex, -120); strokeC(ctx, '#7a5230', 3.2);
      el(ex, -116, 7, 5.5, col, sway * 0.05, 2.6);
    }
  }
  A.drawBoss = function (ctx, t, opt) {
    opt = opt || {};
    const state = opt.state || 'idle', animT = opt.animT || 0;
    if (state === 'dead' && animT > 1.2) return;
    ctx.save();
    if (state === 'dead') { ctx.globalAlpha = Math.max(0, 1 - animT * 0.8); ctx.translate(0, animT * 30); }
    bossBody(ctx, t, opt);
    ctx.restore();
  };
})();
