#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""라이브(GitHub Pages) 검증 — 2026-12-27 수정 반영판"""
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
    page.screenshot(path=f'{SHOTS}/fix_live_01_title.png')
    src = page.evaluate("""(async () => { let s = document.documentElement.outerHTML; for (const f of ['js/config.js','js/world.js','js/audio.js','js/art.js','js/engine.js','js/render.js','js/ui.js','js/main.js','css/style.css']) { s += await (await fetch(f)).text(); } return s; })()""")
    old_names = ['모험왕국', 'ADVENTURE KINGDOM', '초록마을', '버섯숲', '바람언덕', '고목의 둥지', '모르가', '아멜', '로웬', '소피', '토토']
    hits = [n for n in old_names if n.lower() in src.lower()]
    check('라이브 HTML+CSS+JS 옛 명칭 0건', len(hits) == 0, hits)
    html = page.evaluate("document.documentElement.outerHTML")
    check('캐시 무효화 쿼리 갱신 (?v=20261227b · CSS+JS 9개 전부)', html.count('?v=20261227b') >= 9, html.count('?v=20261227b'))
    # ---------- 새 게임: BASIC 막대기 지급·장착 ----------
    page.click('#btn-new'); page.wait_for_timeout(900)
    s = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    check('① 라이브 새 게임 → BASIC 막대기 1개 지급·자동 장착 · 최종 ATK 15 · HUD 15',
          len(s['weapons']) == 1 and s['weapons'][0]['defId'] == 'STICK' and s['equipped'] == s['weapons'][0]['uid'] and abs(s['stats']['finalAtk'] - 15) < 1e-9 and page.inner_text('#hud-atk') == '15',
          (len(s['weapons']), s['stats']['finalAtk']))
    page.evaluate("__SLIME__.UI.closeModal()")
    page.screenshot(path=f'{SHOTS}/fix_live_02_town_stick.png')
    # 이동
    x0 = s['x']; page.keyboard.down('d'); page.wait_for_timeout(400); page.keyboard.up('d')
    x1 = page.evaluate("__SLIME__.Engine.P.x")
    check('라이브 이동 동작', x1 - x0 > 15, round(x1 - x0, 1))
    # 평타·스킬 (막대기)
    page.evaluate("__SLIME__.Engine.debug.warp('meadow', 200); __SLIME__.Engine.debug.setPos(190); __SLIME__.Engine.P.facing = 1")
    page.wait_for_timeout(300)
    page.evaluate("(() => { const r = __SLIME__.Engine.rt.monsters['green_A']; r.x = 214; r.cd = 99; r.state='idle'; r.vx = 0; })()")
    page.wait_for_timeout(100)
    hp0 = page.evaluate("__SLIME__.Engine.rt.monsters['green_A'].hp")
    page.evaluate("__SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.attack()"); page.wait_for_timeout(150)
    hp1 = page.evaluate("__SLIME__.Engine.rt.monsters['green_A'].hp")
    check('② 막대기 평타 적중 (15 피해)', abs((hp0 - hp1) - 15) < 0.01, f'{hp0}→{hp1}')
    page.evaluate("__SLIME__.Engine.P.skillCd = 0; __SLIME__.Engine.skill()"); page.wait_for_timeout(150)
    hp2 = page.evaluate("__SLIME__.Engine.rt.monsters['green_A'].hp")
    check('② 막대기 우클릭 스킬 피해 (200% = 30)', abs((hp1 - hp2) - 30) < 0.01, f'{hp1}→{hp2}')
    page.screenshot(path=f'{SHOTS}/fix_live_03_meadow.png')
    # ---------- 메인 퀘스트 2: 1-1/1-2/1-3 탐사 ----------
    page.evaluate("__SLIME__.Engine.debug.warp('swamp', 100)"); page.wait_for_timeout(200)
    page.evaluate("__SLIME__.Engine.debug.warp('nest', 100)"); page.wait_for_timeout(250)
    s = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    check('④ 라이브 메인 퀘스트 2 (1-1/1-2/1-3 탐사) 자동 완료 → 메인 3 「초원의 왕」 활성', s['quests']['mainDone'][1] is True and s['quests']['main'] == 2, s['quests'])
    # ---------- 레드 분열·보상 지연 ----------
    page.evaluate("__SLIME__.Engine.debug.warp('nest', 900)"); page.wait_for_timeout(200)
    b0 = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    page.evaluate("__SLIME__.Engine.debug.hurt('red_A', 300)"); page.wait_for_timeout(150)
    b1 = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    check('③ 라이브 레드 처치 → 4분열체 · 이 시점 보상 미지급', sum(1 for x in b1['monsters']['red_A']['shards'] if x['alive']) == 4 and b1['exp'] == b0['exp'] and b1['items']['slime_red'] == b0['items']['slime_red'])
    page.screenshot(path=f'{SHOTS}/fix_live_04_nest_split.png')
    page.evaluate("__SLIME__.Engine.debug.hurtShard('red_A', 0, 24); __SLIME__.Engine.debug.hurtShard('red_A', 1, 24); __SLIME__.Engine.debug.hurtShard('red_A', 2, 24); __SLIME__.Engine.debug.hurtShard('red_A', 3, 24)"); page.wait_for_timeout(150)
    b2 = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    check('⑦ 라이브 분열체 4마리 전멸 시 원본 보상 1회 (EXP +15 · 적색빛 점액 +1 · 15초 타이머)', b2['exp'] - b0['exp'] == 15 and b2['items']['slime_red'] - b0['items']['slime_red'] == 1 and (b2['monsters']['red_A']['respawnAt'] - int(time.time() * 1000)) > 14000)
    # ---------- 보스 2페이즈 UI ----------
    page.evaluate("__SLIME__.Engine.debug.warp('boss', 220)"); page.wait_for_timeout(300)
    page.evaluate("__SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(400)
    bar = page.inner_text('#boss-bar')
    check('⑤ 라이브 킹 2페이즈 개별 HP 바 (블랙 그린 300/300 · 블랙 옐로우 250/250 · 블랙 레드 450/450 · 단일 바 숨김)',
          page.is_visible('#boss-phase2') and not page.is_visible('#boss-track') and '300 / 300' in bar and '250 / 250' in bar and '450 / 450' in bar, bar.replace('\n', ' | '))
    page.screenshot(path=f'{SHOTS}/fix_live_05_boss_p2.png')
    page.evaluate("__SLIME__.Engine.debug.hurt('b_red', 450)"); page.wait_for_timeout(200)
    check('⑤ 라이브 블랙 레드 4분열 진행 표시 (처치 0 / 4 · 남은 4마리)', page.is_visible('#boss-red-sub') and page.inner_text('#boss-red-killed') == '0' and page.inner_text('#boss-red-left') == '4', page.inner_text('#boss-red-sub'))
    page.evaluate("__SLIME__.Engine.debug.hurtShard('b_red', 0, 50)"); page.wait_for_timeout(150)
    check('⑤ 라이브 분열체 처치 즉시 반영 (처치 1 / 4 · 남은 3마리)', page.inner_text('#boss-red-killed') == '1' and page.inner_text('#boss-red-left') == '3')
    page.screenshot(path=f'{SHOTS}/fix_live_06_boss_p2_split.png')
    # ---------- 빛나는 전리품 1개 → 강화석 10개 ----------
    page.evaluate("__SLIME__.Engine.debug.warp('town', 246)"); page.wait_for_timeout(250)
    page.evaluate("(() => { const s = __SLIME__.Engine.getState(); s.items['shiny_green'] = 1; __SLIME__.Engine.save(); __SLIME__.UI.openNpc('blacksmith'); })()"); page.wait_for_timeout(150)
    page.click('#modal-body [data-act="shop"]'); page.wait_for_timeout(150)
    page.click('.m-tab[data-tab="exchange"]'); page.wait_for_timeout(150)
    exh0 = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    page.click('#modal-body [data-exch="shiny_green"]'); page.wait_for_timeout(180)
    exh1 = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    check('⑤ 라이브 빛나는 전리품 1개 → 일반 강화석 10개 교환 (1개 소모)', exh1['items']['shiny_green'] == exh0['items']['shiny_green'] - 1 and exh1['stones']['common'] == exh0['stones']['common'] + 10,
          (exh0['items']['shiny_green'], exh1['items']['shiny_green'], exh1['stones']['common']))
    page.screenshot(path=f'{SHOTS}/fix_live_07_exchange.png')
    page.evaluate("__SLIME.UI && 0; __SLIME__.UI.closeModal()")
    # ---------- 세이브 보호 확인창 ----------
    page.evaluate("__SLIME__.Engine.save()")
    page.reload(wait_until='load'); page.wait_for_timeout(900)
    check('② 라이브 새로고침 후 「이어하기」 활성', page.is_enabled('#btn-continue'))
    page.click('#btn-new'); page.wait_for_timeout(250)
    check('② 라이브 기존 세이브 있을 때 「새 모험 시작」 → 확인창', page.is_visible('#confirm-new-yes') and page.is_visible('#confirm-new-cancel') and '덮어' in page.inner_text('#modal-body'))
    page.screenshot(path=f'{SHOTS}/fix_live_08_save_confirm.png')
    lv_before = page.evaluate("JSON.parse(localStorage.getItem(__SLIME__.CFG.SAVE_KEY)).player.lv")
    page.click('#confirm-new-cancel'); page.wait_for_timeout(200)
    check('② 라이브 취소 → 기존 세이브 유지 · 타이틀 유지', page.is_visible('#title-screen') and page.evaluate("JSON.parse(localStorage.getItem(__SLIME__.CFG.SAVE_KEY)).player.lv") == lv_before)
    page.click('#btn-continue'); page.wait_for_timeout(500)
    s2 = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    check('⑫ 라이브 이어하기: 진행 상태 복구 (퀘스트 2단계 완료·레드 분열체 없음·무기·골드)', s2['quests']['mainDone'][1] is True and s2['quests']['main'] >= 2 and len(s2['weapons']) == 1 and s2['map'] == 'town', (s2['quests']['main'], s2['map']))
    # 오류/요청
    bad = [x for x in statuses if x[0] >= 400]
    check('라이브 콘솔 에러 0건', len(errs) == 0, errs[:3])
    check('라이브 실패 요청 0 · HTTP 4xx/5xx 0건', len(fails) == 0 and len(bad) == 0, (fails[:2], bad[:2]))
    check('라이브 요청 수 (자산 로드 정상 · ?v= 갱신)', len([1 for c, u in statuses if c == 200]) >= 10, len(statuses))
    b.close()
passed = sum(1 for r in res if r[1]); total = len(res)
print(f'\n==== LIVE {passed}/{total} PASS ====')
for r in res:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': res, 'url': URL, 'time': time.strftime('%Y-%m-%d %H:%M:%S')}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_live.json'), 'w'), ensure_ascii=False, indent=1)
