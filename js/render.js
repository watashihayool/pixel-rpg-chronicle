// ============================================================
//  모험왕국 v2.2.0 — 클린 픽셀 월드 렌더러
//  · 논리 버퍼 480×270 (16:9) 에 정수 픽셀만 그린 뒤 1280×720 로 니어리스트 확대
//  · 모든 텍스트(이름표·힌트·데미지 숫자)는 고해상도 캔버스에 선명하게 얹는다
// ============================================================
(function () {
  const AK = window.AK;
  const A = AK.Art, G = AK.G;
  const R = AK.Render = {};
  const LW = 480, LH = 270, TB = 24, SC = 0.75;
  const K = 1280 / LW;                      // 버퍼px → 화면px 배율 (2.666…)
  const OUT = '#33241a';
  const FONT = '"Pretendard","Noto Sans CJK KR","Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
  const P = A.P, PE = A.PE, poly = A.poly, line = A.line, hash = A.hash, shade = A.shade, ring = A.ring;

  const buf = document.createElement('canvas'); buf.width = LW; buf.height = LH;
  const b = buf.getContext('2d'); b.imageSmoothingEnabled = false;
  let m = null;            // 메인(1280×720) 컨텍스트
  let texts = [];          // 고해상도 텍스트 레이어 큐
  let camW = { x: 0, y: 0, bx: 0, by: 0, t: 0 };

  // 월드 px → 버퍼 화면 px
  const BX = (wx) => Math.round(wx * SC - camW.bx);
  const BY = (wy) => Math.round(wy * SC - camW.by);

  function addText(text, x, y, px, color, opt) {
    opt = opt || {};
    texts.push({ text, x, y, px, color, bold: opt.bold || 800, align: opt.align || 'center', stroke: opt.stroke === undefined ? 'rgba(28,18,10,.92)' : opt.stroke, sw: opt.sw });
  }

  // 버퍼에 픽셀 라벨 판을 그리고, 글자는 고해상도 레이어에 예약
  function label(bx, by, text, px, opt) {
    opt = opt || {};
    m.font = `${opt.bold || 800} ${px}px ${FONT}`;
    const tw = m.measureText(text).width / K;
    const h = opt.h || 10;
    const w = Math.ceil(tw) + 6;
    const x = Math.round(bx - w / 2), y = Math.round(by - h / 2);
    const ln = opt.line || '#2b1d14', bg = opt.bg || '#f8ecd2';
    P(b, x + 1, y, w - 2, h, ln); P(b, x, y + 1, w, h - 2, ln);
    P(b, x + 1, y + 1, w - 2, h - 2, bg);
    if (opt.shade) P(b, x + 1, y + h - 2, w - 2, 1, opt.shade);
    texts.push({ text, x: Math.round(bx) * K, y: Math.round(by) * K + K * 0.52, px, color: opt.color || '#3a2818', bold: opt.bold || 800, align: 'center', stroke: null });
  }

  // ============================================================
  //  소품 스프라이트 (정적 프리렌더 캐시)
  // ============================================================
  const propCache = new Map();
  function cached(key, make) {
    if (propCache.has(key)) return propCache.get(key);
    const v = make();
    propCache.set(key, v);
    return v;
  }
  const OLF = (c, pts) => { for (let i = 0; i < pts.length; i++) { const a = pts[i], d = pts[(i + 1) % pts.length]; line(c, a[0], a[1], d[0], d[1], OUT, 1); } };

  function makeHouse(pr, TH) {
    const W = pr.w * TB, H = (pr.h - 1) * TB + 16;
    const M = 8, TOP = 26;
    const cw = W + M * 2, ch = H + TOP + 4;
    const [c, x] = A.mk(cw, ch);
    const x0 = M, y1 = ch - 4;
    const roofH = Math.round(H * 0.42);
    const wallTop = y1 - (H - roofH);
    const cx = x0 + W / 2;
    // 벽
    P(x, x0 + 1, wallTop, W - 2, y1 - wallTop, pr.wall);
    P(x, x0 + 1, wallTop, W - 2, 2, shade(pr.wall, 0.3));
    P(x, x0 + 1, y1 - 4, W - 2, 4, shade(pr.wall, -0.18));
    P(x, x0 + 1, wallTop, 2, y1 - wallTop, shade(pr.wall, 0.14));
    P(x, x0 + W - 3, wallTop, 2, y1 - wallTop, shade(pr.wall, -0.16));
    // 벽 외곽선
    P(x, x0 + 1, y1, W - 2, 1, OUT);
    P(x, x0, wallTop, 1, y1 - wallTop, OUT); P(x, x0 + W - 1, wallTop, 1, y1 - wallTop, OUT);
    // 벽돌 결 (성기게)
    for (let i = 0; i < Math.floor(W / 40); i++) {
      const bxp = x0 + 10 + ((i * 37) % (W - 30)), byp = wallTop + 8 + ((i * 13) % Math.max(6, (y1 - wallTop - 20)));
      P(x, bxp, byp, 8, 1, shade(pr.wall, -0.08));
    }
    // 문 (아치형 계단)
    const doorW = 14, doorH = Math.min(26, Math.round(H * 0.34));
    const dx = Math.round(cx - doorW / 2), dy = y1 - doorH;
    P(x, dx, dy, doorW, doorH, OUT);
    P(x, dx + 1, dy + 1, doorW - 2, doorH - 1, '#9a6a3c');
    P(x, dx + 1, dy + 1, doorW - 2, 2, '#b9844e'); P(x, dx + 1, dy + 1, 2, doorH - 1, '#b9844e'); P(x, dx + doorW - 3, dy + 1, 2, doorH - 1, '#7a5230');
    P(x, dx, dy, 1, 1, OUT); P(x, dx + doorW - 1, dy, 1, 1, OUT);
    P(x, dx + doorW - 5, dy + Math.round(doorH * 0.55), 2, 2, '#ffd75a');
    // 문 앞 디딤돌
    P(x, dx - 2, y1, doorW + 4, 2, '#cdb992'); P(x, dx - 2, y1 + 1, doorW + 4, 1, '#94805e');
    // 창문
    for (const sgn of [-1, 1]) {
      const wx = Math.round(cx + sgn * W * 0.30 - 8), wy = wallTop + 11;
      P(x, wx - 1, wy - 1, 18, 16, OUT);
      P(x, wx, wy, 16, 14, '#fff4d8');
      P(x, wx + 2, wy + 2, 12, 10, '#8fd0ec'); P(x, wx + 2, wy + 2, 5, 2, '#d8f4fc'); P(x, wx + 2, wy + 4, 2, 3, '#d8f4fc');
      P(x, wx + 7, wy + 2, 2, 10, '#fff4d8'); P(x, wx + 2, wy + 6, 12, 2, '#fff4d8');
      P(x, wx + 2, wy + 8, 5, 1, '#b8e4f8');
      P(x, wx - 1, wy + 13, 18, 2, '#c99a62'); P(x, wx - 1, wy + 14, 18, 1, '#8a6238');
      // 창문 화분 (잎 + 꽃 송이)
      if (wx > x0 + 1 && wx + 16 < x0 + W - 1) {
        P(x, wx - 1, wy + 15, 18, 3, '#8a5a34'); P(x, wx - 1, wy + 15, 18, 1, '#b9844e'); P(x, wx + 8, wy + 17, 2, 1, '#5e3c22');
        P(x, wx + 2, wy + 13, 2, 2, '#4f9e48'); P(x, wx + 5, wy + 12, 2, 2, '#ff9cbc'); P(x, wx + 6, wy + 12, 1, 1, '#ffe27a');
        P(x, wx + 11, wy + 13, 2, 2, '#4f9e48'); P(x, wx + 13, wy + 12, 2, 2, '#ffe27a'); P(x, wx + 14, wy + 12, 1, 1, '#fff6d8');
      }
    }
    // 지붕 (계단 사다리꼴)
    const ridgeHalf = Math.round(W * 0.27);
    const roofTop = wallTop - roofH;
    const roofPts = [[x0 - 3, wallTop + 3], [Math.round(cx - ridgeHalf), roofTop], [Math.round(cx + ridgeHalf), roofTop], [x0 + W + 2, wallTop + 3]];
    poly(x, roofPts, pr.roof);
    // 지붕 명암
    P(x, Math.round(cx - ridgeHalf), roofTop, ridgeHalf * 2, 2, shade(pr.roof, 0.3));
    P(x, Math.round(cx - ridgeHalf * 0.6), roofTop + 2, Math.round(ridgeHalf * 1.2), 2, shade(pr.roof, 0.16));
    // 처마 그늘
    P(x, x0 - 1, wallTop, W + 2, 3, shade(pr.roof, -0.24));
    // 기와 줄 (가로 3줄 + 세로 이음매 성기게)
    for (let r = 1; r <= 3; r++) {
      const yy = roofTop + Math.round(roofH * 0.27 * r);
      for (let k = -6; k <= 6; k++) {
        const tx2 = Math.round(cx + k * Math.max(9, W / 14) + (r % 2) * 4);
        if (tx2 < x0 || tx2 > x0 + W - 3) continue;
        P(x, tx2, yy, 3, 1, shade(pr.roof, -0.18));
        if (tx2 + 3 < x0 + W - 2) P(x, tx2 + 3, yy, 1, 2, shade(pr.roof, -0.1));
      }
    }
    // 지붕 다락 창 (작은 둥근 창)
    if (roofH >= 16 && W >= 64) {
      const awx = Math.round(cx) - 4, awy = roofTop + Math.round(roofH * 0.42);
      P(x, awx - 1, awy - 1, 10, 10, OUT); P(x, awx, awy, 8, 8, '#fff4d8'); P(x, awx + 1, awy + 1, 6, 6, '#8fd0ec');
      P(x, awx + 3, awy + 1, 2, 6, '#fff4d8'); P(x, awx + 1, awy + 3, 6, 2, '#fff4d8'); P(x, awx + 1, awy + 1, 2, 2, '#d8f4fc');
    }
    OLF(x, roofPts);
    P(x, x0 - 3, wallTop + 3, W + 5, 1, OUT);
    P(x, Math.round(cx - ridgeHalf), roofTop - 1, ridgeHalf * 2, 1, shade(pr.roof, 0.5));
    // 간판 (상점·길드)
    if (['shop_weapon', 'shop_armor', 'smith', 'guild', 'apothecary'].includes(pr.kind)) {
      const sx = Math.round(cx) - 8, sy = wallTop + 4;
      P(x, sx - 1, sy - 1, 18, 14, OUT); P(x, sx, sy, 16, 12, '#fff3d8'); P(x, sx, sy + 10, 16, 2, '#e0c89a');
      if (pr.kind === 'shop_weapon') { line(x, sx + 3, sy + 9, sx + 11, sy + 2, '#9aa8bc', 2); line(x, sx + 4, sy + 5, sx + 6, sy + 8, '#c8a04a', 1); }
      else if (pr.kind === 'shop_armor') { P(x, sx + 5, sy + 2, 6, 5, '#6a9ee0'); P(x, sx + 6, sy + 7, 4, 2, '#4a7ec0'); P(x, sx + 7, sy + 4, 2, 2, '#f0c84a'); }
      else if (pr.kind === 'smith') { P(x, sx + 4, sy + 3, 8, 3, '#9aa4b2'); P(x, sx + 6, sy + 3, 4, 1, '#d8e0ea'); P(x, sx + 7, sy + 6, 2, 3, '#7a5230'); P(x, sx + 4, sy + 8, 8, 2, '#8a94a2'); }
      else if (pr.kind === 'apothecary') { P(x, sx + 6, sy + 2, 4, 2, '#8a5a34'); P(x, sx + 5, sy + 4, 6, 6, '#6fc46a'); P(x, sx + 6, sy + 5, 2, 2, '#c8f8c0'); }
      else { poly(x, [[sx + 8, sy + 2], [sx + 12, sy + 6], [sx + 8, sy + 10], [sx + 4, sy + 6]], '#f0c24a'); P(x, sx + 7, sy + 5, 2, 2, '#fff2b0'); }
    }
    // 굴뚝 (대장간·약국)
    if (pr.kind === 'smith' || pr.kind === 'apothecary') {
      const chx = Math.round(cx + W * 0.30), chy = roofTop - 8;
      P(x, chx - 1, chy - 1, 12, 18, OUT); P(x, chx, chy, 10, 16, '#a89a90'); P(x, chx, chy, 3, 16, '#c4b6aa'); P(x, chx + 7, chy, 3, 16, '#8a7c72'); P(x, chx - 2, chy - 3, 14, 4, '#8a7c72'); P(x, chx - 2, chy - 3, 14, 1, OUT);
      P(x, chx, chy + 4, 10, 1, '#8a7c72'); P(x, chx, chy + 9, 10, 1, '#8a7c72'); P(x, chx + 4, chy + 5, 1, 4, '#7e7068'); P(x, chx + 2, chy + 10, 1, 4, '#7e7068');
    }
    return { c, ax: Math.round(cx), ay: y1 };
  }

  function makeTree(theme, s) {
    const TH = A.THEMES[theme] || A.THEMES.village;
    const w = Math.ceil(36 * s), h = Math.ceil(44 * s);
    const [c, x] = A.mk(w, h);
    const cx = Math.round(w / 2), gy = h - 2;
    const trunkH = Math.round(13 * s);
    // 그림자
    P(x, cx - Math.round(9 * s), gy, Math.round(18 * s), 2, 'rgba(28,20,10,.22)');
    // 줄기
    P(x, cx - 2, gy - trunkH, 5, trunkH, TH.trunk); P(x, cx - 2, gy - trunkH, 2, trunkH, TH.trunkL); P(x, cx + 2, gy - trunkH, 1, trunkH, TH.trunkD);
    P(x, cx - 4, gy - 3, 9, 3, TH.trunk); P(x, cx - 4, gy - 3, 9, 1, TH.trunkL); P(x, cx + 2, gy - 2, 3, 2, TH.trunkD);
    // 잎 덩어리 (아래 그늘 → 본색 → 하이라이트)
    PE(x, cx, gy - trunkH - Math.round(8 * s), Math.round(15 * s), Math.round(11 * s), TH.leafD);
    PE(x, cx, gy - trunkH - Math.round(11 * s), Math.round(14 * s), Math.round(10 * s), TH.leaf);
    PE(x, cx - Math.round(4 * s), gy - trunkH - Math.round(14 * s), Math.round(8 * s), Math.round(5 * s), TH.leafL);
    P(x, cx - Math.round(6 * s), gy - trunkH - Math.round(18 * s), Math.max(2, Math.round(4 * s)), Math.max(1, Math.round(2 * s)), shade(TH.leafL, 0.22));
    // 잎 덩어리 포인트 (작은 덩어리 + 반짝 잎 + 열매/꽃)
    PE(x, cx + Math.round(5 * s), gy - trunkH - Math.round(13 * s), Math.round(5 * s), Math.round(4 * s), TH.leafL);
    PE(x, cx + Math.round(7 * s), gy - trunkH - Math.round(9 * s), Math.round(4 * s), Math.round(3 * s), shade(TH.leaf, -0.16));
    P(x, cx - Math.round(2 * s), gy - trunkH - Math.round(16 * s), Math.max(1, Math.round(2 * s)), Math.max(1, Math.round(2 * s)), shade(TH.leafL, 0.4));
    P(x, cx + Math.round(5 * s), gy - trunkH - Math.round(15 * s), Math.max(1, Math.round(2 * s)), Math.max(1, Math.round(2 * s)), shade(TH.leafL, 0.34));
    if (s >= 0.8) { P(x, cx + Math.round(1 * s), gy - trunkH - Math.round(12 * s), 2, 2, '#ff6a5a'); P(x, cx - Math.round(7 * s), gy - trunkH - Math.round(10 * s), 2, 2, '#ff9cbc'); }
    // 줄기 밑 풀숲
    P(x, cx - Math.round(6 * s), gy - 1, Math.max(2, Math.round(3 * s)), 2, TH.grassD); P(x, cx + Math.round(4 * s), gy - 1, Math.max(2, Math.round(3 * s)), 2, TH.grass);
    return { c: A.addOutline(c, OUT), ax: cx, ay: gy };
  }

  function makeBigMushroom(theme, s, col) {
    const w = Math.ceil(40 * s), h = Math.ceil(40 * s);
    const [c, x] = A.mk(w, h);
    const cx = Math.round(w / 2), gy = h - 2;
    const stemH = Math.round(17 * s), sw = Math.max(5, Math.round(7 * s));
    P(x, cx - Math.round(11 * s), gy, Math.round(22 * s), 2, 'rgba(28,20,10,.22)');
    P(x, cx - Math.round(sw / 2), gy - stemH, sw, stemH, '#ecd8b2'); P(x, cx - Math.round(sw / 2), gy - stemH, 2, stemH, '#fff2d6'); P(x, cx + Math.round(sw / 2) - 2, gy - stemH, 2, stemH, '#cdb48c');
    PE(x, cx - Math.round(sw / 2) + 2, gy - 2, Math.round(sw / 2) + 1, 2, '#ecd8b2');
    // 갓
    const cy = gy - stemH - Math.round(3 * s);
    PE(x, cx, cy, Math.round(13 * s), Math.round(8.6 * s), shade(col, -0.22));
    PE(x, cx, cy - 1, Math.round(12.4 * s), Math.round(7.8 * s), col);
    PE(x, cx - Math.round(5 * s), cy - Math.round(4 * s), Math.round(6 * s), Math.round(3 * s), shade(col, 0.32));
    // 밑단 크림
    P(x, cx - Math.round(11 * s), cy + Math.round(2 * s), Math.round(22 * s), Math.max(1, Math.round(2 * s)), '#f8ecd0');
    // 점박이
    const sp = Math.max(2, Math.round(2.4 * s));
    P(x, cx - Math.round(9 * s), cy - Math.round(3 * s), sp + 1, sp, '#fff5e2'); P(x, cx - Math.round(1 * s), cy - Math.round(6 * s), sp + 1, sp, '#fff5e2'); P(x, cx + Math.round(6 * s), cy - Math.round(2 * s), sp, sp, '#fff5e2'); P(x, cx - Math.round(3 * s), cy + Math.round(0 * s), sp, sp - 1, '#fff5e2');
    P(x, cx - Math.round(8 * s), cy - Math.round(3 * s), 1, 1, '#ffffff'); P(x, cx, cy - Math.round(6 * s), 1, 1, '#ffffff');
    // 갓 광택 줄 + 줄기 밑 풀
    P(x, cx - Math.round(6 * s), cy - Math.round(5 * s), Math.max(2, Math.round(4 * s)), 1, shade(col, 0.5));
    P(x, cx - Math.round(sw / 2) - 2, gy - 1, 3, 2, '#5fae52'); P(x, cx + Math.round(sw / 2) - 1, gy - 1, 3, 2, '#4f9e48');
    return { c: A.addOutline(c, OUT), ax: cx, ay: gy };
  }

  function makeBigTree(theme) {
    const TH = A.THEMES[theme] || A.THEMES.nest;
    const w = 150, h = 186;
    const [c, x] = A.mk(w, h);
    const cx = 75, gy = h - 6;
    // 그림자
    PE(x, cx, gy, 54, 8, 'rgba(28,16,8,.28)');
    // 뿌리
    PE(x, cx - 34, gy - 3, 26, 9, '#5c3b26'); PE(x, cx + 34, gy - 3, 26, 9, '#52331f'); PE(x, cx, gy - 4, 34, 11, '#6b4528');
    // 몸통
    poly(x, [[cx - 26, gy], [cx - 22, gy - 104], [cx + 22, gy - 104], [cx + 28, gy]], '#7c5236');
    P(x, cx - 22, gy - 100, 10, 96, '#9c6e4e'); P(x, cx + 14, gy - 100, 8, 96, '#5c3b26');
    for (let i = 0; i < 4; i++) { P(x, cx - 12 + (i % 2) * 18, gy - 22 - i * 20, 3, 12, '#5c3b26'); }
    // 구멍(옹이)
    PE(x, cx + 10, gy - 38, 5, 6, '#3f2815'); PE(x, cx + 10, gy - 38, 2, 3, '#5c3b26');
    // 가을빛 수관
    PE(x, cx - 42, gy - 104, 28, 20, '#b45626'); PE(x, cx + 44, gy - 104, 28, 20, '#b45626');
    PE(x, cx, gy - 112, 46, 28, '#c9682e');
    PE(x, cx - 22, gy - 122, 28, 18, '#e3843a'); PE(x, cx + 22, gy - 122, 26, 16, '#e3843a');
    PE(x, cx, gy - 132, 26, 14, '#f0a04a'); PE(x, cx - 2, gy - 140, 14, 6, '#f8bd6a');
    P(x, cx - 40, gy - 122, 12, 4, '#f0a04a'); P(x, cx + 28, gy - 118, 10, 3, '#e3843a');
    // 늘어진 잎 뭉치
    for (const [lx, ly, col] of [[-34, -82, '#e08a3c'], [28, -80, '#d9772f'], [-4, -76, '#f0a04a']]) { P(x, cx + lx, gy + ly - 14, 2, 12, '#6c4a2c'); PE(x, cx + lx, gy + ly, 5, 4, col); PE(x, cx + lx, gy + ly - 1, 3, 2, shade(col, 0.25)); }
    return { c: A.addOutline(c, OUT), ax: cx, ay: gy };
  }

  function makeWell() {
    const [c, x] = A.mk(36, 56);
    const cx = 18, gy = 54;
    PE(x, cx, gy - 1, 14, 2, 'rgba(28,20,10,.25)');
    // 기둥
    P(x, cx - 11, gy - 30, 3, 30, '#8a5e3a'); P(x, cx - 11, gy - 30, 1, 30, '#a8784e');
    P(x, cx + 8, gy - 30, 3, 30, '#7a5232'); P(x, cx + 10, gy - 30, 1, 30, '#5e3e24');
    // 지붕
    poly(x, [[cx - 16, gy - 30], [cx, gy - 42], [cx + 16, gy - 30], [cx + 13, gy - 27], [cx - 13, gy - 27]], '#c05d40');
    P(x, cx - 13, gy - 30, 26, 2, '#e07a56'); P(x, cx - 2, gy - 42, 4, 2, '#e07a56');
    // 돌 우물
    P(x, cx - 12, gy - 20, 24, 19, '#a8a08e'); P(x, cx - 12, gy - 20, 24, 2, '#d2cab8'); P(x, cx - 12, gy - 20, 3, 19, '#c4bcaa'); P(x, cx + 9, gy - 20, 3, 19, '#8c8576');
    P(x, cx - 8, gy - 17, 16, 5, '#3f6f9c'); P(x, cx - 6, gy - 17, 8, 1, '#8fd0f8');
    P(x, cx - 12, gy - 20, 24, 1, OUT); P(x, cx - 12, gy - 9, 24, 1, '#8c8576'); P(x, cx - 12, gy - 6, 24, 1, '#8c8576');
    // 밧줄 + 양동이
    P(x, cx - 1, gy - 29, 2, 8, '#8a6a48'); P(x, cx - 5, gy - 23, 10, 7, '#b07a48'); P(x, cx - 5, gy - 23, 10, 1, '#d4a06a'); P(x, cx - 5, gy - 18, 10, 2, '#8a5a30');
    return { c: A.addOutline(c, OUT), ax: cx, ay: gy };
  }

  function makeSign() {
    const [c, x] = A.mk(30, 30);
    const cx = 15, gy = 28;
    P(x, cx - 1, gy - 14, 3, 14, '#8a5e3a'); P(x, cx - 1, gy - 14, 1, 14, '#a8784e');
    P(x, cx - 12, gy - 26, 25, 14, '#e0c088'); P(x, cx - 12, gy - 26, 25, 2, '#f6dcae'); P(x, cx - 12, gy - 14, 25, 2, '#b99460');
    P(x, cx - 12, gy - 26, 1, 14, OUT); P(x, cx + 12, gy - 26, 1, 14, OUT); P(x, cx - 12, gy - 27, 25, 1, OUT); P(x, cx - 12, gy - 13, 25, 1, OUT);
    P(x, cx - 8, gy - 22, 6, 2, '#8a6a48'); P(x, cx + 2, gy - 19, 6, 2, '#8a6a48');
    return { c: A.addOutline(c, OUT), ax: cx, ay: gy };
  }

  function makeBench() {
    const [c, x] = A.mk(32, 16);
    const gy = 14;
    P(x, 4, gy - 4, 3, 4, '#5e4024'); P(x, 25, gy - 4, 3, 4, '#5e4024');
    P(x, 1, gy - 10, 30, 4, '#c99258'); P(x, 1, gy - 10, 30, 1, '#e6b877'); P(x, 1, gy - 7, 30, 1, '#8a5a30');
    P(x, 2, gy - 5, 28, 3, '#b07a42'); P(x, 2, gy - 5, 28, 1, '#d4a062'); P(x, 2, gy - 3, 28, 1, '#8a5a30');
    return { c: A.addOutline(c, OUT), ax: 16, ay: gy };
  }

  function makeBush(theme) {
    const TH = A.THEMES[theme] || A.THEMES.village;
    const [c, x] = A.mk(28, 16);
    const gy = 14;
    PE(x, 14, gy - 5, 12, 6, TH.leafD); PE(x, 14, gy - 7, 11, 6, TH.leaf); PE(x, 10, gy - 9, 6, 3, TH.leafL); PE(x, 18, gy - 8, 4, 2, TH.leafL);
    PE(x, 21, gy - 6, 4, 3, shade(TH.leaf, -0.14)); P(x, 8, gy - 10, 2, 1, shade(TH.leafL, 0.3));
    P(x, 7, gy - 9, 2, 2, '#ffe07a'); P(x, 19, gy - 10, 2, 2, '#ff9bb8'); P(x, 13, gy - 11, 2, 2, '#fff6d8'); P(x, 7, gy - 9, 1, 1, '#fff8d8');
    P(x, 11, gy - 2, 2, 2, TH.grassD); P(x, 17, gy - 2, 2, 2, TH.grassL);
    return { c: A.addOutline(c, OUT), ax: 14, ay: gy };
  }

  function makeFlowers(tag) {
    const [c, x] = A.mk(24, 12);
    const cols = ['#ff9cbc', '#ffe27a', '#ffffff', '#c9a8ff'];
    for (let i = 0; i < 3; i++) {
      const fx = 4 + i * 7, fh = 5 + (i % 2) * 2, col = cols[(i + tag) % cols.length];
      P(x, fx, 11 - fh, 1, fh, '#3f8a3e');
      P(x, fx - 1, 11 - fh - 1, 3, 2, col); P(x, fx, 11 - fh, 1, 1, '#ffcf4a');
      if (i === 1) P(x, fx + 2, 11 - fh + 2, 2, 1, '#5fae52');
    }
    return { c, ax: 12, ay: 11 };
  }

  function makeLamp() {
    const [c, x] = A.mk(14, 40);
    const cx = 7, gy = 38;
    PE(x, cx, gy, 5, 1, 'rgba(28,20,10,.25)');
    P(x, cx - 1, gy - 26, 2, 26, '#6a5a48'); P(x, cx - 1, gy - 26, 1, 26, '#8a7864');
    P(x, cx - 4, gy - 2, 8, 2, '#5a4a3c');
    P(x, cx - 4, gy - 34, 8, 3, '#6a5a48'); P(x, cx - 4, gy - 34, 8, 1, '#8a7864');
    P(x, cx - 3, gy - 30, 6, 7, '#b8802a'); P(x, cx - 2, gy - 29, 4, 5, '#ffe38a'); P(x, cx - 2, gy - 29, 2, 3, '#fffbe0'); P(x, cx + 1, gy - 28, 1, 2, '#f0c85a');
    P(x, cx - 3, gy - 24, 6, 1, '#6a5a48');
    // 따뜻한 빛 번짐 (반투명 픽셀)
    P(x, cx - 6, gy - 27, 2, 2, 'rgba(255,226,138,.35)'); P(x, cx + 4, gy - 27, 2, 2, 'rgba(255,226,138,.35)');
    P(x, cx - 5, gy - 22, 2, 1, 'rgba(255,226,138,.25)'); P(x, cx + 3, gy - 22, 2, 1, 'rgba(255,226,138,.25)');
    return { c: A.addOutline(c, OUT), ax: cx, ay: gy };
  }

  function makeWindmill(s) {
    const w = Math.ceil(38 * s), h = Math.ceil(66 * s);
    const [c, x] = A.mk(w, h);
    const cx = Math.round(w / 2), gy = h - 2;
    const tw = Math.round(13 * s), topY = gy - Math.round(42 * s);
    PE(x, cx, gy - 1, Math.round(16 * s), 2, 'rgba(28,20,10,.24)');
    poly(x, [[cx - tw - 2, gy], [cx - tw + 3, topY], [cx + tw - 3, topY], [cx + tw + 2, gy]], '#ecdcc0');
    P(x, cx - tw + 3, topY, 4, gy - topY, '#fbf2de'); P(x, cx + tw - 6, topY, 3, gy - topY, '#c8b593');
    // 지붕
    poly(x, [[cx - tw + 1, topY], [cx, topY - Math.round(9 * s)], [cx + tw - 1, topY]], '#c0693c');
    P(x, cx - 3, topY - Math.round(6 * s), 3, 2, '#e08a5a');
    // 문 · 창
    P(x, cx - 3, gy - Math.round(12 * s), Math.round(7 * s), Math.round(12 * s), '#8a5a34'); P(x, cx - 3, gy - Math.round(12 * s), Math.round(7 * s), 1, '#5e3c22');
    P(x, cx - 3, gy - Math.round(12 * s), 1, Math.round(12 * s), '#b07a48'); P(x, cx, gy - Math.round(8 * s), 1, 1, '#ffd75a');
    P(x, cx - 2, topY + Math.round(8 * s), 5, 5, '#9ad4f0'); P(x, cx - 2, topY + Math.round(8 * s), 5, 1, '#e0f4fc'); P(x, cx - 2, topY + Math.round(11 * s), 5, 1, '#e8f8ff');
    P(x, cx - 4, topY + Math.round(13 * s), 9, 2, '#8a5a34'); P(x, cx - 3, topY + Math.round(12 * s), 2, 2, '#ff9cbc'); P(x, cx + 1, topY + Math.round(12 * s), 2, 2, '#ffe27a');
    // 돌 기단 + 지붕 기와 줄
    P(x, cx - tw - 1, gy - Math.round(4 * s), tw * 2 + 2, Math.round(4 * s), '#b8b09c'); P(x, cx - tw - 1, gy - Math.round(4 * s), tw * 2 + 2, 1, '#d8d0bc');
    P(x, cx - tw + 3, topY - Math.round(3 * s), tw * 2 - 6, 1, '#a85a34');
    OLF(x, [[cx - tw - 2, gy], [cx - tw + 3, topY], [cx + tw - 3, topY], [cx + tw + 2, gy]]);
    OLF(x, [[cx - tw + 1, topY], [cx, topY - Math.round(9 * s)], [cx + tw - 1, topY]]);
    return { c: A.addOutline(c, OUT), ax: cx, ay: gy, hub: { x: cx, y: topY - Math.round(4 * s) }, rad: Math.round(22 * s) };
  }

  function propFor(pr, theme) {
    const key = 'p|' + theme + '|' + JSON.stringify(pr);
    return cached(key, () => {
      switch (pr.type) {
        case 'house': return makeHouse(pr, A.THEMES[theme]);
        case 'tree': return makeTree(theme, pr.s || 1);
        case 'bigmushroom': return makeBigMushroom(theme, pr.s || 1, pr.c || '#e85a4a');
        case 'bigtree': return makeBigTree(theme);
        case 'well': return makeWell();
        case 'sign': return makeSign();
        case 'bench': return makeBench();
        case 'bush': return makeBush(theme);
        case 'flowers': return makeFlowers(Math.abs(pr.x + (pr.y || 0)) % 4);
        case 'lamp': return makeLamp();
        case 'windmill': return makeWindmill(pr.s || 1);
        default: return null;
      }
    });
  }

  function drawProps(t) {
    const theme = G.map.theme;
    for (const pr of G.props) {
      const sp = propFor(pr, theme); if (!sp) continue;
      // 소품 기준점: 타일 왼쪽 위(지면 꼭대기) + 가로 중심 — 바닥이 지면에 딱 닿는다
      const px = pr.x * TB - camW.bx, py = pr.y * TB - camW.by;
      const dx = px + Math.round(TB / 2) - sp.ax, dy = py - sp.ay;
      if (dx > LW + 40 || dx + sp.c.width < -40) continue;
      b.drawImage(sp.c, dx, dy);
      // 동적 부분: 굴뚝 연기 · 램프 반짝임 · 풍차 날개
      if (pr.type === 'house' && (pr.kind === 'smith' || pr.kind === 'apothecary')) {
        const sx = dx + sp.ax + Math.round(pr.w * TB * 0.30), sy = dy + (sp.ay - ((pr.h - 1) * TB + 16)) - 12;
        for (let i = 0; i < 3; i++) {
          const k = ((t / 1300) + i * 0.33) % 1;
          const yy = Math.round(sy - k * 22), xx = Math.round(sx + Math.sin(k * 6 + i) * 3);
          b.globalAlpha = Math.max(0, 0.8 - k * 0.8);
          P(b, xx, yy, 3 + (i % 2), 3, '#f6f2ea');
          b.globalAlpha = 1;
        }
      } else if (pr.type === 'lamp') {
        const ph = Math.floor(t / 600 + pr.x) % 4;
        if (ph < 2) { P(b, dx + sp.ax - 5, dy + sp.ay - 34 + (ph ? 3 : 0), 1, 1, '#fff8d0'); P(b, dx + sp.ax + 5, dy + sp.ay - 26 - (ph ? 0 : 3), 1, 1, '#fff8d0'); }
      } else if (pr.type === 'windmill') {
        const hx = dx + sp.hub.x, hy = dy + sp.hub.y, R0 = sp.rad;
        const rot = t / 2400;
        for (let k = 0; k < 4; k++) {
          const a = rot + k * Math.PI / 2;
          const ex = hx + Math.cos(a) * R0, ey = hy + Math.sin(a) * R0;
          line(b, hx, hy, ex, ey, OUT, 3);
          line(b, hx, hy, ex, ey, '#c89a66', 1);
          // 날개 판 (사각형을 각도에 맞춰 폴리곤으로)
          const px2 = -Math.sin(a), py2 = Math.cos(a);
          const c1x = hx + Math.cos(a) * (R0 * 0.45) + px2 * 2, c1y = hy + Math.sin(a) * (R0 * 0.45) + py2 * 2;
          const c2x = hx + Math.cos(a) * (R0 * 0.45) - px2 * 2, c2y = hy + Math.sin(a) * (R0 * 0.45) - py2 * 2;
          const c3x = ex - px2 * 2 + Math.cos(a) * 2, c3y = ey - py2 * 2 + Math.sin(a) * 2;
          const c4x = ex + px2 * 2 + Math.cos(a) * 2, c4y = ey + py2 * 2 + Math.sin(a) * 2;
          poly(b, [[c1x + px2 * 4, c1y + py2 * 4], [c2x - px2 * 4, c2y - py2 * 4], [c3x - px2 * 4, c3y - py2 * 4], [c4x + px2 * 4, c4y + py2 * 4]], '#fbf2de');
          poly(b, [[c1x + px2 * 4, c1y + py2 * 4], [c2x - px2 * 4, c2y - py2 * 4], [c3x - px2 * 4, c3y - py2 * 4], [c4x + px2 * 4, c4y + py2 * 4]], OUT);
          poly(b, [[c1x + px2 * 2, c1y + py2 * 2], [c2x - px2 * 2, c2y - py2 * 2], [c3x - px2 * 2, c3y - py2 * 2], [c4x + px2 * 2, c4y + py2 * 2]], '#fbf2de');
          // 날개 음영 (아래쪽 반 + 끝단)
          poly(b, [[c2x - px2 * 2, c2y - py2 * 2], [c3x - px2 * 2, c3y - py2 * 2], [c3x - px2 * 1.2, c3y - py2 * 1.2], [c2x - px2 * 1.2, c2y - py2 * 1.2]], '#d8c8a8');
          poly(b, [[c3x - px2 * 4 + Math.cos(a) * 3, c3y - py2 * 4 + Math.sin(a) * 3], [c4x + px2 * 4, c4y + py2 * 4], [c4x + px2 * 2, c4y + py2 * 2], [c3x - px2 * 2, c3y - py2 * 2]], '#e8d8b8');
        }
        PE(b, hx, hy, 3, 3, '#c8a24a');
        P(b, hx - 1, hy - 1, 2, 2, '#f0d070');
      }
      // 표지판 글자는 텍스트 레이어로
      if (pr.type === 'sign') {
        const tx = (pr.x * TB + 12 + 12) * K - camW.bx * K, ty = (pr.y * TB - 20) * K - camW.by * K;
        texts.push({ text: pr.text || '', x: tx, y: ty, px: 11, color: '#4a2f18', bold: 800, align: 'center', stroke: null });
      }
    }
  }

  // ============================================================
  //  타일 (24px 버퍼 타일) — 깨끗하고 단순한 픽셀 타일
  // ============================================================
  function drawTiles(t) {
    const TH = A.THEMES[G.map.theme] || A.THEMES.village;
    const camX = camW.bx, camY = camW.by;
    const tx0 = Math.max(0, Math.floor(camX / TB)), tx1 = Math.min(G.mw - 1, Math.floor((camX + LW) / TB));
    const ty0 = Math.max(0, Math.floor(camY / TB)), ty1 = Math.min(G.mh - 1, Math.floor((camY + LH) / TB));
    const at = (tx, ty) => (tx < 0 || ty < 0 || tx >= G.mw || ty >= G.mh) ? '.' : G.rows[ty][tx];
    const solid = (tx, ty) => { const c = at(tx, ty); return c === '#' || c === 'S'; };

    // 1) 기본 면
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const ch = at(tx, ty); if (ch === '.') continue;
        const sx = tx * TB - camX, sy = ty * TB - camY;
        if (ch === '#') P(b, sx, sy, TB, TB, solid(tx, ty - 1) ? TH.deep : TH.dirt);
        else if (ch === '~') P(b, sx, sy, TB, TB, TH.water);
        else if (ch === 'S') P(b, sx, sy, TB, TB, TH.stoneD);
      }
    }
    // 2) 흙 속 디테일 + 잔디 캡
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        if (at(tx, ty) !== '#') continue;
        const sx = tx * TB - camX, sy = ty * TB - camY;
        if (!solid(tx, ty - 1)) {
          // 잔디 캡 (윗면 하이라이트 → 본색 → 톱니 끝)
          P(b, sx, sy, TB, 2, TH.grassL); P(b, sx, sy + 2, TB, 3, TH.grass);
          for (let i = 0; i < TB; i += 3) { const d = ((hash(tx * 7 + i, ty) >> 3) % 2); P(b, sx + i, sy + 5, 3, 1 + d, TH.grassD); }
          const h = hash(tx, ty + 11);
          if (h % 6 === 0) { const fx = sx + 4 + (h % 12); P(b, fx, sy - 2, 1, 2, TH.grassD); P(b, fx - 1, sy - 3, 3, 2, '#fff6d8'); P(b, fx, sy - 3, 1, 1, '#ffd04a'); }
          else if (h % 3 === 0) { const fx = sx + 3 + (h % 14); P(b, fx, sy, 1, 1, TH.grassL); P(b, fx + 3, sy - 1, 1, 1, TH.grassL); }
          // 잔디 끝 삐죽한 잎 몇 가닥 (윗면 위로 솟은 픽셀)
          if (h % 4 === 1) { const bx = sx + 2 + (h % 16); P(b, bx, sy - 1, 1, 1, TH.grass); P(b, bx + 1, sy - 2, 1, 2, TH.grassL); P(b, bx + 3, sy - 1, 1, 1, TH.grassD); }
          if (h % 17 === 0) { const bx = sx + 5 + (h % 9); P(b, bx, sy - 3, 1, 3, TH.grass); P(b, bx - 2, sy - 3, 2, 2, '#ff9cbc'); P(b, bx + 1, sy - 4, 2, 2, '#ffe27a'); P(b, bx - 1, sy - 2, 1, 1, TH.grassD); }
          if (h % 23 === 0) { const bx = sx + 6 + (h % 8); P(b, bx, sy - 2, 2, 2, '#c9a8ff'); P(b, bx, sy - 2, 1, 1, '#ffffff'); }
        } else {
          const h = hash(tx, ty);
          if (h % 10 === 0) { const px2 = sx + 4 + (h % 11), py2 = sy + 6 + ((h >> 4) % 9); P(b, px2, py2, 5, 3, TH.deepD); P(b, px2 + 1, py2, 3, 1, shade(TH.deep, 0.16)); }
          else if (h % 15 === 0) { const px2 = sx + 6 + (h % 8), py2 = sy + 12; P(b, px2, py2, 7, 1, TH.deepD); }
        }
      }
    }
    // 3) 돌 블록
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        if (at(tx, ty) !== 'S') continue;
        const sx = tx * TB - camX, sy = ty * TB - camY;
        // 돌 윗면에 잔디가 얹히면 초록 띠 (자연스러운 마감)
        if (!solid(tx, ty - 1)) { P(b, sx, sy, TB, 2, TH.grassL); P(b, sx, sy + 2, TB, 2, TH.grass); P(b, sx, sy + 4, TB, 1, TH.grassD); }
        for (let r = 0; r < 3; r++) {
          const off = (r % 2) * 8;
          for (let bx0 = -16; bx0 < TB; bx0 += 16) {
            const x0 = Math.max(sx, sx + bx0 + off + 1), x1 = Math.min(sx + TB, sx + bx0 + off + 15);
            if (x1 > x0) {
              P(b, x0, sy + r * 8 + 1, x1 - x0, 6, (r === 0) ? shade(TH.stone, 0.12) : TH.stone);
              P(b, x0, sy + r * 8 + 1, x1 - x0, 1, shade(TH.stone, 0.34));
              P(b, x0, sy + r * 8 + 6, x1 - x0, 1, TH.stoneD);
            }
          }
        }
      }
    }
    // 4) 나무 발판('-') 가로 런
    for (let ty = ty0; ty <= ty1; ty++) {
      let tx = tx0;
      while (tx <= tx1) {
        if (at(tx, ty) !== '-') { tx++; continue; }
        let a = tx; while (tx + 1 <= tx1 && at(tx + 1, ty) === '-') tx++;
        const x0 = a * TB - camX, x1 = (tx + 1) * TB - camX, sy = ty * TB - camY, w = x1 - x0;
        P(b, x0, sy, w, 6, '#c08a4c'); P(b, x0, sy, w, 1, '#e6b877'); P(b, x0, sy + 1, w, 1, '#d8a260'); P(b, x0, sy + 3, w, 2, '#9a6e3c'); P(b, x0, sy + 5, w, 1, OUT);
        P(b, x0, sy, 1, 6, OUT); P(b, x1 - 1, sy, 1, 6, OUT);
        for (let gx = x0 + 8; gx < x1 - 6; gx += 16) { P(b, gx, sy + 2, 1, 1, '#6e4a28'); P(b, gx, sy + 4, 1, 1, '#6e4a28'); }
        tx++;
      }
    }
    // 5) 사다리(H) · 밧줄(R) · 물결(~)
    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const ch = at(tx, ty), sx = tx * TB - camX, sy = ty * TB - camY;
        if (ch === 'H') {
          for (const rx of [5, 17]) { P(b, sx + rx - 1, sy, 1, TB, OUT); P(b, sx + rx, sy, 2, TB, '#c98a44'); P(b, sx + rx, sy, 1, TB, '#e8bc7c'); P(b, sx + rx + 2, sy, 1, TB, OUT); }
          for (const ry of [1, 11]) { P(b, sx + 4, sy + ry, 17, 1, OUT); P(b, sx + 5, sy + ry + 1, 15, 2, '#e0b070'); P(b, sx + 5, sy + ry + 2, 15, 1, '#8a5c30'); }
        } else if (ch === 'R') {
          P(b, sx + 10, sy, 1, TB, '#7a5a34'); P(b, sx + 11, sy, 2, TB, '#b98a55'); P(b, sx + 13, sy, 1, TB, '#7a5a34');
          for (let i = 0; i < TB; i += 4) { P(b, sx + 11, sy + i + (tx % 2), 2, 2, '#e8c88a'); }
        } else if (ch === '~') {
          const top = at(tx, ty - 1) !== '~';
          if (top) { P(b, sx, sy, TB, 2, shade(TH.water, 0.4)); }
          const ph = (Math.floor(t / 400) + tx * 2 + ty * 3) % 4;
          P(b, sx + ph * 5, sy + (top ? 5 : 8 + ((ty * 5) % 9)), 5, 1, shade(TH.water, top ? 0.55 : 0.3));
        }
      }
    }
  }

  // ============================================================
  //  포탈 · 상자 · 드롭
  // ============================================================
  function drawPortal(pt, t) {
    const px = Math.round((pt.x * 32 + 16) * SC) - camW.bx, py = Math.round((pt.y * 32 + 32) * SC) - camW.by;
    const col = pt.color || '#7fd0ff';
    P(b, px - 14, py, 28, 2, 'rgba(20,14,8,.28)');
    // 돌 기둥 2개 + 윗돌
    P(b, px - 15, py - 44, 7, 44, '#b9af9a'); P(b, px - 15, py - 44, 2, 44, '#e2dac6'); P(b, px - 10, py - 44, 2, 44, '#8e8572');
    P(b, px + 8, py - 44, 7, 44, '#b9af9a'); P(b, px + 8, py - 44, 2, 44, '#d6ccb6'); P(b, px + 13, py - 44, 2, 44, '#857c6a');
    P(b, px - 17, py - 52, 34, 9, '#c6bca6'); P(b, px - 17, py - 52, 34, 2, '#f0e8d4'); P(b, px - 17, py - 45, 34, 1, '#8e8572');
    b.globalAlpha = 1;
    // 소용돌이 (동심 픽셀 타원, 맥동)
    const pulse = 0.86 + 0.12 * Math.sin(t / 380);
    PE(b, px, py - 22, Math.round(11 * pulse), Math.round(20 * pulse), shade(col, -0.25));
    PE(b, px, py - 22, Math.round(8.4 * pulse), Math.round(16 * pulse), col);
    PE(b, px, py - 23, Math.round(5 * pulse), Math.round(11 * pulse), shade(col, 0.45));
    PE(b, px - 1, py - 26, Math.round(2 * pulse), Math.round(5 * pulse), '#ffffff');
    // 소용돌이 점
    for (let i = 0; i < 3; i++) { const a = t / 520 + i * 2.09; P(b, px + Math.round(Math.cos(a) * 6), py - 22 + Math.round(Math.sin(a) * 12), 2, 2, '#ffffff'); }
    // 라벨
    label(px, py - 66, pt.label || '이동', 12, { h: 10, bg: '#1e2636', color: '#fff4dc', line: '#0e1420' });
    // 추적 퀘스트 안내 화살표
    if (G.S) {
      const tid = G.trackedQuestId();
      if (tid) {
        const gd = G.questGuide(tid);
        if (gd && gd.map && gd.map !== G.mapId) {
          const route = G.portalTowards(gd.map);
          if (route === pt) {
            const ay = py - 84 + Math.round(Math.sin(t / 280) * 3);
            PE(b, px, ay, 9, 9, OUT); PE(b, px, ay, 8, 8, '#ffd24a'); PE(b, px - 2, ay - 3, 4, 2, '#fff2b0');
            const gl = [['11', '11'], ['11', '11'], ['11', '11'], ['00', '00'], ['11', '11']];
            drawGlyph(b, gl, px - 1, ay - 5, 2, '#7a4208');
            poly(b, [[px - 4, ay + 9], [px + 4, ay + 9], [px, ay + 14]], '#ffd24a'); line(b, px - 4, ay + 9, px + 4, ay + 9, OUT, 1); line(b, px - 4, ay + 9, px, ay + 14, OUT, 1); line(b, px + 4, ay + 9, px, ay + 14, OUT, 1);
          }
        }
      }
    }
  }

  // 픽셀 글리프 (문자열 행렬, scale배)
  function drawGlyph(c, glyph, x, y, sc, col) {
    c.fillStyle = col;
    for (let r = 0; r < glyph.length; r++) for (let q = 0; q < glyph[r].length; q++) if (glyph[r][q] === '1') c.fillRect(Math.round(x + q * sc), Math.round(y + r * sc), sc, sc);
  }
  const GLYPH_EXCL = ['11', '11', '11', '00', '11', '11'];
  const GLYPH_QUEST = ['111', '001', '011', '000', '011', '011'];

  function drawChest(ch, t) {
    const cx = Math.round((ch.x * 32 + 16) * SC) - camW.bx, cy = Math.round((ch.y * 32 + 32) * SC) - camW.by;
    P(b, cx - 9, cy - 1, 18, 2, 'rgba(20,14,8,.28)');
    if (ch.opened) {
      P(b, cx - 10, cy - 12, 20, 11, '#7a5230'); P(b, cx - 10, cy - 12, 20, 2, '#9a6a3c'); P(b, cx - 8, cy - 10, 16, 3, '#3f2a18');
      P(b, cx - 10, cy - 19, 20, 6, '#a06a34'); P(b, cx - 10, cy - 19, 20, 1, '#c98e4c'); P(b, cx - 10, cy - 14, 20, 1, '#6e4a28');
      P(b, cx - 11, cy - 20, 22, 1, OUT); P(b, cx - 11, cy - 12, 1, 1, OUT); P(b, cx + 10, cy - 12, 1, 1, OUT);
    } else {
      P(b, cx - 10, cy - 12, 20, 11, '#a86c36'); P(b, cx - 10, cy - 12, 20, 2, '#c98e4c'); P(b, cx - 10, cy - 3, 20, 2, '#84532a');
      P(b, cx - 10, cy - 19, 20, 7, '#b47840'); P(b, cx - 10, cy - 19, 20, 2, '#e2aa62'); P(b, cx - 10, cy - 14, 20, 1, '#84532a');
      P(b, cx - 7, cy - 19, 2, 18, '#f0c86a'); P(b, cx + 5, cy - 19, 2, 18, '#d8a84a');
      P(b, cx - 2, cy - 11, 4, 5, '#ffd76a'); P(b, cx - 1, cy - 9, 2, 2, '#7a5410');
      P(b, cx - 11, cy - 20, 22, 1, OUT); P(b, cx - 11, cy - 20, 1, 20, OUT); P(b, cx + 10, cy - 20, 1, 20, OUT); P(b, cx - 11, cy - 1, 22, 1, OUT);
      const sp = (t / 600) % 2.2;
      if (sp < 0.45) { const sx = cx + 8, sy = cy - 22 - Math.round(sp * 3); P(b, sx, sy - 2, 1, 5, '#fff6c8'); P(b, sx - 2, sy, 5, 1, '#fff6c8'); }
    }
  }

  const GRADE_COL = { normal: '#a8b0b4', fine: '#4fbe60', rare: '#4a9af0', hero: '#c46ae8', relic: '#f0a830' };
  function drawDrop(d, t) {
    const bob = d.landed ? Math.round(Math.sin(t / 320 + d.x) * 2) : 0;
    const x = Math.round(d.x * SC) - camW.bx, y = Math.round(d.y * SC) - camW.by - 8 + bob;
    P(b, x - 4, Math.round(d.y * SC) - camW.by - 1, 8, 1, 'rgba(20,14,8,.3)');
    if (d.kind === 'gold') {
      PE(b, x, y, 4, 4, '#8a5a14'); PE(b, x, y, 3.2, 3.2, '#ffd24a'); P(b, x - 2, y - 2, 2, 2, '#fff4b0'); P(b, x + 1, y + 1, 1, 1, '#d89a20');
    } else {
      const it = AK.ITEMS[d.id];
      const col = GRADE_COL[(it && it.grade) || 'normal'];
      poly(b, [[x, y - 6], [x + 5, y], [x, y + 6], [x - 5, y]], OUT);
      poly(b, [[x, y - 5], [x + 4, y], [x, y + 5], [x - 4, y]], col);
      P(b, x - 2, y - 3, 2, 2, '#ffffff'); P(b, x + 1, y, 1, 2, shade(col, -0.3));
      const tw = Math.floor(t / 260 + d.x) % 6; if (tw === 0) { P(b, x + 5, y - 7, 1, 3, '#fffbe0'); P(b, x + 4, y - 6, 3, 1, '#fffbe0'); }
    }
  }

  // ============================================================
  //  이펙트 (픽셀)
  // ============================================================
  function drawEffects(t) {
    for (const e of G.effects) {
      const k = Math.min(1, e.t / e.life), fade = 1 - k;
      const ex = Math.round(e.x * SC) - camW.bx, ey = Math.round(e.y * SC) - camW.by;
      switch (e.type) {
        case 'slashArc': { // 초승달 베기 자국 — 굵은 초승달(주황 테 → 노랑 → 흰 심)
          const dir = e.dir || 1;
          const a0 = e.i === 1 ? -1.12 : -0.7, a1 = a0 + 1.78;
          const r0 = 13 + k * 7;
          b.globalAlpha = Math.min(1, fade * 1.25);
          for (let a = a0; a <= a1; a += 0.04) {
            const u = (a - a0) / (a1 - a0);
            const th = Math.max(1, Math.round(Math.sin(u * Math.PI) * 5));
            const rr = r0 + Math.sin(u * Math.PI) * 3;
            for (let w = 0; w < th; w++) {
              const col = w === 0 ? '#ff9a2e' : (w === th - 1 ? '#fffbe6' : '#ffd24a');
              P(b, ex + dir * Math.cos(a) * (rr + w) + dir * 2, ey + Math.sin(a) * (rr + w), 1, 1, col);
            }
          }
          // 칼끝 섬광
          if (k < 0.55) { const sa = a1 - 0.12; P(b, ex + dir * Math.cos(sa) * (r0 + 7), ey + Math.sin(sa) * (r0 + 7), 2, 2, '#ffffff'); }
          b.globalAlpha = 1; break;
        }
        case 'qrush': { // 연속 베기 — 전방으로 밀려가는 3겹 참격 파도
          b.globalAlpha = fade * 0.85;
          for (let i = 0; i < 3; i++) {
            const r0 = 13 + i * 4 + k * 10;
            const col0 = i === 0 ? '#ff8f2a' : i === 1 ? '#ffc247' : '#fff2b0';
            for (let a = -0.72; a <= 0.72; a += 0.05) {
              const u = 1 - Math.abs(a) / 0.72;
              const th = Math.max(1, Math.round(u * 3));
              for (let w = 0; w < th; w++) P(b, ex + e.dir * Math.cos(a) * (r0 + w) + e.dir * 2, ey + Math.sin(a) * (r0 + w), 1, 1, w === th - 1 && i === 2 ? '#ffffff' : col0);
            }
          }
          // 속도 점
          for (let i = 0; i < 3; i++) { const a = -0.5 + i * 0.5; P(b, ex + e.dir * (22 + k * 14), ey + Math.sin(a) * (12 + i * 5), 1, 1, '#fff2b0'); }
          b.globalAlpha = 1; break;
        }
        case 'spinRing': { // 회전 베기 — 플레이어를 감싸며 도는 참격 링 + 회전 칼날 3개
          const cy = (e.follow ? (Math.round(G.p.y * SC) - camW.by) : ey + Math.round(30 * SC)) - 17;
          const cx = e.follow ? (Math.round(G.p.x * SC) - camW.bx) : ex;
          b.globalAlpha = fade * 0.85;
          ring(b, cx, cy + 12, Math.round(18 + k * 26), Math.round(6 + k * 8), '#ffd24a', 2);
          ring(b, cx, cy + 12, Math.round(24 + k * 24), Math.round(5 + k * 6), '#fff2b0', 1);
          // 도는 참격 3개
          for (let i = 0; i < 3; i++) {
            const base = k * 5.2 + i * 2.09;
            for (let a = base; a <= base + 0.95; a += 0.07) {
              const rr = 18 + Math.sin((a - base) / 0.95 * Math.PI) * 4;
              P(b, cx + Math.cos(a) * rr, cy + 4 + Math.sin(a) * rr * 0.52, 2, 2, i === 0 ? '#ffffff' : '#ffb23c');
              if (i === 1) P(b, cx + Math.cos(a) * (rr + 2), cy + 4 + Math.sin(a) * (rr + 2) * 0.52, 1, 1, '#ff8f2a');
            }
          }
          b.globalAlpha = 1; break;
        }
        case 'spinBurst': {
          b.globalAlpha = fade * 0.9;
          for (let i = 0; i < 6; i++) {
            const a = i * Math.PI / 3 + k * 2.2;
            const r1 = 17, r2 = 25 + k * 10;
            line(b, ex + Math.cos(a) * r1, ey + Math.sin(a) * r1, ex + Math.cos(a) * r2, ey + Math.sin(a) * r2, '#ff9a2e', 3);
            line(b, ex + Math.cos(a) * (r1 + 1), ey + Math.sin(a) * (r1 + 1), ex + Math.cos(a) * (r2 - 1), ey + Math.sin(a) * (r2 - 1), '#fff2b0', 1);
          }
          b.globalAlpha = 1; break;
        }
        case 'dashGhost': { // 돌진 잔상 — 뒤로 번지는 속도선
          b.globalAlpha = 0.3 * fade;
          const fr = A.heroFrame('r', 2, AK.ART_GEAR);
          b.save(); b.translate(ex, ey); if (e.facing < 0) b.scale(-1, 1); b.drawImage(fr, -A.AX, -A.AY); b.restore();
          b.globalAlpha = fade * 0.75;
          for (let i = 0; i < 4; i++) {
            const yy = -30 + i * 8 + ((i * 3) % 5);
            const len = 10 + (i % 2) * 6 + k * 8;
            P(b, ex - e.facing * (14 + k * 14) - (e.facing < 0 ? len : 0), ey + yy, len, 1, i % 2 ? '#fff2b0' : '#9fd8ff');
          }
          b.globalAlpha = 1; break;
        }
        case 'guardRing': { // 방어 자세 — 금빛 테 두른 푸른 보호막
          b.globalAlpha = fade * 0.85;
          ring(b, ex, ey, Math.round(16 + k * 7), Math.round(21 + k * 8), '#ffe6a0', 2);
          ring(b, ex, ey, Math.round(14 + k * 7), Math.round(19 + k * 8), '#7fc4ff', 2);
          ring(b, ex, ey, Math.round(12 + k * 7), Math.round(17 + k * 8), '#e8f6ff', 1);
          // 반짝이
          P(b, ex - 12, ey - 14, 2, 2, '#ffffff'); P(b, ex + 11, ey - 6, 1, 1, '#ffffff'); P(b, ex - 10, ey + 10, 1, 1, '#d8f0ff');
          b.globalAlpha = 1; break;
        }
        case 'guardSpark': { // 막을 때 튀는 불꽃 + 별
          b.globalAlpha = fade;
          for (let i = 0; i < 4; i++) {
            const a = i * 1.57 + 0.6;
            line(b, ex + Math.cos(a) * 5, ey + Math.sin(a) * 5, ex + Math.cos(a) * 14, ey + Math.sin(a) * 14, '#7fc4ff', 3);
            line(b, ex + Math.cos(a) * 6, ey + Math.sin(a) * 6, ex + Math.cos(a) * 12, ey + Math.sin(a) * 12, '#ffffff', 1);
          }
          P(b, ex - 2, ey - 2, 4, 4, '#fffbe6');
          b.globalAlpha = 1; break;
        }
        case 'hitSpark': {
          b.globalAlpha = Math.min(1, fade * 1.3);
          const col = e.red ? '#ff8a7a' : (e.crit ? '#ffe48a' : '#fffbe8');
          const col2 = e.red ? '#ff5a4a' : (e.crit ? '#ff9a2e' : '#ffd24a');
          const n = e.crit ? 8 : 6, rmax = e.crit ? 16 : 11;
          for (let i = 0; i < n; i++) {
            const a = i * 2 * Math.PI / n + e.x;
            const r = 3 + k * rmax;
            P(b, ex + Math.cos(a) * r - 1, ey + Math.sin(a) * r - 1, 2, 2, col2);
            P(b, ex + Math.cos(a) * (r - 1) - 1, ey + Math.sin(a) * (r - 1) - 1, 1, 1, col);
          }
          const cs = Math.max(1, Math.round(4 * (1 - k)));
          P(b, ex - cs, ey, cs * 2 + 1, 1, e.crit ? '#ffd84a' : '#fff2c0'); P(b, ex, ey - cs, 1, cs * 2 + 1, e.crit ? '#ffd84a' : '#fff2c0');
          P(b, ex - 1, ey - 1, 3, 3, '#ffffff');
          b.globalAlpha = 1; break;
        }
        case 'poof': {
          b.globalAlpha = Math.max(0, fade);
          for (let i = 0; i < 5; i++) {
            const a = i * 1.26; const r = 4 + k * 14;
            PE(b, ex + Math.cos(a) * r, ey + Math.sin(a) * r * 0.8 - k * 7, 3 * (1 - k) + 1.5, 3 * (1 - k) + 1.5, i % 2 ? (e.color || '#f0d8a0') : '#fff4d8');
          }
          b.globalAlpha = 1; break;
        }
        case 'quakeRing': {
          const r = (e.r || 70) * SC * Math.min(1, k * 1.15);
          b.globalAlpha = fade * 0.9;
          ring(b, ex, ey - 2, Math.round(r), Math.round(r * 0.32), e.color || '#ffb04a', 2);
          ring(b, ex, ey - 2, Math.max(1, Math.round(r * 0.7)), Math.max(1, Math.round(r * 0.2)), '#ffe2a0', 1);
          for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4; P(b, ex + Math.cos(a) * r * 0.8, ey - 4 + Math.sin(a) * r * 0.25 - k * 10, 2, 2, '#e8c890'); if (i % 2) P(b, ex + Math.cos(a) * r * 0.55, ey - 4 + Math.sin(a) * r * 0.2 - k * 6, 1, 1, '#fff2c0'); }
          b.globalAlpha = 1; break;
        }
        case 'sweepFx': {
          const w2 = e.w * SC, h2 = e.h * SC;
          b.globalAlpha = fade * 0.5;
          const px0 = e.dir > 0 ? ex : ex - w2;
          poly(b, [[px0, ey + h2 * 0.22], [px0 + w2, ey + h2 * 0.1], [px0 + w2, ey + h2 * 0.6], [px0, ey + h2]], '#ffe88a');
          b.globalAlpha = fade * 0.8;
          P(b, e.dir > 0 ? px0 + w2 - 3 : px0, ey + h2 * 0.14, 3, h2 * 0.5, '#fff6c8');
          b.globalAlpha = 1; break;
        }
        case 'levelup': {
          b.globalAlpha = fade * 0.95;
          for (let i = 0; i < 8; i++) { const a = i * 0.79 + t / 360; const r = 10 + k * 22; P(b, ex + Math.cos(a) * r, ey - k * 48 + Math.sin(a) * 5, 2, 2, i % 2 ? '#ffe06a' : '#fff6c8'); }
          for (let i = 0; i < 3; i++) { const yy = ey + 10 - k * 30 - i * 8; P(b, ex + (i - 1) * 7, Math.round(yy), 1, 5, '#fff6c8'); P(b, ex + (i - 1) * 7 - 2, Math.round(yy) + 2, 5, 1, '#fff6c8'); }
          ring(b, ex, ey + 18, Math.round(18 + k * 12), Math.round(5 + k * 3), '#ffe06a', 1);
          b.globalAlpha = 1; break;
        }
        case 'chestburst': {
          b.globalAlpha = fade;
          for (let i = 0; i < 8; i++) { const a = i * 0.79; P(b, ex + Math.cos(a) * k * 20, ey - 5 + Math.sin(a) * k * 14 - k * 14, 2, 2, i % 2 ? '#ffe06a' : '#fff6c8'); }
          b.globalAlpha = 1; break;
        }
        case 'landDust': case 'jumpDust': {
          b.globalAlpha = 0.6 * fade;
          for (let i = -1; i <= 1; i++) P(b, ex + i * 5 * (0.6 + k) - 1, ey - 2 - k * 3, 3, 2, '#f0e6d0');
          b.globalAlpha = 1; break;
        }
      }
    }
    b.globalAlpha = 1;
  }

  // ============================================================
  //  메인 렌더
  // ============================================================
  R.render = function (ctx, t) {
    if (!G.map) return;
    m = ctx;
    texts = [];
    const p = G.p;
    const shx = G.shake > 0.5 ? Math.round((Math.random() - 0.5) * G.shake * SC) : 0;
    const shy = G.shake > 0.5 ? Math.round((Math.random() - 0.5) * G.shake * SC) : 0;
    const bx0 = Math.round(G.cam.x * SC) + shx, by0 = Math.round(G.cam.y * SC) + shy;
    camW = { x: G.cam.x, y: G.cam.y, bx: bx0, by: by0, t };

    b.setTransform(1, 0, 0, 1, 0, 0);
    b.globalAlpha = 1;
    b.imageSmoothingEnabled = false;
    b.clearRect(0, 0, LW, LH);
    A.drawBackground(b, G.map.theme, bx0, by0, t);
    drawProps(t);
    drawTiles(t);
    for (const pt of G.portals) drawPortal(pt, t);
    for (const c of G.chests) drawChest(c, t);
    // 보스 텔레그래프
    if (G.boss) {
      for (const tg of G.boss.telegraphs) {
        const prog = Math.min(1, tg.t / tg.warn);
        const tx = Math.round(tg.x * SC) - camW.bx, ty = Math.round(tg.y * SC) - camW.by;
        if (tg.kind === 'circle') {
          const r = tg.r * SC;
          b.globalAlpha = 0.16 + 0.14 * prog; PE(b, tx, ty - 1, r, r * 0.34, '#ff5a3c');
          b.globalAlpha = 0.9; ring(b, tx, ty - 1, Math.round(r), Math.round(r * 0.34), (Math.floor(t / 90) % 2) ? '#ff9a4a' : '#ffc27a', 2);
          ring(b, tx, ty - 1, Math.max(1, Math.round(r * prog)), Math.max(1, Math.round(r * 0.34 * prog)), '#ffe8a0', 1);
          b.globalAlpha = 1;
        } else if (tg.kind === 'rect') {
          const w = tg.w * SC, h = tg.h * SC, rx = tg.dir > 0 ? tx : tx - w;
          b.globalAlpha = 0.16 + 0.12 * prog; P(b, rx, ty, w, h, '#ff5a3c');
          b.globalAlpha = 0.95; ring2(b, rx, ty, w, h, '#ffa24a', 1);
          b.globalAlpha = 0.55; P(b, tg.dir > 0 ? rx : rx + w - w * prog, ty, w * prog, h, '#ffe296');
          b.globalAlpha = 1;
        } else if (tg.kind === 'quake') {
          b.globalAlpha = 0.85; ring(b, tx, ty + 22, Math.round(30 + prog * 45), Math.round(6 + prog * 3), '#ff9a5a', 2); b.globalAlpha = 1;
        }
      }
    }
    // 드롭
    for (const d of G.drops) drawDrop(d, t);

    // 액터 (발 y 정렬)
    const list = [];
    for (const mo of G.monsters) list.push({ y: mo.y, k: 'm', o: mo });
    for (const n of G.npcs) list.push({ y: n.y * 32 + 32, k: 'n', o: n });
    if (G.boss) list.push({ y: G.boss.y - 1, k: 'b', o: G.boss });
    list.push({ y: p.y, k: 'p', o: p });
    list.sort((x, y) => x.y - y.y);
    for (const it of list) {
      if (it.k === 'm') {
        const mo = it.o;
        const mx = Math.round(mo.x * SC) - camW.bx, my = Math.round(mo.y * SC) - camW.by;
        if (mo.dead) {
          const k = Math.min(1, mo.deadT / 0.6);
          b.globalAlpha = 1 - k;
          PE(b, mx, my - Math.round(k * 8), Math.round(mo.def.w * SC * 0.5 * (1 - k * 0.5)), Math.round(mo.def.h * SC * 0.32 * (1 - k * 0.4)), AK.GRADES.hero.glow);
          b.globalAlpha = 1; continue;
        }
        P(b, mx - Math.round(mo.def.w * SC * 0.4), my - 1, Math.round(mo.def.w * SC * 0.8), 2, 'rgba(20,14,8,.26)');
        if (mo.state === 'windup' && mo.def.ai === 'slam') {
          const hx = mx + mo.dir * Math.round(30 * SC);
          b.globalAlpha = 0.75; ring(b, hx, my - 1, 56, 16, '#ff8a50', 2); b.globalAlpha = 1;
        }
        b.save(); b.translate(mx, my); if (mo.dir < 0) b.scale(-1, 1);
        A.drawMonster(b, mo.type, t, { hurt: mo.hurtT > 0 ? 1 : 0, state: mo.state, animT: mo.state === 'charge' ? mo.stateT : mo.aiT });
        b.restore();
        if (mo.hp < mo.maxHp) {
          const bw = 22, bx2 = mx - 11, by2 = my - Math.round(mo.def.h * SC) - 10;
          P(b, bx2 - 1, by2 - 1, bw + 2, 5, '#1a1410'); P(b, bx2, by2, bw, 3, '#3a2a20');
          P(b, bx2, by2, Math.round(bw * Math.max(0, mo.hp / mo.maxHp)), 3, '#ff7a6a'); P(b, bx2, by2, Math.round(bw * Math.max(0, mo.hp / mo.maxHp)), 1, '#ffb0a0');
        }
        if (mo.state === 'windup' || (mo.state === 'charge' && mo.type === 'wolf')) addText('!', (mo.x - camW.x) * 2, (mo.y - mo.def.h - 14 - camW.y) * 2, 22, '#ffdd55');
      } else if (it.k === 'n') {
        const n = it.o; const nx = n.x * 32 + 16, ny = n.y * 32 + 32;
        const sxb = Math.round(nx * SC) - camW.bx, syb = Math.round(ny * SC) - camW.by;
        P(b, sxb - 10, syb - 1, 20, 2, 'rgba(20,14,8,.28)');
        const fr = Math.floor(t / 480) % 4;
        b.drawImage(A.npcFrame(n.look, fr), sxb - A.AX, syb - A.AY);
        // 이름표
        label(sxb, syb - 42, n.name, 13, { h: 11, bg: '#2a2018', color: '#fff2d8', line: '#140e0a' });
        // 퀘스트 마커
        let mark = null;
        for (const qid in AK.QUESTS) { const q = AK.QUESTS[qid]; if (q.type === 'deliver' && q.target === n.id && G.questComplete(qid)) { mark = '?'; break; } }
        if (mark !== '?') for (const qid of n.quests || []) { const st = G.questState(qid); if (st === 'active' && G.questComplete(qid)) { mark = '?'; break; } if (st === 'available') mark = mark || '!'; }
        // 마커 위치는 월드 (nx, ny-80) — 2등신 머리(34버퍼px) + 이름표 바로 위에 붙는다
        const mkx = Math.round(nx * SC) - camW.bx, mky = Math.round((ny - 80) * SC) - camW.by;
        if (mark === '!') {
          const yy = mky + Math.round(Math.abs(Math.sin(t / 300)) * 3);
          PE(b, mkx, yy, 8.5, 8.5, OUT); PE(b, mkx, yy, 7.4, 7.4, '#f0a828'); PE(b, mkx, yy - 1, 6.6, 6.6, '#ffd84a'); PE(b, mkx - 2, yy - 4, 4, 2, '#fff6c0');
          drawGlyph(b, GLYPH_EXCL, mkx - 2, yy - 5, 2, '#5c3408');
        } else if (mark === '?') {
          const yy = mky + Math.round(Math.sin(t / 380) * 2);
          PE(b, mkx, yy, 8.5, 8.5, OUT); PE(b, mkx, yy, 7.4, 7.4, '#e8b03a'); PE(b, mkx, yy - 1, 6.6, 6.6, '#ffe07a'); PE(b, mkx - 2, yy - 4, 4, 2, '#fff6c0');
          drawGlyph(b, GLYPH_QUEST, mkx - 3, yy - 5, 2, '#5c3408');
        } else if (mark === '...') {
          PE(b, mkx, mky, 8.5, 7, '#2b1d14'); PE(b, mkx, mky, 7.4, 6, '#2a3346');
          for (const dx of [-4, 0, 4]) P(b, mkx + dx - 1, mky - 1, 2, 2, '#a8e0ff');
        }
        // 가까이 있으면 ↑ 힌트
        if (G.p && Math.abs(G.p.x - nx) < 62 && Math.abs(G.p.y - ny) < 70) {
          const bx2 = sxb + 16, by2 = syb - 14 + Math.round(Math.sin(t / 320) * 1.5);
          PE(b, bx2, by2, 6, 6, OUT); PE(b, bx2, by2, 5, 5, '#fffaf0');
          drawGlyph(b, ['010', '111', '010', '010', '010'], bx2 - 1, by2 - 2, 1, '#5c3612');
        }
      } else if (it.k === 'b') {
        const bo = it.o; const sxb = Math.round(bo.x * SC) - camW.bx, syb = Math.round(bo.y * SC) - camW.by;
        P(b, sxb - 44, syb - 3, 88, 5, 'rgba(20,12,6,.3)');
        b.save(); b.translate(sxb, syb); if (bo.facing < 0) b.scale(-1, 1);
        if (bo.hitFlash > 0 && (Math.floor(t / 40) % 2)) b.globalAlpha = 0.7;
        A.drawBoss(b, t, { state: bo.state, animT: bo.stateT, phase: bo.phase });
        b.globalAlpha = 1; b.restore();
      } else if (it.k === 'p') {
        const pl = it.o;
        const sxb = Math.round(pl.x * SC) - camW.bx, syb = Math.round(pl.y * SC) - camW.by;
        if (pl.dead) {
          P(b, sxb - 10, syb - 1, 20, 2, 'rgba(20,14,8,.25)');
          b.save(); b.globalAlpha = Math.max(0.35, 1 - pl.deadT * 0.35);
          const fr = A.heroFrame('dead', Math.min(1, Math.floor(pl.deadT * 3)), AK.ART_GEAR);
          b.translate(sxb, syb); if (pl.facing < 0) b.scale(-1, 1); b.drawImage(fr, -A.AX, -A.AY); b.restore();
          continue;
        }
        P(b, sxb - 9, syb - 1, 18, 2, 'rgba(20,14,8,.3)');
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
        const blink = pl.invuln > 0 && pl.hitFlash <= 0 && Math.floor(t / 70) % 2;
        b.save(); if (blink) b.globalAlpha = 0.6;
        b.translate(sxb, syb); if (pl.facing < 0) b.scale(-1, 1);
        b.drawImage(A.heroFrame(anim, frame, gear), -A.AX, -A.AY);
        b.restore(); b.globalAlpha = 1;
        if (pl.hitFlash > 0) {
          b.globalAlpha = Math.min(0.55, 0.35 * pl.hitFlash / 0.25);
          PE(b, sxb, syb - 17, 9, 16, '#ff5446');
          b.globalAlpha = 1;
        }
        if (pl.guardT > 0) {
          b.globalAlpha = 0.6 + 0.2 * Math.sin(t / 140);
          ring(b, sxb, syb - 18, 12, 20, '#a0d8ff', 1);
          ring(b, sxb, syb - 18, 10, 17, '#d8f0ff', 1);
          b.globalAlpha = 1;
        }
        if (!pl.action) {
          // 상호작용 힌트
          let hint = null;
          const npc = (function () { let best = null, bd = 1e9; for (const n of G.npcs) { const nx = n.x * 32 + 16, ny = n.y * 32 + 32; const d = Math.abs(pl.x - nx) + Math.abs((pl.y - 24) - (ny - 28)); if (d < 62 && d < bd) { bd = d; best = n; } } return best; })();
          if (npc) hint = '↑ 대화';
          else {
            for (const c of G.chests) if (!c.opened && Math.abs(pl.x - (c.x * 32 + 16)) < 40 && Math.abs(pl.y - (c.y * 32 + 32)) < 46) { hint = '↑ 열기'; break; }
            if (!hint) for (const pt of G.portals) { const px = pt.x * 32 + 16, py = pt.y * 32 + 32; if (Math.abs(pl.x - px) < 30 && Math.abs((pl.y - 20) - (py - 22)) < 40) { hint = '↑ 포탈'; break; } }
          }
          if (hint) label(sxb + pl.facing * 30, syb - 32 + Math.round(Math.sin(t / 340) * 1.2), hint, 12, { h: 10, bg: '#fffaf0', color: '#5c3612', line: '#2b1d14' });
          else if (G.drops.length) {
            for (const d of G.drops) {
              if (Math.abs(d.x - pl.x) + Math.abs(d.y - (pl.y - 10)) * 0.5 < 58) {
                const dx = Math.round(d.x * SC) - camW.bx, dy = Math.round(d.y * SC) - camW.by - 22;
                PE(b, dx, dy, 6, 6, OUT); PE(b, dx, dy, 5, 5, '#fffaf0');
                texts.push({ text: 'Z', x: dx * K, y: dy * K + K * 0.5, px: 11, color: '#5c3612', bold: 900, align: 'center', stroke: null });
                break;
              }
            }
          }
        }
      }
    }
    // 투사체
    for (const pr of G.projectiles) {
      const sx = Math.round(pr.x * SC) - camW.bx, sy = Math.round(pr.y * SC) - camW.by;
      if (pr.kind === 'shock') {
        const dir = Math.sign(pr.vx) || 1;
        poly(b, [[sx + dir * 7, sy - 6], [sx + dir * 3, sy - 16], [sx - dir * 3, sy - 9], [sx - dir * 6, sy - 22], [sx - dir * 2, sy - 2], [sx - dir * 7, sy - 6]], '#ff9a4a');
        poly(b, [[sx + dir * 5, sy - 6], [sx + dir * 1, sy - 13], [sx - dir * 3, sy - 8], [sx - dir * 4, sy - 17], [sx - dir * 1, sy - 4], [sx - dir * 5, sy - 6]], '#ffd86a');
        P(b, sx - dir * 2 - 1, sy - 12, 3, 5, '#fff0b0');
      } else {
        PE(b, sx, sy, 4, 4, '#5f8a2a'); PE(b, sx, sy, 3.2, 3.2, '#b8e86a'); P(b, sx - 2, sy - 2, 2, 2, '#f4ffd0');
      }
    }
    drawEffects(t);
    A.drawForeground(b, G.map.theme, bx0, by0, t, (G.map && G.map.ambient) || 'petals');

    // 저체력 테두리 (버퍼 가장자리 붉은 픽셀 띠)
    if (G.S && G.S.hp / G.calcStats().maxHp < 0.3 && !G.p.dead) {
      const pulse = 0.25 + 0.15 * Math.sin(t / 220);
      b.globalAlpha = pulse;
      for (const [x, y, w, h] of [[0, 0, LW, 3], [0, LH - 3, LW, 3], [0, 0, 3, LH], [LW - 3, 0, 3, LH]]) P(b, x, y, w, h, '#c81e14');
      b.globalAlpha = 1;
    }
    // 플래시
    if (G.flash > 0.01) { b.globalAlpha = Math.min(1, G.flash * 0.8); P(b, 0, 0, LW, LH, G.flashColor || '#ffffff'); b.globalAlpha = 1; }

    // ── 버퍼 → 메인 캔버스 (니어리스트 확대) ──
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(buf, 0, 0, LW, LH, 0, 0, 1280, 720);
    ctx.restore();

    // ── 고해상도 텍스트 레이어 ──
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.textBaseline = 'middle';
    for (const q of texts) {
      ctx.font = `${q.bold} ${q.px}px ${FONT}`;
      ctx.textAlign = q.align || 'center';
      if (q.stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, q.px * 0.26); ctx.strokeStyle = q.stroke; ctx.strokeText(q.text, Math.round(q.x), Math.round(q.y)); }
      ctx.fillStyle = q.color; ctx.fillText(q.text, Math.round(q.x), Math.round(q.y));
    }
    // 데미지 · 획득 숫자
    for (const pp of G.popups) {
      const k = pp.t / pp.life;
      ctx.globalAlpha = k < 0.68 ? 1 : Math.max(0, 1 - (k - 0.68) / 0.32);
      const px = pp.big ? 28 : 20;
      ctx.font = `900 ${px}px ${FONT}`; ctx.textAlign = 'center';
      ctx.lineJoin = 'round'; ctx.lineWidth = px * 0.26; ctx.strokeStyle = 'rgba(30,20,10,.92)';
      const sx = Math.round((pp.x - camW.x) * 2), sy = Math.round((pp.y - camW.y) * 2);
      ctx.strokeText(pp.text, sx, sy); ctx.fillStyle = pp.color || '#fff'; ctx.fillText(pp.text, sx, sy);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // 전경 파티클 (픽셀)
    // (버퍼에 그려야 픽셀 톤이 유지되므로 다음 프레임 배경 위에 함께 그리도록 아래 별도 패스 없음)
  };

  // 사각형 테두리 (픽셀)
  function ring2(c, x, y, w, h, col, th) {
    P(c, x, y, w, th, col); P(c, x, y + h - th, w, th, col); P(c, x, y, th, h, col); P(c, x + w - th, y, th, h, col);
  }
})();
