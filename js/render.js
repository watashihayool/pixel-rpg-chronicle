// ============================================================
//  모험왕국 v2.1 — 월드 렌더러 (부드러운 벡터 일러스트)
//  고해상도 캔버스(1280×720 = 640×360 × 2) + 안티에일리어싱
// ============================================================
(function () {
  const AK = window.AK;
  const A = AK.Art, G = AK.G, U = A.U;
  const T = 32, VIEW_W = 640, VIEW_H = 360;
  const R = AK.Render = {};
  const OL = '#3b2a1e';

  function hash(x, y) { return (((x * 73856093) ^ (y * 19349663)) >>> 0); }
  function shadow(x, cx, cy, w) {
    const rx = w, ry = Math.max(3.5, w * 0.3);
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, rx);
    g.addColorStop(0, 'rgba(28,18,8,0.32)'); g.addColorStop(0.65, 'rgba(28,18,8,0.16)'); g.addColorStop(1, 'rgba(28,18,8,0)');
    x.save(); x.translate(cx, cy); x.scale(1, ry / rx); x.translate(-cx, -cy);
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, rx, 0, Math.PI * 2); x.fill(); x.restore();
  }
  function outlineText(x, text, px, py, color, size, align) {
    const s = size || 9;
    x.font = `800 ${s}px "Pretendard","Noto Sans CJK KR","Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif`;
    x.textAlign = align || 'center'; x.lineWidth = Math.max(2.4, s * 0.34); x.lineJoin = 'round'; x.strokeStyle = 'rgba(34,24,14,0.88)';
    x.strokeText(text, Math.round(px), Math.round(py)); x.fillStyle = color || '#fff'; x.fillText(text, Math.round(px), Math.round(py));
    x.textAlign = 'left';
  }
  function pill(x, cx, cy, w, h, fill, stroke) {
    U.rr(x, cx - w / 2, cy - h / 2, w, h, h / 2);
    if (fill) { x.fillStyle = fill; x.fill(); }
    if (stroke) { x.strokeStyle = stroke; x.lineWidth = 1; x.stroke(); }
  }

  // ============================================================
  //  PROPS (부드러운 벡터 일러스트)
  // ============================================================
  function drawProp(x, pr, t) {
    const bx = pr.x * T, by = pr.y * T;
    const TH = A.THEMES[G.map.theme] || A.THEMES.village;
    const oli = TH.outline || OL;
    switch (pr.type) {
      case 'house': {
        const W = pr.w * T, Hh = (pr.h - 1) * T + 16;
        const x0 = bx, y0 = by - Hh;
        const roofH = Math.round(Hh * 0.42), wallY = y0 + roofH, wallH = Hh - roofH;
        const cx = bx + W / 2;
        shadow(x, cx, by - 1, W * 0.55);
        // --- wall ---
        U.rr(x, x0 + 4, wallY, W - 8, wallH, 5);
        x.fillStyle = U.lingrad(x, x0, wallY, x0 + W, by, [[0, A.shade(pr.wall, 0.16)], [0.45, pr.wall], [1, A.shade(pr.wall, -0.14)]]);
        x.fill(); U.stroke(x, oli, 2.2);
        // wall top highlight & base shadow
        x.fillStyle = 'rgba(255,255,255,.28)'; U.rr(x, x0 + 7, wallY + 3, W - 14, 3, 1.5); x.fill();
        x.fillStyle = 'rgba(80,50,24,.14)'; U.rr(x, x0 + 6, by - 8, W - 12, 6, 2); x.fill();
        // --- roof (rounded) ---
        const eaveY = wallY + 3;
        x.beginPath();
        x.moveTo(x0 - 6, eaveY - 2);
        x.quadraticCurveTo(x0 + W * 0.12, y0 + roofH * 0.3, x0 + W * 0.17, y0 + 5);
        x.quadraticCurveTo(cx, y0 - 5, x0 + W * 0.83, y0 + 5);
        x.quadraticCurveTo(x0 + W * 0.88, y0 + roofH * 0.3, x0 + W + 6, eaveY - 2);
        x.quadraticCurveTo(cx, eaveY + 5, x0 - 6, eaveY - 2);
        x.closePath();
        x.fillStyle = U.lingrad(x, 0, y0 - 4, 0, eaveY + 4, [[0, A.shade(pr.roof, 0.28)], [0.45, pr.roof], [1, A.shade(pr.roof, -0.2)]]);
        x.fill(); U.stroke(x, oli, 2.4);
        // roof sheen + tile arcs
        x.save(); x.clip();
        U.ell(x, cx - W * 0.2, y0 + roofH * 0.28, W * 0.26, 5, -0.25); x.fillStyle = 'rgba(255,255,255,.22)'; x.fill();
        x.strokeStyle = 'rgba(60,30,14,.18)'; x.lineWidth = 1.6;
        for (let r = 1; r <= 2; r++) { x.beginPath(); x.moveTo(x0 + 4, y0 + roofH * (0.42 + r * 0.2)); x.quadraticCurveTo(cx, y0 + roofH * (0.52 + r * 0.2), x0 + W - 4, y0 + roofH * (0.42 + r * 0.2)); x.stroke(); }
        x.fillStyle = 'rgba(50,24,10,.18)'; x.fillRect(x0 - 8, eaveY - 5, W + 16, 6);
        x.restore();
        // --- door (arched) ---
        const dx = cx - 12, dy = by - 34;
        U.rr(x, dx - 3, dy - 3, 30, 37, 11); x.fillStyle = A.shade('#8a5a34', -0.26); x.fill(); U.stroke(x, oli, 2);
        U.rr(x, dx, dy, 24, 34, 9);
        x.fillStyle = U.lingrad(x, dx, dy, dx + 24, by, [[0, '#c99258'], [0.5, '#a8703c'], [1, '#84552c']]); x.fill(); U.stroke(x, oli, 1.8);
        U.ell(x, dx + 18, dy + 18, 2, 2); x.fillStyle = '#ffe08a'; x.fill();
        x.fillStyle = 'rgba(255,255,255,.2)'; U.rr(x, dx + 3, dy + 4, 3, 22, 1.5); x.fill();
        // step
        U.rr(x, dx - 6, by - 4, 36, 5, 2.5); x.fillStyle = '#d8c6a4'; x.fill(); U.stroke(x, oli, 1.6);
        // --- windows ---
        [-1, 1].forEach((sgn) => {
          const wx = Math.round(cx + sgn * (W * 0.31) - 12), wy = wallY + 12;
          U.rr(x, wx - 3, wy - 3, 30, 27, 6); x.fillStyle = '#fff7e6'; x.fill(); U.stroke(x, oli, 2);
          U.rr(x, wx, wy, 24, 21, 4); x.fillStyle = U.lingrad(x, wx, wy, wx + 24, wy + 21, [[0, '#dff4ff'], [0.55, '#a8daf4'], [1, '#7bbce4']]); x.fill();
          // reflection
          x.save(); U.rr(x, wx, wy, 24, 21, 4); x.clip(); x.fillStyle = 'rgba(255,255,255,.5)';
          x.beginPath(); x.moveTo(wx + 2, wy + 12); x.lineTo(wx + 13, wy); x.lineTo(wx + 19, wy); x.lineTo(wx + 2, wy + 18); x.closePath(); x.fill(); x.restore();
          // cross bars
          x.fillStyle = '#fff7e6'; x.fillRect(wx + 10.5, wy, 3, 21); x.fillRect(wx, wy + 9, 24, 3);
          U.rr(x, wx, wy, 24, 21, 4); U.stroke(x, oli, 1.6);
          // sill + flower box
          U.rr(x, wx - 5, wy + 22, 34, 6, 3); x.fillStyle = '#c99a62'; x.fill(); U.stroke(x, oli, 1.8);
          for (let k = 0; k < 3; k++) { const fx = wx + 4 + k * 8, col = k % 2 ? '#ff9bb8' : '#ffe07a'; U.ell(x, fx, wy + 21, 3, 2.4); x.fillStyle = '#5fae4e'; x.fill(); U.ell(x, fx, wy + 19.5, 2.2, 2.2); x.fillStyle = col; x.fill(); }
        });
        // --- signboard ---
        if (pr.kind === 'shop_weapon' || pr.kind === 'shop_armor' || pr.kind === 'smith' || pr.kind === 'guild' || pr.kind === 'apothecary') {
          const sx = Math.round(cx), sy = wallY + 14;
          // hanging chains
          x.strokeStyle = '#8a6a48'; x.lineWidth = 1.4; x.beginPath(); x.moveTo(sx - 12, y0 + 16); x.lineTo(sx - 12, sy - 6); x.stroke(); x.beginPath(); x.moveTo(sx + 12, y0 + 16); x.lineTo(sx + 12, sy - 6); x.stroke();
          U.rr(x, sx - 18, sy - 6, 36, 24, 7);
          x.fillStyle = U.lingrad(x, 0, sy - 6, 0, sy + 18, [[0, '#fff8e8'], [1, '#f2dfba']]); x.fill(); U.stroke(x, oli, 2);
          U.rr(x, sx - 15, sy - 3, 30, 18, 4); U.stroke(x, 'rgba(214,170,100,.7)', 1.2);
          if (pr.kind === 'shop_weapon') { x.strokeStyle = '#b8c4d4'; x.lineWidth = 3; x.lineCap = 'round'; x.beginPath(); x.moveTo(sx - 8, sy + 10); x.lineTo(sx + 6, sy + 2); x.stroke(); x.strokeStyle = '#c8a04a'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(sx - 10, sy + 6); x.lineTo(sx - 4, sy + 12); x.stroke(); }
          else if (pr.kind === 'shop_armor') { U.ell(x, sx, sy + 6, 7, 8); x.fillStyle = '#6a9ee0'; x.fill(); U.stroke(x, oli, 1.4); U.ell(x, sx, sy + 6, 3, 4); x.fillStyle = '#e0b84a'; x.fill(); }
          else if (pr.kind === 'smith') { x.fillStyle = '#8a9098'; U.rr(x, sx - 9, sy + 5, 18, 5, 2); x.fill(); x.strokeStyle = '#7a5230'; x.lineWidth = 3; x.beginPath(); x.moveTo(sx, sy + 10); x.lineTo(sx, sy + 14); x.stroke(); U.rr(x, sx - 4, sy + 1, 8, 6, 2); x.fillStyle = '#aab2bc'; x.fill(); }
          else if (pr.kind === 'apothecary') { U.ell(x, sx, sy + 8, 6, 6); x.fillStyle = '#7fd07a'; x.fill(); U.stroke(x, oli, 1.4); U.rr(x, sx - 2, sy + 1, 4, 3, 1); x.fillStyle = '#8a5a34'; x.fill(); }
          else { x.fillStyle = '#e8c04a'; x.beginPath(); x.moveTo(sx, sy + 1); x.lineTo(sx + 7, sy + 8); x.lineTo(sx, sy + 15); x.lineTo(sx - 7, sy + 8); x.closePath(); x.fill(); U.stroke(x, oli, 1.2); }
        }
        // --- chimney + smoke ---
        if (pr.kind === 'smith' || pr.kind === 'apothecary') {
          U.rr(x, x0 + W - 34, y0 - 16, 30, 7, 3); x.fillStyle = '#9a9aa6'; x.fill(); U.stroke(x, oli, 1.8);
          U.rr(x, x0 + W - 30, y0 - 14, 15, 28, 3); x.fillStyle = U.lingrad(x, x0 + W - 30, 0, x0 + W - 15, 0, [[0, '#b2b2be'], [1, '#7c7c88']]); x.fill(); U.stroke(x, oli, 1.8);
          for (let i = 0; i < 3; i++) {
            const sy2 = y0 - 24 - i * 11 - ((t / 30 + i * 9) % 11);
            const r = 5 + i * 2.2;
            x.save(); x.globalAlpha = Math.max(0, 0.42 - i * 0.11);
            U.ell(x, x0 + W - 22 + Math.sin(t / 420 + i * 1.5) * 4, sy2, r, r * 0.85); x.fillStyle = '#f6f2ea'; x.fill(); x.restore();
          }
        }
        break;
      }
      case 'tree': {
        const s = pr.s || 1, cx = bx + 16, sw = Math.sin(t / 1300 + pr.x) * 1.4 * s;
        const g = x.createRadialGradient(cx, by, 2, cx, by, 24 * s);
        shadow(x, cx, by - 1, 20 * s);
        // trunk
        x.beginPath(); x.moveTo(cx - 5 * s, by); x.quadraticCurveTo(cx - 4 * s, by - 20 * s, cx - 4.5 * s, by - 40 * s);
        x.lineTo(cx + 4.5 * s, by - 40 * s); x.quadraticCurveTo(cx + 4 * s, by - 20 * s, cx + 5 * s, by); x.closePath();
        x.fillStyle = U.lingrad(x, cx - 5 * s, 0, cx + 5 * s, 0, [[0, TH.trunkL || '#a8784e'], [0.5, TH.trunk || '#8a5e3c'], [1, TH.trunkD || '#6b462c']]);
        x.fill(); U.stroke(x, oli, 2.2);
        // canopy blobs (dark -> light), each softly outlined
        const blobs = [
          [cx + 2 + sw, by - 53 * s, 24 * s, 19.5 * s, A.shade(TH.leaf, -0.12)],
          [cx - 8 + sw, by - 62 * s, 17 * s, 14 * s, TH.leaf],
          [cx + 10 + sw, by - 66 * s, 16 * s, 13 * s, A.shade(TH.leaf, 0.08)],
          [cx - 2 + sw, by - 74 * s, 14 * s, 11 * s, TH.leafL],
        ];
        for (const [bx2, by2, rx, ry, col] of blobs) { U.ell(x, bx2, by2, rx, ry); x.fillStyle = col; x.fill(); U.stroke(x, oli, 2.2); }
        // soft highlights
        U.ell(x, cx - 6 + sw, by - 78 * s, 7 * s, 4 * s, -0.4); x.fillStyle = 'rgba(255,255,255,.28)'; x.fill();
        U.ell(x, cx + 12 + sw, by - 70 * s, 5 * s, 3 * s, -0.4); x.fillStyle = 'rgba(255,255,255,.2)'; x.fill();
        break;
      }
      case 'bigmushroom': {
        const s = pr.s || 1, c = pr.c || '#e85a4a', cx = bx + 16;
        shadow(x, cx, by - 1, 20 * s);
        // stem
        x.beginPath(); x.moveTo(cx - 6 * s, by); x.quadraticCurveTo(cx - 8 * s, by - 18 * s, cx - 5.5 * s, by - 34 * s);
        x.lineTo(cx + 5.5 * s, by - 34 * s); x.quadraticCurveTo(cx + 8 * s, by - 18 * s, cx + 6 * s, by); x.closePath();
        x.fillStyle = U.lingrad(x, cx - 6 * s, 0, cx + 6 * s, 0, [[0, '#fff2d6'], [0.55, '#ecd8b2'], [1, '#cdb48c']]); x.fill(); U.stroke(x, oli, 2.2);
        // cap
        x.beginPath(); x.moveTo(cx - 28 * s, by - 34 * s);
        x.bezierCurveTo(cx - 30 * s, by - 52 * s, cx - 14 * s, by - 60 * s, cx, by - 60 * s);
        x.bezierCurveTo(cx + 14 * s, by - 60 * s, cx + 30 * s, by - 52 * s, cx + 28 * s, by - 34 * s);
        x.quadraticCurveTo(cx, by - 26 * s, cx - 28 * s, by - 34 * s); x.closePath();
        x.fillStyle = U.lingrad(x, 0, by - 60 * s, 0, by - 28 * s, [[0, A.shade(c, 0.34)], [0.5, c], [1, A.shade(c, -0.2)]]); x.fill(); U.stroke(x, oli, 2.4);
        U.ell(x, cx, by - 33 * s, 22 * s, 3.6 * s); x.fillStyle = '#fff0d0'; x.fill();
        // spots
        const spots = [[-13, -48, 5, 3.4, -0.3], [4, -53, 5.5, 4, 0], [15, -42, 4, 3, 0.2], [-4, -38, 3.4, 2.6, 0.1]];
        for (const [dx2, dy2, rx, ry, rot] of spots) { U.ell(x, cx + dx2 * s, by + dy2 * s, rx * s, ry * s, rot); x.fillStyle = '#fff5e2'; x.fill(); }
        U.ell(x, cx - 12 * s, by - 53 * s, 8 * s, 3 * s, -0.4); x.fillStyle = 'rgba(255,255,255,.4)'; x.fill();
        break;
      }
      case 'bigtree': {
        const cx = bx + 16;
        shadow(x, cx, by - 4, 110);
        // trunk
        x.beginPath(); x.moveTo(cx - 44, by); x.quadraticCurveTo(cx - 36, by - 120, cx - 36, by - 300);
        x.lineTo(cx + 36, by - 300); x.quadraticCurveTo(cx + 38, by - 120, cx + 48, by); x.closePath();
        x.fillStyle = U.lingrad(x, cx - 44, 0, cx + 48, 0, [[0, TH.trunkL || '#9c6e4e'], [0.4, TH.trunk || '#7c5236'], [1, TH.trunkD || '#5c3b26']]); x.fill(); U.stroke(x, oli, 3);
        // roots
        U.ell(x, cx - 52, by - 4, 40, 13); x.fillStyle = TH.trunk || '#7c5236'; x.fill(); U.stroke(x, oli, 2.6);
        U.ell(x, cx + 62, by - 4, 42, 13); x.fillStyle = TH.trunkD || '#5c3b26'; x.fill(); U.stroke(x, oli, 2.6);
        // bark grooves
        x.strokeStyle = 'rgba(60,34,16,.35)'; x.lineWidth = 3; x.lineCap = 'round';
        for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(cx - 20 + i * 22, by - 60 - i * 40); x.quadraticCurveTo(cx - 12 + i * 22, by - 90 - i * 40, cx - 20 + i * 22, by - 120 - i * 40); x.stroke(); }
        // autumn canopy blobs
        const blobs = [
          [cx - 70, by - 330, 62, 44, '#b45626'], [cx + 78, by - 328, 64, 44, '#b45626'],
          [cx, by - 338, 108, 66, '#c9682e'], [cx - 30, by - 368, 70, 42, '#e3843a'], [cx + 34, by - 372, 58, 34, '#f0a04a'], [cx - 12, by - 396, 36, 18, '#f8bd6a'],
        ];
        for (const [bx2, by2, rx, ry, col] of blobs) { U.ell(x, bx2, by2, rx, ry); x.fillStyle = col; x.fill(); U.stroke(x, oli, 3); }
        // hanging leaf clusters
        for (const [lx, ly, col] of [[-52, -282, '#e08a3c'], [40, -276, '#d9772f'], [-10, -268, '#f0a04a']]) {
          x.strokeStyle = '#6c4a2c'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx + lx, ly - 16); x.lineTo(cx + lx, ly); x.stroke();
          U.ell(x, cx + lx, ly + 4, 8, 6); x.fillStyle = col; x.fill(); U.stroke(x, oli, 2);
        }
        break;
      }
      case 'well': {
        shadow(x, bx, by - 1, 22);
        // roof
        U.rr(x, bx - 26, by - 72, 52, 9, 4); x.fillStyle = '#b9573c'; x.fill(); U.stroke(x, oli, 2.2);
        x.beginPath(); x.moveTo(bx - 30, by - 64); x.quadraticCurveTo(bx, by - 78, bx + 30, by - 64); x.lineTo(bx + 24, by - 58); x.lineTo(bx - 24, by - 58); x.closePath();
        x.fillStyle = U.lingrad(x, 0, by - 74, 0, by - 56, [[0, '#e07a56'], [1, '#c05d40']]); x.fill(); U.stroke(x, oli, 2.2);
        // posts
        U.rr(x, bx - 22, by - 58, 6, 40, 3); x.fillStyle = '#946a44'; x.fill(); U.stroke(x, oli, 2);
        U.rr(x, bx + 16, by - 58, 6, 40, 3); x.fillStyle = '#7e5836'; x.fill(); U.stroke(x, oli, 2);
        // stone ring
        U.rr(x, bx - 20, by - 24, 40, 23, 8); x.fillStyle = U.lingrad(x, bx - 20, by - 24, bx + 20, by, [[0, '#d2cab8'], [0.5, '#b0a894'], [1, '#8c8576']]); x.fill(); U.stroke(x, oli, 2.4);
        U.ell(x, bx, by - 21, 16, 5); x.fillStyle = '#4a86c0'; x.fill(); U.stroke(x, oli, 1.8);
        U.ell(x, bx - 5, by - 22, 6, 1.8); x.fillStyle = '#9bd4ff'; x.fill();
        // rope + bucket
        x.strokeStyle = '#8a6a48'; x.lineWidth = 2; x.beginPath(); x.moveTo(bx, by - 56); x.lineTo(bx, by - 36); x.stroke();
        U.rr(x, bx - 7, by - 38, 14, 11, 3); x.fillStyle = '#b07a48'; x.fill(); U.stroke(x, oli, 1.8);
        break;
      }
      case 'sign': {
        shadow(x, bx + 14, by - 1, 15);
        U.rr(x, bx + 12, by - 28, 4, 28, 2); x.fillStyle = '#8a5e3a'; x.fill(); U.stroke(x, oli, 1.8);
        U.rr(x, bx - 14, by - 46, 56, 24, 7); x.fillStyle = U.lingrad(x, 0, by - 46, 0, by - 22, [[0, '#fff8e6'], [1, '#efdcb4']]); x.fill(); U.stroke(x, oli, 2.2);
        U.rr(x, bx - 10, by - 42, 48, 16, 4); U.stroke(x, 'rgba(210,170,104,.6)', 1.2);
        x.font = '800 8px "Pretendard","Noto Sans CJK KR","Noto Sans KR","Malgun Gothic",sans-serif'; x.textAlign = 'center'; x.fillStyle = '#5a3a1c'; x.fillText(pr.text || '', bx + 14, by - 30); x.textAlign = 'left';
        break;
      }
      case 'bench': {
        shadow(x, bx + 14, by - 1, 20);
        U.rr(x, bx - 4, by - 9, 5, 9, 2); x.fillStyle = '#5e4024'; x.fill(); U.stroke(x, oli, 1.6);
        U.rr(x, bx + 27, by - 9, 5, 9, 2); x.fillStyle = '#5e4024'; x.fill(); U.stroke(x, oli, 1.6);
        U.rr(x, bx - 10, by - 26, 48, 7, 3.5); x.fillStyle = U.lingrad(x, 0, by - 26, 0, by - 19, [[0, '#d9a462'], [1, '#b07a42']]); x.fill(); U.stroke(x, oli, 1.8);
        U.rr(x, bx - 9, by - 15, 46, 7, 3.5); x.fillStyle = U.lingrad(x, 0, by - 15, 0, by - 8, [[0, '#d29b58'], [1, '#a8743c']]); x.fill(); U.stroke(x, oli, 1.8);
        break;
      }
      case 'bush': {
        const blobs = [[bx + 10, by - 10, 16, 10, A.shade(TH.leaf, -0.12)], [bx + 3, by - 13, 11, 8, TH.leaf], [bx + 17, by - 14, 10, 7, TH.leafL], [bx + 10, by - 18, 8, 5, A.shade(TH.leafL, 0.2)]];
        for (const [cx2, cy2, rx, ry, col] of blobs) { U.ell(x, cx2, cy2, rx, ry); x.fillStyle = col; x.fill(); U.stroke(x, oli, 2); }
        // little flowers/berries
        U.ell(x, bx + 4, by - 15, 2, 2); x.fillStyle = '#ffe07a'; x.fill(); U.ell(x, bx + 16, by - 16, 2, 2); x.fillStyle = '#ff9bb8'; x.fill();
        break;
      }
      case 'flowers': {
        const cols = ['#ff9cbc', '#ffe27a', '#ffffff', '#c9a8ff'];
        for (let i = 0; i < 3; i++) {
          const fx = bx + 6 + i * 9, sway = Math.sin(t / 900 + i + pr.x) * 1.6, fh = 9 + (i % 2) * 2;
          x.strokeStyle = '#4f9a46'; x.lineWidth = 1.6; x.lineCap = 'round'; x.beginPath(); x.moveTo(fx, by); x.quadraticCurveTo(fx + sway * 0.5, by - fh * 0.5, fx + sway, by - fh); x.stroke();
          const col = cols[(i + pr.x) % cols.length];
          for (let k = 0; k < 5; k++) { const a = k * Math.PI * 2 / 5 + sway * 0.1; U.ell(x, fx + sway + Math.cos(a) * 2.4, by - fh + Math.sin(a) * 2.4, 1.9, 1.9); x.fillStyle = col; x.fill(); }
          U.ell(x, fx + sway, by - fh, 1.6, 1.6); x.fillStyle = '#ffcf4a'; x.fill();
        }
        break;
      }
      case 'lamp': {
        shadow(x, bx + 8, by - 1, 9);
        // glow
        const glow = 0.26 + 0.05 * Math.sin(t / 600 + pr.x);
        const gg = x.createRadialGradient(bx + 8, by - 52, 2, bx + 8, by - 52, 34);
        gg.addColorStop(0, `rgba(255,226,140,${glow + 0.2})`); gg.addColorStop(0.5, `rgba(255,226,140,${glow * 0.5})`); gg.addColorStop(1, 'rgba(255,226,140,0)');
        x.fillStyle = gg; x.fillRect(bx + 8 - 36, by - 52 - 36, 72, 72);
        U.rr(x, bx + 6, by - 48, 4, 48, 2); x.fillStyle = '#6a5a48'; x.fill(); U.stroke(x, oli, 1.8);
        U.rr(x, bx + 2, by - 62, 12, 5, 2.5); x.fillStyle = '#6a5a48'; x.fill(); U.stroke(x, oli, 1.8);
        U.rr(x, bx + 2, by - 58, 12, 13, 4); x.fillStyle = '#ffe38a'; x.fill(); U.stroke(x, oli, 1.8);
        U.ell(x, bx + 6, by - 53, 2.4, 3.4); x.fillStyle = '#fffbe0'; x.fill();
        break;
      }
      case 'windmill': {
        const s = pr.s || 1;
        shadow(x, bx + 8 * s, by - 1, 26 * s);
        // tower
        x.beginPath(); x.moveTo(bx - 12 * s, by); x.lineTo(bx - 7 * s, by - 68 * s); x.lineTo(bx + 23 * s, by - 68 * s); x.lineTo(bx + 28 * s, by); x.closePath();
        x.fillStyle = U.lingrad(x, bx - 12 * s, 0, bx + 28 * s, 0, [[0, '#fbf2de'], [0.5, '#eadcc0'], [1, '#c8b593']]); x.fill(); U.stroke(x, oli, 2.4);
        // roof
        x.beginPath(); x.moveTo(bx - 11 * s, by - 67 * s); x.quadraticCurveTo(bx + 8 * s, by - 86 * s, bx + 27 * s, by - 67 * s); x.closePath();
        x.fillStyle = U.lingrad(x, 0, by - 84 * s, 0, by - 66 * s, [[0, '#d98a5a'], [1, '#b5623c']]); x.fill(); U.stroke(x, oli, 2.4);
        // door + window
        U.rr(x, bx + 2 * s, by - 30 * s, 12 * s, 30 * s, 5 * s); x.fillStyle = '#9a6e48'; x.fill(); U.stroke(x, oli, 1.8);
        U.ell(x, bx + 8 * s, by - 52 * s, 5 * s, 5 * s); x.fillStyle = '#bfe8ff'; x.fill(); U.stroke(x, oli, 1.8);
        // blades
        const rot = t / 1900;
        for (let k = 0; k < 4; k++) {
          const a = rot + k * Math.PI / 2, cx = bx + 8 * s, cy = by - 76 * s;
          x.save(); x.translate(cx, cy); x.rotate(a);
          U.rr(x, 4 * s, -3.5 * s, 36 * s, 7 * s, 3.5 * s); x.fillStyle = '#fcf3df'; x.fill(); U.stroke(x, oli, 2);
          U.rr(x, 5 * s, -3.5 * s, 8 * s, 7 * s, 3.5 * s); x.fillStyle = '#b0653a'; x.fill();
          U.rr(x, 20 * s, -2.2 * s, 16 * s, 2 * s, 1 * s); x.fillStyle = 'rgba(200,170,120,.6)'; x.fill();
          x.restore();
        }
        U.ell(x, bx + 8 * s, by - 76 * s, 4.5 * s, 4.5 * s); x.fillStyle = '#c8a04a'; x.fill(); U.stroke(x, oli, 2);
        break;
      }
    }
  }

  // ============================================================
  //  TILES — 매끈한 색면 지형 (격자·노이즈 없음)
  // ============================================================
  function drawTiles(ctx, t) {
    const TH = A.THEMES[G.map.theme] || A.THEMES.village;
    const camX = Math.round(G.cam.x), camY = Math.round(G.cam.y);
    const tx0 = Math.max(0, Math.floor(camX / T) - 1), tx1 = Math.min(G.mw - 1, Math.floor((camX + VIEW_W) / T) + 1);
    const ty0 = Math.max(0, Math.floor(camY / T) - 1), ty1 = Math.min(G.mh - 1, Math.floor((camY + VIEW_H) / T) + 1);
    const solid = (tx, ty) => { if (ty < 0 || ty >= G.mh || tx < 0 || tx >= G.mw) return false; const c = G.rows[ty][tx]; return c === '#' || c === 'S'; };
    const soil = ctx.createLinearGradient(0, camY, 0, camY + VIEW_H);
    soil.addColorStop(0, TH.dirtL); soil.addColorStop(0.4, TH.dirt); soil.addColorStop(1, TH.dirtD);
    const deepSoil = ctx.createLinearGradient(0, camY, 0, camY + VIEW_H);
    deepSoil.addColorStop(0, TH.dirtD); deepSoil.addColorStop(1, TH.deepD);
    const waterG = ctx.createLinearGradient(0, camY, 0, camY + VIEW_H);
    waterG.addColorStop(0, TH.water); waterG.addColorStop(1, TH.waterD);

    // 1) 흙 / 깊은 흙 / 물 / 돌 기본 면
    for (let ty = ty0; ty <= ty1; ty++) {
      const row = G.rows[ty];
      for (let tx = tx0; tx <= tx1; tx++) {
        const ch = row[tx]; if (ch === '.') continue;
        const sx = tx * T, sy = ty * T;
        if (ch === '#') {
          ctx.fillStyle = solid(tx, ty - 1) ? deepSoil : soil;
          ctx.fillRect(sx - 0.5, sy - 0.5, T + 1, T + 1);
        } else if (ch === '~') {
          ctx.fillStyle = waterG; ctx.fillRect(sx - 0.5, sy - 0.5, T + 1, T + 1);
        } else if (ch === 'S') {
          ctx.fillStyle = A.shade(TH.stoneD, -0.2); ctx.fillRect(sx - 0.5, sy - 0.5, T + 1, T + 1);
        }
      }
    }
    // 1b) 흙 속 부드러운 층(퇴적층) + 조약돌 — 잔잔한 패턴, 노이즈 없음
    ctx.save();
    for (let ty = ty0; ty <= ty1; ty++) {
      const row = G.rows[ty];
      for (let tx = tx0; tx <= tx1; tx++) {
        if (row[tx] !== '#' || !solid(tx, ty - 1)) continue;
        const sx = tx * T, sy = ty * T;
        ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, T + 0.5, T + 0.5); ctx.clip();
        const period = 46;
        const base0 = Math.floor(sy / period) * period + 22;
        for (let k = -1; k <= 1; k++) {
          const base = base0 + k * period;
          ctx.beginPath();
          for (let i = 0; i <= 32; i += 8) {
            const wx = sx + i, wy = base + Math.sin(wx * 0.032) * 5 + Math.sin(wx * 0.011 + 1.2) * 3;
            if (i === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
          }
          ctx.strokeStyle = 'rgba(255,238,205,0.085)'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.stroke();
          ctx.strokeStyle = 'rgba(40,24,10,0.05)'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.stroke();
        }
        const h = hash(tx, ty);
        if (h % 5 === 0) {
          const px = sx + 9 + (h % 14), py = sy + 10 + ((h >> 3) % 13);
          U.ell(ctx, px + 1, py + 2.6, 8, 4); ctx.fillStyle = 'rgba(36,22,10,.16)'; ctx.fill();
          U.ell(ctx, px, py, 8, 4); ctx.fillStyle = 'rgba(242,224,194,.15)'; ctx.fill();
          U.ell(ctx, px - 2.2, py - 1.2, 3, 1.3); ctx.fillStyle = 'rgba(255,255,255,.13)'; ctx.fill();
        } else if (h % 7 === 0) {
          const px = sx + 10 + ((h >> 4) % 12), py = sy + 8 + ((h >> 6) % 16);
          ctx.strokeStyle = 'rgba(52,32,16,.22)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + 3, py + 5, px - 1, py + 9); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(px + 2, py + 2); ctx.quadraticCurveTo(px + 7, py + 4, px + 8, py + 8); ctx.stroke();
        }
        ctx.restore();
      }
    }
    // 1c) 잔디 아래로 내려오는 짧은 뿌리 (표면 런 끝부분에만)
    for (let ty = ty0; ty <= ty1; ty++) {
      const row = G.rows[ty];
      let tx = tx0;
      while (tx <= tx1) {
        const surf = row[tx] === '#' && !solid(tx, ty - 1);
        if (!surf) { tx++; continue; }
        let a = tx; while (tx + 1 <= tx1 && row[tx + 1] === '#' && !solid(tx + 1, ty - 1)) tx++;
        const b = tx, x0 = a * T, x1 = (b + 1) * T, sy = ty * T;
        for (let k = 0; k < Math.floor((x1 - x0) / 70); k++) {
          const h = hash(a + k * 13, ty + 7);
          const px = x0 + 16 + (h % Math.max(10, x1 - x0 - 34));
          const len = 9 + (h % 9);
          ctx.strokeStyle = 'rgba(70,44,22,.26)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(px, sy + 13); ctx.quadraticCurveTo(px + 3, sy + 13 + len * 0.5, px - 2, sy + 13 + len); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(px + 1, sy + 14); ctx.quadraticCurveTo(px + 7, sy + 17, px + 8, sy + 21); ctx.stroke();
        }
        tx++;
      }
    }
    ctx.restore();
    // 2) 잔디 캡 (표면 타일 가로 런 단위)
    for (let ty = ty0; ty <= ty1; ty++) {
      const row = G.rows[ty];
      let tx = tx0;
      while (tx <= tx1) {
        const surf = row[tx] === '#' && !solid(tx, ty - 1);
        if (!surf) { tx++; continue; }
        let a = tx;
        while (tx + 1 <= tx1 && row[tx + 1] === '#' && !solid(tx + 1, ty - 1)) tx++;
        const b = tx;
        const x0 = a * T, x1 = (b + 1) * T, sy = ty * T, cap = 12;
        const gg = ctx.createLinearGradient(0, sy - 1, 0, sy + cap + 2);
        gg.addColorStop(0, TH.grassL); gg.addColorStop(0.45, TH.grass); gg.addColorStop(1, TH.grassD);
        ctx.beginPath();
        ctx.moveTo(x0, sy + cap); ctx.lineTo(x0, sy + 5); ctx.quadraticCurveTo(x0, sy, x0 + 5, sy);
        ctx.lineTo(x1 - 5, sy); ctx.quadraticCurveTo(x1, sy, x1, sy + 5); ctx.lineTo(x1, sy + cap);
        ctx.closePath(); ctx.fillStyle = gg; ctx.fill();
        // top sheen + bottom lip
        ctx.fillStyle = 'rgba(255,255,255,.26)'; U.rr(ctx, x0 + 4, sy + 1.6, (x1 - x0) - 8, 2.4, 1.2); ctx.fill();
        ctx.strokeStyle = TH.grassLip; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x0 + 2, sy + cap + 0.6); ctx.lineTo(x1 - 2, sy + cap + 0.6); ctx.stroke();
        // soft shadow under turf
        ctx.fillStyle = 'rgba(30,20,10,.10)'; ctx.fillRect(x0, sy + cap + 2, x1 - x0, 3);
        // sparse tufts & tiny flowers
        for (let k = 0; k < Math.floor((x1 - x0) / 34); k++) {
          const h = hash(a + k * 7, ty + 3);
          const px = x0 + 10 + (h % Math.max(8, (x1 - x0 - 20)));
          if (h % 5 === 0) {
            // tiny flower
            ctx.strokeStyle = TH.grassD; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(px, sy + 1); ctx.lineTo(px, sy - 4); ctx.stroke();
            U.ell(ctx, px, sy - 5, 2.2, 2.2); ctx.fillStyle = h % 3 ? '#fff6d8' : '#ffd0e0'; ctx.fill();
            U.ell(ctx, px, sy - 5, 0.9, 0.9); ctx.fillStyle = '#ffc84a'; ctx.fill();
          } else if (h % 3 === 0) {
            ctx.strokeStyle = TH.grassL; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(px, sy + 1); ctx.lineTo(px - 1.5, sy - 2.5); ctx.moveTo(px + 2, sy + 1); ctx.lineTo(px + 3.5, sy - 2); ctx.stroke();
          }
        }
        tx++;
      }
    }
    // 3) 돌 블록
    for (let ty = ty0; ty <= ty1; ty++) {
      const row = G.rows[ty];
      for (let tx = tx0; tx <= tx1; tx++) {
        if (row[tx] !== 'S') continue;
        const sx = tx * T, sy = ty * T, off = (ty % 2) * 8;
        for (let r = 0; r < 2; r++) for (let c2 = 0; c2 < 2; c2++) {
          const bx = sx + 1 + ((c2 * 16 + off) % 30), by = sy + 1 + r * 15;
          const w = Math.min(14, sx + 31 - bx); if (w < 5) continue;
          U.rr(ctx, bx, by, w, 14, 4);
          ctx.fillStyle = U.lingrad(ctx, 0, by, 0, by + 14, [[0, A.shade(TH.stone, 0.2)], [0.5, TH.stone], [1, TH.stoneD]]); ctx.fill();
          ctx.strokeStyle = 'rgba(50,40,30,.35)'; ctx.lineWidth = 1; ctx.stroke();
        }
      }
    }
    // 4) 나무 발판 (가로 런)
    for (let ty = ty0; ty <= ty1; ty++) {
      const row = G.rows[ty];
      let tx = tx0;
      while (tx <= tx1) {
        if (row[tx] !== '-') { tx++; continue; }
        let a = tx; while (tx + 1 <= tx1 && row[tx + 1] === '-') tx++;
        const b = tx, x0 = a * T, x1 = (b + 1) * T, sy = ty * T;
        U.rr(ctx, x0 - 1, sy + 1, (x1 - x0) + 2, 12, 6);
        ctx.fillStyle = U.lingrad(ctx, 0, sy, 0, sy + 14, [[0, '#e6b877'], [0.45, '#c08a4c'], [1, '#8f6232']]); ctx.fill();
        ctx.strokeStyle = OL; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.28)'; U.rr(ctx, x0 + 4, sy + 3, (x1 - x0) - 8, 2.4, 1.2); ctx.fill();
        ctx.strokeStyle = 'rgba(100,66,30,.35)'; ctx.lineWidth = 1.2;
        for (let gx = x0 + 14; gx < x1 - 8; gx += 26) { ctx.beginPath(); ctx.moveTo(gx, sy + 4); ctx.lineTo(gx + 6, sy + 11); ctx.stroke(); }
        tx++;
      }
    }
    // 5) 사다리 · 밧줄 · 물결
    for (let ty = ty0; ty <= ty1; ty++) {
      const row = G.rows[ty];
      for (let tx = tx0; tx <= tx1; tx++) {
        const ch = row[tx], sx = tx * T, sy = ty * T;
        if (ch === 'H') {
          for (const rx of [6, 22]) {
            U.rr(ctx, sx + rx, sy - 1, 5, T + 2, 2.5);
            ctx.fillStyle = U.lingrad(ctx, sx + rx, 0, sx + rx + 5, 0, [[0, '#e8bc7c'], [0.5, '#b67f46'], [1, '#8a5e34']]); ctx.fill();
            ctx.strokeStyle = OL; ctx.lineWidth = 1.6; ctx.stroke();
          }
          for (const ry of [8, 22]) {
            U.rr(ctx, sx + 4, sy + ry, 25, 4.5, 2.2);
            ctx.fillStyle = U.lingrad(ctx, 0, sy + ry, 0, sy + ry + 4.5, [[0, '#ecc488'], [1, '#a97440']]); ctx.fill();
            ctx.strokeStyle = OL; ctx.lineWidth = 1.4; ctx.stroke();
          }
        } else if (ch === 'R') {
          U.rr(ctx, sx + 12, sy - 1, 7, T + 2, 3.5);
          ctx.fillStyle = U.lingrad(ctx, sx + 12, 0, sx + 19, 0, [[0, '#ecd29a'], [0.5, '#c69555'], [1, '#8f6534']]); ctx.fill();
          ctx.strokeStyle = OL; ctx.lineWidth = 1.6; ctx.stroke();
          ctx.strokeStyle = 'rgba(90,58,26,.45)'; ctx.lineWidth = 1.2;
          for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(sx + 13, sy + 4 + k * 11); ctx.lineTo(sx + 18, sy + 9 + k * 11); ctx.stroke(); }
        } else if (ch === '~') {
          if (G.rows[ty - 1] === undefined || G.rows[ty - 1][tx] !== '~') {
            // surface highlight wave
            ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
            ctx.beginPath();
            for (let i = 0; i <= 32; i += 4) { const yy = sy + 3 + Math.sin((tx * 32 + i) * 0.12 + t / 420) * 1.8; if (i === 0) ctx.moveTo(sx + i, yy); else ctx.lineTo(sx + i, yy); }
            ctx.stroke();
          }
          // ripple
          const rx = sx + 8 + ((hash(tx, ty) % 14) + Math.sin(t / 700 + tx) * 4);
          const ry = sy + 12 + (hash(ty, tx) % 12);
          ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.ellipse(rx, ry, 6, 1.8, 0, 0, Math.PI * 2); ctx.stroke();
        }
      }
    }
  }

  // ============================================================
  //  PORTAL · CHEST · DROP
  // ============================================================
  function drawPortal(ctx, pt, t) {
    const px = pt.x * T + 16, py = pt.y * T + 32;
    const col = pt.color || '#7fd0ff';
    shadow(ctx, px, py - 2, 22);
    // stone arch (rounded)
    U.rr(ctx, px - 23, py - 58, 9, 58, 4); ctx.fillStyle = U.lingrad(ctx, px - 23, 0, px - 14, 0, [[0, '#e2dac6'], [1, '#b9af9a']]); ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 2.2; ctx.stroke();
    U.rr(ctx, px + 14, py - 58, 9, 58, 4); ctx.fillStyle = U.lingrad(ctx, px + 14, 0, px + 23, 0, [[0, '#cfc5ae'], [1, '#a29883']]); ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 2.2; ctx.stroke();
    U.rr(ctx, px - 26, py - 67, 52, 13, 6); ctx.fillStyle = U.lingrad(ctx, 0, py - 67, 0, py - 54, [[0, '#f0e8d4'], [1, '#c6bca6']]); ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 2.2; ctx.stroke();
    // portal swirl
    const pulse = 0.88 + 0.1 * Math.sin(t / 360);
    const pg = ctx.createRadialGradient(px - 3, py - 36, 1, px, py - 30, 26);
    pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.35, A.shade(col, 0.45)); pg.addColorStop(0.8, col); pg.addColorStop(1, A.shade(col, -0.25));
    U.ell(ctx, px, py - 30, 14.5 * pulse, 25, 0); ctx.fillStyle = pg; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(px, py - 30, 9, 17, 0, t / 500 % (Math.PI * 2), t / 500 % (Math.PI * 2) + 2.4); ctx.stroke();
    for (let i = 0; i < 4; i++) { const a = t / 520 + i * 1.57; U.ell(ctx, px + Math.cos(a) * 8, py - 30 + Math.sin(a) * 15, 1.8, 1.8); ctx.fillStyle = '#ffffff'; ctx.fill(); }
    // label pill
    const label = pt.label || '이동';
    ctx.font = '800 8px "Pretendard","Noto Sans CJK KR","Noto Sans KR","Malgun Gothic",sans-serif';
    const tw = ctx.measureText(label).width;
    pill(ctx, px, py - 80, tw + 16, 14, 'rgba(18,24,38,.62)', 'rgba(255,255,255,.22)');
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff8ea'; ctx.fillText(label, px, py - 77.2); ctx.textAlign = 'left';
    // 추적 퀘스트 목표가 다른 맵이면 이 포탈로 가라는 안내 화살표
    if (G.S) {
      const tid = G.trackedQuestId();
      if (tid) {
        const gd = G.questGuide(tid);
        if (gd && gd.map && gd.map !== G.mapId) {
          const route = G.portalTowards(gd.map);
          if (route === pt) {
            const bounce = Math.sin(t / 280) * 3;
            const ay = py - 98 + bounce;
            const bg = ctx.createRadialGradient(px - 2, ay - 2, 1, px, ay, 11);
            bg.addColorStop(0, '#fff4b8'); bg.addColorStop(1, '#ffc94a');
            U.ell(ctx, px, ay, 10, 10); ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 2; ctx.stroke();
            ctx.font = '900 11px "Pretendard","Noto Sans CJK KR","Noto Sans KR",sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#7a4208'; ctx.fillText('!', px, ay + 4); ctx.textAlign = 'left';
            ctx.beginPath(); ctx.moveTo(px - 5, ay + 12); ctx.lineTo(px + 5, ay + 12); ctx.lineTo(px, ay + 18); ctx.closePath(); ctx.fillStyle = '#ffc94a'; ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 1.4; ctx.stroke();
          }
        }
      }
    }
  }
  function drawChest(ctx, c, t) {
    const cx = c.x * T + 16, cy = c.y * T + 32;
    shadow(ctx, cx, cy - 1, 16);
    if (c.opened) {
      U.rr(ctx, cx - 14, cy - 16, 28, 14, 5); ctx.fillStyle = '#8a5a30'; ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 2; ctx.stroke();
      U.rr(ctx, cx - 13, cy - 14, 26, 5, 2.5); ctx.fillStyle = '#5a3a1c'; ctx.fill();
      U.rr(ctx, cx - 14, cy - 26, 28, 9, 4); ctx.fillStyle = U.lingrad(ctx, 0, cy - 26, 0, cy - 17, [[0, '#c98e4c'], [1, '#a06a34']]); ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 2; ctx.stroke();
    } else {
      U.rr(ctx, cx - 14, cy - 18, 28, 17, 5); ctx.fillStyle = U.lingrad(ctx, 0, cy - 18, 0, cy - 1, [[0, '#c98e4c'], [0.5, '#a86c36'], [1, '#84532a']]); ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 2; ctx.stroke();
      U.rr(ctx, cx - 14, cy - 27, 28, 11, 5); ctx.fillStyle = U.lingrad(ctx, 0, cy - 27, 0, cy - 16, [[0, '#e2aa62'], [1, '#b47840']]); ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 2; ctx.stroke();
      U.rr(ctx, cx - 11, cy - 26, 3, 24, 1.5); ctx.fillStyle = '#f0c86a'; ctx.fill();
      U.rr(ctx, cx + 8, cy - 26, 3, 24, 1.5); ctx.fillStyle = '#d8a84a'; ctx.fill();
      U.rr(ctx, cx - 4, cy - 17, 8, 9, 2.5); ctx.fillStyle = '#ffd76a'; ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 1.4; ctx.stroke();
      U.ell(ctx, cx, cy - 13, 1.3, 2); ctx.fillStyle = '#7a5410'; ctx.fill();
      const sp = (t / 600) % 2.2;
      if (sp < 0.45) { ctx.save(); ctx.translate(cx + 10, cy - 32); ctx.globalAlpha = 1 - sp / 0.45; ctx.fillStyle = '#fff6c8'; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = i % 2 ? 1.4 : 4.4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.restore(); }
    }
  }
  function drawDrop(ctx, d, t) {
    const bob = d.landed ? Math.sin(t / 320 + d.x) * 2 : 0;
    const x = d.x, y = d.y - 12 + bob;
    shadow(ctx, d.x, d.y, 8);
    let glow = '#ffe07a';
    if (d.kind === 'item' && AK.ITEMS[d.id]) glow = AK.GRADES[AK.ITEMS[d.id].grade].glow;
    const g = ctx.createRadialGradient(x, y, 1, x, y, 15);
    g.addColorStop(0, U.rgba(glow, 0.45)); g.addColorStop(1, U.rgba(glow, 0));
    ctx.fillStyle = g; ctx.fillRect(x - 16, y - 16, 32, 32);
    if (d.kind === 'gold') {
      U.ell(ctx, x, y, 7.5, 7.5); ctx.fillStyle = U.lingrad(ctx, x - 6, y - 7, x + 6, y + 7, [[0, '#fff0a0'], [0.5, '#ffd24a'], [1, '#d89a20']]); ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 1.8; ctx.stroke();
      U.ell(ctx, x - 2.2, y - 2.4, 2, 1.4, -0.4); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fill();
    } else {
      const ic = A.icon(AK.ITEMS[d.id] ? AK.ITEMS[d.id].icon : 'apple');
      ctx.drawImage(ic, 0, 0, 32, 32, Math.round(x - 11), Math.round(y - 11), 22, 22);
      ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1; U.rr(ctx, x - 11, y - 11, 22, 22, 6); ctx.stroke();
    }
  }

  // ============================================================
  //  EFFECTS
  // ============================================================
  function drawEffects(ctx, t) {
    const p = G.p;
    for (const e of G.effects) {
      const k = e.t / e.life, fade = 1 - k;
      switch (e.type) {
        case 'slashArc': {
          const dir = e.dir || 1;
          ctx.save(); ctx.translate(e.x, e.y); ctx.scale(dir, 1); ctx.globalAlpha = fade * 0.95;
          const r0 = 30 + k * 8, a0 = e.i === 1 ? -1.0 : -0.6, a1 = a0 + 1.7;
          ctx.beginPath(); ctx.arc(-6, 0, r0 + 5, a0, a1); ctx.arc(-6, 0, r0, a1, a0, true); ctx.closePath();
          ctx.fillStyle = '#fffbe6'; ctx.fill();
          ctx.strokeStyle = '#ffd870'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(-6, 0, r0 + 5, a0, a1); ctx.stroke();
          ctx.restore(); ctx.globalAlpha = 1; break;
        }
        case 'qrush': {
          ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.dir, 1); ctx.globalAlpha = fade * 0.55;
          for (let i = 0; i < 2; i++) { ctx.strokeStyle = i === 0 ? '#fff6d0' : '#ffd870'; ctx.lineWidth = i === 0 ? 2.5 : 1.5; ctx.beginPath(); ctx.arc(-8, 0, 28 + i * 7 + k * 12, -0.62, 0.62); ctx.stroke(); }
          ctx.restore(); ctx.globalAlpha = 1; break;
        }
        case 'spinRing': {
          const cx = e.follow ? p.x : e.x, cy = e.follow ? p.y - 28 : e.y;
          ctx.save(); ctx.globalAlpha = 0.7 * fade; ctx.lineCap = 'round';
          ctx.strokeStyle = '#fff6d0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, cy + 22, 28 + k * 38, 9 + k * 11, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#ffd870'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(cx, cy + 22, 34 + k * 34, 6 + k * 8, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore(); ctx.globalAlpha = 1; break;
        }
        case 'spinBurst': {
          ctx.save(); ctx.globalAlpha = fade * 0.8; ctx.translate(e.x, e.y); ctx.strokeStyle = '#ffe488'; ctx.lineWidth = 2;
          for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + k * 2; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 24, Math.sin(a) * 24); ctx.lineTo(Math.cos(a) * (40 + k * 14), Math.sin(a) * (40 + k * 14)); ctx.stroke(); }
          ctx.restore(); ctx.globalAlpha = 1; break;
        }
        case 'dashGhost': {
          ctx.save(); ctx.globalAlpha = 0.28 * fade;
          const g = AK.ART_GEAR, fr = A.heroFrame('r', 2, g);
          ctx.translate(e.x, e.y - 64); ctx.scale(e.facing, 1); ctx.drawImage(fr, -24, 0, 48, 64);
          ctx.restore(); ctx.globalAlpha = 1; break;
        }
        case 'guardRing': {
          ctx.save(); ctx.globalAlpha = fade * 0.7; ctx.strokeStyle = '#9fd4ff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(e.x, e.y, 27 + k * 12, 38 + k * 12, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); break;
        }
        case 'guardSpark': {
          ctx.save(); ctx.globalAlpha = fade; ctx.strokeStyle = '#c8ecff'; ctx.lineWidth = 2;
          for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.6; ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * 8, e.y + Math.sin(a) * 8); ctx.lineTo(e.x + Math.cos(a) * 20, e.y + Math.sin(a) * 20); ctx.stroke(); }
          ctx.restore(); break;
        }
        case 'hitSpark': {
          ctx.save(); ctx.globalAlpha = fade; ctx.translate(e.x, e.y);
          ctx.fillStyle = e.red ? '#ff8a7a' : (e.crit ? '#ffe48a' : '#fffbe8');
          const n = e.crit ? 6 : 4, rmax = e.crit ? 22 : 15;
          for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n + e.x; const r = 4 + k * rmax; ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 2.2, 0, Math.PI * 2); ctx.fill(); }
          ctx.beginPath(); ctx.arc(0, 0, Math.max(0.5, 6 * (1 - k) + 1.5), 0, Math.PI * 2); ctx.fillStyle = e.crit ? '#ffd84a' : '#fff2c0'; ctx.fill();
          ctx.restore(); break;
        }
        case 'poof': {
          ctx.save(); ctx.globalAlpha = fade * 0.9;
          for (let i = 0; i < 5; i++) { const a = i * 1.26; const r = 6 + k * 20; U.ell(ctx, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r * 0.8 - k * 8, 5 * (1 - k) + 2.4, 5 * (1 - k) + 2.4); ctx.fillStyle = e.color || '#f0d8a0'; ctx.fill(); }
          ctx.restore(); break;
        }
        case 'quakeRing': {
          const r = (e.r || 70) * Math.min(1, k * 1.15);
          ctx.save(); ctx.globalAlpha = fade * 0.9; ctx.strokeStyle = e.color || '#ffb04a'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.ellipse(e.x, e.y - 2, r, r * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = 'rgba(255,176,74,0.12)'; ctx.beginPath(); ctx.ellipse(e.x, e.y - 2, r, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
          for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; U.ell(ctx, e.x + Math.cos(a) * r * 0.8, e.y - 4 + Math.sin(a) * r * 0.25 - k * 14, 2.4, 2.4); ctx.fillStyle = '#e8c890'; ctx.fill(); }
          ctx.restore(); break;
        }
        case 'sweepFx': {
          ctx.save(); ctx.globalAlpha = fade * 0.55; ctx.translate(e.dir > 0 ? e.x : e.x - e.w, e.y);
          const g = ctx.createLinearGradient(0, 0, e.w, 0); g.addColorStop(0, 'rgba(255,224,140,0)'); g.addColorStop(0.55, '#ffe88a'); g.addColorStop(1, 'rgba(255,224,140,0.15)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, e.h * 0.25); ctx.quadraticCurveTo(e.w * 0.6, -6, e.w, e.h * 0.35); ctx.quadraticCurveTo(e.w * 0.6, e.h * 0.75, 0, e.h); ctx.closePath(); ctx.fill();
          ctx.restore(); break;
        }
        case 'levelup': {
          ctx.save(); ctx.globalAlpha = fade * 0.9;
          for (let i = 0; i < 6; i++) { const a = i * 1.05 + t / 360; const r = 16 + k * 34; U.ell(ctx, e.x + Math.cos(a) * r, e.y + 28 - k * 70 + Math.sin(a) * 8, 2, 2); ctx.fillStyle = i % 2 ? '#ffe06a' : '#fff6c8'; ctx.fill(); }
          ctx.strokeStyle = '#ffe06a'; ctx.lineWidth = 2; ctx.globalAlpha = fade * 0.6; ctx.beginPath(); ctx.ellipse(e.x, e.y + 30, 30 + k * 16, 9 + k * 5, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.restore(); break;
        }
        case 'chestburst': {
          ctx.save(); ctx.globalAlpha = fade;
          for (let i = 0; i < 6; i++) { const a = i * 1.05; U.ell(ctx, e.x + Math.cos(a) * k * 32, e.y - 8 + Math.sin(a) * k * 24 - k * 18, 2.4, 2.4); ctx.fillStyle = '#ffe06a'; ctx.fill(); }
          ctx.restore(); break;
        }
        case 'landDust': case 'jumpDust': {
          ctx.save(); ctx.globalAlpha = 0.5 * fade; ctx.fillStyle = '#f0e6d0';
          for (let i = -1; i <= 1; i++) { U.ell(ctx, e.x + i * 8 * (0.6 + k), e.y - 3 - k * 4, 3.4, 2.2); ctx.fill(); }
          ctx.restore(); break;
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  // ============================================================
  //  MAIN RENDER
  // ============================================================
  R.render = function (ctx, t) {
    if (!G.map) return;
    const p = G.p;
    ctx.imageSmoothingEnabled = true;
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
          U.rr(ctx, rx, tg.y, tg.w, tg.h, 6); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(255,230,150,0.4)'; U.rr(ctx, tg.dir > 0 ? rx : rx + tg.w * (1 - prog), tg.y, tg.w * prog, tg.h, 6); ctx.fill();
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
          ctx.save(); ctx.globalAlpha = 1 - k; ctx.translate(m.x, m.y - k * 16); U.ell(ctx, 0, -m.def.h * 0.4, m.def.w * 0.5 * (1 - k * 0.4), m.def.h * 0.45); ctx.fillStyle = AK.GRADES.hero.glow; ctx.fill(); ctx.restore();
          continue;
        }
        shadow(ctx, m.x, m.y, m.def.w * 0.46);
        if (m.state === 'windup' && m.def.ai === 'slam') {
          const hx = m.x + m.dir * 42;
          ctx.save(); ctx.fillStyle = 'rgba(255,110,70,0.16)'; ctx.strokeStyle = 'rgba(255,140,80,0.75)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(hx, m.y - 2, 82, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
        }
        ctx.save(); ctx.translate(m.x, m.y); ctx.scale(m.dir < 0 ? -1 : 1, 1);
        A.drawMonster(ctx, m.type, t, { hurt: m.hurtT > 0 ? 1 : 0, state: m.state, animT: m.state === 'charge' ? m.stateT : m.aiT });
        ctx.restore();
        if (m.hp < m.maxHp) {
          const bw = 28, bx = Math.round(m.x - bw / 2), by = Math.round(m.y - m.def.h - 12);
          U.rr(ctx, bx - 1.5, by - 1.5, bw + 3, 6, 3); ctx.fillStyle = 'rgba(20,20,28,0.6)'; ctx.fill();
          U.rr(ctx, bx, by, bw * Math.max(0, m.hp / m.maxHp), 3.2, 1.6); ctx.fillStyle = '#ff7a6a'; ctx.fill();
        }
        if (m.state === 'windup' || (m.state === 'charge' && m.type === 'wolf')) outlineText(ctx, '!', m.x, m.y - m.def.h - 18, '#ffdd55', 13);
      } else if (item.kind === 'n') {
        const n = item.o; const nx = n.x * T + 16, ny = n.y * T + 32;
        const fr = Math.floor(t / 480) % 4;
        shadow(ctx, nx, ny, 15);
        ctx.drawImage(A.npcFrame(n.look, fr), Math.round(nx - 24), Math.round(ny - 64), 48, 64);
        // 이름표 (모던 글래스 칩)
        ctx.font = '700 8px "Pretendard","Noto Sans CJK KR","Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
        const tw = ctx.measureText(n.name).width;
        pill(ctx, nx, ny - 73, tw + 14, 13, 'rgba(18,24,38,.62)', 'rgba(255,255,255,.2)');
        ctx.textAlign = 'center'; ctx.fillStyle = '#fff8ea'; ctx.fillText(n.name, nx, ny - 70.2); ctx.textAlign = 'left';
        // 퀘스트 상태 마커 (금빛 배지)
        let mark = null;
        for (const qid in AK.QUESTS) { const q = AK.QUESTS[qid]; if (q.type === 'deliver' && q.target === n.id && G.questComplete(qid)) { mark = '?'; break; } }
        if (mark !== '?') for (const qid of n.quests || []) {
          const st = G.questState(qid);
          if (st === 'active' && G.questComplete(qid)) { mark = '?'; break; }
          if (st === 'available') mark = mark || '!';
        }
        if (mark === '!') {
          const by = ny - 97 + Math.abs(Math.sin(t / 300)) * 3.5;
          const bg = ctx.createRadialGradient(nx - 2.5, by - 2.5, 1, nx, by, 11);
          bg.addColorStop(0, '#fff6c0'); bg.addColorStop(0.5, '#ffd84a'); bg.addColorStop(1, '#f0a828');
          U.ell(ctx, nx, by, 9.8, 9.8); ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 2; ctx.stroke();
          ctx.font = '900 13px "Pretendard","Noto Sans CJK KR","Noto Sans KR",sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#5c3408'; ctx.fillText('!', nx, by + 4.5); ctx.textAlign = 'left';
        } else if (mark === '?') {
          const by = ny - 97 + Math.sin(t / 380) * 2;
          const bg = ctx.createRadialGradient(nx - 2.5, by - 2.5, 1, nx, by, 11);
          bg.addColorStop(0, '#fff6c0'); bg.addColorStop(0.5, '#ffe07a'); bg.addColorStop(1, '#e8b03a');
          U.ell(ctx, nx, by, 10, 10); ctx.fillStyle = bg; ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 2; ctx.stroke();
          ctx.font = '900 13px "Pretendard","Noto Sans CJK KR","Noto Sans KR",sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#5c3408'; ctx.fillText('?', nx, by + 4.5); ctx.textAlign = 'left';
        } else if (mark === '...') {
          const by = ny - 95;
          pill(ctx, nx, by, 22, 13, 'rgba(18,24,38,.6)', 'rgba(255,255,255,.2)');
          for (const dx of [-5, 0, 5]) { U.ell(ctx, nx + dx, by, 1.6, 1.6); ctx.fillStyle = '#a8e0ff'; ctx.fill(); }
        }
        // 가까이 있으면 발 옆에 ↑ 힌트
        if (G.p && Math.abs(G.p.x - nx) < 62 && Math.abs(G.p.y - ny) < 70) {
          const bx = nx + 24, by2 = ny - 16 + Math.sin(t / 320) * 1.2;
          U.ell(ctx, bx, by2, 8.5, 8.5); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 1.8; ctx.stroke();
          ctx.font = '900 9px "Pretendard","Noto Sans CJK KR","Noto Sans KR",sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#5c3612'; ctx.fillText('↑', bx, by2 + 3.2); ctx.textAlign = 'left';
        }
      } else if (item.kind === 'b') {
        const b = item.o;
        shadow(ctx, b.x, b.y, 74);
        ctx.save(); ctx.translate(b.x, b.y); ctx.scale(b.facing < 0 ? -1 : 1, 1);
        if (b.hitFlash > 0) ctx.globalAlpha = (Math.floor(t / 40) % 2) ? 0.68 : 1;
        A.drawBoss(ctx, t, { state: b.state, animT: b.stateT, phase: b.phase });
        ctx.restore(); ctx.globalAlpha = 1;
      } else if (item.kind === 'p') {
        const pl = item.o;
        if (pl.dead) {
          shadow(ctx, pl.x, pl.y, 15);
          ctx.save(); ctx.globalAlpha = Math.max(0.3, 1 - pl.deadT * 0.4);
          const fr = A.heroFrame('dead', Math.min(1, Math.floor(pl.deadT * 3)), AK.ART_GEAR);
          ctx.translate(pl.x, pl.y - 64); ctx.scale(pl.facing, 1); ctx.drawImage(fr, -24, 0, 48, 64); ctx.restore();
          continue;
        }
        shadow(ctx, pl.x, pl.y, 15);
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
        ctx.drawImage(A.heroFrame(anim, frame, gear), -24, 0, 48, 64);
        if (pl.hitFlash > 0) { ctx.fillStyle = `rgba(255,84,70,${0.36 * pl.hitFlash / 0.25})`; ctx.beginPath(); ctx.ellipse(0, 34, 19, 28, 0, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore(); ctx.globalAlpha = 1;
        if (pl.guardT > 0) {
          ctx.save(); ctx.globalAlpha = 0.55 + 0.16 * Math.sin(t / 140);
          const g = ctx.createRadialGradient(pl.x, pl.y - 32, 8, pl.x, pl.y - 32, 40);
          g.addColorStop(0, 'rgba(150,210,255,0.06)'); g.addColorStop(0.75, 'rgba(140,200,255,.22)'); g.addColorStop(1, 'rgba(140,200,255,0)');
          U.ell(ctx, pl.x, pl.y - 32, 30, 40); ctx.fillStyle = g; ctx.fill();
          ctx.strokeStyle = 'rgba(160,215,255,.85)'; ctx.lineWidth = 2.4; U.ell(ctx, pl.x, pl.y - 32, 28, 37); ctx.stroke();
          ctx.restore();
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
            const hx2 = pl.x + pl.facing * 26, hy = pl.y - 17 + Math.sin(t / 340) * 1.2;
            ctx.font = '800 8px "Pretendard","Noto Sans CJK KR","Noto Sans KR","Malgun Gothic",sans-serif';
            const tw = ctx.measureText(hint).width;
            const bx = pl.facing > 0 ? hx2 : hx2 - tw - 16;
            pill(ctx, bx + (tw + 16) / 2, hy - 3, tw + 16, 14, '#fffaf0', 'rgba(58,42,30,.8)');
            ctx.textAlign = 'center'; ctx.fillStyle = '#5c3612'; ctx.fillText(hint, bx + (tw + 16) / 2, hy + 0.3); ctx.textAlign = 'left';
          }
          if (!hint && G.drops.length) {
            for (const d of G.drops) { if (Math.abs(d.x - pl.x) + Math.abs(d.y - (pl.y - 10)) * 0.5 < 58) { U.ell(ctx, d.x, d.y - 38, 8, 8); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 1.8; ctx.stroke(); ctx.font = '900 8px "Pretendard","Noto Sans CJK KR","Noto Sans KR",sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#5c3612'; ctx.fillText('Z', d.x, d.y - 35.4); ctx.textAlign = 'left'; break; } }
          }
        }
      }
    }
    // projectiles
    for (const pr of G.projectiles) {
      if (pr.kind === 'shock') {
        ctx.save(); ctx.globalAlpha = 0.85;
        for (let i = 0; i < 3; i++) { U.ell(ctx, pr.x - Math.sign(pr.vx) * i * 10, pr.y - 16, 12 - i * 3, 18 - i * 4); ctx.fillStyle = i === 0 ? '#ffd86a' : '#ff9a4a'; ctx.fill(); }
        U.ell(ctx, pr.x, pr.y - 30, 4, 6); ctx.fillStyle = '#fff0b0'; ctx.fill(); ctx.restore();
      } else {
        const g = ctx.createRadialGradient(pr.x - 1.5, pr.y - 1.5, 0.5, pr.x, pr.y, 8);
        g.addColorStop(0, '#f4ffd0'); g.addColorStop(0.5, '#b8e86a'); g.addColorStop(1, 'rgba(120,190,60,.1)');
        U.ell(ctx, pr.x, pr.y, 6.5, 6.5); ctx.fillStyle = g; ctx.fill();
      }
    }
    drawEffects(ctx, t);
    // floating numbers
    for (const pp of G.popups) {
      const k = pp.t / pp.life;
      ctx.globalAlpha = k < 0.68 ? 1 : Math.max(0, 1 - (k - 0.68) / 0.32);
      outlineText(ctx, pp.text, pp.x, pp.y, pp.color, pp.big ? 13 : 9.5);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    // foreground layer (screen space)
    A.drawForeground(ctx, theme, G.cam.x, G.cam.y, t, G.mw, G.mh);
    if (G.flash > 0.01) { ctx.globalAlpha = G.flash * 0.8; ctx.fillStyle = G.flashColor; ctx.fillRect(0, 0, 640, 360); ctx.globalAlpha = 1; }
    if (G.S && G.S.hp / G.calcStats().maxHp < 0.3 && !G.p.dead) {
      const g = ctx.createRadialGradient(320, 180, 200, 320, 180, 430);
      g.addColorStop(0, 'rgba(200,30,20,0)'); g.addColorStop(1, `rgba(200,30,20,${0.18 + 0.08 * Math.sin(t / 220)})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 360);
    }
  };
})();
