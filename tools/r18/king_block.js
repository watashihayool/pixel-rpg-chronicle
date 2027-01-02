  /* ---------- 킹 슬라임 (라운드 20 — 심플 클래식 수제 도트 블랙 젤리 + 3봉우리 금왕관) ----------
   * 2027-01-02 라운드 20: Python 픽셀 스튜디오(tools/r18)에서 4톤 셀 셰이딩 흑색 젤리·단순한 얼굴·
   *  깔끔한 3봉우리 금왕관·미니 킹을 프레임 레이어로 굽고, 런타임은 굽힌 레이어를 그대로 블릿한다.
   *  · 프레임 128×136 · 기준점 (64,128)=바닥 행 · 히트박스 KING 101×79 / KING_FINAL 26×26 불변
   *  · 레이어 id: 0 몸통(얼굴·광택·접지 포함) · 1 왕관
   *  · 팔레트 'k' 블랙 젤리(O#08090f · D#13151d · B#1e212b · L#2c313f · 글로스 h/W · 연노랑 눈 f · 골드 Y/Z/y · 루비 r)
   *    'r' 광폭화(검은 베이스 + 딥크림슨 림·붉은 눈 — HP 35% 이하·컷신)
   *  · 미니 킹 mini 세트 44×40 · 기준점 (22,38) — dizzy 3프레임(헤롱 x 눈) + roll 4프레임(구르는 o 눈)
   * ============================================================ */
  const R18 = __R18_DATA__;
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
    const a = r18Sil(frName, '#5a0d1e');
    const b = r18Sil(frName, '#d4203e');
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (a) { ctx.globalAlpha = 0.26 + 0.10 * pulse; ctx.drawImage(a, Math.round(sx - R18.AX * sc1), Math.round(footY - (R18.AY - 3) * sc1 - 3 * sc1), Math.round(R18.W * sc1), Math.round(R18.H * sc1)); }
    if (b) { ctx.globalAlpha = 0.26 + 0.14 * pulse; ctx.drawImage(b, Math.round(sx - R18.AX * sc2), Math.round(footY - (R18.AY - 3) * sc2 - 3 * sc2), Math.round(R18.W * sc2), Math.round(R18.H * sc2)); }
    ctx.restore();
    // 가벼운 잔불 3점 (과장하지 않고 조용히 피어오르는 딥크림슨 불티)
    for (let i = 0; i < 3; i++) {
      const ph = (t * 1.4 + i * 0.33) % 1;
      const px = Math.round(sx + Math.sin(i * 2.3 + t * 2.6) * (34 - i * 6));
      const py = Math.round(footY - 60 - ph * 20 + Math.sin(i + t * 3) * 2);
      if (ph < 0.55) { R(ctx, px, py - 2, 2, 3, '#d4203e'); R(ctx, px, py - 3, 2, 1, '#ff9a8a'); }
      else R(ctx, px, py - 1, 2, 2, '#8a1430');
    }
  }

  /* 왕관 — 컷신에서 부르는 굽힌 보석 왕관 레이어 블릿 (baseY = 밴드 아랫면 중심) */
  function drawKingCrown(ctx, cx, baseY, t, small, scaleMul) {
    const s = (small ? 0.55 : 1) * (scaleMul || 1);
    // 컷신은 '돔 꼭대기 + 3px(큰 왕관) / +2px(작은 왕관)' 를 baseY 로 넘긴다 — R20 왕관은 젤리 꼭대기에 4px 얹힌다
    const ay = R18.frames.roar.cb;
    r18DrawScaled(ctx, 'big', 'roar', 1, small ? 'k' : 'r', R18.AX, ay, Math.round(cx), Math.round(baseY + (small ? 2 : 1) * s), s, s);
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

