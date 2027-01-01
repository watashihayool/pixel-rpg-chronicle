/* ============================================================
 * js/render.js : 480×270 픽셀 버퍼 렌더 + 선명한 한글 텍스트 레이어
 * ============================================================ */
(function (global) {
  'use strict';
  const CFG = global.SL.CFG;
  const W = global.SL.World;
  const Art = global.SL.Art;
  const V = CFG.VIEW;
  const GY = V.GROUND_Y;

  let game = null, g = null;
  let text = null, tg = null;
  let title = false;
  let tGlobal = 0;
  const iconCache = {};

  function init() {
    game = document.getElementById('game');
    game.width = V.W; game.height = V.H;
    g = game.getContext('2d');
    g.imageSmoothingEnabled = false;
    text = document.getElementById('text-layer');
    tg = text.getContext('2d');
    resizeText();
    window.addEventListener('resize', resizeText);
  }
  function resizeText() {
    const stage = document.getElementById('stage');
    if (!stage) return;
    const r = stage.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    text.width = Math.max(1, Math.round(r.width * dpr));
    text.height = Math.max(1, Math.round(r.height * dpr));
  }

  function font(size, bold) {
    return (bold ? 'bold ' : '') + size + 'px "Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo","Nanum Gothic",sans-serif';
  }
  function textOut(str, x, y, size, color, align, bold) {
    tg.font = font(size, bold !== false);
    tg.textAlign = align || 'center';
    tg.textBaseline = 'middle';
    tg.lineJoin = 'round';
    tg.lineWidth = Math.max(1.4, size * 0.2);
    tg.strokeStyle = 'rgba(20,16,28,0.92)';
    tg.strokeText(str, x, y);
    tg.fillStyle = color || '#ffffff';
    tg.fillText(str, x, y);
  }

  function beginText(sx, sy) {
    const scaleX = text.width / V.W, scaleY = text.height / V.H;
    tg.setTransform(scaleX, 0, 0, scaleY, (sx || 0) * scaleX, (sy || 0) * scaleY);
    tg.clearRect(-12, -12, V.W + 24, V.H + 24);
    tg.imageSmoothingEnabled = false;
  }

  /* ---------- 이펙트 · 메이플 리메이크풍 VFX (2027-01-01 라운드 15) ---------- */
  function R2(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function disc2(ctx, cx, cy, r, col) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.max(0, r);
    for (let dy = -r; dy <= r; dy++) { const hw = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy))); R2(ctx, cx - hw, cy + dy, hw * 2 + 1, 1, col); }
  }
  function ell2(ctx, cx, cy, rx, ry, col) {
    cx = Math.round(cx); cy = Math.round(cy);
    for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry); dy++) {
      const k = 1 - (dy * dy) / (ry * ry); if (k < 0) continue;
      const hw = Math.floor(rx * Math.sqrt(k)); R2(ctx, cx - hw, cy + dy, hw * 2 + 1, 1, col);
    }
  }

  /* ---- 픽셀 데미지 숫자 폰트 (5×7 · 굵은 외곽선 + 그라데이션) ---- */
  const PIXFONT = {
    '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
    '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
    '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
    '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
    ',': ['00000', '00000', '00000', '00000', '00000', '01100', '01000'],
    '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
    '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
    '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
    '%': ['11001', '11010', '00100', '00100', '01000', '01011', '10011'],
    ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
    'A': ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    'C': ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
    'D': ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
    'E': ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
    'F': ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
    'G': ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
    'H': ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
    'I': ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
    'K': ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
    'L': ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
    'M': ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
    'N': ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
    'P': ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
    'R': ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
    'S': ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
    'T': ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    'U': ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
    'V': ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
    'X': ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
    'Y': ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  };
  const FSTYLES = {
    dmg:    { scale: 2, ol: 1, ramp: ['#ffffff', '#ffffff', '#fff0c4', '#ffd98a', '#ffb04a', '#ff8a2e', '#e8661e'], olc: '#3a1508' },
    crit:   { scale: 3, ol: 2, ramp: ['#fffbe0', '#fff2a8', '#ffe066', '#ffc93a', '#ff9a2e', '#ff6a1e', '#d94a14'], olc: '#4a1406' },
    player: { scale: 2, ol: 1, ramp: ['#ffe8e8', '#ffb8b8', '#ff8080', '#ff4a4a', '#e0283a', '#b01a2e', '#7a0e20'], olc: '#360812' },
    heal:   { scale: 2, ol: 1, ramp: ['#e8ffe0', '#c0ffb8', '#8cf07a', '#5cdc50', '#38bc40', '#249832', '#1a7828'], olc: '#0c2a12' },
    exp:    { scale: 2, ol: 1, ramp: ['#fffbe0', '#fff2a8', '#ffe066', '#ffd23f', '#ffc02e', '#f2a81e', '#d98a1a'], olc: '#33240a' },
    levelup:{ scale: 2, ol: 1, ramp: ['#fffbe0', '#fff2a8', '#ffe066', '#ffc93a', '#ff9a2e', '#ff6a1e', '#d94a14'], olc: '#3a1406' },
    dot:    { scale: 1, ol: 1, ramp: ['#ffffff', '#ffffff', '#ffe9c0', '#ffd27a', '#ffb04a', '#ff9a3c', '#e0701e'], olc: '#1a1420' },
  };
  const PIXEL_FLOAT_STYLES = { dmg: 1, crit: 1, player: 1, heal: 1, exp: 1, levelup: 1, dot: 1 };
  function floatStyleOf(f) {
    if (f.style && PIXEL_FLOAT_STYLES[f.style]) return f.style;
    if (f.style) return null;
    // style 없는 기존/외부 float 폴백 분류
    const tx = String(f.text || '');
    if (/^치명\s/.test(tx)) return 'crit';
    if (/^[+-]?[\d,]+(\.\d+)?$/.test(tx)) return f.color === '#ff6b6b' ? 'player' : 'dmg';
    if (/^[+-][\d,.]+ HP$/.test(tx)) return 'heal';
    if (/^[+-][\d,.]+ EXP$/.test(tx)) return 'exp';
    if (/^LEVEL UP!/.test(tx)) return 'levelup';
    return null;
  }
  const floatSprites = {};
  function floatSprite(text, styleKey, scaleAdd) {
    const key = styleKey + '|' + text + '|' + (scaleAdd || 0);
    if (floatSprites[key] !== undefined) return floatSprites[key];
    const st = FSTYLES[styleKey] || FSTYLES.dmg, sc = st.scale + (scaleAdd || 0);
    const chars = [];
    for (let i = 0; i < text.length; i++) {
      let ch = text[i];
      if (ch === 'v') ch = 'V';
      ch = ch.toUpperCase();
      if (PIXFONT[ch]) chars.push(ch);
    }
    if (!chars.length) { floatSprites[key] = null; return null; }
    const adv = 6 * sc;
    const w = 2 + chars.length * adv - sc, h = 2 + 7 * sc;
    // 1) 채움 레이어 — 위→아래 7단 그라데이션 (1px 여백 = 외곽선 자리)
    const fc = document.createElement('canvas'); fc.width = w; fc.height = h;
    const fx = fc.getContext('2d');
    for (let gi = 0; gi < chars.length; gi++) {
      const g = PIXFONT[chars[gi]];
      for (let r = 0; r < 7; r++) {
        fx.fillStyle = st.ramp[r];
        for (let cc = 0; cc < 5; cc++) {
          if (g[r][cc] !== '1') continue;
          const px = 1 + gi * adv + cc * sc, py = 1 + r * sc;
          fx.fillRect(px, py, sc, sc);
          // 맨 윗줄 블록만 살짝 밝은 하이라이트 — 촘촘한 흰 줄무늬로 숫자가 뭉개지지 않게
          if (r === 0) { fx.fillStyle = st.ramp[0]; fx.fillRect(px, py, sc, Math.max(1, Math.ceil(sc * 0.3))); fx.fillStyle = st.ramp[r]; }
        }
      }
    }
    // 2) 외곽선 — 채움 픽셀의 8방향 1px 테두리(문자 안쪽 구멍·글자 사이 간격을 막지 않도록 1px 고정)
    const id = fx.getImageData(0, 0, w, h).data;
    const oc = document.createElement('canvas'); oc.width = w; oc.height = h;
    const ox = oc.getContext('2d');
    const oimg = ox.createImageData(w, h);
    const od = oimg.data;
    const col = [parseInt(st.olc.slice(1, 3), 16), parseInt(st.olc.slice(3, 5), 16), parseInt(st.olc.slice(5, 7), 16)];
    for (let yy = 0; yy < h; yy++) {
      for (let xx = 0; xx < w; xx++) {
        const i = (yy * w + xx) * 4;
        if (id[i + 3] > 0) continue;
        let near = false;
        for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = xx + dx, ny = yy + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          if (id[(ny * w + nx) * 4 + 3] > 0) { near = true; break; }
        }
        if (near) { od[i] = col[0]; od[i + 1] = col[1]; od[i + 2] = col[2]; od[i + 3] = 255; }
      }
    }
    ox.putImageData(oimg, 0, 0);
    ox.drawImage(fc, 0, 0);
    const sp = { c: oc, w: w, h: h };
    floatSprites[key] = sp;
    return sp;
  }
  /* 픽셀 데미지 숫자 그리기 — 팝인 펀치 · 크리 별폭발 · 페이드아웃 */
  function drawPixelFloat(ctx, f, camX) {
    const style = floatStyleOf(f);
    if (!style) return;
    const pr = Math.max(0, Math.min(1, f.t / f.life));
    let text = String(f.text);
    if (style === 'crit') text = text.replace(/^치명\s*/, '');
    else if (style === 'dot') text = text.replace(/[^\d.,+\-]/g, '');
    // 팝인 펀치 — 픽셀 밀도를 깨지 않도록 drawImage 확대 대신 한 단계 굵은 정수 스케일 스프라이트를 번갈아 쓴다
    let big = 0;
    if (style === 'crit') big = pr < 0.07 ? 1 : 0;
    else if (style !== 'dot' && style !== 'exp') big = pr < 0.075 ? 1 : 0;
    const sp = floatSprite(text, style, big);
    if (!sp) return;
    const px = Math.round(f.x - camX + (f.ox || 0)), py = Math.round(f.y + (f.oy || 0));
    const alpha = pr > 0.68 ? Math.max(0, 1 - (pr - 0.68) / 0.32) : 1;
    // 몬스터 HP 바(상단 여백)를 가리지 않게 아래쪽을 기준으로 앉힌다 — 숫자는 몬스터 몸 위에서 솟구친다
    const bottomOff = style === 'crit' ? 16 : (style === 'levelup' ? 10 : 12);
    const dy = Math.round(py + bottomOff + (big ? 3 : 0) - sp.h);
    // 흰색 섬광 (팝인 직후 숫자가 잠깐 하얗게 번쩍임)
    // 2027-01-01 라운드 15b — 별폭발/스파크 레이어는 **항상 숫자 스프라이트보다 먼저(뒤, 아래)** 그린다.
    //  · 바깥의 rt.fx(스파크)도 rt.floats 보다 먼저 그려지고, 여기서도 별폭발을 먼저 깐 뒤 digits 를 얹는다.
    //  · 별폭발은 숫자 바운딩 박스 안을 비워 두고(박스 밖으로만 뻗음) 밝은 금색·낮은 투명도로 낮춰 숫자 대비를 지킨다.
    ctx.globalAlpha = alpha;
    if (style === 'crit') {
      // 크리티컬 별폭발 배경 — 회전하는 밝은 금색 스타버스트 + 확산 링 (숫자 박스는 비워 둔다)
      const cy = dy + sp.h / 2;
      const burst = 1 - Math.pow(1 - Math.min(1, pr / 0.5), 2);
      const R1 = 26 + burst * 26;
      const hw = sp.w / 2 + 4, hh = sp.h / 2 + 3;
      const inBox = function (qx, qy) { return Math.abs(qx - px) < hw && Math.abs(qy - cy) < hh; };
      ctx.globalAlpha = alpha * 0.66;
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4 + pr * 1.4;
        const len = (k % 2 ? R1 * 0.64 : R1);
        for (let d = 16; d < len; d += 2) {
          const qx = px + Math.cos(a) * d, qy = cy + Math.sin(a) * d * 0.8;
          if (inBox(qx, qy)) continue;   // 숫자 영역은 별폭발로 덮지 않는다
          R2(ctx, qx - 1, qy - 1, 2, 2, d > len * 0.66 ? '#fffbe0' : (d > len * 0.4 ? '#fff2a8' : '#ffe066'));
        }
      }
      const rr = Math.round(18 + pr * 26);
      ctx.globalAlpha = alpha * 0.8;
      for (let k = 0; k < 40; k++) {
        if ((k + Math.floor(pr * 16)) % 2) continue;
        const a = k * Math.PI * 2 / 40;
        const qx = px + Math.cos(a) * rr, qy = cy + Math.sin(a) * rr * 0.8;
        if (inBox(qx, qy)) continue;
        R2(ctx, qx, qy, 2, 2, k % 3 ? '#ffe066' : '#fffbe0');
      }
      ctx.globalAlpha = alpha;
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sp.c, Math.round(px - sp.w / 2), dy);
    ctx.globalAlpha = 1;
    if (style === 'crit') { f._lab = { x: px, y: dy - 5 }; }
  }

  function drawFx(ctx, fx, camX) {
    if (fx.t < 0) return;   // 라운드 16: 지연 발동 이펙트 (히트스톱이 끝나는 임팩트 순간에 터짐)
    const x = fx.x - camX, y = fx.y;
    const pr = Math.max(0, Math.min(1, fx.t / fx.life));
    if (fx.type === 'slash') {
      /* 기본 공격 (라운드 17) — 3/4 SD 몽둥이 끝이 실제로 지나간 호를 따라가는 픽셀 스미어(잔상 호)
       *  · 호의 중심·반지름·각도는 R17 프레임의 손 피벗+각도+길이 메타로 뽑은 몽둥이 끝 궤적에 맞췄다
       *    over: over1(뒤 위 -2.3rad) → over2(앞 위 -0.93) → over3(땅 0.78) · rise: rise1(뒤 아래 2.5) → rise3(위 -0.86) → rise4(-1.4)
       *  · 흰 심 → 크림 → 하늘색 9층 그라데이션 · 선두 끝 섬광 + 흩어지는 잔별 + 바깥 바람결 */
      const dir = fx.dir, kind = fx.kind || 'over';
      const cx = x + dir * (kind === 'rise' ? 7 : 10), cy = y - (kind === 'rise' ? 28 : 31);
      const head = Math.min(1, pr / 0.42), tail = Math.max(0, head - 0.82);
      const a0 = kind === 'rise' ? 2.5 : -2.3, a1 = kind === 'rise' ? -1.4 : 0.78;
      const N = 40;
      const fade = pr > 0.62 ? Math.max(0, 1 - (pr - 0.62) / 0.38) : 1;
      ctx.globalAlpha = fade;
      const cols = ['#2a66aa', '#3a80c8', '#52a0e0', '#74beef', '#a2d8ff', '#d4f0ff', '#ffefc4', '#fff8e0', '#ffffff'];
      const L = cols.length;
      for (let layer = 0; layer < L; layer++) {
        for (let i = 0; i < N; i++) {
          const lead = tail + (head - tail) * (i / (N - 1));
          const a = a0 + (a1 - a0) * lead;
          const local = (head - tail) > 0.001 ? (lead - tail) / (head - tail) : 1;
          const thick = Math.round(1 + Math.pow(local, 1.25) * L);
          if (layer >= thick) continue;
          const rad = (kind === 'rise' ? 33 : 34) + Math.sin(lead * Math.PI) * 6 - layer * 1.6;
          const px = cx + Math.cos(a) * rad * dir, py = cy + Math.sin(a) * rad * 0.92;
          const sz = layer >= L - 2 ? 4 : (layer >= L - 4 ? 3 : 2);
          R2(ctx, px - sz / 2, py - sz / 2, sz, sz, cols[layer]);
        }
      }
      // 선두 끝 섬광 (무기 끝이 방금 지나간 자리)
      const ah = a0 + (a1 - a0) * head;
      const tx = cx + Math.cos(ah) * 37 * dir, ty = cy + Math.sin(ah) * 35;
      if (pr < 0.78) {
        R2(ctx, tx - 6, ty - 1, 13, 3, '#1e5a9a'); R2(ctx, tx - 1, ty - 6, 3, 13, '#1e5a9a');
        R2(ctx, tx - 5, ty - 1, 11, 2, '#ffefc4'); R2(ctx, tx - 1, ty - 5, 2, 11, '#ffefc4');
        R2(ctx, tx - 2, ty - 2, 4, 4, '#ffffff');
        R2(ctx, tx - 3, ty - 3, 2, 2, '#ffffff'); R2(ctx, tx + 2, ty + 1, 2, 2, '#d4f0ff');
      }
      for (let k = 0; k < 5; k++) {
        const sp2 = pr * (12 + k * 7);
        R2(ctx, tx + Math.cos(ah + 0.45 + k * 0.3) * sp2 * dir, ty + Math.sin(ah + 0.45 + k * 0.3) * sp2 - pr * 4, 2, 2, k % 2 ? '#9fd4ff' : '#fff8e0');
      }
      // 바깥 바람결 (잔상 아크)
      ctx.globalAlpha = fade * 0.4;
      for (let i = 4; i < N - 4; i++) {
        const lead = tail + (head - tail) * (i / (N - 1));
        const a = a0 + (a1 - a0) * lead;
        R2(ctx, cx + Math.cos(a) * 46 * dir, cy + Math.sin(a) * 43, 2, 2, '#cfeaff');
      }
      ctx.globalAlpha = 1;
    } else if (fx.type === 'impact') {
      /* 타격 정점 섬광 (라운드 16) — 흰 별 + 확산 링 + 위로 튀는 파편 (치명타·스킬은 더 크고 금빛) */
      const gold = fx.crit || fx.kind === 'skill';
      const sz = fx.crit ? 1.3 : 0.95;
      const fade = Math.max(0, 1 - pr);
      ctx.globalAlpha = fade;
      const R = Math.round((8 + pr * 20) * sz);
      for (let k = 0; k < 26; k++) {
        if ((k + Math.floor(pr * 12)) % 2) continue;
        const a = k * Math.PI * 2 / 26;
        R2(ctx, x + Math.cos(a) * R, y + Math.sin(a) * R * 0.72 - 4, 2, 2, gold ? '#ffe066' : '#e8f6ff');
      }
      const arm = Math.round((fx.crit ? 11 : 7) * sz * (1 - pr * 0.7));
      if (arm > 1) {
        R2(ctx, x - arm, y - 3, arm * 2, 6, gold ? '#ffe066' : '#bfe6ff');
        R2(ctx, x - 3, y - arm, 6, arm * 2, gold ? '#ffe066' : '#bfe6ff');
        R2(ctx, x - Math.round(arm * 0.7), y - 2, Math.round(arm * 1.4), 4, '#ffffff');
        R2(ctx, x - 2, y - Math.round(arm * 0.7), 4, Math.round(arm * 1.4), '#ffffff');
        for (let k = 0; k < 4; k++) {
          const a = Math.PI / 4 + k * Math.PI / 2, d = arm * 0.9;
          R2(ctx, x + Math.cos(a) * d - 1, y + Math.sin(a) * d - 1, 3, 3, gold ? '#fff2a8' : '#ffffff');
        }
      }
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI * (0.15 + 0.7 * ((i * 0.37) % 1));
        const d = 6 + pr * (18 + i) * sz;
        R2(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d + pr * pr * 8, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2, i % 2 ? '#fff8e0' : '#ffe066');
      }
      ctx.globalAlpha = 1;
    } else if (fx.type === 'skill') {
      /* 무기 스킬(메가 스매시) — 황금 마법진 수렴 → 거대한 황금 초승달 + 전방 지면 충격파 + 불꽃 잔상 */
      const dir = fx.dir;
      const cx = x + dir * 3, cy = y - 29;
      if (pr < 0.26) {
        const q = pr / 0.26;
        ctx.globalAlpha = 0.95;
        // 모여드는 황금 빛가루 (바깥 → 몸 중심)
        for (let i = 0; i < 14; i++) {
          const a = Math.PI * 2 * i / 14 - q * 2.6;
          const r = 34 * (1 - q * 0.85) + 4;
          const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r * 0.85;
          const sz = i % 2 ? 3 : 2;
          R2(ctx, px - sz / 2, py - sz / 2, sz, sz, i % 3 === 0 ? '#ffffff' : (i % 3 === 1 ? '#ffe066' : '#fff2a8'));
        }
        // 발밑 황금 마법진 (회전하며 밝아짐)
        const rr = 14 + q * 12;
        for (let k = 0; k < 32; k++) {
          const a = k * Math.PI * 2 / 32 + q * 1.8;
          R2(ctx, cx + Math.cos(a) * rr, y - 2 + Math.sin(a) * rr * 0.3, 2, 2, k % 2 ? '#ffe066' : '#fff2a8');
          if (k % 4 === 0) R2(ctx, cx + Math.cos(a) * (rr - 4), y - 2 + Math.sin(a) * (rr - 4) * 0.3, 2, 2, '#ffb04a');
        }
        // 무기 끝 발광 (라운드 17: 기 모으기 프레임 skl0·skl1 몽둥이 끝 = 손에서 위로 약 32px)
        disc2(ctx, cx + dir * 6, cy - 34, 3 + Math.round(q * 3), 'rgba(255,224,102,0.35)');
        R2(ctx, cx + dir * 6 - 1, cy - 34, 3, 3, '#fffbe0');
        ctx.globalAlpha = 1;
      } else if (pr < 0.76) {
        const q = (pr - 0.26) / 0.5;
        const head = Math.min(1, q / 0.5), tail = Math.max(0, head - 0.88);
        const a0 = -1.95, a1 = 1.2, N = 40;
        ctx.globalAlpha = Math.max(0, 1 - Math.max(0, q - 0.58) * 1.4);
        const cols = ['#b8480e', '#d9620f', '#ff8a1e', '#ffb02e', '#ffd94a', '#fff08a', '#ffffff'];
        const L = cols.length;
        for (let layer = 0; layer < L; layer++) {
          for (let i = 0; i < N; i++) {
            const lead = tail + (head - tail) * (i / (N - 1));
            const a = a0 + (a1 - a0) * lead;
            const local = (lead - tail) / Math.max(0.001, head - tail);
            const thick = Math.round(1 + Math.pow(local, 1.25) * L);
            if (layer >= thick) continue;
            const rad = 33 + Math.sin(lead * Math.PI) * 10 - layer * 1.7;
            const px = cx + Math.cos(a) * rad * dir, py = cy + Math.sin(a) * rad;
            const sz = layer >= L - 2 ? 4 : 3;
            R2(ctx, px - sz / 2, py - sz / 2, sz, sz, cols[layer]);
          }
        }
        // 전방 지면 충격파 — 바닥을 타고 앞으로 밀려가는 뾰족한 황금 에너지 첨탑 3개
        const gx = Math.round(x + dir * (10 + q * (fx.range + 16)));
        const spikes = [[0, 1.0, 14], [-16, 0.7, 10], [-30, 0.45, 7]];
        spikes.forEach(function (sp, si) {
          const bx = gx + dir * sp[0];
          const hgt = Math.round(sp[1] * (46 + 10 * Math.sin(q * Math.PI)) * (si === 0 ? 1 : 0.85));
          const bw = sp[2];
          for (let k = 0; k < hgt; k++) {
            const kk = k / hgt;
            const w2 = Math.max(1, Math.round(bw * (1 - kk * 0.9) * (1 - Math.abs(q - 0.5) * 0.5)));
            const col = kk > 0.72 ? '#ffffff' : (kk > 0.42 ? '#fff2a8' : (kk > 0.16 ? '#ffd94a' : '#ff9a2e'));
            R2(ctx, bx - dir * Math.round(k * 0.3) - w2 / 2, y - k, w2, 1, col);
          }
          // 바닥 잔광
          R2(ctx, bx - 12, y - 2, 24, 2, si === 0 ? 'rgba(255,224,102,0.85)' : 'rgba(255,170,60,0.6)');
        });
        // 라운드 16: 선두 끝 흰 섬광 — 무기 끝이 쓸고 간 자리
        {
          const ah2 = a0 + (a1 - a0) * head;
          const sx2 = cx + Math.cos(ah2) * (36 + Math.sin(head * Math.PI) * 8) * dir, sy2 = cy + Math.sin(ah2) * (36 + Math.sin(head * Math.PI) * 8);
          R2(ctx, sx2 - 6, sy2 - 1, 13, 3, '#fff2a8'); R2(ctx, sx2 - 1, sy2 - 6, 3, 13, '#fff2a8');
          R2(ctx, sx2 - 4, sy2 - 1, 9, 2, '#ffffff'); R2(ctx, sx2 - 1, sy2 - 4, 2, 9, '#ffffff');
        }
        // 지면 균열 (갈라진 땅 + 밝은 테두리) + 바닥 확산 충격 링
        {
          const cr = Math.round(x + dir * (16 + q * 26));
          ctx.globalAlpha = Math.max(0, 1 - q * 1.15);
          for (let i = 0; i < 5; i++) {
            const lx = cr + dir * (i * 8 - 8), ly = y - 3 - (i % 2) * 2;
            R2(ctx, lx, ly, 9, 2, '#5a3418'); R2(ctx, lx + 2, ly - (i % 2 ? 2 : -1), 5, 1, '#3a2210');
            R2(ctx, lx, ly - 1, 9, 1, '#ffd98a');
          }
          const rr2 = Math.round(10 + q * 34);
          for (let k = 0; k < 24; k++) {
            if (k % 2) continue;
            const a2 = k * Math.PI * 2 / 24;
            R2(ctx, x + dir * 12 + Math.cos(a2) * rr2, y - 2 + Math.sin(a2) * rr2 * 0.28, 2, 2, k % 4 === 0 ? '#ffffff' : '#fff2a8');
          }
          ctx.globalAlpha = Math.max(0, 1 - Math.max(0, q - 0.58) * 1.4);
        }
        // 흩날리는 황금 불티 + 바람결
        for (let i = 0; i < 16; i++) {
          const ang = -1.4 + i * 0.18;
          const r = 26 + q * 42 + (i % 2) * 9;
          const fx2 = x + dir * (10 + Math.cos(ang) * r), fy2 = y - 4 + Math.sin(ang) * r * 0.88;
          if (fy2 > y - 1) continue;
          const sz = i % 3 === 0 ? 3 : 2;
          R2(ctx, fx2 - 1, fy2 - 1, sz, sz, i % 2 ? '#fff2a8' : '#ffb04a');
        }
        for (let i = 6; i < N - 6; i += 2) {
          const lead = tail + (head - tail) * (i / (N - 1));
          const a = a0 + (a1 - a0) * lead;
          ctx.globalAlpha = 0.35 * Math.max(0, 1 - Math.max(0, q - 0.58) * 1.4);
          R2(ctx, cx + Math.cos(a) * 46 * dir, cy + Math.sin(a) * 46, 2, 2, '#ffe58a');
        }
        ctx.globalAlpha = 1;
      } else {
        const q = (pr - 0.76) / 0.24;
        ctx.globalAlpha = Math.max(0, 1 - q);
        const gx = x + dir * (fx.range + 10);
        for (let i = 0; i < 9; i++) R2(ctx, gx - dir * i * 5 + Math.sin(i * 2.1) * 3, y - 5 - i * 5 - q * 18, 2, 2, i % 2 ? '#ffe066' : '#fff2a8');
        R2(ctx, gx - 16, y - 2, 32, 2, 'rgba(255,200,80,0.5)');
        for (let i = 0; i < 8; i++) {
          const ph = (q + i * 0.12) % 1;
          R2(ctx, x + dir * (12 + i * 7), y - 4 - ph * 26, 2, 2, i % 2 ? '#ffd94a' : '#fff2a8');
        }
        ctx.globalAlpha = 1;
      }
    } else if (fx.type === 'spark') {
      /* 피격 — 4갈래 별 섬광 + 방사형 파편 (크리티컬은 회전 별폭발 + 확산 링 + 황금 파편) */
      const crit = !!fx.crit;
      const fade = Math.max(0, 1 - pr);
      const R0 = (crit ? 22 : 13) * (1 - Math.pow(1 - pr, 2));
      ctx.globalAlpha = fade;
      const arm = Math.round((crit ? 11 : 6) * (1 - pr * 0.55));
      if (pr < 0.62 && arm > 1) {
        R2(ctx, x - arm, y - 3, arm * 2, 6, crit ? '#fff2a8' : '#e8f6ff');
        R2(ctx, x - 3, y - arm, 6, arm * 2, crit ? '#fff2a8' : '#e8f6ff');
        R2(ctx, x - Math.round(arm * 0.66), y - 2, Math.round(arm * 1.32), 4, '#ffffff');
        R2(ctx, x - 2, y - Math.round(arm * 0.66), 4, Math.round(arm * 1.32), '#ffffff');
        R2(ctx, x - 2, y - 2, 4, 4, '#ffffff');
      }
      const n = crit ? 14 : 8;
      for (let i = 0; i < n; i++) {
        const a = Math.PI * 2 * i / n + (crit ? 0.2 : 0.4);
        const d0 = R0 * (0.55 + (i % 3) * 0.12), len = crit ? 7 : 4;
        for (let k = 0; k < len; k += 2) R2(ctx, x + Math.cos(a) * (d0 + k) - 1, y + Math.sin(a) * (d0 + k) - 1, 2, 2, i % 2 ? '#ffffff' : (crit ? '#ffd94a' : '#bfe6ff'));
        R2(ctx, x + Math.cos(a) * (d0 + len) - 1, y + Math.sin(a) * (d0 + len) - 1, crit ? 3 : 2, crit ? 3 : 2, i % 2 ? (crit ? '#ffd94a' : '#d8f2ff') : '#ffffff');
      }
      if (crit) {
        for (let k = 0; k < 8; k++) {
          const a = k * Math.PI / 4 + pr * 2.0;
          const r1 = 6 + pr * 12, r2 = r1 + 6;
          for (let d = r1; d < r2; d += 2) R2(ctx, x + Math.cos(a) * d - 1, y + Math.sin(a) * d * 0.85 - 1, 3, 3, k % 2 ? '#fff2a8' : '#ffd94a');
        }
        const rr = Math.round(8 + pr * 22);
        for (let k = 0; k < 30; k++) {
          if ((k + Math.floor(pr * 20)) % 2) continue;
          const a = k * Math.PI * 2 / 30;
          R2(ctx, x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.8, 2, 2, k % 3 ? '#ffe066' : '#ffffff');
        }
      }
      ctx.globalAlpha = 1;
    } else if (fx.type === 'dust') {
      /* 착지·점프·걸음 먼지 퍼프 — 부드러운 원 3~4개가 부풀며 사라진다 */
      const big = fx.owner === 'king';
      const k = big ? 1.7 : 1, d = fx.dir || 0;
      ctx.globalAlpha = Math.max(0, 1 - pr) * 0.78;
      const grow = 1 + pr * 1.35;
      const puffs = [[-4 - d * 2.4, -2 - pr * 2, 3, '#f0e2c4'], [3 + d * 2.4, -3 - pr * 2, 2.6, '#e2d0ac'], [0, -5 - pr * 4, 2.2, '#faeccf'], [-1 + d * 1.5, -1, 2.4, '#d4c29e']];
      puffs.forEach(function (p, i) {
        const r = Math.round(p[2] * k * grow * (1 - i * 0.1));
        if (r >= 1) disc2(ctx, x + p[0] * k, y + p[1] + pr * 2, r, p[3]);
      });
      if (big) { R2(ctx, x - 26, y - 2, 52, 2, 'rgba(244,232,204,0.45)'); }
      ctx.globalAlpha = 1;
    } else if (fx.type === 'heal') {
      /* 회복 — 위로 떠오르는 에메랄드 + 십자 3개 + 발밑 초록 링 */
      ctx.globalAlpha = Math.max(0, 1 - pr);
      const rr = Math.round(8 + pr * 12);
      for (let k = 0; k < 18; k++) {
        if (k % 2) continue;
        const a = k * Math.PI * 2 / 18;
        R2(ctx, x + Math.cos(a) * rr, y - 2 + Math.sin(a) * rr * 0.3, 2, 2, '#8cf07a');
      }
      for (let i = 0; i < 3; i++) {
        const q = (pr + i * 0.22) % 1;
        const px = x + Math.sin(q * 6 + i * 2.1) * 6 + (i - 1) * 8, py = y - 10 - q * 26;
        ctx.globalAlpha = Math.max(0, 1 - q) * 0.95;
        R2(ctx, px - 1, py - 4, 3, 9, '#1f6e2a'); R2(ctx, px - 4, py - 1, 9, 3, '#1f6e2a');
        R2(ctx, px - 1, py - 3, 3, 7, '#8cf07a'); R2(ctx, px - 3, py - 1, 7, 3, '#8cf07a');
        R2(ctx, px - 1, py - 2, 1, 3, '#e8ffe0'); R2(ctx, px - 2, py - 1, 1, 1, '#e8ffe0');
      }
      ctx.globalAlpha = 1;
    } else if (fx.type === 'levelup') {
      /* 레벨업 — 황금빛 빛기둥 + 상승하는 별가루 + 확산 링 */
      const fade = Math.min(1, pr / 0.12) * (pr > 0.62 ? Math.max(0, 1 - (pr - 0.62) / 0.38) : 1);
      // 빛기둥 (아래가 넓고 위로 갈수록 가늘게)
      ctx.globalAlpha = 0.20 * fade; R2(ctx, x - 22, 8, 44, y - 8, '#ffd94a');
      ctx.globalAlpha = 0.28 * fade; R2(ctx, x - 13, 8, 26, y - 8, '#ffe066');
      ctx.globalAlpha = 0.40 * fade; R2(ctx, x - 6, 8, 12, y - 8, '#fff2a8');
      ctx.globalAlpha = 0.85 * fade; R2(ctx, x - 2, 8, 4, y - 8, '#ffffff');
      ctx.globalAlpha = 0.55 * fade;
      for (let yy = 8 + ((Math.floor(pr * 90)) % 14); yy < y; yy += 14) {
        R2(ctx, x - 15, yy, 3, 5, '#fffbe0'); R2(ctx, x + 12, yy + 5, 3, 5, '#fffbe0');
      }
      // 발밑 확산 링 (2번)
      for (let ring = 0; ring < 2; ring++) {
        const q = (pr * 1.6 + ring * 0.45) % 1;
        const rr = Math.round(10 + q * 40);
        ctx.globalAlpha = (1 - q) * 0.8 * fade;
        ell2(ctx, x, y - 1, rr, Math.max(1, Math.round(rr * 0.3)), ring ? '#fff2a8' : '#ffe066');
        ell2(ctx, x, y - 1, Math.max(1, rr - 3), Math.max(1, Math.round((rr - 3) * 0.3)), 'rgba(0,0,0,0)');
      }
      // 상승하는 별가루
      for (let i = 0; i < 16; i++) {
        const ph = (pr * 1.3 + (i * 0.137)) % 1;
        const sx = x + (Math.sin(i * 2.3 + pr * 5) * 20) * (0.4 + i / 16);
        const sy = y - 6 - ph * 120;
        ctx.globalAlpha = Math.max(0, 1 - ph) * fade;
        const sz = i % 4 === 0 ? 3 : 2;
        R2(ctx, sx - sz / 2, sy - sz / 2, sz, sz, i % 3 === 0 ? '#ffffff' : (i % 3 === 1 ? '#ffe066' : '#fff2a8'));
        if (i % 4 === 0) { R2(ctx, sx - 3, sy, 7, 1, '#fff2a8'); R2(ctx, sx, sy - 3, 1, 7, '#fff2a8'); }
      }
      ctx.globalAlpha = 1;
    } else if (fx.type === 'shock') {
      Art.drawShockFx(ctx, Object.assign({}, fx, { x: x }));
    } else if (fx.type === 'shockmark') {
      Art.drawShockMark(ctx, Object.assign({}, fx, { x: x }));
    } else if (fx.type === 'deathburst') {
      /* 사망 — 진홍 파편 + 붉은 확산 링 */
      ctx.globalAlpha = Math.max(0, 1 - pr);
      const rr = Math.round(6 + pr * 26);
      for (let k = 0; k < 24; k++) {
        if (k % 2) continue;
        const a = k * Math.PI * 2 / 24;
        R2(ctx, x + Math.cos(a) * rr, y - 2 + Math.sin(a) * rr * 0.6, 2, 2, k % 4 ? '#ff5a5a' : '#ffb0a0');
      }
      for (let i = 0; i < 16; i++) {
        const a = Math.PI * (1.05 + 0.9 * Art.hash(i + 7));
        const d = 6 + pr * (16 + 12 * Art.hash(i + 3));
        const px = x + Math.cos(a) * d, py = y - 2 + Math.sin(a) * d * 0.7 + pr * pr * 16;
        R2(ctx, px - 1, py - 1, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2, i % 2 ? '#ff5a5a' : '#c9302c');
      }
      ctx.globalAlpha = 1;
    } else if (fx.type === 'revive') {
      /* 부활 — 하늘에서 내려오는 연두·황금 빛기둥 + 반짝이 + 바닥 빛무리 */
      const fade = Math.max(0, 1 - pr * pr);
      ctx.globalAlpha = fade * 0.55;
      R2(ctx, x - 15, 0, 30, GY, 'rgba(255,230,120,0.30)');
      R2(ctx, x - 10, 0, 20, GY, 'rgba(190,255,150,0.45)');
      R2(ctx, x - 4, 0, 8, GY, 'rgba(240,255,220,0.75)');
      ctx.globalAlpha = Math.max(0, fade);
      for (let i = 0; i < 18; i++) {
        const hx = x + (Art.hash(i * 3.1 + 1) - 0.5) * 38;
        const py = GY - ((Art.hash(i * 7.7 + 2) + pr * 0.95) % 1) * 160;
        const sz = i % 3 === 0 ? 3 : 2;
        R2(ctx, hx, py, sz, sz, i % 2 ? '#fff2a8' : '#b9f28f');
      }
      const gr = Math.round(20 + pr * 20);
      ell2(ctx, x, GY, gr, Math.max(1, Math.round(gr * 0.28)), 'rgba(214,255,160,' + (0.5 * fade).toFixed(2) + ')');
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- 보스 리스폰 카운트다운 (보스방 맵 가운데) ---------- */
  function mmss(ms) {
    const rem = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(rem / 60), sec = rem % 60;
    return m + ':' + (sec < 10 ? '0' : '') + sec;
  }
  function drawBossRespawnCountdown(king, now, camX) {
    if (!king || king.phase !== 1 || king.alive || !(king.respawnAt > 0)) return;
    const left = king.respawnAt - now;
    const cx = Math.round(CFG.MAPS.boss.w / 2 - camX);
    const bw = 112, bh = 66, by = 86;
    tg.fillStyle = 'rgba(18,14,28,0.82)';
    tg.fillRect(cx - bw / 2, by, bw, bh);
    tg.strokeStyle = '#ffd94a'; tg.lineWidth = 1.6;
    tg.strokeRect(cx - bw / 2 + 0.8, by + 0.8, bw - 1.6, bh - 1.6);
    const urgent = left <= 10000;
    const pulse = urgent && (Math.floor(now / 250) % 2 === 0);
    textOut('리스폰까지', cx, by + 13, 8.8, '#ffd94a', 'center', true);
    textOut('남은 시간', cx, by + 27, 7.8, '#fff6d8', 'center', true);
    textOut(mmss(left), cx, by + 48, 19, pulse ? '#ffcf6a' : '#ffffff', 'center', true);
  }

  /* ---------- 플레이어 원형 보호막 버블 (라운드 14r: NB2 43×57 스프라이트 기준 — 키 57px) ---------- */
  const SHIELD_BUBBLE = { cyOff: -29, rBase: 30 };   // 스프라이트 y -57(머리 끝) ~ 0(발 끝) 정중앙 · 반지름 30~31 (폭 43·키 57을 모두 감싼다)
  function shieldBubbleGeom(P, t, camX) {
    const c = (camX != null) ? camX : Math.round(global.SL.Engine.rt.cam.x);
    const pulse = 0.5 + 0.5 * Math.sin(t * 6);
    return { cx: Math.round(P.x - c), cy: Math.round(P.y) + SHIELD_BUBBLE.cyOff, r: SHIELD_BUBBLE.rBase + Math.round(pulse), pulse: pulse };
  }

  /* ---------- 타이틀 장면 ---------- */
  function drawTitle(t) {
    Art.drawSky(g, null, t, 'meadow');
    Art.drawHills(g, 'meadow', 0, t);
    Art.drawGround(g, 'meadow', 0, CFG.MAPS.meadow.w);
    Art.drawTree(g, 60, GY, 1.55, '#6b4226', '#5ecf4f', '#b9f28f', '#3fa23a');   // 14t: 나무 살짝 확대 (1.3 → 1.55)
    Art.drawTree(g, 468, GY, 1.25, '#6b4226', '#5ecf4f', '#b9f28f', '#3fa23a');   // 14t: 420 → 468 (커진 킹 408 옆으로) · 1.1 → 1.25
    Art.drawBush(g, 150, GY, '#4fb84a', '#2f8f33');
    for (let i = 0; i < 10; i++) Art.drawFlower(g, 30 + i * 44, GY, ['#ff8ab0', '#ffd94a', '#ffffff'][i % 3]);
    // 주인공
    Art.drawPlayer(g, { x: 150, y: GY, facing: 1, moving: false, onGround: true, animT: t }, t, true, 0, 0, 0, false, 0);
    // 슬라임 친구들
    Art.drawSlime(g, 'green', 226, GY, 0, 1, t, 0, 'idle', 0, null);
    Art.drawSlime(g, 'yellow', 258, GY, 0, 1, t, 0, 'idle', 0, null);
    Art.drawSlime(g, 'red', 330, GY, 0, -1, t, 0, 'idle', 0, null);
    const k = { x: 408, yOff: 0, mode: 'idle', hitFlash: 0, targetX: 408 };
    Art.drawKing(g, k, t);
  }

  /* ---------- 몬스터 HP 바 ---------- */
  function monsterBarColor(type) {
    if (type === 'green') return '#5ecf4f';
    if (type === 'yellow') return '#ffd23f';
    if (type === 'red') return '#ff6a4a';
    if (type === 'b_green') return '#6fe060';
    if (type === 'b_yellow') return '#ffe066';
    if (type === 'b_red') return '#ff7a6a';
    return '#ffb37a';
  }
  function drawHpBar(cx, topY, w, ratio, ghostRatio, color) {
    if (ratio < 0) ratio = 0; if (ratio > 1) ratio = 1;
    if (ghostRatio < ratio) ghostRatio = ratio; if (ghostRatio > 1) ghostRatio = 1;
    const h = 3.2;
    const left = Math.round(cx - w / 2), y = Math.round(topY - h);
    tg.fillStyle = 'rgba(18,14,26,0.9)';
    tg.fillRect(left - 1, y - 1, w + 2, h + 2);
    tg.fillStyle = '#3a2c40';
    tg.fillRect(left, y, w, h);
    if (ghostRatio > ratio) { tg.fillStyle = '#ffe066'; tg.fillRect(left, y, Math.round(w * ghostRatio), h); }
    tg.fillStyle = color;
    tg.fillRect(left, y, Math.round(w * ratio), h);
    tg.fillStyle = 'rgba(255,255,255,0.35)';
    tg.fillRect(left, y, Math.round(w * ratio), 1);
  }

  /* ---------- 말풍선 ---------- */
  function drawBubble(text, cx, bottomY) {
    if (!text) return;
    tg.font = font(6.2, true);
    const shown = text.length > 24 ? text.slice(0, 24) + '…' : text;
    const tw = tg.measureText(shown).width;
    const bw = Math.min(V.W - 16, Math.max(18, tw + 12)), bh = 12;
    let bx = Math.round(cx - bw / 2);
    bx = Math.max(4, Math.min(V.W - bw - 4, bx));
    const by = Math.round(bottomY - bh - 4);
    tg.fillStyle = 'rgba(255,248,232,0.97)';
    tg.fillRect(bx, by, bw, bh);
    tg.strokeStyle = '#2a2030'; tg.lineWidth = 1;
    tg.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    tg.fillStyle = 'rgba(255,248,232,0.97)';
    tg.fillRect(Math.round(cx) - 2, by + bh, 5, 1);
    tg.fillStyle = '#2a2030';
    tg.fillRect(Math.round(cx) - 2, by + bh + 1, 4, 1);
    tg.fillStyle = '#fff8e8';
    tg.fillRect(Math.round(cx) - 2, by + bh, 4, 1);
    tg.textAlign = 'center'; tg.textBaseline = 'middle';
    tg.fillStyle = '#2a1c10';
    tg.fillText(shown, bx + bw / 2, by + bh / 2 + 0.5);
  }

  /* ---------- 현재 맵 ---------- */
  function drawGame(t) {
    const st = global.SL.Engine.getState();
    if (!st) return;
    const rt = global.SL.Engine.rt, P = global.SL.Engine.P;
    const E = global.SL.Engine;
    const mapId = st.player.map;
    const mapW = E.mapWidth(mapId);
    const camX = Math.round(rt.cam.x);
    const sh = rt.cam.shake;
    const sx = sh > 0 ? Math.round((Math.random() * 2 - 1) * sh * 3) : 0;
    const sy = sh > 0 ? Math.round((Math.random() * 2 - 1) * sh * 2) : 0;

    g.save(); g.translate(sx, sy);
    Art.drawSky(g, null, t, mapId);
    Art.drawHills(g, mapId, camX, t);
    Art.drawGround(g, mapId, camX, mapW);
    if (mapId === 'town') Art.drawTownDecor(g, camX, t, st);
    else Art.drawFieldDecor(g, mapId, camX, t, st);
    Art.drawPortalGlow(g, mapId, camX, t, mapW);

    // NPC (현재 맵에 배치된 NPC 전부 — 마을 6명 + BOSS 왕의 영역 경호원)
    const mapNpcIds = E.mapData(mapId).npcs || [];
    mapNpcIds.forEach(function (id) {
      const n = W.NPCS[id];
      if (!n) return;
      Art.drawNpcProps(g, n.look, Math.round(n.x - camX), GY, t);
      Art.drawNpc(g, n.look, Math.round(n.x - camX), GY, t, { stand: id === 'snooze' ? !!rt.snoozeStand : false });
    });

    // 몬스터
    const cut = rt.cutscene;
    const cutHideB = !!(cut && cut.kind === 'p1to2' && cut.t < 0.34 * cut.total + 0.28);   // 라운드 12: 터지기 전까지 검은 분열체는 숨김
    Object.values(rt.monsters).forEach(function (r) {
      if (r.map !== mapId) return;
      if (r.alive && !(cutHideB && r.def.black)) Art.drawSlime(g, r.type, r.x - camX, GY, r.jy, r.facing, t, r.hitFlash, r.state, r.t, r.burn);
      if (r.shards) r.shards.forEach(function (shd) {
        if (shd.alive) Art.drawShard(g, shd.x - camX, shd.jy, t, !!r.def.black, shd.hitFlash);
      });
    });
    // 킹 슬라임 (1페이즈 · 3페이즈 「최후의 발악 킹 슬라임」) — 페이즈 전환 컷신 중에는 컷신 연출이 대신 그린다
    if (mapId === 'boss' && !cut && (rt.king.phase === 1 || rt.king.phase === 3) && rt.king.alive) {
      const k = Object.assign({}, rt.king, { x: rt.king.x - camX, targetX: (rt.king.targetX || rt.king.x) - camX });
      Art.drawKing(g, k, t);
    }
    // 투사체 (가시) — 2026-12-29 라운드 14t: 1.4× 확대 (기존 10×8 → 14×11 · 판정 w 13 · h 7)
    rt.projectiles.forEach(function (pr) {
      const x = Math.round(pr.x - camX), y = Math.round(pr.y);
      const c = pr.black ? '#b39cff' : '#ffe066', d = pr.black ? '#3a3350' : '#c9961a';
      R2(g, x - 7, y - 1, 13, 3, d);
      R2(g, x - 4, y - 4, 8, 8, d);
      R2(g, x - 5, y - 2, 11, 5, c);
      R2(g, x + (pr.vx > 0 ? 5 : -8), y - 2, 4, 4, c);
      R2(g, x - 2, y - 5, 3, 11, d);
    });
    // 다른 플레이어 (실시간 접속자)
    const others = (global.SL.Net && global.SL.Net.players) ? global.SL.Net.players : [];
    const remoteHere = [];
    others.forEach(function (pl) {
      if (!pl || pl.map !== mapId) return;
      const ts = Date.now();
      if (pl.ts && ts - pl.ts > 20000) return;
      if (Math.abs(pl.x - P.x) < 1 && pl.uid === st.profileUid) return;
      Art.drawPlayer(g, { x: pl.x, y: GY, facing: pl.facing || 1, moving: false, onGround: true, animT: t, animT2: t }, t, true, 0, 0, 0, false, camX, Art.heroPalette(pl.uid));
      remoteHere.push(pl);
    });
    // 플레이어 (화면 좌표 = 월드 x − 카메라 x) — 사망 모션 · 부활 모션 포함
    const now = Date.now();
    /* 2026-12-29 라운드 14o (#34219): 보호구 4종 외형 — armorVisuals() 는 장착 중이면서 눈 토글 숨김이 아닌 슬롯만 담는다(숨김 슬롯은 null → 그리지 않음) */
    const armorVis = E.armorVisuals ? E.armorVisuals() : null;
    const invuln = now < P.invulnUntil;
    const blink = invuln && Math.floor(now / 90) % 2 === 0;
    const death = rt.death;
    const revT = rt.reviveT || 0;
    if (death) {
      // 죽는 모션(1.5초): 옆으로 고꾸라지는 회전 + 붉은 피격 섬광. 흑백 카운트다운 동안에도 그 상태로 눕혀 둔다.
      const prog = death.phase === 'motion' ? Math.max(0, Math.min(1, 1 - death.t / death.motionTotal)) : 1;
      const sx = P.x - camX;
      const rot = (P.facing >= 0 ? 1 : -1) * Math.min(1, Math.pow(prog, 1.6)) * (Math.PI * 0.47);
      g.save();
      g.translate(sx, P.y);
      g.rotate(rot);
      g.translate(-sx, -P.y);
      Art.drawPlayer(g, P, t, !!E.equippedWeapon(), 0, 0, P.hurtAnim, false, camX, null, armorVis);
      g.restore();
      if (prog < 0.5) {
        g.fillStyle = 'rgba(255,60,60,' + (0.5 * (1 - prog / 0.5)).toFixed(2) + ')';
        g.fillRect(Math.round(sx) - 22, P.y - 57, 44, 57);
      }
    } else if (revT > 0) {
      // 부활 모션(0.95초): 하늘에서 빛기둥을 타고 내려오는 rising + 페이드인
      const q = Math.max(0, Math.min(1, revT / 0.95));
      const lift = Math.round(q * q * 52);
      g.save();
      g.globalAlpha = Math.max(0.15, Math.min(1, (1 - q) * 1.8 + 0.2));
      Art.drawPlayer(g, Object.assign({}, P, { y: P.y - lift, onGround: false }), t, !!E.equippedWeapon(), 0, 0, 0, false, camX, null, armorVis);
      g.restore();
    } else {
      Art.drawPlayer(g, P, t, !!E.equippedWeapon(), P.attackAnim, P.skillAnim, P.hurtAnim, blink, camX, null, armorVis);
    }
    // 0.2v (8비트): 화면 이탈 · 복귀 무적 보호막 — 머리부터 발끝까지 감싸는 원형 버블(정원, 14e/14g 연출 유지)
    //  · 2026-12-29 라운드 14r: NB2 캐릭터는 키 57px · 몸통 정중앙 = footY - 29 → 반지름 30(+맥동 0~1) 정원
    if (!death && E.shieldActive && E.shieldActive()) {
      const bubble = shieldBubbleGeom(P, t, camX);
      const psx = bubble.cx, bodyCy = bubble.cy, R_SHIELD = bubble.r;
      const pulse = bubble.pulse;
      g.save();
      // 은은한 원형 버블 채움 (가운데는 옅고 테두리로 갈수록 짙은 유리 느낌)
      const grad = g.createRadialGradient(psx, bodyCy - 5, R_SHIELD * 0.2, psx, bodyCy, R_SHIELD);
      grad.addColorStop(0, 'rgba(170,225,255,' + (0.04 + pulse * 0.03).toFixed(2) + ')');
      grad.addColorStop(0.72, 'rgba(140,210,255,' + (0.10 + pulse * 0.05).toFixed(2) + ')');
      grad.addColorStop(1, 'rgba(120,200,255,' + (0.22 + pulse * 0.08).toFixed(2) + ')');
      g.fillStyle = grad;
      g.beginPath(); g.arc(psx, bodyCy, R_SHIELD, 0, Math.PI * 2); g.fill();
      // 원형 테두리
      g.strokeStyle = 'rgba(150,220,255,' + (0.72 + pulse * 0.24).toFixed(2) + ')';
      g.lineWidth = 1.6;
      g.beginPath(); g.arc(psx, bodyCy, R_SHIELD, 0, Math.PI * 2); g.stroke();
      // 왼쪽 위 하이라이트 호
      g.strokeStyle = 'rgba(236,249,255,' + (0.55 + pulse * 0.25).toFixed(2) + ')';
      g.lineWidth = 1.2;
      g.beginPath(); g.arc(psx, bodyCy, R_SHIELD - 2.4, Math.PI * 1.08, Math.PI * 1.52); g.stroke();
      // 테두리를 따라 도는 반짝임 4개
      g.fillStyle = '#e8f6ff';
      for (let i = 0; i < 4; i++) {
        const a = t * 1.8 + i * Math.PI / 2;
        g.fillRect(Math.round(psx + Math.cos(a) * R_SHIELD), Math.round(bodyCy + Math.sin(a) * R_SHIELD), 2, 2);
      }
      g.restore();
    }
    // 이펙트
    rt.fx.forEach(function (fx) { drawFx(g, fx, camX); });
    // 픽셀 데미지 숫자 (캔버스 픽셀 격자 위에 직접 — 팝인·그라데이션·굵은 외곽선)
    rt.floats.forEach(function (f) { if (floatStyleOf(f)) drawPixelFloat(g, f, camX); });
    // 보스 페이즈 전환 컷신 (라운드 12) — 1→2 터지며 분열 · 2→3 검은 점액 합체
    if (cut && mapId === 'boss') Art.drawBossCutscene(g, cut, camX, t, { center: CFG.MAPS.boss.w / 2, spots: [240, 336, 432] });
    g.restore();

    /* ---------- 텍스트 레이어 ---------- */
    beginText(sx, sy);
    // 맵 표지판
    (E.mapData(mapId).signs || []).forEach(function (s) {
      if (mapId === 'town' && s.big) return;
      if (s.npc) return;   // NPC 이름 간판은 머리 위 이름표로 대신 표시
      const x = s.x - camX;
      if (x < -60 || x > V.W + 60) return;
      textOut(s.text, x, s.y, s.big ? 12 : 7, s.big ? '#ffd94a' : '#fff6d8', 'center', true);
    });
    mapNpcIds.forEach(function (id) {
      const n = W.NPCS[id];
      if (!n) return;
      const x = n.x - camX;
      if (x < -50 || x > V.W + 50) return;
      const nm = n.name;
      tg.font = font(6.2, true);
      const wN = tg.measureText(nm).width + 7;
      tg.fillStyle = 'rgba(24,18,34,0.82)';
      /* 2026-12-29 라운드 14r: NB2 NPC 키 57px — 이름표를 머리 위(GY-66~GY-57)로, 퀘스트 !/? 는 그 위로 올린다 */
      tg.fillRect(Math.round(x - wN / 2), Math.round(GY - 66), Math.round(wN), 9);
      textOut(nm, x, GY - 61.5, 6.2, '#fff6d8', 'center', true);
      if (n.role === 'quest') {
        const q = E.npcSubQuest(id);
        if (q) {
          const status = st.quests.subs[q.id];
          if (status === 'available' || status === 'ready') {
            // 2027-01-01 라운드 15: 퀘스트 ! / ? 아이콘 — 둥실둥실 바운드 + 후광 + 반짝임
            const col = status === 'available' ? '#ffd94a' : '#7ee36b';
            const bob = Math.round(Math.sin(t * 4.4 + x * 0.12) * 1.8);
            const iy = GY - 72 + bob;
            tg.globalAlpha = 0.28; tg.fillStyle = col;
            tg.beginPath(); tg.arc(x, iy, 6.6, 0, Math.PI * 2); tg.fill();
            tg.globalAlpha = 0.5; tg.strokeStyle = col; tg.lineWidth = 1.2;
            tg.beginPath(); tg.arc(x, iy, 7.6 + Math.sin(t * 6) * 0.8, 0, Math.PI * 2); tg.stroke();
            tg.globalAlpha = 1;
            textOut(status === 'available' ? '!' : '?', x, iy + 0.5, 13, col, 'center', true);
            if (Math.floor(t * 5) % 3 === 0) textOut('+', x + 8, iy - 6, 5.5, '#ffffff', 'center', true);
          }
        }
      }
    });
    // 몬스터 머리 위 HP 바 + 남은 HP 숫자 (잔상 바 포함)
    Object.values(rt.monsters).forEach(function (r) {
      if (r.map !== mapId) return;
      const sz = E.SIZES[r.type] || { w: 16, h: 12 };
      if (r.alive && !(cutHideB && r.def.black)) {
        const mcx = r.x - camX;
        if (mcx < -20 || mcx > V.W + 20) return;
        // 14t: 커진 몸집(SIZES)에 맞춰 HP 바 높이·폭을 올린다 (뿔 있는 레드 계열은 뿔 높이 9까지 여유)
        const topY = GY + r.jy - sz.h - 12;
        const mx = r.maxHp || r.def.hp;
        const hp = Math.max(0, r.hp);
        drawHpBar(mcx, topY, Math.max(26, sz.w), hp / mx, (r.hpGhost != null ? r.hpGhost : hp) / mx, monsterBarColor(r.type));
        textOut(CFG.Fmt.num(hp) + '/' + CFG.Fmt.num(mx), mcx, topY - 6.5, 5.6, '#ffffff', 'center', true);
      }
      if (r.shards) r.shards.forEach(function (shd, i) {
        if (!shd.alive) return;
        const mcx = shd.x - camX;
        if (mcx < -16 || mcx > V.W + 16) return;
        const shDef = r.type === 'b_red' ? CFG.MONSTERS.b_shard : CFG.MONSTERS.shard;
        const mx = shDef.hp, hp = Math.max(0, shd.hp);
        // 14t: 분열체 시각 크기 10×10 → 18×18 (SIZES.shard) — HP 바 위치·폭도 함께 올린다
        const shSz = E.SIZES.shard || { w: 18, h: 18 };
        const topY = GY + shd.jy - shSz.h - 8;
        drawHpBar(mcx, topY, Math.max(13, shSz.w), hp / mx, (shd.hpGhost != null ? shd.hpGhost : hp) / mx, r.def.black ? '#ff8a9a' : '#ffb37a');
        // 분열체는 간격이 좁아 남은 HP 숫자만 표시
        textOut(CFG.Fmt.num(hp), mcx, topY - 5.4, 4.8, '#fff2e8', 'center', true);
      });
    });
    // 포탈 라벨 (화면 가장자리에 왔을 때)
    (E.mapData(mapId).portals || []).forEach(function (pt) {
      // 14t: 포탈이 80px 아치로 커져 라벨을 아치 위(GY-88)로 올린다
      if (pt.side === 'left' && camX <= 4) textOut(pt.label, 6, GY - 88, 6.6, '#fff2a8', 'left', true);
      if (pt.side === 'right' && camX >= mapW - V.W - 4) textOut(pt.label, V.W - 6, GY - 88, 6.6, '#fff2a8', 'right', true);
    });
    // BOSS 봉인된 길 안내
    if (mapId === 'boss') {
      const gx = 628 - camX;
      if (gx < V.W + 30) {
        if (!st.flags.pathOpen) textOut('봉인된 길', gx, 66, 7, '#c8b8ff', 'center', true);
        else textOut('다음 지역 (준비 중)', gx, 66, 7, '#c8b8ff', 'center', true);
      }
    }
    // 다른 플레이어 이름표 + 말풍선
    remoteHere.forEach(function (pl) {
      const x = pl.x - camX;
      if (x < -60 || x > V.W + 60) return;
      textOut(pl.name || '모험가', x, GY - 61.5, 6.2, '#d8f0ff', 'center', true);
      if (pl.bubble && Date.now() < pl.bubbleUntil) drawBubble(pl.bubble, x, GY - 67);
    });
    // 내 캐릭터 머리 위 이름표 (칭호 포함 — [모험가] 전하율)
    const myName = E.displayName ? E.displayName() : E.playerName();
    const mySX = P.x - camX;
    textOut(myName, mySX, P.y - 61.5, 6.4, '#fff6d8', 'center', true);
    if (rt.bubble && Date.now() < rt.bubble.until) drawBubble(rt.bubble.text, mySX, P.y - 67);
    // NPC 대화 힌트 — 둥실 떠다니는 골드 테두리 말풍선 + [E] 키캡 (말풍선이 떠 있는 동안에는 숨김)
    if (rt.nearbyNpc && !(rt.bubble && Date.now() < rt.bubble.until)) {
      const n = W.NPCS[rt.nearbyNpc];
      const bobH = Math.round(Math.sin(t * 4.6) * 1.4);
      const px = P.x - camX, py = P.y - 74 + bobH;
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      tg.globalAlpha = 1; tg.textBaseline = 'middle';
      tg.font = font(5.9, true);
      const label = n.name + ' 대화';
      const tw = tg.measureText(label).width;
      const bw = Math.round(tw + 22), bh = 13;
      const bx = Math.round(px - bw / 2), by = Math.round(py - bh / 2);
      // 그림자 + 골드 테두리 + 짙은 패널
      tg.fillStyle = 'rgba(12,8,20,0.45)'; tg.fillRect(bx + 1, by + 2, bw, bh);
      tg.fillStyle = '#c9961a'; tg.fillRect(bx, by, bw, bh);
      tg.fillStyle = 'rgba(255,229,138,' + (0.55 + pulse * 0.4).toFixed(2) + ')'; tg.fillRect(bx, by, bw, 1);
      tg.fillStyle = '#2a2018'; tg.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
      tg.fillStyle = 'rgba(255,240,200,0.14)'; tg.fillRect(bx + 2, by + 2, bw - 4, 1);
      // 꼬리 (아래로 향한 뾰족한 꼬리)
      tg.fillStyle = '#c9961a'; tg.fillRect(bx + bw / 2 - 2, by + bh, 4, 1); tg.fillRect(bx + bw / 2 - 1, by + bh + 1, 2, 1);
      tg.fillStyle = '#2a2018'; tg.fillRect(bx + bw / 2 - 1, by + bh - 1, 2, 1);
      // [E] 키캡
      const kx = bx + 4, ky = by + 2;
      tg.fillStyle = '#5c3b22'; tg.fillRect(kx, ky, 10, 9);
      tg.fillStyle = '#f2d8a0'; tg.fillRect(kx + 1, ky + 1, 8, 7);
      tg.fillStyle = 'rgba(255,255,255,0.55)'; tg.fillRect(kx + 1, ky + 1, 8, 1);
      tg.fillStyle = '#3a2412'; tg.font = font(6.4, true); tg.textAlign = 'center';
      tg.fillText('E', kx + 5, ky + 5);
      // 이름
      tg.font = font(5.9, true); tg.textAlign = 'left';
      tg.fillStyle = '#fff6d8'; tg.fillText(label, kx + 13, by + bh / 2 + 0.5);
    }
    // 보스 페이즈 전환 컷신 자막 (라운드 12)
    if (cut && mapId === 'boss') {
      const cLabel = cut.kind === 'p1to2' ? '킹 슬라임 — 분열!' : '작은 검은 점액 — 합체!';
      textOut(cLabel, V.W / 2, 62, 11, '#ffd94a', 'center', true);
    }
    // 떠다니는 텍스트 (아이템 획득·분열 안내 등 한글이 섞인 것) + 크리티컬 「치명」 라벨
    rt.floats.forEach(function (f) {
      if (floatStyleOf(f)) {
        if (f.style === 'crit' && f._lab) {
          const a2 = Math.max(0, 1 - f.t / f.life);
          tg.globalAlpha = Math.min(1, a2 * 1.8);
          textOut('치명', f._lab.x, f._lab.y, 6.4, '#ffe58a', 'center', true);
          tg.globalAlpha = 1;
        }
        return;
      }
      const x = f.x - camX, y = f.y;
      const a = Math.max(0, 1 - f.t / f.life);
      tg.globalAlpha = Math.min(1, a * 1.7);
      const pop = f.t < 0.09 ? 1.18 : 1;
      textOut(f.text, x, y, (f.size || 7) * pop, f.color, 'center', true);
      tg.globalAlpha = 1;
    });
    // 보스(킹 슬라임) 리스폰 카운트다운 — 보스방 맵 가운데
    if (mapId === 'boss') drawBossRespawnCountdown(rt.king, now, camX);
    tg.setTransform(1, 0, 0, 1, 0, 0);
  }

  function draw() {
    tGlobal += 1 / 60;
    if (!g) return;
    if (title) {
      drawTitle(tGlobal);
      beginText(0, 0);
      tg.setTransform(1, 0, 0, 1, 0, 0);
      return;
    }
    drawGame(tGlobal);
  }

  function setTitle(v) { title = v; }

  const skillIconCache = {};
  const uiIconCache = {};
  global.SL.Render = {
    init: init, draw: draw, setTitle: setTitle, resizeText: resizeText, shieldBubbleGeom: shieldBubbleGeom,
    skillIconURL: function (kind) {
      if (skillIconCache[kind]) return skillIconCache[kind];
      const c = document.createElement('canvas'); c.width = 16; c.height = 16;
      const cx = c.getContext('2d'); cx.imageSmoothingEnabled = false;
      Art.drawSkillIcon(cx, kind);
      skillIconCache[kind] = c.toDataURL();
      return skillIconCache[kind];
    },
    /* 12.28: UI 정사각형 픽셀 아이콘 (sword · armor · exchange · synth · decomp) */
    uiIconURL: function (kind) {
      if (uiIconCache[kind]) return uiIconCache[kind];
      const c = document.createElement('canvas'); c.width = 16; c.height = 16;
      const cx = c.getContext('2d'); cx.imageSmoothingEnabled = false;
      Art.drawUiIcon(cx, kind);
      uiIconCache[kind] = c.toDataURL();
      return uiIconCache[kind];
    },
    iconURL: function (key) {
      if (iconCache[key]) return iconCache[key];
      const c = document.createElement('canvas'); c.width = 16; c.height = 16;
      const cx = c.getContext('2d'); cx.imageSmoothingEnabled = false;
      Art.drawItemIcon(cx, key, 0, 0, 1);
      iconCache[key] = c.toDataURL();
      return iconCache[key];
    },
    debugCountdown: function () {
      const E = global.SL.Engine, k = E.rt.king, st = E.getState();
      if (!st || st.player.map !== 'boss' || !k) return null;
      if (k.phase !== 1 || k.alive || !(k.respawnAt > 0)) return null;
      const left = k.respawnAt - Date.now();
      return { text: mmss(left), lines: ['리스폰까지', '남은 시간', mmss(left)], leftMs: left, cx: Math.round(CFG.MAPS.boss.w / 2 - Math.round(E.rt.cam.x)), y: 86, bw: 112, bh: 66 };
    },
  };
})(window);
