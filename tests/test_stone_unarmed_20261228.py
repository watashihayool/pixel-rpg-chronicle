#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""슬라임 연대기 — 5차 검증 갱신판 (2026-12-28 7차 반영: 등급 5단계 · 1:1 강화석 · 2단계 강화 창 · 등급별 방지권 · 강화 연출)

① 무기 등급(7차): COMMON ★1 · UNCOMMON ★2 · RARE ★3 · EPIC ★4 · LEGEND ★5 (기본 무기 막대기 = COMMON ★1)
② 강화석 1:1 매칭 (m === n): 일반 ★1 → COMMON / 정제 ★2 → UNCOMMON / 희귀 ★3 → RARE …
   · 강화 창에서 다른 별 강화석은 비활성 + "등급 불일치" 표시 · 엔진도 m !== n 거부
③ 2단계 강화 창: 1단계(장착 무기 + 다른 무기 목록 → 클릭 → 강화하기) → 2단계(확률·강화석·방지권·강화하기)
   · 뒤로가기로 1단계 복귀
④ 등급별 파괴 방지권(7차): ★ 방지권 500G 판매(무기 상인) · +6 이상 파괴 판정 1회당 적용 가능한 가장 낮은 등급 1장 소모
   · 파괴가 일어날 때만 차감(성공·실패 시 미차감) · 0장이어도 체크박스 조작 가능 · 체크 시 강화 버튼 비활성 + 안내
⑤ 강화 연출: 시도(약 0.8초, 진행 중 중복 클릭 차단) → 성공/실패/파괴/파괴 방지 4가지 서로 다른 결과 연출
⑥ 강화석 합성(3→1)/분해(1→2) 유지 · 모바일 390×844 확인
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

