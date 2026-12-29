#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2026-12-29 라운드 14n (?v=20261229n) 검증

 1. 플레이어 측면(옆모습) 8비트 전환 (js/art.js · drawUnderwearHero / drawFrontArm / drawPlayer)
    · 오른쪽을 바라보는 측면 두상(눈 1개 · 코 돌출 · 뒤통수 머리카락) · f<0 자동 좌우 반전
    · 흰 U넥 민소매 란닝구(#f7f6f2/#ffffff/#d8d5cc) + 파란·흰 세로 줄무늬 반바지(#5b9be8/#f0f6ff) + 갈색 부츠 유지
    · 목-어깨 검은 가로 끊김 없음 · 얇은 앞팔 1개(+뒷팔 1px) · 걷기 시 양발이 앞뒤로 교차
    · 필수 스크린샷 r14n_player_side_walk_zoom.png (서기 + 걷기 2프레임 + 반대 방향 10배)
 2. 마을 NPC 4인 정면 각자 포즈 (js/art.js · drawNpcPose — 24×28 그리드, 스누즈는 drawSnooze 그대로)
    · 마커스 = 한 손으로 칼자루를 잡고 칼을 몸 옆에 세운 기사 대장
    · 브론 = 망치를 어깨 위로 걸친 대장장이 + 가죽 앞치마 + 민머리 검은 수염
    · 알데릭 = 초록 두건 + 갈색 돈주머니(금화·금끈)를 양손으로 가슴 앞에
    · 실비아 = 마녀 모자 + 파란 물약 플라스크(반짝임) + 분홍 물약병
    · 필수 스크린샷 r14n_npc_5_front_poses_zoom.png (NPC 5인 10배 나란히)
 3. 초록샘 마을 폭 640(40×16) · 비균일 여유 배치
    · 스폰·부활 44 · 마커스 118 · 브론 218 · 알데릭 336 · 실비아 432 · 스누즈 562 · 1-1 포탈 621~637
    · 간격 74·100·118·96·130 (고정 72 금지) · 이름표·히트박스 겹침 0 · 집·텐트 없음(꽃·풀·표지판만)
    · 필수 스크린샷 r14n_village_spaced.png (640px 마을 전체 합성 — 2패널)
 4. 14l/14m 기능 보존: 실비아 기본 문구 · HP=0 사망 5중 방어 · 우하단 대화 버튼 없음 · 강화창 등급순 ·
    장비 눈 토글 · 정원형 보호막(36×36) · BGM 2곡 · index.html ?v=20261229n (10곳)
"""
import functools, http.server, os, socketserver, threading, json, re, sys, base64, io
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
VER = '?v=20261229n'
results = []


def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))


# ============================================================
# 0. 정적 파일 검사
# ============================================================
index_html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
js_src = {f: open(os.path.join(ROOT, 'js', f), encoding='utf-8').read() for f in sorted(os.listdir(os.path.join(ROOT, 'js'))) if f.endswith('.js')}
art = js_src['art.js']; ui = js_src['ui.js']; world = js_src['world.js']; eng = js_src['engine.js']; cfg = js_src['config.js']; rnd = js_src['render.js']
readme = open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read()

check('A1. index.html 캐시 쿼리 ?v=20261229n 10곳 · 이전 m 0곳 · 버전 0.2v',
      index_html.count(VER) == 10 and '?v=20261229m' not in index_html and '<title>모험의 숲 RPG 0.2v</title>' in index_html,
      index_html.count(VER))

uw_block = art[art.index('라운드 14n: 플레이어 측면(옆모습)'):art.index('  /* 16×28 그리드 도트 인체')]
check('A2. drawUnderwearHero 측면 전용 렌더러 — 측면 두상(코 돌출 P(13, 6, 1, 2, OUT) · 눈 1개) · f<0 반전 P() · 전면 두 눈 패턴 제거',
      '측면(옆모습) 8비트 렌더러' in uw_block and 'P(13, 6, 1, 2, OUT);' in uw_block and 'P(10, 6, 1, 1, c.eye);' in uw_block
      and "P(9, 5, 2, 3, '#ffffff'); P(13, 5, 2, 3, '#ffffff');" not in uw_block
      and 'Math.round(footY) - GH + (o.bob || 0)' in uw_block and 'f > 0 ? X0 + c0 : X0 + GW - c0 - w' in uw_block
      and 'let farCol = 5, nearCol = 8, farLift = 0;' in uw_block and 'farCol = 4; nearCol = 9;' in uw_block and 'farCol = 9; nearCol = 4;' in uw_block)
check('A3. 앞팔(drawFrontArm) 측면 어깨 10열 15행 · drawPlayer 측면 손 좌표(hc 10/hr 20 · 걷기 ±1 스윙 · 점프 12/17)',
      'const c0 = 10, r0 = 15;' in art
      and 'let hc = c.underwear ? 10.0 : 12.5, hr = (c.underwear ? 20.0 : 19.5) + bob' in art
      and 'if (c.underwear) { hc = 10.0 + (step === 1 ? 1 : step === 2 ? -1 : 0); hr = 20.0 + bob; }' in art
      and 'if (c.underwear) { hc = 12.0; hr = 17.0; }' in art)
pose_block = art[art.index('function drawNpcPose'):art.index('  function drawNpc(ctx, look, x, footY, t, opt) {')]
check('A4. drawNpcPose 정면 포즈 4인 — 마커스 검(#d8e4ee 강철·금 가드) · 브론 망치(#8a8f9a)·앞치마(#8a6a4a) · 알데릭 돈주머니(#8a5a2a·금화) · 실비아 플라스크(#4f9fe8·#ff6fb0) · 스누즈는 drawSnooze 그대로',
      'function drawNpcPose(ctx, look, x, footY, t)' in art and 'function npcLimb(r, pts, fill, shade)' in art
      and "if (look === 'weapon') {" in pose_block and "if (look === 'smith') {" in pose_block and "if (look === 'loot') {" in pose_block
      and "const T = '#d8e4ee'" in pose_block and "const H_s = '#8a8f9a'" in pose_block and "const A = '#8a6a4a'" in pose_block
      and "const bag = '#8a5a2a'" in pose_block and "const Bl = '#4f9fe8'" in pose_block and "const Pk = '#ff6fb0'" in pose_block
      and "if (look === 'snooze') { drawSnooze(ctx, x, footY, t, !!(opt && opt.stand)); return; }" in art
      and "if (look === 'weapon' || look === 'smith' || look === 'loot' || look === 'potion') { drawNpcPose(ctx, look, x, footY, t); return; }" in art
      and "const c = NPC_LOOKS[look] || NPC_LOOKS.villager;\n    drawChibi(ctx, x, footY, 1, c," in art
      and "drawNpcPose: function" not in art and 'drawNpcPose' in art[art.index('global.SL.Art = {'):])
wx = {k: int(re.search(r"id: '%s', name: '[^']+', role: '[^']+', x: (\d+)" % k, world).group(1)) for k in ['weapon_merchant', 'blacksmith', 'loot_merchant', 'potion_merchant', 'snooze']}
xs = [wx['weapon_merchant'], wx['blacksmith'], wx['loot_merchant'], wx['potion_merchant'], wx['snooze']]
gaps = [xs[i + 1] - xs[i] for i in range(4)]
check('A5. world.js — 마커스 118 · 브론 218 · 알데릭 336 · 실비아 432 · 스누즈 562 (비균일 간격 74·100·118·96·130 — 고정 72 아님 · 모두 70 이상)',
      xs == [118, 218, 336, 432, 562] and gaps == [100, 118, 96, 130] and all(g >= 70 for g in gaps) and len(set(gaps)) == 4
      and "role: 'snooze', x: 562, look: 'snooze', map: 'town'" in world and '고정 72px' in world,
      (xs, gaps))
check('A6. config.js — town 폭 40*16 = 640 (옛 30*16 제거) · engine.js — 스폰·부활 44 (초기 3곳) · 초원→마을 도착 dest.w - 60 = 580 · 스누즈 ±22/66 유지',
      "town:   { id: 'town',   name: PROVISIONAL.TOWN_NAME,  short: '마을',  w: 40 * 16, safe: true }" in cfg and '30 * 16' not in cfg
      and 'townSpawnX: 44,' in eng and "enterMap('town', 44, { silent: true, facing: 1 });" in eng
      and eng.count("map: 'town', x: 44, facing: 1") == 2
      and "if (pt.to === 'town') enterX = dest.w - 60;" in eng
      and 'if (Math.abs(P.x - n.x) <= 22) {' in eng and 'if (Math.abs(P.x - n.x) >= 66) rt.snoozeArmed = true;' in eng)
town_block = art[art.index('function drawTownDecor'):art.index('function drawFieldDecor')]
town_code = re.sub(r'/\*.*?\*/', '', town_block, flags=re.S)
check('A7. drawTownDecor — 640px 전체에 바닥 꽃 17포기·풀숲 14포기·입구 표지판·포탈 옆 반짝임(600~605)만 · 집/텐트/건물 없음(drawHouse 없음)',
      'for (let i = 0; i < 17; i++)' in town_code and 'for (let i = 0; i < 14; i++)' in town_code
      and 'drawFlower(' in town_code and 'R(ctx, 600, GY - 24, 3, 3' in town_code and 'function drawHouse' not in art and 'drawHouse(' not in town_code
      and 'drawTree' not in town_code and '천막' not in town_code and '가판대' not in town_code)
check('A8. README 라운드 14n 기록 · ?v=20261229n',
      '라운드 14n' in readme and '?v=20261229n' in readme)

# 14l / 14m 기능 보존 정적
check('A9. 이전 기능 보존 — HERO underwear:true · 실비아 원래 기본 문구 · HP=0 사망 방어 5중 · 우하단 대화 버튼 없음 · 강화창 등급순 · 장비 눈 토글 · 정원형 보호막(cyOff -14 · rBase 17) · BGM 2곡 · SNOOZE_PAL',
      'underwear: true,' in art
      and "tank: '#f7f6f2', tankHi: '#ffffff', tankDk: '#d8d5cc'" in art and "stripeBlue: '#5b9be8', stripeWhite: '#f0f6ff'" in art
      and "greet: ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?']" in world and "bye: '방문해 주셔서 감사합니다! 또 오세요~'" in world
      and 'if (rt.death || i >= rt.projectiles.length) return;' in eng and 'if (!rt.death && state.player.hp <= 0) onPlayerDeath();' in eng
      and '} catch (e) {' in js_src['main.js'] and 'if (!(state.player.hp > 0)) state.player.hp' in eng
      and 'btn-talk' not in index_html and 'btn-talk' not in ui and 'btnTalk' not in ui
      and 'SHIELD_BUBBLE = { cyOff: -14, rBase: 17 }' in rnd
      and "if (m === 4 && !st.quests.mainDone[4] && !st.flags.sylviaM5Intro)" in ui
      and "navy: '#2f568a', navyHi: '#4a78b5', navyDk: '#1e3759'" in art and "beard: '#cfd6e0', beardHi: '#eef2f7'" in art
      and sorted(os.listdir(os.path.join(ROOT, 'assets', 'audio'))) == ['bgm_green_spring_village.mp3', 'bgm_king_slime_boss.mp3'])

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

errors, fails, statuses, reqs = [], [], [], []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('request', lambda r: reqs.append(r.url))
    page.on('response', lambda r: (statuses.append((r.status, r.url)), fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None))
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))
    shot = lambda n, **kw: page.screenshot(path=f'{SHOTS}/{n}.png', **kw)

    def dlg():
        return ev("(() => { const d = __SLIME__.UI.getDialogue(); return d ? { npcId: d.npcId, speaker: d.speaker, lines: d.lines.map(l => l.text), full: d.full, idx: d.idx } : null; })()")

    def advance_all():
        for _ in range(40):
            if not ev("!!__SLIME__.UI.getDialogue()"): break
            ev("__SLIME__.UI.dialogueAdvance(); __SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(30)

    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1100)
    check('B1. 로컬 HTTP 200 · 타이틀 「모험의 숲 RPG 0.2v」 · 콘솔 에러 0',
          resp.status == 200 and page.title() == '모험의 숲 RPG 0.2v' and errors == [], (resp.status, page.title(), errors[:2]))

    # ============================================================
    # C. 스프라이트 픽셀 — 측면 8비트 플레이어
    # ============================================================
    spr_js = """(() => {
      const CM = {'#2a2030':'O','#7a4a2a':'H','#b0703c':'h','#5a3420':'D','#ffd9b0':'S','#eab68e':'d','#2a2438':'E','#ffffff':'W','#ff9aa0':'B','#b05a4a':'M',
        '#f7f6f2':'T','#d8d5cc':'k','#5b9be8':'b','#f0f6ff':'w','#3f78c8':'n','#c4d8f0':'e','#6a4526':'u','#8f5f36':'U','#33241a':'s'};
      function render(P, pal) {
        const c = document.createElement('canvas'); c.width = 16; c.height = 28;
        const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        SL.Art.drawPlayer(x, Object.assign({ x: 8, y: 28, facing: 1, onGround: true, moving: false, animT: 0.3 }, P), 0.3, false, 0, 0, 0, false, 0, pal || undefined);
        const d = x.getImageData(0, 0, 16, 28).data; const m = {}; const rows = []; const cells = [];
        for (let yy = 0; yy < 28; yy++) { let s = ''; for (let xx = 0; xx < 16; xx++) { const i = (yy * 16 + xx) * 4;
          if (d[i + 3] < 128) { s += '.'; cells.push('.'); continue; }
          const k = '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; s += (CM[k] || '?'); cells.push(k); } rows.push(s); }
        return { m: m, rows: rows, cells: cells, png: c.toDataURL('image/png') };
      }
      const idle = render({});
      const walk1 = render({ moving: true, animT: 0.095 });
      const walk2 = render({ moving: true, animT: 0.275 });
      const left = render({ facing: -1 });
      const air = render({ onGround: false });
      const solid = render({ moving: true, animT: 0.095, facing: -1 });
      const remote = render({}, SL.Art.heroPalette('remote_uid_1'));
      return JSON.stringify({ idle: idle, walk1: walk1, walk2: walk2, left: left, air: air, solid: solid, remote: remote });
    })()"""
    spr = json.loads(ev(spr_js))
    ri = spr['idle']['rows']; mi = spr['idle']['m']

    def px(rows, row, col):
        return rows[row][col] if isinstance(rows, str) else rows[row][col]

    def gp(rows, row, col):
        return rows[row][col]

    skin = '#ffd9b0'; skinDk = '#eab68e'; out = '#2a2030'
    check('C1. 측면 플레이어 팔레트 유지 — 흰 란닝구(#f7f6f2/#ffffff/#d8d5cc) · 파란 줄무늬 반바지(#5b9be8/#f0f6ff/#3f78c8/#c4d8f0) · 부츠(#6a4526/#8f5f36/#33241a) · 옛 셔츠/스카프 색 0',
          mi.get('#f7f6f2', 0) >= 12 and mi.get('#ffffff', 0) >= 2 and mi.get('#d8d5cc', 0) >= 4
          and mi.get('#5b9be8', 0) >= 4 and mi.get('#f0f6ff', 0) >= 2 and mi.get('#3f78c8', 0) >= 2 and mi.get('#c4d8f0', 0) >= 1
          and mi.get('#6a4526', 0) >= 2 and mi.get('#8f5f36', 0) >= 1
          and not any(mi.get(c2, 0) for c2 in ['#4f8fd8', '#7cb2f2', '#3567a8', '#e2503c', '#ff8a5a', '#a83a2c', '#f4f2ec', '#5d9be8', '#e8f2fc', '#3d4a6b']),
          {k: mi.get(k, 0) for k in ['#f7f6f2', '#ffffff', '#d8d5cc', '#5b9be8', '#f0f6ff', '#3f78c8', '#c4d8f0']})
    # C2. 측면 두상: 눈 1개 (8~10열) — 흰자 2×3(8~9열 5~7행) + 눈동자 2×2(9~10열 6~7행) + 반짝임 (9,6) · 두 번째 눈 없음
    check('C2. 측면 눈 1개 — 흰자 8~9열 5~7행 · 눈동자(#2a2438) (6,10)·(7,9)·(7,10) · 반짝임 (6,9)=흰색 · 앞쪽(10~11열 5행)은 피부이고 오른쪽 끝(12~15열 5행)에는 흰자·눈동자 없음(두 눈 아님)',
          px(ri, 5, 8) == 'W' and px(ri, 5, 9) == 'W' and px(ri, 6, 8) == 'W' and px(ri, 6, 9) == 'W' and px(ri, 7, 8) == 'W'
          and px(ri, 6, 10) == 'E' and px(ri, 7, 9) == 'E' and px(ri, 7, 10) == 'E'
          and px(ri, 5, 10) == 'S' and px(ri, 5, 11) == 'S' and all(px(ri, 5, c2) not in ('W', 'E') for c2 in range(12, 16)),
          [ri[5], ri[6], ri[7]])
    # C3. 측면 코·머리카락·볼·입
    check('C3. 측면 코 돌출 — 6~7행 11~12열 피부 · 13열 외곽선(O) · 뒤통수 머리카락(4열 6~7행 hairDk · 3~9열 3행 hair) · 이마 10~11열 3행 피부 · 볼 (8,8) · 입 (8,10)',
          px(ri, 6, 11) == 'S' and px(ri, 6, 12) == 'S' and px(ri, 7, 12) == 'S' and px(ri, 6, 13) == 'O' and px(ri, 7, 13) == 'O'
          and px(ri, 6, 4) == 'D' and px(ri, 7, 4) == 'D' and px(ri, 3, 4) == 'H' and px(ri, 3, 9) == 'H' and px(ri, 3, 10) == 'S' and px(ri, 3, 11) == 'S'
          and px(ri, 8, 8) == 'B' and px(ri, 8, 10) == 'M',
          [ri[3], ri[6], ri[8]])
    # C4. 목-어깨 연결 (가로 검은 끊김 없음)
    check('C4. 목-어깨 자연 연결 — 11행 목 7~8열 피부(양옆 6·10열만 외곽선) · 12행 6~9열 피부/그늘(가로 OUT 0) · 13행 8~9열 피부 · 어깨끈 5열 tankHi/10열 tank',
          px(ri, 11, 6) == 'O' and px(ri, 11, 7) == 'S' and px(ri, 11, 8) == 'S' and px(ri, 11, 9) == 'd' and px(ri, 11, 10) == 'O'
          and px(ri, 12, 6) == 'S' and px(ri, 12, 8) == 'd' and px(ri, 12, 9) == 'S' and px(ri, 12, 5) == 'W' and px(ri, 12, 10) == 'T'
          and px(ri, 13, 8) == 'S' and px(ri, 13, 9) == 'd'
          and all(px(ri, 12, c2) != 'O' for c2 in range(5, 11)) and all(px(ri, 13, c2) != 'O' for c2 in range(5, 11)),
          [ri[11], ri[12], ri[13]])
    # C5. 란닝구 + 앞팔(10~11열) + 뒷팔 1px(3열)
    check('C5. 흰 란닝구 몸판(16행 5열 #ffffff 탱크하이라이트 · 6~8열 #f7f6f2) · 밑단 19행 #d8d5cc · 20행 허리 밴드 · 앞팔 2px(10~11열 피부 · 9·12열 외곽선) · 뒷팔 1px(3열 skinDk)',
          px(ri, 16, 5) == 'W' and px(ri, 16, 6) == 'T' and px(ri, 16, 7) == 'T' and px(ri, 16, 8) == 'T'
          and px(ri, 16, 9) == 'O' and px(ri, 16, 10) == 'S' and px(ri, 16, 11) == 'S' and px(ri, 16, 12) == 'O'
          and px(ri, 19, 5) == 'k' and px(ri, 19, 6) == 'k' and px(ri, 19, 7) == 'k'
          and px(ri, 20, 5) == 'b' and px(ri, 20, 7) == 'b' and px(ri, 20, 8) == 'n'
          and px(ri, 16, 2) == 'O' and px(ri, 16, 3) == 'd' and px(ri, 16, 4) == 'O',
          [ri[16], ri[19], ri[20]])
    # C6. 반바지 세로 줄무늬 (21~22행)
    check('C6. 파란·흰 세로 줄무늬 반바지 — 21행 5~8열 b w b w(#5b9be8↔#f0f6ff) · 22행 5~6열 #3f78c8/#c4d8f0(그늘) · 8~9열 w b(앞다리) · 7열 외곽선',
          px(ri, 21, 5) == 'b' and px(ri, 21, 6) == 'w' and px(ri, 21, 7) == 'b' and px(ri, 21, 8) == 'w'
          and px(ri, 22, 5) == 'n' and px(ri, 22, 6) == 'e' and px(ri, 22, 7) == 'O' and px(ri, 22, 8) == 'w' and px(ri, 22, 9) == 'b',
          [ri[21], ri[22]])
    # C7. 맨다리·부츠
    check('C7. 맨다리(23~24행: 뒷다리 5~6열 skinDk · 앞다리 8~9열 피부) · 부츠(26행 5~6열·8~10열 bootsHi/boots · 27행 sole)',
          px(ri, 23, 5) == 'd' and px(ri, 23, 6) == 'd' and px(ri, 23, 8) == 'S' and px(ri, 23, 9) == 'S'
          and px(ri, 26, 5) == 'U' and px(ri, 26, 6) == 'u' and px(ri, 26, 8) == 'U' and px(ri, 26, 9) == 'u' and px(ri, 26, 10) == 'u'
          and px(ri, 27, 5) == 's' and px(ri, 27, 8) == 's' and px(ri, 27, 10) == 's',
          [ri[23], ri[26], ri[27]])
    # C8. 반대 방향 = 좌우 반전
    def flip(cells):
        return [cells[r * 16 + (15 - c)] for r in range(28) for c in range(16)]
    check('C8. facing < 0 이면 자동 좌우 반전 — 왼쪽 보기 스프라이트가 오른쪽 보기 스프라이트의 정확한 가로 뒤집기 (16×28 전 픽셀 일치)',
          flip(spr['idle']['cells']) == spr['left']['cells'] and spr['idle']['rows'] != spr['left']['rows'],
          sum(1 for a2, b2 in zip(flip(spr['idle']['cells']), spr['left']['cells']) if a2 != b2))
    # C9. 걷기 프레임 — 양발 앞뒤 교차
    r1 = spr['walk1']['rows']; r2 = spr['walk2']['rows']
    low = lambda rs: ''.join(rs[r] for r in (22, 23, 24, 25, 26, 27))
    check('C9. 걷기 양발 앞뒤 교차 — 걷기1: 뒷발 뒤(4~5열 skinDk)·앞발 앞(9~11열 부츠) / 걷기2: 뒷발 앞(9~10열 skinDk)·앞발 뒤(4~5열 피부 · 4~6열 부츠) · 하단 실루엣 서기/걷기1/걷기2 모두 다름',
          px(r1, 23, 4) == 'd' and px(r1, 23, 5) == 'd' and px(r1, 26, 9) == 'U' and px(r1, 26, 11) == 'u'
          and px(r2, 23, 9) == 'd' and px(r2, 23, 10) == 'd' and px(r2, 23, 4) == 'S' and px(r2, 23, 5) == 'S' and px(r2, 26, 4) == 'U' and px(r2, 26, 9) == 'U'
          and low(ri) != low(r1) and low(r1) != low(r2) and low(ri) != low(r2),
          (low(ri)[-18:], low(r1)[-18:], low(r2)[-18:]))
    # C10. 팔 스윙 + 점프 프레임
    check('C10. 걷기 팔 스윙(걷기1 앞으로 11~12열 · 걷기2 뒤로 9~10열 · 서기 10~11열) · 점프: 뒷발 1px 들림(27행 4열 투명)',
          px(r1, 18, 11) == 'S' and px(r1, 18, 12) == 'S' and px(r2, 18, 9) == 'S' and px(r2, 18, 10) == 'S'
          and px(ri, 18, 10) == 'S' and px(ri, 18, 11) == 'S'
          and px(spr['air']['rows'], 27, 4) == '.' and px(ri, 27, 4) == 'O',
          [r1[18], r2[18], spr['air']['rows'][27]])
    # C11. 원격 플레이어(heroPalette)도 같은 측면
    rm = spr['remote']['m']; rr = spr['remote']['rows']
    check('C11. 원격 플레이어(heroPalette(uid))도 같은 측면 스프라이트 — 눈 1개(6,10)=E · #f7f6f2/#5b9be8 존재 · 옛 셔츠 #4f8fd8 0 · 머리색 변형 적용',
          px(rr, 6, 10) == 'E' and rm.get('#f7f6f2', 0) >= 12 and rm.get('#5b9be8', 0) >= 4 and rm.get('#4f8fd8', 0) == 0,
          {k: rm.get(k, 0) for k in ['#f7f6f2', '#5b9be8', '#4f8fd8']})

    # 필수 스크린샷: 측면 플레이어 10배 (서기 + 걷기 2프레임 + 반대 방향)
    panels = []
    for k in ['idle', 'walk1', 'walk2', 'left']:
        data = base64.b64decode(spr[k]['png'].split(',')[1])
        panels.append(Image.open(io.BytesIO(data)).convert('RGBA').resize((160, 280), Image.NEAREST))
    comp = Image.new('RGBA', (4 * 160 + 5 * 20, 280 + 40), (98, 204, 82, 255))
    xx = 20
    for im in panels:
        comp.alpha_composite(im, (xx, 20)); xx += 180
    comp.convert('RGB').save(f'{SHOTS}/r14n_player_side_walk_zoom.png')
    check('C12. 스크린샷 r14n_player_side_walk_zoom.png (서기 + 걷기 2프레임 + 반대 방향 10배) 저장',
          os.path.isfile(f'{SHOTS}/r14n_player_side_walk_zoom.png') and os.path.getsize(f'{SHOTS}/r14n_player_side_walk_zoom.png') > 1800
          and comp.width == 740)

    # ============================================================
    # D. NPC 5인 정면 각자 포즈 픽셀
    # ============================================================
    npc_js = """(() => {
      function render(look, t) {
        const c = document.createElement('canvas'); c.width = 24; c.height = 28;
        const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        SL.Art.drawNpc(x, look, 12, 28, t != null ? t : 0.4, { stand: true });
        const d = x.getImageData(0, 0, 24, 28).data; const m = {}; const rows = []; const pal = {};
        for (let yy = 0; yy < 28; yy++) { let s = ''; for (let xx = 0; xx < 24; xx++) { const i = (yy * 24 + xx) * 4;
          if (d[i + 3] < 128) { s += '.'; continue; }
          const k = '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1;
          if (!(k in pal)) pal[k] = String.fromCharCode(33 + Object.keys(pal).length);   // printable chars: '!' onward
          s += pal[k]; } rows.push(s); }
        const inv = {}; Object.keys(pal).forEach(k => inv[pal[k]] = k);
        return { m: m, rows: rows, inv: inv, png: c.toDataURL('image/png') };
      }
      const out = {};
      for (const look of ['weapon', 'smith', 'loot', 'potion', 'snooze']) out[look] = render(look);
      out.potion_t1 = render('potion', 0.9);
      // 대화 초상화(28×40, x=14 · footY=36) 테두리 잘림 검사
      out.portrait = {};
      for (const look of ['weapon', 'smith', 'loot', 'potion', 'snooze']) {
        const pc = document.createElement('canvas'); pc.width = 28; pc.height = 40;
        const px = pc.getContext('2d'); px.imageSmoothingEnabled = false;
        SL.Art.drawNpc(px, look, 14, 36, 0);
        const pd = px.getImageData(0, 0, 28, 40).data; let n = 0, clip = 0;
        for (let yy = 0; yy < 40; yy++) for (let xx = 0; xx < 28; xx++) { const i = (yy * 28 + xx) * 4; if (pd[i + 3] >= 128) { n++; if (xx === 0 || xx === 27 || yy === 0 || yy === 39) clip++; } }
        out.portrait[look] = { n: n, clip: clip };
      }
      return JSON.stringify(out);
    })()"""
    npc = json.loads(ev(npc_js))
    wv, bs, al, sy, sn = npc['weapon'], npc['smith'], npc['loot'], npc['potion'], npc['snooze']

    def hexat(sp, r, c):
        ch = sp['rows'][r][c]
        return sp['inv'].get(ch, '.') if ch != '.' else '.'

    def bbox(sp):
        pts = [(r, c) for r in range(28) for c in range(24) if sp['rows'][r][c] != '.']
        return min(r for r, c in pts), max(r for r, c in pts), min(c for r, c in pts), max(c for r, c in pts)

    bbs = {k: bbox(npc[k]) for k in ['weapon', 'smith', 'loot', 'potion', 'snooze']}
    check('D1. NPC 5인 모두 28px 높이(꼭대기 0~2행 · 바닥 27행) · 24열 그리드 안(0~23열)에 다 들어옴 · 대화 초상화(28×40) 테두리 잘림 0 · 픽셀 수 270 이상',
          all(bb[0] >= 0 and bb[1] == 27 and bb[2] >= 0 and bb[3] <= 23 for bb in bbs.values())
          and all(npc[k]['m'] and sum(npc[k]['m'].values()) >= 270 for k in ['weapon', 'smith', 'loot', 'potion', 'snooze'])
          and all(npc['portrait'][k]['n'] >= 270 and npc['portrait'][k]['clip'] == 0 for k in ['weapon', 'smith', 'loot', 'potion', 'snooze']),
          (bbs, {k: npc['portrait'][k] for k in npc['portrait']}))
    # D2. 마커스: 정면 기사 대장 + 칼자루를 잡은 손 + 몸 옆의 칼날
    mw = wv['m']
    blade_steel = sum(1 for r in range(16, 25) for c in range(1, 7) if hexat(wv, r, c) in ('#d8e4ee', '#f4f9ff', '#9aa8bc'))
    guard_gold = sum(1 for r in range(14, 16) for c in range(0, 7) if hexat(wv, r, c) in ('#ffd23f', '#fff2a8', '#c9961a'))
    hand_skin = [hexat(wv, r, c) for r in range(11, 14) for c in range(3, 6)]
    check('D2. 마커스(정면 기사 대장) — 왼쪽 몸 옆 칼: 강철 칼날 16~24행 1~6열 30px 이상 · 금색 가드 14~15행 8px 이상 · 칼자루 잡은 손(11~13행 3~5열 피부) · 흰 두건(#ffffff/#e2e2e2) · 붉은 튜닉(#c94f3d) · 발광 금문장',
          blade_steel >= 30 and guard_gold >= 8 and hand_skin.count('#ffd9b0') >= 2
          and mw.get('#ffffff', 0) >= 12 and mw.get('#e2e2e2', 0) >= 8 and mw.get('#c94f3d', 0) >= 25
          and mw.get('#d8e4ee', 0) >= 12 and mw.get('#9aa8bc', 0) >= 15 and mw.get('#ffd23f', 0) >= 8,
          (blade_steel, guard_gold, hand_skin.count('#ffd9b0'), mw.get('#c94f3d', 0)))
    # D3. 브론: 망치 어깨 위 + 앞치마 + 민머리 수염
    hammer_iron = sum(1 for r in range(2, 8) for c in range(0, 8) if hexat(bs, r, c) in ('#8a8f9a', '#c8cdd8', '#4a4d56', '#e4e8f0'))
    handle_wood = sum(1 for r in range(8, 17) for c in range(2, 10) if hexat(bs, r, c) in ('#8a5a2a', '#b07a42'))
    top_hair = [hexat(bs, r, c) for r in range(0, 4) for c in range(8, 16)]
    mb = bs['m']
    check('D3. 브론(정면 대장장이) — 어깨 위 망치 머리(2~7행 0~7열 철색 20px 이상) · 대각선 나무 자루 4px 이상 · 민머리(0~3행 8~15열 머리색 없음) · 검은 수염(#2b2b2b 15px+) · 가죽 앞치마(#8a6a4a/#a8886a/#6a4e34 20px+)',
          hammer_iron >= 20 and handle_wood >= 4 and '#2b2b2b' not in top_hair and any(p in ('#e8b48a', '#f7d2a8') for p in top_hair)
          and mb.get('#2b2b2b', 0) >= 15 and (mb.get('#8a6a4a', 0) + mb.get('#a8886a', 0) + mb.get('#6a4e34', 0)) >= 20
          and mb.get('#6a6a72', 0) + mb.get('#47474f', 0) >= 15,
          (hammer_iron, handle_wood, mb.get('#2b2b2b', 0), mb.get('#8a6a4a', 0)))
    # D4. 알데릭: 초록 두건 + 돈주머니
    ma = al['m']
    pouch = sum(1 for r in range(14, 22) for c in range(8, 16) if hexat(al, r, c) in ('#8a5a2a', '#b07a42', '#5c3a1a'))
    pouch_gold = sum(1 for r in range(14, 22) for c in range(8, 16) if hexat(al, r, c) in ('#ffd23f', '#fff2a8', '#c9961a'))
    hands = [hexat(al, r, c) for r in (18, 19) for c in (8, 9, 14, 15)]
    check('D4. 알데릭(정면 전리품 상인) — 초록 두건(#356e3d/#4f9a5a/#254d2a) · 가슴 앞 갈색 돈주머니(14~21행 8~15열 갈색 15px 이상) · 금화·금끈 반짝임 3px 이상 · 양손(18~19행 8~9·14~15열 피부) · 반쯤 감은 눈',
          ma.get('#356e3d', 0) >= 8 and ma.get('#4f9a5a', 0) >= 15 and ma.get('#254d2a', 0) >= 15
          and pouch >= 15 and pouch_gold >= 3 and hands.count('#ffd9b0') >= 4,
          (pouch, pouch_gold, hands.count('#ffd9b0'), ma.get('#254d2a', 0)))
    # D5. 실비아: 마녀 모자 + 파란 플라스크 + 분홍 물약병 + 반짝임
    ms = sy['m']
    flask_blue = sum(1 for r in range(8, 20) for c in range(16, 24) if hexat(sy, r, c) in ('#4f9fe8', '#9fd4ff', '#2f6fc0'))
    vial_pink = sum(1 for r in range(10, 18) for c in range(1, 7) if hexat(sy, r, c) in ('#ff6fb0', '#ffb0d8', '#c9437e'))
    brim = [hexat(sy, 4, c) for c in range(5, 19)]
    band = [hexat(sy, 5, c) for c in range(11, 15)]
    sp1 = sum(1 for r in range(0, 28) for c in range(0, 24) if sy['rows'][r][c] != '.' and sy['rows'][r][c] != npc['potion_t1']['rows'][r][c])
    check('D5. 실비아(정면 물약 상인) — 넓은 마녀 모자 챙(4행 5~18열 #b98ae8 14px · 5행 11~14열 금띠) · 긴 보라 머리(#9a6ad0) · 파란 플라스크(#4f9fe8/#9fd4ff/#2f6fc0 15px+) · 분홍 물약병(#ff6fb0/#ffb0d8/#c9437e 8px+) · 반짝임 2프레임 변화',
          brim == ['#b98ae8'] * 14 and band == ['#ffd23f'] * 4
          and ms.get('#8a5ad0', 0) >= 10 and ms.get('#623a9c', 0) >= 10 and ms.get('#9a6ad0', 0) >= 10
          and flask_blue >= 15 and vial_pink >= 8 and ms.get('#fff2a8', 0) >= 3 and sp1 >= 1,
          (flask_blue, vial_pink, sp1, ms.get('#9a6ad0', 0)))
    # D6. 스누즈 유지
    check('D6. 스누즈 외형 유지(drawSnooze) — 남색 로브(#2f568a/#4a78b5/#1e3759) · 회색 수염(#cfd6e0) · 포탈 보석(#b39cff/#8fe0ff) · 옛 초록 0',
          sn['m'].get('#2f568a', 0) >= 40 and sn['m'].get('#4a78b5', 0) >= 12 and sn['m'].get('#cfd6e0', 0) >= 20
          and sn['m'].get('#b39cff', 0) >= 2 and sn['m'].get('#8fe0ff', 0) >= 2
          and not any(sn['m'].get(c2, 0) for c2 in ['#3f8a5a', '#5fb07a', '#2a5e3c']))
    # D7. 5인 서로 완전히 다름
    looks = ['weapon', 'smith', 'loot', 'potion', 'snooze']
    pair_diff = {}
    for i in range(5):
        for j in range(i + 1, 5):
            a2, b2 = npc[looks[i]], npc[looks[j]]
            pair_diff[looks[i] + '-' + looks[j]] = sum(1 for r in range(28) for c in range(24) if a2['rows'][r][c] != b2['rows'][r][c] or (a2['rows'][r][c] != '.' and hexat(a2, r, c) != hexat(b2, r, c)))
    check('D7. NPC 5인 100% 구별 — 모든 쌍이 24×28 격자에서 200칸 이상 다름 · 각자 고유 소품 색(검·망치·돈주머니·플라스크·지팡이) 보유',
          all(v >= 200 for v in pair_diff.values()) and min(pair_diff.values()) >= 200, pair_diff)

    # 필수 스크린샷: NPC 5인 10배 나란히
    np_panels = []
    for k in looks:
        data = base64.b64decode(npc[k]['png'].split(',')[1])
        np_panels.append(Image.open(io.BytesIO(data)).convert('RGBA').resize((240, 280), Image.NEAREST))
    comp_n = Image.new('RGBA', (5 * 240 + 6 * 16, 280 + 40), (98, 204, 82, 255))
    xx = 16
    for im in np_panels:
        comp_n.alpha_composite(im, (xx, 20)); xx += 240 + 16
    comp_n.convert('RGB').save(f'{SHOTS}/r14n_npc_5_front_poses_zoom.png')
    check('D8. 스크린샷 r14n_npc_5_front_poses_zoom.png (NPC 5인 정면 각자 포즈 10배 나란히) 저장',
          os.path.isfile(f'{SHOTS}/r14n_npc_5_front_poses_zoom.png') and os.path.getsize(f'{SHOTS}/r14n_npc_5_front_poses_zoom.png') > 3500
          and comp_n.width == 1296)

    # ============================================================
    # E. 새 모험 시작 → 여유 있게 배치된 640px 초록샘 마을
    # ============================================================
    page.click('#btn-new'); page.wait_for_timeout(800)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(400)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(500)
    s0 = st()
    world_rt = json.loads(ev("JSON.stringify({ w: SL.CFG.MAPS.town.w, cam: Math.round(SL.Engine.rt.cam.x), xs: SL.World.MAP_DATA.town.npcs.map(id => SL.World.NPCS[id].x), portal: SL.World.MAP_DATA.town.portals })"))
    check('E1. 새 모험 시작 → 초록샘 마을 x=44 · 마을 폭 640 · 카메라 0(스폰) · NPC xs [118,218,336,432,562] · 1-1 초원 포탈 유지',
          s0['map'] == 'town' and abs(s0['x'] - 44) < 0.5 and world_rt['w'] == 640 and world_rt['cam'] == 0
          and world_rt['xs'] == [118, 218, 336, 432, 562] and world_rt['portal'] == [{'side': 'right', 'to': 'meadow', 'label': '1-1 초원 →'}],
          (s0['map'], s0['x'], world_rt))

    # 마을 전체 합성: cam 0 패널 + cam 160 패널 (480+160=640)
    def grab_canvas():
        data = ev("document.getElementById('game').toDataURL('image/png')")
        return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGBA')

    p1 = grab_canvas()
    page.wait_for_timeout(120)
    ev("__SLIME__.Engine.debug.warp('town', 480)"); page.wait_for_timeout(500)
    cam160 = json.loads(ev("JSON.stringify({ cam: Math.round(SL.Engine.rt.cam.x), sx: Math.round(SL.Engine.P.x - SL.Engine.rt.cam.x) })"))
    p2 = grab_canvas()
    check('E2. 카메라 스크롤 — x=480으로 이동하면 카메라 160(최대 640-480) · 플레이어 화면 x=320',
          cam160['cam'] == 160 and cam160['sx'] == 320, cam160)
    # 640px 전체 합성: 패널1(0~479) + 패널2의 320~479열(= 월드 480~639)
    full = Image.new('RGBA', (640, 270))
    full.paste(p1.crop((0, 0, 480, 270)), (0, 0))
    full.paste(p2.crop((320, 0, 480, 270)), (480, 0))
    full2 = full.resize((1280, 540), Image.NEAREST).convert('RGB')
    full2.save(f'{SHOTS}/r14n_village_spaced.png')
    # 스프라이트 존재/배치 확인: 각 NPC 머리 위 이름표는 DOM 텍스트? 이름표는 캔버스 텍스트 레이어(별도 캔버스) — 여기선 게임 캔버스 픽셀만 확인
    full_px = full.convert('RGB')
    def span_has(x0, x1, colors):
        cnt = {c2: 0 for c2 in colors}
        for y in range(170, 212):
            for x in range(max(0, int(x0)), min(640, int(x1))):
                pxx = full_px.getpixel((x, y)); hx = '#%02x%02x%02x' % pxx
                if hx in cnt: cnt[hx] += 1
        return cnt
    c_marcus = span_has(104, 136, ['#c94f3d', '#d8e4ee', '#ffffff'])
    c_bron = span_has(204, 236, ['#8a8f9a', '#8a6a4a', '#2b2b2b'])
    c_alderic = span_has(322, 354, ['#356e3d', '#8a5a2a', '#4f9a5a'])
    c_sylvia = span_has(416, 448, ['#8a5ad0', '#4f9fe8', '#ff6fb0'])
    c_snooze = span_has(546, 580, ['#2f568a', '#cfd6e0', '#b39cff'])
    c_portal = span_has(615, 640, ['#6a5a9a', '#8a7aba', '#7a6aba'])
    c_player = span_has(34, 58, ['#f7f6f2', '#5b9be8', '#ff9aa0'])
    check('E3. 640px 마을 전체 합성 픽셀 — 플레이어(흰 란닝구·파란 줄무늬) 44 · 마커스(붉은 튜닉·강철 검) 118 · 브론(철 망치·앞치마) 218 · 알데릭(초록 두건·돈주머니) 336 · 실비아(보라 모자·파란 플라스크·분홍 약병) 432 · 스누즈(남색 로브) 562 · 1-1 포탈 621~637 모두 표시',
          c_player['#f7f6f2'] >= 8 and c_player['#5b9be8'] >= 3
          and c_marcus['#c94f3d'] >= 10 and c_marcus['#d8e4ee'] >= 5 and c_marcus['#ffffff'] >= 4
          and c_bron['#8a8f9a'] >= 3 and c_bron['#8a6a4a'] >= 5 and c_bron['#2b2b2b'] >= 5
          and c_alderic['#356e3d'] >= 5 and c_alderic['#8a5a2a'] >= 4 and c_alderic['#4f9a5a'] >= 5
          and c_sylvia['#8a5ad0'] >= 5 and c_sylvia['#4f9fe8'] >= 4 and c_sylvia['#ff6fb0'] >= 1
          and c_snooze['#2f568a'] >= 8 and c_snooze['#cfd6e0'] >= 4 and c_snooze['#b39cff'] >= 1
          and c_portal['#6a5a9a'] + c_portal['#8a7aba'] + c_portal['#7a6aba'] >= 20,
          (c_marcus, c_bron, c_alderic, c_sylvia, c_snooze, c_player))
    # 옛 집·건물 색 0
    oldb = ['#e8d8b8', '#cbb894', '#4a6a9a', '#6a8aba', '#9a9aa2', '#7a7a82', '#efe0f0', '#cdb8d0', '#a87ae8', '#d97a3a', '#f2d0a0', '#5a4a3a']
    allpx = full_px.getcolors(maxcolors=200000)
    hexset = {'#%02x%02x%02x' % c2 for _, c2 in allpx}
    check('E4. 마을 전체 640px에 옛 집·대장간·가판대·텐트·화덕 색 0px (바닥 꽃·풀·표지판만)',
          not any(c2 in hexset for c2 in oldb), [c2 for c2 in oldb if c2 in hexset])
    check('E5. 스크린샷 r14n_village_spaced.png (640px 초록샘 마을 전체 합성 2패널) 저장',
          os.path.isfile(f'{SHOTS}/r14n_village_spaced.png') and os.path.getsize(f'{SHOTS}/r14n_village_spaced.png') > 5000
          and full2.size == (1280, 540))

    # ============================================================
    # F. NPC 히트박스 · 근접 · 간격
    # ============================================================
    hit = json.loads(ev("""(() => { const E = SL.Engine, W = SL.World, GY = W.GY;
      const out = {};
      W.MAP_DATA.town.npcs.forEach(id => { const n = W.NPCS[id]; out[id] = { at: E.npcAtWorld(n.x, GY - 10), left: E.npcAtWorld(n.x - 16, GY - 10), right: E.npcAtWorld(n.x + 16, GY - 10), offL: E.npcAtWorld(n.x - 17, GY - 10), offR: E.npcAtWorld(n.x + 17, GY - 10) }; });
      return JSON.stringify(out); })()"""))
    check('F1. NPC 클릭 히트박스(±16px) — 각 NPC 중심·±16은 그 NPC, ±17은 빈칸 (비균일 간격이라 서로 안 겹침)',
          all(v['at'] == k and v['left'] == k and v['right'] == k and v['offL'] is None and v['offR'] is None for k, v in hit.items()), hit)
    near = {}
    for nid, nx in [('weapon_merchant', 118), ('blacksmith', 218), ('loot_merchant', 336), ('potion_merchant', 432), ('snooze', 562)]:
        ev(f"__SLIME__.Engine.debug.warp('town', {nx})"); page.wait_for_timeout(140)
        near[nid] = st()['nearbyNpc']
    for label, spot in [('none@70', 70), ('none@168', 168), ('none@277', 277), ('none@384', 384), ('none@497', 497)]:
        ev(f"__SLIME__.Engine.debug.warp('town', {spot})"); page.wait_for_timeout(140)
        near[label] = st()['nearbyNpc']
    check('F2. NPC 근접(42px) — 각 NPC 좌표에서 nearbyNpc 일치 · 중간 지점(70·168·277·384·497)에서는 null (이름표·힌트 안 겹침)',
          near == {'weapon_merchant': 'weapon_merchant', 'blacksmith': 'blacksmith', 'loot_merchant': 'loot_merchant', 'potion_merchant': 'potion_merchant', 'snooze': 'snooze',
                   'none@70': None, 'none@168': None, 'none@277': None, 'none@384': None, 'none@497': None}, near)

    # ============================================================
    # G. 마을 동작 — 스누즈 차단(562) · 구매 · 포탈 통과(630) · 도착(580) · 사망 부활(44)
    # ============================================================
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState();
      s.flags.diedOnce = true; s.flags.scrollBoughtOnce = false; s.player.gold = 50; E.save();
      E.debug.warp('town', 470); E.rt.snoozeArmed = true; })()"""); page.wait_for_timeout(250)
    page.keyboard.down('d')
    for _ in range(60):
        page.wait_for_timeout(70)
        if ev("!!__SLIME__.UI.getDialogue()"): break
    page.keyboard.up('d')
    d0 = dlg(); sA = st()
    check('G1. 스누즈(첫 사망 후) — x=470에서 걸어가면 562-22(=540)에서 막고 일어서서 첫 대사 4줄 (x ≤ 552.6)',
          sA['snooze']['stand'] is True and sA['snooze']['event'] is True and 539 <= sA['x'] <= 552.6
          and d0 and d0['lines'][0] == '이봐, 젊은 모험가.' and d0['lines'][-1] == '구매하겠어?' and len(d0['lines']) == 4,
          (round(sA['x'], 1), d0 and len(d0['lines'])))
    advance_all(); page.wait_for_timeout(180)
    ok_shop = ev("document.getElementById('modal-title').textContent") == '포탈지기 스누즈' and '초록샘 마을 귀환서' in page.inner_text('#modal-body') and '가격 10G' in page.inner_text('#modal-body')
    page.click('[data-buy="scroll"]'); page.wait_for_timeout(180)
    sB = st()
    page.click('#shop-close-btn'); page.wait_for_timeout(150); advance_all(); page.wait_for_timeout(100)
    page.keyboard.down('d')
    for _ in range(80):
        page.wait_for_timeout(70)
        if st()['map'] == 'meadow': break
    page.keyboard.up('d')
    check('G2. 구매창(10G) → 구매 후 자동 차단 해제 · 1-1 포탈(P.x ≥ 630)을 지나 초원 이동',
          ok_shop and sB['flags']['scrollBoughtOnce'] is True and st()['map'] == 'meadow' and not ev("!!__SLIME__.UI.getDialogue()"),
          (ok_shop, sB['flags'].get('scrollBoughtOnce'), st()['map']))
    # 초원 → 마을 도착 580 (구매 후라 자동 차단 없음)
    ev("__SLIME__.Engine.debug.warp('meadow', 24)"); page.wait_for_timeout(250)
    page.keyboard.down('a')
    for _ in range(60):
        page.wait_for_timeout(70)
        if st()['map'] == 'town': break
    page.keyboard.up('a'); page.wait_for_timeout(250)
    sC = st()
    check('G3. 1-1 초원 → 초록샘 마을 도착 좌표 = dest.w - 60 = 580 (포탈 630에서 50px · 스누즈 562 곁) · 구매 후라 자동 대화 없음',
          sC['map'] == 'town' and abs(sC['x'] - 580) < 6 and not ev("!!__SLIME__.UI.getDialogue()"), (sC['map'], round(sC['x'], 1)))
    # 구매 전 상태로 되돌려 초원→마을 도착 시 스누즈 재방문 대사
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState(); s.flags.diedOnce = true; s.flags.scrollBoughtOnce = false; E.save();
      E.debug.warp('meadow', 24); E.rt.snoozeArmed = true; })()"""); page.wait_for_timeout(250)
    page.keyboard.down('a')
    for _ in range(60):
        page.wait_for_timeout(70)
        if st()['map'] == 'town': break
    page.keyboard.up('a'); page.wait_for_timeout(300)
    dBack = dlg(); sD = st()
    check('G4. (구매 전) 초원에서 마을로 돌아오면 도착 지점(580)이 스누즈 곁(±22)이라 바로 일어서서 재방문 대사(4줄)로 막는다 — x 572~580 (스누즈+10 아래로는 못 지나감)',
          sD['map'] == 'town' and sD['snooze']['stand'] is True and sD['snooze']['event'] is True and 571.4 <= sD['x'] <= 580.6
          and dBack and len(dBack['lines']) == 4 and dBack['lines'][0] == '이봐, 젊은 모험가.',
          (round(sD['x'], 1), sD['snooze'], dBack and dBack['lines'][:1]))
    advance_all(); page.wait_for_timeout(120); ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(120)

    # HP=0 사망 버그 방어 + 부활 좌표 44
    ev("__SLIME__.Engine.debug.warp('swamp', 380)"); page.wait_for_timeout(400)
    errn = len(errors)
    ev("""(() => { const E = __SLIME__.Engine; E.debug.setHp(1); E.rt.projectiles.length = 0;
        E.rt.projectiles.push({x: E.P.x - 160, y: 200, vx: 0, vy: 0, w: 9, h: 5, dmg: 12, life: 9, kind: 'spike'});
        E.rt.projectiles.push({x: E.P.x, y: 200, vx: 0, vy: 0, w: 9, h: 5, dmg: 12, life: 9, kind: 'spike'}); })()""")
    page.wait_for_timeout(500)
    sE = st()
    rev = ev("JSON.stringify(SL.Engine.debug.advanceDeath(10))"); page.wait_for_timeout(400)
    sF = st()
    check('G5. HP=0 사망 방어(투사체 2개 치명타 → 사망 · 콘솔 에러 0) · 부활 후 초록샘 마을 x=44 · HP 100',
          sE['hp'] == 0 and sE['death'] is not None and len(errors) == errn and sF['map'] == 'town' and sF['death'] is None
          and sF['hp'] == 100 and abs(sF['x'] - 44) < 0.6,
          (sE['death'] and sE['death']['phase'], sF['map'], round(sF['x'], 1), sF['hp'], errors[errn:]))

    # ============================================================
    # H. 14l / 14m 기능 보존 런타임
    # ============================================================
    ev("localStorage.clear()"); page.reload(wait_until='load'); page.wait_for_timeout(700)
    page.click('#btn-new'); page.wait_for_timeout(320)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(260)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(120)
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState();
      s.quests.main = 7; s.quests.mainDone = s.quests.mainDone.map((v, i) => i < 7 ? true : v); s.player.lv = 1; s.player.gold = 100; E.save(); E.debug.warp('town', 432); })()""")
    page.wait_for_timeout(250)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(120)
    svd = dlg(); advance_all(); page.wait_for_timeout(150)
    sv_shop = ev("document.getElementById('modal-title').textContent")
    page.click('#shop-close-btn'); page.wait_for_timeout(180)
    svb = dlg(); advance_all(); page.wait_for_timeout(100); ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(80)
    check('H1. 실비아(432) 원래 기본 문구 복원 유지 — 「안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?」 → 물약 상점 → 닫으면 「방문해 주셔서 감사합니다! 또 오세요~」',
          svd and svd['lines'] == ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'] and sv_shop == '실비아의 물약 상점'
          and svb and svb['lines'] == ['방문해 주셔서 감사합니다! 또 오세요~'], (svd and svd['lines'], sv_shop, svb and svb['lines']))
    # 강화창 기본 정렬 등급순 (브론 218)
    ev("(() => { const E = __SLIME__.Engine; E.debug.giveStick(); E.debug.warp('town', 218); })()"); page.wait_for_timeout(250)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(200)
    page.click('#forge-type-weapon'); page.wait_for_timeout(220)
    sorts = page.locator('#forge-sorts [data-sort]').all_inner_texts()
    on0 = ev("document.querySelector('#forge-sorts [data-sort=rarity]').classList.contains('on') && document.querySelector('#forge-sorts [data-sort=rarity]').getAttribute('aria-pressed') === 'true'")
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)
    check('H2. 강화창(브론 218) 무기 목록 기본 정렬 등급순 유지 (등급순 · 강화순 · 획득순 · rarity on)',
          sorts == ['등급순', '강화순', '획득순'] and on0, (sorts, on0))
    # 장비 눈 토글
    for k in ['helmet', 'vest', 'pants', 'sneakers']:
        ev(f"(() => {{ const a = __SLIME__.Engine.debug.grantArmor('{k}'); __SLIME__.Engine.debug.setEquipArmor(a.uid); }})()")
    ev("__SLIME__.UI.openEquipment()"); page.wait_for_timeout(220)
    page.click('#eq-tab-armor'); page.wait_for_timeout(250)
    keys = ev("[...document.querySelectorAll('[data-equip-eye]')].map(b => b.dataset.equipEye).join(',')")
    st0 = json.loads(ev("JSON.stringify((() => { const s = SL.Engine.playerStats(); return { hpMax: s.hpMax, addHp: s.armorAddHp, movePct: s.movePct }; })())"))
    page.click('[data-equip-eye=helmet]'); page.wait_for_timeout(200)
    st1 = json.loads(ev("JSON.stringify((() => { const s = SL.Engine.playerStats(); const av = SL.Engine.armorVisuals(); return { hpMax: s.hpMax, addHp: s.armorAddHp, movePct: s.movePct, hid: SL.Engine.equipHidden(), vis: Object.keys(av).filter(k => !!av[k]) }; })())"))
    page.click('[data-equip-eye=helmet]'); page.wait_for_timeout(180)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    check('H3. 보호구 4종 눈 토글 유지 — data-equip-eye 4종 · 모자 숨김 → equipHidden.helmet=true · 스탯 불변 · armorVisuals head 제외',
          keys == 'helmet,armor,pants,shoes' and st1['hid']['helmet'] is True and st1['vis'] == ['body', 'legs', 'feet']
          and (st0['hpMax'], st0['addHp'], round(st0['movePct'], 4)) == (st1['hpMax'], st1['addHp'], round(st1['movePct'], 4)) and st0['hpMax'] == 160,
          (keys, st0, st1))
    # 정원형 보호막
    ev("__SLIME__.Engine.debug.warp('town', 250)"); page.wait_for_timeout(500)
    ev("(() => { SL.Engine.P.shieldUntil = Date.now() + 30000; })()"); page.wait_for_timeout(200)
    bub = json.loads(ev("JSON.stringify((() => { const g = SL.Render.shieldBubbleGeom(SL.Engine.P, 0.25); const E = SL.Engine; const sx = Math.round(E.P.x - Math.round(E.rt.cam.x)); return { g, sx, footY: Math.round(E.P.y), active: E.shieldActive() }; })())"))
    gg = bub['g']
    check('H4. 정원형 보호막 유지 — 중심 footY-14 · 반지름 17~18 · 활성',
          bub['active'] is True and abs(gg['cy'] - (bub['footY'] - 14)) <= 1 and 17 <= gg['r'] <= 18, bub)
    ev("SL.Engine.P.shieldUntil = 0")
    # 우하단 대화 버튼 없음 · E 대화 (마커스 118)
    ev("(() => { const E = __SLIME__.Engine, s = E.getState(); s.quests.mainDone[0] = true; s.quests.main = 7; E.save(); })()")
    ev("__SLIME__.Engine.debug.warp('town', 118)"); page.wait_for_timeout(250)
    page.keyboard.press('e'); page.wait_for_timeout(200)
    de = dlg(); ev("__SLIME__.UI.endDialogue()"); page.wait_for_timeout(80)
    check('H5. 우하단 대화 버튼 없음 · 가까운 마커스(118) E 키 대화 열림', page.locator('#btn-talk').count() == 0 and de and de['npcId'] == 'weapon_merchant', de and de['npcId'])
    # 대화 초상화 캔버스에 새 정면 포즈가 실제 그려지는지 (실비아)
    ev("__SLIME__.Engine.debug.warp('town', 432)"); page.wait_for_timeout(200)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(350)
    port = json.loads(ev("""(() => { const c = document.getElementById('dialogue-portrait'); const x = c.getContext('2d'); const d = x.getImageData(0, 0, c.width, c.height).data; const m = {}; let n = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; n++; const k = '#' + [d[i], d[i+1], d[i+2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; }
      return JSON.stringify({ n, m, w: c.width, h: c.height, dlg: !!__SLIME__.UI.getDialogue() }); })()"""))
    ev("__SLIME__.UI.endDialogue()"); page.wait_for_timeout(80)
    check('H6. 대화 초상화(28×40 canvas)에 실비아 정면 포즈(넓은 마녀 모자 #b98ae8 · 파란 플라스크 #4f9fe8)가 그대로 반영',
          port['dlg'] and port['n'] >= 250 and port['m'].get('#b98ae8', 0) >= 15 and port['m'].get('#4f9fe8', 0) >= 8, (port['n'], port['w'], port['h']))
    # BGM 2곡
    bgm = json.loads(ev("JSON.stringify(SL.Audio.getBgmState())"))
    check('H7. BGM 2곡 유지 — 마을 village 재생 · boss 등록',
          bgm['track'] == 'village' and bgm['playing'] is True and bgm['files']['village'].endswith('assets/audio/bgm_green_spring_village.mp3')
          and bgm['files']['boss'].endswith('assets/audio/bgm_king_slime_boss.mp3'), (bgm['track'], bgm['playing']))

    # ============================================================
    # I. 콘솔 · 요청 점검
    # ============================================================
    check('I1. 콘솔 에러 0 · 페이지 에러 0', errors == [], errors[:3])
    check('I2. 실패 요청 0 · HTTP 4xx/5xx 0 · 외부 이미지 에셋 요청 0',
          fails == [] and all(s < 400 for s, _ in statuses) and not any(re.search(r'assets/(sprites|bg|portraits)/', u) for u in reqs), fails[:3])
    check('I3. 필수 스크린샷 3장 저장 (r14n_village_spaced · r14n_npc_5_front_poses_zoom · r14n_player_side_walk_zoom)',
          os.path.isfile(f'{SHOTS}/r14n_village_spaced.png') and os.path.getsize(f'{SHOTS}/r14n_village_spaced.png') > 5000
          and os.path.isfile(f'{SHOTS}/r14n_npc_5_front_poses_zoom.png') and os.path.getsize(f'{SHOTS}/r14n_npc_5_front_poses_zoom.png') > 3500
          and os.path.isfile(f'{SHOTS}/r14n_player_side_walk_zoom.png') and os.path.getsize(f'{SHOTS}/r14n_player_side_walk_zoom.png') > 1800)
    b.close()

passed = sum(1 for _, ok, _ in results if ok)
print(f'\n==== {passed} / {len(results)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:600]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round14n.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
