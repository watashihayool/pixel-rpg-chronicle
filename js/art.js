// ============================================================
//  모험왕국 (ADVENTURE KINGDOM) — 절차적 픽셀 아트 (v2 리뉴얼)
//  타일 · 배경 · 용사 스프라이트(애니메이션) · 몬스터 · 보스 · 아이콘
// ============================================================
(function () {
  const AK = window.AK;
  const A = AK.Art = {};

  // ---------- pixel helpers ----------
  function mk(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    return [c, x];
  }
  A.mk = mk;
  const P = (x, px, py, w, h, c) => { x.fillStyle = c; x.fillRect(Math.round(px), Math.round(py), Math.round(w), Math.round(h)); };
  const ell = (x, cx, cy, rx, ry, c) => {
    x.fillStyle = c;
    for (let yy = Math.floor(cy - ry); yy <= Math.ceil(cy + ry); yy++)
      for (let xx = Math.floor(cx - rx); xx <= Math.ceil(cx + rx); xx++)
        if (((xx + 0.5 - cx) / rx) ** 2 + ((yy + 0.5 - cy) / ry) ** 2 <= 1) x.fillRect(xx, yy, 1, 1);
  };
  function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgb2hex(r, g, b) { const f = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'); return '#' + f(r) + f(g) + f(b); }
  function shade(hex, amt) { const [r, g, b] = hex2rgb(hex); return amt >= 0 ? rgb2hex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt) : rgb2hex(r * (1 + amt), g * (1 + amt), b * (1 + amt)); }
  A.shade = shade;
  function Ep(x, cx, cy, rx, ry, c) { x.fillStyle = c; x.beginPath(); x.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2); x.fill(); }
  A.Ep = Ep;
  function seeded(s) { let v = s >>> 0 || 1; return () => (v = (v * 1664525 + 1013904223) >>> 0) / 4294967296; }

  // 4/8-neighbour 1px 컬러 아웃라인을 캔버스에 입혀 새 캔버스로 반환 (스프라이트 캐시용)
  function addOutline(cv, col) {
    const w = cv.width, h = cv.height;
    const src = cv.getContext('2d').getImageData(0, 0, w, h).data;
    const [r, g, b] = hex2rgb(col);
    const out = document.createElement('canvas'); out.width = w; out.height = h;
    const ox = out.getContext('2d'); ox.imageSmoothingEnabled = false;
    const id = ox.createImageData(w, h); const od = id.data;
    const op = (xx, yy) => (xx < 0 || yy < 0 || xx >= w || yy >= h) ? 0 : src[(yy * w + xx) * 4 + 3];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (src[i + 3] > 90) continue;
      let n = op(x - 1, y) > 90 || op(x + 1, y) > 90 || op(x, y - 1) > 90 || op(x, y + 1) > 90;
      if (!n) n = op(x - 1, y - 1) > 140 || op(x + 1, y - 1) > 140 || op(x - 1, y + 1) > 140 || op(x + 1, y + 1) > 140;
      if (n && src[i + 3] < 30) { od[i] = r; od[i + 1] = g; od[i + 2] = b; od[i + 3] = 255; }
    }
    ox.putImageData(id, 0, 0);
    ox.drawImage(cv, 0, 0);
    return out;
  }
  A.addOutline = addOutline;

  // ---------- theme palettes (pastel, soft atmospheric) ----------
  const THEMES = {
    village: { sky: ['#87cdee', '#c8ebf7', '#fff3d6'], sun: '#fff6d0', far: '#b8dfd1', farL: '#cdeade', mid: '#8ecb8b', midL: '#a9dba2', midD: '#6ea971', grass: '#72c35c', grassL: '#a2e48a', grassD: '#4e9a48', grassLip: '#3d8240', dirt: '#b88a5e', dirtD: '#9a6f48', dirtL: '#cfa476', deep: '#96704c', deepD: '#84623f', stone: '#c9c4b6', stoneD: '#9c978a', leaf: '#4f9f52', leafL: '#7bc86c', leafD: '#377c44', front: '#3b7a44', water: '#5fb0e8', waterD: '#3f86cc', haze: '#fff5e0', trunk: '#8a5e3c', trunkD: '#6b462c', trunkL: '#a8784e', outline: '#4a3524' },
    forest: { sky: ['#74c2d6', '#b4e4da', '#e9f7d9'], sun: '#f6f7d8', far: '#a3d2ba', farL: '#b9e0cb', mid: '#69aa7a', midL: '#85c193', midD: '#4f8a64', grass: '#58ad55', grassL: '#86d27a', grassD: '#3a8444', grassLip: '#2e6d3a', dirt: '#a07b55', dirtD: '#82603e', dirtL: '#b9966c', deep: '#7c5f44', deepD: '#6b5038', stone: '#a9b09d', stoneD: '#7f8778', leaf: '#3f8f52', leafL: '#69bd6e', leafD: '#2d6c42', front: '#295f3c', water: '#57aee0', waterD: '#3a83c2', haze: '#e8f7e3', trunk: '#7c5a3e', trunkD: '#5e422c', trunkL: '#997455', outline: '#3a2e22' },
    hill:   { sky: ['#8cc9ed', '#c8e8f6', '#fff1cc'], sun: '#fff4c8', far: '#c3dcb0', farL: '#d3e7c2', mid: '#9ec97c', midL: '#b7db96', midD: '#7ea760', grass: '#9ccb5a', grassL: '#c6e57b', grassD: '#74a040', grassLip: '#5f8a36', dirt: '#c29c66', dirtD: '#a17f4e', dirtL: '#d7b585', deep: '#a3875a', deepD: '#92774c', stone: '#c6bfa4', stoneD: '#9c967c', leaf: '#7fb24f', leafL: '#a9d371', leafD: '#5f933b', front: '#688f3c', water: '#63b4e8', waterD: '#4389c8', haze: '#fff6dc', trunk: '#8c6640', trunkD: '#6c4b2c', trunkL: '#ab8258', outline: '#443222' },
    nest:   { sky: ['#f0a374', '#f7c58a', '#fde8c2'], sun: '#ffe7b0', far: '#d3a47c', farL: '#e2b892', mid: '#a9744f', midL: '#c48a5e', midD: '#8a5c3e', grass: '#b98246', grassL: '#dba85e', grassD: '#8c5c2a', grassLip: '#74491f', dirt: '#7c5236', dirtD: '#64402a', dirtL: '#97694a', deep: '#664534', deepD: '#583a2c', stone: '#8d7d6c', stoneD: '#6b6052', leaf: '#d47a30', leafL: '#f0aa52', leafD: '#a85222', front: '#6a4028', water: '#e0a050', waterD: '#b87332', haze: '#fbe3c0', trunk: '#7c5236', trunkD: '#5c3b26', trunkL: '#9c6e4e', outline: '#3b2618' }
  };
  A.THEMES = THEMES;

  // ============================================================
  //  VECTOR UTILS (부드러운 캔버스 일러스트용 공용 도구)
  // ============================================================
  const U = A.U = {};
  U.OL = '#3b2a1e';
  U.rgba = (hex, a) => { const [r, g, b] = hex2rgb(hex); return `rgba(${r},${g},${b},${a})`; };
  U.lingrad = (c, x0, y0, x1, y1, stops) => { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [p, col] of stops) g.addColorStop(p, col); return g; };
  U.radgrad = (c, x0, y0, r0, x1, y1, r1, stops) => { const g = c.createRadialGradient(x0, y0, r0, x1, y1, r1); for (const [p, col] of stops) g.addColorStop(p, col); return g; };
  U.ell = (c, cx, cy, rx, ry, rot) => { c.beginPath(); c.ellipse(cx, cy, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, Math.PI * 2); };
  U.rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, Math.max(0, Math.min(r, Math.min(Math.abs(w), Math.abs(h)) / 2))); };
  // 점들을 지나는 부드러운 닫힌 곡선(blob) 경로
  U.blobPath = (c, pts) => {
    const n = pts.length;
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const m0 = mid(pts[n - 1], pts[0]);
    c.beginPath(); c.moveTo(m0[0], m0[1]);
    for (let i = 0; i < n; i++) { const p = pts[i], m = mid(p, pts[(i + 1) % n]); c.quadraticCurveTo(p[0], p[1], m[0], m[1]); }
    c.closePath();
  };
  U.fs = (c, fill, stroke, lw) => {
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1.6; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
  };
  U.stroke = (c, color, lw) => { c.strokeStyle = color; c.lineWidth = lw || 1.6; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); };
  // 둥근 사각형 + 외곽선
  U.rrFS = (c, x, y, w, h, r, fill, stroke, lw) => { U.rr(c, x, y, w, h, r); U.fs(c, fill, stroke, lw); };
  // 타원 + 외곽선
  U.ellFS = (c, cx, cy, rx, ry, rot, fill, stroke, lw) => { U.ell(c, cx, cy, rx, ry, rot); U.fs(c, fill, stroke, lw); };
  // blob + 외곽선
  U.blobFS = (c, pts, fill, stroke, lw) => { U.blobPath(c, pts); U.fs(c, fill, stroke, lw); };
  // 공 모양 그라데이션(위 밝고 아래 어두운 3-stop)
  U.ball = (c, base, light, dark, x0, y0, x1, y1) => U.lingrad(c, x0, y0, x1, y1, [[0, light], [0.5, base], [1, dark]]);
  // 부드러운 바닥 그림자
  U.shadow = (c, cx, cy, rx, ry, a) => { const g = c.createRadialGradient(cx, cy, 0, cx, cy, 1); /* placeholder to keep simple */ };
  A.buildTiles = function () { A.tiles = {}; };

  // ============================================================
  //  BACKGROUNDS (layered parallax, desaturated + atmospheric haze)
  // ============================================================
  A.drawBackground = function (ctx, theme, camX, camY, t, mapW, mapH) {
    const T = THEMES[theme] || THEMES.village;
    const W = mapW * 32, H = mapH * 32;
    const maxY = Math.max(0, H - 360);
    const cy = Math.min(camY, maxY) * 0.25;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    // ---- 하늘 (파스텔 3색 그라데이션) ----
    const g = ctx.createLinearGradient(0, 0, 0, 360);
    g.addColorStop(0, T.sky[0]); g.addColorStop(0.55, T.sky[1]); g.addColorStop(1, T.sky[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 360);
    // ---- 해 + 부드러운 빛무리 ----
    const sx = 512, sy = 76 - cy * 0.14;
    const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 130);
    glow.addColorStop(0, U.rgba(T.sun, 0.85)); glow.addColorStop(0.32, U.rgba(T.sun, 0.3)); glow.addColorStop(1, U.rgba(T.sun, 0));
    ctx.fillStyle = glow; ctx.fillRect(sx - 130, sy - 130, 260, 260);
    U.ell(ctx, sx, sy, 26, 26); ctx.fillStyle = T.sun; ctx.fill();
    // ---- 구름 (부드러운 실루엣 + 아래쪽 옅은 그림자) ----
    const cloud = (cx, cyy, sc, a) => {
      ctx.save(); ctx.globalAlpha = a;
      const pts = [[-38, 5], [-32, -7], [-16, -15], [-2, -13], [12, -20], [28, -13], [40, -1], [32, 9], [10, 13], [-16, 12]];
      U.blobPath(ctx, pts.map(([px, py]) => [cx + px * sc, cyy + py * sc]));
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.save(); ctx.clip();
      U.ell(ctx, cx + 2, cyy + 18 * sc, 46 * sc, 14 * sc); ctx.fillStyle = T.haze; ctx.globalAlpha = a * 0.5; ctx.fill();
      ctx.restore();
      U.ell(ctx, cx - 10 * sc, cyy - 9 * sc, 13 * sc, 6 * sc); ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fill();
      ctx.restore();
    };
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 250 + t * 0.004 * (1 + (i % 2) * 0.4) - camX * 0.12) % 1180 + 1180) % 1180 - 120;
      const yy = 34 + (i * 41) % 70 - cy * 0.12;
      cloud(cx, yy, 0.72 + (i % 3) * 0.2, 0.94);
    }
    // ---- 먼 능선 (부드러운 곡선 레이어) ----
    const ridge = (par, baseY, amp, wave, color, phase) => {
      const ox = -camX * par - cy * 0.15;
      ctx.beginPath(); ctx.moveTo(-10, 360); ctx.lineTo(-10, baseY);
      for (let x = -10; x <= 650; x += 18) {
        const y = baseY - Math.sin((x + ox) * wave + phase) * amp - Math.sin((x + ox) * wave * 2.3 + phase * 1.7) * amp * 0.32;
        ctx.lineTo(x, Math.round(y * 10) / 10);
      }
      ctx.lineTo(650, 360); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
    };
    if (theme === 'forest') {
      ridge(0.05, 258, 34, 0.011, T.far, 0.4);
      ridge(0.11, 286, 24, 0.016, T.farL, 2.1);
    } else if (theme === 'nest') {
      ridge(0.05, 250, 40, 0.009, T.far, 1.2);
      ridge(0.11, 288, 24, 0.013, T.farL, 3.4);
    } else {
      ridge(0.04, 256, 46, 0.008, T.far, 0.8);
      ridge(0.09, 286, 30, 0.012, T.farL, 2.7);
    }
    // ---- 수평선 대기 원근 안개 ----
    const hz = ctx.createLinearGradient(0, 190, 0, 325);
    hz.addColorStop(0, U.rgba(T.haze, 0)); hz.addColorStop(0.65, U.rgba(T.haze, 0.4)); hz.addColorStop(1, U.rgba(T.haze, 0));
    ctx.fillStyle = hz; ctx.fillRect(0, 190, 640, 135);

    // ---- 중경 언덕 + 작은 마을/숲 실루엣 ----
    const mx = camX * 0.35, my = cy * 0.5;
    const hillPath = (x0, base, w, h, color) => {
      ctx.beginPath(); ctx.moveTo(x0 - w, 360);
      ctx.quadraticCurveTo(x0 - w * 0.55, base - h, x0 - w * 0.05, base - h * 0.98);
      ctx.quadraticCurveTo(x0 + w * 0.45, base - h * 0.92, x0 + w, 360); ctx.closePath();
      ctx.fillStyle = color; ctx.fill();
    };
    for (let i = 0; i < 8; i++) {
      const hx = ((i * 280 - mx) % 2240 + 2240) % 2240 - 160;
      hillPath(hx, 352 - my, 195, 92, T.mid);
      hillPath(hx + 72, 344 - my, 150, 62, T.midL);
      const bx = hx + 26, by = 352 - my - 80;
      if (theme === 'village' || theme === 'hill') {
        if (i % 2 === 0) {
          ctx.fillStyle = T.midD; U.rr(ctx, bx, by, 26, 18, 3); ctx.fill();
          ctx.fillStyle = T.midL; ctx.beginPath(); ctx.moveTo(bx - 4, by + 1); ctx.lineTo(bx + 13, by - 12); ctx.lineTo(bx + 30, by + 1); ctx.closePath(); ctx.fill();
        } else {
          ctx.fillStyle = T.midD; U.rr(ctx, bx + 8, by + 4, 5, 18, 2); ctx.fill();
          U.ell(ctx, bx + 10, by - 1, 19, 16); ctx.fillStyle = T.midD; ctx.fill();
          U.ell(ctx, bx + 4, by - 7, 12, 9); ctx.fillStyle = T.midL; ctx.fill();
        }
      } else {
        ctx.fillStyle = T.midD; U.rr(ctx, bx + 8, by + 4, 5, 20, 2); ctx.fill();
        U.ell(ctx, bx + 10, by - 2, 21, 18); ctx.fillStyle = T.midD; ctx.fill();
        U.ell(ctx, bx + 4, by - 9, 13, 10); ctx.fillStyle = T.midL; ctx.fill();
      }
    }
    if (theme === 'hill') {
      for (let i = 0; i < 2; i++) {
        const wx = ((i * 900 - mx + 260) % 2050 + 2050) % 2050 - 100, wy = 236 - my;
        ctx.fillStyle = '#f2e7cf'; U.rr(ctx, wx - 6, wy, 12, 56, 3); ctx.fill();
        ctx.fillStyle = '#d6c8ac'; U.rr(ctx, wx + 1, wy, 4, 56, 2); ctx.fill();
        ctx.fillStyle = T.midD; ctx.beginPath(); ctx.moveTo(wx - 9, wy + 1); ctx.lineTo(wx, wy - 10); ctx.lineTo(wx + 9, wy + 1); ctx.closePath(); ctx.fill();
        ctx.save(); ctx.translate(wx, wy + 2); ctx.rotate(t / 5200 + i * 1.3);
        for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.fillStyle = '#fcf4e2'; U.rr(ctx, 2, -2.5, 22, 5, 2); ctx.fill(); }
        ctx.restore();
        ctx.fillStyle = '#8a6238'; U.ell(ctx, wx, wy + 2, 2.5, 2.5); ctx.fill();
      }
    }
    // ---- 부드러운 빛줄기 (숲·언덕) ----
    if (theme === 'forest' || theme === 'hill') {
      ctx.save(); ctx.globalAlpha = 0.1;
      for (let i = 0; i < 3; i++) {
        const rx = ((i * 240 + 90 - camX * 0.18) % 960 + 960) % 960 - 140;
        const lg = ctx.createLinearGradient(rx, 0, rx - 70, 330);
        lg.addColorStop(0, '#fff8d0'); lg.addColorStop(1, 'rgba(255,248,208,0)');
        ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx + 46, 0); ctx.lineTo(rx - 30, 330); ctx.lineTo(rx - 110, 330); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  };
  A.drawForeground = function (ctx, theme, camX, camY, t, mapW, mapH) {
    const T = THEMES[theme] || THEMES.village;
    const kind = (AK.MAPS && AK.MAPS[theme] && AK.MAPS[theme].ambient) || 'petals';
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const seed = i * 137.3 + 11;
      let px, py, col, rot;
      if (kind === 'petals') { px = ((seed + t * 0.012 - camX * 0.9) % 700 + 700) % 700 - 30; py = ((seed * 1.7 + t * 0.016) % 240) - 8 + Math.sin(t / 800 + i) * 7; col = i % 2 ? '#ffd9e6' : '#fff3f7'; rot = t / 900 + i; }
      else if (kind === 'spores') { px = ((seed + Math.sin(t / 1100 + i) * 18 - camX * 0.9) % 700 + 700) % 700 - 30; py = 24 + ((seed * 1.3 - t * 0.006) % 220 + 220) % 220; col = i % 2 ? '#fff2a8' : '#d8f6b8'; rot = 0; }
      else if (kind === 'wind') { px = ((seed * 2 + t * 0.16 - camX * 0.9) % 760 + 760) % 760 - 40; py = 30 + (seed * 1.1) % 186 + Math.sin(t / 800 + i) * 8; col = i % 2 ? '#fff0a8' : '#e2f2d0'; rot = t / 600 + i; }
      else { px = ((seed + Math.sin(t / 1000 + i) * 20 - camX * 0.9) % 700 + 700) % 700 - 30; py = ((seed * 1.5 + t * 0.02) % 230) - 6; col = i % 2 ? '#f0b060' : '#e08a4e'; rot = t / 700 + i; }
      ctx.save(); ctx.translate(px, py); ctx.rotate(rot); ctx.globalAlpha = 0.55;
      ctx.fillStyle = col; U.ell(ctx, 0, 0, 3.2, 1.8); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    const bg = ctx.createLinearGradient(0, 296, 0, 360);
    bg.addColorStop(0, 'rgba(30,18,8,0)'); bg.addColorStop(1, 'rgba(30,18,8,0.18)');
    ctx.fillStyle = bg; ctx.fillRect(0, 296, 640, 64);
  };

  // ============================================================
  //  HERO (48 x 64 chibi, 2.5 head) — frames generated per anim/gear
  // ============================================================
  const HEAD_ANIMS = {
    idle: 4, walk: 6, run: 8, jump: 2, fall: 2, attack: 5, q: 6, e: 6, r: 6, f: 4, hurt: 3, climb: 4, sit: 4, dead: 2,
  };
  A.ANIM_FRAMES = (anim) => HEAD_ANIMS[anim] || 1;

  const GEAR_COL = {
    top_cloth: { main: '#c8864a', trim: '#f0d090', sleeve: '#f4e8cc', desc: '수련복' },
    top_leather: { main: '#a06a3a', trim: '#e0b06a', sleeve: '#e8d0a8', desc: '가죽 갑옷' },
    top_iron: { main: '#b8c4d4', trim: '#e8f0f8', sleeve: '#8a98ac', desc: '강철 판금' },
    top_guardian: { main: '#4f8a4a', trim: '#f0c85a', sleeve: '#8fd07a', desc: '수호자의 갑옷' },
    pants_cloth: '#8a6a4a', pants_leather: '#7a5a3a', pants_iron: '#8a94a6',
    shoes_cloth: '#7a5232', shoes_leather: '#5c3a22', shoes_wind: '#4a9a8a',
    gloves_cloth: '#e8d8b8', gloves_leather: '#8a5a32', gloves_iron: '#a8b4c4',
    cloak_init: '#5aa84a', cloak_forest: '#3f8a5a', cape_hero: '#d84a4a',
  };
  const WEAPON = {
    wood: { name: 'wood', blade: '#d09a4a', edge: '#f4cc80', guard: '#8a5a2a', grip: '#6a4220', gem: null },
    iron: { name: 'iron', blade: '#c8d4e4', edge: '#f4f8ff', guard: '#c8a04a', grip: '#5a3a22', gem: '#4a9aff' },
    forest: { name: 'forest', blade: '#7fd87a', edge: '#d8ffcc', guard: '#c8a04a', grip: '#3f6a32', gem: '#3fbf5a' },
    knight: { name: 'knight', blade: '#e0e8f8', edge: '#ffffff', guard: '#e0b84a', grip: '#3a4a6a', gem: '#4a7aff' },
    hero: { name: 'hero', blade: '#ffe07a', edge: '#fff8d0', guard: '#f0a828', grip: '#c84a3a', gem: '#ff5a4a' },
    morgan: { name: 'morgan', blade: '#9a6a2a', edge: '#ffd86a', guard: '#6a8a3a', grip: '#5a3a1a', gem: '#7fe06a', leaf: true },
  };
  A.WEAPON = WEAPON;

  A.defaultGear = function () {
    return {
      weapon: 'wood', helmet: null, top: 'top_cloth', pants: 'pants_cloth', gloves: 'gloves_cloth',
      shoes: 'shoes_cloth', cape: null, necklace: null, ring: null,
    };
  };
  // save state → visual gear
  A.gearFromEquip = function (equip) {
    const g = A.defaultGear();
    for (const slot in equip) {
      const id = equip[slot]; if (!id || !AK.ITEMS[id]) continue;
      const look = AK.ITEMS[id].look;
      if (slot === 'weapon') g.weapon = look;
      else if (slot === 'helmet') g.helmet = look;
      else if (slot === 'armor') g.top = look;
      else if (slot === 'pants') g.pants = look;
      else if (slot === 'gloves') g.gloves = look;
      else if (slot === 'shoes') g.shoes = look;
      else if (slot === 'cape') g.cape = look;
      else if (slot === 'necklace') g.necklace = look;
      else if (slot === 'ring') g.ring = look;
    }
    return g;
  };

  function pose(anim, f) {
    const p = { bob: 0, lean: 0, legA: 0, legB: 0, armSwing: 0, wAngle: -35, wOffX: 0, wOffY: 0, squash: 1, headY: 0, blink: false, capeSway: 0, shield: false, spin: 0, armRaise: 0 };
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
      case 'e': {
        const set = [-90, -30, 30, 90, 30, -30];
        p.wAngle = set[Math.min(5, f)]; p.spin = [0.5, 0.9, 1, 0.9, 0.5, 0.8][Math.min(5, f)]; p.bob = -1; p.legA = 2; p.legB = -2; p.capeSway = 4; break;
      }
      case 'r': {
        p.lean = 7; p.wAngle = [10, 6, 4, 4, 6, 0][Math.min(5, f)]; p.wOffX = 4; p.wOffY = 1; p.legA = 5; p.legB = -5; p.armSwing = -5; p.capeSway = 6; break;
      }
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
    const rad = angleDeg * Math.PI / 180;
    const len = 25 * (scale || 1);
    const dx = Math.cos(rad), dy = Math.sin(rad);
    const px = -dy, py = dx;
    // grip + pommel first (behind blade)
    for (let k = 1; k <= 3; k++) P(x, hx - dx * k * 1.8 - 1, hy - dy * k * 1.8 - 1, 3, 3, k === 3 ? w.guard : w.grip);
    P(x, hx - dx * 7.4 - 1, hy - dy * 7.4 - 1, 3, 3, w.guard);
    // blade (stair-stepped pixel blocks)
    for (let i = 3; i < len; i += 1.25) {
      const bx = hx + dx * i, by = hy + dy * i;
      const tip = i > len - 4;
      P(x, bx - 1.5, by - 1.5, 3, 3, tip ? w.edge : w.blade);
      P(x, bx + px * 1.4 - 0.5, by + py * 1.4 - 0.5, 2, 2, w.edge);
      if (!tip && i % 3 < 1.0) P(x, bx - 1.5, by - 1.5, 1, 1, shade(w.blade, 0.25));
    }
    // crossguard
    for (let k = -2; k <= 2; k++) P(x, hx + px * k * 1.7 - 1, hy + py * k * 1.7 - 1, 3, 3, k < 0 ? w.guard : shade(w.guard, -0.2));
    if (w.gem) P(x, hx - 1, hy - 1, 3, 3, w.gem);
    // leaf accents for morgan blade
    if (w.leaf) {
      for (let i = 6; i < len - 4; i += 8) {
        const bx = hx + dx * i, by = hy + dy * i;
        P(x, bx + px * 3.4 - 1, by + py * 3.4 - 1, 3, 3, '#7fe06a'); P(x, bx + px * 4.4, by + py * 4.4, 2, 2, '#d8ff8a');
      }
    }
  }

  const HERO_OUTLINE = '#3b2413';
  function heroFrameRaw(anim, f, gear, hairC) {
    const [c, x] = mk(48, 64);
    const p = pose(anim, f);
    const topC = GEAR_COL[gear.top] || GEAR_COL.top_cloth;
    const pantsC = GEAR_COL[gear.pants] || '#8a6a4a';
    const bootsC = GEAR_COL[gear.shoes] || '#7a5232';
    const gloveC = GEAR_COL[gear.gloves] || '#e8d8b8';
    const capeC = gear.cape ? GEAR_COL[gear.cape] : null;
    const skin = '#ffd9b4', skinD = '#e5ab84', skinL = '#ffead2';
    const hair = hairC ? hairC.hair : '#8a5a2a', hairL = hairC ? hairC.hairL : '#b8844a', hairD = hairC ? hairC.hairD : '#5c3818';
    const cx = 24 + p.lean;
    const bobY = p.bob;
    const feetY = 61;
    const spinS = p.spin ? Math.max(0.45, Math.abs(p.spin)) : 1;

    // -------- cape (behind body) --------
    if (capeC && anim !== 'climb') {
      const sway = p.capeSway;
      P(x, cx - 12 + sway, 29 + bobY, 10, 22, shade(capeC, -0.18));
      P(x, cx - 13 + sway * 1.5, 41 + bobY, 12, 13, capeC);
      P(x, cx - 14 + sway * 2, 52 + bobY, 13, 4, shade(capeC, -0.3));
      P(x, cx - 11 + sway, 30 + bobY, 2, 20, shade(capeC, 0.24));
      P(x, cx - 6 + sway, 37 + bobY, 1, 13, shade(capeC, -0.12));
    }

    // -------- legs --------
    const legBaseY = 50 + bobY;
    const legAX = cx - 8, legBX = cx + 2;
    const laX = legAX + Math.round(p.legA * 0.3), laY = legBaseY + Math.max(0, -p.legA), laH = 9 - Math.min(3, Math.abs(p.legA) * 0.4);
    const lbX = legBX + Math.round(p.legB * 0.3), lbY = legBaseY + Math.max(0, -p.legB), lbH = 9 - Math.min(3, Math.abs(p.legB) * 0.4);
    P(x, laX, laY, 6, laH, pantsC); P(x, laX, laY, 1, laH, shade(pantsC, 0.22)); P(x, laX + 4, laY, 2, laH, shade(pantsC, -0.16));
    P(x, lbX, lbY, 6, lbH, shade(pantsC, -0.1)); P(x, lbX + 4, lbY, 2, lbH, shade(pantsC, -0.24));
    if (gear.pants === 'pants_iron') { P(x, laX, laY + 3, 6, 1, '#e8f0f8'); P(x, lbX, lbY + 3, 6, 1, '#c8d4e0'); }
    // boots
    const bootOffA = Math.round(p.legA * 0.7), bootOffB = Math.round(p.legB * 0.7);
    P(x, legAX - 2 + bootOffA, feetY - 5, 8, 5, bootsC); P(x, legAX - 2 + bootOffA, feetY - 5, 8, 2, shade(bootsC, 0.28)); P(x, legAX - 2 + bootOffA, feetY - 1, 8, 1, shade(bootsC, -0.4));
    P(x, legBX - 2 + bootOffB, feetY - 5, 8, 5, shade(bootsC, -0.1)); P(x, legBX - 2 + bootOffB, feetY - 5, 8, 2, shade(bootsC, 0.2)); P(x, legBX - 2 + bootOffB, feetY - 1, 8, 1, shade(bootsC, -0.45));
    if (gear.shoes === 'shoes_wind') { P(x, legAX - 1 + bootOffA, feetY - 4, 2, 2, '#d8fff4'); P(x, legBX - 1 + bootOffB, feetY - 4, 2, 2, '#d8fff4'); }
    if (anim === 'sit') { P(x, cx - 8, 50 + bobY, 18, 6, pantsC); P(x, cx - 11, 54 + bobY, 7, 5, bootsC); P(x, cx + 8, 54 + bobY, 7, 5, shade(bootsC, -0.12)); }

    // -------- torso --------
    const torX = cx - 9 * spinS, torW = 18 * spinS;
    P(x, torX, 31 + bobY, torW, 19, topC.main);
    P(x, torX, 31 + bobY, torW, 3, shade(topC.main, 0.3));
    P(x, torX + torW - 3, 31 + bobY, 3, 19, shade(topC.main, -0.25));
    P(x, torX, 32 + bobY, 2, 16, shade(topC.main, 0.16));
    // collar
    P(x, cx - 4, 31 + bobY, 8, 3, topC.sleeve); P(x, cx - 1, 34 + bobY, 2, 3, shade(topC.main, -0.32));
    // belt + buckle
    P(x, torX, 44 + bobY, torW, 3, '#6a4424'); P(x, torX, 44 + bobY, torW, 1, '#8a5c34');
    P(x, cx - 2, 43 + bobY, 5, 5, '#f0c84a'); P(x, cx - 1, 44 + bobY, 3, 3, '#c89a2a'); P(x, cx - 1, 44 + bobY, 1, 1, '#fff0b0');
    // hem
    P(x, torX + 1, 47 + bobY, torW - 2, 3, shade(topC.main, -0.12));

    // armor trim details
    if (gear.top === 'top_iron' || gear.top === 'top_guardian') {
      P(x, cx - 11, 32 + bobY, 5, 4, topC.trim); P(x, cx + 6, 32 + bobY, 5, 4, topC.trim); // pauldrons
      P(x, cx - 11, 35 + bobY, 5, 1, shade(topC.trim, -0.25)); P(x, cx + 6, 35 + bobY, 5, 1, shade(topC.trim, -0.25));
      P(x, cx - 1, 35 + bobY, 2, 8, topC.trim);
      P(x, torX, 41 + bobY, torW, 1, topC.trim);
      if (gear.top === 'top_guardian') { P(x, cx - 5, 37 + bobY, 3, 3, '#f0c85a'); P(x, cx + 2, 37 + bobY, 3, 3, '#f0c85a'); }
    } else if (gear.top === 'top_leather') {
      P(x, cx - 7, 34 + bobY, 2, 10, topC.trim); P(x, cx + 5, 34 + bobY, 2, 10, topC.trim); P(x, cx - 7, 37 + bobY, 14, 1, topC.trim);
      P(x, cx - 3, 39 + bobY, 6, 3, shade(topC.main, -0.18));
    } else {
      // cloth tunic sash
      P(x, cx - 9, 39 + bobY, 3, 1, topC.trim); P(x, cx + 6, 39 + bobY, 3, 1, topC.trim);
    }

    // -------- arms --------
    const armA = p.armSwing;
    const bax = cx - 14 + Math.round(-armA * 0.4), bay = 34 + bobY + Math.round(armA * 0.3);
    P(x, bax, bay, 5, 9, shade(topC.sleeve, -0.15));
    P(x, bax, bay + 8, 5, 4, shade(gloveC, -0.12)); P(x, bax, bay + 8, 5, 1, shade(gloveC, 0.2));
    // front arm (holds weapon)
    P(x, cx + 9, 34 + bobY, 5, 9, topC.sleeve);
    P(x, cx + 9, 34 + bobY, 1, 9, shade(topC.sleeve, 0.28));
    P(x, cx + 9, 42 + bobY, 5, 4, gloveC); P(x, cx + 9, 42 + bobY, 5, 1, shade(gloveC, 0.28));
    if (gear.gloves === 'gloves_iron') { P(x, cx + 9, 42 + bobY, 5, 1, '#e8f0fa'); P(x, bax, bay + 8, 5, 1, '#e8f0fa'); }
    const hx = cx + 11, hy = 40 + bobY + Math.round(p.wOffY);

    // -------- head --------
    const hdx = cx, hdy = 2 + bobY + p.headY;
    // ears
    P(x, hdx - 14, hdy + 15, 3, 5, skin); P(x, hdx - 14, hdy + 16, 1, 2, shade(skin, -0.18));
    P(x, hdx + 11, hdy + 15, 3, 5, skinD);
    // face with shaded rim
    ell(x, hdx, hdy + 15, 12.8, 12.6, skinD);
    ell(x, hdx - 1, hdy + 14.4, 11.9, 11.9, skin);
    // forehead highlight
    P(x, hdx - 8, hdy + 14, 5, 1, skinL);
    const helmet = gear.helmet;
    if (anim === 'climb') {
      // back of head when climbing
      ell(x, hdx, hdy + 12, 12.6, 11.8, hair);
      ell(x, hdx, hdy + 7, 13.5, 9, hair);
      P(x, hdx - 8, hdy + 3, 8, 2, hairL); P(x, hdx + 1, hdy + 2, 6, 2, hairL);
      P(x, hdx - 11, hdy + 14, 3, 8, hairD); P(x, hdx + 9, hdy + 14, 3, 8, hairD);
    } else {
      if (!helmet || helmet === 'cap_cloth' || helmet === 'cap_leather') {
        ell(x, hdx, hdy + 8, 14, 10, hairD);
        ell(x, hdx, hdy + 7, 13.2, 9, hair);
        P(x, hdx - 8, hdy + 2, 6, 2, hairL); P(x, hdx + 1, hdy + 1, 7, 2, hairL); P(x, hdx - 3, hdy + 6, 4, 1, hairL);
        // bangs
        P(x, hdx - 11, hdy + 10, 22, 5, hair);
        P(x, hdx - 11, hdy + 15, 4, 3, hair); P(x, hdx - 4, hdy + 15, 3, 3, hair); P(x, hdx, hdy + 15, 4, 2, hair); P(x, hdx + 7, hdy + 15, 4, 3, hair);
        P(x, hdx - 12, hdy + 9, 2, 6, hairD); P(x, hdx + 10, hdy + 9, 2, 6, hairD);
        P(x, hdx - 13, hdy + 12, 2, 6, hair); P(x, hdx + 11, hdy + 12, 2, 6, hairD);
        // ahoge
        P(x, hdx + 1, hdy - 2, 2, 3, hair); P(x, hdx + 3, hdy - 2, 3, 2, hairL); P(x, hdx - 1, hdy + 0, 2, 2, hair);
      }
      // eyes
      const eyeY = hdy + 15;
      if (p.blink || anim === 'hurt') {
        P(x, hdx - 8, eyeY + 3, 5, 2, '#3a2a1e'); P(x, hdx + 3, eyeY + 3, 5, 2, '#3a2a1e');
      } else {
        P(x, hdx - 8, eyeY, 5, 7, '#33241a'); P(x, hdx + 3, eyeY, 5, 7, '#33241a');
        P(x, hdx - 7, eyeY + 1, 3, 5, '#3a6ad0'); P(x, hdx + 4, eyeY + 1, 3, 5, '#3a6ad0');
        P(x, hdx - 7, eyeY + 4, 3, 2, '#6aa8f4'); P(x, hdx + 4, eyeY + 4, 3, 2, '#6aa8f4');
        P(x, hdx - 6, eyeY + 2, 1, 2, '#1e2f58'); P(x, hdx + 5, eyeY + 2, 1, 2, '#1e2f58');
        P(x, hdx - 8, eyeY, 2, 2, '#ffffff'); P(x, hdx + 3, eyeY, 2, 2, '#ffffff');
        P(x, hdx - 6, eyeY + 5, 1, 1, '#d8f0ff'); P(x, hdx + 5, eyeY + 5, 1, 1, '#d8f0ff');
      }
      // brows, blush, mouth
      P(x, hdx - 8, eyeY - 3, 5, 1, hairD); P(x, hdx + 3, eyeY - 3, 5, 1, hairD);
      P(x, hdx - 11, eyeY + 5, 3, 2, '#ffb4a4'); P(x, hdx + 8, eyeY + 5, 3, 2, '#ffb4a4');
      if (anim === 'attack' || anim === 'q' || anim === 'e' || anim === 'r') P(x, hdx - 2, eyeY + 8, 4, 2, '#8a3a2a');
      else { P(x, hdx - 1, eyeY + 8, 3, 1, '#a05a44'); }
      // helmets / caps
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

    // -------- shield (guard pose) --------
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
    // -------- weapon --------
    if (anim !== 'climb') drawSword(x, gear.weapon, hx + p.wOffX, hy, p.wAngle);
    // necklace / ring accents
    if (gear.necklace) { P(x, cx - 2, 32 + bobY, 4, 3, gear.necklace === 'neck_silver' ? '#d8e0f0' : '#b07a3c'); P(x, cx - 1, 34 + bobY, 2, 1, '#fff4c8'); }
    if (gear.ring) { P(x, cx + 9, 44 + bobY, 3, 2, gear.ring === 'ring_ruby' ? '#e84a5a' : (gear.ring === 'ring_guard' ? '#5aa0e0' : '#e8a04a')); }

    return addOutline(c, HERO_OUTLINE);
  }

  const heroCache = new Map();
  A.heroFrame = function (anim, f, gear) {
    const gk = [gear.weapon, gear.helmet, gear.top, gear.pants, gear.gloves, gear.shoes, gear.cape, gear.necklace, gear.ring].join(',');
    const key = anim + '|' + f + '|' + gk;
    if (heroCache.has(key)) return heroCache.get(key);
    if (heroCache.size > 700) heroCache.clear();
    const c = heroFrameRaw(anim, f, gear);
    heroCache.set(key, c);
    return c;
  };

  // NPC portrait + world sprite
  const NPC_LOOKS = {
    guild:  { gear: { weapon: 'hero', helmet: 'helm_iron', top: 'top_guardian', pants: 'pants_iron', gloves: 'gloves_iron', shoes: 'shoes_leather', cape: 'cape_hero', necklace: 'neck_silver', ring: 'ring_ruby' }, hair: '#c8c8d0', title: '길드장' },
    ben:    { gear: { weapon: 'iron', helmet: 'cap_leather', top: 'top_leather', pants: 'pants_leather', gloves: 'gloves_leather', shoes: 'shoes_leather', cape: 'cloak_init', necklace: null, ring: null }, hair: '#5a3a22', title: '무기 상인' },
    ria:    { gear: { weapon: null, helmet: 'cap_cloth', top: 'top_cloth', pants: 'pants_cloth', gloves: 'gloves_cloth', shoes: 'shoes_cloth', cape: 'cloak_forest', necklace: 'neck_silver', ring: null }, hair: '#c86a3a', title: '방어구 상인' },
    gold:   { gear: { weapon: 'morgan', helmet: 'cap_leather', top: 'top_leather', pants: 'pants_leather', gloves: 'gloves_iron', shoes: 'shoes_leather', cape: null, necklace: null, ring: null }, hair: '#3a2a22', title: '대장장이' },
    sophie: { gear: { weapon: null, helmet: 'cap_cloth', top: 'top_cloth', pants: 'pants_cloth', gloves: 'gloves_cloth', shoes: 'shoes_cloth', cape: 'cloak_forest', necklace: 'neck_wood', ring: 'ring_copper' }, hair: '#e8b04a', title: '안내인' },
    toto:   { gear: { weapon: null, helmet: 'cap_cloth', top: 'top_leather', pants: 'pants_cloth', gloves: 'gloves_cloth', shoes: 'shoes_cloth', cape: 'cloak_init', necklace: null, ring: null }, hair: '#7a9a3a', title: '안내인' },
    bin:    { gear: { weapon: null, helmet: 'cap_leather', top: 'top_cloth', pants: 'pants_leather', gloves: 'gloves_cloth', shoes: 'shoes_wind', cape: 'cloak_forest', necklace: null, ring: null }, hair: '#4a6a9a', title: '안내인' },
  };
  A.NPC_LOOKS = NPC_LOOKS;
  A.npcFrame = function (lookId, f) {
    const L = NPC_LOOKS[lookId] || NPC_LOOKS.sophie;
    const key = 'npc|' + lookId + '|' + f;
    if (heroCache.has(key)) return heroCache.get(key);
    const g = Object.assign({}, L.gear, { weapon: L.gear.weapon ? L.gear.weapon : 'none' });
    const hc = { hair: L.hair, hairL: shade(L.hair, 0.28), hairD: shade(L.hair, -0.28) };
    const c = heroFrameRaw('idle', f % 4, g, hc);
    heroCache.set(key, c);
    return c;
  };
  A.portrait = function (lookId) {
    const gbk = lookId === 'hero' && AK.ART_GEAR ? Object.values(AK.ART_GEAR).join(',') : '';
    const key = 'portrait|' + lookId + '|' + gbk;
    if (heroCache.has(key)) return heroCache.get(key);
    const [c, x] = mk(64, 64);
    // warm parchment backdrop with soft vignette
    const bg = x.createLinearGradient(0, 0, 0, 64);
    bg.addColorStop(0, '#fbf2dc'); bg.addColorStop(1, '#ecd6aa');
    x.fillStyle = bg; x.fillRect(0, 0, 64, 64);
    const vg = x.createRadialGradient(32, 26, 6, 32, 30, 46);
    vg.addColorStop(0, 'rgba(255,255,240,0.5)'); vg.addColorStop(1, 'rgba(150,110,60,0.28)');
    x.fillStyle = vg; x.fillRect(0, 0, 64, 64);
    let frame;
    if (lookId === 'hero') frame = A.heroFrame('idle', 0, AK.ART_GEAR ? AK.ART_GEAR : A.defaultGear());
    else frame = A.npcFrame(lookId, 0);
    x.imageSmoothingEnabled = false;
    x.drawImage(frame, 5, 0, 38, 38, 3, 5, 58, 58);
    heroCache.set(key, c);
    return c;
  };

  // ============================================================
  //  MONSTERS — 부드러운 벡터 일러스트 (feet-center origin)
  // ============================================================
  const MON_OL = '#33261c';
  function monsterBody(ctx, type, t, opt) {
    const state = opt.state || 'idle', animT = opt.animT || 0;
    const OL = MON_OL;
    const fs = (fill, lw) => { ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = lw || 2.4; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke(); };
    const eye = (x, y, r, dark, light) => {
      U.ell(ctx, x, y, r, r * 1.15); ctx.fillStyle = dark; ctx.fill();
      U.ell(ctx, x, y + r * 0.38, r * 0.66, r * 0.5); ctx.fillStyle = light; ctx.fill();
      U.ell(ctx, x - r * 0.32, y - r * 0.42, r * 0.44, r * 0.44); ctx.fillStyle = '#ffffff'; ctx.fill();
      U.ell(ctx, x + r * 0.36, y + r * 0.38, r * 0.2, r * 0.2); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill();
    };
    const blush = (x, y, rx, ry) => { U.ell(ctx, x, y, rx || 3, ry || 1.8); ctx.fillStyle = 'rgba(255,130,140,.42)'; ctx.fill(); };
    switch (type) {
      case 'slime': {
        const hop = Math.max(0, Math.sin(animT * 6));
        const sq = state === 'move' ? 1 + hop * 0.12 : 1 + Math.sin(t / 600) * 0.03;
        const w = 17 * sq, h = 14 / sq;
        const top = -h * 2;
        // 새싹
        ctx.beginPath(); ctx.moveTo(0, top + 3); ctx.quadraticCurveTo(-1, top - 3, 1, top - 7); U.stroke(ctx, OL, 5);
        ctx.beginPath(); ctx.moveTo(0, top + 3); ctx.quadraticCurveTo(-1, top - 3, 1, top - 7); U.stroke(ctx, '#5fae4a', 2.2);
        U.ellFS(ctx, 6.5, top - 8, 6.5, 3.8, -0.5, U.lingrad(ctx, 0, top - 12, 10, top - 4, [[0, '#b0ee90'], [1, '#5fbe4e']]), OL, 2);
        // 몸통
        ctx.beginPath(); ctx.moveTo(-w, 0);
        ctx.bezierCurveTo(-w * 1.06, -h * 1.6, -w * 0.55, -h * 2.12, 0, -h * 2.12);
        ctx.bezierCurveTo(w * 0.55, -h * 2.12, w * 1.06, -h * 1.6, w, 0); ctx.closePath();
        fs(U.lingrad(ctx, 0, -h * 2.1, 0, 0, [[0, '#b6f096'], [0.5, '#64c254'], [1, '#3f9442']]));
        // 광택
        U.ell(ctx, -w * 0.42, -h * 1.45, w * 0.28, h * 0.26, -0.5); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fill();
        U.ell(ctx, w * 0.42, -h * 0.55, w * 0.18, h * 0.14, -0.4); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
        // 얼굴
        eye(-6, -h - 2, 2.9, '#1f3a1c', '#5fbe52'); eye(6, -h - 2, 2.9, '#1f3a1c', '#5fbe52');
        blush(-10.5, -h + 2.5, 3, 1.8); blush(10.5, -h + 2.5, 3, 1.8);
        ctx.beginPath(); ctx.arc(0, -h + 1, 3, 0.2, Math.PI - 0.2); U.stroke(ctx, '#245a22', 1.8);
        break;
      }
      case 'snail': {
        const stretch = state === 'attack' ? 4 : Math.sin(t / 700) * 1.6;
        // 몸통
        U.ell(ctx, -2 + stretch, -6, 18, 6.5); fs(U.lingrad(ctx, 0, -12, 0, 0, [[0, '#fff0cc'], [0.6, '#f2dba6'], [1, '#d8b87c']]));
        // 더듬이
        for (const [sx, sy] of [[-15, -21], [-7, -23]]) {
          ctx.beginPath(); ctx.moveTo(sx + stretch + 1, -8); ctx.quadraticCurveTo(sx + stretch - 1, sy + 5, sx + stretch, sy); U.stroke(ctx, OL, 5);
          ctx.beginPath(); ctx.moveTo(sx + stretch + 1, -8); ctx.quadraticCurveTo(sx + stretch - 1, sy + 5, sx + stretch, sy); U.stroke(ctx, '#f0d9a4', 2.2);
          U.ellFS(ctx, sx + stretch, sy - 1, 3.2, 3.2, 0, '#ffffff', OL, 1.8);
          U.ell(ctx, sx + stretch + 0.8, sy - 1.2, 1.3, 1.4); ctx.fillStyle = '#33241a'; ctx.fill();
          U.ell(ctx, sx + stretch + 0.2, sy - 2, 0.6, 0.6); ctx.fillStyle = '#fff'; ctx.fill();
        }
        blush(-13 + stretch, -11, 2.6, 1.5);
        ctx.beginPath(); ctx.arc(-10 + stretch, -11, 2.2, 0.2, Math.PI - 0.5); U.stroke(ctx, '#b87848', 1.4);
        // 껍데기
        U.ell(ctx, 7, -17, 15.5, 15); fs(U.radgrad(ctx, 2, -24, 2, 7, -15, 18, [[0, '#ffd28c'], [0.45, '#f2964c'], [1, '#c2602a']]));
        ctx.beginPath(); ctx.arc(7, -17, 9.5, -0.8, 2.6); U.stroke(ctx, '#b85524', 2.2);
        ctx.beginPath(); ctx.arc(6, -17, 4.2, 0.3, 3.2); U.stroke(ctx, '#b85524', 2.2);
        U.ell(ctx, 1, -25, 4.5, 2.4, -0.5); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill();
        break;
      }
      case 'mushroom': {
        const bob = Math.sin(t / 480) * 1.4;
        const shoot = state === 'attack' ? Math.max(0, 1 - Math.abs(animT - 0.15) * 6) : 0;
        const capY = -22 + bob - shoot * 2;
        // 줄기
        U.rrFS(ctx, -8, -22 + bob, 16, 22, 7, U.lingrad(ctx, -8, 0, 8, 0, [[0, '#fff2d8'], [0.6, '#eedcba'], [1, '#d2ba92']]), OL, 2.4);
        // 얼굴
        eye(-4.2, -13 + bob, 2.2, '#3a2418', '#8a5a34'); eye(4.2, -13 + bob, 2.2, '#3a2418', '#8a5a34');
        blush(-7, -9.5 + bob, 2.4, 1.4); blush(7, -9.5 + bob, 2.4, 1.4);
        ctx.beginPath(); ctx.arc(0, -10 + bob, 2.4, 0.2, Math.PI - 0.2); U.stroke(ctx, '#8a3a2a', 1.6);
        // 갓
        ctx.beginPath(); ctx.moveTo(-19.5, capY + 2);
        ctx.bezierCurveTo(-21, capY - 10, -10, capY - 17, 0, capY - 17);
        ctx.bezierCurveTo(10, capY - 17, 21, capY - 10, 19.5, capY + 2);
        ctx.quadraticCurveTo(0, capY + 8, -19.5, capY + 2); ctx.closePath();
        fs(U.lingrad(ctx, 0, capY - 17, 0, capY + 6, [[0, '#ff8a6c'], [0.5, '#e8563e'], [1, '#c23a2c']]));
        U.ell(ctx, 0, capY + 3, 14, 2.8); ctx.fillStyle = '#f4e2c0'; ctx.fill();
        const spot = (x, y, rx, ry, rot) => { U.ell(ctx, x, capY + y, rx, ry, rot); ctx.fillStyle = '#fff3df'; ctx.fill(); U.ell(ctx, x + rx * 0.2, capY + y + ry * 0.25, rx * 0.5, ry * 0.5); ctx.fillStyle = 'rgba(220,190,150,.5)'; ctx.fill(); };
        spot(-10, -7, 3.6, 2.8, -0.4); spot(2, -11, 4, 3, 0); spot(11, -5, 2.8, 2.2, 0.3); spot(-2, -2, 2.6, 2, 0.1);
        U.ell(ctx, -6, capY - 12, 7, 2.6, -0.35); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fill();
        if (shoot > 0) { U.ell(ctx, -2, capY - 20, 3.4, 3.4); ctx.fillStyle = '#fff6a0'; ctx.fill(); }
        break;
      }
      case 'wolf': {
        const run = state === 'move' || state === 'attack';
        const sp = run ? animT * 14 : t / 360;
        const bob = Math.sin(sp) * 1.6;
        const lunge = state === 'attack' ? 5 : 0;
        // 꼬리
        ctx.beginPath(); ctx.moveTo(-18, -20 + bob); ctx.quadraticCurveTo(-30, -28 + bob, -30, -36 + bob); ctx.quadraticCurveTo(-22, -36 + bob, -16, -26 + bob); ctx.closePath();
        fs(U.lingrad(ctx, -30, -36 + bob, -16, -20 + bob, [[0, '#d0dcf0'], [0.5, '#90a4c2'], [1, '#667a98']]), 2.2);
        U.ell(ctx, -30, -36 + bob, 2.6, 2.6); ctx.fillStyle = '#f2f6ff'; ctx.fill();
        // 다리
        const leg = (lx, ph, col) => { const off = Math.sin(sp + ph) * 3.2; U.rrFS(ctx, lx + off, -11 + bob, 5.5, 11, 2.6, col, OL, 2); U.ellFS(ctx, lx + off + 2.7, -1.2, 3.6, 2.2, 0, '#4a566c', OL, 1.6); };
        leg(-13, 0, '#6b7e9c'); leg(-6, 2, '#8297b6'); leg(4, 3, '#6b7e9c'); leg(11, 1, '#8297b6');
        // 몸통
        U.ellFS(ctx, -2, -19 + bob, 18, 11.5, 0, U.lingrad(ctx, 0, -30 + bob, 0, -8 + bob, [[0, '#a4b4d0'], [0.55, '#7d92b2'], [1, '#5f7492']]), OL, 2.4);
        U.ell(ctx, -1, -13 + bob, 12, 4.5); ctx.fillStyle = 'rgba(232,240,252,.85)'; ctx.fill();
        // 머리
        const hx = 15 + lunge, hy = -25 + bob + (state === 'attack' ? 2 : 0);
        U.blobFS(ctx, [[hx - 8, hy - 6], [hx - 10, hy - 17], [hx - 1, hy - 10]], '#6f84a4', OL, 2.2);
        U.blobFS(ctx, [[hx + 3, hy - 8], [hx + 6, hy - 18], [hx + 11, hy - 8]], '#8196b6', OL, 2.2);
        U.blobFS(ctx, [[hx - 7, hy - 8], [hx - 8.5, hy - 14], [hx - 3, hy - 10]], '#f4a8b4', null, 0);
        U.ellFS(ctx, hx, hy, 12, 11, 0, U.lingrad(ctx, hx, hy - 11, hx, hy + 11, [[0, '#acbcd8'], [0.55, '#8196b6'], [1, '#647a98']]), OL, 2.4);
        U.blobFS(ctx, [[hx - 2, hy + 1], [hx + 9, hy + 4], [hx + 2, hy + 9], [hx - 4, hy + 7]], '#dbe6f6', OL, 2);
        U.ellFS(ctx, hx + 10, hy + 3, 2.6, 2.2, 0, '#2f3440', OL, 1.4);
        eye(hx + 2, hy - 2, 2.8, state === 'attack' || state === 'windup' ? '#b83228' : '#243040', '#5f7fa8');
        ctx.beginPath(); ctx.moveTo(hx + 3, hy + 7); ctx.quadraticCurveTo(hx + 7, hy + 9, hx + 11, hy + 6); U.stroke(ctx, '#3a3340', 1.5);
        U.blobFS(ctx, [[hx + 8, hy + 7], [hx + 10, hy + 11], [hx + 11.5, hy + 7]], '#ffffff', OL, 1.2);
        blush(hx - 3, hy + 4, 2.6, 1.5);
        break;
      }
      case 'hedgehog': {
        const rolling = state === 'move' || state === 'attack';
        if (rolling) {
          const ang = t / 70;
          for (let i = 0; i < 10; i++) { const a = ang + i * Math.PI / 5; ctx.save(); ctx.translate(0, -14); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(13, -3.5); ctx.lineTo(21, 0); ctx.lineTo(13, 3.5); ctx.closePath(); fs(i % 2 ? '#c48a4e' : '#a86e3a', 2); ctx.restore(); }
          U.ell(ctx, 0, -14, 15, 14.5); fs(U.radgrad(ctx, -4, -19, 2, 0, -14, 15, [[0, '#d8a468'], [0.55, '#a86e3a'], [1, '#7a4a26']]));
          U.ell(ctx, -4, -19, 5, 3.2, -0.5); ctx.fillStyle = 'rgba(255,236,200,.55)'; ctx.fill();
        } else {
          for (let i = 0; i < 6; i++) { const a = -2.55 + i * 0.32; const bx = -2 + Math.cos(a) * 15, by = -15 + Math.sin(a) * 13; ctx.save(); ctx.translate(bx, by); ctx.rotate(a + Math.PI / 2); U.blobFS(ctx, [[-4, 3], [0, -8], [4, 3]], i % 2 ? '#b67c44' : '#98622f', OL, 2); ctx.restore(); }
          U.ellFS(ctx, -2, -14, 15, 11.5, 0, U.lingrad(ctx, 0, -26, 0, -2, [[0, '#b67c44'], [0.6, '#8e5a2c'], [1, '#6e4420']]), OL, 2.4);
          U.ell(ctx, -3, -18, 9, 4.5); ctx.fillStyle = 'rgba(230,180,120,.5)'; ctx.fill();
          U.ellFS(ctx, 9, -12, 8.2, 8, 0, U.lingrad(ctx, 9, -20, 9, -4, [[0, '#fff0d4'], [1, '#f2d4a6']]), OL, 2.2);
          eye(10.5, -14, 2.2, '#33241a', '#7a5430');
          U.ellFS(ctx, 16.5, -10.5, 2.2, 1.8, 0, '#3a2a1e', OL, 1.2);
          ctx.beginPath(); ctx.arc(11.5, -8, 2, 0.1, Math.PI - 0.6); U.stroke(ctx, '#8a4a36', 1.4);
          blush(7.5, -9, 2.4, 1.4);
          U.ellFS(ctx, 6, -2, 3.5, 2.2, 0, '#f2d4a6', OL, 1.6);
        }
        break;
      }
      case 'golem': {
        const armY = state === 'windup' ? -Math.min(1, animT / 0.5) * 22 : (state === 'attack' ? -14 + Math.min(1, animT * 5) * 20 : 0);
        const bob = state === 'move' ? Math.abs(Math.sin(animT * 5)) * 2 : 0;
        const stone = U.lingrad(ctx, -20, -50 + bob, 20, 0, [[0, '#b6c0cc'], [0.45, '#8a94a2'], [1, '#5d6672']]);
        U.rrFS(ctx, -16, -14, 12, 14, 4, '#6b7480', OL, 2.4); U.rrFS(ctx, 4, -14, 12, 14, 4, '#5d6672', OL, 2.4);
        U.rrFS(ctx, -19, -40 + bob, 38, 27, 9, stone, OL, 2.6);
        U.rr(ctx, -15, -37 + bob, 10, 5, 2.5); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fill();
        U.blobFS(ctx, [[-17, -36 + bob], [-8, -39 + bob], [-5, -33 + bob], [-12, -30 + bob]], U.lingrad(ctx, -17, -40 + bob, -5, -30 + bob, [[0, '#8fd070'], [1, '#5f9e46']]), OL, 1.6);
        const cg = ctx.createRadialGradient(-1, -27 + bob, 0, -1, -27 + bob, 13);
        cg.addColorStop(0, 'rgba(255,214,120,.55)'); cg.addColorStop(1, 'rgba(255,214,120,0)');
        ctx.fillStyle = cg; ctx.fillRect(-16, -42 + bob, 30, 30);
        U.ellFS(ctx, -1, -27 + bob, 6, 5.5, 0, U.radgrad(ctx, -1, -27 + bob, 0.5, -1, -27 + bob, 6, [[0, '#fff4b0'], [0.5, '#ffc45a'], [1, '#e08a2a']]), OL, 1.8);
        U.rrFS(ctx, -11, -54 + bob, 22, 15, 6, U.lingrad(ctx, 0, -54 + bob, 0, -39 + bob, [[0, '#c4ceda'], [0.5, '#8f99a6'], [1, '#646d79']]), OL, 2.4);
        eye(-5.5, -47 + bob, 2.4, '#4a3a12', '#ffd45a'); eye(5.5, -47 + bob, 2.4, '#4a3a12', '#ffd45a');
        U.ell(ctx, -9.5, -50 + bob, 5, 2.4, -0.2); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
        U.rrFS(ctx, -30, -42 + bob + armY, 12, 23, 5, '#727c8a', OL, 2.4); U.rrFS(ctx, 18, -42 + bob + armY, 12, 23, 5, '#646d79', OL, 2.4);
        U.rrFS(ctx, -32, -22 + bob + armY, 17, 14, 5, U.lingrad(ctx, -32, -22 + armY + bob, -15, -8 + armY + bob, [[0, '#a2acb8'], [1, '#727c8a']]), OL, 2.4);
        U.rrFS(ctx, 15, -22 + bob + armY, 17, 14, 5, U.lingrad(ctx, 15, -22 + armY + bob, 32, -8 + armY + bob, [[0, '#949eac'], [1, '#646d79']]), OL, 2.4);
        break;
      }
      case 'bat': {
        const flap = Math.sin(t / 110);
        const wy = flap * 7;
        const wing = (sgn) => {
          ctx.beginPath(); ctx.moveTo(sgn * 5, -18);
          ctx.quadraticCurveTo(sgn * 16, -26 - wy, sgn * 27, -20 - wy * 0.8);
          ctx.quadraticCurveTo(sgn * 22, -16 - wy * 0.4, sgn * 24, -10 - wy * 0.3);
          ctx.quadraticCurveTo(sgn * 16, -14, sgn * 11, -10);
          ctx.quadraticCurveTo(sgn * 8, -14, sgn * 5, -12); ctx.closePath();
          fs(U.lingrad(ctx, sgn * 5, -24 - wy, sgn * 26, -10, [[0, '#a884d8'], [0.5, '#7a58b0'], [1, '#543a86']]), 2.2);
        };
        wing(-1); wing(1);
        U.blobFS(ctx, [[-7, -25], [-9, -34], [-2, -28]], '#6c4aa4', OL, 2);
        U.blobFS(ctx, [[7, -25], [9, -34], [2, -28]], '#6c4aa4', OL, 2);
        U.blobFS(ctx, [[-6.5, -27], [-7.5, -31.5], [-3.5, -28.5]], '#f6a8c8', null, 0);
        U.ellFS(ctx, 0, -16, 9.5, 10, 0, U.radgrad(ctx, -2, -21, 1, 0, -16, 11, [[0, '#b494e4'], [0.55, '#7c5cb4'], [1, '#553c88']]), OL, 2.4);
        eye(-3.8, -17, 2.3, '#3a2a10', '#ffd84a'); eye(3.8, -17, 2.3, '#3a2a10', '#ffd84a');
        U.blobFS(ctx, [[-2.4, -10.5], [-1.2, -7.5], [0, -10.5]], '#ffffff', OL, 1);
        U.blobFS(ctx, [[1.4, -10.5], [2.6, -7.5], [3.8, -10.5]], '#ffffff', OL, 1);
        blush(-6, -13.5, 2, 1.2); blush(6, -13.5, 2, 1.2);
        break;
      }
    }
  }

  A.drawMonster = function (ctx, type, t, opt) {
    opt = opt || {};
    ctx.save();
    if (opt.hurt) ctx.globalAlpha = (Math.floor(t / 40) % 2) ? 0.62 : 1;
    monsterBody(ctx, type, t, opt);
    ctx.restore();
  };

  // ============================================================
  //  BOSS — 고목의 수호자 모르가 (origin at feet center, ~200px tall)
  // ============================================================
  function bossBody(ctx, t, opt, sil) {
    const C = (c) => sil ? sil : c;
    const F = (px, py, w, h, c) => { ctx.fillStyle = C(c); ctx.fillRect(Math.round(px), Math.round(py), Math.round(w), Math.round(h)); };
    const E = (cx, cy, rx, ry, c) => { ctx.fillStyle = C(c); ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2); ctx.fill(); };
    const state = opt.state || 'idle', phase = opt.phase || 1, animT = opt.animT || 0;
    const alive = state !== 'dead';
    const sway = Math.sin(t / 1100) * 2.5;
    const armL = state === 'windup' ? -Math.min(1, animT / 0.45) * 46 : (state === 'slam' ? 26 * Math.min(1, animT * 5) : 0);
    const armR = state === 'volley' ? -Math.min(1, animT / 0.4) * 34 : (state === 'sweep' ? -20 : armL);
    const eyeC = phase >= 2 ? '#ff5a3a' : '#ffd24a';
    const glowC = phase >= 2 ? '#ff7a4a' : '#ffd24a';

    // ---- roots ----
    E(-62, -8, 27, 13, '#4f331d'); E(62, -8, 27, 13, '#46301c'); E(-32, -6, 26, 12, '#5b3b21'); E(32, -6, 26, 12, '#52361f'); E(0, -10, 34, 15, '#5b3b21');
    // ---- trunk ----
    F(-42, -130, 84, 120, '#6e4728');
    F(-42, -14, 84, 6, '#4f331d');
    F(-42, -130, 20, 120, '#84562f');
    F(22, -130, 20, 120, '#57361e');
    F(-46, -27, 92, 15, '#7d5230');
    F(-46, -27, 92, 3, '#966640');
    if (!sil) {
      for (let i = 0; i < 8; i++) { const yy = -124 + i * 15; F(-34 + sway * 0.3, yy, 20, 3, '#5c3a20'); F(4, yy + 6, 26, 3, '#5c3a20'); }
      F(-10, -118, 4, 26, '#54331c'); F(10, -66, 3, 22, '#54331c');
      F(-38, -52, 3, 20, '#966640'); F(34, -112, 3, 24, '#966640');
      E(26, -48, 7, 9, '#3f2815'); E(26, -48, 4, 5, '#57361e');
      ctx.save(); ctx.globalAlpha = alive ? (0.55 + 0.3 * Math.sin(t / 450)) : 0.15;
      F(-24, -88, 5, 14, glowC); F(16, -80, 5, 16, glowC); F(-8, -40, 14, 5, glowC);
      ctx.restore();
      if (phase >= 2) {
        ctx.save(); ctx.globalAlpha = 0.6 + 0.25 * Math.sin(t / 220);
        F(-30, -112, 3, 14, '#ff8a4a'); F(-27, -100, 8, 3, '#ff8a4a'); F(20, -104, 3, 12, '#ff8a4a'); F(14, -94, 9, 3, '#ff8a4a');
        F(-14, -72, 3, 10, '#ff8a4a'); F(-11, -64, 8, 3, '#ff8a4a');
        ctx.restore();
      }
    }
    // ---- face ----
    E(-19, -99, 13, 10, '#24160c'); E(19, -99, 13, 10, '#24160c');
    if (!sil && alive) { ctx.save(); ctx.globalAlpha = 0.28 + 0.12 * Math.sin(t / 300); E(-19, -99, 19, 15, glowC); E(19, -99, 19, 15, glowC); ctx.restore(); }
    E(-19, -99, 7, 6, eyeC); E(19, -99, 7, 6, eyeC);
    if (!sil) { F(-22, -102, 3, 3, '#fff6d0'); F(16, -102, 3, 3, '#fff6d0'); }
    // brow ridges
    F(-34, -114, 28, 6, '#4f331d'); F(-34, -114, 28, 2, '#6e4728');
    F(6, -114, 28, 6, '#4f331d'); F(6, -114, 28, 2, '#6e4728');
    F(-10, -118, 20, 5, '#6e4728');
    // mouth
    E(0, -78, 20, 9, '#24160c');
    if (!sil) {
      F(-16, -82, 7, 5, '#d8c890'); F(9, -82, 7, 5, '#d8c890'); F(-5, -82, 4, 4, '#d8c890');
      if (phase >= 2) { F(-14, -78, 4, 6, '#fff0c0'); F(10, -78, 4, 6, '#fff0c0'); }
    }
    // moss beard
    E(-24, -68, 12, 7, '#5f8a3c'); E(24, -68, 12, 7, '#5f8a3c'); E(0, -64, 18, 8, '#6c9c44');
    if (!sil) { F(-14, -70, 8, 4, '#8cbd58'); E(-9, -58, 8, 5, '#5f8a3c'); E(9, -58, 8, 5, '#6c9c44'); E(0, -54, 6, 4, '#54803a'); }
    // ---- canopy crown ----
    E(-52, -146, 34, 25, '#b95a26'); E(52, -148, 34, 25, '#b95a26');
    E(-34, -158, 32, 24, '#c9682c'); E(34, -160, 32, 24, '#c9682c');
    E(0, -172, 42, 27, '#d9772f');
    E(-16, -178, 24, 15, '#e8923c'); E(18, -176, 22, 14, '#e8923c');
    E(0, -184, 20, 11, '#f2aa50');
    if (!sil) {
      for (let i = 0; i < 7; i++) { const lx = -58 + i * 19; E(lx, -160 - (i % 2) * 10, 12, 8, i % 3 === 0 ? '#f2aa50' : '#e8923c'); }
      E(-20, -190, 10, 5, '#f8c06a'); E(14, -186, 9, 4, '#f8c06a');
      for (let i = 0; i < 10; i++) { F(-50 + ((i * 37) % 100), -198 + ((i * 29) % 22), 5, 4, i % 3 ? '#f2aa50' : '#c9682c'); }
      for (let i = 0; i < 7; i++) { const lx = -54 + i * 18 + sway; F(lx, -128 + (i % 2) * 5, 4, 12, i % 2 ? '#7fae4a' : '#d9772f'); F(lx - 1, -116 + (i % 2) * 5, 6, 4, '#8cbd58'); }
    }
    // ---- arms ----
    ctx.save(); ctx.translate(-40, -96); ctx.rotate(armL * Math.PI / 180);
    F(-56, -11, 58, 22, '#6e4728'); F(-56, -11, 58, 5, '#84562f'); F(-56, 5, 58, 5, '#57361e');
    if (!sil) { for (let i = 0; i < 4; i++) F(-48 + i * 13, 0, 8, 2, '#5c3a20'); }
    E(-72, -10, 16, 19, '#7a5030'); E(-78, -6, 8, 7, '#8f6038'); E(-78, 6, 8, 7, '#8f6038'); E(-66, -24, 9, 6, '#7fae4a');
    if (!sil) { F(-80, -2, 4, 3, '#b07c4c'); E(-70, -20, 5, 3, '#9cc860'); }
    ctx.restore();
    ctx.save(); ctx.translate(40, -96); ctx.rotate(-armR * Math.PI / 180);
    F(-2, -11, 58, 22, '#5f3e24'); F(-2, -11, 58, 5, '#7a5030'); F(-2, 5, 58, 5, '#4a2f1a');
    if (!sil) { for (let i = 0; i < 4; i++) F(8 + i * 13, 0, 8, 2, '#4f331d'); }
    E(74, -10, 16, 19, '#6b4526'); E(80, -6, 8, 7, '#84562f'); E(80, 6, 8, 7, '#84562f'); E(68, -24, 9, 6, '#6c9c44');
    if (!sil) { F(82, -2, 4, 3, '#a8743f'); E(72, -20, 5, 3, '#84b052'); }
    ctx.restore();
    // ---- phase 2 aura ----
    if (phase >= 2 && !sil && state !== 'dead') {
      ctx.save(); ctx.globalAlpha = 0.12 + 0.06 * Math.sin(t / 260);
      E(0, -95, 84, 104, '#ff7a4a');
      ctx.restore();
    }
  }
  A.drawBoss = function (ctx, t, opt) {
    opt = opt || {};
    const state = opt.state || 'idle', animT = opt.animT || 0;
    if (state === 'dead' && animT > 1.2) return;
    ctx.save();
    if (state === 'dead') { ctx.globalAlpha = Math.max(0, 1 - animT * 0.8); ctx.translate(0, animT * 30); }
    for (const [dx, dy] of MON_SIL_DIRS) {
      ctx.save(); ctx.translate(dx * 1.3, dy * 1.3);
      bossBody(ctx, t, opt, '#2a1710');
      ctx.restore();
    }
    bossBody(ctx, t, opt, null);
    ctx.restore();
  };


  // ============================================================
  //  ITEM ICONS (32 x 32)
  // ============================================================
  const iconCache = new Map();
  A.icon = function (iconKey) {
    if (iconCache.has(iconKey)) return iconCache.get(iconKey);
    const [c, x] = mk(32, 32);
    const P_ = (px, py, w, h, col) => P(x, px, py, w, h, col);
    // background plate
    P_(1, 1, 30, 30, '#f8ecd0'); P_(1, 1, 30, 2, '#fff6e0'); P_(1, 29, 30, 2, '#e0ccA4'); P_(1, 3, 2, 26, '#fff6e0'); P_(29, 3, 2, 26, '#d8c090');
    const k = iconKey;
    const potion = (body, hi, cork) => {
      P_(11, 7, 10, 4, cork); P_(12, 4, 8, 3, '#c8a070');
      ell(x, 16, 19, 9, 9, body); ell(x, 14, 16, 4, 4, hi); P_(10, 15, 12, 3, '#ffffff55');
      P_(13, 12, 6, 3, '#fff6d8'); P_(11, 10, 10, 2, '#ffe8b0');
    };
    if (k === 'potion_red') { potion('#e2564e', '#ff9a8a', '#8a5a34'); }
    else if (k === 'potion_red_big') { potion('#d83a5a', '#ff9ab0', '#f0c84a'); P_(19, 8, 5, 5, '#ffd76a'); }
    else if (k === 'potion_blue') { potion('#3f8fe0', '#9fd4ff', '#8a5a34'); }
    else if (k === 'potion_blue_big') { potion('#3a5ae0', '#a0b8ff', '#f0c84a'); P_(19, 8, 5, 5, '#ffd76a'); }
    else if (k === 'apple') { ell(x, 16, 18, 9, 9, '#e2564e'); ell(x, 13, 15, 4, 4, '#ff9a8a'); P_(14, 6, 3, 5, '#7a5232'); P_(17, 7, 6, 4, '#5fbf4a'); P_(19, 6, 4, 2, '#9fe07a'); }
    else if (k === 'mat_jelly') { ell(x, 16, 18, 9, 7, '#6fcf5a'); ell(x, 13, 15, 4, 3, '#c8faa0'); P_(14, 10, 4, 4, '#3f8a34'); P_(10, 18, 4, 2, '#3f9a34'); }
    else if (k === 'mat_shell') { ell(x, 16, 17, 10, 10, '#e0763a'); ell(x, 16, 17, 7, 7, '#ffb86a'); ell(x, 16, 17, 4, 4, '#e0763a'); ell(x, 16, 17, 2, 2, '#ffd89a'); P_(7, 22, 18, 4, '#f0d8a0'); }
    else if (k === 'mat_spore') { ell(x, 16, 14, 7, 6, '#d84a3a'); ell(x, 14, 12, 3, 2, '#ff8a7a'); P_(13, 19, 6, 8, '#f0e0c0'); P_(10, 12, 4, 3, '#fff0d8'); }
    else if (k === 'mat_fang') { P_(10, 8, 5, 4, '#fff6e0'); P_(12, 12, 3, 12, '#fff6e0'); P_(15, 12, 2, 14, '#e0d4b8'); P_(9, 6, 8, 3, '#c8bca0'); P_(11, 22, 3, 3, '#ffffff'); }
    else if (k === 'mat_quill') { P_(15, 4, 3, 22, '#8a5a34'); P_(12, 8, 9, 8, '#c88a4a'); P_(14, 6, 5, 4, '#f0c078'); P_(16, 24, 3, 4, '#5a3a22'); }
    else if (k === 'mat_core') { ell(x, 16, 16, 10, 10, '#7a808a'); ell(x, 16, 16, 7, 7, '#f0a03a'); ell(x, 16, 16, 4, 4, '#ffe08a'); P_(12, 8, 4, 4, '#b0b8c0'); P_(19, 21, 4, 4, '#5a6068'); }
    else if (k === 'mat_wing') { P_(6, 10, 20, 4, '#6a4a8a'); P_(8, 14, 14, 5, '#8a6aaa'); P_(10, 19, 9, 4, '#6a4a8a'); P_(14, 20, 4, 5, '#4a3466'); P_(9, 9, 10, 2, '#b09ad0'); }
    else if (k === 'mat_shard') { P_(13, 4, 6, 24, '#8fd0ff'); P_(15, 3, 3, 26, '#e0f4ff'); P_(10, 10, 4, 8, '#5aa0e0'); P_(18, 16, 4, 8, '#5aa0e0'); P_(11, 12, 2, 4, '#ffffff'); }
    else if (k === 'mat_leaf') { P_(15, 6, 3, 20, '#c89a3a'); P_(7, 10, 12, 8, '#e8b04a'); P_(12, 6, 12, 6, '#ffd86a'); P_(18, 14, 8, 6, '#c8923a'); P_(8, 12, 5, 2, '#ffe89a'); }
    else if (k === 'quest_letter') { P_(6, 9, 20, 15, '#fff4dc'); P_(6, 9, 20, 2, '#fffaf0'); P_(6, 9, 20, 15, '#fff4dc33'); P_(6, 22, 20, 2, '#d8b888'); P_(7, 10, 9, 1, '#d8b888'); P_(16, 10, 9, 1, '#d8b888'); P_(9, 13, 14, 2, '#d86a4a'); P_(9, 17, 10, 1, '#c8b090'); ell(x, 16, 17, 3, 3, '#e2564e'); }
    else if (k.startsWith('sw_')) {
      const cols = { wood: ['#d09a4a', '#f4cc80', '#8a5a2a'], iron: ['#c8d4e4', '#f4f8ff', '#c8a04a'], forest: ['#7fd87a', '#d8ffcc', '#3f8a4a'], knight: ['#e0e8f8', '#ffffff', '#e0b84a'], hero: ['#ffe07a', '#fff8d0', '#f0a828'], morgan: ['#9a6a2a', '#ffd86a', '#6a8a3a'] }[k.slice(3)] || ['#c8d4e4', '#ffffff', '#c8a04a'];
      // diagonal sword icon
      for (let i = 0; i < 16; i++) { P_(8 + i * 0.9, 22 - i * 0.9, 4, 4, i % 3 === 2 ? cols[1] : cols[0]); }
      P_(6, 23, 3, 5, cols[2]); P_(22, 6, 4, 4, cols[1]); P_(4, 25, 4, 4, '#6a4220');
      if (k === 'sw_morgan') { P_(14, 14, 4, 4, '#7fe06a'); P_(18, 10, 3, 3, '#d8ff8a'); }
    }
    else if (k.startsWith('hat_')) {
      const col = { cap_cloth: ['#4f9a4a', '#7fd06a'], cap_leather: ['#9a6a3a', '#c89a5a'], helm_iron: ['#c0ccdc', '#f0f6ff'], helm_guardian: ['#4f8a4a', '#f0c85a'] }[k.slice(4)] || ['#9a6a3a', '#c89a5a'];
      ell(x, 16, 18, 12, 8, col[0]); P_(4, 18, 24, 4, shade(col[0], -0.2)); P_(8, 10, 16, 6, col[1]); P_(12, 6, 8, 4, col[1]);
      if (k === 'hat_guardian') { P_(3, 10, 4, 8, '#f0d890'); P_(25, 10, 4, 8, '#f0d890'); P_(14, 14, 4, 4, '#f0c85a'); }
      if (k === 'hat_iron') { P_(15, 8, 3, 10, '#e8f0fa'); P_(14, 15, 5, 3, '#4a9aff'); }
    }
    else if (k.startsWith('top_')) {
      const col = { top_cloth: ['#c8864a', '#f0d090'], top_leather: ['#a06a3a', '#e0b06a'], top_iron: ['#b8c4d4', '#e8f0f8'], top_guardian: ['#4f8a4a', '#f0c85a'] }[k.slice(4)] || ['#c8864a', '#f0d090'];
      P_(8, 7, 16, 19, col[0]); P_(4, 8, 6, 10, col[0]); P_(22, 8, 6, 10, col[0]); P_(12, 7, 8, 4, '#fff0d8'); P_(8, 21, 16, 3, '#6a4424'); P_(14, 10, 4, 8, col[1]);
    }
    else if (k.startsWith('pants_')) {
      const col = { pants_cloth: '#8a6a4a', pants_leather: '#7a5a3a', pants_iron: '#8a94a6' }[k.slice(6)] || '#8a6a4a';
      P_(8, 6, 16, 6, col); P_(8, 12, 6, 15, col); P_(18, 12, 6, 15, shade(col, -0.15)); P_(8, 6, 16, 2, shade(col, 0.25)); P_(8, 25, 7, 3, '#5a3a22'); P_(18, 25, 7, 3, '#4a2e1a');
    }
    else if (k.startsWith('gloves_')) {
      const col = { gloves_cloth: '#e8d8b8', gloves_leather: '#8a5a32', gloves_iron: '#a8b4c4' }[k.slice(7)] || '#e8d8b8';
      P_(9, 12, 12, 12, col); P_(9, 8, 4, 8, col); P_(13, 7, 4, 9, col); P_(17, 8, 4, 8, col); P_(21, 13, 4, 7, col); P_(9, 20, 12, 3, shade(col, -0.25));
    }
    else if (k.startsWith('shoes_')) {
      const col = { shoes_cloth: '#7a5232', shoes_leather: '#5c3a22', shoes_wind: '#4a9a8a' }[k.slice(6)] || '#7a5232';
      P_(8, 12, 8, 10, col); P_(8, 20, 16, 5, shade(col, -0.2)); P_(12, 10, 8, 4, shade(col, 0.2)); P_(8, 12, 16, 2, shade(col, 0.25));
      if (k === 'shoes_wind') { P_(20, 14, 5, 2, '#c8fff0'); P_(22, 18, 4, 2, '#c8fff0'); }
    }
    else if (k.startsWith('cape_')) {
      const col = { cape_green: '#5aa84a', cape_forest: '#3f8a5a', cape_hero: '#d84a4a' }[k] || '#5aa84a';
      P_(9, 6, 14, 20, col); P_(6, 12, 5, 12, shade(col, -0.15)); P_(21, 12, 5, 12, shade(col, -0.15)); P_(11, 6, 4, 18, shade(col, 0.22)); P_(8, 24, 16, 3, shade(col, -0.25));
      if (k === 'cape_hero') { P_(14, 12, 4, 4, '#f0c84a'); P_(15, 16, 2, 6, '#f0c84a'); }
    }
    else if (k.startsWith('neck_')) {
      const col = k === 'neck_silver' ? '#d8e0f0' : '#b07a3c';
      P_(8, 8, 4, 6, col); P_(20, 8, 4, 6, col); P_(10, 13, 12, 3, col); ell(x, 16, 21, 6, 6, col); ell(x, 14, 19, 2, 2, '#ffffff');
    }
    else if (k.startsWith('ring_')) {
      const gem = { ring_copper: '#e8a04a', ring_ruby: '#e84a5a', ring_guard: '#5aa0e0' }[k.slice(5)] || '#e8a04a';
      ell(x, 16, 19, 8, 7, '#f0c84a'); ell(x, 16, 19, 4, 3, '#f8ecd0'); P_(12, 8, 8, 6, gem); P_(14, 9, 3, 2, '#ffffff');
    }
    else { P_(10, 10, 12, 12, '#c8a070'); }
    iconCache.set(iconKey, c);
    return c;
  };
})();
