#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2026-12-29 라운드 13b (?v=20261229b) 검증

 1. 버전 표시 0.2v · 캐시 쿼리 ?v=20261229b · README 반영
 2. 인벤토리: 9열 정사각형 슬롯(아이콘 꽉 채움 · 우하단 개수) · 컴팩트 창 · 4카테고리 접기/펼치기 · 정렬
 3. 인벤토리 슬롯 클릭 → 세부 팝업(아이콘·이름·설명·핵심 항목·사용·1/2/3·닫기) · 사용/쿨타임 공유 · 닫기 위치
 4. 강화 컷신: 모루 + 망치 3연타 임팩트(플래시·충격파·스파크·흔들림) + 결과별 차별화(성공/실패/파괴/방지) · 결과 문구 4종 유지
 5. 막대기: 인벤/장비/강화 아이콘 ↔ 실제 장착 모습 통일 — 평범한 갈색 나무 막대기(같은 STICK_ART 팔레트·drawStickLine 공유)
"""
import functools, http.server, os, socketserver, threading, json, re, base64, io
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
VER = '?v=20261229b'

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
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))
    shot = lambda n, **kw: page.screenshot(path=f'{SHOTS}/{n}.png', **kw)

    def fresh():
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(500)
        page.click('#btn-new'); page.wait_for_timeout(200)
        if page.is_visible('#confirm-new-yes'):
            page.click('#confirm-new-yes'); page.wait_for_timeout(350)
        ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()")
        page.wait_for_timeout(120)

    def advance_until_dialogue_done(maxn=14):
        for _ in range(maxn):
            if not ev("!!__SLIME__.UI.getDialogue()"):
                return True
            ev("__SLIME__.UI.dialogueAdvance(); __SLIME__.UI.dialogueAdvance()")
            page.wait_for_timeout(35)
        return not ev("!!__SLIME__.UI.getDialogue()")

    def freeze(ms):
        page.evaluate("(ms) => { document.getAnimations().forEach(a => { try { a.pause(); a.currentTime = (a.effect.getTiming().delay || 0) + ms; } catch(e){} }); }", ms)

    def unfreeze():
        ev("document.getAnimations().forEach(a => { try { a.play(); } catch(e){} })")

    def expand_all():
        for c in ['전리품', '회복 아이템', '강화 아이템', '이동 아이템']:
            if '▼' in page.locator(f'[data-inv-cat="{c}"]').inner_text():
                page.click(f'[data-inv-cat="{c}"]'); page.wait_for_timeout(70)

    page.goto(URL, wait_until='load'); page.wait_for_timeout(700)

    # ============================================================
    # A. 버전 · 캐시 쿼리
    # ============================================================
    html = ev("(async () => await (await fetch('index.html')).text())()")
    check('A1. index.html 캐시 버전 ?v=20261229b 10개 · 이전 a 0개', html.count(VER) == 10 and '?v=20261229a' not in html, html.count(VER))
    check('A2. <title> · 로고 = 「모험의 숲 RPG 0.2v」 + 부제 0.2v · 0.12v 0건 · 옛 이름 0건',
          '<title>모험의 숲 RPG 0.2v</title>' in html and '>0.2v — 초록샘의 왕 —<' in html and '0.12v' not in html and '슬라임 연대기' not in html
          and page.inner_text('.logo') == '모험의 숲 RPG' and '0.2v' in page.inner_text('.logo-sub'), (page.inner_text('.logo'), page.inner_text('.logo-sub')))
    check('A3. CFG 버전 = 0.2v · GAME_FULL = 모험의 숲 RPG 0.2v',
          ev("SL.CFG.PROVISIONAL.GAME_VERSION") == '0.2v' and ev("SL.CFG.PROVISIONAL.GAME_FULL") == '모험의 숲 RPG 0.2v')
    src_all = ev("""(async () => { let s = ''; for (const f of ['index.html','css/style.css','js/config.js','js/world.js','js/audio.js','js/art.js','js/engine.js','js/render.js','js/net.js','js/ui.js','js/main.js']) s += await (await fetch(f)).text(); return s; })()""")
    check('A4. 앱 소스 전체에 0.12v 0건 · 0.2v 존재 · ?v=20261229a 0건', '0.12v' not in src_all and '0.2v' in src_all and '?v=20261229a' not in src_all)
    readme = ev("(async () => await (await fetch('README.md')).text())()")
    check('A5. README 제목·설정표 0.2v 반영 (0.12v 0건)', '# 모험의 숲 RPG 0.2v' in readme and '**모험의 숲 RPG 0.2v**' in readme and '0.12v' not in readme)
    art_src = ev("(async () => await (await fetch('js/art.js')).text())()")
    check('A6. art.js: 막대기 아이콘·drawWeapon 모두 공용 drawStickLine/STICK_ART 사용 (구 발광 끝단 색 0건)',
          'function drawStickLine' in art_src and "key === 'stick'" in art_src and art_src.count('drawStickLine(') >= 3
          and '#e2ad62' not in art_src and 'const STICK_ART' in art_src)

    # ============================================================
    # B. 인벤토리 — 정사각형 슬롯 · 컴팩트 창 · 카테고리
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.finishMain(2)"); page.wait_for_timeout(250); advance_until_dialogue_done(); page.wait_for_timeout(60)
    ev("""(() => { const E = __SLIME__.Engine; const d = E.debug;
      d.grantItem('slime_green', 3); d.grantItem('slime_yellow', 2); d.grantItem('shiny_green', 1); d.grantItem('shiny_black', 1);
      d.grantItem('protect_1', 2); d.grantItem('protect_3', 1); d.grantStone('common', 12); d.grantStone('rare', 1);
      d.grantItem('return_scroll', 1); d.grantItem('speed_potion', 1); d.grantItem('capsule_potion', 2);
      const st = E.getState(); st.player.potions = 3; d.setLevel(10); d.setHp(50); st.player.hp = 50; })()""")
    page.wait_for_timeout(100)
    page.keyboard.press('c'); page.wait_for_timeout(250)

    mbox = page.locator('.modal-box').bounding_box()
    check('B1. 인벤토리 창 컴팩트: 너비 440~520px · 높이 470px 이하 (화면 1280×720의 절반 미만)',
          440 <= mbox['width'] <= 520 and mbox['height'] <= 470 and mbox['width'] < 1280 * 0.45, (round(mbox['width'], 1), round(mbox['height'], 1)))
    cats = page.locator('.inv-cat-head').all_inner_texts()
    check('B2. 4카테고리 기본 접힘: 전리품 ▼ / 회복 아이템 ▼ / 강화 아이템 ▼ / 이동 아이템 ▼',
          len(cats) == 4 and all(k in cats[i] and '▼' in cats[i] for i, k in enumerate(['전리품', '회복 아이템', '강화 아이템', '이동 아이템'])), cats)
    check('B3. 카테고리 점선 구분선 (첫 카테고리 제외)',
          page.locator('.inv-cat').nth(1).evaluate("e => getComputedStyle(e).borderTopStyle") == 'dashed' and page.locator('.inv-cat').first.evaluate("e => getComputedStyle(e).borderTopStyle") == 'none')
    expand_all(); page.wait_for_timeout(120)
    cats2 = page.locator('.inv-cat-head').all_inner_texts()
    check('B4. 카테고리 클릭 → ▲ 펼침', all('▲' in t for t in cats2), cats2)

    cols = page.locator('.inv-grid-9').first.evaluate("e => getComputedStyle(e).gridTemplateColumns.split(' ').length")
    check('B5. 한 줄 9개 슬롯 (9열 그리드)', cols == 9 and page.locator('.inv-grid-9').count() == 4, cols)
    sl = page.locator('.inv-slot[data-inv-slot="slime_green"]')
    sb = sl.bounding_box()
    check('B6. 정사각형 슬롯 (가로=세로, 40~55px)', abs(sb['width'] - sb['height']) <= 0.6 and 40 <= sb['width'] <= 55, (round(sb['width'], 2), round(sb['height'], 2)))
    ib = sl.locator('.inv-img').bounding_box()
    img_fill = ib['width'] / sb['width']
    check('B7. 아이콘이 정사각형 칸을 꽉 채움 (이미지 박스 ≥ 75% · contain · pixelated)',
          img_fill >= 0.75 and abs(ib['width'] - ib['height']) <= 0.6
          and sl.locator('.inv-img').evaluate("e => getComputedStyle(e).objectFit") == 'contain'
          and sl.locator('.inv-img').evaluate("e => getComputedStyle(e).imageRendering") in ('pixelated', 'crisp-edges'), round(img_fill, 3))
    slot_txt = page.locator('.inv-slot').evaluate_all("els => els.map(e => e.innerText.trim())")
    check('B8. 슬롯 안에는 개수 배지 텍스트만 (긴 이름·설명·버튼 없음)', all(re.fullmatch(r'[×x]?\s*[0-9.]+[km]?', t) for t in slot_txt) and slot_txt[0] == '×3', slot_txt[:6])
    qb = sl.locator('.inv-qty').bounding_box()
    check('B9. 보유 개수 배지가 슬롯 우측 하단 (배지 중심이 슬롯 중심보다 오른쪽·아래 · 텍스트 ×3)',
          qb['x'] + qb['width'] / 2 > sb['x'] + sb['width'] / 2 and qb['y'] + qb['height'] / 2 > sb['y'] + sb['height'] / 2
          and qb['x'] + qb['width'] <= sb['x'] + sb['width'] + 0.5 and qb['y'] + qb['height'] <= sb['y'] + sb['height'] + 0.5
          and sl.locator('.inv-qty').inner_text() == '×3', (round(qb['x'], 1), round(qb['y'], 1), round(sb['x'], 1), round(sb['y'], 1)))
    gw = page.locator('.inv-grid-9').first.bounding_box()
    check('B10. 창 너비가 9개 슬롯 + 좌우 패딩에 딱 맞음 (모달-그리드 여백 ≤ 34px)',
          mbox['width'] - gw['width'] <= 34 and gw['x'] - mbox['x'] <= 20, round(mbox['width'] - gw['width'], 1))

    loot_order = page.locator('[data-cat="전리품"] .inv-slot').evaluate_all("els => els.map(e => e.dataset.key)")
    loot_canon = ['slime_green', 'shiny_green', 'slime_yellow', 'shiny_yellow', 'slime_red', 'shiny_red', 'slime_black', 'shiny_black']
    check('B11. 전리품 정렬 = 획득 가능 순서 (녹색 → 빛나는 녹색 → 황색 → 빛나는 황색 → …)',
          loot_order == sorted(loot_order, key=lambda k: loot_canon.index(k)) and 'slime_green' in loot_order and 'shiny_black' in loot_order, loot_order)
    enh_order = page.locator('[data-cat="강화 아이템"] .inv-slot').evaluate_all("els => els.map(e => e.dataset.key)")
    check('B12. 강화 아이템 정렬 = 레어도 높은 순 (★★★ 방지권/희귀 → ★ 방지권/일반)', enh_order[0] in ('protect_3', 'rare') and enh_order[-1] in ('protect_1', 'common') and len(enh_order) == 4, enh_order)

    # ============================================================
    # C. 슬롯 클릭 → 세부 팝업 · 사용 · 쿨타임 공유 · 1/2/3
    # ============================================================
    check('C0. 세부 팝업은 기본 닫힘', page.locator('#inv-detail').count() == 0)
    page.click('[data-inv-slot="potion"]'); page.wait_for_timeout(180)
    dtxt = page.inner_text('#inv-detail')
    check('C1. 슬롯 클릭 → 세부 팝업: 아이콘 + 이름(하위 HP 물약) + 설명(산딸기…) + 보유/회복/쿨타임 + 사용 버튼',
          page.locator('#inv-detail').count() == 1 and page.locator('.inv-detail-ico').count() == 1
          and '하위 HP 물약' in dtxt and '산딸기가 재료라서 상큼한 맛이 난다고 한다.' in dtxt
          and all(k in dtxt for k in ['보유', '회복', '쿨타임', '최대 HP의 10%', '5초'])
          and page.locator('#inv-detail [data-use="potion"]').count() == 1, dtxt.replace('\n', ' / '))
    qbtns = page.locator('#inv-detail .ic-qbtn').all_inner_texts()
    check('C2. 단축키 버튼은 모든 아이템 통일 「1」「2」「3」 숫자만', qbtns == ['1', '2', '3'], qbtns)
    page.locator('#inv-detail .ic-qbtn').nth(0).click(); page.wait_for_timeout(120)
    check('C3. 「1」 누르면 단축키 슬롯 1번에 등록 + 활성화 표시 (팝업 유지)',
          ev("__SLIME__.Engine.getState().quickSlots[0]") == 'potion' and page.locator('#inv-detail .ic-qbtn').nth(0).evaluate("e => e.classList.contains('on')") and page.locator('#inv-detail').count() == 1)
    hp0 = ev("__SLIME__.Engine.getState().player.hp")
    heal_exp = ev("Math.floor(__SLIME__.Engine.playerStats().hpMax * SL.CFG.POTION.healPct)")
    page.locator('#inv-detail [data-use="potion"]').click(); page.wait_for_timeout(150)
    s = st(); hp1 = s['hp']; cd1 = s['potionCd']
    check('C4. 세부 팝업 「사용」 → 최대 HP의 10% 회복(floor 22) · 보유 3→2 · 쿨타임 5초 시작 · 팝업 유지·보유 ×2 갱신',
          hp1 - hp0 == heal_exp and heal_exp == 22 and s['potions'] == 2 and cd1 > 4.0
          and page.locator('#inv-detail').count() == 1 and '×2' in page.locator('#inv-detail .inv-detail-rows').inner_text(), (hp0, hp1, heal_exp, s['potions'], round(cd1, 2)))
    check('C5. 팝업 뒤 슬롯 배지도 ×2 갱신', page.locator('.inv-slot[data-inv-slot="potion"] .inv-qty').inner_text() == '×2')
    # 세부 팝업 닫기 버튼(맨 아래 오른쪽) → 팝업만 닫히고 인벤토리 유지
    dbtn = page.locator('#inv-detail [data-inv-detail-close]'); dbb = dbtn.bounding_box(); dcb = page.locator('.inv-detail-card').bounding_box()
    check('C6. 세부 팝업 「닫기」 버튼이 팝업 맨 아래 오른쪽', dbb['x'] + dbb['width'] > dcb['x'] + dcb['width'] * 0.7 and dbb['y'] > dcb['y'] + dcb['height'] * 0.5, (dbb, dcb))
    dbtn.click(); page.wait_for_timeout(120)
    check('C7. 팝업 닫기 → 팝업만 닫히고 인벤토리 창 유지 · 카테고리 펼침 상태 유지', page.locator('#inv-detail').count() == 0 and ev("__SLIME__.UI.isModalOpen()") and all('▲' in t for t in page.locator('.inv-cat-head').all_inner_texts()))
    fbtn = page.locator('#modal-body .m-foot [data-foot-close]'); fbb = fbtn.bounding_box()
    check('C8. 인벤토리 「닫기」 버튼이 창 맨 아래 오른쪽', fbtn.inner_text() == '닫기' and fbb['x'] + fbb['width'] > mbox['x'] + mbox['width'] * 0.7 and fbb['y'] > mbox['y'] + mbox['height'] * 0.5, fbb)
    page.keyboard.press('c'); page.wait_for_timeout(80)   # 인벤토리 닫고 단축키 쿨타임 공유 확인
    ev("window.__q = JSON.stringify(__SLIME__.Engine.useQuickSlot(0))")
    check('C9. 단축키 슬롯과 쿨타임 공유 — 팝업 사용 직후 단축키 1 사용 불가', '"ok":false' in ev("window.__q") and ev("__SLIME__.Engine.quickSlotCount('potion')") == 2, ev("window.__q"))
    page.wait_for_timeout(5200)
    ev("__SLIME__.UI.openInventory()"); page.wait_for_timeout(150); expand_all(); page.wait_for_timeout(80)

    # 강화석 세부 팝업
    page.click('[data-inv-slot="common"]'); page.wait_for_timeout(150)
    stone = page.inner_text('#inv-detail')
    check('C10. 강화석 팝업: 이름「일반 강화석」 · 설명「★ 무기 강화에 사용할 수 있다.」 · 보유/대상/사용(대장간에서 사용 가능) · 사용 버튼 없음',
          '일반 강화석' in stone and '★ 무기 강화에 사용할 수 있다.' in stone and all(k in stone for k in ['보유', '대상', '사용', '대장간에서 사용 가능'])
          and page.locator('#inv-detail [data-use]').count() == 0 and page.locator('#inv-detail .ic-qbtn').all_inner_texts() == ['1', '2', '3'], stone.replace('\n', ' / '))
    # Esc → 팝업 먼저 닫힘
    page.keyboard.press('Escape'); page.wait_for_timeout(120)
    check('C11. Esc → 세부 팝업만 먼저 닫힘 (인벤토리 유지)', page.locator('#inv-detail').count() == 0 and ev("__SLIME__.UI.isModalOpen()"))
    page.click('[data-inv-slot="protect_1"]'); page.wait_for_timeout(150)
    prot = page.inner_text('#inv-detail')
    check('C12. 방지권 팝업: 이름「방지권 ★」 · 설명「★ 무기의 파괴를 방지해주는 유용한 도구.」 · 보유/대상만 (쿨타임 없음)',
          '방지권 ★' in prot and '★ 무기의 파괴를 방지해주는 유용한 도구.' in prot and '보유' in prot and '대상' in prot and '쿨타임' not in prot and page.locator('#inv-detail [data-use]').count() == 0, prot.replace('\n', ' / '))
    page.locator('#inv-detail [data-inv-detail-close]').click(); page.wait_for_timeout(100)
    page.click('[data-inv-slot="return_scroll"]'); page.wait_for_timeout(150)
    sc = page.inner_text('#inv-detail')
    check('C13. 이동 아이템 팝업: 초록샘 마을 귀환서 · 효과/주의(보스룸 사용 불가) · 사용 버튼 + 하위 신속 물약 슬롯 존재',
          '초록샘 마을 귀환서' in sc and '보스룸 사용 불가' in sc and page.locator('#inv-detail [data-use="return_scroll"]').count() == 1 and page.locator('.inv-slot[data-inv-slot="speed_potion"]').count() == 1, sc.replace('\n', ' / '))
    # 세부 팝업 바깥(딤 배경) 클릭 → 팝업 닫힘
    page.mouse.click(470, 400); page.wait_for_timeout(120)
    check('C14. 팝업 바깥 어두운 배경 클릭 → 세부 팝업 닫힘 (인벤토리 유지)', page.locator('#inv-detail').count() == 0 and ev("__SLIME__.UI.isModalOpen()"))
    # 대표 스크린샷: 슬롯 (전체 펼침 · 팝업 닫힘)
    ev("document.getElementById('modal-body').scrollTop = 0"); page.wait_for_timeout(100)
    shot('r13b_inventory_slots')
    # 대표 스크린샷: 세부 팝업 (물약)
    page.click('[data-inv-slot="potion"]'); page.wait_for_timeout(180)
    shot('r13b_inventory_detail')
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # D. 강화 컷신 — 모루 + 망치 3연타 + 결과별 연출 · 결과 문구 4종 유지
    # ============================================================
    ev("""(() => { const E = __SLIME__.Engine; const st = E.getState(); E.debug.setEnh(st.weapons[0].uid, 9);
      E.debug.grantStone('common', 200); E.debug.grantItem('protect_1', 8); E.debug.warp('town', 246); })()""")
    page.wait_for_timeout(200)
    def open_enhance():
        ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(60)
        ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(180)
        page.click('#forge-type-weapon'); page.wait_for_timeout(130)
        page.click('[data-pick-uid]'); page.wait_for_timeout(110)
        page.click('#btn-pick-go'); page.wait_for_timeout(170)
    open_enhance()
    idle = json.loads(ev("""JSON.stringify((() => { const s = document.querySelector('#enh-stage'); return {
      anim: s.dataset.anim, cls: s.className, anvil: s.querySelectorAll('.enh2-anvil svg').length, hammer: s.querySelectorAll('.enh2-hammer svg').length,
      floor: s.querySelectorAll('.enh2-floor').length, sparks: s.querySelectorAll('.enh2-sparks i').length, stars: s.querySelectorAll('.enh2-stars i').length,
      smoke: s.querySelectorAll('.enh2-smoke i').length, shards: s.querySelectorAll('.enh2-shards i').length, cracks: s.querySelectorAll('.enh2-cracks svg').length,
      shield: s.querySelectorAll('.enh2-shield svg').length, impact: s.querySelectorAll('.enh2-impact').length, ring: s.querySelectorAll('.enh2-ring').length,
      flash: s.querySelectorAll('.enh2-flash').length, pop: s.querySelectorAll('#enh-pop').length }; })())"""))
    check('D1. 강화 무대 구성: 모루·망치 SVG · 바닥 · 스파크16/별10/연기8/파편16 · 균열·보호막·임팩트·링·플래시 (대기 시 팝업 없음)',
          idle['anim'] == 'idle' and idle['anvil'] == 1 and idle['hammer'] == 1 and idle['floor'] == 1 and idle['sparks'] == 16 and idle['stars'] == 10
          and idle['smoke'] == 8 and idle['shards'] == 16 and idle['cracks'] == 1 and idle['shield'] == 1 and idle['impact'] == 1 and idle['ring'] == 1 and idle['flash'] == 1 and idle['pop'] == 0, idle)
    ev("window.__rnd = Math.random; Math.random = () => 0.01")

    # --- 1단계(시도): 3연타 임팩트
    page.click('#btn-do-enhance'); page.wait_for_timeout(160)
    att = json.loads(ev("""JSON.stringify((() => { const s = document.querySelector('#enh-stage'); const cs = e => getComputedStyle(document.querySelector(e)).animationName;
      return { anim: s.dataset.anim, cls: s.className, stage: getComputedStyle(s).animationName, hammer: cs('.enh2-hammer'), impact: cs('.enh2-impact'), impAfter: getComputedStyle(document.querySelector('.enh2-impact'), '::after').animationName,
        weapon: cs('.enh2-weapon'), spark: cs('.enh2-sparks i'), anims: document.getAnimations().length, banner: document.getElementById('enh-banner').innerText }; })())"""))
    check('D2. 시도 연출: anim-attempt · 무대 미세 흔들림(enhForgeRumble) · 망치 3연타(enhHammerStrike) · 임팩트 플래시/충격파 · 스파크 · 무기 기대 흔들림',
          att['anim'] == 'attempt' and 'anim-attempt' in att['cls'] and att['stage'] == 'enhForgeRumble' and att['hammer'] == 'enhHammerStrike'
          and att['impact'] == 'enhImpactFlash' and att['impAfter'] == 'enhImpactRing' and att['weapon'] == 'enhWeaponAnticipate'
          and att['spark'] == 'enhSparkFly' and att['anims'] >= 20 and att['banner'] == '강화 중…', att)
    # 시도 연출 중 프레임 확인: 망치가 3회 스윙하는 키프레임(enhHammerStrike)에 3개 타격 지점(20/42/73%) 존재
    kf_txt = ev("""(() => { for (const sh of document.styleSheets) { for (const r of sh.cssRules) { if (r.type === 7 && r.name === 'enhHammerStrike') return r.cssText; } } return ''; })()""")
    hits = [20, 42, 73]
    check('D3. 망치 키프레임에 3연타 타격 지점(20%·42%·73%)과 임팩트 플래시 3회가 들어 있음',
          all(f'{h}%' in kf_txt for h in hits) and '36deg' in kf_txt and ev("""(() => { for (const sh of document.styleSheets) { for (const r of sh.cssRules) { if (r.type === 7 && r.name === 'enhImpactFlash') return (r.cssText.match(/21%|43%|75%/g) || []).length === 3; } } return false; })()"""), kf_txt[:80])

    # --- 결과: 성공
    page.wait_for_timeout(820)   # ~980ms → 시도(850ms) 종료 후 결과 약 130ms 경과
    suc = json.loads(ev("""JSON.stringify((() => { const s = document.querySelector('#enh-stage'); const cs = (e, ps) => getComputedStyle(document.querySelector(e), ps || null).animationName;
      return { anim: s.dataset.anim, cls: s.className, pop: (document.getElementById('enh-pop') || {}).innerText, popAnim: cs('#enh-pop'),
        ring: cs('.enh2-ring', '::before'), ring2: cs('.enh2-ring', '::after'), stars: cs('.enh2-stars i'), sparks: cs('.enh2-sparks i'), flash: cs('.enh2-flash'),
        weapon: cs('.enh2-weapon'), banner: document.getElementById('enh-banner').innerText, bannerCls: document.getElementById('enh-banner').className }; })())"""))
    check('D4. 성공 연출: anim-success · 황금빛 폭발 링(2겹) · 상승하는 별 · 스파크 · 밝은 플래시 · 무기 바운스 · 「강화 성공!」 팝인',
          suc['anim'] == 'success' and 'anim-success' in suc['cls'] and suc['pop'] == '강화 성공!' and suc['popAnim'] == 'enhPopIn'
          and suc['ring'] == 'enhRingExpand' and suc['ring2'] == 'enhRingExpand' and suc['stars'] == 'enhStarRise' and suc['sparks'] == 'enhSparkFly'
          and suc['flash'] == 'enhWhiteFlash' and suc['weapon'] == 'enhBounceUp', {k: suc[k] for k in ('anim','pop','ring','stars','flash','weapon')})
    check('D5. 성공 결과 안내 문구 유지: 「강화 성공!」 / 「막대기 ★ +9 → +10」 / 「추가 공격력 증가율 +9.5%」',
          suc['banner'] == '강화 성공!\n막대기 ★ +9 → +10\n추가 공격력 증가율 +9.5%', suc['banner'].replace('\n', ' | '))
    # 대표 스크린샷: 강화 연출(성공 폭발 링 + 팝인) — 애니메이션을 380ms에 고정해 결정적으로 캡처
    ev("document.getElementById('modal-body').scrollTop = 0"); page.wait_for_timeout(30)
    freeze(380); page.wait_for_timeout(40)
    shot('r13b_enhance_cutscene')
    unfreeze()
    page.wait_for_timeout(1250)   # idle 복귀 (850+1400=2250)

    # --- 결과: 실패 (+11: 성공47 실패47 파괴6.5 → 0.55 = 실패)
    ev("Math.random = () => 0.55")
    page.click('#btn-do-enhance'); page.wait_for_timeout(1010)
    fail = json.loads(ev("""JSON.stringify((() => { const s = document.querySelector('#enh-stage'); const cs = e => getComputedStyle(document.querySelector(e)).animationName;
      return { anim: s.dataset.anim, pop: (document.getElementById('enh-pop') || {}).innerText, smoke: cs('.enh2-smoke i'), cracks: cs('.enh2-cracks'), stage: getComputedStyle(s).animationName,
        flash: cs('.enh2-flash'), weapon: cs('.enh2-weapon'), shards: cs('.enh2-shards i'), shieldDisp: getComputedStyle(s.querySelector('.enh2-shield')).display,
        banner: document.getElementById('enh-banner').innerText }; })())"""))
    check('D6. 실패 연출: 회색·붉은 연기 퍼프 · 미세 균열 · 흔들림 · 「강화 실패...」 팝인 (보호막·파편 없음)',
          fail['anim'] == 'fail' and fail['pop'] == '강화 실패...' and fail['smoke'] == 'enhSmokeUp' and fail['cracks'] == 'enhCrackIn'
          and fail['stage'] == 'enhShakeSoft' and fail['flash'] == 'enhFadeFlash' and fail['weapon'] == 'enhDimDrop' and fail['shards'] == 'none' and fail['shieldDisp'] == 'none',
          {k: fail[k] for k in ('anim','pop','smoke','cracks','stage')})
    check('D7. 실패 결과 안내 문구 유지: 「강화 실패...」 / 「강화 단계가 유지됩니다.」 · 단계 +10 유지',
          fail['banner'] == '강화 실패...\n강화 단계가 유지됩니다.' and st()['weapons'][0]['enh'] == 10, (fail['banner'].replace('\n', ' | '), st()['weapons'][0]['enh']))
    page.wait_for_timeout(1300)

    # --- 결과: 파괴 (+11 0.50 → 파괴 구간 [47, 53.5))
    ev("Math.random = () => 0.50")
    page.click('#btn-do-enhance'); page.wait_for_timeout(1010)
    dest = json.loads(ev("""JSON.stringify((() => { const s = document.querySelector('#enh-stage'); const cs = e => getComputedStyle(document.querySelector(e)).animationName;
      return { anim: s.dataset.anim, pop: (document.getElementById('enh-pop') || {}).innerText, cracks: cs('.enh2-cracks'), cracksSvg: cs('.enh2-cracks svg') || '',
        shards: cs('.enh2-shards i'), flash: cs('.enh2-flash'), weapon: cs('.enh2-weapon'), stage: getComputedStyle(s).animationName,
        banner: document.getElementById('enh-banner').innerText }; })())"""))
    check('D8. 파괴 연출: 균열 확산(enhCrackBurst) · 파편 산산조각(enhShardFly) · 어두운 플래시(enhDarkFlash) · 강한 흔들림 · 「강화 실패...」',
          dest['anim'] == 'destroy' and dest['pop'] == '강화 실패...' and dest['cracks'] == 'enhCrackBurst' and dest['shards'] == 'enhShardFly'
          and dest['flash'] == 'enhDarkFlash' and dest['weapon'] == 'enhBreakAway' and dest['stage'] == 'enhShakeHard', {k: dest[k] for k in ('anim','pop','cracks','shards','flash','stage')})
    s = st()
    check('D9. 파괴 결과 안내 문구 유지: 「강화 실패...」 / 「장비가 파괴되었습니다.」 · 무기 제거',
          dest['banner'] == '강화 실패...\n장비가 파괴되었습니다.' and len(s['weapons']) == 0, (dest['banner'].replace('\n', ' | '), len(s['weapons'])))
    page.wait_for_timeout(1300)

    # --- 결과: 파괴 방지 (+20 → +21, 방지권 4장)
    ev("""(() => { const E = __SLIME__.Engine; const w = E.debug.giveStick(); E.debug.setEnh(w.uid, 20); E.debug.grantStone('common', 80); E.debug.grantItem('protect_1', 5);
      E.setEquip(w.uid); window.__wuid = w.uid; })()""")
    open_enhance()
    page.check('#enh-protect'); page.wait_for_timeout(130)
    prot_before = st()['items']['protect_1']
    ev("Math.random = () => 0.30")   # +21 파괴 구간 [18.5, 40)
    page.click('#btn-do-enhance'); page.wait_for_timeout(1010)
    prot = json.loads(ev("""JSON.stringify((() => { const s = document.querySelector('#enh-stage'); const sh = s.querySelector('.enh2-shield'); const cs = e => getComputedStyle(e).animationName;
      return { anim: s.dataset.anim, pop: (document.getElementById('enh-pop') || {}).innerText, disp: getComputedStyle(sh).display, shield: cs(sh), svg: cs(sh.querySelector('svg')),
        shards: cs(s.querySelector('.enh2-shards i')), cracks: getComputedStyle(s.querySelector('.enh2-cracks')).opacity, flash: cs(s.querySelector('.enh2-flash')),
        ring: getComputedStyle(s.querySelector('.enh2-ring'), '::before').animationName, banner: document.getElementById('enh-banner').innerText }; })())"""))
    check('D10. 파괴 방지 연출: 파란·금빛 육각 보호막 돔(display flex · 확대 플래시) · 「파괴 방지!」 팝인 · 파편/균열 없음 · 링·플래시',
          prot['anim'] == 'protected' and prot['pop'] == '파괴 방지!' and prot['disp'] == 'flex' and prot['shield'] == 'enhShieldFlash' and prot['svg'] == 'enhShieldSvg'
          and prot['shards'] == 'none' and prot['cracks'] == '0' and prot['flash'] == 'enhWhiteFlash' and prot['ring'] == 'enhRingExpand',
          {k: prot[k] for k in ('anim','pop','disp','shield','svg','shards','cracks')})
    s = st()
    wid = ev("window.__wuid")
    wcur = next((w for w in s['weapons'] if w['uid'] == wid), None)
    check('D11. 방지권 보호 결과 문구 유지: 「강화 실패...」 / 「파괴 방지권이 사용되어 장비가 보존되었습니다.」 / 「강화 단계는 유지됩니다.」 · 방지권 4장 소모 · +20 유지',
          prot['banner'] == '강화 실패...\n파괴 방지권이 사용되어 장비가 보존되었습니다.\n강화 단계는 유지됩니다.' and wcur and wcur['enh'] == 20 and s['items']['protect_1'] == prot_before - 4,
          (prot['banner'].replace('\n', ' | '), wcur, s['items']['protect_1'], prot_before))
    page.wait_for_timeout(1300)
    ev("Math.random = window.__rnd")
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # E. 막대기 아이콘 ↔ 실제 장착 모습 통일
    # ============================================================
    stick = ev("""(async () => {
      const pal = SL.Art.STICK_ART; const url = SL.Render.iconURL('stick');
      const img = new Image(); img.src = url; await img.decode();
      const c = document.createElement('canvas'); c.width = 16; c.height = 16; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, 16, 16).data; const cols = {};
      for (let i = 0; i < d.length; i += 4) { if (d[i+3] === 0) continue; const k = '#' + [d[i], d[i+1], d[i+2]].map(v => v.toString(16).padStart(2, '0')).join(''); cols[k] = (cols[k] || 0) + 1; }
      return { pal, cols, url, hasSvg: SL.Art.drawStickLine ? true : false };
    })()""")
    pal = stick['pal']
    keys = set(stick['cols'].keys())
    check('E1. 막대기 공통 팔레트 STICK_ART: 진한 갈색 외곽선 + 몸통 갈색 + 밝은 갈색 (3톤)',
          pal['outline'] == '#33200f' and pal['body'] == '#a86a34' and pal['hi'] == '#c98b4a' and stick['hasSvg'], pal)
    check('E2. 막대기 아이콘(인벤/장비/강화/상점 공용)이 정확히 그 3톤만 사용 — 발광·장식·옹이 색 없음',
          keys == {pal['outline'], pal['body'], pal['hi']} and all(v > 0 for v in stick['cols'].values()), stick['cols'])

    # 장착 후 실제 플레이어가 든 막대기 픽셀이 같은 팔레트로 그려지는지 확인 + 대표 비교 이미지용 캡처
    ev("""(() => { const E = __SLIME__.Engine; const st = E.getState(); E.setEquip(st.weapons[0].uid); E.debug.warp('meadow', 250); E.debug.setPos(250); })()""")
    page.wait_for_timeout(450)
    ingame = ev("""(() => {
      const E = __SLIME__.Engine; const pal = SL.Art.STICK_ART; const c = document.getElementById('game'); const x = c.getContext('2d');
      const k = c.width / 480; const sx = Math.round((E.P.x - E.rt.cam.x) * k), sy = Math.round(E.P.y * k);
      const rx = Math.max(0, sx - Math.round(36 * k)), ry = Math.max(0, sy - Math.round(46 * k)), rw = Math.round(72 * k), rh = Math.round(60 * k);
      const d = x.getImageData(rx, ry, rw, rh).data; const want = {}; [pal.outline, pal.body, pal.hi].forEach(h => want[h] = 0);
      const h2 = v => v.toString(16).padStart(2, '0');
      for (let i = 0; i < d.length; i += 4) { if (d[i+3] < 255) continue; const hx = '#' + h2(d[i]) + h2(d[i+1]) + h2(d[i+2]); if (hx in want) want[hx]++; }
      // 비교 이미지용: 네이티브 픽셀 크롭 (44×40 @480×270)
      const cx0 = Math.max(0, Math.round(E.P.x - E.rt.cam.x) - 22), cy0 = Math.max(0, Math.round(E.P.y) - 36);
      const cc = document.createElement('canvas'); cc.width = 44; cc.height = 40; const cctx = cc.getContext('2d'); cctx.imageSmoothingEnabled = false;
      cctx.drawImage(c, cx0 * k, cy0 * k, 44 * k, 40 * k, 0, 0, 44, 40);
      return { counts: want, crop: cc.toDataURL(), cw: c.width, ch: c.height, k };
    })()""")
    cnt = ingame['counts']
    check('E3. 실제 장착 막대기(캔버스 픽셀)가 아이콘과 똑같은 3톤 팔레트로 그려짐 (외곽선·몸통·하이라이트 모두 검출)',
          cnt[pal['outline']] >= 15 and cnt[pal['body']] >= 8 and cnt[pal['hi']] >= 4, (cnt, ingame['cw'], ingame['ch'], round(ingame['k'], 2)))

    # 대표 비교 이미지 r13b_stick_match.png (PIL 합성: 아이콘 ×10 ↔ 실제 장착 ×10 + 팔레트)
    try:
        from PIL import Image, ImageDraw, ImageFont
        icon_bytes = base64.b64decode(stick['url'].split(',', 1)[1])
        icon = Image.open(io.BytesIO(icon_bytes)).convert('RGBA')
        bg = Image.new('RGBA', (16, 16), (251, 241, 220, 255)); bg.alpha_composite(icon)
        icon_z = bg.resize((160, 160), Image.NEAREST)
        crop_bytes = base64.b64decode(ingame['crop'].split(',', 1)[1])
        crop = Image.open(io.BytesIO(crop_bytes)).convert('RGBA')
        crop_z = crop.resize((crop.width * 10, crop.height * 10), Image.NEAREST)
        W = 1020; H = 160 + max(160, crop_z.height) + 190
        comp = Image.new('RGB', (W, H), (242, 226, 192))
        dr = ImageDraw.Draw(comp)
        fp = '/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf'
        f_big = ImageFont.truetype(fp, 26); f_mid = ImageFont.truetype(fp, 19); f_sm = ImageFont.truetype(fp, 16)
        dr.rectangle([0, 0, W, 58], fill=(92, 59, 34))
        dr.text((24, 14), '막대기 아이콘 ↔ 실제 장착 모습  (같은 픽셀 · 같은 3톤 갈색 · 같은 굵기)', font=f_big, fill=(255, 242, 168))
        x1 = 44; y1 = 92
        dr.rectangle([x1 - 8, y1 - 8, x1 + 168, y1 + 168], fill=(251, 241, 220), outline=(92, 59, 34), width=3)
        comp.paste(icon_z, (x1, y1), icon_z)
        dr.text((x1 - 4, y1 + 178), '인벤/장비/강화/상점 아이콘 (16×16, ×10)', font=f_mid, fill=(58, 36, 20))
        x2 = 460
        dr.rectangle([x2 - 8, y1 - 8, x2 + crop_z.width + 8, y1 + crop_z.height + 8], fill=(251, 241, 220), outline=(92, 59, 34), width=3)
        comp.paste(crop_z, (x2, y1), crop_z)
        dr.text((x2 - 4, y1 + crop_z.height + 10), '실제 장착 모습 — 플레이어 손에 든 막대기 (×10)', font=f_mid, fill=(58, 36, 20))
        yb = y1 + max(160, crop_z.height) + 58
        dr.text((44, yb), '공용 팔레트 STICK_ART (drawItemIcon · drawWeapon 이 같은 drawStickLine 공유):', font=f_sm, fill=(58, 36, 20))
        for i, (nm, hx) in enumerate([('외곽선', pal['outline']), ('몸통', pal['body']), ('하이라이트', pal['hi'])]):
            xx = 44 + i * 300
            rgb = tuple(int(hx[j:j + 2], 16) for j in (1, 3, 5))
            dr.rectangle([xx, yb + 30, xx + 44, yb + 74], fill=rgb, outline=(28, 26, 36), width=2)
            dr.text((xx + 54, yb + 38), f'{nm} {hx}', font=f_mid, fill=(58, 36, 20))
        comp.save(f'{SHOTS}/r13b_stick_match.png')
        check('E4. 대표 비교 스크린샷 저장: r13b_stick_match.png (아이콘 ×10 ↔ 실제 장착 ×10 + 팔레트)', os.path.exists(f'{SHOTS}/r13b_stick_match.png'))
    except Exception as e:
        check('E4. 대표 비교 스크린샷 저장: r13b_stick_match.png', False, repr(e))

    # ============================================================
    # F. 콘솔/요청 · 대표 스크린샷 확인
    # ============================================================
    for fn in ['r13b_inventory_slots.png', 'r13b_inventory_detail.png', 'r13b_enhance_cutscene.png', 'r13b_stick_match.png']:
        check(f'F. 대표 스크린샷 존재: {fn}', os.path.exists(f'{SHOTS}/{fn}') and os.path.getsize(f'{SHOTS}/{fn}') > 3000, os.path.getsize(f'{SHOTS}/{fn}') if os.path.exists(f'{SHOTS}/{fn}') else 0)
    check('G1. 콘솔 에러 0', len(errors) == 0, errors[:5])
    check('G2. 실패 요청 0 (requestfailed 0 · HTTP 4xx/5xx 0)', len(fails) == 0, fails[:4])
    b.close()

pass_n = sum(1 for _, ok, _ in results if ok)
print(f'\n==== ROUND 13b RESULT: {pass_n} / {len(results)} PASS ====')
with open(os.path.join(ROOT, 'tests', 'report_round13b.json'), 'w', encoding='utf-8') as f:
    json.dump([{'name': n, 'ok': ok, 'extra': e} for n, ok, e in results], f, ensure_ascii=False, indent=1)
import sys
sys.exit(0 if pass_n == len(results) else 1)