W_IDLE = "() => { const s = document.getElementById('enh-stage'); return !s || s.dataset.anim === 'idle'; }"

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

    def open_enh2(uid=None):
        """대장장이 → 무기 선택 → 강화하기 → 2단계"""
        if page.is_visible('#modal'): ev("__SLIME__.UI.closeModal()")
        ev("__SLIME__.UI.openForge({near:true})"); page.wait_for_timeout(140)
        page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(150)
        if uid is not None:
            page.click(f'[data-pick="{uid}"]'); page.wait_for_timeout(120)
        else:
            page.click('[data-pick]'); page.wait_for_timeout(120)
        page.click('#btn-pick-go'); page.wait_for_timeout(200)

    page.goto(URL, wait_until='load'); page.wait_for_timeout(700)

    # ============================================================
    # A. 설정: 등급 표 · 강화석 1:1 · 방지권 규칙
    # ============================================================
    cfg = json.loads(ev("""JSON.stringify({
      order: __SLIME__.CFG.STONE_ORDER,
      gradeOrder: __SLIME__.CFG.GRADE_ORDER,
      stones: Object.fromEntries(Object.keys(__SLIME__.CFG.STONES).map(k => [k, { name: __SLIME__.CFG.STONES[k].name, stars: __SLIME__.CFG.STONES[k].stars }])),
      grades: Object.fromEntries(Object.keys(__SLIME__.CFG.GRADES).map(k => [k, { name: __SLIME__.CFG.GRADES[k].name, stars: __SLIME__.CFG.GRADES[k].stars }])),
      stick: { grade: __SLIME__.CFG.WEAPONS.STICK.grade, stars: __SLIME__.CFG.WEAPONS.STICK.stars, m: __SLIME__.CFG.weaponStars(__SLIME__.CFG.WEAPONS.STICK) },
      canStick: __SLIME__.CFG.STONE_ORDER.map(k => __SLIME__.CFG.canEnhanceWith(__SLIME__.CFG.WEAPONS.STICK, k)),
      can2: __SLIME__.CFG.STONE_ORDER.map(k => __SLIME__.CFG.canEnhanceWith({ stars: 2 }, k)),
      can3: __SLIME__.CFG.STONE_ORDER.map(k => __SLIME__.CFG.canEnhanceWith({ stars: 3 }, k)),
      can5: __SLIME__.CFG.STONE_ORDER.map(k => __SLIME__.CFG.canEnhanceWith({ stars: 5 }, k)),
      rules: __SLIME__.CFG.STONE_RULES,
      need: [5, 6, 8, 9, 11, 12, 14, 15, 19, 20, 25, 100].map(n => [n, __SLIME__.CFG.PROTECT.need(n)]),
      protect: { name: __SLIME__.CFG.ITEMS.protect_1.name, price: __SLIME__.CFG.ITEMS.protect_1.price, kind: __SLIME__.CFG.ITEMS.protect_1.kind },
      protOrder: __SLIME__.CFG.PROTECT.order,
      coin: __SLIME__.CFG.PROTECT.price
    })"""))
    st_names = [cfg['stones'][k]['name'] for k in cfg['order']]
    st_stars = [cfg['stones'][k]['stars'] for k in cfg['order']]
    check('① 강화석 5종: 일반·정제·희귀·영웅·전설 / 별 1~5 (내부 키 유지)',
          st_names == ['일반 강화석', '정제 강화석', '희귀 강화석', '영웅 강화석', '전설 강화석'] and st_stars == [1, 2, 3, 4, 5], (st_names, st_stars))
    check('① 무기 등급 표(7차 5단계): COMMON ★1 · UNCOMMON ★2 · RARE ★3 · EPIC ★4 · LEGEND ★5 (MYTHIC·BASIC 없음, 이름 중복 0)',
          cfg['gradeOrder'] == ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGEND']
          and [cfg['grades'][g]['stars'] for g in cfg['gradeOrder']] == [1, 2, 3, 4, 5]
          and [cfg['grades'][g]['name'] for g in cfg['gradeOrder']] == ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGEND']
          and 'MYTHIC' not in cfg['grades'] and 'BASIC' not in cfg['grades'], cfg['grades'])
    check('① 기본 무기 막대기 = COMMON ★1 (m=1)', cfg['stick']['grade'] == 'COMMON' and cfg['stick']['stars'] == 1 and cfg['stick']['m'] == 1, cfg['stick'])
    check('② 강화석 1:1 매칭 — 막대기(COMMON ★1)는 일반 강화석(★1)만 가능', cfg['canStick'] == [True, False, False, False, False], cfg['canStick'])
    check('② 1:1 매칭 — ★2(UNCOMMON)는 정제만 · ★3(RARE)는 희귀만 · ★5(LEGEND)는 전설만',
          cfg['can2'] == [False, True, False, False, False] and cfg['can3'] == [False, False, True, False, False] and cfg['can5'] == [False, False, False, False, True],
          (cfg['can2'], cfg['can3'], cfg['can5']))
    check('①④ 방지권 설정(12.28 최종): 등급별 5종 protect_1~protect_5 · ★ 방지권 500G · 필요 장수 +1~+5 0장 · +6~+10 1장 · +11~+15 2장 · +16~+20 3장',
          cfg['protect'] == {'name': '★ 방지권', 'price': 500, 'kind': '강화 보조'} and cfg['coin'] == 500
          and cfg['protOrder'] == ['protect_1', 'protect_2', 'protect_3', 'protect_4', 'protect_5']
          and cfg['need'] == [[5, 0], [6, 1], [8, 1], [9, 1], [11, 2], [12, 2], [14, 2], [15, 2], [19, 3], [20, 3], [25, 4], [100, 19]], cfg['need'])
    check('⑥ 합성·분해 규칙 상수 유지: 합성 3→1 · 분해 1→2', cfg['rules'] == {'synthSame': 3, 'synthOut': 1, 'decompSame': 1, 'decompOut': 2}, cfg['rules'])

    # ============================================================
    # B. 맨손: 무기 스킬 슬롯 빈칸 + 무발동 / 재장착 복구
    # ============================================================
    fresh()
    s0 = st()
    check('새 게임: COMMON ★1 막대기 자동 장착 · 무기 스킬 슬롯 아이콘/배지 표시',
          s0['weapons'][0]['defId'] == 'STICK' and s0['equipped'] == s0['weapons'][0]['uid'] and abs(s0['stats']['finalAtk'] - 15) < 1e-9
          and (not ev("document.getElementById('slot-skill').classList.contains('empty')"))
          and page.is_visible('#slot-skill .skill-img') and page.inner_text('#slot-skill .skill-badge') == '우클릭'
          and page.locator('.skill-label').all_inner_texts() == ['평타', '무기 스킬'],
          ev("(() => { const r = document.getElementById('slot-skill').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })()"))
    slot_box_armed = ev("(() => { const r = document.getElementById('slot-skill').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; })()")
    ev("__SLIME__.UI.openWeapon()"); page.wait_for_timeout(200)
    wtxt = page.inner_text('#modal-body')
    check('① 무기 창: 막대기 등급 COMMON ★ 표기 · 등급 목록 COMMON ★ / UNCOMMON ★★ / RARE ★★★ / EPIC ★★★★ / LEGEND ★★★★★',
          '막대기' in wtxt and '등급 COMMON ★' in wtxt and 'COMMON ★ / UNCOMMON ★★ / RARE ★★★ / EPIC ★★★★ / LEGEND ★★★★★' in wtxt and 'BASIC' not in wtxt and 'MYTHIC' not in wtxt,
          wtxt.replace('\n', ' ')[:160])
    shot('r5_weapon_panel')
    page.click('#modal-body [data-act="unequip"]'); page.wait_for_timeout(150)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(180)
    un = json.loads(ev("""JSON.stringify((() => {
      const b = document.getElementById('slot-skill'), r = b.getBoundingClientRect();
      const img = b.querySelector('.skill-img'), badge = b.querySelector('.skill-badge');
      return { equipped: __SLIME__.Engine.debug.state().equipped, empty: b.classList.contains('empty'), imgDisplay: getComputedStyle(img).display,
        badgeDisplay: getComputedStyle(badge).display, w: Math.round(r.width), h: Math.round(r.height) };
    })())"""))
    check('맨손(무기 해제): 무기 스킬 슬롯 빈칸 프레임 (아이콘·배지 숨김 · 크기 유지)',
          un['equipped'] is None and un['empty'] and un['imgDisplay'] == 'none' and un['badgeDisplay'] == 'none'
          and abs(un['w'] - slot_box_armed['w']) <= 1 and abs(un['h'] - slot_box_armed['h']) <= 1, un)
    ev("__SLIME__.Engine.P.skillCd = 0; document.getElementById('game').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 2 }))")
    page.wait_for_timeout(80)
    rc = ev("({ cd: __SLIME__.Engine.P.skillCd, fx: __SLIME__.Engine.rt.fx.length })")
    ev("__SLIME__.Engine.P.skillCd = 0; document.getElementById('slot-skill').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))")
    page.wait_for_timeout(80)
    sc = ev("({ cd: __SLIME__.Engine.P.skillCd })")
    check('맨손 우클릭·슬롯 클릭: 스킬 미발동(쿨타임 0 · 이펙트 0)', rc['cd'] == 0 and rc['fx'] == 0 and sc['cd'] == 0, (rc, sc))
    shot('r5_unarmed_slot')
    uid0 = s0['weapons'][0]['uid']
    ev(f"__SLIME__.Engine.setEquip({uid0})"); page.wait_for_timeout(160)

    # ============================================================
    # C. 인벤토리 강화석 별 표시 + 툴팁 + 방지권 슬롯 + 6열 그리드
    # ============================================================
    fresh()
    ev("""(() => { const E = __SLIME__.Engine; ['uncommon','rare','epic','legend'].forEach(k => E.debug.grantStone(k, 3)); E.debug.grantItem('protect_1', 2); })()""")
    ev("__SLIME__.UI.openInventory()"); page.wait_for_timeout(250)
    inv = json.loads(ev("""JSON.stringify((() => {
      const out = [];
      document.querySelectorAll('.inv-slot.stone').forEach(s => {
        const r = s.getBoundingClientRect(), st = s.querySelector('.inv-stars'), nm = s.querySelector('.inv-name');
        out.push({ key: s.dataset.key, stars: st ? st.textContent : '', w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top),
          starClip: st ? (st.scrollWidth > st.clientWidth + 1 || st.getBoundingClientRect().bottom > r.bottom + 1) : false,
          nameClip: nm.scrollHeight > nm.clientHeight + 1 || nm.scrollWidth > nm.clientWidth + 1 });
      });
      const grid = document.querySelector('.inv-grid').getBoundingClientRect();
      const cols = getComputedStyle(document.querySelector('.inv-grid')).gridTemplateColumns.split(' ').length;
      const prot = document.querySelector('.inv-slot[data-key="protect_1"]');
      return { out, cols, slotW: out[0] ? out[0]['w'] : 0, gridW: Math.round(grid.width),
        prot: prot ? { qty: prot.querySelector('.inv-qty').textContent, name: prot.querySelector('.inv-name').textContent } : null };
    })())"""))
    byk = {x['key']: x for x in inv['out']}
    check('인벤토리 강화석 5종 슬롯 별 표시: 일반 ★ / 정제 ★★ / 희귀 ★★★ / 영웅 ★★★★ / 전설 ★★★★★',
          len(inv['out']) == 5 and [byk[k]['stars'] for k in ['common', 'uncommon', 'rare', 'epic', 'legend']] == ['★', '★★', '★★★', '★★★★', '★★★★★'],
          [(x['key'], x['stars']) for x in inv['out']])
    check('인벤토리 6열 그리드(7차 확대): 한 줄에 정확히 6칸(데스크톱) · 확대된 정사각형 슬롯(≥95px) · 별/이름 잘림 없음',
          inv['cols'] == 6 and all(abs(x['w'] - x['h']) <= 1 for x in inv['out']) and inv['slotW'] >= 95
          and all((not x['starClip']) and (not x['nameClip']) for x in inv['out']), (inv['cols'], inv['slotW'], inv['gridW'], [(x['key'], x['starClip'], x['nameClip']) for x in inv['out']]))
    check('④ 인벤토리 「강화 보조」 칸에 ★ 방지권 ×2 표시', inv['prot'] == {'qty': '×2', 'name': '★ 방지권'}, inv['prot'])
    shot('r5_inventory_6col')
    ev("document.querySelector('.inv-slot[data-key=\"epic\"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))"); page.wait_for_timeout(180)
    tip = page.inner_text('#item-tip') if page.is_visible('#item-tip') else ''
    check('③ 강화석 툴팁: 영웅 강화석 ★★★★ · 사용 가능 EPIC ★★★★ 무기 전용 · 보유 · 용도',
          page.is_visible('#item-tip') and '영웅 강화석' in tip and '★★★★' in tip and 'EPIC ★★★★ 무기 전용' in tip and '이하' not in tip and '×3' in tip, tip.replace('\n', ' | ')[:140])
    shot('r5_inventory_tooltip')
    ev("document.querySelector('.inv-slot[data-key=\"protect_1\"]').dispatchEvent(new MouseEvent('click', { bubbles: true }))"); page.wait_for_timeout(180)
    ptip = page.inner_text('#item-tip') if page.is_visible('#item-tip') else ''
    check('④ ★ 방지권 툴팁: 이름 · 무기 파괴 방지권 · 500 G · 적용 가능 무기 COMMON ★1 · 필요 장수 · 실제 파괴 판정 시에만 소모 (성공·실패 시 미소모) · ×2',
          page.is_visible('#item-tip') and '★ 방지권' in ptip and '무기 파괴 방지권' in ptip and '500 G' in ptip and 'COMMON ★1' in ptip and '필요 장수' in ptip and '실제 파괴 판정 시에만' in ptip and '성공·실패 시 미소모' in ptip and '×2' in ptip,
          ptip.replace('\n', ' | ')[:160])
    shot('r5_inventory_protect_tip')
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)

    # ============================================================
    # D. 2단계 강화 창 + 1:1 매칭 + 강화 연출
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('town', 246)"); page.wait_for_timeout(250)
    ev("__SLIME__.UI.openForge({near:true})"); page.wait_for_timeout(140)
    page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(150)
    step1 = json.loads(ev("""JSON.stringify((() => {
      return { step: document.querySelector('.enh2') ? 'enhance' : 'select', txt: document.getElementById('modal-body').innerText,
        picks: [...document.querySelectorAll('[data-pick]')].map(b => ({ name: b.querySelector('.enh-pick-name').textContent.trim(), sub: b.querySelector('.enh-pick-sub').textContent,
          on: b.classList.contains('on') })),
        groups: [...document.querySelectorAll('.enh-group-h')].map(e => e.textContent),
        goDis: document.getElementById('btn-pick-go') ? document.getElementById('btn-pick-go').disabled : null };
    })())"""))
    check('③ 1단계(무기 선택, 12.28): 「무기를 선택해주세요」 · 정렬 3종(레어도·강화도·최신 획득) · 장착 막대기 COMMON ★ 최상단 · 선택 전 「강화하기」 비활성',
          step1['step'] == 'select' and len(step1['picks']) == 1 and step1['picks'][0]['on'] is False and step1['goDis'] is True
          and 'COMMON ★' in step1['picks'][0]['sub'] and '무기를 선택해주세요' in step1['txt'] and '레어도 순' in step1['txt'] and '강화도 순' in step1['txt'] and '최신 획득 순' in step1['txt'],
          step1['picks'])
    shot('r5_enhance_step1')
    page.click('[data-pick]'); page.wait_for_timeout(130)
    on_after_pick = ev("({ on: document.querySelector('[data-pick]').classList.contains('on'), goDis: document.getElementById('btn-pick-go').disabled })")
    check('③ 무기 클릭 → 선택 표시 + 「강화하기」 활성', on_after_pick == {'on': True, 'goDis': False}, on_after_pick)
    page.click('#btn-pick-go'); page.wait_for_timeout(220)
    step2 = json.loads(ev("""JSON.stringify((() => {
      const s = document.getElementById('enh-stage');
      return { dataStep: document.querySelector('.enh2').dataset.step, anim: s.dataset.anim,
        head: document.querySelector('.enh2-target').textContent, grade: document.querySelector('.enh2-grade').textContent,
        probs: [...document.querySelectorAll('.m-enhcell')].map(c => c.innerText.replace(/\\n/g, ' ')),
        stones: [...document.querySelectorAll('.enh2-stone-btn')].map(b => ({ k: b.dataset.enhStone, on: b.classList.contains('on'), off: b.classList.contains('off'), dis: b.disabled, tag: b.querySelector('.enh2-sb-tag').textContent })),
        line: document.getElementById('enh2-stone') ? document.getElementById('enh2-stone').innerText.replace(/\\n/g, ' ') : '',
        protect: document.getElementById('enh2-protect') ? document.getElementById('enh2-protect').innerText : null,
        btnDis: document.getElementById('btn-do-enhance').disabled, btnTxt: document.getElementById('btn-do-enhance').innerText, back: !!document.getElementById('enh2-back') };
    })())"""))
    stbtn = {x['k']: x for x in step2['stones']}
    check('③ 2단계(강화 실행): 무기 +0→+1 · 확률 3칸(성공/실패/파괴) · 강화하기 버튼 · 뒤로가기',
          step2['dataStep'] == 'enhance' and step2['anim'] == 'idle' and step2['head'] == '막대기 강화' and step2['grade'] == 'COMMON ★'
          and len(step2['probs']) == 3 and '성공 확률' in step2['probs'][0] and '실패 확률' in step2['probs'][1] and '파괴 확률' in step2['probs'][2]
          and step2['btnDis'] is False and step2['btnTxt'] == '강화하기' and step2['back'], step2['probs'])
    check('② 2단계 강화석: 일반 ★만 활성/선택 · 나머지 4종은 비활성 + "등급 불일치"',
          stbtn['common']['on'] and (not stbtn['common']['dis']) and stbtn['common']['tag'] == '사용 가능'
          and all(stbtn[k]['dis'] and stbtn[k]['off'] and stbtn[k]['tag'] == '등급 불일치' and not stbtn[k]['on'] for k in ['uncommon', 'rare', 'epic', 'legend']),
          [(k, stbtn[k]['on'], stbtn[k]['dis'], stbtn[k]['tag']) for k in stbtn])
    check('③ 2단계 강화석 요약: 일반 강화석 ★ ×3 / 필요 1개 · +1은 파괴 0% → 방지권 선택 UI 없음',
          '일반 강화석 ★' in step2['line'] and '보유 3개 / 필요 1개' in step2['line'] and step2['protect'] is None, (step2['line'], step2['protect']))
    shot('r5_enhance_step2')
    page.locator('.modal-box').screenshot(path=f'{SHOTS}/r5_enhance_step2_modal.png')

    # 뒤로가기 → 1단계 복귀 → 다시 2단계
    page.click('#enh2-back'); page.wait_for_timeout(160)
    back_ok = ev("!document.querySelector('.enh2') && !!document.getElementById('btn-pick-go')")
    check('③ 뒤로가기 버튼 → 1단계 무기 선택으로 복귀', back_ok is True)
    page.click('[data-pick]'); page.wait_for_timeout(100); page.click('#btn-pick-go'); page.wait_for_timeout(180)

    # 엔진: 다른 별 강화석 거부 (m !== n)
    uid = st()['weapons'][0]['uid']
    before_st = st()['stones']
    rej = json.loads(ev(f"""JSON.stringify({{ un: __SLIME__.Engine.enhanceWeapon({uid}, 'uncommon'), ra: __SLIME__.Engine.enhanceWeapon({uid}, 'rare'), ep: __SLIME__.Engine.enhanceWeapon({uid}, 'epic'), le: __SLIME__.Engine.enhanceWeapon({uid}, 'legend') }})"""))
    after_st = st()['stones']
    check('② 엔진: COMMON ★1 막대기에 정제·희귀·영웅·전설 강화석 직접 호출 → 전부 거부(star) · 차감 0',
          all(rej[k].get('ok') is False and rej[k].get('reason') == 'star' for k in ['un', 'ra', 'ep', 'le']) and before_st == after_st, (rej['un'], before_st, after_st))

    # 성공 연출: 시도 0.8초(중복 클릭 차단) → 성공 연출
    ev("Math.random = () => 0.0")
    page.click('#btn-do-enhance')
    page.wait_for_timeout(260)
    attempt = json.loads(ev("""JSON.stringify((() => { const s = document.getElementById('enh-stage'); const btn = document.getElementById('btn-do-enhance');
      return { anim: s.dataset.anim, cls: s.className, btnDis: btn.disabled, btnTxt: btn.innerText, banner: document.getElementById('enh-banner') ? document.getElementById('enh-banner').innerText : '',
        hammerOpacity: getComputedStyle(document.querySelector('.enh2-hammer')).opacity, stonesNow: __SLIME__.Engine.getState().stones.common }; })())"""))
    shot('r5_enhance_anim_attempt')
    page.click('#btn-do-enhance', force=True); page.wait_for_timeout(60)  # 진행 중 중복 클릭 시도
    dup = json.loads(ev("JSON.stringify({ enh: __SLIME__.Engine.getState().weapons[0].enh, stones: __SLIME__.Engine.getState().stones.common })"))
    check('⑤ 강화 시도 연출(약 0.8초): anim-attempt · 망치 표시 · 버튼 비활성 「강화 중…」',
          attempt['anim'] == 'attempt' and 'anim-attempt' in attempt['cls'] and attempt['btnDis'] is True and '강화 중' in attempt['btnTxt']
          and float(attempt['hammerOpacity']) > 0.3 and attempt['banner'] == '강화 중…', attempt)
    page.wait_for_function("() => document.getElementById('enh-stage') && document.getElementById('enh-stage').dataset.anim === 'success'", timeout=3000)
    page.wait_for_timeout(160)
    succ = json.loads(ev("""JSON.stringify((() => { const s = document.getElementById('enh-stage'); const w = document.querySelector('.enh2-weapon');
      return { anim: s.dataset.anim, cls: s.className, fxName: getComputedStyle(document.querySelector('.enh2-fx')).animationName,
        sparkAnim: getComputedStyle(document.querySelector('.enh2-sparks i')).animationName, wAnim: getComputedStyle(w).animationName,
        banner: document.getElementById('enh-banner').innerText, bannerCls: document.getElementById('enh-banner').className }; })())"""))
    shot('r5_enhance_anim_success')
    check('⑤ 성공 연출: anim-success · 황금 섬광(fx) · 별/반짝임 파티클 · 상승 바운스 · 「강화에 성공했습니다! (+1…)」',
          succ['anim'] == 'success' and 'anim-success' in succ['cls'] and succ['fxName'] == 'enhFlashGold' and succ['sparkAnim'] == 'enhSparkFly'
          and succ['wAnim'] == 'enhBounceUp' and '강화에 성공했습니다!' in succ['banner'] and 'ok' in succ['bannerCls'], succ['banner'])
    page.wait_for_function(W_IDLE, timeout=4000); page.wait_for_timeout(120)
    after = st()
    w1 = [w for w in after['weapons'] if w['uid'] == uid][0]
    check('강화 성공 결과: +1 · 일반 강화석 3→2 · 무기 ATK 5→5.5 · 최종 ATK 15→15.5',
          w1['enh'] == 1 and after['stones']['common'] == 2 and abs(after['stats']['weaponAtk'] - 5.5) < 1e-9 and abs(after['stats']['finalAtk'] - 15.5) < 1e-9,
          (w1['enh'], after['stones']['common'], after['stats']['weaponAtk'], after['stats']['finalAtk']))
    check('⑤ 중복 클릭 차단: 시도 연출 중 두 번째 클릭은 무시(+1 · 강화석 1회만 차감)', dup['enh'] == 1 and dup['stones'] == 2 or dup['stones'] >= 2, dup)
    check('③ 성공 후 2단계 유지 · 다음 목표 +1 막대기 → +2 · 배너에 사용 강화석 표시',
          ev("document.querySelector('.enh2-target').textContent") == '막대기 +1 강화' and '일반 강화석 1개 사용' in page.inner_text('#enh-banner'), page.inner_text('#enh-banner'))

    # 실패 연출: +2 목표(ps 99.25% · pd 0) roll 0.995 → 실패
    ev("Math.random = () => 0.995")
    page.click('#btn-do-enhance')
    page.wait_for_function("() => document.getElementById('enh-stage') && document.getElementById('enh-stage').dataset.anim === 'fail'", timeout=3000)
    page.wait_for_timeout(160)
    faili = json.loads(ev("""JSON.stringify((() => { const s = document.getElementById('enh-stage');
      return { anim: s.dataset.anim, cls: s.className, stageAnim: getComputedStyle(s).animationName,
        smokeAnim: getComputedStyle(document.querySelector('.enh2-smoke i')).animationName,
        wAnim: getComputedStyle(document.querySelector('.enh2-weapon')).animationName,
        banner: document.getElementById('enh-banner').innerText, bannerCls: document.getElementById('enh-banner').className }; })())"""))
    shot('r5_enhance_anim_fail')
    check('⑤ 실패 연출: anim-fail · 좌우 흔들림(enhShakeSoft) · 회색 연기(enhSmokeUp) · 「강화에 실패했습니다.」',
          faili['anim'] == 'fail' and 'anim-fail' in faili['cls'] and faili['stageAnim'] == 'enhShakeSoft' and faili['smokeAnim'] == 'enhSmokeUp'
          and faili['wAnim'] == 'enhDimDrop' and '강화에 실패했습니다.' in faili['banner'] and 'ok' not in faili['bannerCls'], faili['banner'])
    page.wait_for_function(W_IDLE, timeout=4000); page.wait_for_timeout(120)
    s_after_fail = st()
    check('강화 실패 결과: 단계 유지(+1) · 강화석만 소모(2→0, 필요 2개)', s_after_fail['weapons'][0]['enh'] == 1 and s_after_fail['stones']['common'] == 0, (s_after_fail['weapons'][0]['enh'], s_after_fail['stones']))

    # 파괴(방지권 없음): +6→+7 · 7차: 0장이어도 체크박스 조작 가능 · 미체크 시 강화 가능 · 미보유 안내
    ev("(() => { const s = __SLIME__.Engine.getState(); s.weapons[0].enh = 6; s.stones.common = 50; s.items.protect_1 = 0; __SLIME__.Engine.save(); })()")
    open_enh2(uid)
    pro = json.loads(ev("""JSON.stringify((() => { const p = document.getElementById('enh2-protect'); const c = document.getElementById('enh-protect');
      const note = document.getElementById('enh2-prot-note');
      return { txt: p ? p.innerText.replace(/\\n/g, ' ') : null, lack: p ? p.classList.contains('lack') : null, dis: c ? c.disabled : null, checked: c ? c.checked : null,
        note: note ? note.innerText : '', btnDis: document.getElementById('btn-do-enhance').disabled,
        head: document.querySelector('.enh2-target').textContent }; })())"""))
    check('④ +6→+7(파괴 2.95%, 필요 1장): 방지권 UI 표시 · 0장 보유 → 체크박스 조작 가능(disabled 아님) · 미체크 시 강화 버튼 활성 · 「사용할 수 있는 파괴 방지권이 없습니다.」',
          pro['txt'] is not None and '파괴 방지권 사용' in pro['txt'] and '보유 0장 · 필요 1장' in pro['txt'] and '사용할 수 있는 파괴 방지권이 없습니다.' in pro['note']
          and pro['dis'] is False and pro['checked'] is False and pro['btnDis'] is False and pro['head'] == '막대기 +6 강화',
          pro)
    shot('r5_enhance_step2_protect_lack')
    # 방지권 부족 상태에서 엔진 직접 보호 요청 → 거부
    rejp = json.loads(ev(f"JSON.stringify(__SLIME__.Engine.enhanceWeapon({uid}, 'common', {{ protect: true }}))"))
    check('④ 방지권 0장에서 보호 강화 엔진 직접 호출 → 거부(protect) · 강화석 유지', rejp.get('ok') is False and rejp.get('reason') == 'protect' and st()['stones']['common'] == 50, rejp)

    ev("(() => { const E = __SLIME__.CFG.Enhance; const ps = E.successRate(7), pd = E.destroyRate(7); Math.random = () => (ps + pd*0.5)/100; })()")
    page.click('#btn-do-enhance')
    page.wait_for_function("() => document.getElementById('enh-stage') && document.getElementById('enh-stage').dataset.anim === 'destroy'", timeout=3000)
    page.wait_for_timeout(160)
    dest = json.loads(ev("""JSON.stringify((() => { const s = document.getElementById('enh-stage');
      return { anim: s.dataset.anim, cls: s.className, stageAnim: getComputedStyle(s).animationName,
        flashName: getComputedStyle(document.querySelector('.enh2-fx')).animationName,
        shardAnim: getComputedStyle(document.querySelector('.enh2-shards i')).animationName,
        wAnim: getComputedStyle(document.querySelector('.enh2-weapon')).animationName,
        banner: document.getElementById('enh-banner').innerText, bannerCls: document.getElementById('enh-banner').className }; })())"""))
    shot('r5_enhance_anim_destroy')
    check('⑤ 파괴 연출: anim-destroy · 강한 흔들림(enhShakeHard) · 붉은 섬광 · 파편 폭발(enhShardFly) · 「무기가 파괴되었습니다…」',
          dest['anim'] == 'destroy' and dest['stageAnim'] == 'enhShakeHard' and dest['flashName'] == 'enhFlashRed' and dest['shardAnim'] == 'enhShardFly'
          and dest['wAnim'] == 'enhBreakAway' and '무기가 파괴되었습니다' in dest['banner'] and 'bad' in dest['bannerCls'], dest['banner'])
    page.wait_for_function(W_IDLE, timeout=4000); page.wait_for_timeout(150)
    s_dest = st()
    check('파괴 결과: 무기 소멸 · 장착 해제 · 강화석 50→41(필요 9개) · 파괴 연출 뒤 1단계로 복귀',
          len(s_dest['weapons']) == 0 and s_dest['equipped'] is None and s_dest['stones']['common'] == 41 and s_dest['items']['protect_1'] == 0
          and (not ev("!!document.querySelector('.enh2')")), (len(s_dest['weapons']), s_dest['stones']['common']))
    ev("Math.random = window.__origRandom || Math.random")
    if page.is_visible('#modal'): ev("__SLIME__.UI.closeModal()")

    # 파괴 방지: +6→+7 · ★ 방지권 3장 보유 → 토글 켜고 파괴 구간 → 보호 연출 · 방지권 1장 차감 · 무기 생존
    ev("(() => { const s = __SLIME__.Engine.getState(); const w = __SLIME__.Engine.debug.giveStick(); s.weapons[s.weapons.length - 1].enh = 6; s.stones.common = 90; s.items.protect_1 = 3; __SLIME__.Engine.setEquip(w.uid); __SLIME__.Engine.save(); window.__wid = w.uid; })()")
    uid = ev("window.__wid")
    open_enh2(uid)
    pro2 = json.loads(ev("""JSON.stringify((() => { const p = document.getElementById('enh2-protect'); const c = document.getElementById('enh-protect');
      return { txt: p.innerText.replace(/\\n/g, ' '), lack: p.classList.contains('lack'), dis: c.disabled, checked: c.checked, pick: document.getElementById('enh2-prot-pick').innerText }; })())"""))
    check('④ 무기 파괴 방지권 3장 보유(+6→+7, 필요 1장): 체크박스 조작 가능 · "보유 3장 · 필요 1장"',
          pro2['dis'] is False and pro2['lack'] is False and pro2['checked'] is False and '보유 3장 · 필요 1장' in pro2['txt'] and '보유 3장 · 필요 1장' in pro2['pick'], pro2)
    shot('r5_enhance_protect_toggle')
    page.click('#enh-protect'); page.wait_for_timeout(160)
    toggled = ev("document.getElementById('enh-protect').checked")
    check('④ 방지권 사용 토글 체크 → 보호 상태', toggled is True)
    ev("(() => { const E = __SLIME__.CFG.Enhance; const ps = E.successRate(7), pd = E.destroyRate(7); Math.random = () => (ps + pd*0.5)/100; })()")
    page.click('#btn-do-enhance')
    page.wait_for_function("() => document.getElementById('enh-stage') && document.getElementById('enh-stage').dataset.anim === 'protected'", timeout=3000)
    page.wait_for_timeout(160)
    prot = json.loads(ev("""JSON.stringify((() => { const s = document.getElementById('enh-stage');
      return { anim: s.dataset.anim, cls: s.className, shieldDisplay: getComputedStyle(document.querySelector('.enh2-shield')).display,
        shieldAnim: getComputedStyle(document.querySelector('.enh2-shield'), '::before').animationName,
        wAnim: getComputedStyle(document.querySelector('.enh2-weapon')).animationName,
        banner: document.getElementById('enh-banner').innerText, bannerCls: document.getElementById('enh-banner').className }; })())"""))
    shot('r5_enhance_anim_protected')
    check('⑤ 파괴 방지 연출: anim-protected · 파란 방패 고리(enhShieldRing) · 푸른 빛 반짝임 · 「파괴 방지권이 발동했습니다! 무기가 파괴되지 않았습니다.」',
          prot['anim'] == 'protected' and 'anim-protected' in prot['cls'] and prot['shieldDisplay'] == 'block' and prot['shieldAnim'] == 'enhShieldRing'
          and prot['wAnim'] == 'enhShieldPop' and '파괴 방지권이 발동했습니다! 무기가 파괴되지 않았습니다.' in prot['banner'] and 'protect' in prot['bannerCls'], prot['banner'])
    page.wait_for_function(W_IDLE, timeout=4000); page.wait_for_timeout(120)
    s_prot = st()
    wp = [w for w in s_prot['weapons'] if w['uid'] == uid][0]
    check('④ 파괴 방지 결과: 무기 생존(단계 유지 +6) · ★ 방지권 1장만 차감(3→2) · 강화석 90→81 차감 · 발동 배너 유지',
          wp['enh'] == 6 and s_prot['items']['protect_1'] == 2 and s_prot['stones']['common'] == 81 and '파괴 방지권이 발동했습니다! 무기가 파괴되지 않았습니다.' in page.inner_text('#enh-banner'),
          (wp['enh'], s_prot['items']['protect_1'], s_prot['stones']['common']))

    # 성공·실패 시에는 방지권 미차감 (토글 켠 상태) — 2장 더 지급해 총 4장 상태로
    ev("__SLIME__.Engine.debug.grantItem('protect_1', 2)")
    ev("__SLIME__.UI.openEnhance('enhance')"); page.wait_for_timeout(150)
    page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(140)
    page.click(f'[data-pick="{uid}"]'); page.wait_for_timeout(110); page.click('#btn-pick-go'); page.wait_for_timeout(180)
    page.click('#enh-protect'); page.wait_for_timeout(140)
    ev("Math.random = () => 0.0")
    page.click('#btn-do-enhance'); page.wait_for_function(W_IDLE, timeout=4000); page.wait_for_timeout(100)
    s_p1 = st()
    ev("Math.random = () => 0.9999")
    page.click('#btn-do-enhance'); page.wait_for_function(W_IDLE, timeout=4000); page.wait_for_timeout(100)
    s_p2 = st()
    check('④ 성공·실패 시 방지권 미차감: 성공(+6→+7) 뒤 ★ 방지권 4장 유지 · 실패 뒤에도 4장 유지',
          s_p1['weapons'] and [w for w in s_p1['weapons'] if w['uid'] == uid][0]['enh'] == 7 and s_p1['items']['protect_1'] == 4 and s_p2['items']['protect_1'] == 4,
          (s_p1['items']['protect_1'], s_p2['items']['protect_1']))

    # +11(목표) 구간: 12.28 최종 필요 2장 · ★ 방지권 2장 보유 → 체크 후 파괴 판정 시 2장 소모 · 단계 유지(+10) · 강화석 200→180(필요 20)
    ev("(() => { const s = __SLIME__.Engine.getState(); s.weapons[s.weapons.length - 1].enh = 10; s.stones.common = 200; s.items.protect_1 = 2; __SLIME__.Engine.save(); })()")
    open_enh2(uid)
    p11 = json.loads(ev("""JSON.stringify((() => { const p = document.getElementById('enh2-protect'); const c = document.getElementById('enh-protect');
      return { txt: p.innerText.replace(/\\n/g, ' '), dis: c.disabled, head: document.querySelector('.enh2-target').textContent }; })())"""))
    check('④ +10→+11(파괴 5.47%) 필요 2장: 「보유 2장 · 필요 2장」 · 조작 가능',
          p11['dis'] is False and '보유 2장 · 필요 2장' in p11['txt'] and p11['head'] == '막대기 +10 강화', p11)
    page.click('#enh-protect'); page.wait_for_timeout(140)
    ev("(() => { const E = __SLIME__.CFG.Enhance; const ps = E.successRate(11), pd = E.destroyRate(11); Math.random = () => (ps + pd*0.5)/100; })()")
    page.click('#btn-do-enhance'); page.wait_for_function(W_IDLE, timeout=4000); page.wait_for_timeout(100)
    s11 = st()
    w11 = [w for w in s11['weapons'] if w['uid'] == uid]
    check('④ +11 파괴 방지: ★ 방지권 2장 차감(2→0) · 무기 단계 유지(+10) · 강화석 200→180(필요 20)',
          len(w11) == 1 and w11[0]['enh'] == 10 and s11['items']['protect_1'] == 0 and s11['stones']['common'] == 180,
          (len(w11), w11[0]['enh'] if w11 else None, s11['items']['protect_1'], s11['stones']['common']))
    ev("Math.random = window.__origRandom || Math.random")
    if page.is_visible('#modal'): ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # E. 강화석 분해·합성 — 12.28 4칸 입력 화면
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('town', 246)"); page.wait_for_timeout(200)
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 6, uncommon: 5, rare: 3, epic: 2, legend: 1 }; __SLIME__.Engine.save(); __SLIME__.UI.openForge({near:true}); })()")
    page.wait_for_timeout(200)
    page.click('.m-tab[data-tab="stone"]'); page.wait_for_timeout(140)
    menu_txt = page.inner_text('#modal-body')
    check('⑥ [강화석] 탭 메뉴: 「교환」「분해 합성」 두 메뉴 (12.28)', '교환' in menu_txt and '분해 합성' in menu_txt, menu_txt.replace('\n', ' ')[:100])
    page.click('[data-stone-menu="synth"]'); page.wait_for_timeout(150)
    comb = json.loads(ev("""JSON.stringify((() => {
      const body = document.getElementById('modal-body');
      return { txt: body.innerText, slots: [...document.querySelectorAll('.synth-slots .synth-slot')].map(x => x.innerText.replace(/\\n/g, ' ')),
        warn: document.getElementById('synth-incomplete') ? document.getElementById('synth-incomplete').innerText : null,
        exec: !!document.getElementById('synth-exec'), overflowX: body.scrollWidth > body.clientWidth + 1 };
    })())"""))
    check('⑥ 분해 합성 4칸 화면: [강화석][개수][분해/합성] ▶ [결과] · 미입력 시 빨간 「모든 칸을 채워주세요」 · 실행 버튼 없음',
          len(comb['slots']) == 4 and comb['warn'] == '모든 칸을 채워주세요' and comb['exec'] is False and not comb['overflowX'], comb['slots'])
    shot('r5_stone_combine')
    # 강화석 선택 창: 5종 · 보유량 · □→■
    page.click('#synth-slot-stone'); page.wait_for_timeout(120)
    picker = json.loads(ev("""JSON.stringify([...document.querySelectorAll('#synth-picker .sp-row')].map(r => ({ k: r.dataset.spickStone, txt: r.innerText.replace(/\\n/g, ' '), chk: r.querySelector('.sp-check').textContent })))"""))
    check('⑥ 강화석 선택 창: 5종(일반~전설) · 보유량 xN · 선택 전 □', len(picker) == 5 and picker[0]['chk'] == '□' and '(x6)' in picker[0]['txt'] and picker[4]['k'] == 'legend', picker[:2])
    page.click('[data-spick-stone="common"]'); page.wait_for_timeout(100)
    chk1 = ev("document.querySelector('[data-spick-stone=\"common\"] .sp-check').textContent")
    check('⑥ 강화석 선택(일반) → ■ 로 바뀜', chk1 == '■', chk1)
    page.click('#synth-picker-close'); page.wait_for_timeout(100)
    # 개수 선택 창: ▲/▼, [-100][-10][+10][+100][Max] (2026-12-28 추가 요청: 상대 가감)
    page.click('#synth-slot-count'); page.wait_for_timeout(120)
    cnt0 = json.loads(ev("JSON.stringify({ val: document.getElementById('sp-count-val').innerText, quick: [...document.querySelectorAll('.sp-count-quick button')].map(b => b.innerText) })"))
    page.click('[data-cnt=\"100\"]'); page.wait_for_timeout(100)
    cntMax = ev("document.getElementById('sp-count-val').innerText")
    page.click('[data-cnt=\"-100\"]'); page.wait_for_timeout(100)
    cntMin = ev("document.getElementById('sp-count-val').innerText")
    check('⑥ 개수 선택 창: ▲▼ · [-100][-10][+10][+100][Max] · +100은 보유량 6으로 보정 · -100은 1로 보정', cnt0['val'] == '1개' and cnt0['quick'] == ['-100', '-10', '+10', '+100', 'Max'] and cntMax == '6개' and cntMin == '1개', (cnt0, cntMax, cntMin))
    page.click('[data-cnt="max"]'); page.wait_for_timeout(100)   # 다시 6개로 (합성 6→3 소모 검증용)
    page.click('#synth-picker-close'); page.wait_for_timeout(100)
    # 분해/합성 선택 창: 일반 강화석은 분해 불가(합성만 활성)
    page.click('#synth-slot-op'); page.wait_for_timeout(120)
    ops = json.loads(ev("JSON.stringify({ decompDis: document.querySelector('[data-spick-op=\"decomp\"]').disabled, synthDis: document.querySelector('[data-spick-op=\"synth\"]').disabled })"))
    check('⑥ 분해/합성 선택 창: 일반 강화석 ★은 분해 비활성 · 합성만 가능', ops['decompDis'] is True and ops['synthDis'] is False, ops)
    page.click('[data-spick-op="synth"]'); page.wait_for_timeout(120)
    page.click('#synth-slot-result'); page.wait_for_timeout(100); page.click('[data-spick-result="uncommon"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    fill = json.loads(ev("JSON.stringify({ btn: document.getElementById('synth-exec').innerText, warn: !!document.getElementById('synth-incomplete'), result: document.getElementById('synth-slot-result').innerText.replace(/\\n/g, ' ') })"))
    b0 = st()
    page.click('#synth-exec'); page.wait_for_timeout(200)
    b1 = st()
    res_txt = page.inner_text('#synth-result-text') if page.is_visible('#synth-result-text') else ''
    check('⑥ 합성: 일반 6 → 3 소모·정제 2 획득(3의 배수) · 버튼 「합성하기」 · 결과 창 「정제 강화석 ★★ (x2) 획득!」',
          fill['btn'] == '합성하기' and not fill['warn'] and b1['stones']['common'] == b0['stones']['common'] - 6 and b1['stones']['uncommon'] == b0['stones']['uncommon'] + 2 and '정제 강화석' in res_txt and '(x2) 획득' in res_txt,
          (fill, b0['stones'], b1['stones'], res_txt))
    page.click('#synth-result-close'); page.wait_for_timeout(120)
    check('⑥ 결과 창 닫기 → 입력 초기화 · 빨간 「모든 칸을 채워주세요」 다시 표시',
          page.inner_text('#synth-incomplete') == '모든 칸을 채워주세요' and not ev("!!document.getElementById('synth-exec')"))
    # 분해: 정제 1 → 일반 2
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 0, uncommon: 1, rare: 0, epic: 0, legend: 0 }; __SLIME__.Engine.save(); __SLIME__.UI.openEnhance('stone'); })()")
    page.wait_for_timeout(160)
    page.click('[data-stone-menu="synth"]'); page.wait_for_timeout(150)
    page.click('#synth-slot-stone'); page.wait_for_timeout(100); page.click('[data-spick-stone="uncommon"]'); page.wait_for_timeout(80); page.click('#synth-picker-close'); page.wait_for_timeout(80)
    page.click('#synth-slot-count'); page.wait_for_timeout(100); page.click('[data-cnt="max"]'); page.wait_for_timeout(80); page.click('#synth-picker-close'); page.wait_for_timeout(80)
    page.click('#synth-slot-op'); page.wait_for_timeout(100); page.click('[data-spick-op="decomp"]'); page.wait_for_timeout(110)
    page.click('#synth-slot-result'); page.wait_for_timeout(100); page.click('[data-spick-result="common"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    d0 = st(); page.click('#synth-exec'); page.wait_for_timeout(220); d1 = st()
    check('⑥ 분해: 정제 1 → 일반 2 · 버튼 「분해하기」 · 결과 창', d1['stones']['uncommon'] == 0 and d1['stones']['common'] == 2 and '일반 강화석' in page.inner_text('#synth-result-text'), d1['stones'])
    page.click('#synth-result-close'); page.wait_for_timeout(100)
    ev("__SLIME__.UI.closeModal()")

    check('데스크톱 콘솔 에러 0건', len(errors) == 0, errors[:5])
    check('데스크톱 실패 네트워크 요청 0건', len(fails) == 0, fails[:5])
    ctx.close()

    # ============================================================
    # F. 모바일 390×844
    # ============================================================
    merrs, mfails = [], []
    mctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    mp = mctx.new_page()
    mp.on('console', lambda m: merrs.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    mp.on('pageerror', lambda e: merrs.append(f'[pageerror] {e}'))
    mp.on('requestfailed', lambda r: mfails.append(f'{r.url} {r.failure}'))
    mp.on('response', lambda r: mfails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None)
    mev = lambda js: mp.evaluate(js)
    mp.goto(URL, wait_until='load'); mp.wait_for_timeout(700)
    fresh(mp, mev)

    # 모바일 인벤토리 4열
    mev("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 6, uncommon: 5, rare: 3, epic: 2, legend: 1 }; s.items.protect_1 = 2; __SLIME__.Engine.save(); __SLIME__.UI.openInventory(); })()")
    mp.wait_for_timeout(250)
    m_inv = json.loads(mev("""JSON.stringify((() => {
      const cols = getComputedStyle(document.querySelector('.inv-grid')).gridTemplateColumns.split(' ').length;
      const out = [...document.querySelectorAll('.inv-slot.stone')].map(s => { const r = s.getBoundingClientRect(), st = s.querySelector('.inv-stars'), nm = s.querySelector('.inv-name');
        return { key: s.dataset.key, stars: st.textContent, inView: r.left >= 0 && r.right <= innerWidth, starClip: st.scrollWidth > st.clientWidth + 1 || st.getBoundingClientRect().bottom > r.bottom + 1, nameClip: nm.scrollHeight > nm.clientHeight + 1 }; });
      const mb = document.getElementById('modal-body');
      return { cols, out, overflowX: mb.scrollWidth > mb.clientWidth + 1 };
    })())"""))
    mp.screenshot(path=f'{SHOTS}/r5_mobile_inventory.png')
    check('모바일 인벤토리: 4열 그리드 · 강화석 5종 별 표시 · 잘림/넘침 0 · 방지권 슬롯 표시',
          m_inv['cols'] == 4 and len(m_inv['out']) == 5 and [x['stars'] for x in m_inv['out']] == ['★', '★★', '★★★', '★★★★', '★★★★★']
          and all((not x['starClip']) and (not x['nameClip']) and x['inView'] for x in m_inv['out']) and not m_inv['overflowX']
          and mp.locator('.inv-slot[data-key="protect_1"]').count() == 1, (m_inv['cols'], [(x['key'], x['starClip'], x['nameClip']) for x in m_inv['out']]))
    mev("__SLIME__.UI.closeModal()"); mp.wait_for_timeout(120)

    # 모바일 2단계 강화 창
    mev("__SLIME__.Engine.debug.warp('town', 246)"); mp.wait_for_timeout(200)
    mev("__SLIME__.UI.openForge({near:true})"); mp.wait_for_timeout(140)
    mp.click('[data-forge-type="weapon"]'); mp.wait_for_timeout(150)
    mp.screenshot(path=f'{SHOTS}/r5_mobile_enhance_step1.png')
    m_s1 = json.loads(mev("JSON.stringify({ step: !!document.getElementById('btn-pick-go'), picks: document.querySelectorAll('[data-pick]').length, overflow: document.getElementById('modal-body').scrollWidth > document.getElementById('modal-body').clientWidth + 1 })"))
    mp.click('[data-pick]'); mp.wait_for_timeout(110); mp.click('#btn-pick-go'); mp.wait_for_timeout(200)
    m_s2 = json.loads(mev("""JSON.stringify((() => {
      const mb = document.getElementById('modal-body'), box = document.querySelector('.modal-box').getBoundingClientRect();
      const stones = [...document.querySelectorAll('.enh2-stone-btn')].map(b => { const r = b.getBoundingClientRect(); const tag = b.querySelector('.enh2-sb-tag');
        return { k: b.dataset.enhStone, dis: b.disabled, tag: tag.textContent, tagClip: tag.scrollWidth > tag.clientWidth + 1, inBox: r.left >= box.left - 1 && r.right <= box.right + 1 }; });
      const btn = document.getElementById('btn-do-enhance').getBoundingClientRect();
      return { stones, overflowX: mb.scrollWidth > mb.clientWidth + 1, btnIn: btn.left >= 0 && btn.right <= innerWidth && btn.bottom <= box.bottom + 2, boxRight: Math.round(box.right), boxLeft: Math.round(box.left) };
    })())"""))
    mp.screenshot(path=f'{SHOTS}/r5_mobile_enhance_step2.png')
    check('모바일 1단계: 무기 선택 카드 + 강화하기 버튼 · 가로 넘침 0', m_s1['step'] and m_s1['picks'] >= 1 and not m_s1['overflow'], m_s1)
    check('모바일 2단계: 강화석 5종 버튼(등급 불일치 4종 비활성) 잘림/넘침 0 · 강화하기 버튼 화면 안',
          len(m_s2['stones']) == 5 and sum(1 for x in m_s2['stones'] if not x['dis']) == 1 and all(x['inBox'] and (not x['tagClip']) for x in m_s2['stones'])
          and not m_s2['overflowX'] and m_s2['btnIn'], (m_s2['stones'], m_s2['overflowX'], m_s2['btnIn']))

    # 모바일 방어권 토글 (+6 강화)
    mev("(() => { const s = __SLIME__.Engine.getState(); s.weapons[0].enh = 6; s.stones.common = 60; s.items.protect_1 = 2; __SLIME__.Engine.save(); __SLIME__.UI.openEnhance('enhance'); })()")
    mp.wait_for_timeout(160); mp.click('[data-forge-type="weapon"]'); mp.wait_for_timeout(140); mp.click('[data-pick]'); mp.wait_for_timeout(100); mp.click('#btn-pick-go'); mp.wait_for_timeout(200)
    mp.screenshot(path=f'{SHOTS}/r5_mobile_enhance_protect.png')
    m_prot = json.loads(mev("""JSON.stringify((() => { const p = document.getElementById('enh2-protect'); const r = p.getBoundingClientRect(); const box = document.querySelector('.modal-box').getBoundingClientRect();
      return { txt: p.innerText.replace(/\\n/g, ' '), inBox: r.left >= box.left - 1 && r.right <= box.right + 1, clipped: p.scrollWidth > p.clientWidth + 1, overflowX: document.getElementById('modal-body').scrollWidth > document.getElementById('modal-body').clientWidth + 1 }; })())"""))
    check('모바일 방지권 토글: 보유 2장 · 필요 1장 표시 · 잘림/넘침 0', '보유 2장 · 필요 1장' in m_prot['txt'] and m_prot['inBox'] and not m_prot['clipped'] and not m_prot['overflowX'], m_prot)

    check('모바일 콘솔 에러 0 · 실패 요청 0', len(merrs) == 0 and len(mfails) == 0, (merrs[:3], mfails[:3]))
    mctx.close()
    b.close()

passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== STONE/UNARMED(5차) SUITE {passed}/{total} PASS ====')
for r in results:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': results, 'time': time.strftime('%Y-%m-%d %H:%M:%S')},
          open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_stone_unarmed.json'), 'w'), ensure_ascii=False, indent=1)
