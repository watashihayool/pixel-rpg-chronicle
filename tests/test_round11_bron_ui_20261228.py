#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""슬라임 연대기 — 2026-12-28 브론의 대장간 UI 세부 수정(라운드 11) 검증

유저 와이어프레임(꼬룸 문서 12월 > 28일 탭) 1:1 대조 항목:
A. 시작/닫기 대사 정확한 문구 · 최상위/하위 닫기 스택(이전 창으로)
B. [강화] 탭 최상위: 검(무기 강화) / 흉갑(방어구 강화) 정사각형 픽셀 아이콘 · 닫기 배치
C. 무기 강화 1단계(무기 선택·정렬 3종·장착 최상단) → 2단계(제목 「(무기 +n) 강화」 · 확률 3칸 · 현재 효과/강화 효과 · 강화 재료 · 부족 시 비활성 · 방지권 유지)
D. [강화석] 탭: 교환 / 분해 합성 전용 정사각형 픽셀 아이콘
E. 교환: 스테이지 1 단일 아코디언 ▼↔▲ · 「└ 빛나는 … [교환]」 · 「교환 시 … ~개로 교환」 · 기존 비율 유지
F. 분해 합성: 4칸(강화석·개수·분해/합성 ▶ 결과) · 빨간 「모든 칸을 채워주세요」 · 강화석/개수/분해·합성/결과 선택 창 · 4칸 완성 시 분해하기·합성하기 · 결과 창 → 초기화 복귀
스크린샷: /workspace/work/slime-rpg-shots/r11_*.png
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
        if page.is_visible('#confirm-new-yes'): page.click('#confirm-new-yes'); page.wait_for_timeout(380)
        if page.is_visible('#modal'): ev("__SLIME__.UI.closeModal()")
        ev("__SLIME__.UI.endDialogue()")
        page.wait_for_timeout(140)

    def dlg(): return json.loads(ev("JSON.stringify((() => { const d = __SLIME__.UI.getDialogue(); return d ? { lines: d.lines.map(l => l.text), speaker: d.speaker, idx: d.idx } : null; })())"))

    def finish_dialogue():
        for _ in range(20):
            d = dlg()
            if not d: break
            ev("__SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(35)

    def close_btn(): return page.locator('#shop-close-btn')

    page.goto(URL, wait_until='load'); page.wait_for_timeout(700)

    # ============================================================
    # A. 소스 · 문구 · 버전
    # ============================================================
    srcs = json.loads(ev("""(async () => { const out = {}; for (const f of ['index.html','js/ui.js','js/world.js','css/style.css']) { out[f] = await (await fetch(f)).text(); } return JSON.stringify(out); })()"""))
    wjs = srcs['js/world.js']
    check('A1. 브론 시작 대사 정확히 「나는 초록샘 마을의 최고 대장간 브론일세!」 · 인사 대사 「다음에 또 오라고! 크하하!」',
          "greet: ['나는 초록샘 마을의 최고 대장간 브론일세!']" in wjs and "bye: '다음에 또 오라고! 크하하!'" in wjs and '최고의 대장장이' not in wjs, [l for l in wjs.splitlines() if '브론일세' in l][:2])
    check('A2. index.html 캐시 버전 ?v=20261228l 10개 (k 이전 버전 0개)', srcs['index.html'].count('?v=20261228l') == 10 and '?v=20261228k' not in srcs['index.html'], srcs['index.html'].count('?v=20261228l'))

    fresh()
    ev("__SLIME__.Engine.debug.warp('town', 246)"); page.wait_for_timeout(180)
    ev("__SLIME__.UI.openNpc('blacksmith')"); page.wait_for_timeout(80)
    d0 = dlg()
    check('A3. 브론 클릭 → 대화 먼저: 「나는 초록샘 마을의 최고 대장간 브론일세!」 (클릭/진행으로 다음 → 대장간)',
          d0 is not None and d0['speaker'] == '브론' and d0['lines'][0] == '나는 초록샘 마을의 최고 대장간 브론일세!' and not ev("__SLIME__.UI.isModalOpen()"), d0)
    finish_dialogue(); page.wait_for_timeout(260)
    check('A4. 대화 완료 → 「브론의 대장간」 최상위 창 열림', page.is_visible('#modal') and page.inner_text('#modal-title') == '브론의 대장간', page.inner_text('#modal-title'))

    # ============================================================
    # B. [강화] 탭 최상위 — 검/흉갑 정사각형 픽셀 아이콘 버튼 + 닫기 배치
    # ============================================================
    root0 = json.loads(ev("""JSON.stringify((() => {
      const tabs = [...document.querySelectorAll('#modal-body .m-tab')].map(t => ({ t: t.dataset.tab, txt: t.innerText, on: t.classList.contains('on') }));
      const types = [...document.querySelectorAll('.forge-type')].map(t => { const ic = t.querySelector('.ui-ico'); const r = ic ? ic.getBoundingClientRect() : null; return { t: t.dataset.forgeType, txt: t.innerText.replace(/\\n/g, ' ').trim(), ico: !!ic, w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0, src: ic ? ic.getAttribute('src').slice(0, 22) : '' }; });
      const box = document.querySelector('.modal-box').getBoundingClientRect(); const cb = document.getElementById('shop-close-btn').getBoundingClientRect();
      return { tabs, types, picks: document.querySelectorAll('[data-pick]').length, enh2: !!document.querySelector('.enh2'), exit: document.getElementById('shop-close-btn').innerText, cbRight: cb.right, cbBottom: cb.bottom, boxRight: box.right, boxBottom: box.bottom, boxMid: box.left + box.width / 2, txt: document.getElementById('modal-body').innerText };
    })())"""))
    check('B1. [강화] 탭(기본) 최상위: 탭 [강화][강화석] · 검 아이콘「무기 강화」/ 흉갑 아이콘「방어구 강화」 정사각형 픽셀 아이콘 2개 (무기 목록은 아직 없음)',
          [x['txt'] for x in root0['tabs']] == ['강화', '강화석'] and root0['tabs'][0]['on'] and len(root0['types']) == 2
          and root0['types'][0]['t'] == 'weapon' and root0['types'][0]['txt'] == '무기 강화' and root0['types'][1]['t'] == 'armor' and root0['types'][1]['txt'] == '방어구 강화'
          and all(t['ico'] and t['w'] == t['h'] and t['w'] >= 30 for t in root0['types']) and root0['picks'] == 0 and not root0['enh2'] and '무기를 선택해주세요' not in root0['txt'],
          [(t['txt'], t['w'], t['h']) for t in root0['types']])
    check('B2. 최상위 창 하단/우측 닫기 버튼 배치 (모달 오른쪽 아래 모서리 안)', root0['exit'] == '닫기' and root0['cbRight'] <= root0['boxRight'] and root0['cbBottom'] <= root0['boxBottom'] and root0['cbRight'] > root0['boxMid'], (root0['cbRight'], root0['boxRight'], root0['cbBottom'], root0['boxBottom']))
    shot('r11_bron_enhance_tab')
    page.click('[data-forge-type="armor"]'); page.wait_for_timeout(140)
    arm = json.loads(ev("JSON.stringify({ txt: document.getElementById('modal-body').innerText, picks: document.querySelectorAll('[data-pick]').length, root: !!document.getElementById('forge-type-weapon') })"))
    check('B3. 방어구 강화 클릭 → 「방어구 강화는 준비 중입니다.」 만 표시 (창작 없음 · 최상위 유지)', '방어구 강화는 준비 중입니다' in arm['txt'] and arm['picks'] == 0 and arm['root'], arm['txt'].replace('\n', ' ')[:60])

    # ============================================================
    # C. 무기 강화 1단계 — 선택/정렬 → 2단계 — 효과 비교/강화 재료
    # ============================================================
    fresh()
    ev("""(() => { const E = __SLIME__.Engine; const s = E.getState();
      const a = E.debug.giveStick(); a.enh = 2;
      const c = E.debug.giveStick(); c.enh = 1;
      E.setEquip(s.weapons[0].uid);
      s.stones.common = 13; E.save();
    })()""")
    uids = json.loads(ev("JSON.stringify(__SLIME__.Engine.getState().weapons.map(w => ({ uid: w.uid, enh: w.enh })))"))
    eq_uid = ev("__SLIME__.Engine.getState().player.equippedUid")
    uid2 = [x['uid'] for x in uids if x['enh'] == 2][0]
    ev("__SLIME__.UI.openEnhance('enhance')"); page.wait_for_timeout(140)
    page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(150)
    sel = json.loads(ev("""JSON.stringify((() => {
      return {
        head: document.querySelector('.m-h') ? document.querySelector('.m-h').innerText : '',
        picks: [...document.querySelectorAll('[data-pick]')].map(b => ({ uid: +b.dataset.pick, name: b.querySelector('.enh-pick-name').innerText.replace(/\\n/g, ' '), eq: !!b.querySelector('.enh-eq'), on: b.classList.contains('on') })),
        sorts: [...document.querySelectorAll('.fs-btn')].map(b => b.innerText),
        goDis: document.getElementById('btn-pick-go').disabled, closeTxt: document.getElementById('shop-close-btn').innerText
      };
    })())"""))
    check('C1. 무기 강화 1단계: 「무기를 선택해주세요」 · 정렬 3종(레어도 순/강화도 순/최신 획득 순) · 장착 무기 최상단 · 선택 전 [강화하기] 비활성',
          sel['head'] == '무기를 선택해주세요' and sel['sorts'] == ['레어도 순', '강화도 순', '최신 획득 순'] and len(sel['picks']) == 3
          and sel['picks'][0]['eq'] and sel['picks'][0]['uid'] == eq_uid and all(not p['on'] for p in sel['picks']) and sel['goDis'] is True and sel['closeTxt'] == '닫기', sel)
    shot('r11_bron_enhance_select')
    page.click('.fs-btn[data-sort="enhance"]'); page.wait_for_timeout(140)
    order = json.loads(ev("JSON.stringify([...document.querySelectorAll('[data-pick]')].map(b => +b.dataset.pick))"))
    enh_map = {x['uid']: x['enh'] for x in uids}
    check('C2. 강화도 순 정렬: 장착 무기 최상단 고정 · 나머지는 강화 단계 내림차순', order[0] == eq_uid and [enh_map[u] for u in order[1:]] == sorted([enh_map[u] for u in order[1:]], reverse=True), [enh_map[u] for u in order])

    page.click(f'[data-pick="{eq_uid}"]'); page.wait_for_timeout(130)
    sel_on = json.loads(ev(f"JSON.stringify({{ on: document.querySelector('[data-pick=\"{eq_uid}\"]').classList.contains('on'), goDis: document.getElementById('btn-pick-go').disabled }})"))
    check('C3. 무기 선택 → 선택 표시 + [강화하기] 활성', sel_on == {'on': True, 'goDis': False}, sel_on)
    page.click('#btn-pick-go'); page.wait_for_timeout(200)
    s2_zero = json.loads(ev("JSON.stringify({ title: document.querySelector('.enh2-target').innerText, img: !!document.querySelector('.enh2-weapon') })"))
    check('C4. 2단계(+0 무기): 제목 「막대기 강화」 (이미 강화했으면 +n 표기) · 무기 모습 표시', s2_zero['title'] == '막대기 강화' and s2_zero['img'], s2_zero)

    # +2 무기로 다시 들어가 현재 효과 / 강화 효과 / 강화 재료 확인
    page.click('#shop-close-btn'); page.wait_for_timeout(150)   # 닫기 → 1단계
    check('C5. 2단계 [닫기] → 바로 이전 창(1단계 무기 선택)으로 복귀', ev("!!document.getElementById('btn-pick-go') && !document.querySelector('.enh2')") is True)
    page.click(f'[data-pick="{uid2}"]'); page.wait_for_timeout(120); page.click('#btn-pick-go'); page.wait_for_timeout(200)
    s2 = json.loads(ev("""JSON.stringify((() => {
      const C = SL.CFG.Enhance;
      const cur = C.fixed2(C.weaponAtk(5, 2)), nxt = C.fixed2(C.weaponAtk(5, 3)), dif = C.fixed2(5 * (C.atkPct(3) - C.atkPct(2)) / 100);
      const ec = [...document.querySelectorAll('.enh2-ecell')].map(e => e.innerText.replace(/\\n/g, ' '));
      return { title: document.querySelector('.enh2-target').innerText, probs: [...document.querySelectorAll('.m-enhcell')].map(c => c.innerText.replace(/\\n/g, ' ')),
        ec, exp: { cur: 'ATK +' + cur, nxt: 'ATK +' + nxt + ' (+' + dif + ')' },
        matH: document.querySelector('.enh2-mat-h') ? document.querySelector('.enh2-mat-h').innerText : '',
        line: document.getElementById('enh2-stone').innerText.replace(/\\n/g, ' '),
        btn: document.getElementById('btn-do-enhance').innerText, dis: document.getElementById('btn-do-enhance').disabled };
    })())"""))
    check('C6. 2단계(+2→+3): 제목 「막대기 +2 강화」 · 성공/실패/파괴 확률 3칸 · 좌우 「현재 효과 ATK +6.5」 / 「강화 효과 ATK +8 (+1.5)」',
          s2['title'] == '막대기 +2 강화' and len(s2['probs']) == 3 and '성공 확률' in s2['probs'][0] and '실패 확률' in s2['probs'][1] and '파괴 확률' in s2['probs'][2]
          and s2['ec'][0] == '현재 효과 ' + s2['exp']['cur'] and s2['ec'][1] == '강화 효과 ' + s2['exp']['nxt'], (s2['title'], s2['ec'], s2['exp']))
    check('C7. 강화 재료: 「강화 재료」 제목 · 「일반 강화석 ★」 보유 / 필요 표기 (보유 13개 / 필요 3개) · [강화하기] 활성',
          s2['matH'] == '강화 재료' and '일반 강화석 ★' in s2['line'] and '보유 13개 / 필요 3개' in s2['line'] and s2['btn'] == '강화하기' and s2['dis'] is False, (s2['matH'], s2['line']))
    shot('r11_bron_step2_effect')

    # 강화석 부족 → 버튼 비활성(회색)
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones.common = 2; __SLIME__.Engine.save(); })()")
    page.click('#enh2-back'); page.wait_for_timeout(120); page.click('#btn-pick-go'); page.wait_for_timeout(160)
    lack = json.loads(ev("""JSON.stringify((() => { const b = document.getElementById('btn-do-enhance'); const cs = getComputedStyle(b);
      return { dis: b.disabled, op: cs.opacity, filter: cs.filter, lineCls: document.getElementById('enh2-stone').className, line: document.getElementById('enh2-stone').innerText.replace(/\\n/g, ' '), tag: [...document.querySelectorAll('.enh2-stone-btn')].filter(x => x.classList.contains('on'))[0].querySelector('.enh2-sb-tag').innerText }; })())"""))
    check('C8. 강화석 부족(보유 2 / 필요 3): [강화하기] 비활성 + 회색(opacity<1, grayscale) · 강화석 줄 lack · 선택 강화석 태그 「부족」',
          lack['dis'] is True and float(lack['op']) < 0.8 and 'grayscale' in lack['filter'] and 'lack' in lack['lineCls'] and '보유 2개 / 필요 3개' in lack['line'] and lack['tag'] == '부족', lack)

    # 기존 확정 규칙 유지: +6 방지권 체크박스 UI
    ev("(() => { const s = __SLIME__.Engine.getState(); s.weapons.find(w => w.uid === %d).enh = 6; s.stones.common = 100; s.items.protect_1 = 1; __SLIME__.Engine.save(); })()" % uid2)
    ev("__SLIME__.UI.openEnhance('enhance')"); page.wait_for_timeout(140)
    page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(140)
    page.click(f'[data-pick="{uid2}"]'); page.wait_for_timeout(120); page.click('#btn-pick-go'); page.wait_for_timeout(200)
    prot = json.loads(ev("""JSON.stringify((() => ({ box: !!document.getElementById('enh2-protect-box'), chk: !!document.getElementById('enh-protect'), txt: document.getElementById('enh2-protect').innerText.replace(/\\n/g, ' '), title: document.querySelector('.enh2-target').innerText, ec: [...document.querySelectorAll('.enh2-ecell')].map(e => e.innerText.replace(/\\n/g, ' ')) }))())"""))
    check('C9. 기존 확정 규칙 유지: +6→+7 방지권 체크박스 · 「보유 1장 · 필요 1장」 · 제목 「막대기 +6 강화」 · 현재/강화 효과 표시',
          prot['box'] and prot['chk'] and '보유 1장 · 필요 1장' in prot['txt'] and prot['title'] == '막대기 +6 강화' and len(prot['ec']) == 2, prot)
    page.click('#enh-protect'); page.wait_for_timeout(140)
    prot_on = ev("({ chk: document.getElementById('enh-protect').checked, pick: document.getElementById('enh2-prot-pick').innerText, dis: document.getElementById('btn-do-enhance').disabled })")
    check('C10. 방지권 체크 ON → 「소모 예정: 1장」 · 강화 버튼 활성 유지', prot_on['chk'] is True and '소모 예정: 1장' in prot_on['pick'] and prot_on['dis'] is False, prot_on)

    # 닫기 스택: 2단계 → 1단계 → 최상위 → 인사 → 월드
    page.click('#shop-close-btn'); page.wait_for_timeout(140)
    st1 = ev("!!document.getElementById('btn-pick-go') && !document.querySelector('.enh2')")
    page.click('#shop-close-btn'); page.wait_for_timeout(140)
    st2 = ev("!!document.getElementById('forge-type-weapon') && !!document.getElementById('forge-type-armor')")
    page.click('#shop-close-btn'); page.wait_for_timeout(160)
    fd = dlg()
    check('C11. 닫기 스택: 2단계 닫기→1단계 · 1단계 닫기→최상위(무기/방어구 강화) · 최상위 닫기→「다음에 또 오라고! 크하하!」 인사 → 월드',
          st1 and st2 and fd is not None and fd['lines'] == ['다음에 또 오라고! 크하하!'] and not ev("__SLIME__.UI.isModalOpen()"), (st1, st2, fd))
    finish_dialogue(); page.wait_for_timeout(120)
    check('C12. 인사 대사 종료 → 대화 닫힘 · 월드 복귀', ev("__SLIME__.UI.isDialogueOpen()") is False)

    # ============================================================
    # D. [강화석] 탭 — 교환 / 분해 합성 전용 픽셀 아이콘
    # ============================================================
    fresh()
    ev("""(() => { const E = __SLIME__.Engine; const s = E.getState(); s.stones = { common: 0, uncommon: 0, rare: 0, epic: 0, legend: 0 }; s.items.shiny_green = 2; s.items.shiny_yellow = 1; s.items.shiny_red = 1; s.items.shiny_black = 1; E.save(); })()""")
    ev("__SLIME__.Engine.debug.warp('town', 246)"); page.wait_for_timeout(150)
    ev("__SLIME__.UI.openEnhance('stone')"); page.wait_for_timeout(160)
    menu = json.loads(ev("""JSON.stringify((() => {
      const btns = [...document.querySelectorAll('.stone-menu-btn')].map(b => { const ic = b.querySelector('.ui-ico'); const r = ic ? ic.getBoundingClientRect() : null; return { k: b.dataset.stoneMenu, txt: b.querySelector('b').innerText, ico: !!ic, w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0 }; });
      return { btns, smalls: document.querySelectorAll('.stone-menu-btn small').length };
    })())"""))
    check('D1. [강화석] 탭: 「교환」「분해 합성」 버튼 2개 · 각각 전용 정사각형 픽셀 아이콘 · 부가 설명 0건',
          len(menu['btns']) == 2 and menu['btns'][0]['txt'] == '교환' and menu['btns'][1]['txt'] == '분해 합성' and menu['btns'][0]['k'] == 'exchange' and menu['btns'][1]['k'] == 'synth'
          and all(x['ico'] and x['w'] == x['h'] and x['w'] >= 30 for x in menu['btns']) and menu['smalls'] == 0, menu)
    shot('r11_bron_stone_tab')
    page.click('[data-stone-menu="exchange"]'); page.wait_for_timeout(170)
    ex0 = json.loads(ev("""JSON.stringify([...document.querySelectorAll('.ex-stage')].map(s => ({ id: s.dataset.stage, open: s.classList.contains('open'), caret: s.querySelector('.ex-caret').innerText, head: s.querySelector('.ex-head').innerText.replace(/\\n/g, ' '), rows: s.querySelectorAll('.ex-row').length })))"""))
    body0 = page.inner_text('#modal-body')
    check('D2. 교환 화면: 스테이지 1 단일 아코디언(2·3 없음) · 초기 접힘 ▼ · 헤더 [스테이지 1][전부 교환][▼]',
          len(ex0) == 1 and ex0[0]['id'] == 'stage1' and ex0[0]['open'] is False and ex0[0]['caret'] == '▼' and ex0[0]['rows'] == 0
          and '스테이지 1' in ex0[0]['head'] and '전부 교환' in ex0[0]['head'] and '스테이지 2' not in body0 and '스테이지 3' not in body0, ex0)
    shot('r11_bron_exchange_fold')
    page.click('[data-stage-toggle="stage1"]'); page.wait_for_timeout(150)
    ex1 = json.loads(ev("""JSON.stringify((() => { const s = document.querySelector('.ex-stage[data-stage="stage1"]'); const rows = [...s.querySelectorAll('.ex-row')].map(r => ({ k: r.dataset.exRow, branch: r.querySelector('.ex-branch').innerText, name: r.querySelector('.ex-item-name').innerText, have: r.querySelector('.m-tag').innerText, area: r.querySelector('.ex-area').innerText, sub: r.querySelector('.ex-sub').innerText, subPad: parseFloat(getComputedStyle(r.querySelector('.ex-sub')).paddingLeft), act: r.querySelector('[data-exch]').innerText })); return { open: s.classList.contains('open'), caret: s.querySelector('.ex-caret').innerText, rows }; })())"""))
    check('E1. ▼ 클릭 → ▲ 펼침: 4행 들여쓰기 「└ 빛나는 ~~ [교환]」 + 다음 줄 「교환 시 ~~ ~개로 교환」 (비율 유지: 일강 1/2/3 · 정강 2)',
          ex1['open'] and ex1['caret'] == '▲' and len(ex1['rows']) == 4
          and all(r['branch'] == '└' and r['act'] == '교환' and r['sub'].startswith('교환 시 ') and r['sub'].endswith('개로 교환') and r['subPad'] > 0 for r in ex1['rows'])
          and ex1['rows'][0]['name'] == '빛나는 녹색빛 점액' and ex1['rows'][0]['have'] == '×2' and ex1['rows'][0]['sub'] == '교환 시 일반 강화석 ★ 1개로 교환'
          and ex1['rows'][1]['sub'] == '교환 시 일반 강화석 ★ 2개로 교환' and ex1['rows'][2]['sub'] == '교환 시 일반 강화석 ★ 3개로 교환'
          and ex1['rows'][3]['sub'] == '교환 시 정제 강화석 ★★ 2개로 교환' and [r['area'] for r in ex1['rows']] == ['1-1 초원', '1-2 습지', '1-3 붉은 둥지', 'BOSS 왕의 영역'], ex1['rows'])
    shot('r11_bron_exchange_open')
    page.click('[data-exch="shiny_green"]'); page.wait_for_timeout(200)
    sa = st()
    page.click('[data-stage-all="stage1"]'); page.wait_for_timeout(240)
    sb = st()
    check('E2. 개별 [교환] 녹색 1→일반 1 · [전부 교환] 남은 3종(황색·적색·칠흑) → 일반 누적 7 · 정제 2 (기존 확정 비율)',
          sa['items']['shiny_green'] == 1 and sa['stones']['common'] == 1 and sb['stones'] == {'common': 7, 'uncommon': 2, 'rare': 0, 'epic': 0, 'legend': 0}
          and all(sb['items'][k] == 0 for k in ['shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black']), (sa['stones'], sb['stones']))
    page.click('[data-stage-toggle="stage1"]'); page.wait_for_timeout(140)
    col = ev("!document.querySelector('.ex-stage[data-stage=\"stage1\"]').classList.contains('open') && document.querySelector('.ex-stage[data-stage=\"stage1\"] .ex-caret').innerText === '▼'")
    check('E3. ▲ 다시 클릭 → 접힘 ▼ (원래대로)', col is True)
    page.click('#shop-close-btn'); page.wait_for_timeout(150)
    check('E4. 교환 화면 [닫기] → 이전 창([강화석] 메뉴)으로 복귀 (인사 대사·모달 닫힘 아님)', ev("!!document.getElementById('stone-menu-exchange') && __SLIME__.UI.isModalOpen() && !__SLIME__.UI.isDialogueOpen()") is True)
    page.click('[data-stone-menu="exchange"]'); page.wait_for_timeout(140); page.click('#modal-close'); page.wait_for_timeout(140)
    check('E5. 모달 ✕ 도 같은 스택: 교환 ✕ → [강화석] 메뉴 (모달 유지)', ev("!!document.getElementById('stone-menu-exchange') && __SLIME__.UI.isModalOpen()") is True)

    # ============================================================
    # F. 분해 합성 4칸 · 선택 창 · 결과 창
    # ============================================================
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 13, uncommon: 4, rare: 0, epic: 2, legend: 0 }; __SLIME__.Engine.save(); __SLIME__.UI.openEnhance('stone'); })()"); page.wait_for_timeout(150)
    page.click('[data-stone-menu="synth"]'); page.wait_for_timeout(160)
    g0 = json.loads(ev("""JSON.stringify((() => ({ slots: [...document.querySelectorAll('.synth-slots .synth-slot')].map(x => ({ txt: x.innerText.replace(/\\n/g, ' '), tag: x.tagName, slot: x.dataset.slot })), warn: document.getElementById('synth-incomplete') ? document.getElementById('synth-incomplete').innerText : null, color: document.getElementById('synth-incomplete') ? getComputedStyle(document.getElementById('synth-incomplete')).color : null, exec: !!document.getElementById('synth-exec') }))())"""))
    check('F1. 4칸 입력 UI: [강화석][개수][분해/합성] ▶ [결과] · 미입력 시 빨간 「모든 칸을 채워주세요」 · 실행 버튼 없음',
          len(g0['slots']) == 4 and g0['slots'][0]['txt'].startswith('강화석') and g0['slots'][1]['txt'].startswith('개수') and g0['slots'][2]['txt'].startswith('분해/합성') and g0['slots'][3]['txt'].startswith('결과')
          and all(x['tag'] == 'BUTTON' for x in g0['slots']) and g0['warn'] == '모든 칸을 채워주세요' and g0['color'] == 'rgb(201, 48, 44)' and g0['exec'] is False, g0)
    # 강화석 선택 창
    page.click('#synth-slot-stone'); page.wait_for_timeout(130)
    pk = json.loads(ev("JSON.stringify([...document.querySelectorAll('#synth-picker .sp-row')].map(r => ({ k: r.dataset.spickStone, chk: r.querySelector('.sp-check').innerText, txt: r.innerText.replace(/\\n/g, ' '), have: r.querySelector('.sp-have').innerText })))"))
    check('F2. 강화석 선택 창: ★~★★★★★ 5종 · □/■ + 이름·별 + (xN) · 닫기 버튼', len(pk) == 5 and pk[0]['chk'] == '□' and pk[0]['have'] == '(x13)' and pk[1]['have'] == '(x4)' and pk[4]['have'] == '(x0)' and page.is_visible('#synth-picker-close'), [(p['k'], p['have']) for p in pk])
    page.click('[data-spick-stone="common"]'); page.wait_for_timeout(100)
    c1 = ev("document.querySelector('[data-spick-stone=\"common\"] .sp-check').innerText")
    page.click('[data-spick-stone="uncommon"]'); page.wait_for_timeout(100)
    c2 = json.loads(ev("JSON.stringify({ c: document.querySelector('[data-spick-stone=\"common\"] .sp-check').innerText, u: document.querySelector('[data-spick-stone=\"uncommon\"] .sp-check').innerText })"))
    check('F3. 강화석 선택: □ → ■ · 최대 1개(다른 항목 클릭 시 선택 이동)', c1 == '■' and c2 == {'c': '□', 'u': '■'}, (c1, c2))
    page.click('[data-spick-stone="common"]'); page.wait_for_timeout(90)
    page.click('#synth-picker-close'); page.wait_for_timeout(120)
    check('F4. 선택 창 [닫기] → 4칸 화면 복귀 (선택 유지)', '일반 강화석' in ev("document.getElementById('synth-slot-stone').innerText.replace(/\\n/g, ' ')"))
    # 개수 선택 창 — [-100][-10][+10][+100][Max] 상대 가감 (2026-12-28 추가 요청)
    page.click('#synth-slot-count'); page.wait_for_timeout(130)
    cnt = json.loads(ev("""JSON.stringify((() => { const inc = document.querySelector('[data-cnt=\\"inc\\"]'), dec = document.querySelector('[data-cnt=\\"dec\\"]');
      const rg = (el) => { const r = el.getBoundingClientRect(); return { y: Math.round(r.y), x: Math.round(r.x) }; };
      const qs = [...document.querySelectorAll('.sp-count-quick button')];
      return { val: document.getElementById('sp-count-val').innerText, quick: qs.map(b => b.innerText), quickDis: qs.map(b => b.disabled), decDis: dec.disabled, incDis: inc.disabled, incPos: rg(inc), decPos: rg(dec), valPos: rg(document.getElementById('sp-count-val')) }; })())"""))
    check('F5. 개수 선택 창: ▲(증가)/▼(감소) 세로 배치 · 1에서 ▼·[-100][-10] 비활성(회색) · [-100][-10][+10][+100][Max]',
          cnt['val'] == '1개' and cnt['quick'] == ['-100', '-10', '+10', '+100', 'Max'] and cnt['quickDis'] == [True, True, False, False, False]
          and cnt['decDis'] is True and cnt['incDis'] is False and cnt['incPos']['y'] < cnt['valPos']['y'] < cnt['decPos']['y'], cnt)
    page.click('[data-cnt="inc"]'); page.wait_for_timeout(90)
    v_inc = ev("document.getElementById('sp-count-val').innerText")
    page.click('[data-cnt="dec"]'); page.wait_for_timeout(90)
    v_dec = ev("document.getElementById('sp-count-val').innerText")
    page.click('[data-cnt="10"]'); page.wait_for_timeout(90)
    v_p10 = ev("document.getElementById('sp-count-val').innerText")
    page.click('[data-cnt="100"]'); page.wait_for_timeout(90)
    v_p100 = ev("document.getElementById('sp-count-val').innerText")
    at_max = json.loads(ev("JSON.stringify({ incDis: document.querySelector('[data-cnt=\\\"inc\\\"]').disabled, quickDis: [...document.querySelectorAll('.sp-count-quick button')].map(b => b.disabled) })"))
    page.click('[data-cnt="-10"]'); page.wait_for_timeout(90)
    v_m10 = ev("document.getElementById('sp-count-val').innerText")
    page.click('[data-cnt="-100"]'); page.wait_for_timeout(90)
    v_m100 = ev("document.getElementById('sp-count-val').innerText")
    at_min = json.loads(ev("JSON.stringify([...document.querySelectorAll('.sp-count-quick button')].map(b => b.disabled))"))
    page.click('[data-cnt="max"]'); page.wait_for_timeout(90)
    v_max = ev("document.getElementById('sp-count-val').innerText")
    check('F6. 현재 값에 가감: ▲+1/▼-1 · +10 → 11 · +100 → max 13으로 보정 · 최대에서 ▲·[+10][+100] 비활성 · -10 → 3 · -100 → 1로 보정 · 1에서 음수 비활성 · Max=13',
          v_inc == '2개' and v_dec == '1개' and v_p10 == '11개' and v_p100 == '13개' and at_max == {'incDis': True, 'quickDis': [False, False, True, True, False]}
          and v_m10 == '3개' and v_m100 == '1개' and at_min == [True, True, False, False, False] and v_max == '13개',
          (v_inc, v_dec, v_p10, v_p100, at_max, v_m10, v_m100, at_min, v_max))
    page.click('#synth-picker-close'); page.wait_for_timeout(110)
    # 분해/합성 선택 창 (정사각형 아이콘)
    page.click('#synth-slot-op'); page.wait_for_timeout(130)
    ops = json.loads(ev("""JSON.stringify((() => ({ items: [...document.querySelectorAll('#synth-picker .sp-op')].map(b => { const ic = b.querySelector('.ui-ico'); const r = ic ? ic.getBoundingClientRect() : null; return { op: b.dataset.spickOp, txt: b.innerText.replace(/\\n/g, ' '), dis: b.disabled, ico: !!ic, w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0, smalls: b.querySelectorAll('small').length }; }), title: document.querySelector('#synth-picker .sp-title').innerText }))())"""))
    check('F7. 분해/합성 선택 창: 「분해」「합성」 전용 정사각형 픽셀 아이콘 2개 · 일반 ★은 합성만 활성(분해 비활성) · 부가 설명 없음',
          len(ops['items']) == 2 and ops['items'][0]['op'] == 'decomp' and ops['items'][0]['txt'] == '분해' and ops['items'][0]['dis'] is True
          and ops['items'][1]['op'] == 'synth' and ops['items'][1]['txt'] == '합성' and ops['items'][1]['dis'] is False
          and all(x['ico'] and x['w'] == x['h'] and x['w'] >= 25 for x in ops['items']) and all(x['smalls'] == 0 for x in ops['items']), ops)
    page.click('[data-spick-op="synth"]'); page.wait_for_timeout(140)
    pre = json.loads(ev("JSON.stringify({ warn: !!document.getElementById('synth-incomplete'), exec: !!document.getElementById('synth-exec'), res: document.getElementById('synth-slot-result').innerText.replace(/\\n/g, ' ') })"))
    check('F8. 분해/합성 선택 후 결과 칸이 비어 있으면 빨간 「모든 칸을 채워주세요」 유지 · 실행 버튼 없음', pre['warn'] is True and pre['exec'] is False, pre)
    # 결과 선택 창 (합성 → 더 높은 등급)
    page.click('#synth-slot-result'); page.wait_for_timeout(130)
    rpk = json.loads(ev("JSON.stringify({ title: document.querySelector('#synth-picker .sp-title').innerText, rows: [...document.querySelectorAll('#synth-picker .sp-row')].map(r => ({ k: r.dataset.spickResult, chk: r.querySelector('.sp-check').innerText, txt: r.innerText.replace(/\\n/g, ' '), have: r.querySelector('.sp-have').innerText })) })"))
    check('F9. 결과 선택 창(합성): 등급이 더 높은 강화석(정제 ★★) 목록 · □ · 강화석 칸처럼 이름·별·(xN) · 닫기',
          rpk['title'] == '결과 선택' and len(rpk['rows']) == 1 and rpk['rows'][0]['k'] == 'uncommon' and rpk['rows'][0]['chk'] == '□'
          and '정제 강화석' in rpk['rows'][0]['txt'] and rpk['rows'][0]['have'] == '(x4)' and page.is_visible('#synth-picker-close'), rpk)
    page.click('[data-spick-result="uncommon"]'); page.wait_for_timeout(100)
    rchk = ev("document.querySelector('[data-spick-result=\"uncommon\"] .sp-check').innerText")
    page.click('#synth-picker-close'); page.wait_for_timeout(130)
    filled = json.loads(ev("JSON.stringify({ warn: !!document.getElementById('synth-incomplete'), btn: document.getElementById('synth-exec') ? document.getElementById('synth-exec').innerText : null, dis: document.getElementById('synth-exec') ? document.getElementById('synth-exec').disabled : null, res: document.getElementById('synth-slot-result').innerText.replace(/\\n/g, ' ') })"))
    check('F10. 결과 ■ 선택 → 4칸 완성: 빨간 문구 사라지고 [합성하기] 활성 · 결과 칸 「정제 강화석 ★★ ×4」', rchk == '■' and filled['warn'] is False and filled['btn'] == '합성하기' and filled['dis'] is False and '정제 강화석' in filled['res'] and '×4' in filled['res'], filled)
    shot('r11_bron_synth_4slot')
    b0 = st()
    page.click('#synth-exec'); page.wait_for_timeout(230)
    b1 = st()
    rtxt = page.inner_text('#synth-result-text') if page.is_visible('#synth-result-text') else ''
    rbtns = ev("[...document.querySelectorAll('#synth-result button')].map(b => b.innerText)")
    check('F11. 합성 실행: 일반 13→12개 소모 → 정제 4개 · 결과 창 「정제 강화석 ★★ (x4) 획득!」 + [닫기]',
          b1['stones']['common'] == b0['stones']['common'] - 12 and b1['stones']['uncommon'] == b0['stones']['uncommon'] + 4 and '정제 강화석 ★★ (x4) 획득!' in rtxt and rbtns == ['닫기'], (b0['stones'], b1['stones'], rtxt, rbtns))
    shot('r11_bron_synth_result')
    page.click('#synth-result-close'); page.wait_for_timeout(140)
    reset = json.loads(ev("JSON.stringify({ warn: document.getElementById('synth-incomplete') ? document.getElementById('synth-incomplete').innerText : null, exec: !!document.getElementById('synth-exec'), slots: [...document.querySelectorAll('.synth-slots .synth-slot')].map(x => x.innerText.replace(/\\n/g, ' ')), filled: document.querySelectorAll('.synth-slots .synth-slot.filled').length })"))
    check('F12. 결과 창 [닫기] → 빈 4칸 + 빨간 「모든 칸을 채워주세요」 화면으로 복귀', reset['warn'] == '모든 칸을 채워주세요' and reset['exec'] is False and reset['filled'] == 0 and all('선택' in s for s in reset['slots']), reset)

    # 분해: 영웅 2 → 희귀 4 · 결과 창은 더 낮은 등급
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 0, uncommon: 0, rare: 0, epic: 2, legend: 1 }; __SLIME__.Engine.save(); __SLIME__.UI.openEnhance('stone'); })()"); page.wait_for_timeout(150)
    page.click('[data-stone-menu="synth"]'); page.wait_for_timeout(150)
    page.click('#synth-slot-stone'); page.wait_for_timeout(100); page.click('[data-spick-stone="epic"]'); page.wait_for_timeout(80); page.click('#synth-picker-close'); page.wait_for_timeout(80)
    page.click('#synth-slot-op'); page.wait_for_timeout(110)
    both = json.loads(ev("JSON.stringify({ d: document.querySelector('[data-spick-op=\"decomp\"]').disabled, s: document.querySelector('[data-spick-op=\"synth\"]').disabled })"))
    page.click('[data-spick-op="decomp"]'); page.wait_for_timeout(120)
    page.click('#synth-slot-result'); page.wait_for_timeout(120)
    dr = json.loads(ev("JSON.stringify([...document.querySelectorAll('#synth-picker .sp-row')].map(r => ({ k: r.dataset.spickResult, txt: r.innerText.replace(/\\n/g, ' ') })))"))
    check('F13. 결과 선택 창(분해): 등급이 더 낮은 강화석(희귀 ★★★) 목록 — 합성과 반대', len(dr) == 1 and dr[0]['k'] == 'rare' and '희귀 강화석' in dr[0]['txt'], dr)
    page.click('[data-spick-result="rare"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-slot-count'); page.wait_for_timeout(100); page.click('[data-cnt="max"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    ex0 = st()
    btn_txt = ev("document.getElementById('synth-exec').innerText")
    page.click('#synth-exec'); page.wait_for_timeout(230)
    ex1 = st()
    check('F14. 분해 실행: 영웅 2개 소모 → 희귀 4개 · 버튼 「분해하기」 · 결과 창 희귀 강화석 ★★★', both == {'d': False, 's': False} and btn_txt == '분해하기' and ex1['stones']['epic'] == 0 and ex1['stones']['rare'] == ex0['stones']['rare'] + 4 and '희귀 강화석 ★★★ (x4) 획득!' in page.inner_text('#synth-result-text'), (both, btn_txt, ex0['stones'], ex1['stones']))
    page.click('#synth-result-close'); page.wait_for_timeout(120)
    page.click('#shop-close-btn'); page.wait_for_timeout(150)
    check('F15. 분해 합성 화면 [닫기] → 이전 창([강화석] 메뉴)으로 복귀', ev("!!document.getElementById('stone-menu-synth') && __SLIME__.UI.isModalOpen()") is True)
    page.click('#shop-close-btn'); page.wait_for_timeout(150)
    check('F16. [강화석] 메뉴 [닫기] → [강화] 최상위(무기/방어구 강화)로 복귀 (탭 강화)', ev("!!document.getElementById('forge-type-weapon') && document.querySelector('.m-tab.on').dataset.tab === 'enhance' && __SLIME__.UI.isModalOpen()") is True)
    page.click('#shop-close-btn'); page.wait_for_timeout(150)
    fd2 = dlg()
    check('F17. [강화] 최상위 [닫기] → 여기서만 「다음에 또 오라고! 크하하!」 인사 후 월드', fd2 is not None and fd2['lines'] == ['다음에 또 오라고! 크하하!'] and not ev("__SLIME__.UI.isModalOpen()"), fd2)
    finish_dialogue(); page.wait_for_timeout(100)

    check('Z1. 데스크톱 콘솔 에러 0건', len(errors) == 0, errors[:5])
    check('Z2. 데스크톱 실패 네트워크 요청 0건', len(fails) == 0, fails[:5])
    ctx.close()
    b.close()

passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== ROUND11 BRON UI SUITE {passed}/{total} PASS ====')
for r in results:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': results, 'time': time.strftime('%Y-%m-%d %H:%M:%S')},
          open(os.path.join(ROOT, 'tests', 'report_round11.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
import sys
sys.exit(0 if passed == total else 1)
