/* ============================================================
 * js/art.js : 클린 도트 픽셀 아트 (fillRect 전용 · 곡선/그라데이션 없음)
 * 480×270 오프스크린 버퍼에 그린다.
 * ============================================================ */
(function (global) {
  'use strict';
  const CFG = global.SL.CFG;
  const V = CFG.VIEW;
  const GY = V.GROUND_Y;

  function R(ctx, x, y, w, h, c) {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function hash(n) { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); }

  /* ============================================================
   * 몬스터
   * ============================================================ */
  const SLIME_COLORS = {
    green:  { base: '#5ecf4f', dark: '#2f8f33', hi: '#b9f28f', eye: '#1c1a24', cheek: '#ffb3c1' },
    yellow: { base: '#ffd23f', dark: '#c9961a', hi: '#fff2a8', eye: '#1c1a24', cheek: '#ffb37a' },
    red:    { base: '#e2503c', dark: '#9d2b22', hi: '#ff9a80', eye: '#1c1a24', cheek: '#ffd0c0' },
    black:  { base: '#2d2b40', dark: '#15141f', hi: '#7a68c8', eye: '#ff5a5a', cheek: '#5a4a8a' },
    blackY: { base: '#3a3350', dark: '#1b1729', hi: '#b39cff', eye: '#ff5a5a', cheek: '#6a5aa0' },
    blackR: { base: '#3d2738', dark: '#1c1119', hi: '#c78ac8', eye: '#ff5a5a', cheek: '#8a5a7a' },
  };
  const BLOB_FRAC = [0.38, 0.62, 0.8, 0.92, 0.98, 1, 1, 1, 1, 1, 0.96, 0.86];

  function blobRowFrac(i, h) {
    const idx = Math.min(BLOB_FRAC.length - 1, Math.floor((i / h) * BLOB_FRAC.length));
    return BLOB_FRAC[idx];
  }

  function drawBlob(ctx, cx, footY, w, h, c) {
    cx = Math.round(cx); footY = Math.round(footY);
    // 외곽선 (1px 큰 실루엣)
    for (let i = 0; i <= h; i++) {
      const f = blobRowFrac(Math.min(i, h - 1), h);
      const rw = Math.round((w + 2) * f);
      R(ctx, cx - Math.floor(rw / 2), footY - h - 1 + i, rw, 1, '#1c1a24');
    }
    // 본체
    for (let i = 0; i < h; i++) {
      const f = blobRowFrac(i, h);
      const rw = Math.round(w * f);
      const x = cx - Math.floor(rw / 2), y = footY - h + i;
      R(ctx, x, y, rw, 1, c.base);
      if (i >= Math.floor(h * 0.7)) R(ctx, x, y, rw, 1, i === h - 1 ? c.dark : c.base);
      if (i >= h - 2) R(ctx, x, y, rw, 1, i === h - 1 ? c.dark : c.base);
      // 오른쪽 그늘
      if (i >= Math.floor(h * 0.35)) R(ctx, x + rw - Math.max(1, Math.round(rw * 0.16)), y, Math.max(1, Math.round(rw * 0.16)), 1, c.dark);
    }
    // 하이라이트
    R(ctx, cx - Math.floor(w * 0.26), footY - h + 2, 3, 2, c.hi);
    R(ctx, cx - Math.floor(w * 0.32), footY - h + 4, 1, 1, c.hi);
  }

  function drawSlimeEyes(ctx, cx, footY, w, h, c, facing, angry) {
    cx = Math.round(cx); footY = Math.round(footY);
    const ey = footY - Math.floor(h * 0.68);
    const lx = cx - Math.round(w * 0.26) - 1, rx = cx + Math.round(w * 0.26) - 2;
    if (angry) {
      R(ctx, lx - 1, ey - 1, 4, 1, c.dark); R(ctx, rx - 1, ey - 1, 4, 1, c.dark);
    }
    R(ctx, lx, ey, 3, 4, '#ffffff'); R(ctx, rx, ey, 3, 4, '#ffffff');
    const px = facing >= 0 ? 1 : 0;
    R(ctx, lx + px, ey + 2, 2, 2, c.eye); R(ctx, rx + px, ey + 2, 2, 2, c.eye);
    R(ctx, lx + px, ey + 2, 1, 1, '#ffffff'); R(ctx, rx + px, ey + 2, 1, 1, '#ffffff');
    // 볼터치
    R(ctx, lx - 2, ey + 4, 2, 1, c.cheek); R(ctx, rx + 3, ey + 4, 2, 1, c.cheek);
    // 입
    R(ctx, cx - 1, footY - Math.floor(h * 0.32), 2, 1, '#1c1a24');
  }

  /* ---------- 레드 계열 정사각형 슬라임 (레드 / 블랙 레드) ----------
   * 기획: 몸통은 정사각형에 가까운 형태, 모서리와 직선이 명확해야 하며
   * 일반 슬라임(둥근 블롭)과 실루엣부터 구분된다. 공격 준비(windup)·돌진(attack)
   * 모션에서도 네모난 외형을 유지한다.
   */
  function drawSquareSlime(ctx, x, footY, jy, w, h, c, facing, t, hitFlash, state, stateT, burn, hornColor) {
    const cx = Math.round(x);
    const fy = Math.round(footY + jy);
    const dir = facing >= 0 ? 1 : -1;
    const bob = Math.round(Math.sin(t * 4 + x * 0.05));
    const x0 = cx - Math.floor(w / 2), y0 = fy + bob - h;
    // 그림자
    R(ctx, cx - Math.floor(w / 2) - 1, GY - 2, w + 2, 2, 'rgba(0,0,0,0.25)');
    // 돌진(charge) 잔상 — 뒤쪽으로 직선 스트리크
    if (state === 'attack') {
      for (let i = 0; i < 3; i++) {
        const len = 5 - i;
        const sy = y0 + 3 + i * Math.floor(h / 3);
        const sx0 = dir > 0 ? x0 - 2 - len : x0 + w + 2;
        R(ctx, sx0, sy, len, 2, i === 0 ? c.hi : c.dark);
      }
    }
    // 뿔 (정사각형 블록 · 외곽선 포함)
    if (hornColor) {
      R(ctx, x0, y0 - 5, 4, 5, '#1c1a24'); R(ctx, x0 + 1, y0 - 4, 2, 4, hornColor);
      R(ctx, x0 + w - 4, y0 - 5, 4, 5, '#1c1a24'); R(ctx, x0 + w - 3, y0 - 4, 2, 4, hornColor);
    }
    // 1px 외곽선 + 본체 (모서리·직선이 선명한 정사각형)
    R(ctx, x0 - 1, y0 - 1, w + 2, h + 2, '#1c1a24');
    R(ctx, x0, y0, w, h, c.base);
    // 오른쪽/아래 그늘 (평면 셰이딩)
    R(ctx, x0 + w - 3, y0, 3, h, c.dark);
    R(ctx, x0, y0 + h - 2, w - 3, 2, c.dark);
    // 위쪽 하이라이트 (직선 바)
    R(ctx, x0 + 2, y0 + 2, Math.max(4, w - 8), 2, c.hi);
    R(ctx, x0 + 2, y0 + 5, 2, 2, c.hi);
    // 얼굴 — 분노 눈 + 사각 입
    const ey = y0 + Math.floor(h * 0.36);
    const lx = x0 + 4, rx = x0 + w - 8;
    R(ctx, lx, ey, 3, 4, '#ffffff'); R(ctx, rx, ey, 3, 4, '#ffffff');
    const px = facing >= 0 ? 1 : 0;
    R(ctx, lx + px, ey + 2, 2, 2, c.eye); R(ctx, rx + px, ey + 2, 2, 2, c.eye);
    R(ctx, lx + px, ey + 2, 1, 1, '#ffffff'); R(ctx, rx + px, ey + 2, 1, 1, '#ffffff');
    // 화난 눈썹 (직선)
    R(ctx, lx - 1, ey - 2, 4, 1, c.dark); R(ctx, rx - 1, ey - 2, 4, 1, c.dark);
    // 볼터치 · 입
    R(ctx, lx - 2, ey + 5, 2, 1, c.cheek); R(ctx, rx + 3, ey + 5, 2, 1, c.cheek);
    R(ctx, cx - 2, y0 + Math.floor(h * 0.72), 4, 1, '#1c1a24');
    // 공격 준비: 정사각형 유지 + 깜빡임 + 머리 위 경고 표시
    if (state === 'windup') {
      if (Math.floor(t * 20) % 2 === 0) R(ctx, x0, y0, w, h, 'rgba(255,255,255,0.35)');
      R(ctx, cx - 2, y0 - 11, 4, 4, '#ffd94a'); R(ctx, cx - 1, y0 - 12, 2, 1, '#ffd94a');
    }
    if (hitFlash > 0) R(ctx, x0, y0, w, h, 'rgba(255,255,255,0.55)');
    if (burn) { R(ctx, x0 + 2, y0 - 4, 3, 2, '#ff9a3c'); R(ctx, x0 + w - 6, y0 - 6, 2, 2, '#ffd94a'); }
  }

  function drawSlime(ctx, type, x, footY, jy, facing, t, hitFlash, state, stateT, burn) {
    let key = type;
    if (type === 'b_green') key = 'black';
    else if (type === 'b_yellow') key = 'blackY';
    else if (type === 'b_red') key = 'blackR';
    const c = SLIME_COLORS[key] || SLIME_COLORS.green;
    // 레드 · 블랙 레드는 정사각형 전용 드로잉
    if (type === 'red' || type === 'b_red') {
      const square = type === 'red' ? 20 : 22;
      drawSquareSlime(ctx, x, footY, jy, square, square, c, facing, t, hitFlash, state, stateT, burn, type === 'red' ? '#ffe9a8' : '#c78ac8');
      return;
    }
    let w = type === 'yellow' || type === 'b_yellow' ? 16 : type === 'b_green' ? 18 : 16;
    let h = type === 'b_green' || type === 'b_yellow' ? 14 : 12;
    // 통통 튀는 연출
    const bob = Math.sin(t * 4 + x * 0.05) * 1;
    let sq = 0;
    if (jy < 0) { h += 2; w -= 2; }
    if (state === 'windup') { sq = Math.min(3, Math.floor((0.5 - stateT) * 8)); w += sq; h -= Math.min(2, sq); }
    if (state === 'compress') { w += 4; h -= 3; }
    const fy = footY + jy + (jy >= 0 ? 0 : 0);
    // 그림자
    R(ctx, x - w / 2 - 1, GY - 1, w + 2, 2, 'rgba(0,0,0,0.25)');
    drawBlob(ctx, x, fy + bob, w, h, c);
    // 옐로우 가시
    if (type === 'yellow' || type === 'b_yellow') {
      const sc = type === 'yellow' ? '#c9961a' : '#7a68c8';
      const hy = fy + bob - h;
      R(ctx, x - 6, hy - 2, 2, 3, sc); R(ctx, x - 1, hy - 3, 2, 4, sc); R(ctx, x + 4, hy - 2, 2, 3, sc);
      R(ctx, x - 6, hy - 2, 1, 1, '#fff2a8'); R(ctx, x - 1, hy - 3, 1, 1, '#fff2a8'); R(ctx, x + 4, hy - 2, 1, 1, '#fff2a8');
    }
    // 레드 뿔
    if (type === 'red' || type === 'b_red') {
      const hc = type === 'red' ? '#ffe9a8' : '#c78ac8';
      const hy = fy + bob - h;
      R(ctx, x - 8, hy - 3, 2, 4, hc); R(ctx, x - 9, hy - 4, 1, 2, hc);
      R(ctx, x + 6, hy - 3, 2, 4, hc); R(ctx, x + 8, hy - 4, 1, 2, hc);
    }
    drawSlimeEyes(ctx, x, fy + bob, w, h, c, facing, type === 'red' || type === 'b_red');
    if (state === 'windup') { // 예고 깜빡임
      if (Math.floor(t * 20) % 2 === 0) R(ctx, x - w / 2, fy + bob - h, w, h, 'rgba(255,255,255,0.35)');
      R(ctx, x - 2, fy + bob - h - 6, 4, 2, '#ffd94a');
    }
    if (hitFlash > 0) R(ctx, x - w / 2, fy + bob - h, w, h, 'rgba(255,255,255,0.55)');
    if (burn) { R(ctx, x - 4, fy + bob - h - 4, 3, 2, '#ff9a3c'); R(ctx, x + 2, fy + bob - h - 6, 2, 2, '#ffd94a'); }
  }

  function drawShard(ctx, x, jy, t, black, hitFlash) {
    // 레드 분열체 · 블랙 레드 분열체: 작은 정사각형 (원본과 같은 계열 색, 크기만 작아진 형태)
    const c = black ? SLIME_COLORS.blackR : SLIME_COLORS.red;
    const cx = Math.round(x), fy = Math.round(GY + jy);
    const wob = Math.round(Math.sin(t * 12 + x) * 1);
    const bx = cx - 5 + wob, by = fy - 10;
    // 그림자
    R(ctx, cx - 5, GY - 1, 10, 2, 'rgba(0,0,0,0.22)');
    // 1px 외곽선 + 8x8 본체 (정사각형)
    R(ctx, bx, by, 10, 10, '#1c1a24');
    R(ctx, bx + 1, by + 1, 8, 8, c.base);
    R(ctx, bx + 7, by + 1, 2, 8, c.dark);
    R(ctx, bx + 1, by + 8, 6, 1, c.dark);
    R(ctx, bx + 2, by + 2, 3, 1, c.hi);
    // 눈 (2x2 흰자 + 1x1 눈동자)
    R(ctx, bx + 2, by + 4, 2, 2, '#ffffff'); R(ctx, bx + 5, by + 4, 2, 2, '#ffffff');
    R(ctx, bx + 2, by + 5, 1, 1, c.eye); R(ctx, bx + 5, by + 5, 1, 1, c.eye);
    if (hitFlash > 0) R(ctx, bx + 1, by + 1, 8, 8, 'rgba(255,255,255,0.5)');
  }

  function drawKing(ctx, k, t) {
    const x = Math.round(k.x), yOff = k.yOff || 0;
    let w = 56, h = 44;
    if (k.mode === 'compress') { w = 62; h = 38; }
    else if (k.mode === 'leap' || k.mode === 'mark' || k.mode === 'fall') { w = 50; h = 48; }
    const fy = Math.round(GY + yOff);
    // 그림자
    const sw = Math.max(20, Math.round(56 * (1 - Math.min(0.5, -yOff / 240))));
    R(ctx, x - sw / 2, GY - 2, sw, 3, 'rgba(0,0,0,0.3)');
    const c = { base: '#2a2838', dark: '#13121c', hi: '#6c5cb8', eye: '#ff4646', cheek: '#4a3a7a' };
    drawBlob(ctx, x, fy, w, h, c);
    // 몸 반짝임
    R(ctx, x - 12, fy - h + 6, 3, 3, '#9a8cff');
    R(ctx, x - 16, fy - h + 12, 2, 2, '#6c5cb8');
    // 얼굴 (분노 눈)
    const ey = fy - Math.floor(h * 0.55);
    R(ctx, x - 15, ey, 6, 4, '#ff4646'); R(ctx, x + 9, ey, 6, 4, '#ff4646');
    R(ctx, x - 13, ey + 1, 2, 2, '#ffffff'); R(ctx, x + 11, ey + 1, 2, 2, '#ffffff');
    R(ctx, x - 17, ey - 3, 9, 3, '#13121c'); R(ctx, x + 8, ey - 3, 9, 3, '#13121c');
    // 입
    R(ctx, x - 6, fy - Math.floor(h * 0.28), 12, 3, '#13121c');
    R(ctx, x - 4, fy - Math.floor(h * 0.28) - 1, 2, 2, '#ffffff'); R(ctx, x + 2, fy - Math.floor(h * 0.28) - 1, 2, 2, '#ffffff');
    // 황금 왕관
    const cy = fy - h - 11;
    R(ctx, x - 13, cy + 6, 26, 6, '#1c1a24');
    R(ctx, x - 12, cy + 7, 24, 4, '#ffd23f');
    R(ctx, x - 12, cy + 9, 24, 2, '#c9961a');
    // 왕관 뾰족 3개
    R(ctx, x - 12, cy + 1, 4, 6, '#ffd23f'); R(ctx, x - 11, cy, 2, 2, '#fff2a8');
    R(ctx, x - 2, cy - 1, 4, 8, '#ffd23f'); R(ctx, x - 1, cy - 2, 2, 2, '#fff2a8');
    R(ctx, x + 8, cy + 1, 4, 6, '#ffd23f'); R(ctx, x + 9, cy, 2, 2, '#fff2a8');
    R(ctx, x - 2, cy + 4, 4, 3, '#e2503c'); // 보석
    R(ctx, x - 9, cy + 8, 2, 2, '#e2503c'); R(ctx, x + 7, cy + 8, 2, 2, '#e2503c');
    if (k.hitFlash > 0) R(ctx, x - w / 2, fy - h, w, h, 'rgba(255,255,255,0.5)');
    // 착지 예고 마커
    if (k.mode === 'mark') {
      const tx = Math.round(k.targetX);
      const blink = Math.floor(t * 12) % 2 === 0;
      const col = blink ? 'rgba(255,70,70,0.85)' : 'rgba(255,140,60,0.7)';
      // 수직 예고 기둥 (점선)
      for (let yy = GY - 4; yy > GY - 150; yy -= 8) R(ctx, tx - 16, yy - 6, 32, 4, col);
      // 바닥 원형 표식 (픽셀 사각 테두리)
      R(ctx, tx - 32, GY - 2, 64, 3, col);
      R(ctx, tx - 24, GY - 5, 48, 2, col);
      R(ctx, tx - 40, GY - 1, 6, 2, col); R(ctx, tx + 34, GY - 1, 6, 2, col);
    }
  }

  function drawShockFx(ctx, fx) {
    const pr = Math.min(1, fx.t / (fx.life * 0.75));
    const rad = fx.radius * pr;
    const x = Math.round(fx.x), y = GY;
    const col = Math.floor(fx.t * 30) % 2 === 0 ? '#ffd94a' : '#ff8a4a';
    const n = 18;
    for (let i = 0; i < n; i++) {
      const ang = Math.PI * (i / (n - 1));
      const px = x + Math.cos(ang) * rad, py = y - Math.sin(ang) * rad * 0.5;
      R(ctx, px - 1, py - 1, 3, 3, col);
    }
    // 바닥 먼지
    R(ctx, x - rad, y - 3, rad * 2, 2, 'rgba(255,220,160,0.5)');
  }

  /* ============================================================
   * 플레이어 · NPC
   * ============================================================ */
  const HERO = {
    skin: '#ffd9b0', skinShade: '#e8b48a', hair: '#6b4226', hairHi: '#8f5e3a',
    shirt: '#4f8fd8', shirtShade: '#3567a8', pants: '#3d4a6b', boots: '#5c3b22',
    eye: '#1c1a24', blush: '#ff9aa0', outline: '#1c1a24', belt: '#c9961a',
  };

  function drawHeroBase(ctx, x, footY, facing, c, o) {
    o = o || {};
    x = Math.round(x); footY = Math.round(footY);
    const f = facing >= 0 ? 1 : -1;
    const X = function (px) { return x + (f > 0 ? px : -px - 1); }; // 1px 거울 헬퍼(좌우 대칭 rect용)
    const xx = function (px, w) { return f > 0 ? x + px : x - px - w; };
    const step = o.step || 0;
    const bob = o.bob || 0;
    const wAir = o.air ? 1 : 0;
    // 그림자
    R(ctx, x - 7, GY - 1, 14, 2, 'rgba(0,0,0,0.25)');
    // 외곽 실루엣 (1px 여유)
    R(ctx, x - 8, footY - 24 + bob, 16, 24, '#1c1a24');
    // 다리
    const legL = step === 1 ? -1 : 0, legR = step === 2 ? -1 : 0;
    if (o.air) {
      R(ctx, x - 4, footY - 7, 3, 4, c.pants); R(ctx, x + 1, footY - 7, 3, 4, c.pants);
      R(ctx, x - 5, footY - 4, 4, 3, c.boots); R(ctx, x + 1, footY - 4, 4, 3, c.boots);
    } else {
      R(ctx, x - 4, footY - 6 + legL, 3, 3, c.pants); R(ctx, x + 1, footY - 6 + legR, 3, 3, c.pants);
      R(ctx, x - 4, footY - 3 + legL, 3, 3, c.boots); R(ctx, x + 1, footY - 3 + legR, 3, 3, c.boots);
    }
    // 몸통 (셔츠)
    R(ctx, x - 5, footY - 13 + bob, 10, 7, c.shirt);
    R(ctx, x - 5, footY - 13 + bob, 10, 1, c.shirtShade);
    R(ctx, x + 3, footY - 12 + bob, 2, 6, c.shirtShade);
    // 벨트
    R(ctx, x - 5, footY - 8 + bob, 10, 1, c.belt || '#c9961a');
    R(ctx, x - 1, footY - 8 + bob, 2, 1, '#fff2a8');
    // 앞팔 (무기 든 팔)
    R(ctx, xx(4, 3), footY - 12 + bob, 3, 5, c.shirt);
    R(ctx, xx(4, 2), footY - 8 + bob, 2, 2, c.skin);
    // 뒷팔
    R(ctx, xx(-6, 2), footY - 12 + bob, 2, 5, c.shirtShade);
    R(ctx, xx(-6, 2), footY - 8 + bob, 2, 2, c.skinShade);
    // 머리 (2등신 큰 머리)
    R(ctx, x - 6, footY - 23 + bob, 12, 10, c.skin);
    // 머리카락
    R(ctx, x - 6, footY - 23 + bob, 12, 3, c.hair);
    R(ctx, x - 6, footY - 23 + bob, 12, 1, c.hairHi);
    R(ctx, xx(-6, 2), footY - 21 + bob, 2, 5, c.hair);
    R(ctx, xx(5, 1), footY - 22 + bob, 1, 3, c.hair);
    // 앞머리(비스듬)
    R(ctx, xx(-2, 4), footY - 20 + bob, 4, 1, c.hair);
    R(ctx, xx(3, 2), footY - 21 + bob, 2, 2, c.hair);
    // 얼굴 위치는 바라보는 방향으로 1px 치우침
    const fo = f; // face offset
    // 눈 (큰 반짝이 눈)
    const ex1 = f > 0 ? -3 : -3 + 0; // 대칭: 왼눈/오른눈
    R(ctx, x - 4 + (f > 0 ? 1 : 0), footY - 19 + bob, 2, 3, '#ffffff');
    R(ctx, x + 2 + (f > 0 ? 0 : -1), footY - 19 + bob, 2, 3, '#ffffff');
    R(ctx, x - 3 + (f > 0 ? 1 : 0), footY - 18 + bob, 1, 2, c.eye);
    R(ctx, x + 3 + (f > 0 ? 0 : -1), footY - 18 + bob, 1, 2, c.eye);
    R(ctx, x - 3 + (f > 0 ? 1 : 0), footY - 18 + bob, 1, 1, '#ffffff');
    // 볼터치
    R(ctx, x - 5 + (f > 0 ? 1 : 0), footY - 16 + bob, 2, 1, c.blush);
    R(ctx, x + 4 + (f > 0 ? 0 : -1) - 1, footY - 16 + bob, 2, 1, c.blush);
    // 입
    R(ctx, x + (f > 0 ? 0 : -1), footY - 15 + bob, 2, 1, '#a0564a');
  }

  /* 무기(막대기) 그리기: 손 위치에서 각도대로 선 */
  function drawStick(ctx, hx, hy, angle, len, swing) {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    for (let i = 0; i < len; i++) {
      const px = hx + dx * i, py = hy + dy * i;
      const w = i >= len - 2 ? 3 : 2;
      R(ctx, px - 1, py - 1, w + 1, w + 1, '#2a1a10');
      R(ctx, px, py, w, w, i >= len - 3 ? '#c98b4a' : (swing ? '#e0a860' : '#a86a34'));
    }
    R(ctx, hx - 2, hy - 2, 4, 4, '#5c3b22');
  }

  function drawPlayer(ctx, P, t, hasWeapon, attackAnim, skillAnim, hurtAnim, invulnBlink) {
    if (invulnBlink) return;
    const x = Math.round(P.x), footY = Math.round(P.y);
    const step = P.moving && P.onGround ? (Math.floor(t * 9) % 4) + 1 : 0;
    const stepCls = step === 1 ? 1 : step === 3 ? 2 : 0;
    const bob = P.onGround ? (P.moving ? (step === 2 ? 0 : 0) : (Math.floor(t * 2) % 2 === 0 ? 0 : 1) * 0) : -1;
    const c = Object.assign({}, HERO);
    drawHeroBase(ctx, x, footY, P.facing, c, { step: stepCls, bob: bob, air: !P.onGround });
    // 무기
    const f = P.facing;
    const hx = x + (f > 0 ? 5 : -5), hy = footY - 10 + bob;
    if (hasWeapon) {
      if (skillAnim > 0) {
        const pr = 1 - skillAnim / 0.3;
        const ang = -Math.PI / 2 + Math.min(1, pr * 1.6) * 0.5 * (f > 0 ? 1 : -1);
        drawStick(ctx, hx, hy - 3, f > 0 ? ang : Math.PI - ang, 24, true);
      } else if (attackAnim > 0) {
        const pr = 1 - attackAnim / 0.18; // 0→1
        const a0 = -2.0, a1 = 0.7;
        let ang = a0 + (a1 - a0) * pr;
        if (f < 0) ang = Math.PI - ang;
        drawStick(ctx, hx, hy, ang, 18, true);
      } else {
        let ang = f > 0 ? -0.9 : Math.PI + 0.9;
        drawStick(ctx, hx + (f > 0 ? -1 : 1), hy + 1, ang, 16, false);
      }
    }
    if (hurtAnim > 0) R(ctx, x - 8, footY - 24, 16, 24, 'rgba(255,80,80,0.35)');
  }

  const NPC_LOOKS = {
    weapon: { skin: '#ffd9b0', skinShade: '#e8b48a', hair: '#3a2a1c', hairHi: '#5a4030', shirt: '#c94f3d', shirtShade: '#943426', pants: '#4a3b2a', boots: '#3a2a1c', eye: '#1c1a24', blush: '#ff9aa0', belt: '#ffd23f', hat: 'bandana', apron: '#f2e2c0' },
    smith: { skin: '#e8b48a', skinShade: '#c9946a', hair: '#2b2b2b', hairHi: '#4a4a4a', shirt: '#6a6a72', shirtShade: '#47474f', pants: '#3b3b42', boots: '#2a2a2e', eye: '#1c1a24', blush: '#d98a7a', belt: '#3a2a1c', hat: 'bald', beard: '#2b2b2b', apron: '#8a6a4a' },
    loot: { skin: '#ffd9b0', skinShade: '#e8b48a', hair: '#5a4a2a', hairHi: '#7a6a3a', shirt: '#4f9a5a', shirtShade: '#356e3d', pants: '#4a3b2a', boots: '#3a2a1c', eye: '#1c1a24', blush: '#ff9aa0', belt: '#c9961a', hat: 'hood' },
    potion: { skin: '#ffe0c0', skinShade: '#e8b890', hair: '#9a6ad0', hairHi: '#b98ae8', shirt: '#8a5ad0', shirtShade: '#623a9c', pants: '#4a3a6a', boots: '#3a2a4a', eye: '#1c1a24', blush: '#ff9aa0', belt: '#ffd23f', hat: 'witch' },
    villager: { skin: '#ffd9b0', skinShade: '#e8b48a', hair: '#8a5a2a', hairHi: '#b07a40', shirt: '#e8a84a', shirtShade: '#b87a2a', pants: '#5a7a3a', boots: '#5c3b22', eye: '#1c1a24', blush: '#ff9aa0', belt: '#8a5a2a', hat: 'straw', apron: '#fff0d0' },
    traveler: { skin: '#e8c09a', skinShade: '#c99a72', hair: '#2a3a5a', hairHi: '#3d5280', shirt: '#3a6a8a', shirtShade: '#264a62', pants: '#4a4038', boots: '#3a2a1e', eye: '#1c1a24', blush: '#e89a8a', belt: '#c9961a', hat: 'brim', cape: '#d97a3a' },
  };

  function drawNpc(ctx, look, x, footY, t) {
    const c = NPC_LOOKS[look] || NPC_LOOKS.villager;
    const bob = Math.floor(t * 1.6 + x) % 2 === 0 ? 0 : 1;
    const xx = x - 8;
    // 외곽선
    R(ctx, x - 8, footY - 24, 16, 24, '#1c1a24');
    // 망토(여행자)
    if (c.cape) {
      R(ctx, x - 7, footY - 14, 3, 10, c.cape);
      R(ctx, x + 5, footY - 14, 2, 10, c.cape);
    }
    // 다리/부츠
    R(ctx, x - 4, footY - 6, 3, 3, c.pants); R(ctx, x + 1, footY - 6, 3, 3, c.pants);
    R(ctx, x - 4, footY - 3, 3, 3, c.boots); R(ctx, x + 1, footY - 3, 3, 3, c.boots);
    // 몸통
    R(ctx, x - 5, footY - 13 + bob, 10, 7, c.shirt);
    R(ctx, x - 5, footY - 13 + bob, 10, 1, c.shirtShade);
    R(ctx, x + 3, footY - 12 + bob, 2, 6, c.shirtShade);
    if (c.apron) { R(ctx, x - 3, footY - 10 + bob, 6, 4, c.apron); R(ctx, x - 3, footY - 10 + bob, 6, 1, '#d8c8a8'); }
    if (c.beard) { R(ctx, x - 4, footY - 16 + bob, 8, 3, c.beard); R(ctx, x - 2, footY - 13 + bob, 4, 2, c.beard); }
    R(ctx, x - 5, footY - 8 + bob, 10, 1, c.belt);
    // 팔
    R(ctx, x - 7, footY - 12 + bob, 2, 5, c.shirtShade); R(ctx, x - 7, footY - 8 + bob, 2, 2, c.skinShade);
    R(ctx, x + 5, footY - 12 + bob, 2, 5, c.shirt); R(ctx, x + 5, footY - 8 + bob, 2, 2, c.skin);
    // 머리
    R(ctx, x - 6, footY - 23 + bob, 12, 10, c.skin);
    R(ctx, x - 6, footY - 23 + bob, 12, 3, c.hair);
    R(ctx, x - 6, footY - 23 + bob, 12, 1, c.hairHi);
    R(ctx, x - 6, footY - 21 + bob, 2, 4, c.hair);
    R(ctx, x + 4, footY - 21 + bob, 2, 4, c.hair);
    // 눈/볼/입
    R(ctx, x - 3, footY - 19 + bob, 2, 3, '#ffffff'); R(ctx, x + 1, footY - 19 + bob, 2, 3, '#ffffff');
    R(ctx, x - 2, footY - 18 + bob, 1, 2, c.eye); R(ctx, x + 2, footY - 18 + bob, 1, 2, c.eye);
    R(ctx, x - 5, footY - 16 + bob, 2, 1, c.blush); R(ctx, x + 3, footY - 16 + bob, 2, 1, c.blush);
    R(ctx, x - 1, footY - 15 + bob, 2, 1, '#a0564a');
    // 모자
    if (c.hat === 'bandana') {
      R(ctx, x - 7, footY - 24 + bob, 14, 3, '#ffffff'); R(ctx, x - 7, footY - 24 + bob, 14, 1, '#d0d0d0');
      R(ctx, x - 7, footY - 22 + bob, 14, 1, '#e8e8e8'); R(ctx, x + 4, footY - 23 + bob, 4, 2, '#ffffff');
    } else if (c.hat === 'straw') {
      R(ctx, x - 10, footY - 24 + bob, 20, 2, '#e8c060'); R(ctx, x - 10, footY - 24 + bob, 20, 1, '#ffe08a');
      R(ctx, x - 5, footY - 28 + bob, 10, 4, '#e8c060'); R(ctx, x - 5, footY - 26 + bob, 10, 1, '#c99a3a');
      R(ctx, x - 5, footY - 28 + bob, 10, 1, '#ffe08a');
    } else if (c.hat === 'witch') {
      R(ctx, x - 10, footY - 24 + bob, 20, 2, '#623a9c');
      R(ctx, x - 4, footY - 28 + bob, 8, 4, '#8a5ad0'); R(ctx, x - 2, footY - 31 + bob, 4, 3, '#8a5ad0');
      R(ctx, x - 1, footY - 33 + bob, 2, 2, '#b98ae8');
      R(ctx, x - 4, footY - 25 + bob, 8, 1, '#ffd23f');
      R(ctx, x + 1, footY - 30 + bob, 2, 2, '#ffd23f');
    } else if (c.hat === 'hood') {
      R(ctx, x - 7, footY - 26 + bob, 14, 6, '#356e3d'); R(ctx, x - 7, footY - 26 + bob, 14, 1, '#4f9a5a');
      R(ctx, x - 6, footY - 21 + bob, 2, 5, '#356e3d'); R(ctx, x + 4, footY - 21 + bob, 2, 5, '#356e3d');
    } else if (c.hat === 'brim') {
      R(ctx, x - 10, footY - 24 + bob, 20, 2, '#3a5a7a'); R(ctx, x - 10, footY - 24 + bob, 20, 1, '#5a7a9a');
      R(ctx, x - 5, footY - 28 + bob, 10, 4, '#3a5a7a'); R(ctx, x - 5, footY - 26 + bob, 10, 1, '#c9961a');
    } else if (c.hat === 'bald') {
      R(ctx, x - 4, footY - 24 + bob, 8, 2, '#e8b48a');
      R(ctx, x - 2, footY - 25 + bob, 4, 1, '#f0c49a');
    }
  }

  /* NPC 소품/건물 일부 */
  function drawNpcProps(ctx, look, x, footY, t) {
    if (look === 'weapon') {
      // 무기 거치대
      R(ctx, x + 12, footY - 22, 2, 22, '#2a1a10'); R(ctx, x + 12, footY - 22, 2, 22, '#6b4226');
      R(ctx, x + 16, footY - 20, 2, 20, '#6b4226');
      R(ctx, x + 10, footY - 24, 12, 2, '#6b4226');
      // 검 실루엣
      R(ctx, x + 15, footY - 26, 2, 10, '#c8d4e0'); R(ctx, x + 13, footY - 17, 6, 2, '#c9961a');
    } else if (look === 'smith') {
      // 모루 + 망치
      R(ctx, x + 11, footY - 8, 12, 4, '#4a4a52'); R(ctx, x + 14, footY - 4, 6, 3, '#3a3a42'); R(ctx, x + 12, footY - 1, 10, 1, '#2a2a30');
      R(ctx, x + 14, footY - 12, 6, 4, '#5a5a64');
      // 화덕
      R(ctx, x - 28, footY - 20, 14, 20, '#5a4a3a'); R(ctx, x - 26, footY - 16, 10, 8, '#1c1a24');
      R(ctx, x - 24, footY - 12, 6, 4, '#ff8a3a'); R(ctx, x - 23, footY - 15, 4, 4, '#ffd94a');
    } else if (look === 'loot') {
      // 자루
      R(ctx, x + 10, footY - 12, 14, 12, '#1c1a24'); R(ctx, x + 11, footY - 11, 12, 10, '#c9961a');
      R(ctx, x + 12, footY - 13, 10, 3, '#a87a1a'); R(ctx, x + 14, footY - 9, 4, 4, '#6fd45a');
    } else if (look === 'potion') {
      // 약병 선반
      R(ctx, x + 10, footY - 16, 16, 2, '#6b4226');
      const cols = ['#e2503c', '#4f8fd8', '#7ee36b', '#d05ad0'];
      for (let i = 0; i < 4; i++) {
        R(ctx, x + 12 + i * 3.5, footY - 22, 3, 5, '#ffffff'); R(ctx, x + 12.5 + i * 3.5, footY - 21, 2, 3, cols[i]);
        R(ctx, x + 13 + i * 3.5, footY - 23, 1, 1, '#6b4226');
      }
    } else if (look === 'traveler') {
      // 이정표
      R(ctx, x + 14, footY - 26, 2, 26, '#2a1a10'); R(ctx, x + 14, footY - 26, 2, 26, '#8a6a4a');
      R(ctx, x + 6, footY - 24, 18, 5, '#b08a5a'); R(ctx, x + 6, footY - 24, 18, 1, '#d0aa7a');
      R(ctx, x + 20, footY - 23, 4, 3, '#b08a5a'); R(ctx, x + 8, footY - 26, 4, 2, '#b08a5a');
    } else if (look === 'villager') {
      // 꽃밭 울타리
      for (let i = 0; i < 16; i++) { R(ctx, x + 12 + i * 4, footY - 8, 1, 8, '#8a6a4a'); R(ctx, x + 12 + i * 4, footY - 6, 4, 1, '#8a6a4a'); }
      R(ctx, x + 14, footY - 9, 2, 2, '#ff8ab0'); R(ctx, x + 22, footY - 9, 2, 2, '#ffd94a'); R(ctx, x + 30, footY - 9, 2, 2, '#ff8ab0');
    }
  }

  /* ============================================================
   * 배경 · 지형 · 건물
   * ============================================================ */
  const THEMES = {
    town:   { sky: ['#8fd3f4', '#b8e6f8'], hill1: '#7fc97a', hill2: '#5fae62', grass: '#5ecf4f', grassDark: '#3fa23a', dirt: '#9a6a3f', dirtDark: '#7a5230', pebble: '#c9961a', plat: '#a8763f', platTop: '#d9a45a' },
    meadow: { sky: ['#8fd3f4', '#c4ecfa'], hill1: '#7fc97a', hill2: '#5fae62', grass: '#5ecf4f', grassDark: '#3fa23a', dirt: '#9a6a3f', dirtDark: '#7a5230', pebble: '#b8864a', plat: '#a8763f', platTop: '#d9a45a' },
    swamp:  { sky: ['#789a86', '#a9c2a0'], hill1: '#5f8a66', hill2: '#476e52', grass: '#6aa34a', grassDark: '#3f7a3a', dirt: '#5a5a3a', dirtDark: '#42422a', pebble: '#7a8a4a', plat: '#6a6a3a', platTop: '#8a9a4a' },
    nest:   { sky: ['#3a1a2a', '#8a3a2a'], hill1: '#6a2a2a', hill2: '#4a1a20', grass: '#8a3a30', grassDark: '#5a1f1a', dirt: '#3a2020', dirtDark: '#2a1414', pebble: '#c95a3a', plat: '#5a2a28', platTop: '#c95a3a' },
    boss:   { sky: ['#14101f', '#2a1a3a'], hill1: '#241a34', hill2: '#1a1226', grass: '#3a2a4a', grassDark: '#221830', dirt: '#1a1424', dirtDark: '#120d18', pebble: '#6a5a9a', plat: '#3a2a4a', platTop: '#6a5a9a' },
  };

  function drawCloud(ctx, x, y, s, col) {
    R(ctx, x, y, 16 * s, 5 * s, col); R(ctx, x + 4 * s, y - 3 * s, 10 * s, 3 * s, col); R(ctx, x + 10 * s, y - 2 * s, 8 * s, 3 * s, col);
  }
  function drawTree(ctx, x, footY, s, trunk, leaf, leafHi, leafDark) {
    const tw = Math.round(5 * s), th = Math.round(18 * s);
    R(ctx, x - tw / 2, footY - th, tw, th, '#1c1a24');
    R(ctx, x - tw / 2 + 1, footY - th, tw - 2, th, trunk);
    const cy = footY - th - 8 * s;
    R(ctx, x - 12 * s, cy - 12 * s, 24 * s, 22 * s, '#1c1a24');
    R(ctx, x - 11 * s, cy - 11 * s, 22 * s, 20 * s, leafDark);
    R(ctx, x - 9 * s, cy - 11 * s, 18 * s, 16 * s, leaf);
    R(ctx, x - 7 * s, cy - 10 * s, 8 * s, 6 * s, leafHi);
    R(ctx, x + 4 * s, cy + 3 * s, 6 * s, 4 * s, leafDark);
  }
  function drawBush(ctx, x, footY, col, dark) {
    R(ctx, x - 8, footY - 6, 16, 6, '#1c1a24'); R(ctx, x - 7, footY - 5, 14, 5, col); R(ctx, x - 5, footY - 8, 10, 4, col);
    R(ctx, x + 2, footY - 4, 5, 4, dark);
  }
  function drawFlower(ctx, x, footY, col) {
    R(ctx, x, footY - 5, 1, 5, '#3fa23a'); R(ctx, x - 1, footY - 6, 3, 2, col); R(ctx, x, footY - 7, 1, 1, '#fff2a8');
  }

  function drawSky(ctx, theme, t, mapId) {
    const th = THEMES[mapId];
    // 하늘을 띠로 (플랫) — 화면 전체를 덮어 이전 프레임 잔상 없음
    R(ctx, 0, 0, V.W, V.H, th.sky[1]); R(ctx, 0, 0, V.W, 46, th.sky[0]);
    if (mapId === 'town' || mapId === 'meadow') {
      // 해
      R(ctx, 404, 22, 20, 20, '#fff2a8'); R(ctx, 406, 20, 16, 24, '#fff2a8'); R(ctx, 400, 26, 28, 12, '#fff2a8'); R(ctx, 408, 24, 12, 12, '#ffd94a');
      // 구름 (느리게 흐름)
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 150 + t * (4 + i)) % (V.W + 80)) - 60;
        drawCloud(ctx, cx, 26 + (i % 2) * 18, 1 + (i % 2), '#ffffff');
      }
    } else if (mapId === 'swamp') {
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 160 + t * 3) % (V.W + 80)) - 60;
        drawCloud(ctx, cx, 30 + (i % 2) * 16, 2, '#c9d8c0');
      }
    } else if (mapId === 'nest') {
      // 멀리 화산
      R(ctx, 350, 60, 70, 40, '#5a2222'); R(ctx, 365, 46, 40, 16, '#5a2222'); R(ctx, 376, 54, 18, 8, '#ff8a3a'); R(ctx, 380, 58, 10, 4, '#ffd94a');
      for (let i = 0; i < 10; i++) { // 불티
        const bx = (hash(i) * V.W + t * 9) % V.W; const by = V.H - ((t * 14 + hash(i + 20) * 200) % 280);
        R(ctx, bx, by, 2, 2, i % 2 ? '#ff8a3a' : '#ffd94a');
      }
    } else if (mapId === 'boss') {
      // 동굴 천장 종유석 + 횃불 빛 기둥
      for (let i = 0; i < 14; i++) {
        const sx = i * 38 + (i % 2) * 12;
        R(ctx, sx, 0, 10, 14 + (i % 3) * 8, '#1a1226'); R(ctx, sx + 2, 0, 6, 10 + (i % 3) * 8, '#241a34');
      }
      for (let i = 0; i < 5; i++) { const px = 60 + i * 130; R(ctx, px, 30, 2, 100, 'rgba(150,120,255,0.08)'); }
    }
  }

  function drawHills(ctx, mapId, camX, t) {
    const th = THEMES[mapId];
    const off = -camX * 0.35;
    for (let i = -1; i < 8; i++) {
      const bx = off + i * 110;
      R(ctx, bx, 118, 110, 40, th.hill2);
      R(ctx, bx + 20, 104, 70, 14, th.hill2);
      R(ctx, bx + 35, 96, 40, 8, th.hill2);
    }
    const off2 = -camX * 0.55;
    for (let i = -1; i < 8; i++) {
      const bx = off2 + i * 90 + 40;
      R(ctx, bx, 140, 90, 30, th.hill1);
      R(ctx, bx + 18, 128, 54, 12, th.hill1);
      R(ctx, bx + 30, 122, 30, 6, th.hill1);
    }
  }

  function drawGround(ctx, mapId, camX, mapW) {
    const th = THEMES[mapId];
    R(ctx, 0, GY, V.W, V.H - GY, th.dirt);
    R(ctx, 0, GY, V.W, 4, th.grass);
    R(ctx, 0, GY + 4, V.W, 2, th.grassDark);
    // 잔디 삐죽 + 흙 디테일 (월드 타일 → 화면 좌표)
    const cam = Math.round(camX);
    const t0 = Math.floor(cam / 16) - 1, t1 = Math.floor((cam + V.W) / 16) + 1;
    for (let tx = t0; tx <= t1; tx++) {
      const sx = tx * 16 - cam;
      const h = hash(tx * 7.3);
      if (h > 0.55) R(ctx, sx + 3, GY - 2, 2, 2, th.grass);
      if (h > 0.8) R(ctx, sx + 10, GY - 1, 1, 1, th.grass);
      if (hash(tx * 3.1 + 1) > 0.5) R(ctx, sx + 2, GY + 12 + Math.floor(hash(tx) * 30), 3, 2, th.dirtDark);
      if (hash(tx * 5.7 + 2) > 0.6) R(ctx, sx + 9, GY + 18 + Math.floor(hash(tx + 4) * 26), 2, 2, th.pebble);
      if (hash(tx * 2.9 + 5) > 0.7) R(ctx, sx + 6, GY + 8, 2, 2, th.pebble);
      if (mapId === 'swamp' && hash(tx * 11.3) > 0.6) { R(ctx, sx, GY - 1, 16, 3, '#3f7a8a'); R(ctx, sx + 3, GY - 2, 6, 1, '#7fc2c8'); }
      if (mapId === 'nest' && hash(tx * 9.1) > 0.62) { R(ctx, sx + 4, GY - 1, 6, 2, '#ff8a3a'); R(ctx, sx + 6, GY - 2, 2, 1, '#ffd94a'); }
      if (mapId === 'boss' && tx % 6 === 0) { R(ctx, sx + 2, GY + 8, 4, 2, '#6a5a9a'); R(ctx, sx + 3, GY + 7, 2, 1, '#9a8cff'); }
    }
    if (mapId === 'swamp') {
      for (let i = 0; i < 5; i++) {
        const fx = ((i * 120 - cam * 0.1 + 240) % (V.W + 120)) - 60;
        R(ctx, fx, 186 + i * 5, 90, 3, 'rgba(210,230,210,0.22)');
      }
    }
  }

  function drawPlatform(ctx, mapId, pl, camX) {
    const th = THEMES[mapId];
    const x = Math.round(pl.x - camX), y = pl.y;
    if (x + pl.w < -4 || x > V.W + 4) return;
    R(ctx, x - 1, y, pl.w + 2, 9, '#1c1a24');
    R(ctx, x, y, pl.w, 4, th.platTop);
    R(ctx, x, y + 4, pl.w, 4, th.plat);
    R(ctx, x, y + 8, pl.w, 1, th.dirtDark);
    for (let i = 6; i < pl.w; i += 12) R(ctx, x + i, y + 5, 2, 2, th.dirtDark);
    // 지지 기둥
    R(ctx, x + 6, y + 9, 3, 8, th.plat); R(ctx, x + pl.w - 9, y + 9, 3, 8, th.plat);
  }

  function drawHouse(ctx, cx, footY, w, h, wall, wallShade, roof, roofHi, doorCol) {
    const x = Math.round(cx - w / 2), y = footY - h;
    R(ctx, x - 1, y - 1, w + 2, h + 1, '#1c1a24');
    R(ctx, x, y, w, h, wall);
    R(ctx, x + w - 10, y, 10, h, wallShade);
    // 지붕 (계단식)
    R(ctx, x - 8, y - 12, w + 16, 12, '#1c1a24');
    R(ctx, x - 6, y - 11, w + 12, 10, roof);
    R(ctx, x - 3, y - 15, w + 6, 5, '#1c1a24');
    R(ctx, x - 1, y - 14, w + 2, 4, roofHi);
    R(ctx, x + 2, y - 18, w - 4, 4, '#1c1a24');
    R(ctx, x + 4, y - 17, w - 8, 3, roof);
    // 문
    R(ctx, x + (w / 2 - 6), footY - 16, 12, 16, '#1c1a24');
    R(ctx, x + (w / 2 - 5), footY - 15, 10, 15, doorCol);
    R(ctx, x + (w / 2 + 2), footY - 8, 2, 2, '#ffd23f');
    // 창문
    R(ctx, x + 8, y + 8, 10, 9, '#1c1a24'); R(ctx, x + 9, y + 9, 8, 7, '#bfe6f8'); R(ctx, x + 12, y + 9, 1, 7, '#1c1a24'); R(ctx, x + 9, y + 12, 8, 1, '#1c1a24');
    R(ctx, x + w - 18, y + 8, 10, 9, '#1c1a24'); R(ctx, x + w - 17, y + 9, 8, 7, '#bfe6f8'); R(ctx, x + w - 14, y + 9, 1, 7, '#1c1a24'); R(ctx, x + w - 17, y + 12, 8, 1, '#1c1a24');
  }

  function drawTownDecor(ctx, camX, t, state) {
    ctx.save(); ctx.translate(-Math.round(camX), 0);
    // 집들 (NPC 뒤)
    drawHouse(ctx, 118, GY, 58, 44, '#e8d8b8', '#cbb894', '#4a6a9a', '#6a8aba', '#6b4226');
    // 간판: 검
    R(ctx, 104, GY - 62, 28, 8, '#1c1a24'); R(ctx, 105, GY - 61, 26, 6, '#c9961a');
    R(ctx, 117, GY - 60, 2, 8, '#d0d8e0'); R(ctx, 114, GY - 53, 8, 2, '#8a5a2a');
    // 대장장이 (246)
    // 석조 건물 + 굴뚝 연기
    drawHouse(ctx, 246, GY, 62, 44, '#9a9aa2', '#7a7a82', '#5a4a4a', '#7a6a6a', '#4a3a2a');
    R(ctx, 266, GY - 72, 8, 18, '#6a6a72'); R(ctx, 265, GY - 74, 10, 3, '#4a4a52');
    for (let i = 0; i < 3; i++) { const sy = GY - 78 - ((t * 12 + i * 10) % 26); R(ctx, 268 + Math.sin(t * 2 + i) * 3, sy, 4, 4, 'rgba(220,220,220,' + (0.6 - i * 0.15) + ')'); }
    // 전리품 상점 (382): 천막 가판대
    const lx = 382 - 30;
    R(ctx, lx - 1, GY - 37, 62, 6, '#1c1a24'); R(ctx, lx, GY - 36, 60, 4, '#c94f3d');
    for (let i = 0; i < 5; i++) R(ctx, lx + i * 12, GY - 36, 6, 4, '#f2e2c0');
    R(ctx, lx + 2, GY - 31, 3, 31, '#6b4226'); R(ctx, lx + 55, GY - 31, 3, 31, '#6b4226');
    R(ctx, lx, GY - 14, 60, 3, '#8a5a2a'); R(ctx, lx + 2, GY - 13, 56, 8, '#a8763f');
    // 진열 점액 병
    const jc = ['#6fd45a', '#ffd94a', '#e2533f', '#2b2b3a'];
    for (let i = 0; i < 4; i++) { R(ctx, lx + 8 + i * 11, GY - 20, 7, 7, '#1c1a24'); R(ctx, lx + 9 + i * 11, GY - 19, 5, 5, jc[i]); }
    // 물약 상점 (516)
    drawHouse(ctx, 516, GY, 58, 42, '#efe0f0', '#cdb8d0', '#8a5ad0', '#a87ae8', '#5a3a8a');
    // 간판: 물약병
    R(ctx, 502, GY - 60, 28, 10, '#1c1a24'); R(ctx, 503, GY - 59, 26, 8, '#fff0f8');
    R(ctx, 512, GY - 58, 8, 6, '#7ee36b'); R(ctx, 515, GY - 61, 2, 3, '#8a5a2a');
    // 주민 집 (668) — NPC 뒤 작은 집
    drawHouse(ctx, 668, GY, 50, 36, '#f2e2c0', '#d6c4a2', '#c98a3a', '#e0a85a', '#8a5a2a');
    // 여행자 (806): 천막
    R(ctx, 806 - 2, GY - 30, 44, 30, '#1c1a24');
    for (let i = 0; i < 14; i++) R(ctx, 806 + 6 - i, GY - 29 + i * 2, 32 + i * 2, 2, i % 4 < 2 ? '#d97a3a' : '#f2d0a0');
    R(ctx, 806 + 12, GY - 16, 8, 16, '#1c1a24'); R(ctx, 806 + 13, GY - 15, 6, 15, '#3a2a1e');
    // 울타리 + 우물 + 꽃
    for (let i = 0; i < 12; i++) { R(ctx, 30 + i * 7, GY - 9, 2, 9, '#8a6a4a'); R(ctx, 30 + i * 7, GY - 7, 7, 2, '#a87a4a'); }
    R(ctx, 588, GY - 14, 26, 6, '#6a6a72'); R(ctx, 591, GY - 8, 20, 8, '#7a7a82'); R(ctx, 600, GY - 18, 2, 5, '#6b4226'); R(ctx, 598, GY - 13, 6, 2, '#a8763f');
    for (let i = 0; i < 16; i++) { const fx = 24 + i * 58 + (i % 3) * 9; drawFlower(ctx, fx, GY, ['#ff8ab0', '#ffd94a', '#8ab0ff'][i % 3]); }
    drawTree(ctx, 612, GY, 1, '#6b4226', '#5ecf4f', '#b9f28f', '#3fa23a');
    // 출구 표지판
    // 포탈 반짝임
    const gl = Math.floor(t * 4) % 2;
    R(ctx, 952, GY - 22, 3, 3, gl ? '#fff2a8' : '#ffd23f'); R(ctx, 948, GY - 12, 2, 2, gl ? '#ffd23f' : '#fff2a8');
    ctx.restore();
  }

  function drawFieldDecor(ctx, mapId, camX, t, state) {
    ctx.save(); ctx.translate(-Math.round(camX), 0);
    if (mapId === 'meadow') {
      const trees = [70, 330, 500, 690, 880, 1060, 1140];
      trees.forEach(function (tx, i) {
        if (tx < camX - 50 || tx > camX + V.W + 50) return;
        drawTree(ctx, tx, GY, i % 2 ? 1.2 : 0.9, '#6b4226', '#5ecf4f', '#b9f28f', '#3fa23a');
      });
      for (let i = 0; i < 18; i++) { const fx = i * 67; if (fx > camX - 10 && fx < camX + V.W + 10 && i % 3 === 0) drawFlower(ctx, fx, GY, ['#ff8ab0', '#ffd94a', '#ffffff'][i % 3]); }
      drawBush(ctx, 140, GY, '#4fb84a', '#2f8f33'); drawBush(ctx, 640, GY, '#4fb84a', '#2f8f33'); drawBush(ctx, 1020, GY, '#4fb84a', '#2f8f33');
    } else if (mapId === 'swamp') {
      const trees = [60, 300, 470, 700, 880, 1080];
      trees.forEach(function (tx, i) {
        if (tx < camX - 50 || tx > camX + V.W + 50) return;
        drawTree(ctx, tx, GY, 1.1, '#4a4030', '#4f8a5a', '#8ac27a', '#2f5a3a');
        R(ctx, tx - 6, GY - 14, 1, 10, '#8ac27a'); R(ctx, tx + 5, GY - 12, 1, 8, '#6aa34a');
      });
      for (let i = 0; i < 14; i++) { const rx = i * 86 + 30; if (rx > camX - 6 && rx < camX + V.W + 6) { R(ctx, rx, GY - 12, 1, 12, '#4f7a3a'); R(ctx, rx - 1, GY - 14, 3, 3, '#8a6a3a'); } }
      R(ctx, 240, GY - 2, 2, 2, '#ffd94a'); R(ctx, 620, GY - 2, 2, 2, '#ffd94a');
    } else if (mapId === 'nest') {
      [80, 300, 610, 980, 1120].forEach(function (rx, i) {
        if (rx < camX - 60 || rx > camX + V.W + 60) return;
        R(ctx, rx - 14, GY - 46, 28, 46, '#1c1a24'); R(ctx, rx - 12, GY - 44, 24, 44, '#5a2228');
        R(ctx, rx - 8, GY - 52, 16, 8, '#1c1a24'); R(ctx, rx - 6, GY - 50, 12, 8, '#5a2228');
        R(ctx, rx + 4, GY - 44, 6, 40, '#3f181e');
        R(ctx, rx - 8, GY - 40, 3, 12, '#8a3a30');
        if (i % 2 === 0) { R(ctx, rx - 2, GY - 56, 4, 4, '#ff8a3a'); R(ctx, rx - 1, GY - 58, 2, 3, '#ffd94a'); }
      });
      for (let i = 0; i < 6; i++) { const lx = 130 + i * 180; if (lx > camX - 40 && lx < camX + V.W + 40) { R(ctx, lx, GY + 10, 34, 3, '#ff8a3a'); R(ctx, lx + 8, GY + 9, 12, 2, '#ffd94a'); } }
    } else if (mapId === 'boss') {
      [44, 190, 482, 610].forEach(function (px) {
        if (px < camX - 40 || px > camX + V.W + 40) return;
        R(ctx, px - 10, 30, 20, GY - 30, '#1c1a24');
        R(ctx, px - 8, 30, 16, GY - 30, '#2f2444');
        R(ctx, px + 3, 30, 5, GY - 30, '#221a34');
        R(ctx, px - 12, 26, 24, 6, '#3a2e54'); R(ctx, px - 12, GY - 6, 24, 6, '#3a2e54');
        R(ctx, px - 6, 62, 12, 4, '#1c1a24'); R(ctx, px - 4, 66, 8, 3, '#5a4a2a');
        const fl = Math.floor(t * 8 + px) % 3;
        R(ctx, px - 3, 54 - fl, 6, 8 + fl, '#ff8a3a'); R(ctx, px - 1, 52 - fl, 2, 5, '#ffd94a');
      });
      const gx = 628;
      if (gx < camX + V.W + 40) {
        if (!state.flags.pathOpen) {
          R(ctx, gx - 22, 80, 44, GY - 80, '#1c1a24');
          R(ctx, gx - 20, 82, 40, GY - 82, '#3a2e54');
          R(ctx, gx - 20, 82, 40, 4, '#5a4a7a');
          for (let i = 0; i < 5; i++) { R(ctx, gx - 20, 100 + i * 22, 40, 2, '#221a34'); R(ctx, gx - 8 + (i % 2) * 10, 92 + i * 22, 2, 12, '#221a34'); }
          R(ctx, gx - 8, 140, 16, 16, '#1c1a24'); R(ctx, gx - 6, 138, 12, 18, '#2b2b3a'); R(ctx, gx - 3, 135, 6, 5, '#2b2b3a');
          R(ctx, gx - 4, 143, 3, 4, '#9a8cff'); R(ctx, gx + 1, 143, 3, 4, '#9a8cff');
          R(ctx, gx - 12, 168, 24, 4, '#6a5a9a');
        } else {
          R(ctx, gx - 22, 80, 44, GY - 80, '#1c1a24');
          R(ctx, gx - 20, 82, 40, GY - 82, '#151226');
          for (let i = 0; i < 8; i++) {
            const pr = (t * 0.6 + i / 8) % 1;
            R(ctx, gx - 16 + (i % 4) * 8, GY - 20 - pr * 100, 3, 3, i % 2 ? '#9a8cff' : '#6c5cb8');
          }
          R(ctx, gx - 12, 100, 24, GY - 120, '#3a2a6a'); R(ctx, gx - 8, 96, 16, GY - 112, '#5a4a9a');
          R(ctx, gx - 4, 110, 8, GY - 130, '#9a8cff');
        }
      }
    }
    ctx.restore();
  }

  function drawSignPost(ctx, x, footY, col) {
    R(ctx, x - 2, footY - 26, 4, 26, '#1c1a24'); R(ctx, x - 1, footY - 25, 2, 25, col);
    R(ctx, x - 8, footY - 32, 16, 8, '#1c1a24'); R(ctx, x - 7, footY - 31, 14, 6, '#c9961a');
  }

  /* 포탈 표시 (끝단 반짝임 + 문) */
  function drawPortalGlow(ctx, mapId, camX, t, mapW) {
    const pt = (global.SL.World.MAP_DATA[mapId].portals || []);
    pt.forEach(function (p) {
      const x = p.side === 'left' ? 6 - camX : mapW - 14 - camX;
      if (x < -30 || x > V.W + 30) return;
      const fl = Math.floor(t * 5) % 2;
      for (let i = 0; i < 4; i++) {
        R(ctx, x + (p.side === 'left' ? 0 : 8), GY - 8 - i * 10 - ((t * 20 + i * 7) % 12), 3, 3, fl ? '#fff2a8' : '#9cff7a');
      }
    });
  }

  /* ============================================================
   * 아이템 아이콘 (UI용 16×16)
   * ============================================================ */
  function drawItemIcon(ctx, key, x, y, s) {
    s = s || 1;
    const px = function (a, b, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x + a * s, y + b * s, w * s, h * s); };
    if (key === 'potion') {
      px(6, 1, 4, 2, '#8a5a2a'); px(5, 3, 6, 3, '#d8e8f0'); px(4, 5, 8, 9, '#1c1a24'); px(5, 6, 6, 7, '#e8f4f8'); px(5, 9, 6, 4, '#ff5a5a'); px(7, 8, 2, 5, '#ff9a8a');
    } else if (key === 'stick') {
      const d = [[3, 12], [4, 11], [5, 10], [6, 9], [7, 8], [8, 7], [9, 6], [10, 5], [11, 4], [12, 3]];
      d.forEach(function (p, i) { px(p[0] - 1, p[1] - 1, 4, 4, '#2a1a10'); });
      d.forEach(function (p, i) { px(p[0], p[1], 2, 2, i >= 8 ? '#e0a860' : '#a86a34'); });
    } else if (key.indexOf('shiny_') === 0) {
      const c = CFG.ITEMS[key];
      px(4, 4, 8, 9, '#1c1a24'); px(5, 5, 6, 7, c.color); px(5, 2, 6, 3, '#1c1a24'); px(6, 3, 4, 2, c.color); px(6, 6, 2, 2, '#ffffff'); px(10, 9, 2, 2, c.dark);
      px(2, 2, 2, 2, '#fff2a8'); px(12, 4, 2, 2, '#fff2a8'); px(12, 11, 2, 2, '#fff2a8');
    } else if (key.indexOf('slime_') === 0) {
      const c = CFG.ITEMS[key];
      px(4, 6, 8, 8, '#1c1a24'); px(5, 7, 6, 6, c.color); px(5, 3, 6, 4, '#1c1a24'); px(6, 4, 4, 3, c.color); px(6, 6, 2, 2, '#ffffff'); px(10, 10, 2, 2, c.dark); px(6, 8, 1, 2, '#ffffff');
    } else if (key.indexOf('stone_') === 0 || CFG.STONES[key]) {
      const cols = { common: '#9aa4b0', uncommon: '#7fd48a', rare: '#5aa8ff', epic: '#c07aff', legend: '#ffd23f' };
      const c = cols[key] || '#9aa4b0';
      px(6, 2, 4, 3, '#1c1a24'); px(4, 4, 8, 9, '#1c1a24'); px(5, 5, 6, 7, c); px(6, 6, 2, 3, '#ffffff'); px(9, 9, 2, 2, '#1c1a24'); px(7, 3, 2, 2, c);
    } else if (key === 'gift') {
      px(2, 6, 12, 8, '#1c1a24'); px(3, 7, 10, 6, '#c94f3d'); px(7, 7, 2, 6, '#ffd23f'); px(3, 5, 10, 2, '#c94f3d'); px(6, 3, 4, 3, '#ffd23f');
    }
  }

  global.SL.Art = {
    R, drawSlime, drawShard, drawKing, drawShockFx, drawPlayer, drawNpc, drawNpcProps,
    drawSky, drawHills, drawGround, drawPlatform, drawTownDecor, drawFieldDecor, drawPortalGlow,
    drawItemIcon, drawTree, drawBush, drawFlower, THEMES, hash, SLIME_COLORS,
  };
})(window);
