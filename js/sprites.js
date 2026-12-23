// ============================================================
//  스프라이트 / 타일 / 초상화 — 절차적 픽셀 아트 생성
// ============================================================
(function () {
  const R = window.RPG;
  const Sp = R.Sprites = {};

  const mk = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    return [c, x];
  };
  Sp.mk = mk;
  const P = (x, px, py, w, h, c) => { x.fillStyle = c; x.fillRect(px, py, w, h); };

  // color utils
  function hex2rgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgb2hex(r, g, b) {
    const f = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
    return '#' + f(r) + f(g) + f(b);
  }
  function shade(hex, amt) {
    const [r, g, b] = hex2rgb(hex);
    if (amt >= 0) return rgb2hex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt);
    return rgb2hex(r * (1 + amt), g * (1 + amt), b * (1 + amt));
  }
  Sp.shade = shade;

  function seeded(seed) {
    let s = (seed >>> 0) || 1;
    return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  }
  const ellipseHit = (px, py, cx, cy, rx, ry) => ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1;
  const ell = (x, cx, cy, rx, ry, c) => {
    for (let yy = Math.floor(cy - ry); yy <= Math.ceil(cy + ry); yy++)
      for (let xx = Math.floor(cx - rx); xx <= Math.ceil(cx + rx); xx++)
        if (ellipseHit(xx + 0.5, yy + 0.5, cx, cy, rx, ry)) P(x, xx, yy, 1, 1, c);
  };

  // ============================================================
  //  TILES
  // ============================================================
  const TS = 16;
  Sp.TILES = {};
  function tileCanvas(fn, seed) {
    const [c, x] = mk(TS, TS);
    fn(x, seeded(seed));
    return c;
  }
  Sp.buildTiles = function () {
    const T = Sp.TILES;
    // --- grass
    T['.'] = [1, 2, 3, 4].map((s) => tileCanvas((x, r) => {
      P(x, 0, 0, 16, 16, '#4f8f46');
      for (let i = 0; i < 7; i++) { const px = Math.floor(r() * 16), py = Math.floor(r() * 16); P(x, px, py, 1, 1, r() < 0.5 ? '#5da250' : '#43803c'); }
      for (let i = 0; i < 4; i++) { const px = Math.floor(r() * 14), py = Math.floor(r() * 14); P(x, px, py + 1, 1, 2, '#3e7838'); P(x, px + 1, py, 1, 3, '#62a854'); }
    }, 11 + s));
    // --- tall grass
    T[','] = [1, 2, 3].map((s) => tileCanvas((x, r) => {
      P(x, 0, 0, 16, 16, '#3a7238');
      for (let i = 0; i < 6; i++) {
        const px = 1 + Math.floor(r() * 13), py = 4 + Math.floor(r() * 9);
        P(x, px, py, 1, 6, '#2d5c2e'); P(x, px + 1, py - 1, 1, 5, '#4f9a48'); P(x, px + 3, py + 1, 1, 5, '#2d5c2e'); P(x, px + 4, py, 1, 4, '#59aa50');
      }
    }, 31 + s));
    // --- twisted memory grass (spire variant of tall grass)
    T['X'] = [1, 2].map((s) => tileCanvas((x, r) => {
      P(x, 0, 0, 16, 16, '#221a44');
      for (let i = 0; i < 6; i++) {
        const px = 1 + Math.floor(r() * 13), py = 4 + Math.floor(r() * 9);
        P(x, px, py, 1, 6, '#35296e'); P(x, px + 1, py - 1, 1, 5, '#6a5ad0'); P(x, px + 3, py + 1, 1, 5, '#35296e'); P(x, px + 4, py, 1, 4, '#9a8aff');
      }
      P(x, 4 + s * 3, 7, 1, 1, '#e0c8ff'); P(x, 11 - s, 11, 1, 1, '#b9a4ff');
    }, 206 + s));
    // --- path
    T['p'] = [1, 2, 3].map((s) => tileCanvas((x, r) => {
      P(x, 0, 0, 16, 16, '#c2a070');
      for (let i = 0; i < 6; i++) { const px = Math.floor(r() * 15), py = Math.floor(r() * 15); P(x, px, py, 2, 1, '#b08c5a'); }
      for (let i = 0; i < 4; i++) { const px = Math.floor(r() * 14), py = Math.floor(r() * 14); P(x, px, py, 1, 1, '#d6b98a'); P(x, px + 2, py + 3, 1, 1, '#9a7a4a'); }
      P(x, 0, 0, 16, 1, '#ad8a58'); P(x, 0, 15, 16, 1, '#ad8a58');
    }, 47 + s));
    // --- flowers
    T['f'] = [1, 2, 3].map((s) => tileCanvas((x, r) => {
      P(x, 0, 0, 16, 16, '#4f8f46');
      for (let i = 0; i < 7; i++) { const px = Math.floor(r() * 16), py = Math.floor(r() * 16); P(x, px, py, 1, 1, '#5da250'); }
      const cols = ['#f4d05a', '#f08ab0', '#ffffff', '#ff9a5a'];
      for (let i = 0; i < 3; i++) {
        const px = 2 + Math.floor(r() * 11), py = 2 + Math.floor(r() * 11);
        P(x, px, py + 2, 1, 3, '#2f6a32');
        P(x, px, py, 1, 1, '#ffe870'); P(x, px + 1, py + 1, 1, 1, '#ffe870'); P(x, px - 1, py + 1, 1, 1, '#ffe870'); P(x, px, py + 1, 1, 1, cols[Math.floor(r() * cols.length)]);
      }
    }, 61 + s));
    // --- water (animated)
    T['w'] = [0, 1, 2].map((f) => tileCanvas((x) => {
      P(x, 0, 0, 16, 16, '#2b62a8');
      for (let i = 0; i < 4; i++) {
        const yy = 2 + i * 4;
        const off = (f * 5 + i * 3) % 16;
        P(x, off % 16, yy, 4, 1, '#4a8ad8'); if (off % 16 > 10) P(x, 0, yy, 3, 1, '#4a8ad8');
        P(x, (off + 8) % 16, yy + 2, 2, 1, '#8fc8f4');
      }
      P(x, 0, 0, 16, 1, '#1e4c88');
    }, 77 + f));
    // --- tree
    T['T'] = [1, 2, 3].map((s) => tileCanvas((x, r) => {
      P(x, 0, 0, 16, 16, '#1f4a2c');
      ell(x, 8, 7, 7.5, 7, '#24562f');
      ell(x, 7, 6, 5.5, 5, '#2f6e3a');
      ell(x, 5.5, 4.8, 3.4, 3, '#3f8a48');
      // highlights & dither
      for (let i = 0; i < 10; i++) { const px = 2 + Math.floor(r() * 12), py = 1 + Math.floor(r() * 9); P(x, px, py, 1, 1, r() < 0.5 ? '#54a458' : '#1c4227'); }
      P(x, 6, 11, 4, 5, '#5a3a22'); P(x, 6, 11, 1, 5, '#7a5232'); P(x, 9, 11, 1, 5, '#3e2716');
      P(x, 5, 15, 6, 1, '#3e2716');
      if (s === 2) { P(x, 4, 5, 1, 1, '#e85a5a'); P(x, 11, 8, 1, 1, '#e85a5a'); }
    }, 91 + s));
    // --- stone
    T['s'] = [1, 2].map((s) => tileCanvas((x, r) => {
      P(x, 0, 0, 16, 16, '#8a8a9c');
      P(x, 0, 0, 16, 1, '#a4a4b8'); P(x, 0, 0, 1, 16, '#9c9cb0'); P(x, 0, 15, 16, 1, '#666678'); P(x, 15, 0, 1, 16, '#6e6e82');
      P(x, 7, 0, 1, 16, '#74748a'); P(x, 0, 7, 16, 1, '#74748a');
      if (s === 2) { P(x, 3, 4, 2, 1, '#707086'); P(x, 11, 10, 1, 2, '#707086'); }
    }, 101 + s));
    // --- wall
    T['#'] = [1, 2].map((s) => tileCanvas((x, r) => {
      P(x, 0, 0, 16, 16, '#37334a');
      for (let row = 0; row < 4; row++) {
        const yy = row * 4;
        P(x, 0, yy, 16, 1, '#514c6c'); P(x, 0, yy + 3, 16, 1, '#242034');
        const off = row % 2 ? 0 : 4;
        for (let bx = off; bx < 16; bx += 8) P(x, bx, yy, 1, 4, '#242034');
        for (let i = 0; i < 3; i++) P(x, Math.floor(r() * 15), yy + 1, 2, 1, '#443f5c');
      }
      if (s === 2) { P(x, 4, 9, 1, 3, '#2f5c3a'); P(x, 5, 11, 1, 1, '#3f7a48'); }
    }, 121 + s));
    // --- ruin floor
    T['r'] = [1, 2, 3].map((s) => tileCanvas((x, r) => {
      P(x, 0, 0, 16, 16, '#77778a');
      P(x, 0, 0, 16, 1, '#8e8ea4'); P(x, 0, 15, 16, 1, '#5e5e70'); P(x, 0, 0, 1, 16, '#88889e'); P(x, 15, 0, 1, 16, '#606074');
      for (let i = 0; i < 3; i++) P(x, Math.floor(r() * 13) + 1, Math.floor(r() * 13) + 1, 2, 1, '#6a6a7e');
      if (s === 2) { P(x, 10, 11, 3, 1, '#4c7a52'); P(x, 11, 10, 1, 1, '#5a8f60'); }
      if (s === 3) { P(x, 4, 5, 1, 3, '#62627a'); P(x, 5, 7, 2, 1, '#62627a'); }
    }, 131 + s));
    // --- carpet
    T['_'] = [1].map(() => tileCanvas((x) => {
      P(x, 0, 0, 16, 16, '#8a2a3a');
      P(x, 0, 0, 2, 16, '#d8b04a'); P(x, 14, 0, 2, 16, '#d8b04a');
      P(x, 2, 0, 1, 16, '#5e1a28'); P(x, 13, 0, 1, 16, '#5e1a28');
      P(x, 7, 3, 2, 2, '#c85858'); P(x, 6, 6, 4, 1, '#c85858'); P(x, 7, 10, 2, 2, '#c85858'); P(x, 6, 7, 4, 1, '#d8b04a');
    }, 141));
    // --- wood bridge
    T['b'] = [1].map(() => tileCanvas((x) => {
      P(x, 0, 0, 16, 16, '#96683a');
      P(x, 0, 0, 16, 1, '#b07e48'); P(x, 0, 15, 16, 1, '#6a4624');
      P(x, 0, 5, 16, 1, '#6a4624'); P(x, 0, 10, 16, 1, '#6a4624');
      P(x, 4, 1, 1, 4, '#7a5228'); P(x, 11, 6, 1, 4, '#7a5228'); P(x, 6, 11, 1, 4, '#7a5228');
    }, 151));
    // --- lava
    T['L'] = [0, 1, 2, 3].map((f) => tileCanvas((x, r) => {
      P(x, 0, 0, 16, 16, '#c8401a');
      for (let i = 0; i < 5; i++) {
        const yy = 1 + i * 3;
        const off = (f * 3 + i * 5) % 16;
        P(x, off, yy, 5, 1, '#f2742a'); if (off > 10) P(x, 0, yy, 3, 1, '#f2742a');
      }
      P(x, (3 + f * 4) % 14, 4, 2, 2, '#ffd24a'); P(x, (10 + f * 5) % 14, 10, 2, 1, '#ffe87a'); P(x, (7 + f * 3) % 14, 13, 1, 1, '#ffb43a');
      P(x, 0, 0, 16, 2, '#3a1c18'); P(x, 0, 14, 16, 2, '#3a1c18');
    }, 161 + f));
    // --- crystal
    T['c'] = [1].map(() => tileCanvas((x) => {
      P(x, 0, 0, 16, 16, '#251c46');
      P(x, 0, 15, 16, 1, '#3c2f6c');
      const c1 = '#8a5af0', c2 = '#c8a8ff', c3 = '#5a3ab0';
      P(x, 6, 4, 4, 10, c1); P(x, 7, 2, 2, 2, c2); P(x, 5, 7, 1, 4, c3); P(x, 10, 6, 1, 5, c3);
      P(x, 8, 5, 1, 7, c2); P(x, 4, 9, 1, 3, c1); P(x, 11, 9, 1, 3, c1); P(x, 7, 12, 2, 1, c2);
      P(x, 2, 12, 1, 2, c3); P(x, 13, 12, 1, 2, c3);
    }, 171));
    // --- rift floor
    T['V'] = [0, 1].map((f) => tileCanvas((x, r) => {
      P(x, 0, 0, 16, 16, '#1b1538');
      for (let i = 0; i < 6; i++) { const px = Math.floor(r() * 16), py = Math.floor(r() * 16); P(x, px, py, 1, 1, r() < 0.5 ? '#2a2258' : '#3a2f78'); }
      const st = [[3, 4], [11, 7], [6, 12], [13, 13], [8, 2]];
      st.forEach(([px, py], i) => { if ((i + f) % 2 === 0) P(x, px, py, 1, 1, '#b9a4ff'); else P(x, px, py, 1, 1, '#6a5ac8'); });
      P(x, 5, 8, 1, 1, f ? '#ffd8ff' : '#8a7ae0');
    }, 181 + f));
    // --- ash
    T['a'] = [1, 2, 3].map((s) => tileCanvas((x, r) => {
      P(x, 0, 0, 16, 16, '#54484c');
      for (let i = 0; i < 8; i++) { const px = Math.floor(r() * 16), py = Math.floor(r() * 16); P(x, px, py, 2, 1, r() < 0.5 ? '#463b3f' : '#655860'); }
      for (let i = 0; i < 2; i++) P(x, Math.floor(r() * 15), Math.floor(r() * 15), 1, 1, '#8a6a58');
      if (s === 3) P(x, 4, 9, 3, 1, '#3c3236');
    }, 191 + s));
    // --- ash tall grass
    T['x'] = [1, 2].map((s) => tileCanvas((x, r) => {
      P(x, 0, 0, 16, 16, '#463a3e');
      for (let i = 0; i < 5; i++) {
        const px = 1 + Math.floor(r() * 13), py = 4 + Math.floor(r() * 8);
        P(x, px, py, 1, 7, '#32282c'); P(x, px + 1, py - 1, 1, 5, '#6a5a52'); P(x, px + 3, py + 1, 1, 6, '#32282c'); P(x, px + 4, py - 1, 1, 4, '#7a5a48');
      }
      P(x, 4 + s * 2, 8, 1, 1, '#ff8a3a'); P(x, 11 - s, 11, 1, 1, '#ffb43a');
    }, 201 + s));
    // --- cliff
    T['m'] = [1, 2].map((s) => tileCanvas((x, r) => {
      P(x, 0, 0, 16, 16, '#3a3038');
      P(x, 0, 0, 16, 2, '#5a4c56'); P(x, 0, 14, 16, 2, '#221c22');
      for (let i = 0; i < 4; i++) { const px = Math.floor(r() * 12), py = 3 + Math.floor(r() * 9); P(x, px, py, 3, 1, '#4c4048'); P(x, px + 1, py + 2, 2, 1, '#2c242a'); }
      if (s === 2) P(x, 10, 5, 1, 4, '#5e4a44');
    }, 211 + s));
    // --- gate/exit
    T['g'] = [1].map(() => tileCanvas((x) => {
      P(x, 0, 0, 16, 16, '#8a8a9c');
      P(x, 0, 0, 16, 2, '#5a5676'); P(x, 0, 14, 16, 2, '#5a5676');
      P(x, 0, 0, 2, 16, '#5a5676'); P(x, 14, 0, 2, 16, '#5a5676');
      P(x, 6, 3, 4, 2, '#ffd76a'); P(x, 7, 5, 2, 2, '#ffd76a'); P(x, 6, 8, 4, 2, '#ffd76a'); P(x, 7, 10, 2, 3, '#ffd76a');
      P(x, 3, 4, 1, 8, '#e8c04a'); P(x, 12, 4, 1, 8, '#e8c04a');
    }, 221));
  };

  // ============================================================
  //  BUILDINGS
  // ============================================================
  Sp.buildBuilding = function (b) {
    const W = b.w * 16, H = b.h * 16;
    const [c, x] = mk(W, H);
    const roofH = Math.floor(H * 0.48);
    if (b.style === 'temple') {
      // roof
      P(x, 0, 0, W, roofH, '#3a3a6a');
      for (let i = 0; i < W; i += 8) P(x, i, 2, 4, roofH - 4, '#494984');
      P(x, 0, roofH - 4, W, 4, '#d8b04a'); P(x, 0, 0, W, 3, '#e8c868'); P(x, 0, roofH, W, 2, '#2a2a4a');
      // marble wall
      P(x, 0, roofH + 2, W, H - roofH - 2, '#cfc8dc');
      for (let i = 8; i < W; i += 16) P(x, i, roofH + 2, 2, H - roofH - 2, '#b0a8c4');
      P(x, 0, H - 6, W, 6, '#a098b8');
      // columns
      for (let i = 6; i < W - 6; i += 24) {
        P(x, i, roofH + 6, 6, H - roofH - 8, '#e8e2f4'); P(x, i + 4, roofH + 6, 2, H - roofH - 8, '#b8b0cc');
        P(x, i - 2, roofH + 4, 10, 3, '#d8b04a');
      }
      // big door
      const dx = Math.floor(W / 2) - 12;
      P(x, dx, H - 30, 24, 30, '#3a2a4a'); P(x, dx + 2, H - 28, 20, 28, '#55396e');
      P(x, dx + 11, H - 30, 2, 30, '#2a1e36');
      P(x, dx + 4, H - 24, 6, 4, '#ffd76a'); P(x, dx + 14, H - 24, 6, 4, '#ffd76a');
      // emblem
      P(x, W / 2 - 4, roofH - 18, 8, 8, '#ffd76a'); P(x, W / 2 - 2, roofH - 16, 4, 4, '#fff6c8');
      P(x, W / 2 - 1, roofH - 26, 2, 8, '#ffd76a'); P(x, W / 2 - 5, roofH - 23, 10, 2, '#ffd76a');
    } else {
      // roof
      const roof = b.roof || '#7a3a3a';
      P(x, 0, 0, W, roofH, roof);
      for (let i = 4; i < W; i += 8) P(x, i, 0, 3, roofH, shade(roof, 0.12));
      for (let yy = 4; yy < roofH; yy += 6) P(x, 0, yy, W, 1, shade(roof, -0.2));
      P(x, 0, roofH - 3, W, 4, shade(roof, -0.35)); P(x, 0, 0, W, 3, shade(roof, 0.25));
      // gable triangle on top center
      for (let i = 0; i < 10; i++) P(x, W / 2 - 10 + i, i, 20 - i * 2, 1, shade(roof, 0.2));
      // wall
      const wall = b.style === 'smith' ? '#8a8a98' : '#d8c8a8';
      P(x, 0, roofH + 1, W, H - roofH - 1, wall);
      if (b.style === 'smith') {
        for (let yy = roofH + 4; yy < H; yy += 6) P(x, 0, yy, W, 1, '#6e6e7c');
        for (let i = 4; i < W; i += 12) P(x, i, roofH + 1, 1, H - roofH - 1, '#6e6e7c');
      } else {
        // timber frame
        P(x, 0, roofH + 1, W, 3, '#7a5a3a');
        for (let i = 0; i <= W - 4; i += Math.max(24, Math.floor(W / 3))) P(x, i, roofH + 1, 3, H - roofH - 1, '#7a5a3a');
        P(x, 0, H - 4, W, 4, '#8a7a66');
      }
      // door
      const dx = Math.floor(W / 2) - 8;
      P(x, dx, H - 24, 16, 24, '#5a3a22'); P(x, dx + 2, H - 22, 12, 22, '#7a5232'); P(x, dx + 7, H - 24, 2, 24, '#3e2716');
      P(x, dx + 10, H - 12, 2, 2, '#ffd76a');
      // windows
      const wy = roofH + 10;
      [-1, 1].forEach((sgn) => {
        const wx = W / 2 + sgn * Math.floor(W * 0.28) - 5;
        P(x, wx, wy, 10, 10, '#3a2a22'); P(x, wx + 1, wy + 1, 8, 8, '#ffd76a'); P(x, wx + 4, wy + 1, 1, 8, '#3a2a22'); P(x, wx + 1, wy + 4, 8, 1, '#3a2a22');
      });
      if (b.style === 'smith') {
        // chimney
        P(x, W - 22, 0, 10, roofH * 0.8, '#5a5a68'); P(x, W - 24, 0, 14, 4, '#77778a');
        // anvil sign
        P(x, 6, roofH + 6, 16, 12, '#3a2a22'); P(x, 8, roofH + 10, 12, 3, '#c8c8d8'); P(x, 12, roofH + 13, 4, 2, '#c8c8d8'); P(x, 14, roofH + 6, 2, 3, '#8a8a9a');
        // forge glow
        P(x, W - 16, H - 14, 8, 6, '#ff8a3a'); P(x, W - 14, H - 12, 4, 3, '#ffe07a');
      }
    }
    return c;
  };

  // ============================================================
  //  HUMANOID CHARACTERS (16 x 24)
  // ============================================================
  function drawWeapon(x, look, dir) {
    const w = look.weapon || 'none';
    if (w === 'none') return;
    const side = dir === 'left' ? -1 : 1;
    const ox = dir === 'left' ? 0 : 0; // side sprite has own layout
    const steel = '#cfd4e2', steelH = '#f2f6ff', steelD = '#8a92a8';
    if (dir === 'left') {
      // weapon on left side (x0..3)
      switch (w) {
        case 'sword': P(x, 1, 8, 2, 10, steel); P(x, 1, 8, 1, 9, steelH); P(x, 0, 17, 4, 1, '#d8b04a'); P(x, 1, 18, 2, 2, '#6a4a2a'); break;
        case 'greatsword': P(x, 0, 4, 3, 14, steel); P(x, 1, 4, 1, 13, steelH); P(x, 0, 17, 4, 2, '#d8b04a'); P(x, 1, 19, 2, 2, '#5a3a22'); break;
        case 'holy_sword': P(x, 0, 4, 3, 14, '#fff0b0'); P(x, 1, 4, 1, 13, '#ffffff'); P(x, 0, 17, 4, 2, '#e6b84a'); P(x, 1, 19, 2, 2, '#b08a3a'); break;
        case 'phantom_blade': P(x, 0, 5, 3, 13, '#ffe0f0'); P(x, 1, 5, 1, 12, '#ff8ad0'); P(x, 0, 17, 4, 1, '#c8a0b8'); P(x, 1, 18, 2, 2, '#5a3a4a'); break;
        case 'daggers': P(x, 1, 11, 2, 5, steel); P(x, 1, 15, 2, 2, '#5a3a2a'); break;
        case 'twin_dark': P(x, 1, 11, 2, 6, '#4a4a8a'); P(x, 1, 11, 1, 5, '#9a9aff'); P(x, 1, 16, 2, 2, '#1a1a2a'); break;
        case 'bow': P(x, 0, 7, 1, 2, '#b07a3a'); P(x, 0, 9, 1, 6, '#b07a3a'); P(x, 0, 15, 1, 2, '#b07a3a'); P(x, 3, 8, 1, 9, '#e8e0c8'); break;
        case 'longbow': P(x, 0, 4, 1, 3, '#8ad0b0'); P(x, 0, 7, 1, 10, '#8ad0b0'); P(x, 0, 17, 1, 3, '#8ad0b0'); P(x, 3, 6, 1, 12, '#e8f8f0'); break;
        case 'spirit_bow': P(x, 0, 5, 1, 3, '#4fd8c8'); P(x, 0, 8, 1, 8, '#7fffe0'); P(x, 0, 16, 1, 3, '#4fd8c8'); P(x, 2, 10, 2, 2, '#ffffff'); break;
        case 'staff': P(x, 2, 8, 1, 12, '#7a5a36'); P(x, 1, 5, 3, 3, look.outfit2 || '#ffd76a'); break;
        case 'orbstaff': P(x, 2, 8, 1, 12, '#7a5a36'); P(x, 0, 4, 4, 4, '#5fb6ff'); P(x, 1, 5, 2, 2, '#d8f4ff'); break;
        case 'skullstaff': P(x, 2, 8, 1, 12, '#3a2f4a'); P(x, 0, 4, 4, 4, '#e8e0d0'); P(x, 1, 5, 1, 1, '#9b5cff'); P(x, 3, 5, 1, 1, '#9b5cff'); break;
        case 'holy_staff': P(x, 2, 8, 1, 12, '#d8b04a'); P(x, 1, 4, 3, 1, '#fff0b0'); P(x, 2, 3, 1, 5, '#fff0b0'); break;
        case 'axe': P(x, 2, 6, 1, 14, '#6a4a2a'); P(x, 0, 6, 2, 7, '#b8c0d0'); P(x, 0, 7, 1, 5, '#e8ecf8'); break;
        case 'hammer': P(x, 2, 8, 1, 12, '#6a4a2a'); P(x, 0, 5, 4, 4, '#8a8a9a'); P(x, 0, 5, 4, 1, '#b8b8c8'); break;
      }
      return;
    }
    // front / back: right side
    switch (w) {
      case 'sword': P(x, 14, 7, 1, 10, steel); P(x, 14, 7, 1, 6, steelH); P(x, 13, 17, 3, 1, '#d8b04a'); P(x, 14, 18, 1, 2, '#6a4a2a'); break;
      case 'greatsword': P(x, 13, 4, 3, 13, steel); P(x, 14, 4, 1, 13, steelH); P(x, 12, 17, 4, 2, '#d8b04a'); P(x, 14, 19, 1, 2, '#5a3a22'); break;
      case 'holy_sword': P(x, 13, 4, 3, 13, '#fff0b0'); P(x, 14, 4, 1, 13, '#ffffff'); P(x, 12, 17, 4, 2, '#e6b84a'); P(x, 14, 19, 1, 2, '#b08a3a'); break;
      case 'phantom_blade': P(x, 13, 5, 3, 12, '#ffe0f0'); P(x, 14, 5, 1, 12, '#ff8ad0'); P(x, 13, 17, 3, 1, '#c8a0b8'); P(x, 14, 18, 1, 2, '#5a3a4a'); break;
      case 'daggers': P(x, 1, 11, 2, 5, steel); P(x, 14, 11, 2, 5, steel); P(x, 14, 15, 2, 2, '#5a3a2a'); P(x, 1, 15, 2, 2, '#5a3a2a'); break;
      case 'twin_dark': P(x, 1, 11, 2, 6, '#4a4a8a'); P(x, 14, 11, 2, 6, '#4a4a8a'); P(x, 14, 11, 1, 5, '#9a9aff'); P(x, 14, 16, 2, 2, '#1a1a2a'); break;
      case 'bow': P(x, 14, 7, 2, 1, '#b07a3a'); P(x, 15, 8, 1, 8, '#b07a3a'); P(x, 14, 16, 2, 1, '#b07a3a'); P(x, 13, 8, 1, 9, '#e8e0c8'); break;
      case 'longbow': P(x, 14, 4, 2, 1, '#8ad0b0'); P(x, 15, 5, 1, 12, '#8ad0b0'); P(x, 14, 17, 2, 1, '#8ad0b0'); P(x, 13, 6, 1, 12, '#e8f8f0'); break;
      case 'spirit_bow': P(x, 14, 5, 2, 1, '#4fd8c8'); P(x, 15, 6, 1, 10, '#7fffe0'); P(x, 14, 16, 2, 1, '#4fd8c8'); P(x, 13, 10, 2, 2, '#ffffff'); break;
      case 'staff': P(x, 14, 7, 1, 13, '#7a5a36'); P(x, 13, 5, 3, 2, look.outfit2 || '#ffd76a'); break;
      case 'orbstaff': P(x, 14, 8, 1, 12, '#7a5a36'); P(x, 13, 4, 3, 3, '#5fb6ff'); P(x, 14, 5, 1, 1, '#d8f4ff'); break;
      case 'skullstaff': P(x, 14, 8, 1, 12, '#3a2f4a'); P(x, 13, 4, 3, 3, '#e8e0d0'); P(x, 13, 5, 1, 1, '#9b5cff'); P(x, 15, 5, 1, 1, '#9b5cff'); break;
      case 'holy_staff': P(x, 14, 8, 1, 12, '#d8b04a'); P(x, 13, 4, 3, 1, '#fff0b0'); P(x, 14, 3, 1, 5, '#fff0b0'); break;
      case 'axe': P(x, 14, 6, 1, 14, '#6a4a2a'); P(x, 13, 6, 3, 7, '#b8c0d0'); P(x, 15, 7, 1, 5, '#e8ecf8'); P(x, 12, 6, 1, 2, '#8a92a8'); break;
      case 'hammer': P(x, 14, 8, 1, 12, '#6a4a2a'); P(x, 12, 5, 4, 4, '#8a8a9a'); P(x, 12, 5, 4, 1, '#b8b8c8'); break;
    }
  }

  function drawHeadFront(x, look) {
    const skin = look.skin, hair = look.hair;
    const skinD = shade(skin, -0.22), hairD = shade(hair, -0.3), hairH = shade(hair, 0.25);
    // face
    P(x, 4, 3, 8, 7, skin); P(x, 3, 6, 1, 2, skin); P(x, 12, 6, 1, 2, skin);
    P(x, 4, 9, 8, 1, skinD);
    // eyes
    P(x, 5, 6, 1, 2, '#1e1a26'); P(x, 10, 6, 1, 2, '#1e1a26');
    P(x, 5, 6, 1, 1, look.eye || '#3a6ad0'); P(x, 10, 6, 1, 1, look.eye || '#3a6ad0');
    // mouth
    P(x, 7, 8, 2, 1, skinD);
    // hair styles
    const hs = look.hairStyle || 'short';
    if (hs === 'short') {
      P(x, 4, 1, 8, 2, hair); P(x, 3, 2, 1, 4, hair); P(x, 12, 2, 1, 4, hair); P(x, 4, 3, 1, 2, hair); P(x, 11, 3, 1, 2, hair);
      P(x, 4, 2, 8, 1, hairH); P(x, 5, 1, 3, 1, hairH);
    } else if (hs === 'spiky') {
      P(x, 4, 2, 8, 2, hair); P(x, 3, 1, 2, 3, hair); P(x, 11, 1, 2, 3, hair);
      P(x, 5, 0, 2, 2, hair); P(x, 9, 0, 2, 2, hair); P(x, 7, 1, 1, 1, hairH); P(x, 4, 3, 1, 2, hair); P(x, 11, 3, 1, 2, hair);
    } else if (hs === 'long') {
      P(x, 3, 1, 10, 2, hair); P(x, 2, 2, 2, 12, hair); P(x, 12, 2, 2, 12, hair); P(x, 4, 3, 1, 3, hair); P(x, 11, 3, 1, 3, hair);
      P(x, 4, 2, 8, 1, hairH); P(x, 2, 10, 1, 4, hairD); P(x, 13, 10, 1, 4, hairD);
    } else if (hs === 'hood') {
      const hc = look.outfit, hcD = shade(hc, -0.3), hcH = shade(hc, 0.2);
      P(x, 2, 1, 12, 4, hc); P(x, 2, 4, 2, 7, hc); P(x, 12, 4, 2, 7, hc); P(x, 4, 1, 8, 1, hcH); P(x, 2, 10, 12, 1, hcD);
      P(x, 4, 3, 8, 1, hcD); P(x, 4, 3, 2, 6, hc); P(x, 10, 3, 2, 6, hc);
      P(x, 2, 2, 1, 6, hcH);
    } else if (hs === 'hat') {
      const hc = look.outfit, hcD = shade(hc, -0.3), hcH = shade(hc, 0.25), band = look.outfit2;
      P(x, 0, 3, 16, 2, hc); P(x, 1, 4, 14, 1, hcD); P(x, 4, 1, 8, 2, hc); P(x, 6, 0, 4, 1, hc); P(x, 8, 0, 2, 1, hcH);
      P(x, 4, 3, 8, 1, band); P(x, 2, 3, 1, 1, hcH);
      P(x, 3, 5, 1, 3, hair); P(x, 12, 5, 1, 3, hair);
    } else if (hs === 'bald') {
      P(x, 3, 4, 1, 3, hair); P(x, 12, 4, 1, 3, hair); P(x, 4, 2, 8, 1, skin); P(x, 5, 2, 3, 1, shade(skin, 0.25));
    } else if (hs === 'bandana') {
      const bc = look.outfit2;
      P(x, 3, 1, 10, 3, bc); P(x, 2, 2, 1, 2, bc); P(x, 13, 2, 1, 2, bc); P(x, 4, 1, 8, 1, shade(bc, 0.3));
      P(x, 12, 3, 3, 1, bc); P(x, 12, 4, 2, 1, shade(bc, -0.2));
      P(x, 4, 4, 1, 1, hair);
    } else if (hs === 'bun') {
      P(x, 4, 2, 8, 2, hair); P(x, 3, 3, 1, 4, hair); P(x, 12, 3, 1, 4, hair); P(x, 6, 0, 4, 2, hair); P(x, 7, 0, 2, 1, hairH);
      P(x, 4, 2, 8, 1, hairH);
    } else if (hs === 'ponytail') {
      P(x, 4, 1, 8, 2, hair); P(x, 3, 2, 1, 4, hair); P(x, 12, 2, 1, 4, hair); P(x, 4, 2, 8, 1, hairH);
      P(x, 13, 2, 3, 6, hair); P(x, 14, 8, 2, 4, hair); P(x, 15, 8, 1, 4, hairD);
    }
    if (look.beard) {
      const bc = look.beard, bcD = shade(bc, -0.2);
      P(x, 4, 8, 8, 1, bc); P(x, 4, 9, 8, 2, bc); P(x, 5, 11, 6, 1, bc); P(x, 6, 12, 4, 1, bcD);
      P(x, 7, 8, 2, 1, skinD);
    }
    if (look.hat && !look.hairStyle) { /* reserved */ }
  }

  function drawHeadBack(x, look) {
    const hair = look.hair, skin = look.skin;
    P(x, 4, 3, 8, 7, skin); P(x, 3, 6, 1, 2, skin); P(x, 12, 6, 1, 2, skin);
    const hs = look.hairStyle || 'short';
    const hc = look.outfit;
    if (hs === 'hood') {
      P(x, 2, 1, 12, 10, hc); P(x, 4, 1, 8, 1, shade(hc, 0.2)); P(x, 2, 10, 12, 1, shade(hc, -0.3)); P(x, 7, 2, 1, 7, shade(hc, -0.2));
    } else if (hs === 'hat') {
      P(x, 0, 3, 16, 2, hc); P(x, 4, 1, 8, 2, hc); P(x, 6, 0, 4, 1, hc); P(x, 4, 3, 8, 1, look.outfit2);
      P(x, 3, 5, 10, 4, hair);
    } else if (hs === 'bald') {
      P(x, 3, 5, 2, 3, hair); P(x, 11, 5, 2, 3, hair);
    } else if (hs === 'bandana') {
      P(x, 3, 3, 10, 4, hair); P(x, 3, 1, 10, 3, look.outfit2);
    } else {
      P(x, 3, 1, 10, 5, hair); P(x, 3, 6, 2, 4, hair); P(x, 11, 6, 2, 4, hair); P(x, 4, 2, 8, 1, shade(hair, 0.25)); P(x, 6, 6, 4, 3, shade(hair, -0.15));
      if (hs === 'long' || hs === 'ponytail') { P(x, 3, 8, 10, 7, hair); P(x, 5, 10, 6, 4, shade(hair, -0.2)); if (hs === 'ponytail') P(x, 6, 12, 4, 6, hair); }
      if (hs === 'bun') { P(x, 6, 0, 4, 2, hair); }
    }
    if (look.beard) { P(x, 3, 8, 1, 2, look.beard); P(x, 12, 8, 1, 2, look.beard); }
  }

  function drawBody(x, look, dir, frame) {
    const outfit = look.outfit, outfit2 = look.outfit2, pants = look.pants, boots = look.boots;
    const oD = shade(outfit, -0.28), oH = shade(outfit, 0.22);
    const skin = look.skin, pD = shade(pants, -0.25);
    const f = frame ? 1 : 0;
    // cape behind
    if (look.cape) {
      const cc = look.cape, cD = shade(cc, -0.3);
      if (dir === 'left') { P(x, 7, 10, 6, 10, cc); P(x, 9, 18, 4, 2, cD); }
      else { P(x, 3, 10, 10, 10, cc); P(x, 3, 10, 1, 10, cD); P(x, 12, 10, 1, 10, cD); P(x, 4, 19, 8, 1, cD); }
    }
    if (dir === 'left') {
      // legs
      P(x, 8, 18, 2, 5, pants); P(x, 8, 22, 2, 2, boots);
      P(x, 5, 18, 2, f ? 3 : 5, pants); P(x, 5, f ? 21 : 22, 2, 2, boots);
      if (f) P(x, 8, 18, 2, 2, pants);
      // torso
      P(x, 5, 10, 6, 8, outfit); P(x, 5, 10, 1, 8, oD); P(x, 10, 10, 1, 8, oD);
      P(x, 5, 15, 6, 2, outfit2); P(x, 7, 12, 2, 2, outfit2); P(x, 6, 10, 4, 1, oH);
      // arm
      P(x, 5, 11, 2, 5, outfit); P(x, 5, 16, 2, 1, skin); if (f) P(x, 4, 12, 1, 3, outfit);
      // head
    } else {
      // legs
      if (f) {
        P(x, 5, 18, 2, 3, pants); P(x, 5, 21, 2, 2, boots);
        P(x, 9, 18, 2, 5, pants); P(x, 9, 22, 2, 2, boots);
      } else {
        P(x, 5, 18, 2, 5, pants); P(x, 5, 22, 2, 2, boots);
        P(x, 9, 18, 2, 5, pants); P(x, 9, 22, 2, 2, boots);
      }
      P(x, 5, 18, 1, 4, pD); P(x, 9, 18, 1, 4, pD);
      // torso
      P(x, 4, 10, 8, 8, outfit); P(x, 4, 10, 1, 8, oD); P(x, 11, 10, 1, 8, oD);
      P(x, 4, 15, 8, 2, outfit2); P(x, 7, 11, 2, 3, outfit2); P(x, 5, 10, 6, 1, oH);
      // arms
      P(x, 2, f ? 11 : 11, 2, 5, outfit); P(x, 12, f ? 12 : 11, 2, 5, outfit);
      P(x, 2, f ? 16 : 16, 2, 1, skin); P(x, 12, f ? 17 : 16, 2, 1, skin);
      if (look.offhand === 'shield') {
        P(x, 0, 11, 4, 6, '#d8b04a'); P(x, 1, 12, 2, 4, '#f0e2b0'); P(x, 1, 13, 2, 1, '#e6b84a'); P(x, 2, 12, 1, 4, '#c8982a');
      }
    }
  }

  Sp.humanoid = function (look, dir, frame) {
    look = look || {};
    const key = (look._k || (look._k = 'l' + (Sp._lk = (Sp._lk || 0) + 1))) + '|' + dir + '|' + (frame ? 1 : 0);
    Sp._hcache = Sp._hcache || new Map();
    if (Sp._hcache.has(key)) return Sp._hcache.get(key);
    const [c, x] = mk(16, 24);
    if (dir === 'right') {
      const [c2, x2] = mk(16, 24);
      drawBody(x2, look, 'left', frame);
      drawHeadFront(x2, look);
      // side head: erase right side of face for hair
      P(x2, 8, 3, 4, 7, look.hair || '#3a2a1f');
      P(x2, 8, 3, 2, 7, shade(look.hair || '#3a2a1f', -0.15));
      P(x2, 4, 6, 1, 2, '#1e1a26');
      if (look.beard) P(x2, 4, 8, 3, 2, look.beard);
      drawWeapon(x2, look, 'left');
      x.save(); x.translate(16, 0); x.scale(-1, 1); x.drawImage(c2, 0, 0); x.restore();
    } else if (dir === 'left') {
      drawBody(x, look, 'left', frame);
      drawHeadFront(x, look);
      // side profile tweaks
      P(x, 8, 3, 4, 7, look.hair || '#3a2a1f');
      P(x, 8, 3, 2, 7, shade(look.hair || '#3a2a1f', -0.15));
      const hs = look.hairStyle || 'short';
      if (hs === 'hood') { P(x, 7, 1, 6, 9, look.outfit); P(x, 8, 2, 4, 7, shade(look.outfit, -0.15)); P(x, 9, 3, 2, 5, look.skin); P(x, 8, 6, 1, 2, '#1e1a26'); }
      if (hs === 'hat') { P(x, 2, 3, 12, 2, look.outfit); P(x, 5, 1, 6, 2, look.outfit); P(x, 5, 3, 6, 1, look.outfit2); }
      if (hs === 'long' || hs === 'ponytail') { P(x, 9, 4, 5, 12, look.hair); P(x, 13, 8, 2, 7, shade(look.hair, -0.2)); }
      if (hs === 'bun') { P(x, 10, 0, 4, 3, look.hair); }
      if (look.beard) { P(x, 4, 8, 4, 2, look.beard); P(x, 4, 10, 3, 1, look.beard); }
      drawWeapon(x, look, 'left');
    } else if (dir === 'up') {
      drawBody(x, look, 'up', frame);
      drawHeadBack(x, look);
      drawWeapon(x, look, 'up');
    } else {
      drawBody(x, look, 'down', frame);
      drawHeadFront(x, look);
      drawWeapon(x, look, 'down');
    }
    Sp._hcache.set(key, c);
    return c;
  };

  // ============================================================
  //  PORTRAITS (24x24 logical, rendered 2x = 48px)
  // ============================================================
  Sp.portrait = function (look, scale) {
    look = look || {};
    scale = scale || 2;
    const [c, x] = mk(24 * scale, 24 * scale);
    const [c0, p] = mk(24, 24);
    const bg1 = '#1a1628', bg2 = '#2a2440';
    P(p, 0, 0, 24, 24, bg1);
    for (let i = 0; i < 24; i += 2) P(p, i, 0, 1, 24, bg2);
    P(p, 0, 20, 24, 4, shade(look.outfit || '#555', -0.4));
    if (look.aura) { P(p, 0, 0, 24, 1, look.aura); P(p, 0, 23, 24, 1, look.aura); }
    const skin = look.skin || '#f2c9a0', skinD = shade(skin, -0.2), skinH = shade(skin, 0.18);
    const hair = look.hair || '#3a2a1f', hairD = shade(hair, -0.3), hairH = shade(hair, 0.28);
    const outfit = look.outfit || '#8a623a', outfit2 = look.outfit2 || '#d8b06a';
    // shoulders
    P(p, 3, 20, 18, 4, outfit); P(p, 3, 20, 18, 1, shade(outfit, 0.2));
    P(p, 9, 19, 6, 3, skinD); P(p, 10, 19, 4, 2, outfit2);
    // face
    P(p, 5, 5, 14, 13, skin); P(p, 4, 8, 1, 6, skin); P(p, 19, 8, 1, 6, skin);
    P(p, 6, 17, 12, 1, skinD); P(p, 7, 6, 5, 2, skinH);
    // hair
    const hs = look.hairStyle || 'short';
    const hairSide = (l, r) => { P(p, 4, 5, 2, 9, hair); P(p, 18, 5, 2, 9, hair); P(p, 4, 12, 1, 3, hairD); P(p, 19, 12, 1, 3, hairD); };
    if (hs === 'short' || hs === 'spiky' || hs === 'ponytail' || hs === 'bun') {
      P(p, 5, 2, 14, 4, hair); P(p, 4, 3, 2, 5, hair); P(p, 18, 3, 2, 5, hair); P(p, 6, 2, 6, 2, hairH); P(p, 5, 4, 2, 2, hair); P(p, 17, 4, 2, 2, hair);
      if (hs === 'spiky') { P(p, 6, 1, 3, 2, hair); P(p, 11, 0, 3, 2, hair); P(p, 16, 1, 2, 2, hair); }
      if (hs === 'ponytail') { P(p, 19, 4, 3, 9, hair); P(p, 21, 10, 2, 7, hairD); }
      if (hs === 'bun') { P(p, 9, 0, 6, 3, hair); P(p, 10, 0, 3, 1, hairH); }
    } else if (hs === 'long') {
      P(p, 5, 2, 14, 4, hair); P(p, 3, 4, 3, 17, hair); P(p, 18, 4, 3, 17, hair); P(p, 6, 2, 6, 2, hairH);
      P(p, 3, 16, 2, 5, hairD); P(p, 19, 16, 2, 5, hairD);
    } else if (hs === 'hood') {
      const hc = outfit, hcD = shade(hc, -0.35), hcH = shade(hc, 0.22);
      P(p, 3, 1, 18, 6, hc); P(p, 2, 4, 4, 18, hc); P(p, 18, 4, 4, 18, hc); P(p, 5, 1, 8, 2, hcH);
      P(p, 5, 5, 14, 3, hcD); P(p, 6, 6, 12, 1, shade(hc, -0.5));
      P(p, 4, 19, 4, 4, hcD); P(p, 16, 19, 4, 4, hcD);
    } else if (hs === 'hat') {
      const hc = outfit, hcD = shade(hc, -0.35), hcH = shade(hc, 0.25);
      P(p, 5, 3, 14, 4, hc); P(p, 2, 6, 20, 2, hc); P(p, 1, 7, 22, 1, hcD); P(p, 5, 6, 14, 1, outfit2);
      P(p, 9, 0, 6, 4, hc); P(p, 11, 0, 2, 2, hcH); P(p, 7, 2, 2, 2, hcH);
      P(p, 4, 8, 2, 6, hair); P(p, 18, 8, 2, 6, hair);
    } else if (hs === 'bald') {
      P(p, 3, 6, 2, 8, hair); P(p, 19, 6, 2, 8, hair); P(p, 6, 3, 12, 2, skin); P(p, 8, 2, 6, 2, skinH);
    } else if (hs === 'bandana') {
      P(p, 4, 2, 16, 4, outfit2); P(p, 3, 4, 2, 3, outfit2); P(p, 19, 4, 2, 3, outfit2); P(p, 6, 2, 8, 1, shade(outfit2, 0.3));
      P(p, 19, 6, 4, 2, outfit2); P(p, 20, 8, 2, 2, shade(outfit2, -0.25)); P(p, 4, 6, 2, 1, hair);
    }
    // eyes
    const eyeC = look.eye || '#2a5ac0';
    P(p, 7, 10, 3, 3, '#ffffff'); P(p, 8, 10, 1, 3, eyeC); P(p, 7, 11, 1, 2, '#1a1626');
    P(p, 14, 10, 3, 3, '#ffffff'); P(p, 15, 10, 1, 3, eyeC); P(p, 16, 11, 1, 2, '#1a1626');
    P(p, 6, 9, 4, 1, hairD); P(p, 14, 9, 4, 1, hairD);
    // nose & mouth
    P(p, 12, 13, 1, 1, skinD);
    if (look.beard) {
      const bc = look.beard, bcD = shade(bc, -0.22);
      P(p, 5, 14, 14, 2, bc); P(p, 6, 16, 12, 3, bc); P(p, 8, 19, 8, 2, bc); P(p, 9, 15, 6, 1, skinD); P(p, 10, 17, 4, 1, bcD); P(p, 9, 20, 6, 1, shade(bc, 0.2));
    } else {
      P(p, 10, 15, 4, 1, shade(skin, -0.4)); P(p, 11, 16, 2, 1, shade(skin, -0.2));
    }
    // cheek shade
    P(p, 5, 12, 1, 3, skinD); P(p, 18, 12, 1, 3, skinD);
    x.imageSmoothingEnabled = false;
    x.drawImage(c0, 0, 0, 24 * scale, 24 * scale);
    return c;
  };

  // ============================================================
  //  ENEMY ART
  // ============================================================
  // logical canvases; drawn scaled with smoothing off
  const enemies = {};
  Sp.enemyCanvas = function (art, variant) {
    const key = JSON.stringify(art) + '|' + (variant || 0);
    if (enemies[key]) return enemies[key];
    const [c, x] = mk(art.w || 24, art.h || 24);
    const a = art;
    const c1 = a.c1, c2 = a.c2, c3 = a.c3;
    const l1 = shade(c1, 0.22), d1 = shade(c1, -0.3), l2 = shade(c2, 0.25);
    switch (a.type) {
      case 'slime': {
        ell(x, 9, 10, 7.5, 5.5, d1); ell(x, 9, 9.5, 7, 5, c1); ell(x, 7, 7.5, 4, 2.5, l1);
        P(x, 4, 14, 10, 1, d1); P(x, 6, 7, 2, 1, '#ffffff');
        P(x, 5, 10, 2, 2, a.eye); P(x, 11, 10, 2, 2, a.eye); P(x, 5, 10, 1, 1, '#ffffff'); P(x, 11, 10, 1, 1, '#ffffff');
        P(x, 8, 12, 2, 1, d1);
        break;
      }
      case 'boar': {
        ell(x, 11, 9, 8, 5, c1); ell(x, 10, 7.5, 5, 2.5, l1); // body
        ell(x, 4, 10, 4, 3.5, c2); P(x, 1, 11, 3, 2, c2); // head
        P(x, 6, 3, 2, 4, c2); P(x, 8, 2, 2, 4, c2); P(x, 10, 3, 2, 3, c2); // bristles
        P(x, 2, 9, 1, 2, c3); P(x, 2, 12, 3, 1, c3); // tusk
        P(x, 3, 9, 1, 1, '#ff4a3a'); // eye
        P(x, 6, 13, 2, 3, d1); P(x, 12, 13, 2, 3, d1); P(x, 17, 13, 2, 3, d1);
        P(x, 19, 6, 1, 4, c2); P(x, 20, 5, 1, 2, c2); // tail
        break;
      }
      case 'crow': {
        ell(x, 9, 8, 5, 4.5, c1); ell(x, 8, 6.5, 3, 2, c2);
        P(x, 1, 5, 6, 3, c2); P(x, 0, 6, 2, 2, c2); ell(x, 12, 5, 4, 2.5, c2); P(x, 14, 2, 3, 3, c2);
        P(x, 2, 8, 3, 1, c3); P(x, 3, 7, 1, 1, c3); // beak
        P(x, 4, 6, 1, 1, '#ffffff'); P(x, 4, 6, 1, 1, c3);
        P(x, 8, 13, 1, 3, c3); P(x, 11, 13, 1, 3, c3);
        P(x, 14, 4, 2, 1, c3);
        break;
      }
      case 'soldier': {
        // legs
        P(x, 6, 17, 3, 6, d1); P(x, 11, 17, 3, 6, d1); P(x, 6, 21, 4, 2, shade(c1, -0.45)); P(x, 11, 21, 4, 2, shade(c1, -0.45));
        // torso armor
        P(x, 5, 8, 10, 10, c1); P(x, 5, 8, 10, 2, l1); P(x, 5, 16, 10, 2, d1); P(x, 7, 11, 6, 2, c2); P(x, 9, 9, 2, 7, c2);
        // arms
        P(x, 2, 9, 3, 8, c1); P(x, 15, 9, 3, 8, c1); P(x, 2, 16, 3, 2, d1); P(x, 15, 16, 3, 2, d1);
        // gear helm
        ell(x, 10, 4, 5, 4.5, c1); P(x, 6, 2, 8, 2, l1); P(x, 5, 4, 10, 2, c2); P(x, 7, 6, 6, 2, d1); P(x, 8, 6, 2, 1, c3); P(x, 12, 6, 2, 1, c3);
        P(x, 9, 0, 2, 2, c2);
        // spear
        P(x, 19, 1, 1, 22, '#a07a4a'); P(x, 18, 1, 3, 4, '#d8dce8'); P(x, 19, 0, 1, 2, '#ffffff');
        break;
      }
      case 'ghost': {
        ell(x, 10, 13, 7, 6, c1); ell(x, 10, 9, 6, 5, c1); P(x, 4, 13, 12, 5, c1); P(x, 5, 18, 2, 2, c1); P(x, 9, 19, 2, 1, c1); P(x, 13, 18, 2, 2, c1);
        P(x, 4, 10, 12, 1, shade(c1, -0.25)); P(x, 6, 5, 8, 3, l2); P(x, 7, 3, 6, 2, c1);
        // clock face on belly
        ell(x, 10, 13, 4, 4, c2); ell(x, 10, 13, 3, 3, '#fff6d8'); P(x, 10, 11, 1, 3, c3); P(x, 10, 13, 2, 1, c3); P(x, 10, 10, 1, 1, c3);
        // eyes
        P(x, 7, 8, 2, 2, c3); P(x, 12, 8, 2, 2, c3);
        break;
      }
      case 'golem': {
        P(x, 4, 6, 18, 14, d1); P(x, 5, 5, 16, 13, c1); P(x, 5, 5, 16, 2, l1); P(x, 6, 10, 14, 1, d1); P(x, 8, 14, 4, 1, d1);
        // head
        P(x, 8, 1, 10, 6, c1); P(x, 8, 1, 10, 2, l1); P(x, 10, 4, 2, 1, c3); P(x, 14, 4, 2, 1, c3); P(x, 11, 6, 4, 1, d1);
        // shoulders gears
        ell(x, 3, 8, 3, 3, c2); P(x, 2, 7, 2, 2, d1); ell(x, 23, 8, 3, 3, c2); P(x, 22, 7, 2, 2, d1);
        // arms
        P(x, 0, 10, 4, 10, c1); P(x, 22, 10, 4, 10, c1); P(x, 0, 18, 4, 2, d1); P(x, 22, 18, 4, 2, d1);
        // legs
        P(x, 6, 20, 5, 5, d1); P(x, 15, 20, 5, 5, d1); P(x, 6, 24, 6, 1, shade(c1, -0.45)); P(x, 15, 24, 6, 1, shade(c1, -0.45));
        // core
        P(x, 12, 11, 4, 4, c2); P(x, 13, 12, 2, 2, c3);
        break;
      }
      case 'imp': {
        ell(x, 9, 10, 5.5, 5.5, c1); ell(x, 8, 8.5, 3, 2.5, l1);
        // head
        ell(x, 9, 5, 4, 3.5, c1); P(x, 6, 1, 2, 3, c2); P(x, 10, 1, 2, 3, c2);
        P(x, 7, 5, 2, 2, c3); P(x, 10, 5, 2, 2, c3); P(x, 8, 7, 2, 1, c3);
        // wings
        P(x, 0, 6, 4, 2, d1); P(x, 0, 8, 3, 3, d1); P(x, 14, 6, 4, 2, d1); P(x, 15, 8, 3, 3, d1);
        // arms with flame hands
        P(x, 1, 11, 3, 2, c1); P(x, 0, 9, 3, 3, c2); P(x, 15, 11, 3, 2, c1); P(x, 16, 9, 3, 3, c2); P(x, 1, 10, 1, 1, '#ffe87a'); P(x, 17, 10, 1, 1, '#ffe87a');
        // legs
        P(x, 6, 15, 2, 3, c1); P(x, 10, 15, 2, 3, c1); P(x, 5, 17, 3, 1, c2); P(x, 10, 17, 3, 1, c2);
        break;
      }
      case 'wraith': {
        // hooded cloak
        P(x, 4, 2, 10, 4, c1); ell(x, 9, 4, 5, 4, c1); P(x, 3, 5, 12, 9, c1); P(x, 4, 14, 10, 4, c3); P(x, 3, 17, 2, 2, c3); P(x, 8, 18, 2, 1, c3); P(x, 13, 17, 2, 2, c3);
        P(x, 4, 2, 10, 1, l1); P(x, 4, 6, 1, 8, shade(c1, -0.25)); P(x, 14, 6, 1, 8, shade(c1, -0.25));
        // face void
        ell(x, 9, 6, 3, 2.5, '#0c0a14'); P(x, 7, 5, 2, 1, c2); P(x, 11, 5, 2, 1, c2); P(x, 8, 7, 4, 1, c3);
        // scythe arm
        P(x, 16, 4, 1, 14, shade(c1, -0.4)); P(x, 15, 2, 4, 2, c2); P(x, 14, 1, 3, 1, l2);
        P(x, 2, 10, 2, 4, c1);
        break;
      }
      case 'fragment': {
        // crystal cluster
        const pts = [[9, 1, 3, 12], [5, 6, 3, 8], [13, 5, 3, 9], [8, 8, 5, 7]];
        pts.forEach(([px, py, w, h], i) => { P(x, px, py, w, h, i % 2 ? c1 : c2); P(x, px, py, 1, h, c3); P(x, px + w - 1, py + 1, 1, h - 1, shade(c1, -0.3)); });
        P(x, 9, 2, 1, 3, '#ffffff');
        // floating eye/core
        ell(x, 10, 12, 2, 2, c3); P(x, 10, 11, 1, 1, '#ffe0ff');
        P(x, 2, 15, 2, 1, c2); P(x, 15, 16, 2, 1, c2); P(x, 6, 16, 1, 1, c2);
        break;
      }
      case 'cultist': {
        P(x, 5, 16, 3, 7, c3); P(x, 11, 16, 3, 7, c3);
        // robe
        P(x, 4, 8, 10, 10, c1); P(x, 3, 15, 12, 3, shade(c1, -0.25)); P(x, 7, 10, 4, 5, c2); P(x, 9, 11, 1, 4, c3);
        P(x, 4, 8, 10, 1, shade(c1, 0.25));
        // hood
        ell(x, 9, 4, 5, 4.5, c1); ell(x, 9, 5.5, 3, 2.5, '#0c0a14'); P(x, 4, 2, 2, 6, c1); P(x, 13, 2, 2, 6, c1);
        P(x, 8, 5, 1, 1, c3); P(x, 11, 5, 1, 1, c3);
        // staff with purple flame
        P(x, 17, 6, 1, 18, '#6a5a3a'); P(x, 16, 3, 3, 3, c3); P(x, 17, 1, 1, 3, l1); P(x, 15, 5, 1, 1, c2); P(x, 19, 5, 1, 1, c2);
        // hand
        P(x, 15, 11, 2, 2, c2);
        break;
      }
      case 'treant': {
        // 40x40 boss — corrupted spirit king
        // canopy
        ell(x, 20, 10, 17, 9, shade(c1, -0.3)); ell(x, 20, 9, 15, 7.5, c1); ell(x, 14, 6, 8, 4, shade(c1, 0.2)); ell(x, 28, 8, 7, 4, shade(c1, 0.12));
        for (let i = 0; i < 26; i++) { const px = 4 + ((i * 37) % 32), py = 3 + ((i * 23) % 12); P(x, px, py, 2, 1, i % 3 ? shade(c1, 0.28) : shade(c1, -0.4)); }
        // branches
        P(x, 8, 2, 2, 8, c2); P(x, 5, 0, 4, 2, c2); P(x, 30, 2, 2, 8, c2); P(x, 31, 0, 4, 2, c2);
        // trunk body
        P(x, 12, 16, 16, 18, c2); P(x, 12, 16, 4, 18, shade(c2, 0.2)); P(x, 24, 16, 4, 18, shade(c2, -0.3));
        P(x, 10, 30, 4, 8, shade(c2, -0.2)); P(x, 26, 30, 4, 8, shade(c2, -0.2)); P(x, 8, 36, 8, 3, shade(c2, -0.3)); P(x, 24, 36, 8, 3, shade(c2, -0.3));
        // roots
        P(x, 6, 35, 6, 2, shade(c2, -0.35)); P(x, 28, 35, 6, 2, shade(c2, -0.35));
        // corrupted veins
        P(x, 15, 20, 1, 10, c3); P(x, 18, 18, 1, 13, c3); P(x, 22, 22, 1, 8, c3); P(x, 16, 24, 6, 1, c3);
        // face
        P(x, 14, 19, 4, 3, '#0c0a14'); P(x, 22, 19, 4, 3, '#0c0a14'); P(x, 15, 20, 2, 2, c3); P(x, 23, 20, 2, 2, c3); P(x, 15, 20, 1, 1, '#ffffff'); P(x, 23, 20, 1, 1, '#ffffff');
        P(x, 15, 27, 10, 3, '#0c0a14'); P(x, 16, 27, 2, 1, c3); P(x, 20, 27, 2, 1, c3); P(x, 24, 27, 1, 1, c3);
        // glowing core
        P(x, 18, 31, 4, 3, c3); P(x, 19, 32, 2, 1, '#ffffff');
        break;
      }
      case 'clock': {
        // 40x40 clockwork guardian
        // legs
        P(x, 11, 30, 7, 9, d1); P(x, 22, 30, 7, 9, d1); P(x, 10, 37, 9, 3, shade(c1, -0.5)); P(x, 21, 37, 9, 3, shade(c1, -0.5));
        // torso
        P(x, 9, 12, 22, 20, c1); P(x, 9, 12, 22, 3, l1); P(x, 9, 29, 22, 3, d1); P(x, 9, 12, 3, 20, l1); P(x, 28, 12, 3, 20, d1);
        // clock face
        ell(x, 20, 21, 8, 8, c2); ell(x, 20, 21, 6.5, 6.5, '#fff6d8'); ell(x, 20, 21, 6.5, 6.5, '#fff6d8');
        for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; P(x, Math.round(20 + Math.cos(a) * 5.2), Math.round(21 + Math.sin(a) * 5.2), 1, 1, shade(c2, -0.4)); }
        P(x, 20, 16, 1, 6, '#2a2236'); P(x, 20, 21, 4, 1, '#2a2236'); P(x, 20, 21, 1, 1, '#d83a3a');
        // head
        P(x, 14, 4, 12, 7, c1); P(x, 14, 4, 12, 2, l1); P(x, 16, 7, 3, 2, c3); P(x, 21, 7, 3, 2, c3); P(x, 17, 10, 6, 1, d1); P(x, 19, 2, 2, 2, c2); P(x, 13, 5, 2, 5, c2); P(x, 25, 5, 2, 5, c2);
        // shoulders gears
        ell(x, 6, 14, 5, 5, c2); ell(x, 6, 14, 2, 2, d1); P(x, 5, 12, 2, 1, shade(c2, -0.4)); P(x, 6, 16, 1, 2, shade(c2, -0.4));
        ell(x, 34, 14, 5, 5, c2); ell(x, 34, 14, 2, 2, d1); P(x, 33, 12, 2, 1, shade(c2, -0.4)); P(x, 34, 16, 1, 2, shade(c2, -0.4));
        // arms
        P(x, 2, 18, 6, 14, c1); P(x, 2, 18, 6, 2, l1); P(x, 1, 30, 7, 4, c2);
        P(x, 32, 18, 6, 14, c1); P(x, 32, 18, 6, 2, l1); P(x, 32, 30, 7, 4, c2);
        // clock hand blades
        P(x, 0, 33, 3, 6, c3); P(x, 37, 33, 3, 6, c3);
        // pendulum chest
        P(x, 18, 31, 4, 4, c2); P(x, 19, 32, 2, 2, c3);
        break;
      }
      case 'lava': {
        // 40x40 magma beast
        // legs
        P(x, 8, 30, 9, 9, d1); P(x, 23, 30, 9, 9, d1); P(x, 8, 36, 10, 3, shade(c1, -0.5)); P(x, 22, 36, 10, 3, shade(c1, -0.5));
        // torso hunched
        ell(x, 20, 22, 14, 12, d1); ell(x, 20, 21, 13, 10.5, c1); ell(x, 15, 15, 8, 5, shade(c1, 0.15));
        // cracks
        P(x, 14, 17, 1, 8, c2); P(x, 18, 15, 1, 12, c3); P(x, 22, 19, 1, 9, c2); P(x, 26, 16, 1, 7, c3); P(x, 15, 22, 12, 1, c2); P(x, 13, 26, 8, 1, c3); P(x, 22, 28, 6, 1, c2);
        P(x, 18, 19, 2, 5, '#fff0a0'); P(x, 23, 24, 2, 3, '#ffe04a');
        // head
        ell(x, 20, 10, 8, 6.5, c1); ell(x, 20, 8, 6, 3.5, shade(c1, 0.18));
        P(x, 13, 3, 3, 5, c2); P(x, 24, 3, 3, 5, c2); ell(x, 20, 2, 2, 2, c3);
        // eyes and jaw
        P(x, 15, 9, 4, 3, '#1a0c0a'); P(x, 21, 9, 4, 3, '#1a0c0a'); P(x, 16, 10, 2, 2, c3); P(x, 22, 10, 2, 2, c3);
        P(x, 15, 14, 10, 3, '#1a0c0a'); P(x, 16, 14, 2, 1, c3); P(x, 19, 14, 2, 1, c3); P(x, 22, 14, 2, 1, c3);
        // arms
        P(x, 2, 20, 7, 14, c1); P(x, 2, 20, 7, 2, l1); P(x, 1, 31, 9, 5, d1); P(x, 2, 32, 4, 1, c3);
        P(x, 31, 20, 7, 14, c1); P(x, 31, 20, 7, 2, l1); P(x, 30, 31, 9, 5, d1); P(x, 34, 32, 4, 1, c3);
        // shoulder spikes
        P(x, 5, 16, 3, 5, c2); P(x, 32, 16, 3, 5, c2);
        break;
      }
      case 'final': {
        // 44x44 — Arkes, the fallen guardian
        // wings of rift energy
        for (let i = 0; i < 12; i++) {
          P(x, 1 + i, 10 - Math.floor(i / 2), 2, 2 + i, shade(c3, -0.2)); P(x, 41 - i, 10 - Math.floor(i / 2), 2, 2 + i, shade(c3, -0.2));
          if (i % 3 === 0) { P(x, 2 + i * 2, 6 + i, 2, 1, c3); P(x, 40 - i * 2, 6 + i, 2, 1, c3); }
        }
        // legs / greaves
        P(x, 13, 32, 8, 11, d1); P(x, 23, 32, 8, 11, d1); P(x, 12, 41, 10, 3, c2); P(x, 22, 41, 10, 3, c2);
        P(x, 14, 33, 2, 8, shade(c1, 0.2)); P(x, 24, 33, 2, 8, shade(c1, 0.2));
        // torso armor
        P(x, 12, 16, 20, 18, c1); P(x, 12, 16, 20, 3, shade(c1, 0.25)); P(x, 12, 31, 20, 3, c2);
        P(x, 12, 16, 3, 18, shade(c1, 0.18)); P(x, 29, 16, 3, 18, d1);
        // gold chest emblem / rift core
        ell(x, 22, 24, 5, 5, c2); ell(x, 22, 24, 3.5, 3.5, '#1a1030'); ell(x, 22, 24, 2.5, 2.5, c3); P(x, 21, 22, 2, 2, '#ffffff');
        P(x, 14, 18, 16, 1, c2); P(x, 14, 30, 16, 1, c2);
        // pauldrons
        ell(x, 10, 17, 5, 4.5, c1); ell(x, 10, 15, 4, 2, c2); ell(x, 34, 17, 5, 4.5, c1); ell(x, 34, 15, 4, 2, c2);
        // arms
        P(x, 4, 20, 7, 14, c1); P(x, 4, 20, 7, 2, shade(c1, 0.22)); P(x, 3, 32, 8, 4, c2);
        P(x, 33, 20, 7, 14, c1); P(x, 33, 20, 7, 2, shade(c1, 0.22)); P(x, 33, 32, 8, 4, c2);
        // greatsword (right side, pointing down)
        P(x, 39, 22, 2, 20, '#e8e0f0'); P(x, 39, 22, 1, 18, '#ffffff'); P(x, 38, 22, 4, 2, c2); P(x, 39, 42, 2, 2, c2);
        // helm / head
        ell(x, 22, 8, 7, 7, c1); P(x, 16, 5, 12, 3, shade(c1, 0.25)); P(x, 17, 9, 10, 3, '#0e0a1c');
        P(x, 18, 9, 3, 2, c3); P(x, 23, 9, 3, 2, c3); P(x, 18, 9, 1, 1, '#ffffff'); P(x, 23, 9, 1, 1, '#ffffff');
        P(x, 21, 11, 2, 3, c2);
        // crown / broken halo antlers
        P(x, 16, 1, 2, 5, c2); P(x, 14, 0, 4, 2, c2); P(x, 26, 1, 2, 5, c2); P(x, 26, 0, 4, 2, c2);
        ell(x, 22, 1, 5, 2, c3); ell(x, 22, 1, 3, 1, '#1a1030');
        break;
      }
    }
    if (variant === 2) {
      // enraged / phase 2 tint
      x.globalCompositeOperation = 'source-atop';
      x.fillStyle = 'rgba(255,60,90,0.22)';
      x.fillRect(0, 0, c.width, c.height);
      x.globalCompositeOperation = 'source-over';
    }
    enemies[key] = c;
    return c;
  };

  // for map/UI displays specify dimensions per type
  Sp.ENEMY_SIZE = {
    slime: [18, 16], boar: [22, 16], crow: [18, 18], soldier: [20, 24], ghost: [20, 20], golem: [26, 26],
    imp: [18, 18], wraith: [20, 20], fragment: [18, 18], cultist: [20, 24],
    treant: [40, 40], clock: [40, 40], lava: [40, 40], final: [44, 44],
  };
  Sp.enemyArt = function (art, variant) {
    const sz = Sp.ENEMY_SIZE[art.type] || [24, 24];
    return Sp.enemyCanvas(Object.assign({ w: sz[0], h: sz[1] }, art), variant);
  };
})();
