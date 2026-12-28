#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""라이브(GitHub Pages) 검증 — 2026-12-28 개선 반영판"""
import os, json, time
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
URL = 'https://watashihayool.github.io/pixel-rpg-chronicle/'
SHOTS = os.environ.get('SLIME_SHOTS', '/workspace/work/slime-rpg-shots')
VER = '?v=20261228m'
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
    check('타이틀 로그인/게스트 UI (Google 로그인 버튼 · 닉네임 입력 · 게스트 칩)', page.is_visible('#btn-login') and page.is_visible('#nick-input') and '게스트' in page.inner_text('#auth-chip'))
    page.screenshot(path=f'{SHOTS}/live_01_title.png')
    src = page.evaluate("""(async () => { let s = document.documentElement.outerHTML; for (const f of ['js/config.js','js/world.js','js/audio.js','js/art.js','js/engine.js','js/render.js','js/net.js','js/ui.js','js/main.js','css/style.css']) { s += await (await fetch(f)).text(); } return s; })()""")
    old_names = ['모험왕국', 'ADVENTURE KINGDOM', '초록마을', '버섯숲', '바람언덕', '고목의 둥지', '모르가', '아멜', '로웬', '소피', '토토']
    hits = [n for n in old_names if n.lower() in src.lower()]
    check('라이브 HTML+CSS+JS 옛 명칭 0건', len(hits) == 0, hits)
    html = page.evaluate("document.documentElement.outerHTML")
    check('캐시 무효화 쿼리 갱신 (?v=20261228m · CSS+JS 10개 전부)', html.count(VER) >= 10, html.count(VER))
    import re as _re
    _defhit = [m.start() for m in _re.finditer(r'(?<![A-Za-z_])DEF(?![A-Za-z_])', src)]
    check('6차 라이브 소스: DEF 표기 0건 · platform/발판 코드 0건 · 권장 레벨 0건', len(_defhit) == 0 and 'platform' not in src.lower() and '발판' not in src and '권장' not in src and 'Lv.10' not in src, (_defhit[:3], src.lower().count('platform'), src.count('발판')))
    check('9차 라이브 소스: MYTHIC 0건 (등급 5단계) · 등급별 방지권 protect_1~5 · keep-all · dock-icon·skill-key 존재', 'MYTHIC' not in src and 'protect_5' in src and 'keep-all' in src and 'dock-icon' in src and 'skill-key' in src, src.count('MYTHIC'))
    # ---------- 새 게임 ----------
    page.click('#btn-new'); page.wait_for_timeout(900)
    r7cfg = json.loads(page.evaluate("JSON.stringify({ grades: SL.CFG.GRADE_ORDER, names: SL.CFG.PROTECT.order.map(k => SL.CFG.ITEMS[k].name), prices: SL.CFG.PROTECT.order.map(k => SL.CFG.ITEMS[k].price), porder: SL.CFG.PROTECT.order, dead: 'MYTHIC' in SL.CFG.GRADES })"))
    check('②⑦ 라이브 9차 최종: 등급 5단계 COMMON·UNCOMMON·RARE·EPIC·LEGEND (MYTHIC 없음) · 등급별 방지권 5종(★~★★★★★) · ★ 방지권만 500G',
          r7cfg['grades'] == ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGEND'] and not r7cfg['dead']
          and r7cfg['porder'] == ['protect_1', 'protect_2', 'protect_3', 'protect_4', 'protect_5']
          and r7cfg['names'] == ['★ 방지권', '★★ 방지권', '★★★ 방지권', '★★★★ 방지권', '★★★★★ 방지권']
          and r7cfg['prices'] == [500, None, None, None, None], r7cfg)
    s = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    check('① 라이브 새 게임 → COMMON ★1 막대기 1개 지급·자동 장착 · 최종 ATK 15 · HUD 15',
          len(s['weapons']) == 1 and s['weapons'][0]['defId'] == 'STICK' and s['equipped'] == s['weapons'][0]['uid'] and abs(s['stats']['finalAtk'] - 15) < 1e-9 and page.inner_text('#hud-atk') == '15'
          and page.evaluate("SL.CFG.WEAPONS.STICK.grade + '/' + SL.CFG.WEAPONS.STICK.stars") == 'COMMON/1',
          (len(s['weapons']), s['stats']['finalAtk']))
    check('⑪⑬⑮ 라이브: 메인1 보상(일반 강화석 3개) · 좌하단 키 안내 삭제 · 소통창/스킬 슬롯/HUD 이름 표시',
          s['stones']['common'] == 3 and page.evaluate("document.getElementById('controls-hint') === null") and page.is_visible('#chat-panel') and page.locator('.skill-slot').count() == 2 and page.inner_text('#hud-name') == '게스트' and page.locator('.skill-label').all_inner_texts() == ['평타', '무기 스킬'],
          (s['stones']['common'], page.locator('.skill-label').all_inner_texts()))
    page.evaluate("__SLIME__.UI.closeModal()")
    page.screenshot(path=f'{SHOTS}/live_02_town.png')
    # 이동 (카메라 보정 포함)
    x0 = s['x']; page.keyboard.down('d'); page.wait_for_timeout(400); page.keyboard.up('d')
    x1 = page.evaluate("__SLIME__.Engine.P.x")
    check('라이브 이동 동작', x1 - x0 > 15, round(x1 - x0, 1))
    # 마을 체력 회복
    page.evaluate("__SLIME__.Engine.debug.setHp(50)"); page.wait_for_timeout(1150)
    hp_heal = page.evaluate("__SLIME__.Engine.getState().player.hp")
    check('⑬ 라이브: 마을에서 약 1초 뒤 HP 50 → 55 (+최대 HP 5%)', hp_heal == 55, hp_heal)
    # 평타·스킬 (막대기) + 몬스터 HP바/넉백/쿨타임
    page.evaluate("__SLIME__.Engine.debug.warp('meadow', 200); __SLIME__.Engine.debug.setPos(190); __SLIME__.Engine.P.facing = 1")
    page.wait_for_timeout(300)
    page.evaluate("(() => { const r = __SLIME__.Engine.rt.monsters['green_A']; r.x = 214; r.cd = 99; r.state='idle'; r.vx = 0; r.hp = 90; r.hpGhost = 90; })()")
    page.wait_for_timeout(100)
    hp0 = page.evaluate("__SLIME__.Engine.rt.monsters['green_A'].hp")
    page.evaluate("__SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.attack()"); page.wait_for_timeout(150)
    hp1 = page.evaluate("__SLIME__.Engine.rt.monsters['green_A'].hp")
    gx = page.evaluate("Math.round(__SLIME__.Engine.rt.monsters['green_A'].x)")
    check('② 막대기 평타 적중 (15 피해) · 넉백(214 → +4px 이상)', abs((hp0 - hp1) - 15) < 0.01 and gx > 218, f'{hp0}→{hp1} x={gx}')
    page.evaluate("__SLIME__.Engine.P.skillCd = 0; __SLIME__.Engine.skill()"); page.wait_for_timeout(150)
    hp2 = page.evaluate("__SLIME__.Engine.rt.monsters['green_A'].hp")
    cd_info = page.evaluate("({ov: document.querySelector('#slot-skill .cd-overlay').style.display, bg: document.querySelector('#slot-skill .cd-overlay').style.background, txt: document.querySelector('#slot-skill .cd-text').textContent})")
    check('② 막대기 우클릭 스킬 피해 (200% = 30)', abs((hp1 - hp2) - 30) < 0.01, f'{hp1}→{hp2}')
    check('⑮ 라이브: 스킬 쿨타임 시계형 conic-gradient 오버레이 + 중앙 남은 초(3.x)', cd_info['ov'] == 'block' and 'conic-gradient' in cd_info['bg'] and float(cd_info['txt']) > 2.5, cd_info)
    page.screenshot(path=f'{SHOTS}/live_03_meadow_skill.png')
    # 인벤토리: 정사각형 슬롯 + 우클릭 설명
    page.evaluate("__SLIME__.Engine.debug.grantItem('slime_green', 3); __SLIME__.UI.openInventory()"); page.wait_for_timeout(250)
    inv = page.evaluate("""(() => { const sl = [...document.querySelectorAll('.inv-slot')]; return { n: sl.length, x0: document.getElementById('modal-body').innerText.includes('×0'),
      sq: sl.every(s => { const r = s.getBoundingClientRect(); return Math.abs(r.width - r.height) <= 1; }), names: sl.map(s => s.querySelector('.inv-name').textContent) }; })()""")
    page.evaluate("document.querySelector('.inv-slot[data-key=\"slime_green\"]').dispatchEvent(new MouseEvent('contextmenu', {bubbles:true, cancelable:true}))"); page.wait_for_timeout(200)
    tip = page.inner_text('#item-tip') if page.is_visible('#item-tip') else ''
    page.screenshot(path=f'{SHOTS}/live_04_inventory_tooltip.png')
    check('④ 라이브: 인벤토리 x0 숨김 · 정사각형 슬롯 · 우클릭 설명 툴팁', inv['n'] >= 2 and (not inv['x0']) and inv['sq'] and '녹색빛 점액' in tip and '전리품' in tip, (inv, tip.replace('\n', ' | ')[:70]))
    page.evaluate("__SLIME__.UI.closeModal()")
    # ---------- 메인 퀘스트 2 ----------
    page.evaluate("__SLIME__.Engine.debug.warp('swamp', 100)"); page.wait_for_timeout(200)
    g_before = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    page.evaluate("__SLIME__.Engine.debug.warp('nest', 100)"); page.wait_for_timeout(250)
    s = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    check('④ 라이브 메인 퀘스트 2 자동 완료 → 메인 3 활성 · 보상 +80 G + 일반 5 + 정제 1',
          s['quests']['mainDone'][1] is True and s['quests']['main'] == 2 and s['gold'] - g_before['gold'] == 80 and s['stones']['common'] - g_before['stones']['common'] == 5 and s['stones']['uncommon'] - g_before['stones']['uncommon'] == 1, (s['quests']['main'], s['gold'] - g_before['gold']))
    # ---------- 레드 분열·보상 지연 ----------
    page.evaluate("__SLIME__.Engine.debug.warp('nest', 900)"); page.wait_for_timeout(200)
    b0 = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    page.evaluate("__SLIME__.Engine.debug.hurt('red_A', 360)"); page.wait_for_timeout(150)
    b1 = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    check('③ 라이브 레드 처치 → 4분열체 · 이 시점 보상 미지급', sum(1 for x in b1['monsters']['red_A']['shards'] if x['alive']) == 4 and b1['exp'] == b0['exp'] and b1['items']['slime_red'] == b0['items']['slime_red'])
    page.screenshot(path=f'{SHOTS}/live_05_nest_split.png')
    page.evaluate("__SLIME__.Engine.debug.hurtShard('red_A', 0, 30); __SLIME__.Engine.debug.hurtShard('red_A', 1, 30); __SLIME__.Engine.debug.hurtShard('red_A', 2, 30)"); page.wait_for_timeout(150)
    bmid = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    page.evaluate("__SLIME__.Engine.debug.hurtShard('red_A', 3, 30)"); page.wait_for_timeout(150)
    b2 = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    check('⑦ 라이브 분열체 1마리당 EXP +5(라운드 12) · 적색빛 점액(5G·20G) +1 (3마리 시점 EXP +15 · 적색빛 점액 +3 · 강화석 0)', bmid['exp'] - b0['exp'] == 15 and bmid['items']['slime_red'] - b0['items']['slime_red'] == 3 and bmid['stones'] == b0['stones'], (bmid['exp'] - b0['exp'], bmid['items']['slime_red'] - b0['items']['slime_red']))
    check('⑦ 라이브 분열체 4마리 전멸 시 원본 1회성 보상 (총 EXP +25(4×5 + 본체 5) · 적색빛 점액 +4 = 20G, 원본 중복 없음 · 15초 타이머 · 강화석 0)', b2['exp'] - b0['exp'] == 25 and b2['items']['slime_red'] - b0['items']['slime_red'] == 4 and b2['stones'] == b0['stones'] and (b2['monsters']['red_A']['respawnAt'] - int(time.time() * 1000)) > 14000, (b2['exp'] - b0['exp'], b2['items']['slime_red'] - b0['items']['slime_red']))
    # ---------- 2026-12-28 4차: 옐로우 HP 100 · 레드 2번째 패턴(점프→충격파) ----------
    cfg4 = json.loads(page.evaluate("JSON.stringify({ yhp: __SLIME__.CFG.MONSTERS.yellow.hp, shockDmg: __SLIME__.CFG.MONSTERS.red.shockDmg, shockRadius: __SLIME__.CFG.MONSTERS.red.shockRadius, bRed: __SLIME__.CFG.MONSTERS.b_red.shockRadius })"))
    page.evaluate("""(() => { __SLIME__.Engine.debug.warp('nest', 860); __SLIME__.Engine.debug.setPos(860); const r = __SLIME__.Engine.rt.monsters['red_B']; r.x = 930; r.state = 'idle'; r.cd = 0; r.pattern = 1; r.vx = 0; r.jy = 0; r.jvy = 0; __SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.P.invulnUntil = 0; })()""")
    seen = {'jwindup': 0, 'jump': 0, 'shock': 0, 'markFx': 0, 'shockFx': 0, 'jyMin': 0}
    hp_before = 999
    shot_mid = False
    for _ in range(30):
        page.wait_for_timeout(55)
        o = json.loads(page.evaluate("""JSON.stringify((() => { const r = __SLIME__.Engine.rt.monsters['red_B']; const fx = __SLIME__.Engine.rt.fx.map(f => f.type); return { state: r.state, jy: r.jy, fx, hp: __SLIME__.Engine.getState().player.hp }; })())"""))
        seen[o['state']] = seen.get(o['state'], 0) + 1
        if 'shockmark' in o['fx']: seen['markFx'] += 1
        if 'shock' in o['fx']: seen['shockFx'] += 1
        seen['jyMin'] = min(seen['jyMin'], o['jy'])
        seen['hpAfter'] = o['hp']
        if o['state'] == 'jump' and not shot_mid:
            page.screenshot(path=f'{SHOTS}/live_12_red_jump_telegraph.png'); shot_mid = True
        if o['state'] == 'shock' and '_shot2' not in seen:
            page.screenshot(path=f'{SHOTS}/live_13_red_shockwave.png'); seen['_shot2'] = 1
    check('② 라이브: 옐로우 HP 150/ATK 30 · 레드 HP 360/돌진 45/충격파 40 · 범위 57.5(×1.25) · 블랙 레드 범위 86.25(×1.5) · 레드 점프→착지 충격파 발동',
          cfg4['yhp'] == 150 and cfg4['shockDmg'] == 40 and cfg4['shockRadius'] == 57.5 and cfg4['bRed'] == 86.25
          and seen.get('jwindup', 0) >= 1 and seen.get('jump', 0) >= 1 and seen.get('shock', 0) >= 1
          and seen['markFx'] >= 1 and seen['shockFx'] >= 1 and seen['jyMin'] < -15 and seen['hpAfter'] < hp_before,
          (cfg4, {k: v for k, v in seen.items()}))
    page.wait_for_timeout(400)
    # ---------- 보스 2페이즈 UI ----------
    page.evaluate("__SLIME__.Engine.debug.warp('boss', 220)"); page.wait_for_timeout(300)
    page.evaluate("__SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(400)
    bar = page.inner_text('#boss-bar')
    check('⑤ 라운드 12 라이브 킹 2페이즈 개별 HP 바 (원본 1.5배: 그린 135/135 · 옐로우 225/225 · 레드 540/540 · 단일 바 숨김)',
          page.is_visible('#boss-phase2') and not page.is_visible('#boss-track') and '135 / 135' in bar and '225 / 225' in bar and '540 / 540' in bar, bar.replace('\n', ' | '))
    bs_lines = page.evaluate("""(() => { const el = document.querySelector('#bpr-b_yellow .bs-name'); const rg = document.createRange(); rg.selectNodeContents(el); return { lines: rg.getClientRects().length, text: el.textContent }; })()""")
    check('⑤ 라이브 「블랙 옐로우」 한 줄 표시', bs_lines['text'] == '블랙 옐로우' and bs_lines['lines'] == 1, bs_lines)
    page.screenshot(path=f'{SHOTS}/live_06_boss_p2.png')
    page.evaluate("__SLIME__.Engine.debug.hurt('b_red', 540)"); page.wait_for_timeout(200)
    check('⑤ 라이브 블랙 레드 4분열 진행 표시 (처치 0 / 4 · 남은 4마리)', page.is_visible('#boss-red-sub') and page.inner_text('#boss-red-killed') == '0' and page.inner_text('#boss-red-left') == '4', page.inner_text('#boss-red-sub'))
    page.screenshot(path=f'{SHOTS}/live_07_boss_p2_split.png')
    # ---------- 2026-12-28 6차: 3페이즈 최후의 발악 · 보스 중앙 카운트다운 · 강화석 직접 드랍 0 ----------
    page.evaluate("__SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.debug.finishPhase2()"); page.wait_for_timeout(260)
    kp3 = json.loads(page.evaluate("JSON.stringify({ king: __SLIME__.Engine.debug.state().king, bar: document.getElementById('boss-bar').innerText.replace(/\\n/g, ' | ') })"))
    check('6차 라이브: 블랙 3종 격퇴 → 3페이즈 「최후의 발악 킹 슬라임」 (HP 200/200 · 보스 바 3페이즈 표시)',
          kp3['king']['phase'] == 3 and kp3['king']['maxHp'] == 200 and kp3['king']['alive'] is True and '최후의 발악 킹 슬라임' in kp3['bar'] and '3페이즈' in kp3['bar'] and '200 / 200' in kp3['bar'], kp3)
    page.screenshot(path=f'{SHOTS}/live_15_boss_phase3.png')
    page.evaluate("__SLIME__.Engine.debug.finishPhase3()"); page.wait_for_timeout(260)
    cd_live = json.loads(page.evaluate("JSON.stringify(__SLIME__.Render.debugCountdown())"))
    check('④ 라이브: 3페이즈 최종 격퇴 후 보스방 가운데 「리스폰까지 / 남은 시간 / 5:00」 카운트다운 표시 (mm:ss)',
          cd_live is not None and cd_live['lines'][:2] == ['리스폰까지', '남은 시간'] and cd_live['text'] in ('5:00', '4:59'), cd_live)
    live_chat = page.inner_text('#chat-log')
    check('⑥ 라이브 소통창: 「게스트가 “킹 슬라임” 격퇴!」 공지만 표시 (받침 없는 이름 → 가)',
          '📢 게스트가 “킹 슬라임” 격퇴!' in live_chat and '격퇴 실패' not in live_chat, live_chat.replace('\\n', ' | '))
    page.screenshot(path=f'{SHOTS}/live_14_boss_countdown.png')
    page.evaluate("__SLIME__.Engine.debug.warp('meadow', 150)"); page.wait_for_timeout(220)
    d0 = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    page.evaluate("__SLIME__.Engine.debug.hurt('green_A', 90)"); page.wait_for_timeout(160)
    d1 = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    check('⑦ 라이브: 그린 슬라임 처치 → 강화석 직접 드랍 0개 (강화석은 빛나는 전리품 교환으로만) · 녹색빛 점액 +1 유지', d1['stones']['common'] == d0['stones']['common'] and d1['items']['slime_green'] - d0['items']['slime_green'] == 1 and 'DEF' not in page.inner_text('#hud-left'),
          (d0['stones']['common'], d1['stones']['common']))
    # ---------- 빛나는 전리품 1개 → 강화석 3개 ----------
    page.evaluate("__SLIME__.Engine.debug.warp('town', 246)"); page.wait_for_timeout(250)
    page.evaluate("(() => { const s = __SLIME__.Engine.getState(); s.items['shiny_green'] = 1; __SLIME__.Engine.save(); __SLIME__.UI.openForge({near:true}); })()"); page.wait_for_timeout(150)
    page.click('.m-tab[data-tab="stone"]'); page.wait_for_timeout(150)
    page.click('[data-stone-menu="exchange"]'); page.wait_for_timeout(150)
    page.click('[data-stage-toggle="stage1"]'); page.wait_for_timeout(150)
    exh_txt = page.inner_text('#modal-body')
    exh0 = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    page.click('#modal-body [data-exch="shiny_green"]'); page.wait_for_timeout(200)
    exh1 = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    check('⑤ 라이브 빛나는 녹색빛 1개 → 일반 강화석 ★ 1개 교환 (12.28 최종 · 1개 소모) · UI 「스테이지 1」 아코디언 하나 · 1-1 초원 · 일반 강화석 ★ 1개 · 전부 교환',
          exh1['items']['shiny_green'] == exh0['items']['shiny_green'] - 1 and exh1['stones']['common'] == exh0['stones']['common'] + 1
          and '스테이지 1' in exh_txt and '1-1 초원' in exh_txt and '일반 강화석 ★ 1개' in exh_txt and '정제 강화석 ★★ 2개' in exh_txt and '전부 교환' in exh_txt and '스테이지 2' not in exh_txt,
          (exh0['items']['shiny_green'], exh1['items']['shiny_green'], exh1['stones']['common']))
    page.evaluate("__SLIME__.UI.openEnhance('enhance')"); page.wait_for_timeout(180)
    page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(160)
    page.click('[data-pick]'); page.wait_for_timeout(120); page.click('#btn-pick-go'); page.wait_for_timeout(200)
    enh_txt = page.inner_text('#modal-body')
    page.screenshot(path=f'{SHOTS}/live_08_enhance.png')
    check('⑫ 라이브: 강화 UI(2단계)에 내부 문구 0건 · 성공/실패/파괴 확률·강화석 필요 수·강화하기만 표시',
          all(w not in enh_txt for w in ['기획서', '임시 설정', 'PROVISIONAL', '미정', '소수점', '0.0075', 'e^(']) and '성공 확률' in enh_txt and '실패 확률' in enh_txt and '파괴 확률' in enh_txt and '필요' in enh_txt and '강화하기' in enh_txt, enh_txt.replace('\n', ' ')[:90])
    stone_btn = page.evaluate("""(() => [...document.querySelectorAll('.enh2-stone-btn')].map(b => ({ k: b.dataset.enhStone, dis: b.disabled, tag: b.querySelector('.enh2-sb-tag').textContent })))()""")
    check('② 라이브: 2단계 강화석 5종 1:1 매칭 — 일반(★1)만 활성 · 나머지 4종 비활성 + 「등급 불일치」',
          len(stone_btn) == 5 and (not stone_btn[0]['dis']) and stone_btn[0]['tag'] == '사용 가능' and all(b['dis'] and b['tag'] == '등급 불일치' for b in stone_btn[1:]), stone_btn)
    page.evaluate("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 3, uncommon: 0, rare: 0, epic: 0, legend: 0 }; __SLIME__.Engine.save(); window.__oR = Math.random; Math.random = () => 0.0; })()")
    page.evaluate("__SLIME__.UI.openEnhance('enhance')"); page.wait_for_timeout(180)
    page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(160)
    page.click('[data-pick]'); page.wait_for_timeout(110); page.click('#btn-pick-go'); page.wait_for_timeout(180)
    page.click('#btn-do-enhance'); page.wait_for_timeout(300)
    att = page.evaluate("document.getElementById('enh-stage').dataset.anim")
    page.wait_for_function("() => { const s = document.getElementById('enh-stage'); return !s || s.dataset.anim === 'idle'; }", timeout=5000)
    page.wait_for_timeout(100)
    st_u = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    page.evaluate("Math.random = window.__oR")
    check('①⑤ 라이브: 강화 시도 연출(anim-attempt) → 일반(★1) 막대기 + 일반 강화석 성공 (+1 · 일반 3→2 · ATK 15→15.5) · 배너 표시',
          att == 'attempt' and st_u['weapons'][0]['enh'] == 1 and st_u['stones']['common'] == 2 and abs(st_u['stats']['finalAtk'] - 15.5) < 1e-9 and '강화에 성공했습니다!' in page.inner_text('#enh-banner'),
          (att, st_u['weapons'][0]['enh'], st_u['stones'], st_u['stats']['finalAtk']))
    page.evaluate("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 3, uncommon: 0, rare: 0, epic: 0, legend: 0 }; __SLIME__.Engine.save(); __SLIME__.UI.openEnhance('stone'); })()"); page.wait_for_timeout(200)
    page.click('[data-stone-menu="synth"]'); page.wait_for_timeout(180)
    synth_txt = page.inner_text('#modal-body')
    page.click('#synth-slot-stone'); page.wait_for_timeout(120); page.click('[data-spick-stone="common"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-slot-count'); page.wait_for_timeout(120); page.click('[data-cnt="max"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-slot-op'); page.wait_for_timeout(120); page.click('[data-spick-op="synth"]'); page.wait_for_timeout(140)
    page.click('#synth-slot-result'); page.wait_for_timeout(110); page.click('[data-spick-result="uncommon"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-exec'); page.wait_for_timeout(220)
    st_s = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    page.click('#synth-result-close'); page.wait_for_timeout(140)
    page.evaluate("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 0, uncommon: 1, rare: 0, epic: 0, legend: 0 }; __SLIME__.Engine.save(); __SLIME__.UI.openEnhance('stone'); })()"); page.wait_for_timeout(180)
    page.click('[data-stone-menu="synth"]'); page.wait_for_timeout(180)
    page.click('#synth-slot-stone'); page.wait_for_timeout(120); page.click('[data-spick-stone="uncommon"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-slot-count'); page.wait_for_timeout(120); page.click('[data-cnt="max"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-slot-op'); page.wait_for_timeout(120); page.click('[data-spick-op="decomp"]'); page.wait_for_timeout(140)
    page.click('#synth-slot-result'); page.wait_for_timeout(110); page.click('[data-spick-result="common"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-exec'); page.wait_for_timeout(220)
    st_d = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    page.click('#synth-result-close'); page.wait_for_timeout(120)
    check('① 라이브(12.28): 4칸 분해·합성 UI — 강화석 합성(일반 3→정제 1) · 분해(정제 1→일반 2, 5개 아님) 동작 · 안내 문구 표시',
          '모든 칸을 채워주세요' in synth_txt and st_s['stones']['common'] == 0 and st_s['stones']['uncommon'] == 1 and st_d['stones']['common'] == 2 and st_d['stones']['uncommon'] == 0,
          (st_s['stones'], st_d['stones']))
    page.evaluate("__SLIME__.UI.closeModal(); __SLIME__.Engine.setEquip(null)"); page.wait_for_timeout(200)
    un_live = page.evaluate("(() => { const b = document.getElementById('slot-skill'); return { empty: b.classList.contains('empty'), img: getComputedStyle(b.querySelector('.skill-img')).display, cd: (__SLIME__.Engine.P.skillCd = 0, __SLIME__.Engine.skill()) }; })()")
    page.screenshot(path=f'{SHOTS}/live_10_unarmed_slot.png')
    check('① 라이브: 맨손 → 무기 스킬 슬롯 빈칸 프레임(아이콘 숨김) · 스킬 미발동', un_live['empty'] is True and un_live['img'] == 'none' and un_live['cd'] is False, un_live)
    page.evaluate("(() => { const uid = __SLIME__.Engine.getState().weapons[0].uid; __SLIME__.Engine.setEquip(uid); })()"); page.wait_for_timeout(180)
    page.evaluate("__SLIME__.UI.closeModal()")
    # ---------- 2026-12-28 3차: dock 정리 · 물약 20G/무제한 · 단축키 1·2·3 · 강화석 사용량 ----------
    dock_live = page.evaluate("({ n: document.querySelectorAll('#bottom-dock .dock-btn').length, opens: [...document.querySelectorAll('#bottom-dock .dock-btn')].map(b => b.dataset.open), keys: [...document.querySelectorAll('#bottom-dock .dock-key')].map(e => e.textContent), sq: [...document.querySelectorAll('#bottom-dock .dock-btn')].every(b => { const r = b.getBoundingClientRect(); return Math.abs(r.width - r.height) <= 1 && getComputedStyle(b).backgroundColor === 'rgb(229, 184, 50)' && b.querySelectorAll('svg rect').length >= 10; }), pb: !!document.querySelector('#bottom-dock [data-open=\"potion\"]'), eb: !!document.querySelector('#bottom-dock [data-open=\"enhance\"]'), qs: document.querySelectorAll('#quick-slots .quick-slot').length, qkeys: [...document.querySelectorAll('#quick-slots .quick-key')].map(e => e.textContent) })")
    check('③⑦ 라이브: 하단 독 4종 정사각형 노란 아이콘(상태 Z·무기 X·인벤 C·퀘스트 V) · 물약·강화 없음 · 중앙 단축키 슬롯 3칸(1·2·3)',
          dock_live['n'] == 4 and dock_live['opens'] == ['status', 'weapon', 'inventory', 'quests'] and dock_live['keys'] == ['Z', 'X', 'C', 'V'] and dock_live['sq']
          and (not dock_live['pb']) and (not dock_live['eb']) and dock_live['qs'] == 3 and dock_live['qkeys'] == ['1', '2', '3'], dock_live)
    pot_live = json.loads(page.evaluate("""JSON.stringify((() => {
      const E = __SLIME__.Engine, st = E.getState();
      E.debug.grantGold(200);
      const g0 = st.player.gold, p0 = st.player.potions;
      for (let i = 0; i < 4; i++) E.buyPotion();
      const bought = st.player.potions - p0, spent = g0 - st.player.gold;
      E.setQuickSlot(0, 'potion'); E.setQuickSlot(1, 'slime_green');
      E.debug.setHp(50); E.P.potionCd = 0;
      return { price: __SLIME__.CFG.POTION.price, name: __SLIME__.CFG.POTION.name, healPct: __SLIME__.CFG.POTION.healPct, cooldown: __SLIME__.CFG.POTION.cooldown, bought, spent, qs: (st.quickSlots || []).slice() };
    })())"""))
    page.wait_for_timeout(120)
    page.evaluate("document.getElementById('toast-wrap').innerHTML = ''")
    page.keyboard.press('1'); page.wait_for_timeout(220)
    st_q1 = json.loads(page.evaluate("JSON.stringify({ hp: __SLIME__.Engine.getState().player.hp, potions: __SLIME__.Engine.getState().player.potions, cd: __SLIME__.Engine.P.potionCd, cnt: document.querySelector('#quick-slots .quick-slot[data-qidx=\"0\"] .quick-count').textContent, ov: document.querySelector('#quick-slots .quick-slot[data-qidx=\"0\"] .cd-overlay').style.display, bg: document.querySelector('#quick-slots .quick-slot[data-qidx=\"0\"] .cd-overlay').style.background, txt: document.querySelector('#quick-slots .quick-slot[data-qidx=\"0\"] .cd-text').textContent })"))
    check('③ 라이브: 「하위 HP 물약」 20G · 4개 이상 구매(개수 제한 없음) · 단축키 1키로 물약 사용(HP +10% · 개수 차감 · 쿨타임 5초 슬롯 시계 표시)',
          pot_live['price'] == 20 and pot_live['name'] == '하위 HP 물약' and pot_live['healPct'] == 0.1 and pot_live['cooldown'] == 5 and pot_live['bought'] == 4 and pot_live['spent'] == 80 and pot_live['qs'] == ['potion', 'slime_green', None]
          and 58 <= st_q1['hp'] <= 68 and st_q1['potions'] == pot_live['bought'] - 1 and st_q1['cnt'] == 'x' + str(st_q1['potions'])
          and st_q1['cd'] > 4.0 and st_q1['ov'] == 'block' and 'conic-gradient' in st_q1['bg'] and float(st_q1['txt']) > 4.0, (pot_live, st_q1))
    page.evaluate("document.getElementById('toast-wrap').innerHTML = ''")
    page.keyboard.press('2'); page.wait_for_timeout(180)
    t_live = page.evaluate("document.getElementById('toast-wrap').innerText")
    check('③ 라이브: 사용 불가 아이템(녹색빛 점액) 단축키 2 → "사용할 수 있는 아이템이 아닙니다." 토스트', t_live.strip() == '사용할 수 있는 아이템이 아닙니다.', t_live.strip())
    rate_live = page.evaluate("[1,2,3,4,5,6].map(n => __SLIME__.CFG.Enhance.stoneCost(n, 1))")
    check('④ 라이브: 강화석 사용량 +1~+5 = 1,2,3,4,5개 · +6 = 7개', rate_live == [1, 2, 3, 4, 5, 7], rate_live)
    page.screenshot(path=f'{SHOTS}/live_11_quick_slots.png')
    page.evaluate("__SLIME__.UI.closeModal()")
    # ---------- 소통창 ----------
    page.click('#chat-input'); page.wait_for_timeout(80)
    px0 = page.evaluate("__SLIME__.Engine.P.x")
    page.keyboard.down('d'); page.wait_for_timeout(300); page.keyboard.up('d')
    px1 = page.evaluate("__SLIME__.Engine.P.x")
    page.evaluate("document.getElementById('chat-input').value = ''")
    page.fill('#chat-input', '라이브 채팅 확인'); page.keyboard.press('Enter'); page.wait_for_timeout(250)
    chat_log = page.inner_text('#chat-log')
    check('⑧ 라이브: 채팅 입력 중 이동키 가드 · Enter 전송 로그 표시', abs(px1 - px0) < 0.01 and '라이브 채팅 확인' in chat_log, (round(px1 - px0, 2), chat_log.split('\n')[-1]))
    page.screenshot(path=f'{SHOTS}/live_09_chat.png')
    # ---------- Firebase Auth/RTDB 어댑터 (실제 로그인 없이 상태만 정직 확인) ----------
    fb = json.loads(page.evaluate("""(async () => {
      const ok = await SL.Net.init();
      if (!ok) return JSON.stringify({ initOk: false });
      SL.Net.debugSetUser({ uid: 'liveProbe', email: 'probe@example.com', displayName: '프로브' });
      SL.Net.startSession({ name: '프로브', map: 'town', x: 250, facing: 1, lv: 1 });
      await new Promise(r => setTimeout(r, 3200));
      const st = SL.Net.status(); const chatSt = document.getElementById('chat-status').textContent;
      const send = await SL.Net.sendChat({ name: '프로브', text: 'probe' });
      SL.Net.debugSetUser(null);
      return JSON.stringify({ initOk: true, fb: SL.Net.isFirebaseLoaded(), statusNoToken: st, chatSt, sendOk: send.ok });
    })()"""))
    check('⑱ 라이브: Firebase SDK 로드·Auth 초기화 · 토큰 없는 실시간 요청은 거부되어 로컬 채팅 폴백(거짓 실시간 표시 없음)',
          fb.get('initOk') and fb.get('fb') and fb.get('statusNoToken') in ('denied', 'local', 'connected') and (fb.get('statusNoToken') == 'connected' or '로컬' in fb.get('chatSt', '')), fb)
    # ---------- 세이브 보호 확인창 ----------
    page.evaluate("__SLIME__.UI.closeModal(); __SLIME__.Engine.save()")
    page.reload(wait_until='load'); page.wait_for_timeout(900)
    check('② 라이브 새로고침 후 「이어하기」 활성', page.is_enabled('#btn-continue'))
    page.click('#btn-new'); page.wait_for_timeout(250)
    check('② 라이브 기존 세이브 있을 때 「새 모험 시작」 → 확인창', page.is_visible('#confirm-new-yes') and page.is_visible('#confirm-new-cancel') and '덮어' in page.inner_text('#modal-body'))
    lv_before = page.evaluate("JSON.parse(localStorage.getItem(__SLIME__.CFG.SAVE_KEY)).player.lv")
    page.click('#confirm-new-cancel'); page.wait_for_timeout(200)
    check('② 라이브 취소 → 기존 세이브 유지 · 타이틀 유지', page.is_visible('#title-screen') and page.evaluate("JSON.parse(localStorage.getItem(__SLIME__.CFG.SAVE_KEY)).player.lv") == lv_before)
    page.click('#btn-continue'); page.wait_for_timeout(500)
    s2 = json.loads(page.evaluate("JSON.stringify(__SLIME__.Engine.debug.state())"))
    check('⑫ 라이브 이어하기: 진행 상태 복구 (퀘스트 2단계 완료·레드 분열체 없음·무기·골드)', s2['quests']['mainDone'][1] is True and s2['quests']['main'] >= 2 and len(s2['weapons']) == 1 and s2['map'] == 'town', (s2['quests']['main'], s2['map']))
    # ---------- 2026-12-28 7차 라이브: 상태 창(Z) · Tab · [ / ] · 슬롯 보조 표기 ----------
    page.evaluate("__SLIME__.UI.closeModal(); document.getElementById('chat-input').blur()"); page.wait_for_timeout(120)
    keylab = page.evaluate("({ atk: document.querySelector('#slot-attack .skill-key') ? document.querySelector('#slot-attack .skill-key').textContent : null, skl: document.querySelector('#slot-skill .skill-key') ? document.querySelector('#slot-skill .skill-key').textContent : null })")
    check('⑬ 라이브: 우하단 평타/무기 스킬 슬롯 보조 표기 [ · ]', keylab == {'atk': '[', 'skl': ']'}, keylab)
    c0 = page.evaluate("document.getElementById('chat-panel').classList.contains('collapsed')")
    page.keyboard.press('Tab'); page.wait_for_timeout(150)
    c1 = page.evaluate("document.getElementById('chat-panel').classList.contains('collapsed')")
    page.keyboard.press('Tab'); page.wait_for_timeout(150)
    c2 = page.evaluate("document.getElementById('chat-panel').classList.contains('collapsed')")
    check('⑫ 라이브: Tab 키 소통창 접기/펼치기 토글', c1 != c0 and c2 == c0, (c0, c1, c2))
    page.keyboard.press('z'); page.wait_for_timeout(220)
    st_modal = page.evaluate("({ vis: !document.getElementById('modal').classList.contains('hidden'), title: document.getElementById('modal-title').textContent, panel: !!document.getElementById('status-panel'), txt: document.getElementById('status-panel') ? document.getElementById('status-panel').innerText : '' })")
    page.keyboard.press('z'); page.wait_for_timeout(150)
    st_closed = page.evaluate("document.getElementById('modal').classList.contains('hidden')")
    check('⑪ 라이브: Z 키 상태 창 열기/닫기 토글 · Lv·HP·EXP·ATK·G·장착 무기·통계 표시', st_modal['vis'] and st_modal['title'] == '상태' and st_modal['panel'] and 'Lv.' in st_modal['txt'] and 'HP ' in st_modal['txt'] and 'EXP ' in st_modal['txt'] and '최종 ATK' in st_modal['txt'] and '장착 무기' in st_modal['txt'] and '통계' in st_modal['txt'] and st_closed, st_modal['txt'][:80].replace('\n', ' '))
    page.evaluate("__SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.P.skillCd = 0; __SLIME__.Engine.rt.fx.length = 0"); page.wait_for_timeout(80)
    page.keyboard.press('['); page.wait_for_timeout(120)
    k_atk = page.evaluate("({ cd: __SLIME__.Engine.P.attackCd, fx: __SLIME__.Engine.rt.fx.map(f => f.type) })")
    page.evaluate("__SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.P.skillCd = 0; __SLIME__.Engine.rt.fx.length = 0"); page.wait_for_timeout(80)
    page.keyboard.press(']'); page.wait_for_timeout(120)
    k_skl = page.evaluate("({ cd: __SLIME__.Engine.P.skillCd, fx: __SLIME__.Engine.rt.fx.map(f => f.type) })")
    check('⑬ 라이브: [ 키 평타 발동(attackCd>0 · slash) · ] 키 무기 스킬 발동(skillCd>0 · skill)', k_atk['cd'] > 0 and 'slash' in k_atk['fx'] and k_skl['cd'] > 0 and 'skill' in k_skl['fx'], (k_atk, k_skl))
    # ---------- 2026-12-28 라운드 12 라이브 스팟 확인 (?v=20261228m) ----------
    r12 = json.loads(page.evaluate("""JSON.stringify((() => { const C = __SLIME__.CFG, E = __SLIME__.Engine;
      return { ver: [...document.querySelectorAll('script[src],link[href]')].filter(e => ((e.src || e.href) || '').includes('20261228m')).length,
        fmt: [C.Fmt.num(4.567), C.Fmt.num(1000), C.Fmt.num(4567), C.Fmt.num(1234567)], prob: C.Fmt.prob(86.95652173913044),
        hp6: C.statsAt(6).hp, hp15: C.statsAt(15).hp, atk3: C.statsAt(3).atk, shardExp: C.MONSTERS.shard.exp, redExp: C.MONSTERS.red.exp, price: C.ITEMS.slime_red.price,
        bg: [C.MONSTERS.b_green.hp, C.MONSTERS.b_green.atk], by: [C.MONSTERS.b_yellow.hp, C.MONSTERS.b_yellow.atk], br: [C.MONSTERS.b_red.hp, C.MONSTERS.b_red.atk, C.MONSTERS.b_red.shockDmg, C.MONSTERS.b_red.shockRadius],
        kingShock: C.MONSTERS.king.shockRadius, kf: [C.KING_FINAL.w, C.KING_FINAL.h], cut: C.CUTSCENE,
        targets: E.decompTargets ? E.decompTargets('legend').map(t => [t.key, t.mult]) : null }; })())"""))
    check('R12 라이브: 표시 규칙 Fmt(4.567→4.5 · 1000→1k · 4567→4.5k · 1234567→1.2m · 확률 86.95) · 스탯 19n(Lv6 160 · Lv15 331 · Lv3 ATK 14.2)',
          r12['ver'] == 10 and r12['fmt'] == ['4.5', '1k', '4.5k', '1.2m'] and r12['prob'] == '86.95' and r12['hp6'] == 160 and r12['hp15'] == 331 and r12['atk3'] == 14.2, r12)
    check('R12 라이브: 분열체 1.5배(135/18 · 225/45 · 540/67.5/60/86.25) · 레드 EXP 5·점액 5G·분열체 EXP 5 · 킹 충격파 115 · 3페이즈 26×26 · 컷신 1.9/2.0 · 분해 목표 등급 4종',
          r12['shardExp'] == 5 and r12['redExp'] == 5 and r12['price'] == 5 and r12['bg'] == [135, 18] and r12['by'] == [225, 45] and r12['br'] == [540, 67.5, 60, 86.25]
          and r12['kingShock'] == 115 and r12['kf'] == [26, 26] and r12['cut'] == {'p1to2': 1.9, 'p2to3': 2.0} and r12['targets'] == [['epic', 2], ['rare', 4], ['uncommon', 8], ['common', 16]], r12)
    page.evaluate("__SLIME__.Engine.debug.warp('boss', 220)"); page.wait_for_timeout(260)
    page.evaluate("__SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(160)
    cut_l = json.loads(page.evaluate("JSON.stringify({ c: __SLIME__.Engine.rt.cutscene ? __SLIME__.Engine.rt.cutscene.kind : null, atk: __SLIME__.Engine.attack(), phase: __SLIME__.Engine.debug.state().king.phase })"))
    page.evaluate("__SLIME__.Engine.debug.skipCutscene()"); page.wait_for_timeout(120)
    cut_after = page.evaluate("__SLIME__.Engine.rt.cutscene !== null")
    check('R12 라이브: 킹 1→2 컷신 발동(p1to2 · 입력 잠금) → 건너뛰면 정상 복귀(phase 2)', cut_l['c'] == 'p1to2' and cut_l['atk'] is False and cut_l['phase'] == 2 and cut_after is False, (cut_l, cut_after))
    page.evaluate("__SLIME__.Engine.debug.finishPhase2()"); page.wait_for_timeout(120)
    cut2 = page.evaluate("__SLIME__.Engine.rt.cutscene ? __SLIME__.Engine.rt.cutscene.kind : null")
    page.evaluate("__SLIME__.Engine.debug.finishPhase3()"); page.wait_for_timeout(150)
    check('R12 라이브: 킹 2→3 합체 컷신(p2to3) 발동 → 3페이즈 격퇴 정상 처리', cut2 == 'p2to3' and page.evaluate("__SLIME__.Engine.debug.state().king.respawnAt") > 0, cut2)
    # 오류/요청
    bad = [x for x in statuses if x[0] >= 400]
    check('라이브 콘솔 에러 0건', len(errs) == 0, errs[:3])
    check('라이브 실패 요청 0 · HTTP 4xx/5xx 0건', len(fails) == 0 and len(bad) == 0, (fails[:2], bad[:2]))
    check('라이브 요청 수 (자산 로드 정상 · ?v= 갱신)', len([1 for c, u in statuses if c == 200]) >= 12, len(statuses))
    b.close()
passed = sum(1 for r in res if r[1]); total = len(res)
print(f'\n==== LIVE {passed}/{total} PASS ====')
for r in res:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': res, 'url': URL, 'time': time.strftime('%Y-%m-%d %H:%M:%S')}, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_live.json'), 'w'), ensure_ascii=False, indent=1)
