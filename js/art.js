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

  // ---------- theme palettes (soft, atmospheric) ----------
  const THEMES = {
    village: { sky: ['#86c8ea', '#bfe4ef', '#eef7ea'], grass: '#69b64b', grassL: '#8fd668', grassD: '#438537', dirt: '#a8794c', dirtD: '#7f5936', dirtL: '#c29466', deep: '#8a6642', deepD: '#7a5a3a', stone: '#c9c1ab', stoneD: '#9c927b', far: '#b3d6c4', mid: '#86ba7c', leaf: '#4f9a4a', leafL: '#86cf6c', front: '#40753a', haze: '#eaf6e6' },
    forest: { sky: ['#6cb6c8', '#a4d8cc', '#dcefcf'], grass: '#4fa24a', grassL: '#79c968', grassD: '#357a3c', dirt: '#8f6a45', dirtD: '#6b4b2e', dirtL: '#ab865c', deep: '#7a5d40', deepD: '#6b5138', stone: '#a3ab96', stoneD: '#7b8375', far: '#a3cdb4', mid: '#5f9873', leaf: '#377f4a', leafL: '#66bc68', front: '#2f6a42', haze: '#dff2df' },
    hill:   { sky: ['#7fbfe0', '#b9e0f0', '#f7efcc'], grass: '#9bc153', grassL: '#c0dc72', grassD: '#6f9538', dirt: '#bd9660', dirtD: '#95713f', dirtL: '#d6b27c', deep: '#a5875a', deepD: '#94784e', stone: '#c3bb9e', stoneD: '#999274', far: '#c3d9ad', mid: '#9dc07e', leaf: '#78ab4c', leafL: '#b2d76e', front: '#6b8f3a', haze: '#f2f2da' },
    nest:   { sky: ['#e8a878', '#f4c68a', '#fbe6c0'], grass: '#b98040', grassL: '#dba55a', grassD: '#855525', dirt: '#7a5034', dirtD: '#5b3a25', dirtL: '#96694a', deep: '#664534', deepD: '#583a2c', stone: '#8a7a6a', stoneD: '#665b4e', far: '#c99a72', mid: '#9a6a4a', leaf: '#c9782f', leafL: '#e8a64e', front: '#6a4028', haze: '#f6dcb8' },
  };
  A.THEMES = THEMES;

  // ============================================================
  //  TILES (32 x 32) — soft, low-noise, seamless pixel tiles
  // ============================================================
  A.tiles = {};
  A.buildTiles = function () {
    for (const th in THEMES) {
      const T = THEMES[th];
      const set = { groundTop: [], groundFill: [], groundDeep: [], stone: [], platform: [], ladder: [], rope: [], water: [] };
      const light = (c) => shade(c, 0.16), dark = (c) => shade(c, -0.12), deep = (c) => shade(c, -0.22);

      // ---- ground top: grass cap + dithered edge + soil ----
      for (let v = 0; v < 4; v++) set.groundTop.push((() => {
        const [c, x] = mk(32, 32); const r = seeded(100 + v * 13 + th.length * 7);
        P(x, 0, 0, 32, 32, T.dirt);
        // soft strata & pebbles (low contrast)
        for (let i = 0; i < 3; i++) P(x, Math.floor(r() * 24), 14 + Math.floor(r() * 14), 5 + Math.floor(r() * 4), 1, dark(T.dirt));
        for (let i = 0; i < 2; i++) P(x, Math.floor(r() * 26), 13 + Math.floor(r() * 15), 2, 2, T.dirtD);
        for (let i = 0; i < 2; i++) P(x, Math.floor(r() * 28), 14 + Math.floor(r() * 14), 2, 1, T.dirtL);
        // grass cap
        P(x, 0, 0, 32, 8, T.grass);
        P(x, 0, 0, 32, 2, T.grassL);
        P(x, 0, 2, 32, 1, shade(T.grass, 0.1));
        // dithered lower edge (no comb)
        for (let i = 0; i < 32; i++) {
          const k = (i + v * 3) % 4, k2 = (i + v * 5) % 8;
          if (k === 0) P(x, i, 8, 1, 1, T.grass);
          if (k2 === 0) P(x, i, 9, 1, 1, T.grass);
          if (k2 === 4) P(x, i, 10, 1, 1, T.grassD);
        }
        // soft shadow under the turf
        for (let i = 0; i < 32; i += 2) if ((i / 2 + v) % 2 === 0) P(x, i, 11, 2, 1, dark(T.dirt));
        // sparse tufts
        if (v % 2 === 0) { P(x, 5, 3, 1, 2, T.grassL); P(x, 20, 4, 1, 2, T.grassL); P(x, 6, 2, 1, 2, T.grass); P(x, 21, 3, 1, 2, T.grass); }
        if (v === 2) { P(x, 12, 2, 2, 2, '#fff6d0'); P(x, 13, 3, 1, 1, '#ffd85a'); P(x, 12, 4, 1, 2, T.grassD); }
        if (v === 3) { P(x, 24, 2, 2, 2, '#ffc0d4'); P(x, 25, 3, 1, 1, '#fff0a8'); P(x, 24, 4, 1, 2, T.grassD); }
        return c;
      })());

      // ---- ground fill: quiet soil ----
      for (let v = 0; v < 3; v++) set.groundFill.push((() => {
        const [c, x] = mk(32, 32); const r = seeded(200 + v * 17 + th.length * 5);
        P(x, 0, 0, 32, 32, T.dirt);
        for (let i = 0; i < 3; i++) P(x, Math.floor(r() * 24), Math.floor(r() * 28), 5, 1, dark(T.dirt));
        for (let i = 0; i < 2; i++) P(x, Math.floor(r() * 26), Math.floor(r() * 26), 2, 2, T.dirtD);
        for (let i = 0; i < 2; i++) P(x, Math.floor(r() * 28), Math.floor(r() * 28), 2, 1, T.dirtL);
        return c;
      })());

      // ---- deep earth: very quiet, dark (rows far below the surface) ----
      for (let v = 0; v < 2; v++) set.groundDeep.push((() => {
        const [c, x] = mk(32, 32); const r = seeded(260 + v * 11 + th.length * 3);
        P(x, 0, 0, 32, 32, T.deep);
        for (let i = 0; i < 3; i++) P(x, Math.floor(r() * 24), Math.floor(r() * 28), 5, 1, T.deepD);
        for (let i = 0; i < 2; i++) P(x, Math.floor(r() * 26), Math.floor(r() * 26), 2, 2, T.deepD);
        if (v === 1) P(x, 10 + Math.floor(r() * 10), 12 + Math.floor(r() * 8), 3, 2, shade(T.deep, 0.07));
        return c;
      })());

      // ---- stone bricks ----
      for (let v = 0; v < 2; v++) set.stone.push((() => {
        const [c, x] = mk(32, 32);
        P(x, 0, 0, 32, 32, shade(T.stoneD, -0.18));
        const brick = (bx, by, bw, bh) => {
          P(x, bx, by, bw, bh, T.stone);
          P(x, bx, by, bw, 2, light(T.stone));
          P(x, bx, by + bh - 2, bw, 2, T.stoneD);
          P(x, bx + bw - 2, by, 2, bh, T.stoneD);
          if (v === 1) P(x, bx + 3, by + 4, 4, 1, shade(T.stone, 0.1));
        };
        brick(0, 0, 16, 15); brick(16, 0, 16, 15);
        brick(-8 + (v ? 2 : 0), 16, 15, 15); brick(8 + (v ? 2 : 0), 16, 15, 15); brick(24 + (v ? 2 : 0), 16, 15, 15);
        return c;
      })());

      // ---- one-way wooden plank platform ----
      for (let v = 0; v < 2; v++) set.platform.push((() => {
        const [c, x] = mk(32, 32);
        P(x, 0, 0, 32, 12, '#c08a4c');
        P(x, 0, 0, 32, 2, '#e2b478');
        P(x, 0, 2, 32, 1, '#d6a45e');
        P(x, 0, 9, 32, 2, '#9a6c3c');
        P(x, 0, 11, 32, 1, '#6e4a28');
        P(x, 4 + v * 3, 5, 6, 1, '#ac7a40'); P(x, 18, 6 + v, 8, 1, '#ac7a40'); P(x, 12 + v * 4, 3, 3, 1, '#e2b478');
        P(x, 3, 4, 2, 2, '#f0d098'); P(x, 27, 4, 2, 2, '#f0d098');
        // bracket hint below
        P(x, 2, 12, 3, 3, '#8a5e34'); P(x, 27, 12, 3, 3, '#8a5e34');
        return c;
      })());

      // ---- ladder ----
      set.ladder.push((() => {
        const [c, x] = mk(32, 32);
        for (const rx of [4, 25]) {
          P(x, rx, 0, 4, 32, '#b67f46'); P(x, rx, 0, 1, 32, '#e2b478'); P(x, rx + 3, 0, 1, 32, '#7c5228');
        }
        for (let yy = 4; yy < 32; yy += 8) {
          P(x, 4, yy, 25, 4, '#c99252'); P(x, 4, yy, 25, 1, '#e8bc7c'); P(x, 4, yy + 3, 25, 1, '#8a5e34');
          P(x, 5, yy + 1, 2, 2, '#6e4a28'); P(x, 26, yy + 1, 2, 2, '#6e4a28');
        }
        return c;
      })());

      // ---- rope ----
      set.rope.push((() => {
        const [c, x] = mk(32, 32);
        for (let yy = 0; yy < 32; yy += 4) {
          const o = (yy / 4) % 2;
          P(x, 12 + o, yy, 7, 4, '#b8854a'); P(x, 12 + o, yy, 2, 2, '#ead098'); P(x, 17 + o, yy + 2, 2, 2, '#7e562c');
          P(x, 18 - o, yy + 1, 1, 2, '#8a6234');
        }
        P(x, 11, 0, 9, 3, '#9a6c3c'); P(x, 12, 0, 2, 2, '#ead098');
        return c;
      })());

      // ---- water (3 frames) ----
      for (let f = 0; f < 3; f++) set.water.push((() => {
        const [c, x] = mk(32, 32);
        P(x, 0, 0, 32, 32, '#3f8ad2');
        P(x, 0, 0, 32, 3, '#6fb2e8'); P(x, 0, 3, 32, 1, '#8fcbf4');
        P(x, 0, 30, 32, 2, '#2f6cb0');
        for (let i = 0; i < 3; i++) {
          const wx = (i * 11 + f * 5) % 26;
          P(x, wx, 7 + i * 8, 7, 2, '#9fd4f8'); P(x, (wx + 13) % 26, 11 + i * 8, 5, 1, '#6fb2e8');
        }
        return c;
      })());

      A.tiles[th] = set;
    }
  };

  // ============================================================
  //  BACKGROUNDS (layered parallax, desaturated + atmospheric haze)
  // ============================================================
  function drawCloud(x, cx, cy, s, alpha) {
    const c1 = `rgba(255,255,255,${alpha})`, c2 = `rgba(232,244,250,${alpha})`;
    Ep(x, cx, cy, 30 * s, 12 * s, c2);
    Ep(x, cx - 20 * s, cy + 5 * s, 17 * s, 8 * s, c2);
    Ep(x, cx + 20 * s, cy + 5 * s, 19 * s, 9 * s, c2);
    Ep(x, cx + 3 * s, cy - 5 * s, 17 * s, 9 * s, c1);
    Ep(x, cx - 9 * s, cy + 1 * s, 12 * s, 6 * s, c1);
  }
  A.drawBackground = function (ctx, theme, camX, camY, t, mapW, mapH) {
    const T = THEMES[theme] || THEMES.village;
    // sky gradient
    const g = ctx.createLinearGradient(0, 0, 0, 360);
    g.addColorStop(0, T.sky[0]); g.addColorStop(0.58, T.sky[1]); g.addColorStop(1, T.sky[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 360);
    const W = mapW * 32, H = mapH * 32;
    const maxY = Math.max(0, H - 360);
    const cy = Math.min(camY, maxY) * 0.3;
    // sun with soft halo
    const sx = 536, sy = 68 - cy * 0.12;
    const sg = ctx.createRadialGradient(sx, sy, 8, sx, sy, 94);
    sg.addColorStop(0, theme === 'nest' ? 'rgba(255,236,180,0.85)' : 'rgba(255,250,214,0.8)');
    sg.addColorStop(0.45, theme === 'nest' ? 'rgba(255,220,150,0.28)' : 'rgba(255,246,190,0.26)');
    sg.addColorStop(1, 'rgba(255,246,190,0)');
    ctx.fillStyle = sg; ctx.fillRect(sx - 94, sy - 94, 188, 188);
    Ep(ctx, sx, sy, 26, 26, theme === 'nest' ? '#ffe9b4' : '#fffbe4');

    // ---- FAR layer (0.12x) ----
    const fx = camX * 0.12;
    if (theme === 'forest') {
      for (let i = 0; i < 11; i++) {
        const hx = ((i * 210 - fx) % 2310 + 2310) % 2310 - 160;
        Ep(ctx, hx, 286 - cy * 0.35, 128, 118, T.far);
        Ep(ctx, hx + 34, 250 - cy * 0.35, 84, 86, shade(T.far, 0.12));
      }
    } else if (theme === 'nest') {
      for (let i = 0; i < 9; i++) {
        const hx = ((i * 290 - fx) % 2610 + 2610) % 2610 - 200;
        Ep(ctx, hx, 250 - cy * 0.35, 160, 130, T.far);
      }
    } else {
      for (let i = 0; i < 9; i++) {
        const hx = ((i * 260 - fx) % 2340 + 2340) % 2340 - 200;
        const bh = 104 + (i * 37 % 54);
        Ep(ctx, hx, 304 - cy * 0.35, 168, bh, T.far);
        Ep(ctx, hx + 104, 318 - cy * 0.35, 128, bh * 0.66, shade(T.far, 0.12));
      }
    }
    // clouds (0.2x) — flat, calm
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 270 + t * 0.003 * (1 + i % 2) - camX * 0.2) % 1620 + 1620) % 1620 - 150;
      const cyy = 30 + (i * 47) % 78 - cy * 0.16;
      drawCloud(ctx, cx, cyy, 0.72 + (i % 3) * 0.22, 0.82);
    }
    // atmospheric haze band behind mid layer
    ctx.save(); ctx.globalAlpha = 0.34;
    const hz2 = ctx.createLinearGradient(0, 120, 0, 340);
    hz2.addColorStop(0, 'rgba(255,255,255,0)'); hz2.addColorStop(0.7, T.haze); hz2.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = hz2; ctx.fillRect(0, 120, 640, 240); ctx.restore();

    // ---- MID layer (0.34x) — muted, lower contrast ----
    const mx = camX * 0.34, my = camY * 0.32;
    const midL = shade(T.mid, 0.14), midD = shade(T.mid, -0.16);
    if (theme === 'village' || theme === 'hill') {
      for (let i = 0; i < 10; i++) {
        const hx = ((i * 230 - mx) % 2300 + 2300) % 2300 - 180;
        Ep(ctx, hx, 352 - my, 150, 80, T.mid);
        Ep(ctx, hx + 46, 332 - my, 86, 52, midL);
      }
      if (theme === 'village') {
        for (let i = 0; i < 7; i++) {
          const hx = ((i * 330 - mx + 140) % 2310 + 2310) % 2310 - 120;
          if (i % 2 === 0) {
            P(ctx, hx - 13, 274 - my, 26, 18, shade(T.mid, 0.34));
            P(ctx, hx - 17, 266 - my, 34, 9, shade(T.mid, -0.24));
            P(ctx, hx - 2, 284 - my, 5, 8, shade(T.mid, -0.18));
          }
          const tx = hx + 70;
          P(ctx, tx, 292 - my, 6, 26, shade(T.mid, -0.32));
          Ep(ctx, tx + 3, 282 - my, 22, 17, midL); Ep(ctx, tx + 1, 286 - my, 16, 12, T.mid);
        }
      } else {
        for (let i = 0; i < 3; i++) {
          const wx = ((i * 760 - mx + 300) % 2280 + 2280) % 2280 - 100;
          const wy = 232 - my;
          P(ctx, wx - 6, wy, 12, 58, '#cdbf9c'); P(ctx, wx - 6, wy, 4, 58, '#ddd0b0'); P(ctx, wx + 2, wy, 4, 58, '#b8aa88');
          P(ctx, wx - 9, wy - 5, 18, 8, shade(T.mid, -0.34)); P(ctx, wx - 7, wy - 8, 14, 5, shade(T.mid, -0.2));
          P(ctx, wx - 2, wy + 22, 5, 9, '#8a6a48');
          ctx.save(); ctx.translate(wx, wy + 3); ctx.rotate(t / 5200 + i);
          for (let k = 0; k < 4; k++) {
            ctx.rotate(Math.PI / 2);
            P(ctx, 2, -2, 20, 4, '#e8dcc0'); P(ctx, 16, -2, 6, 4, shade(T.mid, -0.26)); P(ctx, 2, 1, 20, 1, '#c4b594');
          }
          ctx.restore();
          P(ctx, wx - 2, wy + 1, 4, 4, shade(T.mid, -0.36));
        }
      }
    } else if (theme === 'forest') {
      for (let i = 0; i < 12; i++) {
        const tx = ((i * 190 - mx) % 2280 + 2280) % 2280 - 120;
        const th = 118 + (i * 29) % 46;
        P(ctx, tx + 4, 352 - th - my, 9, th, shade(T.mid, -0.34));
        Ep(ctx, tx + 8, 352 - th - my, 46, 36, T.mid);
        Ep(ctx, tx - 8, 344 - th - my, 28, 22, midL);
        Ep(ctx, tx + 22, 346 - th - my, 26, 20, midD);
      }
    } else {
      for (let i = 0; i < 10; i++) {
        const tx = ((i * 220 - mx) % 2200 + 2200) % 2200 - 150;
        const th = 150 + (i * 41) % 70;
        P(ctx, tx + 4, 372 - th - my, 16, th, shade(T.mid, -0.28));
        Ep(ctx, tx + 12, 372 - th - my, 56, 40, T.mid);
        Ep(ctx, tx - 14, 360 - th - my, 30, 24, midL);
        Ep(ctx, tx + 34, 364 - th - my, 28, 20, midD);
      }
    }
    // very soft light rays
    if (theme === 'forest' || theme === 'hill') {
      ctx.save();
      for (let i = 0; i < 3; i++) {
        const rx = ((i * 240 + 80 - camX * 0.18) % 960 + 960) % 960 - 140;
        const lg = ctx.createLinearGradient(rx, 0, rx - 60, 320);
        lg.addColorStop(0, 'rgba(255,250,200,0.10)'); lg.addColorStop(1, 'rgba(255,250,200,0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx + 44, 0); ctx.lineTo(rx - 34, 320); ctx.lineTo(rx - 96, 320); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  };
  A.drawForeground = function (ctx, theme, camX, camY, t, mapW, mapH) {
    const T = THEMES[theme] || THEMES.village;
    // sparse drifting motes (kept away from the feet area)
    const kind = (AK.MAPS && AK.MAPS[theme] && AK.MAPS[theme].ambient) || 'petals';
    const n = 10;
    for (let i = 0; i < n; i++) {
      const seed = i * 137.3 + 11;
      let px, py, col, sz = 2;
      if (kind === 'petals') { px = ((seed + t * 0.014 * (0.5 + (i % 3) * 0.2) - camX * 0.9) % 700 + 700) % 700 - 30; py = ((seed * 1.7 + t * 0.02 * (0.6 + (i % 2) * 0.4)) % 240) - 6 + Math.sin(t / 700 + i) * 6; col = i % 3 === 0 ? '#ffd6e2' : '#fff2f6'; sz = 2; }
      else if (kind === 'spores') { px = ((seed + Math.sin(t / 1100 + i) * 18 - camX * 0.9) % 700 + 700) % 700 - 30; py = 18 + ((seed * 1.3 - t * 0.008 * (0.5 + (i % 3) * 0.3)) % 220 + 220) % 220; col = i % 2 ? '#fff2a8' : '#d4f0b0'; }
      else if (kind === 'wind') { px = ((seed * 2 + t * 0.2 * (0.6 + (i % 3) * 0.3) - camX * 0.9) % 760 + 760) % 760 - 40; py = 26 + (seed * 1.1) % 190 + Math.sin(t / 700 + i) * 8; col = i % 3 === 0 ? '#fff0a8' : (i % 2 ? '#d0ecc0' : '#f2f8ff'); sz = 2; }
      else { px = ((seed + Math.sin(t / 900 + i) * 20 - camX * 0.9) % 700 + 700) % 700 - 30; py = ((seed * 1.5 + t * 0.03 * (0.5 + (i % 3) * 0.25)) % 230) - 6; col = i % 2 ? '#e8a850' : '#d87a48'; sz = 2; }
      ctx.globalAlpha = 0.55; ctx.fillStyle = col;
      ctx.fillRect(Math.round(px), Math.round(py), sz, (i % 2) ? sz : 1);
    }
    ctx.globalAlpha = 1;
    // soft bottom grounding gradient + gentle corner vignette
    const bg = ctx.createLinearGradient(0, 286, 0, 360);
    bg.addColorStop(0, 'rgba(30,18,8,0)'); bg.addColorStop(1, 'rgba(30,18,8,0.26)');
    ctx.fillStyle = bg; ctx.fillRect(0, 286, 640, 74);
    const vg = ctx.createRadialGradient(320, 170, 230, 320, 170, 430);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(40,24,10,0.12)');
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
  //  MONSTERS — colored outline + 3~4 tone shading (feet-center origin)
  // ============================================================
  const MON_OUTLINE = { slime: '#24421f', snail: '#4a2c1a', mushroom: '#4d221d', wolf: '#28303f', hedgehog: '#3b2717', golem: '#34363a', bat: '#2a1c3c' };
  const MON_SIL_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];

  function monsterBody(ctx, type, t, opt, sil) {
    const C = (c) => sil ? sil : c;
    const F = (px, py, w, h, c) => { ctx.fillStyle = C(c); ctx.fillRect(Math.round(px), Math.round(py), Math.round(w), Math.round(h)); };
    const E = (cx, cy, rx, ry, c) => { ctx.fillStyle = C(c); ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2); ctx.fill(); };
    const state = opt.state || 'idle', animT = opt.animT || 0;
    switch (type) {
      case 'slime': {
        const hop = Math.max(0, Math.sin(animT * 6));
        const sq = state === 'move' ? 1 + hop * 0.12 : 1 + Math.sin(t / 500) * 0.03;
        const w = 17 * sq, h = 14 / sq;
        const top = -h * 2 - 1;
        // leaf on head (behind body)
        F(-1, top - 4, 2, 6, '#3f8a34'); F(1, top - 9, 8, 5, '#6fd05a'); F(3, top - 8, 4, 2, '#b4f28a');
        E(0, -h - 1, w, h, '#4fa842');
        E(0, -h - 2.2, w - 2, h - 2, '#6ccf58');
        E(-1, -h - 4.5, w - 5.5, h - 4, '#96e67a');
        if (!sil) {
          E(-5, -h - 6.5, 4.5, 3, '#d0fcb2');
          E(0, -h + 4.5, w - 5, 3, '#3f9338');
          // eyes
          F(-8, -h - 3, 5, 6, '#1f331b'); F(3, -h - 3, 5, 6, '#1f331b');
          F(-8, -h - 3, 2, 2, '#ffffff'); F(3, -h - 3, 2, 2, '#ffffff');
          F(-6, -h + 1, 2, 1, '#7fd0a0'); F(5, -h + 1, 2, 1, '#7fd0a0');
          F(-2, -h + 4, 4, 2, '#2a5a24');
          F(-11, -h + 3, 3, 2, '#a8dd78'); F(8, -h + 3, 3, 2, '#a8dd78');
        }
        break;
      }
      case 'snail': {
        const stretch = state === 'attack' ? 4 : Math.sin(t / 600) * 1.5;
        // body
        E(-2 + stretch, -6, 18, 6.5, '#d2b070');
        E(-2 + stretch, -7.5, 17, 6, '#f0d9a4');
        E(-3 + stretch, -9, 14.5, 4, '#fff0cc');
        if (!sil) {
          F(-18 + stretch, -3, 26, 2, '#c09a5c');
          // eyestalks
          F(-15 + stretch, -19, 3, 11, '#e6c68c'); F(-8 + stretch, -21, 3, 13, '#e6c68c');
          F(-15 + stretch, -19, 1, 11, '#fff0cc'); F(-8 + stretch, -21, 1, 13, '#fff0cc');
          E(-14 + stretch, -21, 2.8, 2.8, '#ffffff'); E(-7 + stretch, -23, 2.8, 2.8, '#ffffff');
          F(-14 + stretch, -22, 2, 2, '#33241a'); F(-7 + stretch, -24, 2, 2, '#33241a');
          // smile & cheek
          F(-11 + stretch, -10, 6, 1, '#c8804a'); F(-11 + stretch, -11, 1, 1, '#c8804a'); F(-6 + stretch, -11, 1, 1, '#c8804a');
          F(-13 + stretch, -14, 2, 2, '#ffb8a0');
        }
        // shell
        E(7, -17, 15.5, 15, '#b85524');
        E(7, -17, 14, 13.5, '#de7438');
        E(6, -18, 11.5, 11, '#f0964c');
        E(5, -19, 8, 7.5, '#ffb66a');
        E(4.5, -19.5, 4.5, 4, '#ffd28c');
        if (!sil) {
          F(9, -13, 5, 2, '#c25a28'); F(12, -17, 2, 5, '#c25a28'); F(8, -22, 5, 2, '#c25a28'); F(5, -18, 2, 4, '#c25a28');
          F(0, -26, 6, 2, '#ffe2ac'); F(-3, -23, 2, 4, '#ffe2ac');
          F(18, -14, 2, 5, '#a84c20');
        }
        break;
      }
      case 'mushroom': {
        const bob = Math.sin(t / 420) * 1.5;
        const shoot = state === 'attack' ? Math.max(0, 1 - Math.abs(animT - 0.15) * 6) : 0;
        const capY = -22 + bob - shoot * 2;
        // stem
        F(-8, -22 + bob, 16, 22, '#e6d2aa');
        F(-8, -22 + bob, 4, 22, '#fff0d2'); F(4, -22 + bob, 4, 22, '#c6ae86');
        if (!sil) {
          F(-11, -3, 4, 3, '#7fae5a'); F(8, -2, 4, 2, '#7fae5a');
          F(-5, -15 + bob, 3, 4, '#33241a'); F(2, -15 + bob, 3, 4, '#33241a');
          F(-5, -16 + bob, 1, 1, '#ffffff'); F(2, -16 + bob, 1, 1, '#ffffff');
          F(-1, -10 + bob, 4, 2, '#8a3a2a');
          F(-8, -11 + bob, 2, 2, '#ffb0a0'); F(6, -11 + bob, 2, 2, '#ffb0a0');
        }
        // cap
        E(0, capY - 4, 19.5, 12.5, '#b23628');
        E(0, capY - 5, 18.5, 11.5, '#de4f3e');
        E(-1, capY - 8, 15, 8.5, '#f06a52');
        E(-4, capY - 11, 9, 4.5, '#ff9a7c');
        if (!sil) {
          F(-19, capY + 3, 38, 3, '#9a2f24'); F(-15, capY + 2, 30, 1, '#c84a38');
          F(-11, capY - 8, 5, 4, '#fff0d8'); F(4, capY - 12, 6, 5, '#fff0d8'); F(10, capY - 4, 4, 3, '#fff0d8'); F(-3, capY - 2, 4, 3, '#fff0d8');
          F(5, capY - 11, 3, 2, '#ffffff'); F(-10, capY - 7, 2, 2, '#ffffff');
          if (shoot > 0) F(-2, capY - 17, 4, 4, '#fff6a0');
        }
        break;
      }
      case 'wolf': {
        const run = state === 'move' || state === 'attack';
        const sp = run ? animT * 14 : t / 320;
        const bob = Math.sin(sp) * 1.6;
        const head = state === 'attack' ? 6 : 0;
        // tail
        E(-24, -24 + bob, 6, 4, '#5c6d86'); E(-29, -27 + bob, 6, 4, '#7a8ca6');
        if (!sil) F(-33, -29 + bob, 4, 3, '#c8d4e8');
        // body
        E(-2, -18 + bob, 19, 11, '#5c6d86');
        E(-2, -20 + bob, 17, 9, '#7a8ca6');
        E(-4, -24 + bob, 13, 5, '#9fb0c8');
        if (!sil) E(0, -11 + bob, 13, 3.5, '#c8d4e8');
        // legs
        const lg = (ph) => Math.sin(sp + ph) * 4;
        F(-15 + lg(0), -10 + bob, 5, 10, '#52627a'); F(-7 + lg(2), -10 + bob, 5, 10, '#6f809a');
        F(3 + lg(3), -10 + bob, 5, 10, '#52627a'); F(10 + lg(1), -10 + bob, 5, 10, '#6f809a');
        if (!sil) {
          F(-16 + lg(0), -2, 7, 3, '#313d4c'); F(10 + lg(1), -2, 7, 3, '#313d4c');
          F(-8 + lg(2), -2, 6, 2, '#3c495a'); F(2 + lg(3), -2, 6, 2, '#3c495a');
        }
        // head
        const hx = 16 + head, hy = -22 + bob + (state === 'attack' ? 3 : 0);
        F(hx - 8, hy - 15, 5, 8, '#52627a'); F(hx - 1, hy - 13, 5, 7, '#6f809a');
        if (!sil) { F(hx - 7, hy - 13, 3, 4, '#e8a0a8'); F(hx, hy - 11, 3, 3, '#e8a0a8'); }
        E(hx, hy, 11, 10, '#66778f');
        E(hx + 2, hy - 1, 9.5, 8, '#8698b2');
        E(hx + 5, hy + 3, 7.5, 5.5, '#d0dbec');
        if (!sil) {
          F(hx + 2, hy - 2, 4, 4, state === 'attack' ? '#ff4a3a' : '#243040'); F(hx + 3, hy - 2, 2, 2, '#ffffff');
          F(hx + 10, hy + 3, 4, 3, '#2a2a34');
          F(hx + 7, hy + 7, 2, 3, '#ffffff'); F(hx + 11, hy + 7, 2, 3, '#ffffff');
          F(hx - 9, hy + 4, 3, 3, '#8698b2'); F(hx - 10, hy + 7, 3, 3, '#6f809a');
        }
        break;
      }
      case 'hedgehog': {
        const rolling = state === 'move' || state === 'attack';
        if (rolling) {
          const ang = t / 60;
          E(0, -14, 15.5, 15, '#6a4022');
          E(0, -14, 14, 13.5, '#8a5a34');
          E(0, -14, 10.5, 10, '#b07a44');
          E(0, -14, 5, 5, '#e8c088');
          if (!sil) {
            for (let i = 0; i < 8; i++) { const a = ang + i * Math.PI / 4; const px = Math.cos(a) * 10, py = -14 + Math.sin(a) * 10; F(px - 1.5, py - 1.5, 4, 4, i % 2 ? '#f0c078' : '#c88a4a'); }
            E(0, -14, 2.5, 2.5, '#fff0c8');
          }
        } else {
          for (let i = 0; i < 7; i++) { const sx = -15 + i * 3.6; const sh = 8 + (i % 2) * 3 + (i === 3 ? 2 : 0); F(sx, -14 - sh, 4, sh + 2, i % 2 ? '#7a4b28' : '#a86e3c'); if (!sil) F(sx + 1, -14 - sh, 2, 3, i % 2 ? '#c88a4a' : '#e8b068'); }
          E(-2, -14, 15, 11, '#744626');
          E(-2, -15.5, 13, 9, '#9a663a');
          E(-4, -18, 9, 5, '#c88a52');
          // face
          E(10, -12, 8, 8, '#e8c898');
          E(11, -13, 7, 6.5, '#fbe4bc');
          if (!sil) {
            F(9, -14, 3, 4, '#33241a'); F(14, -14, 3, 4, '#33241a'); F(9, -15, 1, 1, '#ffffff'); F(14, -15, 1, 1, '#ffffff');
            F(17, -11, 3, 3, '#3a2a1e');
            F(12, -8, 3, 2, '#8a3a2a');
            F(7, -9, 3, 2, '#ffb0a0'); F(16, -8, 2, 2, '#ffb0a0');
          }
        }
        break;
      }
      case 'golem': {
        const armY = state === 'windup' ? -Math.min(1, animT / 0.5) * 22 : (state === 'attack' ? -14 + Math.min(1, animT * 5) * 20 : 0);
        const bob = state === 'move' ? Math.abs(Math.sin(animT * 5)) * 2 : 0;
        // legs
        F(-17, -14, 13, 14, '#676d78'); F(4, -14, 13, 14, '#585e69');
        F(-18, -4, 17, 4, '#4c515b'); F(2, -4, 17, 4, '#4c515b');
        if (!sil) { F(-17, -14, 13, 3, '#9aa2ac'); F(4, -14, 13, 3, '#868e98'); }
        // body
        F(-19, -40 + bob, 38, 27, '#767c86');
        F(-19, -40 + bob, 38, 4, '#a8b0ba');
        F(-19, -40 + bob, 5, 27, '#8a919c');
        F(11, -40 + bob, 8, 27, '#5c626c');
        F(-19, -17 + bob, 38, 4, '#5c626c');
        if (!sil) {
          F(2, -28 + bob, 2, 9, '#4a505a'); F(-6, -21 + bob, 8, 2, '#4a505a'); F(-11, -34 + bob, 5, 2, '#4a505a');
          F(-15, -38 + bob, 9, 4, '#6fb04a'); F(-9, -35 + bob, 5, 3, '#8fd06a'); F(7, -24 + bob, 6, 3, '#5f9a40');
          ctx.save(); ctx.globalAlpha = 0.22; E(-1, -27 + bob, 11, 10, '#ffd060'); ctx.restore();
          E(-1, -27 + bob, 6, 5.5, '#e8962a'); E(-1, -27 + bob, 4, 3.5, '#ffd060'); E(-1, -27 + bob, 2, 1.8, '#fff4b0');
        }
        // head
        F(-11, -53 + bob, 22, 14, '#858c96');
        F(-11, -53 + bob, 22, 3, '#b4bcc6'); F(5, -53 + bob, 6, 14, '#656b75');
        if (!sil) {
          F(-7, -47 + bob, 4, 4, '#ffe07a'); F(3, -47 + bob, 4, 4, '#ffe07a');
          F(-3, -42 + bob, 6, 1, '#4a505a');
          F(-15, -50 + bob, 4, 5, '#6fb04a');
        }
        // arms
        F(-30, -42 + bob + armY, 12, 23, '#676d78'); F(18, -42 + bob + armY, 12, 23, '#585e69');
        if (!sil) { F(-30, -42 + bob + armY, 12, 3, '#9aa2ac'); F(18, -42 + bob + armY, 12, 3, '#868e98'); }
        F(-33, -22 + bob + armY, 18, 14, '#858c96'); F(15, -22 + bob + armY, 18, 14, '#747a84');
        if (!sil) {
          F(-33, -22 + bob + armY, 18, 3, '#b4bcc6'); F(15, -22 + bob + armY, 18, 3, '#a8b0ba');
          F(-29, -16 + bob + armY, 2, 6, '#5c626c'); F(-24, -16 + bob + armY, 2, 6, '#5c626c');
          F(20, -16 + bob + armY, 2, 6, '#4c515b'); F(25, -16 + bob + armY, 2, 6, '#4c515b');
          if (state === 'windup') { F(-30, -46 + bob + armY, 4, 4, '#ffe07a'); F(26, -46 + bob + armY, 4, 4, '#ffe07a'); }
        }
        break;
      }
      case 'bat': {
        const flap = Math.sin(t / 95);
        const wy = flap * 7;
        // wings
        E(-17, -18 - wy * 0.8, 11, 7, '#4e366c');
        E(-23, -16 - wy * 0.5, 6, 4, '#684a8c');
        E(17, -18 - wy * 0.8, 11, 7, '#4e366c');
        E(23, -16 - wy * 0.5, 6, 4, '#684a8c');
        if (!sil) {
          F(-24, -19 - wy * 0.8, 12, 1, '#8a68b0'); F(12, -19 - wy * 0.8, 12, 1, '#8a68b0');
          F(-20, -14 - wy * 0.6, 5, 4, '#684a8c'); F(15, -14 - wy * 0.6, 5, 4, '#684a8c');
        }
        // ears
        F(-7, -26, 4, 8, '#3a2858'); F(3, -26, 4, 8, '#3a2858');
        if (!sil) { F(-6, -24, 2, 4, '#8a68b0'); F(4, -24, 2, 4, '#8a68b0'); }
        // body
        E(0, -14, 9, 9, '#3b2858');
        E(0, -15.5, 7.5, 7, '#573c7e');
        if (!sil) {
          E(0, -18, 4, 3, '#7a5aa8');
          F(-7, -15, 4, 4, '#ffe04a'); F(3, -15, 4, 4, '#ffe04a');
          F(-6, -15, 2, 2, '#fff6c8'); F(4, -15, 2, 2, '#fff6c8');
          F(-2, -9, 2, 3, '#ffffff'); F(1, -9, 2, 3, '#ffffff');
        }
        break;
      }
    }
  }

  A.drawMonster = function (ctx, type, t, opt) {
    opt = opt || {};
    const hurt = opt.hurt || 0;
    ctx.save();
    if (hurt > 0) ctx.globalAlpha = (Math.floor(t / 40) % 2) ? 0.6 : 1;
    const sil = MON_OUTLINE[type] || '#3a2616';
    for (const [dx, dy] of MON_SIL_DIRS) {
      ctx.save(); ctx.translate(dx, dy);
      monsterBody(ctx, type, t, opt, sil);
      ctx.restore();
    }
    monsterBody(ctx, type, t, opt, null);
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
