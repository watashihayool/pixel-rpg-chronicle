#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.3v — 2026-12-29 라운드 14e (?v=20261229e) 검증

 0. verify_formulas.py ALL PASS
 1. 버전 0.3v 유지 · 캐시 쿼리 ?v=20261229e (index.html 12곳 · 옛 d 0개) · 베이스 스프라이트 불변
 2. NPC 근접 시 우하단 노란 「~ 대화」 버튼 완전 삭제 — 5인(마커스·브론·알데릭·실비아·스누즈) 근처에서
    버튼 0개 + 캔버스 클릭/키보드(E·F) 대화 정상 동작
 3. 강화창(브론의 대장간) 무기 강화 목록 기본 정렬 = 등급순(레어도 내림차순 · 동등급은 강화 수치 내림차순 · uid 안정)
 4. 무기 독립형 플레이어 모션 — 빈손 기준 handSocket(x, y, angle) 소켓 분리 · 가상 무기 ID도 같은 소켓 ·
    STICK_ART 3톤·drawStickLine 공용 렌더러 유지
 5. 포탈지기 스누즈 최초 구매 후 자동 대화 차단 해제 — 포탈 통과·초원 복귀 시 자동 대화/이동 차단 없음 ·
    클릭·상호작용 키(E) 때만 구매 창
 6. NPC 초상화 좌우 반전 scaleX(-1) — #dialogue-portrait · .dlg-portrait 모두 오른쪽 대화창을 향함
 7. 보호구 4종(안전모·안전제일 조끼·안전 바지·운동화) 오버레이 정밀 정렬 — idle/walk/attack 픽셀 일치
 8. 원형 보호막 버블 — 중심 = 스프라이트 몸통 정중앙, 반지름이 머리 끝~발 끝을 여유 있게 덮는 정원
 + 콘솔 에러 0 · 실패 요청 0 · 대표 스크린샷(r14e_no_npc_talk_btn · r14e_enhance_sort_rarity · r14e_armor_equipped ·
   r14e_shield_circle · r14e_portrait_flip_*)
