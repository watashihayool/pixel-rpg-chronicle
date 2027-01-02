#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2026-12-29 라운드 14s 「추가 HP 강화 = 추가 공격력 강화와 같은 메커니즘」 검증 (로컬 · ?v=20261229s)

사용자 요청(`29일 (1)` 탭): 「추가 공격력 강화랑 추가 HP 강화랑 매커니즘 같아야 함」 · 「추가 HP 강화 수정해줘」

 A. 정적 검사: ?v=20261229s 10곳 · config.js hp 곡선 table 'atk' · pushHp 표시 형식 · ui.js statValueText · README 14s
 B. 수학: 추가 HP 증가율 = 추가 공격력 증가율(ATK_CUM) 전 30단계 동일 · 대표값/표시 · 안전모(+10)·작업복 바지(+20)·안전제일 조끼(+30)의
    +1/+5/+10/+15/+20/+25/+30 실제 추가 HP · 공식 base × (1 + 누적 증가율/100) · 캐릭터 기본 HP 미적용 · 다른 곡선 회귀 0
 C. UI: 보호구 강화창 비교 표시(안전제일 조끼 +29 → +30 · 추가 HP 증가율 +1366.0% → +1505.0%) · 강화 목록 · 장비창/상태 창 값 표시
    · 안전모 +10 · 작업복 바지 +20 · 강화 성공 결과 안내 · 무기 강화창(추가 공격력) 그대로 · 스크린샷 r14s_enhance_armor_hp_ui.png
 D. 최대 HP 반영: 안전모+10 · 조끼+30 · 바지+30 → 추가 HP 22.5 + 481.5 + 321.0 = 825.0 · 최대 HP 925.0 (기본 HP 100 그대로) · Lv15 기본 HP 331 그대로
 E. 회귀 0: NB2 6인+보호구 4장 · 메인 퀘스트 보상(m6 ×2 · m7 ×3) · 640 마을 · 10분 자동 로그아웃 · 전리품 정렬 · 확률표/강화석/방지권 그대로
 F. 콘솔·페이지 에러 0 · 실패 요청 0 · 스크린샷 저장 확인
