// ============================================================
//  모험왕국 — 월드 렌더러 (캔버스 640x360, 픽셀 크리스프) v2
//  배경(대기원근) ↔ 월드 ↔ 캐릭터/이펙트 위계 정리
// ============================================================
(function () {
  const AK = window.AK;
  const A = AK.Art, G = AK.G;
  const T = 32, VIEW_W = 640, VIEW_H = 360;
  const R = AK.Render = {};
  const P = (x, px, py, w, h, c) => { x.fillStyle = c; x.fillRect(Math.round(px), Math.round(py), Math.round(w), Math.round(h)); };
  const ell = (x, cx, cy, rx, ry, c) => { x.fillStyle = c; for (let yy = Math.floor(cy - ry); yy <= Math.ceil(cy + ry); yy++) for (let xx = Math.floor(cx - rx); xx <= Math.ceil(cx + rx); xx++) if (((xx + 0.5 - cx) / rx) ** 2 + ((yy + 0.5 - cy) / ry) ** 2 <= 1) x.fillRect(xx, yy, 1, 1); };
  const Ep = (x, cx, cy, rx, ry, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2); x.fill(); };
  function hash(x, y) { return (((x * 73856093) ^ (y * 19349663)) >>> 0); }
  function shadow(x, cx, cy, w) { x.fillStyle = 'rgba(28,18,8,0.18)'; x.beginPath(); x.ellipse(cx, cy, w, Math.max(3, w * 0.3), 0, 0, Math.PI * 2); x.fill(); }
  function outlineText(x, text, px, py, color, size, align) {
    const s = size || 9;
    x.font = `bold ${s}px "Malgun Gothic","Apple SD Gothic Neo",sans-serif`;
    x.textAlign = align || 'center'; x.lineWidth = s >= 13 ? 3 : 2; x.lineJoin = 'round'; x.strokeStyle = 'rgba(34,20,8,0.88)';
    x.strokeText(text, Math.round(px), Math.round(py)); x.fillStyle = color || '#fff'; x.fillText(text, Math.round(px), Math.round(py));
    x.textAlign = 'left';
  }

  // ---------------- props (깔끔한 플랫 shapes) ----------------
  function drawProp(x, pr, t) {
    const bx = pr.x * T, by = pr.y * T;
    switch (pr.type) {
      case 'house': {
        const W = pr.w * T, Hh = (pr.h - 1) * T + 16;
        const x0 = bx, y0 = by - Hh;
        const roofH = Math.round(Hh * 0.42), wallY = y0 + roofH, wallH = Hh - roofH;
        ell(x, bx + W / 2, by - 1, W * 0.5, 4, 'rgba(28,18,8,0.16)');
        // wall (3 flat tones)
        P(x, x0 + 4, wallY, W - 8, wallH, pr.wall);
        P(x, x0 + 4, wallY, 3, wallH, A.shade(pr.wall, -0.12));
        P(x, x0 + W - 7, wallY, 3, wallH, A.shade(pr.wall, -0.10));
        P(x, x0 + 4, wallY, W - 8, 2, A.shade(pr.wall, 0.2));
        P(x, x0 + 4, by - 4, W - 8, 4, A.shade(pr.wall, -0.16));
        // roof (clean 3 bands, no shingle dots)
        P(x, x0 + 14, y0, W - 28, Math.round(roofH * 0.30), A.shade(pr.roof, 0.16));
        P(x, x0 + 7, y0 + Math.round(roofH * 0.28), W - 14, Math.round(roofH * 0.32), pr.roof);
        P(x, x0, y0 + Math.round(roofH * 0.56), W, Math.round(roofH * 0.40), A.shade(pr.roof, -0.08));
        P(x, x0 - 2, wallY + 1, W + 4, 4, A.shade(pr.roof, -0.26));
        P(x, x0 + 14, y0, W - 28, 2, A.shade(pr.roof, 0.3));
        // door
        const dx = Math.round(x0 + W / 2 - 12), dy = by - 34;
        P(x, dx - 2, dy - 2, 28, 36, A.shade('#8a5a34', -0.24));
        P(x, dx, dy, 24, 34, '#a8703c');
        P(x, dx, dy, 24, 2, '#c08a4c');
        P(x, dx + 17, dy + 17, 3, 3, '#ffd76a');
        P(x, dx - 4, by - 3, 32, 2, '#c9b48c');
        // windows (plain 2-pane)
        [-1, 1].forEach((sgn) => {
          const wx = Math.round(x0 + W / 2 + sgn * (W * 0.31) - 11), wy = wallY + 12;
          P(x, wx - 2, wy - 2, 26, 24, '#8a6238');
          P(x, wx, wy, 22, 20, '#bfe4f8');
          P(x, wx, wy, 22, 5, '#e2f4ff');
          P(x, wx + 10, wy, 2, 20, '#8a6238'); P(x, wx, wy + 9, 22, 2, '#8a6238');
          P(x, wx - 3, wy + 20, 28, 3, '#b08a56');
        });
        // kind signboard (simple flat icon)
        if (pr.kind === 'shop_weapon' || pr.kind === 'shop_armor' || pr.kind === 'smith' || pr.kind === 'guild' || pr.kind === 'apothecary') {
          const sx = Math.round(x0 + W / 2), sy = wallY + 4;
          P(x, sx - 16, sy - 2, 32, 22, '#6e4a28');
          P(x, sx - 14, sy, 28, 18, '#f6e7c1');
          P(x, sx - 14, sy, 28, 2, '#fff8e0');
          if (pr.kind === 'shop_weapon') { for (let i = 0; i < 8; i++) P(x, sx - 8 + i, sy + 12 - i, 3, 3, '#c8d4e4'); P(x, sx - 10, sy + 11, 4, 4, '#c8a04a'); }
          else if (pr.kind === 'shop_armor') { P(x, sx - 5, sy + 4, 10, 10, '#6a94c8'); P(x, sx - 3, sy + 6, 6, 6, '#d8ecff'); }
          else if (pr.kind === 'smith') { P(x, sx - 8, sy + 8, 16, 4, '#8a9098'); P(x, sx - 3, sy + 4, 6, 5, '#a8b0ba'); }
          else if (pr.kind === 'apothecary') { P(x, sx - 2, sy + 3, 4, 3, '#8a5a34'); P(x, sx - 5, sy + 6, 10, 9, '#7fd07a'); }
          else { P(x, sx - 1, sy + 4, 3, 11, '#e8c04a'); P(x, sx - 6, sy + 7, 13, 3, '#e8c04a'); }
        }
        // chimney + 2 soft smoke puffs
        if (pr.kind === 'smith' || pr.kind === 'apothecary') {
          P(x, x0 + W - 28, y0 - 14, 14, 26, '#85858f'); P(x, x0 + W - 28, y0 - 14, 4, 26, '#a0a0aa'); P(x, x0 + W - 31, y0 - 18, 20, 5, '#9696a2');
          for (let i = 0; i < 2; i++) { const sy = y0 - 26 - i * 10 - ((t / 30 + i * 7) % 9); Ep(x, x0 + W - 21 + Math.sin(t / 340 + i * 1.4) * 3, sy, 7 - i, 7 - i, `rgba(238,236,244,${Math.max(0, 0.28 - i * 0.1)})`); }
        }
        break;
      }
      case 'tree': {
        const s = pr.s || 1, cx = bx + 16, sw = Math.sin(t / 1200 + pr.x) * 1.2 * s;
        ell(x, cx, by - 1, 20 * s, 4 * s, 'rgba(28,18,8,0.16)');
        P(x, cx - 4 * s, by - 38 * s, 8 * s, 38 * s, '#7a5230');
        P(x, cx - 4 * s, by - 38 * s, 3 * s, 38 * s, '#96693e');
        P(x, cx + 1.5 * s, by - 38 * s, 2.5 * s, 38 * s, '#5e3f22');
        // canopy: 3 clean flat circles
        ell(x, cx + 2 + sw, by - 54 * s, 26 * s, 21 * s, '#3f8642');
        ell(x, cx - 3 + sw, by - 63 * s, 20 * s, 16 * s, '#4f9f4b');
        ell(x, cx + 5 + sw, by - 73 * s, 15 * s, 11 * s, '#6cbb5e');
        break;
      }
      case 'bigmushroom': {
        const s = pr.s || 1, c = pr.c || '#e85a4a';
        ell(x, bx + 16, by - 1, 20 * s, 4.5, 'rgba(28,18,8,0.14)');
        P(x, bx + 11, by - 34 * s, 10 * s, 34 * s, '#ead6b0');
        P(x, bx + 11, by - 34 * s, 3 * s, 34 * s, '#fff0d2');
        P(x, bx + 18, by - 34 * s, 3 * s, 34 * s, '#cdb790');
        ell(x, bx + 16, by - 40 * s, 28 * s, 16 * s, A.shade(c, -0.16));
        ell(x, bx + 16, by - 42 * s, 26 * s, 14 * s, c);
        ell(x, bx + 11, by - 48 * s, 15 * s, 7 * s, A.shade(c, 0.24));
        P(x, bx + 2, by - 46 * s, 7, 5, '#fff0d8'); P(x, bx + 22, by - 50 * s, 8, 5, '#fff0d8'); P(x, bx + 26, by - 40 * s, 5, 4, '#fff0d8');
        break;
      }
      case 'bigtree': {
        ell(x, bx + 16, by - 4, 112, 14, 'rgba(28,16,8,0.18)');
        P(x, bx - 34, by - 326, 100, 326, '#6a462a');
        P(x, bx - 34, by - 326, 28, 326, '#805634');
        P(x, bx + 40, by - 326, 26, 326, '#56371f');
        for (let i = 0; i < 3; i++) P(x, bx - 12 + i * 24, by - 260 + i * 78, 3, 62, '#4c301b');
        ell(x, bx + 16, by - 8, 88, 20, '#6a462a'); ell(x, bx - 46, by - 4, 42, 14, '#7a5230'); ell(x, bx + 76, by - 4, 44, 14, '#7a5230');
        // canopy: 3 big clean lobes
        ell(x, bx + 16, by - 332, 128, 76, '#c2682c');
        ell(x, bx - 52, by - 356, 66, 46, '#d67834');
        ell(x, bx + 86, by - 354, 68, 46, '#d67834');
        ell(x, bx + 16, by - 382, 72, 38, '#ea9646');
        ell(x, bx - 18, by - 396, 34, 16, '#f6b45e');
        break;
      }
      case 'well': {
        ell(x, bx, by - 1, 22, 5, 'rgba(28,18,8,0.16)');
        P(x, bx - 18, by - 20, 36, 20, '#a8a090');
        P(x, bx - 18, by - 20, 36, 4, '#c4bcac');
        P(x, bx - 15, by - 15, 30, 9, '#3f79c0');
        P(x, bx - 12, by - 13, 10, 2, '#8fcfff');
        P(x, bx - 22, by - 52, 4, 34, '#8a5a34'); P(x, bx + 18, by - 52, 4, 34, '#6e4628');
        P(x, bx - 28, by - 64, 56, 10, '#c85f42'); P(x, bx - 26, by - 70, 52, 7, '#b24e38');
        P(x, bx - 2, by - 48, 2, 18, '#6a4424'); P(x, bx - 7, by - 32, 12, 10, '#a07044');
        break;
      }
      case 'sign': {
        ell(x, bx + 14, by - 1, 16, 3.5, 'rgba(28,18,8,0.14)');
        P(x, bx + 12, by - 26, 4, 26, '#8a5a34');
        P(x, bx - 13, by - 45, 54, 22, '#7a5230'); P(x, bx - 11, by - 43, 50, 18, '#f0d8a8');
        outlineText(x, pr.text || '', bx + 14, by - 31, '#5a3a1c', 8);
        break;
      }
      case 'bench': {
        ell(x, bx + 14, by - 1, 20, 3.5, 'rgba(28,18,8,0.14)');
        P(x, bx - 8, by - 14, 44, 6, '#a8743c'); P(x, bx - 8, by - 14, 44, 2, '#c8944c');
        P(x, bx - 8, by - 24, 44, 5, '#b98246'); P(x, bx - 8, by - 24, 44, 2, '#d8a25a');
        P(x, bx - 4, by - 8, 5, 8, '#6b4a2a'); P(x, bx + 28, by - 8, 5, 8, '#6b4a2a');
        break;
      }
      case 'bush': {
        ell(x, bx + 10, by - 10, 17, 10, '#3f8642');
        ell(x, bx + 7, by - 14, 12, 8, '#5aa852');
        ell(x, bx + 15, by - 13, 8, 5, '#77c468');
        P(x, bx + 12, by - 14, 3, 3, '#ffe07a');
        break;
      }
      case 'flowers': {
        const cols = ['#ff9cbc', '#ffe27a', '#ffffff'];
        for (let i = 0; i < 3; i++) {
          const fx = bx + 6 + i * 9, sway = Math.sin(t / 700 + i + pr.x) * 1.1, fh = 7 + (i % 2) * 2;
          P(x, fx + sway * 0.4, by - fh, 1, fh, '#3f8236');
          P(x, fx - 1 + sway, by - fh - 3, 4, 3, cols[i % 3]);
          P(x, fx + 0.5 + sway, by - fh - 2, 1, 1, '#fff0a0');
        }
        break;
      }
      case 'lamp': {
        ell(x, bx + 8, by - 1, 9, 3, 'rgba(28,18,8,0.14)');
        P(x, bx + 7, by - 46, 3, 46, '#5a4a3a');
        P(x, bx + 3, by - 56, 10, 11, '#ffe07a'); P(x, bx + 5, by - 54, 6, 6, '#fff6c8');
        P(x, bx + 1, by - 60, 14, 4, '#6a5a44');
        break;
      }
      case 'windmill': {
        const s = pr.s || 1;
        ell(x, bx + 8 * s, by - 1, 28 * s, 5 * s, 'rgba(28,18,8,0.16)');
        P(x, bx - 10 * s, by - 70 * s, 36 * s, 70 * s, '#e8d8b8'); P(x, bx - 10 * s, by - 70 * s, 10 * s, 70 * s, '#f6ecd0'); P(x, bx + 16 * s, by - 70 * s, 10 * s, 70 * s, '#c9b592');
        ell(x, bx + 8 * s, by - 74 * s, 22 * s, 12 * s, '#b0653a'); ell(x, bx + 3 * s, by - 78 * s, 13 * s, 6 * s, '#cf7f4c');
        P(x, bx + 2 * s, by - 36 * s, 12 * s, 20 * s, '#8a5a34'); P(x, bx + 6 * s, by - 50 * s, 8 * s, 8 * s, '#bfe8ff');
        for (let k = 0; k < 4; k++) {
          const a = t / 1600 + k * Math.PI / 2, cx = bx + 8 * s, cy = by - 78 * s;
          x.save(); x.translate(cx, cy); x.rotate(a);
          P(x, 0, -4, 40 * s, 8, '#f0e0c0'); P(x, 32 * s, -4, 8 * s, 8, '#a85e34');
          x.restore();
        }
        P(x, bx + 8 * s - 3, by - 78 * s - 3, 6, 6, '#6a4424');
        break;
      }
    }
  }
  // helper for prop smoke puffs
  function ctx_rgba(x, cx, cy, rx, ry, c) { Ep(x, cx, cy, rx, ry, c); }

  // ---------------- tiles ----------------
  const DEEP_DEPTH = 2;
  function drawTiles(ctx, t) {
    const theme = G.map.theme, tiles = A.tiles[theme];
    const camX = Math.round(G.cam.x), camY = Math.round(G.cam.y);
    const tx0 = Math.max(0, Math.floor(camX / T)), tx1 = Math.min(G.mw - 1, Math.floor((camX + VIEW_W) / T) + 1);
    const ty0 = Math.max(0, Math.floor(camY / T)), ty1 = Math.min(G.mh - 1, Math.floor((camY + VIEW_H) / T) + 1);
    for (let ty = ty0; ty <= ty1; ty++) {
      const row = G.rows[ty];
      for (let tx = tx0; tx <= tx1; tx++) {
        const ch = row[tx];
        if (ch === '.') continue;
        const sx = tx * T, sy = ty * T, h = hash(tx, ty);
        if (ch === '#') {
          let solidAbove = 0;
          for (let d = 1; d <= DEEP_DEPTH; d++) { const r = ty - d >= 0 ? G.rows[ty - d][tx] : '.'; if (r === '#' || r === 'S') solidAbove++; else break; }
          if (solidAbove === 0) ctx.drawImage(tiles.groundTop[h % 4], sx, sy);
          else if (solidAbove >= DEEP_DEPTH) ctx.drawImage(tiles.groundDeep[h % 2], sx, sy);
          else ctx.drawImage(tiles.groundFill[h % 3], sx, sy);
        } else if (ch === 'S') {
          ctx.drawImage(tiles.stone[h % 2], sx, sy);
        } else if (ch === '-') {
          ctx.drawImage(tiles.platform[h % 2], sx, sy);
        } else if (ch === 'H') {
          ctx.drawImage(tiles.ladder[0], sx, sy);
        } else if (ch === 'R') {
          ctx.drawImage(tiles.rope[0], sx, sy);
        } else if (ch === '~') {
          const f = Math.floor(t / 300 + tx * 0.35) % 3;
          ctx.drawImage(tiles.water[f], sx, sy);
        }
      }
    }
  }

  // ---------------- portals / chests ----------------
  function drawPortal(ctx, pt, t) {
    const px = pt.x * T + 16, py = pt.y * T + 32;
    const col = pt.color || '#7fd0ff';
    ell(ctx, px, py - 2, 20, 5, 'rgba(20,12,6,0.18)');
    // stone arch pillars (flat 2 tones)
    P(ctx, px - 22, py - 56, 8, 56, '#bfb5a0'); P(ctx, px - 22, py - 56, 2, 56, '#d8cfba');
    P(ctx, px + 14, py - 56, 8, 56, '#b0a691'); P(ctx, px + 20, py - 56, 2, 56, '#9a907b');
    P(ctx, px - 24, py - 63, 48, 9, '#c9bfa9'); P(ctx, px - 24, py - 63, 48, 2, '#e4dcc8');
    // swirl
    const pulse = 0.86 + 0.1 * Math.sin(t / 320);
    ell(ctx, px, py - 29, 14, 25, col);
    ell(ctx, px, py - 29, 9.5 * pulse, 18 * pulse, A.shade(col, 0.5));
    ell(ctx, px, py - 30, 4, 9, '#ffffff');
    for (let i = 0; i < 3; i++) { const a = t / 520 + i * 2.1; P(ctx, px + Math.cos(a) * 7, py - 29 + Math.sin(a) * 13, 2, 2, '#ffffff'); }
    outlineText(ctx, pt.label || '이동', px, py - 77, '#fff8e8', 8);
    // 추적 퀘스트 목표가 다른 맵이면 이 포탈로 가라는 안내 화살표
    if (G.S) {
      const tid = G.trackedQuestId();
      if (tid) {
        const gd = G.questGuide(tid);
        if (gd && gd.map && gd.map !== G.mapId) {
          const route = G.portalTowards(gd.map);
          if (route === pt) {
            const bounce = Math.sin(t / 260) * 2.5;
            const ay = py - 90 + bounce;
            ell(ctx, px, ay, 9, 9, '#ffd85a');
            outlineText(ctx, '!', px, ay + 3.5, '#6a3a08', 10);
            poly3(ctx, px, ay + 12, 5, '#ffd85a');
          }
        }
      }
    }
  }
  function poly3(ctx, x, y, s, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - s, y - s * 0.7); ctx.lineTo(x + s, y - s * 0.7); ctx.lineTo(x, y + s * 0.8); ctx.closePath(); ctx.fill(); }
  function drawChest(ctx, c, t) {
    const cx = c.x * T + 16, cy = c.y * T + 32;
    ell(ctx, cx, cy - 1, 15, 4, 'rgba(28,18,8,0.18)');
    if (c.opened) {
      P(ctx, cx - 14, cy - 15, 28, 13, '#6e4624'); P(ctx, cx - 12, cy - 13, 24, 9, '#4a2f18'); P(ctx, cx - 14, cy - 23, 28, 8, '#86562e');
    } else {
      P(ctx, cx - 14, cy - 17, 28, 15, '#9e6230'); P(ctx, cx - 14, cy - 26, 28, 9, '#bd7e3e');
      P(ctx, cx - 14, cy - 26, 28, 2, '#dc9e58'); P(ctx, cx - 14, cy - 18, 28, 2, '#6e4624');
      P(ctx, cx - 11, cy - 26, 2, 24, '#dc9e58'); P(ctx, cx + 9, cy - 26, 2, 24, '#8a5a2c');
      P(ctx, cx - 3, cy - 16, 6, 7, '#ffd76a'); P(ctx, cx - 1, cy - 14, 2, 3, '#8a6a10');
      const sp = (t / 500) % 1.8;
      if (sp < 0.4) { P(ctx, cx + 9, cy - 32, 2, 8, '#fff6c8'); P(ctx, cx + 6, cy - 29, 8, 2, '#fff6c8'); }
    }
  }
  function drawDrop(ctx, d, t) {
    const bob = d.landed ? Math.sin(t / 300 + d.x) * 2 : 0;
    const x = d.x, y = d.y - 11 + bob;
    ell(ctx, d.x, d.y, 8, 2.5, 'rgba(28,18,8,0.24)');
    let glow = '#ffe07a';
    if (d.kind === 'item' && AK.ITEMS[d.id]) { const g = AK.GRADES[AK.ITEMS[d.id].grade]; glow = g.glow; }
    ctx.save(); ctx.globalAlpha = 0.22 + 0.1 * Math.sin(t / 220 + d.x);
    Ep(ctx, x, y + 1, 11, 11, glow); ctx.restore();
    if (d.kind === 'gold') {
      ell(ctx, x, y, 7, 7, '#e8b83a'); ell(ctx, x, y, 5.5, 5.5, '#ffe07a'); P(ctx, x - 3, y - 3, 3, 3, '#fff6c8'); P(ctx, x - 1, y - 2, 2, 4, '#b88220');
    } else {
      const ic = A.icon(AK.ITEMS[d.id] ? AK.ITEMS[d.id].icon : 'apple');
      ctx.drawImage(ic, 0, 0, 32, 32, Math.round(x - 11), Math.round(y - 11), 22, 22);
    }
  }

  // ---------------- effects (restrained, classic) ----------------
  function drawEffects(ctx, t) {
    const p = G.p;
    for (const e of G.effects) {
      const k = e.t / e.life;
      const fade = 1 - k;
      switch (e.type) {
        case 'slashArc': {
          const dir = e.dir || 1;
          ctx.save(); ctx.translate(e.x, e.y); ctx.scale(dir, 1); ctx.globalAlpha = fade * 0.95;
          // tapered crescent (filled), gold edge only
          const r0 = 30 + k * 8, a0 = e.i === 1 ? -1.0 : -0.6, a1 = a0 + 1.7;
          ctx.beginPath();
          ctx.arc(-6, 0, r0 + 5, a0, a1); ctx.arc(-6, 0, r0, a1, a0, true); ctx.closePath();
          ctx.fillStyle = '#fffbe6'; ctx.fill();
          ctx.strokeStyle = '#ffd870'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(-6, 0, r0 + 5, a0, a1); ctx.stroke();
          ctx.restore(); ctx.globalAlpha = 1;
          break;
        }
        case 'qrush': {
          ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.dir, 1); ctx.globalAlpha = fade * 0.55;
          for (let i = 0; i < 2; i++) {
            ctx.strokeStyle = i === 0 ? '#fff6d0' : '#ffd870'; ctx.lineWidth = i === 0 ? 2.5 : 1.5;
            ctx.beginPath(); ctx.arc(-8, 0, 28 + i * 7 + k * 12, -0.62, 0.62); ctx.stroke();
          }
          ctx.restore(); ctx.globalAlpha = 1;
          break;
        }
        case 'spinRing': {
          const cx = e.follow ? p.x : e.x, cy = e.follow ? p.y - 28 : e.y;
          ctx.save(); ctx.globalAlpha = 0.7 * fade; ctx.lineCap = 'round';
          ctx.strokeStyle = '#fff6d0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, cy + 22, 28 + k * 38, 9 + k * 11, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#ffd870'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(cx, cy + 22, 34 + k * 34, 6 + k * 8, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore(); ctx.globalAlpha = 1;
          break;
        }
        case 'spinBurst': {
          ctx.save(); ctx.globalAlpha = fade * 0.8; ctx.translate(e.x, e.y); ctx.strokeStyle = '#ffe488'; ctx.lineWidth = 2;
          for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + k * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 24, Math.sin(a) * 24); ctx.lineTo(Math.cos(a) * (40 + k * 14), Math.sin(a) * (40 + k * 14)); ctx.stroke(); }
          ctx.restore(); ctx.globalAlpha = 1;
          break;
        }
        case 'dashGhost': {
          ctx.save(); ctx.globalAlpha = 0.32 * fade;
          const g = AK.ART_GEAR, fr = A.heroFrame('r', 2, g);
          ctx.translate(e.x, e.y - 64); ctx.scale(e.facing, 1); ctx.drawImage(fr, -24, 0);
          ctx.restore(); ctx.globalAlpha = 1;
          break;
        }
        case 'guardRing': {
          ctx.save(); ctx.globalAlpha = fade * 0.7; ctx.strokeStyle = '#9fd4ff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(e.x, e.y, 27 + k * 12, 38 + k * 12, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
          break;
        }
        case 'guardSpark': {
          ctx.save(); ctx.globalAlpha = fade; ctx.strokeStyle = '#c8ecff'; ctx.lineWidth = 2;
          for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.6; ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * 8, e.y + Math.sin(a) * 8); ctx.lineTo(e.x + Math.cos(a) * 20, e.y + Math.sin(a) * 20); ctx.stroke(); }
          ctx.restore();
          break;
        }
        case 'hitSpark': {
          ctx.save(); ctx.globalAlpha = fade; ctx.translate(e.x, e.y);
          ctx.fillStyle = e.red ? '#ff8a7a' : (e.crit ? '#ffe48a' : '#fffbe8');
          const n = e.crit ? 6 : 4, rmax = e.crit ? 22 : 15;
          for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n + e.x; const r = 4 + k * rmax; ctx.fillRect(Math.cos(a) * r - 1.5, Math.sin(a) * r - 1.5, 3, 3); }
          ctx.beginPath(); ctx.arc(0, 0, Math.max(0.5, 6 * (1 - k) + 1.5), 0, Math.PI * 2); ctx.fillStyle = e.crit ? '#ffd84a' : '#fff2c0'; ctx.fill();
          ctx.restore();
          break;
        }
        case 'poof': {
          ctx.save(); ctx.globalAlpha = fade * 0.9;
          for (let i = 0; i < 5; i++) { const a = i * 1.26; const r = 6 + k * 20; ell(ctx, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r * 0.8 - k * 8, 5 * (1 - k) + 2, 5 * (1 - k) + 2, e.color || '#f0d8a0'); }
          ctx.restore();
          break;
        }
        case 'quakeRing': {
          const r = (e.r || 70) * Math.min(1, k * 1.15);
          ctx.save(); ctx.globalAlpha = fade * 0.9; ctx.strokeStyle = e.color || '#ffb04a'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.ellipse(e.x, e.y - 2, r, r * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(255,176,74,0.12)'; ctx.beginPath(); ctx.ellipse(e.x, e.y - 2, r, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
          for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; P(ctx, e.x + Math.cos(a) * r * 0.8, e.y - 4 + Math.sin(a) * r * 0.25 - k * 14, 4, 4, '#e8c890'); }
          ctx.restore();
          break;
        }
        case 'sweepFx': {
          ctx.save(); ctx.globalAlpha = fade * 0.55; ctx.translate(e.dir > 0 ? e.x : e.x - e.w, e.y);
          const g = ctx.createLinearGradient(0, 0, e.w, 0); g.addColorStop(0, 'rgba(255,224,140,0)'); g.addColorStop(0.55, '#ffe88a'); g.addColorStop(1, 'rgba(255,224,140,0.15)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, e.h * 0.25); ctx.quadraticCurveTo(e.w * 0.6, -6, e.w, e.h * 0.35); ctx.quadraticCurveTo(e.w * 0.6, e.h * 0.75, 0, e.h); ctx.closePath(); ctx.fill();
          ctx.restore();
          break;
        }
        case 'levelup': {
          ctx.save(); ctx.globalAlpha = fade * 0.9;
          for (let i = 0; i < 6; i++) { const a = i * 1.05 + t / 360; const r = 16 + k * 34; P(ctx, e.x + Math.cos(a) * r, e.y + 28 - k * 70 + Math.sin(a) * 8, 3, 3, i % 2 ? '#ffe06a' : '#fff6c8'); }
          ctx.strokeStyle = '#ffe06a'; ctx.lineWidth = 2; ctx.globalAlpha = fade * 0.6; ctx.beginPath(); ctx.ellipse(e.x, e.y + 30, 30 + k * 16, 9 + k * 5, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
          break;
        }
        case 'chestburst': {
          ctx.save(); ctx.globalAlpha = fade;
          for (let i = 0; i < 6; i++) { const a = i * 1.05; P(ctx, e.x + Math.cos(a) * k * 32, e.y - 8 + Math.sin(a) * k * 24 - k * 18, 3, 3, '#ffe06a'); }
          ctx.restore();
          break;
        }
        case 'landDust': case 'jumpDust': {
          ctx.save(); ctx.globalAlpha = 0.5 * fade; ctx.fillStyle = '#ece0c4';
          for (let i = -1; i <= 1; i++) P(ctx, e.x + i * 7 * (0.6 + k), e.y - 3 - k * 4, 5, 3, '#ece0c4');
          ctx.restore();
          break;
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------------- main render ----------------
  R.render = function (ctx, t) {
    if (!G.map) return;
    const p = G.p;
    ctx.imageSmoothingEnabled = false;
    const theme = G.map.theme;
    A.drawBackground(ctx, theme, G.cam.x, G.cam.y, t, G.mw, G.mh);
    const shx = G.shake > 0.5 ? (Math.random() - 0.5) * G.shake : 0, shy = G.shake > 0.5 ? (Math.random() - 0.5) * G.shake : 0;
    ctx.save();
    ctx.translate(-Math.round(G.cam.x) + shx, -Math.round(G.cam.y) + shy);
    for (const pr of G.props) drawProp(ctx, pr, t);
    drawTiles(ctx, t);
    for (const pt of G.portals) drawPortal(ctx, pt, t);
    for (const c of G.chests) drawChest(ctx, c, t);
    // boss telegraphs
    if (G.boss) {
      for (const tg of G.boss.telegraphs) {
        const prog = Math.min(1, tg.t / tg.warn);
        if (tg.kind === 'circle') {
          ctx.save();
          ctx.fillStyle = `rgba(255,90,60,${0.12 + 0.14 * prog})`; ctx.strokeStyle = `rgba(255,120,60,${0.55 + 0.35 * Math.sin(t / 70)})`; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.ellipse(tg.x, tg.y - 2, tg.r, tg.r * 0.34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,232,160,0.75)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(tg.x, tg.y - 2, tg.r * prog, tg.r * 0.34 * prog, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        } else if (tg.kind === 'rect') {
          ctx.save(); ctx.fillStyle = `rgba(255,90,60,${0.10 + 0.12 * prog})`; ctx.strokeStyle = 'rgba(255,140,70,0.8)'; ctx.lineWidth = 2.5;
          const rx = tg.dir > 0 ? tg.x : tg.x - tg.w;
          ctx.fillRect(rx, tg.y, tg.w, tg.h); ctx.strokeRect(rx, tg.y, tg.w, tg.h);
          ctx.fillStyle = 'rgba(255,230,150,0.4)'; ctx.fillRect(tg.dir > 0 ? rx : rx + tg.w * (1 - prog), tg.y, tg.w * prog, tg.h);
          ctx.restore();
        } else if (tg.kind === 'quake') {
          ctx.save(); ctx.fillStyle = `rgba(255,120,60,${0.08 + 0.1 * prog})`; ctx.strokeStyle = 'rgba(255,140,70,0.65)'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.ellipse(tg.x, tg.y + 30, 40 + prog * 60, 8, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        }
      }
    }
    // drops
    for (const d of G.drops) drawDrop(ctx, d, t);
    // actors sorted by feet Y
    const drawList = [];
    for (const m of G.monsters) drawList.push({ y: m.y, kind: 'm', o: m });
    for (const n of G.npcs) drawList.push({ y: n.y * T + 32, kind: 'n', o: n });
    if (G.boss) drawList.push({ y: G.boss.y - 1, kind: 'b', o: G.boss });
    drawList.push({ y: p.y, kind: 'p', o: p });
    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) {
      if (item.kind === 'm') {
        const m = item.o;
        if (m.dead) {
          const k = Math.min(1, m.deadT / 0.6);
          ctx.save(); ctx.globalAlpha = 1 - k; ctx.translate(m.x, m.y - k * 16); ell(ctx, 0, -m.def.h * 0.4, m.def.w * 0.5 * (1 - k * 0.4), m.def.h * 0.45, AK.GRADES.hero.glow); ctx.restore();
          continue;
        }
        shadow(ctx, m.x, m.y, m.def.w * 0.42);
        if (m.state === 'windup' && m.def.ai === 'slam') {
          const hx = m.x + m.dir * 42;
          ctx.save(); ctx.fillStyle = 'rgba(255,110,70,0.18)'; ctx.strokeStyle = 'rgba(255,140,80,0.75)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(hx, m.y - 2, 82, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
        }
        ctx.save(); ctx.translate(m.x, m.y); ctx.scale(m.dir < 0 ? -1 : 1, 1);
        A.drawMonster(ctx, m.type, t, { hurt: m.hurtT > 0 ? 1 : 0, state: m.state, animT: m.state === 'charge' ? m.stateT : m.aiT });
        ctx.restore();
        if (m.hp < m.maxHp) {
          const bw = 28, bx = Math.round(m.x - bw / 2), by = Math.round(m.y - m.def.h - 11);
          P(ctx, bx - 1, by - 1, bw + 2, 5, 'rgba(34,20,10,0.75)');
          P(ctx, bx, by, Math.round(bw * Math.max(0, m.hp / m.maxHp)), 3, '#e2564e');
          P(ctx, bx, by, Math.round(bw * Math.max(0, m.hp / m.maxHp)), 1, '#ff9a8a');
        }
        if (m.state === 'windup' || (m.state === 'charge' && m.type === 'wolf')) outlineText(ctx, '!', m.x, m.y - m.def.h - 17, '#ffdd55', 12);
      } else if (item.kind === 'n') {
        const n = item.o; const nx = n.x * T + 16, ny = n.y * T + 32;
        const fr = Math.floor(t / 420) % 4;
        shadow(ctx, nx, ny, 14);
        ctx.drawImage(A.npcFrame(n.look, fr), Math.round(nx - 24), Math.round(ny - 64));
        // 이름표 (얇은 반투명 칩 위에)
        ctx.font = 'bold 8px "Malgun Gothic","Apple SD Gothic Neo",sans-serif';
        const tw = ctx.measureText(n.name).width;
        ctx.fillStyle = 'rgba(24, 18, 12, .46)'; ctx.beginPath(); ctx.roundRect(nx - tw / 2 - 5, ny - 79, tw + 10, 12, 6); ctx.fill();
        ctx.textAlign = 'center'; ctx.fillStyle = '#fff8ea'; ctx.fillText(n.name, nx, ny - 70); ctx.textAlign = 'left';
        // 퀘스트 상태 마커: 수락 가능 ! / 완료 ? / 진행 ...
        let mark = null;
        for (const qid in AK.QUESTS) { const q = AK.QUESTS[qid]; if (q.type === 'deliver' && q.target === n.id && G.questComplete(qid)) { mark = '?'; break; } }
        if (mark !== '?') for (const qid of n.quests || []) {
          const st = G.questState(qid);
          if (st === 'active' && G.questComplete(qid)) { mark = '?'; break; }
          if (st === 'available') mark = mark || '!';
        }
        if (mark === '!') {
          const by = ny - 97 + Math.abs(Math.sin(t / 280)) * 3;
          ell(ctx, nx, by, 9.5, 9.5, '#ffd84a'); ell(ctx, nx - 2.5, by - 2.5, 4, 4, '#fff2ae');
          outlineText(ctx, '!', nx, by + 4.5, '#5c3408', 13);
        } else if (mark === '?') {
          const by = ny - 97 + Math.sin(t / 360) * 1.5;
          ell(ctx, nx, by, 10, 10, '#ffe07a'); ell(ctx, nx - 2.5, by - 2.5, 4.5, 4.5, '#fff6c8');
          outlineText(ctx, '?', nx, by + 4.5, '#5c3408', 13);
        } else if (mark === '...') {
          const by = ny - 95;
          ell(ctx, nx, by, 9.5, 6.5, 'rgba(30, 24, 18, .62)'); ell(ctx, nx, by, 8.5, 5.6, 'rgba(120, 190, 240, .85)');
          P(ctx, nx - 5, by - 1, 2.4, 2.4, '#ffffff'); P(ctx, nx - 1, by - 1, 2.4, 2.4, '#ffffff'); P(ctx, nx + 3, by - 1, 2.4, 2.4, '#ffffff');
        }
        // 가까이 있으면 발 옆에 [↑] 배지
        if (G.p && Math.abs(G.p.x - nx) < 62 && Math.abs(G.p.y - ny) < 70) {
          const bx = nx + 20, by2 = ny - 16 + Math.sin(t / 300) * 1.2;
          ell(ctx, bx, by2, 8.5, 8.5, 'rgba(28, 18, 8, .78)'); ell(ctx, bx, by2, 7, 7, '#fbf1d8');
          outlineText(ctx, '↑', bx, by2 + 3, '#5c3612', 9);
        }
      } else if (item.kind === 'b') {
        const b = item.o;
        shadow(ctx, b.x, b.y, 66);
        ctx.save(); ctx.translate(b.x, b.y); ctx.scale(b.facing < 0 ? -1 : 1, 1);
        if (b.hitFlash > 0) ctx.globalAlpha = (Math.floor(t / 40) % 2) ? 0.65 : 1;
        A.drawBoss(ctx, t, { state: b.state, animT: b.stateT, phase: b.phase });
        ctx.restore(); ctx.globalAlpha = 1;
      } else if (item.kind === 'p') {
        const pl = item.o;
        if (pl.dead) {
          shadow(ctx, pl.x, pl.y, 15);
          ctx.save(); ctx.globalAlpha = Math.max(0.3, 1 - pl.deadT * 0.4);
          const fr = A.heroFrame('dead', Math.min(1, Math.floor(pl.deadT * 3)), AK.ART_GEAR);
          ctx.translate(pl.x, pl.y - 64); ctx.scale(pl.facing, 1); ctx.drawImage(fr, -24, 0); ctx.restore();
          continue;
        }
        shadow(ctx, pl.x, pl.y, 14);
        let anim = pl.state, frame = 0;
        const gear = AK.ART_GEAR;
        if (pl.action) {
          const a = pl.action; const nm = a.type === 'attack' ? 'attack' : a.type;
          const nf = A.ANIM_FRAMES(nm);
          anim = nm; frame = Math.min(nf - 1, Math.floor(a.t / a.dur * nf));
        } else if (pl.guardT > 0) { anim = 'f'; frame = Math.floor(t / 130) % 4; }
        else {
          const fps = { idle: 3.5, walk: 10, run: 14, jump: 6, fall: 6, climb: 7, sit: 2.5, hurt: 12 }[anim] || 6;
          frame = Math.floor(pl.animT * fps) % A.ANIM_FRAMES(anim);
        }
        ctx.save();
        if (pl.invuln > 0 && pl.hitFlash <= 0 && Math.floor(t / 70) % 2) ctx.globalAlpha = 0.6;
        ctx.translate(pl.x, pl.y - 64); ctx.scale(pl.facing, 1);
        ctx.drawImage(A.heroFrame(anim, frame, gear), -24, 0);
        if (pl.hitFlash > 0) { ctx.fillStyle = `rgba(255,84,70,${0.4 * pl.hitFlash / 0.25})`; ctx.fillRect(-20, 4, 40, 58); }
        ctx.restore(); ctx.globalAlpha = 1;
        if (pl.guardT > 0) {
          ctx.save(); ctx.globalAlpha = 0.5 + 0.18 * Math.sin(t / 140);
          ctx.strokeStyle = '#9fd4ff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(pl.x, pl.y - 30, 25, 34, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(140,200,255,0.10)'; ctx.fill(); ctx.restore();
        }
        if (!pl.action) {
          let hint = null;
          const npc = (function () { let best = null, bd = 1e9; for (const n of G.npcs) { const nx = n.x * T + 16, ny = n.y * T + 32; const d = Math.abs(pl.x - nx) + Math.abs((pl.y - 24) - (ny - 28)); if (d < 62 && d < bd) { bd = d; best = n; } } return best; })();
          if (npc) hint = '↑ 대화';
          else {
            for (const c of G.chests) if (!c.opened && Math.abs(pl.x - (c.x * T + 16)) < 40 && Math.abs(pl.y - (c.y * T + 32)) < 46) { hint = '↑ 열기'; break; }
            if (!hint) for (const pt of G.portals) { const px = pt.x * T + 16, py = pt.y * T + 32; if (Math.abs(pl.x - px) < 30 && Math.abs((pl.y - 20) - (py - 22)) < 40) { hint = '↑ 포탈'; break; } }
          }
          if (hint) {
            // 이름표·퀘스트 아이콘과 겹치지 않게 플레이어 발 옆에 표시
            const hx2 = pl.x + pl.facing * 24, hy = pl.y - 16 + Math.sin(t / 320) * 1.2;
            ctx.font = 'bold 8px "Malgun Gothic","Apple SD Gothic Neo",sans-serif';
            const tw = ctx.measureText(hint).width;
            const bx = pl.facing > 0 ? hx2 : hx2 - tw - 14;
            ctx.fillStyle = '#fbf1d8'; ctx.beginPath(); ctx.roundRect(bx, hy - 10, tw + 14, 14, 7); ctx.fill();
            ctx.fillStyle = '#5c3612'; ctx.font = 'bold 8px "Malgun Gothic","Apple SD Gothic Neo",sans-serif'; ctx.textAlign = 'center'; ctx.fillText(hint, bx + (tw + 14) / 2, hy + 0.5); ctx.textAlign = 'left';
          }
          if (!hint && G.drops.length) {
            for (const d of G.drops) { if (Math.abs(d.x - pl.x) + Math.abs(d.y - (pl.y - 10)) * 0.5 < 58) { ell(ctx, d.x, d.y - 36, 7, 7, '#3a2310'); ell(ctx, d.x, d.y - 36, 5.5, 5.5, '#fbf0d6'); outlineText(ctx, 'Z', d.x, d.y - 33.5, '#5c3612', 8); break; } }
          }
        }
      }
    }
    // projectiles
    for (const pr of G.projectiles) {
      if (pr.kind === 'shock') {
        ctx.save(); ctx.globalAlpha = 0.85;
        for (let i = 0; i < 3; i++) { ell(ctx, pr.x - Math.sign(pr.vx) * i * 10, pr.y - 16, 12 - i * 3, 18 - i * 4, i === 0 ? '#ffd86a' : '#ff9a4a'); }
        P(ctx, pr.x - 4, pr.y - 36, 8, 12, '#fff0b0'); ctx.restore();
      } else {
        ell(ctx, pr.x, pr.y, 7, 7, 'rgba(180,240,110,0.32)'); ell(ctx, pr.x, pr.y, 5, 5, '#b8e86a'); ell(ctx, pr.x - 2, pr.y - 2, 2, 2, '#f4ffd0'); P(ctx, pr.x + 2, pr.y + 2, 2, 2, '#6fa83a');
      }
    }
    drawEffects(ctx, t);
    // floating numbers
    for (const pp of G.popups) {
      const k = pp.t / pp.life;
      ctx.globalAlpha = k < 0.68 ? 1 : Math.max(0, 1 - (k - 0.68) / 0.32);
      outlineText(ctx, pp.text, pp.x, pp.y, pp.color, pp.big ? 12 : 9);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    // foreground layer (screen space)
    A.drawForeground(ctx, theme, G.cam.x, G.cam.y, t, G.mw, G.mh);
    if (G.flash > 0.01) { ctx.globalAlpha = G.flash * 0.8; ctx.fillStyle = G.flashColor; ctx.fillRect(0, 0, 640, 360); ctx.globalAlpha = 1; }
    if (G.S && G.S.hp / G.calcStats().maxHp < 0.3 && !G.p.dead) {
      const g = ctx.createRadialGradient(320, 180, 200, 320, 180, 430);
      g.addColorStop(0, 'rgba(200,30,20,0)'); g.addColorStop(1, `rgba(200,30,20,${0.20 + 0.1 * Math.sin(t / 220)})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 360);
    }
  };
})();
