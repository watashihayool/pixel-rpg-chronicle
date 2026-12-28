#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""슬라임 연대기 — 2026-12-28 8차 검증: 분열체 점액 → 적색빛 점액 통합
① 아이템 통합: slime_shard 제거 · 분열체 드랍 slime_red · 적색빛 점액 판매가 4G · 빛나는 적색빛 점액 40G(×10)
② 드랍 규칙: 레드 분열체 1마리 = EXP +4 · 적색빛 점액 1개(막타 귀속) · 4마리 = 적색빛 점액 4개 = 16G (원본 중복 없음)
③ 원본 1회성 보상 유지: EXP 15 · 빛나는 적색빛 5% 판정 1회 · 처치 통계 · 퀘스트 카운트 · 15초 리스폰
④ UI/상점/인벤토리: 인벤토리 「적색빛 점액 ×4」 · 툴팁 판매가 4 G · 전리품 상인 「적색빛 점액 개당 4 G」 · 4개 전부 판매 +16 G · 「분열체 점액」/slime_shard 잔재 0
⑤ 기존 세이브 마이그레이션: slime_shard 수량 → slime_red 합산·키 삭제 · 단축키 슬롯 slime_shard → slime_red · 재로드 중복 증가 0 · 0개 키도 삭제
⑥ 앱 소스 잔재 제거(마이그레이션 코드 제외) · index.html ?v=20261228h 10개
스크린샷: /workspace/work/slime-rpg-shots/r8_*.png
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
        page.wait_for_timeout(150)

    page.goto(URL, wait_until='load'); page.wait_for_timeout(700)

    # ============================================================
    # ⑥ 앱 소스 잔재 제거 + 캐시 버전
    # ============================================================
    srcs = json.loads(ev("""(async () => { const out = {}; for (const f of ['index.html','js/config.js','js/art.js','js/ui.js','js/world.js','js/render.js','js/net.js','js/main.js','css/style.css','js/engine.js']) { out[f] = await (await fetch(f)).text(); } return JSON.stringify(out); })()"""))
    clean_files = ['index.html', 'js/config.js', 'js/art.js', 'js/ui.js', 'js/world.js', 'js/render.js', 'js/net.js', 'js/main.js', 'css/style.css']
    dirty = [f for f in clean_files if 'slime_shard' in srcs[f] or '분열체 점액' in srcs[f]]
    check('⑥ config.js·art.js·ui.js·index.html 등 앱 소스에 slime_shard · 「분열체 점액」 잔재 0건', len(dirty) == 0, dirty)
    # engine.js: 마이그레이션 블록(함수 + 호출부) 밖에는 slime_shard/분열체 점액이 없어야 한다
    lines = srcs['js/engine.js'].splitlines()
    fn_start = next(i for i, l in enumerate(lines) if 'function migrateShardItems' in l) - 2
    fn_end = next(i for i, l in enumerate(lines) if i > fn_start and l.strip() == 'function save() {')
    rest = [l for i, l in enumerate(lines) if not (fn_start <= i < fn_end) and 'migrateShardItems' not in l and 'legacyShard' not in l and '8차' not in l]
    bad_engine = [l.strip()[:90] for l in rest if 'slime_shard' in l or '분열체 점액' in l]
    check('⑥ engine.js 에서 slime_shard 는 마이그레이션(migrateShardItems·호출부)에만 존재 · 그 외 잔재 0건', len(bad_engine) == 0 and 'migrateShardItems' in srcs['js/engine.js'], bad_engine[:3])
    html = srcs['index.html']
    check('⑥ index.html 캐시 버전 ?v=20261228h 10개 · 이전 g 0개', html.count('?v=20261228h') == 10 and '?v=20261228g' not in html, (html.count('?v=20261228h'), html.count('?v=20261228g')))

    # ============================================================
    # ① 설정: 아이템 통합 · 가격
    # ============================================================
    cfg = json.loads(ev("""JSON.stringify({
      items: Object.keys(SL.CFG.ITEMS),
      red: SL.CFG.ITEMS.slime_red,
      old: SL.CFG.ITEMS.slime_shard === undefined,
      shinyRed: SL.CFG.ITEMS.shiny_red,
      mShard: SL.CFG.MONSTERS.shard,
      mRed: SL.CFG.MONSTERS.red,
      mBRed: SL.CFG.MONSTERS.b_red,
      mBShard: SL.CFG.MONSTERS.b_shard
    })"""))
    check('① CFG.ITEMS: slime_shard 제거 · slime_red = 「적색빛 점액」 · 판매가 4G', cfg['old'] and 'slime_shard' not in cfg['items'] and cfg['red']['name'] == '적색빛 점액' and cfg['red']['price'] == 4, cfg['red'])
    check('① 빛나는 적색빛 점액 = 일반 판매가 ×10 = 40G (기획서 8-2 규칙 유지)', cfg['shinyRed']['price'] == 40 and cfg['shinyRed']['price'] == cfg['red']['price'] * 10, cfg['shinyRed']['price'])
    check('① 분열체 드랍 = slime_red (EXP 4) · 레드 원본 drop = slime_red (split 4) · 블랙 레드 분열체 drop null 유지',
          cfg['mShard']['drop'] == 'slime_red' and cfg['mShard']['exp'] == 4 and cfg['mRed']['drop'] == 'slime_red' and cfg['mRed']['split'] == 4 and cfg['mBRed']['drop'] == 'slime_red' and cfg['mBShard']['drop'] is None,
          (cfg['mShard']['drop'], cfg['mRed']['drop'], cfg['mBShard']['drop']))
    check('① 적색빛 점액 설명에 분열체·4개·16골드 안내', '분열체' in cfg['red']['desc'] and '4개' in cfg['red']['desc'] and '16골드' in cfg['red']['desc'], cfg['red']['desc'])

    fresh()
    s0 = st()
    check('① 새 게임 items: slime_shard 키 없음 · slime_red 0', 'slime_shard' not in s0['items'] and s0['items']['slime_red'] == 0, [k for k in s0['items'] if 'shard' in k])

    # ============================================================
    # ②③ 드랍 규칙: 분열체 1마리마다 적색빛 점액 1개 · 4마리 = 4개 = 16G · 원본 중복 없음
    # ============================================================
    ev("__SLIME__.Engine.debug.warp('nest', 340)"); page.wait_for_timeout(220)
    ev("(() => { const r = __SLIME__.Engine.rt.monsters['red_A']; r.x = 372; r.state = 'idle'; r.cd = 99; })()"); page.wait_for_timeout(120)
    r0 = st()
    ev("__SLIME__.Engine.debug.hurt('red_A', 360)"); page.wait_for_timeout(150)
    r_sp = st()
    check('② 레드 처치 → 4분열체 · 분열 시점 보상 0 (EXP·적색빛 점액·빛나는 적색빛 변화 없음)',
          sum(1 for x in r_sp['monsters']['red_A']['shards'] if x['alive']) == 4 and r_sp['exp'] == r0['exp'] and r_sp['items']['slime_red'] == r0['items']['slime_red'] and r_sp['items']['shiny_red'] == r0['items']['shiny_red'])
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 0, 30)"); page.wait_for_timeout(120)
    r1 = st()
    float1 = json.loads(ev("JSON.stringify(__SLIME__.Engine.rt.floats.map(f => f.text))"))
    shot('r8_shard_drop')
    check('② 분열체 1마리 처치 → EXP +4 · 적색빛 점액 +1 · 플로팅 「+4 EXP」「+적색빛 점액」 · 강화석 0',
          r1['exp'] - r_sp['exp'] == 4 and r1['items']['slime_red'] - r_sp['items']['slime_red'] == 1 and r1['stones'] == r_sp['stones']
          and any('+4 EXP' in t for t in float1) and any('+적색빛 점액' in t for t in float1),
          (r1['exp'] - r_sp['exp'], r1['items']['slime_red'] - r_sp['items']['slime_red'], float1))
    sh_hit = json.loads(ev("JSON.stringify(__SLIME__.Engine.rt.monsters['red_A'].shards[0].lastHitBy)"))
    check('② 분열체 막타 귀속: 막타 플레이어 lastHitBy local 기록', sh_hit and sh_hit.get('uid') == 'local', sh_hit)
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 1, 30); __SLIME__.Engine.debug.hurtShard('red_A', 2, 30)"); page.wait_for_timeout(150)
    r3 = st()
    check('② 분열체 3마리 처치 → EXP +12 · 적색빛 점액 +3 · 원본 통계/리스폰 타이머 아직 없음',
          r3['exp'] - r0['exp'] == 12 and r3['items']['slime_red'] - r0['items']['slime_red'] == 3 and r3['killed']['red'] == r0['killed']['red'] and r3['monsters']['red_A']['respawnAt'] == 0,
          (r3['exp'] - r0['exp'], r3['items']['slime_red'] - r0['items']['slime_red']))
    ev("(() => { const orig = Math.random; Math.random = () => 0.0; __SLIME__.Engine.debug.hurtShard('red_A', 3, 30); Math.random = orig; })()"); page.wait_for_timeout(150)
    r4 = st()
    now_ms = int(time.time() * 1000)
    check('②③ 분열체 4마리 전멸 → 총 EXP +31(4×4 + 원본 15) · 적색빛 점액 총 +4 = 16G (원본 중복 지급 없음: +5 아님) · 빛나는 적색빛 +1(5%) · 처치 통계 +1 · 15초 리스폰 · 강화석 0',
          r4['exp'] - r0['exp'] == 31 and r4['items']['slime_red'] - r0['items']['slime_red'] == 4 and r4['items']['shiny_red'] - r0['items']['shiny_red'] == 1
          and r4['killed']['red'] - r0['killed']['red'] == 1 and 14500 <= r4['monsters']['red_A']['respawnAt'] - now_ms <= 15200 and r4['stones'] == r0['stones'],
          (r4['exp'] - r0['exp'], r4['items']['slime_red'] - r0['items']['slime_red'], r4['items']['shiny_red'] - r0['items']['shiny_red'], r4['killed']['red'] - r0['killed']['red'], r4['monsters']['red_A']['respawnAt'] - now_ms))
    check('② 분열체 4마리 처치 후 세이브 items 에 slime_shard 키 없음 · slime_red 4', 'slime_shard' not in r4['items'] and r4['items']['slime_red'] == 4)

    # ============================================================
    # ④ UI: 인벤토리 · 툴팁 · 전리품 상인
    # ============================================================
    ev("__SLIME__.UI.openInventory()"); page.wait_for_timeout(260)
    inv = json.loads(ev("""JSON.stringify((() => {
      const slots = [...document.querySelectorAll('.inv-slot')].map(s => ({ key: s.dataset.key, name: s.querySelector('.inv-name').textContent, qty: s.querySelector('.inv-qty').textContent }));
      return { slots, body: document.getElementById('modal-body').innerText };
    })())"""))
    red_slot = [x for x in inv['slots'] if x['key'] == 'slime_red']
    check('④ 인벤토리: 「적색빛 점액」 ×4 슬롯 표시 · slime_shard/「분열체 점액」 슬롯·문구 0',
          len(red_slot) == 1 and red_slot[0]['name'] == '적색빛 점액' and red_slot[0]['qty'] == '×4'
          and all(x['key'] != 'slime_shard' for x in inv['slots']) and '분열체 점액' not in inv['body'] and '적색빛 점액' in inv['body'],
          (inv['slots'], inv['body'].replace('\n', ' ')[:120]))
    ev("document.querySelector('.inv-slot[data-key=\"slime_red\"]').dispatchEvent(new MouseEvent('contextmenu', {bubbles:true, cancelable:true}))"); page.wait_for_timeout(200)
    tip = page.inner_text('#item-tip') if page.is_visible('#item-tip') else ''
    shot('r8_inventory_red_slime')
    check('④ 적색빛 점액 툴팁: 이름 · 보유 ×4 · 판매가 4 G · 4개(16골드) 설명',
          '적색빛 점액' in tip and '×4' in tip and '판매가' in tip and '4 G' in tip and '16골드' in tip, tip.replace('\n', ' | ')[:160])
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(150)

    ev("__SLIME__.Engine.debug.warp('town', 382)"); page.wait_for_timeout(180)
    ev("__SLIME__.UI.openNpc('loot_merchant')"); page.wait_for_timeout(140)
    page.click('#modal-body [data-act="shop"]'); page.wait_for_timeout(180)
    loot_txt = page.inner_text('#modal-body')
    loot_html = page.inner_html('#modal-body')
    rows = json.loads(ev("JSON.stringify([...document.querySelectorAll('#modal-body .m-row')].map(r => ({ name: r.querySelector('.m-name').childNodes[0].textContent.trim(), sub: r.querySelector('.m-sub').textContent })))"))
    red_row = [x for x in rows if x['name'] == '적색빛 점액']
    shot('r8_loot_shop_4g')
    check('④ 전리품 상인: 「적색빛 점액」 개당 4 G · 「분열체 점액」 항목 0 · data-sell="slime_shard" 0 · 상점 행 8개(녹색·황색·적색·칠흑·빛나는 4종)',
          len(red_row) == 1 and red_row[0]['sub'] == '개당 4 G' and '분열체 점액' not in loot_txt and 'data-sell="slime_shard"' not in loot_html and len(rows) == 8,
          (len(rows), red_row, [x['name'] for x in rows]))
    g0 = st()['gold']
    page.click('#modal-body [data-sell="slime_red"][data-qty="all"]'); page.wait_for_timeout(180)
    s_sold = st()
    toast_txt = page.inner_text('#toast-wrap')
    check('④ 적색빛 점액 4개 전부 판매 → +16 G · 보유 0 · 토스트 「적색빛 점액 4개 판매 → +16 G」',
          s_sold['gold'] - g0 == 16 and s_sold['items']['slime_red'] == 0 and '적색빛 점액 4개 판매 → +16 G' in toast_txt,
          (s_sold['gold'] - g0, s_sold['items']['slime_red'], toast_txt.replace('\n', ' | ')[:80]))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(150)

    # ============================================================
    # ⑤ 기존 세이브 자동 마이그레이션
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.save()")
    page.reload(wait_until='load'); page.wait_for_timeout(600)
    raw = json.loads(ev("localStorage.getItem(__SLIME__.CFG.SAVE_KEY)"))
    raw['items']['slime_red'] = 2
    raw['items']['slime_shard'] = 3
    raw['quickSlots'] = ['slime_shard', 'slime_red', None]
    page.evaluate("(s) => localStorage.setItem(__SLIME__.CFG.SAVE_KEY, s)", json.dumps(raw))
    page.click('#btn-continue'); page.wait_for_timeout(500)
    m1 = st()
    raw_after = json.loads(ev("localStorage.getItem(__SLIME__.CFG.SAVE_KEY)"))
    check('⑤ 구 세이브 마이그레이션: slime_shard 3 + slime_red 2 → slime_red 5 · slime_shard 키 삭제(상태·저장 모두) · 단축키 슬롯 slime_shard → slime_red 치환',
          m1['items']['slime_red'] == 5 and 'slime_shard' not in m1['items'] and 'slime_shard' not in raw_after['items'] and raw_after['items']['slime_red'] == 5
          and m1['quickSlots'] == ['slime_red', 'slime_red', None] and raw_after['quickSlots'] == ['slime_red', 'slime_red', None],
          (m1['items']['slime_red'], 'slime_shard' in m1['items'], m1['quickSlots'], raw_after['items'].get('slime_shard')))
    ev("__SLIME__.UI.openInventory()"); page.wait_for_timeout(260)
    mig_slot = json.loads(ev("JSON.stringify((() => { const s = document.querySelector('.inv-slot[data-key=\"slime_red\"]'); return s ? { name: s.querySelector('.inv-name').textContent, qty: s.querySelector('.inv-qty').textContent } : null; })())"))
    shot('r8_migrated_inventory')
    check('⑤ 마이그레이션 후 인벤토리: 「적색빛 점액」 ×5 하나로 합쳐 표시 (분열체 점액 슬롯 없음)', mig_slot == {'name': '적색빛 점액', 'qty': '×5'} and page.locator('.inv-slot[data-key="slime_shard"]').count() == 0, mig_slot)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)

    page.reload(wait_until='load'); page.wait_for_timeout(600)
    page.click('#btn-continue'); page.wait_for_timeout(500)
    m2 = st()
    check('⑤ 다시 새로고침·이어하기 해도 slime_red 5 유지 (중복 합산 없음) · 단축키 슬롯 유지', m2['items']['slime_red'] == 5 and 'slime_shard' not in m2['items'] and m2['quickSlots'] == ['slime_red', 'slime_red', None], (m2['items']['slime_red'], m2['quickSlots']))

    # 0개짜리 slime_shard 키도 삭제
    page.reload(wait_until='load'); page.wait_for_timeout(600)
    raw = json.loads(ev("localStorage.getItem(__SLIME__.CFG.SAVE_KEY)"))
    raw['items']['slime_red'] = 1
    raw['items']['slime_shard'] = 0
    page.evaluate("(s) => localStorage.setItem(__SLIME__.CFG.SAVE_KEY, s)", json.dumps(raw))
    page.click('#btn-continue'); page.wait_for_timeout(500)
    m3 = st()
    raw3 = json.loads(ev("localStorage.getItem(__SLIME__.CFG.SAVE_KEY)"))
    check('⑤ slime_shard 0개 키도 삭제 · slime_red 1 유지 (수량 변화 없음)', m3['items']['slime_red'] == 1 and 'slime_shard' not in m3['items'] and 'slime_shard' not in raw3['items'], (m3['items']['slime_red'], raw3['items'].get('slime_shard')))
    mig_ret = json.loads(ev("JSON.stringify((() => { const st = { items: { slime_shard: 2, slime_red: 1 }, quickSlots: ['slime_shard', 'potion', null] }; const r = __SLIME__.Engine.migrateShardItems(st); return { r, st }; })())"))
    check('⑤ migrateShardItems() 단위: slime_shard 2 → slime_red 3 · 키 제거 · quickSlots 치환 · 반환값 > 0',
          mig_ret['st']['items']['slime_red'] == 3 and 'slime_shard' not in mig_ret['st']['items'] and mig_ret['st']['quickSlots'] == ['slime_red', 'potion', None] and mig_ret['r'] > 0, mig_ret)

    check('데스크톱 콘솔 에러 0건', len(errors) == 0, errors[:5])
    check('데스크톱 실패 네트워크 요청 0건', len(fails) == 0, fails[:5])
    ctx.close()
    b.close()

passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== ROUND8 (SHARD→RED SLIME MERGE) SUITE {passed}/{total} PASS ====')
for r in results:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': results, 'time': time.strftime('%Y-%m-%d %H:%M:%S')},
          open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_round8.json'), 'w'), ensure_ascii=False, indent=1)
