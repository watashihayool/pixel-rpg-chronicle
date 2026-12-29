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

  /* ---------- 이펙트 ---------- */
  function R2(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }

  function drawFx(ctx, fx, camX) {
    const x = fx.x - camX, y = fx.y;
    if (fx.type === 'slash') {
      const pr = Math.max(0, Math.min(1, fx.t / fx.life));
      const cx = x + fx.dir * 5, cy = y - 13;
      ctx.globalAlpha = Math.max(0, 1 - pr * pr * pr);
      const aStart = -1.45 + pr * 1.15, aEnd = 1.0;
      const rad = 22 + Math.sin(pr * Math.PI) * 4;
      for (let k = 0; k < 3; k++) {
        const rr = rad - k * 3;
        for (let i = 0; i <= 18; i++) {
          const a = aStart + (aEnd - aStart) * (i / 18);
          const px = cx + Math.cos(a) * rr * fx.dir, py = cy + Math.sin(a) * rr;
          const lead = i / 18;
          if (lead < 0.28 - k * 0.08) continue;
          const col = k === 0 ? (lead > 0.55 ? '#ffffff' : '#bfe6ff') : k === 1 ? '#9fd4ff' : '#6fb8ec';
          const sz = k === 0 ? (lead > 0.55 ? 4 : 3) : 2;
          R2(ctx, px - 1, py - 1, sz, sz, col);
        }
      }
      const ax = cx + Math.cos(aEnd) * rad * fx.dir, ay = cy + Math.sin(aEnd) * rad;
      R2(ctx, ax - 2, ay - 2, 5, 5, '#ffffff');
      R2(ctx, ax + Math.cos(aEnd + 0.5) * 5 * fx.dir, ay + Math.sin(aEnd + 0.5) * 5, 2, 2, '#e8f6ff');
      ctx.globalAlpha = 1;
    } else if (fx.type === 'skill') {
      const pr = Math.max(0, Math.min(1, fx.t / fx.life));
      const dir = fx.dir;
      if (pr < 0.3) {
        // 시전 준비: 몸 주위로 모여드는 황금빛 기
        const q = pr / 0.3;
        ctx.globalAlpha = 0.9;
        for (let i = 0; i < 8; i++) {
          const a = Math.PI * 2 * i / 8 + q * 1.4;
          const r = 22 * (1 - q) + 5;
          const px = x + Math.cos(a) * r, py = y - 13 + Math.sin(a) * r * 0.8;
          R2(ctx, px - 1, py - 1, 2 + (i % 2), 2, i % 2 ? '#ffe066' : '#fff2a8');
        }
        R2(ctx, x + dir * 6 - 2, y - 30, 4, 4, '#fff2a8');
        ctx.globalAlpha = 1;
      } else if (pr < 0.72) {
        const q = (pr - 0.3) / 0.42;
        // 큰 황금 초승달 참격
        const cx = x + dir * 5, cy = y - 13;
        const a0 = -1.45 + q * 0.9, a1 = 0.95;
        ctx.globalAlpha = 1 - q * 0.35;
        for (let pass = 0; pass < 2; pass++) {
          const rad = (pass === 0 ? 25 : 19) + q * 9;
          for (let i = 0; i <= 20; i++) {
            const a = a0 + (a1 - a0) * (i / 20);
            const px = cx + Math.cos(a) * rad * dir, py = cy + Math.sin(a) * rad;
            const lead = i / 20;
            const col = pass === 0 ? (lead > 0.6 ? '#ffffff' : '#ffe066') : (lead > 0.5 ? '#ffd94a' : '#ff9a3c');
            const sz = pass === 0 ? (lead > 0.6 ? 4 : 3) : 2;
            R2(ctx, px - 1, py - 1, sz, sz, col);
          }
        }
        // 전방 충격파 (방향성 지면 파동)
        const wx = x + dir * (10 + q * fx.range * 0.86);
        for (let i = 0; i < 5; i++) {
          const bh = 34 - i * 5;
          R2(ctx, wx - dir * i * 4 - 1, y - bh, 3, bh, i === 0 ? '#ffffff' : i === 1 ? '#ffe066' : 'rgba(255,180,70,' + (0.75 - i * 0.14).toFixed(2) + ')');
        }
        R2(ctx, wx - dir * 14 - 4, y - 3, 22, 3, 'rgba(255,224,102,0.8)');
        R2(ctx, wx - dir * 26 - 3, y - 6, 10, 3, 'rgba(255,224,102,0.45)');
        // 흩날리는 불꽃
        for (let i = 0; i < 6; i++) {
          const ang = -1.1 + i * 0.42;
          const r = 18 + q * 22 + (i % 2) * 6;
          R2(ctx, x + dir * (8 + Math.cos(ang) * r), y - 14 + Math.sin(ang) * r * 0.8, 2, 2, i % 2 ? '#fff2a8' : '#ffb04a');
        }
        ctx.globalAlpha = 1;
      } else {
        const q = (pr - 0.72) / 0.28;
        ctx.globalAlpha = Math.max(0, 1 - q);
        const wx = x + dir * (fx.range * 0.86) - 4;
        for (let i = 0; i < 4; i++) R2(ctx, wx - dir * i * 5, y - 10 - i * 6 - q * 10, 3, 3, i % 2 ? '#ffe066' : '#fff2a8');
        ctx.globalAlpha = 1;
      }
    } else if (fx.type === 'spark') {
      const pr = Math.min(1, fx.t / fx.life), r = 3 + pr * (fx.crit ? 15 : 11);
      ctx.globalAlpha = Math.max(0, 1 - pr);
      if (pr < 0.55) {
        const s = fx.crit ? 8 : 6;
        R2(ctx, x - s, y - 1, s * 2, 2, '#ffffff');
        R2(ctx, x - 1, y - s, 2, s * 2, '#ffffff');
      }
      for (let i = 0; i < 8; i++) {
        const a = Math.PI * 2 * i / 8 + 0.35;
        const rx = x + Math.cos(a) * r, ry = y + Math.sin(a) * r;
        R2(ctx, rx - 1, ry - 1, i % 2 ? 3 : 2, i % 2 ? 3 : 2, i % 2 ? '#ffe066' : '#ffffff');
      }
      ctx.globalAlpha = 1;
    } else if (fx.type === 'dust') {
      const pr = Math.min(1, fx.t / fx.life);
      ctx.globalAlpha = Math.max(0, 1 - pr);
      const d = fx.dir || 0;
      R2(ctx, x - 5 - d * pr * 8, y - 3 - pr * 5, 3, 3, '#e8d8b8');
      R2(ctx, x + 2 + d * pr * 8, y - 2 - pr * 4, 2, 2, '#d8c8a8');
      R2(ctx, x - 1 + d * pr * 3, y - 5 - pr * 8, 2, 2, '#f4e8cc');
      ctx.globalAlpha = 1;
    } else if (fx.type === 'heal') {
      const pr = Math.min(1, fx.t / fx.life);
      ctx.globalAlpha = Math.max(0, 1 - pr);
      const px = x + Math.sin(pr * 6) * 4, py = y - 12 - pr * 18;
      R2(ctx, px - 1, py - 4, 2, 8, '#9cff7a');
      R2(ctx, px - 4, py - 1, 8, 2, '#9cff7a');
      R2(ctx, px - 1, py - 2, 1, 2, '#e8ffe0');
      ctx.globalAlpha = 1;
    } else if (fx.type === 'shock') {
      Art.drawShockFx(ctx, Object.assign({}, fx, { x: x }));
    } else if (fx.type === 'shockmark') {
      Art.drawShockMark(ctx, Object.assign({}, fx, { x: x }));
    } else if (fx.type === 'deathburst') {
      // 사망 순간 붉은 픽셀 파편
      const pr = Math.min(1, fx.t / fx.life);
      ctx.globalAlpha = Math.max(0, 1 - pr);
      for (let i = 0; i < 12; i++) {
        const a = Math.PI * (1.05 + 0.9 * Art.hash(i + 7));
        const d = 6 + pr * (14 + 10 * Art.hash(i + 3));
        const px = x + Math.cos(a) * d, py = y - 2 + Math.sin(a) * d * 0.7 + pr * pr * 14;
        R2(ctx, px - 1, py - 1, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2, i % 2 ? '#ff5a5a' : '#c9302c');
      }
      ctx.globalAlpha = 1;
    } else if (fx.type === 'revive') {
      // 부활 모션: 하늘에서 내려오는 연두·황금 빛기둥 + 반짝이 파티클 + 바닥 빛무리
      const pr = Math.min(1, fx.t / fx.life);
      const fade = Math.max(0, 1 - pr * pr);
      ctx.globalAlpha = fade * 0.85;
      for (let col = -1; col <= 1; col++) {
        const w = col === 0 ? 10 : 6;
        R2(ctx, x + col * 9 - w / 2, 0, w, GY, col === 0 ? 'rgba(190,255,150,0.55)' : 'rgba(255,230,120,0.32)');
      }
      ctx.globalAlpha = Math.max(0, fade);
      for (let i = 0; i < 14; i++) {
        const hx = x + (Art.hash(i * 3.1 + 1) - 0.5) * 34;
        const py = GY - ((Art.hash(i * 7.7 + 2) + pr * 0.9) % 1) * 150;
        const sz = i % 3 === 0 ? 3 : 2;
        R2(ctx, hx, py, sz, sz, i % 2 ? '#fff2a8' : '#b9f28f');
      }
      const gr = Math.round(20 + pr * 16);
      R2(ctx, x - gr, GY - 3, gr * 2, 4, 'rgba(220,255,170,' + (0.5 * fade).toFixed(2) + ')');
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

  /* ---------- 플레이어 원형 보호막 버블 (라운드 14g: 48px 정픽셀 기준) ---------- */
  const SHIELD_BUBBLE = { cyOff: -26, rBase: 32 };   // 스프라이트 y -52(머리카락 끝) ~ 0(발 끝) 정중앙 · 반지름 32~33
  function shieldBubbleGeom(P, t, camX) {
    const c = (camX != null) ? camX : Math.round(global.SL.Engine.rt.cam.x);
    const pulse = 0.5 + 0.5 * Math.sin(t * 6);
    return { cx: Math.round(P.x - c), cy: Math.round(P.y) + SHIELD_BUBBLE.cyOff, r: SHIELD_BUBBLE.rBase + Math.round(pulse), pulse: pulse };
  }

  /* ---------- 타이틀 장면 ---------- */
  function drawTitle(t) {
    if (Art.drawBackdrop) {
      Art.drawBackdrop(g, 'meadow', 0, t);
    } else {
      Art.drawSky(g, null, t, 'meadow');
      Art.drawHills(g, 'meadow', 0, t);
      Art.drawGround(g, 'meadow', 0, CFG.MAPS.meadow.w);
      Art.drawTree(g, 60, GY, 1.3, '#6b4226', '#5ecf4f', '#b9f28f', '#3fa23a');
      Art.drawTree(g, 420, GY, 1.1, '#6b4226', '#5ecf4f', '#b9f28f', '#3fa23a');
      Art.drawBush(g, 150, GY, '#4fb84a', '#2f8f33');
      for (let i = 0; i < 10; i++) Art.drawFlower(g, 30 + i * 44, GY, ['#ff8ab0', '#ffd94a', '#ffffff'][i % 3]);
    }
    // 주인공
    Art.drawPlayer(g, { x: 150, y: GY, facing: 1, moving: false, onGround: true, animT: t }, t, true, 0, 0, 0, false, 0);
    // 슬라임 친구들
    Art.drawSlime(g, 'green', 226, GY, 0, 1, t, 0, 'idle', 0, null);
    Art.drawSlime(g, 'yellow', 258, GY, 0, 1, t, 0, 'idle', 0, null);
    Art.drawSlime(g, 'red', 330, GY, 0, -1, t, 0, 'idle', 0, null);
    const k = { x: 408, yOff: 0, mode: 'idle', hitFlash: 0, targetX: 408, facing: -1 };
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
    if (Art.drawBackdrop) {
      Art.drawBackdrop(g, mapId, camX, t);
      if (!Art.hasBackdrop(mapId)) {
        if (mapId === 'town') Art.drawTownDecor(g, camX, t, st);
        else Art.drawFieldDecor(g, mapId, camX, t, st);
      }
    } else {
      Art.drawSky(g, null, t, mapId);
      Art.drawHills(g, mapId, camX, t);
      Art.drawGround(g, mapId, camX, mapW);
      if (mapId === 'town') Art.drawTownDecor(g, camX, t, st);
      else Art.drawFieldDecor(g, mapId, camX, t, st);
    }
    // 14j: 초록샘 마을 상점 건물 3채 — NPC·이름표보다 뒤 레이어(배경 바로 앞)에 그린다
    if (Art.drawBuildings) Art.drawBuildings(g, mapId, camX, t);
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
    // 투사체 (가시)
    rt.projectiles.forEach(function (pr) {
      const x = Math.round(pr.x - camX), y = Math.round(pr.y);
      const c = pr.black ? '#b39cff' : '#ffe066', d = pr.black ? '#3a3350' : '#c9961a';
      R2(g, x - 5, y - 1, 9, 2, d);
      R2(g, x - 3, y - 3, 6, 6, d);
      R2(g, x - 4, y - 2, 8, 4, c);
      R2(g, x + (pr.vx > 0 ? 3 : -5), y - 1, 3, 2, c);
      R2(g, x - 1, y - 4, 2, 8, d);
    });
    // 다른 플레이어 (실시간 접속자)
    const others = (global.SL.Net && global.SL.Net.players) ? global.SL.Net.players : [];
    const remoteHere = [];
    others.forEach(function (pl) {
      if (!pl || pl.map !== mapId) return;
      const ts = Date.now();
      if (pl.ts && ts - pl.ts > 20000) return;
      if (Math.abs(pl.x - P.x) < 1 && pl.uid === st.profileUid) return;
      const rLook = Art.lookForUid ? Art.lookForUid(pl.uid || 'remote') : null;
      Art.drawPlayer(g, { x: pl.x, y: GY, facing: pl.facing || 1, moving: false, onGround: true, animT: t, animT2: t }, t, true, 0, 0, 0, false, camX, rLook);
      remoteHere.push(pl);
    });
    // 플레이어 (화면 좌표 = 월드 x − 카메라 x) — 사망 모션 · 부활 모션 포함
    //  14f: 보호구 4종은 armorVisuals() — 숨김 슬롯은 null 로 빠져 외형만 사라진다(스탯은 그대로)
    const now = Date.now();
    const invuln = now < P.invulnUntil;
    const blink = invuln && Math.floor(now / 90) % 2 === 0;
    const death = rt.death;
    const revT = rt.reviveT || 0;
    const armorVis = E.armorVisuals ? E.armorVisuals() : (E.equippedArmors ? E.equippedArmors() : null);
    if (death) {
      // 죽는 모션(1.5초): 옆으로 고꾸라지는 회전 + 붉은 피격 섬광. 흑백 카운트다운 동안에도 그 상태로 눕혀 둔다.
      const prog = death.phase === 'motion' ? Math.max(0, Math.min(1, 1 - death.t / death.motionTotal)) : 1;
      const sx = P.x - camX;
      const rot = (P.facing >= 0 ? 1 : -1) * Math.min(1, Math.pow(prog, 1.6)) * (Math.PI * 0.47);
      g.save();
      g.translate(sx, P.y);
      g.rotate(rot);
      g.translate(-sx, -P.y);
      Art.drawPlayer(g, P, t, E.equippedWeapon(), 0, 0, P.hurtAnim, false, camX, null, armorVis);
      g.restore();
      if (prog < 0.5) {
        g.fillStyle = 'rgba(255,60,60,' + (0.5 * (1 - prog / 0.5)).toFixed(2) + ')';
        g.fillRect(Math.round(sx) - 14, P.y - 28, 28, 28);
      }
    } else if (revT > 0) {
      // 부활 모션(0.95초): 하늘에서 빛기둥을 타고 내려오는 rising + 페이드인
      const q = Math.max(0, Math.min(1, revT / 0.95));
      const lift = Math.round(q * q * 52);
      g.save();
      g.globalAlpha = Math.max(0.15, Math.min(1, (1 - q) * 1.8 + 0.2));
      Art.drawPlayer(g, Object.assign({}, P, { y: P.y - lift, onGround: false }), t, E.equippedWeapon(), 0, 0, 0, false, camX, null, armorVis);
      g.restore();
    } else {
      Art.drawPlayer(g, P, t, E.equippedWeapon(), P.attackAnim, P.skillAnim, P.hurtAnim, blink, camX, null, armorVis);
    }
    // 2026-12-29 라운드 14g: 화면 이탈 · 복귀 무적 보호막 — 머리부터 발끝까지 감싸는 원형 버블(정원)
    //  · 중심 = 스프라이트 몸통 정중앙 (머리카락 끝 -52 ~ 발 끝 0 → y = footY - 26)
    //  · 반지름 = 캐릭터 전체 높이 반(26) + 여유(6~7) = 32~33
    if (!death && E.shieldActive && E.shieldActive()) {
      const bubble = shieldBubbleGeom(P, t, camX);
      const psx = bubble.cx, bodyCy = bubble.cy, R_SHIELD = bubble.r;
      const pulse = bubble.pulse;
      g.save();
      // 은은한 원형 버블 채움 (가운데는 옅고 테두리로 갈수록 짙은 유리 느낌)
      const grad = g.createRadialGradient(psx, bodyCy - 8, R_SHIELD * 0.2, psx, bodyCy, R_SHIELD);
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
      if (x < -40 || x > V.W + 40) return;
      const nm = n.name;
      tg.font = font(6.2, true);
      const wN = tg.measureText(nm).width + 7;
      tg.fillStyle = 'rgba(24,18,34,0.82)';
      const npcLabelY = GY - 58 + (n.look === 'snooze' ? 8 : 0);
      tg.fillRect(Math.round(x - wN / 2), Math.round(npcLabelY), Math.round(wN), 9);
      textOut(nm, x, npcLabelY + 4.5, 6.2, '#fff6d8', 'center', true);
      if (n.role === 'quest') {
        const q = E.npcSubQuest(id);
        if (q) {
          const status = st.quests.subs[q.id];
          if (status === 'available') textOut('!', x, npcLabelY - 7, 11, '#ffd94a', 'center', true);
          else if (status === 'ready') textOut('?', x, npcLabelY - 7, 11, '#7ee36b', 'center', true);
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
        const topY = GY + r.jy - sz.h - 9;
        const mx = r.maxHp || r.def.hp;
        const hp = Math.max(0, r.hp);
        drawHpBar(mcx, topY, 26, hp / mx, (r.hpGhost != null ? r.hpGhost : hp) / mx, monsterBarColor(r.type));
        textOut(CFG.Fmt.num(hp) + '/' + CFG.Fmt.num(mx), mcx, topY - 6.5, 5.6, '#ffffff', 'center', true);
      }
      if (r.shards) r.shards.forEach(function (shd, i) {
        if (!shd.alive) return;
        const mcx = shd.x - camX;
        if (mcx < -16 || mcx > V.W + 16) return;
        const shDef = r.type === 'b_red' ? CFG.MONSTERS.b_shard : CFG.MONSTERS.shard;
        const mx = shDef.hp, hp = Math.max(0, shd.hp);
        const topY = GY + shd.jy - 10 - 8;
        drawHpBar(mcx, topY, 13, hp / mx, (shd.hpGhost != null ? shd.hpGhost : hp) / mx, r.def.black ? '#ff8a9a' : '#ffb37a');
        // 분열체는 간격이 좁아 남은 HP 숫자만 표시
        textOut(CFG.Fmt.num(hp), mcx, topY - 5.4, 4.8, '#fff2e8', 'center', true);
      });
    });
    // 포탈 라벨 (화면 가장자리에 왔을 때)
    (E.mapData(mapId).portals || []).forEach(function (pt) {
      if (pt.side === 'left' && camX <= 4) textOut(pt.label, 6, GY - 66, 6.6, '#fff2a8', 'left', true);
      if (pt.side === 'right' && camX >= mapW - V.W - 4) textOut(pt.label, V.W - 6, GY - 66, 6.6, '#fff2a8', 'right', true);
    });
    // BOSS 봉인된 길 안내
    if (mapId === 'boss') {
      const gx = 628 - camX;
      if (gx < V.W + 30) {
        if (!st.flags.pathOpen) textOut('봉인된 길', gx, 66, 7, '#c8b8ff', 'center', true);
        else textOut('다음 지역 (준비 중)', gx, 66, 7, '#c8b8ff', 'center', true);
      }
    }
    // 다른 플레이어 이름표 + 말풍선 (14g: 48px 정픽셀 머리 위)
    remoteHere.forEach(function (pl) {
      const x = pl.x - camX;
      if (x < -60 || x > V.W + 60) return;
      textOut(pl.name || '모험가', x, GY - 60.5, 6.2, '#d8f0ff', 'center', true);
      if (pl.bubble && Date.now() < pl.bubbleUntil) drawBubble(pl.bubble, x, GY - 66);
    });
    // 내 캐릭터 머리 위 이름표 (칭호 포함 — [모험가] 전하율)
    const myName = E.displayName ? E.displayName() : E.playerName();
    const mySX = P.x - camX;
    textOut(myName, mySX, P.y - 60.5, 6.4, '#fff6d8', 'center', true);
    if (rt.bubble && Date.now() < rt.bubble.until) drawBubble(rt.bubble.text, mySX, P.y - 66);
    // NPC 대화 힌트 (말풍선이 떠 있는 동안에는 겹치지 않게 숨김)
    if (rt.nearbyNpc && !(rt.bubble && Date.now() < rt.bubble.until)) {
      const n = W.NPCS[rt.nearbyNpc];
      const px = P.x - camX, py = P.y - 72;
      const pulse = Math.floor(t * 4) % 2 === 0;
      tg.globalAlpha = 1;
      tg.font = font(5.6, true); tg.textAlign = 'center'; tg.textBaseline = 'middle';
      const label = '클릭/탭 : ' + n.name;
      const tw = tg.measureText(label).width + 8;
      tg.fillStyle = 'rgba(24,18,34,0.85)';
      tg.fillRect(Math.round(px - tw / 2), Math.round(py - 5), Math.round(tw), 10);
      tg.strokeStyle = pulse ? '#ffd94a' : '#c9961a'; tg.lineWidth = 0.8;
      tg.strokeRect(Math.round(px - tw / 2) + 0.5, Math.round(py - 4.5), Math.round(tw) - 1, 9);
      textOut(label, px, py, 5.6, '#fff6d8', 'center', true);
    }
    // 보스 페이즈 전환 컷신 자막 (라운드 12)
    if (cut && mapId === 'boss') {
      const cLabel = cut.kind === 'p1to2' ? '킹 슬라임 — 분열!' : '작은 검은 점액 — 합체!';
      textOut(cLabel, V.W / 2, 62, 11, '#ffd94a', 'center', true);
    }
    // 떠다니는 숫자/텍스트
    rt.floats.forEach(function (f) {
      const x = f.x - camX, y = f.y;
      const a = Math.max(0, 1 - f.t / f.life);
      tg.globalAlpha = Math.min(1, a * 1.7);
      textOut(f.text, x, y, f.size || 7, f.color, 'center', true);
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
