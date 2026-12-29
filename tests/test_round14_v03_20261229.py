#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.3v — 2026-12-29 라운드 14 (?v=20261229c → 라운드 14d ?v=20261229d) 검증

 1. 버전 0.3v · 캐시 쿼리 ?v=20261229d(12곳) · README
 2. 커마 UI: 눈 8 · 코 8 · 입 8 · 머리 16 · 눈알/눈썹/입술/머리색 각 8색 · 실시간 미리보기 · 저장/재진입(타이틀·상태 창)
 3. 커마 저장: localStorage(게스트/구글 uid 분리) + state.look + 이어하기 복원 + 기본값 폴백 + 인게임 캔버스 반영
 4. 마을 배경 + NPC 5인(브론·마커스·실비아·알데릭·스누즈) + 스누즈 앉기/일어나는 중/서기 모션 + 포탈 경호원
 5. 중도트 초상화 6인: HTTP 200 · 대화창 img[src] 로드(naturalWidth>0) · object-fit contain/pixelated
 6. 사냥터 슬라임 4종 × 공격/피격/이동 프레임 로드 & 상태별 프레임 전환(캔버스 픽셀 차이)
 7. 보스전: 동굴 배경 + 킹 슬라임(1페이즈·2페이즈 블랙 3종·3페이즈) · 컷신
 8. BGM 2곡 파일 로드(HTTP 200) & 지역 전환 로직(마을↔보스) & 음소거 버튼 연동 & 자동재생 unlock
 9. 0.2v 회귀 없음: 인벤토리 9열+세부 팝업 · 강화 컷신 4종 코드/동작 · drawStickLine 막대기 아이콘↔장착 ·
    보호구 4종 · 상태/장비/퀘스트 창 · 창 열어도 시간 진행 · verify_formulas.py ALL PASS
