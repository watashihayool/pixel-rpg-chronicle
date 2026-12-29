#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""라이브(GitHub Pages) 검증 — 2026-12-29 라운드 14n 「모험의 숲 RPG 0.2v」 (?v=20261229n)
  · 0.2v 8비트 절차적 그래픽(0.3v PNG 아트 0) · HP=0 사망 버그 수정 · 기능 유지
  · 측면(옆모습) 플레이어 8비트 · 정면 각자 포즈 NPC 5인 · 마을 폭 640 비균일 배치"""
import os, json, re
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright

URL = 'https://watashihayool.github.io/pixel-rpg-chronicle/'
SHOTS = os.environ.get('SLIME_SHOTS', '/workspace/work/slime-rpg-shots')
VER = '?v=20261229n'
res = []


def check(name, cond, extra=''):
    res.append((name, bool(cond), str(extra))); print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))


errs, fails, statuses, reqs = [], [], [], []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    page = b.new_page(viewport={'width': 1280, 'height': 720})
    page.on('console', lambda m: errs.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errs.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('request', lambda r: reqs.append(r.url))
    page.on('response', lambda r: (statuses.append((r.status, r.url)), fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None))
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))

    def adv(maxn=24):
        for _ in range(maxn):
            if not ev("!!__SLIME__.UI.getDialogue()"): return
            ev("__SLIME__.UI.dialogueAdvance(); __SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(35)

    def dlg():
        return ev("(() => { const d = __SLIME__.UI.getDialogue(); return d ? { npcId: d.npcId, lines: d.lines.map(l => l.text) } : null; })()")

    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1500)
    check('라이브 HTTP 200', resp.status == 200, resp.status)
    html = page.evaluate("document.documentElement.outerHTML")
    check('타이틀 「모험의 숲 RPG 0.2v」 · 0.3v/옛 이름 0건 · 캐시 쿼리 ?v=20261229n 10곳(js 9+css 1) · r14 스크립트 0개 · 이전 m·k 0곳',
          page.is_visible('#title-screen') and page.title() == '모험의 숲 RPG 0.2v' and '0.2v' in page.inner_text('.logo-sub')
          and '0.3v' not in page.inner_text('#title-screen') and html.count(VER) == 10 and '?v=20261229m' not in html and '?v=20261229k' not in html and 'art_r14' not in html and 'r14_data' not in html,
          (page.title(), html.count(VER)))
    src = ev("""(async () => { let s = document.documentElement.outerHTML; for (const f of ['js/config.js','js/world.js','js/audio.js','js/art.js','js/engine.js','js/render.js','js/net.js','js/ui.js','js/main.js','css/style.css']) s += await (await fetch(f)).text(); return s; })()""")
    check('라이브 소스: 0.2v · 모험의 숲 RPG · 0.3v/R14/art_r14 참조 0 · btn-talk 0', '모험의 숲 RPG' in src and '0.3v' not in src and 'R14' not in src and 'art_r14' not in src and 'btn-talk' not in src and '0.12v' not in src)
    check('타이틀 UI: Google 로그인/게스트 · 외형 변경(커마) 없음 · #btn-talk 없음', page.is_visible('#btn-login') and page.is_visible('#nick-input') and page.locator('#btn-customize').count() == 0 and page.locator('#customize-screen').count() == 0 and page.locator('#btn-talk').count() == 0)
    page.screenshot(path=f'{SHOTS}/live_01_title.png')
    artinfo = json.loads(ev("JSON.stringify({ r14: typeof SL.R14, bd: typeof SL.Art.drawBackdrop, as: typeof SL.Art.assetsStatus, chibi: typeof SL.Art.drawChibi })"))
    check('라이브 0.2v 절차적 렌더러: SL.R14/drawBackdrop/assetsStatus 없음 · drawChibi 함수', artinfo == {'r14': 'undefined', 'bd': 'undefined', 'as': 'undefined', 'chibi': 'function'}, artinfo)
    # 라운드 14l: 플레이어 스프라이트 = 흰 란닝구 + 파란 줄무늬 내복 바지 (옛 파란 셔츠·빨간 스카프 0)
    hspr = json.loads(ev("""(() => { const A = SL.Art; const c = document.createElement('canvas'); c.width = 16; c.height = 28;
      const x = c.getContext('2d'); x.imageSmoothingEnabled = false; A.drawChibi(x, 8, 28, 1, A.heroPalette(), { t: 0.3, step: 0 });
      const d = x.getImageData(0, 0, 16, 28).data; const m = {}; const at = (xx, yy) => { const i = (yy * 16 + xx) * 4; return '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); };
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; const k = '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; }
      return JSON.stringify({ m: m, eye: at(10, 6), rightSide: at(11, 5), nose: at(12, 6), noseOut: at(13, 6) }); })()"""))
    hm = hspr['m']
    check('라이브 플레이어 스프라이트(14n 측면): 흰 란닝구(#f7f6f2/#ffffff/#d8d5cc) · 파란 줄무늬 반바지(#5b9be8/#f0f6ff/#3f78c8/#c4d8f0) · 측면 눈 1개 (6행 10열)=#2a2438 · 그 오른쪽 (5행 11열)=피부(두 눈 아님) · 코 돌출 (6행 12열) 피부/(6행 13열) 외곽선 · 옛 셔츠·스카프·구 팔레트 0px',
          hm.get('#f7f6f2', 0) >= 12 and hm.get('#d8d5cc', 0) >= 4 and hm.get('#5b9be8', 0) >= 4 and hm.get('#f0f6ff', 0) >= 2 and hm.get('#3f78c8', 0) >= 2
          and hspr['eye'] == '#2a2438' and hspr['rightSide'] == '#ffd9b0' and hspr['nose'] == '#ffd9b0' and hspr['noseOut'] == '#2a2030'
          and not any(hm.get(c2, 0) for c2 in ['#4f8fd8', '#7cb2f2', '#3567a8', '#e2503c', '#ff8a5a', '#a83a2c', '#3d4a6b', '#f4f2ec', '#5d9be8', '#e8f2fc']),
          (hm.get('#f7f6f2', 0), hspr['eye'], hspr['nose'], hspr['noseOut']))
    npcchk = json.loads(ev("""(() => {
      const out = { pose: typeof SL.Art.drawNpcPose };
      function cnt(look) { const c = document.createElement('canvas'); c.width = 24; c.height = 28; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; SL.Art.drawNpc(x, look, 12, 28, 0.4, { stand: true });
        const d = x.getImageData(0, 0, 24, 28).data; const m = {}; let n = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; n++; const k = '#' + [d[i], d[i+1], d[i+2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; } return { n: n, m: m }; }
      out.weapon = cnt('weapon'); out.smith = cnt('smith'); out.loot = cnt('loot'); out.potion = cnt('potion'); out.snooze = cnt('snooze');
      return JSON.stringify(out); })()"""))
    check('라이브 NPC 5인 정면 각자 포즈(14n): 마커스 강철 검 #d8e4ee·붉은 튜닉 #c94f3d · 브론 망치 #8a8f9a·앞치마 #8a6a4a·수염 #2b2b2b · 알데릭 초록 두건 #356e3d·돈주머니 #8a5a2a · 실비아 플라스크 #4f9fe8·분홍 약병 #ff6fb0 · 스누즈 남색 로브 #2f568a 유지',
          npcchk['pose'] == 'function' and npcchk['weapon']['m'].get('#d8e4ee', 0) >= 12 and npcchk['weapon']['m'].get('#c94f3d', 0) >= 25
          and npcchk['smith']['m'].get('#8a8f9a', 0) >= 5 and npcchk['smith']['m'].get('#8a6a4a', 0) >= 12 and npcchk['smith']['m'].get('#2b2b2b', 0) >= 15
          and npcchk['loot']['m'].get('#356e3d', 0) >= 8 and npcchk['loot']['m'].get('#8a5a2a', 0) >= 6
          and npcchk['potion']['m'].get('#4f9fe8', 0) >= 12 and npcchk['potion']['m'].get('#ff6fb0', 0) >= 3
          and npcchk['snooze']['m'].get('#2f568a', 0) >= 40,
          (npcchk['pose'], npcchk['weapon']['n'], npcchk['potion']['n'], npcchk['snooze']['m'].get('#2f568a', 0)))

    # 새 모험 시작 → 초록샘 마을
    page.click('#btn-new'); page.wait_for_timeout(800)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(500)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(200)
    s0 = st()
    check('새 모험 시작 → 커마 창 없이 곧바로 초록샘 마을 · HP 100 · look 없음 · equipHidden 기본 false 4종',
          ev("__SLIME__.UI.screen()") == 'game' and s0['map'] == 'town' and s0['hp'] == 100 and 'look' not in s0
          and s0['equipHidden'] == {'helmet': False, 'armor': False, 'pants': False, 'shoes': False}, (s0['map'], s0['equipHidden']))
    world = json.loads(ev("JSON.stringify({ town: SL.World.MAP_DATA.town.npcs, meadow: (SL.World.MAP_DATA.meadow.npcs || []), townB: SL.World.MAP_DATA.town.buildings || null, snooze: { x: SL.World.NPCS.snooze.x, map: SL.World.NPCS.snooze.map }, tw: SL.CFG.MAPS.town.w, xs: SL.World.MAP_DATA.town.npcs.map(id => SL.World.NPCS[id].x) })"))
    wgaps = [world['xs'][i + 1] - world['xs'][i] for i in range(4)] if len(world['xs']) == 5 else []
    check('14n 여유 마을: 폭 640 · NPC 5인(마커스 118 · 브론 218 · 알데릭 336 · 실비아 432 · 스누즈 562) 비균일 간격 100·118·96·130 · 초원 NPC 0 · 0.3v buildings 없음',
          world['town'] == ['weapon_merchant', 'blacksmith', 'loot_merchant', 'potion_merchant', 'snooze'] and world['meadow'] == []
          and world['snooze'] == {'x': 562, 'map': 'town'} and world['townB'] is None and world['tw'] == 640
          and world['xs'] == [118, 218, 336, 432, 562] and wgaps == [100, 118, 96, 130] and len(set(wgaps)) == 4, (world, wgaps))
    check('라이브 8비트 렌더: 게임 캔버스에 픽셀 렌더 · 대화 초상화 canvas · 외부 스프라이트/배경/초상화 요청 0',
          ev("(() => { const d = document.getElementById('game').getContext('2d').getImageData(150, 120, 180, 150).data; const s = new Set(); for (let i = 0; i < d.length; i += 4) s.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return s.size; })()") > 20
          and ev("document.getElementById('dialogue-portrait').tagName") == 'CANVAS' and not any(re.search(r'assets/(sprites|bg|portraits)/', u) for u in reqs))
    bgm = json.loads(ev("JSON.stringify(SL.Audio.getBgmState())"))
    check('BGM 2곡 유지: 마을 village MP3 재생 · boss MP3 등록', bgm['track'] == 'village' and bgm['playing'] is True and bgm['files']['village'].endswith('assets/audio/bgm_green_spring_village.mp3') and bgm['files']['boss'].endswith('assets/audio/bgm_king_slime_boss.mp3'), (bgm['track'], bgm['playing']))
    ev("__SLIME__.Engine.debug.warp('town', 500)"); page.wait_for_timeout(700)
    page.screenshot(path=f'{SHOTS}/live_02_town.png')
    # 14n: 640px 마을 오른쪽(카메라 160) — 옛 건물 색 0px · 브론/알데릭/실비아/스누즈 새 정면 포즈 + 포탈
    townpx = json.loads(ev("""(() => { const c = document.getElementById('game'), x = c.getContext('2d'); const d = x.getImageData(0, 140, 480, 100).data; const m = {};
      for (let i = 0; i < d.length; i += 4) { const k = '#' + [d[i], d[i+1], d[i+2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; }
      return JSON.stringify({ m: m, cam: Math.round(SL.Engine.rt.cam.x) }); })()"""))
    tm = townpx['m']
    oldb = ['#e8d8b8', '#cbb894', '#4a6a9a', '#6a8aba', '#9a9aa2', '#7a7a82', '#efe0f0', '#cdb8d0', '#a87ae8', '#d97a3a', '#f2d0a0']
    check('라이브 14n 마을(카메라 160): 옛 집·대장간·가판대·텐트 색 0px · 브론 망치 #8a8f9a · 알데릭 돈주머니 #8a5a2a · 실비아 플라스크 #4f9fe8 · 스누즈 남색 로브 #2f568a · 포탈 기둥 #6a5a9a 표시',
          townpx['cam'] == 160 and not any(tm.get(k, 0) for k in oldb)
          and tm.get('#8a8f9a', 0) >= 3 and tm.get('#8a5a2a', 0) >= 3 and tm.get('#4f9fe8', 0) >= 8 and tm.get('#2f568a', 0) >= 8 and tm.get('#6a5a9a', 0) >= 5 and st()['map'] == 'town',
          (townpx['cam'], [(k, tm.get(k, 0)) for k in oldb if tm.get(k, 0)], {k: tm.get(k, 0) for k in ['#8a8f9a', '#8a5a2a', '#4f9fe8', '#2f568a', '#6a5a9a']}))

    # 대화 버튼 없음 + E/F
    ev("(() => { const E = __SLIME__.Engine, s = E.getState(); s.quests.mainDone[0] = true; s.quests.main = 7; E.save(); })()")
    ev("__SLIME__.Engine.debug.warp('town', 118)"); page.wait_for_timeout(250)
    page.keyboard.press('e'); page.wait_for_timeout(200)
    de = dlg()
    ev("__SLIME__.UI.endDialogue()"); page.wait_for_timeout(60)
    page.keyboard.press('f'); page.wait_for_timeout(200)
    df = dlg(); adv(); page.wait_for_timeout(120); ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()")
    check('우하단 대화 버튼 없음 · 가까운 마커스 E/F 키 대화 열림', de and de['npcId'] == 'weapon_merchant' and df and df['npcId'] == 'weapon_merchant', (bool(de), bool(df)))

    # 라운드 14l: 실비아 대사 — 평상시/퀘스트 이후엔 원래 기본 문구 · 메인 5 진행 중에만 퀘스트 문구 1회
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(80)
    ev("__SLIME__.Engine.debug.warp('town', 432)"); page.wait_for_timeout(250)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(120)
    sv_default = dlg()
    adv(); page.wait_for_timeout(150)
    sv_shop = ev("document.getElementById('modal-title').textContent")
    page.click('#shop-close-btn'); page.wait_for_timeout(180)
    sv_bye = dlg()
    adv(); page.wait_for_timeout(100)
    check('라이브 실비아(메인 8 단계 · 평상시): 원래 기본 문구 「안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?」 → 물약 상점 · 닫으면 「방문해 주셔서 감사합니다! 또 오세요~」',
          sv_default and sv_default['lines'] == ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'] and sv_shop == '실비아의 물약 상점'
          and sv_bye and sv_bye['lines'] == ['방문해 주셔서 감사합니다! 또 오세요~'], (sv_default, sv_shop, sv_bye))
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState(); s.quests.main = 4; s.quests.mainDone = s.quests.mainDone.map((v, i) => i < 4 ? true : v); s.flags.sylviaM5Intro = false; s.player.lv = 1; s.flags.sylviaGiftShown = false; E.save(); E.debug.warp('town', 432); })()"""); page.wait_for_timeout(250)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(120)
    sv_q1 = dlg()
    adv(); page.wait_for_timeout(150)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(80)
    ev("__SLIME__.UI.endDialogue()"); page.wait_for_timeout(60)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(120)
    sv_q2 = dlg()
    adv(); page.wait_for_timeout(120); ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(80)
    check('라이브 실비아(메인 5 「양손에 포션!」 진행 중): 첫 대화만 퀘스트 문구 3줄 → 다시 말 걸면 원래 기본 문구',
          sv_q1 and sv_q1['lines'] == ['안녕하세요~ 저는 실비아에요~', 'HP 물약을 팔고 있어요! 새로운 물약도 개발중이랍니다~', '물약, 필요하시죠? 한번 구매해보세요~']
          and sv_q2 and sv_q2['lines'] == ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'], (sv_q1 and len(sv_q1['lines']), sv_q2))
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState(); s.quests.mainDone[4] = true; s.quests.main = 7; s.player.lv = 1; E.save(); })()""")
    page.wait_for_timeout(120)

    # 스누즈: 마을 1-1 포탈 앞 · 첫 사망 후 차단 · 첫 구매 후 자동 해제
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState(); s.flags.diedOnce = true; s.flags.scrollBoughtOnce = false; s.player.gold = 50; E.debug.warp('town', 470); E.rt.snoozeArmed = true; })()"""); page.wait_for_timeout(250)
    page.keyboard.down('d')
    for _ in range(50):
        page.wait_for_timeout(80)
        if ev("!!__SLIME__.UI.getDialogue()"): break
    page.keyboard.up('d')
    d0 = dlg(); sA = st()
    check('스누즈(첫 사망 후 · 마을 1-1 포탈 앞 x=562): 일어서서 막고 첫 대사 4줄 (x ≤ 552.6)', ev("__SLIME__.Engine.rt.snoozeStand") is True and sA['map'] == 'town' and 539 <= sA['x'] <= 552.6 and d0 and d0['lines'][0] == '이봐, 젊은 모험가.' and d0['lines'][-1] == '구매하겠어?' and len(d0['lines']) == 4, (round(sA['x'], 1), d0 and len(d0['lines'])))
    adv(); page.wait_for_timeout(180)
    ok_shop = ev("document.getElementById('modal-title').textContent") == '포탈지기 스누즈' and '초록샘 마을 귀환서' in page.inner_text('#modal-body') and '가격 10G' in page.inner_text('#modal-body')
    page.click('[data-buy="scroll"]'); page.wait_for_timeout(180)
    sB = st()
    page.click('#shop-close-btn'); page.wait_for_timeout(150); adv(); page.wait_for_timeout(100)
    page.keyboard.down('d')
    for _ in range(60):
        page.wait_for_timeout(80)
        if st()['map'] == 'meadow': break
    page.keyboard.up('d')
    check('스누즈 구매창(10G) → 구매 후 자동 대화 해제 · 마을 포탈을 그대로 지나 초원 이동', ok_shop and sB['flags']['scrollBoughtOnce'] is True and st()['map'] == 'meadow' and not ev("!!__SLIME__.UI.getDialogue()"), (ok_shop, sB['flags'].get('scrollBoughtOnce'), st()['map']))

    # 강화창 기본 정렬 등급순
    ev("(() => { const E = __SLIME__.Engine; E.debug.giveStick(); E.debug.warp('town', 218); })()"); page.wait_for_timeout(250)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(200)
    page.click('#forge-type-weapon'); page.wait_for_timeout(220)
    sorts = page.locator('#forge-sorts [data-sort]').all_inner_texts()
    on0 = ev("document.querySelector('#forge-sorts [data-sort=rarity]').classList.contains('on') && document.querySelector('#forge-sorts [data-sort=rarity]').getAttribute('aria-pressed') === 'true'")
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)
    check('강화창 무기 목록 기본 정렬 = 등급순(on · aria-pressed)', sorts == ['등급순', '강화순', '획득순'] and on0, (sorts, on0))

    # 장비 창 눈 토글 + 스탯 불변
    for k in ['helmet', 'vest', 'pants', 'sneakers']:
        ev(f"(() => {{ const a = __SLIME__.Engine.debug.grantArmor('{k}'); __SLIME__.Engine.debug.setEquipArmor(a.uid); }})()")
    ev("__SLIME__.UI.openEquipment()"); page.wait_for_timeout(220)
    page.click('#eq-tab-armor'); page.wait_for_timeout(250)
    keys = ev("[...document.querySelectorAll('[data-equip-eye]')].map(b => b.dataset.equipEye).join(',')")
    st0 = json.loads(ev("JSON.stringify((() => { const s = SL.Engine.playerStats(); return { hpMax: s.hpMax, addHp: s.armorAddHp, movePct: s.movePct }; })())"))
    page.click('[data-equip-eye=helmet]'); page.wait_for_timeout(200)
    st1 = json.loads(ev("JSON.stringify((() => { const s = SL.Engine.playerStats(); const av = SL.Engine.armorVisuals(); return { hpMax: s.hpMax, addHp: s.armorAddHp, movePct: s.movePct, hid: SL.Engine.equipHidden(), vis: Object.keys(av).filter(k => !!av[k]), stored: JSON.parse(localStorage.getItem(SL.CFG.SAVE_KEY) || '{}').equipHidden }; })())"))
    page.click('[data-equip-eye=helmet]'); page.wait_for_timeout(180)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    check('보호구 4종 눈 토글: data-equip-eye 4종 · 모자 숨김 → equipHidden.helmet=true · 스탯 불변 · armorVisuals head 제외 · localStorage 저장',
          keys == 'helmet,armor,pants,shoes' and st1['hid']['helmet'] is True and st1['vis'] == ['body', 'legs', 'feet'] and st1['stored']['helmet'] is True
          and (st0['hpMax'], st0['addHp'], round(st0['movePct'], 4)) == (st1['hpMax'], st1['addHp'], round(st1['movePct'], 4)) and st0['hpMax'] == 160, (keys, st0, st1))

    # 정원형 보호막 (로컬 테스트와 같은 잔디 구간 town 400 — 배경 변화 최소)
    ev("__SLIME__.Engine.debug.warp('town', 250)"); page.wait_for_timeout(900)
    ev("(() => { SL.Engine.P.shieldUntil = Date.now() + 30000; })()"); page.wait_for_timeout(200)
    bub = json.loads(ev("JSON.stringify((() => { const g = SL.Render.shieldBubbleGeom(SL.Engine.P, 0.25); const E = SL.Engine; const sx = Math.round(E.P.x - Math.round(E.rt.cam.x)); return { g, sx, footY: Math.round(E.P.y), active: E.shieldActive() }; })())"))
    g = bub['g']
    ring = json.loads(ev("""(async () => {
      const c = document.getElementById('game'), x = c.getContext('2d'); const E = SL.Engine;
      const raf = () => new Promise(r => requestAnimationFrame(r));
      E.P.shieldUntil = 0; await raf(); await raf();
      const off = x.getImageData(0, 0, c.width, c.height).data.slice();
      E.P.shieldUntil = Date.now() + 30000; await raf(); await raf();
      const d = x.getImageData(0, 0, c.width, c.height).data;
      const W = c.width, H = c.height;
      const sx0 = Math.round(E.P.x - Math.round(E.rt.cam.x)), fy0 = Math.round(E.P.y);
      let minx = 1e9, maxx = -1, miny = 1e9, maxy = -1, n = 0;
      for (let yy = Math.max(0, fy0 - 48); yy < Math.min(H, fy0 + 16); yy++) for (let xx = Math.max(0, sx0 - 36); xx < Math.min(W, sx0 + 36); xx++) {
        const i = (yy * W + xx) * 4;
        const dd = Math.abs(d[i] - off[i]) + Math.abs(d[i + 1] - off[i + 1]) + Math.abs(d[i + 2] - off[i + 2]);
        if (dd > 8 && d[i + 2] > d[i] + 12) { n++; if (xx < minx) minx = xx; if (xx > maxx) maxx = xx; if (yy < miny) miny = yy; if (yy > maxy) maxy = yy; }
      }
      return JSON.stringify({ n, minx, maxx, miny, maxy, sx: Math.round(E.P.x - Math.round(E.rt.cam.x)), footY: Math.round(E.P.y) });
    })()"""))
    rw = ring['maxx'] - ring['minx'] + 1; rh = ring['maxy'] - ring['miny'] + 1
    rcx = (ring['minx'] + ring['maxx']) / 2; rcy = (ring['miny'] + ring['maxy']) / 2
    ev("SL.Engine.P.shieldUntil = 0")
    check('정원형 보호막: 중심 footY-14 · 반지름 17~18 · 캔버스 픽셀 diff 바운딩 박스 정원(33~39px · 가로=세로)',
          bub['active'] is True and abs(g['cy'] - (bub['footY'] - 14)) <= 1 and 17 <= g['r'] <= 18 and abs(rw - rh) <= 2 and 33 <= rw <= 39
          and abs(rcx - ring['sx']) <= 2.5 and abs(rcy - (ring['footY'] - 14)) <= 2.5, (bub['g'], rw, rh, rcx, rcy))

    # HP=0 사망 버그 (라이브): 치명타 투사체 2개 → 사망 · 카운트다운 · 부활
    ev("__SLIME__.Engine.debug.warp('swamp', 380)"); page.wait_for_timeout(500)
    ev("__SLIME__.Engine.debug.setPos(380)"); page.wait_for_timeout(120)
    errn = len(errs)
    ev("""(() => { const E = __SLIME__.Engine; E.debug.setHp(1); E.rt.projectiles.length = 0;
        E.rt.projectiles.push({x: E.P.x - 160, y: 200, vx: 0, vy: 0, w: 9, h: 5, dmg: 12, life: 9, kind: 'spike'});
        E.rt.projectiles.push({x: E.P.x, y: 200, vx: 0, vy: 0, w: 9, h: 5, dmg: 12, life: 9, kind: 'spike'}); })()""")
    page.wait_for_timeout(500)
    sD = st()
    countdown = None
    for _ in range(25):
        page.wait_for_timeout(200)
        ddat = json.loads(ev("JSON.stringify((() => { const d = SL.Engine.rt.death; return { ph: d && d.phase, ov: document.getElementById('death-overlay').className, bw: document.getElementById('stage').className, txt: document.getElementById('death-time').textContent }; })())"))
        if ddat['ph'] == 'countdown' and ddat['ov'] == '' and 'death-bw' in ddat['bw']:
            countdown = ddat; break
    page.screenshot(path=f'{SHOTS}/live_03_death.png')
    rev = ev("JSON.stringify(SL.Engine.debug.advanceDeath(10))")
    page.wait_for_timeout(400)
    sR = st()
    check('HP=0 사망 버그 수정(라이브): 투사체 2개 치명타 → 사망 진입 · 콘솔 에러 0 · 흑백 카운트다운 오버레이 · 부활(초록샘 마을 HP 100)',
          sD['hp'] == 0 and sD['death'] is not None and len(errs) == errn and countdown is not None and re.match(r'^\d\.\d 초$', countdown['txt']) is not None
          and sR['map'] == 'town' and sR['death'] is None and sR['hp'] == 100 and abs(sR['x'] - 44) < 1, (sR['x'], sD['death'] and sD['death']['phase'], countdown, sR['map'], sR['hp'], errs[errn:]))

    bad = [s for s in statuses if s[0] >= 400]
    check('콘솔 에러 0', len(errs) == 0, errs[:4])
    check('실패 요청 0 (requestfailed 0 · HTTP 4xx/5xx 0) · 0.3v 이미지 에셋 요청 0', len(fails) == 0 and len(bad) == 0 and not any(re.search(r'assets/(sprites|bg|portraits)/', u) for u in reqs), (fails[:3], bad[:3]))
    b.close()

pass_n = sum(1 for _, ok, _ in res if ok)
print(f'\n==== LIVE RESULT: {pass_n} / {len(res)} PASS ====')
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_live.json'), 'w', encoding='utf-8') as f:
    json.dump([{'name': n, 'ok': ok, 'extra': e} for n, ok, e in res], f, ensure_ascii=False, indent=1)
import sys
sys.exit(0 if pass_n == len(res) else 1)
