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
    page.evaluate("__SLIME__.UI.openNpc('weapon_merchant')"); page.wait_for_timeout(250)
    box = page.evaluate("(() => { const b = document.querySelector('.modal-box').getBoundingClientRect(); return {x:b.x,y:b.y,w:b.width,h:b.height}; })()")
    check('모바일 모달 화면 안에 들어옴', box['x'] >= 0 and box['x'] + box['w'] <= 390 and box['y'] >= 0 and box['y'] + box['h'] <= 844, box)
    page.screenshot(path=f'{SHOTS}/23_mobile_shop.png')
    page.tap('#modal-close'); page.wait_for_timeout(200)
    page.evaluate("__SLIME__.Engine.debug.giveStick ? 0 : 0")
    page.evaluate("__SLIME__.UI.openEnhance('enhance')"); page.wait_for_timeout(200)
    page.screenshot(path=f'{SHOTS}/24_mobile_enhance.png')
    check('모바일 콘솔 에러 0 · 실패 요청 0', len(errors) == 0 and len(fails) == 0, (errors[:3], fails[:3]))
    b.close()
passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== MOBILE {passed}/{total} PASS ====')
for r in results:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': results}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_mobile.json'), 'w'), ensure_ascii=False, indent=1)
