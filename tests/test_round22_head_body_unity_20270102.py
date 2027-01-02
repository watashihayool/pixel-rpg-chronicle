#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2027-01-02 라운드 22 (?v=20270102c)
「머리-몸통 일체화 · 전 프레임 마감 — 척추→목→턱 유도 + 목 기둥 + 머리 기울기(tilt) + 둥근 두개골 돔 헤어 + 보호구·NPC 일체감」 검증

 A. 정적 검사
   A1  index.html 캐시 쿼리 ?v=20270102c 10곳 · 이전 ?v=20270102b 0곳 · 타이틀 0.2v · NB2 URL 유지
   A2  라운드 20 심플 블랙 킹 슬라임 100% 무변경 — R18 블록 sha256 · tools/r18/_r18_data.js sha256
   A3  파이프라인(tools/r17) ↔ art.js R17 데이터 완전 일치(43프레임 · 88×80 · (42,73) · 팔레트 7인) + 라운드 22 생성기 토큰
   A4  README 라운드 22 절 · tools/r17 README 라운드 22 메모 · 파이프라인 12파일
   A5  불변 — NB2 43×57 모듈 · BGM 2곡 · KING/KING_FINAL 히트박스 · drawPlayer 11인자 · Fmt.floor1 · fullMaxHp · R17 렌더러/타이밍
   A6  척추→목→턱 계약(전 29프레임) — head_frame 유도식 · 넥라인 구멍 0개 비어 있음 · 목 피부 ≥ 6px 노출 · 턱↔목 중심 정렬 · tilt 분포
   A7  가발 윤곽 제거 — 머리 폭/정수리 돔 · 얼굴 타원 왼쪽으로 2px 초과 튀어나온 머리카락 0px · 플레이어·NPC 모두 build_head 공유
   A8  보호구 정합(전 29프레임) — 안전모가 머리 꼭대기 덮음·머리 폭과 ±5px · tilt 따라 이동 · 조끼는 넥라인 구멍 불침범 · 청바지/운동화 존재
 B. 로컬 실행 (Playwright)
   B1  로컬 200 · 타이틀 · 콘솔/페이지 에러 0 · 실패 요청 0 · R17 API(43프레임)
   B2  플레이어 실측 — 작은 눈(흰 하이라이트 2px) · 갈색 머리 · 흰 티 · 줄무늬 반바지 · 광택 G 3px · 목 그늘 색 존재
   B3  보호구 4종 풀장착 실측 — 안전모/조끼/청바지/운동화 색
   B4  모션 — 대기·걷기 4프레임·평타 over≠rise·스킬·점프·피격 변화
   B5  NPC 6인 — 서로 다른 외형 · 픽셀 수 · 스누즈 앉음≠섬 · 핵심 색
   B6  인게임 라이브(1440×810) — 마을 · 초원 평타 임팩트 · 보스방(유지된 심플 블랙 킹 슬라임 + 새 플레이어) · 에러 0
   B7  스크린샷 6종 — r22_player_all_frames_sheet(29프레임 4배) · r22_player_before_after · r22_npcs_before_after · r22_village_live · r22_meadow_combat_live · r22_boss_room_live