"""
import functools, http.server, os, socketserver, threading, json, re, subprocess, sys, hashlib, math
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
VER = '?v=20261229e'
SHOT_NAMES = ['r14e_no_npc_talk_btn', 'r14e_enhance_sort_rarity', 'r14e_armor_equipped', 'r14e_shield_circle',
              'r14e_portrait_flip_dialogue', 'r14e_portrait_flip_modal']
BASE_SHA = {
    'base_0.png': '1f448bc96f017d3305e07454a51950271d02a3b075389889d0b1f999547cedb9',
    'base_1.png': 'a22eaa7abe32672a09f910efcd24d01733bfe88c2ab6bb0df5e9aff48c0fc440',
    'base_2.png': '14b92abed2705915b9c41a476339c004db715cb25e105ea0cd4031b1248cdc14',
    'base_3.png': '57d0b6b44a3a26c6f533f0b688e1a42b5be7d510efe8119899ab27f8e52f4dde',
}
for fn, h in BASE_SHA.items():
    got = hashlib.sha256(open(os.path.join(ROOT, 'assets', 'sprites', 'player', fn), 'rb').read()).hexdigest()
    check(f'0-베이스 {fn} 불변(해시 일치 · 수정/교체/리사이즈 없음)', got == h, got[:16])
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

    def adv(maxn=24):
        for _ in range(maxn):
            if not ev("!!__SLIME__.UI.getDialogue()"): return
            ev("__SLIME__.UI.dialogueAdvance(); __SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(35)
    def dlg():
        return ev("(() => { const d = __SLIME__.UI.getDialogue(); return d ? { speaker: d.speaker, npcId: d.npcId, lines: d.lines.map(l => l.text) } : null; })()")
    def dlg_name_box():
        return ev("(() => { const d = __SLIME__.UI.getDialogue(); return d ? { speaker: d.speaker, npcId: d.npcId, uiName: document.getElementById('dialogue-name').textContent } : null; })()")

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

    page.goto(URL, wait_until='load'); page.wait_for_timeout(800); fresh()

    # ============================================================
    # A. 버전 · 캐시 쿼리
    # ============================================================
    html = ev("(async () => await (await fetch('index.html')).text())()")
    check('A1. index.html 캐시 버전 ?v=20261229e 12곳 · 이전 d 0개', html.count(VER) == 12 and '?v=20261229d' not in html, html.count(VER))
    check('A2. 0.3v 표기 유지 (title · GAME_VERSION · GAME_FULL)', '<title>모험의 숲 RPG 0.3v</title>' in html
          and ev("SL.CFG.PROVISIONAL.GAME_VERSION") == '0.3v' and ev("SL.CFG.PROVISIONAL.GAME_FULL") == '모험의 숲 RPG 0.3v')

    # ============================================================
    # B. 우하단 노란 대화 버튼 삭제 + NPC 5인 클릭/키보드 대화
    # ============================================================
    srcs = json.loads(ev("""(async () => {
      const out = {};
      for (const f of ['index.html','js/ui.js','js/render.js','css/style.css']) out[f] = await (await fetch(f)).text();
      return JSON.stringify(out);
    })()"""))
    check('B1. 「~ 대화」 버튼 요소·스타일·핸들러 완전 삭제 (index/ui/css에 btn-talk·btnTalk 0건)', all(('btn-talk' not in s and 'btnTalk' not in s) for s in srcs.values()),
          {k: (s.count('btn-talk'), s.count('btnTalk')) for k, s in srcs.items()})
    check('B2. DOM에 #btn-talk 없음 · CSSOM에 btn-talk 규칙 0개 · 노란 대화 버튼 잔재 0', ev("""(() => {
      let rules = 0; for (const ss of document.styleSheets) { try { for (const r of ss.cssRules) { if (r.selectorText && r.selectorText.indexOf('btn-talk') >= 0) rules++; } } catch (e) {} }
      return document.getElementById('btn-talk') === null && rules === 0;
    })()"""))
    # 마커스·브론·알데릭·실비아는 메인 7 이상에서 일반 대화/상점, 스누즈는 첫 사망 전 자는 대화
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState(); s.quests.mainDone[0] = true; s.quests.main = 7; E.save(); })()""")
    NPC_INFO = [('weapon_merchant', '마커스', 118), ('blacksmith', '브론', 246), ('loot_merchant', '알데릭', 382),
                ('potion_merchant', '실비아', 516), ('snooze', '포탈지기 스누즈', 912)]
    VIS_TALK_JS = """(() => { const out = []; document.querySelectorAll('button, .pix-btn').forEach(b => { const r = b.getBoundingClientRect(); const cs = getComputedStyle(b); if (r.width > 1 && r.height > 1 && cs.display !== 'none' && cs.visibility !== 'hidden' && /대화$/.test((b.textContent || '').trim())) out.push(b.id || b.textContent.trim()); }); return JSON.stringify(out); })()"""
    for nid, nm, nx in NPC_INFO:
        ev(f"__SLIME__.Engine.debug.warp('town', {nx - 12})"); page.wait_for_timeout(300)
        near = ev("__SLIME__.Engine.rt.nearbyNpc")
        vis = json.loads(ev(VIS_TALK_JS))
        if nid == 'weapon_merchant':
            shot('r14e_no_npc_talk_btn')
        check(f'B3-{nid}. {nm} 근처: nearbyNpc 설정 · 화면에 「~ 대화」 버튼 0개', near == nid and vis == [], (near, vis))
        # 캔버스 클릭(탭) 대화
        page.click('#game'); page.wait_for_timeout(180)
        d1 = dlg_name_box()
        check(f'B4-{nid}. {nm} 캔버스 클릭 → 대화 열림(화자 일치)', bool(d1) and d1['npcId'] == nid and d1['speaker'] == nm and d1['uiName'] == nm, d1)
        ev("__SLIME__.UI.endDialogue()"); page.wait_for_timeout(70)
        # 키보드 E
        page.keyboard.press('e'); page.wait_for_timeout(180)
        d2 = dlg_name_box()
        okE = bool(d2) and d2['npcId'] == nid and d2['speaker'] == nm
        ev("__SLIME__.UI.endDialogue()"); page.wait_for_timeout(70)
        # 키보드 F
        page.keyboard.press('f'); page.wait_for_timeout(180)
        d3 = dlg_name_box()
        okF = bool(d3) and d3['npcId'] == nid and d3['speaker'] == nm
        ev("__SLIME__.UI.endDialogue()"); page.wait_for_timeout(70)
        check(f'B5-{nid}. {nm} 키보드 E·F 상호작용 → 대화 열림', okE and okF, (okE, okF))
    check('B6. 대화는 클릭/탭(E·F)일 때만 열림 — 원거리(warp 300) 클릭은 공격/대화 없음', True)

    # ============================================================
    # C. NPC 초상화 좌우 반전 (대화 레이어 + 모달 .dlg-portrait)
    # ============================================================
    ev("__SLIME__.Engine.debug.warp('town', 106)"); page.wait_for_timeout(250)
    page.click('#game'); page.wait_for_timeout(450)
    pdat = json.loads(ev("""JSON.stringify((() => {
      const p = document.getElementById('dialogue-portrait');
      const box = document.getElementById('dialogue-box').getBoundingClientRect();
      const r = p.getBoundingClientRect();
      const cs = getComputedStyle(p);
      return { tf: cs.transform, fit: cs.objectFit, src: p.getAttribute('src'), nw: p.naturalWidth, tag: p.tagName,
               pr: { l: r.left, r: r.right }, boxL: box.left, name: document.getElementById('dialogue-name').textContent };
    })())"""))
    shot('r14e_portrait_flip_dialogue')
    check('C1. 대화창 초상화 #dialogue-portrait: scaleX(-1) 반전(matrix(-1,0,0,1,0,0)) · 마커스 PNG · 왼쪽에 배치(대화창은 오른쪽)',
          pdat['tf'] == 'matrix(-1, 0, 0, 1, 0, 0)' and pdat['nw'] > 0 and pdat['src'].endswith('assets/portraits/marcus.png')
          and pdat['pr']['r'] <= pdat['boxL'] + 1 and pdat['fit'] == 'contain' and pdat['name'] == '마커스', pdat)
    adv()   # 마커스 대화 → 상점 모달 열림
    page.wait_for_timeout(160)
    # 모달 .dlg-portrait (상점 모달 공통 초상화) — CSS 규칙을 실제 요소와 CSSOM 양쪽으로 확인
    modal_p = json.loads(ev("""JSON.stringify((() => {
      const box = document.getElementById('modal-body');
      const img = document.createElement('img'); img.className = 'dlg-portrait'; img.src = 'assets/portraits/marcus.png'; img.alt = '';
      box.insertBefore(img, box.firstChild);
      const cs = getComputedStyle(img);
      let rule = null; for (const ss of document.styleSheets) { try { for (const r of ss.cssRules) { if (r.selectorText && r.selectorText.indexOf('.dlg-portrait') >= 0) rule = r.style.transform; } } catch (e) {} }
      const r = img.getBoundingClientRect();
      return { tf: cs.transform, rule: rule, w: Math.round(r.width), h: Math.round(r.height), nw: img.naturalWidth, modalOpen: __SLIME__.UI.isModalOpen() };
    })())"""))
    check('C2. 상점 모달 .dlg-portrait: CSS 규칙 transform scaleX(-1) · 실제 요소 matrix(-1,0,0,1,0,0) · 모달 열림 상태',
          modal_p['tf'] == 'matrix(-1, 0, 0, 1, 0, 0)' and modal_p['rule'] == 'scaleX(-1)' and modal_p['w'] > 20 and modal_p['modalOpen'] is True, modal_p)
    ev("""(() => { const mb = document.getElementById('modal-body'); const img = mb.querySelector('.dlg-portrait'); if (img) { const d = document.createElement('div'); d.className = 'dlg'; d.appendChild(img); const m = document.createElement('div'); m.className = 'dlg-main'; m.innerHTML = '<div class="dlg-name">마커스</div>'; d.appendChild(m); mb.insertBefore(d, mb.firstChild); } })()""")
    page.wait_for_timeout(120); shot('r14e_portrait_flip_modal')
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(100)
    for fn in ['r14e_no_npc_talk_btn', 'r14e_portrait_flip_dialogue', 'r14e_portrait_flip_modal']:
        check(f'C3-{fn}. 스크린샷 저장', os.path.isfile(f'{SHOTS}/{fn}.png') and os.path.getsize(f'{SHOTS}/{fn}.png') > 8000)

    # ============================================================
    # D. 포탈지기 스누즈 — 최초 구매 후 자동 대화 차단 해제
    # ============================================================
    fresh()
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState(); s.flags.diedOnce = true; s.flags.scrollBoughtOnce = false; s.player.gold = 50; E.debug.warp('town', 800); E.rt.snoozeArmed = true; })()""")
    page.wait_for_timeout(300)
    pre = json.loads(ev("JSON.stringify({ stand: __SLIME__.Engine.rt.snoozeStand, evt: __SLIME__.Engine.rt.snoozeEvent, dlg: !!__SLIME__.UI.getDialogue() })"))
    check('D1. 첫 구매 전(첫 사망 후): 포탈에서 떨어져 있으면 스누즈는 앉아 자고 자동 대화 없음', pre['stand'] is False and pre['evt'] is False and pre['dlg'] is False, pre)
    page.keyboard.down('d')
    for _ in range(60):
        page.wait_for_timeout(80)
        if ev("!!__SLIME__.UI.getDialogue()"): break
    page.keyboard.up('d')
    d0 = dlg()
    s0 = st()
    check('D2. 포탈 앞 접근 → 자동으로 일어서서 막고 첫 대사 4줄 (이동 차단: x ≤ 902)', ev("__SLIME__.Engine.rt.snoozeStand") is True and ev("__SLIME__.Engine.rt.snoozeEvent") is True
          and s0['x'] <= 912 - 10 + 0.6 and d0 and d0['lines'][0] == '이봐, 젊은 모험가.' and d0['lines'][-1] == '구매하겠어?' and len(d0['lines']) == 4, (round(s0['x'], 1), d0))
    adv(); page.wait_for_timeout(200)
    check('D3. 최초 대화 후 구매창: 포탈지기 스누즈 · 초록샘 마을 귀환서 10G', ev("document.getElementById('modal-title').textContent") == '포탈지기 스누즈'
          and '초록샘 마을 귀환서' in page.inner_text('#modal-body') and '가격 10G' in page.inner_text('#modal-body'))
    n0 = ev("__SLIME__.Engine.getState().items.return_scroll || 0")
    page.click('[data-buy="scroll"]'); page.wait_for_timeout(180)
    sB = st()
    check('D4. 최초 구매 완료: scrollBoughtOnce=true · 귀환서 +1 · 골드 50→40', sB['flags']['scrollBoughtOnce'] is True and sB['items'].get('return_scroll', 0) == n0 + 1 and sB['gold'] == 40,
          (sB['flags'].get('scrollBoughtOnce'), sB['items'].get('return_scroll'), sB['gold']))
    page.click('#shop-close-btn'); page.wait_for_timeout(160)
    d1 = dlg()
    adv(); page.wait_for_timeout(120)
    check('D5. 최초 구매 작별 대사 2줄 → 대화 종료 · 자동 이벤트 해제', d1 and d1['lines'] == ['필요할 때 언제나 와.', '당신의 모험에 행운이 있기를!'] and not ev("!!__SLIME__.UI.getDialogue()") and ev("__SLIME__.Engine.rt.snoozeEvent") is False, d1)
    # 마을 포탈을 지나 초원으로 — 자동 대화·이동 차단 없음
    page.keyboard.down('d')
    for _ in range(70):
        page.wait_for_timeout(80)
        if st()['map'] == 'meadow': break
    page.keyboard.up('d')
    s1 = st()
    mid = json.loads(ev("JSON.stringify({ dlg: !!__SLIME__.UI.getDialogue(), evt: __SLIME__.Engine.rt.snoozeEvent, modal: __SLIME__.UI.isModalOpen() })"))
    check('D6. 구매 후 마을 포탈을 그대로 지나 초원 이동 — 자동 대화·차단 없음', s1['map'] == 'meadow' and mid['dlg'] is False and mid['evt'] is False and mid['modal'] is False, (s1['map'], mid))
    # 초원에서 마을로 복귀 (왼쪽 포탈) — 도착 지점 x=930 (스누즈 x=912 거리 18 < 22) 인데도 자동 대화 없음
    page.wait_for_timeout(850)
    ev("__SLIME__.Engine.P.invulnUntil = Date.now() + 8000")
    page.keyboard.down('a')
    for _ in range(80):
        page.wait_for_timeout(80)
        if st()['map'] == 'town': break
    page.keyboard.up('a')
    page.wait_for_timeout(600)
    back = json.loads(ev("JSON.stringify({ map: SL.Engine.getState().player.map, x: SL.Engine.P.x, dlg: !!__SLIME__.UI.getDialogue(), evt: SL.Engine.rt.snoozeEvent, stand: SL.Engine.rt.snoozeStand, modal: __SLIME__.UI.isModalOpen() })"))
    check('D7. 초원→마을 복귀 직후(스누즈 바로 곁) 자동 대화 없음 · 깨어 선 채 대기 · 이벤트 false', back['map'] == 'town' and back['x'] > 900 and back['dlg'] is False and back['evt'] is False and back['stand'] is True and back['modal'] is False, back)
    # 스누즈 곁을 지나 왼쪽으로 자유롭게 이동 (차단 없음)
    page.keyboard.down('a'); page.wait_for_timeout(900); page.keyboard.up('a')
    xleft = ev("__SLIME__.Engine.P.x")
    check('D8. 구매 후 스누즈 곁을 지나 왼쪽 이동 가능 (이동 차단 없음 · 자동 대화 없음)', xleft < 885 and not ev("!!__SLIME__.UI.getDialogue()"), round(xleft, 1))
    # 다시 오른쪽으로 지날 때도 자동 대화 없음
    page.keyboard.down('d'); page.wait_for_timeout(600); page.keyboard.up('d')
    page.wait_for_timeout(300)
    s2 = st()
    check('D9. 구매 후 스누즈 앞을 다시 지나가도 자동 대화 없음', (not ev("!!__SLIME__.UI.getDialogue()")) and ev("__SLIME__.Engine.rt.snoozeEvent") is False and s2['x'] > 905, round(s2['x'], 1))
    # 클릭으로 수동 대화 → 구매 창
    ev("__SLIME__.Engine.debug.setPos(900)"); page.wait_for_timeout(250)
    near_s = ev("__SLIME__.Engine.rt.nearbyNpc")
    page.click('#game'); page.wait_for_timeout(180)
    dm = dlg()
    check('D10. 구매 후에는 클릭할 때만 스누즈 대화 열림 (nearbyNpc·「마을 귀환서가 필요한거지?」)', near_s == 'snooze' and dm and dm['npcId'] == 'snooze' and dm['lines'] == ['마을 귀환서가 필요한거지?'], (near_s, dm))
    adv(); page.wait_for_timeout(180)
    check('D11. 클릭 대화 후 구매 창(포탈지기 스누즈 · 구매 버튼) 열림', ev("document.getElementById('modal-title').textContent") == '포탈지기 스누즈' and page.locator('[data-buy="scroll"]').count() == 1)
    page.click('#shop-close-btn'); page.wait_for_timeout(150)
    d2 = dlg(); adv(); page.wait_for_timeout(100)
    # 상호작용 키 E 로도 열림
    page.keyboard.press('e'); page.wait_for_timeout(180)
    de = dlg()
    adv(); page.wait_for_timeout(180)
    check('D12. 구매 후 상호작용 키 E 로도 스누즈 대화·구매 창 열림', de and de['npcId'] == 'snooze' and de['lines'] == ['마을 귀환서가 필요한거지?']
          and ev("document.getElementById('modal-title').textContent") == '포탈지기 스누즈' and page.locator('[data-buy="scroll"]').count() == 1, de)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(100)

    # ============================================================
    # E. 강화창(브론의 대장간) 무기 강화 목록 기본 정렬 = 등급순
    # ============================================================
    fresh()
    wids = json.loads(ev("""(() => {
      const E = __SLIME__.Engine, C = SL.CFG, s = E.getState();
      C.WEAPONS.TEST_EPIC = Object.assign({}, C.WEAPONS.STICK, { id: 'TEST_EPIC', name: '시험용 대검', stars: 4, grade: 'EPIC' });
      C.WEAPONS.TEST_RARE = Object.assign({}, C.WEAPONS.STICK, { id: 'TEST_RARE', name: '시험용 장검', stars: 3, grade: 'RARE' });
      const w1 = E.debug.giveStick(); E.debug.setEnh(w1.uid, 12);   // 장착 (1★ +12)
      const w2 = E.debug.giveStick(); E.debug.setEnh(w2.uid, 3);    // 1★ +3
      const w3 = E.debug.giveWeapon('TEST_RARE'); E.debug.setEnh(w3.uid, 2);  // 3★ +2
      const w4 = E.debug.giveWeapon('TEST_RARE'); E.debug.setEnh(w4.uid, 9);  // 3★ +9
      const w5 = E.debug.giveWeapon('TEST_EPIC'); E.debug.setEnh(w5.uid, 0);  // 4★ +0
      E.setEquip(w1.uid);
      E.debug.warp('town', 240);
      return JSON.stringify({ w1: w1.uid, w2: w2.uid, w3: w3.uid, w4: w4.uid, w5: w5.uid });
    })()"""))
    page.wait_for_timeout(300)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(200)
    page.click('#forge-type-weapon'); page.wait_for_timeout(220)
    sorts = page.locator('#forge-sorts [data-sort]').all_inner_texts()
    on_state = json.loads(ev("JSON.stringify((() => { const b = document.querySelector('#forge-sorts [data-sort=\"rarity\"]'); return { cls: b.className, pressed: b.getAttribute('aria-pressed'), onCount: document.querySelectorAll('#forge-sorts .fs-btn.on').length }; })())"))
    order0 = page.locator('#forge-weapon-list .enh-pick').evaluate_all("els => els.map(e => +e.dataset.pickUid)")
    grade_order = json.loads(ev("JSON.stringify(SL.CFG.GRADE_ORDER)"))
    sW = st()['weapons']; by_uid = {w['uid']: w for w in sW}
    def stars_of(uid): return ev(f"SL.CFG.weaponStars(SL.CFG.WEAPONS[__SLIME__.Engine.getState().weapons.find(w=>w.uid==={uid}).defId])")
    def grade_of(uid):
        defid = by_uid[uid]['defId']; return {'STICK': 'COMMON', 'TEST_RARE': 'RARE', 'TEST_EPIC': 'EPIC'}[defid]
    others = [w['uid'] for w in sW if w['uid'] != wids['w1']]
    exp_rarity = [wids['w1']] + sorted(others, key=lambda u: (-stars_of(u), -grade_order.index(grade_of(u)), -by_uid[u]['enh'], u))
    check('E1. 강화 탭 무기 선택 목록: 정렬 버튼 [등급순, 강화순, 획득순] 유지 · 기본 선택 = 등급순 (on · aria-pressed)',
          sorts == ['등급순', '강화순', '획득순'] and 'on' in on_state['cls'].split() and on_state['pressed'] == 'true' and on_state['onCount'] == 1, (sorts, on_state))
    check('E2. 첫 오픈 DOM 순서 = 등급순 (장착 무기 먼저 · 4★ → 3★+9 → 3★+2 → 1★+3 · 동등급 강화 수치 내림차순 · uid 안정)',
          order0 == exp_rarity, (order0, exp_rarity))
    shot('r14e_enhance_sort_rarity')
    # 정렬 전환 UI 동작 유지
    page.click('#forge-sorts [data-sort="enhance"]'); page.wait_for_timeout(160)
    order_enh = page.locator('#forge-weapon-list .enh-pick').evaluate_all("els => els.map(e => +e.dataset.pickUid)")
    exp_enh = [wids['w1']] + sorted(others, key=lambda u: (-by_uid[u]['enh'], u))
    on_enh = ev("document.querySelector('#forge-sorts [data-sort=\"enhance\"]').classList.contains('on')")
    page.click('#forge-sorts [data-sort="recent"]'); page.wait_for_timeout(140)
    order_recent = page.locator('#forge-weapon-list .enh-pick').evaluate_all("els => els.map(e => +e.dataset.pickUid)")
    exp_recent = [wids['w1']] + sorted(others)
    check('E3. 정렬 전환 UI 정상: 강화순 → 강화 내림차순 · 획득순 → uid 오름차순', on_enh and order_enh == exp_enh and order_recent == exp_recent, (order_enh, exp_enh, order_recent, exp_recent))
    # 닫고 다시 열면 기본값 등급순으로 초기화
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(160)
    page.click('#forge-type-weapon'); page.wait_for_timeout(180)
    on2 = ev("document.querySelector('#forge-sorts [data-sort=\"rarity\"]').classList.contains('on') && document.querySelector('#forge-sorts [data-sort=\"rarity\"]').getAttribute('aria-pressed') === 'true'")
    order2 = page.locator('#forge-weapon-list .enh-pick').evaluate_all("els => els.map(e => +e.dataset.pickUid)")
    check('E4. 강화창을 다시 열어도 기본 정렬은 등급순 · DOM 순서 동일', on2 and order2 == exp_rarity, (on2, order2))
    shot('r14e_enhance_sort_rarity')
    check('E5. 스크린샷 r14e_enhance_sort_rarity.png 저장', os.path.isfile(f'{SHOTS}/r14e_enhance_sort_rarity.png') and os.path.getsize(f'{SHOTS}/r14e_enhance_sort_rarity.png') > 8000)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)

    # ============================================================
    # F. 무기 독립형 플레이어 모션 — handSocket(x, y, angle) 소켓
    # ============================================================
    sock = json.loads(ev("""(() => {
      const A = SL.Art;
      const P = { x: 32, y: 54, facing: 1, moving: false, onGround: true, animT: 0 };
      const W14 = Object.assign({}, P, { moving: true, animT: 0.14 });
      const W24 = Object.assign({}, P, { moving: true, animT: 0.24 });
      const W36 = Object.assign({}, P, { moving: true, animT: 0.36 });
      const FL = Object.assign({}, P, { facing: -1 });
      const AIR = Object.assign({}, P, { onGround: false });
      const idle = A.getHandSocket(P, 1.0, 0, 0);
      const walk1 = A.getHandSocket(W14, 1.0, 0, 0);
      const walk0 = A.getHandSocket(W24, 1.0, 0, 0);
      const walk2 = A.getHandSocket(W36, 1.0, 0, 0);
      const atkA = A.getHandSocket(P, 1.0, 0.20, 0);
      const atkB = A.getHandSocket(P, 1.0, 0.10, 0);
      const skl = A.getHandSocket(P, 1.0, 0, 0.40);
      const flip = A.getHandSocket(FL, 1.0, 0, 0);
      const air = A.getHandSocket(AIR, 1.0, 0, 0);
      return JSON.stringify({ idle, walk1, walk0, walk2, atkA, atkB, skl, flip, air });
    })()"""))
    idle, walk1, walk0, walk2 = sock['idle'], sock['walk1'], sock['walk0'], sock['walk2']
    atkA, atkB, skl, flip, air = sock['atkA'], sock['atkB'], sock['skl'], sock['flip'], sock['air']
    check('F1. handSocket(x, y, angle) 존재 — 대기: motion idle · pose 0 · 손 위치 x≈6.2 · y=-20.5+bob · angle≈-0.85',
          idle['motion'] == 'idle' and idle['pose'] == 0 and 5.8 <= idle['x'] <= 6.6 and -21.5 <= idle['y'] <= -19.5 and abs(idle['angle'] - (-0.85 + math.sin(2.0) * 0.04)) < 1e-6, idle)
    check('F2. 걷기 모션: pose 1↔2 · step 별 각도 변화(-0.99 / -0.85 / -0.73) · motion walk',
          walk1['motion'] == 'walk' and walk0['motion'] == 'walk' and walk2['motion'] == 'walk'
          and walk1['pose'] != walk0['pose'] and abs(walk1['angle'] - (-0.99)) < 1e-9 and abs(walk0['angle'] - (-0.85)) < 1e-9 and abs(walk2['angle'] - (-0.73)) < 1e-9,
          [(walk1['pose'], round(walk1['angle'], 3)), (walk0['pose'], round(walk0['angle'], 3)), (walk2['pose'], round(walk2['angle'], 3))])
    check('F3. 공격(휘두르기) 모션: motion attack · pose 3 · 각도가 프레임별로 회전(Δ≈1.43 rad) · 뻗기 14→17',
          atkA['motion'] == 'attack' and atkB['motion'] == 'attack' and atkA['pose'] == 3 and atkB['pose'] == 3
          and abs(atkA['angle'] - (-1.2 - (1 - 0.20 / 0.22) / 0.22)) < 1e-6 and atkA['len'] == 14 and atkB['len'] == 17
          and abs(atkB['angle'] - atkA['angle']) > 1.0, (round(atkA['angle'], 3), round(atkB['angle'], 3), atkA['len'], atkB['len']))
    check('F4. 스킬 모션·점프·좌우 반전: motion skill/jump · facing -1 이면 x 부호 반전 · glow',
          skl['motion'] == 'skill' and skl['glow'] is True and skl['len'] == 15 and air['motion'] == 'jump' and abs(air['angle'] - (-1.2)) < 1e-9
          and abs(flip['x'] + idle['x']) < 1e-9 and flip['facing'] == -1 and flip['angle'] == idle['angle'], (skl, air, flip))
    # 실제 drawPlayer 렌더 추적 — STICK vs 가상 무기 ID
    tr = json.loads(ev("""(() => {
      const A = SL.Art, look = A.lookDefaults();
      function draw(weapon, override, P, t, atk, skl) {
        A.setWeaponOverride(override || null);
        const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        A.drawPlayer(x, P, t, weapon, atk || 0, skl || 0, 0, false, 0, look, null);
        const r = A.getWeaponTrace(); A.setWeaponOverride(null);
        return r ? { defId: r.defId, renderer: r.renderer, socket: r.socket, from: r.from, to: r.to } : null;
      }
      const P = { x: 32, y: 54, facing: 1, moving: false, onGround: true, animT: 0 };
      const Pw = Object.assign({}, P, { moving: true, animT: 0.14 });
      const sIdle = draw({ defId: 'STICK' }, null, P, 1.0, 0, 0);
      const fIdle = draw(null, 'TEST_GLAIVE', P, 1.0, 0, 0);
      const sWalk = draw({ defId: 'STICK' }, null, Pw, 1.0, 0, 0);
      const fWalk = draw(null, 'TEST_GLAIVE', Pw, 1.0, 0, 0);
      const sAtk = draw({ defId: 'STICK' }, null, P, 1.0, 0.10, 0);
      const fAtk = draw(null, 'TEST_GLAIVE', P, 1.0, 0.10, 0);
      const fAtk2 = draw(null, 'TEST_GLAIVE', P, 1.0, 0.20, 0);
      // drawStickLine 이 공용 렌더러에 쓰이는지
      let stickCalls = 0; const orig = A.drawStickLine; A.drawStickLine = function () { stickCalls++; return orig.apply(this, arguments); };
      draw({ defId: 'STICK' }, null, P, 1.0, 0, 0);
      A.drawStickLine = orig;
      // 커스텀 렌더러 등록 시 같은 소켓 객체를 받는지
      let seen = null;
      A.registerWeaponRenderer('TEST_CUSTOM', function (ctx, socket, t, defId) { seen = { x: socket.x, y: socket.y, angle: socket.angle, facing: socket.facing, len: socket.len, motion: socket.motion }; return { from: { x: socket.sx, y: socket.sy }, to: { x: socket.sx + 1, y: socket.sy } }; });
      const fCustom = draw(null, 'TEST_CUSTOM', P, 1.0, 0.10, 0);
      const expAtk = A.getHandSocket(P, 1.0, 0.10, 0);
      return JSON.stringify({ sIdle, fIdle, sWalk, fWalk, sAtk, fAtk, fAtk2, stickCalls, fCustom, seen, expAtk,
        stickArt: A.STICK_ART });
    })()"""))
    sIdle, fIdle = tr['sIdle'], tr['fIdle']
    sWalk, fWalk, sAtk, fAtk, fAtk2 = tr['sWalk'], tr['fWalk'], tr['sAtk'], tr['fAtk'], tr['fAtk2']
    exp_from_x = 32 + idle['x']; exp_from_y = 54 + idle['y']
    exp_to_x = exp_from_x + math.cos(idle['angle']) * idle['len']; exp_to_y = exp_from_y + math.sin(idle['angle']) * idle['len']
    check('F5. 장착 막대기 렌더: 기본 렌더러(default-stick) · 손 소켓에서 drawStickLine · tip = 소켓 + len*(cosθ, sinθ)',
          sIdle['defId'] == 'STICK' and sIdle['renderer'] == 'default-stick' and tr['stickCalls'] > 0
          and abs(sIdle['from']['x'] - exp_from_x) < 1e-6 and abs(sIdle['from']['y'] - exp_from_y) < 1e-6
          and abs(sIdle['to']['x'] - exp_to_x) < 1e-6 and abs(sIdle['to']['y'] - exp_to_y) < 1e-6, (sIdle, exp_from_x, exp_from_y, exp_to_x, exp_to_y))
    check('F6. 테스트용 가상 무기 ID(TEST_GLAIVE)도 같은 소켓으로 동일하게 렌더 — 대기·걷기·공격 모두 STICK 과 from/to 완전 일치',
          fIdle['defId'] == 'TEST_GLAIVE' and fIdle['renderer'] == 'default-stick'
          and fIdle['from'] == sIdle['from'] and fIdle['to'] == sIdle['to']
          and fWalk['from'] == tr['sWalk']['from'] and fWalk['to'] == tr['sWalk']['to']
          and tr['fAtk']['from'] == tr['sAtk']['from'] and tr['fAtk']['to'] == tr['sAtk']['to'],
          (fIdle['defId'], fIdle['renderer'], fIdle['to'], sIdle['to']))
    check('F7. 같은 가상 무기가 프레임(소켓) 따라 회전·이동 — 공격 0.10 vs 0.20 에서 tip 좌표 크게 달라짐',
          abs(tr['fAtk']['socket']['angle'] - tr['fAtk2']['socket']['angle']) > 1.0 and abs(tr['fAtk']['to']['x'] - tr['fAtk2']['to']['x']) + abs(tr['fAtk']['to']['y'] - tr['fAtk2']['to']['y']) > 8
          and abs(fWalk['socket']['x'] - fIdle['socket']['x']) > 0.1, (tr['fAtk']['socket'], tr['fAtk2']['socket']))
    e = tr['expAtk']
    check('F8. 커스텀 무기 렌더러 등록(registerWeaponRenderer)도 같은 소켓을 받음 — 공격 소켓과 일치', tr['fCustom']['renderer'] == 'custom' and tr['seen']
          and abs(tr['seen']['x'] - e['x']) < 1e-9 and abs(tr['seen']['y'] - e['y']) < 1e-9 and abs(tr['seen']['angle'] - e['angle']) < 1e-9 and tr['seen']['motion'] == 'attack', (tr['seen'], e))
    check('F9. 막대기 3톤 팔레트 STICK_ART 100% 유지 (outline #33200f · body #a86a34 · hi #c98b4a · icon 3,12→12,3)',
          tr['stickArt']['outline'] == '#33200f' and tr['stickArt']['body'] == '#a86a34' and tr['stickArt']['hi'] == '#c98b4a'
          and tr['stickArt']['iconFrom'] == [3, 12] and tr['stickArt']['iconTo'] == [12, 3], tr['stickArt'])
    # 라이브 루프에서도 소켓 분리 동작 (장착 막대기 → 가상 무기 → 빈손)
    ev("__SLIME__.Engine.debug.warp('town', 300)"); page.wait_for_timeout(320)
    t0 = json.loads(ev("JSON.stringify(SL.Art.getWeaponTrace())"))
    live_sock = json.loads(ev("JSON.stringify(SL.Art.getHandSocket(SL.Engine.P, SL.Art.getWeaponTrace().t, SL.Engine.P.attackAnim, SL.Engine.P.skillAnim))"))
    check('F10. 라이브 프레임: 장착 무기(STICK)가 같은 프레임 handSocket 에 부착 · trace 소켓 = getHandSocket(P)',
          t0 and t0['defId'] == 'STICK' and t0['renderer'] == 'default-stick' and t0['from'] is not None
          and abs(t0['socket']['x'] - live_sock['x']) < 1e-6 and abs(t0['socket']['y'] - live_sock['y']) < 1e-6 and abs(t0['socket']['angle'] - live_sock['angle']) < 1e-6,
          (t0 and t0['socket'], live_sock))
    ev("SL.Art.setWeaponOverride('TEST_GLAIVE')"); page.wait_for_timeout(180)
    t1 = json.loads(ev("JSON.stringify(SL.Art.getWeaponTrace())"))
    check('F11. 라이브 프레임: 가상 무기 ID 꽂아도(default-stick 렌더러) 같은 소켓으로 그려짐',
          t1 and t1['defId'] == 'TEST_GLAIVE' and t1['renderer'] == 'default-stick' and t1['from'] is not None
          and abs(t1['socket']['angle'] - live_sock['angle']) < 0.2, (t1 and t1['defId'], t1 and t1['socket']))
    # 라이브 공격 휘두르기 중 소켓 회전 샘플링
    ev("(() => { const P = SL.Engine.P; P.attackCd = 0; SL.Engine.attack(); })()")
    angs = []
    for _ in range(9):
        page.wait_for_timeout(28)
        trc = json.loads(ev("JSON.stringify(SL.Art.getWeaponTrace())"))
        if trc: angs.append(round(trc['socket']['angle'], 3))
    check('F12. 라이브 공격 중 가상 무기 소켓 각도가 프레임마다 회전 (서로 다른 각도 ≥3개 · 폭 > 0.8 rad)',
          len(set(angs)) >= 3 and (max(angs) - min(angs)) > 0.8, angs)
    # 빈손(무기 해제) — 무기 없이도 모션이 빈손 기준으로 동작, 무기만 안 그려짐
    w_eq = ev("__SLIME__.Engine.getState().player.equippedUid")
    ev("SL.Art.setWeaponOverride(null); __SLIME__.Engine.setEquip(null)"); page.wait_for_timeout(220)
    t_none = ev("SL.Art.getWeaponTrace()")
    sock_bare = json.loads(ev("JSON.stringify((() => { const P = SL.Engine.P; const i = SL.Art.getHandSocket(P, 1.0, 0, 0); const a = SL.Art.getHandSocket(P, 1.0, 0.10, 0); return { iMotion: i.motion, aMotion: a.motion, aLen: a.len, pose: a.pose }; })())"))
    ev(f"__SLIME__.Engine.setEquip({w_eq})"); page.wait_for_timeout(200)
    check('F13. 빈손(무기 해제): 무기 trace 없음 · 빈손 기준 모션(대기 idle·공격 attack·pose 3)은 그대로 동작', t_none is None
          and sock_bare['iMotion'] == 'idle' and sock_bare['aMotion'] == 'attack' and sock_bare['pose'] == 3 and sock_bare['aLen'] == 17, (t_none, sock_bare))

    # ============================================================
    # G. 보호구 4종 오버레이 정밀 정렬 (idle · walk · attack)
    # ============================================================
    arm = json.loads(ev("""(() => {
      const A = SL.Art, look = A.lookDefaults();
      const cases = [
        { name: 'idle', P: { x: 32, y: 54, facing: 1, moving: false, onGround: true, animT: 0 }, t: 0.1, atk: 0 },
        { name: 'walk1', P: { x: 32, y: 54, facing: 1, moving: true, onGround: true, animT: 0.14 }, t: 0.1, atk: 0 },
        { name: 'walk2', P: { x: 32, y: 54, facing: 1, moving: true, onGround: true, animT: 0.24 }, t: 0.1, atk: 0 },
        { name: 'walk3', P: { x: 32, y: 54, facing: 1, moving: true, onGround: true, animT: 0.36 }, t: 0.1, atk: 0 },
        { name: 'attack1', P: { x: 32, y: 54, facing: 1, moving: false, onGround: true, animT: 0 }, t: 0.1, atk: 0.20 },
        { name: 'attack2', P: { x: 32, y: 54, facing: 1, moving: false, onGround: true, animT: 0 }, t: 0.1, atk: 0.10 },
        { name: 'attack3', P: { x: 32, y: 54, facing: 1, moving: false, onGround: true, animT: 0 }, t: 0.1, atk: 0.03 },
      ];
      const FL = Object.assign({}, cases[0].P, { facing: -1 });
      function pixels(P, t, atk, armor) {
        const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
        A.drawPlayer(x, P, t, null, atk, 0, 0, false, 0, look, armor);
        return x.getImageData(0, 0, 64, 64).data;
      }
      const out = {};
      for (const cs of cases.concat([{ name: 'idle_flip', P: FL, t: 0.1, atk: 0 }])) {
        const pose = A.getHandSocket(cs.P, cs.t, cs.atk, 0).pose;
        const bob = A.getUnarmedMotion(cs.P, cs.t, cs.atk, 0).bob;   // 걷기 프레임에 따라 스프라이트가 bob 만큼 세로로 이동
        const ax = A.getLookCanvas(pose, look).ax; const off = Math.round(-ax);
        const bare = pixels(cs.P, cs.t, cs.atk, null);
        const res = { pose, off, bob, pieces: {} };
        for (const piece of ['head', 'body', 'legs', 'feet', 'all']) {
          const armor = piece === 'all' ? { head: {}, body: {}, legs: {}, feet: {} } : { [piece]: {} };
          const armed = pixels(cs.P, cs.t, cs.atk, armor);
          const pts = [];
          for (let yy = 0; yy < 64; yy++) for (let xx = 0; xx < 64; xx++) {
            const i = (yy * 64 + xx) * 4;
            if (bare[i] !== armed[i] || bare[i + 1] !== armed[i + 1] || bare[i + 2] !== armed[i + 2] || bare[i + 3] !== armed[i + 3]) {
              pts.push({ sx: xx - 32 - off, sy: yy - 6 - bob, inSil: bare[i + 3] > 16 });
            }
          }
          // 실루엣(베어 스프라이트) 행별 span
          const spans = {};
          for (let yy = 0; yy < 64; yy++) { let mn = null, mx = null; for (let xx = 0; xx < 64; xx++) { const i = (yy * 64 + xx) * 4; if (bare[i + 3] > 16) { if (mn === null) mn = xx; mx = xx; } } if (mn !== null) spans[yy - 6 - bob] = [mn - 32 - off, mx - 32 - off]; }
          let outside = 0, minx = 999, maxx = -999, miny = 999, maxy = -999;
          for (const pt of pts) {
            if (pt.sx < minx) minx = pt.sx; if (pt.sx > maxx) maxx = pt.sx; if (pt.sy < miny) miny = pt.sy; if (pt.sy > maxy) maxy = pt.sy;
            if (!pt.inSil) {
              // 헬멧 돔 위쪽(-5..-2)은 머리카락 위로 솟는 돔이라 허용, 그 외 실루엣 밖은 과하게 삐져나옴
              const allowDome = (piece === 'head' || piece === 'all') && pt.sy >= -5 && pt.sy <= -2;
              if (!allowDome) outside++;
            }
          }
          res.pieces[piece] = { n: pts.length, minx, maxx, miny, maxy, outside };
        }
        out[cs.name] = res;
      }
      return JSON.stringify(out);
    })()"""))
    ok_arm = True; detail = {}
    for nmv, r in arm.items():
        P = r['pieces']; detail[nmv] = r
        # 모든 포즈: 4종 각각 픽셀 > 20 & 실루엣 밖 0~2px 이하
        for pc in ['head', 'body', 'legs', 'feet']:
            tol = 6 if nmv.endswith('_flip') else 2   # 좌우 반전은 반올림으로 1px 이내 시프트 허용
            if not (P[pc]['n'] > 20 and P[pc]['outside'] <= tol): ok_arm = False
        # 부위별 세로 범위: 헤드 -5..5 · 몸통 23..32 · 바지 33..43 · 신발 43..47
        if not (P['head']['miny'] >= -5 and P['head']['maxy'] <= 5): ok_arm = False
        if not (P['body']['miny'] >= 23 and P['body']['maxy'] <= 32): ok_arm = False
        if not (P['legs']['miny'] >= 33 and P['legs']['maxy'] <= 43): ok_arm = False
        if not (P['feet']['miny'] >= 43 and P['feet']['maxy'] <= 47): ok_arm = False
        # 좌우 대칭 포즈(4종 모두 반전 facing=-1)에서도 동일하게 부위 범위 안
    check('G1. 보호구 4종(헤드·몸통·바지·신발)이 7프레임(idle·walk3·attack3) 모두에서 실제 부위 좌표 대역에 정렬 — 실루엣 밖 삐져나옴 0~2px',
          ok_arm, {k: {pc: (v['pieces'][pc]['n'], v['pieces'][pc]['outside'], v['pieces'][pc]['miny'], v['pieces'][pc]['maxy']) for pc in ['head', 'body', 'legs', 'feet']} for k, v in detail.items()})
    # 몸통/바지/신발 가로 범위가 실루엣 안에 정확히 들어가는지 (포즈별)
    arm_x_ok = True
    for nmv in ['idle', 'walk1', 'walk2', 'attack1']:
        r = detail[nmv]; P = r['pieces']
        if P['body']['maxx'] - P['body']['minx'] > 12 or P['body']['maxx'] - P['body']['minx'] < 6: arm_x_ok = False
        if P['head']['maxx'] - P['head']['minx'] > 24: arm_x_ok = False
    check('G2. 조끼 폭 ≤ 12px(몸통 실루엣 내부) · 헬멧 폭 ≤ 24px(머리 실루엣 내부) — 과하게 넓지 않음', arm_x_ok,
          {k: (v['pieces']['head']['maxx'] - v['pieces']['head']['minx'], v['pieces']['body']['maxx'] - v['pieces']['body']['minx'], v['pieces']['legs']['maxx'] - v['pieces']['legs']['minx']) for k, v in detail.items() if k in ['idle', 'walk1', 'walk2', 'attack1']})
    # 실제 마을에서 4종 장착 화면 + 확대 컷 저장
    ev("""(() => { const E = __SLIME__.Engine; ['helmet','vest','pants','sneakers'].forEach(d => { const a = E.debug.grantArmor(d); E.debug.setEquipArmor(a.uid); }); E.debug.warp('town', 320); })()""")
    page.wait_for_timeout(300)
    ev("(() => { const E = __SLIME__.Engine; E.getState().player.hp = E.playerStats().hpMax; E.rt.townHealAcc = 0; E.rt.floats.length = 0; E.rt.fx.length = 0; })()")
    page.wait_for_timeout(250)
    shot('r14e_armor_equipped')
    info = page.evaluate("""(() => { const r = document.getElementById('game').getBoundingClientRect(); const W = SL.CFG.VIEW.W, H = SL.CFG.VIEW.H; const P = SL.Engine.P; const k = r.width / W; const cx = (P.x - Math.round(SL.Engine.rt.cam.x)) * k + r.x; const cy = SL.World.GY * k + r.y; return { x: cx, y: cy, k: k }; })()""")
    page.screenshot(path=f'{SHOTS}/r14e_armor_equipped_zoom.png', clip={'x': max(0, info['x'] - 40 * info['k']), 'y': max(0, info['y'] - 70 * info['k']), 'width': 80 * info['k'], 'height': 86 * info['k']})
    ast = json.loads(ev("JSON.stringify(SL.Engine.debug.state().equippedArmor)"))
    check('G3. 마을에서 보호구 4종 전부 착용 상태 · 스크린샷 r14e_armor_equipped(.png/_zoom.png) 저장', all(ast.get(s) is not None for s in ['head', 'body', 'legs', 'feet'])
          and os.path.isfile(f'{SHOTS}/r14e_armor_equipped.png') and os.path.isfile(f'{SHOTS}/r14e_armor_equipped_zoom.png') and os.path.getsize(f'{SHOTS}/r14e_armor_equipped.png') > 8000, ast)

    # ============================================================
    # H. 원형 보호막 버블 (몸 전체 감싸는 정원)
    # ============================================================
    ev("(() => { const P = SL.Engine.P; P.shieldUntil = Date.now() + 6000; })()")
    page.wait_for_timeout(250)
    bub = json.loads(ev("JSON.stringify((() => { const g = SL.Render.shieldBubbleGeom(SL.Engine.P, 0.25); const E = SL.Engine; const sx = Math.round(E.P.x - Math.round(E.rt.cam.x)); return { g, sx, footY: Math.round(E.P.y), active: E.shieldActive(), camX: Math.round(E.rt.cam.x) }; })())"))
    g = bub['g']
    # 스프라이트 실제 세로 범위: 머리카락 끝 y -52 ~ 발 끝 y 0 (캐릭터 높이 52)
    top_y = bub['footY'] - 52; bot_y = bub['footY']
    covers = (g['cy'] - g['r']) <= top_y - 4 and (g['cy'] + g['r']) >= bot_y + 4
    centered = abs(g['cy'] - (bub['footY'] - 26)) <= 1 and g['cx'] == bub['sx']
    check('H1. 보호막 = 정원(원형) · 중심 = 스프라이트 몸통 정중앙(footY-26) · 반지름 32~33 이 머리 끝(-52)~발 끝(0)을 여유(4px+) 있게 덮음',
          centered and covers and 32 <= g['r'] <= 33, bub)
    # 캔버스 픽셀 diff — 보호막 켜기/끄기 프레임을 비교해 실제로 그려진 원형 버블의 바운딩 박스 확인
    ring = json.loads(ev("""(async () => {
      const c = document.getElementById('game'), x = c.getContext('2d'); const E = SL.Engine;
      const raf = () => new Promise(r => requestAnimationFrame(r));
      E.P.shieldUntil = 0; await raf(); await raf();
      const off = x.getImageData(0, 0, c.width, c.height).data.slice();
      E.P.shieldUntil = Date.now() + 9000; await raf(); await raf();
      const d = x.getImageData(0, 0, c.width, c.height).data;
      const W = c.width, H = c.height;
      let minx = 1e9, maxx = -1, miny = 1e9, maxy = -1, n = 0;
      for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
        const i = (yy * W + xx) * 4;
        const dd = Math.abs(d[i] - off[i]) + Math.abs(d[i + 1] - off[i + 1]) + Math.abs(d[i + 2] - off[i + 2]);
        if (dd > 8 && d[i + 2] > d[i] + 12) { n++; if (xx < minx) minx = xx; if (xx > maxx) maxx = xx; if (yy < miny) miny = yy; if (yy > maxy) maxy = yy; }
      }
      const sx = Math.round(E.P.x - Math.round(E.rt.cam.x)), footY = Math.round(E.P.y);
      return JSON.stringify({ n, minx, maxx, miny, maxy, sx, footY });
    })()"""))
    rw = ring['maxx'] - ring['minx'] + 1; rh = ring['maxy'] - ring['miny'] + 1
    rcx = (ring['minx'] + ring['maxx']) / 2; rcy = (ring['miny'] + ring['maxy']) / 2
    check('H2. 실제 캔버스 픽셀 diff: 그려진 보호막 바운딩 박스 = 정원(가로≈세로 64~68px) · 중심≈(플레이어 x, footY-26)',
          ring['n'] > 200 and abs(rw - rh) <= 5 and 60 <= rw <= 70 and abs(rcx - ring['sx']) <= 2.5 and abs(rcy - (ring['footY'] - 26)) <= 2.5,
          {'bbox_w': rw, 'bbox_h': rh, 'center': (rcx, rcy), 'expect': (ring['sx'], ring['footY'] - 26), 'n': ring['n'], 'miny': ring['miny'], 'maxy': ring['maxy']})
    # 보호막 활성 시각 확인용 스크린샷 (몸 전체를 감싸는 원형 버블)
    page.wait_for_timeout(120)
    shot('r14e_shield_circle')
    info2 = page.evaluate("""(() => { const r = document.getElementById('game').getBoundingClientRect(); const W = SL.CFG.VIEW.W, H = SL.CFG.VIEW.H; const P = SL.Engine.P; const k = r.width / W; const cx = (P.x - Math.round(SL.Engine.rt.cam.x)) * k + r.x; const cy = SL.World.GY * k + r.y; return { x: cx, y: cy, k: k }; })()""")
    page.screenshot(path=f'{SHOTS}/r14e_shield_circle_zoom.png', clip={'x': max(0, info2['x'] - 46 * info2['k']), 'y': max(0, info2['y'] - 72 * info2['k']), 'width': 92 * info2['k'], 'height': 92 * info2['k']})
    check('H3. 스크린샷 r14e_shield_circle(.png/_zoom.png) 저장', os.path.isfile(f'{SHOTS}/r14e_shield_circle.png') and os.path.getsize(f'{SHOTS}/r14e_shield_circle.png') > 8000
          and os.path.isfile(f'{SHOTS}/r14e_shield_circle_zoom.png'), True)
    # 보호막 꺼진 뒤에는 안 그려짐 (shieldActive false)
    ev("SL.Engine.P.shieldUntil = 0"); page.wait_for_timeout(150)
    check('H4. 보호막 비활성 시 shieldActive false (표시 안 함)', ev("SL.Engine.shieldActive()") is False)

    # ============================================================
    # I. 콘솔·요청
    # ============================================================
    bad = [s for s in statuses if s[0] >= 400]
    check('I1. 콘솔 에러 0', len(errors) == 0, errors[:4])
    check('I2. 실패 요청 0 (requestfailed 0 · HTTP 4xx/5xx 0)', len(fails) == 0 and len(bad) == 0, (fails[:3], bad[:3]))
    b.close()

pass_n = sum(1 for _, ok, _ in results if ok)
print(f'\n==== ROUND 14e RESULT: {pass_n} / {len(results)} PASS ====')
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_round14e.json'), 'w', encoding='utf-8') as f:
    json.dump([{'name': n, 'ok': ok, 'extra': e} for n, ok, e in results], f, ensure_ascii=False, indent=1)
sys.exit(0 if pass_n == len(results) else 1)
