#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""슬라임 연대기 — 2026-12-28 5차 검증 (보스 패턴·카운트다운·충격파·리스폰 텍스트·강화석 드랍·방지권 판매)

① 기본 무기 COMMON ★1 표시 통일 (무기 상인 상점 · NPC 대사 · 무기 창)
③ 일반 몬스터(그린·옐로우·레드·분열체)는 리스폰 대기·등장 텍스트를 절대 띄우지 않음 (리스폰 자체는 유지)
④ 보스(킹 슬라임) 처치 직후 보스방 맵 가운데 「리스폰까지 / 남은 시간 / 5:00 → 4:59 … 0:00」 실시간 카운트다운, 리스폰되면 사라짐
⑤ 킹 슬라임 점프 낙하 패턴: 높이 뛰어 화면 밖으로 사라짐 → 플레이어 위치에 빨간 사정 범위 바운더리 → 낙하 피해(바운더리와 판정 일치) → 충격파
⑥ 충격파 이미지: 레드 점프 착지 위치 = 예고한 빨간 바운더리와 정확히 일치(넉백 중에도) · 중단/처치 시 유령 이펙트 0 · 연속 프레임 확인
⑦ 몬스터 강화석 드랍: 그린 일반 1 · 옐로우 일반 2 · 레드(원본, 분열체 전멸 시 1회) 일반 3 · 킹 정제 1 · 기존 보상 유지
④ 무기 파괴 방지권 판매: 무기 상인 500G · 재고 무제한 · 구매 시 골드 차감·인벤토리 반영
스크린샷: /workspace/work/slime-rpg-shots/
"""
import functools, http.server, os, socketserver, threading, json, time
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
        page.wait_for_timeout(150)

    page.goto(URL, wait_until='load'); page.wait_for_timeout(700)

    # ============================================================
    # ① 기본 무기 COMMON ★1 표시 통일 + ④ 방지권 판매
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('town', 118); __SLIME__.Engine.debug.grantGold(1200)"); page.wait_for_timeout(250)
    npc_line = ev("SL.World.NPCS.weapon_merchant.lines.join(' ')")
    check('① 무기 상인(마커스) NPC 대사: 막대기 50G · 무기 파괴 방지권(500G) 안내 (BASIC 0건)',
          '막대기 50G' in npc_line and '무기 파괴 방지권' in npc_line and '500G' in npc_line and 'BASIC' not in npc_line, npc_line[:90])
    ev("__SLIME__.UI.openShop('weapon_merchant')"); page.wait_for_timeout(120)
    shop = json.loads(ev("""JSON.stringify((() => {
      const rows = [...document.querySelectorAll('.m-row')].map(r => ({ name: r.querySelector('.m-name').innerText.replace(/\\n/g, ' '), price: r.querySelector('.m-price').innerText, sub: r.querySelector('.m-sub').innerText }));
      return { rows, txt: document.getElementById('modal-body').innerText };
    })())"""))
    check('① 상점: 막대기 [COMMON ★] 50 G · ④ ★ 방지권(무기 파괴 방지권) 500 G 판매 (보유 0개 · 재고 무제한)',
          len(shop['rows']) == 2 and 'COMMON ★' in shop['rows'][0]['name'] and shop['rows'][0]['price'] == '50 G'
          and '★ 방지권' in shop['rows'][1]['name'] and '무기 파괴 방지권' in shop['rows'][1]['name'] and shop['rows'][1]['price'] == '500 G' and '+6~+10 1장' in shop['rows'][1]['sub'] and '보유 0개' in shop['rows'][1]['name']
          and 'BASIC' not in shop['txt'], [(r['name'], r['price']) for r in shop['rows']])
    shot('r5_shop_weapon_merchant')
    page.click('#modal-body [data-buy="protect"]'); page.wait_for_timeout(160)
    s1 = st()
    page.click('#modal-body [data-buy="protect"]'); page.wait_for_timeout(160)
    s2 = st()
    check('④ ★ 방지권 2회 구매: 1200→700→200 G · protect_1 0→1→2개 (재고 무제한)',
          s1['gold'] == 700 and s1['items']['protect_1'] == 1 and s2['gold'] == 200 and s2['items']['protect_1'] == 2,
          (s1['gold'], s1['items']['protect_1'], s2['gold'], s2['items']['protect_1']))
    check('④ 골드 부족(200 G) 시 방지권 구매 버튼 비활성', ev("document.querySelector('#modal-body [data-buy=\"protect\"]').disabled") is True)
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # ⑦ 몬스터 직접 강화석 드랍 없음 (2026-12-28 6차) + 빛나는 전리품 교환으로만 획득 + 분열체 보상
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('meadow', 150)"); page.wait_for_timeout(250)
    b0 = st()
    ev("__SLIME__.Engine.debug.hurt('green_A', 90)"); page.wait_for_timeout(180)
    b1 = st()
    fl = ev("JSON.stringify(__SLIME__.Engine.rt.floats.map(f => f.text))")
    check('⑦ 그린 슬라임 처치 → 강화석 직접 드랍 0개 (+ EXP 3 · 녹색빛 점액 +1 유지)',
          b1['stones']['common'] - b0['stones']['common'] == 0 and b1['exp'] - b0['exp'] == 3 and b1['items']['slime_green'] - b0['items']['slime_green'] == 1,
          (b0['stones']['common'], b1['stones']['common'], b1['exp'] - b0['exp'], b1['items']['slime_green'] - b0['items']['slime_green']))
    check('⑦ 처치 시 강화석 획득 안내(플로팅 텍스트) 없음', ('강화석 +' not in fl and '일반 강화석' not in fl and '정제 강화석' not in fl), fl)
    shot('r6_no_stone_drop')
    ev("(() => { const E = __SLIME__.Engine; E.debug.warp('swamp', 560); E.debug.setPos(560); const y = E.rt.monsters['yellow_A']; y.x = 590; })()"); page.wait_for_timeout(200)
    y0 = st()
    ev("__SLIME__.Engine.debug.hurt('yellow_A', 150)"); page.wait_for_timeout(180)
    y1 = st()
    check('⑦ 옐로우 슬라임 처치 → 강화석 드랍 0개 (12.28: EXP 8 · 황색빛 점액 +1 유지)',
          y1['stones']['common'] - y0['stones']['common'] == 0 and y1['exp'] - y0['exp'] == 8 and y1['items']['slime_yellow'] - y0['items']['slime_yellow'] == 1,
          (y0['stones']['common'], y1['stones']['common'], y1['exp'] - y0['exp']))
    # 레드: 원본·분열체 모두 강화석 드랍 0 · 분열체 1마리마다 EXP +4 · 적색빛 점액(5G) +1 (4마리=4개=20G) · 원본 1회성 보상은 전멸 시 1회
    ev("(() => { const E = __SLIME__.Engine; E.debug.warp('nest', 340); E.debug.setPos(340); const r = E.rt.monsters['red_A']; r.x = 372; r.state='idle'; r.cd = 99; })()"); page.wait_for_timeout(200)
    r0 = st()
    ev("__SLIME__.Engine.debug.hurt('red_A', 360)"); page.wait_for_timeout(140)
    r_sp = st()
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 0, 30); __SLIME__.Engine.debug.hurtShard('red_A', 1, 30); __SLIME__.Engine.debug.hurtShard('red_A', 2, 30)"); page.wait_for_timeout(140)
    r_3 = st()
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 3, 30)"); page.wait_for_timeout(180)
    r_4 = st()
    check('⑦ 레드 슬라임: 분열·분열체·전멸 모두 강화석 드랍 0개',
          r_sp['stones']['common'] == r0['stones']['common'] and r_3['stones']['common'] == r0['stones']['common'] and r_4['stones']['common'] == r0['stones']['common'],
          (r_sp['stones']['common'] - r0['stones']['common'], r_3['stones']['common'] - r0['stones']['common'], r_4['stones']['common'] - r0['stones']['common']))
    check('⑦ 분열체 1마리마다 EXP +5(라운드 12) · 적색빛 점액(5G) +1 (4마리=4개) + 전멸 시 원본 1회성 보상 (EXP 5) — 총 25',
          r_3['exp'] - r0['exp'] == 15 and r_3['items']['slime_red'] - r0['items']['slime_red'] == 3
          and r_4['exp'] - r0['exp'] == 25 and r_4['items']['slime_red'] - r0['items']['slime_red'] == 4,
          (r_3['exp'] - r0['exp'], r_3['items']['slime_red'] - r0['items']['slime_red'], r_4['exp'] - r0['exp'], r_4['items']['slime_red'] - r0['items']['slime_red']))
    check('⑦ 적색빛 점액 아이템: 이름 「적색빛 점액」 · 판매가 5G · 구 slime_shard 없음', ev("__SLIME__.CFG.ITEMS.slime_red.name") == '적색빛 점액' and ev("__SLIME__.CFG.ITEMS.slime_red.price") == 5 and ev("__SLIME__.CFG.ITEMS.slime_shard === undefined"))
    # 킹 슬라임 · 블랙 3종 · 3페이즈 모두 강화석 직접 드랍 없음
    ev("__SLIME__.Engine.debug.warp('boss', 220)"); page.wait_for_timeout(250)
    ev("__SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(250)
    k0 = st()
    ev("__SLIME__.Engine.debug.hurt('b_green', 300)"); page.wait_for_timeout(150)
    k1 = st()
    ev("__SLIME__.Engine.debug.finishPhase2()"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.finishPhase3()"); page.wait_for_timeout(250)
    k2 = st()
    check('⑦ 블랙 그린(2페이즈) 처치 → 강화석 드랍 없음 (일반 강화석 변화 0 · 녹색빛 점액 +1)',
          k1['stones']['common'] == k0['stones']['common'] and k1['items']['slime_green'] - k0['items']['slime_green'] == 1,
          (k0['stones']['common'], k1['stones']['common']))
    check('⑦ 킹 슬라임(3페이즈 최후의 발악) 격퇴 → 강화석 직접 드랍 0개 (+ 100 EXP · 칠흑빛 점액 +1) — 정제 +3·희귀 +2 변화는 메인 3 퀘스트 보상뿐',
          k2['stones']['common'] == k1['stones']['common'] and k2['stones']['uncommon'] - k1['stones']['uncommon'] == 3 and k2['stones']['rare'] - k1['stones']['rare'] == 2
          and k2['exp'] - k1['exp'] == 100 and k2['items']['slime_black'] - k1['items']['slime_black'] == 1,
          (k1['stones'], k2['stones'], k2['exp'] - k1['exp']))
    toast_txt = ev("document.getElementById('toast-wrap').innerText")
    fl2 = ev("JSON.stringify(__SLIME__.Engine.rt.floats.map(f => f.text))")
    toast_lines = [ln for ln in toast_txt.split('\n') if ln.strip() and not ln.startswith('메인 퀘스트 완료')]
    check('⑦ 킹 격퇴 시 강화석 드랍 안내(플로팅/「정제 강화석 1개」 토스트) 없음 · 100 EXP · 칠흑빛 점액 안내 유지',
          not any('정제 강화석 1개' in ln or '강화석 +' in ln for ln in toast_lines) and '강화석 +' not in fl2 and '칠흑빛 점액' in toast_txt, (toast_lines, fl2))
    # 강화석은 빛나는 전리품 교환으로만: 12.28(D-1) 1개 → 계열별 강화석 10개
    fresh()
    ev("__SLIME__.Engine.debug.warp('town', 246)"); page.wait_for_timeout(200)
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 0, uncommon: 0, rare: 0, epic: 0, legend: 0 }; s.items.shiny_green = 1; s.items.shiny_yellow = 1; s.items.shiny_red = 1; s.items.shiny_black = 1; __SLIME__.Engine.save(); __SLIME__.UI.openForge({near:true}); })()"); page.wait_for_timeout(150)
    page.click('.m-tab[data-tab="stone"]'); page.wait_for_timeout(150)
    page.click('[data-stone-menu="exchange"]'); page.wait_for_timeout(150)
    page.click('[data-stage-toggle="stage1"]'); page.wait_for_timeout(120)
    ex_txt = page.inner_text('#modal-body')
    ex0 = st()
    for kk in ['shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black']:
        page.click(f'#modal-body [data-exch="{kk}"]'); page.wait_for_timeout(160)
    ex1 = st()
    check('⑦ 빛나는 전리품 교환 UI(12.28 최종): 녹색→일반 ★ 1개 · 황색→일반 ★ 2개 · 적색→일반 ★ 3개 · 칠흑→정제 ★★ 2개',
          '1-1 초원' in ex_txt and '일반 강화석 ★ 1개' in ex_txt and '일반 강화석 ★ 2개' in ex_txt and '일반 강화석 ★ 3개' in ex_txt and '정제 강화석 ★★ 2개' in ex_txt, ex_txt[:120].replace('\n', ' '))
    check('⑦ 교환 결과: 일반 강화석 +6(1+2+3) · 정제 강화석 +2 (빛나는 전리품 4종 소모) · 희귀/영웅 변화 없음',
          ex1['stones']['common'] - ex0['stones']['common'] == 6 and ex1['stones']['uncommon'] - ex0['stones']['uncommon'] == 2
          and ex1['stones']['rare'] == ex0['stones']['rare'] and ex1['stones']['epic'] == ex0['stones']['epic']
          and all(ex1['items'][kk] == 0 for kk in ['shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black']),
          (ex0['stones'], ex1['stones'], [ex1['items'][kk] for kk in ['shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black']]))
    ev("__SLIME__.UI.closeModal()")
    # 칠흑빛 점액은 교환 대상이 아니다 (모험가의 증표 · 판매는 전부 허용)
    check('⑦ 칠흑빛 점액은 빛나는 전리품 교환 대상이 아님 (교환 함수 false)',
          ev("__SLIME__.Engine.exchangeShiny('slime_black').ok") is False, ev("JSON.stringify(__SLIME__.CFG.PROVISIONAL.SHINY_EXCHANGE)"))

    # ============================================================
    # ④ 보스 처치 직후 중앙 카운트다운
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('boss', 220); __SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.finishPhase2()"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.finishPhase3()"); page.wait_for_timeout(150)
    page.wait_for_timeout(120)
    cd0 = json.loads(ev("JSON.stringify(__SLIME__.Render.debugCountdown())"))
    shot('r5_boss_countdown_5min')
    # 텍스트 레이어 캔버스에 패널·숫자가 실제로 그려졌는지(픽셀 알파)
    px_on = ev("""(() => {
      const c = document.getElementById('text-layer'), x = c.getContext('2d');
      const sx = c.width / 480, sy = c.height / 270;
      const d = x.getImageData(Math.round((240 - 66) * sx), Math.round((86 - 2) * sy), Math.round(132 * sx), Math.round(70 * sy)).data;
      let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++;
      return n;
    })()""")
    check('④ 킹 처치 직후 보스방 가운데 카운트다운 표시: 「리스폰까지 / 남은 시간 / 5:00」 · 화면 중앙 패널 픽셀 확인',
          cd0 is not None and cd0['lines'][:2] == ['리스폰까지', '남은 시간'] and cd0['text'] in ('5:00', '4:59')
          and abs(cd0['cx'] - 240) <= 96 and px_on > 1500, (cd0, px_on))
    page.wait_for_timeout(1250)
    cd1 = json.loads(ev("JSON.stringify(__SLIME__.Render.debugCountdown())"))
    shot('r5_boss_countdown_4min59')
    check('④ 1.25초 뒤 카운트다운이 1초씩 줄어든다 (5:00 → 4:59/4:58 · mm:ss 형식)',
          cd1 is not None and cd1['text'] != cd0['text'] and cd1['text'] in ('4:59', '4:58') and len(cd1['text']) == 4 and cd1['text'][1] == ':', (cd0['text'], cd1['text']))
    ev("__SLIME__.Engine.debug.setRespawn('king', 4200)"); page.wait_for_timeout(220)
    cd2 = json.loads(ev("JSON.stringify(__SLIME__.Render.debugCountdown())"))
    shot('r5_boss_countdown_5s')
    page.wait_for_timeout(1050)
    cd3 = json.loads(ev("JSON.stringify(__SLIME__.Render.debugCountdown())"))
    check('④ 남은 시간 4.2초 → 「0:05」 · 1초 뒤 「0:04」 (0:SS 두 자리 표기)',
          cd2 is not None and cd2['text'] in ('0:05', '0:04') and cd3 is not None and cd3['text'] in ('0:04', '0:03') and cd2['text'] != cd3['text'], (cd2 and cd2['text'], cd3 and cd3['text']))
    ev("__SLIME__.Engine.debug.setRespawn('king', 500)"); page.wait_for_timeout(900)
    cd4 = json.loads(ev("JSON.stringify(__SLIME__.Render.debugCountdown())"))
    king_after = st()['king']
    px_off = ev("""(() => {
      const c = document.getElementById('text-layer'), x = c.getContext('2d');
      const sx = c.width / 480, sy = c.height / 270;
      const d = x.getImageData(Math.round((240 - 56) * sx), Math.round(86 * sy), Math.round(112 * sx), Math.round(8 * sy)).data;
      let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++;
      return n;
    })()""")
    check('④ 리스폰되면(king alive) 카운트다운이 사라진다 (debug null · 패널 상단 픽셀 0)', cd4 is None and king_after['alive'] is True and px_off == 0, (cd4, king_after['alive'], px_off))
    ev("__SLIME__.Engine.debug.warp('town', 100)"); page.wait_for_timeout(250)
    cd_town = ev("JSON.stringify(__SLIME__.Render.debugCountdown())")
    check('④ 보스방이 아닌 마을에서는 카운트다운을 그리지 않는다', cd_town == 'null', cd_town)

    # ============================================================
    # ⑤ 킹 슬라임 점프 낙하 패턴
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.setLevel(10); __SLIME__.Engine.debug.warp('boss', 300); __SLIME__.Engine.debug.setPos(300); __SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.P.invulnUntil = 0")
    page.wait_for_timeout(300)
    hp0 = st()['hp']
    ev("(() => { const k = __SLIME__.Engine.rt.king; k.x = 336; k.cd = 0; k.mode = 'idle'; k.alive = true; k.phase = 1; })()")
    seq = []
    frames = {}
    hp_land = None
    t_start = time.time()
    while time.time() - t_start < 8:
        page.wait_for_timeout(25)
        o = json.loads(ev("""JSON.stringify((() => { const E = __SLIME__.Engine, k = E.rt.king;
          return { mode: k.mode, x: Math.round(k.x), yOff: Math.round(k.yOff), targetX: k.targetX != null ? Math.round(k.targetX) : null,
            t: k.t, markTotal: k.markTotal, halfW: k.landHalfW, hp: E.getState().player.hp, px: Math.round(E.P.x),
            fx: E.rt.fx.map(f => ({ type: f.type, owner: f.owner || null, x: Math.round(f.x), radius: f.radius || 0 })) }; })())"""))
        if not seq or seq[-1] != o['mode']: seq.append(o['mode'])
        if o['mode'] == 'leap' and o['yOff'] <= -260 and 'leap' not in frames:
            frames['leap'] = o; shot('r5_boss_leap_hidden')
        if o['mode'] == 'mark' and o['t'] < o['markTotal'] * 0.75 and 'mark' not in frames:
            frames['mark'] = o
            # 빨간 바운더리 픽셀 검사 (캔버스 480×270 · GY=208)
            red = json.loads(ev("""JSON.stringify((() => {
              const cv = document.getElementById('game'), cx = cv.getContext('2d');
              const camX = Math.round(__SLIME__.Engine.rt.cam.x);
              const tx = Math.round(__SLIME__.Engine.rt.king.targetX - camX);
              const d = cx.getImageData(0, 130, 480, 78).data;
              let cnt = 0, minx = 999, maxx = -1, miny = 999;
              for (let y = 0; y < 78; y++) for (let x = 0; x < 480; x++) {
                const i = (y * 480 + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
                if (a > 200 && r >= 190 && g <= 110 && b <= 110) { cnt++; if (x < minx) minx = x; if (x > maxx) maxx = x; if (130 + y < miny) miny = 130 + y; }
              }
              return { cnt, minx, maxx, miny, tx, camX, halfW: __SLIME__.Engine.rt.king.landHalfW };
            })())"""))
            shot('r5_boss_red_boundary')
        if o['mode'] == 'fall' and o['yOff'] > -110 and 'fall' not in frames:
            frames['fall'] = o; shot('r5_boss_fall')
        if o['mode'] == 'shock' and 'shock' not in frames:
            frames['shock'] = o; hp_land = o['hp']
            shot('r5_boss_shock_0')
            page.wait_for_timeout(90); shot('r5_boss_shock_1')
            page.wait_for_timeout(90); shot('r5_boss_shock_2')
            break
    check('⑤ 점프 낙하 패턴 순서: 웅크림(compress) → 도약(leap) → 예고(mark) → 낙하(fall) → 충격파(shock)',
          seq[:6] == ['compress', 'leap', 'mark', 'fall', 'shock'] or seq[:5] == ['compress', 'leap', 'mark', 'fall', 'shock'], seq)
    check('⑤ 높이 뛰어 화면 위쪽 밖으로 완전히 사라짐 (yOff ≤ -260 → 킹 머리 꼭대기 GY+yOff-57 < 0 화면 밖)',
          'leap' in frames and frames['leap']['yOff'] <= -260 and (208 + frames['leap']['yOff'] - 57) < 0, frames.get('leap'))
    check('⑤ 예고 순간 플레이어 위치(300)에 빨간 경고 돔(반지름 landHalfW 115 = 실제 낙하·충격파 판정과 동일) · 대상 고정',
          'mark' in frames and frames['mark']['targetX'] == 300 and frames['mark']['halfW'] == 115 and frames['mark']['x'] == 300, frames.get('mark'))
    # mark 시점의 바운더리 픽셀 (red 변수는 루프에서 마지막 mark 프레임 값)
    check('⑤ 낙하 후 바운더리 안에 있던 플레이어 피해: HP 999 → 947 (낙하 52 · DEF 없음)',
          hp_land is not None and (hp0 - hp_land) == 52, (hp0, hp_land))
    check('⑤ 낙하 충격파 fx: 반경 115(92×1.25) · owner king · 착지 위치(x=300)에서 발생',
          'shock' in frames and any(f['type'] == 'shock' and f['owner'] == 'king' and f['radius'] == 115 and abs(f['x'] - 300) <= 1 for f in frames['shock']['fx']),
          frames.get('shock', {}).get('fx'))

    # 바운더리 픽셀 상세 (별도 2회차로 정확히 재측정)
    page.wait_for_timeout(1200)
    ev("__SLIME__.Engine.P.invulnUntil = 0; __SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.debug.setPos(420); (() => { const k = __SLIME__.Engine.rt.king; k.cd = 0; k.mode = 'idle'; })()")
    red2 = None
    t0 = time.time()
    while time.time() - t0 < 6:
        page.wait_for_timeout(20)
        o = json.loads(ev("""JSON.stringify((() => { const E = __SLIME__.Engine, k = E.rt.king; return { mode: k.mode, t: k.t, markTotal: k.markTotal, targetX: k.targetX }; })())"""))
        if o['mode'] == 'mark' and o['t'] < o['markTotal'] * 0.75:
            red2 = json.loads(ev("""JSON.stringify((() => {
              const cv = document.getElementById('game'), cx = cv.getContext('2d');
              const camX = Math.round(__SLIME__.Engine.rt.cam.x);
              const tx = Math.round(__SLIME__.Engine.rt.king.targetX - camX);
              const d = cx.getImageData(0, 130, 480, 78).data;
              let cnt = 0, minx = 999, maxx = -1, miny = 999, topEdge = 0, botEdge = 0;
              for (let y = 0; y < 78; y++) for (let x = 0; x < 480; x++) {
                const i = (y * 480 + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
                if (a > 200 && r >= 190 && g <= 110 && b <= 110) { cnt++; if (x < minx) minx = x; if (x > maxx) maxx = x; if (130 + y < miny) miny = 130 + y; if (130 + y === 145) topEdge++; if (130 + y >= 206) botEdge++; }
              }
              return { cnt, minx, maxx, miny, tx, camX, halfW: __SLIME__.Engine.rt.king.landHalfW, topEdge, botEdge, px: Math.round(__SLIME__.Engine.P.x) };
            })())"""))
            break
    ok_red = (red2 and red2['cnt'] > 300
              and abs((red2['minx'] + red2['maxx']) / 2 - red2['tx']) <= 3
              and (red2['maxx'] - red2['minx']) >= red2['halfW'] * 2 - 4
              and red2['miny'] <= 148 and red2['topEdge'] > 1 and red2['botEdge'] > 120)
    check('⑤ 빨간 경고 돔 픽셀(라운드 12): 대상 위치(420) 중심 좌우 대칭 · 폭 ≈ 2×115 · 꼭대기 y≈145(높이 0.55×115) · 아래변은 넓고 꼭대기는 좁은 돔 · 붉은 픽셀 300+',
          bool(ok_red), red2)
    shot('r5_boss_red_boundary_420')

    # 바운더리 밖으로 피하면 낙하 피해 0
    hp_safe0 = st()['hp']
    ev("__SLIME__.Engine.P.invulnUntil = 0; __SLIME__.Engine.debug.setPos(120)")
    saw_shock = False
    t0 = time.time()
    while time.time() - t0 < 4:
        page.wait_for_timeout(30)
        m = ev("__SLIME__.Engine.rt.king.mode")
        if m == 'shock': saw_shock = True
        if m == 'recover' and saw_shock: break
    hp_safe1 = st()['hp']
    check('⑤ 낙하 예고 뒤 바운더리 밖(플레이어 120, 대상 420)으로 피하면 낙하·충격파 피해 0',
          saw_shock and hp_safe1 == hp_safe0, (hp_safe0, hp_safe1, saw_shock))

    # ============================================================
    # ⑥ 충격파 이미지 오류 — 레드 슬라임 (예고 위치와 착지 일치 · 넉백 중에도 · 유령 이펙트 0)
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('nest', 860); __SLIME__.Engine.debug.setPos(860); __SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.P.invulnUntil = 0")
    page.wait_for_timeout(220)
    ev("""(() => { const E = __SLIME__.Engine; const r = E.rt.monsters['red_B']; r.x = 930; r.state = 'idle'; r.cd = 0; r.pattern = 1; r.vx = 0; r.jy = 0; r.jvy = 0;
      Object.values(E.rt.monsters).forEach(m => { if (m !== r) { m.alive = false; m.respawnAt = Date.now() + 999999; } }); })()""")
    mark_x = None; shocked = None; hit_done = False; shot_idx = 0
    t0 = time.time()
    while time.time() - t0 < 6:
        page.wait_for_timeout(25)
        o = json.loads(ev("""JSON.stringify((() => { const E = __SLIME__.Engine, r = E.rt.monsters['red_B'];
          const mk = E.rt.fx.filter(f => f.type === 'shockmark'); const sh = E.rt.fx.filter(f => f.type === 'shock');
          return { state: r.state, x: Math.round(r.x), jy: Math.round(r.jy), targetX: r.targetX != null ? Math.round(r.targetX) : null,
            mark: mk.map(f => ({ x: Math.round(f.x), owner: f.owner || null, radius: f.radius })), shock: sh.map(f => ({ x: Math.round(f.x), owner: f.owner || null, red: !!f.red, radius: f.radius, t: f.t })),
            px: Math.round(E.P.x), hp: E.getState().player.hp }; })())"""))
        if o['mark'] and mark_x is None:
            mark_x = o['mark'][0]
            shot('r5_red_telegraph')
        if o['state'] == 'jump' and not hit_done:
            ev("__SLIME__.Engine.debug.hurt('red_B', 10)")  # 점프 중 넉백 유발
            hit_done = True
        if o['state'] == 'shock' and shocked is None:
            shocked = o
            page.wait_for_timeout(60); shot('r5_red_shock_f0')
            page.wait_for_timeout(70); shot('r5_red_shock_f1')
            page.wait_for_timeout(70); shot('r5_red_shock_f2')
            page.wait_for_timeout(70); shot('r5_red_shock_f3')
            break
    check('⑥ 레드 점프: 빨간 경고 돔 예고(shockmark, 반지름 57.5 = 46×1.25, owner red_B) 후 착지 충격파(shock·red·반지름 57.5·owner red_B)',
          mark_x is not None and mark_x['owner'] == 'red_B' and mark_x['radius'] == 57.5
          and shocked is not None and shocked['shock'] and shocked['shock'][0]['red'] is True and shocked['shock'][0]['owner'] == 'red_B' and shocked['shock'][0]['radius'] == 57.5,
          (mark_x, shocked and shocked['shock']))
    check('⑥ 점프 중 넉백을 맞아도 예고한 위치(targetX=860)에 정확히 착지 · 충격파도 같은 위치에서 발생 (엉뚱한 위치 0)',
          mark_x is not None and shocked is not None and mark_x['x'] == 860 and shocked['targetX'] == 860 and shocked['x'] == 860 and shocked['shock'][0]['x'] == 860,
          (mark_x and mark_x['x'], shocked and shocked['targetX'], shocked and shocked['x'], shocked and shocked['shock'][0]['x']))
    hp_after_shock = st()['hp']
    check('⑥ 레드 착지 충격파 피해: HP 999 → 959 (충격파 40 · DEF 없음)', shocked is not None and 999 - hp_after_shock == 40, (shocked and shocked['hp'], hp_after_shock))

    # 중간에 죽으면 예고·충격파 이펙트 즉시 제거 (유령 이펙트 0)
    page.wait_for_timeout(900)
    ev("""(() => { const E = __SLIME__.Engine; const r = E.rt.monsters['red_B']; r.alive = true; r.hp = 360; r.state = 'idle'; r.cd = 0; r.pattern = 1; r.vx = 0; r.jy = 0; r.jvy = 0; r.x = 900; r.shockR = 0; E.debug.setHp(999); E.P.invulnUntil = 0; })()""")
    killed = False
    t0 = time.time()
    while time.time() - t0 < 4:
        page.wait_for_timeout(25)
        s_ = ev("__SLIME__.Engine.rt.monsters['red_B'].state")
        if s_ == 'jump' and not killed:
            ev("__SLIME__.Engine.debug.hurt('red_B', 9999)")
            killed = True
            page.wait_for_timeout(60)
            break
    fx_after = json.loads(ev("JSON.stringify(__SLIME__.Engine.rt.fx.map(f => ({ type: f.type, owner: f.owner || null })))"))
    left = [f for f in fx_after if f['type'] in ('shockmark', 'shock') and f['owner'] == 'red_B']
    check('⑥ 점프 도중 레드 처치 → 예고(shockmark)·충격파 이펙트 즉시 제거(유령 이펙트 0) · 분열체 4마리 생성',
          killed and len(left) == 0 and sum(1 for x in st()['monsters']['red_B']['shards'] if x['alive']) == 4, (killed, fx_after))

    # ============================================================
    # ③ 일반 몬스터 리스폰 텍스트 제거 (리스폰 자체는 유지)
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('meadow', 150)"); page.wait_for_timeout(250)
    ev("__SLIME__.Engine.debug.hurt('green_A', 90)"); page.wait_for_timeout(100)
    ev("__SLIME__.Engine.debug.setRespawn('green_A', 700)")
    texts = set()
    alive_back = False
    x_back = None
    t0 = time.time()
    while time.time() - t0 < 2.6:
        page.wait_for_timeout(40)
        fls = json.loads(ev("JSON.stringify({ f: __SLIME__.Engine.rt.floats.map(f => f.text), a: __SLIME__.Engine.rt.monsters['green_A'].alive, x: Math.round(__SLIME__.Engine.rt.monsters['green_A'].x) })"))
        texts.update(fls['f'])
        if fls['a'] and not alive_back:
            alive_back = True; x_back = fls['x']
    bad_words = ['재생성', '초 후', '리스폰', '등장']
    bad_green = [t for t in texts if any(w in t for w in bad_words)]
    check('③ 그린 슬라임 처치·리스폰 과정에 리스폰/재생성/등장 텍스트 0건 (획득 안내만 표시) · 0.7초 뒤 원래 위치(214)에 리스폰',
          len(bad_green) == 0 and alive_back and x_back == 214,
          (bad_green, sorted(texts), alive_back, x_back))
    # 레드(분열체 전멸 후 타이머) → 리스폰 텍스트 0
    ev("(() => { const E = __SLIME__.Engine; E.debug.warp('nest', 340); E.debug.setPos(340); const r = E.rt.monsters['red_A']; r.x = 372; r.state='idle'; r.cd = 99; })()"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.hurt('red_A', 360)"); page.wait_for_timeout(120)
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 0, 30); __SLIME__.Engine.debug.hurtShard('red_A', 1, 30); __SLIME__.Engine.debug.hurtShard('red_A', 2, 30)"); page.wait_for_timeout(100)
    ev("__SLIME__.Engine.rt.floats.length = 0")
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 3, 30)"); page.wait_for_timeout(120)
    fl_red = json.loads(ev("JSON.stringify(__SLIME__.Engine.rt.floats.map(f => f.text))"))
    ev("__SLIME__.Engine.debug.setRespawn('red_A', 600)")
    texts_r = set(fl_red)
    alive_r = False
    t0 = time.time()
    while time.time() - t0 < 2.2:
        page.wait_for_timeout(40)
        o = json.loads(ev("JSON.stringify({ f: __SLIME__.Engine.rt.floats.map(f => f.text), a: __SLIME__.Engine.rt.monsters['red_A'].alive })"))
        texts_r.update(o['f'])
        if o['a']: alive_r = True
    bad_red = [t for t in texts_r if any(w in t for w in bad_words)]
    check('③ 레드 슬라임(분열체 전멸 → 리스폰)에도 리스폰/재생성/등장 텍스트 0건 · 적색빛 점액 안내만 · 리스폰은 정상 동작',
          len(bad_red) == 0 and alive_r and any('적색빛 점액' in t for t in texts_r) and not any('분열체 점액' in t for t in texts_r), (bad_red, sorted(texts_r), alive_r))

    check('데스크톱 콘솔 에러 0건', len(errors) == 0, errors[:5])
    check('데스크톱 실패 네트워크 요청 0건', len(fails) == 0, fails[:5])
    ctx.close()
    b.close()

passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== ROUND5 (BOSS/DROP/RESPAWN) SUITE {passed}/{total} PASS ====')
for r in results:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': results, 'time': time.strftime('%Y-%m-%d %H:%M:%S')},
          open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_round5.json'), 'w'), ensure_ascii=False, indent=1)
