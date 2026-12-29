#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2026-12-29 라운드 14q (?v=20261229q) 검증
「캐릭터만 깔끔한 8비트 ?v=20261229m (f947227) drawChibi 스타일로 전면 복원」

 A. 정적: ?v=20261229q 10곳 · 초상화 56×80 · SPR 맵 제거 · OUT #2a2030 · 정면 16×28 내복 플레이어 ·
    drawChibi NPC 5인(NPC_LOOKS) + drawSnooze(14m) · drawNpcProps 원래 위치 · 640 마을 유지 ·
    14o/14p 기능(armorVisuals·awayGuard·LOOT_ORDER·강화 개편) 유지 · README 14q 기록
 B. 로컬 실행: drawPlayer 16×28 내복 · 보호구 4종 오버레이(안전모·조끼·바지·운동화) · 숨김 시 민몸 픽셀 동일 ·
    NPC 5인 drawNpc 색 · 대화 초상화 56×80 · 보호막 중심 footY-14 · 이름표/히트박스
 C. 640px 초록샘 마을 전체 합성(r14q_village_restored.png) — drawChibi NPC 5인 + 정면 내복 플레이어
 D. 민몸 vs 보호구 4종 풀장착 확대(r14q_player_armor_restored.png)
 E. 콘솔·요청 점검
