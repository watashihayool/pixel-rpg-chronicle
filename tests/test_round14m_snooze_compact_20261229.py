#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2026-12-29 라운드 14m (?v=20261229m) 검증

 1. 플레이어(underwear) 8비트 외형 전면 재디자인 (js/art.js — NPC·몬스터는 그대로)
    · 목 연결(4px 목 → 2px U넥, 가로 검은 줄 없음) · 좌우 대칭 2px 얇은 양팔
    · 흰 란닝구(#f7f6f2/#ffffff/#d8d5cc) · 밝은 파랑/흰 세로줄무늬 반바지(#5b9be8/#f0f6ff)
    · 필수 스크린샷 r14m_player_underwear_fixed_zoom.png (서기 + 걷기 2프레임 10배)
 2. 포탈지기 스누즈 8비트 외형 완전 교체 — 남색 마법사 후드 로브 · 긴 회색 수염 ·
    졸린 반감은 눈(1px 가로선) · 나무 포탈 지팡이(보라/하늘 보석) — 알데릭과 100% 구별
    · 필수 스크린샷 r14m_snooze_vs_alderic_zoom.png
 3. 초록샘 마을 컴팩트 개편 — 집·대장간 건물·가판대·텐트·울타리·우물 제거, 폭 960 → 480 (한 화면)
    · 마커스 124 · 브론 196 · 알데릭 268 · 실비아 340 · 스누즈 412 (간격 72)
    · 스폰 46 · 부활 46 · 초원→마을 도착 420(스누즈 곁) · 1-1 포탈 460~478
    · 필수 스크린샷 r14m_compact_village.png
 4. 14l 기능 보존: 흰 란닝구 컨셉 · 실비아 원래 기본 문구 · HP=0 사망 방어 · 우하단 대화 버튼 없음 ·
    강화창 등급순 · 장비 눈 토글 · 정원형 보호막(36×36) · BGM 2곡 · index.html ?v=20261229m (10곳)
"""
import functools, http.server, os, socketserver, threading, json, re, sys, base64, io
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
VER = '?v=20261229m'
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

check('A1. index.html 캐시 쿼리 ?v=20261229m 10곳 · 이전 l 0곳 · 버전 0.2v',
      index_html.count(VER) == 10 and '?v=20261229l' not in index_html and '<title>모험의 숲 RPG 0.2v</title>' in index_html,
      index_html.count(VER))

snooze_block = art[art.index('const SNOOZE_PAL = {'):art.index('function drawNpc(ctx, look, x, footY, t, opt) {')]
check('A2. 스누즈 새 팔레트 — 남색 로브(#2f568a/#4a78b5/#1e3759) · 회색 수염(#cfd6e0/#eef2f7) · 포탈 보석(#b39cff/#8fe0ff) · 나무(#8a5a2a)',
      "navy: '#2f568a', navyHi: '#4a78b5', navyDk: '#1e3759'" in art
      and "beard: '#cfd6e0', beardHi: '#eef2f7'" in art
      and "gem: '#b39cff', gemHi: '#8fe0ff'" in art
      and "wood: '#8a5a2a'" in art and 'const SNOOZE_PAL = {' in art)
check('A3. drawSnooze 전면 교체 — drawChibi 호출 없음 · 1px 가로선 눈(S.eye) · 지팡이 14~17열 · stand/sit 분기 · 옛 초록 스누즈 색(#3f8a5a/#5fb07a/#2a5e3c) art.js 전체 0',
      'drawChibi' not in snooze_block and 'r(5, T + 7, 2, 1, S.eye); r(8, T + 7, 2, 1, S.eye);' in snooze_block
      and 'r(14, 4, 4, 24, O);' in snooze_block and 'if (stand) {' in snooze_block and '} else {' in snooze_block
      and not any(c in art for c in ['#3f8a5a', '#5fb07a', '#2a5e3c']))
check('A4. drawNpcProps 스누즈 — 의자·안내판 소품 제거 (걸상은 앉은 스프라이트에 포함)',
      "의자·안내판 소품 제거" in art and "x + 12, footY - 18, 10, 8" not in art)

uw_block = art[art.index('function drawUnderwearHero'):art.index('const NPC_LOOKS = {')]
check('A5. 플레이어 새 팔레트 — 흰 란닝구(#f7f6f2/#ffffff/#d8d5cc) · 파란 줄무늬(#5b9be8/#f0f6ff, 그늘 #3f78c8/#c4d8f0) · 구 팔레트(#f4f2ec/#5d9be8/#e8f2fc/#d6d2c8) 0',
      "tank: '#f7f6f2', tankHi: '#ffffff', tankDk: '#d8d5cc'" in art
      and "stripeBlue: '#5b9be8', stripeWhite: '#f0f6ff'" in art
      and not any(c in art for c in ['#f4f2ec', '#5d9be8', '#e8f2fc', '#d6d2c8']))
check('A6. 플레이어 전용 렌더러 drawUnderwearHero + drawChibi 조기 분기 + drawFrontArm 2px 얇은 팔(4px 외곽선) — NPC 는 기존 drawChibi 그대로',
      'function drawUnderwearHero(ctx, cx, footY, f, c, o) {' in art
      and 'if (c.underwear) { drawUnderwearHero(ctx, cx, footY, f, c, o); return; }' in art
      and "if (c.underwear) {" in art[art.index('function drawFrontArm'):art.index('const ATT_ANIM')]
      and "P(pts[i][0] - 1, pts[i][1], 4, 1, OUT)" in art and "P(pts[i][0], pts[i][1], 2, 1, c.skin)" in art
      and "P(0, 14 + ba, 4, 9, OUT);" in uw_block and "P(1, 15 + ba, 2, 5, c.skinDk);" in uw_block)

town_block = art[art.index('function drawTownDecor'):art.index('function drawFieldDecor')]
town_code = re.sub(r'/\*.*?\*/', '', town_block, flags=re.S)
check('A7. drawTownDecor 코드 — 집·대장간·가판대·천막·울타리·우물·나무 제거, 바닥 꽃·풀·작은 표지판·포탈 반짝임만 (drawHouse 함수 자체도 삭제)',
      'drawHouse' not in town_code and 'drawTree' not in town_code and '천막' not in town_code and '가판대' not in town_code
      and 'drawFlower(' in town_code and '포탈 옆 반짝임' in town_code and 'function drawHouse' not in art)
check('A8. config.js — town 폭 30*16 = 480 (옛 60*16 제거)',
      'town:   { id: \'town\',   name: PROVISIONAL.TOWN_NAME,  short: \'마을\',  w: 30 * 16, safe: true }' in cfg and '60 * 16' not in cfg)
wx = {k: int(re.search(r"id: '%s', name: '[^']+', role: '[^']+', x: (\d+)" % k, world).group(1)) for k in ['weapon_merchant', 'blacksmith', 'loot_merchant', 'potion_merchant', 'snooze']}
xs = [wx['weapon_merchant'], wx['blacksmith'], wx['loot_merchant'], wx['potion_merchant'], wx['snooze']]
gaps = [xs[i + 1] - xs[i] for i in range(4)]
check('A9. world.js — 마커스 124 · 브론 196 · 알데릭 268 · 실비아 340 · 스누즈 412 (NPC 간 72px · 70~85 범위) · 스누즈 map town',
      xs == [124, 196, 268, 340, 412] and all(70 <= g <= 85 for g in gaps) and "role: 'snooze', x: 412, look: 'snooze', map: 'town'" in world,
      (xs, gaps))
check('A10. engine.js — 마을 스폰·부활 46 (초기 3곳) · 초원→마을 도착 dest.w - 60 = 420 (스누즈 곁) · 스누즈 차단 ±22 유지',
      'townSpawnX: 46,' in eng and "enterMap('town', 46, { silent: true, facing: 1 });" in eng
      and eng.count("map: 'town', x: 46, facing: 1") == 2
      and "if (pt.to === 'town') enterX = dest.w - 60;" in eng
      and 'if (Math.abs(P.x - n.x) <= 22) {' in eng and 'if (Math.abs(P.x - n.x) >= 66) rt.snoozeArmed = true;' in eng)
check('A11. README 라운드 14m 기록 · ?v=20261229m',
      '라운드 14m' in readme and '?v=20261229m' in readme)

# 14l 기능 보존 정적
check('A12. 14l 기능 보존 — HERO underwear:true · 실비아 원래 기본 문구 · HP=0 사망 방어 5중 · 우하단 대화 버튼 없음 · 강화창 등급순 · 장비 눈 토글 · 정원형 보호막(cyOff -14 · rBase 17) · BGM 2곡',
      'underwear: true,' in art
      and "greet: ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?']" in world and "bye: '방문해 주셔서 감사합니다! 또 오세요~'" in world
      and 'if (rt.death || i >= rt.projectiles.length) return;' in eng and 'if (!rt.death && state.player.hp <= 0) onPlayerDeath();' in eng
      and '} catch (e) {' in js_src['main.js'] and 'if (!(state.player.hp > 0)) state.player.hp' in eng
      and 'btn-talk' not in index_html and 'btn-talk' not in ui and 'btnTalk' not in ui
      and "CONST SHIELD_BUBBLE = { cyOff: -14, rBase: 17 }" not in art and 'SHIELD_BUBBLE = { cyOff: -14, rBase: 17 }' in rnd
      and "if (m === 4 && !st.quests.mainDone[4] && !st.flags.sylviaM5Intro)" in ui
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

    def fresh():
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(700)
        page.click('#btn-new'); page.wait_for_timeout(320)
        if page.is_visible('#confirm-new-yes'):
            page.click('#confirm-new-yes'); page.wait_for_timeout(260)
        ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(120)

    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1100)
    check('B1. 로컬 HTTP 200 · 타이틀 「모험의 숲 RPG 0.2v」 · 콘솔 에러 0',
          resp.status == 200 and page.title() == '모험의 숲 RPG 0.2v' and errors == [], (resp.status, page.title(), errors[:2]))

    # ============================================================
    # C. 스프라이트 픽셀 — 플레이어 재디자인 (서기/걷기)
    # ============================================================
    spr_js = """(() => {
      function render(pose) {
        const c = document.createElement('canvas'); c.width = 16; c.height = 28;
        const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        const P = Object.assign({ x: 8, y: 28, facing: 1, onGround: true, moving: false, animT: 0.3 }, pose);
        SL.Art.drawPlayer(x, P, pose.t != null ? pose.t : 0.3, false, 0, 0, 0, false, 0);
        return c;
      }
      function info(c) {
        const d = c.getContext('2d').getImageData(0, 0, 16, 28).data; const m = {}; const rows = [];
        for (let y = 0; y < 28; y++) { let s = ''; for (let x = 0; x < 16; x++) { const i = (y * 16 + x) * 4;
          if (d[i + 3] < 128) { s += '.......'; continue; }
          const k = '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; s += k; } rows.push(s); }
        return { m: m, rows: rows };
      }
      const idle = render({ t: 0.3 });
      const walk1 = render({ t: 0.3, moving: true, animT: 0.095 });
      const walk2 = render({ t: 0.3, moving: true, animT: 0.275 });
      // 원격 플레이어 팔레트
      const cR = document.createElement('canvas'); cR.width = 16; cR.height = 28; const xr = cR.getContext('2d'); xr.imageSmoothingEnabled = false;
      SL.Art.drawPlayer(xr, { x: 8, y: 28, facing: 1, onGround: true, moving: false, animT: 0.3 }, 0.3, false, 0, 0, 0, false, 0, SL.Art.heroPalette('remote_uid_1'));
      const out = { idle: info(idle), walk1: info(walk1), walk2: info(walk2), remote: info(cR) };
      out.png = { idle: idle.toDataURL('image/png'), walk1: walk1.toDataURL('image/png'), walk2: walk2.toDataURL('image/png') };
      return JSON.stringify(out);
    })()"""
    spr = json.loads(ev(spr_js))
    mi = spr['idle']['m']; ri = spr['idle']['rows']

    def px(row, col):
        return ri[row][col * 7:(col + 1) * 7]

    check('C1. 플레이어 팔레트 — 흰 란닝구(#f7f6f2/#ffffff/#d8d5cc) · 파란 줄무늬 반바지(#5b9be8/#f0f6ff) · 허리 밴드(#5b9be8/#3f78c8) · 옛 팔레트(#f4f2ec/#5d9be8/#e8f2fc/#4f8fd8/#e2503c) 0px',
          mi.get('#f7f6f2', 0) >= 12 and mi.get('#ffffff', 0) >= 2 and mi.get('#d8d5cc', 0) >= 6
          and mi.get('#5b9be8', 0) >= 4 and mi.get('#f0f6ff', 0) >= 4 and mi.get('#3f78c8', 0) >= 2 and mi.get('#c4d8f0', 0) >= 1
          and not any(mi.get(c2, 0) for c2 in ['#f4f2ec', '#5d9be8', '#e8f2fc', '#d6d2c8', '#4f8fd8', '#7cb2f2', '#3567a8', '#e2503c', '#3d4a6b']),
          {k: mi.get(k, 0) for k in ['#f7f6f2', '#ffffff', '#d8d5cc', '#5b9be8', '#f0f6ff', '#3f78c8', '#c4d8f0', '#f4f2ec', '#4f8fd8']})
    # 목 연결 — 11행: 가로 검은 줄 없음, 6~9열 피부(4px) → 14행 2px U넥 → 15행 닫힘
    r11 = ri[11]; r12 = ri[12]; r13 = ri[13]; r14 = ri[14]; r15 = ri[15]
    skin = '#ffd9b0'; out = '#2a2030'
    check('C2. 목 연결부 — 11행 6~9열 피부 4px 연속(가로 OUT 0px) · 12~13행도 OUT 0px · 14행 U넥 7~8열 2px 피부 · 15행 닫힘 · 10행 턱 외곽선 1줄만',
          px(11, 6) == skin and px(11, 7) == skin and px(11, 8) == skin and px(11, 9) == skin
          and all(px(11, c2) != out for c2 in range(4, 12))
          and all(px(12, c2) != out for c2 in range(4, 12)) and all(px(13, c2) != out for c2 in range(4, 12))
          and px(14, 7) == skin and px(14, 8) == '#eab68e' and all(px(15, c2) != skin for c2 in range(4, 12))
          and all(px(10, c2) == out for c2 in range(4, 12)),
          [ri[11], ri[14]])
    # 양팔 대칭 — 17행: 0열 OUT · 1~2열 피부(그늘) · 3열 OUT | 12열 OUT · 13~14열 피부 · 15열 OUT
    check('C3. 양팔 좌우 대칭 2px — 17행: OUT(0) 피부(1~2) OUT(3) | OUT(12) 피부(13~14) OUT(15) · 팔 두께 2px 균일 · 몸통 외곽선과 분리',
          px(17, 0) == out and px(17, 1) == '#eab68e' and px(17, 2) == '#eab68e' and px(17, 3) == out
          and px(17, 12) == out and px(17, 13) == skin and px(17, 14) == skin and px(17, 15) == out
          and px(18, 1) == '#eab68e' and px(18, 2) == '#eab68e' and px(18, 13) == skin and px(18, 14) == skin
          and px(18, 0) == out and px(18, 15) == out and px(20, 13) == skin and px(21, 14) == skin,
          [ri[17], ri[18], ri[20]])
    # 란닝구 어깨끈 + U넥
    check('C4. 흰 민소매 란닝구 — 11행 어깨끈(4~5열 #ffffff, 10~11열 #f7f6f2) · 몸판(15~18행) · 밑단 19행 #d8d5cc · 20행 파란 허리 밴드',
          px(11, 4) == '#ffffff' and px(11, 5) == '#ffffff' and px(11, 10) == '#f7f6f2' and px(11, 11) == '#f7f6f2'
          and sum(1 for c2 in range(4, 12) if px(16, c2) in ('#f7f6f2', '#ffffff', '#d8d5cc')) == 8
          and all(px(19, c2) == '#d8d5cc' for c2 in range(4, 12))
          and px(20, 4) == '#5b9be8' and px(20, 11) == '#3f78c8',
          [ri[11], ri[16], ri[19], ri[20]])
    # 반바지 세로 줄무늬 21행 + 22행
    row21 = [px(21, c2) for c2 in range(4, 12)]
    check('C5. 파란 줄무늬 반바지 — 21행 4~11열 흰/파랑 1px 교대 8칸(#f0f6ff×4 · #5b9be8×4) · 22행 밑단이 21행과 같은 세로 줄(뒷다리 그늘 #3f78c8/#c4d8f0 · 앞다리 #5b9be8/#f0f6ff) · 23~24행 맨다리 · 25~27행 부츠',
          row21 == ['#f0f6ff', '#5b9be8'] * 4
          and px(22, 5) == '#3f78c8' and px(22, 6) == '#c4d8f0' and px(22, 9) == '#5b9be8' and px(22, 10) == '#f0f6ff'
          and px(23, 5) == '#eab68e' and px(23, 9) == skin and px(24, 9) == skin
          and px(26, 5) in ('#6a4526', '#8f5f36') and px(26, 9) in ('#6a4526', '#8f5f36'),
          (row21, [ri[22], ri[23], ri[26]]))
    # 걷기 프레임 차이
    rows1 = spr['walk1']['rows']; rows2 = spr['walk2']['rows']
    low = lambda rs: ''.join(rs[r] for r in (22, 23, 24, 25, 26, 27))
    check('C6. 걷기 3프레임 — 하단(22~27행) 실루엣이 서기/걷기1/걷기2 모두 다르다 (반바지 줄무늬도 프레임마다 선명)',
          low(ri) != low(rows1) and low(rows1) != low(rows2) and low(ri) != low(rows2)
          and spr['walk1']['m'].get('#5b9be8', 0) >= 3 and spr['walk2']['m'].get('#f0f6ff', 0) >= 3,
          (low(ri)[:20], low(rows1)[:20], low(rows2)[:20]))
    check('C7. 원격 플레이어(heroPalette(uid))도 같은 새 복장 — #f7f6f2/#5b9be8/#f0f6ff 존재 · 옛 셔츠 #4f8fd8 0',
          spr['remote']['m'].get('#f7f6f2', 0) >= 12 and spr['remote']['m'].get('#5b9be8', 0) >= 4 and spr['remote']['m'].get('#4f8fd8', 0) == 0)

    # 10배 확대 합성 (서기 + 걷기 2프레임)
    panels = []
    for k in ['idle', 'walk1', 'walk2']:
        data = base64.b64decode(spr['png'][k].split(',')[1])
        im = Image.open(io.BytesIO(data)).convert('RGBA').resize((160, 280), Image.NEAREST)
        panels.append(im)
    comp = Image.new('RGBA', (3 * 160 + 4 * 20, 280 + 40), (98, 204, 82, 255))
    xx = 20
    for im in panels:
        comp.alpha_composite(im, (xx, 20)); xx += 180
    comp.convert('RGB').save(f'{SHOTS}/r14m_player_underwear_fixed_zoom.png')
    check('C8. 스크린샷 r14m_player_underwear_fixed_zoom.png (서기 + 걷기 2프레임 10배 확대) 저장',
          os.path.isfile(f'{SHOTS}/r14m_player_underwear_fixed_zoom.png') and os.path.getsize(f'{SHOTS}/r14m_player_underwear_fixed_zoom.png') > 1500
          and comp.width == 560)

    # ============================================================
    # D. 스누즈 새 외형 픽셀 — 앉기/서기 + 알데릭과 완전 구별
    # ============================================================
    sn_js = """(() => {
      function render(look, stand) {
        const c = document.createElement('canvas'); c.width = 18; c.height = 28;
        const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        SL.Art.drawNpc(x, look, 8, 28, 0.4, { stand: !!stand });
        const d = x.getImageData(0, 0, 18, 28).data; const m = {}; const rows = []; let top = 28;
        for (let y = 0; y < 28; y++) { let s = ''; for (let xx = 0; xx < 18; xx++) { const i = (y * 18 + xx) * 4;
          if (d[i + 3] < 128) { s += '.......'; continue; }
          if (y < top) top = y;
          const k = '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; s += k; } rows.push(s); }
        return { m: m, rows: rows, top: top, png: c.toDataURL('image/png') };
      }
      return JSON.stringify({ stand: render('snooze', true), sit: render('snooze', false), alderic: render('loot', false) });
    })()"""
    sn = json.loads(ev(sn_js))
    ss = sn['stand']; sc = sn['sit']; al = sn['alderic']
    sm = ss['m']; cm = sc['m']; am = al['m']

    def spx(rows, row, col):
        return rows[row][col * 7:(col + 1) * 7]

    check('D1. 스누즈(서기) — 남색 로브(#2f568a/#4a78b5/#1e3759) · 회색 수염(#cfd6e0/#eef2f7) · 나무 지팡이(#8a5a2a/#b07a42) · 포탈 보석(#b39cff/#8fe0ff) · 옛 초록(#3f8a5a/#5fb07a/#2a5e3c) 0px',
          sm.get('#2f568a', 0) >= 40 and sm.get('#4a78b5', 0) >= 12 and sm.get('#1e3759', 0) >= 8
          and sm.get('#cfd6e0', 0) >= 20 and sm.get('#eef2f7', 0) >= 6
          and sm.get('#8a5a2a', 0) >= 15 and sm.get('#b07a42', 0) >= 10
          and sm.get('#b39cff', 0) >= 2 and sm.get('#8fe0ff', 0) >= 2
          and not any(sm.get(c2, 0) for c2 in ['#3f8a5a', '#5fb07a', '#2a5e3c', '#9cff7a', '#4f9a5a', '#356e3d']),
          {k: sm.get(k, 0) for k in ['#2f568a', '#4a78b5', '#1e3759', '#cfd6e0', '#eef2f7', '#b39cff', '#8fe0ff', '#8a5a2a', '#3f8a5a']})
    check('D2. 스누즈 졸린 반감은 눈 — 7행 5~6·8~9열 #1c1a24 1px 가로선(각 2px) · 6행은 회색 눈썹(#cfd6e0) · 눈 행 높이 1px',
          spx(ss['rows'], 7, 5) == '#1c1a24' and spx(ss['rows'], 7, 6) == '#1c1a24' and spx(ss['rows'], 7, 7) != '#1c1a24'
          and spx(ss['rows'], 7, 8) == '#1c1a24' and spx(ss['rows'], 7, 9) == '#1c1a24'
          and spx(ss['rows'], 6, 5) == '#cfd6e0' and spx(ss['rows'], 6, 8) == '#cfd6e0'
          and spx(ss['rows'], 8, 7) != '#1c1a24' and spx(ss['rows'], 5, 5) != '#1c1a24',
          [ss['rows'][6], ss['rows'][7], ss['rows'][8]])
    # 지팡이 세로 기둥: 14~17열에 4~26행 나무색 + 보석 1~2행 15~16열
    staff_ok = all(spx(ss['rows'], r, 15) in ('#b07a42', '#2a2030') and spx(ss['rows'], r, 16) in ('#8a5a2a', '#2a2030') for r in list(range(6, 15)) + list(range(19, 24)))
    check('D3. 나무 포탈 지팡이 — 15~16열 세로 나무 기둥(6~14·19~23행, 16~17행은 잡은 손) · 꼭대기 보석 1~2행 15~16열(#8fe0ff/#b39cff)',
          staff_ok and spx(ss['rows'], 1, 15) == '#8fe0ff' and spx(ss['rows'], 1, 16) == '#b39cff'
          and spx(ss['rows'], 2, 15) == '#8fe0ff' and spx(ss['rows'], 2, 16) == '#b39cff'
          and all(spx(ss['rows'], 10, c2) == '#' for c2 in (13, 14)) is False,
          [ss['rows'][1], ss['rows'][15]])
    check('D4. 앉은 자세(sit) — 후드 꼭대기가 4행(서기는 0행)이라 4px 낮다 · Zzz(#fff2a8/#ffd94a) 표시 · 서기에는 Zzz 없음 · 수염·로브·지팡이 동일 팔레트',
          spx(sc['rows'], 4, 7) == '#4a78b5' and spx(ss['rows'], 0, 7) == '#4a78b5' and spx(sc['rows'], 0, 7) == '.......'
          and cm.get('#fff2a8', 0) >= 4 and cm.get('#ffd94a', 0) >= 2
          and sm.get('#fff2a8', 0) == 0 and cm.get('#2f568a', 0) >= 30 and cm.get('#cfd6e0', 0) >= 20 and cm.get('#b39cff', 0) >= 2,
          (ss['top'], sc['top'], sc['rows'][0][:40], cm.get('#fff2a8', 0), sm.get('#fff2a8', 0)))
    # 알데릭 vs 스누즈: 공유 색(외곽선·눈 제외) 0 · 픽셀 차이 큼
    shared = set(k for k in (set(sm) & set(am)) if sm.get(k, 0) > 0 and am.get(k, 0) > 0 and k not in ('#2a2030', '#1c1a24'))
    diff = sum(1 for r in range(28) for c2 in range(18) if spx(ss['rows'], r, c2) != spx(al['rows'], r, c2))
    check('D5. 스누즈 vs 알데릭 100% 구별 — 공유 색(외곽선·눈 제외) 0 · 18×28 격자 중 다른 칸 300개 이상 · 알데릭 초록(#4f9a5a/#356e3d)은 스누즈에 0 · 알데릭은 지팡이 없음(15~16열 나무색 0)',
          shared == set() and diff >= 300 and am.get('#4f9a5a', 0) >= 10
          and not any(am.get(k, 0) for k in ['#2f568a', '#cfd6e0', '#b39cff', '#8fe0ff'])
          and sum(1 for r in range(4, 24) if spx(al['rows'], r, 15) in ('#8a5a2a', '#b07a42')) == 0,
          (sorted(shared), diff))

    # ============================================================
    # E. 새 모험 시작 → 컴팩트 초록샘 마을
    # ============================================================
    page.click('#btn-new'); page.wait_for_timeout(800)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(400)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(500)
    s0 = st()
    world_rt = json.loads(ev("JSON.stringify({ w: SL.CFG.MAPS.town.w, cam: SL.Engine.rt.cam.x, xs: SL.World.MAP_DATA.town.npcs.map(id => SL.World.NPCS[id].x), portal: SL.World.MAP_DATA.town.portals, signs: SL.World.MAP_DATA.town.signs })"))
    check('E1. 새 모험 시작 → 초록샘 마을 x=46 · 마을 폭 480 · 카메라 0(한 화면 고정) · NPC xs [124,196,268,340,412] · 1-1 초원 포탈 유지',
          s0['map'] == 'town' and abs(s0['x'] - 46) < 0.5 and world_rt['w'] == 480 and world_rt['cam'] == 0
          and world_rt['xs'] == [124, 196, 268, 340, 412] and world_rt['portal'] == [{'side': 'right', 'to': 'meadow', 'label': '1-1 초원 →'}],
          (s0['map'], s0['x'], world_rt))
    # 마을 캔버스 픽셀: 옛 건물 색 0 · 새 스누즈/플레이어/NPC 색 존재 · 포탈 기둥 존재
    townpx = json.loads(ev("""(() => { const c = document.getElementById('game'), x = c.getContext('2d'); const d = x.getImageData(0, 140, 480, 100).data; const m = {};
      for (let i = 0; i < d.length; i += 4) { const k = '#' + [d[i], d[i+1], d[i+2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; }
      // 포탈 영역(440~479, 160~208) 픽셀
      const pd = x.getImageData(440, 160, 40, 48).data; const pm = {};
      for (let i = 0; i < pd.length; i += 4) { const k = '#' + [pd[i], pd[i+1], pd[i+2]].map(v => v.toString(16).padStart(2, '0')).join(''); pm[k] = (pm[k] || 0) + 1; }
      return JSON.stringify({ m: m, pm: pm }); })()"""))
    tm = townpx['m']; pm = townpx['pm']
    oldb = ['#e8d8b8', '#cbb894', '#4a6a9a', '#6a8aba', '#9a9aa2', '#7a7a82', '#efe0f0', '#cdb8d0', '#a87ae8', '#d97a3a', '#f2d0a0', '#5a4a3a']
    check('E2. 컴팩트 마을 캔버스 — 옛 집·대장간·가판대·텐트·화덕 색 0px · 새 스누즈 남색 로브(#2f568a) · 플레이어 흰 란닝구(#f7f6f2)+줄무늬(#5b9be8) · NPC 4인 색 모두 한 화면에 존재',
          not any(tm.get(k, 0) for k in oldb) and tm.get('#2f568a', 0) >= 8 and tm.get('#f7f6f2', 0) >= 8 and tm.get('#5b9be8', 0) >= 4
          and tm.get('#4f9a5a', 0) >= 8 and tm.get('#8a5ad0', 0) >= 8 and tm.get('#6a6a72', 0) >= 2 and tm.get('#c94f3d', 0) >= 2,
          ([(k, tm.get(k, 0)) for k in oldb if tm.get(k, 0)], {k: tm.get(k, 0) for k in ['#2f568a', '#f7f6f2', '#5b9be8', '#4f9a5a', '#8a5ad0', '#6a6a72', '#c94f3d']}))
    check('E3. 1-1 초원 포탈이 화면 오른쪽 끝에 표시 — 포탈 기둥(#6a5a9a/#8a7aba)·아치(#7a6aba) 픽셀 존재',
          (pm.get('#6a5a9a', 0) + pm.get('#8a7aba', 0) + pm.get('#7a6aba', 0)) >= 20, {k: pm.get(k, 0) for k in ['#6a5a9a', '#8a7aba', '#7a6aba']})
    shot('r14m_compact_village')
    check('E4. 스크린샷 r14m_compact_village.png — 집·텐트 없이 한눈에 들어오는 초록샘 마을 전체(플레이어 + NPC 5인 + 1-1 포탈)',
          os.path.isfile(f'{SHOTS}/r14m_compact_village.png') and os.path.getsize(f'{SHOTS}/r14m_compact_village.png') > 40000)

    # 스누즈 vs 알데릭 확대 비교 이미지 (스프라이트 12배 3패널 + 인게임 크롭)
    sn_panels = []
    for k in ['stand', 'sit', 'alderic']:
        data = base64.b64decode(sn[k]['png'].split(',')[1])
        im = Image.open(io.BytesIO(data)).convert('RGBA').resize((18 * 12, 28 * 12), Image.NEAREST)
        sn_panels.append(im)
    spw = 3 * 216 + 4 * 24
    full = Image.open(f'{SHOTS}/r14m_compact_village.png').convert('RGB')
    g = full.width / 480.0
    crop = full.crop((int(246 * g), int((208 - 62) * g), int(452 * g), int((208 + 16) * g)))
    crop = crop.resize((crop.width * 2, crop.height * 2), Image.NEAREST)
    Wc = max(spw, crop.width) + 40
    Hc = 28 * 12 + 30 + crop.height + 40
    comp2 = Image.new('RGB', (Wc, Hc), (98, 204, 82))
    xx = 20
    for im in sn_panels:
        comp2.paste(im, (xx, 20), im); xx += 240
    comp2.paste(crop, (20, 28 * 12 + 50))
    comp2.save(f'{SHOTS}/r14m_snooze_vs_alderic_zoom.png')
    check('E5. 스크린샷 r14m_snooze_vs_alderic_zoom.png — 스누즈(서기·앉기) vs 알데릭 12배 나란히 + 인게임 크롭(이름표 포함)',
          os.path.isfile(f'{SHOTS}/r14m_snooze_vs_alderic_zoom.png') and os.path.getsize(f'{SHOTS}/r14m_snooze_vs_alderic_zoom.png') > 8000)
    # 인게임 스누즈 앉은 자세 + 서기 자세 캔버스 확인
    ev("(() => { const E=SL.Engine, s=E.getState(); s.flags.diedOnce = true; s.flags.scrollBoughtOnce = true; E.rt.snoozeStand = true; E.rt.snoozeEvent = false; })()")
    page.wait_for_timeout(300)
    sn_canvas = json.loads(ev("""(() => { const c = document.getElementById('game'), x = c.getContext('2d'); const d = x.getImageData(404, 170, 36, 40).data; const m = {};
      for (let i = 0; i < d.length; i += 4) { const k = '#' + [d[i], d[i+1], d[i+2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; }
      return JSON.stringify(m); })()"""))
    check('E6. 인게임 스누즈(서기) 캔버스 — 남색 로브(#2f568a) · 수염(#cfd6e0) · 보석(#b39cff) · 옛 초록(#3f8a5a) 0',
          sn_canvas.get('#2f568a', 0) >= 20 and sn_canvas.get('#cfd6e0', 0) >= 8 and sn_canvas.get('#b39cff', 0) >= 2 and sn_canvas.get('#3f8a5a', 0) == 0,
          {k: sn_canvas.get(k, 0) for k in ['#2f568a', '#cfd6e0', '#b39cff', '#3f8a5a']})

    # ============================================================
    # F. NPC 배치 · 클릭 히트박스 · 근접 대화
    # ============================================================
    hit = json.loads(ev("""(() => { const E = SL.Engine, W = SL.World, GY = W.GY;
      const out = {};
      W.MAP_DATA.town.npcs.forEach(id => { const n = W.NPCS[id]; out[id] = { at: E.npcAtWorld(n.x, GY - 10), left: E.npcAtWorld(n.x - 16, GY - 10), right: E.npcAtWorld(n.x + 16, GY -10), off: E.npcAtWorld(n.x + 17, GY - 10) }; });
      return JSON.stringify(out); })()"""))
    check('F1. NPC 클릭 히트박스(±16px) — 각 NPC 중심·±16은 그 NPC, ±17은 빈칸(간격 72라 서로 안 겹침)',
          all(v['at'] == k and v['left'] == k and v['right'] == k and v['off'] is None for k, v in hit.items()), hit)
    near = {}
    for nid, nx in [('weapon_merchant', 124), ('blacksmith', 196), ('loot_merchant', 268), ('potion_merchant', 340), ('snooze', 412)]:
        ev(f"__SLIME__.Engine.debug.warp('town', {nx})"); page.wait_for_timeout(120)
        near[nid] = st()['nearbyNpc']
    ev("__SLIME__.Engine.debug.warp('town', 70)"); page.wait_for_timeout(120)
    near['none@70'] = st()['nearbyNpc']
    check('F2. NPC 근접(42px) — 각 NPC 좌표에서 nearbyNpc 일치 · x=70(스폰 부근, 마커스 54px)에서는 null (이름표·힌트 안 겹침)',
          near == {'weapon_merchant': 'weapon_merchant', 'blacksmith': 'blacksmith', 'loot_merchant': 'loot_merchant', 'potion_merchant': 'potion_merchant', 'snooze': 'snooze', 'none@70': None}, near)

    # ============================================================
    # G. 컴팩트 마을 동작 — 스누즈 차단·구매·포탈 통과·도착 좌표·사망 부활
    # ============================================================
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState();
      s.flags.diedOnce = true; s.flags.scrollBoughtOnce = false; s.player.gold = 50; E.save();
      E.debug.warp('town', 350); E.rt.snoozeArmed = true; })()"""); page.wait_for_timeout(250)
    page.keyboard.down('d')
    for _ in range(55):
        page.wait_for_timeout(70)
        if ev("!!__SLIME__.UI.getDialogue()"): break
    page.keyboard.up('d')
    d0 = dlg(); sA = st()
    check('G1. 스누즈(첫 사망 후) — x=350에서 걸어가면 412±22(=370)에서 멈추고 일어서서 첫 대사 4줄 (x ≤ 402.6)',
          sA['snooze']['stand'] is True and sA['snooze']['event'] is True and sA['x'] <= 402.6 and sA['x'] >= 350
          and d0 and d0['lines'][0] == '이봐, 젊은 모험가.' and d0['lines'][-1] == '구매하겠어?' and len(d0['lines']) == 4,
          (round(sA['x'], 1), d0 and len(d0['lines'])))
    advance_all(); page.wait_for_timeout(180)
    ok_shop = ev("document.getElementById('modal-title').textContent") == '포탈지기 스누즈' and '초록샘 마을 귀환서' in page.inner_text('#modal-body') and '가격 10G' in page.inner_text('#modal-body')
    page.click('[data-buy="scroll"]'); page.wait_for_timeout(180)
    sB = st()
    page.click('#shop-close-btn'); page.wait_for_timeout(150); advance_all(); page.wait_for_timeout(100)
    page.keyboard.down('d')
    for _ in range(70):
        page.wait_for_timeout(70)
        if st()['map'] == 'meadow': break
    page.keyboard.up('d')
    check('G2. 구매창(10G) → 구매 후 자동 차단 해제 · 1-1 포탈(470)을 지나 초원 이동',
          ok_shop and sB['flags']['scrollBoughtOnce'] is True and st()['map'] == 'meadow' and not ev("!!__SLIME__.UI.getDialogue()"),
          (ok_shop, sB['flags'].get('scrollBoughtOnce'), st()['map']))
    # 초원 → 마을 도착 좌표 420 (스누즈 곁)
    ev("__SLIME__.Engine.debug.warp('meadow', 24)"); page.wait_for_timeout(250)
    page.keyboard.down('a')
    for _ in range(60):
        page.wait_for_timeout(70)
        if st()['map'] == 'town': break
    page.keyboard.up('a')
    page.wait_for_timeout(250)
    sC = st()
    check('G3. 1-1 초원 → 초록샘 마을 도착 좌표 = dest.w - 60 = 420 (포탈 470에서 50px · 스누즈 412 바로 곁)',
          sC['map'] == 'town' and abs(sC['x'] - 420) < 6, (sC['map'], round(sC['x'], 1)))
    # 구매 전 상태로 되돌려 초원→마을 도착 시 스누즈 재방문 대사가 뜨는지
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState(); s.flags.diedOnce = true; s.flags.scrollBoughtOnce = false; E.save();
      E.debug.warp('meadow', 24); E.rt.snoozeArmed = true; })()"""); page.wait_for_timeout(250)
    page.keyboard.down('a')
    for _ in range(60):
        page.wait_for_timeout(70)
        if st()['map'] == 'town': break
    page.keyboard.up('a'); page.wait_for_timeout(300)
    dBack = dlg(); sD = st()
    check('G4. (구매 전) 초원에서 마을로 돌아오면 도착 지점(420)이 스누즈 곁이라 바로 일어서서 재방문 대사(1차 4줄)로 막는다',
          sD['map'] == 'town' and sD['snooze']['stand'] is True and sD['snooze']['event'] is True and abs(sD['x'] - 422) < 0.6
          and dBack and dBack['lines'][0] == '이봐, 젊은 모험가.',
          (round(sD['x'], 1), sD['snooze'], dBack and dBack['lines'][:1]))
    advance_all(); page.wait_for_timeout(120); ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(120)

    # HP=0 사망 버그 방어 + 부활 좌표 46
    ev("__SLIME__.Engine.debug.warp('swamp', 380)"); page.wait_for_timeout(400)
    errn = len(errors)
    ev("""(() => { const E = __SLIME__.Engine; E.debug.setHp(1); E.rt.projectiles.length = 0;
        E.rt.projectiles.push({x: E.P.x - 160, y: 200, vx: 0, vy: 0, w: 9, h: 5, dmg: 12, life: 9, kind: 'spike'});
        E.rt.projectiles.push({x: E.P.x, y: 200, vx: 0, vy: 0, w: 9, h: 5, dmg: 12, life: 9, kind: 'spike'}); })()""")
    page.wait_for_timeout(500)
    sE = st()
    rev = ev("JSON.stringify(SL.Engine.debug.advanceDeath(10))"); page.wait_for_timeout(400)
    sF = st()
    check('G5. HP=0 사망 방어(투사체 2개 치명타 → 사망 · 콘솔 에러 0) · 부활 후 초록샘 마을 x=46 · HP 100',
          sE['hp'] == 0 and sE['death'] is not None and len(errors) == errn and sF['map'] == 'town' and sF['death'] is None
          and sF['hp'] == 100 and abs(sF['x'] - 46) < 0.6,
          (sE['death'] and sE['death']['phase'], sF['map'], round(sF['x'], 1), sF['hp'], errors[errn:]))

    # ============================================================
    # H. 14l 기능 보존 런타임
    # ============================================================
    fresh()
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState();
      s.quests.main = 7; s.quests.mainDone = s.quests.mainDone.map((v, i) => i < 7 ? true : v); s.player.lv = 1; s.player.gold = 100; E.save(); E.debug.warp('town', 340); })()""")
    page.wait_for_timeout(250)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    svd = dlg(); advance_all(); page.wait_for_timeout(150)
    sv_shop = ev("document.getElementById('modal-title').textContent")
    page.click('#shop-close-btn'); page.wait_for_timeout(180)
    svb = dlg(); advance_all(); page.wait_for_timeout(100); ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(80)
    check('H1. 실비아 원래 기본 문구 복원 유지 — 「안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?」 → 물약 상점 → 닫으면 「방문해 주셔서 감사합니다! 또 오세요~」',
          svd and svd['lines'] == ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'] and sv_shop == '실비아의 물약 상점'
          and svb and svb['lines'] == ['방문해 주셔서 감사합니다! 또 오세요~'], (svd and svd['lines'], sv_shop, svb and svb['lines']))
    # 강화창 기본 정렬 등급순 (브론 196)
    ev("(() => { const E = __SLIME__.Engine; E.debug.giveStick(); E.debug.warp('town', 196); })()"); page.wait_for_timeout(250)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(200)
    page.click('#forge-type-weapon'); page.wait_for_timeout(220)
    sorts = page.locator('#forge-sorts [data-sort]').all_inner_texts()
    on0 = ev("document.querySelector('#forge-sorts [data-sort=rarity]').classList.contains('on') && document.querySelector('#forge-sorts [data-sort=rarity]').getAttribute('aria-pressed') === 'true'")
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)
    check('H2. 강화창 무기 목록 기본 정렬 등급순 유지 (등급순 · 강화순 · 획득순 · rarity on)',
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
    # 우하단 대화 버튼 없음 · E 대화
    ev("(() => { const E = __SLIME__.Engine, s = E.getState(); s.quests.mainDone[0] = true; s.quests.main = 7; E.save(); })()")
    ev("__SLIME__.Engine.debug.warp('town', 124)"); page.wait_for_timeout(250)
    page.keyboard.press('e'); page.wait_for_timeout(200)
    de = dlg(); ev("__SLIME__.UI.endDialogue()"); page.wait_for_timeout(80)
    check('H5. 우하단 대화 버튼 없음 · 가까운 마커스 E 키 대화 열림', page.locator('#btn-talk').count() == 0 and de and de['npcId'] == 'weapon_merchant', de and de['npcId'])
    # BGM 2곡
    bgm = json.loads(ev("JSON.stringify(SL.Audio.getBgmState())"))
    check('H6. BGM 2곡 유지 — 마을 village 재생 · boss 등록',
          bgm['track'] == 'village' and bgm['playing'] is True and bgm['files']['village'].endswith('assets/audio/bgm_green_spring_village.mp3')
          and bgm['files']['boss'].endswith('assets/audio/bgm_king_slime_boss.mp3'), (bgm['track'], bgm['playing']))

    # ============================================================
    # I. 콘솔 · 요청 점검
    # ============================================================
    check('I1. 콘솔 에러 0 · 페이지 에러 0', errors == [], errors[:3])
    check('I2. 실패 요청 0 · HTTP 4xx/5xx 0 · 외부 이미지 에셋 요청 0',
          fails == [] and all(s < 400 for s, _ in statuses) and not any(re.search(r'assets/(sprites|bg|portraits)/', u) for u in reqs), fails[:3])
    check('I3. 필수 스크린샷 3장 저장 (r14m_compact_village · r14m_snooze_vs_alderic_zoom · r14m_player_underwear_fixed_zoom)',
          os.path.isfile(f'{SHOTS}/r14m_compact_village.png') and os.path.getsize(f'{SHOTS}/r14m_compact_village.png') > 30000
          and os.path.isfile(f'{SHOTS}/r14m_snooze_vs_alderic_zoom.png') and os.path.getsize(f'{SHOTS}/r14m_snooze_vs_alderic_zoom.png') > 8000
          and os.path.isfile(f'{SHOTS}/r14m_player_underwear_fixed_zoom.png') and os.path.getsize(f'{SHOTS}/r14m_player_underwear_fixed_zoom.png') > 1500)
    b.close()

passed = sum(1 for _, ok, _ in results if ok)
print(f'\n==== {passed} / {len(results)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:600]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round14m.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
