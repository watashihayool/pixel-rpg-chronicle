#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""슬라임 연대기 — 2026-12-28 라운드 11 추가 요청 검증
① 막대기 무기 스킬(메가 스매시) 쿨타임 3.5초 → 3초
② 레드 슬라임 돌진 스킬 사용 트리거 — 플레이어가 돌진 스킬 사정범위(dashRange 210)의 70%(147) 거리 내에 있을 때만 돌진
   (점프→충격파 패턴은 기존 사정범위 유지)
"""
import functools, http.server, os, socketserver, threading, json, time
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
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
    # A. 막대기 스킬 쿨타임 3.5 → 3초
    # ============================================================
    cfg = json.loads(ev("JSON.stringify({ sk: SL.CFG.SKILLS.STICK_SKILL, prov: SL.CFG.PROVISIONAL.STICK_SKILL })"))
    check('A1. 설정: STICK_SKILL.cooldown 3 (PROVISIONAL 포함) · 메가 스매시 유지',
          cfg['sk']['cooldown'] == 3 and cfg['prov']['cooldown'] == 3 and cfg['sk']['name'] == '메가 스매시' and cfg['sk']['mult'] == 2.0, cfg['sk'])
    ui_src = ev("(async () => await (await fetch('js/ui.js')).text())()")
    check('A2. 쿨타임 3초 표시: 무기 패널 안내 문구가 sk.cooldown 을 그대로 사용 (하드코딩 3.5 잔재 0건)',
          'sk.cooldown' in ui_src and '3.5' not in ui_src.split('const skMax')[1][:60], ui_src.split('const skMax')[1][:60])

    fresh()
    ev("__SLIME__.UI.openWeapon()"); page.wait_for_timeout(150)
    wp = page.inner_text('#modal-body')
    check('A3. 무기 패널: 「메가 스매시」 쿨다운 3초 표시 (3.5초 0건)', '쿨다운 3초' in wp and '3.5' not in wp, wp.replace('\n', ' ')[:100])
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)

    ev("__SLIME__.Engine.debug.warp('meadow', 200); __SLIME__.Engine.P.skillCd = 0; __SLIME__.Engine.P.facing = 1"); page.wait_for_timeout(150)
    cast = json.loads(ev("JSON.stringify((() => { const r = __SLIME__.Engine.skill(); return { r, cd: __SLIME__.Engine.P.skillCd }; })())"))
    page.wait_for_timeout(160)
    cd_later = ev("__SLIME__.Engine.P.skillCd")
    blocked = ev("__SLIME__.Engine.skill()")
    check('A4. 스킬 발동 직후 쿨타임 ≈3초 (발동 시 3 · 0.16초 뒤 2.5~3.0 유지) · 쿨타임 중 재사용 차단',
          cast['r'] is True and cast['cd'] == 3 and 2.5 < cd_later <= 3.0 and blocked is False, (cast, round(cd_later, 2), blocked))
    m_txt = ev("document.querySelector('#slot-skill .cd-text').textContent")
    check('A5. 스킬 슬롯 시계형 쿨타임 남은 초 표시 (2.x~3.0초)', m_txt != '' and 2.3 <= float(m_txt) <= 3.0, m_txt)
    page.wait_for_timeout(1250)
    still = ev("({ cd: __SLIME__.Engine.P.skillCd, r: __SLIME__.Engine.skill() })")
    check('A6. 1.4초 경과 시점에도 아직 쿨타임 (남은 초 > 1.0 · 재사용 차단)', 1.0 < still['cd'] <= 1.8 and still['r'] is False, still)
    page.wait_for_timeout(1900)
    re_cd = json.loads(ev("JSON.stringify((() => { const r = __SLIME__.Engine.skill(); return { r, cd: __SLIME__.Engine.P.skillCd }; })())"))
    check('A7. 3초 경과 후 다시 스킬 사용 가능 (쿨타임 종료 → 재발동)', re_cd['r'] is True and re_cd['cd'] == 3, re_cd)

    # ============================================================
    # B. 레드 슬라임 돌진 트리거 — 사정범위의 70% (147px) 이내
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('nest', 300); __SLIME__.Engine.debug.setPos(300)"); page.wait_for_timeout(220)
    ev("""(() => { const E = __SLIME__.Engine, r = E.rt.monsters['red_B'];
      r.x = 470; r.state = 'idle'; r.cd = 0; r.pattern = 0; r.vx = 0; r.jy = 0; r.jvy = 0;
      E.debug.setHp(999); E.P.invulnUntil = 0; E.P.vx = 0; E.P.vy = 0;
      Object.values(E.rt.monsters).forEach(m => { if (m !== r) { m.alive = false; m.respawnAt = Date.now() + 999999; } });
    })()""")
    page.wait_for_timeout(240)
    far = json.loads(ev("JSON.stringify((() => { const E = __SLIME__.Engine, r = E.rt.monsters['red_B']; return { state: r.state, adx: Math.round(Math.abs(E.P.x - r.x)), pattern: r.pattern, vx: r.vx }; })())"))
    check('B1. 거리 170px(70% 147 초과·기존 210 이내) → 돌진(windup/attack) 시작 안 함 · 플레이어 쪽으로 걸어오기만 함',
          far['state'] == 'idle' and far['adx'] > 147 and far['adx'] < 170 and far['pattern'] == 0 and far['vx'] != 0, far)
    page.wait_for_timeout(260)
    far2 = json.loads(ev("JSON.stringify((() => { const E = __SLIME__.Engine, r = E.rt.monsters['red_B']; return { state: r.state, adx: Math.round(Math.abs(E.P.x - r.x)) }; })())"))
    check('B1b. 0.5초 지나도 147px 밖이면 여전히 돌진하지 않음 (idle 유지)', far2['state'] == 'idle' and far2['adx'] > 147, far2)

    # 147 이내로 들어오면 돌진
    ev("(() => { const E = __SLIME__.Engine, r = E.rt.monsters['red_B']; r.x = E.P.x + 140; r.state = 'idle'; r.cd = 0; r.pattern = 0; r.vx = 0; })()")
    page.wait_for_timeout(200)
    near = json.loads(ev("JSON.stringify((() => { const E = __SLIME__.Engine, r = E.rt.monsters['red_B']; return { state: r.state, adx: Math.round(Math.abs(E.P.x - r.x)) }; })())"))
    check('B2. 거리 140px(70% 147 이내) → 돌진 스킬 사용 (windup → attack)', near['state'] in ('windup', 'attack'), near)

    # 점프→충격파 패턴은 기존 사정범위(210) 유지
    ev("(() => { const E = __SLIME__.Engine, r = E.rt.monsters['red_B']; r.x = E.P.x + 170; r.state = 'idle'; r.cd = 0; r.pattern = 1; r.vx = 0; r.jy = 0; r.jvy = 0; r.hitShock = false; })()")
    page.wait_for_timeout(200)
    jump = json.loads(ev("JSON.stringify((() => { const E = __SLIME__.Engine, r = E.rt.monsters['red_B']; return { state: r.state, adx: Math.round(Math.abs(E.P.x - r.x)), pattern: r.pattern }; })())"))
    check('B3. 점프→충격파 패턴(pattern 1)은 거리 170px에서도 기존처럼 발동 (jwindup) — 돌진만 70%로 좁힘', jump['state'] in ('jwindup', 'jump', 'shock'), jump)

    # 엔진 소스: dashRange * 0.7 조건
    esrc = ev("(async () => await (await fetch('js/engine.js')).text())()")
    check('B4. 엔진 돌진 트리거: dashRange(210)의 70% 이내 조건 (adx <= dashRange * 0.7)', 'const dashRange = 210' in esrc and 'dashRange * 0.7' in esrc and 'adx <= dashTrigger' in esrc, 'ok' if 'dashRange * 0.7' in esrc else 'missing')

    page.screenshot(path=f'{SHOTS}/r11_red_dash_trigger.png')
    check('Z1. 데스크톱 콘솔 에러 0건', len(errors) == 0, errors[:5])
    check('Z2. 데스크톱 실패 네트워크 요청 0건', len(fails) == 0, fails[:5])
    ctx.close()
    b.close()

passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== ROUND11 SKILL/DASH SUITE {passed}/{total} PASS ====')
for r in results:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': results, 'time': time.strftime('%Y-%m-%d %H:%M:%S')},
          open(os.path.join(ROOT, 'tests', 'report_round11_extra.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
import sys
sys.exit(0 if passed == total else 1)
