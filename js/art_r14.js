/* ============================================================
 * js/art_r14.js : 모험의 숲 RPG 0.3v — 라운드 14 아트 오버레이
 *  · 저도트 스프라이트(플레이어 커마 합성 · NPC 5인/스누즈 3포즈/경호원 · 슬라임 4종 4프레임 · 킹 3페이즈)
 *  · 중도트 배경 3종(패럴랙스 + 바닥 스트립) · 대화 초상화 경로
 *  · js/art.js 의 절차적 드로잉은 이미지 미로드 시 폴백으로 그대로 유지
 * ============================================================ */
(function (global) {
  'use strict';
  const SL = global.SL;
  const CFG = SL.CFG, V = CFG.VIEW, GY = V.GROUND_Y;
  const Art = SL.Art;
  const R14 = SL.R14 || null;

  function R(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ------------------------------------------------------------
   * 이미지 로더
   * ------------------------------------------------------------ */
  const IMG = {};
  const IMG_LIST = [];
  function reg(key, src) {
    if (!src || IMG[key]) return;
    const im = new Image();
    im._ok = false; im._err = false;
    im.onload = function () { im._ok = true; clearCaches(); };
    im.onerror = function () { im._err = true; };
    im.src = src;
    IMG[key] = im; IMG_LIST.push(key);
  }
  function imgOk(key) { const im = IMG[key]; return !!(im && im._ok && im.naturalWidth > 0); }
  let preloadStarted = false;
  function preloadAssets() {
    if (preloadStarted || !R14) return;
    preloadStarted = true;
    R14.look.poses.forEach(function (p, i) { reg('pose_' + i, p.src); });
    ['eyes', 'nose', 'mouth', 'hair'].forEach(function (kind) {
      R14.look[kind].forEach(function (p, i) { if (p.src) reg('part_' + kind + '_' + (i + 1), p.src); });
    });
    Object.keys(R14.npcs).forEach(function (k) { reg('npc_' + k, R14.npcs[k].src); });
    Object.keys(R14.slimes).forEach(function (t) {
      R14.slimes[t].forEach(function (p, f) { reg('slime_' + t + '_' + f, p.src); });
    });
    Object.keys(R14.bg).forEach(function (k) { reg('bg_' + k, R14.bg[k].src); });
  }
  function assetsStatus() {
    let loaded = 0; const pending = [], failed = [];
    IMG_LIST.forEach(function (k) {
      if (imgOk(k)) loaded++;
      else if (IMG[k] && IMG[k]._err) failed.push(k);
      else pending.push(k);
    });
    return { total: IMG_LIST.length, loaded: loaded, pending: pending.length, failed: failed, ready: loaded === IMG_LIST.length && failed.length === 0, portraits: Object.keys(R14 ? R14.portraits : {}).map(function (k) { return R14.portraits[k].src; }) };
  }

  /* ------------------------------------------------------------
   * 커마(외형) — 팔레트·마커 치환·합성 캐시
   * ------------------------------------------------------------ */
  const LOOK_KEYS = ['eyes', 'nose', 'mouth', 'hair', 'eyeColor', 'browColor', 'lipColor', 'hairColor'];
  let heroLook = R14 ? Object.assign({}, R14.look.defaults) : { eyes: 1, nose: 1, mouth: 2, hair: 1, eyeColor: 2, browColor: 2, lipColor: 1, hairColor: 3 };
  function lookCounts() { return (R14 && R14.look.counts) || { eyes: 8, nose: 8, mouth: 8, hair: 16, eyeColor: 8, browColor: 8, lipColor: 8, hairColor: 8 }; }
  function lookDefaults() { return Object.assign({}, (R14 && R14.look.defaults) || heroLook); }
  function sanitizeLook(l) {
    const c = lookCounts(); const o = {}; const d = lookDefaults();
    LOOK_KEYS.forEach(function (k) {
      let v = parseInt(l && l[k], 10);
      if (!isFinite(v)) v = d[k];
      v = Math.max(1, Math.min(c[k] || 8, v | 0));
      o[k] = v;
    });
    return o;
  }
  function setHeroLook(l) { heroLook = sanitizeLook(l); }
  function getHeroLook() { return Object.assign({}, heroLook); }
  function lookKey(l) { return LOOK_KEYS.map(function (k) { return l[k]; }).join(','); }
  function lookForUid(uid) {
    const l = lookDefaults();
    if (!uid) return l;
    let h = 0; const s = String(uid);
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    l.hair = (h % 16) + 1; l.hairColor = (h % 8) + 1; l.eyes = ((h >> 3) % 8) + 1; l.mouth = ((h >> 6) % 8) + 1;
    return sanitizeLook(l);
  }

  function parseHex(h) {
    h = String(h || '#000000').replace('#', '');
    return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
  }
  function mix(a, b, t) { return [Math.round(a[0] * (1 - t) + b[0] * t), Math.round(a[1] * (1 - t) + b[1] * t), Math.round(a[2] * (1 - t) + b[2] * t)]; }

  const recolorCache = {};
  const compCache = {};
  const tintCache = {};
  function clearCaches() { Object.keys(recolorCache).forEach(function (k) { delete recolorCache[k]; }); Object.keys(compCache).forEach(function (k) { delete compCache[k]; }); Object.keys(tintCache).forEach(function (k) { delete tintCache[k]; }); }

  function markerMap(kind, look) {
    const colors = R14.look.colors, mk = R14.look.markers; const map = [];
    if (kind === 'eyes') {
      const brow = parseHex(colors.brow[look.browColor - 1]), eye = parseHex(colors.eye[look.eyeColor - 1]);
      map.push([mk.brow[0], mk.brow[1], mk.brow[2], brow[0], brow[1], brow[2]]);
      map.push([mk.iris[0], mk.iris[1], mk.iris[2], eye[0], eye[1], eye[2]]);
    } else if (kind === 'mouth') {
      const lip = parseHex(colors.lip[look.lipColor - 1]); const line = mix(lip, [64, 34, 24], 0.55);
      map.push([mk.lip[0], mk.lip[1], mk.lip[2], lip[0], lip[1], lip[2]]);
      map.push([mk.lipLine[0], mk.lipLine[1], mk.lipLine[2], line[0], line[1], line[2]]);
    } else if (kind === 'hair') {
      const set = colors.hair[look.hairColor - 1].map(parseHex);
      for (let i = 0; i < 4; i++) map.push([mk.hair[i][0], mk.hair[i][1], mk.hair[i][2], set[i][0], set[i][1], set[i][2]]);
    }
    return map;
  }
  function recolorPart(kind, partIdx, look) {
    const ck = kind + '|' + partIdx + '|' + (kind === 'eyes' ? look.eyeColor + '_' + look.browColor : kind === 'mouth' ? look.lipColor : kind === 'hair' ? look.hairColor : '0');
    if (recolorCache[ck]) return recolorCache[ck];
    const img = IMG['part_' + kind + '_' + (partIdx + 1)];
    if (!img || !img._ok) return null;
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(img, 0, 0);
    if (kind !== 'nose') {
      const data = x.getImageData(0, 0, c.width, c.height); const d = data.data;
      const map = markerMap(kind, look);
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue;
        for (let k = 0; k < map.length; k++) {
          const m = map[k];
          if (d[i] === m[0] && d[i + 1] === m[1] && d[i + 2] === m[2]) { d[i] = m[3]; d[i + 1] = m[4]; d[i + 2] = m[5]; break; }
        }
      }
      x.putImageData(data, 0, 0);
    }
    recolorCache[ck] = c; return c;
  }

  const PAD = 18;
  function getHeroCanvas(poseIdx, look) {
    if (!R14) return null;
    const pose = R14.look.poses[poseIdx]; if (!pose) return null;
    const key = poseIdx + '|' + lookKey(look);
    if (compCache[key]) return compCache[key];
    const base = IMG['pose_' + poseIdx];
    if (!base || !base._ok) return null;
    const W = pose.w + 2 * PAD, H = pose.h + PAD;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(base, PAD, PAD);
    const fx = PAD + pose.face[0], fy = PAD + pose.face[1];
    ['hair', 'eyes', 'nose', 'mouth'].forEach(function (kind) {
      const idx = look[kind] - 1;
      const p = R14.look[kind][idx]; if (!p || !p.src) return;
      const im = recolorPart(kind, idx, look); if (!im) return;
      x.drawImage(im, Math.round(fx + p.dx), Math.round(fy + p.dy));
    });
    const out = { canvas: c, w: W, h: H, ax: pose.ax, ay: pose.ay, poseIdx: poseIdx };
    compCache[key] = out; return out;
  }

  /* ------------------------------------------------------------
   * 플레이어 (커마 합성 + 장착 막대기 + 보호구)
   * ------------------------------------------------------------ */
  const POSE_HAND = [[6.2, -20.5], [6.0, -20.5], [6.4, -20.5], [20.5, -29.5]];
  const ATT_ANIM = Art.ATT_ANIM || 0.22, SKL_ANIM = Art.SKL_ANIM || 0.42;
  const origDrawPlayer = Art.drawPlayer;

  function drawStickAt(ctx, hx, hy, ang, len, f, glow, t) {
    const dx = Math.cos(ang) * f, dy = Math.sin(ang);
    const tx = hx + dx * len, ty = hy + dy * len;
    Art.drawStickLine(ctx, hx, hy, tx, ty, 1);
    if (glow) {
      R(ctx, tx - 1, ty - 5 - (Math.floor(t * 20) % 2), 2, 2, '#fff2a8');
      R(ctx, tx + 3, ty + 1, 2, 2, '#fff2a8');
      R(ctx, tx - 5, ty + 2, 2, 2, '#ffd94a');
    }
    return { tx: tx, ty: ty };
  }

  /* 보호구 픽셀 오버레이 — 발 위치(0,0) 기준, 오른쪽 보기 → facing<0 이면 좌우 반전 */
  function drawArmorOverlay(ctx, sx, footY, f, bob, poseIdx, armor) {
    if (!armor) return;
    const OL = '#2a2030';
    ctx.save();
    ctx.translate(Math.round(sx), Math.round(footY + bob));
    ctx.scale(f, 1);
    function P(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
    if (armor.head) {
      P(-9, -47, 18, 2, OL); P(-8, -45, 16, 4, '#ffd23f'); P(-8, -41, 16, 2, '#e5b832');
      P(-10, -40, 20, 2, OL); P(-9, -40, 18, 1, '#c9961a'); P(-3, -46, 6, 2, '#fff2a8'); P(-1, -44, 2, 4, '#c9961a');
    }
    if (armor.body) {
      P(-7, -27, 14, 2, OL); P(-8, -25, 16, 12, OL); P(-7, -25, 14, 11, '#f07a1a');
      P(-7, -25, 14, 1, '#ff9a2e'); P(-1, -25, 2, 11, '#ffe066'); P(-7, -19, 14, 1, '#ffe066'); P(-7, -14, 14, 1, '#c05a10');
    }
    if (armor.legs) {
      P(-7, -11, 7, 5, OL); P(0, -11, 7, 5, OL); P(-6, -11, 5, 4, '#3f5a8a'); P(1, -11, 5, 4, '#3f5a8a');
      P(-6, -11, 5, 1, '#c9961a'); P(1, -11, 5, 1, '#c9961a');
    }
    if (armor.feet) {
      P(-7, -4, 7, 3, OL); P(0, -4, 7, 3, OL); P(-6, -4, 6, 2, '#f0f0f0'); P(1, -4, 6, 2, '#f0f0f0');
      P(-5, -3, 3, 1, '#e2503c'); P(2, -3, 3, 1, '#e2503c');
    }
    ctx.restore();
  }

  function drawPlayer(ctx, P, t, hasWeapon, attackAnim, skillAnim, hurtAnim, invulnBlink, camX, lookOrPal, armor) {
    const look = (lookOrPal && lookOrPal.eyes != null) ? sanitizeLook(lookOrPal) : heroLook;
    const sx = Math.round(P.x - (camX || 0)), footY = Math.round(P.y);
    const moving = !!P.moving && P.onGround;
    const animT = (P.animT != null ? P.animT : t);
    const f = P.facing >= 0 ? 1 : -1;

    let poseIdx = 0;
    if (skillAnim > 0 || attackAnim > 0) poseIdx = 3;
    else if (moving) poseIdx = (Math.floor(animT * 11) % 2 === 0) ? 1 : 2;
    const walk = moving ? (Math.floor(animT * 11) % 4) : 0;
    const step = walk === 1 ? 1 : walk === 3 ? 2 : 0;
    const bob = P.onGround ? (moving ? (walk === 2 ? -1 : 0) : (Math.floor(t * 2.2) % 2 === 0 ? 0 : 1)) : 0;

    const comp = getHeroCanvas(poseIdx, look);
    if (!comp) {
      // 이미지 미로드 폴백: 기존 절차적 드로잉
      const pal = lookOrPal && lookOrPal.tunic ? lookOrPal : null;
      return origDrawPlayer(ctx, P, t, hasWeapon, attackAnim, skillAnim, hurtAnim, invulnBlink, camX, pal);
    }

    // 바닥 그림자
    const shY = P.onGround ? footY : GY;
    const shW = P.onGround ? 16 : Math.max(8, Math.round(16 - (GY - footY) * 0.18));
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(sx - Math.floor(shW / 2), shY, shW, 2);

    // 합성 스프라이트 (발이 footY 에 닿도록, 앵커 x 중심)
    ctx.save();
    ctx.translate(sx, 0);
    ctx.scale(f, 1);
    const lx = -(PAD + comp.ax);
    const ly = Math.round(footY - comp.ay + bob - PAD);
    ctx.drawImage(comp.canvas, lx, ly);
    ctx.restore();

    // 보호구 오버레이 (합성 스프라이트 위)
    drawArmorOverlay(ctx, sx, footY, f, bob, poseIdx, armor);

    // 앞팔 + 막대기 포즈 (drawStickLine 공유)
    const hand = POSE_HAND[poseIdx] || POSE_HAND[0];
    let ang = -0.85 + Math.sin(t * 2) * 0.04, wlen = 13, glow = false;
    if (skillAnim > 0) {
      const pr = 1 - Math.min(1, skillAnim / SKL_ANIM);
      if (pr < 0.28) { ang = -1.5 - (pr / 0.28) * 0.9; wlen = 15; glow = true; }
      else if (pr < 0.62) { const q = (pr - 0.28) / 0.34; ang = -2.2 + q * 3.0; wlen = 19; glow = q > 0.4; }
      else { const q = (pr - 0.62) / 0.38; ang = 0.8 - q * 0.5; wlen = 18; glow = q < 0.4; }
    } else if (attackAnim > 0) {
      const pr = 1 - Math.min(1, attackAnim / ATT_ANIM);
      if (pr < 0.22) { ang = -1.2 - (pr / 0.22) * 1.0; wlen = 14; }
      else if (pr < 0.68) { const q = (pr - 0.22) / 0.46; ang = -2.2 + q * 2.85; wlen = 17; }
      else { const q = (pr - 0.68) / 0.32; ang = 0.65 - q * 0.25; wlen = 16; }
    } else if (!P.onGround) { ang = -1.2; wlen = 13; }
    else if (moving) { ang = -0.85 + (step === 1 ? -0.14 : step === 2 ? 0.12 : 0); wlen = 13; }

    if (hasWeapon) {
      // 손 위치는 포즈 앵커 기준 → 월드 좌표
      const hx = sx + f * hand[0], hy = footY + hand[1] + bob;
      drawStickAt(ctx, hx, hy, ang, wlen, f, glow, t);
    }

    // 피격 연출
    if (hurtAnim > 0) {
      ctx.fillStyle = 'rgba(255,80,80,0.20)';
      ctx.fillRect(sx - 9, footY - 46, 18, 44);
      R(ctx, sx - 12, footY - 34, 2, 2, '#ff8a70'); R(ctx, sx + 11, footY - 26, 2, 2, '#ff8a70');
    }
    // 무적 반짝임 (캐릭터는 항상 선명하게 유지)
    if (invulnBlink) {
      const ph = Math.floor(t * 14) % 4;
      R(ctx, sx - 11 + ph * 2, footY - 44, 2, 2, '#bfe6ff');
      R(ctx, sx + 9 - ph * 2, footY - 8, 2, 2, '#bfe6ff');
      R(ctx, sx - 13 + ph, footY - 22, 2, 2, '#fff2a8');
      R(ctx, sx + 11 - ph, footY - 32, 2, 2, '#fff2a8');
    }
  }

  /* ------------------------------------------------------------
   * NPC · 스누즈 모션
   * ------------------------------------------------------------ */
  const origDrawNpc = Art.drawNpc;
  const origDrawSnooze = Art.drawSnooze;
  const snoozeAnim = { stand: false, t0: -99 };

  function drawSpriteAnchor(ctx, meta, img, x, footY, sc) {
    sc = sc || 1;
    const w = Math.round(meta.w * sc), h = Math.round(meta.h * sc);
    ctx.drawImage(img, Math.round(x - meta.ax * sc), Math.round(footY - meta.ay * sc), w, h);
  }

  function drawSnoozeR14(ctx, x, footY, t, stand) {
    if (snoozeAnim.stand !== !!stand) { snoozeAnim.stand = !!stand; snoozeAnim.t0 = t; }
    let key = 'snooze_sit';
    if (stand) key = (t - snoozeAnim.t0 < 0.34) ? 'snooze_mid' : 'snooze_stand';
    let meta = R14 && R14.npcs[key];
    let img = IMG['npc_' + key];
    if (!meta || !img || !img._ok) { return origDrawSnooze(ctx, x, footY, t, stand); }
    // 의자·그림자
    R(ctx, Math.round(x) - 8, footY - 1, 16, 2, 'rgba(0,0,0,0.22)');
    drawSpriteAnchor(ctx, meta, img, x, footY, 1);
    if (!stand) {
      // 쿨쿨 Zzz (자는 동안만)
      const zt = Math.floor(t * 1.4) % 3;
      const zx = Math.round(x) + 8, zy = Math.round(footY) - meta.h - 2 - zt * 2;
      R(ctx, zx, zy, 3, 3, '#fff2a8'); R(ctx, zx + 2, zy - 4 - zt, 2, 2, '#ffd94a');
      const b = Math.sin(t * 2.2) > 0 ? 0 : 1;
      R(ctx, zx - 4, zy + 6 - b, 3, 1, '#dff6ff'); R(ctx, zx - 3, zy + 4 - b, 2, 2, '#bfe6ff');
    }
  }

  function drawNpc(ctx, look, x, footY, t, opt) {
    if (look === 'snooze') { drawSnoozeR14(ctx, x, footY, t, !!(opt && opt.stand)); return; }
    if (!R14) return origDrawNpc(ctx, look, x, footY, t, opt);
    const key = (R14.npcSprite && R14.npcSprite[look]) || 'bron';
    const meta = R14.npcs[key]; const img = IMG['npc_' + key];
    if (!meta || !img || !img._ok) return origDrawNpc(ctx, look, x, footY, t, opt);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(Math.round(x) - 7, Math.round(footY) - 1, 14, 2);
    drawSpriteAnchor(ctx, meta, img, x, footY, 1);
  }

  function drawSnooze(ctx, x, footY, t, stand) { drawSnoozeR14(ctx, x, footY, t, stand); }

  /* ------------------------------------------------------------
   * 슬라임 4종 (그린/옐로우/레드/킹) × 4프레임(Idle/Jump/Attack/Hurt) + 블랙 틴트
   * ------------------------------------------------------------ */
  const origDrawSlime = Art.drawSlime;
  const origDrawShard = Art.drawShard;
  const origDrawKing = Art.drawKing;

  function slimeCanvas(key, frame, black) {
    const ck = key + '_' + frame + (black ? '_b' : '');
    if (tintCache[ck]) return tintCache[ck];
    const img = IMG['slime_' + key + '_' + frame];
    if (!img || !img._ok) return null;
    if (!black) { tintCache[ck] = img; return img; }
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(img, 0, 0);
    x.globalCompositeOperation = 'source-atop';
    x.fillStyle = 'rgba(42,26,84,0.90)'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = 'rgba(150,120,235,0.32)'; x.fillRect(0, 0, c.width, Math.max(1, Math.round(c.height * 0.40)));
    x.globalCompositeOperation = 'source-over';
    tintCache[ck] = c; return c;
  }

  function drawSlime(ctx, type, x, footY, jy, facing, t, hitFlash, state, stateT, burn) {
    const key = type === 'b_green' ? 'green' : type === 'b_yellow' ? 'yellow' : type === 'b_red' ? 'red' : type;
    const black = String(type).indexOf('b_') === 0;
    const sp = R14 && R14.slimes && R14.slimes[key];
    if (!sp) return origDrawSlime(ctx, type, x, footY, jy, facing, t, hitFlash, state, stateT, burn);
    let frame = 0;
    if (hitFlash > 0.02) frame = 3;
    else if (state === 'windup' || state === 'jwindup' || state === 'compress' || state === 'jump') frame = 1;
    else if (state === 'attack' || state === 'shock') frame = 2;
    const meta = sp[frame];
    const cv = meta ? slimeCanvas(key, frame, black) : null;
    if (!meta || !cv) return origDrawSlime(ctx, type, x, footY, jy, facing, t, hitFlash, state, stateT, burn);

    const cx = Math.round(x), fy = Math.round(footY + jy);
    const sc = black ? 1.14 : 1;
    const w = Math.round(meta.w * sc), h = Math.round(meta.h * sc);
    const ax = meta.ax * sc, ay = meta.ay * sc;
    const bob = frame === 0 ? Math.round(Math.sin(t * 4 + x * 0.05)) : 0;
    const dy = Math.round(fy + bob - ay);
    const top = fy + bob - h;

    // 그림자
    const sw = Math.round(w * 0.55);
    R(ctx, cx - Math.floor(sw / 2), GY - 1, sw, 2, 'rgba(0,0,0,0.25)');

    // 예고 깜빡임(게임플레이 텔레그래프 — 스프라이트 위)
    if (state === 'windup' && Math.floor(t * 20) % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.fillRect(cx - w / 2, top, w, h); }
    if (state === 'jwindup' && Math.floor(t * 20) % 2 === 0) { ctx.fillStyle = 'rgba(255,120,90,0.36)'; ctx.fillRect(cx - w / 2, top, w, h); }

    ctx.save();
    if (facing < 0) { ctx.translate(cx, 0); ctx.scale(-1, 1); ctx.drawImage(cv, -Math.round(ax), dy, w, h); }
    else { ctx.drawImage(cv, cx - Math.round(ax), dy, w, h); }
    ctx.restore();

    if (hitFlash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (hitFlash > 0.08 ? 0.5 : 0.28) + ')'; ctx.fillRect(cx - w / 2, top, w, h); }
    if (state === 'windup' || state === 'jwindup') {
      // 머리 위 경고 기호 유지 (예고 표시)
      if (state === 'windup') { R(ctx, cx - 2, top - 6, 4, 4, '#ffd94a'); R(ctx, cx - 1, top - 7, 2, 1, '#ffd94a'); }
      else { R(ctx, cx - 2, top - 8, 4, 4, '#ff5a4a'); R(ctx, cx - 4, top - 5, 8, 2, '#ff5a4a'); R(ctx, cx - 1, top - 11, 2, 3, '#ff5a4a'); }
    }
    if (burn) { R(ctx, cx - 4, top - 3, 3, 2, '#ff9a3c'); R(ctx, cx + 2, top - 5, 2, 2, '#ffd94a'); }
  }

  function drawShard(ctx, x, jy, t, black, hitFlash) {
    const sp = R14 && R14.slimes && R14.slimes.red;
    if (!sp) return origDrawShard(ctx, x, jy, t, black, hitFlash);
    const frame = hitFlash > 0.02 ? 3 : 0;
    const meta = sp[frame]; const cv = meta ? slimeCanvas('red', frame, !!black) : null;
    if (!meta || !cv) return origDrawShard(ctx, x, jy, t, black, hitFlash);
    const cx = Math.round(x) + (hitFlash > 0 ? (Math.floor(hitFlash * 90) % 2 ? 1 : -1) : 0);
    const fy = Math.round(GY + jy);
    const wob = Math.round(Math.sin(t * 12 + x) * 0.8);
    const w = 15, h = Math.max(1, Math.round(w * meta.h / meta.w));
    R(ctx, cx - 6, GY - 1, 12, 2, 'rgba(0,0,0,0.22)');
    ctx.drawImage(cv, cx - Math.floor(w / 2) + wob, fy - h, w, h);
    if (hitFlash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (hitFlash > 0.08 ? 0.55 : 0.3) + ')'; ctx.fillRect(cx - w / 2, fy - h, w, h); }
  }

  function kingFrameFor(k) {
    if (k.hitFlash > 0.02) return 3;
    if (k.mode === 'compress') return 2;
    if (k.mode === 'leap' || k.mode === 'mark' || k.mode === 'fall' || k.mode === 'jump') return 1;
    return 0;
  }

  function drawKing(ctx, k, t) {
    if (k.phase === 3) return drawKingFinalR14(ctx, k, t);
    const sp = R14 && R14.slimes && R14.slimes.king;
    if (!sp) return origDrawKing(ctx, k, t);
    const frame = kingFrameFor(k);
    const meta = sp[frame]; const cv = slimeCanvas('king', frame, false);
    if (!meta || !cv) return origDrawKing(ctx, k, t);
    const x = Math.round(k.x) + (k.hitFlash > 0 ? (Math.floor(k.hitFlash * 90) % 2 ? 2 : -2) : 0);
    const yOff = k.yOff || 0; const fy = Math.round(GY + yOff);
    const sw = Math.round(56 * Math.max(0, 1 - Math.max(0, -yOff) / 170));
    if (sw >= 8) R(ctx, x - Math.floor(sw / 2), GY - 2, sw, 3, 'rgba(0,0,0,0.3)');
    const f = (k.facing != null ? k.facing : (k.targetX != null && k.targetX < k.x ? -1 : 1)) >= 0 ? 1 : -1;
    ctx.save();
    if (f < 0) { ctx.translate(x, 0); ctx.scale(-1, 1); ctx.drawImage(cv, -Math.round(meta.ax), Math.round(fy - meta.ay)); }
    else { ctx.drawImage(cv, x - Math.round(meta.ax), Math.round(fy - meta.ay)); }
    ctx.restore();
    if (k.hitFlash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (k.hitFlash > 0.08 ? 0.4 : 0.22) + ')'; ctx.fillRect(x - meta.w / 2, fy - meta.h, meta.w, meta.h); }
  }

  /* 3페이즈 「최후의 발악 킹 슬라임」 — 26×26 크기 · roll(구르기)/dizzy(헤롱헤롱) */
  function drawKingFinalR14(ctx, k, t) {
    const sp = R14 && R14.slimes && R14.slimes.king;
    if (!sp) return origDrawKing(ctx, k, t);
    const dir = (k.facing || (k.rollVx >= 0 ? 1 : -1)) >= 0 ? 1 : -1;
    const hitShake = k.hitFlash > 0 ? (Math.floor(k.hitFlash * 90) % 2 ? 2 : -2) : 0;
    const W3 = CFG.KING_FINAL.w, H3 = CFG.KING_FINAL.h, HD = CFG.KING_FINAL.dizzyH;
    if (k.mode === 'dizzy') {
      const frame = 3; const meta = sp[frame]; const cv = slimeCanvas('king', frame, false);
      if (!meta || !cv) return origDrawKing(ctx, k, t);
      const wob = Math.round(Math.sin(t * 14) * 1.5);
      const x = Math.round(k.x) + wob + hitShake;
      const w = Math.round(W3 * 1.12), h = Math.round(w * meta.h / meta.w);
      R(ctx, x - 11, GY - 2, 22, 3, 'rgba(0,0,0,0.3)');
      ctx.drawImage(cv, x - Math.floor(w / 2), GY - h, w, h);
      // 머리 위 빙글빙글 도는 별 3개
      const cy = GY - h - 3;
      for (let i = 0; i < 3; i++) {
        const a = t * 3.4 + i * (Math.PI * 2 / 3);
        const sx = Math.round(x + Math.cos(a) * 11), sy = Math.round(cy + Math.sin(a) * 3);
        R(ctx, sx - 1, sy - 2, 3, 5, '#3a2a10'); R(ctx, sx - 2, sy - 1, 5, 3, '#3a2a10');
        R(ctx, sx - 1, sy - 1, 3, 3, i % 2 ? '#ffe066' : '#fff2a8'); R(ctx, sx, sy, 1, 1, '#ffffff');
      }
      for (let i = 0; i < 4; i++) {
        const a = -t * 2.2 + i * 1.57;
        R(ctx, x + Math.cos(a) * 14, cy + 8 + Math.sin(a) * 3, 2, 2, 'rgba(200,180,255,0.75)');
      }
      if (k.hitFlash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (k.hitFlash > 0.08 ? 0.45 : 0.25) + ')'; ctx.fillRect(x - w / 2, GY - h, w, h); }
      return;
    }
    // mode 'roll' — 작아진 공처럼 굴러간다 (회전)
    const frame = 2; const meta = sp[frame]; const cv = slimeCanvas('king', frame, false);
    if (!meta || !cv) return origDrawKing(ctx, k, t);
    const x = Math.round(k.x) + hitShake;
    const w = Math.round(W3 * 1.2), h = Math.round(w * meta.h / meta.w);
    const cyc = GY - Math.round(H3 / 2);
    R(ctx, x - (Math.round(W3 / 2) - 2), GY - 2, (Math.round(W3 / 2) - 2) * 2, 3, 'rgba(0,0,0,0.3)');
    for (let i = 0; i < 3; i++) R(ctx, x - dir * (Math.round(W3 / 2) + 2 + i * 3), cyc - 6 + i * 6, 6 - i * 2, 2, i === 0 ? '#9a8cff' : '#4a3a7a');
    ctx.save();
    ctx.translate(x, cyc);
    ctx.rotate((k.rollRot || 0) * dir);
    ctx.drawImage(cv, -Math.floor(w / 2), -Math.floor(h / 2), w, h);
    ctx.restore();
    // 사나운 눈 느낌의 작은 반짝임
    if (k.hitFlash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (k.hitFlash > 0.08 ? 0.45 : 0.25) + ')'; ctx.fillRect(x - w / 2, cyc - h / 2, w, h); }
  }

  /* 보스 페이즈 전환 컷신 — 기존 연출(파동·파편) 위에 킹 슬라임 스프라이트를 덧입힌다 */
  const origCutscene = Art.drawBossCutscene;
  function drawBossCutscene(ctx, cut, camX, t, xs) {
    if (origCutscene) origCutscene(ctx, cut, camX, t, xs);
    if (!cut || !R14) return;
    const sp = R14.slimes && R14.slimes.king; if (!sp) return;
    xs = xs || {};
    const total = cut.total > 0 ? cut.total : 1;
    const cx = Math.round((xs.center != null ? xs.center : 336) - camX);
    function kingAt(frame, targetW, bx, footY, shake) {
      const meta = sp[frame]; const cv = slimeCanvas('king', frame, false);
      if (!meta || !cv) return;
      const w = Math.round(targetW), h = Math.max(1, Math.round(w * meta.h / meta.w));
      ctx.drawImage(cv, Math.round(bx - w / 2 + (shake || 0)), Math.round(footY - h), w, h);
    }
    if (cut.kind === 'p1to2') {
      const burstAt = 0.34 * total;
      if (cut.t < burstAt) {
        const q = cut.t / burstAt;
        const w = Math.round((56 + 22 * q) * 1.12);
        const sh = Math.round(Math.sin(t * 60) * (q > 0.6 ? 2 : 1));
        kingAt(2, w, cx, GY, sh);
      }
    } else if (cut.kind === 'p2to3') {
      const gatherEnd = 0.50 * total, formEnd = 0.72 * total;
      if (cut.t >= gatherEnd && cut.t < formEnd) {
        const q = (cut.t - gatherEnd) / (formEnd - gatherEnd);
        kingAt(0, Math.round(28 + 32 * q), cx, GY, 0);
      } else if (cut.t >= formEnd) {
        kingAt(3, Math.round(CFG.KING_FINAL.w * 1.25), cx, GY, Math.round(Math.sin(t * 30)));
      }
    }
  }
  Art.drawBossCutscene = drawBossCutscene;

  /* ------------------------------------------------------------
   * 배경 3종 — 패럴랙스 + 바닥 스트립(월드 스크롤 타일)
   * ------------------------------------------------------------ */
  const BG_KEY = { town: 'village', meadow: 'meadow', swamp: 'meadow', nest: 'meadow', boss: 'cave' };
  function backdropInfo(mapId) {
    if (!R14) return null;
    const key = BG_KEY[mapId]; const meta = R14.bg[key];
    if (!meta) return null;
    if (!imgOk('bg_' + key)) return null;
    return { key: key, meta: meta, img: IMG['bg_' + key] };
  }
  function hasBackdrop(mapId) { return !!backdropInfo(mapId); }

  function drawBackdrop(ctx, mapId, camX, t) {
    const info = backdropInfo(mapId);
    if (!info) {
      Art.drawSky(ctx, null, t, mapId);
      Art.drawHills(ctx, mapId, camX, t);
      Art.drawGround(ctx, mapId, camX, (SL.Engine && SL.Engine.mapWidth) ? SL.Engine.mapWidth(mapId) : CFG.MAPS[mapId].w);
      return;
    }
    const meta = info.meta, img = info.img;
    const bw = 520, k = bw / meta.w, bh = Math.round(meta.h * k);   // 672×378 → 520×293
    const floorScaled = meta.floorY * k;
    const dy = Math.round(GY - floorScaled);                        // 바닥선을 GY 에 정렬
    const span = Math.max(1, bw - V.W + 8);
    const ox = Math.round(4 - ((camX * 0.12) % span));
    // 하늘 여백(배경이 위로 잘릴 때 대비)
    const skyCol = mapId === 'boss' ? '#160f22' : (mapId === 'nest' ? '#5a2226' : (mapId === 'swamp' ? '#7c9e8a' : '#bfe3f2'));
    R(ctx, 0, 0, V.W, GY, skyCol);
    ctx.drawImage(img, ox, dy, bw, bh);

    // 바닥 스트립: 바닥선 바로 위 16px ~ 이미지 끝을 480 폭으로 타일 (월드 스크롤 1:1)
    const sy0 = Math.max(0, meta.floorY - 16), sh = meta.h - sy0;
    const gy = GY, gh = V.H - GY, tileW = 480;
    let dx0 = -(Math.round(camX) % tileW);
    if (dx0 > 0) dx0 -= tileW;
    for (let i = 0; i < 2; i++) {
      const tx = dx0 + i * tileW;
      if (tx < V.W && tx + tileW > 0) ctx.drawImage(img, 0, sy0, meta.w, sh, tx, gy, tileW, gh);
    }

    // 지역 분위기 틴트 (습지·붉은 둥지)
    if (mapId === 'swamp') { ctx.fillStyle = 'rgba(38,92,78,0.26)'; ctx.fillRect(0, 0, V.W, V.H); }
    else if (mapId === 'nest') { ctx.fillStyle = 'rgba(150,44,30,0.28)'; ctx.fillRect(0, 0, V.W, V.H); }
    else if (mapId === 'boss') {
      // 동굴 위쪽 어둠 그라데이션 대신 은은한 보랏빛 반딧불
      for (let i = 0; i < 6; i++) {
        const fx = (i * 97 + t * 6) % V.W, fy2 = 30 + ((i * 53) % 90) + Math.sin(t * 1.4 + i) * 4;
        R(ctx, fx, fy2, 2, 2, i % 2 ? 'rgba(180,150,255,0.55)' : 'rgba(140,120,230,0.4)');
      }
    }
  }

  /* ------------------------------------------------------------
   * 오버라이드 적용 + 내보내기
   * ------------------------------------------------------------ */
  Art.drawPlayer = drawPlayer;
  Art.drawNpc = drawNpc;
  Art.drawSnooze = drawSnooze;
  Art.drawSlime = drawSlime;
  Art.drawShard = drawShard;
  Art.drawKing = drawKing;
  Art.drawBackdrop = drawBackdrop;
  Art.hasBackdrop = hasBackdrop;
  Art.preloadAssets = preloadAssets;
  Art.assetsStatus = assetsStatus;
  Art.setHeroLook = setHeroLook;
  Art.getHeroLook = getHeroLook;
  Art.sanitizeLook = sanitizeLook;
  Art.lookDefaults = lookDefaults;
  Art.lookForUid = lookForUid;
  Art.getLookCanvas = function (poseIdx, look) { return getHeroCanvas(poseIdx == null ? 0 : poseIdx, sanitizeLook(look || heroLook)); };
  Art.getPartCanvas = function (kind, idx, look) {
    const l = sanitizeLook(look || heroLook);
    if (kind === 'nose') { const im = IMG['part_nose_' + (idx + 1)]; return (im && im._ok) ? im : null; }
    return recolorPart(kind, idx, l);
  };
  Art.lookParts = function () { return R14 ? R14.look : null; };
  Art.portraitSrc = function (lookKeyName) {
    if (!R14) return null;
    const key = (R14.npcPortrait && R14.npcPortrait[lookKeyName]) || lookKeyName;
    const p = R14.portraits[key];
    return p ? p.src : null;
  };
  Art.spriteInfo = function () {
    return {
      imgs: IMG_LIST.length, black: !!slimeCanvas('green', 0, true),
      npcKeys: R14 ? Object.keys(R14.npcs) : [], slimeKeys: R14 ? Object.keys(R14.slimes) : [], bgKeys: R14 ? Object.keys(R14.bg) : [],
      snoozeAnim: { stand: snoozeAnim.stand, t0: snoozeAnim.t0 },
    };
  };

  // 자동 프리로드
  preloadAssets();
})(window);
