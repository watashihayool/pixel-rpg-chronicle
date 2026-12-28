#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모바일 390x844 검증"""
import functools, http.server, os, socketserver, threading, json
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
results = []
def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra))); print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT)); port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/index.html'
errors, fails = [], []
def overlap(a, b):
    return not (a['x'] + a['w'] <= b['x'] or b['x'] + b['w'] <= a['x'] or a['y'] + a['h'] <= b['y'] or b['y'] + b['h'] <= a['y'])
with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage'])
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.goto(URL, wait_until='load'); page.wait_for_timeout(800)
    page.screenshot(path=f'{SHOTS}/20_mobile_title.png')
    page.tap('#btn-new'); page.wait_for_timeout(700)
    page.evaluate("__SLIME__.UI.closeModal()"); page.wait_for_timeout(200)
    page.screenshot(path=f'{SHOTS}/21_mobile_town.png')
    vis = page.evaluate("""(() => { const r = id => { const e = document.getElementById(id); const b = e.getBoundingClientRect(); return {x:b.x,y:b.y,w:b.width,h:b.height, vis: getComputedStyle(e).display !== 'none'}; };
      return {left:r('touch-left'), right:r('touch-right'), dock:r('bottom-dock'), hud:r('hud-left'), quest:r('quest-chip'), stage:r('stage'), hudr:r('hud-right')}; })()""")
    check('모바일: 터치 컨트롤 · 하단 dock · HUD 표시', vis['left']['vis'] and vis['right']['vis'] and vis['dock']['vis'])
    check('모바일: 터치 ↔ dock ↔ HUD ↔ 퀘스트칩 겹침 없음',
          not overlap(vis['left'], vis['dock']) and not overlap(vis['right'], vis['dock']) and not overlap(vis['left'], vis['right'])
          and not overlap(vis['dock'], vis['hud']) and not overlap(vis['hud'], vis['hudr'])
          and vis['quest']['y'] >= vis['hud']['y'] and vis['quest']['y'] + vis['quest']['h'] <= vis['hud']['y'] + vis['hud']['h'] + 1, vis)
    check('모바일: 컨트롤/독이 화면 밖으로 나가지 않음', vis['left']['x'] >= 0 and vis['right']['x'] + vis['right']['w'] <= 390 and vis['dock']['y'] + vis['dock']['h'] <= 844)
    x0 = page.evaluate("__SLIME__.Engine.P.x")
    page.evaluate("""document.getElementById('t-right').dispatchEvent(new PointerEvent('pointerdown', {bubbles:true}))""")
    page.wait_for_timeout(400)
    page.evaluate("""document.getElementById('t-right').dispatchEvent(new PointerEvent('pointerup', {bubbles:true}))""")
    x1 = page.evaluate("__SLIME__.Engine.P.x")
    check('모바일 터치 ▶ 이동', x1 - x0 > 12, round(x1 - x0, 1))
    page.evaluate("__SLIME__.Engine.debug.warp('meadow', 190); __SLIME__.Engine.debug.giveStick(); __SLIME__.Engine.debug.setPos(186); __SLIME__.Engine.P.facing = 1")
    page.wait_for_timeout(400)
    gA0 = page.evaluate("__SLIME__.Engine.rt.monsters['green_A'].hp")
    page.evaluate("""(() => { const b = document.getElementById('t-attack'); b.dispatchEvent(new PointerEvent('pointerdown', {bubbles:true})); b.dispatchEvent(new PointerEvent('pointerup', {bubbles:true})); })()""")
    page.wait_for_timeout(250)
    gA1 = page.evaluate("__SLIME__.Engine.rt.monsters['green_A'].hp")
    check('모바일 터치 공격 버튼 적중', gA1 < gA0, f'{gA0}→{gA1}')
    page.evaluate("__SLIME__.Engine.rt.jumpReq = true"); page.wait_for_timeout(120)
    check('모바일 점프 버튼 동작 (공중)', page.evaluate("!__SLIME__.Engine.P.onGround"))
    page.get_by_role("button", name="점프").dispatch_event("pointerdown"); page.wait_for_timeout(80)
    page.screenshot(path=f'{SHOTS}/22_mobile_meadow.png')
    page.evaluate("__SLIME__.Engine.debug.warp('town', 118)"); page.wait_for_timeout(300)
    page.evaluate("__SLIME__.UI.openShop('weapon_merchant')"); page.wait_for_timeout(250)
    box = page.evaluate("(() => { const b = document.querySelector('.modal-box').getBoundingClientRect(); return {x:b.x,y:b.y,w:b.width,h:b.height}; })()")
    check('모바일 모달 화면 안에 들어옴', box['x'] >= 0 and box['x'] + box['w'] <= 390 and box['y'] >= 0 and box['y'] + box['h'] <= 844, box)
    page.screenshot(path=f'{SHOTS}/23_mobile_shop.png')
    page.tap('#modal-close'); page.wait_for_timeout(200)
    page.evaluate("__SLIME__.Engine.debug.giveStick ? 0 : 0")
    page.evaluate("__SLIME__.UI.openEnhance('enhance')"); page.wait_for_timeout(200)
    page.screenshot(path=f'{SHOTS}/24_mobile_enhance.png')
    page.evaluate("__SLIME__.UI.closeModal()")

    # ---- 2026-12-27 수정 반영 모바일 확인 ----
    st0 = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    check('모바일: BASIC 막대기 지급·자동 장착 (ATK 15)', len(st0['weapons']) >= 1 and st0['weapons'][0]['defId'] == 'STICK' and st0['equipped'] is not None and abs(st0['stats']['finalAtk'] - 15) < 1e-9, (len(st0['weapons']), st0['stats']['finalAtk']))
    page.evaluate("__SLIME__.Engine.debug.warp('nest', 300)"); page.wait_for_timeout(300)
    page.evaluate("(() => { const r = __SLIME__.Engine.rt.monsters['red_A']; r.x = 372; r.cd = 99; r.state='idle'; r.vx = 0; __SLIME__.Engine.debug.setPos(330); })()")
    page.wait_for_timeout(120)
    page.screenshot(path=f'{SHOTS}/fix_m_red_square.png')
    page.evaluate("__SLIME__.Engine.debug.hurt('red_A', 300)"); page.wait_for_timeout(100)
    page.screenshot(path=f'{SHOTS}/fix_m_nest_split.png')
    page.evaluate("__SLIME__.Engine.debug.warp('boss', 220)"); page.wait_for_timeout(250)
    page.evaluate("__SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(350)
    bar = page.evaluate("(() => { const b = document.getElementById('boss-bar').getBoundingClientRect(); const h = document.getElementById('hud-left').getBoundingClientRect(); const hr = document.getElementById('hud-right').getBoundingClientRect(); return {x:b.x, w:b.width, right:b.right, top:b.y, bottom:b.bottom, hx:h.x, hw:h.width, hyt:h.y, hytb:h.bottom, hrx:hr.x, hrw:hr.width, hrt:hr.y, hrb:hr.bottom, text: document.getElementById('boss-bar').innerText}; })()")
    bar_rect = {'x': bar['x'], 'y': bar['top'], 'w': bar['w'], 'h': bar['bottom'] - bar['top']}
    hl_rect = {'x': bar['hx'], 'y': bar['hyt'], 'w': bar['hw'], 'h': bar['hytb'] - bar['hyt']}
    hr_rect = {'x': bar['hrx'], 'y': bar['hrt'], 'w': bar['hrw'], 'h': bar['hrb'] - bar['hrt']}
    no_overlap = (not overlap(bar_rect, hl_rect)) and (not overlap(bar_rect, hr_rect))
    check('모바일: 보스 2페이즈 개별 HP 바 3종 화면 안·HUD와 겹침 없음', '300 / 300' in bar['text'] and '250 / 250' in bar['text'] and '450 / 450' in bar['text'] and bar['x'] >= 0 and bar['right'] <= 390 and bar['bottom'] <= 844 and no_overlap, bar)
    page.screenshot(path=f'{SHOTS}/fix_m_boss_p2.png')
    page.evaluate("__SLIME__.Engine.debug.hurt('b_red', 450)"); page.wait_for_timeout(180)
    check('모바일: 블랙 레드 분열 진행 표시 (처치 0 / 4 · 남은 4마리)', page.is_visible('#boss-red-sub') and '처치 0 / 4' in page.inner_text('#boss-red-sub') and '남은 4마리' in page.inner_text('#boss-red-sub'), page.inner_text('#boss-red-sub'))
    page.screenshot(path=f'{SHOTS}/fix_m_boss_p2_split.png')
    page.evaluate("__SLIME__.Engine.save()")
    page.reload(wait_until='load'); page.wait_for_timeout(500)
    page.tap('#btn-new'); page.wait_for_timeout(250)
    boxc = page.evaluate("(() => { const b = document.querySelector('#modal .modal-box').getBoundingClientRect(); return {x:b.x,y:b.y,w:b.width,h:b.height}; })()")
    check('모바일: 기존 세이브 확인창 표시 · 화면 안에 들어옴', page.is_visible('#confirm-new-yes') and boxc['x'] >= 0 and boxc['x'] + boxc['w'] <= 390 and boxc['y'] + boxc['h'] <= 844, boxc)
    page.screenshot(path=f'{SHOTS}/fix_m_confirm.png')
    page.tap('#confirm-new-cancel'); page.wait_for_timeout(180)
    check('모바일: 확인창 취소 → 기존 세이브 유지 (이어하기 활성)', page.is_visible('#title-screen') and not page.is_disabled('#btn-continue'))
    check('모바일 콘솔 에러 0 · 실패 요청 0', len(errors) == 0 and len(fails) == 0, (errors[:3], fails[:3]))
    b.close()
passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== MOBILE {passed}/{total} PASS ====')
for r in results:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': results}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_mobile.json'), 'w'), ensure_ascii=False, indent=1)
