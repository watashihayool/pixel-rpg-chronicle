#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2027-01-02 라운드 21 (?v=20270102b)
「캐릭터·NPC 6인 전면 재설계 — 작은 세로 타원 눈 · 비대칭 가르마 레이어드 헤어 · 새 몸통·옷·모션」 검증

 A. 정적 검사
   A1  index.html 캐시 쿼리 ?v=20270102b 10곳 · 이전 ?v=20270102a 0곳 · 타이틀 0.2v · NB2 URL 유지
   A2  라운드 20 심플 블랙 킹 슬라임 100% 무변경 — R18 블록 sha256 · tools/r18/_r18_data.js sha256
   A3  파이프라인(tools/r17) ↔ art.js R17 데이터 완전 일치(43프레임 · 88×80 · (42,73) · 팔레트 7인) + 라운드 21 생성기 토큰
   A4  README 라운드 21 절 · tools/r17 README 라운드 21 메모 · 파이프라인 파일 존재
   A5  불변 — NB2 43×57 모듈 · BGM 2곡 · KING/ KING_FINAL 히트박스 · drawPlayer 11인자 · Fmt.floor1 · fullMaxHp
 B. 로컬 실행 (Playwright)
   B1  로컬 200 · 타이틀 · 콘솔/페이지 에러 0 · 실패 요청 0 · R17 API(43프레임)
   B2  새 플레이어 실측 — 작은 눈(흰 하이라이트 2px 이하 · 옛 큰 흰자 8px 아님) · 갈색 머리 3톤 · 흰 티 #fafaf6 · 줄무늬 반바지 #7398cc · 티 소매 존재
   B3  모션 — 대기 호흡·깜빡임 · 걷기 4프레임 상호 차이 · 평타/올려치기/스킬/점프/피격 변화 · 보호구 4색 장착 시 존재·민몸 0
   B4  NPC 6인 — 서로 다른 외형(최소 쌍 ≥150px) · 픽셀 500~2400 · 스누즈 앉음≠섬 · NPC별 핵심 색(판금·앞치마·조끼·물약·수염) 실측
   B5  인게임 라이브(1440×810) — 마을 · 초원 평타 임팩트 · 보스방(유지된 심플 블랙 킹 슬라임 #1e212b ≥ 2500 + 새 플레이어 #fafaf6 ≥ 40) · 에러 0
   B6  스크린샷 5종 저장 — r21_player_before_after · r21_npcs_before_after · r21_village_live · r21_meadow_combat_live · r21_boss_room_live
"""
import functools, http.server, os, socketserver, threading, json, sys, io, base64, hashlib
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
VER = '?v=20270102c'   # 라운드 22(?v=20270102c)에서 캐시 쿼리 갱신
R18_SHA = '77ce091d827bf60b0a98b3e7d0ce25be58175843ce33614df728702155ccee9a'
R18_DATA_SHA = '087c2c33256be9ce04b4298064dd3b79213f7f0cc17f56d946f6cdf92503ac5d'
results = []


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
r17_readme = open(os.path.join(ROOT, 'tools', 'r17', 'README.md'), encoding='utf-8').read()

check('A1. index.html 캐시 쿼리 ?v=20270102c 10곳(라운드 22에서 갱신) · 이전 ?v=20270102b 0곳 · 타이틀 「모험의 숲 RPG 0.2v」 · NB2 URL ?v=20261229r 유지',
      index_html.count(VER) == 10 and '?v=20270102b' not in index_html and '<title>모험의 숲 RPG 0.2v</title>' in index_html
      and "assets/sprites/nb2/' + name + '.png?v=20261229r'" in art, index_html.count(VER))

i0 = art.index('const R18 = '); i1 = art.index('/* ---------- 보스 페이즈', i0)
r18_sha = hashlib.sha256(art[i0:i1].encode('utf-8')).hexdigest()
r18_data = open(os.path.join(ROOT, 'tools', 'r18', '_r18_data.js'), encoding='utf-8').read()
r18_data_sha = hashlib.sha256(r18_data.encode('utf-8')).hexdigest()
check('A2. 라운드 20 심플 블랙 킹 슬라임 100% 무변경 — R18 블록 sha256 == 라운드 20 · _r18_data.js sha256 == 라운드 20(97,227B) · 팔레트 17키×2',
      r18_sha == R18_SHA and r18_data_sha == R18_DATA_SHA and len(r18_data) == 97227
      and all(k in art for k in ['"O":"#08090f"', '"D":"#13151d"', '"B":"#1e212b"', '"L":"#2c313f"', '"h":"#77819a"', '"Y":"#f2b533"', '"G":"#5c3a12"', '"R":"#b82339"'])
      and art.count('"pal":{"k":{') == 1,
      (r18_sha[:16], r18_data_sha[:16], len(r18_data)))

sys.path.insert(0, os.path.join(ROOT, 'tools', 'r17'))
import export as R17EXP          # noqa: E402
from player_pal import PAL as PPAL   # noqa: E402
pf = R17EXP.build_player_frames(); nf = R17EXP.build_npc_frames()
pipe_frames = {}; pipe_frames.update(pf); pipe_frames.update(nf)
j0 = art.index('const R17 = ') + len('const R17 = ')
j1 = art.index(';\n', j0)
art_r17 = json.loads(art[j0:j1])
sync_ok = (art_r17['frames'] == pipe_frames and art_r17['W'] == 88 and art_r17['H'] == 80 and art_r17['AX'] == 42 and art_r17['AY'] == 73
           and len(pipe_frames) == 43 and list(art_r17['pal'].keys()) == ['player', 'weapon', 'smith', 'loot', 'potion', 'snooze', 'guard'])
src = {f: open(os.path.join(ROOT, 'tools', 'r17', f), encoding='utf-8').read() for f in ['player_head.py', 'player_rig.py', 'player_poses.py', 'npc_rig.py']}
gen_ok = (all(k in src['player_head.py'] for k in ['LOCKS_P', 'AHOGE_P', 'FRINGE_P = {', 'TAIL = {', 'EYE_NEAR = ', 'EYE_NEAR_FOCUS', 'def build_head('])
          and all(k in src['player_rig.py'] for k in ['def make_shorts(', 'def make_helmet(', 'def selout(', 'def shade_torso(', 'int(round(lean * t))', 'BOOT = ', 'SNEAKER = '])
          and all(k in src['npc_rig.py'] for k in ['def npc_head_blinkable(', 'def add_beard(', 'def _ring(', 'def _snooze_hat(', 'def _spear(', 'def _fin(', 'hx, hy = 46, 45'])
          and 'WALK = [' in src['player_poses.py'])
check('A3. 파이프라인(tools/r17) ↔ art.js 완전 일치(43프레임 · 88×80 (42,73) · 팔레트 7인) + 라운드 21 생성기(3/4 실루엣 LOCKS/AHOGE · 작은 눈 · make_shorts · 소매 팔 · _ring 안경 · add_beard · _snooze_hat · _spear)',
      sync_ok and gen_ok, (sync_ok, gen_ok, len(pipe_frames)))

tools_files = sorted(os.listdir(os.path.join(ROOT, 'tools', 'r17')))
tools_ok = all(f in tools_files for f in ['player_head.py', 'player_rig.py', 'player_poses.py', 'player_pal.py', 'player_club.py', 'npc_rig.py', 'npc_pal.py',
                                           'r17lib.py', 'export.py', 'apply_to_repo.py', 'tail_template.js', 'README.md'])
check('A4. README 라운드 21 절(?v=20270102b · 전면 재설계 내역 · 검증) · tools/r17 README 라운드 21 메모 · 파이프라인 12파일 존재',
      '## 2027-01-02 라운드 21' in readme and '?v=20270102b' in readme and '라운드 21 메모' in r17_readme and tools_ok,
      ('## 2027-01-02 라운드 21' in readme, '라운드 21 메모' in r17_readme, tools_ok))

inv_ok = ('W: 43, H: 57, AX: 19, FOOT_ROW: 56, SCALE: 1' in art and 'function drawPlayer(ctx, P, t, hasWeapon, attackAnim, skillAnim, hurtAnim, invulnBlink, camX, pal, armor) {' in art
          and 'king: 1.8,' in cfg and 'const KING_FINAL = {' in cfg and 'w: 26, h: 26, dizzyH: 22,' in cfg
          and 'return Math.floor(v * 10 + 1e-9) / 10;' in cfg and 'function fullMaxHp() { return playerStats().hpMax; }' in eng
          and sorted(os.listdir(os.path.join(ROOT, 'assets', 'audio'))) == ['bgm_green_spring_village.mp3', 'bgm_king_slime_boss.mp3']
          and 'const R17_T_ATK = [0.06, 0.15, 0.25, 0.46, 0.74];' in art and 'const R17_T_SKL = [0.22, 0.34, 0.48, 0.68, 0.86];' in art
          and 'function r17DrawFrame(ctx, frName, sx, footY, flip, armor, hasWeapon) {' in art and '라운드 17' in rnd)
check('A5. 불변 — NB2 43×57 모듈 · BGM 2곡 · KING 101×79 / KING_FINAL 26×26 히트박스 · drawPlayer 11인자 · Fmt.floor1 · fullMaxHp · R17 렌더러/타이밍',
      inv_ok, inv_ok)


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

errors, fails = [], []
CELLS_JS = """(cells) => {
  const A = SL.Art, W = 88, H = 80, OX = 42, OY = 73;
  const out = {};
  cells.forEach((c, idx) => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    x.fillStyle = '#bfe0b0'; x.fillRect(0, 0, W, H);
    if (c.npc) A.drawNpc(x, c.npc, OX, OY, c.t || 0.4, { stand: c.stand !== false });
    else A.drawPlayer(x, Object.assign({ x: OX, y: OY, facing: 1, onGround: true, moving: false, animT: 0.3 }, c.P || {}), c.t != null ? c.t : 0.3, c.weapon !== false, c.atk || 0, c.skl || 0, c.hurt || 0, false, 0, null, c.armor || null);
    out['c' + idx] = cv.toDataURL('image/png');
  });
  return JSON.stringify(out);
}"""

BG = (191, 224, 176)
NPCS = [('weapon', '마커스'), ('smith', '브론'), ('loot', '알데릭'), ('potion', '실비아'), ('guard', '경호원'), ('snooze', '스누즈')]
ARMOR = {'head': 1, 'body': 1, 'legs': 1, 'feet': 1}

with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1440, 'height': 810})
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    ev = lambda js, arg=None: page.evaluate(js) if arg is None else page.evaluate(js, arg)
    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1000)

    info = json.loads(ev("JSON.stringify({ frames: Object.keys(SL.Art.R17.frames).length, W: SL.Art.R17.W, H: SL.Art.R17.H, AX: SL.Art.R17.AX, AY: SL.Art.R17.AY, pal: Object.keys(SL.Art.R17.pal), pkeys: Object.keys(SL.Art.R17.pal.player).length })"))
    check('B1. 로컬 HTTP 200 · 타이틀 「모험의 숲 RPG 0.2v」 · 콘솔/페이지 에러 0 · 실패 요청 0 · R17 API(43프레임 · 88×80 (42,73) · 팔레트 7인 · player 색 50키 이상)',
          resp.status == 200 and page.title() == '모험의 숲 RPG 0.2v' and errors == [] and fails == []
          and info['frames'] == 43 and (info['W'], info['H'], info['AX'], info['AY']) == (88, 80, 42, 73)
          and info['pal'] == ['player', 'weapon', 'smith', 'loot', 'potion', 'snooze', 'guard'] and info['pkeys'] >= 50,
          (resp.status, info, errors[:2], fails[:2]))

    def grab(cells):
        res = json.loads(ev(CELLS_JS, cells))
        return [Image.open(io.BytesIO(base64.b64decode(res['c%d' % i].split(',')[1]))).convert('RGB') for i in range(len(cells))]

    def cnt(img, hexcol, tol=2):
        c = tuple(int(hexcol[i:i + 2], 16) for i in (1, 3, 5))
        px = img.load(); n = 0
        for y in range(img.height):
            for x in range(img.width):
                q = px[x, y]
                if all(abs(q[i] - c[i]) <= tol for i in range(3)):
                    n += 1
        return n

    def dcnt(a, b2):
        pa, pb = a.load(), b2.load(); n = 0
        for y in range(a.height):
            for x in range(a.width):
                if pa[x, y] != pb[x, y]: n += 1
        return n

    idle, walk0, atk, armored = grab([dict(P={}, t=0.3), dict(P={'moving': True, 'animT': 0.18}), dict(P={'attackKind': 'over'}, atk=0.22 * 0.75, t=0.3), dict(P={}, armor=ARMOR, t=0.3)])
    ci = {h: cnt(idle, h) for h in ['#ffffff', '#6a4126', '#fafaf6', '#7398cc', '#eef1ee', '#f0bc7c', '#3d5c8c']}
    ca = {h: cnt(armored, h) for h in ['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8']}
    check('B2. 새 플레이어 실측 — 작은 눈(흰 하이라이트 #ffffff ≤ 2px, 옛 큰 흰자 8px 아님) · 갈색 머리(#6a4126 ≥ 80) · 흰 티(#fafaf6 ≥ 40 · 소프트 셰이드 #eef1ee ≥ 10) · 줄무늬 반바지(#7398cc ≥ 20 · 데님 셀아웃 #3d5c8c ≥ 3) · 작은 헤어 광택(#f0bc7c == 3)',
          ci['#ffffff'] <= 2 and ci['#6a4126'] >= 80 and ci['#fafaf6'] >= 40 and ci['#eef1ee'] >= 10 and ci['#7398cc'] >= 20 and ci['#3d5c8c'] >= 3 and ci['#f0bc7c'] == 3,
          ci)
    check('B3a. 보호구 4종 풀장착 실측 — 안전모 #f4c63c ≥ 30 · 조끼 #f08a2c ≥ 30 · 청바지 #46618e ≥ 30 · 운동화 #f2f0e8 ≥ 15',
          ca['#f4c63c'] >= 30 and ca['#f08a2c'] >= 30 and ca['#46618e'] >= 30 and ca['#f2f0e8'] >= 15, ca)

    # 모션 — 걷기 4 · 대기 3 · 공격/스킬/점프/피격
    mot = grab([dict(P={}, t=1.5), dict(P={}, t=0.3), dict(P={}, t=2.65), dict(P={'moving': True, 'animT': 0.05}), dict(P={'moving': True, 'animT': 0.15}),
                dict(P={'moving': True, 'animT': 0.25}), dict(P={'moving': True, 'animT': 0.35}), dict(P={'attackKind': 'over'}, atk=0.22 * 0.75, t=0.3),
                dict(P={'attackKind': 'rise'}, atk=0.22 * 0.55, t=0.3), dict(P={}, skl=0.42 * 0.5, t=0.3), dict(P={'onGround': False, 'vy': -260}, t=0.3), dict(P={}, t=0.3, hurt=0.2)])
    wd = [dcnt(mot[3], mot[4]), dcnt(mot[4], mot[5]), dcnt(mot[5], mot[6])]
    check('B4. 모션 — 대기 호흡·깜빡임 변화 · 걷기 4프레임 인접 차이 모두 ≥ 30px · 평타 over≠rise · 스킬·점프·피격 변화',
          dcnt(mot[0], mot[1]) > 10 and dcnt(mot[0], mot[2]) > 10 and min(wd) >= 30
          and dcnt(mot[7], mot[8]) > 30 and dcnt(mot[0], mot[9]) > 30 and dcnt(mot[0], mot[10]) > 30 and dcnt(mot[0], mot[11]) > 30,
          (dcnt(mot[0], mot[1]), dcnt(mot[0], mot[2]), wd, dcnt(mot[7], mot[8])))

    npc_imgs = grab([dict(npc=k) for k, _ in NPCS] + [dict(npc='snooze', stand=False)])
    pair_min = min(dcnt(npc_imgs[i], npc_imgs[j]) for i in range(6) for j in range(i + 1, 6))
    pixn = [sum(1 for y in range(80) for x in range(88) if npc_imgs[i].getpixel((x, y)) != BG) for i in range(6)]
    sit_diff = dcnt(npc_imgs[5], npc_imgs[6])
    mk = {'마커스': cnt(npc_imgs[0], '#b9bcc4'), '브론 올리브': cnt(npc_imgs[1], '#8d8041'), '브론 앞치마': cnt(npc_imgs[1], '#7a5230'),
          '알데릭 조끼': cnt(npc_imgs[2], '#c8742e'), '알데릭 셔츠': cnt(npc_imgs[2], '#f0e6bf'), '실비아 원피스': cnt(npc_imgs[3], '#8d8041'),
          '실비아 블라우스': cnt(npc_imgs[3], '#f4ecd0'), '실비아 물약': cnt(npc_imgs[3], '#3956b0'), '스누즈 로브': cnt(npc_imgs[5], '#4b6b94'), '스누즈 수염': cnt(npc_imgs[5], '#eef1f6')}
    check('B5. NPC 6인 — 서로 다른 외형(최소 쌍 ≥150px) · 픽셀 500~2400 · 스누즈 앉음≠섬(≥100) · 핵심 색(마커스 판금 · 브론 올리브/앞치마 · 알데릭 조끼/셔츠 · 실비아 원피스/블라우스/물약 · 스누즈 로브/수염)',
          pair_min >= 150 and all(500 <= n <= 2400 for n in pixn) and sit_diff >= 100
          and mk['마커스'] >= 30 and mk['브론 올리브'] >= 20 and mk['브론 앞치마'] >= 10 and mk['알데릭 조끼'] >= 30 and mk['알데릭 셔츠'] >= 10
          and mk['실비아 원피스'] >= 30 and mk['실비아 블라우스'] >= 15 and mk['실비아 물약'] >= 3 and mk['스누즈 로브'] >= 150 and mk['스누즈 수염'] >= 20,
          (pair_min, pixn, sit_diff, mk))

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
        return json.loads(ev("""([cols, reg, tol]) => { const x = document.getElementById('game').getContext('2d'); const d = x.getImageData(0, 0, 480, 270).data;
          const want = cols.map(h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
          const x0 = reg ? Math.max(0, Math.floor(reg[0])) : 0, y0 = reg ? Math.max(0, Math.floor(reg[1])) : 0, x1 = reg ? Math.min(479, Math.ceil(reg[2])) : 479, y1 = reg ? Math.min(269, Math.ceil(reg[3])) : 269;
          const out = {}; cols.forEach(h => out[h] = 0);
          for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const i = (yy * 480 + xx) * 4;
            for (let k = 0; k < want.length; k++) { const w = want[k]; if (Math.abs(d[i] - w[0]) <= tol && Math.abs(d[i + 1] - w[1]) <= tol && Math.abs(d[i + 2] - w[2]) <= tol) { out[cols[k]]++; break; } } }
          return JSON.stringify(out); }""", [colors, region, tol]))

    ev("__SLIME__.Engine.debug.warp('town', 176)"); step(8)
    ev("document.getElementById('toast-wrap').style.visibility = 'hidden'"); step(2)
    page.screenshot(path=f'{SHOTS}/r21_village_live.png')
    vil = count_colors(['#fafaf6', '#7398cc', '#b9bcc4', '#7a5230', '#c8742e', '#3956b0'], [0, 120, 480, 215])

    ev("""(() => { const E = SL.Engine; E.debug.warp('meadow', 175); E.P.x = 170; E.P.y = 208; E.P.vy = 0; E.P.onGround = true; E.P.facing = 1; E.P.attackCd = 0; E.P.skillCd = 0; E.P.attackSeq = 0; E.P.lastAttackAt = 0; E.P.attackAnim = 0; E.P.skillAnim = 0; E.P.hurtAnim = 0; E.P.landT = 0;
      const w = E.debug.giveStick(); E.debug.weaponStats(w.uid, { critRate: 100 }); E.setEquip(w.uid);
      const g = E.rt.monsters.green_A; g.alive = true; g.hp = 388; g.maxHp = 388; g.hpGhost = 388; g.x = 214; g.homeX = 214; g.state = 'idle'; g.vx = 0; g.cd = 999; g.jy = 0; g.knockT = 0; g.knockVx = 0; g.hitFlash = 0;
      E.rt.floats.length = 0; E.rt.fx.length = 0; })()""")
    step(5)
    ev("(() => { const E = SL.Engine; const r = Math.random; Math.random = () => 0.0; E.P.attackCd = 0; E.attack(); Math.random = r; })()")
    step(6)
    page.screenshot(path=f'{SHOTS}/r21_meadow_combat_live.png')
    mead = count_colors(['#fafaf6', '#7398cc'], [0, 130, 480, 215])

    ev("""(() => { const E = SL.Engine; E.debug.warp('boss', 200); E.P.x = 236; E.P.y = 208; E.P.vy = 0; E.P.onGround = true; E.P.facing = 1;
      E.debug.setHp(999); const K = E.rt.king; K.alive = true; K.phase = 1; K.hp = 1000; K.maxHp = 1000; K.hpGhost = 1000; K.mode = 'idle'; K.cd = 99; K.x = 336; K.yOff = 0; K.hitFlash = 0;
      E.rt.floats.length = 0; E.rt.fx.length = 0; E.rt.cutscene = null; })()""")
    step(14)
    page.screenshot(path=f'{SHOTS}/r21_boss_room_live.png')
    boss_king = sum(count_colors(['#1e212b', '#2c313f', '#13151d'], [150, 120, 480, 215]).values())
    boss_gold = sum(count_colors(['#f2b533', '#ffe27c'], [150, 90, 480, 215]).values())
    boss_pl = count_colors(['#fafaf6'], [100, 120, 300, 215])['#fafaf6']
    check('B6. 인게임 라이브(1440×810) — 마을(플레이어·NPC 새 팔레트 존재) · 초원 평타 임팩트(플레이어 #fafaf6/#7398cc > 0) · 보스방(유지된 심플 블랙 킹 #1e212b/#2c313f/#13151d ≥ 2500 · 골드 ≥ 350 · 새 플레이어 #fafaf6 ≥ 40) · 에러 0',
          all(v > 0 for v in vil.values()) and mead['#fafaf6'] > 0 and mead['#7398cc'] > 0 and boss_king >= 2500 and boss_gold >= 350 and boss_pl >= 40 and errors == [],
          (vil, mead, boss_king, boss_gold, boss_pl, errors[:2]))

    shot_info = {}
    for f in ['r21_player_before_after.png', 'r21_npcs_before_after.png', 'r21_village_live.png', 'r21_meadow_combat_live.png', 'r21_boss_room_live.png']:
        fp = os.path.join(SHOTS, f)
        shot_info[f] = (Image.open(fp).size if os.path.isfile(fp) else None, os.path.getsize(fp) if os.path.isfile(fp) else None)
    live_ok = all(n in shot_info and shot_info[n][0] is not None and shot_info[n][1] > 20000 for n in shot_info)
    check('B7. 스크린샷 5종 저장 — r21_player_before_after(20↔21 4배 · 대기·걷기·평타·풀장착) · r21_npcs_before_after(NPC 6인 4배 비교) · r21_village_live · r21_meadow_combat_live · r21_boss_room_live (라이브 3종 1440×810)',
          live_ok and shot_info['r21_village_live.png'][0] == (1440, 810) and shot_info['r21_meadow_combat_live.png'][0] == (1440, 810) and shot_info['r21_boss_room_live.png'][0] == (1440, 810),
          shot_info)
    try:
        ctx.close()
    except Exception:
        pass
    b.close()

httpd.shutdown()

passed = sum(1 for _, ok, _ in results if ok)
print(f'\n==== {passed} / {len(results)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:900]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round21.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