"""
import functools, http.server, os, socketserver, threading, json, sys, io, base64, hashlib
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
VER = '?v=20270102d'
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

check('A1. index.html 캐시 쿼리 ?v=20270102d 10곳(라운드 23에서 갱신) · 이전 ?v=20270102c 0곳 · 타이틀 「모험의 숲 RPG 0.2v」 · NB2 URL ?v=20261229r 유지',
      index_html.count(VER) == 10 and '?v=20270102c' not in index_html and '<title>모험의 숲 RPG 0.2v</title>' in index_html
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
import player_head as PH          # noqa: E402
import player_rig as PR           # noqa: E402
import player_poses as PP         # noqa: E402
import npc_rig as NR              # noqa: E402
from r17lib import Spr            # noqa: E402

pf = R17EXP.build_player_frames(); nf = R17EXP.build_npc_frames()
pipe_frames = {}; pipe_frames.update(pf); pipe_frames.update(nf)
j0 = art.index('const R17 = ') + len('const R17 = ')
j1 = art.index(';\n', j0)
art_r17 = json.loads(art[j0:j1])
sync_ok = (art_r17['frames'] == pipe_frames and art_r17['W'] == 88 and art_r17['H'] == 80 and art_r17['AX'] == 42 and art_r17['AY'] == 73
           and len(pipe_frames) == 43 and list(art_r17['pal'].keys()) == ['player', 'weapon', 'smith', 'loot', 'potion', 'snooze', 'guard'])
src = {f: open(os.path.join(ROOT, 'tools', 'r17', f), encoding='utf-8').read() for f in ['player_head.py', 'player_rig.py', 'player_poses.py', 'npc_rig.py']}
# 라운드 23(?v=20270102d)에서 머리 기울기 시어(tilt_sprite)를 폐기 — 생성기 토큰을 라운드 23 계약으로 최소 갱신
gen_ok = (all(k in src['player_head.py'] for k in ['CHIN_CX, CHIN_Y = 17.4, 24.6', 'def build_head(', 'FRINGE_P = {', 'TAIL = {', 'EYE_NEAR = ', "def build(expr='normal')"])
          and 'def tilt_sprite(' not in src['player_head.py']
          and all(k in src['player_rig.py'] for k in ['def torso_dx(', 'def head_frame(p):', 'def draw_neck(p, hf):', 'def neck_straight(', 'def _neck_cell(', 'tilt=0.0', "PH.build(p['expr'])", 'def make_helmet(', 'def make_vest('])
          and all(k in src['player_poses.py'] for k in ['head_fwd', 'head_dip', 'lean=3', 'head_fwd=1.5'])
          and 'tilt=' not in src['player_poses.py']
          and all(k in src['npc_rig.py'] for k in ['R.neck_straight(35, 33, 42, 36)', 'fr.paste(head, 18, 11)', 'def add_beard(', 'def _ring(', 'def _snooze_hat(']))
check('A3. 파이프라인(tools/r17) ↔ art.js 완전 일치(43프레임 · 88×80 (42,73) · 팔레트 7인) + 라운드 22 생성기(척추 head_frame · 목 draw_neck/neck_straight · 넥라인 구멍 TORSO · NPC 목·머리 2px 상향 — 라운드 23 에서 tilt_sprite 폐기로 토큰만 갱신)',
      sync_ok and gen_ok, (sync_ok, gen_ok, len(pipe_frames)))

tools_files = sorted(os.listdir(os.path.join(ROOT, 'tools', 'r17')))
tools_ok = all(f in tools_files for f in ['player_head.py', 'player_rig.py', 'player_poses.py', 'player_pal.py', 'player_club.py', 'npc_rig.py', 'npc_pal.py',
                                           'r17lib.py', 'export.py', 'apply_to_repo.py', 'tail_template.js', 'README.md'])
check('A4. README 라운드 22 절(?v=20270102c · 머리-몸통 일체화 내역 · 검증) · tools/r17 README 라운드 22 메모 · 파이프라인 12파일 존재',
      '## 2027-01-02 라운드 22' in readme and '?v=20270102c' in readme and '라운드 22 메모' in r17_readme and tools_ok,
      ('## 2027-01-02 라운드 22' in readme, '라운드 22 메모' in r17_readme, tools_ok))

inv_ok = ('W: 43, H: 57, AX: 19, FOOT_ROW: 56, SCALE: 1' in art and 'function drawPlayer(ctx, P, t, hasWeapon, attackAnim, skillAnim, hurtAnim, invulnBlink, camX, pal, armor) {' in art
          and 'king: 1.8,' in cfg and 'const KING_FINAL = {' in cfg and 'w: 26, h: 26, dizzyH: 22,' in cfg
          and 'return Math.floor(v * 10 + 1e-9) / 10;' in cfg and 'function fullMaxHp() { return playerStats().hpMax; }' in eng
          and sorted(os.listdir(os.path.join(ROOT, 'assets', 'audio'))) == ['bgm_green_spring_village.mp3', 'bgm_king_slime_boss.mp3']
          and 'const R17_T_ATK = [0.06, 0.15, 0.25, 0.46, 0.74];' in art and 'const R17_T_SKL = [0.22, 0.34, 0.48, 0.68, 0.86];' in art
          and 'function r17DrawFrame(ctx, frName, sx, footY, flip, armor, hasWeapon) {' in art and '라운드 17' in rnd)
check('A5. 불변 — NB2 43×57 모듈 · BGM 2곡 · KING 101×79 / KING_FINAL 26×26 히트박스 · drawPlayer 11인자 · Fmt.floor1 · fullMaxHp · R17 렌더러/타이밍',
      inv_ok, inv_ok)

# ---- A6: 척추→목→턱 계약 (전 29프레임) ----
def hole_cells(torso):
    cells = []
    for y in range(torso.bbox()[1], torso.bbox()[3] + 1):
        xs = [x for x in range(20, 56) if torso.get(x, y) != '.']
        if not xs:
            continue
        for x in range(xs[0], xs[-1] + 1):
            if torso.get(x, y) == '.':
                cells.append((x, y))
    return cells

uncovered = {}; neck_px = {}; chin_d = {}; tiltmap = {}
for n, p in PP.FRAMES.items():
    hf = PR.head_frame(p)
    torso = PR.torso_rows_shift(PR.place_center(PR.shade_torso(Spr.from_ascii(PR.TORSO)), p['wx'], hf['ty']), p['lean'])
    L = PR.build_layers(p)
    base = L['base'].shift(-PR.SHIFT_X, -PR.SHIFT_Y)
    hc = hole_cells(torso)
    uncovered[n] = sum(1 for (x, y) in hc if base.get(x, y) == '.')
    neck_px[n] = sum(1 for (x, y) in hc if y >= hf['chin_y'] + 2 and base.get(x, y) in 'LSst')
    head = L['_head'].shift(-PR.SHIFT_X, -PR.SHIFT_Y)
    xs = [x for (x, y), c in head.px.items() if y in (24, 25) and c in 'LSst']
    chin_c = sum(xs) / len(xs) + hf['hx']
    nc = PR.neck_center_col(p, hf, hf['chin_y'] + 2)
    chin_d[n] = round(chin_c - nc, 2)
    tiltmap[n] = hf['tilt']

a6_ok = (all(v == 0 for v in uncovered.values()) and all(v >= 6 for v in neck_px.values())
         and all(abs(d) <= 0.6 for n, d in chin_d.items() if n not in ('hurt', 'over3', 'over4', 'skl3', 'skl4'))
         and abs(chin_d['hurt']) <= 2.5 and all(abs(chin_d[n]) <= 1.5 for n in ('over3', 'over4', 'skl3', 'skl4'))
         and all(hf_chk for hf_chk in [all(abs(PP.FRAMES[n]['chin_y'] - (PR.head_frame(PP.FRAMES[n])['ty'] + PP.FRAMES[n].get('head_dip', 0))) < 1e-9 for n in PP.FRAMES)]))
check('A6. 척추→목→턱 계약(전 29프레임) — 넥라인 구멍 100% 목으로 메움(빈칸 0) · 턱 아래 목 피부 ≥ 6px 노출 · 턱↔목 중심 정렬(기본 ±0.6px, 피격 반동 ≤2.5, 강경사 over3·skl3 ≤1.5) · chin_y == ty + head_dip',
      a6_ok, (max(uncovered.values()), min(neck_px.values()), {k: chin_d[k] for k in ['idle0', 'walk0', 'over3', 'skl3', 'hurt']}))

# 라운드 23(?v=20270102d): 머리 가로 시어(tilt) 전면 폐기 — 전 29프레임 tilt == 0 (라운드 22 기대값 '비영 tilt ≥ 14' 를 의도적으로 갱신)
tilt_ok = (all(v == 0 for v in tiltmap.values())
           and all('tilt' not in PP.FRAMES[n] for n in PP.FRAMES)
           and PP.FRAMES['jump']['head_dip'] < 0 and PP.FRAMES['land']['head_dip'] > 0 and PP.FRAMES['over3']['head_dip'] > 0 and PP.FRAMES['idle1']['head_dip'] > 0)
# 무왜곡 확인: 같은 머리(over3 의 shout 표정)는 기울기 없이 한 번만 구워지고, 표정만 다르면 정수리 무게중심이 같다
h0 = PH.build(PP.FRAMES['over3']['expr']); h3 = PH.build(PP.FRAMES['over3']['expr'])
def crown_cx(sp):
    ys = sorted({y for (x, y) in sp.px}); top = ys[0]
    xs = [x for (x, y) in sp.px if y <= top + 2]
    return sum(xs) / len(xs)
shear_ok = (crown_cx(h3) - crown_cx(h0)) == 0.0 and crown_cx(PH.build('normal')) == crown_cx(PH.build('shout'))
check('A7. (라운드 23 갱신) 머리 기울기 폐기 — 전 29프레임 head_frame tilt == 0.0 · pose 에 tilt 키 없음 · 머리 스프라이트 무왜곡(표정과 무관하게 정수리 무게중심 동일) · head_dip 음(jump)/양(land·over3·idle1)',
      tilt_ok and shear_ok, (sum(1 for v in tiltmap.values() if v != 0), max(abs(v) for v in tiltmap.values()), round(crown_cx(h3) - crown_cx(h0), 2)))

# ---- A8: 가발 윤곽 제거 (둥근 두개골 돔) ----
hd = PH.build()
hb = hd.bbox()
hair_rows = {}
for y in range(hb[1], hb[3] + 1):
    hair_rows[y] = sum(1 for (x, yy), c in hd.px.items() if yy == y and c in 'HhdDJG')
hr = sorted(hair_rows.items())
hair_left_over = sum(1 for (x, y), c in hd.px.items() if c in 'HhdDJG' and x < PH.CX - PH.FACE_RX - 1.5 and y >= 18)   # 턱선 높이에서 얼굴 왼쪽 밖으로 나온 머리(목선 잔머리만 허용)
far_left = sum(1 for (x, y), c in hd.px.items() if c in 'HhdDJG' and x <= 4)                                        # 라운드 21 가발 덩어리(x=2..4) 흔적
layout_ok = (hb[2] - hb[0] + 1 <= 27 and hb[3] - hb[1] + 1 <= 28
             and 3 <= hr[1][1] <= 8 and hr[2][1] <= 10 and hr[3][1] <= 15
             and hair_left_over <= 2 and far_left == 0)
npc_w = {}
for k, fn in NR.BUILDERS.items():
    s = fn(True, 0)
    bb = s.bbox(); npc_w[k] = bb[2] - bb[0] + 1
top_diffs = [abs(PH.TOP[x] - PH.TOP[x - 1]) for x in range(6, 28) if x in PH.TOP and (x - 1) in PH.TOP]
dome_ok = max(top_diffs) <= 3 and len(PH.TOP) >= 20
check('A8. 가발 윤곽 제거 — 머리 폭 ≤ 27px · 높이 ≤ 28px · 둥근 정수리 돔(정수리 2~3행 3~10칸 → 15칸 이하로 부드럽게 퍼짐 · TOP 20열 이상 · 이웃 차 ≤ 3px) · x≤4 가발 덩어리 0px · 턱선 높이 얼굴 밖 머리 ≤ 2px(목선 잔머리)',
      layout_ok and dome_ok, (hb, hr[:4], hair_left_over, far_left, len(PH.TOP), max(top_diffs)))

# ---- A9: 보호구 정합 (전 29프레임) ----
ARM = {'head': 1, 'body': 1, 'legs': 1, 'feet': 1}
gear_bad = []; helm_shift = {}
for n, p in PP.FRAMES.items():
    hf = PR.head_frame(p)
    L = PR.build_layers(p)
    ah = L['ahead'].shift(-PR.SHIFT_X, -PR.SHIFT_Y); ab = ah.bbox()
    head = L['_head'].shift(-PR.SHIFT_X, -PR.SHIFT_Y); hbx = head.bbox()
    head_top_abs = hbx[1] + hf['hy']; head_l = hbx[0] + hf['hx']; head_r = hbx[2] + hf['hx']
    # 안전모: 정수리(상단 2행) 중심을 덮고, 머리 폭과 ±5px 이내, 꼭대기가 머리 꼭대기보다 0~2px 위
    crown_x = [x + hf['hx'] for (x, y) in head.px if y <= hbx[1] + 2]
    crown_c = sum(crown_x) / len(crown_x)
    cover = ab[0] + 1 <= crown_c <= ab[2] - 1 and ab[1] <= head_top_abs <= ab[1] + 2
    wdiff = abs((ab[2] - ab[0]) - (head_r - head_l))
    if not (cover and wdiff <= 5 and ab[2] >= head_r - 1 and ab[0] <= head_l + 1):
        gear_bad.append(n)
    helm_shift[n] = ab[0] + ab[2] - 2 * hf['hx']          # 머리 붙임 좌표 기준 안전모 중심
    # 조끼가 넥라인 구멍을 침범하지 않는다
    torso = PR.torso_rows_shift(PR.place_center(PR.shade_torso(Spr.from_ascii(PR.TORSO)), p['wx'], hf['ty']), p['lean'])
    vest = L['abody'].shift(-PR.SHIFT_X, -PR.SHIFT_Y)
    for (x, y) in hole_cells(torso):
        if vest.get(x, y) != '.':
            gear_bad.append(n + ':vest')
            break
    if not (L.get('alegs') and L.get('afeet')):
        gear_bad.append(n + ':legs')
# 라운드 23(?v=20270102d): 시어 폐기로 안전모는 머리 위에 늘 같은 위치(프레임 간 중심 이동 0) — 라운드 22 기대값 'over3 +3' 에서 갱신
helm_follow = all(abs(v - helm_shift['idle0']) == 0 for v in helm_shift.values())
check('A9. 보호구 정합(전 29프레임) — 안전모가 정수리 덮음 · 머리 폭과 ±5px · 꼭대기 정합 · (라운드 23 갱신) 안전모는 시어 없이 머리 위 같은 위치(전 프레임 중심 이동 0) · 조끼는 넥라인 구멍 불침범 · 청바지/운동화 레이어 존재',
      not gear_bad and helm_follow, (gear_bad[:4], helm_shift['idle0'], helm_shift['over3'], helm_shift['skl3']))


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
    ci = {h: cnt(idle, h) for h in ['#ffffff', '#6a4126', '#fafaf6', '#7398cc', '#eef1ee', '#f0bc7c', '#3d5c8c', '#e0ac82', '#f5cba0', '#c08a62', '#b39a86']}
    ca = {h: cnt(armored, h) for h in ['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8']}
    check('B2. 플레이어 실측 — 작은 눈(흰 하이라이트 #ffffff ≤ 2px) · 갈색 머리(#6a4126 ≥ 80) · 흰 티(#fafaf6 ≥ 40 · #eef1ee ≥ 10) · 줄무늬 반바지(#7398cc ≥ 20 · #3d5c8c ≥ 3) · 광택 #f0bc7c == 3 · 목 그늘(#e0ac82 ≥ 4 · #c08a62 ≥ 2) · 넥라인 테두리(#b39a86 ≥ 6)',
          ci['#ffffff'] <= 2 and ci['#6a4126'] >= 80 and ci['#fafaf6'] >= 40 and ci['#eef1ee'] >= 10 and ci['#7398cc'] >= 20 and ci['#3d5c8c'] >= 3 and ci['#f0bc7c'] == 3
          and ci['#e0ac82'] >= 4 and ci['#c08a62'] >= 2 and ci['#b39a86'] >= 6,
          ci)
    check('B3. 보호구 4종 풀장착 실측 — 안전모 #f4c63c ≥ 30 · 조끼 #f08a2c ≥ 30 · 청바지 #46618e ≥ 30 · 운동화 #f2f0e8 ≥ 15',
          ca['#f4c63c'] >= 30 and ca['#f08a2c'] >= 30 and ca['#46618e'] >= 30 and ca['#f2f0e8'] >= 15, ca)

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
    page.screenshot(path=f'{SHOTS}/r22_village_live.png')
    vil = count_colors(['#fafaf6', '#7398cc', '#b9bcc4', '#7a5230', '#c8742e', '#3956b0'], [0, 120, 480, 215])

    ev("""(() => { const E = SL.Engine; E.debug.warp('meadow', 175); E.P.x = 170; E.P.y = 208; E.P.vy = 0; E.P.onGround = true; E.P.facing = 1; E.P.attackCd = 0; E.P.skillCd = 0; E.P.attackSeq = 0; E.P.lastAttackAt = 0; E.P.attackAnim = 0; E.P.skillAnim = 0; E.P.hurtAnim = 0; E.P.landT = 0;
      const w = E.debug.giveStick(); E.debug.weaponStats(w.uid, { critRate: 100 }); E.setEquip(w.uid);
      const g = E.rt.monsters.green_A; g.alive = true; g.hp = 388; g.maxHp = 388; g.hpGhost = 388; g.x = 214; g.homeX = 214; g.state = 'idle'; g.vx = 0; g.cd = 999; g.jy = 0; g.knockT = 0; g.knockVx = 0; g.hitFlash = 0;
      E.rt.floats.length = 0; E.rt.fx.length = 0; })()""")
    step(5)
    ev("(() => { const E = SL.Engine; const r = Math.random; Math.random = () => 0.0; E.P.attackCd = 0; E.attack(); Math.random = r; })()")
    step(6)
    page.screenshot(path=f'{SHOTS}/r22_meadow_combat_live.png')
    mead = count_colors(['#fafaf6', '#7398cc'], [0, 130, 480, 215])

    ev("""(() => { const E = SL.Engine; E.debug.warp('boss', 200); E.P.x = 236; E.P.y = 208; E.P.vy = 0; E.P.onGround = true; E.P.facing = 1;
      E.debug.setHp(999); const K = E.rt.king; K.alive = true; K.phase = 1; K.hp = 1000; K.maxHp = 1000; K.hpGhost = 1000; K.mode = 'idle'; K.cd = 99; K.x = 336; K.yOff = 0; K.hitFlash = 0;
      E.rt.floats.length = 0; E.rt.fx.length = 0; E.rt.cutscene = null; })()""")
    step(14)
    page.screenshot(path=f'{SHOTS}/r22_boss_room_live.png')
    boss_king = sum(count_colors(['#1e212b', '#2c313f', '#13151d'], [150, 120, 480, 215]).values())
    boss_gold = sum(count_colors(['#f2b533', '#ffe27c'], [150, 90, 480, 215]).values())
    boss_pl = count_colors(['#fafaf6'], [100, 120, 300, 215])['#fafaf6']
    check('B6. 인게임 라이브(1440×810) — 마을(플레이어·NPC 새 팔레트 존재) · 초원 평타 임팩트(플레이어 #fafaf6/#7398cc > 0) · 보스방(유지된 심플 블랙 킹 #1e212b/#2c313f/#13151d ≥ 2500 · 골드 ≥ 350 · 새 플레이어 #fafaf6 ≥ 40) · 에러 0',
          all(v > 0 for v in vil.values()) and mead['#fafaf6'] > 0 and mead['#7398cc'] > 0 and boss_king >= 2500 and boss_gold >= 350 and boss_pl >= 40 and errors == [],
          (vil, mead, boss_king, boss_gold, boss_pl, errors[:2]))

    shot_info = {}
    for f in ['r22_player_all_frames_sheet.png', 'r22_player_before_after.png', 'r22_npcs_before_after.png', 'r22_village_live.png', 'r22_meadow_combat_live.png', 'r22_boss_room_live.png']:
        fp = os.path.join(SHOTS, f)
        shot_info[f] = (Image.open(fp).size if os.path.isfile(fp) else None, os.path.getsize(fp) if os.path.isfile(fp) else None)
    live_ok = all(n in shot_info and shot_info[n][0] is not None and shot_info[n][1] > 20000 for n in shot_info)
    check('B7. 스크린샷 6종 저장 — r22_player_all_frames_sheet(전 29프레임 4배 · 대기·걷기·점프·피격·평타·스킬) · r22_player_before_after(r21↔r22 4배) · r22_npcs_before_after(NPC 6인 4배) · r22_village_live · r22_meadow_combat_live · r22_boss_room_live (라이브 3종 1440×810)',
          live_ok and shot_info['r22_village_live.png'][0] == (1440, 810) and shot_info['r22_meadow_combat_live.png'][0] == (1440, 810) and shot_info['r22_boss_room_live.png'][0] == (1440, 810)
          and shot_info['r22_player_all_frames_sheet.png'][0][0] >= 2000 and shot_info['r22_player_before_after.png'][0][0] >= 2000 and shot_info['r22_npcs_before_after.png'][0][0] >= 2000,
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
    json.dump([{'name': n, 'ok': ok, 'extra': e[:900]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round22.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