"""
import functools, http.server, os, socketserver, threading, json, sys
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
VER = '?v=20270102a'
results = []


def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))


# ============================================================
# 0. 정적 파일 검사
# ============================================================
index_html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
js_src = {f: open(os.path.join(ROOT, 'js', f), encoding='utf-8').read() for f in sorted(os.listdir(os.path.join(ROOT, 'js'))) if f.endswith('.js')}
cfg = js_src['config.js']; eng = js_src['engine.js']; ui = js_src['ui.js']; art = js_src['art.js']; world = js_src['world.js']
readme = open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read()

check('A1. index.html 캐시 쿼리 ?v=20270101e 10곳 · 이전 s/r/q/p 0곳 · 타이틀 0.2v',
      index_html.count(VER) == 10 and '?v=20261229s' not in index_html and '?v=20261229r' not in index_html and '?v=20261229q' not in index_html
      and '?v=20261229p' not in index_html and '<title>모험의 숲 RPG 0.2v</title>' in index_html,
      index_html.count(VER))
check("A2. config.js — 추가 HP 곡선이 추가 공격력과 같은 표: GROWTH_DEF.hp { table: 'atk' } · growthAt g.table === 'atk' → ATK_CUM · hp 의 옛 first/step 곡선 제거",
      "hp:     { table: 'atk', label: '추가 HP 증가율', unit: '%' }" in cfg
      and "if (g.table === 'atk') return ATK_CUM[Math.min(ENH_MAX, Math.floor(n))];" in cfg
      and "hp:     { first: 0.5, step: 0.05" not in cfg
      and 'addHp(baseHp, n) { return baseHp * (1 + Enhance.hpGrowth(n) / 100); }' in cfg,
      'hp <- ATK_CUM')
check("A3. config.js pushHp — 추가 공격력 증가율과 같은 형식 「추가 HP 증가율 +X%」 · curVal/nextVal · curValText/nextValText · 반올림 1자리(f1)",
      "curText: '추가 HP 증가율 +' + f1(Enhance.hpGrowth(n)) + '%'" in cfg
      and "nextText: '추가 HP 증가율 +' + f1(Enhance.hpGrowth(n + 1)) + '%'" in cfg
      and 'curValText: f1(Enhance.addHp(base, n)), nextValText: f1(Enhance.addHp(base, n + 1))' in cfg
      and "curText: '추가 공격력 증가율 +' + f1(Enhance.atkGrowth(n)) + '%'" in cfg
      and '증가율 +' in cfg)
check("A4. ui.js — statValueText: 추가 공격력·추가 HP 같은 형식 「값 (증가율 +X%)」 · equippedEffectHTML · 강화 목록 사용",
      "if (l.key === 'hp') return '추가 HP +' + CFG.Fmt.fixed1(l.curVal) + ' (' + l.curText.replace('추가 HP 증가율 ', '') + ')';" in ui
      and "if (l.key === 'atk') return '추가 ATK +' + CFG.Fmt.fixed1(l.curVal) + ' (' + l.curText.replace('추가 공격력 증가율 ', '') + ')';" in ui
      and 'const t = statValueText(l);' in ui
      and 'CFG.equipStatLines(kind, def, item.enh).map(function (l) { return statValueText(l); }).join' in ui)
check('A5. README 라운드 14s 기록 — ?v=20261229s · 추가 HP 증가율 · ATK_CUM · 대표 수치표 · 14r 기록 유지',
      '라운드 14s' in readme and '?v=20261229s' in readme and '추가 HP 증가율' in readme and 'ATK_CUM' in readme
      and '안전제일 조끼(기본 +30)' in readme and '라운드 14r' in readme and '?v=20261229r' in readme)
check('A6. 기존 14r 기능 정적 보존 — NB2 모듈(43×57 · AX 19 · FOOT_ROW 56) · 보호구 오버레이 4장 · 퀘스트 보상(m6 ×2 · m7 ×3) · STONE_COST/ATK_STEP/GRADE_MULT',
      'W: 43, H: 57, AX: 19, FOOT_ROW: 56, SCALE: 1' in art and 'function drawNb2Armor' in art
      and "reward: { stones: { common: 2 } }, rewardLabel: '일반 강화석 ★ ×2'" in cfg
      and "reward: { stones: { common: 3 } }, rewardLabel: '일반 강화석 ★ ×3'" in cfg
      and 'const STONE_COST = [0,' in cfg and 'const ATK_STEP = [0,' in cfg and 'const GRADE_MULT = { 1: 1, 2: 2, 3: 3, 4: 5, 5: 8 };' in cfg
      and 'const AWAY_LOGOUT_MS = 10 * 60 * 1000;' in ui and 'const LOOT_ORDER = LOOT_NORMAL_ORDER.concat(LOOT_SHINY_ORDER);' in cfg
      and sorted(os.listdir(os.path.join(ROOT, 'assets', 'sprites', 'nb2'))) == sorted(['player.png', 'marcus.png', 'bron.png', 'alderic.png', 'sylvia.png', 'snooze.png', 'armor_head.png', 'armor_body.png', 'armor_legs.png', 'armor_feet.png']))


# ============================================================
# 로컬 서버
# ============================================================
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/index.html'

errors, fails, statuses = [], [], []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 900})
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('response', lambda r: (statuses.append((r.status, r.url)), fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None))
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))
    shot = lambda n: page.screenshot(path=f'{SHOTS}/{n}.png')

    def fresh():
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(650)
        page.click('#btn-new'); page.wait_for_timeout(350)
        if page.is_visible('#confirm-new-yes'):
            page.click('#confirm-new-yes'); page.wait_for_timeout(350)
        ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(200)

    def expand_modal():
        ev("(() => { const box = document.querySelector('.modal-box'); box.style.height = 'auto'; box.style.maxHeight = '96%'; })()")
        page.wait_for_timeout(120)

    def reset_modal():
        ev("(() => { const box = document.querySelector('.modal-box'); box.style.height = ''; box.style.maxHeight = ''; })()")
        page.wait_for_timeout(80)

    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1100)
    check('G1. 로컬 HTTP 200 · 타이틀 「모험의 숲 RPG 0.2v」 · 콘솔 에러 0',
          resp.status == 200 and page.title() == '모험의 숲 RPG 0.2v' and errors == [], (resp.status, page.title(), errors[:2]))

    # ============================================================
    # B. 수학 검증 — 브라우저 안 CFG.Enhance 실측
    # ============================================================
    fresh()
    M = json.loads(ev("""JSON.stringify((() => {
      const C = SL.CFG, E = C.Enhance, F = C.Fmt, r = {};
      r.atkAll = []; r.hpAll = []; r.ratio = [];
      for (let n = 0; n <= 30; n++) { r.atkAll.push(E.atkGrowth(n)); r.hpAll.push(E.hpGrowth(n)); }
      r.sample = [1, 5, 10, 15, 20, 25, 30].map(n => [n, E.hpGrowth(n), F.fixed1(E.hpGrowth(n))]);
      r.atkSampleDisp = [1, 5, 10, 15, 20, 25, 30].map(n => F.fixed1(E.atkGrowth(n)));
      r.helm = [1, 5, 10, 15, 20, 25, 30].map(n => E.addHp(10, n));
      r.pants = [1, 5, 10, 15, 20, 25, 30].map(n => E.addHp(20, n));
      r.vest = [1, 5, 10, 15, 20, 25, 30].map(n => E.addHp(30, n));
      r.helmD = r.helm.map(v => F.fixed1(v)); r.pantsD = r.pants.map(v => F.fixed1(v)); r.vestD = r.vest.map(v => F.fixed1(v));
      r.zero = [E.hpGrowth(0), E.addHp(10, 0), E.addHp(30, 0)];
      r.over = [E.hpGrowth(31), E.addHp(30, 31)];
      r.formulaOk = [1, 7, 13, 19, 26, 30].every(n => Math.abs(E.addHp(30, n) - 30 * (1 + E.atkGrowth(n) / 100)) < 1e-9);
      r.lv1 = C.statsAt(1); r.lv15 = C.statsAt(15); r.lv10 = C.statsAt(10);
      r.move = [1, 5, 10, 15, 20, 25, 30].map(n => E.moveGrowth(n));
      r.crit = [1, 5, 10, 15, 20, 25, 30].map(n => E.critGrowth(n));
      r.burn = [1, 5, 10, 15, 20, 25, 30].map(n => E.burnGrowth(n));
      r.freeze = [1, 5, 10, 15, 20, 25, 30].map(n => E.freezeGrowth(n));
      r.shield = [1, 5, 10, 15, 20, 25, 30].map(n => E.shieldGrowth(n));
      r.stun = [1, 10, 30].map(n => E.stunGrowth(n));
      r.prob10 = [E.successRate(10), E.failRate(10), E.destroyRate(10)];
      r.prob30 = [E.successRate(30), E.failRate(30), E.destroyRate(30)];
      r.cost = [E.stoneCost(1, 1), E.stoneCost(15, 3), E.stoneCost(30, 5)];
      r.need = [1, 6, 11, 16, 21, 26, 30].map(t => C.PROTECT.need(t));
      r.armorBase = { helmet: C.ARMORS.helmet.addHp, vest: C.ARMORS.vest.addHp, pants: C.ARMORS.pants.addHp };
      return r; })())"""))

    check('B1. 추가 HP 증가율 == 추가 공격력 증가율 (전 31단계 0~+30 완전 동일) · +1 8 · +5 50 · +10 125 · +15 255 · +20 500 · +25 900 · +30 1505 · 표시 8.0/50.0/125.0/255.0/500.0/900.0/1505.0',
          M['hpAll'] == M['atkAll'] and M['hpAll'][1:] == [8, 17, 27, 38, 50, 63, 77, 92, 108, 125, 145, 168, 194, 223, 255, 294, 338, 387, 441, 500, 566, 639, 719, 806, 900, 1003, 1115, 1236, 1366, 1505]
          and [s[1] for s in M['sample']] == [8, 50, 125, 255, 500, 900, 1505]
          and [s[2] for s in M['sample']] == ['8.0', '50.0', '125.0', '255.0', '500.0', '900.0', '1505.0']
          and M['atkSampleDisp'] == ['8.0', '50.0', '125.0', '255.0', '500.0', '900.0', '1505.0'], M['sample'])
    check('B2. 보호구 기본 추가 HP — 안전모 10 · 작업복 바지 20 · 안전제일 조끼 30 (보호구 기본값 유지) · +0 강화 = 기본 추가 HP 그대로',
          M['armorBase'] == {'helmet': 10, 'vest': 30, 'pants': 20} and M['zero'] == [0, 10, 30], M['zero'])
    check('B3. 안전모(기본 +10) +1 10.8 · +5 15.0 · +10 22.5 · +15 35.5 · +20 60.0 · +25 100.0 · +30 160.5',
          all(abs(a - e) < 1e-9 for a, e in zip(M['helm'], [10.8, 15.0, 22.5, 35.5, 60.0, 100.0, 160.5]))
          and M['helmD'] == ['10.8', '15.0', '22.5', '35.5', '60.0', '100.0', '160.5'], (M['helm'], M['helmD']))
    check('B4. 작업복 바지(기본 +20) +1 21.6 · +5 30.0 · +10 45.0 · +15 71.0 · +20 120.0 · +25 200.0 · +30 321.0',
          all(abs(a - e) < 1e-9 for a, e in zip(M['pants'], [21.6, 30.0, 45.0, 71.0, 120.0, 200.0, 321.0]))
          and M['pantsD'] == ['21.6', '30.0', '45.0', '71.0', '120.0', '200.0', '321.0'], (M['pants'], M['pantsD']))
    check('B5. 안전제일 조끼(기본 +30) +1 32.4 · +5 45.0 · +10 67.5 · +15 106.5 · +20 180.0 · +25 300.0 · +30 481.5',
          all(abs(a - e) < 1e-9 for a, e in zip(M['vest'], [32.4, 45.0, 67.5, 106.5, 180.0, 300.0, 481.5]))
          and M['vestD'] == ['32.4', '45.0', '67.5', '106.5', '180.0', '300.0', '481.5'], (M['vest'], M['vestD']))
    check('B6. 공식 base × (1 + 누적 증가율/100) — 전 구간 · +30 초과는 +30 값 유지(클램프) · +0 = 기본값',
          M['formulaOk'] is True and M['over'] == [1505, 481.5] and M['zero'][0] == 0, (M['formulaOk'], M['over']))
    check('B7. 캐릭터 기본 HP 곡선 불변 — Lv1 100 · Lv10 226 · Lv15 331 (추가 HP 는 보호구 기본 추가 HP 에만 곱함)',
          M['lv1']['hp'] == 100 and M['lv10']['hp'] == 226 and M['lv15']['hp'] == 331, (M['lv1']['hp'], M['lv10']['hp'], M['lv15']['hp']))
    check('B8. 다른 강화 곡선 회귀 0 — 이동속도/치명타 [0.1,0.7,1.9,3.6,5.8,8.5,11.7] · 화상 [0.1,0.6,1.45,2.55,3.9,5.5,7.35] · 빙화 +30 5.01 · 보호막 +30 14.7 · 기절 +30 3.675',
          all(abs(a - e) < 1e-9 for a, e in zip(M['move'], [0.1, 0.7, 1.9, 3.6, 5.8, 8.5, 11.7])) and M['move'] == M['crit']
          and all(abs(a - e) < 1e-9 for a, e in zip(M['burn'], [0.1, 0.6, 1.45, 2.55, 3.9, 5.5, 7.35]))
          and abs(M['freeze'][-1] - 5.01) < 1e-9 and abs(M['shield'][-1] - 14.7) < 1e-9 and abs(M['stun'][-1] - 3.675) < 1e-9,
          (M['move'][-1], M['burn'][-1], M['freeze'][-1], M['shield'][-1]))
    check('B9. 확률표·강화석·방지권 규칙 그대로 — +10 50/45/5 · +30 5/60/35 · 강화석 ★+1 1개 · ★★★+15 63개 · ★★★★+30 585개 · 방지권 필요 [0,1,2,3,4,5,5]',
          M['prob10'] == [50, 45, 5] and M['prob30'] == [5, 60, 35] and M['cost'] == [1, 63, 585]
          and M['need'] == [0, 1, 2, 3, 4, 5, 5], (M['prob10'], M['cost'], M['need']))

    # ============================================================
    # C. 강화 UI — 보호구 강화창 비교 표시
    # ============================================================
    ev("""(() => { const E = __SLIME__.Engine; const s = E.getState();
      s.weapons.length = 0; s.player.equippedUid = null;
      const h = E.debug.grantArmor('helmet'); E.debug.setEnhArmor(h.uid, 29);
      const v = E.debug.grantArmor('vest'); E.debug.setEnhArmor(v.uid, 29);
      const p = E.debug.grantArmor('pants'); E.debug.setEnhArmor(p.uid, 29);
      s.stones.common = 500; s.items.protect_1 = 5; E.save(); E.debug.warp('town', 218);
      window.__ah = h.uid; window.__av = v.uid; window.__ap = p.uid; })()""")
    page.wait_for_timeout(250)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(220)
    page.click('#forge-type-armor'); page.wait_for_timeout(220)
    picks_sub = page.locator('#forge-armor-list .enh-pick-sub').all_inner_texts()
    check('C1. 보호구 강화 목록 — 안전제일 조끼 +29 「몸통 · 강화 +29 · 추가 HP +439.8 (+1366.0%)」 (장비창 값 형식 = 추가 공격력 「추가 ATK +값 (+증가율%)」 와 동일)',
          any('몸통 · 강화 +29 · 추가 HP +439.8 (+1366.0%)' == t for t in picks_sub), picks_sub)
    page.locator('#forge-armor-list .enh-pick').nth(1).click(); page.wait_for_timeout(180)
    page.click('#btn-pick-go'); page.wait_for_timeout(240)
    acomp = page.inner_text('#enh-compare')
    akeys = json.loads(ev("JSON.stringify([...document.querySelectorAll('#enh-compare .enh-cmp-line')].map(e => e.dataset.stat))"))
    check('C2. 안전제일 조끼 +29 강화창 — 현재 「추가 HP 증가율 +1366.0%」 → 다음(+30) 「추가 HP 증가율 +1505.0%」 · hp 2줄 · 추가 공격력 강화와 같은 형식',
          ('현재 강화 : +29' == page.inner_text('#enh-cur')) and ('추가 HP 증가율 +1366.0%' in acomp) and ('추가 HP 증가율 +1505.0%' in acomp)
          and akeys == ['hp', 'hp'] and acomp.count('추가 HP 증가율') == 2 and '이동속도' not in acomp and '치명타' not in acomp
          and all(k in acomp for k in ['현재 효과', '다음 강화 효과 (+30)']), (acomp.replace('\n', ' / '), akeys))
    expand_modal()
    shot('r14s_enhance_armor_hp_ui')
    reset_modal()

    # 강화 성공 결과 안내 (조끼 +29 → +30)
    enh_before = st()
    v_enh0 = next(a for a in enh_before['armors'] if a['uid'] == ev("window.__av"))['enh']
    ev("window.__rnd = Math.random; Math.random = () => 0.001")
    page.click('#btn-do-enhance'); page.wait_for_timeout(1100)
    banner = page.inner_text('#enh-banner') if page.locator('#enh-banner').count() else ''
    page.wait_for_timeout(1700)
    ev("Math.random = window.__rnd")
    sv = st()
    v_after = next(a for a in sv['armors'] if a['uid'] == ev("window.__av"))
    check('C3. 조끼 +29 → +30 강화 성공 안내 — 「강화 성공!」 · 「안전제일 조끼 ★ +29 → +30」 · 「추가 HP 증가율 +1505.0%」 · 최대 강화 +30 유지',
          v_enh0 == 29 and v_after['enh'] == 30 and banner.replace('\r', '').split('\n') == ['강화 성공!', '안전제일 조끼 ★ +29 → +30', '추가 HP 증가율 +1505.0%'],
          (v_enh0, v_after['enh'], banner.replace('\n', ' | ')))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(150)

    # 안전모 +29 → +30 강화창 · 작업복 바지 +29 → +30 강화창
    def open_armor_forge(uid):
        ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(220)
        page.click('#forge-type-armor'); page.wait_for_timeout(200)
        page.locator('#forge-armor-list .enh-pick[data-pick-uid="' + str(uid) + '"]').click(); page.wait_for_timeout(160)
        page.click('#btn-pick-go'); page.wait_for_timeout(220)
        return page.inner_text('#enh-compare')

    hcomp = open_armor_forge(ev("window.__ah"))
    hcur = page.inner_text('#enh-cur')
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    pcomp = open_armor_forge(ev("window.__ap"))
    pcur = page.inner_text('#enh-cur')
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    check('C4. 안전모 +29 강화창 「현재 강화 : +29」 「추가 HP 증가율 +1366.0%」 → 「+1505.0%」 · 작업복 바지 +29 강화창 「추가 이동속도」 없이 「추가 HP 증가율 +1366.0%」 → 「+1505.0%」',
          hcur == '현재 강화 : +29' and '추가 HP 증가율 +1366.0%' in hcomp and '추가 HP 증가율 +1505.0%' in hcomp
          and pcur == '현재 강화 : +29' and '추가 HP 증가율 +1366.0%' in pcomp and '추가 HP 증가율 +1505.0%' in pcomp,
          (hcur, hcomp.replace('\n', ' / '), pcur, pcomp.replace('\n', ' / ')))

    # +1 · +5 · +10 · +15 · +20 · +25 각 강화창 대표값 (안전제일 조끼)
    ladder = {}
    for n in [1, 5, 10, 15, 20, 25]:
        ev(f"__SLIME__.Engine.debug.setEnhArmor(window.__av, {n - 1}); __SLIME__.Engine.save();")
        page.wait_for_timeout(80)
        ladder[n - 1] = open_armor_forge(ev("window.__av")).replace('\n', ' / ')
        ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)
    exp_cur = {1: '+0.0%', 5: '+38.0%', 10: '+108.0%', 15: '+223.0%', 20: '+441.0%', 25: '+806.0%'}
    exp_nxt = {1: '+8.0%', 5: '+50.0%', 10: '+125.0%', 15: '+255.0%', 20: '+500.0%', 25: '+900.0%'}
    ok_lad = all((f'추가 HP 증가율 {exp_cur[n]}' in ladder[n - 1] and f'추가 HP 증가율 {exp_nxt[n]}' in ladder[n - 1]
                  and f'다음 강화 효과 (+{n})' in ladder[n - 1]) for n in exp_cur)
    check('C5. 조끼 +0/+4/+9/+14/+19/+24 강화창 현재→다음 — +1 0.0→8.0 · +5 38.0→50.0 · +10 108.0→125.0 · +15 223.0→255.0 · +20 441.0→500.0 · +25 806.0→900.0 (무기 +9 108.0→125.0 과 같은 숫자)',
          ok_lad, {n: ladder[n - 1] for n in [1, 10, 20]})

    # 장비창 상세(현재/다음) · 상태(Z) 창 장착 효과 — 조끼 +30
    ev("(() => { const E = __SLIME__.Engine; E.debug.setEnhArmor(window.__av, 30); E.setEquipArmor(window.__av); E.save(); })()")
    page.wait_for_timeout(160)
    ev("__SLIME__.UI.openEquipment()"); page.wait_for_timeout(200)
    page.click('#eq-tab-armor'); page.wait_for_timeout(200)
    page.click('[data-armor-slot="body"]'); page.wait_for_timeout(220)
    eq_detail = ''
    if page.locator('#eq-armor-list .eq-caret').count():
        page.locator('#eq-armor-list .eq-caret').first.click(); page.wait_for_timeout(200)
        eq_detail = page.locator('#eq-armor-list .eq-detail').first.inner_text()
    eq_sub = page.locator('#eq-armor-list .eq-row').first.inner_text()
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(150)
    ev("__SLIME__.UI.openStatus()"); page.wait_for_timeout(250)
    status_txt = page.inner_text('#status-armors')
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(150)
    check('C6. 장비창 상세(조끼 +30) — 「추가 HP 증가율 +1505.0%」 · 「다음 강화(+31)」 없음(최대) · 상태(Z) 창 장착 보호구 — 「추가 HP +481.5 (+1505.0%)」 (추가 공격력 「추가 ATK +값 (+X%)」 와 같은 형식)',
          '추가 HP 증가율 +1505.0%' in eq_detail and '다음 강화' not in eq_detail
          and '추가 HP +481.5 (+1505.0%)' in status_txt and '안전제일 조끼 ★' in status_txt,
          (eq_detail.replace('\n', ' / '), status_txt.replace('\n', ' / ')[:120], eq_sub.replace('\n', ' / ')[:80]))

    # 무기 강화창 회귀 — 막대기 +9 「추가 공격력 증가율 +108.0% → +125.0%」 그대로
    ev("""(() => { const E = __SLIME__.Engine; const w = E.debug.giveStick(); E.debug.setEnh(w.uid, 9);
      const s = E.getState(); s.stones.common = 100; E.save(); E.setEquip(w.uid); window.__w = w.uid; })()""")
    page.wait_for_timeout(160)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(220)
    page.click('#forge-type-weapon'); page.wait_for_timeout(200)
    page.click('[data-pick-uid]'); page.wait_for_timeout(140)
    page.click('#btn-pick-go'); page.wait_for_timeout(220)
    wcomp = page.inner_text('#enh-compare')
    wkeys = json.loads(ev("JSON.stringify([...document.querySelectorAll('#enh-compare .enh-cmp-line')].map(e => e.dataset.stat))"))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    check('C7. 무기(막대기 +9) 강화창 그대로 — 「추가 공격력 증가율 +108.0%」 → 「+125.0%」 · atk 2줄 · 추가 HP 없음 (두 강화창 문구 형식 동일)',
          '추가 공격력 증가율 +108.0%' in wcomp and '추가 공격력 증가율 +125.0%' in wcomp and wkeys == ['atk', 'atk'] and '추가 HP' not in wcomp,
          wcomp.replace('\n', ' / '))

    # ============================================================
    # D. 최대 HP 반영 — 안전모 +10 · 조끼 +30 · 바지 +30
    # ============================================================
    R = json.loads(ev("""JSON.stringify((() => { const C = SL.CFG, E = __SLIME__.Engine; const s = E.getState();
      s.weapons.length = 0; s.player.equippedUid = null; s.armors.length = 0; s.player.armor = { head: null, body: null, legs: null, feet: null };
      s.player.lv = 1; s.player.hp = 100; E.save();
      const h = E.debug.grantArmor('helmet'); E.debug.setEnhArmor(h.uid, 10); E.setEquipArmor(h.uid);
      const v = E.debug.grantArmor('vest'); E.debug.setEnhArmor(v.uid, 30); E.setEquipArmor(v.uid);
      const p = E.debug.grantArmor('pants'); E.debug.setEnhArmor(p.uid, 30); E.setEquipArmor(p.uid);
      const sn = E.debug.grantArmor('sneakers'); E.debug.setEnhArmor(sn.uid, 30); E.setEquipArmor(sn.uid);
      const lv1 = E.playerStats();
      s.player.lv = 15; E.save(); const lv15 = E.playerStats();
      return { lv1: { hpMax: lv1.hpMax, baseHp: lv1.baseHp, addHp: lv1.armorAddHp, movePct: lv1.movePct }, lv15: { hpMax: lv15.hpMax, baseHp: lv15.baseHp, addHp: lv15.armorAddHp },
               base1: C.statsAt(1).hp, base15: C.statsAt(15).hp }; })())"""))
    check('D1. Lv1 장착(안전모+10 · 조끼+30 · 바지+30) — 추가 HP 22.5 + 481.5 + 321.0 = 825.0 · 최대 HP = 기본 HP 100 + 825.0 = 925.0 · 기본 HP 에 곱하지 않음',
          abs(R['lv1']['addHp'] - 825.0) < 1e-9 and abs(R['lv1']['hpMax'] - 925.0) < 1e-9 and R['lv1']['baseHp'] == 100 and R['base1'] == 100
          and abs(R['lv1']['movePct'] - 16.7) < 1e-9, R['lv1'])
    check('D2. Lv15 장착 — 기본 HP 331 그대로(강화로 곱하지 않음) + 추가 HP 825.0 = 최대 HP 1156.0 · 이동속도 곡선 영향 없음',
          R['lv15']['baseHp'] == 331 and abs(R['lv15']['addHp'] - 825.0) < 1e-9 and abs(R['lv15']['hpMax'] - 1156.0) < 1e-9 and R['base15'] == 331,
          R['lv15'])

    # ============================================================
    # E. 회귀 0 — NB2 · 퀘스트 보상 · 마을 · 자동 로그아웃 · 전리품
    # ============================================================
    reg = json.loads(ev("""JSON.stringify((() => { const C = SL.CFG, A = SL.Art.NB2; const q = C.MAIN_QUESTS || [];
      const q6 = q.find(x => x.id === 'm6'), q7 = q.find(x => x.id === 'm7');
      return { nb: { all: A.allReady(), keys: A.keys, armor: A.armorKeys.map(s => A.layerReady(s)), W: A.W, H: A.H, AX: A.AX, FOOT: A.FOOT_ROW },
               q6: q6 && q6.reward, q6l: q6 && q6.rewardLabel, q7: q7 && q7.reward, q7l: q7 && q7.rewardLabel,
               townW: C.MAPS.town.w, loot: C.LOOT_ORDER, away: SL.UI.awayGuard.AWAY_LOGOUT_MS,
               armorDesc: [C.ARMORS.helmet.desc, C.ARMORS.vest.desc, C.ARMORS.pants.desc] }; })())"""))
    check('E1. NB2 회귀 0 — 6인 + 보호구 4장 로드 완료 · 43×57 · AX 19 · FOOT_ROW 56',
          reg['nb']['all'] is True and reg['nb']['keys'] == ['player', 'marcus', 'bron', 'alderic', 'sylvia', 'snooze']
          and reg['nb']['armor'] == [True, True, True, True] and reg['nb']['W'] == 43 and reg['nb']['H'] == 57 and reg['nb']['AX'] == 19 and reg['nb']['FOOT'] == 56, reg['nb'])
    check('E2. 메인 퀘스트 보상 회귀 0 — m6 강화석 교환 { common: 2 } 「일반 강화석 ★ ×2」 · m7 무기 강화 { common: 3 } 「일반 강화석 ★ ×3」',
          reg['q6'] == {'stones': {'common': 2}} and reg['q6l'] == '일반 강화석 ★ ×2'
          and reg['q7'] == {'stones': {'common': 3}} and reg['q7l'] == '일반 강화석 ★ ×3', (reg['q6'], reg['q6l'], reg['q7'], reg['q7l']))
    check('E3. 기존 유지 — 640px 마을 · 전리품 정렬(일반 4 → 빛나는 4) · 10분 자동 로그아웃(600000) · 보호구 설명 「추가 HP 10/30/20」 그대로',
          reg['townW'] == 640 and reg['loot'] == ['slime_green', 'slime_yellow', 'slime_red', 'slime_black', 'shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black']
          and reg['away'] == 600000 and all(d.startswith('추가 HP ') for d in reg['armorDesc']), (reg['townW'], reg['away'], reg['armorDesc']))

    # ============================================================
    # F. 콘솔 · 요청 · 스크린샷
    # ============================================================
    check('F1. 콘솔 에러 0 · 페이지 에러 0', errors == [], errors[:3])
    check('F2. 실패 요청 0 · HTTP 4xx/5xx 0', fails == [] and all(s < 400 for s, _ in statuses), fails[:3])
    check('F3. 스크린샷 저장 r14s_enhance_armor_hp_ui.png (> 1800 bytes)',
          os.path.isfile(f'{SHOTS}/r14s_enhance_armor_hp_ui.png') and os.path.getsize(f'{SHOTS}/r14s_enhance_armor_hp_ui.png') > 1800,
          os.path.getsize(f'{SHOTS}/r14s_enhance_armor_hp_ui.png') if os.path.isfile(f'{SHOTS}/r14s_enhance_armor_hp_ui.png') else 'missing')
    b.close()

passed = sum(1 for _, ok, _ in results if ok)
print(f'\n==== {passed} / {len(results)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:600]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round14s.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
