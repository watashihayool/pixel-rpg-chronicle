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

  /* 2026-12-29 라운드 14t: 월드 비율 스케일 상수 (CFG.WORLD_SCALE) — 라운드 15 에서 픽셀 블록 확대는 폐기하고
   * 모든 몬스터·소품·포탈을 최종 크기에서 1px 단위로 직접 그린다. 좌표·히트박스 비율(WS)만 그대로 쓴다. */
  const WS = CFG.WORLD_SCALE;

  /* ============================================================
   * 2026-12-31 라운드 15: 몬스터 — NB2 캐릭터(43×57)와 같은 픽셀 밀도·따뜻한 외곽선의 고급 픽셀 아트
   *  · 픽셀 블록 확대 폐기 — 최종 크기에서 1px 단위로 직접 그린다
   *  · 히트박스(SIZES)·HP바·투사체 판정은 그대로 두고 그림만 풍부하게 (젤리 광택·기포·표정·명암)
   * ============================================================ */
  const SLIME_COLORS = {
    green:  { base: '#5ecf4f', dark: '#2f8f33', hi: '#b9f28f', eye: '#1c1a24', cheek: '#ffb3c1' },
    yellow: { base: '#ffd23f', dark: '#c9961a', hi: '#fff2a8', eye: '#1c1a24', cheek: '#ffb37a' },
    red:    { base: '#e2503c', dark: '#9d2b22', hi: '#ff9a80', eye: '#1c1a24', cheek: '#ffd0c0' },
    black:  { base: '#2d2b40', dark: '#15141f', hi: '#7a68c8', eye: '#ff5a5a', cheek: '#5a4a8a' },
    blackY: { base: '#3a3350', dark: '#1b1729', hi: '#b39cff', eye: '#ff5a5a', cheek: '#6a5aa0' },
    blackR: { base: '#3d2738', dark: '#1c1119', hi: '#c78ac8', eye: '#ff5a5a', cheek: '#8a5a7a' },
  };
  /* 라운드 15 팔레트 — 외곽선(out) 부터 심광(spec)까지 7~8단 램프 */
  const SLIME_ART = {
    green:  { out: '#24160f', deep: '#23702e', dark: '#2f8f33', base: '#48b83f', body: '#5ecf4f', light: '#8ae668', hi: '#c6ff98', spec: '#f6ffee', eye: '#1f1a26', cheek: '#ff9fb4', inner: '#3aa53c', innerHi: '#86e672', red: false, dark_theme: false },
    yellow: { out: '#2a1b0c', deep: '#8f5f0e', dark: '#c08a16', base: '#e8b224', body: '#ffd23f', light: '#ffe873', hi: '#fff8b8', spec: '#fffde8', eye: '#241a12', cheek: '#ffb37a', inner: '#d99a1a', innerHi: '#fff0a0', red: false, dark_theme: false },
    red:    { out: '#2a120e', deep: '#641810', dark: '#8f2319', base: '#c8392a', body: '#e2503c', light: '#ff7a5c', hi: '#ffb090', spec: '#ffe6d8', eye: '#241012', cheek: '#ffb0a0', inner: '#a83226', innerHi: '#ff9a80', red: true, dark_theme: false },
    black:  { out: '#0d0a17', deep: '#100e1a', dark: '#1a1828', base: '#262340', body: '#33304e', light: '#4e4878', hi: '#8a7ae0', spec: '#d8ccff', eye: '#ff4a4a', cheek: '#5a4a8a', inner: '#191630', innerHi: '#7a68c8', red: false, dark_theme: true },
    blackY: { out: '#0d0a17', deep: '#100e1a', dark: '#1c1630', base: '#2a2448', body: '#3a3356', light: '#5a4e94', hi: '#b39cff', spec: '#e8dcff', eye: '#ff4a4a', cheek: '#6a5aa0', inner: '#181430', innerHi: '#8a74e0', red: false, dark_theme: true },
    blackR: { out: '#0d0a17', deep: '#1a0e18', dark: '#2a1626', base: '#42284a', body: '#553560', light: '#8a5a98', hi: '#e2b0e8', spec: '#f8ecfc', eye: '#ff4a4a', cheek: '#a86a98', inner: '#221224', innerHi: '#b878c0', red: true, dark_theme: true },
  };

  function drawPixelDisc(ctx, cx, cy, r, col) {
    cx = Math.round(cx); cy = Math.round(cy);
    for (let dy = -r; dy <= r; dy++) {
      const hw = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
      R(ctx, cx - hw, cy + dy, hw * 2 + 1, 1, col);
    }
  }
  function drawStar4(ctx, sx, sy, col, out) {
    sx = Math.round(sx); sy = Math.round(sy);
    if (out) { R(ctx, sx - 1, sy - 4, 3, 9, out); R(ctx, sx - 4, sy - 1, 9, 3, out); }
    R(ctx, sx - 1, sy - 3, 3, 7, col); R(ctx, sx - 3, sy - 1, 7, 3, col);
    R(ctx, sx - 1, sy - 1, 3, 3, '#ffffff');
  }
  function drawPixelRing(ctx, cx, cy, r, th, col) {
    if (r <= 0) return;
    cx = Math.round(cx); cy = Math.round(cy);
    for (let dy = -r; dy <= r; dy++) {
      const hw = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
      const inner = r - th;
      const hwi = inner > 0 ? Math.floor(Math.sqrt(Math.max(0, inner * inner - dy * dy))) : -1;
      if (hwi < 0) R(ctx, cx - hw, cy + dy, hw * 2 + 1, 1, col);
      else { R(ctx, cx - hw, cy + dy, hw - hwi, 1, col); R(ctx, cx + hwi + 1, cy + dy, hw - hwi, 1, col); }
    }
  }

  /* 컷신·3페이즈 등에서 쓰는 범용 젤리 블롭 (c.base / c.dark / c.hi 3톤) */
  const BLOB_FRAC = [0.38, 0.62, 0.8, 0.92, 0.98, 1, 1, 1, 1, 1, 0.96, 0.86];
  function blobRowFrac(i, h) { return BLOB_FRAC[Math.min(BLOB_FRAC.length - 1, Math.floor((i / h) * BLOB_FRAC.length))]; }
  function drawBlob(ctx, cx, footY, w, h, c) {
    cx = Math.round(cx); footY = Math.round(footY);
    const body = hexRgb(c.base), dk = hexRgb(c.dark), hi = hexRgb(c.hi || c.base);
    const light = rgbOf(mixRgb(body, hi, 0.45));
    for (let i = 0; i <= h; i++) {
      const f = blobRowFrac(Math.min(i, h - 1), h);
      const rw = Math.round((w + 2) * f);
      R(ctx, cx - Math.floor(rw / 2), footY - h - 1 + i, rw, 1, c.dark);
    }
    for (let i = 0; i < h; i++) {
      const f = blobRowFrac(i, h), rw = Math.round(w * f), x = cx - Math.floor(rw / 2), y = footY - h + i;
      const k = i / h;
      R(ctx, x, y, rw, 1, k < 0.22 ? light : (k < 0.62 ? c.base : (k < 0.86 ? c.base : c.dark)));
      if (k >= 0.3) R(ctx, x + Math.max(1, rw - Math.max(1, Math.round(rw * 0.16))), y, Math.max(1, Math.round(rw * 0.16)), 1, c.dark);
      if (k >= 0.86) R(ctx, x, y, rw, 1, c.dark);
    }
    R(ctx, cx - Math.floor(w * 0.26), footY - h + 2, Math.max(2, Math.round(w * 0.12)), 2, c.hi);
    R(ctx, cx - Math.floor(w * 0.32), footY - h + 4, 2, 1, c.hi);
  }

  /* ---------- 슬라임 표정 (그린·옐로우·블랙 계열) ---------- */
  function drawSlimeFace(ctx, cx, top, w, h, pal, o) {
    const facing = o.facing >= 0 ? 1 : -1;
    const eyeW = o.eyeW || 4, eyeH = o.eyeH || 4;
    const gap = o.gap != null ? o.gap : Math.round(w * 0.205);
    const exL = cx - gap - Math.floor(eyeW / 2), exR = cx + gap - Math.floor(eyeW / 2);
    const ey = top + Math.round(h * 0.36);
    const blink = o.blink, hit = o.hit, angry = o.angry, open = o.open;
    if (hit) {
      // 피격 찡그림 — > < 모양 눈
      const col = pal.out;
      for (let k = 0; k < 3; k++) {
        R(ctx, exL + k, ey + 1 + k, 1, 1, col); R(ctx, exL + 2 - k, ey + 1 + k, 1, 1, col);
        R(ctx, exR + k, ey + 1 + k, 1, 1, col); R(ctx, exR + 2 - k, ey + 1 + k, 1, 1, col);
        R(ctx, exL + k, ey + 1 + k, 1, 1, col); R(ctx, exR + k, ey + 1 + k, 1, 1, col);
      }
      R(ctx, cx - 2, ey + eyeH + 1, 5, 1, col); R(ctx, cx - 3, ey + eyeH, 1, 1, col); R(ctx, cx + 3, ey + eyeH, 1, 1, col);
      return;
    }
    if (blink) {
      R(ctx, exL - 1, ey + 2, eyeW + 1, 1, pal.out); R(ctx, exR, ey + 2, eyeW + 1, 1, pal.out);
    } else {
      // 흰자 (모서리 1px 둥글게) + 그림자 줄
      [exL, exR].forEach(function (ex, ei) {
        R(ctx, ex, ey + 1, eyeW, eyeH - 1, '#ffffff');
        R(ctx, ex + 1, ey, eyeW - 2, eyeH, '#ffffff');
        R(ctx, ex, ey + eyeH - 1, eyeW, 1, '#cfd6e2');
        if (pal.dark_theme) {
          // 검은 슬라임 — 붉게 빛나는 눈동자 + 안광
          const px = ex + (facing > 0 ? 2 : 0) + (ei === 0 ? 0 : 0);
          R(ctx, px, ey + 1, 2, 3, pal.eye); R(ctx, px, ey + 1, 1, 1, '#ffd0c8');
        } else {
          const px = ex + (facing > 0 ? eyeW - 3 : 1);
          R(ctx, px, ey + 1, 2, 3, pal.eye); R(ctx, px, ey + 1, 1, 1, '#ffffff');
        }
      });
    }
    if (angry) {
      // 화난 눈썹 — 안쪽으로 내려꽂는 사선 (2px 두께)
      R(ctx, exL - 1, ey - 3, eyeW + 1, 1, pal.out); R(ctx, exL, ey - 2, eyeW, 1, pal.out);
      R(ctx, exR - 1, ey - 2, eyeW, 1, pal.out); R(ctx, exR - 1, ey - 3, eyeW, 1, pal.out);
    }
    // 볼터치
    R(ctx, exL - 2, ey + eyeH, 2, 1, pal.cheek); R(ctx, exR + eyeW + 1, ey + eyeH, 2, 1, pal.cheek);
    // 입
    const my = top + Math.round(h * 0.72);
    if (open) {
      R(ctx, cx - 2, my - 1, 4, 3, pal.out); R(ctx, cx - 1, my, 2, 1, '#d8506a');
      R(ctx, cx - 2, my - 1, 1, 1, '#ffffff'); R(ctx, cx + 1, my - 1, 1, 1, '#ffffff');
    } else if (angry) {
      R(ctx, cx - 2, my, 4, 1, pal.out); R(ctx, cx - 3, my - 1, 1, 1, pal.out); R(ctx, cx + 2, my - 1, 1, 1, pal.out);
    } else {
      // 미소 — 끝이 살짝 올라간 4px 입
      R(ctx, cx - 1, my + 1, 2, 1, pal.out); R(ctx, cx - 2, my, 1, 1, pal.out); R(ctx, cx + 1, my, 1, 1, pal.out);
    }
  }

  /* ---------- 둥근 슬라임 (그린·옐로우·블랙 그린·블랙 옐로우) ---------- */
  function blobHalfAt(w, h, i) {
    const t = (i + 0.5) / Math.max(1, h);
    let f;
    if (t < 0.8) f = Math.sqrt(Math.max(0, 1 - Math.pow(1 - t / 0.8, 2)));
    else { const q = (t - 0.8) / 0.2; f = 1 - 0.26 * q * q; }
    return Math.max(1, Math.round((w / 2) * f));
  }
  function drawBlobSlime(ctx, type, x, footY, jy, facing, t, hitFlash, state, stateT, burn) {
    const pkey = type === 'b_green' ? 'black' : (type === 'b_yellow' ? 'blackY' : type);
    const pal = SLIME_ART[pkey] || SLIME_ART.green;
    const big = type === 'b_green' || type === 'b_yellow';
    let w = big ? 30 : 26, h = big ? 23 : 19;
    if (hitFlash > 0.07) { w += 2; h -= 2; }
    // 통통 튀는 연출 (squash & stretch)
    let bob = Math.round(Math.sin(t * 3.6 + x * 0.06) * 1.1);
    if (jy < 0) { w -= 2; h += 3; bob = 0; }
    if (state === 'windup') { const sq = Math.min(3, Math.floor((0.5 - stateT) * 8)); w += sq; h -= Math.min(2, Math.max(0, sq)); bob = 0; }
    if (state === 'compress') { w += 4; h -= 3; bob = 0; }
    if (state === 'shock') { w += 2; h -= 2; bob = 0; }
    if (hitFlash > 0) x = x + (Math.floor(hitFlash * 90) % 2 ? 1 : -1);
    const cxR = Math.round(x), fy = Math.round(footY + jy) + (jy >= 0 ? bob : 0);
    const top = fy - h;
    // 그림자 (점프 높이에 따라 작아진다)
    const shf = Math.max(0.45, 1 - Math.max(0, -jy) / 60);
    ellPx(ctx, cxR, Math.round(footY) + 1, Math.round(w * 0.52 * shf), Math.max(1, Math.round(2 * shf)), 'rgba(12,20,14,0.28)');
    // 실루엣 외곽선 (1px)
    for (let i = 0; i < h; i++) {
      const hw = blobHalfAt(w, h, i);
      R(ctx, cxR - hw - 1, top + i - 1, hw * 2 + 3, 1, pal.out);
    }
    R(ctx, cxR - 2, top - 2, 5, 1, pal.out);
    // 본체 — 세로 밴드 명암 + 오른쪽 그늘 + 왼쪽 림라이트
    for (let i = 0; i < h; i++) {
      const hw = blobHalfAt(w, h, i), ty = i / h;
      const x0 = cxR - hw, rw = hw * 2;
      const band = ty < 0.1 ? pal.light : ty < 0.24 ? pal.body : ty < 0.66 ? pal.base : ty < 0.86 ? pal.dark : pal.deep;
      R(ctx, x0, top + i, rw, 1, band);
      if (ty > 0.2) {
        const sw = Math.max(1, Math.round(rw * 0.2));
        R(ctx, x0 + rw - sw, top + i, sw, 1, ty < 0.66 ? pal.dark : pal.deep);
      }
      if (ty > 0.1 && ty < 0.8 && hw > 4) R(ctx, x0 + 1, top + i, 1, 1, ty < 0.3 ? pal.hi : pal.light);
      // 반투명 젤리 — 아래쪽에 위에서 스며든 빛 띠
      if (ty > 0.78 && ty < 0.95) {
        const gl = Math.max(2, Math.round(rw * 0.34));
        R(ctx, cxR - Math.floor(gl / 2), top + i, gl, 1, pal.innerHi);
      }
    }
    // 내부 기포 (2~3개)
    const bub = [[-w * 0.18, h * 0.56, big ? 3 : 2], [w * 0.12, h * 0.7, big ? 2 : 1.5], [w * 0.2, h * 0.46, 2]];
    bub.forEach(function (b, i) {
      if (i === 2 && !big) return;
      discPx(ctx, cxR + b[0], top + b[1], b[2], pal.inner);
      R(ctx, cxR + b[0] - 1, top + b[1] - 1, 1, 1, pal.innerHi);
    });
    // 젤리 광택 (작은 타원 하이라이트 + 점 — 얼굴과 겹치지 않게 위쪽 모서리에)
    const sw = Math.max(2, Math.round(w * 0.19)), shh = Math.max(1, Math.round(h * 0.1));
    ellPx(ctx, cxR - Math.round(w * 0.2), top + Math.round(h * 0.14), sw, shh, pal.hi);
    ellPx(ctx, cxR - Math.round(w * 0.23), top + Math.round(h * 0.11), Math.max(1, sw - 2), Math.max(1, shh - 1), pal.spec);
    R(ctx, cxR + Math.round(w * 0.22), top + Math.round(h * 0.3), 2, 3, pal.light);
    R(ctx, cxR + Math.round(w * 0.24), top + Math.round(h * 0.26), 1, 1, pal.hi);
    // 옐로우 가시 (황금 가시 3개 — 위쪽을 뾰족하게)
    if (type === 'yellow' || type === 'b_yellow') {
      const sc = pal.dark, scL = pal.light, scH = pal.hi;
      const sp = [[-Math.round(w * 0.3), 5, 3], [0, 6, 4], [Math.round(w * 0.3), 5, 3]];
      sp.forEach(function (s, i) {
        const sx0 = cxR + s[0], sh = s[1] + (big ? 1 : 0);
        for (let k = 0; k < sh; k++) {
          const ww = Math.max(1, Math.round(s[2] * (k + 1) / sh));
          const yy = top - sh + k - 1;
          if (k === 0) continue;
          R(ctx, sx0 - Math.floor(ww / 2) - 1, yy, ww + 2, 1, pal.out);
          R(ctx, sx0 - Math.floor(ww / 2), yy, ww, 1, k < sh * 0.5 ? scL : sc);
          if (ww >= 2) R(ctx, sx0 - Math.floor(ww / 2), yy, 1, 1, scH);
        }
        R(ctx, sx0 - 1, top - sh - 1, 2, 1, pal.out);
      });
    }
    // 얼굴
    drawSlimeFace(ctx, cxR, top, w, h, pal, {
      facing: facing, blink: (((t + x * 0.07) % 3.2) < 0.13) && !(state === 'windup'),
      hit: hitFlash > 0.06, angry: state === 'windup' || state === 'compress' || state === 'attack' || state === 'jwindup',
      open: state === 'windup' || state === 'jwindup' || state === 'compress',
    });
    // 예고 깜빡임 (공격 직전 온몸이 번쩍)
    if (state === 'windup' || state === 'jwindup') {
      if (Math.floor(t * 20) % 2 === 0) {
        for (let i = 0; i < h; i++) { const hw = blobHalfAt(w, h, i); R(ctx, cxR - hw, top + i, hw * 2, 1, 'rgba(255,255,255,0.32)'); }
      }
      const wy = top - (type === 'yellow' || type === 'b_yellow' ? 12 : 8);
      R(ctx, cxR - 2, wy, 4, 4, state === 'jwindup' ? '#ff5a4a' : '#ffd94a'); R(ctx, cxR - 1, wy + 4, 2, 1, state === 'jwindup' ? '#ff5a4a' : '#ffd94a');
    }
    if (hitFlash > 0) {
      const a = hitFlash > 0.1 ? 0.55 : 0.26;
      for (let i = 0; i < h; i++) { const hw = blobHalfAt(w, h, i); R(ctx, cxR - hw, top + i, hw * 2, 1, 'rgba(255,255,255,' + a + ')'); }
    }
    if (burn) { R(ctx, cxR - 4, top - 5, 3, 2, '#ff9a3c'); R(ctx, cxR + 2, top - 7, 2, 2, '#ffd94a'); R(ctx, cxR, top - 9 - (Math.floor(t * 12) % 2), 2, 2, '#ff6a2a'); }
  }

  /* ---------- 정사각형 슬라임 (레드 · 블랙 레드) — 둥근 모서리의 젤리 큐브 + 뿔 + 분노 표정 ---------- */
  function drawSquareSlime(ctx, x, footY, jy, w0, h0, pal, facing, t, hitFlash, state, stateT, burn) {
    let w = w0, h = h0;
    if (hitFlash > 0.07) { w += 2; h -= 2; }
    const bob = Math.round(Math.sin(t * 4 + x * 0.05) * 0.9);
    if (jy < 0) { w -= 3; h += 3; }
    if (state === 'windup') { w += 2; h -= 2; }
    if (state === 'jwindup') { w += 3; h -= 3; }
    if (state === 'compress' || state === 'shock') { w += 3; h -= 3; }
    const cx = Math.round(x) + (hitFlash > 0 ? (Math.floor(hitFlash * 90) % 2 ? 1 : -1) : 0);
    const fy = Math.round(footY + jy) + (jy >= 0 ? bob : 0);
    const top = fy - h;
    const dir = facing >= 0 ? 1 : -1;
    const corner = Math.max(3, Math.round(w * 0.16));
    function inset(i) {
      if (i < corner) { const k = corner - i; return Math.round(corner - Math.sqrt(Math.max(0, corner * corner - k * k))); }
      if (i >= h - corner) { const k = i - (h - corner) + 1; return Math.round(corner - Math.sqrt(Math.max(0, corner * corner - k * k))); }
      return 0;
    }
    // 그림자
    const shf = Math.max(0.45, 1 - Math.max(0, -jy) / 60);
    ellPx(ctx, cx, Math.round(footY) + 1, Math.round(w * 0.5 * shf), 2, 'rgba(12,20,14,0.28)');
    // 돌진(charge) 잔상 — 뒤쪽으로 속도선
    if (state === 'attack') {
      for (let i = 0; i < 3; i++) {
        const sy = top + 5 + i * Math.floor(h / 3), len = 7 - i * 2;
        const sx0 = dir > 0 ? cx - Math.floor(w / 2) - 3 - len : cx + Math.ceil(w / 2) + 2;
        R(ctx, sx0, sy, len, 2, i === 0 ? pal.hi : pal.light);
      }
    }
    // 뿔 (뿔 달린 젤리 큐브) — 위쪽 양 모서리에 곡선 뿔
    if (pal.red) {
      const hc = pal.dark_theme ? '#c78ac8' : '#ffe9a8', hh = pal.dark_theme ? '#e8c8ff' : '#fff8d8', hd = pal.dark_theme ? '#7a4a80' : '#c9984a';
      const hy0 = top + 1;
      [[cx - Math.round(w * 0.33), -1], [cx + Math.round(w * 0.33), 1]].forEach(function (hh2) {
        const bx = hh2[0], sgn = hh2[1];
        for (let k = 0; k < 10; k++) {                      // 아래(=머리) → 위 순으로 그려 밑동이 머리에 자연스럽게 붙는다
          const kk = k / 9;
          const ww = Math.max(1, Math.round(6.2 * (1 - kk * 0.74)));
          const ox = bx - Math.floor(ww / 2) + Math.round(sgn * kk * 2.6);
          const yy = hy0 - 1 - (9 - k);
          R(ctx, ox - 1, yy, ww + 2, 1, pal.out);
          R(ctx, ox, yy, ww, 1, kk < 0.25 ? hd : (kk < 0.55 ? hc : hh));
          if (ww >= 3) { R(ctx, ox, yy, Math.max(1, ww - 2), 1, hh); R(ctx, ox + ww - 1, yy, 1, 1, hd); }
        }
        const tipx = bx + Math.round(sgn * 2.2);
        R(ctx, tipx - 1, hy0 - 12, 2, 2, pal.out);
        R(ctx, tipx - 1, hy0 - 12, 1, 1, hh);
      });
    }
    // 외곽선 + 본체 (둥근 모서리)
    for (let i = -1; i <= h; i++) {
      const ii = Math.max(0, Math.min(h - 1, i));
      const ins = inset(ii), hw = Math.floor(w / 2) - ins;
      R(ctx, cx - hw - 1, top + i, hw * 2 + 3, 1, pal.out);
    }
    for (let i = 0; i < h; i++) {
      const ins = inset(i), hw = Math.floor(w / 2) - ins;
      const x0 = cx - hw, rw = hw * 2, ty = i / h;
      const band = ty < 0.08 ? pal.light : ty < 0.2 ? pal.body : ty < 0.7 ? pal.base : ty < 0.88 ? pal.dark : pal.deep;
      R(ctx, x0, top + i, rw, 1, band);
      // 오른쪽 그늘 · 아래 그늘
      if (ty > 0.12) { const sw = Math.max(2, Math.round(rw * 0.16)); R(ctx, x0 + rw - sw, top + i, sw, 1, ty < 0.7 ? pal.dark : pal.deep); }
      if (ty > 0.85) R(ctx, x0 + 2, top + i, rw - 4, 1, pal.deep);
      // 왼쪽 림라이트 (유리 같은 모서리 빛)
      if (ty > 0.06 && ty < 0.9) { R(ctx, x0 + 1, top + i, 2, 1, ty < 0.3 ? pal.hi : pal.light); }
      // 내부 젤리 바닥 빛 (아래쪽 2줄 · 가운데만 옅게 — 혀처럼 보이지 않게)
      if (ty > 0.84 && ty < 0.93) R(ctx, cx - Math.round(rw * 0.14), top + i, Math.round(rw * 0.28), 1, pal.light);
    }
    // 광택 — 왼쪽 위 사선 하이라이트 블록 + 점
    R(ctx, cx - Math.round(w * 0.32), top + Math.round(h * 0.14), Math.round(w * 0.24), Math.max(2, Math.round(h * 0.12)), pal.hi);
    R(ctx, cx - Math.round(w * 0.32), top + Math.round(h * 0.14), Math.round(w * 0.12), Math.max(1, Math.round(h * 0.06)), pal.spec);
    R(ctx, cx - Math.round(w * 0.38), top + Math.round(h * 0.3), 2, Math.max(2, Math.round(h * 0.14)), pal.hi);
    // 기포 2개
    discPx(ctx, cx + Math.round(w * 0.24), top + Math.round(h * 0.24), 2, pal.inner);
    R(ctx, cx + Math.round(w * 0.24) - 1, top + Math.round(h * 0.24) - 1, 1, 1, pal.innerHi);
    discPx(ctx, cx + Math.round(w * 0.3), top + Math.round(h * 0.62), 2, pal.inner);
    // 얼굴 — 화난 눈썹 + 눈 + 이 악문 입
    const eyeW = 5, eyeH = 5;
    const ey = top + Math.round(h * 0.3);
    const exL = cx - Math.round(w * 0.3) - 1, exR = cx + Math.round(w * 0.3) - eyeW + 1;
    if (hitFlash > 0.06) {
      for (let k = 0; k < 4; k++) {
        R(ctx, exL + k, ey + 1 + k, 1, 1, pal.out); R(ctx, exL + 3 - k, ey + 1 + k, 1, 1, pal.out);
        R(ctx, exR + k, ey + 1 + k, 1, 1, pal.out); R(ctx, exR + 3 - k, ey + 1 + k, 1, 1, pal.out);
      }
      R(ctx, cx - 3, top + Math.round(h * 0.66), 6, 1, pal.out);
    } else {
      [exL, exR].forEach(function (ex) {
        R(ctx, ex + 1, ey, eyeW - 2, eyeH, '#ffffff'); R(ctx, ex, ey + 1, eyeW, eyeH - 2, '#ffffff');
        R(ctx, ex, ey + eyeH - 1, eyeW, 1, '#cfd6e2');
        if (pal.dark_theme) { const px = ex + (dir > 0 ? 2 : 0); R(ctx, px, ey + 1, 2, 3, pal.eye); R(ctx, px, ey + 1, 1, 1, '#ffd8d0'); }
        else { const px = ex + (dir > 0 ? 2 : 1); R(ctx, px, ey + 1, 2, 3, pal.eye); R(ctx, px, ey + 1, 1, 1, '#ffffff'); }
      });
      // 사나운 눈썹 (두꺼운 사선)
      R(ctx, exL - 1, ey - 3, eyeW + 2, 1, pal.out); R(ctx, exL - 1, ey - 2, eyeW + 1, 1, pal.out);
      R(ctx, exR - 1, ey - 3, eyeW + 2, 1, pal.out); R(ctx, exR - 1, ey - 2, eyeW + 1, 1, pal.out);
      // 볼터치
      R(ctx, exL - 2, ey + eyeH, 2, 1, pal.cheek); R(ctx, exR + eyeW + 1, ey + eyeH, 2, 1, pal.cheek);
      // 이 악물고 있는 입 — 어둠 속에 흰 이빨 줄 + 붉은 혀
      const my = top + Math.round(h * 0.66);
      R(ctx, cx - 4, my - 1, 9, 5, pal.out);
      R(ctx, cx - 3, my, 7, 3, '#5a1218');
      R(ctx, cx - 3, my, 2, 1, '#fff6e8'); R(ctx, cx, my, 1, 1, '#fff6e8'); R(ctx, cx + 1, my, 2, 1, '#fff6e8');
      R(ctx, cx - 2, my + 2, 4, 1, '#c93a4a');
      if (state === 'windup' || state === 'jwindup' || state === 'attack') { R(ctx, cx - 3, my + 1, 7, 2, '#3a0a10'); R(ctx, cx - 2, my + 2, 4, 1, '#ff8a9a'); }
    }
    if (state === 'windup') {
      if (Math.floor(t * 20) % 2 === 0) {
        for (let i = 0; i < h; i++) { const hw = Math.floor(w / 2) - inset(i); R(ctx, cx - hw, top + i, hw * 2, 1, 'rgba(255,255,255,0.35)'); }
      }
      R(ctx, cx - 2, top - 14, 4, 4, '#ffd94a'); R(ctx, cx - 4, top - 11, 8, 2, '#ffd94a'); R(ctx, cx - 1, top - 4, 2, 1, '#ffd94a');
    }
    if (state === 'jwindup') {
      if (Math.floor(t * 20) % 2 === 0) {
        for (let i = 0; i < h; i++) { const hw = Math.floor(w / 2) - inset(i); R(ctx, cx - hw, top + i, hw * 2, 1, 'rgba(255,120,90,0.42)'); }
      }
      R(ctx, cx - 2, top - 15, 4, 4, '#ff5a4a'); R(ctx, cx - 4, top - 12, 8, 2, '#ff5a4a'); R(ctx, cx - 1, top - 18, 2, 3, '#ff5a4a');
    }
    if (state === 'shock' && Math.floor(t * 24) % 2 === 0) {
      for (let i = 0; i < h; i++) { const hw = Math.floor(w / 2) - inset(i); R(ctx, cx - hw, top + i, hw * 2, 1, 'rgba(255,200,150,0.3)'); }
    }
    if (hitFlash > 0) {
      const a = hitFlash > 0.1 ? 0.55 : 0.26;
      for (let i = 0; i < h; i++) { const hw = Math.floor(w / 2) - inset(i); R(ctx, cx - hw, top + i, hw * 2, 1, 'rgba(255,255,255,' + a + ')'); }
    }
    if (burn) { R(ctx, cx - 2, top - 6, 3, 2, '#ff9a3c'); R(ctx, cx + 3, top - 8, 2, 2, '#ffd94a'); R(ctx, cx + 1, top - 10 - (Math.floor(t * 12) % 2), 2, 2, '#ff6a2a'); }
  }

  function drawSlime(ctx, type, x, footY, jy, facing, t, hitFlash, state, stateT, burn) {
    let key = type;
    if (type === 'b_green') key = 'black';
    else if (type === 'b_yellow') key = 'blackY';
    else if (type === 'b_red') key = 'blackR';
    const pal = SLIME_ART[key] || SLIME_ART.green;
    if (type === 'red' || type === 'b_red') {
      const sq = type === 'red' ? 31 : 35;
      drawSquareSlime(ctx, x, footY, jy, sq, sq, pal, facing, t, hitFlash, state, stateT, burn);
      return;
    }
    drawBlobSlime(ctx, type, x, footY, jy, facing, t, hitFlash, state, stateT, burn);
  }

  /* ---------- 분열체 (레드 · 블랙 레드) 18×18 — 작은 젤리 큐브 ---------- */
  function drawShard(ctx, x, jy, t, black, hitFlash) {
    const pal = black ? SLIME_ART.blackR : SLIME_ART.red;
    const cx = Math.round(x) + (hitFlash > 0 ? (Math.floor(hitFlash * 90) % 2 ? 1 : -1) : 0), fy = Math.round(GY + jy);
    const wob = Math.round(Math.sin(t * 11 + x * 0.3) * 1);
    const w = 14, h = 14;
    const top = fy - h;
    const bx = cx - 7 + wob;
    ellPx(ctx, cx, Math.round(GY) + 1, 7, 2, 'rgba(12,20,14,0.24)');
    // 외곽선 (둥근 모서리 2px)
    R(ctx, bx - 1, top + 1, w + 2, h - 2, pal.out); R(ctx, bx + 1, top - 1, w - 2, h + 2, pal.out);
    // 본체
    R(ctx, bx + 1, top, w - 2, h, pal.base);
    R(ctx, bx, top + 1, w, h - 2, pal.base);
    R(ctx, bx + 1, top, w - 2, 2, pal.light); R(ctx, bx, top + 1, 2, 3, pal.light);
    R(ctx, bx + w - 3, top + 2, 3, h - 3, pal.dark); R(ctx, bx + 2, top + h - 2, w - 4, 2, pal.dark);
    R(ctx, bx + w - 2, top + 3, 2, h - 4, pal.dark);
    // 광택 + 젤리 바닥 빛
    R(ctx, bx + 2, top + 2, 4, 2, pal.hi); R(ctx, bx + 2, top + 2, 2, 1, pal.spec);
    R(ctx, bx + 4, top + h - 4, 5, 1, pal.innerHi);
    // 표정 — 동그란 눈 2개 + 화난 눈썹 + 잔망스러운 입
    const ey = top + 4;
    R(ctx, bx + 3, ey, 3, 3, '#ffffff'); R(ctx, bx + 8, ey, 3, 3, '#ffffff');
    if (black) { R(ctx, bx + 4, ey + 1, 2, 2, pal.eye); R(ctx, bx + 9, ey + 1, 2, 2, pal.eye); }
    else { R(ctx, bx + 4, ey + 1, 2, 2, pal.eye); R(ctx, bx + 9, ey + 1, 2, 2, pal.eye); }
    R(ctx, bx + 4, ey + 1, 1, 1, black ? '#ffd0c8' : '#ffffff'); R(ctx, bx + 9, ey + 1, 1, 1, black ? '#ffd0c8' : '#ffffff');
    R(ctx, bx + 2, ey - 1, 4, 1, pal.out); R(ctx, bx + 8, ey - 1, 4, 1, pal.out);
    R(ctx, bx + 5, top + 10, 4, 1, pal.out);
    if (hitFlash > 0) {
      const a = hitFlash > 0.1 ? 0.55 : 0.26;
      R(ctx, bx + 1, top, w - 2, h, 'rgba(255,255,255,' + a + ')'); R(ctx, bx, top + 1, w, h - 2, 'rgba(255,255,255,' + a + ')');
    }
  }

  /* ---------- 킹 슬라임 (라운드 18b — 흑요석 블랙 젤리 + 보석 왕관) ----------
   * 2027-01-01 라운드 18: Python 픽셀 스튜디오(tools/r18)에서 젤리 돔·표정·보석 왕관·미니 킹을
   *  프레임 레이어로 굽고, 런타임은 굽힌 레이어를 그대로 블릿한다 (런타임 도형 그리기 없음).
   *  · 프레임 128×136 · 기준점 (64,128)=바닥 행 · 히트박스 KING 101×79 / KING_FINAL 26×26 불변
   *  · 레이어 id: 0 몸통(얼굴·기포·광택·접지 포함) · 1 왕관
   *  · 팔레트 'k' 흑요석 블랙 젤리(은회색 림/글로스) · 'r' 광폭화(블랙-크림슨 — HP 35% 이하·컷신)
   *  · 미니 킹 mini 세트 44×40 · 기준점 (22,38) — dizzy 3프레임 + roll 4프레임
   * ============================================================ */
  const R18 = {"W":128,"H":136,"AX":64,"AY":128,"pal":{"k":{"O":"#06070a","K":"#0d0f15","w":"#0e0f15","v":"#12141b","u":"#171a22","t":"#1c1f2a","b":"#232733","c":"#2c3140","l":"#3e4356","m":"#6f768a","h":"#aeb6c8","W":"#eef2ff","i":"#0b0c11","j":"#11131a","k":"#1b1e28","n":"#353b4d","p":"#8f97ab","o":"#eef2ff","1":"#14161e","2":"#272b39","3":"#5b637c","R":"#4a240e","G":"#7c4a12","g":"#b0741a","y":"#d99a22","Y":"#ffc63a","z":"#ffe066","Z":"#fff4b8","r":"#7a1228","e":"#b8203c","E":"#e2495c","a":"#a81430","A":"#ff4d5e","B":"#ff9aa4","d":"#1a4fa8","D":"#3fa0ff","F":"#c9dce6","x":"#0e7a4a","X":"#2fd68a","C":"#b6ffd9","V":"#6a2fa8","Q":"#b06cff","q":"#e2c8ff","N":"#07080c","J":"#5c6378","f":"#f4f8ff","I":"#30101c","4":"#17060c","5":"#ffb02e","6":"#ffe08a","7":"#ff6a4a","M":"#1a0b12","9":"#3a1622","8":"#e8557a","T":"#fff6e2","S":"#cfc4a8","0":"#ff6e8a"},"r":{"O":"#120406","K":"#240911","w":"#100a0d","v":"#160b10","u":"#1d0c13","t":"#260d16","b":"#31101c","c":"#9a1a3c","l":"#c81e56","m":"#ff3d5a","h":"#ff9aa8","W":"#fff4f4","i":"#180a0d","j":"#220b11","k":"#4a0e20","n":"#ff3d5a","p":"#ff6a80","o":"#ffe8ec","1":"#240b12","2":"#4e0f24","3":"#c81e56","R":"#4a240e","G":"#7c4a12","g":"#b0741a","y":"#d99a22","Y":"#ffc63a","z":"#ffe066","Z":"#fff4b8","r":"#7a1228","e":"#b8203c","E":"#e2495c","a":"#a81430","A":"#ff4d5e","B":"#ff9aa4","d":"#1a4fa8","D":"#3fa0ff","F":"#ffc0a8","x":"#0e7a4a","X":"#2fd68a","C":"#b6ffd9","V":"#6a2fa8","Q":"#b06cff","q":"#e2c8ff","N":"#07080c","J":"#5c6378","f":"#fff0e6","I":"#5a0c1a","4":"#2a0410","5":"#ff5a3a","6":"#ffb090","7":"#ff8a6a","M":"#1a0b12","9":"#3a1622","8":"#e8557a","T":"#fff6e2","S":"#cfc4a8","0":"#ff6e8a"}},"frames":{"idle0":{"L":[[0,13,56,".......................Ouu...................................................uKO\n.....................OOtttuuuu...........................................uuuuvvKOO\n....................Occtttttttuuuu...................................uuuuttuuuvvwKO\n...................Occcccctttttthluuuu...........................uuuuttttttuuuuvvwKO\n.................OOcccccccccccttttttttuuuuuuu.............uuuuuuuttttttttttttuuuvvwKOO\n................OccccccccccccccccctttttttttttuuuuuuuuuuuuutttttttttttbbbtttttuuuvvvwwKO\n...............OcccccccccccccccccccccctttttttttttttttttttttttttttbbbbbbbbttttttuuuvwwwKO\n..............OcccccccccccccccccccccccccccccctttttttttttttcccbbbbbbbbbbWhbbttttuuuvvwwwKO\n.............OcccccccccccccccccccchhhhccccccccccccccccccccccbbbbbbbbbbbhmlbtttttuuuvvwwwKO\n............ObccccccccccccccccchhhhhhhccccccccccccccccccccccbbbbbbbbbbbblbbbttttuuuuvvwwwKO\n...........ObccccccccccccccchhhhhhmmmmccccccccccccccccccccccbbbbbbbbbbbbbbbbttttttuuvvwwwwKO\n..........ObcccccccccccccchhhWWWmmmmmmccccccccccccccccccccccbbbbbbbbbbbbbbbbttttttuuuuvwwwwKO\n.........ObccccccccccccchhhhWWWWmmlllcccccccccccccccccccccccbbbbbbbbbbbbbbbttttttttuuuvvwwwwKO\n.........ObcccccccccccchhhmmmWWhllllcccccccccccccccccccccccbbbbbbbbbbbbbbbbttttttttuuuvvwwwwKO\n........ObccccccccccJJJhhmmmllllllcccccccccccccccccccccccccbbbbbbbbbbbbbbbbtttttJJJuuuuvwwwwwKO\n.......ObbccccccccccNNNJJJmllllcccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbttJJJNNNhuuuvvwwwwwKO\n.......ObbccccccccchNNNNNNJJJJccccccccccccccccccccccccccccbbbbbbbbbbbbbbbJJJJNNNNNNltuuvvwwwwwKO\n......ObbccccccccchhNNNNNNNNNNJJJcccccccccccccccccccccccccbbbbbbbbbbbbJJJNNNNNNNNNNttuuuvwwwwwwKO\n.....ObbcccccccccchhNNNNNNNNNNNNNJJJcccccccccccccccccccccbbbbbbbbbbJJJNNNNNNNNNNNNNttuuuvvwwwwwwKO\n.....ObbccccccccchhmmmlNNNNNNNNNNNNNJJJccccccccccccccccccbbbbbbbJJJNNNNNNNNNNNNNttttuuuuvvwwwwwwKO\n....ObbbcccccccchhmmmllcccNNNNNNNNNNNNNJJcccccccccccccccbbbbbbJJNNNNNNNNNNNNNttttttuuuuuuvvwwwwwwKO\n....ObbbccccccchhhmmllccccccccNNNNNNNNNNNccccccccccccccbbbbbbbNNNNNNNNNNNtttttttttuuuuuuuvwwwwwwwKO\n...ObbbcccccccchhmmlllccNccccccccNNNNNNNNccccccccccccccbbbbbbbNNNNNNNNbbbtttttNtttuuuuuuuvvwwwwwwwKO\n...ObbbccccccchhhmmllccNFNNNNcccccccNNNNNcccccccccccccbbbbbbbbNNNNNbbbbbttNNNNFNttuuuuuuuvvwwwwwwwKO\n...ObbbcccccchWWllllccNfffffFNNNNccccccNNccccccccccccbbbbbbbbbNNbbbbbbNNNNfffffFNuuuuuuuuvvwwwwwwwKO\n..ObbbbccccchWlllltlccNffff5555IINNNNccccccccccccccccbbbbbbbbbbbbbNNNN555IIIfffFNuuuuuuuuvvwwwwwwwwKO\n..ObbbbccccchllllttccNffff5566666IIfFNNcccccccccccccbbbbbbbbbbbbNNff5566666IIfffFNuuuuuuuvvwwwwwwwwKO\n.OtbbbcccccchllltttccNfff566IIIII66IffFNcccccccccccbbbbbbbbbbbbNfff566IIIII66IffFNuuuuuuvvvvwwwwwwwwKO\n.ObbbbccccccchltttcccNff556IWWWIII6IIfFNccccccccccbbbbbbbbbbbbbNff556IWWWIII6IIfFNuuuuuuvvvvwwwwwwwwKO\n.ObbbbbccccccctttcccNFff56IWWW4IIII6IffFNccccccccbbbbbbbbbbbbbNFff56IWWW4IIII6IffFNuuuuuvvvwwwwwwwwwKO\n.ObbbbbccccccccccccccNff56IIIW44III65fFNcccccccccbbbbbbbbbbbbbbNff56IIIW44III65fFNuuuuuvvvvwwwwwwwwwKO\nOtbbbbcccccccccccccccNf555II44444II555FNccccccccbbbbbbbbbbbbbbbNf555II44444II555FNuuuuuvvvvvwwwwwwwwwKO\nOtbbbbbccccccccccccccNFf55III444III55fFNcccccccbbbbbbbbbbbbbbbbNFf55III444III55fFNuuuuuvvvvwwwwwwwwwwKO\nOtbbbbbcccccccccccccccNf557777477ff55FNccccccbbbbbbbbbbbbbbbbbbbNf557777477ff55FNuuuuuvvvvvwwwwwwwwwwKO\nOtbbbbbcccccccccccccccNF555777777f555FNcccccbbbbbbbbbbbbbbbbbbbbNF555777777f555FNuuuuuvvvvvwwwwwwwwwwKO\nOtbbbbbccccccccccccccccNF55577777555FNcccccbbbbbbbbbbbbbbbbbbbbbbNF55577777555FNuuuuuvvvvhhhwwwwwwwwwKO\nOtbbbbbbccccccccccccccccNF555555555FNcccccbbbbbbbbbbbbbbbbbbbbbbbtNF555555555FNuuuuuuvvvhWlltwwwwwwwwKO\nOtbbbbbbcccccccccccccccccNN5555555NNccccbbbbbbbbbbbbbbbbbbbbbbbbtttNN5555555NNuuuuuuvvvvhllttwwwwwwwwKO\nOtbbbbbbcccccccccccccccccccNNNNNNNcccccbbbbbbbbbbbbbbbbbbbbbbbbttttttNNNNNNNuuuuuuuuvvvvhltttwwwwwwwwKO\nOtbbbbbbbccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuvvvvvwtttwwwwwwwwwKO\nOttbbbbbbcccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwKO\nOttbbbbbbbccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwwKO\nOttbbbbbbbccccccc0c0ccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttuuuuuuuuuuv0v0vwwwwwwwwwwwwwwKO\nOttbbbbbbbbccccc0c0ccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttuuuuuuuuuuvvv0v0wwwwwwwwwwwwwwKO\nOtttbbbbbbbbbcccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttNttttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwKO\nOtttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttNtttttuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwKO\nOuttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNbbbbbbbbbbbbbbbbtttttttNtttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwKO\nOutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNbbbbbbbbbbbbbbbttttttNNttttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwKO\nOutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNbbbbbbbbbbbbbtttttNNtttttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwKO\nOKttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNbbbbbbbbbbttttNNNtttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwKO\n.OuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNTTSbbttttNNNTtttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwKO\n.OuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNTNNNNNNNNNttttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwKO\n.OKuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNNNNNNNMttttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwKO\n..OuuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtMMMMMMMtttttttuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwKO\n..OKuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttttuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwKO\n...OuutttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttttttuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwKO\n...OKuutttttttbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttttttuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwKO\n....OuuuttttttttbbbbbbbbbbbbbbbbbbbbbbtttttttttttttttttttuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwKO\n....OKuuuuttttttttttttbbbbbbbbbbbbbbtttttttttttttttttttuuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwwKO\n.....OKKuuuuttttttttttttttttbbttbtttttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwKKO\n......OOKKuuuuttttttttttttttttttttttttttttttttttttttuuuuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwwwwwwKKOO\n........OOKKuuuuuuuttttttttttttttttttttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwKKOO\n..........OOKKuuuuuuuuttuttttttttttttttttttttttuuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwwKKOO\n............OOKKuucuucuuuuuuuuuuttuutttuuuuuuuuuuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwwwwwwwKKOO\n..............OOKKKcccccctttuuuuuuuuuuuuuuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwKKKOO\n................OOOKKKccccccttttuuutuuuuuuuuuuuuuuvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwKKKOOO\n...................OOOKKKccccccctttttttttttuvvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwKKKOOO\n......................OOOKKKcccccccctttttttttttttwwwwwwwwwwwwwwwwwwwwwwwwwwKKKOOO\n.........................OOOKKKKccwwcccwwwwtwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKOOO\n............................OOOOKKKKwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKOOOO\n................................OOOOKKKKKKKwwwwwwwwwwwwwwwwwKKKKKKKOOOO\n....................................OOOOOOOKKKKKKKKKKKKKKKKKOOOOOOO\n...........................3...11111111222222222222222222222222211111111\n............................11111111112222222222222222222222222221111113111\n................................111111111111133333333333331111111111111\n.....................................11111111111111111111111111111\n............................................111111111111111"],[1,34,22,"..............................R\n............................RRzRR\n...........................RzzzzYR\n...........................RzZzYYR\n..........................RzZzYYggR\n................R..........RzYYggR........R\n...............RzR.........RYYgggR.......RzR\n...R..........RZzYR........RZzgygR......RZzYR....R\n..RzR........RzzYYgR.......RZzYygR.....RzzYYgR..RzR\n.RZzYR........RYYgR.......RZzYYyygR.....RYYgYgRRZzYR\nRzzYYgR.......RzggR.......RZzYYyygR......RgzYgRzzYYgR..RRR\n.RYYggR......RZzYygR.....RZZzYYyyggR.....RZzYygRYYgR..RzYgR\n..RgYgR......RZzYygR.....RZZzYYyyggR.....RZzYygRRgR...RzYgR\n...RzYgR....RZzYYyygR....RZZzYYyyggR....RZzYYyygRR...RzYgR\n..RZzYygR...RZzYYyygR...RZZzYYYYyyggR...RZzYYyygR...RZzYygR\n...RZzYygR.RZZzYYyyggR.RRZZzYYYYyyggRR.RZZzYYyyggR.RZzYygR\n..RZzYYyygR.RZZzYYyyggREZZzzYYYYyyyggERZZzYYyyggR.RZzYYyygR\n..RZzYYyygRRZZzYYYYyyggEZZzzYYYYyyyggEZZzYYYYyyggRRZzYYyygR\n..RZzYYyygREZZzYYYYyyggeZZzzYYYYyyyggrZZzYYYYyyggERZzYYyygR\n..RZZzYYyyggZZzYYYYyyggZZzzzYYYYyyyyggZZzYYYYyyggZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyZZR\n..RzzZZZZyggzzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyyZZzZZZZzzR\n.RZYYzzzzZZZZzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyZZZZzzzzYYgR\n..RYYYYYYzzzzZZZZYYyyyyggzzYYYYYyyyyZZzzzYYYZZZZzzzzYYYYYYR\n..RYRCCCRYYYYzzzzZZZZZZZggzYYYYYYyyZZZZZZZZZzzzzYYYYRCCCRYR\n..RRCCCCCRYYYYYYYzzzzzzzZZZZZZZZZZZZZzzzzzzzYYYYYYYRCCCCCRR\n..RCCWXXxxYRFFFRYYYYYYYYzzzzzzzzzzzzzYYYYYYYYRFFFRYCCWXXxxR\n..RCCXXXxxRFFFFFRYYYYYYYYYYYYYAYYYYYYYYYYYYYRFFFFFRCCXXXxxR\n..RxxxxxxxFFWDDddYYYYYYYYYYYYAWaYYYYYYYYYYYYFFWDDddxxxxxxxR\n..RRxxxxxRFFDDDddyyyyyyyYYYYAWBBaYYYYyyyyyyyFFDDDddRxxxxxRR\n..RGRxxxRzdddddddyyyyyyyyyyAWBBAAayyyyyyyyyydddddddzRxxxRGR\n..RGGGGGGZRdddddRyyyyyyyyyAWBBAAAAayyyyyyyyyRdddddRZGGGGGGR\n...RRGGGGGGRdddRgggzggggyyyABAAAAayyyggggzgggRdddRGGGGGGRR\n.....RRRRGGGGGGGGggZggggzgggAAAAagggzggggZggGGGGGGGGRRRR\n.........RRRRGGGGGGGGGGGZggggAAaggggZGGGGGGGGGGGRRRR\n.............RRRRGGGGGGGGGGGGGAGGGGGGGGGGGGGRRRR\n.................RRRRRRRGGGGGGGGGGGGGRRRRRRR\n........................RRRRRRRRRRRRR"]],"cb":59,"gl":[[0,-5],[-17,-7],[17,-7],[-24,-9],[24,-9]]},"idle1":{"L":[[0,14,53,"........................O...................................................O\n.......................Otuuuu...........................................uuuuKO\n.....................OOttttttuuuu...................................uuuuuuuvvKOO\n....................Occccttttttthuuuu...........................uuuutttttuuuuvwKO\n...................OccccccccctthWllttuuuuuuu.............uuuuuuutttttttttuuuuvvwKO\n.................OOcccccccccccchllttttttttttuuuuuuuuuuuuutttttttttttbbtttttuuuvvwKOO\n................OcccccccccccccchltttctttttttttttttttttttttttttttbbbbbbbttttuuuuvvwwKO\n...............OcccccccccccccccctttccccccccctttttttttttttccbbbbbbbbbbbbbtttttuuuvwwwKO\n..............OccccccccccccccccccccccccccccccccccccccccccccbbbbbbbbbbWhbbttttuuuuvwwwKO\n.............OccccccccccccccccccccchhccccccccccccccccccccccbbbbbbbbbbhmlbtttttuuuvvwwwKO\n............ObccccccccccccccccchhhhhhccccccccccccccccccccccbbbbbbbbbbblbbbtttttuuuvvwwwKO\n...........ObcccccccccccccccchhhhhhmmccccccccccccccccccccccbbbbbbbbbbbbbbbttttttuuvvvwwwKO\n..........ObcccccccccccccchhWWWmmmmmmccccccccccccccccccccccbbbbbbbbbbbbbbbttttttuuuuvwwwwKO\n..........ObccccccccccccchhWWWWmmmlllcccccccccccccccccccccbbbbbbbbbbbbbbbbtttttttuuuvwwwwKO\n.........ObcccccccccccchhhhmWWhlllllccccccccccccccccccccccbbbbbbbbbbbbbbbbtttttttuuuvvwwwwKO\n........ObcccccccccccchhhmmmmllllllcccccccccccccccccccccccbbbbbbbbbbbbbbbbttttttttuuuvwwwwwKO\n.......ObbcccccccccJJJhhmmmllllcccccccccccccccccccccccccccbbbbbbbbbbbbbbbbtttttJJJhuuvvwwwwwKO\n.......ObbcccccccccNNNJJJllllccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbtttJJJNNNltuvvwwwwwKO\n......ObbccccccccccNNNNNNJJJJccccccccccccccccccccccccccccbbbbbbbbbbbbbbbJJJJNNNNNNttuuvvwwwwwKO\n......ObbccccccccchNNNNNNNNNNJJJccccccccccccccccccccccccbbbbbbbbbbbbbJJJNNNNNNNNNNttuuvvwwwwwKO\n.....ObbccccccccchhNNNNNNNNNNNNNJJJcccccccccccccccccccccbbbbbbbbbbJJJNNNNNNNNNNNNNtuuuvvwwwwwwKO\n.....ObbcccccccchhhmmlNNNNNNNNNNNNNJJJcccccccccccccccccbbbbbbbbJJJNNNNNNNNNNNNNttuuuuuvvwwwwwwKO\n....ObbbcccccccchhmmlllccNNNNNNNNNNNNNJJcccccccccccccccbbbbbbJJNNNNNNNNNNNNNtttttuuuuuuvvwwwwwwKO\n....ObbbccccchhhhmmmllcccccccNNNNNNNNNNNccccccccccccccbbbbbbbNNNNNNNNNNNtttttttttuuuuuuvvwwwwwwKO\n...ObbbccccchWWllmmllccNccccccccNNNNNNNNccccccccccccccbbbbbbbNNNNNNNNbbttttttNttuuuuuuuvvwwwwwwwKO\n...ObbbcccchWlllltllccNFNNNNcccccccNNNNNcccccccccccccbbbbbbbbNNNNNbbbbbttNNNNFNtuuuuuuuvvwwwwwwwKO\n..ObbbbcccchllllttllcNfffffFNNNNccccccNNccccccccccccbbbbbbbbbNNbbbbbbNNNNfffffFNuuuuuuuvvwwwwwwwwKO\n..ObbbbcccchllltttlccNffff5555IINNNNccccccccccccccccbbbbbbbbbbbbbNNNN555IIIfffFNuuuuuuuvvwwwwwwwwKO\n..ObbbbccccchltttlccNffff5566666IIfFNNcccccccccccccbbbbbbbbbbbbNNff5566666IIfffFNuuuuuuvvwwwwwwwwKO\n.OtbbbccccccctttccccNfff566IIIII66IffFNcccccccccccbbbbbbbbbbbbNfff566IIIII66IffFNuuuuuuvvvwwwwwwwwKO\n.ObbbbccccccccccccccNff556IWWWIII6IIfFNccccccccccbbbbbbbbbbbbbNff556IWWWIII6IIfFNuuuuuvvvvwwwwwwwwKO\n.ObbbbbccccccccccccNFff56IWWW4IIII6IffFNccccccccbbbbbbbbbbbbbNFff56IWWW4IIII6IffFNuuuuvvvvwwwwwwwwKO\n.ObbbbbcccccccccccccNff56IIIW44III65fFNcccccccccbbbbbbbbbbbbbbNff56IIIW44III65fFNuuuuuvvvwwwwwwwwwKO\nOtbbbbccccccccccccccNf555II44444II555FNccccccccbbbbbbbbbbbbbbbNf555II44444II555FNuuuuvvvvvwwwwwwwwwKO\nOtbbbbbcccccccccccccNFf55III444III55fFNcccccccbbbbbbbbbbbbbbbbNFf55III444III55fFNuuuuvvvvwwwwwwwwwwKO\nOtbbbbbccccccccccccccNf557777477ff55FNcccccccbbbbbbbbbbbbbbbbbbNf557777477ff55FNuuuuuvvvvwwwwwwwwwwKO\nOtbbbbbccccccccccccccNF555777777f555FNcccccbbbbbbbbbbbbbbbbbbbbNF555777777f555FNuuuuvvvvvwwwwwwwwwwKO\nOtbbbbbcccccccccccccccNF55577777555FNcccccbbbbbbbbbbbbbbbbbbbbbbNF55577777555FNuuuuuvvvvwwwwwwwwwwwKO\nOtbbbbbbcccccccccccccccNF555555555FNcccccbbbbbbbbbbbbbbbbbbbbbbttNF555555555FNuuuuuvvvvvhhhwwwwwwwwKO\nOtbbbbbbccccccccccccccccNN5555555NNcccccbbbbbbbbbbbbbbbbbbbbbbbtttNN5555555NNuuuuuuvvvvhWlltwwwwwwwKO\nOtbbbbbbccccccccccccccccccNNNNNNNcccccbbbbbbbbbbbbbbbbbbbbbbbbttttttNNNNNNNuuuuuuuvvvvvhllttwwwwwwwKO\nOtbbbbbbbccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuvvvvvhltttwwwwwwwKO\nOttbbbbbbccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuvvvvvwwtttwwwwwwwwKO\nOttbbbbbbbccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwKO\nOttbbbbbbbcccccc0c0cccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuvv0v0wwwwwwwwwwwwwwKO\nOttbbbbbbbbcccc0c0cccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuuvvv0v0wwwwwwwwwwwwwKO\nOtttbbbbbbbbccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwKO\nOtttbbbbbbbbbbbcccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttNtttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwKO\nOuttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttNttttuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwKO\nOutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNbbbbbbbbbbbbbbbttttttttNtttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwKO\nOutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNbbbbbbbbbbbbbbtttttttNNtttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwKO\nOKtttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNbbbbbbbbbbbbttttttNNttttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwKO\n.OutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNbbbbbbbbbtttttNNNttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwKO\n.OuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNTTSbbttttNNNTttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwKO\n.OuutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNTNNNNNNNNNtttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwKO\n.OKuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNNNNNNNMtttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwKO\n..OuuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttMMMMMMMtttttttuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwKO\n..OKutttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttttttuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwKO\n...OuuttttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwKO\n...OKuutttttttbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwKO\n....OuuuttttttttbbbbbbbbbbbbbbbbbbbbbttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwKO\n....OKuuuttttttttttttbbbbbbbbbbbbbttttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwKO\n.....OKuuuuutttttttttttttttbttttttttttttttttttttttttuuuuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwwwwwwwKO\n......OKKuuuuutttttttttttttttttttttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwKKO\n.......OOKKKuuuuuuuttttttttttttttttttttttttttttttuuuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwwwwwwKKKOO\n.........OOOKKuuuuuuutuuttttttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwKKOOO\n............OOKKuucucuuuuuuuuuuttuuutuuuuuuuuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwKKOO\n..............OOKKKcccccuttuuuuuuuuuuuuuuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwwKKKOO\n................OOOKKccccccttttuuuutuuuuuuuuuuuuvvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwKKOOO\n...................OOKKKccccccctttttttttttuvvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwKKKOO\n.....................OOOKKKcccccccccttttttttttttwwwwwwwwwwwwwwwwwwwwwwwwwwKKKOOO\n........................OOOKKKKccwwwccwwwwtwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKOOO\n...........................OOOOKKKKKwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKKOOOO\n...............................OOOOOKKKKKKwwwwwwwwwwwwwwwwwKKKKKKOOOOO\n....................................OOOOOOKKKKKKKKKKKKKKKKKOOOOOO\n...........................3..11111111222222222222222222222222211111111\n...........................11111111112222222222222222222222222221111131111\n...............................111111111111133333333333331111111111111\n.....................................111111111111111111111111111\n...........................................111111111111111"],[1,34,19,"..............................R\n............................RRzRR\n...........................RzzzzYR\n...........................RzZzYYR\n..........................RzZzYYggR\n................R..........RzYYggR........R\n...............RzR.........RYYgggR.......RzR\n...R..........RZzYR........RZzgygR......RZzYR....R\n..RzR........RzzYYgR.......RZzYygR.....RzzYYgR..RzR\n.RZzYR........RYYgR.......RZzYYyygR.....RYYgYgRRZzYR\nRzzYYgR.......RzggR.......RZzYYyygR......RgzYgRzzYYgR..RRR\n.RYYggR......RZzYygR.....RZZzYYyyggR.....RZzYygRYYgR..RzYgR\n..RgYgR......RZzYygR.....RZZzYYyyggR.....RZzYygRRgR...RzYgR\n...RzYgR....RZzYYyygR....RZZzYYyyggR....RZzYYyygRR...RzYgR\n..RZzYygR...RZzYYyygR...RZZzYYYYyyggR...RZzYYyygR...RZzYygR\n...RZzYygR.RZZzYYyyggR.RRZZzYYYYyyggRR.RZZzYYyyggR.RZzYygR\n..RZzYYyygR.RZZzYYyyggREZZzzYYYYyyyggERZZzYYyyggR.RZzYYyygR\n..RZzYYyygRRZZzYYYYyyggEZZzzYYYYyyyggEZZzYYYYyyggRRZzYYyygR\n..RZzYYyygREZZzYYYYyyggeZZzzYYYYyyyggrZZzYYYYyyggERZzYYyygR\n..RZZzYYyyggZZzYYYYyyggZZzzzYYYYyyyyggZZzYYYYyyggZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyZZR\n..RzzZZZZyggzzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyyZZzZZZZzzR\n.RZYYzzzzZZZZzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyZZZZzzzzYYgR\n..RYYYYYYzzzzZZZZYYyyyyggzzYYYYYyyyyZZzzzYYYZZZZzzzzYYYYYYR\n..RYRCCCRYYYYzzzzZZZZZZZggzYYYYYYyyZZZZZZZZZzzzzYYYYRCCCRYR\n..RRCCCCCRYYYYYYYzzzzzzzZZZZZZZZZZZZZzzzzzzzYYYYYYYRCCCCCRR\n..RCCWXXxxYRFFFRYYYYYYYYzzzzzzzzzzzzzYYYYYYYYRFFFRYCCWXXxxR\n..RCCXXXxxRFFFFFRYYYYYYYYYYYYYAYYYYYYYYYYYYYRFFFFFRCCXXXxxR\n..RxxxxxxxFFWDDddYYYYYYYYYYYYAWaYYYYYYYYYYYYFFWDDddxxxxxxxR\n..RRxxxxxRFFDDDddyyyyyyyYYYYAWBBaYYYYyyyyyyyFFDDDddRxxxxxRR\n..RGRxxxRzdddddddyyyyyyyyyyAWBBAAayyyyyyyyyydddddddzRxxxRGR\n..RGGGGGGZRdddddRyyyyyyyyyAWBBAAAAayyyyyyyyyRdddddRZGGGGGGR\n...RRGGGGGGRdddRgggzggggyyyABAAAAayyyggggzgggRdddRGGGGGGRR\n.....RRRRGGGGGGGGggZggggzgggAAAAagggzggggZggGGGGGGGGRRRR\n.........RRRRGGGGGGGGGGGZggggAAaggggZGGGGGGGGGGGRRRR\n.............RRRRGGGGGGGGGGGGGAGGGGGGGGGGGGGRRRR\n.................RRRRRRRGGGGGGGGGGGGGRRRRRRR\n........................RRRRRRRRRRRRR"]],"cb":56,"gl":[[0,-5],[-17,-7],[17,-7],[-24,-9],[24,-9]]},"idle2":{"L":[[0,12,58,".......................OOuu...................................................uKOO\n......................Octttuuuu...........................................uuuuvvwKO\n....................OOcctttttttuuuu...................................uuuuttuuuuvvKOO\n...................Occcccccttttttthuuuu...........................uuuuttttttuuuuvvwwKO\n..................OcccccccccccctthWllttuuuuuuu.............uuuuuuuttttttttttttuuuuvwwKO\n................OOccccccccccccccchllttttttttttuuuuuuuuuuuuutttttttttttbbbbttttuuuuvvwwKOO\n...............OccccccccccccccccchltttctttttttttttttttttttttttttttbbbbbbbbbtttttuuuvvwwwKO\n..............ObcccccccccccccccccctttccccccccctttttttttttttcccbbbbbbbbbbWhbbttttuuuuvvwwwKO\n.............ObccccccccccccccccccchhhhhccccccccccccccccccccccbbbbbbbbbbbhmlbtttttuuuuvwwwwKO\n............ObcccccccccccccccchhhhhhhhmccccccccccccccccccccccbbbbbbbbbbbblbbbtttttuuuvvwwwwKO\n...........ObccccccccccccccchhWWWmmmmmmccccccccccccccccccccccbbbbbbbbbbbbbbbbttttttuuuvvwwwwKO\n..........ObcccccccccccccchhhWWWWmmmmlcccccccccccccccccccccccbbbbbbbbbbbbbbbbttttttuuuuvvwwwwKO\n..........ObcccccccccccchhhhmmWWhlllllccccccccccccccccccccccbbbbbbbbbbbbbbbbbtttttttuuuvvwwwwKO\n.........ObccccccccccJJJhhmmmmlllllllcccccccccccccccccccccccbbbbbbbbbbbbbbbbtttttJJJtuuuvwwwwwKO\n........ObbccccccccccNNNJJJmlllllcccccccccccccccccccccccccccbbbbbbbbbbbbbbbbttJJJNNNtuuuvvwwwwwKO\n.......ObbcccccccccchNNNNNNJJJJccccccccccccccccccccccccccccbbbbbbbbbbbbbbbJJJJNNNNNNtuuuuvvwwwwwKO\n.......ObbccccccccchhNNNNNNNNNNJJJcccccccccccccccccccccccccbbbbbbbbbbbbJJJNNNNNNNNNNhuuuuvvwwwwwKO\n......ObbcccccccccchhNNNNNNNNNNNNNJJJcccccccccccccccccccccbbbbbbbbbbJJJNNNNNNNNNNNNNltuuuvvwwwwwwKO\n......ObbccccccccchhmmmlNNNNNNNNNNNNNJJJccccccccccccccccccbbbbbbbJJJNNNNNNNNNNNNNhllttuuuvvwwwwwwKO\n.....ObbccccccchhhhmmmllcccNNNNNNNNNNNNNJJcccccccccccccccbbbbbbJJNNNNNNNNNNNNNttthltttuuuuvvwwwwwwKO\n....ObbbcccccchWWllmmlllcccccccNNNNNNNNNNNcccccccccccccccbbbbbbNNNNNNNNNNNbttttttttttuuuuuvvwwwwwwwKO\n....ObbbccccchWlllltlllccNccccccccNNNNNNNNccccccccccccccbbbbbbbNNNNNNNNbbbtttttNtttuuuuuuuvvwwwwwwwKO\n....ObbbccccchllllttllccNFNNNNcccccccNNNNNcccccccccccccbbbbbbbbNNNNNbbbbbbtNNNNFNttuuuuuuuvvwwwwwwwKO\n...ObbbcccccchllltttlccNfffffFNNNNccccccNNcccccccccccccbbbbbbbbNNbbbbbbNNNNfffffFNtuuuuuuuuvvwwwwwwwKO\n...ObbbccccccchltttllccNffff5555IINNNNccccccccccccccccbbbbbbbbbbbbbNNNN555IIIfffFNtuuuuuuuvvvwwwwwwwKO\n..OtbbbccccccchtttlcccNffff5566666IIfFNNcccccccccccccbbbbbbbbbbbbNNff5566666IIfffFNuuuuuuuvvvwwwwwwwwKO\n..ObbbbcccccccccccccccNfff566IIIII66IffFNcccccccccccbbbbbbbbbbbbNfff566IIIII66IffFNuuuuuuuvvvwwwwwwwwKO\n..ObbbbcccccccccccccccNff556IWWWIII6IIfFNccccccccccbbbbbbbbbbbbbNff556IWWWIII6IIfFNuuuuuuvvvvwwwwwwwwKO\n.OtbbbbccccccccccccccNFff56IWWW4IIII6IffFNcccccccccbbbbbbbbbbbbNFff56IWWW4IIII6IffFNuuuuuvvvvwwwwwwwwwKO\n.OtbbbbcccccccccccccccNff56IIIW44III65fFNcccccccccbbbbbbbbbbbbbbNff56IIIW44III65fFNuuuuuuvvvvwwwwwwwwwKO\n.OtbbbbcccccccccccccccNf555II44444II555FNccccccccbbbbbbbbbbbbbbbNf555II44444II555FNuuuuuvvvvvwwwwwwwwwKO\n.OtbbbbcccccccccccccccNFf55III444III55fFNccccccbbbbbbbbbbbbbbbbbNFf55III444III55fFNuuuuuvvvvvwwwwwwwwwKO\n.OtbbbbbcccccccccccccccNf557777477ff55FNccccccbbbbbbbbbbbbbbbbbbbNf557777477ff55FNuuuuuuvvvvwwwwwwwwwwKO\nOtbbbbbccccccccccccccccNF555777777f555FNcccccbbbbbbbbbbbbbbbbbbbbNF555777777f555FNuuuuuvvvhhhwwwwwwwwwwKO\nOtbbbbbbccccccccccccccccNF55577777555FNcccccbbbbbbbbbbbbbbbbbbbbbbNF55577777555FNuuuuuuvvhWlltwwwwwwwwwKO\nOtbbbbbbcccccccccccccccccNF555555555FNcccccbbbbbbbbbbbbbbbbbbbbbbbtNF555555555FNuuuuuuvvvhllttwwwwwwwwwKO\nOttbbbbbccccccccccccccccccNN5555555NNccccbbbbbbbbbbbbbbbbbbbbbbbbtttNN5555555NNuuuuuuuvvvhltttwwwwwwwwwKO\nOttbbbbbbcccccccccccccccccccNNNNNNNcccccbbbbbbbbbbbbbbbbbbbbbbbbttttttNNNNNNNuuuuuuuuvvvvvtttwwwwwwwwwwKO\nOttbbbbbbcccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwKO\nOttbbbbbbbccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwwKO\nOutbbbbbbbccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttuuuuuuuuuvvvvvvwwwwwwwwwwwwwwKO\nOuttbbbbbbbccccccc0c0cccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttuuuuuuuuuuv0v0vwwwwwwwwwwwwwwwKO\nOuttbbbbbbbcccccc0c0cccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttuuuuuuuuuuvvv0v0wwwwwwwwwwwwwwwKO\nOuttbbbbbbbbbbcccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttNttttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwKO\nOuttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttNtttttuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwKO\nOKtttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNbbbbbbbbbbbbbbbbtttttttNtttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwKO\n.OutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNbbbbbbbbbbbbbbbttttttNNtttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwKO\n.OutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNbbbbbbbbbbbbttttttNNttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwKO\n.OuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNbbbbbbbbbtttttNNNttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwKO\n.OKutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNTTSbbttttNNNTttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwKO\n..OuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNTNNNNNNNNNtttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwKO\n..OuuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNNNNNNNMtttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwKO\n..OKuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttMMMMMMMtttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwKO\n...OuutttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttttttuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwKO\n...OKuutttttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttttttuuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwKO\n....OKuutttttttttbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttttttuuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwKO\n.....OuuuuttttttttttbbbbbbbbbbbbbbbbbttttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwKO\n.....OKKuuuutttttttttttttbtttbbbtbbttttttttttttttttttttuuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwKKO\n......OOKKuuuuutttttttttttttttttttttttttttttttttttttttuuuuuuuuuuuuuuvvvvwwwwwwwwwwwwwwwwwwwwwwwKKOO\n........OOKKuuuuutttttttttttttttttttttttttttttttttttuuuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwwwwwwwKKOO\n..........OOKKKuuuuuuutttttttttttttttttttttttttttuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwwKKKOO\n............OOOKKuucucuuuuuuutuuuttuutttuuuuuuuuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwKKOOO\n...............OOKKKcccccutttuuuuuuuuuuuuuuuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwwKKKOO\n.................OOOKKcccccccttttuuutuuuuuuuuuuuuuuvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwKKOOO\n....................OOKKKcccccccctttttttttttuuvvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwKKKOO\n......................OOOKKKKccccccccttttttttttttttwwwwwwwwwwwwwwwwwwwwwwwwwKKKKOOO\n.........................OOOOKKKKccwwcccwwwwtwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKOOOO\n.............................OOOOKKKKwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKOOOO\n.................................OOOOKKKKKKKwwwwwwwwwwwwwwwwwKKKKKKKOOOO\n.....................................OOOOOOOKKKKKKKKKKKKKKKKKOOOOOOO\n............................3...11111111222222222222222222222222211111111\n.............................11111111112222222222222222222222222221111113111\n.................................111111111111133333333333331111111111111\n......................................11111111111111111111111111111\n.............................................111111111111111"],[1,34,24,"..............................R\n............................RRzRR\n...........................RzzzzYR\n...........................RzZzYYR\n..........................RzZzYYggR\n................R..........RzYYggR........R\n...............RzR.........RYYgggR.......RzR\n...R..........RZzYR........RZzgygR......RZzYR....R\n..RzR........RzzYYgR.......RZzYygR.....RzzYYgR..RzR\n.RZzYR........RYYgR.......RZzYYyygR.....RYYgYgRRZzYR\nRzzYYgR.......RzggR.......RZzYYyygR......RgzYgRzzYYgR..RRR\n.RYYggR......RZzYygR.....RZZzYYyyggR.....RZzYygRYYgR..RzYgR\n..RgYgR......RZzYygR.....RZZzYYyyggR.....RZzYygRRgR...RzYgR\n...RzYgR....RZzYYyygR....RZZzYYyyggR....RZzYYyygRR...RzYgR\n..RZzYygR...RZzYYyygR...RZZzYYYYyyggR...RZzYYyygR...RZzYygR\n...RZzYygR.RZZzYYyyggR.RRZZzYYYYyyggRR.RZZzYYyyggR.RZzYygR\n..RZzYYyygR.RZZzYYyyggREZZzzYYYYyyyggERZZzYYyyggR.RZzYYyygR\n..RZzYYyygRRZZzYYYYyyggEZZzzYYYYyyyggEZZzYYYYyyggRRZzYYyygR\n..RZzYYyygREZZzYYYYyyggeZZzzYYYYyyyggrZZzYYYYyyggERZzYYyygR\n..RZZzYYyyggZZzYYYYyyggZZzzzYYYYyyyyggZZzYYYYyyggZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyZZR\n..RzzZZZZyggzzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyyZZzZZZZzzR\n.RZYYzzzzZZZZzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyZZZZzzzzYYgR\n..RYYYYYYzzzzZZZZYYyyyyggzzYYYYYyyyyZZzzzYYYZZZZzzzzYYYYYYR\n..RYRCCCRYYYYzzzzZZZZZZZggzYYYYYYyyZZZZZZZZZzzzzYYYYRCCCRYR\n..RRCCCCCRYYYYYYYzzzzzzzZZZZZZZZZZZZZzzzzzzzYYYYYYYRCCCCCRR\n..RCCWXXxxYRFFFRYYYYYYYYzzzzzzzzzzzzzYYYYYYYYRFFFRYCCWXXxxR\n..RCCXXXxxRFFFFFRYYYYYYYYYYYYYAYYYYYYYYYYYYYRFFFFFRCCXXXxxR\n..RxxxxxxxFFWDDddYYYYYYYYYYYYAWaYYYYYYYYYYYYFFWDDddxxxxxxxR\n..RRxxxxxRFFDDDddyyyyyyyYYYYAWBBaYYYYyyyyyyyFFDDDddRxxxxxRR\n..RGRxxxRzdddddddyyyyyyyyyyAWBBAAayyyyyyyyyydddddddzRxxxRGR\n..RGGGGGGZRdddddRyyyyyyyyyAWBBAAAAayyyyyyyyyRdddddRZGGGGGGR\n...RRGGGGGGRdddRgggzggggyyyABAAAAayyyggggzgggRdddRGGGGGGRR\n.....RRRRGGGGGGGGggZggggzgggAAAAagggzggggZggGGGGGGGGRRRR\n.........RRRRGGGGGGGGGGGZggggAAaggggZGGGGGGGGGGGRRRR\n.............RRRRGGGGGGGGGGGGGAGGGGGGGGGGGGGRRRR\n.................RRRRRRRGGGGGGGGGGGGGRRRRRRR\n........................RRRRRRRRRRRRR"]],"cb":61,"gl":[[0,-5],[-17,-7],[17,-7],[-24,-9],[24,-9]]},"idle3":{"L":[[0,13,54,".........................O...................................................O\n.......................OOtuuuu...........................................uuuuKOO\n......................Otttttttuuuu...................................uuuuuuuvvwKO\n....................OOcccctttttthWuuuu...........................uuuutttttuuuuvvKOO\n...................Occcccccccctthlltttuuuuuuu.............uuuuuuuttttttttttuuuvvwwKO\n..................OccccccccccccchltttttttttttuuuuuuuuuuuuutttttttttttbbbttttuuuuvwwKO\n.................OccccccccccccccctttcctttttttttttttttttttttttttttbbbbbbbtttttuuuvvwwKO\n................OcccccccccccccccccccccccccccctttttttttttttcccbbbbbbbbbbbbtttttuuuvvwwKO\n...............OccccccccccccccccccccccccccccccccccccccccccccbbbbbbbbbbbWhbttttuuuuvvwwKO\n..............OcccccccccccccccccccchhhccccccccccccccccccccccbbbbbbbbbbbhmlbtttttuuuvwwwKO\n.............OccccccccccccccccchhhhhhhccccccccccccccccccccccbbbbbbbbbbbblbbtttttuuuuvwwwKO\n............ObccccccccccccccchhhhhhmmmccccccccccccccccccccccbbbbbbbbbbbbbbbttttttuuuvvwwwKO\n...........ObcccccccccccccchhWWWmmmmmmccccccccccccccccccccccbbbbbbbbbbbbbbbttttttuuuuvwwwwKO\n..........ObccccccccccccchhhWWWWmmllllccccccccccccccccccccccbbbbbbbbbbbbbbbtttttttuuuvvwwwwKO\n.........ObcccccccccccchhhhmmWWhlllllccccccccccccccccccccccbbbbbbbbbbbbbbbbttttttttuuuvvwwwwKO\n.........ObcccccccccJJJhhmmmmllllllccccccccccccccccccccccccbbbbbbbbbbbbbbbbtttttJJJuuuvvwwwwKO\n........ObccccccccccNNNJJJmmlllcccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbttJJJNNNuuuuvwwwwwKO\n.......ObbccccccccccNNNNNNJJJJccccccccccccccccccccccccccccbbbbbbbbbbbbbbbJJJJNNNNNNuuuuvvwwwwwKO\n.......ObbccccccccchNNNNNNNNNNJJJcccccccccccccccccccccccccbbbbbbbbbbbbJJJNNNNNNNNNNuuuuvvwwwwwKO\n......ObbccccccccchhNNNNNNNNNNNNNJJJcccccccccccccccccccccbbbbbbbbbbJJJNNNNNNNNNNNNNhuuuuvwwwwwwKO\n.....ObbccccccccchhhmmlNNNNNNNNNNNNNJJJccccccccccccccccccbbbbbbbJJJNNNNNNNNNNNNNhWlltuuuvvwwwwwwKO\n.....ObbcccccccchhhmmmllccNNNNNNNNNNNNNJJcccccccccccccccbbbbbbJJNNNNNNNNNNNNNttthllttuuuvvwwwwwwKO\n....ObbbcccccccchhmmmllcccccccNNNNNNNNNNNcccccccccccccccbbbbbbNNNNNNNNNNNttttttthltttuuuuvwwwwwwwKO\n....ObbbcccccchhhhmmllccNccccccccNNNNNNNNccccccccccccccbbbbbbbNNNNNNNNbbbtttttNtttttuuuuvvwwwwwwwKO\n....ObbbccccchWWllmlllcNFNNNNcccccccNNNNNcccccccccccccbbbbbbbbNNNNNbbbbbttNNNNFNttuuuuuuvvwwwwwwwKO\n...ObbbccccchWlllltllcNfffffFNNNNccccccNNcccccccccccccbbbbbbbbNNbbbbbbNNNNfffffFNuuuuuuuuvvwwwwwwwKO\n...ObbbccccchllllttlccNffff5555IINNNNccccccccccccccccbbbbbbbbbbbbbNNNN555IIIfffFNuuuuuuuuvvwwwwwwwKO\n..OtbbbccccchllltttlcNffff5566666IIfFNNcccccccccccccbbbbbbbbbbbbNNff5566666IIfffFNuuuuuuvvvwwwwwwwwKO\n..ObbbbcccccchltttcccNfff566IIIII66IffFNccccccccccccbbbbbbbbbbbNfff566IIIII66IffFNuuuuuuvvvwwwwwwwwKO\n..ObbbbccccccctttccccNff556IWWWIII6IIfFNcccccccccccbbbbbbbbbbbbNff556IWWWIII6IIfFNuuuuuuvvvwwwwwwwwKO\n..ObbbbcccccccccccccNFff56IWWW4IIII6IffFNcccccccccbbbbbbbbbbbbNFff56IWWW4IIII6IffFNuuuuuvvvwwwwwwwwKO\n.OtbbbbccccccccccccccNff56IIIW44III65fFNcccccccccbbbbbbbbbbbbbbNff56IIIW44III65fFNuuuuuvvvvwwwwwwwwwKO\n.OtbbbbccccccccccccccNf555II44444II555FNccccccccbbbbbbbbbbbbbbbNf555II44444II555FNuuuuuvvvvwwwwwwwwwKO\n.OtbbbbccccccccccccccNFf55III444III55fFNcccccccbbbbbbbbbbbbbbbbNFf55III444III55fFNuuuuvvvvvwwwwwwwwwKO\n.ObbbbbbccccccccccccccNf557777477ff55FNcccccccbbbbbbbbbbbbbbbbbbNf557777477ff55FNuuuuuvvvvvwwwwwwwwwKO\nOtbbbbbcccccccccccccccNF555777777f555FNccccccbbbbbbbbbbbbbbbbbbbNF555777777f555FNuuuuuvvvhhhwwwwwwwwwKO\nOtbbbbbccccccccccccccccNF55577777555FNccccccbbbbbbbbbbbbbbbbbbbbbNF55577777555FNuuuuuvvvhWlltwwwwwwwwKO\nOtbbbbbbccccccccccccccccNF555555555FNccccccbbbbbbbbbbbbbbbbbbbbbbtNF555555555FNuuuuuuvvvhllttwwwwwwwwKO\nOtbbbbbbcccccccccccccccccNN5555555NNcccccbbbbbbbbbbbbbbbbbbbbbbbtttNN5555555NNuuuuuuvvvvhltttwwwwwwwwKO\nOttbbbbbcccccccccccccccccccNNNNNNNccccccbbbbbbbbbbbbbbbbbbbbbbbttttttNNNNNNNuuuuuuuuvvvvvtttwwwwwwwwwKO\nOttbbbbbbcccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttuuuuuuuuuvvvvvwwwwwwwwwwwwwKO\nOttbbbbbbccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwKO\nOttbbbbbbbcccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuvvvvvwwwwwwwwwwwwwwKO\nOutbbbbbbbccccccc0c0cccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuuv0v0vwwwwwwwwwwwwwwKO\nOuttbbbbbbbccccc0c0ccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuuvvv0v0wwwwwwwwwwwwwwKO\nOuttbbbbbbbcccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwKO\nOuttbbbbbbbbbbcccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttNttttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwKO\nOuttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttNtttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwKO\nOKtttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNbbbbbbbbbbbbbbbbtttttttNtttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwKO\n.OutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNbbbbbbbbbbbbbbbttttttNNtttttuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwKO\n.OutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNbbbbbbbbbbbbttttttNNttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwKO\n.OuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNbbbbbbbbbtttttNNNttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwKO\n.OKutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNTTSbbttttNNNTttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwKO\n..OuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNTNNNNNNNNNtttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwKO\n..OuuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNNNNNNNMtttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwKO\n..OKuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttMMMMMMMtttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwKO\n...OuuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwKO\n...OKuttttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwKO\n....OuuuttttttbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttttttuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwKO\n....OKuutttttttttbbbbbbbbbbbbbbbbbbbbbttttttttttttttttttuuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwKO\n.....OuuuuttttttttttttbbbbbbbbbbbbbttttttttttttttttttttuuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwKO\n.....OKKuuuuttttttttttttttttbtttttttttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwKKO\n......OOKKuuuuttttttttttttttttttttttttttttttttttttttuuuuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwwwwwwKKOO\n........OOKKuuuuuuutttttttttttttttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwKKOO\n..........OOKKuuuuuuuuttuttttttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwwKKOO\n............OOKKKuuuucuuuuuuuuuuttuuutuuuuuuuuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwKKKOO\n..............OOOKKccccccuttuuuuuuuuuuuuuuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwKKOOO\n.................OOKKKccccccttttuuuutuuuuuuuuuuuuuvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwKKKOO\n...................OOOKKKccccccctttttttttttuvvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwKKKOOO\n......................OOOKKKcccccccccttttttttttttwwwwwwwwwwwwwwwwwwwwwwwwwwKKKOOO\n.........................OOOKKKKccwwwccwwwwtwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKOOO\n............................OOOOKKKKKwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKKOOOO\n................................OOOOOKKKKKKwwwwwwwwwwwwwwwwwKKKKKKOOOOO\n.....................................OOOOOOKKKKKKKKKKKKKKKKKOOOOOO\n...........................3...11111111222222222222222222222222211111111\n............................11111111112222222222222222222222222221111113111\n................................111111111111133333333333331111111111111\n.....................................11111111111111111111111111111\n............................................111111111111111"],[1,34,20,"..............................R\n............................RRzRR\n...........................RzzzzYR\n...........................RzZzYYR\n..........................RzZzYYggR\n................R..........RzYYggR........R\n...............RzR.........RYYgggR.......RzR\n...R..........RZzYR........RZzgygR......RZzYR....R\n..RzR........RzzYYgR.......RZzYygR.....RzzYYgR..RzR\n.RZzYR........RYYgR.......RZzYYyygR.....RYYgYgRRZzYR\nRzzYYgR.......RzggR.......RZzYYyygR......RgzYgRzzYYgR..RRR\n.RYYggR......RZzYygR.....RZZzYYyyggR.....RZzYygRYYgR..RzYgR\n..RgYgR......RZzYygR.....RZZzYYyyggR.....RZzYygRRgR...RzYgR\n...RzYgR....RZzYYyygR....RZZzYYyyggR....RZzYYyygRR...RzYgR\n..RZzYygR...RZzYYyygR...RZZzYYYYyyggR...RZzYYyygR...RZzYygR\n...RZzYygR.RZZzYYyyggR.RRZZzYYYYyyggRR.RZZzYYyyggR.RZzYygR\n..RZzYYyygR.RZZzYYyyggREZZzzYYYYyyyggERZZzYYyyggR.RZzYYyygR\n..RZzYYyygRRZZzYYYYyyggEZZzzYYYYyyyggEZZzYYYYyyggRRZzYYyygR\n..RZzYYyygREZZzYYYYyyggeZZzzYYYYyyyggrZZzYYYYyyggERZzYYyygR\n..RZZzYYyyggZZzYYYYyyggZZzzzYYYYyyyyggZZzYYYYyyggZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyZZR\n..RzzZZZZyggzzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyyZZzZZZZzzR\n.RZYYzzzzZZZZzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyZZZZzzzzYYgR\n..RYYYYYYzzzzZZZZYYyyyyggzzYYYYYyyyyZZzzzYYYZZZZzzzzYYYYYYR\n..RYRCCCRYYYYzzzzZZZZZZZggzYYYYYYyyZZZZZZZZZzzzzYYYYRCCCRYR\n..RRCCCCCRYYYYYYYzzzzzzzZZZZZZZZZZZZZzzzzzzzYYYYYYYRCCCCCRR\n..RCCWXXxxYRFFFRYYYYYYYYzzzzzzzzzzzzzYYYYYYYYRFFFRYCCWXXxxR\n..RCCXXXxxRFFFFFRYYYYYYYYYYYYYAYYYYYYYYYYYYYRFFFFFRCCXXXxxR\n..RxxxxxxxFFWDDddYYYYYYYYYYYYAWaYYYYYYYYYYYYFFWDDddxxxxxxxR\n..RRxxxxxRFFDDDddyyyyyyyYYYYAWBBaYYYYyyyyyyyFFDDDddRxxxxxRR\n..RGRxxxRzdddddddyyyyyyyyyyAWBBAAayyyyyyyyyydddddddzRxxxRGR\n..RGGGGGGZRdddddRyyyyyyyyyAWBBAAAAayyyyyyyyyRdddddRZGGGGGGR\n...RRGGGGGGRdddRgggzggggyyyABAAAAayyyggggzgggRdddRGGGGGGRR\n.....RRRRGGGGGGGGggZggggzgggAAAAagggzggggZggGGGGGGGGRRRR\n.........RRRRGGGGGGGGGGGZggggAAaggggZGGGGGGGGGGGRRRR\n.............RRRRGGGGGGGGGGGGGAGGGGGGGGGGGGGRRRR\n.................RRRRRRRGGGGGGGGGGGGGRRRRRRR\n........................RRRRRRRRRRRRR"]],"cb":57,"gl":[[0,-5],[-17,-7],[17,-7],[-24,-9],[24,-9]]},"squash":{"L":[[0,7,67,".............................O.......................................................O\n...........................OOuuu...................................................uuKOO\n.........................OOcctttuuuu...........................................uuuuuuvvKOO\n.......................OOcccctttttttuuuu...................................uuuuttuuuuuvvwKOO\n.....................OOccccccccctttttthluuuu...........................uuuuttttttttuuuuuvvwKOO\n...................OOcccccccccccccccttttttttuuuuuuu.............uuuuuuutttttttttttttuuuuvvvwwKOO\n.................OOccccccccccccccccccccctttttttttttuuuuuuuuuuuuutttttttttttbbbbbttttttuuuuvvwwwKOO\n................OccccccccccccccccccccccccccctttttttttttttttttttttttttttbbbbbbbbbttttttuuuuvvvwwwwKO\n...............OcccccccccccccccccccccccchhccccccccctttttttttttttccccbbbbbbbbbbbWhbttttttuuuuvvwwwwKO\n.............OOccccccccccccccccccchhhhhhhhcccccccccccccccccccccccccbbbbbbbbbbbbhmlbtttttuuuuvvvwwwwKOO\n............ObbcccccccccccccccchWWWhhhhmmmcccccccccccccccccccccccccbbbbbbbbbbbbblbbtttttttuuuuvvwwwwwKO\n...........ObcccccccccccccJJchhWWWWmmmmmmmcccccccccccccccccccccccccbbbbbbbbbbbbbbbbbtttJJtuuuuvvvwwwwwKO\n..........ObccccccccccccccNNJJJmWWhmmmmlllccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbJJJNNttuuuuuvvwwwwwKO\n.........ObbcccccccccccchhNNNNNJJmllllllccccccccccccccccccccccccccbbbbbbbbbbbbbbbbJJNNNNNtttuuuuvvwwwwwwKO\n........ObbcccccccccccchhhNNNNNNNJJJllcccccccccccccccccccccccccccbbbbbbbbbbbbbbJJJNNNNNNNhttuuuuuvvwwwwwwKO\n.......ObbccccccccccchhhhmNNNNNNNNNNJJcccccccccccccccccccccccccccbbbbbbbbbbbbJJNNNNNNNNNNltttuuuuuvvwwwwwwKO\n......ObbccccccccccchhhmmmmlNNNNNNNNNNJJJcccccccccccccccccccccccbbbbbbbbbbJJJNNNNNNNNNNllttttuuuuuvvwwwwwwwKO\n......ObbcccccccccchhhmmmllllccNNNNNNNNNNJJccccccccccccccccccccbbbbbbbbbJJNNNNNNNNNNtthltttttuuuuuuvvwwwwwwKO\n.....ObbbccccccccchhhmmmlllccccccNNNNNNNNNNJJccccccccccccccccccbbbbbbbJJNNNNNNNNNNttttttttttuuuuuuuvvwwwwwwwKO\n....ObbbccccccccchhhmmlllcccccccccccNNNNNNNNNJJcccccccccccccccbbbbbbJJNNNNNNNNNbbbttttttttttuuuuuuuuvvwwwwwwwKO\n....ObbbcccccccchhhmhhhlcccccNNNNcccccNNNNNNNNNccccccccccccccbbbbbbbNNNNNNNNNbbbbtNNNNttttttuuuuuuuuvvwwwwwwwKO\n...ObbbccccccccchhmhWWllccccNfffFNNNcccccNNNNNNcccccccccccccbbbbbbbbNNNNNNbbbbbNNNfffFNttttuuuuuuuuuvvwwwwwwwwKO\n...ObbbbccccccchhmhWlllltcccNffff555NNNccccNNNNccccccccccccbbbbbbbbbNNNNbbbbNNNIIIfffFNttttuuuuuuuuvvvwwwwwwwwKO\n..ObbbbcccccccchhmhllllttccNffff5566666NNNcccNNcccccccccccbbbbbbbbbbNNbbbNNN66666IIfffFNttuuuuuuuuuvvvvwwwwwwwwKO\n..ObbbbccccccccccchllltttccNfff566IIIII66INNcccccccccccccbbbbbbbbbbbbbbNN566IIIII66IffFNttuuuuuuuuuvvvvwwwwwwwwKO\n.OtbbbbcccccccccccchltttcccNff556IWWWIII6IIFNNccccccccccbbbbbbbbbbbbbNNf556IWWWIII6IIfFNtuuuuuuuuuvvvvvwwwwwwwwwKO\n.ObbbbbccccccccccccctttcccNFff56IWWW4IIII6IffFNccccccccbbbbbbbbbbbbbNFff56IWWW4IIII6IffFNuuuuuuuuuvvvvvwwwwwwwwwKO\n.ObbbbbccccccccccccccccccccNff56IIIW44III65fFNcccccccbbbbbbbbbbbbbbbbNff56IIIW44III65fFNuuuuuuuuuvvvvvwwwwwwwwwwKO\nOtbbbbbccccccccccccccccccccNf555II44444II555FNccccccbbbbbbbbbbbbbbbbbNf555II44444II555FNuuuuuuuuuvvvvvwwwwwwwwwwwKO\nOtbbbbbccccccccccccccccccccNFf55III444III55fFNcccccbbbbbbbbbbbbbbbbbbNFf55III444III55fFNuuuuuuuuvvvvvvwwwwwwwwwwwKO\nOtbbbbbcccccccccccccccccccccNf557777477ff55FNccccbbbbbbbbbbbbbbbbbbbbbNf557777477ff55FNuuuuuuuuhhhvvvwwwwwwwwwwwwKO\nOtbbbbbbccccccccccccccccccccNF555777777f555FNccbbbbbbbbbbbbbbbbbbbbbbbNF555777777f555FNuuuuuuuhWlltvvwwwwwwwwwwwwKO\nOtbbbbbbcccccccccccccccccccccNF55577777555FNccbbbbbbbbbbbbbbbbbbbbbbbbbNF55577777555FNuuuuuuuuhllttvwwwwwwwwwwwwwKO\nOtbbbbbbbcccccccccccccccccccccNF555555555FNcbbbbbbbbbbbbbbbbbbbbbbbbbbttNF555555555FNuuuuuuuuuhltttwwwwwwwwwwwwwwKO\nOttbbbbbbccccccccccccccccccccccNN5555555NNbbbbbbbbbbbbbbbbbbbbbbbbbbbttttNN5555555NNuuuuuuuuuvvtttvwwwwwwwwwwwwwwKO\nOttbbbbbbbcccccccccccccccccccccccNNNNNNNbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttNNNNNNNuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwKO\nOttbbbbbbbccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwKO\nOtttbbbbbbbccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwKO\nOtttbbbbbbbbbbcccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwKO\nOuttbbbbbbbbbbbbbbbbbbb0b0bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttuuuuuuuuuuuu0v0vvvwwwwwwwwwwwwwwwwwwKO\nOutttbbbbbbbbbbbbbbbbb0b0bbbbbbbbbbbbbbbbbbNNNNbbbbbbbbbbbbbbttttttNNNtNttttuuuuuuuuuuuuvv0v0vwwwwwwwwwwwwwwwwwwwKO\nOKtttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbSTTNNNbbbbbbbbbtttttNNNTSTtttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwKO\n.OutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbSTTTTTNNNNNNNNNNNNNNTTTTSTtttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwKO\n.OuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNTTTSTTTTTSTTTTTSTTTTNNNttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwKO\n.OKuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNSTTTTTSTTTTTSTNNNttttuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwwKO\n..OuuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbTbbbNNNNNNNNNNNNNNttttTuuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwwKO\n..OKutttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbTbbbMMMMMMMMMMMMMMttttTuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwKO\n...OKutttttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbTtttNNNNNNNNNNNNNNttuuTuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwKO\n....OKuuttttttttttttbbbbbbbbbbbbbbbbbbbbbbbbbtStttttttttttttttttuuuuSuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwKO\n.....OuuuuttttttttttttttbbttbbbbbbbbbbbbbttttttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwwwKO\n.....OKKuuuuuttttttttttttttttttttttttttttttttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwwwwKKO\n......OOKKuuuuuuuttttttttttttttttttttttttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKOO\n........OOKKKuuuuuuuuuuutttttttttttttttttttttttttttuuuuuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKOO\n..........OOOKKKKuuuuuucuuuuuuuuutuuuuutuuuuuuuuuuuuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKOOO\n.............OOOOKKKuccccccctttttuuuuuuuuuuuuuuuuuuuuuuuuuvvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKOOOO\n.................OOOKKKKcccccccccttttttttttttttuuuuuvvvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKOOO\n....................OOOOKKKKcccccccccccttttttttttttttttttwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKOOOO\n........................OOOOKKKKKcccccccccccccwttttwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKKOOOO\n............................OOOOOKKKKKKwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKKKOOOOO\n.................................OOOOOOKKKKKKKKwwwwwwwwwwwwwwwwwwwwwKKKKKKKKOOOOOO\n.......................................OOOOOOOOKKKKKKKKKKKKKKKKKKKKKOOOOOOOO\n..............................3...11111111122222222222222222222222222222111111111\n...............................11111111111122222222222222222222222222222111111131111\n....................................1111111111111113333333333333111111111111111\n..........................................1111111111111111111111111111111\n.................................................11111111111111111"],[1,34,34,"..............................R\n............................RRzRR\n...........................RzzzzYR\n...........................RzZzYYR\n..........................RzZzYYggR\n................R..........RzYYggR........R\n...............RzR.........RYYgggR.......RzR\n...R..........RZzYR........RZzgygR......RZzYR....R\n..RzR........RzzYYgR.......RZzYygR.....RzzYYgR..RzR\n.RZzYR........RYYgR.......RZzYYyygR.....RYYgYgRRZzYR\nRzzYYgR.......RzggR.......RZzYYyygR......RgzYgRzzYYgR..RRR\n.RYYggR......RZzYygR.....RZZzYYyyggR.....RZzYygRYYgR..RzYgR\n..RgYgR......RZzYygR.....RZZzYYyyggR.....RZzYygRRgR...RzYgR\n...RzYgR....RZzYYyygR....RZZzYYyyggR....RZzYYyygRR...RzYgR\n..RZzYygR...RZzYYyygR...RZZzYYYYyyggR...RZzYYyygR...RZzYygR\n...RZzYygR.RZZzYYyyggR.RRZZzYYYYyyggRR.RZZzYYyyggR.RZzYygR\n..RZzYYyygR.RZZzYYyyggREZZzzYYYYyyyggERZZzYYyyggR.RZzYYyygR\n..RZzYYyygRRZZzYYYYyyggEZZzzYYYYyyyggEZZzYYYYyyggRRZzYYyygR\n..RZzYYyygREZZzYYYYyyggeZZzzYYYYyyyggrZZzYYYYyyggERZzYYyygR\n..RZZzYYyyggZZzYYYYyyggZZzzzYYYYyyyyggZZzYYYYyyggZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyZZR\n..RzzZZZZyggzzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyyZZzZZZZzzR\n.RZYYzzzzZZZZzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyZZZZzzzzYYgR\n..RYYYYYYzzzzZZZZYYyyyyggzzYYYYYyyyyZZzzzYYYZZZZzzzzYYYYYYR\n..RYRCCCRYYYYzzzzZZZZZZZggzYYYYYYyyZZZZZZZZZzzzzYYYYRCCCRYR\n..RRCCCCCRYYYYYYYzzzzzzzZZZZZZZZZZZZZzzzzzzzYYYYYYYRCCCCCRR\n..RCCWXXxxYRFFFRYYYYYYYYzzzzzzzzzzzzzYYYYYYYYRFFFRYCCWXXxxR\n..RCCXXXxxRFFFFFRYYYYYYYYYYYYYAYYYYYYYYYYYYYRFFFFFRCCXXXxxR\n..RxxxxxxxFFWDDddYYYYYYYYYYYYAWaYYYYYYYYYYYYFFWDDddxxxxxxxR\n..RRxxxxxRFFDDDddyyyyyyyYYYYAWBBaYYYYyyyyyyyFFDDDddRxxxxxRR\n..RGRxxxRzdddddddyyyyyyyyyyAWBBAAayyyyyyyyyydddddddzRxxxRGR\n..RGGGGGGZRdddddRyyyyyyyyyAWBBAAAAayyyyyyyyyRdddddRZGGGGGGR\n...RRGGGGGGRdddRgggzggggyyyABAAAAayyyggggzgggRdddRGGGGGGRR\n.....RRRRGGGGGGGGggZggggzgggAAAAagggzggggZggGGGGGGGGRRRR\n.........RRRRGGGGGGGGGGGZggggAAaggggZGGGGGGGGGGGRRRR\n.............RRRRGGGGGGGGGGGGGAGGGGGGGGGGGGGRRRR\n.................RRRRRRRGGGGGGGGGGGGGRRRRRRR\n........................RRRRRRRRRRRRR"]],"cb":71,"gl":[[0,-5],[-17,-7],[17,-7],[-24,-9],[24,-9]]},"jump":{"L":[[0,19,40,".......................OOuuu...................................uuKOO\n......................Otttttuuuu...........................uuuuuuuvKO\n.....................Occttttttttuuuuuuu.............uuuuuuutttttuuuvKO\n....................OccccccctttttttttttuuuuuuuuuuuuuttttttttttttuuuuvKO\n...................OcccccccccccctttttttttttttttttttttttttttbbbttttuuuvKO\n.................OOcccccccccccccccccccctttttttttttttccbbbbbbbbbtttuuuvvKOO\n................OcccccccccchhhccccccccccccccccccccccccbbbbbbbbbtttttuuvwwKO\n...............OcccccccccchWlltcccccccccccccccccccccccbbbbbbbbbbttttuuuvwwKO\n...............OcccccccccchllttcccccccccccccccccccccccbbbbbbbbbbbttttuuvvwKO\n..............OccccccccccchltttcccccccccccccccccccccccbbbbbbbbbbbbtttuuuvwwKO\n.............OccccccccccccctttccccccccccccccccccccccccbbbbbbbbbbbbttttuuuvwwKO\n............OccccccccccccccccccccccccccccccccccccccccbbbbbbbbbWhbbbttttuuvvwwKO\n...........ObccccccccccccccccchhhccccccccccccccccccccbbbbbbbbbhmlbbttttuuuvwwwKO\n...........OccccccccccccccchhhhhhhcccccccccccccccccccbbbbbbbbbblbbbttttuuuvwwwKO\n..........ObccccccccccccchhhhhmmmmcccccccccccccccccccbbbbbbbbbbbbbbtttttuuvvwwwKO\n.........ObccccccccccccchhhmmmmmmccccccccccccccccccccbbbbbbbbbbbbbbtttttuuuvwwwwKO\n.........ObccccccccccchhhWWWmmlllccccccccccccccccccccbbbbbbbbbbbbbbtttttuuuvwwwwKO\n........ObccccccccccchhhWWWWllllccccccccccccccccccccbbbbbbbbbbbbbbbttttttuuuvwwwwKO\n.......ObccccccccccchhhmmWWhllccccccccccccccccccccccbbbbbbbbbbbbbbtttttttuuuvvwwwwKO\n.......ObcccccccccchhhmmmlllccccccccccccccccccccccccbbbbbbbbbbbbbbtttttttuuuvvwwwwKO\n......ObbccccccccchhhmmllllcccccccccccccccccccccccccbbbbbbbbbbbbbbttttttttuhhhwwwwwKO\n......ObbcccccccchhhmmlllccccccccccccccccccccccccccbbbbbbbbbbbbbbbtttttttthWlltwwwwKO\n.....ObbccccccJJJhhmmmllcccccccccccccccccccccccccccbbbbbbbbbbbbbbbtttttttuJJJttwwwwwKO\n.....ObbccccccNNNJJJmllccccccccccccccccccccccccccccbbbbbbbbbbbbbbbtttttJJJNNNttwwwwwKO\n.....ObbccccccNNNNNNJJJJccccccccccccccccccccccccccbbbbbbbbbbbbbbbttJJJJNNNNNNtvwwwwwKO\n....ObbcccccccNNNNNNNNNNJJJcccccccccccccccccccccccbbbbbbbbbbbbbbJJJNNNNNNNNNNuvwwwwwwKO\n....ObbccccccchhmNNNNNNNNNNJJJccccccccccccccccccccbbbbbbbbbbbJJJNNNNNNNNNNuuuuvwwwwwwKO\n...ObbbccccccchhmmllNNNNNNNNNNJJJccccccccccccccccbbbbbbbbbJJJNNNNNNNNNNttuuuuuvvwwwwwwKO\n...ObbbchhhcchhmmmllccccNNNNNNNNNJJccccccccccccccbbbbbbbJJNNNNNNNNNttttttuuuuuvvwwwwwwKO\n...ObbbhWWllchhmmllccccccccNNNNNNNNcccccccccccccbbbbbbbbNNNNNNNNttttttttuuuuuuvvwwwwwwKO\n..ObbbhWllllthmmmlNNccccccccccNNNNNcccccccccccccbbbbbbbbNNNNNbbbtttttttNNuuuuuvvwwwwwwwKO\n..ObbbhlllltthmmlNfFNNNNcccccccccNNccccccccccccbbbbbbbbbNNbbbbbttttNNNNfFNuuuuvvwwwwwwwKO\n..ObbbhlllttthmmNffffffFNNNNcccccccccccccccccccbbbbbbbbbbbbbbbbNNNNffffffFNuuuvvwwwwwwwKO\n..ObbbchlttthhmmNffff6666666NNNNNcccccccccccccbbbbbbbbbbbbNNNNN6666666fffFNuuuvvwwwwwwwKO\n.OtbbbcctttccccNffff666666666fffFNcccccccccccbbbbbbbbbbbbNffff666666666fffFNuuvvwwwwwwwwKO\n.ObbbbcccccccccNfff66655555666ffFNcccccccccccbbbbbbbbbbbbNfff66655555666ffFNuuvvwwwwwwwwKO\n.ObbbbcccccccccNff6665WWW555666fFNccccccccccbbbbbbbbbbbbbNff6665WWW555666fFNuuvvwwwwwwwwKO\n.ObbbbccccccccNFff665WWW5555566ffFNcccccccccbbbbbbbbbbbbNFff665WWW5555566ffFNvvvwwwwwwwwKO\n.ObbbbbccccccccNff66555W4455566fFNcccccccccbbbbbbbbbbbbbbNff66555W4455566fFNuvvvwwwwwwwwKO\nOtbbbbcccccccccNf666555444555666FNccccccccbbbbbbbbbbbbbbbNf666555444555666FNuvvvwwwwwwwwwKO\nOtbbbbcccccccccNFf6655544455566fFNcccccccbbbbbbbbbbbbbbbbNFf6655544455566fFNuvvvwwwwwwwwwKO\nOtbbbbccccccccccNf665555555ff66FNccccccccbbbbbbbbbbbbbbbbbNf665555555ff66FNuvvvvwwwwwwwwwKO\nOtbbbbbcccccccccNF666555555f666FNcccccccbbbbbbbbbbbbbbbbbbNF666555555f666FNuvvvvwwwwwwwwwKO\nOtbbbbbccccccccccNF66655555666FNcccccccbbbbbbbbbbbbbbbbbbbtNF66655555666FNuuvvvvwwwwwwwwwKO\nOtbbbbbcccccccccccNF666666666FNcccccccbbbbbbbbbbbbbbbbbbbbttNF666666666FNuuvvvvvwwwwwwwwwKO\nOtbbbbbccccccccccccNN6666666NNcccccccbbbbbbbbbbbbbbbbbbbbttttNN6666666NNuuuvvvvwwwwwwwwwwKO\nOtbbbbbbcccccccccccccNNNNNNNccccccccbbbbbbbbbbbbbbbbbbbbbttttttNNNNNNNuuuuuvvvvwwwwhhhwwwKO\nOtbbbbbbcccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbttttttttttuuuuuuuuvvvvvwwwhWlltwwKO\nOtbbbbbbccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbtttttttttttuuuuuuuuvvvvwwwwhllttwwKO\nOtbbbbbbbccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbttttttttttuuuuuuuuvvvvvwwwwhltttwwKO\nOttbbbbbbcc0c0cccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbtttttttttttuuuuuuuuvvvv0w0wwwtttwwwKO\nOttbbbbbbc0c0cccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbtttttttttttuuuuuuuuuvvvvw0w0wwwwwwwwKO\nOttbbbbbbbccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttuuuuuuuuvvvvvwwwwwwwwwwwwKO\nOttbbbbbbbcccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttuuuuuuuuuvvvvwwwwwwwwwwwwwKO\nOttbbbbbbbbccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttuuuuuuuuuvvvvvwwwwwwwwwwwwwKO\nOtttbbbbbbbbccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuvvvvvwwwwwwwwwwwwwKO\nOtttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttuuuuuuuuuvvvvvwwwwwwwwwwwwwwKO\nOuttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwwKO\nOutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuvvvvvwwwwwwwwwwwwwwwKO\nOutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNNNNNNNNNNNNNttttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwKO\nOutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNNN999999999999999NNNNNuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwKO\nOKttttbbbbbbbbbbbbbbbbbbbbbbbNNNN9999999999999999999999999NNNNuuuuuvvvvvvwwwwwwwwwwwwwwwwKO\n.OutttbbbbbbbbbbbbbbbbbbbbbbbNN99999TSMMMMMMMMMMMMMTTTS99999NNuuuuuvvvvvwwwwwwwwwwwwwwwwKO\n.OuttttbbbbbbbbbbbbbbbbbbbbbbNN9999MTSTMMMMMMMMMMMMTTTSM9999NNuuuuvvvvvvwwwwwwwwwwwwwwwwKO\n.OuutttbbbbbbbbbbbbbbbbbbbbbbbNNN99MTSTMMMMMMMMMMMMTTTSM99NNNuuuuuvvvvvwwwwwwwwwwwwwwwwwKO\n.OKuttttbbbbbbbbbbbbbbbbbbbbbbbbNNMMTTTMMMMMMMMMMMMTTTMMMNNuuuuuuvvvvvwwwwwwwwwwwwwwwwwwKO\n..OuuttttbbbbbbbbbbbbbbbbbbbbbbbbNNMNNTSMMMMMMMMMMTSMSNMNNuuuuuuvvvvvvwwwwwwwwwwwwwwwwwKO\n..OuuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbTT9999999999TTtuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwwKO\n..OKutttttbbbbbbbbbbbbbbbbbbbbbbbbbbbtTTttttttttttTTuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwKO\n...OuutttttbbbbbbbbbbbbbbbbbbbbbbbbbNNN8888888888888NNNuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwKO\n...OuuutttttbbbbbbbbbbbbbbbbbbbbbbttNNNNNNNNNNNNNNNNNNNuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwKO\n...OKuutttttttttbbbbbbbbbbbbbbbbtttttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwKO\n....OKuuuttttttttbbbbbbbbbbbbbttttttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwKO\n.....OKuuuttttttttttttbbbbbbtttttttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwKO\n......OKKuuuttttttttttttttttttttttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwKKO\n.......OOKuuuuuutttttttttttttttttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwKOO\n.........OKKuuuuuttttttttttttttttttttttttttuuuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwwKKO\n..........OOKKuuuuuuuuttttttttttttttttttttuuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwwKKOO\n............OOKKcucuuuuuuuutuuttttttuuuuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwKKOO\n..............OOKcccccutuuuuuuuuuuuuuuuuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwwwKOO\n................OKKccccctttuuuuuuuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwKKO\n.................OOKKKccccctttuttuuuuuuuuuvvvvvvvvvwwwwwwwwwwwwwwwwwwKKKOO\n...................OOOKKcccccctttttttttvvvvvvvvwwwwwwwwwwwwwwwwwwwwKKOOO\n......................OOKKKcccccctttttttttwwwwwwwwwwwwwwwwwwwwwwKKKOO\n........................OOOKKKwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKOOO\n...........................OOOKKKwwwwwwwwwwwwwwwwwwwwwwwwwKKKOOO\n..............................OOOKKKKKKwwwwwwwwwwwwwKKKKKKOOO\n.................................OOOOOOKKKKKKKKKKKKKOOOOOO\n........................3..1111111222222222222222222222221111111\n.........................11111111122222222222222222222222111113111\n............................11111111111133333333333111111111111\n.................................1111111111111111111111111\n.......................................1111111111111"],[1,34,4,"..............................R\n............................RRzRR\n...........................RzzzzYR\n...........................RzZzYYR\n..........................RzZzYYggR\n................R..........RzYYggR........R\n...............RzR.........RYYgggR.......RzR\n...R..........RZzYR........RZzgygR......RZzYR....R\n..RzR........RzzYYgR.......RZzYygR.....RzzYYgR..RzR\n.RZzYR........RYYgR.......RZzYYyygR.....RYYgYgRRZzYR\nRzzYYgR.......RzggR.......RZzYYyygR......RgzYgRzzYYgR..RRR\n.RYYggR......RZzYygR.....RZZzYYyyggR.....RZzYygRYYgR..RzYgR\n..RgYgR......RZzYygR.....RZZzYYyyggR.....RZzYygRRgR...RzYgR\n...RzYgR....RZzYYyygR....RZZzYYyyggR....RZzYYyygRR...RzYgR\n..RZzYygR...RZzYYyygR...RZZzYYYYyyggR...RZzYYyygR...RZzYygR\n...RZzYygR.RZZzYYyyggR.RRZZzYYYYyyggRR.RZZzYYyyggR.RZzYygR\n..RZzYYyygR.RZZzYYyyggREZZzzYYYYyyyggERZZzYYyyggR.RZzYYyygR\n..RZzYYyygRRZZzYYYYyyggEZZzzYYYYyyyggEZZzYYYYyyggRRZzYYyygR\n..RZzYYyygREZZzYYYYyyggeZZzzYYYYyyyggrZZzYYYYyyggERZzYYyygR\n..RZZzYYyyggZZzYYYYyyggZZzzzYYYYyyyyggZZzYYYYyyggZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyZZR\n..RzzZZZZyggzzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyyZZzZZZZzzR\n.RZYYzzzzZZZZzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyZZZZzzzzYYgR\n..RYYYYYYzzzzZZZZYYyyyyggzzYYYYYyyyyZZzzzYYYZZZZzzzzYYYYYYR\n..RYRCCCRYYYYzzzzZZZZZZZggzYYYYYYyyZZZZZZZZZzzzzYYYYRCCCRYR\n..RRCCCCCRYYYYYYYzzzzzzzZZZZZZZZZZZZZzzzzzzzYYYYYYYRCCCCCRR\n..RCCWXXxxYRFFFRYYYYYYYYzzzzzzzzzzzzzYYYYYYYYRFFFRYCCWXXxxR\n..RCCXXXxxRFFFFFRYYYYYYYYYYYYYAYYYYYYYYYYYYYRFFFFFRCCXXXxxR\n..RxxxxxxxFFWDDddYYYYYYYYYYYYAWaYYYYYYYYYYYYFFWDDddxxxxxxxR\n..RRxxxxxRFFDDDddyyyyyyyYYYYAWBBaYYYYyyyyyyyFFDDDddRxxxxxRR\n..RGRxxxRzdddddddyyyyyyyyyyAWBBAAayyyyyyyyyydddddddzRxxxRGR\n..RGGGGGGZRdddddRyyyyyyyyyAWBBAAAAayyyyyyyyyRdddddRZGGGGGGR\n...RRGGGGGGRdddRgggzggggyyyABAAAAayyyggggzgggRdddRGGGGGGRR\n.....RRRRGGGGGGGGggZggggzgggAAAAagggzggggZggGGGGGGGGRRRR\n.........RRRRGGGGGGGGGGGZggggAAaggggZGGGGGGGGGGGRRRR\n.............RRRRGGGGGGGGGGGGGAGGGGGGGGGGGGGRRRR\n.................RRRRRRRGGGGGGGGGGGGGRRRRRRR\n........................RRRRRRRRRRRRR"]],"cb":41,"gl":[[0,-5],[-17,-7],[17,-7],[-24,-9],[24,-9]]},"slam":{"L":[[0,3,74,"................................OOOO...................................................OOOO\n.............................OOOctttuuuu...........................................uuuuuvvKOOO\n...........................OOcccctttttttuuuu...................................uuuutuuuuuuuvvKOO\n........................OOOcccccccccttttttttuuuu...........................uuuuttttttttuuuuvvvwKOOO\n......................OOccccccccccccccccttthhhttuuuuuuu.............uuuuuuuttttttttttttuuuuuuuvvwwKOO\n....................OOcccccccccccccccccccchWlltttttttttuuuuuuuuuuuuutttttttttttbbbbtttttttuuuuvvvwwwKOO\n..................OOcccccccccccccccccccccchllttctttttttttttttttttttttttttttbbbbbbbbbtttttttuuuuuvvvwwwKOO\n................OOcccccccccccccccccccccccchltttcccccccctttttttttttttcccbbbbbbbbbbbbbbWhtttttuuuuvvvwwwwwKOO\n...............ObcccccccccccccJJJccccchhhhhtttccccccccccccccccccccccccccbbbbbbbbbbbbbhmlttJJJtuuuuuvvwwwwwKO\n.............OObccccccccccccccNNNJJJJWhhhhhhhcccccccccccccccccccccccccccbbbbbbbbbbbbbbJJJJNNNtuuuuuvvvwwwwwKOO\n............ObbcccccccccccccccNNNNNNNJJJJmmmmccccccccccccccccccccccccccbbbbbbbbbbbJJJJNNNNNNNtttuuuuuvvwwwwwwKO\n...........ObccccccccccccccchhNNNNNNNNNNNJJJJccccccccccccccccccccccccccbbbbbbbJJJJNNNNNNNNNNNtttuuuuuvvvwwwwwwKO\n..........ObcccccccccccccchhhhhmmNNNNNNNNNNNNJJJJcccccccccccccccccccccbbbbJJJJNNNNNNNNNNNNtttttttuuuuuvvvwwwwwwKO\n........OObbcccccccccccchhhhmmmmmmlllNNNNNNNNNNNNJJcccccccccccccccccccbbJJNNNNNNNNNNNNbbbbthhhtttttuuuuvvwwwwwwwKOO\n.......ObbbccccccccccchhhhhmmmlllllllccccNNNNNNNNNNccccccccccccccccccbbbNNNNNNNNNNbbbbbbbthWlltttttuuuuuvvvwwwwwwwKO\n......ObbbccccccccccchhhWWlllllllccccccccccccNNNNNNcccccccccccccccccbbbbNNNNNNbbbbbbbbbbbthllttttttuuuuuuvvwwwwwwwwKO\n......ObbccccccccccchhhWlllltlccccNccccccccccccccNNccccccccccccccccbbbbbNNbbbbbbbbbbbbbbNthltttttttuuuuuuvvvwwwwwwwKO\n.....ObbbccccccccchhhmhllllttccccNFNNNccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbNNNFNtttttttttuuuuuuuvvwwwwwwwwKO\n....ObbbccccccccchhhmmhllltttcccNffffFNNNccccccccccccccccccccccccbbbbbbbbbbbbbbbbbNNNffffFNtttttttuuuuuuuuuvvvwwwwwwwKO\n...ObbbbcccccccchhhmmmlhltttccccNffff5555NNNNcccccccccccccccccccbbbbbbbbbbbbbbNNNN5IIIfffFNtttttttuuuuuuuuuvvvwwwwwwwwKO\n...ObbbbcccccccchhmmmllctttccccNffff5566666IINNNcccccccccccccccbbbbbbbbbbbbNNN5566666IIfffFNtttttuuuuuuuuuvvvvwwwwwwwwKO\n..ObbbbccccccccchhmmllcccccccccNfff566IIIII66IfFNcccccccccccccbbbbbbbbbbbbNff566IIIII66IffFNttttuuuuuuuuuuvvvvwwwwwwwwwKO\n..ObbbbccccccccccccccccccccccccNff556IWWWIII6IIfFNccccccccccbbbbbbbbbbbbbNff556IWWWIII6IIfFNttttuuuuuuuuuvvvvvwwwwwwwwwKO\n.OtbbbbcccccccccccccccccccccccNFff56IWWW4IIII6IffFNccccccccbbbbbbbbbbbbbNFff56IWWW4IIII6IffFNttuuuuuuuuuuvvvvvwwwwwwwwwwKO\n.ObbbbbccccccccccccccccccccccccNff56IIIW44III65fFNcccccccbbbbbbbbbbbbbbbbNff56IIIW44III65fFNttuuuuuuuuuuvvvvvvwwwwwwwwwwKO\nOtbbbbbccccccccccccccccccccccccNf555II44444II555FNccccccbbbbbbbbbbbbbbbbbNf555II44444II555FNttuuuuuuuuuuvvvvvwwwwwwwwwwwwKO\nOtbbbbbccccccccccccccccccccccccNFf55III444III55fFNccccbbbbbbbbbbbbbbbbbbbNFf55III444III55fFNtuuuuuuhhhuvvvvvvwwwwwwwwwwwwKO\nOtbbbbbbccccccccccccccccccccccccNf557777477ff55FNcccbbbbbbbbbbbbbbbbbbbbbbNf557777477ff55FNtuuuuuuhWlltvvvvvwwwwwwwwwwwwwKO\nOtbbbbbbccccccccccccccccccccccccNF555777777f555FNcbbbbbbbbbbbbbbbbbbbbbbbbNF555777777f555FNuuuuuuuhllttvvvvwwwwwwwwwwwwwwKO\nOtbbbbbbbccccccccccccccccccccccccNF55577777555FNbbbbbbbbbbbbbbbbbbbbbbbbbbbNF55577777555FNuuuuuuuuhltttvvvvwwwwwwwwwwwwwwKO\nOttbbbbbbcccccccccccccccccccccccccNF555555555FNbbbbbbbbbbbbbbbbbbbbbbbbbbbbtNF555555555FNuuuuuuuuuutttvvvvwwwwwwwwwwwwwwwKO\nOttbbbbbbbcccccccccccccccccccccccccNN5555555NNbbbbbbbbbbbbbbbbbbbbbbbbbbbttttNN5555555NNuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwKO\nOttbbbbbbbbccccccccccccccccccccccccccNNNNNNNbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttNNNNNNNuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwKO\nOtttbbbbbbbbcccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwKO\nOtttbbbbbbbbbbbbcccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwKO\nOutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwKO\nOKtttbbbbbbbbbbbbbbbbbbbbbb0b0bbbbbbbbbbbbbNNNNbbbbbbbbbbbbbbbbbtttttttttttNNNtNtuuuuuuuuuuuu0v0vvvvwwwwwwwwwwwwwwwwwwwwwKO\n.Outttbbbbbbbbbbbbbbbbbbbb0b0bbbbbbbbbbbbbbbSTTNNNNNbbbbbbbbbbttttttttNNNNNTTTtuuuuuuuuuuuuuvv0v0vvwwwwwwwwwwwwwwwwwwwwwKO\n.OuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbSTTTTTSTNNNNNNNNNNNNNNNNNNTTTTSTTTuuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwwKO\n.OKuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNTTTSTTTTTSTTTTTSTTTTTSTTTTTSNNNuuuuuuuuuuuvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwKO\n..OKuttttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNNNTTTTSTTTTTSTTTTTSTNNNNNuuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwKO\n...OKutttttttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbTbbbbbNNNNNNNNNNNNNNNNNNttuuuuTuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwwKO\n....OKuttttttttttttbbbbbbbbbbbbbbbbbbbbbbbbbbbTbbbttMMMMMMMMMMMMMMMMMMuuuuuuTuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwwwwwKO\n.....OKuutttttttttttttttttttbbbbttbbbbbtbbbtttTtttttNNNNNNNNNNNNNNNNNNuuuuuuTuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwwwwwKO\n......OKKuuuutttttttttttttttttttttttttttttttttStttttttttttttttttuuuuuuuuuuuuSvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKO\n.......OOKKKuuuuuuutttttttttttttttttttttttttttttttttttttttuuuuuuuuuuuuuuuvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKOO\n.........OOOKKKKuuuuuuuuuuuutttttttttttttttttttuuutuuuuuuuuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKOOO\n............OOOOKKKuuuccccccuuttttuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKOOOO\n................OOOKKKKKccccccccccttttttuuttttttttuuuuuuuuvvvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKKOOO\n...................OOOOOKKKKcccccccccccctttttttttttttttttttttttwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKOOOOO\n........................OOOOKKKKKKccccccccccccccccttttttwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKKKOOOO\n............................OOOOOOKKKKKKcwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKKKOOOOOO\n..................................OOOOOOKKKKKKKKKKwwwwwwwwwwwwwwwwwwwwwwwKKKKKKKKKKOOOOOO\n........................................OOOOOOOOOOKKKKKKKKKKKKKKKKKKKKKKKOOOOOOOOOO\n................................3....1111111111222222222222222222222222222221111111111\n.................................111111111111122222222222222222222222222222221111111131111\n......................................11111111111111113333333333333331111111111111111\n.............................................111111111111111111111111111111111\n.....................................................11111111111111111"],[1,34,40,"..............................R\n............................RRzRR\n...........................RzzzzYR\n...........................RzZzYYR\n..........................RzZzYYggR\n................R..........RzYYggR........R\n...............RzR.........RYYgggR.......RzR\n...R..........RZzYR........RZzgygR......RZzYR....R\n..RzR........RzzYYgR.......RZzYygR.....RzzYYgR..RzR\n.RZzYR........RYYgR.......RZzYYyygR.....RYYgYgRRZzYR\nRzzYYgR.......RzggR.......RZzYYyygR......RgzYgRzzYYgR..RRR\n.RYYggR......RZzYygR.....RZZzYYyyggR.....RZzYygRYYgR..RzYgR\n..RgYgR......RZzYygR.....RZZzYYyyggR.....RZzYygRRgR...RzYgR\n...RzYgR....RZzYYyygR....RZZzYYyyggR....RZzYYyygRR...RzYgR\n..RZzYygR...RZzYYyygR...RZZzYYYYyyggR...RZzYYyygR...RZzYygR\n...RZzYygR.RZZzYYyyggR.RRZZzYYYYyyggRR.RZZzYYyyggR.RZzYygR\n..RZzYYyygR.RZZzYYyyggREZZzzYYYYyyyggERZZzYYyyggR.RZzYYyygR\n..RZzYYyygRRZZzYYYYyyggEZZzzYYYYyyyggEZZzYYYYyyggRRZzYYyygR\n..RZzYYyygREZZzYYYYyyggeZZzzYYYYyyyggrZZzYYYYyyggERZzYYyygR\n..RZZzYYyyggZZzYYYYyyggZZzzzYYYYyyyyggZZzYYYYyyggZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyZZR\n..RzzZZZZyggzzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyyZZzZZZZzzR\n.RZYYzzzzZZZZzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyZZZZzzzzYYgR\n..RYYYYYYzzzzZZZZYYyyyyggzzYYYYYyyyyZZzzzYYYZZZZzzzzYYYYYYR\n..RYRCCCRYYYYzzzzZZZZZZZggzYYYYYYyyZZZZZZZZZzzzzYYYYRCCCRYR\n..RRCCCCCRYYYYYYYzzzzzzzZZZZZZZZZZZZZzzzzzzzYYYYYYYRCCCCCRR\n..RCCWXXxxYRFFFRYYYYYYYYzzzzzzzzzzzzzYYYYYYYYRFFFRYCCWXXxxR\n..RCCXXXxxRFFFFFRYYYYYYYYYYYYYAYYYYYYYYYYYYYRFFFFFRCCXXXxxR\n..RxxxxxxxFFWDDddYYYYYYYYYYYYAWaYYYYYYYYYYYYFFWDDddxxxxxxxR\n..RRxxxxxRFFDDDddyyyyyyyYYYYAWBBaYYYYyyyyyyyFFDDDddRxxxxxRR\n..RGRxxxRzdddddddyyyyyyyyyyAWBBAAayyyyyyyyyydddddddzRxxxRGR\n..RGGGGGGZRdddddRyyyyyyyyyAWBBAAAAayyyyyyyyyRdddddRZGGGGGGR\n...RRGGGGGGRdddRgggzggggyyyABAAAAayyyggggzgggRdddRGGGGGGRR\n.....RRRRGGGGGGGGggZggggzgggAAAAagggzggggZggGGGGGGGGRRRR\n.........RRRRGGGGGGGGGGGZggggAAaggggZGGGGGGGGGGGRRRR\n.............RRRRGGGGGGGGGGGGGAGGGGGGGGGGGGGRRRR\n.................RRRRRRRGGGGGGGGGGGGGRRRRRRR\n........................RRRRRRRRRRRRR"]],"cb":77,"gl":[[0,-5],[-17,-7],[17,-7],[-24,-9],[24,-9]]},"recover":{"L":[[0,15,52,".......................Ouuuu...........................................uuuKO\n.....................OOtttttuuuu...................................uuuuuuvvKOO\n....................Occcttttttttuuuu...........................uuuuttttuuuuvwKO\n..................OOccccccccttthhhttuuuuuuu.............uuuuuuutttttttttuuuvvwKOO\n.................OcccccccccccchWlltttttttttuuuuuuuuuuuuutttttttttttbbttttuuuvvwwKO\n................OccccccccccccchllttctttttttttttttttttttttttttttbbbbbbtttttuuuvvwwKO\n...............OcccccccccccccchltttcccccccctttttttttttttccbbbbbbbbbbbbbttttuuuvvwwKO\n..............OcccccccccccccccctttccccccccccccccccccccccccbbbbbbbbbbbbbttttuuuuvvwwKO\n.............OccccccccccccccccccccccccccccccccccccccccccccbbbbbbbbbbWhbbttttuuuvvwwwKO\n............ObcccccccccccccccccchhhhccccccccccccccccccccccbbbbbbbbbbhmlbbttttuuuuvwwwKO\n...........ObcccccccccccccccchhhhhhhccccccccccccccccccccccbbbbbbbbbbblbbbtttttuuuvvwwwKO\n...........ObcccccccccccccchhhhhmmmmmcccccccccccccccccccccbbbbbbbbbbbbbbbtttttuuuvvwwwKO\n..........ObccccccccccccchhhWWWmmmmmcccccccccccccccccccccbbbbbbbbbbbbbbbbttttttuuuvwwwwKO\n.........ObcccccccccccchhhhWWWWmllllcccccccccccccccccccccbbbbbbbbbbbbbbbbtttttttuuvvwwwwKO\n........ObcccccccccccchhhmmmWWhllllccccccccccccccccccccccbbbbbbbbbbbbbbbttttttttuuuvvwwwwKO\n........ObccccccccccchhhmmmlllllcccccccccccccccccccccccccbbbbbbbbbbbbbbbttttttttuuuvvwwwwKO\n.......ObbccccccccJJJhhmmmlllcccccccccccccccccccccccccccbbbbbbbbbbbbbbbbttttttJJJhuuvwwwwwKO\n......ObbcccccccccNNNJJJmlllccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbtttJJJNNNltuvvwwwwwKO\n......ObbcccccccccNNNNNNJJJJcccccccccccccccccccccccccccbbbbbbbbbbbbbbbbJJJJNNNNNNttuvvwwwwwKO\n.....ObbccccccccchNNNNNNNNNNJJJccccccccccccccccccccccccbbbbbbbbbbbbbJJJNNNNNNNNNNttuuvwwwwwwKO\n.....ObbcccccccchhNNNNNNNNNNNNNJJJcccccccccccccccccccccbbbbbbbbbbJJJNNNNNNNNNNNNNtuuuvwwwwwwKO\n....ObbbcccccccchhmmlNNNNNNNNNNNNNJJJcccccccccccccccccbbbbbbbbJJJNNNNNNNNNNNNNtuuuuuuvvwwwwwwKO\n....ObbbcccchhhhhmmlllccNNNNNNNNNNNNNJJcccccccccccccccbbbbbbJJNNNNNNNNNNNNNttttuuuuuuvvwwwwwwKO\n...ObbbcccchWWllhmmllcccccccNNNNNNNNNNNccccccccccccccbbbbbbbNNNNNNNNNNNttttttttuuuuuuvvwwwwwwwKO\n...ObbbccchWlllltmlllcNccccccccNNNNNNNNcccccccccccccbbbbbbbbNNNNNNNNbbttttttNttuuuuuuvvwwwwwwwKO\n...ObbbccchllllttmllcNFNNNNcccccccNNNNNcccccccccccccbbbbbbbbNNNNNbbbbtttNNNNFNuuuuuuuvvwwwwwwwKO\n..ObbbbccchllltttllcNfffffFNNNNccccccNNccccccccccccbbbbbbbbbNNbbbbbbNNNNfffffFNuuuuuuuvvwwwwwwwKO\n..ObbbbcccchltttmllcNffff5555IINNNNcccccccccccccccbbbbbbbbbbbbbbNNNN555IIIfffFNuuuuuuvvvwwwwwwwKO\n..ObbbbccccctttmmlcNffff5566666IIfFNNcccccccccccccbbbbbbbbbbbbNNff5566666IIfffFNuuuuuvvwwwwwwwwKO\n.OtbbbcccccccccccccNfff566IIIII66IffFNcccccccccccbbbbbbbbbbbbNfff566IIIII66IffFNuuuuuvvvwwwwwwwwKO\n.ObbbbcccccccccccccNff556IWWWIII6IIfFNccccccccccbbbbbbbbbbbbbNff556IWWWIII6IIfFNuuuuuvvvwwwwwwwwKO\n.ObbbbbcccccccccccNFff56IWWW4IIII6IffFNccccccccbbbbbbbbbbbbbNFff56IWWW4IIII6IffFNuuuvvvvwwwwwwwwKO\n.ObbbbbccccccccccccNff56IIIW44III65fFNcccccccccbbbbbbbbbbbbbbNff56IIIW44III65fFNuuuuvvvwwwwwwwwwKO\nOtbbbbcccccccccccccNf555II44444II555FNccccccccbbbbbbbbbbbbbbbNf555II44444II555FNuuuuvvvvwwwwwwwwwKO\nOtbbbbbccccccccccccNFf55III444III55fFNcccccccbbbbbbbbbbbbbbbbNFf55III444III55fFNuuuvvvvvwwwwwwwwwKO\nOtbbbbbcccccccccccccNf557777477ff55FNcccccccbbbbbbbbbbbbbbbbbbNf557777477ff55FNuuuuvvvvwwwwwwwwwwKO\nOtbbbbbcccccccccccccNF555777777f555FNccccccbbbbbbbbbbbbbbbbbbbNF555777777f555FNuuuvvvvvwwwwwwwwwwKO\nOtbbbbbccccccccccccccNF55577777555FNccccccbbbbbbbbbbbbbbbbbbbbbNF55577777555FNuuuuvvvvvwwwwwwwwwwKO\nOtbbbbbbccccccccccccccNF555555555FNcccccbbbbbbbbbbbbbbbbbbbbbbttNF555555555FNuuuuuvvvvwwwwwwwwwwwKO\nOtbbbbbbcccccccccccccccNN5555555NNcccccbbbbbbbbbbbbbbbbbbbbbbbtttNN5555555NNuuuuuvvvvvwhhhwwwwwwwKO\nOtbbbbbbcccccccccccccccccNNNNNNNccccccbbbbbbbbbbbbbbbbbbbbbbbttttttNNNNNNNuuuuuuuvvvvvhWlltwwwwwwKO\nOtbbbbbbbcccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttuuuuuuuuuvvvvvwhllttwwwwwwKO\nOttbbbbbbccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuvvvvvwhltttwwwwwwKO\nOttbbbbbbbcccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuvvvvvwwwtttwwwwwwwKO\nOttbbbbbbbccccc0c0cccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttuuuuuuuuuuvv0v0wwwwwwwwwwwwwKO\nOttbbbbbbbbccc0c0ccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuvvvv0w0wwwwwwwwwwwwKO\nOtttbbbbbbbccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuvvvvvvwwwwwwwwwwwwwwKO\nOtttbbbbbbbbbbcccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttNtttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwKO\nOuttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttNttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwKO\nOuttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNbbbbbbbbbbbbbbbbtttttttNtttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwKO\nOutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNbbbbbbbbbbbbbbbttttttNNtttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwKO\nOutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNbbbbbbbbbbbbbtttttNNttttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwKO\nOKttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNbbbbbbbbbtttttNNNttttttuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwwKO\n.OuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNTTSbbttttNNNTttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwKO\n.OuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNTNNNNNNNNNtttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwKO\n.OKuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNNNNNNNMtttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwKO\n..OuuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtMMMMMMMtttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwKO\n..OuuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwKO\n..OKuttttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwKO\n...OuutttttttbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwKO\n...OKuuttttttttbbbbbbbbbbbbbbbbbbbbbbttttttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwKO\n....OuuuuttttttttttbbbbbbbbbbbbbbbbttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwKO\n....OKKuuuutttttttttttbbtbbbbbbbbtttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwKKO\n.....OOKKuuuuttttttttttttttttttttttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwKKOO\n.......OOKKuuuuttttttttttttttttttttttttttttttttttuuuuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwwwwKKOO\n.........OOKKuuuuuutttttttttttttttttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwKKOO\n...........OOKKuuuuuuuuuutttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwKKOO\n.............OOKKucuccuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwwwwwKKOO\n...............OOKKcccccctttuuuuuuuuuuuuuuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwwwwwwwKKOO\n.................OOKKKcccccctttuuuttuuuuuuuuuuuvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwKKKOO\n...................OOOKKKcccccctttttttttttvvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwKKKOOO\n......................OOOKKKcccccccctttttttttttwwwwwwwwwwwwwwwwwwwwwwwwKKKOOO\n.........................OOOKKKcwwwwcwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKOOO\n............................OOOKKKKKwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKKOOO\n...............................OOOOOKKKKKKwwwwwwwwwwwwwwwKKKKKKOOOOO\n....................................OOOOOOKKKKKKKKKKKKKKKOOOOOO\n..........................3...111111112222222222222222222222211111111\n...........................111111111122222222222222222222222221111113111\n...............................1111111111111333333333331111111111111\n....................................111111111111111111111111111\n..........................................111111111111111"],[1,34,17,"..............................R\n............................RRzRR\n...........................RzzzzYR\n...........................RzZzYYR\n..........................RzZzYYggR\n................R..........RzYYggR........R\n...............RzR.........RYYgggR.......RzR\n...R..........RZzYR........RZzgygR......RZzYR....R\n..RzR........RzzYYgR.......RZzYygR.....RzzYYgR..RzR\n.RZzYR........RYYgR.......RZzYYyygR.....RYYgYgRRZzYR\nRzzYYgR.......RzggR.......RZzYYyygR......RgzYgRzzYYgR..RRR\n.RYYggR......RZzYygR.....RZZzYYyyggR.....RZzYygRYYgR..RzYgR\n..RgYgR......RZzYygR.....RZZzYYyyggR.....RZzYygRRgR...RzYgR\n...RzYgR....RZzYYyygR....RZZzYYyyggR....RZzYYyygRR...RzYgR\n..RZzYygR...RZzYYyygR...RZZzYYYYyyggR...RZzYYyygR...RZzYygR\n...RZzYygR.RZZzYYyyggR.RRZZzYYYYyyggRR.RZZzYYyyggR.RZzYygR\n..RZzYYyygR.RZZzYYyyggREZZzzYYYYyyyggERZZzYYyyggR.RZzYYyygR\n..RZzYYyygRRZZzYYYYyyggEZZzzYYYYyyyggEZZzYYYYyyggRRZzYYyygR\n..RZzYYyygREZZzYYYYyyggeZZzzYYYYyyyggrZZzYYYYyyggERZzYYyygR\n..RZZzYYyyggZZzYYYYyyggZZzzzYYYYyyyyggZZzYYYYyyggZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyZZR\n..RzzZZZZyggzzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyyZZzZZZZzzR\n.RZYYzzzzZZZZzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyZZZZzzzzYYgR\n..RYYYYYYzzzzZZZZYYyyyyggzzYYYYYyyyyZZzzzYYYZZZZzzzzYYYYYYR\n..RYRCCCRYYYYzzzzZZZZZZZggzYYYYYYyyZZZZZZZZZzzzzYYYYRCCCRYR\n..RRCCCCCRYYYYYYYzzzzzzzZZZZZZZZZZZZZzzzzzzzYYYYYYYRCCCCCRR\n..RCCWXXxxYRFFFRYYYYYYYYzzzzzzzzzzzzzYYYYYYYYRFFFRYCCWXXxxR\n..RCCXXXxxRFFFFFRYYYYYYYYYYYYYAYYYYYYYYYYYYYRFFFFFRCCXXXxxR\n..RxxxxxxxFFWDDddYYYYYYYYYYYYAWaYYYYYYYYYYYYFFWDDddxxxxxxxR\n..RRxxxxxRFFDDDddyyyyyyyYYYYAWBBaYYYYyyyyyyyFFDDDddRxxxxxRR\n..RGRxxxRzdddddddyyyyyyyyyyAWBBAAayyyyyyyyyydddddddzRxxxRGR\n..RGGGGGGZRdddddRyyyyyyyyyAWBBAAAAayyyyyyyyyRdddddRZGGGGGGR\n...RRGGGGGGRdddRgggzggggyyyABAAAAayyyggggzgggRdddRGGGGGGRR\n.....RRRRGGGGGGGGggZggggzgggAAAAagggzggggZggGGGGGGGGRRRR\n.........RRRRGGGGGGGGGGGZggggAAaggggZGGGGGGGGGGGRRRR\n.............RRRRGGGGGGGGGGGGGAGGGGGGGGGGGGGRRRR\n.................RRRRRRRGGGGGGGGGGGGGRRRRRRR\n........................RRRRRRRRRRRRR"]],"cb":54,"gl":[[0,-5],[-17,-7],[17,-7],[-24,-9],[24,-9]]},"hurt":{"L":[[0,12,59,"........................OOu...................................................KOO\n.......................Otttuuuu...........................................uuuuvvKO\n.....................OOctttttttuuuu...................................uuuuuuuuuvvKOO\n...................OOcccccctttttthWuuuu...........................uuuuttttttuuuuvvwKOO\n..................Occcccccccccctthlltttuuuuuuu.............uuuuuuutttttttttttuuuuvwwwKO\n.................OccccccccccccccchltttttttttttuuuuuuuuuuuuutttttttttttbbbtttttuuuuvvwwKO\n................OccccccccccccccccctttcctttttttttttttttttttttttttttbbbbbbbbtttttuuuvvvwwKO\n...............OcccccccccccccccccccccccccccccctttttttttttttcccbbbbbbbbbbWhbtttttuuuuvvwwKO\n.............OOccccccccccccccccccccchhccccccccccccccccccccccccbbbbbbbbbbhmlbtttttuuuvvwwwKOO\n............ObcccccccccccccccccchhhhhhhccccccccccccccccccccccbbbbbbbbbbbblbbbtttttuuuuvwwwwKO\n...........ObcccccccccccccccchhhhhhmmmmccccccccccccccccccccccbbbbbbbbbbbbbbbbtttttuuuuvvwwwwKO\n...........ObcccccccccccccchhWWWmmmmmmcccccccccccccccccccccccbbbbbbbbbbbbbbbbttttttuuuuvwwwwKO\n..........ObccccccccccccchhhWWWWmmmlllcccccccccccccccccccccccbbbbbbbbbbbbbbbbtttttttuuuvvwwwwKO\n.........ObcccccccccccchhhhmmWWhlllllcccccccccccccccccccccccbbbbbbbbbbbbbbbbbtttttttuuuuvvwwwwKO\n........ObcccccccccccchhhmmmmllllllcccccccccccccccccccccccccbbbbbbbbbbbbbbbbbttttttttuuuuvwwwwwKO\n.......ObbccccccccccchhhmmmlllllccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbtttttttttuuuuvvwwwwwKO\n.......ObbcccccccccchhmmmlllllcccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbtttttttttuuuuvvwwwwwKO\n......ObbcccccccccchhmmmllllcccccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbtttttthhhuuuuuvwwwwwwKO\n.....ObbcccccccccchhmmmlllccccccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbttttthWlltuuuuvvwwwwwwKO\n.....ObbccccccccchhmmmlllccccccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbtttttthllttuuuuvvwwwwwwKO\n....ObbbcccccccchhmmmlllcccccccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbtttttthltttuuuuuvwwwwwwwKO\n....ObbbccccccchhhmmlllcccccccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbtttttttttttuuuuuvvwwwwwwwKO\n...ObbbccccccchWWlllllccccNccccccccNccccccccccccccccccccbbbbbbbbbbbbbNbbbbttttNtttttuuuuuuuvvwwwwwwwKO\n...ObbbcccccchWlllltlcccccNNccccccNNcccccccccccccccccccbbbbbbbbbbbbbbNNbbbtttNNttttuuuuuuuuvvwwwwwwwKO\n..ObbbbcccccchllllttccccccJNNccccNNJccccccccccccccccccbbbbbbbbbbbbbbbJNNbtttNNJttttuuuuuuuuvvwwwwwwwwKO\n..ObbbbcccccchllltttcccccccJNNccNNJccccccccccccccccccbbbbbbbbbbbbbbbbbJNNttNNJtttttuuuuuuuvvvwwwwwwwwKO\n..ObbbbccccccchltttcccccccccJNNNNJccccccccccccccccccbbbbbbbbbbbbbbbbbbbJNNNNJtttttuuuuuuuuvvvwwwwwwwwKO\n.OtbbbccccccccctttcccccccccccJNNJcccccccccccccccccccbbbbbbbbbbbbbbbbbbbtJNNJttttttuuuuuuuuvvvwwwwwwwwwKO\n.ObbbbbccccccccccccccccccccccNNNNccccccccccccccccccbbbbbbbbbbbbbbbbbbbbtNNNNtttttuuuuuuuuuvvvwwwwwwwwwKO\n.ObbbbbcccccccccccccccccccccNNJJNNccccccccccccccccbbbbbbbbbbbbbbbbbbbbtNNJJNNttttuuuuuuuuvvvvwwwwwwwwwKO\nOtbbbbcccccccccccccccccccccNNJccJNNccccccccccccccbbbbbbbbbbbbbbbbbbbbbNNJttJNNttuuuuuuuuuvvvvwwwwwwwwwwKO\nOtbbbbbcccccccccccccccccccNNJccccJNNcccccccccccbbbbbbbbbbbbbbbbbbbbbbNNJttttJNNtuuuuuuuuvvvvvwwwwwwwwwwKO\nOtbbbbbcccccccccccccccccccNJccccccJNccccccccccbbbbbbbbbbbbbbbbbbbbbbtNJttttttJNuuuuuuuuuvvhhhwwwwwwwwwwKO\nOtbbbbbcccccccccccccccccccJccccccccJcccccccccbbbbbbbbbbbbbbbbbbbbbbttJttttttttJuuuuuuuuvvhWlltwwwwwwwwwKO\nOtbbbbbbccccccccccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbtttttttttttuuuuuuuuuvvhllttwwwwwwwwwKO\nOtbbbbbbccccccccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttuuuuuuuuuvvvhltttwwwwwwwwwKO\nOtbbbbbbcccccccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuvvvvtttwwwwwwwwwwKO\nOtbbbbbbbccccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuvvvvvvwwwwwwwwwwwwKO\nOttbbbbbbcccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwKO\nOttbbbbbbbccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwwKO\nOttbbbbbbbcccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwwKO\nOttbbbbbbbbccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwKO\nOtttbbbbbbbbccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwKO\nOtttbbbbbbbbbbbccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwKO\nOuttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwKO\nOutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwKO\nOutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwKO\nOKttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwKO\n.OuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNbNNbbNNttNNtNtttttttuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwKO\n.OuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNNNNNNNNNNNNttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwKO\n.OKuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNbtNNttNNttNttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwKO\n..OuuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwKO\n..OKuttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwKO\n...OuuttttttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwKO\n...OKuuttttttttbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwKO\n....OKuuttttttttttbbbbbbbbbbbbbbbbbbbbtttttttttttttttttttuuuuuuuuuuuuuvvvvvvvwwwwwwwwwwwwwwwwwwwwwwKO\n.....OuuuuutttttttttttttbbbtbbbbbbbbttttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwwKO\n.....OKKuuuuutttttttttttttttttttttttttttttttttttttttttuuuuuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwwwwwwwwwKKO\n......OOKKKuuuuttttttttttttttttttttttttttttttttttttttuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwwKKKOO\n........OOOKKuuuuuuuuttttttttttttttttttttttttttttuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwKKOOO\n...........OOKKuuuuuuuuuuuuuttuuttttutttuuuuuuuuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwKKOO\n.............OOKKKucccccuuttuuuuuuuuuuuuuuuuuuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwwKKKOO\n...............OOOKKKcccccccttttuuuutuuuuuuuuuuuuuuvvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwKKKOOO\n..................OOOKKKccccccccttttttttttttuuvvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwwKKKOOO\n.....................OOOKKKKcccccccccttttttttttttttwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKOOO\n........................OOOOKKKKcccwwcccwwwwtwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKOOOO\n............................OOOOKKKKKwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKKOOOO\n................................OOOOOKKKKKKKwwwwwwwwwwwwwwwwwKKKKKKKOOOOO\n.....................................OOOOOOOKKKKKKKKKKKKKKKKKOOOOOOO\n............................3..1111111122222222222222222222222222211111111\n............................1111111111122222222222222222222222222211111131111\n................................11111111111111333333333333311111111111111\n......................................11111111111111111111111111111\n.............................................111111111111111"],[1,34,25,"..............................R\n............................RRzRR\n...........................RzzzzYR\n...........................RzZzYYR\n..........................RzZzYYggR\n................R..........RzYYggR........R\n...............RzR.........RYYgggR.......RzR\n...R..........RZzYR........RZzgygR......RZzYR....R\n..RzR........RzzYYgR.......RZzYygR.....RzzYYgR..RzR\n.RZzYR........RYYgR.......RZzYYyygR.....RYYgYgRRZzYR\nRzzYYgR.......RzggR.......RZzYYyygR......RgzYgRzzYYgR..RRR\n.RYYggR......RZzYygR.....RZZzYYyyggR.....RZzYygRYYgR..RzYgR\n..RgYgR......RZzYygR.....RZZzYYyyggR.....RZzYygRRgR...RzYgR\n...RzYgR....RZzYYyygR....RZZzYYyyggR....RZzYYyygRR...RzYgR\n..RZzYygR...RZzYYyygR...RZZzYYYYyyggR...RZzYYyygR...RZzYygR\n...RZzYygR.RZZzYYyyggR.RRZZzYYYYyyggRR.RZZzYYyyggR.RZzYygR\n..RZzYYyygR.RZZzYYyyggREZZzzYYYYyyyggERZZzYYyyggR.RZzYYyygR\n..RZzYYyygRRZZzYYYYyyggEZZzzYYYYyyyggEZZzYYYYyyggRRZzYYyygR\n..RZzYYyygREZZzYYYYyyggeZZzzYYYYyyyggrZZzYYYYyyggERZzYYyygR\n..RZZzYYyyggZZzYYYYyyggZZzzzYYYYyyyyggZZzYYYYyyggZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyZZR\n..RzzZZZZyggzzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyyZZzZZZZzzR\n.RZYYzzzzZZZZzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyZZZZzzzzYYgR\n..RYYYYYYzzzzZZZZYYyyyyggzzYYYYYyyyyZZzzzYYYZZZZzzzzYYYYYYR\n..RYRCCCRYYYYzzzzZZZZZZZggzYYYYYYyyZZZZZZZZZzzzzYYYYRCCCRYR\n..RRCCCCCRYYYYYYYzzzzzzzZZZZZZZZZZZZZzzzzzzzYYYYYYYRCCCCCRR\n..RCCWXXxxYRFFFRYYYYYYYYzzzzzzzzzzzzzYYYYYYYYRFFFRYCCWXXxxR\n..RCCXXXxxRFFFFFRYYYYYYYYYYYYYAYYYYYYYYYYYYYRFFFFFRCCXXXxxR\n..RxxxxxxxFFWDDddYYYYYYYYYYYYAWaYYYYYYYYYYYYFFWDDddxxxxxxxR\n..RRxxxxxRFFDDDddyyyyyyyYYYYAWBBaYYYYyyyyyyyFFDDDddRxxxxxRR\n..RGRxxxRzdddddddyyyyyyyyyyAWBBAAayyyyyyyyyydddddddzRxxxRGR\n..RGGGGGGZRdddddRyyyyyyyyyAWBBAAAAayyyyyyyyyRdddddRZGGGGGGR\n...RRGGGGGGRdddRgggzggggyyyABAAAAayyyggggzgggRdddRGGGGGGRR\n.....RRRRGGGGGGGGggZggggzgggAAAAagggzggggZggGGGGGGGGRRRR\n.........RRRRGGGGGGGGGGGZggggAAaggggZGGGGGGGGGGGRRRR\n.............RRRRGGGGGGGGGGGGGAGGGGGGGGGGGGGRRRR\n.................RRRRRRRGGGGGGGGGGGGGRRRRRRR\n........................RRRRRRRRRRRRR"]],"cb":62,"gl":[[0,-5],[-17,-7],[17,-7],[-24,-9],[24,-9]]},"roar":{"L":[[0,13,54,".......................OOu...................................................KOO\n......................Otttuuuu...........................................uuuuvvKO\n....................OOctttttttuuuu...................................uuuutuuuuvvKOO\n...................OcccccctttttthWuuuu...........................uuuuttttttuuuvvvwKO\n..................Occccccccccctthlltttuuuuuuu.............uuuuuuutttttttttttuuuuvwwKO\n................OOcccccccccccccchltttttttttttuuuuuuuuuuuuutttttttttttbbbtttttuuuvvvwKOO\n...............OccccccccccccccccctttcctttttttttttttttttttttttttttbbbbbbbbtttttuuuvvwwwKO\n..............OcccccccccccccccccccccccccccccctttttttttttttcccbbbbbbbbbbWhbtttttuuuvvwwwKO\n.............ObccccccccccccccccccccchhccccccccccccccccccccccbbbbbbbbbbbhmlbtttttuuuvvwwwKO\n............ObcccccccccccccccccchhhhhhccccccccccccccccccccccbbbbbbbbbbbblbbbttttuuuuvwwwwKO\n............OcccccccccccccccchhhhhhhmmccccccccccccccccccccccbbbbbbbbbbbbbbbbtttttuuuvvwwwKO\n...........ObcccccccccccccchhWWWmmmmmmccccccccccccccccccccccbbbbbbbbbbbbbbbbttttttuuuvwwwwKO\n..........ObccccccccccccchhhWWWWmmmllcccccccccccccccccccccccbbbbbbbbbbbbbbbbtttttttuuuvwwwwKO\n.........ObcccccccccccchhhhmmWWhllllcccccccccccccccccccccccbbbbbbbbbbbbbbbbttttttttuuuvvwwwwKO\n........ObcccccccccccchhhmmmmmllllllcccccccccccccccccccccccbbbbbbbbbbbbbbbbtttttttttuuuvwwwwwKO\n........ObccccccccccJJhhmmmmllllcccccccccccccccccccccccccccbbbbbbbbbbbbbbbbttttttJJhuuuvwwwwwKO\n.......ObbccccccccccNNJJJmllllccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbtttJJJNNltuuvvwwwwwKO\n......ObbcccccccccchNNNNNJJlccccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbtJJNNNNNttuuuvwwwwwwKO\n......ObbccccccccchhNNNNNNNJJJcccccccccccccccccccccccccccbbbbbbbbbbbbbbbbJJJNNNNNNNttuuuvwwwwwwKO\n.....ObbccccccccchhhNNNNNNNNNNJJcccccccccccccccccccccccccbbbbbbbbbbbbbbJJNNNNNNNNNNtuuuuvvwwwwwwKO\n.....ObbcccccccchhhmmlNNNNNNNNNNJJJcccccccccccccccccccccbbbbbbbbbbbbJJJNNNNNNNNNNttuuuuuvvwwwwwwKO\n....ObbbcccccccchhmmmllccNNNNNNNNNNJJcccccccccccccccccccbbbbbbbbbbJJNNNNNNNNNNtttttuuuuuuvvwwwwwwKO\n....ObbbcccccchhhmmmllcccccNNNNNNNNNNJJccccccccccccccccbbbbbbbbbJJNNNNNNNNNNttttttuuuuuuuvwwwwwwwKO\n...ObbbcccccchWWllmllcccccccccNNNNNNNNNJJccccccccccccccbbbbbbbJJNNNNNNNNNtttttttttuuuuuuuvvwwwwwwwKO\n...ObbbccccchWlllltllccNNNNcccccNNNNNNNNNcccccccccccccbbbbbbbbNNNNNNNNNbttttNNNNttuuuuuuuvvwwwwwwwKO\n..ObbbbccccchllllttlccNfffFNNccccccNNNNNNccccccccccccbbbbbbbbbNNNNNNbbbbttNNfffFNuuuuuuuuvvwwwwwwwwKO\n..ObbbbccccchllltttlccNffff66NNNcccccNNNNccccccccccccbbbbbbbbbNNNNbbbbbNNN66fffFNuuuuuuuuvvwwwwwwwwKO\n..ObbbbcccccchltttcccNffff666666NNNccccNNcccccccccccbbbbbbbbbbNNbbbbNNN666666fffFNuuuuuuuvvwwwwwwwwKO\n.OtbbbcccccccctttccccNfff6665555566NNccccccccccccccbbbbbbbbbbbbbbbNN6655555666ffFNuuuuuuvvvvwwwwwwwwKO\n.ObbbbcccccccccccccccNff6665WWW555666NNNccccccccccbbbbbbbbbbbbbNNN6665WWW555666fFNuuuuuuvvvvwwwwwwwwKO\n.ObbbbbcccccccccccccNFff665WWW5555566ffFNccccccccbbbbbbbbbbbbbNFff665WWW5555566ffFNuuuuuvvvwwwwwwwwwKO\n.ObbbbbccccccccccccccNff66555W4455566fFNccccccccbbbbbbbbbbbbbbbNff66555W4455566fFNuuuuuvvvvwwwwwwwwwKO\nOtbbbbcccccccccccccccNf666555444555666FNccccccccbbbbbbbbbbbbbbbNf666555444555666FNuuuuuvvvvvwwwwwwwwwKO\nOtbbbbbccccccccccccccNFf6655544455566fFNcccccccbbbbbbbbbbbbbbbbNFf6655544455566fFNuuuuuvvvvwwwwwwwwwwKO\nOtbbbbbcccccccccccccccNf665555555ff66FNccccccbbbbbbbbbbbbbbbbbbbNf665555555ff66FNuuuuuvvvvvwwwwwwwwwwKO\nOtbbbbbcccccccccccccccNF666555555f666FNcccccbbbbbbbbbbbbbbbbbbbbNF666555555f666FNuuuuuvvvvvwwwwwwwwwwKO\nOtbbbbbccccccccccccccccNF66655555666FNcccccbbbbbbbbbbbbbbbbbbbbbbNF66655555666FNuuuuuvvvvvwwwwwwwwwwwKO\nOtbbbbbbccccccccccccccccNF666666666FNcccccbbbbbbbbbbbbbbbbbbbbbbbtNF666666666FNuuuuuuvvvvhhhwwwwwwwwwKO\nOtbbbbbbcccccccccccccccccNN6666666NNcccccbbbbbbbbbbbbbbbbbbbbbbbtttNN6666666NNuuuuuuvvvvhWlltwwwwwwwwKO\nOtbbbbbbcccccccccccccccccccNNNNNNNcccccbbbbbbbbbbbbbbbbbbbbbbbbttttttNNNNNNNuuuuuuuuvvvvhllttwwwwwwwwKO\nOtbbbbbbbcccccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuvvvvvhltttwwwwwwwwKO\nOttbbbbbbcccccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuuvvvvvwtttwwwwwwwwwKO\nOttbbbbbbbccccccccccccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuvvvvvvwwwwwwwwwwwwwKO\nOttbbbbbbbccccccc0c0ccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuuv0v0vwwwwwwwwwwwwwwKO\nOttbbbbbbbbccccc0c0cccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuuvvv0v0wwwwwwwwwwwwwwKO\nOtttbbbbbbbbcccccccccccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwKO\nOtttbbbbbbbbbbbbccccccbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttuuuuuuuuuuvvvvvwwwwwwwwwwwwwwwwKO\nOuttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbtttttttttttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwKO\nOutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbttttttttttttttuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwKO\nOutttbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNNNNNNNNNNNNNNNNNNNNNttttuuuuuuuuuuuvvvvvvwwwwwwwwwwwwwwwwwKO\nOKtttbbbbbbbbbbbbbbbbbbbbbbbbbbbNNNNNNNN99999999999999999999999NNNNNNNNuuuuuuvvvvvvwwwwwwwwwwwwwwwwwwKO\n.OutttbbbbbbbbbbbbbbbbbbbbNNNNNN999999999999999999999999999999999999999NNNNNNvvvvvwwwwwwwwwwwwwwwwwwKO\n.OuttttbbbbbbbbbbbbbbbbbbbNN99999TT99999MMTSMMMMMMMMMMMMMMMTSMM999TT9999999NNvvvvwwwwwwwwwwwwwwwwwwwKO\n.OuutttbbbbbbbbbbbbbbbbbbbNN99999TTTMMMMMMTSMMMMMMMMMMMMMMMTSMMMMMTTT999999NNvvvvwwwwwwwwwwwwwwwwwwwKO\n.OKuttttbbbbbbbbbbbbbbbbbbNN99999TTTMMMMMMTSMMMMMMMMMMMMMMMTSMMMMMTTT999999NNvvvwwwwwwwwwwwwwwwwwwwwKO\n..OuuttttbbbbbbbbbbbbbbbbbbNN9999TTTMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMTTT99999NNvvvwwwwwwwwwwwwwwwwwwwwKO\n..OKutttttbbbbbbbbbbbbbbbbbNN9999TSSMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMTSS99999NNvvwwwwwwwwwwwwwwwwwwwwwKO\n...OuuttttttbbbbbbbbbbbbbbbbNN9999MSMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMS9999NNvvvwwwwwwwwwwwwwwwwwwwwKO\n...OKuutttttttbbbbbbbbbbbbbbNN99MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM99NNvvwwwwwwwwwwwwwwwwwwwwwKO\n....OuuuttttttttbbbbbbbbbbbbbNNNMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMNNNvvwwwwwwwwwwwwwwwwwwwwwKO\n....OKuuuuttttttttttttbbbbbbbbbNNMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMNNvvvwwwwwwwwwwwwwwwwwwwwwwKO\n.....OKKuuuutttttttttttttttttttttNNMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMNNvvvwwwwwwwwwwwwwwwwwwwwwwKKO\n......OOKKuuuuttttttttttttttttttttNNMMM9999999999999999999999999MMMNNvvwwwwwwwwwwwwwwwwwwwwwwKKOO\n........OOKKuuuuuuuttttttttttttttttttNN88888TS8888888888TS888888NNvvvwwwwwwwwwwwwwwwwwwwwwwKKOO\n..........OOKKuuuuuuuuuuutttttttttttttttttt8TT8888888888TT88vvvvvvvwwwwwwwwwwwwwwwwwwwwwwKKOO\n............OOKKuucuucuuuuuuuuuutuuuttuuuuuuTTuuuuuuuuuuTTvvvvvvwwwwwwwwwwwwwwwwwwwwwwwKKOO\n..............OOKKKcccccctttuuuuuuuuuuNNNN8888888888888888888NNNNwwwwwwwwwwwwwwwwwwwKKKOO\n................OOOKKKccccccttttuuutuuNNNNN88888888888888888NNNNNwwwwwwwwwwwwwwwwKKKOOO\n...................OOOKKKccccccctttttttttttuvvvvvvvvvvwwwwwwwwwwwwwwwwwwwwwwwwKKKOOO\n......................OOOKKKcccccccctttttttttttttwwwwwwwwwwwwwwwwwwwwwwwwwwKKKOOO\n.........................OOOKKKKccwwcccwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKOOO\n............................OOOOKKKKwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwKKKKOOOO\n................................OOOOKKKKKKKwwwwwwwwwwwwwwwwwKKKKKKKOOOO\n....................................OOOOOOOKKKKKKKKKKKKKKKKKOOOOOOO\n...........................3...11111111222222222222222222222222211111111\n............................11111111112222222222222222222222222221111113111\n................................111111111111133333333333331111111111111\n.....................................11111111111111111111111111111\n............................................111111111111111"],[1,34,20,"..............................R\n............................RRzRR\n...........................RzzzzYR\n...........................RzZzYYR\n..........................RzZzYYggR\n................R..........RzYYggR........R\n...............RzR.........RYYgggR.......RzR\n...R..........RZzYR........RZzgygR......RZzYR....R\n..RzR........RzzYYgR.......RZzYygR.....RzzYYgR..RzR\n.RZzYR........RYYgR.......RZzYYyygR.....RYYgYgRRZzYR\nRzzYYgR.......RzggR.......RZzYYyygR......RgzYgRzzYYgR..RRR\n.RYYggR......RZzYygR.....RZZzYYyyggR.....RZzYygRYYgR..RzYgR\n..RgYgR......RZzYygR.....RZZzYYyyggR.....RZzYygRRgR...RzYgR\n...RzYgR....RZzYYyygR....RZZzYYyyggR....RZzYYyygRR...RzYgR\n..RZzYygR...RZzYYyygR...RZZzYYYYyyggR...RZzYYyygR...RZzYygR\n...RZzYygR.RZZzYYyyggR.RRZZzYYYYyyggRR.RZZzYYyyggR.RZzYygR\n..RZzYYyygR.RZZzYYyyggREZZzzYYYYyyyggERZZzYYyyggR.RZzYYyygR\n..RZzYYyygRRZZzYYYYyyggEZZzzYYYYyyyggEZZzYYYYyyggRRZzYYyygR\n..RZzYYyygREZZzYYYYyyggeZZzzYYYYyyyggrZZzYYYYyyggERZzYYyygR\n..RZZzYYyyggZZzYYYYyyggZZzzzYYYYyyyyggZZzYYYYyyggZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyggR\n..RZZzYYyyggZzzYYYYyyyggZzzzYYYYyyyygZZzzYYYYyyygZZzYYyyZZR\n..RzzZZZZyggzzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyyZZzZZZZzzR\n.RZYYzzzzZZZZzzYYYYyyyyggzzYYYYYyyyyZZzzzYYYYyyyZZZZzzzzYYgR\n..RYYYYYYzzzzZZZZYYyyyyggzzYYYYYyyyyZZzzzYYYZZZZzzzzYYYYYYR\n..RYRCCCRYYYYzzzzZZZZZZZggzYYYYYYyyZZZZZZZZZzzzzYYYYRCCCRYR\n..RRCCCCCRYYYYYYYzzzzzzzZZZZZZZZZZZZZzzzzzzzYYYYYYYRCCCCCRR\n..RCCWXXxxYRFFFRYYYYYYYYzzzzzzzzzzzzzYYYYYYYYRFFFRYCCWXXxxR\n..RCCXXXxxRFFFFFRYYYYYYYYYYYYYAYYYYYYYYYYYYYRFFFFFRCCXXXxxR\n..RxxxxxxxFFWDDddYYYYYYYYYYYYAWaYYYYYYYYYYYYFFWDDddxxxxxxxR\n..RRxxxxxRFFDDDddyyyyyyyYYYYAWBBaYYYYyyyyyyyFFDDDddRxxxxxRR\n..RGRxxxRzdddddddyyyyyyyyyyAWBBAAayyyyyyyyyydddddddzRxxxRGR\n..RGGGGGGZRdddddRyyyyyyyyyAWBBAAAAayyyyyyyyyRdddddRZGGGGGGR\n...RRGGGGGGRdddRgggzggggyyyABAAAAayyyggggzgggRdddRGGGGGGRR\n.....RRRRGGGGGGGGggZggggzgggAAAAagggzggggZggGGGGGGGGRRRR\n.........RRRRGGGGGGGGGGGZggggAAaggggZGGGGGGGGGGGRRRR\n.............RRRRGGGGGGGGGGGGGAGGGGGGGGGGGGGRRRR\n.................RRRRRRRGGGGGGGGGGGGGRRRRRRR\n........................RRRRRRRRRRRRR"]],"cb":57,"gl":[[0,-5],[-17,-7],[17,-7],[-24,-9],[24,-9]]}},"mini":{"W":44,"H":40,"AX":22,"AY":38,"frames":{"dizzy0":{"L":[[0,8,9,"..............R\n..........R..RYR..R\n.........RYR.RZR.RYR\n.........RZRRzzYRRZR\n........RzzYRzzYRzzYR\n........RzzYRzzYRzzYR\n.......RzzzYYzzYzzzYYR\n.......RzzzYYzzYzzzYYR\n......RZZZZZZZZZZZZZZZR\n......RYYDYYYYAYYYYXYYR\n.....ORgggggggBgggggggRO\n....OccRRRRRRRRRRRRRRRmKO\n...ObcccWhccccbbbbttuuvwKO\n..ObcccchcmcccbbbbttuuvwwKO\n.ObbccccccccccbbbbbttuvwwwKO\n.ObbcccBcccBccbbbbbBtuvBwwKO\n.ObbccccBcBcccbbbbbtBuBwwwKO\nOtbbccccBWBcccbbbbbhBWBwwwwKO\nOtbbbcccBBBccbbbbbhWBBBwwwwKO\nOtbbbbcBBcBBbbbbbbhBBtBBwwwKO\nOtbbbbbbbbbbbbbbtthltttwwwwKO\nOubbbbbbbbNbbbbtttNtttwwwwwKO\nOKtb0bbbbbbNNNNNNNuvvwww0wwKO\n.Ott0bbbbttttttuuuvwwwww0wKO\n.OKttttttttttuuuvvwwwwwwwwKO\n..OKuuctucuuuuvvwwwwwwwwwKO\n...OKKKcccccccwwwwwwwwKKKO\n....OOOKKKccwwwwwwwKKKOOO\n.......OOOKKKKKKKKKOOO\n......11111111111111111\n........2222222222222"]]},"dizzy1":{"L":[[0,8,9,"...............R\n...........R..RYR..R\n..........RYR.RZR.RYR\n..........RZRRzzYRRZR\n.........RzzYRzzYRzzYR\n.........RzzYRzzYRzzYR\n........RzzzYYzzYzzzYYR\n........RzzzYYzzYzzzYYR\n.......RZZZZZZZZRRRRRRR\n......ORYYDYYYYAZZZZXZZR\n.....OcRgggggggBYYYYYYYR\n....OcccRRRRRRRRgggggggRO\n...ObcccWhccccbbRRRRRRRwKO\n..ObcccchcmcccbbbbttuuvwwKO\n.ObbccccccccccbbbbbttuvwwwKO\n.ObbcccBcccBccbbbbbBtuvBwwKO\n.ObbccccBcBcccbbbbbtBuBwwwKO\nOtbbccccBWBcccbbbbbhBWBwwwwKO\nOtbbbcccBBBccbbbbbhWBBBwwwwKO\nOtbbbbcBBcBBbbbbbbhBBtBBwwwKO\nOtbbbbbbbbbbbbbbtthltttwwwwKO\nOubbbbbbbbNbbbbtttNtttwwwwwKO\nOKtb0bbbbbbNbNtNtNuvvwww0wwKO\n.Ott0bbbbtttNtNuNuvwwwww0wKO\n.OKttttttttttuuuvvwwwwwwwwKO\n..OKuuctucuuuuvvwwwwwwwwwKO\n...OKKKcccccccwwwwwwwwKKKO\n....OOOKKKccwwwwwwwKKKOOO\n.......OOOKKKKKKKKKOOO\n......11111111111111111\n........2222222222222"]]},"dizzy2":{"L":[[0,8,9,".............R\n.........R..RYR..R\n........RYR.RZR.RYR\n........RZRRzzYRRZR\n.......RzzYRzzYRzzYR\n.......RzzYRzzYRzzYR\n......RzzzYYzzYzzzYYR\n......RzzzYYzzYzzzYYZR\n.....RZZZZZZZZYYYYYYYR\n.....RYYDYYYYAggggXggRO\n.....RgggggggBRRRRRRRvKO\n....OcRRRRRRRRbbbbttuhmKO\n...ObcccWhccccbbbbttuuvwKO\n..ObcccchcmcccbbbbttuuvwwKO\n.ObbccccccccccbbbbbttuvwwwKO\n.ObbcccBcccBccbbbbbBtuvBwwKO\n.ObbccccBcBcccbbbbbtBuBwwwKO\nOtbbccccBWBcccbbbbbhBWBwwwwKO\nOtbbbcccBBBccbbbbbhWBBBwwwwKO\nOtbbbbcBBcBBbbbbbbhBBtBBwwwKO\nOtbbbbbbbbbbbbbbtthltttwwwwKO\nOubbbbbbbbNbbbbtttNtttwwwwwKO\nOKtb0bbbbbbNNNNNNNuvvwww0wwKO\n.Ott0bbbbttttttuuuvwwwww0wKO\n.OKttttttttttuuuvvwwwwwwwwKO\n..OKuuctucuuuuvvwwwwwwwwwKO\n...OKKKcccccccwwwwwwwwKKKO\n....OOOKKKccwwwwwwwKKKOOO\n.......OOOKKKKKKKKKOOO\n......11111111111111111\n........2222222222222"]]},"roll0":{"L":[[0,8,11,".........OO...O\n........OWCOOOZOOOOO\n........OCXXXYYYYYYZO\n......OOYyXyyyyyyyyYYOO\n.....OYYygXggggggggyyYZO\n....OYyyggcccccccbbggyYYO\n...OYyggcccccccccbbbtgyyZO\n...OyggcccmccccccbbbbtggYO\n..OYgccWhmcccccccbbbbtuvyYO\n.OYygcchmcccccccbbbbttuvgyGO\n.OygccmcccccccccbbbbtttuwgZO\n.OgbcccccccccccbbbbbttuuwwYO\n.OgbccccccccccbbbbbtttuuwwyO\n.OgbcccccccccbbbbbtttuuvwwgO\nOYtbbcccNNcbbbbbbtNNtuuvwwwYO\n.OGbbccccNNNbbbbtttNNNvwwwGO\n.OZtbbbbNWfNbbbtttNWfNvwwwGO\n.OYttbbbNfNNbbttttNfNNwwwwGO\n.OyGtbbbbNNbtttttuuNNwwwwGZO\n.OgZGttbbbtttttuuuuvwwwwGZYO\n..OYZuttttttttuuuvvwwwwwGYO\n...OYGGutttuuuuuvvwwwwGGZO\n...OyZZGuuuuuuvvwwwwwGGZYO\n....OYYZGGvvvvwwwwwGGZZYO\n.....OyYZZGGGGGGGGGGZYYO\n......OOYYZZZZZZZZZZYOO\n........OyYYYYYYYYYYO\n.........OOOOOyOOOOO\n..............O"]]},"roll1":{"L":[[0,8,11,"..............O\n.........OOOOOZOOOOOO\n........OutttYYYYYZWCOO\n......OOtbbbbyyyyyYCXXXO\n.....OtbbccccgggggyYXGwO\n....OtbbcccccccccbgyXGGwO\n...OtbcccccccccccbbgyZGwwO\n...ObbccccmccccccbbbgYGGwO\n..OtbccWhmcccccccbbbbyZGwwO\n.OubbcchmcccccccbbbbtgYGwwwO\nOWFbccmcccccccccbbbbttyGwwwO\nOFDDDccccccccccbbbbbttgGwwwO\n.ODbccccccccccbbbbbtttuGwwwO\n.ODbcccccccccbbbbbtttuuZwwwO\nOwtbbcccNNcbbbbbbtNNtuuYwwwwO\n.OtbbccccNNNbbbbtttNNNvywwwO\n.OutbbbbNWfNbbbtttNWfNvgwwwO\n.OvttbbbNfNNbbttttNfNNGGwwwO\n.OwutbbbbNNbtttttuuNNwGZwwwO\n.OwvuttbbbtttttuuuuvwGGYwwwO\n..OwvuttttttttuuuvvwwGZywwO\n...OwvuutttuuuuuvvwwGGYgwO\n...OwwwvuuuuuuvvwwwGGZywwO\n....OwwwwwvvvvwwwwGGZYgwO\n.....OwwwwwwwGGGGGGZYywO\n......OOwwwwwZZZZZZYyOO\n........OwwwwYYYYYYyO\n.........OOOOOyOOOOO\n..............O"]]},"roll2":{"L":[[0,8,11,"..............O\n.........OOOOOGOOOOO\n.......OOuttttGttuvwO\n......OWFbbbbbGbbttuwOO\n.....OtFDDDcccGbbbttuwwO\n....OtbbDcccccGccbbttuwwO\n...OtbccDcccccGccbbbtuvwwO\n...ObbccccmcccGccbbbbtuwwO\n..OtbccWhmccccGccbbbbtuvwwO\n.OubbcchmcccccGcbbbbttuvwWCOO\n.OtbccmcccccccGcbbbbtttuwCXXXO\n.OtbccccccccccGbbbbbttuuwwXOO\n.OtbccccccccccGbbbbtttuuwwXO\n.OtbcccccccccbZbbbtttuuvwwwO\nOwtbbcccNNcbbbYbbtNNtuuvwwwwO\n.OtbbccccNNNbbybtttNNNvwwwwO\n.OutbbbbNWfNbbgtttNWfNvwwwwO\n.OvttbbbNfNNbbGtttNfNNwwwwwO\n.OwutbbbbNNbttGttuuNNwwwwwwO\n.OwvuttbbbttttGuuuuvwwwwwwwO\n..OwvuttttttttGuuvvwwwwwwwO\n...OwvuutttuuuGuvvwwwwwwwO\n...OwwwvuuuuuuGvwwwwwwwwwO\n....OwwwwwvvvvGwwwwwwwwwO\n.....OwwwwwwwwGwwwwwwwwO\n......OOwwwwwwZwwwwwwOO\n........OwwwwwYwwwwwO\n.........OOOOOyOOOOO\n..............O"]]},"roll3":{"L":[[0,8,11,"..............O\n.........OOOOOZOOOOO\n........OGZYYYYYtuvwO\n......OOGZYyyyyybttuwOO\n.....OtGZYygggggbbttuwwO\n....OtGGYygccccccbbttuwwO\n...OtbGZygcccccccbbbtuvwwO\n...ObGGYgcmccccccbbbbtuwwO\n..OtbGZWhmcccccccbbbbtuvwwO\n.OubbGYhmcccccccbbbbttuvwwwO\n.OtbcGmcccccccccbbbbtttuwwwO\n.OtbcGgccccccccbbbbbttuuwwwO\nOWBbcGccccccccbbbbbtttuuwwwO\nOBAAAZcccccccbbbbbtttuuvwwwO\nOwAbbYccNNcbbbbbbtNNtuuvwwwwO\n.OAbbycccNNNbbbbtttNNNvwwwwO\n.OutbgbbNWfNbbbtttNWfNvwwwwO\n.OvttGGbNfNNbbttttNfNNwwwwwO\n.OwutZGbbNNbtttttuuNNwwwWCwO\n.OwvuYGGbbtttttuuuuvwwwwCXXXO\n..OwvyZGttttttuuuvvwwwwwwXOO\n...OwgYGGttuuuuuvvwwwwwwwXO\n...OwwyZGGuuuuvvwwwwwwwwwO\n....OwgYZGGvvvwwwwwwwwwwO\n.....OwyYZGGGGGGwwwwwwwO\n......OOyYZZZZZZwwwwwOO\n........OyYYYYYYwwwwO\n.........OOOOOyOOOOO\n..............O"]]}}}};
  const R18_IMG = {};
  let r18Scratch = null;

  function r18Bake(setName, frName, li, palKey) {
    const ck = setName + '|' + frName + '|' + li + '|' + palKey;
    const hit = R18_IMG[ck];
    if (hit) return hit;
    const set = setName === 'mini' ? R18.mini : R18;
    const F = set.frames[frName];
    const lay = F && F.L[li];
    if (!lay) return null;
    const rows = lay[3].split('\n');
    let w = 0;
    for (let j = 0; j < rows.length; j++) if (rows[j].length > w) w = rows[j].length;
    const h = rows.length;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    const pal = R18.pal[palKey] || R18.pal.k;
    for (let j = 0; j < h; j++) {
      const row = rows[j];
      for (let i = 0; i < row.length; i++) {
        const ch = row.charAt(i);
        if (ch === '.') continue;
        const col = pal[ch];
        if (!col) continue;
        x.fillStyle = col;
        x.fillRect(i, j, 1, 1);
      }
    }
    const im = { c: c, x: lay[1], y: lay[2], w: w, h: h };
    R18_IMG[ck] = im;
    return im;
  }

  function r18DrawSet(ctx, setName, frName, sx, footY, palKey) {
    const set = setName === 'mini' ? R18.mini : R18;
    const F = set.frames[frName];
    if (!F) return false;
    for (let i = 0; i < F.L.length; i++) {
      const im = r18Bake(setName, frName, i, palKey);
      if (!im) continue;
      ctx.drawImage(im.c, sx - set.AX + im.x, footY - set.AY + im.y);
    }
    return true;
  }

  /* 피격 실루엣 플래시 — 프레임 레이어를 오프스크린에 합성해 흰색으로 덮는다 */
  function r18Flash(ctx, setName, frName, sx, footY, palKey, alpha) {
    if (alpha <= 0.02) return;
    const set = setName === 'mini' ? R18.mini : R18;
    const F = set.frames[frName];
    if (!F) return;
    if (!r18Scratch || r18Scratch.width !== set.W || r18Scratch.height !== set.H) {
      r18Scratch = document.createElement('canvas'); r18Scratch.width = set.W; r18Scratch.height = set.H;
    }
    const sc = r18Scratch.getContext('2d');
    sc.setTransform(1, 0, 0, 1, 0, 0);
    sc.clearRect(0, 0, set.W, set.H);
    sc.imageSmoothingEnabled = false;
    for (let i = 0; i < F.L.length; i++) {
      const im = r18Bake(setName, frName, i, palKey);
      if (im) sc.drawImage(im.c, im.x, im.y);
    }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.filter = 'brightness(0) invert(1)';
    ctx.drawImage(r18Scratch, sx - set.AX, footY - set.AY);
    ctx.restore();
  }

  /* 컷신 전용 — 굽힌 레이어를 임의 배율로 블릿 (기준점 ax,ay → dstX,dstY) */
  function r18DrawScaled(ctx, setName, frName, li, palKey, ax, ay, dstX, dstY, scaleX, scaleY) {
    const im = r18Bake(setName, frName, li, palKey);
    if (!im) return;
    const dx = dstX + (im.x - ax) * scaleX;
    const dy = dstY + (im.y - ay) * scaleY;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(im.c, dx, dy, im.w * scaleX, im.h * scaleY);
    ctx.restore();
  }

  /* 왕관 보석 반짝임 (런타임 트윙클 — 굽힌 프레임 위 좌표만) */
  function r18GemGlint(ctx, frName, sx, footY, t, palKey) {
    const F = R18.frames[frName];
    if (!F || !F.gl) return;
    const gi = Math.floor((t || 0) * 2.4) % F.gl.length;
    const g = F.gl[gi];
    const gx = sx + g[0], gy = footY - R18.AY + F.cb + g[1];
    const hot = palKey === 'r' ? '#ffd0a0' : '#fff6c0';
    const on = (Math.floor((t || 0) * 2.4) % 2) === 0;
    if (on) {
      R(ctx, gx - 3, gy, 7, 1, hot); R(ctx, gx, gy - 3, 1, 7, hot);
      R(ctx, gx - 1, gy - 1, 3, 3, '#ffffff');
    } else {
      R(ctx, gx - 1, gy, 3, 1, hot); R(ctx, gx, gy - 1, 1, 3, hot);
      R(ctx, gx, gy, 1, 1, '#ffffff');
    }
  }

  /* 광폭화 오라 — 프레임 실루엣을 딥크림슨·진홍으로 물들여 몸 뒤에 겹쳐 그린다 (맥동) */
  const R18_SIL = {};
  function r18Sil(frName, color) {
    const ck = 'sil|' + frName + '|' + color;
    if (R18_SIL[ck]) return R18_SIL[ck];
    const F = R18.frames[frName];
    if (!F) return null;
    const c = document.createElement('canvas'); c.width = R18.W; c.height = R18.H;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    for (let i = 0; i < F.L.length; i++) {
      const im = r18Bake('big', frName, i, 'k');
      if (im) x.drawImage(im.c, im.x, im.y);
    }
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color;
    x.fillRect(0, 0, R18.W, R18.H);
    R18_SIL[ck] = c;
    return c;
  }
  function r18RageAura(ctx, frName, sx, footY, t) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 6.2);
    const sc1 = 1.085 + pulse * 0.022;
    const sc2 = 1.035 + pulse * 0.016;
    const a = r18Sil(frName, '#7a1030');
    const b = r18Sil(frName, '#ff3d5a');
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (a) { ctx.globalAlpha = 0.30 + 0.12 * pulse; ctx.drawImage(a, Math.round(sx - R18.AX * sc1), Math.round(footY - (R18.AY - 3) * sc1 - 3 * sc1), Math.round(R18.W * sc1), Math.round(R18.H * sc1)); }
    if (b) { ctx.globalAlpha = 0.34 + 0.18 * pulse; ctx.drawImage(b, Math.round(sx - R18.AX * sc2), Math.round(footY - (R18.AY - 3) * sc2 - 3 * sc2), Math.round(R18.W * sc2), Math.round(R18.H * sc2)); }
    ctx.restore();
    // 타오르는 불티 (위쪽으로 피어오르는 작은 잔불)
    for (let i = 0; i < 7; i++) {
      const ph = (t * 1.7 + i * 0.29) % 1;
      const px = Math.round(sx + Math.sin(i * 2.3 + t * 3) * (44 - i * 3));
      const py = Math.round(footY - 66 - ph * 26 + Math.sin(i + t * 4) * 2);
      if (ph < 0.55) { R(ctx, px - 1, py - 2, 2, 3, '#ff5a7a'); R(ctx, px - 1, py - 3, 2, 1, '#ffd0a0'); }
      else R(ctx, px - 1, py - 1, 2, 2, '#c81e56');
    }
  }

  /* 왕관 — 컷신에서 부르는 굽힌 보석 왕관 레이어 블릿 (baseY = 밴드 아랫면 중심) */
  function drawKingCrown(ctx, cx, baseY, t, small, scaleMul) {
    const s = (small ? 0.55 : 1) * (scaleMul || 1);
    // 컷신은 '돔 꼭대기 + 3px' 를 baseY 로 넘긴다 — R18 왕관은 젤리에 7px 눌려 박히므로 그만큼 내려 앉힌다
    const ay = R18.frames.roar.cb;
    r18DrawScaled(ctx, 'big', 'roar', 1, small ? 'k' : 'r', R18.AX, ay, Math.round(cx), Math.round(baseY + 7 * s), s, s);
  }
  /* 젤리 몸통 — 컷신(1→2 부풀기·2→3 합체)에서 부르는 굽힌 레이어 스케일 블릿 */
  function drawKingBody(ctx, cx, footY, w, h, t, hitFlash, mode, eyeGlow) {
    if (w < 40) {
      // 2→3 합체: 작은 미니 킹 몸통이 자라난다
      const kx = w / 26, ky = h / 22;
      r18DrawScaled(ctx, 'mini', 'dizzy0', 0, 'k', R18.mini.AX, R18.mini.AY - 1, Math.round(cx), Math.round(footY), kx, ky);
      return;
    }
    // 1→2 분열 직전: 크림슨-바이올렛 광폭화('r') 포효 프레임
    const kx = w / 101, ky = h / 81;
    r18DrawScaled(ctx, 'big', 'roar', 0, 'r', R18.AX, R18.AY - 1, Math.round(cx), Math.round(footY), kx, ky);
  }

  /* 엔진 mode → R18 프레임 이름 */
  function r18KingFrame(k, t) {
    if ((k.hitFlash || 0) > 0) return 'hurt';
    const m = k.mode || 'idle';
    if (m === 'compress') return 'squash';
    if (m === 'leap' || m === 'mark' || m === 'fall') return 'jump';
    if (m === 'shock') return 'slam';
    if (m === 'recover') return 'recover';
    return 'idle' + (Math.floor((t || 0) * 3.2) % 4);
  }

  function drawKing(ctx, k, t) {
    if (k.phase === 3) return drawKingFinal(ctx, k, t);
    const yOff = k.yOff || 0;
    // 그림자 (점프 높이에 따라 작아진다)
    const lost = Math.max(0, -yOff);
    const sw = Math.round(96 * Math.max(0, 1 - lost / 170));
    if (sw >= 8) {
      ellPx(ctx, Math.round(k.x), GY, Math.round(sw / 2), 4, 'rgba(6,4,12,0.42)');
      ellPx(ctx, Math.round(k.x), GY, Math.round(sw / 3), 2, 'rgba(4,2,8,0.4)');
    }
    const x = Math.round(k.x) + (k.hitFlash > 0 ? (Math.floor(k.hitFlash * 90) % 2 ? 2 : -2) : 0);
    const fy = Math.round(GY + yOff);
    const fr = r18KingFrame(k, t);
    const rage = !!(k.maxHp > 0 && k.hp != null && k.hp > 0 && k.hp <= k.maxHp * 0.35);
    const pk = rage ? 'r' : 'k';
    if (rage) r18RageAura(ctx, fr, x, fy, t);
    r18DrawSet(ctx, 'big', fr, x, fy, pk);
    r18GemGlint(ctx, fr, x, fy, t, pk);
    if (k.hitFlash > 0) r18Flash(ctx, 'big', fr, x, fy, pk, k.hitFlash > 0.1 ? 0.55 : 0.26);
  }

  /* ---------- 킹 슬라임 3페이즈 「최후의 발악 킹 슬라임」 (26×26/26×22 히트박스 유지) ---------- */
  function drawKingFinal(ctx, k, t) {
    const dir = (k.facing || (k.rollVx >= 0 ? 1 : -1)) >= 0 ? 1 : -1;
    const hitShake = k.hitFlash > 0 ? (Math.floor(k.hitFlash * 90) % 2 ? 2 : -2) : 0;
    const W3 = CFG.KING_FINAL.w, H3 = CFG.KING_FINAL.h, HD = CFG.KING_FINAL.dizzyH;
    if (k.mode === 'dizzy') {
      const wob = Math.round(Math.sin(t * 14) * 1.5);
      const x = Math.round(k.x) + wob + hitShake;
      ellPx(ctx, x, GY + 1, 12, 3, 'rgba(6,4,12,0.4)');
      const fr = 'dizzy' + (Math.floor(t * 6) % 3);
      r18DrawSet(ctx, 'mini', fr, x, GY, 'k');
      // 머리 위 빙빙 도는 별 3개 (작은 왕관 위로)
      for (let i = 0; i < 3; i++) {
        const a = t * 3.4 + i * (Math.PI * 2 / 3);
        const sx = Math.round(x + Math.cos(a) * 12), sy = Math.round(GY - 30 + Math.sin(a) * 3);
        R(ctx, sx - 1, sy - 2, 3, 5, '#3a2a10'); R(ctx, sx - 2, sy - 1, 5, 3, '#3a2a10');
        R(ctx, sx - 1, sy - 1, 3, 3, i % 2 ? '#ffe066' : '#fff2a8'); R(ctx, sx, sy, 1, 1, '#ffffff');
      }
      for (let i = 0; i < 4; i++) { const a = -t * 2.2 + i * 1.57; R(ctx, x + Math.cos(a) * 15, GY - 24 + Math.sin(a) * 3, 2, 2, 'rgba(200,180,255,0.75)'); }
      if (k.hitFlash > 0) r18Flash(ctx, 'mini', fr, x, GY, 'k', k.hitFlash > 0.08 ? 0.72 : 0.46);
      return;
    }
    // mode 'roll' — 26Ø 구르는 젤리 공 (왕관 띠·보석이 함께 회전)
    const x = Math.round(k.x) + hitShake;
    ellPx(ctx, x, GY + 1, 13, 3, 'rgba(6,4,12,0.4)');
    const fr = 'roll' + (Math.floor((k.rollRot || 0) * 0.55) % 4);
    // 속도선 (진행 반대쪽으로 짧게)
    for (let i = 0; i < 3; i++) {
      const len = 6 - i;
      R(ctx, x - dir * (16 + i * 3) - (dir < 0 ? len : 0), GY - 20 + i * 6, len, 2, i === 0 ? '#9a8cff' : (i === 1 ? '#6a5ac0' : '#4a3a7a'));
    }
    r18DrawSet(ctx, 'mini', fr, x, GY, 'k');
    if (k.hitFlash > 0) r18Flash(ctx, 'mini', fr, x, GY, 'k', k.hitFlash > 0.08 ? 0.72 : 0.46);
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
        // 부풀어 오르는 킹 슬라임 (라운드 15 킹 외형 그대로 — 젤리 몸통 + 보석 왕관 + 사나운 눈)
        const bx = cx + sh;
        ellPx(ctx, bx, GY + 1, Math.round(w * 0.44), 3, 'rgba(6,4,12,0.42)');
        drawKingBody(ctx, bx, GY, w, h, t, 0, 'idle');
        drawKingCrown(ctx, bx, GY - h + 3, t, false, w / 96);
        // 몸에 번져 나가는 균열 (q 가 커질수록 길어지고 하얗게 타오른다)
        const cr = q > 0.5;
        const cracks = [[-0.34, 0.52, -1], [0.3, 0.46, 1], [-0.05, 0.34, -1], [0.18, 0.62, 1]];
        cracks.forEach(function (c, ci) {
          let px = bx + Math.round(w * c[0]), py = Math.round(GY - h * c[1]);
          const len = Math.round((8 + 26 * q) * (ci === 0 ? 1 : 0.75));
          for (let k = 0; k < len; k++) {
            const col = cr ? '#fff2ff' : (k % 3 === 0 ? '#c8b8ff' : '#8a7ae0');
            R(ctx, px, py, cr ? 3 : 2, cr ? 3 : 2, col);
            px += (c[2] > 0 ? 1 : -1) * (k % 3 === 0 ? 1 : 0) + (k % 2 ? 1 : 0);
            py += (k % 4 === 0 ? 1 : -1);
          }
        });
        // 터지기 직전 섬광
        if (q > 0.82) { ctx.globalAlpha = (q - 0.82) / 0.18 * 0.55; drawPixelDisc(ctx, bx, GY - h * 0.5, Math.round(w * 0.55), '#ffffff'); ctx.globalAlpha = 1; }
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
          ctx.globalAlpha = 0.40;
          drawPixelDisc(ctx, px - Math.cos(a) * 4, py - Math.sin(a) * 3, 2, '#5a4a9a');
          ctx.globalAlpha = 1;
          // 둥글둥글한 검은 점액 방울 (외곽선 + 본체 + 보라 하이라이트)
          const rr2 = sz === 6 ? 3 : (sz === 5 ? 2 : 2);
          drawPixelDisc(ctx, px, py, rr2 + 1, '#0d0c14');
          drawPixelDisc(ctx, px, py, rr2, i % 2 ? '#1b1930' : '#2d2b40');
          R(ctx, px - 1, py - rr2, 2, 1, i % 3 === 0 ? '#b39cff' : '#7a68c8');
          R(ctx, px - rr2 + 1, py - 1, 1, 1, '#4a3d80');
        }
        // 가운데로 빨려드는 소용돌이
        R(ctx, cx - 4, GY - 14, 8, 3, 'rgba(190,170,255,' + (0.35 + 0.45 * q).toFixed(2) + ')');
        R(ctx, cx - 2, GY - 16, 4, 2, 'rgba(230,220,255,' + (0.25 + 0.45 * q).toFixed(2) + ')');
      } else if (cut.t < formEnd) {
        const q = (cut.t - gatherEnd) / (formEnd - gatherEnd);
        const w = Math.round(10 + 16 * q), h = Math.round(8 + 14 * q);
        ellPx(ctx, cx, GY + 1, Math.round(w * 0.45), 2, 'rgba(6,4,12,0.4)');
        drawKingBody(ctx, cx, GY, w, h, t, 0, 'idle');
        if (q > 0.4) drawKingCrown(ctx, cx, GY - h + 2, t + 0.3, true, Math.max(0.45, w / 26 * 0.55));
        for (let i = 0; i < 8; i++) {
          const a = Math.PI * 2 * i / 8 + t * 5;
          const rr3 = 18 - 8 * q;
          R(ctx, cx + Math.cos(a) * rr3, GY - 12 + Math.sin(a) * rr3 * 0.6, 2, 2, i % 2 ? '#fff2a8' : '#9a8cff');
        }
      } else {
        const q = Math.max(0, Math.min(1, (cut.t - formEnd) / Math.max(0.01, total - formEnd)));
        if (q < 0.6) {
          const f = q / 0.6;
          ctx.globalAlpha = 1 - f;
          drawPixelDisc(ctx, cx, GY - 13, Math.round(8 + 26 * f), '#fff2ff');
          ctx.globalAlpha = 1;
        }
        // 완성된 꼬마 킹 슬라임 (3페이즈 헤롱헤롱 모습 — 새 미니 킹 외형 그대로)
        drawKingFinal(ctx, { x: cx, mode: 'dizzy', hitFlash: 0, facing: 1, phase: 3 }, t);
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
    lookKeyIndex: function (look) { const i = NB2.keys.indexOf(NB2.look[look]); return i < 0 ? 0 : i; },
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

  /* (라운드 16: 구 NB2 drawPlayer 본체는 새 네이티브 픽셀 리그 drawPlayer 로 대체됨 — 아래 라운드 16 블록) */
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
    const bx = Math.round(x) + 14, by = footY - 50 - zt;   // 라운드 17: 68×64 프레임 SD 스누즈 머리 위로
    R(ctx, bx, by, 4, 1, '#fff2a8'); R(ctx, bx + 2, by + 1, 1, 1, '#fff2a8'); R(ctx, bx + 1, by + 2, 1, 1, '#fff2a8'); R(ctx, bx, by + 3, 4, 1, '#fff2a8');
    R(ctx, bx + 6, by - 9 + zt2 * 2, 3, 1, '#ffd94a'); R(ctx, bx + 7, by - 8 + zt2 * 2, 1, 1, '#ffd94a'); R(ctx, bx + 6, by - 7 + zt2 * 2, 3, 1, '#ffd94a');
  }
  /* (라운드 16: 구 NB2 drawNpc 는 새 네이티브 픽셀 리그 drawNpc 로 대체) */
  /* NPC 소품 — 2027-01-01 라운드 15: 메이플 리메이크풍 고급 픽셀 아트로 전면 재제작
   *  · 2026-12-29 라운드 14r: NB2 NPC(반폭 19~23px) 옆으로 밀어 겹치지 않게 +12px 이동
   *  · 2026-12-29 라운드 14t: 캐릭터 키 57px 에 맞춰 1.6~1.9× 크기 (무기 26×46 · 모루 24×22 · 자루 24×24 · 선반 28×42 · 이정표 26×44)
   *  · 박스 안쪽 좌표 px(a, b, w, h, c): a=왼쪽(0..W) · b=위(0..H, 바닥은 footY) — 모두 정수 픽셀
   *  · 소품마다 반짝임·불씨·약병 하이라이트가 살아 움직인다 (t 사용) */
  const NB2_PROP_DX = 12;
  function drawNpcProps(ctx, look, x, footY, t) {
    if (NB2.look[look]) x += NB2_PROP_DX;
    const OX = Math.round(x);
    const TT = t || 0;
    function prop(off, W, H, draw) {
      const ox = OX + off, oy = Math.round(footY) - H;
      draw(function (a, b, w, h, c) { R(ctx, ox + a, oy + b, w, h, c); });
    }
    const OL = '#2a1a10';
    if (look === 'weapon') {
      // ── 무기 거치대 (26×46) — 나무 기둥 2개 · 가로대 · 반짝이는 은빛 대검 · 창 ──
      prop(12, 26, 46, function (px) {
        const W0 = '#5a3418', W1 = '#7a4a26', W2 = '#9a6234', W3 = '#c08a52';
        const I0 = '#3a4250', I1 = '#66748a', I2 = '#9fb0c6', I3 = '#d8e4f2', I4 = '#ffffff';
        const G1 = '#c9961a', G2 = '#ffd23f', G3 = '#fff2a8';
        // 받침 그림자
        px(1, 43, 24, 2, 'rgba(10,8,4,0.30)');
        // 왼쪽 기둥
        px(0, 4, 5, 40, OL); px(1, 5, 3, 38, W1); px(1, 5, 1, 38, W2); px(3, 5, 1, 38, W0);
        px(0, 2, 5, 4, OL); px(1, 3, 3, 2, W3); px(1, 3, 3, 1, '#e0b070');
        px(0, 41, 6, 4, OL); px(1, 42, 4, 2, W1); px(1, 42, 4, 1, W3);
        // 오른쪽 기둥
        px(21, 4, 5, 40, OL); px(22, 5, 3, 38, W1); px(22, 5, 1, 38, W2); px(24, 5, 1, 38, W0);
        px(21, 2, 5, 4, OL); px(22, 3, 3, 2, W3); px(22, 3, 3, 1, '#e0b070');
        px(20, 41, 6, 4, OL); px(21, 42, 4, 2, W1); px(21, 42, 4, 1, W3);
        // 위 가로대 + 금장 못
        px(0, 1, 26, 5, OL); px(1, 2, 24, 3, W1); px(1, 2, 24, 1, W3); px(1, 4, 24, 1, W0);
        px(2, 3, 2, 1, G2); px(22, 3, 2, 1, G2);
        // 아래 선반
        px(0, 39, 26, 4, OL); px(1, 40, 24, 2, W1); px(1, 40, 24, 1, W2);
        px(1, 43, 3, 3, OL); px(22, 43, 3, 3, OL);
        for (let k = 0; k < 3; k++) px(6 + k * 6, 44, 2, 1, W1);
        // ── 대검 (은빛 칼날 · 황금 가드 · 가죽 손잡이) ──
        px(10, 5, 4, 3, OL); px(11, 6, 2, 1, I3);                      // 칼끝
        px(8, 7, 8, 20, OL);
        px(9, 8, 6, 18, I1); px(9, 8, 2, 18, I3); px(11, 8, 2, 18, I2); px(13, 8, 2, 18, I1);
        for (let k = 0; k < 4; k++) px(10, 12 + k * 4, 1, 2, I3);       // 칼날 결
        px(9, 8, 1, 3, I4);                                             // 칼끝 광택
        px(5, 27, 14, 4, OL); px(6, 28, 12, 2, G2); px(6, 28, 12, 1, G3); px(6, 29, 12, 1, G1);
        px(4, 28, 2, 2, G2); px(18, 28, 2, 2, G2);
        px(10, 31, 6, 8, OL); px(11, 31, 4, 8, W0); px(11, 33, 4, 1, W2); px(11, 35, 4, 1, W2); px(11, 37, 4, 1, W2);
        px(9, 38, 8, 3, OL); px(10, 38, 6, 2, G2); px(10, 38, 6, 1, G3);
        // ── 창 (나무 자루 + 은빛 창날 + 황금 결속끈) ──
        px(18, 12, 3, 27, OL); px(19, 12, 1, 27, W3); px(20, 12, 1, 27, W1);
        px(17, 3, 5, 9, OL); px(18, 4, 3, 7, I1); px(18, 4, 1, 7, I3); px(19, 5, 1, 4, I4); px(20, 4, 1, 7, I1);
        px(16, 3, 1, 3, OL); px(22, 3, 1, 3, OL); px(16, 7, 1, 3, OL); px(22, 7, 1, 3, OL);
        px(17, 12, 5, 2, OL); px(18, 12, 3, 1, G2);
        // 반짝임 (대검 칼끝 · 창끝 교차)
        const gl = Math.floor(TT * 3.2) % 4;
        if (gl === 0) { px(10, 5, 1, 5, '#ffffff'); px(8, 7, 5, 1, '#ffffff'); px(10, 7, 1, 1, I4); }
        else if (gl === 2) { px(19, 2, 1, 4, '#ffffff'); px(17, 4, 5, 1, '#ffffff'); }
      });
    } else if (look === 'smith') {
      // ── 모루 + 망치 + 불씨 (24×22) ──
      prop(12, 24, 22, function (px) {
        const W0 = '#5a3418', W1 = '#7a4a26', W2 = '#9a6234', W3 = '#c08a52';
        const I0 = '#2e323c', I1 = '#49505e', I2 = '#6c7688', I3 = '#a8b4c8', I4 = '#e8f0fa';
        px(2, 20, 20, 2, 'rgba(10,8,4,0.30)');
        // 나무 받침 (통나무)
        px(1, 15, 22, 6, OL); px(2, 16, 20, 4, W1); px(2, 16, 20, 1, W3); px(2, 19, 20, 1, W0);
        px(5, 17, 3, 1, W0); px(13, 18, 4, 1, W0); px(9, 17, 2, 1, W2);
        // 모루 밑판
        px(4, 11, 16, 4, OL); px(5, 12, 14, 2, I1); px(5, 12, 14, 1, I3); px(5, 13, 14, 1, I0);
        // 모루 허리
        px(7, 7, 10, 4, OL); px(8, 8, 8, 3, I0); px(8, 8, 1, 3, I2); px(12, 8, 1, 3, I1);
        // 모루 몸통 (뿔 달린 윗면)
        px(0, 3, 24, 6, OL);
        px(1, 4, 22, 4, I1); px(1, 4, 22, 1, I3); px(2, 4, 8, 1, I4); px(1, 7, 22, 1, I0);
        px(2, 5, 18, 2, I2); px(2, 5, 6, 1, I3);
        px(0, 5, 2, 2, I3); px(0, 6, 2, 1, I1);            // 왼쪽 뿔
        px(21, 4, 2, 4, I0);                                // 오른쪽 면
        // 달궈진 쇠의 붉은 반사광 (맥동)
        const gl2 = 0.45 + 0.35 * Math.sin(TT * 5);
        ctx.globalAlpha = gl2; px(5, 4, 5, 1, '#ffb04a'); px(6, 5, 3, 1, '#ff7a2a'); ctx.globalAlpha = 1;
        // 망치 (나무 자루 + 쇠 머리)
        for (let k = 0; k < 10; k++) px(15 + Math.round(k * 0.42), 15 - k, 3, 2, OL);
        for (let k = 1; k < 10; k++) px(16 + Math.round(k * 0.42), 15 - k, 1, 1, W3);
        px(18, 1, 7, 5, OL); px(19, 2, 5, 3, I2); px(19, 2, 5, 1, I4); px(19, 4, 5, 1, I0);
        // 튀는 불티 (살아 움직임)
        for (let k = 0; k < 3; k++) {
          const ph = (TT * (1.1 + k * 0.35) + k * 0.37) % 1;
          if (ph > 0.8) continue;
          px(8 + k * 4 + Math.round(Math.sin(TT * 9 + k * 2) * 1.5), Math.round(3 - ph * 4), 1, 1, k % 2 ? '#ffd94a' : '#ff8a3a');
        }
      });
    } else if (look === 'loot') {
      // ── 전리품 자루 + 금화 (24×24) — 밧줄로 묶은 가죽 자루 · 헝겊 조각 · 반짝이는 금화 ──
      prop(12, 24, 24, function (px) {
        const L0 = '#7a5222', L1 = '#b08038', L2 = '#d8a858', L3 = '#f2cf88', L4 = '#fff0c0';
        px(2, 22, 21, 2, 'rgba(10,8,4,0.30)');
        const hw = [2, 2, 3, 4, 4, 5, 5, 6, 8, 9, 10, 10, 10, 10, 10, 10, 10, 10, 9, 9, 8, 7, 6, 4];
        for (let y = 0; y < hw.length; y++) {
          const h = hw[y], x0 = 12 - h;
          px(x0 - 1, y, h * 2 + 2, 1, OL);
          px(x0, y, h * 2, 1, y < 6 ? L3 : L2);
          // 왼쪽 밝은 면 · 오른쪽 그늘
          if (y >= 5) { px(x0 + 1, y, Math.max(1, Math.round(h * 0.42)), 1, y > 19 ? L1 : L3); px(x0 + h * 2 - Math.max(1, Math.round(h * 0.34)), y, Math.max(1, Math.round(h * 0.34)), 1, y > 18 ? L0 : L1); }
          if (y > 20) px(x0 + 1, y, h * 2 - 2, 1, L0);
        }
        // 밧줄 묶음 (가운데 매듭 + 양쪽 끈)
        px(7, 5, 10, 2, OL); px(8, 5, 8, 1, '#8a6a3a'); px(8, 6, 8, 1, '#5c3b1a');
        px(11, 4, 2, 4, OL); px(12, 4, 1, 4, '#c9961a'); px(12, 5, 1, 1, '#5c3b1a');
        px(5, 6, 3, 2, OL); px(6, 6, 2, 1, '#8a6a3a'); px(17, 6, 3, 2, OL); px(17, 6, 2, 1, '#8a6a3a');
        // 접힌 주름
        px(7, 10, 1, 5, L1); px(15, 11, 1, 6, L0); px(10, 14, 5, 1, L1); px(8, 17, 3, 1, L1);
        // 초록 헝겊 조각 (누더기 패치 + 바느질)
        px(8, 11, 7, 7, OL); px(9, 12, 5, 5, '#5fb64e'); px(9, 12, 5, 1, '#8ae668'); px(9, 16, 5, 1, '#3f8a3c');
        px(11, 13, 1, 3, '#3f8a3c'); px(9, 12, 1, 1, '#d8ffb8'); px(13, 15, 1, 1, '#d8ffb8');
        // 바닥에 흘린 금화 3닢 (+ 반짝임)
        [[14, 20], [18, 19], [21, 21]].forEach(function (c) {
          px(c[0] - 1, c[1] - 1, 6, 1, OL); px(c[0] - 1, c[1] + 2, 6, 1, OL); px(c[0] - 2, c[1], 8, 2, OL);
          px(c[0] - 1, c[1], 6, 2, '#ffd23f'); px(c[0], c[1], 3, 1, '#fff2a8'); px(c[0] + 2, c[1] + 1, 3, 1, '#c9961a');
        });
        const gl = Math.floor(TT * 3.4) % 3;
        if (gl === 0) { px(18, 16, 1, 4, '#ffffff'); px(16, 18, 5, 1, '#ffffff'); }
        else if (gl === 1) { px(5, 12, 1, 3, '#fff6d8'); px(4, 13, 3, 1, '#fff6d8'); }
      });
    } else if (look === 'potion') {
      // ── 물약 선반 (28×42) — 나무 진열장 3단 · 모양이 다른 유리 약병 9개 · 글린트 ──
      prop(12, 28, 42, function (px) {
        const W0 = '#3e2414', W1 = '#5a3418', W2 = '#7a4a26', W3 = '#9a6234', W4 = '#c08a52';
        px(1, 41, 26, 1, 'rgba(10,8,4,0.30)');
        // 뒤판 (널빤지 + 나뭇결)
        px(1, 1, 26, 40, W0);
        for (let k = 0; k < 3; k++) px(9 + k * 5, 2, 1, 38, '#2e1a0e');
        px(3, 4, 18, 1, '#4a2c18'); px(5, 20, 16, 1, '#4a2c18'); px(4, 34, 18, 1, '#4a2c18');
        // 기둥 (좌·우)
        px(0, 0, 3, 42, OL); px(1, 1, 1, 40, W2); px(2, 1, 1, 40, W1);
        px(25, 0, 3, 42, OL); px(26, 1, 1, 40, W1); px(27, 1, 1, 40, W0);
        // 위 천판 (지붕 + 장식 몰딩)
        px(0, 0, 28, 5, OL); px(1, 1, 26, 3, W2); px(1, 1, 26, 1, W4); px(2, 4, 24, 1, W1);
        px(12, 1, 4, 2, '#ffd23f'); px(13, 1, 2, 1, '#fff2a8');
        // 선반 판 3장 (윗면 밝게 · 아래 그늘)
        [13, 26, 37].forEach(function (sy) {
          px(0, sy, 28, 3, OL); px(1, sy, 26, 1, W4); px(1, sy + 1, 26, 1, W2);
          px(1, sy + 3, 26, 1, 'rgba(0,0,0,0.35)');
        });
        // 바닥 판
        px(0, 40, 28, 2, OL);
        // 약병 9개 — 선반마다 3개, 모양(둥근 플라스크 · 키 큰 병 · 삼각 플라스크)과 색이 다르다
        const cols = [
          ['#e2503c', '#ff9a7a'], ['#4f8fd8', '#a8d8ff'], ['#5ecf4f', '#c0ff9a'],
          ['#b05ad0', '#e8b0f8'], ['#ffd23f', '#fff6b8'], ['#ff9a3c', '#ffd0a0'],
          ['#3fc8c8', '#a0f0f0'], ['#ff7ab0', '#ffc0d8'], ['#a8e050', '#e8ffb0'],
        ];
        const bases = [13, 26, 37];
        function bottle(bx, baseY, kind, ci) {
          const liq = cols[ci][0], hi = cols[ci][1];
          const GL = '#d8f0f8', GLd = '#7aa0b0';
          if (kind === 0) {          // 둥근 플라스크 (5×7 몸 + 1×2 목)
            px(bx, baseY - 9, 3, 2, OL); px(bx + 1, baseY - 9, 1, 2, GL);
            px(bx - 1, baseY - 7, 7, 7, OL);
            px(bx, baseY - 6, 5, 5, GL); px(bx, baseY - 4, 5, 3, liq); px(bx, baseY - 4, 5, 1, hi);
            px(bx, baseY - 6, 1, 5, '#ffffff'); px(bx, baseY - 6, 5, 1, GL); px(bx + 4, baseY - 5, 1, 4, GLd);
            px(bx + 1, baseY - 10, 1, 1, '#c9961a');
          } else if (kind === 1) {   // 키 큰 병 (3×8 몸 + 1×2 목)
            px(bx + 1, baseY - 10, 2, 2, OL); px(bx + 1, baseY - 10, 1, 2, GL);
            px(bx, baseY - 8, 4, 8, OL);
            px(bx + 1, baseY - 7, 2, 6, GL); px(bx + 1, baseY - 4, 2, 3, liq); px(bx + 1, baseY - 4, 2, 1, hi);
            px(bx + 1, baseY - 7, 1, 6, '#ffffff'); px(bx + 2, baseY - 6, 1, 5, GLd);
            px(bx + 1, baseY - 11, 1, 1, '#c9961a');
          } else {                   // 삼각 플라스크 (밑넓은 6×6)
            px(bx + 2, baseY - 10, 2, 3, OL); px(bx + 2, baseY - 10, 1, 3, GL);
            px(bx + 1, baseY - 8, 4, 2, OL); px(bx, baseY - 6, 6, 6, OL);
            px(bx + 1, baseY - 7, 4, 2, GL); px(bx + 1, baseY - 5, 4, 4, liq); px(bx + 1, baseY - 5, 4, 1, hi);
            px(bx + 1, baseY - 5, 1, 4, '#ffffff'); px(bx + 4, baseY - 4, 1, 3, GLd);
            px(bx + 2, baseY - 11, 1, 1, '#c9961a');
          }
        }
        let ci = 0;
        for (let sIdx = 0; sIdx < 3; sIdx++) {
          for (let i = 0; i < 3; i++) {
            const bx = 3 + i * 8;
            bottle(bx, bases[sIdx] - (sIdx === 2 ? 0 : 0), (sIdx + i) % 3, ci++);
          }
        }
        // 반짝임 글린트 (약병 위를 돌아가며)
        const gl = Math.floor(TT * 2.6) % 9;
        const gx = 4 + (gl % 3) * 8, gy = bases[Math.floor(gl / 3)] - 8;
        px(gx, gy - 1, 1, 4, '#ffffff'); px(gx - 2, gy + 1, 5, 1, '#ffffff'); px(gx, gy, 1, 2, '#ffffff');
      });
    } else if (look === 'traveler') {
      // ── 이정표 (26×44) — 나뭇결 화살표 널판 + 돌 받침 + 덩굴 ──
      prop(12, 26, 44, function (px) {
        const W0 = '#5a3418', W1 = '#7a4a26', W2 = '#9a6234', W3 = '#c08a52', W4 = '#e0b070';
        px(6, 41, 14, 3, 'rgba(10,8,4,0.30)');
        // 돌 받침
        px(7, 38, 12, 5, OL); px(8, 39, 10, 3, '#8a8a92'); px(8, 39, 10, 1, '#c0c0c8'); px(10, 40, 3, 1, '#5a5a64'); px(15, 41, 2, 1, '#5a5a64');
        // 나무 기둥
        px(11, 12, 5, 29, OL); px(12, 13, 3, 27, W1); px(12, 13, 1, 27, W3); px(14, 13, 1, 27, W0);
        px(12, 20, 2, 1, W0); px(13, 28, 1, 2, W0); px(12, 34, 1, 2, W0);
        // 화살표 널판 (오른쪽 뾰족)
        px(0, 3, 24, 13, OL);
        px(24, 5, 2, 9, OL); px(23, 4, 2, 11, OL); px(22, 4, 3, 11, OL);
        px(1, 4, 21, 11, W3); px(1, 4, 21, 2, W4); px(1, 13, 21, 2, W1); px(22, 5, 2, 9, W3); px(22, 5, 2, 1, W4); px(22, 12, 2, 2, W1);
        // 나뭇결
        px(3, 7, 12, 1, W1); px(5, 9, 14, 1, W2); px(3, 11, 9, 1, W1); px(15, 6, 5, 1, W2); px(16, 11, 4, 1, W1);
        // 새겨진 화살표 문양 + 못
        px(5, 9, 9, 2, '#6a4220'); px(12, 7, 2, 2, '#6a4220'); px(14, 9, 1, 2, '#6a4220'); px(12, 11, 2, 2, '#6a4220'); px(11, 8, 1, 1, '#6a4220'); px(11, 11, 1, 1, '#6a4220');
        px(3, 5, 2, 2, '#3a2412'); px(19, 5, 2, 2, '#3a2412'); px(3, 12, 2, 2, '#3a2412'); px(19, 12, 2, 2, '#3a2412');
        px(4, 5, 1, 1, '#c9a070'); px(20, 5, 1, 1, '#c9a070');
        // 기둥을 감은 덩굴 + 잎
        px(11, 16, 1, 9, '#3a8a3c'); px(14, 18, 1, 8, '#4fae44'); px(10, 19, 2, 2, '#6cce5a'); px(14, 23, 2, 2, '#6cce5a'); px(11, 24, 2, 2, '#4fae44');
        // 널판 옆 반짝임
        const gl = Math.floor(TT * 2) % 4;
        if (gl === 0) { px(21, 3, 1, 3, '#ffffff'); px(20, 4, 3, 1, '#ffffff'); }
      });
    } else if (look === 'villager') {
      // 꽃밭 울타리 — 둥근 말뚝 + 가로대 + 넝쿨
      for (let i = 0; i < 12; i++) {
        const px0 = OX + 16 + i * 6;
        R(ctx, px0 - 1, footY - 14, 4, 14, '#2a1a10'); R(ctx, px0, footY - 13, 2, 13, '#9a6234'); R(ctx, px0, footY - 13, 1, 13, '#c08a52');
        R(ctx, px0 - 1, footY - 15, 4, 2, '#2a1a10'); R(ctx, px0, footY - 15, 2, 1, '#e0b070');
        R(ctx, px0 + 2, footY - 9, 4, 2, '#2a1a10'); R(ctx, px0 + 2, footY - 9, 3, 1, '#9a6234');
      }
      R(ctx, OX + 20, footY - 12, 3, 3, '#ff8ab0'); R(ctx, OX + 26, footY - 13, 2, 2, '#8ae668'); R(ctx, OX + 32, footY - 12, 3, 3, '#ffd94a'); R(ctx, OX + 44, footY - 12, 3, 3, '#ff8ab0'); R(ctx, OX + 50, footY - 13, 2, 2, '#8ae668');
    } else if (look === 'snooze') {
      // 포탈지기 스누즈 — 의자·안내판 소품 없음 (앉은 자세 그림에 걸상이 포함)
    }
  }

  /* ============================================================
   * 2026-12-31 라운드 15: 배경 · 지형 · 환경 — 메이플 리메이크풍 고급 픽셀 아트
   *  · 모든 레이어를 480×270 논리 픽셀 격자 위에서 1px 단위로 그린다 (resize·벡터 곡선 없음)
   *  · 정적 레이어(하늘 그라데이션·원경 산맥·숲 능선·근경 덤불·지면 타일·나무 스프라이트)는
   *    오프스크린 캔버스에 한 번만 구워 두고 패럴랙스 배율로 블릿한다 — 픽셀 밀도·색감이 모든 맵에서 같다
   *  · 살아 움직이는 요소(구름·깃발·횃불·불씨·반딧불·풀잎 흔들림·마나 입자·물결)는 매 프레임 절차적으로 그린다
   * ============================================================ */
  const BG = { sky: {}, strip: {}, tile: {}, tree: {}, img: {} };
  let curT = 0;

  function hash2(x, y) { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }
  function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function rgbOf(c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }
  function rgbaOf(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function mixRgb(a, b, k) { return [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k), Math.round(a[2] + (b[2] - a[2]) * k)]; }
  function offCanvas(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    return { c: c, x: x };
  }
  const BAYER4 = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];

  /* 디더 그라데이션 (ImageData 1회 굽기) — 띠가 아닌 부드러운 픽셀 하늘 */
  function bakeGradient(w, h, stops, y0, y1) {
    const cols = stops.map(hexRgb);
    const steps = 56, ramp = [];
    for (let i = 0; i < steps; i++) {
      const f = i / (steps - 1) * (cols.length - 1);
      const k = Math.min(cols.length - 2, Math.floor(f));
      ramp.push(mixRgb(cols[k], cols[k + 1], f - k));
    }
    const cv = offCanvas(w, h);
    const id = cv.x.createImageData(w, h), d = id.data;
    const span = Math.max(1, y1 - y0);
    for (let y = 0; y < h; y++) {
      let f = Math.max(0, Math.min(1, (y - y0) / span)) * (steps - 1);
      const i0 = Math.floor(f), fr = f - i0;
      for (let x = 0; x < w; x++) {
        const th = (BAYER4[y & 3][x & 3] + 0.5) / 16;
        const c = ramp[Math.min(steps - 1, i0 + (fr > th ? 1 : 0))];
        const p = (y * w + x) * 4;
        d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; d[p + 3] = 255;
      }
    }
    cv.x.putImageData(id, 0, 0);
    return cv;
  }

  function discPx(ctx, cx, cy, r, col) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.max(0, r);
    const rr = r * r;
    for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) {
      const hw = Math.floor(Math.sqrt(Math.max(0, rr - dy * dy)));
      if (hw < 0) continue;
      R(ctx, cx - hw, cy + dy, hw * 2 + 1, 1, col);
    }
  }
  function ellPx(ctx, cx, cy, rx, ry, col) {
    cx = Math.round(cx); cy = Math.round(cy);
    for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
      const k = 1 - (dy * dy) / (ry * ry);
      if (k < 0) continue;
      const hw = Math.floor(rx * Math.sqrt(k));
      R(ctx, cx - hw, cy + dy, hw * 2 + 1, 1, col);
    }
  }
  /* 잎 클러스터 — 바깥 행을 난수로 살짝 불규칙하게 잘라 '나뭇잎 뭉치' 실루엣을 만든다 */
  function leafDisc(ctx, cx, cy, r, col, seed, rough) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.max(1, r);
    const rr = r * r;
    for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) {
      let hw = Math.floor(Math.sqrt(Math.max(0, rr - dy * dy)));
      if (rough) {
        const h = hash2(seed + dy * 1.37, r);
        if (h > 0.72) hw += 1; else if (h < 0.2) hw -= 1;
        if (hw < 0) continue;
      }
      R(ctx, cx - hw, cy + dy, hw * 2 + 1, 1, col);
    }
  }

  /* ============================================================
   * 테마 팔레트 (NB2 캐릭터의 따뜻한 갈색 외곽선·풍부한 중간색과 어우러지는 색)
   * ============================================================ */
  const THEMES = {
    town: {
      skyStops: ['#3d97e4', '#5fb6ef', '#8ad3f5', '#b9e8f4', '#e2f7e2'],
      sun: [424, 30], sunCols: ['#ffef9a', '#fff4b8', '#fffbe4'],
      cloud: { shade: '#c9e4f5', mid: '#e9f5fe', hi: '#ffffff', deep: '#aed4ec' },
      ground: { cap: ['#9aee72', '#6fd257', '#4fb846', '#38983c'], soil: ['#96633b', '#835430', '#6d4527', '#5b3920'],
        pebble: ['#c99a6c', '#a07a52'], treeLeaf: '#58c257', treeHi: '#b9f28f', treeDark: '#349446', treeTrunk: '#7a4a2a' },
    },
    meadow: {
      skyStops: ['#3d97e4', '#5fb6ef', '#8ad3f5', '#bfeaf5', '#e6f8e0'],
      sun: [424, 30], sunCols: ['#ffef9a', '#fff4b8', '#fffbe4'],
      cloud: { shade: '#c9e4f5', mid: '#e9f5fe', hi: '#ffffff', deep: '#aed4ec' },
      ground: { cap: ['#9aee72', '#6fd257', '#4fb846', '#38983c'], soil: ['#96633b', '#835430', '#6d4527', '#5b3920'], pebble: ['#c99a6c', '#a07a52'] },
    },
    swamp: {
      skyStops: ['#2f5a5e', '#4a7d76', '#6fa08e', '#9dbfa4', '#c8d9b2'],
      sun: [408, 40], sunCols: ['#d8e6c0', '#e6efd0', '#f4f8e4'],
      cloud: { shade: '#8fae9c', mid: '#b4cbb4', hi: '#d6e4cc', deep: '#79988a' },
      ground: { cap: ['#8fc87a', '#62a860', '#458a52', '#2f6b44'], soil: ['#55503a', '#45412f', '#353226', '#2a2820'], pebble: ['#7f8a6a', '#66705a'] },
    },
    nest: {
      skyStops: ['#241024', '#4a1a32', '#822c36', '#bf5034', '#f09a4a'],
      sun: [96, 168], sunCols: ['#ffb85a', '#ffd27a', '#ffe8a8'],
      cloud: { shade: '#5a2030', mid: '#7a2e38', hi: '#a24a40', deep: '#401624' },
      ground: { cap: ['#b0583c', '#8a3c2c', '#652620', '#451a18'], soil: ['#3a1a1c', '#2c1318', '#1f0d12', '#160a0d'], pebble: ['#7a4a3a', '#5a3228'] },
    },
    boss: {
      skyStops: ['#120b20', '#1d1232', '#2a1a42', '#271838', '#170f26'],
      ground: { cap: ['#6a5a96', '#4a3a6c', '#33254e', '#241a38'], soil: ['#2c2046', '#241a3a', '#1b132e', '#140e22'], pebble: ['#6a5a9a', '#4a3a72'] },
    },
  };

  /* ============================================================
   * 구름 · 하늘 연출
   * ============================================================ */
  const CLOUD_SHAPE = [[-24, 3, 6], [-14, -2, 8], [-2, -5, 10], [11, -3, 9], [22, 2, 7], [8, 3, 7], [-8, 3, 6], [30, 4, 4], [-32, 4, 4]];
  function drawCloud(ctx, cx, cy, s, pal, alpha) {
    cx = Math.round(cx); cy = Math.round(cy);
    if (alpha != null) ctx.globalAlpha = alpha;
    // 아래 그늘 → 중간 → 밝은 윗면 순으로 겹쳐 그려 폭신한 3톤 구름
    for (let i = 0; i < CLOUD_SHAPE.length; i++) {
      const p = CLOUD_SHAPE[i];
      ellPx(ctx, cx + p[0] * s, cy + p[1] * s + 1, p[2] * s, Math.max(2, p[2] * s * 0.82), pal.shade);
    }
    for (let i = 0; i < CLOUD_SHAPE.length; i++) {
      const p = CLOUD_SHAPE[i];
      if (p[2] < 5) continue;
      ellPx(ctx, cx + p[0] * s - 1, cy + p[1] * s - 1, (p[2] - 1.4) * s, Math.max(1, (p[2] - 1.6) * s * 0.8), pal.mid);
      if (p[2] >= 7) ellPx(ctx, cx + p[0] * s - 2, cy + p[1] * s - 3, (p[2] - 3.2) * s, Math.max(1, (p[2] - 3.6) * s * 0.72), pal.hi);
    }
    // 바닥 그림자 띠
    for (let i = 0; i < CLOUD_SHAPE.length; i++) {
      const p = CLOUD_SHAPE[i];
      if (p[1] >= 2) R(ctx, cx + p[0] * s - p[2] * s * 0.51, cy + p[1] * s + p[2] * s * 0.55, p[2] * s * 1.02, Math.max(1, Math.round(s)), pal.deep);
    }
    if (alpha != null) ctx.globalAlpha = 1;
  }
  const CLOUDS_DAY = [
    { x: 30, y: 24, s: 1.35, sp: 2.4 }, { x: 150, y: 50, s: 0.85, sp: 3.6 },
    { x: 282, y: 18, s: 1.0, sp: 1.9 }, { x: 392, y: 62, s: 0.72, sp: 4.6 },
    { x: 486, y: 36, s: 1.2, sp: 2.9 }, { x: 610, y: 58, s: 0.8, sp: 3.3 },
  ];
  const CLOUDS_SWAMP = [
    { x: 20, y: 34, s: 1.4, sp: 1.6 }, { x: 200, y: 22, s: 1.0, sp: 2.3 },
    { x: 350, y: 52, s: 1.15, sp: 1.2 }, { x: 520, y: 30, s: 0.9, sp: 2.8 },
  ];
  function drawClouds(ctx, t, list, pal, wrap) {
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const x = ((c.x + t * c.sp) % wrap) - 70;
      drawCloud(ctx, x, c.y, c.s, pal, 0.94);
    }
  }

  /* ============================================================
   * 하늘 캐시 굽기 (맵별 1회) + 매 프레임 연출
   * ============================================================ */
  function bakeSky(mapId) {
    if (BG.sky[mapId]) return BG.sky[mapId];
    const th = THEMES[mapId] || THEMES.meadow;
    if (mapId === 'boss') { BG.sky[mapId] = bakeBossWall(); return BG.sky[mapId]; }
    const cv = offCanvas(V.W, V.H), x = cv.x;
    const g = bakeGradient(V.W, V.H, th.skyStops, 0, GY - 4);
    x.drawImage(g.c, 0, 0);
    const sx = th.sun[0], sy = th.sun[1];
    // 해 후광 (겹치는 반투명 원 → 부드러운 픽셀 글로우)
    x.fillStyle = 'rgba(255,246,200,0.07)'; discPx(x, sx, sy, 46, x.fillStyle);
    x.fillStyle = 'rgba(255,246,200,0.10)'; discPx(x, sx, sy, 34, x.fillStyle);
    x.fillStyle = 'rgba(255,248,210,0.16)'; discPx(x, sx, sy, 24, x.fillStyle);
    x.fillStyle = 'rgba(255,250,220,0.30)'; discPx(x, sx, sy, 18, x.fillStyle);
    // 해 본체
    discPx(x, sx, sy, 14, th.sunCols[0]);
    discPx(x, sx - 1, sy - 1, 11, th.sunCols[1]);
    discPx(x, sx - 2, sy - 2, 8, th.sunCols[2]);
    // 해 주변 십자 반짝임
    if (mapId === 'town' || mapId === 'meadow' || mapId === 'swamp') {
      x.fillStyle = 'rgba(255,250,215,0.55)';
      R(x, sx - 22, sy - 1, 5, 2, x.fillStyle); R(x, sx + 18, sy - 1, 5, 2, x.fillStyle);
      R(x, sx - 1, sy - 22, 2, 5, x.fillStyle); R(x, sx - 1, sy + 18, 2, 5, x.fillStyle);
    }
    if (mapId === 'nest') {
      // 멀리 화산 + 연기 기둥 + 용암 줄기 (석양 하늘에 실루엣)
      const VX = 388, VB = 190, VT = 104;
      for (let yy = VT; yy < VB + 20; yy++) {
        const k = (yy - VT) / (VB - VT);
        const hw = Math.round(14 + k * 58);
        R(x, VX - hw, yy, hw * 2, 1, '#46182a');
        R(x, VX + hw - Math.round(hw * 0.34), yy, Math.round(hw * 0.34), 1, '#6e2a30');
        R(x, VX - hw, yy, 2, 1, '#7c3a36');
      }
      // 산 정상 분화구 (참게 빛나는 용암)
      R(x, VX - 14, VT - 2, 28, 4, '#2e0f1c');
      R(x, VX - 10, VT - 1, 20, 3, '#ff7a2e');
      R(x, VX - 6, VT, 12, 2, '#ffd45a');
      // 흘러내리는 용암 줄기
      const lava = [[-2, 4, 12], [6, 20, 10], [-10, 26, 16], [14, 36, 14]];
      lava.forEach(function (l, i) {
        let px = VX + l[0];
        for (let yy = VT + 2 + l[1]; yy < VT + 2 + l[1] + l[2]; yy++) {
          px += Math.round(Math.sin(yy * 0.5 + i) * 0.9);
          R(x, px, yy, 2, 1, '#ff6a26');
          if ((yy + i) % 4 === 0) R(x, px, yy, 1, 1, '#ffd45a');
        }
      });
      // 화산 연기 (어두운 구름)
      const sm = [[VX - 6, VT - 8, 12], [VX - 20, VT - 20, 16], [VX - 40, VT - 30, 18], [VX - 64, VT - 38, 20], [VX - 92, VT - 42, 22]];
      sm.forEach(function (p, i) { ellPx(x, p[0], p[1], p[2], i > 2 ? 1.25 : 1.5, i % 2 ? 'rgba(52,20,36,0.72)' : 'rgba(74,28,40,0.66)'); });
    }
    BG.sky[mapId] = cv.c;
    return cv.c;
  }

  /* 왕의 영역 — 지하 신전 벽면 (석조 아치 + 벽돌 + 푸른 보랏빛 스테인드 글라스) */
  function bakeBossWall() {
    const cv = offCanvas(V.W, V.H), x = cv.x;
    const g = bakeGradient(V.W, V.H, THEMES.boss.skyStops, 0, GY + 20);
    x.drawImage(g.c, 0, 0);
    // 벽돌 격자 (22px 높이 · 44px 폭 엇갈림)
    for (let r = 0; r < 12; r++) {
      const yy = 2 + r * 20;
      if (yy > GY) break;
      R(x, 0, yy + 19, V.W, 1, 'rgba(8,5,16,0.5)');
      R(x, 0, yy, V.W, 1, 'rgba(120,96,170,0.10)');
      const off = (r % 2) * 22;
      for (let bx = -off; bx < V.W; bx += 44) {
        R(x, bx, yy, 1, 19, 'rgba(8,5,16,0.42)');
        const tint = hash2(r + 1, Math.floor(bx / 44) + 1);
        if (tint > 0.62) R(x, bx + 2, yy + 2, 40, 15, 'rgba(130,104,190,' + (0.03 + (tint - 0.62) * 0.12).toFixed(2) + ')');
        else if (tint < 0.16) R(x, bx + 2, yy + 2, 40, 15, 'rgba(6,4,14,0.20)');
        if (tint > 0.86) { R(x, bx + 12, yy + 6, 10, 1, 'rgba(8,5,16,0.45)'); R(x, bx + 17, yy + 7, 1, 5, 'rgba(8,5,16,0.45)'); }
      }
    }
    // 거대한 고딕 아치 창 2개 (보랏빛 스테인드 글라스)
    [118, 372].forEach(function (cx, wi) {
      const top = 30, spring = 66, bot = 152, hw = 34, r = hw;
      function archSpan(yy) {
        if (yy < top || yy > bot) return 0;
        if (yy < spring) { const dy = spring - yy; return Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy))); }
        return hw;
      }
      // 바깥 석조 프레임
      for (let yy = top - 6; yy <= bot + 4; yy++) {
        const hwF = archSpan(Math.max(yy, top)) + 7;
        if (yy < top - 2) continue;
        R(x, cx - hwF, yy, 2, 1, '#6a5a98'); R(x, cx + hwF - 2, yy, 2, 1, '#2c2048');
        R(x, cx - hwF, yy, 6, 1, '#544478'); R(x, cx + hwF - 6, yy, 6, 1, '#3a2c5c');
      }
      // 창 내부 어둠 + 보랏빛 발광
      for (let yy = top; yy <= bot; yy++) {
        const hwI = archSpan(yy);
        const k = (yy - top) / (bot - top);
        const c = mixRgb([46, 28, 88], [16, 10, 34], k);
        R(x, cx - hwI, yy, hwI * 2, 1, rgbOf(c));
      }
      // 스테인드 글라스 격자 (세로 3줄 + 가로 4줄) + 보랏빛 색유리
      const glass = ['#6a4fc0', '#8a5ce0', '#4a3a9a', '#a878f0', '#5c46b4'];
      for (let gy = top + 6; gy < bot - 4; gy += 16) {
        const hwI = archSpan(gy);
        for (let gx = -hwI + 3; gx < hwI - 3; gx += 10) {
          const col = glass[Math.floor(hash2(gx + wi * 9, gy) * glass.length)];
          const a = 0.25 + hash2(gx, gy + 7) * 0.35;
          x.globalAlpha = a; R(x, cx + gx, gy, 8, 13, col); x.globalAlpha = 1;
        }
      }
      // 창살 (가로/세로 검은 띠)
      for (let gy = top; gy <= bot; gy++) {
        const hwI = archSpan(gy);
        if ((gy - top) % 16 < 2) R(x, cx - hwI, gy, hwI * 2, 1, 'rgba(10,6,20,0.8)');
      }
      [-11, 0, 11].forEach(function (ox) { for (let gy = top; gy <= bot; gy++) { const hwI = archSpan(gy); if (Math.abs(ox) < hwI) R(x, cx + ox, gy, 2, 1, 'rgba(10,6,20,0.72)'); } });
      // 창 아래 창턱
      R(x, cx - hw - 8, bot + 2, (hw + 8) * 2, 5, '#1a1228'); R(x, cx - hw - 8, bot + 2, (hw + 8) * 2, 1, '#5a4a82');
      // 안쪽 푸른 빛 번짐
      x.globalAlpha = 0.10; ellPx(x, cx, (top + bot) / 2, hw, (bot - top) / 2, '#9a8cff'); x.globalAlpha = 1;
    });
    // 천장 그림자 + 사슬
    for (let yy = 0; yy < 26; yy++) R(x, 0, yy, V.W, 1, 'rgba(6,3,12,' + (0.75 - yy * 0.028).toFixed(2) + ')');
    [34, 250, 466].forEach(function (cx, i) {
      for (let yy = 0; yy < 26 + i * 5; yy += 4) {
        R(x, cx - 1, yy, 2, 2, '#3c2e5c'); R(x, cx, yy, 1, 1, '#6a5a94');
        if (yy % 8 === 0) R(x, cx - 2, yy, 4, 1, '#2a1f44');
      }
      R(x, cx - 3, 26 + i * 5, 6, 4, '#4a3a70'); R(x, cx - 1, 28 + i * 5, 2, 2, '#8a7ab8');
    });
    // 벽 하단 걸레받이
    R(x, 0, GY - 10, V.W, 10, '#1a1229'); R(x, 0, GY - 10, V.W, 1, '#4a3a70'); R(x, 0, GY - 6, V.W, 1, '#120c1e');
    for (let bx = 0; bx < V.W; bx += 30) R(x, bx, GY - 10, 1, 10, '#0e0918');
    return cv.c;
  }

  function drawSky(ctx, theme, t, mapId) {
    curT = t || 0;
    const id = (mapId && THEMES[mapId]) ? mapId : 'meadow';
    ctx.drawImage(bakeSky(id), 0, 0);
    const th = THEMES[id];
    if (id === 'town' || id === 'meadow') {
      drawClouds(ctx, curT, CLOUDS_DAY, th.cloud, V.W + 140);
      // 아지랑이 반짝임 (하늘에 떠도는 작은 빛가루)
      for (let i = 0; i < 7; i++) {
        const sx = (hash2(i, 3) * V.W + curT * (2 + i % 3)) % V.W;
        const sy = 40 + hash2(i, 9) * 90 + Math.sin(curT * 0.8 + i) * 3;
        const a = 0.25 + 0.35 * Math.max(0, Math.sin(curT * 1.6 + i * 1.7));
        ctx.globalAlpha = a; R(ctx, sx, sy, 2, 2, '#ffffff'); ctx.globalAlpha = 1;
      }
    } else if (id === 'swamp') {
      drawClouds(ctx, curT, CLOUDS_SWAMP, th.cloud, V.W + 140);
      // 습지 안개 (천천히 흐르는 폭신한 물안개 덩어리 — 수평 띠가 아니라 타원형 안개구름)
      for (let i = 0; i < 9; i++) {
        const yy = 118 + (i % 4) * 16 + hash2(i, 71) * 6;
        const span = V.W + 260;
        const ox = ((i * 137 + curT * (4 + (i % 3) * 2)) % span) - 130;
        const rx = 54 + hash2(i, 72) * 34, ry = 5 + hash2(i, 73) * 3;
        ctx.globalAlpha = 0.06 + (i % 3) * 0.022;
        ellPx(ctx, ox, yy, rx, ry, '#d8e8cc');
        ellPx(ctx, ox + rx * 0.5, yy + 2, rx * 0.6, ry * 0.8, '#d8e8cc');
        ctx.globalAlpha = 1;
      }
      // 반딧불 (습지)
      for (let i = 0; i < 12; i++) {
        const bx = (hash2(i, 5) * (V.W + 40) + Math.sin(curT * 0.5 + i * 2.1) * 26 + curT * 3) % (V.W + 40) - 20;
        const by = 140 + hash2(i, 11) * 62 + Math.cos(curT * 0.7 + i * 1.3) * 8;
        const bl = Math.max(0, Math.sin(curT * 2.2 + i * 1.9));
        if (bl < 0.15) continue;
        ctx.globalAlpha = 0.25 * bl; discPx(ctx, bx, by, 3, '#e8ff9a');
        ctx.globalAlpha = 0.55 * bl; R(ctx, bx, by, 2, 2, '#f2ffb8');
        ctx.globalAlpha = bl; R(ctx, bx, by, 1, 1, '#ffffff');
        ctx.globalAlpha = 1;
      }
    } else if (id === 'nest') {
      // 재 구름(어두운 clouds) + 위로 떠오르는 불씨 + 열기 일렁임
      drawClouds(ctx, curT * 1.6, [{ x: 60, y: 30, s: 1.1, sp: 1.4 }, { x: 260, y: 46, s: 0.85, sp: 2.0 }, { x: 470, y: 24, s: 0.95, sp: 1.1 }], th.cloud, V.W + 140);
      for (let i = 0; i < 22; i++) {
        const ph = (curT * (0.12 + hash2(i, 1) * 0.16) + hash2(i, 2)) % 1;
        const bx = (hash2(i, 3) * V.W + Math.sin(curT * 1.1 + i * 1.7) * 10 + ph * 30) % V.W;
        const by = V.H - ph * (V.H + 10);
        ctx.globalAlpha = Math.max(0, Math.min(1, Math.sin(ph * Math.PI) * 1.4));
        R(ctx, bx, by, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? '#ffd45a' : (i % 3 === 1 ? '#ff8a3a' : '#ff5a2a'));
        ctx.globalAlpha = 1;
      }
      // 화산 분화구 위로 피어오르는 연기 (살아 움직임)
      for (let i = 0; i < 6; i++) {
        const ph = (curT * 0.09 + i / 6) % 1;
        const sx = 380 - ph * 88 + Math.sin(curT * 0.7 + i) * 5;
        const sy = 96 - ph * 74;
        ctx.globalAlpha = 0.34 * (1 - ph * 0.7);
        ellPx(ctx, sx, sy, 8 + ph * 14, 6 + ph * 10, i % 2 ? '#3a1626' : '#4e1e2e');
        ctx.globalAlpha = 1;
      }
    } else if (id === 'boss') {
      // 부유하는 먼지·마나 입자 (보랏빛 신전 공기)
      for (let i = 0; i < 26; i++) {
        const ph = (curT * (0.02 + hash2(i, 1) * 0.035) + hash2(i, 2)) % 1;
        const bx = (hash2(i, 3) * V.W + Math.sin(curT * 0.4 + i * 2.3) * 12 + V.W) % V.W;
        const by = (1 - ph) * 200 + 8;
        const tw = 0.3 + 0.7 * Math.abs(Math.sin(curT * 1.3 + i * 1.9));
        ctx.globalAlpha = tw * 0.75;
        R(ctx, bx, by, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1, i % 3 === 0 ? '#c8b8ff' : (i % 3 === 1 ? '#8f7ee8' : '#e8dcff'));
        ctx.globalAlpha = 1;
      }
      // 창에서 내려오는 보랏빛 빛줄기 (느린 맥동)
      const shaft = 0.045 + 0.02 * Math.sin(curT * 0.9);
      [118, 372].forEach(function (cx) {
        ctx.globalAlpha = shaft;
        for (let yy = 152; yy < GY; yy++) {
          const hw = Math.round(30 + (yy - 152) * 0.28);
          R(ctx, cx - hw, yy, hw * 2, 1, '#b09cff');
        }
        ctx.globalAlpha = 1;
      });
    }
  }

  /* ============================================================
   * 원경 · 중경 · 근경 능선 (패럴랙스 스트립 캐시)
   * ============================================================ */
  const STRIP_W = 960;
  function ridgeLine(x, base, terms) {
    let y = base;
    for (let i = 0; i < terms.length; i++) {
      const tm = terms[i];
      y += tm[1] * Math.sin(2 * Math.PI * x * tm[0] / STRIP_W + tm[2]);
    }
    return y;
  }
  function bakeFarStrip(mapId) {
    const key = 'far_' + mapId;
    if (BG.strip[key]) return BG.strip[key];
    const cv = offCanvas(STRIP_W, V.H), x = cv.x;
    function span(terms, base, body, hi, hiH) {
      for (let px = 0; px < STRIP_W; px++) {
        const yy = Math.round(ridgeLine(px, base, terms));
        R(x, px, yy, 1, V.H - yy, body);
        if (hi) R(x, px, yy, 1, hiH || 2, hi);
      }
    }
    if (mapId === 'town' || mapId === 'meadow') {
      span([[4, 13, 0.6], [9, 6, 1.9], [17, 3, 0.2]], 150, '#a6d6ea', '#c9e9f5', 3);
      span([[5, 10, 2.2], [11, 5, 0.4], [19, 2, 1.1]], 172, '#8ecadf', '#b2e0ee', 2);
    } else if (mapId === 'swamp') {
      span([[3, 9, 1.3], [7, 4, 0.2], [13, 2, 2.4]], 158, '#6a9a90', '#8ab4a4', 2);
      span([[4, 7, 0.4], [9, 4, 2.0]], 176, '#578a80', '#7aa89a', 2);
    } else if (mapId === 'nest') {
      span([[7, 12, 0.2], [15, 5, 1.4], [23, 2, 0.8]], 168, '#521c2c', '#8a3630', 2);
      span([[9, 10, 1.8], [17, 5, 0.1]], 182, '#3a1220', '#6a2828', 2);
    }
    BG.strip[key] = cv.c;
    return cv.c;
  }

  function stripWrap(fn) { for (let k = -1; k <= 1; k++) fn(k * STRIP_W); }
  function bakeMidStrip(mapId) {
    const key = 'mid_' + mapId;
    if (BG.strip[key]) return BG.strip[key];
    if (mapId === 'boss') { const c = offCanvas(STRIP_W, V.H); BG.strip[key] = c.c; return c.c; }
    const cv = offCanvas(STRIP_W, V.H), x = cv.x;
    const P = {
      town:   { d: '#3a8e52', b: '#55ac68', l: '#7bd284', h: '#a8e6a0', n: 34, rMin: 12, rRange: 8, by: 166, amp: 26 },
      meadow: { d: '#3a8e52', b: '#55ac68', l: '#7bd284', h: '#a8e6a0', n: 34, rMin: 12, rRange: 8, by: 166, amp: 26 },
      swamp:  { d: '#244f4c', b: '#386f68', l: '#55907e', h: '#84bba2', n: 32, rMin: 12, rRange: 8, by: 168, amp: 22 },
      nest:   { d: '#2a0e18', b: '#421622', l: '#682424', h: '#a03c2a', n: 17, rMin: 12, rRange: 10, by: 170, amp: 34 },
    }[mapId];
    if (mapId === 'nest') {
      // 붉은 둥지 중경 — 뾰족한 화산암 봉우리 능선 (왼쪽 사면은 붉게 빛받고 오른쪽은 어둡다) + 용암 균열
      const peaks = [];
      for (let i = 0; i < 10; i++) {
        peaks.push({ cx: i * (STRIP_W / 10) + 30 + (hash2(i, 1) - 0.5) * 34, hw: 34 + hash2(i, 2) * 30, top: 112 + hash2(i, 3) * 34 });
      }
      for (let px = 0; px < STRIP_W; px++) {
        let topY = 236, fromLeft = 0, pkIdx = -1;
        for (let pi = 0; pi < peaks.length; pi++) {
          const pk = peaks[pi];
          let dxs = px - pk.cx;
          if (dxs > STRIP_W / 2) dxs -= STRIP_W;
          if (dxs < -STRIP_W / 2) dxs += STRIP_W;
          const dx = Math.abs(dxs);
          if (dx < pk.hw) {
            const yy = pk.top + Math.pow(dx / pk.hw, 1.15) * pk.hw * 1.25;
            if (yy < topY) { topY = yy; fromLeft = dxs < 0 ? 1 : 0; pkIdx = pi; }
          }
        }
        topY = Math.round(topY);
        if (topY >= 236) continue;
        for (let yy = topY; yy < Math.min(V.H, 236); yy++) {
          const k = (yy - topY) / 96;
          let c;
          if (k < 0.06) c = fromLeft ? '#8a3226' : '#5e2026';
          else if (k < 0.2) c = fromLeft ? '#6a2424' : '#451622';
          else if (k < 0.5) c = '#3a1220';
          else if (k < 0.78) c = '#2c0e19';
          else c = '#200a12';
          x.fillStyle = c; x.fillRect(px, yy, 1, 1);
        }
      }
      // 능선의 용암 균열 3줄 + 잔불
      [[150, 40], [470, 34], [760, 44]].forEach(function (p, i) {
        let vx = p[0], vy = p[1];
        for (let k = 0; k < 18; k++) {
          stripWrap(function (dx) { R(x, vx + dx, vy, 2, 2, '#b83e26'); R(x, vx + dx, vy, 1, 1, k % 3 === 0 ? '#ffd45a' : '#ff8a3a'); });
          vx += (k % 2 === 0 ? 2 : 1); vy += (k % 3 === 0 ? 2 : 1);
        }
      });
      BG.strip[key] = cv.c;
      return cv.c;
    }
    if (P) {
      const cl = [];
      for (let i = 0; i < P.n; i++) {
        const cx = (i + 0.5) * (STRIP_W / P.n) + (hash2(i, 1) - 0.5) * 22;
        const wave = Math.sin(2 * Math.PI * i * 2 / P.n + 0.8) * 0.5 + 0.5;          // 큰 흐름 (숲이 들쭉날쭉)
        const hh = 0.12 + 0.5 * hash2(i, 2) + 0.38 * wave;                             // 크고 작은 나무가 섞인다
        const r = P.rMin + hash2(i, 3) * P.rRange + (hash2(i, 5) > 0.72 ? 5 : 0);
        const top = P.by - hh * P.amp;
        cl.push({ cx: cx, cy: top + r, r: r });
      }
      // 1) 어두운 뒤 실루엣 (빈틈 없는 숲 능선)
      cl.forEach(function (c) { stripWrap(function (dx) { leafDisc(x, c.cx + dx, c.cy, c.r + 2, P.d, c.cx, true); R(x, c.cx + dx - c.r - 2, c.cy, c.r * 2 + 5, V.H - c.cy, P.d); }); });
      // 2) 본색 클러스터
      cl.forEach(function (c) { stripWrap(function (dx) { leafDisc(x, c.cx + dx, c.cy - 1, c.r, P.b, c.cx + 3, true); R(x, c.cx + dx - c.r, c.cy - 1, c.r * 2 + 1, V.H - c.cy + 1, P.b); }); });
      // 3) 왼쪽 위 빛 받는 면 (중심에서 비껴 — 동심원이 아니라 나뭇잎 뭉치로 보이게)
      cl.forEach(function (c) { stripWrap(function (dx) { leafDisc(x, c.cx + dx - c.r * 0.2, c.cy - 1 - c.r * 0.26, c.r * 0.64, P.l, c.cx + 7, true); }); });
      // 4) 윗면 반짝이는 잎 뭉치
      cl.forEach(function (c, i) { if (i % 2) return; stripWrap(function (dx) { leafDisc(x, c.cx + dx - c.r * 0.28, c.cy - 1 - c.r * 0.44, Math.max(2, c.r * 0.3), P.h, c.cx + 11, true); }); });
      // 5) 잎 텍스처 점묘
      cl.forEach(function (c, i) {
        for (let k = 0; k < 5; k++) {
          const ang = Math.PI * (1.05 + 0.9 * hash2(i * 7 + k, 13));
          const rr = c.r * (0.25 + 0.5 * hash2(i * 3 + k, 17));
          const px = Math.round(c.cx + Math.cos(ang) * rr), py = Math.round(c.cy + Math.sin(ang) * rr);
          stripWrap(function (dx) { R(x, px + dx, py, 1, 1, k % 2 ? P.l : P.d); });
        }
      });
      if (mapId === 'swamp') {
        // 축축한 수양버들 가지 (아래로 늘어지는 이끼)
        cl.forEach(function (c, i) {
          if (i % 2) return;
          for (let k = 0; k < 3; k++) {
            const vx = c.cx - c.r * 0.6 + k * c.r * 0.6;
            const len = 8 + hash2(i, k + 20) * 14;
            for (let yy = 0; yy < len; yy++) stripWrap(function (dx) { R(x, vx + dx + Math.round(Math.sin(yy * 0.4 + i) * 1), c.cy + c.r * 0.4 + yy, 1, 1, yy % 3 ? P.b : P.l); });
          }
        });
      }
      if (mapId === 'nest') {
        // 바위 틈으로 흐르는 용암 균열
        cl.forEach(function (c, i) {
          if (i % 2) return;
          let vx = Math.round(c.cx), vy = Math.round(c.cy + c.r * 0.35);
          for (let k = 0; k < 16; k++) {
            stripWrap(function (dx) { R(x, vx + dx, vy, 2, 2, '#b83e26'); R(x, vx + dx, vy, 1, 1, '#ffb04a'); });
            vx += (k % 3 === 0 ? 1 : 2); vy += (k % 2 === 0 ? 1 : 0);
          }
        });
      }
    }
    BG.strip[key] = cv.c;
    return cv.c;
  }

  function bakeNearStrip(mapId) {
    const key = 'near_' + mapId;
    if (BG.strip[key]) return BG.strip[key];
    if (mapId === 'boss') { const c = offCanvas(STRIP_W, V.H); BG.strip[key] = c.c; return c.c; }
    const cv = offCanvas(STRIP_W, V.H), x = cv.x;
    const P = {
      town:   { d: '#2a7a3c', b: '#3d9648', l: '#58b654', h: '#8bda78' },
      meadow: { d: '#2a7a3c', b: '#3d9648', l: '#58b654', h: '#8bda78' },
      swamp:  { d: '#1f4a44', b: '#2f6254', l: '#467a64', h: '#74a886' },
      nest:   { d: '#1e0a12', b: '#35141c', l: '#54201f', h: '#8a3a2a' },
    }[mapId] || { d: '#2a7a3c', b: '#3d9648', l: '#58b654', h: '#8bda78' };
    const baseY = GY + 4;
    if (mapId !== 'nest') {
      for (let i = 0; i < 20; i++) {
        if (hash2(i, 41) < 0.3) continue;   // 가끔 비어 있는 틈 (들판이 보인다)
        const cx = i * 48 + hash2(i, 42) * 24;
        const hgt = 14 + hash2(i, 43) * 16;
        const pts = [[-11, 0, hgt * 0.6], [2, -3, hgt * 0.8], [13, 1, hgt * 0.56], [-4, 3, hgt * 0.48]];
        stripWrap(function (dx) {
          pts.forEach(function (p) { leafDisc(x, cx + p[0] + dx, baseY - p[2] * 0.4 + p[1], p[2] * 0.6, P.d, cx + p[0], false); R(x, cx + p[0] + dx - p[2] * 0.6, baseY - p[2] * 0.4 + p[1], p[2] * 1.2, baseY - (baseY - p[2] * 0.4 + p[1]), P.d); });
          pts.forEach(function (p, k) { leafDisc(x, cx + p[0] + dx - 1, baseY - p[2] * 0.4 + p[1] - 2, p[2] * 0.48, k === 1 ? P.b : P.l, cx + p[0] + 5, true); });
          pts.forEach(function (p, k) { if (k >= 2) return; leafDisc(x, cx + p[0] + dx - 3, baseY - p[2] * 0.4 + p[1] - 5, p[2] * 0.26, P.h, cx + p[0] + 9, true); });
          // 작은 꽃 (덤불 위)
          if (hash2(i, 44) > 0.45) {
            const fx = cx + dx + (hash2(i, 45) - 0.5) * 18, fy = Math.round(baseY - hgt * 0.58 - hash2(i, 46) * 3);
            R(x, fx - 1, fy, 3, 1, '#ffd8ea'); R(x, fx, fy - 1, 1, 3, '#ffb0cc'); R(x, fx, fy, 1, 1, '#fff2a8');
          }
          if (mapId === 'swamp') {
            // 부들 (갈대)
            for (let k = 0; k < 2; k++) {
              const rx = cx + dx + 17 + k * 5 + hash2(i, 50 + k) * 4, rh = 16 + hash2(i, 52 + k) * 12;
              R(x, rx, baseY - rh, 1, rh, '#3f6e4c'); R(x, rx - 1, baseY - rh - 5, 3, 6, '#5a3a26'); R(x, rx, baseY - rh - 4, 1, 4, '#7a5234');
              R(x, rx + 1, baseY - rh + 4, 1, rh - 8, '#548a5e');
            }
          }
        });
      }
    } else {
      // 붉은 둥지 근경 — 낮고 뾰족한 화산암 바위 무리 + 잔불 균열 + 마른 가시덤불
      for (let i = 0; i < 11; i++) {
        if (hash2(i, 61) < 0.3) continue;
        const cx = Math.round(i * 88 + hash2(i, 62) * 30), w = 12 + hash2(i, 63) * 8, h = 8 + hash2(i, 64) * 9;
        stripWrap(function (dx) {
          const bx = cx + dx;
          ellPx(x, bx, baseY, w + 4, 3, 'rgba(8,2,4,0.36)');
          // 가운데 큰 바위 (위가 뾰족한 오각형) + 양옆 작은 바위
          function rock(ox, rw, rh, seed) {
            for (let k = 0; k < rh; k++) {
              const kk = k / rh;
              const hw = Math.round(rw * (kk < 0.55 ? 0.28 + kk * 1.05 : 1 - (kk - 0.55) * 0.12));
              const yy = baseY - rh + k;
              const col = kk < 0.14 ? P.l : (kk < 0.42 ? P.b : P.d);
              R(x, bx + ox - hw, yy, hw * 2, 1, col);
              if (kk > 0.08 && kk < 0.5) R(x, bx + ox - hw, yy, Math.max(1, Math.round(hw * 0.45)), 1, P.l);
              if (kk > 0.35) R(x, bx + ox + Math.round(hw * 0.3), yy, Math.max(1, Math.round(hw * 0.7)), 1, P.d);
            }
            const tipY = baseY - rh;
            R(x, bx + ox - 1, tipY, 2, 3, P.h);
            R(x, bx + ox - 1, tipY, 1, 2, '#d8704a');
          }
          rock(-Math.round(w * 0.55), Math.round(w * 0.62), Math.round(h * 0.62), i);
          rock(Math.round(w * 0.55), Math.round(w * 0.58), Math.round(h * 0.55), i + 50);
          rock(0, w, h, i + 99);
          // 갈라진 틈 사이 잔불
          R(x, bx - 2, baseY - 4, 2, 2, '#ff7a2e'); R(x, bx - 2, baseY - 4, 1, 1, '#ffe066');
          R(x, bx + 4, baseY - 6, 1, 2, '#ff6a26'); R(x, bx + 4, baseY - 6, 1, 1, '#ffd45a');
          // 바닥 붉은 반사광
          x.globalAlpha = 0.10; ellPx(x, bx, baseY - 3, w + 2, 5, '#ff8a3a'); x.globalAlpha = 1;
          // 마른 가시덤불 (검은 잔가지)
          if (i % 2 === 0) {
            const tx = bx + Math.round(w * 0.9);
            R(x, tx, baseY - 9, 1, 9, '#3a141c'); R(x, tx - 3, baseY - 8, 3, 1, '#3a141c'); R(x, tx + 1, baseY - 10, 3, 1, '#3a141c');
            R(x, tx - 4, baseY - 11, 1, 3, '#3a141c'); R(x, tx + 4, baseY - 12, 1, 3, '#3a141c'); R(x, tx - 1, baseY - 12, 1, 3, '#3a141c');
            R(x, tx + 2, baseY - 8, 1, 2, '#54201f');
          }
        });
      }
    }
    BG.strip[key] = cv.c;
    return cv.c;
  }

  /* 왕의 영역 — 기둥 · 아치 회랑 스트립 (패럴랙스 0.35) + 살아 움직이는 깃발·횃불 */
  const BOSS_PILLARS = [70, 300, 530, 760];   // 스트립(960) 안 기둥 중심
  function bakeBossPillars() {
    if (BG.strip.bossPillars) return BG.strip.bossPillars;
    const cv = offCanvas(STRIP_W, V.H), x = cv.x;
    BOSS_PILLARS.forEach(function (cx, pi) {
      const w = 30, top = 14, bot = GY + 2;
      // 기둥 외곽 + 몸통 (왼쪽 따뜻한 빛, 오른쪽 어둠)
      R(x, cx - w / 2 - 1, top + 14, w + 2, bot - top - 14, '#0e0919');
      R(x, cx - w / 2, top + 16, w, bot - top - 16, '#3a2c5c');
      R(x, cx - w / 2 + 1, top + 16, 5, bot - top - 16, '#57447f');
      R(x, cx - w / 2 + 1, top + 16, 2, bot - top - 16, '#6c5896');
      R(x, cx + w / 2 - 8, top + 16, 8, bot - top - 16, '#2c2048');
      // 세로 홈 (플루팅)
      [8, 14, 20].forEach(function (ox) { R(x, cx - w / 2 + ox, top + 20, 1, bot - top - 24, '#241a3e'); R(x, cx - w / 2 + ox + 1, top + 20, 1, bot - top - 24, '#4a3a6e'); });
      // 머리 장식 (캐피털)
      R(x, cx - w / 2 - 6, top + 4, w + 12, 12, '#100a1c');
      R(x, cx - w / 2 - 5, top + 5, w + 10, 10, '#4c3b72'); R(x, cx - w / 2 - 5, top + 5, w + 10, 2, '#7c68a8');
      R(x, cx - w / 2 - 5, top + 12, w + 10, 3, '#2a1f44');
      R(x, cx - w / 2 - 3, top + 1, w + 6, 4, '#3c2e5c'); R(x, cx - w / 2 - 3, top + 1, w + 6, 1, '#6a5894');
      // 룬 띠 (보랏빛으로 맥동하는 고대 문자)
      R(x, cx - w / 2 + 1, 118, w - 2, 12, '#1c1330'); R(x, cx - w / 2 + 1, 118, w - 2, 1, '#6a5896'); R(x, cx - w / 2 + 1, 129, w - 2, 1, '#4a3a6e');
      for (let k = 0; k < 4; k++) { const gx = cx - w / 2 + 4 + k * 6; R(x, gx, 121, 3, 1, '#b9a6ff'); R(x, gx + 1, 122, 1, 4, '#8f7ee8'); if (k % 2) R(x, gx, 125, 3, 1, '#c8b8ff'); }
      // 기둥 받침
      R(x, cx - w / 2 - 4, bot - 12, w + 8, 12, '#100a1c');
      R(x, cx - w / 2 - 3, bot - 11, w + 6, 10, '#3f3064'); R(x, cx - w / 2 - 3, bot - 11, w + 6, 2, '#6a5894'); R(x, cx - w / 2 - 3, bot - 3, w + 6, 2, '#251b3e');
      // 횃불 받침대 (쇠 브래킷)
      R(x, cx - 5, 92, 10, 3, '#0e0919'); R(x, cx - 4, 93, 8, 1, '#5a4a7a'); R(x, cx - 2, 96, 4, 8, '#2a2040'); R(x, cx - 3, 104, 6, 4, '#181026');
    });
    BG.strip.bossPillars = cv.c;
    return cv.c;
  }

  function drawBossLive(ctx, camX, t) {
    // ── 왕실 깃발 (기둥 사이 — 크림슨 천 + 금색 테두리 + 왕관 문양 + 금술 장식, 천이 천천히 물결친다) ──
    const px = (((camX * 0.35) % STRIP_W) + STRIP_W) % STRIP_W;
    const banners = [185, 415, 645, 875];
    banners.forEach(function (bx0, bi) {
      for (let rep = -1; rep <= 1; rep++) {
        const sx = bx0 - px + rep * STRIP_W;
        if (sx < -40 || sx > V.W + 40) continue;
        const w = 34, top = 2, h = 72;
        // 금색 봉 + 양 끝 장식 구슬
        R(ctx, sx - w / 2 - 4, top, w + 8, 4, '#120c1c');
        R(ctx, sx - w / 2 - 3, top + 1, w + 6, 2, '#c9961a'); R(ctx, sx - w / 2 - 3, top + 1, w + 6, 1, '#ffe58a');
        R(ctx, sx - w / 2 - 6, top - 1, 4, 6, '#120c1c'); R(ctx, sx - w / 2 - 5, top, 2, 4, '#ffe58a');
        R(ctx, sx + w / 2 + 2, top - 1, 4, 6, '#120c1c'); R(ctx, sx + w / 2 + 3, top, 2, 4, '#ffe58a');
        // 천 (위가 고정・아래로 갈수록 물결이 커진다)
        for (let yy = 0; yy < h; yy++) {
          const k = yy / h;
          const wave = Math.round(Math.sin(t * 2.0 + yy * 0.15 + bi * 1.7) * (0.4 + k * 2.6));
          const sway = Math.round(Math.sin(t * 1.1 + bi + yy * 0.05) * 1.0);
          const hw = Math.round(w / 2 - k * 2);
          const x0 = sx - hw + wave + sway;
          // 바탕: 크림슨 (주름마다 밝고 어둡게)
          for (let cx2 = 0; cx2 < hw * 2; cx2++) {
            const u = cx2 / (hw * 2);
            const fold = Math.sin(u * Math.PI * 4 + yy * 0.08 + bi) * 0.5 + 0.5;
            let col = fold > 0.66 ? '#9a2c42' : (fold > 0.33 ? '#7c2036' : '#60182a');
            // 좌우 금색 테두리 (3px)
            if (cx2 < 3) col = cx2 === 0 ? '#ffe58a' : (cx2 === 1 ? '#e0a82a' : '#a8781a');
            if (cx2 >= hw * 2 - 3) col = cx2 === hw * 2 - 1 ? '#8a6010' : (cx2 === hw * 2 - 2 ? '#c9961a' : '#9a7018');
            // 아래 금술 술 (12px)
            if (yy >= h - 10) col = (yy === h - 10) ? '#ffe58a' : ((cx2 + Math.floor(t * 4 + bi)) % 4 < 2 ? '#ffd23f' : '#c9961a');
            R(ctx, x0 + cx2, top + 5 + yy, 1, 1, col);
          }
        }
        // 왕관 엠블럼 (가운데·금색)
        const ex = sx + Math.round(Math.sin(t * 2.0 + 22 * 0.15 + bi * 1.7) * 1.4), ey = top + 26;
        R(ctx, ex - 8, ey + 4, 16, 3, '#ffd23f'); R(ctx, ex - 8, ey + 4, 16, 1, '#fff2a8'); R(ctx, ex - 8, ey + 6, 16, 1, '#c9961a');
        R(ctx, ex - 8, ey - 1, 3, 5, '#ffd23f'); R(ctx, ex - 1, ey - 3, 3, 7, '#ffe58a'); R(ctx, ex + 6, ey - 1, 3, 5, '#ffd23f');
        R(ctx, ex - 6, ey + 1, 2, 2, '#ffd23f'); R(ctx, ex + 5, ey + 1, 2, 2, '#ffd23f');
        R(ctx, ex - 1, ey + 4, 2, 2, '#e2503c');
        R(ctx, ex - 6, ey + 12, 12, 1, '#c9961a');
      }
    });
    // ── 횃불 (기둥 브래킷 위 — 살아 흔들리는 불꽃 + 따뜻한 빛 번짐 + 날아가는 불티) ──
    BOSS_PILLARS.forEach(function (cx0, i) {
      for (let rep = -1; rep <= 1; rep++) {
        const sx = cx0 - px + rep * STRIP_W;
        if (sx < -60 || sx > V.W + 60) continue;
        const fy = 94;
        const fl = 0.5 + 0.5 * Math.sin(t * 8 + i * 1.7);
        // 빛 번짐 (겹치는 반투명 원 — 기둥·바닥에 따뜻한 주황빛)
        ctx.globalAlpha = 0.045 + fl * 0.02; discPx(ctx, sx, fy, 60, '#ff9a3a');
        ctx.globalAlpha = 0.07 + fl * 0.03; discPx(ctx, sx, fy, 40, '#ffa64a');
        ctx.globalAlpha = 0.12 + fl * 0.05; discPx(ctx, sx, fy, 24, '#ffcc66');
        ctx.globalAlpha = 0.18 + fl * 0.06; discPx(ctx, sx, fy, 12, '#ffe8a0');
        ctx.globalAlpha = 1;
        // 화로 대야 (쇠그릇 + 금테)
        R(ctx, sx - 9, 104, 18, 4, '#120c1c'); R(ctx, sx - 8, 104, 16, 1, '#8a6a2a'); R(ctx, sx - 7, 106, 14, 2, '#4a3420');
        R(ctx, sx - 6, 108, 12, 2, '#120c1c'); R(ctx, sx - 4, 110, 8, 2, '#2a2040');
        // 불꽃 — 3프레임 흔들림: 바깥 주황 → 안쪽 노랑 → 심지 흰색
        const f = Math.floor(t * 10 + i * 3) % 3;
        const dxf = f === 1 ? 1 : (f === 2 ? -1 : 0);
        // 옆 불꽃 혀
        R(ctx, sx - 7 + dxf, 96, 4, 8, '#ff7a2a'); R(ctx, sx + 3 - dxf, 97, 4, 7, '#ff7a2a');
        R(ctx, sx - 6 + dxf, 95, 2, 4, '#ffb03a'); R(ctx, sx + 4 - dxf, 96, 2, 4, '#ffb03a');
        // 가운데 불꽃 (물방울 모양)
        R(ctx, sx - 4, 94, 8, 10, '#ff8a1e'); R(ctx, sx - 3, 92, 6, 12, '#ff9a2e');
        R(ctx, sx - 2 + dxf, 90 - (f === 2 ? 1 : 0), 4, 6, '#ffb03a');
        R(ctx, sx - 1 + dxf, 88 - (f === 0 ? 1 : 0), 2, 4, '#ffd94a');
        R(ctx, sx - 3, 96, 6, 8, '#ffd94a'); R(ctx, sx - 2, 98, 4, 6, '#fff2a8');
        R(ctx, sx - 1, 100, 2, 4, '#fffbe0');
        // 위로 날아가는 불티
        for (let k = 0; k < 4; k++) {
          const ph = (t * 0.8 + k * 0.29 + i * 0.21) % 1;
          ctx.globalAlpha = (1 - ph) * 0.9;
          R(ctx, sx + Math.sin(t * 3 + k * 2.1) * 6, 88 - ph * 26, 2, 2, k % 2 ? '#ffd94a' : '#ff8a3a');
          ctx.globalAlpha = 1;
        }
      }
    });
  }

  function drawHills(ctx, mapId, camX, t) {
    const cam = camX || 0;
    if (mapId === 'boss') {
      const pillars = bakeBossPillars();
      const off = ((Math.floor(cam * 0.35) % STRIP_W) + STRIP_W) % STRIP_W;
      for (let x = -off; x < V.W; x += STRIP_W) ctx.drawImage(pillars, x, 0);
      drawBossLive(ctx, cam, t || 0);
      return;
    }
    const far = bakeFarStrip(mapId), mid = bakeMidStrip(mapId), near = bakeNearStrip(mapId);
    // 원경 산맥 (패럴랙스 0.12)
    let off = ((Math.floor(cam * 0.12) % STRIP_W) + STRIP_W) % STRIP_W;
    for (let x = -off; x < V.W; x += STRIP_W) ctx.drawImage(far, x, 0);
    // 중경 숲 능선 (패럴랙스 0.3)
    off = ((Math.floor(cam * 0.3) % STRIP_W) + STRIP_W) % STRIP_W;
    for (let x = -off; x < V.W; x += STRIP_W) ctx.drawImage(mid, x, 0);
    // 공기 원근감 — 중경 위에 옅은 안개 띠 (낮 맵)
    if (mapId === 'town' || mapId === 'meadow') {
      ctx.globalAlpha = 0.10; R(ctx, 0, 150, V.W, 26, '#eafafa'); R(ctx, 0, 176, V.W, 14, '#ffffff'); ctx.globalAlpha = 1;
    }
    // 근경 덤불 (패럴랙스 0.55)
    off = ((Math.floor(cam * 0.55) % STRIP_W) + STRIP_W) % STRIP_W;
    for (let x = -off; x < V.W; x += STRIP_W) ctx.drawImage(near, x, 0);
  }

  /* ============================================================
   * 지면 타일 (96px 타일 캐시) + 살아 있는 풀잎·물결·마나
   * ============================================================ */
  const TILE_W = 96, TILE_H = V.H - GY + 4;   // 66 — 0행 = GY-4 (잔디 잎새가 지면 위로 솟는 3px 포함)
  const G0 = 4;                                // 타일 안에서 y=0(GY) 인 행
  function bakeGroundTile(mapId) {
    if (BG.tile[mapId]) return BG.tile[mapId];
    const th = THEMES[mapId] || THEMES.meadow;
    const cv = offCanvas(TILE_W, TILE_H), x = cv.x;
    const C = th.ground.cap, S = th.ground.soil;
    // 흙 그라데이션 (디더)
    const g = bakeGradient(TILE_W, TILE_H, S, G0 + 8, TILE_H - 1);
    x.drawImage(g.c, 0, 0);
    function wrap(fn) { for (let k = -1; k <= 1; k++) fn(k * TILE_W); }
    if (mapId !== 'boss') {
      // 흙 결 (짧은 가로 긁힘)
      for (let i = 0; i < 26; i++) {
        const ex = hash2(i, 5) * TILE_W, ey = G0 + 12 + hash2(i, 6) * 38, ew = 3 + Math.floor(hash2(i, 7) * 6);
        wrap(function (dx) { R(x, ex + dx, ey, ew, 1, S[3]); });
      }
      // 자갈 · 돌멩이 (윗면 하이라이트 + 아래 그늘)
      for (let i = 0; i < 12; i++) {
        const px = hash2(i, 11) * TILE_W, py = G0 + 14 + hash2(i, 12) * 34, rw = 2 + Math.floor(hash2(i, 13) * 3), rh = 1 + Math.floor(hash2(i, 14) * 2);
        wrap(function (dx) {
          R(x, px - rw + dx, py, rw * 2 + 1, rh, th.ground.pebble[1]);
          R(x, px - rw + dx, py - 1, rw * 2 - 1, 1, th.ground.pebble[0]);
          R(x, px - rw + dx, py + rh, rw * 2 + 1, 1, S[3]);
        });
      }
      // 뿌리 (흙 속으로 뻗은 가는 뿌리)
      for (let i = 0; i < 3; i++) {
        let rx = 10 + i * 31 + hash2(i, 21) * 12, ry = G0 + 11;
        wrap(function (dx) {
          for (let k = 0; k < 13; k++) { R(x, rx + dx + Math.round(Math.sin(k * 0.6 + i) * 2), ry + k, 1, 1, k < 8 ? S[0] : S[1]); }
        });
      }
      // 작은 풀 포기 (흙 위 드문드문)
      for (let i = 0; i < 5; i++) {
        const gx = 8 + i * 19 + hash2(i, 31) * 6;
        wrap(function (dx) { R(x, gx + dx, G0 + 10, 1, 3, C[2]); R(x, gx + dx + 2, G0 + 10, 1, 2, C[1]); R(x, gx + dx - 2, G0 + 10, 1, 2, C[2]); });
      }
      // 잔디 캡 — 위로 삐죽한 잎새 + 아래로 불규칙하게 흘러내리는 흙 경계
      for (let px = 0; px < TILE_W; px++) {
        const bh = Math.floor(hash2(px * 1.7, 3) * 3.4);                 // 잎새 높이 0..3 (GY 위)
        const top = G0 - bh;
        const drip = G0 + 8 + Math.floor(hash2(px * 2.3, 7) * 3.2);       // 잔디 아랫선 GY+8..10
        for (let yy = top; yy <= drip; yy++) {
          const k = (yy - top) / (drip - top);
          const ci = k < 0.16 ? 0 : k < 0.42 ? 1 : k < 0.78 ? 2 : 3;
          R(x, px, yy, 1, 1, C[ci]);
        }
        R(x, px, drip + 1, 1, 2, 'rgba(18,14,8,0.30)');   // 잔디 밑 그늘
      }
      // 잔디결 하이라이트 · 잔결
      for (let i = 0; i < 26; i++) {
        const gx = Math.floor(hash2(i, 23) * TILE_W), gy2 = G0 - 2 + Math.floor(hash2(i, 24) * 6);
        wrap(function (dx) { R(x, gx + dx, gy2, 1, 2, C[0]); });
      }
      // 꽃/풀 씨앗 점
      for (let i = 0; i < 6; i++) {
        const fx = Math.floor(hash2(i, 51) * TILE_W), fy = G0 + 12 + Math.floor(hash2(i, 52) * 32);
        wrap(function (dx) { R(x, fx + dx, fy, 2, 1, th.ground.pebble[0]); });
      }
      if (mapId === 'swamp') {
        // 웅덩이 (물빛 반사)
        [14, 62].forEach(function (px, i) {
          wrap(function (dx) {
            ellPx(x, px + dx, G0 + 6, 13, 4, '#2f6672'); ellPx(x, px + dx, G0 + 5, 11, 3, '#3f8290');
            R(x, px + dx - 7, G0 + 5, 6, 1, '#7fc2c8'); R(x, px + dx + 2, G0 + 4, 4, 1, '#a8dde0');
            R(x, px + dx - 9, G0 + 8, 18, 1, '#27545e');
          });
        });
      }
      if (mapId === 'nest') {
        // 갈라진 땅의 용암 균열 — 가느다란 지그재그 (검은 틈 + 주황 속불 + 노란 심)
        [[10, 22], [52, 34], [76, 16]].forEach(function (p, i) {
          wrap(function (dx) {
            let px = p[0] + dx, py = G0 + p[1];
            const pts = [];
            for (let k = 0; k < 12; k++) { pts.push([px, py]); px += 2; py += (k % 3 === 0 ? 1 : (k % 3 === 1 ? 0 : -1)); }
            pts.forEach(function (q, k) { R(x, q[0], q[1] - 1, 2, 3, '#150808'); });
            pts.forEach(function (q, k) { R(x, q[0], q[1], 2, 1, k % 4 === 0 ? '#ffd45a' : '#ff6a26'); if (k % 3 === 0) R(x, q[0], q[1] - 1, 1, 1, '#ff8a3a'); });
            R(x, p[0] + dx + 3, G0 + p[1] + 2, 1, 1, '#ffd45a'); R(x, p[0] + dx + 4, G0 + p[1] + 2, 2, 1, '#ff8a3a');
          });
        });
      }
    } else {
      // 석재 바닥 — 상판(밝은 슬래브) + 앞면(어두운 석블록)
      R(x, 0, G0, TILE_W, 13, '#4a3a6e');
      R(x, 0, G0, TILE_W, 2, '#8a78b8'); R(x, 0, G0 + 2, TILE_W, 1, '#6a5a98'); R(x, 0, G0 + 3, TILE_W, 5, '#54447e');
      R(x, 0, G0 + 8, TILE_W, 3, '#3e3060'); R(x, 0, G0 + 11, TILE_W, 2, '#241a3c');
      // 상판 원근 줄눈 (기울어진 사각형 타일)
      for (let i = 0; i < 3; i++) {
        const tx = i * 32;
        for (let k = 0; k < 8; k++) R(x, tx + Math.round(k * 0.9), G0 + k + 2, 1, 6, 'rgba(18,12,32,0.65)');
        R(x, tx + 2, G0 + 4, 12, 1, 'rgba(200,184,255,0.10)');
      }
      R(x, 0, G0, TILE_W, 1, 'rgba(220,205,255,0.18)');
      // 앞면 블록 줄눈
      [G0 + 20, G0 + 38, G0 + 56].forEach(function (yy) { R(x, 0, yy, TILE_W, 1, '#120c1e'); R(x, 0, yy + 1, TILE_W, 1, 'rgba(120,100,180,0.22)'); });
      R(x, 16, G0 + 13, 1, 7, '#120c1e'); R(x, 64, G0 + 13, 1, 7, '#120c1e');
      R(x, 40, G0 + 21, 1, 16, '#120c1e'); R(x, 88, G0 + 21, 1, 16, '#120c1e'); R(x, 12, G0 + 39, 1, 16, '#120c1e'); R(x, 60, G0 + 39, 1, 16, '#120c1e');
      R(x, 20, G0 + 17, 10, 1, 'rgba(10,6,18,0.6)'); R(x, 48, G0 + 28, 6, 1, 'rgba(10,6,18,0.6)'); R(x, 70, G0 + 45, 8, 1, 'rgba(10,6,18,0.6)');
      // 보랏빛 결정 가루
      R(x, 28, G0 + 32, 2, 2, '#8f7ee8'); R(x, 29, G0 + 31, 1, 1, '#e8dcff'); R(x, 84, G0 + 50, 2, 1, '#b9a6ff');
    }
    BG.tile[mapId] = cv.c;
    return cv.c;
  }

  function drawGround(ctx, mapId, camX, camW) {
    const cam = Math.round(camX || 0);
    const tile = bakeGroundTile(mapId);
    const off = ((cam % TILE_W) + TILE_W) % TILE_W;
    for (let x = -off; x < V.W; x += TILE_W) ctx.drawImage(tile, x, GY - G0);
    const t = curT;
    if (mapId === 'boss') {
      // 바닥 결정 글린트 + 위로 솟는 마력 기운
      for (let i = 0; i < 4; i++) {
        const gx = (((i * 127 - cam) % 480) + 480) % 480;
        const a = 0.3 + 0.7 * Math.max(0, Math.sin(t * 1.8 + i * 1.9));
        ctx.globalAlpha = a; R(ctx, gx, GY + 4 + (i % 2) * 6, 2, 2, '#e8dcff'); ctx.globalAlpha = 1;
      }
    } else if (mapId === 'swamp') {
      // 웅덩이 물결
      [14, 62].forEach(function (px, i) {
        for (let rep = Math.floor(cam / TILE_W) - 1; rep <= Math.floor((cam + V.W) / TILE_W) + 1; rep++) {
          const wx = rep * TILE_W + px, sx = wx - cam;
          if (sx < -20 || sx > V.W + 20) continue;
          const rw = 6 + Math.round(Math.sin(t * 2 + i) * 1.5);
          R(ctx, sx - rw, GY + 3, rw * 2, 1, 'rgba(190,235,236,0.55)');
        }
      });
      // 반딧불 (땅 근처)
      for (let i = 0; i < 6; i++) {
        const sx = ((hash2(i, 91) * 560 + Math.sin(t * 0.4 + i * 1.7) * 24 - cam * 0.9) % 520 + 520) % 520 - 20;
        const sy = 150 + hash2(i, 92) * 50 + Math.cos(t * 0.6 + i) * 6;
        const bl = Math.max(0, Math.sin(t * 1.9 + i * 2.3));
        if (bl < 0.2) continue;
        ctx.globalAlpha = 0.3 * bl; R(ctx, sx - 1, sy - 1, 4, 4, '#e8ff9a');
        ctx.globalAlpha = bl; R(ctx, sx, sy, 2, 2, '#ffffd0');
        ctx.globalAlpha = 1;
      }
    } else if (mapId === 'nest') {
      // 용암 균열 맥동 (균열 위 작은 잔불 반짝임)
      const pulse = 0.25 + 0.3 * Math.sin(t * 2.4);
      ctx.globalAlpha = pulse;
      [[10, 22], [52, 34], [76, 16]].forEach(function (p, pi) {
        for (let rep = Math.floor(cam / TILE_W) - 1; rep <= Math.floor((cam + V.W) / TILE_W) + 1; rep++) {
          const sx = rep * TILE_W + p[0] - cam;
          if (sx < -30 || sx > V.W + 30) continue;
          for (let k = 0; k < 4; k++) R(ctx, sx + k * 6 + (Math.floor(t * 3 + k + pi) % 3), GY + p[1] + (k % 2), 2, 1, k % 2 ? '#ffd45a' : '#ff8a3a');
        }
      });
      ctx.globalAlpha = 1;
      // 화산재 날리기
      for (let i = 0; i < 10; i++) {
        const ph = (t * (0.18 + hash2(i, 4) * 0.1) + hash2(i, 5)) % 1;
        const sx = ((hash2(i, 6) * V.W - cam * 0.6 + Math.sin(t + i) * 12) % V.W + V.W) % V.W;
        ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.7;
        R(ctx, sx, GY - 40 - ph * 120, 1, 1, i % 2 ? '#ffb04a' : '#c85a3a');
        ctx.globalAlpha = 1;
      }
    } else {
      // 낮 맵 — 지면 바로 위 작은 풀잎 흔들림 (전경)
      const t0 = Math.floor(cam / 7) - 1, t1 = Math.floor((cam + V.W) / 7) + 1;
      const C = (THEMES[mapId] || THEMES.meadow).ground.cap;
      for (let gx = t0; gx <= t1; gx++) {
        const wx = gx * 7 + (gx % 3) * 2;
        const h = hash2(wx * 0.29, 5.5);
        if (h < 0.6) continue;
        const sx = wx - cam;
        const sway = Math.round(Math.sin(t * 1.7 + wx * 0.06) * 0.9);
        const hh = 3 + Math.floor(h * 3);
        R(ctx, sx + sway, GY - hh + 1, 1, hh, C[1]); R(ctx, sx + 1, GY - hh + 3, 1, hh - 2, C[2]);
        if (h > 0.85) R(ctx, sx - 2 + sway, GY - hh + 2, 1, hh - 1, C[2]);
      }
      // 천천히 흐르는 꽃가루
      for (let i = 0; i < 5; i++) {
        const ph = (t * (0.04 + hash2(i, 8) * 0.03) + hash2(i, 9)) % 1;
        const sx = ((hash2(i, 10) * 560 + ph * 560 - cam * 0.8) % (V.W + 40) + (V.W + 40)) % (V.W + 40) - 20;
        const sy = 70 + hash2(i, 12) * 120 + Math.sin(t * 1.4 + i * 2) * 6;
        const col = i % 2 ? '#d8f6a8' : '#ffd8ea';
        ctx.globalAlpha = 0.55;
        R(ctx, sx, sy, 2, 1, col); R(ctx, sx + ((Math.floor(t * 3 + i) % 2) ? 1 : -1), sy + 1, 1, 1, col);
        ctx.globalAlpha = 1;
      }
    }
  }

  /* ============================================================
   * 나무 · 덤불 · 꽃
   * ============================================================ */
  const TREE_CLUMPS = [[0, 0, 16], [-12, 3, 12], [12, 3, 12], [-8, -8, 11], [8, -8, 11], [0, -11, 10], [-16, -4, 8], [16, -4, 8], [0, 6, 13]];
  function treeClumps(variant) {
    const c = TREE_CLUMPS.map(function (p) { return [p[0], p[1], p[2]]; });
    if (variant === 1) { c[3] = [-10, -9, 12]; c[4] = [10, -6, 10]; c[6] = [-17, -2, 7]; c[8] = [2, 5, 12]; }
    else if (variant === 2) { c[3] = [-7, -6, 10]; c[4] = [9, -10, 12]; c[5] = [1, -12, 9]; c[7] = [17, -5, 9]; }
    return c;
  }
  function drawTreeInto(ctx, cx, baseY, s, trunk, leaf, leafHi, leafDark, variant, flowers) {
    const tc = hexRgb(trunk || '#7a4a2a'), lc = hexRgb(leaf || '#58c257'), hc = hexRgb(leafHi || '#b9f28f'), dc = hexRgb(leafDark || '#349446');
    const trunkDark = rgbOf(mixRgb(tc, [34, 20, 10], 0.38)), trunkHi = rgbOf(mixRgb(tc, [255, 218, 160], 0.42)), trunkOut = '#2a1a10';
    const outline = rgbOf(mixRgb(dc, [18, 38, 22], 0.55));
    const light = rgbOf(mixRgb(lc, hc, 0.52));
    const body = rgbOf(lc), dark = rgbOf(dc), spark = rgbOf(hc);
    const clumps = treeClumps(variant);
    const tw = Math.max(5, Math.round(6 * s)), th = Math.round(20 * s);
    // 접지 그림자
    ellPx(ctx, cx, baseY, Math.round(13 * s), Math.round(3 * s), 'rgba(16,34,20,0.30)');
    ellPx(ctx, cx, baseY, Math.round(8 * s), Math.round(2 * s), 'rgba(12,26,16,0.32)');
    // 줄기 (밑동 플레어 + 수피 음영)
    for (let i = 0; i < th; i++) {
      const y = baseY - th + i;
      const flare = i > th - 5 ? (i - (th - 5)) : 0;
      const w = tw + flare;
      const x0 = cx - Math.floor(w / 2);
      R(ctx, x0 - 1, y, w + 2, 1, trunkOut);
      R(ctx, x0, y, w, 1, trunkDark);
      R(ctx, x0 + 1, y, Math.max(1, Math.round(w * 0.42)), 1, trunk);
      if (w >= 5) { R(ctx, x0 + 1, y, 1, 1, trunkHi); R(ctx, x0 + w - 2, y, 2, 1, trunkDark); }
    }
    // 수피 결
    for (let i = 0; i < 5; i++) {
      const by = baseY - th + 3 + Math.floor(hash2(variant * 7 + i, 3) * (th - 7));
      R(ctx, cx - 2 + (i % 2) * 2, by, 2, 1, trunkDark);
      if (i % 2) R(ctx, cx, by + 1, 1, 1, trunkHi);
    }
    // 가지 (캐노피로 이어지는 두 갈래)
    R(ctx, cx - Math.round(tw * 0.9), baseY - th - 1, Math.round(tw * 0.9), 2, trunkOut);
    R(ctx, cx + 1, baseY - th - 2, Math.round(tw * 0.9), 2, trunkOut);
    R(ctx, cx - Math.round(tw * 0.8), baseY - th - 1, Math.round(tw * 0.7), 1, trunkDark);
    R(ctx, cx + 2, baseY - th - 2, Math.round(tw * 0.6), 1, trunkDark);
    // 캐노피 (외곽 → 어둠 → 본색 → 밝은 윗면 → 반짝임)
    const cy = baseY - th - Math.round(10 * s);
    clumps.forEach(function (p, i) { leafDisc(ctx, cx + p[0] * s, cy + p[1] * s, p[2] * s + 1.2, outline, i * 3.1 + variant, false); });
    clumps.forEach(function (p, i) { leafDisc(ctx, cx + p[0] * s + 1, cy + p[1] * s + 1, p[2] * s, dark, i * 5.3 + variant + 40, true); });
    clumps.forEach(function (p, i) { leafDisc(ctx, cx + p[0] * s - 0.5, cy + p[1] * s - 0.5, p[2] * s - 1.2, body, i * 7.7 + variant + 80, true); });
    clumps.forEach(function (p, i) {
      if (p[1] > 4) return;
      leafDisc(ctx, cx + p[0] * s - 1, cy + p[1] * s - 2, Math.max(2, p[2] * s * 0.72), light, i * 3.7 + variant + 120, true);
    });
    clumps.forEach(function (p, i) {
      if (p[1] > -2) return;
      leafDisc(ctx, cx + p[0] * s - 2, cy + p[1] * s - 3, Math.max(1.5, p[2] * s * 0.4), spark, i * 9.1 + variant + 160, true);
    });
    // 잎 사이 점묘 (본색·어둠·반짝임 1px 점)
    function insideClump(px, py) {
      for (let i = 0; i < clumps.length; i++) {
        const p = clumps[i], dx = px - (cx + p[0] * s), dy = py - (cy + p[1] * s), rr = (p[2] * s - 1.5) * (p[2] * s - 1.5);
        if (dx * dx + dy * dy < rr) return true;
      }
      return false;
    }
    const nDots = Math.round(34 * s);
    for (let k = 0; k < nDots; k++) {
      const px = Math.round(cx + (hash2(k, 1 + variant) - 0.5) * 56 * s);
      const py = Math.round(cy + (hash2(k, 2 + variant) - 0.5) * 42 * s);
      if (!insideClump(px, py)) continue;
      R(ctx, px, py, 1, 1, k % 3 === 0 ? spark : (k % 3 === 1 ? dark : light));
    }
    if (flowers) {
      for (let k = 0; k < 4; k++) {
        const p = clumps[(k * 2 + 1) % clumps.length];
        const fx = Math.round(cx + (p[0] - 3) * s), fy = Math.round(cy + (p[1] - 2) * s);
        const col = k % 2 ? '#ffd0e0' : '#fff0b0';
        R(ctx, fx - 1, fy, 3, 1, col); R(ctx, fx, fy - 1, 1, 3, col); R(ctx, fx, fy, 1, 1, '#ffe066');
      }
    }
  }
  function drawTree(ctx, x, footY, s, trunk, leaf, leafHi, leafDark) {
    const variant = Math.abs(Math.floor(x / 13)) % 3;
    const key = [s, trunk, leaf, leafHi, leafDark, variant].join('|');
    let sp = BG.tree[key];
    if (!sp) {
      const half = Math.ceil(40 * s) + 6, h = Math.ceil(62 * s) + 10;
      const cv = offCanvas(half * 2, h);
      drawTreeInto(cv.x, half, h - 4, s, trunk, leaf, leafHi, leafDark, variant, false);
      sp = BG.tree[key] = { c: cv.c, ox: half, oy: h - 4 };
    }
    const sway = Math.round(Math.sin(curT * 1.1 + x * 0.02) * 0.9);
    ctx.drawImage(sp.c, Math.round(x) - sp.ox + sway, Math.round(footY) - sp.oy);
  }

  function drawBush(ctx, x, footY, col, dark) {
    const cx = Math.round(x), fy = Math.round(footY);
    const base = hexRgb(col || '#4fb84a'), dk = hexRgb(dark || '#2f8f33');
    const hi = rgbOf(mixRgb(base, [235, 255, 190], 0.55));
    const out = rgbOf(mixRgb(dk, [18, 40, 22], 0.5));
    const cl = [[-9, -4, 8], [2, -7, 9], [10, -3, 7], [-2, -2, 8]];
    ellPx(ctx, cx, fy, 14, 3, 'rgba(16,34,20,0.26)');
    cl.forEach(function (p, i) { leafDisc(ctx, cx + p[0], fy + p[1], p[2] + 1, out, i * 3 + cx, false); });
    cl.forEach(function (p, i) { leafDisc(ctx, cx + p[0], fy + p[1] + 1, p[2], rgbOf(dk), i * 5 + cx + 9, true); });
    cl.forEach(function (p, i) { leafDisc(ctx, cx + p[0] - 1, fy + p[1] - 1, p[2] - 1.5, rgbOf(base), i * 7 + cx + 19, true); });
    cl.forEach(function (p, i) { if (i < 2) leafDisc(ctx, cx + p[0] - 2, fy + p[1] - 3, p[2] - 4, hi, i * 9 + cx + 29, true); });
    // 작은 꽃 2송이
    R(ctx, cx - 5, fy - 9, 2, 2, '#fff2a8'); R(ctx, cx + 7, fy - 6, 2, 2, '#ffb3d0');
  }
  function drawFlower(ctx, x, footY, col) {
    const cx = Math.round(x), fy = Math.round(footY);
    const sway = Math.round(Math.sin(curT * 1.8 + x * 0.07) * 0.8);
    R(ctx, cx + sway, fy - 7, 1, 7, '#3a9a3c');
    R(ctx, cx + sway - 1, fy - 4, 1, 2, '#5cc44a'); R(ctx, cx + sway + 1, fy - 5, 1, 2, '#5cc44a');
    // 꽃잎 4장 + 꽃술
    R(ctx, cx + sway - 1, fy - 10, 3, 1, col); R(ctx, cx + sway, fy - 11, 1, 3, col);
    R(ctx, cx + sway - 2, fy - 9, 1, 1, col); R(ctx, cx + sway + 2, fy - 9, 1, 1, col);
    R(ctx, cx + sway, fy - 9, 1, 1, '#fff2a8');
  }

  /* ============================================================
   * 마을 · 사냥터 소품/장식
   * ============================================================ */
  function drawLampPost(ctx, x, footY, t) {
    const cx = Math.round(x), fy = Math.round(footY);
    ellPx(ctx, cx, fy, 8, 2, 'rgba(16,30,20,0.28)');
    // 나무 기둥
    R(ctx, cx - 3, fy - 54, 6, 54, '#2a1a10'); R(ctx, cx - 2, fy - 53, 2, 53, '#7a4a2a'); R(ctx, cx - 2, fy - 53, 1, 53, '#a06a3c'); R(ctx, cx + 1, fy - 53, 1, 53, '#55301c');
    R(ctx, cx - 5, fy - 6, 10, 6, '#2a1a10'); R(ctx, cx - 4, fy - 5, 8, 4, '#6a4226'); R(ctx, cx - 4, fy - 5, 8, 1, '#9a6a3c');
    // 가로 팔 + 등불 틀
    R(ctx, cx + 2, fy - 56, 12, 3, '#2a1a10'); R(ctx, cx + 3, fy - 55, 10, 1, '#8a5a34');
    R(ctx, cx + 10, fy - 54, 2, 6, '#2a1a10');
    // 랜턴 (따뜻한 불빛 + 맥동 글로우)
    const fl = 0.5 + 0.5 * Math.sin(t * 6 + x);
    ctx.globalAlpha = 0.07 + fl * 0.03; discPx(ctx, cx + 11, fy - 42, 18, '#ffd27a');
    ctx.globalAlpha = 0.12 + fl * 0.05; discPx(ctx, cx + 11, fy - 42, 10, '#ffcc66');
    ctx.globalAlpha = 1;
    R(ctx, cx + 7, fy - 48, 9, 3, '#2a1a10'); R(ctx, cx + 8, fy - 47, 7, 1, '#c9961a');
    R(ctx, cx + 6, fy - 45, 11, 14, '#2a1a10'); R(ctx, cx + 7, fy - 44, 9, 12, '#ffe9a0');
    R(ctx, cx + 8, fy - 43, 7, 10, '#fff6c8'); R(ctx, cx + 10, fy - 42, 3, 6, '#ffffff');
    R(ctx, cx + 8, fy - 44, 1, 12, '#d9a03a'); R(ctx, cx + 14, fy - 44, 1, 12, '#d9a03a');
    R(ctx, cx + 6, fy - 31, 11, 2, '#2a1a10'); R(ctx, cx + 8, fy - 29, 7, 2, '#8a5a34');
  }

  function drawTownDecor(ctx, camX, t, state) {
    const cam = Math.round(camX);
    ctx.save(); ctx.translate(-cam, 0);
    const L0 = cam - 80, L1 = cam + V.W + 80;
    // 배경 나무 (NPC 뒤 레이어 — 살짝 연한 색으로 원근감)  ← NPC x 118·218·336·432·562, 소품 오른쪽 ~+52
    const trees = [[84, 1.28, 0], [172, 1.05, 1], [286, 1.34, 2], [392, 1.02, 0], [500, 1.26, 1], [604, 1.08, 2]];
    trees.forEach(function (tr) {
      if (tr[0] < L0 || tr[0] > L1) return;
      const sw = Math.round(Math.sin(t * 1.1 + tr[0] * 0.02) * 0.9);
      const variant = tr[2], s = tr[1];
      const key = ['townbg', s, variant].join('|');
      let sp = BG.tree[key];
      if (!sp) {
        const half = Math.ceil(40 * s) + 6, h = Math.ceil(62 * s) + 10;
        const cv = offCanvas(half * 2, h);
        drawTreeInto(cv.x, half, h - 4, s, '#8a5c3e', '#62c46a', '#c8f29a', '#3f9a54', variant, true);
        sp = BG.tree[key] = { c: cv.c, ox: half, oy: h - 4 };
      }
      ctx.drawImage(sp.c, tr[0] - sp.ox + sw, GY - sp.oy);
    });
    // 가로등 2개 (마커스–브론 사이, 실비아–스누즈 사이)
    if (296 > L0 && 296 < L1) drawLampPost(ctx, 296, GY, t);
    if (512 > L0 && 512 < L1) drawLampPost(ctx, 512, GY, t);
    // 입구 나무 이정표 (왼쪽 끝 0..23 — 스폰 44 와 겹치지 않음)
    const sx = Math.round(Math.sin(t * 1.5) * 0.6);
    ellPx(ctx, 12, GY, 9, 2, 'rgba(16,30,20,0.25)');
    R(ctx, 9, GY - 26, 6, 26, '#2a1a10'); R(ctx, 10, GY - 25, 3, 24, '#8a5a34'); R(ctx, 10, GY - 25, 1, 24, '#b07a4a'); R(ctx, 12, GY - 25, 1, 24, '#6a4226');
    // 널판 (살짝 기울인 화살표 모양 + 나뭇결 + 못)
    R(ctx, 0, GY - 38, 23, 14, '#2a1a10');
    R(ctx, 1, GY - 37, 21, 12, '#d9a850'); R(ctx, 1, GY - 37, 21, 2, '#ffe08a'); R(ctx, 1, GY - 27, 21, 2, '#b07a32');
    for (let k = 0; k < 3; k++) R(ctx, 4 + k * 5 + sx, GY - 34 + k * 2, 7, 1, '#8a5a24');
    R(ctx, 3, GY - 35, 2, 2, '#5c3b1a'); R(ctx, 19, GY - 35, 2, 2, '#5c3b1a'); R(ctx, 3, GY - 28, 2, 2, '#5c3b1a'); R(ctx, 19, GY - 28, 2, 2, '#5c3b1a');
    // 널판 위 작은 새싹 장식
    R(ctx, 20, GY - 41, 2, 4, '#3a9a3c'); R(ctx, 21, GY - 42, 2, 2, '#8ae66a'); R(ctx, 19, GY - 42, 2, 2, '#5cc44a');
    // 덩굴 (이정표 기둥 감기)
    R(ctx, 8, GY - 24, 1, 8, '#3a9a3c'); R(ctx, 11, GY - 20, 1, 6, '#4fae44'); R(ctx, 7, GY - 22, 2, 2, '#6cce5a'); R(ctx, 12, GY - 16, 2, 2, '#6cce5a');
    // 바닥 꽃 (NPC·소품·나무 줄기 자리 피해서)
    const busy = [44, 118, 218, 336, 432, 562, 296, 512, 84, 172, 286, 392, 500, 604];
    const nearBusy = function (px, r) { return busy.some(function (bx) { return Math.abs(px - bx) <= r; }); };
    const fcols = ['#ff8ab0', '#ffd94a', '#8ab0ff', '#ffffff'];
    let fi = 0;
    for (let x = 26; x < 632; x += 17) {
      if (nearBusy(x, 16)) continue;
      const h = hash2(x * 0.31, 4.4);
      if (h < 0.42) continue;
      drawFlower(ctx, x + (h - 0.5) * 6, GY, fcols[fi++ % 4]);
    }
    // 풀숲 포기 + 작은 버섯
    for (let x = 32; x < 636; x += 23) {
      if (nearBusy(x, 13)) continue;
      const h = hash2(x * 0.53, 8.8);
      if (h < 0.5) continue;
      const gx = Math.round(x), sway = Math.round(Math.sin(t * 1.7 + x * 0.06) * 0.8);
      R(ctx, gx + sway, GY - 6, 1, 6, '#3a9a3c'); R(ctx, gx + 1 + sway, GY - 4, 1, 4, '#4fae44'); R(ctx, gx - 2 + sway, GY - 5, 1, 5, '#4fae44');
      R(ctx, gx + 2 + sway, GY - 7, 1, 3, '#8ae66a'); R(ctx, gx - 1 + sway, GY - 6, 1, 2, '#8ae66a'); R(ctx, gx - 3 + sway, GY - 3, 1, 3, '#2f8a3c');
      if (h > 0.82) { R(ctx, gx + 5, GY - 3, 4, 1, '#e2503c'); R(ctx, gx + 5, GY - 5, 4, 2, '#ff7a5a'); R(ctx, gx + 6, GY - 5, 1, 1, '#fff2d0'); R(ctx, gx + 6, GY - 2, 2, 2, '#f4ead0'); }
    }
    // 나비 2마리 (꽃 주변을 천천히 날아다닌다)
    for (let i = 0; i < 3; i++) {
      const bx0 = 120 + i * 190;
      const bx = bx0 + Math.sin(t * 0.7 + i * 2.1) * 30 + Math.sin(t * 1.9 + i) * 6;
      const by = GY - 22 - (i % 2) * 8 + Math.cos(t * 0.9 + i * 1.3) * 8 + Math.sin(t * 3.1 + i) * 2;
      if (bx < L0 || bx > L1) continue;
      const flap = Math.floor(t * 10 + i) % 2;
      const c1 = i === 0 ? '#fff2a8' : (i === 1 ? '#ffb3d0' : '#b8e6ff');
      R(ctx, bx, by, 1, 2, '#3a2a1e');
      if (flap) { R(ctx, bx - 3, by - 2, 3, 3, c1); R(ctx, bx + 1, by - 2, 3, 3, c1); R(ctx, bx - 2, by - 1, 1, 1, '#ffffff'); }
      else { R(ctx, bx - 2, by - 3, 2, 3, c1); R(ctx, bx + 1, by - 3, 2, 3, c1); }
    }
    // 포탈 옆 반짝임
    const gl = Math.floor(t * 4) % 2;
    R(ctx, 600, GY - 24, 3, 3, gl ? '#fff2a8' : '#ffd23f'); R(ctx, 604, GY - 13, 2, 2, gl ? '#ffd23f' : '#fff2a8');
    ctx.restore();
  }

  function drawFieldDecor(ctx, mapId, camX, t, state) {
    const cam = Math.round(camX);
    ctx.save(); ctx.translate(-cam, 0);
    const L0 = cam - 90, L1 = cam + V.W + 90;
    if (mapId === 'meadow') {
      const trees = [70, 330, 500, 690, 880, 1060, 1140];
      trees.forEach(function (tx, i) {
        if (tx < L0 || tx > L1) return;
        drawTree(ctx, tx, GY, i % 2 ? 1.45 : 1.12, '#6b4226', '#58c257', '#b9f28f', '#349446');
      });
      [140, 640, 1020].forEach(function (bx) { if (bx > L0 && bx < L1) drawBush(ctx, bx, GY, '#4fb84a', '#2f8f33'); });
      for (let i = 0; i < 22; i++) { const fx = i * 55; if (fx > L0 && fx < L1 && i % 2 === 0) drawFlower(ctx, fx, GY, ['#ff8ab0', '#ffd94a', '#ffffff'][i % 3]); }
      // 흩날리는 잎
      for (let i = 0; i < 5; i++) {
        const ph = (t * 0.07 + hash2(i, 31)) % 1;
        const sx = cam + ((hash2(i, 32) * 480 + ph * 140) % 560) - 40;
        const sy = 70 + hash2(i, 33) * 110 + Math.sin(t * 1.8 + i) * 8 + ph * 30;
        if (sy > GY - 6) continue;
        const col = i % 2 ? '#9ae87a' : '#c8f28a';
        R(ctx, sx, sy, 2, 1, col); R(ctx, sx + (Math.floor(t * 4 + i) % 2 ? 1 : -1), sy + 1, 1, 1, col);
      }
    } else if (mapId === 'swamp') {
      const trees = [60, 300, 470, 700, 880, 1080];
      trees.forEach(function (tx, i) {
        if (tx < L0 || tx > L1) return;
        drawTree(ctx, tx, GY, i % 2 ? 1.35 : 1.15, '#4a4030', '#3f7a66', '#8ac2a0', '#2a5a4a');
        // 축축한 덩굴 이끼
        for (let k = 0; k < 4; k++) {
          const vx = tx - 26 + k * 15 + Math.round(Math.sin(t * 1.1 + k + i) * 1.2);
          const len = 16 + Math.floor(hash2(i, k + 40) * 18);
          for (let yy = 0; yy < len; yy++) R(ctx, vx + Math.round(Math.sin(yy * 0.3 + i + k) * 1.2), GY - 62 + yy, 1, 1, yy % 4 === 0 ? '#7ab89a' : '#3f7a66');
        }
      });
      // 갈대 · 부들
      for (let i = 0; i < 40; i++) {
        const rx = i * 31 + (i % 3) * 5;
        if (rx < L0 || rx > L1) continue;
        const h = 12 + Math.floor(hash2(i, 71) * 16);
        const sway = Math.round(Math.sin(t * 1.4 + i) * 1);
        R(ctx, rx + sway, GY - h, 1, h, '#3f6e4c'); R(ctx, rx + 1, GY - h + 4, 1, h - 4, '#5a8a5a');
        if (i % 3 === 0) { R(ctx, rx + sway - 1, GY - h - 4, 3, 5, '#5a3a26'); R(ctx, rx + sway, GY - h - 4, 1, 4, '#8a5a3a'); }
      }
      // 이끼 낀 바위
      [240, 620].forEach(function (rx) {
        if (rx < L0 || rx > L1) return;
        ellPx(ctx, rx, GY, 14, 3, 'rgba(10,24,18,0.35)');
        ellPx(ctx, rx, GY - 5, 11, 8, '#2a3a34'); ellPx(ctx, rx - 1, GY - 7, 8, 5, '#456052'); R(ctx, rx - 6, GY - 11, 4, 2, '#6a8a70');
        R(ctx, rx - 2, GY - 12, 5, 2, '#4f8a5a'); R(ctx, rx + 1, GY - 13, 2, 1, '#8ac27a');
      });
    } else if (mapId === 'nest') {
      [80, 300, 610, 980, 1120].forEach(function (rx, i) {
        if (rx < L0 || rx > L1) return;
        // 화산암 바위 (뾰족한 다각형 + 용암 빛 반사)
        ellPx(ctx, rx, GY, 22, 4, 'rgba(10,4,6,0.4)');
        for (let yy = 0; yy < 44; yy++) {
          const k = yy / 44;
          const hw = Math.round(12 + k * 12 - Math.sin(k * 3.1) * 4);
          const y = GY - 44 + yy;
          const c = k < 0.14 ? '#8a3c2c' : (k < 0.3 ? '#5a2422' : (k < 0.75 ? '#3e161c' : '#2a0e14'));
          R(ctx, rx - hw, y, hw * 2, 1, c);
          if (k < 0.3) R(ctx, rx + Math.round(hw * 0.3), y, Math.round(hw * 0.6), 1, '#a84a30');
        }
        R(ctx, rx - 10, GY - 32, 2, 14, '#221018'); R(ctx, rx + 4, GY - 22, 2, 12, '#221018');
        // 위쪽 뾰족 봉우리
        R(ctx, rx - 3, GY - 50, 6, 8, '#3e161c'); R(ctx, rx - 1, GY - 53, 2, 4, '#6e2a26');
        const fl = 0.5 + 0.5 * Math.sin(t * 5 + i * 2);
        ctx.globalAlpha = 0.25 + fl * 0.25; R(ctx, rx - 4, GY - 44, 5, 3, '#ff7a2e'); ctx.globalAlpha = 1;
        if (i % 2 === 0) { R(ctx, rx + 2, GY - 46, 3, 2, '#ffb04a'); R(ctx, rx + 3, GY - 47, 1, 1, '#fff2a8'); }
      });
      // 용암 웅덩이 (맥동하는 빛)
      [200, 470, 760, 1040].forEach(function (lx, i) {
        if (lx < L0 || lx > L1) return;
        ellPx(ctx, lx, GY + 2, 16, 3, '#7a2418');
        ellPx(ctx, lx, GY + 2, 12, 2, '#ff6a26');
        ellPx(ctx, lx - 1, GY + 1, 6, 1, '#ffd45a');
        const bub = (t * 1.6 + i * 0.7) % 1;
        if (bub < 0.5) { R(ctx, lx + Math.sin(i * 3) * 5, GY + 1 - (bub > 0.25 ? 3 : 1), 3, 3, '#ffb03a'); R(ctx, lx + Math.sin(i * 3) * 5 + 1, GY - 1, 1, 1, '#fff2a8'); }
        ctx.globalAlpha = 0.10 + 0.06 * Math.sin(t * 2.4 + i); discPx(ctx, lx, GY, 20, '#ff8a3a'); ctx.globalAlpha = 1;
      });
    } else if (mapId === 'boss') {
      // 봉인된 길 (기존 위치·판정 그대로 — 돌문 외형만 고대 신전풍으로)
      const gx = 628;
      if (gx > L0 && gx < L1) {
        if (!state.flags.pathOpen) {
          // 돌 기둥문 + 사슬 + 보랏빛 룬 봉인
          R(ctx, gx - 24, 78, 48, GY - 78, '#0e0919');
          R(ctx, gx - 22, 80, 44, GY - 80, '#33264e');
          R(ctx, gx - 22, 80, 44, 4, '#5c4a86'); R(ctx, gx - 22, 80, 4, GY - 80, '#4a3a72'); R(ctx, gx + 18, 80, 4, GY - 80, '#241a3e');
          for (let i = 0; i < 5; i++) { R(ctx, gx - 22, 98 + i * 22, 44, 2, '#1a1229'); R(ctx, gx - 9 + (i % 2) * 12, 90 + i * 22, 2, 12, '#1a1229'); }
          // 룬 원 + 자물쇠 문양
          discPx(ctx, gx, 146, 13, '#1c1330'); discPx(ctx, gx, 146, 11, '#2a1d48');
          for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + t * 0.4; R(ctx, gx + Math.cos(a) * 9, 146 + Math.sin(a) * 9, 2, 2, k % 2 ? '#8f7ee8' : '#b9a6ff'); }
          R(ctx, gx - 4, 141, 8, 9, '#b9a6ff'); R(ctx, gx - 2, 139, 4, 3, '#b9a6ff'); R(ctx, gx - 1, 144, 2, 3, '#2a1d48');
          // 사슬 (위에서 내려와 감긴)
          for (let yy = 84; yy < 134; yy += 5) { R(ctx, gx - 16, yy, 3, 3, '#5a4a86'); R(ctx, gx + 13, yy, 3, 3, '#5a4a86'); }
          R(ctx, gx - 14, 168, 28, 4, '#4a3a70'); R(ctx, gx - 14, 168, 28, 1, '#8a78b8');
        } else {
          R(ctx, gx - 24, 78, 48, GY - 78, '#0e0919');
          R(ctx, gx - 22, 80, 44, GY - 80, '#120d22');
          for (let i = 0; i < 10; i++) {
            const pr = (t * 0.6 + i / 10) % 1;
            ctx.globalAlpha = 0.5 + pr * 0.4;
            R(ctx, gx - 16 + (i % 5) * 8, GY - 10 - pr * (GY - 110), 3, 3, i % 2 ? '#9a8cff' : '#6c5cb8');
            ctx.globalAlpha = 1;
          }
          R(ctx, gx - 14, 96, 28, GY - 116, '#3a2a6a'); R(ctx, gx - 10, 92, 20, GY - 112, '#5a4a9a'); R(ctx, gx - 5, 106, 10, GY - 126, '#9a8cff');
          R(ctx, gx - 5, 106, 3, GY - 126, '#c8b8ff');
        }
      }
    }
    ctx.restore();
  }

  function drawSignPost(ctx, x, footY, col) {
    R(ctx, x - 3, footY - 26, 6, 26, '#2a1a10'); R(ctx, x - 2, footY - 25, 3, 25, col); R(ctx, x - 2, footY - 25, 1, 25, '#c9961a');
    R(ctx, x - 9, footY - 34, 18, 11, '#2a1a10'); R(ctx, x - 8, footY - 33, 16, 9, '#c9961a'); R(ctx, x - 8, footY - 33, 16, 1, '#ffe08a');
    R(ctx, x - 5, footY - 30, 10, 1, '#5c3b1a'); R(ctx, x - 5, footY - 27, 7, 1, '#5c3b1a');
  }

  /* ============================================================
   * 포탈 — 룬이 새겨진 마나 석조 아치 + 소용돌이 에너지 코어 (32×80)
   *  · 왼쪽 포탈은 x=0..31, 오른쪽 포탈은 mapW-32..mapW-1 (기존 좌표 동일)
   *  · 박스 좌표 bx(a, b, w, h, c): a=왼쪽(0..32) · b=위(0..80, 바닥은 GY)
   * ============================================================ */
  const PORTAL = WS.portal;
  function drawPortal(ctx, px0, t, isL) {
    const PW = PORTAL.w, PH = PORTAL.h;
    const bx = function (a, b, w, h, c) { R(ctx, px0 + a, GY - PH + b, w, h, c); };
    const OLp = '#1a1228';
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);
    // 0) 바깥 보랏빛 후광 (반투명 픽셀 원)
    ctx.globalAlpha = 0.05 + pulse * 0.03; discPx(ctx, px0 + 16, GY - 34, 36, '#b9a6ff');
    ctx.globalAlpha = 0.08 + pulse * 0.04; discPx(ctx, px0 + 16, GY - 34, 24, '#a48cff');
    ctx.globalAlpha = 1;
    // 1) 개구부 (기둥 사이 + 아치 아래) — 깊은 보랏빛 심연
    for (let yy = 8; yy < PH; yy++) {
      const k = (yy - 8) / (PH - 8);
      const c = mixRgb([58, 40, 128], [16, 10, 38], k);
      bx(7, yy, 18, 1, rgbOf(c));
    }
    // 아치 안쪽 곡선 개구부
    for (let yy = 2; yy < 22; yy++) {
      const dyI = (22 - yy) / 13.5;
      if (dyI > 1) continue;
      const iw = Math.round(8.5 * Math.sqrt(1 - dyI * dyI));
      if (iw > 0) bx(Math.round(16 - iw), yy, iw * 2, 1, rgbOf(mixRgb([52, 34, 116], [22, 14, 52], yy / 22)));
    }
    // 2) 소용돌이치는 에너지 코어 — 3개의 나선 팔 + 밝은 심장
    const cx = px0 + 16, cy = GY - PH + 42;
    for (let arm = 0; arm < 3; arm++) {
      for (let s = 0; s < 26; s++) {
        const rr = 1.5 + s * 0.36;
        const ang = s * 0.34 + t * 2.2 + arm * (Math.PI * 2 / 3);
        const px = Math.round(cx + Math.cos(ang) * rr * 0.62);
        const py = Math.round(cy + Math.sin(ang) * rr * 1.12);
        if (py < GY - PH + 14 || py > GY - 4) continue;
        const k = s / 25;
        const col = k < 0.3 ? '#ffffff' : (k < 0.55 ? '#c8f2ff' : (k < 0.8 ? '#a48cff' : '#7a5ce0'));
        bx(px - px0 - (k > 0.45 ? 0 : 0), py - (GY - PH), k < 0.5 ? 2 : 3, k < 0.5 ? 2 : 3, col);
      }
    }
    // 가운데 심장 빛 (맥동)
    const hr = 3 + Math.round(pulse * 1.5);
    discPx(ctx, cx, cy, hr + 3, 'rgba(200,242,255,0.35)');
    discPx(ctx, cx, cy, hr, '#e8fbff');
    R(ctx, cx - 1, cy - 1, 2, 2, '#ffffff');
    // 떠오르는 빛 알갱이 + 별빛
    for (let i = 0; i < 9; i++) {
      const ph = (t * (0.34 + (i % 3) * 0.08) + i * 0.37) % 1;
      const yy = GY - 6 - ph * 52;
      const xx = px0 + 10 + ((i * 5 + Math.floor(t * 3)) % 12);
      if (yy < GY - PH + 22) continue;
      ctx.globalAlpha = 0.35 + 0.65 * Math.sin(ph * Math.PI);
      bx(xx - px0, yy - (GY - PH), i % 3 === 0 ? 3 : 2, 3, i % 4 === 0 ? '#ffffff' : (i % 4 === 1 ? '#c8f2ff' : (i % 4 === 2 ? '#b9a6ff' : '#8a7ae0')));
      ctx.globalAlpha = 1;
    }
    for (let i = 0; i < 4; i++) {
      const tw = Math.floor(t * 3 + i * 1.7) % 4;
      if (tw !== 0) continue;
      const sx = px0 + 9 + ((i * 5 + 3) % 14), sy = GY - PH + 24 + ((i * 13) % 40);
      bx(sx - px0, sy - (GY - PH), 1, 3, '#ffffff'); bx(sx - px0 - 1, sy - (GY - PH) + 1, 3, 1, '#ffffff');
    }
    // 3) 석조 아치 — 반타원 링 (바깥 rx 15.5 · ry 19.5 / 안쪽 rx 8.5 · ry 13.5 · 중심 (16, 22))
    for (let y = 0; y <= 22; y++) {
      const dyO = (22 - y) / 19.5;
      const ow = dyO > 1 ? 0 : Math.round(15.5 * Math.sqrt(1 - dyO * dyO));
      if (y >= 2) bx(16 - ow, y, ow * 2, 1, OLp);
      const dyI = (22 - y) / 13.5;
      if (dyI <= 1) {
        const iw = Math.round(8.5 * Math.sqrt(1 - dyI * dyI));
        const lw = ow - iw;
        if (lw > 1 && y >= 2) {
          // 왼쪽(빛 받는 면) → 오른쪽(그늘) 돌 질감
          bx(16 - ow + 1, y, lw - 1, 1, '#7c6aa8');
          bx(16 - ow + 1, y, Math.max(1, Math.round((lw - 1) * 0.4)), 1, '#b0a0dc');
          bx(16 + iw + 1, y, lw - 1, 1, '#5a4a86');
          if (y % 5 === 0) bx(16 - ow + 1, y, lw - 1, 1, '#4a3c74');
          if (y % 5 === 0) bx(16 + iw + 1, y, lw - 1, 1, '#3e3264');
        }
      } else if (y >= 2) {
        bx(16 - ow + 1, y, ow * 2 - 2, 1, '#7c6aa8');
        bx(16 - ow + 1, y, Math.max(1, ow - 2), 1, '#b0a0dc');
        bx(16 + 1, y, ow - 2, 1, '#6a5a98');
      }
      if (y === 2 && ow > 0) bx(16 - ow, 2, ow * 2, 1, OLp);
    }
    // 아치 룬 문자 (맥동하는 청록 빛)
    [[-11, 8], [9, 8], [-13, 14], [11, 14], [-6, 4], [4, 4]].forEach(function (p, i) {
      const on = (Math.floor(t * 2.5 + i) % 2) === 0;
      bx(16 + p[0], p[1], 2, 1, on ? '#8fe8ff' : '#4a86a8');
      bx(16 + p[0], p[1] + 1, 1, 2, on ? '#c8f6ff' : '#3a6c88');
    });
    // 아치 꼭대기 보석 (다이아몬드 — 반짝임)
    bx(15, 0, 2, 1, '#c8b8ff'); bx(14, 1, 4, 1, '#e8dcff'); bx(13, 2, 6, 3, '#b9a6ff'); bx(14, 5, 4, 2, '#8a7ae0'); bx(15, 2, 2, 2, '#ffffff');
    const gl = Math.floor(t * 4) % 3;
    if (gl === 0) { bx(12, 1, 1, 3, '#ffffff'); bx(17, 2, 1, 1, '#ffffff'); }
    // 4) 좌우 기둥 (a=0..7 · 24..31, b=24..80)
    for (let side = 0; side < 2; side++) {
      const ox = side === 0 ? 0 : 24;
      bx(ox, 24, 8, 56, OLp);
      bx(ox + 1, 25, 6, 54, side === 0 ? '#7c6aa8' : '#6a5a98');
      bx(ox + 1, 25, 2, 54, side === 0 ? '#b0a0dc' : '#8a7ab8');
      bx(ox + 5, 25, 2, 54, '#4e4080');
      // 돌 이음줄
      [38, 52, 66].forEach(function (yy) { bx(ox + 1, yy, 6, 1, '#4a3c74'); bx(ox + 1, yy + 1, 6, 1, 'rgba(200,184,255,0.14)'); });
      // 기둥 룬
      bx(ox + 3, 44, 2, 4, pulse > 0.5 ? '#8fe8ff' : '#5a9ab8');
      bx(ox + 3, 60, 2, 1, pulse > 0.5 ? '#5a9ab8' : '#8fe8ff');
      // 상단 캡 + 하단 받침
      bx(ox, 20, 8, 6, OLp); bx(ox + 1, 21, 6, 4, '#9a88cc'); bx(ox + 1, 21, 6, 1, '#d0c0f4'); bx(ox + 9, 25, 1, 1, OLp);
      bx(ox, 74, 8, 6, OLp); bx(ox + 1, 75, 6, 4, '#9a88cc'); bx(ox + 1, 75, 2, 4, '#c0b0e8');
    }
    // 5) 바닥 계단 (받침 돌)
    bx(0, 78, 32, 2, OLp);
    bx(1, 78, 30, 1, '#8a78b8'); bx(1, 79, 30, 1, '#4e4080');
    // 6) 아치 위쪽에서 떠오르는 별가루
    for (let i = 0; i < 3; i++) {
      const yy = GY - PH - ((t * 12 + i * 9) % 22);
      const xx = px0 + (isL ? 26 : 4) + (i % 2) * 3;
      ctx.globalAlpha = 0.8; R(ctx, xx, yy, 2, 2, i % 2 ? '#fff2a8' : '#c8b8ff'); ctx.globalAlpha = 1;
    }
  }
  function drawPortalGlow(ctx, mapId, camX, t, mapW) {
    const pt = (global.SL.World.MAP_DATA[mapId].portals || []);
    pt.forEach(function (p) {
      const isL = p.side === 'left';
      const px0 = Math.round(isL ? 0 - camX : mapW - PORTAL.w - camX);
      if (px0 < -PORTAL.w - 12 || px0 > V.W + 12) return;
      drawPortal(ctx, px0, t, isL);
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












  /* ============================================================
   * 2027-01-01 라운드 17 — 메이플풍 3/4 SD 손그림 정픽셀 스프라이트 (R17)
   *  · 68×64 프레임 · 기준점 (34,61)=발밑 마지막 행 · 1px 정픽셀 (확대·보정 없음)
   *  · Python 픽셀 스튜디오(tools/r17)에서 손그림 ASCII 파츠 + 둥근 캡슐 팔·다리 + 각도별 몽둥이를
   *    합성해 프레임 레이어로 굽고, 여기서는 굽힌 레이어를 그대로 블릿한다 (런타임 도형 그리기 없음)
   *  · 레이어 id: 0 wback(뒤 무기) 1 base(몸+머리+앞팔) 2 ahead(안전모) 3 abody(안전조끼)
   *                4 alegs(청바지) 5 afeet(운동화) 6 wfront(앞 무기) 7 grip(무기 위 손가락)
   *  · 보호구 4종은 같은 프레임 좌표에 맞춰 구워져 있어 켜고 끄기만 하면 정합이 보장된다
   *  · 무기 레이어는 각 프레임의 손 피벗(hx,hy)·각도(ang)·길이(len) 메타를 함께 갖는다
   *  · 좌우 반전은 기준점 34열 거울 대칭 (flip<0 → 화면 x = sx + 34 − px)
   * ============================================================ */
  const R17 = {"W":88,"H":80,"AX":42,"AY":73,"pal":{"player":{"#":"#3d5c8c","1":"#4a2c16","2":"#6b4423","3":"#8a5a2f","4":"#a9743f","5":"#c9905a","6":"#e8b877","7":"#eef1ee","8":"#b03a34","9":"#d9534a","@":"#b39a86","A":"#7398cc","B":"#f4a18c","C":"#46618e","E":"#1c1113","F":"#f2f0e8","G":"#f0bc7c","H":"#6a4126","I":"#553121","J":"#b07a48","K":"#6a4326","L":"#ffe2c0","M":"#8f3a30","N":"#c9661a","O":"#2a160c","P":"#eef4fa","Q":"#33496f","R":"#fff6cc","S":"#f5cba0","T":"#fafaf6","V":"#f08a2c","W":"#ffffff","X":"#2a180d","Y":"#f4c63c","Z":"#e2b132","a":"#4f76aa","b":"#e4826e","c":"#5c7fb0","d":"#4c2d18","e":"#ffe066","f":"#ffffff","g":"#c9c7bd","h":"#8a5932","i":"#8a5330","k":"#8c5c35","m":"#d67064","o":"#7a4828","r":"#5a3320","s":"#e0ac82","t":"#c08a62","u":"#dde1e0","v":"#ffb45a","x":"#452a16","y":"#ffe27a","z":"#b98a1e"},"weapon":{"#":"#1e2a44","7":"#a7abb4","@":"#6f7480","A":"#2f3f66","B":"#f4a18c","E":"#1c1113","G":"#e8b47a","H":"#6a4327","I":"#553121","J":"#b07c4a","K":"#5a3a22","L":"#ffe2c0","M":"#8f3a30","N":"#8e929c","O":"#2a160c","R":"#ffd75e","S":"#f5cba0","T":"#b9bcc4","V":"#d9dce3","W":"#ffffff","X":"#2a180d","a":"#44577f","b":"#e4826e","d":"#4a2c18","e":"#e0a83a","h":"#8a5c34","i":"#8a5330","k":"#7a5230","m":"#d67064","o":"#7a4828","p":"#263356","r":"#5a3320","s":"#e0ac82","t":"#c08a62","u":"#9397a1","x":"#3a2414"},"smith":{"#":"#3a2716","@":"#5d5530","A":"#7a5230","B":"#f4a18c","C":"#8f96a4","D":"#1f140b","E":"#1c1113","G":"#a87848","H":"#3f2a1a","I":"#553121","J":"#7a5232","K":"#4a3018","L":"#ffe2c0","M":"#8f3a30","O":"#2a160c","Q":"#6a7080","S":"#f5cba0","T":"#8d8041","V":"#7a5230","W":"#ffffff","X":"#24160a","a":"#5c3c22","b":"#e4826e","c":"#c8ced8","d":"#2c1c10","h":"#573a24","i":"#8a5330","m":"#d67064","o":"#7a4828","p":"#4a3018","r":"#5a3320","s":"#e0ac82","t":"#c08a62","x":"#33200f"},"loot":{"#":"#33241a","7":"#e2d7ac","@":"#a8916a","A":"#5a4030","B":"#f4a18c","D":"#3a2516","E":"#1c1113","G":"#e0b47a","H":"#6e4a2e","I":"#553121","J":"#b08656","K":"#4a3220","L":"#ffe2c0","M":"#8f3a30","N":"#a4591e","O":"#2a160c","R":"#ffe08a","S":"#f5cba0","T":"#f0e6bf","V":"#c8742e","W":"#ffffff","X":"#22160a","a":"#3f2c20","b":"#e4826e","d":"#4e3320","e":"#e0b040","h":"#8a623e","i":"#8a5330","m":"#d67064","o":"#7a4828","p":"#33241a","r":"#5a3320","s":"#e0ac82","t":"#c08a62","u":"#cfc49a","x":"#33220f"},"potion":{"5":"#d8f0f8","6":"#3956b0","7":"#e6dcbb","@":"#a89a70","B":"#f4a18c","E":"#1c1113","G":"#e0b47a","H":"#6e4a2e","I":"#553121","J":"#b08656","K":"#5a3a22","L":"#ffe2c0","M":"#8f3a30","N":"#6e6330","O":"#2a160c","Q":"#283f80","R":"#7fc24a","S":"#f5cba0","T":"#f4ecd0","V":"#8d8041","W":"#ffffff","X":"#2a180d","b":"#e4826e","c":"#6c8ce0","d":"#4e3320","e":"#5aa03a","f":"#ffffff","h":"#8a623e","i":"#8a5330","k":"#7a5230","l":"#6c8ce0","m":"#d67064","n":"#544b24","o":"#7a4828","r":"#5a3320","s":"#e0ac82","t":"#c08a62","u":"#d8cfa8","x":"#3a2414"},"snooze":{"5":"#eef1f6","6":"#c4ccd8","8":"#a9e4ff","9":"#5a8fd0","C":"#7fd0f0","E":"#1c1113","H":"#4b6b94","J":"#7fa0c8","L":"#ffe2c0","N":"#5aa8d0","O":"#2a160c","S":"#f5cba0","T":"#4b6b94","U":"#283a56","V":"#8fd3f4","a":"#221c3a","b":"#e4826e","c":"#b8e8ff","d":"#354c6e","f":"#ffffff","h":"#5f80ac","l":"#9aa4b4","o":"#7a4828","r":"#5a3320","s":"#e0ac82","t":"#c08a62","u":"#354c6e"},"guard":{"7":"#71869d","@":"#54687f","B":"#f4a18c","D":"#1e222a","E":"#1c1113","H":"#3a3f4a","I":"#553121","J":"#6a7284","K":"#2a2a34","L":"#ffe2c0","M":"#8f3a30","N":"#6f84a0","O":"#2a160c","S":"#f5cba0","T":"#7f93aa","U":"#47597a","V":"#a8bcd2","W":"#ffffff","X":"#14141a","a":"#1f2a40","b":"#e4826e","i":"#8a5330","m":"#d67064","n":"#4f637e","o":"#7a4828","r":"#5a3320","s":"#e0ac82","t":"#c08a62","u":"#5f7390","x":"#1c1c24"}},"frames":{"idle0":{"p":"player","L":[[1,27,25,"............OOOOO............\n.........OOOHHHHHOOOO........\n.......OOHHHHHHHHHHHHOO......\n.....OOHHHHHHHHHHHHHHHdO.....\n....OHHHHHhJJGGGGJJhHdddO....\n...OHHHHhJGGJJJJJJGGJhHddO...\n...OHHHhJJJHHHHHHHHJJJhHddO..\n..OHHHhhhHHHHHHHHHHHhhhHHddO.\n.OHHHHHhHHHHHHHHHHHHHhHHHdddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\nOHHHHHHHHHOOHHHHHHHHHHHHHHHHO\nOHHHHHHHHOssOHHHHHOOHHHHHHOO.\nOHHHHHHHOSLLSOHHHOssOHHHHO...\n.OHHHHHOrrrrrSOHOsrrrOHOO....\n.OHHHHOsLLEEELSOSLLEEEOsso...\n.OHHHHOLLEWWEELSLLEWWEsSso...\n.OHHHHOLLEWWIILLLLEWWISSso...\n..OHHHOLLEEIIILLLLEEIISSso...\n..OHHHOLLLEiEELLLLLEiESSso...\n..OHHHOLLLLiLLLLLLtLiSSSso...\n...OHHHObBBbLLLLLLLSbBBbo....\n...OHHHOLLLLLLLmMMmSSSso.....\n....OHHHOLLLLLLLLLSSSSso.....\n.....OHHOooSSSSSSSSSsoo......\n......OOo.oooSSSSSsoooo......\n.......osoSSTTTSSSTT7oso.....\n......oLSso7TTTTTTTToLSso....\n.....oLSSSsoTTTTTTTosSSSso...\n.....oLSSso7TTTTTTTToLSSso...\n....oLSSSso7TTTTTTTTosSSSso..\n....oLSSsou7TTTTTTTT7oLSSso..\n...osSSSsou7TTTTTTTT7oLSSSso.\n....oLSSsou7TTTTTTTT7oLSSSso.\n....oLSSSso7TTTTTTTT7oLSSSso.\n....oLSSSso7TTTTTTTT7oLSSSso.\n....osSSSso7777777777osSSSso.\n.....osssouuuuuuuuuuuuossso..\n......oooAaPAaPAaPAaPAaooo...\n.......#AAaPAaPAaPAaPAa#.....\n.......#AAAAAAAAAAAAAAa#.....\n........#AAAAA#AAAAAAA#......\n........oLSSSso.osSSSso......\n........oKKKKoo.oKKKKoo......\n.......oKkkkKKooKkkkKKo......\n......oKkkKKKxKokkKKKxKo.....\n......oKKKKKKxxoKKKKKxxo.....\n......oXXXXXXXXoXXXXXXXo.....\n.......oooooooooooooooo......"],[2,26,25,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,48,"......oSSSo.....\n.....oSSSSSo....\n..oSSVVSSSVVSo..\n.oSSVVVSSSVVvSo.\n.oNvVVVRRVVVvNo.\n.oNvVVVRRVVVvNo.\noeeRRRRRRRRRReeo\noeeRRRRRRRRRReeo\noNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo\n.ovvvvvvvvvvvvo.\n.oNNNNNNNNNNNNo."],[4,34,59,".oCCCCCCCCCCCCCo.\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCCCCCCCCCCCCCQo\n.oCCCCCoCCCCCCCo.\n.ocCCCQo.ocCCCQo.\n.ocCCCQo.ocCCCQo.\n.oQCCCQo.oQCCCQo.\n..oQQQo...oQQQo..\n...ooo.....ooo..."],[5,33,68,"..oFFFFo..oFFFFo..\n.oFfffFFooFfffFFo.\noFffFFF9FoffFFF9Fo\noFFFFFF88oFFFFF88o\noggggggggogggggggo\n.oooooooooooooooo."],[6,49,34,"...............OO....\n..............O55OO..\n.............O55553O.\n.............O555332O\n............O5555321O\n............O5453321O\n...........O5433321O.\n...........O543321O..\n..........O543321O...\n..........O53332O....\n.........O243321O....\n.........O22321O.....\n........O52231O......\n........O4332O.......\n.......O53321O.......\n.......O2331O........\n......O53OOO.........\n.....O2432O..........\n.....O2OO1O..........\n....O2OOOO...........\n....O211O............\n...O221O.............\n...O211O.............\n..O211O..............\n.O221O...............\n.O21O................\nO221O................\nO21O.................\n.OO.................."],[7,49,57,"LSSSs\nLSSSs\nLSSSs\nLSSSs\nsSSSs\n.sss."]],"hx":[51,60],"ang":-1.0,"len":27,"glow":0},"idle1":{"p":"player","L":[[1,27,24,"............OOOOO............\n.........OOOHHHHHOOOO........\n.......OOHHHHHHHHHHHHOO......\n.....OOHHHHHHHHHHHHHHHdO.....\n....OHHHHHhJJGGGGJJhHdddO....\n...OHHHHhJGGJJJJJJGGJhHddO...\n...OHHHhJJJHHHHHHHHJJJhHddO..\n..OHHHhhhHHHHHHHHHHHhhhHHddO.\n.OHHHHHhHHHHHHHHHHHHHhHHHdddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\nOHHHHHHHHHOOHHHHHHHHHHHHHHHHO\nOHHHHHHHHOssOHHHHHOOHHHHHHOO.\nOHHHHHHHOSLLSOHHHOssOHHHHO...\n.OHHHHHOrrrrrSOHOsrrrOHOO....\n.OHHHHOsLLEEELSOSLLEEEOsso...\n.OHHHHOLLEWWEELSLLEWWEsSso...\n.OHHHHOLLEWWIILLLLEWWISSso...\n..OHHHOLLEEIIILLLLEEIISSso...\n..OHHHOLLLEiEELLLLLEiESSso...\n..OHHHOLLLLiLLLLLLtLiSSSso...\n...OHHHObBBbLLLLLLLSbBBbo....\n...OHHHOLLLLLLLmMMmSSSso.....\n....OHHHOLLLLLLLLLSSSSso.....\n.....OHHOooSSSSSSSSSsoo......\n......OOo.oooSSSSSsoooo......\n.......osoSSTTTSSSTT7oso.....\n......oLSso7TTTTTTTToLSso....\n.....oLSSSsoTTTTTTTosSSSso...\n.....oLSSso7TTTTTTTToLSSso...\n....oLSSSso7TTTTTTTTosSSSso..\n....oLSSsou7TTTTTTTT7oLSSso..\n...osSSSsou7TTTTTTTT7oLSSSso.\n....oLSSsou7TTTTTTTT7oLSSSso.\n....oLSSSso7TTTTTTTT7oLSSSso.\n....oLSSSso7TTTTTTTT7oLSSSso.\n....osSSSso7777777777osSSSso.\n.....osssouuuuuuuuuuuuossso..\n......oooAaPAaPAaPAaPAaooo...\n.......#AAaPAaPAaPAaPAa#.....\n.......#AAAAAAAAAAAAAAa#.....\n........#AAAAA#AAAAAAA#......\n........oLSSSso.osSSSso......\n........oLSSSso.osSSSso......\n........oKKKKoo.oKKKKoo......\n.......oKkkkKKooKkkkKKo......\n......oKkkKKKxKokkKKKxKo.....\n......oKKKKKKxxoKKKKKxxo.....\n......oXXXXXXXXoXXXXXXXo.....\n.......oooooooooooooooo......"],[2,26,24,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,47,"......oSSSo.....\n.....oSSSSSo....\n..oSSVVSSSVVSo..\n.oSSVVVSSSVVvSo.\n.oNvVVVRRVVVvNo.\n.oNvVVVRRVVVvNo.\noeeRRRRRRRRRReeo\noeeRRRRRRRRRReeo\noNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo\n.ovvvvvvvvvvvvo.\n.oNNNNNNNNNNNNo."],[4,34,58,".oCCCCCCCCCCCCCo.\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCCCCCCCCCCCCCQo\n.oCCCCCoCCCCCCCo.\n.ocCCCQo.ocCCCQo.\n.ocCCCQo.ocCCCQo.\n.ocCCCQo.ocCCCQo.\n.oQCCCQo.oQCCCQo.\n..oQQQo...oQQQo..\n...ooo.....ooo..."],[5,33,68,"..oFFFFo..oFFFFo..\n.oFfffFFooFfffFFo.\noFffFFF9FoffFFF9Fo\noFFFFFF88oFFFFF88o\noggggggggogggggggo\n.oooooooooooooooo."],[6,49,33,"................O.....\n...............O5OO...\n..............O5555O..\n.............O555533O.\n.............O5553321O\n............O5455321O.\n............O543322O..\n...........O5433321O..\n...........O543321O...\n..........O543321O....\n..........O43321O.....\n.........O22332O......\n.........O22221O......\n........O53321O.......\n.......O54331O........\n.......O2332O.........\n......O54OOO..........\n......O4321O..........\n.....O2OO1O...........\n.....OOOOO............\n....O221O.............\n...O221O..............\n...O211O..............\n..O221O...............\n..O21O................\n.O21O.................\nO221O.................\nO21O..................\n.OO..................."],[7,49,56,"LSSSs\nLSSSs\nLSSSs\nLSSSs\nsSSSs\n.sss."]],"hx":[51,59],"ang":-0.98,"len":27,"glow":0},"idle0b":{"p":"player","L":[[1,27,25,"............OOOOO............\n.........OOOHHHHHOOOO........\n.......OOHHHHHHHHHHHHOO......\n.....OOHHHHHHHHHHHHHHHdO.....\n....OHHHHHhJJGGGGJJhHdddO....\n...OHHHHhJGGJJJJJJGGJhHddO...\n...OHHHhJJJHHHHHHHHJJJhHddO..\n..OHHHhhhHHHHHHHHHHHhhhHHddO.\n.OHHHHHhHHHHHHHHHHHHHhHHHdddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\nOHHHHHHHHHOOHHHHHHHHHHHHHHHHO\nOHHHHHHHHOssOHHHHHOOHHHHHHOO.\nOHHHHHHHOSLLSOHHHOssOHHHHO...\n.OHHHHHOrrrrrSOHOsrrrOHOO....\n.OHHHHOsLLLLLLSOSLLLSsOsso...\n.OHHHHOLLLLLLLLSLLLLSSsSso...\n.OHHHHOLLEEEEELLLLEEEESSso...\n..OHHHOLLELLLELLLLELSESSso...\n..OHHHOLLLLLLLLLLLLLSSSSso...\n..OHHHOLLLLLLLLLLLtLSSSSso...\n...OHHHObBBbLLLLLLLSbBBbo....\n...OHHHOLLLLLLLmMMmSSSso.....\n....OHHHOLLLLLLLLLSSSSso.....\n.....OHHOooSSSSSSSSSsoo......\n......OOo.oooSSSSSsoooo......\n.......osoSSTTTSSSTT7oso.....\n......oLSso7TTTTTTTToLSso....\n.....oLSSSsoTTTTTTTosSSSso...\n.....oLSSso7TTTTTTTToLSSso...\n....oLSSSso7TTTTTTTTosSSSso..\n....oLSSsou7TTTTTTTT7oLSSso..\n...osSSSsou7TTTTTTTT7oLSSSso.\n....oLSSsou7TTTTTTTT7oLSSSso.\n....oLSSSso7TTTTTTTT7oLSSSso.\n....oLSSSso7TTTTTTTT7oLSSSso.\n....osSSSso7777777777osSSSso.\n.....osssouuuuuuuuuuuuossso..\n......oooAaPAaPAaPAaPAaooo...\n.......#AAaPAaPAaPAaPAa#.....\n.......#AAAAAAAAAAAAAAa#.....\n........#AAAAA#AAAAAAA#......\n........oLSSSso.osSSSso......\n........oKKKKoo.oKKKKoo......\n.......oKkkkKKooKkkkKKo......\n......oKkkKKKxKokkKKKxKo.....\n......oKKKKKKxxoKKKKKxxo.....\n......oXXXXXXXXoXXXXXXXo.....\n.......oooooooooooooooo......"],[2,26,25,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,48,"......oSSSo.....\n.....oSSSSSo....\n..oSSVVSSSVVSo..\n.oSSVVVSSSVVvSo.\n.oNvVVVRRVVVvNo.\n.oNvVVVRRVVVvNo.\noeeRRRRRRRRRReeo\noeeRRRRRRRRRReeo\noNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo\n.ovvvvvvvvvvvvo.\n.oNNNNNNNNNNNNo."],[4,34,59,".oCCCCCCCCCCCCCo.\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCCCCCCCCCCCCCQo\n.oCCCCCoCCCCCCCo.\n.ocCCCQo.ocCCCQo.\n.ocCCCQo.ocCCCQo.\n.oQCCCQo.oQCCCQo.\n..oQQQo...oQQQo..\n...ooo.....ooo..."],[5,33,68,"..oFFFFo..oFFFFo..\n.oFfffFFooFfffFFo.\noFffFFF9FoffFFF9Fo\noFFFFFF88oFFFFF88o\noggggggggogggggggo\n.oooooooooooooooo."],[6,49,34,"...............OO....\n..............O55OO..\n.............O55553O.\n.............O555332O\n............O5555321O\n............O5453321O\n...........O5433321O.\n...........O543321O..\n..........O543321O...\n..........O53332O....\n.........O243321O....\n.........O22321O.....\n........O52231O......\n........O4332O.......\n.......O53321O.......\n.......O2331O........\n......O53OOO.........\n.....O2432O..........\n.....O2OO1O..........\n....O2OOOO...........\n....O211O............\n...O221O.............\n...O211O.............\n..O211O..............\n.O221O...............\n.O21O................\nO221O................\nO21O.................\n.OO.................."],[7,49,57,"LSSSs\nLSSSs\nLSSSs\nLSSSs\nsSSSs\n.sss."]],"hx":[51,60],"ang":-1.0,"len":27,"glow":0},"walk0":{"p":"player","L":[[1,27,25,".............OOOOO............\n..........OOOHHHHHOOOO........\n........OOHHHHHHHHHHHHOO......\n......OOHHHHHHHHHHHHHHHdO.....\n.....OHHHHHhJJGGGGJJhHdddO....\n....OHHHHhJGGJJJJJJGGJhHddO...\n....OHHHhJJJHHHHHHHHJJJhHddO..\n...OHHHhhhHHHHHHHHHHHhhhHHddO.\n..OHHHHHhHHHHHHHHHHHHHhHHHdddO\n..OHHHHHHHHHHHHHHHHHHHHHHHHddO\n..OHHHHHHHHHHHHHHHHHHHHHHHHddO\n.OHHHHHHHHHOOHHHHHHHHHHHHHHHHO\n.OHHHHHHHHOssOHHHHHOOHHHHHHOO.\n.OHHHHHHHOSLLSOHHHOssOHHHHO...\n..OHHHHHOrrrrrSOHOsrrrOHOO....\n..OHHHHOsLLEEELSOSLLEEEOsso...\n..OHHHHOLLEWWEELSLLEWWEsSso...\n..OHHHHOLLEWWIILLLLEWWISSso...\n...OHHHOLLEEIIILLLLEEIISSso...\n...OHHHOLLLEiEELLLLLEiESSso...\n...OHHHOLLLLiLLLLLLtLiSSSso...\n....OHHHObBBbLLLLLLLSbBBbo....\n....OHHHOLLLLLLLmMMmSSSso.....\n.....OHHHOLLLLLLLLLSSSSso.....\n......OHHOooSSSSSSSSSsoo......\n.......OOo.oooSSSSSsoooo......\n........osoSSTTTSSSTT7oso.....\n.......oLSso7TTTTTTTToLSso....\n......oLSSSsoTTTTTTTosSSSso...\n.....oLSSSso7TTTTTTTToLSSso...\n....oLSSSso7.T.T.T.T.oLSSso...\n...oLSSSsou7TTTTTTTT7oLSSso...\n..oLSSSsouu7TTTTTTTT7osSSSso..\n..oLSSso@uu7TTTTTTTT7uoLSSso..\n.oLSSSso@uu7TTTTTTTT7uoLSSSso.\noLSSSsoo@uu7TTTTTTTT7uoLSSSso.\noLSSSso#A@777777777777osSSSso.\nosSSSso#A@uuuuuuuuuuuu@ossso..\n.ossso.#AAaPAaPAaPAaPAa#ooo...\n..ooo..#AAaPAaPAaPAaPAa#......\n.......#AAAAAAAAAAAAAAa#......\n........#AAAAAoAAAAAAA#.......\n..........#osSSSSSSso.........\n..........oKosoKKKKoo.........\n..........oKKoKkkkKKo.........\n..........oXoKkkKKKxKo........\n...........ooKKKKKKxxo........\n............oXXXXXXXXo........\n.............oooooooo........."],[2,27,25,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,48,".......oSSSo.....\n......oSSSSSo....\n...oSSVVSSSVVSo..\n..oSSVVVSSSVVvSo.\n..oNvVVVRRVVVvNo.\n..oNvVVVRRVVVvNo.\n.oeeRRRRRRRRRReeo\n.e.R.R.R.R.R.e.o.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\n.ovvvvvvvvvvvvo..\n.oNNNNNNNNNNNNo.."],[4,34,59,".oCCCCCCCCCCCCCo.\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCCCCCCCCCCCCCQo\n.oCCCCCoCCCCCCCo.\n...ooQCCCCCCQo...\n.....oQCCCCCQo...\n......oQQCCCQo...\n.......ooQQQo....\n.........ooo....."],[5,37,66,"..oFFFFo....\n.oFfffFFo...\noFffoFFFFo..\noFFoFfffFFo.\nogoFffFFF9Fo\n.ooFFFFFF88o\n..oggggggggo\n...oooooooo."],[6,50,36,"..................OO....\n.................O55O...\n................O5555OO.\n................O555532O\n...............O5555332O\n..............O54453321O\n..............O5433321O.\n.............O5433321O..\n............O5433321O...\n............O433321O....\n...........O223321O.....\n..........O522221O......\n.........O543221O.......\n.........O43321O........\n........O2O321O.........\n.......O53OO1O..........\n......O2O321O...........\n......O2OO1O............\n.....O22OOO.............\n....O2211O..............\n...O2211O...............\n...O211O................\n..O211O.................\n.O211O..................\nO221O...................\nO21O....................\n.OO....................."],[7,50,57,"SSSs.\nLSSs.\nLSSSs\nLSSSs\nsSSSs\n.sss."]],"hx":[52,60],"ang":-0.86,"len":27,"glow":0},"walk1":{"p":"player","L":[[1,28,24,"............OOOOO............\n.........OOOHHHHHOOOO........\n.......OOHHHHHHHHHHHHOO......\n.....OOHHHHHHHHHHHHHHHdO.....\n....OHHHHHhJJGGGGJJhHdddO....\n...OHHHHhJGGJJJJJJGGJhHddO...\n...OHHHhJJJHHHHHHHHJJJhHddO..\n..OHHHhhhHHHHHHHHHHHhhhHHddO.\n.OHHHHHhHHHHHHHHHHHHHhHHHdddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\nOHHHHHHHHHOOHHHHHHHHHHHHHHHHO\nOHHHHHHHHOssOHHHHHOOHHHHHHOO.\nOHHHHHHHOSLLSOHHHOssOHHHHO...\n.OHHHHHOrrrrrSOHOsrrrOHOO....\n.OHHHHOsLLEEELSOSLLEEEOsso...\n.OHHHHOLLEWWEELSLLEWWEsSso...\n.OHHHHOLLEWWIILLLLEWWISSso...\n..OHHHOLLEEIIILLLLEEIISSso...\n..OHHHOLLLEiEELLLLLEiESSso...\n..OHHHOLLLLiLLLLLLtLiSSSso...\n...OHHHObBBbLLLLLLLSbBBbo....\n...OHHHOLLLLLLLmMMmSSSso.....\n....OHHHOLLLLLLLLLSSSSso.....\n.....OHHOooSSSSSSSSSsoo......\n......OOo.oooSSSSSsoooo......\n.......osoSSTTTSSSTT7oso.....\n......oLSso7TTTTTTTToLSso....\n.....oLSSSsoTTTTTTTosSSSso...\n....oLSSSso7TTTTTTTToLSSso...\n...oLSSSSso.T.T.T.T.oLSSso...\n...oLSSSso7TTTTTTTT7oLSSso...\n..osSSSsou7TTTTTTTT7oLSSSso..\n...oLSSsou7TTTTTTTT7oLSSSso..\n...oLSSSso7TTTTTTTT7oLSSSso..\n...oLSSSso7TTTTTTTT7oLSSSso..\n...osSSSso7777777777osSSSso..\n....osssouuuuuuuuuuuuossso...\n.....oooAaPAaPAaPAaPAaooo....\n......#AAaPAaPAaPAaPAa#......\n......#AAAAAAAAAAAAAAa#......\n.......#AAAAAoAAAAAAA#.......\n........osSSSSsoSSSso........\n.........oKKKKooSSSso........\n........oKkkkKKoKKKoo........\n.......oKkkKKKxKokKKo........\n.......oKKKKKKxxoKKxKo.......\n.......oXXXXXXXXoKKxxo.......\n........ooooooooXXXXXo.......\n.............oooooooo........"],[2,27,24,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,47,".......oSSSo.....\n......oSSSSSo....\n...oSSVVSSSVVSo..\n..oSSVVVSSSVVvSo.\n..oNvVVVRRVVVvNo.\n..oNvVVVRRVVVvNo.\n.oeeRRRRRRRRRReeo\n.e.R.R.R.R.R.e.o.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\n.ovvvvvvvvvvvvo..\n.oNNNNNNNNNNNNo.."],[4,34,58,".oCCCCCCCCCCCCCo.\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCCCCCCCCCCCCCQo\n.oCCCCCoCCCCCCCo.\n..oQCCCCQoCCCQo..\n...ocCCCQoCCCQo..\n...oQCCCQoCCCQo..\n....oQQQoQCCCQo..\n.....ooo.oQQQo...\n..........ooo...."],[5,35,67,"..oFFFFo.......\n.oFfffFFoFFFo..\noFffFFF9FofFFo.\noFFFFFF88oFF9Fo\noggggggggoFF88o\n.oooooooogggggo\n......oooooooo."],[6,49,34,"................OOO...\n...............O555O..\n..............O55553O.\n.............O5555332O\n.............O5553321O\n............O5433321O.\n............O543321O..\n...........O543332O...\n...........O433321O...\n..........O543321O....\n..........O23321O.....\n.........O22221O......\n........O54322O.......\n........O4332O........\n.......O2332O.........\n.......O4OO1O.........\n......O5331O..........\n.....O2OO2O...........\n.....O2OOO............\n....O221O.............\n...O2211O.............\n...O211O..............\n..O221O...............\n..O21O................\n.O211O................\nO221O.................\nO21O..................\n.OO..................."],[7,49,56,"LSSSs\nLSSSs\nLSSSs\nLSSSs\nsSSSs\n.sss."]],"hx":[51,59],"ang":-0.96,"len":27,"glow":0},"walk2":{"p":"player","L":[[1,28,25,"............OOOOO............\n.........OOOHHHHHOOOO........\n.......OOHHHHHHHHHHHHOO......\n.....OOHHHHHHHHHHHHHHHdO.....\n....OHHHHHhJJGGGGJJhHdddO....\n...OHHHHhJGGJJJJJJGGJhHddO...\n...OHHHhJJJHHHHHHHHJJJhHddO..\n..OHHHhhhHHHHHHHHHHHhhhHHddO.\n.OHHHHHhHHHHHHHHHHHHHhHHHdddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\nOHHHHHHHHHOOHHHHHHHHHHHHHHHHO\nOHHHHHHHHOssOHHHHHOOHHHHHHOO.\nOHHHHHHHOSLLSOHHHOssOHHHHO...\n.OHHHHHOrrrrrSOHOsrrrOHOO....\n.OHHHHOsLLEEELSOSLLEEEOsso...\n.OHHHHOLLEWWEELSLLEWWEsSso...\n.OHHHHOLLEWWIILLLLEWWISSso...\n..OHHHOLLEEIIILLLLEEIISSso...\n..OHHHOLLLEiEELLLLLEiESSso...\n..OHHHOLLLLiLLLLLLtLiSSSso...\n...OHHHObBBbLLLLLLLSbBBbo....\n...OHHHOLLLLLLLmMMmSSSso.....\n....OHHHOLLLLLLLLLSSSSso.....\n.....OHHOooSSSSSSSSSsoo......\n......OOo.oooSSSSSsoooo......\n.......osoSSTTTSSSTT7oso.....\n......oLSso7TTTTTTTToLSso....\n.....oLSSSsoTTTTTTToLSSSso...\n.....oLSSso7TTTTTTToLSSSso...\n.....oLSSso.T.T.T.ToLSSSso...\n.....oLSSsoTTTTTTTToLSSSso...\n....osSSSSsoTTTTTTTosSSSso...\n.....osSSSSsoTTTTTT7oLSSso...\n......oLSSSsoTTTTTT7oLSSso...\n......osSSSsoTTTTTT7oLSSSso..\n......oossso77777777oLSSSso..\n......#AooouuuuuuuuuosSSSso..\n......#AAaPAaPAaPAaPAossso...\n......#AAaPAaPAaPAaPAaooo....\n......#AAAAAAAAAAAAAAaoo.....\n.......#AAAAAoAAAAAAAoSso....\n.........oKkkkKKoosSSSSSso...\n........oKkkKKKxKoooKKKKoo...\n........oKKKKKKxxooKkkkKKo...\n........oXXXXXXXXoKkkKKKxKo..\n.........oooooooooKKKKKKxxo..\n.................oXXXXXXXXo..\n..................oooooooo..."],[2,27,25,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,48,".......oSSSo.....\n......oSSSSSo....\n...oSSVVSSSVVSo..\n..oSSVVVSSSVVvSo.\n..oNvVVVRRVVVvNo.\n..oNvVVVRRVVVvNo.\n.oeeRRRRRRRRRReeo\n.e.R.R.R.R.R.e.o.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\n.ovvvvvvvvvvvvo..\n.oNNNNNNNNNNNNo.."],[4,34,59,".oCCCCCCCCCCCCCo....\noCCQcCQcCQcCQcCQo...\noCCQcCQcCQcCQcCQo...\noCCQcCQcCQcCQcCQo...\noCCQcCQcCQcCQcCQo...\noCCQcCQcCQcCQcCQo...\noCCCCCCCCCCCCCCQoo..\n.oCCCCCoCCCCCCCoCQo.\n...oQQCCCQooQCCCCCQo\n....ooQQQo..oQCCCCQo\n......ooo....oQCCCQo\n..............oQQQo.\n...............ooo.."],[5,36,66,"..oFFFFo...........\n.oFfffFFo..........\noFffFFF9Fo.oFFFFo..\noFFFFFF88ooFfffFFo.\noggggggggoFffFFF9Fo\n.oooooooooFFFFFF88o\n.........oggggggggo\n..........oooooooo."],[6,49,34,".............OO....\n............O55OO..\n...........O55553O.\n...........O555332O\n...........O555321O\n..........O5453321O\n..........O543321O.\n.........O543332O..\n.........O543321O..\n.........O43321O...\n........O54332O....\n........O22321O....\n.......O22231O.....\n.......O5322O......\n......O54321O......\n......O2332O.......\n......OOO2O........\n.....O533OO........\n.....OO32O.........\n....O2OOOO.........\n....O2OOO..........\n...O221O...........\n...O211O...........\n..O221O............\n..O211O............\n.O221O.............\n.O21O..............\nO221O..............\nO21O...............\n.OO................"],[7,49,58,"LSSs.\nLSSs.\nLSSSs\nLSSSs\nsSSSs\n.sss."]],"hx":[51,61],"ang":-1.08,"len":27,"glow":0},"walk3":{"p":"player","L":[[1,28,24,"............OOOOO............\n.........OOOHHHHHOOOO........\n.......OOHHHHHHHHHHHHOO......\n.....OOHHHHHHHHHHHHHHHdO.....\n....OHHHHHhJJGGGGJJhHdddO....\n...OHHHHhJGGJJJJJJGGJhHddO...\n...OHHHhJJJHHHHHHHHJJJhHddO..\n..OHHHhhhHHHHHHHHHHHhhhHHddO.\n.OHHHHHhHHHHHHHHHHHHHhHHHdddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\nOHHHHHHHHHOOHHHHHHHHHHHHHHHHO\nOHHHHHHHHOssOHHHHHOOHHHHHHOO.\nOHHHHHHHOSLLSOHHHOssOHHHHO...\n.OHHHHHOrrrrrSOHOsrrrOHOO....\n.OHHHHOsLLEEELSOSLLEEEOsso...\n.OHHHHOLLEWWEELSLLEWWEsSso...\n.OHHHHOLLEWWIILLLLEWWISSso...\n..OHHHOLLEEIIILLLLEEIISSso...\n..OHHHOLLLEiEELLLLLEiESSso...\n..OHHHOLLLLiLLLLLLtLiSSSso...\n...OHHHObBBbLLLLLLLSbBBbo....\n...OHHHOLLLLLLLmMMmSSSso.....\n....OHHHOLLLLLLLLLSSSSso.....\n.....OHHOooSSSSSSSSSsoo......\n......OOo.oooSSSSSsoooo......\n.......osoSSTTTSSSTT7oso.....\n......oLSso7TTTTTTTToLSso....\n.....oLSSSsoTTTTTTTosSSSso...\n....oLSSSso7TTTTTTTToLSSso...\n...oLSSSSso.T.T.T.T.oLSSso...\n...oLSSSso7TTTTTTTT7oLSSso...\n..osSSSsou7TTTTTTTT7osSSSso..\n...oLSSsou7TTTTTTTT7uoLSSso..\n...oLSSSso7TTTTTTTT7uoLSSso..\n...oLSSSso7TTTTTTTT7uoLSSSso.\n...osSSSso77777777777oLSSSso.\n....osssouuuuuuuuuuuuosSSSso.\n.....oooAaPAaPAaPAaPAaossso..\n......#AAaPAaPAaPAaPAa#ooo...\n......#AAAAAAAAAAAAAAa#......\n.......#AAAAAoAAAAAAA#.......\n........oLSSSsoSSSSso........\n........oLSSSsoKKKoo.........\n........oKKKKookkKKo.........\n.......oKkkkKKoKKKxKo........\n......oKkkKKKxKoKKxxo........\n......oKKKKKKxxoXXXXo........\n......oXXXXXXXXooooo.........\n.......oooooooo.............."],[2,27,24,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,47,".......oSSSo.....\n......oSSSSSo....\n...oSSVVSSSVVSo..\n..oSSVVVSSSVVvSo.\n..oNvVVVRRVVVvNo.\n..oNvVVVRRVVVvNo.\n.oeeRRRRRRRRRReeo\n.e.R.R.R.R.R.e.o.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\n.ovvvvvvvvvvvvo..\n.oNNNNNNNNNNNNo.."],[4,34,58,".oCCCCCCCCCCCCCo.\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCCCCCCCCCCCCCQo\n.oCCCCCoCCCCCCCo.\n..ocCCCQoCCCCQo..\n..ocCCCQoCCCQo...\n..ocCCCQoCCCQo...\n..oQCCCQoQQQo....\n...oQQQo.ooo.....\n....ooo.........."],[5,34,67,".......oFFFFo..\n..oFFFFofffFFo.\n.oFfffFFoFFF9Fo\noFffFFF9FoFF88o\noFFFFFF88oggggo\noggggggggooooo.\n.oooooooo......"],[6,50,34,"...............OO....\n..............O55OO..\n.............O55553O.\n.............O555332O\n............O5555321O\n............O5453321O\n...........O5433321O.\n...........O543321O..\n..........O543321O...\n..........O53332O....\n.........O243321O....\n.........O22321O.....\n........O52231O......\n........O4332O.......\n.......O53321O.......\n.......O2331O........\n......O53OOO.........\n.....O2432O..........\n.....O2OO1O..........\n....O2OOOO...........\n....O211O............\n...O221O.............\n...O211O.............\n..O211O..............\n.O221O...............\n.O21O................\nO221O................\nO21O.................\n.OO.................."],[7,50,57,"LSSs.\nLSSs.\nLSSSs\nLSSSs\nsSSSs\n.sss."]],"hx":[52,60],"ang":-1.0,"len":27,"glow":0},"jump":{"p":"player","L":[[1,27,23,".............OOOOO............\n..........OOOHHHHHOOOO........\n........OOHHHHHHHHHHHHOO......\n......OOHHHHHHHHHHHHHHHdO.....\n.....OHHHHHhJJGGGGJJhHdddO....\n....OHHHHhJGGJJJJJJGGJhHddO...\n....OHHHhJJJHHHHHHHHJJJhHddO..\n...OHHHhhhHHHHHHHHHHHhhhHHddO.\n..OHHHHHhHHHHHHHHHHHHHhHHHdddO\n..OHHHHHHHHHHHHHHHHHHHHHHHHddO\n..OHHHHHHHHHHHHHHHHHHHHHHHHddO\n.OHHHHHHHHHOOHHHHHHHHHHHHHHHHO\n.OHHHHHHHHOssOHHHHHOOHHHHHHOO.\n.OHHHHHHHOSLLSOHHHOssOHHHHO...\n..OHHHHHOrrrrrSOHOsrrrOHOO....\n..OHHHHOsLLEEELSOSLLEEEOsso...\n..OHHHHOLLEEEEELSLLEEEEsSso...\n..OHHHHOLLEWWEELLLLEWWESSso...\n...OHHHOLLEEIIILLLLEEIISSso...\n...OHHHOLLLEiEELLLLLEiESSso...\n...OHHHOLLLLiLLLLLLtLiSSSso...\n....OHHHObBBbLLLLLLLSbBBbo....\n....OHHHOLLLLLLLLMMSSSSso.....\n.....OHHHOLLLLLLLLLSSSSsooo...\n......OHHOooSSSSSSSSSsooLLso..\n.......OOo.oooSSSSSsoooLSSSso.\n..ooo...osoSSTTTSSSTT7oLSSSso.\n.oLLso.oLSso7TTTTTTTToLSSSSso.\noLSSSsoLSSSsoTTTTTTTosSSSSso..\noLSSSSLSSSso7TTTTTTTToLSSSso..\nosSSSSSSSso7.T.T.T.T.osSSSso..\n.osSSSSSsou7TTTTTTTT7uosSso...\n..osSSSsouu7TTTTTTTT7uuoso....\n...osSso@uu7TTTTTTTT7uu@o.....\n....oso.@uu7TTTTTTTT7uu@......\n.....o.o@uu7TTTTTTTT7uu@......\n.......#A@777777777777@o......\n.......#A@uuuuuuuuuuuu@o......\n.......#AAaPAaPAaPAaPAa#......\n.......#AAaPAaPAaPAaPAa#......\n.......#AAAAAAAAAAAAAAa#......\n........#AAAAAoAAAAAAAoo......\n.........ossoKKKKooSSSSso.....\n..........ooKkkkKKoKKKKoo.....\n..........oKkkKKKxKokkKKo.....\n..........oKKKKKKxxoKKKxKo....\n..........oXXXXXXXXoKKKxxo....\n...........ooooooooXXXXXXo....\n.................oooooooo....."],[2,27,23,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,46,".......oSSSo.....\n......oSSSSSo....\n...oSSVVSSSVVSo..\n..oSSVVVSSSVVvSo.\n..oNvVVVRRVVVvNo.\n..oNvVVVRRVVVvNo.\n.oeeRRRRRRRRRReeo\n.e.R.R.R.R.R.e.o.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\n.ovvvvvvvvvvvvo..\n.oNNNNNNNNNNNNo.."],[4,34,57,".oCCCCCCCCCCCCCo..\noCCQcCQcCQcCQcCQo.\noCCQcCQcCQcCQcCQo.\noCCQcCQcCQcCQcCQo.\noCCQcCQcCQcCQcCQo.\noCCQcCQcCQcCQcCQo.\noCCCCCCCCCCCCCCQo.\n.oCCCCCoCCCCCCCoo.\n..oQQCCCCCQoCCCCQo\n...ooQQCCCQoCCCCQo\n.....ooQQQooQCCCQo\n.......ooo..oQQQo.\n.............ooo.."],[5,37,65,"..oFFFFo........\n.oFfffFFoFFFFo..\noFffFFF9FoffFFo.\noFFFFFF88oFFF9Fo\noggggggggoFFF88o\n.ooooooooggggggo\n.......oooooooo."],[6,50,20,"......OOOO...\n.....O5553OO.\n.....O555321O\n.....O555321O\n....O555332O.\n....O545321O.\n....O543321O.\n....O54332O..\n....O54331O..\n....O53321O..\n....O4332O...\n....O4332O...\n...O22221O...\n...O2222O....\n...O5332O....\n...O5331O....\n...O432O.....\n...OOOOO.....\n..O5431O.....\n..O233O......\n..O2OOO......\n..O2OOO......\n..O211O......\n..O21O.......\n.O221O.......\n.O211O.......\n.O21O........\n.O21O........\n.O21O........\nO221O........\nO21O.........\n.OO.........."],[7,49,46,".s....\n..LLs.\n.LSSSs\n.LSSSs\nLSSSSs\nSSSSs.\n.SSSs."]],"hx":[52,49],"ang":-1.34,"len":27,"glow":0},"fall":{"p":"player","L":[[1,26,24,".............OOOOO.............\n..........OOOHHHHHOOOO.........\n........OOHHHHHHHHHHHHOO.......\n......OOHHHHHHHHHHHHHHHdO......\n.....OHHHHHhJJGGGGJJhHdddO.....\n....OHHHHhJGGJJJJJJGGJhHddO....\n....OHHHhJJJHHHHHHHHJJJhHddO...\n...OHHHhhhHHHHHHHHHHHhhhHHddO..\n..OHHHHHhHHHHHHHHHHHHHhHHHdddO.\n..OHHHHHHHHHHHHHHHHHHHHHHHHddO.\n..OHHHHHHHHHHHHHHHHHHHHHHHHddO.\n.OHHHHHHHHHOOHHHHHHHHHHHHHHHHO.\n.OHHHHHHHHOssOHHHHHOOHHHHHHOO..\n.OHHHHHHHOSLLSOHHHOssOHHHHO....\n..OHHHHHOrrrrrSOHOsrrrOHOO.....\n..OHHHHOsLLEEELSOSLLEEEOsso....\n..OHHHHOLLEEEEELSLLEEEEsSso....\n..OHHHHOLLEWWEELLLLEWWESSso....\n...OHHHOLLEEIIILLLLEEIISSso....\n...OHHHOLLLEiEELLLLLEiESSso....\n...OHHHOLLLLiLLLLLLtLiSSSsooo..\n....OHHHObBBbLLLLLLLSbBBboLLso.\n....OHHHOLLLLLLLLMMSSSSsoLSSSso\n..oooOHHHOLLLLLLLLLSSSSsoLSSSso\n.oLLsoOHHOooSSSSSSSSSsoooLSSSso\noLSSSsoOOo.oooSSSSSsooooLSSSso.\noLSSSsooosoSSTTTSSSTT7oLSSSSso.\nosSSSsoLLSso7TTTTTTTToLSSSSso..\n.osSSSLSSSSsoTTTTTTTosSSSSSso..\n..oLSSSSSSso7TTTTTTTTosSSSso...\n..osSSSSssou7TTTTTTTT7ossso....\n...osSssoouu7TTTTTTTT7uooo.....\n....osoo.@uu7TTTTTTTT7uu@......\n.....o...@uu7TTTTTTTT7uu@......\n.........@uu7TTTTTTTT7uu@......\n........o@uu7TTTTTTTT7uu@......\n........#A@777777777777@o......\n........#A@uuuuuuuuuuuu@o......\n........#AAaPAaPAaPAaPAa#......\n........#AAaPAaPAaPAaPAa#......\n........#AAAAAAAAAAAAAAao......\n.........#AAAAAoAAAAAAAoso.....\n..........osSSSSso.osSSSSso....\n...........oKKKKoo.ooKKKKoo....\n..........oKkkkKKo.oKkkkKKo....\n.........oKkkKKKxKoKkkKKKxKo...\n.........oKKKKKKxxoKKKKKKxxo...\n.........oXXXXXXXXoXXXXXXXXo...\n..........oooooooo.oooooooo...."],[2,26,24,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,47,"......oSSSo.....\n.....oSSSSSo....\n..oSSVVSSSVVSo..\n.oSSVVVSSSVVvSo.\n.oNvVVVRRVVVvNo.\n.oNvVVVRRVVVvNo.\noeeRRRRRRRRRReeo\noeeRRRRRRRRRReeo\noNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo\n.ovvvvvvvvvvvvo.\n.oNNNNNNNNNNNNo."],[4,34,58,".oCCCCCCCCCCCCCo...\noCCQcCQcCQcCQcCQo..\noCCQcCQcCQcCQcCQo..\noCCQcCQcCQcCQcCQo..\noCCQcCQcCQcCQcCQo..\noCCQcCQcCQcCQcCQo..\noCCCCCCCCCCCCCCQo..\n.oCCCCCoCCCCCCCoQo.\n..oQCCCCQo.ocCCCCQo\n...ocCCCQo.oQCCCCQo\n...oQCCCQo..oQCCCQo\n....oQQQo....oQQQo.\n.....ooo......ooo.."],[5,35,67,"..oFFFFo...oFFFFo..\n.oFfffFFo.oFfffFFo.\noFffFFF9FoFffFFF9Fo\noFFFFFF88oFFFFFF88o\noggggggggoggggggggo\n.oooooooo.oooooooo."],[6,48,17,".....O..\n.OOOO2O.\nO555322O\nO555332O\nO555332O\nO555331O\n.O43331O\n.O53331O\n.O54331O\n.O54331O\n.O54331O\n.O54331O\n.O54331O\n..O2231O\n..O2231O\n..O4331O\n..O5331O\n..O53OOO\n..O2O31O\n..O5331O\n..O53OOO\n...OOOOO\n...OO11O\n...O211O\n...O211O\n...O211O\n...O211O\n...O21O.\n...O21O.\n...O211O\n...O221O\n...O221O\n....OOO."],[7,50,44,".s....\n..LLs.\n.LSSSs\n.LSSSs\n.LSSSs\nLSSSs.\n.SSSs."]],"hx":[53,47],"ang":-1.62,"len":27,"glow":0},"land":{"p":"player","L":[[1,27,27,".............OOOOO............\n..........OOOHHHHHOOOO........\n........OOHHHHHHHHHHHHOO......\n......OOHHHHHHHHHHHHHHHdO.....\n.....OHHHHHhJJGGGGJJhHdddO....\n....OHHHHhJGGJJJJJJGGJhHddO...\n....OHHHhJJJHHHHHHHHJJJhHddO..\n...OHHHhhhHHHHHHHHHHHhhhHHddO.\n..OHHHHHhHHHHHHHHHHHHHhHHHdddO\n..OHHHHHHHHHHHHHHHHHHHHHHHHddO\n..OHHHHHHHHHHHHHHHHHHHHHHHHddO\n.OHHHHHHHHHOOHHHHHHHHHHHHHHHHO\n.OHHHHHHHHOssOHHHHHOOHHHHHHOO.\n.OHHHHHHHOSLLSOHHHOssOHHHHO...\n..OHHHHHOrrrrrSOHOsrrrOHOO....\n..OHHHHOsLLEEELSOSLLEEEOsso...\n..OHHHHOLLEEEEELSLLEEEEsSso...\n..OHHHHOLLEWWEELLLLEWWESSso...\n...OHHHOLLEEIIILLLLEEIISSso...\n...OHHHOLLLEiEELLLLLEiESSso...\n...OHHHOLLLLiLLLLLLtLiSSSso...\n....OHHHObBBbLLLLLLLSbBBbo....\n....OHHHOLLLLLLLLMMSSSSso.....\n.....OHHHOLLLLLLLLLSSSSso.....\n......OHHOooSSSSSSSSSsoo......\n.......OOo.oooSSSSSsoooo......\n.......oosoSSTTTSSSTT7oso.....\n.....ooLLSso7TTTTTTTToLSso....\n....oLLSSSSsoTTTTTTTosSSSso...\n...oLSSSSSso7TTTTTTTToLSSso...\n..oLSSSSSso7.T.T.T.T.oLSSso...\n.oLSSSSssou7TTTTTTTT7oLSSso...\n.oLSSSsoouu7TTTTTTTT7osSSSso..\noLSSSso.@uu7TTTTTTTT7uoLSSso..\noLSSSso.@uu7TTTTTTTT7uoLSSSso.\nosSSSsoo@uu7TTTTTTTT7uoLSSSso.\n.ossso.#A@777777777777osSSSso.\n..ooo..#A@uuuuuuuuuuuu@ossso..\n.......#AAaPAaPAaPAaPAa#ooo...\n.......#AAaPAaPAaPAaPAaoso....\n.......#AAAAAAAAAAAAAAaoSso...\n.......ooAAAAA#AAAAAAAoKKoo...\n......oKkkkKKo....#oKkkkKKo...\n.....oKkkKKKxKo...oKkkKKKxKo..\n.....oKKKKKKxxo...oKKKKKKxxo..\n.....oXXXXXXXXo...oXXXXXXXXo..\n......oooooooo.....oooooooo..."],[2,27,27,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,50,".......oSSSo.....\n......oSSSSSo....\n...oSSVVSSSVVSo..\n..oSSVVVSSSVVvSo.\n..oNvVVVRRVVVvNo.\n..oNvVVVRRVVVvNo.\n.oeeRRRRRRRRRReeo\n.e.R.R.R.R.R.e.o.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\n.ovvvvvvvvvvvvo..\n.oNNNNNNNNNNNNo.."],[4,34,61,".oCCCCCCCCCCCCCo....\noCCQcCQcCQcCQcCQo...\noCCQcCQcCQcCQcCQo...\noCCQcCQcCQcCQcCQo...\noCCQcCQcCQcCQcCQoo..\noCCQcCQcCQcCQcCQoQo.\noCCCCCCCCCCCCCCQoCQo\nooCCCCCoCCCCCCCoCCQo\noQCCCQo....ooQQCCCQo\n.oQQQo.......ooQQQo.\n..ooo..........ooo.."],[5,32,68,"..oFFFFo.......oFFFFo..\n.oFfffFFo.....oFfffFFo.\noFffFFF9Fo...oFffFFF9Fo\noFFFFFF88o...oFFFFFF88o\noggggggggo...oggggggggo\n.oooooooo.....oooooooo."],[6,50,35,"............OOO...\n...........O555OO.\n..........O555532O\n..........O555332O\n..........O555321O\n.........O543332O.\n.........O543321O.\n........O543321O..\n........O543321O..\n........O53321O...\n.......O24332O....\n.......O22221O....\n.......O2222O.....\n......O54321O.....\n......O4331O......\n.....O2O32O.......\n.....O5OOOO.......\n.....O432O........\n....O2O31O........\n....O2OOO.........\n...O22OO..........\n...O211O..........\n...O21O...........\n..O211O...........\n..O21O............\n.O211O............\n.O21O.............\nO221O.............\nO21O..............\n.OO..............."],[7,50,59,"SSSs.\nLSSs.\nLSSSs\nLSSSs\nsSSSs\n.sss."]],"hx":[52,62],"ang":-1.12,"len":27,"glow":0},"hurt":{"p":"player","L":[[1,25,25,"............OOOOO............\n.........OOOHHHHHOOOO........\n.......OOHHHHHHHHHHHHOO......\n.....OOHHHHHHHHHHHHHHHdO.....\n....OHHHHHhJJGGGGJJhHdddO....\n...OHHHHhJGGJJJJJJGGJhHddO...\n...OHHHhJJJHHHHHHHHJJJhHddO..\n..OHHHhhhHHHHHHHHHHHhhhHHddO.\n.OHHHHHhHHHHHHHHHHHHHhHHHdddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\nOHHHHHHHHHOOHHHHHHHHHHHHHHHHO\nOHHHHHHHHOssOHHHHHOOHHHHHHOO.\nOHHHHHHHOSLLSOHHHOssOHHHHO...\n.OHHHHHOSLLLLSOHOsSSsOHOO....\n.OHHHHOsLELLLLSOSLLLSEOsso...\n.OHHHHOLLLELLLLSLLLLESsSso...\n.OHHHHOLLLLELLLLLLLESSSSso...\n..OHHHOLLLELLLLLLLLLESSSso...\n..OHHHOLLELLLLLLLLLLSESSso...\n..OHHHOLLLLLLLLLLLtLSSSSso...\n...OHHHObBBbLLLLLMLSbBBbo....\n...OHHHOLLLLLLLLMLMSSSso.....\n....OHHHOLLLLLLLLLSSSSso.....\n.....OHHOooSSSSSSSSSsoo......\n.....oOOSSTooSSSSSsoo........\n....osooSSTTTSSSTTosoo.......\n...oLSsou7TTTTTTToLSLsoo.....\n..oLSSSso7TTTTTTosSSSSLso....\n..oLSSSso7TTTTTTTosSSSSSso...\n..oLSSSso7.T.T.T.TosSSSSSso..\n..oLSSSsou7TTTTTTTTossSSSSso.\n.oLSSSsouu7TTTTTTTT7oosSSSSso\noLSSSSsouu7TTTTTTTT7uuoLSSSso\noLSSSso@uu7TTTTTTTT7uuosSSSso\nosSSSsoo@uu7TTTTTTTT7uuossso.\n.ossso.#A@777777777777@oooo..\n..ooo..#A@uuuuuuuuuuuu@o.....\n.......#AAaPAaPAaPAaPAa#.....\n.......#AAaPAaPAaPAaPAa#.....\n.......#AAAAAAAAAAAAAAao.....\n........#AAAAAoAAAAAAAoso....\n.........osSSSSso.osSSSSso...\n..........oKKKKoo.ooKKKKoo...\n.........oKkkkKKo.oKkkkKKo...\n........oKkkKKKxKoKkkKKKxKo..\n........oKKKKKKxxoKKKKKKxxo..\n........oXXXXXXXXoXXXXXXXXo..\n.........oooooooo.oooooooo..."],[2,24,25,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,31,48,".....oSSSo........\n....oSSSSSo.......\n.oSSVVSSSVVSo.....\n.oSSVVVSSSVVvSo...\n.oNvVVVRRVVVvNo...\n.oNvVVVRRVVVvNo...\noeeRRRRRRRRRReeo..\n.e.R.R.R.R.R.e.o..\n.oNNvVVVRRVVVvNNo.\n.oNNvVVVRRVVVvNNo.\n.oNNvVVVRRVVVvNNo.\n.oNNvVVVRRVVVvNNo.\n..oNNvVVVRRVVVvNNo\n...ovvvvvvvvvvvvo.\n...oNNNNNNNNNNNNo."],[4,32,59,".oCCCCCCCCCCCCCo...\noCCQcCQcCQcCQcCQo..\noCCQcCQcCQcCQcCQo..\noCCQcCQcCQcCQcCQo..\noCCQcCQcCQcCQcCQo..\noCCQcCQcCQcCQcCQo..\noCCCCCCCCCCCCCCQo..\n.oCCCCCoCCCCCCCoQo.\n..oQCCCCQo.ocCCCCQo\n...ocCCCQo.oQCCCCQo\n...oQCCCQo..oQCCCQo\n....oQQQo....oQQQo.\n.....ooo......ooo.."],[5,33,68,"..oFFFFo...oFFFFo..\n.oFfffFFo.oFfffFFo.\noFffFFF9FoFffFFF9Fo\noFFFFFF88oFFFFFF88o\noggggggggoggggggggo\n.oooooooo.oooooooo."],[6,48,34,"..................OO....\n.................O55O...\n................O5555OO.\n...............O5555332O\n...............O5553321O\n..............O5433321O.\n.............O5433321O..\n.............O433321O...\n............O543321O....\n...........O243321O.....\n..........O222321O......\n..........O52221O.......\n.........O54331O........\n........O24332O.........\n........O2O32O..........\n.......O53OOO...........\n......O2O32O............\n.....O2OOOO.............\n.....O21OO..............\n....O221O...............\n...O2211O...............\n...O211O................\n..O211O.................\n.O211O..................\nO221O...................\nO21O....................\n.OO....................."],[7,47,55,".SSs..\nSSSSs.\nsSSSSs\n.LSSSs\n.sSSSs\n..sss."]],"hx":[50,58],"ang":-0.88,"len":27,"glow":0},"over0":{"p":"player","L":[[0,36,7,".....O............\n..OOO1O...........\n.O5332O...........\nO555321O..........\nO555332O..........\nO5555321O.........\n.O553321O.........\n.O543332O.........\n..O543321O........\n...O43331O........\n...O54332O........\n....O53321O.......\n....O54332O.......\n.....O5222O.......\n.....O22231O......\n......O2332O......\n.......O432O......\n.......O53OOO.....\n........O2O2O.....\n........O5331O....\n.........O4OOO....\n.........O2OOO....\n..........O211O...\n..........O221O...\n...........O211O..\n...........O221O..\n............O21O..\n............O221O.\n.............O21O.\n.............O221O\n..............O21O\n...............OO."],[1,25,25,"............OOOOO..............\n.........OOOHHHHHOOOO..........\n.......OOHHHHHHHHHHHHOO........\n.....OOHHHHHHHHHHHHHHHdO.......\n....OHHHHHhJJGGGGJJhHdddO......\n...OHHHHhJGGJJJJJJGGJhHddO.....\n...OHHHhJJJHHHHHHHHJJJhHddO....\n..OHHHhhhHHHHHHHHHHHhhhHHddO...\n.OHHHHHhHHHHHHHHHHHHHhHHHoooO..\n.OHHHHHHHHHHHHHHHHHHHHHHoLLso..\n.OHHHHHHHHHHHHHHHHHHHHHoLSSSso.\nOHHHHHHHHHOOHHHHHHHHHHHoLSSSso.\nOHHHHHHHHOssOHHHHHOOHHHosSSSso.\nOHHHHHHHOSLLSOHHHOssOHHHoLSSso.\n.OHHHHHOrrrrrSOHOsrrrOHOoLSSso.\n.OHHHHOsLLEEELSOSLLEEEOsoLSSso.\n.OHHHHOLLEEEEELSLLEEEEsSoLSSso.\n.OHHHHOLLEWWEELLLLEWWESSoLSSso.\n..OHHHOLLEEIIILLLLEEIISSoLSSso.\n..OHHHOLLLEiEELLLLLEiESSoLSSso.\n..OHHHOLLLLiLLLLLLtLiSSSoLSSSso\n...OHHHObBBbLLLLLLLSbBBoLSSSso.\n...OHHHOLLLLLLLLMMSSSSsoLSSSso.\n....OHHHOLLLLLLLLLSSSSoLSSSso..\n.....OHHOooSSSSSSSSSsooLSSso...\n......OOo.oooSSSSSsoooLSSSso...\n.......osoSSTTTSSSTToLSSSso....\n......oLSsou7TTTTTTToLSSSso....\n.....oLSSSso7TTTTTTosSSSso.....\n.....oLSSsou7TTTTTTTosSso......\n.....oLSSsou7TTTTTTTTosoo......\n....oLSSSsou7TTTTTTTT7ou@......\n....oLSSsouu7TTTTTTTT7uu@......\n...oLSSSsouu7TTTTTTTT7uu@......\n...oLSSSso@uu7TTTTTTTT7uu@.....\n...osSSSso@uu7TTTTTTTT7uu@.....\n....ossso#A@777777777777@o.....\n.....ooo.#A@uuuuuuuuuuuu@o.....\n.........#AAaPAaPAaPAaPAa#.....\n.........#AAaPAaPAaPAaPAa#.....\n.........#AAAAAAAAAAAAAAa#.....\n..........#AAAAAoAAAAAAAoo.....\n...........oLSSSso.osSSSso.....\n...........oKKKKoo.oKKKKoo.....\n..........oKkkkKKooKkkkKKo.....\n.........oKkkKKKxKokkKKKxKo....\n.........oKKKKKKxxoKKKKKxxo....\n.........oXXXXXXXXoXXXXXXXo....\n..........oooooooooooooooo....."],[2,24,25,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,34,48,".....oSSSo.......\n....oSSSSSo......\n.oSSVVSSSVVSo....\noSSVVVSSSVVvSo...\n.oNvVVVRRVVVvNo..\n.oNvVVVRRVVVvNo..\noeeRRRRRRRRRReeo.\noeeRRRRRRRRRReeo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n..ovvvvvvvvvvvvo.\n..oNNNNNNNNNNNNo."],[4,34,59,".oCCCCCCCCCCCCCo.\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCCCCCCCCCCCCCQo\n.oCCCCCoCCCCCCCoo\n..ocCCCQo.ocCCCQo\n..ocCCCQo.ocCCCQo\n..oQCCCQo.oQCCCQo\n...oQQQo...oQQQo.\n....ooo.....ooo.."],[5,34,68,"..oFFFFo..oFFFFo..\n.oFfffFFooFfffFFo.\noFffFFF9FoffFFF9Fo\noFFFFFF88oFFFFF88o\noggggggggogggggggo\n.oooooooooooooooo."]],"hx":[51,36],"ang":-2.0,"len":28,"glow":0},"over1":{"p":"player","L":[[0,23,11,"...OOO.......................\n..O221O......................\n.O33321O.....................\n.O553321O....................\nO55553322O...................\n.O55553322OO.................\n..O554333321O................\n...O554433321O...............\n....OO55433321O..............\n......OO5433221O.............\n........O5542232O............\n.........OO223332O...........\n...........OO543O2OO.........\n.............O54O32OO........\n..............OO54OOOO.......\n................O52O11O......\n.................OO2211OO....\n...................O22111O...\n....................OO2211O..\n......................O2211O.\n.......................OO221O\n.........................O22O\n..........................OO."],[1,24,24,"............OOOOO...............\n.........OOOHHHHHOOOO...........\n.......OOHHHHHHHHHHHHOO.........\n.....OOHHHHHHHHHHHHHHHdO........\n....OHHHHHhJJGGGGJJhHdddooo.....\n...OHHHHhJGGJJJJJJGGJhHoLLso....\n...OHHHhJJJHHHHHHHHJJJoLSSSso...\n..OHHHhhhHHHHHHHHHHHhhoLSSSso...\n.OHHHHHhHHHHHHHHHHHHHhosSSSso...\n.OHHHHHHHHHHHHHHHHHHHHHoLSSso...\n.OHHHHHHHHHHHHHHHHHHHHHoLSSso...\nOHHHHHHHHHOOHHHHHHHHHHHosSSSso..\nOHHHHHHHHOssOHHHHHOOHHHHoLSSso..\nOHHHHHHHOSLLSOHHHOssOHHHoLSSso..\n.OHHHHHOrrrrrSOHOsrrrOHOosSSSso.\n.OHHHHOsLLEEELSOSLLEEEOssoLSSso.\n.OHHHHOLLEEEEELSLLEEEEsSsoLSSso.\n.OHHHHOLLEWWEELLLLEWWESSsoLSSso.\n..OHHHOLLEEIIILLLLEEIISSsoLSSSso\n..OHHHOLLLEiEELLLLLEiESSoLSSSso.\n..OHHHOLLLLiLLLLLLtLiSSSoLSSSso.\n...OHHHObBBbLLLLLLLSbBBoLSSSso..\n...OHHHOLLLLLLLLMMSSSSsoLSSSso..\n....OHHHOLLLLLLLLLSSSSoLSSSso...\n.....OHHOooSSSSSSSSSsoLSSSso....\n......OOo.oooSSSSSsoooLSSSso....\n.......osooSSTTTSSSToLSSSso.....\n......oLSsou7TTTTTTToLSSSso.....\n.....oLSSSso7TTTTTTosSSSso......\n.....oLSSsou7TTTTTTTosSso.......\n.....oLSSso.7.T.T.T.Toso@.......\n.....oLSSsouu7TTTTTTTTouu@......\n....oLSSSsouu7TTTTTTTT7uu@......\n...oLSSSso@uu7TTTTTTTT7uu@......\n...oLSSSso@uu7TTTTTTTT7uu@......\n...osSSSsoo@uu7TTTTTTTT7uu@.....\n....ossso.#A@777777777777@o.....\n.....ooo..#A@uuuuuuuuuuuu@o.....\n..........#AAaPAaPAaPAaPAa#.....\n..........#AAaPAaPAaPAaPAa#.....\n..........#AAAAAAAAAAAAAAa#.....\n...........#AAAAAoAAAAAAAo......\n...........osSSSSsoosSSSSso.....\n............oLSSSso.osSSSso.....\n............oKKKKoo.oKKKKoo.....\n...........oKkkkKKooKkkkKKo.....\n..........oKkkKKKxKokkKKKxKo....\n..........oKKKKKKxxoKKKKKxxo....\n..........oXXXXXXXXoXXXXXXXo....\n...........oooooooooooooooo....."],[2,23,24,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,33,47,".....oSSSo........\n....oSSSSSo.......\n.oSSVVSSSVVSo.....\n.oSSVVVSSSVVvSo...\n.oNvVVVRRVVVvNo...\n.oNvVVVRRVVVvNo...\noeeRRRRRRRRRReeo..\n.e.R.R.R.R.R.e.o..\n.oNNvVVVRRVVVvNNo.\n.oNNvVVVRRVVVvNNo.\n.oNNvVVVRRVVVvNNo.\n.oNNvVVVRRVVVvNNo.\n..oNNvVVVRRVVVvNNo\n...ovvvvvvvvvvvvo.\n...oNNNNNNNNNNNNo."],[4,34,58,".oCCCCCCCCCCCCCo.\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCCCCCCCCCCCCCQo\n.oCCCCCoCCCCCCCo.\n.oQCCCCQooQCCCCQo\n..ocCCCQo.ocCCCQo\n..ocCCCQo.ocCCCQo\n..oQCCCQo.oQCCCQo\n...oQQQo...oQQQo.\n....ooo.....ooo.."],[5,34,68,"..oFFFFo..oFFFFo..\n.oFfffFFooFfffFFo.\noFffFFF9FoffFFF9Fo\noFFFFFF88oFFFFF88o\noggggggggogggggggo\n.oooooooooooooooo."]],"hx":[49,31],"ang":-2.5,"len":28,"glow":0},"over2":{"p":"player","L":[[1,27,25,".............OOOOO...............\n..........OOOHHHHHOOOO...........\n........OOHHHHHHHHHHHHOO.........\n......OOHHHHHHHHHHHHHHHdO........\n.....OHHHHHhJJGGGGJJhHdddO.......\n....OHHHHhJGGJJJJJJGGJhHddO......\n....OHHHhJJJHHHHHHHHJJJhHddO.....\n...OHHHhhhHHHHHHHHHHHhhhHHddO....\n..OHHHHHhHHHHHHHHHHHHHhHHHdddO...\n..OHHHHHHHHHHHHHHHHHHHHHHHHdooo..\n..OHHHHHHHHHHHHHHHHHHHHHHHHoLLso.\n.OHHHHHHHHHOOHHHHHHHHHHHHHoLSSSso\n.OHHHHHHHHOssOHHHHHOOHHHHHoLSSSso\n.OHHHHHHHOSLLSOHHHOssOHHHHoLSSSso\n..OHHHHHOrrrrrSOHOsrrrOHOOoLSSso.\n..OHHHHOsLLEEELSOSLLEEEOsoLSSSso.\n..OHHHHOLLEEEEELSLLEEEEsSoLSSso..\n..OHHHHOLLEWWEELLLLEWWESSoLSSso..\n...OHHHOLLEEIIILLLLEEIISoLSSSso..\n...OHHHOLLLEiEELLLLLEiESoLSSso...\n...OHHHOLLLLiLLLLLLtLiSSoLSSso...\n....OHHHObBBbLLLMMMMMbBoLSSSso...\n....OHHHOLLLLLLLMmmmMSSoLSSso....\n.....OHHHOLLLLLLLMMMSSSoLSSso....\n......OHHOooSSSSSSSSSsooLSSso....\n.......OO.ooooSSSSSsoooLSSSso....\n........oosoSTTTSSSTT7oLSSso.....\n......ooLLSsoTTTTTTTT7oLSSso.....\n.....oLLSSSSsoTTTTTTTosSSSso.....\n....oLSSSSSsoTTTTTTTT7osSso......\n...oLSSSSSso.T.T.T.T.u.oso.......\n..oLSSSSsso7TTTTTTTT7uu@o........\n.oLSSSSsoou7TTTTTTTT7uu@.........\noLSSSSso@uu7TTTTTTTT7uu@.........\noLSSSso.@uu7TTTTTTTT7uu@.........\nosSSSso.@uu7TTTTTTTT7uu@o........\n.ossso..o@777777777777@a#........\n..ooo...o@uuuuuuuuuuuu@a#........\n........#AAaPAaPAaPAaPAa#........\n........#AAaPAaPAaPAaPAa#........\n........#AAAAAAAAAAAAAAa#........\n.........#AAAAAoAAAAAAA#.........\n...........osSSSSSsoso...........\n............ooKKKKooo............\n...........ooKkkkKKo.............\n..........ooKkkKKKxKo............\n..........ooKKKKKKxxo............\n..........ooXXXXXXXXo............\n...........ooooooooo............."],[2,27,25,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,48,".......oSSSo.....\n......oSSSSSo....\n...oSSVVSSSVVSo..\n..oSSVVVSSSVVvSo.\n..oNvVVVRRVVVvNo.\n..oNvVVVRRVVVvNo.\n.oeeRRRRRRRRRReeo\n.e.R.R.R.R.R.e.o.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\n.ovvvvvvvvvvvvo..\n.oNNNNNNNNNNNNo.."],[4,35,59,".oCCCCCCCCCCCCCo.\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCCCCCCCCCCCCCQo\n.oCCCCCoCCCCCCCo.\n...oQCCCCCQoQo...\n....oQCCCCQoo....\n....ooQCCCQo.....\n.....ooQQQo......\n......oooo......."],[5,37,68,"..ooFFFFo..\n.ooFfffFFo.\nooFffFFF9Fo\nooFFFFFF88o\nooggggggggo\n.ooooooooo."],[6,54,9,"...............OOO...\n..............O555O..\n.............O55533O.\n.............O555322O\n............O5553321O\n............O543321O.\n...........O543332O..\n...........O543321O..\n..........O543321O...\n..........O53332O....\n.........O543321O....\n.........O53321O.....\n........O22332O......\n........O2222O.......\n.......O54231O.......\n.......O5332O........\n......O2432O.........\n......O2O31O.........\n.....O543OO..........\n.....O232O...........\n....O2OOOO...........\n....O2OOO............\n...O2211O............\n...O211O.............\n..O221O..............\n..O211O..............\n.O221O...............\n.O21O................\nO221O................\nO21O.................\n.OO.................."],[7,54,35,".LLs.\nLSSSs\nLSSSs\nLSSSs\nLSSs.\nSSSs."]],"hx":[56,37],"ang":-1.05,"len":29,"glow":0},"over3":{"p":"player","L":[[1,29,26,"................OOOOO.............\n.............OOOHHHHHOOOO.........\n...........OOHHHHHHHHHHHHOO.......\n.........OOHHHHHHHHHHHHHHHdO......\n........OHHHHHhJJGGGGJJhHdddO.....\n.......OHHHHhJGGJJJJJJGGJhHddO....\n.......OHHHhJJJHHHHHHHHJJJhHddO...\n......OHHHhhhHHHHHHHHHHHhhhHHddO..\n.....OHHHHHhHHHHHHHHHHHHHhHHHdddO.\n.....OHHHHHHHHHHHHHHHHHHHHHHHHddO.\n.....OHHHHHHHHHHHHHHHHHHHHHHHHddO.\n....OHHHHHHHHHOOHHHHHHHHHHHHHHHHO.\n....OHHHHHHHHOssOHHHHHOOHHHHHHOO..\n....OHHHHHHHOSLLSOHHHOssOHHHHO....\n.....OHHHHHOrrrrrSOHOsrrrOHOO.....\n.....OHHHHOsLLEEELSOSLLEEEOsso....\n.....OHHHHOLLEEEEELSLLEEEEsSso....\n.....OHHHHOLLEWWEELLLLEWWESSso....\n......OHHHOLLEEIIILLLLEEIISSso....\n......OHHHOLLLEiEELLLLLEiESSso....\n......OHHHOLLLLiLLLLLLtLiSSSso....\n.......OHHHObBBbLLLMMMMMbBBbo.....\n.......OHHHOLLLLLLLMmmmMSSso......\n........OHHHOLLLLLLLMMMSSSso......\n.........OHHOooSSSSSSSSSsoo.......\n..........OOooSooSSSSSsoo.o.......\n........oooosoSTTTSSSTT7Sosoo.....\n....ooooLLLLSsoTTTTTTTT7oLSLso....\n...oLLLLSSSSSSsoTTTTTTTosSSSSsoo..\n..oLSSSSSSSSSsoTTTTTTT7uosSSSSLso.\n.oLSSSSSSssssoTTTTTTTT7uuosSSSSSso\n.oLSSSsssoooo7TTTTTTTT7uu@osSSSSso\noLSSSsooo@uu7TTTTTTTT7uu@..osSSSso\noLSSSso..@uu7TTTTTTTT7uu@...ossso.\nosSSSso.#@uu7TTTTTTTT7uu@....ooo..\n.ossso.#A@uu7TTTTTTTT7uu@.........\n..ooo..#A@777777777777@@..........\n.......#A@uuuuuuuuuuuu@o..........\n.......#AAaPAaPAaPAaPAa#..........\n......o#AAaPAaPAaPAaPAa#..........\n.....osoAAAAAAAAAAAAAAa#..........\n....osSSoAAAAAoAAAAAAA#...........\n....oKKKKo#osssSoKKKKoo...........\n...oKkkkKKosooooKkkkKKo...........\n..oKkkKKKxKooooKkkKKKxKo..........\n..oKKKKKKxxo..oKKKKKKxxo..........\n..oXXXXXXXXo..oXXXXXXXXo..........\n...oooooooo....oooooooo..........."],[2,32,26,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,38,49,".........oSSSo...\n........oSSSSSo..\n....oSSVVSSSVVSo.\n...oSSVVVSSSVVvSo\n...oNvVVVRRVVVvNo\n...oNvVVVRRVVVvNo\n.oeeRRRRRRRRRReeo\n.oeeRRRRRRRRRReeo\n.oNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\novvvvvvvvvvvvo...\noNNNNNNNNNNNNo..."],[4,33,60,"....oCCCCCCCCCCCCCo.\n...oCCQcCQcCQcCQcCQo\n...oCCQcCQcCQcCQcCQo\n...oCCQcCQcCQcCQcCQo\n...oCCQcCQcCQcCQcCQo\n..ooCCQcCQcCQcCQcCQo\n.ocoCCCCCCCCCCCCCCQo\nocCCoCCCCCoCCCCCCCo.\nocCCCCooQQQCCCCCCQo.\noQCCCCQQoooQQQCCCQo.\n.oQQQQoooo.oooQQQo..\n..oooo........ooo..."],[5,31,68,"..oFFFFo......oFFFFo..\n.oFfffFFo....oFfffFFo.\noFffFFF9Fo..oFffFFF9Fo\noFFFFFF88o..oFFFFFF88o\noggggggggo..oggggggggo\n.oooooooo....oooooooo."],[6,57,55,".OO............................\nO22OO..........................\nO1222OO........................\n.O11222OO......................\n..OO11222OO....................\n....O111222OO..................\n.....OO11OO25OO................\n.......OOOO3322OOO.............\n.........OO23O3452OO...........\n..........OOO2333225OO.........\n............OO23222455OO.......\n..............O122333455OOO....\n...............OO2233334455OO..\n.................O12333334555O.\n..................OO1233355555O\n....................O122335555O\n.....................OO123335O.\n.......................O1223O..\n........................O112O..\n.........................OOO..."],[7,56,54,".Ss...\nSSSLs.\nSSSSSs\nsSSSSs\n.sSSSs\n..sss."]],"hx":[59,57],"ang":0.5,"len":28,"glow":0},"over4":{"p":"player","L":[[1,29,26,"................OOOOO............\n.............OOOHHHHHOOOO........\n...........OOHHHHHHHHHHHHOO......\n.........OOHHHHHHHHHHHHHHHdO.....\n........OHHHHHhJJGGGGJJhHdddO....\n.......OHHHHhJGGJJJJJJGGJhHddO...\n.......OHHHhJJJHHHHHHHHJJJhHddO..\n......OHHHhhhHHHHHHHHHHHhhhHHddO.\n.....OHHHHHhHHHHHHHHHHHHHhHHHdddO\n.....OHHHHHHHHHHHHHHHHHHHHHHHHddO\n.....OHHHHHHHHHHHHHHHHHHHHHHHHddO\n....OHHHHHHHHHOOHHHHHHHHHHHHHHHHO\n....OHHHHHHHHOssOHHHHHOOHHHHHHOO.\n....OHHHHHHHOSLLSOHHHOssOHHHHO...\n.....OHHHHHOrrrrrSOHOsrrrOHOO....\n.....OHHHHOsLLEEELSOSLLEEEOsso...\n.....OHHHHOLLEWWEELSLLEWWEsSso...\n.....OHHHHOLLEWWIILLLLEWWISSso...\n......OHHHOLLEEIIILLLLEEIISSso...\n......OHHHOLLLEiEELLLLLEiESSso...\n......OHHHOLLLLiLLLLLLtLiSSSso...\n.......OHHHObBBbLLLLLLLSbBBbo....\n.......OHHHOLLLLLLLmMMmSSSso.....\n........OHHHOLLLLLLLLLSSSSso.....\n.........OHHOooSSSSSSSSSsoo......\n..........OOooSooSSSSSsoo.o......\n........oooosoSTTTSSSTT7Soso.....\n....ooooLLLLSsoTTTTTTTT7oLSso....\n...oLLLLSSSSSSsoTTTTTTToLSSSso...\n..oLSSSSSSSSSsoTTTTTTT7oLSSSso...\n.oLSSSSSSssssoTTTTTTTT7osSSSso...\n.oLSSSsssoooo7TTTTTTTT7uoLSSSso..\noLSSSsooo@uu7TTTTTTTT7uuosSSSSso.\noLSSSso..@uu7TTTTTTTT7uu@oLSSSso.\nosSSSso.#@uu7TTTTTTTT7uu@osSSSso.\n.ossso.#A@uu7TTTTTTTT7uu@.ossso..\n..ooo..#A@777777777777@@...ooo...\n.......#A@uuuuuuuuuuuu@o.........\n.......#AAaPAaPAaPAaPAa#.........\n......o#AAaPAaPAaPAaPAa#.........\n.....osoAAAAAAAAAAAAAAa#.........\n....osSSoAAAAAoAAAAAAA#..........\n....oKKKKo#osssSoKKKKoo..........\n...oKkkkKKosooooKkkkKKo..........\n..oKkkKKKxKooooKkkKKKxKo.........\n..oKKKKKKxxo..oKKKKKKxxo.........\n..oXXXXXXXXo..oXXXXXXXXo.........\n...oooooooo....oooooooo.........."],[2,32,26,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,38,49,".........oSSSo...\n........oSSSSSo..\n....oSSVVSSSVVSo.\n...oSSVVVSSSVVvSo\n...oNvVVVRRVVVvNo\n...oNvVVVRRVVVvNo\n.oeeRRRRRRRRRReeo\n.oeeRRRRRRRRRReeo\n.oNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\novvvvvvvvvvvvo...\noNNNNNNNNNNNNo..."],[4,33,60,"....oCCCCCCCCCCCCCo.\n...oCCQcCQcCQcCQcCQo\n...oCCQcCQcCQcCQcCQo\n...oCCQcCQcCQcCQcCQo\n...oCCQcCQcCQcCQcCQo\n..ooCCQcCQcCQcCQcCQo\n.ocoCCCCCCCCCCCCCCQo\nocCCoCCCCCoCCCCCCCo.\nocCCCCooQQQCCCCCCQo.\noQCCCCQQoooQQQCCCQo.\n.oQQQQoooo.oooQQQo..\n..oooo........ooo..."],[5,31,68,"..oFFFFo......oFFFFo..\n.oFfffFFo....oFfffFFo.\noFffFFF9Fo..oFffFFF9Fo\noFFFFFF88o..oFFFFFF88o\noggggggggo..oggggggggo\n.oooooooo....oooooooo."],[6,55,57,".OO.................\nO12O................\nO122O...............\n.O122O..............\n..O122O.............\n...O122O............\n....O122OO..........\n....O11222O.........\n.....O11OO2O........\n......OOOO45O.......\n.......OO33O2O......\n........O2OO45OO....\n........OOO33442O...\n.........O1233225O..\n..........O1222555O.\n...........O2325555O\n...........O1233555O\n............O123355O\n.............O1233O.\n..............O12O..\n...............OO..."],[7,54,56,".SSs..\nLSSSs.\nsSSSSs\n.LSSSs\n.sSSSs\n..sss."]],"hx":[57,59],"ang":0.8,"len":20,"glow":0},"over5":{"p":"player","L":[[1,29,25,"............OOOOO............\n.........OOOHHHHHOOOO........\n.......OOHHHHHHHHHHHHOO......\n.....OOHHHHHHHHHHHHHHHdO.....\n....OHHHHHhJJGGGGJJhHdddO....\n...OHHHHhJGGJJJJJJGGJhHddO...\n...OHHHhJJJHHHHHHHHJJJhHddO..\n..OHHHhhhHHHHHHHHHHHhhhHHddO.\n.OHHHHHhHHHHHHHHHHHHHhHHHdddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\nOHHHHHHHHHOOHHHHHHHHHHHHHHHHO\nOHHHHHHHHOssOHHHHHOOHHHHHHOO.\nOHHHHHHHOSLLSOHHHOssOHHHHO...\n.OHHHHHOrrrrrSOHOsrrrOHOO....\n.OHHHHOsLLEEELSOSLLEEEOsso...\n.OHHHHOLLEWWEELSLLEWWEsSso...\n.OHHHHOLLEWWIILLLLEWWISSso...\n..OHHHOLLEEIIILLLLEEIISSso...\n..OHHHOLLLEiEELLLLLEiESSso...\n..OHHHOLLLLiLLLLLLtLiSSSso...\n...OHHHObBBbLLLLLLLSbBBbo....\n...OHHHOLLLLLLLmMMmSSSso.....\n....OHHHOLLLLLLLLLSSSSso.....\n.....OHHOooSSSSSSSSSsoo......\n......OO.ooooSSSSSsooo.o.....\n.......oosoSTTTSSSTT7Soso....\n......oLLSsoTTTTTTT7uoLSso...\n....ooLSSSSsoTTTTTT7oLSSSso..\n...oLLSSSSsoTTTTTTT7oLSSSso..\n..oLSSSSSsoTTTTTTTT7oLSSSso..\n.oLSSSSsso7TTTTTTTT7oLSSSso..\noLSSSSsoou7TTTTTTTT7osSSSSso.\noLSSSso@uu7TTTTTTTT7uosSSSSso\noLSSSsouu7TTTTTTTT7uu@oLSSSso\noLSSSsouu7TTTTTTTT7uu@osSSSso\nosSSSso@777777777777@a#ossso.\n.osssoo@uuuuuuuuuuuu@a#.ooo..\n..ooo.#AAaPAaPAaPAaPAa#......\n......#AAaPAaPAaPAaPAa#......\n......#AAAAAAAAAAAAAAa#......\n.......oAAAAAoAAAAAAA#.......\n......osSoosSSSSSSSso........\n......oKKKKossoKKKKoo........\n.....oKkkkKKooKkkkKKo........\n....oKkkKKKxoKkkKKKxKo.......\n....oKKKKKKxoKKKKKKxxo.......\n....oXXXXXXXoXXXXXXXXo.......\n.....oooooooooooooooo........"],[2,28,25,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,48,"........oSSSo....\n.......oSSSSSo...\n....oSSVVSSSVVSo.\n...oSSVVVSSSVVvSo\n..oNvVVVRRVVVvNo.\n..oNvVVVRRVVVvNo.\n.oeeRRRRRRRRRReeo\n.oeeRRRRRRRRRReeo\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\n.ovvvvvvvvvvvvo..\n.oNNNNNNNNNNNNo.."],[4,35,59,".oCCCCCCCCCCCCCo.\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCCCCCCCCCCCCCQo\n.oCCCCCoCCCCCCCo.\nocCooQCCCCCCCQo..\nocCCCoQQCCCCCQo..\noQCCCQooQQCCCQo..\n.oQQQoo.ooQQQo...\n..ooo.....ooo...."],[5,33,68,"..oFFFFo..oFFFFo..\n.oFfffFFooFfffFFo.\noFffFFF9oFffFFF9Fo\noFFFFFF8oFFFFFF88o\nogggggggoggggggggo\n.oooooooooooooooo."],[6,52,43,"...........................OO...\n.........................OO55O..\n.......................OO5555O..\n......................O5555553O.\n....................OO54455333O.\n..................OO54433333222O\n.................O554333332221O.\n...............OO24333332211OO..\n.............OO5222332221OOO....\n...........OO244322221OOO.......\n..........O54O333221OO..........\n........OO243OO21OOO............\n......OO2OOO22OOO...............\n....OO2221OOOOO.................\n..OO222111OO....................\n.O22211OOO......................\nO2211OO.........................\nO11OO...........................\n.OO............................."],[7,51,56,".SSs..\nSSSSs.\nsSSSSs\n.LSSSs\n.sSSSs\n..sss."]],"hx":[54,59],"ang":-0.45,"len":28,"glow":0},"rise0":{"p":"player","L":[[0,18,59,"..........................OO.\n........................OO11O\n.....................OOO1122O\n..................OOO111222O.\n...............OOOO111222OO..\n............OOO12OO2222OO....\n........OOOO12O33OO2OOO......\n.....OOO112233OO45OO.........\n..OOO11223223342OO...........\n.O112233332245OO.............\nO222333334225O...............\nO3333534455OO................\nO35555455OO..................\n.O55555OO....................\n.O555OO......................\n..OOO........................"],[1,24,27,"............OOOOO............\n.........OOOHHHHHOOOO........\n.......OOHHHHHHHHHHHHOO......\n.....OOHHHHHHHHHHHHHHHdO.....\n....OHHHHHhJJGGGGJJhHdddO....\n...OHHHHhJGGJJJJJJGGJhHddO...\n...OHHHhJJJHHHHHHHHJJJhHddO..\n..OHHHhhhHHHHHHHHHHHhhhHHddO.\n.OHHHHHhHHHHHHHHHHHHHhHHHdddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\nOHHHHHHHHHOOHHHHHHHHHHHHHHHHO\nOHHHHHHHHOssOHHHHHOOHHHHHHOO.\nOHHHHHHHOSLLSOHHHOssOHHHHO...\n.OHHHHHOrrrrrSOHOsrrrOHOO....\n.OHHHHOsLLEEELSOSLLEEEOsso...\n.OHHHHOLLEEEEELSLLEEEEsSso...\n.OHHHHOLLEWWEELLLLEWWESSso...\n..OHHHOLLEEIIILLLLEEIISSso...\n..OHHHOLLLEiEELLLLLEiESSso...\n..OHHHOLLLLiLLLLLLtLiSSSso...\n...OHHHObBBbLLLLLLLSbBBbo....\n...OHHHOLLLLLLLLMMSSSSso.....\n....OHHHOLLLLLLLLLSSSSso.....\n.....OHHOooSSSSSSSSSsoo......\n......OO.ooooSSSSSsooo.o.....\n........osoSTTTSSSTT7Soso....\n.......oLSsoTTTTTTTT7oLSso...\n......oLSSSsoTTTTTTTosSSSso..\n......oLSSSsoTTTTTTT7oLSSso..\n......osSSSso.T.T.T.7oLSSso..\n.......oLSSsoTTTTTTooLSSSSso.\n.......oLSSSsoTTTToLLSSSSso..\n.......oLSSSsoTTToLSSSSSso...\n.......osSSSsoTTToLSSSSso....\n........osssoTTTTosSSSso#o...\n.........ooo777777ossso#a#...\n.........o@uuuuuuuuooou@a#...\n.........#AAaPAaPAaPAaPAa#...\n.........#AAaPAaPAaPAaPAa#o..\n.........#AAAAAAAAAAAAAAaoso.\n..........#AAAAAoAAAAAAAoKoo.\n............oKkkkKKooKkkkKKo.\n...........oKkkKKKxKokkKKKxKo\n...........oKKKKKKxxoKKKKKxxo\n...........oXXXXXXXXoXXXXXXXo\n............oooooooooooooooo."],[2,23,27,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,32,50,"......oSSSo......\n.....oSSSSSo.....\n..oSSVVSSSVVSo...\n.oSSVVVSSSVVvSo..\n.oNvVVVRRVVVvNo..\n.oNvVVVRRVVVvNo..\noeeRRRRRRRRRReeo.\no.e.R.R.R.R.R.e.o\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n..ovvvvvvvvvvvvo.\n..oNNNNNNNNNNNNo."],[4,33,61,".oCCCCCCCCCCCCCo...\noCCQcCQcCQcCQcCQo..\noCCQcCQcCQcCQcCQo..\noCCQcCQcCQcCQcCQo..\noCCQcCQcCQcCQcCQo..\noCCQcCQcCQcCQcCQoo.\noCCCCCCCCCCCCCCQoQo\n.oCCCCCoCCCCCCCoCQo\n....oQCCCQo.oQCCCQo\n.....oQQQo...oQQQo.\n......ooo.....ooo.."],[5,35,68,"..oFFFFo..oFFFFo..\n.oFfffFFooFfffFFo.\noFffFFF9FoffFFF9Fo\noFFFFFF88oFFFFF88o\noggggggggogggggggo\n.oooooooooooooooo."]],"hx":[44,61],"ang":2.75,"len":25,"glow":0},"rise1":{"p":"player","L":[[0,12,60,".............................OO.\n........................OOOOO11O\n...................OOOOO1111122O\n.............OOOOOOOOO11122222O.\n......OOOOOOO1122O33OO2222OOOO..\n.OOOOO11112222333O33222OOO......\nO1112222233322334255OOO.........\nO2223333333322455OOO............\nO3333533344522OOO...............\nO5555544555OOO..................\n.O555555OOO.....................\n.O555OOO........................\n..OOO..........................."],[1,23,28,"............OOOOO.............\n.........OOOHHHHHOOOO.........\n.......OOHHHHHHHHHHHHOO.......\n.....OOHHHHHHHHHHHHHHHdO......\n....OHHHHHhJJGGGGJJhHdddO.....\n...OHHHHhJGGJJJJJJGGJhHddO....\n...OHHHhJJJHHHHHHHHJJJhHddO...\n..OHHHhhhHHHHHHHHHHHhhhHHddO..\n.OHHHHHhHHHHHHHHHHHHHhHHHdddO.\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO.\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO.\nOHHHHHHHHHOOHHHHHHHHHHHHHHHHO.\nOHHHHHHHHOssOHHHHHOOHHHHHHOO..\nOHHHHHHHOSLLSOHHHOssOHHHHO....\n.OHHHHHOrrrrrSOHOsrrrOHOO.....\n.OHHHHOsLLEEELSOSLLEEEOsso....\n.OHHHHOLLEEEEELSLLEEEEsSso....\n.OHHHHOLLEWWEELLLLEWWESSso....\n..OHHHOLLEEIIILLLLEEIISSso....\n..OHHHOLLLEiEELLLLLEiESSso....\n..OHHHOLLLLiLLLLLLtLiSSSso....\n...OHHHObBBbLLLLLLLSbBBbo.....\n...OHHHOLLLLLLLLMMSSSSso......\n....OHHHOLLLLLLLLLSSSSso......\n.....OHHOooSSSSSSSSSsoo.......\n......OO.ooooSSSSSsooo.o......\n........osoSTTTSSSTT7Soso.....\n.......oLSso7TTTTTTTToLSso....\n......osSSSsoTTTTTTTosSSSso...\n.......oLSSsoTTTTTTTToLSSso...\n.......osSSSsoTTTTTTooLSSso...\n........oLSSsoTTToooLLSSSSso..\n........oLSSSsoToLLLSSSSSso...\n........oLSSSsooLSSSSSSsso....\n........osSSSsooLSSSSssooo....\n.........osssoTosSSSsoouu@o...\n..........ooo777ossso777@a#...\n..........o@uuuuuooouuuu@a#...\n..........#AAaPAaPAaPAaPAa#o..\n..........#AAaPAaPAaPAaPAaoso.\n..........#AAAAAAAAAAAAAAaooo.\n...........#AAAAAoAAAAAAAoKKo.\n............oKkkKKKxKokkKKKxKo\n............oKKKKKKxxoKKKKKxxo\n............oXXXXXXXXoXXXXXXXo\n.............oooooooooooooooo."],[2,22,28,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,32,51,".....oSSSo.......\n....oSSSSSo......\n.oSSVVSSSVVSo....\noSSVVVSSSVVvSo...\n.oNvVVVRRVVVvNo..\n.oNvVVVRRVVVvNo..\noeeRRRRRRRRRReeo.\noeeRRRRRRRRRReeo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n..ovvvvvvvvvvvvo.\n..oNNNNNNNNNNNNo."],[4,33,62,".oCCCCCCCCCCCCCo...\noCCQcCQcCQcCQcCQo..\noCCQcCQcCQcCQcCQo..\noCCQcCQcCQcCQcCQo..\noCCQcCQcCQcCQcCQoo.\noCCQcCQcCQcCQcCQoQo\noCCCCCCCCCCCCCCQoQo\n.oCCCCCoCCCCCCCoCQo\n....ooQQQo..ooQQQo.\n......ooo.....ooo.."],[5,35,68,"..oFFFFo..oFFFFo..\n.oFfffFFooFfffFFo.\noFffFFF9FoffFFF9Fo\noFFFFFF88oFFFFF88o\noggggggggogggggggo\n.oooooooooooooooo."]],"hx":[41,62],"ang":2.9,"len":27,"glow":0},"rise2":{"p":"player","L":[[1,28,25,".............OOOOO.............\n..........OOOHHHHHOOOO.........\n........OOHHHHHHHHHHHHOO.......\n......OOHHHHHHHHHHHHHHHdO......\n.....OHHHHHhJJGGGGJJhHdddO.....\n....OHHHHhJGGJJJJJJGGJhHddO....\n....OHHHhJJJHHHHHHHHJJJhHddO...\n...OHHHhhhHHHHHHHHHHHhhhHHddO..\n..OHHHHHhHHHHHHHHHHHHHhHHHdddO.\n..OHHHHHHHHHHHHHHHHHHHHHHHHddO.\n..OHHHHHHHHHHHHHHHHHHHHHHHHddO.\n.OHHHHHHHHHOOHHHHHHHHHHHHHHHHO.\n.OHHHHHHHHOssOHHHHHOOHHHHHHOO..\n.OHHHHHHHOSLLSOHHHOssOHHHHO....\n..OHHHHHOrrrrrSOHOsrrrOHOO.....\n..OHHHHOsLLEEELSOSLLEEEOsso....\n..OHHHHOLLEEEEELSLLEEEEsSso....\n..OHHHHOLLEWWEELLLLEWWESSso....\n...OHHHOLLEEIIILLLLEEIISSso....\n...OHHHOLLLEiEELLLLLEiESSso....\n...OHHHOLLLLiLLLLLLtLiSSSso....\n....OHHHObBBbLLLMMMMMbBBbo.....\n....OHHHOLLLLLLLMmmmMSSso......\n.....OHHHOLLLLLLLMMMSSSso......\n......OHHOooSSSSSSSSSsoo.......\n.......OO.ooooSSSSSsooo.o......\n........oosoSTTTSSSTT7Soso.....\n......ooLLSsoTTTTTTT7uoLSsooo..\n....ooLLSSSSsoTTTTTT7osSSSLLso.\n...oLLSSSSSsoTTTTTTT7uoLSSSSSso\n..oLSSSSSssoTTTTTTTT7uoLSSSSSso\n.oLSSSSssoo7TTTTTTTT7uosSSSSSso\n.oLSSSsoouu7TTTTTTTT7uuosSssso.\noLSSSso.@uu7TTTTTTTT7uu@osooo..\noLSSSso@uu7TTTTTTTT7uu@..o.....\nosSSSso@uu7TTTTTTTT7uu@o.......\n.ossso.o@777777777777@a#.......\n..ooo..o@uuuuuuuuuuuu@a#.......\n.......#AAaPAaPAaPAaPAa#.......\n.......#AAaPAaPAaPAaPAa#.......\n.......#AAAAAAAAAAAAAAa#.......\n........#AAAAAoAAAAAAA#........\n..........ossSSSSSso#..........\n..........ooooKKKKoo...........\n.........oKkoKkkkKKo...........\n........oKkoKkkKKKxKo..........\n........oKKoKKKKKKxxo..........\n........oXXoXXXXXXXXo..........\n.........ooooooooooo..........."],[2,28,25,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,48,"........oSSSo....\n.......oSSSSSo...\n....oSSVVSSSVVSo.\n...oSSVVVSSSVVvSo\n..oNvVVVRRVVVvNo.\n..oNvVVVRRVVVvNo.\n.oeeRRRRRRRRRReeo\n.oeeRRRRRRRRRReeo\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\n.ovvvvvvvvvvvvo..\n.oNNNNNNNNNNNNo.."],[4,35,59,".oCCCCCCCCCCCCCo.\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCCCCCCCCCCCCCQo\n.oCCCCCoCCCCCCCo.\n...oQQCCCCCQoo...\n...oooQCCCCQo....\n...oQCoQCCCQo....\n....oQQoQQQo.....\n.....oooooo......"],[5,36,68,"..oFFoFFFFo..\n.oFfoFfffFFo.\noFfoFffFFF9Fo\noFFoFFFFFF88o\noggoggggggggo\n.ooooooooooo."],[6,53,53,".OO...............................\nO22OOO............................\nO12222OOOO........................\n.O11112222OOO.....................\n..OOO11112O25OOOO.................\n.....OO111OO34255OOOO.............\n.......OOOOO33O334225OOOOO........\n..........OOOOO33322445555OOOO....\n.............OO122233334445555OO..\n...............OOO12233333345555O.\n..................OO1223333355555O\n....................OO1122333355O.\n......................OOO1223333O.\n.........................OO12223O.\n...........................OO11O..\n.............................OO..."],[7,52,52,".s....\nSSLLs.\nSSSSSs\nSSSSSs\nSSSSSs\nsSsss.\n.s...."]],"hx":[55,55],"ang":0.32,"len":29,"glow":0},"rise3":{"p":"player","L":[[1,27,24,"...............OOOOO............\n............OOOHHHHHOOOO........\n..........OOHHHHHHHHHHHHOO......\n........OOHHHHHHHHHHHHHHHdO.....\n.......OHHHHHhJJGGGGJJhHdddO....\n......OHHHHhJGGJJJJJJGGJhHddO...\n......OHHHhJJJHHHHHHHHJJJhHddO..\n.....OHHHhhhHHHHHHHHHHHhhhHHddO.\n....OHHHHHhHHHHHHHHHHHHHhHHHdddO\n....OHHHHHHHHHHHHHHHHHHHHHHHHddO\n....OHHHHHHHHHHHHHHHHHHHHHHHHddO\n...OHHHHHHHHHOOHHHHHHHHHHHHHHHHO\n...OHHHHHHHHOssOHHHHHOOHHHHHHOO.\n...OHHHHHHHOSLLSOHHHOssOHHHHO...\n....OHHHHHOrrrrrSOHOsrrrOHOO....\n....OHHHHOsLLEEELSOSLLEEEOooo...\n....OHHHHOLLEEEEELSLLEEEEoLLso..\n....OHHHHOLLEWWEELLLLEWWoLSSSso.\n.....OHHHOLLEEIIILLLLEEIoLSSSso.\n.....OHHHOLLLEiEELLLLLEioLSSSso.\n.....OHHHOLLLLiLLLLLLtLioLSSSso.\n......OHHHObBBbLLLMMMMMboLSSSso.\n......OHHHOLLLLLLLMmmmMSoLSSSso.\n.......OHHHOLLLLLLLMMMSSoLSSSso.\n........OHHOooSSSSSSSSSsoLSSSso.\n.........OO.ooooSSSSSsoooLSSSso.\n..........oosoTTTSSSTT7SoLSSso..\n.......oooLLSsoTTTTTTT7uoLSSso..\n.....ooLLLSSSSsoTTTTTT7osSSSso..\n....oLLSSSSSSsoTTTTTTT7uosSso...\n...oLSSSSSSsso.T.T.T.7.u.oso....\n..oLSSSSsssooTTTTTTTT7uu@.o.....\n.oLSSSSsooou7TTTTTTTT7uu@.......\noLSSSSso.@uu7TTTTTTTT7uu@.......\noLSSSso..@uu7TTTTTTTT7uu@.......\nosSSSso.@uu7TTTTTTTT7uu@o.......\n.ossso..o@777777777777@a#.......\n..ooo...o@uuuuuuuuuuuu@a#.......\n........#AAaPAaPAaPAaPAa#.......\n........#AAaPAaPAaPAaPAa#.......\n........#AAAAAAAAAAAAAAa#.......\n.........#AAAAAoAAAAAAA#........\n...........osSSSSSsoso..........\n...........oosSSSSSso...........\n...........oKooKKKKoo...........\n..........oKkoKkkkKKo...........\n.........oKkoKkkKKKxKo..........\n.........oKKoKKKKKKxxo..........\n.........oXXoXXXXXXXXo..........\n..........ooooooooooo..........."],[2,29,24,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,47,".........oSSSo....\n........oSSSSSo...\n.....oSSVVSSSVVSo.\n...oSSVVVSSSVVvSo.\n...oNvVVVRRVVVvNo.\n...oNvVVVRRVVVvNo.\n..oeeRRRRRRRRRReeo\n.o.e.R.R.R.R.R.e.o\n.oNNvVVVRRVVVvNNo.\n.oNNvVVVRRVVVvNNo.\n.oNNvVVVRRVVVvNNo.\n.oNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo..\n.ovvvvvvvvvvvvo...\n.oNNNNNNNNNNNNo..."],[4,35,58,".oCCCCCCCCCCCCCo.\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCCCCCCCCCCCCCQo\n.oCCCCCoCCCCCCCo.\n...oQCCCCCQoQo...\n...ooQCCCCCQo....\n...ocoQCCCCQo....\n...oQCoQCCCQo....\n....oQQoQQQo.....\n.....oooooo......"],[5,36,68,"..oFFoFFFFo..\n.oFfoFfffFFo.\noFfoFffFFF9Fo\noFFoFFFFFF88o\noggoggggggggo\n.ooooooooooo."],[6,52,16,".................OO....\n................O55OO..\n...............O55553O.\n..............O5555332O\n..............O5553321O\n.............O5435321O.\n.............O543322O..\n............O543332O...\n............O433321O...\n...........O543321O....\n..........O543321O.....\n..........O23321O......\n.........O22222O.......\n.........O4322O........\n........O5332O.........\n.......O24321O.........\n.......O4OO1O..........\n......O5332O...........\n.....O2OO2O............\n.....O2OOO.............\n....O221OO.............\n....O211O..............\n...O211O...............\n..O221O................\n..O21O.................\n.O211O.................\nO221O..................\nO21O...................\n.OO...................."],[7,52,40,".LLs.\nLSSSs\nLSSSs\nLSSSs\nLSSSs\nLSSSs"]],"hx":[54,42],"ang":-0.95,"len":28,"glow":0},"rise4":{"p":"player","L":[[1,28,24,".............OOOOO............\n..........OOOHHHHHOOOO........\n........OOHHHHHHHHHHHHOO......\n......OOHHHHHHHHHHHHHHHdO.....\n.....OHHHHHhJJGGGGJJhHdddO....\n....OHHHHhJGGJJJJJJGGJhHddO...\n....OHHHhJJJHHHHHHHHJJJhHddO..\n...OHHHhhhHHHHHHHHHHHhhhHHddO.\n..OHHHHHhHHHHHHHHHHHHHhHHHdddO\n..OHHHHHHHHHHHHHHHHHHHHHHHHddO\n..OHHHHHHHHHHHHHHHHHHHHHHHHddO\n.OHHHHHHHHHOOHHHHHHHHHHHHHHHHO\n.OHHHHHHHHOssOHHHHHOOHHHHHHOO.\n.OHHHHHHHOSLLSOHHHOssOHHHHO...\n..OHHHHHOrrrrrSOHOsrrrOHOO....\n..OHHHHOsLLEEELSOSLLEEEOooo...\n..OHHHHOLLEWWEELSLLEWWEoLLso..\n..OHHHHOLLEWWIILLLLEWWoLSSSso.\n...OHHHOLLEEIIILLLLEEIoLSSSso.\n...OHHHOLLLEiEELLLLLEioLSSSso.\n...OHHHOLLLLiLLLLLLtLioLSSSso.\n....OHHHObBBbLLLLLLLSboLSSSso.\n....OHHHOLLLLLLLmMMmSSoLSSSso.\n.....OHHHOLLLLLLLLLSSSoLSSSso.\n......OHHOooSSSSSSSSSsoLSSso..\n.......OO.ooooSSSSSsoooLSSso..\n........oosoSTTTSSSTT7oLSSso..\n.......oLLSsoTTTTTTT7uoLSSso..\n.....ooLSSSSsoTTTTTT7osSSSso..\n....oLLSSSSsoTTTTTTT7uosSso...\n...oLSSSSSsoTTTTTTTT7uuoso....\n..oLSSSSsso7TTTTTTTT7uu@o.....\n.oLSSSSsoou7TTTTTTTT7uu@......\n.oLSSSso@uu7TTTTTTTT7uu@......\noLSSSso@uu7TTTTTTTT7uu@.......\noLSSSso@uu7TTTTTTTT7uu@o......\nosSSSsoo@777777777777@a#......\n.ossso.o@uuuuuuuuuuuu@a#......\n..ooo..#AAaPAaPAaPAaPAa#......\n.......#AAaPAaPAaPAaPAa#......\n.......#AAAAAAAAAAAAAAa#......\n........#AAAAAoAAAAAAA#.......\n..........osSSSSSsoso.........\n..........oosSSSSSso..........\n..........oKooKKKKoo..........\n.........oKkoKkkkKKo..........\n........oKkoKkkKKKxKo.........\n........oKKoKKKKKKxxo.........\n........oXXoXXXXXXXXo.........\n.........ooooooooooo.........."],[2,28,24,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,47,"........oSSSo....\n.......oSSSSSo...\n....oSSVVSSSVVSo.\n...oSSVVVSSSVVvSo\n..oNvVVVRRVVVvNo.\n..oNvVVVRRVVVvNo.\n.oeeRRRRRRRRRReeo\n.oeeRRRRRRRRRReeo\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\n.ovvvvvvvvvvvvo..\n.oNNNNNNNNNNNNo.."],[4,35,58,".oCCCCCCCCCCCCCo.\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCCCCCCCCCCCCCQo\n.oCCCCCoCCCCCCCo.\n...oQCCCCCQoQo...\n...ooQCCCCCQo....\n...ocoQCCCCQo....\n...oQCoQCCCQo....\n....oQQoQQQo.....\n.....oooooo......"],[5,36,68,"..oFFoFFFFo..\n.oFfoFfffFFo.\noFfoFffFFF9Fo\noFFoFFFFFF88o\noggoggggggggo\n.ooooooooooo."],[6,51,11,"..OO.....\n.O55OOO..\n.O55532O.\nO5553321O\nO555332O.\n.O55332O.\n.O43331O.\n.O43321O.\n.O43321O.\n.O43321O.\n.O4332O..\n.O4332O..\n.O4332O..\n.O2331O..\n.O2221O..\n.O4231O..\n.O432O...\n.O432O...\n.O232O...\n.O4OOO...\n.O432O...\n.OO31O...\n.OOOOO...\n.O2OO....\n.O21O....\n.O21O....\n.O21O....\n.O21O....\n.O21O....\n.O21O....\nO221O....\nO221O....\nO21O.....\n.OO......"],[7,51,40,".LLs.\nLSSSs\nLSSSs\nLSSSs\nLSSSs\nLSSSs"]],"hx":[53,42],"ang":-1.5,"len":28,"glow":0},"rise5":{"p":"player","L":[[1,28,25,"............OOOOO............\n.........OOOHHHHHOOOO........\n.......OOHHHHHHHHHHHHOO......\n.....OOHHHHHHHHHHHHHHHdO.....\n....OHHHHHhJJGGGGJJhHdddO....\n...OHHHHhJGGJJJJJJGGJhHddO...\n...OHHHhJJJHHHHHHHHJJJhHddO..\n..OHHHhhhHHHHHHHHHHHhhhHHddO.\n.OHHHHHhHHHHHHHHHHHHHhHHHdddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\nOHHHHHHHHHOOHHHHHHHHHHHHHHHHO\nOHHHHHHHHOssOHHHHHOOHHHHHHOO.\nOHHHHHHHOSLLSOHHHOssOHHHHO...\n.OHHHHHOrrrrrSOHOsrrrOHOO....\n.OHHHHOsLLEEELSOSLLEEEOsso...\n.OHHHHOLLEWWEELSLLEWWEsSso...\n.OHHHHOLLEWWIILLLLEWWISSso...\n..OHHHOLLEEIIILLLLEEIISSso...\n..OHHHOLLLEiEELLLLLEiESSso...\n..OHHHOLLLLiLLLLLLtLiSSSso...\n...OHHHObBBbLLLLLLLSbBBbo....\n...OHHHOLLLLLLLmMMmSSSso.....\n....OHHHOLLLLLLLLLSSSSso.....\n.....OHHOooSSSSSSSSSsoo......\n......OO.ooooSSSSSsooo.o.....\n........osoSTTTSSSTT7Sosoo...\n.......oLSsoTTTTTTTT7oLSLso..\n......oLSSSsoTTTTTTToLSSSSso.\n.....oLSSSsoTTTTTTTToLSSSSso.\n....oLSSSso.T.T.T.T.oLSSSSso.\n...oLSSSso7TTTTTTTT7osSSSso..\n..oLSSSsou7TTTTTTTT7uosSso...\n..oLSSsouu7TTTTTTTT7uuoso....\n.oLSSSsouu7TTTTTTTT7uu@o.....\n.oLSSSsouu7TTTTTTTT7uu@o.....\n.osSSSso@777777777777@a#.....\n..osssoo@uuuuuuuuuuuu@a#.....\n...ooo.#AAaPAaPAaPAaPAa#.....\n.......#AAaPAaPAaPAaPAa#.....\n.......#AAAAAAAAAAAAAAa#.....\n........#AAAAAoAAAAAAA#......\n..........osSSSSSso##........\n..........oooKKKKoo..........\n.........oKoKkkkKKo..........\n........oKoKkkKKKxKo.........\n........oKoKKKKKKxxo.........\n........oXoXXXXXXXXo.........\n.........oooooooooo.........."],[2,27,25,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,48,".......oSSSo.....\n......oSSSSSo....\n...oSSVVSSSVVSo..\n..oSSVVVSSSVVvSo.\n..oNvVVVRRVVVvNo.\n..oNvVVVRRVVVvNo.\n.oeeRRRRRRRRRReeo\n.e.R.R.R.R.R.e.o.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\n.ovvvvvvvvvvvvo..\n.oNNNNNNNNNNNNo.."],[4,35,59,".oCCCCCCCCCCCCCo.\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCCCCCCCCCCCCCQo\n.oCCCCCoCCCCCCCo.\n...oQCCCCCQooo...\n...ooQCCCCQo.....\n...oQoQCCCQo.....\n....oQoQQQo......\n.....ooooo......."],[5,36,68,"..oFoFFFFo..\n.oFoFfffFFo.\noFoFffFFF9Fo\noFoFFFFFF88o\nogoggggggggo\n.oooooooooo."],[6,50,25,"..........OOO....\n.........O555OOO.\n.........O555322O\n........O5555321O\n........O555332O.\n........O545321O.\n........O53332O..\n.......O543321O..\n.......O54332O...\n.......O53321O...\n.......O4332O....\n......O54331O....\n......O2332O.....\n......O2221O.....\n.....O5422O......\n.....O5332O......\n.....O4321O......\n....O2OO2O.......\n....O53OOO.......\n....O432O........\n...O2OO1O........\n...O2OOO.........\n...O211O.........\n..O221O..........\n..O211O..........\n..O21O...........\n.O221O...........\n.O21O............\n.O21O............\nO221O............\nO21O.............\n.OO.............."],[7,49,51,"..s...\n.LSLs.\nLSSSSs\nLSSSSs\nLSSSSs\nsSSSs.\n.sSs.."]],"hx":[52,54],"ang":-1.2,"len":28,"glow":0},"skl0":{"p":"player","L":[[1,26,26,"............OOOOO.............\n.........OOOHHHHHOOOO.........\n.......OOHHHHHHHHHHHHOO.......\n.....OOHHHHHHHHHHHHHHHdO......\n....OHHHHHhJJGGGGJJhHdddO.....\n...OHHHHhJGGJJJJJJGGJhHddO....\n...OHHHhJJJHHHHHHHHJJJhHddO...\n..OHHHhhhHHHHHHHHHHHhhhHHddO..\n.OHHHHHhHHHHHHHHHHHHHhHHHdddO.\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO.\n.OHHHHHHHHHHHHHHHHHHHHHHHoooO.\nOHHHHHHHHHOOHHHHHHHHHHHHoLLso.\nOHHHHHHHHOssOHHHHHOOHHHoLSSSso\nOHHHHHHHOSLLSOHHHOssOHHoLSSSso\n.OHHHHHOrrrrrSOHOsrrrOHoLSSSso\n.OHHHHOsLLEEELSOSLLEEEOoLSSSso\n.OHHHHOLLEEEEELSLLEEEEsoLSSSso\n.OHHHHOLLEWWEELLLLEWWESoLSSSso\n..OHHHOLLEEIIILLLLEEIISoLSSSso\n..OHHHOLLLEiEELLLLLEiESoLSSSso\n..OHHHOLLLLiLLLLLLtLiSSoLSSSso\n...OHHHObBBbLLLLLLLSbBBoLSSSso\n...OHHHOLLLLLLLLMMSSSSsoLSSso.\n....OHHHOLLLLLLLLLSSSSoLSSSso.\n.....OHHOooSSSSSSSSSsoLSSSso..\n......OOo.oooSSSSSsoooLSSSso..\n.......osoSSTTTSSSTToLSSSso...\n......oLSso7TTTTTTTToLSSso....\n.....oLSSSsoTTTTTTTosSSSso....\n....oLSSSso7TTTTTTTTosSso.....\n....oLSSSso.T.T.T.T.7osoo.....\n...oLSSSsouu7TTTTTTTT7ou@.....\n...oLSSso@uu7TTTTTTTT7uu@.....\n..oLSSSso@uu7TTTTTTTT7uu@.....\n..oLSSSso@uu7TTTTTTTT7uu@.....\n..osSSSso@uu7TTTTTTTT7uu@.....\n...ossso#A@777777777777@o.....\n....ooo.#A@uuuuuuuuuuuu@o.....\n........#AAaPAaPAaPAaPAa#.....\n........#AAaPAaPAaPAaPAa#.....\n........#AAAAAAAAAAAAAAa#.....\n.........#AAAAAoAAAAAAA#o.....\n..........#oKKKKo#oKKKKoo.....\n..........oKkkkKKoKkkkKKo.....\n.........oKkkKKKxKokKKKxKo....\n.........oKKKKKKxxoKKKKxxo....\n.........oXXXXXXXXoXXXXXXo....\n..........ooooooooooooooo....."],[2,25,26,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,34,49,"......oSSSo......\n.....oSSSSSo.....\n..oSSVVSSSVVSo...\n.oSSVVVSSSVVvSo..\n.oNvVVVRRVVVvNo..\n.oNvVVVRRVVVvNo..\noeeRRRRRRRRRReeo.\no.e.R.R.R.R.R.e.o\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n..ovvvvvvvvvvvvo.\n..oNNNNNNNNNNNNo."],[4,34,60,".oCCCCCCCCCCCCCo.\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCCCCCCCCCCCCCQo\n.oCCCCCoCCCCCCCoo\n..oQCCCCQoocCCCQo\n...oQCCCQooQCCCQo\n....oQQQo..oQQQo.\n.....ooo....ooo.."],[5,35,68,"..oFFFFo.oFFFFo..\n.oFfffFFoFfffFFo.\noFffFFF9FofFFF9Fo\noFFFFFF88oFFFF88o\noggggggggoggggggo\n.ooooooooooooooo."],[6,49,9,".O6O....\nO555O6O.\nO555325O\n5555321O\nO555621O\nO555321O\nO54332O.\nO54332O.\nO54332O.\nO54332O.\nO54332O.\nO54331O.\n.O2231O.\n.O2221O.\n.O4331O.\n.O4331O.\n.O432O..\n.O2O2O..\n.O43OO..\n.O532O..\n.O2O2O..\n.O2OOO..\n.O22OO..\n.O221O..\n.O221O..\n.O221O..\n.O221O..\n.O221O..\n.O221O..\n.O221O..\n.O221O..\n.O211O..\n..OOO..."],[7,50,37,".LLs.\nLSSSs\nLSSSs\nLSSSs\nLSSSs\nLSSSs"]],"hx":[52,39],"ang":-1.56,"len":27,"glow":1},"skl1":{"p":"player","L":[[1,26,25,"............OOOOO.............\n.........OOOHHHHHOOOO.........\n.......OOHHHHHHHHHHHHOO.......\n.....OOHHHHHHHHHHHHHHHdO......\n....OHHHHHhJJGGGGJJhHdddO.....\n...OHHHHhJGGJJJJJJGGJhHddO....\n...OHHHhJJJHHHHHHHHJJJhHddO...\n..OHHHhhhHHHHHHHHHHHhhhHHddO..\n.OHHHHHhHHHHHHHHHHHHHhHHHdddO.\n.OHHHHHHHHHHHHHHHHHHHHHHHoooO.\n.OHHHHHHHHHHHHHHHHHHHHHHoLLso.\nOHHHHHHHHHOOHHHHHHHHHHHoLSSSso\nOHHHHHHHHOssOHHHHHOOHHHoLSSSso\nOHHHHHHHOSLLSOHHHOssOHHoLSSSso\n.OHHHHHOrrrrrSOHOsrrrOHoLSSSso\n.OHHHHOsLLEEELSOSLLEEEOoLSSSso\n.OHHHHOLLEEEEELSLLEEEEsoLSSSso\n.OHHHHOLLEWWEELLLLEWWESoLSSSso\n..OHHHOLLEEIIILLLLEEIISoLSSSso\n..OHHHOLLLEiEELLLLLEiESoLSSSso\n..OHHHOLLLLiLLLLLLtLiSSoLSSSso\n...OHHHObBBbLLLLLLLSbBBoLSSso.\n...OHHHOLLLLLLLLMMSSSSoLSSSso.\n....OHHHOLLLLLLLLLSSSSoLSSso..\n.....OHHOooSSSSSSSSSsoLSSSso..\n......OOo.oooSSSSSsoooLSSso...\n.......osoSSTTTSSSTToLSSSso...\n......oLSso7TTTTTTTToLSSso....\n.....oLSSSsoTTTTTTTosSSSso....\n....oLSSSso7TTTTTTTTosSso.....\n....oLSSSso.T.T.T.T.7osoo.....\n...oLSSSsouu7TTTTTTTT7ou@.....\n...oLSSso@uu7TTTTTTTT7uu@.....\n..oLSSSso@uu7TTTTTTTT7uu@.....\n..oLSSSso@uu7TTTTTTTT7uu@.....\n..osSSSso@uu7TTTTTTTT7uu@.....\n...ossso#A@777777777777@o.....\n....ooo.#A@uuuuuuuuuuuu@o.....\n........#AAaPAaPAaPAaPAa#.....\n........#AAaPAaPAaPAaPAa#.....\n........#AAAAAAAAAAAAAAa#.....\n.........#AAAAAoAAAAAAAoo.....\n..........osSSSSsoosSSSso.....\n...........oKKKKoooKKKKoo.....\n..........oKkkkKKoKkkkKKo.....\n.........oKkkKKKxKokKKKxKo....\n.........oKKKKKKxxoKKKKxxo....\n.........oXXXXXXXXoXXXXXXo....\n..........ooooooooooooooo....."],[2,25,25,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,34,48,"......oSSSo......\n.....oSSSSSo.....\n..oSSVVSSSVVSo...\n.oSSVVVSSSVVvSo..\n.oNvVVVRRVVVvNo..\n.oNvVVVRRVVVvNo..\noeeRRRRRRRRRReeo.\no.e.R.R.R.R.R.e.o\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n..ovvvvvvvvvvvvo.\n..oNNNNNNNNNNNNo."],[4,34,59,".oCCCCCCCCCCCCCo.\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCCCCCCCCCCCCCQo\n.oCCCCCoCCCCCCCoo\n..oQCCCCQoocCCCQo\n...ocCCCQoocCCCQo\n...oQCCCQooQCCCQo\n....oQQQo..oQQQo.\n.....ooo....ooo.."],[5,35,68,"..oFFFFo.oFFFFo..\n.oFfffFFoFfffFFo.\noFffFFF9FofFFF9Fo\noFFFFFF88oFFFF88o\noggggggggoggggggo\n.ooooooooooooooo."],[6,47,7,"...6.O..\n.OOOO26.\nO5553225\nO555332O\nO555362O\nO555331O\n.O43331O\n.O53331O\n.O54331O\n.O54331O\n.O54331O\n.O54331O\n.O54331O\n..O2231O\n..O2231O\n..O4331O\n..O5331O\n..O53OOO\n..O2O31O\n..O5331O\n..O53OOO\n...OOOOO\n...OO11O\n...O211O\n...O211O\n...O211O\n...O211O\n...O21O.\n...O21O.\n...O211O\n...O221O\n...O221O\n....OOO."],[7,50,35,".LLs.\nLSSSs\nLSSSs\nLSSSs\nLSSSs\nLSSSs"]],"hx":[52,37],"ang":-1.62,"len":27,"glow":1},"skl2":{"p":"player","L":[[0,31,10,"....O..................\n..6O2OO................\n..O3361O...............\n.O55325O...............\n55553321O..............\nO55563321O.............\n.O5553322O.............\n..O5443321O............\n...O5433321O...........\n....O543332O...........\n.....O543221O..........\n......O522221O.........\n.......O22332O.........\n........O5433OO........\n.........O54OO1O.......\n..........O2O32O.......\n...........O53OOO......\n............O2OO1O.....\n.............O221O.....\n..............O211O....\n...............O211O...\n...............O2211O..\n................O221O..\n.................O221O.\n..................O221O\n...................O21O\n....................OO."],[1,26,19,"..............OOOOO............\n...........OOOHHHHHOOOO........\n.........OOHHHHHHHHHHHHOO......\n.......OOHHHHHHHHHHHHHHHdO.....\n......OHHHHHhJJGGGGJJhHdddO....\n.....OHHHHhJGGJJJJJJGGJhHddO...\n.....OHHHhJJJHHHHHHHHJJJhHddO..\n....OHHHhhhHHHHHHHHHHHhhhHHddO.\n...OHHHHHhHHHHHHHHHHHHHhHHHdddO\n...OHHHHHHHHHHHHHHHHHHHHHHHHddO\n...OHHHHHHHHHHHHHHHHHHHHHHHHddO\n..OHHHHHHHHHOOHHHHHHHHHHHHHHHHO\n..OHHHHHHHHOssOHHHHHOOHHoooHOO.\n..OHHHHHHHOSLLSOHHHOssOoLLso...\n...OHHHHHOrrrrrSOHOsrroLSSSso..\n...OHHHHOsLLEEELSOSLLEoLSSSso..\n...OHHHHOLLEEEEELSLLEEosSSSso..\n...OHHHHOLLEWWEELLLLEWWoLSSso..\n....OHHHOLLEEIIILLLLEEIoLSSso..\n....OHHHOLLLEiEELLLLLEiosSSSso.\n....OHHHOLLLLiLLLLLLtLiSoLSSso.\n.....OHHHObBBbLLLMMMMMbBoLSSso.\n.....OHHHOLLLLLLLMmmmMSSoLSSso.\n......OHHHOLLLLLLLMMMSSSoLSSSso\n.......OHHOooSSSSSSSSSsoLSSSso.\n........OOo.oooSSSSSsoooLSSSso.\n.........osoSSTTTSSSTToLSSSso..\n........oLSso7TTTTTTTToLSSSso..\n..ooo..oLSSSsoTTTTTTTosSSSso...\n.oLLsooLSSSso7TTTTTTTTosSso....\noLSSSLLSSSSso.T.T.T.T.uoso.....\noLSSSSSSSSso7TTTTTTTT7uuo......\nosSSSSSSSsou7TTTTTTTT7uu@......\n.osSSSSSsouu7TTTTTTTT7uu@......\n..osSSSso@uu7TTTTTTTT7uu@......\n...osSsoo@uu7TTTTTTTT7uu@......\n....oso.#A@777777777777@o......\n.....o..#A@uuuuuuuuuuuu@o......\n........#AAaPAaPAaPAaPAa#......\n........#AAaPAaPAaPAaPAa#......\n........#AAAAAAAAAAAAAAa#......\n.........#AAAAAoAAAAAAAoo......\n..........ossoKKKKooSSSSso.....\n...........ooKkkkKKoKKKKoo.....\n...........oKkkKKKxKokkKKo.....\n...........oKKKKKKxxoKKKxKo....\n...........oXXXXXXXXoKKKxxo....\n............ooooooooXXXXXXo....\n..................oooooooo....."],[2,27,19,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,42,".......oSSSo.....\n......oSSSSSo....\n...oSSVVSSSVVSo..\n..oSSVVVSSSVVvSo.\n..oNvVVVRRVVVvNo.\n..oNvVVVRRVVVvNo.\n.oeeRRRRRRRRRReeo\n.e.R.R.R.R.R.e.o.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\n.ovvvvvvvvvvvvo..\n.oNNNNNNNNNNNNo.."],[4,34,53,".oCCCCCCCCCCCCCo..\noCCQcCQcCQcCQcCQo.\noCCQcCQcCQcCQcCQo.\noCCQcCQcCQcCQcCQo.\noCCQcCQcCQcCQcCQo.\noCCQcCQcCQcCQcCQo.\noCCCCCCCCCCCCCCQo.\n.oCCCCCoCCCCCCCoo.\n..oQQCCCCCQoCCCCQo\n...ooQQCCCQoCCCCQo\n.....ooQQQooQCCCQo\n.......ooo..oQQQo.\n.............ooo.."],[5,37,61,"..oFFFFo........\n.oFfffFFoFFFFo..\noFffFFF9FoffFFo.\noFFFFFF88oFFF9Fo\noggggggggoFFF88o\n.ooooooooggggggo\n.......oooooooo."]],"hx":[51,34],"ang":-2.25,"len":26,"glow":1},"skl3":{"p":"player","L":[[1,29,25,".................OOOOO.............\n..............OOOHHHHHOOOO.........\n............OOHHHHHHHHHHHHOO.......\n..........OOHHHHHHHHHHHHHHHdO......\n.........OHHHHHhJJGGGGJJhHdddO.....\n........OHHHHhJGGJJJJJJGGJhHddO....\n........OHHHhJJJHHHHHHHHJJJhHddO...\n.......OHHHhhhHHHHHHHHHHHhhhHHddO..\n......OHHHHHhHHHHHHHHHHHHHhHHHdddO.\n......OHHHHHHHHHHHHHHHHHHHHHHHHddO.\n......OHHHHHHHHHHHHHHHHHHHHHHHHddO.\n.....OHHHHHHHHHOOHHHHHHHHHHHHHHHHO.\n.....OHHHHHHHHOssOHHHHHOOHHHHHHOO..\n.....OHHHHHHHOSLLSOHHHOssOHHHHO....\n......OHHHHHOrrrrrSOHOsrrrOHOO.....\n......OHHHHOsLLEEELSOSLLEEEOsso....\n......OHHHHOLLEEEEELSLLEEEEsSso....\n......OHHHHOLLEWWEELLLLEWWESSso....\n.......OHHHOLLEEIIILLLLEEIISSso....\n.......OHHHOLLLEiEELLLLLEiESSso....\n.......OHHHOLLLLiLLLLLLtLiSSSso....\n........OHHHObBBbLLLMMMMMbBBbo.....\n........OHHHOLLLLLLLMmmmMSSso......\n.........OHHHOLLLLLLLMMMSSSso......\n..........OHHOooSSSSSSSSSsoo.......\n...........OOooSooSSSSSsoooo.......\n........ooooosoSTTTSSSTT7oLso......\n....ooooLLLLLSsoTTTTTTTToLSSso.....\n...oLLLLSSSSSSSsoTTTTTTosSSSSso....\n..oLSSSSSSSSSSsoTTTTTTT7osSSSso....\n.oLSSSSSSSssssoT.T.T.T.u.osSSSsoo..\n.oLSSSssssooooTTTTTTTT7uu@osSSSLso.\noLSSSsoooo@uu7TTTTTTTT7uu@.osSSSSso\noLSSSso..@uu7TTTTTTTT7uu@...oLSSSso\nosSSSso.#@uu7TTTTTTTT7uu@...osSSSso\n.ossso.#A@uu7TTTTTTTT7uu@....ossso.\n..ooo..#A@777777777777@@......ooo..\n.......#A@uuuuuuuuuuuu@o...........\n.......#AAaPAaPAaPAaPAa#...........\n.......#AAaPAaPAaPAaPAa#...........\n.....oooAAAAAAAAAAAAAAa#...........\n....osssoAAAAAoAAAAAAAo............\n...osSSSSSoossSSSSSSSSso...........\n...oKKKKoSSSoosssoKKKKoo...........\n..oKkkkKKossoooooKkkkKKo...........\n.oKkkKKKxKoo...oKkkKKKxKo..........\n.oKKKKKKxxo....oKKKKKKxxo..........\n.oXXXXXXXXo....oXXXXXXXXo..........\n..oooooooo......oooooooo..........."],[2,33,25,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,38,48,"..........oSSSo...\n.........oSSSSSo..\n.....oSSVVSSSVVSo.\n....oSSVVVSSSVVvSo\n....oNvVVVRRVVVvNo\n...oNvVVVRRVVVvNo.\n..oeeRRRRRRRRRReeo\n..e.R.R.R.R.R.e.o.\n.oNNvVVVRRVVVvNNo.\n.oNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo..\noNNvVVVRRVVVvNNo..\noNNvVVVRRVVVvNNo..\novvvvvvvvvvvvo....\noNNNNNNNNNNNNo...."],[4,32,59,".....oCCCCCCCCCCCCCo.\n....oCCQcCQcCQcCQcCQo\n....oCCQcCQcCQcCQcCQo\n....oCCQcCQcCQcCQcCQo\n....oCCQcCQcCQcCQcCQo\n....oCCQcCQcCQcCQcCQo\n..oooCCCCCCCCCCCCCCQo\n.occcoCCCCCoCCCCCCCo.\nocCCCCCooQQCCCCCCCCQo\nocCCCCCCCooQQQCCCCCQo\noQCCCQQQQoooooQQCCCQo\n.oQQQoooo.....ooQQQo.\n..ooo...........ooo.."],[5,30,68,"..oFFFFo........oFFFFo..\n.oFfffFFo......oFfffFFo.\noFffFFF9Fo....oFffFFF9Fo\noFFFFFF88o....oFFFFFF88o\noggggggggo....oggggggggo\n.oooooooo......oooooooo."],[6,58,56,".OO...........................\nO22OO.........................\nO1222O........................\n.O1122OO......................\n..OO1122OO....................\n....O11222OO..................\n.....OO11O22OO................\n.......O1OO345OO..............\n........OOO33O45OO............\n.........OO1O33452OO..........\n...........OO2332225OO........\n............OO22223455OO......\n..............O123334455OO....\n...............O1223334455OO..\n................OO1233334555O.\n..................O1223355555O\n...................OO22335555O\n.....................O123335O.\n......................O12233O.\n.......................O112O..\n........................OOO..."],[7,57,55,".Ss...\nSSSLs.\nsSSSSs\n.LSSSs\n.sSSSs\n..sss."]],"hx":[60,58],"ang":0.55,"len":28,"glow":0},"skl4":{"p":"player","L":[[1,28,27,".................OOOOO............\n..............OOOHHHHHOOOO........\n............OOHHHHHHHHHHHHOO......\n..........OOHHHHHHHHHHHHHHHdO.....\n.........OHHHHHhJJGGGGJJhHdddO....\n........OHHHHhJGGJJJJJJGGJhHddO...\n........OHHHhJJJHHHHHHHHJJJhHddO..\n.......OHHHhhhHHHHHHHHHHHhhhHHddO.\n......OHHHHHhHHHHHHHHHHHHHhHHHdddO\n......OHHHHHHHHHHHHHHHHHHHHHHHHddO\n......OHHHHHHHHHHHHHHHHHHHHHHHHddO\n.....OHHHHHHHHHOOHHHHHHHHHHHHHHHHO\n.....OHHHHHHHHOssOHHHHHOOHHHHHHOO.\n.....OHHHHHHHOSLLSOHHHOssOHHHHO...\n......OHHHHHOrrrrrSOHOsrrrOHOO....\n......OHHHHOsLLEEELSOSLLEEEOsso...\n......OHHHHOLLEWWEELSLLEWWEsSso...\n......OHHHHOLLEWWIILLLLEWWISSso...\n.......OHHHOLLEEIIILLLLEEIISSso...\n.......OHHHOLLLEiEELLLLLEiESSso...\n.......OHHHOLLLLiLLLLLLtLiSSSso...\n........OHHHObBBbLLLLLLLSbBBbo....\n........OHHHOLLLLLLLmMMmSSSso.....\n.........OHHHOLLLLLLLLLSSSSso.....\n..........OHHOooSSSSSSSSSsoo......\n...........OOooSooSSSSSsoo.o......\n..........ooosoSTTTSSSTT7Soso.....\n.......oooLLLSsoTTTTTTTT7oLSso....\n....oooLLLSSSSSsoTTTTTTToLSSSso...\n...oLLLSSSSSSSsoTTTTTTTosSSSsoo...\n..oLSSSSSSSsssoTTTTTTTT7osSSSLso..\n.oLSSSSSsssooo7TTTTTTTT7uosSSSSso.\n.oLSSSssooouu7TTTTTTTT7uu@oLSSSso.\noLSSSsoo..@uu7TTTTTTTT7uu@osSSSso.\noLSSSso..#@uu7TTTTTTTT7uu@.ossso..\nosSSSso.#A@uu7TTTTTTTT7uu@..ooo...\n.ossso..#A@777777777777@@.........\n..ooo...#A@uuuuuuuuuuuu@o.........\n.......o#AAaPAaPAaPAaPAa#.........\n......osoAAaPAaPAaPAaPAa#.........\n.....osSoAAAAAAAAAAAAAAa#.........\n.....oKKKoAAAAA#AAAAAAA#..........\n....oKkkkKKoso#ooKkkkKKo..........\n...oKkkKKKxKooooKkkKKKxKo.........\n...oKKKKKKxxo..oKKKKKKxxo.........\n...oXXXXXXXXo..oXXXXXXXXo.........\n....oooooooo....oooooooo.........."],[2,32,27,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,38,50,".........oSSSo...\n........oSSSSSo..\n....oSSVVSSSVVSo.\n...oSSVVVSSSVVvSo\n...oNvVVVRRVVVvNo\n...oNvVVVRRVVVvNo\n.oeeRRRRRRRRRReeo\n.oeeRRRRRRRRRReeo\n.oNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\novvvvvvvvvvvvo...\noNNNNNNNNNNNNo..."],[4,33,61,"....oCCCCCCCCCCCCCo.\n...oCCQcCQcCQcCQcCQo\n...oCCQcCQcCQcCQcCQo\n...oCCQcCQcCQcCQcCQo\n..ooCCQcCQcCQcCQcCQo\n.ocoCCQcCQcCQcCQcCQo\nocCoCCCCCCCCCCCCCCQo\nocCCoCCCCCoCCCCCCCo.\noQCCCCQQoooQQQCCCQo.\n.oQQQQoooo.oooQQQo..\n..oooo........ooo..."],[5,31,68,"..oFFFFo......oFFFFo..\n.oFfffFFo....oFfffFFo.\noFffFFF9Fo..oFffFFF9Fo\noFFFFFF88o..oFFFFFF88o\noggggggggo..oggggggggo\n.oooooooo....oooooooo."],[6,55,57,".OO..................\nO22O.................\nO122OO...............\n.O1122O..............\n..O1122O.............\n...O1122O............\n....O1122OO..........\n.....O11222O.........\n......O1OOO5OO.......\n.......OOO3322O......\n........O23OO45OO....\n.........O2O33452O...\n..........O2333225OO.\n...........O23225555O\n............O2325555O\n............O1233555O\n.............O12335O.\n..............O1223O.\n...............O12O..\n................OO..."],[7,54,56,".Ss...\nSSSLs.\nsSSSSs\n.LSSSs\n.sSSSs\n..sss."]],"hx":[57,59],"ang":0.72,"len":20,"glow":0},"skl5":{"p":"player","L":[[1,29,25,"............OOOOO............\n.........OOOHHHHHOOOO........\n.......OOHHHHHHHHHHHHOO......\n.....OOHHHHHHHHHHHHHHHdO.....\n....OHHHHHhJJGGGGJJhHdddO....\n...OHHHHhJGGJJJJJJGGJhHddO...\n...OHHHhJJJHHHHHHHHJJJhHddO..\n..OHHHhhhHHHHHHHHHHHhhhHHddO.\n.OHHHHHhHHHHHHHHHHHHHhHHHdddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\n.OHHHHHHHHHHHHHHHHHHHHHHHHddO\nOHHHHHHHHHOOHHHHHHHHHHHHHHHHO\nOHHHHHHHHOssOHHHHHOOHHHHHHOO.\nOHHHHHHHOSLLSOHHHOssOHHHHO...\n.OHHHHHOrrrrrSOHOsrrrOHOO....\n.OHHHHOsLLEEELSOSLLEEEOsso...\n.OHHHHOLLEWWEELSLLEWWEsSso...\n.OHHHHOLLEWWIILLLLEWWISSso...\n..OHHHOLLEEIIILLLLEEIISSso...\n..OHHHOLLLEiEELLLLLEiESSso...\n..OHHHOLLLLiLLLLLLtLiSSSso...\n...OHHHObBBbLLLLLLLSbBBbo....\n...OHHHOLLLLLLLmMMmSSSso.....\n....OHHHOLLLLLLLLLSSSSso.....\n.....OHHOooSSSSSSSSSsoo......\n......OO.ooooSSSSSsooo.o.....\n.......oosoSTTTSSSTT7Soso....\n......oLLSsoTTTTTTT7uoLSso...\n....ooLSSSSsoTTTTTT7oLSSSso..\n...oLLSSSSsoTTTTTTT7oLSSSso..\n..oLSSSSSsoTTTTTTTT7oLSSSso..\n.oLSSSSsso7TTTTTTTT7oLSSSso..\noLSSSSsoou7TTTTTTTT7osSSSSso.\noLSSSso@uu7TTTTTTTT7uosSSSSso\noLSSSsouu7TTTTTTTT7uu@oLSSSso\noLSSSsouu7TTTTTTTT7uu@osSSSso\nosSSSso@777777777777@a#ossso.\n.osssoo@uuuuuuuuuuuu@a#.ooo..\n..ooo.#AAaPAaPAaPAaPAa#......\n......#AAaPAaPAaPAaPAa#......\n......#AAAAAAAAAAAAAAa#......\n.......oAAAAAoAAAAAAA#.......\n......osSoosSSSSSSSso........\n......oKKKKossoKKKKoo........\n.....oKkkkKKooKkkkKKo........\n....oKkkKKKxoKkkKKKxKo.......\n....oKKKKKKxoKKKKKKxxo.......\n....oXXXXXXXoXXXXXXXXo.......\n.....oooooooooooooooo........"],[2,28,25,"...........OOOOOOOOOO..........\n.........OOYYYYYYYYYYOO........\n.......OOYYYyyyYYYYYYZZOO......\n......OYYYyyyyyYYYYYYZZZZO.....\n.....OYYyyyyyyyYYYYYYZZZZzO....\n....OYYYYYYYZZZZZZZYYZZZZzzO...\n...OYYYYYYZZZyyyyyyZZZZZZzzzO..\n...OYYYYYZZyyyyyyyyyyZZZZzzzO..\n..OYYYYYZZyyyyyyyyyyyyZZZzzzzO.\n.OOYYYYYZyyyyyyyyyyyyyyZZzzzzO.\nOYYYYYYYYYYYYYYYYYYYYYZZZZZZZZO\n.OZZZZZZZZzzzzzzzzzzzzzzzzzzzO.\n..OOOOOOOOOOOOOOOOOOOOOOOOOOO.."],[3,35,48,"........oSSSo....\n.......oSSSSSo...\n....oSSVVSSSVVSo.\n...oSSVVVSSSVVvSo\n..oNvVVVRRVVVvNo.\n..oNvVVVRRVVVvNo.\n.oeeRRRRRRRRRReeo\n.oeeRRRRRRRRRReeo\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\n.oNNvVVVRRVVVvNNo\noNNvVVVRRVVVvNNo.\noNNvVVVRRVVVvNNo.\n.ovvvvvvvvvvvvo..\n.oNNNNNNNNNNNNo.."],[4,35,59,".oCCCCCCCCCCCCCo.\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCQcCQcCQcCQcCQo\noCCCCCCCCCCCCCCQo\n.oCCCCCoCCCCCCCo.\nocCooQCCCCCCCQo..\nocCCCoQQCCCCCQo..\noQCCCQooQQCCCQo..\n.oQQQoo.ooQQQo...\n..ooo.....ooo...."],[5,33,68,"..oFFFFo..oFFFFo..\n.oFfffFFooFfffFFo.\noFffFFF9oFffFFF9Fo\noFFFFFF8oFFFFFF88o\nogggggggoggggggggo\n.oooooooooooooooo."],[6,52,46,"...........................OO..\n.........................OO55O.\n......................OOO5555O.\n....................OO55455555O\n..................OO5544355333O\n................OO254433333322O\n..............OO52233333322221O\n............OO5442233322211OOO.\n.........OOO52O33322211OOOO....\n.......OO22O33O32211OOO........\n.....OO222OO32O1OOOO...........\n..OOO22211OOOOOO...............\n.O2221111OOO...................\nO22111OOO......................\nO11OOO.........................\n.OO............................"],[7,51,56,".SSs..\nSSSSs.\nsSSSSs\n.LSSSs\n.sSSSs\n..sss."]],"hx":[54,59],"ang":-0.35,"len":27,"glow":0},"npc_weapon_a":{"p":"weapon","L":[[1,23,25,"...............OOOOOOO.................\n............OOOHHHHHHHOOO..............\n...........OHHHHHHHHHHHHHOO............\n.........OOHHHHHHhhhhHHHHddOO..........\n........OHHHHhJJGGGGGGJhHHdddO.........\n.......OHHHHhJJJJhhhhJGGJhHdddO........\n......OHHHHhJJhHHHHHHHHhJhhHddO........\n......OHHHhhhHHHHHHHHHHHHhhHHddO.......\n.....OHHHHHhHHHHHHHHHHHHHHHHHHddO......\n.....OHHHHHHHHHHHHHHHHHHHHHHHHddO......\n.....OHHHHHHHHHHHHHHHHHHHHHHHHddO......\n.....OHHHHHHHHOsOHHHHOOHHHHHHHHHO......\n.....OHHHHHOOOSLSOHHOssOHHOOHHHO.......\n.....OHHHHOoLSLLLSOOSLLsOOssOOHO.......\n.....OHHHO.orrrrrLSSLLrrrrSso.O........\n.....OHHO.oLLLEEELLLLLLEEESSso.........\n......OO..oLLEWWEELLLLEWWESSso.........\n..........oLLEWWIILLLLEWWISSso.........\n..........oLLEEIIILLLLEEIISSso.........\n..........oLLLEiEELLLLLEiESSso.........\n..........oLLLLiLLLLLLtLiSSSso.........\n...........obBBbLLLLLLLSbBBbo..........\n........ooooLLLLLrrmMMmrrSso...OO......\n.......oOOOVoddHHHHHHHHHHddo..OkkO.....\n......oOVVVVVoodHHHHHHHHdoo..OxkkO.....\n......oOVVVVVTTooddddddoooo@.OxkkO.....\n.....oOTTTTTTTTTRRRSSSRR7@Vu@OxkkO.....\n.....oOTTTTTTTTTTTTTTTTT@VTTVOxkkOOOOO.\n.....oOTTTTTTTTTTTTTTTT@uOOOOOxeeRRRRRO\n....oOaauuuuuuu7TTTTTTTTOeeeeeeeeRRRRRO\n....oOaauuuuuuu7TVTTTVTTOeeeeeeeeRRRRRO\n...oOaaA@VTuu@u7TVTTTVTT7OOOONTTVVOOOO.\n...oOaa#VTTTu@u7TTTTTTTT7uu@ONTTVVO....\n...oOaa#VTTTu@NNNNNNNNNNNNNoONTTVVO....\n..oOaaA#VTTTu@NNNNNNNNNNNNNoONTTVVO....\n..oOaaA@uTTTu@u7TTTTTTTT7uu@ONTTVVO....\n..oOaaAA@uuu@@777777777777@pONTTVVO....\n.oOaaAAAA@@@o@uuuuuuuuuuuu@#ONTTVVO....\n.oOaaAAAAAAA#VTTTu@AA@VTTTu@ONTTVVO....\n.oOaaAAAAAAA#VTTTu@AA#VTTTu@ONTTVVO....\noOaaAAAAAAAA#VTTTu@AA#VTTTu@ONTTVVO....\noOaaAAAAAAAA#VTTTu@AA#VTTTu@ONTTVVO....\noOaaAAAAAAAA#VTTTu@AA#VTTTu@ONTTVVO....\n.oOaaAAAAAAAoKKKKo#AAoKKKKooONTTVVO....\n..oOOaaaaaaoKkkkKKoaoKkkkKKoONNTVVO....\n...ooOaaaaoKkkKKKxKoKkkKKKxKoONTVO.....\n.....oOOOOoKKKKKKxxoKKKKKKxxooOTO......\n......oooooXXXXXXXXoXXXXXXXXooOTO......\n..........ooooooooooooooooooo.OTO......\n...........oooooooo.oooooooo...O......."]]},"npc_weapon_b":{"p":"weapon","L":[[1,23,25,"...............OOOOOOO.................\n............OOOHHHHHHHOOO..............\n...........OHHHHHHHHHHHHHOO............\n.........OOHHHHHHhhhhHHHHddOO..........\n........OHHHHhJJGGGGGGJhHHdddO.........\n.......OHHHHhJJJJhhhhJGGJhHdddO........\n......OHHHHhJJhHHHHHHHHhJhhHddO........\n......OHHHhhhHHHHHHHHHHHHhhHHddO.......\n.....OHHHHHhHHHHHHHHHHHHHHHHHHddO......\n.....OHHHHHHHHHHHHHHHHHHHHHHHHddO......\n.....OHHHHHHHHHHHHHHHHHHHHHHHHddO......\n.....OHHHHHHHHOsOHHHHOOHHHHHHHHHO......\n.....OHHHHHOOOSLSOHHOssOHHOOHHHO.......\n.....OHHHHOoLSLLLSOOSLLsOOssOOHO.......\n.....OHHHO.oLLLLLLSSLLLSssSso.O........\n.....OHHO.oLLLLLLLLLLLLLSSSSso.........\n......OO..oLLLLLLLLLLLLLSSSSso.........\n..........oLLEEEEELLLLEEEESSso.........\n..........oLLELLLELLLLELSESSso.........\n..........oLLLLLLLLLLLLLSSSSso.........\n..........oLLLLLLLLLLLtLSSSSso.........\n...........obBBbLLLLLLLSbBBbo..........\n........ooooLLLLLrrmMMmrrSso...OO......\n.......oOOOVoddHHHHHHHHHHddo..OkkO.....\n......oOVVVVVoodHHHHHHHHdoo..OxkkO.....\n......oOVVVVVTTooddddddoooo@.OxkkO.....\n.....oOTTTTTTTTTRRRSSSRR7@Vu@OxkkO.....\n.....oOTTTTTTTTTTTTTTTTT@VTTVOxkkOOOOO.\n.....oOTTTTTTTTTTTTTTTT@uOOOOOxeeRRRRRO\n....oOaauuuuuuu7TTTTTTTTOeeeeeeeeRRRRRO\n....oOaauuuuuuu7TVTTTVTTOeeeeeeeeRRRRRO\n...oOaaA@VTuu@u7TVTTTVTT7OOOONTTVVOOOO.\n...oOaa#VTTTu@u7TTTTTTTT7uu@ONTTVVO....\n...oOaa#VTTTu@NNNNNNNNNNNNNoONTTVVO....\n..oOaaA#VTTTu@NNNNNNNNNNNNNoONTTVVO....\n..oOaaA@uTTTu@u7TTTTTTTT7uu@ONTTVVO....\n..oOaaAA@uuu@@777777777777@pONTTVVO....\n.oOaaAAAA@@@o@uuuuuuuuuuuu@#ONTTVVO....\n.oOaaAAAAAAA#VTTTu@AA@VTTTu@ONTTVVO....\n.oOaaAAAAAAA#VTTTu@AA#VTTTu@ONTTVVO....\noOaaAAAAAAAA#VTTTu@AA#VTTTu@ONTTVVO....\noOaaAAAAAAAA#VTTTu@AA#VTTTu@ONTTVVO....\noOaaAAAAAAAA#VTTTu@AA#VTTTu@ONTTVVO....\n.oOaaAAAAAAAoKKKKo#AAoKKKKooONTTVVO....\n..oOOaaaaaaoKkkkKKoaoKkkkKKoONNTVVO....\n...ooOaaaaoKkkKKKxKoKkkKKKxKoONTVO.....\n.....oOOOOoKKKKKKxxoKKKKKKxxooOTO......\n......oooooXXXXXXXXoXXXXXXXXooOTO......\n..........ooooooooooooooooooo.OTO......\n...........oooooooo.oooooooo...O......."]]},"npc_smith_a":{"p":"smith","L":[[1,27,25,"...........OOOOOOOO.............................\n........OOOHHHHHHHHOOO........OOOOOOOOOOOOOOO...\n......OOHHHHHHHHHHHHHHO......OcccccccccccccCCO..\n.....OHHHHHHhhhhhHHHHHdOO...OOcccccccccccccCCOO.\n....OHHHHhJGGGGGGGGJhHdddO.OcccccccccccccccCCCCO\n...OHHHHJJJJhhHHhhJGJhHdddOOCCCCCCCCCCCCCCCQQQQO\n..OHHHhhJJHHHHHHHHHhJhhHdddOCCCCCCCCCCCCCCCQQQQO\n.OHHHHhhhHHHHHHHHHHHHhhHHddOcccccccccccccccQQQQO\n.OHHHHHhHHHHHHHHHHHHHHHHHHdOCCCCCCCCCCCCCCCQQQQO\n.OHHHHHHHHHHHHHHHHHHHHHHHHdOCCCCCCCCCCCCCCCQQQQO\nOHHHHHHHHHHHHHHHHHHHHHHHHHdOCCCCCCCCCCCCCCCQQQQO\nOHHHHHHHHOLLOHHOOSsOHHOOOHHOCCCCCCCCCCCCCCCQQQQO\nOHHHHHHHOSLLSOOrrrrrOOso.OHOQQQQQQQQQQQQQQQQQQQO\nOHHHHHOOLLLLLSSLLLLSssSso.O.OOQQQQQQQQQQQQQQQOO.\n.OHHHO.orrrrrLLLLLrrrrSso....OQQQQQQQQQQQQQQQO..\n.OHHO.oLLLEEELLLLLLEEESSso....OOOOOOOOOOOOOOO...\n..OO..oLLEWWEELLLLEWWESSso.....OGJJdO...........\n......oLLEWWIILLLLEWWISSso.....OGJJdO...........\n......oLLEEIIILLLLEEIISSso....OGJJdO............\n......oLLLEiEELLLLLEiOSSso....OGJdO.............\n......oLLLLOddddddtdOSSSsO...OGJJdO.............\n.......obBOHLLLLLLLSOHHHHHO.OGJJdO..............\n.......oLLLLLLLOMmMSSSsHHHHOOGJJdO..............\n........OLLLLLLLHHSSSSsHHHHOGJJdO...............\n........OJHSSSSSSSSSsHHHJHHOGJJdO...............\n.......OHJHHHSSSSSsJHHHHJoOGJJdO................\n......oOHJHHHHJHHHHJHooooLOGJJdO................\n.....oLLOJHHHHJHHHHJoLLLLOGJJdO.................\n....oLSSOJHHHHJHHHHoLSSSSOGJdOo.................\n....oLSSSOdddddddddoLSSSSOdddOo.................\n...oLSSSSsOOOddddddosSSSSSOOOso.................\n...oLSSSsoTTOdddddddosssssssoo..................\n..oLSSSSsoTTTOdddddddooooooo....................\n..oLSSSsoTTTTTOOOOOOOOOTT@......................\n..osSSSSsoTTTTTVVVTTTTTTT@......................\n...oLSSSsoTTTTTVVVTTTTTTT@......................\n...osSSSsoTTTTTVVVTTTTTTT@......................\n....osssoTTTTTVVVVVTTTTTT@......................\n.....oooAaaap@....#Aaaap@.......................\n.......#Aaaap#....#Aaaap#.......................\n.......#Aaaap#....#Aaaap#.......................\n.......#Aaaap#....#Aaaap#.......................\n.......#Aaaap#....#Aaaap#.......................\n.......oxxxx#o....oxxxx#o.......................\n......oxKKKxxo...oxKKKxxo.......................\n.....oxKKxxxDxo.oxKKxxxDxo......................\n.....oxxxxxxDDo.oxxxxxxDDo......................\n.....oXXXXXXXXo.oXXXXXXXXo......................\n......oooooooo...oooooooo......................."]]},"npc_smith_b":{"p":"smith","L":[[1,27,25,"...........OOOOOOOO.............................\n........OOOHHHHHHHHOOO........OOOOOOOOOOOOOOO...\n......OOHHHHHHHHHHHHHHO......OcccccccccccccCCO..\n.....OHHHHHHhhhhhHHHHHdOO...OOcccccccccccccCCOO.\n....OHHHHhJGGGGGGGGJhHdddO.OcccccccccccccccCCCCO\n...OHHHHJJJJhhHHhhJGJhHdddOOCCCCCCCCCCCCCCCQQQQO\n..OHHHhhJJHHHHHHHHHhJhhHdddOCCCCCCCCCCCCCCCQQQQO\n.OHHHHhhhHHHHHHHHHHHHhhHHddOcccccccccccccccQQQQO\n.OHHHHHhHHHHHHHHHHHHHHHHHHdOCCCCCCCCCCCCCCCQQQQO\n.OHHHHHHHHHHHHHHHHHHHHHHHHdOCCCCCCCCCCCCCCCQQQQO\nOHHHHHHHHHHHHHHHHHHHHHHHHHdOCCCCCCCCCCCCCCCQQQQO\nOHHHHHHHHOLLOHHOOSsOHHOOOHHOCCCCCCCCCCCCCCCQQQQO\nOHHHHHHHOSLLSOOrrrrrOOso.OHOQQQQQQQQQQQQQQQQQQQO\nOHHHHHOOLLLLLSSLLLLSssSso.O.OOQQQQQQQQQQQQQQQOO.\n.OHHHO.oLLLLLLLLLLLSSSSso....OQQQQQQQQQQQQQQQO..\n.OHHO.oLLLLLLLLLLLLLSSSSso....OOOOOOOOOOOOOOO...\n..OO..oLLLLLLLLLLLLLSSSSso.....OGJJdO...........\n......oLLEEEEELLLLEEEESSso.....OGJJdO...........\n......oLLELLLELLLLELSESSso....OGJJdO............\n......oLLLLLLLLLLLLLSSSSso....OGJdO.............\n......oLLLLLddddddtdOSSSsO...OGJJdO.............\n.......obBOHLLLLLLLSOHHHHHO.OGJJdO..............\n.......oLLLLLLLOMmMSSSsHHHHOOGJJdO..............\n........OLLLLLLLHHSSSSsHHHHOGJJdO...............\n........OJHSSSSSSSSSsHHHJHHOGJJdO...............\n.......OHJHHHSSSSSsJHHHHJoOGJJdO................\n......oOHJHHHHJHHHHJHooooLOGJJdO................\n.....oLLOJHHHHJHHHHJoLLLLOGJJdO.................\n....oLSSOJHHHHJHHHHoLSSSSOGJdOo.................\n....oLSSSOdddddddddoLSSSSOdddOo.................\n...oLSSSSsOOOddddddosSSSSSOOOso.................\n...oLSSSsoTTOdddddddosssssssoo..................\n..oLSSSSsoTTTOdddddddooooooo....................\n..oLSSSsoTTTTTOOOOOOOOOTT@......................\n..osSSSSsoTTTTTVVVTTTTTTT@......................\n...oLSSSsoTTTTTVVVTTTTTTT@......................\n...osSSSsoTTTTTVVVTTTTTTT@......................\n....osssoTTTTTVVVVVTTTTTT@......................\n.....oooAaaap@....#Aaaap@.......................\n.......#Aaaap#....#Aaaap#.......................\n.......#Aaaap#....#Aaaap#.......................\n.......#Aaaap#....#Aaaap#.......................\n.......#Aaaap#....#Aaaap#.......................\n.......oxxxx#o....oxxxx#o.......................\n......oxKKKxxo...oxKKKxxo.......................\n.....oxKKxxxDxo.oxKKxxxDxo......................\n.....oxxxxxxDDo.oxxxxxxDDo......................\n.....oXXXXXXXXo.oXXXXXXXXo......................\n......oooooooo...oooooooo......................."]]},"npc_loot_a":{"p":"loot","L":[[1,28,25,"...........OOOOO..............\n........OOOHHHHHOOOO..........\n......OOHHHHHHHHHHHHOO........\n....OOHHHHHHHHHHHHHHHdO.......\n...OHHHHHhJGGGGGJJhHdddO......\n..OHHHHhJGGJJhhJJGGJhHddO.....\n..OHHHhJJhHHHHHHHHJJJhHddO....\n.OHHHhhhHHHHHHHHHHHhhhHHddO...\nOHHHHHhHHHHHHHHHHHHHHHHHddO...\nOHHHHHHHHHHHHHHHHHHHHHHHHddO..\nOHHHHHHHHHHHHHHHHHHHHHHHHddO..\nOHHHHHHHOOOHHHHHHHOOOOHHHHHO..\nOHHHHHHOSSSOHHHHOOssssOHHHO...\nOHHHHHOSLLLSOHHOSSSSSSsOHO....\nOHHHHOorrrrrrOOSLrrrrrsoO.....\nOHHHOoLrLEEELrrLrLEEESrso.....\n.OHO.orLEWWEELrrLEWWESSro.....\n..O..orLEWWIILrrrEWWOOOOOOOOOO\n.....orLEEIIILLrLEEIOVVVRRRRRO\n.....orLLEiEELLrLLEiOVVVRRRRRO\n.....orrLLiLLLrLrtLiOVVVRNNNRO\n......obBBbLLrLLLrSbOVVVRRRRRO\n......oLLrrrLLmMMmSSOVVVRNNNRO\n.......oLLLLLLLLLSSSOVVVRRRRRO\n........ooSSSSSSSSSsOVVVRNNNRO\n.......@.oooSSSSSsooOVVVRRRRRO\n......ouoSSTTTSSSTVVONNNeeeeeO\n.....oLTuoVVTTTTTVV@ONNNeeeeeO\n....oLTTTu@VVTTTVV@uOOOOOOOOOO\n....oLTTu@VVVTTTVVV@uTTTuo@...\n...oLTTTu@VVVTTTVVVV@uTTTLu@..\n...oLTTu@NVVVTTTVVVVN@uTTTTu@.\n..oLTTTu@NVVVTTTVVVVNNoLTTTu@.\n..oLTTTu@NVVVTTTVVVVNN@uTTTu@.\n..oLTTTu@NVVVTTTVVVVNNo@uuu@..\n..@uTTTu@u7TTTTTTTT7uu@.@@@...\n...@uuu@@777777777777@........\n....@@@o@uuuuuuuuuuuu@o.......\n.......#Aaaap@..@Aaaap#.......\n.......#Aaaap#..#Aaaap#.......\n.......#Aaaap#..#Aaaap#.......\n.......#Aaaap#..#Aaaap#.......\n.......#Aaaap#..#Aaaap#.......\n.......oxxxx#o..oxxxx#o.......\n......oxKKKxxo.oxKKKxxo.......\n.....oxKKxxxDxoxKKxxxDxo......\n.....oxxxxxxDDoxxxxxxDDo......\n.....oXXXXXXXXoXXXXXXXXo......\n......oooooooo.oooooooo......."]]},"npc_loot_b":{"p":"loot","L":[[1,28,25,"...........OOOOO..............\n........OOOHHHHHOOOO..........\n......OOHHHHHHHHHHHHOO........\n....OOHHHHHHHHHHHHHHHdO.......\n...OHHHHHhJGGGGGJJhHdddO......\n..OHHHHhJGGJJhhJJGGJhHddO.....\n..OHHHhJJhHHHHHHHHJJJhHddO....\n.OHHHhhhHHHHHHHHHHHhhhHHddO...\nOHHHHHhHHHHHHHHHHHHHHHHHddO...\nOHHHHHHHHHHHHHHHHHHHHHHHHddO..\nOHHHHHHHHHHHHHHHHHHHHHHHHddO..\nOHHHHHHHOOOHHHHHHHOOOOHHHHHO..\nOHHHHHHOSSSOHHHHOOssssOHHHO...\nOHHHHHOSLLLSOHHOSSSSSSsOHO....\nOHHHHOoLrrrrrOOSLLrrrrsoO.....\nOHHHOoLrLLLLLrrLrLLSSSrso.....\n.OHO.orLLLLLLLrrLLLSSSSro.....\n..O..orLEEEEELrrrEEEOOOOOOOOOO\n.....orLELLLELLrLELSOVVVRRRRRO\n.....orLLLLLLLLrLLLSOVVVRRRRRO\n.....orrLLLLLLrLrtLSOVVVRNNNRO\n......obBBbLLrLLLrSbOVVVRRRRRO\n......oLLrrrLLmMMmSSOVVVRNNNRO\n.......oLLLLLLLLLSSSOVVVRRRRRO\n........ooSSSSSSSSSsOVVVRNNNRO\n.......@.oooSSSSSsooOVVVRRRRRO\n......ouoSSTTTSSSTVVONNNeeeeeO\n.....oLTuoVVTTTTTVV@ONNNeeeeeO\n....oLTTTu@VVTTTVV@uOOOOOOOOOO\n....oLTTu@VVVTTTVVV@uTTTuo@...\n...oLTTTu@VVVTTTVVVV@uTTTLu@..\n...oLTTu@NVVVTTTVVVVN@uTTTTu@.\n..oLTTTu@NVVVTTTVVVVNNoLTTTu@.\n..oLTTTu@NVVVTTTVVVVNN@uTTTu@.\n..oLTTTu@NVVVTTTVVVVNNo@uuu@..\n..@uTTTu@u7TTTTTTTT7uu@.@@@...\n...@uuu@@777777777777@........\n....@@@o@uuuuuuuuuuuu@o.......\n.......#Aaaap@..@Aaaap#.......\n.......#Aaaap#..#Aaaap#.......\n.......#Aaaap#..#Aaaap#.......\n.......#Aaaap#..#Aaaap#.......\n.......#Aaaap#..#Aaaap#.......\n.......oxxxx#o..oxxxx#o.......\n......oxKKKxxo.oxKKKxxo.......\n.....oxKKxxxDxoxKKxxxDxo......\n.....oxxxxxxDDoxxxxxxDDo......\n.....oXXXXXXXXoXXXXXXXXo......\n......oooooooo.oooooooo......."]]},"npc_potion_a":{"p":"potion","L":[[1,26,25,"............OOOOOOOO.................\n.........OOOHHHHHHHHOOO..............\n.......OOHHHHHHHHHHHHHHOO............\n......OHHHHHHhhhhhhHHHHddO...........\n.....OHHHHhJGGGGGGGJhHHdddO..........\n....OHHHHJJGJJhhhhJGGJhHdddO.........\n...OHHHhhJJhHHHHHHHHhJJhHdddO........\n..OHHHHhhhHHHHHHHHHHHHhhHHddO........\n..OHHHHHhHHHHHHHHHHHHHHHHHHddO.......\n..OHHHHHHHHHHHHHHHHHHHHHHHHddO.......\n.OHHHHeHReHHHHHHHHHHHHHHHHHHdO.......\n.OHHHHRRRHHOOHHHHHHHHHHHHHHHHO.......\n.OHHHHHeHHOssOHHHHHOOHHHHHHOO........\n.OHHHHHHHOSLLSOHHHOssOHHHHO..........\n.OHHHHHHOrrrrrSOHOsrrrOHOO...........\n..OHHHHOsLLEEELSOSLLEEEOsso..........\n..OOOHHOLLEWWEELSLLEWWEsSso..........\n.OJJJOOoLLEWWIILLLLEWWISSso..........\nOJJJJHOoLLEEIIILLLLEEIISSso.........f\nOHHHHHOoLLLEiEELLLLLEiESSso........f.\nOHHHJJHOLLLLiLLLLLLtLiSSSso..OOO.....\n.OdJJJHHObBBbLLLLLLLSbBBbo..OeeeO....\n..OHHHHHOLLLLLLLmMMmSSSso...O555O....\n.OJJHHHHOoLLLLLLLLLSSSSso...O555O....\nOJJJHHdO..ooSSSSSSSSSsoo...Of5555O...\nOHHHHHO..@.oooSSSSSsooo@..Offfff55O..\nOHHHJJO.ouoSSTTTSSSTT7ouo@O55ll655O..\n.OdJJJHOLTuo7TTTTTTTToLTLuO5666665O..\n..OHHHHOTTTu@TTTTTTT@uTTTTO5666665O..\n.OJJHHHOTTu@VVVVVVVVV@uTTTOc66666cO..\nOJJJHddOTTu@VVVVVVVVV7@uTTTOcQQQcO...\nOHHHHOOTTu@uVVVVVVVVV7u@uuTTOOOOO....\nOHHHJOOTTu@uVVVVVVVVV7uu@@uuu@.......\n.OdJJJHOTu@uVVVVVVVVV7uu@o@@@........\n..OHHHHOTu@uVVVVVVVVV7uu@o...........\n.OJHHHHOTu@u7TTTTTTTT7uu@no..........\nOJJJHdOuu@@777777777777@nno..........\nOHHHHOo@@V@uuuuuuuuuuuu@nno..........\nOHHHHONNNVVVVVVVVVVVVVVVnno..........\nOdReReNNVVVVVVVVVVVVVVVVVnno.........\n.OOOoNNNVVVVVVVVVVVVVVVVVnno.........\n....oNNNVVVVVVVVVVVVVVVVVnno.........\n....oNNNNNNNNNNNNNNNNNNNNNNo.........\n...oNNNNNNNNNNNNNNNNNNNNNNNNo........\n....oooooooooooooooooooooooo.........\n.......oKkkKKKxKoKkkKKKxKo...........\n.......oKKKKKKxxoKKKKKKxxo...........\n.......oXXXXXXXXoXXXXXXXXo...........\n........oooooooo.oooooooo............"]]},"npc_potion_b":{"p":"potion","L":[[1,26,25,"............OOOOOOOO.................\n.........OOOHHHHHHHHOOO..............\n.......OOHHHHHHHHHHHHHHOO............\n......OHHHHHHhhhhhhHHHHddO...........\n.....OHHHHhJGGGGGGGJhHHdddO..........\n....OHHHHJJGJJhhhhJGGJhHdddO.........\n...OHHHhhJJhHHHHHHHHhJJhHdddO........\n..OHHHHhhhHHHHHHHHHHHHhhHHddO........\n..OHHHHHhHHHHHHHHHHHHHHHHHHddO.......\n..OHHHHHHHHHHHHHHHHHHHHHHHHddO.......\n.OHHHHeHReHHHHHHHHHHHHHHHHHHdO.......\n.OHHHHRRRHHOOHHHHHHHHHHHHHHHHO.......\n.OHHHHHeHHOssOHHHHHOOHHHHHHOO........\n.OHHHHHHHOSLLSOHHHOssOHHHHO..........\n.OHHHHHHOSLLLLSOHOsSSsOHOO...........\n..OHHHHOsLLLLLLSOSLLLSsOsso..........\n..OOOHHOLLLLLLLLSLLLLSSsSso..........\n.OJJJOOoLLEEEEELLLLEEEESSso..........\nOJJJJHOoLLELLLELLLLELSESSso.........f\nOHHHHHOoLLLLLLLLLLLLLSSSSso........f.\nOHHHJJHOLLLLLLLLLLLtLSSSSso..OOO.....\n.OdJJJHHObBBbLLLLLLLSbBBbo..OeeeO....\n..OHHHHHOLLLLLLLmMMmSSSso...O555O....\n.OJJHHHHOoLLLLLLLLLSSSSso...O555O....\nOJJJHHdO..ooSSSSSSSSSsoo...Of5555O...\nOHHHHHO..@.oooSSSSSsooo@..Offfff55O..\nOHHHJJO.ouoSSTTTSSSTT7ouo@O55ll655O..\n.OdJJJHOLTuo7TTTTTTTToLTLuO5666665O..\n..OHHHHOTTTu@TTTTTTT@uTTTTO5666665O..\n.OJJHHHOTTu@VVVVVVVVV@uTTTOc66666cO..\nOJJJHddOTTu@VVVVVVVVV7@uTTTOcQQQcO...\nOHHHHOOTTu@uVVVVVVVVV7u@uuTTOOOOO....\nOHHHJOOTTu@uVVVVVVVVV7uu@@uuu@.......\n.OdJJJHOTu@uVVVVVVVVV7uu@o@@@........\n..OHHHHOTu@uVVVVVVVVV7uu@o...........\n.OJHHHHOTu@u7TTTTTTTT7uu@no..........\nOJJJHdOuu@@777777777777@nno..........\nOHHHHOo@@V@uuuuuuuuuuuu@nno..........\nOHHHHONNNVVVVVVVVVVVVVVVnno..........\nOdReReNNVVVVVVVVVVVVVVVVVnno.........\n.OOOoNNNVVVVVVVVVVVVVVVVVnno.........\n....oNNNVVVVVVVVVVVVVVVVVnno.........\n....oNNNNNNNNNNNNNNNNNNNNNNo.........\n...oNNNNNNNNNNNNNNNNNNNNNNNNo........\n....oooooooooooooooooooooooo.........\n.......oKkkKKKxKoKkkKKKxKo...........\n.......oKKKKKKxxoKKKKKKxxo...........\n.......oXXXXXXXXoXXXXXXXXo...........\n........oooooooo.oooooooo............"]]},"npc_snooze_sit_a":{"p":"snooze","L":[[1,25,4,".............................f.....\n.............................f.....\n............................8f8....\n...........................c8f8c...\n..........................Cc8f8cC..\n.........................CCc888cCC.\n........................CCCc888cCCC\n.........................CCcccccCC.\n..........................CcccccC..\n...........................99999...\n...........................O999....\n...........................OJ9aO...\n...........................OJ9aO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n.............OOOOOOOOOO....OJJaO...\n...........OOJJJJJJJJJJOO..OJJaO...\n..........OJJhhhHHHHhhJJJO.OJJaO...\n.........OJhhHHHHHHHHHHhhJOOJJaO...\n........OJhHHHHHHHHHHHHHHhJOJJaO...\n.......OJhHHHHHHHHHHHHHHHHhJOJaO...\n......OJhHHHHHHHHHHHHHHHHHHhJOaO...\n......OJHdHHHHHHHHHHHHHHHHdHJOaO...\n.....OJHHddHHHHHHHHHHHHHHddHJOaO...\n....OOJHdHHdHHHHHHHHHHHHdHHdJOaO...\n....OJHOOOOOOOLLLSSSSsOOOOOOHJOO...\n....OJHHdHHoLLLLLLLSSSSsoHHdHJOO...\n....OJHdHHoLLLLLLLLLSSSSsoHHdJOO...\n....OJHdHorrrrrLLLLLrrrrSsoHdJOO...\n....OJHdHoLLLLLLLLLLLSSSSsoHdJOO...\n....OJHHoLLLLLLLLLLLLLSSSSsoHJOO...\n....OJHHoLLLLLLLLLLLLLSSSSsoHJOO...\n........oLLEEEEELLLLEEEESSsoJJaO...\n........oLLELLLELLLLELSESSsoJJaO...\n........oLLLLLLLLLLLLLSSSSsoJJaO...\n........oLLLLLLLLLLLtLSSSSsoJJaO...\n.........olllllllllllllllboOJJaO...\n.....OOOOlll5555555555566lOOJJaO...\n....OuuuTTlll55555555566loTOJJaO...\n....OuuuTTlll55555555566lOOOJJaO...\n....OuuuTTllll5558555666lVVOJJaO...\n...OuuuTTTllll5555855666lTTOJJaOO..\n...OuuuTTTTllll55555666lTTTOJJaOO..\n...OuuuTTTTllll55555666lTTTOJJaOO..\n...OuuuTTTTTlll5555566luTTTOJJaO...\n..OuuuTTTTTTlll5555566lOuuuOJJaO...\n..OuuuTTTTTTTlll55566lTTOOOOJJaO...\n..OuuuTTTTTTTlll55566lTTTTTTOJaO...\n..OuuuTTTTTTTllll5666lTTTTTTTOOO...\n.OuuuTTTTTTTTllll5666lTTTTTTTTUUO..\n.OuuuTTTTTTTTTl66666lTTTTTTTTTUUO..\n.OuuuTTTTTTTTTl66666lTTTTTTTTTUUO..\n.OuuuTTTTTTTTTTlllllTTTTTTTTTTUUO..\nOuuuTTTTTTTTTTTTTuTTTTTTTTTTTTTUUO.\nOuuuTTTTTTTTTTTTTuTTTTTTTTTTTTTUUO.\nOuuuTTTTTTTTTTTTTuTTTTTTTTTTTTTUUO.\nOuuuNNNNNNNNNNVVVVVVVNNNNNNNNNNUUO.\nOuuNNNNNNNNNNNVVVVVVVNNNNNNNNNNNUUO\n.OOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOO."]]},"npc_snooze_sit_b":{"p":"snooze","L":[[1,25,4,".............................f.....\n.............................f.....\n............................8f8....\n...........................c8f8c...\n..........................Cc8f8cC..\n.........................CCc888cCC.\n........................CCCc888cCCC\n.........................CCcccccCC.\n..........................CcccccC..\n...........................99999...\n...........................O999....\n...........................OJ9aO...\n...........................OJ9aO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n...........................OJJaO...\n.............OOOOOOOOOO....OJJaO...\n...........OOJJJJJJJJJJOO..OJJaO...\n..........OJJhhhHHHHhhJJJO.OJJaO...\n.........OJhhHHHHHHHHHHhhJOOJJaO...\n........OJhHHHHHHHHHHHHHHhJOJJaO...\n.......OJhHHHHHHHHHHHHHHHHhJOJaO...\n......OJhHHHHHHHHHHHHHHHHHHhJOaO...\n......OJHdHHHHHHHHHHHHHHHHdHJOaO...\n.....OJHHddHHHHHHHHHHHHHHddHJOaO...\n....OOJHdHHdHHHHHHHHHHHHdHHdJOaO...\n....OJHOOOOOOOLLLSSSSsOOOOOOHJOO...\n....OJHHdHHoLLLLLLLSSSSsoHHdHJOO...\n....OJHdHHoLLLLLLLLLSSSSsoHHdJOO...\n....OJHdHorrrrrLLLLLrrrrSsoHdJOO...\n....OJHdHoLLLLLLLLLLLSSSSsoHdJOO...\n....OJHHoLLLLLLLLLLLLLSSSSsoHJOO...\n....OJHHoLLLLLLLLLLLLLSSSSsoHJOO...\n........oLLEEEEELLLLEEEESSsoJJaO...\n........oLLELLLELLLLELSESSsoJJaO...\n........oLLLLLLLLLLLLLSSSSsoJJaO...\n........oLLLLLLLLLLLtLSSSSsoJJaO...\n.........olllllllllllllllboOJJaO...\n.....OOOOlll5555555555566lOOJJaO...\n....OuuuTTlll55555555566loTOJJaO...\n....OuuuTTlll55555555566lOOOJJaO...\n....OuuuTTllll5558555666lVVOJJaO...\n...OuuuTTTllll5555855666lTTOJJaOO..\n...OuuuTTTTllll55555666lTTTOJJaOO..\n...OuuuTTTTllll55555666lTTTOJJaOO..\n...OuuuTTTTTlll5555566luTTTOJJaO...\n..OuuuTTTTTTlll5555566lOuuuOJJaO...\n..OuuuTTTTTTTlll55566lTTOOOOJJaO...\n..OuuuTTTTTTTlll55566lTTTTTTOJaO...\n..OuuuTTTTTTTllll5666lTTTTTTTOOO...\n.OuuuTTTTTTTTllll5666lTTTTTTTTUUO..\n.OuuuTTTTTTTTTl66666lTTTTTTTTTUUO..\n.OuuuTTTTTTTTTl66666lTTTTTTTTTUUO..\n.OuuuTTTTTTTTTTlllllTTTTTTTTTTUUO..\nOuuuTTTTTTTTTTTTTuTTTTTTTTTTTTTUUO.\nOuuuTTTTTTTTTTTTTuTTTTTTTTTTTTTUUO.\nOuuuTTTTTTTTTTTTTuTTTTTTTTTTTTTUUO.\nOuuuNNNNNNNNNNVVVVVVVNNNNNNNNNNUUO.\nOuuNNNNNNNNNNNVVVVVVVNNNNNNNNNNNUUO\n.OOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOOO."]]},"npc_snooze_stand_a":{"p":"snooze","L":[[1,28,0,"..........................f.....\n..........................f.....\n.........................8f8....\n........................c8f8c...\n.......................Cc8f8cC..\n......................CCc888cCC.\n.....................CCCc888cCCC\n......................CCcccccCC.\n.......................CcccccC..\n........................99999...\n........................O999....\n........................OJ9aO...\n........................OJ9aO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n..........OOOOOOOOOO....OJJaO...\n........OOJJJJJJJJJJOO..OJJaO...\n.......OJJhhhHHHHhhJJJO.OJJaO...\n......OJhhHHHHHHHHHHhhJOOJJaO...\n.....OJhHHHHHHHHHHHHHHhJOJJaO...\n....OJhHHHHHHHHHHHHHHHHhJOJaO...\n...OJhHHHHHHHHHHHHHHHHHHhJOaO...\n...OJHdHHHHHHHHHHHHHHHHdHJOaO...\n..OJHHddHHHHHHHHHHHHHHddHJOaO...\n.OOJHdHHdHHHHHHHHHHHHdHHdJOaO...\n.OJHOOOOOOOLLLSSSSsOOOOOOHJOO...\n.OJHHdHHoLLLLLLLSSSSsoHHdHJOO...\n.OJHdHHoLLLLLLLLLSSSSsoHHdJOO...\n.OJHdHorrrrrLLLLLrrrrSsoHdJOO...\n.OJHdHoLLLLLLLLLLLSSSSsoHdJOO...\n.OJHHoLLLLLLLLLLLLLSSSSsoHJOO...\n.OJHHoLLLLLLLLLLLLLSSSSsoHJOO...\n.....oLLEEEEELLLLEEEESSsoJJaO...\n.....oLLELLLELLLLELSESSsoJJaO...\n.....oLLLLLLLLLLLLLSSSSsoJJaO...\n.....oLLLLLLLLLLLtLSSSSsoJJaO...\n......olllllllllllllllboOJJaO...\n....OOlll5555555555566lOOJJaO...\n...Ouuulll55555555566loUOJJaO...\n...Ouuulll55555555566lUUOJJaO...\n...Ouuullll5558555666lOOOJJaO...\n...Ouuullll5555855666lVuOJJaO...\n..OuuuTTllll55555666lTTTOJJaO...\n..OuuuTTllll55555666lTTTOJJaO...\n..OuuuTTTlll5555566luTTTOJJaO...\n..OuuuTTTlll5555566lOuTTOJJaOO..\n..OuuuTTTTlll55566lTTOuuOJJaOO..\n..OuuuTTTTlll55566lTTTOOOJJaOO..\n..OuuuTTTTllll5666lTTTTUOJJaO...\n.OuuuTTTTTllll5666lTTTTTOJJaO...\n.OuuuTTTTTTl66666lTTTTTTOJJaO...\n.OuuuTTTTTTl66666lTTTTTTUOJaO...\n.OuuuTTTTTTTlllllTTTTTTTUUOO....\n.OuuuTTTTTTTTTuTTTTTTTTTUUO.....\n.OuuuTTTTTTTTTuTTTTTTTTTUUO.....\n.OuuuTTTTTTTTTuTTTTTTTTTUUO.....\nOuuuTTTTTTTTTTuTTTTTTTTTTUUO....\nOuuuTTTTTTTTTTuTTTTTTTTTTUUO....\nOuuuTTTTTTTTTTuTTTTTTTTTTUUO....\nOuuuTTTTTTTTTTuTTTTTTTTTTUUO....\nOuuuTTTTTTTTTTuTTTTTTTTTTUUO....\nOuuuTTTTTTTTTTuTTTTTTTTTTUUO....\nOuuuNNNNNNNVVVVVVVNNNNNNNUUO....\nOuuNNNNNNNNVVVVVVVNNNNNNNNUUO...\n.OOOOOOOOOOOOOOOOOOOOOOOOOOO...."]]},"npc_snooze_stand_b":{"p":"snooze","L":[[1,28,0,"..........................f.....\n..........................f.....\n.........................8f8....\n........................c8f8c...\n.......................Cc8f8cC..\n......................CCc888cCC.\n.....................CCCc888cCCC\n......................CCcccccCC.\n.......................CcccccC..\n........................99999...\n........................O999....\n........................OJ9aO...\n........................OJ9aO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n........................OJJaO...\n..........OOOOOOOOOO....OJJaO...\n........OOJJJJJJJJJJOO..OJJaO...\n.......OJJhhhHHHHhhJJJO.OJJaO...\n......OJhhHHHHHHHHHHhhJOOJJaO...\n.....OJhHHHHHHHHHHHHHHhJOJJaO...\n....OJhHHHHHHHHHHHHHHHHhJOJaO...\n...OJhHHHHHHHHHHHHHHHHHHhJOaO...\n...OJHdHHHHHHHHHHHHHHHHdHJOaO...\n..OJHHddHHHHHHHHHHHHHHddHJOaO...\n.OOJHdHHdHHHHHHHHHHHHdHHdJOaO...\n.OJHOOOOOOOLLLSSSSsOOOOOOHJOO...\n.OJHHdHHoLLLLLLLSSSSsoHHdHJOO...\n.OJHdHHoLLLLLLLLLSSSSsoHHdJOO...\n.OJHdHorrrrrLLLLLrrrrSsoHdJOO...\n.OJHdHoLLLLLLLLLLLSSSSsoHdJOO...\n.OJHHoLLLLLLLLLLLLLSSSSsoHJOO...\n.OJHHoLLLLLLLLLLLLLSSSSsoHJOO...\n.....oLLEEEEELLLLEEEESSsoJJaO...\n.....oLLELLLELLLLELSESSsoJJaO...\n.....oLLLLLLLLLLLLLSSSSsoJJaO...\n.....oLLLLLLLLLLLtLSSSSsoJJaO...\n......olllllllllllllllboOJJaO...\n....OOlll5555555555566lOOJJaO...\n...Ouuulll55555555566loUOJJaO...\n...Ouuulll55555555566lUUOJJaO...\n...Ouuullll5558555666lOOOJJaO...\n...Ouuullll5555855666lVuOJJaO...\n..OuuuTTllll55555666lTTTOJJaO...\n..OuuuTTllll55555666lTTTOJJaO...\n..OuuuTTTlll5555566luTTTOJJaO...\n..OuuuTTTlll5555566lOuTTOJJaOO..\n..OuuuTTTTlll55566lTTOuuOJJaOO..\n..OuuuTTTTlll55566lTTTOOOJJaOO..\n..OuuuTTTTllll5666lTTTTUOJJaO...\n.OuuuTTTTTllll5666lTTTTTOJJaO...\n.OuuuTTTTTTl66666lTTTTTTOJJaO...\n.OuuuTTTTTTl66666lTTTTTTUOJaO...\n.OuuuTTTTTTTlllllTTTTTTTUUOO....\n.OuuuTTTTTTTTTuTTTTTTTTTUUO.....\n.OuuuTTTTTTTTTuTTTTTTTTTUUO.....\n.OuuuTTTTTTTTTuTTTTTTTTTUUO.....\nOuuuTTTTTTTTTTuTTTTTTTTTTUUO....\nOuuuTTTTTTTTTTuTTTTTTTTTTUUO....\nOuuuTTTTTTTTTTuTTTTTTTTTTUUO....\nOuuuTTTTTTTTTTuTTTTTTTTTTUUO....\nOuuuTTTTTTTTTTuTTTTTTTTTTUUO....\nOuuuTTTTTTTTTTuTTTTTTTTTTUUO....\nOuuuNNNNNNNVVVVVVVNNNNNNNUUO....\nOuuNNNNNNNNVVVVVVVNNNNNNNNUUO...\n.OOOOOOOOOOOOOOOOOOOOOOOOOOO...."]]},"npc_guard_a":{"p":"guard","L":[[1,26,12,"................................OO..\n...............................OTNO.\n..............................OVTNO.\n..............................OVTNO.\n.............................OVTTNO.\n.............................OVTTNO.\n............................OVVTTNNO\n...........................OVVTTTNNO\n...........................OVVTTTNNO\n............................OOTTTNNO\n.............................OJJaOO.\n.............................OJJaO..\n.............................OJJaO..\n..........OOOOOOOOOOOO.......OJaaO..\n........OOTTTTTTTTTTTuOO.....OJaO...\n......OOTTTTVVVTTTTTTuuuOO..OJJaO...\n.....OTTTVVVVVVTTTTTTuuuuuO.OJJaO...\n....OTTTVVVVVVVTTTTTTuuuuuNOOJJaO...\n...OTTTTTTTTTTTTTTTTTuuuuuNNOJJaO...\n..OTTTTTTTTTTTTTTTTTTuuuuuNNOJJaO...\n..OTTTTTTTTTTTTTTTTTTuuuuuNNOJJaO...\n..OTTTTTTTTTTTTTTTTTTuuuuuNNOJaaO...\n..OTTTTTTTTTTTTTTTTTTuuuuuNNOJaO....\n.OVVVVVVVVVVVVVVVVVVNNNNNNNNOJaO....\nONNNNNNNNNNNNNNNNNNNNNnnnnnOJJaO....\n.OOOOOOOOOOOOOOOOOOOOnnnnnnOJJaOO...\n..OHHHHOOLLLLLSOOSLLSOOOOOOOJJaO....\n..OHHHO.orrrrrLSSLLrrrrSso.OJJaO....\n..OHHO.oLLLEEELLLLLLEEESSsoOJJaO....\n...OO..oLLEWWEELLLLEWWESSsoOJJaO....\n.......oLLEWWIILLLLEWWISSsoOJaO.....\n.......oLLEEIIILLLLEEIISSsoOJaO.....\n.......oLLLEiEELLLLLEiESSsOJJaO.....\n.......oLLLLiLLLLLLtLiSSSsOJJaO.....\n........obBBbLLLLLLLSbBBboOJJaO.....\n........oLLLLLLLmMMmSSSso.OJJaO.....\n.....oooVoLLLLLLLLLSSSSso.OJJaO.....\n....oVVVVVooSSSSSSSSSsoo..OJJaO.....\n....@VVVVVTTooSSSSSsooo@..OJaaO.....\n...@TTTTTTTTTVVVSSSVV7@u@oOJaO......\n...@TTTTTTTTTTTTTTTTT@VTVOJJaO......\n...@TTTTTTTTTTT7TT7T@uTTTOJJaO......\n....@uuuuuuu7TT7TT7TT@uTTOJJaOo.....\n....@uuuuuuu7TT7TT7TT7@uTOJJaOo.....\n....o@VTuu@u7TT7TT7TT7u@uOJJaOo.....\n...ooVTTTu@NNNNNNNNNNNNN@OJJaO......\n...ooVTTTu@NNNNNNNNNNNNNoOJaaO......\n...ooVTTTu@u7TTTTTTTT7uu@OJaO.......\n...o@uTTTu@u7TTTTTTTT7uu@oOaO.......\n....o@uuu@@777777777777@o..O........\n.....o@@@o@uuuuuuuuuuuu@oo..........\n......ooo@TuuuU@@@@TuuuU@o..........\n........o@TuuuU@oo@TuuuU@o..........\n........o@TuuuU@oo@TuuuU@o..........\n........o@TuuuU@oo@TuuuU@o..........\n........o@TuuuU@oo@TuuuU@o..........\n........ooxxxx@ooooxxxx@oo..........\n.......ooxKKKxxoooxKKKxxoo..........\n......ooxKKxxxDxoxKKxxxDxoo.........\n......ooxxxxxxDDoxxxxxxDDoo.........\n......ooXXXXXXXXoXXXXXXXXoo.........\n.......ooooooooooooooooooo..........\n........oooooooo.oooooooo..........."]]},"npc_guard_b":{"p":"guard","L":[[1,26,12,"................................OO..\n...............................OTNO.\n..............................OVTNO.\n..............................OVTNO.\n.............................OVTTNO.\n.............................OVTTNO.\n............................OVVTTNNO\n...........................OVVTTTNNO\n...........................OVVTTTNNO\n............................OOTTTNNO\n.............................OJJaOO.\n.............................OJJaO..\n.............................OJJaO..\n..........OOOOOOOOOOOO.......OJaaO..\n........OOTTTTTTTTTTTuOO.....OJaO...\n......OOTTTTVVVTTTTTTuuuOO..OJJaO...\n.....OTTTVVVVVVTTTTTTuuuuuO.OJJaO...\n....OTTTVVVVVVVTTTTTTuuuuuNOOJJaO...\n...OTTTTTTTTTTTTTTTTTuuuuuNNOJJaO...\n..OTTTTTTTTTTTTTTTTTTuuuuuNNOJJaO...\n..OTTTTTTTTTTTTTTTTTTuuuuuNNOJJaO...\n..OTTTTTTTTTTTTTTTTTTuuuuuNNOJaaO...\n..OTTTTTTTTTTTTTTTTTTuuuuuNNOJaO....\n.OVVVVVVVVVVVVVVVVVVNNNNNNNNOJaO....\nONNNNNNNNNNNNNNNNNNNNNnnnnnOJJaO....\n.OOOOOOOOOOOOOOOOOOOOnnnnnnOJJaOO...\n..OHHHHOOLLLLLSOOSLLSOOOOOOOJJaO....\n..OHHHO.oLLLLLLSSLLLSSsSso.OJJaO....\n..OHHO.oLLLLLLLLLLLLLSSSSsoOJJaO....\n...OO..oLLLLLLLLLLLLLSSSSsoOJJaO....\n.......oLLEEEEELLLLEEEESSsoOJaO.....\n.......oLLELLLELLLLELSESSsoOJaO.....\n.......oLLLLLLLLLLLLLSSSSsOJJaO.....\n.......oLLLLLLLLLLLtLSSSSsOJJaO.....\n........obBBbLLLLLLLSbBBboOJJaO.....\n........oLLLLLLLmMMmSSSso.OJJaO.....\n.....oooVoLLLLLLLLLSSSSso.OJJaO.....\n....oVVVVVooSSSSSSSSSsoo..OJJaO.....\n....@VVVVVTTooSSSSSsooo@..OJaaO.....\n...@TTTTTTTTTVVVSSSVV7@u@oOJaO......\n...@TTTTTTTTTTTTTTTTT@VTVOJJaO......\n...@TTTTTTTTTTT7TT7T@uTTTOJJaO......\n....@uuuuuuu7TT7TT7TT@uTTOJJaOo.....\n....@uuuuuuu7TT7TT7TT7@uTOJJaOo.....\n....o@VTuu@u7TT7TT7TT7u@uOJJaOo.....\n...ooVTTTu@NNNNNNNNNNNNN@OJJaO......\n...ooVTTTu@NNNNNNNNNNNNNoOJaaO......\n...ooVTTTu@u7TTTTTTTT7uu@OJaO.......\n...o@uTTTu@u7TTTTTTTT7uu@oOaO.......\n....o@uuu@@777777777777@o..O........\n.....o@@@o@uuuuuuuuuuuu@oo..........\n......ooo@TuuuU@@@@TuuuU@o..........\n........o@TuuuU@oo@TuuuU@o..........\n........o@TuuuU@oo@TuuuU@o..........\n........o@TuuuU@oo@TuuuU@o..........\n........o@TuuuU@oo@TuuuU@o..........\n........ooxxxx@ooooxxxx@oo..........\n.......ooxKKKxxoooxKKKxxoo..........\n......ooxKKxxxDxoxKKxxxDxoo.........\n......ooxxxxxxDDoxxxxxxDDoo.........\n......ooXXXXXXXXoXXXXXXXXoo.........\n.......ooooooooooooooooooo..........\n........oooooooo.oooooooo..........."]]}}};
  const R17_LOOK = { weapon: 'weapon', smith: 'smith', loot: 'loot', potion: 'potion', snooze: 'snooze', guard: 'guard' };
  const R17_W = R17.W, R17_H = R17.H, R17_AX = R17.AX, R17_AY = R17.AY;
  const R17_IMG = {};
  let r17Scratch = null;

  function r17Bake(frName, fi) {
    const key = frName + '|' + fi;
    const hit = R17_IMG[key];
    if (hit) return hit;
    const F = R17.frames[frName];
    const lay = F.L[fi];
    const rows = lay[3].split('\n');
    const w = rows[0].length, h = rows.length;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    const pal = R17.pal[F.p] || R17.pal.player;
    for (let j = 0; j < h; j++) {
      const row = rows[j];
      for (let i = 0; i < w; i++) {
        const ch = row.charAt(i);
        if (ch === '.') continue;
        const col = pal[ch];
        if (!col) continue;
        x.fillStyle = col;
        x.fillRect(i, j, 1, 1);
      }
    }
    R17_IMG[key] = { c: c, x: lay[1], y: lay[2], w: w, h: h, id: lay[0] };
    return R17_IMG[key];
  }

  function r17LayerOn(F, li, armor, hasWeapon) {
    const id = F.L[li][0];
    if (id === 0 || id === 6 || id === 7) return !!hasWeapon;
    if (id === 2) return !!(armor && armor.head);
    if (id === 3) return !!(armor && armor.body);
    if (id === 4) return !!(armor && armor.legs);
    if (id === 5) return !!(armor && armor.feet);
    return true;   // 1 base
  }

  function r17BlitLayer(ctx, frName, li, sx, footY, flip) {
    const im = r17Bake(frName, li);
    const sy = footY - R17_AY + im.y;
    if (flip >= 0) {
      ctx.drawImage(im.c, sx - R17_AX + im.x, sy);
    } else {
      ctx.save();
      ctx.translate(sx + R17_AX + 1, 0);   // 픽셀 셀 [x,x+1) 반전: 화면 x = sx + AX − px (정확한 42열 거울)
      ctx.scale(-1, 1);
      ctx.drawImage(im.c, im.x, sy);
      ctx.restore();
    }
  }

  function r17DrawFrame(ctx, frName, sx, footY, flip, armor, hasWeapon) {
    const F = R17.frames[frName];
    if (!F) return false;
    for (let i = 0; i < F.L.length; i++) {
      if (!r17LayerOn(F, i, armor, hasWeapon)) continue;
      r17BlitLayer(ctx, frName, i, sx, footY, flip);
    }
    return true;
  }

  /* 프레임 하나를 프레임 좌표(0,0 기준 68×64) 그대로 오프스크린에 합성 — 피격 실루엣 플래시용 */
  function r17ComposeRaw(sc, frName, armor, hasWeapon) {
    const F = R17.frames[frName];
    if (!F) return;
    for (let i = 0; i < F.L.length; i++) {
      if (!r17LayerOn(F, i, armor, hasWeapon)) continue;
      const im = r17Bake(frName, i);
      sc.drawImage(im.c, im.x, im.y);
    }
  }

  function r17Flash(ctx, sx, footY, flip, frName, armor, hasWeapon, alpha, tint) {
    if (alpha <= 0.02) return;
    if (!r17Scratch) { r17Scratch = document.createElement('canvas'); r17Scratch.width = R17_W; r17Scratch.height = R17_H; }
    const sc = r17Scratch.getContext('2d');
    sc.setTransform(1, 0, 0, 1, 0, 0);
    sc.clearRect(0, 0, R17_W, R17_H);
    sc.imageSmoothingEnabled = false;
    r17ComposeRaw(sc, frName, armor, hasWeapon);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = Math.min(1, alpha);
    ctx.filter = tint === 'red' ? 'brightness(0) invert(20%) sepia(100%) saturate(8000%) hue-rotate(340deg)' : 'brightness(0) invert(1)';
    if (flip >= 0) {
      ctx.drawImage(r17Scratch, sx - R17_AX, footY - R17_AY);
    } else {
      ctx.translate(sx + R17_AX + 1, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(r17Scratch, 0, footY - R17_AY);
    }
    ctx.restore();
  }

  /* 애니메이션 시간 → 프레임 이름 (라운드 16 키프레임 타이밍을 그대로 이어받았다) */
  const R17_T_ATK = [0.06, 0.15, 0.25, 0.46, 0.74];
  const R17_T_SKL = [0.22, 0.34, 0.48, 0.68, 0.86];
  function r17Bucket(p, th) {
    for (let i = 0; i < th.length; i++) { if (p < th[i]) return i; }
    return th.length;
  }
  function r17PickFrame(P, t, attackAnim, skillAnim, hurtAnim) {
    if (skillAnim > 0) {
      const p = 1 - Math.min(1, skillAnim / SKL_ANIM);
      return 'skl' + Math.min(5, r17Bucket(p, R17_T_SKL));
    }
    if (attackAnim > 0) {
      const p = 1 - Math.min(1, attackAnim / ATT_ANIM);
      const k = P.attackKind === 'rise' ? 'rise' : 'over';
      return k + Math.min(5, r17Bucket(p, R17_T_ATK));
    }
    if (hurtAnim > 0) return 'hurt';
    if (!P.onGround) return (P.vy || 0) > 40 ? 'fall' : 'jump';
    if ((P.landT || 0) > 0) return 'land';
    if (P.moving) {
      const animT = (P.animT != null ? P.animT : t);
      return 'walk' + (Math.floor(animT * 12) & 3);
    }
    const s = Math.sin(t * 2.3);
    const blink = ((t + 0.9) % 3.7) > 3.48;
    if (blink) return 'idle0b';
    return s > 0.35 ? 'idle1' : 'idle0';
  }

  function drawPlayer(ctx, P, t, hasWeapon, attackAnim, skillAnim, hurtAnim, invulnBlink, camX, pal, armor) {
    const sx = Math.round(P.x - (camX || 0)), footY = Math.round(P.y);
    const f = P.facing >= 0 ? 1 : -1;
    // 바닥 그림자 (점프 높이에 따라 작아진다)
    const shY = (P.onGround ? footY : GY) + 1;
    const shW = P.onGround ? 26 : Math.max(10, Math.round(26 - (GY - footY) * 0.28));
    ellPx(ctx, sx, shY, Math.round(shW / 2), 2, 'rgba(12,20,14,0.26)');
    ellPx(ctx, sx, shY, Math.round(shW / 3.4), 1, 'rgba(8,14,10,0.28)');
    const fr = r17PickFrame(P, t, attackAnim || 0, skillAnim || 0, hurtAnim || 0);
    r17DrawFrame(ctx, fr, sx, footY, f, armor || null, !!hasWeapon);
    // 피격 순간 — 붉은 실루엣 섬광(첫 25%) → 흰 실루엣 잔광(25~55%) + 충격선
    if (hurtAnim > 0) {
      const pr = 1 - Math.min(1, hurtAnim / 0.25);
      const fa = pr < 0.25 ? (0.25 - pr) / 0.25 * 0.5 + 0.4 : (pr < 0.55 ? (0.55 - pr) / 0.3 * 0.45 : 0);
      r17Flash(ctx, sx, footY, f, fr, armor || null, !!hasWeapon, fa, pr < 0.25 ? 'red' : 'white');
      ctx.fillStyle = '#ff8a70';
      ctx.fillRect(sx - 25, footY - 46, 2, 2); ctx.fillRect(sx + 23, footY - 36, 2, 2);
      ctx.fillStyle = '#ffe8e0';
      ctx.fillRect(sx - 26, footY - 30, 2, 2); ctx.fillRect(sx + 24, footY - 24, 2, 2);
    }
    // 무적 반짝임 (캐릭터는 항상 선명하게 유지 — 사라지지 않음)
    if (invulnBlink) {
      const ph = Math.floor(t * 14) % 4;
      ctx.fillStyle = '#bfe6ff';
      ctx.fillRect(sx - 24 + ph * 2, footY - 52, 2, 2);
      ctx.fillRect(sx + 22 - ph * 2, footY - 12, 2, 2);
      ctx.fillStyle = '#fff2a8';
      ctx.fillRect(sx - 25 + ph, footY - 28, 2, 2);
      ctx.fillRect(sx + 22 - ph, footY - 40, 2, 2);
    }
  }

  /* NPC 직업별 글린트 — 시간에 따라 움직이는 1px 반짝임 2개(항상 변화) + 도구 별 반짝임 */
  function r17NpcGlint(ctx, key, ox, oy, t) {
    const pal = ({ weapon: ['#ffffff', '#bfe6ff'], smith: ['#ffd94a', '#ff9a3c'], loot: ['#fff6c8', '#ffe08a'],
                   potion: ['#bfe2ff', '#ffffff'], snooze: ['#e8dcff', '#9fe0ff'], guard: ['#ffffff', '#bfe6ff'] })[key] || ['#ffffff', '#bfe6ff'];
    const m1 = Math.floor(t * 3) % 7, m2 = Math.floor(t * 5) % 6;
    ctx.fillStyle = pal[0]; ctx.fillRect(ox + 13 + (m2 % 2), oy - 36 - m1, 1, 1);
    ctx.fillStyle = pal[1]; ctx.fillRect(ox - 12 - (m1 % 3), oy - 24 - (m2 % 3), 1, 1);
    if (key === 'weapon') {
      const q = (t * 0.55) % 1;
      if (q < 0.22) {
        const gx = ox + 13, gy = oy - 34;
        ctx.fillStyle = '#ffffff'; ctx.fillRect(gx - 2, gy, 5, 1); ctx.fillRect(gx, gy - 2, 1, 5);
      }
    } else if (key === 'smith') {
      const q = (t * 1.7) % 1;
      ctx.fillStyle = (Math.floor(t * 2.2) % 4 === 0) ? '#ffd94a' : '#ff9a3c';
      ctx.fillRect(ox + 18 + Math.round(Math.sin(t * 3) * 1), oy - 42 - Math.round(q * 5), 2, 2);
    } else if (key === 'loot') {
      const q = (t * 0.9) % 1;
      if (q < 0.25) { ctx.fillStyle = '#fff6c8'; ctx.fillRect(ox + 14, oy - 32, 2, 2); ctx.fillRect(ox + 12, oy - 34, 1, 1); }
    } else if (key === 'potion') {
      const b = Math.floor(t * 2) % 4;
      ctx.fillStyle = '#bfe2ff'; ctx.fillRect(ox + 16 - b, oy - 30 - b * 2, 1, 1);
      if (Math.floor(t * 1.3) % 3 === 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(ox + 22, oy - 36, 1, 3); ctx.fillRect(ox + 21, oy - 35, 3, 1); }
    } else if (key === 'snooze') {
      const pulse = 0.5 + 0.5 * Math.sin(t * 3);
      ctx.fillStyle = pulse > 0.6 ? '#e8dcff' : '#9fe0ff';
      ctx.fillRect(ox + 16, oy - 60 - Math.round(pulse * 2), 1, 2);
      ctx.fillRect(ox + 9, oy - 56 + Math.round(pulse * 2), 1, 2);
    } else if (key === 'guard') {
      const q = (t * 0.7) % 1;
      if (q < 0.2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(ox + 10, oy - 44, 1, 3); ctx.fillRect(ox + 9, oy - 43, 3, 1); }
    }
  }

  function r17NpcFrame(key, stand, t) {
    const ph = ({ weapon: 0, smith: 1.1, loot: 2.3, potion: 3.4, snooze: 4.6, guard: 5.2 })[key] || 0;
    const blink = ((t + ph * 0.7) % 3.9) > 3.68;
    let nm = 'npc_' + key;
    if (key === 'snooze') nm += (stand ? '_stand' : '_sit');
    return nm + (blink ? '_b' : '_a');
  }

  function drawNpc(ctx, look, x, footY, t, opt) {
    const key = R17_LOOK[look] || 'guard';
    const stand = !!(opt && opt.stand);
    const ox = Math.round(x), oy = Math.round(footY);
    ellPx(ctx, ox, oy + 1, 12, 2, 'rgba(12,20,14,0.24)');
    r17DrawFrame(ctx, r17NpcFrame(key, stand, t || 0), ox, oy, 1, null, false);
    r17NpcGlint(ctx, key, ox, oy, t || 0);
    if (key === 'snooze' && !stand) drawSnoozeZzz(ctx, ox, oy, t || 0);
    return true;
  }

  global.SL.Art = {
    R, drawSlime, drawShard, drawKing, drawKingFinal, drawShockFx, drawShockMark, drawBossCutscene, drawPlayer, drawNpc, drawNpcProps, drawSnooze,
    drawSky, drawHills, drawGround, drawTownDecor, drawFieldDecor, drawPortalGlow,
    drawItemIcon, drawUiIcon, drawTree, drawBush, drawFlower, THEMES, hash, SLIME_COLORS,
    heroPalette, drawChibi, ATT_ANIM, SKL_ANIM, drawSkillIcon, STICK_ART, drawStickLine,
    NB2, drawNb2, drawNb2Armor, drawSnoozeZzz,
    /* 라운드 17 메이플풍 3/4 SD 정픽셀 스프라이트 (테스트·검증용 공개) */
    R17, R17_LOOK, R17_W, R17_H, R17_AX, R17_AY, r17Bake, r17BakeAll: r17Bake, r17DrawFrame, r17PickFrame, r17Flash, r17NpcFrame, r17NpcGlint,
    r17Frames: Object.keys(R17.frames),
    /* 라운드 18 킹 슬라임 (테스트·검증용 공개) */
    R18, R18_FRAMES: Object.keys(R18.frames), R18_MINI_FRAMES: Object.keys(R18.mini.frames),
    r18Bake, r18DrawSet, r18Flash, r18DrawScaled, r18KingFrame,
  };
})(window);
