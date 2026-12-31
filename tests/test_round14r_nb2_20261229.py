#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2026-12-29 라운드 14r (?v=20261229r) 검증
「제미나이 Nano Banana 2 6인 8비트 시트 → 정픽셀 PNG(43×57) 적용」 + 메인 퀘스트 보상 조정(#34475)

 A. 정적 검사: ?v=20261229r 10곳 · NB2 PNG 10장(6인 + 보호구 4) · tools/build_nb2_sprites.py ·
    art.js NB2 모듈/drawPlayer/drawNpc/drawSnoozeZzz/보호구 오버레이/발끝 오프셋/좌우 반전 · render.js 이름표·보호막·힌트 ·
    engine.js 히트박스 · ui.js NB2 초상화 · config.js 퀘스트 보상(m6 2개 · m7 3개) · README 14r
 B. PNG 픽셀 검사(PIL): 6인 43×57 · 알파 0/255 · 발밑 기준선 56 · 공용 팔레트 32색 · 배경/초록 halo 0 · UI·워터마크 잔재 0 ·
    보호구 4종 PNG(외곽선 #3b2a1e · 부위별 행 범위 · player 위에만) · 추출 스크립트 재실행 동일성
 C. 로컬 실행(Playwright): NB2 10장 200 OK · drawPlayer 민몸 == player.png 픽셀 동일 · 좌우 반전(AX 축) · 걷기 보빙/발끝 오프셋 ·
    점프 · 보호구 4종 오버레이 == PNG 합성 · equipHidden 눈 토글(숨김 시 민몸과 픽셀 동일) · drawNpc 5인 == PNG ·
    스누즈 잠 Zzz · 640px 마을 합성(6명 전부 픽셀 일치) · 대화 초상화 NB2 크롭 ×2 == 캔버스 픽셀 · image-rendering pixelated
 D. 메인 퀘스트 보상(#34475): CFG 값·라벨 · 퀘스트 창 문구 · 교환(m6) 1+2=3개 · 대장간 대사 · 강화(m7) 3-1+3=5개 · 이전 퀘스트 보수 문구
 E. 콘솔·페이지 에러 0 · 실패 요청 0 · 스크린샷 4장
"""
import functools, http.server, os, socketserver, threading, json, sys, io, base64, hashlib, subprocess, shutil
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
VER = '?v=20270101b'
NB2_DIR = os.path.join(ROOT, 'assets', 'sprites', 'nb2')
SRC_SHEET = os.path.join(os.path.dirname(os.path.dirname(ROOT)), 'browser', 'nano_banana_2_6chars_8bit-2026-12-29-194827.png')
KEYS = ['player', 'marcus', 'bron', 'alderic', 'sylvia', 'snooze']
ARMOR = ['head', 'body', 'legs', 'feet']
W, H, AX, FOOT_ROW = 43, 57, 19, 56
results = []


def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))


def load_cells(path):
    a = np.array(Image.open(path).convert('RGBA'))
    out = []
    for y in range(a.shape[0]):
        for x in range(a.shape[1]):
            if a[y, x, 3] < 128: out.append('.')
            else: out.append('#%02x%02x%02x' % tuple(a[y, x, :3]))
    return out, a


def composite_layers(base_cells, layers):
    out = list(base_cells)
    for lay in layers:
        out = [b if l == '.' else l for b, l in zip(out, lay)]
    return out


def mirror_cells(c):
    out = []
    for r in range(H):
        for col in range(W):
            sc = 2 * AX - col
            out.append(c[r * W + sc] if 0 <= sc < W else '.')
    return out


def shift_cells(c, dx, dy):
    out = []
    for r in range(H):
        for col in range(W):
            sr, sc = r - dy, col - dx
            out.append(c[sr * W + sc] if 0 <= sr < H and 0 <= sc < W else '.')
    return out


def diff_rows(a, b):
    idx = [i for i in range(len(a)) if a[i] != b[i]]
    rows = sorted(set(i // W for i in idx))
    return len(idx), (rows[0], rows[-1]) if rows else None


# ============================================================
# 0. 정적 파일 검사
# ============================================================
index_html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
js_src = {f: open(os.path.join(ROOT, 'js', f), encoding='utf-8').read() for f in sorted(os.listdir(os.path.join(ROOT, 'js'))) if f.endswith('.js')}
art = js_src['art.js']; rnd = js_src['render.js']; eng = js_src['engine.js']; ui = js_src['ui.js']; cfg = js_src['config.js']; world = js_src['world.js']
readme = open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read()
tool_src = open(os.path.join(ROOT, 'tools', 'build_nb2_sprites.py'), encoding='utf-8').read() if os.path.isfile(os.path.join(ROOT, 'tools', 'build_nb2_sprites.py')) else ''

check('A1. index.html 캐시 쿼리 ?v=20270101b 10곳 · 이전 s/r/q/p 0곳 · 타이틀 0.2v · 대화 초상화 캔버스 56×80',
      index_html.count(VER) == 10 and '?v=20261229s' not in index_html and '?v=20261229r' not in index_html and '?v=20261229q' not in index_html and '?v=20261229p' not in index_html
      and '<title>모험의 숲 RPG 0.2v</title>' in index_html and '<canvas id="dialogue-portrait" width="56" height="80"></canvas>' in index_html,
      index_html.count(VER))
nb2_files = sorted(os.listdir(NB2_DIR)) if os.path.isdir(NB2_DIR) else []
check('A2. assets/sprites/nb2 — 6인 + 보호구 오버레이 4장 총 10장 PNG · tools/build_nb2_sprites.py (피치 2.95px 측정·샘플링 · halo 제거 · k-means)',
      nb2_files == sorted([k + '.png' for k in KEYS] + ['armor_' + s + '.png' for s in ARMOR])
      and 'PITCH = 2.95' in tool_src and 'BG_THRESH' in tool_src and 'remove_halo' in tool_src and 'kmeans' in tool_src
      and 'W, H, AX = 43, 57, 19' in tool_src and 'FOOT_ROW = H - 1' in tool_src,
      nb2_files)
check('A3. art.js — NB2 모듈(43×57 · AX 19 · FOOT_ROW 56 · SCALE 1 · 6인 keys · look 매핑 · preload · imageSmoothingEnabled=false · AX 축 scale(-1,1))',
      'W: 43, H: 57, AX: 19, FOOT_ROW: 56, SCALE: 1' in art
      and "keys: ['player', 'marcus', 'bron', 'alderic', 'sylvia', 'snooze']" in art
      and "look: { weapon: 'marcus', smith: 'bron', loot: 'alderic', potion: 'sylvia', snooze: 'snooze' }" in art
      and "'assets/sprites/nb2/' + name + '.png?v=20261229r'" in art and 'NB2.preload();' in art
      and 'ctx.imageSmoothingEnabled = false;' in art and 'ctx.scale(-1, 1);' in art
      and 'function drawNb2(ctx, key, cx, footY, f, o)' in art and 'function drawNb2Armor(ctx, slot, cx, footY, f, o)' in art)
check('A4. art.js — drawPlayer 이 NB2 player.png + 보호구 4종 오버레이(legs→feet→body→head) · 걷기 보빙/발끝 오프셋 · drawChibi 폴백 유지 · 스윙 동적 앞팔',
      "const nb2 = drawNb2(ctx, 'player', px, footY, f, { bob: bob });" in art
      and "if (ar.legs) drawNb2Armor(ctx, 'legs'" in art and "if (ar.feet) drawNb2Armor(ctx, 'feet'" in art
      and "if (ar.body) drawNb2Armor(ctx, 'body'" in art and "if (ar.head) drawNb2Armor(ctx, 'head'" in art
      and 'const footX = moving ? f * (step === 1 ? 1 : step === 2 ? -1 : 0) : 0;' in art
      and "const bob = P.onGround ? (moving ? (walk === 2 ? -1 : 0) : idleBob) : 0;" in art
      and "drawChibi(ctx, px, footY, f, c, { t: t, step: step, air: !P.onGround, moving: moving, bob: bob, armor: armor || null });" in art
      and 'function drawNb2FrontArm(ctx, sx, footY, f, bob, hdx, hdy)' in art
      and 'const NB2_HERO = { handX: 12, handY: -14, shoulderX: 8.5, shoulderY: -25' in art)
check('A5. art.js — drawNpc NB2 look 매핑 + 스누즈 잠 Zzz(drawSnoozeZzz) + guard 폴백 · drawNpcProps +12px · drawTownDecor 제외 반경 24·스폰 44',
      "if (key && drawNb2(ctx, key, x, footY, 1, { bob: nb })) return;" in art and "if (drawNb2(ctx, 'snooze', x, footY, 1, { bob: bob })) {" in art
      and 'function drawSnoozeZzz(ctx, x, footY, t)' in art and "const c = NPC_LOOKS[look] || NPC_LOOKS.villager;" in art
      and 'const NB2_PROP_DX = 12;' in art and "if (NB2.look[look]) x += NB2_PROP_DX;" in art
      and 'const busy = [44, 118, 218, 336, 432, 562' in art and 'Math.abs(px - bx) <= r' in art)   # 라운드 15: 마을 장식 배치 제외 목록(busy)으로 대체
check('A6. render.js — 보호막 cyOff -29/rBase 30 · NPC 이름표 GY-66/GY-61.5 · 퀘스트 GY-73 · 내 이름 P.y-61.5 · 말풍선 -67 · 대화 힌트 P.y-72 · 사망 섬광 44×57 · 이펙트 중심 y-28',
      'SHIELD_BUBBLE = { cyOff: -29, rBase: 30 }' in rnd and 'Math.round(GY - 66)' in rnd and 'textOut(nm, x, GY - 61.5' in rnd
      and 'const iy = GY - 72 + bob;' in rnd and 'textOut(myName, mySX, P.y - 61.5' in rnd and 'drawBubble(rt.bubble.text, mySX, P.y - 67)' in rnd
      and 'py = P.y - 74 + bobH;' in rnd and 'g.fillRect(Math.round(sx) - 22, P.y - 57, 44, 57);' in rnd
      and 'const cx = x + dir * 3, cy = y - 29;' in rnd and 'const cx = x + dir * 3, cy = y - 29;' in rnd)
check('A7. engine.js — npcHitBox(NB2 반폭 22 · GY-57 ~ GY+6 · guard 는 16/GY-30) · npcAtWorld 가 npcHitBox 사용 · armorVisuals 유지',
      'function npcHitBox(n)' in eng and 'return isNb2 ? { half: 22, top: GY - 57, bottom: GY + 6 } : { half: 16, top: GY - 30, bottom: GY + 6 };' in eng
      and 'const hb = npcHitBox(n);' in eng and 'function armorVisuals()' in eng and 'npcHitBox: npcHitBox' in eng)
check('A8. ui.js — 초상화 NB2 PNG 크롭(5,0,28,40) → 56×80 2배 정픽셀 · portraitURL NB2 URL · 대장간 대사 「일반 강화석★ 2개를 획득했다!」',
      'const NB2_PORTRAIT = { cropX: 5, cropY: 0, cropW: 28, cropH: 40 };' in ui
      and 'x.drawImage(N.img[nbKey], NB2_PORTRAIT.cropX, NB2_PORTRAIT.cropY, NB2_PORTRAIT.cropW, NB2_PORTRAIT.cropH, 0, 0, c.width, c.height);' in ui
      and 'if (nbKey && N.ready(nbKey)) { portraitCache[look] = N.url(nbKey); return portraitCache[look]; }' in ui
      and "['일반 강화석★ 2개를 획득했다!']" in ui and '일반 강화석★을 획득했다!' not in ui)
check('A9. config.js — 메인 퀘스트 보상 조정(#34475): m6 강화석 교환 일반 강화석 ★ ×2 (common 2) · m7 무기 강화 일반 강화석 ★ ×3 (common 3) · 옛 1/2개 문구 0',
      "goal: { type: 'exchange', count: 1 }, reward: { stones: { common: 2 } }, rewardLabel: '일반 강화석 ★ ×2' }" in cfg
      and "goal: { type: 'enhance', defId: 'STICK', count: 1 }, reward: { stones: { common: 3 } }, rewardLabel: '일반 강화석 ★ ×3' }" in cfg
      and "reward: { stones: { common: 2 } }, rewardLabel: '일반 강화석 ★ ×2' },\n    { id: 'm7'" in cfg
      and "reward: { stones: { common: 1 } }" not in cfg and "rewardLabel: '일반 강화석 ★ ×1'" not in cfg)
check('A10. README 라운드 14r 기록 · ?v=20261229r · Nano Banana 2 · 43×57 · armor_head · 퀘스트 보상 조정 · 남은 제한',
      '라운드 14r' in readme and '?v=20261229r' in readme and 'Nano Banana 2' in readme and '43×57' in readme
      and 'armor_head.png' in readme and '일반 강화석 ★ ×1 → ×2' in readme and '남은 제한' in readme
      and 'tools/build_nb2_sprites.py' in readme and 'assets/sprites/nb2/' in readme)
check('A11. 기존 ?v=20261229q 기능 정적 보존 — 14p 강화(STONE_COST·ATK_STEP·GRADE_MULT·gradeMult·fixed1·monAtkOf·stunDur) · LOOT_ORDER · AWAY_LOGOUT_MS · 실비아 문구 · BGM 2곡 · drawChibi 폴백 · HERO underwear',
      'const STONE_COST = [0,' in cfg and 'const ATK_STEP = [0,' in cfg and 'gradeMult(stars)' in cfg and 'fixed1(v)' in cfg
      and 'function monAtkOf(r, base)' in eng and 'stunDur' in eng
      and 'const LOOT_ORDER = LOOT_NORMAL_ORDER.concat(LOOT_SHINY_ORDER);' in cfg
      and "greet: ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?']" in world
      and 'const AWAY_LOGOUT_MS = 10 * 60 * 1000;' in ui and 'underwear: true,' in art and 'function drawChibi(ctx, cx, footY, f, c, o)' in art
      and sorted(os.listdir(os.path.join(ROOT, 'assets', 'audio'))) == ['bgm_green_spring_village.mp3', 'bgm_king_slime_boss.mp3']
      and 'w: 40 * 16' in cfg and "role: 'snooze', x: 562, look: 'snooze', map: 'town'" in world)

# ============================================================
# 1. PNG 픽셀 검사 (PIL)
# ============================================================
BG = np.array([193, 211, 189], float)
spr = {}; spr_rgba = {}
palette_union = set()
for k in KEYS:
    p = os.path.join(NB2_DIR, k + '.png')
    im = Image.open(p); a = np.array(im.convert('RGBA'))
    cells, _ = load_cells(p)
    spr[k] = cells; spr_rgba[k] = a
    palette_union |= set(c for c in cells if c != '.')
check('B1. 6인 PNG 공통 규격 — 모두 43×57 RGBA · 알파 {0,255} 이진값 · 투명 배경 · 불투명 1000px+ · 6장 서로 다름',
      all(Image.open(os.path.join(NB2_DIR, k + '.png')).size == (W, H) and Image.open(os.path.join(NB2_DIR, k + '.png')).mode == 'RGBA' for k in KEYS)
      and all(set(np.unique(spr_rgba[k][:, :, 3]).tolist()) <= {0, 255} and 0 in np.unique(spr_rgba[k][:, :, 3]) for k in KEYS)
      and all(int((spr_rgba[k][:, :, 3] > 0).sum()) >= 1000 for k in KEYS)
      and len(set(hashlib.sha256(open(os.path.join(NB2_DIR, k + '.png'), 'rb').read()).hexdigest() for k in KEYS)) == 6,
      {k: int((spr_rgba[k][:, :, 3] > 0).sum()) for k in KEYS})
check('B2. 동일 발밑 기준선 — 6인 모두 마지막 불투명 행 == 56(FOOT_ROW) · 윗머리 0~3행 · 모든 열 0~42 안 · 공용 팔레트 32색 이하',
      all(int(np.where((spr_rgba[k][:, :, 3] > 0).any(axis=1))[0].max()) == FOOT_ROW for k in KEYS)
      and all(int(np.where((spr_rgba[k][:, :, 3] > 0).any(axis=1))[0].min()) <= 3 for k in KEYS)
      and all(int(np.where((spr_rgba[k][:, :, 3] > 0).any(axis=0))[0].min()) >= 0 and int(np.where((spr_rgba[k][:, :, 3] > 0).any(axis=0))[0].max()) <= 42 for k in KEYS)
      and len(palette_union) <= 32,
      len(palette_union))
bad_bg = 0; bad_halo = 0; bad_ui = 0
UI_RESIDUE = [(250, 249, 249), (230, 237, 229), (209, 220, 206), (208, 220, 205)]   # 상단 수정/… 버튼 · 우하단 제미나이 워터마크 원색
for k in KEYS:
    a = spr_rgba[k]
    op = a[:, :, 3] > 0
    rgb = a[:, :, :3].astype(float)
    d = np.sqrt(((rgb - BG) ** 2).sum(axis=2))
    bad_bg += int((op & (d < 25)).sum())
    bad_halo += int((op & (rgb[:, :, 1] > rgb[:, :, 0] + 6) & (rgb[:, :, 1] > rgb[:, :, 2] + 6) & (rgb.sum(axis=2) > 330)).sum())
    for rc in UI_RESIDUE:
        bad_ui += int((op & (np.abs(rgb - np.array(rc, float)).max(axis=2) <= 1)).sum())
check('B3. 배경·halo·UI·워터마크 잔재 0 — 세이지그린(#c1d3bd) 근접 불투명 픽셀 0 · 초록 번짐(halo) 0 · UI 버튼/워터마크 원색(#faf9f9·#e6ede5·#d1dcce) 픽셀 0',
      bad_bg == 0 and bad_halo == 0 and bad_ui == 0, (bad_bg, bad_halo, bad_ui))
arm_rgba = {}; arm_cells = {}
for s in ARMOR:
    p = os.path.join(NB2_DIR, 'armor_' + s + '.png')
    arm_rgba[s] = np.array(Image.open(p).convert('RGBA'))
    arm_cells[s] = load_cells(p)[0]
need_cols = {
    'head': ['#3b2a1e', '#f4c63c', '#ffe27a', '#e2b132'],
    'body': ['#3b2a1e', '#f08a2c', '#ffb45a', '#c9661a', '#fff6cc', '#ffe066'],
    'legs': ['#3b2a1e', '#46618e', '#5c7fb0', '#3f5680'],
    'feet': ['#3b2a1e', '#f2f0e8', '#d9534a', '#8a8880'],
}
arm_ok = True; arm_extra = {}
for s in ARMOR:
    a = arm_rgba[s]; op = a[:, :, 3] > 0
    rows = np.where(op.any(axis=1))[0]
    pl_op = spr_rgba['player'][:, :, 3] > 0
    cols = set(arm_cells[s][i] for i in range(len(arm_cells[s])) if arm_cells[s][i] != '.')
    ok = (a.shape == (H, W, 4) and set(np.unique(a[:, :, 3]).tolist()) <= {0, 255} and all(c in cols for c in need_cols[s])
          and bool((op <= pl_op).all()) and int(op.sum()) > 80)
    rng = {'head': (2, 12), 'body': (26, 39), 'legs': (40, 50), 'feet': (51, 56)}[s]
    ok = ok and int(rows.min()) >= rng[0] and int(rows.max()) <= rng[1]
    arm_ok = arm_ok and ok
    arm_extra[s] = (int(rows.min()), int(rows.max()), int(op.sum()))
check('B4. 보호구 4종 PNG — 43×57 · 외곽선 #3b2a1e · 부위별 색/행 범위(안전모 2~12 · 조끼 26~39 · 바지 40~50 · 운동화 51~56) · player 불투명 픽셀 위에만',
      arm_ok, arm_extra)
rebuild = 'skip'
if os.path.isfile(SRC_SHEET) and tool_src:
    h0 = {f: hashlib.sha256(open(os.path.join(NB2_DIR, f), 'rb').read()).hexdigest() for f in nb2_files}
    r = subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'build_nb2_sprites.py')], cwd=ROOT, capture_output=True, text=True)
    h1 = {f: hashlib.sha256(open(os.path.join(NB2_DIR, f), 'rb').read()).hexdigest() for f in nb2_files}
    rebuild = (r.returncode == 0 and h0 == h1)
check('B5. 추출 재현성 — tools/build_nb2_sprites.py 다시 실행해도 10장 PNG 해시 동일(원본 시트에서 결정적으로 추출)',
      rebuild is True or rebuild == 'skip', rebuild)

# ============================================================
# 로컬 서버
# ============================================================
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/index.html'

errors, fails, statuses, reqs, nb2_ok = [], [], [], [], []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    page = b.new_context(viewport={'width': 1280, 'height': 720}).new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('request', lambda r: reqs.append(r.url))
    page.on('response', lambda r: (statuses.append((r.status, r.url)),
                                   fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None,
                                   nb2_ok.append(r.url) if ('assets/sprites/nb2/' in r.url and r.status == 200) else None))
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))

    def dlg():
        return ev("(() => { const d = __SLIME__.UI.getDialogue(); return d ? { npcId: d.npcId, lines: d.lines.map(l => l.text) } : null; })()")

    def adv(maxn=30):
        for _ in range(maxn):
            if not ev("!!__SLIME__.UI.getDialogue()"): return
            ev("__SLIME__.UI.dialogueAdvance(); __SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(35)

    def grab_canvas():
        data = ev("document.getElementById('game').toDataURL('image/png')")
        return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGBA')

    def png_from_dataurl(data):
        return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGBA')

    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1200)
    check('C1. 로컬 HTTP 200 · 타이틀 「모험의 숲 RPG 0.2v」 · 콘솔 에러 0 · NB2 이미지 10장 200 OK',
          resp.status == 200 and page.title() == '모험의 숲 RPG 0.2v' and errors == []
          and len([u for u in nb2_ok if 'assets/sprites/nb2/' in u]) == 10 and fails == [],
          (resp.status, len(nb2_ok), fails[:2]))
    met = json.loads(ev("JSON.stringify({ all: SL.Art.NB2.allReady(), keys: SL.Art.NB2.keys, ready: SL.Art.NB2.keys.map(k => SL.Art.NB2.ready(k)), armor: SL.Art.NB2.armorKeys.map(s => SL.Art.NB2.layerReady(s)), W: SL.Art.NB2.W, H: SL.Art.NB2.H, AX: SL.Art.NB2.AX, FOOT: SL.Art.NB2.FOOT_ROW, SCALE: SL.Art.NB2.SCALE, look: SL.Art.NB2.look, url: SL.Art.NB2.url('player'), failed: SL.Art.NB2.failed })"))
    check('C2. NB2 상태 — 6인+보호구 4장 로드 완료 · W 43 · H 57 · AX 19 · FOOT_ROW 56 · SCALE 1 · look 매핑 · URL ?v=20261229r · 실패 0',
          met['all'] is True and met['keys'] == KEYS and met['ready'] == [True] * 6 and met['armor'] == [True] * 4
          and (met['W'], met['H'], met['AX'], met['FOOT'], met['SCALE']) == (43, 57, 19, 56, 1)
          and met['look'] == {'weapon': 'marcus', 'smith': 'bron', 'loot': 'alderic', 'potion': 'sylvia', 'snooze': 'snooze'}
          and met['url'] == 'assets/sprites/nb2/player.png?v=20261229r' and met['failed'] == {}, met)

    page.click('#btn-new'); page.wait_for_timeout(800)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(400)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(400)
    s0 = st()
    hb_js = """JSON.stringify({ wm: SL.Engine.npcHitBox(SL.World.NPCS.weapon_merchant), gd: SL.Engine.npcHitBox(SL.World.NPCS.guard), a: SL.Engine.npcAtWorld(118, 152), b: SL.Engine.npcAtWorld(118, 150), c: SL.Engine.npcAtWorld(139, 190), d: SL.Engine.npcAtWorld(141, 190), e: SL.Engine.npcAtWorld(118, 214), f: SL.Engine.npcAtWorld(118, 215), all: SL.World.MAP_DATA.town.npcs.map(id => SL.Engine.npcAtWorld(SL.World.NPCS[id].x, 168)) })"""
    check('C3. 새 모험 시작 → 초록샘 마을 x=44 · HP 100 · equipHidden 4종 false · 히트박스(NB2 반폭 22 · GY-57~GY+6 · 경호원 16) · npcAtWorld 머리끝/발끝 판정',
          ev("__SLIME__.UI.screen()") == 'game' and s0['map'] == 'town' and abs(s0['x'] - 44) < 0.5 and s0['hp'] == 100
          and s0['equipHidden'] == {'helmet': False, 'armor': False, 'pants': False, 'shoes': False}
          and json.loads(ev(hb_js))
          == {'wm': {'half': 22, 'top': 151, 'bottom': 214}, 'gd': {'half': 16, 'top': 178, 'bottom': 214}, 'a': 'weapon_merchant', 'b': None, 'c': 'weapon_merchant', 'd': None, 'e': 'weapon_merchant', 'f': None, 'all': ['weapon_merchant', 'blacksmith', 'loot_merchant', 'potion_merchant', 'snooze']},
          (s0['map'], s0['x'], s0['equipHidden']))

    # ---- C4~C8: drawPlayer / drawNpc 픽셀 덤프 ----
    D = json.loads(ev("""(() => {
      const W = 43, H = 57;
      function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; }
      function cells(x, w, h) { const d = x.getImageData(0, 0, w, h).data; const out = []; for (let i = 0; i < d.length; i += 4) out.push(d[i + 3] < 128 ? '.' : '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join('')); return out; }
      function pl(P, opt) {
        opt = opt || {};
        const [c, x] = mk(W, H);
        SL.Art.drawPlayer(x, Object.assign({ x: 19, y: 57, facing: 1, onGround: true, moving: false, animT: 0.3 }, P), opt.t != null ? opt.t : 0.3, !!opt.weapon, 0, 0, 0, false, 0, null, opt.armor || null);
        return { cells: cells(x, W, H), png: c.toDataURL('image/png') };
      }
      function npc(look, opt) {
        opt = opt || {};
        const h = opt.h || H, fy = opt.footY || 57;
        const [c, x] = mk(W, h);
        SL.Art.drawNpc(x, look, 19, fy, opt.t != null ? opt.t : 0.4, { stand: opt.stand !== false });
        return { cells: cells(x, W, h), png: c.toDataURL('image/png') };
      }
      const A = { head: { defId: 'helmet' }, body: { defId: 'vest' }, legs: { defId: 'pants' }, feet: { defId: 'sneakers' } };
      const out = {
        p_bare: pl({}), p_left: pl({ facing: -1 }), p_air: pl({ onGround: false }),
        p_walk0: pl({ moving: true, animT: 0.01 }), p_walk1: pl({ moving: true, animT: 0.1 }),
        p_walk2: pl({ moving: true, animT: 2.1 / 11 }), p_walk3: pl({ moving: true, animT: 3.1 / 11 }),
        p_armor: pl({}, { armor: A }), p_armor_left: pl({ facing: -1 }, { armor: A }),
        p_armor_walk1: pl({ moving: true, animT: 0.1 }, { armor: A }), p_armor_walk2: pl({ moving: true, animT: 2.1 / 11 }, { armor: A }),
        p_head: pl({}, { armor: { head: A.head } }), p_body: pl({}, { armor: { body: A.body } }),
        p_legs: pl({}, { armor: { legs: A.legs } }), p_feet: pl({}, { armor: { feet: A.feet } }),
        p_swing: pl({}, { weapon: true })
      };
      ['weapon', 'smith', 'loot', 'potion', 'snooze'].forEach(l => { out['npc_' + l] = npc(l); });
      out.npc_snooze_sit = npc('snooze', { stand: false, t: 0.4 });
      out.npc_snooze_sit1 = npc('snooze', { stand: false, t: 1.0 });
      out.npc_snooze_wide = npc('snooze', { stand: false, t: 0.4, h: 80, footY: 76 });
      return JSON.stringify(out);
    })()"""))

    check('C4. drawPlayer 민몸 == 원본 NB2 player.png 픽셀 동일(43×57) — 장비 숨김/미장착 시 픽셀 손상 0 · 보호구 색(#f4c63c·#f08a2c·#46618e·#f2f0e8·#3b2a1e) 0',
          D['p_bare']['cells'] == spr['player']
          and not any(c in D['p_bare']['cells'] for c in ['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8', '#3b2a1e', '#d9534a', '#fff6cc']),
          diff_rows(D['p_bare']['cells'], spr['player']))
    check('C5. 좌우 반전 — facing<0 = 기준 열 AX=19 축 정확한 가로 뒤집기 (반전해도 머리·발 중심이 cx)',
          D['p_left']['cells'] == mirror_cells(spr['player']), 'mirror diff')
    bare = spr['player']
    check('C6. 걷기 — walk0 == 민몸(step 0) · walk1 = +1px 발끝 오프셋(오른쪽) · walk2 = 1px 보빙 위 · walk3 = −1px 발끝 오프셋(왼쪽)',
          D['p_walk0']['cells'] == bare and D['p_walk1']['cells'] == shift_cells(bare, 1, 0)
          and D['p_walk2']['cells'] == shift_cells(bare, 0, -1) and D['p_walk3']['cells'] == shift_cells(bare, -1, 0))
    check('C7. 점프(onGround:false) — 보빙·발끝 오프셋 0 으로 민몸과 동일(정픽셀 유지)',
          D['p_air']['cells'] == bare)
    full_exp = composite_layers(spr['player'], [arm_cells['legs'], arm_cells['feet'], arm_cells['body'], arm_cells['head']])
    from collections import Counter
    fc = Counter(D['p_armor']['cells'])
    check('C8. 보호구 4종 오버레이 — 풀장착 == PNG 합성(legs→feet→body→head) 픽셀 동일 · 안전모 #f4c63c≥100 · 조끼 #f08a2c≥60/반사띠 #fff6cc·#ffe066≥20 · 바지 #46618e≥60 · 운동화 #f2f0e8≥30/#d9534a≥4/#8a8880≥10 · 외곽선 #3b2a1e≥100',
          D['p_armor']['cells'] == full_exp and D['p_armor_left']['cells'] == mirror_cells(full_exp)
          and D['p_armor_walk1']['cells'] == shift_cells(full_exp, 1, 0) and D['p_armor_walk2']['cells'] == shift_cells(full_exp, 0, -1)
          and fc.get('#f4c63c', 0) >= 100 and fc.get('#f08a2c', 0) >= 60 and fc.get('#fff6cc', 0) >= 20 and fc.get('#ffe066', 0) >= 20
          and fc.get('#46618e', 0) >= 60 and fc.get('#f2f0e8', 0) >= 30 and fc.get('#d9534a', 0) >= 4 and fc.get('#8a8880', 0) >= 10
          and fc.get('#3b2a1e', 0) >= 100,
          {k: fc.get(k, 0) for k in ['#f4c63c', '#f08a2c', '#fff6cc', '#46618e', '#f2f0e8', '#3b2a1e']})
    d_head = diff_rows(bare, composite_layers(bare, [arm_cells['head']]))
    d_body = diff_rows(bare, composite_layers(bare, [arm_cells['body']]))
    d_legs = diff_rows(bare, composite_layers(bare, [arm_cells['legs']]))
    d_feet = diff_rows(bare, composite_layers(bare, [arm_cells['feet']]))
    check('C9. 보호구 부위별 변화 행 — 안전모 2~12행 · 조끼 26~39행 · 바지 40~50행 · 운동화 51~56행에만 변화(각 90px+) · 단독 장착 == PNG 합성',
          D['p_head']['cells'] == composite_layers(bare, [arm_cells['head']]) and D['p_body']['cells'] == composite_layers(bare, [arm_cells['body']])
          and D['p_legs']['cells'] == composite_layers(bare, [arm_cells['legs']]) and D['p_feet']['cells'] == composite_layers(bare, [arm_cells['feet']])
          and d_head[1] == (2, 12) and d_body[1] == (26, 39) and d_legs[1] == (40, 50) and d_feet[1] == (51, 56)
          and d_head[0] >= 90 and d_body[0] >= 90 and d_legs[0] >= 90 and d_feet[0] >= 90,
          (d_head, d_body, d_legs, d_feet))

    # ---- NPC 5인 drawNpc == NB2 PNG ----
    npc_ok = {}
    for look, key in [('weapon', 'marcus'), ('smith', 'bron'), ('loot', 'alderic'), ('potion', 'sylvia'), ('snooze', 'snooze')]:
        npc_ok[look] = (D['npc_' + look]['cells'] == spr[key])
    sit = D['npc_snooze_sit']
    wide = D['npc_snooze_wide']['cells']
    wide_core = [wide[r * W + c] for r in range(19, 76) for c in range(W)]
    zzz = [(r, c) for r in range(0, 19) for c in range(W) if wide[r * W + c] in ('#fff2a8', '#ffd94a')]
    sit1_shift = shift_cells(spr['snooze'], 0, 1)
    check('C10. NPC 5인 drawNpc == NB2 PNG 픽셀 동일(마커스·브론·알데릭·실비아·스누즈 서기) · 스누즈 잠: 보빙 0 프레임 == PNG + 머리 위 Zzz(#fff2a8/#ffd94a) 표시 · t=1.0 은 1px 아래 보빙',
          all(npc_ok.values()) and sit['cells'] == spr['snooze'] and len(zzz) >= 12 and max(r for r, _ in zzz) <= 18
          and wide_core == spr['snooze'] and D['npc_snooze_sit1']['cells'] == sit1_shift,
          (npc_ok, len(zzz)))

    # ---- 640px 초록샘 마을 전체 합성 스크린샷 ----
    def grab():
        return grab_canvas()
    ev("__SLIME__.Engine.debug.warp('town', 44)"); page.wait_for_timeout(450)
    cam0 = ev("Math.round(SL.Engine.rt.cam.x)")
    p1 = grab()
    ev("__SLIME__.Engine.debug.warp('town', 480)"); page.wait_for_timeout(550)
    cam1 = ev("Math.round(SL.Engine.rt.cam.x)")
    ev("window.__nb2savedDP = SL.Art.drawPlayer; SL.Art.drawPlayer = function () {};")
    page.wait_for_timeout(90)
    p2 = grab()
    ev("SL.Art.drawPlayer = window.__nb2savedDP; delete window.__nb2savedDP;")
    full = Image.new('RGBA', (640, 270))
    full.paste(p1.crop((0, 0, 480, 270)), (0, 0))
    full.paste(p2.crop((320, 0, 480, 270)), (480, 0))
    fpx = full.convert('RGB')
    full.resize((1280, 540), Image.NEAREST).convert('RGB').save(f'{SHOTS}/r14r_village_nb2.png')
    world_x = {'player': 44, 'marcus': 118, 'bron': 218, 'alderic': 336, 'sylvia': 432, 'snooze': 562}
    mism = {}
    for k, wx in world_x.items():
        # 스누즈는 잠자는 중 1px 호흡 보빙(bob 0 또는 1) — 두 오프셋 중 하나와 픽셀 일치하면 통과
        dys = [0, 1]   # 라운드 15: 플레이어·NPC 모두 은은한 호흡 바운드(0 또는 1px 위)를 가진다
        best = None
        for dy in dys:
            bad = 0; good = 0
            for r in range(H):
                for c in range(W):
                    col = spr[k][r * W + c]
                    if col == '.': continue
                    x = wx - AX + c; y = (208 - H) + r + dy
                    if 0 <= x < 640 and 0 <= y < 270:
                        got = '#%02x%02x%02x' % fpx.getpixel((x, y))
                        if got == col: good += 1
                        else: bad += 1
            if best is None or bad < best[1]: best = (good, bad, dy)
        mism[k] = best
    check('C11. 640px 초록샘 마을 전체 합성(카메라 0 + 160) — 플레이어 44 · 마커스 118 · 브론 218 · 알데릭 336 · 실비아 432 · 스누즈 562 6명 모두 NB2 PNG 와 발밑 GY(208) 기준 픽셀 일치 · 스크린샷 r14r_village_nb2.png',
          cam0 == 0 and cam1 == 160 and all(v[0] >= 1000 and v[1] == 0 for v in mism.values())
          and os.path.isfile(f'{SHOTS}/r14r_village_nb2.png') and os.path.getsize(f'{SHOTS}/r14r_village_nb2.png') > 5000,
          (cam0, cam1, mism))
    # 6인 확대 비교샷 (체커보드 + 같은 발밑 기준선)
    Z = 6; PAD = 6; LW = 64
    cellW = W + PAD
    zoom = Image.new('RGBA', (len(KEYS) * cellW + PAD, H + PAD * 2 + LW), (255, 255, 255, 255))
    px = zoom.load()
    for yy in range(zoom.height):
        for xx in range(zoom.width):
            if ((xx // 8) + (yy // 8)) % 2: px[xx, yy] = (232, 232, 232, 255)
            else: px[xx, yy] = (250, 250, 250, 255)
    names = ['#1 player', '#2 marcus', '#3 bron', '#4 alderic', '#5 sylvia', '#6 snooze']
    for i, k in enumerate(KEYS):
        sp = Image.open(os.path.join(NB2_DIR, k + '.png')).convert('RGBA')
        zoom.alpha_composite(sp, (PAD + i * cellW, PAD + LW))
    d = ImageDraw.Draw(zoom)
    base_y = PAD + LW + H - 1
    d.line([(0, base_y + 1), (zoom.width, base_y + 1)], fill=(220, 40, 40, 255))
    d.line([(0, base_y), (zoom.width, base_y)], fill=(220, 40, 40, 255))
    for i, nm in enumerate(names):
        d.text((PAD + i * cellW + 1, PAD + 8), nm, fill=(20, 20, 20, 255))
    d.text((PAD + 1, PAD + 24), 'NB2 sheet -> 43x57 · AX=19 · FOOT_ROW=56 · SCALE=1', fill=(60, 60, 60, 255))
    zoom = zoom.resize((zoom.width * Z, zoom.height * Z), Image.NEAREST)
    zoom.convert('RGB').save(f'{SHOTS}/r14r_nb2_6chars_zoom.png')
    check('C12. 6인 확대 비교샷 r14r_nb2_6chars_zoom.png (체커보드 · 같은 발밑 기준선 빨간 선 · 6배) 저장',
          os.path.isfile(f'{SHOTS}/r14r_nb2_6chars_zoom.png') and os.path.getsize(f'{SHOTS}/r14r_nb2_6chars_zoom.png') > 8000)

    # ---- 대화 초상화 (NB2 크롭 ×2) + 스크린샷 ----
    ev("__SLIME__.Engine.debug.warp('town', 118)"); page.wait_for_timeout(400)
    ev("__SLIME__.UI.openNpc('weapon_merchant')"); page.wait_for_timeout(1300)
    port_cmp = json.loads(ev("""(() => {
      const c = document.getElementById('dialogue-portrait'); const x = c.getContext('2d');
      const got = x.getImageData(0, 0, c.width, c.height).data;
      const t = document.createElement('canvas'); t.width = 56; t.height = 80; const tx = t.getContext('2d'); tx.imageSmoothingEnabled = false;
      tx.drawImage(SL.Art.NB2.img.marcus, 5, 0, 28, 40, 0, 0, 56, 80);
      const exp = tx.getImageData(0, 0, 56, 80).data;
      let diff = 0, n = 0; for (let i = 0; i < got.length; i += 4) { if (got[i + 3] >= 128) n++; if (got[i] !== exp[i] || got[i + 1] !== exp[i + 1] || got[i + 2] !== exp[i + 2] || got[i + 3] !== exp[i + 3]) diff++; }
      const cs = getComputedStyle(c);
      return JSON.stringify({ diff, n, w: c.width, h: c.height, ir: cs.imageRendering || cs.getPropertyValue('image-rendering'), mc: document.getElementById('dialogue-name').textContent, lines: (__SLIME__.UI.getDialogue() || {}).lines ? __SLIME__.UI.getDialogue().lines.length : 0 });
    })()"""))
    page.screenshot(path=f'{SHOTS}/r14r_dialogue_nb2.png')
    ev("__SLIME__.UI.endDialogue()"); page.wait_for_timeout(120)
    # 실비아 초상화도 같은 경로
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState(); s.quests.main = 7; s.quests.mainDone = [true, true, true, true, true, true, true, false, false, false, false]; s.quests.subs = { sq1: 'done', sq2: 'done' }; s.flags.sylviaM5Intro = true; s.flags.sylviaGiftShown = true; E.save(); })()""")
    ev("__SLIME__.Engine.debug.warp('town', 432)"); page.wait_for_timeout(400)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(500)
    port_sv = json.loads(ev("""(() => {
      const c = document.getElementById('dialogue-portrait'); const x = c.getContext('2d');
      const got = x.getImageData(0, 0, c.width, c.height).data;
      const t = document.createElement('canvas'); t.width = 56; t.height = 80; const tx = t.getContext('2d'); tx.imageSmoothingEnabled = false;
      tx.drawImage(SL.Art.NB2.img.sylvia, 5, 0, 28, 40, 0, 0, 56, 80);
      const exp = tx.getImageData(0, 0, 56, 80).data;
      let diff = 0, n = 0; for (let i = 0; i < got.length; i += 4) { if (got[i + 3] >= 128) n++; if (got[i] !== exp[i] || got[i + 1] !== exp[i + 1] || got[i + 2] !== exp[i + 2] || got[i + 3] !== exp[i + 3]) diff++; }
      const d = __SLIME__.UI.getDialogue();
      return JSON.stringify({ diff, n, name: document.getElementById('dialogue-name').textContent, first: d && d.lines[0] ? d.lines[0].text : null });
    })()"""))
    ev("__SLIME__.UI.endDialogue(); __SLIME__.UI.closeModal();"); page.wait_for_timeout(120)
    check('C13. 대화 초상화 — 56×80 캔버스 == NB2 PNG 크롭(5,0,28,40) 2배 정픽셀 확대와 픽셀 동일(마커스·실비아) · image-rendering pixelated · 실비아 기본 문구 · r14r_dialogue_nb2.png 저장',
          port_cmp['w'] == 56 and port_cmp['h'] == 80 and port_cmp['diff'] == 0 and port_cmp['n'] >= 700
          and port_cmp['ir'] == 'pixelated' and port_cmp['mc'] == '마커스'
          and port_sv['diff'] == 0 and port_sv['n'] >= 700 and port_sv['name'] == '실비아'
          and port_sv['first'] == '안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'
          and os.path.isfile(f'{SHOTS}/r14r_dialogue_nb2.png') and os.path.getsize(f'{SHOTS}/r14r_dialogue_nb2.png') > 6000,
          (port_cmp, port_sv['diff'], port_sv['first']))

    # ---- equipHidden 눈 토글 (armorVisuals ↔ drawPlayer) ----
    ev("__SLIME__.Engine.debug.warp('town', 44)"); page.wait_for_timeout(300)
    ev("""(() => { const E = __SLIME__.Engine; ['helmet', 'vest', 'pants', 'sneakers'].forEach(k => { const a = E.debug.grantArmor(k); E.debug.setEquipArmor(a.uid); }); })()""")
    page.wait_for_timeout(300)
    hid = json.loads(ev("""(() => {
      const W = 43, H = 57;
      function shot() { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        SL.Art.drawPlayer(x, { x: 19, y: 57, facing: 1, onGround: true, moving: false, animT: 0.3 }, 0.3, false, 0, 0, 0, false, 0, null, SL.Engine.armorVisuals());
        const d = x.getImageData(0, 0, W, H).data; const out = []; for (let i = 0; i < d.length; i += 4) out.push(d[i + 3] < 128 ? '.' : '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join('')); return out; }
      const vis = () => { const v = SL.Engine.armorVisuals(); return ['head', 'body', 'legs', 'feet'].filter(k => !!v[k]); };
      const E = SL.Engine, s0 = E.playerStats();
      const out = { full: shot(), v0: vis(), hp0: s0.hpMax };
      E.toggleEquipHidden('helmet'); out.noHead = shot(); out.v1 = vis();
      E.toggleEquipHidden('armor'); E.toggleEquipHidden('pants'); E.toggleEquipHidden('shoes'); out.hiddenAll = shot(); out.v2 = vis(); out.hp1 = E.playerStats().hpMax;
      ['helmet', 'armor', 'pants', 'shoes'].forEach(k => E.toggleEquipHidden(k)); out.back = shot(); out.v3 = vis();
      return JSON.stringify(out);
    })()"""))
    nohead_exp = composite_layers(spr['player'], [arm_cells['legs'], arm_cells['feet'], arm_cells['body']])
    check('C14. equipHidden 눈 토글 — 4종 표시 시 풀장착 PNG 합성과 동일 · 안전모만 숨김 == 머리 오버레이 제외 합성 · 4종 모두 숨김 == 원본 player.png 픽셀 동일 · 다시 켜면 풀장착 복귀 · 스탯 불변',
          hid['full'] == full_exp and hid['v0'] == ['head', 'body', 'legs', 'feet']
          and hid['noHead'] == nohead_exp and hid['v1'] == ['body', 'legs', 'feet']
          and hid['hiddenAll'] == spr['player'] and hid['v2'] == [] and hid['back'] == full_exp and hid['v3'] == ['head', 'body', 'legs', 'feet']
          and hid['hp0'] == hid['hp1'], (hid['v1'], hid['v2'], hid['v3'], hid['hp0']))

    # ---- 보호구 확대 비교 스크린샷 (민몸 vs 보호구 4종) ----
    panels = [('bare', D['p_bare']['png']), ('head', D['p_head']['png']), ('body', D['p_body']['png']), ('legs', D['p_legs']['png']), ('feet', D['p_feet']['png']),
              ('full', D['p_armor']['png']), ('full left', D['p_armor_left']['png']), ('full walk1', D['p_armor_walk1']['png']), ('full walk2', D['p_armor_walk2']['png'])]
    Zs = 6; tw, th = W * Zs, H * Zs; pad = 18
    comp = Image.new('RGBA', (len(panels) * (tw + pad) + pad, th + pad * 2 + 26), (108, 146, 112, 255))
    dc = ImageDraw.Draw(comp)
    x0 = pad
    for nm, data in panels:
        comp.alpha_composite(png_from_dataurl(data).resize((tw, th), Image.NEAREST), (x0, pad + 22))
        dc.text((x0 + 2, pad + 4), nm, fill=(255, 255, 255, 255))
        x0 += tw + pad
    comp.convert('RGB').save(f'{SHOTS}/r14r_player_armor_nb2.png')
    check('C15. 보호구 확대 비교샷 r14r_player_armor_nb2.png (민몸 · 부위별 4컷 · 풀장착 · 왼쪽 · 걷기 2프레임 — 6배) 저장',
          os.path.isfile(f'{SHOTS}/r14r_player_armor_nb2.png') and os.path.getsize(f'{SHOTS}/r14r_player_armor_nb2.png') > 8000 and comp.width > 1500)

    # ============================================================
    # D. 메인 퀘스트 보상 조정 (#34475)
    # ============================================================
    cfgq = json.loads(ev("JSON.stringify({ q: SL.CFG.MAIN_QUESTS.map(q => ({ id: q.id, reward: q.reward, label: q.rewardLabel })), txt2: SL.CFG.rewardText({ stones: { common: 2 } }), txt3: SL.CFG.rewardText({ stones: { common: 3 } }) })"))
    check('D1. CFG.MAIN_QUESTS — m6 반짝반짝 눈이부셔 reward.stones.common 2 · rewardLabel 「일반 강화석 ★ ×2」 · m7 강해져버린 몽둥이 common 3 · 「일반 강화석 ★ ×3」 · rewardText 2개/3개',
          cfgq['q'][5]['id'] == 'm6' and cfgq['q'][5]['reward'] == {'stones': {'common': 2}} and cfgq['q'][5]['label'] == '일반 강화석 ★ ×2'
          and cfgq['q'][6]['id'] == 'm7' and cfgq['q'][6]['reward'] == {'stones': {'common': 3}} and cfgq['q'][6]['label'] == '일반 강화석 ★ ×3'
          and cfgq['txt2'] == '일반 강화석 2개' and cfgq['txt3'] == '일반 강화석 3개', cfgq['q'][5:7])

    # 상태 준비: m6 진행 중 (m1~m5 완료) · 빛나는 녹색빛 점액 1개 · 강화석 0 · 막대기 장착
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState();
      s.quests.main = 5; s.quests.mainDone = [true, true, true, true, true, false, false, false, false, false, false];
      s.quests.mainProg = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      s.items.shiny_green = 1; s.stones = { common: 0, uncommon: 0, rare: 0, epic: 0, legend: 0 };
      if (!s.weapons.length) E.debug.giveStick();
      s.player.equippedUid = s.weapons[0].uid;
      E.save(); E.debug.warp('town', 246);
    })()"""); page.wait_for_timeout(300)
    ev("__SLIME__.UI.openQuests()"); page.wait_for_timeout(250)
    q_cur = ev("document.getElementById('quest-current').innerText")
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    check('D2. 퀘스트 창(m6 진행 중) — 「[메인] 반짝반짝 눈이부셔」 · 보수 : 일반 강화석 ★ ×2 표시',
          '반짝반짝 눈이부셔' in q_cur and '보수 : 일반 강화석 ★ ×2' in q_cur and '×1' not in q_cur, q_cur.replace('\n', ' / '))

    # 브론 대장간 → 강화석 교환 → m6 완료
    ev("__SLIME__.UI.openNpc('blacksmith')"); page.wait_for_timeout(150)
    lines_m6 = dlg()
    adv(); page.wait_for_timeout(220)
    forge_tab = ev("(document.querySelector('.m-tab.on') || {}).textContent")
    page.click('[data-stone-menu="exchange"]'); page.wait_for_timeout(250)
    page.click('[data-stage-toggle="stage1"]'); page.wait_for_timeout(200)
    page.click('[data-exch="shiny_green"]'); page.wait_for_timeout(200)
    toast_txt = ev("document.getElementById('toast-wrap').innerText")
    s1 = st()
    check('D3. 「강화석 교환」 메인 퀘스트(m6) — 교환 1개 + 보수 2개 = 일반 강화석 ★ 3개 · shiny_green −1 · 메인 7 진행 · 토스트에 「보수: 일반 강화석 ★ ×2」',
          forge_tab == '강화석' and lines_m6 and lines_m6['lines'][0] == '너! 꽤 귀한 것을 가지고 있는걸!'
          and s1['quests']['main'] == 6 and s1['stones']['common'] == 3 and s1['items']['shiny_green'] == 0
          and '일반 강화석 ★ ×2' in toast_txt and '→ 다음 「강해져버린 몽둥이」' in toast_txt,
          (s1['quests']['main'], s1['stones']['common'], toast_txt[:120]))
    for _ in range(8):
        if not ev("__SLIME__.UI.isModalOpen()"): break
        ev("__SLIME__.UI.onModalCloseRequest()"); page.wait_for_timeout(130)
    dlg_m6 = dlg()
    check('D4. 대장간 닫으면 대사 — 「일반 강화석★ 2개를 획득했다!」 (보상 2개에 맞춘 문구)',
          dlg_m6 is not None and dlg_m6['lines'] == ['일반 강화석★ 2개를 획득했다!'], dlg_m6)
    adv(); page.wait_for_timeout(150)

    # 브론 대화(m7) → 막대기 +1 강화(성공 100% · 강화석 1개 소모) → 보상 3개
    ev("__SLIME__.UI.openNpc('blacksmith')"); page.wait_for_timeout(150)
    lines_m7 = dlg()
    adv(); page.wait_for_timeout(250)
    page.click('#forge-type-weapon'); page.wait_for_timeout(250)
    page.click('[data-pick-uid]'); page.wait_for_timeout(180)
    page.click('#btn-pick-go'); page.wait_for_timeout(250)
    page.click('#btn-do-enhance'); page.wait_for_timeout(300)
    toast_enh = ev("document.getElementById('toast-wrap').innerText")
    page.wait_for_timeout(1100)
    s2 = st()
    check('D5. 「무기 강화하기」 메인 퀘스트(m7) — 막대기 +1 성공(강화석 1개 소모) → 3−1+3 = 일반 강화석 ★ 5개 · 메인 8 진행 · 토스트에 「보수: 일반 강화석 ★ ×3」',
          lines_m7 and lines_m7['lines'][0] == '내가 방금 주긴 했지만… 그 강화석 한번 줘볼래?'
          and s2['quests']['main'] == 7 and s2['weapons'][0]['enh'] == 1 and s2['stones']['common'] == 5
          and '일반 강화석 ★ ×3' in toast_enh and '→ 다음 「저격수 슬라임?」' in toast_enh,
          (s2['quests']['main'], s2['weapons'][0]['enh'], s2['stones']['common'], toast_enh[:140]))
    for _ in range(8):
        if not ev("__SLIME__.UI.isModalOpen()"): break
        ev("__SLIME__.UI.onModalCloseRequest()"); page.wait_for_timeout(130)
    if ev("!!__SLIME__.UI.getDialogue()"):
        adv(); page.wait_for_timeout(120)
    ev("__SLIME__.UI.openQuests()"); page.wait_for_timeout(200)
    page.click('#quest-prev-toggle'); page.wait_for_timeout(200)
    prev_txt = ev("document.getElementById('quest-prev-list').innerText")
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)
    check('D6. 퀘스트 창 「이전 메인 퀘스트」 — 반짝반짝 눈이부셔 「보수 : 일반 강화석 ★ ×2 (수령 완료)」 · 강해져버린 몽둥이 「보수 : 일반 강화석 ★ ×3 (수령 완료)」',
          '반짝반짝 눈이부셔' in prev_txt and '일반 강화석 ★ ×2' in prev_txt and '강해져버린 몽둥이' in prev_txt and '일반 강화석 ★ ×3' in prev_txt
          and prev_txt.count('(수령 완료)') >= 2, prev_txt.replace('\n', ' / ')[:220])

    # ---- 최종: 보호막 지오메트리(새 키 기준) + 에러/요청 ----
    ev("__SLIME__.Engine.debug.warp('town', 250)"); page.wait_for_timeout(500)
    ev("(() => { SL.Engine.P.shieldUntil = Date.now() + 30000; SL.Engine.rt.shieldUntil = Date.now() + 30000; })()"); page.wait_for_timeout(200)
    bub = json.loads(ev("JSON.stringify((() => { const g = SL.Render.shieldBubbleGeom(SL.Engine.P, 0.25); const E = SL.Engine; return { g, footY: Math.round(E.P.y), active: E.shieldActive() }; })())"))
    g = bub['g']
    check('D7. 정원형 보호막(NB2 키 57px 기준) — 중심 footY-29 · 반지름 30~31 · 활성 (몸 전체를 감쌈)',
          bub['active'] is True and abs(g['cy'] - (bub['footY'] - 29)) <= 1 and 30 <= g['r'] <= 31, bub)
    ev("SL.Engine.P.shieldUntil = 0; SL.Engine.rt.shieldUntil = 0;")

    check('E1. 콘솔 에러 0 · 페이지 에러 0', errors == [], errors[:3])
    check('E2. 실패 요청 0 · HTTP 4xx/5xx 0 · NB2 10장 모두 200 OK', fails == [] and all(s < 400 for s, _ in statuses) and len(nb2_ok) == 10, fails[:3])
    check('E3. 필수 스크린샷 4장 저장 (r14r_nb2_6chars_zoom · r14r_village_nb2 · r14r_player_armor_nb2 · r14r_dialogue_nb2)',
          all(os.path.isfile(f'{SHOTS}/{n}.png') and os.path.getsize(f'{SHOTS}/{n}.png') > 5000
              for n in ['r14r_nb2_6chars_zoom', 'r14r_village_nb2', 'r14r_player_armor_nb2', 'r14r_dialogue_nb2']))
    b.close()

passed = sum(1 for _, ok, _ in results if ok)
print(f'\n==== {passed} / {len(results)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:600]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round14r.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
