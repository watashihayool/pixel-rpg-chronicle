#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.3v — 2026-12-29 라운드 14j (?v=20261229j) 검증

사용자가 「굳」으로 확정한 3개 시안을 그대로 슬라이스해 반영했는지 검증한다.
 1) player_equipped_4motions_preview.png  → 풀장착 플레이어 4모션 equip_idle/walk/run/attack (48px, 공통 배율)
 2) npc_5_front_distinct_poses_preview.png → 정면 NPC 5인 bron/marcus/sylvia/alderic/snooze_stand (48px)
 3) village_3_shops_matched_pixel_preview.png → 상점 건물 3채 shop_forge/shop_potion/shop_loot (공통 배율 0.32, 높이 92~102px)

 0. 정적 에셋: 3개 시안에서 재슬라이스한 픽셀과 100% 동일 · 바이너리 알파 · 따뜻한 갈색 외곽선/명암 · 같은 48px 키 · NPC 5인 서로 다른 포즈
    · snooze_sit/snooze_mid/guard 불변 · 건물 3채 같은 픽셀 배율 · 대장간 연기 제거
 1. 풀장착 동작: 보호구 4종 표시 + 막대기 → equip 4모션(오버레이·별도 막대기 라인 0, 픽셀 1:1 일치) / idle↔walk 교차 · 점프·빠른이동=run · 공격=attack
    · 일부 벗김·눈 토글 숨김·맨손 → 기존 base_0~3 + 보호구 오버레이 + 손 소켓 막대기 라인 (스탯 불변)
 2. 정면 NPC 5인 렌더 · 스누즈 포탈(앉기/일어나기) 불변
 3. 상점 건물 3채: 마을(town) MAP_DATA.buildings → 브론(대장간)·알데릭(전리품)·실비아(물약) 바로 뒤 같은 바닥선(GY) · NPC/이름표보다 뒤 레이어
 4. 회귀: 0.3v · 커마 비활성 · 스누즈 x=912 · 강화창 등급순 · 대화 초상화 반전 · 우하단 대화 버튼 없음 · 원형 보호막 66×66
 + 대표 스크린샷: r14j_village_full · r14j_npc_5_and_player_compare · r14j_player_4motions_zoom · r14j_shops_with_npcs_zoom
