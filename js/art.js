// ============================================================
//  모험왕국 v2.2.0 — 클린 픽셀 아트 코어 (진짜 도트)
//  · 논리 버퍼 480×270 (16:9) · 1아트픽셀 = 1버퍼px · 정수 좌표 · 안티에일리어싱 0
//  · 제한 팔레트(오브젝트당 2~3단계 명암 + 1px 짙은 갈색 외곽선)
//  · 배경 · 영웅(커스터마이징+장비) · NPC 8명 · 몬스터 7종 · 보스 모르가 · 초상화 · 아이콘
// ============================================================
(function () {
  const AK = window.AK;
  const A = AK.Art = {};

  // ---------- 해상도 / 좌표 ----------
  const TILE = 24;                         // 버퍼px = 월드 타일(32px) × 0.75
  const BUF_W = 480, BUF_H = 270;
  const S = 0.75;                          // 월드 px → 버퍼 px
  A.TILE = TILE; A.BUF_W = BUF_W; A.BUF_H = BUF_H; A.SCALE = S;
  const OUT = '#33241a';                   // 공용 짙은 갈색 외곽선
  A.OUT = OUT;

  // ---------- 픽셀 도구 (전부 정수 fillRect) ----------
  function mk(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    return [c, x];
  }
  A.mk = mk;

  function hex2rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgb2hex(r, g, b) { const f = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'); return '#' + f(r) + f(g) + f(b); }
  function shade(hex, amt) { const [r, g, b] = hex2rgb(hex); return amt >= 0 ? rgb2hex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt) : rgb2hex(r * (1 + amt), g * (1 + amt), b * (1 + amt)); }
  A.shade = shade;
  A.rgba = (hex, a) => { const [r, g, b] = hex2rgb(hex); return `rgba(${r},${g},${b},${a})`; };

  // 사각형 픽셀
  function P(c, x, y, w, h, col) { if (!col || w <= 0 || h <= 0) return; c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  A.P = P;

  // 픽셀 타원 (안티에일리어싱 없음)
  function PE(c, cx, cy, rx, ry, col) {
    if (rx <= 0 || ry <= 0) return;
    c.fillStyle = col;
    const y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) {
      const dy = (y + 0.5 - cy) / ry; if (Math.abs(dy) > 1) continue;
      const half = rx * Math.sqrt(1 - dy * dy);
      const x0 = Math.round(cx - half), x1 = Math.round(cx + half);
      if (x1 > x0) c.fillRect(x0, y, x1 - x0, 1);
    }
  }
  A.PE = PE;

  // 픽셀 타원 링(테두리 두께 thick)
  function ring(c, cx, cy, rx, ry, col, thick) {
    thick = thick || 1;
    if (rx <= 0 || ry <= 0) return;
    c.fillStyle = col;
    const y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) {
      const dy = (y + 0.5 - cy) / ry; if (Math.abs(dy) > 1) continue;
      const half = rx * Math.sqrt(1 - dy * dy);
      const hOut = half, hIn = Math.max(0, half - thick);
      const lx = Math.round(cx - hOut), li = Math.round(cx - hIn), ri = Math.round(cx + hIn), rx2 = Math.round(cx + hOut);
      if (rx2 > ri) c.fillRect(ri, y, rx2 - ri, 1);
      if (li > lx) c.fillRect(lx, y, li - lx, 1);
      if (hIn <= 0) c.fillRect(li, y, Math.max(1, ri - li), 1);
    }
  }
  A.ring = ring;

  // 스캔라인 폴리곤 채움 (정수 픽셀)
  function poly(c, pts, col) {
    let minY = Infinity, maxY = -Infinity;
    for (const p of pts) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; }
    c.fillStyle = col;
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const sy = y + 0.5; const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b2 = pts[(i + 1) % pts.length];
        if ((a[1] <= sy && b2[1] > sy) || (b2[1] <= sy && a[1] > sy)) xs.push(a[0] + (sy - a[1]) / (b2[1] - a[1]) * (b2[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const x0 = Math.round(xs[i]), x1 = Math.round(xs[i + 1]);
        if (x1 > x0) c.fillRect(x0, y, x1 - x0, 1);
      }
    }
  }
  A.poly = poly;

  // 정수 Bresenham 선 (thick 픽셀 두께)
  function line(c, x0, y0, x1, y1, col, thick) {
    thick = thick || 1;
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0); const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy; const o = Math.floor(thick / 2);
    c.fillStyle = col;
    for (let n = 0; n < 2000; n++) {
      c.fillRect(x0 - o, y0 - o, thick, thick);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }
  A.line = line;

  // 4-이웃 1px 컬러 외곽선을 입혀 새 캔버스로 반환
  function addOutline(cv, col) {
    if (!cv.getContext) cv = cv.canvas;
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
      const n = op(x - 1, y) > 90 || op(x + 1, y) > 90 || op(x, y - 1) > 90 || op(x, y + 1) > 90;
      if (n && src[i + 3] < 30) { od[i] = r; od[i + 1] = g; od[i + 2] = b; od[i + 3] = 255; }
    }
    ox.putImageData(id, 0, 0);
    ox.drawImage(cv, 0, 0);
    return out;
  }
  A.addOutline = addOutline;

  function hash(x, y) { return (((x * 73856093) ^ (y * 19349663)) >>> 0); }
  A.hash = hash;

  // ============================================================
  //  테마 팔레트 (따뜻한 인디 픽셀 팔레트)
  // ============================================================
  const THEMES = {
    village: { sky: ['#7cc4ea', '#a9dcf2', '#d8f0e6'], sun: '#fff3c4', far: '#a8d6c8', farL: '#bfe4d6', mid: '#8ccb8a', midL: '#a9dba2', midD: '#66a36c', grass: '#6fc257', grassL: '#a2e484', grassD: '#4b9646', grassLip: '#3a7a3e', dirt: '#b88a5c', dirtD: '#96704a', dirtL: '#cea676', deep: '#8f6a4a', deepD: '#7a5a3e', stone: '#c9c4b4', stoneD: '#8f8a7c', leaf: '#4f9f52', leafL: '#7fc86a', leafD: '#377c44', water: '#5fb0e8', waterD: '#3f86cc', trunk: '#8a5e3c', trunkD: '#6b462c', trunkL: '#a8784e', outline: OUT },
    forest: { sky: ['#6fbfd4', '#9fdfd6', '#d2f0d2'], sun: '#f4f7d0', far: '#94c9b0', farL: '#acd8c0', mid: '#6aa87a', midL: '#86c192', midD: '#4d8762', grass: '#57ac54', grassL: '#86d078', grassD: '#3a8244', grassLip: '#2c6a3a', dirt: '#a07b54', dirtD: '#82603e', dirtL: '#b8966c', deep: '#7a5e44', deepD: '#684e38', stone: '#a6ad9a', stoneD: '#7b8274', leaf: '#3f8f52', leafL: '#69bd6e', leafD: '#2d6c42', water: '#57aee0', waterD: '#3a83c2', trunk: '#7c5a3e', trunkD: '#5e422c', trunkL: '#997455', outline: OUT },
    hill:   { sky: ['#86c4ec', '#b9e2f4', '#f4ecc8'], sun: '#fff2c0', far: '#bcd6aa', farL: '#cfe2bc', mid: '#9cc47a', midL: '#b6d894', midD: '#7aa65e', grass: '#9ac858', grassL: '#c4e278', grassD: '#709c3e', grassLip: '#5a8634', dirt: '#c09a64', dirtD: '#9f7d4c', dirtL: '#d6b484', deep: '#9c8256', deepD: '#8a714a', stone: '#c2bb9e', stoneD: '#928c74', leaf: '#7fb04f', leafL: '#a8d270', leafD: '#5e903a', water: '#63b4e8', waterD: '#4389c8', trunk: '#8c6640', trunkD: '#6c4b2c', trunkL: '#ab8258', outline: OUT },
    nest:   { sky: ['#e8966a', '#f4bc8a', '#fadfb2'], sun: '#ffe2a4', far: '#c89874', farL: '#d6ac8a', mid: '#a06e4c', midL: '#b8845a', midD: '#84563a', grass: '#b47e44', grassL: '#d6a45c', grassD: '#88582a', grassLip: '#70461e', dirt: '#785036', dirtD: '#603e28', dirtL: '#946748', deep: '#624234', deepD: '#523628', stone: '#887868', stoneD: '#645a4c', leaf: '#d0742e', leafL: '#eea650', leafD: '#a44e20', water: '#dc9c4c', waterD: '#b46f30', trunk: '#7c5236', trunkD: '#5c3b26', trunkL: '#9c6e4e', outline: OUT },
  };
  A.THEMES = THEMES;

  // ============================================================
  //  배경 (플랫 밴드 하늘 · 픽셀 해 · 뭉실 픽셀 구름 · 계단 능선)
  // ============================================================
  A.drawBackground = function (c, theme, cbx, cby, t) {
    const T = THEMES[theme] || THEMES.village;
    const W = BUF_W, H = BUF_H;
    // 하늘: 3단 플랫 밴드
    P(c, 0, 0, W, H, T.sky[1]);
    P(c, 0, 0, W, 96, T.sky[0]);
    P(c, 0, 186, W, H - 186, T.sky[2]);
    // 해 (픽셀 원 + 2겹 바깥 링 + 은은한 광선)
    const sx = 404, sy = Math.round(44 - cby * 0.06);
    ring(c, sx, sy, 23, 23, shade(T.sky[0], 0.35), 1);
    PE(c, sx, sy, 19.5, 19.5, shade(T.sun, 0.55));
    PE(c, sx, sy, 15, 15, shade(T.sun, 0.25));
    PE(c, sx, sy, 12.5, 12.5, T.sun);
    P(c, sx - 4, sy - 5, 3, 2, shade(T.sun, 0.7));
    // 구름 (뭉실 픽셀: 아래 그림자 → 흰색 → 윗 하이라이트)
    const cloud = (cx, cy, sc) => {
      const w1 = Math.round(14 * sc), h1 = Math.round(7 * sc);
      const sh = shade(T.sky[1], 0.55), sh2 = shade(T.sky[1], 0.32);
      PE(c, cx, cy + 3, w1, h1 - 1, sh2); PE(c, cx - Math.round(w1 * 0.7), cy + 3, Math.round(w1 * 0.62), Math.round(h1 * 0.68), sh2); PE(c, cx + Math.round(w1 * 0.72), cy + 4, Math.round(w1 * 0.5), Math.round(h1 * 0.5), sh2);
      PE(c, cx, cy + 2, w1, h1, sh); PE(c, cx - Math.round(w1 * 0.7), cy + 2, Math.round(w1 * 0.62), Math.round(h1 * 0.75), sh); PE(c, cx + Math.round(w1 * 0.72), cy + 3, Math.round(w1 * 0.5), Math.round(h1 * 0.6), sh);
      PE(c, cx, cy, w1, h1, '#ffffff'); PE(c, cx - Math.round(w1 * 0.7), cy, Math.round(w1 * 0.62), Math.round(h1 * 0.75), '#ffffff'); PE(c, cx + Math.round(w1 * 0.72), cy + 1, Math.round(w1 * 0.5), Math.round(h1 * 0.6), '#ffffff');
      P(c, Math.round(cx - w1 * 0.35), cy - Math.round(h1 * 0.55), Math.max(2, Math.round(w1 * 0.3)), Math.max(1, Math.round(h1 * 0.28)), '#ffffff');
    };
    for (let i = 0; i < 4; i++) {
      const span = W + 130;
      const cx = ((i * 150 + t * 0.0022 * (1 + (i % 2) * 0.5) - cbx * 0.10) % span + span) % span - 60;
      const cy = 26 + (i * 29) % 52 - cby * 0.08;
      cloud(cx, Math.round(cy), 0.72 + (i % 3) * 0.22);
    }
    // 멀리 날아가는 작은 새 (픽셀 v자)
    if (theme === 'village' || theme === 'hill') {
      for (let i = 0; i < 3; i++) {
        const bx = ((i * 97 + t * 0.006 - cbx * 0.06) % (W + 60) + (W + 60)) % (W + 60) - 20;
        const by = 44 + i * 11 + Math.round(Math.sin(t / 700 + i * 2) * 2);
        P(c, Math.round(bx), by, 1, 1, '#5a7a86'); P(c, Math.round(bx) + 1, by - 1, 1, 1, '#5a7a86'); P(c, Math.round(bx) + 2, by, 1, 1, '#5a7a86');
      }
    }
    // 먼 능선 3겹 (스텝 실루엣 + 윗면 1px 림)
    const ridge = (baseY, amp, wave, phase, col, par, rim) => {
      const ox = cbx * par;
      let prev = null;
      for (let x = 0; x < W; x++) {
        const u = (x + ox) * wave + phase;
        let y = baseY - (Math.sin(u) * amp + Math.sin(u * 2.1 + 1.3) * amp * 0.3);
        y = Math.round(y / 2) * 2;
        P(c, x, y, 1, H - y, col);
        if (rim && (prev === null || y !== prev)) P(c, x, y, 1, 1, rim);
        prev = y;
      }
    };
    ridge(158, 22, 0.017, 1.2, shade(T.far, 0.22), 0.03, shade(T.far, 0.4));
    ridge(176, 30, 0.021, 0.4, T.far, 0.05, shade(T.far, 0.28));
    ridge(196, 22, 0.028, 2.3, T.farL, 0.10, null);
    // 중경 언덕 (픽셀 타원 + 윗면 림 하이라이트)
    const hill = (cx, w, h, baseY, col, colL) => {
      PE(c, cx, baseY + Math.round(h * 0.35), w, h, col);
      // 윗면 2px 림
      for (let x = Math.round(cx - w); x <= Math.round(cx + w); x++) {
        const u = (x - cx) / w; if (Math.abs(u) >= 1) continue;
        const yy = baseY + Math.round(h * 0.35) - h * Math.sqrt(1 - u * u);
        const y = Math.round(yy);
        P(c, x, y, 1, 2, colL);
      }
    };
    const mx = cbx * 0.34;
    for (let i = 0; i < 6; i++) {
      const hx = ((i * 172 - mx) % (W + 320) + (W + 320)) % (W + 320) - 120;
      hill(hx, 120, 62, 196, T.mid, T.midL);
      hill(hx + 86, 78, 40, 198, T.midL, shade(T.midL, 0.18));
    }
    // 중경 실루엣 (집·나무·풍차) — 먼 곳의 작은 실루엣
    const sil = (i, col, colL) => {
      const hx = ((i * 118 - cbx * 0.42) % (W + 200) + (W + 200)) % (W + 200) - 80;
      const by = 184 + (i % 2) * 3;
      if (theme === 'forest' || theme === 'nest') {
        P(c, hx - 1, by - 12, 3, 12, col); PE(c, hx, by - 18, 7, 8, colL); PE(c, hx - 2, by - 21, 4, 4, colL);
        P(c, hx + 1, by - 10, 3, 10, col); PE(c, hx + 3, by - 15, 6, 7, col); PE(c, hx + 1, by - 18, 4, 4, col);
      } else {
        // 작은 집
        P(c, hx, by - 9, 14, 9, col); poly(c, [[hx - 2, by - 9], [hx + 7, by - 15], [hx + 16, by - 9]], colL);
        PE(c, hx + 26, by - 13, 6, 7, colL); P(c, hx + 25, by - 7, 2, 7, col);
      }
    };
    for (let i = 0; i < 8; i++) sil(i, T.midD, T.midD);
    if (theme === 'hill') {
      // 바람언덕 풍차 실루엣 2기
      for (let i = 0; i < 2; i++) {
        const wx = ((i * 250 - cbx * 0.42 + 170) % (W + 300) + (W + 300)) % (W + 300) - 100, wy = 170;
        poly(c, [[wx - 5, wy], [wx - 3, wy - 16], [wx + 3, wy - 16], [wx + 5, wy]], T.midD);
        P(c, wx - 1, wy - 11, 2, 4, T.midL);
        const rot = t / 2600 + i;
        for (let k = 0; k < 4; k++) { const a = rot + k * Math.PI / 2; P(c, wx + Math.round(Math.cos(a) * 9 - 1), wy - 16 + Math.round(Math.sin(a) * 9 - 1), 3, 3, T.midL); P(c, wx + Math.round(Math.cos(a) * 5 - 1), wy - 16 + Math.round(Math.sin(a) * 5 - 1), 2, 2, T.midD); }
      }
    }
  };

  // 전경 파티클 (작은 픽셀 점 · 꽃잎/포자/바람/낙엽)
  A.drawForeground = function (c, theme, cbx, cby, t, kind) {
    const cols = kind === 'petals' ? ['#ffd6e6', '#fff2f6', '#ffb8d4'] : kind === 'spores' ? ['#fff0a0', '#d8f4b0', '#fffbe0'] : kind === 'wind' ? ['#fff2c0', '#e4f2d2', '#ffffff'] : ['#f0a850', '#d87a40', '#ffc878'];
    for (let i = 0; i < 12; i++) {
      const seed = i * 137.3 + 11;
      let px, py;
      if (kind === 'petals') { px = ((seed + t * 0.010 - cbx * 0.9) % (BUF_W + 20) + (BUF_W + 20)) % (BUF_W + 20) - 10; py = ((seed * 1.7 + t * 0.012) % 200) - 6 + Math.round(Math.sin(t / 900 + i) * 4); }
      else if (kind === 'spores') { px = ((seed + Math.round(Math.sin(t / 1100 + i) * 8) - cbx * 0.9) % (BUF_W + 20) + (BUF_W + 20)) % (BUF_W + 20) - 10; py = 14 + ((seed * 1.3 - t * 0.005) % 170 + 170) % 170; }
      else if (kind === 'wind') { px = ((seed * 2 + t * 0.09 - cbx * 0.9) % (BUF_W + 24) + (BUF_W + 24)) % (BUF_W + 24) - 12; py = 20 + (seed * 1.1) % 130 + Math.round(Math.sin(t / 800 + i) * 4); }
      else { px = ((seed + Math.round(Math.sin(t / 1000 + i) * 10) - cbx * 0.9) % (BUF_W + 20) + (BUF_W + 20)) % (BUF_W + 20) - 10; py = ((seed * 1.5 + t * 0.016) % 190) - 6; }
      const col = cols[i % 3];
      const rp = Math.round(px), rq = Math.round(py);
      if (kind === 'wind') { P(c, rp, rq, 5, 1, col); if (i % 3 === 0) P(c, rp + 2, rq - 1, 3, 1, cols[(i + 1) % 3]); }
      else if (kind === 'spores' && i % 3 === 0) { P(c, rp, rq, 1, 1, col); P(c, rp - 1, rq, 1, 1, cols[0]); P(c, rp, rq - 1, 1, 1, cols[0]); }
      else if (kind === 'petals' && i % 3 === 1) { P(c, rp, rq, 2, 1, col); P(c, rp + 2, rq + 1, 2, 1, cols[2]); }
      else P(c, rp, rq, 2, 2, col);
    }
  };

  // ============================================================
  //  v2.3 영웅 · NPC 공용 스프라이트 규격 (40×40, 발 앵커 18,38)
  //  아기자기 2등신(chibi): 전체 34px 중 머리 18px(≈53%) · 큰 반짝이 눈 · 볼터치 · 아담한 몸
  // ============================================================
  const SP_W = 40, SP_H = 40, AX = 18, AY = 38;
  A.SP_W = SP_W; A.SP_H = SP_H; A.AX = AX; A.AY = AY;

  // 얼굴 (2등신 큰 동그란 얼굴: rx 8.6 · ry 6.8, cy가 얼굴 한가운데 = row 14)
  function drawFaceBase(c, cx, cy, sk) {
    // 귀 (왼쪽은 그늘, 오른쪽은 밝게)
    P(c, cx - 10, cy - 1, 2, 3, sk.shade); P(c, cx - 10, cy - 1, 1, 1, sk.base);
    P(c, cx + 9, cy - 1, 2, 3, sk.base); P(c, cx + 10, cy, 1, 2, sk.shade);
    // 얼굴 아래 그늘 먼저 → 얼굴 본색
    PE(c, cx, cy + 1, 8.0, 6.4, sk.shade);
    PE(c, cx, cy, 8.6, 6.8, sk.base);
    // 이마·뺨 하이라이트
    P(c, cx - 4, cy - 5, 4, 1, sk.light); P(c, cx - 5, cy - 4, 2, 1, sk.light);
    P(c, cx - 7, cy + 1, 1, 2, sk.light);
  }

  // 큰 반짝이 눈 (4×4, 두 눈 사이 4칸) — 스타일 0 동그란 / 1 날카로운 / 2 반짝이는 / 3 졸린
  function drawEyes(c, cx, ey, ec, style, blink) {
    const lx = cx - 6, rx = cx + 2;
    const dk = '#33221a';
    const c1 = ec.c1, c2 = ec.c2, cd = shade(ec.c1, -0.3);
    if (blink) {                            // 웃는 감은 눈 (∩ ∩)
      for (const x0 of [lx, rx]) {
        P(c, x0, ey + 1, 1, 1, dk); P(c, x0 + 1, ey, 2, 1, dk); P(c, x0 + 3, ey + 1, 1, 1, dk); P(c, x0 + 1, ey + 1, 2, 1, dk);
      }
      return;
    }
    const one = (x0, side) => {
      if (style === 3) {                    // 졸린 눈 — 윗눈꺼풀이 반쯤 내려옴
        P(c, x0, ey, 4, 1, dk);
        P(c, x0, ey + 1, 4, 2, c1); P(c, x0, ey + 1, 4, 1, c2);
        P(c, x0 + 1, ey + 2, 1, 1, '#ffffff');
        P(c, x0, ey + 3, 4, 1, dk);
        return;
      }
      if (style === 1) {                    // 날카로운 눈 — 바깥쪽이 올라간 눈매 (좌우 대칭)
        if (side < 0) {
          P(c, x0, ey, 3, 1, dk);
          P(c, x0, ey + 1, 4, 1, c1); P(c, x0 + 1, ey + 1, 2, 1, c2); P(c, x0 + 1, ey + 1, 1, 1, '#ffffff');
          P(c, x0, ey + 2, 3, 1, c1); P(c, x0 + 2, ey + 2, 1, 1, dk);
          P(c, x0 + 1, ey + 3, 2, 1, dk);
        } else {
          P(c, x0 + 1, ey, 3, 1, dk);
          P(c, x0, ey + 1, 4, 1, c1); P(c, x0 + 1, ey + 1, 2, 1, c2); P(c, x0 + 1, ey + 1, 1, 1, '#ffffff');
          P(c, x0 + 1, ey + 2, 3, 1, c1); P(c, x0, ey + 2, 1, 1, dk);
          P(c, x0 + 1, ey + 3, 2, 1, dk);
        }
        return;
      }
      if (style === 2) {                    // 반짝이는 눈 — 5행 큰 눈 + 스파클
        P(c, x0 + 1, ey, 2, 1, dk);
        P(c, x0, ey + 1, 1, 3, dk); P(c, x0 + 3, ey + 1, 1, 3, dk);
        P(c, x0 + 1, ey + 1, 2, 3, c1);
        P(c, x0 + 1, ey + 1, 2, 2, c2);
        P(c, x0 + 1, ey + 1, 1, 1, '#ffffff');
        P(c, x0 + 2, ey + 2, 1, 1, '#ffffff');
        P(c, x0 + 1, ey + 3, 1, 1, c2);
        P(c, x0 + 1, ey + 4, 2, 1, dk);
        // 바깥 위쪽 반짝이 별 (＋)
        const spx = side < 0 ? x0 - 2 : x0 + 4, spy = ey - 1;
        P(c, spx + 1, spy, 1, 3, '#fff7cc'); P(c, spx, spy + 1, 3, 1, '#fff7cc');
        return;
      }
      // style 0 동그란 눈 — 4×4 촉촉한 큰 눈
      P(c, x0 + 1, ey, 2, 1, dk);
      P(c, x0, ey + 1, 1, 2, dk); P(c, x0 + 3, ey + 1, 1, 2, dk);
      P(c, x0 + 1, ey + 1, 2, 3, c1);
      P(c, x0 + 1, ey + 1, 2, 1, c2);
      P(c, x0 + 1, ey + 1, 1, 1, '#ffffff');
      P(c, x0 + 2, ey + 2, 1, 1, c2);
      P(c, x0 + 1, ey + 3, 2, 1, dk);
    };
    one(lx, -1); one(rx, 1);
  }

  function drawBrows(c, cx, ey, col, style) {
    if (style === 1) {
      P(c, cx - 7, ey - 2, 2, 1, col); P(c, cx - 5, ey - 1, 3, 1, col);
      P(c, cx + 5, ey - 2, 2, 1, col); P(c, cx + 2, ey - 1, 3, 1, col);
    } else {
      P(c, cx - 6, ey - 1, 3, 1, col); P(c, cx + 3, ey - 1, 3, 1, col);
    }
  }

  // 머리카락: 공통 캡 + 스타일별 앞머리/뒷머리 (2등신 큰 머리 = 폭 21px)
  function drawHairBack(c, cx, top, style, hc) {
    if (style === 2) { // 사이드 포니 (왼쪽 뒤로)
      PE(c, cx - 12.5, top + 10, 3.6, 6.4, hc.dark);
      PE(c, cx - 12.5, top + 9, 2.8, 5.4, hc.main);
      P(c, cx - 14, top + 7, 2, 2, hc.light);
      P(c, cx - 11, top + 5, 3, 2, '#f5c84a'); P(c, cx - 11, top + 5, 3, 1, '#ffe890');
    } else if (style === 3) { // 트윈테일
      for (const s of [-1, 1]) {
        const px = cx + s * 12.5;
        PE(c, px, top + 11, 3.6, 6.4, hc.dark);
        PE(c, px, top + 10, 2.8, 5.4, hc.main);
        P(c, px + (s < 0 ? -1 : 0), top + 7, 2, 2, hc.light);
        P(c, cx + s * 10 - 1, top + 5, 3, 2, '#f5c84a'); P(c, cx + s * 10 - 1, top + 5, 3, 1, '#ffe890');
      }
    } else if (style === 5) { // 롱헤어: 어깨까지 흘러내리는 뒷머리
      P(c, cx - 10, top + 2, 21, 17, hc.main);
      P(c, cx - 10, top + 3, 3, 16, hc.light);
      P(c, cx + 7, top + 4, 4, 16, hc.dark);
      PE(c, cx, top + 19, 10.5, 5.0, hc.main);
      P(c, cx - 9, top + 19, 3, 4, hc.light);
      PE(c, cx + 3, top + 21, 7, 4.2, hc.dark);
    } else if (style === 0) { // 단발: 뒤통수 살짝
      PE(c, cx, top + 6, 10.4, 7.4, hc.dark);
    } else { // 뱅헤어 · 스파이크: 뒤통수
      PE(c, cx, top + 6, 10.0, 7.2, hc.dark);
    }
  }

  function drawHairFront(c, cx, top, style, hc) {
    const t = top;
    // 공통 캡 (둥근 계단 사각형, 폭 21)
    P(c, cx - 4, t, 9, 1, hc.main);
    P(c, cx - 7, t + 1, 15, 1, hc.main);
    P(c, cx - 9, t + 2, 19, 1, hc.main);
    P(c, cx - 10, t + 3, 21, 2, hc.main);
    // 3단 셰이딩: 왼쪽 위 하이라이트 · 오른쪽 그늘
    P(c, cx - 6, t + 1, 4, 1, hc.light); P(c, cx - 2, t + 1, 2, 1, hc.light);
    P(c, cx - 8, t + 2, 3, 1, hc.light);
    P(c, cx - 7, t + 3, 2, 1, hc.light);
    P(c, cx + 6, t + 2, 4, 3, hc.dark);
    P(c, cx + 8, t + 4, 2, 5, hc.dark);
    const fy = t + 4; // 앞머리 시작 행 (rows t+4..t+6)

    if (style === 0) {        // 단발: 눈썹 위 가볍게 내려오는 둥근 앞머리 + 갈라진 끝
      P(c, cx - 9, fy, 19, 2, hc.main);
      P(c, cx + 5, fy, 4, 2, hc.dark);
      P(c, cx - 9, fy + 2, 3, 1, hc.main); P(c, cx - 4, fy + 2, 3, 1, hc.main);
      P(c, cx + 1, fy + 2, 3, 1, hc.main); P(c, cx + 6, fy + 2, 3, 1, hc.dark);
    } else if (style === 1) { // 뱅헤어: 일자 앞머리 (눈 바로 위까지)
      P(c, cx - 9, fy, 19, 3, hc.main);
      P(c, cx + 5, fy, 4, 3, hc.dark);
      P(c, cx - 5, fy + 2, 1, 1, hc.dark); P(c, cx + 1, fy + 2, 1, 1, hc.dark);
      P(c, cx - 7, fy + 1, 3, 1, hc.light);
    } else if (style === 2) { // 사이드 포니: 한쪽으로 쓸어 넘긴 앞머리
      P(c, cx - 8, fy, 17, 1, hc.main);
      P(c, cx - 6, fy + 1, 15, 1, hc.main);
      P(c, cx - 2, fy + 2, 11, 1, hc.main);
      P(c, cx + 5, fy, 4, 2, hc.dark); P(c, cx + 5, fy + 2, 4, 1, hc.dark);
      P(c, cx - 6, fy, 3, 1, hc.light);
    } else if (style === 3) { // 트윈테일: 가운데 가르마
      P(c, cx - 9, fy, 7, 1, hc.main); P(c, cx + 2, fy, 8, 1, hc.main);
      P(c, cx - 9, fy + 1, 6, 2, hc.main); P(c, cx + 3, fy + 1, 7, 2, hc.main);
      P(c, cx + 6, fy + 1, 4, 2, hc.dark);
    } else if (style === 4) { // 스파이크: 위로 뻗친 가시 + 톱니 앞머리
      P(c, cx - 3, t - 2, 2, 3, hc.main); P(c, cx - 7, t - 1, 2, 3, hc.main); P(c, cx + 2, t - 2, 2, 3, hc.main); P(c, cx + 6, t, 2, 3, hc.dark); P(c, cx - 10, t + 1, 2, 3, hc.main);
      P(c, cx - 3, t - 2, 1, 1, hc.light); P(c, cx + 2, t - 2, 1, 1, hc.light);
      P(c, cx - 9, fy, 19, 2, hc.main); P(c, cx + 5, fy, 4, 2, hc.dark);
      P(c, cx - 8, fy + 2, 3, 1, hc.main); P(c, cx - 3, fy + 2, 3, 1, hc.main); P(c, cx + 2, fy + 2, 3, 1, hc.main); P(c, cx + 6, fy + 2, 3, 1, hc.dark);
    } else if (style === 5) { // 롱헤어: 가르마 + 길게 흘러내리는 옆머리
      P(c, cx - 9, fy, 7, 1, hc.main); P(c, cx + 2, fy, 8, 1, hc.main);
      P(c, cx - 9, fy + 1, 5, 2, hc.main); P(c, cx + 4, fy + 1, 5, 2, hc.dark);
      P(c, cx - 10, fy, 2, 12, hc.main); P(c, cx - 10, fy, 1, 12, hc.light); P(c, cx - 10, fy + 11, 2, 1, hc.dark);
      P(c, cx + 9, fy, 2, 12, hc.dark);
    }
    // 옆머리 기둥 (스타일별 길이)
    if (style !== 5) {
      const sideEnd = style === 1 || style === 4 ? 3 : style === 2 ? 5 : 6;
      P(c, cx - 10, fy, 2, sideEnd, hc.main); P(c, cx - 10, fy + sideEnd - 1, 2, 1, hc.dark);
      P(c, cx + 9, fy, 2, sideEnd, hc.main); P(c, cx + 10, fy, 1, sideEnd, hc.dark);
    }
  }

  // 투구 4종 (top = 머리 맨 윗줄)
  function drawHelmet(c, cx, top, helm) {
    const t = top;
    if (helm === 'cap_cloth') {
      P(c, cx - 4, t - 1, 9, 1, '#5fae52'); P(c, cx - 7, t, 15, 1, '#79c866'); P(c, cx - 9, t + 1, 19, 1, '#5fae52');
      P(c, cx - 10, t + 2, 21, 4, '#4f9a4a'); P(c, cx - 8, t + 1, 4, 1, '#8fd87a');
      P(c, cx - 10, t + 6, 21, 2, '#3d7e3c'); P(c, cx - 10, t + 6, 21, 1, '#5fae52');
      P(c, cx + 5, t - 5, 2, 4, '#fff2cc'); P(c, cx + 7, t - 7, 2, 3, '#ffe6a8'); P(c, cx + 4, t - 1, 3, 1, '#fff2cc');
      P(c, cx - 2, t + 2, 4, 3, '#ffd75a'); P(c, cx - 1, t + 3, 2, 1, '#fff2b0');
      P(c, cx - 9, t + 7, 2, 3, '#4f9a4a'); P(c, cx + 8, t + 7, 2, 3, '#3d7e3c');
    } else if (helm === 'cap_leather') {
      P(c, cx - 4, t - 1, 9, 1, '#b07c48'); P(c, cx - 7, t, 15, 1, '#b07c48'); P(c, cx - 10, t + 1, 21, 5, '#96683c');
      P(c, cx - 8, t + 1, 4, 1, '#d4a26c'); P(c, cx + 5, t + 1, 4, 2, '#7a5230');
      P(c, cx - 10, t + 5, 21, 2, '#6c4a28'); P(c, cx - 10, t + 5, 21, 1, '#8a5a34');
      P(c, cx - 10, t + 6, 2, 4, '#6c4a28'); P(c, cx + 9, t + 6, 2, 4, '#5c3e22');
      P(c, cx + 2, t + 3, 3, 2, '#ffd75a');
    } else if (helm === 'helm_iron') {
      PE(c, cx, t + 4.5, 9.4, 5.6, '#8e9bb0'); PE(c, cx, t + 3.6, 9.2, 5.2, '#c4d0e2');
      P(c, cx - 5, t + 1, 4, 1, '#eef4ff'); P(c, cx - 2, t, 4, 1, '#eef4ff');
      P(c, cx - 10, t + 6, 21, 3, '#9ca9bc'); P(c, cx - 10, t + 6, 21, 1, '#e0e8f4');
      P(c, cx - 1, t - 2, 2, 9, '#f0c24a'); P(c, cx - 2, t - 1, 4, 1, '#ffe28a'); P(c, cx - 1, t - 2, 1, 1, '#fff2b4');
      P(c, cx - 1, t + 7, 2, 2, '#5aa0ff');
      P(c, cx - 10, t + 7, 2, 5, '#8e9bb0'); P(c, cx + 9, t + 7, 2, 5, '#7e8ba0');
    } else if (helm === 'helm_guardian') {
      PE(c, cx, t + 4.5, 9.6, 5.6, '#3f7a3e'); PE(c, cx, t + 3.6, 9.4, 5.2, '#5aa852');
      P(c, cx - 5, t + 1, 4, 1, '#9de08a');
      P(c, cx - 10, t + 6, 21, 3, '#e0a832'); P(c, cx - 10, t + 6, 21, 1, '#ffe28a');
      // 뿔 2개
      P(c, cx - 13, t - 2, 3, 3, '#ffe08a'); P(c, cx - 12, t + 1, 3, 2, '#e0b850'); P(c, cx - 14, t - 4, 2, 2, '#fff0b4');
      P(c, cx + 11, t - 2, 3, 3, '#ffe08a'); P(c, cx + 10, t + 1, 3, 2, '#e0b850'); P(c, cx + 13, t - 4, 2, 2, '#fff0b4');
      P(c, cx - 2, t + 2, 4, 3, '#fff2b0'); P(c, cx - 1, t + 3, 2, 1, '#ffe07a');
      P(c, cx - 10, t + 7, 2, 5, '#3f7a3e'); P(c, cx + 9, t + 7, 2, 5, '#356b38');
    }
  }

  // 픽셀 검 (손 기준점 hx,hy 에서 angleDeg 방향으로 뻗는다)
  function drawSword(c, type, hx, hy, angleDeg) {
    if (!type || type === 'none') return;
    const w = WEAPON[type] || WEAPON.wood;
    const a = angleDeg * Math.PI / 180;
    const dx = Math.cos(a), dy = Math.sin(a);
    const px = -dy, py = dx;
    const L = 13;
    // 손잡이(뒤) + 폼멜
    for (let i = 2; i <= 4; i++) P(c, hx - dx * i - 1, hy - dy * i - 1, 2, 2, w.grip);
    P(c, hx - dx * 5 - 1, hy - dy * 5 - 1, 2, 2, w.guard);
    // 날 (2px 두께 계단) + 한쪽 칼날 하이라이트
    for (let i = 1; i <= L; i++) {
      const x = hx + dx * i, y = hy + dy * i;
      const tip = i >= L - 1;
      P(c, x - 1, y - 1, 2, 2, tip ? w.edge : w.blade);
      P(c, x + px * 1.6 - 0.5, y + py * 1.6 - 0.5, 1, 1, w.edge);
      if (w.leaf && i % 4 === 2) P(c, x - px * 2 - 0.5, y - py * 2 - 0.5, 2, 2, '#8fe07a');
    }
    // 가드 (수직 4px)
    for (let k = -2; k <= 2; k++) P(c, hx + px * k - 1, hy + py * k - 1, 2, 2, k < 0 ? shade(w.guard, 0.25) : shade(w.guard, -0.2));
    if (w.gem) P(c, hx - 1, hy - 1, 2, 2, w.gem);
  }

  const WEAPON = {
    wood: { blade: '#d09a4a', edge: '#f4cc80', guard: '#8a5a2a', grip: '#6a4220', gem: null },
    iron: { blade: '#c8d4e4', edge: '#f4f8ff', guard: '#c8a04a', grip: '#5a3a22', gem: '#4a9aff' },
    forest: { blade: '#7fd87a', edge: '#d8ffcc', guard: '#c8a04a', grip: '#3f6a32', gem: '#3fbf5a' },
    knight: { blade: '#e0e8f8', edge: '#ffffff', guard: '#e0b84a', grip: '#3a4a6a', gem: '#4a7aff' },
    hero: { blade: '#ffe07a', edge: '#fff8d0', guard: '#f0a828', grip: '#c84a3a', gem: '#ff5a4a' },
    morgan: { blade: '#9a6a2a', edge: '#ffd86a', guard: '#6a8a3a', grip: '#5a3a1a', gem: '#7fe06a', leaf: true },
  };
  A.WEAPON = WEAPON;

  const GEAR_COL = {
    top_cloth: { main: '#c8864a', light: '#e4b47a', dark: '#9a6234', trim: '#f0d090', sleeve: '#f4e8cc' },
    top_leather: { main: '#a06a3a', light: '#c48c56', dark: '#744a26', trim: '#e0b06a', sleeve: '#e8d0a8' },
    top_iron: { main: '#b8c4d4', light: '#e4ecf6', dark: '#7e8ca2', trim: '#e8f0f8', sleeve: '#8a98ac' },
    top_guardian: { main: '#4f8a4a', light: '#7cbc72', dark: '#33653a', trim: '#f0c85a', sleeve: '#8fd07a' },
    pants_cloth: '#8a6a4a', pants_leather: '#7a5a3a', pants_iron: '#8a94a6',
    shoes_cloth: '#7a5232', shoes_leather: '#5c3a22', shoes_wind: '#4a9a8a',
    gloves_cloth: '#e8d8b8', gloves_leather: '#8a5a32', gloves_iron: '#a8b4c4',
    cloak_init: '#5aa84a', cloak_forest: '#3f8a5a', cape_hero: '#d84a4a',
  };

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
  //  영웅 애니메이션 포즈
  // ------------------------------------------------------------
  const ANIM_FRAMES = { idle: 4, walk: 6, run: 8, jump: 2, fall: 2, attack: 5, q: 6, e: 6, r: 6, f: 4, hurt: 3, climb: 4, sit: 4, dead: 2 };
  A.ANIM_FRAMES = (anim) => ANIM_FRAMES[anim] || 1;

  function pose(anim, f) {
    const p = { bob: 0, lean: 0, legA: 0, legB: 0, liftA: 0, liftB: 0, armSwing: 0, wAngle: -35, wOffX: 0, wOffY: 0, blink: false, capeSway: 0, shield: false, spin: 1, armUp: 0 };
    switch (anim) {
      case 'idle': p.bob = [0, 0, -1, 0][f % 4]; p.capeSway = [0, 1, 0, -1][f % 4]; if (f === 3) p.blink = true; break;
      case 'walk': p.bob = [0, -1, 0, 0, -1, 0][f % 6]; p.legA = [2, 1, 0, -2, -1, 0][f % 6]; p.liftA = [1, 0, 0, 1, 0, 0][f % 6]; p.legB = [-2, -1, 0, 2, 1, 0][f % 6]; p.liftB = [0, 0, 1, 0, 0, 1][f % 6]; p.armSwing = [1, 0, -1, -1, 0, 1][f % 6]; p.capeSway = [1, 1, 0, -1, -1, 0][f % 6]; break;
      case 'run': p.bob = [-1, 0, -1, 0, -1, 0, -1, 0][f % 8]; p.lean = 1; p.legA = [3, 2, 0, -3, -2, 0, 3, 2][f % 8]; p.liftA = [1, 0, 0, 1, 0, 0, 1, 0][f % 8]; p.legB = [-3, -2, 0, 3, 2, 0, -3, -2][f % 8]; p.liftB = [0, 0, 1, 0, 0, 1, 0, 0][f % 8]; p.armSwing = [2, 1, -1, -2, -1, 1, 2, 1][f % 8]; p.capeSway = [2, 2, 1, 1, 2, 2, 1, 1][f % 8]; p.wAngle = -30 + [4, 2, -2, -4, -2, 2, 4, 2][f % 8]; break;
      case 'jump': p.bob = -1 - f; p.legA = 1; p.liftA = 1; p.legB = -1; p.wAngle = -55; p.capeSway = 2; p.armUp = 1; break;
      case 'fall': p.bob = -1 + f; p.legA = -1; p.legB = 1; p.liftB = 1; p.wAngle = -65; p.capeSway = -2; p.armUp = 1; break;
      case 'attack': {
        const set = [{ a: -125, ox: -1, oy: -3 }, { a: -80, ox: 1, oy: -2 }, { a: 15, ox: 3, oy: 1 }, { a: 55, ox: 3, oy: 2 }, { a: -25, ox: 0, oy: 0 }];
        const s = set[Math.min(4, f)]; p.wAngle = s.a; p.wOffX = s.ox; p.wOffY = s.oy; p.lean = (f === 2 || f === 3) ? 1 : 0; p.legA = 1; p.legB = -1; p.capeSway = 1; break;
      }
      case 'q': {
        const set = [{ a: -115, ox: 0, oy: -2 }, { a: 25, ox: 2, oy: 1 }, { a: -100, ox: 0, oy: -2 }, { a: 40, ox: 3, oy: 1 }, { a: -90, ox: 0, oy: -1 }, { a: 55, ox: 3, oy: 2 }];
        const s = set[Math.min(5, f)]; p.wAngle = s.a; p.wOffX = s.ox; p.wOffY = s.oy; p.lean = f % 2; p.legA = 1; p.legB = -1; p.capeSway = 2; break;
      }
      case 'e': { const set = [-90, -30, 30, 90, 30, -30]; p.wAngle = set[Math.min(5, f)]; p.spin = [0.6, 0.9, 1, 0.9, 0.6, 0.85][Math.min(5, f)]; p.bob = -1; p.legA = 1; p.legB = -1; p.capeSway = 2; break; }
      case 'r': { p.lean = 2; p.wAngle = [10, 5, 0, 0, 5, 0][Math.min(5, f)]; p.wOffX = 2; p.wOffY = 0; p.legA = 2; p.legB = -2; p.capeSway = 3; break; }
      case 'f': p.shield = true; p.wAngle = -100 + f * 2; p.lean = -1; p.legA = 1; p.legB = -1; p.capeSway = [0, 1, 0, -1][f % 4]; break;
      case 'hurt': p.bob = [1, 1, 0][f % 3]; p.lean = -1; p.wAngle = -45; p.legA = -1; p.legB = 1; p.blink = true; break;
      case 'climb': p.legA = [1, -1, 1, -1][f % 4]; p.liftA = [1, 0, 1, 0][f % 4]; p.legB = [-1, 1, -1, 1][f % 4]; p.liftB = [0, 1, 0, 1][f % 4]; p.bob = [0, -1, 0, -1][f % 4]; p.armUp = 1; break;
      case 'sit': p.bob = 2; p.legA = 2; p.legB = 2; p.liftA = 0; p.liftB = 0; p.wAngle = 80; p.wOffX = 1; p.wOffY = 2; break;
      case 'dead': p.bob = 1 + f; p.lean = -1; p.blink = true; p.wAngle = 90; break;
    }
    return p;
  }

  function heroFrameRaw(anim, f, gear, look) {
    const [c, x] = mk(SP_W, SP_H);
    const p = pose(anim, f);
    const hc = AK.LOOK.hairColors[look.hairColor] || AK.LOOK.hairColors[2];
    const sk = AK.LOOK.skins[look.skin] || AK.LOOK.skins[1];
    const ec = AK.LOOK.eyeColors[look.eyeColor] || AK.LOOK.eyeColors[0];
    const oc = AK.LOOK.outfitColors[look.outfitColor] || AK.LOOK.outfitColors[0];
    const outfit = look.outfit | 0, hs = look.hair | 0, es = look.eyes | 0;
    const isOutfit = gear.top === 'outfit';
    const topC = isOutfit ? { main: oc.main, light: shade(oc.main, 0.24), dark: shade(oc.main, -0.26), trim: oc.trim, sleeve: shade(oc.main, -0.06) } : (GEAR_COL[gear.top] || GEAR_COL.top_cloth);
    const pantsC = gear.pants === 'pants_base' ? oc.dark : (GEAR_COL[gear.pants] || '#8a6a4a');
    const bootsC = gear.shoes === 'shoes_base' ? '#6e4c32' : (GEAR_COL[gear.shoes] || '#7a5232');
    const gloveC = gear.gloves === 'gloves_base' ? oc.trim : (GEAR_COL[gear.gloves] || '#e8d8b8');
    const capeC = gear.cape ? GEAR_COL[gear.cape] : null;

    const cx = AX + p.lean, up = p.bob;
    const headTop = 4 + up;           // 머리카락 맨 윗줄 (rows 4..)
    const headCy = 14 + up;           // 얼굴 한가운데
    const torY = 22 + up;             // 몸통 첫 줄 (rows 22..30)
    const legY = 31 + up;             // 바지 첫 줄 (31..33)
    const bootY = 34;                 // 부츠 첫 줄 (34..37, 바닥 38)
    const climb = anim === 'climb';

    // ---------- 망토 (뒤) ----------
    if (capeC && !climb) {
      const sw = p.capeSway;
      P(x, cx - 7, torY - 1, 14, 4, capeC);
      poly(x, [[cx - 8, torY + 2], [cx + 6, torY + 2], [cx + 5 + sw, 35 + up], [cx - 9 + sw, 35 + up]], shade(capeC, -0.18));
      P(x, cx - 7, torY, 13, 3, capeC);
      P(x, cx - 7, torY - 1, 4, 2, shade(capeC, 0.28));
      P(x, cx - 8 + sw, 33 + up, 12, 2, shade(capeC, -0.32));
    }

    // ---------- 다리 (아담한 3px) + 통통 부츠 4px ----------
    const laX = 14 + Math.round(p.legA * 0.6), lbX = 19 + Math.round(p.legB * 0.6);
    const laTop = Math.min(34, legY - p.liftA), lbTop = Math.min(34, legY - p.liftB);
    if (pantsC) {
      P(x, laX, laTop, 3, Math.max(1, 34 - laTop), pantsC); P(x, laX, laTop, 1, Math.max(1, 34 - laTop), shade(pantsC, 0.2));
      P(x, lbX, lbTop, 3, Math.max(1, 34 - lbTop), shade(pantsC, -0.12));
    }
    if (gear.pants === 'pants_iron') { P(x, laX, laTop + 1, 3, 1, '#dbe4f0'); P(x, lbX, lbTop + 1, 3, 1, '#c2ccda'); }
    const baX = 13 + Math.round(p.legA * 0.6), bbX = 19 + Math.round(p.legB * 0.6);
    const baY = Math.min(34, bootY - p.liftA), bbY = Math.min(34, bootY - p.liftB);
    P(x, bbX, bbY, 4, 4, shade(bootsC, -0.16)); P(x, bbX, bbY, 4, 1, shade(bootsC, 0.12)); P(x, bbX, bbY + 3, 4, 1, shade(bootsC, -0.4));
    P(x, baX, baY, 4, 4, bootsC); P(x, baX, baY, 4, 1, shade(bootsC, 0.3)); P(x, baX, baY + 3, 4, 1, shade(bootsC, -0.36)); P(x, baX + 4, baY + 2, 1, 2, shade(bootsC, 0.06));
    if (gear.shoes === 'shoes_wind') { P(x, baX + 1, baY + 1, 2, 1, '#d8fff4'); P(x, bbX + 1, bbY + 1, 2, 1, '#c0ece0'); }
    if (gear.shoes === 'shoes_leather') { P(x, baX, baY + 1, 4, 1, shade(bootsC, 0.22)); P(x, bbX, bbY + 1, 4, 1, shade(bootsC, 0.1)); }

    // ---------- 뒤팔 ----------
    const armY = torY + 1;
    if (!climb) {
      const bax = cx - 8, bay = armY + Math.round(p.armSwing * 0.5) - (p.armUp ? 2 : 0);
      P(x, bax, bay, 2, 4, shade(topC.sleeve, -0.16)); P(x, bax, bay + 4, 2, 2, shade(gloveC, -0.12));
    }

    // ---------- 몸통 (9행: torY..torY+8) ----------
    const tw = Math.max(6, Math.round(10 * (0.8 + 0.2 * Math.max(0.5, Math.min(1, p.spin || 1)))));
    const ttX = cx - Math.round(tw / 2);
    P(x, ttX + 1, torY, tw - 2, 1, topC.light);              // 둥근 어깨 + 윗면 하이라이트
    P(x, ttX, torY + 1, tw, 7, topC.main);
    P(x, ttX, torY + 1, 1, 7, topC.light);
    P(x, ttX + tw - 1, torY + 1, 1, 7, topC.dark);
    P(x, ttX + 1, torY + 8, tw - 2, 1, topC.dark);

    if (isOutfit) {
      if (outfit === 0) { // 여행자 튜닉: 사선 띠 + 주머니 + 벨트
        for (let i = 0; i < 7; i++) P(x, ttX + 1 + Math.min(tw - 3, Math.floor(i * (tw - 2) / 6)), torY + 1 + i, 2, 1, topC.trim);
        P(x, cx + 1, torY + 4, 3, 3, shade(topC.main, -0.3)); P(x, cx + 2, torY + 5, 1, 1, '#ffd75a');
        P(x, ttX, torY + 5, tw, 2, '#5c3a20'); P(x, cx - 1, torY + 5, 2, 2, '#f0c24a'); P(x, cx - 1, torY + 5, 1, 1, '#fff0b0');
      } else if (outfit === 1) { // 모험가 조끼: 트임 단추 + 양옆 패널
        P(x, cx - 1, torY + 1, 2, 7, topC.trim); P(x, ttX, torY + 1, 2, 7, shade(topC.main, -0.2)); P(x, ttX + tw - 2, torY + 1, 2, 7, shade(topC.main, -0.16));
        P(x, cx - 1, torY + 3, 2, 1, '#ffd75a'); P(x, cx - 1, torY + 6, 2, 1, '#ffd75a');
        P(x, cx - 3, torY + 1, 1, 2, topC.trim); P(x, cx + 2, torY + 1, 1, 2, topC.trim);
        P(x, ttX, torY + 7, tw, 1, '#5c3a20'); P(x, cx - 1, torY + 7, 2, 1, '#f0c24a');
      } else if (outfit === 2) { // 마을 로브: 아래 자락까지 (rows 30..35)
        P(x, ttX - 2, 29, tw + 4, 6, topC.main); P(x, ttX - 2, 29, 1, 6, topC.light); P(x, ttX + tw + 1, 29, 1, 6, topC.dark);
        P(x, ttX - 2, 34, tw + 4, 1, topC.trim); P(x, ttX - 2, 31, tw + 4, 1, topC.trim);
        P(x, cx - 1, torY + 1, 2, 5, topC.trim); P(x, cx - 1, torY, 2, 1, topC.light);
      } else if (outfit === 3) { // 레인저 재킷: 어깨 망토깃 + 스트랩
        P(x, ttX - 1, torY, tw + 2, 3, shade(topC.main, -0.22)); P(x, ttX - 1, torY + 2, tw + 2, 1, topC.trim);
        P(x, cx - 2, torY, 2, 2, topC.trim); P(x, cx + 1, torY, 2, 2, topC.trim);
        P(x, cx + 2, torY + 4, 2, 2, topC.trim); P(x, cx - 1, torY + 4, 1, 4, topC.trim);
        P(x, ttX, torY + 7, tw, 1, '#5c3a20'); P(x, cx - 1, torY + 7, 2, 1, '#f0c24a');
      } else if (outfit === 4) { // 전사 휘갑: 사선 교차 끈 + 금 휘장
        for (let i = 0; i < 6; i++) { P(x, ttX + 1 + i, torY + 2 + i, 1, 1, '#6e4a28'); P(x, ttX + tw - 2 - i, torY + 2 + i, 1, 1, '#6e4a28'); }
        P(x, cx - 1, torY + 4, 3, 3, '#ffd75a'); P(x, cx, torY + 5, 1, 1, '#fff2b0');
      } else if (outfit === 5) { // 학자 코트: 옷깃 + 단추 + 자락
        P(x, ttX, torY + 1, tw, 1, topC.trim); P(x, cx - 1, torY + 1, 2, 7, topC.trim);
        P(x, cx - 2, torY + 1, 2, 2, shade(topC.main, -0.36)); P(x, cx + 2, torY + 4, 1, 1, topC.trim); P(x, cx + 2, torY + 6, 1, 1, topC.trim);
        P(x, ttX - 2, 30, 2, 4, topC.main); P(x, ttX + tw, 30, 2, 4, shade(topC.main, -0.2));
      }
    } else if (gear.top === 'top_iron' || gear.top === 'top_guardian') {
      P(x, cx - 1, torY + 1, 2, 7, topC.trim); P(x, ttX, torY + 4, tw, 1, topC.trim);
      P(x, ttX, torY + 1, 4, 3, topC.light); P(x, ttX + tw - 4, torY + 1, 4, 3, topC.main);
      P(x, ttX + 1, torY + 2, 6, 1, 'rgba(255,255,255,.4)');
      if (gear.top === 'top_guardian') { P(x, cx - 3, torY + 4, 2, 2, '#ffe07a'); P(x, cx + 2, torY + 4, 2, 2, '#ffe07a'); }
      P(x, ttX, torY + 7, tw, 1, '#5c3a20'); P(x, cx - 1, torY + 7, 2, 1, '#f0c24a');
    } else if (gear.top === 'top_leather') {
      P(x, cx - 3, torY + 1, 1, 7, topC.trim); P(x, cx + 3, torY + 1, 1, 7, topC.trim); P(x, cx - 3, torY + 3, 7, 1, topC.trim);
      P(x, cx - 1, torY + 4, 3, 2, shade(topC.main, -0.2));
      P(x, ttX, torY + 7, tw, 1, '#5c3a20'); P(x, cx - 1, torY + 7, 2, 1, '#f0c24a');
    } else {
      P(x, cx - 3, torY + 1, 7, 1, topC.trim); P(x, cx - 1, torY + 4, 2, 1, topC.trim);
      P(x, ttX, torY + 5, tw, 2, '#5c3a20'); P(x, cx - 1, torY + 5, 2, 2, '#f0c24a'); P(x, cx - 1, torY + 5, 1, 1, '#fff0b0');
    }
    // 목걸이 (턱 밑)
    if (gear.necklace) { P(x, cx - 2, torY, 4, 1, gear.necklace === 'neck_silver' ? '#dfe7f4' : '#b07a3c'); P(x, cx - 1, torY + 1, 2, 1, gear.necklace === 'neck_silver' ? '#ffffff' : '#e0b060'); }

    // ---------- 머리 ----------
    if (climb) {
      // 뒤통수 (오르기)
      PE(x, cx, headCy, 8.4, 6.8, hc.main);
      P(x, cx - 5, headCy - 5, 4, 1, hc.light); P(x, cx + 3, headCy - 3, 4, 4, hc.dark);
      PE(x, cx, headTop + 5, 10.2, 6.4, hc.main); P(x, cx - 6, headTop + 2, 4, 1, hc.light);
      drawHairBack(x, cx, headTop, hs, hc);
    } else {
      drawHairBack(x, cx, headTop, hs, hc);
      drawFaceBase(x, cx, headCy, sk);
      const ey = headCy - 2; // rows 12..15
      drawEyes(x, cx, ey, ec, es, p.blink || anim === 'hurt');
      drawBrows(x, cx, ey, hc.dark, es);
      // 볼터치 (발그레)
      P(x, cx - 8, ey + 4, 2, 2, '#ffa39c'); P(x, cx - 8, ey + 4, 1, 1, '#ffc6bc');
      P(x, cx + 6, ey + 4, 2, 2, '#ffa39c'); P(x, cx + 7, ey + 4, 1, 1, '#ffc6bc');
      // 입
      if (anim === 'attack' || anim === 'q' || anim === 'e' || anim === 'r') { P(x, cx - 1, ey + 5, 2, 2, '#8a3a2e'); P(x, cx - 1, ey + 6, 1, 1, '#ff9a90'); }
      else if (p.blink) P(x, cx - 1, ey + 6, 2, 1, '#8a3a2e');
      else P(x, cx - 1, ey + 6, 2, 1, '#a05a44');
      // 앞머리 / 투구
      if (gear.helmet) drawHelmet(x, cx, headTop, gear.helmet); else drawHairFront(x, cx, headTop, hs, hc);
      // 헬멧 아래 작은 앞머리 (머리색 보이게)
      if (gear.helmet) { P(x, cx - 7, headTop + 8, 2, 1, hc.main); P(x, cx + 5, headTop + 8, 2, 1, hc.dark); }
    }

    // ---------- 방패 (방어 자세) ----------
    if (p.shield) {
      const sx = cx + 4, sy = torY - 2;
      P(x, sx + 1, sy, 8, 1, '#fff0c0'); P(x, sx, sy + 1, 10, 10, '#e0b84a'); P(x, sx + 1, sy + 11, 8, 1, '#a8802c');
      P(x, sx + 1, sy + 1, 8, 9, '#f4e0a0'); P(x, sx + 2, sy + 2, 6, 7, '#5f9ad8');
      P(x, sx + 3, sy + 3, 3, 2, '#9fd0f8'); P(x, sx + 4, sy + 2, 2, 7, '#f4e0a0'); P(x, sx + 2, sy + 4, 6, 1, '#f4e0a0');
      P(x, sx, sy + 1, 1, 10, shade('#e0b84a', 0.2));
    }

    // ---------- 검 + 앞팔 ----------
    if (!climb) {
      const hx = cx + 7 + p.wOffX, hy = torY + 6 + p.wOffY;
      const shx = cx + 5, shy = armY + (p.armUp ? -2 : 0);
      P(x, shx, shy, 2, 4, topC.sleeve); P(x, shx, shy, 1, 4, shade(topC.sleeve, 0.2));
      P(x, shx - 1, shy + 3, 4, 3, gloveC);
      if (gear.gloves === 'gloves_iron') P(x, shx - 1, shy + 3, 4, 1, '#e8f0fa');
      drawSword(x, gear.weapon, hx, hy, p.wAngle);
      // 손이 검 위에 오도록 한 번 더
      P(x, shx - 1, shy + 3, 4, 3, gloveC);
      if (gear.gloves === 'gloves_iron') P(x, shx - 1, shy + 3, 4, 1, '#e8f0fa');
      if (gear.ring) P(x, shx + 1, shy + 4, 1, 1, gear.ring === 'ring_ruby' ? '#e84a5a' : (gear.ring === 'ring_guard' ? '#5aa0e0' : '#e8a04a'));
    }

    return addOutline(c, OUT);
  }

  const heroCache = new Map();
  A.heroFrame = function (anim, f, gear, look) {
    look = look || (gear && gear.look) || AK.ART_LOOK || AK.DEFAULT_LOOK;
    gear = gear || A.defaultGear(look);
    const lk = [look.hair, look.hairColor, look.skin, look.eyes, look.eyeColor, look.outfit, look.outfitColor].join(',');
    const gk = [gear.weapon, gear.helmet, gear.top, gear.pants, gear.gloves, gear.shoes, gear.cape, gear.necklace, gear.ring].join(',');
    const key = 'h|' + anim + '|' + f + '|' + gk + '|' + lk;
    if (heroCache.has(key)) return heroCache.get(key);
    if (heroCache.size > 700) heroCache.clear();
    const c = heroFrameRaw(anim, f, gear, look);
    heroCache.set(key, c);
    return c;
  };

  // ============================================================
  //  NPC 8명 — 아기자기 2등신 · 저마다 다른 실루엣·복장·소품·색
  // ============================================================
  function npcBase(c, o) {
    // o: { bob, sk, hair, hs, top, pants, boots, glove, beard, short }
    const cx = AX + 0, up = o.bob || 0;
    const headTop = 4 + up, headCy = 14 + up;
    const torY = 22 + up, legY = 31 + up, bootY = 34;
    if (o.behind) o.behind(c, cx, up);
    // 다리 · 부츠
    const pc = o.pants, bc = o.boots;
    P(c, 14, legY, 3, 3, pc); P(c, 14, legY, 1, 3, shade(pc, 0.2));
    P(c, 19, legY, 3, 3, shade(pc, -0.14));
    P(c, 19, bootY, 4, 4, shade(bc, -0.16)); P(c, 19, bootY, 4, 1, shade(bc, 0.1)); P(c, 19, bootY + 3, 4, 1, shade(bc, -0.4));
    P(c, 13, bootY, 4, 4, bc); P(c, 13, bootY, 4, 1, shade(bc, 0.3)); P(c, 13, bootY + 3, 4, 1, shade(bc, -0.36)); P(c, 17, bootY + 2, 1, 2, shade(bc, 0.1));
    // 몸통 (9행)
    const tc = o.top;
    const tw = o.wide ? 12 : 10, tx = cx - Math.round(tw / 2);
    P(c, tx + 1, torY, tw - 2, 1, tc.light || shade(tc.main, 0.2));
    P(c, tx, torY + 1, tw, 7, tc.main);
    P(c, tx, torY + 1, 1, 7, tc.light || tc.main);
    P(c, tx + tw - 1, torY + 1, 1, 7, tc.dark);
    P(c, tx + 1, torY + 8, tw - 2, 1, tc.dark);
    if (o.torso) o.torso(c, cx, torY, tw, tx);
    // 뒤팔
    if (!o.noArmL) { P(c, tx - 2, torY + 1, 2, 4, shade(tc.sleeve || tc.main, -0.15)); P(c, tx - 2, torY + 5, 2, 2, o.sk.shade); }
    // 머리
    if (o.behindHead) o.behindHead(c, cx, headTop);
    drawHairBack(c, cx, headTop, o.hs, o.hair);
    drawFaceBase(c, cx, headCy, o.sk);
    const ey = headCy - 2;
    drawEyes(c, cx, ey, o.eyeC || { c1: '#4a3e3a', c2: '#7c6c64' }, o.es || 0, o.blink);
    if (o.brows !== false) drawBrows(c, cx, ey, o.hair.dark, o.es || 0);
    P(c, cx - 8, ey + 4, 2, 2, '#ffa39c'); P(c, cx - 8, ey + 4, 1, 1, '#ffc6bc');
    P(c, cx + 6, ey + 4, 2, 2, '#ffa39c'); P(c, cx + 7, ey + 4, 1, 1, '#ffc6bc');
    if (o.beard) {
      // 수염: 입 주변 ~ 턱 아래 (2등신 큰 턱에 맞춰 넉넉히)
      P(c, cx - 5, ey + 4, 10, 2, o.beard); P(c, cx - 4, ey + 6, 8, 2, o.beard); P(c, cx - 2, ey + 8, 4, 2, o.beard);
      P(c, cx - 5, ey + 4, 10, 1, o.beardL || o.beard);
      P(c, cx - 4, ey + 7, 3, 1, shade(o.beard, -0.14));
      P(c, cx - 1, ey + 6, 2, 1, '#8a3a2e');
    } else {
      P(c, cx - 1, ey + 6, 2, 1, o.mouth || '#a05a44');
    }
    if (o.face) o.face(c, cx, ey);
    if (o.helmet) o.helmet(c, cx, headTop); else drawHairFront(c, cx, headTop, o.hs, o.hair);
    if (o.head) o.head(c, cx, headTop);
    // 앞팔 + 소품
    if (o.front) o.front(c, cx, torY, tc);
    else { P(c, cx + 5, torY + 1, 2, 4, tc.sleeve || tc.main); P(c, cx + 4, torY + 5, 4, 3, o.glove || o.sk.base); }
    return addOutline(c, OUT);
  }

  const NPC_SPEC = {
    // 길드장 로웬 — 은발 · 푸른 코트 · 금 견장 · 허리 검
    rowen(c, f) {
      const bob = [0, 0, -1, 0][f % 4];
      const hair = { main: '#b8bcc8', light: '#e4e8f2', dark: '#7e8494' };
      const sk = { base: '#ffe0c4', shade: '#ecb894', light: '#fff2e2' };
      const top = { main: '#3f5c9a', light: '#5f80c2', dark: '#2c4376', trim: '#f0c24a', sleeve: '#e8e4d8' };
      return npcBase(c, {
        bob, sk, hair, hs: 2, top, pants: '#3a4870', boots: '#4a3a2a', glove: '#e8e4d8',
        torso(c2, cx, ty) {
          P(c2, cx - 5, ty + 1, 3, 2, '#f0c24a'); P(c2, cx + 2, ty + 1, 3, 2, '#d8a832');   // 금 견장
          P(c2, cx - 5, ty + 1, 3, 1, '#fff0a8'); P(c2, cx + 2, ty + 1, 3, 1, '#f0c24a');
          P(c2, cx - 1, ty + 2, 2, 4, '#f0c24a'); P(c2, cx - 1, ty + 3, 2, 1, '#fff2b0');   // 앞단추 줄
          P(c2, cx - 5, ty + 6, 10, 2, '#5c3a20'); P(c2, cx - 1, ty + 6, 2, 2, '#f0c24a');   // 벨트
        },
        behind(c2, cx, up) { // 허리 검집
          P(c2, cx - 9, 27 + up, 2, 8, '#c8a04a'); P(c2, cx - 9, 28 + up, 1, 6, '#e8d8a8'); P(c2, cx - 10, 26 + up, 4, 2, '#f0c24a');
        },
      });
    },
    // 안내인 소피 — 금발 포니테일 · 연둣빛 드레스 + 크림 앞치마 · 깃이 달린 모자
    sophie(c, f) {
      const bob = [0, -1, 0, 0][f % 4];
      const hair = { main: '#e8b04a', light: '#f8d688', dark: '#b07c28' };
      const sk = { base: '#ffe6d0', shade: '#f0b896', light: '#fff4e8' };
      const top = { main: '#5aa85a', light: '#7fc874', dark: '#3c7c40', trim: '#fff2d6', sleeve: '#fff2d6' };
      return npcBase(c, {
        bob, sk, hair, hs: 2, top, pants: '#f4e8cc', boots: '#7a5232', glove: '#f4e8cc', es: 2,
        eyeC: { c1: '#3a8a4c', c2: '#78cc84' },
        torso(c2, cx, ty) {
          P(c2, cx - 2, ty + 2, 4, 6, '#fff4dc'); P(c2, cx - 2, ty + 5, 4, 3, '#f2e4c0'); // 앞치마
          P(c2, cx - 5, ty + 1, 10, 1, '#fff4dc'); P(c2, cx - 1, ty + 1, 2, 1, '#7fc874');
          P(c2, cx - 5, ty + 5, 10, 1, '#3c7c40');
        },
        behind(c2, cx, up) { // 드레스 자락
          P(c2, cx - 7, 29, 14, 7, '#5aa85a'); P(c2, cx - 7, 29, 1, 7, '#7fc874'); P(c2, cx + 6, 29, 1, 7, '#3c7c40'); P(c2, cx - 7, 35, 14, 1, '#fff2d6');
          P(c2, cx - 6, 30, 4, 2, '#7fc874'); P(c2, cx + 2, 31, 3, 2, '#4a9450');
        },
        head(c2, cx, top2) { // 깃 모자
          P(c2, cx - 4, top2 - 2, 9, 1, '#5fae52'); P(c2, cx - 6, top2 - 1, 13, 1, '#6cb860'); P(c2, cx - 8, top2, 17, 1, '#4f9a4a');
          P(c2, cx - 9, top2 + 1, 19, 2, '#4f9a4a'); P(c2, cx - 7, top2 - 1, 4, 1, '#8fd87a');
          P(c2, cx + 5, top2 - 6, 2, 4, '#fff2cc'); P(c2, cx + 7, top2 - 8, 2, 3, '#ffe6a8');
          P(c2, cx - 1, top2 + 1, 3, 2, '#ffd75a');
        },
      });
    },
    // 대장장이 벤 — 넓은 어깨 · 갈색 수염 · 붉은 앞치마 · 망치
    ben(c, f) {
      const bob = [0, 0, -1, 0][f % 4];
      const hair = { main: '#6a4628', light: '#94683e', dark: '#442a16' };
      const sk = { base: '#f2c092', shade: '#d09668', light: '#fcdeb8' };
      const top = { main: '#8a5c3a', light: '#b07c52', dark: '#5e3a22', trim: '#c8a06a', sleeve: '#e8d8c0' };
      return npcBase(c, {
        bob, sk, hair, hs: 4, top, pants: '#5a4636', boots: '#3e2c1e', glove: '#8a5a32', wide: true, beard: '#7a5230', beardL: '#9c7046', es: 1,
        eyeC: { c1: '#4a3418', c2: '#8a6438' },
        torso(c2, cx, ty) {
          P(c2, cx - 4, ty + 2, 8, 6, '#b0553c'); P(c2, cx - 4, ty + 2, 8, 1, '#c86a4c'); P(c2, cx - 4, ty + 6, 8, 2, '#8a3e2c'); // 앞치마
          P(c2, cx - 4, ty + 1, 1, 2, '#b0553c'); P(c2, cx + 3, ty + 1, 1, 2, '#b0553c');
          P(c2, cx - 5, ty + 1, 2, 2, '#e8d8c0'); P(c2, cx + 4, ty + 1, 2, 2, '#d8c8b0');
        },
        front(c2, cx, ty) { // 망치
          P(c2, cx + 4, ty + 5, 4, 3, '#e8d8c0'); P(c2, cx + 7, ty - 2, 2, 8, '#8a5c34'); P(c2, cx + 5, ty - 5, 8, 4, '#9aa4b2'); P(c2, cx + 5, ty - 5, 8, 1, '#d0d8e2'); P(c2, cx + 5, ty - 2, 8, 1, '#6e7884');
        },
      });
    },
    // 약사 미아 — 보라 머리 · 안경 · 학자 로브 · 초록 물약
    mia(c, f) {
      const bob = [0, 0, -1, 0][f % 4];
      const hair = { main: '#8a5cc0', light: '#b88ce8', dark: '#5a3688' };
      const sk = { base: '#ffe6d0', shade: '#eeb896', light: '#fff4e8' };
      const top = { main: '#6a4f9a', light: '#8e72c0', dark: '#4a3470', trim: '#e0c25a', sleeve: '#e8dcc0' };
      return npcBase(c, {
        bob, sk, hair, hs: 5, top, pants: '#4a3470', boots: '#3a2a44', glove: '#e8dcc0', es: 2,
        eyeC: { c1: '#7a4ac4', c2: '#b48cf2' }, blink: f === 3,
        torso(c2, cx, ty) {
          P(c2, cx - 5, ty + 1, 10, 1, '#e0c25a'); P(c2, cx - 1, ty + 1, 2, 7, '#e0c25a'); P(c2, cx - 5, ty + 7, 10, 1, '#e0c25a');
          P(c2, cx - 4, ty + 2, 2, 2, '#8e72c0'); P(c2, cx + 2, ty + 2, 2, 2, '#5a3e8a');
        },
        behind(c2, cx, up) { // 로브 자락
          P(c2, cx - 7, 29, 14, 7, '#6a4f9a'); P(c2, cx - 7, 29, 1, 7, '#8e72c0'); P(c2, cx + 6, 29, 1, 7, '#4a3470'); P(c2, cx - 7, 35, 14, 1, '#e0c25a');
        },
        face(c2, cx, ey) { // 둥근 안경 (큰 눈 둘레에 금테)
          P(c2, cx - 7, ey - 1, 5, 1, '#f0c24a'); P(c2, cx - 7, ey + 4, 5, 1, '#f0c24a'); P(c2, cx - 7, ey, 1, 4, '#f0c24a'); P(c2, cx - 3, ey, 1, 4, '#f0c24a');
          P(c2, cx + 2, ey - 1, 5, 1, '#f0c24a'); P(c2, cx + 2, ey + 4, 5, 1, '#f0c24a'); P(c2, cx + 2, ey, 1, 4, '#f0c24a'); P(c2, cx + 6, ey, 1, 4, '#f0c24a');
          P(c2, cx - 2, ey + 1, 4, 1, '#f0c24a');
          P(c2, cx - 7, ey - 1, 2, 1, '#fff2b0');
        },
        head(c2, cx, top2) { // 학자 모자
          P(c2, cx - 9, top2 + 1, 19, 2, '#4a3470'); P(c2, cx - 9, top2 + 1, 19, 1, '#7e62b0');
          P(c2, cx - 5, top2 - 3, 11, 4, '#6a4f9a'); P(c2, cx - 3, top2 - 5, 7, 2, '#7e62b0'); P(c2, cx - 5, top2 - 3, 4, 1, '#b88ce8');
          P(c2, cx - 1, top2 + 1, 2, 1, '#e0c25a'); P(c2, cx + 8, top2 + 2, 2, 4, '#e0c25a');
        },
        front(c2, cx, ty) { // 초록 물약 플라스크
          P(c2, cx + 4, ty + 5, 3, 3, '#e8dcc0'); P(c2, cx + 6, ty + 2, 3, 4, '#8a5a34'); P(c2, cx + 5, ty + 3, 5, 5, '#5ac07a'); P(c2, cx + 6, ty + 4, 1, 2, '#c8f8d8'); P(c2, cx + 5, ty + 3, 5, 1, '#a8e8b8');
        },
      });
    },
    // 촌장 아멜 — 흰 머리·긴 흰 수염 · 금장 크림 로브 · 지팡이
    amel(c, f) {
      const bob = [0, 0, -1, 0][f % 4];
      const hair = { main: '#f0ece2', light: '#ffffff', dark: '#c8c2b4' };
      const sk = { base: '#ffe0c4', shade: '#e8b490', light: '#fff0e0' };
      const top = { main: '#f4ecd8', light: '#fffaf0', dark: '#d4c6a4', trim: '#e0b850', sleeve: '#f4ecd8' };
      return npcBase(c, {
        bob, sk, hair, hs: 1, top, pants: '#d4c6a4', boots: '#7a5a3a', glove: sk.base, beard: '#f4f0e6', beardL: '#ffffff', es: 3,
        eyeC: { c1: '#5a4a3a', c2: '#9a8064' },
        torso(c2, cx, ty) {
          P(c2, cx - 1, ty + 1, 2, 7, '#e0b850'); P(c2, cx - 5, ty + 6, 10, 1, '#e0b850'); P(c2, cx - 5, ty + 1, 10, 1, '#e0b850');
          P(c2, cx - 4, ty + 2, 2, 2, '#fffaf0'); P(c2, cx - 2, ty + 4, 1, 1, '#c89a3a');
        },
        behind(c2, cx, up) { // 긴 로브 자락
          P(c2, cx - 7, 29, 14, 7, '#f4ecd8'); P(c2, cx - 7, 29, 1, 7, '#d4c6a4'); P(c2, cx + 6, 29, 1, 7, '#c2b28e'); P(c2, cx - 7, 35, 14, 1, '#e0b850');
        },
        front(c2, cx, ty) { // 지팡이 + 금 장식
          P(c2, cx + 5, ty + 4, 3, 3, '#ffe0c4'); P(c2, cx + 8, 15 + bob, 2, 22, '#96683c'); P(c2, cx + 8, 15 + bob, 1, 22, '#b98a58');
          P(c2, cx + 7, 11 + bob, 4, 4, '#ffd45a'); P(c2, cx + 8, 12 + bob, 2, 2, '#fff6c8'); P(c2, cx + 7, 11 + bob, 4, 1, '#fff0a0'); P(c2, cx + 6, 12 + bob, 1, 2, '#ffd45a');
        },
      });
    },
    // 방어구 상인 리아 — 주황 양갈래 · 빨간 두건 · 가죽 앞치마 · 원형 방패
    ria(c, f) {
      const bob = [0, -1, 0, 0][f % 4];
      const hair = { main: '#e8823c', light: '#f8ac62', dark: '#b85c22' };
      const sk = { base: '#ffe4cc', shade: '#f0b896', light: '#fff4e8' };
      const top = { main: '#fff2dc', light: '#fffaf0', dark: '#e0c8a0', trim: '#c8483a', sleeve: '#fff2dc' };
      return npcBase(c, {
        bob, sk, hair, hs: 3, top, pants: '#8a5a34', boots: '#573a26', glove: sk.base, es: 2,
        eyeC: { c1: '#a85a20', c2: '#f0a850' },
        torso(c2, cx, ty) {
          P(c2, cx - 4, ty + 2, 8, 6, '#a8703c'); P(c2, cx - 4, ty + 2, 8, 1, '#c48a52'); P(c2, cx - 4, ty + 6, 8, 2, '#7e5230'); // 가죽 앞치마
          P(c2, cx - 1, ty + 5, 3, 2, '#6e4628'); P(c2, cx, ty + 5, 1, 1, '#f0c24a');
          P(c2, cx - 4, ty + 1, 1, 2, '#c8483a'); P(c2, cx + 3, ty + 1, 1, 2, '#c8483a');
        },
        head(c2, cx, top2) { // 빨간 두건
          P(c2, cx - 9, top2 + 1, 19, 2, '#d0503c'); P(c2, cx - 9, top2 + 1, 19, 1, '#f07a62');
          P(c2, cx + 7, top2 + 2, 4, 3, '#b8382a'); P(c2, cx + 10, top2 + 1, 2, 2, '#d0503c');
          P(c2, cx - 2, top2 + 1, 4, 2, '#ffe0a0');
        },
        front(c2, cx, ty) { // 원형 방패
          PE(c2, cx + 8, ty + 5, 6.2, 6.2, '#8e9cb0'); PE(c2, cx + 8, ty + 5, 4.8, 4.8, '#c4cedc'); PE(c2, cx + 8, ty + 5, 2.2, 2.2, '#f0c24a');
          P(c2, cx + 6, ty + 2, 2, 1, '#eef4fc'); P(c2, cx + 4, ty + 4, 2, 2, '#eef4fc'); P(c2, cx + 5, ty + 1, 2, 2, '#fff2dc');
        },
      });
    },
    // 숲 안내인 토토 — 작은 체구 · 버섯 갓 모자 · 배낭 · 나무 지팡이
    toto(c, f) {
      const bob = [0, 0, -1, 0][f % 4];
      const hair = { main: '#6a4a2c', light: '#9a7046', dark: '#4a3220' };
      const sk = { base: '#ffe6d0', shade: '#efb998', light: '#fff5ea' };
      const top = { main: '#5c9e54', light: '#84c478', dark: '#3f7a44', trim: '#f0d090', sleeve: '#84c478' };
      return npcBase(c, {
        bob, sk, hair, hs: 1, top, pants: '#4c7a48', boots: '#5e3c22', glove: sk.base, es: 2,
        eyeC: { c1: '#5a3a20', c2: '#a87840' },
        behind(c2, cx, up) { // 배낭
          P(c2, cx - 11, 23 + up, 6, 9, '#8a6238'); P(c2, cx - 11, 23 + up, 6, 1, '#b08a58'); P(c2, cx - 11, 28 + up, 6, 1, '#644424');
          P(c2, cx - 10, 24 + up, 4, 4, '#a67c4a'); P(c2, cx - 11, 30 + up, 5, 1, '#84b074');
        },
        torso(c2, cx, ty) {
          P(c2, cx - 4, ty + 1, 1, 7, '#8a6238'); P(c2, cx + 3, ty + 1, 1, 7, '#8a6238'); P(c2, cx - 5, ty + 5, 10, 2, '#6a4424'); P(c2, cx - 1, ty + 5, 2, 2, '#ffd75a');
        },
        head(c2, cx, top2) { // 버섯 갓
          PE(c2, cx, top2 + 2.5, 11.5, 6.2, '#bf4e26'); PE(c2, cx, top2 + 1.5, 11.2, 5.6, '#e8703c');
          P(c2, cx - 7, top2 - 2, 4, 1, '#ff9a62'); P(c2, cx - 2, top2 - 4, 5, 1, '#ff9a62');
          P(c2, cx - 6, top2 + 2, 3, 2, '#fff4e0'); P(c2, cx + 3, top2 - 1, 3, 2, '#fff4e0'); P(c2, cx, top2 + 3, 2, 2, '#fff4e0');
          P(c2, cx - 6, top2 + 2, 1, 1, '#ffe0c0'); P(c2, cx + 3, top2 - 1, 1, 1, '#ffe0c0');
          P(c2, cx - 11, top2 + 6, 23, 1, '#f8e8c8'); P(c2, cx - 11, top2 + 7, 23, 1, '#c89a6a');
        },
        front(c2, cx, ty) { // 나무 지팡이 + 잎
          P(c2, cx + 5, ty + 4, 3, 3, '#ffe6d0'); P(c2, cx + 8, 14 + bob, 2, 23, '#96683c'); P(c2, cx + 8, 14 + bob, 1, 23, '#c89a66');
          P(c2, cx + 8, 11 + bob, 4, 3, '#7cc46e'); P(c2, cx + 10, 10 + bob, 2, 1, '#a8e08a'); P(c2, cx + 9, 12 + bob, 1, 1, '#c8f0a8');
        },
      });
    },
    // 탐험가 빈 — 초록 망토 · 주황 스카프 · 고글 · 랜턴 · 등에 창
    bin(c, f) {
      const bob = [0, -1, 0, 0][f % 4], sw = [0, 0, 1, 0][f % 4];
      const hair = { main: '#43503f', light: '#687a5e', dark: '#2f3a2c' };
      const sk = { base: '#f4caa4', shade: '#d8a680', light: '#ffe0c4' };
      const top = { main: '#425c40', light: '#5c8058', dark: '#2c4230', trim: '#f09a62', sleeve: '#4f6c4a' };
      return npcBase(c, {
        bob, sk, hair, hs: 0, top, pants: '#3d3e4a', boots: '#48301e', glove: sk.base, es: 1,
        eyeC: { c1: '#3f6a4a', c2: '#86c07c' },
        behind(c2, cx, up) { // 망토 + 등에 창
          poly(c2, [[cx - 7, 22 + up], [cx + 6, 22 + up], [cx + 8 + sw, 35], [cx - 6 + sw, 35]], '#425c40');
          P(c2, cx - 7, 22 + up, 13, 3, '#5c8058'); P(c2, cx - 6 + sw, 33, 14, 2, '#2c4230');
          line(c2, cx - 5, 33 + up, cx + 8, 3 + up, '#8a6238', 2); line(c2, cx + 6, 5 + up, cx + 9, 3 + up, '#c8d4e4', 2); P(c2, cx + 5, 4 + up, 3, 2, '#eef4ff');
        },
        torso(c2, cx, ty) {
          P(c2, cx - 5, ty + 1, 10, 2, '#f09a62'); P(c2, cx - 5, ty + 1, 10, 1, '#f8b47c'); P(c2, cx + 3, ty + 2, 3, 2, '#d4783e'); // 스카프
          P(c2, cx - 1, ty + 3, 2, 1, '#d4783e'); P(c2, cx - 5, ty + 3, 10, 1, '#5c8058');
        },
        head(c2, cx, top2) { // 고글 (이마 위, 머리카락에 얹음)
          P(c2, cx - 6, top2 + 1, 5, 3, '#8a6238'); P(c2, cx + 2, top2 + 1, 5, 3, '#7a5630');
          P(c2, cx - 5, top2 + 2, 3, 2, '#bfe6fa'); P(c2, cx + 3, top2 + 2, 3, 2, '#bfe6fa');
          P(c2, cx - 5, top2 + 2, 1, 1, '#ffffff'); P(c2, cx + 3, top2 + 2, 1, 1, '#ffffff'); P(c2, cx - 1, top2 + 2, 3, 1, '#6a4a2a');
        },
        front(c2, cx, ty) { // 랜턴
          P(c2, cx + 4, ty + 4, 3, 3, '#f4caa4'); P(c2, cx + 5, ty + 6, 1, 3, '#6e6252');
          P(c2, cx + 3, ty + 8, 6, 7, '#6e6252'); P(c2, cx + 4, ty + 9, 4, 5, '#ffe490'); P(c2, cx + 5, ty + 10, 2, 3, '#fffbe0'); P(c2, cx + 3, ty + 8, 6, 1, '#8a7c68');
        },
      });
    },
  };

  const npcCache = new Map();
  A.npcFrame = function (lookId, f) {
    const fr = ((f | 0) % 4 + 4) % 4;
    const key = 'n|' + lookId + '|' + fr;
    if (npcCache.has(key)) return npcCache.get(key);
    const fn = NPC_SPEC[lookId] || NPC_SPEC.sophie;
    const [cv0, x] = mk(SP_W, SP_H);
    const c = fn(x, fr) || cv0;
    if (npcCache.size > 200) npcCache.clear();
    npcCache.set(key, c);
    return c;
  };
  // NPC 시트용 — 정수 4배 확대
  A.npcBig = function (lookId, f) {
    const fr = A.npcFrame(lookId, f);
    const [c, x] = mk(SP_W * 4, SP_H * 4);
    x.imageSmoothingEnabled = false; x.drawImage(fr, 0, 0, SP_W, SP_H, 0, 0, SP_W * 4, SP_H * 4);
    return c;
  };

  // ------------------------------------------------------------
  //  초상화 — 2등신 큰 머리 부분을 정수 배율로 확대 (20×20 → zoom 배)
  // ------------------------------------------------------------
  A.portrait = function (lookId, zoom) {
    zoom = zoom || 3;
    const gbk = lookId === 'hero' ? [AK.ART_GEAR ? Object.values(AK.ART_GEAR).join(',') : '', JSON.stringify(AK.ART_LOOK || {})].join('|') : '';
    const key = 'pt|' + lookId + '|' + zoom + '|' + gbk;
    if (heroCache.has(key)) return heroCache.get(key);
    const SRC = 20;                    // 20×20 버퍼px 크롭 (머리 + 턱 밑 한 줄)
    const Z = zoom * SRC;
    const [c, x] = mk(Z, Z);
    x.imageSmoothingEnabled = false;
    // 배경 판 (파스텔 + 픽셀 테두리 + 아래 셰이드)
    P(x, 0, 0, Z, Z, '#f6e6c4'); P(x, 0, 0, Z, zoom, '#fbf2dc'); P(x, 0, Z - zoom, Z, zoom, '#e2cfa4');
    P(x, 0, 0, zoom, Z, '#fbf2dc'); P(x, Z - zoom, 0, zoom, Z, '#dcc79a');
    P(x, zoom, Z - zoom * 3, Z - zoom * 2, zoom, '#efdcb4');
    let fr;
    if (lookId === 'hero') fr = A.heroFrame('idle', 0, AK.ART_GEAR || A.defaultGear(AK.ART_LOOK), AK.ART_LOOK);
    else if (lookId === 'morgan') fr = null;
    else fr = A.npcFrame(lookId, 0);
    if (fr) x.drawImage(fr, AX - 10, 4, SRC, SRC, 0, 0, Z, Z);
    heroCache.set(key, c);
    return c;
  };

  // ============================================================
  //  v2.3 몬스터 7종 — 발 중심 원점, 버퍼 픽셀 · 아기자기 3단 셰이딩 · 반짝이 눈 · 볼터치
  // ============================================================
  function monSlime(c, t, o) {
    const hop = o.state === 'move' ? Math.max(0, Math.sin(o.animT * 7)) : Math.max(0, Math.sin(t / 500)) * 0.4;
    const lift = Math.round(hop * 4);
    const sq = hop > 0.55 ? 1 : 0;
    const w = 10.5 + sq, h = 8.2 - sq * 0.6;
    // 그림자
    P(c, -10 + sq, -1, 20 - sq * 2, 2, 'rgba(30,20,10,.25)'); P(c, -7 + sq, 0, 14 - sq * 2, 1, 'rgba(30,20,10,.16)');
    const by = -2 - lift;                       // 몸 바닥
    // 3단 셰이딩 돔: 아래 그늘 → 본색 → 윗면 밝음 → 하이라이트
    PE(c, 0, by - h + 2, w, h + 0.8, '#3a8a42');
    PE(c, 0, by - h + 1.2, w, h, '#58c050');
    PE(c, -0.8, by - h + 0.4, w - 1.6, h - 1.4, '#86e070');
    PE(c, -2.6, by - h - 0.6, w - 4.6, h - 3.6, '#b6f496');
    P(c, -6, by - h * 2 + 1, 4, 2, '#e4ffcc'); P(c, -5, by - h * 2, 3, 1, '#ffffff');
    P(c, 5, by - h - 1, 2, 1, '#c8f8b0');
    // 풀잎 새싹 (줄기 + 잎 2장)
    P(c, -1, by - h * 2 - 2, 2, 4, '#3f8a3e');
    P(c, -6, by - h * 2 - 5, 5, 3, '#6fcc5e'); P(c, -6, by - h * 2 - 5, 3, 1, '#a8f08a'); P(c, -6, by - h * 2 - 3, 5, 1, '#4ea84c');
    P(c, 1, by - h * 2 - 6, 5, 3, '#7fd86a'); P(c, 1, by - h * 2 - 6, 3, 1, '#c0f8a4'); P(c, 1, by - h * 2 - 4, 5, 1, '#58b24a');
    P(c, 5, by - h * 2 - 4, 2, 2, '#3f8a3e');
    // 얼굴 — 큰 반짝이 눈 3×4 두 개 (동그란 검은 눈 + 흰 광택)
    const ey = by - Math.round(h * 1.5) - 1;
    for (const ex of [-6, 2]) {
      P(c, ex + 1, ey, 2, 1, '#173417');
      P(c, ex, ey + 1, 3, 2, '#173417');
      P(c, ex + 1, ey + 3, 2, 1, '#173417');
      P(c, ex, ey + 1, 1, 1, '#ffffff');
      P(c, ex + 2, ey + 2, 1, 1, '#3f8a42');
    }
    // 볼터치 · 웃는 입(ω)
    P(c, -9, ey + 3, 2, 1, '#ffb0a4'); P(c, 7, ey + 3, 2, 1, '#ffb0a4');
    P(c, -1, ey + 4, 3, 1, '#245a22'); P(c, -2, ey + 3, 1, 1, '#245a22'); P(c, 2, ey + 3, 1, 1, '#245a22');
    P(c, 0, ey + 5, 1, 1, '#7fd07a');
  }
  function monSnail(c, t, o) {
    const st = o.state === 'attack' ? 2 : Math.round(Math.sin(t / 700)) > 0 ? 1 : 0;
    P(c, -12, -1, 25, 2, 'rgba(30,20,10,.25)'); P(c, -10, 0, 20, 1, 'rgba(30,20,10,.16)');
    // 몸통 (기어가는 발) — 3단
    PE(c, -5 + st, -4.5, 10.5, 4.2, '#c8a066');
    PE(c, -5 + st, -5.4, 10, 3.6, '#f0d8a2');
    PE(c, -8 + st, -6.6, 5, 1.6, '#fff0cc');
    P(c, -14 + st, -5, 4, 2, '#fff0cc'); P(c, -14 + st, -3, 4, 1, '#d8b87c');
    // 더듬이 (2개) + 큰 눈
    P(c, -13 + st, -14, 2, 9, '#e0c088'); P(c, -13 + st, -14, 1, 9, '#f6e2b0');
    P(c, -6 + st, -16, 2, 11, '#e0c088'); P(c, -6 + st, -16, 1, 11, '#f6e2b0');
    for (const [ex, eyy] of [[-15 + st, -19], [-8 + st, -21]]) {
      // 동그란 반짝이 눈 4×4
      P(c, ex + 1, eyy, 2, 1, '#3a2a1e'); P(c, ex, eyy + 1, 4, 2, '#3a2a1e'); P(c, ex + 1, eyy + 3, 2, 1, '#3a2a1e');
      P(c, ex + 1, eyy + 1, 1, 1, '#ffffff'); P(c, ex + 2, eyy + 2, 1, 1, '#a86a3a');
    }
    // 볼터치 · 입
    P(c, -11 + st, -8, 2, 1, '#ffb0a4'); P(c, -3 + st, -8, 2, 1, '#ffb0a4');
    P(c, -8 + st, -7, 3, 1, '#a05a44'); P(c, -9 + st, -8, 1, 1, '#a05a44'); P(c, -5 + st, -8, 1, 1, '#a05a44');
    // 껍질 (나선 3단 + 광택)
    PE(c, 4, -11, 9.8, 9.8, '#a8481e');
    PE(c, 4, -11.6, 9.2, 9.2, '#f08a3e');
    PE(c, 2.6, -12.8, 6.2, 5.4, '#ffc070');
    P(c, -1, -16, 3, 2, '#ffe4b0'); P(c, 0, -17, 2, 1, '#fff6d8');
    // 나선 줄 (짙은 주황 2px)
    P(c, 0, -10, 4, 2, '#b0501e'); P(c, 4, -13, 4, 2, '#b0501e'); P(c, 7, -10, 3, 3, '#b0501e');
    P(c, 5, -8, 4, 2, '#c2602a'); P(c, 4, -5, 3, 2, '#8e3a16');
    P(c, 1, -8, 2, 2, '#ffd28c'); P(c, 8, -14, 2, 2, '#ffe0a8');
  }
  function monMushroom(c, t, o) {
    const bob = Math.round(Math.sin(t / 480));
    const shoot = o.state === 'attack' ? 1 : 0;
    P(c, -11, -1, 22, 2, 'rgba(30,20,10,.25)'); P(c, -8, 0, 16, 1, 'rgba(30,20,10,.16)');
    // 줄기 (3단)
    P(c, -5, -15 + bob, 10, 14, '#d8c096'); P(c, -5, -15 + bob, 3, 14, '#f6e6c4'); P(c, -5, -15 + bob, 10, 1, '#fff4dc'); P(c, 3, -15 + bob, 2, 14, '#c0a67c');
    // 발밑 잔디 한 줌
    P(c, -8, -2, 3, 2, '#5fae52'); P(c, 6, -2, 3, 2, '#4f9e48'); P(c, -10, -3, 1, 2, '#6fc060');
    // 얼굴 — 큰 반짝이 눈 + 볼터치 + 입
    const ey = -10 + bob;
    for (const ex of [-5, 2]) {
      P(c, ex + 1, ey, 1, 1, '#2a1a12'); P(c, ex, ey + 1, 3, 3, '#2a1a12');
      P(c, ex + (ex < 0 ? 0 : 2), ey + 1, 1, 1, '#ffffff');
      P(c, ex + 1, ey + 2, 1, 1, '#8a5a3a');
      P(c, ex, ey + 4, 3, 1, '#2a1a12');
    }
    P(c, -8, ey + 3, 2, 1, '#ffb0a4'); P(c, 6, ey + 3, 2, 1, '#ffb0a4');
    P(c, -1, ey + 4, 2, 1, '#7a3226');
    // 갓 (3단 + 점박이 + 밑단)
    const cy = -15 + bob - (shoot ? 1 : 0);
    PE(c, 0, cy - 3, 12.5, 8.2, '#9c3428');
    PE(c, 0, cy - 4, 12, 7.8, '#e8563e');
    PE(c, -1, cy - 4.6, 9, 5, '#ff7a5c');
    P(c, -8, cy - 9, 5, 2, '#ffa888'); P(c, -5, cy - 10, 3, 1, '#ffc0a0');
    // 갓 밑단
    P(c, -10, cy + 3, 20, 2, '#c23a2c'); P(c, -9, cy + 3, 18, 1, '#f8e6c4'); P(c, -10, cy + 5, 20, 1, '#8e3024');
    // 점박이 (하이라이트 포함)
    P(c, -8, cy - 4, 4, 3, '#fff6e6'); P(c, -7, cy - 4, 2, 1, '#ffffff');
    P(c, 1, cy - 8, 5, 3, '#fff6e6'); P(c, 2, cy - 8, 2, 1, '#ffffff');
    P(c, 7, cy - 2, 3, 3, '#fff6e6'); P(c, -2, cy, 3, 2, '#fff6e6'); P(c, 5, cy - 5, 2, 2, '#fff6e6');
  }
  function monWolf(c, t, o) {
    const run = o.state === 'move' || o.state === 'charge';
    const ph = run ? o.animT * 16 : t / 300;
    const bob = run ? Math.round(Math.sin(ph) * 1.2) : 0;
    const lunge = o.state === 'attack' ? 3 : 0;
    P(c, -13, -1, 28, 2, 'rgba(30,20,10,.25)'); P(c, -10, 0, 22, 1, 'rgba(30,20,10,.16)');
    // 꼬리 (3단 + 흰 끝)
    poly(c, [[-11, -12 + bob], [-19, -19 + bob], [-18, -24 + bob], [-13, -20 + bob], [-9, -14 + bob]], '#5c7190');
    poly(c, [[-11, -12 + bob], [-17, -18 + bob], [-16, -22 + bob], [-12, -19 + bob], [-9, -14 + bob]], '#7d92b2');
    P(c, -18, -24 + bob, 3, 2, '#f0f4fc'); P(c, -17, -25 + bob, 2, 1, '#ffffff');
    // 다리 4개
    const lo = run ? [Math.round(Math.sin(ph) * 2), Math.round(Math.sin(ph + 3.14) * 2), Math.round(Math.sin(ph + 3.14) * 2), Math.round(Math.sin(ph) * 2)] : [0, 0, 0, 0];
    P(c, -10 + lo[0], -7 + bob, 3, 7, '#5c7190'); P(c, -10 + lo[0], -2, 5, 2, '#3f4b60');
    P(c, 6 + lo[3], -7 + bob, 3, 7, '#7d92b2'); P(c, 6 + lo[3], -2, 5, 2, '#3f4b60');
    P(c, -3 + lo[1], -7 + bob, 3, 7, '#7d92b2'); P(c, -3 + lo[1], -2, 3, 2, '#4a566c');
    // 몸통 (3단)
    PE(c, 0, -12 + bob, 12.5, 7.4, '#52678a');
    PE(c, 0, -13 + bob, 11.8, 6.8, '#7d92b2');
    P(c, -8, -16 + bob, 8, 2, '#a4b8d8');
    P(c, -5, -9.5 + bob, 11, 3.4, '#e8f0fc'); P(c, -4, -9.5 + bob, 6, 1, '#ffffff');
    P(c, 2, -9 + bob, 4, 1, '#c8d6ec');
    // 머리
    const hx = 10 + lunge, hy = -16 + bob;
    // 귀 2개 (분홍 속)
    poly(c, [[hx - 5, hy - 5], [hx - 6, hy - 13], [hx, hy - 6]], '#6f84a4');
    poly(c, [[hx - 4, hy - 6], [hx - 4.5, hy - 11], [hx - 1, hy - 7]], '#f4a8b4');
    poly(c, [[hx + 2, hy - 5], [hx + 5, hy - 13], [hx + 8, hy - 4]], '#8196b6');
    poly(c, [[hx + 3, hy - 6], [hx + 5, hy - 11], [hx + 6, hy - 6]], '#f4a8b4');
    // 얼굴 (둥근 2등신 머리)
    PE(c, hx + 1, hy, 7.6, 7.0, '#5c7190');
    PE(c, hx + 1, hy - 0.6, 7.0, 6.4, '#8196b6');
    P(c, hx - 1, hy - 5, 5, 2, '#a4b8d8');
    P(c, hx - 4, hy - 3, 3, 1, '#c8d6ec');
    // 주둥이 (흰 털) + 코 + 입
    P(c, hx + 4, hy + 1, 6, 4, '#dbe6f6'); P(c, hx + 4, hy + 1, 6, 1, '#ffffff'); P(c, hx + 4, hy + 4, 6, 1, '#b4c2da');
    P(c, hx + 9, hy + 2, 2, 2, '#2f3440'); P(c, hx + 10, hy + 2, 1, 1, '#8a94a8');
    P(c, hx + 4, hy + 5, 4, 1, '#3a3340');
    P(c, hx + 5, hy + 5, 1, 2, '#ffffff'); P(c, hx + 7, hy + 5, 1, 2, '#ffffff');
    // 눈 (평소 파랑 반짝 / 공격·예고 붉게)
    const angry = o.state === 'attack' || o.state === 'windup';
    const ec1 = angry ? '#d84a32' : '#2f4a9a', ec2 = angry ? '#ff9a6a' : '#7fb0ff';
    P(c, hx - 2, hy - 3, 4, 1, '#3a4a66');
    P(c, hx - 2, hy - 2, 4, 3, ec1); P(c, hx - 1, hy - 2, 2, 1, ec2);
    P(c, hx - 2, hy - 2, 1, 1, '#ffffff'); P(c, hx - 1, hy, 1, 1, '#1a2438');
    P(c, hx - 3, hy - 4, 5, 1, '#3a4a66');
    P(c, hx - 6, hy + 1, 2, 1, '#ffb0c0');
  }
  function monHedgehog(c, t, o) {
    const rolling = o.state === 'move' || o.state === 'attack';
    P(c, -11, -1, 22, 2, 'rgba(30,20,10,.25)');
    if (rolling) {
      const ang = (o.animT || t / 1000) * 14;
      PE(c, 0, -8, 8.2, 8.2, '#7a4a26');
      PE(c, 0, -8.4, 7.4, 7.4, '#b67c44');
      PE(c, -1.4, -9.6, 4.4, 4, '#dcaa70');
      for (let i = 0; i < 8; i++) {
        const a = ang + i * Math.PI / 4;
        const tipL = i % 2 === 0;
        poly(c, [[Math.cos(a) * 5.5 + Math.cos(a + 1.57) * 2, -8 + Math.sin(a) * 5.5 + Math.sin(a + 1.57) * 2], [Math.cos(a) * 10.8, -8 + Math.sin(a) * 10.8], [Math.cos(a) * 5.5 - Math.cos(a + 1.57) * 2, -8 + Math.sin(a) * 5.5 - Math.sin(a + 1.57) * 2]], i % 2 ? '#8e5a2c' : '#c88e52');
        if (tipL) P(c, Math.cos(a) * 10.6 - 1, -8 + Math.sin(a) * 10.6 - 1, 2, 2, '#ffe0b0');
      }
      P(c, -3, -12, 3, 2, '#ffe4b8');
      // 구르는 속도선
      P(c, -13, -9, 3, 1, 'rgba(255,240,200,.7)'); P(c, 10, -6, 3, 1, 'rgba(255,240,200,.7)');
    } else {
      // 등가시 3겹 (밝은 끝)
      for (let i = 0; i < 6; i++) { const sx = -10 + i * 3.2; const hh = 7 + (i % 2) * 2; poly(c, [[sx, -12], [sx + 1.6, -12 - hh], [sx + 3.2, -12]], i % 2 ? '#8a5a2c' : '#b67c44'); P(c, sx + 1, -12 - hh, 2, 2, '#ffe2b4'); }
      PE(c, -3, -9, 9.6, 7.0, '#6e4222'); PE(c, -3, -9.6, 9.0, 6.4, '#b67c44'); PE(c, -5, -11.4, 5, 3, '#dcaa70');
      P(c, -8, -13, 4, 2, '#ffd8a8');
      // 얼굴 (크림)
      PE(c, 6, -8.6, 5.8, 5.8, '#e8c898'); PE(c, 6, -9.2, 5.2, 5.2, '#fff0d4');
      P(c, 3, -12, 5, 2, '#fff8e8');
      // 큰 눈 + 반짝 + 코 + 미소 + 볼터치
      P(c, 4, -10, 3, 1, '#33241a'); P(c, 4, -9, 3, 3, '#33241a'); P(c, 4, -9, 1, 1, '#ffffff'); P(c, 5, -8, 1, 1, '#c89a6a');
      P(c, 9, -8, 2, 2, '#3a2a1e'); P(c, 9, -8, 1, 1, '#ff9a9a');
      P(c, 1, -7, 2, 1, '#ffb0a4');
      P(c, 6, -5, 3, 1, '#8a4a36');
      // 발
      P(c, 0, -2, 4, 2, '#f2d4a6'); P(c, 5, -2, 5, 2, '#e8c494'); P(c, 5, -2, 5, 1, '#f8e2bc');
    }
  }
  function monGolem(c, t, o) {
    const armUp = o.state === 'windup' ? 6 : 0;
    const bob = o.state === 'move' ? (Math.round(Math.sin((o.animT || 0) * 6)) + 1) / 2 : 0;
    P(c, -13, -1, 26, 2, 'rgba(30,20,10,.25)'); P(c, -10, 0, 20, 1, 'rgba(30,20,10,.16)');
    const by = -bob;
    // 다리 (3단 블록)
    P(c, -9, -7 + by, 7, 7, '#5c6572'); P(c, -9, -7 + by, 7, 1, '#9aa4b2'); P(c, -9, -5 + by, 1, 5, '#78828f');
    P(c, 2, -7 + by, 7, 7, '#525b68'); P(c, 2, -7 + by, 7, 1, '#8f99a6'); P(c, -3, -1, 3, 1, '#3a424c');
    // 몸통 (3단 + 이끼 + 발광 핵)
    P(c, -11, -22 + by, 22, 16, '#5c6572');
    P(c, -11, -22 + by, 20, 14, '#8f99a6');
    P(c, -11, -22 + by, 20, 2, '#c0cad6'); P(c, -11, -22 + by, 2, 14, '#aeb8c6');
    P(c, -6, -24 + by, 12, 3, '#a8b2c0'); P(c, -4, -25 + by, 8, 1, '#d0dae6');
    // 균열
    P(c, -8, -13 + by, 1, 4, '#4a525e'); P(c, -7, -10 + by, 2, 1, '#4a525e'); P(c, 6, -19 + by, 1, 3, '#4a525e');
    // 이끼 (밝은 끝 + 꽃 한 송이)
    P(c, -10, -22 + by, 6, 3, '#5f9a4a'); P(c, -9, -23 + by, 4, 1, '#8fd470'); P(c, -8, -21 + by, 2, 1, '#b4f094');
    P(c, -7, -24 + by, 2, 1, '#ffd0e0'); P(c, -8, -25 + by, 1, 1, '#fff0f8');
    // 핵 (발광 3단 + 광선)
    P(c, -4, -17 + by, 8, 8, '#8a5210'); P(c, -3, -16 + by, 6, 6, '#f0a030'); P(c, -2, -15 + by, 4, 4, '#ffd870'); P(c, -1, -14 + by, 2, 2, '#fff8d0');
    P(c, -6, -14 + by, 1, 2, '#ffc860'); P(c, 5, -14 + by, 1, 2, '#ffc860');
    // 머리 (3단 + 발광 눈 + 이끼)
    P(c, -7, -32 + by, 14, 10, '#5c6572'); P(c, -7, -32 + by, 12, 8, '#9aa4b0');
    P(c, -7, -32 + by, 12, 2, '#ccd6e2'); P(c, -7, -32 + by, 2, 8, '#b4beca');
    P(c, 4, -31 + by, 3, 2, '#6f9a52');
    P(c, -5, -28 + by, 3, 3, '#3a2a18'); P(c, 2, -28 + by, 3, 3, '#3a2a18');
    P(c, -4, -27 + by, 2, 2, '#ffe07a'); P(c, 2, -27 + by, 2, 2, '#ffe07a');
    P(c, -4, -27 + by, 1, 1, '#fff8d8'); P(c, 2, -27 + by, 1, 1, '#fff8d8');
    P(c, -1, -25 + by, 2, 1, '#525b68'); P(c, -2, -24 + by, 4, 1, '#7a8490');
    // 팔 (3단 블록 + 손가락)
    const ay = by;
    P(c, -18, -20 + ay - armUp, 6, 12, '#737d8a'); P(c, -18, -20 + ay - armUp, 6, 2, '#b0bac6'); P(c, -18, -19 + ay - armUp, 1, 10, '#9aa4b2');
    P(c, -19, -9 + ay - armUp, 8, 7, '#8f99a6'); P(c, -19, -9 + ay - armUp, 8, 2, '#c4ceda'); P(c, -19, -3 + ay - armUp, 8, 1, '#5c6572');
    P(c, -20, -6 + ay - armUp, 2, 2, '#aab4c0'); P(c, -19, -8 + ay - armUp, 1, 3, '#6f7884');
    P(c, 12, -20 + ay - armUp, 6, 12, '#667080'); P(c, 12, -20 + ay - armUp, 6, 2, '#98a2ae'); P(c, 12, -19 + ay - armUp, 1, 10, '#8a94a2');
    P(c, 11, -9 + ay - armUp, 8, 7, '#7e8894'); P(c, 11, -9 + ay - armUp, 8, 2, '#b0bac6'); P(c, 11, -3 + ay - armUp, 8, 1, '#525b68');
    P(c, 18, -6 + ay - armUp, 2, 2, '#96a0ac'); P(c, 18, -8 + ay - armUp, 1, 3, '#5c6572');
    if (o.state === 'windup') { P(c, 11, -31 + ay, 8, 8, '#8f99a6'); P(c, 11, -31 + ay, 8, 2, '#ccd6e2'); P(c, 10, -27 + ay, 1, 3, '#c4ceda'); P(c, 12, -23 + ay, 2, 2, '#ccd6e2'); P(c, 16, -23 + ay, 2, 2, '#ccd6e2'); }
  }
  function monBat(c, t, o) {
    const flap = Math.round(Math.sin(t / 110));
    const wy = flap * 3;
    const cx = 0, cy = -10;
    // 날개 (2장 · 골격 줄 + 하이라이트)
    poly(c, [[cx - 3, cy - 2], [cx - 9, cy - 7 - wy], [cx - 15, cy - 5 - wy], [cx - 12, cy - 1 - wy * 0.5], [cx - 13, cy + 3], [cx - 6, cy + 2], [cx - 3, cy + 4]], '#4c3478');
    poly(c, [[cx - 3, cy - 2], [cx - 8, cy - 6 - wy], [cx - 13, cy - 5 - wy], [cx - 9, cy - 1], [cx - 4, cy + 1]], '#7a58b0');
    poly(c, [[cx + 2, cy - 2], [cx + 8, cy - 7 - wy], [cx + 14, cy - 5 - wy], [cx + 11, cy - 1 - wy * 0.5], [cx + 12, cy + 3], [cx + 5, cy + 2], [cx + 2, cy + 4]], '#4c3478');
    poly(c, [[cx + 2, cy - 2], [cx + 7, cy - 6 - wy], [cx + 12, cy - 5 - wy], [cx + 8, cy - 1], [cx + 3, cy + 1]], '#7a58b0');
    P(c, cx - 12, cy - 6 - wy, 2, 2, '#b090e0'); P(c, cx + 11, cy - 6 - wy, 2, 2, '#b090e0');
    // 몸통 (3단 통통)
    PE(c, cx, cy, 5.0, 5.4, '#4c3478'); PE(c, cx, cy - 0.5, 4.4, 4.8, '#7c5cb4');
    P(c, cx - 3, cy - 4, 3, 2, '#a884d8');
    // 귀 2개 (분홍 속)
    P(c, cx - 5, cy - 9, 2, 4, '#6c4aa4'); P(c, cx + 3, cy - 9, 2, 4, '#6c4aa4');
    P(c, cx - 5, cy - 8, 1, 2, '#f6a8c8'); P(c, cx + 4, cy - 8, 1, 2, '#f6a8c8');
    // 큰 노란 눈 + 반짝
    P(c, cx - 4, cy - 2, 3, 3, '#3a2a10'); P(c, cx + 1, cy - 2, 3, 3, '#3a2a10');
    P(c, cx - 4, cy - 2, 3, 2, '#ffd84a'); P(c, cx + 1, cy - 2, 3, 2, '#ffd84a');
    P(c, cx - 4, cy - 2, 1, 1, '#fff8d0'); P(c, cx + 1, cy - 2, 1, 1, '#fff8d0');
    // 송곳니 + 볼터치
    P(c, cx - 2, cy + 2, 1, 2, '#ffffff'); P(c, cx + 1, cy + 2, 1, 2, '#ffffff');
    P(c, cx - 6, cy + 1, 2, 1, '#ffb0c0'); P(c, cx + 4, cy + 1, 2, 1, '#ffb0c0');
    // 작은 발
    P(c, cx - 3, cy + 5, 2, 2, '#f0a060'); P(c, cx + 1, cy + 5, 2, 2, '#f0a060');
  }

  A.drawMonster = function (ctx, type, t, opt) {
    opt = opt || {};
    ctx.save();
    if (opt.hurt) ctx.globalAlpha = (Math.floor(t / 40) % 2) ? 0.6 : 1;
    if (type === 'slime') monSlime(ctx, t, opt);
    else if (type === 'snail') monSnail(ctx, t, opt);
    else if (type === 'mushroom') monMushroom(ctx, t, opt);
    else if (type === 'wolf') monWolf(ctx, t, opt);
    else if (type === 'hedgehog') monHedgehog(ctx, t, opt);
    else if (type === 'golem') monGolem(ctx, t, opt);
    else if (type === 'bat') monBat(ctx, t, opt);
    ctx.restore();
  };

  // ============================================================
  //  보스 — 고목의 수호자 모르가 (픽셀, 발 중심 원점, ~99×134 버퍼px)
  //  v2.3: 수관 잎 덩어리 3단 셰이딩·작은 꽃/버섯·손가락·이끼 수염·균열 광택 강화
  // ============================================================
  function bossSprite(c, t, opt) {
    const phase = opt.phase || 1, state = opt.state || 'idle', animT = opt.animT || 0;
    const alive = state !== 'dead';
    const sway = Math.round(Math.sin(t / 1400));
    const eyeC = phase >= 2 ? '#ff5a3a' : '#ffd24a';
    const eyeHi = phase >= 2 ? '#ffd0b0' : '#fff6c8';
    const armL = state === 'windup' ? -18 : (state === 'slam' ? 9 : 0);
    const armR = state === 'volley' ? -16 : (state === 'sweep' ? -8 : 0);

    // ---- 발광 오라 (2페이즈) ----
    if (phase >= 2 && alive) { c.globalAlpha = 0.14 + 0.04 * Math.sin(t / 300); PE(c, 0, -62, 46, 58, '#ff7a4a'); c.globalAlpha = 1; }

    // ---- 뿌리 (3단) ----
    PE(c, -28, -4, 20, 7, '#3f2816'); PE(c, 28, -4, 20, 7, '#3a2414'); PE(c, 0, -6, 26, 8, '#4c301b');
    PE(c, -28, -5, 18, 5, '#5c3b26'); PE(c, 28, -5, 18, 5, '#573720'); PE(c, 0, -7, 24, 6, '#6b4728');
    P(c, -34, -7, 8, 2, '#8a5d38'); P(c, 24, -7, 8, 2, '#8a5d38'); P(c, -12, -9, 10, 2, '#8a5d38');

    // ---- 몸통 (3단 나무결) ----
    P(c, -24, -96, 48, 94, '#573620');
    P(c, -24, -96, 44, 92, '#6b4528');
    P(c, -24, -96, 10, 92, '#8f623c'); P(c, -22, -96, 4, 90, '#a97a50');
    P(c, 14, -96, 10, 92, '#573620');
    P(c, -26, -22, 52, 10, '#7d5230'); P(c, -26, -22, 52, 2, '#966640'); P(c, -26, -14, 52, 2, '#4c301b');
    // 껍질 결
    P(c, -10 + sway, -84, 14, 2, '#5c3a20'); P(c, 2 + sway, -70, 16, 2, '#5c3a20'); P(c, -14, -58, 12, 2, '#5c3a20');
    P(c, 6, -94, 2, 14, '#5c3a20'); P(c, -19, -46, 3, 10, '#5c3a20'); P(c, 12, -74, 2, 8, '#5c3a20');
    // 옹이
    PE(c, 15, -34, 5, 6, '#3a2413'); PE(c, 15, -34, 2.6, 3.4, '#6b4528'); P(c, 14, -36, 2, 1, '#966640');
    // 이끼 패치 (밝은 끝 + 버섯 포인트)
    P(c, -20, -74, 9, 4, '#5f9240'); P(c, -19, -75, 6, 2, '#8cc66a'); P(c, -18, -74, 3, 1, '#b4e88c');
    P(c, 8, -52, 8, 3, '#5f9240'); P(c, 9, -53, 5, 1, '#8cc66a');
    P(c, -22, -26, 6, 3, '#5f9240'); P(c, -21, -27, 4, 1, '#8cc66a');
    P(c, -18, -77, 3, 2, '#e85a4a'); P(c, -17, -77, 1, 1, '#fff2dc');   // 작은 빨간 버섯
    // 2페이즈 균열 (발광)
    if (phase >= 2 && alive) {
      const g = 0.75 + 0.25 * Math.sin(t / 240);
      c.globalAlpha = g;
      P(c, -16, -66, 2, 10, '#ff8a4a'); P(c, -12, -58, 6, 2, '#ff8a4a'); P(c, -8, -68, 2, 8, '#ff8a4a');
      P(c, 8, -48, 2, 8, '#ff8a4a'); P(c, 6, -42, 6, 2, '#ff8a4a');
      P(c, -6, -30, 2, 6, '#ff8a4a'); P(c, -4, -26, 4, 2, '#ff8a4a');
      c.globalAlpha = 1;
      P(c, -15, -65, 1, 4, '#ffd27a'); P(c, 9, -47, 1, 3, '#ffd27a');
    }

    // ---- 얼굴 (눈두덩 + 발광 눈 + 눈썹 능선) ----
    P(c, -21, -82, 16, 12, '#1e1209'); P(c, 5, -82, 16, 12, '#1e1209');
    P(c, -20, -81, 14, 10, '#3a2a1a'); P(c, 6, -81, 14, 10, '#3a2a1a');
    P(c, -17, -79, 9, 6, eyeC); P(c, 8, -79, 9, 6, eyeC);
    P(c, -17, -79, 9, 2, eyeHi); P(c, 8, -79, 9, 2, eyeHi);
    P(c, -13, -77, 3, 3, '#1e1209'); P(c, 11, -77, 3, 3, '#1e1209');
    P(c, -16, -78, 2, 1, '#ffffff'); P(c, 9, -78, 2, 1, '#ffffff');   // 반짝
    if (phase >= 2 && alive) { P(c, -16, -74, 3, 2, '#ff8a4a'); P(c, 10, -74, 3, 2, '#ff8a4a'); }
    // 눈썹 능선
    poly(c, [[-23, -85], [-5, -88], [-5, -84], [-22, -81]], '#3f2815');
    poly(c, [[23, -85], [5, -88], [5, -84], [22, -81]], '#3f2815');
    P(c, -22, -86, 10, 1, '#5c3b26'); P(c, 12, -86, 10, 1, '#5c3b26');
    // 입 (이빨 + 2페이즈 송곳니)
    P(c, -13, -60, 26, 9, '#1e1209'); P(c, -11, -59, 22, 3, '#3a2a1a');
    if (alive) {
      P(c, -10, -60, 4, 4, '#f0e0b0'); P(c, 6, -60, 4, 4, '#f0e0b0'); P(c, -2, -60, 4, 3, '#f0e0b0');
      P(c, -10, -60, 4, 1, '#fff6d8'); P(c, 6, -60, 4, 1, '#fff6d8'); P(c, -2, -60, 4, 1, '#fff6d8');
      if (phase >= 2) { P(c, -8, -55, 3, 4, '#fff4c8'); P(c, 5, -55, 3, 4, '#fff4c8'); P(c, -1, -55, 2, 3, '#fff4c8'); }
    }
    // 이끼 수염 (3단 덩어리)
    PE(c, -15, -48, 9, 6, '#4f7a34'); PE(c, 15, -48, 9, 6, '#4f7a34'); PE(c, 0, -45, 12, 6, '#5f9240');
    PE(c, -17, -50, 6, 4, '#8cbd58'); PE(c, 8, -42, 6, 4, '#6fa64c');
    PE(c, 2, -51, 5, 3, '#a4d474'); P(c, -4, -44, 8, 2, '#4f7a34');

    // ---- 팔 (3단 + 손가락 3개 + 이끼 어깨) ----
    const drawArm = (sgn, dy) => {
      const sx = sgn * 24, sy = -68;
      const ex = sgn * 40, ey = -44 + dy;
      line(c, sx, sy, ex, ey, '#2e1d10', 13);
      line(c, sx, sy, ex, ey, sgn < 0 ? '#8a5d38' : '#7c5332', 11);
      line(c, sx, sy - 3, ex, ey - 3, sgn < 0 ? '#a97a50' : '#96683f', 3);
      line(c, sx, sy + 3, ex, ey + 3, sgn < 0 ? '#6b4528' : '#5c3b24', 2);
      // 손 + 손가락
      PE(c, ex + sgn * 2, ey + 3, 8, 8, sgn < 0 ? '#8a5d38' : '#7c5332');
      PE(c, ex + sgn * 1, ey + 1, 5, 4, sgn < 0 ? '#a97a50' : '#96683f');
      P(c, ex - 1, ey + 8, 2, 4, '#6b4528'); P(c, ex + sgn * 5, ey + 7, 2, 4, '#6b4528'); P(c, ex + sgn * 2, ey + 9, 2, 3, '#5c3b24');
      // 이끼 어깨 + 잎
      PE(c, sx + sgn * 2, sy - 6, 6, 4, '#5f9240'); PE(c, sx + sgn * 2, sy - 7, 4, 2, '#8cc66a');
      P(c, sx + sgn * 4, sy - 9, 2, 2, '#b4e88c');
    };
    drawArm(-1, armL);
    drawArm(1, armR);

    // ---- 가지뿔 (수관 뒤) + 끝에 금빛 꽃/열매 ----
    line(c, -22, -108, -34, -130, '#2e1d10', 5); line(c, -22, -108, -34, -130, '#8a5d38', 3);
    line(c, -29, -121, -43, -124, '#2e1d10', 4); line(c, -29, -121, -43, -124, '#8a5d38', 2);
    line(c, 22, -108, 34, -130, '#2e1d10', 5); line(c, 22, -108, 34, -130, '#8a5d38', 3);
    line(c, 29, -121, 43, -124, '#2e1d10', 4); line(c, 29, -121, 43, -124, '#8a5d38', 2);
    PE(c, -43, -124, 3, 2, '#ffd66a'); PE(c, 43, -124, 3, 2, '#ffd66a');
    PE(c, -35, -131, 3, 2, '#ffd66a'); PE(c, 35, -131, 3, 2, '#ffd66a');
    P(c, -44, -125, 1, 1, '#fff2c0'); P(c, 42, -125, 1, 1, '#fff2c0');

    // ---- 가을빛 수관 (3단 잎 덩어리 + 잎사귀 포인트) ----
    PE(c, -30, -100, 22, 14, '#9c4520'); PE(c, 30, -100, 22, 14, '#9c4520');
    PE(c, -30, -101, 21, 12.4, '#b45626'); PE(c, 30, -101, 21, 12.4, '#b45626');
    PE(c, -16, -108, 20, 13, '#b85e2a'); PE(c, 16, -108, 20, 13, '#b85e2a');
    PE(c, 0, -114, 24, 14, '#c9682e');
    PE(c, -10, -118, 14, 9, '#e8923c'); PE(c, 12, -117, 13, 8, '#e8923c');
    PE(c, 0, -122, 11, 6.6, '#f2aa50');
    PE(c, -2, -124, 7, 3.4, '#f8bd6a');
    P(c, -22, -112, 8, 3, '#f2aa50'); P(c, 16, -106, 6, 2, '#e8923c');
    P(c, -6, -126, 6, 2, '#ffd484'); P(c, 8, -123, 4, 2, '#ffd484');
    // 잎사귀 한 장씩 (짙은 주황 외곽 잔잎)
    P(c, -36, -106, 4, 2, '#c9682e'); P(c, 34, -112, 4, 2, '#d9772f'); P(c, -26, -120, 4, 2, '#c9682e'); P(c, 24, -124, 3, 2, '#d9772f');
    P(c, 14, -128, 3, 2, '#ffd484'); P(c, -16, -126, 3, 2, '#ffd484');
    // 늘어진 덩굴 (잎 + 열매)
    P(c, -26 + sway, -90, 3, 8, '#6c9c44'); P(c, -27 + sway, -83, 5, 3, '#8cc66a'); P(c, -28 + sway, -84, 2, 1, '#b4e88c');
    P(c, 24 + sway, -90, 3, 8, '#d0742e'); P(c, 23 + sway, -83, 5, 3, '#f0a04a'); P(c, 22 + sway, -84, 2, 1, '#ffc27a');
    P(c, -18 - sway, -26, 3, 6, '#6c9c44'); P(c, -19 - sway, -21, 5, 3, '#8cc66a');
    P(c, 18 + sway, -24, 3, 6, '#6c9c44'); P(c, 19 + sway, -19, 5, 3, '#8cc66a');
  }
  A.drawBoss = function (ctx, t, opt) {
    opt = opt || {};
    const state = opt.state || 'idle', animT = opt.animT || 0;
    if (state === 'dead' && animT > 1.2) return;
    ctx.save();
    if (state === 'dead') { ctx.globalAlpha = Math.max(0, 1 - animT * 0.8); ctx.translate(0, Math.round(animT * 20)); }
    bossSprite(ctx, t, opt);
    ctx.restore();
  };

  // ============================================================
  //  아이템 아이콘 (32×32 픽셀) — DOM UI용
  // ============================================================
  const iconCache = new Map();
  A.icon = function (iconKey) {
    if (iconCache.has(iconKey)) return iconCache.get(iconKey);
    const [c, x] = mk(32, 32);
    const I = (px, py, w, h, col) => P(x, px, py, w, h, col);
    // 배경 판
    I(1, 1, 30, 30, '#f8ecd0'); I(1, 1, 30, 2, '#fff6e0'); I(1, 29, 30, 2, '#e0cca4'); I(1, 3, 2, 26, '#fff6e0'); I(29, 3, 2, 26, '#d8c090');
    I(0, 0, 32, 1, '#6b4a2a'); I(0, 31, 32, 1, '#6b4a2a'); I(0, 0, 1, 32, '#6b4a2a'); I(31, 0, 1, 32, '#6b4a2a');
    const k = iconKey;
    // 물약류는 v2.3 반짝이는 유리병 픽셀 아트 공용 드로어 사용
    if (k === 'potion_red') drawPotionArt(x, '#e85058', '#ffb0b0', '#a82430', '#a8743f', false);
    else if (k === 'potion_red_big') drawPotionArt(x, '#e85058', '#ffb0b0', '#a82430', '#e8b23a', true);
    else if (k === 'potion_blue') drawPotionArt(x, '#3f8fe8', '#b0dcff', '#2444a8', '#a8743f', false);
    else if (k === 'potion_blue_big') drawPotionArt(x, '#3f8fe8', '#b0dcff', '#2444a8', '#e8b23a', true);
    else if (k === 'apple') { PE(x, 16, 18, 9, 9, '#e2564e'); PE(x, 13, 15, 4, 4, '#ff9a8a'); I(14, 6, 3, 5, '#7a5232'); I(17, 7, 6, 4, '#5fbf4a'); I(19, 6, 4, 2, '#9fe07a'); }
    else if (k === 'mat_jelly') { PE(x, 16, 18, 9, 7, '#6fcf5a'); PE(x, 13, 15, 4, 3, '#c8faa0'); I(14, 10, 4, 4, '#3f8a34'); I(10, 18, 4, 2, '#3f9a34'); }
    else if (k === 'mat_shell') { PE(x, 16, 17, 10, 10, '#e0763a'); PE(x, 16, 17, 7, 7, '#ffb86a'); PE(x, 16, 17, 4, 4, '#e0763a'); PE(x, 16, 17, 2, 2, '#ffd89a'); I(7, 22, 18, 4, '#f0d8a0'); }
    else if (k === 'mat_spore') { PE(x, 16, 14, 7, 6, '#d84a3a'); PE(x, 14, 12, 3, 2, '#ff8a7a'); I(13, 19, 6, 8, '#f0e0c0'); I(10, 12, 4, 3, '#fff0d8'); }
    else if (k === 'mat_fang') { I(10, 8, 5, 4, '#fff6e0'); I(12, 12, 3, 12, '#fff6e0'); I(15, 12, 2, 14, '#e0d4b8'); I(9, 6, 8, 3, '#c8bca0'); I(11, 22, 3, 3, '#ffffff'); }
    else if (k === 'mat_quill') { I(15, 4, 3, 22, '#8a5a34'); I(12, 8, 9, 8, '#c88a4a'); I(14, 6, 5, 4, '#f0c078'); I(16, 24, 3, 4, '#5a3a22'); }
    else if (k === 'mat_core') { PE(x, 16, 16, 10, 10, '#7a808a'); PE(x, 16, 16, 7, 7, '#f0a03a'); PE(x, 16, 16, 4, 4, '#ffe08a'); I(12, 8, 4, 4, '#b0b8c0'); I(19, 21, 4, 4, '#5a6068'); }
    else if (k === 'mat_wing') { I(6, 10, 20, 4, '#6a4a8a'); I(8, 14, 14, 5, '#8a6aaa'); I(10, 19, 9, 4, '#6a4a8a'); I(14, 20, 4, 5, '#4a3466'); I(9, 9, 10, 2, '#b09ad0'); }
    else if (k === 'mat_shard') { I(13, 4, 6, 24, '#8fd0ff'); I(15, 3, 3, 26, '#e0f4ff'); I(10, 10, 4, 8, '#5aa0e0'); I(18, 16, 4, 8, '#5aa0e0'); I(11, 12, 2, 4, '#ffffff'); }
    else if (k === 'mat_leaf') { I(15, 6, 3, 20, '#c89a3a'); I(7, 10, 12, 8, '#e8b04a'); I(12, 6, 12, 6, '#ffd86a'); I(18, 14, 8, 6, '#c8923a'); I(8, 12, 5, 2, '#ffe89a'); }
    else if (k === 'quest_letter') { I(6, 9, 20, 15, '#fff4dc'); I(6, 9, 20, 2, '#fffaf0'); I(6, 22, 20, 2, '#d8b888'); I(7, 10, 9, 1, '#d8b888'); I(16, 10, 9, 1, '#d8b888'); I(9, 13, 14, 2, '#d86a4a'); I(9, 17, 10, 1, '#c8b090'); PE(x, 16, 17, 3, 3, '#e2564e'); }
    else if (k.startsWith('sw_')) {
      const cols = { wood: ['#d09a4a', '#f4cc80', '#8a5a2a'], iron: ['#c8d4e4', '#f4f8ff', '#c8a04a'], forest: ['#7fd87a', '#d8ffcc', '#3f8a4a'], knight: ['#e0e8f8', '#ffffff', '#e0b84a'], hero: ['#ffe07a', '#fff8d0', '#f0a828'], morgan: ['#9a6a2a', '#ffd86a', '#6a8a3a'] }[k.slice(3)] || ['#c8d4e4', '#ffffff', '#c8a04a'];
      for (let i = 0; i < 16; i++) I(Math.round(8 + i * 0.9), Math.round(22 - i * 0.9), 4, 4, i % 3 === 2 ? cols[1] : cols[0]);
      I(6, 23, 3, 5, cols[2]); I(22, 6, 4, 4, cols[1]); I(4, 25, 4, 4, '#6a4220');
      if (k === 'sw_morgan') { I(14, 14, 4, 4, '#7fe06a'); I(18, 10, 3, 3, '#d8ff8a'); }
    }
    else if (k.startsWith('hat_')) {
      const col = { cap_cloth: ['#4f9a4a', '#7fd06a'], cap_leather: ['#9a6a3a', '#c89a5a'], helm_iron: ['#c0ccdc', '#f0f6ff'], helm_guardian: ['#4f8a4a', '#f0c85a'] }[k.slice(4)] || ['#9a6a3a', '#c89a5a'];
      PE(x, 16, 18, 12, 8, col[0]); I(4, 18, 24, 4, shade(col[0], -0.2)); I(8, 10, 16, 6, col[1]); I(12, 6, 8, 4, col[1]);
      if (k === 'hat_guardian') { I(3, 10, 4, 8, '#f0d890'); I(25, 10, 4, 8, '#f0d890'); I(14, 14, 4, 4, '#f0c85a'); }
      if (k === 'hat_iron') { I(15, 8, 3, 10, '#e8f0fa'); I(14, 15, 5, 3, '#4a9aff'); }
    }
    else if (k.startsWith('top_')) {
      const col = { top_cloth: ['#c8864a', '#f0d090'], top_leather: ['#a06a3a', '#e0b06a'], top_iron: ['#b8c4d4', '#e8f0f8'], top_guardian: ['#4f8a4a', '#f0c85a'] }[k.slice(4)] || ['#c8864a', '#f0d090'];
      I(8, 7, 16, 19, col[0]); I(4, 8, 6, 10, col[0]); I(22, 8, 6, 10, col[0]); I(12, 7, 8, 4, '#fff0d8'); I(8, 21, 16, 3, '#6a4424'); I(14, 10, 4, 8, col[1]);
    }
    else if (k.startsWith('pants_')) {
      const col = { pants_cloth: '#8a6a4a', pants_leather: '#7a5a3a', pants_iron: '#8a94a6' }[k.slice(6)] || '#8a6a4a';
      I(8, 6, 16, 6, col); I(8, 12, 6, 15, col); I(18, 12, 6, 15, shade(col, -0.15)); I(8, 6, 16, 2, shade(col, 0.25)); I(8, 25, 7, 3, '#5a3a22'); I(18, 25, 7, 3, '#4a2e1a');
    }
    else if (k.startsWith('gloves_')) {
      const col = { gloves_cloth: '#e8d8b8', gloves_leather: '#8a5a32', gloves_iron: '#a8b4c4' }[k.slice(7)] || '#e8d8b8';
      I(9, 12, 12, 12, col); I(9, 8, 4, 8, col); I(13, 7, 4, 9, col); I(17, 8, 4, 8, col); I(21, 13, 4, 7, col); I(9, 20, 12, 3, shade(col, -0.25));
    }
    else if (k.startsWith('shoes_')) {
      const col = { shoes_cloth: '#7a5232', shoes_leather: '#5c3a22', shoes_wind: '#4a9a8a' }[k.slice(6)] || '#7a5232';
      I(8, 12, 8, 10, col); I(8, 20, 16, 5, shade(col, -0.2)); I(12, 10, 8, 4, shade(col, 0.2)); I(8, 12, 16, 2, shade(col, 0.25));
      if (k === 'shoes_wind') { I(20, 14, 5, 2, '#c8fff0'); I(22, 18, 4, 2, '#c8fff0'); }
    }
    else if (k.startsWith('cape_')) {
      const col = { cape_green: '#5aa84a', cape_forest: '#3f8a5a', cape_hero: '#d84a4a' }[k] || '#5aa84a';
      I(9, 6, 14, 20, col); I(6, 12, 5, 12, shade(col, -0.15)); I(21, 12, 5, 12, shade(col, -0.15)); I(11, 6, 4, 18, shade(col, 0.22)); I(8, 24, 16, 3, shade(col, -0.25));
      if (k === 'cape_hero') { I(14, 12, 4, 4, '#f0c84a'); I(15, 16, 2, 6, '#f0c84a'); }
    }
    else if (k.startsWith('neck_')) {
      const col = k === 'neck_silver' ? '#d8e0f0' : '#b07a3c';
      I(8, 8, 4, 6, col); I(20, 8, 4, 6, col); I(10, 13, 12, 3, col); PE(x, 16, 21, 6, 6, col); PE(x, 14, 19, 2, 2, '#ffffff');
    }
    else if (k.startsWith('ring_')) {
      const gem = { ring_copper: '#e8a04a', ring_ruby: '#e84a5a', ring_guard: '#5aa0e0' }[k.slice(5)] || '#e8a04a';
      PE(x, 16, 19, 8, 7, '#f0c84a'); PE(x, 16, 19, 4, 3, '#f8ecd0'); I(12, 8, 8, 6, gem); I(14, 9, 3, 2, '#ffffff');
    }
    else { I(10, 10, 12, 12, '#c8a070'); }
    iconCache.set(iconKey, c);
    return c;
  };


  // ============================================================
  //  v2.3 스킬 · 물약 아이콘 (32×32 픽셀 아트) — 퀵슬롯 · 스킬 창 · 포션 독
  //  짙은 갈색 외곽선 #241812 · 고대비 3단 셰이딩 · 꽉 찬 구도
  // ============================================================
  const SKILL_OUT = '#241812';
  const skillIconCache = new Map();
  function arcPixels(x, cx, cy, r, a0, a1, col, w) {
    for (let a = a0; a <= a1; a += 0.035) {
      for (let k = 0; k < (w || 1); k++) { const rr = r - k; P(x, Math.round(cx + Math.cos(a) * rr), Math.round(cy + Math.sin(a) * rr), 1, 1, col); }
    }
  }
  function drawPotionArt(x, liquid, light, deep, cork, big) {
    // 유리 몸통 (동그란 플라스크)
    PE(x, 16, 20.5, 9.4, 8.8, '#8fbcd4');
    PE(x, 16, 20.5, 8.4, 7.8, '#e4f6ff');
    // 액체 (아래 2/3 · 3단)
    PE(x, 16, 22.4, 7.6, 6.2, deep);
    PE(x, 16, 21.6, 7.2, 5.4, liquid);
    P(x, 10, 19, 12, 2, liquid); P(x, 10, 19, 12, 1, light);
    // 액체 반짝 · 기포
    P(x, 12, 23, 2, 1, '#ffffff'); P(x, 18, 20, 2, 2, light); P(x, 20, 24, 1, 1, light);
    P(x, 17, 25, 1, 1, light); P(x, 14, 26, 2, 1, deep);
    // 유리 하이라이트
    P(x, 8, 17, 2, 5, '#ffffff'); P(x, 9, 15, 1, 3, '#ffffff'); P(x, 11, 14, 2, 1, '#e8f8ff');
    P(x, 21, 15, 1, 2, '#c8ecf8');
    // 목 + 마개
    P(x, 12, 10, 8, 5, '#8fbcd4'); P(x, 13, 11, 6, 4, '#e4f6ff'); P(x, 13, 11, 1, 4, '#ffffff');
    P(x, 11, 9, 10, 2, '#6fa8c4'); P(x, 11, 9, 10, 1, '#c8ecf8');
    P(x, 12, 5, 8, 4, cork); P(x, 12, 5, 8, 1, shade(cork, 0.3)); P(x, 15, 6, 2, 2, shade(cork, -0.28));
    // 반짝이 별 (오른쪽 위 + 왼쪽)
    P(x, 25, 5, 1, 5, '#fff6c0'); P(x, 23, 7, 5, 1, '#fff6c0'); P(x, 24, 6, 3, 3, '#ffffff');
    P(x, 4, 12, 1, 3, '#fff6c0'); P(x, 3, 13, 3, 1, '#fff6c0');
    if (big) { P(x, 26, 11, 1, 3, '#ffd65a'); P(x, 25, 12, 3, 1, '#ffd65a'); P(x, 5, 22, 1, 3, '#ffd65a'); P(x, 4, 23, 3, 1, '#ffd65a'); }
  }
  A.skillIcon = function (key) {
    if (skillIconCache.has(key)) return skillIconCache.get(key);
    const [c, x] = mk(32, 32);
    if (key === 'basic') {
      // 금빛 초승달 베기 궤적 (뒤)
      arcPixels(x, 15, 19, 15.4, -2.62, -0.5, '#c85a16', 5);
      arcPixels(x, 15, 19, 14.6, -2.55, -0.58, '#ff9a2e', 4);
      arcPixels(x, 15, 19, 13.8, -2.45, -0.72, '#ffd65a', 2);
      arcPixels(x, 15, 19, 13.2, -2.2, -0.95, '#fff6cc', 1);
      // 검 (왼손 아래 → 오른쪽 위 대각선)
      line(x, 6, 26, 25, 7, '#7e90ac', 4);
      line(x, 6, 26, 24, 8, '#d8e4f4', 3);
      line(x, 8, 23, 23, 8, '#ffffff', 1);
      P(x, 25, 5, 2, 2, '#ffffff'); P(x, 26, 6, 2, 2, '#d8e4f4'); P(x, 27, 7, 2, 2, '#c8d4e8');
      // 가드 (금) + 손잡이 + 폼멜
      line(x, 12, 15, 19, 22, '#b07614', 4);
      line(x, 12, 15, 18, 21, '#ffd65a', 2);
      line(x, 7, 25, 3, 29, '#6a3c1a', 4); line(x, 7, 25, 4, 28, '#b07a44', 1);
      P(x, 2, 27, 4, 4, '#f0b63a'); P(x, 2, 27, 2, 1, '#fff0a8'); P(x, 4, 29, 2, 1, '#c8881e');
    } else if (key === 'q') {
      // 3연속 대각선 참격 (외곽 짙은 주황 → 주황 → 노랑 → 흰 심)
      const slashes = [[1, 29, 5, 22, 10, 13, 15, 4], [9, 30, 13, 22, 19, 12, 25, 3], [17, 29, 21, 23, 26, 14, 30, 6]];
      for (const [x0, y0, x1, y1, x2, y2, x3, y3] of slashes) {
        line(x, x0, y0, x1, y1, '#a83a14', 4); line(x, x1, y1, x2, y2, '#a83a14', 4); line(x, x2, y2, x3, y3, '#a83a14', 4);
        line(x, x0, y0, x1, y1, '#ff8f2a', 2); line(x, x1, y1, x2, y2, '#ff8f2a', 2); line(x, x2, y2, x3, y3, '#ffb23c', 2);
        line(x, x0 + 1, y0 - 1, x1 + 1, y1 - 1, '#ffe37a', 1); line(x, x1 + 1, y1 - 1, x2 + 1, y2 - 1, '#ffe37a', 1); line(x, x2 + 1, y2 - 1, x3, y3, '#fff6cc', 1);
      }
      P(x, 27, 1, 2, 2, '#fff8d0'); P(x, 2, 2, 2, 2, '#ffd65a'); P(x, 29, 26, 2, 2, '#ffe37a');
    } else if (key === 'e') {
      // 회전 베기 — 큰 원형 궤적 + 반대 방향 안쪽 소용돌이 + 중앙 검
      arcPixels(x, 16, 17, 13.2, 0.35, 5.15, '#a83a14', 5);
      arcPixels(x, 16, 17, 12.4, 0.45, 5.05, '#ff8f2a', 4);
      arcPixels(x, 16, 17, 11.6, 0.62, 4.85, '#ffd65a', 2);
      arcPixels(x, 16, 17, 11.0, 0.9, 4.6, '#fff6cc', 1);
      // 화살촉 (시계 방향)
      poly(x, [[19, 1], [26, 6], [18, 8]], '#a83a14'); poly(x, [[20, 3], [24, 6], [19, 7]], '#ffd65a');
      // 안쪽 반대 소용돌이 (하늘색)
      arcPixels(x, 16, 17, 8.2, 3.7, 6.1, '#2f6ab8', 4);
      arcPixels(x, 16, 17, 7.4, 3.85, 5.9, '#6fc4ff', 2);
      arcPixels(x, 16, 17, 6.8, 4.1, 5.6, '#e0f6ff', 1);
      // 중앙 검 (작게 대각선)
      line(x, 12, 21, 21, 12, '#7e90ac', 3); line(x, 12, 21, 20, 13, '#ffffff', 1);
      line(x, 12, 17, 16, 21, '#b07614', 3); line(x, 12, 17, 15, 20, '#ffd65a', 1);
      P(x, 21, 10, 2, 2, '#ffffff'); P(x, 3, 5, 2, 2, '#c8ecff'); P(x, 27, 27, 2, 2, '#c8ecff');
    } else if (key === 'r') {
      // 돌진 베기 — 왼쪽 속도선 + 오른쪽 돌진 화살참격
      P(x, 1, 8, 8, 2, '#3f86cc'); P(x, 4, 8, 5, 1, '#9fd8ff');
      P(x, 1, 14, 11, 2, '#3f86cc'); P(x, 4, 14, 8, 1, '#d8f4ff');
      P(x, 1, 21, 9, 2, '#3f86cc'); P(x, 4, 21, 6, 1, '#9fd8ff');
      P(x, 3, 26, 6, 2, '#c85a16'); P(x, 4, 26, 4, 1, '#ffd65a');
      // 돌진 참격 (큰 화살촉 모양)
      poly(x, [[10, 16], [20, 4], [27, 4], [23, 13], [31, 16], [23, 19], [27, 28], [20, 28]], '#a83a14');
      poly(x, [[12, 16], [20, 6], [25, 6], [21, 13], [28, 16], [21, 19], [25, 26], [20, 26]], '#ff9a2e');
      poly(x, [[14, 16], [20, 9], [22, 9], [19, 14], [24, 16], [19, 18], [22, 23], [20, 23]], '#ffd65a');
      line(x, 13, 16, 26, 16, '#ffffff', 2); P(x, 27, 15, 2, 2, '#fff8d0');
      P(x, 29, 3, 2, 2, '#fff8d0'); P(x, 8, 3, 2, 2, '#9fd8ff');
    } else if (key === 'f') {
      // 방어 자세 — 금테 푸른 방패 + 십자 휘장 + 반짝
      poly(x, [[5, 3], [26, 3], [26, 17], [15, 29], [5, 17]], '#8c5a12');
      poly(x, [[6, 4], [25, 4], [25, 16], [15, 28], [6, 16]], '#e8b23a');
      poly(x, [[6, 4], [25, 4], [25, 7], [6, 7]], '#ffe68a');
      poly(x, [[8, 7], [23, 7], [23, 15], [15, 25], [8, 15]], '#274e96');
      P(x, 8, 7, 15, 5, '#3366b8');
      P(x, 9, 8, 5, 3, '#5a96e0'); P(x, 10, 8, 3, 1, '#a8d8ff');
      P(x, 8, 12, 7, 3, '#2c5aa6');
      // 십자 휘장
      P(x, 14, 7, 4, 15, '#f0c24a'); P(x, 9, 12, 14, 4, '#f0c24a');
      P(x, 14, 7, 1, 14, '#fff2b0'); P(x, 9, 12, 13, 1, '#fff2b0');
      P(x, 15, 13, 2, 2, '#fff8e0'); P(x, 14, 21, 4, 1, '#c88a1e');
      // 반짝이
      P(x, 24, 0, 1, 5, '#ffffff'); P(x, 22, 2, 5, 1, '#ffffff'); P(x, 3, 19, 1, 3, '#c8ecff'); P(x, 2, 20, 3, 1, '#c8ecff');
    } else if (key === 'potion_hp') {
      drawPotionArt(x, '#e85058', '#ffb0b0', '#a82430', '#a8743f', false);
    } else if (key === 'potion_mp') {
      drawPotionArt(x, '#3f8fe8', '#b0dcff', '#2444a8', '#a8743f', false);
    } else {
      P(x, 10, 10, 12, 12, '#c8a070');
    }
    const out = addOutline(c, SKILL_OUT);
    skillIconCache.set(key, out);
    return out;
  };

  A.buildTiles = function () { A.tiles = {}; };
})();
