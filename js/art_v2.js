// ============================================================
//  모험왕국 v2.1 — 아트 확장
//  · 커스터마이징 반영 영웅 스프라이트(헤어 6·머리색 10·피부 5·눈 4·눈색 6·의상 6·의상색 8)
//  · NPC 8명 완전 고유 디자인(체형·복장·소품·팔레트·대기포즈)
//  · 보스 모르가 — 곡선·그라데이션 기반 유기적 재작화
// ============================================================
(function () {
  const AK = window.AK;
  const A = AK.Art;
  const P = (x, px, py, w, h, c) => { x.fillStyle = c; x.fillRect(Math.round(px), Math.round(py), Math.round(w), Math.round(h)); };
  const ell = (x, cx, cy, rx, ry, c) => { x.fillStyle = c; for (let yy = Math.floor(cy - ry); yy <= Math.ceil(cy + ry); yy++) for (let xx = Math.floor(cx - rx); xx <= Math.ceil(cx + rx); xx++) if (((xx + 0.5 - cx) / rx) ** 2 + ((yy + 0.5 - cy) / ry) ** 2 <= 1) x.fillRect(xx, yy, 1, 1); };
  const shade = A.shade, mk = A.mk;

  // ------------------------------------------------------------
  //  유틸: 부드러운 도형(안티 여유를 남기지 않는 캔버스 path)
  // ------------------------------------------------------------
  function circ(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
  function elp(c, x, y, rx, ry, col, rot) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2); c.fill(); }
  function rr(c, x, y, w, h, r, col) { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
  function poly(c, pts, col) { c.fillStyle = col; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); c.fill(); }
  function stroke(c, x1, y1, x2, y2, col, w) { c.strokeStyle = col; c.lineWidth = w || 1; c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
  function outlined(cv, col) { return A.addOutline(cv, col || '#2e2118'); }

  // gearFromEquip: 장착 장비가 없으면 커스터마이징 의상이 그대로 보인다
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
  //  영웅 포즈·검 그리기 (art.js와 동일 규칙)
  // ------------------------------------------------------------
  const GEAR_COL = {
    top_cloth: { main: '#c8864a', trim: '#f0d090', sleeve: '#f4e8cc' },
    top_leather: { main: '#a06a3a', trim: '#e0b06a', sleeve: '#e8d0a8' },
    top_iron: { main: '#b8c4d4', trim: '#e8f0f8', sleeve: '#8a98ac' },
    top_guardian: { main: '#4f8a4a', trim: '#f0c85a', sleeve: '#8fd07a' },
    pants_cloth: '#8a6a4a', pants_leather: '#7a5a3a', pants_iron: '#8a94a6',
    shoes_cloth: '#7a5232', shoes_leather: '#5c3a22', shoes_wind: '#4a9a8a',
    gloves_cloth: '#e8d8b8', gloves_leather: '#8a5a32', gloves_iron: '#a8b4c4',
    cloak_init: '#5aa84a', cloak_forest: '#3f8a5a', cape_hero: '#d84a4a',
  };
  const WEAPON = A.WEAPON;
  const ANIM_FRAMES = { idle: 4, walk: 6, run: 8, jump: 2, fall: 2, attack: 5, q: 6, e: 6, r: 6, f: 4, hurt: 3, climb: 4, sit: 4, dead: 2 };
  A.ANIM_FRAMES = (anim) => ANIM_FRAMES[anim] || 1;

  function pose(anim, f) {
    const p = { bob: 0, lean: 0, legA: 0, legB: 0, armSwing: 0, wAngle: -35, wOffX: 0, wOffY: 0, squash: 1, headY: 0, blink: false, capeSway: 0, shield: false, spin: 0 };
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
      case 'e': { const set = [-90, -30, 30, 90, 30, -30]; p.wAngle = set[Math.min(5, f)]; p.spin = [0.5, 0.9, 1, 0.9, 0.5, 0.8][Math.min(5, f)]; p.bob = -1; p.legA = 2; p.legB = -2; p.capeSway = 4; break; }
      case 'r': { p.lean = 7; p.wAngle = [10, 6, 4, 4, 6, 0][Math.min(5, f)]; p.wOffX = 4; p.wOffY = 1; p.legA = 5; p.legB = -5; p.armSwing = -5; p.capeSway = 6; break; }
      case 'f': p.shield = true; p.wAngle = -100 + f * 2; p.lean = -2; p.legA = 3; p.legB = -3; p.bob = 0; p.capeSway = [0, 1, 0, -1][f % 4]; break;
      case 'hurt': p.bob = [1, 2, 1][f % 3]; p.lean = -4; p.wAngle = -50; p.legA = -2; p.legB = 3; p.blink = true; break;
      case 'climb': p.legA = [3, -3, 3, -3][f % 4]; p.legB = [-3, 3, -3, 3][f % 4]; p.armSwing = [-2, 2, -2, 2][f % 4]; p.wAngle = -80; p.capeSway = 0; p.bob = [0, -1, 0, -1][f % 4]; break;
      case 'sit': p.bob = [0, 0, -1, 0][f % 4]; p.legA = 6; p.legB = 6; p.wAngle = 80; p.wOffX = 1; p.wOffY = 5; p.lean = -2; break;
      case 'dead': p.bob = 3 + f * 2; p.lean = -6; p.legA = -5; p.legB = 5; p.wAngle = 90; break;
    }
    return p;
  }
  function drawSword(x, type, hx, hy, angleDeg, scale) {
    if (!type || type === 'none') return;
    const w = WEAPON[type] || WEAPON.wood;
    const rad = angleDeg * Math.PI / 180, len = 25 * (scale || 1);
    const dx = Math.cos(rad), dy = Math.sin(rad), px = -dy, py = dx;
    for (let k = 1; k <= 3; k++) P(x, hx - dx * k * 1.8 - 1, hy - dy * k * 1.8 - 1, 3, 3, k === 3 ? w.guard : w.grip);
    P(x, hx - dx * 7.4 - 1, hy - dy * 7.4 - 1, 3, 3, w.guard);
    for (let i = 3; i < len; i += 1.25) {
      const bx = hx + dx * i, by = hy + dy * i, tip = i > len - 4;
      P(x, bx - 1.5, by - 1.5, 3, 3, tip ? w.edge : w.blade);
      P(x, bx + px * 1.4 - 0.5, by + py * 1.4 - 0.5, 2, 2, w.edge);
      if (!tip && i % 3 < 1.0) P(x, bx - 1.5, by - 1.5, 1, 1, shade(w.blade, 0.25));
    }
    for (let k = -2; k <= 2; k++) P(x, hx + px * k * 1.7 - 1, hy + py * k * 1.7 - 1, 3, 3, k < 0 ? w.guard : shade(w.guard, -0.2));
    if (w.gem) P(x, hx - 1, hy - 1, 3, 3, w.gem);
    if (w.leaf) for (let i = 6; i < len - 4; i += 8) { const bx = hx + dx * i, by = hy + dy * i; P(x, bx + px * 3.4 - 1, by + py * 3.4 - 1, 3, 3, '#7fe06a'); P(x, bx + px * 4.4, by + py * 4.4, 2, 2, '#d8ff8a'); }
  }

  const HERO_OUTLINE = '#3b2413';

  // 머리 뒤쪽(포니·트윈테일·롱헤어)
  function backHair(x, hs, cx, bobY, hair, hairL, hairD) {
    if (hs === 2) { // 사이드 포니 (뒤쪽으로 흘러내림)
      elp(x, cx - 14, 24 + bobY, 5, 8, hairD, -0.35);
      elp(x, cx - 17, 31 + bobY, 5.5, 10, hair, -0.3);
      elp(x, cx - 19, 40 + bobY, 4.5, 8, hair, -0.2);
      elp(x, cx - 20, 47 + bobY, 3, 5, hairD, -0.1);
      elp(x, cx - 16, 28 + bobY, 1.8, 6, hairL, -0.3);
      P(x, cx - 14, 17 + bobY, 5, 4, '#e86a5a'); // 리본
    } else if (hs === 3) { // 트윈테일
      elp(x, cx - 15, 22 + bobY, 5, 9, hair, -0.5);
      elp(x, cx - 18, 31 + bobY, 4.5, 8, hairD, -0.35);
      elp(x, cx + 15, 22 + bobY, 5, 9, hair, 0.5);
      elp(x, cx + 18, 31 + bobY, 4.5, 8, hairD, 0.35);
      elp(x, cx - 16, 20 + bobY, 1.6, 5, hairL, -0.5);
      P(x, cx - 17, 16 + bobY, 4, 4, '#f4c85a'); P(x, cx + 13, 16 + bobY, 4, 4, '#f4c85a');
    } else if (hs === 5) { // 롱헤어
      elp(x, cx - 1, 32 + bobY, 13, 20, hairD);
      elp(x, cx, 30 + bobY, 12, 18, hair);
      elp(x, cx - 7, 30 + bobY, 3, 14, hairL);
      elp(x, cx - 12, 46 + bobY, 4, 7, hairD);
      elp(x, cx + 11, 46 + bobY, 4, 7, hairD);
    } else if (hs === 0) { // 단발 보브 — 뒤통수 살짝
      elp(x, cx, 16 + bobY, 14, 12.5, hairD);
    }
  }
  // 앞머리(모자/투구가 없을 때)
  function frontHair(x, hs, hdx, hdy, hair, hairL, hairD) {
    if (hs === 0) { // 단발
      elp(x, hdx, hdy + 8, 14, 10.5, hairD); elp(x, hdx, hdy + 7, 13.2, 9.5, hair);
      P(x, hdx - 8, hdy + 2, 7, 2, hairL); P(x, hdx + 1, hdy + 1, 7, 2, hairL);
      P(x, hdx - 12, hdy + 10, 24, 5, hair); P(x, hdx - 13, hdy + 14, 4, 9, hair); P(x, hdx + 9, hdy + 14, 4, 9, hairD);
      P(x, hdx - 11, hdy + 15, 5, 3, hair); P(x, hdx - 1, hdy + 15, 4, 2, hair); P(x, hdx + 6, hdy + 15, 5, 3, hair);
      P(x, hdx - 12, hdy + 9, 2, 8, hairD); P(x, hdx + 10, hdy + 9, 2, 8, hairD);
    } else if (hs === 1) { // 뱅헤어(기본)
      ell(x, hdx, hdy + 8, 14, 10, hairD); ell(x, hdx, hdy + 7, 13.2, 9, hair);
      P(x, hdx - 8, hdy + 2, 6, 2, hairL); P(x, hdx + 1, hdy + 1, 7, 2, hairL); P(x, hdx - 3, hdy + 6, 4, 1, hairL);
      P(x, hdx - 11, hdy + 10, 22, 5, hair);
      P(x, hdx - 11, hdy + 15, 4, 3, hair); P(x, hdx - 4, hdy + 15, 3, 3, hair); P(x, hdx, hdy + 15, 4, 2, hair); P(x, hdx + 7, hdy + 15, 4, 3, hair);
      P(x, hdx - 12, hdy + 9, 2, 6, hairD); P(x, hdx + 10, hdy + 9, 2, 6, hairD);
      P(x, hdx - 13, hdy + 12, 2, 6, hair); P(x, hdx + 11, hdy + 12, 2, 6, hairD);
      P(x, hdx + 1, hdy - 2, 2, 3, hair); P(x, hdx + 3, hdy - 2, 3, 2, hairL); P(x, hdx - 1, hdy + 0, 2, 2, hair);
    } else if (hs === 2) { // 사이드 포니 — 옆으로 쓸어 넘긴 앞머리
      elp(x, hdx, hdy + 8, 14, 10, hairD); elp(x, hdx, hdy + 7, 13, 9, hair);
      P(x, hdx - 10, hdy + 9, 20, 5, hair);
      P(x, hdx - 11, hdy + 14, 5, 5, hair); P(x, hdx - 4, hdy + 14, 4, 3, hair); P(x, hdx + 2, hdy + 15, 3, 2, hair); P(x, hdx + 8, hdy + 13, 4, 5, hairD);
      P(x, hdx - 6, hdy + 2, 9, 2, hairL); P(x, hdx + 3, hdy + 3, 6, 1, hairL);
      P(x, hdx + 10, hdy + 14, 3, 8, hair); // 옆머리
      P(x, hdx - 13, hdy + 13, 2, 5, hairD);
    } else if (hs === 3) { // 트윈테일 — 가운데 가르마
      elp(x, hdx, hdy + 8, 14, 10, hairD); elp(x, hdx, hdy + 7, 13.2, 9, hair);
      P(x, hdx - 11, hdy + 10, 9, 4, hair); P(x, hdx + 2, hdy + 10, 9, 4, hair);
      P(x, hdx - 1, hdy + 3, 2, 9, hairD);
      P(x, hdx - 11, hdy + 14, 4, 4, hair); P(x, hdx + 7, hdy + 14, 4, 4, hair);
      P(x, hdx - 7, hdy + 2, 5, 2, hairL); P(x, hdx + 3, hdy + 2, 5, 2, hairL);
    } else if (hs === 4) { // 스파이크
      elp(x, hdx, hdy + 9, 13.5, 9.5, hairD); elp(x, hdx, hdy + 8, 12.5, 8.5, hair);
      poly(x, [[hdx - 12, hdy + 8], [hdx - 9, hdy - 5], [hdx - 4, hdy + 4]], hair);
      poly(x, [[hdx - 5, hdy + 4], [hdx, hdy - 8], [hdx + 3, hdy + 3]], hairL);
      poly(x, [[hdx + 2, hdy + 3], [hdx + 8, hdy - 6], [hdx + 9, hdy + 5]], hair);
      poly(x, [[hdx + 8, hdy + 6], [hdx + 14, hdy - 1], [hdx + 12, hdy + 10]], hairD);
      P(x, hdx - 11, hdy + 11, 22, 4, hair);
      P(x, hdx - 10, hdy + 14, 4, 4, hair); P(x, hdx - 2, hdy + 15, 4, 3, hair); P(x, hdx + 6, hdy + 14, 4, 4, hair);
    } else if (hs === 5) { // 롱헤어 — 가르마 + 옆으로 흐르는 앞머리
      elp(x, hdx, hdy + 8, 14, 10.5, hairD); elp(x, hdx, hdy + 7, 13.2, 9.5, hair);
      P(x, hdx - 1, hdy + 4, 2, 8, hairD);
      poly(x, [[hdx - 12, hdy + 10], [hdx - 7, hdy + 3], [hdx - 2, hdy + 10], [hdx - 7, hdy + 15]], hair);
      poly(x, [[hdx + 2, hdy + 10], [hdx + 7, hdy + 3], [hdx + 12, hdy + 10], [hdx + 7, hdy + 15]], hair);
      P(x, hdx - 8, hdy + 2, 5, 2, hairL); P(x, hdx + 4, hdy + 2, 4, 2, hairL);
      P(x, hdx - 13, hdy + 12, 3, 14, hair); P(x, hdx + 10, hdy + 12, 3, 14, hairD);
    }
  }
  // 눈 스타일
  function drawEyes(x, es, hdx, eyeY, ec, blink) {
    if (blink) { P(x, hdx - 8, eyeY + 3, 5, 2, '#3a2a1e'); P(x, hdx + 3, eyeY + 3, 5, 2, '#3a2a1e'); return; }
    if (es === 1) { // 날카로운 눈
      P(x, hdx - 9, eyeY + 1, 6, 5, '#33241a'); P(x, hdx + 3, eyeY + 1, 6, 5, '#33241a');
      P(x, hdx - 8, eyeY + 1, 4, 4, ec.c2); P(x, hdx + 4, eyeY + 1, 4, 4, ec.c2);
      P(x, hdx - 7, eyeY + 2, 2, 3, ec.c1); P(x, hdx + 5, eyeY + 2, 2, 3, ec.c1);
      P(x, hdx - 9, eyeY, 6, 1, '#33241a'); P(x, hdx + 3, eyeY, 6, 1, '#33241a');
      P(x, hdx - 10, eyeY - 2, 7, 1, '#5c3a22'); P(x, hdx + 3, eyeY - 2, 7, 1, '#5c3a22'); // 치켜 올라간 눈썹
      P(x, hdx - 8, eyeY + 1, 1, 1, '#ffffff'); P(x, hdx + 4, eyeY + 1, 1, 1, '#ffffff');
    } else if (es === 2) { // 반짝이는 눈
      P(x, hdx - 9, eyeY - 1, 6, 8, '#33241a'); P(x, hdx + 3, eyeY - 1, 6, 8, '#33241a');
      P(x, hdx - 8, eyeY, 4, 6, ec.c2); P(x, hdx + 4, eyeY, 4, 6, ec.c2);
      P(x, hdx - 7, eyeY + 2, 2, 4, ec.c1); P(x, hdx + 5, eyeY + 2, 2, 4, ec.c1);
      P(x, hdx - 8, eyeY, 2, 2, '#ffffff'); P(x, hdx + 4, eyeY, 2, 2, '#ffffff');
      P(x, hdx - 6, eyeY + 4, 1, 1, '#ffffff'); P(x, hdx + 6, eyeY + 4, 1, 1, '#ffffff');
      P(x, hdx - 7, eyeY + 6, 1, 1, '#fff4c0'); P(x, hdx + 5, eyeY + 6, 1, 1, '#fff4c0');
    } else if (es === 3) { // 졸린 눈
      P(x, hdx - 8, eyeY + 2, 5, 4, '#33241a'); P(x, hdx + 3, eyeY + 2, 5, 4, '#33241a');
      P(x, hdx - 7, eyeY + 3, 3, 3, ec.c2); P(x, hdx + 4, eyeY + 3, 3, 3, ec.c2);
      P(x, hdx - 6, eyeY + 4, 1, 2, ec.c1); P(x, hdx + 5, eyeY + 4, 1, 2, ec.c1);
      P(x, hdx - 9, eyeY + 1, 7, 2, '#3a2a1e'); P(x, hdx + 2, eyeY + 1, 7, 2, '#3a2a1e');
    } else { // 동그란 눈 (기본)
      P(x, hdx - 8, eyeY, 5, 7, '#33241a'); P(x, hdx + 3, eyeY, 5, 7, '#33241a');
      P(x, hdx - 7, eyeY + 1, 3, 5, ec.c2); P(x, hdx + 4, eyeY + 1, 3, 5, ec.c2);
      P(x, hdx - 7, eyeY + 4, 3, 2, ec.c2); P(x, hdx + 4, eyeY + 4, 3, 2, ec.c2);
      P(x, hdx - 6, eyeY + 2, 1, 2, ec.c1); P(x, hdx + 5, eyeY + 2, 1, 2, ec.c1);
      P(x, hdx - 8, eyeY, 2, 2, '#ffffff'); P(x, hdx + 3, eyeY, 2, 2, '#ffffff');
    }
  }

  function heroFrameRaw(anim, f, gear, look) {
    const [c, x] = mk(48, 64);
    const p = pose(anim, f);
    const hc = AK.LOOK.hairColors[look.hairColor] || AK.LOOK.hairColors[2];
    const sk = AK.LOOK.skins[look.skin] || AK.LOOK.skins[1];
    const ec = AK.LOOK.eyeColors[look.eyeColor] || AK.LOOK.eyeColors[0];
    const oc = AK.LOOK.outfitColors[look.outfitColor] || AK.LOOK.outfitColors[0];
    const outfit = look.outfit | 0, hs = look.hair | 0, es = look.eyes | 0;
    const isOutfit = gear.top === 'outfit';
    const topC = isOutfit ? { main: oc.main, trim: oc.trim, sleeve: shade(oc.trim, 0.1) } : (GEAR_COL[gear.top] || GEAR_COL.top_cloth);
    const pantsC = gear.pants === 'pants_base' ? oc.dark : (GEAR_COL[gear.pants] || '#8a6a4a');
    const bootsC = gear.shoes === 'shoes_base' ? '#6a4a30' : (GEAR_COL[gear.shoes] || '#7a5232');
    const gloveC = gear.gloves === 'gloves_base' ? oc.trim : (GEAR_COL[gear.gloves] || '#e8d8b8');
    const capeC = gear.cape ? GEAR_COL[gear.cape] : null;
    const skin = sk.base, skinD = sk.shade, skinL = sk.light;
    const hair = hc.main, hairL = hc.light, hairD = hc.dark;
    const cx = 24 + p.lean, bobY = p.bob, feetY = 61;
    const spinS = p.spin ? Math.max(0.45, Math.abs(p.spin)) : 1;

    // -------- 뒤머리 --------
    if (anim !== 'climb') backHair(x, hs, cx, bobY, hair, hairL, hairD);

    // -------- 망토 --------
    if (capeC && anim !== 'climb') {
      const sway = p.capeSway;
      P(x, cx - 12 + sway, 29 + bobY, 10, 22, shade(capeC, -0.18));
      P(x, cx - 13 + sway * 1.5, 41 + bobY, 12, 13, capeC);
      P(x, cx - 14 + sway * 2, 52 + bobY, 13, 4, shade(capeC, -0.3));
      P(x, cx - 11 + sway, 30 + bobY, 2, 20, shade(capeC, 0.24));
      P(x, cx - 6 + sway, 37 + bobY, 1, 13, shade(capeC, -0.12));
    }

    // -------- 다리 --------
    const legBaseY = 50 + bobY;
    const legAX = cx - 8, legBX = cx + 2;
    const laX = legAX + Math.round(p.legA * 0.3), laY = legBaseY + Math.max(0, -p.legA), laH = 9 - Math.min(3, Math.abs(p.legA) * 0.4);
    const lbX = legBX + Math.round(p.legB * 0.3), lbY = legBaseY + Math.max(0, -p.legB), lbH = 9 - Math.min(3, Math.abs(p.legB) * 0.4);
    P(x, laX, laY, 6, laH, pantsC); P(x, laX, laY, 1, laH, shade(pantsC, 0.22)); P(x, laX + 4, laY, 2, laH, shade(pantsC, -0.16));
    P(x, lbX, lbY, 6, lbH, shade(pantsC, -0.1)); P(x, lbX + 4, lbY, 2, lbH, shade(pantsC, -0.24));
    if (gear.pants === 'pants_iron') { P(x, laX, laY + 3, 6, 1, '#e8f0f8'); P(x, lbX, lbY + 3, 6, 1, '#c8d4e0'); }
    const bootOffA = Math.round(p.legA * 0.7), bootOffB = Math.round(p.legB * 0.7);
    P(x, legAX - 2 + bootOffA, feetY - 5, 8, 5, bootsC); P(x, legAX - 2 + bootOffA, feetY - 5, 8, 2, shade(bootsC, 0.28)); P(x, legAX - 2 + bootOffA, feetY - 1, 8, 1, shade(bootsC, -0.4));
    P(x, legBX - 2 + bootOffB, feetY - 5, 8, 5, shade(bootsC, -0.1)); P(x, legBX - 2 + bootOffB, feetY - 5, 8, 2, shade(bootsC, 0.2)); P(x, legBX - 2 + bootOffB, feetY - 1, 8, 1, shade(bootsC, -0.45));
    if (gear.shoes === 'shoes_wind') { P(x, legAX - 1 + bootOffA, feetY - 4, 2, 2, '#d8fff4'); P(x, legBX - 1 + bootOffB, feetY - 4, 2, 2, '#d8fff4'); }
    if (anim === 'sit') { P(x, cx - 8, 50 + bobY, 18, 6, pantsC); P(x, cx - 11, 54 + bobY, 7, 5, bootsC); P(x, cx + 8, 54 + bobY, 7, 5, shade(bootsC, -0.12)); }

    // -------- 상체 --------
    const torX = cx - 9 * spinS, torW = 18 * spinS;
    // 로브(긴 자락) — 다리 위를 덮는 스타일
    if (outfit === 2 && isOutfit) {
      poly(x, [[cx - 11, 42 + bobY], [cx + 11, 42 + bobY], [cx + 13, 57 + bobY], [cx - 13, 57 + bobY]], shade(oc.main, -0.12));
      P(x, cx - 13, 55 + bobY, 26, 3, oc.trim); P(x, cx - 12, 43 + bobY, 2, 12, shade(oc.main, 0.18));
      P(x, cx - 1, 44 + bobY, 2, 12, oc.trim);
    }
    P(x, torX, 31 + bobY, torW, 19, topC.main);
    P(x, torX, 31 + bobY, torW, 3, shade(topC.main, 0.3));
    P(x, torX + torW - 3, 31 + bobY, 3, 19, shade(topC.main, -0.25));
    P(x, torX, 32 + bobY, 2, 16, shade(topC.main, 0.16));
    P(x, cx - 4, 31 + bobY, 8, 3, topC.sleeve); P(x, cx - 1, 34 + bobY, 2, 3, shade(topC.main, -0.32));
    P(x, torX, 44 + bobY, torW, 3, '#6a4424'); P(x, torX, 44 + bobY, torW, 1, '#8a5c34');
    P(x, cx - 2, 43 + bobY, 5, 5, '#f0c84a'); P(x, cx - 1, 44 + bobY, 3, 3, '#c89a2a'); P(x, cx - 1, 44 + bobY, 1, 1, '#fff0b0');
    P(x, torX + 1, 47 + bobY, torW - 2, 3, shade(topC.main, -0.12));

    if (!isOutfit && (gear.top === 'top_iron' || gear.top === 'top_guardian')) {
      P(x, cx - 11, 32 + bobY, 5, 4, topC.trim); P(x, cx + 6, 32 + bobY, 5, 4, topC.trim);
      P(x, cx - 11, 35 + bobY, 5, 1, shade(topC.trim, -0.25)); P(x, cx + 6, 35 + bobY, 5, 1, shade(topC.trim, -0.25));
      P(x, cx - 1, 35 + bobY, 2, 8, topC.trim);
      P(x, torX, 41 + bobY, torW, 1, topC.trim);
      if (gear.top === 'top_guardian') { P(x, cx - 5, 37 + bobY, 3, 3, '#f0c85a'); P(x, cx + 2, 37 + bobY, 3, 3, '#f0c85a'); }
    } else if (!isOutfit && gear.top === 'top_leather') {
      P(x, cx - 7, 34 + bobY, 2, 10, topC.trim); P(x, cx + 5, 34 + bobY, 2, 10, topC.trim); P(x, cx - 7, 37 + bobY, 14, 1, topC.trim);
      P(x, cx - 3, 39 + bobY, 6, 3, shade(topC.main, -0.18));
    } else if (isOutfit) {
      // 의상 스타일별 실루엣
      if (outfit === 1) { // 모험가 조끼 — 안쪽 셔츠 + 조끼 여밈
        P(x, cx - 3, 32 + bobY, 6, 13, oc.trim); P(x, cx - 9, 33 + bobY, 6, 11, shade(oc.main, 0.12)); P(x, cx + 3, 33 + bobY, 6, 11, shade(oc.main, -0.12));
        P(x, cx - 3, 32 + bobY, 1, 13, shade(oc.main, -0.25)); P(x, cx + 2, 32 + bobY, 1, 13, shade(oc.main, -0.25));
        P(x, cx - 1, 36 + bobY, 2, 2, '#f0c84a');
      } else if (outfit === 2) { // 마을 로브 — 넓은 소매·금빛 띠
        P(x, cx - 10, 32 + bobY, 20, 2, oc.trim); P(x, cx - 2, 34 + bobY, 4, 12, oc.trim);
      } else if (outfit === 3) { // 레인저 재킷 — 어깨 망토 + 스카프
        poly(x, [[cx - 12, 32 + bobY], [cx + 12, 32 + bobY], [cx + 9, 39 + bobY], [cx - 9, 39 + bobY]], shade(oc.main, 0.14));
        P(x, cx - 12, 38 + bobY, 24, 2, shade(oc.main, -0.3));
        P(x, cx - 7, 31 + bobY, 14, 4, oc.trim); P(x, cx + 4, 34 + bobY, 4, 8, oc.trim);
      } else if (outfit === 4) { // 전사 휘갑 — 가죽 어깨끈 + 금속 장식
        P(x, cx - 11, 31 + bobY, 6, 5, '#8a5a34'); P(x, cx + 5, 31 + bobY, 6, 5, '#8a5a34');
        P(x, cx - 10, 32 + bobY, 4, 2, '#c89a5a'); P(x, cx + 6, 32 + bobY, 4, 2, '#c89a5a');
        stroke(x, cx - 7, 33 + bobY, cx + 7, 44 + bobY, '#5c3a20', 2); stroke(x, cx + 7, 33 + bobY, cx - 7, 44 + bobY, '#5c3a20', 2);
        P(x, cx - 1, 38 + bobY, 3, 3, '#e8c050');
      } else if (outfit === 5) { // 학자 코트 — 칼라 + 리본 + 단추
        P(x, cx - 6, 31 + bobY, 12, 3, oc.trim); P(x, cx - 2, 34 + bobY, 4, 4, shade(oc.main, -0.34));
        P(x, cx - 1, 38 + bobY, 2, 7, oc.trim); P(x, cx - 11, 46 + bobY, 6, 8, shade(oc.main, -0.12)); P(x, cx + 5, 46 + bobY, 6, 8, shade(oc.main, -0.18));
      } else { // 0 여행자 튜닉 — 대각선 가방끈 + 작은 주머니
        stroke(x, cx - 8, 33 + bobY, cx + 6, 43 + bobY, oc.trim, 2);
        P(x, cx + 3, 42 + bobY, 6, 4, shade(oc.main, -0.28)); P(x, cx + 4, 43 + bobY, 4, 1, oc.trim);
      }
    } else {
      P(x, cx - 9, 39 + bobY, 3, 1, topC.trim); P(x, cx + 6, 39 + bobY, 3, 1, topC.trim);
    }

    // -------- 팔 --------
    const armA = p.armSwing;
    const bax = cx - 14 + Math.round(-armA * 0.4), bay = 34 + bobY + Math.round(armA * 0.3);
    P(x, bax, bay, 5, 9, shade(topC.sleeve, -0.15));
    P(x, bax, bay + 8, 5, 4, shade(gloveC, -0.12)); P(x, bax, bay + 8, 5, 1, shade(gloveC, 0.2));
    P(x, cx + 9, 34 + bobY, 5, 9, topC.sleeve);
    P(x, cx + 9, 34 + bobY, 1, 9, shade(topC.sleeve, 0.28));
    P(x, cx + 9, 42 + bobY, 5, 4, gloveC); P(x, cx + 9, 42 + bobY, 5, 1, shade(gloveC, 0.28));
    if (gear.gloves === 'gloves_iron') { P(x, cx + 9, 42 + bobY, 5, 1, '#e8f0fa'); P(x, bax, bay + 8, 5, 1, '#e8f0fa'); }
    const hx = cx + 11, hy = 40 + bobY + Math.round(p.wOffY);

    // -------- 머리 --------
    const hdx = cx, hdy = 2 + bobY + p.headY;
    P(x, hdx - 14, hdy + 15, 3, 5, skin); P(x, hdx - 14, hdy + 16, 1, 2, shade(skin, -0.18));
    P(x, hdx + 11, hdy + 15, 3, 5, skinD);
    ell(x, hdx, hdy + 15, 12.8, 12.6, skinD);
    ell(x, hdx - 1, hdy + 14.4, 11.9, 11.9, skin);
    P(x, hdx - 8, hdy + 14, 5, 1, skinL);
    const helmet = gear.helmet;
    if (anim === 'climb') {
      ell(x, hdx, hdy + 12, 12.6, 11.8, hair);
      ell(x, hdx, hdy + 7, 13.5, 9, hair);
      P(x, hdx - 8, hdy + 3, 8, 2, hairL); P(x, hdx + 1, hdy + 2, 6, 2, hairL);
      P(x, hdx - 11, hdy + 14, 3, 8, hairD); P(x, hdx + 9, hdy + 14, 3, 8, hairD);
      if (helmet) { ell(x, hdx, hdy + 6, 14, 8, helmet === 'helm_guardian' ? '#4f8a4a' : helmet === 'helm_iron' ? '#b8c4d6' : helmet === 'cap_leather' ? '#9a6a3a' : '#4f9a4a'); }
    } else {
      if (!helmet || helmet === 'cap_cloth' || helmet === 'cap_leather') frontHair(x, hs, hdx, hdy, hair, hairL, hairD);
      const eyeY = hdy + 15;
      drawEyes(x, es, hdx, eyeY, ec, p.blink || anim === 'hurt');
      P(x, hdx - 8, eyeY - 3, 5, 1, hairD); P(x, hdx + 3, eyeY - 3, 5, 1, hairD);
      P(x, hdx - 11, eyeY + 5, 3, 2, '#ffb4a4'); P(x, hdx + 8, eyeY + 5, 3, 2, '#ffb4a4');
      if (anim === 'attack' || anim === 'q' || anim === 'e' || anim === 'r') P(x, hdx - 2, eyeY + 8, 4, 2, '#8a3a2a');
      else P(x, hdx - 1, eyeY + 8, 3, 1, '#a05a44');
      if (helmet === 'cap_cloth') {
        ell(x, hdx, hdy + 7, 13.5, 8.5, '#4f9a4a'); ell(x, hdx - 2, hdy + 5, 10.5, 6, '#63b25a');
        P(x, hdx - 13, hdy + 10, 26, 3, '#3a7a38'); P(x, hdx - 12, hdy + 9, 24, 1, '#7fd06a');
        P(x, hdx + 9, hdy + 1, 3, 6, '#ffd85a'); P(x, hdx + 11, hdy - 1, 3, 4, '#ffe88a');
        P(x, hdx - 3, hdy + 12, 7, 2, '#f0e070');
      } else if (helmet === 'cap_leather') {
        ell(x, hdx, hdy + 7, 14, 8.5, '#9a6a3a'); ell(x, hdx - 2, hdy + 5, 11, 6, '#b2824c');
        P(x, hdx - 14, hdy + 10, 28, 3, '#7a4e28'); P(x, hdx - 11, hdy + 4, 10, 1, '#d0a466');
        P(x, hdx - 14, hdy + 12, 4, 6, '#7a4e28'); P(x, hdx + 10, hdy + 12, 4, 6, '#7a4e28');
        P(x, hdx + 6, hdy + 7, 3, 3, '#ffd85a');
      } else if (helmet === 'helm_iron') {
        ell(x, hdx, hdy + 8, 14.5, 10, '#b8c4d6'); ell(x, hdx - 3, hdy + 5, 9, 5, '#d8e2ee');
        P(x, hdx - 14, hdy + 11, 28, 4, '#8b97ac'); P(x, hdx - 13, hdy + 10, 26, 1, '#e8f0fa');
        P(x, hdx - 1, hdy - 2, 3, 10, '#f0c84a'); P(x, hdx - 3, hdy + 0, 7, 2, '#ffe28a');
        P(x, hdx - 1, hdy + 11, 3, 3, '#4a9aff');
        P(x, hdx - 12, hdy + 13, 4, 6, '#9aa6ba'); P(x, hdx + 8, hdy + 13, 4, 6, '#9aa6ba');
      } else if (helmet === 'helm_guardian') {
        ell(x, hdx, hdy + 8, 15, 10, '#4f8a4a'); ell(x, hdx - 3, hdy + 5, 9, 5, '#79b06a');
        P(x, hdx - 15, hdy + 10, 30, 4, '#f0c85a'); P(x, hdx - 14, hdy + 9, 28, 1, '#ffe88a');
        P(x, hdx - 2, hdy + 10, 4, 4, '#f0c85a');
        P(x, hdx - 18, hdy + 4, 4, 6, '#f0d890'); P(x, hdx - 20, hdy + 1, 4, 4, '#fff0b0'); P(x, hdx - 18, hdy + 10, 3, 3, '#d8b868');
        P(x, hdx + 14, hdy + 4, 4, 6, '#f0d890'); P(x, hdx + 16, hdy + 1, 4, 4, '#fff0b0'); P(x, hdx + 15, hdy + 10, 3, 3, '#d8b868');
        P(x, hdx - 13, hdy + 13, 4, 6, '#3f7a3a'); P(x, hdx + 9, hdy + 13, 4, 6, '#3f7a3a');
      }
    }

    if (p.shield) {
      const sx = cx + 12, sy = 33 + bobY;
      P(x, sx - 5, sy, 17, 23, '#5e3f22');
      P(x, sx - 4, sy + 1, 15, 21, '#e0b84a');
      P(x, sx - 2, sy + 3, 11, 17, '#f6e2a0');
      P(x, sx + 1, sy + 6, 4, 8, '#c8603a');
      P(x, sx - 4, sy + 1, 15, 2, '#fff0c0');
      P(x, sx + 9, sy + 3, 2, 17, '#c89838');
      P(x, sx - 5, sy + 20, 17, 3, shade('#e0b84a', -0.3));
    }
    if (anim !== 'climb') drawSword(x, gear.weapon, hx + p.wOffX, hy, p.wAngle);
    if (gear.necklace) { P(x, cx - 2, 32 + bobY, 4, 3, gear.necklace === 'neck_silver' ? '#d8e0f0' : '#b07a3c'); P(x, cx - 1, 34 + bobY, 2, 1, '#fff4c8'); }
    if (gear.ring) { P(x, cx + 9, 44 + bobY, 3, 2, gear.ring === 'ring_ruby' ? '#e84a5a' : (gear.ring === 'ring_guard' ? '#5aa0e0' : '#e8a04a')); }

    return outlined(c, HERO_OUTLINE);
  }

  const heroCache = new Map();
  A.heroFrame = function (anim, f, gear, look) {
    gear = gear || A.defaultGear();
    look = look || gear.look || AK.ART_LOOK || AK.DEFAULT_LOOK;
    const gk = [gear.weapon, gear.helmet, gear.top, gear.pants, gear.gloves, gear.shoes, gear.cape, gear.necklace, gear.ring].join(',') + '|' + [look.hair, look.hairColor, look.skin, look.eyes, look.eyeColor, look.outfit, look.outfitColor].join(',');
    const key = anim + '|' + f + '|' + gk;
    if (heroCache.has(key)) return heroCache.get(key);
    if (heroCache.size > 1200) heroCache.clear();
    const c = heroFrameRaw(anim, f, gear, look);
    heroCache.set(key, c);
    return c;
  };

  // ============================================================
  //  NPC 8명 — 완전 고유 디자인
  //  캔버스 48x64, 발 위치 y=61, 중심 x=24
  // ============================================================
  const NPC_PHASE = { sophie: 0.4, ben: 1.3, mia: 2.1, amel: 2.9, ria: 0.9, rowen: 1.8, toto: 2.5, bin: 0.2 };

  const NPC_DRAW = {
    // ---------- 소피: 금발 사이드 포니 · 깃털 모자 · 초록 망토 · 지도 두루마리 ----------
    sophie(c, f, t) {
      const bob = [0, -1, 0, 1][f % 4], sw = [0, 1, 2, 1][f % 4];
      const hair = '#e8b84a', hairL = '#f8d882', hairD = '#c08a30', skin = '#ffe0c2', skinD = '#eab490';
      // 망토(뒤)
      poly(c, [[16, 30 + bob], [9 - sw * 0.5, 59], [27, 60], [28, 30 + bob]], '#3f7a4a');
      poly(c, [[17, 32 + bob], [13 - sw * 0.4, 57], [21, 58], [22, 32 + bob]], '#54945e');
      // 다리 + 부츠
      rr(c, 19, 47 + bob, 5, 10, 2, '#f1e4c6'); rr(c, 25, 47 + bob, 5, 10, 2, '#e8d8b8');
      rr(c, 18, 54 + bob, 7, 7, 2, '#6a4428'); rr(c, 24, 54 + bob, 7, 7, 2, '#5c3a22');
      P(c, 18, 54 + bob, 7, 2, '#8a5c3a');
      // 원피스 + 초록 코르셋
      rr(c, 17, 30 + bob, 14, 18, 4, '#f6ecd2');
      P(c, 19, 33 + bob, 10, 10, '#5a9a5a');
      P(c, 19, 35 + bob, 10, 1, '#f0d89a'); P(c, 23, 37 + bob, 2, 2, '#f0d89a');
      // 팔 + 지도
      rr(c, 14, 32 + bob, 5, 10, 2.5, '#f6ecd2'); rr(c, 29, 33 + bob, 5, 8, 2.5, '#f6ecd2');
      circ(c, 15, 43 + bob, 2.3, skin); circ(c, 33, 41 + bob, 2.3, skin);
      rr(c, 31, 36 + bob, 12, 6, 2, '#f8ecc8'); P(c, 33, 39 + bob, 8, 1, '#c8a86a'); P(c, 37, 36 + bob, 2, 6, '#d85a4a');
      // 사이드 포니테일
      elp(c, 13, 21 + bob, 4, 6, hair, -0.4);
      elp(c, 10, 29 + bob, 4.5, 8, hair, -0.3);
      elp(c, 8, 37 + bob, 3.5, 6, hairD, -0.2);
      P(c, 13, 16 + bob, 4, 4, '#e86a5a');
      // 얼굴 + 앞머리
      circ(c, 23, 21 + bob, 9.4, skinD); circ(c, 22.5, 20.2 + bob, 8.8, skin);
      elp(c, 23, 13.5 + bob, 9.8, 5.8, hair);
      poly(c, [[14, 12 + bob], [22, 18 + bob], [33, 13 + bob], [32, 8 + bob], [15, 8 + bob]], hair);
      P(c, 17, 9 + bob, 4, 2, hairL); P(c, 26, 8.5 + bob, 4, 2, hairL);
      // 깃털 모자
      elp(c, 23, 10 + bob, 11, 3.6, '#4a8a4a');
      elp(c, 23, 6.5 + bob, 7.5, 4.8, '#5fa85c');
      P(c, 15, 9 + bob, 16, 2, '#35683c'); P(c, 22, 9 + bob, 3, 2, '#f0c84a');
      poly(c, [[29, 7 + bob], [40, 0 + bob], [38, 5 + bob], [31, 9 + bob]], '#f6ead0');
      // 표정
      if (f === 3) { P(c, 18, 21 + bob, 4, 1, '#33241a'); P(c, 26, 21 + bob, 4, 1, '#33241a'); }
      else { circ(c, 20, 21 + bob, 1.7, '#33241a'); circ(c, 27, 21 + bob, 1.7, '#33241a'); P(c, 19, 20 + bob, 1, 1, '#fff'); P(c, 26, 20 + bob, 1, 1, '#fff'); }
      elp(c, 17, 24 + bob, 2, 1.1, '#ffb4a4'); elp(c, 30, 24 + bob, 2, 1.1, '#ffb4a4');
      P(c, 22, 25 + bob, 4, 1, '#a05a44');
    },
    // ---------- 벤: 넓은 어깨 · 수염 · 붉은 앞치마 · 대장장이 망치 ----------
    ben(c, f, t) {
      const bob = [0, 1, 0, 1][f % 4];
      const skin = '#e8b48c', skinD = '#cc9068', beard = '#4a3020', beardL = '#6a4a30';
      // 망치
      stroke(c, 36, 42 + bob, 42, 13 + bob, '#7a5230', 3);
      rr(c, 36, 6 + bob, 12, 8, 2, '#8a909c'); P(c, 37, 7 + bob, 10, 2, '#bcc4d0');
      // 다리 + 장화
      rr(c, 12, 48 + bob, 10, 12, 3, '#6a4a30'); rr(c, 26, 48 + bob, 10, 12, 3, '#5c3e28');
      rr(c, 10, 56 + bob, 13, 6, 2, '#3f2a1a'); rr(c, 25, 56 + bob, 13, 6, 2, '#36241a');
      // 몸통 + 앞치마
      rr(c, 9, 28 + bob, 30, 24, 7, '#6f8a5a');
      poly(c, [[14, 30 + bob], [34, 30 + bob], [36, 58 + bob], [12, 58 + bob]], '#a8422e');
      poly(c, [[15, 31 + bob], [20, 31 + bob], [17, 55 + bob], [13, 55 + bob]], '#c0583c');
      P(c, 21, 42 + bob, 10, 7, '#8a3524'); P(c, 23, 44 + bob, 6, 1, '#e0b06a');
      stroke(c, 17, 30 + bob, 14, 17 + bob, '#8a3524', 2); stroke(c, 31, 30 + bob, 34, 17 + bob, '#8a3524', 2);
      // 굵은 팔
      rr(c, 3, 30 + bob, 9, 17, 4.5, skin); rr(c, 36, 30 + bob, 9, 17, 4.5, skinD);
      rr(c, 3, 40 + bob, 9, 6, 3, '#7a5230'); rr(c, 36, 40 + bob, 9, 6, 3, '#6a4428');
      circ(c, 7.5, 46 + bob, 4, skin); circ(c, 40.5, 46 + bob, 4, skinD);
      // 머리 + 머리띠
      circ(c, 24, 16 + bob, 9.6, skinD); circ(c, 23.5, 15.2 + bob, 9, skin);
      elp(c, 24, 9 + bob, 9.5, 4.6, beard);
      P(c, 14, 9 + bob, 20, 2, '#7a3a2a'); P(c, 22, 8 + bob, 4, 3, '#c8a04a');
      // 수염
      elp(c, 24, 26 + bob, 10.5, 9.5, beard);
      elp(c, 24, 24 + bob, 8, 5.5, beardL);
      elp(c, 17, 20 + bob, 3.6, 4.6, beard); elp(c, 31, 20 + bob, 3.6, 4.6, beard);
      elp(c, 24, 22 + bob, 4.5, 2, '#7a5a3c');
      // 얼굴
      circ(c, 19, 16 + bob, 1.5, '#33241a'); circ(c, 28, 16 + bob, 1.5, '#33241a');
      P(c, 18, 15 + bob, 1, 1, '#fff'); P(c, 27, 15 + bob, 1, 1, '#fff');
      P(c, 16, 12.5 + bob, 6, 2, beard); P(c, 26, 12.5 + bob, 6, 2, beard);
      elp(c, 15, 20 + bob, 2, 1.2, '#c87a5a');
    },
    // ---------- 미아: 둥근 안경 · 보라 학자 모자 · 초록 물약 · 숄 ----------
    mia(c, f, t) {
      const bob = [0, -1, 0, 1][f % 4];
      const hair = '#c8b4e0', hairL = '#e6d8f6', hairD = '#a08cc4', skin = '#ffe4cc', skinD = '#e8b498';
      // 숄(뒤)
      poly(c, [[15, 30 + bob], [10, 56 + bob], [38, 56 + bob], [33, 30 + bob]], '#4e3a78');
      // 드레스
      rr(c, 17, 31 + bob, 14, 18, 4, '#3e3a6a');
      poly(c, [[16, 46 + bob], [32, 46 + bob], [34, 58 + bob], [14, 58 + bob]], '#35315e');
      P(c, 15, 56 + bob, 19, 2, '#c8a450'); P(c, 23, 34 + bob, 2, 20, '#5c56a0');
      // 숄 앞자락
      poly(c, [[15, 30 + bob], [22, 34 + bob], [18, 46 + bob], [12, 42 + bob]], '#6a4a9a');
      poly(c, [[33, 30 + bob], [26, 34 + bob], [30, 46 + bob], [36, 42 + bob]], '#5c3f8a');
      // 팔 + 물약
      rr(c, 31, 33 + bob, 5, 9, 2.5, '#3e3a6a'); circ(c, 34, 42 + bob, 2.4, skin);
      rr(c, 12, 33 + bob, 5, 9, 2.5, '#4e3a78'); circ(c, 13, 42 + bob, 2.4, skinD);
      circ(c, 34.5, 46 + bob, 5, '#dcecf2'); circ(c, 34.5, 47 + bob, 4, '#6ad07a'); circ(c, 33.2, 45.5 + bob, 1.3, '#c8ffd0');
      rr(c, 33, 39.5 + bob, 3, 3, 1, '#8a5a34');
      // 머리카락
      elp(c, 13.5, 24 + bob, 3.6, 6, hairD, 0.2); elp(c, 34.5, 24 + bob, 3.6, 6, hairD, -0.2);
      // 얼굴
      circ(c, 24, 22 + bob, 9.4, skinD); circ(c, 23.6, 21.2 + bob, 8.8, skin);
      elp(c, 24, 14 + bob, 10, 5, hair); P(c, 17, 12 + bob, 5, 2, hairL);
      poly(c, [[15, 16 + bob], [20, 19 + bob], [18, 21 + bob], [14, 20 + bob]], hair);
      poly(c, [[33, 16 + bob], [28, 19 + bob], [30, 21 + bob], [34, 20 + bob]], hairD);
      // 동그란 안경
      c.strokeStyle = '#e0b84a'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(19, 22 + bob, 4.2, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(29, 22 + bob, 4.2, 0, Math.PI * 2); c.stroke();
      P(c, 23, 21.5 + bob, 2, 1, '#e0b84a');
      c.fillStyle = 'rgba(180,230,255,0.25)'; c.beginPath(); c.arc(19, 22 + bob, 3.4, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(29, 22 + bob, 3.4, 0, Math.PI * 2); c.fill();
      if (f === 3) { P(c, 17, 22 + bob, 4, 1, '#3a3a4c'); P(c, 27, 22 + bob, 4, 1, '#3a3a4c'); }
      else { circ(c, 19, 22.5 + bob, 1.5, '#3a3a4c'); circ(c, 29, 22.5 + bob, 1.5, '#3a3a4c'); P(c, 18.5, 22 + bob, 1, 1, '#fff'); P(c, 28.5, 22 + bob, 1, 1, '#fff'); }
      P(c, 22, 27 + bob, 4, 1, '#a05a44'); elp(c, 15.5, 26.5 + bob, 1.8, 1, '#ffb4a4');
      // 학자 모자 + 별
      elp(c, 24, 10 + bob, 17, 4.2, '#4a327a'); elp(c, 24, 9 + bob, 15.5, 3.4, '#6a4a9a');
      poly(c, [[15, 9 + bob], [22, -11 + bob], [32, -1 + bob], [33, 9 + bob]], '#5a3e8c');
      P(c, 17, 6 + bob, 14, 2.4, '#e8c050');
      c.fillStyle = '#ffe07a'; c.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 1.6 : 3.3; c.lineTo(28 + Math.cos(a) * r, 1 + bob + Math.sin(a) * r); }
      c.closePath(); c.fill();
    },
    // ---------- 아멜: 긴 흰 수염 · 지팡이 · 금빛 장식 로브 ----------
    amel(c, f, t) {
      const bob = [0, 1, 0, 1][f % 4];
      const skin = '#ffdcc0', skinD = '#e8b490', hair = '#f4f2ec', hairD = '#d4d1c8', robe = '#efe6d2', robeD = '#d9ccb0', gold = '#d8b04a';
      // 지팡이
      stroke(c, 41, 10 + bob, 42, 61, '#8a6238', 2.6);
      circ(c, 41, 8 + bob, 4, '#f0c84a'); circ(c, 40, 7 + bob, 1.8, '#fff4c0');
      c.fillStyle = 'rgba(255,240,160,0.22)'; c.beginPath(); c.arc(41, 8 + bob, 7, 0, Math.PI * 2); c.fill();
      // 로브 (3색 면)
      poly(c, [[16, 33 + bob], [32, 33 + bob], [39, 60], [9, 60]], robe);
      poly(c, [[17, 34 + bob], [23, 34 + bob], [20, 60], [11, 60]], '#f8f2e2');
      poly(c, [[30, 34 + bob], [32, 34 + bob], [37, 60], [33, 60]], robeD);
      P(c, 9, 57, 30, 3, gold); P(c, 22, 36 + bob, 4, 20, gold);
      // 소매 + 손
      rr(c, 10, 35 + bob, 7, 12, 3, robeD); circ(c, 13, 47 + bob, 2.8, skin);
      rr(c, 31, 35 + bob, 7, 10, 3, robe); circ(c, 38, 44 + bob, 2.8, skinD);
      // 얼굴
      circ(c, 24, 22 + bob, 9.4, skinD); circ(c, 23.6, 21.2 + bob, 8.8, skin);
      elp(c, 15, 20 + bob, 3.2, 4.6, hair); elp(c, 33, 20 + bob, 3.2, 4.6, hairD);
      // 긴 흰 수염
      poly(c, [[15, 26 + bob], [33, 26 + bob], [35, 38 + bob], [29, 50 + bob], [24, 54 + bob], [19, 50 + bob], [13, 38 + bob]], hair);
      poly(c, [[19, 28 + bob], [29, 28 + bob], [27, 40 + bob], [24, 46 + bob], [21, 40 + bob]], '#ffffff');
      elp(c, 19, 26 + bob, 4, 1.7, '#ffffff', 0.2); elp(c, 29, 26 + bob, 4, 1.7, '#ffffff', -0.2);
      P(c, 18, 20 + bob, 3, 1, '#7a6a58'); P(c, 27, 20 + bob, 3, 1, '#7a6a58');
      if (f === 3) { P(c, 18, 22 + bob, 4, 1, '#5a4a3a'); P(c, 27, 22 + bob, 4, 1, '#5a4a3a'); }
      else { circ(c, 20, 22 + bob, 1.3, '#4a3a2a'); circ(c, 28, 22 + bob, 1.3, '#4a3a2a'); }
      elp(c, 16, 24 + bob, 1.8, 1.1, '#ffb0a0'); elp(c, 32, 24 + bob, 1.8, 1.1, '#ffb0a0');
      P(c, 15, 14.5 + bob, 18, 2, gold); P(c, 23, 12 + bob, 3, 3, '#ffe88a');
    },
    // ---------- 리아: 주황 양갈래 · 빨간 두건 · 가죽 앞치마 · 원형 방패 ----------
    ria(c, f, t) {
      const bob = [0, -1, 0, 1][f % 4];
      const hair = '#e07a34', hairD = '#b85c22', skin = '#ffe2c8', skinD = '#eeb490';
      // 양갈래
      elp(c, 12, 13 + bob, 4.5, 5.5, hair); elp(c, 36, 13 + bob, 4.5, 5.5, hair);
      elp(c, 9, 21 + bob, 3.4, 7, hair, 0.3); elp(c, 39, 21 + bob, 3.4, 7, hairD, -0.3);
      circ(c, 13.5, 8.5 + bob, 2, '#f0c84a'); circ(c, 34.5, 8.5 + bob, 2, '#e0b840');
      // 다리 + 장화
      rr(c, 18, 47 + bob, 6, 10, 2.5, '#7a5a3a'); rr(c, 25, 47 + bob, 6, 10, 2.5, '#6a4a30');
      rr(c, 17, 54 + bob, 8, 7, 2, '#4a3020'); rr(c, 24, 54 + bob, 8, 7, 2, '#3f281a');
      // 셔츠 + 앞치마
      rr(c, 16, 30 + bob, 16, 18, 4, '#f2e4c2');
      poly(c, [[19, 32 + bob], [31, 32 + bob], [33, 54 + bob], [16, 54 + bob]], '#8a5a34');
      poly(c, [[20, 33 + bob], [24, 33 + bob], [22, 52 + bob], [18, 52 + bob]], '#a87848');
      P(c, 21, 42 + bob, 9, 6, '#6e4628'); P(c, 23, 44 + bob, 5, 1, '#e0b06a');
      stroke(c, 21, 32 + bob, 19, 24 + bob, '#6e4628', 1.8); stroke(c, 29, 32 + bob, 31, 24 + bob, '#6e4628', 1.8);
      // 팔
      rr(c, 12, 32 + bob, 6, 7, 3, '#f2e4c2'); rr(c, 11, 38 + bob, 6, 8, 3, skin);
      rr(c, 31, 32 + bob, 6, 7, 3, '#f2e4c2');
      // 원형 방패
      circ(c, 35, 43 + bob, 8.5, '#8a6238'); circ(c, 35, 43 + bob, 7, '#bcc8d6'); circ(c, 35, 43 + bob, 4.8, '#e0e8f2');
      circ(c, 35, 43 + bob, 2.2, '#e0b84a');
      // 머리 + 두건
      circ(c, 24, 19 + bob, 9.4, skinD); circ(c, 23.6, 18.2 + bob, 8.8, skin);
      elp(c, 24, 11.5 + bob, 9.8, 5, hair);
      poly(c, [[15, 15 + bob], [20, 17 + bob], [18, 21 + bob], [14, 20 + bob]], hair);
      poly(c, [[33, 15 + bob], [28, 17 + bob], [30, 21 + bob], [34, 20 + bob]], hairD);
      P(c, 15, 10 + bob, 18, 3, '#c84a3a'); P(c, 15, 10 + bob, 18, 1, '#e86a58'); P(c, 32, 11 + bob, 4, 2, '#c84a3a');
      // 표정
      if (f === 3) { P(c, 18, 19 + bob, 4, 1, '#33241a'); P(c, 26, 19 + bob, 4, 1, '#33241a'); }
      else { circ(c, 20, 19.5 + bob, 1.7, '#33241a'); circ(c, 27.5, 19.5 + bob, 1.7, '#33241a'); P(c, 19, 19 + bob, 1, 1, '#fff'); P(c, 26, 19 + bob, 1, 1, '#fff'); }
      elp(c, 17, 22.5 + bob, 1.8, 1.1, '#ffb0a0'); elp(c, 30.5, 22.5 + bob, 1.8, 1.1, '#ffb0a0');
      P(c, 22, 23.5 + bob, 4, 2, '#c85a4a'); P(c, 22, 23.5 + bob, 4, 1, '#fff');
    },
    // ---------- 로웬: 은발 길드장 · 콧수염 · 푸른 코트 · 금빛 견장 · 허리 검 ----------
    rowen(c, f, t) {
      const bob = [0, -1, 0, 1][f % 4], sway = [0, 1, 0, -1][f % 4];
      const hair = '#d0d4dc', hairL = '#eef0f6', hairD = '#a8acb6', skin = '#ffdcc0', skinD = '#e4b08c';
      // 코트 자락
      poly(c, [[14, 32 + bob], [34, 32 + bob], [37 + sway, 57], [11 + sway, 57]], '#2f4c80');
      // 다리
      rr(c, 18, 46 + bob, 6, 12, 2, '#2a3a5c'); rr(c, 25, 46 + bob, 6, 12, 2, '#24324e');
      rr(c, 17, 55 + bob, 8, 7, 2, '#3a2a1e'); rr(c, 24, 55 + bob, 8, 7, 2, '#32241a');
      // 코트 몸통
      rr(c, 15, 29 + bob, 18, 20, 4, '#3a5a94');
      P(c, 15, 31 + bob, 5, 17, '#4a6ca8');
      P(c, 22, 31 + bob, 4, 15, '#e8c050');
      P(c, 17, 43 + bob, 14, 3, '#5c3a20'); P(c, 22, 42 + bob, 4, 5, '#f0c84a');
      // 금빛 견장
      rr(c, 11, 28 + bob, 9, 5, 2, '#e0b84a'); rr(c, 28, 28 + bob, 9, 5, 2, '#d0a840');
      P(c, 12, 29 + bob, 7, 1, '#fff0a8'); P(c, 29, 29 + bob, 7, 1, '#f4e090');
      // 팔
      rr(c, 11, 33 + bob, 6, 12, 3, '#34558a'); circ(c, 13, 46 + bob, 2.5, skinD);
      rr(c, 31, 33 + bob, 6, 9, 3, '#3a5a94'); circ(c, 35, 43 + bob, 2.5, skin);
      // 허리 검
      stroke(c, 36, 44 + bob, 43, 34 + bob, '#d8dee8', 2.2); P(c, 33, 42 + bob, 7, 4, '#c8a04a');
      // 머리 (은발 swept-back)
      circ(c, 24, 19 + bob, 9.4, skinD); circ(c, 23.6, 18.2 + bob, 8.8, skin);
      elp(c, 24, 11 + bob, 10, 5.4, hair);
      poly(c, [[15, 12 + bob], [20, 6 + bob], [24, 10 + bob], [29, 5 + bob], [33, 12 + bob]], hair);
      P(c, 18, 7.5 + bob, 4, 1.5, hairL); P(c, 26, 7 + bob, 4, 1.5, hairL);
      // 콧수염·눈썹·눈
      elp(c, 20, 23.5 + bob, 3.8, 1.5, hair); elp(c, 28, 23.5 + bob, 3.8, 1.5, hair);
      P(c, 17, 16 + bob, 6, 1.5, hairD); P(c, 26, 16 + bob, 6, 1.5, hairD);
      if (f === 3) { P(c, 18, 19 + bob, 4, 1, '#33241a'); P(c, 26, 19 + bob, 4, 1, '#33241a'); }
      else { circ(c, 20, 19.5 + bob, 1.5, '#33241a'); circ(c, 28, 19.5 + bob, 1.5, '#33241a'); P(c, 19.5, 19 + bob, 1, 1, '#fff'); P(c, 27.5, 19 + bob, 1, 1, '#fff'); }
      // 흰 깃
      P(c, 16, 28 + bob, 5, 2, '#ffffff'); P(c, 27, 28 + bob, 5, 2, '#ffffff');
    },
    // ---------- 토토: 작은 체구 · 버섯 갓 모자 · 배낭 · 나무 지팡이 ----------
    toto(c, f, t) {
      const bob = [0, -1, 0, 1][f % 4];
      const hair = '#7a5a3a', hairD = '#5a4228', skin = '#ffe4cc', skinD = '#eeb896';
      // 배낭
      rr(c, 8, 29 + bob, 11, 16, 4, '#8a6238'); rr(c, 6, 26 + bob, 14, 5, 2.5, '#6a8a5a');
      // 짧은 다리 + 부츠
      rr(c, 19, 49 + bob, 5, 8, 2, '#5a8a52'); rr(c, 25, 49 + bob, 5, 8, 2, '#4c7a48');
      rr(c, 18, 55 + bob, 7, 6, 2, '#6a4428'); rr(c, 24, 55 + bob, 7, 6, 2, '#5c3a22');
      // 몸통 + 멜빵
      rr(c, 17, 32 + bob, 14, 18, 5, '#5a9a52');
      P(c, 20, 32 + bob, 2, 15, '#8a6238'); P(c, 26, 32 + bob, 2, 15, '#8a6238');
      P(c, 17, 44 + bob, 14, 2, '#6a4424'); P(c, 22.5, 43 + bob, 3, 3, '#f0c84a');
      // 팔 + 나무 지팡이
      rr(c, 13, 35 + bob, 5, 9, 2.5, '#5a9a52'); circ(c, 14, 44 + bob, 2.3, skin);
      stroke(c, 34, 30 + bob, 38, 61, '#8a6238', 2.4);
      elp(c, 36, 29 + bob, 2.5, 1.5, '#6ab85a', 0.5);
      rr(c, 31, 36 + bob, 5, 8, 2.5, '#5a9a52'); circ(c, 33.5, 44 + bob, 2.3, skin);
      // 얼굴
      circ(c, 24, 25 + bob, 9.4, skinD); circ(c, 23.6, 24.2 + bob, 8.8, skin);
      elp(c, 16, 27 + bob, 2.2, 3.6, hair); elp(c, 32, 27 + bob, 2.2, 3.6, hairD);
      P(c, 17, 27 + bob, 2, 1, '#c88a6a'); P(c, 30, 27 + bob, 2, 1, '#c88a6a');
      // 버섯 갓 모자
      elp(c, 24, 12 + bob, 16.5, 9.5, '#c85f30');
      elp(c, 24, 11 + bob, 15.5, 8.5, '#e0783c');
      elp(c, 21, 8 + bob, 8, 4, '#f4985a');
      P(c, 12, 14 + bob, 24, 2, '#a84c24');
      elp(c, 17, 10 + bob, 2.8, 1.8, '#fff0d8'); elp(c, 27, 7 + bob, 3.2, 2, '#fff0d8'); elp(c, 31, 12 + bob, 2.2, 1.5, '#fff0d8');
      // 표정
      if (f === 3) { P(c, 19, 25 + bob, 4, 1, '#33241a'); P(c, 26, 25 + bob, 4, 1, '#33241a'); }
      else { circ(c, 20.5, 25 + bob, 2, '#33241a'); circ(c, 27.5, 25 + bob, 2, '#33241a'); P(c, 20, 24 + bob, 1, 1, '#fff'); P(c, 27, 24 + bob, 1, 1, '#fff'); }
      elp(c, 17, 28 + bob, 1.8, 1.1, '#ffb0a0'); elp(c, 31, 28 + bob, 1.8, 1.1, '#ffb0a0');
      P(c, 23, 29 + bob, 3, 1, '#a05a44');
    },
    // ---------- 빈: 마른 체형 · 초록 망토 · 주황 스카프 · 랜턴 · 고글 · 등에 창 ----------
    bin(c, f, t) {
      const bob = [0, -1, 0, 1][f % 4], sw = [0, 1, 2, 1][f % 4];
      const hair = '#3f4a3a', hairD = '#2e382c', skin = '#f2c8a2', skinD = '#d8a882';
      // 등 뒤 창
      stroke(c, 8, 57, 38, 9 + bob, '#8a6238', 2);
      poly(c, [[36, 4 + bob], [44, 12 + bob], [39, 13 + bob], [37, 16 + bob], [34, 10 + bob]], '#d8e0ec');
      // 망토
      poly(c, [[14, 30 + bob], [33, 30 + bob], [36 + sw, 54], [23, 56], [8 + sw, 54]], '#425c40');
      poly(c, [[15, 31 + bob], [22, 31 + bob], [18 + sw * 0.5, 53], [10 + sw, 52]], '#4f6c4a');
      // 다리
      rr(c, 19, 50 + bob, 5, 9, 2, '#3a3a42'); rr(c, 25, 50 + bob, 5, 9, 2, '#303038');
      rr(c, 18, 56 + bob, 7, 5, 1.5, '#4a3222'); rr(c, 24, 56 + bob, 7, 5, 1.5, '#3f2a1c');
      // 팔 + 랜턴
      rr(c, 14, 32 + bob, 5, 10, 2.5, '#425c40');
      stroke(c, 16, 42 + bob, 14, 48 + bob, '#5c4024', 1.4);
      c.fillStyle = 'rgba(255,220,120,0.14)'; c.beginPath(); c.arc(14, 53 + bob, 8, 0, Math.PI * 2); c.fill();
      rr(c, 10, 48 + bob, 8, 10, 2.5, '#4a4238'); P(c, 11.5, 49.5 + bob, 5, 7, '#ffe08a');
      circ(c, 16, 42 + bob, 2.3, skin);
      // 주황 스카프
      elp(c, 24, 31 + bob, 10.5, 3.8, '#c86a3a'); elp(c, 24, 30.2 + bob, 9, 2.8, '#e07e48');
      poly(c, [[31, 30 + bob], [37 + sw, 34 + bob], [35 + sw, 41 + bob], [31, 36 + bob]], '#c86a3a');
      // 머리
      circ(c, 24, 20 + bob, 9, skinD); circ(c, 23.6, 19.2 + bob, 8.6, skin);
      elp(c, 24, 12 + bob, 9.6, 5.4, hair);
      poly(c, [[15, 15 + bob], [21, 18 + bob], [18, 22 + bob], [14, 20 + bob]], hair);
      poly(c, [[33, 15 + bob], [27, 18 + bob], [30, 22 + bob], [34, 20 + bob]], hairD);
      // 이마 고글
      P(c, 15, 10.5 + bob, 18, 2, '#5c4024');
      circ(c, 19, 11 + bob, 2.8, '#8a6238'); circ(c, 19, 11 + bob, 1.9, '#bfe4f8');
      circ(c, 29, 11 + bob, 2.8, '#7a5630'); circ(c, 29, 11 + bob, 1.9, '#bfe4f8');
      // 표정
      if (f === 3) { P(c, 18, 20 + bob, 4, 1, '#2a2e22'); P(c, 26, 20 + bob, 4, 1, '#2a2e22'); }
      else { circ(c, 20, 20 + bob, 1.5, '#2a2e22'); circ(c, 28, 20 + bob, 1.5, '#2a2e22'); P(c, 19.5, 19.5 + bob, 1, 1, '#fff'); P(c, 27.5, 19.5 + bob, 1, 1, '#fff'); }
      P(c, 17, 16 + bob, 5, 1, hairD); P(c, 26, 16 + bob, 5, 1, hairD);
      P(c, 22, 24 + bob, 4, 1, '#8a5a44');
    },
  };

  const npcCache = new Map();
  A.npcFrame = function (lookId, f) {
    const fr = ((f | 0) % 4 + 4) % 4;
    const key = 'npc2|' + lookId + '|' + fr;
    if (npcCache.has(key)) return npcCache.get(key);
    const [c, x] = mk(48, 64);
    x.imageSmoothingEnabled = true;
    const fn = NPC_DRAW[lookId] || NPC_DRAW.sophie;
    fn(x, fr, fr * 420 + (NPC_PHASE[lookId] || 0) * 1000);
    x.imageSmoothingEnabled = false;
    const out = outlined(c, '#3f3024');
    npcCache.set(key, out);
    return out;
  };
  A.NPC_DRAW = NPC_DRAW;
  // NPC 전신(커스터마이즈/도감 확인용) — 96x128 해상도로 다시 그려 부드럽게 확대
  A.npcBig = function (lookId, f) {
    const [c, x] = mk(96, 128);
    x.imageSmoothingEnabled = true; x.scale(2, 2); x.translate(0, 1);
    const fn = NPC_DRAW[lookId] || NPC_DRAW.sophie;
    fn(x, (f | 0) % 4, (f | 0) * 420);
    x.imageSmoothingEnabled = false;
    return outlined(c, '#3f3024');
  };

  // ------------------------------------------------------------
  //  초상화 (64x64)
  // ------------------------------------------------------------
  A.portrait = function (lookId) {
    const gbk = lookId === 'hero' && AK.ART_GEAR ? Object.values(AK.ART_GEAR).join(',') + JSON.stringify(AK.ART_LOOK || {}) : '';
    const key = 'portrait2|' + lookId + '|' + gbk;
    if (heroCache.has(key)) return heroCache.get(key);
    const [c, x] = mk(64, 64);
    const bg = x.createLinearGradient(0, 0, 0, 64);
    bg.addColorStop(0, '#f8efdc'); bg.addColorStop(1, '#e6d2a8');
    x.fillStyle = bg; x.fillRect(0, 0, 64, 64);
    const vg = x.createRadialGradient(32, 26, 6, 32, 30, 46);
    vg.addColorStop(0, 'rgba(255,255,240,0.55)'); vg.addColorStop(1, 'rgba(150,110,60,0.25)');
    x.fillStyle = vg; x.fillRect(0, 0, 64, 64);
    x.imageSmoothingEnabled = false;
    if (lookId === 'hero') {
      const fr = A.heroFrame('idle', 0, AK.ART_GEAR || A.defaultGear(), AK.ART_LOOK);
      x.drawImage(fr, 6, 0, 36, 36, 5, 6, 54, 54);
    } else {
      // NPC: 전용 얼굴 클로즈업 (같은 드로어를 1.7배 확대 후 상단 크롭)
      const [b, bx] = mk(48, 64);
      bx.imageSmoothingEnabled = true;
      const fn = NPC_DRAW[lookId] || NPC_DRAW.sophie;
      fn(bx, 0, 500);
      x.imageSmoothingEnabled = true;
      const sc = 1.78;
      x.drawImage(b, 8, 0, 34, 36, 3, 2, 34 * sc, 36 * sc);
      x.imageSmoothingEnabled = false;
    }
    heroCache.set(key, c);
    return c;
  };

  // ============================================================
  //  보스 — 고목의 수호자 모르가 (곡선·그라데이션 유기적 재작화)
  //  origin: 발 중심. 곡선 실루엣 + 둥근 팔 + 나뭇가지 왕관 + 빛나는 눈
  // ============================================================
  function bossBody(ctx, t, opt, sil) {
    const phase = opt.phase || 1, state = opt.state || 'idle', animT = opt.animT || 0;
    const alive = state !== 'dead';
    const sway = Math.sin(t / 1400) * 2;
    const armL = state === 'windup' ? -Math.min(1, animT / 0.45) * 48 : (state === 'slam' ? 26 * Math.min(1, animT * 5) : 0);
    const armR = state === 'volley' ? -Math.min(1, animT / 0.4) * 34 : (state === 'sweep' ? -22 : armL * 0.5);
    const eyeC = phase >= 2 ? '#ff5f42' : '#ffd45a';
    const C = (c) => sil ? sil : c;
    const E = (cx, cy, rx, ry, color) => { ctx.fillStyle = C(color); ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2); ctx.fill(); };

    // ---- 뿌리 (3개의 깔끔한 덩어리) ----
    E(-46, -8, 36, 14, '#52361f');
    E(46, -8, 36, 14, '#4a301c');
    E(0, -10, 52, 18, '#6a4629');

    // ---- 몸통 (3색 면 + 나무결 2줄) ----
    const trunkPath = () => { ctx.beginPath(); ctx.moveTo(-36, 0); ctx.bezierCurveTo(-48, -34, -44, -96, -37, -122); ctx.bezierCurveTo(-31, -146, 31, -146, 37, -122); ctx.bezierCurveTo(44, -96, 48, -34, 36, 0); ctx.closePath(); };
    ctx.fillStyle = C('#7a5230'); trunkPath(); ctx.fill();
    if (!sil) {
      ctx.save(); trunkPath(); ctx.clip();
      ctx.fillStyle = '#94683e'; ctx.fillRect(-50, -150, 20, 152);
      ctx.fillStyle = '#5e3e24'; ctx.fillRect(24, -150, 26, 152);
      ctx.fillStyle = '#6c4829'; ctx.fillRect(-4, -150, 10, 152);
      ctx.restore();
      // 나무결 + 옹이
      ctx.strokeStyle = 'rgba(70,44,24,.42)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-20, -108 + sway * 0.2); ctx.quadraticCurveTo(-2, -100 + sway * 0.2, 16, -106 + sway * 0.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-16, -58 + sway * 0.2); ctx.quadraticCurveTo(2, -51 + sway * 0.2, 18, -57 + sway * 0.2); ctx.stroke();
      E(21, -46, 7, 9, '#4a301c'); E(21, -46, 3.5, 5, '#7a5230');
      // 이끼 2곳
      E(-28, -34, 11, 6, '#6a9a48'); E(27, -86, 8, 5, '#78a852');
      // 2페이즈 균열 (절제된 2줄)
      if (phase >= 2) {
        ctx.save(); ctx.globalAlpha = 0.65 + 0.2 * Math.sin(t / 260); ctx.strokeStyle = '#ff8a52'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-18, -104); ctx.lineTo(-13, -94); ctx.lineTo(-19, -84); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(17, -72); ctx.lineTo(12, -62); ctx.lineTo(17, -52); ctx.stroke();
        ctx.restore();
      }
    }

    // ---- 팔 (부드러운 가지 2개 + 둥근 손) ----
    ctx.save(); ctx.translate(-36, -98); ctx.rotate(armL * Math.PI / 180);
    ctx.strokeStyle = C('#5e3e24'); ctx.lineWidth = 24; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-34, 10, -64, 2); ctx.stroke();
    if (!sil) { ctx.strokeStyle = '#7c5634'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(-4, -4); ctx.quadraticCurveTo(-34, 4, -60, -2); ctx.stroke(); }
    E(-72, 2, 16, 15, '#6a4629');
    if (!sil) E(-70, -10, 8, 5, '#7fae4a');
    ctx.restore();
    ctx.save(); ctx.translate(36, -98); ctx.rotate(-armR * Math.PI / 180);
    ctx.strokeStyle = C('#54361f'); ctx.lineWidth = 24; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(34, 10, 64, 2); ctx.stroke();
    if (!sil) { ctx.strokeStyle = '#72502f'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(4, -4); ctx.quadraticCurveTo(34, 4, 60, -2); ctx.stroke(); }
    E(72, 2, 16, 15, '#624127');
    if (!sil) E(70, -10, 8, 5, '#78a852');
    ctx.restore();

    // ---- 얼굴 (절제된 눈 + 단순한 입) ----
    E(-19, -100, 14, 11, '#321f12'); E(19, -100, 14, 11, '#321f12');
    if (!sil && alive && phase >= 2) {
      ctx.save(); ctx.globalAlpha = 0.16 + 0.06 * Math.sin(t / 320);
      E(-19, -100, 19, 15, '#ff7a4a'); E(19, -100, 19, 15, '#ff7a4a'); ctx.restore();
    }
    E(-19, -100, 7, 6.2, eyeC); E(19, -100, 7, 6.2, eyeC);
    if (!sil) { E(-21.5, -102.5, 2.4, 2, '#fff6d8'); E(16.5, -102.5, 2.4, 2, '#fff6d8'); }
    // 눈썹 능선
    ctx.strokeStyle = C('#5e3e24'); ctx.lineWidth = 5.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-33, -116); ctx.quadraticCurveTo(-20, -120, -7, -114); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(33, -116); ctx.quadraticCurveTo(20, -120, 7, -114); ctx.stroke();
    // 입
    E(0, -78, 17, 8, '#321f12');
    if (!sil) {
      E(-8, -81, 3.4, 4.2, '#e6d6a0'); E(8, -81, 3.4, 4.2, '#e6d6a0');
      if (phase >= 2) { E(-7, -76, 2.6, 4.2, '#fff0c4'); E(7, -76, 2.6, 4.2, '#fff0c4'); }
    }
    // 이끼 수염 (3덩어리)
    E(-22, -64, 12, 7, '#6a9a48'); E(22, -64, 12, 7, '#6a9a48'); E(0, -60, 17, 8, '#78a852');
    if (!sil) E(-8, -62, 8, 3.6, '#8fbe62');

    // ---- 수관 (깔끔한 가을 단풍 덩어리) ----
    E(-44, -160, 34, 26, '#b45726'); E(44, -160, 34, 26, '#b45726');
    E(0, -166, 66, 36, '#c9662e');
    E(-6, -180, 48, 24, '#de7c37');
    E(-16, -190, 24, 12, '#ee9d4a');
    if (!sil) {
      E(-28, -148, 20, 8, '#a85021'); E(26, -150, 18, 7, '#b45824');
      // 가지 뿔 2개
      ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-26, -166); ctx.quadraticCurveTo(-36, -184, -30, -196); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(26, -166); ctx.quadraticCurveTo(36, -184, 30, -196); ctx.stroke();
      // 늘어진 덩굴 2개
      for (const [lx, col] of [[-40, '#7fae4a'], [32, '#d9772f']]) {
        ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(lx, -142); ctx.lineTo(lx + sway * 0.5, -124); ctx.stroke();
        E(lx + sway * 0.5, -120, 5, 4, col);
      }
    }
    // ---- 2페이즈 오라 (아주 옅게) ----
    if (phase >= 2 && !sil && state !== 'dead') {
      ctx.save(); ctx.globalAlpha = 0.07 + 0.03 * Math.sin(t / 300);
      const rg = ctx.createRadialGradient(0, -96, 24, 0, -96, 116); rg.addColorStop(0, 'rgba(255,120,70,0.8)'); rg.addColorStop(1, 'rgba(255,120,70,0)');
      ctx.fillStyle = rg; ctx.fillRect(-130, -220, 260, 240); ctx.restore();
    }
  }
  // 유틸(로컬)
  function elp(ctx, cx, cy, rx, ry, c) { if (!c) return; ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2); ctx.fill(); }

  A.drawBoss = function (ctx, t, opt) {
    opt = opt || {};
    const state = opt.state || 'idle', animT = opt.animT || 0;
    if (state === 'dead' && animT > 1.2) return;
    ctx.save();
    if (state === 'dead') { ctx.globalAlpha = Math.max(0, 1 - animT * 0.8); ctx.translate(0, animT * 30); }
    // 부드러운 외곽선: 실루엣을 8방향으로 살짝 두껍게
    const dirs = [[-1.4, 0], [1.4, 0], [0, -1.4], [0, 1.4], [-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (const [dx, dy] of dirs) { ctx.save(); ctx.translate(dx, dy); bossBody(ctx, t, opt, '#2c1a10'); ctx.restore(); }
    bossBody(ctx, t, opt, null);
    ctx.restore();
  };
})();