"""
import functools, http.server, os, socketserver, threading, json, sys, re, io, base64
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
VER = '?v=20261229q'
results = []


def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))


index_html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
js_src = {f: open(os.path.join(ROOT, 'js', f), encoding='utf-8').read() for f in sorted(os.listdir(os.path.join(ROOT, 'js'))) if f.endswith('.js')}
art = js_src['art.js']; ui = js_src['ui.js']; world = js_src['world.js']; eng = js_src['engine.js']; cfg = js_src['config.js']; rnd = js_src['render.js']; main = js_src['main.js']
readme = open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read()

check('A1. index.html 캐시 쿼리 ?v=20261229q 10곳 · 이전 p 0곳 · 타이틀 0.2v · 초상화 캔버스 56×80',
      index_html.count(VER) == 10 and '?v=20261229p' not in index_html and '<title>모험의 숲 RPG 0.2v</title>' in index_html
      and '<canvas id="dialogue-portrait" width="56" height="80"></canvas>' in index_html, index_html.count(VER))
check('A2. art.js — drawChibi 스타일 복원: 외곽선 #2a2030 · 16×28(GW/GH) · SPR 맵/블리터 흔적 0 · drawUnderwearHero 정면(P 함수) · drawSnooze 전용 렌더러 · drawNpcPose 제거',
      "const OUT = '#2a2030';" in art and 'const GW = 16, GH = 28;' in art
      and 'const SPR' not in art and 'function blitSpr' not in art and 'function sprCanvas' not in art and 'p_hero_' not in art
      and "const X0 = Math.round(cx) - 8;" in art and 'const Y0 = Math.round(footY) - GH + (o.bob || 0);' in art
      and 'function drawSnooze(ctx, x, footY, t, stand)' in art and 'function drawNpcPose' not in art
      and 'NPW' not in art and 'NPH' not in art, ('OUT', "const OUT = '#2a2030';" in art, 'const SPR' in art))
check('A3. art.js — drawPlayer 11번째 인자 armor 유지 · drawChibi 호출에 armor 전달 · drawUnderwearHero 가 ar.head/body/legs/feet 오버레이',
      "function drawPlayer(ctx, P, t, hasWeapon, attackAnim, skillAnim, hurtAnim, invulnBlink, camX, pal, armor) {" in art
      and 'drawChibi(ctx, sx, footY, f, c, { t: t, step: step, air: !P.onGround, moving: moving, bob: bob, armor: armor || null });' in art
      and 'const ar = o.armor || null;' in art and 'if (ar.head) {' in art and 'if (ar.body) {' in art and 'if (ar.legs) {' in art and 'if (ar.feet) {' in art
      and "if (ar.head) {" in art[art.index('function drawUnderwearHero'):art.index('function drawChibi')]
      and "'#f4c63c'" in art and "'#f08a2c'" in art and "'#46618e'" in art and "'#f2f0e8'" in art)
check('A4. render.js — armorVisuals 를 drawPlayer 세 곳(사망·부활·일반)에 전달 · 보호막 cyOff -14/rBase 17 · 이름표 GY-40/GY-35.5 · 대화 힌트 P.y-46 · 히트박스 GY-30',
      "const armorVis = E.armorVisuals ? E.armorVisuals() : null;" in rnd and rnd.count(', null, armorVis);') == 3
      and 'SHIELD_BUBBLE = { cyOff: -14, rBase: 17 }' in rnd and rnd.count('Math.round(GY - 40)') == 1 and 'textOut(nm, x, GY - 35.5' in rnd
      and 'P.x - camX, py = P.y - 46;' in rnd and 'textOut(myName, mySX, P.y - 35.5' in rnd
      and 'wy >= GY - 30' in eng and 'GY - 34' not in eng, ('GY-40', rnd.count('Math.round(GY - 40)')))
check('A5. ui.js — 초상화 오프스크린 28×40 (drawNpc 14, 36) · 10분 자동 로그아웃(awayGuard) 유지 · main.js 가드 유지',
      'c.width = 28; c.height = 40;' in ui and 'global.SL.Art.drawNpc(x, look, 14, 36, 0);' in ui and 'global.SL.Art.drawNpc(ox, look, 14, 36, 0);' in ui
      and 'off.width = 28; off.height = 40;' in ui and 'x.drawImage(off, 0, 0, 28, 40, 0, 0, c.width, c.height);' in ui
      and 'const AWAY_LOGOUT_MS = 10 * 60 * 1000;' in ui and 'function autoLogoutToTitle()' in ui and 'awayGuard: {' in ui
      and "else if (UI.screen() === 'game') Engine.onVisibilityVisible();" in main)
check('A6. 640px 초록샘 마을·NPC 배치 유지 — 마커스 118 · 브론 218 · 알데릭 336 · 실비아 432 · 스누즈 562 · 폭 640 · drawTownDecor 640 (꽃 17·풀숲 14·포탈 반짝임 600)',
      "role: 'snooze', x: 562, look: 'snooze', map: 'town'" in world
      and "x: 118, look: 'weapon'" in world and "x: 218, look: 'smith'" in world and "x: 336, look: 'loot'" in world and "x: 432, look: 'potion'" in world
      and 'w: 40 * 16' in cfg and "for (let i = 0; i < 17; i++)" in art and "for (let i = 0; i < 14; i++)" in art and 'R(ctx, 600, GY - 24' in art)
check('A7. art.js — drawChibi NPC 5인 팔레트 복원(마커스 붉은 튜닉 #c94f3d·두건 bandana · 브론 회색 튜닉 #6a6a72·수염 · 알데릭 초록 #4f9a5a·hood · 실비아 보라 #8a5ad0·마녀 hat · 스누즈 남색 #2f568a) · drawNpcProps 원래 위치(x+12·x+11·x+10)',
      "tunic: '#c94f3d'" in art and "tunic: '#6a6a72'" in art and "tunic: '#4f9a5a'" in art and "tunic: '#8a5ad0'" in art
      and "hat: 'bandana'" in art and "hat: 'hood'" in art and "hat: 'witch'" in art and "hat: 'bald'" in art
      and "navy: '#2f568a'" in art
      and "R(ctx, x + 12, footY - 22, 2, 22, '#2a1a10');" in art and "R(ctx, x + 11, footY - 8, 12, 4, '#4a4a52');" in art
      and "R(ctx, x + 10, footY - 12, 14, 12, '#1c1a24');" in art and "R(ctx, x + 10, footY - 16, 16, 2, '#6b4226');" in art
      and 'R(ctx, x + 18, footY - 22' not in art)
check('A8. 이전 기능 보존 — 14p 강화 개편(STONE_COST·ATK_STEP·gradeMult·monAtkOf·stunDur) · 전리품 정렬(LOOT_ORDER) · 실비아 기본 문구 · 강화창 등급순 · BGM 2곡 · btn-talk 없음',
      'const STONE_COST = [0,' in cfg and 'const ATK_STEP = [0,' in cfg and 'gradeMult(stars)' in cfg and 'fixed1(v)' in cfg
      and 'function monAtkOf(r, base)' in eng and 'stunDur' in eng
      and "const LOOT_ORDER = LOOT_NORMAL_ORDER.concat(LOOT_SHINY_ORDER);" in cfg
      and "greet: ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?']" in world and "bye: '방문해 주셔서 감사합니다! 또 오세요~'" in world
      and "forgeSort = 'rarity';" in ui and 'btn-talk' not in index_html and 'btn-talk' not in ui
      and sorted(os.listdir(os.path.join(ROOT, 'assets', 'audio'))) == ['bgm_green_spring_village.mp3', 'bgm_king_slime_boss.mp3']
      and 'underwear: true,' in art)
check('A9. README 라운드 14q 복원 기록 · ?v=20261229q · drawChibi 복원 설명',
      '라운드 14q' in readme and '?v=20261229q' in readme and 'drawChibi' in readme and 'f947227' in readme)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/index.html'

errors, fails, statuses, reqs = [], [], [], []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    page = b.new_context(viewport={'width': 1280, 'height': 720}).new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('request', lambda r: reqs.append(r.url))
    page.on('response', lambda r: (statuses.append((r.status, r.url)), fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None))
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))

    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1100)
    check('B1. 로컬 HTTP 200 · 타이틀 「모험의 숲 RPG 0.2v」 · 콘솔 에러 0', resp.status == 200 and page.title() == '모험의 숲 RPG 0.2v' and errors == [], (resp.status, page.title(), errors[:2]))
    artinfo = json.loads(ev("JSON.stringify({ spr: typeof SL.Art.SPR, pose: typeof SL.Art.drawNpcPose, pw: typeof SL.Art.PW, chibi: typeof SL.Art.drawChibi, sp: typeof SL.Art.drawPlayer })"))
    check('B2. 노출 API — SL.Art.SPR/PW/drawNpcPose 없음(복원) · drawChibi/drawPlayer 함수', artinfo == {'spr': 'undefined', 'pose': 'undefined', 'pw': 'undefined', 'chibi': 'function', 'sp': 'function'}, artinfo)

    page.click('#btn-new'); page.wait_for_timeout(800)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(400)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(500)
    s0 = st()
    check('B3. 새 모험 시작 → 초록샘 마을 x=44 · HP 100 · equipHidden 기본 false 4종',
          ev("__SLIME__.UI.screen()") == 'game' and s0['map'] == 'town' and abs(s0['x'] - 44) < 0.5 and s0['hp'] == 100
          and s0['equipHidden'] == {'helmet': False, 'armor': False, 'pants': False, 'shoes': False}, (s0['map'], s0['x'], s0['equipHidden']))

    dump_js = """(() => {
      function npcCanvas(look, t, stand) {
        const c = document.createElement('canvas'); c.width = 28; c.height = 40;
        const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        SL.Art.drawNpc(x, look, 14, 36, t != null ? t : 0.4, { stand: stand !== false });
        const d = x.getImageData(0, 0, 28, 40).data; const cells = []; const m = {};
        for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) { cells.push('.'); continue; } const k = '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; cells.push(k); }
        return { png: c.toDataURL('image/png'), cells: cells, m: m };
      }
      function plCanvas(P, armor) {
        const w = 16, h = 28;
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        SL.Art.drawPlayer(x, Object.assign({ x: w / 2, y: h, facing: 1, onGround: true, moving: false, animT: 0.3 }, P), 0.3, false, 0, 0, 0, false, 0, null, armor || null);
        const d = x.getImageData(0, 0, w, h).data; const cells = []; const m = {};
        for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) { cells.push('.'); continue; } const k = '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; cells.push(k); }
        return { png: c.toDataURL('image/png'), cells: cells, m: m };
      }
      function chibiCanvas(c, opt) {
        const w = 16, h = 28;
        const cc = document.createElement('canvas'); cc.width = w; cc.height = h;
        const x = cc.getContext('2d'); x.imageSmoothingEnabled = false;
        SL.Art.drawChibi(x, 8, 28, 1, c, opt || {});
        const d = x.getImageData(0, 0, w, h).data; const m = {};
        for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; const k = '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; }
        return { png: cc.toDataURL('image/png'), m: m };
      }
      const A = { head: { defId: 'helmet' }, body: { defId: 'vest' }, legs: { defId: 'pants' }, feet: { defId: 'sneakers' } };
      const out = {};
      ['weapon', 'smith', 'loot', 'potion', 'snooze'].forEach(l => { out['npc_' + l] = npcCanvas(l); });
      out.npc_snooze_sit = npcCanvas('snooze', 0.4, false);
      out.hero_chibi = chibiCanvas(SL.Art.heroPalette(), { t: 0.3, step: 0 });
      out.p_idle = plCanvas({}); out.p_walk1 = plCanvas({ moving: true, animT: 0.095 }); out.p_walk2 = plCanvas({ moving: true, animT: 0.275 });
      out.p_left = plCanvas({ facing: -1 }); out.p_air = plCanvas({ onGround: false });
      out.p_armor = plCanvas({}, A); out.p_armor_walk1 = plCanvas({ moving: true, animT: 0.095 }, A); out.p_armor_walk2 = plCanvas({ moving: true, animT: 0.275 }, A);
      out.p_armor_left = plCanvas({ facing: -1 }, A); out.p_armor_air = plCanvas({ onGround: false }, A);
      out.p_helmet_only = plCanvas({}, { head: A.head, body: null, legs: null, feet: null });
      out.p_vest_only = plCanvas({}, { head: null, body: A.body, legs: null, feet: null });
      out.p_pants_only = plCanvas({}, { head: null, body: null, legs: A.legs, feet: null });
      out.p_shoes_only = plCanvas({}, { head: null, body: null, legs: null, feet: A.feet });
      return JSON.stringify(out);
    })()"""
    D = json.loads(ev(dump_js))

    # ---- 플레이어 16×28 정면 내복 ----
    pm = D['p_idle']['m']
    check('B4. 플레이어 정면 16×28 (drawChibi 스타일) — 흰 란닝구(#f7f6f2/#ffffff/#d8d5cc) · 파란 줄무늬 반바지(#5b9be8/#f0f6ff/#3f78c8/#c4d8f0) · 갈색 부츠(#8f5f36/#33241a) · 옛 셔츠(#4f8fd8/#7cb2f2/#3567a8)·스카프(#e2503c)·구 팔레트 0',
          pm.get('#f7f6f2', 0) >= 12 and pm.get('#d8d5cc', 0) >= 6 and pm.get('#5b9be8', 0) >= 4 and pm.get('#f0f6ff', 0) >= 4 and pm.get('#3f78c8', 0) >= 2
          and pm.get('#8f5f36', 0) >= 4 and pm.get('#33241a', 0) >= 4
          and not any(pm.get(c2, 0) for c2 in ['#4f8fd8', '#7cb2f2', '#3567a8', '#e2503c', '#ff8a5a', '#a83a2c', '#3d4a6b', '#f4f2ec', '#5d9be8', '#e8f2fc']),
          {k: pm.get(k, 0) for k in ['#f7f6f2', '#5b9be8', '#8f5f36', '#4f8fd8']})
    check('B5. drawChibi(HERO) 직접 렌더 == drawPlayer 몸체 색 — 내복 16×28 복원 확인 · 흰자 눈(#ffffff) 4px+ 존재 · 란닝구/줄무늬 픽셀 수 drawPlayer 와 동일',
          D['hero_chibi']['m'].get('#f7f6f2', 0) == pm.get('#f7f6f2', 0) and D['hero_chibi']['m'].get('#5b9be8', 0) == pm.get('#5b9be8', 0) and pm.get('#ffffff', 0) >= 4,
          (D['hero_chibi']['m'].get('#f7f6f2', 0), pm.get('#f7f6f2', 0), pm.get('#ffffff', 0)))

    # ---- 보호구 4종 ----
    bare = D['p_idle']['m']
    arm = D['p_armor']['m']
    check('B6. 보호구 4종 외형(정면 8비트) — 풀장착: 안전모 #f4c63c≥15 · 조끼 #f08a2c≥20 · 바지 #46618e≥6 · 운동화 #f2f0e8≥5 · 빨간 줄 #d9534a≥1 · 민몸에는 4색 0',
          arm.get('#f4c63c', 0) >= 15 and arm.get('#f08a2c', 0) >= 20 and arm.get('#46618e', 0) >= 6 and arm.get('#f2f0e8', 0) >= 5 and arm.get('#d9534a', 0) >= 1
          and bare.get('#f4c63c', 0) == 0 and bare.get('#f08a2c', 0) == 0 and bare.get('#46618e', 0) == 0 and bare.get('#f2f0e8', 0) == 0,
          {k: arm.get(k, 0) for k in ['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8', '#d9534a']})

    def diff_regions(a2, b2):
        rows = [r for r in range(28) for c in range(16) if a2[r * 16 + c] != b2[r * 16 + c]]
        return len(rows), (min(rows) if rows else None), (max(rows) if rows else None)
    d_hel = diff_regions(D['p_idle']['cells'], D['p_helmet_only']['cells'])
    d_ves = diff_regions(D['p_idle']['cells'], D['p_vest_only']['cells'])
    d_pan = diff_regions(D['p_idle']['cells'], D['p_pants_only']['cells'])
    d_sho = diff_regions(D['p_idle']['cells'], D['p_shoes_only']['cells'])
    d_full = diff_regions(D['p_idle']['cells'], D['p_armor']['cells'])
    d_w1 = diff_regions(D['p_walk1']['cells'], D['p_armor_walk1']['cells'])
    d_w2 = diff_regions(D['p_walk2']['cells'], D['p_armor_walk2']['cells'])
    d_air = diff_regions(D['p_air']['cells'], D['p_armor_air']['cells'])
    check('B7. 보호구 부위별 변화 행 — 안전모 0~4행 · 조끼 11~19행 · 바지 20~24행 · 운동화 25~27행에만 각각 변화(>15px) · 풀장착 80px+ · 걷기 2프레임·점프도 변화',
          d_hel[0] > 15 and d_hel[2] <= 4 and d_ves[0] > 15 and d_ves[1] >= 11 and d_ves[2] <= 19
          and d_pan[0] > 15 and d_pan[1] >= 20 and d_pan[2] <= 24 and d_sho[0] > 8 and d_sho[1] >= 25 and d_sho[2] <= 27
          and d_full[0] > 80 and d_w1[0] > 80 and d_w2[0] > 80 and d_air[0] > 80,
          (d_hel, d_ves, d_pan, d_sho, d_full, d_w1, d_w2, d_air))
    flip = lambda cells: [cells[r * 16 + (15 - c)] for r in range(28) for c in range(16)]
    check('B8. facing < 0 좌우 반전 — 민몸·풀장착 모두 왼쪽 보기 = 오른쪽 보기 정확한 가로 뒤집기',
          flip(D['p_idle']['cells']) == D['p_left']['cells'] and flip(D['p_armor']['cells']) == D['p_armor_left']['cells'])

    # ---- NPC 5인 drawChibi ----
    nw = D['npc_weapon']['m']; ns = D['npc_smith']['m']; nl = D['npc_loot']['m']; np_ = D['npc_potion']['m']; nz = D['npc_snooze']['m']
    check('B9. NPC 마커스(weapon, drawChibi) — 붉은 튜닉(#c94f3d/#943426) · 흰 두건 #ffffff · 하늘색 앞치마 #f2e2c0 · 갈색 머리 #3a2a1c · 금 벨트 #ffd23f · 눈 #1c1a24 (옛 0.3v 색 #aab4bc 0)',
          nw.get('#c94f3d', 0) >= 2 and nw.get('#943426', 0) >= 10 and nw.get('#ffffff', 0) >= 10 and nw.get('#f2e2c0', 0) >= 8
          and nw.get('#3a2a1c', 0) >= 10 and nw.get('#ffd23f', 0) >= 4 and nw.get('#1c1a24', 0) >= 4 and nw.get('#aab4bc', 0) == 0,
          {k: nw.get(k, 0) for k in ['#c94f3d', '#943426', '#f2e2c0', '#aab4bc']})
    check('B10. NPC 브론(smith, drawChibi) — 회색 튜닉(#6a6a72/#47474f) · 가죽 앞치마 #8a6a4a · 검은 수염 #2b2b2b · 민머리 · 부츠 #2a2a2e (옛 0.3v #77894e 0)',
          ns.get('#6a6a72', 0) >= 2 and ns.get('#47474f', 0) >= 10 and ns.get('#8a6a4a', 0) >= 8 and ns.get('#2b2b2b', 0) >= 6
          and ns.get('#2a2a2e', 0) >= 4 and ns.get('#77894e', 0) == 0,
          {k: ns.get(k, 0) for k in ['#6a6a72', '#47474f', '#8a6a4a', '#2b2b2b']})
    check('B11. NPC 알데릭(loot, drawChibi) — 초록 두건/튜닉(#4f9a5a/#356e3d/#254d2a) · 노란 허리띠 #c9961a · 갈색 머리 #5a4a2a (옛 0.3v #a86c3c 0)',
          nl.get('#4f9a5a', 0) >= 15 and nl.get('#356e3d', 0) >= 30 and nl.get('#254d2a', 0) >= 8 and nl.get('#c9961a', 0) >= 4
          and nl.get('#5a4a2a', 0) >= 4 and nl.get('#a86c3c', 0) == 0,
          {k: nl.get(k, 0) for k in ['#4f9a5a', '#356e3d', '#c9961a', '#a86c3c']})
    check('B12. NPC 실비아(potion, drawChibi) — 보라 마녀 모자 #623a9c/#8a5ad0 · 보라 머리 #9a6ad0 · 연보라 스카프 #b98ae8 · 금 모자띠 #ffd23f (옛 0.3v #74894f 0)',
          np_.get('#8a5ad0', 0) >= 20 and np_.get('#623a9c', 0) >= 15 and np_.get('#9a6ad0', 0) >= 4 and np_.get('#b98ae8', 0) >= 4
          and np_.get('#ffd23f', 0) >= 5 and np_.get('#74894f', 0) == 0,
          {k: np_.get(k, 0) for k in ['#8a5ad0', '#623a9c', '#9a6ad0', '#74894f']})
    check('B13. NPC 스누즈(전용 drawSnooze 14m) — 남색 후드 로브 #2f568a/#4a78b5 · 회색 수염 #cfd6e0 · 나무 지팡이 #8a5a2a · 포탈 보석 #b39cff/#8fe0ff · 앉기(snooze_sit)도 같은 색 (옛 0.3v #5a7e9c 0)',
          nz.get('#2f568a', 0) >= 20 and nz.get('#4a78b5', 0) >= 8 and nz.get('#cfd6e0', 0) >= 20 and nz.get('#8a5a2a', 0) >= 10
          and (nz.get('#b39cff', 0) + nz.get('#8fe0ff', 0)) >= 2 and nz.get('#5a7e9c', 0) == 0
          and D['npc_snooze_sit']['m'].get('#2f568a', 0) >= 20,
          {k: nz.get(k, 0) for k in ['#2f568a', '#cfd6e0', '#8a5a2a', '#5a7e9c']})

    # ---- 초상화 캔버스 56×80 실제 UI 경로 ----
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(80)
    ev("(() => { const E = __SLIME__.Engine, s = E.getState(); s.quests.mainDone[0] = true; s.quests.main = 7; E.save(); })()")
    ev("__SLIME__.Engine.debug.warp('town', 432)"); page.wait_for_timeout(250)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(350)
    port = json.loads(ev("""(() => { const c = document.getElementById('dialogue-portrait'); const x = c.getContext('2d'); const d = x.getImageData(0, 0, c.width, c.height).data; const m = {}; let n = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; n++; const k = '#' + [d[i], d[i+1], d[i+2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; }
      return JSON.stringify({ n, w: c.width, h: c.height, m }); })()"""))
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(100)
    check('B14. 대화 초상화 캔버스 56×80 · 실비아 drawChibi 색(#8a5ad0 마녀 모자·#623a9c) 표시 · 픽셀 수 500+',
          port['w'] == 56 and port['h'] == 80 and port['n'] >= 500 and port['m'].get('#8a5ad0', 0) >= 10 and port['m'].get('#623a9c', 0) >= 4,
          (port['w'], port['h'], port['n'], port['m'].get('#8a5ad0', 0)))

    # ---- 보호막·히트박스 ----
    ev("__SLIME__.Engine.debug.warp('town', 250)"); page.wait_for_timeout(600)
    ev("(() => { SL.Engine.P.shieldUntil = Date.now() + 30000; SL.Engine.rt.shieldUntil = Date.now() + 30000; })()"); page.wait_for_timeout(200)
    bub = json.loads(ev("JSON.stringify((() => { const g = SL.Render.shieldBubbleGeom(SL.Engine.P, 0.25); const E = SL.Engine; return { g, footY: Math.round(E.P.y), active: E.shieldActive() }; })())"))
    g = bub['g']
    check('B15. 정원형 보호막(키 28px 복원) — 중심 footY-14 · 반지름 17~18 · 활성',
          bub['active'] is True and abs(g['cy'] - (bub['footY'] - 14)) <= 1 and 17 <= g['r'] <= 18, bub)
    ev("SL.Engine.P.shieldUntil = 0; SL.Engine.rt.shieldUntil = 0;")
    hit = json.loads(ev("JSON.stringify({ near: SL.Engine.npcAt ? null : null, x: SL.World.NPCS.weapon_merchant.x })"))

    # ---- 640px 초록샘 마을 전체 합성 스크린샷 ----
    def grab_canvas():
        data = ev("document.getElementById('game').toDataURL('image/png')")
        return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGBA')
    ev("__SLIME__.Engine.debug.warp('town', 44)"); page.wait_for_timeout(350)
    p1 = grab_canvas()
    ev("__SLIME__.Engine.debug.warp('town', 480)"); page.wait_for_timeout(550)
    camx = json.loads(ev("JSON.stringify({ cam: Math.round(SL.Engine.rt.cam.x), sx: Math.round(SL.Engine.P.x - SL.Engine.rt.cam.x) })"))
    p2 = grab_canvas()
    full = Image.new('RGBA', (640, 270))
    full.paste(p1.crop((0, 0, 480, 270)), (0, 0))
    full.paste(p2.crop((320, 0, 480, 270)), (480, 0))
    full2 = full.resize((1280, 540), Image.NEAREST).convert('RGB')
    full2.save(f'{SHOTS}/r14q_village_restored.png')
    fpx = full.convert('RGB')

    def span_has(x0, x1, colors, y0=168, y1=214):
        cnt = {c2: 0 for c2 in colors}
        for y in range(y0, y1):
            for x in range(max(0, int(x0)), min(640, int(x1))):
                hx = '#%02x%02x%02x' % fpx.getpixel((x, y))
                if hx in cnt: cnt[hx] += 1
        return cnt
    c_player = span_has(32, 58, ['#f7f6f2', '#5b9be8'])
    c_marcus = span_has(106, 132, ['#c94f3d', '#f2e2c0', '#ffffff'])
    c_bron = span_has(206, 232, ['#6a6a72', '#8a6a4a', '#2b2b2b'])
    c_alderic = span_has(324, 350, ['#4f9a5a', '#356e3d', '#c9961a'])
    c_sylvia = span_has(420, 446, ['#8a5ad0', '#623a9c', '#9a6ad0'])
    c_snooze = span_has(548, 580, ['#2f568a', '#cfd6e0', '#8a5a2a'])
    c_portal = span_has(612, 640, ['#6a5a9a', '#8a7aba', '#7a6aba'])
    check('C1. 640px 마을 합성 — 카메라 160 · 플레이어(내복) 44 · 마커스(붉은 튜닉·두건) 118 · 브론(회색 튜닉·앞치마) 218 · 알데릭(초록) 336 · 실비아(보라 마녀) 432 · 스누즈(남색 로브) 562 · 1-1 포탈',
          camx['cam'] == 160 and camx['sx'] == 320
          and c_player['#f7f6f2'] >= 8 and c_player['#5b9be8'] >= 3
          and c_marcus['#c94f3d'] >= 2 and c_marcus['#f2e2c0'] >= 10 and c_marcus['#ffffff'] >= 8
          and c_bron['#8a6a4a'] >= 10 and c_bron['#2b2b2b'] >= 15
          and c_alderic['#4f9a5a'] >= 15 and c_alderic['#356e3d'] >= 30 and c_alderic['#c9961a'] >= 10
          and c_sylvia['#8a5ad0'] >= 20 and c_sylvia['#623a9c'] >= 15
          and c_snooze['#2f568a'] >= 6 and c_snooze['#cfd6e0'] >= 3
          and c_portal['#6a5a9a'] + c_portal['#8a7aba'] + c_portal['#7a6aba'] >= 20,
          (c_player, c_marcus, c_bron, c_alderic, c_sylvia, c_snooze))
    allpx = fpx.getcolors(maxcolors=300000)
    hexset = {'#%02x%02x%02x' % c2 for _, c2 in allpx}
    old0 = ['#aab4bc', '#77894e', '#a86c3c', '#74894f', '#5a7e9c', '#c08450', '#e2b84a']
    check('C2. 마을 캔버스에 옛 0.3v(14o) NPC 색 0px · 옛 집·건물 색 0px · 스크린샷 r14q_village_restored.png(1280×540) 저장',
          not any(k in hexset for k in old0) and full2.size == (1280, 540)
          and os.path.isfile(f'{SHOTS}/r14q_village_restored.png') and os.path.getsize(f'{SHOTS}/r14q_village_restored.png') > 5000,
          [k for k in old0 if k in hexset])

    # ---- 민몸 vs 보호구 4종 풀장착 확대 스크린샷 ----
    def png_img(data):
        return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGBA')
    keys = ['p_idle', 'p_armor', 'p_armor_walk1', 'p_armor_walk2', 'p_armor_left', 'p_armor_air']
    TW, TH, PAD = 160, 280, 16
    comp = Image.new('RGBA', (len(keys) * (TW + PAD) + PAD, TH + 2 * PAD + 24), (120, 150, 110, 255))
    xx = PAD
    for k in keys:
        comp.alpha_composite(png_img(D[k]['png']).resize((TW, TH), Image.NEAREST), (xx, PAD)); xx += TW + PAD
    comp.convert('RGB').save(f'{SHOTS}/r14q_player_armor_restored.png')
    check('C3. 확대 스크린샷 r14q_player_armor_restored.png(민몸 1 + 풀장착 5컷 — 서기·걷기 2프레임·왼쪽·점프, 10배) 저장',
          os.path.isfile(f'{SHOTS}/r14q_player_armor_restored.png') and os.path.getsize(f'{SHOTS}/r14q_player_armor_restored.png') > 3500
          and comp.width == len(keys) * (TW + PAD) + PAD, comp.size)

    # ---- 라이브 보호구 토글 (엔진 armorVisuals 연동) ----
    ev("__SLIME__.Engine.debug.warp('town', 300)"); page.wait_for_timeout(300)
    ev("(() => { const E = __SLIME__.Engine; ['helmet','vest','pants','sneakers'].forEach(k => { const a = E.debug.grantArmor(k); E.debug.setEquipArmor(a.uid); }); E.toggleEquipHidden('helmet'); })()")
    hidden = json.loads(ev("JSON.stringify((() => { const v = SL.Engine.armorVisuals(); return { head: v.head === null, rest: [!!v.body, !!v.legs, !!v.feet], hid: SL.Engine.equipHidden() }; })())"))
    check('C4. armorVisuals ↔ drawPlayer(armor) 연동 — 머리 숨김 시 head null·나머지 3 표시 · equipHidden.helmet true',
          hidden['head'] is True and hidden['rest'] == [True, True, True] and hidden['hid']['helmet'] is True, hidden)
    ev("SL.Engine.toggleEquipHidden('helmet')")

    check('E1. 콘솔 에러 0 · 페이지 에러 0', errors == [], errors[:3])
    check('E2. 실패 요청 0 · HTTP 4xx/5xx 0', fails == [] and all(s < 400 for s, _ in statuses), fails[:3])
    b.close()

passed = sum(1 for _, ok, _ in results if ok)
print(f'\n==== {passed} / {len(results)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:600]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round14q.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
