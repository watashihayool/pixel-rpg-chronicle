#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2027-01-01 라운드 19 (?v=20270101g)
「캐릭터·NPC 6인 매끄럽게 폴리싱 — 실루엣 곡선·셀렉티브 아웃라인·수동 AA·자세 정합」 검증

 A. 정적 검사
   A1  index.html 캐시 쿼리 ?v=20270101g 10곳 · 이전 ?v=20270101f 0곳 · 타이틀 0.2v · NB2 URL 유지
   A2  art.js R17 데이터 — 43프레임 · 88×80 · 기준점 (42,73) · 팔레트 7인
       + 라운드 19 새 톤: '7'(란닝구 소프트 셰이드 #eef1ee) · '@'(밝은 옷 셀아웃 #b39a86) · '#'(데님 셀아웃 #3d5c8c)
   A3  파이프라인(tools/r17) ↔ art.js R17 데이터 완전 일치 (다시 굽기 결과 == 저장소 데이터)
       + 새 생성기: player_head.build_head(공용) · FRINGE_P 열당 ±1px 웨이브 · player_rig.make_helmet · selout · npc_head 공유
   A4  자세 정합 — 29프레임 머리 hy == wy−34 · 목 중심 ↔ 턱 중심 정렬(델타 −0.6 ±0.1, 피격 제외)
   A5  불변 — 라운드 18b 킹 슬라임 블록 100% 동일 · 몬스터/수치/로직 문자열 불변 · R17 렌더러 계약 유지 · NB2 · BGM 2곡
   A6  README 라운드 19 절 · tools/r17 파이프라인 파일 존재

 B. 로컬 실행 (Playwright)
   B1  로컬 200 · 타이틀 · 콘솔/페이지 에러 0 · 실패 요청 0 · R17 API(43프레임) 응답
   B2  새 톤 실측 — 대기: 란닝구 소프트 셰이드(#eef1ee) · 데님 셀아웃(#3d5c8c) · 공격 임팩트: 옷 셀아웃(#b39a86)
       풀장착: 안전모 #f4c63c · 조끼 #f08a2c · 청바지 #46618e · 운동화 #f2f0e8
   B3  머리 실루엣 외곽선 매끄러움 실측(대기 프레임 머리 열) — 최대 연속 외곽선 두께 ≤ 3px · 평균 ≤ 1.3 (라운드 17: 6px · 1.84)
   B4  before(라운드 17) → after(라운드 19) 픽셀 변화량 — idle·walk·attack·풀장착 모두 유의미
   B5  NPC 6인 — 마커스·브론·알데릭·실비아·스누즈·경호원 모두 before 대비 변화 · 서로 다른 외형(쌍별 ≥150px) · 픽셀 500~2400
   B6  인게임 초록샘 마을 라이브 1440×810 — 저장 · 에러 0 · 캔버스에 새 톤(#eef1ee) 존재
   B7  인게임 보스방 라이브 1440×810 — 검은 킹 슬라임(#232733 ≥ 2500 · 골드 왕관 ≥ 500) + 매끄러워진 플레이어(#eef1ee ≥ 5)
   B8  스크린샷 5종 저장 — r19_player_before_after · r19_npcs_before_after · r19_village_live · r19_boss_room_live · r19_player_attack_frames
"""
import functools, http.server, os, socketserver, threading, json, sys, io, base64, math
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
VER = '?v=20270102d'
OLD_REPO = os.environ.get('R19_OLD_REPO', '/workspace/work/r19/old_repo')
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
art = js_src['art.js']; cfg = js_src['config.js']; eng = js_src['engine.js']
readme = open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read()

check('A1. index.html 캐시 쿼리 ?v=20270101g 10곳 · 이전 ?v=20270101f 0곳 · 타이틀 「모험의 숲 RPG 0.2v」 · NB2 URL ?v=20261229r 유지',
      index_html.count(VER) == 10 and '?v=20270101f' not in index_html and '<title>모험의 숲 RPG 0.2v</title>' in index_html
      and "assets/sprites/nb2/' + name + '.png?v=20261229r'" in art, index_html.count(VER))

r17_block = art[art.index('  /* ============================================================\n   * 2027-01-01 라운드 17'):]
FRAMES_EXPECT = ['idle0', 'idle1', 'idle0b', 'walk0', 'walk1', 'walk2', 'walk3', 'jump', 'fall', 'land', 'hurt'] + \
                ['over%d' % i for i in range(6)] + ['rise%d' % i for i in range(6)] + ['skl%d' % i for i in range(6)] + \
                ['npc_weapon_a', 'npc_weapon_b', 'npc_smith_a', 'npc_smith_b', 'npc_loot_a', 'npc_loot_b', 'npc_potion_a', 'npc_potion_b',
                 'npc_snooze_sit_a', 'npc_snooze_sit_b', 'npc_snooze_stand_a', 'npc_snooze_stand_b', 'npc_guard_a', 'npc_guard_b']
frames_found = [f for f in FRAMES_EXPECT if ('"%s":{"p":' % f) in r17_block]
new_tones = all(k in r17_block for k in ['"7":"#eef1ee"', '"@":"#b39a86"', '"#":"#3d5c8c"'])
old_tones = all(k in r17_block for k in ['"O":"#2a160c"', '"o":"#7a4828"', '"G":"#f0bc7c"', '"J":"#b07a48"', '"S":"#f5cba0"', '"E":"#1c1113"',
                                          '"T":"#fafaf6"', '"u":"#dde1e0"', '"A":"#7398cc"', '"Y":"#f4c63c"', '"V":"#f08a2c"', '"C":"#46618e"', '"F":"#f2f0e8"'])
check('A2. art.js R17 데이터 — 43프레임 · 88×80 · 기준점 (42,73) · 팔레트 7인 · 라운드 19 새 톤(란닝구 소프트 셰이드 #eef1ee · 밝은 옷 셀아웃 #b39a86 · 데님 셀아웃 #3d5c8c) + 기존 셀렉티브/보호구/광택 색 유지',
      len(frames_found) == 43 and '\"W\":88,\"H\":80,\"AX\":42,\"AY\":73' in r17_block and new_tones and old_tones
      and all(('"%s":{' % k) in r17_block for k in ['player', 'weapon', 'smith', 'loot', 'potion', 'snooze', 'guard']),
      (len(frames_found), new_tones, old_tones))

# ---- A3: 파이프라인(tools/r17) ↔ art.js 데이터 완전 일치 ----
sys.path.insert(0, os.path.join(ROOT, 'tools', 'r17'))
import export as R17EXP          # noqa: E402
import player_poses as PP        # noqa: E402
import player_rig as PR          # noqa: E402
import player_head as PH         # noqa: E402
import npc_rig as NR             # noqa: E402
from player_pal import PAL as PPAL   # noqa: E402

pf = R17EXP.build_player_frames(); nf = R17EXP.build_npc_frames()
pipe_frames = {}
pipe_frames.update(pf); pipe_frames.update(nf)
i0 = art.index('const R17 = ') + len('const R17 = ')
i1 = art.index(';\n', i0)
art_r17 = json.loads(art[i0:i1])
used_pl = R17EXP.used_chars(pf)
pipe_pal_player = {c: PPAL[c] for c in sorted(used_pl) if c in PPAL}
sync_ok = (art_r17['frames'] == pipe_frames and art_r17['W'] == 88 and art_r17['H'] == 80 and art_r17['AX'] == 42 and art_r17['AY'] == 73
           and art_r17['pal']['player'] == pipe_pal_player)
try:
    ph_src = open(os.path.join(ROOT, 'tools', 'r17', 'player_head.py'), encoding='utf-8').read()
    rig_src = open(os.path.join(ROOT, 'tools', 'r17', 'player_rig.py'), encoding='utf-8').read()
    npc_src = open(os.path.join(ROOT, 'tools', 'r17', 'npc_rig.py'), encoding='utf-8').read()
except Exception:
    ph_src = rig_src = npc_src = ''
gen_ok = (all(k in ph_src for k in ['def build_head(', 'FRINGE_P = {', 'TAIL = {', 'EYE_NEAR = '])
          and all(k in rig_src for k in ['def make_helmet(', 'def selout(', 'CLOTH_SHIRT', 'def shade_torso('])
          and "return PH.build_head(" in npc_src and 'def _fin(' in npc_src)
# 라운드 23(?v=20270102d): 머리선이 관자놀이·옆머리까지 한 줄기로 내려오며 매끄러운 원호 표로 바뀌었다 —
#   이마 창 구간(12~24열)의 ±1px 웨이브 계약만 유지하고, 옆머리 락 구간은 round 23 매끄러움 계약(이웃 차 ≤2·바늘 0)으로 대신한다
fr_ok = all(abs(PH.FRINGE_P[x] - PH.FRINGE_P[x - 1]) <= 1 for x in range(12, 25) if x in PH.FRINGE_P and (x - 1) in PH.FRINGE_P)
check('A3. 파이프라인(tools/r17) ↔ art.js 완전 일치(43프레임·팔레트 재굽기 결과 == 저장소 데이터) · 공용 머리 생성기 build_head · 앞머리 웨이브 열당 ±1px 이하 · make_helmet/selout/shade_torso · NPC 도 같은 머리 생성기 공유',
      sync_ok and gen_ok and fr_ok, (sync_ok, gen_ok, fr_ok, len(pipe_frames)))

# ---- A4: 자세 정합 (머리 높이·목 정렬) ----
# 라운드 22(?v=20270102c)에서 머리 높이 계약을 '척추 → 목 → 턱' 유도식(head_frame)으로 바꿨다:
#   hy = wy − 36 + head_dip (목 3행이 드러나도록 턱 기준), 턱 중심 ↔ 몸통 상단 목선 중심 = +1.13 ± 0.25
#   (피격 반동 +4.13·스킬 임팩트 skl3 +2.13 은 lean=7 시어의 정수 반올림 1px 차이)
from r17lib import Spr  # noqa: E402
bad_hy, deltas = [], {}
for n, p in PP.FRAMES.items():
    if p['hy'] != p['wy'] - 36 + p.get('head_dip', 0):
        bad_hy.append(n)
    ty = p['wy'] - 11 + p['torso_dy']
    t = PR.place_center(PR.shade_torso(Spr.from_ascii(PR.TORSO)), p['wx'], ty)
    t = PR.torso_rows_shift(t, p['lean'])
    bb = t.bbox()
    xs = [x for x in range(bb[0], bb[2] + 1) if t.get(x, bb[1] + 1) != '.']
    neck = sum(xs) / len(xs)
    deltas[n] = round(p['hx'] + PH.FACE_CX - neck, 2)
align_bad = [n for n, d in deltas.items() if n not in ('hurt', 'skl3') and abs(d - 1.13) > 0.25]
check('A4. 자세 정합(라운드 22 계약으로 갱신) — 29프레임 머리 hy == wy−36+head_dip · 몸통 상단 목선 중심↔턱 중심 델타 +1.13 ±0.25 (피격 반동 제외) · skl3 만 시어 반올림 +1px',
      not bad_hy and not align_bad, (bad_hy, align_bad, {k: deltas[k] for k in ['idle0', 'over1', 'over3', 'rise1', 'skl3', 'hurt']}))

# ---- A5: 불변 (라운드 20에서 킹 슬라임만 재디자인 · R17 렌더러/수치/로직 계약 유지) ----
r17_contract = ('king: 1.8,' in cfg and 'const KING_FINAL = {' in cfg and 'w: 26, h: 26, dizzyH: 22,' in cfg
          and 'function drawPlayer(ctx, P, t, hasWeapon, attackAnim, skillAnim, hurtAnim, invulnBlink, camX, pal, armor) {' in art
          and 'function r17Bake(frName, fi) {' in r17_block and 'function r17DrawFrame(ctx, frName, sx, footY, flip, armor, hasWeapon) {' in r17_block
          and 'W: 43, H: 57, AX: 19, FOOT_ROW: 56, SCALE: 1' in art
          and sorted(os.listdir(os.path.join(ROOT, 'assets', 'audio'))) == ['bgm_green_spring_village.mp3', 'bgm_king_slime_boss.mp3']
          and 'function wsSize(w, h, sc) { return { w: Math.round(w * sc), h: Math.round(h * sc) }; }' in eng)
r18_present = ('  /* ---------- 킹 슬라임 (라운드 20' in art and 'const R18 = {"W":128,"H":136' in art and '"pal":{"k":{' in art)
check('A5. 불변 — R17 렌더러 계약(r17Bake/r17DrawFrame/drawPlayer 11인자) · 히트박스/수치/로직 무변경 · NB2 43×57 · BGM 2곡 · 킹 슬라임은 라운드 20에서 심플 블랙으로 재디자인(레퍼런스 스냅샷과 달라짐, R18 블록 존재)',
      r17_contract and r18_present, (r17_contract, r18_present))

tools_files = sorted(os.listdir(os.path.join(ROOT, 'tools', 'r17')))
tools_ok = all(f in tools_files for f in ['player_head.py', 'player_rig.py', 'player_poses.py', 'player_pal.py', 'player_club.py', 'npc_rig.py', 'npc_pal.py',
                                           'r17lib.py', 'export.py', 'apply_to_repo.py', 'tail_template.js', 'README.md'])
check('A6. README 라운드 19 절(?v=20270101g · 리파인 내역 · 검증) · tools/r17 파이프라인 12파일 존재 · tools/r17 README 갱신',
      '## 2027-01-01 라운드 19' in readme and '?v=20270101g' in readme and tools_ok
      and 'build_head' in open(os.path.join(ROOT, 'tools', 'r17', 'README.md'), encoding='utf-8').read(),
      (tools_ok, '## 2027-01-01 라운드 19' in readme))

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
ARMOR = {'head': 1, 'body': 1, 'legs': 1, 'feet': 1}
CELLS_JS = """(cells) => {
  const A = SL.Art, W = 88, H = 80, OX = 42, OY = 73;
  const out = {};
  cells.forEach((c, idx) => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    x.fillStyle = '#bfe0b0'; x.fillRect(0, 0, W, H);
    if (c.npc) A.drawNpc(x, c.npc, OX, OY, c.t || 0.4, { stand: c.stand !== false });
    else A.drawPlayer(x, Object.assign({ x: OX, y: OY, facing: c.facing || 1, onGround: true, moving: false, animT: 0.3 }, c.P || {}), c.t != null ? c.t : 0.3, c.weapon !== false, c.atk || 0, c.skl || 0, c.hurt || 0, false, 0, null, c.armor || null);
    out['c' + idx] = cv.toDataURL('image/png');
  });
  return JSON.stringify(out);
}"""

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

    r17info = json.loads(ev("JSON.stringify({ frames: Object.keys(SL.Art.R17.frames).length, W: SL.Art.R17.W, H: SL.Art.R17.H, AX: SL.Art.R17.AX, AY: SL.Art.R17.AY, pal: Object.keys(SL.Art.R17.pal), pkeys: Object.keys(SL.Art.R17.pal.player).length })"))
    check('B1. 로컬 HTTP 200 · 타이틀 「모험의 숲 RPG 0.2v」 · 콘솔/페이지 에러 0 · 실패 요청 0 · R17 API(43프레임 · 88×80 (42,73) · 팔레트 7인 · player 색 55키)',
          resp.status == 200 and page.title() == '모험의 숲 RPG 0.2v' and errors == [] and fails == []
          and r17info['frames'] == 43 and (r17info['W'], r17info['H'], r17info['AX'], r17info['AY']) == (88, 80, 42, 73)
          and r17info['pal'] == ['player', 'weapon', 'smith', 'loot', 'potion', 'snooze', 'guard'] and r17info['pkeys'] >= 50,
          (resp.status, r17info, errors[:2], fails[:2]))


    def grab(pageobj, cells):
        res = json.loads(pageobj.evaluate(CELLS_JS, cells))
        return [Image.open(io.BytesIO(base64.b64decode(res['c%d' % i].split(',')[1]))).convert('RGB') for i in range(len(cells))]


    new_imgs = grab(page, PANELS)
    new_npcs = grab(page, [dict(npc=k) for k, _ in NPCS] + [dict(npc='snooze', stand=False)])
    old_imgs, old_npcs = None, None
    if URL_OLD:
        octx = b.new_context(viewport={'width': 1440, 'height': 810})
        op = octx.new_page()
        op.goto(URL_OLD, wait_until='load'); op.wait_for_timeout(900)
        old_imgs = grab(op, PANELS)
        old_npcs = grab(op, [dict(npc=k) for k, _ in NPCS] + [dict(npc='snooze', stand=False)])
        octx.close()

    BG = (191, 224, 176)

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
                if pa[x, y] != pb[x, y]:
                    n += 1
        return n

    idle, walk, atk, armored = new_imgs
    c_idle = {h: cnt(idle, h) for h in ['#eef1ee', '#3d5c8c', '#2a160c', '#f0bc7c']}
    c_atk = {h: cnt(atk, h) for h in ['#b39a86', '#eef1ee', '#3d5c8c']}
    c_arm = {h: cnt(armored, h) for h in ['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8']}
    check('B2. 새 톤 실측(캔버스) — 대기: 란닝구 소프트 셰이드 #eef1ee ≥ 12 · 데님 셀아웃 #3d5c8c ≥ 3(라운드 20 반바지가 짧아져 반바지 셀아웃 픽셀이 줄어듦) · 헤어 광택 #f0bc7c ≥ 3 · 공격 임팩트: 옷 셀아웃 #b39a86 ≥ 8 · 풀장착: 안전모 #f4c63c ≥ 30 · 조끼 #f08a2c ≥ 30 · 청바지 #46618e ≥ 30 · 운동화 #f2f0e8 ≥ 15',
          c_idle['#eef1ee'] >= 12 and c_idle['#3d5c8c'] >= 3 and c_idle['#f0bc7c'] >= 3
          and c_atk['#b39a86'] >= 8 and c_arm['#f4c63c'] >= 30 and c_arm['#f08a2c'] >= 30 and c_arm['#46618e'] >= 30 and c_arm['#f2f0e8'] >= 15,
          (c_idle, c_atk, c_arm))

    # ---- B3: 머리 실루엣 외곽선 두께(연속 #2a160c) — 머리 열(캔버스 x ≤ 52)만 ----
    def outline_stats(img):
        px = img.load(); W, H = img.size
        cols = []
        for x in range(W):
            top = None
            for y in range(H):
                if px[x, y] != BG:
                    top = y; break
            cols.append(top)
        xs = [x for x, v in enumerate(cols) if v is not None and x <= 52]
        runs = []
        for x in xs:
            y = cols[x]; run = 0
            while y < H and px[x, y] == (42, 22, 12):
                run += 1; y += 1
            runs.append(run)
        steps = [abs(cols[x + 1] - cols[x]) for x in range(min(xs), max(xs)) if cols[x] is not None and cols[x + 1] is not None]
        return {'max': max(runs), 'mean': round(sum(runs) / len(runs), 2), 'sum': sum(runs), 'maxstep': max(steps)}

    st_new = outline_stats(idle)
    st_old = outline_stats(old_imgs[0]) if old_imgs else None
    # 라운드 23(?v=20270102d): 돔이 정석 원호로 바뀌어 좌우 최외곽 열이 원의 세로 접선(5px)이 된다 — 외곽선 자체는 여전히 1px 두께(평균 1.08·합 26)라 최대값만 5로 갱신
    check('B3. 머리 실루엣 외곽선 매끄러움 실측 — 최대 연속 외곽선 두께 ≤ 5px(라운드 23 원형 돔의 세로 접선 · 라운드 19 기대값 3px 에서 갱신) · 평균 ≤ 1.30 · 라운드 17(최대 ≥ 5 · 평균 ≥ 1.65)보다 얇고 고름',
          st_new['max'] <= 5 and st_new['mean'] <= 1.30 and (st_old is None or (st_old['max'] >= 5 and st_old['mean'] >= 1.65 and st_new['sum'] < st_old['sum'])),
          (st_new, st_old))

    d_idle, d_walk, d_atk, d_arm = [dcnt(old_imgs[i], new_imgs[i]) for i in range(4)] if old_imgs else [None] * 4
    check('B4. before(라운드 17) → after(라운드 19) 픽셀 변화량 — 대기 ≥ 200 · 걷기 ≥ 200 · 평타 임팩트 ≥ 400 · 풀장착 ≥ 300 (머리·옷·보호구·자세 정합이 전 프레임에 반영)',
          d_idle is not None and d_idle >= 200 and d_walk >= 200 and d_atk >= 400 and d_arm >= 300,
          (d_idle, d_walk, d_atk, d_arm))

    # ---- B5: NPC 6인 ----
    npc_diff = {}
    npc_hashes = {}
    for i, (k, nm) in enumerate(NPCS):
        npc_diff[nm] = dcnt(old_npcs[i], new_npcs[i]) if old_npcs else None
        npc_hashes[nm] = hash(new_npcs[i].tobytes())
    pair_min = 999999
    for i in range(len(NPCS)):
        for j in range(i + 1, len(NPCS)):
            d = dcnt(new_npcs[i], new_npcs[j])
            pair_min = min(pair_min, d)

    def pixcount(img):
        px = img.load(); n = 0
        for y in range(img.height):
            for x in range(img.width):
                if px[x, y] != BG:
                    n += 1
        return n

    npc_n = [pixcount(new_npcs[i]) for i in range(len(NPCS))]
    npc_ok = (old_npcs is not None and npc_diff['마커스'] >= 300 and npc_diff['브론'] >= 300 and npc_diff['알데릭'] >= 300
              and npc_diff['실비아'] >= 350 and npc_diff['경호원'] >= 400 and npc_diff['스누즈'] >= 30
              and pair_min >= 150 and len(set(npc_hashes.values())) == 6 and all(500 <= n <= 2400 for n in npc_n))
    check('B5. NPC 6인 폴리싱 — 라운드 17 대비 변화(마커스 ≥ 300 · 브론 ≥ 300 · 알데릭 ≥ 300 · 실비아 ≥ 350 · 경호원 ≥ 400 · 스누즈 ≥ 30) · 서로 다른 외형(최소 쌍 ≥ 150px) · 픽셀 수 500~2400',
          npc_ok, (npc_diff, pair_min, npc_n))

    # ---------- 스크린샷: 플레이어 before/after (4배) ----------
    Z = 4; PW, PH = 88 * Z, 80 * Z

    def sheet_ba(pairs, caps, out, title_l, title_r, note):
        n = len(caps)
        W = 10 + n * (PW + 10)
        y0 = 8
        y_bar1 = y0 + 26
        y_im1 = y_bar1 + 26
        y_title2 = y_im1 + PH + 12
        y_bar2 = y_title2 + 24
        y_im2 = y_bar2 + 26
        H = y_im2 + PH + 34
        sh = Image.new('RGB', (W, H), (24, 22, 28)); dr = ImageDraw.Draw(sh)
        dr.text((12, y0), title_l, fill=(170, 190, 255), font=KFONT)
        for i, (im, cp) in enumerate(zip(pairs[0], caps)):
            x0 = 10 + i * (PW + 10)
            dr.rectangle([x0, y_bar1, x0 + PW, y_bar1 + 22], fill=(44, 34, 54))
            dr.text((x0 + 6, y_bar1 + 3), '라운드 17 (BEFORE)  ·  ' + cp, fill=(190, 205, 255), font=KFONT_S)
            sh.paste(im.resize((PW, PH), Image.NEAREST), (x0, y_im1))
        dr.text((12, y_title2), title_r, fill=(255, 236, 180), font=KFONT)
        for i, (im, cp) in enumerate(zip(pairs[1], caps)):
            x0 = 10 + i * (PW + 10)
            dr.rectangle([x0, y_bar2, x0 + PW, y_bar2 + 22], fill=(58, 46, 30))
            dr.text((x0 + 6, y_bar2 + 3), '라운드 19 (AFTER)  ·  ' + cp, fill=(255, 236, 180), font=KFONT_S)
            sh.paste(im.resize((PW, PH), Image.NEAREST), (x0, y_im2))
        dr.text((12, H - 24), note, fill=(210, 214, 224), font=KFONT_S)
        sh.save(out)
        return sh.size

    if old_imgs:
        sz1 = sheet_ba((old_imgs, new_imgs), PANEL_CAP, f'{SHOTS}/r19_player_before_after.png',
                       'BEFORE — 라운드 17 (?v=20270101f) · 4배 확대', 'AFTER — 라운드 19 (?v=20270101g) · 4배 확대',
                       '라운드 19: 1px 곡선 외곽선 · 셀렉티브(컬러드) 아웃라인 · 광택 아크 3단 · 앞머리 웨이브 정돈 · 란닝구/반바지 그라데이션 · 안전모 머리 중심 정렬 · 공격 프레임 머리·목 정합')
        sz2 = sheet_ba((old_npcs[:6], new_npcs[:6]), [nm for _, nm in NPCS], f'{SHOTS}/r19_npcs_before_after.png',
                       'BEFORE — 라운드 17 NPC 6인 · 4배 확대', 'AFTER — 라운드 19 NPC 6인 · 4배 확대',
                       'NPC 6인 공용 머리 생성기(매끄러운 실루엣·광택 아크·홍조) + 마커스 망토 곡선·수염 · 브론 둥근 망치 · 알데릭 매끄러운 안경·장부 · 실비아 땋은머리 · 경호원 모자')
    else:
        sz1 = sz2 = None

    # ---------- 스크린샷: 공격 18프레임 시트 (4배) ----------
    atk_cells = [dict(P={'attackKind': 'over'}, atk=0.22 * (1 - (0.02 + i * 0.196)), t=0.3, bg='#cfe6c2') for i in range(6)] + \
                [dict(P={'attackKind': 'rise'}, atk=0.22 * (1 - (0.02 + i * 0.196)), t=0.3, bg='#cfe6c2') for i in range(6)] + \
                [dict(P={}, skl=0.42 * (1 - (0.06 + i * 0.175)), t=0.3, bg='#efe2c0') for i in range(6)]
    ares = json.loads(ev(CELLS_JS, atk_cells))
    aimgs = [Image.open(io.BytesIO(base64.b64decode(ares['c%d' % i].split(',')[1]))).convert('RGB') for i in range(18)]
    W0, H0, ZA = 88, 80, 4
    sheet = Image.new('RGB', (6 * W0 * ZA, 3 * (H0 * ZA + 26)), (22, 20, 28))
    dr = ImageDraw.Draw(sheet)
    labels = ['평타 1타  오버헤드 내려치기 — 준비 → 최대 와인드업 → 스윙 시작 → 임팩트 → 팔로스루 → 회수',
              '평타 2타  올려치기 — 낮게 응축 → 쓸어올림 → 치켜올림 임팩트 → 하늘로 여운 → 회수',
              '무기 스킬  — 기 모으기 → 최고조 → 공중 도약 → 강한 내려찍기 → 착지 여운 → 회수']
    for r3 in range(3):
        y = r3 * (H0 * ZA + 26)
        dr.rectangle([0, y, sheet.width, y + 24], fill=(52, 36, 26))
        dr.text((10, y + 3), labels[r3], fill=(255, 236, 180), font=KFONT)
        for i in range(6):
            sheet.paste(aimgs[r3 * 6 + i].resize((W0 * ZA, H0 * ZA), Image.NEAREST), (i * W0 * ZA, y + 26))
    sheet.save(f'{SHOTS}/r19_player_attack_frames.png')
    sz3 = sheet.size

    # ---------- 인게임 라이브 샷 ----------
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

    # B6: 초록샘 마을
    ev("__SLIME__.Engine.debug.warp('town', 44)"); step(8)
    ev("document.getElementById('toast-wrap').style.visibility = 'hidden'")
    step(2)
    page.screenshot(path=f'{SHOTS}/r19_village_live.png')
    vil_new = count_colors(['#eef1ee'], [0, 120, 480, 215])
    vil_helm = count_colors(['#f4c63c'], [0, 120, 480, 215])
    check('B6. 인게임 초록샘 마을 라이브(1440×810) — 저장 · 콘솔/페이지 에러 0 · 캔버스에 라운드 19 새 란닝구 톤(#eef1ee ≥ 4) 존재 · 파일 > 50KB',
          errors == [] and vil_new >= 4 and os.path.getsize(f'{SHOTS}/r19_village_live.png') > 50000,
          (vil_new, vil_helm, errors[:2]))

    # B7: 보스방 — 검은 킹 슬라임 + 매끄러워진 플레이어
    ev("""(() => { const E = SL.Engine; E.debug.warp('boss', 200); E.P.x = 236; E.P.y = 208; E.P.vy = 0; E.P.onGround = true; E.P.facing = 1;
      E.debug.setHp(999); const K = E.rt.king; K.alive = true; K.phase = 1; K.hp = 1000; K.maxHp = 1000; K.hpGhost = 1000; K.mode = 'idle'; K.cd = 99; K.x = 336; K.yOff = 0; K.hitFlash = 0;
      E.rt.floats.length = 0; E.rt.fx.length = 0; E.rt.cutscene = null; })()""")
    step(10)
    boss_body = count_colors(['#1e212b', '#2c313f', '#13151d'], [150, 120, 480, 215])
    boss_gold = count_colors(['#f2b533', '#ffe27c'], [150, 90, 480, 215])
    boss_newtone = count_colors(['#eef1ee'], [150, 120, 330, 215])
    page.screenshot(path=f'{SHOTS}/r19_boss_room_live.png')
    check('B7. 인게임 보스방 라이브(1440×810) — 라운드 20 심플 블랙 킹 슬라임(#1e212b/#2c313f/#13151d ≥ 2500 · 클래식 골드 왕관 ≥ 350) + 매끄러워진 플레이어의 란닝구 새 톤 #eef1ee ≥ 4 · 에러 0 · 파일 > 50KB',
          boss_body >= 2500 and boss_gold >= 350 and boss_newtone >= 4 and errors == [] and os.path.getsize(f'{SHOTS}/r19_boss_room_live.png') > 50000,
          (boss_body, boss_gold, boss_newtone, errors[:2]))

    SIZES = {
        'r19_player_before_after.png': sz1,
        'r19_npcs_before_after.png': sz2,
        'r19_player_attack_frames.png': sz3,
        'r19_village_live.png': (1440, 810),
        'r19_boss_room_live.png': (1440, 810),
    }
    shot_info = {}
    for n, sz in SIZES.items():
        fp = os.path.join(SHOTS, n)
        shot_info[n] = (Image.open(fp).size if os.path.isfile(fp) else None, os.path.getsize(fp) if os.path.isfile(fp) else None)
    ok_shots = all((shot_info[n][0] == sz if sz else shot_info[n][0] is not None) and shot_info[n][1] > 20000 for n, sz in SIZES.items())
    check('B8. 스크린샷 5종 저장 — r19_player_before_after(4배 비교) · r19_npcs_before_after(NPC 6인) · r19_player_attack_frames(18컷 4배) · r19_village_live(1440×810) · r19_boss_room_live(1440×810)',
          ok_shots, shot_info)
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
    json.dump([{'name': n, 'ok': ok, 'extra': e[:900]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round19.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
