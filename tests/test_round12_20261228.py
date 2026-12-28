#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""슬라임 연대기 — 2026-12-28 23:00(미실행) + 23:34 요청 통합 업데이트 (라운드 12 · ?v=20261228m)

A. 점프 충격파 빨간 경고 = 실제 판정 돔(반타원) 1:1 일치 + 범위 1.25배 (레드 46→57.5 · 킹 92→115)
B. 킹 슬라임 3페이즈 「최후의 발악 킹 슬라임」 크기 축소 (26×26 · 점프 40px로 넘을 수 있음 · 히트박스 일치)
C. 킹 슬라임 페이즈 전환 컷신 (1→2 터지며 분열 · 2→3 검은 점액 합체 · 무적/입력 잠금 · 끝나면 정상 복귀)
D. 킹 슬라임 2페이즈 분열체(블랙 그린·옐로우·레드) 전투 수치 = 원본의 1.5배
E. 강화석 목표 등급 선택 분해 (★1 ~ ★(원본-1)) · 결과 = 입력 개수 × 2^(원본-목표)
F. 합성·분해 개수 팝업 [+10] [+100] [Max] 만
G. 숫자 표시 전역 규칙 (일반 1자리 내림 · 강화 확률만 2자리 내림 · 1,000+ → k · 1,000,000+ → m · 실제 값 유지)
H. 레드 슬라임 전리품 가격·경험치 5 고정 (분열체 EXP 4 → 5)
I. 레벨업 HP/ATK 공식 (n = lv - 1): HP = (n² + 19n)/2 + 100 · ATK = (n² + 19n + 100)/10 (부동소수점 보정)
스크린샷: /workspace/work/slime-rpg-shots/r12_*.png
"""
import functools, http.server, os, socketserver, threading, json, time, re
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
results = []

def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

handler = functools.partial(Quiet, directory=ROOT)
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 0), handler)
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/index.html'

with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
    errors, fails = [], []
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('response', lambda r: fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None)
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))
    shot = lambda n, **kw: page.screenshot(path=f'{SHOTS}/{n}.png', **kw)

    def fresh():
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(500)
        page.click('#btn-new'); page.wait_for_timeout(200)
        if page.is_visible('#confirm-new-yes'): page.click('#confirm-new-yes'); page.wait_for_timeout(380)
        if page.is_visible('#modal'): ev("__SLIME__.UI.closeModal()")
        ev("__SLIME__.UI.endDialogue()")
        page.wait_for_timeout(140)

    page.goto(URL, wait_until='load'); page.wait_for_timeout(700)

    # ============================================================
    # A. 설정 · 공식 단위 검증
    # ============================================================
    html = ev("(async () => await (await fetch('index.html')).text())()")
    check('A0. index.html 캐시 버전 ?v=20261228m 10개 · 이전 l 0개', html.count('?v=20261228m') == 10 and '?v=20261228l' not in html, (html.count('?v=20261228m'), html.count('?v=20261228l')))

    cfg = json.loads(ev("""JSON.stringify((() => { const C = SL.CFG;
      return {
        fmt: [4.567, 14.2, 15, 999, 1000, 4567, 999999, 1000000, 1234567, 19.2, 16.6, 31.6, 0.1].map(v => [v, C.Fmt.num(v)]),
        prob: [86.95652173913044, 100, 98.52216748768473, 91.74311926605505, 81.63265306122449, 0].map(v => [v, C.Fmt.prob(v)]),
        floor: [C.Fmt.floorTo(4.567, 1), C.Fmt.floorTo(14.2, 1), C.Fmt.floorTo(14.2, 2), C.Fmt.floorTo(4.567, 2)],
        stats: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15].map(l => [l, C.statsAt(l).hp, C.statsAt(l).atk]),
        atk3exact: C.statsAt(3).atk === 14.2,
        shock: C.SHOCK,
        red: C.MONSTERS.red, shard: C.MONSTERS.shard, king: C.MONSTERS.king,
        bg: C.MONSTERS.b_green, by: C.MONSTERS.b_yellow, br: C.MONSTERS.b_red, bsh: C.MONSTERS.b_shard,
        green: C.MONSTERS.green, yellow: C.MONSTERS.yellow,
        kf: C.KING_FINAL, cut: C.CUTSCENE, blackScale: C.BLACK_STAT_SCALE,
        price: C.ITEMS.slime_red.price, desc: C.ITEMS.slime_red.desc,
        zone: [[0,0,57.5],[57.5,0,57.5],[57.6,0,57.5],[0,31,57.5],[0,32,57.5],[40,0,115],[116,0,115],[0,40,115],[95,40,115],[85,40,115]].map(z => C.shockZoneHit(z[0], z[1], z[2]))
      }; })())"""))

    fmt_ok = cfg['fmt'] == [[4.567, '4.5'], [14.2, '14.2'], [15, '15'], [999, '999'], [1000, '1k'], [4567, '4.5k'], [999999, '999.9k'], [1000000, '1m'], [1234567, '1.2m'], [19.2, '19.2'], [16.6, '16.6'], [31.6, '31.6'], [0.1, '0.1']]
    check('A1. 숫자 표시 규칙: 일반 1자리 내림(4.567→4.5 · 14.2→14.2 EPS 보정) · 1,000+ k(1000→1k · 4567→4.5k) · 1,000,000+ m(1234567→1.2m)', fmt_ok, cfg['fmt'])
    check('A2. 강화 확률은 2자리까지 내림: 86.9565→86.95 · 98.522→98.52 · 91.743→91.74 · 81.632→81.63 · 100→100 · 0→0',
          cfg['prob'] == [[86.95652173913044, '86.95'], [100, '100'], [98.52216748768473, '98.52'], [91.74311926605505, '91.74'], [81.63265306122449, '81.63'], [0, '0']], cfg['prob'])
    check('A3. 내부 계산값 유지: floorTo(4.567,2)=4.56 · floorTo(14.2,1)=14.2 · statsAt(3).atk === 14.2 (14.1으로 내려가지 않음)',
          cfg['floor'] == [4.5, 14.2, 14.2, 4.56] and cfg['atk3exact'] is True, cfg['floor'])
    want_stats = [[1,100,10],[2,110,12],[3,121,14.2],[4,133,16.6],[5,146,19.2],[6,160,22],[7,175,25],[8,191,28.2],[9,208,31.6],[10,226,35.2],[11,245,39],[12,265,43],[13,286,47.2],[14,308,51.6],[15,331,56.2]]
    check('A4. 레벨업 공식(19n 확정): HP=(n²+19n)/2+100 · ATK=(n²+19n+100)/10 → Lv1 100/10 … Lv6 160/22 … Lv15 331/56.2',
          cfg['stats'] == want_stats, cfg['stats'][:6])
    check('A5. 레드·킹 충격파 1.25배: 레드 46→57.5 · 킹 92→115 · SHOCK.SCALE 1.25 · 높이 비율 0.55',
          cfg['red']['shockRadius'] == 57.5 and cfg['king']['shockRadius'] == 115 and cfg['shock'] == {'SCALE': 1.25, 'HEIGHT_RATIO': 0.55}, (cfg['red']['shockRadius'], cfg['king']['shockRadius'], cfg['shock']))
    check('A6. 돔 판정식: (dx/r)²+(dy/0.55r)² ≤ 1 — 경계 57.5 피격·57.6 밖 / 높이 31 피격·32 밖(r 57.5) · 킹 115 안쪽·116 밖 · 정점 40px에서 중심은 피격(0,40)·가장자리 95는 회피·85는 피격',
          cfg['zone'] == [True, True, False, True, False, True, False, True, False, True], cfg['zone'])
    check('A7. 킹 2페이즈 분열체 = 원본 1.5배: 그린 135/18 · 옐로우 225/45 · 레드 540/67.5 · 충격파 60/86.25 (BLACK_STAT_SCALE 1.5)',
          cfg['bg']['hp'] == 135 and cfg['bg']['atk'] == 18 and cfg['by']['hp'] == 225 and cfg['by']['atk'] == 45 and cfg['br']['hp'] == 540 and cfg['br']['atk'] == 67.5
          and cfg['br']['shockDmg'] == 60 and cfg['br']['shockRadius'] == 86.25 and cfg['blackScale'] == 1.5
          and cfg['bg']['hp'] == cfg['green']['hp'] * 1.5 and cfg['by']['atk'] == cfg['yellow']['atk'] * 1.5 and cfg['br']['shockDmg'] == cfg['red']['shockDmg'] * 1.5,
          (cfg['bg'], cfg['by'], cfg['br']))
    check('A8. 레드 슬라임 전리품·경험치 5 고정: red.exp 5 · shard.exp 5(4→5) · slime_red.price 5 · 설명에 5골드·20골드',
          cfg['red']['exp'] == 5 and cfg['shard']['exp'] == 5 and cfg['price'] == 5 and '5골드' in cfg['desc'] and '20골드' in cfg['desc'], (cfg['red']['exp'], cfg['shard']['exp'], cfg['price']))
    check('A9. 3페이즈 크기 26×26(헤롱헤롱 22) < 점프 높이 40 · 컷신 길이 p1to2 1.9초 · p2to3 2.0초',
          cfg['kf']['w'] == 26 and cfg['kf']['h'] == 26 and cfg['kf']['dizzyH'] == 22 and cfg['cut'] == {'p1to2': 1.9, 'p2to3': 2.0}, (cfg['kf'], cfg['cut']))

    # ============================================================
    # B. 레드 슬라임 점프 충격파 — 빨간 경고 돔(57.5) = 실제 판정 · 1:1 · 1.25배
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('nest', 860); __SLIME__.Engine.debug.setPos(860); __SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.P.invulnUntil = 0")
    page.wait_for_timeout(220)
    ev("""(() => { const E = __SLIME__.Engine; const r = E.rt.monsters['red_B']; r.x = 930; r.state = 'idle'; r.cd = 0; r.pattern = 1; r.vx = 0; r.jy = 0; r.jvy = 0;
      Object.values(E.rt.monsters).forEach(m => { if (m !== r) { m.alive = false; m.respawnAt = Date.now() + 999999; } }); })()""")
    mark = None; redpix = None; shock = None; hp_after = None; shot_warn = False
    t0 = time.time()
    while time.time() - t0 < 6:
        page.wait_for_timeout(25)
        o = json.loads(ev("""JSON.stringify((() => { const E = __SLIME__.Engine, r = E.rt.monsters['red_B'];
          return { state: r.state, fx: E.rt.fx.map(f => ({ type: f.type, x: Math.round(f.x), radius: f.radius || 0, red: !!f.red, owner: f.owner || null })),
                   px: Math.round(E.P.x), hp: E.getState().player.hp, shockR: r.shockR || 0 }; })())"""))
        if o['state'] == 'jump' and mark is None and any(f['type'] == 'shockmark' for f in o['fx']):
            mark = [f for f in o['fx'] if f['type'] == 'shockmark'][0]
            redpix = json.loads(ev("""JSON.stringify((() => {
              const cv = document.getElementById('game'), cx = cv.getContext('2d');
              const camX = Math.round(__SLIME__.Engine.rt.cam.x);
              const tx = Math.round(__SLIME__.Engine.rt.monsters['red_B'].targetX - camX);
              const d = cx.getImageData(0, 140, 480, 70).data;
              let cnt = 0, minx = 999, maxx = -1, miny = 999, apexW = 0, botW = 0, apexHalf = 0, botHalf = 0;
              for (let y = 0; y < 70; y++) for (let x = 0; x < 480; x++) {
                if (Math.abs(x - tx) > 60) continue;   // 레드 슬라임 몸통(빨간 정사각형)은 제외하고 경고 돔만 측정
                const i = (y * 480 + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
                if (a > 200 && r >= 190 && g <= 110 && b <= 110) { cnt++; if (x < minx) minx = x; if (x > maxx) maxx = x; if (140 + y < miny) miny = 140 + y;
                  if (140 + y >= 175 && 140 + y <= 180) { apexW++; if (x - tx < -apexHalf) apexHalf = -(x - tx); if (x - tx > apexHalf) apexHalf = x - tx; }
                  if (140 + y >= 204) { botW++; if (x - tx < -botHalf) botHalf = -(x - tx); if (x - tx > botHalf) botHalf = x - tx; } }
              }
              return { cnt, minx, maxx, miny, apexHalf, botHalf, botW, tx, camX };
            })())"""))
            shot('r12_red_warning_dome'); shot_warn = True
        if o['state'] == 'shock' and o['shockR'] >= 43 and shock is None:
            shock = [f for f in o['fx'] if f['type'] == 'shock' and f['owner'] == 'red_B']
            shot('r12_red_shock_dome')
        if o['state'] == 'recover' and shock is not None:
            hp_after = o['hp']; break
    check('B1. 레드 점프 충격파 경고 돔: shockmark fx 반지름 57.5(46×1.25) · owner red_B · 빨간 원형(위 176=208−0.55×57.5)',
          mark is not None and mark['radius'] == 57.5 and mark['owner'] == 'red_B' and redpix is not None and redpix['miny'] <= 179, (mark, redpix))
    ok_dome = (redpix and redpix['cnt'] > 80 and abs((redpix['minx'] + redpix['maxx']) / 2 - redpix['tx']) <= 3
               and abs((redpix['maxx'] - redpix['minx']) - 115) <= 5 and redpix['apexHalf'] < redpix['botHalf'] * 0.6)
    check('B2. 경고 픽셀은 사각형이 아닌 돔: 폭 ≈ 115(2×57.5) · 좌우 대칭 · 꼭대기 부근(175~180) 좌우 반폭이 바닥(204+)보다 훨씬 좁음(반타원)',
          bool(ok_dome), redpix)
    check('B3. 착지 충격파 fx: 반지름 57.5 · red=true · owner red_B — 경고 돔과 같은 반지름',
          shock is not None and len(shock) >= 1 and shock[0]['radius'] == 57.5 and shock[0]['red'] is True, shock)
    check('B4. 경고 돔 안(중심)에 있던 플레이어 피해: HP 999 → 959 (충격파 40)', hp_after is not None and 999 - hp_after == 40, hp_after)

    # 돔 밖으로 피하면 피해 0 (예고 대상에서 70px > 57.5 — 예고 확정 후 옆으로 이동)
    ev("__SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.P.invulnUntil = 0; __SLIME__.Engine.debug.setPos(860)")
    ev("""(() => { const E = __SLIME__.Engine; const r = E.rt.monsters['red_B']; r.x = 930; r.state = 'idle'; r.cd = 0; r.pattern = 1; r.vx = 0; r.jy = 0; r.jvy = 0; r.hitShock = false; })()""")
    saw = False; moved = False; t0 = time.time()
    while time.time() - t0 < 5:
        page.wait_for_timeout(20)
        o = json.loads(ev("JSON.stringify((() => { const E = __SLIME__.Engine, r = E.rt.monsters['red_B']; return { st: r.state, tx: r.targetX, mk: E.rt.fx.some(f => f.type === 'shockmark') }; })())"))
        if o['st'] == 'jump' and o['mk'] and not moved:
            ev("__SLIME__.Engine.P.x = " + str(int(o['tx']) + 70) + "; __SLIME__.Engine.P.y = 208; __SLIME__.Engine.P.vx = 0; __SLIME__.Engine.P.vy = 0"); moved = True
        if o['st'] == 'shock': saw = True
        if o['st'] == 'recover' and saw: break
    hp_out = st()['hp']
    check('B5. 경고 돔 밖(예고 중심에서 70px > 57.5)에 있으면 피해 0 (돔 판정 · 기존 46 보다 넓어진 1.25배 범위 밖)', saw and moved and hp_out == 999, (saw, moved, hp_out))

    # ============================================================
    # C. 킹 슬라임 점프 충격파 — 빨간 경고 돔 115 = 실제 낙하·충격파 판정
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.setLevel(10); __SLIME__.Engine.debug.warp('boss', 300); __SLIME__.Engine.debug.setPos(300); __SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.P.invulnUntil = 0")
    page.wait_for_timeout(280)
    ev("(() => { const k = __SLIME__.Engine.rt.king; k.x = 336; k.cd = 0; k.mode = 'idle'; k.alive = true; k.phase = 1; })()")
    kmark = None; kpix = None; kshock = None; hp_land = None; kshot = False
    t0 = time.time()
    while time.time() - t0 < 9:
        page.wait_for_timeout(25)
        o = json.loads(ev("""JSON.stringify((() => { const E = __SLIME__.Engine, k = E.rt.king;
          return { mode: k.mode, targetX: k.targetX, halfW: k.landHalfW, t: k.t, markTotal: k.markTotal, hp: E.getState().player.hp,
                   fx: E.rt.fx.map(f => ({ type: f.type, owner: f.owner || null, x: Math.round(f.x), radius: f.radius || 0 })) }; })())"""))
        if o['mode'] == 'mark' and kmark is None and o['t'] < o['markTotal'] * 0.6:
            mk = [f for f in o['fx'] if f['type'] == 'shockmark' and f['owner'] == 'king']
            kmark = {'targetX': o['targetX'], 'halfW': o['halfW'], 'mark': mk}
            kpix = json.loads(ev("""JSON.stringify((() => {
              const cv = document.getElementById('game'), cx = cv.getContext('2d');
              const camX = Math.round(__SLIME__.Engine.rt.cam.x);
              const tx = Math.round(__SLIME__.Engine.rt.king.targetX - camX);
              const d = cx.getImageData(0, 120, 480, 90).data;
              let cnt = 0, minx = 999, maxx = -1, miny = 999, botW = 0, topW = 0;
              for (let y = 0; y < 90; y++) for (let x = 0; x < 480; x++) {
                const i = (y * 480 + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
                if (a > 200 && r >= 190 && g <= 110 && b <= 110) { cnt++; if (x < minx) minx = x; if (x > maxx) maxx = x; if (120 + y < miny) miny = 120 + y; if (120 + y <= 150) topW++; if (120 + y >= 204) botW++; }
              }
              return { cnt, minx, maxx, miny, topW, botW, tx, camX };
            })())"""))
            shot('r12_king_warning_dome'); kshot = True
        if o['mode'] == 'shock' and kshock is None:
            kshock = [f for f in o['fx'] if f['type'] == 'shock' and f['owner'] == 'king']
            hp_land = o['hp']
            shot('r12_king_shock_dome')
        if o['mode'] == 'recover' and kshock is not None:
            break
    check('C1. 킹 낙하 경고 돔: shockmark fx 반지름 115(92×1.25) · owner king · landHalfW 115 (예전 ±46 사각형 제거)',
          kmark is not None and kmark['halfW'] == 115 and len(kmark['mark']) == 1 and kmark['mark'][0]['radius'] == 115, kmark)
    ok_kdome = (kpix and kpix['cnt'] > 250 and abs((kpix['minx'] + kpix['maxx']) / 2 - kpix['tx']) <= 3
                and abs((kpix['maxx'] - kpix['minx']) - 231) <= 6 and kpix['miny'] <= 149 and kpix['topW'] < kpix['botW'] * 0.5)
    check('C2. 킹 경고 픽셀 돔: 폭 ≈ 231(2×115·1.25배) · 좌우 대칭 · 꼭대기 y≈145(208−0.55×115) · 위는 좁고 아래는 넓은 반타원',
          bool(ok_kdome), kpix)
    check('C3. 낙하 충격파 fx: 반지름 115 · owner king · 경고 돔과 같은 반지름',
          kshock is not None and any(f['radius'] == 115 for f in kshock), kshock)
    check('C4. 경고 돔 안(중심)에서 낙하 피해 52: HP 999 → 947', hp_land is not None and 999 - hp_land == 52, hp_land)

    # 돔 밖(예고 중심에서 125px > 115)에 있으면 낙하·충격파 모두 피해 0 — 예고 확정 후 옆으로 이동
    ev("__SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.P.invulnUntil = 0; __SLIME__.Engine.debug.setPos(336)")
    page.wait_for_timeout(400)
    ev("(() => { const k = __SLIME__.Engine.rt.king; k.cd = 0; k.mode = 'idle'; })()")
    saw = False; kmoved = False; t0 = time.time()
    while time.time() - t0 < 8:
        page.wait_for_timeout(20)
        o = json.loads(ev("JSON.stringify((() => { const E = __SLIME__.Engine, k = E.rt.king; return { m: k.mode, tx: k.targetX, mk: E.rt.fx.some(f => f.type === 'shockmark' && f.owner === 'king'), t: k.t, mt: k.markTotal }; })())"))
        if o['m'] == 'mark' and o['mk'] and o['t'] < o['mt'] * 0.85 and not kmoved:
            ev("__SLIME__.Engine.P.x = " + str(min(600, int(o['tx']) + 125)) + "; __SLIME__.Engine.P.y = 208; __SLIME__.Engine.P.vx = 0; __SLIME__.Engine.P.vy = 0"); kmoved = True
        if o['m'] == 'shock': saw = True
        if o['m'] == 'recover' and saw: break
    hp_kout = st()['hp']
    check('C5. 경고 돔 밖(예고 중심에서 125px > 115)에 있으면 낙하·충격파 피해 0', saw and kmoved and hp_kout == 999, (saw, kmoved, hp_kout))
    # 낙하 때 밖에 있다가 충격파 중 돔 안으로 들어오면 30 피해 (돔 판정이 충격파에도 쓰임)
    ev("__SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.P.invulnUntil = 0")
    ev("""window.__shockHit = new Promise(res => { const E = __SLIME__.Engine; let hp0 = E.getState().player.hp, placed = false, moved = false, t0 = performance.now();
      const id = setInterval(() => { const k = E.rt.king;
        if (k.mode === 'mark' && !placed) { E.P.x = Math.max(40, k.targetX - 150); E.P.y = 208; E.P.vx = 0; E.P.vy = 0; placed = true; }
        if (k.mode === 'shock' && !moved) { E.P.invulnUntil = 0; E.P.x = k.x; E.P.y = 208; moved = true; }
        if (k.mode === 'recover' && placed) { clearInterval(id); res({ dmg: Math.round((hp0 - E.getState().player.hp) * 100) / 100, placed, moved }); }
        if (performance.now() - t0 > 14000) { clearInterval(id); res({ dmg: Math.round((hp0 - E.getState().player.hp) * 100) / 100, placed, moved, timeout: true }); }
      }, 8); });""")
    ev("(() => { const k = __SLIME__.Engine.rt.king; k.cd = 0; k.mode = 'idle'; })()")
    shock_res = json.loads(ev("(async () => JSON.stringify(await window.__shockHit))()"))
    check('C6. 충격파 확장 돔 안으로 들어오면 30 피해 (돔 판정 = 경고와 동일)', abs(shock_res['dmg'] - 30) < 0.01, shock_res)

    # ============================================================
    # D. 킹 슬라임 3페이즈 크기 축소 · 히트박스 일치 · 점프로 넘을 수 있음
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.setLevel(10); __SLIME__.Engine.debug.warp('boss', 300); __SLIME__.Engine.debug.setPos(300); __SLIME__.Engine.debug.setHp(999)")
    page.wait_for_timeout(250)
    ev("__SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(100)
    ev("__SLIME__.Engine.debug.skipCutscene()"); page.wait_for_timeout(100)
    ev("__SLIME__.Engine.debug.finishPhase2()"); page.wait_for_timeout(100)
    ev("__SLIME__.Engine.debug.skipCutscene()"); page.wait_for_timeout(160)
    s = st()
    k = s['king']; kh = s['kingHit']
    check('D1. 3페이즈 구르기 히트박스 = 26×26 (바닥 y 182~208) · 이전 56×44 에서 축소',
          k['phase'] == 3 and k['mode'] == 'roll' and kh['w'] == 26 and kh['h'] == 26 and abs(kh['y'] + kh['h'] - 208) < 0.01, (k['mode'], kh))
    ev("(() => { const k = __SLIME__.Engine.rt.king; k.mode = 'dizzy'; k.t = 3; })()"); page.wait_for_timeout(80)
    kh2 = st()['kingHit']
    check('D2. 3페이즈 헤롱헤롱 히트박스 = 26×22 (시각 크기와 동일)', kh2['w'] == 26 and kh2['h'] == 22 and abs(kh2['y'] + kh2['h'] - 208) < 0.01, kh2)
    # 시각 크기: Art.drawKingFinal 실제 픽셀 바운딩박스 측정 (구르기·헤롱헤롱)
    bbox = json.loads(ev("""JSON.stringify((() => {
      const out = {};
      for (const mode of ['roll', 'dizzy']) {
        const c = document.createElement('canvas'); c.width = 96; c.height = 240; const x = c.getContext('2d'); x.clearRect(0, 0, 96, 240);
        SL.Art.drawKingFinal(x, { x: 48, yOff: 0, mode: mode, facing: 1, rollVx: 155, rollRot: 0.4, hitFlash: 0 }, 0.3);
        const d = x.getImageData(0, 0, 96, 240).data; let minx = 999, maxx = -1, miny = 999, maxy = -1;
        for (let y = 100; y < 240; y++) for (let xx = 0; xx < 96; xx++) { const i = (y * 96 + xx) * 4; if (d[i + 3] > 40) { if (xx < minx) minx = xx; if (xx > maxx) maxx = xx; if (y < miny) miny = y; if (y > maxy) maxy = y; } }
        out[mode] = { w: maxx - minx + 1, h: maxy - miny + 1, miny, maxy };
      }
      return out;
    })())"""))
    check('D3. 3페이즈 시각 크기: 구르기 공 바운딩(속도선 포함) 폭 ≤38·높이 26~30(지면 208까지) · 헤롱헤롱 폭 ≈ 26(별·왕관 제외한 몸통 폭)',
          bbox['roll']['w'] <= 38 and 25 <= bbox['roll']['h'] <= 30 and abs(bbox['dizzy']['w'] - 26) <= 3 and bbox['dizzy']['maxy'] == 208 and bbox['roll']['maxy'] in (208, 209), bbox)
    # 점프로 넘을 수 있는지: 점프 높이 40px > 구르기 높이 26px → 정점에서 플레이어 히트박스가 공 위에 있음
    jump_ok = json.loads(ev("""JSON.stringify((() => { const P = __SLIME__.Engine.P, CFG = SL.CFG; const kh = __SLIME__.Engine.debug.state().kingHit;
      const jumpH = CFG.PLAYER.jumpHeight; const playerTop = 208 - jumpH - P.h; return { jumpH, kingTop: kh.y, playerBottomAtApex: 208 - jumpH, clear: (208 - jumpH) < kh.y, margin: kh.y - (208 - jumpH) }; })())"""))
    check('D4. 점프 정점(40px)에서 발 높이 168 < 공 윗면 182 → 뛰어서 넘을 수 있음 (여유 14px)', jump_ok['clear'] is True and jump_ok['margin'] >= 10, jump_ok)
    # 실제로 점프 상태로 공과 겹치면 피해를 받지 않는다 (구르기 타격 판정 overlap 검사)
    roll_miss = json.loads(ev("""JSON.stringify((() => { const E = __SLIME__.Engine, k = E.rt.king, P = E.P; P.x = k.x; P.y = 208 - 40; P.onGround = false; P.vy = 0; k.mode = 'roll'; k.rollVx = 0; k.t = 1.0; k.hitDirect = false; E.debug.setHp(999); const hp0 = E.getState().player.hp;
      return { overlapAtApex: !(P.x + P.w / 2 <= k.x - 13 || P.x - P.w / 2 >= k.x + 13 || (P.y - P.h) >= 208 || P.y <= 182), hp0 }; })())"""))
    page.wait_for_timeout(30)
    hp_air = st()['hp']
    check('D5. 점프 정점에서 공과 수평으로 겹쳐도 피해 없음 (히트박스 26px < 점프 40px)', roll_miss['overlapAtApex'] is False and hp_air == 999, (roll_miss, hp_air))
    # 땅에 있을 때는 구르기에 맞아 55 피해
    ev("(() => { const E = __SLIME__.Engine, k = E.rt.king, P = E.P; P.x = k.x; P.y = 208; P.onGround = true; k.mode = 'roll'; k.rollVx = 0; k.t = 1.0; k.hitDirect = false; E.debug.setHp(999); E.P.invulnUntil = 0; })()")
    page.wait_for_timeout(80)
    hp_ground = st()['hp']
    check('D6. 땅에 서 있으면 구르기 피해 55 (히트박스 축소 후에도 정상 타격)', 999 - hp_ground == 55, hp_ground)
    shot('r12_king_p3_small')

    # ============================================================
    # E. 페이즈 전환 컷신 (1→2 터지며 분열 · 2→3 검은 점액 합체) · 무적/입력 잠금
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.setLevel(10); __SLIME__.Engine.debug.warp('boss', 300); __SLIME__.Engine.debug.setPos(300); __SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.P.invulnUntil = 0")
    page.wait_for_timeout(280)
    bgx0 = ev("__SLIME__.Engine.rt.monsters['b_green'].x")
    ev("__SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(120)
    s = st()
    cut1 = s['cutscene']
    check('E1. 1→2 컷신 시작: cutscene { kind: p1to2 · total 1.9 } · phase 2 · 블랙 3종 스폰(135/225/540)',
          cut1 is not None and cut1['kind'] == 'p1to2' and cut1['total'] == 1.9 and s['king']['phase'] == 2 and s['monsters']['b_green']['hp'] == 135, cut1)
    shot('r12_cutscene_p1to2_swell')
    # 입력 잠금: 이동·점프·공격·스킬·물약
    ev("__SLIME__.Engine.debug.setPos(300)")
    ev("__SLIME__.Engine.rt.input.right = true; __SLIME__.Engine.rt.jumpReq = true")
    ev("window.__atk = __SLIME__.Engine.attack(); window.__sk = __SLIME__.Engine.skill(); window.__pt = __SLIME__.Engine.usePotion();")
    page.wait_for_timeout(260)
    lock = json.loads(ev("JSON.stringify({ x: Math.round(__SLIME__.Engine.P.x), y: Math.round(__SLIME__.Engine.P.y), atk: window.__atk, sk: window.__sk, pt: window.__pt, bgx: Math.round(__SLIME__.Engine.rt.monsters['b_green'].x), cut: __SLIME__.Engine.rt.cutscene ? __SLIME__.Engine.rt.cutscene.kind : null })"))
    check('E2. 컷신 중 입력 잠금: 이동 0 · 점프 0 · attack/skill/usePotion 모두 false · 몬스터 정지 (b_green x 고정)',
          lock['cut'] == 'p1to2' and lock['x'] == 300 and lock['y'] == 208 and lock['atk'] is False and lock['sk'] is False and lock['pt'] is False and abs(lock['bgx'] - bgx0) <= 1, lock)
    # 무적: 컷신 중 피해 0 (hurtPlayer 은 내부 — 충격파·구르기 타격이 들어와도 hp 유지: P.invulnUntil 연장 + hurtPlayer cutscene 가드)
    inv = json.loads(ev("JSON.stringify({ inv: __SLIME__.Engine.P.invulnUntil - Date.now(), hp: __SLIME__.Engine.getState().player.hp })"))
    check('E3. 컷신 중 무적: P.invulnUntil 이 컷신 종료 후까지 연장 (남은 ≥ 1000ms) · HP 999 유지', inv['inv'] >= 1000 and inv['hp'] == 999, inv)
    shot('r12_cutscene_p1to2_burst')
    ev("__SLIME__.Engine.rt.input.right = false")
    # 남은 컷신 대기 → 정상 복귀
    t0 = time.time()
    while time.time() - t0 < 3:
        page.wait_for_timeout(60)
        if st()['cutscene'] is None: break
    after1 = st()
    toast_txt = ev("document.getElementById('toast-wrap').innerText")
    ev("__SLIME__.Engine.rt.input.right = true"); page.wait_for_timeout(260); x_after = ev("__SLIME__.Engine.P.x"); ev("__SLIME__.Engine.rt.input.right = false")
    check('E4. 1.9초 뒤 컷신 종료 → 정상 복귀: cutscene null · 「분열했다! (2페이즈)」 토스트 · 이동 가능',
          after1['cutscene'] is None and '분열했다! (2페이즈)' in toast_txt and x_after > 310, (after1['cutscene'], toast_txt.replace('\n', ' | ')[:80], x_after))
    # 2→3 컷신
    ev("__SLIME__.Engine.debug.hurt('b_green', 135); __SLIME__.Engine.debug.hurt('b_yellow', 225); __SLIME__.Engine.debug.hurt('b_red', 540)")
    page.wait_for_timeout(100)
    ev("__SLIME__.Engine.debug.hurtShard('b_red', 0, 50); __SLIME__.Engine.debug.hurtShard('b_red', 1, 50); __SLIME__.Engine.debug.hurtShard('b_red', 2, 50); __SLIME__.Engine.debug.hurtShard('b_red', 3, 50)")
    page.wait_for_timeout(120)
    s = st()
    check('E5. 2→3 컷신 시작: cutscene { kind: p2to3 · total 2.0 } · phase 3 · alive · HP 200/200',
          s['cutscene'] is not None and s['cutscene']['kind'] == 'p2to3' and s['cutscene']['total'] == 2.0 and s['king']['phase'] == 3 and s['king']['alive'] is True and s['king']['hp'] == 200, s['cutscene'])
    shot('r12_cutscene_p2to3_start')
    page.wait_for_timeout(430); shot('r12_cutscene_p2to3_gather')
    page.wait_for_timeout(520); shot('r12_cutscene_p2to3_form')
    page.wait_for_timeout(420); shot('r12_cutscene_p2to3_done')
    atk2 = ev("__SLIME__.Engine.attack()")
    check('E6. 2→3 컷신 중에도 입력 잠금 (attack false)', atk2 is False, atk2)
    t0 = time.time()
    while time.time() - t0 < 3:
        page.wait_for_timeout(60)
        if st()['cutscene'] is None: break
    after2 = st()
    toast2 = ev("document.getElementById('toast-wrap').innerText")
    check('E7. 2.0초 뒤 합체 컷신 종료 → 3페이즈 정상 복귀: cutscene null · mode roll · rollVx≠0 · 「최후의 발악」 토스트',
          after2['cutscene'] is None and after2['king']['mode'] == 'roll' and abs(after2['king']['rollVx']) > 0 and '최후의 발악' in toast2, (after2['king']['mode'], after2['king']['rollVx'], toast2.replace('\n', ' | ')[:80]))
    # 컷신 중 재접속/새로고침 호환: 1→2 컷신 도중 세이브 → 이어하기 → 2페이즈 정상
    fresh()
    ev("__SLIME__.Engine.debug.setLevel(10); __SLIME__.Engine.debug.warp('boss', 300); __SLIME__.Engine.debug.setHp(999)")
    page.wait_for_timeout(250)
    ev("__SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(120)
    ev("__SLIME__.Engine.save()")
    page.reload(wait_until='load'); page.wait_for_timeout(500)
    page.click('#btn-continue'); page.wait_for_timeout(500)
    sr = st()
    check('E8. 1→2 컷신 도중 새로고침 → 이어하기: 컷신 없이 2페이즈(블랙 3종 전투 가능)에서 정상 시작',
          sr['cutscene'] is None and sr['king']['phase'] == 2 and sr['monsters']['b_green']['alive'] is True and sr['map'] == 'boss', (sr['cutscene'], sr['king']['phase']))

    # ============================================================
    # F. 강화석 목표 등급 선택 분해 (입력 개수 × 2^(원본-목표))
    # ============================================================
    fresh()
    eng = json.loads(ev("""JSON.stringify((() => { const E = __SLIME__.Engine; const s = E.getState(); const out = {};
      const set = (st) => { s.stones = Object.assign({ common: 0, uncommon: 0, rare: 0, epic: 0, legend: 0 }, st); };
      set({ legend: 1 }); const a = E.decomposeStone('legend', 1, 'epic'); out.legendToEpic = { r: a.ok, got: a.got, stones: JSON.parse(JSON.stringify(s.stones)) };
      set({ legend: 1 }); const b = E.decomposeStone('legend', 1, 'rare'); out.legendToRare = { r: b.ok, got: b.got };
      set({ legend: 1 }); const c = E.decomposeStone('legend', 1, 'uncommon'); out.legendToUnc = { r: c.ok, got: c.got };
      set({ legend: 1 }); const d = E.decomposeStone('legend', 1, 'common'); out.legendToCommon = { r: d.ok, got: d.got, stones: JSON.parse(JSON.stringify(s.stones)) };
      set({ legend: 2 }); const e2 = E.decomposeStone('legend', 2, 'common'); out.legend2ToCommon = { r: e2.ok, got: e2.got };
      set({ epic: 3, common: 0 }); const f = E.decomposeStone('epic', 3, 'common'); out.epic3ToCommon = { r: f.ok, got: f.got };
      set({ uncommon: 1, common: 0 }); const g = E.decomposeStone('uncommon'); out.defaultLower = { r: g.ok, got: g.got, to: g.to };
      out.invalidCommon = E.decomposeStone('common', 1).ok;
      out.invalidUp = E.decomposeStone('uncommon', 1, 'rare').ok;
      out.invalidSame = E.decomposeStone('legend', 1, 'legend').ok;
      out.invalidNone = E.decomposeStone('uncommon', 1, 'epic').ok;
      out.targets = E.decompTargets('legend');
      return out; })())"""))
    check('F1. ★5(전설) 1개 분해: ★4 2개 = ★3 4개 = ★2 8개 = ★1 16개 (입력 × 2^(원본−목표))',
          eng['legendToEpic']['got'] == 2 and eng['legendToRare']['got'] == 4 and eng['legendToUnc']['got'] == 8 and eng['legendToCommon']['got'] == 16 and eng['legendToCommon']['stones']['common'] == 16 and eng['legendToCommon']['stones']['legend'] == 0,
          eng)
    check('F2. 개수 반영: ★5 2개 → ★1 32개 · ★4 3개 → ★1 24개 (2^(4−1)=8배)',
          eng['legend2ToCommon']['got'] == 32 and eng['epic3ToCommon']['got'] == 24, (eng['legend2ToCommon'], eng['epic3ToCommon']))
    check('F3. 기존 호환·검증: target 생략 시 바로 아래 등급(2개) · 일반 분해 불가 · 상위/같은 등급/목록 외 대상 거부',
          eng['defaultLower'] == {'r': True, 'got': 2, 'to': 'common'} and eng['invalidCommon'] is False and eng['invalidUp'] is False and eng['invalidSame'] is False and eng['invalidNone'] is False, eng)
    check('F4. decompTargets(legend): 바로 아래 등급부터 [epic ×2, rare ×4, uncommon ×8, common ×16]',
          len(eng['targets']) == 4 and [t['key'] for t in eng['targets']] == ['epic', 'rare', 'uncommon', 'common'] and [t['mult'] for t in eng['targets']] == [2, 4, 8, 16], eng['targets'])

    # UI: 결과 선택 창에 ★1~★4 목록 · 선택 → 결과 칸 · 실행 → 결과 팝업
    fresh()
    ev("__SLIME__.Engine.debug.warp('town', 246)"); page.wait_for_timeout(250)
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 0, uncommon: 0, rare: 0, epic: 0, legend: 2 }; __SLIME__.Engine.save(); __SLIME__.UI.openEnhance('stone'); })()")
    page.wait_for_timeout(160)
    page.click('[data-stone-menu="synth"]'); page.wait_for_timeout(150)
    page.click('#synth-slot-stone'); page.wait_for_timeout(110); page.click('[data-spick-stone="legend"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-slot-count'); page.wait_for_timeout(110); page.click('[data-cnt="max"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-slot-op'); page.wait_for_timeout(110); page.click('[data-spick-op="decomp"]'); page.wait_for_timeout(120)
    page.click('#synth-slot-result'); page.wait_for_timeout(120)
    rows = json.loads(ev("JSON.stringify([...document.querySelectorAll('#synth-picker .sp-row')].map(r => ({ k: r.dataset.spickResult, txt: r.innerText.replace(/\\n/g, ' '), chk: r.querySelector('.sp-check').innerText, gain: r.querySelector('.sp-gain') ? r.querySelector('.sp-gain').innerText : null })))"))
    check('F5. 분해 결과 선택 창: ★1~★4 4개 등급(전설의 원본−1까지) · □ · 등급별 획득 개수 표시 (★4 ×4 · ★3 ×8 · ★2 ×16 · ★1 ×32, 입력 2개 기준)',
          [r['k'] for r in rows] == ['epic', 'rare', 'uncommon', 'common'] and all(r['chk'] == '□' for r in rows)
          and [r['gain'] for r in rows] == ['×4', '×8', '×16', '×32'] and '전설 강화석' not in rows[0]['txt'], rows)
    page.screenshot(path=f'{SHOTS}/r12_decomp_picker.png')
    page.click('[data-spick-result="common"]'); page.wait_for_timeout(100)
    page.click('#synth-picker-close'); page.wait_for_timeout(120)
    slot = json.loads(ev("JSON.stringify({ res: document.getElementById('synth-slot-result').innerText.replace(/\\n/g, ' '), btn: document.getElementById('synth-exec') ? document.getElementById('synth-exec').innerText : null, dis: document.getElementById('synth-exec') ? document.getElementById('synth-exec').disabled : null })"))
    check('F6. ★1(일반) 선택 → 결과 칸 「일반 강화석 ★ ×32」 · [분해하기] 활성 · 빨간 경고 사라짐',
          '일반 강화석' in slot['res'] and '×32' in slot['res'] and slot['btn'] == '분해하기' and slot['dis'] is False, slot)
    shot('r12_decomp_4slot')
    before = st()['stones']
    page.click('#synth-exec'); page.wait_for_timeout(230)
    after = st()['stones']
    rtxt = page.inner_text('#synth-result-text') if page.is_visible('#synth-result-text') else ''
    check('F7. 분해 실행: 전설 ★5 2개 소모 → 일반 ★1 32개 획득 · 결과 창 「일반 강화석 ★ (x32) 획득!」',
          before['legend'] == 2 and after['legend'] == 0 and after['common'] == 32 and '일반 강화석 ★ (x32) 획득!' in rtxt, (before, after, rtxt))
    shot('r12_decomp_result')
    page.click('#synth-result-close'); page.wait_for_timeout(110)
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # G. 개수 팝업 버튼 [+10] [+100] [Max] 만
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('town', 246)"); page.wait_for_timeout(250)
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 13, uncommon: 0, rare: 0, epic: 0, legend: 0 }; __SLIME__.Engine.save(); __SLIME__.UI.openEnhance('stone'); })()")
    page.wait_for_timeout(160)
    page.click('[data-stone-menu="synth"]'); page.wait_for_timeout(150)
    page.click('#synth-slot-stone'); page.wait_for_timeout(100); page.click('[data-spick-stone="common"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-slot-count'); page.wait_for_timeout(120)
    q0 = json.loads(ev("JSON.stringify({ quick: [...document.querySelectorAll('.sp-count-quick button')].map(b => b.innerText), dis: [...document.querySelectorAll('.sp-count-quick button')].map(b => b.disabled), val: document.getElementById('sp-count-val').innerText, neg: document.querySelectorAll('[data-cnt=\"-10\"], [data-cnt=\"-100\"]').length })"))
    check('G1. 개수 팝업: [+10] [+100] [Max] 3버튼만 · -10·-100 버튼 0개 · 1개에서 +10/+100 활성',
          q0['quick'] == ['+10', '+100', 'Max'] and q0['dis'] == [False, False, False] and q0['neg'] == 0 and q0['val'] == '1개', q0)
    page.screenshot(path=f'{SHOTS}/r12_count_popup.png')
    page.click('[data-cnt="10"]'); page.wait_for_timeout(90)
    v1 = ev("document.getElementById('sp-count-val').innerText")
    page.click('[data-cnt="100"]'); page.wait_for_timeout(90)
    v2 = ev("document.getElementById('sp-count-val').innerText")
    atmax = json.loads(ev("JSON.stringify({ val: document.getElementById('sp-count-val').innerText, dis: [...document.querySelectorAll('.sp-count-quick button')].map(b => b.disabled), inc: document.querySelector('[data-cnt=\"inc\"]').disabled, dec: document.querySelector('[data-cnt=\"dec\"]').disabled })"))
    page.click('[data-cnt="dec"]'); page.wait_for_timeout(80); page.click('[data-cnt="dec"]'); page.wait_for_timeout(80)
    v3 = ev("document.getElementById('sp-count-val').innerText")
    page.click('[data-cnt="max"]'); page.wait_for_timeout(90)
    v4 = ev("document.getElementById('sp-count-val').innerText")
    check('G2. 동작: 1 → +10 → 11 → +100 → 13(최대 클램프) · 최대에서 +10/+100 비활성 · ▼▼ → 11 · Max → 13',
          v1 == '11개' and v2 == '13개' and atmax['val'] == '13개' and atmax['dis'] == [True, True, False] and atmax['inc'] is True and atmax['dec'] is False and v3 == '11개' and v4 == '13개',
          (v1, v2, atmax, v3, v4))
    page.click('#synth-picker-close'); page.wait_for_timeout(80)
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # H. 숫자 표시 전역 규칙 — 실제 UI 적용 (HUD · 상태 · 상점 · 확률 · 몬스터 HP)
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.setLevel(15); __SLIME__.Engine.debug.grantGold(1234567); __SLIME__.Engine.debug.gainExp(0)")
    page.wait_for_timeout(200)
    hud = json.loads(ev("JSON.stringify({ hp: document.getElementById('hud-hp-text').textContent, atk: document.getElementById('hud-atk').textContent, gold: document.getElementById('hud-gold').textContent })"))
    check('H1. HUD: Lv15 HP 「331 / 331」 · ATK 61.2(=56.2+막대기 5) · 골드 1234567 → 「1.2m」',
          hud['hp'] == '331 / 331' and hud['atk'] == '61.2' and hud['gold'] == '1.2m', hud)
    shot('r12_level_hud')
    ev("__SLIME__.UI.openStatus()"); page.wait_for_timeout(160)
    spa = json.loads(ev("JSON.stringify({ hp: document.querySelector('#status-hp span').textContent, atk: document.getElementById('status-atk').textContent, gold: document.getElementById('status-gold').textContent, txt: document.getElementById('status-panel').innerText.replace(/\\n/g, ' | ') })"))
    shot('r12_status_lv15')
    check('H2. 상태 창: HP 331 / 331 · 최종 ATK 61.2 · 골드 1.2m G · 기본/무기 ATK 56.2 / +5',
          spa['hp'] == 'HP 331 / 331' and spa['atk'] == '61.2' and spa['gold'] == '1.2m G' and '56.2 / +5' in spa['txt'], spa)
    ev("__SLIME__.UI.closeModal()")
    # 상점 가격 표시: 1000G → 1k
    ev("__SLIME__.UI.openShop('weapon_merchant')"); page.wait_for_timeout(140)
    shoptxt = page.inner_text('#modal-body')
    ev("__SLIME__.UI.closeModal()")
    check('H3. 상점·강화석 등 핵심 UI 금액에도 규칙 적용: 상점 상단 「보유 골드 : 1.2m G」',
          '1.2m G' in shoptxt and '1234567' not in shoptxt, shoptxt.replace('\n', ' ')[:90])
    # 강화 확률 2자리 내림 · 강화 효과 1자리 내림
    ev("__SLIME__.Engine.debug.grantStone('common', 500); __SLIME__.Engine.debug.warp('town', 246)")
    page.wait_for_timeout(220)
    ev("(() => { const s = __SLIME__.Engine.getState(); s.weapons.forEach(w => { w.enh = 4; }); __SLIME__.Engine.save(); __SLIME__.UI.openEnhance('enhance'); })()")
    page.wait_for_timeout(160)
    page.click('#forge-type-weapon'); page.wait_for_timeout(140)
    page.click('[data-pick]'); page.wait_for_timeout(100)
    page.click('#btn-pick-go'); page.wait_for_timeout(160)
    enh = json.loads(ev("JSON.stringify({ grid: [...document.querySelectorAll('.m-enhcell b')].map(b => b.innerText), eff: document.getElementById('enh2-effect') ? document.getElementById('enh2-effect').innerText.replace(/\\n/g, ' ') : '' })"))
    shot('r12_enhance_probs')
    check('H4. 강화 화면(+4 → +5): 확률 2자리 내림 86.95% · 13.04% · 0% · 효과 ATK +10 → +12.5 (+2.5) 1자리 표시',
          enh['grid'] == ['86.95%', '13.04%', '0%'] and 'ATK +10' in enh['eff'] and 'ATK +12.5' in enh['eff'] and '(+2.5)' in enh['eff'], enh)
    ev("__SLIME__.UI.closeModal()")
    # 데미지 플로팅: 소수 1자리 내림 표시 (Lv15 ATK 56.2 + 막대기+1 5.5 = 61.7)
    fresh()
    ev("__SLIME__.Engine.debug.setLevel(15); __SLIME__.Engine.debug.warp('meadow', 180); __SLIME__.Engine.debug.setPos(180)")
    page.wait_for_timeout(260)
    ev("(() => { const E = __SLIME__.Engine; const s = E.getState(); s.weapons.forEach(w => { w.enh = 1; }); E.save(); const g = E.rt.monsters['green_A']; g.x = 196; g.state = 'idle'; g.cd = 99; E.P.facing = 1; E.P.x = 178; E.P.attackCd = 0; })()")
    page.wait_for_timeout(60)
    ev("__SLIME__.Engine.attack()"); page.wait_for_timeout(90)
    dmg_f = json.loads(ev("JSON.stringify(__SLIME__.Engine.rt.floats.map(f => f.text))"))
    check('H5. 데미지 플로팅 1자리 표시: Lv15 ATK 56.2 + 막대기+1 5.5 = 61.7 → 「61.7」 (둘째 자리는 표시하지 않음) · 실제 피해 값 61.7 그대로',
          any(t == '61.7' for t in dmg_f) and all(not re.match(r'^\d+\.\d\d+$', t) for t in dmg_f), dmg_f)

    # ============================================================
    # I. 레드 슬라임 전리품 · 경험치 5 고정 (분열체 4 → 5)
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('nest', 340); __SLIME__.Engine.debug.setPos(340)"); page.wait_for_timeout(220)
    ev("(() => { const r = __SLIME__.Engine.rt.monsters['red_A']; r.x = 372; r.state = 'idle'; r.cd = 99; })()")
    r0 = st()
    ev("__SLIME__.Engine.debug.hurt('red_A', 360)"); page.wait_for_timeout(140)
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 0, 30)"); page.wait_for_timeout(120)
    r1 = st()
    fl1 = json.loads(ev("JSON.stringify(__SLIME__.Engine.rt.floats.map(f => f.text))"))
    check('I1. 레드 분열체 1마리 처치 → EXP +5(4 아님) · 적색빛 점액 +1 · 플로팅 「+5 EXP」 · 「+4」 표시 0건',
          r1['exp'] - r0['exp'] == 5 and r1['items']['slime_red'] - r0['items']['slime_red'] == 1 and any(t == '+5 EXP' for t in fl1) and not any('4 EXP' in t for t in fl1), (r1['exp'] - r0['exp'], fl1))
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 1, 30); __SLIME__.Engine.debug.hurtShard('red_A', 2, 30); __SLIME__.Engine.debug.hurtShard('red_A', 3, 30)"); page.wait_for_timeout(150)
    r4 = st()
    check('I2. 4마리 전멸 → 총 EXP +25(분열체 4×5 + 원본 5) · 적색빛 점액 +4 · 원본 처치 통계 +1',
          r4['exp'] - r0['exp'] == 25 and r4['items']['slime_red'] - r0['items']['slime_red'] == 4 and r4['killed']['red'] - r0['killed']['red'] == 1,
          (r4['exp'] - r0['exp'], r4['items']['slime_red'] - r0['items']['slime_red']))
    ev("__SLIME__.UI.openShop('loot_merchant')"); page.wait_for_timeout(140)
    loot_txt = page.inner_text('#modal-body')
    g0 = st()['gold']
    page.click('#modal-body [data-sell="slime_red"][data-qty="1"]'); page.wait_for_timeout(160)
    g1 = st()['gold']
    page.click('#modal-body [data-sell="slime_red"][data-qty="all"]'); page.wait_for_timeout(160)
    g2 = st()
    check('I3. 전리품 상인: 적색빛 점액 「개당 5 G」 · 1개 판매 → +5 G · 남은 3개 전부 판매 → +15 G',
          '개당 5 G' in loot_txt and g1 - g0 == 5 and g2['gold'] - g1 == 15 and g2['items']['slime_red'] == 0, (g1 - g0, g2['gold'] - g1, g2['items']['slime_red']))
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # Z. 콘솔 에러 · 실패 요청
    # ============================================================
    check('Z1. 콘솔 에러 0건', len(errors) == 0, errors[:5])
    check('Z2. 실패 네트워크 요청 0건', len(fails) == 0, fails[:5])
    ctx.close()
    b.close()

passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== ROUND12 SUITE {passed}/{total} PASS ====')
for r in results:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': results, 'time': time.strftime('%Y-%m-%d %H:%M:%S')},
          open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_round12.json'), 'w'), ensure_ascii=False, indent=1)
import sys
sys.exit(0 if passed == total else 1)
