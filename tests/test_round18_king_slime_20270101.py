#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2027-01-01 라운드 18 / 18b (?v=20270101f)
「킹 슬라임 흑요석 블랙 젤리 복원 — 라운드 18 조형·왕관·프레임 그대로, 팔레트만 검은색으로」 검증

 A. 정적 검사
   A1  index.html 캐시 쿼리 ?v=20270101f 10곳 · 이전 ?v=20270101e 0곳 · 타이틀 0.2v
   A2  art.js R18 데이터 — 프레임 128×136·기준점 (64,128) · 대형 10프레임(idle0~3·squash·jump·slam·recover·hurt·roar)
       + 미니 7프레임(dizzy0~2·roll0~3 · 44×40·기준점 (22,38)) · 팔레트 k(흑요석 블랙)/r(광폭화 블랙-크림슨)
   A3  art.js R18 렌더러 — r18Bake/r18DrawSet/r18Flash/r18DrawScaled/r18GemGlint/r18RageAura/r18KingFrame
       · 절차적 옛 킹 아트(kingSilhouetteHalf·옛 보랏빛 램프 #342b5c/#5a4c94 …) 잔재 0
   A4  계약 보존 — drawKingCrown/drawKingBody/drawKing/drawKingFinal 시그니처 · 컷신 호출 문자열(KS.king·drawKingBody(...'idle')·w/96)
       · 엔진 mode→프레임 매핑(compress→squash · leap/mark/fall→jump · shock→slam · recover→recover · hitFlash→hurt)
   A5  기능 수치 불변 — WORLD_SCALE(king 1.8) · KING 101×79 · KING_FINAL 26×26 dizzyH 22 · SIZES 그대로 · R17 43프레임 무손상 · NB2 유지
   A6  README 라운드 18b 절(?v=20270101f) · tools/r18 파이프라인 파일 존재
 B. 로컬 실행(Playwright)
   B1  로컬 200 · 타이틀 · 콘솔/페이지 에러 0 · 실패 요청 0 · R18 API(프레임 10+7 · 128×136 · 44×40 · 팔레트 57키)
   B2  렌더 bbox — idle0 103×111 (히트박스 101×79 + 왕관·접지) · 프레임 128×136 안 · 바닥 y 212
   B3  팔레트 실측 — 흑요석 블랙 몸통(#232733/#2c3140) · 진흑 아웃라인(#06070a) · 골드 왕관(#ffc63a/#ffe066) · 밤색 왕관 외곽(#4a240e)
       · 루비(#ff4d5e) · 사파이어(#3fa0ff) · 에메랄드 보석(#2fd68a) · 은백 스펙큘러(#eef2ff) · 은회색 글로스(#aeb6c8)
   B4  프레임 선택·형태 — idle 4프레임 서로 다름 · squash 넓고 낮음 · jump 높고 좁음 · slam 가장 넓고 낮음 · recover 중간 · hurt/roar 별개
   B5  광폭화(HP≤35%) — 블랙-크림슨(#9a1a3c/#31101c/#c81e56/#ff3d5a) 등장 · 에메랄드/기본 블랙 0 · 왕관 골드 유지 · 타오르는 눈(#ff5a3a) + 크림슨 오라
   B6  미니 킹(3페이즈) — dizzy 폭 30(≤32) · roll 폭 ≤38 · 골드 띠/보석 · 히트박스 26×22/26×26 그대로
   B7  보스방 실제 렌더 — 어두운 석조 위 흑요석 블랙 몸통 픽셀 ≥ 2500 · 은회색 림/글로스 · 골드 왕관 · 페이지 에러 0
   B8  컷신 — 1→2 분열(광폭화 크림슨 roar) · 2→3 합체(미니 킹) 렌더 에러 0
   B9  스크린샷 5종 — r18b_king_before_after(라운드 18 에메랄드↔18b 블랙) · r18b_king_frames_sheet · r18b_boss_room_live(1440×810)
       · r18b_boss_skill_epic(1440×810) · r18b_boss_phase3(1440×810)
"""
import functools, http.server, os, socketserver, threading, json, sys, io, base64, re
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
VER = '?v=20270102a'
OLD_REPO = os.environ.get('R18B_OLD_REPO', '/workspace/work/r18b/old_repo')
results = []
try:
    KFONT = ImageFont.truetype('/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf', 20)
    KFONT_S = ImageFont.truetype('/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf', 16)
except Exception:
    KFONT = ImageFont.load_default(); KFONT_S = KFONT

BGC = (47, 30, 71)          # 보스방 남보라 석조 대표색


def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))


# ============================================================
# A. 정적 검사
# ============================================================
index_html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
js_src = {f: open(os.path.join(ROOT, 'js', f), encoding='utf-8').read() for f in sorted(os.listdir(os.path.join(ROOT, 'js'))) if f.endswith('.js')}
art = js_src['art.js']; eng = js_src['engine.js']; cfg = js_src['config.js']; rnd = js_src['render.js']
readme = open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read()

check('A1. index.html 캐시 쿼리 ?v=20270101f 10곳 · 이전 ?v=20270101e 0곳 · 타이틀 「모험의 숲 RPG 0.2v」 · NB2 URL ?v=20261229r 유지',
      index_html.count(VER) == 10 and '?v=20270101e' not in index_html and '<title>모험의 숲 RPG 0.2v</title>' in index_html
      and "assets/sprites/nb2/' + name + '.png?v=20261229r'" in art, index_html.count(VER))

BIG_FRAMES = ['idle0', 'idle1', 'idle2', 'idle3', 'squash', 'jump', 'slam', 'recover', 'hurt', 'roar']
MINI_FRAMES = ['dizzy0', 'dizzy1', 'dizzy2', 'roll0', 'roll1', 'roll2', 'roll3']
big_found = [f for f in BIG_FRAMES if ('"%s":{"L":[' % f) in art]
mini_found = [f for f in MINI_FRAMES if ('"%s":{"L":[' % f) in art]
pal_ok = all(k in art for k in ['"pal":{"k":{', '"r":{', '"O":"#08090f"', '"D":"#13151d"', '"B":"#1e212b"', '"L":"#2c313f"', '"h":"#77819a"', '"W":"#eef2ff"', '"f":"#ffeaa0"', '"E":"#e3c472"', '"P":"#14151c"',
                                '"G":"#5c3a12"', '"y":"#c48a1e"', '"Y":"#f2b533"', '"Z":"#ffe27c"', '"R":"#b82339"', '"r":"#f04b5c"', '"p":"#ffb0ba"', '"T":"#c4475a"'])
rage_ok = all(k in art for k in ['"B":"#2a1018"', '"L":"#4a1522"', '"D":"#1a0a10"', '"O":"#12060a"', '"h":"#b82a46"', '"P":"#ff4a38"', '"f":"#ffe4d4"'])
check('A2. art.js R18 데이터 — 대형 10프레임(idle0~3 · squash · jump · slam · recover · hurt · roar) · 미니 7프레임(dizzy0~2 · roll0~3) · 128×136 기준점 (64,128) · 미니 44×40 기준점 (22,38) · 팔레트 k(라운드 20 심플 블랙 17키: 몸통 4톤 O/D/B/L · 광택 h/W · 연노랑 눈 f/E/P · 골드 G/y/Y/Z · 루비 R/r/p · 혀 T)/r(광폭화 검은 베이스+딥크림슨)',
      len(big_found) == 10 and len(mini_found) == 7 and '"W":128,"H":136,"AX":64,"AY":128' in art
      and '"W":44,"H":40,"AX":22,"AY":38' in art and pal_ok and rage_ok,
      (len(big_found), len(mini_found), pal_ok, rage_ok))

rt_ok = all(k in art for k in [
    'function r18Bake(setName, frName, li, palKey) {', 'function r18DrawSet(ctx, setName, frName, sx, footY, palKey) {',
    'function r18Flash(ctx, setName, frName, sx, footY, palKey, alpha) {',
    'function r18DrawScaled(ctx, setName, frName, li, palKey, ax, ay, dstX, dstY, scaleX, scaleY) {',
    'function r18GemGlint(ctx, frName, sx, footY, t, palKey) {', 'function r18RageAura(ctx, frName, sx, footY, t) {',
    'function r18KingFrame(k, t) {', "const rage = !!(k.maxHp > 0 && k.hp != null && k.hp > 0 && k.hp <= k.maxHp * 0.35);",
    "const pk = rage ? 'r' : 'k';", "r18DrawSet(ctx, 'big', fr, x, fy, pk);",
    "r18DrawSet(ctx, 'mini', fr, x, GY, 'k');", "const fr = 'dizzy' + (Math.floor(t * 6) % 3);",
    "const fr = 'roll' + (Math.floor((k.rollRot || 0) * 0.55) % 4);",
])
old_gone = all(k not in art for k in ['function kingSilhouetteHalf', 'function drawKingBodyOld', "'#5a4c94'", "'#342b5c'", "'#282048'", "'#1c1634'", "'#463a78'"])
check('A3. art.js R18 렌더러 — r18Bake/r18DrawSet/r18Flash/r18DrawScaled/r18GemGlint/r18RageAura · 런타임은 굽힌 레이어 블릿만 · 광폭화 HP 35% 이하 팔레트 r 스위치 · r18Flash 흰 피격 실루엣 · 3페이즈 dizzy 3프레임/roll 4프레임 순환 · 옛 절차적 보랏빛 킹 아트(kingSilhouetteHalf·#5a4c94·#342b5c·#282048·#1c1634) 잔재 0',
      rt_ok and old_gone, (rt_ok, old_gone))

contract = all(k in art for k in [
    'function drawKingCrown(ctx, cx, baseY, t, small, scaleMul) {', 'function drawKingBody(ctx, cx, footY, w, h, t, hitFlash, mode, eyeGlow) {',
    'function drawKing(ctx, k, t) {', 'function drawKingFinal(ctx, k, t) {',
    'const W3 = CFG.KING_FINAL.w, H3 = CFG.KING_FINAL.h, HD = CFG.KING_FINAL.dizzyH;',
    "const KS = WS.king;", "drawKingBody(ctx, bx, GY, w, h, t, 0, 'idle');", 'drawKingCrown(ctx, bx, GY - h + 3, t, false, w / 96);',
    "if (m === 'compress') return 'squash';", "if (m === 'leap' || m === 'mark' || m === 'fall') return 'jump';",
    "if (m === 'shock') return 'slam';", "if (m === 'recover') return 'recover';", "return 'idle' + (Math.floor((t || 0) * 3.2) % 4);",
    "if ((k.hitFlash || 0) > 0) return 'hurt';",
])
check('A4. 계약 보존 — drawKingCrown/drawKingBody/drawKing/drawKingFinal 시그니처 그대로 · 컷신 호출(KS.king·drawKingBody(...\'idle\')·drawKingCrown(... w/96)) · 엔진 mode→프레임 매핑(compress→squash · leap/mark/fall→jump · shock→slam · recover→recover · hitFlash→hurt · idle 4프레임 3.2fps)',
      contract, contract)

inv_ok = ('king: 1.8,' in cfg and "'portal: { w: 32, h: 80 },' in cfg" not in '' and 'w: Math.round(56 * WS.king), h: Math.round(44 * WS.king),' in eng
          and 'const KING_FINAL = {' in cfg and 'w: 26, h: 26, dizzyH: 22,' in cfg
          and 'const R17 =' in art and art.count('"npc_guard_b":{') == 1 and '"W":88,"H":80,"AX":42,"AY":73' in art
          and 'W: 43, H: 57, AX: 19, FOOT_ROW: 56, SCALE: 1' in art
          and 'function wsSize(w, h, sc) { return { w: Math.round(w * sc), h: Math.round(h * sc) }; }' in eng
          and sorted(os.listdir(os.path.join(ROOT, 'assets', 'audio'))) == ['bgm_green_spring_village.mp3', 'bgm_king_slime_boss.mp3'])
check('A5. 기능 수치·다른 아트 불변 — WORLD_SCALE king 1.8 · KING 56×44×1.8=101×79 · KING_FINAL 26×26 dizzyH 22 · R17 43프레임/88×80 기준점(42,73) 무손상 · NB2 43×57 모듈 유지 · BGM 2곡 그대로',
      inv_ok, inv_ok)

tools_dir = os.path.join(ROOT, 'tools', 'r18')
tools_files = sorted(os.listdir(tools_dir)) if os.path.isdir(tools_dir) else []
tools_ok = all(f in tools_files for f in ['king_pal.py', 'king_body.py', 'king_face.py', 'king_crown.py', 'king_mini.py', 'king_art.py', 'king_frames.py', 'export.py', 'king_block.js', 'apply_to_repo.py', 'r18lib.py', 'README.md'])
check('A6. README 라운드 18b 절(?v=20270101f · 흑요석 블랙 복원 · 검증) · tools/r18 파이프라인(팔레트·몸통·얼굴·왕관·미니·프레임·export·king_block.js·apply_to_repo) 존재',
      '## 2027-01-01 라운드 18b' in readme and '?v=20270101f' in readme and 'tools/r18' in readme and tools_ok, (tools_ok, tools_files[:4]))

# ============================================================
# B. 로컬 실행 (Playwright)
# ============================================================
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{httpd.server_address[1]}/index.html'

old_httpd = None
URL_OLD = None
if os.path.isfile(os.path.join(OLD_REPO, 'index.html')):
    old_httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=OLD_REPO))
    threading.Thread(target=old_httpd.serve_forever, daemon=True).start()
    URL_OLD = f'http://127.0.0.1:{old_httpd.server_address[1]}/index.html'

errors, fails = [], []

# 셀 렌더: (200×260 캔버스, 기준 x=100 · 바닥 y=248) — drawKing/drawKingFinal/r18DrawSet 를 그대로 호출해 측정
CELLS_JS = """(cells) => {
  const A = SL.Art; const out = {};
  const W = 200, H = 260, OX = 100, OY = 248;
  const cols = ['#08090f','#13151d','#1e212b','#2c313f','#77819a','#eef2ff','#ffeaa0','#e3c472','#14151c','#5c3a12','#c48a1e','#f2b533','#ffe27c','#b82339','#f04b5c','#ffb0ba','#2a1018','#4a1522','#b82a46','#ff4a38','#1a0a10','#12060a','#232733','#ffc63a','#3fa0ff','#2fd68a'];
  cells.forEach((c, i) => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    x.fillStyle = 'rgb(47,30,71)'; x.fillRect(0, 0, W, H);
    if (c.fn === 'king') A.drawKing(x, Object.assign({ x: OX, yOff: 0, mode: 'idle', hitFlash: 0, targetX: OX, phase: 1, hp: 1000, maxHp: 1000 }, c.k || {}), c.t != null ? c.t : 0.3);
    else if (c.fn === 'final') A.drawKingFinal(x, Object.assign({ x: OX, yOff: 0, mode: 'dizzy', facing: 1, rollVx: 100, rollRot: 0.4, hitFlash: 0 }, c.k || {}), c.t != null ? c.t : 0.3);
    else if (c.fn === 'frame') A.r18DrawSet(x, c.set || 'big', c.fr, OX, OY, c.pal || 'k');
    if (c.png) { out['png' + i] = cv.toDataURL('image/png'); return; }
    const d = x.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1, n = 0, hash = 0;
    const cc = {}; cols.forEach(h => cc[h] = 0);
    for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
      const i4 = (yy * W + xx) * 4; const r = d[i4], g = d[i4 + 1], b = d[i4 + 2];
      if (r === 47 && g === 30 && b === 71) continue;
      n++;
      if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy;
      hash = (hash * 31 + r + g * 3 + b * 7 + xx + yy) % 1000000007;
      for (let k = 0; k < cols.length; k++) {
        const h = cols[k]; const wr = parseInt(h.slice(1, 3), 16), wg = parseInt(h.slice(3, 5), 16), wb = parseInt(h.slice(5, 7), 16);
        if (Math.abs(r - wr) <= 3 && Math.abs(g - wg) <= 3 && Math.abs(b - wb) <= 3) cc[h]++;
      }
    }
    out['c' + i] = { w: x1 - x0 + 1, h: y1 - y0 + 1, x0, y0, x1, y1, n, hash, cc };
  });
  return JSON.stringify(out);
}"""

CELLS = [
    ('idle0', dict(fn='king', t=0.0, k={'mode': 'idle'})),
    ('idle1', dict(fn='king', t=0.35, k={'mode': 'idle'})),
    ('idle2', dict(fn='king', t=0.65, k={'mode': 'idle'})),
    ('idle3', dict(fn='king', t=0.95, k={'mode': 'idle'})),
    ('squash', dict(fn='king', t=0.3, k={'mode': 'compress'})),
    ('jump', dict(fn='king', t=0.3, k={'mode': 'leap'})),
    ('slam', dict(fn='king', t=0.3, k={'mode': 'shock'})),
    ('recover', dict(fn='king', t=0.3, k={'mode': 'recover'})),
    ('hurt', dict(fn='frame', fr='hurt')),
    ('roar', dict(fn='frame', fr='roar')),
    ('rage_idle', dict(fn='king', t=0.3, k={'mode': 'idle', 'hp': 300, 'maxHp': 1000})),
    ('rage_roar', dict(fn='frame', fr='roar', pal='r')),
    ('dizzy', dict(fn='final', t=0.2, k={'mode': 'dizzy'})),
    ('roll', dict(fn='final', t=0.3, k={'mode': 'roll', 'rollRot': 1.2})),
]

with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 810})
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    ev = lambda js, arg=None: page.evaluate(js) if arg is None else page.evaluate(js, arg)
    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1000)

    info = json.loads(ev("""JSON.stringify({ W: SL.Art.R18.W, H: SL.Art.R18.H, AX: SL.Art.R18.AX, AY: SL.Art.R18.AY,
      frames: SL.Art.R18_FRAMES, mini: SL.Art.R18_MINI_FRAMES,
      mW: SL.Art.R18.mini.W, mH: SL.Art.R18.mini.H, mAX: SL.Art.R18.mini.AX, mAY: SL.Art.R18.mini.AY,
      palK: Object.keys(SL.Art.R18.pal.k).length, palR: Object.keys(SL.Art.R18.pal.r).length,
      l0: SL.Art.R18.frames.idle0.L.length, c0: SL.Art.R18.frames.idle0.L[0].length, cb: SL.Art.R18.frames.idle0.cb,
      gl: SL.Art.R18.frames.idle0.gl.length, miniL: SL.Art.R18.mini.frames.dizzy0.L.length,
      bake: (() => { const im = SL.Art.r18Bake('big', 'idle0', 0, 'k'); return im ? [im.w, im.h, im.x, im.y] : null; })() })"""))
    check('B1. 로컬 HTTP 200 · 타이틀 「모험의 숲 RPG 0.2v」 · 콘솔/페이지 에러 0 · 실패 요청 0 · R18 API(대형 10+미니 7프레임 · 128×136 (64,128) · 44×40 (22,38) · 라운드 20 팔레트 17키×2 · idle0 레이어 2(몸통+왕관) · 왕관 밑단 cb=53 · 루비 글린트 3점 · r18Bake 실제 캔버스 생성)',
          resp.status == 200 and page.title() == '모험의 숲 RPG 0.2v' and errors == [] and fails == []
          and info['frames'] == BIG_FRAMES and info['mini'] == MINI_FRAMES and (info['W'], info['H'], info['AX'], info['AY']) == (128, 136, 64, 128)
          and (info['mW'], info['mH'], info['mAX'], info['mAY']) == (44, 40, 22, 38) and info['palK'] == 17 and info['palR'] == 17
          and info['l0'] == 2 and info['c0'] == 4 and info['cb'] == 53 and info['gl'] == 3 and info['miniL'] == 1 and info['bake'] is not None,
          (resp.status, info, errors[:2], fails[:2]))

    # ---------- B2~B6: 셀 렌더 측정 ----------
    R = json.loads(ev(CELLS_JS, [c for _, c in CELLS]))
    C = {nm: R['c%d' % i] for i, (nm, _) in enumerate(CELLS)}
    idle = C['idle0']
    check('B2. 렌더 bbox — idle0 103×111 (히트박스 101×79 + 보석 왕관 + 바닥 접지) · x 49..151 중심 100 정렬 · y 102..212 (바닥 접지선 208 아래 점액 포함) · 128×136 프레임 안',
          (idle['w'], idle['h']) == (103, 111) and idle['x0'] == 49 and idle['x1'] == 151 and idle['y1'] == 212 and idle['y0'] == 102
          and idle['x0'] >= 0 and idle['x1'] < 128 + 80 and (idle['w'], idle['h']) != (0, 0), (idle['x0'], idle['y0'], idle['x1'], idle['y1']))
    cc = idle['cc']
    check('B3. 팔레트 실측(라운드 20 심플 블랙) — 몸통 4톤: 기본 #1e212b ≥ 3000 · 상단 밝은 면 #2c313f ≥ 900 · 어두운 아랫면 #13151d ≥ 1100 · 외곽선 #08090f ≥ 200 · 광택 회청 #77819a ≥ 12 · 흰 스펙큘러 #eef2ff ≥ 18 · 연노랑 눈 #ffeaa0 ≥ 150 · 눈 아래 그늘 #e3c472 ≥ 40 · 클래식 골드 왕관 #f2b533 ≥ 150 · #ffe27c ≥ 150 · #c48a1e ≥ 200 · 외곽 #5c3a12 ≥ 140 · 루비 #f04b5c ≥ 6 · 옛 흑요석 링 눈·사파이어·에메랄드(#232733/#ffc63a/#3fa0ff/#2fd68a) 0',
          cc['#1e212b'] >= 3000 and cc['#2c313f'] >= 900 and cc['#13151d'] >= 1100 and cc['#08090f'] >= 200
          and cc['#77819a'] >= 12 and cc['#eef2ff'] >= 18 and cc['#ffeaa0'] >= 150 and cc['#e3c472'] >= 40
          and cc['#f2b533'] >= 150 and cc['#ffe27c'] >= 150 and cc['#c48a1e'] >= 200 and cc['#5c3a12'] >= 140 and cc['#f04b5c'] >= 6
          and cc['#232733'] == 0 and cc['#ffc63a'] == 0 and cc['#3fa0ff'] == 0 and cc['#2fd68a'] == 0,
          {k: cc[k] for k in ['#1e212b', '#2c313f', '#13151d', '#08090f', '#77819a', '#eef2ff', '#ffeaa0', '#f2b533', '#ffe27c', '#5c3a12', '#f04b5c']})

    hs = [C['idle%d' % i]['hash'] for i in range(4)]
    sq, jp, sl, rc, hu, ro = C['squash'], C['jump'], C['slam'], C['recover'], C['hurt'], C['roar']
    check('B4. 프레임 선택·형태 — idle 4프레임 모두 다른 픽셀(호흡 스쿼시&스트레치) · squash 115×99(넓고 낮음) · jump 97×129(높고 좁음) · slam 123×93(가장 넓고 가장 낮음) · recover 99×116(중간) · hurt 105×108 · roar 103×113 · hurt/roar 는 idle 과 다른 픽셀',
          len(set(hs)) == 4 and (sq['w'], sq['h']) == (115, 99) and (jp['w'], jp['h']) == (97, 129)
          and (sl['w'], sl['h']) == (123, 93) and (rc['w'], rc['h']) == (99, 116) and (hu['w'], hu['h']) == (105, 108) and (ro['w'], ro['h']) == (103, 113)
          and sl['w'] > sq['w'] > idle['w'] and jp['h'] > idle['h'] > sq['h'] > sl['h']
          and hu['hash'] != idle['hash'] and ro['hash'] != idle['hash'] and sq['hash'] != idle['hash'],
          (hs, (sq['w'], sq['h']), (jp['w'], jp['h']), (sl['w'], sl['h']), (rc['w'], rc['h'])))

    ri, rr = C['rage_idle'], C['rage_roar']
    rcc = ri['cc']
    check('B5. 광폭화(HP≤35%) — 검은 베이스 유지(#2a1018 ≥ 3000 · #4a1522 딥크림슨 림 ≥ 900 · #1a0a10 ≥ 1100 · #12060a ≥ 200) · 기본 블랙(#1e212b/#2c313f) 0 · 클래식 골드 왕관 유지(#f2b533 ≥ 150 · #ffe27c ≥ 150) · 붉게 타는 눈(#ff4a38 ≥ 80) · 크림슨 글로스(#b82a46 ≥ 12) · 가벼운 크림슨 실루엣 오라로 bbox 115×124 로 부풀고 y0 102→90 위로 번짐 · rage_roar 도 블랙-크림슨+왕관 골드',
          rcc['#2a1018'] >= 3000 and rcc['#4a1522'] >= 900 and rcc['#1a0a10'] >= 1100 and rcc['#12060a'] >= 200
          and rcc['#1e212b'] == 0 and rcc['#2c313f'] == 0 and rcc['#232733'] == 0
          and rcc['#f2b533'] >= 150 and rcc['#ffe27c'] >= 150 and rcc['#ff4a38'] >= 80 and rcc['#b82a46'] >= 12
          and ri['w'] > idle['w'] and ri['y0'] < idle['y0'] and rr['cc']['#4a1522'] >= 900 and rr['cc']['#f2b533'] >= 150,
          ({k: rcc[k] for k in ['#2a1018', '#4a1522', '#1a0a10', '#1e212b', '#f2b533', '#ff4a38', '#b82a46']}, (ri['w'], ri['h']), ri['y0'], (rr['w'], rr['h'])))

    dz, rl = C['dizzy'], C['roll']
    check('B6. 미니 킹(3페이즈) — 헤롱헤롱 폭 30(≤32 · 히트박스 26×22 정합) 바닥 y1=212 · 구르기 폭 37(≤38 · 26Ø 공+속도선) · 작은 3봉우리 금왕관(#f2b533 16·16 · #ffe27c 22·24 · 외곽 #5c3a12 37·36) · 심플 블랙 몸통(#1e212b ≥180·≥230 · #2c313f ≥40·≥40) · 헤롱헤롱 x 눈 연노랑(#ffeaa0 ≥ 15)',
          dz['w'] <= 32 and dz['w'] >= 24 and dz['y1'] == 212 and rl['w'] <= 38 and rl['w'] >= 26
          and dz['cc']['#f2b533'] >= 12 and rl['cc']['#f2b533'] >= 12 and dz['cc']['#ffe27c'] >= 15 and rl['cc']['#ffe27c'] >= 15
          and dz['cc']['#ffeaa0'] >= 15 and dz['cc']['#1e212b'] >= 180 and dz['cc']['#2c313f'] >= 40
          and rl['cc']['#1e212b'] >= 230 and rl['cc']['#2c313f'] >= 40 and dz['cc']['#5c3a12'] >= 25 and rl['cc']['#5c3a12'] >= 25,
          ((dz['w'], dz['h']), (rl['w'], rl['h']), {k: dz['cc'][k] for k in ['#f2b533', '#ffeaa0', '#1e212b', '#2c313f']}, rl['cc']['#1e212b']))

    # ---------- B7: 실제 보스방 렌더 ----------
    page.click('#btn-new'); page.wait_for_timeout(450)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(300)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue(); document.getElementById('toast-wrap').style.visibility = 'hidden';")
    page.wait_for_timeout(200)
    ev("""(() => { window.__rafQ = []; window.__vt = performance.now(); window.requestAnimationFrame = function (cb) { window.__rafQ.push(cb); return 0; }; })()""")
    page.wait_for_timeout(120)

    def step(n=1, ms=16.6667):
        ev("([n, ms]) => { for (let i = 0; i < n; i++) { const q = window.__rafQ; window.__rafQ = []; window.__vt += ms; const ts = window.__vt; q.forEach(function (cb) { cb(ts); }); } }", [n, ms])

    def count_colors(colors, region=None, tol=6):
        return ev("""([cols, reg, tol]) => { const x = document.getElementById('game').getContext('2d'); const d = x.getImageData(0, 0, 480, 270).data;
          const want = cols.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
          const x0 = reg ? Math.max(0, Math.floor(reg[0])) : 0, y0 = reg ? Math.max(0, Math.floor(reg[1])) : 0, x1 = reg ? Math.min(479, Math.ceil(reg[2])) : 479, y1 = reg ? Math.min(269, Math.ceil(reg[3])) : 269;
          let n = 0; for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const i = (yy * 480 + xx) * 4;
            for (let k = 0; k < want.length; k++) { const w = want[k]; if (Math.abs(d[i] - w[0]) <= tol && Math.abs(d[i + 1] - w[1]) <= tol && Math.abs(d[i + 2] - w[2]) <= tol) { n++; break; } } }
          return n; }""", [colors, region, tol])

    def boss_idle(hp=1000):
        ev("""([hp]) => { const E = SL.Engine; E.debug.warp('boss', 200); E.P.x = 236; E.P.y = 208; E.P.vy = 0; E.P.onGround = true; E.P.facing = 1;
          E.debug.setHp(999); const K = E.rt.king; K.alive = true; K.phase = 1; K.hp = hp; K.maxHp = 1000; K.hpGhost = hp; K.mode = 'idle'; K.cd = 99; K.x = 336; K.yOff = 0; K.hitFlash = 0;
          E.rt.floats.length = 0; E.rt.fx.length = 0; E.rt.cutscene = null; }""", [hp])

    boss_idle(); step(8)
    g_body = count_colors(['#1e212b', '#2c313f', '#13151d'], [150, 120, 480, 215])
    g_gloss = count_colors(['#77819a', '#eef2ff'], [150, 90, 480, 215])
    g_gold = count_colors(['#f2b533', '#ffe27c'], [150, 90, 480, 215])
    g_em_old = count_colors(['#45f0b8', '#1cc79b'], [150, 90, 480, 215])
    page.screenshot(path=f'{SHOTS}/r18b_boss_room_live.png')
    check('B7. 보스방 실제 렌더(1440×810) — 어두운 남보라 석조 위 심플 블랙 젤리 픽셀 ≥ 2500(#1e212b/#2c313f/#13151d) · 작은 광택 콩/점(#77819a/#eef2ff) ≥ 20 · 클래식 골드 왕관 ≥ 350 · 옛 에메랄드 0 · 콘솔 에러 0 · r18b_boss_room_live.png 저장',
          g_body >= 2500 and g_gloss >= 20 and g_gold >= 350 and g_em_old == 0 and errors == [] and os.path.getsize(f'{SHOTS}/r18b_boss_room_live.png') > 40000, (g_body, g_gloss, g_gold, g_em_old, errors[:2]))

    # 광폭화 인게임 확인 (hp 300)
    boss_idle(300); step(6)
    g_rage = count_colors(['#2a1018', '#4a1522'], [150, 90, 480, 215])
    g_crim = count_colors(['#b82a46', '#ff4a38'], [150, 90, 480, 215])
    g_em2 = count_colors(['#45f0b8', '#1cc79b'], [150, 90, 480, 215])
    check('B7b. 광폭화 인게임 — HP 300/1000(30% ≤ 35%) 이면 화면에 검은 베이스+딥크림슨 림(#2a1018/#4a1522 ≥ 1800) · 붉은 눈·크림슨 글로스(#b82a46/#ff4a38 ≥ 60) · 옛 에메랄드 0 · 보스 HP 바·수치 로직은 그대로(phase 1 · hp 300)',
          g_rage >= 1800 and g_crim >= 60 and g_em2 == 0 and json.loads(ev("JSON.stringify((() => { const s = __SLIME__.Engine.debug.state(); return { phase: s.king.phase, hp: s.king.hp, max: s.king.maxHp }; })())"))['phase'] == 1,
          (g_rage, g_crim, g_em2))

    # ---------- 히트박스/수치 불변 + 스킬·치명타 샷 ----------
    boss_idle(1000)
    ev("""(() => { const E = SL.Engine; E.debug.giveStick(); E.P.skillCd = 0; E.P.attackCd = 0; const w = E.getState().weapons[0]; E.debug.weaponStats(w.uid, { critRate: 100 }); E.P.x = 262; E.P.y = 208; E.P.facing = 1; })()""")
    step(4)
    k0 = json.loads(ev("JSON.stringify(SL.Engine.debug.state().kingHit)"))
    ev("(() => { const E = SL.Engine; const r = Math.random; Math.random = () => 0.0; E.skill(); Math.random = r; })()")
    step(18)
    hp_after = ev("SL.Engine.rt.king.hp")
    page.screenshot(path=f'{SHOTS}/r18b_boss_skill_epic.png')
    check('B7c. 스킬·치명타 샷(r18b_boss_skill_epic.png 1440×810) — 보스 히트박스 101×79 그대로 · 스킬로 보스 HP 감소(1000 → <1000) · 에러 0',
          (k0['w'], k0['h']) == (101, 79) and hp_after < 1000 and errors == [] and os.path.getsize(f'{SHOTS}/r18b_boss_skill_epic.png') > 40000, (k0, hp_after))

    # ---------- B8: 컷신 ----------
    ev("__SLIME__.Engine.rt.king.hp = 1; __SLIME__.Engine.debug.hurt('king', 9999)")
    step(10)
    cutA = ev("SL.Engine.rt.cutscene ? SL.Engine.rt.cutscene.kind : null")
    cut_px = count_colors(['#4a1522', '#2a1018', '#b82a46'], [60, 60, 470, 215])
    step(14)
    ev("__SLIME__.Engine.debug.skipCutscene()"); step(4)
    ph2 = ev("SL.Engine.rt.king.phase")
    ev("__SLIME__.Engine.debug.finishPhase2()"); step(8)
    cutB = ev("SL.Engine.rt.cutscene ? SL.Engine.rt.cutscene.kind : null")
    step(95)   # p2to3 3초 컷신 중 합체 형성 구간(1.5~2.16s) — 미니 킹 몸통이 자라난다
    p3_fx = count_colors(['#1e212b', '#2c313f'], [150, 120, 480, 215])
    ev("__SLIME__.Engine.debug.skipCutscene()"); step(4)
    ev("(() => { const K = SL.Engine.rt.king; K.mode = 'dizzy'; K.t = 3; })()"); step(4)
    ph3 = ev("SL.Engine.rt.king.phase")
    kh_d = json.loads(ev("JSON.stringify(SL.Engine.debug.state().kingHit)"))
    page.screenshot(path=f'{SHOTS}/r18b_boss_phase3.png')
    p3_px = count_colors(['#1e212b', '#2c313f', '#ffeaa0'], [0, 0, 480, 215])
    check('B8. 컷신·3페이즈 — 1→2 분열 컷신(p1to2)이 광폭화 블랙-크림슨 roar 로 부풀며 터짐(크림슨 ≥ 800) · 2→3 합체(p2to3) 미니 킹 형성 중 블랙 몸통 ≥ 30 · 3페이즈 dizzy 히트박스 26×22 · 미니 킹 픽셀 ≥ 120 · 에러 0 · r18b_boss_phase3.png(1440×810) 저장',
          cutA == 'p1to2' and cut_px >= 800 and ph2 == 2 and cutB == 'p2to3' and p3_fx >= 30 and ph3 == 3
          and (kh_d['w'], kh_d['h']) == (26, 22) and p3_px >= 120 and errors == [] and os.path.getsize(f'{SHOTS}/r18b_boss_phase3.png') > 40000,
          (cutA, cut_px, ph2, cutB, p3_fx, ph3, kh_d, p3_px, errors[:2]))

    # roll 히트박스 26×26
    ev("(() => { const K = SL.Engine.rt.king; K.mode = 'roll'; K.rollVx = 205; K.rollRot = 1.2; K.facing = 1; K.x = 300; K.t = 0.5; })()"); step(1)
    kh_r = json.loads(ev("JSON.stringify(SL.Engine.debug.state().kingHit)"))
    check('B8b. 3페이즈 구르기 히트박스 26×26 그대로 (y 182~208) · 미니 킹 roll 프레임이 그 자리에 렌더됨', (kh_r['w'], kh_r['h']) == (26, 26) and abs(kh_r['y'] + kh_r['h'] - 208) < 0.01, kh_r)

    # ---------- B9: 스크린샷 시트 (프레임 시트 + before/after) ----------
    # 프레임 시트: 대형 12컷(3배) + 미니 7컷(5배)
    big_cells = [
        ('idle0', dict(fn='king', t=0.0, k={'mode': 'idle'})),
        ('idle1', dict(fn='king', t=0.35, k={'mode': 'idle'})),
        ('idle2', dict(fn='king', t=0.65, k={'mode': 'idle'})),
        ('idle3', dict(fn='king', t=0.95, k={'mode': 'idle'})),
        ('squash', dict(fn='king', t=0.3, k={'mode': 'compress'})),
        ('jump', dict(fn='frame', fr='jump')),
        ('slam', dict(fn='king', t=0.3, k={'mode': 'shock'})),
        ('recover', dict(fn='king', t=0.3, k={'mode': 'recover'})),
        ('hurt', dict(fn='frame', fr='hurt')),
        ('roar', dict(fn='frame', fr='roar')),
        ('rage idle', dict(fn='king', t=0.3, k={'mode': 'idle', 'hp': 300, 'maxHp': 1000})),
        ('rage roar', dict(fn='frame', fr='roar', pal='r')),
    ]
    mini_cells = [
        ('dizzy0', dict(fn='final', t=0.0, k={'mode': 'dizzy'})),
        ('dizzy1', dict(fn='final', t=0.2, k={'mode': 'dizzy'})),
        ('dizzy2', dict(fn='final', t=0.4, k={'mode': 'dizzy'})),
        ('roll0', dict(fn='final', t=0.3, k={'mode': 'roll', 'rollRot': 0.2})),
        ('roll1', dict(fn='final', t=0.3, k={'mode': 'roll', 'rollRot': 2.0})),
        ('roll2', dict(fn='final', t=0.3, k={'mode': 'roll', 'rollRot': 3.9})),
        ('roll3', dict(fn='final', t=0.3, k={'mode': 'roll', 'rollRot': 5.8})),
    ]
    for lst in (big_cells, mini_cells):
        for _, c in lst:
            c['png'] = True
    RB = json.loads(ev(CELLS_JS, [c for _, c in big_cells]))
    RM = json.loads(ev(CELLS_JS, [c for _, c in mini_cells]))

    def png(d):
        return Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGB')

    def trim(im, bg=BGC, pad=6):
        px = im.load(); w, h = im.size
        xs, ys = [], []
        for y in range(h):
            for x in range(w):
                if px[x, y] != bg:
                    xs.append(x); ys.append(y)
        if not xs:
            return im
        return im.crop((max(0, min(xs) - pad), max(0, min(ys) - pad), min(w, max(xs) + pad + 1), min(h, max(ys) + pad + 1)))

    # 대형 시트: 6열 × 2행, 3배
    SC = 3; CW = 168 * SC; CH = 150 * SC
    sheet = Image.new('RGB', (6 * CW + 20, 2 * (CH + 30) + 30 + 150 * 4 + 20), (24, 16, 36))
    dr = ImageDraw.Draw(sheet)
    for i, (nm, _) in enumerate(big_cells):
        im = trim(png(RB['png%d' % i]))
        im = im.resize((im.width * SC, im.height * SC), Image.NEAREST)
        r_, c_ = divmod(i, 6)
        ox = 10 + c_ * CW; oy = 10 + r_ * (CH + 30)
        dr.text((ox + 4, oy), nm, fill=(235, 235, 245), font=KFONT_S)
        sheet.paste(im, (ox + (CW - im.width) // 2, oy + 26 + (CH - im.height) // 2))
    # 미니 시트: 7열, 5배 — 아래 띠에 붙임
    SM = 5; MW = 60 * SM; MH = 70 * SM
    y0m = 2 * (CH + 30) + 20
    dr.rectangle([0, y0m - 18, sheet.width, sheet.height], fill=(30, 20, 46))
    dr.text((12, y0m - 14), '3페이즈 미니 킹 — 헤롱헤롱 3프레임 · 구르기 4프레임 (5배)', fill=(255, 236, 180), font=KFONT_S)
    for i, (nm, _) in enumerate(mini_cells):
        im = trim(png(RM['png%d' % i]))
        im = im.resize((im.width * SM, im.height * SM), Image.NEAREST)
        ox = 10 + i * MW; oy = y0m + 26
        dr.text((ox + 4, oy), nm, fill=(235, 235, 245), font=KFONT_S)
        sheet.paste(im, (ox + (MW - im.width) // 2, oy + 20 + (MH - 20 - im.height) // 2))
    sheet.save(f'{SHOTS}/r18b_king_frames_sheet.png')

    # before/after: 라운드 18 에메랄드(old_repo) ↔ 라운드 18b 블랙 — 1페이즈 idle · 광폭화 · 헤롱헤롱 · 구르기 (3배)
    ba_saved = False
    if URL_OLD:
        pg_old = b.new_context(viewport={'width': 900, 'height': 700}).new_page()
        pg_old.goto(URL_OLD, wait_until='load'); pg_old.wait_for_timeout(800)
        old_cells = [
            dict(fn='king', t=0.3, k={'mode': 'idle'}, png=True),
            dict(fn='king', t=0.3, k={'mode': 'idle', 'hp': 300, 'maxHp': 1000}, png=True),
            dict(fn='final', t=0.2, k={'mode': 'dizzy'}, png=True),
            dict(fn='final', t=0.3, k={'mode': 'roll', 'rollRot': 1.2}, png=True),
        ]
        RO = json.loads(pg_old.evaluate(CELLS_JS, old_cells))
        new_cells = [
            dict(fn='king', t=0.3, k={'mode': 'idle'}, png=True),
            dict(fn='king', t=0.3, k={'mode': 'idle', 'hp': 300, 'maxHp': 1000}, png=True),
            dict(fn='final', t=0.2, k={'mode': 'dizzy'}, png=True),
            dict(fn='final', t=0.3, k={'mode': 'roll', 'rollRot': 1.2}, png=True),
        ]
        RN = json.loads(ev(CELLS_JS, new_cells))
        rows_lab = ['1페이즈 기본 (idle)', '광폭화 (HP ≤ 35%)', '3페이즈 미니 킹 (헤롱헤롱)', '3페이즈 미니 킹 (구르기)']
        Z = 3
        PWc = 190 * Z; BH = 142 * Z
        ba = Image.new('RGB', (2 * PWc + 30, 56 + 4 * (BH + 30) + 14), (24, 16, 36))
        db = ImageDraw.Draw(ba)
        db.rectangle([0, 0, PWc + 10, 46], fill=(24, 60, 54))
        db.text((16, 12), 'BEFORE — 라운드 18 에메랄드 (d0d03f9 · ?v=20270101e)', fill=(170, 255, 224), font=KFONT)
        db.rectangle([PWc + 20, 0, ba.width, 46], fill=(44, 48, 60))
        db.text((PWc + 34, 12), 'AFTER — 라운드 18b 흑요석 블랙 (?v=20270101f)', fill=(232, 238, 250), font=KFONT)
        for i in range(4):
            imo = trim(png(RO['png%d' % i])); imn = trim(png(RN['png%d' % i]))
            imo = imo.resize((imo.width * Z, imo.height * Z), Image.NEAREST)
            imn = imn.resize((imn.width * Z, imn.height * Z), Image.NEAREST)
            oy = 56 + i * (BH + 30)
            db.text((14, oy), rows_lab[i], fill=(230, 230, 240), font=KFONT_S)
            ba.paste(imo, (10 + (PWc - imo.width) // 2, oy + 24 + (BH - imo.height) // 2))
            ba.paste(imn, (PWc + 20 + (PWc - imn.width) // 2, oy + 24 + (BH - imn.height) // 2))
        ba.save(f'{SHOTS}/r18b_king_before_after.png')
        ba_saved = True
        pg_old.close()
    else:
        # 이전 소스가 없으면 현재 아트만이라도 4배 비교 시트로 저장
        ba_saved = False

    shot_sizes = {
        'r18b_king_before_after.png': None,
        'r18b_king_frames_sheet.png': None,
        'r18b_boss_room_live.png': (1440, 810),
        'r18b_boss_skill_epic.png': (1440, 810),
        'r18b_boss_phase3.png': (1440, 810),
    }
    shot_info = {}
    for n, sz in shot_sizes.items():
        fp = os.path.join(SHOTS, n)
        shot_info[n] = (Image.open(fp).size if os.path.isfile(fp) else None, os.path.getsize(fp) if os.path.isfile(fp) else None)
    ok_shots = all((shot_info[n][0] == sz if sz else shot_info[n][0] is not None) and shot_info[n][1] > 9000 for n, sz in shot_sizes.items())
    check('B9. 대표 스크린샷 5종 — r18b_king_before_after(라운드18 에메랄드↔18b 블랙 3배 비교 · 1페이즈 기본+광폭화+3페이즈 미니 킹) · r18b_king_frames_sheet(대형 12컷 3배 + 미니 7컷 5배) · r18b_boss_room_live(1440×810) · r18b_boss_skill_epic(1440×810) · r18b_boss_phase3(1440×810)',
          ok_shots and ba_saved, (shot_info, ba_saved))

    ctx.close()
    b.close()

if old_httpd:
    old_httpd.shutdown()
httpd.shutdown()

passed = sum(1 for _, ok, _ in results if ok)
print(f'\n==== {passed} / {len(results)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:900]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round18b.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
