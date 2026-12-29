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
   * 2026-12-29 라운드 14t: 월드 비율 스케일 (CFG.WORLD_SCALE)
   *  · NB2 캐릭터(43×57 · SCALE 1)는 1픽셀도 건드리지 않고, 포탈·몬스터·소품·투사체를 캐릭터 키 57px 에 맞춰 키운다.
   *  · 픽셀 블록 스케일: 기존 1× 도트 함수를 작은 오프스크린 버퍼에 「원래 월드 좌표 그대로」 그린 뒤,
   *    imageSmoothingEnabled=false 로 S 배율 확대해 본 캔버스에 붙인다 — 원본 도트의 색·외곽선·실루엣 그대로.
   *  · 버퍼 정렬: 마지막 행(h-1) = 지면(footY), 가운데 열(w>>1) = cx (모두 정수 좌표라 1px 흐림 없음)
   * ============================================================ */
  const WS = CFG.WORLD_SCALE;
  const _scaleBuf = {};
  function scaledBlit(ctx, key, w, h, scale, cx, footY, drawFn) {
    let b = _scaleBuf[key];
    if (!b || b.c.width !== w || b.c.height !== h) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      b = _scaleBuf[key] = { c: c, g: c.getContext('2d') };
    }
    const g = b.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    const wcx = Math.round(cx), fy = Math.round(footY);
    g.setTransform(1, 0, 0, 1, (w >> 1) - wcx, (h - 1) - fy);
    drawFn(g, wcx);
    g.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    const dx = wcx - Math.round((w >> 1) * scale);
    const dy = fy - Math.round((h - 1) * scale);
    ctx.drawImage(b.c, 0, 0, w, h, dx, dy, Math.round(w * scale), Math.round(h * scale));
  }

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
  function drawSquareSlime(ctx, x, footY, jy, w0, h0, c, facing, t, hitFlash, state, stateT, burn, hornColor) {
    // 어떤 상태(예고·점프·착지)에서도 정사각형 실루엣(w0×h0)을 그대로 유지한다
    const w = hitFlash > 0.07 ? w0 + 2 : w0, h = hitFlash > 0.07 ? h0 - 2 : h0;
    const cx = Math.round(x) + (hitFlash > 0 ? (Math.floor(hitFlash * 90) % 2 ? 1 : -1) : 0);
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
    if (state === 'jwindup') { // 점프 충격파 예고: 웅크림 + 붉은 깜빡임 + 아래 화살표
      if (Math.floor(t * 20) % 2 === 0) R(ctx, x0, y0, w, h, 'rgba(255,120,90,0.42)');
      R(ctx, cx - 2, y0 - 12, 4, 4, '#ff5a4a'); R(ctx, cx - 4, y0 - 9, 8, 2, '#ff5a4a');
      R(ctx, cx - 1, y0 - 15, 2, 3, '#ff5a4a');
    }
    if (state === 'shock') { // 착지 직후 반짝임
      if (Math.floor(t * 24) % 2 === 0) R(ctx, x0, y0, w, h, 'rgba(255,200,150,0.3)');
    }
    if (hitFlash > 0) R(ctx, x0, y0, w, h, 'rgba(255,255,255,' + (hitFlash > 0.08 ? 0.78 : 0.5) + ')');
    if (burn) { R(ctx, x0 + 2, y0 - 4, 3, 2, '#ff9a3c'); R(ctx, x0 + w - 6, y0 - 6, 2, 2, '#ffd94a'); }
  }

  /* 라운드 14t: 일반 슬라임(그린·옐로우·레드) + 블랙 3종 — CFG.WORLD_SCALE.slime(1.75) 픽셀 블록 확대
   *  버퍼 크기는 점프(jy) 최고점·예고 표시까지 담는다 (레드·블랙 레드의 점프는 약 43px) */
  const SLIME_SS = WS.slime;
  const SLIME_BUF = {
    green: { w: 32, h: 32 }, yellow: { w: 32, h: 32 }, red: { w: 36, h: 72 },
    b_green: { w: 34, h: 34 }, b_yellow: { w: 34, h: 34 }, b_red: { w: 38, h: 74 },
  };
  function drawSlime(ctx, type, x, footY, jy, facing, t, hitFlash, state, stateT, burn) {
    const buf = SLIME_BUF[type] || SLIME_BUF.green;
    scaledBlit(ctx, 'slime_' + type, buf.w, buf.h, SLIME_SS, x, footY, function (g, wx) {
      drawSlimeNative(g, type, wx, footY, jy, facing, t, hitFlash, state, stateT, burn);
    });
  }
  function drawSlimeNative(ctx, type, x, footY, jy, facing, t, hitFlash, state, stateT, burn) {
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
    if (hitFlash > 0.07) { w += 2; h -= 2; }
    // 통통 튀는 연출
    const bob = Math.sin(t * 4 + x * 0.05) * 1;
    let sq = 0;
    if (jy < 0) { h += 2; w -= 2; }
    if (state === 'windup') { sq = Math.min(3, Math.floor((0.5 - stateT) * 8)); w += sq; h -= Math.min(2, sq); }
    if (state === 'compress') { w += 4; h -= 3; }
    if (hitFlash > 0) x = x + (Math.floor(hitFlash * 90) % 2 ? 1 : -1);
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
    if (hitFlash > 0) R(ctx, x - w / 2, fy + bob - h, w, h, 'rgba(255,255,255,' + (hitFlash > 0.08 ? 0.78 : 0.5) + ')');
    if (burn) { R(ctx, x - 4, fy + bob - h - 4, 3, 2, '#ff9a3c'); R(ctx, x + 2, fy + bob - h - 6, 2, 2, '#ffd94a'); }
  }

  /* 라운드 14t: 분열체 10×10 → 18×18 (CFG.WORLD_SCALE.shard 1.75) 픽셀 블록 확대 */
  const SHARD_SS = WS.shard;
  const SHARD_BUF = { w: 20, h: 24 };
  function drawShard(ctx, x, jy, t, black, hitFlash) {
    scaledBlit(ctx, 'shard_' + (black ? 'b' : 'r'), SHARD_BUF.w, SHARD_BUF.h, SHARD_SS, x, GY, function (g, wx) {
      drawShardNative(g, wx, jy, t, black, hitFlash);
    });
  }
  function drawShardNative(ctx, x, jy, t, black, hitFlash) {
    // 레드 분열체 · 블랙 레드 분열체: 작은 정사각형 (원본과 같은 계열 색, 크기만 작아진 형태)
    const c = black ? SLIME_COLORS.blackR : SLIME_COLORS.red;
    const cx = Math.round(x) + (hitFlash > 0 ? (Math.floor(hitFlash * 90) % 2 ? 1 : -1) : 0), fy = Math.round(GY + jy);
    const wob = Math.round(Math.sin(t * 12 + x) * 1);
    const bx = cx - 5 + wob, by = fy - 10 + (hitFlash > 0.07 ? 1 : 0);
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
    if (hitFlash > 0) R(ctx, bx + 1, by + 1, 8, 8, 'rgba(255,255,255,' + (hitFlash > 0.08 ? 0.78 : 0.5) + ')');
  }

  /* 라운드 14t: 킹 슬라임 1페이즈 56×44 → 101×79 (CFG.WORLD_SCALE.king 1.8) 픽셀 블록 확대
   *  · 그림자는 지면(GY)에 고정 — 점프 높이에 따라 크기가 줄어드는 기존 식 그대로 1.8배
   *  · 3페이즈 「최후의 발악 킹 슬라임」(26×26 · 점프로 넘을 수 있는 설계)은 drawKingFinal 그대로 */
  const KING_SS = WS.king;
  const KING_BUF = { w: 72, h: 64 };
  function drawKing(ctx, k, t) {
    if (k.phase === 3) return drawKingFinal(ctx, k, t);
    const yOff = k.yOff || 0;
    // 그림자 (화면 위쪽 밖으로 높이 올라갔을 때는 그리지 않고, 내려올수록 커진다)
    const lost = Math.max(0, -yOff);
    const sw = Math.round(56 * KING_SS * Math.max(0, 1 - lost / 170));
    if (sw >= 8) R(ctx, Math.round(k.x) - sw / 2, GY - 2, sw, 3, 'rgba(0,0,0,0.3)');
    scaledBlit(ctx, 'king', KING_BUF.w, KING_BUF.h, KING_SS, k.x, GY, function (g, wx) {
      drawKingNative(g, Object.assign({}, k, { x: wx, yOff: 0, noShadow: true }), t);
    });
  }
  function drawKingNative(ctx, k, t) {
    if (k.phase === 3) return drawKingFinal(ctx, k, t);
    const x = Math.round(k.x) + (k.hitFlash > 0 ? (Math.floor(k.hitFlash * 90) % 2 ? 2 : -2) : 0), yOff = k.yOff || 0;
    let w = 56, h = 44;
    if (k.hitFlash > 0.07) { w += 3; h -= 3; }
    if (k.mode === 'compress') { w = 62; h = 38; }
    else if (k.mode === 'leap' || k.mode === 'mark' || k.mode === 'fall') { w = 50; h = 48; }
    const fy = Math.round(GY + yOff);
    // 그림자 (화면 위쪽 밖으로 높이 올라갔을 때는 그리지 않고, 내려올수록 커진다)
    const sw = Math.round(56 * Math.max(0, 1 - Math.max(0, -yOff) / 170));
    if (!k.noShadow && sw >= 8) R(ctx, x - sw / 2, GY - 2, sw, 3, 'rgba(0,0,0,0.3)');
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
    if (k.hitFlash > 0) R(ctx, x - w / 2, fy - h, w, h, 'rgba(255,255,255,' + (k.hitFlash > 0.08 ? 0.75 : 0.5) + ')');
    // (2026-12-28 라운드 12) 착지 예고 빨간 경고는 사각형 대신 실제 판정과 같은 돔(shockmark fx)을 쓴다
  }

  /* ---------- 킹 슬라임 3페이즈 「최후의 발악 킹 슬라임」 전용 도트 ----------
   * · mode 'roll'  : 동그랗게 말린 공 모양으로 굴러간다 (회전 무늬 · 속도선)
   * · mode 'dizzy' : 멈춰서 헤롱헤롱 — 좌우로 흔들리고 머리 위로 별이 빙빙 돈다 (3초)
   */
  function drawPixelDisc(ctx, cx, cy, r, col) {
    cx = Math.round(cx); cy = Math.round(cy);
    for (let dy = -r; dy <= r; dy++) {
      const hw = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
      R(ctx, cx - hw, cy + dy, hw * 2 + 1, 1, col);
    }
  }
  function drawStar4(ctx, sx, sy, col, out) {
    sx = Math.round(sx); sy = Math.round(sy);
    if (out) {
      R(ctx, sx - 1, sy - 4, 3, 9, out); R(ctx, sx - 4, sy - 1, 9, 3, out);
    }
    R(ctx, sx - 1, sy - 3, 3, 7, col); R(ctx, sx - 3, sy - 1, 7, 3, col);
    R(ctx, sx - 1, sy - 1, 3, 3, '#ffffff');
  }
  // 링(도넛) 픽셀 그리기 — 컷신 폭발 파동용
  function drawPixelRing(ctx, cx, cy, r, th, col) {
    if (r <= 0) return;
    cx = Math.round(cx); cy = Math.round(cy);
    for (let dy = -r; dy <= r; dy++) {
      const hw = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
      const inner = r - th;
      const hwi = inner > 0 ? Math.floor(Math.sqrt(Math.max(0, inner * inner - dy * dy))) : -1;
      if (hwi < 0) R(ctx, cx - hw, cy + dy, hw * 2 + 1, 1, col);
      else {
        R(ctx, cx - hw, cy + dy, hw - hwi, 1, col);
        R(ctx, cx + hwi + 1, cy + dy, hw - hwi, 1, col);
      }
    }
  }
  function drawKingFinal(ctx, k, t) {
    const dir = (k.facing || (k.rollVx >= 0 ? 1 : -1)) >= 0 ? 1 : -1;
    const hitShake = k.hitFlash > 0 ? (Math.floor(k.hitFlash * 90) % 2 ? 2 : -2) : 0;
    const c = { base: '#2a2838', dark: '#13121c', hi: '#6c5cb8', eye: '#ff4646', gold: '#ffd23f' };
    // 2026-12-28 라운드 12: 3페이즈 크기 축소 — 플레이어 점프 높이 40px 로 넘을 수 있는 26×26 (히트박스와 정확히 일치)
    const W3 = CFG.KING_FINAL.w, H3 = CFG.KING_FINAL.h, HD = CFG.KING_FINAL.dizzyH;
    if (k.mode === 'dizzy') {
      // 헤롱헤롱: 좌우로 살짝 흔들리며 별이 빙빙 돈다
      const wob = Math.round(Math.sin(t * 14) * 1.5);
      const x = Math.round(k.x) + wob + hitShake;
      const w = W3, h = HD;
      const fy = GY;
      R(ctx, x - 11, GY - 2, 22, 3, 'rgba(0,0,0,0.3)');
      drawBlob(ctx, x, fy, w, h, c);
      R(ctx, x - 7, fy - h + 4, 2, 2, '#9a8cff');
      R(ctx, x - 9, fy - h + 7, 1, 1, '#6c5cb8');
      // 뱅글뱅글 눈 (X자) + 흔들리는 입
      const ey = fy - Math.floor(h * 0.58), exL = x - 8, exR = x + 4;
      for (let i = 0; i < 2; i++) {
        R(ctx, exL + i * 2, ey + i * 2, 2, 2, '#ff8a8a'); R(ctx, exL + 2 - i * 2, ey + i * 2, 2, 2, '#ff8a8a');
        R(ctx, exR + i * 2, ey + i * 2, 2, 2, '#ff8a8a'); R(ctx, exR + 2 - i * 2, ey + i * 2, 2, 2, '#ff8a8a');
      }
      const my = fy - Math.floor(h * 0.26), wobY = Math.floor(t * 8) % 2;
      R(ctx, x - 4, my + wobY, 2, 1, '#13121c'); R(ctx, x - 1, my - 1 + wobY, 3, 1, '#13121c'); R(ctx, x + 2, my + wobY, 2, 1, '#13121c');
      // 삐딱한 작은 왕관
      const cy = fy - h - 5;
      R(ctx, x - 7, cy + 3, 14, 4, '#1c1a24'); R(ctx, x - 6, cy + 4, 12, 2, '#ffd23f'); R(ctx, x - 6, cy + 5, 12, 1, '#c9961a');
      R(ctx, x - 6, cy + 1, 2, 3, '#ffd23f'); R(ctx, x - 1, cy - 1, 2, 4, '#ffd23f'); R(ctx, x + 4, cy + 2, 2, 2, '#ffd23f');
      R(ctx, x - 1, cy + 4, 2, 2, '#e2503c');
      // 머리 위 빙빙 도는 작은 별 3개 + 소용돌이 점
      for (let i = 0; i < 3; i++) {
        const a = t * 3.4 + i * (Math.PI * 2 / 3);
        const sx = Math.round(x + Math.cos(a) * 11), sy = Math.round(cy - 5 + Math.sin(a) * 3);
        R(ctx, sx - 1, sy - 2, 3, 5, '#3a2a10'); R(ctx, sx - 2, sy - 1, 5, 3, '#3a2a10');
        R(ctx, sx - 1, sy - 1, 3, 3, i % 2 ? '#ffe066' : '#fff2a8');
        R(ctx, sx, sy, 1, 1, '#ffffff');
      }
      for (let i = 0; i < 4; i++) {
        const a = -t * 2.2 + i * 1.57;
        R(ctx, x + Math.cos(a) * 14, cy + 6 + Math.sin(a) * 3, 2, 2, 'rgba(200,180,255,0.75)');
      }
      if (k.hitFlash > 0) R(ctx, x - w / 2, fy - h, w, h, 'rgba(255,255,255,' + (k.hitFlash > 0.08 ? 0.75 : 0.5) + ')');
      return;
    }
    // mode 'roll' — 작아진 공 모양으로 굴러간다 (지름 26 · r=13)
    const x = Math.round(k.x) + hitShake;
    const r = W3 / 2, cy0 = GY - r;
    const rot = k.rollRot || 0;
    R(ctx, x - (r - 2), GY - 2, (r - 2) * 2, 3, 'rgba(0,0,0,0.3)');
    // 속도선 (진행 반대쪽으로)
    for (let i = 0; i < 3; i++) {
      R(ctx, x - dir * (r + 2 + i * 3), cy0 - 6 + i * 6, 6 - i * 2, 2, i === 0 ? '#9a8cff' : '#4a3a7a');
    }
    // 외곽선 + 본체 (동그란 공)
    drawPixelDisc(ctx, x, cy0, r + 1, '#1c1a24');
    drawPixelDisc(ctx, x, cy0, r, c.base);
    // 아래쪽 그늘 · 위쪽 하이라이트
    for (let dy = 3; dy <= r - 1; dy++) {
      const hw = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
      R(ctx, x - hw + 1, cy0 + dy, Math.max(0, hw - 1), 1, c.dark);
    }
    R(ctx, x - 7, cy0 - 9, 3, 2, c.hi);
    R(ctx, x - 9, cy0 - 6, 2, 1, c.hi);
    // 굴러가는 회전 무늬 (왕관 무늬 + 점 2개가 rot 에 맞춰 돈다)
    for (let i = 0; i < 3; i++) {
      const a = rot * dir + i * (Math.PI * 2 / 3);
      const px = Math.round(x + Math.cos(a) * r * 0.58), py = Math.round(cy0 + Math.sin(a) * r * 0.58);
      if (i === 0) { R(ctx, px - 2, py - 2, 4, 4, '#1c1a24'); R(ctx, px - 1, py - 1, 3, 2, c.gold); R(ctx, px, py, 1, 1, '#e2503c'); }
      else if (i === 1) { R(ctx, px - 1, py - 1, 3, 3, c.hi); }
      else { R(ctx, px - 1, py - 1, 3, 3, '#4a3a7a'); }
    }
    // 사나운 눈 (앞쪽으로 몰린 작은 눈 두 개)
    const ex = x + dir * 3, ey = cy0 - 1;
    R(ctx, ex - 6, ey - 3, 4, 1, '#13121c'); R(ctx, ex + 2, ey - 3, 4, 1, '#13121c');
    R(ctx, ex - 5, ey, 3, 3, '#ff4646'); R(ctx, ex + 2, ey, 3, 3, '#ff4646');
    R(ctx, ex - 4, ey + 1, 1, 1, '#ffffff'); R(ctx, ex + 3, ey + 1, 1, 1, '#ffffff');
    R(ctx, ex - 2, ey + 4, 4, 1, '#13121c');
    if (k.hitFlash > 0) drawPixelDisc(ctx, x, cy0, r, 'rgba(255,255,255,' + (k.hitFlash > 0.08 ? 0.75 : 0.5) + ')');
  }

  /* ---------- 보스 페이즈 전환 컷신 (2026-12-28 라운드 12) ----------
   *  cut = { kind: 'p1to2' | 'p2to3', t, total } · xs = { center, spots: [240,336,432], spawnAt }
   *  p1to2: 킹 슬라임이 부풀어 터지며(섬광·파편) 검은 분열체 3마리로 갈라진다
   *  p2to3: 흩어져 있던 작은 검은 점액들이 가운데로 모여 작은 킹 슬라임으로 합체한다
   */
  function drawBossCutscene(ctx, cut, camX, t, xs) {
    if (!cut) return;
    xs = xs || {};
    const total = cut.total > 0 ? cut.total : 1;
    const cx = Math.round((xs.center != null ? xs.center : 336) - camX);
    const body = { base: '#2a2838', dark: '#13121c', hi: '#b39cff', eye: '#ff4646', cheek: '#4a3a7a' };
    if (cut.kind === 'p1to2') {
      // 14t: 킹 슬라임이 1.8× 커진 만큼 분열 연출(부풀기·폭발 링·파편)도 같은 배율로 확대
      const KS = WS.king;
      const midY = GY - Math.round(22 * KS);   // 킹 몸통 중심 (기존 GY-22 × 1.8 → GY-40)
      const burstAt = 0.34 * total;
      if (cut.t < burstAt) {
        const q = cut.t / burstAt;
        const w = Math.round((56 + 22 * q) * KS), h = Math.round((44 + 10 * q) * KS);
        const sh = Math.round(Math.sin(t * 60) * (q > 0.6 ? 3 : 2));
        drawBlob(ctx, cx + sh, GY, w, h, body);
        R(ctx, cx - 16 + sh, GY - Math.floor(h * 0.55), 7, 7, '#ff4646'); R(ctx, cx + 9 + sh, GY - Math.floor(h * 0.55), 7, 7, '#ff4646');
        const cr = q > 0.55;
        R(ctx, cx - 23 + sh, GY - Math.floor(h * 0.8), cr ? 7 : 4, Math.round(h * 0.7), cr ? '#ffffff' : '#b39cff');
        R(ctx, cx + 14 + sh, GY - Math.floor(h * 0.75), cr ? 7 : 4, Math.round(h * 0.6), cr ? '#fff2a8' : '#9a8cff');
        R(ctx, cx - 4 + sh, GY - Math.floor(h * 0.9), cr ? 5 : 4, Math.round(h * 0.5), cr ? '#ffffff' : '#c8b8ff');
      } else {
        const bt = cut.t - burstAt;
        const q = Math.max(0, Math.min(1, bt / Math.max(0.01, total - burstAt)));
        if (bt < 0.36) {
          const f = 1 - bt / 0.36;
          const rr = Math.round((14 + 66 * (bt / 0.36)) * KS);
          ctx.globalAlpha = Math.max(0, f);
          drawPixelRing(ctx, cx, midY, rr, Math.round(5 * KS), '#fff2ff');
          drawPixelRing(ctx, cx, midY, Math.max(0, rr - 11), Math.round(3 * KS), '#c8b8ff');
          ctx.globalAlpha = 1;
          if (bt < 0.14) {
            ctx.globalAlpha = 1 - bt / 0.14;
            drawPixelDisc(ctx, cx, midY, Math.round(60 * (1 - bt / 0.14)) + 6, '#ffffff');
            ctx.globalAlpha = 1;
          }
        }
        // 터지는 방사형 스파크
        if (bt < 0.28) {
          ctx.globalAlpha = 1 - bt / 0.28;
          for (let i = 0; i < 10; i++) {
            const a = Math.PI * 2 * i / 10 + 0.3;
            const d0 = (10 + 80 * (bt / 0.28)) * KS, d1 = d0 + 14;
            for (let d = d0; d < d1; d += 4) R(ctx, cx + Math.cos(a) * d - 1.5, midY + Math.sin(a) * d * 0.7 - 1.5, 5, 5, i % 2 ? '#ffe066' : '#fff2ff');
          }
          ctx.globalAlpha = 1;
        }
        for (let i = 0; i < 20; i++) {
          const a = -Math.PI * (0.08 + 0.84 * hash(i * 3.7 + 1.3));
          const spd = (70 + 150 * hash(i * 5.1 + 2.2)) * KS;
          const px = cx + Math.cos(a) * spd * bt;
          const py = midY + Math.sin(a) * spd * bt + 260 * KS * bt * bt;
          if (py > GY - 2) continue;
          ctx.globalAlpha = Math.max(0, 1 - Math.max(0, (q - 0.7) / 0.3));
          const sz = i % 3 === 0 ? 9 : (i % 3 === 1 ? 6 : 5);
          R(ctx, px - 2, py - 2, sz + 2, sz + 2, '#0d0c14');
          R(ctx, px - 1, py - 1, sz, sz, i % 4 === 0 ? '#4a3a7a' : (i % 4 === 1 ? '#2d2b40' : '#15141f'));
          R(ctx, px, py - 1, 3, 2, i % 3 === 0 ? '#b39cff' : '#7a68c8');
          ctx.globalAlpha = 1;
        }
        if (bt > 0.28) {
          const st = Math.min(1, (bt - 0.28) / 0.25);
          (xs.spots || [240, 336, 432]).forEach(function (wx) {
            const px = Math.round(wx - camX);
            ctx.globalAlpha = 1 - st;
            R(ctx, px - 16, GY - 44, 32, 44, '#ffffff');
            ctx.globalAlpha = 1;
          });
        }
      }
      return;
    }
    if (cut.kind === 'p2to3') {
      const gatherEnd = 0.50 * total;
      const formEnd = 0.72 * total;
      if (cut.t < gatherEnd) {
        const q = cut.t / gatherEnd;
        // 모여드는 점액을 잘 보이게 하는 은은한 소용돌이 빛무리 (배경이 어두운 보스방)
        ctx.save();
        drawPixelDisc(ctx, cx, GY - 12, 40, 'rgba(150,130,255,0.10)');
        drawPixelDisc(ctx, cx, GY - 12, 26, 'rgba(170,150,255,0.12)');
        drawPixelDisc(ctx, cx, GY - 12, 12, 'rgba(210,190,255,' + (0.14 + 0.16 * q).toFixed(2) + ')');
        ctx.restore();
        for (let i = 0; i < 14; i++) {
          const a = Math.PI * 2 * (i / 14) + hash(i + 1) * 0.5;
          const dist = (46 + 90 * hash(i * 2.3 + 0.7)) * (1 - q * q * q);
          const px = cx + Math.cos(a) * dist;
          const py = GY - 12 - Math.abs(Math.sin(a)) * (30 + 44 * hash(i * 1.7)) * (1 - q);
          const sz = i % 3 === 0 ? 6 : (i % 3 === 1 ? 5 : 4);
          // 잔상 (진행 반대 방향으로 길게)
          ctx.globalAlpha = 0.45;
          R(ctx, px - Math.cos(a) * 3 - 2, py - Math.sin(a) * 2 - 2, sz + 3, sz + 2, '#5a4a9a');
          ctx.globalAlpha = 1;
          // 외곽선 + 검은 점액 본체 + 보라 하이라이트
          R(ctx, px - 3, py - 3, sz + 2, sz + 2, '#0d0c14');
          R(ctx, px - 2, py - 2, sz, sz, i % 2 ? '#15141f' : '#2d2b40');
          R(ctx, px - 1, py - 2, 2, 1, i % 3 === 0 ? '#b39cff' : '#7a68c8');
        }
        // 가운데로 빨려드는 소용돌이
        R(ctx, cx - 4, GY - 14, 8, 3, 'rgba(190,170,255,' + (0.35 + 0.45 * q).toFixed(2) + ')');
        R(ctx, cx - 2, GY - 16, 4, 2, 'rgba(230,220,255,' + (0.25 + 0.45 * q).toFixed(2) + ')');
      } else if (cut.t < formEnd) {
        const q = (cut.t - gatherEnd) / (formEnd - gatherEnd);
        const w = Math.round(8 + 18 * q), h = Math.round(6 + 16 * q);
        drawBlob(ctx, cx, GY, w, h, body);
        if (q > 0.45) {
          R(ctx, cx - 5, GY - Math.round(h * 0.58), 3, 2, '#ff4646'); R(ctx, cx + 2, GY - Math.round(h * 0.58), 3, 2, '#ff4646');
          const cy = GY - h - 4;
          R(ctx, cx - 5, cy + 2, 10, 3, '#1c1a24'); R(ctx, cx - 4, cy + 2, 8, 2, '#ffd23f');
          R(ctx, cx - 4, cy, 2, 2, '#ffd23f'); R(ctx, cx - 1, cy - 1, 2, 3, '#ffd23f'); R(ctx, cx + 2, cy, 2, 2, '#ffd23f');
        }
        for (let i = 0; i < 6; i++) {
          const a = Math.PI * 2 * i / 6 + t * 5;
          R(ctx, cx + Math.cos(a) * (18 - 8 * q), GY - 12 + Math.sin(a) * 10, 2, 2, i % 2 ? '#fff2a8' : '#9a8cff');
        }
      } else {
        const q = Math.max(0, Math.min(1, (cut.t - formEnd) / Math.max(0.01, total - formEnd)));
        if (q < 0.6) {
          const f = q / 0.6;
          ctx.globalAlpha = 1 - f;
          drawPixelDisc(ctx, cx, GY - 13, Math.round(8 + 26 * f), '#fff2ff');
          ctx.globalAlpha = 1;
        }
        drawBlob(ctx, cx, GY, CFG.KING_FINAL.w, CFG.KING_FINAL.dizzyH, { base: '#2a2838', dark: '#13121c', hi: '#6c5cb8', eye: '#ff4646', cheek: '#4a3a7a' });
        R(ctx, cx - 8, GY - 18, 3, 2, '#ff8a8a'); R(ctx, cx + 4, GY - 18, 3, 2, '#ff8a8a');
        const cy = GY - CFG.KING_FINAL.dizzyH - 5;
        R(ctx, cx - 7, cy + 2, 14, 3, '#1c1a24'); R(ctx, cx - 6, cy + 3, 12, 2, '#ffd23f');
        R(ctx, cx - 6, cy, 2, 3, '#ffd23f'); R(ctx, cx - 1, cy - 1, 2, 4, '#ffd23f'); R(ctx, cx + 4, cy + 1, 2, 2, '#ffd23f');
        for (let i = 0; i < 3; i++) {
          const a = t * 3.4 + i * (Math.PI * 2 / 3);
          R(ctx, cx + Math.cos(a) * 12, cy - 5 + Math.sin(a) * 3, 2, 2, i % 2 ? '#ffe066' : '#fff2a8');
        }
      }
    }
  }

  /* 빨간 착지 사정 범위 바운더리 — 진행률(0→1)만큼 아래에서 차오르고, 임박하면 깜빡인다 */
  function drawLandZone(ctx, tx0, hw, prog, t) {
    const tx = Math.round(tx0);
    const top = GY - 34;
    const left = tx - hw, right = tx + hw;
    const urgent = prog >= 0.68 && (Math.floor(t * 18) % 2 === 0);
    // 반칭명 위험 영역
    R(ctx, left, top, hw * 2, 34, urgent ? 'rgba(255,60,48,0.36)' : 'rgba(255,60,48,0.20)');
    // 아래에서 차오르는 예고 채움
    const fh = Math.max(0, Math.min(34, Math.round(34 * prog)));
    if (fh > 0) R(ctx, left, GY - fh, hw * 2, fh, urgent ? 'rgba(255,96,72,0.58)' : 'rgba(255,96,72,0.40)');
    // 뚜렷한 빨간 테두리 (4변 + 모서리 강조)
    const col = urgent ? '#ff3b2f' : '#ff5a4a';
    R(ctx, left - 2, top - 2, hw * 2 + 4, 2, col);
    R(ctx, left - 2, GY - 2, hw * 2 + 4, 2, col);
    R(ctx, left - 2, top - 2, 2, 36, col);
    R(ctx, right, top - 2, 2, 36, col);
    R(ctx, left - 3, top - 3, 4, 4, '#ffe0d8');
    R(ctx, right - 1, top - 3, 4, 4, '#ffe0d8');
    R(ctx, left - 3, GY - 3, 4, 4, '#ffe0d8');
    R(ctx, right - 1, GY - 3, 4, 4, '#ffe0d8');
    // 중앙 낙하 화살표
    const bob = Math.floor((t * 8) % 2) === 0 ? 0 : 2;
    R(ctx, tx - 2, top + 6 + bob, 4, 9, '#ffffff');
    R(ctx, tx - 5, top + 14 + bob, 10, 2, '#ffffff');
    R(ctx, tx - 3, top + 16 + bob, 6, 2, '#ffd0c8');
    R(ctx, tx - 1, top + 18 + bob, 2, 2, '#ffd0c8');
  }

  function drawShockFx(ctx, fx) {
    // 진행률·반지름을 항상 [0,1]로 자른다 — 시간이 넘치거나 값이 비어도 절대 깨지지 않게
    const life = fx.life > 0 ? fx.life : 0.01;
    const tt = Math.max(0, Math.min(life, fx.t || 0));
    const pr = Math.max(0, Math.min(1, tt / (life * 0.75)));
    const rad = Math.max(0, fx.radius * pr);
    const x = Math.round(fx.x), y = GY;
    const ratio = CFG.SHOCK.HEIGHT_RATIO;   // 0.55 — 경고 돔과 같은 높이 비율
    const fade = Math.max(0, Math.min(1, 1 - Math.max(0, (tt - life * 0.55) / (life * 0.45))));
    if (!isFinite(x) || !isFinite(rad) || rad <= 0 || fade <= 0) return;
    const core = fx.red ? '#ff6a54' : '#ffd94a';
    const edge = fx.red ? '#b8302a' : '#d9892a';
    const hi = fx.red ? '#ffd0b8' : '#fff6c8';
    ctx.save();
    ctx.globalAlpha = fade;
    // 1) 바닥 충격 링
    R(ctx, x - rad, y - 4, rad * 2, 3, edge);
    R(ctx, x - rad + Math.min(rad, 2), y - 4, Math.max(0, rad * 2 - Math.min(rad, 2) * 2), 1, hi);
    // 2) 뚬뚬한 반원 돔 충격파 띠 — 각도를 쫌쫌하게 나눠 빈틈 없는 픽셀 아치
    const steps = Math.max(10, Math.ceil(Math.PI * rad / 1.5));
    for (let i = 1; i < steps; i++) {
      const ang = Math.PI * (i / steps);
      const c0 = Math.cos(ang), s0 = Math.sin(ang);
      const px = x + c0 * rad, py = y - s0 * rad * ratio;
      R(ctx, px - 1, py - 1, 3, 3, core);
      const rr = rad - 3;
      if (rr > 0) {
        const qx = x + c0 * rr, qy = y - s0 * rr * ratio;
        R(ctx, qx - 1, qy, 2, 2, edge);
      }
      if (i % 5 === 0) R(ctx, px - 1, py - 1, 2, 2, hi);
    }
    // 3) 튀는 파편 (결정적 난수 — 매 프레임 같은 자리에서 자연스럽게 퍼짐)
    for (let j = 0; j < 6; j++) {
      const a = Math.PI * (0.15 + 0.7 * hash(j + 3));
      const rr = rad * (0.4 + 0.45 * hash(j + 11));
      const px = x + Math.cos(a) * rr, py = y - Math.sin(a) * rr * ratio - pr * (5 + j);
      R(ctx, px - 1, py - 1, 2, 2, j % 2 ? hi : core);
    }
    ctx.restore();
  }

  // 2026-12-28 라운드 12: 점프 충격파 빨간 경고 — 사각형이 아니라 실제 판정(shockZoneHit)과 같은 반타원 돔 그대로 그린다
  //  · 가로 반지름 r = fx.radius · 세로 높이 ry = round(r × 0.55) (drawShockFx 돔과 동일)
  //  · 돔 내부를 붉게 채우고(진행률만큼 아래→위로 진하게), 테두리는 같은 돔 곡선을 따라 그린다
  function drawShockMark(ctx, fx) {
    const life = fx.life > 0 ? fx.life : 0.01;
    const pr = Math.max(0, Math.min(1, (fx.t || 0) / life));
    const r = Math.max(8, fx.radius || 57.5);
    const ry = Math.max(4, Math.round(r * CFG.SHOCK.HEIGHT_RATIO));
    const tx = Math.round(fx.x);
    const blink = Math.floor((fx.t || 0) * 12) % 2 === 0;
    const col = blink ? '#ff2f24' : '#ff5a4a';
    // 1) 돔 전체 위험 영역 (반투명) — 행별 반지름은 판정식과 같은 타원 (dy/ry)^2 + (dx/r)^2 <= 1
    for (let dy = 0; dy < ry; dy++) {
      const hw = Math.round(r * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))));
      if (hw <= 0) continue;
      R(ctx, tx - hw, GY - 1 - dy, hw * 2 + 1, 1, blink ? 'rgba(255,90,70,0.24)' : 'rgba(255,120,80,0.18)');
    }
    // 2) 아래에서 차오르는 진행률 채움
    const fh = Math.round(ry * pr);
    for (let dy = 0; dy < fh; dy++) {
      const hw = Math.round(r * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry))));
      if (hw <= 0) continue;
      R(ctx, tx - hw, GY - 1 - dy, hw * 2 + 1, 1, blink ? 'rgba(255,90,70,0.52)' : 'rgba(255,120,80,0.42)');
    }
    // 3) 돔 테두리 (실제 판정 경계와 같은 반타원 곡선) + 바닥선
    const steps = Math.max(24, Math.ceil(Math.PI * r / 2));
    for (let i = 0; i <= steps; i++) {
      const a = Math.PI * (i / steps);
      R(ctx, tx + Math.cos(a) * r - 1, GY - Math.sin(a) * ry - 1, 3, 3, col);
    }
    R(ctx, tx - r - 1, GY - 2, r * 2 + 3, 3, col);
    // 4) 낙하 지점 표시 — 돔 중앙 위쪽에 작은 아래 화살표
    const bob = Math.floor((fx.t || 0) * 9) % 2 === 0 ? 0 : 2;
    R(ctx, tx - 1, GY - ry + 4 + bob, 2, 7, '#ffffff');
    R(ctx, tx - 4, GY - ry + 10 + bob, 8, 2, '#ffffff');
    R(ctx, tx - 2, GY - ry + 12 + bob, 4, 2, '#ffd0b8');
  }

  /* ============================================================
   * 플레이어 · NPC — 2~2.5등신 도트 모험가 (16×28 그리드)
   * · 캐릭터 뒤 검은 배경 박스 없음: 몸 실루엣에만 1px 어두운 외곽선
   * · 큰 머리(전체의 절반 가까이) · 눈 하이라이트 · 볼터치 · 머리칼
   * · 빨간 스카프(이동 시 펄럭임) · 벨트 · 부츠 · 팔다리 흔들림
   * ============================================================ */
  const OUT = '#2a2030';
  const GW = 16, GH = 28;

  const HERO = {
    hair: '#7a4a2a', hairHi: '#b0703c', hairDk: '#5a3420',
    skin: '#ffd9b0', skinDk: '#eab68e',
    eye: '#2a2438', blush: '#ff9aa0', mouth: '#b05a4a',
    tunic: '#4f8fd8', tunicHi: '#7cb2f2', tunicDk: '#3567a8',
    pants: '#3d4a6b', pantsDk: '#2c3652',
    boots: '#6a4526', bootsHi: '#8f5f36', sole: '#33241a',
    belt: '#c9961a', beltDk: '#8a6010', buckle: '#ffe58a',
    scarf: '#e2503c', scarfHi: '#ff8a5a', scarfDk: '#a83a2c',
    glove: '#ffe9c8',
    /* 2026-12-29 라운드 14l: 플레이어 기본 복장 = 흰색 민소매 란닝구 + 파란 줄무늬 내복 바지 (이 플래그가 있을 때만 drawChibi 가 이 복장으로 그린다 — NPC 는 없음) */
    underwear: true,
  };
  /* 기본 복장(란닝구 + 파란 줄무늬 반바지) 팔레트 — 2026-12-29 라운드 14m 재디자인:
     흰 메리아스(#f7f6f2 · 하이라이트 #ffffff · 음영 #d8d5cc) · 밝은 파랑/흰 세로줄무늬 반바지(#5b9be8/#f0f6ff, 그늘 #3f78c8/#c4d8f0) */
  const UNDERWEAR = {
    tank: '#f7f6f2', tankHi: '#ffffff', tankDk: '#d8d5cc',
    stripeBlue: '#5b9be8', stripeWhite: '#f0f6ff', stripeBlueDk: '#3f78c8', stripeWhiteDk: '#c4d8f0',
    band: '#3f78c8', bandHi: '#5b9be8',
  };

  /* 다른 플레이어(멀티)용 색상 변형 — uid 해시로 선택 */
  const HERO_VARIANTS = [
    { tunic: '#4f8fd8', tunicHi: '#7cb2f2', tunicDk: '#3567a8', scarf: '#e2503c', scarfHi: '#ff8a5a', scarfDk: '#a83a2c', hair: '#7a4a2a', hairHi: '#b0703c', hairDk: '#5a3420' },
    { tunic: '#58b368', tunicHi: '#8ee08e', tunicDk: '#3a7f48', scarf: '#ffd23f', scarfHi: '#fff2a8', scarfDk: '#c9961a', hair: '#3a3a52', hairHi: '#5a5a78', hairDk: '#2a2a3c' },
    { tunic: '#a86ad8', tunicHi: '#d0a2f2', tunicDk: '#7446a0', scarf: '#7be0e8', scarfHi: '#c2f6fa', scarfDk: '#4aa2aa', hair: '#c98b4a', hairHi: '#efc27a', hairDk: '#94602e' },
    { tunic: '#e08048', tunicHi: '#f7b07a', tunicDk: '#a8582c', scarf: '#ece4d0', scarfHi: '#ffffff', scarfDk: '#b8b09c', hair: '#2f3b5c', hairHi: '#52669c', hairDk: '#1f2740' },
    { tunic: '#d85d8a', tunicHi: '#f79ab8', tunicDk: '#9c3e62', scarf: '#5fd0a0', scarfHi: '#a8f2d2', scarfDk: '#3a9670', hair: '#4a3a2a', hairHi: '#72573c', hairDk: '#332618' },
  ];
  function heroPalette(uid) {
    if (!uid) return HERO;
    let h = 0; const s = String(uid);
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return Object.assign({}, HERO, HERO_VARIANTS[h % HERO_VARIANTS.length]);
  }

  /* ============================================================
   * 2026-12-29 라운드 14m: 플레이어(흰 란닝구 + 파란 줄무늬 반바지) 전용 8비트 렌더러 — 전면 재디자인
   *  · 머리(0~10행)는 기존 8비트 두상 그대로, 아래(11~27행)만 다시 그린다.
   *  · 목: 4px(12~13행) → 2px(14행)로 좁아지며 둥근 U넥으로 이어진다 (가로 검은 줄 없음)
   *  · 양팔: 좌우 대칭 2px 두께 + 1px 외곽선 (뒷팔은 이 함수, 앞팔은 drawFrontArm 이 같은 격자로)
   *  · 흰 란닝구(#f7f6f2/#ffffff/#d8d5cc) · 파란 줄무늬 반바지(#5b9be8/#f0f6ff) · 맨다리 · 부츠
   * ============================================================ */
  function drawUnderwearHero(ctx, cx, footY, f, c, o) {
    o = o || {};
    const X0 = Math.round(cx) - 8;
    const Y0 = Math.round(footY) - GH + (o.bob || 0);
    const P = function (c0, r, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(f > 0 ? X0 + c0 : X0 + GW - c0 - w, Y0 + r, w, h);
    };
    const step = o.step || 0;
    const air = !!o.air;
    const move = !!o.moving;
    const U = UNDERWEAR;

    /* 1) 뒷팔 — 2px 두께(그늘 피부) + 1px 외곽선, 몸 옆에 자연스럽게 떨어짐 */
    const ba = move ? (step === 1 ? 1 : step === 2 ? -1 : 0) : 0;
    P(0, 14 + ba, 4, 9, OUT);
    P(1, 15 + ba, 2, 5, c.skinDk);
    P(1, 20 + ba, 2, 2, c.skin);

    /* 2) 몸통 바깥선(3·12열) + 흰 민소매 란닝구 + 둥근 U넥 */
    P(3, 11, 10, 10, OUT);
    // 11행: 어깨끈 + 목
    P(4, 11, 2, 1, U.tankHi); P(6, 11, 4, 1, c.skin); P(10, 11, 2, 1, U.tank);
    // 12~13행: 목(4px) + 양쪽 어깨끈
    P(4, 12, 2, 2, U.tankHi); P(6, 12, 3, 2, c.skin); P(9, 12, 1, 2, c.skinDk); P(10, 12, 2, 2, U.tank);
    // 14행: U넥이 2px로 좁아지는 행
    P(4, 14, 2, 1, U.tankHi); P(6, 14, 1, 1, U.tank); P(7, 14, 1, 1, c.skin); P(8, 14, 1, 1, c.skinDk); P(9, 14, 2, 1, U.tank); P(11, 14, 1, 1, U.tankDk);
    // 15~16행: 란닝구 몸판
    P(4, 15, 1, 2, U.tankHi); P(5, 15, 5, 2, U.tank); P(10, 15, 1, 2, U.tank); P(11, 15, 1, 2, U.tankDk);
    // 17~18행: 옆구리 그늘
    P(4, 17, 1, 1, U.tankHi); P(5, 17, 5, 1, U.tank); P(10, 17, 2, 1, U.tankDk);
    P(4, 18, 1, 1, U.tank); P(5, 18, 5, 1, U.tank); P(10, 18, 2, 1, U.tankDk);
    // 19행: 란닝구 밑단
    P(4, 19, 8, 1, U.tankDk);
    // 20행: 반바지 허리 밴드
    P(4, 20, 6, 1, U.bandHi); P(10, 20, 2, 1, U.band);

    /* 3) 파란 줄무늬 반바지(21~22행) + 맨다리(23~24행) + 부츠(25~27행) */
    const stripe = function (col, shade) {
      // 21행 윗단과 같은 절대 열 기준(4열부터 흰↔파랑 1px 교대) — 윗단·밑단 줄무늬가 세로로 이어진다
      const i = col - 4;
      if (i % 2 === 0) return shade ? U.stripeWhiteDk : U.stripeWhite;
      return shade ? U.stripeBlueDk : U.stripeBlue;
    };
    // 21행: 반바지 윗단 — 1px 흰/파랑 세로 줄무늬 4쌍
    P(3, 21, 10, 1, OUT);
    for (let i = 0; i < 8; i++) P(4 + i, 21, 1, 1, i % 2 === 0 ? U.stripeWhite : U.stripeBlue);
    let backCol = 5, frontCol = 9, backLift = 0;
    if (air) backLift = 1;
    else if (step === 1) { backCol = 4; frontCol = 10; }
    else if (step === 2) { backCol = 6; frontCol = 8; }
    // 22행: 반바지 밑단 — 다리마다 두 칸씩 (줄무늬 청은 21행과 같은 절대 열 기준이라 세로로 이어진다)
    P(backCol - 1, 22, 4, 1, OUT); P(backCol, 22, 1, 1, stripe(backCol, true)); P(backCol + 1, 22, 1, 1, stripe(backCol + 1, true));
    P(frontCol - 1, 22, 4, 1, OUT); P(frontCol, 22, 1, 1, stripe(frontCol, false)); P(frontCol + 1, 22, 1, 1, stripe(frontCol + 1, false));
    // 23~24행: 반바지 아래 맨다리 (뒷다리 그늘)
    P(backCol - 1, 23 - backLift, 4, 2, OUT); P(backCol, 23 - backLift, 2, 2, c.skinDk);
    P(frontCol - 1, 23, 4, 2, OUT); P(frontCol, 23, 2, 2, c.skin);
    // 25~27행: 부츠 (앞발은 발끝이 1px 더 길다)
    P(backCol - 1, 25 - backLift, 4, 3, OUT); P(backCol, 26 - backLift, 2, 2, c.boots); P(backCol, 26 - backLift, 2, 1, c.bootsHi); P(backCol, 27 - backLift, 2, 1, c.sole);
    P(frontCol - 1, 25, 5, 3, OUT); P(frontCol, 26, 3, 2, c.boots); P(frontCol, 26, 3, 1, c.bootsHi); P(frontCol, 27, 3, 1, c.sole);

    /* 4) 머리 (0~10행, 기존 8비트 두상 그대로) */
    P(5, 0, 6, 1, OUT); P(4, 1, 8, 1, OUT); P(3, 2, 10, 8, OUT); P(4, 10, 8, 1, OUT);
    P(5, 1, 6, 1, c.skin); P(4, 2, 8, 7, c.skin); P(5, 9, 6, 1, c.skin); P(11, 6, 1, 2, c.skinDk);
    P(5, 1, 6, 1, c.hair); P(4, 2, 8, 1, c.hair); P(4, 3, 8, 1, c.hair);
    P(4, 4, 1, 4, c.hair); P(11, 4, 1, 2, c.hair); P(10, 4, 1, 1, c.hair); P(7, 4, 2, 1, c.hair);
    P(6, 1, 2, 1, c.hairHi); P(6, 2, 3, 1, c.hairHi); P(5, 3, 1, 1, c.hairHi);
    P(5, 5, 2, 3, '#ffffff'); P(9, 5, 2, 3, '#ffffff');
    P(5, 6, 2, 2, c.eye); P(9, 6, 2, 2, c.eye);
    P(5, 6, 1, 1, '#ffffff'); P(9, 6, 1, 1, '#ffffff');
    P(4, 8, 2, 1, c.blush); P(10, 8, 2, 1, c.blush); P(7, 8, 2, 1, c.mouth);

    /* 2026-12-29 라운드 14q: 보호구 4종 외형 오버레이 — 정면 16×28 8비트 플레이어 위에 깔끔하게 입힌다.
       armor = Engine.armorVisuals() 결과 { head, body, legs, feet } (장착 중이면서 눈 토글 숨김이 아닌 슬롯만 값이 있고
       숨김 슬롯은 null → 그리지 않는다).
       · 안전모(노랑 #f4c63c/#ffe27a/#e2b132) · 안전제일 조끼(주황 #f08a2c/#ffb45a/#c9661a + 반사띠 #fff6cc/#ffe066)
       · 작업복 바지(남색 #46618e/#5c7fb0/#3f5680) · 낡은 운동화(흰색 #f2f0e8 + 빨간 스트라이프 #d9534a + 회색 밑창 #8a8880) */
    const ar = o.armor || null;
    if (ar) {
      if (ar.legs) {
        // 작업복 바지 — 허리 밴드·반바지·맨다리까지 덮는다 (발끝·부츠 위는 운동화가 맡는다)
        P(4, 20, 6, 1, '#5c7fb0'); P(10, 20, 2, 1, '#46618e');
        P(4, 21, 8, 1, '#46618e'); P(5, 21, 2, 1, '#5c7fb0');
        P(backCol, 22, 2, 1, '#3f5680'); P(frontCol, 22, 2, 1, '#5c7fb0');
        P(backCol, 23 - backLift, 2, 2, '#3f5680'); P(frontCol, 23, 2, 2, '#5c7fb0');
      }
      if (ar.feet) {
        // 낡은 운동화 — 부츠 윗면을 흰 신발 + 빨간 스트라이프 + 회색 밑창으로
        P(backCol, 26 - backLift, 2, 1, '#f2f0e8'); P(backCol, 27 - backLift, 2, 1, '#8a8880');
        P(frontCol, 26, 1, 1, '#f2f0e8'); P(frontCol + 1, 26, 1, 1, '#d9534a'); P(frontCol + 2, 26, 1, 1, '#f2f0e8'); P(frontCol + 3, 26, 1, 1, '#f2f0e8');
        P(frontCol, 27, 3, 1, '#8a8880');
      }
      if (ar.body) {
        // 안전제일 조끼 — 어깨끈 위에 주황 조끼 + 가슴 반사띠
        P(4, 11, 2, 1, '#ffb45a'); P(10, 11, 2, 1, '#f08a2c');
        P(4, 12, 2, 1, '#f08a2c'); P(10, 12, 2, 1, '#c9661a');
        P(4, 13, 2, 1, '#f08a2c'); P(10, 13, 2, 1, '#c9661a');
        P(4, 14, 2, 1, '#f08a2c'); P(10, 14, 2, 1, '#c9661a');
        P(4, 15, 2, 1, '#ffb45a'); P(6, 15, 4, 1, '#f08a2c'); P(10, 15, 2, 1, '#c9661a');
        P(4, 16, 1, 1, '#f08a2c'); P(5, 16, 6, 1, '#fff6cc'); P(11, 16, 1, 1, '#c9661a');
        P(4, 17, 1, 1, '#ffb45a'); P(5, 17, 4, 1, '#f08a2c'); P(9, 17, 1, 1, '#ffe066'); P(10, 17, 2, 1, '#c9661a');
        P(4, 18, 1, 1, '#f08a2c'); P(5, 18, 5, 1, '#f08a2c'); P(10, 18, 2, 1, '#c9661a');
        P(4, 19, 8, 1, '#c9661a');
      }
      if (ar.head) {
        // 안전모 — 머리칼과 이마 위를 노란 헬멧으로 덮고 챙은 양옆으로 1px 넓게
        P(5, 1, 6, 1, '#f4c63c'); P(6, 1, 2, 1, '#ffe27a');
        P(4, 2, 8, 1, '#f4c63c'); P(5, 2, 2, 1, '#ffe27a'); P(11, 2, 1, 1, '#e2b132');
        P(2, 3, 12, 1, OUT); P(3, 3, 10, 1, '#f4c63c'); P(4, 3, 2, 1, '#ffe27a'); P(11, 3, 2, 1, '#e2b132');
        P(2, 4, 12, 1, OUT); P(3, 4, 10, 1, '#e2b132'); P(4, 4, 2, 1, '#c9a02a');
      }
    }
  }

  /* ============================================================
   * 2026-12-29 라운드 14r: Nano Banana 2 6인 8비트 시트 → 정픽셀 스프라이트 (assets/sprites/nb2/*.png)
   *  · 원본 browser/nano_banana_2_6chars_8bit-2026-12-29-194827.png (708×395) 의 실제 도트 격자
   *    피치 2.95px 를 측정해 셀 중심을 샘플링(tools/build_nb2_sprites.py) → 43×57 RGBA PNG
   *  · 6인 모두 같은 43×57 캔버스 · 같은 pixelScale(SCALE=1) · 같은 발밑 기준선(FOOT_ROW=56) · 가로 기준 열 AX=19
   *  · 그리기: 좌상단 = (round(cx) - AX*SCALE, round(footY) - H*SCALE + bob) · imageSmoothingEnabled = false
   *  · 좌우 반전은 기준 열 AX 를 축으로 scale(-1,1) — 반전해도 머리·발 중심이 cx 에 그대로 선다
   *  · 보호구 4종은 armor_head/body/legs/feet.png (같은 43×57 · 외곽선 #3b2a1e) 를 같은 좌표에 밀착 오버레이
   * ============================================================ */
  const NB2 = {
    W: 43, H: 57, AX: 19, FOOT_ROW: 56, SCALE: 1,
    keys: ['player', 'marcus', 'bron', 'alderic', 'sylvia', 'snooze'],
    armorKeys: ['head', 'body', 'legs', 'feet'],
    look: { weapon: 'marcus', smith: 'bron', loot: 'alderic', potion: 'sylvia', snooze: 'snooze' },
    img: {}, layerImg: {}, loaded: {}, failed: {},
    url: function (name) { return 'assets/sprites/nb2/' + name + '.png?v=20261229r'; },
    ready: function (key) { const im = NB2.img[key]; return !!(im && im.complete && im.naturalWidth > 0); },
    layerReady: function (slot) { const im = NB2.layerImg[slot]; return !!(im && im.complete && im.naturalWidth > 0); },
    allReady: function () { return NB2.keys.every(function (k) { return NB2.ready(k); }); },
    preload: function () {
      NB2.keys.forEach(function (k) {
        if (NB2.img[k]) return;
        const im = new Image();
        im.onload = function () { NB2.loaded[k] = true; };
        im.onerror = function () { NB2.failed[k] = true; };
        im.src = NB2.url(k);
        NB2.img[k] = im;
      });
      NB2.armorKeys.forEach(function (s) {
        if (NB2.layerImg[s]) return;
        const im = new Image();
        im.onload = function () { NB2.loaded['armor_' + s] = true; };
        im.onerror = function () { NB2.failed['armor_' + s] = true; };
        im.src = NB2.url('armor_' + s);
        NB2.layerImg[s] = im;
      });
    },
  };
  NB2.preload();

  /* NB2 PNG 1장을 정픽셀 그대로 그린다 (SCALE 배율 · 좌우 반전은 AX 축)
     2026-12-29 라운드 14r: 반전 시 translate(dx + (AX+1)*S) — 셀 c 가 dst 열 2*AX - c 에 정확히 거울 대칭된다 */
  function nb2Blit(ctx, im, cx, footY, f, bob) {
    const S = NB2.SCALE;
    const dx = Math.round(cx) - NB2.AX * S, dy = Math.round(footY) - NB2.H * S + (bob || 0);
    ctx.imageSmoothingEnabled = false;
    if (f < 0) {
      ctx.save();
      ctx.translate(dx + (NB2.AX + 1) * S, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(im, 0, 0, NB2.W, NB2.H, -NB2.AX * S, 0, NB2.W * S, NB2.H * S);
      ctx.restore();
    } else {
      ctx.drawImage(im, 0, 0, NB2.W, NB2.H, dx, dy, NB2.W * S, NB2.H * S);
    }
  }
  /* NB2 캐릭터 1장 — 아직 로드되지 않았으면 false (호출부가 기존 drawChibi/drawSnooze 로 폴백) */
  function drawNb2(ctx, key, cx, footY, f, o) {
    if (!NB2.ready(key)) return false;
    nb2Blit(ctx, NB2.img[key], cx, footY, f, o && o.bob);
    return true;
  }
  /* NB2 보호구 4종 오버레이 — 플레이어 PNG 와 같은 43×57 · 같은 기준 열 · 같은 발밑 기준선 */
  function drawNb2Armor(ctx, slot, cx, footY, f, o) {
    if (!NB2.layerReady(slot)) return false;
    nb2Blit(ctx, NB2.layerImg[slot], cx, footY, f, o && o.bob);
    return true;
  }

  /* 16×28 그리드 도트 인체 (facing right 기준 → f<0 이면 좌우 반전) */
  function drawChibi(ctx, cx, footY, f, c, o) {
    o = o || {};
    /* 2026-12-29 라운드 14m: c.underwear 팔레트(HERO · heroPalette 파생 = 플레이어 전용)만 전용 렌더러로 그린다. NPC 는 이 아래 기존 그리기 그대로. */
    if (c.underwear) { drawUnderwearHero(ctx, cx, footY, f, c, o); return; }
    const X0 = Math.round(cx) - 8;
    const Y0 = Math.round(footY) - GH + (o.bob || 0);
    const rect = function (c0, r, w, h, color) {
      const x = f > 0 ? X0 + c0 : X0 + GW - c0 - w;
      ctx.fillStyle = color;
      ctx.fillRect(x, Y0 + r, w, h);
    };
    const step = o.step || 0;            // 0 중립 · 1 앞발 앞 · 2 뒷발 앞
    const air = !!o.air;
    const move = !!o.moving;
    const t = o.t || 0;
    const tail = o.tail || 0;

    /* 1) 스카프 꼬리 (몸 뒤쪽에서 펄럭) */
    const len = air || move ? 4 : 2;
    const segs = [];
    for (let i = 0; i < len; i++) {
      const wave = Math.round(Math.sin(t * (move || air ? 12 : 3.2) - i * 0.95) * (move || air ? 1.1 : 0.5));
      const colX = 2 - i * 2;
      const rowY = air ? 10 - i : 12 + Math.round(i * 0.7) + wave + tail;
      segs.push([colX, rowY]);
    }
    segs.forEach(function (s) { rect(s[0] - 1, s[1] - 1, 4, 4, OUT); });
    segs.forEach(function (s, i) { rect(s[0], s[1], 2, 2, i % 2 ? c.scarfDk : c.scarf); });
    if (segs.length) rect(segs[0][0], segs[0][1], 1, 1, c.scarfHi);

    /* 2) 망토(여행자) · 뒷팔 */
    if (o.cape) {
      rect(1, 14, 2, 9, o.cape); rect(13, 14, 2, 9, o.cape);
      rect(1, 14, 2, 1, '#f0a868'); rect(13, 14, 2, 1, '#f0a868');
    }
    const armSwing = step === 1 ? 1 : step === 2 ? -1 : 0;
    const ba = move ? armSwing : 0;
    rect(1, 14 + ba, 4, 7, OUT);
    rect(2, 15 + ba, 2, 5, c.tunicDk);
    rect(2, 20 + ba, 2, 2, c.skinDk);

    /* 3) 몸통(튜닉) + 앞치마 + 벨트 */
    rect(3, 14, 10, 8, OUT);
    rect(4, 14, 8, 7, c.tunic);
    rect(4, 14, 2, 3, c.tunicHi);
    rect(7, 15, 1, 3, c.tunicHi);
    rect(10, 15, 2, 6, c.tunicDk);
    if (o.apron) { rect(5, 15, 6, 4, o.apron); rect(5, 15, 6, 1, '#d8c8a8'); }
    rect(4, 19, 8, 2, c.belt);
    rect(4, 20, 8, 1, c.beltDk);
    rect(7, 19, 2, 2, c.buckle);
    rect(4, 21, 8, 1, c.tunicDk);

    /* 4) 다리 · 부츠 */
    let backCol = 5, frontCol = 9;
    let backLift = 0, frontLift = 0;
    if (air) { backLift = 1; }
    else if (step === 1) { backCol = 4; frontCol = 10; }
    else if (step === 2) { backCol = 6; frontCol = 8; }
    // 뒷다리
    rect(backCol - 1, 22 - backLift, 4, 3, OUT);
    rect(backCol, 22 - backLift, 2, 3, c.pantsDk);
    rect(backCol - 1, 24 - backLift, 4, 4, OUT);
    rect(backCol, 25 - backLift, 2, 3, c.boots);
    rect(backCol, 25 - backLift, 2, 1, c.bootsHi);
    rect(backCol, 27 - backLift, 2, 1, c.sole);
    // 앞다리
    rect(frontCol - 1, 22 - frontLift, 4, 3, OUT);
    rect(frontCol, 22 - frontLift, 2, 3, c.pants);
    rect(frontCol - 1, 24 - frontLift, 5, 4, OUT);
    rect(frontCol, 25 - frontLift, 3, 3, c.boots);
    rect(frontCol, 25 - frontLift, 3, 1, c.bootsHi);
    rect(frontCol, 27 - frontLift, 3, 1, c.sole);
    rect(frontCol + 3, 26 - frontLift, 1, 1, c.boots);

    /* 5) 스카프 (목) */
    rect(3, 11, 10, 4, OUT);
    rect(4, 11, 8, 3, c.scarf);
    rect(4, 12, 5, 1, c.scarfHi);
    rect(4, 13, 8, 1, c.scarfDk);
    rect(2, 11, 2, 3, OUT); rect(3, 12, 1, 2, c.scarfDk);

    /* 6) 머리 (둥근 계단형) */
    rect(5, 0, 6, 1, OUT);
    rect(4, 1, 8, 1, OUT);
    rect(3, 2, 10, 8, OUT);
    rect(4, 10, 8, 1, OUT);
    rect(5, 11, 6, 1, OUT);
    rect(5, 1, 6, 1, c.skin);
    rect(4, 2, 8, 7, c.skin);
    rect(5, 9, 6, 1, c.skin);
    rect(11, 6, 1, 2, c.skinDk);
    // 머리칼 + 하이라이트
    rect(5, 1, 6, 1, c.hair);
    rect(4, 2, 8, 1, c.hair);
    rect(4, 3, 8, 1, c.hair);
    rect(4, 4, 1, 4, c.hair);
    rect(11, 4, 1, 2, c.hair);
    rect(10, 4, 1, 1, c.hair);
    rect(7, 4, 2, 1, c.hair);
    rect(6, 1, 2, 1, c.hairHi);
    rect(6, 2, 3, 1, c.hairHi);
    rect(5, 3, 1, 1, c.hairHi);
    // 눈 (흰자 2×3 + 눈동자 2×2 + 반짝임 1×1)
    rect(5, 5, 2, 3, '#ffffff'); rect(9, 5, 2, 3, '#ffffff');
    rect(5, 6, 2, 2, c.eye);     rect(9, 6, 2, 2, c.eye);
    rect(5, 6, 1, 1, '#ffffff'); rect(9, 6, 1, 1, '#ffffff');
    // 볼터치 · 입
    rect(4, 8, 2, 1, c.blush); rect(10, 8, 2, 1, c.blush);
    rect(7, 8, 2, 1, c.mouth);
    // 수염 (대장장이)
    if (o.beard) { rect(4, 8, 2, 1, o.beard); rect(10, 8, 2, 1, o.beard); rect(6, 9, 4, 2, o.beard); rect(5, 8, 2, 1, o.beard); }

    /* 7) 모자 (NPC) */
    if (o.hat === 'bandana') {
      rect(4, 3, 8, 2, '#ffffff'); rect(4, 3, 8, 1, '#e6e6e6'); rect(4, 4, 8, 1, '#f4f4f4'); rect(2, 3, 2, 2, '#ffffff'); rect(1, 4, 1, 1, '#d0d0d0');
    } else if (o.hat === 'straw') {
      rect(1, 3, 14, 2, '#e8c060'); rect(1, 3, 14, 1, '#ffe08a'); rect(5, 0, 6, 3, '#e8c060'); rect(5, 1, 6, 1, '#c99a3a'); rect(5, 0, 6, 1, '#ffe08a');
      rect(0, 3, 1, 2, OUT); rect(15, 3, 1, 2, OUT);
    } else if (o.hat === 'witch') {
      rect(1, 3, 14, 2, '#623a9c'); rect(1, 3, 14, 1, '#8a5ad0'); rect(5, 0, 6, 3, '#8a5ad0'); rect(6, -1, 4, 1, '#8a5ad0'); rect(7, -2, 2, 1, '#b98ae8'); rect(5, 2, 6, 1, '#ffd23f'); rect(8, 1, 1, 1, '#ffd23f');
    } else if (o.hat === 'hood') {
      rect(3, 0, 10, 3, '#356e3d'); rect(4, 1, 8, 1, '#4f9a5a'); rect(4, 3, 1, 5, '#356e3d'); rect(11, 3, 1, 5, '#356e3d');
    } else if (o.hat === 'brim') {
      rect(1, 3, 14, 2, '#3a5a7a'); rect(1, 3, 14, 1, '#5a7a9a'); rect(5, 0, 6, 3, '#3a5a7a'); rect(5, 2, 6, 1, '#c9961a');
    } else if (o.hat === 'bald') {
      rect(5, 0, 6, 1, OUT); rect(4, 1, 8, 1, OUT); rect(5, 1, 6, 2, c.skin); rect(6, 1, 3, 1, '#f7d2a8'); rect(4, 2, 1, 1, c.skin); rect(11, 2, 1, 1, c.skin);
    }
  }

  /* 2026-12-29 라운드 13b: 막대기 공통 픽셀 아트 — 인벤/장비/강화/상점 아이콘과 실제 장착 모습이
     완전히 같은 무기로 보이도록 「그냥 평범한 갈색 나무 막대기」 하나의 팔레트·굵기를 공유한다.
     장식·옹이·발광 끝단 없이 일직선, 균일한 굵기, 3톤 갈색(외곽선 + 몸통 + 하이라이트). */
  const STICK_ART = {
    outline: '#33200f',   // 진한 갈색 외곽선 (1px)
    body: '#a86a34',      // 몸통 갈색
    hi: '#c98b4a',        // 밝은 갈색 하이라이트(위쪽 결)
    iconFrom: [3, 12],    // 16×16 아이콘 기준 시작점(손잡이 쪽)
    iconTo: [12, 3],
  };
  // (x0,y0)→(x1,y1) 직선 막대기 — 4×4 외곽선 + 2×2 몸통(몸통 1px + 하이라이트 1px) 스탬프를 같은 간격으로 찍는다.
  // 아이콘(대각선 ↗)과 손에 든 막대기(각도대로 회전)가 이 한 함수를 함께 쓴다.
  function drawStickLine(ctx, x0, y0, x1, y1, s) {
    s = s || 1;
    const dx = x1 - x0, dy = y1 - y0;
    const n = Math.max(1, Math.round(Math.hypot(dx, dy) / s));
    for (let i = 0; i <= n; i++) {
      const k = i / n, px = Math.round(x0 + dx * k), py = Math.round(y0 + dy * k);
      ctx.fillStyle = STICK_ART.outline;
      ctx.fillRect(px - 2 * s, py - 2 * s, 4 * s, 4 * s);
    }
    for (let i = 0; i <= n; i++) {
      const k = i / n, px = Math.round(x0 + dx * k), py = Math.round(y0 + dy * k);
      ctx.fillStyle = STICK_ART.body;
      ctx.fillRect(px - s, py - s, 2 * s, 2 * s);
      ctx.fillStyle = STICK_ART.hi;
      ctx.fillRect(px - s, py - s, s, s);
    }
  }

  /* 무기(막대기) — 손 위치에서 각도대로 그리는 drawStickLine과 동일한 픽셀 규칙 */
  function drawWeapon(ctx, hx, hy, ang, len, f, swing, glow) {
    const dx = Math.cos(ang) * f, dy = Math.sin(ang);
    const tx = hx + dx * len, ty = hy + dy * len;
    drawStickLine(ctx, hx, hy, tx, ty, 1);
    return { tx: tx, ty: ty };
  }

  function drawFrontArm(ctx, sx, Y0, f, c, hc, hr) {
    const x2 = sx + f * (hc - 7.5), y2 = Y0 + hr;
    if (c.underwear) {
      /* 2026-12-29 라운드 14m: 플레이어 앞팔 — 2px 두께 + 1px 외곽선의 얇고 균형 잡힌 팔.
         어깨(13열 15행)에서 손(round(hc), round(hr))까지 격자 단위로 내려온다 (뒷팔과 좌우 대칭). */
      const X0 = Math.round(sx) - 8;
      const P = function (c0, r, w, h, color) {
        ctx.fillStyle = color;
        ctx.fillRect(f > 0 ? X0 + c0 : X0 + GW - c0 - w, Y0 + r, w, h);
      };
      const c0 = 13, r0 = 15;
      const c1 = Math.round(hc), r1 = Math.round(hr);
      const steps = Math.max(2, Math.abs(r1 - r0));
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const k = i / steps;
        pts.push([Math.round(c0 + (c1 - c0) * k), Math.round(r0 + (r1 - r0) * k)]);
      }
      const s = pts[0], e = pts[pts.length - 1];
      P(s[0] - 1, s[1] - 1, 4, 1, OUT);            // 어깨 위 마감선
      P(e[0] - 1, e[1] + 1, 4, 1, OUT);            // 손 아래 마감선
      for (let i = 0; i < pts.length; i++) P(pts[i][0] - 1, pts[i][1], 4, 1, OUT);
      for (let i = 0; i < pts.length; i++) P(pts[i][0], pts[i][1], 2, 1, c.skin);
      P(e[0], e[1], 2, 1, c.skin);                 // 맨손
      return { hx: x2, hy: y2 };
    }
    const x1 = sx + f * (11.5 - 7.5), y1 = Y0 + 15.5;
    const steps = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 1.6));
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      const px = Math.round(x1 + (x2 - x1) * k), py = Math.round(y1 + (y2 - y1) * k);
      ctx.fillStyle = OUT; ctx.fillRect(px - 2, py - 2, 5, 5);
    }
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      const px = Math.round(x1 + (x2 - x1) * k), py = Math.round(y1 + (y2 - y1) * k);
      ctx.fillStyle = k > 0.74 ? c.glove : (k < 0.34 ? c.tunicHi : c.tunic);
      ctx.fillRect(px - 1, py - 1, 3, 3);
    }
    return { hx: x2, hy: y2 };
  }

  const ATT_ANIM = 0.22, SKL_ANIM = 0.42;

  /* 2026-12-29 라운드 14r: NB2 플레이어(43×57) 좌표 — 스프라이트 손(31열·42행) → 기준 열 19 기준 (+12, -14)
     앞팔은 공격·스킬 스윙 때만 shoulder(8.5, -25) → 손 으로 3px 두께(+1px #3b2a1e 외곽선) 동적 팔을 그린다 */
  const NB2_HERO = { handX: 12, handY: -14, shoulderX: 8.5, shoulderY: -25, skin: '#eab994', skinDk: '#c89c7a', out: '#3b2a1e' };
  function drawNb2FrontArm(ctx, sx, footY, f, bob, hdx, hdy) {
    const x1 = sx + f * NB2_HERO.shoulderX, y1 = footY + (bob || 0) + NB2_HERO.shoulderY;
    const x2 = sx + f * hdx, y2 = footY + (bob || 0) + hdy;
    const steps = Math.max(2, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 1.7));
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      const px = Math.round(x1 + (x2 - x1) * k), py = Math.round(y1 + (y2 - y1) * k);
      ctx.fillStyle = NB2_HERO.out; ctx.fillRect(px - 2, py - 2, 5, 5);
    }
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      const px = Math.round(x1 + (x2 - x1) * k), py = Math.round(y1 + (y2 - y1) * k);
      ctx.fillStyle = k < 0.34 ? NB2_HERO.skinDk : NB2_HERO.skin;
      ctx.fillRect(px - 1, py - 1, 3, 3);
    }
    return { hx: x2, hy: y2 };
  }

  function drawPlayer(ctx, P, t, hasWeapon, attackAnim, skillAnim, hurtAnim, invulnBlink, camX, pal, armor) {
    const c = pal ? Object.assign({}, HERO, pal) : HERO;
    const sx = Math.round(P.x - (camX || 0)), footY = Math.round(P.y);
    const moving = !!P.moving && P.onGround;
    const animT = (P.animT != null ? P.animT : t);
    const walk = moving ? (Math.floor(animT * 11) % 4) : 0;
    const step = walk === 1 ? 1 : walk === 3 ? 2 : 0;
    const idleBob = (!moving && P.onGround) ? (Math.floor(t * 2.2) % 2 === 0 ? 0 : 1) : 0;
    const bob = P.onGround ? (moving ? (walk === 2 ? -1 : 0) : idleBob) : 0;
    const Y0 = footY - GH + bob;
    const f = P.facing >= 0 ? 1 : -1;
    // 2026-12-29 라운드 14r: 걷기 발끝 오프셋 — 앞발 프레임(step 1)은 진행 방향으로 1px, 뒷발 프레임(step 2)은 반대로 1px
    const footX = moving ? f * (step === 1 ? 1 : step === 2 ? -1 : 0) : 0;
    const px = sx + footX;

    // 바닥 그림자 (NB2 43px 폭 기준)
    const shY = P.onGround ? footY : GY;
    const shW = P.onGround ? 24 : Math.max(10, Math.round(24 - (GY - footY) * 0.28));
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(px - Math.floor(shW / 2), shY, shW, 2);

    // 몸체 — NB2 정픽셀 PNG(43×57) · 로드 전이면 기존 drawChibi 폴백
    const nb2 = drawNb2(ctx, 'player', px, footY, f, { bob: bob });
    if (nb2) {
      // 보호구 4종 오버레이 — armor 슬롯이 null 인 항목은 그리지 않는다 (equipHidden 눈 토글 반영 · 14o armorVisuals 호환)
      const ar = armor || null;
      if (ar) {
        if (ar.legs) drawNb2Armor(ctx, 'legs', px, footY, f, { bob: bob });
        if (ar.feet) drawNb2Armor(ctx, 'feet', px, footY, f, { bob: bob });
        if (ar.body) drawNb2Armor(ctx, 'body', px, footY, f, { bob: bob });
        if (ar.head) drawNb2Armor(ctx, 'head', px, footY, f, { bob: bob });
      }
    } else {
      drawChibi(ctx, px, footY, f, c, { t: t, step: step, air: !P.onGround, moving: moving, bob: bob, armor: armor || null });
    }

    // 앞팔 + 무기 포즈
    let hc = c.underwear ? 13.0 : 12.5, hr = (c.underwear ? 21.0 : 19.5) + bob, ang = -0.85 + Math.sin(t * 2) * 0.04, wlen = 13, swing = false, glow = false;
    if (skillAnim > 0) {
      const pr = 1 - Math.min(1, skillAnim / SKL_ANIM);
      swing = true;
      if (pr < 0.28) { const q = pr / 0.28; hc = 10.5 - q * 0.5; hr = 15.5 - q * 1.5; ang = -1.5 - q * 0.9; wlen = 15; glow = true; }
      else if (pr < 0.62) { const q = (pr - 0.28) / 0.34; hc = 11 + q * 4.5; hr = 15.5 - q * 1.5; ang = -2.2 + q * 3.0; wlen = 19; glow = q > 0.4; }
      else { const q = (pr - 0.62) / 0.38; hc = 15.5 - q * 1.5; hr = 14 + q * 4; ang = 0.8 - q * 0.5; wlen = 18; glow = q < 0.4; }
    } else if (attackAnim > 0) {
      const pr = 1 - Math.min(1, attackAnim / ATT_ANIM);
      swing = true;
      if (pr < 0.22) { const q = pr / 0.22; hc = 11 + q * 0.5; hr = 16 - q * 1.5; ang = -1.2 - q * 1.0; wlen = 14; }
      else if (pr < 0.68) { const q = (pr - 0.22) / 0.46; hc = 11.5 + q * 4.5; hr = 14.5 + q * 2.5; ang = -2.2 + q * 2.85; wlen = 17; }
      else { const q = (pr - 0.68) / 0.32; hc = 16 - q * 1.5; hr = 17 + q * 1.5; ang = 0.65 - q * 0.25; wlen = 16; }
    } else if (!P.onGround) {
      if (c.underwear) { hc = 13.0; hr = 18.0; } else { hc = 12; hr = 15; }
      ang = -1.2; wlen = 13;
    } else if (moving) {
      if (c.underwear) { hc = 13.0; hr = 21.0 + bob + (step === 1 ? -1 : step === 2 ? 1 : 0); }
      else { hc = 12.5 + (step === 1 ? 1 : step === 2 ? -1 : 0); hr = 19.5 + bob; }
      ang = -0.85 + (step === 1 ? -0.14 : step === 2 ? 0.12 : 0); wlen = 13;
    }

    let hand;
    if (nb2) {
      /* NB2 43×57: 16×28 격자 키프레임(hc,hr)을 ×2 스케일로 변환 — 스윙 때만 동적 앞팔을 그린다 */
      const hdx = (hc - 7.5) * 2, hdy = -(28 - hr) * 2;
      hand = swing
        ? drawNb2FrontArm(ctx, px, footY, f, 0, hdx, hdy)
        : { hx: px + f * NB2_HERO.handX, hy: footY + bob + NB2_HERO.handY };
      wlen = Math.round(wlen * 1.8);
    } else {
      hand = drawFrontArm(ctx, sx, Y0, f, c, hc, hr);
    }
    let tip = null;
    if (hasWeapon) {
      tip = drawWeapon(ctx, hand.hx, hand.hy, ang, wlen, f, swing, glow);
      if (glow) {
        ctx.fillStyle = '#fff2a8';
        ctx.fillRect(Math.round(tip.tx) - 1, Math.round(tip.ty) - 5 - (Math.floor(t * 20) % 2), 2, 2);
        ctx.fillRect(Math.round(tip.tx) + 3, Math.round(tip.ty) + 1, 2, 2);
        ctx.fillStyle = '#ffd94a';
        ctx.fillRect(Math.round(tip.tx) - 5, Math.round(tip.ty) + 2, 2, 2);
      }
    }

    // 피격 연출 (붉은 기운 + 작은 충격선 — NB2 43×57 기준)
    if (hurtAnim > 0) {
      ctx.fillStyle = 'rgba(255,80,80,0.20)';
      ctx.fillRect(px - 20, footY - 56, 40, 54);
      ctx.fillStyle = '#ff8a70';
      ctx.fillRect(px - 24, footY - 46, 2, 2); ctx.fillRect(px + 22, footY - 36, 2, 2);
    }
    // 무적 반짝임 (캐릭터는 항상 선명하게 유지 — 사라지지 않음)
    if (invulnBlink) {
      const ph = Math.floor(t * 14) % 4;
      ctx.fillStyle = '#bfe6ff';
      ctx.fillRect(px - 24 + ph * 2, footY - 52, 2, 2);
      ctx.fillRect(px + 22 - ph * 2, footY - 12, 2, 2);
      ctx.fillStyle = '#fff2a8';
      ctx.fillRect(px - 25 + ph, footY - 28, 2, 2);
      ctx.fillRect(px + 22 - ph, footY - 40, 2, 2);
    }
  }

  const NPC_LOOKS = {
    weapon: { hair: '#3a2a1c', hairHi: '#5a4030', hairDk: '#2a1c10', skin: '#ffd9b0', skinDk: '#e8b48a', tunic: '#c94f3d', tunicHi: '#e8715c', tunicDk: '#943426', pants: '#4a3b2a', pantsDk: '#33281c', boots: '#3a2a1c', bootsHi: '#5a4430', sole: '#241a10', belt: '#ffd23f', beltDk: '#c9961a', buckle: '#fff2a8', scarf: '#fff0e0', scarfHi: '#ffffff', scarfDk: '#d8c0a8', eye: '#1c1a24', blush: '#ff9aa0', mouth: '#a0564a', glove: '#ffe9c8', hat: 'bandana', apron: '#f2e2c0' },
    smith:  { hair: '#2b2b2b', hairHi: '#4a4a4a', hairDk: '#1c1c1c', skin: '#e8b48a', skinDk: '#c9946a', tunic: '#6a6a72', tunicHi: '#8a8a94', tunicDk: '#47474f', pants: '#3b3b42', pantsDk: '#2a2a30', boots: '#2a2a2e', bootsHi: '#44444a', sole: '#1a1a1e', belt: '#3a2a1c', beltDk: '#2a1c10', buckle: '#c9961a', scarf: '#8a6a4a', scarfHi: '#a8886a', scarfDk: '#6a4e34', eye: '#1c1a24', blush: '#d98a7a', mouth: '#8a5a3a', glove: '#e0b890', hat: 'bald', beard: '#2b2b2b', apron: '#8a6a4a' },
    loot:   { hair: '#5a4a2a', hairHi: '#7a6a3a', hairDk: '#3a2e18', skin: '#ffd9b0', skinDk: '#e8b48a', tunic: '#4f9a5a', tunicHi: '#78c482', tunicDk: '#356e3d', pants: '#4a3b2a', pantsDk: '#33281c', boots: '#3a2a1c', bootsHi: '#5a4430', sole: '#241a10', belt: '#c9961a', beltDk: '#8a6010', buckle: '#ffe58a', scarf: '#356e3d', scarfHi: '#4f9a5a', scarfDk: '#254d2a', eye: '#1c1a24', blush: '#ff9aa0', mouth: '#a0564a', glove: '#ffe9c8', hat: 'hood' },
    potion: { hair: '#9a6ad0', hairHi: '#b98ae8', hairDk: '#6a469c', skin: '#ffe0c0', skinDk: '#e8b890', tunic: '#8a5ad0', tunicHi: '#b08ae8', tunicDk: '#623a9c', pants: '#4a3a6a', pantsDk: '#33284a', boots: '#3a2a4a', bootsHi: '#5a4470', sole: '#241a30', belt: '#ffd23f', beltDk: '#c9961a', buckle: '#fff2a8', scarf: '#b98ae8', scarfHi: '#d8bcff', scarfDk: '#8a5ab8', eye: '#1c1a24', blush: '#ff9aa0', mouth: '#a0564a', glove: '#fff0e0', hat: 'witch' },
    villager:{ hair: '#8a5a2a', hairHi: '#b07a40', hairDk: '#5a3818', skin: '#ffd9b0', skinDk: '#e8b48a', tunic: '#e8a84a', tunicHi: '#f7c87a', tunicDk: '#b87a2a', pants: '#5a7a3a', pantsDk: '#3e5626', boots: '#5c3b22', bootsHi: '#7a5230', sole: '#33200f', belt: '#8a5a2a', beltDk: '#5c3b1a', buckle: '#e8c060', scarf: '#fff0d0', scarfHi: '#ffffff', scarfDk: '#d8c0a0', eye: '#1c1a24', blush: '#ff9aa0', mouth: '#a0564a', glove: '#ffe9c8', hat: 'straw', apron: '#fff0d0' },
    traveler:{ hair: '#2a3a5a', hairHi: '#3d5280', hairDk: '#18233a', skin: '#e8c09a', skinDk: '#c99a72', tunic: '#3a6a8a', tunicHi: '#5a8cae', tunicDk: '#264a62', pants: '#4a4038', pantsDk: '#332c26', boots: '#3a2a1e', bootsHi: '#5a4230', sole: '#20160e', belt: '#c9961a', beltDk: '#8a6010', buckle: '#ffe58a', scarf: '#d97a3a', scarfHi: '#f09a5a', scarfDk: '#a85a26', eye: '#1c1a24', blush: '#e89a8a', mouth: '#a0564a', glove: '#f0d0b0', hat: 'brim', cape: '#d97a3a' },
    /* 12.28: 경호원 — 강철빛 갑옷 · 남색 제복 */
    guard:   { hair: '#3a3f4a', hairHi: '#5a6272', hairDk: '#252a33', skin: '#e8c09a', skinDk: '#c99a72', tunic: '#4a5a78', tunicHi: '#6a7fa8', tunicDk: '#2f3c55', pants: '#343a4a', pantsDk: '#232836', boots: '#2a2620', bootsHi: '#4a4438', sole: '#1c1814', belt: '#c9961a', beltDk: '#8a6010', buckle: '#ffe58a', scarf: '#9fb6c8', scarfHi: '#d8e4ee', scarfDk: '#6f879a', eye: '#1c1a24', blush: '#d98a7a', mouth: '#8a5a3a', glove: '#9fb6c8', hat: 'brim', cape: '#2f3c55' },
    /* 2026-12-29 라운드 14m: 포탈지기 스누즈 — 남색 마법사 후드 로브 · 긴 회색 수염 · 나무 포탈 지팡이 (그림은 아래 drawSnooze 전용 렌더러) */
    snooze:  { hair: '#cfd6e0', hairHi: '#eef2f7', hairDk: '#a8b4c6', skin: '#f2cfae', skinDk: '#d7aa84', tunic: '#2f568a', tunicHi: '#4a78b5', tunicDk: '#1e3759', pants: '#1e3759', pantsDk: '#16283f', boots: '#3a2a1e', bootsHi: '#5a4230', sole: '#20160e', belt: '#8fd3f4', beltDk: '#4a78b5', buckle: '#b39cff', scarf: '#4a78b5', scarfHi: '#8fd3f4', scarfDk: '#1e3759', eye: '#1c1a24', blush: '#e8a0a0', mouth: '#a0564a', glove: '#f2cfae', hat: 'hood' },
  };

  /* ============================================================
   * 2026-12-29 라운드 14m: 포탈지기 스누즈 전용 8비트 렌더러 — 알데릭과 100% 다른 외형
   *  · 남색 후드 로브(#2f568a / 하이라이트 #4a78b5 / 음영 #1e3759)
   *  · 긴 회색·흰 수염(#cfd6e0 / #eef2f7) · 졸린 반감은 눈(1px 가로선) · 회색 눈썹
   *  · 나무 포탈 지팡이(끝에 보라/하늘 포탈 보석 #b39cff / #8fe0ff, 반짝임 2프레임)
   *  · stand=true 서 있는 자세(0~27행) / stand=false 앉아서 쿨쿨(4~27행, 걸상 + Zzz)
   *  · 18열 폭 격자(중심 8열) — 몸 2~12열, 지팡이 14~17열
   * ============================================================ */
  const SNOOZE_PAL = {
    out: '#2a2030',
    navy: '#2f568a', navyHi: '#4a78b5', navyDk: '#1e3759',
    beard: '#cfd6e0', beardHi: '#eef2f7', beardDk: '#a8b4c6',
    skin: '#f2cfae', skinDk: '#d7aa84',
    wood: '#8a5a2a', woodHi: '#b07a42', woodDk: '#5c3a1a',
    gem: '#b39cff', gemHi: '#8fe0ff', trim: '#8fd3f4', eye: '#1c1a24', boot: '#3a2a1e',
  };
  function drawSnooze(ctx, x, footY, t, stand) {
    const S = SNOOZE_PAL, O = S.out;
    const BX = Math.round(x) - 8;
    const Y0 = Math.round(footY) - GH;
    const r = function (c0, row, w, h, col) { R(ctx, BX + c0, Y0 + row, w, h, col); };
    const T = stand ? 0 : 4;          // 앉으면 머리가 4px 내려앉아 전체 키가 작아진다
    const gl = Math.floor(t * 4) % 2;

    // ---- 나무 포탈 지팡이 (14~17열) ----
    r(14, 0, 4, 1, O);                                                        // 보석 위 테
    r(14, 1, 1, 1, O); r(15, 1, 1, 1, S.gemHi); r(16, 1, 1, 1, S.gem); r(17, 1, 1, 1, O);
    r(14, 2, 1, 1, O); r(15, 2, 1, 1, S.gemHi); r(16, 2, 1, 1, S.gem); r(17, 2, 1, 1, O);
    r(14, 3, 4, 1, O);                                                        // 보석 아래 테
    r(13, 1, 1, 1, gl ? S.gemHi : S.trim); r(13, 3, 1, 1, gl ? S.trim : S.gemHi);   // 포탈 보석 반짝임
    r(14, 4, 4, 24, O);                                                       // 지팡이 외곽선
    r(15, 4, 1, 23, S.woodHi); r(16, 4, 1, 23, S.wood);                        // 나무 몸통
    r(15, 27, 2, 1, S.woodDk);

    // ---- 후드 (T행부터) ----
    r(6, T, 3, 1, O); r(7, T, 1, 1, S.navyHi);
    r(5, T + 1, 5, 1, O); r(6, T + 1, 3, 1, S.navy); r(6, T + 1, 1, 1, S.navyHi);
    r(4, T + 2, 7, 1, O); r(5, T + 2, 5, 1, S.navy); r(5, T + 2, 2, 1, S.navyHi);
    r(3, T + 3, 9, 1, O); r(4, T + 3, 7, 1, S.navy); r(4, T + 3, 2, 1, S.navyHi); r(10, T + 3, 1, 1, S.navyDk);
    r(2, T + 4, 11, 1, O); r(3, T + 4, 9, 1, S.navy); r(3, T + 4, 2, 1, S.navyHi); r(10, T + 4, 2, 1, S.navyDk);

    // ---- 얼굴 (T+5 ~ T+8행, 4~10열) ----
    for (let i = 0; i < 4; i++) {
      const row = T + 5 + i;
      r(2, row, 1, 1, O); r(3, row, 1, 1, S.navyHi);
      r(4, row, 7, 1, S.skin);
      r(11, row, 1, 1, S.navyDk); r(12, row, 1, 1, O);
    }
    r(5, T + 6, 2, 1, S.beard); r(8, T + 6, 2, 1, S.beard);          // 회색 눈썹
    r(5, T + 7, 2, 1, S.eye); r(8, T + 7, 2, 1, S.eye);              // 졸린 반감은 눈 — 1px 가로선
    r(4, T + 8, 1, 1, S.skinDk); r(10, T + 8, 1, 1, S.skinDk); r(7, T + 8, 1, 1, S.skinDk);  // 볼 그늘 · 코

    // ---- 후드 아래 단 + 콧수염 윗줄 ----
    r(2, T + 9, 1, 1, O); r(3, T + 9, 1, 1, S.navyHi); r(4, T + 9, 7, 1, S.beardHi); r(11, T + 9, 1, 1, S.navyDk); r(12, T + 9, 1, 1, O);
    for (let i = 0; i < 2; i++) {
      const row = T + 10 + i;
      r(2, row, 1, 1, O); r(3, row, 1, 1, S.navyHi); r(4, row, 7, 1, S.beard); r(11, row, 1, 1, S.navyDk); r(12, row, 1, 1, O);
    }

    // ---- 로브 + 소매/손 + 수염 ----
    if (stand) {
      // shoulders(12행) + 몸통(13~23행)
      r(2, 12, 11, 1, O); r(3, 12, 9, 1, S.navy); r(3, 12, 2, 1, S.navyHi); r(10, 12, 2, 1, S.navyDk);
      for (let row = 13; row <= 23; row++) {
        r(2, row, 1, 1, O); r(3, row, 9, 1, S.navy); r(3, row, 2, 1, S.navyHi); r(10, row, 2, 1, S.navyDk); r(12, row, 1, 1, O);
      }
      // 허리띠(포탈 빛 띠 + 보석 버클) 20~22행
      r(3, 20, 9, 1, S.navyHi); r(10, 20, 2, 1, S.navyDk);
      r(3, 21, 9, 1, S.trim); r(7, 21, 2, 1, S.gem); r(10, 21, 2, 1, S.navyDk);
      r(3, 22, 9, 1, S.navyHi); r(10, 22, 2, 1, S.navyDk);
      // 밑단(24~26행) — 2~12열로 살짝 퍼지며 하늘색 단
      for (let row = 24; row <= 26; row++) {
        r(1, row, 1, 1, O); r(2, row, 11, 1, S.navy); r(2, row, 2, 1, S.navyHi); r(11, row, 2, 1, S.navyDk); r(13, row, 1, 1, O);
      }
      r(2, 26, 11, 1, S.trim); r(2, 26, 2, 1, S.navyHi); r(11, 26, 2, 1, S.navyDk);
      // 27행: 밑단 외곽선 + 구두
      r(1, 27, 1, 1, O); r(2, 27, 11, 1, O); r(5, 27, 2, 1, S.boot); r(9, 27, 3, 1, S.boot);

      // 긴 수염 (10~18행) — 로브 위에 그린다
      const M = 9;
      for (let d = 1; d <= 4; d++) {
        r(4, M + d, 7, 1, S.beard); r(4, M + d, 2, 1, S.beardHi);
        if (d <= 2) r(10, M + d, 1, 1, S.beardDk); else r(9, M + d, 2, 1, S.beardDk);
      }
      for (let d = 5; d <= 6; d++) { r(5, M + d, 6, 1, S.beard); r(5, M + d, 2, 1, S.beardHi); r(9, M + d, 2, 1, S.beardDk); }
      for (let d = 7; d <= 8; d++) { r(6, M + d, 4, 1, S.beard); r(6, M + d, 1, 1, S.beardHi); r(9, M + d, 1, 1, S.beardDk); }
      r(7, M + 9, 2, 1, S.beardDk);

      // 지팡이를 잡은 소매 + 손 (로브·지팡이 위에)
      const hr = 16;
      r(11, hr - 1, 6, 1, O); r(11, hr + 2, 6, 1, O);
      r(11, hr, 3, 2, S.navy); r(11, hr, 1, 2, S.navyHi);
      r(14, hr, 3, 2, S.skin);
      r(13, hr, 1, 2, O); r(17, hr, 1, 2, O);
    } else {
      // 앉은 자세: 몸통 16~22행, 밑단 23~25행 (걸상에 앉아 옷자락이 퍼진 모양)
      for (let row = 16; row <= 22; row++) {
        r(2, row, 1, 1, O); r(3, row, 9, 1, S.navy); r(3, row, 2, 1, S.navyHi); r(10, row, 2, 1, S.navyDk); r(12, row, 1, 1, O);
      }
      for (let row = 23; row <= 25; row++) {
        r(1, row, 1, 1, O); r(2, row, 11, 1, S.navy); r(2, row, 2, 1, S.navyHi); r(11, row, 2, 1, S.navyDk); r(13, row, 1, 1, O);
      }
      r(2, 25, 11, 1, S.trim); r(2, 25, 2, 1, S.navyHi); r(11, 25, 2, 1, S.navyDk);
      // 26행: 걸상 앞테 외곽선 / 27행: 걸상 다리 + 구두
      r(1, 26, 1, 1, O); r(2, 26, 11, 1, O); r(3, 27, 2, 1, S.woodDk); r(8, 27, 2, 1, S.woodDk);
      r(5, 27, 3, 1, S.boot); r(9, 27, 3, 1, S.boot);

      // 긴 수염 (14~22행) — 로브 위에 그린다
      const M = 13;
      for (let d = 1; d <= 4; d++) {
        r(4, M + d, 7, 1, S.beard); r(4, M + d, 2, 1, S.beardHi);
        if (d <= 2) r(10, M + d, 1, 1, S.beardDk); else r(9, M + d, 2, 1, S.beardDk);
      }
      for (let d = 5; d <= 6; d++) { r(5, M + d, 6, 1, S.beard); r(5, M + d, 2, 1, S.beardHi); r(9, M + d, 2, 1, S.beardDk); }
      for (let d = 7; d <= 8; d++) { r(6, M + d, 4, 1, S.beard); r(6, M + d, 1, 1, S.beardHi); r(9, M + d, 1, 1, S.beardDk); }
      r(7, M + 9, 2, 1, S.beardDk);

      // 지팡이를 잡은 소매 + 손
      const hr = 17;
      r(11, hr - 1, 6, 1, O); r(11, hr + 2, 6, 1, O);
      r(11, hr, 3, 2, S.navy); r(11, hr, 1, 2, S.navyHi);
      r(14, hr, 3, 2, S.skin);
      r(13, hr, 1, 2, O); r(17, hr, 1, 2, O);

      // Zzz (자고 있을 때만)
      const zt = Math.floor(t * 1.4) % 3;
      r(11, 5 - zt, 3, 1, '#fff2a8'); r(14, 6 - zt, 1, 1, '#fff2a8'); r(11, 7 - zt, 3, 1, '#fff2a8');
      r(12, 1 - zt, 2, 1, '#ffd94a'); r(12, 2 - zt, 1, 1, '#ffd94a'); r(13, 3 - zt, 1, 1, '#ffd94a');
    }
  }

  /* 2026-12-29 라운드 14r: 스누즈가 잠자는 동안(stand=false) 머리 위로 Zzz — NB2 스프라이트에는 잠/깸 포즈가 따로 없어 호흡 보빙+Zzz 로 구분한다 */
  function drawSnoozeZzz(ctx, x, footY, t) {
    const zt = Math.floor(t * 1.4) % 3, zt2 = (zt + 1) % 3;
    const bx = Math.round(x) + 10, by = footY - 61 - zt;
    R(ctx, bx, by, 4, 1, '#fff2a8'); R(ctx, bx + 2, by + 1, 1, 1, '#fff2a8'); R(ctx, bx + 1, by + 2, 1, 1, '#fff2a8'); R(ctx, bx, by + 3, 4, 1, '#fff2a8');
    R(ctx, bx + 6, by - 9 + zt2 * 2, 3, 1, '#ffd94a'); R(ctx, bx + 7, by - 8 + zt2 * 2, 1, 1, '#ffd94a'); R(ctx, bx + 6, by - 7 + zt2 * 2, 3, 1, '#ffd94a');
  }
  function drawNpc(ctx, look, x, footY, t, opt) {
    const key = NB2.look[look];
    if (key === 'snooze') {
      const stand = !!(opt && opt.stand);
      const bob = stand ? 0 : (Math.floor(t * 1.4) % 2 === 0 ? 0 : 1);   // 잠자는 동안 느린 호흡 보빙
      if (drawNb2(ctx, 'snooze', x, footY, 1, { bob: bob })) {
        if (!stand) drawSnoozeZzz(ctx, x, footY, t);
        return;
      }
      drawSnooze(ctx, x, footY, t, stand); return;
    }
    if (key && drawNb2(ctx, key, x, footY, 1, {})) return;
    const c = NPC_LOOKS[look] || NPC_LOOKS.villager;
    drawChibi(ctx, x, footY, 1, c, { t: t, step: 0, air: false, moving: false, bob: 0, hat: c.hat, beard: c.beard, apron: c.apron, cape: c.cape });
  }

  /* NPC 소품/건물 일부 — 2026-12-29 라운드 14r: NB2 NPC(반폭 19~23px) 옆으로 밀어 겹치지 않게 +12px 이동
   * 2026-12-29 라운드 14t: 캐릭터 키 57px 에 맞춰 마을 소품을 1.5~1.8× 확대 (CFG.WORLD_SCALE.prop 1.7)
   *  · 각 소품은 NPC 중심에서 오른쪽 +24px 부터 시작(NB2 스프라이트 오른쪽 끝 cx+24 와 겹치지 않음)
   *  · 박스 안쪽 좌표 px(a, b, w, h, c): a=왼쪽(0..W) · b=위(0..H, 바닥은 footY) — 모두 정수 픽셀 */
  const NB2_PROP_DX = 12;
  function drawNpcProps(ctx, look, x, footY, t) {
    if (NB2.look[look]) x += NB2_PROP_DX;
    const OX = Math.round(x);
    function prop(off, W, H, draw) {
      const ox = OX + off, oy = Math.round(footY) - H;
      draw(function (a, b, w, h, c) { R(ctx, ox + a, oy + b, w, h, c); });
    }
    const OL = '#1c1a24';
    if (look === 'weapon') {
      // 무기 거치대 (26×46 · 기존 14×26) — 나무 기둥 2개 · 윗가로대 · 검(은빛 칼날) · 창
      prop(12, 26, 46, function (px) {
        const W1 = '#6b4226', W2 = '#8a5a34', W3 = '#b07a4a';
        // 왼쪽 기둥
        px(0, 5, 4, 41, OL); px(1, 6, 2, 39, W1); px(1, 6, 1, 39, W2);
        // 오른쪽 기둥
        px(22, 5, 4, 41, OL); px(23, 6, 2, 39, W1); px(23, 6, 1, 39, W2);
        // 위 가로대
        px(0, 2, 26, 5, OL); px(1, 3, 24, 3, W2); px(1, 3, 24, 1, W3);
        // 아래 받침대 + 기둥 발
        px(0, 40, 26, 4, OL); px(1, 41, 24, 2, W1); px(1, 41, 24, 1, W2);
        px(0, 44, 5, 2, OL); px(21, 44, 5, 2, OL);
        // 큰 검 — 위가 뾰족한 은빛 칼날 · 황금 가드 · 갈색 손잡이 · 황금 손잡이 끝
        px(10, 7, 4, 3, OL); px(11, 8, 2, 2, '#e8f4ff');
        px(7, 10, 10, 18, OL); px(8, 11, 8, 17, '#c8d4e0'); px(8, 11, 2, 17, '#e8f4ff'); px(13, 11, 2, 17, '#9fb0c4');
        px(8, 27, 8, 1, '#ffffff');
        px(4, 28, 13, 4, OL); px(5, 29, 11, 2, '#c9961a'); px(5, 29, 11, 1, '#ffe58a');
        px(10, 32, 4, 8, OL); px(11, 32, 2, 8, W1);
        px(9, 39, 6, 3, OL); px(10, 40, 4, 1, '#c9961a');
        // 창 — 나무 자루 + 은빛 창날
        px(18, 13, 3, 27, OL); px(19, 14, 1, 25, W2);
        px(17, 7, 5, 7, OL); px(18, 8, 3, 5, '#d8e0ea'); px(18, 8, 1, 4, '#ffffff');
        // 반짝임
        px(3, 13, 1, 1, '#fff2a8'); px(21, 24, 1, 1, '#fff2a8');
      });
    } else if (look === 'smith') {
      // 모루 + 망치 (24×22 · 기존 12×12) — 나무 받침 · 쇠 모루 · 얹힌 망치
      prop(12, 24, 22, function (px) {
        // 나무 받침 (통나무)
        px(1, 16, 22, 6, OL); px(2, 17, 20, 4, '#6b4226'); px(2, 17, 20, 1, '#8a5a34'); px(4, 20, 3, 1, '#4a2c18'); px(15, 19, 4, 1, '#4a2c18');
        // 모루 밑판
        px(4, 12, 16, 4, OL); px(5, 13, 14, 2, '#3a3a42'); px(5, 13, 14, 1, '#5a5a64');
        // 모루 허리
        px(7, 8, 10, 4, OL); px(8, 8, 8, 4, '#4a4a52'); px(8, 8, 1, 4, '#6a6a76');
        // 모루 몸통 (윗면)
        px(0, 4, 24, 5, OL); px(1, 5, 22, 3, '#5a5a64'); px(1, 5, 22, 1, '#9292a0'); px(1, 5, 2, 3, '#7a7a86');
        // 망치 — 모루 위에 걸쳐진 쇠 머리 + 나무 자루
        px(13, 1, 8, 4, OL); px(14, 2, 6, 2, '#9aa4b0'); px(14, 2, 2, 1, '#d8e0ea');
        px(19, 5, 2, 8, OL); px(19, 5, 1, 7, '#8a5a34');
        // 불티
        px(9, 2, 1, 1, '#ffd94a'); px(12, 4, 1, 1, '#ff9a3c');
      });
    } else if (look === 'loot') {
      // 전리품 자루 + 금화 (24×24 · 기존 14×13) — 밧줄로 묶은 둥근 자루 (행별 반폭 실루엣)
      prop(12, 24, 24, function (px) {
        const hw = [2, 2, 4, 4, 4, 4, 5, 5, 8, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 9, 8, 7, 6, 4];
        for (let y = 0; y < hw.length; y++) {
          px(12 - hw[y] - 1, y, hw[y] * 2 + 2, 1, OL);
          px(12 - hw[y], y, hw[y] * 2, 1, '#c9961a');
        }
        // 밧줄 묶음
        px(8, 5, 8, 2, '#8a6a3a'); px(8, 5, 8, 1, '#b08a4a'); px(12, 5, 2, 2, '#5c3b1a');
        // 하이라이트 · 그늘
        px(4, 11, 3, 6, '#e8c25a'); px(3, 10, 2, 2, '#f2d47a'); px(17, 11, 3, 7, '#a87a1a'); px(18, 18, 2, 2, '#a87a1a');
        // 초록 헝겊 조각
        px(8, 12, 7, 6, OL); px(9, 13, 5, 4, '#6fd45a'); px(9, 13, 2, 1, '#b9f28f');
        // 바닥에 떨어진 금화 2닢
        px(15, 21, 4, 3, OL); px(16, 21, 2, 2, '#ffd23f');
        px(20, 20, 4, 4, OL); px(21, 21, 2, 2, '#ffe58a');
      });
    } else if (look === 'potion') {
      // 물약 선반 (28×42 · 기존 16×23) — 나무 선반 3단 + 색색의 물약병 9개
      prop(12, 28, 42, function (px) {
        const WD = '#4a2e1a', W1 = '#6b4226', W2 = '#8a5a34', W3 = '#b07a4a';
        // 뒤판
        px(1, 1, 26, 40, WD);
        // 기둥
        px(0, 0, 3, 42, OL); px(1, 1, 1, 40, W1);
        px(25, 0, 3, 42, OL); px(26, 1, 1, 40, W1);
        // 위 천판
        px(0, 0, 28, 4, OL); px(1, 1, 26, 2, W2); px(1, 1, 26, 1, W3);
        // 선반 판 2장
        px(0, 13, 28, 3, OL); px(1, 13, 26, 1, W2);
        px(0, 26, 28, 3, OL); px(1, 26, 26, 1, W2);
        // 바닥 판
        px(0, 38, 28, 4, OL); px(1, 39, 26, 2, W1);
        // 물약병 — 선반마다 3개씩 (8px)
        const cols = ['#e2503c', '#4f8fd8', '#7ee36b', '#d05ad0', '#ffd23f', '#ff9a3c'];
        const bases = [13, 26, 38];
        for (let sIdx = 0; sIdx < 3; sIdx++) {
          const by = bases[sIdx] - 8;
          for (let i = 0; i < 3; i++) {
            const bx = 4 + i * 7;
            px(bx, by, 5, 8, OL); px(bx + 1, by + 1, 3, 6, '#e8f4f8'); px(bx + 1, by + 2, 3, 5, cols[sIdx * 3 + i]);
            px(bx + 1, by + 1, 1, 1, '#ffffff'); px(bx + 2, by, 1, 1, '#c9961a');
          }
        }
      });
    } else if (look === 'traveler') {
      // 이정표 (26×44 · 기존 20×26)
      prop(12, 26, 44, function (px) {
        px(11, 12, 5, 32, OL); px(12, 13, 3, 30, '#8a6a4a'); px(12, 13, 1, 30, '#b08a5a');
        px(1, 4, 24, 12, OL); px(2, 5, 22, 10, '#b08a5a'); px(2, 5, 22, 1, '#d0aa7a');
        px(24, 7, 2, 6, OL); px(24, 8, 1, 4, '#b08a5a');
        px(5, 8, 14, 1, '#6b4a2a'); px(5, 11, 10, 1, '#6b4a2a');
      });
    } else if (look === 'villager') {
      // 꽃밭 울타리 (1.7×)
      for (let i = 0; i < 12; i++) { R(ctx, OX + 16 + i * 6, footY - 12, 2, 12, '#8a6a4a'); R(ctx, OX + 16 + i * 6, footY - 9, 6, 2, '#8a6a4a'); }
      R(ctx, OX + 20, footY - 14, 3, 3, '#ff8ab0'); R(ctx, OX + 32, footY - 14, 3, 3, '#ffd94a'); R(ctx, OX + 44, footY - 14, 3, 3, '#ff8ab0');
    } else if (look === 'snooze') {
      // 2026-12-29 라운드 14m: 의자·안내판 소품 제거 — 앉은 자세 그림에 걸상이 포함되고, 지팡이는 drawSnooze 가 직접 그린다
    }
  }

  /* ============================================================
   * 배경 · 지형 · 건물
   * ============================================================ */
  const THEMES = {
    town:   { sky: ['#8fd3f4', '#c2ebf9'], hill1: '#86d17e', hill2: '#63b366', grass: '#62cc52', grassHi: '#95e878', grassDark: '#3fa23a', dirt: '#9a6a3f', dirtDark: '#7a5230', pebble: '#c9961a' },
    meadow: { sky: ['#8fd3f4', '#c8eefb'], hill1: '#86d17e', hill2: '#63b366', grass: '#62cc52', grassHi: '#95e878', grassDark: '#3fa23a', dirt: '#9a6a3f', dirtDark: '#7a5230', pebble: '#b8864a' },
    swamp:  { sky: ['#7c9e8a', '#aec7a5'], hill1: '#628e69', hill2: '#4a7255', grass: '#6fa84e', grassHi: '#93c86a', grassDark: '#3f7a3a', dirt: '#5a5a3a', dirtDark: '#42422a', pebble: '#7a8a4a' },
    nest:   { sky: ['#3a1a2a', '#8a3a2a'], hill1: '#6a2a2a', hill2: '#4a1a20', grass: '#8a3a30', grassHi: '#b85840', grassDark: '#5a1f1a', dirt: '#3a2020', dirtDark: '#2a1414', pebble: '#c95a3a' },
    boss:   { sky: ['#14101f', '#2c1c3e'], hill1: '#241a34', hill2: '#1a1226', grass: '#3a2a4a', grassHi: '#5a4478', grassDark: '#221830', dirt: '#1a1424', dirtDark: '#120d18', pebble: '#6a5a9a' },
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
    // 14t: 덤불 1.3× (기존 16×8 → 20×11)
    R(ctx, x - 10, footY - 8, 20, 8, '#1c1a24'); R(ctx, x - 9, footY - 7, 18, 7, col);
    R(ctx, x - 6, footY - 11, 12, 4, '#1c1a24'); R(ctx, x - 5, footY - 10, 10, 4, col);
    R(ctx, x + 3, footY - 5, 6, 5, dark);
  }
  function drawFlower(ctx, x, footY, col) {
    // 14t: 바닥 꽃 1.4× (기존 3×7 → 4×10)
    R(ctx, x + 1, footY - 7, 2, 7, '#3fa23a');
    R(ctx, x + 1, footY - 10, 2, 1, col); R(ctx, x, footY - 9, 4, 2, col);
    R(ctx, x + 1, footY - 9, 2, 1, '#fff2a8');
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
    // 14t: 캐릭터 키(57px)·커진 소품에 맞춰 언덕을 아주 살짝 높인다 (뒷산 6px · 앞산 5px)
    for (let i = -1; i < 8; i++) {
      const bx = off + i * 110;
      R(ctx, bx, 112, 110, 46, th.hill2);
      R(ctx, bx + 20, 98, 70, 14, th.hill2);
      R(ctx, bx + 35, 90, 40, 8, th.hill2);
    }
    const off2 = -camX * 0.55;
    for (let i = -1; i < 8; i++) {
      const bx = off2 + i * 90 + 40;
      R(ctx, bx, 135, 90, 35, th.hill1);
      R(ctx, bx + 18, 123, 54, 12, th.hill1);
      R(ctx, bx + 30, 117, 30, 6, th.hill1);
    }
  }

  function drawGround(ctx, mapId, camX, mapW) {
    const th = THEMES[mapId];
    const cam = Math.round(camX);
    R(ctx, 0, GY, V.W, V.H - GY, th.dirt);
    // 흙 결 (은은한 수평 줄 + 타일 이음)
    for (let ty = GY + 12; ty < V.H; ty += 12) R(ctx, 0, ty, V.W, 1, th.dirtDark);
    // 잔디 층 (밝은 윗면 → 본색 → 그늘)
    R(ctx, 0, GY, V.W, 2, th.grassHi);
    R(ctx, 0, GY + 2, V.W, 3, th.grass);
    R(ctx, 0, GY + 5, V.W, 2, th.grassDark);
    // 잔디 삐죽 + 흙 디테일 (월드 타일 → 화면 좌표)
    const t0 = Math.floor(cam / 16) - 1, t1 = Math.floor((cam + V.W) / 16) + 1;
    for (let tx = t0; tx <= t1; tx++) {
      const sx = tx * 16 - cam;
      const h = hash(tx * 7.3);
      if (h > 0.42) R(ctx, sx + 3, GY - 2, 2, 2, th.grass);
      if (h > 0.78) R(ctx, sx + 9, GY - 3, 2, 3, th.grass);
      if (h > 0.62) R(ctx, sx + 12, GY - 1, 2, 1, th.grassHi);
      if (hash(tx * 3.1 + 1) > 0.5) R(ctx, sx + 2, GY + 12 + Math.floor(hash(tx) * 30), 3, 2, th.dirtDark);
      if (hash(tx * 5.7 + 2) > 0.6) R(ctx, sx + 9, GY + 18 + Math.floor(hash(tx + 4) * 26), 2, 2, th.pebble);
      if (hash(tx * 2.9 + 5) > 0.7) R(ctx, sx + 6, GY + 8, 2, 2, th.pebble);
      if (h > 0.9) R(ctx, sx + 14, GY + 22, 1, 3, th.dirtDark);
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

  /* 2026-12-29 라운드 14m: 마을 집 그리기(drawHouse)는 컴팩트 마을 개편으로 사용하지 않는다. */
  function drawTownDecor(ctx, camX, t, state) {
    ctx.save(); ctx.translate(-Math.round(camX), 0);
    /* 2026-12-29 라운드 14n: 초록샘 마을 폭 640px (40×16) — 여유 있는 비균일 배치
       — 집·대장간 건물·가판대·텐트·울타리·우물을 모두 제거하고, 동선을 막지 않는
         바닥 꽃·풀숲·작은 나무 표지판만 남긴다. 1-1 초원 포탈은 drawPortalGlow 가 그린다. */
    // 마을 입구 나무 이정표 (왼쪽 끝) — 14t: 16×24 → 24×38 (×1.6 · x 0..23: 스폰 44 의 플레이어 스프라이트와 겹치지 않음)
    R(ctx, 10, GY - 26, 5, 26, '#1c1a24'); R(ctx, 11, GY - 25, 3, 24, '#a8763f'); R(ctx, 11, GY - 25, 1, 24, '#c9961a');
    R(ctx, 0, GY - 38, 24, 14, '#1c1a24'); R(ctx, 1, GY - 37, 22, 12, '#c9961a'); R(ctx, 1, GY - 37, 22, 1, '#ffe08a');
    R(ctx, 1, GY - 26, 22, 1, '#8a6a10');
    R(ctx, 4, GY - 34, 16, 1, '#5c3b1a'); R(ctx, 4, GY - 30, 10, 1, '#5c3b1a'); R(ctx, 4, GY - 26, 13, 1, '#5c3b1a');
    // 바닥 꽃 (작게, NPC 뒤 레이어) — 640px 전체에 띄엄띄엄 · 14r: NB2 43px 스프라이트(반폭 21px)의 발밑·스폰 자리와 겹치지 않게 그 자리는 비운다
    const npcXs = [44, 118, 218, 336, 432, 562];
    const nearNpc = function (px) { return npcXs.some(function (nx) { return Math.abs(px - nx) <= 24; }); };
    const fcols = ['#ff8ab0', '#ffd94a', '#8ab0ff', '#ffffff'];
    for (let i = 0; i < 17; i++) {
      const fx = 32 + i * 36 + (i % 3) * 5 + 1;
      if (nearNpc(fx)) continue;
      drawFlower(ctx, fx, GY, fcols[i % 4]);
    }
    // 풀숲 포기
    for (let i = 0; i < 14; i++) {
      const gx = 24 + i * 44 + (i % 2) * 11;
      if (nearNpc(gx + 4)) continue;
      // 14t: 풀숲 포기 1.5× (기존 6×3 → 9×5)
      R(ctx, gx, GY - 5, 3, 5, '#3fa23a'); R(ctx, gx + 4, GY - 3, 3, 3, '#62cc52'); R(ctx, gx + 7, GY - 2, 2, 2, '#95e878');
    }
    // 포탈 옆 반짝임 (오른쪽 끝 1-1 초원 포탈 — 640px 맵 기준 601~607)
    const gl = Math.floor(t * 4) % 2;
    R(ctx, 600, GY - 24, 3, 3, gl ? '#fff2a8' : '#ffd23f'); R(ctx, 604, GY - 13, 2, 2, gl ? '#ffd23f' : '#fff2a8');
    ctx.restore();
  }

  function drawFieldDecor(ctx, mapId, camX, t, state) {
    ctx.save(); ctx.translate(-Math.round(camX), 0);
    if (mapId === 'meadow') {
      const trees = [70, 330, 500, 690, 880, 1060, 1140];
      trees.forEach(function (tx, i) {
        if (tx < camX - 50 || tx > camX + V.W + 50) return;
        drawTree(ctx, tx, GY, i % 2 ? 1.45 : 1.1, '#6b4226', '#5ecf4f', '#b9f28f', '#3fa23a');   // 14t: +20% (키 57px 캐릭터와 균형)
      });
      for (let i = 0; i < 18; i++) { const fx = i * 67; if (fx > camX - 10 && fx < camX + V.W + 10 && i % 3 === 0) drawFlower(ctx, fx, GY, ['#ff8ab0', '#ffd94a', '#ffffff'][i % 3]); }
      drawBush(ctx, 140, GY, '#4fb84a', '#2f8f33'); drawBush(ctx, 640, GY, '#4fb84a', '#2f8f33'); drawBush(ctx, 1020, GY, '#4fb84a', '#2f8f33');
    } else if (mapId === 'swamp') {
      const trees = [60, 300, 470, 700, 880, 1080];
      trees.forEach(function (tx, i) {
        if (tx < camX - 50 || tx > camX + V.W + 50) return;
        drawTree(ctx, tx, GY, 1.3, '#4a4030', '#4f8a5a', '#8ac27a', '#2f5a3a');   // 14t: 1.1 → 1.3
        R(ctx, tx - 6, GY - 14, 1, 10, '#8ac27a'); R(ctx, tx + 5, GY - 12, 1, 8, '#6aa34a');
      });
      for (let i = 0; i < 14; i++) { const rx = i * 86 + 30; if (rx > camX - 6 && rx < camX + V.W + 6) { R(ctx, rx, GY - 12, 1, 12, '#4f7a3a'); R(ctx, rx - 1, GY - 14, 3, 3, '#8a6a3a'); } }
      R(ctx, 240, GY - 2, 2, 2, '#ffd94a'); R(ctx, 620, GY - 2, 2, 2, '#ffd94a');
    } else if (mapId === 'nest') {
      [80, 300, 610, 980, 1120].forEach(function (rx, i) {
        if (rx < camX - 60 || rx > camX + V.W + 60) return;
        // 14t: 둥지 바위 1.2× (46 → 56)
        R(ctx, rx - 17, GY - 56, 34, 56, '#1c1a24'); R(ctx, rx - 15, GY - 54, 30, 54, '#5a2228');
        R(ctx, rx - 10, GY - 64, 20, 8, '#1c1a24'); R(ctx, rx - 8, GY - 62, 16, 8, '#5a2228');
        R(ctx, rx + 5, GY - 54, 7, 50, '#3f181e');
        R(ctx, rx - 10, GY - 48, 4, 14, '#8a3a30');
        if (i % 2 === 0) { R(ctx, rx - 2, GY - 68, 5, 4, '#ff8a3a'); R(ctx, rx - 1, GY - 70, 2, 3, '#ffd94a'); }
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

  /* 포탈 — 기둥 아치 + 출렁이는 빛 + 반짝임
     2026-12-29 라운드 14t: 캐릭터 키(57px)보다 확실히 크고 웅장한 32×80 아치로 확대 (기존 20×40 · CFG.WORLD_SCALE.portal)
      · 왼쪽 포탈은 x=0..32, 오른쪽 포탈은 mapW-32..mapW 에 그린다 (아치 입구 중앙 ≈ 16 / mapW-16)
      · 박스 좌표 bx(a, b, w, h, c): a=왼쪽(0..32) · b=위(0..80, 바닥은 GY) — 정수 픽셀 */
  const PORTAL = WS.portal;
  function drawPortalGlow(ctx, mapId, camX, t, mapW) {
    const pt = (global.SL.World.MAP_DATA[mapId].portals || []);
    pt.forEach(function (p) {
      const isL = p.side === 'left';
      const px0 = Math.round(isL ? 0 - camX : mapW - PORTAL.w - camX);
      if (px0 < -PORTAL.w - 8 || px0 > V.W + 8) return;
      const PW = PORTAL.w, PH = PORTAL.h;
      const bx = function (a, b, w, h, c) { R(ctx, px0 + a, GY - PH + b, w, h, c); };
      const glowCols = ['#b9a6ff', '#8a7ae0', '#6a5ac0', '#e8dcff'];
      const OLp = '#1c1a24';
      // 1) 포탈 안쪽 어둠 (기둥 사이 8..23 · 아치 아래 전체)
      bx(8, 12, 16, PH - 12, '#1e1830');
      // 2) 안쪽 빛기둥 — 가운데가 밝은 세로 띠
      bx(13, 10, 6, PH - 10, '#241c3c');
      bx(14, 10, 4, PH - 10, '#2a2148');
      bx(15, 10, 2, PH - 10, '#3a2f66');
      // 3) 출렁이는 빛 알갱이 — 아래→위로 떠오르며 반짝인다 (PH-26 = 54px 구간)
      for (let i = 0; i < 10; i++) {
        const ph = (t * 0.75 + i / 10) % 1;
        const yy = GY - 6 - ph * (PH - 26);
        const xx = px0 + 9 + ((i * 5 + Math.floor(t * 5)) % 13);
        R(ctx, xx, yy, 3, 4, glowCols[i % 4]);
      }
      // 4) 기둥 좌(0..7) · 우(24..31) — 높이 58 (b=22..80)
      bx(0, 22, 8, 58, OLp); bx(1, 23, 6, 56, '#6a5a9a'); bx(1, 23, 2, 56, '#8a7aba'); bx(5, 23, 2, 56, '#5a4a8a');
      bx(24, 22, 8, 58, OLp); bx(25, 23, 6, 56, '#6a5a9a'); bx(25, 23, 2, 56, '#8a7aba'); bx(29, 23, 2, 56, '#5a4a8a');
      //  기둥 돌 이음줄
      [36, 50, 64].forEach(function (yy) { bx(1, yy, 6, 1, '#4a3d78'); bx(25, yy, 6, 1, '#4a3d78'); });
      //  기둥 받침 (바닥) · 상단 캡 (아치와 맞물림)
      bx(0, 74, 8, 6, OLp); bx(1, 75, 6, 4, '#7a6aba'); bx(1, 75, 2, 4, '#8a7aba');
      bx(24, 74, 8, 6, OLp); bx(25, 75, 6, 4, '#7a6aba'); bx(25, 75, 2, 4, '#8a7aba');
      bx(0, 18, 8, 6, OLp); bx(1, 19, 6, 4, '#8a7aba'); bx(1, 19, 6, 1, '#a898e8');
      bx(24, 18, 8, 6, OLp); bx(25, 19, 6, 4, '#8a7aba'); bx(25, 19, 6, 1, '#a898e8');
      // 5) 상단 아치 — 반타원 링 (바깥 rx 15.5 · ry 18.5 / 안쪽 rx 8 · ry 11.5 · 중심 (16, 20))
      for (let y = 0; y <= 19; y++) {
        const dyO = (20 - y) / 18.5;
        if (dyO > 1) continue;
        const ow = Math.round(15.5 * Math.sqrt(1 - dyO * dyO));
        bx(16 - ow, y, ow * 2, 1, OLp);
        const dyI = (20 - y) / 11.5;
        if (dyI <= 1) {
          const iw = Math.round(8 * Math.sqrt(1 - dyI * dyI));
          const lw = (16 - iw) - (16 - ow + 1);
          if (lw > 0) {
            bx(16 - ow + 1, y, lw, 1, '#7a6aba');
            bx(16 - ow + 1, y, Math.max(1, Math.round(lw * 0.45)), 1, '#a898e8');
            bx(16 + iw + 1, y, lw, 1, '#6a5ac0');
          }
          if (iw > 0) bx(16 - iw, y + 1, iw * 2, 1, '#1e1830');   // 안쪽 입구 (한 줄 아래로 이어짐)
        } else {
          bx(16 - ow + 1, y, ow * 2 - 2, 1, '#7a6aba');
          bx(16 - ow + 1, y, Math.max(1, ow - 2), 1, '#a898e8');
        }
      }
      // 아치 정중앙 보석 (다이아몬드)
      bx(15, 2, 2, 1, '#e8dcff'); bx(14, 3, 4, 1, '#e8dcff'); bx(13, 4, 6, 3, '#e8dcff'); bx(14, 7, 4, 2, '#b9a6ff'); bx(15, 5, 2, 2, '#ffffff');
      // 6) 반짝임
      const fl = Math.floor(t * 5) % 2;
      for (let i = 0; i < 4; i++) {
        R(ctx, px0 + (isL ? 27 : 3) + (i % 2) * 3, GY - 20 - i * 13 - ((t * 14 + i * 5) % 12), 2, 2, fl ? '#fff2a8' : '#c8b8ff');
      }
    });
  }

  /* ============================================================
   * 아이템 아이콘 (UI용 16×16)
   * ============================================================ */
  function drawItemIcon(ctx, key, x, y, s) {
    s = s || 1;
    const px = function (a, b, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x + a * s, y + b * s, w * s, h * s); };
    const OL = '#2a2030';
    if (key === 'potion') {
      px(6, 0, 4, 2, OL); px(7, 0, 2, 2, '#c9961a');
      px(5, 2, 6, 2, OL); px(6, 2, 4, 2, '#cfe4ee');
      px(4, 4, 8, 2, OL); px(3, 6, 10, 9, OL); px(4, 7, 8, 7, '#e8f4f8'); px(3, 14, 10, 1, OL);
      px(4, 9, 8, 5, '#ff5a5a'); px(4, 9, 8, 1, '#ff8a8a'); px(5, 10, 2, 3, '#ffd0c8'); px(10, 11, 2, 3, '#d83a3a');
      px(6, 6, 4, 2, '#bfe6f8');
    } else if (key === 'stick') {
      // 2026-12-29 라운드 13b: 평범한 갈색 나무 막대기 — drawWeapon과 같은 STICK_ART 팔레트·굵기(drawStickLine)를 공유
      drawStickLine(ctx, x + STICK_ART.iconFrom[0] * s, y + STICK_ART.iconFrom[1] * s, x + STICK_ART.iconTo[0] * s, y + STICK_ART.iconTo[1] * s, s);
    } else if (key.indexOf('shiny_') === 0) {
      const c = CFG.ITEMS[key];
      // 반짝이는 점액 방울 (둥글 계단형 + 별빛)
      px(5, 1, 6, 1, OL); px(4, 2, 8, 2, OL); px(3, 4, 10, 9, OL); px(4, 13, 8, 1, OL);
      px(5, 2, 6, 2, c.color); px(4, 4, 8, 8, c.color); px(5, 12, 6, 1, c.dark);
      px(5, 3, 3, 2, '#ffffff'); px(4, 5, 2, 2, '#ffffff');
      px(10, 9, 2, 3, c.dark); px(8, 11, 3, 1, c.dark);
      px(1, 2, 2, 2, '#fff2a8'); px(13, 1, 2, 2, '#fff2a8'); px(12, 12, 2, 2, '#fff2a8'); px(2, 11, 1, 1, '#fff2a8');
      px(1, 6, 1, 1, '#fff2a8'); px(14, 7, 1, 1, '#fff2a8');
    } else if (key.indexOf('slime_') === 0) {
      const c = CFG.ITEMS[key];
      // 통통한 점액 방울
      px(5, 3, 6, 1, OL); px(4, 4, 8, 2, OL); px(3, 6, 10, 8, OL); px(4, 14, 8, 1, OL);
      px(5, 4, 6, 2, c.color); px(4, 6, 8, 7, c.color); px(5, 13, 6, 1, c.dark);
      px(5, 5, 3, 2, '#ffffff'); px(4, 7, 2, 2, '#ffffff'); px(10, 10, 2, 3, c.dark); px(7, 12, 4, 1, c.dark);
      px(6, 8, 2, 3, '#ffffff'); px(9, 8, 2, 3, '#ffffff'); px(7, 9, 1, 2, '#2a2030'); px(10, 9, 1, 2, '#2a2030');
    } else if (key.indexOf('stone_') === 0 || CFG.STONES[key]) {
      const cols = { common: '#aeb8c4', uncommon: '#86dc92', rare: '#66b2ff', epic: '#c888ff', legend: '#ffd23f' };
      const c = cols[key] || '#aeb8c4';
      // 다이아몬드 강화석
      px(6, 1, 4, 2, OL); px(4, 3, 8, 2, OL); px(2, 5, 12, 5, OL); px(4, 10, 8, 3, OL); px(6, 13, 4, 1, OL);
      px(6, 2, 4, 2, c); px(4, 4, 8, 2, c); px(3, 6, 10, 4, c); px(5, 10, 6, 2, c); px(7, 12, 2, 1, c);
      px(6, 3, 2, 2, '#ffffff'); px(4, 6, 2, 2, '#ffffff'); px(9, 8, 3, 2, '#2a2030'); px(8, 4, 1, 6, '#ffffff');
      px(11, 6, 1, 3, 'rgba(255,255,255,0.35)');
    } else if (key === 'protectTicket' || key === 'protect' || key.indexOf('protect_') === 0) {
      // 무기 파괴 방지권 (12.28: 단일 아이템) — 방패 + 황금 테두리
      const pk = (key === 'protect' || key === 'protectTicket') ? 'protect_1' : key;
      const pc = {
        protect_1: { main: '#9fb6c8', dark: '#6f879a', hi: '#e4eef6' },
        protect_2: { main: '#6fd45a', dark: '#3fa23a', hi: '#c4f6b8' },
        protect_3: { main: '#4f9fe8', dark: '#2f6fc0', hi: '#9fd4ff' },
        protect_4: { main: '#b06cf0', dark: '#7a3fc0', hi: '#dcc0ff' },
        protect_5: { main: '#ffb02e', dark: '#c97a10', hi: '#fff2a8' },
      }[pk] || { main: '#9fb6c8', dark: '#6f879a', hi: '#e4eef6' };
      px(6, 1, 4, 1, OL); px(4, 2, 8, 1, OL);
      px(2, 3, 12, 2, OL); px(2, 5, 12, 6, OL); px(3, 11, 10, 2, OL); px(5, 13, 6, 2, OL); px(7, 15, 2, 1, OL);
      px(4, 4, 8, 1, '#ffd23f'); px(3, 5, 10, 4, '#ffd23f');
      px(4, 9, 8, 2, '#ffd23f'); px(5, 11, 6, 2, '#ffd23f'); px(6, 13, 4, 1, '#ffd23f');
      px(4, 5, 8, 4, pc.main); px(5, 9, 6, 2, pc.dark); px(6, 11, 4, 2, pc.dark);
      px(4, 5, 2, 2, pc.hi); px(5, 6, 1, 1, '#ffffff');
      px(7, 5, 2, 2, '#ffffff'); px(6, 7, 4, 1, '#ffffff'); px(7, 8, 2, 2, '#fff2a8'); px(7, 9, 2, 2, '#fff2a8');
      // 등급 별 개수만큼 아래쪽에 작은 점 표시 (단일 방지권은 별 없음)
      const pn = (CFG.PROTECT && CFG.PROTECT.starsOf) ? CFG.PROTECT.starsOf(pk) : (key === 'protectTicket' || key === 'protect' ? 0 : 1);
      const total = pn;
      for (let i = 0; i < total; i++) {
        const sx = 7 - Math.floor((total - 1) / 2) + i;
        px(sx, 12, 1, 1, '#ffffff');
      }
    } else if (key === 'gift') {
      px(2, 5, 12, 2, OL); px(2, 7, 12, 8, OL); px(3, 6, 10, 6, '#c94f3d'); px(3, 8, 10, 5, '#c94f3d');
      px(7, 8, 2, 5, '#ffd23f'); px(3, 7, 10, 1, '#e8715c'); px(6, 3, 4, 3, OL); px(7, 4, 2, 2, '#ffd23f');
    } else if (key === 'capsule_potion') {
      // 캡슐형 HP 물약 (빨간 위·흰 아래 반반 캡슐)
      px(5, 2, 6, 12, OL); px(4, 4, 8, 8, OL); px(5, 1, 6, 2, OL);
      px(6, 3, 4, 1, '#ff8a8a'); px(6, 4, 4, 4, '#ff5a5a'); px(6, 8, 4, 4, '#ffffff'); px(6, 12, 4, 1, '#d8e4ee');
      px(7, 4, 2, 2, '#ffd0c8'); px(7, 9, 2, 2, '#d8ecf8');
    } else if (key === 'return_scroll') {
      // 마을 귀환서 (두루마리 + 초록 마을 문양)
      px(3, 2, 10, 2, OL); px(2, 4, 12, 9, OL); px(3, 13, 10, 2, OL);
      px(4, 3, 8, 1, '#e8d8a8'); px(3, 5, 10, 7, '#fff2c8'); px(4, 12, 8, 1, '#d8c08a');
      px(4, 2, 2, 1, '#8a5a2a'); px(10, 14, 2, 1, '#8a5a2a');
      px(6, 6, 4, 4, '#3fa23a'); px(7, 7, 2, 2, '#9cff7a'); px(5, 8, 1, 2, '#6fd45a'); px(10, 8, 1, 2, '#6fd45a');
    } else if (key === 'speed_potion') {
      // 신속 물약 (노란 약병 + 번개)
      px(6, 0, 4, 2, OL); px(7, 0, 2, 2, '#c9961a');
      px(5, 2, 6, 2, OL); px(4, 4, 8, 2, OL); px(3, 6, 10, 9, OL); px(4, 7, 8, 7, '#fff6c8');
      px(4, 9, 8, 5, '#ffd23f'); px(5, 10, 5, 1, '#fff2a8'); px(7, 8, 2, 4, '#ffffff'); px(5, 11, 2, 2, '#fff2a8'); px(9, 12, 2, 2, '#c9961a');
    } else if (key === 'helmet') {
      // 안전모 (노란 머리 보호구)
      px(4, 2, 8, 2, OL); px(2, 4, 12, 2, OL); px(1, 6, 14, 5, OL); px(3, 11, 10, 2, OL);
      px(5, 3, 6, 1, '#ffe066'); px(3, 5, 10, 2, '#ffd23f'); px(2, 7, 12, 3, '#e5b832'); px(4, 11, 8, 1, '#b98a12');
      px(7, 4, 2, 6, '#fff2a8'); px(5, 6, 6, 1, '#c9961a');
    } else if (key === 'vest') {
      // 안전제일 조끼 (주황 조끼 + 반사띠)
      px(4, 1, 8, 2, OL); px(2, 3, 12, 3, OL); px(1, 6, 14, 8, OL); px(3, 14, 10, 1, OL);
      px(5, 2, 6, 1, '#ffb04a'); px(3, 4, 10, 2, '#ff9a2e'); px(2, 6, 12, 7, '#f07a1a'); px(4, 13, 8, 1, '#c05a10');
      px(7, 2, 2, 12, '#ffe066'); px(2, 7, 12, 1, '#ffe066'); px(2, 11, 12, 1, '#ffe066'); px(5, 5, 2, 2, '#fff2a8');
    } else if (key === 'pants') {
      // 작업복 바지 (남색 바지)
      px(4, 1, 8, 2, OL); px(3, 3, 10, 4, OL); px(3, 7, 4, 7, OL); px(9, 7, 4, 7, OL);
      px(4, 2, 8, 2, '#5a7ab0'); px(4, 4, 8, 2, '#3f5a8a'); px(4, 7, 2, 6, '#34496e'); px(10, 7, 2, 6, '#34496e');
      px(4, 4, 8, 1, '#c9961a'); px(7, 5, 2, 1, '#a87a1a'); px(4, 12, 2, 1, '#2a3a5a'); px(10, 12, 2, 1, '#2a3a5a');
    } else if (key === 'sneakers') {
      // 낡은 운동화 (흰 신발 + 빨간 스트라이프)
      px(3, 4, 7, 3, OL); px(2, 7, 12, 5, OL); px(3, 12, 10, 1, OL);
      px(4, 5, 5, 2, '#f0f0f0'); px(3, 8, 10, 3, '#e8e8e8'); px(3, 11, 10, 1, '#b8b8b8');
      px(5, 8, 6, 1, '#e2503c'); px(9, 9, 3, 1, '#e2503c'); px(4, 6, 2, 1, '#d0d0d0'); px(3, 11, 10, 1, '#9a9a9a');
    }
  }

  /* 스킬 슬롯 아이콘 (16×16) — 평타 / 무기 스킬 */
  function drawSkillIcon(ctx, kind) {
    const px = function (a, b, w, h, c) { ctx.fillStyle = c; ctx.fillRect(a, b, w, h); };
    const OL = '#2a2030';
    if (kind === 'attack') {
      // 대각선 막대기 + 흰 베기 호
      for (let i = 0; i < 9; i++) { px(2 + i, 12 - i, 3, 3, OL); }
      for (let i = 0; i < 9; i++) { px(3 + i, 12 - i, 1, 1, i >= 6 ? '#ffe58a' : '#d69a55'); }
      for (let i = 0; i < 9; i++) { px(6 + i, 10 - i, 2, 2, '#fff2a8'); }
      px(11, 1, 2, 2, '#ffffff'); px(13, 3, 1, 1, '#cdeeff'); px(5, 13, 2, 2, '#cdeeff');
      px(12, 6, 2, 2, '#ffffff'); px(9, 12, 2, 2, '#cdeeff');
    } else {
      // 황금 별폭발 + 초승달
      px(7, 0, 2, 5, '#fff2a8'); px(7, 11, 2, 5, '#fff2a8');
      px(0, 7, 5, 2, '#fff2a8'); px(11, 7, 5, 2, '#fff2a8');
      px(2, 2, 3, 3, '#ffd94a'); px(11, 2, 3, 3, '#ffd94a'); px(2, 11, 3, 3, '#ffd94a'); px(11, 11, 3, 3, '#ffd94a');
      px(5, 4, 6, 8, OL); px(4, 6, 8, 4, OL);
      px(6, 5, 4, 6, '#ffe066'); px(5, 7, 6, 2, '#ffe066');
      px(6, 6, 2, 2, '#ffffff'); px(9, 9, 2, 2, '#ff9a3c');
    }
  }

  /* UI용 정사각형 픽셀 아이콘 (16×16) — 12.28 업데이트: 검(무기 강화) · 흉갑(방어구 강화) · 교환 · 분해 · 합성 */
  function drawUiIcon(ctx, kind) {
    const px = function (a, b, w, h, c) { ctx.fillStyle = c; ctx.fillRect(a, b, w, h); };
    const OL = '#2a2030';
    if (kind === 'sword') {
      // 대각선으로 놓인 검 (칼날 · 가드 · 손잡이)
      for (let i = 0; i < 9; i++) { px(3 + i, 12 - i, 3, 3, OL); }
      for (let i = 0; i < 9; i++) { px(4 + i, 12 - i, 1, 1, i >= 6 ? '#e8f4ff' : '#c8d4e0'); }
      px(11, 2, 3, 2, '#ffffff'); px(12, 1, 2, 2, '#e8f4ff');
      px(2, 9, 3, 3, '#c9961a'); px(3, 8, 3, 3, '#ffd94a'); px(5, 6, 2, 2, '#ffd94a');
      px(1, 13, 3, 3, '#8a5a2a'); px(2, 12, 3, 3, '#a86a34');
      px(0, 14, 2, 2, '#ffd94a');
    } else if (kind === 'armor') {
      // 흉갑 (가슴받이 + 어깨 견갑)
      px(5, 1, 6, 2, OL); px(3, 3, 10, 2, OL); px(1, 4, 4, 4, OL); px(11, 4, 4, 4, OL);
      px(2, 8, 12, 5, OL); px(4, 13, 8, 2, OL);
      px(5, 2, 6, 1, '#b0bccc'); px(4, 4, 8, 2, '#9fb0c4'); px(2, 5, 3, 3, '#7f93aa'); px(11, 5, 3, 3, '#7f93aa');
      px(3, 8, 10, 4, '#8fa3ba'); px(5, 12, 6, 2, '#6f8399');
      px(7, 4, 2, 7, '#d8e4ee'); px(4, 6, 8, 1, '#c8d4e0'); px(6, 2, 1, 12, '#c8d4e0');
      px(8, 2, 1, 12, '#c8d4e0'); px(7, 9, 2, 2, '#ffd94a');
    } else if (kind === 'exchange') {
      // 순환 교환 화살표 2개
      px(3, 3, 8, 2, OL); px(9, 1, 3, 2, OL); px(11, 3, 2, 3, OL); px(12, 5, 2, 3, OL);
      px(4, 4, 6, 1, '#7ee36b'); px(6, 2, 4, 1, '#9cff7a'); px(11, 4, 1, 3, '#7ee36b');
      px(5, 11, 8, 2, OL); px(4, 13, 3, 2, OL); px(3, 10, 2, 3, OL); px(2, 8, 2, 3, OL);
      px(5, 12, 6, 1, '#ffd94a'); px(6, 13, 4, 1, '#ffe58a'); px(4, 9, 1, 3, '#ffd94a');
    } else if (kind === 'synth') {
      // 작은 강화석 3개가 하나로 합쳐지는 모습 (오른쪽 위에 +)
      px(1, 9, 5, 5, OL); px(2, 10, 3, 3, '#aeb8c4'); px(2, 10, 2, 1, '#ffffff');
      px(6, 10, 4, 4, OL); px(7, 11, 2, 2, '#86dc92');
      px(1, 4, 4, 4, OL); px(2, 5, 2, 2, '#66b2ff');
      px(10, 7, 3, 3, OL); px(11, 8, 1, 1, '#ffd23f'); px(9, 8, 1, 8, OL); px(13, 8, 1, 8, OL); px(10, 11, 3, 2, '#ffd23f'); px(10, 12, 3, 1, '#ffd23f');
      px(10, 2, 4, 4, OL); px(10, 3, 4, 2, '#ffd94a'); px(11, 2, 2, 4, '#ffd94a'); px(12, 3, 1, 2, '#fff2a8');
    } else if (kind === 'decomp') {
      // 큰 강화석 1개가 둘로 나뉘어 떨어지는 모습
      px(5, 2, 6, 6, OL); px(6, 3, 4, 4, '#c888ff'); px(6, 3, 2, 2, '#ffffff'); px(9, 6, 1, 2, '#7a3fc0');
      px(1, 10, 5, 5, OL); px(2, 11, 3, 3, '#86dc92'); px(2, 11, 2, 1, '#ffffff');
      px(10, 10, 5, 5, OL); px(11, 11, 3, 3, '#66b2ff'); px(11, 11, 2, 1, '#ffffff');
      px(7, 8, 2, 1, '#ffd94a'); px(6, 9, 1, 1, '#ffd94a'); px(9, 9, 1, 1, '#ffd94a');
    }
  }

  global.SL.Art = {
    R, drawSlime, drawShard, drawKing, drawKingFinal, drawShockFx, drawShockMark, drawBossCutscene, drawPlayer, drawNpc, drawNpcProps, drawSnooze,
    drawSky, drawHills, drawGround, drawTownDecor, drawFieldDecor, drawPortalGlow,
    drawItemIcon, drawUiIcon, drawTree, drawBush, drawFlower, THEMES, hash, SLIME_COLORS,
    heroPalette, drawChibi, ATT_ANIM, SKL_ANIM, drawSkillIcon, STICK_ART, drawStickLine,
    NB2, drawNb2, drawNb2Armor, drawSnoozeZzz,
  };
})(window);
