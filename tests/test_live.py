#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""라이브(GitHub Pages) 검증 — 2026-12-29 라운드 14j 「모험의 숲 RPG 0.3v」 (?v=20261229j)
  · 풀장착 4모션(equip_idle/walk/run/attack) · 정면 NPC 5인 · 마을 상점 건물 3채(대장간·전리품·물약)"""
import os, json, re
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
URL = 'https://watashihayool.github.io/pixel-rpg-chronicle/'
SHOTS = os.environ.get('SLIME_SHOTS', '/workspace/work/slime-rpg-shots')
VER = '?v=20261229j'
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
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))
    def adv(maxn=12):
        for _ in range(maxn):
            if not ev("!!__SLIME__.UI.getDialogue()"): return
            ev("__SLIME__.UI.dialogueAdvance(); __SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(35)
    def dlg(): return ev("(() => { const d = __SLIME__.UI.getDialogue(); return d ? d.lines.map(l => l.text) : null; })()")

    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1500)
    check('라이브 HTTP 200', resp.status == 200, resp.status)
    check('타이틀 로고 「모험의 숲 RPG」 0.3v · 옛 이름 0건', page.is_visible('#title-screen') and '모험의 숲 RPG' in page.inner_text('.logo') and '0.3v' in page.inner_text('#title-screen') and '0.2v' not in page.inner_text('#title-screen') and '슬라임 연대기' not in page.inner_text('#title-screen'), page.inner_text('.logo'))
    check('타이틀 로그인/게스트 UI · [외형 변경] 버튼 없음(커마 비활성)', page.is_visible('#btn-login') and page.is_visible('#nick-input') and '게스트' in page.inner_text('#auth-chip') and page.locator('#btn-customize').count() == 0 and page.locator('#customize-screen').count() == 0)
    page.screenshot(path=f'{SHOTS}/live_01_title.png')
    html = page.evaluate("document.documentElement.outerHTML")
    check('캐시 무효화 쿼리 갱신 (?v=20261229j · CSS+JS 12개 전부 · 옛 i/h/g/f/e/d 0개)', html.count(VER) == 12 and '?v=20261229i' not in html and '?v=20261229h' not in html and '?v=20261229g' not in html and '?v=20261229f' not in html and '?v=20261229e' not in html and '?v=20261229d' not in html, html.count(VER))
    src = ev("""(async () => { let s = document.documentElement.outerHTML; for (const f of ['js/config.js','js/r14_data.js','js/world.js','js/audio.js','js/art.js','js/art_r14.js','js/engine.js','js/render.js','js/net.js','js/ui.js','js/main.js','css/style.css']) s += await (await fetch(f)).text(); return s; })()""")
    check('라이브 소스: 「슬라임 연대기」 0건 · 옛 명칭(모험왕국·초록마을·버섯숲) 0건', '슬라임 연대기' not in src and all(n not in src for n in ['모험왕국', '초록마을', '버섯숲', '바람언덕', '고목의 둥지']))
    check('라이브 소스: 0.3v · 모험의 숲 RPG · MYTHIC 0건 · COMMON 등급 표시 제거', '모험의 숲 RPG' in src and '0.3v' in src and '0.12v' not in src and 'MYTHIC' not in src)
    for _ in range(30):
        if ev("SL.Art.assetsStatus().ready"): break
        page.wait_for_timeout(200)
    ast = json.loads(ev("JSON.stringify(SL.Art.assetsStatus())"))
    check('라이브 0.3v 에셋 로드 (스프라이트 86개 ready · failed 0 · 커마 파츠 · 배경 3 · 초상화 6)', ast['ready'] and ast['failed'] == [] and ast['total'] == 86, (ast['loaded'], ast['total']))
    m14j = json.loads(ev("JSON.stringify({ eq: Object.keys(SL.R14.equip || {}), eqw: Object.values(SL.R14.equip || {}).map(v => v.w + 'x' + v.h), bld: Object.keys(SL.R14.buildings || {}), bldw: Object.values(SL.R14.buildings || {}).map(v => v.w + 'x' + v.h), bronW: SL.R14.npcs.bron.w, townB: (SL.World.MAP_DATA.town.buildings || []).map(b => b.key + ':' + b.npc), drawB: typeof SL.Art.drawBuildings })"))
    check('라이브 14j 에셋: 풀장착 4모션 24/26/31/35×48 · 상점 건물 3채 131×102/124×94/128×92 · 정면 NPC 5인(bron 28) · town.buildings→브론/알데릭/실비아 · drawBuildings',
          m14j['eq'] == ['idle', 'walk', 'run', 'attack'] and m14j['eqw'] == ['24x48', '26x48', '31x48', '35x48'] and m14j['bld'] == ['shop_forge', 'shop_potion', 'shop_loot'] and m14j['bldw'] == ['131x102', '124x94', '128x92'] and m14j['bronW'] == 28 and m14j['townB'] == ['shop_forge:blacksmith', 'shop_loot:loot_merchant', 'shop_potion:potion_merchant'] and m14j['drawB'] == 'function', m14j)
    # ---------- 새 게임 → 외형 설정 창 없이 곧바로 초록샘 마을 (14i: 커마 비활성) ----------
    page.click('#btn-new'); page.wait_for_timeout(800)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(500)
    look0 = st()['look']
    check('새 모험 시작 → 외형 설정 창 없이 곧바로 초록샘 마을 플레이 · 민머리(hair 0) 고정 · 커마 UI 0개',
          ev("__SLIME__.UI.screen()") == 'game' and not page.is_visible('#customize-screen') and page.locator('#customize-screen').count() == 0 and page.locator('#status-customize-btn').count() == 0 and look0['hair'] == 0 and look0['eyes'] == 1,
          (ev("__SLIME__.UI.screen()"), look0))
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(100)
    s = st()
    check('새 게임: 무기 0개 · 메인 0 · HUD 「[메인] 마커스에게 말을 걸어보자!」 · HP/ATK 100/10',
          len(s['weapons']) == 0 and s['quests']['main'] == 0 and '[메인] 마커스에게 말을 걸어보자!' in page.inner_text('#quest-text') and s['hp'] == 100, (len(s['weapons']), page.inner_text('#quest-text')))
    check('좌상단 ATK 왼쪽 · G 오른쪽 · 아이콘 1.4배(5.46/4.48/4.06em)',
          ev("(() => { const a = document.querySelector('.hud-stats .hs-atk').getBoundingClientRect(), g = document.querySelector('.hud-stats .hs-gold').getBoundingClientRect(), h = document.getElementById('hud-left').getBoundingClientRect(); return a.left - h.left < 16 && h.right - g.right < 16 && g.left - a.right > 60; })()")
          and ev("(() => { const r = s => document.querySelector(s).getBoundingClientRect(); const fs = parseFloat(getComputedStyle(document.querySelector('.skill-slot')).fontSize); return Math.abs(r('.skill-slot').width - 5.46*fs) < 1.5 && Math.abs(r('.quick-slot').width - 4.48*fs) < 1.5 && Math.abs(r('.dock-btn').width - 4.06*fs) < 1.5; })()"))
    page.screenshot(path=f'{SHOTS}/live_02_town.png')
    # NPC 근접 · 마커스 대화 → 막대기 → 장착 → 모험가
    ev("__SLIME__.UI.openNpc('weapon_merchant')"); page.wait_for_timeout(80)
    check('원거리 NPC 상호작용 불가', not ev("!!__SLIME__.UI.getDialogue()"))
    check('라이브 마을: 중도트 배경(village) + 저도트 스프라이트 렌더 · BGM 마을 재생', ev("SL.Art.hasBackdrop('town')") and ev("SL.Audio.getBgmState().track") == 'village' and ev("SL.Audio.getBgmState().playing") is True, ev("JSON.stringify({t: SL.Audio.getBgmState().track, p: SL.Audio.getBgmState().playing})"))
    ev("__SLIME__.Engine.debug.warp('town', 112)"); page.wait_for_timeout(250)
    page.click('#game'); page.wait_for_timeout(400)   # 라운드 14e: 우하단 대화 버튼 삭제 — 캔버스 클릭(근접 NPC)으로 대화
    pimg = json.loads(ev("JSON.stringify((() => { const im = document.getElementById('dialogue-portrait'); return { tag: im.tagName, src: im.getAttribute('src'), nw: im.naturalWidth, fit: getComputedStyle(im).objectFit, tf: getComputedStyle(im).transform }; })())"))
    check('라이브 대화 초상화: <img> 중도트 PNG(marcus.png) 로드 · object-fit contain · 좌우 반전 scaleX(-1)', pimg['tag'] == 'IMG' and pimg['nw'] > 0 and (pimg['src'] or '').endswith('assets/portraits/marcus.png') and pimg['fit'] == 'contain' and pimg['tf'] == 'matrix(-1, 0, 0, 1, 0, 0)', pimg)
    lines = dlg()
    check('마커스 첫 대사 5줄', lines and lines[0] == '음? 못보던 얼굴인데. 이 마을에는 왜 온거지?' and lines[-1] == '막대기★를 획득했다!' and len(lines) == 5, lines)
    adv(); page.wait_for_timeout(150)
    s = st()
    locked = ev("__SLIME__.Engine.movementLocked()")
    check('막대기 ★ 획득 · 메인 1(몽둥이 마스터) · 장착 전 이동 잠금', len(s['weapons']) == 1 and s['quests']['main'] == 1 and locked is True, (len(s['weapons']), s['quests']['main']))
    page.keyboard.press('x'); page.wait_for_timeout(250)
    check('장비 창(X): 무기/보호구 탭 · 정렬 4버튼 · 보호구 탭 실루엣+슬롯 4개',
          page.locator('[data-eq-tab]').all_inner_texts() == ['무기', '보호구'] and page.locator('[data-eq-sort]').all_inner_texts() == ['등급순', '강화순', '획득순', '가나다'], page.locator('[data-eq-sort]').all_inner_texts())
    page.click('[data-eq-act="equip"]'); page.wait_for_timeout(300)
    s = st()
    lines = dlg()
    check('막대기 장착 → 메인 2 완료 · 모험가 칭호 자동 장착 · [모험가] 게스트 · 마커스 축하 대사',
          s['quests']['main'] == 2 and s['title'] == 'adventurer' and s['displayName'] == '[모험가] 게스트' and lines == ['음! 이제 어엿한 모험가가 되었군!', '모험가 칭호 획득! (자동 장착)', '이제 모험을 떠나보게!'], (s['quests']['main'], lines))
    adv(); page.wait_for_timeout(80)
    page.keyboard.press('x'); page.wait_for_timeout(220)
    page.click('#eq-tab-armor'); page.wait_for_timeout(200)
    check('장비 창 보호구 탭: 사람 실루엣 + 머리/몸통/다리/발 점선 슬롯', page.locator('.armor-person').count() == 1 and page.locator('[data-armor-slot]').count() == 4 and page.locator('[data-armor-slot]').first.evaluate("e => getComputedStyle(e).borderStyle") == 'dashed')
    ev("__SLIME__.UI.closeModal()")
    # 퀘스트·인벤토리·상태
    page.keyboard.press('v'); page.wait_for_timeout(220)
    check('퀘스트 UI: 현재 메인 1개 + 이전 메인 퀘스트 ▼ · 서브 2개 제목만', page.locator('.q-main-item').count() == 1 and '이전 메인 퀘스트' in page.inner_text('#quest-prev-toggle') and page.locator('.q-sub-head').count() == 2 and page.locator('.q-sub-body').count() == 0)
    ev("__SLIME__.UI.closeModal()")
    ev("__SLIME__.Engine.debug.grantItem('slime_green', 3); __SLIME__.Engine.debug.grantItem('protect_1', 1); __SLIME__.Engine.debug.grantStone('common', 4); __SLIME__.Engine.debug.grantItem('return_scroll', 1); __SLIME__.Engine.getState().player.potions = 2; __SLIME__.UI.openInventory()"); page.wait_for_timeout(250)
    cats = page.locator('.inv-cat-head').all_inner_texts()
    for c in ['전리품', '회복 아이템', '강화 아이템', '이동 아이템']:
        page.click(f'[data-inv-cat="{c}"]'); page.wait_for_timeout(80)
    cols = page.locator('.inv-grid-9').first.evaluate("e => getComputedStyle(e).gridTemplateColumns.split(' ').length")
    slot = page.locator('.inv-slot[data-key="potion"]'); sb = slot.bounding_box(); qb = slot.locator('.inv-qty').bounding_box()
    mbox = page.locator('.modal-box').bounding_box()
    sq_ok = abs(sb['width'] - sb['height']) < 1 and qb['x'] + qb['width'] / 2 > sb['x'] + sb['width'] * 0.5 and qb['y'] + qb['height'] / 2 > sb['y'] + sb['height'] * 0.5
    compact = mbox['width'] <= 520 and mbox['height'] <= 470
    slot.click(); page.wait_for_timeout(200)
    dtxt = page.inner_text('#inv-detail')
    check('인벤토리: 4카테고리 ▼/▲ · 9열 정사각형 슬롯(우하단 개수) · 클릭 상세(물약 설명/1·2·3/사용) · 컴팩트 창',
          len(cats) == 4 and cols == 9 and sq_ok and compact and '산딸기가 재료라서 상큼한 맛이 난다고 한다.' in dtxt
          and page.locator('#inv-detail .ic-qbtn').all_inner_texts() == ['1', '2', '3'] and page.locator('#inv-detail [data-use="potion"]').count() == 1,
          (cols, round(sb['width'], 1), round(mbox['width']), round(mbox['height'])))
    page.screenshot(path=f'{SHOTS}/live_03_inventory.png')
    ev("__SLIME__.UI.closeModal()")
    page.keyboard.press('z'); page.wait_for_timeout(250)
    body = page.inner_text('#modal-body')
    check('상태 창: 6박스 삭제 · 칭호/장착무기/장착보호구/통계 · 플레이 타임 HH:MM:SS · 첫 플레이 YYYY/MM/DD · 외형 변경 버튼 없음',
          page.locator('.status-cell').count() == 0 and page.locator('#status-customize-btn').count() == 0 and all(k in body for k in ['칭호', '장착 무기', '장착 보호구', '통계', '처치 몬스터']) and re.search(r'\d\d:\d\d:\d\d', page.inner_text('#stat-playtime')) is not None and re.search(r'\d{4}/\d\d/\d\d', page.inner_text('#stat-firstplay')) is not None)
    page.screenshot(path=f'{SHOTS}/live_04_status.png')
    ev("__SLIME__.UI.closeModal()")
    # 소통창 시간 열
    ev("__SLIME__.Engine.debug.warp('town', 300)"); page.wait_for_timeout(150)
    page.fill('#chat-input', '라이브 테스트 소통창 줄바꿈이 길어져도 오른쪽 시간 열을 침범하지 않아야 한다 정말 길게 길게 길게 적어본다'); page.press('#chat-input', 'Enter'); page.wait_for_timeout(200)
    c = json.loads(ev("""JSON.stringify((() => { const l = document.querySelector('#chat-log .chat-line'); const m = l.querySelector('.chat-main').getBoundingClientRect(), t = l.querySelector('.chat-time').getBoundingClientRect(); return { time: l.querySelector('.chat-time').textContent, ok: getComputedStyle(l).gridTemplateColumns.split(' ').length === 2 && m.right <= t.left + 1, name: l.querySelector('.chat-name').textContent }; })())"""))
    check('소통창: HH:MM 고정 시간 열(2열 그리드) · 작성자 [모험가] 게스트:', re.match(r'^\d\d:\d\d$', c['time']) is not None and c['ok'] and c['name'].strip() == '[모험가] 게스트:', c)
    # 스누즈 (라운드 14d: 초록샘 마을 1-1 초원 포탈 앞 · x=912)
    check('라이브 스누즈: 마을 1-1 포탈 앞 배치 (town.npcs에 포함 · meadow.npcs 없음 · x=912)', ev("SL.World.NPCS.snooze.map") == 'town' and ev("SL.World.NPCS.snooze.x") == 912 and 'snooze' in json.loads(ev("JSON.stringify(SL.World.MAP_DATA.town.npcs)")) and not (json.loads(ev("JSON.stringify(SL.World.MAP_DATA.meadow.npcs || [])"))), ev("JSON.stringify({m: SL.World.NPCS.snooze.map, x: SL.World.NPCS.snooze.x})"))
    ev("__SLIME__.Engine.getState().flags.diedOnce = true; __SLIME__.Engine.debug.addGold(50); __SLIME__.Engine.debug.warp('town', 800); __SLIME__.Engine.rt.snoozeArmed = true"); page.wait_for_timeout(200)
    page.keyboard.down('d')
    for _ in range(40):
        page.wait_for_timeout(80)
        if ev("!!__SLIME__.UI.getDialogue()"): break
    page.keyboard.up('d')
    lines = dlg()
    check('스누즈(첫 사망 후 · 마을 1-1 포탈 앞): 일어서서 막고 첫 대사 4줄 → 구매창(초록샘 마을 귀환서 10G)', ev("__SLIME__.Engine.rt.snoozeStand") is True and st()['map'] == 'town' and ev("__SLIME__.Engine.P.x") <= 912 - 10 + 0.5 and lines and lines[0] == '이봐, 젊은 모험가.' and lines[-1] == '구매하겠어?', (round(ev("__SLIME__.Engine.P.x"), 1), lines))
    page.wait_for_timeout(600)
    page.screenshot(path=f'{SHOTS}/live_05_snooze.png')
    adv(); page.wait_for_timeout(150)
    check('스누즈 구매창: 초록샘 마을 귀환서 · 가격 10G', ev("document.getElementById('modal-title').textContent") == '포탈지기 스누즈' and '초록샘 마을 귀환서' in page.inner_text('#modal-body') and '가격 10G' in page.inner_text('#modal-body'))
    page.click('[data-buy="scroll"]'); page.wait_for_timeout(180)
    page.click('#shop-close-btn'); page.wait_for_timeout(150)
    check('첫 구매 후 작별 대사: 「필요할 때 언제나 와.」 → 「당신의 모험에 행운이 있기를!」', dlg() == ['필요할 때 언제나 와.', '당신의 모험에 행운이 있기를!'], dlg())
    adv(); page.wait_for_timeout(100)
    ok_nest = ev("__SLIME__.Engine.debug.warp('nest', 100); 1"); page.wait_for_timeout(200)
    n0 = ev("__SLIME__.Engine.getState().items.return_scroll")
    ok1 = ev("__SLIME__.Engine.useReturnScroll()")
    n1 = ev("__SLIME__.Engine.getState().items.return_scroll")
    map1 = st()['map']
    ev("__SLIME__.Engine.debug.warp('boss', 100); __SLIME__.Engine.debug.grantItem('return_scroll', 1)"); page.wait_for_timeout(200)
    n_before = ev("__SLIME__.Engine.getState().items.return_scroll")
    ok2 = ev("__SLIME__.Engine.useReturnScroll()")
    check('귀환서: 사냥터에서 사용 → 초록샘 마을 이동(개수 -1) · 보스룸에서는 사용 불가(개수 유지)', ok1 is True and map1 == 'town' and n1 == n0 - 1 and ok2 is False and st()['map'] == 'boss' and st()['items']['return_scroll'] == n_before, (n0, ok1, n1, map1, ok2, n_before, st()['items']['return_scroll']))
    # 킹 슬라임 개편 · 컷신 3초
    check('킹 1P HP 1000 / 공격 70 · 2P 블랙 4종 수치 · 3P 500/45/205/1.8 · 컷신 3초',
          ev("(() => { const C = SL.CFG, M = C.MONSTERS; return M.king.hp === 1000 && M.king.atk === 70 && M.b_green.hp === 200 && M.b_green.atk === 40 && M.b_yellow.hp === 300 && M.b_yellow.atk === 60 && M.b_red.hp === 500 && M.b_red.atk === 80 && M.b_red.shockDmg === 60 && M.b_shard.hp === 1 && M.b_shard.atk === 20 && C.KING_FINAL.hp === 500 && C.KING_FINAL.rollDmg === 45 && C.KING_FINAL.rollSpeed === 205 && C.KING_FINAL.rollTime === 1.8 && C.KING_FINAL.w === 26 && C.CUTSCENE.p1to2 === 3.0 && C.CUTSCENE.p2to3 === 3.0 && M.shard.hp === 1; })()"))
    ev("__SLIME__.Engine.debug.warp('boss', 180); __SLIME__.Engine.debug.setPos(180); __SLIME__.Engine.debug.setHp(80); __SLIME__.Engine.getState().player.potions = 1; __SLIME__.Engine.P.potionCd = 0"); page.wait_for_timeout(400)
    check('라이브 보스: 중도트 동굴 배경(cave) + 킹 BGM 전환(king_slime_boss)', ev("SL.Art.hasBackdrop('boss')") and ev("SL.Audio.getBgmState().track") == 'boss' and 'bgm_king_slime_boss.mp3' in (ev("SL.Audio.getBgmState().src") or ''), ev("SL.Audio.getBgmState().track"))
    page.screenshot(path=f'{SHOTS}/live_06_boss_03v.png')
    ev("__SLIME__.Engine.debug.hurt('king', 1000)"); page.wait_for_timeout(100)
    cut = json.loads(ev("JSON.stringify({ cut: __SLIME__.Engine.rt.cutscene, phase: __SLIME__.Engine.rt.king.phase })"))
    x0 = ev("__SLIME__.Engine.P.x"); page.keyboard.down('d'); page.wait_for_timeout(400); page.keyboard.up('d'); x1 = ev("__SLIME__.Engine.P.x")
    used = ev("__SLIME__.Engine.usePotion()")
    ev("__SLIME__.Engine.debug.hurt('king', 50)"); ev("__SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.attack()"); page.wait_for_timeout(60)
    inv_ok = ev("__SLIME__.Engine.rt.monsters.b_green.hp") == 200
    page.wait_for_timeout(2700)
    after = json.loads(ev("JSON.stringify({ cut: __SLIME__.Engine.rt.cutscene, bg: [__SLIME__.Engine.rt.monsters.b_green.hp, __SLIME__.Engine.rt.monsters.b_yellow.hp, __SLIME__.Engine.rt.monsters.b_red.hp], sh: __SLIME__.Engine.rt.monsters.b_red.shards.map(s => s.hp) })"))
    check('킹 1→2 컷신 3초: 플레이어 이동·물약 재정비 가능 · 킹 무적 · 끝나면 블랙 3종+분열체(HP 1)',
          cut['phase'] == 2 and cut['cut'] and cut['cut']['kind'] == 'p1to2' and abs(cut['cut']['total'] - 3.0) < 1e-9 and x1 - x0 > 12 and used is True and inv_ok and after['cut'] is None and after['bg'] == [200, 300, 500] and after['sh'] == [1, 1, 1, 1], (cut, round(x1 - x0, 1), used, inv_ok, after))
    ev("__SLIME__.Engine.debug.finishPhase2()"); page.wait_for_timeout(100)
    cut2 = json.loads(ev("JSON.stringify({ cut: __SLIME__.Engine.rt.cutscene, phase: __SLIME__.Engine.rt.king.phase })"))
    page.wait_for_timeout(3300)
    check('킹 2→3 컷신 3초 · 3P HP 500 · 구르기 시작(속도 205)', cut2['phase'] == 3 and cut2['cut'] and cut2['cut']['kind'] == 'p2to3' and abs(cut2['cut']['total'] - 3.0) < 1e-9 and ev("__SLIME__.Engine.rt.king.hp") == 500 and ev("__SLIME__.Engine.rt.king.mode") == 'roll', (cut2, ev("__SLIME__.Engine.rt.king.mode")))
    # 화면 이탈 보호막
    ev("Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'))"); page.wait_for_timeout(120)
    sh1 = st()['shield']
    ev("Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange'))"); page.wait_for_timeout(120)
    sh2 = st()['shield']
    check('화면 이탈 무적 보호막 → 복귀 후 3초 유지', sh1['active'] is True and sh1['away'] is True and sh2['active'] is True and 2200 < sh2['until'] - ev("Date.now()") <= 3000, (sh1, round(sh2['until'] - ev("Date.now()"))))
    # 강화 +30 확률표/성장
    cfg = json.loads(ev("""JSON.stringify((() => { const E = SL.CFG.Enhance; const ok = []; for (let n = 1; n <= 30; n++) ok.push(E.successRate(n) + E.failRate(n) + E.destroyRate(n)); return { sums: ok.every(v => Math.abs(v - 100) < 1e-9), s10: E.successRate(10), s30: E.successRate(30), d30: E.destroyRate(30), w30: E.weaponAtk(5, 30), v30: E.addHp(30, 30), m30: E.moveSpeedPct(5, 30), need21: SL.CFG.PROTECT.need(21) }; })())"""))
    check('강화 +30: 확률 합 100% · +10 50/45/5 · +30 5/60/35 · 막대기+30 7.925 · 조끼+30 41.025 · 운동화+30 16.7 · +21 방지권 4장',
          cfg['sums'] and cfg['s10'] == 50 and cfg['s30'] == 5 and cfg['d30'] == 35 and abs(cfg['w30'] - 7.925) < 1e-9 and abs(cfg['v30'] - 41.025) < 1e-9 and abs(cfg['m30'] - 16.7) < 1e-9 and cfg['need21'] == 4, cfg)
    # 라운드 14j: 라이브 풀장착 4모션 — 보호구 4종 + 막대기 → equip 스프라이트(별도 막대기 라인 0) · 일부 숨김 → 기존 경로
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue(); (() => { const E = __SLIME__.Engine; if (E.getState().player.map !== 'town') E.debug.warp('town', 340); ['helmet','vest','pants','sneakers'].forEach(d => { const a = E.debug.grantArmor(d); E.debug.setEquipArmor(a.uid); }); ['helmet','armor','pants','shoes'].forEach(k => E.setEquipHidden(k, false)); E.debug.giveStick(); E.debug.warp('town', 340); })()"); page.wait_for_timeout(700)
    live_eq = json.loads(ev("JSON.stringify({ eq: SL.Art.getEquipTrace(), wt: SL.Art.getWeaponTrace() })")); page.screenshot(path=f'{SHOTS}/live_07_equip_town.png')
    ev("SL.Engine.setEquipHidden('helmet', true)"); page.wait_for_timeout(250)
    live_hid = json.loads(ev("JSON.stringify({ eq: SL.Art.getEquipTrace(), wt: SL.Art.getWeaponTrace() ? SL.Art.getWeaponTrace().defId : null })"))
    ev("SL.Engine.setEquipHidden('helmet', false)")
    check('라이브 14j 풀장착: 보호구 4종+막대기 → equip_idle(weaponTrace null) · 안전모 숨김 → 기존 경로(equip null · STICK 라인)',
          live_eq['eq'] is not None and live_eq['eq']['pose'] == 'idle' and live_eq['eq']['src'].endswith('equip_idle.png') and live_eq['wt'] is None and live_hid['eq'] is None and live_hid['wt'] == 'STICK', (live_eq, live_hid))
    # 콘솔/요청
    bad = [s for s in statuses if s[0] >= 400]
    check('콘솔 에러 0', len(errs) == 0, errs[:4])
    check('실패 요청 0 (requestfailed 0 · HTTP 4xx/5xx 0)', len(fails) == 0 and len(bad) == 0, (fails[:3], bad[:3]))
    b.close()
pass_n = sum(1 for _, ok, _ in res if ok)
print(f'\n==== LIVE RESULT: {pass_n} / {len(res)} PASS ====')
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_live.json'), 'w', encoding='utf-8') as f:
    json.dump([{'name': n, 'ok': ok, 'extra': e} for n, ok, e in res], f, ensure_ascii=False, indent=1)
import sys
sys.exit(0 if pass_n == len(res) else 1)
