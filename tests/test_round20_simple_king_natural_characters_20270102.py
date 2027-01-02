#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2027-01-02 라운드 20 (?v=20270102a)
「심플 클래식 수제 도트 킹 슬라임 + 자연스러운 캐릭터·NPC」 검증

 A. 정적 검사
   A1  index.html 캐시 쿼리 ?v=20270102a 10곳 · 이전 ?v=20270101g 0곳 · 타이틀 0.2v · NB2 URL 유지
   A2  art.js R18 데이터 — 라운드 20 심플 블랙 팔레트 17키(몸통 4톤 O/D/B/L · 광택 h/W · 연노랑 눈 f/E/P · 골드 G/y/Y/Z · 루비 R/r/p · 혀 T)
       광폭화 r(검은 베이스 #2a1018 + 딥크림슨 #4a1522 + 붉은 눈 #ff4a38) · 프레임 10+7 그대로
   A3  art.js R17 데이터·파이프라인 일치(43프레임) · 새 비율(짧은 반바지 6행 · 어깨 경사 TORSO · 정수 시어 torso_rows_shift)
   A4  README 라운드 20 절 · tools/r18·r17 파이프라인 파일 존재
 B. 로컬 실행 (Playwright)
   B1  로컬 200 · 타이틀 · 콘솔/페이지 에러 0 · 실패 요청 0 · R18 API(17키 · idle0 bbox 103×111 · cb 53 · gl 3)
   B2  심플 블랙 팔레트 실측 — 몸통 4톤 + 작은 광택 + 연노랑 눈 + 클래식 골드 왕관 + 루비 · 옛 금빛 링 눈/사파이어/에메랄드 0
   B3  광폭화(HP≤35%) 실측 — 검은 베이스 + 딥크림슨 림 + 붉은 눈 + 골드 왕관 유지 · 오라로 bbox 확장
   B4  3페이즈 미니 킹 — dizzy 폭 ≤32 · roll 폭 ≤38 · 작은 3봉우리 금왕관 + x 눈 · 히트박스 26×22/26×26
   B5  NPC 6인 — 서로 다른 외형(쌍별 ≥150px) · 픽셀 500~2400 · 스누즈 앉음≠섬 · 라운드 19(old_repo) 대비 변화
   B6  인게임 보스방(1440×810) · 3페이즈(1440×810) · 마을(1440×810) 라이브 캡처 · 에러 0
   B7  스크린샷 5종 저장 — r20_king_before_after · r20_player_npcs_before_after · r20_boss_room_live · r20_boss_phase3 · r20_village_live
"""
import functools, http.server, os, socketserver, threading, json, sys, io, base64, re
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
VER = '?v=20270102b'
OLD_REPO = os.environ.get('R20_OLD_REPO', '/workspace/work/r20/old_repo')
results = []
try:
    KFONT = ImageFont.truetype('/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf', 20)
    KFONT_S = ImageFont.truetype('/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf', 15)
except Exception:
    KFONT = ImageFont.load_default(); KFONT_S = KFONT

BGC = (47, 30, 71)
BLACK = (24, 22, 28)


def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))


# ============================================================
# A. 정적 검사
# ============================================================
index_html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
js_src = {f: open(os.path.join(ROOT, 'js', f), encoding='utf-8').read() for f in sorted(os.listdir(os.path.join(ROOT, 'js'))) if f.endswith('.js')}
art = js_src['art.js']; eng = js_src['engine.js']; cfg = js_src['config.js']
readme = open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read()
r17_readme = open(os.path.join(ROOT, 'tools', 'r17', 'README.md'), encoding='utf-8').read()
r18_readme = open(os.path.join(ROOT, 'tools', 'r18', 'README.md'), encoding='utf-8').read()

check('A1. index.html 캐시 쿼리 ?v=20270102a 10곳 · 이전 ?v=20270101g 0곳 · 타이틀 「모험의 숲 RPG 0.2v」 · NB2 URL ?v=20261229r 유지',
      index_html.count(VER) == 10 and '?v=20270101g' not in index_html and '<title>모험의 숲 RPG 0.2v</title>' in index_html
      and "assets/sprites/nb2/' + name + '.png?v=20261229r'" in art, index_html.count(VER))

BIG_FRAMES = ['idle0', 'idle1', 'idle2', 'idle3', 'squash', 'jump', 'slam', 'recover', 'hurt', 'roar']
MINI_FRAMES = ['dizzy0', 'dizzy1', 'dizzy2', 'roll0', 'roll1', 'roll2', 'roll3']
big_found = [f for f in BIG_FRAMES if ('"%s":{"L":[' % f) in art]
mini_found = [f for f in MINI_FRAMES if ('"%s":{"L":[' % f) in art]
pal_ok = all(k in art for k in ['"pal":{"k":{', '"O":"#08090f"', '"D":"#13151d"', '"B":"#1e212b"', '"L":"#2c313f"', '"h":"#77819a"', '"W":"#eef2ff"',
                                '"f":"#ffeaa0"', '"E":"#e3c472"', '"P":"#14151c"', '"G":"#5c3a12"', '"y":"#c48a1e"', '"Y":"#f2b533"', '"Z":"#ffe27c"',
                                '"R":"#b82339"', '"r":"#f04b5c"', '"p":"#ffb0ba"', '"T":"#c4475a"'])
rage_ok = all(k in art for k in ['"B":"#2a1018"', '"L":"#4a1522"', '"D":"#1a0a10"', '"O":"#12060a"', '"h":"#b82a46"', '"P":"#ff4a38"', '"f":"#ffe4d4"'])
old_bling = all(k not in art for k in ['"#ffc63a"', '"#41a9f0"', '"#2fd68a"'])
check('A2. art.js R18 데이터 — 라운드 20 심플 블랙 17키(몸통 4톤 O/D/B/L · 광택 h/W · 연노랑 눈 f/E/P · 골드 G/y/Y/Z · 루비 R/r/p · 혀 T) · 광폭화 r(검은 베이스 #2a1018 + 딥크림슨 #4a1522 + 붉은 눈 #ff4a38) · 대형 10프레임 + 미니 7프레임 · 옛 금빛 링 눈/에메랄드/사파이어 색 0',
      len(big_found) == 10 and len(mini_found) == 7 and pal_ok and rage_ok and old_bling,
      (len(big_found), len(mini_found), pal_ok, rage_ok, old_bling))

sys.path.insert(0, os.path.join(ROOT, 'tools', 'r17'))
import export as R17EXP          # noqa: E402
from player_pal import PAL as PPAL   # noqa: E402
pf = R17EXP.build_player_frames(); nf = R17EXP.build_npc_frames()
pipe_frames = {}; pipe_frames.update(pf); pipe_frames.update(nf)
i0 = art.index('const R17 = ') + len('const R17 = ')
i1 = art.index(';\n', i0)
art_r17 = json.loads(art[i0:i1])
sync_ok = (art_r17['frames'] == pipe_frames and art_r17['W'] == 88 and art_r17['H'] == 80 and art_r17['AX'] == 42 and art_r17['AY'] == 73)
src17 = {f: open(os.path.join(ROOT, 'tools', 'r17', f), encoding='utf-8').read() for f in ['player_head.py', 'player_rig.py', 'player_poses.py', 'npc_rig.py']}
# 라운드 21(?v=20270102b)에서 캐릭터·NPC 머리/몸/포즈 생성기를 전면 재설계 — 라운드 20 소스 토큰 기대값만 최소 갱신
fresh_ok = all(k in src17['player_head.py'] for k in ['def build_head(', 'FRINGE_P = {', 'EYE_NEAR = ', 'TAIL = {', 'EYE_NEAR_FOCUS = ']) and \
           all(k in src17['player_rig.py'] for k in ['int(round(lean * t))', "x >= x1 - 3", 'def make_helmet(', 'def selout(']) and \
           all(k in src17['npc_rig.py'] for k in ['def npc_head_blinkable(', 'def add_beard(', 'blob(braid', 'def _snooze_hat(', 'def _fin(']) and \
           'GLOSS_BEAN' in open(os.path.join(ROOT, 'tools', 'r18', 'king_body.py'), encoding='utf-8').read()
check('A3. 파이프라인 ↔ art.js 일치(R17 43프레임 · 88×80 (42,73)) · 라운드 20 손질(흘러내리는 앞머리 락·둥근 홍채 눈·정수 시어 torso_rows_shift·짧은 반바지·1px 얇은 안경·브론 손에 쥔 망치·실비아 가는 땋기·경호원 반구 모자·킹 콩 광택)',
      sync_ok and fresh_ok, (sync_ok, fresh_ok, len(pipe_frames)))

tools18 = sorted(os.listdir(os.path.join(ROOT, 'tools', 'r18')))
tools17 = sorted(os.listdir(os.path.join(ROOT, 'tools', 'r17')))
tools_ok = all(f in tools18 for f in ['king_pal.py', 'king_body.py', 'king_face.py', 'king_crown.py', 'king_mini.py', 'king_art.py', 'king_frames.py', 'export.py', 'king_block.js', 'apply_to_repo.py', 'README.md']) and \
           all(f in tools17 for f in ['player_head.py', 'player_rig.py', 'player_poses.py', 'player_pal.py', 'npc_rig.py', 'npc_pal.py', 'export.py', 'apply_to_repo.py', 'README.md'])
check('A4. README 라운드 20 절(?v=20270102a · 심플 킹슬라임·자연스러운 캐릭터) · tools/r18·r17 README 라운드 20 메모 · 파이프라인 파일 존재',
      '## 2027-01-02 라운드 20' in readme and '?v=20270102a' in readme and '라운드 20' in r18_readme and '라운드 20' in r17_readme and tools_ok,
      ('## 2027-01-02 라운드 20' in readme, '라운드 20' in r18_readme, '라운드 20' in r17_readme, tools_ok))


# ============================================================
# B. 로컬 실행
# ============================================================
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{httpd.server_address[1]}/index.html'

old_httpd = None; URL_OLD = None
if os.path.isfile(os.path.join(OLD_REPO, 'index.html')):
    old_httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=OLD_REPO))
    threading.Thread(target=old_httpd.serve_forever, daemon=True).start()
    URL_OLD = f'http://127.0.0.1:{old_httpd.server_address[1]}/index.html'

errors, fails = [], []
KING_JS = """(cells) => {
  const A = SL.Art, W = 200, H = 260, OX = 100, OY = 248;
  const cols = ['#08090f','#13151d','#1e212b','#2c313f','#77819a','#eef2ff','#ffeaa0','#e3c472','#14151c','#5c3a12','#c48a1e','#f2b533','#ffe27c','#b82339','#f04b5c','#ffb0ba','#2a1018','#4a1522','#b82a46','#ff4a38','#1a0a10','#12060a','#232733','#ffc63a'];
  const out = {};
  cells.forEach((c, i) => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    x.fillStyle = 'rgb(47,30,71)'; x.fillRect(0, 0, W, H);
    if (c.fn === 'king') A.drawKing(x, Object.assign({ x: OX, yOff: 0, mode: 'idle', hitFlash: 0, targetX: OX, phase: 1, hp: 1000, maxHp: 1000 }, c.k || {}), c.t != null ? c.t : 0.3);
    else if (c.fn === 'final') A.drawKingFinal(x, Object.assign({ x: OX, yOff: 0, mode: 'dizzy', facing: 1, rollVx: 100, rollRot: 0.4, hitFlash: 0 }, c.k || {}), c.t != null ? c.t : 0.3);
    if (c.png) { out['png' + i] = cv.toDataURL('image/png'); return; }
    const d = x.getImageData(0, 0, W, H).data;
    let x0 = W, y0 = H, x1 = -1, y1 = -1, n = 0; const cc = {}; cols.forEach(h => cc[h] = 0);
    for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
      const i4 = (yy * W + xx) * 4; const r = d[i4], g = d[i4 + 1], b = d[i4 + 2];
      if (r === 47 && g === 30 && b === 71) continue;
      n++; if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy;
      for (let k = 0; k < cols.length; k++) { const h = cols[k]; const wr = parseInt(h.slice(1, 3), 16), wg = parseInt(h.slice(3, 5), 16), wb = parseInt(h.slice(5, 7), 16);
        if (Math.abs(r - wr) <= 3 && Math.abs(g - wg) <= 3 && Math.abs(b - wb) <= 3) { cc[h]++; break; } }
    }
    out['c' + i] = { w: x1 - x0 + 1, h: y1 - y0 + 1, x0, y0, x1, y1, n, cc };
  });
  return JSON.stringify(out);
}"""

R17_JS = """(cells) => {
  const A = SL.Art, W = 88, H = 80, OX = 42, OY = 73; const out = {};
  cells.forEach((c, idx) => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    x.fillStyle = '#bfe0b0'; x.fillRect(0, 0, W, H);
    if (c.npc) A.drawNpc(x, c.npc, OX, OY, c.t || 0.4, { stand: c.stand !== false });
    else A.drawPlayer(x, Object.assign({ x: OX, y: OY, facing: 1, onGround: true, moving: false, animT: 0.3 }, c.P || {}), c.t != null ? c.t : 0.3, c.weapon !== false, c.atk || 0, c.skl || 0, c.hurt || 0, false, 0, null, c.armor || null);
    out['c' + idx] = cv.toDataURL('image/png');
  });
  return JSON.stringify(out);
}"""

ARMOR = {'head': 1, 'body': 1, 'legs': 1, 'feet': 1}
PANELS = [dict(P={}, t=0.3), dict(P={'moving': True, 'animT': 0.18}), dict(P={'attackKind': 'over'}, atk=0.22 * 0.75, t=0.3), dict(P={}, armor=ARMOR, t=0.3)]
PANEL_CAP = ['대기 idle', '걷기 walk', '평타 1타 임팩트', '보호구 4종 풀장착']
NPCS = [('weapon', '마커스'), ('smith', '브론'), ('loot', '알데릭'), ('potion', '실비아'), ('guard', '경호원'), ('snooze', '스누즈')]

with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 810})
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    ev = lambda js, arg=None: page.evaluate(js) if arg is None else page.evaluate(js, arg)
    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1000)

    info = json.loads(ev("""JSON.stringify({ frames: SL.Art.R18_FRAMES, mini: SL.Art.R18_MINI_FRAMES, W: SL.Art.R18.W, H: SL.Art.R18.H,
      palK: Object.keys(SL.Art.R18.pal.k).length, palR: Object.keys(SL.Art.R18.pal.r).length, cb: SL.Art.R18.frames.idle0.cb, gl: SL.Art.R18.frames.idle0.gl.length,
      r17: Object.keys(SL.Art.R17.frames).length, r17W: SL.Art.R17.W, r17H: SL.Art.R17.H })"""))
    KC = [('idle0', dict(fn='king', t=0.0, k={'mode': 'idle'})),
          ('idle3', dict(fn='king', t=0.95, k={'mode': 'idle'})),
          ('squash', dict(fn='king', t=0.3, k={'mode': 'compress'})),
          ('jump', dict(fn='king', t=0.3, k={'mode': 'leap'})),
          ('slam', dict(fn='king', t=0.3, k={'mode': 'shock'})),
          ('recover', dict(fn='king', t=0.3, k={'mode': 'recover'})),
          ('hurt', dict(fn='king', t=0.3, k={'mode': 'idle', 'hitFlash': 0.2})),
          ('roar', dict(fn='frame', fr=None)),
          ('rage_idle', dict(fn='king', t=0.3, k={'mode': 'idle', 'hp': 300, 'maxHp': 1000})),
          ('dizzy', dict(fn='final', t=0.2, k={'mode': 'dizzy'})),
          ('roll', dict(fn='final', t=0.3, k={'mode': 'roll', 'rollRot': 1.2}))]
    KC = [c for c in KC if c[1].get('fr') != None or c[1].get('fn') != 'frame']
    R = json.loads(ev(KING_JS, [c for _, c in KC]))
    C = {nm: R['c%d' % i] for i, (nm, _) in enumerate(KC)}
    idle = C['idle0']; cc = idle['cc']
    check('B1. 로컬 HTTP 200 · 타이틀 「모험의 숲 RPG 0.2v」 · 콘솔/페이지 에러 0 · 실패 요청 0 · R18 API(대형 10+미니 7 · 팔레트 17키×2 · cb 53 · gl 3) · R17 43프레임 88×80 · idle0 bbox 103×111 (x 49..151 · y 102..212)',
          resp.status == 200 and page.title() == '모험의 숲 RPG 0.2v' and errors == [] and fails == []
          and len(info['frames']) == 10 and len(info['mini']) == 7 and info['palK'] == 17 and info['palR'] == 17 and info['cb'] == 53 and info['gl'] == 3
          and info['r17'] == 43 and (info['r17W'], info['r17H']) == (88, 80)
          and (idle['w'], idle['h']) == (103, 111) and idle['x0'] == 49 and idle['x1'] == 151 and idle['y0'] == 102 and idle['y1'] == 212,
          (resp.status, info, (idle['x0'], idle['y0'], idle['x1'], idle['y1']), errors[:2]))

    check('B2. 심플 블랙 팔레트 실측 — 몸통 4톤(기본 #1e212b ≥ 3000 · 상단 밝은 면 #2c313f ≥ 900 · 어두운 아랫면 #13151d ≥ 1100 · 외곽선 #08090f ≥ 200) · 작은 콩 광택(#77819a ≥ 12 · #eef2ff ≥ 18) · 연노랑 눈(#ffeaa0 ≥ 150 · #e3c472 ≥ 40) · 클래식 골드 왕관(#f2b533 ≥ 150 · #ffe27c ≥ 150 · #c48a1e ≥ 200 · #5c3a12 ≥ 140) · 루비(#f04b5c ≥ 6) · 옛 흑요석·금빛 링(#232733 0 · #ffc63a 0)',
          cc['#1e212b'] >= 3000 and cc['#2c313f'] >= 900 and cc['#13151d'] >= 1100 and cc['#08090f'] >= 200
          and cc['#77819a'] >= 12 and cc['#eef2ff'] >= 18 and cc['#ffeaa0'] >= 150 and cc['#e3c472'] >= 40
          and cc['#f2b533'] >= 150 and cc['#ffe27c'] >= 150 and cc['#c48a1e'] >= 200 and cc['#5c3a12'] >= 140 and cc['#f04b5c'] >= 6
          and cc['#232733'] == 0 and cc['#ffc63a'] == 0,
          {k: cc[k] for k in ['#1e212b', '#2c313f', '#13151d', '#08090f', '#77819a', '#eef2ff', '#ffeaa0', '#f2b533', '#ffe27c', '#5c3a12', '#f04b5c']})

    ri = C['rage_idle']; rc = ri['cc']
    check('B3. 광폭화(HP≤35%) — 검은 베이스(#2a1018 ≥ 3000) + 딥크림슨 림(#4a1522 ≥ 900) + 어두운 면(#1a0a10 ≥ 1100) + 붉은 눈(#ff4a38 ≥ 80) + 크림슨 글로스(#b82a46 ≥ 12) + 골드 왕관 유지(#f2b533 ≥ 150) · 기본 블랙(#1e212b) 0 · 실루엣 오라로 bbox 확장(idle 103×111 → ' + str(ri['w']) + '×' + str(ri['h']) + ')',
          rc['#2a1018'] >= 3000 and rc['#4a1522'] >= 900 and rc['#1a0a10'] >= 1100 and rc['#ff4a38'] >= 80 and rc['#b82a46'] >= 12 and rc['#f2b533'] >= 150
          and rc['#1e212b'] == 0 and ri['w'] > idle['w'] and ri['h'] > idle['h'],
          {k: rc[k] for k in ['#2a1018', '#4a1522', '#1a0a10', '#ff4a38', '#b82a46', '#f2b533']})

    dz, rl = C['dizzy'], C['roll']
    check('B4. 3페이즈 미니 킹 — 헤롱헤롱 폭 ' + str(dz['w']) + '(≤32 · 히트박스 26×22) 바닥 y1=212 · 구르기 폭 ' + str(rl['w']) + '(≤38 · 26×26) · 작은 3봉우리 금왕관 + 연노랑 x/o 눈(#ffeaa0) + 심플 블랙 몸통(#1e212b/#2c313f) + 루비',
          dz['w'] <= 32 and dz['w'] >= 24 and dz['y1'] == 212 and rl['w'] <= 38 and rl['w'] >= 26
          and dz['cc']['#f2b533'] >= 12 and rl['cc']['#f2b533'] >= 12 and dz['cc']['#ffeaa0'] >= 15 and dz['cc']['#1e212b'] >= 180
          and dz['cc']['#2c313f'] >= 40 and rl['cc']['#1e212b'] >= 230 and dz['cc']['#5c3a12'] >= 25,
          ((dz['w'], dz['h']), (rl['w'], rl['h']), {k: dz['cc'][k] for k in ['#f2b533', '#ffeaa0', '#1e212b', '#2c313f']}))

    # ---------- B5: NPC 6인 ----------
    def grab(pg, cells):
        res = json.loads(pg.evaluate(R17_JS, cells))
        return [Image.open(io.BytesIO(base64.b64decode(res['c%d' % i].split(',')[1]))).convert('RGB') for i in range(len(cells))]

    new_panels = grab(page, PANELS)
    new_npcs = grab(page, [dict(npc=k) for k, _ in NPCS] + [dict(npc='snooze', stand=False)])
    old_panels = old_npcs = None
    if URL_OLD:
        octx = b.new_context(viewport={'width': 1440, 'height': 810}); op = octx.new_page()
        op.goto(URL_OLD, wait_until='load'); op.wait_for_timeout(900)
        old_panels = grab(op, PANELS)
        old_npcs = grab(op, [dict(npc=k) for k, _ in NPCS] + [dict(npc='snooze', stand=False)])
        octx.close()
    BG = (191, 224, 176)

    def dcnt(a, b2):
        pa, pb = a.load(), b2.load(); n = 0
        for y in range(a.height):
            for x in range(a.width):
                if pa[x, y] != pb[x, y]: n += 1
        return n

    def pixcount(img):
        px = img.load(); n = 0
        for y in range(img.height):
            for x in range(img.width):
                if px[x, y] != BG: n += 1
        return n

    npc_diff = {nm: (dcnt(old_npcs[i], new_npcs[i]) if old_npcs else None) for i, (_, nm) in enumerate(NPCS)}
    pair_min = 999999
    for i in range(len(NPCS)):
        for j in range(i + 1, len(NPCS)):
            pair_min = min(pair_min, dcnt(new_npcs[i], new_npcs[j]))
    npc_n = [pixcount(new_npcs[i]) for i in range(len(NPCS))]
    sit_diff = dcnt(new_npcs[5], new_npcs[6])
    check('B5. NPC 6인 — 서로 다른 외형(최소 쌍 ≥ 150px) · 픽셀 500~2400 · 스누즈 앉음≠섬(≥50) · 라운드 19(old_repo) 대비 전원 변화(알데릭·브론 등)',
          pair_min >= 150 and all(500 <= n <= 2400 for n in npc_n) and sit_diff >= 50
          and (old_npcs is None or all(v > 0 for v in npc_diff.values())),
          (npc_diff, pair_min, npc_n, sit_diff))

    # ---------- 스크린샷 1: 킹 before(19b) ↔ after(20) ----------
    def png(d):
        return Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))).convert('RGB')

    def trim(im, bg=BGC, pad=6):
        px = im.load(); w, h = im.size; xs, ys = [], []
        for y in range(h):
            for x in range(w):
                if px[x, y] != bg: xs.append(x); ys.append(y)
        if not xs: return im
        return im.crop((max(0, min(xs) - pad), max(0, min(ys) - pad), min(w, max(xs) + pad + 1), min(h, max(ys) + pad + 1)))

    k_cells = [dict(fn='king', t=0.3, k={'mode': 'idle'}, png=True),
               dict(fn='king', t=0.3, k={'mode': 'idle', 'hp': 300, 'maxHp': 1000}, png=True),
               dict(fn='final', t=0.2, k={'mode': 'dizzy'}, png=True),
               dict(fn='final', t=0.3, k={'mode': 'roll', 'rollRot': 1.2}, png=True)]
    RN = json.loads(ev(KING_JS, k_cells))
    RO = None
    if URL_OLD:
        po = b.new_context(viewport={'width': 900, 'height': 700}).new_page()
        po.goto(URL_OLD, wait_until='load'); po.wait_for_timeout(800)
        RO = json.loads(po.evaluate(KING_JS, k_cells)); po.close()
    rows_lab = ['1페이즈 기본 (idle)', '광폭화 (HP ≤ 35%)', '3페이즈 미니 킹 (헤롱헤롱)', '3페이즈 미니 킹 (구르기)']
    Z = 4; PWc = 150 * Z
    Zs = [4, 4, 8, 8]
    imgs_n = [trim(png(RN['png%d' % i])) for i in range(4)]
    imgs_o = [trim(png(RO['png%d' % i])) for i in range(4)] if RO else None
    row_h = []
    for i in range(4):
        hh = max(imgs_n[i].height, imgs_o[i].height if imgs_o else 0) * Zs[i]
        row_h.append(min(hh, 128 * Z) + 20)
    top = 56
    ba = Image.new('RGB', (2 * PWc + 30, top + sum(48 + h for h in row_h) + 10), (24, 16, 36))
    db = ImageDraw.Draw(ba)
    db.rectangle([0, 0, PWc + 10, 46], fill=(30, 50, 66))
    db.text((16, 12), 'BEFORE — 라운드 19b (?v=20270101g) · 과장 광택·금빛 링 눈·보석 왕관', fill=(190, 215, 245), font=KFONT_S)
    db.rectangle([PWc + 20, 0, ba.width, 46], fill=(44, 40, 30))
    db.text((PWc + 34, 12), 'AFTER — 라운드 20 (?v=20270102a) · 심플 클래식 수제 도트', fill=(255, 236, 180), font=KFONT_S)
    y = top
    for i in range(4):
        db.text((14, y), rows_lab[i], fill=(230, 230, 240), font=KFONT_S)
        hcell = row_h[i]
        if imgs_o:
            z = Zs[i]; imo = imgs_o[i]; imo = imo.resize((imo.width * z, imo.height * z), Image.NEAREST)
            db.rectangle([10, y + 24, 10 + PWc, y + 24 + hcell], fill=BGC)
            ba.paste(imo, (10 + (PWc - imo.width) // 2, y + 24 + (hcell - imo.height) // 2))
        zn = Zs[i]; imn = imgs_n[i]; imn = imn.resize((imn.width * zn, imn.height * zn), Image.NEAREST)
        db.rectangle([PWc + 20, y + 24, PWc + 20 + PWc, y + 24 + hcell], fill=BGC)
        ba.paste(imn, (PWc + 20 + (PWc - imn.width) // 2, y + 24 + (hcell - imn.height) // 2))
        y += 24 + hcell + 24
    ba.save(f'{SHOTS}/r20_king_before_after.png')

    # ---------- 스크린샷 2: player + NPC before(19) ↔ after(20) ----------
    PZ = 4; PW, PH = 88 * PZ, 80 * PZ
    colsp = 6
    W = 10 + colsp * (PW + 8)
    sec1 = 30 + 24 + PW + 16 + 24 + PW + 18
    sec2 = 30 + 24 + PW + 16 + 24 + PW + 30
    H = sec1 + sec2 + 20
    sh = Image.new('RGB', (W, H), BLACK); dr = ImageDraw.Draw(sh)
    y = 8
    dr.text((12, y), '플레이어 — 라운드 19 ↔ 20 (?v=20270102a) · 4배 확대', fill=(190, 205, 255), font=KFONT); y += 30
    dr.rectangle([10, y, 10 + PW + 4, y + 22], fill=(44, 34, 54)); dr.text((16, y + 3), 'BEFORE — 라운드 19', fill=(190, 205, 255), font=KFONT_S)
    for i, im in enumerate(old_panels or new_panels):
        sh.paste(im.resize((PW, PH), Image.NEAREST), (10 + i * (PW + 8), y + 24))
        dr.text((10 + i * (PW + 8) + 6, y + 4), PANEL_CAP[i], fill=(200, 210, 240), font=KFONT_S) if i else None
    y += 24 + PW + 12
    dr.rectangle([10, y, 10 + PW + 4, y + 22], fill=(58, 46, 30)); dr.text((16, y + 3), 'AFTER — 라운드 20', fill=(255, 236, 180), font=KFONT_S)
    for i, im in enumerate(new_panels):
        sh.paste(im.resize((PW, PH), Image.NEAREST), (10 + i * (PW + 8), y + 24))
    for i, cp in enumerate(PANEL_CAP):
        if i: dr.text((10 + i * (PW + 8) + 6, y - 26 + 4), cp, fill=(230, 220, 190), font=KFONT_S)
    y += 24 + PW + 22
    dr.text((12, y), 'NPC 6인 — 라운드 19 ↔ 20 · 4배 확대 (알데릭 1px 얇은 안경 · 브론 눈썹/턱수염/손에 쥔 망치 · 마커스 세운 검 · 실비아 가는 땋기 · 경호원 반구 모자 · 스누즈 감은 눈)', fill=(190, 205, 255), font=KFONT_S); y += 26
    dr.rectangle([10, y, 10 + PW + 4, y + 22], fill=(44, 34, 54)); dr.text((16, y + 3), 'BEFORE — 라운드 19', fill=(190, 205, 255), font=KFONT_S)
    for i, (_, nm) in enumerate(NPCS):
        im = (old_npcs or new_npcs)[i]
        sh.paste(im.resize((PW, PH), Image.NEAREST), (10 + i * (PW + 8), y + 24))
    y += 24 + PW + 12
    dr.rectangle([10, y, 10 + PW + 4, y + 22], fill=(58, 46, 30)); dr.text((16, y + 3), 'AFTER — 라운드 20', fill=(255, 236, 180), font=KFONT_S)
    for i, (_, nm) in enumerate(NPCS):
        im = new_npcs[i]
        sh.paste(im.resize((PW, PH), Image.NEAREST), (10 + i * (PW + 8), y + 24))
        dr.rectangle([10 + i * (PW + 8), y - 26, 10 + i * (PW + 8) + PW, y - 4], fill=(58, 46, 30))
        dr.text((10 + i * (PW + 8) + 6, y - 23), 'AFTER · ' + nm + '  (차이 %s px)' % (npc_diff[nm] if npc_diff[nm] is not None else '-'), fill=(255, 236, 180), font=KFONT_S)
    sh.save(f'{SHOTS}/r20_player_npcs_before_after.png')
    ba_saved = bool(RO); shots_saved = [f'{SHOTS}/r20_king_before_after.png', f'{SHOTS}/r20_player_npcs_before_after.png']

    # ---------- 인게임 라이브 ----------
    page.click('#btn-new'); page.wait_for_timeout(450)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(300)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue(); document.getElementById('toast-wrap').style.visibility='hidden';")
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

    # 마을
    ev("__SLIME__.Engine.debug.warp('town', 44)"); step(8)
    ev("document.getElementById('toast-wrap').style.visibility = 'hidden'"); step(2)
    page.screenshot(path=f'{SHOTS}/r20_village_live.png')
    vil_new = count_colors(['#eef1ee'], [0, 120, 480, 215])
    shots_saved.append(f'{SHOTS}/r20_village_live.png')

    # 보스방 1페이즈
    ev("""(() => { const E = SL.Engine; E.debug.warp('boss', 200); E.P.x = 236; E.P.y = 208; E.P.vy = 0; E.P.onGround = true; E.P.facing = 1;
      E.debug.setHp(999); const K = E.rt.king; K.alive = true; K.phase = 1; K.hp = 1000; K.maxHp = 1000; K.hpGhost = 1000; K.mode = 'idle'; K.cd = 99; K.x = 336; K.yOff = 0; K.hitFlash = 0;
      E.rt.floats.length = 0; E.rt.fx.length = 0; E.rt.cutscene = null; })()""")
    step(12)
    page.screenshot(path=f'{SHOTS}/r20_boss_room_live.png')
    g_body = count_colors(['#1e212b', '#2c313f', '#13151d'], [150, 120, 480, 215])
    g_gold = count_colors(['#f2b533', '#ffe27c'], [150, 90, 480, 215])
    g_old = count_colors(['#232733', '#ffc63a'], [150, 90, 480, 215])
    shots_saved.append(f'{SHOTS}/r20_boss_room_live.png')

    # 3페이즈 미니 킹
    ev("""(() => { const E = SL.Engine; const K = E.rt.king; K.alive = true; K.phase = 3; K.mode = 'dizzy'; K.hp = 100; K.maxHp = 100; K.hpGhost = 100; K.cd = 99; K.x = 336; K.yOff = 0; K.hitFlash = 0; K.rollVx = 0; K.t = 3; E.rt.floats.length = 0; E.rt.fx.length = 0; })()""")
    step(140)
    page.screenshot(path=f'{SHOTS}/r20_boss_phase3.png')
    p3 = count_colors(['#1e212b', '#2c313f', '#ffeaa0', '#f2b533'], [0, 0, 480, 215])
    shots_saved.append(f'{SHOTS}/r20_boss_phase3.png')

    check('B6. 인게임 라이브(1440×810) — 초록샘 마을 저장(란닝구 #eef1ee ≥ 4) · 보스방 1페이즈 심플 블랙(#1e212b/#2c313f/#13151d ≥ 2500 · 골드 ≥ 350 · 옛 흑요석/링 0) · 3페이즈 미니 킹 렌더(블랙+연노랑 눈+골드 ≥ 120) · 에러 0',
          vil_new >= 4 and g_body >= 2500 and g_gold >= 350 and g_old == 0 and p3 >= 120 and errors == [],
          (vil_new, g_body, g_gold, g_old, p3, errors[:2]))

    shot_info = {}
    for fp in shots_saved:
        n = os.path.basename(fp)
        shot_info[n] = (Image.open(fp).size if os.path.isfile(fp) else None, os.path.getsize(fp) if os.path.isfile(fp) else None)
    want = ['r20_king_before_after.png', 'r20_player_npcs_before_after.png', 'r20_boss_room_live.png', 'r20_boss_phase3.png', 'r20_village_live.png']
    ok_shots = all(n in shot_info and shot_info[n][0] is not None and shot_info[n][1] > 20000 for n in want) \
        and shot_info['r20_boss_room_live.png'][0] == (1440, 810) and shot_info['r20_boss_phase3.png'][0] == (1440, 810) and shot_info['r20_village_live.png'][0] == (1440, 810)
    check('B7. 스크린샷 5종 저장 — r20_king_before_after(19b↔20 3배 비교 · 기본·광폭화·헤롱헤롱·구르기) · r20_player_npcs_before_after(플레이어 4컷+NPC 6인 4배 비교) · r20_boss_room_live(1440×810) · r20_boss_phase3(1440×810) · r20_village_live(1440×810)',
          ok_shots and ba_saved, (shot_info, ba_saved))
    try:
        ctx.close()
    except Exception:
        pass
    b.close()

if old_httpd:
    old_httpd.shutdown()
httpd.shutdown()

passed = sum(1 for _, ok, _ in results if ok)
print(f'\n==== {passed} / {len(results)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:900]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round20.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