"""
import functools, http.server, os, socketserver, threading, json, re, subprocess, sys, hashlib, math, base64, io
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
import numpy as np
from playwright.sync_api import sync_playwright
from PIL import Image
from collections import deque

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPR = os.path.join(ROOT, 'assets', 'sprites')
PLAYER = os.path.join(SPR, 'player')
BLD = os.path.join(SPR, 'buildings')
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
ART = os.environ.get('ART_CONCEPTS', '/workspace/work/art_concepts')
results = []


def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/index.html'
VER = '?v=20261229j'
SHOT_NAMES = ['r14j_village_full', 'r14j_npc_5_and_player_compare', 'r14j_player_4motions_zoom', 'r14j_shops_with_npcs_zoom']


def rgba_stats(a):
    H, W = a.shape[:2]
    alphas = sorted(set(int(v) for v in a[:, :, 3].ravel().tolist()))
    op = a[:, :, 3] > 0
    cols = {}
    for y in range(H):
        for x in range(W):
            if op[y, x]:
                c = tuple(int(v) for v in a[y, x, :3]); cols[c] = cols.get(c, 0) + 1
    bcols = []
    for y in range(H):
        for x in range(W):
            if not op[y, x]: continue
            nb = (y == 0 or not op[y - 1, x]) or (y == H - 1 or not op[y + 1, x]) or (x == 0 or not op[y, x - 1]) or (x == W - 1 or not op[y, x + 1])
            if nb: bcols.append(tuple(int(v) for v in a[y, x, :3]))
    bm = np.mean(np.array(bcols, np.float32), axis=0) if bcols else np.zeros(3)
    vis = np.zeros((H, W), bool); q = deque()
    for x in range(W):
        for y in (0, H - 1):
            if not op[y, x] and not vis[y, x]: vis[y, x] = True; q.append((y, x))
    for y in range(H):
        for x in (0, W - 1):
            if not op[y, x] and not vis[y, x]: vis[y, x] = True; q.append((y, x))
    while q:
        cy, cx = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < H and 0 <= nx < W and not op[ny, nx] and not vis[ny, nx]: vis[ny, nx] = True; q.append((ny, nx))
    rows = np.where(op.any(axis=1))[0]
    return {
        'size': (W, H), 'alphas': alphas, 'colors': len(cols), 'opaque': int(op.sum()),
        'bnd_colors': len(set(bcols)), 'bmean': [round(float(v), 1) for v in bm],
        'holes': int((~op & ~vis).sum()), 'rows': (int(rows.min()), int(rows.max())) if len(rows) else None,
        'marker': any(k in cols for k in ((0, 255, 255), (255, 0, 255), (128, 0, 128))),
        'yellow': sum(v for k, v in cols.items() if k[0] > 200 and k[1] > 150 and k[2] < 120),
        'skin': sum(v for k, v in cols.items() if k[0] > 215 and 150 < k[1] < 225 and 120 < k[2] < 190),
        'blue': sum(v for k, v in cols.items() if k[2] > k[0] + 25 and k[2] > 120),
        'steel': sum(v for k, v in cols.items() if abs(k[0] - k[1]) < 25 and abs(k[1] - k[2]) < 30 and 70 < k[0] < 200 and k[2] >= k[0]),
        'red': sum(v for k, v in cols.items() if k[0] > 150 and k[1] < 110 and k[2] < 100),
        'green': sum(v for k, v in cols.items() if k[1] > k[0] + 10 and k[1] > k[2] + 10),
        'orange': sum(v for k, v in cols.items() if k[0] > 190 and 80 < k[1] < 190 and k[2] < 110),
    }


def norm48(a):
    """48x48 캔버스 바닥·가로 중앙 정렬 — 서로 다른 크기 스프라이트 비교용."""
    c = np.zeros((48, 48, 4), np.uint8); h, w = a.shape[:2]; x0 = (48 - w) // 2
    c[48 - h:48, x0:x0 + w] = a
    return c


def diff_frac(a, b):
    A = norm48(a); B = norm48(b); op = (A[:, :, 3] > 0) | (B[:, :, 3] > 0)
    d = (np.abs(A.astype(int) - B.astype(int)).sum(axis=2) > 30) & op
    return float(d.sum()) / max(1, int(op.sum()))


# ============================================================
# 0. 정적 에셋 검사 — 3개 확정 시안 직접 슬라이스
# ============================================================
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import build_assets_r14 as B
import rebuild_sprites_r14j as RJ

EQ = ['idle', 'walk', 'run', 'attack']
EXPECT_EQ = [(24, 48), (26, 48), (31, 48), (35, 48)]
eq_imgs = [Image.open(os.path.join(PLAYER, f'equip_{n}.png')).convert('RGBA') for n in EQ]
eq_arrs = [np.array(im) for im in eq_imgs]
eq_stats = [rgba_stats(a) for a in eq_arrs]
ok_eq = True; eq_det = []
for i, st in enumerate(eq_stats):
    # 4포즈 공통 배율(머리 정렬): 서기/걷기 0~47행, 다리를 접은 run/attack 은 0~44행(발이 3px 위 → 공중/대시 자세)
    exp_rows = (0, 47) if i < 2 else (0, 44)
    ok_one = (st['size'] == EXPECT_EQ[i] and st['alphas'] == [0, 255] and st['colors'] >= 50 and 700 <= st['opaque'] <= 800
              and st['bnd_colors'] >= 20 and st['bmean'][0] > st['bmean'][1] > st['bmean'][2] and (st['bmean'][0] - st['bmean'][2]) >= 30
              and st['yellow'] >= 120 and st['orange'] >= 90 and st['skin'] >= 100 and st['rows'] == exp_rows
              and not st['marker'] and st['holes'] <= 14)
    eq_det.append({k: st[k] for k in ('size', 'colors', 'opaque', 'bnd_colors', 'bmean', 'rows', 'yellow', 'skin', 'orange', 'holes')})
    if not ok_one: ok_eq = False
check('0a. 풀장착 4모션 equip_idle/walk/run/attack: 24/26/31/35×48 · 바이너리 알파 · 54~56색 따뜻한 명암 · 갈색 외곽선(≥20색) · 안전모 노랑·조끼 주황·피부 · 구 마커 0 · 머리 꼭대기 0행 정렬(공통 배율)',
      ok_eq, eq_det)

# 0b. 재슬라이스 100% 동일 + 4포즈 머리(안전모) 크기 동일(공통 배율)
src_p = RJ._load(RJ.SRC_PLAYER)
mask_p = B.remove_bg(src_p, tol=40, fringe=72)
PWIN = [('idle', 80, 320, 180, 600), ('walk', 345, 610, 180, 600), ('run', 630, 935, 170, 570), ('attack', 955, 1290, 200, 600)]
hs = []
for nm, x0, x1, y0, y1 in PWIN:
    ys, xs = np.where(mask_p[y0:y1, x0:x1]); hs.append(int(ys.max() - ys.min() + 1))
k_common = 48.0 / max(hs)
reslice_eq = True
for i, (nm, x0, x1, y0, y1) in enumerate(PWIN):
    ex = RJ.slice_char_scaled(src_p, mask_p, x0, x1, y0, y1, k_common, 48)
    if not np.array_equal(ex, eq_arrs[i]): reslice_eq = False
helm_w = []
for a in eq_arrs:
    I = a.astype(int); op = I[:, :, 3] > 0
    yel = op & (I[:, :, 0] > 200) & (I[:, :, 1] > 150) & (I[:, :, 2] < 120); yel[11:] = False
    helm_w.append(max((int(np.where(yel[y])[0].max() - np.where(yel[y])[0].min() + 1) for y in range(11) if yel[y].any()), default=0))
check('0b. equip 4포즈 = player_equipped_4motions_preview.png 재슬라이스와 픽셀 100% 동일 · 공통 배율 k=48/406(bbox 406/406/384/384) · 4포즈 안전모 폭 17±2px 로 동일(캐릭터 크기 불변)',
      reslice_eq and hs == [406, 406, 384, 384] and max(helm_w) - min(helm_w) <= 2 and min(helm_w) >= 15,
      {'eq': bool(reslice_eq), 'k': round(k_common, 6), 'src_h': hs, 'helm_w': helm_w})

# 0c. 정면 NPC 5인 — 교체 + 재슬라이스 동일 + 서로 다른 포즈/직업
NPC_ORDER = ['bron', 'marcus', 'sylvia', 'alderic', 'snooze_stand']
EXPECT_NPC = [(28, 48), (23, 48), (22, 48), (22, 48), (27, 48)]
src_n = RJ._load(RJ.SRC_NPC)
mask_n = B.remove_bg(src_n, tol=40, fringe=72)
NWIN = [('bron', 60, 320, 185, 605), ('marcus', 330, 560, 185, 605), ('sylvia', 570, 775, 185, 605),
        ('alderic', 808, 1015, 185, 605), ('snooze_stand', 1032, 1280, 185, 605)]
npc_arrs = []; npc_stats = []; npc_reslice = True
for i, (nm, x0, x1, y0, y1) in enumerate(NWIN):
    a = np.array(Image.open(os.path.join(SPR, nm + '.png')).convert('RGBA'))
    npc_arrs.append(a); npc_stats.append(rgba_stats(a))
    ex = RJ.slice_char(src_n, mask_n, x0, x1, y0, y1)
    if not np.array_equal(ex, a): npc_reslice = False
ok_npc = True; npc_det = []
for i, st in enumerate(npc_stats):
    ok_one = (st['size'] == EXPECT_NPC[i] and st['alphas'] == [0, 255] and st['colors'] >= 50 and 700 <= st['opaque'] <= 1000
              and st['bnd_colors'] >= 14 and st['bmean'][2] < 100 and (st['bmean'][0] > st['bmean'][2] or i == 4) and st['rows'] == (0, 47) and st['skin'] >= 60
              and not st['marker'] and st['holes'] <= 8)
    npc_det.append({k: st[k] for k in ('size', 'colors', 'opaque', 'bnd_colors', 'bmean', 'skin', 'blue', 'steel', 'green', 'red')})
    if not ok_one: ok_npc = False
sig_ok = (npc_stats[0]['red'] >= 60 and npc_stats[0]['skin'] >= 100          # 브론: 앞치마 갈색·수염
          and npc_stats[1]['steel'] >= 80                                    # 마커스: 강철 갑옷
          and npc_stats[2]['green'] >= 60 and npc_stats[2]['skin'] >= 100    # 실비아: 초록 앞치마
          and npc_stats[3]['skin'] >= 90 and npc_stats[3]['red'] >= 15       # 알데릭: 안경·장부
          and npc_stats[4]['blue'] >= 200)                                   # 스누즈: 파란 망토
pair_min = 1.0
for i in range(5):
    for j in range(i + 1, 5):
        pair_min = min(pair_min, diff_frac(npc_arrs[i], npc_arrs[j]))
check('0c. 정면 NPC 5인 bron/marcus/sylvia/alderic/snooze_stand: 28/23/22/22/27×48 · 바이너리 알파 · 56색 · 갈색 외곽선 · 재슬라이스 100% 동일 · 직업 시그니처 색(앞치마·강철·초록·장부·파란 망토) · 5인 서로 다른 포즈(픽셀 diff ≥ 0.7)',
      ok_npc and npc_reslice and sig_ok and pair_min >= 0.70, {'reslice': bool(npc_reslice), 'pair_min_diff': round(pair_min, 3), 'sig': sig_ok, 'det': npc_det})

# 0d. 스누즈 앉기/일어나기·경호원 불변 (포탈 기능 유지)
kept = {}
for n, exp in [('snooze_sit', (33, 38)), ('snooze_mid', (45, 48)), ('guard', (25, 48))]:
    im = Image.open(os.path.join(SPR, n + '.png')); kept[n] = im.size
check('0d. snooze_sit(33×38) · snooze_mid(45×48) · guard(25×48) 기존 파일 불변 — 스누즈 앉기/일어나기 3포즈·경호원 유지',
      all(kept[n] == exp for n, exp in [('snooze_sit', (33, 38)), ('snooze_mid', (45, 48)), ('guard', (25, 48))]), kept)

# 0e. 상점 건물 3채 — 공통 배율 0.32 · 높이 88~104px · 재슬라이스 동일 · 연기 제거
BLDS = ['shop_forge', 'shop_potion', 'shop_loot']
EXPECT_BLD = [(131, 102), (124, 94), (128, 92)]
SRC_H = [318, 293, 288]
SRC_W = [410, 387, 399]
src_b = RJ._load(RJ.SRC_BLD)
mask_b = B.remove_bg(src_b, tol=40, fringe=72)
mask_b[:249, 40:480] = False
BWIN = [('shop_forge', 40, 480, 249, 600), ('shop_potion', 480, 890, 240, 600), ('shop_loot', 880, 1310, 240, 600)]
bld_arrs = []; bld_stats = []; bld_reslice = True
for i, (nm, x0, x1, y0, y1) in enumerate(BWIN):
    a = np.array(Image.open(os.path.join(BLD, nm + '.png')).convert('RGBA'))
    bld_arrs.append(a); bld_stats.append(rgba_stats(a))
    ex = RJ.slice_building(src_b, mask_b, x0, x1, y0, y1)
    if not np.array_equal(ex, a): bld_reslice = False
ok_bld = True; bld_det = []
for i, st in enumerate(bld_stats):
    W, H = st['size']
    ratio = H / float(SRC_H[i])
    ok_one = (st['size'] == EXPECT_BLD[i] and 88 <= H <= 104 and abs(ratio - RJ.BLD_K) <= 0.01 and st['alphas'] == [0, 255]
              and st['colors'] >= 55 and st['bnd_colors'] >= 15 and st['bmean'][0] > st['bmean'][2] and st['rows'] == (0, H - 1))
    bld_det.append({'size': st['size'], 'colors': st['colors'], 'bnd': st['bnd_colors'], 'bmean': st['bmean'], 'ratio': round(ratio, 4), 'opaque': st['opaque']})
    if not ok_one: ok_bld = False
# 대장간 연기 제거: 위쪽 5행은 굴뚝 폭만 (≤ 30px)
fg = bld_arrs[0][:5, :, 3] > 0
top_w = max(int(r.sum()) for r in fg)
# 바닥선: 마지막 행이 가로로 넓게(건물 기단) 채워져 있다
base_w = int((bld_arrs[0][-1, :, 3] > 0).sum())
check('0e. 상점 건물 3채 shop_forge/shop_potion/shop_loot: 131×102 / 124×94 / 128×92 (높이 92~102, 공통 배율 0.32 = 세 건물 픽셀 굵기 동일) · 64색 · 재슬라이스 100% 동일 · 대장간 연기 제거(상단 5행 ≤30px 굴뚝만) · 기단 바닥선 채움',
      ok_bld and bld_reslice and top_w <= 30 and base_w >= 100, {'reslice': bool(bld_reslice), 'top_w': top_w, 'base_w': base_w, 'det': bld_det})

vf = subprocess.run([sys.executable, os.path.join(ROOT, 'tests', 'verify_formulas.py')], capture_output=True, text=True)
check('0v. verify_formulas.py ALL PASS', 'ALL PASS' in vf.stdout and vf.returncode == 0,
      vf.stdout.strip().splitlines()[-1] if vf.stdout.strip() else vf.returncode)

# ============================================================
# 브라우저 검증
# ============================================================
errors, fails, statuses = [], [], []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('response', lambda r: (statuses.append((r.status, r.url)), fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None))
    ev = lambda js: page.evaluate(js)

    page.goto(URL, wait_until='load'); page.wait_for_timeout(700)
    for _ in range(40):
        if ev("SL.Art.assetsStatus().ready"): break
        page.wait_for_timeout(150)

    # ---------- A. 버전 · 메타 ----------
    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    check('A1. index.html 캐시 버전 ?v=20261229j 12곳 · 옛 i/h/g/f 0개', html.count(VER) == 12 and '?v=20261229i' not in html and '?v=20261229h' not in html and '?v=20261229g' not in html and '?v=20261229f' not in html, html.count(VER))
    check('A2. 0.3v 표기 유지 · 타이틀/로고 · 「모험의 숲 RPG」', '<title>모험의 숲 RPG 0.3v</title>' in html and '모험의 숲 RPG' in page.inner_text('.logo') and '0.3v' in page.inner_text('#title-screen'))
    check('A3. 커스터마이징 UI 비활성 유지: #customize-screen · #btn-customize · 「외형 변경」 0개',
          all(k not in html for k in ['customize-screen', 'cz-hair', 'btn-customize', 'status-customize-btn', '외형 변경'])
          and page.locator('#btn-customize').count() == 0 and page.locator('#customize-screen').count() == 0)
    ast = json.loads(ev("JSON.stringify(SL.Art.assetsStatus())"))
    check('A4. 에셋 로드 ready · failed 0 · 총 86개(기존 75 + 풀장착 4 + 건물 3 + …)', ast['ready'] and ast['failed'] == [] and ast['total'] == 86, (ast['loaded'], ast['total']))
    meta = json.loads(ev("""JSON.stringify((() => { const R = SL.R14; return {
      equip: Object.keys(R.equip).map(k => ({ k: k, w: R.equip[k].w, h: R.equip[k].h, ax: R.equip[k].ax, ay: R.equip[k].ay, src: R.equip[k].src })),
      bld: Object.keys(R.buildings).map(k => ({ k: k, w: R.buildings[k].w, h: R.buildings[k].h, ax: R.buildings[k].ax, ay: R.buildings[k].ay, src: R.buildings[k].src })),
      npcs: Object.keys(R.npcs).map(k => ({ k: k, w: R.npcs[k].w, h: R.npcs[k].h, ax: R.npcs[k].ax })),
      townB: SL.World.MAP_DATA.town.buildings, npcX: { m: SL.World.NPCS.weapon_merchant.x, b: SL.World.NPCS.blacksmith.x, al: SL.World.NPCS.loot_merchant.x, s: SL.World.NPCS.potion_merchant.x, sn: SL.World.NPCS.snooze.x },
      drawBld: typeof SL.Art.drawBuildings
    }; })())"""))
    dd = lambda lst: [[x['w'], x['h']] for x in lst]
    check('A5. R14.equip 4모션(24/26/31/35×48 · ay 48) · R14.buildings 3채(131×102/124×94/128×92 · ay=h) · R14.npcs 정면 5인 크기 갱신 · World.town.buildings 3채→브론/알데릭/실비아 · NPC x 불변(118/246/382/516/912)',
          [x['k'] for x in meta['equip']] == EQ and dd(meta['equip']) == [list(e) for e in EXPECT_EQ] and all(x['ay'] == 48 and x['src'].endswith('equip_%s.png' % x['k']) for x in meta['equip'])
          and [x['k'] for x in meta['bld']] == BLDS and [x['k'] for x in meta['bld']] and all((x['w'], x['h']) == e for x, e in zip(meta['bld'], EXPECT_BLD)) and all(x['ay'] == x['h'] for x in meta['bld'])
          and [(x['w'], x['h']) for x in meta['npcs'] if x['k'] in NPC_ORDER] == EXPECT_NPC
          and meta['townB'] == [{'key': 'shop_forge', 'npc': 'blacksmith'}, {'key': 'shop_loot', 'npc': 'loot_merchant'}, {'key': 'shop_potion', 'npc': 'potion_merchant'}]
          and meta['npcX'] == {'m': 118, 'b': 246, 'al': 382, 's': 516, 'sn': 912} and meta['drawBld'] == 'function',
          {'equip': dd(meta['equip']), 'bld': dd(meta['bld']), 'townB': meta['townB']})

    # ---------- B. 새 게임 즉시 초록샘 마을 ----------
    page.click('#btn-new'); page.wait_for_timeout(900)
    s0 = json.loads(ev("JSON.stringify((() => ({ screen: __SLIME__.UI.screen(), modal: __SLIME__.UI.isModalOpen(), cz: __SLIME__.UI.isCustomizeOpen(), map: SL.Engine.getState().player.map, weapons: SL.Engine.getState().weapons.length }))())"))
    check('B1. [새 모험 시작] → 외형 설정 없이 곧바로 초록샘 마을 (screen game · 모달 false · 커마 false · map town)',
          s0['screen'] == 'game' and s0['modal'] is False and s0['cz'] is False and s0['map'] == 'town' and s0['weapons'] == 0, s0)
    ev("__SLIME__.UI.openCustomize('title'); __SLIME__.UI.openCustomize('game')"); page.wait_for_timeout(120)
    check('B2. openCustomize() no-op · #customize-screen DOM 없음', ev("__SLIME__.UI.isCustomizeOpen()") is False and page.locator('#customize-screen').count() == 0)

    # ---------- C. 풀장착 4모션 ----------
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()")
    # 먼저 맨손·보호구 없음 → equip 미사용
    ev("(() => { const E = SL.Engine; E.debug.warp('town', 340); E.P.facing = 1; })()"); page.wait_for_timeout(400)
    bare = json.loads(ev("JSON.stringify({ eq: SL.Art.getEquipTrace(), wt: SL.Art.getWeaponTrace() })"))
    check('C1. 맨손·보호구 0: 풀장착 스프라이트 미사용(equip trace null · 무기 trace null)', bare['eq'] is None and bare['wt'] is None, bare)

    # 풀장착(보호구 4종 + 막대기)
    ev("""(() => { const E = SL.Engine; E.debug.giveStick(); ['helmet','vest','pants','sneakers'].forEach(d => { const a = E.debug.grantArmor(d); E.debug.setEquipArmor(a.uid); }); E.debug.warp('town', 340); E.rt.floats.length = 0; E.rt.fx.length = 0; })()""")
    page.wait_for_timeout(900)
    stats_full = json.loads(ev("JSON.stringify({ hpMax: SL.Engine.playerStats().hpMax, atk: SL.Engine.playerStats().atk, movePct: SL.Engine.playerStats().movePct })"))
    full_idle = json.loads(ev("JSON.stringify(SL.Art.getEquipTrace())"))
    check('C2. 풀장착(보호구 4종 표시 + 막대기) 인게임: equip_idle 스프라이트 사용(pose idle · src equip_idle.png · 24×48 · ax 12 · ay 48) · 별도 막대기 라인 없음(weaponTrace null)',
          full_idle is not None and full_idle['pose'] == 'idle' and full_idle['src'].endswith('equip_idle.png') and full_idle['w'] == 24 and full_idle['h'] == 48 and full_idle['ay'] == 48 and full_idle['ax'] == 12
          and ev("SL.Art.getWeaponTrace()") is None, full_idle)

    # C3. 픽셀 1:1 — drawPlayer(풀장착) 캔버스 == equip 스프라이트(앵커 배치) + 그림자 16×2 만 (오버레이·별도 막대기 라인 0px)
    pix = json.loads(ev("""(() => {
      const A = SL.Art, E = SL.Engine;
      const full = ['head','body','legs','feet'].map(sl => ({})).reduce((o, v, i) => { o[['head','body','legs','feet'][i]] = v; return o; }, {});
      const out = {};
      function shot(P, atk, skl, t) {
        const c = document.createElement('canvas'); c.width = 128; c.height = 140; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        A.drawPlayer(x, P, t, { defId: 'STICK' }, atk || 0, skl || 0, 0, false, 0, A.lookDefaults(), full);
        const tr = A.getEquipTrace(); const d = x.getImageData(0, 0, 128, 140).data;
        let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
        return { pose: tr ? tr.pose : null, bob: tr ? tr.bob : null, f: tr ? tr.facing : null, w: tr ? tr.w : null, ax: tr ? tr.ax : null, nz: n, data: Array.from(d) };
      }
      const baseP = { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 };
      out.idle = shot(baseP, 0, 0, 0);
      out.walk = shot(Object.assign({}, baseP, { moving: true, animT: 0.02 }), 0, 0, 0);
      out.run = shot(Object.assign({}, baseP, { onGround: false }), 0, 0, 0);
      out.attack = shot(baseP, 0.2, 0, 0);
      out.fast = shot(Object.assign({}, baseP, { moving: true, animT: 0.02, speedUntil: Date.now() + 5000 }), 0, 0, 0);
      out.skill = shot(baseP, 0, 0.4, 0);
      out.flip = shot(Object.assign({}, baseP, { facing: -1 }), 0, 0, 0);
      out.bobT = shot(baseP, 0, 0, 0.3);
      return JSON.stringify(out);
    })()"""))
    # 파이썬에서 기대 캔버스 구성: 그림자(0.24)*16×2 + equip 스프라이트
    eq_map = {n: np.array(Image.open(os.path.join(PLAYER, f'equip_{n}.png')).convert('RGBA')) for n in EQ}
    def expect_canvas(pose, flip=False, bob=0, air=False):
        c = np.zeros((140, 128, 4), np.float64)
        # 그림자: 착지 시 ctx.fillRect(64-8, 110, 16, 2, rgba(0,0,0,0.24)) over transparent → alpha 61.2
        # 공중(!onGround)이면 그림자는 바닥선 GY=208 에 그려져 이 캔버스(높이 140) 밖 → 없음
        if not air:
            c[110:112, 56:72] = [0, 0, 0, 61.2]
        sp = eq_map[pose].astype(np.float64); h, w = sp.shape[:2]
        # JS Math.round(14.5)=15, Math.round(18.5)=19, Math.round(13.5)=14 (half up)
        ax = int(math.floor({'idle': 12.0, 'walk': 14.5, 'run': 18.5, 'attack': 13.5}[pose] + 0.5))
        x0 = 64 - ax
        if not flip:
            for y in range(h):
                for x in range(w):
                    if sp[y, x, 3] > 0: c[110 - 48 + bob + y, x0 + x] = sp[y, x]
        else:
            # scale(-1,1) around sx=64: screen x = 64 + (ax - 1 - x) → 좌우 반전
            for y in range(h):
                for x in range(w):
                    if sp[y, x, 3] > 0: c[110 - 48 + bob + y, 64 + (ax - 1) - x] = sp[y, x]
        return c
    def cmp_canvas(d, pose, flip=False, bob=0, air=False):
        got = np.array(d, np.float64).reshape(140, 128, 4)
        exp = expect_canvas(pose, flip, bob, air)
        # 완전 투명끼리 비교, 보이는 픽셀 RGBA 비교(그림자 alpha 반올림 ±1)
        ga = got[:, :, 3]; ea = exp[:, :, 3]
        if not np.array_equal(ga > 0, ea > 0): return False, int((ga > 0).sum()), int((ea > 0).sum())
        vis = ea > 0
        if not np.array_equal(got[vis][:, :3], np.round(exp[vis][:, :3])): return False, int(vis.sum()), -1
        if not np.all(np.abs(ga[vis] - ea[vis]) <= 1.0): return False, int(vis.sum()), -2
        return True, int(got[..., 3].sum() / 255), int(exp[..., 3].sum() / 255)
    cmp_res = {}
    cmp_ok = True
    for key, pose, bob, air in [('idle', 'idle', 0, False), ('walk', 'walk', 0, False), ('run', 'run', 0, True), ('attack', 'attack', 0, False)]:
        d = pix[key]
        okc, n1, n2 = cmp_canvas(d['data'], pose, False, bob, air)
        cmp_res[key] = {'pose': d['pose'], 'ok': okc, 'px': n1}
        if d['pose'] != pose or not okc: cmp_ok = False
    check('C3. drawPlayer 풀장착 캔버스 = equip 스프라이트 1:1 + 그림자 16×2 뿐 (기존 보호구 오버레이·별도 막대기 라인 0px) — idle/walk/run/attack 4포즈 전부',
          cmp_ok and all(pix[k]['bob'] == 0 for k in ('idle', 'walk', 'run', 'attack')) and ev("SL.Art.getWeaponTrace()") is None, cmp_res)

    # C4. 공격·스킬 → attack · 점프 → run · 빠른 이동(신속 물약) → run
    check('C4. 동작 분기: 스킬 → attack · 빠른 이동(speedUntil 활성) → run · 점프(!onGround) → run · 반전(facing -1) → facing -1 미러(픽셀 일치)',
          pix['skill']['pose'] == 'attack' and pix['fast']['pose'] == 'run' and pix['run']['pose'] == 'run' and pix['flip']['f'] == -1
          and cmp_canvas(pix['flip']['data'], 'idle', True, 0)[0] and cmp_canvas(pix['skill']['data'], 'attack', False, 0)[0]
          and cmp_canvas(pix['fast']['data'], 'run', False, 0)[0],
          {'skill': pix['skill']['pose'], 'fast': pix['fast']['pose'], 'flip': pix['flip']['f']})

    # C5. 실시간 루프: 걷기 → idle↔walk 자연 교차 · 점프(Space) → run · 공격(attack()) → attack · 정지 → idle
    seqs = json.loads(ev("""(async () => {
      const E = SL.Engine, A = SL.Art; const out = {};
      const raf = () => new Promise(r => requestAnimationFrame(() => r()));
      const collect = async (n) => { const a = []; for (let i = 0; i < n; i++) { await raf(); const t = A.getEquipTrace(); a.push(t ? t.pose : null); } return a; };
      out.idle = await collect(12);
      E.rt.input.right = true; out.walk = await collect(45); E.rt.input.right = false; await raf();
      E.rt.jumpReq = true; out.jump = await collect(40);
      E.P.attackCd = 0; E.attack(); out.attack = await collect(18);
      out.end = await collect(15);
      return JSON.stringify(out);
    })()"""))
    w_seq = seqs['walk']
    walk_alt = ('walk' in w_seq) and ('idle' in w_seq) and sum(1 for i in range(1, len(w_seq)) if w_seq[i] != w_seq[i - 1]) >= 3
    check('C5. 실시간 입력: 서기=idle 고정 · 걷기=idle↔walk 교차(전환 3회+) · 점프(Space)→run · 좌클릭 평타(attack())→attack · 후 idle 복귀',
          all(x == 'idle' for x in seqs['idle']) and walk_alt and 'run' in seqs['jump'] and 'attack' in seqs['attack'] and 'run' not in seqs['attack'] and seqs['end'][-1] == 'idle',
          {'idle': ''.join(x[0] for x in seqs['idle']), 'walk': ''.join(x[0] for x in seqs['walk']), 'jump': ''.join(x[0] for x in seqs['jump']), 'attack': ''.join(x[0] for x in seqs['attack'])})

    # C6. 일부 벗김·눈 토글 숨김 → 기존 경로(오버레이 + 손 소켓 막대기 라인) · 스탯 불변
    ev("SL.Engine.setEquipHidden('helmet', true)"); page.wait_for_timeout(250)
    hid_res = json.loads(ev("JSON.stringify({ eq: SL.Art.getEquipTrace(), wt: SL.Art.getWeaponTrace() ? SL.Art.getWeaponTrace().defId : null, hidden: SL.Engine.equipHidden(), stats: { hpMax: SL.Engine.playerStats().hpMax, atk: SL.Engine.playerStats().atk, movePct: SL.Engine.playerStats().movePct } })"))
    ev("SL.Engine.setEquipHidden('helmet', false)"); page.wait_for_timeout(200)
    back1 = json.loads(ev("JSON.stringify({ eq: SL.Art.getEquipTrace() ? SL.Art.getEquipTrace().pose : null, wt: SL.Art.getWeaponTrace() })"))
    ev("SL.Engine.unequipArmor('feet')"); page.wait_for_timeout(250)
    feet_off = json.loads(ev("JSON.stringify({ eq: SL.Art.getEquipTrace(), wt: SL.Art.getWeaponTrace() ? SL.Art.getWeaponTrace().defId : null })"))
    ev("SL.Engine.setEquipArmor(SL.Engine.getState().armors.find(a => a.defId === 'sneakers').uid)"); page.wait_for_timeout(250)
    back2 = ev("SL.Art.getEquipTrace() ? SL.Art.getEquipTrace().pose : null")
    check('C6. 안전모 눈 토글 숨김 → 풀장착 해제(equip null) · 기존 base+오버레이+손 소켓 막대기 라인(STICK) · 스탯 완전 불변 · 토글 복귀/운동화 재장착 → equip_idle 복귀 · 3종 착용(하나라도 빠짐) → 기존 경로',
          hid_res['eq'] is None and hid_res['wt'] == 'STICK' and hid_res['hidden']['helmet'] is True and hid_res['stats'] == stats_full
          and back1['eq'] == 'idle' and back1['wt'] is None and feet_off['eq'] is None and feet_off['wt'] == 'STICK' and back2 == 'idle',
          (hid_res, back1, feet_off, back2))
    # 맨손(무기 해제) → 기존 경로
    ev("""(() => { const E = SL.Engine; const w = E.equippedWeapon(); E.setEquip(null); })()"""); page.wait_for_timeout(250)
    no_w = json.loads(ev("JSON.stringify({ eq: SL.Art.getEquipTrace(), wt: SL.Art.getWeaponTrace() })"))
    ev("""(() => { const E = SL.Engine; const st = E.getState(); E.setEquip(st.weapons[0].uid); })()"""); page.wait_for_timeout(250)
    again = ev("SL.Art.getEquipTrace() ? SL.Art.getEquipTrace().pose : null")
    check('C7. 막대기 해제(맨손) → 풀장착 해제(equip null · 무기 라인 null) · 재장착 → equip_idle 복귀',
          no_w['eq'] is None and no_w['wt'] is None and again == 'idle', (no_w, again))

    # ---------- D. 건물 3채 배치·레이어 ----------
    # D1. drawBuildings 단위 검사: 가짜 ctx 로 drawImage 호출 좌표 기록
    dcall = json.loads(ev("""(() => {
      const calls = []; const fake = { drawImage: function (img, x, y) { calls.push({ src: img && img.src ? img.src.split('/').slice(-1)[0] : '', x: x, y: y, w: img ? img.naturalWidth : 0, h: img ? img.naturalHeight : 0 }); } };
      SL.Art.drawBuildings(fake, 'town', 0, 0); const cam0 = calls.slice(); calls.length = 0;
      SL.Art.drawBuildings(fake, 'town', 100, 0); const cam100 = calls.slice(); calls.length = 0;
      SL.Art.drawBuildings(fake, 'meadow', 0, 0); const meadow = calls.slice();
      return JSON.stringify({ cam0: cam0, cam100: cam100, meadow: meadow });
    })()"""))
    exp0 = [{'x': 182, 'y': 106}, {'x': 322, 'y': 116}, {'x': 458, 'y': 114}]     # 246-64.5, 382-60, 516-58.5 ; 208-102/92/94
    ok_d1 = (len(dcall['cam0']) == 3 and len(dcall['meadow']) == 0
             and all(c['x'] == e['x'] and c['y'] == e['y'] for c, e in zip(dcall['cam0'], exp0))
             and all(c['x'] == e['x'] - 100 for c, e in zip(dcall['cam100'], exp0))
             and [c['src'] for c in dcall['cam0']] == ['shop_forge.png', 'shop_loot.png', 'shop_potion.png'])
    check('D1. drawBuildings(town): 대장간(182,106) · 전리품 상점(322,116) · 물약 상점(458,114) — 각 NPC 바로 뒤·바닥선 GY(208) 정렬 · camX 만큼 스크롤 · 다른 맵 0회',
          ok_d1, dcall['cam0'])

    # D2. 레이어 순서(정적): render.js 에서 drawBuildings 가 NPC 그리기보다 먼저, 이름표(텍스트 레이어)는 그 뒤
    rj = open(os.path.join(ROOT, 'js', 'render.js'), encoding='utf-8').read()
    i_bld = rj.find('Art.drawBuildings')
    i_npc = rj.find('Art.drawNpc(g')
    i_props = rj.find('Art.drawNpcProps(g')
    i_label = rj.find("npcLabelY = GY - 58")
    check('D2. render.js 순서: drawBuildings → drawNpcProps → drawNpc(캐릭터) → 텍스트 레이어 NPC 이름표 — 건물이 NPC·이름표보다 뒤 레이어',
          i_bld > 0 and i_npc > 0 and i_bld < i_props < i_npc and i_label > i_npc, (i_bld, i_props, i_npc, i_label))

    # D3. 실제 캔버스: 건물을 잠시 끄고 캔버스 diff — 건물 영역은 변하고, NPC/플레이어가 그 앞을 가리는 픽셀은 불변
    ev("(() => { const E = SL.Engine; E.debug.warp('town', 340); E.P.facing = 1; E.rt.floats.length = 0; E.rt.fx.length = 0; })()")
    page.wait_for_timeout(900)
    ddiff = json.loads(ev("""(async () => {
      const cv = document.getElementById('game'), g = cv.getContext('2d');
      const E = SL.Engine, R = SL.R14; const raf = () => new Promise(r => requestAnimationFrame(() => r()));
      await raf(); await raf(); const A = g.getImageData(0, 0, cv.width, cv.height).data;
      const saved = R.buildings; R.buildings = {}; for (const k of Object.keys(saved)) { const im = new Image(); im.src = saved[k].src; R.buildings[k] = saved[k]; }
      // 이미지 IMG['bld_*'] 는 그대로 — drawBuildings 가 R14.buildings 를 비운 상태로 한 프레임
      R.buildings = {}; await raf(); await raf(); const B2 = g.getImageData(0, 0, cv.width, cv.height).data;
      R.buildings = saved; await raf(); await raf();
      const cam = Math.round(E.rt.cam.x);
      let minx = 9999, maxx = -1, miny = 9999, maxy = -1, n = 0;
      for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
        const i = (y * cv.width + x) * 4; const d = Math.abs(A[i]-B2[i]) + Math.abs(A[i+1]-B2[i+1]) + Math.abs(A[i+2]-B2[i+2]);
        if (d > 12) { n++; minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
      }
      const W = SL.World.NPCS; const px = (wx, wy) => { const i = (wy * cv.width + (wx - cam)) * 4; return [A[i], A[i+1], A[i+2], B2[i], B2[i+1], B2[i+2]]; };
      return JSON.stringify({ cam: cam, n: n, bbox: [minx, maxx, miny, maxy],
        onBron: px(246, 168), onAlderic: px(382, 170), onSylvia: px(516, 172),
        forgeRoof: px(247, 141), lootRoof: px(386, 146), potionRoof: px(518, 144), emptySky: px(246, 60) });
    })()"""))
    ch = lambda p: (p[0], p[1], p[2]) != (p[3], p[4], p[5])
    check('D3. 실제 캔버스 diff: 건물 3채 켬/끔 — 건물 영역(화면 bbox x 81~478, y 106~208)만 변하고, NPC 몸통 픽셀(브론·알데릭·실비아)은 불변(NPC 가 건물 앞) · 하늘 불변',
          ddiff['cam'] == 100 and ddiff['n'] > 3000 and ddiff['bbox'][0] <= 85 and ddiff['bbox'][1] >= 474 and ddiff['bbox'][2] <= 110 and ddiff['bbox'][3] >= 203
          and not ch(ddiff['onBron']) and not ch(ddiff['onAlderic']) and not ch(ddiff['onSylvia'])
          and ch(ddiff['forgeRoof']) and ch(ddiff['lootRoof']) and ch(ddiff['potionRoof']) and not ch(ddiff['emptySky']),
          {'bbox': ddiff['bbox'], 'n': ddiff['n'], 'npc_changed': [ch(ddiff['onBron']), ch(ddiff['onAlderic']), ch(ddiff['onSylvia'])], 'roof_changed': [ch(ddiff['forgeRoof']), ch(ddiff['lootRoof']), ch(ddiff['potionRoof'])]})

    # D4. 구 절차적 소품(모루·화덕·약병 선반·자루)은 건물로 대체 → 그리지 않음, 무기 거치대·스누즈 의자는 유지
    props = json.loads(ev("""(() => {
      function rec(look) { let n = 0; const fake = { fillStyle: '', fillRect: function () { n++; } }; SL.Art.drawNpcProps(fake, look, 100, 208, 0); return n; }
      return JSON.stringify({ smith: rec('smith'), potion: rec('potion'), loot: rec('loot'), weapon: rec('weapon'), snooze: rec('snooze') });
    })()"""))
    check('D4. 절차적 소품: 대장간(모루·화덕)·물약(약병 선반)·전리품(자루) 은 건물 스프라이트로 대체되어 0회 · 마커스 무기 거치대·스누즈 의자/안내판은 유지',
          props['smith'] == 0 and props['potion'] == 0 and props['loot'] == 0 and props['weapon'] > 0 and props['snooze'] > 0, props)

    # D5. NPC 5인 모두 렌더(그리기 호출 기록): drawNpc 가 새 스프라이트 48px 메타로 그려진다
    draws = json.loads(ev("""(() => {
      const out = {}; const before = SL.Art.spriteInfo().npcKeys;
      for (const [id, look] of [['bron','smith'],['marcus','weapon'],['sylvia','potion'],['alderic','loot'],['snooze','snooze']]) {
        let rec = null; const fake = { fillStyle: '', fillRect: function () {}, drawImage: function (img, x, y, w, h) { rec = { src: img.src.split('/').slice(-1)[0], x: x, y: y, w: w, h: h }; } };
        SL.Art.drawNpc(fake, look, 240, 208, 5, { stand: id === 'snooze' ? true : false });
        if (look === 'snooze') { rec = null; SL.Art.drawNpc(fake, look, 240, 208, 5.5, { stand: true }); }
        out[id] = rec;
      }
      return JSON.stringify({ out: out, keys: before });
    })()"""))
    exp_npc_draw = {'bron': ('bron.png', 28, 48), 'marcus': ('marcus.png', 23, 48), 'sylvia': ('sylvia.png', 22, 48), 'alderic': ('alderic.png', 22, 48), 'snooze': ('snooze_stand.png', 27, 48)}
    ok_d5 = all(draws['out'][k] and draws['out'][k]['src'] == v[0] and draws['out'][k]['w'] == v[1] and draws['out'][k]['h'] == v[2] and draws['out'][k]['y'] == 208 - 48 for k, v in exp_npc_draw.items())
    check('D5. NPC 5인 전부 새 정면 스프라이트로 48px 렌더: 브론(28)·마커스(23)·실비아(22)·알데릭(22)·스누즈 서기(27) · y = GY-48',
          ok_d5, draws['out'])

    # ---------- E. 회귀 (0.3v 기능 유지) ----------
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()")
    reg = json.loads(ev("""JSON.stringify((() => ({ ver: SL.CFG.PROVISIONAL.GAME_VERSION, full: SL.CFG.PROVISIONAL.GAME_FULL,
      snoozeMap: SL.World.NPCS.snooze.map, snoozeX: SL.World.NPCS.snooze.x,
      snoozeInTown: (SL.World.MAP_DATA.town.npcs || []).includes('snooze'), snoozeInMeadow: (SL.World.MAP_DATA.meadow.npcs || []).includes('snooze'),
      talkBtn: document.querySelectorAll('#npc-talk-btn, #btn-npc-talk, [data-dialogue-open]').length,
      dockText: document.getElementById('bottom-dock') ? document.getElementById('bottom-dock').innerText : '',
      sigh: SL.World.MAP_DATA.town.signs.length, portals: SL.World.MAP_DATA.town.portals.length }))())"""))
    check('E1. 0.3v 유지 · 스누즈 마을 1-1 포탈 앞(x=912 · town.npcs 포함 · meadow.npcs 없음) · 우하단 대화 버튼 0 · 표지판/포탈 유지',
          reg['ver'] == '0.3v' and reg['full'] == '모험의 숲 RPG 0.3v' and reg['snoozeMap'] == 'town' and reg['snoozeX'] == 912 and reg['snoozeInTown'] and not reg['snoozeInMeadow']
          and reg['talkBtn'] == 0 and '대화' not in reg['dockText'] and reg['portals'] == 1 and reg['sigh'] >= 4, reg)
    # 강화/장비 창 정렬 기본 등급순
    page.keyboard.press('x'); page.wait_for_timeout(250)
    sorts = page.locator('[data-eq-sort]').all_inner_texts()
    active_sort = ev("document.querySelector('[data-eq-sort][aria-pressed=\"true\"]') ? document.querySelector('[data-eq-sort][aria-pressed=\"true\"]').innerText : ''")
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)
    check('E2. 장비/강화창 정렬 버튼 등급순 우선 유지', sorts == ['등급순', '강화순', '획득순', '가나다'] and ('등급순' in active_sort), (sorts, active_sort))
    # 대화 초상화 반전 (마커스 가까이서 대화)
    ev("SL.Engine.debug.warp('town', 112)"); page.wait_for_timeout(500)
    page.click('#game'); page.wait_for_timeout(500)
    pimg = json.loads(ev("JSON.stringify((() => { const im = document.getElementById('dialogue-portrait'); if (!im) return null; return { tag: im.tagName, src: im.getAttribute('src'), nw: im.naturalWidth, fit: getComputedStyle(im).objectFit, tf: getComputedStyle(im).transform }; })())"))
    check('E3. 대화 초상화: <img> 중도트 PNG 로드 · object-fit contain · 좌우 반전 scaleX(-1) 유지',
          pimg is not None and pimg['tag'] == 'IMG' and pimg['nw'] > 0 and (pimg['src'] or '').startswith('assets/portraits/') and pimg['fit'] == 'contain' and pimg['tf'] == 'matrix(-1, 0, 0, 1, 0, 0)', pimg)
    ev("__SLIME__.UI.endDialogue(); __SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    # 원형 보호막 66×66
    ev("(() => { const P = SL.Engine.P; P.shieldUntil = Date.now() + 6000; })()")
    bub = json.loads(ev("JSON.stringify((() => { const g = SL.Render.shieldBubbleGeom(SL.Engine.P, 0.25); return { g: g, footY: Math.round(SL.Engine.P.y) }; })())"))
    bub2 = json.loads(ev("JSON.stringify(SL.Render.shieldBubbleGeom(SL.Engine.P, 1.8))"))
    ev("SL.Engine.P.shieldUntil = 0"); page.wait_for_timeout(100)
    check('E4. 원형 보호막: 중심 footY-26 · 반지름 32~33(지름 64~66) · 펄스 최대 66px 유지',
          bub['g']['cy'] == bub['footY'] - 26 and 32 <= bub['g']['r'] <= 33 and 32 <= bub2['r'] <= 33 and max(bub['g']['r'] * 2, bub2['r'] * 2) == 66, (bub['g'], bub2['r']))

    # ---------- G. 대표 스크린샷 ----------
    # 공통: 풀장착 + 막대기, 마을, UI 정리
    def clean_ui():
        ev("""(() => { const E = SL.Engine; __SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue();
          const tt = document.getElementById('toast'); if (tt) tt.classList.add('hidden');
          E.rt.floats.length = 0; E.rt.fx.length = 0; E.getState().player.hp = E.playerStats().hpMax; })()""")

    # G1. r14j_village_full.png — 마을 전체(폭 960px = 화면 2폭) 2 카메라 패널: 좌(x 100~580: 건물 3채 + 마커스·브론·알데릭·실비아 + 풀장착 플레이어) / 우(x 480~960: 실비아·포탈지기 스누즈·1-1 포탈)
    ev("(() => { const E = SL.Engine; E.debug.warp('town', 340); E.P.facing = 1; E.P.moving = false; })()"); page.wait_for_timeout(1400); clean_ui(); page.wait_for_timeout(300)
    p1 = page.screenshot(path=f'{SHOTS}/_tmp_r14j_panelA.png')
    camA = ev("SL.Engine.rt.cam.x")
    ev("(() => { const E = SL.Engine; E.debug.warp('town', 720); E.P.facing = 1; })()"); page.wait_for_timeout(1400); clean_ui(); page.wait_for_timeout(300)
    p2 = page.screenshot(path=f'{SHOTS}/_tmp_r14j_panelB.png')
    camB = ev("SL.Engine.rt.cam.x")
    b64a = base64.b64encode(open(f'{SHOTS}/_tmp_r14j_panelA.png', 'rb').read()).decode()
    b64b = base64.b64encode(open(f'{SHOTS}/_tmp_r14j_panelB.png', 'rb').read()).decode()
    comp = ctx.new_page()
    comp.set_viewport_size({'width': 1320, 'height': 800})
    comp.set_content(f"""<html><body style="margin:0;background:#141019;font-family:'Noto Sans KR','Nanum Gothic',sans-serif;color:#fff6d8">
      <div style="padding:10px 16px 4px;font-size:20px;font-weight:800">🏘️ 초록샘 마을 전체 — 상점 건물 3채 + 정면 NPC 5인 + 풀장착 플레이어 (0.3v · ?v=20261229j)</div>
      <div style="padding:0 16px 2px;font-size:13px;color:#c9bfa8">마을 폭 960px(화면 480px의 2폭) — 아래 두 카메라 프레임을 이어 붙였다 · 건물 높이 102/94/92px · 캐릭터 48px 동일 스케일</div>
      <div style="display:flex;gap:10px;padding:6px 10px 10px">
        <div><div style="font-size:14px;padding:4px 4px;color:#ffd94a">① x {int(camA)}~{int(camA)+480} — 대장간·전리품 상점·물약 상점 + 마커스·브론·알데릭·실비아 + 풀장착 플레이어</div><img src="data:image/png;base64,{b64a}" style="width:636px;display:block;border:2px solid #5a4a2a"></div>
        <div><div style="font-size:14px;padding:4px 4px;color:#ffd94a">② x {int(camB)}~{int(camB)+480} — 실비아 · 포탈지기 스누즈(앉기→서기) · 1-1 초원 포탈</div><img src="data:image/png;base64,{b64b}" style="width:636px;display:block;border:2px solid #5a4a2a"></div>
      </div></body></html>""")
    comp.wait_for_timeout(400)
    hh = int(comp.evaluate("Math.ceil(document.body.lastElementChild.getBoundingClientRect().bottom)")) + 4
    comp.set_viewport_size({'width': 1320, 'height': max(200, hh)}); comp.wait_for_timeout(250)
    comp.screenshot(path=f'{SHOTS}/r14j_village_full.png')
    comp.close()
    # 아래쪽 빈 배경(#141019) 여백 정리
    _im = Image.open(f'{SHOTS}/r14j_village_full.png').convert('RGB'); _a = np.array(_im).astype(int)
    _mask = (np.abs(_a - np.array([20, 16, 25])).sum(axis=2) > 24)
    _ys = np.where(_mask.any(axis=1))[0]; _xs = np.where(_mask.any(axis=0))[0]
    _im.crop((int(_xs.min()), int(_ys.min()), int(_xs.max()) + 1, int(_ys.max()) + 1)).save(f'{SHOTS}/r14j_village_full.png')
    for f in ['_tmp_r14j_panelA.png', '_tmp_r14j_panelB.png']:
        try: os.remove(f'{SHOTS}/{f}')
        except OSError: pass
    check('G1. r14j_village_full.png — 마을 전체 2패널(좌 camX=%d: 건물 3채+마커스·브론·알데릭·실비아+풀장착 플레이어 / 우 camX=%d: 스누즈+포탈) 합성 저장' % (int(camA), int(camB)),
          os.path.isfile(f'{SHOTS}/r14j_village_full.png') and os.path.getsize(f'{SHOTS}/r14j_village_full.png') > 60000 and int(camA) == 100 and int(camB) == 480,
          (int(camA), int(camB), os.path.getsize(f'{SHOTS}/r14j_village_full.png') if os.path.isfile(f'{SHOTS}/r14j_village_full.png') else 0))

    # G2. r14j_npc_5_and_player_compare.png — 정면 NPC 5인 + 풀장착 4모션 8배 확대 비교 (머리 꼭대기·48px 기준선 가이드)
    cmp_data = ev("""(async () => {
      const load = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
      const list = [
        ['assets/sprites/bron.png', '브론'], ['assets/sprites/marcus.png', '마커스'], ['assets/sprites/sylvia.png', '실비아'],
        ['assets/sprites/alderic.png', '알데릭'], ['assets/sprites/snooze_stand.png', '스누즈(서기)'],
        ['assets/sprites/player/equip_idle.png', '풀장착 idle'], ['assets/sprites/player/equip_walk.png', '풀장착 walk'],
        ['assets/sprites/player/equip_run.png', '풀장착 run'], ['assets/sprites/player/equip_attack.png', '풀장착 attack']
      ];
      const S = 8, cw = 42, chh = 66, top = 30;
      const c = document.createElement('canvas'); c.width = cw * S * list.length; c.height = top + chh * S + 24;
      const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      x.fillStyle = '#e4ecf4'; x.fillRect(0, 0, c.width, c.height);
      const base = top + (chh - 14) * S;
      // 머리 꼭대기(48px 위) · 바닥 기준선 가이드
      x.strokeStyle = 'rgba(200,60,60,0.55)'; x.setLineDash([10, 8]); x.lineWidth = 2;
      x.beginPath(); x.moveTo(0, base - 48 * S); x.lineTo(c.width, base - 48 * S); x.stroke();
      x.strokeStyle = 'rgba(60,120,200,0.65)'; x.beginPath(); x.moveTo(0, base); x.lineTo(c.width, base); x.stroke(); x.setLineDash([]);
      x.fillStyle = '#b33'; x.font = 'bold 18px sans-serif'; x.textAlign = 'left'; x.fillText('▲ 48px 머리 꼭대기 기준선 (9개 전부 동일 높이에서 시작)', 8, base - 48 * S - 8);
      x.fillStyle = '#2b5fa8'; x.fillText('▼ 48px 바닥 기준선', 8, base + 18);
      for (let k = 0; k < list.length; k++) {
        const im = await load(list[k][0]);
        const cx = k * cw * S + (cw * S) / 2;
        x.drawImage(im, 0, 0, im.width, im.height, Math.round(cx - (im.width * S) / 2), base - 48 * S, im.width * S, im.height * S);
        x.fillStyle = '#7a1f1f'; x.font = 'bold 20px sans-serif'; x.textAlign = 'center'; x.fillText(list[k][1], cx, 22);
        x.fillStyle = 'rgba(0,0,0,0.10)'; x.fillRect(k * cw * S, 0, 1, c.height);
      }
      return c.toDataURL('image/png');
    })()""")
    open(f'{SHOTS}/r14j_npc_5_and_player_compare.png', 'wb').write(base64.b64decode(cmp_data.split(',')[1]))

    # G3. r14j_player_4motions_zoom.png — 실제 게임 캔버스에서 풀장착 idle / walk / run / attack 4컷 4배 확대
    ev("(() => { const E = SL.Engine; E.debug.warp('town', 340); E.P.facing = 1; E.rt.floats.length = 0; E.rt.fx.length = 0; })()")
    page.wait_for_timeout(900); clean_ui(); page.wait_for_timeout(200)
    mot = json.loads(ev("""(async () => {
      const E = SL.Engine, A = SL.Art, cv = document.getElementById('game');
      const raf = () => new Promise(r => requestAnimationFrame(() => r()));
      const waitPose = async (name) => { for (let i = 0; i < 400; i++) { await raf(); const t = A.getEquipTrace(); if (t && t.pose === name) return t; } return null; };
      const shots = [];
      const grab = (tr) => {
        const c = document.createElement('canvas'); c.width = 68; c.height = 68; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        const sx = Math.round(E.P.x - Math.round(E.rt.cam.x)), footY = Math.round(E.P.y);
        x.drawImage(cv, sx - 30, footY - 56 + (tr.bob || 0), 68, 68, 0, 0, 68, 68);
        shots.push({ pose: tr.pose, src: tr.src.split('/').slice(-1)[0], bob: tr.bob, data: c.toDataURL('image/png') });
      };
      E.rt.input.right = false; await raf(); let tr = await waitPose('idle'); grab(tr);
      E.rt.input.right = true; tr = await waitPose('walk'); grab(tr); E.rt.input.right = false;
      E.P.speedUntil = Date.now() + 8000; E.rt.input.right = true; tr = await waitPose('run'); grab(tr); E.rt.input.right = false; E.P.speedUntil = 0;
      await waitPose('idle'); E.P.attackCd = 0; E.attack(); tr = await waitPose('attack'); grab(tr);
      E.rt.floats.length = 0; E.rt.fx.length = 0;
      // 합성 (4컷 × 4배)
      const S = 4, cw = 68 * S + 16, top = 54, hh = 68 * S + 44;
      const c = document.createElement('canvas'); c.width = cw * shots.length; c.height = top + hh;
      const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      x.fillStyle = '#1d2a22'; x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = '#fff6d8'; x.font = 'bold 22px sans-serif'; x.textAlign = 'left';
      x.fillText('풀장착(안전모+조끼+바지+운동화+막대기) 4모션 — 실제 게임 캔버스 4배 확대 · 모두 48px · 공통 배율 k=48/406', 12, 24);
      x.font = '15px sans-serif'; x.fillStyle = '#ffd94a';
      x.fillText('idle ↔ walk 교차(걷기) · 점프/신속 이동 = run · 좌클릭 평타/스킬 = attack · 보호구 4종+막대기 표시 시에만 사용 (오버레이·별도 막대기 라인 없음)', 12, 44);
      const labels = ['idle (서기)', 'walk (걷기)', 'run (점프·빠른 이동)', 'attack (좌클릭 공격)'];
      for (let i = 0; i < shots.length; i++) {
        const im = await new Promise((res, rej) => { const t = new Image(); t.onload = () => res(t); t.onerror = rej; t.src = shots[i].data; });
        x.drawImage(im, 0, 0, 68, 68, i * cw + 8, top + 30, 68 * S, 68 * S);
        x.fillStyle = '#fff6d8'; x.font = 'bold 20px sans-serif'; x.textAlign = 'center';
        x.fillText(labels[i], i * cw + cw / 2, top + 22);
        x.fillStyle = '#9fdcae'; x.font = '14px sans-serif';
        x.fillText(shots[i].src + ' · pose=' + shots[i].pose, i * cw + cw / 2, top + 38 + 68 * S);
      }
      return JSON.stringify({ png: c.toDataURL('image/png'), poses: shots.map(s => s.pose), srcs: shots.map(s => s.src) });
    })()"""))
    open(f'{SHOTS}/r14j_player_4motions_zoom.png', 'wb').write(base64.b64decode(mot['png'].split(',')[1]))
    check('G3. r14j_player_4motions_zoom.png — 실제 게임 캔버스 4컷(4배): idle·walk·run·attack 모두 equip_*.png 스프라이트 · pose 순서 일치',
          mot['poses'] == ['idle', 'walk', 'run', 'attack'] and mot['srcs'] == ['equip_idle.png', 'equip_walk.png', 'equip_run.png', 'equip_attack.png'] and os.path.getsize(f'{SHOTS}/r14j_player_4motions_zoom.png') > 30000,
          (mot['poses'], mot['srcs']))

    # G4. r14j_shops_with_npcs_zoom.png — 대장간 앞 브론 · 전리품 상점 앞 알데릭 · 물약 상점 앞 실비아 3배 확대 (플레이어 48px 나란히)
    shop_cells = []
    for npc_id, px_x, label in [('브론', 300, '① 브론의 대장간 — 브론(48px) · 플레이어(48px)'), ('알데릭', 430, '② 알데릭의 전리품 상점 — 알데릭(48px)'), ('실비아', 566, '③ 실비아의 물약 상점 — 실비아(48px)')]:
        ev("(() => { const E = SL.Engine; E.debug.warp('town', %d); E.P.facing = 1; E.rt.input.right = false; E.rt.floats.length = 0; E.rt.fx.length = 0; })()" % px_x)
        page.wait_for_timeout(1100); clean_ui(); page.wait_for_timeout(250)
        u = json.loads(ev("""(() => { const cv = document.getElementById('game'); const c = document.createElement('canvas'); c.width = 186; c.height = 124;
          const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(cv, 102, 90, 186, 124, 0, 0, 186, 124);
          return JSON.stringify({ png: c.toDataURL('image/png'), cam: Math.round(SL.Engine.rt.cam.x) }); })()"""))
        shop_cells.append({'png': u['png'], 'cam': u['cam'], 'label': label})
    shop_png = ev("""(async () => {
      const cells = %s; const S = 3, cw = 186 * S, chh = 124 * S, top = 58;
      const c = document.createElement('canvas'); c.width = cw * cells.length + 32; c.height = top + chh + 34;
      const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      x.fillStyle = '#1d2a22'; x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = '#fff6d8'; x.font = 'bold 21px sans-serif'; x.textAlign = 'left';
      x.fillText('상점 건물 3채 × NPC 3인 (실제 게임 캔버스 3배 확대) — 건물 102/94/92px · 캐릭터 48px · 공통 픽셀 스케일', 12, 24);
      x.font = '15px sans-serif'; x.fillStyle = '#ffd94a';
      x.fillText('모든 건물은 NPC 바로 뒤·같은 바닥선(GY)에 안착 · 문/아치 높이가 48px 캐릭터에 맞춤 · NPC·이름표는 건물 앞 레이어', 12, 44);
      for (let i = 0; i < cells.length; i++) {
        const im = await new Promise((res, rej) => { const t = new Image(); t.onload = () => res(t); t.onerror = rej; t.src = cells[i].png; });
        x.drawImage(im, 0, 0, 186, 124, i * cw + 8 + i * 8, top, cw, chh);
        x.fillStyle = '#fff6d8'; x.font = 'bold 18px sans-serif'; x.textAlign = 'left';
        x.fillText(cells[i].label + '  (camX=' + cells[i].cam + ')', i * cw + 8 + i * 8, top + chh + 22);
      }
      return c.toDataURL('image/png');
    })()""" % json.dumps(shop_cells))
    open(f'{SHOTS}/r14j_shops_with_npcs_zoom.png', 'wb').write(base64.b64decode(shop_png.split(',')[1]))

    # ---------- H. 콘솔·요청·스크린샷 ----------
    bad = [s for s in statuses if s[0] >= 400]
    check('H1. 콘솔 에러 0', len(errors) == 0, errors[:4])
    check('H2. 실패 요청 0 (requestfailed 0 · HTTP 4xx/5xx 0)', len(fails) == 0 and len(bad) == 0, (fails[:3], bad[:3]))
    sizes = {n: (os.path.getsize(f'{SHOTS}/{n}.png') if os.path.isfile(f'{SHOTS}/{n}.png') else 0) for n in SHOT_NAMES}
    check('H3. 대표 스크린샷 4장 저장 (village_full · npc_5_and_player_compare · player_4motions_zoom · shops_with_npcs_zoom)',
          all(v > 20000 for v in sizes.values()), sizes)
    b.close()

pass_n = sum(1 for _, ok, _ in results if ok)
print(f'\n==== ROUND 14j RESULT: {pass_n} / {len(results)} PASS ====')
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_round14j.json'), 'w', encoding='utf-8') as f:
    json.dump([{'name': n, 'ok': ok, 'extra': e} for n, ok, e in results], f, ensure_ascii=False, indent=1)
sys.exit(0 if pass_n == len(results) else 1)
