#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.3v — 2026-12-29 라운드 14d (?v=20261229d) 검증
「포탈지기 스누즈를 초록샘 마을의 1-1 초원 포탈 앞으로 이동」

 0. verify_formulas.py ALL PASS
 1. 버전 0.3v 유지 · 캐시 쿼리 ?v=20261229d (index.html 12곳 · 옛 c 0개)
 2. 스누즈 배치: 마을(town) 1-1 포탈(오른쪽 끝) 바로 앞 x=912 · town.npcs 5인 · meadow.npcs 제거
 3. NPC 5인(마커스·브론·알데릭·실비아·스누즈) 간격·이름표·상호작용 반경 겹침 없음 · 포탈 아치와 겹침 없음
 4. 첫 사망 전: 스누즈는 앉아 자고(Zzz) 막지 않음 — 포탈로 초원 이동 가능 · 근처 대화는 「쿨쿨… (자는 것 같다)」
 5. 첫 사망 후: 1-1 포탈로 향하면 일어서서(앉기 → 일어나는 중 → 서기 3포즈) 막고 첫 대사 4줄 → 구매창(초록샘 마을 귀환서 10G)
    · 대화 중 포탈 통과 불가(클램프) · 구매 → 작별 대사 → 길 열림 → 포탈로 초원 이동
    · 초원에서 마을로 돌아오면 포탈 도착 지점(x=930)에서 짧은 재방문 대사 · 귀환서 사용(보스룸 불가) 유지
 6. 기존 마을 NPC 대화 정상 · 콘솔 에러 0 · 실패 요청 0
 7. 대표 스크린샷: r14d_snooze_village_portal.png (마을 1-1 포탈 앞 스누즈 + 실비아 + 포탈)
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
            ev("__SLIME__.UI.dialogueAdvance(); __SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(35)
    def dlg(): return ev("(() => { const d = __SLIME__.UI.getDialogue(); return d ? d.lines.map(l => l.text) : null; })()")

    def fresh():
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(700)
        page.click('#btn-new'); page.wait_for_timeout(320)
        if page.is_visible('#confirm-new-yes'):
            page.click('#confirm-new-yes'); page.wait_for_timeout(260)
        if page.is_visible('#cz-save'):
            page.click('#cz-save'); page.wait_for_timeout(500)
        ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(120)
        for _ in range(30):
            if ev("SL.Art.assetsStatus().ready"): break
            page.wait_for_timeout(200)

    def canvas_hash(sel='#game'):
        return page.evaluate("""(sel) => { const c = document.querySelector(sel); const x = c.getContext('2d'); const d = x.getImageData(0,0,c.width,c.height).data; let h=2166136261; for (let i=0;i<d.length;i+=4){ h ^= d[i]; h = Math.imul(h, 16777619); h ^= d[i+1]; h = Math.imul(h, 16777619); h ^= d[i+2]; h = Math.imul(h, 16777619); } return h>>>0; }""", sel)

    page.goto(URL, wait_until='load'); page.wait_for_timeout(800); fresh()

    # ============================================================
    # A. 버전 · 캐시 쿼리
    # ============================================================
    html = ev("(async () => await (await fetch('index.html')).text())()")
    check('A1. index.html 캐시 버전 ?v=20261229d 12곳 · 이전 c 0개', html.count(VER) == 12 and '?v=20261229c' not in html, html.count(VER))
    check('A2. 0.3v 표기 유지 (title · GAME_VERSION · GAME_FULL)', '<title>모험의 숲 RPG 0.3v</title>' in html
          and ev("SL.CFG.PROVISIONAL.GAME_VERSION") == '0.3v' and ev("SL.CFG.PROVISIONAL.GAME_FULL") == '모험의 숲 RPG 0.3v')

    # ============================================================
    # B. 스누즈 배치 데이터
    # ============================================================
    world = json.loads(ev("JSON.stringify({npc: SL.World.NPCS.snooze, town: SL.World.MAP_DATA.town, meadow: SL.World.MAP_DATA.meadow, W: SL.CFG.VIEW.W, GY: SL.World.GY})"))
    sn = world['npc']; town = world['town']; meadow = world['meadow']
    check('B1. 스누즈 = 초록샘 마을(town) 소속 · x=912 · 기존 외형/이름/역할 유지',
          sn['map'] == 'town' and sn['x'] == 912 and sn['id'] == 'snooze' and sn['name'] == '포탈지기 스누즈' and sn['role'] == 'snooze' and sn['look'] == 'snooze', sn)
    check('B2. 마을 NPC 5인(마커스·브론·알데릭·실비아·스누즈) · 1-1 초원 npcs 제거 (초원 스폰 5마리 유지)',
          town['npcs'] == ['weapon_merchant', 'blacksmith', 'loot_merchant', 'potion_merchant', 'snooze']
          and not (meadow.get('npcs') or []) and len(meadow.get('spawns', [])) == 5, (town['npcs'], meadow.get('npcs')))
    portal = town['portals'][0]
    portal_edge = {'left': 10, 'right': town['w'] - 10}[portal['side']]
    gap_portal = portal_edge - sn['x']
    check('B3. 마을 1-1 포탈(right → meadow) 바로 앞: 포탈 경계(x≥950)까지 38 · 아치(940~960)와 스프라이트 안 겹침',
          portal['side'] == 'right' and portal['to'] == 'meadow' and 0 < gap_portal <= 50 and sn['x'] + 16.74 < town['w'] - 20 and sn['x'] + 12.08 < town['w'] - 20,
          (portal, gap_portal))
    # NPC 5인 간격 · 상호작용 반경(42) · 이름표 박스
    ids5 = town['npcs']
    pos = json.loads(ev("JSON.stringify(SL.World.MAP_DATA.town.npcs.map(id => ({id, x: SL.World.NPCS[id].x, name: SL.World.NPCS[id].name})))"))
    pos = sorted(pos, key=lambda o: o['x'])
    gaps = [pos[i + 1]['x'] - pos[i]['x'] for i in range(len(pos) - 1)]
    min_gap = min(gaps)
    lbl_w = [len(o['name']) * 6.2 + 7 for o in pos]
    overlap = False
    for i in range(len(pos) - 1):
        if (lbl_w[i] + lbl_w[i + 1]) / 2 >= gaps[i]: overlap = True
    check('B4. NPC 5인 위치 겹침 없음: x 118·246·382·516·912 · 최소 간격 396 (> 상호작용 반경 42×2 · 이름표 폭 합/2)',
          [o['x'] for o in pos] == [118, 246, 382, 516, 912] and min_gap >= 84 and not overlap, (gaps, [round(w, 1) for w in lbl_w]))
    check('B5. 포탈 라벨(GY-66)과 스누즈 이름표(GY-58+8) 세로 분리 · 스누즈 퀘스트/대화 기능 상수 유지 (귀환서 10G)',
          ev("SL.World.GY - 58 + 8 - (SL.World.GY - 66)") >= 10 and ev("SL.CFG.PROVISIONAL.RETURN_SCROLL_PRICE") == 10 and ev("SL.World.NPCS.snooze.greet[0]") == '쿨쿨… (자는 것 같다)')

    # ============================================================
    # C. 첫 사망 전 — 앉아 있음 · 막지 않음
    # ============================================================
    check('C1. 새 게임: diedOnce=false · 스누즈 앉음 상태(snoozeStand false)', st()['flags'].get('diedOnce') in (None, False) and ev("__SLIME__.Engine.rt.snoozeStand") is False)
    ev("__SLIME__.Engine.debug.warp('town', 320)"); page.wait_for_timeout(450)
    check('C2. 마을 화면(320): 기존 NPC 4인 렌더 (캔버스 해시)', canvas_hash('#game') != 0)
    shot('r14d_village_npcs_left')
    # 대표 스크린샷: 마을 오른쪽 끝(1-1 포탈) — 카메라 최대(480~960)에서 실비아·스누즈·포탈 아치
    ev("__SLIME__.Engine.debug.warp('town', 850)"); page.wait_for_timeout(700)
    shot_hash = canvas_hash('#game')
    check('C3. 마을 1-1 포탈 앞: 스누즈 앉아 자는 모습(Zzz) · 실비아(516) 같은 화면 · 근처 대화 힌트 없음(62px)',
          shot_hash != 0 and ev("__SLIME__.Engine.rt.nearbyNpc") is None and ev("__SLIME__.Engine.rt.snoozeStand") is False
          and ev("Math.round(__SLIME__.Engine.rt.cam.x)") == 480 and ev("SL.Art.hasBackdrop('town')"))
    shot('r14d_snooze_village_portal')
    # 첫 사망 전 근처에서 말 걸기 → 잠자는 대사
    ev("__SLIME__.Engine.debug.warp('town', 885)"); page.wait_for_timeout(200)
    ev("document.getElementById('dialogue-portrait').removeAttribute('src'); __SLIME__.UI.openNpc('snooze')"); page.wait_for_timeout(250)
    pl = json.loads(ev("JSON.stringify((() => { const im = document.getElementById('dialogue-portrait'); return { src: im.getAttribute('src'), nw: im.naturalWidth, dlg: !!__SLIME__.UI.getDialogue() }; })())"))
    check('C4. 첫 사망 전 대화: 「쿨쿨… (자는 것 같다)」 · 초상화 snooze.png · 앉은 상태 유지',
          dlg() == ['쿨쿨… (자는 것 같다)'] and pl['dlg'] and (pl['src'] or '').endswith('assets/portraits/snooze.png') and pl['nw'] > 0 and ev("__SLIME__.Engine.rt.snoozeStand") is False, (dlg(), pl))
    ev("__SLIME__.UI.endDialogue(); __SLIME__.Engine.endSnoozeEvent()"); page.wait_for_timeout(100)
    # 첫 사망 전 포탈 통과
    ev("__SLIME__.Engine.debug.warp('town', 800)"); page.wait_for_timeout(200)
    page.keyboard.down('d')
    for _ in range(40):
        page.wait_for_timeout(80)
        if ev("!!__SLIME__.UI.getDialogue()") or ev("__SLIME__.Engine.getState().player.map") != 'town': break
    page.keyboard.up('d')
    check('C5. 첫 사망 전에는 막지 않음: 마을 1-1 포탈로 걸어 들어가 1-1 초원 도착 (x=30) · snoozeStand false',
          st()['map'] == 'meadow' and 20 <= ev("__SLIME__.Engine.P.x") <= 40 and ev("__SLIME__.Engine.rt.snoozeStand") is False,
          (st()['map'], round(ev("__SLIME__.Engine.P.x"), 1), dlg()))

    # ============================================================
    # D. 첫 사망 후 — 일어서서 막음 · 대화 · 구매 · 포탈
    # ============================================================
    page.wait_for_timeout(2300)   # C5 포탈 토스트가 사라진 뒤에 진행(스크린샷 정리)
    ev("__SLIME__.Engine.getState().flags.diedOnce = true; __SLIME__.Engine.debug.addGold(100); __SLIME__.Engine.debug.warp('town', 800); __SLIME__.Engine.rt.snoozeArmed = true")
    page.wait_for_timeout(200)
    page.keyboard.down('d')
    for _ in range(40):
        page.wait_for_timeout(80)
        if ev("!!__SLIME__.UI.getDialogue()"): break
    page.keyboard.up('d')
    first_lines = ['이봐, 젊은 모험가.', '위험한 상황이거나 빨리 이동해야 할 때, 있지 않아?', '내가 그 때 유용한 물건이 있거든. 사용하자마자 이 마을로 이동이 된다고. 게으름뱅이인 나에게 안성맞춤이지.', '구매하겠어?']
    check('D1. 첫 사망 후 마을 1-1 포탈로 향하면 스누즈가 일어서서 막음 (snoozeStand true · stand 이벤트) — 첫 대사 4줄',
          ev("__SLIME__.Engine.rt.snoozeStand") is True and ev("__SLIME__.Engine.rt.snoozeEvent") is True and st()['map'] == 'town' and dlg() == first_lines, (round(ev("__SLIME__.Engine.P.x"), 1), dlg()))
    # 대화 중 포탈 쪽으로 계속 밀어도 스누즈 앞(n.x-10=902)에서 막힘
    ev("__SLIME__.Engine.rt.input.right = true"); page.wait_for_timeout(700); ev("__SLIME__.Engine.rt.input.right = false"); page.wait_for_timeout(120)
    px_block = ev("__SLIME__.Engine.P.x")
    check('D2. 대화 중에는 포탈로 지나가지 못함: P.x가 스누즈 앞 902에서 멈춤 · 여전히 마을 (포탈 경계 950 미도달)',
          px_block <= 912 - 10 + 0.5 and st()['map'] == 'town', (round(px_block, 2), st()['map']))
    page.wait_for_timeout(500)
    shot('r14d_snooze_dialogue')
    # 구매 창
    adv(); page.wait_for_timeout(180)
    shop_txt = page.inner_text('#modal-body')
    check('D3. 구매창: 제목 「포탈지기 스누즈」 · 「초록샘 마을 귀환서」 가격 10G',
          ev("document.getElementById('modal-title').textContent") == '포탈지기 스누즈' and '초록샘 마을 귀환서' in shop_txt and '가격 10G' in shop_txt, shop_txt.replace('\n', ' / ')[:160])
    page.click('[data-buy="scroll"]'); page.wait_for_timeout(200)
    s = st()
    check('D4. 구매 → 골드 100→90 · 초록샘 마을 귀환서 1개', s['gold'] == 90 and s['items']['return_scroll'] == 1, (s['gold'], s['items']['return_scroll']))
    page.click('#shop-close-btn'); page.wait_for_timeout(200)
    check('D5. 첫 구매 후 작별 대사: 「필요할 때 언제나 와.」 → 「당신의 모험에 행운이 있기를!」', dlg() == ['필요할 때 언제나 와.', '당신의 모험에 행운이 있기를!'], dlg())
    adv(); page.wait_for_timeout(120)
    check('D6. 대화 종료 후 길 열림 (snoozeEvent false)', ev("__SLIME__.Engine.rt.snoozeEvent") is False and ev("__SLIME__.Engine.rt.snoozeArmed") is False)
    # 길이 열린 뒤 포탈로 초원 이동
    page.keyboard.down('d')
    for _ in range(30):
        page.wait_for_timeout(80)
        if ev("__SLIME__.Engine.getState().player.map") != 'town': break
    page.keyboard.up('d')
    check('D7. 대화가 끝나면 지나갈 수 있음: 마을 1-1 포탈 → 1-1 초원 도착 · 마을을 떠나면 스누즈 서기 해제',
          st()['map'] == 'meadow' and 20 <= ev("__SLIME__.Engine.P.x") <= 40 and ev("__SLIME__.Engine.rt.snoozeStand") is False,
          (st()['map'], round(ev("__SLIME__.Engine.P.x"), 1), ev("__SLIME__.Engine.rt.snoozeStand")))
    # 초원에서 마을로 되돌아오기 (포탈 도착 지점 x=930 → 스누즈 912에서 18)
    page.keyboard.down('a')
    for _ in range(40):
        page.wait_for_timeout(80)
        if ev("__SLIME__.Engine.getState().player.map") != 'meadow': break
    page.keyboard.up('a')
    page.wait_for_timeout(350)
    check('D8. 초원 → 마을로 돌아오면 포탈 도착 지점(x≈930)에서 스누즈가 일어나 짧은 대사: 「마을 귀환서가 필요한거지?」',
          st()['map'] == 'town' and 920 <= ev("__SLIME__.Engine.P.x") <= 931 and dlg() == ['마을 귀환서가 필요한거지?'] and ev("__SLIME__.Engine.rt.snoozeStand") is True,
          (st()['map'], round(ev("__SLIME__.Engine.P.x"), 1), dlg()))
    adv(); page.wait_for_timeout(200)
    page.click('#shop-close-btn'); page.wait_for_timeout(200)
    check('D9. 재방문 상점 닫기 → 「…행운이 있기를!」 → 대화 종료', dlg() == ['…행운이 있기를!'], dlg())
    adv(); page.wait_for_timeout(120)
    check('D10. 대화 종료 (snoozeEvent false)', ev("__SLIME__.Engine.rt.snoozeEvent") is False)

    # ============================================================
    # E. 스누즈 3포즈 모션 (앉기 → 일어나는 중 → 서기) — 마을 1-1 포탈 앞
    # ============================================================
    ev("(() => { const E = __SLIME__.Engine; E.rt.snoozeArmed = false; E.rt.snoozeEvent = false; E.rt.snoozeStand = false; })()"); page.wait_for_timeout(450)
    sit_hash = canvas_hash('#game')
    ev("__SLIME__.Engine.rt.snoozeStand = true;"); page.wait_for_timeout(70)
    mid_hash = canvas_hash('#game')
    mid_key = ev("SL.Art.spriteInfo().snoozeAnim.stand === true ? 'stand' : 'no'")
    page.wait_for_timeout(520)
    stand_hash = canvas_hash('#game')
    check('E1. 스누즈 3포즈: 앉기 → 일어나는 중(0.34초) → 서기 — 캔버스 픽셀 3종 모두 다름 · 서기 상태',
          ev("!!SL.R14.npcs.snooze_sit && !!SL.R14.npcs.snooze_mid && !!SL.R14.npcs.snooze_stand") and len({sit_hash, mid_hash, stand_hash}) == 3 and mid_key == 'stand' and ev("__SLIME__.Engine.rt.snoozeStand") is True,
          (sit_hash, mid_hash, stand_hash))
    ev("__SLIME__.Engine.rt.snoozeStand = false; SL.UI.endDialogue(); SL.UI.closeModal()"); page.wait_for_timeout(120)

    # ============================================================
    # F. 마을 귀환서 사용 유지 · 기존 마을 NPC 대화 정상
    # ============================================================
    ev("__SLIME__.Engine.debug.warp('nest', 100)"); page.wait_for_timeout(200)
    n0 = ev("__SLIME__.Engine.getState().items.return_scroll")
    ok1 = ev("__SLIME__.Engine.useReturnScroll()")
    s = st()
    check('F1. 초록샘 마을 귀환서: 1-3에서 사용 → 마을 도착(x=70) · 개수 -1 · 마을 입장 시 스누즈 앉음(이벤트 없음)',
          ok1 is True and s['map'] == 'town' and s['items']['return_scroll'] == n0 - 1 and abs(ev("__SLIME__.Engine.P.x") - 70) < 0.01 and ev("__SLIME__.Engine.rt.snoozeEvent") is False,
          (ok1, s['map'], round(ev("__SLIME__.Engine.P.x"), 1), s['items']['return_scroll']))
    ev("__SLIME__.Engine.debug.warp('boss', 100); __SLIME__.Engine.debug.grantItem('return_scroll', 1);"); page.wait_for_timeout(200)
    nb = ev("__SLIME__.Engine.getState().items.return_scroll")
    ok2 = ev("__SLIME__.Engine.useReturnScroll()")
    check('F2. 보스룸(왕의 영역)에서는 마을 귀환서 사용 불가 (이동 안 함 · 개수 유지)', ok2 is False and st()['map'] == 'boss' and st()['items']['return_scroll'] == nb)
    fresh()
    ev("__SLIME__.Engine.debug.warp('town', 112)"); page.wait_for_timeout(180)
    ev("__SLIME__.UI.openNpc('weapon_merchant')"); page.wait_for_timeout(200)
    ml = dlg()
    check('F3. 기존 마을 NPC 정상: 마커스 근처 대화 5줄 (첫 줄 · 마지막 줄)',
          ml is not None and len(ml) == 5 and ml[0] == '음? 못보던 얼굴인데. 이 마을에는 왜 온거지?' and ml[-1] == '막대기★를 획득했다!', ml)
    ev("__SLIME__.UI.endDialogue()"); page.wait_for_timeout(100)
    check('F4. 마커스 대화 후에도 스누즈 관련 상태 초기값 유지 (이벤트 false)', ev("__SLIME__.Engine.rt.snoozeEvent") is False)

    # ============================================================
    # G. 콘솔 에러 0 · 실패 요청 0
    # ============================================================
    page.wait_for_timeout(200)
    check('G1. 콘솔 에러 0', len(errors) == 0, errors[:4])
    check('G2. 실패 요청 0 (HTTP 4xx/5xx · requestfailed 0)', len(fails) == 0, fails[:4])
    b.close()

passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== RESULT: {passed}/{total} PASS ====')
for r in results:
    if not r[1]: print('  FAIL:', r[0], '|', r[2][:200])
with open(os.path.join(ROOT, 'tests', 'report_round14d.json'), 'w', encoding='utf-8') as f:
    json.dump([{'name': n, 'ok': bool(ok), 'extra': e} for n, ok, e in results], f, ensure_ascii=False, indent=1)
sys.exit(0 if passed == total else 1)
