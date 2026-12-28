#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""슬라임 연대기 — 2026-12-28 2차 수정 검증
① 맨손일 때 우하단 '무기 스킬' 슬롯 빈칸 (아이콘·배지·쿨타임 없음 / 우클릭·슬롯 클릭·모바일 스킬 탭 무발동)
   + 무기 재장착 시 아이콘·발동·시계형 쿨타임 복구
② 강화석 5종 별 1~5개(★~★★★★★) — 인벤토리 슬롯·툴팁·강화 UI 표시
③ m ≤ n 강화 규칙 — 일반(★1) 무기(막대기)에 정제(★2) 강화석 선택 → 실제 강화(성공/차감/공격력 증가)
   · 기본 선택 = 보유 중 사용 가능한 가장 낮은 별 수 강화석
   · m > n (★2 무기에 ★1 강화석) → 비활성(별 부족) · 엔진 거부
④ 강화석 합성·분해 — 같은 단계 5개 → 위 단계 1개 / 같은 단계 1개 → 아래 단계 2개(5개 아님!)
   · 보유 부족 시 비활성 · 최상/최하 단계 경계 · 왕복 무한 이득 없음
⑤ 모바일 390×844 — 빈 슬롯·인벤토리 별·강화 UI 강화석 목록·합성/분해 목록 겹침/잘림 0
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
    # A. 설정: 강화석 5종 별 1~5 · 무기 별 규칙
    # ============================================================
    cfg = json.loads(ev("""JSON.stringify({
      order: __SLIME__.CFG.STONE_ORDER,
      stones: Object.fromEntries(Object.keys(__SLIME__.CFG.STONES).map(k => [k, { name: __SLIME__.CFG.STONES[k].name, stars: __SLIME__.CFG.STONES[k].stars }])),
      grades: Object.fromEntries(Object.keys(__SLIME__.CFG.GRADES).map(k => [k, { stars: __SLIME__.CFG.GRADES[k].stars, m: __SLIME__.CFG.weaponStars({ stars: __SLIME__.CFG.GRADES[k].stars }) }])),
      stick: { grade: __SLIME__.CFG.WEAPONS.STICK.grade, stars: __SLIME__.CFG.WEAPONS.STICK.stars, m: __SLIME__.CFG.weaponStars(__SLIME__.CFG.WEAPONS.STICK) },
      can: __SLIME__.CFG.STONE_ORDER.map(k => __SLIME__.CFG.canEnhanceWith(__SLIME__.CFG.WEAPONS.STICK, k)),
      rules: __SLIME__.CFG.STONE_RULES
    })"""))
    st_names = [cfg['stones'][k]['name'] for k in cfg['order']]
    st_stars = [cfg['stones'][k]['stars'] for k in cfg['order']]
    check('① 강화석 5종 정의: 일반·정제·희귀·영웅·전설 / 별 1~5',
          st_names == ['일반 강화석', '정제 강화석', '희귀 강화석', '영웅 강화석', '전설 강화석'] and st_stars == [1, 2, 3, 4, 5], (st_names, st_stars))
    check('① 무기 별 수(m): BASIC 표시 별 없음(0) 유지 · 강화 규칙상 m=1(★1~★5 모두 사용 가능) / COMMON ▶ 1 · UNCOMMON 2 · RARE 3 · EPIC 4 · LEGEND 5',
          cfg['stick']['stars'] == 0 and cfg['stick']['m'] == 1 and cfg['can'] == [True, True, True, True, True]
          and [cfg['grades'][g]['m'] for g in ['BASIC', 'COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGEND']] == [1, 1, 2, 3, 4, 5],
          (cfg['stick'], cfg['can'], {g: cfg['grades'][g]['m'] for g in cfg['grades']}))
    check('① 합성·분해 규칙 상수: 합성 5개→1개 · 분해 1개→2개 (5개 반환 금지)', cfg['rules'] == {'synthSame': 5, 'synthOut': 1, 'decompSame': 1, 'decompOut': 2}, cfg['rules'])

    # ============================================================
    # B. 맨손: 무기 스킬 슬롯 빈칸 + 무발동 / 재장착 복구
    # ============================================================
    fresh(page)
    s0 = st()
    check('② 새 게임: 막대기 자동 장착 → 무기 스킬 슬롯이 비어 있지 않음(아이콘·배지 표시)',
          s0['equipped'] is not None and (not ev("document.getElementById('slot-skill').classList.contains('empty')"))
          and page.is_visible('#slot-skill .skill-img') and page.is_visible('#slot-skill .skill-badge')
          and page.inner_text('#slot-skill .skill-badge') == '우클릭' and page.locator('.skill-label').all_inner_texts() == ['평타', '무기 스킬'],
          ev("(() => { const r = document.getElementById('slot-skill').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })()"))
    slot_box_armed = ev("(() => { const r = document.getElementById('slot-skill').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), x: r.x, y: r.y }; })()")

    # 무기 패널에서 '해제' 클릭 → 맨손
    ev("__SLIME__.UI.openWeapon()"); page.wait_for_timeout(200)
    page.click('#modal-body [data-act="unequip"]'); page.wait_for_timeout(150)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(180)
    s1 = st()
    un = ev("""(() => {
      const b = document.getElementById('slot-skill'), r = b.getBoundingClientRect();
      const img = b.querySelector('.skill-img'), badge = b.querySelector('.skill-badge'), ov = b.querySelector('.cd-overlay'), tx = b.querySelector('.cd-text');
      const cs = getComputedStyle(img);
      return { equipped: __SLIME__.Engine.debug.state().equipped, empty: b.classList.contains('empty'), aria: b.getAttribute('aria-disabled'),
        imgDisplay: cs.display, imgW: img.getBoundingClientRect().width, badgeDisplay: getComputedStyle(badge).display,
        ovDisplay: ov.style.display, txDisplay: tx.style.display, w: Math.round(r.width), h: Math.round(r.height),
        label: document.querySelector('#slot-skill').parentElement.querySelector('.skill-label').textContent,
        after: getComputedStyle(b, '::after').content };
    })()""")
    check('② 맨손(무기 해제): 우하단 무기 스킬 슬롯이 빈칸 프레임 (아이콘·배지 숨김, 빈 테두리, 크기 유지, 라벨 유지)',
          s1['equipped'] is None and un['empty'] and un['imgDisplay'] == 'none' and un['imgW'] == 0 and un['badgeDisplay'] == 'none'
          and abs(un['w'] - slot_box_armed['w']) <= 1 and abs(un['h'] - slot_box_armed['h']) <= 1
          and un['label'] == '무기 스킬' and un['after'] != 'none', un)

    # 맨손에서 우클릭 / 슬롯 클릭 / 모바일 스킬 탭 → 스킬 미발동 · 쿨타임 없음 · 토스트 없음
    ev("__SLIME__.Engine.P.skillCd = 0; __SLIME__.Engine.P.skillAnim = 0; document.getElementById('toast-wrap').innerHTML = ''")
    ev("document.getElementById('game').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 2 }))")
    page.wait_for_timeout(80)
    rc = ev("({ cd: __SLIME__.Engine.P.skillCd, anim: __SLIME__.Engine.P.skillAnim, toast: document.getElementById('toast-wrap').innerText.trim(), fx: __SLIME__.Engine.rt.fx.length })")
    ev("document.getElementById('slot-skill').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))")
    page.wait_for_timeout(80)
    sc = ev("({ cd: __SLIME__.Engine.P.skillCd, anim: __SLIME__.Engine.P.skillAnim, toast: document.getElementById('toast-wrap').innerText.trim(), fx: __SLIME__.Engine.rt.fx.length, ov: document.querySelector('#slot-skill .cd-overlay').style.display })")
    ev("__SLIME__.Engine.P.skillCd = 0; document.getElementById('t-skill').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))")
    page.wait_for_timeout(80)
    tc = ev("({ cd: __SLIME__.Engine.P.skillCd, anim: __SLIME__.Engine.P.skillAnim, toast: document.getElementById('toast-wrap').innerText.trim() })")
    dir_ret = ev("__SLIME__.Engine.skill()")
    check('② 맨손 우클릭: 스킬 미발동(쿨타임 0 · 스킬 모션 0 · 이펙트 0 · 토스트 없음)',
          rc['cd'] == 0 and rc['anim'] == 0 and rc['fx'] == 0 and rc['toast'] == '', rc)
    check('② 맨손 무기 스킬 슬롯 클릭: 미발동·쿨타임 없음·쿨타임 오버레이 없음',
          sc['cd'] == 0 and sc['anim'] == 0 and sc['toast'] == '' and sc['ov'] == 'none', sc)
    check('② 맨손 모바일 스킬 버튼·Engine.skill(): 미발동·쿨타임 없음·안내 토스트 없음',
          tc['cd'] == 0 and tc['anim'] == 0 and tc['toast'] == '' and dir_ret is False, (tc, dir_ret))
    shot('stone_unarmed_slot')
    # 슬롯 부분 확대 컷
    el = page.locator('#skill-slots')
    el.screenshot(path=f'{SHOTS}/stone_unarmed_slot_zoom.png')

    # 재장착 → 아이콘·발동·시계형 쿨타임 복구
    uid = s0['weapons'][0]['uid']
    ev(f"__SLIME__.Engine.setEquip({uid})"); page.wait_for_timeout(180)
    back = ev("""(() => { const b = document.getElementById('slot-skill'); return { empty: b.classList.contains('empty'), img: getComputedStyle(b.querySelector('.skill-img')).display, badge: getComputedStyle(b.querySelector('.skill-badge')).display }; })()""")
    ev("__SLIME__.Engine.P.skillCd = 0")
    ev("document.getElementById('slot-skill').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))")
    page.wait_for_timeout(160)
    cd = json.loads(ev("""JSON.stringify((() => { const o = document.querySelector('#slot-skill .cd-overlay'), t = document.querySelector('#slot-skill .cd-text');
      return { cd: __SLIME__.Engine.P.skillCd, ov: o.style.display, bg: o.style.background, txt: t.textContent, td: t.style.display, cooling: document.getElementById('slot-skill').classList.contains('cooling') }; })())"""))
    check('② 무기 재장착: 무기 스킬 슬롯 아이콘·배지 복구', (not back['empty']) and back['img'] != 'none' and back['badge'] != 'none', back)
    check('② 재장착 후 무기 스킬 슬롯 클릭 → 스킬 발동 + 시계형 쿨타임(conic-gradient · 남은 초 · cooling)',
          cd['cd'] > 3.0 and cd['ov'] == 'block' and 'conic-gradient' in cd['bg'] and float(cd['txt']) > 3.0 and cd['td'] == 'flex' and cd['cooling'], cd)
    shot('stone_rearmed_skill_cd')
    ev("__SLIME__.Engine.P.skillCd = 0")

    # ============================================================
    # C. 인벤토리 강화석 별 표시 + 툴팁
    # ============================================================
    fresh(page)
    ev("__SLIME__.Engine.debug.grantStone('uncommon', 2); __SLIME__.Engine.debug.grantStone('rare', 3); __SLIME__.Engine.debug.grantStone('epic', 4); __SLIME__.Engine.debug.grantStone('legend', 5)")
    ev("__SLIME__.UI.openInventory()"); page.wait_for_timeout(250)
    inv = json.loads(ev("""JSON.stringify((() => {
      const out = [];
      document.querySelectorAll('.inv-slot.stone').forEach(s => {
        const r = s.getBoundingClientRect(), st = s.querySelector('.inv-stars'), nm = s.querySelector('.inv-name');
        const sr = st ? st.getBoundingClientRect() : null, nr = nm.getBoundingClientRect();
        out.push({ key: s.dataset.key, starsAttr: s.dataset.stars, stars: st ? st.textContent : '', starClipped: st ? (st.scrollWidth > st.clientWidth + 1 || st.scrollHeight > st.clientHeight + 1) : true,
          starInside: sr ? (sr.left >= r.left - 1 && sr.right <= r.right + 1 && sr.bottom <= r.bottom + 1) : false,
          nameClipped: nm.scrollHeight > nm.clientHeight + 1 || nm.scrollWidth > nm.clientWidth + 1, nameInside: nr.bottom <= r.bottom + 1 && nr.left >= r.left - 1 && nr.right <= r.right + 1,
          square: Math.abs(r.width - r.height) <= 1, w: Math.round(r.width), h: Math.round(r.height) });
      });
      return out;
    })())"""))
    byk = {x['key']: x for x in inv}
    check('③ 인벤토리 강화석 5종 슬롯: 일반 ★ / 정제 ★★ / 희귀 ★★★ / 영웅 ★★★★ / 전설 ★★★★★ 표시',
          len(inv) == 5 and byk['common']['stars'] == '★' and byk['uncommon']['stars'] == '★★' and byk['rare']['stars'] == '★★★'
          and byk['epic']['stars'] == '★★★★' and byk['legend']['stars'] == '★★★★★'
          and byk['common']['starsAttr'] == '1' and byk['legend']['starsAttr'] == '5',
          [(x['key'], x['stars'], x['starsAttr']) for x in inv])
    check('③ 인벤토리 슬롯: 별·이름 잘림/넘침 없음 · 정사각형 유지 (데스크톱)',
          all(x['square'] and (not x['starClipped']) and x['starInside'] and (not x['nameClipped']) and x['nameInside'] for x in inv),
          [(x['key'], x['starClipped'], x['starInside'], x['nameClipped'], x['nameInside'], x['w'], x['h']) for x in inv])
    shot('stone_inventory_stars')
    ev("""(() => { const s = document.querySelector('.inv-slot[data-key="epic"]'); s.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })); })()""")
    page.wait_for_timeout(180)
    tip = page.inner_text('#item-tip') if page.is_visible('#item-tip') else ''
    check('③ 강화석 툴팁: 이름·★★★★·사용 가능(별 4개 이하 무기)·보유·용도 표시',
          page.is_visible('#item-tip') and '영웅 강화석' in tip and '★★★★' in tip and '별 4개 이하 무기' in tip and '보유' in tip and '×4' in tip, tip.replace('\n', ' | ')[:140])
    shot('stone_inventory_tooltip')
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)

    # ============================================================
    # D. 대장장이 강화: 강화석 5종 선택 + m ≤ n 규칙 (일반 무기 + 정제 강화석)
    # ============================================================
    fresh(page)
    ev("__SLIME__.Engine.debug.warp('town', 246)"); page.wait_for_timeout(250)
    # 보유 강화석: 일반 3(메인1 보상) + 정제 3개만 지급 → 기본 선택은 '정제'(보유 중 가장 낮은 별 중 충분) ... 일반도 보유이므로 일반이 먼저.
    # 정제 강화석만 남기고 일반은 0으로 만들어 '일반 무기에 정제 강화석' 실제 강화를 검증한다.
    ev("""(() => { const st = __SLIME__.Engine.getState(); st.stones.common = 0; __SLIME__.Engine.debug.grantStone('uncommon', 3); __SLIME__.Engine.save(); })()""")
    ev("__SLIME__.UI.openNpc('blacksmith')"); page.wait_for_timeout(160)
    page.click('#modal-body [data-act="shop"]'); page.wait_for_timeout(200)
    enh = json.loads(ev("""JSON.stringify((() => {
      const rows = [...document.querySelectorAll('.enh-stone')].map(b => ({ key: b.dataset.stone, on: b.classList.contains('on'), off: b.classList.contains('off'), disabled: b.disabled,
        name: b.querySelector('.es-name').textContent, stars: b.querySelector('.es-stars').textContent, have: b.querySelector('.es-have').textContent,
        starsClipped: b.querySelector('.es-stars').scrollWidth > b.querySelector('.es-stars').clientWidth + 1,
        nameClipped: b.querySelector('.es-name').scrollWidth > b.querySelector('.es-name').clientWidth + 1 }));
      return { rows, btnDisabled: document.getElementById('btn-do-enhance').disabled, btnTxt: document.getElementById('btn-do-enhance').textContent.trim(),
        needTxt: document.getElementById('modal-body').innerText };
    })())"""))
    rows = enh['rows']
    check('③ 강화 UI: 강화석 5종 목록(별 표시) + 기본 선택 = 보유 중 사용 가능한 가장 낮은 별(정제 ★★) · 일반(×0)은 비활성',
          len(rows) == 5 and [r['stars'] for r in rows] == ['★', '★★', '★★★', '★★★★', '★★★★★']
          and rows[1]['on'] and (not rows[1]['disabled']) and rows[0]['disabled'] and rows[0]['off'] and '×0' in rows[0]['have']
          and [r['name'] for r in rows] == ['일반 강화석', '정제 강화석', '희귀 강화석', '영웅 강화석', '전설 강화석']
          and not any(r['starsClipped'] or r['nameClipped'] for r in rows),
          [(r['key'], r['stars'], r['have'], r['on'], r['disabled']) for r in rows])
    check('③ 강화 UI: 요약에 선택한 강화석(정제 강화석 ★★ 1개) · 성공/실패/파괴 확률 · 필요 강화석 표시',
          '필요 강화석' in enh['needTxt'] and '정제 강화석' in enh['needTxt'] and '★★' in enh['needTxt'] and '성공 확률' in enh['needTxt'] and '파괴 확률' in enh['needTxt'] and '정제 강화석 1개' in enh['btnTxt'],
          enh['needTxt'].replace('\n', ' ')[:170])
    shot('stone_enhance_select_uncommon')

    # 실제 강화: Math.random = 0 → 성공. 정제 강화석 1개 차감 · 공격력 5 → 5.5 (+10%)
    before = st()
    ev("Math.random = () => 0.0")
    page.click('#btn-do-enhance'); page.wait_for_timeout(250)
    after = st()
    w_after = [w for w in after['weapons'] if w['uid'] == before['weapons'][0]['uid']][0]
    check('③ 일반(★1) 막대기 + 정제(★2) 강화석 실제 강화 성공: +1 · 정제 3→2 차감 · 일반 0 유지 · 무기 ATK 5→5.5 · 최종 ATK 15→15.5',
          w_after['enh'] == 1 and after['stones']['uncommon'] == before['stones']['uncommon'] - 1 and after['stones']['common'] == 0
          and abs(after['stats']['weaponAtk'] - 5.5) < 1e-9 and abs(after['stats']['finalAtk'] - 15.5) < 1e-9,
          (w_after['enh'], before['stones'], after['stones'], after['stats']['weaponAtk'], after['stats']['finalAtk']))
    log_txt = page.inner_text('.m-log')
    check('③ 강화 성공 로그에 사용한 강화석 표시', '강화 성공' in log_txt and '정제 강화석' in log_txt and '1개 사용' in log_txt, log_txt)

    # 다음 단계(+2, 필요 2개)에서 일반 강화석을 지급해 직접 선택 → 일반 강화석으로 강화
    ev("__SLIME__.Engine.debug.grantStone('common', 10)")
    ev("__SLIME__.UI.openNpc('blacksmith')"); page.wait_for_timeout(120)
    page.click('#modal-body [data-act="shop"]'); page.wait_for_timeout(180)
    rows2 = json.loads(ev("""JSON.stringify([...document.querySelectorAll('.enh-stone')].map(b => ({key: b.dataset.stone, on: b.classList.contains('on'), disabled: b.disabled, have: b.querySelector('.es-have').textContent})))"""))
    r2 = {x['key']: x for x in rows2}
    d_def = ev("(() => { const st = __SLIME__.Engine.getState(); const w = st.weapons.find(x => x.uid === st.player.equippedUid); return __SLIME__.Engine.defaultEnhanceStone(w); })()")
    check('③ 일반 강화석 10개 지급 후(+2, 필요 2개): 일반·정제 모두 선택 가능 · 엔진 기본 선택 규칙은 보유 중 가장 낮은 별 일반(★) — 현재 선택(정제)은 유지',
          (not r2['common']['disabled']) and (not r2['uncommon']['disabled']) and r2['uncommon']['on'] and d_def == 'common', (rows2, d_def))
    page.click('#modal-body .enh-stone[data-stone="common"]'); page.wait_for_timeout(150)
    sel_on = ev("document.querySelector('#modal-body .enh-stone[data-stone=\"common\"]').classList.contains('on')")
    check('③ 강화석 목록에서 일반 강화석을 직접 선택 → 선택 표시 전환', sel_on is True, sel_on)
    ev("Math.random = () => 0.0")
    before = st()
    page.click('#btn-do-enhance'); page.wait_for_timeout(250)
    after = st()
    w2 = [w for w in after['weapons'] if w['uid'] == before['weapons'][0]['uid']][0]
    check('③ 직접 선택한 일반(★1) 강화석으로 +2 성공: 일반 10→8 (필요 2개) · 정제 2 유지 · 무기 ATK 6.0 (+30% = 6.5? → +2 = 5×1.3=6.5)',
          w2['enh'] == 2 and after['stones']['common'] == before['stones']['common'] - 2 and after['stones']['uncommon'] == before['stones']['uncommon']
          and abs(after['stats']['weaponAtk'] - 6.5) < 1e-9, (w2['enh'], before['stones'], after['stones'], after['stats']['weaponAtk']))
    ev("Math.random = window.__origRandom || Math.random")

    # 선택한 강화석이 부족해지면(다 쓴 뒤) 보유 중인 사용 가능한 강화석으로 자동 전환
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 0, uncommon: 3, rare: 0, epic: 0, legend: 0 }; __SLIME__.Engine.save(); __SLIME__.UI.openEnhance('enhance'); })()")
    page.wait_for_timeout(180)
    auto = json.loads(ev("""JSON.stringify((() => { const on = document.querySelector('.enh-stone.on'); return { key: on ? on.dataset.stone : null, btnDis: document.getElementById('btn-do-enhance').disabled }; })())"""))
    check('③ 선택 강화석을 다 쓴 뒤 다시 열면: 보유 중인 사용 가능한 가장 낮은 별(정제) 자동 선택 · 강화 버튼 활성',
          auto['key'] == 'uncommon' and auto['btnDis'] is False, auto)

    # m > n 검증: ★2 무기(UNCOMMON)에 ★1 일반 강화석 → 비활성(별 부족) + 엔진 거부
    if page.is_visible('#modal'): ev("__SLIME__.UI.closeModal()")
    mm = json.loads(ev("""JSON.stringify((() => {
      const CFG = __SLIME__.CFG;
      CFG.WEAPONS.TEST_GREAT = { id: 'TEST_GREAT', name: '시험용 대검', grade: 'UNCOMMON', stars: 2, atk: 12, price: 0, stone: 'uncommon', coeff: 2,
        stats: { attackSpeed: 0, critRate: 0, burnRate: 0, armorPen: 0 }, skill: 'STICK_SKILL', desc: '검증용' };
      const w = __SLIME__.Engine.debug.giveWeapon('TEST_GREAT');
      __SLIME__.Engine.setEquip(w.uid);
      __SLIME__.Engine.debug.grantStone('common', 10); __SLIME__.Engine.debug.grantStone('uncommon', 5);
      return { uid: w.uid, stars: CFG.weaponStars(CFG.WEAPONS.TEST_GREAT) };
    })())"""))
    m_uid, m_stars = mm['uid'], mm['stars']
    ev("__SLIME__.UI.openNpc('blacksmith')"); page.wait_for_timeout(120)
    page.click('#modal-body [data-act="shop"]'); page.wait_for_timeout(180)
    page.click(f'#modal-body [data-sel="{m_uid}"]'); page.wait_for_timeout(180)
    mrows = json.loads(ev("""JSON.stringify([...document.querySelectorAll('.enh-stone')].map(b => ({key: b.dataset.stone, on: b.classList.contains('on'), disabled: b.disabled, have: b.querySelector('.es-have').textContent})))"""))
    mr = {x['key']: x for x in mrows}
    s_before = st()['stones']
    res_star = json.loads(ev(f"JSON.stringify(__SLIME__.Engine.enhanceWeapon({m_uid}, 'common'))"))
    s_after_star = st()['stones']
    check('③ ★2 무기(UNCOMMON, m=2): ★1 일반 강화석은 비활성 + "별 부족" 표시 · ★2 정제 이상만 선택 가능',
          m_stars == 2 and mr['common']['disabled'] and mr['common']['have'] == '별 부족' and (not mr['uncommon']['disabled']) and mr['uncommon']['on'],
          (mr['common'], mr['uncommon']))
    check('③ ★2 무기에 ★1 강화석 엔진 직접 호출 → 거부(star) · 강화석 차감 0 · 단계 유지',
          res_star.get('ok') is False and res_star.get('reason') == 'star' and s_after_star == s_before, (res_star, s_before, s_after_star))
    # ★2 무기 + 정제(★2) 강화 → 성공 (m = n 허용)
    ev("Math.random = () => 0.0")
    before = st()
    page.click('#btn-do-enhance'); page.wait_for_timeout(250)
    after = st()
    wm = [w for w in after['weapons'] if w['uid'] == m_uid][0]
    check('③ ★2 무기(m=2) + ★2 정제 강화석(n=2, m=n) 강화 성공: +1 · 정제 5→3 (계수 2 → 필요 2개) · 공격력 12→13.2',
          wm['enh'] == 1 and after['stones']['uncommon'] == before['stones']['uncommon'] - 2 and after['stones']['common'] == before['stones']['common']
          and abs(after['stats']['weaponAtk'] - 13.2) < 1e-9, (wm['enh'], before['stones'], after['stones'], after['stats']['weaponAtk']))
    shot('stone_enhance_m_gt_n_blocked')
    ev("Math.random = window.__origRandom || Math.random")
    if page.is_visible('#modal'): ev("__SLIME__.UI.closeModal()")

    # 대표 스크린샷: 5종 강화석 모두 보유 + 일반 ★1 무기(막대기) 기본 선택 상태
    fresh(page)
    ev("__SLIME__.Engine.debug.warp('town', 246)"); page.wait_for_timeout(200)
    ev("""(() => { const st = __SLIME__.Engine.getState(); st.stones = { common: 6, uncommon: 5, rare: 3, epic: 2, legend: 1 }; __SLIME__.Engine.save(); })()""")
    ev("__SLIME__.UI.openNpc('blacksmith')"); page.wait_for_timeout(120)
    page.click('#modal-body [data-act="shop"]'); page.wait_for_timeout(220)
    shot('stone_enhance_select')
    page.locator('.modal-box').screenshot(path=f'{SHOTS}/stone_enhance_select_modal.png')

    # ============================================================
    # E. 강화석 합성·분해
    # ============================================================
    page.click('.m-tab[data-tab="stone"]'); page.wait_for_timeout(200)
    comb = json.loads(ev("""JSON.stringify((() => {
      const rows = [...document.querySelectorAll('.stone-row')].map(r => ({ key: r.dataset.stoneRow, name: r.querySelector('.stone-row-name').textContent.replace(/\\s+/g, ' ').trim(),
        have: r.querySelector('.stone-row-have').textContent, synth: r.querySelector('[data-synth]') ? { dis: r.querySelector('[data-synth]').disabled, txt: r.querySelector('[data-synth]').textContent.trim() } : null,
        decomp: r.querySelector('[data-decomp]') ? { dis: r.querySelector('[data-decomp]').disabled, txt: r.querySelector('[data-decomp]').textContent.trim() } : null,
        w: Math.round(r.getBoundingClientRect().width), sw: r.scrollWidth }));
      const body = document.getElementById('modal-body');
      return { rows, overflowX: body.scrollWidth > body.clientWidth + 1, txt: body.innerText };
    })())"""))
    cr = {x['key']: x for x in comb['rows']}
    check('④ 강화석 합성·분해 탭: 5종 행 + 별 표시 · 일반은 합성만 / 전설은 분해만 / 중간 3종은 둘 다',
          len(comb['rows']) == 5 and cr['common']['synth'] and cr['common']['decomp'] is None and cr['legend']['synth'] is None and cr['legend']['decomp']
          and all(cr[k]['synth'] and cr[k]['decomp'] for k in ['uncommon', 'rare', 'epic'])
          and '★' in cr['common']['name'] and '★★★★★' in cr['legend']['name'] and not comb['overflowX'],
          [(x['key'], x['synth'], x['decomp']) for x in comb['rows']])
    check('④ 버튼 문구: 합성 5개→1개 · 분해 1개→2개 (설명 문구 없이 간결)',
          cr['common']['synth']['txt'].replace(' ', '') == '합성5개→1개' and cr['uncommon']['decomp']['txt'].replace(' ', '') == '분해1개→2개'
          and '에너지' not in comb['txt'] and '확률' not in comb['txt'],
          (cr['common']['synth']['txt'], cr['uncommon']['decomp']['txt']))
    check('④ 초기 상태(일반 6 · 정제 5 · 희귀 3 · 영웅 2 · 전설 1): 보유 부족 버튼 비활성 (희귀 3<5 합성 불가 · 영웅 2<5 불가)',
          (not cr['common']['synth']['dis']) and (not cr['uncommon']['synth']['dis']) and cr['rare']['synth']['dis'] and cr['epic']['synth']['dis']
          and (not cr['uncommon']['decomp']['dis']) and (not cr['legend']['decomp']['dis']),
          [(x['key'], x['synth'] and x['synth']['dis'], x['decomp'] and x['decomp']['dis']) for x in comb['rows']])
    shot('stone_combine_ui')
    page.locator('.modal-box').screenshot(path=f'{SHOTS}/stone_combine_modal.png')

    # 합성: 일반 5 → 정제 1
    b0 = st()
    page.click('#modal-body [data-synth="common"]'); page.wait_for_timeout(250)
    b1 = st()
    check('④ 합성: 일반 강화석 5개 → 정제 강화석 1개 (일반 6→1 · 정제 5→6)',
          b1['stones']['common'] == b0['stones']['common'] - 5 and b1['stones']['uncommon'] == b0['stones']['uncommon'] + 1,
          (b0['stones'], b1['stones']))
    toast_txt = ev("document.getElementById('toast-wrap').innerText")
    check('④ 합성 성공 토스트 표시', '일반 강화석 5개' in toast_txt and '정제 강화석 1개' in toast_txt, toast_txt.replace('\n', ' | '))
    # 합성 후 일반 1개 → 합성 버튼 다시 비활성
    dis_after = ev("document.querySelector('#modal-body [data-synth=\"common\"]').disabled")
    check('④ 합성 후 일반 1개 남음 → 합성 버튼 비활성', dis_after is True, dis_after)
    # 보유 4개 이하 비활성 (엔진 거부)
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones.common = 4; __SLIME__.Engine.save(); __SLIME__.UI.openEnhance('stone'); })()")
    page.wait_for_timeout(150)
    dis4 = ev("document.querySelector('#modal-body [data-synth=\"common\"]').disabled")
    r4 = json.loads(ev("JSON.stringify(__SLIME__.Engine.synthesizeStone('common'))"))
    check('④ 일반 4개: 합성 버튼 비활성 · 엔진 합성 거부(stones) · 변화 없음',
          dis4 is True and r4.get('ok') is False and r4.get('reason') == 'stones' and st()['stones']['common'] == 4, (dis4, r4))
    # 경계: 전설 합성·일반 분해는 불가
    rb = json.loads(ev("JSON.stringify({ up: __SLIME__.Engine.synthesizeStone('legend'), down: __SLIME__.Engine.decomposeStone('common') })"))
    check('④ 경계: 전설(최상) 합성 불가 · 일반(최하) 분해 불가', rb['up'].get('ok') is False and rb['down'].get('ok') is False, rb)

    # 분해: 정제 1 → 일반 2 (절대 5개 아님)
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 0, uncommon: 1, rare: 0, epic: 0, legend: 0 }; __SLIME__.Engine.save(); __SLIME__.UI.openEnhance('stone'); })()")
    page.wait_for_timeout(160)
    page.click('#modal-body [data-decomp="uncommon"]'); page.wait_for_timeout(250)
    d1 = st()
    check('④ 분해: 정제 강화석 1개 → 일반 강화석 2개 (5개 아님!)',
          d1['stones']['uncommon'] == 0 and d1['stones']['common'] == 2, d1['stones'])
    toast2 = ev("document.getElementById('toast-wrap').innerText")
    check('④ 분해 성공 토스트 표시 (1개 → 2개)', '정제 강화석 1개' in toast2 and '일반 강화석 2개' in toast2, toast2.replace('\n', ' | '))
    dis_d = ev("document.querySelector('#modal-body [data-decomp=\"uncommon\"]').disabled")
    rd = json.loads(ev("JSON.stringify(__SLIME__.Engine.decomposeStone('uncommon'))"))
    check('④ 정제 0개: 분해 버튼 비활성 · 엔진 분해 거부(stones) · 일반 2개 유지',
          dis_d is True and rd.get('ok') is False and rd.get('reason') == 'stones' and st()['stones']['common'] == 2, (dis_d, rd))
    # 왕복 무한 이득 없음: 일반 5 → 합성 → 정제 1 → 분해 → 일반 2 (순손실 3)
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 5, uncommon: 0, rare: 0, epic: 0, legend: 0 }; __SLIME__.Engine.save(); })()")
    rt = json.loads(ev("JSON.stringify((() => { const E = __SLIME__.Engine; const a = E.synthesizeStone('common'); const b = E.decomposeStone('uncommon'); const s = E.getState().stones; return { a, b, stones: s }; })())"))
    check('④ 왕복 검증: 일반 5 → 합성(정제 1) → 분해(일반 2) = 일반 2개 (이득 없음 · 5개 반환 금지)',
          rt['stones']['common'] == 2 and rt['stones']['uncommon'] == 0, rt['stones'])
    # 다른 단계도 동일 규칙: 영웅 5 → 전설 1 / 전설 1 → 영웅 2
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 0, uncommon: 0, rare: 0, epic: 5, legend: 0 }; __SLIME__.Engine.save(); })()")
    rt2 = json.loads(ev("JSON.stringify((() => { const E = __SLIME__.Engine; const a = E.synthesizeStone('epic'); const mid = Object.assign({}, E.getState().stones); const b = E.decomposeStone('legend'); return { a, mid, b, stones: E.getState().stones }; })())"))
    check('④ 영웅 5 → 전설 1 합성 · 전설 1 → 영웅 2 분해 (모든 단계 동일 규칙)',
          rt2['mid'] == {'common': 0, 'uncommon': 0, 'rare': 0, 'epic': 0, 'legend': 1} and rt2['stones']['epic'] == 2 and rt2['stones']['legend'] == 0, rt2)
    if page.is_visible('#modal'): ev("__SLIME__.UI.closeModal()")

    check('데스크톱 콘솔 에러 0건', len(errors) == 0, errors[:5])
    check('데스크톱 실패 네트워크 요청 0건', len(fails) == 0, fails[:5])
    ctx.close()

    # ============================================================
    # F. 모바일 390×844 — 빈 슬롯 · 인벤토리 별 · 강화 강화석 목록 · 합성/분해
    # ============================================================
    merrs, mfails = [], []
    mctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    mp = make_page(mctx, merrs, mfails)
    mev = lambda js: mp.evaluate(js)
    mst = lambda: json.loads(mev("JSON.stringify(__SLIME__.Engine.debug.state())"))
    mp.goto(URL, wait_until='load'); mp.wait_for_timeout(700)
    fresh(mp, mev)

    # 모바일 맨손 빈 슬롯
    armed_box = mev("(() => { const r = document.getElementById('slot-skill').getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom) }; })()")
    mev("__SLIME__.Engine.setEquip(null)"); mp.wait_for_timeout(200)
    m_un = json.loads(mev("""JSON.stringify((() => { const b = document.getElementById('slot-skill'), r = b.getBoundingClientRect(); const img = b.querySelector('.skill-img');
      return { empty: b.classList.contains('empty'), imgDisplay: getComputedStyle(img).display, w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right), bottom: Math.round(r.bottom), vw: innerWidth, vh: innerHeight }; })())"""))
    mp.screenshot(path=f'{SHOTS}/mobile_stone_unarmed_slot.png')
    check('⑤ 모바일: 맨손 무기 스킬 슬롯 빈칸 (아이콘 숨김 · 크기 유지 · 화면 안)',
          m_un['empty'] and m_un['imgDisplay'] == 'none' and abs(m_un['w'] - armed_box['w']) <= 1 and m_un['right'] <= 390 and m_un['bottom'] <= 844, m_un)
    mev("(() => { const uid = __SLIME__.Engine.getState().weapons[0].uid; __SLIME__.Engine.setEquip(uid); })()"); mp.wait_for_timeout(180)

    # 모바일 인벤토리 별 표시
    mev("""(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 6, uncommon: 5, rare: 3, epic: 2, legend: 1 }; __SLIME__.Engine.save(); __SLIME__.UI.openInventory(); })()""")
    mp.wait_for_timeout(250)
    m_inv = json.loads(mev("""JSON.stringify((() => {
      const out = [];
      document.querySelectorAll('.inv-slot.stone').forEach(s => {
        const r = s.getBoundingClientRect(), st = s.querySelector('.inv-stars'), nm = s.querySelector('.inv-name');
        const sr = st.getBoundingClientRect(), nr = nm.getBoundingClientRect();
        out.push({ key: s.dataset.key, stars: st.textContent, starClipped: st.scrollWidth > st.clientWidth + 1, starInside: sr.left >= r.left - 1 && sr.right <= r.right + 1 && sr.bottom <= r.bottom + 1,
          nameClipped: nm.scrollHeight > nm.clientHeight + 1 || nm.scrollWidth > nm.clientWidth + 1, nameInside: nr.bottom <= r.bottom + 1 && nr.left >= r.left - 1 && nr.right <= r.right + 1,
          inView: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight });
      });
      const mb = document.getElementById('modal-body');
      return { out, overflowX: mb.scrollWidth > mb.clientWidth + 1 };
    })())"""))
    mp.screenshot(path=f'{SHOTS}/mobile_stone_inventory.png')
    check('⑤ 모바일 인벤토리 강화석 5종 별 표시: 잘림·넘침 없음 · 슬롯 안 · 화면 안',
          len(m_inv['out']) == 5 and [x['stars'] for x in m_inv['out']] == ['★', '★★', '★★★', '★★★★', '★★★★★']
          and all((not x['starClipped']) and x['starInside'] and (not x['nameClipped']) and x['nameInside'] and x['inView'] for x in m_inv['out']) and not m_inv['overflowX'],
          [(x['key'], x['stars'], x['starClipped'], x['starInside'], x['nameClipped'], x['inView']) for x in m_inv['out']])
    mev("__SLIME__.UI.closeModal()"); mp.wait_for_timeout(120)

    # 모바일 강화 UI (5종 목록)
    mev("__SLIME__.Engine.debug.warp('town', 246)"); mp.wait_for_timeout(200)
    mev("__SLIME__.UI.openNpc('blacksmith')"); mp.wait_for_timeout(160)
    mp.click('#modal-body [data-act="shop"]'); mp.wait_for_timeout(250)
    m_enh = json.loads(mev("""JSON.stringify((() => {
      const mb = document.getElementById('modal-body'), box = document.querySelector('.modal-box').getBoundingClientRect();
      const rows = [...document.querySelectorAll('.enh-stone')].map(b => { const r = b.getBoundingClientRect(); const nm = b.querySelector('.es-name'), st = b.querySelector('.es-stars'), hv = b.querySelector('.es-have');
        return { key: b.dataset.stone, stars: st.textContent, inView: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= box.bottom + 1 && r.right <= box.right + 1,
          nameClipped: nm.scrollWidth > nm.clientWidth + 1, starClipped: st.scrollWidth > st.clientWidth + 1, haveClipped: hv.scrollWidth > hv.clientWidth + 1,
          sameLine: Math.abs(st.getBoundingClientRect().top - nm.getBoundingClientRect().top) < 12, w: Math.round(r.width) }; });
      const btn = document.getElementById('btn-do-enhance').getBoundingClientRect();
      return { rows, overflowX: mb.scrollWidth > mb.clientWidth + 1, box: { w: Math.round(box.width), right: Math.round(box.right), bottom: Math.round(box.bottom) },
        top: Math.round(box.top), btnInView: btn.right <= innerWidth && btn.left >= 0 && btn.bottom <= box.bottom + 1 };
    })())"""))
    mp.screenshot(path=f'{SHOTS}/mobile_stone_enhance.png')
    check('⑤ 모바일 강화 UI: 강화석 5종 별·이름·보유 한 줄 유지 · 잘림/가로 넘침 0 · 버튼 화면 안',
          len(m_enh['rows']) == 5 and [x['stars'] for x in m_enh['rows']] == ['★', '★★', '★★★', '★★★★', '★★★★★']
          and all((not x['nameClipped']) and (not x['starClipped']) and (not x['haveClipped']) and x['sameLine'] and x['inView'] for x in m_enh['rows'])
          and not m_enh['overflowX'] and m_enh['btnInView'],
          (m_enh['rows'], m_enh['overflowX'], m_enh['btnInView']))

    # 모바일 합성·분해 탭
    mp.click('.m-tab[data-tab="stone"]'); mp.wait_for_timeout(250)
    m_comb = json.loads(mev("""JSON.stringify((() => {
      const mb = document.getElementById('modal-body'), box = document.querySelector('.modal-box').getBoundingClientRect();
      const rows = [...document.querySelectorAll('.stone-row')].map(r => { const rr = r.getBoundingClientRect(); const nm = r.querySelector('.stone-row-name');
        const btns = [...r.querySelectorAll('.stone-row-acts .pix-btn')].map(b => { const br = b.getBoundingClientRect(); return { txt: b.textContent.trim(), clipped: b.scrollWidth > b.clientWidth + 1, inView: br.left >= 0 && br.right <= innerWidth && br.right <= rr.right + 1 && br.bottom <= rr.bottom + 2, right: Math.round(br.right) }; });
        return { key: r.dataset.stoneRow, rowIn: rr.left >= 0 && rr.right <= innerWidth && rr.right <= box.right + 1, nameClipped: nm.scrollWidth > nm.clientWidth + 1, btns, h: Math.round(rr.height) }; });
      return { rows, overflowX: mb.scrollWidth > mb.clientWidth + 1, boxRight: Math.round(box.right) };
    })())"""))
    mp.screenshot(path=f'{SHOTS}/mobile_stone_combine.png')
    check('⑤ 모바일 합성·분해: 5행 + 합성/분해 버튼(5개→1개 / 1개→2개) 화면 안 · 글자 잘림/겹침 0',
          len(m_comb['rows']) == 5 and not m_comb['overflowX']
          and all(r['rowIn'] and (not r['nameClipped']) and all((not b['clipped']) and b['inView'] for b in r['btns']) for r in m_comb['rows'])
          and any(b['txt'].replace(' ', '') == '합성5개→1개' for b in m_comb['rows'][0]['btns'])
          and any(b['txt'].replace(' ', '') == '분해1개→2개' for b in m_comb['rows'][1]['btns']),
          [(r['key'], r['rowIn'], r['nameClipped'], [(b['txt'], b['clipped'], b['inView']) for b in r['btns']]) for r in m_comb['rows']])
    # 모바일에서 실제 합성 탭 동작 확인
    mev("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 5, uncommon: 0, rare: 0, epic: 0, legend: 0 }; __SLIME__.Engine.save(); __SLIME__.UI.openEnhance('stone'); })()")
    mp.wait_for_timeout(180)
    mp.click('#modal-body [data-synth="common"]'); mp.wait_for_timeout(200)
    ms = mst()['stones']
    check('⑤ 모바일 합성 버튼 탭: 일반 5 → 정제 1', ms['common'] == 0 and ms['uncommon'] == 1, ms)

    check('⑤ 모바일 콘솔 에러 0 · 실패 요청 0', len(merrs) == 0 and len(mfails) == 0, (merrs[:3], mfails[:3]))
    mctx.close()
    b.close()

passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== STONE/UNARMED SUITE {passed}/{total} PASS ====')
for r in results:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': results, 'time': time.strftime('%Y-%m-%d %H:%M:%S')},
          open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_stone_unarmed.json'), 'w'), ensure_ascii=False, indent=1)
