// ============================================================
//  모험왕국 (ADVENTURE KINGDOM) — 절차적 픽셀 아트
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

  // ---------- theme palettes ----------
  const THEMES = {
    village: { sky: ['#8fd8ff', '#c9f0ff', '#eafaff'], grass: '#6cc44a', grassL: '#8fe066', grassD: '#3f8f34', dirt: '#b97a42', dirtD: '#92592c', dirtL: '#d49a5c', stone: '#c8bea8', stoneD: '#9f947e', far: '#a8d8b0', mid: '#6fb86a', leaf: '#4fa84a', leafL: '#8fe070', front: '#3f8a3a' },
    forest: { sky: ['#6fbfd8', '#a8e0d8', '#dff6d0'], grass: '#4fae46', grassL: '#7fd866', grassD: '#2f7a34', dirt: '#96683c', dirtD: '#74492a', dirtL: '#b98850', stone: '#a8b09a', stoneD: '#7f887a', far: '#8fc8a8', mid: '#3f8a52', leaf: '#2f8a46', leafL: '#65c866', front: '#2a6c3c' },
    hill:   { sky: ['#7fc8f0', '#bfe8f8', '#fff2c8'], grass: '#9cc94a', grassL: '#c4e46a', grassD: '#6f9a30', dirt: '#c89a5a', dirtD: '#a0763c', dirtL: '#e0b878', stone: '#c8c0a0', stoneD: '#9f9878', far: '#b8d8a0', mid: '#8fbf6a', leaf: '#78b04a', leafL: '#b8e06a', front: '#6f9a3c' },
    nest:   { sky: ['#f0a868', '#f8c888', '#ffe8b8'], grass: '#c8883c', grassL: '#e8ae5a', grassD: '#8f5a24', dirt: '#7a4a2e', dirtD: '#5c3420', dirtL: '#9a6640', stone: '#8a7a6a', stoneD: '#63574a', far: '#c8885a', mid: '#8a5a3c', leaf: '#d87a2a', leafL: '#f0b04a', front: '#6a3e26' },
  };
  A.THEMES = THEMES;

  // ============================================================
  //  TILES (32 x 32)
  // ============================================================
  A.tiles = {};
  A.buildTiles = function () {
    for (const th in THEMES) {
      const T = THEMES[th];
      const set = { groundTop: [], groundFill: [], stone: [], platform: [], ladder: [], rope: [] };
      // ground top (grass cap + dirt)
      for (let v = 0; v < 4; v++) set.groundTop.push((() => {
        const [c, x] = mk(32, 32); const r = seeded(100 + v * 13 + th.length * 7);
        P(x, 0, 0, 32, 32, T.dirt);
        // dirt strata & pebbles
        for (let i = 0; i < 5; i++) P(x, Math.floor(r() * 26), 14 + Math.floor(r() * 16), 4 + Math.floor(r() * 4), 2, T.dirtD);
        for (let i = 0; i < 4; i++) P(x, Math.floor(r() * 28), 16 + Math.floor(r() * 14), 2, 2, T.dirtL);
        // grass cap
        P(x, 0, 0, 32, 9, T.grass);
        P(x, 0, 0, 32, 3, T.grassL);
        for (let i = 0; i < 32; i += 2) {
          const d = 8 + Math.floor(r() * 4);
          P(x, i, 9, 2, d - 8, T.grass);
          if (r() < 0.4) P(x, i, d, 2, 2, T.grassD);
        }
        // tufts
        if (v % 2 === 0) { P(x, 5, 4, 2, 3, T.grassL); P(x, 20, 5, 2, 3, T.grassL); }
        if (v === 2) { P(x, 12, 2, 2, 2, '#fff6c8'); P(x, 14, 3, 2, 1, '#ffd85a'); }
        if (v === 3) { P(x, 24, 1, 2, 2, '#ffb0c8'); P(x, 26, 2, 2, 1, '#fff0a0'); }
        P(x, 0, 31, 32, 1, T.dirtD); P(x, 31, 10, 1, 22, T.dirtD);
        return c;
      })());
      // ground fill
      for (let v = 0; v < 3; v++) set.groundFill.push((() => {
        const [c, x] = mk(32, 32); const r = seeded(200 + v * 17 + th.length * 5);
        P(x, 0, 0, 32, 32, T.dirt);
        for (let i = 0; i < 4; i++) P(x, Math.floor(r() * 26), Math.floor(r() * 28), 5, 2, T.dirtD);
        for (let i = 0; i < 4; i++) P(x, Math.floor(r() * 28), Math.floor(r() * 28), 2, 2, T.dirtL);
        P(x, 0, 0, 32, 1, T.dirtD); P(x, 0, 31, 32, 1, T.dirtD);
        return c;
      })());
      // stone bricks
      for (let v = 0; v < 2; v++) set.stone.push((() => {
        const [c, x] = mk(32, 32);
        P(x, 0, 0, 32, 32, T.stone);
        P(x, 0, 0, 32, 2, shade(T.stone, 0.25)); P(x, 0, 14, 32, 2, T.stoneD); P(x, 0, 30, 32, 2, T.stoneD);
        P(x, 15, 0, 2, 16, T.stoneD); P(x, 7, 16, 2, 16, T.stoneD); P(x, 23, 16, 2, 16, T.stoneD);
        P(x, 3, 4, 6, 2, shade(T.stone, 0.18)); P(x, 19, 20, 6, 2, shade(T.stone, 0.18));
        return c;
      })());
      // one-way wooden platform (log plank)
      for (let v = 0; v < 2; v++) set.platform.push((() => {
        const [c, x] = mk(32, 32);
        P(x, 0, 0, 32, 11, '#b07a3c'); P(x, 0, 0, 32, 3, '#d8a05a'); P(x, 0, 3, 32, 1, '#f0c078');
        P(x, 0, 9, 32, 2, '#8a5a28'); P(x, 0, 11, 32, 1, '#6a4420');
        P(x, 7, 4, 1, 5, '#8a5a28'); P(x, 22, 4, 1, 5, '#8a5a28');
        P(x, 2, 1, 2, 2, '#ffe0a0'); P(x, 28, 1, 2, 2, '#ffe0a0');
        // small brackets
        P(x, 3, 12, 3, 4, '#7a4e24'); P(x, 26, 12, 3, 4, '#7a4e24'); P(x, 4, 14, 1, 2, '#5c3a1a'); P(x, 27, 14, 1, 2, '#5c3a1a');
        return c;
      })());
      // ladder
      set.ladder.push((() => {
        const [c, x] = mk(32, 32);
        P(x, 4, 0, 4, 32, '#b07a3c'); P(x, 4, 0, 1, 32, '#e0ac64'); P(x, 7, 0, 1, 32, '#7a4e22');
        P(x, 24, 0, 4, 32, '#b07a3c'); P(x, 24, 0, 1, 32, '#e0ac64'); P(x, 27, 0, 1, 32, '#7a4e22');
        for (let yy = 4; yy < 32; yy += 8) { P(x, 4, yy, 24, 4, '#c88a44'); P(x, 4, yy, 24, 1, '#f0c078'); P(x, 4, yy + 3, 24, 1, '#8a5a28'); }
        return c;
      })());
      // rope
      set.rope.push((() => {
        const [c, x] = mk(32, 32);
        for (let yy = 0; yy < 32; yy += 4) {
          P(x, 13, yy, 6, 4, '#c89a5a'); P(x, 13, yy, 2, 2, '#f0d090'); P(x, 17, yy + 2, 2, 2, '#8a6234');
        }
        P(x, 12, 0, 8, 3, '#a87a3c'); P(x, 13, 0, 2, 2, '#f0d090');
        return c;
      })());
      A.tiles[th] = set;
    }
  };

  // ============================================================
  //  BACKGROUNDS (3-layer parallax, drawn procedurally each frame)
  // ============================================================
  const cloudCache = {};
  function drawCloud(x, cx, cy, s, col, col2) {
    Ep(x, cx, cy, 26 * s, 12 * s, col);
    Ep(x, cx - 18 * s, cy + 4 * s, 16 * s, 9 * s, col);
    Ep(x, cx + 18 * s, cy + 4 * s, 18 * s, 9 * s, col);
    Ep(x, cx + 2 * s, cy - 4 * s, 14 * s, 8 * s, col2);
  }
  A.drawBackground = function (ctx, theme, camX, camY, t, mapW, mapH) {
    const T = THEMES[theme];
    // sky gradient
    const g = ctx.createLinearGradient(0, 0, 0, 360);
    g.addColorStop(0, T.sky[0]); g.addColorStop(0.55, T.sky[1]); g.addColorStop(1, T.sky[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 360);
    const W = mapW * 32, H = mapH * 32;
    const maxY = Math.max(0, H - 360);
    const cy = Math.min(camY, maxY) * 0.3;
    // sun / warm glow
    ctx.fillStyle = theme === 'nest' ? 'rgba(255,230,160,0.55)' : 'rgba(255,250,200,0.55)';
    Ep(ctx, 540, 70 - cy * 0.15, 34, 34, ctx.fillStyle);
    Ep(ctx, 540, 70 - cy * 0.15, 24, 24, 'rgba(255,255,235,0.85)');
    // ---- FAR layer (0.15x)
    const fx = camX * 0.15;
    if (theme === 'village' || theme === 'hill') {
      for (let i = 0; i < 9; i++) {
        const hx = ((i * 260 - fx) % 2340 + 2340) % 2340 - 200;
        const bh = 110 + (i * 37 % 60);
        Ep(ctx, hx, 300 - cy * 0.4, 160, bh, T.far);
        Ep(ctx, hx + 110, 310 - cy * 0.4, 120, bh * 0.7, shade(T.far, 0.08));
      }
    } else if (theme === 'forest') {
      for (let i = 0; i < 10; i++) {
        const hx = ((i * 230 - fx) % 2300 + 2300) % 2300 - 180;
        Ep(ctx, hx, 250 - cy * 0.4, 130, 120, T.far);
        Ep(ctx, hx + 60, 230 - cy * 0.4, 90, 100, shade(T.far, -0.06));
      }
    } else {
      for (let i = 0; i < 9; i++) {
        const hx = ((i * 280 - fx) % 2520 + 2520) % 2520 - 200;
        Ep(ctx, hx, 240 - cy * 0.4, 150, 120, T.far);
      }
    }
    // clouds (0.25x)
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 240 + t * 0.004 * (1 + i % 2) - camX * 0.2) % 1560 + 1560) % 1560 - 140;
      const cyy = 34 + (i * 53) % 90 - cy * 0.2;
      drawCloud(ctx, cx, cyy, 0.8 + (i % 3) * 0.25, 'rgba(255,255,255,0.92)', 'rgba(255,255,255,1)');
    }
    // ---- MID layer (0.4x)
    const mx = camX * 0.4;
    const my = camY * 0.35;
    if (theme === 'village') {
      for (let i = 0; i < 12; i++) {
        const hx = ((i * 190 - mx) % 2280 + 2280) % 2280 - 160;
        Ep(ctx, hx, 330 - my, 110, 70, T.mid);
        Ep(ctx, hx + 50, 320 - my, 80, 55, shade(T.mid, 0.12));
        // tiny houses on hills
        if (i % 3 === 0) { P(ctx, hx - 14, 268 - my, 22, 16, '#f4e2bc'); P(ctx, hx - 18, 260 - my, 30, 10, '#d86a4a'); P(ctx, hx - 4, 274 - my, 5, 6, '#8a5a34'); }
      }
      for (let i = 0; i < 8; i++) {
        const tx = ((i * 320 - mx + 90) % 2560 + 2560) % 2560 - 120;
        P(ctx, tx, 290 - my, 8, 34, '#8a6a3c'); Ep(ctx, tx + 4, 280 - my, 26, 20, T.mid); Ep(ctx, tx - 4, 288 - my, 16, 12, shade(T.mid, 0.1));
      }
    } else if (theme === 'forest') {
      for (let i = 0; i < 14; i++) {
        const tx = ((i * 180 - mx) % 2520 + 2520) % 2520 - 120;
        const th = 110 + (i * 29) % 60;
        P(ctx, tx, 340 - th - my, 12, th, '#6a5a3c');
        Ep(ctx, tx + 6, 340 - th - my, 44, 34, T.mid);
        Ep(ctx, tx - 8, 346 - th - my, 28, 22, shade(T.mid, 0.12));
        Ep(ctx, tx + 20, 350 - th - my, 26, 20, shade(T.mid, -0.08));
      }
    } else if (theme === 'hill') {
      // rolling hills + windmill silhouettes
      for (let i = 0; i < 8; i++) {
        const hx = ((i * 300 - mx) % 2400 + 2400) % 2400 - 200;
        Ep(ctx, hx, 350 - my, 190, 95, T.mid);
        Ep(ctx, hx + 90, 344 - my, 120, 70, shade(T.mid, 0.1));
      }
      for (let i = 0; i < 3; i++) {
        const wx = ((i * 760 - mx + 300) % 2280 + 2280) % 2280 - 100;
        const wy = 258 - my;
        P(ctx, wx - 6, wy, 12, 44, '#e8d8b8'); P(ctx, wx - 8, wy - 4, 16, 8, '#b06a3c');
        for (let k = 0; k < 4; k++) { const a = t / 900 + k * Math.PI / 2 + i; P(ctx, wx + Math.cos(a) * 18 - 1, wy + 2 + Math.sin(a) * 18 - 1, Math.cos(a) * 14, 2, '#8a6a3c'); P(ctx, wx + Math.cos(a) * 9 - 2, wy + 2 + Math.sin(a) * 9 - 2, 5, Math.abs(Math.sin(a) * 14) + 2, '#f0e0c0'); }
      }
    } else {
      for (let i = 0; i < 12; i++) {
        const tx = ((i * 210 - mx) % 2520 + 2520) % 2520 - 150;
        const th = 150 + (i * 41) % 80;
        P(ctx, tx, 360 - th - my, 18, th, T.mid);
        Ep(ctx, tx + 9, 360 - th - my, 56, 40, T.mid);
        Ep(ctx, tx - 14, 366 - th - my, 32, 26, shade(T.mid, 0.14));
        Ep(ctx, tx + 30, 370 - th - my, 30, 22, shade(T.mid, -0.1));
      }
    }
    // soft light rays
    if (theme === 'forest' || theme === 'hill') {
      ctx.fillStyle = 'rgba(255,250,190,0.07)';
      for (let i = 0; i < 4; i++) {
        const rx = ((i * 210 + 60 - camX * 0.2) % 900 + 900) % 900 - 120;
        ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx + 46, 0); ctx.lineTo(rx - 30, 360); ctx.lineTo(rx - 96, 360); ctx.closePath(); ctx.fill();
      }
    }
  };
  A.drawForeground = function (ctx, theme, camX, camY, t, mapW, mapH) {
    const T = THEMES[theme];
    const W = mapW * 32, H = mapH * 32;
    const bottomY = H - 360;
    // foreground grass blades along the bottom of the screen
    const fy = 360 - Math.max(0, bottomY - camY) * 0 + 0;
    for (let i = 0; i < 26; i++) {
      const bx = ((i * 52 - camX * 1.25) % 1352 + 1352) % 1352 - 40;
      const sway = Math.sin(t / 700 + i * 1.3) * 2.5;
      ctx.fillStyle = i % 3 === 0 ? T.front : shade(T.front, -0.15);
      for (let k = 0; k < 3; k++) {
        const h = 16 + ((i * 7 + k * 5) % 12);
        ctx.fillRect(Math.round(bx + k * 7 + sway * (k + 1) / 3), 360 - h, 4, h);
      }
      if (i % 5 === 0) { ctx.fillStyle = '#fff2b0'; ctx.fillRect(Math.round(bx + 8 + sway), 360 - 26, 3, 3); }
    }
    // floating petals / spores / leaves
    const kind = AK.MAPS && AK.MAPS[theme === 'village' ? 'village' : theme] ? AK.MAPS[theme === 'village' ? 'village' : theme].ambient : 'petals';
    const n = 26;
    for (let i = 0; i < n; i++) {
      const seed = i * 97.13;
      let px, py, col, sz = 2;
      if (kind === 'petals') { px = ((seed + t * 0.02 * (0.5 + (i % 3) * 0.2) - camX * 0.9) % 700 + 700) % 700 - 30; py = ((seed * 1.7 + t * 0.03 * (0.6 + (i % 2) * 0.4)) % 380) - 10 + Math.sin(t / 500 + i) * 8; col = i % 3 === 0 ? '#ffd0e0' : '#fff0f4'; sz = 3; }
      else if (kind === 'spores') { px = ((seed + Math.sin(t / 900 + i) * 20 - camX * 0.9) % 700 + 700) % 700 - 30; py = ((seed * 1.3 - t * 0.012 * (0.5 + (i % 3) * 0.3)) % 360 + 360) % 360; col = i % 2 ? '#fff6a0' : '#d8ffb0'; }
      else if (kind === 'wind') { px = ((seed * 2 + t * 0.22 * (0.6 + (i % 3) * 0.3) - camX * 0.9) % 760 + 760) % 760 - 40; py = 40 + (seed * 1.1) % 260 + Math.sin(t / 600 + i) * 10; col = i % 3 === 0 ? '#fff0a0' : (i % 2 ? '#c8f0a0' : '#f0f8ff'); sz = i % 3 === 0 ? 4 : 2; }
      else { px = ((seed + Math.sin(t / 800 + i) * 24 - camX * 0.9) % 700 + 700) % 700 - 30; py = ((seed * 1.5 + t * 0.045 * (0.5 + (i % 3) * 0.25)) % 380) - 10; col = i % 2 ? '#f0a03a' : '#e86a3a'; sz = 3; }
      ctx.fillStyle = col; ctx.globalAlpha = 0.85;
      ctx.fillRect(Math.round(px), Math.round(py), sz, (i % 2) ? sz : Math.max(1, sz - 1));
    }
    ctx.globalAlpha = 1;
    // warm vignette
    const vg = ctx.createRadialGradient(320, 180, 200, 320, 180, 420);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(60,30,10,0.16)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, 640, 360);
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
    const len = 26 * (scale || 1);
    const dx = Math.cos(rad), dy = Math.sin(rad);
    const px = -dy, py = dx;
    // draw blade as sequence of 2px blocks (pixel-art friendly)
    for (let i = 3; i < len; i += 1.6) {
      const bx = hx + dx * i, by = hy + dy * i;
      const bw = i > len - 5 ? 1.2 : 2.4;
      P(x, bx - bw / 2 + px * 0, by - bw / 2, bw, bw, i % 3 < 2 ? w.blade : w.edge);
      if (i > len - 6) P(x, bx - 1, by - 1, 2, 2, w.edge);
    }
    // guard & grip
    P(x, hx - px * 4 - 2, hy - py * 4 - 2, 4, 4, w.guard);
    P(x, hx - dx * 2 - 1, hy - dy * 2 - 1, 3, 3, w.grip);
    if (w.gem) P(x, hx - 1, hy - 1, 2, 2, w.gem);
    // leaf accents for morgan blade
    if (w.leaf) {
      for (let i = 6; i < len - 4; i += 8) {
        const bx = hx + dx * i, by = hy + dy * i;
        P(x, bx + px * 3 - 1, by + py * 3 - 1, 3, 3, '#7fe06a'); P(x, bx + px * 4, by + py * 4, 2, 2, '#d8ff8a');
      }
    }
  }

  function heroFrameRaw(anim, f, gear) {
    const [c, x] = mk(48, 64);
    const p = pose(anim, f);
    const topC = GEAR_COL[gear.top] || GEAR_COL.top_cloth;
    const pantsC = GEAR_COL[gear.pants] || '#8a6a4a';
    const bootsC = GEAR_COL[gear.shoes] || '#7a5232';
    const gloveC = GEAR_COL[gear.gloves] || '#e8d8b8';
    const capeC = gear.cape ? GEAR_COL[gear.cape] : null;
    const skin = '#ffdcb8', skinD = '#e8b08a', hair = '#8a5a2a', hairL = '#b8844a', hairD = '#633c1a';
    const cx = 24 + p.lean; // body center x
    const bobY = p.bob;
    const feetY = 61;
    const spinS = p.spin ? Math.max(0.45, Math.abs(p.spin)) : 1; // horizontal squash when spinning

    // -------- shadow-less sprite (engine draws shadow) --------
    // cape (behind body)
    if (capeC && anim !== 'climb') {
      const sway = p.capeSway;
      P(x, cx - 12 + sway, 30 + bobY, 10, 20, shade(capeC, -0.15));
      P(x, cx - 13 + sway * 1.5, 42 + bobY, 11, 12, capeC);
      P(x, cx - 14 + sway * 2, 50 + bobY, 12, 4, shade(capeC, -0.25));
      P(x, cx - 11 + sway, 30 + bobY, 3, 19, shade(capeC, 0.2));
    }

    // legs
    const legBaseY = 50 + bobY;
    const legAX = cx - 7, legBX = cx + 2;
    P(x, legAX - 1 + Math.round(p.legA * 0.3), legBaseY + Math.max(0, -p.legA), 6, 9 - Math.min(3, Math.abs(p.legA) * 0.4), pantsC);
    P(x, legBX + Math.round(p.legB * 0.3), legBaseY + Math.max(0, -p.legB), 6, 9 - Math.min(3, Math.abs(p.legB) * 0.4), shade(pantsC, -0.12));
    // boots
    const bootOffA = Math.round(p.legA * 0.8), bootOffB = Math.round(p.legB * 0.8);
    P(x, legAX - 2 + bootOffA, feetY - 4, 8, 4, bootsC); P(x, legAX - 2 + bootOffA, feetY - 4, 8, 1, shade(bootsC, 0.25));
    P(x, legBX - 2 + bootOffB, feetY - 4, 8, 4, shade(bootsC, -0.12)); P(x, legBX - 2 + bootOffB, feetY - 4, 8, 1, shade(bootsC, 0.15));
    if (anim === 'sit') { P(x, cx - 8, 50 + bobY, 18, 6, pantsC); P(x, cx - 10, 54 + bobY, 7, 5, bootsC); P(x, cx + 8, 54 + bobY, 7, 5, shade(bootsC, -0.12)); }

    // torso
    const torX = cx - 9 * spinS, torW = 18 * spinS;
    P(x, torX, 31 + bobY, torW, 20, topC.main);
    P(x, torX, 31 + bobY, torW, 3, shade(topC.main, 0.25));
    P(x, torX + torW - 3, 31 + bobY, 3, 20, shade(topC.main, -0.22));
    P(x, torX, 36 + bobY, 3, 14, shade(topC.main, 0.15));
    // shirt collar & belt
    P(x, cx - 4, 31 + bobY, 8, 3, topC.sleeve);
    P(x, torX, 45 + bobY, torW, 3, '#6a4424'); P(x, cx - 2, 45 + bobY, 4, 3, '#f0c84a');
    // armor trim details
    if (gear.top === 'top_iron' || gear.top === 'top_guardian') {
      P(x, cx - 6, 35 + bobY, 12, 2, topC.trim); P(x, cx - 1, 38 + bobY, 2, 7, topC.trim);
      if (gear.top === 'top_guardian') { P(x, cx - 5, 40 + bobY, 3, 3, '#f0c85a'); P(x, cx + 2, 40 + bobY, 3, 3, '#f0c85a'); }
    } else if (gear.top === 'top_leather') {
      P(x, cx - 7, 34 + bobY, 2, 11, topC.trim); P(x, cx + 5, 34 + bobY, 2, 11, topC.trim); P(x, cx - 7, 37 + bobY, 14, 1, topC.trim);
    }

    // arms (back arm then front arm)
    const armA = p.armSwing;
    P(x, cx - 13 + Math.round(-armA * 0.4), 34 + bobY + Math.round(armA * 0.3), 5, 10, topC.sleeve);
    P(x, cx - 13 + Math.round(-armA * 0.4), 43 + bobY + Math.round(armA * 0.3), 5, 4, gloveC);
    // front arm (holds weapon)
    const hx = cx + 11, hy = 40 + bobY + Math.round(p.wOffY);
    P(x, cx + 9, 34 + bobY, 5, 9, topC.sleeve);
    P(x, cx + 9, 42 + bobY, 5, 4, gloveC);

    // -------- head --------
    const hdx = cx, hdy = 2 + bobY + p.headY;
    // ears
    P(x, hdx - 14, hdy + 14, 3, 5, skin); P(x, hdx + 11, hdy + 14, 3, 5, skinD);
    // face
    ell(x, hdx, hdy + 15, 13, 12.5, skin);
    P(x, hdx - 12, hdy + 23, 24, 3, skinD);
    // hair (back / top) unless helmet fully covers
    const helmet = gear.helmet;
    if (!helmet || helmet === 'cap_cloth' || helmet === 'cap_leather') {
      ell(x, hdx, hdy + 8, 14.5, 9.5, hair);
      P(x, hdx - 14, hdy + 8, 5, 9, hair); P(x, hdx + 10, hdy + 8, 4, 7, hairD);
      // bangs
      P(x, hdx - 11, hdy + 11, 22, 5, hair);
      P(x, hdx - 11, hdy + 14, 5, 4, hair); P(x, hdx + 7, hdy + 14, 4, 3, hair);
      P(x, hdx - 8, hdy + 12, 6, 2, hairL); P(x, hdx + 2, hdy + 11, 7, 2, hairL); P(x, hdx - 2, hdy + 6, 8, 2, hairL);
      // ahoge
      P(x, hdx + 1, hdy - 4, 3, 4, hair); P(x, hdx + 4, hdy - 3, 3, 2, hairL);
    }
    // eyes
    if (anim === 'climb') {
      // back of head when climbing
      ell(x, hdx, hdy + 9, 13, 11, hair); P(x, hdx - 8, hdy + 4, 8, 2, hairL);
      P(x, hdx - 12, hdy + 14, 4, 8, hairD); P(x, hdx + 8, hdy + 14, 4, 8, hairD);
    } else {
      const eyeY = hdy + 15;
      if (p.blink || anim === 'hurt') {
        P(x, hdx - 8, eyeY + 2, 5, 2, '#3a2a1e'); P(x, hdx + 3, eyeY + 2, 5, 2, '#3a2a1e');
      } else {
        // big cute eyes
        P(x, hdx - 8, eyeY, 5, 6, '#3a2a1e'); P(x, hdx + 3, eyeY, 5, 6, '#3a2a1e');
        P(x, hdx - 7, eyeY + 1, 3, 4, '#4a7ad8'); P(x, hdx + 4, eyeY + 1, 3, 4, '#4a7ad8');
        P(x, hdx - 8, eyeY, 2, 2, '#ffffff'); P(x, hdx + 3, eyeY, 2, 2, '#ffffff');
        P(x, hdx - 6, eyeY + 4, 2, 2, '#8fd0ff'); P(x, hdx + 5, eyeY + 4, 2, 2, '#8fd0ff');
      }
      // brows, blush, mouth
      P(x, hdx - 8, eyeY - 3, 5, 1, hairD); P(x, hdx + 3, eyeY - 3, 5, 1, hairD);
      P(x, hdx - 11, eyeY + 5, 3, 2, '#ffb4a4'); P(x, hdx + 8, eyeY + 5, 3, 2, '#ffb4a4');
      if (anim === 'attack' || anim === 'q' || anim === 'e' || anim === 'r') P(x, hdx - 2, eyeY + 7, 4, 2, '#8a3a2a');
      else P(x, hdx - 1, eyeY + 7, 3, 1, '#8a3a2a'), P(x, hdx - 2, eyeY + 6, 1, 1, '#8a3a2a'), P(x, hdx + 2, eyeY + 6, 1, 1, '#8a3a2a');
    }
    // helmets / caps
    if (helmet === 'cap_cloth') {
      ell(x, hdx, hdy + 7, 14, 8, '#4f9a4a'); P(x, hdx - 13, hdy + 8, 26, 4, '#3f7a3a');
      P(x, hdx - 12, hdy + 9, 24, 2, '#7fd06a'); P(x, hdx + 10, hdy + 4, 5, 5, '#ffd85a'); // feather
      P(x, hdx - 3, hdy + 12, 6, 2, '#f0e070');
    } else if (helmet === 'cap_leather') {
      ell(x, hdx, hdy + 7, 14.5, 8.5, '#9a6a3a'); P(x, hdx - 14, hdy + 8, 28, 4, '#7a4e28');
      P(x, hdx - 11, hdy + 4, 10, 2, '#c89a5a'); P(x, hdx - 14, hdy + 11, 4, 6, '#7a4e28'); P(x, hdx + 10, hdy + 11, 4, 6, '#7a4e28');
      P(x, hdx + 6, hdy + 6, 3, 3, '#ffd85a');
    } else if (helmet === 'helm_iron') {
      ell(x, hdx, hdy + 8, 14.5, 10, '#c0ccdc'); P(x, hdx - 14, hdy + 9, 28, 4, '#8f9bb0');
      P(x, hdx - 10, hdy + 3, 8, 3, '#f0f6ff'); P(x, hdx + 1, hdy + 1, 3, 8, '#e8f0fa'); // crest
      P(x, hdx - 1, hdy + 8, 3, 9, '#8f9bb0'); P(x, hdx - 12, hdy + 12, 4, 6, '#a8b4c6'); P(x, hdx + 8, hdy + 12, 4, 6, '#a8b4c6');
      P(x, hdx - 2, hdy + 10, 4, 3, '#4a9aff');
    } else if (helmet === 'helm_guardian') {
      ell(x, hdx, hdy + 8, 15, 10, '#4f8a4a'); P(x, hdx - 15, hdy + 9, 30, 4, '#f0c85a');
      P(x, hdx - 10, hdy + 3, 8, 3, '#8fd07a'); P(x, hdx - 2, hdy + 9, 4, 4, '#f0c85a');
      // horns
      P(x, hdx - 18, hdy + 2, 4, 6, '#f0d890'); P(x, hdx - 20, hdy, 4, 3, '#fff0b0');
      P(x, hdx + 14, hdy + 2, 4, 6, '#f0d890'); P(x, hdx + 16, hdy, 4, 3, '#fff0b0');
      P(x, hdx - 13, hdy + 12, 4, 6, '#3f7a3a'); P(x, hdx + 9, hdy + 12, 4, 6, '#3f7a3a');
    }

    // -------- weapon / shield --------
    if (p.shield) {
      // 방어 자세: 전방 방패
      const sx = cx + 12, sy = 34 + bobY;
      P(x, sx - 4, sy, 16, 22, '#e0b84a'); P(x, sx - 2, sy + 2, 12, 18, '#f6e2a0'); P(x, sx + 2, sy + 6, 4, 8, '#d86a4a');
      P(x, sx - 4, sy, 16, 2, '#fff0c0');
    }
    const wx = hx + p.wOffX, wy = hy;
    if (anim === 'climb') {
      // no weapon in hand while climbing
    } else {
      drawSword(x, gear.weapon, wx, wy, p.wAngle);
    }
    // necklace / ring accents (tiny)
    if (gear.necklace) P(x, cx - 2, 32 + bobY, 4, 3, gear.necklace === 'neck_silver' ? '#d8e0f0' : '#b07a3c');
    if (gear.ring) P(x, cx + 9, 43 + bobY, 3, 3, gear.ring === 'ring_ruby' ? '#e84a5a' : '#e8a04a');
    return c;
  }

  const heroCache = new Map();
  A.heroFrame = function (anim, f, gear) {
    const gk = [gear.weapon, gear.helmet, gear.top, gear.pants, gear.gloves, gear.shoes, gear.cape, gear.necklace, gear.ring].join(',');
    const key = anim + '|' + f + '|' + gk;
    if (heroCache.has(key)) return heroCache.get(key);
    if (heroCache.size > 600) heroCache.clear();
    const c = heroFrameRaw(anim, f, gear);
    heroCache.set(key, c);
    return c;
  };

  // NPC portrait + world sprite (whole npc drawn via heroFrame with a npc gear, or custom simple)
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
    const g = L.gear.weapon ? L.gear : Object.assign({}, L.gear, { weapon: 'wood' });
    let c = heroFrameRaw('idle', f % 4, g);
    if (!L.gear.weapon) { // hide weapon for non-combat NPCs: redraw & blank weapon region quickly by covering: simpler use a no-weapon gear with dummy 'none'
      const g2 = Object.assign({}, g, { weapon: 'none' });
      c = heroFrameRaw('idle', f % 4, g2);
    }
    // recolor hair: quick tint using multiply-ish overlay on hair region
    const x = c.getContext('2d');
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = L.hair + '33'; x.fillRect(10, 0, 28, 14);
    x.globalCompositeOperation = 'source-over';
    heroCache.set(key, c);
    return c;
  };
  A.portrait = function (lookId) {
    const gbk = lookId === 'hero' && AK.ART_GEAR ? Object.values(AK.ART_GEAR).join(',') : '';
    const key = 'portrait|' + lookId + '|' + gbk;
    if (heroCache.has(key)) return heroCache.get(key);
    const [c, x] = mk(64, 64);
    // background
    P(x, 0, 0, 64, 64, '#f8e8c4');
    P(x, 0, 0, 64, 8, '#f0d8a8'); P(x, 0, 56, 64, 8, '#e0c48c');
    for (let i = 0; i < 64; i += 8) P(x, i, 0, 2, 64, '#f4dcb0');
    // draw chibi hero big: scale 2.2 from head region of npc/hero frame
    let look = lookId;
    let frame;
    if (lookId === 'hero') {
      frame = A.heroFrame('idle', 0, AK.ART_GEAR ? AK.ART_GEAR : A.defaultGear());
      // current gear hero portrait built from head crop
      x.imageSmoothingEnabled = false;
      x.drawImage(frame, 6, 0, 36, 36, 4, 6, 56, 56);
    } else {
      frame = A.npcFrame(lookId, 0);
      x.drawImage(frame, 6, 0, 36, 36, 4, 6, 56, 56);
    }
    heroCache.set(key, c);
    return c;
  };

  // ============================================================
  //  MONSTERS (drawn each frame around feet-center origin (0,0))
  //  caller: ctx.save(); ctx.translate(sx, sy); ctx.scale(dir,1); drawMonster(...); ctx.restore();
  // ============================================================
  A.drawMonster = function (ctx, type, t, opt) {
    opt = opt || {};
    const hurt = opt.hurt || 0, state = opt.state || 'idle', animT = opt.animT || 0;
    ctx.save();
    if (hurt > 0) ctx.globalAlpha = (Math.floor(t / 40) % 2) ? 0.55 : 1;
    switch (type) {
      case 'slime': {
        const hop = Math.max(0, Math.sin(animT * 6));
        const sq = state === 'move' ? 1 + hop * 0.15 : 1 + Math.sin(t / 400) * 0.04;
        const w = 17 * sq, h = 14 / sq;
        P(ctx, -w + 2, -2, w * 2 - 4, 3, 'rgba(30,60,20,0.3)');
        ell(ctx, 0, -h - 1, w, h, '#5fbf4a');
        ell(ctx, 0, -h - 3, w - 3, h - 3, '#84dc66');
        ell(ctx, -5, -h - 6, 5, 4, '#c8faa0');
        // leaf on head
        P(ctx, -2, -h * 2 - 6, 3, 6, '#3f8a34'); P(ctx, 1, -h * 2 - 9, 8, 5, '#6fd05a'); P(ctx, 3, -h * 2 - 8, 4, 2, '#b4f28a');
        // eyes
        P(ctx, -8, -h - 3, 5, 6, '#20301a'); P(ctx, 4, -h - 3, 5, 6, '#20301a');
        P(ctx, -7, -h - 3, 2, 2, '#ffffff'); P(ctx, 5, -h - 3, 2, 2, '#ffffff');
        P(ctx, -3, -h + 3, 6, 2, '#2a5a24'); P(ctx, -5, -h + 2, 2, 1, '#ff9a8a'); P(ctx, 4, -h + 2, 2, 1, '#ff9a8a');
        break;
      }
      case 'snail': {
        const stretch = state === 'attack' ? 4 : Math.sin(t / 500) * 1.5;
        // body
        ell(ctx, -2 + stretch, -6, 18, 7, '#f0d8a0'); ell(ctx, -2 + stretch, -8, 16, 5, '#fff0c8');
        P(ctx, -16 + stretch, -4, 26, 4, '#d8b878');
        // eye stalks
        P(ctx, -15 + stretch, -18, 3, 11, '#f0d8a0'); P(ctx, -8 + stretch, -20, 3, 13, '#f0d8a0');
        ell(ctx, -14 + stretch, -20, 4, 4, '#ffffff'); ell(ctx, -7 + stretch, -22, 4, 4, '#ffffff');
        P(ctx, -14 + stretch, -21, 3, 3, '#3a2a1a'); P(ctx, -7 + stretch, -23, 3, 3, '#3a2a1a');
        P(ctx, -12 + stretch, -11, 6, 2, '#c8804a');
        // shell (spiral)
        ell(ctx, 6, -16, 15, 15, '#e0763a'); ell(ctx, 6, -17, 12, 12, '#f49a52');
        ell(ctx, 7, -17, 9, 9, '#ffb86a'); ell(ctx, 8, -17, 6, 6, '#e0763a'); ell(ctx, 9, -17, 3, 3, '#ffd89a');
        P(ctx, 2, -26, 8, 2, '#ffd89a'); P(ctx, 16, -14, 3, 6, '#b85a22');
        break;
      }
      case 'mushroom': {
        const bob = Math.sin(t / 420) * 1.5;
        const shoot = state === 'attack' ? Math.max(0, 1 - Math.abs(animT - 0.15) * 6) : 0;
        P(ctx, -12, -2, 24, 3, 'rgba(60,40,20,0.3)');
        // stem
        P(ctx, -8, -22 + bob, 16, 22, '#f0e0c0'); P(ctx, -8, -22 + bob, 4, 22, '#fff4dc'); P(ctx, 4, -22 + bob, 4, 22, '#d8c49c');
        // face on stem
        P(ctx, -5, -15 + bob, 3, 4, '#3a2a1a'); P(ctx, 2, -15 + bob, 3, 4, '#3a2a1a'); P(ctx, -1, -10 + bob, 4, 2, '#8a3a2a');
        P(ctx, -8, -11 + bob, 2, 2, '#ffb0a0'); P(ctx, 6, -11 + bob, 2, 2, '#ffb0a0');
        // cap
        const capY = -22 + bob - shoot * 2;
        ell(ctx, 0, capY - 4, 19, 12, '#d84a3a'); ell(ctx, 0, capY - 7, 17, 9, '#f06a4a'); ell(ctx, -5, capY - 10, 8, 4, '#ff9a7a');
        P(ctx, -19, capY + 4, 38, 4, '#b8382a');
        // spots
        P(ctx, -10, capY - 8, 5, 4, '#fff0d8'); P(ctx, 4, capY - 12, 6, 5, '#fff0d8'); P(ctx, 9, capY - 3, 4, 3, '#fff0d8'); P(ctx, -3, capY - 2, 4, 3, '#fff0d8');
        if (shoot > 0) { P(ctx, -2, capY - 16, 4, 4, '#fff6a0'); }
        break;
      }
      case 'wolf': {
        const run = state === 'move' || state === 'attack';
        const sp = run ? animT * 14 : t / 300;
        const bob = Math.sin(sp) * 2;
        const head = state === 'attack' ? 6 : 0;
        // tail
        P(ctx, -22, -24 + bob, 8, 4, '#6a7a94'); P(ctx, -28, -28 + bob + Math.sin(t / 200) * 2, 8, 5, '#8a9ab8'); P(ctx, -31, -30 + bob, 5, 4, '#c8d4e8');
        // body
        ell(ctx, -2, -18 + bob, 19, 11, '#7a8ca8'); ell(ctx, -2, -21 + bob, 16, 7, '#9fb0c8');
        P(ctx, -14, -10 + bob, 20, 4, '#c8d4e8');
        // legs
        const lg = (ph) => Math.sin(sp + ph) * 4;
        P(ctx, -14 + lg(0), -9 + bob, 5, 9, '#6a7a94'); P(ctx, -6 + lg(2), -9 + bob, 5, 9, '#8a9ab8');
        P(ctx, 4 + lg(3), -9 + bob, 5, 9, '#6a7a94'); P(ctx, 11 + lg(1), -9 + bob, 5, 9, '#8a9ab8');
        P(ctx, -15 + lg(0), -2, 7, 3, '#3f4a5c'); P(ctx, 11 + lg(1), -2, 7, 3, '#3f4a5c');
        // head
        const hx = 16 + head, hy = -22 + bob + (state === 'attack' ? 3 : 0);
        ell(ctx, hx, hy, 11, 10, '#8a9ab8'); ell(ctx, hx + 4, hy + 2, 8, 6, '#c8d4e8');
        // ears
        P(ctx, hx - 8, hy - 14, 5, 7, '#6a7a94'); P(ctx, hx - 1, hy - 13, 5, 6, '#8a9ab8');
        P(ctx, hx - 7, hy - 12, 3, 4, '#e8a0a8'); P(ctx, hx, hy - 11, 3, 3, '#e8a0a8');
        // face
        P(ctx, hx + 2, hy - 2, 4, 4, state === 'attack' ? '#ff4a3a' : '#2a3444'); P(ctx, hx + 3, hy - 2, 2, 2, '#ffffff');
        P(ctx, hx + 10, hy + 4, 4, 3, '#2a2a34');
        P(ctx, hx + 7, hy + 7, 3, 3, '#ffffff'); P(ctx, hx + 11, hy + 7, 3, 3, '#ffffff');
        break;
      }
      case 'hedgehog': {
        const rolling = state === 'move' || state === 'attack';
        if (rolling) {
          const ang = t / 60;
          ell(ctx, 0, -14, 15, 15, '#8a5a34');
          for (let i = 0; i < 10; i++) {
            const a = ang + i * Math.PI / 5;
            P(ctx, Math.cos(a) * 12 - 2, -14 + Math.sin(a) * 12 - 2, 5, 5, i % 2 ? '#c88a4a' : '#f0c078');
          }
          ell(ctx, 0, -14, 8, 8, '#a86a3c'); ell(ctx, 0, -14, 4, 4, '#f0c890');
        } else {
          P(ctx, -14, -2, 28, 3, 'rgba(60,40,20,0.3)');
          // spikes back
          for (let i = 0; i < 7; i++) { P(ctx, -14 + i * 3, -26 - (i % 2) * 3, 4, 8, i % 2 ? '#8a5a34' : '#c88a4a'); }
          ell(ctx, -2, -14, 15, 11, '#8a5a34'); ell(ctx, -2, -16, 12, 8, '#b07a44');
          ell(ctx, 10, -12, 8, 8, '#f0d0a0'); // face
          P(ctx, 9, -14, 3, 4, '#2a1e14'); P(ctx, 14, -14, 3, 4, '#2a1e14'); P(ctx, 12, -8, 3, 2, '#3a2a1e');
          P(ctx, 7, -9, 3, 2, '#ffb0a0'); P(ctx, 16, -9, 2, 2, '#ffb0a0');
          P(ctx, 16, -11, 3, 3, '#3a2a1e');
        }
        break;
      }
      case 'golem': {
        const windup = state === 'windup' ? animT : 0;
        const slam = state === 'attack' ? Math.max(0, 1 - animT * 2.2) : 0;
        const armY = state === 'windup' ? -Math.min(1, animT / 0.5) * 22 : (state === 'attack' ? -14 + Math.min(1, animT * 5) * 20 : 0);
        const bob = state === 'move' ? Math.abs(Math.sin(animT * 5)) * 2 : 0;
        P(ctx, -20, -3, 40, 4, 'rgba(40,30,20,0.3)');
        // legs
        P(ctx, -16, -14, 12, 14, '#7a808a'); P(ctx, 4, -14, 12, 14, '#6a707a'); P(ctx, -18, -4, 16, 4, '#5a606a'); P(ctx, 2, -4, 16, 4, '#5a606a');
        // body
        P(ctx, -19, -40 + bob, 38, 28, '#8a9098'); P(ctx, -19, -40 + bob, 38, 4, '#b0b8c0'); P(ctx, 9, -40 + bob, 10, 28, '#70767e');
        // moss & cracks
        P(ctx, -14, -38 + bob, 9, 4, '#6fb04a'); P(ctx, -8, -35 + bob, 4, 3, '#8fd06a'); P(ctx, 2, -26 + bob, 2, 8, '#5a6068'); P(ctx, -6, -20 + bob, 8, 2, '#5a6068');
        // core
        P(ctx, -5, -28 + bob, 10, 8, '#f0a03a'); P(ctx, -3, -26 + bob, 6, 4, '#ffe08a');
        // head
        P(ctx, -11, -52 + bob, 22, 14, '#9aa2aa'); P(ctx, -11, -52 + bob, 22, 3, '#c0c8d0');
        P(ctx, -7, -46 + bob, 4, 4, '#ffe07a'); P(ctx, 3, -46 + bob, 4, 4, '#ffe07a'); P(ctx, -3, -41 + bob, 6, 1, '#5a6068');
        // arms (raise on windup, slam down)
        P(ctx, -30, -42 + bob + armY, 12, 24, '#7a808a'); P(ctx, 18, -42 + bob + armY, 12, 24, '#7a808a');
        P(ctx, -33, -20 + bob + armY, 18, 14, '#9aa2aa'); P(ctx, 15, -20 + bob + armY, 18, 14, '#9aa2aa');
        P(ctx, -33, -20 + bob + armY, 18, 3, '#c0c8d0'); P(ctx, 15, -20 + bob + armY, 18, 3, '#c0c8d0');
        if (state === 'windup') { P(ctx, -30, -46 + bob + armY, 4, 4, '#ffe07a'); P(ctx, 26, -46 + bob + armY, 4, 4, '#ffe07a'); }
        break;
      }
      case 'bat': {
        const flap = Math.sin(t / 90);
        const wy = flap * 8;
        P(ctx, -18, -18 - 2 - wy, 12, 10, '#6a4a8a'); P(ctx, 6, -18 - 2 - wy, 12, 10, '#6a4a8a');
        P(ctx, -22, -16 - 4 - wy * 0.6, 6, 5, '#8a6aaa'); P(ctx, 16, -16 - 4 - wy * 0.6, 6, 5, '#8a6aaa');
        ell(ctx, 0, -14, 9, 8, '#4a3466'); ell(ctx, 0, -16, 6, 5, '#6a4a8a');
        P(ctx, -7, -24, 4, 7, '#4a3466'); P(ctx, 3, -24, 4, 7, '#4a3466');
        P(ctx, -4, -15, 3, 3, '#ffe04a'); P(ctx, 1, -15, 3, 3, '#ffe04a');
        P(ctx, -2, -9, 2, 3, '#ffffff'); P(ctx, 1, -9, 2, 3, '#ffffff');
        break;
      }
    }
    ctx.restore();
  };

  // ============================================================
  //  BOSS — 고목의 수호자 모르가 (canvas 220x220, origin at feet center)
  // ============================================================
  A.drawBoss = function (ctx, t, opt) {
    opt = opt || {};
    const state = opt.state || 'idle'; // idle|windup|slam|sweep|volley|dead|hurt
    const phase = opt.phase || 1;
    const animT = opt.animT || 0;
    const sway = Math.sin(t / 900) * 3;
    const armL = state === 'windup' ? -Math.min(1, animT / 0.45) * 46 : (state === 'slam' ? 26 * Math.min(1, animT * 5) : 0);
    const armR = state === 'volley' ? -Math.min(1, animT / 0.4) * 34 : (state === 'sweep' ? -20 : armL);
    const eyeC = phase >= 2 ? '#ff5a3a' : '#ffd24a';
    const glowC = phase >= 2 ? '#ff7a4a' : '#ffd24a';
    ctx.save();
    if (state === 'dead') { ctx.globalAlpha = Math.max(0, 1 - animT * 0.8); ctx.translate(0, animT * 30); }
    // root base
    for (let i = -3; i <= 3; i++) {
      ell(ctx, i * 26, -8, 22, 16, i % 2 ? '#5a3a22' : '#6a4628');
    }
    ell(ctx, 0, -22, 62, 26, '#6a4628'); ell(ctx, 0, -26, 54, 20, '#82583a');
    // trunk body
    P(ctx, -42, -128, 84, 108, '#7a5030');
    P(ctx, -42, -128, 22, 108, '#946640'); P(ctx, 22, -128, 20, 108, '#5c3a20');
    // bark texture
    for (let i = 0; i < 7; i++) { const yy = -120 + i * 14; P(ctx, -34 + sway * 0.3, yy, 22, 3, '#623e22'); P(ctx, 6, yy + 6, 26, 3, '#623e22'); }
    // glowing runes
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t / 400);
    P(ctx, -24, -84, 5, 14, glowC); P(ctx, 16, -76, 5, 18, glowC); P(ctx, -8, -36, 16, 5, glowC);
    ctx.globalAlpha = 1;
    // face: eyes + moss beard
    P(ctx, -28, -104, 18, 12, '#24160c'); P(ctx, 10, -104, 18, 12, '#24160c');
    P(ctx, -24, -100, 8, 6, eyeC); P(ctx, 14, -100, 8, 6, eyeC);
    P(ctx, -22, -100, 3, 3, '#fff6c8'); P(ctx, 16, -100, 3, 3, '#fff6c8');
    // eyebrows (angry)
    P(ctx, -30, -110, 20, 4, '#4a2e18'); P(ctx, 8, -110, 20, 4, '#4a2e18');
    // mouth
    P(ctx, -16, -80, 32, 8, '#2a180e'); P(ctx, -12, -80, 6, 4, '#d8c890'); P(ctx, 6, -80, 6, 4, '#d8c890');
    if (phase >= 2) { P(ctx, -14, -78, 4, 6, '#fff0c0'); P(ctx, 10, -78, 4, 6, '#fff0c0'); }
    // moss beard
    P(ctx, -20, -72, 40, 8, '#6fa04a'); P(ctx, -14, -64, 28, 8, '#5a8a3c'); P(ctx, -8, -56, 16, 6, '#6fa04a'); P(ctx, -6, -70, 8, 4, '#9fd06a');
    // canopy crown
    ell(ctx, -30, -150, 34, 24, '#c86a2a'); ell(ctx, 26, -152, 36, 26, '#d87a30'); ell(ctx, 0, -166, 40, 26, '#e8903a');
    ell(ctx, -14, -172, 22, 14, '#f0a84a'); ell(ctx, 18, -168, 20, 12, '#f4b85a');
    for (let i = 0; i < 12; i++) { const a = i * 0.9 + t / 2400; P(ctx, -44 + ((i * 37) % 86), -188 + ((i * 29) % 26), 6, 5, i % 3 ? '#f0a04a' : '#d86a2a'); }
    // hanging leaves
    for (let i = 0; i < 6; i++) { const lx = -46 + i * 18 + sway; P(ctx, lx, -136 + (i % 2) * 6, 4, 12, i % 2 ? '#8fbf4a' : '#e8903a'); P(ctx, lx - 1, -124 + (i % 2) * 6, 6, 4, '#8fbf4a'); }
    // arms (branches)
    // left arm
    ctx.save(); ctx.translate(-42, -96); ctx.rotate((armL) * Math.PI / 180);
    P(ctx, -56, -10, 58, 20, '#7a5030'); P(ctx, -56, -10, 58, 6, '#946640');
    P(ctx, -78, -22, 26, 34, '#8a5c38'); P(ctx, -86, -18, 10, 12, '#a8703f'); P(ctx, -86, 2, 10, 12, '#a8703f'); P(ctx, -72, -30, 8, 10, '#6fa04a');
    ctx.restore();
    // right arm
    ctx.save(); ctx.translate(42, -96); ctx.rotate((-armR) * Math.PI / 180);
    P(ctx, -2, -10, 58, 20, '#6a4628'); P(ctx, -2, -10, 58, 6, '#82583a');
    P(ctx, 52, -22, 28, 34, '#7a5030'); P(ctx, 62, -18, 10, 12, '#946640'); P(ctx, 62, 2, 10, 12, '#946640'); P(ctx, 48, -30, 8, 10, '#6fa04a');
    ctx.restore();
    // phase 2 aura
    if (phase >= 2) {
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t / 200);
      ell(ctx, 0, -90, 86, 104, '#ff7a4a');
      ctx.globalAlpha = 1;
    }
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
