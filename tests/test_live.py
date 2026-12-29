#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""라이브(GitHub Pages) 검증 — 2026-12-29 라운드 14p 「모험의 숲 RPG 0.2v」 (?v=20261229p)
  · 0.2v 8비트 코드 픽셀(0.3v PNG 아트 0) · 0.3v 참고 NPC 5인(32×32)·측면 플레이어(20×32) · 점 눈
  · 보호구 4종 외형 오버레이 · 10분 자동 로그아웃 · 전리품 정렬(일반 → 빛나는) · HP=0 사망 버그 수정 · 기능 유지"""
import os, json, re
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright

URL = 'https://watashihayool.github.io/pixel-rpg-chronicle/'
SHOTS = os.environ.get('SLIME_SHOTS', '/workspace/work/slime-rpg-shots')
VER = '?v=20261229p'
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

    def game_img():
        import base64, io
        from PIL import Image
        data = ev("document.getElementById('game').toDataURL('image/png')")
        return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')

    def span_has(im, x0, x1, colors, y0=170, y1=212):
        cnt = {c2: 0 for c2 in colors}
        for y in range(y0, y1):
            for x in range(max(0, int(x0)), min(im.width, int(x1))):
                hx = '#%02x%02x%02x' % im.getpixel((x, y))
                if hx in cnt: cnt[hx] += 1
        return cnt

    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1600)
    check('라이브 HTTP 200', resp.status == 200, resp.status)
    html = page.evaluate("document.documentElement.outerHTML")
    check('타이틀 「모험의 숲 RPG 0.2v」 · 0.3v/옛 이름 0건 · 캐시 쿼리 ?v=20261229p 10곳(js 9+css 1) · 이전 o 0곳 · r14 스크립트 0개',
          page.is_visible('#title-screen') and page.title() == '모험의 숲 RPG 0.2v' and '0.2v' in page.inner_text('.logo-sub')
          and '0.3v' not in page.inner_text('#title-screen') and html.count(VER) == 10 and '?v=20261229o' not in html and 'art_r14' not in html and 'r14_data' not in html,
          (page.title(), html.count(VER)))
    src = ev("""(async () => { let s = document.documentElement.outerHTML; for (const f of ['js/config.js','js/world.js','js/audio.js','js/art.js','js/engine.js','js/render.js','js/net.js','js/ui.js','js/main.js','css/style.css']) s += await (await fetch(f)).text(); return s; })()""")
    check('라이브 소스: 0.2v · 모험의 숲 RPG · 0.3v/R14/art_r14 참조 0 · btn-talk 0 · 라운드 14o 코드(SPR 맵·awayGuard·LOOT_NORMAL_ORDER) + 14p 강화 시스템(STONE_COST·ATK_STEP·gradeMult·round1) 포함',
          '모험의 숲 RPG' in src and '0.3v' not in src and 'R14' not in src and 'art_r14' not in src and 'btn-talk' not in src and '0.12v' not in src
          and 'const SPR = {' in src and 'AWAY_LOGOUT_MS = 10 * 60 * 1000' in src and 'LOOT_NORMAL_ORDER' in src and "const OUT = '#3b2a1e';" in src
          and 'const STONE_COST = [0,' in src and 'const ATK_STEP = [0,' in src and 'gradeMult(stars)' in src and 'fixed1(v)' in src and 'function monAtkOf(r, base)' in src)
    check('타이틀 UI: Google 로그인/게스트 · 외형 변경(커마) 없음 · #btn-talk 없음', page.is_visible('#btn-login') and page.is_visible('#nick-input') and page.locator('#btn-customize').count() == 0 and page.locator('#btn-talk').count() == 0)
    page.screenshot(path=f'{SHOTS}/live_01_title.png')
    artinfo = json.loads(ev("JSON.stringify({ r14: typeof SL.R14, bd: typeof SL.Art.drawBackdrop, as: typeof SL.Art.assetsStatus, chibi: typeof SL.Art.drawChibi, spr: Object.keys(SL.Art.SPR).length, npw: SL.Art.NPW, nph: SL.Art.NPH, pw: SL.Art.PW, ph: SL.Art.PH })"))
    check('라이브 0.2v 절차적 렌더러: SL.R14/drawBackdrop/assetsStatus 없음 · drawChibi 함수 · SPR 맵 20개 · NP 32×32 / P 20×32',
          artinfo == {'r14': 'undefined', 'bd': 'undefined', 'as': 'undefined', 'chibi': 'function', 'spr': 20, 'npw': 32, 'nph': 32, 'pw': 20, 'ph': 32}, artinfo)

    # 플레이어 측면 20×32 (drawPlayer 실제 렌더) — 점 눈 · 흰자 없음 · 반전
    pspr = json.loads(ev("""(() => {
      function pl(P) { const c = document.createElement('canvas'); c.width = 20; c.height = 32; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        SL.Art.drawPlayer(x, Object.assign({ x: 10, y: 32, facing: 1, onGround: true, moving: false, animT: 0.3 }, P), 0.3, false, 0, 0, 0, false, 0, null, null);
        const d = x.getImageData(0, 0, 20, 32).data; const cells = []; const m = {}; const at = (cc, rr) => { const i = (rr * 20 + cc) * 4; return '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); };
        for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) { cells.push('.'); continue; } const k = '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; cells.push(k); }
        return { m: m, cells: cells, eye1: at(10, 6), eye2: at(10, 7), at11_6: at(11, 6) }; }
      const idle = pl({}); const left = pl({ facing: -1 }); const w1 = pl({ moving: true, animT: 0.095 }); const w2 = pl({ moving: true, animT: 0.275 });
      const flip = []; for (let r = 0; r < 32; r++) for (let cc = 0; cc < 20; cc++) flip.push(idle.cells[r * 20 + (19 - cc)]);
      const headWhite = (() => { let n = 0; for (let r = 0; r < 12; r++) for (let cc = 0; cc < 20; cc++) if (idle.cells[r * 20 + cc] === '#ffffff') n++; return n; })();
      let lowDiff1 = 0, lowDiff2 = 0; for (let r = 23; r < 32; r++) for (let cc = 0; cc < 20; cc++) { if (w1.cells[r * 20 + cc] !== idle.cells[r * 20 + cc]) lowDiff1++; if (w2.cells[r * 20 + cc] !== idle.cells[r * 20 + cc]) lowDiff2++; }
      return JSON.stringify({ m: idle.m, eye1: idle.eye1, eye2: idle.eye2, at11_6: idle.at11_6, flip: flip.join('') === left.cells.join(''), headWhite: headWhite, lowDiff1: lowDiff1, lowDiff2: lowDiff2 });
    })()"""))
    pm = pspr['m']
    check('라이브 플레이어 측면(14o): 흰 란닝구(#f7f6f2/#ffffff/#d8d5cc) · 파란 줄무늬 반바지(#5b9be8/#f0f6ff) · 부츠(#6a4526) · 점 눈 1×2 (10열 6~7행)=#2e1e15 · 그 오른쪽(11열 6행)=피부 · 머리 흰자 0px · 반전 일치 · 걷기 2프레임 하단 변화 · 옛 셔츠·스카프 0',
          pm.get('#f7f6f2', 0) >= 20 and pm.get('#d8d5cc', 0) >= 2 and pm.get('#5b9be8', 0) >= 8 and pm.get('#f0f6ff', 0) >= 4 and pm.get('#6a4526', 0) >= 6
          and pspr['eye1'] == '#2e1e15' and pspr['eye2'] == '#2e1e15' and pspr['at11_6'] == '#fbd0aa' and pspr['headWhite'] == 0 and pspr['flip'] is True
          and pspr['lowDiff1'] >= 10 and pspr['lowDiff2'] >= 10
          and not any(pm.get(c2, 0) for c2 in ['#4f8fd8', '#7cb2f2', '#3567a8', '#e2503c', '#ff8a5a', '#a83a2c', '#3d4a6b', '#2a2438', '#2a2030']),
          (pm.get('#f7f6f2', 0), pspr['eye1'], pspr['at11_6'], pspr['headWhite'], pspr['flip']))

    # NPC 5인 32×32 맵 (drawNpc 실제 렌더)
    npcchk = json.loads(ev("""(() => {
      const out = { pose: typeof SL.Art.drawNpcPose, maps: Object.keys(SL.Art.SPR).length };
      function cnt(look, stand) { const c = document.createElement('canvas'); c.width = 32; c.height = 32; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; SL.Art.drawNpc(x, look, 16, 32, 0.4, { stand: stand !== false });
        const d = x.getImageData(0, 0, 32, 32).data; const m = {}; const at = (cc, rr) => { const i = (rr * 32 + cc) * 4; return d[i + 3] < 128 ? '.' : '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); };
        for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; const k = '#' + [d[i], d[i + 1], d[i + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; }
        return { m: m, e1: at(12, 8), e2: at(12, 9), e3: at(19, 8), white: m['#ffffff'] || 0 }; }
      out.weapon = cnt('weapon'); out.smith = cnt('smith'); out.loot = cnt('loot'); out.potion = cnt('potion'); out.snooze = cnt('snooze'); out.snooze_sit = cnt('snooze', false);
      return JSON.stringify(out); })()"""))
    w = npcchk
    check('라이브 NPC 5인(14o · 32×32 · 0.3v 정본): 마커스 은회색 흉갑 #aab4bc·금 손잡이 #e2b84a · 브론 올리브 티 #77894e·앞치마 #966640·강철 망치 #b8c0ca · 실비아 땋은 머리 #8a5a3a·올리브 앞치마 #74894f·파란 물약병 #5a9ce4 (옛 보라 마녀 #8a5ad0 0) · 알데릭 갈색 조끼 #a86c3c·크림 셔츠 #ece0c2·돈주머니 #8a5a34 (옛 초록 두건 #356e3d 0) · 스누즈 파란 망토 #5a7e9c·회색 수염 #c2c9d2·금 단추 #e8c050',
          w['pose'] == 'function' and w['maps'] == 20
          and w['weapon']['m'].get('#aab4bc', 0) >= 12 and w['weapon']['m'].get('#e2b84a', 0) >= 2 and w['weapon']['m'].get('#c94f3d', 0) == 0
          and w['smith']['m'].get('#77894e', 0) >= 15 and w['smith']['m'].get('#966640', 0) >= 40 and w['smith']['m'].get('#b8c0ca', 0) >= 5
          and w['potion']['m'].get('#8a5a3a', 0) >= 25 and w['potion']['m'].get('#74894f', 0) >= 40 and w['potion']['m'].get('#5a9ce4', 0) >= 8 and w['potion']['m'].get('#8a5ad0', 0) == 0 and w['potion']['m'].get('#ff6fb0', 0) == 0
          and w['loot']['m'].get('#a86c3c', 0) >= 40 and w['loot']['m'].get('#ece0c2', 0) >= 15 and w['loot']['m'].get('#8a5a34', 0) >= 12 and w['loot']['m'].get('#356e3d', 0) == 0
          and w['snooze']['m'].get('#5a7e9c', 0) >= 80 and w['snooze']['m'].get('#c2c9d2', 0) >= 60 and w['snooze']['m'].get('#e8c050', 0) >= 1 and w['snooze']['m'].get('#2f568a', 0) == 0
          and w['smith']['e1'] == '#2e1e15' and w['smith']['e2'] == '#2e1e15' and w['smith']['e3'] == '#2e1e15' and w['smith']['white'] == 0 and w['snooze_sit']['m'].get('#5a7e9c', 0) >= 60,
          (w['weapon']['m'].get('#aab4bc', 0), w['potion']['m'].get('#5a9ce4', 0), w['loot']['m'].get('#a86c3c', 0), w['snooze']['m'].get('#5a7e9c', 0)))

    # 새 모험 시작 → 초록샘 마을
    page.click('#btn-new'); page.wait_for_timeout(800)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(500)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(200)
    s0 = st()
    check('새 모험 시작 → 곧바로 초록샘 마을 · HP 100 · equipHidden 기본 false 4종', ev("__SLIME__.UI.screen()") == 'game' and s0['map'] == 'town' and s0['hp'] == 100 and 'look' not in s0
          and s0['equipHidden'] == {'helmet': False, 'armor': False, 'pants': False, 'shoes': False}, (s0['map'], s0['equipHidden']))
    world = json.loads(ev("JSON.stringify({ town: SL.World.MAP_DATA.town.npcs, meadow: (SL.World.MAP_DATA.meadow.npcs || []), townB: SL.World.MAP_DATA.town.buildings || null, snooze: { x: SL.World.NPCS.snooze.x, map: SL.World.NPCS.snooze.map }, tw: SL.CFG.MAPS.town.w, xs: SL.World.MAP_DATA.town.npcs.map(id => SL.World.NPCS[id].x) })"))
    wgaps = [world['xs'][i + 1] - world['xs'][i] for i in range(4)] if len(world['xs']) == 5 else []
    check('14o 여유 마을: 폭 640 · NPC 5인(마커스 118 · 브론 218 · 알데릭 336 · 실비아 432 · 스누즈 562) 비균일 간격 100·118·96·130 · 초원 NPC 0 · 0.3v buildings 없음',
          world['town'] == ['weapon_merchant', 'blacksmith', 'loot_merchant', 'potion_merchant', 'snooze'] and world['meadow'] == []
          and world['snooze'] == {'x': 562, 'map': 'town'} and world['townB'] is None and world['tw'] == 640
          and world['xs'] == [118, 218, 336, 432, 562] and wgaps == [100, 118, 96, 130] and len(set(wgaps)) == 4, (world, wgaps))
    check('라이브 8비트 렌더: 게임 캔버스 픽셀 · 대화 초상화 canvas 64×80 · 외부 스프라이트/배경/초상화 요청 0',
          ev("(() => { const d = document.getElementById('game').getContext('2d').getImageData(150, 120, 180, 150).data; const s = new Set(); for (let i = 0; i < d.length; i += 4) s.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return s.size; })()") > 20
          and ev("document.getElementById('dialogue-portrait').width === 64 && document.getElementById('dialogue-portrait').height === 80")
          and not any(re.search(r'assets/(sprites|bg|portraits)/', u) for u in reqs))
    bgm = json.loads(ev("JSON.stringify(SL.Audio.getBgmState())"))
    check('BGM 2곡 유지: 마을 village MP3 재생 · boss MP3 등록', bgm['track'] == 'village' and bgm['playing'] is True and bgm['files']['village'].endswith('assets/audio/bgm_green_spring_village.mp3') and bgm['files']['boss'].endswith('assets/audio/bgm_king_slime_boss.mp3'), (bgm['track'], bgm['playing']))

    # 마을 왼쪽(카메라 0) 픽셀 — 플레이어 44 · 마커스 118 · 브론 218
    ev("__SLIME__.Engine.debug.warp('town', 44)"); page.wait_for_timeout(500)
    im0 = game_img()
    c_player = span_has(im0, 34, 62, ['#f7f6f2', '#5b9be8'])
    c_marcus = span_has(im0, 102, 134, ['#aab4bc', '#6f513c', '#e2b84a'])
    c_bron = span_has(im0, 202, 234, ['#77894e', '#966640', '#b8c0ca'])
    check('라이브 마을(카메라 0): 플레이어(흰 란닝구·파란 줄무늬) 44 · 마커스(은회색 흉갑·금 손잡이·갈색 머리) 118 · 브론(올리브 티·앞치마·강철 망치) 218 표시',
          c_player['#f7f6f2'] >= 8 and c_player['#5b9be8'] >= 3 and c_marcus['#aab4bc'] >= 3 and c_marcus['#6f513c'] >= 3 and c_marcus['#e2b84a'] >= 1
          and c_bron['#77894e'] >= 3 and c_bron['#966640'] >= 5 and c_bron['#b8c0ca'] >= 2, (c_player, c_marcus, c_bron))
    page.screenshot(path=f'{SHOTS}/live_02_town.png')

    # 마을 오른쪽(카메라 160) — 알데릭 · 실비아 · 스누즈 · 포탈
    ev("__SLIME__.Engine.debug.warp('town', 500)"); page.wait_for_timeout(700)
    im1 = game_img()
    cam1 = ev("Math.round(SL.Engine.rt.cam.x)")
    c_alderic = span_has(im1, 320 - 160, 352 - 160, ['#a86c3c', '#ece0c2', '#8a5a34'])
    c_sylvia = span_has(im1, 416 - 160, 448 - 160, ['#74894f', '#5a9ce4', '#8a5a3a'])
    c_snooze = span_has(im1, 546 - 160, 580 - 160, ['#5a7e9c', '#c2c9d2', '#a9754a'])
    c_portal = span_has(im1, 615 - 160, 480, ['#6a5a9a', '#8a7aba', '#7a6aba'])
    oldc = ['#e8d8b8', '#cbb894', '#4a6a9a', '#6a8aba', '#9a9aa2', '#7a7a82', '#efe0f0', '#cdb8d0', '#a87ae8', '#d97a3a', '#f2d0a0', '#8a5ad0', '#b98ae8', '#356e3d', '#4f9a5a', '#c94f3d', '#ff6fb0']
    allpx = im1.getcolors(maxcolors=300000)
    hexset = {'#%02x%02x%02x' % c2 for _, c2 in allpx}
    check('라이브 14o 마을(카메라 160): 알데릭(갈색 조끼·크림 셔츠·돈주머니) · 실비아(올리브 앞마·파란 물약병·갈색 머리) · 스누즈(파란 망토·회색 수염) · 포탈 표시 · 옛 집/보라 마녀/초록 두건/붉은 튜닉 색 0px',
          cam1 == 160 and c_alderic['#a86c3c'] >= 5 and c_alderic['#ece0c2'] >= 3 and c_alderic['#8a5a34'] >= 2
          and c_sylvia['#74894f'] >= 3 and c_sylvia['#5a9ce4'] >= 2 and c_sylvia['#8a5a3a'] >= 2
          and c_snooze['#5a7e9c'] >= 6 and c_snooze['#c2c9d2'] >= 3 and c_snooze['#a9754a'] >= 1
          and c_portal['#6a5a9a'] + c_portal['#8a7aba'] + c_portal['#7a6aba'] >= 20 and not any(k in hexset for k in oldc),
          (cam1, c_alderic, c_sylvia, c_snooze, [k for k in oldc if k in hexset]))

    # 대화 버튼 없음 + E/F
    ev("(() => { const E = __SLIME__.Engine, s = E.getState(); s.quests.mainDone[0] = true; s.quests.main = 7; E.save(); })()")
    ev("__SLIME__.Engine.debug.warp('town', 118)"); page.wait_for_timeout(250)
    page.keyboard.press('e'); page.wait_for_timeout(200)
    de = dlg()
    ev("__SLIME__.UI.endDialogue()"); page.wait_for_timeout(60)
    page.keyboard.press('f'); page.wait_for_timeout(200)
    df = dlg(); adv(); page.wait_for_timeout(120); ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()")
    check('우하단 대화 버튼 없음 · 가까운 마커스 E/F 키 대화 열림', de and de['npcId'] == 'weapon_merchant' and df and df['npcId'] == 'weapon_merchant', (bool(de), bool(df)))

    # 실비아 기본 문구 + 초상화 64×80
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(80)
    ev("__SLIME__.Engine.debug.warp('town', 432)"); page.wait_for_timeout(250)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(400)
    sv_default = dlg()
    port = json.loads(ev("""(() => { const c = document.getElementById('dialogue-portrait'); const x = c.getContext('2d'); const d = x.getImageData(0, 0, c.width, c.height).data; const m = {}; let n = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 128) continue; n++; const k = '#' + [d[i], d[i+1], d[i+2]].map(v => v.toString(16).padStart(2, '0')).join(''); m[k] = (m[k] || 0) + 1; }
      return JSON.stringify({ n, m, w: c.width, h: c.height }); })()"""))
    adv(); page.wait_for_timeout(150)
    sv_shop = ev("document.getElementById('modal-title').textContent")
    page.click('#shop-close-btn'); page.wait_for_timeout(180)
    sv_bye = dlg(); adv(); page.wait_for_timeout(100)
    check('라이브 실비아: 원래 기본 문구 유지 · 물약 상점 · 닫으면 작별 문구 · 대화 초상화(64×80)에 새 실비아(땋은 머리 #8a5a3a · 파란 물약병 #5a9ce4 · 올리브 앞치마 #74894f · 옛 보라 #8a5ad0 0)',
          sv_default and sv_default['lines'] == ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'] and sv_shop == '실비아의 물약 상점'
          and sv_bye and sv_bye['lines'] == ['방문해 주셔서 감사합니다! 또 오세요~']
          and port['w'] == 64 and port['h'] == 80 and port['n'] >= 900 and port['m'].get('#8a5a3a', 0) >= 40 and port['m'].get('#5a9ce4', 0) >= 10 and port['m'].get('#74894f', 0) >= 30 and port['m'].get('#8a5ad0', 0) == 0,
          (sv_default, sv_shop, sv_bye, port['n'], port['m'].get('#5a9ce4', 0)))

    # 보호구 4종 외형 (라이브) — 장착 → 게임 캔버스에 안전모·조끼·바지·운동화 색 · 4종 숨김 → 민몸과 동일
    ev("__SLIME__.Engine.debug.warp('town', 300)"); page.wait_for_timeout(400)
    bare_im = game_img(); bare_g = span_has(bare_im, 212, 268, ['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8'])
    for k in ['helmet', 'vest', 'pants', 'sneakers']:
        ev(f"(() => {{ const a = __SLIME__.Engine.debug.grantArmor('{k}'); __SLIME__.Engine.debug.setEquipArmor(a.uid); }})()")
    page.wait_for_timeout(350)
    full_im = game_img(); full_g = span_has(full_im, 212, 268, ['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8'])
    page.screenshot(path=f'{SHOTS}/live_04_armor_town.png')
    ev("__SLIME__.UI.openEquipment()"); page.wait_for_timeout(220)
    page.click('#eq-tab-armor'); page.wait_for_timeout(250)
    keys = ev("[...document.querySelectorAll('[data-equip-eye]')].map(b => b.dataset.equipEye).join(',')")
    st0 = json.loads(ev("JSON.stringify((() => { const s = SL.Engine.playerStats(); return { hpMax: s.hpMax, addHp: s.armorAddHp, movePct: s.movePct }; })())"))
    page.click('[data-equip-eye=helmet]'); page.wait_for_timeout(200)
    st1 = json.loads(ev("JSON.stringify((() => { const s = SL.Engine.playerStats(); const av = SL.Engine.armorVisuals(); return { hpMax: s.hpMax, addHp: s.armorAddHp, movePct: s.movePct, hid: SL.Engine.equipHidden(), vis: Object.keys(av).filter(k => !!av[k]) }; })())"))
    for k in ['armor', 'pants', 'shoes']:
        page.click(f'[data-equip-eye={k}]'); page.wait_for_timeout(150)
    vis_all_hidden = json.loads(ev("JSON.stringify((() => { const av = SL.Engine.armorVisuals(); return Object.keys(av).filter(k => !!av[k]); })())"))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(300)
    hid_im = game_img(); hid_g = span_has(hid_im, 212, 268, ['#f4c63c', '#f08a2c', '#46618e', '#f2f0e8'])
    check('라이브 보호구 4종 외형(14o): 장착 → 안전모 #f4c63c·조끼 #f08a2c·청바지 #46618e·운동화 #f2f0e8 가 게임 캔버스에 표시(민몸 0) · 눈 토글 4종 → 모두 숨김 시 게임 캔버스 색 0(비표시) · 스탯 불변',
          keys == 'helmet,armor,pants,shoes' and bare_g['#f4c63c'] == 0 and bare_g['#f08a2c'] == 0 and bare_g['#46618e'] == 0 and bare_g['#f2f0e8'] == 0
          and full_g['#f4c63c'] >= 15 and full_g['#f08a2c'] >= 20 and full_g['#46618e'] >= 6 and full_g['#f2f0e8'] >= 5
          and st1['hid']['helmet'] is True and st1['vis'] == ['body', 'legs', 'feet'] and vis_all_hidden == []
          and hid_g['#f4c63c'] == 0 and hid_g['#f08a2c'] == 0 and hid_g['#46618e'] == 0 and hid_g['#f2f0e8'] == 0
          and (st0['hpMax'], st0['addHp'], round(st0['movePct'], 4)) == (st1['hpMax'], st1['addHp'], round(st1['movePct'], 4)) and st0['hpMax'] == 160,
          (bare_g, full_g, hid_g, st1['vis'], vis_all_hidden))
    for k in ['helmet', 'armor', 'pants', 'shoes']:
        ev(f"SL.Engine.toggleEquipHidden('{k}')")
    for k in ['helmet', 'vest', 'pants', 'sneakers']:
        ev(f"(() => {{ const E = __SLIME__.Engine; const a = E.getState().armors.find(x => x.defId === '{k}'); if (a) E.debug.unequipArmor(SL.CFG.ARMORS['{k}'].slot); }})()")

    # 전리품 정렬 (라이브)
    loot_order = json.loads(ev("JSON.stringify(SL.CFG.LOOT_ORDER)"))
    NORMAL = ['slime_green', 'slime_yellow', 'slime_red', 'slime_black']; SHINY = ['shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black']
    ev("""(() => { const E = __SLIME__.Engine; ['slime_green','slime_yellow','slime_red','slime_black','shiny_green','shiny_yellow','shiny_red','shiny_black'].forEach(k => E.debug.grantItem(k, 2)); })()""")
    ev("__SLIME__.UI.openInventory()"); page.wait_for_timeout(250)
    page.click('[data-inv-cat="전리품"]'); page.wait_for_timeout(250)
    inv_loot = [k for k in json.loads(ev("JSON.stringify([...document.querySelectorAll('#modal-body [data-inv-slot]')].map(e => e.dataset.invSlot))")) if k in NORMAL + SHINY]
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    ev("SL.Engine.debug.warp('town', 336)"); page.wait_for_timeout(200)
    ev("__SLIME__.UI.openShop('loot_merchant')"); page.wait_for_timeout(250)
    shop_rows = json.loads(ev("JSON.stringify([...document.querySelectorAll('#modal-body [data-loot-row]')].map(e => e.dataset.lootRow))"))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    check('라이브 전리품 정렬(14o): CFG.LOOT_ORDER = 일반 4종 → 빛나는 4종 · 인벤토리 전리품 탭 DOM 순서 · 알데릭 판매 창 DOM 순서 모두 일반 전리품 전체가 빛나는 전리품보다 앞',
          loot_order == NORMAL + SHINY and inv_loot == NORMAL + SHINY and shop_rows == NORMAL + SHINY
          and max(inv_loot.index(k) for k in NORMAL) < min(inv_loot.index(k) for k in SHINY)
          and max(shop_rows.index(k) for k in NORMAL) < min(shop_rows.index(k) for k in SHINY), (loot_order, inv_loot, shop_rows))

    # 강화창 기본 정렬 등급순
    ev("(() => { const E = __SLIME__.Engine; E.debug.giveStick(); E.debug.warp('town', 218); })()"); page.wait_for_timeout(250)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(200)
    page.click('#forge-type-weapon'); page.wait_for_timeout(220)
    sorts = page.locator('#forge-sorts [data-sort]').all_inner_texts()
    on0 = ev("document.querySelector('#forge-sorts [data-sort=rarity]').classList.contains('on') && document.querySelector('#forge-sorts [data-sort=rarity]').getAttribute('aria-pressed') === 'true'")
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)
    check('강화창 무기 목록 기본 정렬 = 등급순(on · aria-pressed)', sorts == ['등급순', '강화순', '획득순'] and on0, (sorts, on0))

    # 라운드 14p — 강화 시스템 전면 개편 (라이브 실측)
    ev("""(() => { const E = __SLIME__.Engine; const s = E.getState(); const w = s.weapons[0]; E.debug.setEnh(w.uid, 9); s.stones.common = 15; s.items.protect_1 = 3; E.save(); E.debug.warp('town', 218); })()"""); page.wait_for_timeout(220)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(200)
    page.click('#forge-type-weapon'); page.wait_for_timeout(200)
    page.click('[data-pick-uid]'); page.wait_for_timeout(140)
    page.click('#btn-pick-go'); page.wait_for_timeout(220)
    lcomp = page.inner_text('#enh-compare'); lprob = page.inner_text('.m-enhgrid'); lmats = page.locator('#enh2-stone').text_content()
    lprot = page.inner_text('#enh2-protect-box')
    check('라이브 14p 무기 강화창 — 막대기 ★ · 현재 강화 : +9 · 추가 공격력 증가율 +108.0% → +125.0% · 성공 50.0%/실패 45.0%/파괴 5.0% · 필요 강화석 10개 · 보유 15개 · 보유 3장·필요 1장 + 파괴 방지권 사용 체크박스',
          page.inner_text('#enh-title') == '막대기 ★' and page.inner_text('#enh-cur') == '현재 강화 : +9'
          and '추가 공격력 증가율 +108.0%' in lcomp and '추가 공격력 증가율 +125.0%' in lcomp
          and all(k in lprob for k in ['50.0%', '45.0%', '5.0%']) and '필요 강화석 : 10개' in lmats and '보유 강화석 : 15개' in lmats
          and '보유 3장 · 필요 1장' in lprot and page.locator('#enh-protect').count() == 1,
          (page.inner_text('#enh-title'), lcomp.replace('\n', ' / '), lprob.replace('\n', ' '), lmats))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    mathp = json.loads(ev("""JSON.stringify((() => { const C = SL.CFG, E = C.Enhance; const r4 = x => Number(x.toFixed(4)); return {
      max: E.MAX, s30: [E.successRate(30), E.failRate(30), E.destroyRate(30)], atk30: E.atkGrowth(30), atk1: E.atkGrowth(1),
      stick: [E.weaponAtk(5, 5), E.weaponAtk(5, 10), E.weaponAtk(5, 30)], stickDisp: [C.Fmt.fixed1(E.weaponAtk(5, 10)), C.Fmt.fixed1(E.weaponAtk(5, 30))],
      costRare15: E.stoneCost(15, E.gradeMult(3)), cost30: E.stoneCost(30, 1), mults: [1,2,3,4,5].map(k => E.gradeMult(k)),
      hp30: C.Fmt.fixed1(E.addHp(30, 30)), helm30: C.Fmt.fixed1(E.addHp(10, 30)), pants30: C.Fmt.fixed1(E.addHp(20, 30)),
      sneak30: C.Fmt.fixed1(E.moveSpeedPct(5, 30)), shield30: E.shieldPct(20, 30), shieldCap: E.shieldPct(75, 30),
      burn30: r4(E.burnGrowth(30)), poison30: r4(E.poisonGrowth(30)), freeze30: r4(E.freezeGrowth(30)),
      stun: [r4(E.stunGrowth(1)), r4(E.stunDuration(1, 30))], need: [C.PROTECT.need(6), C.PROTECT.need(11), C.PROTECT.need(21), C.PROTECT.need(30)],
      takeLow: C.PROTECT.take({ protect_1: 1, protect_2: 2 }, 1, 2), critCap: [C.PLAYER.critCap, C.PLAYER.critMult] }; })())"""))
    want_math = {'max': 30, 's30': [5, 60, 35], 'atk30': 1505, 'atk1': 8, 'stick': [7.5, 11.25, 80.25], 'stickDisp': ['11.3', '80.3'],
                 'costRare15': 63, 'cost30': 117, 'mults': [1, 2, 3, 5, 8], 'hp30': '41.0', 'helm30': '13.7', 'pants30': '27.4',
                 'sneak30': '16.7', 'shield30': 34.7, 'shieldCap': 80, 'burn30': 7.35, 'poison30': 7.35, 'freeze30': 5.01,
                 'stun': [0.05, 2.035], 'need': [1, 2, 4, 5], 'takeLow': ['protect_1', 'protect_2'], 'critCap': [30, 5]}
    check('라이브 14p 수학 — 최대 +30 · +30 5/60/35 · ATK +1 8%/+30 1505% · 막대기 +5 7.5/+10 11.25(11.3)/+30 80.25(80.3) · ★★★ +15 63개 · 배율 1/2/3/5/8 · 조끼 41.0/안전모 13.7/바지 27.4 · 운동화 16.7 · 보호막 34.7(상한 80) · 화상·맹독 7.35 · 빙화 5.01 · 기절 0.05%p/2.035초 · 방지권 1/2/4/5장·낮은 등급 우선 · 치명 30%/×5',
          mathp == want_math, mathp)

    # 정원형 보호막 (키 32px — 중심 footY-16 · 반지름 19~20)
    ev("__SLIME__.Engine.debug.warp('town', 250)"); page.wait_for_timeout(900)
    ev("(() => { SL.Engine.P.shieldUntil = Date.now() + 30000; SL.Engine.rt.shieldUntil = Date.now() + 30000; })()"); page.wait_for_timeout(200)
    bub = json.loads(ev("JSON.stringify((() => { const g = SL.Render.shieldBubbleGeom(SL.Engine.P, 0.25); const E = SL.Engine; return { g, footY: Math.round(E.P.y), active: E.shieldActive() }; })())"))
    g = bub['g']
    check('정원형 보호막(14o · 키 32px): 중심 footY-16 · 반지름 19~20 · 활성', bub['active'] is True and abs(g['cy'] - (bub['footY'] - 16)) <= 1 and 19 <= g['r'] <= 20, bub)
    ev("SL.Engine.P.shieldUntil = 0; SL.Engine.rt.shieldUntil = 0;")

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
    ok_shop = ev("document.getElementById('modal-title').textContent") == '포탈지기 스누즈' and '초록샘 마을 귀환서' in page.inner_text('#modal-body')
    page.click('[data-buy="scroll"]'); page.wait_for_timeout(180)
    sB = st()
    page.click('#shop-close-btn'); page.wait_for_timeout(150); adv(); page.wait_for_timeout(100)
    page.keyboard.down('d')
    for _ in range(60):
        page.wait_for_timeout(80)
        if st()['map'] == 'meadow': break
    page.keyboard.up('d')
    check('스누즈 구매창(10G) → 구매 후 자동 대화 해제 · 마을 포탈을 그대로 지나 초원 이동', ok_shop and sB['flags']['scrollBoughtOnce'] is True and st()['map'] == 'meadow' and not ev("!!__SLIME__.UI.getDialogue()"), (ok_shop, sB['flags'].get('scrollBoughtOnce'), st()['map']))

    # 10분 자동 로그아웃 (라이브) — 9:59 유지 · 10:01 타이틀
    ev("""(() => { const E = __SLIME__.Engine; E.debug.warp('town', 218); const s = E.getState(); s.player.gold = 777; E.save(); })()"""); page.wait_for_timeout(250)
    ev("window.__realDateNow = Date.now; window.__T = Date.now(); Date.now = () => window.__T;")
    ev("window.dispatchEvent(new Event('blur'))")
    since1 = ev("__SLIME__.UI.awayGuard.since() === window.__T && __SLIME__.UI.awayGuard.since() != null")
    ev("window.__T += 599000; window.dispatchEvent(new Event('focus'))")
    keep = json.loads(ev("JSON.stringify({ screen: __SLIME__.UI.screen(), map: SL.Engine.getState().player.map, gold: SL.Engine.getState().player.gold, since: __SLIME__.UI.awayGuard.since() })"))
    ev("window.dispatchEvent(new Event('blur'))"); ev("window.__T += 601000; window.dispatchEvent(new Event('focus'))"); page.wait_for_timeout(250)
    out = json.loads(ev("""JSON.stringify((() => { const s = SL.Engine.getState(); return { screen: __SLIME__.UI.screen(), titleHidden: document.getElementById('title-screen').classList.contains('hidden'),
      gold: s.player.gold, bgm: SL.Audio.getBgmState().playing, am: document.getElementById('auth-msg').textContent, cont: !document.getElementById('btn-continue').disabled,
      toast: [...document.querySelectorAll('#toast-wrap .toast')].some(t => t.textContent.indexOf('10분 이상 자리를 비워 자동 로그아웃되었습니다.') >= 0) }; })())"""))
    ev("Date.now = window.__realDateNow; delete window.__realDateNow;")
    check('라이브 10분 자동 로그아웃(14o): blur → 9분 59초 focus 유지(game·gold 777) · 다시 blur → 10분 01초 focus → 세이브 저장(gold 777) · BGM 정지 · 타이틀 복귀 · 안내 토스트/auth-msg · 이어하기 활성',
          since1 and keep == {'screen': 'game', 'map': 'town', 'gold': 777, 'since': None}
          and out['screen'] == 'title' and out['titleHidden'] is False and out['gold'] == 777 and out['bgm'] is False and out['cont'] is True
          and out['toast'] is True and out['am'] == '10분 이상 자리를 비워 자동 로그아웃되었습니다.', (since1, keep, out))

    # HP=0 사망 버그 (라이브): 이어하기 → 치명타 투사체 2개 → 사망 · 카운트다운 · 부활
    page.click('#btn-continue'); page.wait_for_timeout(500)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.warp('swamp', 380)"); page.wait_for_timeout(500)
    errn = len(errs)
    ev("""(() => { const E = __SLIME__.Engine; E.debug.setHp(1); E.rt.projectiles.length = 0;
        E.rt.projectiles.push({x: E.P.x - 160, y: 200, vx: 0, vy: 0, w: 9, h: 5, dmg: 12, life: 9, kind: 'spike'});
        E.rt.projectiles.push({x: E.P.x, y: 200, vx: 0, vy: 0, w: 9, h: 5, dmg: 12, life: 9, kind: 'spike'}); })()""")
    page.wait_for_timeout(500)
    sD = st()
    page.screenshot(path=f'{SHOTS}/live_03_death.png')
    ev("JSON.stringify(SL.Engine.debug.advanceDeath(10))"); page.wait_for_timeout(400)
    sR = st()
    check('HP=0 사망 버그 수정(라이브): 투사체 2개 치명타 → 사망 진입 · 콘솔 에러 0 · 부활(초록샘 마을 x=44 · HP 100)',
          sD['hp'] == 0 and sD['death'] is not None and len(errs) == errn and sR['map'] == 'town' and sR['death'] is None and sR['hp'] == 100 and abs(sR['x'] - 44) < 1,
          (sR['x'], sD['death'] and sD['death']['phase'], sR['map'], sR['hp'], errs[errn:]))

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
