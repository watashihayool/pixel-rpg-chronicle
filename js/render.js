// ============================================================
//  모험왕국 — 월드 렌더러 (캔버스 640x360, 픽셀 크리스프)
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
  function shadow(x, cx, cy, w) { x.fillStyle = 'rgba(40,24,10,0.28)'; x.beginPath(); x.ellipse(cx, cy, w, 5, 0, 0, Math.PI * 2); x.fill(); }
  function outlineText(x, text, px, py, color, size, align) {
    x.font = `bold ${size || 9}px "Malgun Gothic","Apple SD Gothic Neo",sans-serif`;
    x.textAlign = align || 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(40,24,10,0.9)';
    x.strokeText(text, Math.round(px), Math.round(py)); x.fillStyle = color || '#fff'; x.fillText(text, Math.round(px), Math.round(py));
    x.textAlign = 'left';
  }

  // ---------------- props ----------------
  function drawProp(x, pr, t) {
    const bx = pr.x * T, by = pr.y * T; // bx: tile left, by: surface y
    switch (pr.type) {
      case 'house': {
        const W = pr.w * T, Hh = (pr.h - 1) * T + 14;
        const x0 = bx, y0 = by - Hh;
        // wall
        P(x, x0 + 4, y0 + Hh * 0.45, W - 8, Hh * 0.55, pr.wall); P(x, x0 + 4, y0 + Hh * 0.45, 4, Hh * 0.55, A.shade(pr.wall, -0.18)); P(x, x0 + W - 8, y0 + Hh * 0.45, 4, Hh * 0.55, A.shade(pr.wall, -0.12));
        // roof
        P(x, x0 - 4, y0 + Hh * 0.3, W + 8, Hh * 0.2, pr.roof); P(x, x0 + 6, y0 + Hh * 0.12, W - 12, Hh * 0.2, pr.roof); P(x, x0 + 16, y0, W - 32, Hh * 0.14, A.shade(pr.roof, 0.18));
        P(x, x0 + 8, y0 + Hh * 0.14, W - 16, 3, A.shade(pr.roof, 0.25)); P(x, x0 - 4, y0 + Hh * 0.48, W + 8, 4, A.shade(pr.roof, -0.3));
        for (let i = 10; i < W - 8; i += 14) P(x, x0 + i, y0 + Hh * 0.16, 2, Hh * 0.12, A.shade(pr.roof, -0.18));
        // door & windows
        const dx = x0 + W / 2 - 13, dy = y0 + Hh - 34;
        P(x, dx, dy, 26, 34, '#8a5a34'); P(x, dx + 3, dy + 3, 20, 31, '#a8703c'); P(x, dx + 12, dy, 2, 34, '#6a4424'); P(x, dx + 17, dy + 16, 3, 3, '#ffd76a');
        const wy = y0 + Hh * 0.56;
        [-1, 1].forEach((sgn) => {
          const wx = x0 + W / 2 + sgn * (W * 0.3) - 10;
          P(x, wx, wy, 20, 18, '#7a5a3a'); P(x, wx + 2, wy + 2, 16, 14, '#bfe8ff'); P(x, wx + 2, wy + 2, 16, 5, '#e8f8ff');
          P(x, wx + 9, wy + 2, 2, 14, '#7a5a3a'); P(x, wx + 2, wy + 9, 16, 2, '#7a5a3a'); P(x, wx - 1, wy + 17, 22, 3, '#8a5a34');
        });
        // kind sign
        if (pr.kind === 'shop_weapon' || pr.kind === 'shop_armor' || pr.kind === 'smith' || pr.kind === 'guild') {
          const sx = x0 + W / 2, sy = y0 + Hh * 0.36;
          P(x, sx - 16, sy - 14, 32, 24, '#6a4424'); P(x, sx - 13, sy - 11, 26, 18, '#f6e7c1');
          if (pr.kind === 'shop_weapon') { for (let i = 0; i < 10; i++) P(x, sx - 8 + i, sy + 3 - i, 4, 4, i % 3 ? '#c8d4e4' : '#ffffff'); P(x, sx - 10, sy + 4, 4, 4, '#c8a04a'); }
          else if (pr.kind === 'shop_armor') { P(x, sx - 7, sy - 8, 14, 12, '#8fb8e8'); P(x, sx - 5, sy - 6, 10, 8, '#d8ecff'); P(x, sx - 2, sy - 4, 4, 6, '#e0b84a'); }
          else if (pr.kind === 'smith') { P(x, sx - 9, sy - 2, 18, 5, '#8a9098'); P(x, sx - 4, sy - 6, 8, 5, '#6a7078'); P(x, sx - 2, sy + 3, 4, 5, '#5a6068'); P(x, sx + 9, sy - 8, 5, 5, '#ffb04a'); }
          else { P(x, sx - 2, sy - 9, 4, 15, '#e8c04a'); P(x, sx - 8, sy - 6, 16, 4, '#e8c04a'); P(x, sx - 5, sy - 1, 10, 6, '#d85a4a'); }
        }
        if (pr.kind === 'smith') {
          P(x, x0 + W - 26, y0 - 20, 16, 30, '#7a7a86'); P(x, x0 + W - 30, y0 - 24, 24, 8, '#9898a6');
          for (let i = 0; i < 4; i++) { const sy = y0 - 34 - i * 10 - ((t / 20 + i * 7) % 10); P(x, x0 + W - 22 + Math.sin(t / 300 + i) * 4, sy, 8, 6, 'rgba(230,230,240,' + (0.5 - i * 0.1) + ')'); }
        }
        break;
      }
      case 'tree': {
        const s = pr.s || 1; const sw = Math.sin(t / 900 + pr.x) * 2 * s;
        P(x, bx + 12, by - 44 * s, 8 * s, 44 * s, '#8a5a34'); P(x, bx + 12, by - 44 * s, 3 * s, 44 * s, '#b07a48');
        Ep(x, bx + 16 + sw, by - 66 * s, 30 * s, 26 * s, '#3f9a3c'); Ep(x, bx + 10 + sw, by - 72 * s, 22 * s, 18 * s, '#5fbf4a'); Ep(x, bx + 2 + sw, by - 78 * s, 12 * s, 10 * s, '#8fe070');
        Ep(x, bx + 34 + sw, by - 60 * s, 16 * s, 14 * s, '#2f7a34');
        // leaves highlights
        for (let i = 0; i < 5; i++) P(x, bx + 4 + ((i * 11) % 34) + sw, by - 78 * s + (i * 7) % 20, 4, 3, '#a8f080');
        break;
      }
      case 'bigmushroom': {
        const s = pr.s || 1, c = pr.c || '#e85a4a';
        P(x, bx + 11, by - 34 * s, 10 * s, 34 * s, '#f0e0c0'); P(x, bx + 11, by - 34 * s, 3 * s, 34 * s, '#fff4dc'); P(x, bx + 18, by - 34 * s, 3 * s, 34 * s, '#d8c49c');
        Ep(x, bx + 16, by - 40 * s, 28 * s, 16 * s, c); Ep(x, bx + 16, by - 44 * s, 24 * s, 12 * s, A.shade(c, 0.18)); Ep(x, bx + 6, by - 50 * s, 10 * s, 5 * s, A.shade(c, 0.4));
        P(x, bx - 10 * s, by - 34 * s, 52 * s, 4, A.shade(c, -0.3));
        P(x, bx + 2, by - 46 * s, 7, 5, '#fff0d8'); P(x, bx + 20, by - 52 * s, 9, 6, '#fff0d8'); P(x, bx + 27, by - 40 * s, 6, 4, '#fff0d8'); P(x, bx + 8, by - 38 * s, 5, 4, '#fff0d8');
        break;
      }
      case 'bigtree': {
        // giant ancient tree for boss nest backdrop
        P(x, bx - 36, by - 330, 104, 330, '#5c3a22'); P(x, bx - 36, by - 330, 30, 330, '#77502f'); P(x, bx + 42, by - 330, 26, 330, '#442a18');
        for (let i = 0; i < 8; i++) P(x, bx - 24 + (i % 3) * 30, by - 300 + i * 34, 26, 5, '#3e2514');
        Ep(x, bx + 16, by - 8, 90, 22, '#5c3a22'); Ep(x, bx - 52, by - 4, 40, 14, '#6a4428'); Ep(x, bx + 78, by - 4, 44, 14, '#6a4428');
        Ep(x, bx + 16, by - 330, 130, 80, '#c86a2a'); Ep(x, bx - 60, by - 350, 70, 50, '#d87a30'); Ep(x, bx + 96, by - 348, 74, 52, '#e8903a'); Ep(x, bx + 16, by - 372, 80, 44, '#f0a84a');
        for (let i = 0; i < 14; i++) P(x, bx - 100 + (i * 37) % 220, by - 400 + (i * 23) % 60, 8, 6, i % 3 ? '#f4b85a' : '#d86a2a');
        break;
      }
      case 'well': {
        P(x, bx - 18, by - 20, 36, 20, '#b8b0a0'); P(x, bx - 18, by - 20, 36, 5, '#d8d0c0'); P(x, bx - 16, by - 14, 32, 12, '#4a86d8'); P(x, bx - 12, by - 12, 10, 3, '#8fcfff');
        P(x, bx - 22, by - 52, 4, 34, '#8a5a34'); P(x, bx + 18, by - 52, 4, 34, '#8a5a34');
        P(x, bx - 28, by - 62, 56, 8, '#d86a4a'); P(x, bx - 26, by - 68, 52, 8, '#b84a3a'); P(x, bx - 20, by - 70, 16, 4, '#f08a6a');
        P(x, bx - 2, by - 48, 2, 20, '#6a4424'); P(x, bx - 7, by - 32, 12, 10, '#8a5a34'); P(x, bx - 5, by - 30, 8, 6, '#b07a48');
        break;
      }
      case 'sign': {
        P(x, bx + 12, by - 26, 4, 26, '#8a5a34');
        P(x, bx - 12, by - 44, 52, 22, '#8a5a34'); P(x, bx - 9, by - 41, 46, 16, '#f0d8a8'); P(x, bx - 12, by - 44, 52, 3, '#b07a48');
        outlineText(x, pr.text || '', bx + 14, by - 30, '#5a3a1c', 8);
        break;
      }
      case 'bench': {
        P(x, bx - 8, by - 14, 44, 6, '#b07a3c'); P(x, bx - 8, by - 24, 44, 5, '#c88a44'); P(x, bx - 4, by - 8, 5, 8, '#6a4424'); P(x, bx + 28, by - 8, 5, 8, '#6a4424');
        break;
      }
      case 'bush': {
        Ep(x, bx + 10, by - 12, 18, 13, '#3f9a3c'); Ep(x, bx + 6, by - 15, 12, 9, '#5fbf4a'); Ep(x, bx + 20, by - 10, 10, 8, '#2f7a34');
        P(x, bx + 2, by - 15, 3, 3, '#ffe07a'); P(x, bx + 14, by - 12, 3, 3, '#ff9ab0');
        break;
      }
      case 'flowers': {
        const cols = ['#ff8ab0', '#ffe06a', '#ffffff', '#ff9a5a'];
        for (let i = 0; i < 5; i++) {
          const fx = bx + 2 + i * 6, sway = Math.sin(t / 600 + i + pr.x) * 1.5, fh = 8 + (i % 3) * 3;
          P(x, fx + sway * 0.4, by - fh, 2, fh, '#2f7a34'); P(x, fx - 1 + sway, by - fh - 3, 5, 4, cols[i % 4]); P(x, fx + 1 + sway, by - fh - 4, 2, 2, '#fff0a0');
        }
        break;
      }
      case 'lamp': {
        P(x, bx + 6, by - 46, 4, 46, '#5a4a3a'); P(x, bx + 2, by - 50, 12, 5, '#40342a');
        const glow = 0.25 + 0.08 * Math.sin(t / 400 + pr.x);
        Ep(x, bx + 8, by - 54, 14, 14, `rgba(255,224,120,${glow})`);
        P(x, bx + 3, by - 56, 10, 10, '#ffe07a'); P(x, bx + 5, by - 54, 6, 6, '#fff6c8'); P(x, bx + 2, by - 58, 12, 3, '#6a5a44');
        break;
      }
      case 'windmill': {
        const s = pr.s || 1;
        P(x, bx - 10 * s, by - 70 * s, 36 * s, 70 * s, '#e8d8b8'); P(x, bx - 10 * s, by - 70 * s, 10 * s, 70 * s, '#f6ecd0'); P(x, bx + 16 * s, by - 70 * s, 10 * s, 70 * s, '#c8b490');
        Ep(x, bx + 8 * s, by - 74 * s, 22 * s, 12 * s, '#b06a3c'); P(x, bx + 2 * s, by - 36 * s, 12 * s, 20 * s, '#8a5a34'); P(x, bx + 6 * s, by - 50 * s, 8 * s, 8 * s, '#bfe8ff');
        // blades rotating
        for (let k = 0; k < 4; k++) {
          const a = t / 1400 + k * Math.PI / 2;
          const cx = bx + 8 * s, cy = by - 78 * s;
          x.save(); x.translate(cx, cy); x.rotate(a);
          P(x, 0, -4, 42 * s, 8, '#f0e0c0'); P(x, 4, -3, 34 * s, 2, '#c8b490'); P(x, 30 * s, -4, 8 * s, 8, '#b06a3c');
          x.restore();
        }
        P(x, bx + 8 * s - 3, by - 78 * s - 3, 6, 6, '#6a4424');
        break;
      }
    }
  }

  // ---------------- tiles ----------------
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
          const above = ty > 0 ? G.rows[ty - 1][tx] : '.';
          const top = !(above === '#' || above === 'S');
          const set = top ? tiles.groundTop : tiles.groundFill;
          ctx.drawImage(set[top ? h % 4 : h % 3], sx, sy);
        } else if (ch === 'S') {
          ctx.drawImage(tiles.stone[h % 2], sx, sy);
        } else if (ch === '-') {
          ctx.drawImage(tiles.platform[h % 2], sx, sy);
        } else if (ch === 'H') {
          // draw ladder on top of a soft shadow gap
          ctx.drawImage(tiles.ladder[0], sx, sy);
        } else if (ch === 'R') {
          // rope with subtle backdrop
          ctx.drawImage(tiles.rope[0], sx, sy);
        } else if (ch === '~') {
          const f = Math.floor(t / 260 + tx * 0.4) % 3;
          P(ctx, sx, sy, 32, 32, '#3f8fdc'); P(ctx, sx, sy, 32, 4, '#6fb8f0');
          for (let i = 0; i < 3; i++) { const wx = (tx * 9 + i * 11 + f * 6) % 26; P(ctx, sx + wx, sy + 6 + i * 8, 8, 2, '#bfe8ff'); P(ctx, sx + (wx + 12) % 26, sy + 10 + i * 8, 5, 1, '#8fd0ff'); }
        }
      }
    }
  }

  // ---------------- portals / chests ----------------
  function drawPortal(ctx, pt, t) {
    const px = pt.x * T + 16, py = pt.y * T + 32;
    const col = pt.color || '#7fd0ff';
    Ep(ctx, px, py - 2, 22, 6, 'rgba(20,10,4,0.25)');
    // stone arch
    P(ctx, px - 22, py - 56, 8, 56, '#c8bea8'); P(ctx, px + 14, py - 56, 8, 56, '#a89e88'); P(ctx, px - 24, py - 62, 48, 10, '#d8ceb8'); P(ctx, px - 22, py - 52, 44, 4, '#9a907a');
    // swirling portal glow
    const pulse = 0.7 + 0.25 * Math.sin(t / 260);
    Ep(ctx, px, py - 28, 15, 26, col); Ep(ctx, px, py - 30, 11 * pulse, 20 * pulse, '#ffffff'); Ep(ctx, px, py - 28, 7, 14, A.shade(col, 0.4));
    for (let i = 0; i < 5; i++) {
      const a = t / 300 + i * 1.26, rr = 6 + i * 2.2;
      P(ctx, px + Math.cos(a) * rr, py - 28 + Math.sin(a) * rr * 1.6, 3, 3, '#ffffff');
    }
    // floating sparkles
    for (let i = 0; i < 3; i++) { const a = t / 500 + i * 2; P(ctx, px + Math.cos(a) * 22, py - 60 - ((t / 12 + i * 20) % 26), 2, 2, '#fff6c8'); }
    outlineText(ctx, pt.label || '이동', px, py - 70, '#fff6d0', 9);
  }
  function drawChest(ctx, c, t) {
    const cx = c.x * T + 16, cy = c.y * T + 32;
    Ep(ctx, cx, cy - 1, 16, 4, 'rgba(40,24,10,0.25)');
    if (c.opened) {
      P(ctx, cx - 14, cy - 16, 28, 14, '#7a4e28'); P(ctx, cx - 12, cy - 14, 24, 10, '#5a3a1c'); P(ctx, cx - 14, cy - 26, 28, 8, '#8a5a30'); P(ctx, cx - 14, cy - 26, 28, 2, '#a8703c');
    } else {
      P(ctx, cx - 14, cy - 18, 28, 16, '#a86a34'); P(ctx, cx - 14, cy - 26, 28, 10, '#c88a44'); P(ctx, cx - 14, cy - 26, 28, 3, '#e8b060'); P(ctx, cx - 14, cy - 16, 28, 3, '#7a4e28'); P(ctx, cx - 3, cy - 17, 6, 7, '#ffd76a'); P(ctx, cx - 1, cy - 15, 2, 3, '#8a6a10');
      const sp = (t / 400) % 1.6;
      if (sp < 0.4) { P(ctx, cx + 8, cy - 30, 3, 3, '#fff6c8'); P(ctx, cx + 9, cy - 33, 1, 9, '#fff6c8'); P(ctx, cx + 5, cy - 29, 9, 1, '#fff6c8'); }
    }
  }
  function drawDrop(ctx, d, t) {
    const bob = d.landed ? Math.sin(t / 260 + d.x) * 2.5 : 0;
    const x = d.x, y = d.y - 12 + bob;
    Ep(ctx, d.x, d.y, 8, 3, 'rgba(40,24,10,0.28)');
    // glow by grade
    let glow = '#ffe07a';
    if (d.kind === 'item' && AK.ITEMS[d.id]) { const g = AK.GRADES[AK.ITEMS[d.id].grade]; glow = g.glow; }
    ctx.globalAlpha = 0.28 + 0.12 * Math.sin(t / 200 + d.x);
    Ep(ctx, x, y + 2, 14, 14, glow); ctx.globalAlpha = 1;
    if (d.kind === 'gold') {
      Ep(ctx, x, y, 8, 8, '#ffd24a'); Ep(ctx, x, y, 6, 6, '#ffe88a'); P(ctx, x - 3, y - 3, 3, 3, '#fff6c8'); P(ctx, x - 1, y - 2, 2, 4, '#c8922a');
    } else {
      const ic = A.icon(AK.ITEMS[d.id] ? AK.ITEMS[d.id].icon : 'apple');
      ctx.drawImage(ic, 0, 0, 32, 32, Math.round(x - 13), Math.round(y - 13), 26, 26);
    }
  }

  // ---------------- effects ----------------
  function drawEffects(ctx, t) {
    const p = G.p;
    for (const e of G.effects) {
      const k = e.t / e.life;
      switch (e.type) {
        case 'slashArc': {
          const dir = e.dir || 1; const col = e.i === 1 ? '#fff0a0' : '#ffffff';
          ctx.save(); ctx.translate(e.x, e.y); ctx.scale(dir, 1); ctx.globalAlpha = 1 - k;
          ctx.strokeStyle = col; ctx.lineWidth = 5 - k * 2; ctx.lineCap = 'round';
          ctx.beginPath();
          const a0 = (e.i === 1 ? -0.9 : -0.5) * 1.0, a1 = a0 + 1.9;
          ctx.arc(-6, 0, 34 + k * 12, a0, a1); ctx.stroke();
          ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(-6, 0, 30 + k * 10, a0 + 0.2, a1 - 0.2); ctx.stroke();
          ctx.restore(); ctx.globalAlpha = 1;
          break;
        }
        case 'qrush': {
          ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.dir, 1); ctx.globalAlpha = (1 - k) * 0.7;
          for (let i = 0; i < 3; i++) { ctx.strokeStyle = i === 1 ? '#ffe07a' : '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-8, 0, 30 + i * 8 + k * 16, -0.7, 0.7); ctx.stroke(); }
          ctx.restore(); ctx.globalAlpha = 1;
          break;
        }
        case 'spinRing': {
          const cx = e.follow ? p.x : e.x, cy = e.follow ? p.y - 28 : e.y;
          ctx.save(); ctx.globalAlpha = 0.85 * (1 - k);
          ctx.strokeStyle = '#ffe07a'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(cx, cy + 20, 30 + k * 46, 12 + k * 14, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, cy + 20, 44 + k * 40, 8 + k * 10, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 0.6 * (1 - k); ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.stroke();
          ctx.restore(); ctx.globalAlpha = 1;
          break;
        }
        case 'spinBurst': {
          ctx.save(); ctx.globalAlpha = 1 - k; ctx.translate(e.x, e.y);
          ctx.strokeStyle = '#ffe88a'; ctx.lineWidth = 3; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + k * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 26, Math.sin(a) * 26); ctx.lineTo(Math.cos(a) * (48 + k * 20), Math.sin(a) * (48 + k * 20)); ctx.stroke(); }
          ctx.restore(); ctx.globalAlpha = 1;
          break;
        }
        case 'dashGhost': {
          ctx.save(); ctx.globalAlpha = 0.45 * (1 - k);
          const g = AK.ART_GEAR, fr = A.heroFrame('r', 2, g);
          ctx.translate(e.x, e.y - 64); ctx.scale(e.facing, 1); ctx.drawImage(fr, -24, 0);
          ctx.restore(); ctx.globalAlpha = 1;
          break;
        }
        case 'guardRing': {
          ctx.save(); ctx.globalAlpha = (1 - k) * 0.8; ctx.strokeStyle = '#9fd4ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(e.x, e.y, 30 + k * 16, 42 + k * 16, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
          break;
        }
        case 'guardSpark': {
          ctx.save(); ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#c8ecff'; ctx.lineWidth = 2; for (let i = 0; i < 4; i++) { const a = i * 1.57 + k; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + Math.cos(a) * 22, e.y + Math.sin(a) * 22); ctx.stroke(); } ctx.restore();
          break;
        }
        case 'hitSpark': {
          ctx.save(); ctx.globalAlpha = 1 - k; ctx.translate(e.x, e.y);
          ctx.fillStyle = e.red ? '#ff8a7a' : (e.crit ? '#fff0a0' : '#ffffff');
          for (let i = 0; i < 7; i++) { const a = i * 0.9 + e.x; const r = 6 + k * (e.crit ? 34 : 24); ctx.fillRect(Math.cos(a) * r, Math.sin(a) * r, 4, 4); }
          ctx.fillStyle = e.crit ? '#ffd84a' : '#ffe8a0'; ctx.beginPath(); ctx.arc(0, 0, 10 * (1 - k) + 2, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          break;
        }
        case 'poof': {
          ctx.save(); ctx.globalAlpha = 1 - k;
          for (let i = 0; i < 6; i++) { const a = i * 1.05; const r = 8 + k * 28; ell(ctx, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r * 0.8 - k * 10, 7 * (1 - k) + 3, 7 * (1 - k) + 3, e.color || '#f0d8a0'); }
          ctx.restore();
          break;
        }
        case 'quakeRing': {
          const r = (e.r || 70) * Math.min(1, k * 1.2);
          ctx.save(); ctx.globalAlpha = 1 - k;
          ctx.strokeStyle = e.color || '#ffb04a'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.ellipse(e.x, e.y - 2, r, r * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(255,176,74,0.22)'; ctx.beginPath(); ctx.ellipse(e.x, e.y - 2, r, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
          for (let i = 0; i < 6; i++) { const a = i * 1.05; P(ctx, e.x + Math.cos(a) * r * 0.8, e.y - 6 + Math.sin(a) * r * 0.25 - k * 20, 5, 5, '#e8c890'); }
          ctx.restore();
          break;
        }
        case 'sweepFx': {
          ctx.save(); ctx.globalAlpha = (1 - k) * 0.8; ctx.translate(e.dir > 0 ? e.x : e.x - e.w, e.y);
          const g = ctx.createLinearGradient(0, 0, e.w, 0); g.addColorStop(0, 'rgba(255,224,140,0)'); g.addColorStop(0.5, '#ffe88a'); g.addColorStop(1, 'rgba(255,224,140,0.2)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, e.h * 0.2); ctx.quadraticCurveTo(e.w * 0.6, -10, e.w, e.h * 0.35); ctx.quadraticCurveTo(e.w * 0.6, e.h * 0.8, 0, e.h); ctx.closePath(); ctx.fill();
          ctx.restore();
          break;
        }
        case 'levelup': {
          ctx.save(); ctx.globalAlpha = (1 - k) * 0.9;
          for (let i = 0; i < 8; i++) { const a = i * 0.8 + t / 300; const r = 20 + k * 50; P(ctx, e.x + Math.cos(a) * r, e.y + 30 - k * 90 + Math.sin(a) * 10, 4, 4, i % 2 ? '#ffe06a' : '#fff6c8'); }
          ctx.strokeStyle = '#ffe06a'; ctx.lineWidth = 3; ctx.globalAlpha = (1 - k) * 0.7; ctx.beginPath(); ctx.ellipse(e.x, e.y + 30, 34 + k * 20, 10 + k * 6, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
          break;
        }
        case 'chestburst': {
          ctx.save(); ctx.globalAlpha = 1 - k;
          for (let i = 0; i < 8; i++) { const a = i * 0.8; P(ctx, e.x + Math.cos(a) * k * 40, e.y - 10 + Math.sin(a) * k * 30 - k * 24, 4, 4, '#ffe06a'); }
          ctx.restore();
          break;
        }
        case 'landDust': case 'jumpDust': {
          ctx.save(); ctx.globalAlpha = 0.7 * (1 - k); ctx.fillStyle = '#e8d8b8';
          for (let i = -2; i <= 2; i++) P(ctx, e.x + i * 8 * (0.5 + k), e.y - 3 - k * 6, 6, 4, '#e8d8b8');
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
    // props behind
    for (const pr of G.props) drawProp(ctx, pr, t);
    // portals behind tiles? draw after tiles for visibility
    drawTiles(ctx, t);
    for (const pt of G.portals) drawPortal(ctx, pt, t);
    for (const c of G.chests) drawChest(ctx, c, t);
    // boss telegraphs
    if (G.boss) {
      for (const tg of G.boss.telegraphs) {
        const prog = Math.min(1, tg.t / tg.warn);
        if (tg.kind === 'circle') {
          ctx.save();
          ctx.fillStyle = `rgba(255,90,60,${0.16 + 0.16 * prog})`; ctx.strokeStyle = `rgba(255,120,60,${0.6 + 0.4 * Math.sin(t / 60)})`; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(tg.x, tg.y - 2, tg.r, tg.r * 0.34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,230,150,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(tg.x, tg.y - 2, tg.r * prog, tg.r * 0.34 * prog, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        } else if (tg.kind === 'rect') {
          ctx.save(); ctx.fillStyle = `rgba(255,90,60,${0.14 + 0.14 * prog})`; ctx.strokeStyle = 'rgba(255,140,70,0.85)'; ctx.lineWidth = 3;
          const rx = tg.dir > 0 ? tg.x : tg.x - tg.w;
          ctx.fillRect(rx, tg.y, tg.w, tg.h); ctx.strokeRect(rx, tg.y, tg.w, tg.h);
          ctx.fillStyle = 'rgba(255,230,150,0.5)'; ctx.fillRect(tg.dir > 0 ? rx : rx + tg.w * (1 - prog), tg.y, tg.w * prog, tg.h);
          ctx.restore();
        } else if (tg.kind === 'quake') {
          ctx.save(); ctx.fillStyle = `rgba(255,120,60,${0.1 + 0.12 * prog})`; ctx.strokeStyle = 'rgba(255,140,70,0.7)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(tg.x, tg.y + 30, 40 + prog * 60, 8, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        }
      }
    }
    // drops
    for (const d of G.drops) drawDrop(ctx, d, t);
    // monsters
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
          ctx.save(); ctx.globalAlpha = 1 - k; ctx.translate(m.x, m.y - k * 20); ell(ctx, 0, -m.def.h * 0.4, m.def.w * 0.5 * (1 - k * 0.4), m.def.h * 0.45, AK.GRADES.hero.glow); ctx.restore();
          continue;
        }
        shadow(ctx, m.x, m.y, m.def.w * 0.45);
        // golem slam telegraph
        if (m.state === 'windup' && m.def.ai === 'slam') {
          const hx = m.x + m.dir * 42;
          ctx.save(); ctx.fillStyle = 'rgba(255,110,70,0.25)'; ctx.strokeStyle = 'rgba(255,140,80,0.8)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(hx, m.y - 2, 82, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
        }
        ctx.save(); ctx.translate(m.x, m.y); ctx.scale(m.dir < 0 ? -1 : 1, 1);
        A.drawMonster(ctx, m.type, t, { hurt: m.hurtT > 0 ? 1 : 0, state: m.state, animT: m.state === 'charge' ? m.stateT : m.aiT });
        ctx.restore();
        // hp bar
        if (m.hp < m.maxHp) {
          const bw = 34, bx = m.x - bw / 2, by = m.y - m.def.h - 12;
          P(ctx, bx - 1, by - 1, bw + 2, 6, 'rgba(40,24,10,0.8)'); P(ctx, bx, by, bw * Math.max(0, m.hp / m.maxHp), 4, '#e2564e'); P(ctx, bx, by, bw * Math.max(0, m.hp / m.maxHp), 2, '#ff9a8a');
        }
        if (m.state === 'windup' || (m.state === 'charge' && m.type === 'wolf')) outlineText(ctx, '!', m.x, m.y - m.def.h - 18, '#ffdd55', 14);
      } else if (item.kind === 'n') {
        const n = item.o; const nx = n.x * T + 16, ny = n.y * T + 32;
        const fr = Math.floor(t / 380) % 4;
        shadow(ctx, nx, ny, 15);
        ctx.drawImage(A.npcFrame(n.look, fr), nx - 24, ny - 64);
        outlineText(ctx, n.name, nx, ny - 72, '#fff6d8', 9);
        // quest mark
        let mark = null;
        for (const qid of n.quests || []) {
          const st = G.questState(qid);
          if (st === 'active' && G.questComplete(qid)) { mark = '?'; break; }
          if (st === 'available') mark = mark || '!';
        }
        for (const qid in AK.QUESTS) { const q = AK.QUESTS[qid]; if (q.type === 'deliver' && q.target === n.id && G.questComplete(qid)) { mark = '?'; break; } }
        if (mark) {
          const by = ny - 92 + Math.sin(t / 280) * 2.5;
          ell(ctx, nx, by, 10, 10, '#ffe06a'); ell(ctx, nx, by, 8, 8, '#fff6c0');
          outlineText(ctx, mark, nx, by + 5, '#b85a1a', 13);
        }
      } else if (item.kind === 'b') {
        const b = item.o;
        shadow(ctx, b.x, b.y, 70);
        ctx.save(); ctx.translate(b.x, b.y); ctx.scale(b.facing < 0 ? -1 : 1, 1);
        if (b.hitFlash > 0) ctx.globalAlpha = (Math.floor(t / 40) % 2) ? 0.6 : 1;
        A.drawBoss(ctx, t, { state: b.state, animT: b.stateT, phase: b.phase });
        ctx.restore(); ctx.globalAlpha = 1;
      } else if (item.kind === 'p') {
        const pl = item.o;
        if (pl.dead) {
          shadow(ctx, pl.x, pl.y, 16);
          ctx.save(); ctx.globalAlpha = Math.max(0.3, 1 - pl.deadT * 0.4);
          const fr = A.heroFrame('dead', Math.min(1, Math.floor(pl.deadT * 3)), AK.ART_GEAR);
          ctx.translate(pl.x, pl.y - 64); ctx.scale(pl.facing, 1); ctx.drawImage(fr, -24, 0); ctx.restore();
          continue;
        }
        shadow(ctx, pl.x, pl.y, 15);
        let anim = pl.state, frame = 0;
        const gear = AK.ART_GEAR;
        if (pl.action) {
          const a = pl.action; const nm = a.type === 'attack' ? 'attack' : a.type;
          const nf = A.ANIM_FRAMES(nm);
          anim = nm; frame = Math.min(nf - 1, Math.floor(a.t / a.dur * nf));
        } else if (pl.guardT > 0) { anim = 'f'; frame = Math.floor(t / 120) % 4; }
        else {
          const fps = { idle: 3.5, walk: 10, run: 14, jump: 6, fall: 6, climb: 7, sit: 2.5, hurt: 12 }[anim] || 6;
          frame = Math.floor(pl.animT * fps) % A.ANIM_FRAMES(anim);
        }
        ctx.save();
        if (pl.invuln > 0 && pl.hitFlash <= 0 && Math.floor(t / 70) % 2) ctx.globalAlpha = 0.55;
        ctx.translate(pl.x, pl.y - 64); ctx.scale(pl.facing, 1);
        ctx.drawImage(A.heroFrame(anim, frame, gear), -24, 0);
        if (pl.hitFlash > 0) { ctx.fillStyle = `rgba(255,80,70,${0.45 * pl.hitFlash / 0.25})`; ctx.fillRect(-20, 4, 40, 58); }
        ctx.restore(); ctx.globalAlpha = 1;
        // guard bubble
        if (pl.guardT > 0) {
          ctx.save(); ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t / 120);
          ctx.strokeStyle = '#9fd4ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(pl.x, pl.y - 30, 27, 36, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(140,200,255,0.14)'; ctx.fill(); ctx.restore();
        }
        // interaction hint
        if (!pl.action) {
          let hint = null;
          const npc = (function () { let best = null, bd = 1e9; for (const n of G.npcs) { const nx = n.x * T + 16, ny = n.y * T + 32; const d = Math.abs(pl.x - nx) + Math.abs((pl.y - 24) - (ny - 28)); if (d < 62 && d < bd) { bd = d; best = n; } } return best; })();
          if (npc) hint = '↑ 대화';
          else {
            for (const c of G.chests) if (!c.opened && Math.abs(pl.x - (c.x * T + 16)) < 40 && Math.abs(pl.y - (c.y * T + 32)) < 46) { hint = '↑ 열기'; break; }
            if (!hint) for (const pt of G.portals) { const px = pt.x * T + 16, py = pt.y * T + 32; if (Math.abs(pl.x - px) < 30 && Math.abs((pl.y - 20) - (py - 22)) < 40) { hint = '↑ 포탈'; break; } }
          }
          if (hint) {
            const hy = pl.y - 84 + Math.sin(t / 280) * 2;
            P(ctx, pl.x - 24, hy - 12, 48, 15, 'rgba(40,24,10,0.82)'); P(ctx, pl.x - 23, hy - 11, 46, 13, '#fff6dc');
            outlineText(ctx, hint, pl.x, hy, '#6a3a12', 9);
          }
          // pickup hint
          if (!hint && G.drops.length) {
            for (const d of G.drops) { if (Math.abs(d.x - pl.x) + Math.abs(d.y - (pl.y - 10)) * 0.5 < 58) { P(ctx, d.x - 10, d.y - 44, 20, 13, 'rgba(40,24,10,0.82)'); P(ctx, d.x - 9, d.y - 43, 18, 11, '#fff6dc'); outlineText(ctx, 'Z', d.x, d.y - 34, '#6a3a12', 9); break; } }
          }
        }
      }
    }
    // projectiles
    for (const pr of G.projectiles) {
      if (pr.kind === 'shock') {
        ctx.save(); ctx.globalAlpha = 0.9;
        for (let i = 0; i < 3; i++) { ell(ctx, pr.x - Math.sign(pr.vx) * i * 10, pr.y - 16, 14 - i * 3, 20 - i * 4, i === 0 ? '#ffd86a' : '#ff9a4a'); }
        P(ctx, pr.x - 4, pr.y - 38, 8, 14, '#fff0b0'); ctx.restore();
      } else {
        ell(ctx, pr.x, pr.y, 8, 8, 'rgba(180,240,110,0.4)'); ell(ctx, pr.x, pr.y, 6, 6, '#b8e86a'); ell(ctx, pr.x - 2, pr.y - 2, 2.5, 2.5, '#f4ffd0'); P(ctx, pr.x + 2, pr.y + 2, 2, 2, '#6fa83a');
      }
    }
    drawEffects(ctx, t);
    // popups
    for (const pp of G.popups) {
      const k = pp.t / pp.life;
      ctx.globalAlpha = k < 0.7 ? 1 : (1 - (k - 0.7) / 0.3);
      outlineText(ctx, pp.text, pp.x, pp.y, pp.color, pp.big ? 15 : 11);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    // foreground layer (screen space)
    A.drawForeground(ctx, theme, G.cam.x, G.cam.y, t, G.mw, G.mh);
    // screen flash
    if (G.flash > 0.01) { ctx.globalAlpha = G.flash; ctx.fillStyle = G.flashColor; ctx.fillRect(0, 0, 640, 360); ctx.globalAlpha = 1; }
    // low HP vignette
    if (G.S && G.S.hp / G.calcStats().maxHp < 0.3 && !G.p.dead) {
      const g = ctx.createRadialGradient(320, 180, 180, 320, 180, 420);
      g.addColorStop(0, 'rgba(200,30,20,0)'); g.addColorStop(1, `rgba(200,30,20,${0.25 + 0.12 * Math.sin(t / 200)})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 360);
    }
    // fade for title/menus handled in DOM
  };
})();
