#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2027-01-02 라운드 23 (?v=20270102d)
「매끄러운 머리·머리카락 전면 정돈 — 머리 가로 시어(tilt_sprite) 전면 폐기(전 29프레임 tilt==0) + 차분한 lean/head_fwd + 매끄러운 원호 돔·머리선 재작성 + 보호구·NPC 6인 공용 곡선」 검증

 A. 정적 검사
   A1  index.html 캐시 쿼리 ?v=20270102d 10곳 · 이전 ?v=20270102c 0곳 · 타이틀 0.2v · NB2 URL 유지
   A2  라운드 20 심플 블랙 킹 슬라임 100% 무변경 — R18 블록 sha256 · tools/r18/_r18_data.js sha256(97,227B)
   A3  파이프라인(tools/r17) ↔ art.js R17 데이터 완전 일치(43프레임 · 88×80 · (42,73) · 팔레트 7인) + 라운드 23 생성기 토큰(tilt_sprite 부재 · build_head 무-tilt · head_frame tilt=0.0 · poses tilt= 없음)
   A4  README 라운드 23 절 · tools/r17 README 라운드 23 메모 · 파이프라인 12파일
   A5  불변 — NB2 43×57 모듈 · BGM 2곡 · KING/KING_FINAL 히트박스 · drawPlayer 11인자 · Fmt.floor1 · fullMaxHp · R17 렌더러/타이밍
   A6  (라운드 23 계약) 전 29프레임 tilt == 0.0 · pose 에 tilt 키 없음 · 넥라인 구멍 0 · 목 피부 ≥6px · 턱↔목 중심 정렬 · head_dip 분포
   A7  매끄러운 두상·머리카락(플레이어) — 머리 27×28 이내 · 돔 TOP 이웃 열 차이 ≤1 · 좌우 외곽선 행별 이동 ≤2px(역방향 왕복 0) · 삐침 0(정수리 y=2) · 머리선 이마 구간 이웃 차이 ≤2px·1px 바늘 끝 0 · 턱 U자 곡선(24행 10칸→25행 6칸) · 3톤 음영(H/h/d + J + G 3px)
   A8  차분한 역동성 — over3·skl3 lean == 3 · over4·skl4 lean == 2 · hurt lean == -1 · hurt head_fwd == 1.5 (라운드 22: 6/7/5/4/-3/3.0) · |lean| ≤ 3 전 프레임
   A9  보호구 정합(전 29프레임) — 안전모가 정수리 덮음 · 머리 폭 ±5px · 꼭대기 0~2px · 전 프레임 중심 이동 0(무시어) · 조끼 넥라인 불침범 · 청바지/운동화 존재
   A10 NPC 6인 머리 — 전원 공용 build_head · 머리선 표가 돔 열(6..28)과 정확히 일치 · 이마 구간 이웃 차이 ≤2px · 1px 바늘 없음 · 실비아 긴 머리(19행 이하) · 브론 돔 1px 높음
 B. 로컬 실행 (Playwright)
   B1  로컬 200 · 타이틀 · 콘솔/페이지 에러 0 · 실패 요청 0 · R17 API(43프레임)
   B2  플레이어 실측 — 작은 눈(흰 하이라이트 2px) · 갈색 머리(#6a4126 ≥ 80) · 광택 #f0bc7c == 3 · 그늘 #4c2d18 ≥ 20 · 흰 티·줄무늬 반바지·목 그늘
   B3  보호구 4종 풀장착 실측 — 안전모/조끼/청바지/운동화
   B4  모션 — 대기 호흡·깜빡임·걷기 4프레임 ≥30px·평타 over≠rise·스킬·점프·피격 변화
   B5  NPC 6인 — 서로 다른 외형(최소 쌍 ≥150px) · 픽셀 500~2400 · 스누즈 앉음≠섬 · 핵심 색
   B6  인게임 라이브(1440×810) — 마을 · 초원 평타 임팩트 · 보스방(유지된 심플 블랙 킹 슬라임 + 새 플레이어) · 에러 0
   B7  스크린샷 6종 — r23_head_zoom_before_after(8배) · r23_player_all_frames_sheet(29프레임 4배) · r23_npcs_before_after · r23_village_live · r23_meadow_combat_live · r23_boss_room_live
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

check('A1. index.html 캐시 쿼리 ?v=20270102d 10곳 · 이전 ?v=20270102c 0곳 · 타이틀 「모험의 숲 RPG 0.2v」 · NB2 URL ?v=20261229r 유지',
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
gen_ok = (all(k in src['player_head.py'] for k in ['CHIN_CX, CHIN_Y = 17.4, 24.6', 'def build_head(', 'FRINGE_P = {', 'TOP = {', 'EYE_NEAR = ', 'def hair_mask(', "def build(expr='normal')", 'AHOGE_P = set()'])
          and 'def tilt_sprite(' not in src['player_head.py'] and 'tilt' not in src['player_head.py'].split('def build_head(')[1].split('):')[0]
          and all(k in src['player_rig.py'] for k in ['def torso_dx(', 'def head_frame(p):', 'def draw_neck(p, hf):', 'def neck_straight(', "PH.build(p['expr'])", 'hel = make_helmet()', 'def make_helmet(', 'def make_vest('])
          and 'tilt_sprite' not in src['player_rig.py']
          and all(k in src['player_poses.py'] for k in ['head_fwd', 'head_dip', 'lean=3', 'lean=2', 'lean=-1', 'head_fwd=1.5'])
          and 'tilt=' not in src['player_poses.py']
          and all(k in src['npc_rig.py'] for k in ['R.neck_straight(35, 33, 42, 36)', 'fr.paste(head, 18, 11)', 'def add_beard(', 'def _ring(', 'def _snooze_hat(']))
check('A3. 파이프라인(tools/r17) ↔ art.js 완전 일치(43프레임 · 88×80 (42,73) · 팔레트 7인) + 라운드 23 생성기(tilt_sprite 부재 · build_head 무-tilt · PH.build(expr) · make_helmet 무시어 · poses tilt= 없음)',
      sync_ok and gen_ok, (sync_ok, gen_ok, len(pipe_frames)))

tools_files = sorted(os.listdir(os.path.join(ROOT, 'tools', 'r17')))
tools_ok = all(f in tools_files for f in ['player_head.py', 'player_rig.py', 'player_poses.py', 'player_pal.py', 'player_club.py', 'npc_rig.py', 'npc_pal.py',
                                           'r17lib.py', 'export.py', 'apply_to_repo.py', 'tail_template.js', 'README.md'])
check('A4. README 라운드 23 절(?v=20270102d · 매끄러운 머리 정돈 내역 · 검증) · tools/r17 README 라운드 23 메모 · 파이프라인 12파일 존재',
      '## 2027-01-02 라운드 23' in readme and '?v=20270102d' in readme and '라운드 23 메모' in r17_readme and tools_ok,
      ('## 2027-01-02 라운드 23' in readme, '라운드 23 메모' in r17_readme, tools_ok))

inv_ok = ('W: 43, H: 57, AX: 19, FOOT_ROW: 56, SCALE: 1' in art and 'function drawPlayer(ctx, P, t, hasWeapon, attackAnim, skillAnim, hurtAnim, invulnBlink, camX, pal, armor) {' in art
          and 'king: 1.8,' in cfg and 'const KING_FINAL = {' in cfg and 'w: 26, h: 26, dizzyH: 22,' in cfg
          and 'return Math.floor(v * 10 + 1e-9) / 10;' in cfg and 'function fullMaxHp() { return playerStats().hpMax; }' in eng
          and sorted(os.listdir(os.path.join(ROOT, 'assets', 'audio'))) == ['bgm_green_spring_village.mp3', 'bgm_king_slime_boss.mp3']
          and 'const R17_T_ATK = [0.06, 0.15, 0.25, 0.46, 0.74];' in art and 'const R17_T_SKL = [0.22, 0.34, 0.48, 0.68, 0.86];' in art
          and 'function r17DrawFrame(ctx, frName, sx, footY, flip, armor, hasWeapon) {' in art and '라운드 17' in rnd)
check('A5. 불변 — NB2 43×57 모듈 · BGM 2곡 · KING 101×79 / KING_FINAL 26×26 히트박스 · drawPlayer 11인자 · Fmt.floor1 · fullMaxHp · R17 렌더러/타이밍',
      inv_ok, inv_ok)


# ---- A6: 척추→목→턱 계약 + tilt 폐기 (전 29프레임) ----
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

tilt_ok = (all(v == 0 for v in tiltmap.values()) and all('tilt' not in PP.FRAMES[n] for n in PP.FRAMES)
           and all(hf['tilt'] == 0.0 for hf in [PR.head_frame(PP.FRAMES[n]) for n in PP.FRAMES]))
dip_ok = (PP.FRAMES['jump']['head_dip'] < 0 and PP.FRAMES['land']['head_dip'] > 0 and PP.FRAMES['over3']['head_dip'] > 0 and PP.FRAMES['idle1']['head_dip'] > 0)
a6_ok = (tilt_ok and dip_ok and all(v == 0 for v in uncovered.values()) and all(v >= 6 for v in neck_px.values())
         and all(abs(d) <= 0.6 for n, d in chin_d.items() if n not in ('hurt', 'over3', 'over4', 'skl3', 'skl4'))
         and abs(chin_d['hurt']) <= 2.5 and all(abs(chin_d[n]) <= 1.5 for n in ('over3', 'over4', 'skl3', 'skl4'))
         and all(abs(PP.FRAMES[n]['chin_y'] - (PR.head_frame(PP.FRAMES[n])['ty'] + PP.FRAMES[n].get('head_dip', 0))) < 1e-9 for n in PP.FRAMES))
check('A6. (라운드 23 계약) 전 29프레임 head_frame tilt == 0.0 · pose 에 tilt 키 없음 · 넥라인 구멍 0 · 목 피부 ≥6px · 턱↔목 중심 정렬(기본 ≤0.6px · 피격 ≤2.5 · 강경사 ≤1.5) · head_dip 분포',
      a6_ok, (sum(1 for v in tiltmap.values() if v != 0), max(uncovered.values()), min(neck_px.values()), {k: chin_d[k] for k in ['idle0', 'walk0', 'over3', 'skl3', 'hurt']}))

# ---- A7: 매끄러운 두상·머리카락 (플레이어) ----
hd = PH.build()
hb = hd.bbox()
rows = {}
for y in range(hb[1], hb[3] + 1):
    xs = [x for x in range(32) if hd.get(x, y) != '.']
    rows[y] = (xs[0], xs[-1], xs[-1] - xs[0] + 1)
ys = sorted(rows)
left = [rows[y][0] for y in ys]; right = [rows[y][1] for y in ys]
lstep = [left[i] - left[i - 1] for i in range(1, len(left))]
rstep = [right[i] - right[i - 1] for i in range(1, len(right))]
# 외곽선: 정수리→가운데 구간은 안쪽으로만(≤0, 즉 left 는 비증가·right 는 비감소), 가운데→턱 구간은 바깥으로만(역방향 왕복 0)
mid = left.index(min(left))                     # 가장 넓은 행(들 중 첫 행)
l_ok = all(v <= 0 for v in lstep[:mid]) and all(v >= 0 for v in lstep[mid:]) and max(abs(v) for v in lstep) <= 2
rmid = right.index(max(right))
r_ok = all(v >= 0 for v in rstep[:rmid]) and all(v <= 0 for v in rstep[rmid:]) and max(abs(v) for v in rstep) <= 2
top_diffs = [abs(PH.TOP[x] - PH.TOP[x - 1]) for x in range(6, 29) if x in PH.TOP and (x - 1) in PH.TOP]
fr_fore = [PH.FRINGE_P[x] - PH.FRINGE_P[x - 1] for x in range(12, 24)]
needle = max(max(PH.FRINGE_P[x] - max(PH.FRINGE_P[x - 1], PH.FRINGE_P[x + 1]), min(PH.FRINGE_P[x - 1], PH.FRINGE_P[x + 1]) - PH.FRINGE_P[x]) for x in range(8, 27))
hair_rows = {y: sum(1 for (x, yy), c in hd.px.items() if yy == y and c in 'HhdDJG') for y in range(hb[1], hb[3] + 1)}
hr = sorted(hair_rows.items())
hair_top_y = min(y for y, v in hair_rows.items() if v > 0)
from collections import Counter
cc = Counter(hd.px.values())
hair_left_over = sum(1 for (x, y), c in hd.px.items() if c in 'HhdDJG' and x < PH.CX - PH.FACE_RX - 1.5 and y >= 18)
far_left = sum(1 for (x, y), c in hd.px.items() if c in 'HhdDJG' and x <= 4)
face_only = PH.face_mask() - PH.hair_mask()
f24 = sorted(x for (x, y) in face_only if y == 24); f25 = sorted(x for (x, y) in face_only if y == 25)
a7_ok = (hb[2] - hb[0] + 1 <= 27 and hb[3] - hb[1] + 1 <= 28
         and len(PH.TOP) == 23 and max(top_diffs) <= 1
         and l_ok and r_ok
         and hair_top_y == 2 and len(PH.AHOGE_P) == 0 and not PH.LOCKS_P and not PH.TAIL
         and hr[1][1] == 7 and hr[2][1] <= 10 and hr[3][1] <= 15
         and max(abs(v) for v in fr_fore) <= 2 and needle <= 2
         and hair_left_over <= 2 and far_left == 0
         and (f24[-1] - f24[0] + 1) == 10 and (f25[-1] - f25[0] + 1) == 6
         and cc['G'] == 3 and cc['J'] >= 3 and cc['h'] >= 2 and cc['d'] >= 20 and cc['H'] >= 80
         and abs(cc['H'] + cc['h'] + cc['d'] + cc['J'] + cc['G'] - sum(1 for c in hd.px.values() if c in 'HhdDJG')) == 0)
check('A7. 매끄러운 두상·머리카락(플레이어) — 머리 25×26(≤27×28) · 돔 TOP 23열 이웃 차 ≤1px · 좌우 외곽선 행별 이동 ≤2px(왕복 꺾임 0) · 삐침 0(정수리 y=2·AHOGE 비어 있음) · 머리 행 폭 7→9→13(≤8/10/15) · 이마 머리선 이웃 차 ≤2px·1px 바늘 0 · 턱 U자(24행 10칸→25행 6칸) · 3톤(H/h/d + J + G 3px)',
      a7_ok, (hb, len(PH.TOP), max(top_diffs), max(abs(v) for v in lstep), max(abs(v) for v in rstep), hr[:3], max(abs(v) for v in fr_fore), needle, cc['G'], cc['H']))

# ---- A8: 차분한 역동성 ----
le = {n: p['lean'] for n, p in PP.FRAMES.items()}
hf = {n: p.get('head_fwd', 0.0) for n, p in PP.FRAMES.items()}
a8_ok = (le['over3'] == 3 and le['skl3'] == 3 and le['over4'] == 2 and le['skl4'] == 2 and le['hurt'] == -1 and hf['hurt'] == 1.5
         and max(abs(v) for v in le.values()) <= 3 and max(abs(v) for v in hf.values()) <= 1.5
         and le['walk0'] == 1 and le['walk1'] == 0 and le['rise3'] == 2 and le['over1'] == -1)
check('A8. 차분한 역동성 — over3·skl3 lean 3 · over4·skl4 lean 2 · hurt lean -1 · hurt head_fwd 1.5 (라운드 22: 6/7/5/4/-3/3.0) · 전 프레임 |lean| ≤3 · |head_fwd| ≤1.5 · 걷기 lean 1/0',
      a8_ok, (le['over3'], le['skl3'], le['over4'], le['skl4'], le['hurt'], hf['hurt'], max(abs(v) for v in le.values())))

# ---- A9: 보호구 정합 (전 29프레임) ----
gear_bad = []; helm_shift = {}; helm_same = {}
for n, p in PP.FRAMES.items():
    hf_ = PR.head_frame(p)
    L = PR.build_layers(p)
    ah = L['ahead'].shift(-PR.SHIFT_X, -PR.SHIFT_Y); ab = ah.bbox()
    head = L['_head'].shift(-PR.SHIFT_X, -PR.SHIFT_Y); hbx = head.bbox()
    head_top_abs = hbx[1] + hf_['hy']; head_l = hbx[0] + hf_['hx']; head_r = hbx[2] + hf_['hx']
    crown_x = [x + hf_['hx'] for (x, y) in head.px if y <= hbx[1] + 2]
    crown_c = sum(crown_x) / len(crown_x)
    cover = ab[0] + 1 <= crown_c <= ab[2] - 1 and ab[1] <= head_top_abs <= ab[1] + 2
    wdiff = abs((ab[2] - ab[0]) - (head_r - head_l))
    if not (cover and wdiff <= 5 and ab[2] >= head_r - 1 and ab[0] <= head_l + 1):
        gear_bad.append(n)
    helm_shift[n] = ab[0] + ab[2] - 2 * hf_['hx']
    helm_same[n] = hash(tuple(sorted((x - hf_['hx'], y - hf_['hy'], c) for (x, y), c in ah.px.items())))   # 머리 기준 상대 좌표 — 프레임 이동과 무관한 안전모 픽셀 모양
    torso = PR.torso_rows_shift(PR.place_center(PR.shade_torso(Spr.from_ascii(PR.TORSO)), p['wx'], hf_['ty']), p['lean'])
    vest = L['abody'].shift(-PR.SHIFT_X, -PR.SHIFT_Y)
    for (x, y) in hole_cells(torso):
        if vest.get(x, y) != '.':
            gear_bad.append(n + ':vest'); break
    if not (L.get('alegs') and L.get('afeet')):
        gear_bad.append(n + ':legs')
helm_follow = all(v == helm_shift['idle0'] for v in helm_shift.values()) and len(set(helm_same.values())) == 1
check('A9. 보호구 정합(전 29프레임) — 안전모가 정수리 덮음 · 머리 폭과 ±5px · 꼭대기 0~2px · 전 프레임 중심 이동 0·픽셀 동일(무시어) · 조끼는 넥라인 구멍 불침범 · 청바지/운동화 존재',
      not gear_bad and helm_follow, (gear_bad[:4], helm_shift['idle0'], helm_shift['over3'], len(set(helm_same.values()))))

# ---- A10: NPC 6인 머리 ----
npc_tables = {'weapon': (NR.MARCUS_TOP, NR.MARCUS_FRINGE), 'smith': (NR.BRON_TOP, NR.BRON_FRINGE), 'loot': (NR.ALDERIC_TOP, NR.ALDERIC_FRINGE),
              'potion': (NR.SYLVIA_TOP, NR.SYLVIA_FRINGE), 'snooze': (NR.SNOOZE_TOP, NR.SNOOZE_FRINGE), 'guard': (NR.GUARD_TOP, NR.GUARD_FRINGE)}
npc_bad = []
for k, (tp, fg) in npc_tables.items():
    if sorted(fg.keys()) != sorted(tp.keys()) or min(tp.keys()) != 6 or max(tp.keys()) != 28:
        npc_bad.append(k + ':keys')
    td = [abs(tp[x] - tp[x - 1]) for x in sorted(tp)[1:]]
    if max(td) > 1:
        npc_bad.append(k + ':dome')
    if max(abs(fg[x] - fg[x - 1]) for x in range(13, 24)) > 2:   # 이마 창 구간(13~23열) — 관자놀이 옆머리 경계(11→12열)는 긴 머리 락의 안쪽 선
        npc_bad.append(k + ':fore')
    nd = max(max(fg[x] - max(fg[x - 1], fg[x + 1]), min(fg[x - 1], fg[x + 1]) - fg[x]) for x in range(8, 27))
    if nd > 2:
        npc_bad.append(k + ':needle')
syl_long = min(NR.SYLVIA_FRINGE[6], NR.SYLVIA_FRINGE[7], NR.SYLVIA_FRINGE[8], NR.SYLVIA_FRINGE[26], NR.SYLVIA_FRINGE[27]) >= 19
bron_tall = min(NR.BRON_TOP.values()) == 1 and min(PH.TOP.values()) == 2
npc_b = {}
for k, fn in NR.BUILDERS.items():
    s = fn(True, 0); bb = s.bbox(); npc_b[k] = (bb[2] - bb[0] + 1, bb[3] - bb[1] + 1)
check('A10. NPC 6인 머리 — 전원 공용 build_head · 머리선 표가 돔 열(6..28)과 정확히 일치 · 돔 이웃 차 ≤1px · 이마 창(13~23열) 이웃 차 ≤2px · 1px 바늘 없음 · 실비아 긴 머리(6~8·26~27열 19행 이하) · 브론 돔 1칸 높음(y=1)',
      not npc_bad and syl_long and bron_tall,
      (npc_bad[:4], syl_long, bron_tall, {k: npc_b[k] for k in ['potion', 'smith']}))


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
    ci = {h: cnt(idle, h) for h in ['#ffffff', '#6a4126', '#4c2d18', '#fafaf6', '#7398cc', '#eef1ee', '#f0bc7c', '#3d5c8c', '#e0ac82', '#c08a62', '#b39a86']}
    ca = {h: cnt(armored, h) for h in ['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8']}
    check('B2. 플레이어 실측 — 작은 눈(흰 하이라이트 #ffffff ≤ 2px) · 갈색 머리(#6a4126 ≥ 80 · 머리 그늘 #4c2d18 ≥ 20) · 광택 #f0bc7c == 3 · 흰 티(#fafaf6 ≥ 40 · #eef1ee ≥ 10) · 줄무늬 반바지(#7398cc ≥ 20 · #3d5c8c ≥ 3) · 목 그늘(#e0ac82 ≥ 4 · #c08a62 ≥ 2) · 넥라인 테두리(#b39a86 ≥ 6)',
          ci['#ffffff'] <= 2 and ci['#6a4126'] >= 80 and ci['#4c2d18'] >= 20 and ci['#fafaf6'] >= 40 and ci['#eef1ee'] >= 10 and ci['#7398cc'] >= 20 and ci['#3d5c8c'] >= 3 and ci['#f0bc7c'] == 3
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
    page.screenshot(path=f'{SHOTS}/r23_village_live.png')
    vil = count_colors(['#fafaf6', '#7398cc', '#b9bcc4', '#7a5230', '#c8742e', '#3956b0'], [0, 120, 480, 215])

    ev("""(() => { const E = SL.Engine; E.debug.warp('meadow', 175); E.P.x = 170; E.P.y = 208; E.P.vy = 0; E.P.onGround = true; E.P.facing = 1; E.P.attackCd = 0; E.P.skillCd = 0; E.P.attackSeq = 0; E.P.lastAttackAt = 0; E.P.attackAnim = 0; E.P.skillAnim = 0; E.P.hurtAnim = 0; E.P.landT = 0;
      const w = E.debug.giveStick(); E.debug.weaponStats(w.uid, { critRate: 100 }); E.setEquip(w.uid);
      const g = E.rt.monsters.green_A; g.alive = true; g.hp = 388; g.maxHp = 388; g.hpGhost = 388; g.x = 214; g.homeX = 214; g.state = 'idle'; g.vx = 0; g.cd = 999; g.jy = 0; g.knockT = 0; g.knockVx = 0; g.hitFlash = 0;
      E.rt.floats.length = 0; E.rt.fx.length = 0; })()""")
    step(5)
    ev("(() => { const E = SL.Engine; const r = Math.random; Math.random = () => 0.0; E.P.attackCd = 0; E.attack(); Math.random = r; })()")
    step(6)
    page.screenshot(path=f'{SHOTS}/r23_meadow_combat_live.png')
    mead = count_colors(['#fafaf6', '#7398cc'], [0, 130, 480, 215])

    ev("""(() => { const E = SL.Engine; E.debug.warp('boss', 200); E.P.x = 236; E.P.y = 208; E.P.vy = 0; E.P.onGround = true; E.P.facing = 1;
      E.debug.setHp(999); const K = E.rt.king; K.alive = true; K.phase = 1; K.hp = 1000; K.maxHp = 1000; K.hpGhost = 1000; K.mode = 'idle'; K.cd = 99; K.x = 336; K.yOff = 0; K.hitFlash = 0;
      E.rt.floats.length = 0; E.rt.fx.length = 0; E.rt.cutscene = null; })()""")
    step(14)
    page.screenshot(path=f'{SHOTS}/r23_boss_room_live.png')
    boss_king = sum(count_colors(['#1e212b', '#2c313f', '#13151d'], [150, 120, 480, 215]).values())
    boss_gold = sum(count_colors(['#f2b533', '#ffe27c'], [150, 90, 480, 215]).values())
    boss_pl = count_colors(['#fafaf6'], [100, 120, 300, 215])['#fafaf6']
    check('B6. 인게임 라이브(1440×810) — 마을(플레이어·NPC 새 팔레트 존재) · 초원 평타 임팩트(플레이어 #fafaf6/#7398cc > 0) · 보스방(유지된 심플 블랙 킹 #1e212b/#2c313f/#13151d ≥ 2500 · 골드 ≥ 350 · 새 플레이어 #fafaf6 ≥ 40) · 에러 0',
          all(v > 0 for v in vil.values()) and mead['#fafaf6'] > 0 and mead['#7398cc'] > 0 and boss_king >= 2500 and boss_gold >= 350 and boss_pl >= 40 and errors == [],
          (vil, mead, boss_king, boss_gold, boss_pl, errors[:2]))

    shot_info = {}
    for f in ['r23_head_zoom_before_after.png', 'r23_player_all_frames_sheet.png', 'r23_npcs_before_after.png', 'r23_village_live.png', 'r23_meadow_combat_live.png', 'r23_boss_room_live.png']:
        fp = os.path.join(SHOTS, f)
        shot_info[f] = (Image.open(fp).size if os.path.isfile(fp) else None, os.path.getsize(fp) if os.path.isfile(fp) else None)
    live_ok = all(n in shot_info and shot_info[n][0] is not None and shot_info[n][1] > 20000 for n in shot_info)
    check('B7. 스크린샷 6종 저장 — r23_head_zoom_before_after(라운드 22↔23 머리 8배 · 대기·걷기·평타·안전모) · r23_player_all_frames_sheet(전 29프레임 4배) · r23_npcs_before_after(NPC 6인 4배 비교) · r23_village_live · r23_meadow_combat_live · r23_boss_room_live (라이브 3종 1440×810)',
          live_ok and shot_info['r23_village_live.png'][0] == (1440, 810) and shot_info['r23_meadow_combat_live.png'][0] == (1440, 810) and shot_info['r23_boss_room_live.png'][0] == (1440, 810)
          and shot_info['r23_head_zoom_before_after.png'][0][0] >= 1000 and shot_info['r23_player_all_frames_sheet.png'][0][0] >= 2000 and shot_info['r23_npcs_before_after.png'][0][0] >= 1000,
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
    json.dump([{'name': n, 'ok': ok, 'extra': e[:900]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round23.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
