#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""슬라임 연대기 — 2026-12-28 7차 검증
① 인벤토리 확대: 아이템 이름·개수(×N) 글자 크기 확대 + 모달/슬롯 확대 (PC 6열 · 모바일 4열)
② 등급 5단계 재정렬: COMMON ★1 · UNCOMMON ★2 · RARE ★3 · EPIC ★4 · LEGEND ★5 (MYTHIC 0건)
③ 등급별 파괴 방지권 5종(protect_1~protect_5) · 상위 등급은 하위 무기에도 적용 · 파괴 시 가장 낮은 등급 1장 소모
④ 방지권 없이 파괴 → 무기 파괴 / 체크 ON + 파괴 → 보존·수치 유지·실패 처리·1장 소모·발동 메시지·연출
⑤ 성공·일반 실패 시 방지권 미소비
⑥ 방지권 보유 0/부족 시 체크박스 조작 가능 · 체크 ON이면 강화 버튼 비활성 + 사유 안내 · 체크 해제 시 강화 가능
⑦ 방지권 1장으로 +6 시도 → 발동 후 0장 → 다음 +7 화면에서 체크 조작/해제/강화 가능
⑧ 강화 연출 중 체크박스·버튼 비활성화
⑨ 새로고침 후 방지권 수량·강화 단계 유지 · 구 protectTicket/protect → protect_1 마이그레이션
⑩ 하단 독 4개 정사각형 노란/검정 실루엣 아이콘 + 좌측 상단 Z/X/C/V + 클릭/키보드 토글 + 상태 창 + 채팅 입력 중 단축키 차단
⑪ Tab 키 소통창 열기/닫기 토글 (접기/펼치기 버튼과 상태 동기화)
⑬ 추가: [ = 좌클릭(평타) · ] = 우클릭(무기 스킬) · 채팅/모달/사망 중 차단
스크린샷: /workspace/work/slime-rpg-shots/r7_*.png
"""
import functools, http.server, os, socketserver, threading, json, time, re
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

W_IDLE = "() => { const s = document.getElementById('enh-stage'); return !s || s.dataset.anim === 'idle'; }"
PKEYS = ['protect_1', 'protect_2', 'protect_3', 'protect_4', 'protect_5']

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

    def fresh(pg=page, evf=None):
        evf = evf or ev
        evf("localStorage.clear()")
        pg.reload(wait_until='load'); pg.wait_for_timeout(500)
        pg.click('#btn-new'); pg.wait_for_timeout(200)
        if pg.is_visible('#confirm-new-yes'): pg.click('#confirm-new-yes'); pg.wait_for_timeout(380)
        if pg.is_visible('#modal'): evf("__SLIME__.UI.closeModal()")
        pg.wait_for_timeout(150)
        evf("window.__origRandom = Math.random")

    def force_roll(n, kind, pg=page):
        pg.evaluate("""([n, kind]) => {
          const E = SL.CFG.Enhance; const ps = E.successRate(n), pd = E.destroyRate(n), pf = E.failRate(n);
          Math.random = () => ((kind === 'success' ? ps * 0.5 : kind === 'destroy' ? ps + pd * 0.5 : ps + pd + pf * 0.5) / 100);
        }""", [n, kind])

    def reset_state(enh=0, stones=None, prot=None, level=1, gold=0, potions=0, weapon_uid=None):
        stones = stones or {}
        prot = prot or {}
        obj = {
            'enh': enh, 'stones': dict({'common': 0, 'uncommon': 0, 'rare': 0, 'epic': 0, 'legend': 0}, **stones),
            'prot': dict({k: 0 for k in PKEYS}, **prot), 'level': level, 'gold': gold, 'potions': potions,
        }
        page.evaluate("""(o) => {
          const E = __SLIME__.Engine; const s = E.getState();
          E.debug.warp('town', 246);
          if (o.level) E.debug.setLevel(o.level);
          s.player.gold = o.gold; s.player.potions = o.potions;
          s.stones = Object.assign({ common: 0, uncommon: 0, rare: 0, epic: 0, legend: 0 }, o.stones);
          Object.keys(o.prot).forEach(k => { s.items[k] = o.prot[k]; });
          const w = s.weapons.find(x => x.uid === (o.weapon_uid == null ? s.weapons[0].uid : o.weapon_uid)) || s.weapons[0];
          w.enh = o.enh; if (w.defId === 'STICK') { /* 유지 */ }
          E.setEquip(w.uid); E.save();
          return w.uid;
        }""", dict(obj, weapon_uid=weapon_uid))
        return st()['weapons'][0]['uid'] if weapon_uid is None else weapon_uid

    def open_enh2(uid=None):
        if page.is_visible('#modal'): ev("__SLIME__.UI.closeModal()")
        ev("__SLIME__.UI.openEnhance('enhance')"); page.wait_for_timeout(160)
        page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(150)
        if uid is not None: page.click(f'[data-pick="{uid}"]')
        else: page.click('[data-pick]')
        page.wait_for_timeout(120); page.click('#btn-pick-go'); page.wait_for_timeout(200)

    page.goto(URL, wait_until='load'); page.wait_for_timeout(700)

    # ============================================================
    # ② 등급 체계 5단계 (설정 · 소스 · UI)
    # ============================================================
    cfg = json.loads(ev("""JSON.stringify({
      order: SL.CFG.GRADE_ORDER,
      grades: Object.fromEntries(Object.keys(SL.CFG.GRADES).map(k => [k, { name: SL.CFG.GRADES[k].name, stars: SL.CFG.GRADES[k].stars, stone: SL.CFG.GRADES[k].stone, coeff: SL.CFG.GRADES[k].coeff }])),
      stoneNames: SL.CFG.STONE_ORDER.map(k => SL.CFG.STONES[k].name),
      stoneStars: SL.CFG.STONE_ORDER.map(k => SL.CFG.STONES[k].stars),
      stoneDesc: SL.CFG.STONE_ORDER.map(k => SL.CFG.STONES[k].desc),
      stick: { grade: SL.CFG.WEAPONS.STICK.grade, stars: SL.CFG.WEAPONS.STICK.stars },
      hasMythic: 'MYTHIC' in SL.CFG.GRADES, hasBasic: 'BASIC' in SL.CFG.GRADES
    })"""))
    check('② 등급 5단계: COMMON ★1 · UNCOMMON ★2 · RARE ★3 · EPIC ★4 · LEGEND ★5',
          cfg['order'] == ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGEND']
          and [cfg['grades'][g]['stars'] for g in cfg['order']] == [1, 2, 3, 4, 5]
          and [cfg['grades'][g]['name'] for g in cfg['order']] == ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGEND']
          and not cfg['hasMythic'] and not cfg['hasBasic'], cfg['grades'])
    check('② 강화석 5종 별 1~5 유지 · 설명 등급명 통일 (COMMON/UNCOMMON/RARE/EPIC/LEGEND, MYTHIC 0건)',
          cfg['stoneNames'] == ['일반 강화석', '정제 강화석', '희귀 강화석', '영웅 강화석', '전설 강화석']
          and cfg['stoneStars'] == [1, 2, 3, 4, 5]
          and all(g in d for g, d in zip(['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGEND'], cfg['stoneDesc']))
          and all('MYTHIC' not in d for d in cfg['stoneDesc']), cfg['stoneDesc'])
    check('② 기본 무기(막대기) = COMMON ★1 유지', cfg['stick'] == {'grade': 'COMMON', 'stars': 1}, cfg['stick'])
    src_all = ev("""(async () => { let s=''; for (const f of ['index.html','js/config.js','js/world.js','js/engine.js','js/render.js','js/ui.js','js/net.js','js/art.js','css/style.css']) { s += await (await fetch(f)).text() + '\\n'; } return s; })()""")
    check('② 게임 소스(HTML+JS+CSS)에 MYTHIC 0건', 'MYTHIC' not in src_all, src_all.count('MYTHIC'))
    fresh()
    ev("__SLIME__.UI.openWeapon()"); page.wait_for_timeout(180)
    wtxt = page.inner_text('#modal-body')
    check('② 무기 창 등급 목록: COMMON ★ / UNCOMMON ★★ / RARE ★★★ / EPIC ★★★★ / LEGEND ★★★★★ · MYTHIC 없음',
          'COMMON ★ / UNCOMMON ★★ / RARE ★★★ / EPIC ★★★★ / LEGEND ★★★★★' in wtxt and 'MYTHIC' not in wtxt and '등급 COMMON ★' in wtxt,
          wtxt.replace('\n', ' ')[-110:])
    shot('r7_grades_weapon')
    ev("__SLIME__.UI.closeModal()")
    # 강화석 툴팁 등급명
    ev("__SLIME__.Engine.debug.grantStone('epic', 1); __SLIME__.UI.openInventory()"); page.wait_for_timeout(220)
    ev("document.querySelector('.inv-slot[data-key=\"epic\"]').dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true}))"); page.wait_for_timeout(160)
    tip = page.inner_text('#item-tip') if page.is_visible('#item-tip') else ''
    check('② 강화석 툴팁: 영웅 강화석 ★★★★ → EPIC ★★★★ 무기 전용 (MYTHIC 없음)', '영웅 강화석' in tip and 'EPIC ★★★★ 무기 전용' in tip and 'MYTHIC' not in tip, tip.replace('\n', ' | ')[:120])
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # ① 인벤토리 확대 (PC)
    # ============================================================
    fresh()
    ev("""(() => { const E = __SLIME__.Engine; E.debug.grantItem('slime_green', 12); E.debug.grantItem('shiny_black', 1); E.debug.grantItem('protect_1', 2); E.debug.grantItem('protect_3', 1); E.debug.grantStone('common', 53); E.debug.grantStone('rare', 4); E.debug.grantItem('potion', 0); const s = E.getState(); s.player.potions = 3; E.save(); })()""")
    page.keyboard.press('c'); page.wait_for_timeout(300)
    inv = json.loads(ev("""JSON.stringify((() => {
      const box = document.querySelector('.modal-box').getBoundingClientRect();
      const grid = document.querySelector('.inv-grid').getBoundingClientRect();
      const cols = getComputedStyle(document.querySelector('.inv-grid')).gridTemplateColumns.split(' ').length;
      const slots = [...document.querySelectorAll('.inv-slot')].map(s => {
        const r = s.getBoundingClientRect(), nm = s.querySelector('.inv-name'), qt = s.querySelector('.inv-qty');
        const nr = nm.getBoundingClientRect(), qr = qt.getBoundingClientRect();
        return { key: s.dataset.key, w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), bottom: Math.round(r.bottom),
          name: nm.textContent, nameFs: parseFloat(getComputedStyle(nm).fontSize), qty: qt.textContent, qtyFs: parseFloat(getComputedStyle(qt).fontSize),
          nameClip: nm.scrollHeight > nm.clientHeight + 1 || nm.scrollWidth > nm.clientWidth + 1,
          nameInside: nr.bottom <= r.bottom + 1 && nr.left >= r.left - 1 && nr.right <= r.right + 1,
          qtyInside: qr.right <= r.right + 1 && qr.top >= r.top - 1 };
      });
      return { title: document.getElementById('modal-title').textContent, boxW: Math.round(box.width), boxH: Math.round(box.height), gridW: Math.round(grid.width), cols, slots, cls: document.querySelector('.modal-box').className };
    })())"""))
    slot0 = inv['slots'][0]
    check('① 인벤토리 모달 확대 (PC 1280×720): 모달 폭 ≥ 700px (기존 443px) · 6열 그리드 유지 · 정사각형 슬롯 ≥ 95px',
          inv['title'] == '인벤토리' and 'modal-box-inv' in inv['cls'] and inv['boxW'] >= 700 and inv['cols'] == 6
          and all(abs(x['w'] - x['h']) <= 1 and x['w'] >= 95 for x in inv['slots']), (inv['boxW'], inv['cols'], slot0['w'], slot0['h']))
    check('① 아이템 이름 글자 크기 확대: ≥ 11.5px (기존 약 7.2px) · 이름 잘림 없음 · 슬롯 안에 들어옴',
          all(x['nameFs'] >= 11.5 and (not x['nameClip']) and x['nameInside'] for x in inv['slots']),
          [(x['key'], round(x['nameFs'], 1), x['nameClip'], x['nameInside']) for x in inv['slots']])
    check('① 아이템 개수(×N) 글자 크기 확대: ≥ 10.5px (기존 약 6.7px) · 배지가 슬롯 안에 들어옴',
          all(x['qtyFs'] >= 10.5 and x['qty'].startswith('×') and x['qtyInside'] for x in inv['slots']),
          [(x['key'], round(x['qtyFs'], 1), x['qty'], x['qtyInside']) for x in inv['slots']])
    check('① 방지권 5종 등급 슬롯 표시: ★ 방지권 ×2 · ★★★ 방지권 ×1 (이름·수량)', any(x['key'] == 'protect_1' and x['name'] == '★ 방지권' and x['qty'] == '×2' for x in inv['slots'])
          and any(x['key'] == 'protect_3' and x['name'] == '★★★ 방지권' and x['qty'] == '×1' for x in inv['slots']), [(x['key'], x['name'], x['qty']) for x in inv['slots'] if x['key'].startswith('protect_')])
    shot('r7_inventory_enlarged')
    ev("document.getElementById('modal-body').scrollTop = 9999"); page.wait_for_timeout(150)
    shot('r7_inventory_enlarged_protect')
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)

    # ============================================================
    # ③ 방지권 설정 (등급별 5종 · 적용 범위 · 가격)
    # ============================================================
    pcfg = json.loads(ev("""JSON.stringify({
      order: SL.CFG.PROTECT.order, price: SL.CFG.PROTECT.price, need: [4,5,6,7,10,20].map(n => [n, SL.CFG.PROTECT.need(n)]),
      items: Object.fromEntries(SL.CFG.PROTECT.order.map(k => [k, { name: SL.CFG.ITEMS[k].name, stars: SL.CFG.ITEMS[k].stars, price: SL.CFG.ITEMS[k].price, kind: SL.CFG.ITEMS[k].kind, noSell: !!SL.CFG.ITEMS[k].noSell }])),
      legacy: { hasProtect: 'protect' in SL.CFG.ITEMS, hasTicket: 'protectTicket' in SL.CFG.ITEMS },
      applic: Object.fromEntries(SL.CFG.PROTECT.order.map(k => [k, [1,2,3,4,5].map(ws => SL.CFG.PROTECT.applicable(k, ws))])),
      picks: [
        SL.CFG.PROTECT.pick({protect_1:1, protect_2:1, protect_3:1}, 1),
        SL.CFG.PROTECT.pick({protect_1:0, protect_2:1, protect_3:1}, 1),
        SL.CFG.PROTECT.pick({protect_1:1, protect_2:1, protect_3:1}, 2),
        SL.CFG.PROTECT.pick({protect_1:1}, 2),
        SL.CFG.PROTECT.pick({protect_5:1}, 1)
      ]
    })"""))
    check('③ 방지권 5종: protect_1~protect_5 · 이름 ★ 방지권 ~ ★★★★★ 방지권 · kind 강화 보조 · 판매 불가(noSell)',
          pcfg['order'] == PKEYS and not pcfg['legacy']['hasProtect'] and not pcfg['legacy']['hasTicket']
          and [pcfg['items'][k]['name'] for k in PKEYS] == ['★ 방지권', '★★ 방지권', '★★★ 방지권', '★★★★ 방지권', '★★★★★ 방지권']
          and [pcfg['items'][k]['stars'] for k in PKEYS] == [1, 2, 3, 4, 5]
          and all(pcfg['items'][k]['kind'] == '강화 보조' and pcfg['items'][k]['noSell'] for k in PKEYS), pcfg['items'])
    check('③ 가격: ★ 방지권(protect_1)만 500G · ★★~★★★★★ 방지권은 가격 없음(null, 상점 미판매)',
          pcfg['items']['protect_1']['price'] == 500 and pcfg['price'] == 500 and all(pcfg['items'][k]['price'] is None for k in PKEYS[1:]), [pcfg['items'][k]['price'] for k in PKEYS])
    check('③ 적용 범위: ★→COMMON까지 / ★★→UNCOMMON까지 / ★★★→RARE까지 / ★★★★→EPIC까지 / ★★★★★→LEGEND까지',
          pcfg['applic'] == {
            'protect_1': [True, False, False, False, False], 'protect_2': [True, True, False, False, False],
            'protect_3': [True, True, True, False, False], 'protect_4': [True, True, True, True, False],
            'protect_5': [True, True, True, True, True]}, pcfg['applic'])
    check('③ 소모 우선순위: 적용 가능한 것 중 가장 낮은 등급부터 1장 (★1→★2→★3 · ★2 무기는 ★1 건너뜀 · 미보유 null)',
          pcfg['picks'] == ['protect_1', 'protect_2', 'protect_2', None, 'protect_5'], pcfg['picks'])
    check('③ 방지권 필요 장수(12.28 최종): +1~+5 0장 · +6~+10 1장 · +11~+15 2장 · +16~+20 3장 (ceil((target-5)/5))', pcfg['need'] == [[4, 0], [5, 0], [6, 1], [7, 1], [10, 1], [20, 3]], pcfg['need'])

    # 상점: ★ 방지권 500G만 판매
    fresh()
    ev("__SLIME__.Engine.debug.warp('town', 118); __SLIME__.Engine.debug.grantGold(1200)"); page.wait_for_timeout(200)
    ev("__SLIME__.UI.openShop('weapon_merchant')"); page.wait_for_timeout(120)
    shop = json.loads(ev("""JSON.stringify((() => ({ rows: [...document.querySelectorAll('.m-row')].map(r => r.querySelector('.m-name').innerText.replace(/\\n/g, ' ') + '|' + r.querySelector('.m-price').innerText), txt: document.getElementById('modal-body').innerText }))())"""))
    check('③ 상점: ★ 방지권 500 G 판매 유지 · ★★~★★★★★ 방지권 상품 없음 (행 2개: 막대기·★ 방지권)',
          len(shop['rows']) == 2 and '★ 방지권' in shop['rows'][1] and '500 G' in shop['rows'][1] and '보유 0개' in shop['rows'][1]
          and not any(('★★ 방지권' in r or '★★★ 방지권' in r or '★★★★ 방지권' in r or '★★★★★ 방지권' in r) for r in shop['rows']), shop['rows'])
    shot('r7_shop_protect')
    page.click('#modal-body [data-buy="protect"]'); page.wait_for_timeout(160)
    s1 = st()
    check('③ ★ 방지권 구매 → 1200→700 G · protect_1 0→1 (기존 500G 호환)', s1['gold'] == 700 and s1['items']['protect_1'] == 1 and 'protect' not in s1['items'], (s1['gold'], {k: s1['items'][k] for k in PKEYS}))
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # ④ 방지권 없이 강화 파괴 → 무기 정상 파괴 / 미보유 시 거부 메시지
    # ============================================================
    fresh()
    uid = reset_state(enh=5, stones={'common': 50}, prot={})
    r_direct = json.loads(page.evaluate("""(uid) => { const E=__SLIME__.Engine, C=SL.CFG.Enhance; const n=6; const ps=C.successRate(n), pd=C.destroyRate(n);
      window.__origRandom = window.__origRandom || Math.random; Math.random = () => (ps + pd*0.5)/100;
      const r = E.enhanceWeapon(uid, 'common', { protect: false }); Math.random = window.__origRandom; return JSON.stringify(r); }""", uid))
    s3 = st()
    check('④ 방지권 없이(+6→파괴 판정): 무기 정상 파괴 · 장착 해제 · 강화석만 차감(50→43) · 결과 destroy',
          r_direct.get('ok') is True and r_direct.get('result') == 'destroy' and len(s3['weapons']) == 0 and s3['equipped'] is None and s3['stones']['common'] == 43,
          (r_direct.get('result'), len(s3['weapons']), s3['stones']['common']))
    # 미보유 + protect:true → 거부 + 정확한 메시지
    fresh()
    uid = reset_state(enh=6, stones={'common': 50}, prot={})
    r_no = json.loads(page.evaluate("""(uid) => JSON.stringify(__SLIME__.Engine.enhanceWeapon(uid, 'common', { protect: true }))""", uid))
    s_no = st()
    check('④ 방지권 미보유에서 보호 강화 요청 → 거부(reason protect) · 메시지 「사용할 수 있는 파괴 방지권이 부족합니다. (보유 0장 / 필요 1장)」 · 강화석 유지',
          r_no.get('ok') is False and r_no.get('reason') == 'protect' and r_no.get('need') == 1 and r_no.get('have') == 0 and r_no.get('message') == '사용할 수 있는 파괴 방지권이 부족합니다. (보유 0장 / 필요 1장)' and s_no['stones']['common'] == 50,
          r_no)

    # ============================================================
    # ④ 체크 ON + 파괴 → 무기 보존·수치 유지·1장 소모·발동 메시지·연출
    # ============================================================
    fresh()
    uid = reset_state(enh=6, stones={'common': 200}, prot={'protect_1': 2, 'protect_2': 1})
    open_enh2(uid)
    ui0 = json.loads(ev("""JSON.stringify((() => ({
      chips: [...document.querySelectorAll('.enh2-prot-chip')].map(c => ({ k: c.dataset.prot, txt: c.innerText.replace(/\\n/g, ' '), on: c.classList.contains('on') })),
      pick: document.getElementById('enh2-prot-pick').innerText,
      label: document.getElementById('enh2-protect').innerText.replace(/\\n/g, ' '),
      checked: document.getElementById('enh-protect').checked, dis: document.getElementById('enh-protect').disabled,
      btnDis: document.getElementById('btn-do-enhance').disabled, head: document.querySelector('.enh2-target').textContent
    }))())"""))
    check('④ 강화 UI(12.28 최종): 「보유 3장 · 필요 1장」 표시 · 구 등급별 칩 없음',
          ui0['pick'].strip() == '보유 3장 · 필요 1장' and not ui0['chips'], ui0['pick'])
    check('④ 체크박스 라벨 「파괴 방지권 사용」 · 보유 3장 · 필요 1장 · 기본 미체크 · 조작 가능 · 강화 버튼 활성',
          '파괴 방지권 사용' in ui0['label'] and '보유 3장 · 필요 1장' in ui0['label'] and ui0['checked'] is False and ui0['dis'] is False and ui0['btnDis'] is False, ui0['label'])
    page.click('#enh-protect'); page.wait_for_timeout(160)
    chk = json.loads(ev("""JSON.stringify((() => ({ checked: document.getElementById('enh-protect').checked, dis: document.getElementById('enh-protect').disabled, pick: document.getElementById('enh2-prot-pick').innerText, note: document.getElementById('enh2-prot-note') ? document.getElementById('enh2-prot-note').innerText : '', btnDis: document.getElementById('btn-do-enhance').disabled }))())"""))
    check('④ 체크박스 선택 → 체크됨 · 소모 예정: 1장 · 파괴 판정 시 무기 파괴 방지권 1장 소모 안내 · 강화 버튼 활성',
          chk['checked'] is True and chk['dis'] is False and '소모 예정: 1장' in chk['pick'] and '무기 파괴 방지권 1장 소모' in chk['note'] and chk['btnDis'] is False, chk)
    shot('r7_enhance_protect_ui')
    force_roll(7, 'destroy')
    ev("document.getElementById('toast-wrap').innerHTML = ''")
    page.click('#btn-do-enhance')
    page.wait_for_function("() => { const s = document.getElementById('enh-stage'); return s && s.dataset.anim === 'protected'; }", timeout=3000)
    page.wait_for_timeout(150)
    prot = json.loads(ev("""JSON.stringify((() => { const s = document.getElementById('enh-stage'); const b = document.getElementById('enh-banner');
      return { anim: s.dataset.anim, cls: s.className, shield: getComputedStyle(document.querySelector('.enh2-shield')).display,
        shieldAnim: getComputedStyle(document.querySelector('.enh2-shield'), '::before').animationName,
        wAnim: getComputedStyle(document.querySelector('.enh2-weapon')).animationName,
        banner: b ? b.innerText : '', bannerCls: b ? b.className : '', toast: document.getElementById('toast-wrap').innerText }; })())"""))
    shot('r7_protect_trigger')
    check('④ 파괴 방지 연출: anim-protected · 파란 방패 고리(enhShieldRing) · 무기 보존 연출(enhShieldPop)',
          prot['anim'] == 'protected' and 'anim-protected' in prot['cls'] and prot['shield'] == 'block' and prot['shieldAnim'] == 'enhShieldRing' and prot['wAnim'] == 'enhShieldPop', prot['cls'])
    check('④ 발동 메시지 「파괴 방지권이 발동했습니다! 무기가 파괴되지 않았습니다.」 (배너 · 토스트)',
          prot['banner'].startswith('파괴 방지권이 발동했습니다! 무기가 파괴되지 않았습니다.') and 'protect' in prot['bannerCls'] and '파괴 방지권이 발동했습니다! 무기가 파괴되지 않았습니다.' in prot['toast'], (prot['banner'][:60], prot['toast'][:80]))
    page.wait_for_function(W_IDLE, timeout=4000); page.wait_for_timeout(130)
    s4 = st()
    check('④ 판정 결과: 무기 보존 · 강화 수치 유지(+6) · 방지권 정확히 1장만 소모 (★ 2→1 · ★★ 1 유지 · 총 3→2) · 강화석 200→191 (9개) · 결과 실패 처리(단계 미상승)',
          len(s4['weapons']) == 1 and s4['weapons'][0]['enh'] == 6 and s4['items']['protect_1'] == 1 and s4['items']['protect_2'] == 1
          and s4['items']['protect_3'] == 0 and s4['items']['protect_4'] == 0 and s4['items']['protect_5'] == 0 and s4['stones']['common'] == 191,
          (s4['weapons'][0]['enh'] if s4['weapons'] else None, {k: s4['items'][k] for k in PKEYS}, s4['stones']['common']))
    check('④ 발동 후에도 배너 유지 · 방지권 발동 메시지로 실패 처리(성공 문구 없음 · 단계 미상승)',
          '파괴 방지권이 발동했습니다! 무기가 파괴되지 않았습니다.' in page.inner_text('#enh-banner')
          and '성공' not in page.inner_text('#enh-banner') and '유지' in page.inner_text('#enh-banner'),
          page.inner_text('#enh-banner')[:90])

    # ============================================================
    # ⑤ 성공·일반 실패 시 방지권 미소비
    # ============================================================
    fresh()
    uid = reset_state(enh=6, stones={'common': 300}, prot={'protect_1': 2, 'protect_2': 1})
    open_enh2(uid)
    page.click('#enh-protect'); page.wait_for_timeout(140)
    force_roll(7, 'success')
    ev("document.getElementById('toast-wrap').innerHTML = ''")
    page.click('#btn-do-enhance')
    page.wait_for_function("() => { const s = document.getElementById('enh-stage'); return s && s.dataset.anim === 'success'; }", timeout=3000)
    page.wait_for_timeout(120)
    suc = json.loads(ev("""JSON.stringify((() => ({ banner: document.getElementById('enh-banner').innerText, cls: document.getElementById('enh-banner').className, toast: document.getElementById('toast-wrap').innerText, anim: document.getElementById('enh-stage').dataset.anim }))())"""))
    shot('r7_enhance_success')
    page.wait_for_function(W_IDLE, timeout=4000); page.wait_for_timeout(120)
    s5 = st()
    check('⑤ 강화 성공(체크 ON): 수치 상승(+6→+7) · 방지권 미소비 (★ 2 · ★★ 1 그대로) · 「강화에 성공했습니다!」',
          s5['weapons'][0]['enh'] == 7 and s5['items']['protect_1'] == 2 and s5['items']['protect_2'] == 1
          and suc['anim'] == 'success' and '강화에 성공했습니다!' in suc['banner'] and 'ok' in suc['cls'] and '강화에 성공했습니다!' in suc['toast'],
          (s5['weapons'][0]['enh'], {k: s5['items'][k] for k in PKEYS[:2]}, suc['banner'][:50]))
    # 일반 실패 → 방지권 미소비, 단계 유지 (+7 유지 / 다음 +8)
    force_roll(8, 'fail')
    page.click('#btn-do-enhance')
    page.wait_for_function("() => { const s = document.getElementById('enh-stage'); return s && s.dataset.anim === 'fail'; }", timeout=3000)
    page.wait_for_timeout(120)
    fail_ui = json.loads(ev("""JSON.stringify((() => ({ banner: document.getElementById('enh-banner').innerText, cls: document.getElementById('enh-banner').className, anim: document.getElementById('enh-stage').dataset.anim }))())"""))
    page.wait_for_function(W_IDLE, timeout=4000); page.wait_for_timeout(120)
    s5b = st()
    check('⑤ 강화 일반 실패(체크 ON): 단계 유지(+7) · 방지권 미소비 (★ 2 · ★★ 1 그대로) · 「강화에 실패했습니다.」',
          s5b['weapons'][0]['enh'] == 7 and s5b['items']['protect_1'] == 2 and s5b['items']['protect_2'] == 1
          and fail_ui['anim'] == 'fail' and '강화에 실패했습니다.' in fail_ui['banner'] and 'ok' not in fail_ui['cls'],
          (s5b['weapons'][0]['enh'], {k: s5b['items'][k] for k in PKEYS[:2]}, fail_ui['banner'][:50]))

    # ============================================================
    # ⑥ 상위 등급 방지권(protect_2~5)이 하위 등급 무기(COMMON ★1)에 적용·소비
    # ============================================================
    loop_res = []
    for idx, k in enumerate(PKEYS[1:], start=2):
        fresh()
        uid = reset_state(enh=6, stones={'common': 100}, prot={k: 1})
        r = json.loads(page.evaluate("""(args) => { const [uid, n] = args; const C=SL.CFG.Enhance; const ps=C.successRate(n), pd=C.destroyRate(n);
          window.__origRandom = window.__origRandom || Math.random; Math.random = () => (ps + pd*0.5)/100;
          const res = __SLIME__.Engine.enhanceWeapon(uid, 'common', { protect: true }); Math.random = window.__origRandom; return JSON.stringify(res); }""", [uid, 7]))
        ss = st()
        wp = [w for w in ss['weapons'] if w['uid'] == uid]
        loop_res.append((k, r.get('result'), r.get('protectKey'), wp[0]['enh'] if wp else None, ss['items'][k], r.get('message')))
    check('⑥ 상위 등급 방지권 ★★~★★★★★ 각각 COMMON ★1 무기에 적용: 파괴 방지 성공 · 해당 방지권 1장 소모 · 수치 유지',
          all(x[1] == 'protected' and x[2] == x[0] and x[3] == 6 and x[4] == 0 and x[5] == '파괴 방지권이 발동했습니다! 무기가 파괴되지 않았습니다.' for x in loop_res), loop_res)
    # UI: ★★★ 방지권 1장 + ★★★★★ 1장 보유 시 소모 예정 ★★★ → 발동 후 ★★★ 0, ★★★★★ 유지
    fresh()
    uid = reset_state(enh=6, stones={'common': 100}, prot={'protect_3': 1, 'protect_5': 1})
    open_enh2(uid)
    pick3 = ev("document.getElementById('enh2-prot-pick').innerText")
    page.click('#enh-protect'); page.wait_for_timeout(140)
    pick3b = ev("document.getElementById('enh2-prot-pick').innerText")
    force_roll(7, 'destroy')
    page.click('#btn-do-enhance')
    page.wait_for_function(W_IDLE, timeout=5000); page.wait_for_timeout(150)
    s6 = st()
    check('⑥ UI: ★★★·★★★★★ 보유 → 「보유 2장 · 필요 1장」→ 체크 시 「소모 예정: 1장」 · 가장 낮은 등급 ★★★ 방지권 1장만 소모(0) · ★★★★★ 유지(1) · 무기 +6 보존',
          pick3.strip() == '보유 2장 · 필요 1장' and pick3b.strip() == '소모 예정: 1장' and s6['items']['protect_3'] == 0 and s6['items']['protect_5'] == 1 and s6['weapons'][0]['enh'] == 6,
          (pick3, pick3b, {k: s6['items'][k] for k in PKEYS}, s6['weapons'][0]['enh']))
    # 적용 불가(★ 방지권 + UNCOMMON ★2 가상 무기) 확인
    app2 = json.loads(ev("JSON.stringify({ pickCommon: SL.CFG.PROTECT.pick({protect_1:1}, 1), pickUncommon: SL.CFG.PROTECT.pick({protect_1:1}, 2), countUncommon: SL.CFG.PROTECT.countApplicable({protect_1:1}, 2), ok2: SL.CFG.PROTECT.applicable('protect_2', 2) })"))
    check('⑥ 적용 불가 검증: ★ 방지권은 UNCOMMON ★2 무기에 적용 불가(pick null · count 0) · ★★ 방지권은 적용 가능',
          app2 == {'pickCommon': 'protect_1', 'pickUncommon': None, 'countUncommon': 0, 'ok2': True}, app2)

    # ============================================================
    # ⑦ 방지권 0장: 체크박스 조작 가능 · 체크 ON 시 강화 비활성+안내 · 해제 시 강화 가능
    # ============================================================
    fresh()
    uid = reset_state(enh=6, stones={'common': 200}, prot={})
    open_enh2(uid)
    z0 = json.loads(ev("""JSON.stringify((() => ({ exists: !!document.getElementById('enh-protect'), dis: document.getElementById('enh-protect').disabled, checked: document.getElementById('enh-protect').checked, btnDis: document.getElementById('btn-do-enhance').disabled, note: (document.getElementById('enh2-prot-note') || {}).innerText || '', pick: document.getElementById('enh2-prot-pick').innerText, info: document.getElementById('enh2-protect').innerText.replace(/\\n/g, ' ') }))())"""))
    check('⑦ 방지권 0장: 체크박스 존재·조작 가능(disabled 아님) · 미체크 상태에선 강화 버튼 활성 · 미보유 안내 표시',
          z0['exists'] and z0['dis'] is False and z0['checked'] is False and z0['btnDis'] is False
          and '사용할 수 있는 파괴 방지권이 없습니다.' in z0['note'] and '보유 0장 · 필요 1장' in z0['info'], z0)
    page.click('#enh-protect'); page.wait_for_timeout(160)
    z1 = json.loads(ev("""JSON.stringify((() => ({ dis: document.getElementById('enh-protect').disabled, checked: document.getElementById('enh-protect').checked, btnDis: document.getElementById('btn-do-enhance').disabled, note: document.getElementById('enh2-prot-note').innerText, noteCls: document.getElementById('enh2-prot-note').className, labelCls: document.getElementById('enh2-protect').className }))())"""))
    shot('r7_protect_lack_checked')
    check('⑦ 방지권 0장 + 체크 ON: 체크박스 여전히 조작 가능 · 강화 버튼 비활성화 · 「사용할 수 있는 파괴 방지권이 없습니다.」 + 해제 안내',
          z1['checked'] is True and z1['dis'] is False and z1['btnDis'] is True and '사용할 수 있는 파괴 방지권이 없습니다.' in z1['note']
          and '체크를 해제하면' in z1['note'] and 'lack' in z1['noteCls'] and 'lack' in z1['labelCls'], z1)
    # 체크 해제 → 방지권 없이 강화 가능 → 파괴 시 정상 파괴
    page.click('#enh-protect'); page.wait_for_timeout(160)
    z2 = json.loads(ev("JSON.stringify((() => ({ checked: document.getElementById('enh-protect').checked, dis: document.getElementById('enh-protect').disabled, btnDis: document.getElementById('btn-do-enhance').disabled }))())"))
    check('⑦ 체크 해제: 체크박스 조작 가능 · 강화 버튼 다시 활성', z2 == {'checked': False, 'dis': False, 'btnDis': False}, z2)
    force_roll(7, 'destroy')
    page.click('#btn-do-enhance')
    page.wait_for_function("() => { const s = document.getElementById('enh-stage'); return s && s.dataset.anim === 'destroy'; }", timeout=3000)
    page.wait_for_timeout(120)
    shot('r7_enhance_destroy_no_protect')
    page.wait_for_function(W_IDLE, timeout=4000); page.wait_for_timeout(130)
    s7 = st()
    check('⑦ 체크 해제 후 강화: 방지권 없이 진행 → 파괴 판정 시 무기 정상 파괴 · 방지권 수량 0 유지',
          len(s7['weapons']) == 0 and all(s7['items'][k] == 0 for k in PKEYS) and s7['stones']['common'] == 191, (len(s7['weapons']), s7['stones']['common']))

    # ============================================================
    # ⑧ 방지권 1장으로 +6 시도 → 발동 후 0장 → 다음 +7 화면에서 체크 조작/해제/강화 가능
    # ============================================================
    fresh()
    uid = reset_state(enh=6, stones={'common': 200}, prot={'protect_1': 1})
    open_enh2(uid)
    page.click('#enh-protect'); page.wait_for_timeout(140)
    force_roll(7, 'destroy')
    page.click('#btn-do-enhance')
    page.wait_for_function(W_IDLE, timeout=5000); page.wait_for_timeout(160)
    s8 = st()
    z8 = json.loads(ev("""JSON.stringify((() => ({ head: document.querySelector('.enh2-target').textContent, checked: document.getElementById('enh-protect').checked, dis: document.getElementById('enh-protect').disabled, btnDis: document.getElementById('btn-do-enhance').disabled, note: (document.getElementById('enh2-prot-note') || {}).innerText || '', info: document.getElementById('enh2-protect').innerText.replace(/\\n/g, ' ') }))())"""))
    shot('r7_protect_after_zero')
    check('⑧ +6→+7 방지권 1장 발동 후: 무기 +6 유지 · protect_1 0장 · 다음 화면 다시 +7 시도 · 체크박스 여전히 체크·조작 가능(disabled 아님) · 강화 버튼 비활성 + 미보유 안내',
          len(s8['weapons']) == 1 and s8['weapons'][0]['enh'] == 6 and s8['items']['protect_1'] == 0
          and z8['head'] == '막대기 +6 강화' and z8['checked'] is True and z8['dis'] is False and z8['btnDis'] is True
          and '사용할 수 있는 파괴 방지권이 없습니다.' in z8['note'] and '보유 0장 · 필요 1장' in z8['info'], (s8['weapons'][0]['enh'], s8['items']['protect_1'], z8))
    page.click('#enh-protect'); page.wait_for_timeout(160)
    z8b = json.loads(ev("JSON.stringify((() => ({ checked: document.getElementById('enh-protect').checked, dis: document.getElementById('enh-protect').disabled, btnDis: document.getElementById('btn-do-enhance').disabled }))())"))
    check('⑧ 방지권 0장 상태에서 체크 해제 → 조작 가능 · 강화 버튼 활성', z8b == {'checked': False, 'dis': False, 'btnDis': False}, z8b)
    force_roll(7, 'success')
    page.click('#btn-do-enhance')
    page.wait_for_function(W_IDLE, timeout=5000); page.wait_for_timeout(130)
    s8c = st()
    check('⑧ 체크 해제 후 방지권 없이 강화 성공: +6→+7 · 방지권 0 유지 · 다음 화면 +8 시도',
          s8c['weapons'][0]['enh'] == 7 and all(s8c['items'][k] == 0 for k in PKEYS) and ev("document.querySelector('.enh2-target').textContent") == '막대기 +7 강화',
          (s8c['weapons'][0]['enh'], ev("document.querySelector('.enh2-target').textContent")))
    ev("Math.random = window.__origRandom")

    # ============================================================
    # ⑨ 강화 연출 중 체크박스·버튼 비활성화
    # ============================================================
    fresh()
    uid = reset_state(enh=6, stones={'common': 200}, prot={'protect_1': 2})
    open_enh2(uid)
    page.click('#enh-protect'); page.wait_for_timeout(140)
    force_roll(7, 'success')
    page.click('#btn-do-enhance'); page.wait_for_timeout(180)   # attempt 연출(0.8초) 중
    busy = json.loads(ev("""JSON.stringify((() => ({
      title: document.getElementById('modal-title').innerText, anim: document.getElementById('enh-stage').dataset.anim,
      chkDis: document.getElementById('enh-protect').disabled, btnDis: document.getElementById('btn-do-enhance').disabled,
      backDis: document.getElementById('enh2-back').disabled,
      stoneDis: [...document.querySelectorAll('.enh2-stone-btn')].every(b => b.disabled),
      tabIgnored: (() => { const t = document.querySelector('.m-tab[data-tab=\"stone\"]'); if (__SLIME__.UI.isModalOpen()) { return true; } return false; })()
    }))())"""))
    shot('r7_enhance_busy')
    check('⑨ 강화 연출 중(anim-attempt): 체크박스 disabled · 강화 버튼 disabled · 뒤로 버튼 disabled · 강화석 버튼 전부 disabled',
          busy['anim'] == 'attempt' and busy['chkDis'] is True and busy['btnDis'] is True and busy['backDis'] is True and busy['stoneDis'] is True, busy)
    # 연출 중 Z/X/C/V 잠금 확인 (모달 유지)
    page.keyboard.press('z'); page.wait_for_timeout(120)
    busy2 = json.loads(ev("JSON.stringify({ title: document.getElementById('modal-title').innerText, exists: !!document.getElementById('enh-stage') })"))
    check('⑨ 강화 연출 중 Z/X/C/V 창 전환 잠금 (강화 모달 유지)', busy2['title'] == '브론의 대장간' and busy2['exists'] is True, busy2)
    page.wait_for_function(W_IDLE, timeout=4000); page.wait_for_timeout(140)
    after = json.loads(ev("JSON.stringify((() => ({ chkDis: document.getElementById('enh-protect').disabled, btnDis: document.getElementById('btn-do-enhance').disabled, backDis: document.getElementById('enh2-back').disabled, stoneDis: [...document.querySelectorAll('.enh2-stone-btn')].some(b => b.disabled && !b.classList.contains('off')) }))())"))
    check('⑨ 연출 종료 후 체크박스·버튼 다시 조작 가능 (성공 +7 · 방지권 그대로)',
          after['chkDis'] is False and after['btnDis'] is False and after['backDis'] is False and after['stoneDis'] is False and st()['weapons'][0]['enh'] == 7 and st()['items']['protect_1'] == 2, after)
    ev("Math.random = window.__origRandom")
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # ⑩ 새로고침 후 유지 + 구 protectTicket → protect_1 마이그레이션
    # ============================================================
    fresh()
    uid = reset_state(enh=7, stones={'common': 30}, prot={'protect_1': 1, 'protect_3': 1, 'protect_5': 2}, level=9, gold=777)
    ev("__SLIME__.Engine.save()")
    page.reload(wait_until='load'); page.wait_for_timeout(600)
    page.click('#btn-continue'); page.wait_for_timeout(500)
    s9 = st()
    check('⑩ 새로고침 후 방지권 수량·무기 강화 단계 정확히 유지 (★1 1 · ★★★ 1 · ★★★★★ 2 · 막대기 +7 · Lv.9 · 777 G)',
          s9['weapons'][0]['enh'] == 7 and s9['items']['protect_1'] == 1 and s9['items']['protect_3'] == 1 and s9['items']['protect_5'] == 2
          and all(s9['items'][k] == 0 for k in ['protect_2', 'protect_4']) and s9['lv'] == 9 and s9['gold'] == 777,
          (s9['weapons'][0]['enh'], {k: s9['items'][k] for k in PKEYS}, s9['lv'], s9['gold']))
    # 구 세이브: 타이틀 화면에서 저장 데이터를 구 형식(protectTicket(루트) 2 + items.protect 1)으로 바꿔 이어하기
    page.reload(wait_until='load'); page.wait_for_timeout(600)   # 타이틀 (게임 중 beforeunload 저장 완료 후)
    raw = json.loads(ev("localStorage.getItem(__SLIME__.CFG.SAVE_KEY)"))
    for k in PKEYS: raw['items'].pop(k, None)
    raw['items']['protect'] = 1
    raw['protectTicket'] = 2
    raw['items']['protectTicket'] = 0
    page.evaluate("(s) => localStorage.setItem(__SLIME__.CFG.SAVE_KEY, s)", json.dumps(raw))
    page.click('#btn-continue'); page.wait_for_timeout(500)
    s10 = st()
    raw_after = json.loads(ev("localStorage.getItem(__SLIME__.CFG.SAVE_KEY)"))
    check('⑩ 구 세이브 마이그레이션: protectTicket(2) + items.protect(1) → protect_1 3장 · 원래 키 제거 · 무기 +7 유지',
          s10['items']['protect_1'] == 3 and 'protect' not in s10['items'] and 'protectTicket' not in s10['items'] and 'protectTicket' not in raw_after
          and 'protect' not in raw_after['items'] and s10['weapons'][0]['enh'] == 7,
          ({k: s10['items'][k] for k in PKEYS}, s10['items'].get('protect'), raw_after.get('protectTicket')))
    # 한 번 더 새로고침해도 중복 증가 없음 (3 유지)
    page.reload(wait_until='load'); page.wait_for_timeout(600)
    page.click('#btn-continue'); page.wait_for_timeout(500)
    s10b = st()
    check('⑩ 마이그레이션 후 재접속에도 수량 3장 그대로 (중복 증가 0)', s10b['items']['protect_1'] == 3 and s10b['weapons'][0]['enh'] == 7, (s10b['items']['protect_1'], s10b['weapons'][0]['enh']))
    ev("__SLIME__.UI.openInventory()"); page.wait_for_timeout(250)
    shot('r7_inventory_after_reload')
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # ⑪ 하단 독 4종(상태/무기/인벤토리/퀘스트) · Z/X/C/V · 상태 창 · 채팅 입력 중 차단
    # ============================================================
    fresh()
    dock = json.loads(ev("""JSON.stringify((() => {
      const btns = [...document.querySelectorAll('#bottom-dock .dock-btn')].map(b => {
        const r = b.getBoundingClientRect(), key = b.querySelector('.dock-key'), k = key.getBoundingClientRect();
        const svg = b.querySelector('svg'), rects = svg ? svg.querySelectorAll('rect').length : 0;
        return { open: b.dataset.open, dkey: b.dataset.key, title: b.title, aria: b.getAttribute('aria-label'), text: b.innerText.trim(),
          w: Math.round(r.width), h: Math.round(r.height), left: Math.round(r.left), top: Math.round(r.top),
          bg: getComputedStyle(b).backgroundColor, keyTxt: key.textContent,
          keyLeftOff: Math.round(k.left - r.left), keyTopOff: Math.round(k.top - r.top), keyRightGap: Math.round(r.right - k.right), keyBottomGap: Math.round(r.bottom - k.bottom),
          hasSvg: !!svg, rects: rects, fill: svg ? getComputedStyle(svg).fill : null, shape: svg ? svg.getAttribute('shape-rendering') : null };
      });
      const r = id => { const e = document.getElementById(id); const q = e.getBoundingClientRect(); return { x: Math.round(q.x), y: Math.round(q.y), right: Math.round(q.right), bottom: Math.round(q.bottom), w: Math.round(q.width), h: Math.round(q.height) }; };
      return { btns, dock: r('bottom-dock'), quick: r('quick-slots'), stage: r('stage') };
    })())"""))
    ov = lambda a, c: a and c and not (a['right'] <= c['x'] or c['right'] <= a['x'] or a['bottom'] <= c['y'] or c['bottom'] <= a['y'])
    check('⑪ 하단 독 버튼 4개: 상태(Z)·무기(X)·인벤토리(C)·퀘스트(V) — 글자 라벨 없이 아이콘만(버튼 내 텍스트 = 단축키 글자만) · title/aria-label 유지',
          [x['open'] for x in dock['btns']] == ['status', 'weapon', 'inventory', 'quests']
          and [x['dkey'] for x in dock['btns']] == ['Z', 'X', 'C', 'V']
          and [x['keyTxt'] for x in dock['btns']] == ['Z', 'X', 'C', 'V']
          and [x['text'] for x in dock['btns']] == ['Z', 'X', 'C', 'V']
          and all(x['title'] == lab + ' (' + x['dkey'] + ')' and x['aria'] == lab + ' (' + x['dkey'] + ')' for x, lab in zip(dock['btns'], ['상태', '무기', '인벤토리', '퀘스트'])),
          [(x['open'], x['text'], x['title']) for x in dock['btns']])
    check('⑪ 독 버튼: 정사각형 · 노란 배경(#e5b832 = rgb(229,184,50)) · 검정 실루엣 SVG 픽셀(rect 다수 · fill rgb(17,17,17) · crispEdges)',
          all(abs(x['w'] - x['h']) <= 1 and x['bg'] == 'rgb(229, 184, 50)' and x['hasSvg'] and x['rects'] >= 10 and x['fill'] == 'rgb(17, 17, 17)' and x['shape'] == 'crispEdges' for x in dock['btns']),
          [(x['open'], x['w'], x['h'], x['bg'], x['rects'], x['fill']) for x in dock['btns']])
    check('⑪ 단축키 글자(Z/X/C/V)가 각 버튼 좌측 상단에 표시 (좌·상 여백 12px 이하 · 우측/하단보다 왼쪽·위쪽에 위치)',
          all(x['keyLeftOff'] <= 12 and x['keyTopOff'] <= 12 and x['keyLeftOff'] < x['keyRightGap'] and x['keyTopOff'] < x['keyBottomGap'] for x in dock['btns']),
          [(x['dkey'], x['keyLeftOff'], x['keyTopOff'], x['keyRightGap'], x['keyBottomGap']) for x in dock['btns']])
    check('⑪ 독 배치: 중앙 하단 · 1·2·3 단축키 슬롯과 겹침 0 (슬롯이 독 바로 위) · 독이 화면 안',
          abs((dock['dock']['x'] + dock['dock']['right']) / 2 - 640) <= 2 and dock['quick']['bottom'] <= dock['dock']['y'] + 1 and not ov(dock['quick'], dock['dock'])
          and dock['dock']['bottom'] <= 720, (dock['quick'], dock['dock']))
    page.locator('#bottom-dock').screenshot(path=f'{SHOTS}/r7_dock_icons.png')
    shot('r7_dock_full')

    # 클릭/키보드 토글
    def modal_title():
        return ev("document.getElementById('modal-title').textContent") if page.is_visible('#modal') else None
    page.click('#bottom-dock [data-open="status"]'); page.wait_for_timeout(180)
    t_click_status = modal_title()
    page.keyboard.press('z'); page.wait_for_timeout(150)
    closed_z = not page.is_visible('#modal')
    page.keyboard.press('x'); page.wait_for_timeout(180); t_x = modal_title()
    page.keyboard.press('c'); page.wait_for_timeout(180); t_c = modal_title()
    page.keyboard.press('v'); page.wait_for_timeout(180); t_v = modal_title()
    page.keyboard.press('v'); page.wait_for_timeout(150); closed_v = not page.is_visible('#modal')
    check('⑪ 클릭으로 상태 열기 · 키보드 Z/X/C/V로 각 창 열기/닫기 토글 (연속 전환: 상태→무기→인벤토리→퀘스트→닫기)',
          t_click_status == '상태' and closed_z and t_x == '무기' and t_c == '인벤토리' and t_v == '퀘스트' and closed_v,
          (t_click_status, closed_z, t_x, t_c, t_v, closed_v))
    page.keyboard.press('x'); page.wait_for_timeout(150)
    check('⑪ 독 버튼 클릭 토글: 무기 열고 → 무기 버튼 키 X 다시 누르면 닫힘', modal_title() == '무기')
    page.keyboard.press('x'); page.wait_for_timeout(150)

    # 상태 창 내용
    reset_state(enh=6, stones={'common': 20}, prot={}, level=7, gold=1234, potions=3)
    ev("__SLIME__.Engine.debug.gainExp(30)")
    page.keyboard.press('z'); page.wait_for_timeout(220)
    status = json.loads(ev("""JSON.stringify((() => { const p = document.getElementById('status-panel');
      return { title: document.getElementById('modal-title').textContent, exists: !!p, txt: p ? p.innerText : '',
        name: document.getElementById('status-name') ? document.getElementById('status-name').textContent : '',
        lv: document.getElementById('status-lv') ? document.getElementById('status-lv').textContent : '',
        atk: document.getElementById('status-atk') ? document.getElementById('status-atk').textContent : '',
        gold: document.getElementById('status-gold') ? document.getElementById('status-gold').textContent : '',
        hp: document.querySelector('#status-hp span') ? document.querySelector('#status-hp span').textContent : '',
        exp: document.querySelector('#status-exp span') ? document.querySelector('#status-exp span').textContent : '',
        stats: document.getElementById('status-stats') ? document.getElementById('status-stats').innerText : '',
        avatar: !!document.querySelector('.status-avatar svg rect') }; })())"""))
    # 라운드 12: Lv.7 HP=175((n²+19n)/2+100) · ATK base 25 + weapon (+6 → 15.5) = 40.5 · 표시 규칙으로 골드 1234 → 1.2k G
    check('⑪ 상태 창 내용: Lv.7 · 이름 · HP 175 / 175 · EXP 30 / 720 · 최종 ATK 40.5 · 1.2k G(k 축약) · 장착 무기(+6 막대기 COMMON ★ · 메가 스매시) · 통계',
          status['title'] == '상태' and status['exists'] and status['name'] == '게스트' and 'Lv.7' in status['lv'] and '초록샘 마을' in status['lv']
          and status['hp'] == 'HP 175 / 175' and status['exp'] == 'EXP 30 / 720' and status['atk'] == '40.5' and status['gold'] == '1.2k G'
          and '장착 무기' in status['txt'] and '+6 막대기' in status['txt'] and 'COMMON ★' in status['txt'] and '메가 스매시' in status['txt']
          and '통계' in status['txt'] and '처치 합계' in status['txt'] and '사망' in status['txt'] and status['avatar'],
          status)
    shot('r7_status_panel')
    page.keyboard.press('z'); page.wait_for_timeout(150)

    # 채팅 입력창 포커스 중 Z/X/C/V·Tab 차단
    page.click('#chat-input'); page.wait_for_timeout(100)
    chat0 = ev("document.getElementById('chat-panel').classList.contains('collapsed')")
    page.keyboard.press('z'); page.keyboard.press('x'); page.keyboard.press('c'); page.keyboard.press('v')
    page.keyboard.press('Tab'); page.wait_for_timeout(200)
    blocked = json.loads(ev("JSON.stringify({ modal: !document.getElementById('modal').classList.contains('hidden'), input: document.getElementById('chat-input').value, collapsed: document.getElementById('chat-panel').classList.contains('collapsed') })"))
    check('⑪ 채팅 입력창 포커스 중: Z/X/C/V·Tab 단축키 차단 (창 안 열림 · 소통창 상태 유지 · 입력창에 글자 입력됨)',
          blocked['modal'] is False and blocked['collapsed'] == chat0 and 'z' in blocked['input'] and 'v' in blocked['input'], (chat0, blocked))
    ev("document.getElementById('chat-input').value = ''; document.getElementById('chat-input').blur()"); page.wait_for_timeout(100)

    # ============================================================
    # ⑫ Tab 키 소통창 열기/닫기 토글 (접기/펼치기 버튼 상태 동기화)
    # ============================================================
    fresh()
    page.click('#game', position={'x': 640, 'y': 300}); page.wait_for_timeout(80)
    t0 = json.loads(ev("JSON.stringify({ collapsed: document.getElementById('chat-panel').classList.contains('collapsed'), btn: document.getElementById('chat-toggle').textContent, active: document.activeElement.tagName })"))
    page.keyboard.press('Tab'); page.wait_for_timeout(180)
    t1 = json.loads(ev("JSON.stringify({ collapsed: document.getElementById('chat-panel').classList.contains('collapsed'), btn: document.getElementById('chat-toggle').textContent, active: document.activeElement.tagName, ls: localStorage.getItem('slime_rpg_chat_collapsed') })"))
    shot('r7_chat_tab_closed')
    page.keyboard.press('Tab'); page.wait_for_timeout(180)
    t2 = json.loads(ev("JSON.stringify({ collapsed: document.getElementById('chat-panel').classList.contains('collapsed'), btn: document.getElementById('chat-toggle').textContent, active: document.activeElement.tagName, ls: localStorage.getItem('slime_rpg_chat_collapsed') })"))
    page.click('#chat-toggle'); page.wait_for_timeout(160)
    t3 = json.loads(ev("JSON.stringify({ collapsed: document.getElementById('chat-panel').classList.contains('collapsed'), btn: document.getElementById('chat-toggle').textContent })"))
    page.keyboard.press('Tab'); page.wait_for_timeout(180)
    t4 = json.loads(ev("JSON.stringify({ collapsed: document.getElementById('chat-panel').classList.contains('collapsed'), btn: document.getElementById('chat-toggle').textContent, ls: localStorage.getItem('slime_rpg_chat_collapsed') })"))
    check('⑫ Tab 키: 소통창 접기 → 펼치기 토글 · 버튼 글자(접기↔펼치기) 동기화 · 브라우저 포커스 이동 차단(preventDefault)',
          t0 == {'collapsed': False, 'btn': '접기', 'active': 'BODY'} and t1['collapsed'] is True and t1['btn'] == '펼치기' and t1['active'] == 'BODY' and t1['ls'] == '1'
          and t2['collapsed'] is False and t2['btn'] == '접기' and t2['active'] == 'BODY' and t2['ls'] == '0',
          (t0, t1, t2))
    check('⑫ 「접기/펼치기」 버튼으로 접은 상태에서 Tab 누르면 펼쳐짐 (버튼과 상태 공유 · localStorage 동기화)',
          t3['collapsed'] is True and t3['btn'] == '펼치기' and t4['collapsed'] is False and t4['btn'] == '접기' and t4['ls'] == '0', (t3, t4))
    # 모달 열린 상태에서 Tab → 소통창 상태 유지, 모달 유지 (깔끔 처리)
    page.keyboard.press('z'); page.wait_for_timeout(150)
    m_before = ev("document.getElementById('chat-panel').classList.contains('collapsed')")
    page.keyboard.press('Tab'); page.wait_for_timeout(150)
    m_after = json.loads(ev("JSON.stringify({ collapsed: document.getElementById('chat-panel').classList.contains('collapsed'), modal: !document.getElementById('modal').classList.contains('hidden'), title: document.getElementById('modal-title').textContent })"))
    check('⑫ 모달이 떠 있을 때 Tab: 소통창 상태 유지 · 모달 유지 (모달 뒤 소통창을 건드리지 않음)',
          m_after['collapsed'] == m_before and m_after['modal'] is True and m_after['title'] == '상태', (m_before, m_after))
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # ⑬ 추가 요청: [ = 마우스 좌클릭(평타) · ] = 마우스 우클릭(무기 스킬)
    # ============================================================
    fresh()
    keyslot = json.loads(ev("""JSON.stringify((() => ({
      atk: document.querySelector('#slot-attack .skill-key') ? document.querySelector('#slot-attack .skill-key').textContent : null,
      skl: document.querySelector('#slot-skill .skill-key') ? document.querySelector('#slot-skill .skill-key').textContent : null,
      atkAria: document.getElementById('slot-attack').getAttribute('aria-label'),
      sklAria: document.getElementById('slot-skill').getAttribute('aria-label')
    }))())"""))
    check('⑬ 우하단 평타/무기 스킬 슬롯 보조 표기: 평타 [ · 무기 스킬 ] (기존 좌클릭/우클릭 배지·쿨타임 표현 유지)',
          keyslot['atk'] == '[' and keyslot['skl'] == ']' and '[' in keyslot['atkAria'] and ']' in keyslot['sklAria'], keyslot)
    ev("__SLIME__.Engine.debug.warp('meadow', 200); __SLIME__.Engine.debug.setPos(190); __SLIME__.Engine.P.facing = 1; __SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.P.skillCd = 0; __SLIME__.Engine.rt.fx.length = 0")
    page.wait_for_timeout(200)
    ev("(() => { const r = __SLIME__.Engine.rt.monsters['green_A']; r.x = 214; r.cd = 99; r.state = 'idle'; r.vx = 0; r.hp = 90; r.hpGhost = 90; })()")
    page.wait_for_timeout(80)
    hp0 = ev("__SLIME__.Engine.rt.monsters['green_A'].hp")
    page.keyboard.press('['); page.wait_for_timeout(130)
    atk = json.loads(ev("""JSON.stringify((() => ({ hp: __SLIME__.Engine.rt.monsters['green_A'].hp, cd: __SLIME__.Engine.P.attackCd, fx: __SLIME__.Engine.rt.fx.map(f => f.type) }))())"""))
    check('⑬ [ 키 → 마우스 좌클릭(평타) 발동: 초원 그린 슬라임 HP 90→75 (15 피해) · attackCd > 0 · slash 이펙트',
          abs((hp0 - atk['hp']) - 15) < 0.01 and atk['cd'] > 0 and 'slash' in atk['fx'], (hp0, atk))
    shot('r7_bracket_attack')
    # ] 키 → 우클릭 무기 스킬 (메가 스매시 200% = 30 피해, 쿨타임 3초)
    ev("__SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.P.skillCd = 0; __SLIME__.Engine.rt.fx.length = 0; (() => { const r = __SLIME__.Engine.rt.monsters['green_A']; r.x = 214; r.hp = 90; r.hpGhost = 90; r.cd = 99; r.state = 'idle'; r.vx = 0; })(), __SLIME__.Engine.debug.setHp(100)")
    page.wait_for_timeout(80)
    page.keyboard.press(']'); page.wait_for_timeout(140)
    skl = json.loads(ev("""JSON.stringify((() => ({ hp: __SLIME__.Engine.rt.monsters['green_A'].hp, cd: __SLIME__.Engine.P.skillCd, fx: __SLIME__.Engine.rt.fx.map(f => f.type),
      ov: document.querySelector('#slot-skill .cd-overlay').style.display, cdTxt: document.querySelector('#slot-skill .cd-text').textContent }))())"""))
    check('⑬ ] 키 → 마우스 우클릭(무기 스킬) 발동: 그린 슬라임 HP 90→60 (200% = 30 피해) · skillCd > 0 · skill 이펙트 · 슬롯 쿨타임 표시',
          abs((90 - skl['hp']) - 30) < 0.01 and skl['cd'] > 2.5 and 'skill' in skl['fx'] and skl['ov'] == 'block' and float(skl['cdTxt']) > 2.5, skl)
    shot('r7_bracket_skill')
    # 채팅 입력창 포커스 중 [ ] 차단 (입력창에 글자만 들어가고 평타·스킬 미발동)
    ev("__SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.P.skillCd = 0; __SLIME__.Engine.rt.fx.length = 0; (() => { const r = __SLIME__.Engine.rt.monsters['green_A']; r.x = 214; r.hp = 90; r.hpGhost = 90; })(), document.getElementById('chat-input').value = ''")
    page.click('#chat-input'); page.wait_for_timeout(100)
    page.keyboard.press('['); page.keyboard.press(']'); page.wait_for_timeout(150)
    cblk = json.loads(ev("""JSON.stringify((() => ({ val: document.getElementById('chat-input').value, atkCd: __SLIME__.Engine.P.attackCd, sklCd: __SLIME__.Engine.P.skillCd, hp: __SLIME__.Engine.rt.monsters['green_A'].hp, fx: __SLIME__.Engine.rt.fx.length }))())"""))
    check('⑬ 채팅 입력창 포커스 중 [ ] 차단: 입력창에 [ ] 글자만 입력 · attackCd 0 · skillCd 0 · 몬스터 HP 90 유지 · 이펙트 0',
          '[' in cblk['val'] and ']' in cblk['val'] and cblk['atkCd'] == 0 and cblk['sklCd'] == 0 and cblk['hp'] == 90 and cblk['fx'] == 0, cblk)
    ev("document.getElementById('chat-input').value = ''; document.getElementById('chat-input').blur()"); page.wait_for_timeout(80)
    # 모달 열림 중 [ ] 차단
    ev("__SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.P.skillCd = 0; __SLIME__.Engine.rt.fx.length = 0; __SLIME__.UI.openStatus()"); page.wait_for_timeout(150)
    page.keyboard.press('['); page.keyboard.press(']'); page.wait_for_timeout(120)
    mblk = json.loads(ev("JSON.stringify({ modal: !document.getElementById('modal').classList.contains('hidden'), atkCd: __SLIME__.Engine.P.attackCd, sklCd: __SLIME__.Engine.P.skillCd, fx: __SLIME__.Engine.rt.fx.length })"))
    check('⑬ 모달 열림 중 [ ] 차단: 상태 창 유지 · attackCd 0 · skillCd 0 · 이펙트 0', mblk == {'modal': True, 'atkCd': 0, 'sklCd': 0, 'fx': 0}, mblk)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)
    # 사망 중 [ ] 차단
    ev("__SLIME__.Engine.debug.setLevel(1); __SLIME__.Engine.debug.setHp(5); __SLIME__.Engine.debug.killPlayer(); __SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.P.skillCd = 0; __SLIME__.Engine.rt.fx.length = 0"); page.wait_for_timeout(100)
    page.keyboard.press('['); page.keyboard.press(']'); page.wait_for_timeout(120)
    dblk = json.loads(ev("JSON.stringify({ death: __SLIME__.Engine.rt.death ? __SLIME__.Engine.rt.death.phase : null, atkCd: __SLIME__.Engine.P.attackCd, sklCd: __SLIME__.Engine.P.skillCd, fx: __SLIME__.Engine.rt.fx.filter(f => f.type === 'slash' || f.type === 'skill').length })"))
    check('⑬ 사망 연출 중 [ ] 차단: death 유지 · attackCd 0 · skillCd 0 · 공격 이펙트 0', dblk['death'] is not None and dblk['atkCd'] == 0 and dblk['sklCd'] == 0 and dblk['fx'] == 0, dblk)
    ev("__SLIME__.Engine.debug.advanceDeath(10)"); page.wait_for_timeout(150)

    # ============================================================
    # 모바일 390×844: 독 4종 · 인벤토리 확대 가독성 · 겹침 0
    # ============================================================
    mctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    mp = mctx.new_page()
    merrs = []
    mp.on('console', lambda m: merrs.append(m.text) if m.type == 'error' else None)
    mp.on('pageerror', lambda e: merrs.append('PE:' + str(e)))
    mp.goto(URL, wait_until='load'); mp.wait_for_timeout(700)
    mp.tap('#btn-new'); mp.wait_for_timeout(500)
    if mp.is_visible('#confirm-new-yes'): mp.tap('#confirm-new-yes'); mp.wait_for_timeout(450)
    if mp.is_visible('#modal'): mp.evaluate("__SLIME__.UI.closeModal()")
    mp.wait_for_timeout(200)
    mg = json.loads(mp.evaluate("""JSON.stringify((() => {
      const r = id => { const e = document.getElementById(id); const q = e.getBoundingClientRect(); return { x: Math.round(q.x), y: Math.round(q.y), right: Math.round(q.right), bottom: Math.round(q.bottom), w: Math.round(q.width), h: Math.round(q.height), vis: getComputedStyle(e).display !== 'none' }; };
      const bk = [...document.querySelectorAll('#bottom-dock .dock-btn')].map(b => { const q = b.getBoundingClientRect(); return { open: b.dataset.open, key: b.dataset.key, w: Math.round(q.width), h: Math.round(q.height), x: Math.round(q.x), y: Math.round(q.y), right: Math.round(q.right), bottom: Math.round(q.bottom), bg: getComputedStyle(b).backgroundColor, keyTxt: b.querySelector('.dock-key').textContent }; });
      return { bk, dock: r('bottom-dock'), quick: r('quick-slots'), skills: r('skill-slots'), chat: r('chat-panel'), tl: r('touch-left'), tr: r('touch-right'), hl: r('hud-left'), hr: r('hud-right'), vw: innerWidth, vh: innerHeight, collapsed: document.getElementById('chat-panel').classList.contains('collapsed') };
    })())"""))
    ovm = lambda a, c: a and c and a['vis'] and c['vis'] and not (a['right'] <= c['x'] or c['right'] <= a['x'] or a['bottom'] <= c['y'] or c['bottom'] <= a['y'])
    check('모바일: 독 4종 정사각형(30×30) 노란 배경 · Z/X/C/V 글자 · 하단 dock ↔ 퀵슬롯 ↔ 스킬슬롯 ↔ 소통창(접힘) ↔ 터치 ↔ HUD 겹침 0 · 화면 안',
          len(mg['bk']) == 4 and [b['open'] for b in mg['bk']] == ['status', 'weapon', 'inventory', 'quests'] and [b['keyTxt'] for b in mg['bk']] == ['Z', 'X', 'C', 'V']
          and all(abs(b['w'] - b['h']) <= 1 and b['bg'] == 'rgb(229, 184, 50)' for b in mg['bk'])
          and mg['collapsed'] is True
          and not ovm(mg['quick'], mg['dock']) and not ovm(mg['skills'], mg['dock']) and not ovm(mg['chat'], mg['dock'])
          and not ovm(mg['tl'], mg['dock']) and not ovm(mg['tr'], mg['dock']) and not ovm(mg['hl'], mg['dock']) and not ovm(mg['hr'], mg['dock'])
          and all(mg[k]['x'] >= 0 and mg[k]['right'] <= 390 and mg[k]['bottom'] <= 844 for k in ['dock', 'quick', 'skills', 'chat', 'tl', 'tr']),
          (mg['bk'], mg['quick'], mg['dock'], mg['skills'], mg['chat']))
    mp.screenshot(path=f'{SHOTS}/r7_mobile.png')
    mp.evaluate("(() => { const E = __SLIME__.Engine; E.debug.grantItem('slime_green', 12); E.debug.grantItem('shiny_black', 1); E.debug.grantItem('protect_1', 2); E.debug.grantStone('common', 53); E.save(); __SLIME__.UI.openInventory(); })()")
    mp.wait_for_timeout(300)
    mi = json.loads(mp.evaluate("""JSON.stringify((() => {
      const box = document.querySelector('.modal-box').getBoundingClientRect();
      const cols = getComputedStyle(document.querySelector('.inv-grid')).gridTemplateColumns.split(' ').length;
      const slots = [...document.querySelectorAll('.inv-slot')].map(s => { const r = s.getBoundingClientRect(), nm = s.querySelector('.inv-name'), q = s.querySelector('.inv-qty'); const nr = nm.getBoundingClientRect(), qr = q.getBoundingClientRect();
        return { key: s.dataset.key, w: Math.round(r.width), h: Math.round(r.height), nameFs: parseFloat(getComputedStyle(nm).fontSize), qtyFs: parseFloat(getComputedStyle(q).fontSize),
          nameClip: nm.scrollHeight > nm.clientHeight + 1 || nm.scrollWidth > nm.clientWidth + 1, nameInside: nr.bottom <= r.bottom + 1 && nr.right <= r.right + 1 && nr.left >= r.left - 1,
          qtyInside: qr.right <= r.right + 1 && qr.top >= r.top - 1, bottom: Math.round(r.bottom), right: Math.round(r.right) }; }); 
      return { boxW: Math.round(box.width), boxL: Math.round(box.left), boxR: Math.round(box.right), cols, slots }; })())"""))
    check('모바일 인벤토리: 모달 화면 안(96vw) · 4열 · 정사각형 · 이름 글자 ≥ 9.5px · 개수(×N) ≥ 9px · 잘림 0',
          mi['boxL'] >= 0 and mi['boxR'] <= 390 and mi['cols'] == 4
          and all(abs(x['w'] - x['h']) <= 1 and x['nameFs'] >= 9.5 and x['qtyFs'] >= 9.0 and (not x['nameClip']) and x['nameInside'] and x['qtyInside'] for x in mi['slots']),
          (mi['boxW'], mi['cols'], [(x['key'], round(x['nameFs'], 1), round(x['qtyFs'], 1), x['nameClip'], x['nameInside']) for x in mi['slots']]))
    mp.screenshot(path=f'{SHOTS}/r7_mobile_inventory.png')
    check('모바일 콘솔 에러 0건', len(merrs) == 0, merrs[:3])
    mctx.close()

    check('데스크톱 콘솔 에러 0건', len(errors) == 0, errors[:5])
    check('데스크톱 실패 네트워크 요청 0건', len(fails) == 0, fails[:5])
    ctx.close()
    b.close()

passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== ROUND7 (INVENTORY/GRADE/PROTECT/DOCK/TAB) SUITE {passed}/{total} PASS ====')
for r in results:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': results, 'time': time.strftime('%Y-%m-%d %H:%M:%S')},
          open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_round7.json'), 'w'), ensure_ascii=False, indent=1)
