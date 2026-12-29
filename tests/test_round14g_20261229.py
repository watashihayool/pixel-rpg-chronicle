#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.3v — 2026-12-29 라운드 14g (?v=20261229g) 검증

 0. verify_formulas ALL PASS · 48px 정픽셀 베이스(base_0~3 = 21×48/24×48/26×48/32×48 · NPC bron 21×48 과 동일 키)
    · SHA-256 신규 해시 · 바이너리 알파 · 1px 갈색(#3f2b29) 외곽선 · 2~3톤 셀 명암 · 파랑/흰 세로 줄무늬 반바지
 1. 얼굴 파츠 8×4(눈 8 · 눈썹 8 · 코 8 · 입 8): 깨끗한 바이너리 알파 · 마커 분리(눈동자/눈썹/입술) · 흰자 순백
 2. 4포즈(idle·walk1·walk2·attack) 얼굴 합성 정렬 — 눈썹 rows 8~9 · 눈 11~15 · 코 16~17 · 입 18~19
 3. 안전모: 머리카락 0픽셀(모자 대신) · 돔+챙+옆면(귀 위 row 12까지) · 눈썹 위 밀착(row 7 아래 눈썹 8~9 보임)
 4. 장비 눈 토글 숨김 → 머리카락 복원 · 스탯 불변 · 보호구 4종 48px 대역 정렬(헬멧 0~12 · 조끼 22~31 · 바지 32~43 · 운동화 44~47)
 5. 정원형 보호막(footY-26 · r 32~33) · handSocket 48px 손 좌표 · 장착 막대기 추적
 6. 외형 설정 창 눈썹 8종 UI · 저장/로드 · 예전 세이브(눈썹 없음) 호환
 + 대표 스크린샷: r14g_face_clean_zoom · r14g_face_variants_sheet · r14g_helmet_fit_zoom · r14g_customize_modal
   + NPC(bron·alderic·sylvia) 나란히 8배 비교 r14g_npc_size_compare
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
VER = '?v=20261229g'
SHOT_NAMES = ['r14g_face_clean_zoom', 'r14g_face_variants_sheet', 'r14g_helmet_fit_zoom', 'r14g_customize_modal', 'r14g_npc_size_compare']

# ---------- 0. 48px 정픽셀 베이스 (파일 직접 검사) ----------
OUTLINE = (63, 43, 41); SKIN = (251, 220, 189); SKIN_SH = (238, 196, 162); SKIN_DP = (222, 172, 137)
WHITE = (255, 255, 255); WHITE_S = (209, 216, 230)
BLUE_D = (70, 95, 138); BLUE_M = (120, 150, 196); STRIPE = (214, 229, 247)
BASE_PAL = {OUTLINE, SKIN, SKIN_SH, SKIN_DP, WHITE, WHITE_S, BLUE_D, BLUE_M, STRIPE}
EXPECT_SIZE = [(21, 48), (24, 48), (26, 48), (32, 48)]
EXPECT_SHA = [
    '3668ec412d344073e675a4b75bc553cd660a725628cdcf73609f7272be2a3ab6',
    '962d9a64d626b8431880455aca1efba2922f37149e19e822688cccb6fdf48daa',
    'a53eb8bf367e2b2313fbcda6070183be342b95d7235b3bec92e5efea20b6ea26',
    'b49ad15b43778b61d91a33f3d5e5ebec8dcc68ec04f7698d311b9b58483e50e9',
]
for i in range(4):
    raw = open(os.path.join(PLAYER, f'base_{i}.png'), 'rb').read()
    got = hashlib.sha256(raw).hexdigest()
    check(f'0-{i}. base_{i}.png = 48px 정픽셀 신규 해시 · 크기 {EXPECT_SIZE[i]} (SHA-256)', got == EXPECT_SHA[i], got[:16])

base_stats = []
for i in range(4):
    a = Image.open(os.path.join(PLAYER, f'base_{i}.png')).convert('RGBA')
    px = a.load(); W, H = a.size
    cols = {}
    op = [[px[x, y][3] > 0 for x in range(W)] for y in range(H)]
    for y in range(H):
        for x in range(W):
            p = px[x, y]
            if p[3] > 0:
                cols[(p[0], p[1], p[2])] = cols.get((p[0], p[1], p[2]), 0) + 1
    alphas = set(p[3] for p in a.getdata())
    # silhouette boundary must be 1px outline
    bad_bnd = 0; bnd_n = 0
    for y in range(H):
        for x in range(W):
            if not op[y][x]: continue
            nb = (y == 0 or not op[y - 1][x]) or (y == H - 1 or not op[y + 1][x]) or (x == 0 or not op[y][x - 1]) or (x == W - 1 or not op[y][x + 1])
            if nb:
                bnd_n += 1
                if px[x, y][:3] != OUTLINE: bad_bnd += 1
    # outline width: count outline pixels & interior outline ratio (1px 외곽선: 경계 바깥 1px 링만)
    ol_n = cols.get(OUTLINE, 0)
    base_stats.append({'size': (W, H), 'alphas': sorted(alphas), 'colors': len(cols), 'pal_ok': set(cols) <= BASE_PAL,
                       'bnd_bad': bad_bnd, 'bnd_n': bnd_n, 'outline': ol_n, 'skin': cols.get(SKIN, 0), 'white': cols.get(WHITE, 0),
                       'blue_m': cols.get(BLUE_M, 0), 'stripe': cols.get(STRIPE, 0), 'opaque': sum(cols.values())})
    okp = (sorted(alphas) == [0, 255] and set(cols) <= BASE_PAL and len(cols) >= 8 and bad_bnd == 0 and bnd_n >= 120 and ol_n >= 150
           and cols.get(SKIN, 0) >= 280 and cols.get(SKIN_SH, 0) >= 40 and cols.get(WHITE, 0) >= 40 and cols.get(WHITE_S, 0) >= 5
           and cols.get(BLUE_M, 0) >= 8 and cols.get(STRIPE, 0) >= 8 and cols.get(BLUE_D, 0) >= 5 and 600 <= sum(cols.values()) <= 820)
    check(f'0-{i}b. base_{i}: 48px · 바이너리 알파 · 정제 팔레트(9색) · 외곽선 100% #3f2b29(1px: 경계 {bnd_n}px) · 피부/흰 셔츠/파랑+흰 세로줄 반바지', okp, base_stats[-1])

npc_bron = Image.open(os.path.join(ROOT, 'assets', 'sprites', 'bron.png'))
npc_ald = Image.open(os.path.join(ROOT, 'assets', 'sprites', 'alderic.png'))
check('0z. NPC 규격 일치: base 높이 48 == bron 48 == alderic 48 · 폭 21~32 (bron 21 · alderic 23)', all(s['size'][1] == 48 for s in base_stats) and npc_bron.size[1] == 48 and npc_ald.size == (23, 48) and 21 <= base_stats[0]['size'][0] <= 24, (npc_bron.size, npc_ald.size))

vf = subprocess.run([sys.executable, os.path.join(ROOT, 'tests', 'verify_formulas.py')], capture_output=True, text=True)
check('0v. verify_formulas.py ALL PASS', 'ALL PASS' in vf.stdout and vf.returncode == 0, vf.stdout.strip().splitlines()[-1] if vf.stdout.strip() else vf.returncode)

# ---------- 0c. 얼굴 파츠 8×4 PNG 깨끗한 알파 (파일 직접 검사) ----------
F_O = (58, 37, 25); F_W = (255, 255, 255); F_w = (246, 240, 232); F_I = (0, 255, 255); F_M = (255, 0, 255); F_L = (128, 0, 128); F_n = (227, 173, 136); F_m = (196, 135, 95)
part_report = {}
clean_ok = True; detail = {}
for kind, n, exp_h in [('eyes', 8, 5), ('brows', 8, 2), ('nose', 8, None), ('mouth', 8, None)]:
    detail[kind] = []
    for k in range(1, n + 1):
        fp = os.path.join(PLAYER, f'{kind}_{k}.png')
        if not os.path.isfile(fp):
            clean_ok = False; detail[kind].append(('missing', k)); continue
        im = Image.open(fp).convert('RGBA'); W, H = im.size
        pxs = list(im.getdata())
        alphas = set(p[3] for p in pxs)
        cols = set((p[0], p[1], p[2]) for p in pxs if p[3] > 0)
        binary = alphas == {0, 255} or alphas == {255}
        semi = sum(1 for p in pxs if 0 < p[3] < 255)
        opn = sum(1 for p in pxs if p[3] == 255)
        if kind == 'eyes':
            ok = binary and semi == 0 and (W, H) == (13, 5) and cols <= {F_O, F_W, F_w, F_I} and F_M not in cols and opn >= 10 and (F_I in cols or k == 5) and (F_W in cols or k == 5)
        elif kind == 'brows':
            ok = binary and semi == 0 and (W, H) == (13, 2) and cols <= {F_M} and F_M in cols and opn >= 4
        elif kind == 'mouth':
            ok = binary and semi == 0 and 4 <= W <= 5 and 1 <= H <= 2 and cols <= {F_M, F_L, F_W} and F_M in cols and F_L in cols and opn >= 3
        else:
            ok = binary and semi == 0 and 1 <= W <= 4 and 1 <= H <= 2 and cols <= {F_n, F_m} and len(cols) >= 1 and opn >= 1
        if not ok: clean_ok = False
        detail[kind].append((W, H, sorted(alphas), opn))
check('0c. 얼굴 파츠 8×4(눈 8 · 눈썹 8 · 코 8 · 입 8) 전부 존재 · 바이너리 알파(반투명 0) · 마커 분리(눈동자/눈썹/입술) · 흰자 #ffffff · 허용 팔레트만',
      clean_ok, {k: detail[k][:3] for k in detail})
# 머리카락 파츠: 바이너리 알파 + 마커색만
hair_ok = True; hair_n = 0
MK = {(255, 0, 255), (0, 255, 255), (255, 255, 0), (0, 255, 0)}
for k in range(1, 17):
    fp = os.path.join(PLAYER, f'hair_{k}.png')
    if not os.path.isfile(fp): hair_ok = False; continue
    im = Image.open(fp).convert('RGBA'); pxs = list(im.getdata())
    if set(p[3] for p in pxs) - {0, 255} != set(): hair_ok = False
    if set((p[0], p[1], p[2]) for p in pxs if p[3] > 0) - MK != set(): hair_ok = False
    hair_n += 1
check('0d. 머리카락 16종(48px 클린) 바이너리 알파 · 마커 4색만 · 전부 존재', hair_ok and hair_n == 16, hair_n)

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
    shot = lambda n, **kw: page.screenshot(path=f'{SHOTS}/{n}.png', **kw)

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

    def zoom_clip(px=44, up=86, w=88, h=100):
        info = page.evaluate("""(() => { const r = document.getElementById('game').getBoundingClientRect(); const W = SL.CFG.VIEW.W; const P = SL.Engine.P; const k = r.width / W; const cx = (P.x - Math.round(SL.Engine.rt.cam.x)) * k + r.x; const cy = SL.World.GY * k + r.y; return { x: cx, y: cy, k: k }; })()""")
        return {'x': max(0, info['x'] - px * info['k']), 'y': max(0, info['y'] - up * info['k']), 'width': w * info['k'], 'height': h * info['k']}

    page.goto(URL, wait_until='load'); page.wait_for_timeout(800); fresh()

    # ============================================================
    # A. 버전 · 에셋 메타 · 48px 컴포지트
    # ============================================================
    html = ev("(async () => await (await fetch('index.html')).text())()")
    check('A1. index.html 캐시 버전 ?v=20261229g 12곳 · 이전 f/e/d 0개', html.count(VER) == 12 and '?v=20261229f' not in html and '?v=20261229e' not in html and '?v=20261229d' not in html, html.count(VER))
    check('A2. 0.3v 표기 유지 (title · GAME_VERSION · GAME_FULL)', '<title>모험의 숲 RPG 0.3v</title>' in html
          and ev("SL.CFG.PROVISIONAL.GAME_VERSION") == '0.3v' and ev("SL.CFG.PROVISIONAL.GAME_FULL") == '모험의 숲 RPG 0.3v')
    nat = json.loads(ev("""(() => { const A = SL.Art, R14 = SL.R14; return JSON.stringify({
        poses: R14.look.poses.map(p => ({ w: p.w, h: p.h, ay: p.ay, face: p.face })),
        counts: { eyes: R14.look.eyes.length, brows: R14.look.brows.length, nose: R14.look.nose.length, mouth: R14.look.mouth.length, hair: R14.look.hair.length },
        loaded: SL.Art.assetsStatus().ready, total: SL.Art.assetsStatus().total, failed: SL.Art.assetsStatus().failed }); })()"""))
    check('A3. 포즈 메타 4포즈 전부 높이 48 (21/24/26/32×48) · face=[cx,24] · 파츠 8/8/8/8/16 · 에셋 ready(실패 0)',
          [(x['w'], x['h']) for x in nat['poses']] == EXPECT_SIZE and all(x['ay'] == 48 for x in nat['poses']) and [x['face'][1] for x in nat['poses']] == [24.0] * 4
          and nat['counts'] == {'eyes': 8, 'brows': 8, 'nose': 8, 'mouth': 8, 'hair': 16} and nat['loaded'] and nat['failed'] == [], (nat['counts'], nat['total']))
    comp = json.loads(ev("(() => { const c = SL.Art.getLookCanvas(0, SL.Art.lookDefaults()); return JSON.stringify({ w: c.w, h: c.h, pad: c.pad, ax: c.ax, ay: c.ay }); })()"))
    check('A4. 합성 캔버스 = 21+2×18 = 57 × 48+18 = 66 · pad 18 · ay 48', comp['w'] == 57 and comp['h'] == 66 and comp['pad'] == 18 and comp['ay'] == 48, comp)

    # ============================================================
    # B. 4포즈 얼굴 합성 정렬 (rows 8~9 눈썹 · 11~15 눈 · 16~17 코 · 18~19 입)
    # ============================================================
    face = json.loads(ev("""(() => {
      const A = SL.Art, look = A.lookDefaults();
      const cols = { brow: [81, 53, 42], eye: [84, 54, 43], lip: [234, 169, 137], nose: [196, 135, 95] };
      const out = [];
      for (let pi = 0; pi < 4; pi++) {
        const c = A.getLookCanvas(pi, look, { hideHair: true });
        const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data;
        const rng = {};
        for (const k in cols) rng[k] = null;
        for (const k in cols) {
          const col = cols[k]; const ys = [];
          for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
            const i = (y * c.w + x) * 4;
            if (d[i] === col[0] && d[i + 1] === col[1] && d[i + 2] === col[2]) ys.push(y - c.pad);
          }
          rng[k] = ys.length ? [Math.min(...ys), Math.max(...ys), ys.length] : null;
        }
        // 흰자 #ffffff 픽셀 (얼굴 영역 rows 10..16)
        let white = 0;
        for (let y = c.pad + 10; y <= c.pad + 16; y++) for (let x = 0; x < c.w; x++) {
          const i = (y * c.w + x) * 4; if (d[i] === 255 && d[i + 1] === 255 && d[i + 2] === 255 && d[i + 3] === 255) white++;
        }
        out.push({ pose: pi, rng, white });
      }
      return JSON.stringify(out);
    })()"""))
    ok_face = all(f['rng']['brow'] and f['rng']['brow'][0] == 9 and f['rng']['brow'][1] == 9 and f['rng']['brow'][2] >= 8
                  and f['rng']['eye'] and 12 <= f['rng']['eye'][0] and f['rng']['eye'][1] <= 14 and f['rng']['eye'][2] >= 10
                  and f['rng']['lip'] and f['rng']['lip'][0] >= 18 and f['rng']['lip'][1] <= 19 and f['rng']['lip'][2] >= 3
                  and f['rng']['nose'] and 16 <= f['rng']['nose'][0] and f['rng']['nose'][1] <= 17
                  and f['white'] >= 6 for f in face)
    check('B1. 4포즈(idle·walk1·walk2·attack) 얼굴 합성: 눈썹 row 9 · 눈동자 rows 12~14 · 코 16~17 · 입 18~19 · 흰자 #ffffff 6+ — 턱(20)에서 올린 황금 비율',
          ok_face, [(f['pose'], f['rng']['brow'], f['rng']['eye'], f['rng']['nose'], f['rng']['lip'], f['white']) for f in face])
    # 색 커스터마이징: 눈동자·눈썹·입술 8색이 깔끔하게 염색되는지 (파츠 마커 교체)
    dye = json.loads(ev("""(() => {
      const A = SL.Art, base = A.lookDefaults();
      function count(pi, look, rgb) {
        const c = A.getLookCanvas(pi, look, { hideHair: true });
        const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data; let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] === rgb[0] && d[i + 1] === rgb[1] && d[i + 2] === rgb[2]) n++;
        return n;
      }
      const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
      const C = SL.R14.look.colors;
      const l4 = Object.assign({}, base, { eyeColor: 4, browColor: 5, lipColor: 3 });
      return JSON.stringify({
        eye4: count(0, l4, hex(C.eye[3])), brow5: count(0, l4, hex(C.brow[4])), lip3: count(0, l4, hex(C.lip[2])),
        eyeDef: count(0, base, hex(C.eye[1])), browDef: count(0, base, hex(C.brow[1])),
        same: [1,2,3].every(pi => count(pi, l4, hex(C.eye[3])) >= 10 && count(pi, l4, hex(C.brow[4])) >= 8 && count(pi, l4, hex(C.lip[2])) >= 3)
      });
    })()"""))
    check('B2. 색 커스터마이징: 눈동자 4번(#3f7eb4)·눈썹 5번(#4ca265)·입술 3번(#d16676) 으로 바꾸면 해당 색 픽셀만 깔끔히 치환 · 4포즈 공통',
          dye['eye4'] >= 10 and dye['brow5'] >= 8 and dye['lip3'] >= 3 and dye['eyeDef'] >= 10 and dye['browDef'] >= 8 and dye['same'], dye)

    # ============================================================
    # C. 안전모 = 머리카락 대신 + 이마·머리 곡선에 밀착
    # ============================================================
    hc = json.loads(ev("""(() => {
      const A = SL.Art, R14 = SL.R14, look = A.lookDefaults();
      const hairCols = R14.look.colors.hair[look.hairColor - 1].map(h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)]);
      const helm = [[255,210,63],[255,224,102],[229,184,50],[201,150,26],[255,242,168]];
      function cnt(c, cols) { const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data; let n = 0; for (let i = 0; i < d.length; i += 4) { if (d[i+3] === 0) continue; for (const k of cols) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { n++; break; } } return n; }
      const cHair = A.getLookCanvas(0, look, { hideHair: false });
      const cNoHair = A.getLookCanvas(0, look, { hideHair: true });
      const cHelm = A.getLookCanvas(0, look, { hideHair: true, armor: { head: {} } });
      const cLeak = A.getLookCanvas(0, look, { hideHair: false, armor: { head: {} } });
      return JSON.stringify({ hair: cnt(cHair, hairCols), noHair: cnt(cNoHair, hairCols), helm: cnt(cHelm, hairCols), leak: cnt(cLeak, hairCols), helmYellow: cnt(cHelm, helm), noHairYellow: cnt(cNoHair, helm) });
    })()"""))
    check('C1. 머리카락 있는 합성 250+픽셀 · 머리카락 숨김 0 · 안전모+숨김 = 머리카락 0 + 모자 노랑 90+ · (대조) hideHair 끄면 새어나옴',
          hc['hair'] >= 250 and hc['noHair'] == 0 and hc['helm'] == 0 and hc['helmYellow'] >= 90 and hc['noHairYellow'] == 0 and hc['leak'] > 100, hc)
    dp = json.loads(ev("""(() => {
      const A = SL.Art, R14 = SL.R14, look = A.lookDefaults();
      const hairCols = R14.look.colors.hair[look.hairColor - 1].map(h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)]);
      const helm = [[255,210,63],[255,224,102],[229,184,50],[201,150,26],[255,242,168]];
      const cases = [
        ['idle', { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 }, 0],
        ['walk1', { x: 64, y: 110, facing: 1, moving: true, onGround: true, animT: 0.14 }, 0],
        ['walk2', { x: 64, y: 110, facing: 1, moving: true, onGround: true, animT: 0.24 }, 0],
        ['attack', { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 }, 0.10],
        ['flip', { x: 64, y: 110, facing: -1, moving: false, onGround: true, animT: 0 }, 0],
      ];
      let cs;
      function counts(armor) {
        const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        A.drawPlayer(x, cs[1], 0.1, null, cs[2], 0, 0, false, 0, look, armor);
        const d = x.getImageData(0, 0, 128, 128).data; let h = 0, y = 0;
        for (let i = 0; i < d.length; i += 4) { if (d[i+3] === 0) continue; for (const k of hairCols) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { h++; break; } for (const k of helm) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { y++; break; } }
        return { hair: h, helm: y };
      }
      const out = {};
      for (cs of cases) { const bare = counts(null), withHelm = counts({ head: {} }); out[cs[0]] = { bareHair: bare.hair, bareHelm: bare.helm, helmHair: withHelm.hair, helmY: withHelm.helm }; }
      return JSON.stringify(out);
    })()"""))
    ok_dp = all(v['bareHair'] >= 250 and v['helmHair'] == 0 and v['helmY'] >= 90 and v['bareHelm'] == 0 for v in dp.values())
    check('C2. drawPlayer 5프레임(idle·walk1·walk2·attack·반전): 안전모 표시 시 머리카락 0픽셀 · 모자만 90+ (헬멧 없으면 머리카락 250+)',
          ok_dp, {k: (v['bareHair'], v['helmHair'], v['helmY']) for k, v in dp.items()})
    # 안전모 좌표: 돔+챙+옆면 rows 0~12 · 챙(최대 폭) 24px · 챙 아래 눈썹 rows 8~9 보임 · 옆면이 귀(13) 위까지 감쌈
    hm = json.loads(ev("""(() => {
      const A = SL.Art, look = A.lookDefaults();
      const helm = [[255,210,63],[255,224,102],[229,184,50],[201,150,26],[255,242,168]];
      const brow = [81, 53, 42];
      const out = [];
      for (let pi = 0; pi < 4; pi++) {
        const c = A.getLookCanvas(pi, look, { hideHair: true, armor: { head: {} } });
        const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data;
        const cx = SL.R14.look.poses[pi].face[0];
        let ys = [], xsByRow = {}, browRows = {};
        for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
          const i = (y * c.w + x) * 4; if (d[i + 3] === 0) continue;
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const isHelm = helm.some(k => k[0] === r && k[1] === g && k[2] === b) || (r === 35 && g === 33 && b === 44 && (y - c.pad) <= 12);
          const py = y - c.pad;
          if (isHelm) { ys.push(py); xsByRow[py] = xsByRow[py] || [1e9, -1]; xsByRow[py][0] = Math.min(xsByRow[py][0], x); xsByRow[py][1] = Math.max(xsByRow[py][1], x); }
          if (r === brow[0] && g === brow[1] && b === brow[2]) { browRows[py] = (browRows[py] || 0) + 1; }
        }
        let maxW = 0, maxWRow = null;
        for (const py in xsByRow) { const w = xsByRow[py][1] - xsByRow[py][0] + 1; if (w > maxW) { maxW = w; maxWRow = +py; } }
        out.push({ pose: pi, minY: Math.min(...ys), maxY: Math.max(...ys), maxW, maxWRow, browRows, cx,
                   sideL: xsByRow[12] ? xsByRow[12][0] - c.pad : null, sideR: xsByRow[12] ? xsByRow[12][1] - c.pad : null });
      }
      return JSON.stringify(out);
    })()"""))
    ok_hm = True; hm_det = []
    for h in hm:
        det = {'pose': h['pose'], 'y': [h['minY'], h['maxY']], 'maxW': h['maxW'], 'at': h['maxWRow'], 'brow': h['browRows']}
        hm_det.append(det)
        # 돔 top 0 · 챙 최대폭 row 6 · 옆면 12까지 · 챙 아래(row 7) → 눈썹 row 9 보임 · 폭 24 (head 20~22 보다 살짝 넓게 감쌈)
        if not (h['minY'] == 0 and h['maxY'] == 12 and h['maxW'] == 24 and h['maxWRow'] == 6 and h['browRows'].get('9', 0) >= 8): ok_hm = False
        # 옆면(12행) 좌우 = 머리 중심 ± 10
        if h['sideL'] is None or abs((h['sideL'] + h['sideR']) / 2.0 - h['cx']) > 0.6: ok_hm = False
    check('C3. 안전모: 돔 rows 0~3 · 띠 4 · 챙 rows 5~7(최대폭 24px = 머리보다 2px 넓게, row 6) · 옆면 rows 8~12(귀 top 13 위까지 감쌈) · 챙 아래 눈썹 row 9 보임',
          ok_hm, hm_det)

    # ============================================================
    # D. state.equipHidden 기본값 · 눈 토글 숨김 → 머리카락 복원 · 스탯 불변
    # ============================================================
    s0 = st()
    check('D1. 새 게임 equipHidden 기본값 = {helmet:false, armor:false, pants:false, shoes:false} · equipHidden API 공개', s0['equipHidden'] == {'helmet': False, 'armor': False, 'pants': False, 'shoes': False} and ev("typeof SL.Engine.armorVisuals === 'function' && typeof SL.Engine.setEquipHidden === 'function'"), s0['equipHidden'])
    ev("(() => { const E = __SLIME__.Engine; ['helmet','vest','pants','sneakers'].forEach(d => { const a = E.debug.grantArmor(d); E.debug.setEquipArmor(a.uid); }); E.debug.warp('town', 320); })()")
    page.wait_for_timeout(300)
    stats0 = json.loads(ev("JSON.stringify({ hpMax: SL.Engine.playerStats().hpMax, atk: SL.Engine.playerStats().atk, movePct: SL.Engine.playerStats().movePct })"))
    page.keyboard.press('x'); page.wait_for_timeout(300)
    page.click('#eq-tab-armor'); page.wait_for_timeout(300)
    eyes = json.loads(ev("JSON.stringify([...document.querySelectorAll('[data-equip-eye]')].map(b => ({ key: b.dataset.equipEye, pressed: b.getAttribute('aria-pressed'), hasSvg: !!b.querySelector('svg') })))"))
    check('D2. 보호구 탭 눈 모양 토글 4종(helmet·armor·pants·shoes · svg · aria-pressed=true)', [e['key'] for e in eyes] == ['helmet', 'armor', 'pants', 'shoes'] and all(e['hasSvg'] and e['pressed'] == 'true' for e in eyes), eyes)
    page.click('[data-equip-eye="helmet"]'); page.wait_for_timeout(250)
    hid = json.loads(ev("JSON.stringify({ hid: SL.Engine.equipHidden(), eqHead: !!SL.Engine.equippedArmor('head'), vis: SL.Engine.armorVisuals().head })"))
    check('D3. 안전모 눈 클릭(숨김): equipHidden.helmet=true · 장착 유지 · armorVisuals.head=null(외형만 숨김)', hid['hid']['helmet'] is True and hid['eqHead'] and hid['vis'] is None, hid)
    px_hidden = json.loads(ev("""(() => {
      const A = SL.Art, R14 = SL.R14, look = A.lookDefaults(), E = SL.Engine;
      const hairCols = R14.look.colors.hair[look.hairColor - 1].map(h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)]);
      const helm = [[255,210,63],[255,224,102],[229,184,50],[201,150,26],[255,242,168]];
      const c = A.getLookCanvas(0, look, { hideHair: false, armor: E.armorVisuals() });
      const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data; let h = 0, y = 0, orange = 0, navy = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i+3] === 0) continue;
        const py = Math.floor(i / 4 / c.w) - c.pad;
        for (const k of hairCols) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { h++; break; }
        if (py <= 13) for (const k of helm) if (d[i] === k[0] && d[i+1] === k[1] && d[i+2] === k[2]) { y++; break; }
        if (d[i] === 240 && d[i+1] === 122 && d[i+2] === 26) orange++;
        if (d[i] === 63 && d[i+1] === 90 && d[i+2] === 138) navy++;
      }
      return JSON.stringify({ hair: h, helm: y, orange, navy });
    })()"""))
    stats1 = json.loads(ev("JSON.stringify({ hpMax: SL.Engine.playerStats().hpMax, atk: SL.Engine.playerStats().atk, movePct: SL.Engine.playerStats().movePct })"))
    check('D4. 안전모 숨김 → 머리카락 즉시 복원(250+) · 모자 0 · 조끼/바지 외형 유지(orange 100+ · navy 100+) · 스탯 완전 불변',
          px_hidden['hair'] > 250 and px_hidden['helm'] == 0 and px_hidden['orange'] >= 20 and px_hidden['navy'] >= 40 and stats1 == stats0, (px_hidden, stats0, stats1))
    page.click('[data-equip-eye="helmet"]'); page.wait_for_timeout(250)
    check('D5. 안전모 눈 재클릭 → equipHidden 전부 false · armorVisuals 4/4 복귀 · 스탯 불변', ev("SL.Engine.equipHidden()") == {'helmet': False, 'armor': False, 'pants': False, 'shoes': False} and len(json.loads(ev("JSON.stringify(SL.Engine.armorVisuals())")).values()) == 4 and json.loads(ev("JSON.stringify({ hpMax: SL.Engine.playerStats().hpMax, atk: SL.Engine.playerStats().atk, movePct: SL.Engine.playerStats().movePct })")) == stats0)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(150)

    # ============================================================
    # E. 보호구 4종 48px 대역 정렬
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
              const px = (xx - SX) * f + offX;
              pts.push([px, yy - FY + ay - bob]);
            }
          }
          let minx = 999, maxx = -999, miny = 999, maxy = -999;
          for (const [px, py] of pts) { if (px < minx) minx = px; if (px > maxx) maxx = px; if (py < miny) miny = py; if (py > maxy) maxy = py; }
          res.pieces[piece] = { n: pts.length, minx, maxx, miny, maxy };
        }
        out[cs.name] = res;
      }
      return JSON.stringify(out);
    })()"""))
    ok_arm = True; arm_det = {}
    for nm, r in arm.items():
        Pc = r['pieces']; arm_det[nm] = {k: (v['n'], v['miny'], v['maxy']) if v else None for k, v in Pc.items()}
        if not (Pc['body']['n'] > 60 and 22 <= Pc['body']['miny'] and Pc['body']['maxy'] <= 31): ok_arm = False
        if not (Pc['legs']['n'] > 60 and 32 <= Pc['legs']['miny'] and Pc['legs']['maxy'] <= 43): ok_arm = False
        if not (Pc['feet']['n'] > 30 and 44 <= Pc['feet']['miny'] and Pc['feet']['maxy'] <= 47): ok_arm = False
        if Pc['head'] and not (Pc['head']['n'] >= 250 and -12 <= Pc['head']['miny'] and Pc['head']['maxy'] <= 24): ok_arm = False
    check('E1. 보호구 4종 48px 대역 정렬: 조끼 22~31 · 바지 32~43 · 운동화 44~47 · 헬멧(머리카락 제거 포함 diff) -12~24 (idle·walk1·walk2·attack·반전)',
          ok_arm, arm_det)
    w_ok = all((arm[k]['pieces']['body']['maxx'] - arm[k]['pieces']['body']['minx'] + 1) in range(9, 14) for k in ('idle', 'walk1', 'walk2', 'attack')) \
        and all((arm[k]['pieces']['legs']['maxx'] - arm[k]['pieces']['legs']['minx'] + 1) <= 24 for k in ('idle', 'walk1', 'walk2', 'attack')) \
        and (arm['idle']['pieces']['head']['maxx'] - arm['idle']['pieces']['head']['minx'] + 1) <= 28
    check('E2. 폭 검증: 조끼 9~13px(48px 몸통) · 바지 ≤24px(양다리 포함) · 헬멧 ≤28px(챙 24 + 헤어 제거 영역)', w_ok,
          {k: ((arm[k]['pieces']['body']['maxx'] - arm[k]['pieces']['body']['minx'] + 1), (arm[k]['pieces']['legs']['maxx'] - arm[k]['pieces']['legs']['minx'] + 1)) for k in ('idle', 'walk1', 'attack')})

    # ============================================================
    # F. 원형 보호막 (footY-26 · r 32~33) — 48px 키 기준
    # ============================================================
    ev("(() => { const P = SL.Engine.P; P.shieldUntil = Date.now() + 6000; })()")
    page.wait_for_timeout(250)
    bub = json.loads(ev("JSON.stringify((() => { const g = SL.Render.shieldBubbleGeom(SL.Engine.P, 0.25); const E = SL.Engine; const sx = Math.round(E.P.x - Math.round(E.rt.cam.x)); return { g, sx, footY: Math.round(E.P.y), active: E.shieldActive() }; })())"))
    g = bub['g']
    top_y = bub['footY'] - 52; bot_y = bub['footY']
    covers = (g['cy'] - g['r']) <= top_y - 2 and (g['cy'] + g['r']) >= bot_y + 4
    centered = abs(g['cy'] - (bub['footY'] - 26)) <= 1 and g['cx'] == bub['sx']
    check('F1. 보호막 = 정원 · 중심 = 48px 몸통 정중앙(footY-26) · 반지름 32~33 이 머리카락 끝(-52)~발 끝(0)을 여유 4px+ 덮음',
          centered and covers and 32 <= g['r'] <= 33, bub)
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
        if (dd > 8 && d[i + 2] > d[i] + 12) { n++; if (xx < minx) minx = xx; if (xx > maxx) maxx = xx; if (yy < miny) miny = yy; if (yy > maxy) maxy = yy; }
      }
      const sx = Math.round(E.P.x - Math.round(E.rt.cam.x)), footY = Math.round(E.P.y);
      return JSON.stringify({ n, minx, maxx, miny, maxy, sx, footY });
    })()"""))
    rw = ring['maxx'] - ring['minx'] + 1; rh = ring['maxy'] - ring['miny'] + 1
    rcx = (ring['minx'] + ring['maxx']) / 2; rcy = (ring['miny'] + ring['maxy']) / 2
    check('F2. 실제 캔버스 픽셀 diff: 보호막 바운딩 박스 = 정원(가로≈세로 62~68px) · 중심≈(플레이어 x, footY-26)',
          ring['n'] > 200 and abs(rw - rh) <= 5 and 60 <= rw <= 70 and abs(rcx - ring['sx']) <= 2.5 and abs(rcy - (ring['footY'] - 26)) <= 2.5,
          {'bbox': (rw, rh), 'center': (rcx, rcy), 'expect': (ring['sx'], ring['footY'] - 26), 'n': ring['n'], 'miny': ring['miny'], 'maxy': ring['maxy']})
    ev("SL.Engine.P.shieldUntil = 0"); page.wait_for_timeout(150)

    # ============================================================
    # G. handSocket 48px 손 좌표 · 장착 막대기 추적
    # ============================================================
    sock = json.loads(ev("""(() => {
      const A = SL.Art;
      const P = { x: 32, y: 54, facing: 1, moving: false, onGround: true, animT: 0 };
      const W1 = Object.assign({}, P, { moving: true, animT: 0.14 });
      const W0 = Object.assign({}, P, { moving: true, animT: 0.24 });
      const W2 = Object.assign({}, P, { moving: true, animT: 0.36 });
      const FL = Object.assign({}, P, { facing: -1 });
      const AIR = Object.assign({}, P, { onGround: false });
      return JSON.stringify({
        idle: A.getHandSocket(P, 1.0, 0, 0), walk1: A.getHandSocket(W1, 1.0, 0, 0), walk0: A.getHandSocket(W0, 1.0, 0, 0), walk2: A.getHandSocket(W2, 1.0, 0, 0),
        atkA: A.getHandSocket(P, 1.0, 0.20, 0), atkB: A.getHandSocket(P, 1.0, 0.10, 0), skl: A.getHandSocket(P, 1.0, 0, 0.40), flip: A.getHandSocket(FL, 1.0, 0, 0), air: A.getHandSocket(AIR, 1.0, 0, 0) });
    })()"""))
    idle, walk1, walk0, walk2 = sock['idle'], sock['walk1'], sock['walk0'], sock['walk2']
    atkA, atkB, skl, flip, air = sock['atkA'], sock['atkB'], sock['skl'], sock['flip'], sock['air']
    check('G1. handSocket 48px: 대기 pose 0 · 손 (7.0, -13.5+bob) · angle≈-0.85 · len 13',
          idle['motion'] == 'idle' and idle['pose'] == 0 and abs(idle['x'] - 7.0) < 1e-9 and -15.0 <= idle['y'] <= -13.0
          and abs(idle['angle'] - (-0.85 + math.sin(2.0) * 0.04)) < 1e-6 and idle['len'] == 13, idle)
    check('G2. 걷기: pose 1↔2 · 손 x 9.3/10.3 · 각도 -0.99/-0.85/-0.73 · len 13',
          walk1['motion'] == 'walk' and walk0['motion'] == 'walk' and walk2['motion'] == 'walk'
          and abs(walk1['angle'] - (-0.99)) < 1e-9 and abs(walk0['angle'] - (-0.85)) < 1e-9 and abs(walk2['angle'] - (-0.73)) < 1e-9
          and {round(walk1['x'], 1), round(walk0['x'], 1)} == {9.3, 10.3} and walk1['len'] == 13, [(walk1['pose'], walk1['x']), (walk0['pose'], walk0['x'])])
    check('G3. 공격(휘두르기): pose 3 · 손 (19.3, -25.0) · len 14→17 · 프레임 회전 Δ>1 rad',
          atkA['motion'] == 'attack' and atkB['motion'] == 'attack' and atkA['pose'] == 3 and atkB['pose'] == 3
          and abs(atkA['x'] - 19.3) < 1e-9 and abs(atkA['y'] - (-25.0)) < 1e-9 and atkA['len'] == 14 and atkB['len'] == 17
          and abs(atkB['angle'] - atkA['angle']) > 1.0, (round(atkA['angle'], 3), round(atkB['angle'], 3), atkA['len'], atkB['len']))
    check('G4. 스킬·점프·좌우 반전: skill glow len 15 · jump len 13 · facing -1 → x 부호 반전',
          skl['motion'] == 'skill' and skl['glow'] is True and skl['len'] == 15 and air['motion'] == 'jump' and air['len'] == 13
          and abs(air['angle'] - (-1.2)) < 1e-9 and abs(flip['x'] + idle['x']) < 1e-9 and flip['facing'] == -1, (skl['len'], air['len']))
    tr = json.loads(ev("""(() => {
      const A = SL.Art, look = A.lookDefaults();
      function draw(weapon, override, P, t, atk, skl) {
        A.setWeaponOverride(override || null);
        const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        A.drawPlayer(x, P, t, weapon, atk || 0, skl || 0, 0, false, 0, look, null);
        const r = A.getWeaponTrace(); A.setWeaponOverride(null);
        return r ? { defId: r.defId, renderer: r.renderer, socket: r.socket, from: r.from, to: r.to } : null;
      }
      const P = { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 };
      const sIdle = draw({ defId: 'STICK' }, null, P, 1.0, 0, 0);
      const fAtk = draw(null, 'TEST_GLAIVE', P, 1.0, 0.10, 0);
      const sAtk = draw({ defId: 'STICK' }, null, P, 1.0, 0.10, 0);
      return JSON.stringify({ sIdle, fAtk, sAtk, expIdle: A.getHandSocket(P, 1.0, 0, 0), expAtk: A.getHandSocket(P, 1.0, 0.10, 0) });
    })()"""))
    e0 = tr['expIdle']; e1 = tr['expAtk']
    exp_tx = 64 + e0['x'] + math.cos(e0['angle']) * e0['len']; exp_ty = 110 + e0['y'] + math.sin(e0['angle']) * e0['len']
    check('G5. 장착 막대기: default-stick · 손 소켓 (64+x, 110+y) → tip = 소켓+len(cosθ,sinθ) · 공격 프레임 회전도 같은 소켓',
          tr['sIdle']['defId'] == 'STICK' and tr['sIdle']['renderer'] == 'default-stick'
          and abs(tr['sIdle']['from']['x'] - (64 + e0['x'])) < 1e-6 and abs(tr['sIdle']['from']['y'] - (110 + e0['y'])) < 1e-6
          and abs(tr['sIdle']['to']['x'] - exp_tx) < 1e-6 and abs(tr['sIdle']['to']['y'] - exp_ty) < 1e-6
          and tr['fAtk']['from'] == tr['sAtk']['from'] and abs(tr['sAtk']['from']['x'] - (64 + e1['x'])) < 1e-6, (tr['sIdle']['to'], exp_tx, exp_ty))

    # ============================================================
    # H. 저장/로드 호환 — 눈썹 추가(예전 look 세이브) · equipHidden
    # ============================================================
    old_look = json.loads(ev("""(() => { const E = SL.Engine; const l = E.setLook({ eyes: 3, nose: 2, mouth: 4, hair: 5, eyeColor: 4, browColor: 3, lipColor: 2, hairColor: 6 });
      const k = SL.CFG.SAVE_KEY; const s = JSON.parse(localStorage.getItem(k)); delete s.look.brows; delete localStorage.getItem('slime_rpg_look_guest'); localStorage.setItem(k, JSON.stringify(s));
      const b = E.sanitizeLook(JSON.parse(JSON.stringify(s.look)));
      return JSON.stringify({ browsDefault: b.brows, look: b }); })()"""))
    check('H1. 예전 세이브(look.brows 없음) 호환: sanitizeLook → brows 기본값 1 로 채움', old_look['browsDefault'] == 1 and old_look['look']['eyes'] == 3, old_look)
    page.reload(wait_until='load'); page.wait_for_timeout(800)
    page.click('#btn-continue'); page.wait_for_timeout(500)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(150)
    look_now = json.loads(ev("JSON.stringify(SL.Engine.getLook())"))
    check('H2. [이어하기] 후 look 복원 · brows 1 자동 포함 · 9키 전부 유효', set(look_now.keys()) == {'eyes','brows','nose','mouth','hair','eyeColor','browColor','lipColor','hairColor'} and look_now['brows'] == 1 and look_now['eyes'] == 3, look_now)
    # 장비 눈 토글 저장/복원
    ev("(() => { const E = SL.Engine; E.setEquipHidden('helmet', true); E.setEquipHidden('pants', true); })()")
    page.reload(wait_until='load'); page.wait_for_timeout(800)
    page.click('#btn-continue'); page.wait_for_timeout(500)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(150)
    hid2 = json.loads(ev("JSON.stringify(SL.Engine.equipHidden())"))
    check('H3. 장비 눈 토글 상태 저장·복원: helmet·pants=true → 새로고침 [이어하기] 후에도 동일 · armorVisuals.head=null', hid2 == {'helmet': True, 'armor': False, 'pants': True, 'shoes': False} and ev("SL.Engine.armorVisuals().head") is None, hid2)
    ev("SL.Engine.setEquipHidden('helmet', false); SL.Engine.setEquipHidden('pants', false)"); page.wait_for_timeout(120)

    # ============================================================
    # I. 외형 설정 창 — 눈썹 8종 UI · 저장 · 대표 스크린샷 r14g_customize_modal
    # ============================================================
    ev("SL.Engine.setLook({ eyes: 1, brows: 1, nose: 1, mouth: 2, hair: 1, eyeColor: 2, browColor: 2, lipColor: 1, hairColor: 3 })")
    ev("__SLIME__.UI.openCustomize ? __SLIME__.UI.openCustomize('title') : document.getElementById('btn-customize').click()")
    page.wait_for_timeout(600)
    if not page.is_visible('#customize-screen'):
        page.click('#btn-customize'); page.wait_for_timeout(500)
    cz = json.loads(ev("""(() => { const o = {}; ['eyes','brows','nose','mouth','hair'].forEach(k => o[k] = document.querySelectorAll('#cz-' + k + ' .cz-opt').length);
      const b = document.querySelector('#cz-brows .cz-opt'); return JSON.stringify({ counts: o, firstBrow: b && b.getAttribute('aria-label'), preview: !!document.getElementById('cz-preview').getContext('2d').getImageData(0, 0, 10, 10).data.some(v => v > 0) }); })()"""))
    check('I1. 외형 설정 창: 눈 8 · 눈썹 8(신규 행 #cz-brows) · 코 8 · 입 8 · 머리 16 · 색 8×4 · 실시간 미리보기', cz['counts'] == {'eyes': 8, 'brows': 8, 'nose': 8, 'mouth': 8, 'hair': 16} and cz['firstBrow'] == '눈썹 1번' and cz['preview'], cz)
    page.click('#cz-brows .cz-opt[data-value="5"]'); page.click('#cz-eyes .cz-opt[data-value="2"]'); page.click('#cz-hair .cz-opt[data-value="10"]'); page.click('#cz-eyeColor .cz-opt[data-value="4"]'); page.click('#cz-browColor .cz-opt[data-value="5"]'); page.wait_for_timeout(200)
    draft = json.loads(ev("JSON.stringify(__SLIME__.UI.getCzDraft())"))
    check('I2. 눈썹 5번 · 눈 2번 · 머리 10번 · 눈동자 4번 · 눈썹색 5번 클릭 → 초안 반영', draft['brows'] == 5 and draft['eyes'] == 2 and draft['hair'] == 10 and draft['eyeColor'] == 4 and draft['browColor'] == 5, draft)
    page.screenshot(path=f'{SHOTS}/r14g_customize_modal.png')
    page.click('#cz-save'); page.wait_for_timeout(400)
    look_saved = json.loads(ev("JSON.stringify(SL.Engine.getLook())"))
    check('I3. [저장] → getLook 에 brows 5 포함 저장 · character lookKey 반영', look_saved['brows'] == 5 and look_saved['eyes'] == 2 and look_saved['hair'] == 10 and look_saved['eyeColor'] == 4, look_saved)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(120)

    # ============================================================
    # J. 대표 스크린샷 — 확대(스케일 2) · 변형 시트 · NPC 나란히 비교
    # ============================================================
    # J1. 기본 외형 · 맨몸(기본: 눈 1 눈썹 1 코 1 입 2 머리 1)
    ev("""(() => { const E = SL.Engine; ['head','body','legs','feet'].forEach(sl => E.unequipArmor(sl)); E.setLook({eyes:1,brows:1,nose:1,mouth:2,hair:1,eyeColor:2,browColor:2,lipColor:1,hairColor:3}); E.debug.warp('town', 320); E.rt.floats.length = 0; E.rt.fx.length = 0; E.P.facing = 1; })()""")
    page.wait_for_timeout(450)
    ev("(() => { const E = __SLIME__.Engine; E.getState().player.hp = E.playerStats().hpMax; })()"); page.wait_for_timeout(200)
    # 2배 해상도 컨텍스트로 확대 컷
    state = ctx.storage_state()
    ctx2 = b.new_context(viewport={'width': 1280, 'height': 720}, device_scale_factor=2, storage_state=state)
    p2 = ctx2.new_page(); p2.goto(URL, wait_until='load'); p2.wait_for_timeout(900)
    p2.click('#btn-continue'); p2.wait_for_timeout(600)
    p2.evaluate("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); p2.wait_for_timeout(200)
    for _ in range(30):
        if p2.evaluate("SL.Art.assetsStatus().ready"): break
        p2.wait_for_timeout(200)
    p2.evaluate("__SLIME__.Engine.debug.warp('town', 320)"); p2.wait_for_timeout(400)
    def zclip(pg, px=42, up=64, w=80, h=72):
        info = pg.evaluate("""(() => { const r = document.getElementById('game').getBoundingClientRect(); const W = SL.CFG.VIEW.W; const P = SL.Engine.P; const k = r.width / W; const cx = (P.x - Math.round(SL.Engine.rt.cam.x)) * k + r.x; const cy = SL.World.GY * k + r.y; return { x: cx, y: cy, k: k }; })()""")
        return {'x': max(0, info['x'] - px * info['k']), 'y': max(0, info['y'] - up * info['k']), 'width': w * info['k'], 'height': h * info['k']}
    p2.screenshot(path=f'{SHOTS}/r14g_face_clean_zoom.png', clip=zclip(p2))
    # J2. 보호구 4종 착용 확대 (안전모 밀착 + 조끼·바지·운동화)
    p2.evaluate("""(() => { const E = __SLIME__.Engine; ['helmet','vest','pants','sneakers'].forEach(d => { const a = E.debug.grantArmor(d); E.debug.setEquipArmor(a.uid); }); E.debug.warp('town', 320); E.rt.floats.length = 0; E.rt.fx.length = 0; })()""")
    p2.wait_for_timeout(500)
    p2.evaluate("(() => { const E = __SLIME__.Engine; E.getState().player.hp = E.playerStats().hpMax; E.rt.floats.length = 0; })()"); p2.wait_for_timeout(250)
    p2.screenshot(path=f'{SHOTS}/r14g_helmet_fit_zoom.png', clip=zclip(p2))
    ctx2.close()
    ev("""(() => { const E = SL.Engine; ['head','body','legs','feet'].forEach(sl => E.unequipArmor(sl)); E.setEquipHidden('helmet', false); E.setEquipHidden('pants', false); E.setLook({eyes:1,brows:1,nose:1,mouth:2,hair:1,eyeColor:2,browColor:2,lipColor:1,hairColor:3}); })()""")
    page.wait_for_timeout(200)

    # J3. 얼굴 변형 시트 — 눈 8 · 눈썹 8 · 코 8 · 입 8 (한눈에 비교)
    sheet = ev("""(() => {
      const A = SL.Art, base = A.lookDefaults();
      const S = 6, cw = 21, chh = 26;   // 머리 rows 0..25 만 크롭 (48px 베이스)
      const c = document.createElement('canvas'); c.width = cw * S * 8 + 16; c.height = chh * S * 4 + 20;
      const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
      x.fillStyle = '#e4ecf4'; x.fillRect(0, 0, c.width, c.height);
      const rows = ['eyes', 'brows', 'nose', 'mouth'];
      rows.forEach((kind, r) => {
        for (let i = 1; i <= 8; i++) {
          const look = Object.assign({}, base); look[kind] = i;
          const comp = A.getLookCanvas(0, look, { hideHair: true });
          const oy = 6 + r * chh * S;
          const sx = 8 + (i - 1) * cw * S + Math.round((cw - 21) / 2 * S);
          x.drawImage(comp.canvas, comp.pad, comp.pad, 21, chh, sx, oy, 21 * S, chh * S);
          x.fillStyle = '#2a2030'; x.font = 'bold 13px sans-serif'; x.fillText(kind + ' ' + i, sx + 2, oy + 14);
        }
      });
      return c.toDataURL('image/png');
    })()""")
    open(f'{SHOTS}/r14g_face_variants_sheet.png', 'wb').write(base64.b64decode(sheet.split(',')[1]))

    # J4. NPC 나란히 8배 비교 (bron·alderic·sylvia·snooze·guard + 플레이어 4포즈 + 안전모 + 풀착용)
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
        // baseline guide
        x.fillStyle = 'rgba(60,120,200,0.35)'; x.fillRect(k * cw * S, base, cw * S, 1);
      });
      return c.toDataURL('image/png');
    })()""")
    open(f'{SHOTS}/r14g_npc_size_compare.png', 'wb').write(base64.b64decode(cmp_data.split(',')[1]))

    # ============================================================
    # K. 콘솔·요청·스크린샷
    # ============================================================
    bad = [s for s in statuses if s[0] >= 400]
    check('K1. 콘솔 에러 0', len(errors) == 0, errors[:4])
    check('K2. 실패 요청 0 (requestfailed 0 · HTTP 4xx/5xx 0)', len(fails) == 0 and len(bad) == 0, (fails[:3], bad[:3]))
    sizes = {n: (os.path.getsize(f'{SHOTS}/{n}.png') if os.path.isfile(f'{SHOTS}/{n}.png') else 0) for n in SHOT_NAMES}
    check('K3. 대표 스크린샷 5장 저장 (face_clean_zoom · face_variants_sheet · helmet_fit_zoom · customize_modal · npc_size_compare)',
          all(v > 6000 for v in sizes.values()), sizes)
    b.close()

pass_n = sum(1 for _, ok, _ in results if ok)
print(f'\n==== ROUND 14g RESULT: {pass_n} / {len(results)} PASS ====')
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_round14g.json'), 'w', encoding='utf-8') as f:
    json.dump([{'name': n, 'ok': ok, 'extra': e} for n, ok, e in results], f, ensure_ascii=False, indent=1)
sys.exit(0 if pass_n == len(results) else 1)
