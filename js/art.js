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
    // 해 (픽셀 원 + 얇은 바깥 링)
    const sx = 404, sy = Math.round(44 - cby * 0.06);
    PE(c, sx, sy, 17, 17, shade(T.sun, 0.45));
    PE(c, sx, sy, 13, 13, T.sun);
    // 구름 (뭉실 픽셀: 아래 그림자 → 위 흰색)
    const cloud = (cx, cy, sc) => {
      const w1 = Math.round(14 * sc), h1 = Math.round(7 * sc);
      const sh = shade(T.sky[1], 0.55);
      PE(c, cx, cy + 2, w1, h1, sh); PE(c, cx - Math.round(w1 * 0.7), cy + 2, Math.round(w1 * 0.62), Math.round(h1 * 0.75), sh); PE(c, cx + Math.round(w1 * 0.72), cy + 3, Math.round(w1 * 0.5), Math.round(h1 * 0.6), sh);
      PE(c, cx, cy, w1, h1, '#ffffff'); PE(c, cx - Math.round(w1 * 0.7), cy, Math.round(w1 * 0.62), Math.round(h1 * 0.75), '#ffffff'); PE(c, cx + Math.round(w1 * 0.72), cy + 1, Math.round(w1 * 0.5), Math.round(h1 * 0.6), '#ffffff');
    };
    for (let i = 0; i < 4; i++) {
      const span = W + 130;
      const cx = ((i * 150 + t * 0.0022 * (1 + (i % 2) * 0.5) - cbx * 0.10) % span + span) % span - 60;
      const cy = 26 + (i * 29) % 52 - cby * 0.08;
      cloud(cx, Math.round(cy), 0.72 + (i % 3) * 0.22);
    }
    // 먼 능선 2겹 (스텝 실루엣)
    const ridge = (baseY, amp, wave, phase, col, par) => {
      const ox = cbx * par;
      for (let x = 0; x < W; x++) {
        const u = (x + ox) * wave + phase;
        let y = baseY - (Math.sin(u) * amp + Math.sin(u * 2.1 + 1.3) * amp * 0.3);
        y = Math.round(y / 2) * 2;
        P(c, x, y, 1, H - y, col);
      }
    };
    ridge(176, 30, 0.021, 0.4, T.far, 0.05);
    ridge(196, 22, 0.028, 2.3, T.farL, 0.10);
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

  // 전경 파티클 (작은 픽셀 점)
  A.drawForeground = function (c, theme, cbx, cby, t, kind) {
    const cols = kind === 'petals' ? ['#ffd6e6', '#fff2f6'] : kind === 'spores' ? ['#fff0a0', '#d8f4b0'] : kind === 'wind' ? ['#fff2c0', '#e4f2d2'] : ['#f0a850', '#d87a40'];
    for (let i = 0; i < 8; i++) {
      const seed = i * 137.3 + 11;
      let px, py;
      if (kind === 'petals') { px = ((seed + t * 0.010 - cbx * 0.9) % (BUF_W + 20) + (BUF_W + 20)) % (BUF_W + 20) - 10; py = ((seed * 1.7 + t * 0.012) % 200) - 6 + Math.round(Math.sin(t / 900 + i) * 4); }
      else if (kind === 'spores') { px = ((seed + Math.round(Math.sin(t / 1100 + i) * 8) - cbx * 0.9) % (BUF_W + 20) + (BUF_W + 20)) % (BUF_W + 20) - 10; py = 14 + ((seed * 1.3 - t * 0.005) % 170 + 170) % 170; }
      else if (kind === 'wind') { px = ((seed * 2 + t * 0.09 - cbx * 0.9) % (BUF_W + 24) + (BUF_W + 24)) % (BUF_W + 24) - 12; py = 20 + (seed * 1.1) % 130 + Math.round(Math.sin(t / 800 + i) * 4); }
      else { px = ((seed + Math.round(Math.sin(t / 1000 + i) * 10) - cbx * 0.9) % (BUF_W + 20) + (BUF_W + 20)) % (BUF_W + 20) - 10; py = ((seed * 1.5 + t * 0.016) % 190) - 6; }
      const col = cols[i % 2];
      if (kind === 'wind') P(c, Math.round(px), Math.round(py), 4, 1, col); else P(c, Math.round(px), Math.round(py), 2, 2, col);
    }
  };

  // ============================================================
  //  영웅 · NPC 공용 스프라이트 규격 (40×40, 발 앵커 18,38)
  // ============================================================
  const SP_W = 40, SP_H = 40, AX = 18, AY = 38;
  A.SP_W = SP_W; A.SP_H = SP_H; A.AX = AX; A.AY = AY;

  const SKINS = {
    base: null,
  };

  // 얼굴 (피부 타원 + 귀)
  function drawFaceBase(c, cx, cy, sk) {
    P(c, cx - 8, cy + 1, 2, 2, sk.shade);          // 왼쪽 귀(뒤)
    P(c, cx + 7, cy + 1, 2, 2, sk.base);            // 오른쪽 귀(앞)
    PE(c, cx, cy, 6.7, 6.0, sk.base);
    // 아래쪽 그늘 2줄
    for (let x = cx - 4; x <= cx + 4; x++) {
      const u = (x - cx) / 6.7; const yy = cy + Math.round(6.0 * Math.sqrt(Math.max(0, 1 - u * u)));
      P(c, x, yy - 1, 1, 1, sk.shade);
    }
    // 이마 하이라이트
    P(c, cx - 4, cy - 4, 2, 1, sk.light); P(c, cx - 3, cy - 5, 2, 1, sk.light);
  }

  // 눈 (스타일 0 동그란 / 1 날카로운 / 2 반짝이는 / 3 졸린)
  function drawEyes(c, cx, ey, ec, style, blink) {
    const lx = cx - 5, rx = cx + 2; // 2×3 눈, 좌우 대칭(중심 cx-0.5≈17.5 → cx=18 기준 lx 13, rx 20)
    if (blink) { P(c, lx, ey + 2, 3, 1, '#3a2a20'); P(c, rx, ey + 2, 3, 1, '#3a2a20'); return; }
    const c1 = ec.c1, c2 = ec.c2, cd = shade(ec.c1, -0.35);
    for (const x of [lx, rx]) {
      if (style === 3) { // 졸린 눈: 윗눈꺼풀 내려옴
        P(c, x, ey + 1, 3, 1, '#3a2a20');
        P(c, x, ey + 2, 3, 2, c1); P(c, x + 1, ey + 2, 1, 1, c2);
      } else if (style === 1) { // 날카로운 눈: 눈매가 비스듬
        const outer = x === lx ? x : x + 2;
        P(c, x, ey, 3, 3, c1);
        P(c, x, ey + 1, 3, 1, c2);
        P(c, outer, ey, 1, 1, '#3a2a20'); P(c, x + 1, ey + 2, 1, 1, cd);
        P(c, x + (x === lx ? 1 : 0), ey, 1, 1, '#ffffff');
      } else {
        P(c, x, ey, 3, 3, c1);
        P(c, x, ey, 3, 1, c2);
        P(c, x + (x === lx ? 0 : 1), ey, 1, 1, '#ffffff');   // 반짝임
        P(c, x + 1, ey + 2, 1, 1, cd);
        if (style === 2) P(c, x + (x === lx ? 2 : 0), ey + 2, 1, 1, '#ffffff');
      }
    }
  }

  function drawBrows(c, cx, ey, col, style) {
    if (style === 1) { P(c, cx - 6, ey - 1, 3, 1, col); P(c, cx + 3, ey - 1, 3, 1, col); P(c, cx - 6, ey - 1, 1, 1, col); }
    else { P(c, cx - 6, ey - 1, 3, 1, col); P(c, cx + 3, ey - 1, 3, 1, col); }
  }

  // 머리카락: 공통 캡 + 스타일별 앞머리/뒷머리
  function drawHairBack(c, cx, top, style, hc) { // 머리/몸 뒤에 그리는 부분
    if (style === 2) { // 사이드 포니 (왼쪽 뒤로)
      PE(c, cx - 10, top + 8, 3.4, 5.4, hc.dark); PE(c, cx - 10, top + 7, 2.6, 4.6, hc.main); P(c, cx - 11, top + 4, 2, 1, hc.light);
      P(c, cx - 9, top + 3, 2, 2, '#f0c24a');
    } else if (style === 3) { // 트윈테일
      for (const s of [-1, 1]) {
        PE(c, cx + s * 10, top + 9, 3.0, 5.6, hc.dark); PE(c, cx + s * 10, top + 8, 2.2, 4.8, hc.main);
        P(c, cx + s * 10 - 1, top + 5, 2, 1, hc.light);
        P(c, cx + s * 8 - 1, top + 3, 2, 2, '#f0c24a');
      }
    } else if (style === 5) { // 롱헤어 (뒷머리 길게)
      P(c, cx - 8, top + 2, 16, 16, hc.main); P(c, cx - 8, top + 2, 3, 18, hc.light); P(c, cx + 5, top + 4, 3, 18, hc.dark);
      PE(c, cx, top + 18, 8, 5, hc.main); P(c, cx + 4, top + 16, 4, 6, hc.dark);
    } else if (style === 0) { // 단발: 뒤통수 살짝
      PE(c, cx, top + 5, 8.2, 5.6, hc.dark);
    }
  }

  function drawHairFront(c, cx, top, style, hc) { // top = 머리 맨 윗줄(y). 캡은 top..top+5
    const t = top;
    // 공통 캡 (둥근 사각형 계단)
    P(c, cx - 4, t, 9, 1, hc.main);
    P(c, cx - 6, t + 1, 13, 1, hc.main);
    P(c, cx - 8, t + 2, 17, 4, hc.main);
    // 하이라이트 (왼쪽 위) & 그늘 (오른쪽)
    P(c, cx - 5, t + 1, 4, 1, hc.light); P(c, cx - 7, t + 2, 3, 1, hc.light); P(c, cx - 2, t + 2, 2, 1, hc.light);
    P(c, cx + 5, t + 2, 4, 5, hc.dark); P(c, cx + 4, t + 5, 4, 1, hc.dark);
    // 옆머리 (관자놀이)
    const sideEnd = (style === 1 || style === 4) ? 3 : style === 2 ? 4 : 5;
    P(c, cx - 8, t + 6, 2, sideEnd, hc.main); P(c, cx - 8, t + 5 + sideEnd, 2, 1, hc.dark);
    P(c, cx + 6, t + 6, 2, sideEnd, hc.main); P(c, cx + 7, t + 6, 1, sideEnd, hc.dark);

    const fy = t + 5; // 7 — 앞머리 2줄 (7·8행), 눈썹은 9행
    if (style === 0) {        // 단발: 눈썹 위로 가볍게 내려오는 앞머리
      P(c, cx - 7, fy, 15, 2, hc.main);
      P(c, cx - 6, fy + 2, 2, 1, hc.main); P(c, cx - 1, fy + 2, 2, 1, hc.main); P(c, cx + 4, fy + 2, 2, 1, hc.main);
      P(c, cx + 4, fy + 1, 4, 1, hc.dark);
    } else if (style === 1) { // 뱅헤어: 일자 앞머리
      P(c, cx - 7, fy, 15, 2, hc.main); P(c, cx + 4, fy, 4, 2, hc.dark);
    } else if (style === 2) { // 사이드 포니: 한쪽으로 쓸어 넘김
      P(c, cx - 7, fy, 15, 1, hc.main); P(c, cx - 6, fy + 1, 12, 1, hc.main); P(c, cx + 4, fy + 2, 3, 1, hc.main);
    } else if (style === 3) { // 트윈테일: 가운데 가르마
      P(c, cx - 7, fy, 6, 1, hc.main); P(c, cx + 2, fy, 6, 1, hc.main);
      P(c, cx - 6, fy + 1, 3, 2, hc.main); P(c, cx + 4, fy + 1, 3, 2, hc.dark);
    } else if (style === 4) { // 스파이크
      P(c, cx - 2, t - 2, 2, 3, hc.main); P(c, cx - 6, t - 1, 2, 3, hc.main); P(c, cx + 3, t - 2, 2, 3, hc.light);
      P(c, cx + 6, t, 2, 3, hc.dark); P(c, cx - 8, t + 1, 2, 3, hc.main);
      P(c, cx - 2, t - 2, 1, 1, hc.light);
      P(c, cx - 7, fy, 15, 1, hc.main);
      P(c, cx - 6, fy + 1, 2, 2, hc.main); P(c, cx - 1, fy + 1, 2, 1, hc.main); P(c, cx + 3, fy + 1, 3, 2, hc.main);
    } else if (style === 5) { // 롱헤어: 가르마 앞머리
      P(c, cx - 7, fy, 5, 1, hc.main); P(c, cx + 1, fy, 7, 1, hc.main);
      P(c, cx - 6, fy + 1, 3, 2, hc.main); P(c, cx + 3, fy + 1, 3, 2, hc.dark);
      P(c, cx - 8, t + 6, 2, 8, hc.main); P(c, cx + 6, t + 6, 2, 8, hc.dark);
    }
  }

  // 투구 4종 (top = 머리 맨 윗줄)
  function drawHelmet(c, cx, top, helm) {
    const t = top;
    if (helm === 'cap_cloth') {
      P(c, cx - 4, t - 1, 9, 1, '#5fae52'); P(c, cx - 6, t, 13, 1, '#5fae52'); P(c, cx - 7, t + 1, 15, 1, '#79c866');
      P(c, cx - 8, t + 2, 17, 4, '#4f9a4a'); P(c, cx - 7, t + 1, 5, 1, '#8fd87a');
      P(c, cx - 9, t + 6, 18, 2, '#3d7e3c'); P(c, cx - 9, t + 6, 18, 1, '#5fae52');
      P(c, cx + 5, t - 4, 2, 3, '#fff2cc'); P(c, cx + 7, t - 6, 2, 3, '#ffe6a8'); P(c, cx + 4, t - 1, 3, 1, '#fff2cc');
      P(c, cx - 1, t + 3, 2, 2, '#ffd75a');
    } else if (helm === 'cap_leather') {
      P(c, cx - 4, t, 9, 1, '#a8743f'); P(c, cx - 6, t + 1, 13, 1, '#a8743f'); P(c, cx - 8, t + 2, 17, 4, '#96683c');
      P(c, cx - 7, t + 1, 5, 1, '#c89660'); P(c, cx - 9, t + 6, 18, 2, '#6c4a28'); P(c, cx - 9, t + 6, 18, 1, '#8a5a34');
      P(c, cx - 8, t + 8, 2, 4, '#6c4a28'); P(c, cx + 6, t + 8, 2, 4, '#6c4a28');
      P(c, cx + 3, t + 3, 2, 2, '#ffd75a');
    } else if (helm === 'helm_iron') {
      PE(c, cx, t + 4, 8.6, 5.2, '#8e9bb0'); PE(c, cx, t + 3, 8.4, 4.8, '#c4d0e2');
      P(c, cx - 5, t + 1, 4, 1, '#eef4ff'); P(c, cx - 2, t, 3, 1, '#eef4ff');
      P(c, cx - 9, t + 5, 18, 3, '#9ca9bc'); P(c, cx - 9, t + 5, 18, 1, '#e0e8f4');
      P(c, cx - 1, t - 2, 2, 8, '#f0c24a'); P(c, cx - 2, t - 1, 4, 1, '#ffe28a'); P(c, cx - 1, t - 2, 1, 1, '#fff2b4');
      P(c, cx - 1, t + 6, 2, 2, '#5aa0ff');
      P(c, cx - 9, t + 7, 2, 4, '#8e9bb0'); P(c, cx + 7, t + 7, 2, 4, '#7e8ba0');
    } else if (helm === 'helm_guardian') {
      PE(c, cx, t + 4, 8.8, 5.2, '#3f7a3e'); PE(c, cx, t + 3, 8.6, 4.8, '#5aa852');
      P(c, cx - 5, t + 1, 4, 1, '#9de08a');
      P(c, cx - 9, t + 5, 18, 3, '#e0a832'); P(c, cx - 9, t + 5, 18, 1, '#ffe28a');
      // 뿔 2개
      P(c, cx - 13, t - 2, 3, 3, '#ffe08a'); P(c, cx - 12, t + 1, 3, 2, '#e0b850'); P(c, cx - 14, t - 4, 2, 2, '#fff0b4');
      P(c, cx + 10, t - 2, 3, 3, '#ffe08a'); P(c, cx + 9, t + 1, 3, 2, '#e0b850'); P(c, cx + 12, t - 4, 2, 2, '#fff0b4');
      P(c, cx - 1, t + 2, 2, 2, '#fff2b0');
      P(c, cx - 9, t + 7, 2, 4, '#3f7a3e'); P(c, cx + 7, t + 7, 2, 4, '#356b38');
    }
  }

  // 픽셀 검 (손 기준점 hx,hy 에서 angleDeg 방향으로 뻗는다)
  function drawSword(c, type, hx, hy, angleDeg) {
    if (!type || type === 'none') return;
    const w = WEAPON[type] || WEAPON.wood;
    const a = angleDeg * Math.PI / 180;
    const dx = Math.cos(a), dy = Math.sin(a);
    const px = -dy, py = dx;
    const L = 14;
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
    const headTop = 2 + up;           // 머리카락 맨 윗줄
    const headCy = 11 + up;
    const torY = 19 + up;             // 몸통 첫 줄 (rows 19..27)
    const legY = 28 + up;
    const bootY = 33;
    const climb = anim === 'climb';

    // ---------- 망토 (뒤) ----------
    if (capeC && !climb) {
      const sw = p.capeSway;
      P(x, cx - 7, torY, 14, 4, capeC);
      poly(x, [[cx - 8, torY + 3], [cx + 6, torY + 3], [cx + 4 + sw, 33 + up], [cx - 10 + sw, 33 + up]], shade(capeC, -0.18));
      P(x, cx - 7, torY + 2, 13, 3, capeC);
      P(x, cx - 7, torY, 4, 2, shade(capeC, 0.28));
      P(x, cx - 8 + sw, 31 + up, 12, 2, shade(capeC, -0.32));
    }

    // ---------- 다리 ----------
    const laX = 15 + Math.round(p.legA * 0.7), lbX = 19 + Math.round(p.legB * 0.7);
    const laTop = legY - p.liftA, lbTop = legY - p.liftB;
    if (pantsC) {
      P(x, laX, laTop, 3, 32 - laTop + 1, pantsC); P(x, laX, laTop, 1, 32 - laTop + 1, shade(pantsC, 0.2));
      P(x, lbX, lbTop, 3, 32 - lbTop + 1, shade(pantsC, -0.12));
    }
    if (gear.pants === 'pants_iron') { P(x, laX, laTop + 2, 3, 1, '#dbe4f0'); P(x, lbX, lbTop + 2, 3, 1, '#c2ccda'); }
    // 부츠 (4칸 폭 2개, 발끝 1칸 앞으로)
    const baX = 14 + Math.round(p.legA * 0.8), bbX = 19 + Math.round(p.legB * 0.8);
    const baY = bootY - p.liftA, bbY = bootY - p.liftB;
    P(x, bbX, bbY, 4, 5, shade(bootsC, -0.16)); P(x, bbX, bbY, 4, 1, shade(bootsC, 0.1)); P(x, bbX, bbY + 4, 4, 1, shade(bootsC, -0.4));
    P(x, baX, baY, 4, 5, bootsC); P(x, baX, baY, 4, 1, shade(bootsC, 0.3)); P(x, baX, baY + 4, 4, 1, shade(bootsC, -0.36)); P(x, baX + 4, baY + 3, 1, 2, shade(bootsC, 0.1));
    if (gear.shoes === 'shoes_wind') { P(x, baX + 1, baY + 2, 2, 1, '#d8fff4'); P(x, bbX + 1, bbY + 2, 2, 1, '#c0ece0'); }
    if (gear.shoes === 'shoes_leather') { P(x, baX, baY + 1, 4, 1, shade(bootsC, 0.22)); P(x, bbX, bbY + 1, 4, 1, shade(bootsC, 0.1)); }

    // ---------- 뒤팔 ----------
    const armY = torY + 1;
    if (!climb) {
      const bax = cx - 7, bay = armY + Math.round(p.armSwing * 0.5) - (p.armUp ? 2 : 0);
      P(x, bax, bay, 2, 6, shade(topC.sleeve, -0.16)); P(x, bax, bay + 6, 2, 2, shade(gloveC, -0.12));
    }

    // ---------- 몸통 ----------
    const tX = cx - 5;                // 10 wide: cx-5..cx+4
    const tw = 10 * (0.8 + 0.2 * Math.max(0.5, Math.min(1, p.spin || 1)));
    const ttX = cx - Math.round(tw / 2);
    P(x, ttX, torY, Math.round(tw), 9, topC.main);
    P(x, ttX, torY, Math.round(tw), 1, topC.light);
    P(x, ttX, torY, 1, 9, topC.light);
    P(x, ttX + Math.round(tw) - 1, torY, 1, 9, topC.dark);
    P(x, ttX, torY + 8, Math.round(tw), 1, topC.dark);
    if (isOutfit) {
      if (outfit === 0) { // 여행자 튜닉: 사선 띠 + 주머니
        for (let i = 0; i < 8; i++) P(x, ttX + 1 + Math.floor(i * 0.9), torY + 1 + i, 2, 1, topC.trim);
        P(x, cx + 1, torY + 5, 3, 3, shade(topC.main, -0.3)); P(x, cx + 2, torY + 6, 1, 1, '#ffd75a');
      } else if (outfit === 1) { // 모험가 조끼
        P(x, cx - 1, torY, 2, 8, topC.trim); P(x, ttX, torY, 2, 9, shade(topC.main, -0.2)); P(x, ttX + 8, torY, 2, 9, shade(topC.main, -0.16));
        P(x, cx - 1, torY + 3, 2, 1, '#ffd75a'); P(x, cx - 1, torY + 6, 2, 1, '#ffd75a');
        P(x, cx - 3, torY, 1, 3, topC.trim); P(x, cx + 2, torY, 1, 3, topC.trim);
      } else if (outfit === 2) { // 마을 로브: 아래 자락까지
        P(x, ttX - 2, torY + 6, Math.round(tw) + 4, 6, topC.main); P(x, ttX - 2, torY + 6, 1, 6, topC.light); P(x, ttX + Math.round(tw) + 1, torY + 6, 1, 6, topC.dark);
        P(x, ttX - 2, torY + 11, Math.round(tw) + 4, 1, topC.trim); P(x, cx - 1, torY, 2, 6, topC.trim);
        P(x, ttX - 2, torY + 9, Math.round(tw) + 4, 1, topC.trim);
      } else if (outfit === 3) { // 레인저 재킷
        P(x, ttX - 1, torY, Math.round(tw) + 2, 3, shade(topC.main, -0.22)); P(x, ttX - 1, torY + 3, Math.round(tw) + 2, 1, topC.trim);
        P(x, cx - 2, torY, 2, 2, topC.trim); P(x, cx + 1, torY, 2, 2, topC.trim);
        P(x, cx + 2, torY + 5, 2, 2, topC.trim); P(x, cx - 1, torY + 5, 1, 4, topC.trim);
      } else if (outfit === 4) { // 전사 휘갑
        for (let i = 0; i < 8; i++) { P(x, ttX + 1 + i, torY + 1 + i, 1, 1, '#6e4a28'); P(x, ttX + Math.round(tw) - 2 - i, torY + 1 + i, 1, 1, '#6e4a28'); }
        P(x, cx - 1, torY + 3, 3, 3, '#ffd75a'); P(x, cx, torY + 4, 1, 1, '#fff2b0');
      } else if (outfit === 5) { // 학자 코트
        P(x, ttX, torY, Math.round(tw), 1, topC.trim); P(x, cx - 1, torY + 1, 2, 8, topC.trim);
        P(x, cx - 2, torY, 2, 2, shade(topC.main, -0.36)); P(x, cx + 2, torY + 3, 1, 1, topC.trim); P(x, cx + 2, torY + 6, 1, 1, topC.trim);
        P(x, ttX - 2, torY + 7, 2, 5, topC.main); P(x, ttX + Math.round(tw), torY + 7, 2, 5, shade(topC.main, -0.2));
      }
    } else if (gear.top === 'top_iron' || gear.top === 'top_guardian') {
      P(x, cx - 1, torY + 1, 2, 7, topC.trim); P(x, ttX, torY + 5, Math.round(tw), 1, topC.trim);
      P(x, ttX, torY, 4, 3, topC.light); P(x, ttX + Math.round(tw) - 4, torY, 4, 3, topC.main);
      P(x, ttX + 1, torY + 2, 6, 1, 'rgba(255,255,255,.4)');
      if (gear.top === 'top_guardian') { P(x, cx - 3, torY + 3, 2, 2, '#ffe07a'); P(x, cx + 2, torY + 3, 2, 2, '#ffe07a'); }
    } else if (gear.top === 'top_leather') {
      P(x, cx - 3, torY + 1, 1, 7, topC.trim); P(x, cx + 3, torY + 1, 1, 7, topC.trim); P(x, cx - 3, torY + 3, 7, 1, topC.trim);
      P(x, cx - 1, torY + 4, 3, 2, shade(topC.main, -0.2));
    } else {
      P(x, cx - 3, torY, 7, 1, topC.trim); P(x, cx - 1, torY + 4, 2, 1, topC.trim);
    }
    // 벨트
    if (!(isOutfit && outfit === 2)) {
      P(x, ttX, torY + 5, Math.round(tw), 2, '#5c3a20'); P(x, cx - 1, torY + 5, 2, 2, '#f0c24a'); P(x, cx - 1, torY + 5, 1, 1, '#fff0b0');
    }
    // 목걸이
    if (gear.necklace) { P(x, cx - 2, torY, 4, 1, gear.necklace === 'neck_silver' ? '#dfe7f4' : '#b07a3c'); P(x, cx - 1, torY + 1, 2, 1, gear.necklace === 'neck_silver' ? '#ffffff' : '#e0b060'); }

    // ---------- 머리 ----------
    if (climb) {
      // 뒤통수 (오르기)
      PE(x, cx, headCy, 6.7, 6.2, hc.main);
      P(x, cx - 5, headCy - 5, 4, 1, hc.light); P(x, cx + 3, headCy - 3, 3, 4, hc.dark);
      PE(x, cx, headTop + 5, 8.2, 5.6, hc.main); P(x, cx - 6, headTop + 2, 4, 1, hc.light);
      drawHairBack(x, cx, headTop, hs, hc);
    } else {
      drawHairBack(x, cx, headTop, hs, hc);
      drawFaceBase(x, cx, headCy, sk);
      const ey = headCy - 1; // rows 11..13
      drawEyes(x, cx, ey, ec, es, p.blink || anim === 'hurt');
      drawBrows(x, cx, ey, hc.dark, es);
      // 볼터치
      P(x, cx - 6, ey + 3, 1, 1, '#ffb0a4'); P(x, cx + 5, ey + 3, 1, 1, '#ffb0a4');
      // 입
      if (anim === 'attack' || anim === 'q' || anim === 'e' || anim === 'r') { P(x, cx - 1, ey + 4, 2, 2, '#8a3a2e'); P(x, cx - 1, ey + 5, 1, 1, '#ff9a90'); }
      else if (p.blink) P(x, cx - 1, ey + 5, 2, 1, '#8a3a2e');
      else P(x, cx - 1, ey + 5, 2, 1, '#a05a44');
      // 앞머리 / 투구
      if (gear.helmet) drawHelmet(x, cx, headTop, gear.helmet); else drawHairFront(x, cx, headTop, hs, hc);
    }

    // ---------- 방패 (방어 자세) ----------
    if (p.shield) {
      const sx = cx + 5, sy = torY - 1;
      P(x, sx, sy, 9, 13, '#e0b84a'); P(x, sx + 1, sy + 1, 7, 11, '#f4e0a0'); P(x, sx + 2, sy + 2, 5, 9, '#5f9ad8');
      P(x, sx + 3, sy + 3, 3, 3, '#9fd0f8'); P(x, sx + 4, sy + 2, 1, 9, '#f4e0a0'); P(x, sx + 2, sy + 5, 5, 1, '#f4e0a0');
      P(x, sx, sy, 9, 1, '#fff0c0'); P(x, sx, sy + 12, 9, 1, '#a8802c');
    }

    // ---------- 검 + 앞팔 ----------
    if (!climb) {
      const hx = cx + 7 + p.wOffX, hy = torY + 8 + p.wOffY;
      // 손 (앞팔 + 장갑)
      const shx = cx + 5, shy = armY + (p.armUp ? -2 : 0);
      P(x, cx + 5, shy, 2, 5, topC.sleeve); P(x, cx + 5, shy, 1, 5, shade(topC.sleeve, 0.2));
      P(x, cx + 4, shy + 4, 4, 3, gloveC);
      if (gear.gloves === 'gloves_iron') P(x, cx + 4, shy + 4, 4, 1, '#e8f0fa');
      drawSword(x, gear.weapon, hx, hy, p.wAngle);
      // 손이 검 위에 오도록 한 번 더
      P(x, cx + 4, shy + 4, 4, 3, gloveC);
      if (gear.gloves === 'gloves_iron') P(x, cx + 4, shy + 4, 4, 1, '#e8f0fa');
      if (gear.ring) P(x, cx + 6, shy + 5, 1, 1, gear.ring === 'ring_ruby' ? '#e84a5a' : (gear.ring === 'ring_guard' ? '#5aa0e0' : '#e8a04a'));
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
  //  NPC 8명 — 저마다 다른 실루엣·복장·소품·색
  // ============================================================
  function npcBase(c, o) {
    // o: { bob, sk, hair, hs, top, pants, boots, glove, beard, short }
    const cx = AX + 0, up = o.bob || 0;
    const headTop = 2 + up + (o.short ? 1 : 0), headCy = 11 + up + (o.short ? 1 : 0);
    const torY = 19 + up + (o.short ? 1 : 0);
    const legY = 28 + up + (o.short ? 1 : 0);
    const bootY = 33;
    if (o.behind) o.behind(c, cx, up);
    // 다리 · 부츠
    const pc = o.pants, bc = o.boots;
    P(c, 15, legY, 3, 33 - legY, pc); P(c, 15, legY, 1, 33 - legY, shade(pc, 0.2));
    P(c, 19, legY, 3, 33 - legY, shade(pc, -0.14));
    P(c, 19, bootY, 4, 5, shade(bc, -0.16)); P(c, 19, bootY, 4, 1, shade(bc, 0.1)); P(c, 19, bootY + 4, 4, 1, shade(bc, -0.4));
    P(c, 14, bootY, 4, 5, bc); P(c, 14, bootY, 4, 1, shade(bc, 0.3)); P(c, 14, bootY + 4, 4, 1, shade(bc, -0.36)); P(c, 18, bootY + 3, 1, 2, shade(bc, 0.1));
    // 몸통
    const tc = o.top;
    const tw = o.wide ? 12 : 10, tx = cx - Math.round(tw / 2);
    P(c, tx, torY, tw, 9, tc.main); P(c, tx, torY, tw, 1, tc.light); P(c, tx, torY, 1, 9, tc.light);
    P(c, tx + tw - 1, torY, 1, 9, tc.dark); P(c, tx, torY + 8, tw, 1, tc.dark);
    if (o.torso) o.torso(c, cx, torY, tw, tx);
    // 뒤팔
    if (!o.noArmL) { P(c, tx - 3, torY + 1, 3, 6, shade(tc.sleeve || tc.main, -0.15)); P(c, tx - 3, torY + 7, 3, 2, shade(o.sk.shade, 0)); }
    // 머리
    if (o.behindHead) o.behindHead(c, cx, headTop);
    drawHairBack(c, cx, headTop, o.hs, o.hair);
    drawFaceBase(c, cx, headCy, o.sk);
    const ey = headCy - 1;
    drawEyes(c, cx, ey, o.eyeC || { c1: '#4a3e3a', c2: '#7c6c64' }, o.es || 0, o.blink);
    if (o.brows !== false) drawBrows(c, cx, ey, o.hair.dark, o.es || 0);
    P(c, cx - 6, ey + 3, 1, 1, '#ffb0a4'); P(c, cx + 5, ey + 3, 1, 1, '#ffb0a4');
    if (o.beard) {
      // 수염: 입 주변 ~ 턱 아래
      P(c, cx - 4, ey + 3, 8, 1, o.beard); P(c, cx - 3, ey + 4, 7, 1, o.beard); P(c, cx - 2, ey + 5, 5, 2, o.beard);
      P(c, cx - 4, ey + 3, 8, 1, o.beardL || o.beard);
      P(c, cx - 1, ey + 3, 2, 1, '#8a3a2e');
    } else {
      P(c, cx - 1, ey + 5, 2, 1, o.mouth || '#a05a44');
    }
    if (o.face) o.face(c, cx, ey);
    if (o.helmet) o.helmet(c, cx, headTop); else drawHairFront(c, cx, headTop, o.hs, o.hair);
    if (o.head) o.head(c, cx, headTop);
    // 앞팔 + 소품
    if (o.front) o.front(c, cx, torY, tc);
    else { P(c, cx + 5, torY + 1, 2, 5, tc.sleeve || tc.main); P(c, cx + 4, torY + 5, 4, 3, o.glove || o.sk.base); }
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
        bob, sk, hair, hs: 2, top, pants: '#3a4870', boots: '#4a3a2a', glove: '#e8e4d8', beard: null,
        torso(c2, cx, ty) {
          P(c2, cx - 5, ty, 3, 2, '#f0c24a'); P(c2, cx + 3, ty, 3, 2, '#d8a832'); // 금 견장
          P(c2, cx - 1, ty, 2, 8, '#f0c24a'); P(c2, cx - 1, ty + 3, 2, 1, '#fff2b0');
          P(c2, cx, ty + 6, 2, 2, '#f0c24a'); // 단추
          P(c2, cx - 5, ty + 5, 10, 2, '#5c3a20'); P(c2, cx - 1, ty + 5, 2, 2, '#f0c24a');
        },
        behind(c2, cx, up) { // 허리 검집
          P(c2, cx - 7, 29 + up, 2, 6, '#c8a04a'); P(c2, cx - 7, 30 + up, 1, 5, '#e8d8a8');
        },
        front(c2, cx, ty, tc2) {
          P(c2, cx + 5, ty + 1, 2, 5, tc2.sleeve); P(c2, cx + 4, ty + 5, 4, 3, '#e8e4d8');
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
          P(c2, cx - 2, ty + 1, 4, 7, '#fff4dc'); P(c2, cx - 2, ty + 5, 4, 3, '#f2e4c0'); // 앞치마
          P(c2, cx - 5, ty, 10, 1, '#fff4dc'); P(c2, cx - 1, ty, 2, 1, '#7fc874');
          P(c2, cx - 5, ty + 5, 10, 1, '#3c7c40');
        },
        behind(c2, cx, up) { // 드레스 자락
          P(c2, cx - 7, 27 + up, 14, 6, '#5aa85a'); P(c2, cx - 7, 27 + up, 1, 6, '#7fc874'); P(c2, cx + 6, 27 + up, 1, 6, '#3c7c40'); P(c2, cx - 7, 32 + up, 14, 1, '#fff2d6');
        },
        head(c2, cx, top) { // 깃 모자
          P(c2, cx - 6, top - 1, 12, 2, '#4f9a4a'); P(c2, cx - 7, top + 1, 15, 2, '#6cb860'); P(c2, cx - 6, top - 1, 5, 1, '#8fd87a');
          P(c2, cx + 6, top - 5, 2, 4, '#fff2cc'); P(c2, cx + 8, top - 7, 2, 3, '#ffe6a8');
          P(c2, cx - 1, top, 2, 2, '#ffd75a');
        },
      });
    },
    // 대장장이 벤 — 넓은 어깨 · 갈색 수염 · 붉은 앞치마 · 망치
    ben(c, f) {
      const bob = [0, 0, -1, 0][f % 4];
      const hair = { main: '#5a3a22', light: '#8a5c38', dark: '#3a2212' };
      const sk = { base: '#f2c092', shade: '#d09668', light: '#fcdeb8' };
      const top = { main: '#8a5c3a', light: '#b07c52', dark: '#5e3a22', trim: '#c8a06a', sleeve: '#e8d8c0' };
      return npcBase(c, {
        bob, sk, hair, hs: 4, top, pants: '#5a4636', boots: '#3e2c1e', glove: '#8a5a32', wide: true, beard: '#7a5230', beardL: '#9c7046', es: 1,
        eyeC: { c1: '#4a3418', c2: '#8a6438' },
        torso(c2, cx, ty) {
          P(c2, cx - 4, ty + 2, 8, 7, '#b0553c'); P(c2, cx - 4, ty + 2, 8, 1, '#c86a4c'); P(c2, cx - 4, ty + 6, 8, 2, '#8a3e2c'); // 앞치마
          P(c2, cx - 4, ty + 1, 1, 2, '#b0553c'); P(c2, cx + 3, ty + 1, 1, 2, '#b0553c');
          P(c2, cx - 5, ty + 1, 2, 2, '#e8d8c0'); P(c2, cx + 4, ty + 1, 2, 2, '#d8c8b0');
        },
        front(c2, cx, ty) { // 망치
          P(c2, cx + 4, ty + 5, 4, 3, '#e8d8c0'); P(c2, cx + 6, ty - 2, 2, 8, '#8a5c34'); P(c2, cx + 4, ty - 5, 7, 4, '#9aa4b2'); P(c2, cx + 4, ty - 5, 7, 1, '#d0d8e2'); P(c2, cx + 4, ty - 2, 7, 1, '#6e7884');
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
          P(c2, cx - 5, ty, 10, 1, '#e0c25a'); P(c2, cx - 1, ty + 1, 2, 7, '#e0c25a'); P(c2, cx - 5, ty + 8, 10, 1, '#e0c25a');
          P(c2, cx - 4, ty + 2, 2, 2, '#8e72c0'); P(c2, cx + 2, ty + 2, 2, 2, '#5a3e8a');
        },
        behind(c2, cx, up) { // 로브 자락
          P(c2, cx - 7, 26 + up, 14, 7, '#6a4f9a'); P(c2, cx - 7, 26 + up, 1, 7, '#8e72c0'); P(c2, cx + 6, 26 + up, 1, 7, '#4a3470'); P(c2, cx - 7, 32 + up, 14, 1, '#e0c25a');
        },
        face(c2, cx, ey) { // 둥근 안경
          P(c2, cx - 7, ey, 7, 1, '#f0c24a'); P(c2, cx - 7, ey + 3, 6, 1, '#f0c24a'); P(c2, cx - 7, ey, 1, 4, '#f0c24a'); P(c2, cx - 1, ey, 1, 4, '#f0c24a');
          P(c2, cx + 1, ey, 7, 1, '#f0c24a'); P(c2, cx + 2, ey + 3, 5, 1, '#f0c24a'); P(c2, cx + 1, ey, 1, 4, '#f0c24a'); P(c2, cx + 7, ey, 1, 4, '#f0c24a');
        },
        head(c2, cx, top2) { // 학자 모자
          P(c2, cx - 8, top2 - 1, 17, 2, '#4a3470'); P(c2, cx - 5, top2 - 4, 11, 3, '#6a4f9a'); P(c2, cx - 3, top2 - 6, 7, 2, '#7e62b0');
          P(c2, cx - 5, top2 - 3, 4, 1, '#b88ce8'); P(c2, cx - 1, top2 - 1, 2, 1, '#e0c25a');
        },
        front(c2, cx, ty) { // 초록 물약 플라스크
          P(c2, cx + 4, ty + 5, 4, 3, '#e8dcc0'); P(c2, cx + 5, ty + 2, 3, 4, '#8a5a34'); P(c2, cx + 4, ty + 3, 5, 4, '#5ac07a'); P(c2, cx + 5, ty + 4, 1, 2, '#c8f8d8');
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
          P(c2, cx - 1, ty + 1, 2, 7, '#e0b850'); P(c2, cx - 5, ty + 5, 10, 1, '#e0b850'); P(c2, cx - 5, ty, 10, 1, '#e0b850');
          P(c2, cx - 4, ty + 2, 2, 2, '#fffaf0'); P(c2, cx - 2, ty + 5, 1, 1, '#c89a3a');
        },
        behind(c2, cx, up) { // 긴 로브 자락
          P(c2, cx - 7, 26 + up, 14, 7, '#f4ecd8'); P(c2, cx - 7, 26 + up, 1, 7, '#d4c6a4'); P(c2, cx + 6, 26 + up, 1, 7, '#c2b28e'); P(c2, cx - 7, 32 + up, 14, 1, '#e0b850');
        },
        front(c2, cx, ty) { // 지팡이 + 금 장식
          P(c2, cx + 5, ty + 4, 3, 3, '#ffe0c4'); P(c2, cx + 8, 16 + bob, 2, 21, '#96683c'); P(c2, cx + 8, 16 + bob, 1, 21, '#b98a58');
          P(c2, cx + 7, 13 + bob, 4, 4, '#ffd45a'); P(c2, cx + 8, 14 + bob, 2, 2, '#fff6c8'); P(c2, cx + 7, 13 + bob, 4, 1, '#fff0a0');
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
          P(c2, cx - 4, ty + 2, 8, 7, '#a8703c'); P(c2, cx - 4, ty + 2, 8, 1, '#c48a52'); P(c2, cx - 4, ty + 5, 8, 1, '#7e5230'); // 가죽 앞치마
          P(c2, cx - 1, ty + 5, 3, 2, '#6e4628'); P(c2, cx, ty + 5, 1, 1, '#f0c24a');
          P(c2, cx - 4, ty, 1, 2, '#c8483a'); P(c2, cx + 3, ty, 1, 2, '#c8483a');
        },
        head(c2, cx, top2) { // 빨간 두건
          P(c2, cx - 7, top2 + 3, 15, 2, '#d0503c'); P(c2, cx - 7, top2 + 3, 15, 1, '#f07a62'); P(c2, cx + 6, top2 + 4, 4, 3, '#b8382a'); P(c2, cx + 8, top2 + 3, 2, 2, '#d0503c');
        },
        front(c2, cx, ty) { // 원형 방패
          PE(c2, cx + 8, ty + 5, 6.5, 6.5, '#8e9cb0'); PE(c2, cx + 8, ty + 5, 5.2, 5.2, '#c4cedc'); PE(c2, cx + 8, ty + 5, 2.4, 2.4, '#f0c24a');
          P(c2, cx + 6, ty + 2, 2, 1, '#eef4fc'); P(c2, cx + 4, ty + 1, 2, 2, '#fff2dc');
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
        bob, sk, hair, hs: 1, top, pants: '#4c7a48', boots: '#5e3c22', glove: sk.base, short: true, es: 2,
        eyeC: { c1: '#5a3a20', c2: '#a87840' },
        behind(c2, cx, up) { // 배낭
          P(c2, cx - 9, 21 + up, 6, 9, '#8a6238'); P(c2, cx - 9, 21 + up, 6, 1, '#b08a58'); P(c2, cx - 9, 26 + up, 6, 1, '#644424');
          P(c2, cx - 9, 26 + up, 5, 1, '#84b074');
        },
        torso(c2, cx, ty) {
          P(c2, cx - 4, ty + 1, 1, 7, '#8a6238'); P(c2, cx + 3, ty + 1, 1, 7, '#8a6238'); P(c2, cx - 5, ty + 4, 10, 1, '#6a4424'); P(c2, cx - 1, ty + 4, 2, 1, '#ffd75a');
        },
        head(c2, cx, top2) { // 버섯 갓
          PE(c2, cx, top2 + 2, 10.5, 6.2, '#bf4e26'); PE(c2, cx, top2 + 1, 10.2, 5.6, '#e8703c');
          P(c2, cx - 7, top2 - 2, 4, 1, '#ff9a62'); P(c2, cx - 2, top2 - 4, 5, 1, '#ff9a62');
          P(c2, cx - 6, top2 + 2, 3, 2, '#fff4e0'); P(c2, cx + 3, top2 - 1, 3, 2, '#fff4e0'); P(c2, cx, top2 + 3, 2, 2, '#fff4e0');
          P(c2, cx - 10, top2 + 5, 21, 1, '#f8e8c8');
        },
        front(c2, cx, ty) { // 나무 지팡이 + 잎
          P(c2, cx + 5, ty + 4, 3, 3, '#ffe6d0'); P(c2, cx + 8, 15 + bob, 2, 22, '#96683c'); P(c2, cx + 8, 15 + bob, 1, 22, '#c89a66');
          P(c2, cx + 8, 12 + bob, 4, 3, '#7cc46e'); P(c2, cx + 10, 11 + bob, 2, 1, '#a8e08a');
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
          poly(c2, [[cx - 7, 20 + up], [cx + 6, 20 + up], [cx + 8 + sw, 33], [cx - 6 + sw, 33]], '#425c40');
          P(c2, cx - 7, 20 + up, 13, 3, '#5c8058'); P(c2, cx - 6 + sw, 31, 14, 2, '#2c4230');
          line(c2, cx - 5, 31 + up, cx + 8, 2 + up, '#8a6238', 2); line(c2, cx + 6, 4 + up, cx + 9, 2 + up, '#c8d4e4', 2); P(c2, cx + 5, 5 + up, 3, 2, '#eef4ff');
        },
        torso(c2, cx, ty) {
          P(c2, cx - 5, ty, 10, 2, '#f09a62'); P(c2, cx - 5, ty, 10, 1, '#f8b47c'); P(c2, cx + 4, ty + 1, 3, 2, '#d4783e'); // 스카프
          P(c2, cx - 1, ty + 2, 2, 1, '#d4783e'); P(c2, cx - 5, ty + 2, 10, 1, '#5c8058');
        },
        face(c2, cx, ey) { // 고글 (이마 위, 머리카락에 얹음)
          P(c2, cx - 6, 5 + bob, 5, 3, '#8a6238'); P(c2, cx + 2, 5 + bob, 5, 3, '#7a5630');
          P(c2, cx - 5, 6 + bob, 3, 2, '#bfe6fa'); P(c2, cx + 3, 6 + bob, 3, 2, '#bfe6fa'); P(c2, cx - 5, 6 + bob, 1, 1, '#ffffff');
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
  //  초상화 — 머리 부분을 정수 배율로 확대 (16×16 → zoom 배)
  // ------------------------------------------------------------
  A.portrait = function (lookId, zoom) {
    zoom = zoom || 4;
    const gbk = lookId === 'hero' ? [AK.ART_GEAR ? Object.values(AK.ART_GEAR).join(',') : '', JSON.stringify(AK.ART_LOOK || {})].join('|') : '';
    const key = 'pt|' + lookId + '|' + zoom + '|' + gbk;
    if (heroCache.has(key)) return heroCache.get(key);
    const Z = zoom * 16;
    const [c, x] = mk(Z, Z);
    x.imageSmoothingEnabled = false;
    // 배경 판 (파스텔 + 테두리)
    P(x, 0, 0, Z, Z, '#f6e6c4'); P(x, 0, 0, Z, Math.max(1, zoom), '#fbf2dc'); P(x, 0, Z - Math.max(1, zoom), Z, Math.max(1, zoom), '#e2cfa4');
    P(x, 0, 0, Math.max(1, zoom), Z, '#fbf2dc'); P(x, Z - Math.max(1, zoom), 0, Math.max(1, zoom), Z, '#dcc79a');
    let fr;
    if (lookId === 'hero') fr = A.heroFrame('idle', 0, AK.ART_GEAR || A.defaultGear(AK.ART_LOOK), AK.ART_LOOK);
    else if (lookId === 'morgan') fr = null;
    else fr = A.npcFrame(lookId, 0);
    if (fr) x.drawImage(fr, AX - 8, 2, 16, 16, 0, 0, Z, Z);
    heroCache.set(key, c);
    return c;
  };

  // ============================================================
  //  몬스터 7종 — 발 중심 원점, 버퍼 픽셀
  // ============================================================
  function monSlime(c, t, o) {
    const hop = o.state === 'move' ? Math.max(0, Math.sin(o.animT * 7)) : Math.max(0, Math.sin(t / 500)) * 0.4;
    const lift = Math.round(hop * 4);
    const sq = hop > 0.55 ? 1 : 0;
    const w = 8 + sq, h = 8 - sq;
    // 그림자
    P(c, -8 + sq, -1, 16 - sq * 2, 2, 'rgba(30,20,10,.25)');
    // 몸통 (돔)
    PE(c, 0, -2 - lift - h + 2, w, h, '#4f9e4a');
    PE(c, 0, -3 - lift - h + 2, w - 1, h - 1, '#74d15c');
    P(c, -w + 2, -lift - h * 2 + 1, 4, 3, '#a6ef86'); P(c, -w + 2, -lift - h * 2 + 1, 2, 1, '#d0ffb8');
    // 풀잎 새싹
    P(c, -1, -lift - h * 2 - 1, 2, 4, '#3f8a3e');
    P(c, 1, -lift - h * 2 - 4, 4, 3, '#7fd86a'); P(c, 1, -lift - h * 2 - 4, 2, 1, '#b4f49a');
    // 얼굴
    const ey = -lift - h * 2 + 6;
    P(c, -5, ey, 2, 3, '#1f3a1c'); P(c, 3, ey, 2, 3, '#1f3a1c');
    P(c, -5, ey, 1, 1, '#a8f08a'); P(c, 3, ey, 1, 1, '#a8f08a');
    P(c, -7, ey + 3, 2, 1, '#ffb0a4'); P(c, 5, ey + 3, 2, 1, '#ffb0a4');
    P(c, -2, ey + 4, 4, 1, '#245a22'); P(c, -1, ey + 5, 2, 1, '#245a22');
  }
  function monSnail(c, t, o) {
    const st = o.state === 'attack' ? 2 : Math.round(Math.sin(t / 700)) > 0 ? 1 : 0;
    P(c, -10, -1, 22, 2, 'rgba(30,20,10,.25)');
    // 몸통 (기어가는 발)
    PE(c, -4 + st, -4, 10, 4, '#d8b87c'); PE(c, -4 + st, -5, 9.5, 3.4, '#f2dba6'); P(c, -12 + st, -6, 5, 2, '#fff0cc');
    // 더듬이
    P(c, -13 + st, -14, 2, 9, '#e0c088'); P(c, -6 + st, -16, 2, 10, '#e0c088');
    P(c, -14 + st, -16, 4, 4, '#3a2a1e'); P(c, -13 + st, -15, 2, 2, '#ffffff'); P(c, -13 + st, -14, 1, 1, '#3a2a1e');
    P(c, -7 + st, -18, 4, 4, '#3a2a1e'); P(c, -6 + st, -17, 2, 2, '#ffffff'); P(c, -6 + st, -16, 1, 1, '#3a2a1e');
    // 껍질 (나선)
    PE(c, 4, -10, 9, 9, '#b85524'); PE(c, 4, -11, 8, 8, '#f2964c'); PE(c, 3, -13, 5, 4, '#ffd28c');
    P(c, 1, -9, 3, 2, '#b85524'); P(c, 4, -12, 4, 1, '#b85524'); P(c, 5, -8, 4, 2, '#b85524'); P(c, 8, -11, 2, 3, '#b85524'); P(c, 4, -6, 3, 2, '#c2602a');
    P(c, 0, -14, 3, 2, '#ffe4b8');
  }
  function monMushroom(c, t, o) {
    const bob = Math.round(Math.sin(t / 480));
    const shoot = o.state === 'attack' ? 1 : 0;
    P(c, -9, -1, 18, 2, 'rgba(30,20,10,.25)');
    // 줄기
    P(c, -5, -15 + bob, 10, 15, '#e0cba4'); P(c, -5, -15 + bob, 10, 1, '#fff2d8'); P(c, -5, -15 + bob, 2, 15, '#f4e4c4'); P(c, 3, -15 + bob, 2, 15, '#c8b08a');
    // 얼굴
    P(c, -4, -8 + bob, 2, 3, '#3a2418'); P(c, 2, -8 + bob, 2, 3, '#3a2418'); P(c, -4, -8 + bob, 1, 1, '#c89a6a'); P(c, 2, -8 + bob, 1, 1, '#c89a6a');
    P(c, -6, -5 + bob, 2, 1, '#ffb0a4'); P(c, 4, -5 + bob, 2, 1, '#ffb0a4');
    P(c, -1, -5 + bob, 2, 2, '#8a3a2a');
    // 갓
    const cy = -15 + bob - (shoot ? 1 : 0);
    PE(c, 0, cy - 3, 12, 8, '#a83a2c');
    PE(c, 0, cy - 4, 11, 7.4, '#e8563e');
    P(c, -7, cy - 9, 5, 2, '#ff8a6c'); P(c, -4, cy - 10, 4, 1, '#ff9a7c');
    // 갓 밑단
    P(c, -9, cy + 2, 18, 2, '#c23a2c'); P(c, -8, cy + 2, 16, 1, '#f4e2c0');
    // 점박이
    P(c, -7, cy - 4, 3, 2, '#fff3df'); P(c, 1, cy - 7, 4, 3, '#fff3df'); P(c, 6, cy - 3, 3, 2, '#fff3df'); P(c, -1, cy, 2, 2, '#fff3df');
    P(c, 1, cy - 7, 2, 1, '#ffe0c0');
  }
  function monWolf(c, t, o) {
    const run = o.state === 'move' || o.state === 'charge';
    const ph = run ? o.animT * 16 : t / 300;
    const bob = run ? Math.round(Math.sin(ph) * 1.2) : 0;
    const lunge = o.state === 'attack' ? 3 : 0;
    P(c, -12, -1, 26, 2, 'rgba(30,20,10,.25)');
    // 꼬리
    poly(c, [[-11, -12 + bob], [-18, -19 + bob], [-17, -22 + bob], [-13, -19 + bob], [-9, -14 + bob]], '#6b7e9c');
    P(c, -18, -22 + bob, 3, 2, '#d0dcf0');
    // 다리 4개
    const lo = run ? [Math.round(Math.sin(ph) * 2), Math.round(Math.sin(ph + 3.14) * 2), Math.round(Math.sin(ph + 3.14) * 2), Math.round(Math.sin(ph) * 2)] : [0, 0, 0, 0];
    P(c, -9 + lo[0], -7 + bob, 3, 7, '#6b7e9c'); P(c, -9 + lo[0], -1, 5, 2, '#4a566c');
    P(c, 6 + lo[3], -7 + bob, 3, 7, '#8297b6'); P(c, 6 + lo[3], -1, 5, 2, '#4a566c');
    P(c, -3 + lo[1], -7 + bob, 3, 7, '#8297b6');
    // 몸통
    PE(c, 0, -12 + bob, 12, 7, '#5f7492'); PE(c, 0, -13 + bob, 11.4, 6.4, '#7d92b2');
    P(c, -8, -15 + bob, 8, 2, '#a4b4d0');
    P(c, -5, -9 + bob, 10, 3, '#e8f0fc'); P(c, -4, -9 + bob, 8, 2, '#f4f8ff');
    // 머리
    const hx = 10 + lunge, hy = -16 + bob;
    // 귀
    poly(c, [[hx - 5, hy - 5], [hx - 5, hy - 12], [hx, hy - 5]], '#6f84a4');
    poly(c, [[hx + 2, hy - 5], [hx + 5, hy - 12], [hx + 7, hy - 4]], '#8196b6');
    P(c, hx - 4, hy - 9, 2, 3, '#f4a8b4'); P(c, hx + 4, hy - 10, 2, 3, '#f4a8b4');
    // 얼굴
    PE(c, hx + 1, hy, 7, 6.5, '#647a98'); PE(c, hx + 1, hy - 0.5, 6.4, 6, '#8196b6');
    P(c, hx + 1, hy - 5, 4, 2, '#acbcd8');
    // 주둥이
    P(c, hx + 4, hy + 1, 6, 4, '#dbe6f6'); P(c, hx + 4, hy + 1, 6, 1, '#f4f8ff');
    P(c, hx + 9, hy + 2, 2, 2, '#2f3440');
    P(c, hx + 4, hy + 5, 4, 1, '#3a3340');
    P(c, hx + 5, hy + 5, 1, 2, '#ffffff'); P(c, hx + 7, hy + 5, 1, 2, '#ffffff');
    // 눈
    const angry = o.state === 'attack' || o.state === 'windup';
    P(c, hx - 1, hy - 2, 2, 2, angry ? '#ff6a4a' : '#243040'); P(c, hx - 1, hy - 2, 1, 1, angry ? '#ffd0a0' : '#9fd0ff');
    P(c, hx - 3, hy - 4, 4, 1, '#3a4a66');
    P(c, hx - 5, hy + 1, 2, 1, '#ffb0c0');
  }
  function monHedgehog(c, t, o) {
    const rolling = o.state === 'move' || o.state === 'attack';
    P(c, -9, -1, 18, 2, 'rgba(30,20,10,.25)');
    if (rolling) {
      const ang = (o.animT || t / 1000) * 14;
      PE(c, 0, -7, 7.4, 7.4, '#8e5a2c'); PE(c, 0, -7.4, 6.6, 6.6, '#b67c44');
      for (let i = 0; i < 8; i++) {
        const a = ang + i * Math.PI / 4;
        poly(c, [[Math.cos(a) * 5 + Math.cos(a + 1.57) * 2, -7 + Math.sin(a) * 5 + Math.sin(a + 1.57) * 2], [Math.cos(a) * 9.6, -7 + Math.sin(a) * 9.6], [Math.cos(a) * 5 - Math.cos(a + 1.57) * 2, -7 + Math.sin(a) * 5 - Math.sin(a + 1.57) * 2]], i % 2 ? '#8e5a2c' : '#a86e3a');
      }
      PE(c, 0, -8, 3, 2.4, '#d8a468');
    } else {
      // 등가시
      for (let i = 0; i < 5; i++) { const sx = -8 + i * 3; poly(c, [[sx, -12], [sx + 1.5, -19], [sx + 3, -12]], i % 2 ? '#8a5a2c' : '#a86e3a'); }
      PE(c, -2, -9, 9, 6.4, '#7a4a26'); PE(c, -2, -9.4, 8.4, 5.8, '#b67c44'); P(c, -7, -13, 5, 2, '#d8a468');
      // 얼굴
      PE(c, 6, -8, 5.2, 5.2, '#f2d4a6'); PE(c, 6, -8.4, 4.6, 4.6, '#fff0d4');
      P(c, 4, -10, 2, 2, '#33241a'); P(c, 4, -10, 1, 1, '#c89a6a');
      P(c, 10, -8, 2, 2, '#3a2a1e'); P(c, 10, -8, 1, 1, '#fff');
      P(c, 2, -6, 2, 1, '#ffb0a4');
      P(c, 6, -4, 3, 1, '#8a4a36');
      P(c, 1, -1, 4, 2, '#f2d4a6'); P(c, 6, -1, 4, 2, '#e8c494');
    }
  }
  function monGolem(c, t, o) {
    const armUp = o.state === 'windup' ? 6 : 0;
    const bob = o.state === 'move' ? (Math.round(Math.sin((o.animT || 0) * 6)) + 1) / 2 : 0;
    P(c, -12, -1, 24, 2, 'rgba(30,20,10,.25)');
    const by = -bob;
    // 다리
    P(c, -9, -7 + by, 7, 7, '#646d79'); P(c, -9, -7 + by, 7, 1, '#8f99a6'); P(c, 2, -7 + by, 7, 7, '#5a636f'); P(c, 2, -7 + by, 7, 1, '#7e8894');
    // 몸통
    P(c, -11, -22 + by, 22, 16, '#646d79'); P(c, -11, -22 + by, 20, 14, '#8f99a6'); P(c, -11, -22 + by, 20, 2, '#bcc6d2'); P(c, -11, -22 + by, 2, 14, '#a8b2c0');
    P(c, -8, -20 + by, 4, 3, '#6c9a52'); P(c, -7, -21 + by, 3, 2, '#8fd070'); // 이끼
    // 핵 (발광)
    P(c, -3, -15 + by, 6, 6, '#c87a20'); P(c, -2, -14 + by, 4, 4, '#ffc45a'); P(c, -2, -14 + by, 2, 2, '#fff4b0');
    // 머리
    P(c, -7, -31 + by, 14, 10, '#646d79'); P(c, -7, -31 + by, 12, 8, '#9aa4b0'); P(c, -7, -31 + by, 12, 2, '#c4ceda');
    P(c, -4, -27 + by, 2, 2, '#ffe07a'); P(c, 2, -27 + by, 2, 2, '#ffe07a'); P(c, -4, -27 + by, 1, 1, '#fff6c8'); P(c, 2, -27 + by, 1, 1, '#fff6c8');
    // 팔
    const ay = by;
    P(c, -17, -20 + ay - armUp, 6, 12, '#7e8894'); P(c, -17, -20 + ay - armUp, 6, 2, '#a8b2c0');
    P(c, -18, -9 + ay - armUp, 8, 7, '#8f99a6'); P(c, -18, -9 + ay - armUp, 8, 2, '#bcc6d2'); P(c, -18, -3 + ay - armUp, 8, 1, '#646d79');
    P(c, 11, -20 + ay - armUp, 6, 12, '#6e7884'); P(c, 11, -20 + ay - armUp, 6, 2, '#98a2ae');
    P(c, 10, -9 + ay - armUp, 8, 7, '#7e8894'); P(c, 10, -9 + ay - armUp, 8, 2, '#aab4c0'); P(c, 10, -3 + ay - armUp, 8, 1, '#5a636f');
    if (o.state === 'windup') { P(c, 10, -30 + ay, 8, 8, '#8f99a6'); P(c, 10, -30 + ay, 8, 2, '#bcc6d2'); }
  }
  function monBat(c, t, o) {
    const flap = Math.round(Math.sin(t / 110));
    const wy = flap * 3;
    const cx = 0, cy = -9;
    // 날개
    poly(c, [[cx - 3, cy - 2], [cx - 9, cy - 6 - wy], [cx - 14, cy - 4 - wy], [cx - 11, cy - 1 - wy * 0.5], [cx - 12, cy + 2], [cx - 6, cy + 1], [cx - 3, cy + 3]], '#543a86');
    poly(c, [[cx - 3, cy - 2], [cx - 8, cy - 5 - wy], [cx - 12, cy - 4 - wy], [cx - 8, cy], [cx - 4, cy + 1]], '#7a58b0');
    poly(c, [[cx + 2, cy - 2], [cx + 8, cy - 6 - wy], [cx + 13, cy - 4 - wy], [cx + 10, cy - 1 - wy * 0.5], [cx + 11, cy + 2], [cx + 5, cy + 1], [cx + 2, cy + 3]], '#543a86');
    poly(c, [[cx + 2, cy - 2], [cx + 7, cy - 5 - wy], [cx + 11, cy - 4 - wy], [cx + 7, cy], [cx + 3, cy + 1]], '#7a58b0');
    // 몸통
    PE(c, cx, cy, 4.6, 5, '#553c88'); PE(c, cx, cy - 0.4, 4, 4.4, '#7c5cb4');
    // 귀
    P(c, cx - 4, cy - 8, 2, 3, '#6c4aa4'); P(c, cx + 2, cy - 8, 2, 3, '#6c4aa4'); P(c, cx - 4, cy - 7, 1, 1, '#f6a8c8'); P(c, cx + 2, cy - 7, 1, 1, '#f6a8c8');
    // 눈 · 송곳니
    P(c, cx - 3, cy - 1, 2, 2, '#ffd84a'); P(c, cx + 1, cy - 1, 2, 2, '#ffd84a'); P(c, cx - 3, cy - 1, 1, 1, '#fff6c8'); P(c, cx + 1, cy - 1, 1, 1, '#fff6c8');
    P(c, cx - 2, cy + 2, 1, 2, '#ffffff'); P(c, cx + 1, cy + 2, 1, 2, '#ffffff');
    P(c, cx - 5, cy + 1, 2, 1, '#ffb0c0'); P(c, cx + 3, cy + 1, 2, 1, '#ffb0c0');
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
  //  보스 — 고목의 수호자 모르가 (픽셀, 발 중심 원점, ~96×130 버퍼px)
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

    // ---- 뿌리 ----
    PE(c, -28, -4, 20, 7, '#4f331d'); PE(c, 28, -4, 20, 7, '#4a301c'); PE(c, 0, -6, 26, 8, '#5b3b21');
    PE(c, -28, -5, 18, 5, '#5c3b26'); PE(c, 28, -5, 18, 5, '#573720'); PE(c, 0, -7, 24, 6, '#6b4728');

    // ---- 몸통 ----
    P(c, -24, -96, 48, 94, '#6b4528');
    P(c, -24, -96, 10, 94, '#8f623c'); P(c, -22, -96, 4, 92, '#a97a50');
    P(c, 14, -96, 10, 94, '#573620');
    P(c, -26, -22, 52, 10, '#7d5230'); P(c, -26, -22, 52, 2, '#966640');
    // 껍질 결 (성기게)
    P(c, -10 + sway, -84, 14, 2, '#5c3a20'); P(c, 2 + sway, -70, 16, 2, '#5c3a20'); P(c, -14, -58, 12, 2, '#5c3a20');
    P(c, 6, -94, 2, 14, '#5c3a20');
    // 옹이
    PE(c, 15, -34, 5, 6, '#3f2815'); PE(c, 15, -34, 2.6, 3.4, '#5c3b26');
    // 이끼 패치
    P(c, -20, -74, 9, 4, '#6c9c44'); P(c, -19, -75, 6, 2, '#8cc66a');
    P(c, 8, -52, 8, 3, '#6c9c44'); P(c, 9, -53, 5, 1, '#8cc66a');
    // 2페이즈 균열
    if (phase >= 2 && alive) {
      const g = 0.75 + 0.25 * Math.sin(t / 240);
      c.globalAlpha = g;
      P(c, -16, -66, 2, 10, '#ff8a4a'); P(c, -12, -58, 6, 2, '#ff8a4a'); P(c, -8, -68, 2, 8, '#ff8a4a');
      P(c, 8, -48, 2, 8, '#ff8a4a'); P(c, 6, -42, 6, 2, '#ff8a4a');
      P(c, -6, -30, 2, 6, '#ff8a4a'); P(c, -4, -26, 4, 2, '#ff8a4a');
      c.globalAlpha = 1;
    }

    // ---- 얼굴 ----
    // 눈두덩
    P(c, -21, -82, 16, 12, '#24160c'); P(c, 5, -82, 16, 12, '#24160c');
    P(c, -20, -81, 14, 10, '#3a2a1a'); P(c, 6, -81, 14, 10, '#3a2a1a');
    // 눈
    P(c, -17, -79, 9, 6, eyeC); P(c, 8, -79, 9, 6, eyeC);
    P(c, -17, -79, 9, 2, eyeHi); P(c, 8, -79, 9, 2, eyeHi);
    P(c, -13, -77, 3, 3, '#24160c'); P(c, 11, -77, 3, 3, '#24160c');
    if (phase >= 2 && alive) { P(c, -16, -74, 3, 2, '#ff8a4a'); P(c, 10, -74, 3, 2, '#ff8a4a'); }
    // 눈썹 능선
    poly(c, [[-23, -85], [-5, -88], [-5, -84], [-22, -81]], '#3f2815');
    poly(c, [[23, -85], [5, -88], [5, -84], [22, -81]], '#3f2815');
    // 입
    P(c, -13, -60, 26, 9, '#24160c'); P(c, -11, -59, 22, 3, '#3a2a1a');
    if (alive) {
      P(c, -10, -60, 4, 4, '#f0e0b0'); P(c, 6, -60, 4, 4, '#f0e0b0'); P(c, -2, -60, 4, 3, '#f0e0b0');
      if (phase >= 2) { P(c, -8, -55, 3, 4, '#fff4c8'); P(c, 5, -55, 3, 4, '#fff4c8'); }
    }
    // 이끼 수염
    PE(c, -15, -48, 9, 6, '#5f8a3c'); PE(c, 15, -48, 9, 6, '#5f8a3c'); PE(c, 0, -45, 12, 6, '#6c9c44');
    PE(c, -17, -50, 6, 4, '#8cbd58'); PE(c, 8, -42, 6, 4, '#54803a');

    // ---- 팔 ----
    const drawArm = (sgn, dy) => {
      const sx = sgn * 24, sy = -68;
      const ex = sgn * 40, ey = -44 + dy;
      line(c, sx, sy, ex, ey, '#3a2614', 13);
      line(c, sx, sy, ex, ey, sgn < 0 ? '#8a5d38' : '#7c5332', 11);
      line(c, sx, sy - 3, ex, ey - 3, sgn < 0 ? '#a97a50' : '#96683f', 3);
      // 손
      PE(c, ex + sgn * 2, ey + 3, 8, 8, sgn < 0 ? '#8a5d38' : '#7c5332');
      PE(c, ex + sgn * 1, ey + 1, 5, 4, sgn < 0 ? '#a97a50' : '#96683f');
      P(c, ex - 1, ey + 8, 2, 3, '#5c3b26'); P(c, ex + sgn * 5, ey + 7, 2, 3, '#5c3b26');
      // 이끼 어깨
      PE(c, sx + sgn * 2, sy - 6, 6, 4, '#6c9c44'); PE(c, sx + sgn * 2, sy - 7, 4, 2, '#8cc66a');
    };
    drawArm(-1, armL);
    drawArm(1, armR);

    // ---- 가지뿔 (수관 뒤) ----
    line(c, -22, -108, -34, -130, '#3a2614', 5); line(c, -22, -108, -34, -130, '#8a5d38', 3);
    line(c, -29, -121, -42, -124, '#3a2614', 4); line(c, -29, -121, -42, -124, '#8a5d38', 2);
    line(c, 22, -108, 34, -130, '#3a2614', 5); line(c, 22, -108, 34, -130, '#8a5d38', 3);
    line(c, 29, -121, 42, -124, '#3a2614', 4); line(c, 29, -121, 42, -124, '#8a5d38', 2);
    PE(c, -43, -124, 3, 2, '#f2a84c'); PE(c, 43, -124, 3, 2, '#f2a84c');
    PE(c, -35, -131, 3, 2, '#f2a84c'); PE(c, 35, -131, 3, 2, '#f2a84c');

    // ---- 가을빛 수관 ----
    PE(c, -30, -100, 22, 14, '#b45626'); PE(c, 30, -100, 22, 14, '#b45626');
    PE(c, -16, -108, 20, 13, '#c9682e'); PE(c, 16, -108, 20, 13, '#c9682e');
    PE(c, 0, -114, 24, 14, '#d9772f');
    PE(c, -10, -118, 14, 9, '#e8923c'); PE(c, 12, -117, 13, 8, '#e8923c');
    PE(c, 0, -122, 10, 6, '#f2aa50');
    P(c, -22, -112, 8, 3, '#f2aa50'); P(c, 16, -106, 6, 2, '#e8923c');
    P(c, -6, -126, 6, 2, '#f8bd6a'); P(c, 8, -123, 4, 2, '#f8bd6a');
    // 늘어진 덩굴
    P(c, -26 + sway, -90, 3, 8, '#6c9c44'); P(c, -27 + sway, -83, 5, 3, '#8cc66a');
    P(c, 24 + sway, -90, 3, 8, '#d0742e'); P(c, 23 + sway, -83, 5, 3, '#f0a04a');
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
    const potion = (body, hi, cork) => {
      I(11, 7, 10, 4, cork); I(12, 4, 8, 3, '#c8a070');
      PE(x, 16, 19, 9, 9, body); PE(x, 14, 16, 4, 4, hi); I(10, 15, 12, 3, 'rgba(255,255,255,.4)');
      I(13, 12, 6, 3, '#fff6d8'); I(11, 10, 10, 2, '#ffe8b0');
    };
    if (k === 'potion_red') potion('#e2564e', '#ff9a8a', '#8a5a34');
    else if (k === 'potion_red_big') { potion('#d83a5a', '#ff9ab0', '#f0c84a'); I(19, 8, 5, 5, '#ffd76a'); }
    else if (k === 'potion_blue') potion('#3f8fe0', '#9fd4ff', '#8a5a34');
    else if (k === 'potion_blue_big') { potion('#3a5ae0', '#a0b8ff', '#f0c84a'); I(19, 8, 5, 5, '#ffd76a'); }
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

  A.buildTiles = function () { A.tiles = {}; };
})();
