#!/usr/bin/env python3
import os, json, time
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
URL = 'https://watashihayool.github.io/pixel-rpg-chronicle/'
SHOTS = os.environ.get('SLIME_SHOTS', '/workspace/work/slime-rpg-shots')
res = []
def check(name, cond, extra=''):
    res.append((name, bool(cond), str(extra))); print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))
errs, fails, statuses = [], [], []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    page = b.new_page(viewport={'width': 1280, 'height': 720})
    page.on('console', lambda m: errs.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errs.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('response', lambda r: statuses.append((r.status, r.url)))
    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1500)
    check('라이브 HTTP 200', resp.status == 200, resp.status)
    check('타이틀 로고 「슬라임 연대기」', page.is_visible('#title-screen') and '슬라임 연대기' in page.inner_text('.logo'))
    page.screenshot(path=f'{SHOTS}/50_live_title.png')
    # 라이브 소스에서 옛 명칭 0건
    old_names = ['모험왕국', 'ADVENTURE KINGDOM', '초록마을', '버섯숲', '바람언덕', '고목의 둥지', '모르가', '아멜', '로웬', '소피', '토토']
    src = page.evaluate("""(async () => { let s = document.documentElement.outerHTML; for (const f of ['js/config.js','js/world.js','js/audio.js','js/art.js','js/engine.js','js/render.js','js/ui.js','js/main.js','css/style.css']) { s += await (await fetch(f)).text(); } return s; })()""")
    hits = [n for n in old_names if n.lower() in src.lower()]
    check('라이브 HTML+CSS+JS 옛 명칭 0건', len(hits) == 0, hits)
    # 새 게임
    page.click('#btn-new'); page.wait_for_timeout(900)
    st = page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())")
    s = json.loads(st)
    check('새 게임 시작 → 초록샘 마을 Lv.1 HP100', s['map'] == 'town' and s['lv'] == 1 and s['hp'] == 100)
    page.evaluate("__SLIME__.UI.closeModal()")
    page.screenshot(path=f'{SHOTS}/51_live_town.png')
    # 이동
    x0 = s['x']; page.keyboard.down('d'); page.wait_for_timeout(400); page.keyboard.up('d')
    x1 = page.evaluate("__SLIME__.Engine.P.x")
    check('라이브 이동 동작', x1 - x0 > 15, round(x1 - x0, 1))
    # 초원 전투
    page.evaluate("__SLIME__.Engine.debug.warp('meadow', 190); __SLIME__.Engine.debug.giveStick(); __SLIME__.Engine.debug.setPos(190); __SLIME__.Engine.P.facing = 1")
    page.wait_for_timeout(400)
    hp0 = page.evaluate("__SLIME__.Engine.rt.monsters['green_A'].hp")
    page.evaluate("__SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.attack()"); page.wait_for_timeout(150)
    hp1 = page.evaluate("__SLIME__.Engine.rt.monsters['green_A'].hp")
    check('라이브 좌클릭 평타 적중', hp1 < hp0, f'{hp0}→{hp1}')
    page.screenshot(path=f'{SHOTS}/52_live_meadow.png')
    page.evaluate("__SLIME__.Engine.P.skillCd = 0; __SLIME__.Engine.skill()"); page.wait_for_timeout(150)
    hp2 = page.evaluate("__SLIME__.Engine.rt.monsters['green_A'].hp")
    check('라이브 우클릭 스킬 피해', hp2 < hp1 - 15, f'{hp1}→{hp2}')
    # 보스방 2페이즈
    page.evaluate("__SLIME__.Engine.debug.warp('boss', 200)"); page.wait_for_timeout(400)
    check('라이브 보스방 진입 · 킹 슬라임 HP 1200', page.evaluate("__SLIME__.Engine.rt.king.hp") == 1200 and page.evaluate("__SLIME__.Engine.rt.king.alive") is True)
    page.evaluate("__SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(400)
    check('라이브 킹 2페이즈 분열 확인', page.evaluate("__SLIME__.Engine.rt.king.phase") == 2 and page.evaluate("__SLIME__.Engine.rt.monsters['b_green'].alive") is True)
    page.screenshot(path=f'{SHOTS}/53_live_boss_p2.png')
    # 상점 UI
    page.evaluate("__SLIME__.Engine.debug.warp('town', 382); __SLIME__.UI.openShop('loot_merchant')"); page.wait_for_timeout(250)
    check('라이브 전리품 상인 패널 (칠흑빛 보호 표시)', '보호' in page.inner_text('#modal-body'))
    page.evaluate("__SLIME__.UI.closeModal()")
    # 오류/요청
    bad = [x for x in statuses if x[0] >= 400]
    check('라이브 콘솔 에러 0건', len(errs) == 0, errs[:3])
    check('라이브 실패 요청 0 · HTTP 4xx/5xx 0건', len(fails) == 0 and len(bad) == 0, (fails[:2], bad[:2]))
    check('라이브 요청 수 (자산 로드 정상)', len([1 for c, u in statuses if c == 200]) >= 10, len(statuses))
    b.close()
passed = sum(1 for r in res if r[1]); total = len(res)
print(f'\n==== LIVE {passed}/{total} PASS ====')
for r in res:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': res, 'url': URL, 'time': time.strftime('%Y-%m-%d %H:%M:%S')}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_live.json'), 'w'), ensure_ascii=False, indent=1)
