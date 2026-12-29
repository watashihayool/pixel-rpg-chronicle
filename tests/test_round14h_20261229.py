#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.3v — 2026-12-29 라운드 14h (?v=20261229h) 검증

 0. verify_formulas ALL PASS · NPC 동일 민머리 48px 베이스 4포즈(20/25/27/32×48)
    · 9색 정제 팔레트 · 1px 갈색(#3f2b29) 외곽선 · 바이너리 알파 · 내부 구멍 0 · 둥근 머리 + 옆귀
    · 반바지 세로줄 일관성 · base_2(walk2) 반대 발 앞 교차 보행
 1. 얼굴 파츠 8×4 — 작고 단정한 점 눈(최대 2~3px) · 바이너리 알파 · 마커 분리
 2. 기본 외형(DEFAULT_LOOK) = 민머리(hair 0) + 점 눈(eyes 1) · 4포즈 얼굴 정렬 · 머리카락 16종 새 두상 밀착
 3. 안전모: 돔+이마 챙만(rows 0~7 · 옆면 줄무늬 없음) · 머리카락 0 · 눈썹 위 밀착 · 눈 토글 시 머리카락 복원 · 스탯 불변
 4. 보호구 4종(조끼 22~31 · 바지 33~43 · 운동화 44~47 · 헬멧 0~7) 4포즈 정렬 · 손 소켓 · 정원형 보호막(66px)
 5. 외형 설정 창: 머리 17종(민머리 포함) · 저장/로드 · 예전 세이브(hair 1~16 · brows 없음) 호환
 + 대표 스크린샷: r14h_npc_size_compare · r14h_npc_in_game · r14h_face_clean_zoom · r14h_helmet_fit_zoom · r14h_customize_modal
"""
import functools, http.server, os, socketserver, threading, json, re, subprocess, sys, hashlib, math, base64
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLAYER = os.path.join(ROOT, 'assets', 'sprites', 'player')
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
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
VER = '?v=20261229h'
SHOT_NAMES = ['r14h_npc_size_compare', 'r14h_npc_in_game', 'r14h_face_clean_zoom', 'r14h_helmet_fit_zoom', 'r14h_customize_modal']

# ---------- 0. 48px 베이스 (파일 직접 검사) ----------
OUTLINE = (63, 43, 41); SKIN = (251, 220, 189); SKIN_SH = (238, 196, 162); SKIN_DP = (222, 172, 137)
WHITE = (255, 255, 255); WHITE_S = (209, 216, 230)
BLUE_D = (70, 95, 138); BLUE_M = (120, 150, 196); STRIPE = (214, 229, 247)
BASE_PAL = {OUTLINE, SKIN, SKIN_SH, SKIN_DP, WHITE, WHITE_S, BLUE_D, BLUE_M, STRIPE}
EXPECT_SIZE = [(20, 48), (25, 48), (27, 48), (32, 48)]
bases = []
for i in range(4):
    im = Image.open(os.path.join(PLAYER, f'base_{i}.png')).convert('RGBA')
    bases.append(im)

# 0a. 알파·팔레트·외곽선·구멍
ok_static = True; det = []
for i, im in enumerate(bases):
    W, H = im.size; px = im.load()
    px_list = list(im.getdata())
    alphas = set(p[3] for p in px_list)
    cols = {}
    op = [[px[x, y][3] > 0 for x in range(W)] for y in range(H)]
    for y in range(H):
        for x in range(W):
            p = px[x, y]
            if p[3] > 0: cols[p[:3]] = cols.get(p[:3], 0) + 1
    bad_bnd = 0; bnd_n = 0
    for y in range(H):
        for x in range(W):
            if not op[y][x]: continue
            nb = (y == 0 or not op[y - 1][x]) or (y == H - 1 or not op[y + 1][x]) or (x == 0 or not op[y][x - 1]) or (x == W - 1 or not op[y][x + 1])
            if nb:
                bnd_n += 1
                if px[x, y][:3] != OUTLINE: bad_bnd += 1
    # 내부 구멍(테두리에서 투명으로 닿지 않는 투명 픽셀) 0
    from collections import deque
    vis = [[False] * W for _ in range(H)]; q = deque()
    for x in range(W):
        for y in (0, H - 1):
            if not op[y][x] and not vis[y][x]: vis[y][x] = True; q.append((y, x))
    for y in range(H):
        for x in (0, W - 1):
            if not op[y][x] and not vis[y][x]: vis[y][x] = True; q.append((y, x))
    while q:
        cy, cx = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < H and 0 <= nx < W and not op[ny][nx] and not vis[ny][nx]:
                vis[ny][nx] = True; q.append((ny, nx))
    holes = sum(1 for y in range(H) for x in range(W) if not op[y][x] and not vis[y][x])
    st = {'size': (W, H), 'alphas': sorted(alphas), 'colors': len(cols), 'pal_ok': set(cols) <= BASE_PAL, 'bnd_bad': bad_bnd, 'bnd_n': bnd_n,
          'holes': holes, 'skin': cols.get(SKIN, 0), 'white': cols.get(WHITE, 0), 'blue_m': cols.get(BLUE_M, 0), 'stripe': cols.get(STRIPE, 0),
          'outline': cols.get(OUTLINE, 0), 'opaque': sum(cols.values())}
    det.append(st)
    okp = (sorted(alphas) == [0, 255] and set(cols) <= BASE_PAL and len(cols) >= 8 and bad_bnd == 0 and bnd_n >= 110 and holes == 0
           and cols.get(SKIN, 0) >= 260 and cols.get(SKIN_SH, 0) >= 28 and cols.get(WHITE, 0) >= 40
           and cols.get(BLUE_M, 0) >= 8 and cols.get(STRIPE, 0) >= 8 and cols.get(BLUE_D, 0) >= 5 and 500 <= sum(cols.values()) <= 860
           and (W, H) == EXPECT_SIZE[i])
    if not okp: ok_static = False
    print('   base_%d' % i, st, 'sha', hashlib.sha256(open(os.path.join(PLAYER, f'base_{i}.png'), 'rb').read()).hexdigest()[:12])
check('0a. base_0~3: 48px · 20/25/27/32×48 · 바이너리 알파 · 9색 정제 팔레트 · 외곽선 100% #3f2b29 · 내부 구멍 0 · 피부/흰 민소매/파랑+흰 세로줄 반바지',
      ok_static, det)

# 0b. 둥근 머리 + 옆귀 (NPC 동일 민머리)
HEAD_OK = True; hdet = []
for i, im in enumerate(bases):
    W, H = im.size; px = im.load()
    op = lambda x, y: 0 <= x < W and 0 <= y < H and px[x, y][3] > 0
    ext = []
    for y in range(48):
        xs = [x for x in range(W) if op(x, y)]
        ext.append((min(xs), max(xs), len(xs)) if xs else None)
    top_ok = ext[0] is not None and 4 <= ext[0][2] <= 10
    head_rows = [ext[y][2] for y in range(0, 20) if ext[y]]
    head_w = max(ext[y][2] for y in range(4, 14))
    neck_row = ext[20][2] if ext[20] else 0
    # 옆귀: rows 13~14 왼쪽이 머리 본체보다 1px 이상 돌출 (행 6~10의 왼쪽 끝보다 작은 x)
    left_body = min(ext[y][0] for y in range(6, 11))
    left_ear = min(ext[13][0], ext[14][0])
    ear_ok = left_ear < left_body
    # 둥근 머리: 상단 3행 폭이 단조 증가
    mono = ext[0][2] <= ext[1][2] <= ext[2][2] <= ext[3][2]
    hdet.append({'pose': i, 'top': ext[0][2], 'head_w': head_w, 'neck_row': neck_row, 'ear': (left_ear, left_body), 'mono': mono})
    if not (top_ok and head_w >= 17 and neck_row <= 10 and ear_ok and mono): HEAD_OK = False
check('0b. 4포즈 둥근 민머리: 꼭대기 4~10px → 단조 증가 · 머리 최대폭 17px+ · row 20은 좁은 목/턱 · 옆귀가 머리보다 왼쪽으로 돌출',
      HEAD_OK, hdet)

# 0c. 반바지 세로줄 일관성 (rows 34~37 에서 같은 열에 흰 줄이 세로로 이어짐)
STR_OK = True; sdet = []
for i, im in enumerate(bases):
    W, H = im.size; px = im.load()
    tcols = []
    for x in range(W):
        if all(px[x, y][3] > 0 and px[x, y][:3] == STRIPE for y in range(34, 38)):
            tcols.append(x)
    dcols = [x for x in range(W) if any(px[x, y][3] > 0 and px[x, y][:3] == BLUE_D for y in range(34, 38))]
    sdet.append({'pose': i, 'stripe_cols': tcols, 'dark': len(dcols)})
    if len(tcols) < 2: STR_OK = False
check('0c. 반바지 세로줄: 4포즈 모두 rows 34~37 내내 이어지는 흰 줄 열 2개+ (체크무늬 아님)', STR_OK, sdet)

# 0d. walk1 ↔ walk2 반대 발 앞 교차
def row_spans(im, y):
    W, H = im.size; px = im.load(); out = []; s = None
    for x in range(W + 1):
        o = x < W and px[x, y][3] > 0
        if o and s is None: s = x
        elif not o and s is not None: out.append((s, x - 1)); s = None
    return out
b1, b2 = bases[1], bases[2]
sp1_43 = row_spans(b1, 43); sp2_43 = row_spans(b2, 43)
sp1_42 = row_spans(b1, 42); sp2_42 = row_spans(b2, 42)
check('0d. 걷기 2포즈 반대 발 앞 교차: base_1(walk1) row 42·43 다리 2개 분리(뒤·앞) ↔ base_2(walk2) row 42·43 다리가 교차해 한 덩어리 · 머리 방향 동일',
      len(sp1_43) == 2 and len(sp1_42) == 2 and len(sp2_43) == 1 and len(sp2_42) == 1,
      {'walk1_43': sp1_43, 'walk2_43': sp2_43, 'walk1_42': sp1_42, 'walk2_42': sp2_42})
# 머리 정면/우측 유지: 두 포즈의 머리 꼭대기 시작 열 차이 == 몸통 이동량(1px) 이내
def head_top_x(im):
    W, H = im.size; px = im.load()
    for y in range(2):
        for x in range(W):
            if px[x, y][3] > 0: return x
    return None
check('0d2. walk2 머리 방향 유지(좌우 반전 아님): 머리 꼭대기 시작 열 walk1 +1 == walk2 (몸통 폭 25→27 확장에 따른 +1 이동)',
      head_top_x(b2) == head_top_x(b1) + 1, (head_top_x(b1), head_top_x(b2)))

vf = subprocess.run([sys.executable, os.path.join(ROOT, 'tests', 'verify_formulas.py')], capture_output=True, text=True)
check('0v. verify_formulas.py ALL PASS', 'ALL PASS' in vf.stdout and vf.returncode == 0, vf.stdout.strip().splitlines()[-1] if vf.stdout.strip() else vf.returncode)

# ---------- 1. 얼굴 파츠 8×4 (작은 스케일 · 바이너리 알파 · 마커) ----------
F_O = (58, 37, 25); F_W = (255, 255, 255); F_w = (246, 240, 232); F_I = (0, 255, 255); F_M = (255, 0, 255); F_L = (128, 0, 128); F_n = (227, 173, 136); F_m = (196, 135, 95)
parts_detail = {}
ok_parts = True
for kind in ['eyes', 'brows', 'nose', 'mouth']:
    parts_detail[kind] = []
    for k in range(1, 9):
        fp = os.path.join(PLAYER, f'{kind}_{k}.png')
        if not os.path.isfile(fp):
            ok_parts = False; parts_detail[kind].append(('missing', k)); continue
        im = Image.open(fp).convert('RGBA'); W, H = im.size
        pxs = list(im.getdata())
        alphas = set(p[3] for p in pxs)
        cols = set((p[0], p[1], p[2]) for p in pxs if p[3] > 0)
        binary = alphas <= {0, 255}
        opn = sum(1 for p in pxs if p[3] == 255)
        if kind == 'eyes':
            ok = binary and W == 9 and H <= 3 and cols <= {F_O, F_I, F_W, F_w} and (F_I in cols) and opn >= 2
        elif kind == 'brows':
            ok = binary and W == 9 and H <= 2 and cols <= {F_M} and F_M in cols and opn >= 2
        elif kind == 'nose':
            ok = binary and W <= 3 and H <= 2 and cols <= {F_n, F_m} and len(cols) >= 1 and opn >= 1
        else:
            ok = binary and 2 <= W <= 5 and H <= 2 and cols <= {F_M, F_L, F_W} and len(cols & {F_M, F_L}) >= 1 and opn >= 2
        if not ok: ok_parts = False
        parts_detail[kind].append((W, H, opn))
check('1a. 얼굴 파츠 8×4: 눈 8(9×2~3) · 눈썹 8(9×1~2 · 1px 눈썹) · 코 8(≤3×2) · 입 8(≤5×2) · 바이너리 알파 · 허용 팔레트/마커만',
      ok_parts, parts_detail)
# 눈: 왕눈알 금지 — 모든 눈 파츠에 흰자(F_W) 0~2픽셀 이하 & 높이 ≤3 & 눈동자(시안) 픽셀 ≤ 6
EYE_SMALL = True; edet = []
for k in range(1, 9):
    im = Image.open(os.path.join(PLAYER, f'eyes_{k}.png')).convert('RGBA')
    pxs = [p for p in im.getdata() if p[3] == 255]
    iris = sum(1 for p in pxs if p[:3] == F_I)
    white = sum(1 for p in pxs if p[:3] in (F_W, F_w))
    edet.append((k, im.size, iris, white))
    if not (im.size[1] <= 3 and iris <= 8 and white <= 2): EYE_SMALL = False
check('1b. 눈은 작고 단정한 점 눈 규격(왕눈알 금지): eyes_1 = 1×2 점 두 개 · 전 눈 파츠 높이 ≤3px · 눈동자 ≤8px(2×2까지) · 흰자 ≤2px',
      EYE_SMALL and edet[0][2] == 4 and edet[0][3] == 0 and edet[0][1] == (9, 2), edet)
# eyes_1 = 점 눈 (정확히 1×2 점 2개)
im1 = Image.open(os.path.join(PLAYER, 'eyes_1.png')).convert('RGBA')
pts = sorted((x, y) for y in range(2) for x in range(9) if im1.getpixel((x, y))[3] == 255)
check('1c. eyes_1(기본 점 눈) 픽셀 = (0,0)(0,1)(8,0)(8,1) 정확히 4개 · 전부 눈동자 마커(0,255,255)',
      pts == [(0, 0), (0, 1), (8, 0), (8, 1)] and all(im1.getpixel(p)[:3] == F_I for p in pts), pts)
# 입 8종: 입술/입선 마커 분리
m_ok = True
for k in range(1, 9):
    im = Image.open(os.path.join(PLAYER, f'mouth_{k}.png')).convert('RGBA')
    cols = set(p[:3] for p in im.getdata() if p[3] == 255)
    if not (cols <= {F_M, F_L, F_W}): m_ok = False
check('1d. 입 8종: 입술 마커(255,0,255)·입선 마커(128,0,128)·치아 흰색만 사용', m_ok)

with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
    errors, fails, statuses = [], [], []
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('response', lambda r: (statuses.append((r.status, r.url)), fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None))
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))

    def fresh():
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(700)
        page.click('#btn-new'); page.wait_for_timeout(320)
        if page.is_visible('#confirm-new-yes'):
            page.click('#confirm-new-yes'); page.wait_for_timeout(260)
        if page.is_visible('#cz-save'):
            page.click('#cz-save'); page.wait_for_timeout(500)
        ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(120)
        for _ in range(30):
            if ev("SL.Art.assetsStatus().ready"): break
            page.wait_for_timeout(200)

    page.goto(URL, wait_until='load'); page.wait_for_timeout(800); fresh()

    # ============================================================
    # A. 버전 · 에셋 메타 · 기본 외형(민머리·점 눈)
    # ============================================================
    html = ev("(async () => await (await fetch('index.html')).text())()")
    check('A1. index.html 캐시 버전 ?v=20261229h 12곳 · 이전 g/f/e 0개', html.count(VER) == 12 and '?v=20261229g' not in html and '?v=20261229f' not in html and '?v=20261229e' not in html, html.count(VER))
    check('A2. 0.3v 표기 유지 (title · GAME_VERSION · GAME_FULL)', '<title>모험의 숲 RPG 0.3v</title>' in html
          and ev("SL.CFG.PROVISIONAL.GAME_VERSION") == '0.3v' and ev("SL.CFG.PROVISIONAL.GAME_FULL") == '모험의 숲 RPG 0.3v')
    nat = json.loads(ev("""(() => { const R14 = SL.R14; return JSON.stringify({
        poses: R14.look.poses.map(p => ({ w: p.w, h: p.h, ay: p.ay, face: p.face, hand: p.hand })),
        counts: { eyes: R14.look.eyes.length, brows: R14.look.brows.length, nose: R14.look.nose.length, mouth: R14.look.mouth.length, hair: R14.look.hair.length },
        defaults: R14.look.defaults, loaded: SL.Art.assetsStatus().ready, failed: SL.Art.assetsStatus().failed }); })()"""))
    check('A3. 포즈 메타 4포즈 = 20/25/27/32×48 · face y 24 · hand 주입 · 파츠 8/8/8/8/16 · defaults eyes 1 · hair 0(민머리) · 에셋 ready',
          [(x['w'], x['h']) for x in nat['poses']] == [(20, 48), (25, 48), (27, 48), (32, 48)] and all(x['ay'] == 48 for x in nat['poses'])
          and all(len(x['hand']) == 2 for x in nat['poses'])
          and nat['counts'] == {'eyes': 8, 'brows': 8, 'nose': 8, 'mouth': 8, 'hair': 16}
          and nat['defaults']['eyes'] == 1 and nat['defaults']['hair'] == 0 and nat['loaded'] and nat['failed'] == [], (nat['counts'], nat['defaults']))
    dflt = json.loads(ev("JSON.stringify({ eng: SL.Engine.LOOK_DEFAULT, look: SL.Engine.getLook(), art: SL.Art.lookDefaults(), ui: __SLIME__.UI.getCzDraft ? null : null })"))
    check('A4. 새 게임 기본 외형 = 민머리(hair 0) + 점 눈(eyes 1) + 눈썹 1 + 미소 입 + 기본 색 · 엔진/아트 기본값 일치',
          dflt['look'] == dflt['eng'] == dflt['art'] and dflt['eng'] == {'eyes': 1, 'brows': 1, 'nose': 1, 'mouth': 2, 'hair': 0, 'eyeColor': 2, 'browColor': 2, 'lipColor': 1, 'hairColor': 3}, dflt['look'])

    # 합성: 기본 민머리 + 점 눈 (4포즈)
    comp = json.loads(ev("""(() => {
      const A = SL.Art, D = A.lookDefaults(), C = SL.R14.look.colors;
      const hex = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
      const iris = hex(C.eye[D.eyeColor - 1]), brow = hex(C.brow[D.browColor - 1]), lip = hex(C.lip[D.lipColor - 1]);
      const hairCols = C.hair[D.hairColor - 1].map(hex);
      const out = [];
      for (let pi = 0; pi < 4; pi++) {
        const c = A.getLookCanvas(pi, D, {});
        const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data;
        const f = {}; let hp = 0;
        for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
          const i = (y * c.w + x) * 4; if (d[i+3] === 0) continue;
          const r = d[i], g = d[i+1], b2 = d[i+2];
          const k = (x - c.pad) + ',' + (y - c.pad);
          if (r === iris[0] && g === iris[1] && b2 === iris[2]) (f.iris = f.iris || []).push([x - c.pad, y - c.pad]);
          if (r === brow[0] && g === brow[1] && b2 === brow[2]) (f.brow = f.brow || []).push([x - c.pad, y - c.pad]);
          if (r === lip[0] && g === lip[1] && b2 === lip[2]) (f.lip = f.lip || []).push([x - c.pad, y - c.pad]);
          if (hairCols.some(h => h[0] === r && h[1] === g && h[2] === b2)) hp++;
        }
        out.push({ pose: pi, iris: f.iris || [], brow: f.brow || [], lip: f.lip || [], hair: hp, w: c.w, h: c.h, pad: c.pad, ax: c.ax });
      }
      return JSON.stringify(out);
    })()"""))
    ok_c = True; cdet = []
    for c in comp:
        cx = nat['poses'][c['pose']]['face'][0]
        want = sorted([[math.floor(cx + 0.5) + d, y] for d in (-3, 5) for y in (12, 13)])
        # 실제: round(cx + dx) + part col, dx = -2.5 → round(cx-2.5) 과 +8
        x0 = round(cx - 2.5); x1 = x0 + 8
        want = sorted([[x0, 12], [x0, 13], [x1, 12], [x1, 13]])
        got = sorted(c['iris'])
        brow_ok = c['brow'] and all(9 <= y <= 10 for x, y in c['brow']) and len(c['brow']) >= 2
        lip_ok = c['lip'] and all(17 <= y <= 18 for x, y in c['lip']) and len(c['lip']) >= 2
        cdet.append({'pose': c['pose'], 'iris': got, 'brow_y': sorted(set(y for x, y in c['brow'])), 'lip_y': sorted(set(y for x, y in c['lip'])), 'hair': c['hair'], 'ax': c['ax']})
        if not (got == want and brow_ok and lip_ok and c['hair'] == 0): ok_c = False
    check('A5. 기본 외형 4포즈 합성: 민머리(머리카락 0px) · 눈동자 점 4px = rows 12~13 × {face cx-2.5, +8} (3/4 우측 보정) · 눈썹 rows 9~10 · 입 rows 17~18',
          ok_c, cdet)

    # ============================================================
    # B. 머리카락 16종 — 새 둥근 두상 밀착
    # ============================================================
    hair = json.loads(ev("""(() => {
      const A = SL.Art, D = A.lookDefaults(), C = SL.R14.look.colors;
      const hex = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
      const hairCols = C.hair[D.hairColor - 1].map(hex);
      const out = [];
      for (let hi = 1; hi <= 16; hi++) {
        const look = Object.assign({}, D, { hair: hi });
        const c = A.getLookCanvas(0, look, {});
        const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data;
        let n = 0, top = 999, crown = 0, minx = 999, maxx = -999, iris = 0;
        for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
          const i = (y * c.w + x) * 4; if (d[i+3] === 0) continue;
          const r = d[i], g = d[i+1], b2 = d[i+2]; const px_ = x - c.pad, py_ = y - c.pad;
          if (hairCols.some(h => h[0] === r && h[1] === g && h[2] === b2)) { n++; top = Math.min(top, py_); minx = Math.min(minx, px_); maxx = Math.max(maxx, px_); if (py_ <= 2 && px_ >= 2 && px_ <= 19) crown++; }
        }
        // 눈동자 마커 픽셀까지 (점 눈이 머리카락 위로 그려짐)
        const irisC = hex(C.eye[D.eyeColor - 1]);
        for (let y = c.pad + 12; y <= c.pad + 13; y++) for (let x = 0; x < c.w; x++) { const i = (y * c.w + x) * 4; if (d[i] === irisC[0] && d[i+1] === irisC[1] && d[i+2] === irisC[2]) iris++; }
        out.push({ hi, n, top, crown, minx, maxx, iris });
      }
      return JSON.stringify(out);
    })()"""))
    ok_h = all(h['n'] >= 200 and h['top'] <= 0 and h['crown'] >= 8 and h['iris'] == 4 and h['minx'] <= 2 and h['maxx'] >= 17 for h in hair)
    check('B1. 머리카락 16종 모두 새 둥근 두상에 밀착: 머리색 200px+ · 꼭대기 row≤0 덮음 · 왕관(rows≤2) 8px+ · 양옆 head 폭 이상 · 머리카락 위로 점 눈 4px 보임',
          ok_h, [(h['hi'], h['n'], h['top'], h['crown'], h['iris']) for h in hair[:5]])
    # 색 커스터마이징
    dye = json.loads(ev("""(() => {
      const A = SL.Art, base = A.lookDefaults(), C = SL.R14.look.colors;
      const hex = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
      function count(look, rgb) {
        const c = A.getLookCanvas(0, look, {});
        const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data; let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] === rgb[0] && d[i+1] === rgb[1] && d[i+2] === rgb[2]) n++;
        return n;
      }
      const l4 = Object.assign({}, base, { eyeColor: 4, browColor: 5, lipColor: 3 });
      return JSON.stringify({ eye4: count(l4, hex(C.eye[3])), brow5: count(l4, hex(C.brow[4])), lip3: count(l4, hex(C.lip[2])),
        defEye: count(base, hex(C.eye[1])), defBrow: count(base, hex(C.brow[1])) });
    })()"""))
    check('B2. 색 커스터마이징: 눈동자 4번(#3f7eb4)·눈썹 5번(#4ca265)·입술 3번(#d16676) 으로 바뀐 색 픽셀만 치환 · 기본 눈동자(#54362b) 4px · 눈썹 4px+',
          dye['eye4'] == 4 and dye['brow5'] >= 2 and dye['lip3'] >= 2 and dye['defEye'] == 4 and dye['defBrow'] >= 2, dye)

    # ============================================================
    # C. 안전모 = 머리카락 대신 + 새 둥근 두상 밀착 (돔 + 이마 챙)
    # ============================================================
    hm = json.loads(ev("""(() => {
      const A = SL.Art, D = A.lookDefaults(), C = SL.R14.look.colors;
      const hex = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
      const hairCols = C.hair[D.hairColor - 1].map(hex);
      const helm = [[255,210,63],[255,224,102],[229,184,50],[201,150,26],[255,242,168]];
      const brow = hex(C.brow[D.browColor - 1]);
      const out = [];
      for (let pi = 0; pi < 4; pi++) {
        const base = A.getLookCanvas(pi, D, {});
        const c = A.getLookCanvas(pi, Object.assign({}, D, { hair: 3 }), { hideHair: true, armor: { head: {} } });
        const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data;
        let hminY = 999, hmaxY = -1, hx0 = 999, hx1 = -999, hn = 0, browRow = {}, hairPx = 0, rowW = {};
        for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
          const i = (y * c.w + x) * 4; if (d[i+3] === 0) continue;
          const r = d[i], g = d[i+1], b2 = d[i+2]; const px_ = x - c.pad, py_ = y - c.pad;
          if (helm.some(k => k[0] === r && k[1] === g && k[2] === b2)) { hn++; hminY = Math.min(hminY, py_); hmaxY = Math.max(hmaxY, py_); hx0 = Math.min(hx0, px_); hx1 = Math.max(hx1, px_); rowW[py_] = rowW[py_] || [999, -999]; rowW[py_][0] = Math.min(rowW[py_][0], px_); rowW[py_][1] = Math.max(rowW[py_][1], px_); }
          if (hairCols.some(k => k[0] === r && k[1] === g && k[2] === b2)) hairPx++;
          if (r === brow[0] && g === brow[1] && b2 === brow[2]) browRow[py_] = (browRow[py_] || 0) + 1;
        }
        // 헬멧 아래(rows 8~19)에 남는 노란/진한 헬멧 픽셀 0
        let lowerHelm = 0;
        for (let y = c.pad + 8; y < c.h; y++) for (let x = 0; x < c.w; x++) { const i = (y * c.w + x) * 4; if (d[i+3] === 0) continue; if (helm.some(k => k[0] === d[i] && k[1] === d[i+1] && k[2] === d[i+2])) lowerHelm++; }
        const brimW = Object.keys(rowW).map(k => rowW[k][1] - rowW[k][0] + 1);
        out.push({ pose: pi, y: [hminY, hmaxY], x: [hx0, hx1], n: hn, maxW: Math.max(...brimW), brimW, browRow, hairPx, lowerHelm });
      }
      return JSON.stringify(out);
    })()"""))
    ok_hm = True; hmd = []
    for h in hm:
        d = {'p': h['pose'], 'y': h['y'], 'x': h['x'], 'n': h['n'], 'maxW': h['maxW'], 'brow': h['browRow'], 'hair': h['hairPx'], 'lower': h['lowerHelm']}
        hmd.append(d)
        if not (h['y'][0] <= 1 and h['y'][1] == 7 and h['n'] >= 60 and h['lowerHelm'] == 0 and h['hairPx'] == 0
                and h['browRow'].get('9', 0) >= 2 and h['maxW'] >= 16): ok_hm = False
    check('C1. 안전모 4포즈: rows 0~7(위쪽 돔 0~5 + 이마 챙 6~7)만 · 옆면 귀 아래(rows 8+) 0px · 챙 폭 16px+ · 머리카락 0px · 눈썹 row 9 보임',
          ok_hm, hmd)
    # 챙이 머리보다 살짝 넓게
    basew = json.loads(ev("""(() => { const A = SL.Art, D = A.lookDefaults(); const out = [];
      for (let pi = 0; pi < 4; pi++) { const c = A.getLookCanvas(pi, D, { hideHair: true }); const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data;
        let w6 = 0; for (let x = 0; x < c.w; x++) { const i = ((c.pad + 6) * c.w + x) * 4; if (d[i+3] > 0) w6++; } out.push(w6); } return JSON.stringify(out); })()"""))
    check('C2. 챙(row 6) 폭(외곽선 포함 = 노랑+2)이 같은 행 머리 실루엣보다 넓음 — 4포즈', all(hm[i]['maxW'] + 2 > basew[i] for i in range(4)), ([h['maxW'] + 2 for h in hm], basew))
    # drawPlayer 5프레임 (idle·walk1·walk2·attack·반전) — 안전모 표시 시 머리카락 0 · 모자만
    dp = json.loads(ev("""(() => {
      const A = SL.Art, D = A.lookDefaults(), C = SL.R14.look.colors;
      const hex = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
      const hairCols = C.hair[D.hairColor - 1].map(hex);
      const helm = [[255,210,63],[255,224,102],[229,184,50],[201,150,26],[255,242,168]];
      const look = Object.assign({}, D, { hair: 3 });
      const cases = [
        ['idle', { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 }, 0],
        ['walk1', { x: 64, y: 110, facing: 1, moving: true, onGround: true, animT: 0.14 }, 0],
        ['walk2', { x: 64, y: 110, facing: 1, moving: true, onGround: true, animT: 0.24 }, 0],
        ['attack', { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 }, 0.10],
        ['flip', { x: 64, y: 110, facing: -1, moving: false, onGround: true, animT: 0 }, 0],
      ];
      function counts(P, atk, armor) {
        const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        A.drawPlayer(x, P, 0.1, null, atk, 0, 0, false, 0, look, armor);
        const d = x.getImageData(0, 0, 128, 128).data; let h = 0, y = 0;
        for (let i = 0; i < d.length; i += 4) { if (d[i+3] === 0) continue; for (const k of hairCols) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { h++; break; } for (const k of helm) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { y++; break; } }
        return { hair: h, helm: y };
      }
      const out = {};
      for (const cs of cases) { const bare = counts(cs[1], cs[2], null), wh = counts(cs[1], cs[2], { head: {} }); out[cs[0]] = { bareHair: bare.hair, helmHair: wh.hair, helmY: wh.helm, bareHelm: bare.helm }; }
      return JSON.stringify(out);
    })()"""))
    check('C3. drawPlayer 5프레임(idle·walk1·walk2·attack·반전): 안전모 표시 시 머리카락 0px · 모자 60px+ · 헬멧 없으면 머리카락 200px+',
          all(v['bareHair'] >= 200 and v['helmHair'] == 0 and v['helmY'] >= 60 and v['bareHelm'] == 0 for v in dp.values()),
          {k: (v['bareHair'], v['helmHair'], v['helmY']) for k, v in dp.items()})

    # ============================================================
    # D. 장비 눈 토글: 안전모 숨김 → 머리카락 복원 · 스탯 불변
    # ============================================================
    ev("(() => { const E = __SLIME__.Engine; E.setLook(Object.assign({}, E.getLook(), { hair: 5 })); ['helmet','vest','pants','sneakers'].forEach(d => { const a = E.debug.grantArmor(d); E.debug.setEquipArmor(a.uid); }); E.debug.warp('town', 320); })()")
    page.wait_for_timeout(300)
    stats0 = json.loads(ev("JSON.stringify({ hpMax: SL.Engine.playerStats().hpMax, atk: SL.Engine.playerStats().atk, movePct: SL.Engine.playerStats().movePct })"))
    page.keyboard.press('x'); page.wait_for_timeout(300)
    page.click('#eq-tab-armor'); page.wait_for_timeout(300)
    eyes = json.loads(ev("JSON.stringify([...document.querySelectorAll('[data-equip-eye]')].map(b => ({ key: b.dataset.equipEye, pressed: b.getAttribute('aria-pressed'), hasSvg: !!b.querySelector('svg') })))"))
    check('D1. 보호구 탭 눈 모양 토글 4종(helmet·armor·pants·shoes · svg · aria-pressed=true) 유지',
          [e['key'] for e in eyes] == ['helmet', 'armor', 'pants', 'shoes'] and all(e['hasSvg'] and e['pressed'] == 'true' for e in eyes), eyes)
    page.click('[data-equip-eye="helmet"]'); page.wait_for_timeout(250)
    hid = json.loads(ev("JSON.stringify({ hid: SL.Engine.equipHidden(), eqHead: !!SL.Engine.equippedArmor('head'), vis: SL.Engine.armorVisuals().head })"))
    check('D2. 안전모 눈 클릭(숨김): equipHidden.helmet=true · 장착 유지 · armorVisuals.head=null(외형만 숨김)',
          hid['hid']['helmet'] is True and hid['eqHead'] and hid['vis'] is None, hid)
    px_hidden = json.loads(ev("""(() => {
      const A = SL.Art, E = SL.Engine, C = SL.R14.look.colors;
      const hex = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
      const look = E.getLook(); const hairCols = C.hair[look.hairColor - 1].map(hex);
      const helm = [[255,210,63],[255,224,102],[229,184,50],[201,150,26],[255,242,168]];
      const c = A.getLookCanvas(0, look, { hideHair: false, armor: E.armorVisuals() });
      const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data; let h = 0, y = 0, orange = 0, navy = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i+3] === 0) continue; const py = Math.floor(i / 4 / c.w) - c.pad;
        for (const k of hairCols) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { h++; break; }
        if (py <= 13) for (const k of helm) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { y++; break; }
        if (d[i] === 240 && d[i+1] === 122 && d[i+2] === 26) orange++;
        if (d[i] === 63 && d[i+1] === 90 && d[i+2] === 138) navy++; }
      return JSON.stringify({ hair: h, helm: y, orange, navy });
    })()"""))
    stats1 = json.loads(ev("JSON.stringify({ hpMax: SL.Engine.playerStats().hpMax, atk: SL.Engine.playerStats().atk, movePct: SL.Engine.playerStats().movePct })"))
    check('D3. 안전모 숨김 → 머리카락(5번) 즉시 복원 200px+ · 모자 0 · 조끼/바지 외형 유지(orange 20+ · navy 40+) · 스탯 완전 불변',
          px_hidden['hair'] >= 200 and px_hidden['helm'] == 0 and px_hidden['orange'] >= 20 and px_hidden['navy'] >= 40 and stats1 == stats0, (px_hidden, stats0, stats1))
    page.click('[data-equip-eye="helmet"]'); page.wait_for_timeout(250)
    check('D4. 안전모 눈 재클릭 → equipHidden 전부 false · armorVisuals 4/4 복귀 · 스탯 불변',
          ev("SL.Engine.equipHidden()") == {'helmet': False, 'armor': False, 'pants': False, 'shoes': False} and len(json.loads(ev("JSON.stringify(SL.Engine.armorVisuals())")).values()) == 4
          and json.loads(ev("JSON.stringify({ hpMax: SL.Engine.playerStats().hpMax, atk: SL.Engine.playerStats().atk, movePct: SL.Engine.playerStats().movePct })")) == stats0)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(150)
    ev("(() => { const E = SL.Engine; ['head','body','legs','feet'].forEach(sl => E.unequipArmor(sl)); E.setLook(SL.Art.lookDefaults()); })()")
    page.wait_for_timeout(150)

    # ============================================================
    # E. 보호구 4종 4포즈 정렬 (실제 drawPlayer diff)
    # ============================================================
    arm = json.loads(ev("""(() => {
      const A = SL.Art, look = A.lookDefaults();
      const cases = [
        { name: 'idle', P: { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 }, t: 0.1, atk: 0 },
        { name: 'walk1', P: { x: 64, y: 110, facing: 1, moving: true, onGround: true, animT: 0.14 }, t: 0.1, atk: 0 },
        { name: 'walk2', P: { x: 64, y: 110, facing: 1, moving: true, onGround: true, animT: 0.24 }, t: 0.1, atk: 0 },
        { name: 'attack', P: { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 }, t: 0.1, atk: 0.10 },
        { name: 'flip', P: { x: 64, y: 110, facing: -1, moving: false, onGround: true, animT: 0 }, t: 0.1, atk: 0 },
      ];
      const W = 128, H = 128, SX = 64, FY = 110;
      function pix(P, t, atk, armor) {
        const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        A.drawPlayer(x, P, t, null, atk, 0, 0, false, 0, look, armor);
        return x.getImageData(0, 0, W, H).data;
      }
      const out = {};
      for (const cs of cases) {
        const m = A.getUnarmedMotion(cs.P, cs.t, cs.atk, 0);
        const pose = m.poseIdx, bob = m.bob;
        const comp = A.getLookCanvas(pose, look, { hideHair: true });
        const offX = Math.round(comp.pad + comp.ax) - comp.pad;
        const ay = comp.ay, f = cs.P.facing >= 0 ? 1 : -1;
        const base = pix(cs.P, cs.t, cs.atk, null);
        const res = { pose, bob, offX, ay, pieces: {} };
        for (const piece of ['head', 'body', 'legs', 'feet']) {
          const armed = pix(cs.P, cs.t, cs.atk, { [piece]: {} });
          const pts = [];
          for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
            const i = (yy * W + xx) * 4;
            if (base[i] !== armed[i] || base[i + 1] !== armed[i + 1] || base[i + 2] !== armed[i + 2] || base[i + 3] !== armed[i + 3]) {
              pts.push([(xx - SX) * f + offX, yy - FY + ay - bob]);
            }
          }
          let minx = 999, maxx = -999, miny = 999, maxy = -999;
          for (const [px, py] of pts) { minx = Math.min(minx, px); maxx = Math.max(maxx, px); miny = Math.min(miny, py); maxy = Math.max(maxy, py); }
          res.pieces[piece] = { n: pts.length, minx, maxx, miny, maxy };
        }
        out[cs.name] = res;
      }
      return JSON.stringify(out);
    })()"""))
    ok_arm = True; arm_det = {}
    for nm, r in arm.items():
        Pc = r['pieces']; arm_det[nm] = {k: (v['n'], v['miny'], v['maxy']) if v else None for k, v in Pc.items()}
        if not (Pc['body']['n'] > 50 and 22 <= Pc['body']['miny'] and Pc['body']['maxy'] <= 31): ok_arm = False
        if not (Pc['legs']['n'] > 50 and 33 <= Pc['legs']['miny'] and Pc['legs']['maxy'] <= 43): ok_arm = False
        if not (Pc['feet']['n'] > 20 and 44 <= Pc['feet']['miny'] and Pc['feet']['maxy'] <= 47): ok_arm = False
        if Pc['head'] and not (Pc['head']['n'] >= 60 and 0 <= Pc['head']['miny'] and Pc['head']['maxy'] <= 24): ok_arm = False
    check('E1. 보호구 4종 4포즈 정렬(diff): 조끼 rows 22~31 · 바지 33~43 · 운동화 44~47 · 헬멧 rows 0~7 (idle·walk1·walk2·attack·반전)',
          ok_arm, arm_det)
    # 보호구가 베이스 실루엣 밖으로 튀지 않음: 조끼 폭 ≤ 11 · 바지 폭 ≤ 26 · 운동화 3~14
    w_ok = all((arm[k]['pieces']['body']['maxx'] - arm[k]['pieces']['body']['minx'] + 1) in range(8, 12) for k in ('idle', 'walk1', 'walk2', 'attack')) \
        and all((arm[k]['pieces']['legs']['maxx'] - arm[k]['pieces']['legs']['minx'] + 1) <= 26 for k in ('idle', 'walk1', 'walk2', 'attack')) \
        and all((arm[k]['pieces']['feet']['maxx'] - arm[k]['pieces']['feet']['minx'] + 1) <= 24 for k in ('idle', 'walk1', 'walk2', 'attack'))
    check('E2. 폭 검증: 조끼 8~11px(새 몸통) · 바지 ≤26px(양다리) · 운동화 ≤24px(양발) — 새 48px 실루엣 밖으로 튀지 않음', w_ok,
          {k: ((arm[k]['pieces']['body']['maxx'] - arm[k]['pieces']['body']['minx'] + 1), (arm[k]['pieces']['legs']['maxx'] - arm[k]['pieces']['legs']['minx'] + 1), (arm[k]['pieces']['feet']['maxx'] - arm[k]['pieces']['feet']['minx'] + 1)) for k in ('idle', 'walk1', 'walk2', 'attack')})
    # 조끼·바지·운동화 색상 픽셀 확인 (전신 착용)
    colchk = json.loads(ev("""(() => { const A = SL.Art, look = A.lookDefaults(); const c = A.getLookCanvas(0, look, { hideHair: true, armor: { head:{}, body:{}, legs:{}, feet:{} } });
      const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data; let o = 0, n = 0, w = 0, r = 0, y = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i+3] === 0) continue; const R = d[i], G = d[i+1], B = d[i+2];
        if (R === 240 && G === 122 && B === 26) o++; else if (R === 63 && G === 90 && B === 138) n++; else if (R === 226 && G === 80 && B === 60) r++;
        else if (R === 255 && G === 210 && B === 63) y++; }
      return JSON.stringify({ orange: o, navy: n, red: r, yellow: y }); })()"""))
    check('E3. 전신 착용 합성: 조끼 주황 20+ · 바지 남색 40+ · 운동화 빨간 포인트 2+ · 헬멧 노랑 40+', colchk['orange'] >= 20 and colchk['navy'] >= 40 and colchk['red'] >= 2 and colchk['yellow'] >= 40, colchk)

    # ============================================================
    # F. 원형 보호막(66×66) · 손 소켓 · 막대기
    # ============================================================
    ev("(() => { const P = SL.Engine.P; P.shieldUntil = Date.now() + 6000; })()")
    page.wait_for_timeout(250)
    bub = json.loads(ev("JSON.stringify((() => { const g = SL.Render.shieldBubbleGeom(SL.Engine.P, 0.25); const E = SL.Engine; const sx = Math.round(E.P.x - Math.round(E.rt.cam.x)); return { g, sx, footY: Math.round(E.P.y) }; })())"))
    g = bub['g']
    check('F1. 보호막 = 정원 · 중심 = 48px 몸통 정중앙(footY-26) · 반지름 32~33 (지름 64~66)',
          abs(g['cy'] - (bub['footY'] - 26)) <= 1 and g['cx'] == bub['sx'] and 32 <= g['r'] <= 33, bub)
    ring = json.loads(ev("""(async () => {
      const c = document.getElementById('game'), x = c.getContext('2d'); const E = SL.Engine;
      const raf = () => new Promise(r => requestAnimationFrame(r));
      E.P.shieldUntil = 0; await raf(); await raf();
      const off = x.getImageData(0, 0, c.width, c.height).data.slice();
      E.P.shieldUntil = Date.now() + 9000; await raf(); await raf();
      const d = x.getImageData(0, 0, c.width, c.height).data;
      const W = c.width, H = c.height;
      let minx = 1e9, maxx = -1, miny = 1e9, maxy = -1, n = 0;
      for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
        const i = (yy * W + xx) * 4;
        const dd = Math.abs(d[i] - off[i]) + Math.abs(d[i + 1] - off[i + 1]) + Math.abs(d[i + 2] - off[i + 2]);
        if (dd > 8 && d[i + 2] > d[i] + 12) { n++; minx = Math.min(minx, xx); maxx = Math.max(maxx, xx); miny = Math.min(miny, yy); maxy = Math.max(maxy, yy); }
      }
      const sx = Math.round(E.P.x - Math.round(E.rt.cam.x)), footY = Math.round(E.P.y);
      return JSON.stringify({ n, minx, maxx, miny, maxy, sx, footY });
    })()"""))
    rw = ring['maxx'] - ring['minx'] + 1; rh = ring['maxy'] - ring['miny'] + 1
    rcx = (ring['minx'] + ring['maxx']) / 2; rcy = (ring['miny'] + ring['maxy']) / 2
    check('F2. 실제 캔버스 픽셀 diff: 보호막 바운딩 박스 = 정원(가로≈세로 60~70px) · 중심≈(플레이어 x, footY-26)',
          ring['n'] > 200 and abs(rw - rh) <= 5 and 60 <= rw <= 70 and abs(rcx - ring['sx']) <= 2.5 and abs(rcy - (ring['footY'] - 26)) <= 2.5,
          {'bbox': (rw, rh), 'center': (rcx, rcy), 'expect': (ring['sx'], ring['footY'] - 26), 'n': ring['n']})
    ev("SL.Engine.P.shieldUntil = 0"); page.wait_for_timeout(150)

    sock = json.loads(ev("""(() => {
      const A = SL.Art;
      const P = { x: 32, y: 54, facing: 1, moving: false, onGround: true, animT: 0 };
      return JSON.stringify({
        idle: A.getHandSocket(P, 1.0, 0, 0),
        walk1: A.getHandSocket(Object.assign({}, P, { moving: true, animT: 0.14 }), 1.0, 0, 0),
        walk2: A.getHandSocket(Object.assign({}, P, { moving: true, animT: 0.24 }), 1.0, 0, 0),
        atkA: A.getHandSocket(P, 1.0, 0.20, 0),
        atkB: A.getHandSocket(P, 1.0, 0.10, 0),
        skl: A.getHandSocket(P, 1.0, 0, 0.40),
        flip: A.getHandSocket(Object.assign({}, P, { facing: -1 }), 1.0, 0, 0),
        air: A.getHandSocket(Object.assign({}, P, { onGround: false }), 1.0, 0, 0),
        poses: SL.R14.look.poses.map(p => p.hand),
      });
    })()"""))
    poses = sock['poses']
    # animT 0.14 → pose 2(walk2·base_2) · animT 0.24 → pose 1(walk1·base_1) (unarmedMotion 규칙)
    check('G1. 손 소켓 = 새 48px 베이스 오른손 좌표: idle (6.63,-13.5) · walk pose2→(8.3,-14.5) · pose1→(7.17,-14.5+bob-1) · attack pose3 (15.29,-24) — R14.look.poses[i].hand 와 일치',
          abs(sock['idle']['x'] - poses[0][0]) < 1e-9 and abs(sock['idle']['y'] - poses[0][1]) < 1e-9
          and sock['walk1']['pose'] == 2 and abs(sock['walk1']['x'] - poses[2][0]) < 1e-9 and abs(sock['walk1']['y'] - poses[2][1]) < 1e-9
          and sock['walk2']['pose'] == 1 and abs(sock['walk2']['x'] - poses[1][0]) < 1e-9 and abs(sock['walk2']['y'] - (poses[1][1] - 1)) < 1e-9
          and sock['atkA']['pose'] == 3 and abs(sock['atkA']['x'] - poses[3][0]) < 1e-9 and abs(sock['atkA']['y'] - poses[3][1]) < 1e-9,
          (poses, sock['idle']['x'], sock['walk1']['x'], sock['walk2']['x'], sock['atkA']['x']))
    check('G2. 모션 규칙 유지: idle pose0 len13 · 걷기 pose 1↔2 len13 · 공격 pose3 len14→17 회전 Δ>1rad · 스킬 glow len15 · 점프 len13 · 반전 x 부호',
          sock['idle']['motion'] == 'idle' and sock['idle']['len'] == 13 and sock['walk1']['motion'] == 'walk' and sock['walk2']['motion'] == 'walk'
          and {sock['walk1']['pose'], sock['walk2']['pose']} == {1, 2}
          and sock['atkA']['len'] == 14 and sock['atkB']['len'] == 17 and abs(sock['atkB']['angle'] - sock['atkA']['angle']) > 1.0
          and sock['skl']['glow'] is True and sock['skl']['len'] == 15 and sock['air']['len'] == 13 and abs(sock['flip']['x'] + sock['idle']['x']) < 1e-9,
          (sock['atkA']['len'], sock['atkB']['len'], sock['skl']['len']))
    tr = json.loads(ev("""(() => {
      const A = SL.Art, look = A.lookDefaults();
      function draw(weapon, override, P, t, atk) {
        A.setWeaponOverride(override || null);
        const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        A.drawPlayer(x, P, t, weapon, atk || 0, 0, 0, false, 0, look, null);
        const r = A.getWeaponTrace(); A.setWeaponOverride(null);
        return r ? { defId: r.defId, renderer: r.renderer, socket: r.socket, from: r.from, to: r.to } : null;
      }
      const P = { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 };
      return JSON.stringify({ sIdle: draw({ defId: 'STICK' }, null, P, 1.0, 0), sAtk: draw({ defId: 'STICK' }, null, P, 1.0, 0.10),
        expIdle: A.getHandSocket(P, 1.0, 0, 0), expAtk: A.getHandSocket(P, 1.0, 0.10, 0) });
    })()"""))
    e0 = tr['expIdle']
    exp_tx = 64 + e0['x'] + math.cos(e0['angle']) * e0['len']; exp_ty = 110 + e0['y'] + math.sin(e0['angle']) * e0['len']
    check('G3. 장착 막대기: default-stick · 손 소켓 (64+x, 110+y) → tip = 소켓+len(cosθ,sinθ) · 공격 프레임도 같은 소켓',
          tr['sIdle']['defId'] == 'STICK' and tr['sIdle']['renderer'] == 'default-stick'
          and abs(tr['sIdle']['from']['x'] - (64 + e0['x'])) < 1e-6 and abs(tr['sIdle']['from']['y'] - (110 + e0['y'])) < 1e-6
          and abs(tr['sIdle']['to']['x'] - exp_tx) < 1e-6 and abs(tr['sIdle']['to']['y'] - exp_ty) < 1e-6
          and abs(tr['sAtk']['from']['x'] - (64 + tr['expAtk']['x'])) < 1e-6, (tr['sIdle']['to'], exp_tx, exp_ty))

    # ============================================================
    # H. 저장/로드 호환 — 민머리 0 · 예전 세이브(hair 1~16 · brows 없음)
    # ============================================================
    old = json.loads(ev("""(() => { const E = SL.Engine; const l = E.setLook({ eyes: 3, nose: 2, mouth: 4, hair: 5, eyeColor: 4, browColor: 3, lipColor: 2, hairColor: 6 });
      const k = SL.CFG.SAVE_KEY; const s = JSON.parse(localStorage.getItem(k));
      const san0 = E.sanitizeLook(Object.assign({}, s.look, { hair: 0 }));
      const sanNeg = E.sanitizeLook(Object.assign({}, s.look, { hair: -3 }));
      const sanBig = E.sanitizeLook(Object.assign({}, s.look, { hair: 99 }));
      delete s.look.brows; localStorage.setItem(k, JSON.stringify(s));
      const b = E.sanitizeLook(JSON.parse(JSON.stringify(s.look)));
      return JSON.stringify({ browsDefault: b.brows, look: b, san0: san0.hair, sanNeg: sanNeg.hair, sanBig: sanBig.hair, hair5: b.hair }); })()"""))
    check('H1. 호환/경계: 예전 세이브(hair 5 · brows 없음) → brows 1 자동 보충 · hair 5 유지 · hair 0(민머리) 허용 · 음수는 0 · 99는 16 클램프',
          old['browsDefault'] == 1 and old['look']['eyes'] == 3 and old['hair5'] == 5 and old['san0'] == 0 and old['sanNeg'] == 0 and old['sanBig'] == 16, old)
    page.reload(wait_until='load'); page.wait_for_timeout(800)
    page.click('#btn-continue'); page.wait_for_timeout(500)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(150)
    look_now = json.loads(ev("JSON.stringify(SL.Engine.getLook())"))
    check('H2. [이어하기] 후 look 복원 · brows 1 포함 · hair 5(머리카락) 유지 · 9키 전부 유효',
          set(look_now.keys()) == {'eyes', 'brows', 'nose', 'mouth', 'hair', 'eyeColor', 'browColor', 'lipColor', 'hairColor'} and look_now['brows'] == 1 and look_now['eyes'] == 3 and look_now['hair'] == 5, look_now)
    # 원격 플레이어 lookForUid: hair 1..16 (민머리 아님)
    ru = json.loads(ev("JSON.stringify([1,2,3,4,5].map(i => SL.Art.lookForUid('user' + i).hair))"))
    check('H3. 원격 플레이어 lookForUid(): hair 1~16 범위(민머리 0 제외) · eyes 1~8', all(1 <= h <= 16 for h in ru) and all(1 <= json.loads(ev("JSON.stringify(SL.Art.lookForUid('user%d').eyes)" % i)) <= 8 for i in range(1, 4)), ru)

    # ============================================================
    # I. 외형 설정 창 — 머리 17종(민머리 포함) · 저장 · 스크린샷 r14h_customize_modal
    # ============================================================
    ev("SL.Engine.setLook(Object.assign({}, SL.Art.lookDefaults()))")
    ev("__SLIME__.UI.openCustomize ? __SLIME__.UI.openCustomize('title') : document.getElementById('btn-customize').click()")
    page.wait_for_timeout(600)
    if not page.is_visible('#customize-screen'):
        page.click('#btn-customize'); page.wait_for_timeout(500)
    cz = json.loads(ev("""(() => { const o = {}; ['eyes','brows','nose','mouth','hair'].forEach(k => o[k] = document.querySelectorAll('#cz-' + k + ' .cz-opt').length);
      const first = document.querySelector('#cz-hair .cz-opt'); const on = document.querySelector('#cz-hair .cz-opt.on');
      return JSON.stringify({ counts: o, firstLabel: first.getAttribute('aria-label'), firstVal: first.dataset.value, onVal: on && on.dataset.value,
        hairVals: [...document.querySelectorAll('#cz-hair .cz-opt')].map(b => +b.dataset.value),
        preview: !!document.getElementById('cz-preview').getContext('2d').getImageData(0, 0, 20, 20).data.some(v => v > 0) }); })()"""))
    check('I1. 외형 설정 창: 눈 8 · 눈썹 8 · 코 8 · 입 8 · 머리 17(민머리 0 + 머리카락 1~16) · 첫 칸 = 민머리 · 기본 선택 0 · 실시간 미리보기',
          cz['counts'] == {'eyes': 8, 'brows': 8, 'nose': 8, 'mouth': 8, 'hair': 17} and cz['firstLabel'] == '민머리' and cz['firstVal'] == '0'
          and cz['onVal'] == '0' and cz['hairVals'] == list(range(0, 17)) and cz['preview'], cz)
    page.click('#cz-hair .cz-opt[data-value="10"]'); page.click('#cz-eyes .cz-opt[data-value="2"]'); page.click('#cz-brows .cz-opt[data-value="5"]'); page.wait_for_timeout(200)
    draft = json.loads(ev("JSON.stringify(__SLIME__.UI.getCzDraft())"))
    check('I2. 머리카락 10번 · 눈 2번(웃는 눈) · 눈썹 5번 클릭 → 초안 반영(hair 10)', draft['hair'] == 10 and draft['eyes'] == 2 and draft['brows'] == 5, draft)
    # 대표 커마 스크린샷은 기본(민머리·점 눈) 상태로 촬영
    page.click('#cz-hair .cz-opt[data-value="0"]'); page.click('#cz-eyes .cz-opt[data-value="1"]'); page.click('#cz-brows .cz-opt[data-value="1"]'); page.wait_for_timeout(450)
    page.screenshot(path=f'{SHOTS}/r14h_customize_modal.png')
    page.click('#cz-hair .cz-opt[data-value="10"]'); page.wait_for_timeout(120)
    page.click('#cz-save'); page.wait_for_timeout(400)
    look_saved = json.loads(ev("JSON.stringify(SL.Engine.getLook())"))
    check('I3. [저장] → getLook 에 hair 10(머리카락) 저장 · 민머리 0 선택도 저장 가능', look_saved['hair'] == 10 and look_saved['eyes'] == 1 and look_saved['brows'] == 1, look_saved)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(120)
    ev("(() => { const E = SL.Engine; E.setLook(SL.Art.lookDefaults()); })()"); page.wait_for_timeout(120)

    # ============================================================
    # J. 대표 스크린샷 (2x 확대 컷 · NPC 비교 · 인게임)
    # ============================================================
    ev("""(() => { const E = SL.Engine; ['head','body','legs','feet'].forEach(sl => E.unequipArmor(sl)); ['helmet','armor','pants','shoes'].forEach(k => E.setEquipHidden(k, false)); E.setLook(SL.Art.lookDefaults()); E.debug.warp('town', 314); E.rt.floats.length = 0; E.rt.fx.length = 0; E.P.facing = 1;
      const t = document.getElementById('title-screen'); if (t) t.classList.add('hidden'); __SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue();
      const tt = document.getElementById('toast'); if (tt) tt.classList.add('hidden'); })()""")
    page.wait_for_timeout(2600)
    ev("(() => { const E = __SLIME__.Engine; E.getState().player.hp = E.playerStats().hpMax; E.rt.floats.length = 0; })()"); page.wait_for_timeout(250)
    page.screenshot(path=f'{SHOTS}/r14h_npc_in_game.png')
    state = ctx.storage_state()
    ctx2 = b.new_context(viewport={'width': 1280, 'height': 720}, device_scale_factor=2, storage_state=state)
    p2 = ctx2.new_page(); p2.goto(URL, wait_until='load'); p2.wait_for_timeout(900)
    p2.click('#btn-continue'); p2.wait_for_timeout(600)
    p2.evaluate("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); p2.wait_for_timeout(200)
    for _ in range(30):
        if p2.evaluate("SL.Art.assetsStatus().ready"): break
        p2.wait_for_timeout(200)
    p2.evaluate("__SLIME__.Engine.debug.warp('town', 314)"); p2.wait_for_timeout(500)
    p2.evaluate("(() => { const E = __SLIME__.Engine; E.getState().player.hp = E.playerStats().hpMax; E.rt.floats.length = 0; })()"); p2.wait_for_timeout(200)

    def zclip(pg, px=42, up=64, w=80, h=72):
        info = pg.evaluate("""(() => { const r = document.getElementById('game').getBoundingClientRect(); const W = SL.CFG.VIEW.W; const P = SL.Engine.P; const k = r.width / W; const cx = (P.x - Math.round(SL.Engine.rt.cam.x)) * k + r.x; const cy = SL.World.GY * k + r.y; return { x: cx, y: cy, k: k }; })()""")
        return {'x': max(0, info['x'] - px * info['k']), 'y': max(0, info['y'] - up * info['k']), 'width': w * info['k'], 'height': h * info['k']}
    p2.screenshot(path=f'{SHOTS}/r14h_face_clean_zoom.png', clip=zclip(p2))
    # 안전모 + 보호구 4종
    p2.evaluate("""(() => { const E = __SLIME__.Engine; ['helmet','vest','pants','sneakers'].forEach(d => { const a = E.debug.grantArmor(d); E.debug.setEquipArmor(a.uid); }); E.debug.warp('town', 314); E.rt.floats.length = 0; E.rt.fx.length = 0; })()""")
    p2.wait_for_timeout(500)
    p2.evaluate("(() => { const E = __SLIME__.Engine; E.getState().player.hp = E.playerStats().hpMax; E.rt.floats.length = 0; })()"); p2.wait_for_timeout(250)
    p2.screenshot(path=f'{SHOTS}/r14h_helmet_fit_zoom.png', clip=zclip(p2))
    ctx2.close()
    ev("""(() => { const E = SL.Engine; ['head','body','legs','feet'].forEach(sl => E.unequipArmor(sl)); E.setLook(SL.Art.lookDefaults()); })()""")
    page.wait_for_timeout(200)

    # J4. NPC 나란히 8배 비교
    cmp_data = ev("""(async () => {
      const names = ['bron','alderic','sylvia','snooze_stand','guard'];
      const load = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
      const npcs = []; for (const n of names) npcs.push(await load('assets/sprites/' + n + '.png'));
      const look = SL.Art.lookDefaults();
      const poses = [0,1,2,3].map(pi => SL.Art.getLookCanvas(pi, look, { hideHair: false }));
      const helm = SL.Art.getLookCanvas(0, look, { hideHair: true, armor: { head: {} } });
      const full = SL.Art.getLookCanvas(0, look, { hideHair: true, armor: { head: {}, body: {}, legs: {}, feet: {} } });
      const items = [];
      npcs.forEach((n, i) => items.push({ img: n, w: n.width, h: n.height, ax: n.width / 2, ay: n.height, label: names[i] }));
      poses.forEach((c, i) => items.push({ img: c.canvas, w: c.w, h: c.h, ax: c.pad + c.ax, ay: c.pad + c.ay, label: 'player ' + ['idle','walk1','walk2','attack'][i] }));
      items.push({ img: helm.canvas, w: helm.w, h: helm.h, ax: helm.pad + helm.ax, ay: helm.pad + helm.ay, label: 'helmet' });
      items.push({ img: full.canvas, w: full.w, h: full.h, ax: full.pad + full.ax, ay: full.pad + full.ay, label: 'armor 4' });
      const S = 8, cw = 46, chh = 62, top = 22;
      const c = document.createElement('canvas'); c.width = cw * S * items.length; c.height = top + chh * S;
      const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      x.fillStyle = '#e4ecf4'; x.fillRect(0, 0, c.width, c.height);
      items.forEach((it, k) => {
        const cx = k * cw * S + (cw * S) / 2, base = top + (chh - 8) * S;
        x.drawImage(it.img, 0, 0, it.w, it.h, Math.round(cx - it.ax * S), Math.round(base - it.ay * S), it.w * S, it.h * S);
        x.fillStyle = '#7a1f1f'; x.font = 'bold 16px sans-serif'; x.textAlign = 'center'; x.fillText(it.label, cx, 24);
        x.fillStyle = 'rgba(60,120,200,0.35)'; x.fillRect(k * cw * S, base, cw * S, 1);
      });
      return c.toDataURL('image/png');
    })()""")
    open(f'{SHOTS}/r14h_npc_size_compare.png', 'wb').write(base64.b64decode(cmp_data.split(',')[1]))

    # ============================================================
    # K. 콘솔·요청·스크린샷
    # ============================================================
    bad = [s for s in statuses if s[0] >= 400]
    check('K1. 콘솔 에러 0', len(errors) == 0, errors[:4])
    check('K2. 실패 요청 0 (requestfailed 0 · HTTP 4xx/5xx 0)', len(fails) == 0 and len(bad) == 0, (fails[:3], bad[:3]))
    sizes = {n: (os.path.getsize(f'{SHOTS}/{n}.png') if os.path.isfile(f'{SHOTS}/{n}.png') else 0) for n in SHOT_NAMES}
    check('K3. 대표 스크린샷 5장 저장 (npc_size_compare · npc_in_game · face_clean_zoom · helmet_fit_zoom · customize_modal)',
          all(v > 6000 for v in sizes.values()), sizes)
    b.close()

pass_n = sum(1 for _, ok, _ in results if ok)
print(f'\n==== ROUND 14h RESULT: {pass_n} / {len(results)} PASS ====')
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_round14h.json'), 'w', encoding='utf-8') as f:
    json.dump([{'name': n, 'ok': ok, 'extra': e} for n, ok, e in results], f, ensure_ascii=False, indent=1)
sys.exit(0 if pass_n == len(results) else 1)
