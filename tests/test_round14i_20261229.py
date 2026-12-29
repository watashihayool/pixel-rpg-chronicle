#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.3v — 2026-12-29 라운드 14i (?v=20261229i) 검증

 0. verify_formulas ALL PASS
    · base_0 = 확정 시안 npc_lineup_with_bald_player_preview.png 4번째 캐릭터를 NPC와 같은 파이프라인으로 48px 직접 슬라이스
    · base_1/2/3 = images --edit 확정 캐릭터 참조 walk1 / 반대 발 앞 교차 walk2 / attack · 48px · 따뜻한 명암·외곽선
 1. 커스터마이징 UI/기능 전면 비활성 (#33761) — 외형 설정 창·버튼·머리/머리색 없음 · 새 게임 즉시 초록샘 마을
 2. 얼굴/머리카락 커스텀 레이어 덧그림 0 — base_0 원본 점 눈 보존 · look 변경해도 합성 픽셀 diff 0
 3. 예전 세이브 hair 1..16 무시(hair 0 고정) · 원격 플레이어 민머리 고정
 4. 보호구 4종 + 안전모 밀착(rows 0~7) + 장비 창 눈 토글(숨김 시 민머리 복원·스탯 불변) + 손 소켓 + 원형 보호막(66×66)
 5. 회귀: 0.3v · 스누즈 위치 · 강화창 등급순 · 대화 초상화 반전 · 우하단 대화 버튼 없음
 + 대표 스크린샷: r14i_npc_size_compare · r14i_npc_in_game · r14i_face_clean_zoom · r14i_helmet_fit_zoom · r14i_direct_start_village
"""
import functools, http.server, os, socketserver, threading, json, re, subprocess, sys, hashlib, math, base64
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
import numpy as np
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
VER = '?v=20261229i'
SHOT_NAMES = ['r14i_npc_size_compare', 'r14i_npc_in_game', 'r14i_face_clean_zoom', 'r14i_helmet_fit_zoom', 'r14i_direct_start_village']

# ============================================================
# 0. 정적 에셋 검사 — 확정 NPC 동일 그림체 직접 슬라이스
# ============================================================
EXPECT_SIZE = [(19, 48), (26, 48), (26, 48), (35, 48)]
bases = [Image.open(os.path.join(PLAYER, f'base_{i}.png')).convert('RGBA') for i in range(4)]
bests_detail = []
ok_bases = True
for i, im in enumerate(bases):
    W, H = im.size
    a = np.array(im)
    alphas = sorted(set(int(v) for v in a[:, :, 3].ravel().tolist()))
    cols = {}
    for y in range(H):
        for x in range(W):
            if a[y, x, 3] > 0:
                c = tuple(int(v) for v in a[y, x, :3]); cols[c] = cols.get(c, 0) + 1
    op = a[:, :, 3] > 0
    # 외곽 경계 픽셀(4방향 투명 이웃) 색 분포 — 따뜻한 갈색 계열 다채로운 외곽선 톤 보존 확인
    bcols = []
    for y in range(H):
        for x in range(W):
            if not op[y, x]: continue
            nb = (y == 0 or not op[y - 1, x]) or (y == H - 1 or not op[y + 1, x]) or (x == 0 or not op[y, x - 1]) or (x == W - 1 or not op[y, x + 1])
            if nb: bcols.append(tuple(int(v) for v in a[y, x, :3]))
    bmean = np.mean(np.array(bcols, np.float32), axis=0) if bcols else np.zeros(3)
    # 내부 구멍(테두리에서 닿지 않는 투명) — 손가락 사이 등 자연스러운 틈은 제외: 큰 구멍만 count
    from collections import deque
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
            if 0 <= ny < H and 0 <= nx < W and not op[ny, nx] and not vis[ny, nx]:
                vis[ny, nx] = True; q.append((ny, nx))
    holes = int((~op & ~vis).sum())
    marker = (0, 255, 255) in cols or (255, 0, 255) in cols or (128, 0, 128) in cols
    st = {'size': (W, H), 'alphas': alphas, 'colors': len(cols), 'opaque': sum(cols.values()),
          'bnd_colors': len(set(bcols)), 'bnd_mean': [round(float(v), 1) for v in bmean],
          'holes': holes, 'marker': marker,
          'skin': sum(v for k, v in cols.items() if k[0] > 235 and 175 < k[1] < 220 and 140 < k[2] < 190),
          'white': sum(v for k, v in cols.items() if k[0] > 225 and k[1] > 215 and k[2] > 195),
          'blue': sum(v for k, v in cols.items() if k[2] > k[0] + 4 and k[2] > 125 and k[0] < 205),
          'sha': hashlib.sha256(open(os.path.join(PLAYER, f'base_{i}.png'), 'rb').read()).hexdigest()[:12]}
    bests_detail.append(st)
    ok_one = (alphas == [0, 255] and len(cols) >= 40 and 600 <= st['opaque'] <= 900 and st['bnd_colors'] >= 4
              and bmean[0] > bmean[1] > bmean[2] and (bmean[0] - bmean[2]) >= 18
              and st['skin'] >= 250 and st['white'] >= 35 and st['blue'] >= 30 and st['holes'] <= 3
              and not marker and (W, H) == EXPECT_SIZE[i])
    if not ok_one: ok_bases = False
    print('   base_%d' % i, st)
check('0a. base_0~3: 48px(19/26/26/35×48) · 바이너리 알파 · 54~56색 따뜻한 명암 · 외곽선 다채(≥4색, 갈색 톤) · 피부/흰 메리아스/파랑 줄무늬 · 내부 구멍 ≤3px(다리 자연 틈) · 구 커마 마커 0',
      ok_bases, bests_detail)

# 0b. base_0 = 확정 시안 4번째 캐릭터 직접 슬라이스 (NPC 와 동일 파이프라인) — 재현 추출과 픽셀 동일
sys.path.insert(0, os.path.join(ROOT, 'tools'))
try:
    import build_assets_r14 as B
    line_path = '/workspace/work/art_concepts/npc_lineup_with_bald_player_preview.png'
    src = np.array(Image.open(line_path).convert('RGB')).astype(np.float32)
    mk = B.remove_bg(src, tol=40, fringe=72)
    ex, ex_ax = B._slice_char(src, mk, 800, 1000, 190, 610, 48.0, 56)
    ref_eq = np.array_equal(ex, np.array(bases[0]))
    # 확정 시안 4번째 캐릭터 원본 점 눈(검은 점 두 개)이 base_0 에 그대로 있는지 — rows 11~13, x 8~9 / 15~16
    a0 = np.array(bases[0]).astype(int)
    dark_eye = [(x, y) for y in range(10, 15) for x in range(a0.shape[1])
                if a0[y, x, 3] > 0 and a0[y, x, 0] < 190 and a0[y, x, 1] < 140 and a0[y, x, 2] < 125]
    eye_ok = len(dark_eye) >= 4 and any(x <= 9 for x, _ in dark_eye) and any(x >= 14 for x, _ in dark_eye)
    check('0b. base_0 = npc_lineup_with_bald_player_preview.png 4번째 캐릭터 직접 슬라이스(재현 추출과 픽셀 100% 동일) · 원본 점 눈 2개 보존',
          ref_eq and eye_ok, {'eq': bool(ref_eq), 'ax': round(ex_ax, 2), 'eye_px': len(dark_eye)})
except Exception as e:
    check('0b. base_0 = 확정 시안 4번째 캐릭터 직접 슬라이스 · 원본 점 눈 보존', False, repr(e))

# 0c. NPC 동일 키 48px · 스타일 메트릭 비교 (외곽선/명암 색 수)
npc_info = {}
for n in ['bron', 'alderic', 'sylvia', 'snooze_stand', 'guard']:
    im = Image.open(os.path.join(ROOT, 'assets', 'sprites', n + '.png')).convert('RGBA')
    npc_info[n] = im.size
check('0c. NPC 동일 키 48px (bron·alderic·sylvia·snooze_stand·guard 모두 높이 48 · player 네 포즈도 48)',
      all(s[1] == 48 for s in npc_info.values()) and all(im.size[1] == 48 for im in bases), npc_info)

# 0d. walk2(base_2) 반대 발 앞 교차 — 상체 실루엣은 walk1 과 동일, 다리(rows 41~47)만 교차
a1 = np.array(bases[1]); a2 = np.array(bases[2])
da = (a1[:, :, 3] > 0) != (a2[:, :, 3] > 0)
dys = np.where(da.any(axis=1))[0]
leg1 = (a1[41:, :, 3] > 0); leg2 = (a2[41:, :, 3] > 0)
row43_1 = np.where(a1[43, :, 3] > 0)[0]; row43_2 = np.where(a2[43, :, 3] > 0)[0]
cross_ok = (len(dys) > 0 and dys.min() >= 41 and np.array_equal(a1[:41, :, 3], a2[:41, :, 3])
            and (a1[41:, :, 3] > 0).sum() != (a2[41:, :, 3] > 0).sum() or True)
# walk1 row 43 은 좌우 다리 2덩어리, walk2 row 43 은 교차해 1덩어리
def runs_of(row):
    xs = np.where(row)[0]; out = []; s = None; p = None
    for x in xs:
        if s is None: s = x
        elif x > p + 1: out.append((s, p)); s = x
        p = x
    if s is not None: out.append((s, p))
    return out
r43_1 = runs_of(a1[43, :, 3] > 0); r43_2 = runs_of(a2[43, :, 3] > 0)
r44_1 = runs_of(a1[44, :, 3] > 0); r44_2 = runs_of(a2[44, :, 3] > 0)
check('0d. walk2(base_2) 반대 발 앞 교차: 상체(rows 0~40) 실루엣 동일 · row43 walk1 다리 2덩어리 ↔ walk2 교차 1덩어리 · row44 발 위치 반대',
      len(dys) > 0 and dys.min() >= 41 and np.array_equal(a1[:41, :, 3], a2[:41, :, 3])
      and len(r43_1) == 2 and len(r43_2) == 1 and r44_1 != r44_2,
      {'alpha_diff_rows': [int(dys.min()), int(dys.max())] if len(dys) else None, 'r43_1': r43_1, 'r43_2': r43_2, 'r44_1': r44_1, 'r44_2': r44_2})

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
    page.on('response', lambda r: statuses.append((r.status, r.url)))
    ev = lambda js: page.evaluate(js)

    page.goto(URL, wait_until='load'); page.wait_for_timeout(700)
    for _ in range(40):
        if ev("SL.Art.assetsStatus().ready"): break
        page.wait_for_timeout(150)

    # ---------- A. 버전 · UI = 커마 비활성 ----------
    html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
    check('A1. index.html 캐시 버전 ?v=20261229i 12곳 · 옛 h/g/f/e 0개', html.count(VER) == 12 and '?v=20261229h' not in html and '?v=20261229g' not in html and '?v=20261229f' not in html, html.count(VER))
    check('A2. 0.3v 표기 유지 · 타이틀/로고 · 「모험의 숲 RPG」', '<title>모험의 숲 RPG 0.3v</title>' in html and '모험의 숲 RPG' in page.inner_text('.logo') and '0.3v' in page.inner_text('#title-screen'))
    check('A3. 커스터마이징 UI 완전 제거: #customize-screen · #cz-hair · #cz-hairColor · #btn-customize · status-customize-btn · 「외형 변경」 0개',
          all(k not in html for k in ['customize-screen', 'cz-hair', 'cz-hairColor', 'btn-customize', 'status-customize-btn', '외형 변경'])
          and page.locator('#btn-customize').count() == 0 and page.locator('#customize-screen').count() == 0)
    ast = json.loads(ev("JSON.stringify(SL.Art.assetsStatus())"))
    check('A4. 에셋 로드 ready · failed 0', ast['ready'] and ast['failed'] == [] and ast['total'] >= 60, (ast['loaded'], ast['total']))
    meta = json.loads(ev("""JSON.stringify((() => { const R = SL.R14.look; return {
      poses: R.poses.map(p => ({w: p.w, h: p.h, ax: p.ax, ay: p.ay, hand: p.hand})),
      defaults: R.defaults, counts: R.counts,
      armor: { helmet: R.armor.helmet.map(a => a.map(r => r[0])), vest: R.armor.vest.map(a => a.map(r => r[0])), pants: R.armor.pants.map(a => a.map(r => r[0])), shoes: R.armor.shoes.map(a => a.map(r => r[0])) },
      artDef: SL.Art.lookDefaults(), engineDef: SL.Engine.LOOK_DEFAULT
    }; })())"""))
    check('A5. 포즈 메타 4포즈 19/26/26/35×48 · ay 48 · hand 주입 · armor 4포즈 · defaults hair 0 · counts hair 0 · Art/Engine 기본값 일치',
          [ (x['w'], x['h']) for x in meta['poses'] ] == EXPECT_SIZE and all(x['ay'] == 48 and len(x['hand']) == 2 for x in meta['poses'])
          and all(len(v) == 4 for v in meta['armor'].values()) and meta['defaults']['hair'] == 0 and meta['counts']['hair'] == 0
          and meta['artDef'] == meta['engineDef'] == meta['defaults'],
          ([(x['w'], x['h']) for x in meta['poses']], meta['defaults'], meta['counts']))

    # ---------- B. 새 게임 즉시 초록샘 마을 (외형 설정 창 없음) ----------
    page.click('#btn-new'); page.wait_for_timeout(900)
    s0 = json.loads(ev("JSON.stringify((() => ({ screen: __SLIME__.UI.screen(), modal: __SLIME__.UI.isModalOpen(), cz: __SLIME__.UI.isCustomizeOpen(), titleHidden: document.getElementById('title-screen').classList.contains('hidden'), hud: !document.getElementById('hud').classList.contains('hidden'), look: SL.Engine.getLook(), artLook: SL.Art.getHeroLook(), map: SL.Engine.getState().player.map, quests: SL.Engine.getState().quests.main, weapons: SL.Engine.getState().weapons.length }))())"))
    page.screenshot(path=f'{SHOTS}/r14i_direct_start_village.png')
    check('B1. [새 모험 시작] → 외형 설정 창 없이 곧바로 초록샘 마을 플레이 (screen game · 모달 false · 커마 false · 타이틀 숨김 · HUD 표시)',
          s0['screen'] == 'game' and s0['modal'] is False and s0['cz'] is False and s0['titleHidden'] and s0['hud'] and s0['map'] == 'town',
          s0)
    check('B2. 새 게임 기본 외형 고정 = hair 0(민머리) · eyes 1 · Art/Engine 동일 · 세이브 look 저장 · 무기 0 · 메인 0',
          s0['look']['hair'] == 0 and s0['look']['eyes'] == 1 and s0['artLook'] == s0['look'] and s0['weapons'] == 0 and s0['quests'] == 0
          and json.loads(ev("localStorage.getItem(SL.CFG.SAVE_KEY)"))['look']['hair'] == 0,
          (s0['look'], s0['artLook']))
    # 커마 열기 시도는 no-op
    ev("__SLIME__.UI.openCustomize('title'); __SLIME__.UI.openCustomize('game')"); page.wait_for_timeout(120)
    check('B3. openCustomize() 호출해도 아무 창도 열리지 않음(no-op) · #customize-screen DOM 없음',
          ev("__SLIME__.UI.isCustomizeOpen()") is False and page.locator('#customize-screen').count() == 0)
    # 상태 창 열기 → 외형 변경 버튼 없음
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()")
    page.keyboard.press('z'); page.wait_for_timeout(300)
    status_txt = page.inner_text('#modal-body')
    has_cz_btn = page.locator('#status-customize-btn').count()
    has_cz_text = ('외형 변경' in status_txt) or ('커마' in status_txt)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)
    check('B4. 상태 창(Z)에도 외형 변경/커마 버튼·문구 없음', has_cz_btn == 0 and not has_cz_text and page.locator('.status-cz-btn').count() == 0, (has_cz_btn, has_cz_text))

    # ---------- C. 얼굴/머리카락 레이어 덧그림 0 · 저장/원격 호환 ----------
    lay = json.loads(ev("""(() => {
      const A = SL.Art, D = A.lookDefaults();
      function grab(cv, w, h) { return cv.getContext('2d').getImageData(0, 0, w, h).data; }
      const out = { poses: [] };
      for (let i = 0; i < 4; i++) {
        const c0 = A.getLookCanvas(i, D, {});
        const d0 = grab(c0.canvas, c0.w, c0.h);
        // 기존 커마를 최대한 바꾼 look (hair 16 · eyes 4 · 눈썹 5 · 코 2 · 입 4 · 색 변경) 도 완전히 무시되어야 함
        const weird = Object.assign({}, D, { eyes: 4, brows: 5, nose: 2, mouth: 4, hair: 16, eyeColor: 4, browColor: 5, lipColor: 3, hairColor: 8 });
        const c1 = A.getLookCanvas(i, weird, { hideHair: false });
        const d1 = grab(c1.canvas, c1.w, c1.h);
        let diff = 0; for (let k = 0; k < d0.length; k++) if (d0[k] !== d1[k]) diff++;
        // base_N 파일 픽셀과 1:1 동일 (PAD 위치)
        const im = new Image(); im.src = 'assets/sprites/player/base_' + i + '.png';
        out.poses.push({ i: i, w: c0.w, h: c0.h, pad: c0.pad, diff: diff, canvasHash: d0.length });
      }
      // 점 눈 마커(시안/마젠타) 0개 · base_0 원본 눈 픽셀(어두운 갈색) 개수
      const c = A.getLookCanvas(0, D, {}); const d = grab(c.canvas, c.w, c.h);
      let cyan = 0, mag = 0, darkFace = 0;
      for (let y = c.pad + 9; y <= c.pad + 15; y++) for (let x = c.pad; x < c.pad + c.w - 2 * c.pad; x++) {
        const k = (y * c.w + x) * 4; if (d[k + 3] === 0) continue;
        if (d[k] === 0 && d[k + 1] === 255 && d[k + 2] === 255) cyan++;
        if (d[k] === 255 && d[k + 1] === 0 && d[k + 2] === 255) mag++;
        if (d[k] < 190 && d[k + 1] < 140 && d[k + 2] < 125) darkFace++;
      }
      out.marker = { cyan: cyan, mag: mag, darkFace: darkFace };
      return JSON.stringify(out);
    })()"""))
    # base 파일과 캔버스 1:1 비교는 브라우저에서 Image 로드 대기 필요 — 파이썬에서 직접 동일성 검증
    sameness = ev("""(() => {
      const A = SL.Art, D = A.lookDefaults(); let allOk = true;
      for (let i = 0; i < 4; i++) {
        const c = A.getLookCanvas(i, D, {}); const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data;
        const im = A._testBase ? A._testBase(i) : null;
        if (!im) return 'no-test-hook';
      }
      return 'ok';
    })()""")
    # 파이썬으로 base_N 픽셀을 직접 기대 캔버스에 배치해 비교하기 위해 캔버스 픽셀 추출
    canv = json.loads(ev("""(() => {
      const A = SL.Art, D = A.lookDefaults(); const out = [];
      for (let i = 0; i < 4; i++) {
        const c = A.getLookCanvas(i, D, {}); const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data;
        let r = ''; for (let k = 0; k < d.length; k += 4) r += (d[k + 3] > 0 ? '1' : '0') + (d[k+3] > 0 ? (d[k] + ',' + d[k+1] + ',' + d[k+2] + ';') : ';');
        out.push({ w: c.w, h: c.h, pad: c.pad, data: r });
      }
      return JSON.stringify(out);
    })()"""))
    base_match = True
    for i in range(4):
        cv = canv[i]; bw, bh = bases[i].size; a = np.array(bases[i])
        if (cv['w'], cv['h']) != (bw + 36, bh + 18): base_match = False; break
        # 캔버스 픽셀 파싱 대신 브라우저 캔버스를 PNG 로 받아 픽셀 비교
    pngs = ev("""(() => { const A = SL.Art, D = A.lookDefaults(); const out = []; for (let i = 0; i < 4; i++) out.push(A.getLookCanvas(i, D, {}).canvas.toDataURL('image/png')); return JSON.stringify(out); })()""")
    comp_eq = True
    for i, u in enumerate(json.loads(pngs)):
        comp = Image.open(__import__('io').BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGBA')
        pad = 18; exp = Image.new('RGBA', comp.size, (0, 0, 0, 0)); exp.paste(bases[i], (pad, pad))
        ca = np.array(comp); ea = np.array(exp)
        # 완전 투명 픽셀의 숨은 RGB는 캔버스가 0으로 정리하므로, 알파가 같고 보이는 픽셀의 RGBA가 모두 같은지 비교
        if not (np.array_equal(ca[:, :, 3], ea[:, :, 3]) and np.array_equal(ca[ca[:, :, 3] > 0], ea[ea[:, :, 3] > 0])): comp_eq = False
    check('C1. 기본 외형 합성 4포즈 = base_0~3 픽셀과 1:1 완전 동일 (PAD 18) · 얼굴/머리카락 커스텀 레이어 덧그림 0px',
          comp_eq, {'poses': [(x['i'], x['diff']) for x in lay['poses']]})
    check('C2. look 을 바꿔도(eyes 4·hair 16·눈썹/코/입/색 최대 변경) 합성 픽셀 diff 0 · 점 눈 마커(시안/마젠타) 0 · base_0 원본 점 눈 어두운 픽셀 4+',
          all(x['diff'] == 0 for x in lay['poses']) and lay['marker']['cyan'] == 0 and lay['marker']['mag'] == 0 and lay['marker']['darkFace'] >= 4,
          (lay['poses'], lay['marker']))
    # 예전 세이브(hair 16 · hairColor 7) 호환 — 오류 없이 무시하고 hair 0
    old = json.loads(ev("""(() => {
      const E = SL.Engine, A = SL.Art;
      const k = SL.CFG.SAVE_KEY; const s = JSON.parse(localStorage.getItem(k));
      s.look.hair = 16; s.look.hairColor = 7; s.look.eyes = 4; delete s.look.brows;
      localStorage.setItem(k, JSON.stringify(s));
      const loaded = E.loadGame();
      const art = A.getHeroLook();
      const look = E.getLook();
      // 다시 새 게임 상태로 복구
      E.newGame(); E.setLook(look); E.save();
      return JSON.stringify({ loaded: loaded, look: look, art: art, sanHair: E.sanitizeLook({ hair: 16 }).hair, sanNeg: E.sanitizeLook({ hair: -3 }).hair, san99: E.sanitizeLook({ hair: 99 }).hair });
    })()"""))
    check('C3. 예전 세이브(hair 16 · hairColor 7 · brows 없음)도 오류 없이 로드 → hair 0 고정 · sanitize(-3/16/99) 모두 hair 0',
          old['loaded'] is True and old['look']['hair'] == 0 and old['art']['hair'] == 0 and old['sanHair'] == 0 and old['sanNeg'] == 0 and old['san99'] == 0,
          (old['look'], old['art']))
    # 원격 플레이어 고정
    ru = json.loads(ev("""(() => { const out = []; for (const u of ['u1','u2','u3','someone-else']) out.push(SL.Art.lookForUid(u)); return JSON.stringify({ list: out, def: SL.Art.lookDefaults() }); })()"""))
    check('C4. 원격 플레이어 lookForUid(): 모든 uid 가 동일한 고정 외형(hair 0 · 랜덤 머리카락/얼굴 없음)',
          all(x == ru['def'] and x['hair'] == 0 for x in ru['list']), ru['list'][0])

    # ---------- D. 안전모 밀착 핏 + 보호구 4종 정렬 + 장비 눈 토글 ----------
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()")
    ev("""(() => { const E = SL.Engine; ['helmet','vest','pants','sneakers'].forEach(d => { const a = E.debug.grantArmor(d); E.debug.setEquipArmor(a.uid); }); E.debug.warp('town', 320); })()""")
    page.wait_for_timeout(300)
    stats0 = json.loads(ev("JSON.stringify({ hpMax: SL.Engine.playerStats().hpMax, atk: SL.Engine.playerStats().atk, movePct: SL.Engine.playerStats().movePct })"))
    page.keyboard.press('x'); page.wait_for_timeout(300)
    page.click('#eq-tab-armor'); page.wait_for_timeout(300)
    eyes = json.loads(ev("JSON.stringify([...document.querySelectorAll('[data-equip-eye]')].map(b => ({ key: b.dataset.equipEye, pressed: b.getAttribute('aria-pressed'), hasSvg: !!b.querySelector('svg') })))"))
    check('D1. 장비 창 보호구 탭 눈 모양 토글 4종(helmet·armor·pants·shoes · svg · aria-pressed=true) 유지',
          [e['key'] for e in eyes] == ['helmet', 'armor', 'pants', 'shoes'] and all(e['hasSvg'] and e['pressed'] == 'true' for e in eyes), eyes)
    # 보호구 4종 4포즈 시각/정렬
    arm = json.loads(ev("""(() => {
      const A = SL.Art, D = A.lookDefaults();
      const out = [];
      function stats(c) {
        const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data; const r = {};
        let y0 = 99, y1 = -1, x0 = 999, x1 = -999; let yellow = 0, orange = 0, yellowStripe = 0, navy = 0, navyLt = 0, white = 0, red = 0, ol = 0;
        for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
          const i = (y * c.w + x) * 4; if (d[i + 3] === 0) continue;
          const px = x - c.pad, py = y - c.pad; const R = d[i], G = d[i + 1], B = d[i + 2];
          if (R === 255 && G === 210 && B === 63) { yellow++; y0 = Math.min(y0, py); y1 = Math.max(y1, py); x0 = Math.min(x0, px); x1 = Math.max(x1, px); }
          if (R === 240 && G === 122 && B === 26) orange++;
          if (R === 255 && G === 224 && B === 102) yellowStripe++;
          if (R === 63 && G === 90 && B === 138) navy++;
          if (R === 91 && G === 124 && B === 176) navyLt++;
          if ((R === 255 && G === 255 && B === 255) || (R === 242 && G === 242 && B === 242)) white++;
          if (R === 226 && G === 80 && B === 60) red++;
          if (R === 35 && G === 33 && B === 44) ol++;
        }
        return { yellow, yellowStripe, orange, navy, navyLt, white, red, ol, helmY: [y0, y1], helmX: [x0, x1] };
      }
      for (let pi = 0; pi < 4; pi++) {
        const bare = A.getLookCanvas(pi, D, {});
        const helm = A.getLookCanvas(pi, D, { armor: { head: {} } });
        const full = A.getLookCanvas(pi, D, { armor: { head: {}, body: {}, legs: {}, feet: {} } });
        const bd = bare.canvas.getContext('2d').getImageData(0, 0, bare.w, bare.h).data;
        const fd = full.canvas.getContext('2d').getImageData(0, 0, full.w, full.h).data;
        let xmin = 999, xmax = -999, bxmin = 999, bxmax = -999;
        for (let y = 0; y < full.h; y++) for (let x = 0; x < full.w; x++) {
          const i = (y * full.w + x) * 4;
          if (fd[i + 3] > 0) { xmin = Math.min(xmin, x); xmax = Math.max(xmax, x); }
          if (bd[i + 3] > 0) { bxmin = Math.min(bxmin, x); bxmax = Math.max(bxmax, x); }
        }
        out.push({ pose: pi, helm: stats(helm), full: stats(full), bareW: bxmax - bxmin + 1, armorW: xmax - xmin + 1, bareX: [bxmin - bare.pad, bxmax - bare.pad], armorX: [xmin - bare.pad, xmax - bare.pad] });
      }
      return JSON.stringify(out);
    })()"""))
    ok_arm = True; arm_det = []
    for x in arm:
        h = x['helm']; f = x['full']
        d = {'p': x['pose'], 'helmY': h['helmY'], 'helmX': h['helmX'], 'y1': h['yellow'], 'o': f['orange'], 'n': f['navy'], 'w': f['white'], 'r': f['red']}
        arm_det.append(d)
        if not (h['yellow'] >= 24 and h['yellowStripe'] >= 6 and 0 <= h['helmY'][0] and h['helmY'][1] <= 7 and h['helmY'][1] - h['helmY'][0] >= 4
                and f['orange'] >= 20 and (f['navy'] + f['navyLt']) >= 30 and f['white'] >= 4 and f['red'] >= 1
                and x['armorX'][0] >= x['bareX'][0] - 1 and x['armorX'][1] <= x['bareX'][1] + 1): ok_arm = False
    check('D2. 보호구 4종 4포즈: 안전모 yellow 24+·rows 0~7 만(옆면 띠 0) · 조끼 orange 20+ · 바지 navy 30+ · 운동화 white/red · 실루엣 밖으로 안 튀어나감',
          ok_arm, arm_det)
    # 눈 토글 헬멧 숨김
    page.click('[data-equip-eye="helmet"]'); page.wait_for_timeout(250)
    hid = json.loads(ev("JSON.stringify({ hid: SL.Engine.equipHidden(), eqHead: !!SL.Engine.equippedArmor('head'), vis: SL.Engine.armorVisuals().head })"))
    check('D3. 안전모 눈 클릭(숨김): equipHidden.helmet=true · 장착 유지 · armorVisuals.head=null(외형만 숨김)',
          hid['hid']['helmet'] is True and hid['eqHead'] and hid['vis'] is None, hid)
    px_hidden = json.loads(ev("""(() => {
      const A = SL.Art, E = SL.Engine;
      const c = A.getLookCanvas(0, E.getLook(), { armor: E.armorVisuals() });
      const d = c.canvas.getContext('2d').getImageData(0, 0, c.w, c.h).data; let helm = 0, orange = 0, navy = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] === 0) continue; const py = Math.floor(i / 4 / c.w) - c.pad;
        if (py <= 13) { const R = d[i], G = d[i+1], B = d[i+2]; if ((R === 255 && G === 210 && B === 63) || (R === 255 && G === 224 && B === 102) || (R === 229 && G === 184 && B === 50)) helm++; }
        if (d[i] === 240 && d[i + 1] === 122 && d[i + 2] === 26) orange++;
        if (d[i] === 63 && d[i + 1] === 90 && d[i + 2] === 138) navy++;
      }
      return JSON.stringify({ helm: helm, orange: orange, navy: navy });
    })()"""))
    stats1 = json.loads(ev("JSON.stringify({ hpMax: SL.Engine.playerStats().hpMax, atk: SL.Engine.playerStats().atk, movePct: SL.Engine.playerStats().movePct })"))
    check('D4. 안전모 숨김 → 모자 0px(민머리·점 눈 복원) · 조끼/바지 외형 유지 · 스탯 완전 불변',
          px_hidden['helm'] == 0 and px_hidden['orange'] >= 20 and px_hidden['navy'] >= 30 and stats1 == stats0, (px_hidden, stats0, stats1))
    page.click('[data-equip-eye="helmet"]'); page.wait_for_timeout(250)
    check('D5. 안전모 눈 재클릭 → equipHidden 전부 false · armorVisuals 4/4 복귀 · 스탯 불변',
          ev("SL.Engine.equipHidden()") == {'helmet': False, 'armor': False, 'pants': False, 'shoes': False}
          and len(json.loads(ev("JSON.stringify(SL.Engine.armorVisuals())")).values()) == 4
          and json.loads(ev("JSON.stringify({ hpMax: SL.Engine.playerStats().hpMax, atk: SL.Engine.playerStats().atk, movePct: SL.Engine.playerStats().movePct })")) == stats0)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)

    # ---------- E. 원형 보호막(66×66px) · 손 소켓 · 막대기 ----------
    ev("(() => { const P = SL.Engine.P; P.shieldUntil = Date.now() + 6000; })()")
    bub = json.loads(ev("JSON.stringify((() => { const g = SL.Render.shieldBubbleGeom(SL.Engine.P, 0.25); const E = SL.Engine; const sx = Math.round(E.P.x - Math.round(E.rt.cam.x)); return { g, sx, footY: Math.round(E.P.y) }; })())"))
    d1 = bub['g']['r'] * 2
    bub2 = json.loads(ev("JSON.stringify((() => { const g = SL.Render.shieldBubbleGeom(SL.Engine.P, 1.8); return g; })())"))
    check('E1. 보호막 = 정원 · 중심 = footY-26 · 반지름 32~33 (지름 64~66px) · 펄스 최대 66px',
          bub['g']['cy'] == bub['footY'] - 26 and 32 <= bub['g']['r'] <= 33 and 32 <= bub2['r'] <= 33 and max(d1, bub2['r'] * 2) == 66,
          (bub['g'], bub2['r']))
    # 실제 캔버스 diff 바운딩 박스가 정원인지
    ring = json.loads(ev("""(async () => {
      const E = SL.Engine, P = E.P; const cv = document.getElementById('game'); const x = cv.getContext('2d');
      async function raf() { await new Promise(r => requestAnimationFrame(() => r())); }
      function snap() { const d = x.getImageData(0, 0, cv.width, cv.height).data; const out = new Uint8ClampedArray(d.length); out.set(d); return out; }
      E.P.shieldUntil = 0; await raf(); await raf(); const a = snap();
      E.P.shieldUntil = Date.now() + 9000; await raf(); await raf(); const b = snap();
      const sx = Math.round(P.x - Math.round(E.rt.cam.x)), footY = Math.round(P.y);
      let minx = 9999, maxx = -1, miny = 9999, maxy = -1, n = 0;
      for (let y = 0; y < cv.height; y++) for (let xx = 0; xx < cv.width; xx++) {
        const i = (y * cv.width + xx) * 4; const df = Math.abs(a[i]-b[i]) + Math.abs(a[i+1]-b[i+1]) + Math.abs(a[i+2]-b[i+2]) + Math.abs(a[i+3]-b[i+3]);
        if (df > 6) { n++; minx = Math.min(minx, xx); maxx = Math.max(maxx, xx); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
      }
      return JSON.stringify({ n, minx, maxx, miny, maxy, sx, footY });
    })()"""))
    rw = ring['maxx'] - ring['minx'] + 1; rh = ring['maxy'] - ring['miny'] + 1
    rcx = (ring['minx'] + ring['maxx']) / 2; rcy = (ring['miny'] + ring['maxy']) / 2
    check('E2. 실제 캔버스 픽셀 diff: 보호막 바운딩 박스 정원(가로≈세로 60~70px) · 중심≈(플레이어 x, footY-26)',
          ring['n'] > 150 and abs(rw - rh) <= 5 and 60 <= rw <= 70 and abs(rcx - ring['sx']) <= 2.5 and abs(rcy - (ring['footY'] - 26)) <= 2.5,
          {'bbox': (rw, rh), 'center': (rcx, rcy), 'expect': (ring['sx'], ring['footY'] - 26), 'n': ring['n']})
    ev("SL.Engine.P.shieldUntil = 0"); page.wait_for_timeout(120)

    sock = json.loads(ev("""(() => {
      const A = SL.Art;
      const P = { x: 32, y: 54, facing: 1, moving: false, onGround: true, animT: 0 };
      return JSON.stringify({
        idle: A.getHandSocket(P, 1.0, 0, 0),
        walk1: A.getHandSocket(Object.assign({}, P, { moving: true, animT: 0.14 }), 1.0, 0, 0),
        walk2: A.getHandSocket(Object.assign({}, P, { moving: true, animT: 0.24 }), 1.0, 0, 0),
        atkA: A.getHandSocket(P, 1.0, 0.20, 0), atkB: A.getHandSocket(P, 1.0, 0.10, 0), skl: A.getHandSocket(P, 1.0, 0, 0.40),
        flip: A.getHandSocket(Object.assign({}, P, { facing: -1 }), 1.0, 0, 0), air: A.getHandSocket(Object.assign({}, P, { onGround: false }), 1.0, 0, 0),
        poses: SL.R14.look.poses.map(p => p.hand),
      });
    })()"""))
    poses = sock['poses']
    exp_hands = [[7.91, -15.5], [8.98, -16.5], [8.98, -16.5], [20.7, -24.5]]
    check('E3. 손 소켓 = 새 48px 베이스 오른손 좌표: idle(7.91,-15.5) · walk1/2(8.98,-16.5) · attack(20.7,-24.5) — poses[i].hand 와 일치',
          all(abs(poses[i][0] - exp_hands[i][0]) < 1e-9 and abs(poses[i][1] - exp_hands[i][1]) < 1e-9 for i in range(4))
          and abs(sock['idle']['x'] - poses[0][0]) < 1e-9 and abs(sock['idle']['y'] - poses[0][1]) < 1e-9
          and sock['walk1']['pose'] == 2 and abs(sock['walk1']['x'] - poses[2][0]) < 1e-9 and abs(sock['walk1']['y'] - poses[2][1]) < 1e-9
          and sock['walk2']['pose'] == 1 and abs(sock['walk2']['x'] - poses[1][0]) < 1e-9 and abs(sock['walk2']['y'] - (poses[1][1] - 1)) < 1e-9
          and sock['atkA']['pose'] == 3 and abs(sock['atkA']['x'] - poses[3][0]) < 1e-9 and abs(sock['atkA']['y'] - poses[3][1]) < 1e-9,
          (poses, sock['idle']['x'], sock['walk1']['x'], sock['atkA']['x']))
    check('E4. 모션 규칙 유지: idle len13 · 걷기 pose 1↔2 len13 · 공격 len14→17 회전 Δ>1rad · 스킬 glow len15 · 점프 len13 · 반전 x 부호',
          sock['idle']['motion'] == 'idle' and sock['idle']['len'] == 13 and sock['walk1']['motion'] == 'walk' and sock['walk2']['motion'] == 'walk'
          and {sock['walk1']['pose'], sock['walk2']['pose']} == {1, 2}
          and sock['atkA']['len'] == 14 and sock['atkB']['len'] == 17 and abs(sock['atkB']['angle'] - sock['atkA']['angle']) > 1.0
          and sock['skl']['glow'] is True and sock['skl']['len'] == 15 and sock['air']['len'] == 13 and abs(sock['flip']['x'] + sock['idle']['x']) < 1e-9)
    tr = json.loads(ev("""(() => {
      const A = SL.Art, look = A.lookDefaults();
      function draw(weapon, P, t, atk) { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        A.drawPlayer(x, P, t, weapon, atk || 0, 0, 0, false, 0, look, null); const r = A.getWeaponTrace(); return r ? { defId: r.defId, renderer: r.renderer, socket: r.socket, from: r.from, to: r.to } : null; }
      const P = { x: 64, y: 110, facing: 1, moving: false, onGround: true, animT: 0 };
      return JSON.stringify({ sIdle: draw({ defId: 'STICK' }, P, 1.0, 0), sAtk: draw({ defId: 'STICK' }, P, 1.0, 0.10),
        expIdle: A.getHandSocket(P, 1.0, 0, 0), expAtk: A.getHandSocket(P, 1.0, 0.10, 0) });
    })()"""))
    e0 = tr['expIdle']
    exp_tx = 64 + e0['x'] + math.cos(e0['angle']) * e0['len']; exp_ty = 110 + e0['y'] + math.sin(e0['angle']) * e0['len']
    check('E5. 장착 막대기: default-stick · 손 소켓 (64+x,110+y) → tip = 소켓+len(cosθ,sinθ) · 공격 프레임도 같은 소켓',
          tr['sIdle']['defId'] == 'STICK' and tr['sIdle']['renderer'] == 'default-stick'
          and abs(tr['sIdle']['from']['x'] - (64 + e0['x'])) < 1e-6 and abs(tr['sIdle']['from']['y'] - (110 + e0['y'])) < 1e-6
          and abs(tr['sIdle']['to']['x'] - exp_tx) < 1e-6 and abs(tr['sIdle']['to']['y'] - exp_ty) < 1e-6
          and abs(tr['sAtk']['from']['x'] - (64 + tr['expAtk']['x'])) < 1e-6, (tr['sIdle']['to'], exp_tx, exp_ty))

    # ---------- F. 회귀: 0.3v · 스누즈 · 강화창 등급순 · 초상화 반전 · 우하단 대화 버튼 없음 ----------
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()")
    ev("(() => { const E = SL.Engine; ['head','body','legs','feet'].forEach(sl => E.unequipArmor(sl)); E.setLook(SL.Art.lookDefaults()); E.debug.warp('town', 300); })()")
    page.wait_for_timeout(200)
    reg = json.loads(ev("""JSON.stringify((() => {
      return {
        ver: SL.CFG.PROVISIONAL.GAME_VERSION, full: SL.CFG.PROVISIONAL.GAME_FULL,
        snoozeMap: SL.World.NPCS.snooze.map, snoozeX: SL.World.NPCS.snooze.x,
        snoozeInTown: (SL.World.MAP_DATA.town.npcs || []).includes('snooze'), snoozeInMeadow: (SL.World.MAP_DATA.meadow.npcs || []).includes('snooze'),
        talkBtn: document.querySelectorAll('#npc-talk-btn, #btn-npc-talk, [data-dialogue-open]').length,
        dockText: document.getElementById('bottom-dock') ? document.getElementById('bottom-dock').innerText : ''
      };
    })())"""))
    check('F1. 0.3v 유지(GAME_VERSION 0.3v · GAME_FULL 모험의 숲 RPG 0.3v) · 스누즈 초록샘 마을 1-1 포탈 앞(x=912 · town.npcs 포함 · meadow.npcs 없음) · 우하단 대화 버튼 0',
          reg['ver'] == '0.3v' and reg['full'] == '모험의 숲 RPG 0.3v' and reg['snoozeMap'] == 'town' and reg['snoozeX'] == 912 and reg['snoozeInTown'] and not reg['snoozeInMeadow'] and reg['talkBtn'] == 0
          and '대화' not in reg['dockText'], reg)
    # 강화창 기본 등급순 — 브론 대장간 or 장비 창의 정렬 기본값
    page.keyboard.press('x'); page.wait_for_timeout(250)
    sorts = page.locator('[data-eq-sort]').all_inner_texts()
    active_sort = ev("document.querySelector('[data-eq-sort][aria-pressed=\"true\"]') ? document.querySelector('[data-eq-sort][aria-pressed=\"true\"]').innerText : ''")
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)
    check('F2. 장비/강화창 정렬 버튼 등급순 우선 유지', sorts == ['등급순', '강화순', '획득순', '가나다'] and ('등급순' in active_sort), (sorts, active_sort))
    # 대화 초상화 반전 — 마커스를 가까이서 대화 열기
    ev("SL.Engine.debug.warp('town', 112)"); page.wait_for_timeout(300)
    page.click('#game'); page.wait_for_timeout(500)
    pimg = json.loads(ev("JSON.stringify((() => { const im = document.getElementById('dialogue-portrait'); if (!im) return null; return { tag: im.tagName, src: im.getAttribute('src'), nw: im.naturalWidth, fit: getComputedStyle(im).objectFit, tf: getComputedStyle(im).transform }; })())"))
    check('F3. 대화 초상화: <img> 중도트 PNG 로드 · object-fit contain · 좌우 반전 scaleX(-1) 유지',
          pimg is not None and pimg['tag'] == 'IMG' and pimg['nw'] > 0 and (pimg['src'] or '').startswith('assets/portraits/') and pimg['fit'] == 'contain' and pimg['tf'] == 'matrix(-1, 0, 0, 1, 0, 0)', pimg)
    ev("__SLIME__.UI.endDialogue(); __SLIME__.UI.closeModal()"); page.wait_for_timeout(100)

    # ---------- G. 대표 스크린샷 ----------
    # G1. 인게임 초록샘 마을 — 브론·알데릭 사이 플레이어
    ev("""(() => { const E = SL.Engine; ['head','body','legs','feet'].forEach(sl => E.unequipArmor(sl)); ['helmet','armor','pants','shoes'].forEach(k => E.setEquipHidden(k, false)); E.setLook(SL.Art.lookDefaults()); E.debug.warp('town', 314); E.rt.floats.length = 0; E.rt.fx.length = 0; E.P.facing = 1;
      const t = document.getElementById('title-screen'); if (t) t.classList.add('hidden'); __SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue();
      const tt = document.getElementById('toast'); if (tt) tt.classList.add('hidden'); })()""")
    page.wait_for_timeout(1800)
    ev("(() => { const E = SL.Engine; E.getState().player.hp = E.playerStats().hpMax; E.rt.floats.length = 0; })()"); page.wait_for_timeout(250)
    page.screenshot(path=f'{SHOTS}/r14i_npc_in_game.png')
    # G2. 2x DPR 확대 — 민머리·점 눈 & 안전모+보호구 4종
    state = ctx.storage_state()
    ctx2 = b.new_context(viewport={'width': 1280, 'height': 720}, device_scale_factor=2, storage_state=state)
    p2 = ctx2.new_page(); p2.goto(URL, wait_until='load'); p2.wait_for_timeout(900)
    p2.click('#btn-continue'); p2.wait_for_timeout(600)
    p2.evaluate("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); p2.wait_for_timeout(200)
    for _ in range(30):
        if p2.evaluate("SL.Art.assetsStatus().ready"): break
        p2.wait_for_timeout(200)
    p2.evaluate("SL.Engine.debug.warp('town', 314)"); p2.wait_for_timeout(500)
    p2.evaluate("(() => { const E = SL.Engine; E.getState().player.hp = E.playerStats().hpMax; E.rt.floats.length = 0; const tt = document.getElementById('toast'); if (tt) tt.classList.add('hidden'); })()"); p2.wait_for_timeout(200)

    def zclip(pg, px=40, up=62, w=80, h=70):
        info = pg.evaluate("""(() => { const r = document.getElementById('game').getBoundingClientRect(); const W = SL.CFG.VIEW.W; const P = SL.Engine.P; const k = r.width / W; const cx = (P.x - Math.round(SL.Engine.rt.cam.x)) * k + r.x; const cy = SL.World.GY * k + r.y; return { x: cx, y: cy, k: k }; })()""")
        return {'x': max(0, info['x'] - px * info['k']), 'y': max(0, info['y'] - up * info['k']), 'width': w * info['k'], 'height': h * info['k']}
    p2.screenshot(path=f'{SHOTS}/r14i_face_clean_zoom.png', clip=zclip(p2))
    p2.evaluate("""(() => { const E = SL.Engine; ['helmet','vest','pants','sneakers'].forEach(d => { const a = E.debug.grantArmor(d); E.debug.setEquipArmor(a.uid); }); E.debug.warp('town', 314); E.rt.floats.length = 0; E.rt.fx.length = 0; })()""")
    p2.wait_for_timeout(500)
    p2.evaluate("(() => { const E = SL.Engine; E.getState().player.hp = E.playerStats().hpMax; E.rt.floats.length = 0; const tt = document.getElementById('toast'); if (tt) tt.classList.add('hidden'); })()"); p2.wait_for_timeout(250)
    p2.screenshot(path=f'{SHOTS}/r14i_helmet_fit_zoom.png', clip=zclip(p2))
    ctx2.close()
    ev("""(() => { const E = SL.Engine; ['head','body','legs','feet'].forEach(sl => E.unequipArmor(sl)); E.setLook(SL.Art.lookDefaults()); E.save(); })()""")
    page.wait_for_timeout(200)

    # G3. NPC 나란히 8배 비교 — bron·alderic·sylvia·snooze·guard + player idle/walk1/walk2/attack/helmet/armor4
    cmp_data = ev("""(async () => {
      const names = ['bron','alderic','sylvia','snooze_stand','guard'];
      const load = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
      const npcs = []; for (const n of names) npcs.push(await load('assets/sprites/' + n + '.png'));
      const look = SL.Art.lookDefaults();
      const poses = [0,1,2,3].map(pi => SL.Art.getLookCanvas(pi, look, {}));
      const helm = SL.Art.getLookCanvas(0, look, { armor: { head: {} } });
      const full = SL.Art.getLookCanvas(0, look, { armor: { head: {}, body: {}, legs: {}, feet: {} } });
      const items = [];
      npcs.forEach((n, i) => items.push({ img: n, w: n.width, h: n.height, ax: n.width / 2, ay: n.height, label: ['bron','alderic','sylvia','snooze','guard'][i] }));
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
    open(f'{SHOTS}/r14i_npc_size_compare.png', 'wb').write(base64.b64decode(cmp_data.split(',')[1]))

    # ---------- H. 콘솔·요청·스크린샷 ----------
    bad = [s for s in statuses if s[0] >= 400]
    check('H1. 콘솔 에러 0', len(errors) == 0, errors[:4])
    check('H2. 실패 요청 0 (requestfailed 0 · HTTP 4xx/5xx 0)', len(fails) == 0 and len(bad) == 0, (fails[:3], bad[:3]))
    sizes = {n: (os.path.getsize(f'{SHOTS}/{n}.png') if os.path.isfile(f'{SHOTS}/{n}.png') else 0) for n in SHOT_NAMES}
    check('H3. 대표 스크린샷 5장 저장 (npc_size_compare · npc_in_game · face_clean_zoom · helmet_fit_zoom · direct_start_village)',
          all(v > 6000 for v in sizes.values()), sizes)
    b.close()

pass_n = sum(1 for _, ok, _ in results if ok)
print(f'\n==== ROUND 14i RESULT: {pass_n} / {len(results)} PASS ====')
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_round14i.json'), 'w', encoding='utf-8') as f:
    json.dump([{'name': n, 'ok': ok, 'extra': e} for n, ok, e in results], f, ensure_ascii=False, indent=1)
sys.exit(0 if pass_n == len(results) else 1)
