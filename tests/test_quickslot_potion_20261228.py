#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""슬라임 연대기 — 2026-12-28 3차 수정 검증
① 하단 dock: 무기/인벤/퀘스트 3개만 (물약·강화 버튼 제거 · 강화는 대장장이 NPC)
② 물약: 20G · 개수 제한 없음(무제한 구매·보유)
③ 중앙 하단 단축키 슬롯 1·2·3 (좌상단 숫자 · 가운데 아이콘만(이름 X) · 우하단 xN)
   · 인벤토리 툴팁에서 단축키 1/2/3 등록·해제 (물약·점액·강화석 모두 등록 가능)
   · 키 1/2/3 · 슬롯 클릭으로 사용: 물약 회복/차감, 불가 아이템 "사용할 수 있는 아이템이 아닙니다.",
     보유 0개 "보유한 아이템이 없습니다." · 채팅 입력 중 키 가드 · 새로고침 후 유지
④ 강화석 사용량: +1~+5 = 1,2,3,4,5개 · +6 = 7개(+10 = 17개)
⑤ 모바일 390×844: 단축키 3칸 / 소통창 / 스킬 슬롯 / 하단 dock 겹침 0
스크린샷: /workspace/work/slime-rpg-shots/
"""
import functools, http.server, os, socketserver, threading, json, time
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

handler = functools.partial(Quiet, directory=ROOT)
socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 0), handler)
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/index.html'

errors, fails = [], []

def make_page(ctx, errs, fls):
    pg = ctx.new_page()
    pg.on('console', lambda m: errs.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    pg.on('pageerror', lambda e: errs.append(f'[pageerror] {e}'))
    pg.on('requestfailed', lambda r: fls.append(f'{r.url} {r.failure}'))
    pg.on('response', lambda r: fls.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None)
    return pg

def fresh(pg, ev=None):
    evf = ev or (lambda js: pg.evaluate(js))
    evf("localStorage.clear()")
    pg.reload(wait_until='load'); pg.wait_for_timeout(500)
    pg.click('#btn-new'); pg.wait_for_timeout(200)
    if pg.is_visible('#confirm-new-yes'):
        pg.click('#confirm-new-yes'); pg.wait_for_timeout(380)
    if pg.is_visible('#modal'): evf("__SLIME__.UI.closeModal()")
    pg.wait_for_timeout(150)

with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
    page = make_page(ctx, errors, fails)
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))
    shot = lambda n, **kw: page.screenshot(path=f'{SHOTS}/{n}.png', **kw)

    page.goto(URL, wait_until='load'); page.wait_for_timeout(700)

    # ============================================================
    # A. dock 정리 · 단축키 슬롯 기본(빈칸 3칸) · 배치
    # ============================================================
    fresh(page)
    dock = json.loads(ev("""JSON.stringify((() => {
      const btns = [...document.querySelectorAll('#bottom-dock .dock-btn')].map(b => b.dataset.open + ':' + b.dataset.key);
      const qs = [...document.querySelectorAll('#quick-slots .quick-slot')].map(b => { const r = b.getBoundingClientRect();
        return { key: b.querySelector('.quick-key').textContent, empty: b.classList.contains('empty'), imgDisp: getComputedStyle(b.querySelector('.quick-img')).display,
          cntDisp: getComputedStyle(b.querySelector('.quick-count')).display, w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y), right: Math.round(r.right), bottom: Math.round(r.bottom) }; });
      const r = id => { const e = document.getElementById(id); if (!e) return null; const q = e.getBoundingClientRect(); return { x: Math.round(q.x), y: Math.round(q.y), right: Math.round(q.right), bottom: Math.round(q.bottom), w: Math.round(q.width), h: Math.round(q.height) }; };
      return { btns, hasPotion: !!document.querySelector('#bottom-dock [data-open="potion"]'), hasEnh: !!document.querySelector('#bottom-dock [data-open="enhance"]'),
        qs, dock: r('bottom-dock'), stage: r('stage'), quick: r('quick-slots'), skills: r('skill-slots'), chat: r('chat-panel') };
    })())"""))
    ov = lambda a, c: a and c and not (a['right'] <= c['x'] or c['right'] <= a['x'] or a['bottom'] <= c['y'] or c['bottom'] <= a['y'])
    qs0 = dock['qs']
    check('① 하단 dock 버튼은 상태·무기·인벤토리·퀘스트 4개 아이콘(Z/X/C/V)만 (물약·강화 버튼 제거)', dock['btns'] == ['status:Z', 'weapon:X', 'inventory:C', 'quests:V'] and (not dock['hasPotion']) and (not dock['hasEnh']), dock['btns'])
    check('③ 중앙 하단 단축키 슬롯 3칸: 빈 정사각형 · 좌상단 숫자 1·2·3 · 아이콘/개수 숨김',
          len(qs0) == 3 and [q['key'] for q in qs0] == ['1', '2', '3'] and all(q['empty'] and q['imgDisp'] == 'none' and q['cntDisp'] == 'none' for q in qs0)
          and all(abs(q['w'] - q['h']) <= 1 for q in qs0), qs0)
    center = (dock['quick']['x'] + dock['quick']['right']) / 2; scenter = (dock['stage']['x'] + dock['stage']['right']) / 2
    check('③ 단축키 슬롯은 화면 중앙 하단 · dock 바로 위 (겹침 0) · 스킬 슬롯/소통창과 겹침 0',
          abs(center - scenter) <= 2 and dock['quick']['bottom'] <= dock['dock']['y'] + 1
          and not ov(dock['quick'], dock['dock']) and not ov(dock['quick'], dock['skills']) and not ov(dock['quick'], dock['chat']),
          (center, scenter, dock['quick'], dock['dock'], dock['skills']))
    shot('quick_empty_slots')

    # ============================================================
    # B. 물약 20G · 개수 제한 없음
    # ============================================================
    ev("__SLIME__.Engine.debug.grantGold(500)")
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(160)
    page.click('#modal-body [data-act="shop"]'); page.wait_for_timeout(180)
    shop_txt = page.inner_text('#modal-body')
    prices = ev("document.querySelector('#modal-body .m-price').textContent")
    for i in range(5):
        page.click('#modal-body [data-buy="potion"]'); page.wait_for_timeout(90)
    s = st()
    check('② 물약 상점: 「하위 HP 물약」 20 G · 최대 HP 10% 회복 · 쿨타임 5초 안내 · 5개 연속 구매 (20G × 5, 개수 제한 없음)', prices == '20 G' and s['potions'] == 5 and s['gold'] == 500 - 100 and '하위 HP 물약' in shop_txt and '10%' in shop_txt and '5초' in shop_txt, (prices, s['potions'], s['gold'], shop_txt.replace('\n', ' ')[:110]))
    check('② 5개 보유 중에도 구매 버튼 활성 · "최대 3개" 문구 없음', (not page.is_disabled('#modal-body [data-buy="potion"]')) and '최대 3개' not in shop_txt and '3개까지만' not in shop_txt, shop_txt.replace('\n', ' ')[:120])
    shot('potion_shop_20g')
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # C. 인벤토리 툴팁 → 단축키 등록 (물약 · 점액 · 강화석)
    # ============================================================
    ev("(() => { const s = __SLIME__.Engine.getState(); s.items.slime_green = 3; s.stones.common = 5; __SLIME__.Engine.save(); __SLIME__.UI.openInventory(); })()")
    page.wait_for_timeout(220)
    inv_txt = page.inner_text('#modal-body')
    inv_keys = ev("[...document.querySelectorAll('.inv-slot')].map(s => s.dataset.key)")
    check('③ 인벤토리에 물약 슬롯 표시 (하위 HP 물약 ×5 · 전리품 · 강화석과 함께)', 'potion' in inv_keys and 'slime_green' in inv_keys and 'common' in inv_keys and '하위 HP 물약' in inv_txt and '×5' in inv_txt, inv_keys)
    shot('quickslot_inventory')

    def right_click_slot(key):
        ev(f"""(() => {{ const s = document.querySelector('.inv-slot[data-key="{key}"]'); s.dispatchEvent(new MouseEvent('contextmenu', {{ bubbles: true, cancelable: true }})); }})()""")
        page.wait_for_timeout(160)

    right_click_slot('potion')
    tip0 = page.inner_text('#item-tip') if page.is_visible('#item-tip') else ''
    qbtns0 = ev("[...document.querySelectorAll('#item-tip [data-qslot]')].map(b => b.textContent.trim())")
    check('③ 물약 툴팁: 「하위 HP 물약」 · 단축키 1/2/3 버튼 (회복 10% · 쿨타임 5초 · 가격 20 G · 보유 ×5)', page.is_visible('#item-tip') and qbtns0 == ['단축키 1', '단축키 2', '단축키 3'] and '하위 HP 물약' in tip0 and '최대 HP의 10%' in tip0 and '쿨타임' in tip0 and '5초' in tip0 and '20 G' in tip0 and '×5' in tip0, (qbtns0, tip0.replace('\n', ' | ')[:140]))
    page.click('#item-tip [data-qslot="0"]'); page.wait_for_timeout(160)
    after0 = ev("[...document.querySelectorAll('#item-tip [data-qslot]')].map(b => b.textContent.trim())")
    q1 = st()['quickSlots']
    check('③ 물약 → 단축키 1 등록 (버튼이 "해제"로 바뀜)', q1[0] == 'potion' and after0[0] == '해제' and after0[1] == '단축키 2', (q1, after0))

    right_click_slot('slime_green')
    page.click('#item-tip [data-qslot="1"]'); page.wait_for_timeout(160)
    right_click_slot('common')
    tip_stone = page.inner_text('#item-tip')
    page.click('#item-tip [data-qslot="2"]'); page.wait_for_timeout(160)
    q2 = st()['quickSlots']
    check('③ 사용 불가 아이템도 단축키 등록 가능: 녹색빛 점액 → 단축키 2 · 일반 강화석 → 단축키 3',
          q2 == ['potion', 'slime_green', 'common'], q2)
    check('③ 강화석 툴팁에도 단축키 1/2/3 버튼 + 별 표시', '단축키 1' in tip_stone and '★' in tip_stone, tip_stone.replace('\n', ' | ')[:90])
    shot('quickslot_inventory_tooltip')
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(200)

    # 슬롯 표시: 좌상단 숫자 · 가운데 아이콘(이름 X) · 우하단 xN
    qd = json.loads(ev("""JSON.stringify((() => {
      const out = [...document.querySelectorAll('#quick-slots .quick-slot')].map(b => {
        const r = b.getBoundingClientRect(), k = b.querySelector('.quick-key').getBoundingClientRect(), im = b.querySelector('.quick-img'), ir = im.getBoundingClientRect(), c = b.querySelector('.quick-count'), cr = c.getBoundingClientRect();
        return { key: b.querySelector('.quick-key').textContent, empty: b.classList.contains('empty'), item: b.dataset.item || null,
          imgDisp: getComputedStyle(im).display, imgSrc: (im.getAttribute('src') || '').slice(0, 22), imgLoaded: im.complete && im.naturalWidth === 16,
          count: c.textContent, countDisp: getComputedStyle(c).display,
          keyTL: k.left <= r.left + 8 && k.top <= r.top + 8,
          countBR: cr.right >= r.right - 8 && cr.bottom >= r.bottom - 4 && cr.right <= r.right + 1 && cr.bottom <= r.bottom + 1,
          imgCenter: Math.abs((ir.left + ir.right) / 2 - (r.left + r.right) / 2) <= 3 && Math.abs((ir.top + ir.bottom) / 2 - (r.top + r.bottom) / 2) <= 6,
          text: b.innerText.replace(/\\s+/g, ' ').trim(), label: b.getAttribute('aria-label') };
      });
      return out;
    })())"""))
    check('③ 슬롯 표시: 좌상단 숫자 1·2·3 · 가운데 픽셀 아이콘 · 우하단 x5 / x3 / x5 (소문자 x)',
          all((not q['empty']) and q['imgDisp'] == 'block' and q['imgLoaded'] and q['countDisp'] == 'block' for q in qd)
          and [q['count'] for q in qd] == ['x5', 'x3', 'x5'] and [q['item'] for q in qd] == ['potion', 'slime_green', 'common']
          and all(q['keyTL'] and q['countBR'] and q['imgCenter'] for q in qd), qd)
    check('③ 슬롯에는 아이템 이름을 표시하지 않음 (숫자·개수만)', all('물약' not in q['text'] and '점액' not in q['text'] and '강화석' not in q['text'] for q in qd), [q['text'] for q in qd])
    shot('quickslot_filled')

    # ============================================================
    # D. 단축키 실행: 키 1/2/3 · 클릭 · 가드
    # ============================================================
    ev("__SLIME__.Engine.debug.setHp(50); __SLIME__.Engine.P.potionCd = 0"); page.wait_for_timeout(80)
    page.keyboard.press('1'); page.wait_for_timeout(220)
    s = st()
    check('④ 키 1: 물약 사용 → HP +10 (최대 HP 10%), 보유 5→4 · 쿨타임 5초', s['hp'] >= 58 and s['hp'] <= 66 and s['potions'] == 4 and ev("__SLIME__.Engine.P.potionCd") > 4.0, (s['hp'], s['potions']))
    cnt_after = ev("[...document.querySelectorAll('#quick-slots .quick-count')].map(e => e.textContent)")
    check('④ 물약 사용 후 슬롯 개수 x4 로 갱신', cnt_after[0] == 'x4', cnt_after)
    # 물약 쿨타임 5초: 사용 직후 슬롯 시계형 쿨타임(conic-gradient · 남은 초) + 재사용 차단
    cd0 = json.loads(ev("""JSON.stringify((() => { const o = document.querySelector('#quick-slots .quick-slot[data-qidx="0"] .cd-overlay'), t = document.querySelector('#quick-slots .quick-slot[data-qidx="0"] .cd-text'); return { cd: __SLIME__.Engine.P.potionCd, ov: o.style.display, bg: o.style.background, txt: t.textContent, td: t.style.display }; })())"""))
    check('④ 물약 쿨타임 5초: 등록된 단축키 1 슬롯에 시계형 쿨타임(conic-gradient · 중앙 남은 초) 표시', cd0['cd'] > 4.0 and cd0['ov'] == 'block' and 'conic-gradient' in cd0['bg'] and float(cd0['txt']) > 4.0 and cd0['td'] == 'flex', cd0)
    shot('potion_cooldown_slot')
    ev("document.getElementById('toast-wrap').innerHTML = ''")
    p_pre = st()['potions']
    page.keyboard.press('1'); page.wait_for_timeout(160)
    blk = json.loads(ev("JSON.stringify({ potions: __SLIME__.Engine.getState().player.potions, toast: document.getElementById('toast-wrap').innerText.trim() })"))
    check('④ 쿨타임 중 재사용 차단: 개수 유지 + 남은 초 안내 토스트', blk['potions'] == p_pre and '쿨타임' in blk['toast'] and '초' in blk['toast'], blk)
    page.wait_for_timeout(5200)
    ev("__SLIME__.Engine.debug.setHp(50)"); page.wait_for_timeout(100)
    p_pre2 = st()['potions']
    page.keyboard.press('1'); page.wait_for_timeout(220)
    after_cd = st()
    check('④ 5초 쿨타임 종료 후 다시 사용 가능: 보유 p_pre2→-1 · HP +10', ev("__SLIME__.Engine.P.potionCd") > 4.0 and after_cd['potions'] == p_pre2 - 1 and after_cd['hp'] >= 58, (p_pre2, after_cd['potions'], after_cd['hp']))
    ev("document.getElementById('toast-wrap').innerHTML = ''")
    page.keyboard.press('2'); page.wait_for_timeout(150)
    t2 = ev("document.getElementById('toast-wrap').innerText.trim()")
    check('③ 키 2 (녹색빛 점액, 사용 불가): "사용할 수 있는 아이템이 아닙니다." 토스트 · 개수 변화 없음',
          '사용할 수 있는 아이템이 아닙니다.' in t2 and st()['items']['slime_green'] == 3, t2.replace('\n', ' | '))
    ev("document.getElementById('toast-wrap').innerHTML = ''")
    page.keyboard.press('3'); page.wait_for_timeout(150)
    t3 = ev("document.getElementById('toast-wrap').innerText.trim()")
    check('③ 키 3 (일반 강화석, 사용 불가): "사용할 수 있는 아이템이 아닙니다." 토스트 · 강화석 5 유지',
          '사용할 수 있는 아이템이 아닙니다.' in t3 and st()['stones']['common'] == 5, t3.replace('\n', ' | '))
    shot('quickslot_unusable_toast')

    # 보유 0개 → "보유한 아이템이 없습니다."
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones.common = 0; __SLIME__.Engine.save(); document.getElementById('toast-wrap').innerHTML = ''; })()")
    page.wait_for_timeout(90)
    page.keyboard.press('3'); page.wait_for_timeout(160)
    t0 = ev("document.getElementById('toast-wrap').innerText.trim()")
    check('③ 보유 0개인 아이템 단축키: "보유한 아이템이 없습니다." 토스트 · 슬롯 x0 표시',
          '보유한 아이템이 없습니다.' in t0 and ev("document.querySelector('#quick-slots .quick-slot[data-qidx=\"2\"] .quick-count').textContent") == 'x0', t0.replace('\n', ' | '))

    # 슬롯 클릭(터치)로 사용 (마을 자동 회복이 섞여도 좋게 HP 증가폭으로 확인)
    ev("__SLIME__.Engine.debug.setHp(50); __SLIME__.Engine.P.potionCd = 0; document.getElementById('toast-wrap').innerHTML = ''")
    page.wait_for_timeout(90)
    hp_pre = st()['hp']
    ev("document.querySelector('#quick-slots .quick-slot[data-qidx=\"0\"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))")
    page.wait_for_timeout(220)
    s = st()
    check('③ 단축키 슬롯 클릭(터치): 물약 사용 → HP +10 회복, 보유 3→2', s['hp'] - hp_pre >= 9 and s['potions'] == 2, (hp_pre, s['hp'], s['potions']))

    # 빈 슬롯은 아무 일도 없음
    ev("__SLIME__.Engine.setQuickSlot(1, null); document.getElementById('toast-wrap').innerHTML = ''"); page.wait_for_timeout(150)
    page.keyboard.press('2'); page.wait_for_timeout(150)
    t_empty = ev("document.getElementById('toast-wrap').innerText.trim()")
    empty_dom = ev("document.querySelector('#quick-slots .quick-slot[data-qidx=\"1\"]').classList.contains('empty')")
    check('③ 빈 슬롯(해제)은 키를 눌러도 반응 없음 (토스트 없음 · 빈 프레임 표시)', t_empty == '' and empty_dom is True, (t_empty, empty_dom))
    ev("__SLIME__.Engine.setQuickSlot(1, 'slime_green')"); page.wait_for_timeout(120)

    # 채팅 입력 중 키 가드 (마을 자동 회복으로 HP 가 조금 오를 수 있으므로 물약 수 변화로 확인)
    ev("__SLIME__.Engine.debug.setHp(50); __SLIME__.Engine.P.potionCd = 0"); page.wait_for_timeout(80)
    page.click('#chat-input'); page.wait_for_timeout(100)
    page.keyboard.press('1'); page.wait_for_timeout(200)
    s_guard = st()
    typed = ev("document.getElementById('chat-input').value")
    ev("document.getElementById('chat-input').value = ''; document.getElementById('chat-input').blur()")
    check('③ 채팅 입력창 포커스 중에는 1/2/3 키가 단축키로 먹히지 않음 (물약 2 유지 · HP 회복 없음 · 입력창에 "1")',
          s_guard['potions'] == 2 and s_guard['hp'] < 70 and typed == '1', (s_guard['potions'], s_guard['hp'], typed))
    page.wait_for_timeout(120)
    page.keyboard.press('1'); page.wait_for_timeout(220)
    check('③ 입력창 포커스 해제 후 1키 정상 동작 (물약 2→1)', st()['potions'] == 1, st()['potions'])

    # ============================================================
    # E. 새로고침 후 단축키 배정 유지
    # ============================================================
    before_q = st()['quickSlots']
    ev("__SLIME__.Engine.save()")
    page.reload(wait_until='load'); page.wait_for_timeout(800)
    page.click('#btn-continue'); page.wait_for_timeout(500)
    after_q = st()['quickSlots']
    dom_q = ev("""JSON.stringify([...document.querySelectorAll('#quick-slots .quick-slot')].map(b => ({ item: b.dataset.item || null, count: b.querySelector('.quick-count').textContent, empty: b.classList.contains('empty'), img: getComputedStyle(b.querySelector('.quick-img')).display })))""")
    dom_q = json.loads(dom_q)
    check('③ 새로고침·이어하기 후 단축키 배정 유지: [물약, 녹색빛 점액, 일반 강화석] · 슬롯 표시 복구',
          before_q == ['potion', 'slime_green', 'common'] and after_q == before_q and [d['item'] for d in dom_q] == before_q
          and dom_q[0]['count'] == 'x1' and all((not d['empty']) and d['img'] == 'block' for d in dom_q), (before_q, after_q, dom_q))

    # ============================================================
    # F. 강화석 사용량: +1~+5 = 1,2,3,4,5 · +6 = 7
    # ============================================================
    costs = json.loads(ev("JSON.stringify([1,2,3,4,5,6,7,8,9,10].map(n => __SLIME__.CFG.Enhance.stoneCost(n, 1)))"))
    check('④ 강화석 사용량(+1~+10, 기본 무기): 1,2,3,4,5,7,9,11,14,17', costs == [1, 2, 3, 4, 5, 7, 9, 11, 14, 17], costs)
    ev("__SLIME__.Engine.debug.warp('town', 246); __SLIME__.Engine.debug.grantStone('common', 100); __SLIME__.Engine.P.potionCd = 0")
    page.wait_for_timeout(250)
    ev("__SLIME__.UI.openNpc('blacksmith')"); page.wait_for_timeout(140)
    page.click('#modal-body [data-act="shop"]'); page.wait_for_timeout(180)
    # 2026-12-28 5차 2단계 강화 창: 무기 선택 → 강화하기 → 2단계에서 강화하기(연출 끝날 때까지 대기)
    page.click('[data-pick]'); page.wait_for_timeout(90); page.click('#btn-pick-go'); page.wait_for_timeout(160)
    ev("window.__oR = Math.random; Math.random = () => 0.0")
    deltas = []
    for i in range(6):
        before = st()['stones']['common']
        page.click('#btn-do-enhance')
        page.wait_for_function("() => { const s = document.getElementById('enh-stage'); return !s || s.dataset.anim === 'idle'; }", timeout=4500)
        page.wait_for_timeout(90)
        deltas.append(before - st()['stones']['common'])
    w = st()['weapons'][0]
    ev("Math.random = window.__oR")
    check('④ 대장장이 실제 강화 +1~+6 소모량: 1,2,3,4,5,7개 · +6 도달', deltas == [1, 2, 3, 4, 5, 7] and w['enh'] == 6, (deltas, w['enh']))
    shot('enhance_cost_new_curve')
    ev("__SLIME__.UI.closeModal()")

    check('데스크톱 콘솔 에러 0건', len(errors) == 0, errors[:5])
    check('데스크톱 실패 네트워크 요청 0건', len(fails) == 0, fails[:5])
    ctx.close()

    # ============================================================
    # G. 모바일 390×844
    # ============================================================
    merrs, mfails = [], []
    mctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    mp = make_page(mctx, merrs, mfails)
    mev = lambda js: mp.evaluate(js)
    mst = lambda: json.loads(mev("JSON.stringify(__SLIME__.Engine.debug.state())"))
    mp.goto(URL, wait_until='load'); mp.wait_for_timeout(700)
    fresh(mp, mev)
    mev("__SLIME__.Engine.debug.grantGold(500); __SLIME__.UI.openNpc('potion_merchant')"); mp.wait_for_timeout(150)
    mp.click('#modal-body [data-act=\"shop\"]'); mp.wait_for_timeout(150)
    for i in range(4):
        mp.click('#modal-body [data-buy=\"potion\"]'); mp.wait_for_timeout(90)
    mev("__SLIME__.UI.closeModal(); (() => { const s = __SLIME__.Engine.getState(); s.items.slime_green = 3; s.stones.common = 5; __SLIME__.Engine.save(); __SLIME__.Engine.setQuickSlot(0, 'potion'); __SLIME__.Engine.setQuickSlot(1, 'slime_green'); __SLIME__.Engine.setQuickSlot(2, 'common'); })()")
    mp.wait_for_timeout(250)
    mgeo = json.loads(mev("""JSON.stringify((() => {
      const r = id => { const e = document.getElementById(id); if (!e) return null; const q = e.getBoundingClientRect(); if (q.width === 0) return null; return { x: Math.round(q.x), y: Math.round(q.y), right: Math.round(q.right), bottom: Math.round(q.bottom), w: Math.round(q.width), h: Math.round(q.height) }; };
      const slots = [...document.querySelectorAll('#quick-slots .quick-slot')].map(b => { const q = b.getBoundingClientRect(); return { w: Math.round(q.width), h: Math.round(q.height), x: Math.round(q.x), right: Math.round(q.right), y: Math.round(q.y), bottom: Math.round(q.bottom), key: b.querySelector('.quick-key').textContent, count: b.querySelector('.quick-count').textContent, empty: b.classList.contains('empty'), item: b.dataset.item || null }; });
      return { slots, quick: r('quick-slots'), dock: r('bottom-dock'), skills: r('skill-slots'), chat: r('chat-panel'), tl: r('touch-left'), tr: r('touch-right'), hl: r('hud-left'), hr: r('hud-right'), vw: innerWidth, vh: innerHeight };
    })())"""))
    ovm = lambda a, c: a and c and not (a['right'] <= c['x'] or c['right'] <= a['x'] or a['bottom'] <= c['y'] or c['bottom'] <= a['y'])
    sl = mgeo['slots']
    check('⑤ 모바일 단축키 3칸: 46×46 정사각형 · 숫자 1·2·3 · 아이콘 · x4/x3/x5 표시', len(sl) == 3 and all(abs(x['w'] - 46) <= 1 and abs(x['h'] - 46) <= 1 and not x['empty'] for x in sl)
          and [x['count'] for x in sl] == ['x4', 'x3', 'x5'] and [x['item'] for x in sl] == ['potion', 'slime_green', 'common'], sl)
    check('⑤ 모바일: 단축키 3칸 ↔ 하단 dock ↔ 스킬 슬롯 ↔ 소통창(접힘) ↔ 터치 버튼 ↔ HUD 겹침 0 · 화면 안',
          all(not ovm(mgeo['quick'], mgeo[k]) for k in ['dock', 'skills', 'chat', 'tl', 'tr', 'hl', 'hr'])
          and mgeo['quick']['x'] >= 0 and mgeo['quick']['right'] <= 390 and mgeo['quick']['bottom'] <= 844,
          (mgeo['quick'], mgeo['dock'], mgeo['skills'], mgeo['chat']))
    mp.screenshot(path=f'{SHOTS}/mobile_quick_slots.png')
    # 모바일 탭으로 물약 사용
    mev("__SLIME__.Engine.debug.setHp(50); __SLIME__.Engine.P.potionCd = 0"); mp.wait_for_timeout(100)
    mp.locator('#quick-slots .quick-slot[data-qidx="0"]').tap(); mp.wait_for_timeout(220)
    ms = mst()
    check('⑤ 모바일 단축키 1 탭: 물약 사용 (HP +10 · 보유 4→3)', ms['hp'] >= 58 and ms['hp'] <= 66 and ms['potions'] == 3, (ms['hp'], ms['potions']))
    mp.screenshot(path=f'{SHOTS}/mobile_quick_slots_used.png')
    # 소통창 펼침 → 단축키 칸 숨김(겹침 방지)
    mp.click('#chat-toggle'); mp.wait_for_timeout(200)
    cht = mp.evaluate("(() => { const q = document.getElementById('quick-slots'); const c = document.getElementById('chat-panel'); return { quickDisp: getComputedStyle(q).display, chatOpen: !c.classList.contains('collapsed') }; })()")
    check('⑤ 모바일: 소통창을 펼치면 단축키 칸을 숨겨 겹침 0', cht['chatOpen'] is True and cht['quickDisp'] == 'none', cht)
    mp.click('#chat-toggle'); mp.wait_for_timeout(200)
    check('⑤ 모바일: 소통창 접으면 단축키 칸 다시 표시', mp.evaluate("getComputedStyle(document.getElementById('quick-slots')).display") == 'flex')
    check('⑤ 모바일 콘솔 에러 0 · 실패 요청 0', len(merrs) == 0 and len(mfails) == 0, (merrs[:3], mfails[:3]))
    mctx.close()
    b.close()

passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== QUICKSLOT/POTION SUITE {passed}/{total} PASS ====')
for r in results:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': results, 'time': time.strftime('%Y-%m-%d %H:%M:%S')},
          open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_quickslot_potion.json'), 'w'), ensure_ascii=False, indent=1)
