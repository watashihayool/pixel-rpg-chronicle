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
    tg.lineWidth = 1.6;
    tg.strokeStyle = 'rgba(20,16,28,0.92)';
    tg.strokeText(str, x, y);
    tg.fillStyle = color || '#ffffff';
    tg.fillText(str, x, y);
  }

  function beginText(sx, sy) {
    const scaleX = text.width / V.W, scaleY = text.height / V.H;
    tg.setTransform(scaleX, 0, 0, scaleY, (sx || 0) * scaleX, (sy || 0) * scaleY);
    tg.clearRect(-10, -10, V.W + 20, V.H + 20);
    tg.imageSmoothingEnabled = false;
  }

  /* ---------- 이펙트 ---------- */
  function drawFx(ctx, fx, camX) {
    const x = fx.x - camX, y = fx.y;
    if (fx.type === 'slash') {
      const pr = fx.t / fx.life;
      const rad = 20 + pr * 8;
      for (let i = 0; i <= 12; i++) {
        const a = -1.0 + (2.0 * i / 12);
        const px = x + Math.cos(a) * rad * fx.dir, py = y - 12 + Math.sin(a) * rad;
        R2(ctx, px, py, 2, 2, i % 3 === 0 ? '#ffffff' : '#bfe6ff');
      }
      R2(ctx, x + fx.dir * (14 + pr * 8), y - 12, 3, 8, 'rgba(220,245,255,0.8)');
    } else if (fx.type === 'skill') {
      const pr = fx.t / fx.life;
      const cx = x + fx.dir * (fx.range * 0.45);
      // 내려찍는 충격 기둥
      for (let i = 0; i < 5; i++) R2(ctx, cx - 2 + i * 2, y - 46 + i * 8, 2, 34, i % 2 ? '#ffffff' : '#ffe066');
      const w = 16 + pr * fx.range * 0.8;
      R2(ctx, cx - w, y - 4, w * 2, 4, 'rgba(255,224,102,0.85)');
      R2(ctx, cx - w * 0.7, y - 8, w * 1.4, 4, 'rgba(255,255,255,0.8)');
      R2(ctx, cx - w * 0.4, y - 12, w * 0.8, 4, 'rgba(255,224,102,0.6)');
      for (let i = 0; i < 6; i++) {
        const dx = (i - 2.5) * 9 * fx.dir;
        R2(ctx, cx + dx, y - 16 - pr * 22 - (i % 2) * 8, 3, 3, '#fff2a8');
      }
    } else if (fx.type === 'spark') {
      const pr = fx.t / fx.life, r = 3 + pr * 12;
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * 2 * i / 6 + 0.4;
        R2(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r, 2, 2, '#ffffff');
      }
    } else if (fx.type === 'shock') {
      Art.drawShockFx(ctx, fx);
    }
  }
  function R2(ctx, x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }

  /* ---------- 타이틀 장면 ---------- */
  function drawTitle(t) {
    Art.drawSky(g, null, t, 'meadow');
    Art.drawHills(g, 'meadow', 0, t);
    Art.drawGround(g, 'meadow', 0, CFG.MAPS.meadow.w);
    Art.drawTree(g, 60, GY, 1.3, '#6b4226', '#5ecf4f', '#b9f28f', '#3fa23a');
    Art.drawTree(g, 420, GY, 1.1, '#6b4226', '#5ecf4f', '#b9f28f', '#3fa23a');
    Art.drawBush(g, 150, GY, '#4fb84a', '#2f8f33');
    for (let i = 0; i < 10; i++) Art.drawFlower(g, 30 + i * 44, GY, ['#ff8ab0', '#ffd94a', '#ffffff'][i % 3]);
    // 주인공
    Art.drawPlayer(g, { x: 150, y: GY, facing: 1, moving: false, onGround: true }, t, true, 0, 0, 0, false);
    // 슬라임 친구들
    Art.drawSlime(g, 'green', 226, GY, 0, 1, t, 0, 'idle', 0, null);
    Art.drawSlime(g, 'yellow', 258, GY, 0, 1, t, 0, 'idle', 0, null);
    Art.drawShard(g, 292, 0, t, false, 0);
    Art.drawSlime(g, 'red', 330, GY, 0, -1, t, 0, 'idle', 0, null);
    // 킹 슬라임 (멀리 실루엣처럼)
    const k = { x: 408, yOff: 0, mode: 'idle', hitFlash: 0, targetX: 408 };
    Art.drawKing(g, k, t);
  }

  /* ---------- 현재 맵 ---------- */
  function drawGame(t) {
    const st = global.SL.Engine.getState();
    if (!st) return;
    const rt = global.SL.Engine.rt, P = global.SL.Engine.P;
    const mapId = st.player.map;
    const mapW = global.SL.Engine.mapWidth(mapId);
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
    (global.SL.Engine.mapData(mapId).platforms || []).forEach(function (pl) { Art.drawPlatform(g, mapId, pl, camX); });
    Art.drawPortalGlow(g, mapId, camX, t, mapW);

    // NPC
    if (mapId === 'town') {
      global.SL.Engine.mapData('town').npcs.forEach(function (id) {
        const n = W.NPCS[id];
        Art.drawNpcProps(g, n.look, Math.round(n.x - camX), GY, t);
        Art.drawNpc(g, n.look, Math.round(n.x - camX), GY, t);
      });
    }

    // 몬스터
    Object.values(rt.monsters).forEach(function (r) {
      if (r.map !== mapId) return;
      if (r.alive) Art.drawSlime(g, r.type, r.x - camX, GY, r.jy, r.facing, t, r.hitFlash, r.state, r.t, r.burn);
      if (r.shards) r.shards.forEach(function (shd) {
        if (shd.alive) Art.drawShard(g, shd.x - camX, shd.jy, t, !!r.def.black, shd.hitFlash);
      });
    });
    // 킹 슬라임
    if (mapId === 'boss' && rt.king.phase === 1 && rt.king.alive) {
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
    // 플레이어
    const now = Date.now();
    const invuln = now < P.invulnUntil;
    const blink = invuln && Math.floor(now / 80) % 2 === 0;
    Art.drawPlayer(g, P, t, !!global.SL.Engine.equippedWeapon(), P.attackAnim, P.skillAnim, P.hurtAnim, blink);
    // 이펙트
    rt.fx.forEach(function (fx) { drawFx(g, fx, camX); });
    g.restore();

    /* ---------- 텍스트 레이어 ---------- */
    beginText(sx, sy);
    // 맵 표지판
    (global.SL.Engine.mapData(mapId).signs || []).forEach(function (s) {
      if (mapId === 'town' && s.big) return; // 마을 이름은 따로
      if (mapId === 'town' && /상인|대장장이|주민|여행자/.test(s.text)) return; // NPC 이름은 NPC 위에
      const x = s.x - camX;
      if (x < -60 || x > V.W + 60) return;
      textOut(s.text, x, s.y, s.big ? 12 : 7, s.big ? '#ffd94a' : '#fff6d8', 'center', true);
    });
    if (mapId === 'town') {
      global.SL.Engine.mapData('town').npcs.forEach(function (id) {
        const n = W.NPCS[id];
        const x = n.x - camX;
        if (x < -40 || x > V.W + 40) return;
        // 이름표 (어두운 칩 위 선명한 글자)
        const nm = n.name;
        tg.font = font(6.2, true);
        const wN = tg.measureText(nm).width + 7;
        tg.fillStyle = 'rgba(24,18,34,0.82)';
        tg.fillRect(Math.round(x - wN / 2), Math.round(GY - 40), Math.round(wN), 9);
        textOut(nm, x, GY - 35.5, 6.2, '#fff6d8', 'center', true);
        // 퀘스트 배지
        if (n.role === 'quest') {
          const q = global.SL.Engine.npcSubQuest(id);
          if (q) {
            const status = st.quests.subs[q.id];
            if (status === 'available') textOut('!', x, GY - 47, 11, '#ffd94a', 'center', true);
            else if (status === 'ready') textOut('?', x, GY - 47, 11, '#7ee36b', 'center', true);
          }
        }
      });
    }
    // 포탈 라벨 (화면 가장자리에 왔을 때)
    (global.SL.Engine.mapData(mapId).portals || []).forEach(function (pt) {
      if (pt.side === 'left' && camX <= 4) textOut(pt.label, 6, GY - 44, 6.6, '#fff2a8', 'left', true);
      if (pt.side === 'right' && camX >= mapW - V.W - 4) textOut(pt.label, V.W - 6, GY - 44, 6.6, '#fff2a8', 'right', true);
    });
    // BOSS 봉인된 길 안내
    if (mapId === 'boss') {
      const gx = 628 - camX;
      if (gx < V.W + 30) {
        if (!st.flags.pathOpen) textOut('봉인된 길', gx, 66, 7, '#c8b8ff', 'center', true);
        else textOut('지역 2 (미개발)', gx, 66, 7, '#c8b8ff', 'center', true);
      }
    }
    // NPC 대화 힌트
    if (mapId === 'town' && rt.nearbyNpc) {
      const n = W.NPCS[rt.nearbyNpc];
      const px = P.x - camX, py = P.y - 34;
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
    // 떠다니는 숫자/텍스트
    rt.floats.forEach(function (f) {
      const x = f.x - camX, y = f.y;
      const a = Math.max(0, 1 - f.t / f.life);
      tg.globalAlpha = Math.min(1, a * 1.6);
      textOut(f.text, x, y, 7, f.color, 'center', true);
      tg.globalAlpha = 1;
    });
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

  global.SL.Render = {
    init: init, draw: draw, setTitle: setTitle, resizeText: resizeText,
    iconURL: function (key) {
      if (iconCache[key]) return iconCache[key];
      const c = document.createElement('canvas'); c.width = 16; c.height = 16;
      const cx = c.getContext('2d'); cx.imageSmoothingEnabled = false;
      Art.drawItemIcon(cx, key, 0, 0, 1);
      iconCache[key] = c.toDataURL();
      return iconCache[key];
    },
  };
})(window);
