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
    ['brows', 'eyes', 'nose', 'mouth', 'hair'].forEach(function (kind) {
      if (!R14.look[kind]) return;
      R14.look[kind].forEach(function (p, i) { if (p.src) reg('part_' + kind + '_' + (i + 1), p.src); });
    });
    Object.keys(R14.npcs).forEach(function (k) { reg('npc_' + k, R14.npcs[k].src); });
    // 14j: 풀장착 플레이어 4모션 + 마을 상점 건물 3채
    if (R14.equip) Object.keys(R14.equip).forEach(function (k) { reg('equip_' + k, R14.equip[k].src); });
    if (R14.buildings) Object.keys(R14.buildings).forEach(function (k) { reg('bld_' + k, R14.buildings[k].src); });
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
  const LOOK_KEYS = ['eyes', 'brows', 'nose', 'mouth', 'hair', 'eyeColor', 'browColor', 'lipColor', 'hairColor'];
  let heroLook = R14 ? Object.assign({}, R14.look.defaults) : { eyes: 1, brows: 1, nose: 1, mouth: 2, hair: 0, eyeColor: 2, browColor: 2, lipColor: 1, hairColor: 3 };
  function lookCounts() { return (R14 && R14.look.counts) || { eyes: 8, brows: 8, nose: 8, mouth: 8, hair: 0, eyeColor: 8, browColor: 8, lipColor: 8, hairColor: 0 }; }
  function lookDefaults() { return Object.assign({}, (R14 && R14.look.defaults) || heroLook); }
  // 14i: 커스터마이징 비활성 — 외형은 확정 플레이어(base_0~3) 하나로 고정. 예전 세이브의 hair 값은 무시하고 0(민머리) 고정
  const LOOK_MIN = { hair: 0 };
  function sanitizeLook(l) {
    const c = lookCounts(); const o = {}; const d = lookDefaults();
    LOOK_KEYS.forEach(function (k) {
      let v = parseInt(l && l[k], 10);
      if (!isFinite(v)) v = d[k];
      v = Math.max(LOOK_MIN[k] != null ? LOOK_MIN[k] : 1, Math.min(c[k] || 8, v | 0));
      o[k] = v;
    });
    o.hair = 0;          // 14i: 머리카락 레이어 없음 (기존 저장값 1..16 무시)
    return o;
  }
  function setHeroLook(l) { heroLook = sanitizeLook(l); }
  function getHeroLook() { return Object.assign({}, heroLook); }
  function lookKey(l) { return LOOK_KEYS.map(function (k) { return l[k]; }).join(','); }
  function lookForUid(uid) {
    // 14i: 원격 플레이어도 확정 외형 그대로(민머리 고정) — uid 별 랜덤 머리카락/얼굴 없음
    return lookDefaults();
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
      const eye = parseHex(colors.eye[look.eyeColor - 1]);
      map.push([mk.iris[0], mk.iris[1], mk.iris[2], eye[0], eye[1], eye[2]]);
    } else if (kind === 'brows') {
      const brow = parseHex(colors.brow[look.browColor - 1]);
      map.push([mk.brow[0], mk.brow[1], mk.brow[2], brow[0], brow[1], brow[2]]);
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
    const ck = kind + '|' + partIdx + '|' + (kind === 'eyes' ? look.eyeColor : kind === 'brows' ? look.browColor : kind === 'mouth' ? look.lipColor : kind === 'hair' ? look.hairColor : '0');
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

  // 14g: 48px 정픽셀 베이스(21~32×48) 여백 — 머리카락 파츠가 위로 ~10px 솟아도 잘리지 않게 18
  const PAD = 18;
  // 합성 캔버스 캐시 키: 포즈 | 커마 | 머리카락 숨김(모자 대체) | 표시할 보호구 4종
  function heroCompKey(poseIdx, look, hideHair, armor) {
    const av = armor ? (armor.head ? 'h' : '') + (armor.body ? 'b' : '') + (armor.legs ? 'l' : '') + (armor.feet ? 'f' : '') : '';
    return poseIdx + '|' + lookKey(look) + '|' + (hideHair ? '1' : '0') + '|' + av;
  }
  function getHeroCanvas(poseIdx, look, opts) {
    if (!R14) return null;
    const pose = R14.look.poses[poseIdx]; if (!pose) return null;
    opts = opts || {};
    const hideHair = !!opts.hideHair;
    const armor = opts.armor || null;
    const key = heroCompKey(poseIdx, look, hideHair, armor);
    if (compCache[key]) return compCache[key];
    const base = IMG['pose_' + poseIdx];
    if (!base || !base._ok) return null;
    const W = pose.w + 2 * PAD, H = pose.h + PAD;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    // 원본 true_base 픽셀을 1:1 그대로 — 리사이즈·보간 없음
    // 14i: 커스터마이징 비활성 — 확정 시안 그대로의 base_N(그려진 점 눈·따뜻한 음영·외곽선)만 사용하고,
    //      eyes/brows/nose/mouth/hair 파츠 레이어는 절대 덧그리지 않는다.
    x.drawImage(base, PAD, PAD);
    // 보호구 4종도 같은 원본 격자 좌표(px, py)로 합성 캔버스에 직접 얹는다
    if (armor) drawArmorOverlay(x, PAD, PAD, poseIdx, armor);
    const out = { canvas: c, w: W, h: H, ax: pose.ax, ay: pose.ay, poseIdx: poseIdx, pad: PAD };
    compCache[key] = out; return out;
  }

  /* ------------------------------------------------------------
   * 플레이어 (커마 합성 + 보호구) · 라운드 14e 무기 독립형 모션 + 손 소켓
   *  · 대기/걷기/점프/공격(휘두르기) 모션은 「빈손」 기준으로 먼저 계산하고
   *    매 프레임 handSocket { x, y, angle, facing, len, glow, motion } 을 만든다.
   *  · 장착 무기는 종류와 무관하게 이 소켓에 부착해 무기 렌더러 하나가 그린다.
   *    (drawStickLine 3톤 팔레트 = STICK_ART 그대로 · 아이콘과 동일한 선)
   * ------------------------------------------------------------ */
  // 14h: 48px 새 베이스(민머리·점 눈) 손 위치(발 앵커 기준 로컬 좌표) — R14.look.poses[i].hand 에서 주입
  const POSE_HAND = (R14 && R14.look && R14.look.poses && R14.look.poses[0] && R14.look.poses[0].hand)
    ? R14.look.poses.map(function (p) { return p.hand; })
    : [[6.63, -13.5], [7.17, -14.5], [8.3, -14.5], [15.29, -24.0]];
  const ATT_ANIM = Art.ATT_ANIM || 0.22, SKL_ANIM = Art.SKL_ANIM || 0.42;
  const origDrawPlayer = Art.drawPlayer;

  // 빈손 기준 플레이어 모션 (무기가 없어도 항상 같은 타임라인으로 계산)
  function unarmedMotion(P, t, attackAnim, skillAnim) {
    const moving = !!P.moving && P.onGround;
    const animT = (P.animT != null ? P.animT : t);
    let poseIdx = 0;
    if (skillAnim > 0 || attackAnim > 0) poseIdx = 3;
    else if (moving) poseIdx = (Math.floor(animT * 11) % 2 === 0) ? 1 : 2;
    const walk = moving ? (Math.floor(animT * 11) % 4) : 0;
    const step = walk === 1 ? 1 : walk === 3 ? 2 : 0;
    const bob = P.onGround ? (moving ? (walk === 2 ? -1 : 0) : (Math.floor(t * 2.2) % 2 === 0 ? 0 : 1)) : 0;

    let ang = -0.85 + Math.sin(t * 2) * 0.04, len = 13, glow = false, motion = 'idle';
    if (skillAnim > 0) {
      motion = 'skill';
      const pr = 1 - Math.min(1, skillAnim / SKL_ANIM);
      if (pr < 0.28) { ang = -1.5 - (pr / 0.28) * 0.9; len = 15; glow = true; }
      else if (pr < 0.62) { const q = (pr - 0.28) / 0.34; ang = -2.2 + q * 3.0; len = 19; glow = q > 0.4; }
      else { const q = (pr - 0.62) / 0.38; ang = 0.8 - q * 0.5; len = 18; glow = q < 0.4; }
    } else if (attackAnim > 0) {
      motion = 'attack';
      const pr = 1 - Math.min(1, attackAnim / ATT_ANIM);
      if (pr < 0.22) { ang = -1.2 - (pr / 0.22) * 1.0; len = 14; }
      else if (pr < 0.68) { const q = (pr - 0.22) / 0.46; ang = -2.2 + q * 2.85; len = 17; }
      else { const q = (pr - 0.68) / 0.32; ang = 0.65 - q * 0.25; len = 16; }
    } else if (!P.onGround) { motion = 'jump'; ang = -1.2; len = 13; }
    else if (moving) { motion = 'walk'; ang = -0.85 + (step === 1 ? -0.14 : step === 2 ? 0.12 : 0); len = 13; }

    const hand = POSE_HAND[poseIdx] || POSE_HAND[0];
    return { poseIdx: poseIdx, moving: moving, step: step, bob: bob, ang: ang, len: len, glow: glow, motion: motion, handX: hand[0], handY: hand[1], facing: P.facing >= 0 ? 1 : -1 };
  }

  // 프레임별 손 소켓 — 플레이어 발 위치(앵커) 기준 로컬 좌표. x 는 바라보는 방향이 반영된 화면 오프셋.
  function handSocketFromMotion(m) {
    return {
      x: m.facing * m.handX, y: m.handY + m.bob,
      angle: m.ang, facing: m.facing, len: m.len, glow: m.glow,
      motion: m.motion, pose: m.poseIdx, step: m.step, bob: m.bob,
    };
  }
  function handSocketFor(P, t, attackAnim, skillAnim) {
    return handSocketFromMotion(unarmedMotion(P, t, attackAnim || 0, skillAnim || 0));
  }

  /* 무기 렌더러 — 현재·향후 모든 무기는 이 소켓 하나로 대기/걷기/휘두르기를 따라간다.
   *  defId 별 렌더러를 등록하지 않아도 기본 렌더러(drawStickLine 3톤 막대기)가
   *  같은 소켓의 x·y·angle 을 그대로 써서 그려지므로 새 무기도 자동으로 모션이 적용된다. */
  let weaponOverride = null;     // 테스트·미리보기용 가상 무기 ID (null 이면 장착 무기 사용)
  const weaponRenderers = {};    // defId → function(ctx, socket, t, defId) → { from, to }
  function weaponDefIdOf(w) {
    if (!w) return null;
    if (typeof w === 'string') return w;
    if (typeof w === 'object') return w.defId || w.id || 'STICK';
    return 'STICK';
  }
  function defaultWeaponRenderer(ctx, socket, t) {
    const f = socket.facing >= 0 ? 1 : -1;
    const dx = Math.cos(socket.angle) * f, dy = Math.sin(socket.angle);
    const tx = socket.sx + dx * socket.len, ty = socket.sy + dy * socket.len;
    Art.drawStickLine(ctx, socket.sx, socket.sy, tx, ty, 1);
    if (socket.glow) {
      R(ctx, tx - 1, ty - 5 - (Math.floor(t * 20) % 2), 2, 2, '#fff2a8');
      R(ctx, tx + 3, ty + 1, 2, 2, '#fff2a8');
      R(ctx, tx - 5, ty + 2, 2, 2, '#ffd94a');
    }
    return { from: { x: socket.sx, y: socket.sy }, to: { x: tx, y: ty } };
  }
  let lastWeaponTrace = null;
  function drawWeaponAtSocket(ctx, socket, weapon, t) {
    const defId = weaponDefIdOf(weapon);
    if (!defId) { lastWeaponTrace = null; return null; }
    const fn = weaponRenderers[defId] || defaultWeaponRenderer;
    const geom = fn(ctx, socket, t, defId) || {};
    lastWeaponTrace = {
      defId: defId, renderer: fn === defaultWeaponRenderer ? 'default-stick' : 'custom',
      socket: { x: socket.x, y: socket.y, angle: socket.angle, facing: socket.facing, len: socket.len, glow: socket.glow, motion: socket.motion, pose: socket.pose },
      screen: { sx: socket.sx, sy: socket.sy }, from: geom.from || null, to: geom.to || null, t: t,
    };
    return lastWeaponTrace;
  }

  /* ------------------------------------------------------------
   * 보호구 픽셀 오버레이 — 라운드 14e 정밀 정렬
   *  · 좌표는 베이스 스프라이트(base_0~3.png)의 실제 픽셀 좌표(px, py) 기준.
   *  · 합성 스프라이트에서 베이스 픽셀 px 는 로컬 x = px + round(-ax), py 는 y = py - 48 에 그려진다.
   *    (getHeroCanvas: lx = -(PAD+ax) → drawImage(px-ax) 반올림, footY - ay + bob + py)
   *  · 포즈 0 idle · 1/2 walk · 3 attack 각각의 머리(헤어 실루엣)/몸통/골반·허벅지/발 실루엣에 행별로 맞춘다.
   * ------------------------------------------------------------ */
  const ARMOR_OL = '#23212c';
  /* 14g: 보호구 4종 좌표를 48px 정픽셀 베이스(21×48 ~ 32×48) 소스 픽셀(px, py) 기준으로 재정렬.
   *  · py 0 = 윗머리 꼭대기 · py 47 = 발끝 밑선, 모든 행은 base_N.png 실제 픽셀 좌표 그대로.
   *  · 합성 캔버스의 (PAD, PAD) 에 베이스가 그려지므로 drawArmorOverlay(x, PAD, PAD, …) 로 얹는다.
   *  · 머리 중심 cx = [10.5, 11.5, 12.5, 13.5] — 반폭 hw 는 x0=round(cx-hw), x1=round(cx+hw)-1 로 대칭 스팬. */
  // 헬멧: 머리 중심 cx(포즈별) + [py, 반폭, 종류] 행 — 이마에 밀착(눈썹 rows 8~9 위 2~3px) · 돔 + 챙 + 옆면 귀 위까지 감쌈
  const HELM_CX = [10.5, 11.5, 12.5, 13.5];
  const HELM_ROWS = [
    [0, 4, 'top'], [1, 7, 'dome'], [2, 9, 'dome'], [3, 10, 'dome'],
    [4, 10, 'band'], [5, 11, 'brimLine'], [6, 12, 'brim'], [7, 11, 'brimUnder'],
    [8, 10, 'side'], [9, 10, 'side'], [10, 10, 'side'], [11, 10, 'side'], [12, 10, 'side']
  ];
  // 조끼: [py, x0, x1] — 흰 민소매(몸통) 실루엣 행 (rows 22~31)
  const VEST_ROWS = [
    [[22, 6, 14], [23, 5, 15], [24, 6, 16], [25, 6, 16], [26, 7, 16], [27, 8, 16], [28, 8, 16], [29, 8, 16], [30, 10, 17], [31, 11, 16]],
    [[22, 6, 16], [23, 8, 16], [24, 8, 17], [25, 8, 17], [26, 8, 16], [27, 8, 16], [28, 9, 16], [29, 9, 16], [30, 10, 17], [31, 11, 17]],
    [[22, 7, 17], [23, 8, 17], [24, 8, 17], [25, 8, 17], [26, 9, 17], [27, 9, 17], [28, 9, 17], [29, 9, 17], [30, 10, 17], [31, 11, 17]],
    [[22, 7, 17], [23, 8, 17], [24, 8, 17], [25, 9, 17], [26, 9, 17], [27, 9, 17], [28, 9, 17], [29, 9, 17], [30, 10, 17], [31, 11, 16]]
  ];
  // 바지: 포즈별 [py, x0, x1] — 파란 안전 바지(허리 rows 32~밑단 38 · 허벅지 39~43)
  const PANTS_ROWS = [
    [[32, 10, 16], [33, 8, 16], [34, 6, 16], [35, 6, 17], [36, 6, 17], [37, 6, 16],
     [38, 7, 9], [38, 12, 15], [39, 6, 9], [39, 12, 15], [40, 6, 9], [40, 12, 15],
     [41, 5, 8], [41, 12, 15], [42, 5, 8], [42, 12, 15], [43, 5, 8], [43, 12, 15]],
    [[32, 10, 16], [33, 9, 16], [34, 7, 16], [35, 7, 16], [36, 7, 15], [37, 7, 12],
     [38, 8, 14], [39, 7, 14], [40, 7, 15], [41, 6, 15], [42, 5, 9], [42, 11, 15], [43, 4, 8]],
    [[33, 8, 17], [34, 8, 17], [35, 8, 17], [36, 8, 16], [37, 8, 15], [38, 10, 14], [39, 9, 15],
     [40, 8, 15], [41, 7, 15], [42, 6, 10], [42, 12, 15], [43, 5, 8]],
    [[33, 6, 17], [34, 5, 18], [35, 5, 19], [36, 4, 19], [37, 4, 17], [38, 4, 10], [38, 13, 18],
     [39, 4, 9], [39, 14, 18], [40, 3, 8], [40, 16, 19], [41, 2, 7], [41, 16, 19], [42, 2, 6], [42, 16, 18], [43, 1, 5], [43, 16, 18]]
  ];
  // 운동화: 포즈별 [왼발 행들, 오른발 행들] — 각 행 [py, x0, x1], 마지막 행이 밑창
  const SHOE_ART = [
    [[[45, 4, 8], [46, 4, 8], [47, 4, 8]], [[45, 11, 16], [46, 11, 17], [47, 14, 17]]],
    [[[45, 5, 8], [46, 6, 9], [47, 6, 9]], [[44, 12, 19], [45, 12, 19], [46, 13, 18], [47, 13, 16]]],
    [[[45, 5, 9], [46, 6, 9], [47, 8, 9]], [[44, 13, 20], [45, 14, 20], [46, 14, 19], [47, 14, 17]]],
    [[[44, 1, 4], [45, 0, 5], [46, 0, 5], [47, 0, 5]], [[44, 16, 20], [45, 16, 21], [46, 16, 22]]]
  ];

  // 14h: 새 48px 베이스에서 자동 정렬한 보호구 좌표 (R14.look.armor — tools/rebuild_player_r14h.py 생성)
  const _ARM = (R14 && R14.look && R14.look.armor) ? R14.look.armor : null;
  const HELM_ART = _ARM ? _ARM.helmet : null;
  const VEST_USE = _ARM ? _ARM.vest : VEST_ROWS;
  const PANTS_USE = _ARM ? _ARM.pants : PANTS_ROWS;
  const SHOE_USE = _ARM ? _ARM.shoes : SHOE_ART;

  // 합성 캔버스(소스 픽셀 1:1) 위에 그린다 — ox, oy = 베이스 (0,0) 이 놓인 캔버스 좌표 (= PAD)
  function drawArmorOverlay(ctx, ox, oy, poseIdx, armor) {
    if (!armor) return;
    const pi = Math.max(0, Math.min(3, poseIdx | 0));
    ctx.save();
    ctx.translate(Math.round(ox), Math.round(oy));
    function S(px, py, w, h, c) { ctx.fillStyle = c; ctx.fillRect(Math.round(px), Math.round(py), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); }

    // ----- 운동화 -----
    if (armor.feet) {
      SHOE_USE[pi].forEach(function (shoe) {
        const n = shoe.length;
        shoe.forEach(function (r, i) {
          const y = r[0], x0 = r[1], x1 = r[2], iw = x1 - x0 - 1;
          S(x0, y, 1, 1, ARMOR_OL); S(x1, y, 1, 1, ARMOR_OL);
          if (iw <= 0) return;
          if (i === n - 1) { S(x0 + 1, y, iw, 1, '#c9ced6'); return; }           // 밑창
          S(x0 + 1, y, iw, 1, i === 0 ? '#ffffff' : '#f2f2f2');
          if (i === 1) {                                                    // 빨간 포인트
            const c0 = Math.floor((x0 + x1) / 2);
            S(c0, y, iw >= 3 ? 2 : 1, 1, '#e2503c');
          }
        });
      });
    }

    // ----- 안전 바지 (골반 + 허벅지) -----
    if (armor.legs) {
      const rows = PANTS_USE[pi];
      const yTop = Math.min.apply(null, rows.map(function (r) { return r[0]; }));
      rows.forEach(function (r) {
        const y = r[0], x0 = r[1], x1 = r[2], w = x1 - x0 + 1;
        if (w <= 2) { S(x0, y, w, 1, ARMOR_OL); return; }
        S(x0, y, 1, 1, ARMOR_OL); S(x1, y, 1, 1, ARMOR_OL);
        const iw = w - 2;
        const hasBelow = rows.some(function (q) { return q[0] === y + 1 && q[1] < x1 && q[2] > x0; });
        let base = y === yTop ? '#2b3f63' : '#3f5a8a';
        if (!hasBelow) base = '#2b3f63';                                      // 밑단 그림자
        S(x0 + 1, y, iw, 1, base);
        if (iw >= 3 && hasBelow) S(x0 + 1, y, 1, 1, '#5b7cb0');              // 왼쪽 하이라이트
      });
    }

    // ----- 안전제일 조끼 (몸통) -----
    if (armor.body) {
      const rows = VEST_USE[pi];
      const n = rows.length;
      const s1 = Math.round((n - 1) / 3), s2 = Math.round(2 * (n - 1) / 3);
      rows.forEach(function (r, i) {
        const y = r[0], x0 = r[1], x1 = r[2], w = x1 - x0 + 1;
        if (i === 0 || i === n - 1) { S(x0, y, w, 1, ARMOR_OL); return; }
        S(x0, y, 1, 1, ARMOR_OL); S(x1, y, 1, 1, ARMOR_OL);
        const iw = w - 2; if (iw <= 0) return;
        const stripe = (i === s1 || i === s2);
        let base = '#f07a1a';
        if (stripe) base = '#ffe066';
        else if (i === 1) base = '#ff9a2e';
        else if (i === n - 2) base = '#d26414';
        S(x0 + 1, y, iw, 1, base);
        const zc = Math.floor((x0 + x1) / 2);
        if (zc > x0 && zc < x1) S(zc, y, 1, 1, stripe ? '#fff2a8' : '#ffd23f');   // 지퍼
      });
    }

    // ----- 안전모 (머리) ----- 14h: 둥근 두상에 밀착 — 위쪽 돔 + 이마 챙 (옆면이 귀 아래까지 내려오지 않음)
    if (armor.head) {
      if (HELM_ART) {
        HELM_ART[pi].forEach(function (r) {
          const y = r[0], x0 = r[1], x1 = r[2], kind = r[3], w = x1 - x0 + 1;
          if (kind === 'top') { S(x0, y, w, 1, ARMOR_OL); return; }
          if (kind === 'brim') {
            S(x0, y, 1, 1, ARMOR_OL); S(x1, y, 1, 1, ARMOR_OL);
            S(x0 + 1, y, w - 2, 1, '#ffd23f');
            S(x0 + 2, y, Math.max(2, Math.floor((w - 4) / 2)), 1, '#fff2a8');    // 왼쪽 빛
            return;
          }
          if (kind === 'brimUnder') {
            S(x0, y, 1, 1, ARMOR_OL); S(x1, y, 1, 1, ARMOR_OL);
            S(x0 + 1, y, w - 2, 1, '#c9961a');
            return;
          }
          // dome / band
          S(x0, y, 1, 1, ARMOR_OL); S(x1, y, 1, 1, ARMOR_OL);
          S(x0 + 1, y, w - 2, 1, kind === 'band' ? '#e5b832' : '#ffd23f');
          const cxr = Math.round((x0 + x1) / 2);
          if (kind === 'dome' && y <= 2) S(x0 + 2, y, Math.max(1, Math.floor(w / 3)), 1, '#ffe066');   // 왼쪽 빛
          if (kind === 'dome' && y >= 1) S(cxr, y, 1, 1, '#c9961a');                                    // 중앙 능선
        });
      } else {
        const cx = HELM_CX[pi];
        HELM_ROWS.forEach(function (r) {
          const y = r[0], hw = r[1], kind = r[2];
          const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw) - 1, w = x1 - x0 + 1;
          if (kind === 'top' || kind === 'brimLine') { S(x0, y, w, 1, ARMOR_OL); return; }
          if (kind === 'side') {
            S(x0, y, 1, 1, ARMOR_OL); S(x0 + 1, y, 1, 1, '#ffd23f');
            S(x1, y, 1, 1, ARMOR_OL); S(x1 - 1, y, 1, 1, '#ffd23f');
            return;
          }
          if (kind === 'brim') {
            S(x0, y, 1, 1, ARMOR_OL); S(x1, y, 1, 1, ARMOR_OL);
            S(x0 + 1, y, w - 2, 1, '#ffd23f');
            S(Math.round(cx) - 4, y, 4, 1, '#fff2a8');
            return;
          }
          if (kind === 'brimUnder') {
            S(x0, y, 1, 1, ARMOR_OL); S(x1, y, 1, 1, ARMOR_OL);
            S(x0 + 1, y, w - 2, 1, '#c9961a');
            return;
          }
          S(x0, y, 1, 1, ARMOR_OL); S(x1, y, 1, 1, ARMOR_OL);
          S(x0 + 1, y, w - 2, 1, kind === 'band' ? '#e5b832' : '#ffd23f');
          if (kind === 'dome' && y <= 2) S(x0 + 2, y, Math.max(1, hw - 2), 1, '#ffe066');
          if (y >= 1 && y <= 4) S(Math.round(cx), y, 1, 1, '#c9961a');
        });
      }
    }
    ctx.restore();
  }
  /* ------------------------------------------------------------
   * 14j: 풀장착 4모션 스프라이트 (equip_idle · equip_walk · equip_run · equip_attack)
   *  · 조건: 보호구 4종(머리·몸통·다리·발) 모두 '보이는' 상태 & 막대기 장착
   *    (하나라도 벗거나 장비 창 눈 토글로 숨기면 기존 base_0~3 + 보호구 오버레이 경로)
   *  · 풀장착 스프라이트에는 안전모·조끼·바지·운동화·막대기가 이미 그려져 있으므로
   *    기존 평면 보호구 오버레이(drawArmorOverlay)와 별도 막대기 라인(drawWeaponAtSocket)을 덧그리지 않는다.
   *  · 동작: 공격(좌클릭)/스킬 → equip_attack · 점프(!onGround)/빠른 이동(신속 물약·넉백) → equip_run
   *          평지 걷기 → equip_idle ↔ equip_walk 교차 · 서기 → equip_idle
   * ------------------------------------------------------------ */
  function equipFullArmor(avis) { return !!(avis && avis.head && avis.body && avis.legs && avis.feet); }
  function equipSpritePoseName(P, t, attackAnim, skillAnim) {
    if (skillAnim > 0 || attackAnim > 0) return 'attack';
    if (!P.onGround) return 'run';
    if (P.moving) {
      const fast = (P.speedUntil && Date.now() < P.speedUntil) || (P.knockT || 0) > 0;
      if (fast) return 'run';
      const at = (P.animT != null ? P.animT : t);
      return (Math.floor(at * 11) % 2 === 0) ? 'walk' : 'idle';
    }
    return 'idle';
  }
  let lastEquipTrace = null;
  function equipModeFor(avis, wid) {
    if (!R14 || !R14.equip || !equipFullArmor(avis)) return false;
    if (wid !== 'STICK') return false;
    return !!(IMG['equip_idle'] && IMG['equip_idle']._ok);
  }
  function drawEquipSprite(ctx, P, t, sx, footY, f, poseName) {
    const em = (R14.equip && R14.equip[poseName]) || R14.equip.idle;
    const eimg = IMG['equip_' + ((R14.equip && R14.equip[poseName]) ? poseName : 'idle')];
    if (!em || !eimg || !eimg._ok) { lastEquipTrace = null; return false; }
    // 바닥 그림자 (48px 실루엣에 맞춘 폭 16)
    const shY = P.onGround ? footY : GY;
    const shW = P.onGround ? 16 : Math.max(8, Math.round(16 - (GY - footY) * 0.18));
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(sx - Math.floor(shW / 2), shY, shW, 2);
    let bob = 0;
    if (P.onGround) {
      if (poseName === 'idle') bob = (Math.floor(t * 2.2) % 2 === 0 ? 0 : 1);
      else if (poseName === 'walk') { const at = (P.animT != null ? P.animT : t); bob = (Math.floor(at * 11) % 4 === 2) ? -1 : 0; }
    }
    ctx.save();
    ctx.translate(sx, 0);
    ctx.scale(f, 1);
    ctx.drawImage(eimg, -Math.round(em.ax), Math.round(footY - em.ay + bob));
    ctx.restore();
    lastEquipTrace = { pose: poseName, src: em.src, w: em.w, h: em.h, ax: em.ax, ay: em.ay, sx: sx, footY: footY, bob: bob, facing: f, t: t };
    return true;
  }

  function drawPlayer(ctx, P, t, weapon, attackAnim, skillAnim, hurtAnim, invulnBlink, camX, lookOrPal, armor) {
    const look = (lookOrPal && lookOrPal.eyes != null) ? sanitizeLook(lookOrPal) : heroLook;
    const sx = Math.round(P.x - (camX || 0)), footY = Math.round(P.y);
    const f = P.facing >= 0 ? 1 : -1;

    // 빈손 기준 모션 (무기 유무와 무관하게 같은 타임라인)
    const motion = unarmedMotion(P, t, attackAnim || 0, skillAnim || 0);
    const poseIdx = motion.poseIdx, bob = motion.bob;

    // 14f: 보이기 상태인 보호구만 외형으로 그린다 (숨김 슬롯은 null — 스탯은 그대로 적용 중)
    let avis = null;
    if (armor) {
      avis = {};
      ['head', 'body', 'legs', 'feet'].forEach(function (sl) { if (armor[sl]) avis[sl] = armor[sl]; });
      if (!Object.keys(avis).length) avis = null;
    }
    const wid = weaponOverride || weaponDefIdOf(weapon);
    // 14j: 풀장착(보호구 4종 표시 + 막대기) → 확정 시안 4모션 스프라이트 (오버레이·별도 막대기 라인 없음)
    if (equipModeFor(avis, wid)) {
      const poseName = equipSpritePoseName(P, t, attackAnim || 0, skillAnim || 0);
      if (drawEquipSprite(ctx, P, t, sx, footY, f, poseName)) {
        lastWeaponTrace = null;
        if (hurtAnim > 0) {
          ctx.fillStyle = 'rgba(255,80,80,0.20)';
          ctx.fillRect(sx - 9, footY - 46, 18, 44);
          R(ctx, sx - 12, footY - 34, 2, 2, '#ff8a70'); R(ctx, sx + 11, footY - 26, 2, 2, '#ff8a70');
        }
        if (invulnBlink) {
          const ph = Math.floor(t * 14) % 4;
          R(ctx, sx - 11 + ph * 2, footY - 44, 2, 2, '#bfe6ff');
          R(ctx, sx + 9 - ph * 2, footY - 8, 2, 2, '#bfe6ff');
          R(ctx, sx - 13 + ph, footY - 22, 2, 2, '#fff2a8');
          R(ctx, sx + 11 - ph, footY - 32, 2, 2, '#fff2a8');
        }
        return;
      }
    }
    lastEquipTrace = null;
    // 14f: 모자(헬멧)가 보이는 중이면 머리카락 레이어를 그리지 않고 모자만 — 헬멧을 벗거나 숨기면 머리카락 원상 복원
    const hideHair = !!(avis && avis.head);
    const comp = getHeroCanvas(poseIdx, look, { hideHair: hideHair, armor: avis });
    if (!comp) {
      // 이미지 미로드 불변: 기존 절차적 드로잉
      const pal = lookOrPal && lookOrPal.tunic ? lookOrPal : null;
      return origDrawPlayer(ctx, P, t, !!(weapon || weaponOverride), attackAnim, skillAnim, hurtAnim, invulnBlink, camX, pal);
    }

    // 바닥 그림자 (48px 실루엣에 맞춘 폭 16)
    const shY = P.onGround ? footY : GY;
    const shW = P.onGround ? 16 : Math.max(8, Math.round(16 - (GY - footY) * 0.18));
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(sx - Math.floor(shW / 2), shY, shW, 2);

    // 합성 스프라이트 (48px 정픽셀 · 발이 footY 에 닿도록, 앵커 x 중심)
    ctx.save();
    ctx.translate(sx, 0);
    ctx.scale(f, 1);
    const lx = -Math.round(PAD + comp.ax);
    const ly = Math.round(footY - comp.ay + bob - PAD);
    ctx.drawImage(comp.canvas, lx, ly);
    ctx.restore();
    // (보호구 4종 오버레이는 getHeroCanvas 합성 캔버스에 함께 들어 있다 — 좌우 반전도 같이 따른다)

    // 손 소켓(빈손 모션 기준) → 장착 무기는 종류와 무관하게 이 소켓에 부착해 렌더
    const socket = handSocketFromMotion(motion);
    socket.sx = sx + socket.x; socket.sy = footY + socket.y;
    if (wid) drawWeaponAtSocket(ctx, socket, wid, t);
    else lastWeaponTrace = null;

    // 피격 연출 (48px 실루엣 기준)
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
   * 14j: 초록샘 마을 상점 건물 3채 (대장간·전리품 상점·물약 상점)
   *  · 각 NPC(브론·알데릭·실비아)의 바로 뒤, 같은 바닥선(GY)에 그린다.
   *  · NPC·이름표보다 먼저(뒤 레이어) 그려져 캐릭터가 건물에 가려지지 않는다.
   * ------------------------------------------------------------ */
  function drawBuildings(ctx, mapId, camX, t) {
    if (!R14 || !R14.buildings) return;
    const W = global.SL.World;
    const md = W && W.MAP_DATA && W.MAP_DATA[mapId];
    const list = (md && md.buildings) || [];
    list.forEach(function (b) {
      const meta = R14.buildings[b.key]; const img = IMG['bld_' + b.key];
      if (!meta || !img || !img._ok) return;
      const npc = W.NPCS[b.npc];
      const wx = (b.x != null) ? b.x : (npc ? npc.x : 0);
      const x = Math.round(wx - camX);
      if (x + meta.w < -40 || x - meta.w > V.W + 200) return;
      ctx.drawImage(img, Math.round(x - meta.ax), Math.round(GY - meta.ay));
    });
  }
  Art.drawBuildings = drawBuildings;

  // 14j: 상점 건물 3채·정면 NPC 스프라이트로 대체된 절차적 소품(모루·화덕·약병 선반·자루)은 덧그리지 않는다
  const origDrawNpcProps = Art.drawNpcProps;
  function drawNpcProps(ctx, look, x, footY, t) {
    if (look === 'smith' || look === 'potion' || look === 'loot') return;
    if (origDrawNpcProps) origDrawNpcProps(ctx, look, x, footY, t);
  }
  Art.drawNpcProps = drawNpcProps;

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
  Art.getHandSocket = handSocketFor;
  Art.getUnarmedMotion = function (P, t, attackAnim, skillAnim) { return unarmedMotion(P, t, attackAnim || 0, skillAnim || 0); };
  Art.drawWeaponAtSocket = drawWeaponAtSocket;
  Art.registerWeaponRenderer = function (defId, fn) { if (defId && typeof fn === 'function') weaponRenderers[defId] = fn; };
  Art.setWeaponOverride = function (defId) { weaponOverride = defId || null; return weaponOverride; };
  Art.getWeaponOverride = function () { return weaponOverride; };
  Art.getWeaponTrace = function () { return lastWeaponTrace; };
  Art.getEquipTrace = function () { return lastEquipTrace; };
  Art.equipPoseName = equipSpritePoseName;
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
  Art.getLookCanvas = function (poseIdx, look, opts) { return getHeroCanvas(poseIdx == null ? 0 : poseIdx, sanitizeLook(look || heroLook), opts || null); };
  Art.LOOK_PAD = PAD;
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
