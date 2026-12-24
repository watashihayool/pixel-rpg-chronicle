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
  function shadow(x, cx, cy, w) { x.fillStyle = 'rgba(28,18,8,0.24)'; x.beginPath(); x.ellipse(cx, cy, w, Math.max(3, w * 0.3), 0, 0, Math.PI * 2); x.fill(); }
  function outlineText(x, text, px, py, color, size, align) {
    const s = size || 9;
    x.font = `bold ${s}px "Malgun Gothic","Apple SD Gothic Neo",sans-serif`;
    x.textAlign = align || 'center'; x.lineWidth = s >= 13 ? 3 : 2; x.lineJoin = 'round'; x.strokeStyle = 'rgba(34,20,8,0.88)';
    x.strokeText(text, Math.round(px), Math.round(py)); x.fillStyle = color || '#fff'; x.fillText(text, Math.round(px), Math.round(py));
    x.textAlign = 'left';
  }

  // ---------------- props ----------------
  function drawProp(x, pr, t) {
    const bx = pr.x * T, by = pr.y * T;
    switch (pr.type) {
      case 'house': {
        const W = pr.w * T, Hh = (pr.h - 1) * T + 16;
        const x0 = bx, y0 = by - Hh;
        const roofH = Math.round(Hh * 0.42), wallY = y0 + roofH, wallH = Hh - roofH;
        const roofL = A.shade(pr.roof, 0.16), roofD = A.shade(pr.roof, -0.22);
        // contact shadow
        ell(x, bx + W / 2, by - 1, W * 0.52, 5, 'rgba(28,18,8,0.20)');
        // wall
        P(x, x0 + 4, wallY, W - 8, wallH, pr.wall);
        P(x, x0 + 4, wallY, 4, wallH, A.shade(pr.wall, -0.14));
        P(x, x0 + W - 8, wallY, 4, wallH, A.shade(pr.wall, -0.10));
        P(x, x0 + 4, wallY, W - 8, 3, A.shade(pr.wall, 0.22));
        P(x, x0 + 4, wallY + Math.round(wallH * 0.56), W - 8, 2, A.shade(pr.wall, -0.12));
        P(x, x0 + 4, by - 5, W - 8, 5, A.shade(pr.wall, -0.20));
        // corner posts
        P(x, x0 + 4, wallY, 3, wallH, A.shade(pr.wall, -0.24)); P(x, x0 + W - 7, wallY, 3, wallH, A.shade(pr.wall, -0.24));
        // roof
        P(x, x0 + 14, y0, W - 28, Math.round(roofH * 0.30), roofL);
        P(x, x0 + 7, y0 + Math.round(roofH * 0.28), W - 14, Math.round(roofH * 0.30), pr.roof);
        P(x, x0, y0 + Math.round(roofH * 0.56), W, Math.round(roofH * 0.42), A.shade(pr.roof, -0.08));
        P(x, x0 + 14, y0, W - 28, 3, A.shade(pr.roof, 0.36));
        // shingle rows
        for (let r = 0; r < 3; r++) {
          const ry = y0 + Math.round(roofH * (0.34 + r * 0.19)), inset = 6 - r * 2;
          for (let i = inset + 6; i < W - inset - 8; i += 12) P(x, x0 + i, ry, 5, 2, roofD);
        }
        // eave
        P(x, x0 - 2, wallY + 1, W + 4, 4, A.shade(pr.roof, -0.34));
        P(x, x0 - 2, wallY - 1, W + 4, 2, A.shade(pr.roof, 0.26));
        // door
        const dx = Math.round(x0 + W / 2 - 12), dy = by - 36;
        P(x, dx - 2, dy - 2, 28, 38, A.shade('#8a5a34', -0.28));
        P(x, dx, dy, 24, 36, '#a8703c'); P(x, dx, dy, 24, 3, '#c08a4c');
        P(x, dx + 11, dy + 3, 2, 33, '#8a5a34');
        P(x, dx + 3, dy + 5, 7, 12, '#96633a'); P(x, dx + 14, dy + 5, 7, 12, '#96633a');
        P(x, dx + 17, dy + 19, 3, 3, '#ffd76a');
        P(x, dx - 4, by - 3, 32, 3, '#c9b48c');
        // windows + shutters
        [-1, 1].forEach((sgn) => {
          const wx = Math.round(x0 + W / 2 + sgn * (W * 0.31) - 11), wy = wallY + 11;
          P(x, wx - 2, wy - 2, 26, 24, A.shade('#7a5a3a', -0.2));
          P(x, wx, wy, 22, 20, '#7a5a3a');
          P(x, wx + 2, wy + 2, 18, 16, '#bfe4f8');
          P(x, wx + 2, wy + 2, 18, 5, '#e2f4ff');
          P(x, wx + 2, wy + 14, 18, 4, '#9cc8e4');
          P(x, wx + 10, wy + 2, 2, 16, '#7a5a3a'); P(x, wx + 2, wy + 9, 18, 2, '#7a5a3a');
          P(x, wx - 2, wy + 20, 26, 4, '#8a5a34'); P(x, wx - 2, wy + 20, 26, 1, '#b88650');
          P(x, wx - 6, wy, 4, 20, A.shade(pr.roof, -0.16)); P(x, wx + 22, wy, 4, 20, A.shade(pr.roof, -0.16));
        });
        // kind signboard
        if (pr.kind === 'shop_weapon' || pr.kind === 'shop_armor' || pr.kind === 'smith' || pr.kind === 'guild' || pr.kind === 'apothecary') {
          const sx = Math.round(x0 + W / 2), sy = wallY + 3;
          P(x, sx - 17, sy - 2, 34, 24, '#5a3c20');
          P(x, sx - 15, sy, 30, 20, '#f6e7c1'); P(x, sx - 15, sy, 30, 2, '#fff8e0'); P(x, sx - 15, sy + 18, 30, 2, '#d8bc86');
          if (pr.kind === 'shop_weapon') { for (let i = 0; i < 9; i++) P(x, sx - 8 + i, sy + 12 - i, 4, 4, i % 3 === 2 ? '#ffffff' : '#c8d4e4'); P(x, sx - 10, sy + 13, 4, 4, '#c8a04a'); }
          else if (pr.kind === 'shop_armor') { P(x, sx - 7, sy + 3, 14, 13, '#6a94c8'); P(x, sx - 5, sy + 5, 10, 9, '#d8ecff'); P(x, sx - 2, sy + 6, 4, 7, '#e0b84a'); }
          else if (pr.kind === 'smith') { P(x, sx - 9, sy + 9, 18, 5, '#8a9098'); P(x, sx - 4, sy + 4, 8, 6, '#6a7078'); P(x, sx - 2, sy + 14, 4, 4, '#5a6068'); P(x, sx + 8, sy + 6, 4, 4, '#ffb04a'); }
          else if (pr.kind === 'apothecary') { P(x, sx - 3, sy + 3, 6, 3, '#8a5a34'); P(x, sx - 7, sy + 6, 14, 11, '#6a4a9a'); P(x, sx - 5, sy + 8, 10, 7, '#7fd07a'); P(x, sx - 2, sy + 9, 4, 2, '#d8ffd0'); P(x, sx + 6, sy + 2, 3, 3, '#c8a0ff'); }
          else { P(x, sx - 2, sy + 3, 4, 14, '#e8c04a'); P(x, sx - 8, sy + 6, 16, 4, '#e8c04a'); P(x, sx - 5, sy + 11, 10, 6, '#d85a4a'); }
        }
        // chimney (smith / apothecary)
        if (pr.kind === 'smith' || pr.kind === 'apothecary') {
          P(x, x0 + W - 30, y0 - 16, 16, 30, '#7a7a86'); P(x, x0 + W - 30, y0 - 16, 4, 30, '#9a9aa6'); P(x, x0 + W - 34, y0 - 20, 24, 6, '#8e8e9c');
          for (let i = 0; i < 4; i++) { const sy = y0 - 28 - i * 9 - ((t / 26 + i * 7) % 9); const al = Math.max(0, 0.42 - i * 0.09); ctx_rgba(x, x0 + W - 22 + Math.sin(t / 340 + i * 1.4) * 4, sy, 8 - i, 8 - i, `rgba(238,236,244,${al})`); }
        }
        break;
      }
      case 'tree': {
        const s = pr.s || 1, cx = bx + 16, sw = Math.sin(t / 1100 + pr.x) * 1.6 * s;
        ell(x, cx, by - 1, 22 * s, 5 * s, 'rgba(28,18,8,0.20)');
        P(x, cx - 4 * s, by - 42 * s, 8 * s, 42 * s, '#7a5230');
        P(x, cx - 4 * s, by - 42 * s, 3 * s, 42 * s, '#9a6c40');
        P(x, cx + 1.5 * s, by - 42 * s, 2.5 * s, 42 * s, '#5c3d20');
        P(x, cx - 7 * s, by - 5 * s, 5 * s, 5 * s, '#6a4628'); P(x, cx + 2 * s, by - 5 * s, 5 * s, 5 * s, '#5c3d20');
        ell(x, cx + 2 + sw, by - 58 * s, 27 * s, 21 * s, '#3a7f3f');
        ell(x, cx - 4 + sw, by - 66 * s, 22 * s, 17 * s, '#4a9548');
        ell(x, cx + 10 + sw, by - 62 * s, 17 * s, 14 * s, '#3d823d');
        ell(x, cx - 8 + sw, by - 74 * s, 15 * s, 12 * s, '#5fae54');
        ell(x, cx + 4 + sw, by - 80 * s, 16 * s, 11 * s, '#73c162');
        ell(x, cx - 2 + sw, by - 85 * s, 10 * s, 6 * s, '#96d87c');
        if (s > 0.8) { P(x, cx - 14 + sw, by - 70 * s, 4, 3, '#8ccd70'); P(x, cx + 8 + sw, by - 80 * s, 4, 3, '#8ccd70'); P(x, cx + 16 + sw, by - 64 * s, 3, 3, '#2f6c38'); }
        break;
      }
      case 'bigmushroom': {
        const s = pr.s || 1, c = pr.c || '#e85a4a';
        ell(x, bx + 16, by - 1, 22 * s, 5, 'rgba(28,18,8,0.18)');
        P(x, bx + 11, by - 34 * s, 10 * s, 34 * s, '#e8d4ac'); P(x, bx + 11, by - 34 * s, 3 * s, 34 * s, '#fff0d2'); P(x, bx + 18, by - 34 * s, 3 * s, 34 * s, '#c8b088');
        ell(x, bx + 16, by - 40 * s, 28 * s, 16 * s, A.shade(c, -0.24));
        ell(x, bx + 16, by - 41 * s, 26 * s, 14.5 * s, c);
        ell(x, bx + 14, by - 45 * s, 20 * s, 10 * s, A.shade(c, 0.2));
        ell(x, bx + 6, by - 50 * s, 10 * s, 5 * s, A.shade(c, 0.42));
        P(x, bx - 10 * s, by - 36 * s, 52 * s, 3, A.shade(c, -0.36));
        P(x, bx + 2, by - 46 * s, 7, 5, '#fff0d8'); P(x, bx + 20, by - 52 * s, 9, 6, '#fff0d8'); P(x, bx + 27, by - 40 * s, 6, 4, '#fff0d8'); P(x, bx + 8, by - 38 * s, 5, 4, '#fff0d8');
        break;
      }
      case 'bigtree': {
        // giant ancient tree for boss nest backdrop
        ell(x, bx + 16, by - 4, 120, 16, 'rgba(28,16,8,0.22)');
        P(x, bx - 36, by - 330, 104, 330, '#5a3a22'); P(x, bx - 36, by - 330, 30, 330, '#77502f'); P(x, bx + 42, by - 330, 26, 330, '#42291a');
        for (let i = 0; i < 8; i++) P(x, bx - 24 + (i % 3) * 30, by - 300 + i * 34, 26, 5, '#3c2414');
        for (let i = 0; i < 5; i++) P(x, bx - 30 + (i % 2) * 46, by - 280 + i * 52, 4, 30, '#8a5e38');
        ell(x, bx + 16, by - 8, 92, 22, '#5a3a22'); ell(x, bx - 52, by - 4, 40, 14, '#6a4428'); ell(x, bx + 78, by - 4, 44, 14, '#6a4428');
        ell(x, bx + 16, by - 330, 130, 80, '#b95f26'); ell(x, bx - 60, by - 350, 70, 50, '#c96c2c'); ell(x, bx + 96, by - 348, 74, 52, '#d9772f'); ell(x, bx + 16, by - 372, 80, 44, '#e8923c');
        ell(x, bx - 40, by - 386, 44, 24, '#f2aa50'); ell(x, bx + 68, by - 380, 40, 22, '#f2aa50');
        for (let i = 0; i < 14; i++) P(x, bx - 100 + (i * 37) % 220, by - 400 + (i * 23) % 60, 8, 6, i % 3 ? '#f8c06a' : '#c9682c');
        break;
      }
      case 'well': {
        ell(x, bx, by - 1, 24, 6, 'rgba(28,18,8,0.20)');
        P(x, bx - 18, by - 20, 36, 20, '#a8a090'); P(x, bx - 18, by - 20, 36, 4, '#c8c0b0'); P(x, bx - 18, by - 5, 36, 5, '#8a8272');
        for (let i = 0; i < 4; i++) P(x, bx - 14 + i * 9, by - 16, 1, 10, '#8a8272');
        P(x, bx - 15, by - 15, 30, 9, '#3f79c0'); P(x, bx - 12, by - 13, 10, 2, '#8fcfff');
        P(x, bx - 22, by - 52, 4, 34, '#8a5a34'); P(x, bx + 18, by - 52, 4, 34, '#6e4628');
        P(x, bx - 28, by - 62, 56, 8, '#d86a4a'); P(x, bx - 26, by - 68, 52, 8, '#b84a3a'); P(x, bx - 20, by - 70, 18, 4, '#f08a6a'); P(x, bx - 28, by - 56, 56, 2, '#9a3a2e');
        P(x, bx - 2, by - 48, 2, 20, '#6a4424'); P(x, bx - 7, by - 32, 12, 10, '#8a5a34'); P(x, bx - 5, by - 30, 8, 6, '#b07a48');
        break;
      }
      case 'sign': {
        ell(x, bx + 14, by - 1, 18, 4, 'rgba(28,18,8,0.18)');
        P(x, bx + 12, by - 26, 4, 26, '#8a5a34'); P(x, bx + 12, by - 26, 1, 26, '#b07a48');
        P(x, bx - 13, by - 45, 54, 22, '#6e4628'); P(x, bx - 11, by - 43, 50, 18, '#f0d8a8'); P(x, bx - 11, by - 43, 50, 2, '#fff0cc');
        P(x, bx - 13, by - 45, 54, 3, '#a0703c');
        outlineText(x, pr.text || '', bx + 14, by - 31, '#5a3a1c', 8);
        break;
      }
      case 'bench': {
        ell(x, bx + 14, by - 1, 22, 4, 'rgba(28,18,8,0.18)');
        P(x, bx - 8, by - 14, 44, 6, '#a8743c'); P(x, bx - 8, by - 14, 44, 2, '#c8944c'); P(x, bx - 8, by - 9, 44, 1, '#7a4e28');
        P(x, bx - 8, by - 24, 44, 5, '#b98246'); P(x, bx - 8, by - 24, 44, 2, '#d8a25a');
        P(x, bx - 4, by - 8, 5, 8, '#5e3f22'); P(x, bx + 28, by - 8, 5, 8, '#5e3f22');
        break;
      }
      case 'bush': {
        ell(x, bx + 10, by - 11, 18, 11, '#3a7f3f'); ell(x, bx + 6, by - 14, 12, 8, '#4f9c4c'); ell(x, bx + 18, by - 12, 10, 7, '#67b45c'); ell(x, bx + 8, by - 17, 7, 4, '#86cc70');
        P(x, bx + 2, by - 15, 3, 3, '#ffe07a'); P(x, bx + 14, by - 13, 3, 3, '#ff9ab0');
        break;
      }
      case 'flowers': {
        const cols = ['#ff9cbc', '#ffe27a', '#ffffff', '#ffb07a'];
        for (let i = 0; i < 4; i++) {
          const fx = bx + 5 + i * 7, sway = Math.sin(t / 700 + i + pr.x) * 1.2, fh = 7 + (i % 3) * 2;
          P(x, fx + sway * 0.4, by - fh, 1, fh, '#3f8236'); P(x, fx - 1 + sway, by - fh - 3, 4, 3, cols[i % 4]); P(x, fx + 0.5 + sway, by - fh - 2, 1, 1, '#fff0a0');
        }
        break;
      }
      case 'lamp': {
        ell(x, bx + 8, by - 1, 10, 3, 'rgba(28,18,8,0.18)');
        P(x, bx + 7, by - 46, 3, 46, '#5a4a3a'); P(x, bx + 7, by - 46, 1, 46, '#7c6a54');
        P(x, bx + 3, by - 50, 11, 5, '#44382c'); P(x, bx + 5, by - 45, 7, 2, '#6a5a44');
        const glow = 0.2 + 0.06 * Math.sin(t / 500 + pr.x);
        ell(x, bx + 8, by - 55, 15, 14, `rgba(255,226,130,${glow})`);
        P(x, bx + 3, by - 56, 10, 10, '#ffe07a'); P(x, bx + 5, by - 54, 6, 6, '#fff6c8');
        P(x, bx + 2, by - 58, 12, 3, '#6a5a44');
        break;
      }
      case 'windmill': {
        const s = pr.s || 1;
        ell(x, bx + 8 * s, by - 1, 30 * s, 6 * s, 'rgba(28,18,8,0.20)');
        P(x, bx - 10 * s, by - 70 * s, 36 * s, 70 * s, '#e8d8b8'); P(x, bx - 10 * s, by - 70 * s, 10 * s, 70 * s, '#f6ecd0'); P(x, bx + 16 * s, by - 70 * s, 10 * s, 70 * s, '#c8b490');
        ell(x, bx + 8 * s, by - 74 * s, 22 * s, 12 * s, '#a85e34'); ell(x, bx + 4 * s, by - 78 * s, 14 * s, 7 * s, '#c8764a');
        P(x, bx + 2 * s, by - 36 * s, 12 * s, 20 * s, '#8a5a34'); P(x, bx + 6 * s, by - 50 * s, 8 * s, 8 * s, '#bfe8ff'); P(x, bx + 6 * s, by - 50 * s, 8 * s, 2, '#e8f8ff');
        for (let k = 0; k < 4; k++) {
          const a = t / 1600 + k * Math.PI / 2, cx = bx + 8 * s, cy = by - 78 * s;
          x.save(); x.translate(cx, cy); x.rotate(a);
          P(x, 0, -4, 42 * s, 8, '#f0e0c0'); P(x, 4, -3, 34 * s, 2, '#c8b490'); P(x, 30 * s, -4, 8 * s, 8, '#a85e34'); P(x, 0, 2, 42 * s, 2, '#a8906a');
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
    ell(ctx, px, py - 2, 22, 6, 'rgba(20,12,6,0.22)');
    // stone arch pillars
    P(ctx, px - 23, py - 58, 9, 58, '#b8ad98'); P(ctx, px - 23, py - 58, 3, 58, '#d6ccb8'); P(ctx, px - 17, py - 58, 3, 58, '#94896f');
    P(ctx, px + 14, py - 58, 9, 58, '#a89d88'); P(ctx, px + 14, py - 58, 3, 58, '#c6bca8'); P(ctx, px + 20, py - 58, 3, 58, '#857b64');
    // arch cap
    P(ctx, px - 25, py - 66, 50, 10, '#c9bfa9'); P(ctx, px - 25, py - 66, 50, 3, '#e4dcc8'); P(ctx, px - 25, py - 58, 50, 2, '#958b73');
    P(ctx, px - 9, py - 71, 18, 5, '#d6ccb8'); P(ctx, px - 9, py - 71, 18, 2, '#efe7d2');
    // moss
    P(ctx, px - 22, py - 67, 8, 3, '#7fae5a'); P(ctx, px + 13, py - 68, 7, 3, '#6c9c44');
    // swirl
    const pulse = 0.78 + 0.18 * Math.sin(t / 320);
    ctx.save();
    ctx.globalAlpha = 0.9; ell(ctx, px, py - 30, 14.5, 25, col);
    ctx.globalAlpha = 0.9; ell(ctx, px, py - 30, 10 * pulse, 18 * pulse, A.shade(col, 0.5));
    ell(ctx, px, py - 31, 5, 10, '#ffffff');
    for (let i = 0; i < 4; i++) { const a = t / 480 + i * 1.57; P(ctx, px + Math.cos(a) * 8, py - 30 + Math.sin(a) * 14, 2, 2, '#ffffff'); }
    ctx.restore();
    outlineText(ctx, pt.label || '이동', px, py - 79, '#fff6dc', 8);
    // 추적 퀘스트 목표가 다른 맵이면 이 포탈로 가라는 안내 화살표
    if (G.S) {
      const tid = G.trackedQuestId();
      if (tid) {
        const gd = G.questGuide(tid);
        if (gd && gd.map && gd.map !== G.mapId) {
          const route = G.portalTowards(gd.map);
          if (route === pt) {
            const bounce = Math.sin(t / 260) * 2.5;
            const ay = py - 92 + bounce;
            ell(ctx, px, ay, 9, 9, 'rgba(30, 20, 8, .82)');
            ell(ctx, px, ay, 7.5, 7.5, '#ffd85a');
            ell(ctx, px - 1.5, ay - 1.5, 4, 4, '#fff3b0');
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
    ell(ctx, cx, cy - 1, 16, 4, 'rgba(28,18,8,0.22)');
    if (c.opened) {
      P(ctx, cx - 14, cy - 15, 28, 13, '#6e4624'); P(ctx, cx - 12, cy - 13, 24, 9, '#4a2f18'); P(ctx, cx - 14, cy - 24, 28, 8, '#86562e'); P(ctx, cx - 14, cy - 24, 28, 2, '#a8703c');
      P(ctx, cx - 14, cy - 9, 28, 2, '#c89a4a');
    } else {
      P(ctx, cx - 14, cy - 17, 28, 15, '#9e6230'); P(ctx, cx - 14, cy - 26, 28, 10, '#bd7e3e');
      P(ctx, cx - 14, cy - 26, 28, 3, '#dc9e58'); P(ctx, cx - 14, cy - 17, 28, 2, '#6e4624');
      P(ctx, cx - 14, cy - 13, 28, 2, '#6e4624'); P(ctx, cx - 14, cy - 23, 28, 2, '#6e4624');
      P(ctx, cx - 11, cy - 26, 2, 24, '#dc9e58'); P(ctx, cx + 9, cy - 26, 2, 24, '#8a5a2c');
      P(ctx, cx - 3, cy - 16, 6, 7, '#ffd76a'); P(ctx, cx - 1, cy - 14, 2, 3, '#8a6a10');
      const sp = (t / 500) % 1.8;
      if (sp < 0.4) { P(ctx, cx + 8, cy - 31, 3, 3, '#fff6c8'); P(ctx, cx + 9, cy - 34, 1, 9, '#fff6c8'); P(ctx, cx + 5, cy - 30, 9, 1, '#fff6c8'); }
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
        // 이름표 (얇은 어두운 칩 위에)
        ctx.font = 'bold 8px "Malgun Gothic","Apple SD Gothic Neo",sans-serif';
        const tw = ctx.measureText(n.name).width;
        ctx.fillStyle = 'rgba(24, 18, 12, .62)'; ctx.beginPath(); ctx.roundRect(nx - tw / 2 - 5, ny - 79, tw + 10, 12, 6); ctx.fill();
        ctx.textAlign = 'center'; ctx.fillStyle = '#fff6e2'; ctx.fillText(n.name, nx, ny - 70); ctx.textAlign = 'left';
        // 퀘스트 상태 마커: 수락 가능 ! / 완료 ? / 진행 ...
        let mark = null;
        for (const qid in AK.QUESTS) { const q = AK.QUESTS[qid]; if (q.type === 'deliver' && q.target === n.id && G.questComplete(qid)) { mark = '?'; break; } }
        if (mark !== '?') for (const qid of n.quests || []) {
          const st = G.questState(qid);
          if (st === 'active' && G.questComplete(qid)) { mark = '?'; break; }
          if (st === 'available') mark = mark || '!';
        }
        if (mark === '!') {
          const by = ny - 97 + Math.abs(Math.sin(t / 280)) * 4;
          ell(ctx, nx, by + 1.5, 10.5, 10.5, 'rgba(30, 18, 6, .55)');
          ell(ctx, nx, by, 10, 10, '#c9861a'); ell(ctx, nx, by, 8.6, 8.6, '#ffd84a'); ell(ctx, nx - 2.5, by - 2.5, 4.5, 4.5, '#fff2ae');
          outlineText(ctx, '!', nx, by + 4.5, '#5c3408', 13);
        } else if (mark === '?') {
          const by = ny - 97 + Math.sin(t / 360) * 1.5;
          const sp = 0.5 + 0.5 * Math.sin(t / 180);
          ell(ctx, nx, by + 1.5, 11, 11, 'rgba(40, 22, 4, .55)');
          ell(ctx, nx, by, 10.5, 10.5, '#b8781a'); ell(ctx, nx, by, 9, 9, '#ffe07a'); ell(ctx, nx - 2.5, by - 2.5, 4.5, 4.5, '#fff6c8');
          outlineText(ctx, '?', nx, by + 4.5, '#5c3408', 13);
          // 반짝임
          for (let k = 0; k < 2; k++) { const a = t / 500 + k * 2.4, r = 12 + sp * 2; P(ctx, nx + Math.cos(a) * r, by + Math.sin(a) * r, 2, 2, '#fff8d0'); }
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
            const bx = pl.facing > 0 ? hx2 : hx2 - tw - 12;
            ctx.fillStyle = 'rgba(38, 22, 10, .82)'; ctx.beginPath(); ctx.roundRect(bx, hy - 11, tw + 12, 14, 7); ctx.fill();
            ctx.fillStyle = '#fbf1d8'; ctx.beginPath(); ctx.roundRect(bx + 1.5, hy - 9.5, tw + 9, 11, 6); ctx.fill();
            outlineText(ctx, hint, bx + tw / 2 + 6, hy + 0.5, '#5c3612', 8);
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
