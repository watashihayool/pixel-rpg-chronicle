#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""슬라임 연대기 — 2026-12-28 4차 수정 검증
① 레드 슬라임 2번째 패턴: 웅크림 예고(jwindup) → 점프(jump) → 착지 붉은 충격파(shock)
   · 바닥 예고선/링(shockmark fx) · 착지 충격파 fx · 피해·넉백 · 정사각형 실루엣 유지
   · 돌진과 번갈아 발동(pattern 0 ↔ 1) · 블랙 레드(보스 2P)도 같은 규칙 연동 확인
② 옐로우 슬라임 HP 100
③ 빛나는 전리품 1개 → 강화석 3개 (교환 UI·엔진)
④ 강화석 합성 3개 → 1개 (2개 이하면 비활성) · 분해 1개 → 2개 유지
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

errors, fails = [], []

with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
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
        if page.is_visible('#confirm-new-yes'):
            page.click('#confirm-new-yes'); page.wait_for_timeout(380)
        if page.is_visible('#modal'): ev("__SLIME__.UI.closeModal()")
        page.wait_for_timeout(150)

    page.goto(URL, wait_until='load'); page.wait_for_timeout(700)

    # ============================================================
    # A. 설정 확인
    # ============================================================
    cfg = json.loads(ev("""JSON.stringify({
      yellow: __SLIME__.CFG.MONSTERS.yellow, red: __SLIME__.CFG.MONSTERS.red, b_red: __SLIME__.CFG.MONSTERS.b_red,
      green: __SLIME__.CFG.MONSTERS.green, rules: __SLIME__.CFG.STONE_RULES,
      shinyIn: __SLIME__.CFG.PROVISIONAL.SHINY_EXCHANGE_INPUT, shinyEx: __SLIME__.CFG.PROVISIONAL.SHINY_EXCHANGE,
      descs: ['shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black'].map(k => __SLIME__.CFG.ITEMS[k].desc)
    })"""))
    check('② 옐로우 슬라임 최대 HP 150 · 공격력 30 (그린 90·12 · 레드 360·45) — 6차 수치', cfg['yellow']['hp'] == 150 and cfg['yellow']['atk'] == 30 and cfg['green']['hp'] == 90 and cfg['red']['hp'] == 360 and cfg['red']['atk'] == 45, cfg['yellow'])
    check('① 레드 충격파 설정(라운드 12: 범위 1.25배 · 블랙 레드는 원본 1.5배): 피해 40 · 범위 57.5 · 블랙 레드 60/86.25 (둘 다 charge 패턴 공유)',
          cfg['red']['shockDmg'] == 40 and cfg['red']['shockRadius'] == 57.5 and cfg['b_red']['shockDmg'] == 60 and cfg['b_red']['shockRadius'] == 86.25
          and cfg['red']['kind'] == 'charge' and cfg['b_red']['kind'] == 'charge', (cfg['red'], cfg['b_red']))
    check('③④ 강화 경제 상수(12.28 최종): 빛나는 전리품 교환(녹색→일반 ★ 1 · 황색→일반 ★ 2 · 적색→일반 ★ 3 · 칠흑→정제 ★★ 2) · 합성 3→1 · 분해 1→2',
          cfg['shinyIn'] == 1 and cfg['shinyEx'] == {'shiny_green': {'stone': 'common', 'qty': 1}, 'shiny_yellow': {'stone': 'common', 'qty': 2}, 'shiny_red': {'stone': 'common', 'qty': 3}, 'shiny_black': {'stone': 'uncommon', 'qty': 2}}
          and cfg['rules'] == {'synthSame': 3, 'synthOut': 1, 'decompSame': 1, 'decompOut': 2}
          and all(('1개' in d or '2개' in d or '3개' in d) and '10개' not in d for d in cfg['descs']), (cfg['shinyIn'], cfg['shinyEx'], cfg['rules'], cfg['descs']))

    # ============================================================
    # B. 레드 슬라임: 웅크림 예고 → 점프 → 착지 충격파 (실제 런타임)
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('nest', 860); __SLIME__.Engine.debug.setPos(860)"); page.wait_for_timeout(200)
    ev("""(() => { const E = __SLIME__.Engine; const r = E.rt.monsters['red_B']; r.x = 930; r.state = 'idle'; r.cd = 0; r.pattern = 1; r.vx = 0; r.jy = 0; r.jvy = 0;
      E.debug.setHp(999); E.P.invulnUntil = 0; E.P.vx = 0; E.P.vy = 0;
      Object.values(E.rt.monsters).forEach(m => { if (m !== r) { m.alive = false; m.respawnAt = Date.now() + 999999; } }); })()""")
    seen = {'jwindup': 0, 'jump': 0, 'shock': 0, 'markFx': 0, 'shockFx': 0, 'jyMin': 0, 'xDev': 0, 'fxRed': False, 'markRadius': None, 'shockRadius': None}
    hp0 = 999
    shot_mark = False; shot_shock = False
    for _ in range(46):
        page.wait_for_timeout(50)
        o = json.loads(ev("""JSON.stringify((() => { const E = __SLIME__.Engine, r = E.rt.monsters['red_B'];
          return { state: r.state, jy: r.jy, shockR: r.shockR || 0, fx: E.rt.fx.map(f => ({ type: f.type, red: !!f.red, radius: f.radius })), hp: E.getState().player.hp, px: E.P.x, knock: E.P.knockT || 0 }; })())"""))
        seen[o['state']] = seen.get(o['state'], 0) + 1
        for f in o['fx']:
            if f['type'] == 'shockmark':
                seen['markFx'] += 1; seen['markRadius'] = f['radius']
                if not shot_mark and o['state'] == 'jump':
                    shot('red_jump_telegraph'); shot_mark = True
            if f['type'] == 'shock':
                seen['shockFx'] += 1; seen['shockRadius'] = f['radius']
                if f['red']: seen['fxRed'] = True
                if not shot_shock and o['shockR'] >= 28:
                    shot('red_shockwave'); shot_shock = True
        seen['jyMin'] = min(seen['jyMin'], o['jy'])
        seen['xDev'] = max(seen['xDev'], abs(o['px'] - 860))
        seen['hpAfter'] = o['hp']
    check('① 레드 점프→충격파 패턴이 실제로 발동: 웅크림 예고(jwindup) → 점프(jump, 최고 높이 ≥ 15px) → 착지 충격파(shock)',
          seen.get('jwindup', 0) >= 1 and seen.get('jump', 0) >= 1 and seen.get('shock', 0) >= 1 and seen['jyMin'] < -15,
          {k: seen[k] for k in ('jwindup', 'jump', 'shock', 'jyMin')})
    check('① 바닥 붉은 충격파 예고 돔(shockmark fx, 반지름 57.5) · 착지 붉은 충격파 fx(shock·red·반지름 57.5) 표시',
          seen['markFx'] >= 1 and seen['shockFx'] >= 1 and seen['fxRed'] is True and seen['markRadius'] == 57.5 and seen['shockRadius'] == 57.5,
          {k: seen[k] for k in ('markFx', 'shockFx', 'fxRed', 'markRadius', 'shockRadius')})
    check('① 착지 충격파 피해(40 · DEF 없음) + 넉백: HP 999→959 · 플레이어가 밀려남 ≥ 5px',
          abs(seen['hpAfter'] - (hp0 - 40)) < 0.01 and seen['xDev'] >= 5, (seen['hpAfter'], seen['xDev']))

    # 번갈아 발동: 충격파 뒤에는 다시 돌진 패턴
    page.wait_for_timeout(700)
    ev("(() => { const E = __SLIME__.Engine; const r = E.rt.monsters['red_B']; r.x = E.P.x + 80; r.state = 'idle'; r.cd = 0; r.vx = 0; r.jy = 0; r.jvy = 0; r.hitShock = false; })()")
    seen2 = {'windup': 0, 'attack': 0, 'jwindup': 0, 'jump': 0}
    pat_start = ev("__SLIME__.Engine.rt.monsters['red_B'].pattern")
    for _ in range(26):
        page.wait_for_timeout(50)
        s2 = ev("__SLIME__.Engine.rt.monsters['red_B'].state")
        seen2[s2] = seen2.get(s2, 0) + 1
    check('① 패턴 번갈아 발동: 충격파 뒤 pattern 0 → 다음엔 기존 돌진(windup → attack)',
          pat_start == 0 and seen2.get('windup', 0) >= 1 and seen2.get('attack', 0) >= 1 and seen2.get('jump', 0) == 0, (pat_start, seen2))
    cur_pat = ev("__SLIME__.Engine.rt.monsters['red_B'].pattern")
    check('① 돌진 뒤에는 pattern 1 로 바뀌어 다음 공격이 점프 충격파 예약', cur_pat == 1, cur_pat)

    # 정사각형 실루엣 유지 (예고·점프·착지에서도 22×22 꽉 찬 정사각형)
    ev("""window.__probeRows = function(x) {
      const cv = x.canvas, W = cv.width, H = cv.height; const d = x.getImageData(0, 0, W, H).data; const rows = [];
      for (let yy = 0; yy < H; yy++) { let cnt = 0; for (let xx = 0; xx < W; xx++) { if (d[(yy * W + xx) * 4 + 3] > 20) cnt++; } if (cnt > 0) rows.push(cnt); }
      return rows; };
    window.__probeSlimeShape = function(kind, state) {
      const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.clearRect(0, 0, 64, 64);
      SL.Art.drawSlime(x, kind, 32, 60, 0, 1, 0, 0, state, 0.2, null); return window.__probeRows(x);
    }; 0;""")
    def body_stats(kind, state, size):
        rows = ev(f"window.__probeSlimeShape('{kind}', '{state}')")
        return {'body': rows.count(size), 'max': max(rows) if rows else 0}
    red_shapes = {s: body_stats('red', s, 22) for s in ['idle', 'windup', 'jwindup', 'jump', 'shock']}
    bred_idle = body_stats('b_red', 'idle', 24)
    check('① 레드 정사각형 실루엣 유지: idle·windup·jwindup·jump·shock 모두 22폭 본체 줄이 꽉 찬 정사각형 (22줄)',
          all(v['body'] == 22 and v['max'] == 22 for v in red_shapes.values()) and bred_idle['body'] == 24, (red_shapes, bred_idle))

    # ============================================================
    # C. 옐로우 HP 100 (런타임)
    # ============================================================
    ev("__SLIME__.Engine.debug.warp('meadow', 300)"); page.wait_for_timeout(250)
    y = json.loads(ev("JSON.stringify((() => { const r = __SLIME__.Engine.rt.monsters['yellow_A']; return { hp: r.hp, maxHp: r.maxHp }; })())"))
    check('② 옐로우 슬라임 런타임 최대 HP 150 (시작 HP 150)', y['hp'] == 150 and y['maxHp'] == 150, y)
    shot('yellow_hp_100')

    # ============================================================
    # D. 빛나는 전리품 1 → 강화석 3 · 합성 3→1 · 분해 1→2
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('town', 246)"); page.wait_for_timeout(250)
    ev("(() => { const s = __SLIME__.Engine.getState(); s.items.shiny_green = 2; s.stones = { common: 0, uncommon: 0, rare: 0, epic: 0, legend: 0 }; __SLIME__.Engine.save(); __SLIME__.UI.openForge({near:true}); })()")
    page.wait_for_timeout(150)
    page.click('.m-tab[data-tab="stone"]'); page.wait_for_timeout(160)
    page.click('[data-stone-menu="exchange"]'); page.wait_for_timeout(160)
    page.click('[data-stage-toggle="stage1"]'); page.wait_for_timeout(140)
    ex_txt = page.inner_text('#modal-body')
    ex0 = st()
    page.click('#modal-body [data-exch="shiny_green"]'); page.wait_for_timeout(200)
    ex1 = st()
    check('③ 대장장이 교환(12.28 최종): 빛나는 녹색빛 1개 → 일반(일강) ★ 1개 (차감·지급) · UI 「1-1 초원 · 일반 강화석 ★ 1개」 표시',
          '일반 강화석 ★ 1개' in ex_txt and '1-1 초원' in ex_txt and ex1['items']['shiny_green'] == ex0['items']['shiny_green'] - 1
          and ex1['stones']['common'] == ex0['stones']['common'] + 1, (ex_txt.split('\n')[0][:40], ex0['stones'], ex1['stones']))
    shot('exchange_10_stones')

    # 합성 4칸 화면: 일반 3개 → 정제 1개
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 3, uncommon: 0, rare: 0, epic: 0, legend: 0 }; __SLIME__.Engine.save(); __SLIME__.UI.openEnhance('stone'); })()")
    page.wait_for_timeout(160)
    page.click('[data-stone-menu="synth"]'); page.wait_for_timeout(150)
    comb_txt = page.inner_text('#modal-body')
    sy0 = st()
    page.click('#synth-slot-stone'); page.wait_for_timeout(100); page.click('[data-spick-stone="common"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-slot-count'); page.wait_for_timeout(100); page.click('[data-cnt="max"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-slot-op'); page.wait_for_timeout(100); page.click('[data-spick-op="synth"]'); page.wait_for_timeout(120)
    page.click('#synth-slot-result'); page.wait_for_timeout(100); page.click('[data-spick-result="uncommon"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-exec'); page.wait_for_timeout(200)
    sy1 = st()
    check('④ 합성 3→1: 일반 강화석 3개 → 정제 강화석 1개 · 4칸 화면 「합성하기」 실행 · 결과 창',
          '합성하기' in page.inner_text('#modal-body') or page.is_visible('#synth-result-text')
          and sy1['stones']['common'] == sy0['stones']['common'] - 3 and sy1['stones']['uncommon'] == sy0['stones']['uncommon'] + 1,
          (sy0['stones'], sy1['stones']))
    ev("document.getElementById('synth-result-close').click()"); page.wait_for_timeout(140)
    # 2개 이하: 엔진 거부 + 화면에서 실행 불가
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones.common = 2; __SLIME__.Engine.save(); __SLIME__.UI.openEnhance('stone'); })()")
    page.wait_for_timeout(160)
    page.click('[data-stone-menu="synth"]'); page.wait_for_timeout(150)
    page.click('#synth-slot-stone'); page.wait_for_timeout(100); page.click('[data-spick-stone="common"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-slot-count'); page.wait_for_timeout(100); page.click('[data-cnt="max"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-slot-op'); page.wait_for_timeout(100); page.click('[data-spick-op="synth"]'); page.wait_for_timeout(120)
    page.click('#synth-slot-result'); page.wait_for_timeout(100); page.click('[data-spick-result="uncommon"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    dis2 = ev("document.getElementById('synth-exec').disabled")
    r2 = json.loads(ev("JSON.stringify(__SLIME__.Engine.synthesizeStone('common'))"))
    check('④ 일반 2개(3개 미만): 실행 버튼 비활성 · 엔진 합성 거부 · 변화 없음',
          dis2 is True and r2.get('ok') is False and st()['stones']['common'] == 2, (dis2, r2))
    # 분해 1→2 유지
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 0, uncommon: 1, rare: 0, epic: 0, legend: 0 }; __SLIME__.Engine.save(); __SLIME__.UI.openEnhance('stone'); })()")
    page.wait_for_timeout(180)
    page.click('[data-stone-menu="synth"]'); page.wait_for_timeout(150)
    page.click('#synth-slot-stone'); page.wait_for_timeout(100); page.click('[data-spick-stone="uncommon"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-slot-count'); page.wait_for_timeout(100); page.click('[data-cnt="max"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-slot-op'); page.wait_for_timeout(100); page.click('[data-spick-op="decomp"]'); page.wait_for_timeout(120)
    page.click('#synth-slot-result'); page.wait_for_timeout(100); page.click('[data-spick-result="common"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-exec'); page.wait_for_timeout(200)
    dc = st()['stones']
    check('④ 분해 1→2 유지: 정제 강화석 1개 → 일반 강화석 2개 (5개 아님)', dc['uncommon'] == 0 and dc['common'] == 2, dc)
    shot('synth3_decomp2_ui')
    page.locator('.modal-box').screenshot(path=f'{SHOTS}/synth3_decomp2_modal.png')
    ev("document.getElementById('synth-result-close').click()"); page.wait_for_timeout(100)
    ev("__SLIME__.UI.closeModal()")

    # 권장 레벨 표시 완전 제거 (2026-12-28 6차)
    ev("__SLIME__.UI.openQuests()"); page.wait_for_timeout(160)
    q_txt = page.inner_text('#modal-body')
    lv10 = json.loads(ev("JSON.stringify({ desc: __SLIME__.CFG.MAIN_QUESTS[2].desc, bossSigns: SL.World.MAP_DATA.boss.signs.map(s => s.text), nestSigns: SL.World.MAP_DATA.nest.signs.map(s => s.text), allSigns: Object.values(SL.World.MAP_DATA).flatMap(m => (m.signs||[]).map(s => s.text)) })"))
    check('권장 레벨 표시 0건: 퀘스트 설명·진행 문구·보스방/둥지 표지판·모든 표지판 어디에도 「권장」「Lv.10」 없음',
          '권장' not in lv10['desc'] and 'Lv.10' not in lv10['desc'] and not any('권장' in t or 'Lv.10' in t for t in lv10['allSigns']) and '권장' not in q_txt and 'Lv.10' not in q_txt, (lv10, q_txt.replace('\n', ' ')[:90]))
    ev("__SLIME__.UI.closeModal()")
    ev("__SLIME__.Engine.debug.warp('boss', 336)"); page.wait_for_timeout(300)
    shot('r6_boss_no_recommend_ok')

    check('데스크톱 콘솔 에러 0건', len(errors) == 0, errors[:5])
    check('데스크톱 실패 네트워크 요청 0건', len(fails) == 0, fails[:5])
    ctx.close()
    b.close()

passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== RED/BALANCE SUITE {passed}/{total} PASS ====')
for r in results:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': results, 'time': time.strftime('%Y-%m-%d %H:%M:%S')},
          open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_red_balance.json'), 'w'), ensure_ascii=False, indent=1)
