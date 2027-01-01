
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
  const R17 = __R17_DATA__;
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
  };
})(window);