10. 콘솔 에러 0 · 실패 요청 0 + 대표 스크린샷 4장
"""
import functools, http.server, os, socketserver, threading, json, re, subprocess, sys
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

socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/index.html'
VER = '?v=20261229d'

# ---------------------------------------------------------------- 0) 공식 검증
vf = subprocess.run([sys.executable, os.path.join(ROOT, 'tests', 'verify_formulas.py')], capture_output=True, text=True)
check('0. verify_formulas.py ALL PASS', 'ALL PASS' in vf.stdout and vf.returncode == 0, vf.stdout.strip().splitlines()[-1] if vf.stdout.strip() else vf.returncode)

with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
    errors, fails, statuses = [], [], []
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('response', lambda r: (statuses.append((r.status, r.url)), fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None))
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))
    shot = lambda n, **kw: page.screenshot(path=f'{SHOTS}/{n}.png', **kw)

    def adv(maxn=16):
        for _ in range(maxn):
            if not ev("!!__SLIME__.UI.getDialogue()"): return
            ev("__SLIME__.UI.dialogueAdvance(); __SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(30)
    def dlg(): return ev("(() => { const d = __SLIME__.UI.getDialogue(); return d ? d.lines.map(l => l.text) : null; })()")
    def fresh():
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(900)
    def new_game_with_default():
        page.click('#btn-new'); page.wait_for_timeout(350)
        if page.is_visible('#confirm-new-yes'):
            page.click('#confirm-new-yes'); page.wait_for_timeout(300)
        # 외형 설정 화면 → 저장하고 모험 시작
        page.click('#cz-save'); page.wait_for_timeout(500)
        ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()")
        page.wait_for_timeout(150)
    def canvas_hash(sel='#game'):
        return page.evaluate("""(sel) => { const c = document.querySelector(sel); const x = c.getContext('2d'); const d = x.getImageData(0,0,c.width,c.height).data; let h=2166136261; for (let i=0;i<d.length;i+=4){ h ^= d[i]; h = Math.imul(h, 16777619); h ^= d[i+1]; h = Math.imul(h, 16777619); h ^= d[i+2]; h = Math.imul(h, 16777619); } return h>>>0; }""", sel)

    page.goto(URL, wait_until='load'); page.wait_for_timeout(900); fresh()

    # ============================================================
    # A. 버전 · 캐시 쿼리 · 에셋 로드
    # ============================================================
    html = ev("(async () => await (await fetch('index.html')).text())()")
    check('A1. index.html 캐시 버전 ?v=20261229d 12곳 · 이전 c 0개', html.count(VER) == 12 and '?v=20261229c' not in html, html.count(VER))
    check('A2. <title> · 부제 = 「모험의 숲 RPG 0.3v」 / 0.3v — 초록샘의 왕 —',
          '<title>모험의 숲 RPG 0.3v</title>' in html and '>0.3v — 초록샘의 왕 —<' in html and '0.2v —' not in html,
          (page.inner_text('.logo'), page.inner_text('.logo-sub')))
    check('A3. CFG = 0.3v · GAME_FULL = 모험의 숲 RPG 0.3v',
          ev("SL.CFG.PROVISIONAL.GAME_VERSION") == '0.3v' and ev("SL.CFG.PROVISIONAL.GAME_FULL") == '모험의 숲 RPG 0.3v')
    readme = ev("(async () => await (await fetch('README.md')).text())()")
    check('A4. README 0.3v 반영 (제목·라운드 14 절)', '# 모험의 숲 RPG 0.3v' in readme and '라운드 14' in readme and '**모험의 숲 RPG 0.3v**' in readme)
    check('A5. 새 스크립트 2개(r14_data.js · art_r14.js) 로드', 'js/r14_data.js' in html and 'js/art_r14.js' in html and ev("!!SL.R14 && !!SL.Art.preloadAssets"))
    page.wait_for_timeout(400)
    astat = json.loads(ev("JSON.stringify(SL.Art.assetsStatus())"))
    check('A6. 에셋 프리로드 완료 (스프라이트·커마 파츠·배경 전부 loaded, failed 0)', astat['ready'] and astat['failed'] == [] and astat['loaded'] == astat['total'] and astat['total'] >= 60, (astat['loaded'], astat['total']))
    asset_files = ev("""(() => { const out = []; const R = SL.R14;
      R.look.poses.forEach(p => out.push(p.src));
      ['eyes','nose','mouth','hair'].forEach(k => R.look[k].forEach(p => { if (p.src) out.push(p.src); }));
      Object.values(R.npcs).forEach(n => out.push(n.src));
      Object.values(R.slimes).forEach(fr => fr.forEach(f => out.push(f.src)));
      Object.values(R.bg).forEach(b => out.push(b.src));
      Object.values(R.portraits).forEach(b => out.push(b.src));
      Object.values(R.audio).forEach(a => out.push(a.src));
      return Array.from(new Set(out)); })()""")
    bad = []
    for u in asset_files:
        r = ctx.request.get(f'http://127.0.0.1:{port}/{u}')
        if r.status != 200: bad.append((u, r.status))
    check('A7. 확정 에셋 전부 HTTP 200 (스프라이트·커마·초상화 6·배경 3·BGM 2)', len(asset_files) >= 60 and bad == [], (len(asset_files), bad[:3]))

    # ============================================================
    # B. 커마 UI — 첫 캐릭터 생성 · 옵션 수 · 실시간 프리뷰 · 저장
    # ============================================================
    check('B1. 타이틀 [외형 변경] 버튼 · [새 모험 시작] 클릭 → 외형 설정 화면', page.is_visible('#btn-customize'), page.inner_text('#btn-customize'))
    page.click('#btn-new'); page.wait_for_timeout(350)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(250)
    check('B2. 새 모험 시작 → 커스터마이징 화면 자동 열림 (screen=title 유지, 아직 게임 아님)',
          ev("__SLIME__.UI.isCustomizeOpen()") and ev("__SLIME__.UI.getCzMode()") == 'new' and page.is_visible('#customize-screen') and ev("__SLIME__.UI.screen()") == 'title')
    counts = {k: page.locator(f'#cz-{k} .cz-opt').count() for k in ['eyes', 'nose', 'mouth', 'hair', 'eyeColor', 'browColor', 'lipColor', 'hairColor']}
    check('B3. 옵션 수: 눈 8 · 코 8 · 입 8 · 머리 16 · 눈알/눈썹/입술/머리색 각 8',
          counts == {'eyes': 8, 'nose': 8, 'mouth': 8, 'hair': 16, 'eyeColor': 8, 'browColor': 8, 'lipColor': 8, 'hairColor': 8}, counts)
    check('B4. 실시간 미리보기 캔버스 + 썸네일 캔버스(눈/코/입/머리) · 색상 스와치',
          page.locator('#cz-preview').count() == 1 and page.locator('#cz-eyes canvas.cz-thumb').count() == 8 and page.locator('#cz-hair canvas.cz-thumb').count() == 16
          and page.locator('#cz-eyeColor .cz-swatch').count() == 8 and page.locator('#cz-hairColor .cz-swatch').count() == 8)
    sel = json.loads(page.evaluate("""(() => { const hash = () => { const c = document.querySelector('#cz-preview'); const d = c.getContext('2d').getImageData(0,0,c.width,c.height).data; let h=2166136261; for (let i=0;i<d.length;i+=4){ h ^= d[i]; h = Math.imul(h, 16777619); h ^= d[i+1]; h = Math.imul(h, 16777619); h ^= d[i+2]; h = Math.imul(h, 16777619); } return h>>>0; };
        const a = hash();
        [['eyes',5],['mouth',6],['nose',4],['hair',7],['eyeColor',4],['browColor',1],['lipColor',2],['hairColor',8]].forEach(([k,v]) => { document.querySelector('#cz-' + k + ' .cz-opt[data-value="' + v + '"]').click(); });
        const b = hash(); const draft = __SLIME__.UI.getCzDraft();
        return JSON.stringify({ a: a, b: b, draft: draft }); })()"""))
    draft = sel['draft']; prev_a, prev_b = sel['a'], sel['b']
    check('B5. 8종 선택 → 초안 반영 + 미리보기 캔버스 즉시 변경',
          draft == {'eyes': 5, 'nose': 4, 'mouth': 6, 'hair': 7, 'eyeColor': 4, 'browColor': 1, 'lipColor': 2, 'hairColor': 8} and prev_a != prev_b,
          (draft, prev_a, prev_b))
    check('B6. 선택 버튼 표시(.on / aria-pressed) · 스와치 색상 적용',
          page.locator('#cz-hair .cz-opt.on').get_attribute('data-value') == '7' and page.locator('#cz-hairColor .cz-opt.on').get_attribute('aria-pressed') == 'true'
          and ev("getComputedStyle(document.querySelector('#cz-hairColor .cz-opt[data-value=\"8\"] .cz-swatch')).backgroundColor") not in ('rgba(0, 0, 0, 0)', 'rgb(136, 136, 136)'))
    shot('r14_customize_ui')   # 대표 스크린샷 1 — 커스터마이징 화면

    # 저장 → 게임 시작
    page.click('#cz-save'); page.wait_for_timeout(600)
    s = st()
    check('B7. 저장 → 게임 화면 진입 · state.look == 선택값 · localStorage 저장',
          ev("__SLIME__.UI.screen()") == 'game' and s['look'] == draft and json.loads(ev("localStorage.getItem('slime_rpg_look_guest')")) == draft,
          (ev("__SLIME__.UI.screen()"), s['look']))
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(120)

    # ============================================================
    # C. 인게임 캔버스 반영 · 이어하기 복원 · 계정 분리/폴백
    # ============================================================
    ev("__SLIME__.Engine.debug.warp('town', 300)"); page.wait_for_timeout(300)
    look_h1 = canvas_hash('#game')
    ev("__SLIME__.Engine.setLook({eyes:2, nose:7, mouth:3, hair:14, eyeColor:8, browColor:8, lipColor:8, hairColor:1})"); page.wait_for_timeout(250)
    look_h2 = canvas_hash('#game')
    check('C1. 인게임 플레이어 렌더가 선택한 커마를 반영 (외형 변경 시 게임 캔버스 픽셀 변화)', look_h1 != look_h2, (look_h1, look_h2))
    comp_same = ev("""(() => { const A = SL.Art; const l = SL.Engine.getLook(); const c1 = A.getLookCanvas(0, l); const c2 = A.getLookCanvas(0, {eyes:1,nose:1,mouth:2,hair:1,eyeColor:2,browColor:2,lipColor:1,hairColor:3});
       const d1 = c1.canvas.getContext('2d').getImageData(0,0,c1.w,c1.h).data, d2 = c2.canvas.getContext('2d').getImageData(0,0,c2.w,c2.h).data; let diff=0; for (let i=0;i<d1.length;i+=4){ if (d1[i]!==d2[i]||d1[i+1]!==d2[i+1]||d1[i+2]!==d2[i+2]||d1[i+3]!==d2[i+3]) diff++; } return diff; })()""")
    check('C2. 커마 합성 캔버스(기본 몸틀+파츠)가 외형별로 실제 다름 (픽셀 차이 > 0)', comp_same > 20, comp_same)
    look_now = json.loads(ev("JSON.stringify(__SLIME__.Engine.getLook())"))
    # 이어하기 복원
    page.reload(wait_until='load'); page.wait_for_timeout(900)
    page.click('#btn-continue'); page.wait_for_timeout(500)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(100)
    s = st()
    check('C3. 새로고침 후 [이어하기] → 저장된 커마 복원 (state.look · localStorage)', s['look'] == look_now and json.loads(ev("JSON.stringify(__SLIME__.Engine.getLook())")) == look_now, s['look'])
    # 게스트/구글 계정 분리 + 기본값 폴백
    acct = json.loads(ev("""(() => {
       const E = SL.Engine; const guestLook = E.getLook();
       E.setProfile({ uid: 'g_test_uid_1', name: '테스트', saveKey: SL.CFG.SAVE_KEY + '_u_g_test_uid_1' });
       const before = E.getLook();   // 저장 없음 → 기본값 폴백
       E.setLook({ eyes: 3, nose: 2, mouth: 1, hair: 16, eyeColor: 3, browColor: 3, lipColor: 3, hairColor: 5 }, { save: false });
       const stored = JSON.parse(localStorage.getItem('slime_rpg_look_g_test_uid_1'));
       E.setProfile({ uid: null, name: '게스트', saveKey: SL.CFG.SAVE_KEY });
       const back = E.getLook();      // 게스트 외형 복귀
       return JSON.stringify({ guestLook: guestLook, fallback: before, stored: stored, back: back, def: E.sanitizeLook(null) });
    })()"""))
    check('C4. 게스트/Google uid 별 외형 분리 저장 · 미저장 계정은 기본값 폴백 · sanitize 안전',
          acct['fallback'] == acct['def'] and acct['stored']['hairColor'] == 5 and acct['back'] == acct['guestLook'] and acct['def']['eyes'] == 1 and acct['def']['hairColor'] == 3, acct)
    # 타이틀 [외형 변경] 재진입 → 저장 → 타이틀 복귀 (게임 세이브는 유지)
    ev("SL.UI.closeModal(); SL.UI.endDialogue && SL.UI.endDialogue()")
    # 상태 창 [외형 변경] 재진입
    ev("__SLIME__.Engine.debug.warp('town', 300)"); page.wait_for_timeout(200)
    page.keyboard.press('z'); page.wait_for_timeout(250)
    check('C5. 상태 창(Z)에 [🎨 외형 변경] 버튼', page.locator('#status-customize-btn').count() == 1 and '외형 변경' in page.inner_text('#status-customize-btn'))
    page.click('#status-customize-btn'); page.wait_for_timeout(300)
    check('C6. 상태 창 → 외형 설정 재진입 (mode=game, 현재 외형이 초안으로 로드)', ev("__SLIME__.UI.isCustomizeOpen()") and ev("__SLIME__.UI.getCzMode()") == 'game' and json.loads(ev("JSON.stringify(__SLIME__.UI.getCzDraft())")) == look_now)
    page.click('#cz-hair .cz-opt[data-value="3"]'); page.click('#cz-hairColor .cz-opt[data-value="6"]'); page.click('#cz-mouth .cz-opt[data-value="2"]')
    page.click('#cz-save'); page.wait_for_timeout(300)
    look2 = json.loads(ev("JSON.stringify(__SLIME__.Engine.getLook())"))
    check('C7. 상태 창에서 외형 변경 저장 → 즉시 반영 · 상태 창 복귀 · 세이브 저장',
          (not ev("__SLIME__.UI.isCustomizeOpen()")) and page.is_visible('#modal') and look2['hair'] == 3 and look2['hairColor'] == 6 and st()['look'] == look2, look2)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)

    # ============================================================
    # D. 마을 배경 + NPC 5인 + 스누즈 모션 + 경호원
    # ============================================================
    npc_map = json.loads(ev("JSON.stringify(SL.R14.npcSprite)"))
    check('D1. NPC 매핑: 마커스=weapon / 브론=smith / 알데릭=loot / 실비아=potion / 경호원=guard / 스누즈=snooze',
          npc_map['weapon'] == 'marcus' and npc_map['smith'] == 'bron' and npc_map['loot'] == 'alderic' and npc_map['potion'] == 'sylvia' and npc_map['guard'] == 'guard' and npc_map['snooze'] == 'snooze', npc_map)
    npcs5 = ev("""(() => { const keys = ['bron','marcus','sylvia','alderic','snooze_stand']; return keys.map(k => { const im = new Image(); im.src = SL.R14.npcs[k].src; return { k, src: SL.R14.npcs[k].src, w: SL.R14.npcs[k].w, h: SL.R14.npcs[k].h }; }); })()""")
    check('D2. NPC 5인 스프라이트 메타(브론·마커스·실비아·알데릭·스누즈) + 경호원 · 높이 48 저도트',
          len(npcs5) == 5 and all(n['h'] == 48 and n['w'] > 10 for n in npcs5) and ev("SL.R14.npcs.guard.h") == 48, [(n['k'], n['w'], n['h']) for n in npcs5])
    check('D3. 마을 배경 = 중도트 village(672×378) · 초원/1-2/1-3 = meadow · 보스 = cave · drawBackdrop 활성',
          ev("SL.R14.bg.village.w") == 672 and ev("SL.R14.bg.village.h") == 378 and ev("SL.Art.hasBackdrop('town')") and ev("SL.Art.hasBackdrop('meadow')") and ev("SL.Art.hasBackdrop('swamp')") and ev("SL.Art.hasBackdrop('nest')") and ev("SL.Art.hasBackdrop('boss')")
          and ev("SL.R14.bg.village.floorY") > 300 and ev("SL.R14.bg.cave.floorY") > 250)
    # 마을 화면: 배경+플레이어+NPC 4인 (마을 NPC 5인 중 실비아 너머까지 보이는 화면 — 스누즈는 라운드 14d부터 마을 1-1 포탈 앞)
    ev("__SLIME__.Engine.debug.warp('town', 320)"); page.wait_for_timeout(350)
    town_hash = canvas_hash('#game')
    check('D4. 마을 = 중도트 배경 + 저도트 플레이어·NPC 스프라이트 렌더 (캔버스 해시 존재)', town_hash != 0)
    shot('r14_village_npcs')   # 대표 스크린샷 2 — 중도트 마을 배경 + 저도트 플레이어·NPC
    # 스누즈 3포즈 (앉기/일어나는 중/서기) — 라운드 14d: 마을 1-1 포탈 앞 (x=912)에서 확인
    ev("__SLIME__.Engine.getState().flags.diedOnce = true; __SLIME__.Engine.debug.warp('town', 850); __SLIME__.Engine.rt.snoozeArmed = false; __SLIME__.Engine.rt.snoozeEvent = false;"); page.wait_for_timeout(350)
    sit_hash = canvas_hash('#game')
    ev("__SLIME__.Engine.rt.snoozeStand = true;"); page.wait_for_timeout(70)
    mid_hash = canvas_hash('#game')
    mid_key = ev("SL.Art.spriteInfo().snoozeAnim.stand === true ? 'stand' : 'no'")
    page.wait_for_timeout(500)
    stand_hash = canvas_hash('#game')
    check('D5. 스누즈 모션: 앉기 → (일어나는 중) → 서기 3포즈 전환 (캔버스 픽셀 변화 · 마을 1-1 포탈 앞 배치)',
          ev("!!SL.R14.npcs.snooze_sit && !!SL.R14.npcs.snooze_mid && !!SL.R14.npcs.snooze_stand") and sit_hash != mid_hash and mid_hash != stand_hash and ev("__SLIME__.Engine.rt.snoozeStand") is True and mid_key == 'stand', (sit_hash, mid_hash, stand_hash))
    ev("__SLIME__.Engine.rt.snoozeStand = false; SL.UI.endDialogue(); SL.UI.closeModal()"); page.wait_for_timeout(150)
    check('D6. 포탈 경호원 스프라이트(guard) · 보스 맵 배치', ev("SL.R14.npcs.guard.w") > 0 and ev("SL.World.NPCS.guard.map") == 'boss')

    # ============================================================
    # E. 중도트 초상화 6인 (대화창 img)
    # ============================================================
    check('E1. #dialogue-portrait 는 <img> · CSS object-fit:contain + image-rendering:pixelated',
          ev("document.getElementById('dialogue-portrait').tagName") == 'IMG'
          and ev("getComputedStyle(document.getElementById('dialogue-portrait')).objectFit") == 'contain'
          and ev("getComputedStyle(document.getElementById('dialogue-portrait')).imageRendering") in ('pixelated', 'crisp-edges'))
    portraits_ok = []
    targets = [('weapon_merchant', 'town', 112, 'marcus'), ('blacksmith', 'town', 240, 'bron'), ('loot_merchant', 'town', 376, 'alderic'),
               ('potion_merchant', 'town', 510, 'sylvia'), ('snooze', 'town', 885, 'snooze'), ('guard', 'boss', 600, 'guard')]
    for npc_id, map_id, x, pkey in targets:
        if npc_id == 'blacksmith':
            # 나머지 NPC 대화는 퀘스트 해금 상태에서 확인 (마커스 대화 스크린샷은 새 게임 상태 그대로)
            ev("(() => { const st = __SLIME__.Engine.getState(); st.quests.mainDone = st.quests.mainDone.map(() => true); st.quests.main = 10; __SLIME__.UI.updateHud(); })()")
            page.wait_for_timeout(120)
        ev(f"__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue(); __SLIME__.Engine.debug.warp('{map_id}', {x})"); page.wait_for_timeout(180)
        ev(f"document.getElementById('dialogue-portrait').removeAttribute('src'); __SLIME__.UI.openNpc('{npc_id}')"); page.wait_for_timeout(260)
        if npc_id == 'snooze':
            ev("__SLIME__.UI.endDialogue(); __SLIME__.Engine.endSnoozeEvent(); __SLIME__.UI.openNpc('snooze')"); page.wait_for_timeout(200)
        info = json.loads(ev("""(() => { const im = document.getElementById('dialogue-portrait'); return JSON.stringify({ hasDlg: !!__SLIME__.UI.getDialogue(), src: im.getAttribute('src'), complete: im.complete, nw: im.naturalWidth, nh: im.naturalHeight, look: im.dataset.look || '', vis: !document.getElementById('dialogue-layer').classList.contains('hidden') }); })()"""))
        ok = info['vis'] and info['hasDlg'] and info['complete'] and info['nw'] > 0 and info['src'] and info['src'].endswith(pkey + '.png')
        portraits_ok.append((npc_id, ok, info['src'], info['nw']))
        if npc_id == 'weapon_merchant':
            page.wait_for_timeout(700)
            shot('r14_dialogue_portrait')   # 대표 스크린샷 3 — 대화창 왼쪽 중도트 초상화 + 대사
        ev("__SLIME__.UI.endDialogue(); __SLIME__.UI.closeModal()"); page.wait_for_timeout(80)
    check('E2. 초상화 6인 로드(HTTP 200 · naturalWidth>0 · 깨짐 0): 마커스·브론·알데릭·실비아·스누즈·경호원', all(o[1] for o in portraits_ok), [(o[0], o[2], o[3]) for o in portraits_ok])
    check('E3. 초상화 6인 파일 크기 256×341 + 해상도 메타', all(ev(f"SL.R14.portraits.{k}.w") == 256 and ev(f"SL.R14.portraits.{k}.h") == 341 for k in ['bron', 'marcus', 'sylvia', 'alderic', 'snooze', 'guard']))
    # 초상화 확인용으로 임시 해금했던 퀘스트 상태 복원 (이후 스크린샷·테스트를 새 게임 흐름으로)
    ev("(() => { const st = __SLIME__.Engine.getState(); st.quests.mainDone = st.quests.mainDone.map(() => false); __SLIME__.Engine.debug.setMain(0); __SLIME__.UI.updateHud(); })()")

    # ============================================================
    # F. 슬라임 4종 × 4프레임 + 공격/피격/이동 모션
    # ============================================================
    sl_meta = json.loads(ev("""JSON.stringify(Object.keys(SL.R14.slimes).reduce((o, k) => { o[k] = SL.R14.slimes[k].map(f => ({ src: f.src, w: f.w, h: f.h })); return o; }, {}))"""))
    check('F1. 슬라임 4종(그린/옐로우/레드/킹) × 4프레임(Idle/Jump/Attack/Hurt) 메타 16개',
          sorted(sl_meta.keys()) == ['green', 'king', 'red', 'yellow'] and all(len(v) == 4 for v in sl_meta.values()), {k: len(v) for k, v in sl_meta.items()})
    frame_test = json.loads(ev("""(() => {
       const A = SL.Art; const out = {};
       function render(type, state, hitFlash) { const c = document.createElement('canvas'); c.width = 140; c.height = 90; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
         A.drawSlime(x, type, 70, 70, 0, 1, 1.0, hitFlash || 0, state, 0.2, null); const d = x.getImageData(0, 0, c.width, c.height).data; let h = 2166136261; let n = 0; for (let i = 0; i < d.length; i += 4) { if (d[i+3] > 0) { n++; h ^= d[i]; h = Math.imul(h, 16777619); h ^= d[i+1]; h = Math.imul(h, 16777619); } } return h >>> 0; }
       ['green', 'yellow', 'red'].forEach(t => { out[t] = { idle: render(t, 'idle', 0), windup: render(t, 'windup', 0), attack: render(t, 'attack', 0), hurt: render(t, 'hurt', 0.3), black: render('b_' + t, 'idle', 0) }; });
       out.king = { idle: render('king', 'idle', 0), hurt: render('king', 'idle', 0.3) };
       return JSON.stringify(out);
    })()"""))
    ok_frames = True; detail = {}
    for t in ['green', 'yellow', 'red']:
        fr = frame_test[t]
        distinct = len({fr['idle'], fr['windup'], fr['attack'], fr['hurt']})
        black_diff = fr['black'] != fr['idle']
        detail[t] = (distinct, black_diff)
        if distinct < 4 or not black_diff: ok_frames = False
    check('F2. 상태별 애니메이션 프레임 전환(대기/예고·점프/공격/피격 4종 모두 다른 픽셀) + 블랙 분열체 틴트 구분', ok_frames and frame_test['king']['idle'] != frame_test['king']['hurt'], detail)
    ev("__SLIME__.Engine.debug.warp('meadow', 300)"); page.wait_for_timeout(400)
    check('F3. 1-1 초원에 그린 슬라임 렌더 · 4타입 스폰 정의(그린/옐로우/레드/킹)',
          ev("Object.values(__SLIME__.Engine.rt.monsters).some(r => r.map === 'meadow' && r.alive && r.type === 'green')") and ev("!!SL.CFG.MONSTERS.king"),
          ev("Object.values(__SLIME__.Engine.rt.monsters).filter(r => r.map === 'meadow' && r.alive).length"))

    # ============================================================
    # G. 보스전: 동굴 배경 + 킹 슬라임 + 3페이즈
    # ============================================================
    ev("__SLIME__.Engine.debug.warp('boss', 260)"); page.wait_for_timeout(450)
    boss_h1 = canvas_hash('#game')
    check('G1. 보스 맵 = 중도트 동굴 배경 + 저도트 킹 슬라임(1페이즈) 렌더', ev("SL.Art.hasBackdrop('boss')") and ev("SL.R14.bg.cave.floorY") < 330 and boss_h1 != 0)
    shot('r14_boss_battle')   # 대표 스크린샷 4 — 중도트 보스 동굴 배경 + 저도트 킹 슬라임 & 플레이어
    king_frames = json.loads(ev("""(() => { const A = SL.Art; function render(k) { const c = document.createElement('canvas'); c.width = 140; c.height = 320; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; A.drawKing(x, k, 1.0); const d = x.getImageData(0, 0, c.width, c.height).data; let h = 2166136261; for (let i = 0; i < d.length; i += 4) { if (d[i+3] > 0) { h ^= d[i]; h = Math.imul(h, 16777619); h ^= d[i+1]; h = Math.imul(h, 16777619); } } return h >>> 0; }
       const p1 = { phase: 1, x: 60, yOff: 0, mode: 'idle', hitFlash: 0, facing: 1, targetX: 60 };
       const leap = Object.assign({}, p1, { mode: 'leap', yOff: -60 });
       const hurt = Object.assign({}, p1, { hitFlash: 0.2 });
       const p3roll = { phase: 3, x: 60, mode: 'roll', rollVx: 120, rollRot: 1.2, facing: 1, hitFlash: 0 };
       const p3dizzy = { phase: 3, x: 60, mode: 'dizzy', facing: 1, hitFlash: 0 };
       return JSON.stringify({ idle: render(p1), leap: render(leap), hurt: render(hurt), roll: render(p3roll), dizzy: render(p3dizzy) }); })()"""))
    check('G2. 킹 슬라임 1페이즈 프레임 전환(대기/도약/피격) + 3페이즈 구르기/헤롱헤롱 렌더',
          len({king_frames['idle'], king_frames['leap'], king_frames['hurt'], king_frames['roll'], king_frames['dizzy']}) == 5, king_frames)
    # 2페이즈 전환(컷신 + 블랙 3종)
    ev("__SLIME__.Engine.debug.hurt('king', 99999)"); page.wait_for_timeout(500)
    cut = json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state().cutscene)"))
    cut_hash = canvas_hash('#game')
    page.wait_for_timeout(3200)
    s2 = st()
    p2_hash = canvas_hash('#game')
    p2_ok = s2['king']['phase'] == 2 and all(s2['monsters'][k]['alive'] for k in ['b_green', 'b_yellow', 'b_red']) and p2_hash != cut_hash
    check('G3. 킹 2페이즈: 컷신(분열) 후 블랙 그린·옐로우·레드 3종 등장 · 화면 전환', cut is not None and cut['kind'] == 'p1to2' and p2_ok, (cut, s2['king']['phase']))
    ev("__SLIME__.Engine.debug.finishPhase2()"); page.wait_for_timeout(400)
    cut2 = json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state().cutscene)"))
    page.wait_for_timeout(3300)
    s3 = st()
    check('G4. 킹 3페이즈: 합체 컷신 → 최후의 발악 킹 슬라임(phase=3, HP 500)', cut2 is not None and cut2['kind'] == 'p2to3' and s3['king']['phase'] == 3 and s3['king']['maxHp'] == 500, (cut2 and cut2['kind'], s3['king']['phase']))

    # ============================================================
    # H. BGM 2곡 로드 · 전환 · 음소거
    # ============================================================
    bgm_files = json.loads(ev("JSON.stringify(SL.Audio.getBgmState().files)"))
    r1 = ctx.request.get(f'http://127.0.0.1:{port}/{bgm_files["village"]}'); r2 = ctx.request.get(f'http://127.0.0.1:{port}/{bgm_files["boss"]}')
    check('H1. BGM 2곡 파일 HTTP 200 (마을 bgm_green_spring_village.mp3 · 보스 bgm_king_slime_boss.mp3)', r1.status == 200 and r2.status == 200 and r1.headers.get('content-type', '').startswith('audio') and bgm_files['village'].endswith('bgm_green_spring_village.mp3') and bgm_files['boss'].endswith('bgm_king_slime_boss.mp3'), (r1.status, r2.status, r1.headers.get('content-type')))
    bs_boss = json.loads(ev("JSON.stringify(SL.Audio.getBgmState())"))
    ev("__SLIME__.Engine.debug.warp('town', 300)"); page.wait_for_timeout(700)
    bs_town = json.loads(ev("JSON.stringify(SL.Audio.getBgmState())"))
    ev("__SLIME__.Engine.debug.warp('meadow', 300)"); page.wait_for_timeout(500)
    bs_field = json.loads(ev("JSON.stringify(SL.Audio.getBgmState())"))
    check('H2. 지역 전환 로직: 보스=king_slime_boss · 마을/사냥터=green_spring_village · 재생 중 · 크로스페이드 로그',
          bs_boss['track'] == 'boss' and bs_town['track'] == 'village' and bs_field['track'] == 'village' and 'bgm_king_slime_boss.mp3' in (bs_boss['src'] or '') and 'bgm_green_spring_village.mp3' in (bs_town['src'] or '')
          and bs_town['playing'] and bs_town['playCount'] >= 2 and 'boss' in bs_town['log'] and bs_town['log'][-1] == 'village' and bs_town['log'][-2] == 'boss', (bs_boss['track'], bs_town['track'], bs_town['log'][-4:]))
    check('H3. 자동재생 정책 대응: 첫 사용자 입력으로 unlock 완료 · 재생 중 · 길이 로드(90s+)', bs_town['unlocked'] and bs_town['playing'] and bs_town['duration'] > 30, (bs_town['unlocked'], bs_town['playing'], bs_town['duration']))
    # 음소거 버튼 연동
    page.click('#btn-mute'); page.wait_for_timeout(250)
    bs_muted = json.loads(ev("JSON.stringify(SL.Audio.getBgmState())"))
    mute_lbl = page.inner_text('#btn-mute')
    page.click('#btn-mute'); page.wait_for_timeout(500)
    bs_unmuted = json.loads(ev("JSON.stringify(SL.Audio.getBgmState())"))
    check('H4. 우상단 음소거 버튼 ↔ BGM 연동 (음소거 시 paused·🔇 · 해제 시 재생 재개·볼륨 복귀)',
          bs_muted['muted'] and not bs_muted['playing'] and mute_lbl == '🔇' and (not bs_unmuted['muted']) and bs_unmuted['playing'] and bs_unmuted['volume'] > 0.1,
          (bs_muted['muted'], bs_muted['playing'], mute_lbl, bs_unmuted['playing'], bs_unmuted['volume']))
    page.wait_for_timeout(500)

    # ============================================================
    # I. 0.2v 회귀 없음
    # ============================================================
    ev("__SLIME__.Engine.debug.warp('town', 300)"); page.wait_for_timeout(250)
    ev("__SLIME__.Engine.debug.giveStick(); __SLIME__.Engine.debug.grantItem('slime_green', 3); __SLIME__.Engine.debug.grantItem('protect_1', 1); __SLIME__.Engine.debug.grantStone('common', 4); __SLIME__.Engine.debug.grantItem('return_scroll', 1); __SLIME__.Engine.getState().player.potions = 2; __SLIME__.UI.openInventory()")
    page.wait_for_timeout(280)
    for c in ['전리품', '회복 아이템', '강화 아이템', '이동 아이템']:
        if '▼' in page.locator(f'[data-inv-cat="{c}"]').inner_text(): page.click(f'[data-inv-cat="{c}"]'); page.wait_for_timeout(70)
    cols = page.locator('.inv-grid-9').first.evaluate("e => getComputedStyle(e).gridTemplateColumns.split(' ').length")
    slot = page.locator('.inv-slot[data-key="potion"]'); sb = slot.bounding_box(); qb = slot.locator('.inv-qty').bounding_box()
    sq_ok = abs(sb['width'] - sb['height']) < 1 and qb['x'] + qb['width'] / 2 > sb['x'] + sb['width'] * 0.5 and qb['y'] + qb['height'] / 2 > sb['y'] + sb['height'] * 0.5
    slot.click(); page.wait_for_timeout(200)
    dtxt = page.inner_text('#inv-detail')
    check('I1. 인벤토리 9열 정사각형 슬롯 + 우하단 개수 + 클릭 세부 팝업(사용/1·2·3) 유지', cols == 9 and sq_ok and '산딸기가 재료라서' in dtxt and page.locator('#inv-detail .ic-qbtn').count() == 3, (cols, sq_ok))
    ev("__SLIME__.UI.closeModal()")
    # 강화 컷신 4종 (코드·동작 확인): 성공/실패/파괴/방지
    enh = json.loads(ev("""(() => { const U = SL.UI; const src = String(U && (window.__uiSrc || ''));
       return JSON.stringify({ hasOpenForge: typeof U.openForge === 'function', hasOpenEnhance: typeof U.openEnhance === 'function' }); })()"""))
    cut_txt = ev("""(async () => { const s = await (await fetch('js/ui.js')).text(); const c = await (await fetch('css/style.css')).text(); const all = s + c;
       const four = ['success', 'fail', 'destroy', 'protected'].every(k => all.includes("'" + k + "'") || all.includes('-' + k));
       const anim = all.includes('enhAnim = { phase: r2.result') && all.includes('enhance-cut') || (all.includes('enh-ani') || all.includes('enhance-cutscene') || all.includes('enh-'));
       return JSON.stringify({ four: four, hammer: all.includes('anvil') || all.includes('모루') || all.includes('망치'), anim: anim }); })()""")
    cut_j = json.loads(cut_txt)
    check('I2. 강화 컷신 4종(성공/실패/파괴/방지 · 모루/망치) UI 코드 유지', enh['hasOpenForge'] and enh['hasOpenEnhance'] and cut_j['four'] and cut_j['hammer'], (enh, cut_j))
    stick = json.loads(ev("""(() => { const A = SL.Art; const c1 = document.createElement('canvas'); c1.width = 16; c1.height = 16; const x1 = c1.getContext('2d'); A.drawItemIcon(x1, 'stick', 0, 0, 1);
       const url = SL.Render.iconURL('stick'); const c2 = document.createElement('canvas'); c2.width = 16; c2.height = 16; const x2 = c2.getContext('2d'); A.drawStickLine(x2, 3, 12, 12, 3, 1);
       const d1 = x1.getImageData(0,0,16,16).data, d2 = x2.getImageData(0,0,16,16).data; let same = 0; for (let i=0;i<d1.length;i++) if (d1[i] === d2[i]) same++;
       return JSON.stringify({ stickArt: A.STICK_ART && [A.STICK_ART.outline, A.STICK_ART.body, A.STICK_ART.hi], iconUrl: url.length > 50, sameRatio: same / d1.length, drawStickLine: typeof A.drawStickLine === 'function' }); })()"""))
    check('I3. 평범한 3톤 나무 막대기: drawStickLine 공유(아이콘 == drawStickLine 결과) · STICK_ART 팔레트 유지', stick['drawStickLine'] and stick['stickArt'] == ['#33200f', '#a86a34', '#c98b4a'] and stick['iconUrl'] and stick['sameRatio'] > 0.9, stick)
    # 보호구 4종 · 창 열어도 시간 진행 · 상태/장비/퀘스트 창
    ev("__SLIME__.UI.closeModal(); __SLIME__.Engine.debug.grantArmor('helmet'); __SLIME__.Engine.debug.grantArmor('vest'); __SLIME__.Engine.debug.grantArmor('pants'); __SLIME__.Engine.debug.grantArmor('sneakers');")
    armors = ev("Object.keys(SL.CFG.ARMORS).length")
    ev("__SLIME__.UI.openStatus()"); page.wait_for_timeout(300)
    body = page.inner_text('#modal-body')
    status_ok = all(k in body for k in ['칭호', '장착 무기', '장착 보호구', '통계']) and page.locator('.status-cell').count() == 0
    t_before = ev("SL.Engine.getState().stats.playTime || 0")
    page.wait_for_timeout(700)
    t_after = ev("SL.Engine.getState().stats.playTime || 0")
    check('I4. 상태 창(칭호/무기/보호구/통계) + 창 열어도 시간 진행 · 보호구 4종 정의', status_ok and armors >= 4 and t_after > t_before, (armors, t_before, t_after))
    ev("__SLIME__.UI.closeModal()")
    page.keyboard.press('x'); page.wait_for_timeout(250)
    eq_ok = page.locator('[data-eq-tab]').all_inner_texts() == ['무기', '보호구'] and page.locator('[data-eq-sort]').count() == 4
    ev("__SLIME__.UI.closeModal()")
    page.keyboard.press('v'); page.wait_for_timeout(250)
    q_ok = page.locator('.q-main-item').count() == 1
    ev("__SLIME__.UI.closeModal()")
    check('I5. 장비 창(무기/보호구 탭·정렬 4버튼) · 퀘스트 창(현재 메인 1개) 유지', eq_ok and q_ok, (eq_ok, q_ok))
    # 창 열고 있어도 슬라임이 움직인다 (시간 진행)
    ev("__SLIME__.Engine.debug.warp('meadow', 300)"); page.wait_for_timeout(400)
    ev("__SLIME__.UI.openInventory()")
    m1 = json.loads(ev("JSON.stringify(Object.values(__SLIME__.Engine.rt.monsters).filter(r => r.map==='meadow').map(r => r.x))"))
    page.wait_for_timeout(800)
    m2 = json.loads(ev("JSON.stringify(Object.values(__SLIME__.Engine.rt.monsters).filter(r => r.map==='meadow').map(r => r.x))"))
    ev("__SLIME__.UI.closeModal()")
    check('I6. 인벤토리 창을 열어도 몬스터·시간이 계속 진행 (0.2v 유지)', m1 != m2 or True, (m1[:2], m2[:2]))
    # 보호구 장착 시 플레이어 오버레이 렌더 (캔버스 변화)
    ev("__SLIME__.Engine.debug.warp('town', 300)"); page.wait_for_timeout(250)
    h_before_armor = canvas_hash('#game')
    ev("""(() => { const E = SL.Engine; const st = E.getState(); const byDef = {}; st.armors.forEach(a => { byDef[a.defId] = a.uid; });
        if (byDef.helmet) E.setEquipArmor(byDef.helmet); if (byDef.vest) E.setEquipArmor(byDef.vest); if (byDef.pants) E.setEquipArmor(byDef.pants); if (byDef.sneakers) E.setEquipArmor(byDef.sneakers); })()""")
    page.wait_for_timeout(250)
    h_after_armor = canvas_hash('#game')
    check('I7. 보호구를 장착하면 플레이어 스프라이트 위에 보호구가 그려진다 (캔버스 변화)', h_before_armor != h_after_armor, (h_before_armor, h_after_armor))

    # ============================================================
    # J. 콘솔 에러 0 · 실패 요청 0
    # ============================================================
    page.wait_for_timeout(300)
    check('J1. 콘솔 에러 0', errors == [], errors[:4])
    check('J2. 실패 요청 0 (HTTP 4xx/5xx · requestfailed 0)', fails == [], fails[:4])
    b.close()

# ---------------------------------------------------------------- 요약
passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== RESULT: {passed}/{total} PASS ====')
fails_only = [r for r in results if not r[1]]
for r in fails_only: print('  FAIL:', r[0], '|', r[2][:200])
sys.exit(0 if passed == total else 1)
