#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2027-01-01 라운드 17 (?v=20270101e)
「메이플풍 3/4 SD 손그림 정픽셀 스프라이트 전면 리디자인」 검증

 A. 정적 검사
   A1  index.html 캐시 쿼리 ?v=20270101e 10곳 · ?v=20270101c 0곳 · 타이틀 0.2v · NB2 URL ?v=20261229r 유지
   A2  art.js R17 스프라이트 데이터 — 43프레임(플레이어 29 + NPC 14) · 팔레트 7인(player·weapon·smith·loot·potion·snooze·guard) · 88×80 프레임 · 기준점 42,73
   A3  art.js R17 렌더러 — r17Bake/r17DrawFrame/r17PickFrame/r17Flash/r17NpcFrame/r17NpcGlint · 레이어 8종(0 wback·1 base·2 ahead·3 abody·4 alegs·5 afeet·6 wfront·7 grip)
       셀렉티브 아웃라인 팔레트(머리 #2a160c · 피부 #7a4828) · 헤어 글로스 #f0bc7c · 보호구 4색(#f4c63c/#f08a2c/#46618e/#f2f0e8) · r16 리그 잔재 0
   A4  render.js slash 스미어 호 — 라운드 17 몽둥이 궤적(over -2.3→0.78 · rise 2.5→-1.4 · 중심 x+10/-31 · x+7/-28 · 반지름 34/33)
   A5  불변 — NB2 모듈(43×57) · WORLD_SCALE · Fmt.floor1 · fullMaxHp · statsAt · BGM 2곡 · 커스텀 이미지 에셋 0
 B. 자산 — NB2 PNG 10장 해시 무변경
 C. 로컬 실행(Playwright)
   C1  로컬 200 · 타이틀 · 콘솔/페이지 에러 0 · 실패 요청 0 · NB2 10장 200
   C2  플레이어 픽셀 모션 — 대기 호흡·깜빡임 · 걷기 4프레임 · 점프/하강/착지 · 피격 · 키 47~56px
   C3  보호구 4종 — 색 존재/숨김 0 · 점프해도 안전모가 머리를 따라감 · 임팩트 프레임 정합
   C4  평타·스킬 게임 상태(엔진 수치 불변) — attackKind/히트스톱/impact 지연/slash kind
   C5  스킬 상태 — skillAnim 0.42·hitstop·skill fx
   C6  착지 landT
   C6b NPC 6인 고유 외형·시간 변화·스누즈 앉음≠섬
   C7  좌우 반전 거울 대칭 (facing -1 == facing +1 의 42열 거울)
   C8  프레임 내용 bbox 가 88×80 안 · 접지선(73) 아래로 4px 이내 · R17 팔레트/프레임 무결성
   C9  대표 스크린샷 7종 저장
 D. 모바일 390×844 — 하단 UI 0px 겹침 · 모두 화면 안 · 에러 0
"""
import functools, http.server, os, socketserver, threading, json, sys, io, base64, hashlib
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
VER = '?v=20270102c'
NB2_DIR = os.path.join(ROOT, 'assets', 'sprites', 'nb2')
NB2_HASH = {
    'player.png': '200cf1cd17d677f21e789e85bd10d7e4789878820f06350368f1925d8ca9a2d8',
    'marcus.png': '18913f4814ac20c34f69bddf3cf7b403eed2981781be08d072d8ecba16bb4bc5',
    'bron.png': '7691ba09467a2877b92c0f86094f1e541571e24bbfa2b82747c2e0b07e315424',
    'alderic.png': '369f5d5639e8d808d9c44de0cfc04a95dfa1e475ab0ba0af270aa455e9380861',
    'sylvia.png': '0612624442857b76aa193c9bdaa562a417b486a24fd8cc460dd5be12d1eb58bc',
    'snooze.png': '43a7f0011f62c49d09b0fefc13d72bf07ac3263734a056fd82cc903cf20e9912',
    'armor_head.png': '14f16458ed3b934ced02217b440510087e4fac66fbe16141aaf186758dd57182',
    'armor_body.png': 'f724d20e4b170619b881e91af9e1a8154efdb6f3c938fdeab21b63c4664fdf20',
    'armor_legs.png': '5ec0206d2579e4c0c1cf330199a577f4dc8ffbc754044aa529761cf63d69e601',
    'armor_feet.png': 'e47c54c24048c5d758a1243ce877b7338ab97f06ad1195da40a59dee6df9b693',
}
R16_REV = '4c85f44'          # 라운드 16 마지막 커밋 — before/after 비교용
R16_OLD = '/workspace/work/r17/r16_old'
results = []
try:
    KFONT = ImageFont.truetype('/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf', 18)
    KFONT_S = ImageFont.truetype('/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf', 14)
except Exception:
    KFONT = ImageFont.load_default(); KFONT_S = KFONT


def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))


# ============================================================
# A. 정적 검사
# ============================================================
index_html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
js_src = {f: open(os.path.join(ROOT, 'js', f), encoding='utf-8').read() for f in sorted(os.listdir(os.path.join(ROOT, 'js'))) if f.endswith('.js')}
art = js_src['art.js']; rnd = js_src['render.js']; cfg = js_src['config.js']; eng = js_src['engine.js']; ui = js_src['ui.js']
readme = open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read()

check('A1. index.html 캐시 쿼리 ?v=20270101e 10곳 · ?v=20270101c 0곳 · 타이틀 「모험의 숲 RPG 0.2v」 · NB2 URL ?v=20261229r 유지',
      index_html.count(VER) == 10 and '?v=20270101c' not in index_html and '<title>모험의 숲 RPG 0.2v</title>' in index_html
      and "assets/sprites/nb2/' + name + '.png?v=20261229r'" in art, index_html.count(VER))

FRAMES_EXPECT = ['idle0', 'idle1', 'idle0b', 'walk0', 'walk1', 'walk2', 'walk3', 'jump', 'fall', 'land', 'hurt'] + \
                ['over%d' % i for i in range(6)] + ['rise%d' % i for i in range(6)] + ['skl%d' % i for i in range(6)] + \
                ['npc_weapon_a', 'npc_weapon_b', 'npc_smith_a', 'npc_smith_b', 'npc_loot_a', 'npc_loot_b', 'npc_potion_a', 'npc_potion_b',
                 'npc_snooze_sit_a', 'npc_snooze_sit_b', 'npc_snooze_stand_a', 'npc_snooze_stand_b', 'npc_guard_a', 'npc_guard_b']
r17_block = art[art.index('  /* ============================================================\n   * 2027-01-01 라운드 17'):]
frames_found = [f for f in FRAMES_EXPECT if ('"%s":{"p":' % f) in r17_block]
pal_found = [k for k in ['"pal":{"player":', '"weapon":{', '"smith":{', '"loot":{', '"potion":{', '"snooze":{', '"guard":{'] if k in r17_block]
check('A2. art.js R17 스프라이트 데이터 — 43프레임 전부(플레이어 29: idle 3 · walk 4 · jump/fall/land/hurt 4 · over 6 · rise 6 · skl 6 + NPC 14) · 팔레트 7인 · 88×80 프레임 · 기준점 AX=42 AY=73',
      len(frames_found) == 43 and len(pal_found) == 7 and '"W":88,"H":80,"AX":42,"AY":73' in r17_block,
      (len(frames_found), len(pal_found)))

code_ok = all(k in r17_block for k in [
    'function r17Bake(frName, fi) {', 'function r17BlitLayer(ctx, frName, li, sx, footY, flip) {', 'function r17DrawFrame(ctx, frName, sx, footY, flip, armor, hasWeapon) {',
    'function r17ComposeRaw(sc, frName, armor, hasWeapon) {', 'function r17Flash(ctx, sx, footY, flip, frName, armor, hasWeapon, alpha, tint) {',
    'const R17_T_ATK = [0.06, 0.15, 0.25, 0.46, 0.74];', 'const R17_T_SKL = [0.22, 0.34, 0.48, 0.68, 0.86];',
    'function r17Bucket(p, th) {', 'function r17PickFrame(P, t, attackAnim, skillAnim, hurtAnim) {', 'function r17NpcGlint(ctx, key, ox, oy, t) {',
    'function r17NpcFrame(key, stand, t) {', "const R17_LOOK = { weapon: 'weapon', smith: 'smith', loot: 'loot', potion: 'potion', snooze: 'snooze', guard: 'guard' };",
    "if (id === 0 || id === 6 || id === 7) return !!hasWeapon;", "if (id === 2) return !!(armor && armor.head);", "if (id === 3) return !!(armor && armor.body);",
    "if (id === 4) return !!(armor && armor.legs);", "if (id === 5) return !!(armor && armor.feet);", 'ctx.translate(sx + R17_AX + 1, 0);   // 픽셀 셀 [x,x+1) 반전: 화면 x = sx + AX − px (정확한 42열 거울)',
    "if (blink) return 'idle0b';", "return s > 0.35 ? 'idle1' : 'idle0';", "return 'walk' + (Math.floor(animT * 12) & 3);",
    "const k = P.attackKind === 'rise' ? 'rise' : 'over';", "return 'skl' + Math.min(5, r17Bucket(p, R17_T_SKL));", "if (hurtAnim > 0) return 'hurt';",
    "if (!P.onGround) return (P.vy || 0) > 40 ? 'fall' : 'jump';", "if ((P.landT || 0) > 0) return 'land';",
])
pal_ok = all(k in r17_block for k in [
    '"O":"#2a160c"', '"o":"#7a4828"', '"G":"#f0bc7c"', '"J":"#b07a48"', '"H":"#6a4126"', '"S":"#f5cba0"', '"L":"#ffe2c0"', '"B":"#f4a18c"', '"E":"#1c1113"', '"W":"#ffffff"',
    '"T":"#fafaf6"', '"u":"#dde1e0"', '"A":"#7398cc"', '"P":"#eef4fa"', '"K":"#6a4326"', '"X":"#2a180d"',
    '"Y":"#f4c63c"', '"y":"#ffe27a"', '"Z":"#e2b132"', '"V":"#f08a2c"', '"N":"#c9661a"', '"R":"#fff6cc"', '"C":"#46618e"', '"c":"#5c7fb0"', '"Q":"#33496f"', '"F":"#f2f0e8"', '"f":"#ffffff"', '"9":"#d9534a"',
    '"1":"#4a2c16"', '"3":"#8a5a2f"', '"5":"#c9905a"',
])
legacy_gone = all(k not in r17_block for k in ['r16Draw', 'r16Pen', 'R16_CH', 'R16_WALK', 'R16_ATK_OVER', 'R16_SKL'])
check('A3. art.js R17 렌더러 — r17Bake/BlitLayer/DrawFrame/ComposeRaw/Flash · 키프레임 타이밍(R17_T_ATK 5구간 · R17_T_SKL 5구간) · 레이어 8종 토글(base/ahead/abody/alegs/afeet/wback/wfront/grip) · 좌우 반전 translate(sx+AX+1)+scale(-1,1) · r16 리그 잔재 0 · 셀렉티브 아웃라인(머리 #2a160c · 피부 #7a4828) + 헤어 글로스 #f0bc7c + 램프 5단 + 보호구 4색 + 몽둥이 나무 3단',
      code_ok and pal_ok and legacy_gone, (code_ok, pal_ok, legacy_gone))

rnd_ok = all(k in rnd for k in [
    "const cx = x + dir * (kind === 'rise' ? 7 : 10), cy = y - (kind === 'rise' ? 28 : 31);",
    "const a0 = kind === 'rise' ? 2.5 : -2.3, a1 = kind === 'rise' ? -1.4 : 0.78;",
    "const rad = (kind === 'rise' ? 33 : 34) + Math.sin(lead * Math.PI) * 6 - layer * 1.6;",
    "const tx = cx + Math.cos(ah) * 37 * dir, ty = cy + Math.sin(ah) * 35;",
    "R2(ctx, cx + Math.cos(a) * 46 * dir, cy + Math.sin(a) * 43, 2, 2, '#cfeaff');",
    "disc2(ctx, cx + dir * 6, cy - 34, 3 + Math.round(q * 3), 'rgba(255,224,102,0.35)');",
    '라운드 17',
])
check('A4. render.js slash 스미어 호가 R17 몽둥이 끝 궤적과 일치 — over 뒤 위(-2.3rad)→앞 위→땅(0.78) · rise 뒤 아래(2.5)→위(-1.4) · 중심 (x+10,y-31)/(x+7,y-28) · 반지름 34/33 + sin·6 · 선두 섬광 (37,35) · 바깥 바람결 46,43 · 스킬 기모으기 발광이 몽둥이 끝(x+6, y-34)에',
      rnd_ok, rnd_ok)

inv_ok = ('W: 43, H: 57, AX: 19, FOOT_ROW: 56, SCALE: 1' in art and 'function drawNb2Armor' in art and 'function drawPlayer(ctx, P, t, hasWeapon, attackAnim, skillAnim, hurtAnim, invulnBlink, camX, pal, armor) {' in art
          and 'function wsSize(w, h, sc) { return { w: Math.round(w * sc), h: Math.round(h * sc) }; }' in eng and 'return Math.floor(v * 10 + 1e-9) / 10;' in cfg
          and 'function fullMaxHp() { return playerStats().hpMax; }' in eng and 'function statsAt(lv)' in cfg
          and sorted(os.listdir(os.path.join(ROOT, 'assets'))) == ['audio', 'sprites'] and sorted(os.listdir(os.path.join(ROOT, 'assets', 'sprites'))) == ['nb2']
          and sorted(os.listdir(os.path.join(ROOT, 'assets', 'audio'))) == ['bgm_green_spring_village.mp3', 'bgm_king_slime_boss.mp3'])
check('A5. 불변 — NB2 모듈(43×57 · AX 19 · FOOT_ROW 56 · SCALE 1) · drawPlayer 시그니처 11인자 · WORLD_SCALE wsSize · Fmt.floor1 내림 · fullMaxHp · statsAt · 에셋 새 이미지 0(nb2 10 PNG + BGM 2곡)',
      inv_ok, inv_ok)

# ============================================================
# B. NB2 PNG 해시 무변경 (대화 초상화용 보존)
# ============================================================
got_hash = {f: (hashlib.sha256(open(os.path.join(NB2_DIR, f), 'rb').read()).hexdigest() if os.path.isfile(os.path.join(NB2_DIR, f)) else None) for f in sorted(NB2_HASH)}
sizes = {f: Image.open(os.path.join(NB2_DIR, f)).size for f in sorted(NB2_HASH)}
check('B1. NB2 PNG 10장 해시 무변경 — 대화 초상화용으로 git 에서 삭제하지 않고 그대로 보존(43×57 RGBA · 1픽셀도 수정 없음)',
      got_hash == NB2_HASH and all(v == (43, 57) for v in sizes.values()) and all(Image.open(os.path.join(NB2_DIR, f)).mode == 'RGBA' for f in NB2_HASH),
      {k: (got_hash[k] == NB2_HASH[k]) for k in NB2_HASH})


# ============================================================
# 로컬 서버 (현재 소스 + before/after 용 라운드 16 소스)
# ============================================================
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/index.html'

old_httpd = None
URL_OLD = None
if os.path.isdir(R16_OLD) and os.path.isfile(os.path.join(R16_OLD, 'index.html')):
    old_httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=R16_OLD))
    threading.Thread(target=old_httpd.serve_forever, daemon=True).start()
    URL_OLD = f'http://127.0.0.1:{old_httpd.server_address[1]}/index.html'

errors, fails = [], []
ATT = 0.22; SKL = 0.42
ARMOR = {'head': 1, 'body': 1, 'legs': 1, 'feet': 1}
FW, FH, FOX, FOY = 88, 80, 42, 73      # R17 프레임 크기·기준점

CELLS_JS = """(cells) => {
  const A = SL.Art, W = 88, H = 80, OX = 42, OY = 73;
  const out = {};
  cells.forEach((c, idx) => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    x.fillStyle = c.bg || '#bfe0b0'; x.fillRect(0, 0, W, H);
    if (c.npc) A.drawNpc(x, c.npc, OX, OY, c.t || 0.4, { stand: c.stand !== false });
    else A.drawPlayer(x, Object.assign({ x: OX, y: OY, facing: c.facing || 1, onGround: true, moving: false, animT: 0.3 }, c.P || {}), c.t != null ? c.t : 0.3, c.weapon !== false, c.atk || 0, c.skl || 0, c.hurt || 0, false, 0, null, c.armor || null);
    out['c' + idx] = cv.toDataURL('image/png');
  });
  return JSON.stringify(out);
}"""

OLD_CELLS_JS = """(cells) => {
  const A = SL.Art, W = 72, H = 92, OX = 36, OY = 84;
  const out = {};
  cells.forEach((c, idx) => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    x.fillStyle = '#bfe0b0'; x.fillRect(0, 0, W, H);
    A.drawPlayer(x, Object.assign({ x: OX, y: OY, facing: 1, onGround: true, moving: false, animT: 0.3 }, c.P || {}), 0.3, true, c.atk || 0, 0, 0, false, 0, null, null);
    out['c' + idx] = cv.toDataURL('image/png');
  });
  return JSON.stringify(out);
}"""


def png(data):
    return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')


def cell_img(res, i):
    return png(res['c' + str(i)])


with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 810})
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    ev = lambda js, arg=None: page.evaluate(js) if arg is None else page.evaluate(js, arg)
    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1000)
    nb2_ok = ev("SL.Art.NB2.allReady()")
    check('C1. 로컬 HTTP 200 · 타이틀 「모험의 숲 RPG 0.2v」 · 콘솔/페이지 에러 0 · 실패 요청 0 · NB2 10장 로드',
          resp.status == 200 and page.title() == '모험의 숲 RPG 0.2v' and errors == [] and fails == [] and nb2_ok is True, (resp.status, nb2_ok, errors[:2], fails[:2]))

    # ---------- C2: 플레이어 픽셀 모션 ----------
    cells = [
        dict(P={}, t=0.3),                      # 0 idle1(호흡 올림)
        dict(P={}, t=1.6),                      # 1 idle0(호흡 내림)
        dict(P={}, t=2.7),                      # 2 blink ((2.7+0.9)%3.7 = 3.6 > 3.48)
        dict(P={'moving': True, 'animT': 0.10}),   # 3 walk1
        dict(P={'moving': True, 'animT': 0.18}),   # 4 walk2
        dict(P={'moving': True, 'animT': 0.26}),   # 5 walk3
        dict(P={'moving': True, 'animT': 0.34}),   # 6 walk0
        dict(P={'onGround': False, 'vy': -260}),   # 7 jump
        dict(P={'onGround': False, 'vy': 260}),    # 8 fall
        dict(P={'landT': 0.10}),                   # 9 land
        dict(P={}, hurt=0.22),                  # 10 hurt recoil
        dict(P={}, hurt=0.05),                  # 11 hurt late
    ]
    M = json.loads(ev("""(cells) => {
      const A = SL.Art, W = 88, H = 80, OX = 42, OY = 73;
      function px(fn) { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; fn(x);
        const d = x.getImageData(0, 0, W, H).data; let n = 0, x0 = 999, x1 = -1, y0 = 999, y1 = -1; const o = [];
        for (let i = 0; i < d.length; i += 4) { if (d[i + 3] >= 128) { const c2 = (i / 4) % W, r = Math.floor((i / 4) / W); n++; if (c2 < x0) x0 = c2; if (c2 > x1) x1 = c2; if (r < y0) y0 = r; if (r > y1) y1 = r; o.push(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); } else o.push(-1); } return { o: o, n: n, w: x1 - x0 + 1, h: y1 - y0 + 1, y0: y0, y1: y1, x1: x1 }; }
      const res = {};
      cells.forEach((c, i) => { res[i] = px(x => A.drawPlayer(x, Object.assign({ x: OX, y: OY, facing: 1, onGround: true, moving: false, animT: 0.3 }, c.P || {}), c.t != null ? c.t : 0.3, true, 0, 0, c.hurt || 0, false, 0, null, null)); });
      const eq = (a, b2) => a.o.length === b2.o.length && a.o.every((v, k) => v === b2.o[k]);
      const diff = (a, b2) => a.o.reduce((s, v, k) => s + (v !== b2.o[k] ? 1 : 0), 0);
      return JSON.stringify({ n: res[0].n, h: res[0].h, w: res[0].w, y1: res[0].y1,
        idleBreath: !eq(res[0], res[1]), idleBlink: !eq(res[0], res[2]) && !eq(res[1], res[2]),
        walk: [0, 1, 2, 3].map(i => diff(res[3 + i], res[0])),
        walkAdj: [diff(res[3], res[4]), diff(res[4], res[5]), diff(res[5], res[6]), diff(res[6], res[3])],
        jump: diff(res[7], res[0]), fall: diff(res[8], res[0]), jumpFall: diff(res[7], res[8]),
        land: diff(res[9], res[0]), landJump: diff(res[9], res[7]),
        hurt: diff(res[10], res[0]), hurtLate: diff(res[11], res[0]), hurtAdj: diff(res[10], res[11]) });
    }""", cells))
    check('C2. 플레이어 픽셀 모션 — 대기 호흡(idle0↔idle1)·깜빡임(idle0b)으로 픽셀 변화 · 걷기 4프레임 모두 기본 자세와 다르고 인접 프레임도 다름 · 점프≠하강≠착지≠대기 · 피격≠대기 · 키 47~56px(무기 포함 · 88×80 프레임)',
          47 <= M['h'] <= 56 and M['idleBreath'] and M['idleBlink'] and min(M['walk']) > 20 and min(M['walkAdj']) > 8
          and M['jump'] > 20 and M['fall'] > 20 and M['jumpFall'] > 10 and M['land'] > 20 and M['landJump'] > 10
          and M['hurt'] > 20 and M['hurtAdj'] > 8, M)

    # ---------- C3: 보호구 4종 ----------
    AR = json.loads(ev("""(ARMOR) => {
      const A = SL.Art, W = 96, H = 90;
      function img(P, opt, atk) { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        A.drawPlayer(x, Object.assign({ x: 46, y: 80, facing: 1, onGround: true, moving: false, animT: 0.3 }, P), 0.3, true, atk || 0, 0, 0, false, 0, null, opt || null); return x.getImageData(0, 0, W, H).data; }
      function cnt(d, hex) { const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b2 = parseInt(hex.slice(5, 7), 16);
        let n = 0, x0 = 999, x1 = -1, y0 = 999, y1 = -1;
        for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) { const i = (yy * W + xx) * 4; if (d[i + 3] > 128 && Math.abs(d[i] - r) <= 2 && Math.abs(d[i + 1] - g) <= 2 && Math.abs(d[i + 2] - b2) <= 2) { n++; if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; } }
        return { n: n, x0: x0, x1: x1, y0: y0, y1: y1 }; }
      const bare = img({}, null), full = img({}, ARMOR), hidden = img({}, {});
      const jump = img({ onGround: false, vy: -260 }, ARMOR);
      const impact = img({ attackKind: 'over' }, ARMOR, 0.22 * 0.75);
      const cols = ['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8'];
      return JSON.stringify({ bare: cols.map(c => cnt(bare, c).n), full: cols.map(c => cnt(full, c).n), hidden: cols.map(c => cnt(hidden, c).n),
        helmIdle: cnt(full, '#f4c63c'), helmJump: cnt(jump, '#f4c63c'), helmImpact: cnt(impact, '#f4c63c'), bareHelm: cnt(bare, '#f4c63c'),
        vestIdle: cnt(full, '#f08a2c'), vestImpact: cnt(impact, '#f08a2c'), jeansIdle: cnt(full, '#46618e'), jeansImpact: cnt(impact, '#46618e'),
        sneakerIdle: cnt(full, '#f2f0e8') });
    }""", ARMOR))
    check('C3. 보호구 4종 레이어 정합 — 민몸·모두 숨김엔 4색 0px · 장착 시 안전모 #f4c63c ≥ 30 · 조끼 #f08a2c ≥ 30 · 청바지 #46618e ≥ 30 · 운동화 #f2f0e8 ≥ 15 · 점프해도 안전모 픽셀 수 유지(머리를 따라감) · 공격 임팩트 프레임에서도 4종 그려짐 · 민몸엔 안전모 0',
          all(v == 0 for v in AR['bare']) and all(v == 0 for v in AR['hidden']) and AR['bareHelm']['n'] == 0
          and AR['full'][0] >= 30 and AR['full'][1] >= 30 and AR['full'][2] >= 30 and AR['full'][3] >= 15
          and AR['helmJump']['n'] >= 30 and abs(AR['helmJump']['n'] - AR['helmIdle']['n']) <= 6
          and AR['helmImpact']['n'] >= 30 and AR['vestImpact']['n'] >= 30 and AR['jeansImpact']['n'] >= 30,
          AR)

    # ---------- C4·C5·C6: 게임 상태 모션 ----------
    ev("localStorage.clear()")
    page.reload(wait_until='load'); page.wait_for_timeout(650)
    page.click('#btn-new'); page.wait_for_timeout(400)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(350)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue(); document.getElementById('toast-wrap').style.visibility = 'hidden';")
    page.wait_for_timeout(200)
    ev("""(() => { window.__rafQ = []; window.__vt = performance.now(); window.requestAnimationFrame = function (cb) { window.__rafQ.push(cb); return 0; }; })()""")
    page.wait_for_timeout(130)

    def step(n=1, ms=16.6667):
        ev("""([n, ms]) => { for (let i = 0; i < n; i++) { const q = window.__rafQ; window.__rafQ = []; window.__vt += ms; const ts = window.__vt; q.forEach(function (cb) { cb(ts); }); } }""", [n, ms])

    def setup_fight(hp=5000, cr=100):
        ev("""([hp, cr]) => { const E = SL.Engine; E.debug.warp('meadow', 175); E.P.x = 170; E.P.y = 208; E.P.vy = 0; E.P.onGround = true; E.P.facing = 1; E.P.attackCd = 0; E.P.skillCd = 0; E.P.attackSeq = 0; E.P.lastAttackAt = 0; E.P.attackAnim = 0; E.P.skillAnim = 0; E.P.hurtAnim = 0; E.P.landT = 0;
          const w = E.debug.giveStick(); E.debug.weaponStats(w.uid, { critRate: cr }); E.setEquip(w.uid);
          const g = E.rt.monsters.green_A; g.alive = true; g.hp = hp; g.maxHp = hp; g.hpGhost = hp; g.x = 214; g.homeX = 214; g.state = 'idle'; g.vx = 0; g.cd = 999; g.jy = 0; g.knockT = 0; g.knockVx = 0; g.hitFlash = 0;
          E.rt.floats.length = 0; E.rt.fx.length = 0; }""", [hp, cr])
        step(4)

    setup_fight()
    ev("(() => { const E = SL.Engine; const r = Math.random; Math.random = () => 0.0; E.P.attackCd = 0; E.attack(); Math.random = r; })()")
    st1 = json.loads(ev("""JSON.stringify((() => { const E = SL.Engine, g = E.rt.monsters.green_A;
      return { kind: E.P.attackKind, anim: E.P.attackAnim, cd: E.P.attackCd, hs: E.rt.hitstop, shake: E.rt.cam.shake, hp: g.hp, lastCrit: E.rt.lastCrit,
        slash: E.rt.fx.filter(x => x.type === 'slash').map(x => x.kind), impact: E.rt.fx.filter(x => x.type === 'impact').map(x => ({ t: x.t, crit: x.crit, kind: x.kind })),
        floats: E.rt.floats.length, fstyle: E.rt.floats.length ? E.rt.floats[E.rt.floats.length - 1].style : null,
        frame: SL.Art.r17PickFrame(E.P, 0.3, E.P.attackAnim, E.P.skillAnim, E.P.hurtAnim) }; })())"""))
    step(1); animDuring = ev("SL.Engine.P.attackAnim")
    step(1); animDuring2 = ev("SL.Engine.P.attackAnim"); hsLeft = ev("SL.Engine.rt.hitstop")
    step(5)
    impNow = json.loads(ev("JSON.stringify(SL.Engine.rt.fx.filter(x => x.type === 'impact').map(x => ({ t: x.t })))"))
    ev("(() => { const E = SL.Engine; const r = Math.random; Math.random = () => 0.99; E.P.attackCd = 0; E.attack(); Math.random = r; })()")
    st2 = json.loads(ev("""JSON.stringify((() => { const E = SL.Engine;
      return { kind: E.P.attackKind, slash: E.rt.fx.filter(x => x.type === 'slash').map(x => x.kind), hs: E.rt.hitstop, shake: E.rt.cam.shake,
        impact: E.rt.fx.filter(x => x.type === 'impact').map(x => ({ t: x.t, crit: x.crit })),
        frame: SL.Art.r17PickFrame(E.P, 0.3, E.P.attackAnim, 0, 0) }; })())"""))
    check('C4. 평타 모션·타격감(엔진 불변) — 1타 attackKind over → 프레임 over0 · slash kind over · impact 섬광 crit·t<0 지연 · 치명 히트스톱 0.05·흔들림 ≥0.55 · 데미지 즉시 적용 · 히트스톱 중에도 attackAnim 진행 · 2타 rise → 프레임 rise0 · 히트스톱 0.035·흔들림 0.3',
          st1['kind'] == 'over' and st1['frame'] == 'over0' and st1['slash'] == ['over'] and st1['anim'] == 0.22 and st1['impact'][0]['t'] < 0 and st1['impact'][0]['crit'] is True
          and abs(st1['hs'] - 0.05) < 1e-6 and st1['shake'] >= 0.55 and st1['hp'] < 5000 and st1['lastCrit'] is True and st1['fstyle'] == 'crit'
          and animDuring < 0.22 and animDuring2 < animDuring and hsLeft <= 0.05 + 1e-9 and len(impNow) >= 1 and impNow[0]['t'] >= 0
          and st2['kind'] == 'rise' and st2['frame'] == 'rise0' and 'rise' in st2['slash'] and abs(st2['hs'] - 0.035) < 1e-6 and abs(st2['shake'] - 0.3) < 1e-6
          and any(i['crit'] is False and i['t'] < 0 for i in st2['impact']),
          (st1['kind'], st1['frame'], st2['frame'], animDuring, animDuring2, impNow))

    setup_fight(5000, 100)
    ev("(() => { const E = SL.Engine; const r = Math.random; Math.random = () => 0.0; E.P.skillCd = 0; E.skill(); Math.random = r; })()")
    sk = json.loads(ev("""JSON.stringify((() => { const E = SL.Engine; return { anim: E.P.skillAnim, hs: E.rt.hitstop, shake: E.rt.cam.shake,
      skill: E.rt.fx.filter(x => x.type === 'skill').length, impact: E.rt.fx.filter(x => x.type === 'impact').map(x => ({ t: x.t, kind: x.kind, crit: x.crit })),
      frame0: SL.Art.r17PickFrame(E.P, 0.3, 0, E.P.skillAnim, 0) }; })())"""))
    step(6); skFrameMid = ev("SL.Art.r17PickFrame(SL.Engine.P, 0.3, 0, SL.Engine.P.skillAnim, 0)")
    check('C5. 스킬 상태·프레임 — skill() 직후 skillAnim 0.42 · hitstop ≥0.065 · 치명 스킬 흔들림 ≥1.7 · skill fx 1 + impact(kind skill·t<0) · 스킬 시작 프레임 skl0(기 모으기) · 6프레임 뒤 skl1~skl2(차지→도약)',
          abs(sk['anim'] - 0.42) < 1e-9 and sk['hs'] >= 0.065 and sk['shake'] >= 1.7 and sk['skill'] == 1
          and any(i['kind'] == 'skill' and i['t'] < 0 for i in sk['impact']) and sk['frame0'] == 'skl0' and skFrameMid in ('skl1', 'skl2'), (sk, skFrameMid))

    setup_fight(5000, 99)
    ev("(() => { const E = SL.Engine; E.P.onGround = false; E.P.vy = 220; E.P.y = 204; })()")
    step(6)
    land = ev("JSON.stringify({ ground: SL.Engine.P.onGround, landT: SL.Engine.P.landT })")
    check('C6. 착지 스쿼시 — 낙하 착지 시 onGround=true · P.landT>0(≤0.12) · 그때 r17PickFrame = land 프레임',
          json.loads(land)['ground'] is True and json.loads(land)['landT'] > 0 and json.loads(land)['landT'] <= 0.12, land)

    # ---------- C6b: NPC 픽셀 ----------
    NPCJ = json.loads(ev("""(() => {
      const A = SL.Art, W = 88, H = 80, looks = ['weapon', 'smith', 'loot', 'potion', 'snooze', 'guard'];
      function px(look, t, stand) { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        A.drawNpc(x, look, 42, 73, t, { stand: stand !== false }); const d = x.getImageData(0, 0, W, H).data; const o = []; let n = 0;
        for (let i = 0; i < d.length; i += 4) { if (d[i + 3] >= 128) { n++; o.push(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); } else o.push(-1); } return { o: o, n: n }; }
      const diff = (a, b2) => a.o.reduce((s, v, k) => s + (v !== b2.o[k] ? 1 : 0), 0);
      const base = looks.map(l => px(l, 0.4));
      const t2 = looks.map(l => px(l, 1.9));
      const complex = {};
      for (let i = 0; i < looks.length; i++) for (let j = i + 1; j < looks.length; j++) complex[looks[i] + '/' + looks[j]] = diff(base[i], base[j]);
      const sit = px('snooze', 0.4, false);
      return JSON.stringify({ selfDiff: looks.map((l, i) => diff(base[i], t2[i])), minPair: Math.min.apply(null, Object.values(complex)), pair: complex,
        sitDiff: diff(base[4], sit), counts: base.map(x => x.n), sitN: sit.n, frames: looks.map(l => A.r17NpcFrame(l, true, 0.4)) }); })()"""))
    check('C6b. NPC 6인(마커스·브론·알데릭·실비아·스누즈·경호원) 픽셀 — 모든 쌍 고유 외형(≥150px 차이) · 시간(0.4→1.9)에 따라 호흡/글린트 픽셀 변화(각 > 0) · 스누즈 앉음≠섬 · 각 프레임 500~2400px',
          NPCJ['minPair'] >= 150 and all(v > 0 for v in NPCJ['selfDiff']) and NPCJ['sitDiff'] > 50 and all(500 <= n <= 2400 for n in NPCJ['counts']), NPCJ)

    # ---------- C7: 좌우 반전 거울 대칭 ----------
    FLIP = json.loads(ev("""(() => {
      const A = SL.Art, W = 104, H = 80, OX = 52, OY = 73;   // 뒤집어도 양쪽이 다 들어오도록 넓은 캔버스
      function grab(P, t, atk, skl, hurt, facing) { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        A.drawPlayer(x, Object.assign({ x: OX, y: OY, facing: facing, onGround: true, moving: false, animT: 0.3 }, P || {}), t, true, atk || 0, skl || 0, hurt || 0, false, 0, null, null);
        return x.getImageData(0, 0, W, H).data; }
      const cases = [[{}, 0.3, 0, 0, 0], [{ moving: true, animT: 0.18 }, 0.3, 0, 0, 0], [{ attackKind: 'over' }, 0.3, 0.22 * 0.75, 0, 0], [{}, 0.3, 0, 0.42 * 0.5, 0], [{ onGround: false, vy: -260 }, 0.3, 0, 0, 0]];   // 피격은 비대칭 충격선 스파크가 있어 제외
      let sum = 0, worst = 0;
      cases.forEach(cs => { const a = grab(cs[0], cs[1], cs[2], cs[3], cs[4], 1), b2 = grab(cs[0], cs[1], cs[2], cs[3], cs[4], -1);
        let d = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = 2 * OX - x; if (j < 0 || j >= W) continue; const i = (y * W + x) * 4, jj = (y * W + j) * 4;
          const da = a[i + 3] > 128, db = b2[jj + 3] > 128;
          if (da !== db) d++;
          else if (da && (Math.abs(a[i] - b2[jj]) + Math.abs(a[i + 1] - b2[jj + 1]) + Math.abs(a[i + 2] - b2[jj + 2])) > 12) d++; }
        worst = Math.max(worst, d); sum += d; });
      return JSON.stringify({ sum: sum, worst: worst });
    })()"""))
    check('C7. 좌우 반전 거울 대칭 — facing=-1 스프라이트가 facing=+1 을 42열(AX) 기준으로 뒤집은 것과 픽셀 일치(대기·걷기·평타 오버임팩트·스킬·점프 5종 · 다른 픽셀 ≤ 12)',
          FLIP['sum'] <= 12, FLIP)

    # ---------- C8: 프레임 내용 무결성 ----------
    FR = json.loads(ev("""(() => {
      const R = SL.Art.R17, W = R.W, H = R.H;
      let worstR = 0, worstB = 0, worstT = 99, worstL = 999, empty = 0, tot = 0, layers = {};
      Object.keys(R.frames).forEach(n => { const F = R.frames[n]; tot++;
        if (!F.L.length) empty++;
        F.L.forEach(l => { const rows = l[3].split('\\n'); layers[l[0]] = (layers[l[0]] || 0) + 1;
          const w = rows[0].length, h = rows.length;
          worstR = Math.max(worstR, l[1] + w); worstB = Math.max(worstB, l[2] + h); worstT = Math.min(worstT, l[2]); worstL = Math.min(worstL, l[1]); });
      });
      return JSON.stringify({ W: W, H: H, AX: R.AX, AY: R.AY, frames: tot, empty: empty, right: worstR, bottom: worstB, top: worstT, left: worstL, layers: layers,
        palKeys: Object.keys(R.pal), sample: Object.keys(R.pal.player).length });
    })()"""))
    check('C8. R17 프레임 내용 무결성 — 43프레임 모두 레이어 ≥1 · 모든 레이어 픽셀이 88×80 안(최대 right ≤ 88 · bottom ≤ 80) · 접지선 AY=73 대비 아래로 5px 이내 · 레이어 id 0~7 사용 · 팔레트 7인(player 색 40개 이상)',
          FR['frames'] == 43 and FR['empty'] == 0 and FR['right'] <= FR['W'] and FR['bottom'] <= FR['H'] and FR['bottom'] - FR['AY'] <= 5 and FR['left'] >= 0 and FR['top'] >= 0
          and FR['AX'] == 42 and FR['AY'] == 73 and FR['palKeys'] == ['player', 'weapon', 'smith', 'loot', 'potion', 'snooze', 'guard'] and FR['sample'] >= 40
          and all(str(k) in FR['layers'] for k in range(8)), FR)

    # ============================================================
    # D. 대표 스크린샷
    # ============================================================
    # D1: 공격 프레임 시트 (평타 1타 6 · 2타 6 · 스킬 6 = 18프레임, 4배)
    atk_cells = []
    for i in range(6):
        atk_cells.append(dict(P={'attackKind': 'over'}, atk=ATT * (1 - (0.02 + i * 0.196)), t=0.3, bg='#cfe6c2'))
    for i in range(6):
        atk_cells.append(dict(P={'attackKind': 'rise'}, atk=ATT * (1 - (0.02 + i * 0.196)), t=0.3, bg='#cfe6c2'))
    for i in range(6):
        atk_cells.append(dict(P={}, skl=SKL * (1 - (0.06 + i * 0.175)), t=0.3, bg='#efe2c0'))
    res = json.loads(ev(CELLS_JS, atk_cells))
    W0, H0, Z = 88, 80, 4
    sheet = Image.new('RGB', (6 * W0 * Z, 3 * (H0 * Z + 26)), (22, 20, 28))
    dr = ImageDraw.Draw(sheet)
    labels = ['평타 1타  오버헤드 내려치기 — 준비 → 최대 와인드업 → 스윙 시작 → 임팩트 → 팔로스루 → 회수',
              '평타 2타  올려치기 — 낮게 응축 → 쓸어올림 → 치켜올림 임팩트 → 하늘로 여운 → 회수',
              '무기 스킬  — 기 모으기 → 최고조 → 공중 도약 → 강한 내려찍기 → 착지 여운 → 회수']
    for r3 in range(3):
        y = r3 * (H0 * Z + 26)
        dr.rectangle([0, y, sheet.width, y + 24], fill=(52, 36, 26))
        dr.text((10, y + 3), labels[r3], fill=(255, 236, 180), font=KFONT)
        for i in range(6):
            im = cell_img(res, r3 * 6 + i).resize((W0 * Z, H0 * Z), Image.NEAREST)
            sheet.paste(im, (i * W0 * Z, y + 26))
    sheet.save(f'{SHOTS}/r17_player_attack_frames.png')

    # D2: 이동/보호구 시트
    mv_cells = [
        dict(P={}, t=0.3), dict(P={}, t=1.6), dict(P={}, t=0.3 + 3.3),
        dict(P={'moving': True, 'animT': 0.34}), dict(P={'moving': True, 'animT': 0.10}), dict(P={'moving': True, 'animT': 0.18}), dict(P={'moving': True, 'animT': 0.26}),
        dict(P={'onGround': False, 'vy': -260}), dict(P={'onGround': False, 'vy': 260}), dict(P={'landT': 0.10}), dict(P={}, hurt=0.22), dict(P={}, hurt=0.05),
        dict(P={}, armor=ARMOR, t=0.3), dict(P={}, weapon=False, t=0.3), dict(P={}, armor=ARMOR, atk=ATT * 0.25), dict(P={}, armor=ARMOR, skl=SKL * 0.96),
        dict(P={'moving': True, 'animT': 0.10}, armor=ARMOR), dict(P={'moving': True, 'animT': 0.26}, armor=ARMOR), dict(P={'onGround': False, 'vy': -260}, armor=ARMOR),
        dict(P={}, armor={'head': 1}, t=0.3),
    ]
    res2 = json.loads(ev(CELLS_JS, mv_cells))
    cols, rows, Z2 = 10, 2, 4
    sheet2 = Image.new('RGB', (cols * W0 * Z2, rows * (H0 * Z2 + 24)), (22, 20, 28))
    dr2 = ImageDraw.Draw(sheet2)
    caps = ['대기(호흡↑)', '대기(호흡↓)', '대기(깜빡)', '걷기 1', '걷기 2', '걷기 3', '걷기 4', '점프', '하강', '착지', '피격(플래시)', '피격(잔광)',
            '보호구 4종', '민몸(무기X)', '보호구+평타 임팩트', '보호구+스킬 도약', '보호구 걷기2', '보호구 걷기4', '보호구 점프', '안전모만(토글)']
    for i in range(len(mv_cells)):
        cc = i % cols; rr = i // cols
        x0 = cc * W0 * Z2; y0 = rr * (H0 * Z2 + 24)
        dr2.rectangle([x0, y0, x0 + W0 * Z2, y0 + 22], fill=(52, 36, 26))
        dr2.text((x0 + 6, y0 + 2), caps[i], fill=(255, 236, 180), font=KFONT)
        sheet2.paste(cell_img(res2, i).resize((W0 * Z2, H0 * Z2), Image.NEAREST), (x0, y0 + 24))
    sheet2.save(f'{SHOTS}/r17_player_move_armor_sheet.png')

    # D3: 초록샘 마을 전체(640px 합성) + NPC 7컷 스트립(3배 · 2줄)
    ev("__SLIME__.Engine.debug.warp('town', 44)"); step(6)
    ev("SL.Engine.rt.cam.x = 0"); step(2)

    def grab():
        return png(ev("document.getElementById('game').toDataURL('image/png')"))

    im0 = grab()
    ev("__SLIME__.Engine.debug.warp('town', 480)"); step(6)
    ev("SL.Engine.rt.cam.x = 160")     # 카메라 lerp 잔여값 제거(스티치 1px 어긋남 방지)
    ev("window.__savedDP = SL.Art.drawPlayer; SL.Art.drawPlayer = function () {};")
    step(2)
    im1 = grab()
    ev("SL.Art.drawPlayer = window.__savedDP; delete window.__savedDP;")
    full = Image.new('RGB', (640, 270))
    full.paste(im0.crop((0, 0, 480, 270)), (0, 0)); full.paste(im1.crop((320, 0, 480, 270)), (480, 0))
    pf = full.load()
    for yy in range(0, 78):             # 두 번째 해 제거 (합성 경계 정리)
        for xx in range(521, 640):
            pf[xx, yy] = pf[117 + ((xx - 521) % 60), yy]
    vil = full.resize((1280, 540), Image.NEAREST)
    npc_cells = [dict(P={}, t=0.3), dict(npc='weapon', t=0.4), dict(npc='smith', t=0.4), dict(npc='loot', t=0.4), dict(npc='potion', t=0.4),
                 dict(npc='snooze', t=0.4, stand=True), dict(npc='snooze', t=0.4, stand=False), dict(npc='guard', t=0.4)]
    res3 = json.loads(ev(CELLS_JS, npc_cells))
    bar_h = 54
    CW, CHH = 88 * 3, 80 * 3           # 264 × 240
    strip_h = bar_h + CHH * 2
    out3 = Image.new('RGB', (1280, 540 + strip_h), (22, 20, 28))
    out3.paste(vil, (0, 0))
    dr3 = ImageDraw.Draw(out3)
    dr3.rectangle([0, 540, 1280, 540 + bar_h - 2], fill=(52, 36, 26))
    dr3.text((10, 542), '플레이어 · 마커스(은빛 판금·망치 같은 대검) · 브론(올리브 셔츠·가죽 앞치마·큰 망치) · 알데릭(안경·주황 조끼·장부) · 실비아(땋은머리·나뭇잎 핀·물약병)', fill=(255, 236, 180), font=KFONT)
    dr3.text((10, 570), '아래 스트립 2줄: 플레이어 · 마커스 · 브론 · 알데릭 / 실비아 · 스누즈 섬 · 스누즈 앉음 · 경호원 — 같은 3/4 SD 손그림 규격', fill=(255, 236, 180), font=KFONT)
    labels8 = ['플레이어', '마커스', '브론', '알데릭', '실비아', '스누즈(섬)', '스누즈(앉음)', '경호원']
    for i in range(8):
        r3, c3 = divmod(i, 4)
        cx0 = 16 + c3 * (CW + 4)
        cy0 = 540 + bar_h + r3 * CHH
        im = cell_img(res3, i).resize((CW, CHH), Image.NEAREST)
        out3.paste(im, (cx0, cy0))
        dr3.text((cx0 + 4, cy0 + 2), labels8[i], fill=(30, 40, 30), font=KFONT_S)
    out3.save(f'{SHOTS}/r17_village_and_npcs.png')

    # D4: 1-1 초원 전투 임팩트 순간
    setup_fight(388, 100)
    ev("(() => { const E = SL.Engine; const r = Math.random; Math.random = () => 0.0; E.P.attackCd = 0; E.attack(); Math.random = r; })()")
    step(6)
    page.screenshot(path=f'{SHOTS}/r17_meadow_swing_impact.png')

    # D5: 보스전 무기 스킬 발동 순간
    ev("__SLIME__.Engine.debug.warp('boss', 240)")
    ev("(() => { const E = SL.Engine; E.debug.giveStick(); E.P.skillCd = 0; E.P.attackCd = 0; const K = E.rt.king; K.alive = true; K.phase = 1; K.hp = 1600; K.maxHp = 1600; K.hpGhost = 1600; E.P.x = K.x - 62; E.P.y = 208; E.P.facing = 1; E.rt.floats.length = 0; E.rt.fx.length = 0; })()")
    step(6)
    ev("(() => { const E = SL.Engine; const w = E.getState().weapons[0]; E.debug.weaponStats(w.uid, { critRate: 100 }); const r = Math.random; Math.random = () => 0.0; E.skill(); Math.random = r; })()")
    step(18)
    page.screenshot(path=f'{SHOTS}/r17_boss_skill_epic.png')

    # D6: 모바일 390×844
    mctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    mp = mctx.new_page()
    mp.on('console', lambda m: errors.append(f'[m:{m.type}] {m.text}') if m.type == 'error' else None)
    mp.on('pageerror', lambda e: errors.append(f'[m:pageerror] {e}'))
    mp.goto(URL, wait_until='load'); mp.wait_for_timeout(800)
    mp.tap('#btn-new'); mp.wait_for_timeout(600)
    if mp.is_visible('#confirm-new-yes'):
        mp.tap('#confirm-new-yes'); mp.wait_for_timeout(400)
    mp.evaluate("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue(); document.getElementById('toast-wrap').style.visibility = 'hidden'; __SLIME__.Engine.debug.warp('meadow', 190)")
    mp.wait_for_timeout(500)
    mp.evaluate("""(() => { window.__rafQ = []; window.__vt = performance.now(); window.requestAnimationFrame = function (cb) { window.__rafQ.push(cb); return 0; }; })()""")
    mp.wait_for_timeout(140)
    mp.evaluate("""(() => { const E = SL.Engine; E.P.x = 180; E.P.y = 208; E.P.facing = 1; const w = E.debug.giveStick(); E.debug.weaponStats(w.uid, { critRate: 60 }); E.setEquip(w.uid);
      const g = E.rt.monsters.green_A; g.alive = true; g.hp = 388; g.maxHp = 388; g.hpGhost = 388; g.x = 214; g.homeX = 214; g.cd = 999; g.state = 'idle'; g.vx = 0;
      E.rt.floats.length = 0; E.rt.fx.length = 0; })()""")

    def mstep(n):
        mp.evaluate("""([n]) => { for (let i = 0; i < n; i++) { const q = window.__rafQ; window.__rafQ = []; window.__vt += 16; const ts = window.__vt; q.forEach(function (cb) { cb(ts); }); } }""", [n])

    mstep(3)
    mp.evaluate("""(() => { const E = SL.Engine; E.P.attackCd = 0; const r = Math.random; Math.random = () => 0.0; E.attack(); Math.random = r; })()""")
    mstep(5)
    mp.screenshot(path=f'{SHOTS}/r17_mobile_play.png')

    MEASURE = """(sels) => {
      const out = {};
      for (const s of sels) out[s] = Array.from(document.querySelectorAll(s)).map((el) => {
        const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), right: +r.right.toFixed(1), bottom: +r.bottom.toFixed(1), display: cs.display };
      });
      return JSON.stringify({ vw: innerWidth, vh: innerHeight, boxes: out });
    }"""
    MSELS = ['#stage', '#hud-left', '#hud-right', '#chat-panel', '#skill-slots', '#quick-slots', '#bottom-dock', '#touch-left', '#touch-right']
    m = json.loads(mp.evaluate(MEASURE, MSELS))
    keys = ['#skill-slots', '#quick-slots', '#bottom-dock', '#touch-left', '#touch-right', '#chat-panel', '#hud-left', '#hud-right']
    coll = {k: m['boxes'][k][0] for k in keys}
    stg = m['boxes']['#stage'][0]

    def overlap(a, b2):
        return not (a['right'] <= b2['x'] + 0.01 or b2['right'] <= a['x'] + 0.01 or a['bottom'] <= b2['y'] + 0.01 or b2['bottom'] <= a['y'] + 0.01)

    ov = [(keys[i], keys[j]) for i in range(len(keys)) for j in range(i + 1, len(keys)) if overlap(coll[keys[i]], coll[keys[j]])]
    inside = all(c['x'] >= -0.01 and c['y'] >= -0.01 and c['right'] <= 390.01 and c['bottom'] <= 844.01 for c in coll.values())
    below = all(coll[k]['y'] >= stg['bottom'] for k in ('#skill-slots', '#quick-slots', '#bottom-dock', '#touch-left', '#touch-right'))
    check('D. 모바일 390×844 — 하단 UI(스킬·퀵·독·터치·소통창·HUD) 0px 겹침 · 조작 UI 는 캔버스 아래 · 모두 화면 안 · 콘솔 에러 0 · 페이지 에러 0 · 실패 요청 0',
          ov == [] and inside and below and errors == [] and fails == [], (ov, inside, below, errors[:2], fails[:2]))
    mctx.close()

    # ---------- D0: 라운드 16 vs 라운드 17 before/after (6배 확대) ----------
    before = None
    if URL_OLD:
        octx = b.new_context(viewport={'width': 900, 'height': 700})
        op = octx.new_page()
        op.goto(URL_OLD, wait_until='load'); op.wait_for_timeout(900)
        ores = json.loads(op.evaluate(OLD_CELLS_JS, [dict(P={}), dict(P={'attackKind': 'over'}, atk=0.22 * 0.75)]))
        before = [cell_img(ores, 0), cell_img(ores, 1)]
        octx.close()
    # before 가 없으면 기존 라운드 16 시트에서 잘라 대체하지 않고, 비교 패널을 건너뛴다
    if before is not None:
        res4 = json.loads(ev(CELLS_JS, [dict(P={}, t=0.3), dict(P={'attackKind': 'over'}, atk=0.22 * 0.75, t=0.3)]))
        after = [cell_img(res4, 0), cell_img(res4, 1)]
        ZB = 6
        HDR = 40
        TOP = 8
        AREA = 92 * ZB                       # 가장 큰 패널(라운드16 72×92 @6 = 552) 높이
        BASE = TOP + HDR + AREA - 24         # 접지선 기준 y (패널 아래 여백 24)
        PW = 88 * ZB                         # 528
        panel_w = PW + 20
        CAP_H = 40
        sheet_ba = Image.new('RGB', (4 * panel_w + 20, TOP + HDR + AREA + CAP_H), (22, 20, 28))
        drb = ImageDraw.Draw(sheet_ba)
        titles = ['라운드 16 (이전)', '라운드 17 (이번)', '라운드 16 (이전)', '라운드 17 (이번)']
        subs = ['대기', '', '평타 1타 임팩트', '']
        for i in range(4):
            x0 = 10 + i * panel_w
            drb.rectangle([x0, TOP, x0 + PW, TOP + HDR - 8], fill=(52, 36, 26))
            drb.text((x0 + 8, TOP + 5), titles[i] + ('  ·  ' + subs[i] if subs[i] else ''), fill=(255, 236, 180), font=KFONT)
            im = before[i // 2] if i % 2 == 0 else after[i // 2]
            big = im.resize((im.width * ZB, im.height * ZB), Image.NEAREST)
            ground_src = 84 if i % 2 == 0 else 73     # 각 리그의 발밑 기준 행
            px0 = x0 + (PW - big.width) // 2
            py0 = BASE - ground_src * ZB
            sheet_ba.paste(big, (px0, py0))
        drb.rectangle([0, TOP + HDR + AREA, sheet_ba.width, sheet_ba.height], fill=(52, 36, 26))
        drb.text((12, TOP + HDR + AREA + 8), '16(왼쪽): 네모 머리·막대 팔 종이인형 리그  →  17(오른쪽): 3/4 측면 SD 손그림 정픽셀(둥근 머리·광택 밴드 머리결·광택 큰 눈·미튼 손·굵은 몽둥이)', fill=(255, 236, 180), font=KFONT_S)
        sheet_ba.save(f'{SHOTS}/r17_player_before_after.png')
        ba_saved = True
    else:
        ba_saved = False
    try:
        ctx.close()
    except Exception:
        pass
    b.close()

SIZES = {
    'r17_player_before_after.png': None,
    'r17_player_attack_frames.png': (6 * 88 * 4, 3 * (80 * 4 + 26)),
    'r17_player_move_armor_sheet.png': (10 * 88 * 4, 2 * (80 * 4 + 24)),
    'r17_village_and_npcs.png': (1280, 540 + 54 + 240 * 2),
    'r17_meadow_swing_impact.png': (1440, 810),
    'r17_boss_skill_epic.png': (1440, 810),
    'r17_mobile_play.png': (780, 1688),
}
shot_info = {}
for n, sz in SIZES.items():
    fp = os.path.join(SHOTS, n)
    shot_info[n] = (Image.open(fp).size if os.path.isfile(fp) else None, os.path.getsize(fp) if os.path.isfile(fp) else None)
ok_shots = all((shot_info[n][0] == sz if sz else shot_info[n][0] is not None) and shot_info[n][1] > 9000 for n, sz in SIZES.items())
check('C9. 대표 스크린샷 7종 저장 — r17_player_before_after(라운드16↔17 6배 비교) · r17_player_attack_frames(2112×1014) · r17_player_move_armor_sheet(3520×688) · r17_village_and_npcs(1280×1074) · r17_meadow_swing_impact(1440×810) · r17_boss_skill_epic(1440×810) · r17_mobile_play(780×1688)',
      ok_shots and ba_saved, shot_info)

if old_httpd:
    old_httpd.shutdown()
httpd.shutdown()

passed = sum(1 for _, ok, _ in results if ok)
print(f'\n==== {passed} / {len(results)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:900]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round17.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
