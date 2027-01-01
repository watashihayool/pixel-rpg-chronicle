#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2026-12-29 라운드 14p 강화 개편 회귀 검증 (?v=20261229s 기준 · 14s 추가 HP 곡선 통일 — 추가 공격력과 같은 ATK_CUM — 후에도 강화 개편 100% 보존)
「대규모 업데이트 3 : 강화 시스템 전면 개편」 (1~16절) 전체 수학·UI·흐름·기존 기능 보존

 A. 정적 검사: ?v=20261229s 10곳 · 0.2v · README 14p·14q·14r·14s 기록 · 소스 상수
 B. 명세서 1~16절 수학 검증 (확률표 합 100% · 강화석 소모량 표×등급 배율 · 방지권 · 무기/보호구/이동속도/치명타/
    화상/기절/빙화/맹독/보호막 +30 예시값 · 상한 80%/30% · 소수점 첫째 자리 반올림 표시)
 C. 강화 UI·흐름: 무기(막대기 +9) 화면 · 결과 안내 4종(성공/실패/파괴/파괴 방지) · 방지권 낮은 등급 우선 소모·파괴 시에만 차감
    · 보호구(안전제일 조끼 +29) 화면 · 미보유 능력치 미표시 · 최대 +30 · 필수 스크린샷 2장
 D. 스탯 반영: 막대기 +30 추가 공격력 80.25 (캐릭터 기본 ATK 제외) · 보호구 HP/이동속도 · 치명타 500%·상한 30%
 E. 기존 기능 보존: 640 마을·NPC 5인·drawChibi 복원·전리품 정렬·10분 자동 로그아웃·BGM 2곡·실비아 문구·HP=0 사망 방어·보호구 외형 토글
 F. 콘솔·요청 점검 · 스크린샷 파일 확인
"""
import functools, http.server, os, socketserver, threading, json, sys
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
VER = '?v=20270101g'
results = []


def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))


# ============================================================
# 0. 정적 파일 검사
# ============================================================
index_html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
js_src = {f: open(os.path.join(ROOT, 'js', f), encoding='utf-8').read() for f in sorted(os.listdir(os.path.join(ROOT, 'js'))) if f.endswith('.js')}
cfg = js_src['config.js']; eng = js_src['engine.js']; ui = js_src['ui.js']; world = js_src['world.js']
readme = open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read()

check('A1. index.html 캐시 쿼리 ?v=20270101e 10곳 · 이전 s/r/q/p/o 0곳 · 타이틀 0.2v',
      index_html.count(VER) == 10 and '?v=20261229s' not in index_html and '?v=20261229r' not in index_html and '?v=20261229q' not in index_html and '?v=20261229p' not in index_html and '?v=20261229o' not in index_html and '<title>모험의 숲 RPG 0.2v</title>' in index_html,
      index_html.count(VER))
check('A2. config.js — 강화석 소모량 표 STONE_COST(+1..+30) · 등급 배율 GRADE_MULT(1/2/3/5/8) · ATK_STEP/ATK_CUM · SHIELD_CAP 80',
      'const STONE_COST = [0,' in cfg and 'const GRADE_MULT = { 1: 1, 2: 2, 3: 3, 4: 5, 5: 8 };' in cfg
      and 'const ATK_STEP = [0,' in cfg and 'const ATK_CUM = [0];' in cfg and 'const SHIELD_CAP = 80;' in cfg
      and '105, 117];' in cfg and '130, 139];' in cfg)
check('A3. config.js — 기절 곡선 first 0.05/step 0.005 · 지속시간 0.02/0.001 · 표시 헬퍼 round1/fixed1 · 강화석 설명 무기·보호구',
      "stun:   { first: 0.05, step: 0.005" in cfg and 'n * 0.02 + 0.001 * n * (n - 1) / 2' in cfg
      and 'round1(v)' in cfg and 'fixed1(v)' in cfg and '무기·보호구 강화에 사용할 수 있다.' in cfg)
check('A4. ui.js — 강화 확률 소수점 첫째 자리 표시(fprob1) · 등급 배율 소모량 · 최대 강화 시 방지권 상자 숨김',
      'function fprob1(v) { return CFG.Fmt.fixed1(v); }' in ui and "fprob1(ps) + '%" in ui and "fprob1(pf) + '%" in ui and "fprob1(pd) + '%" in ui
      and 'CFG.Enhance.gradeMult(m)' in ui and 'if (canDestroy) {' in ui and 'n <= CFG.Enhance.MAX ? CFG.PROTECT.need(n) : 0' in ui)
check('A5. engine.js — 화상 ATK 20% 감소(monAtkOf) · 기절 지속시간 강화값 반영(stunDur) · 무기 ATK 표시 반올림 · 등급 배율 소모량',
      'function monAtkOf(r, base)' in eng and 'CFG.STATUS_RULES.burnAtkCut' in eng and 'stunDur' in eng
      and 'CFG.Fmt.fixed1(CFG.Enhance.weaponAtk(' in eng and 'CFG.Enhance.gradeMult(CFG.weaponStars(def))' in eng)
check('A6. README 라운드 14p 기록(유지) · 14q 복원 기록 · 14r NB2 기록 · 강화 시스템 전면 개편 내용',
      '라운드 14p' in readme and '?v=20261229p' in readme and '대규모 업데이트 3' in readme and 'STONE_COST' in readme
      and '라운드 14q' in readme and '?v=20261229q' in readme and 'drawChibi' in readme
      and '라운드 14r' in readme and '?v=20261229r' in readme and 'Nano Banana 2' in readme
      and '라운드 14s' in readme and '?v=20261229s' in readme and '추가 HP 증가율' in readme)
check('A7. 기존 기능 정적 보존 — 실비아 기본 문구 · 강화창 기본 정렬 rarity · AWAY_LOGOUT_MS 10분 · BGM 2곡 · btn-talk 없음 · HERO underwear',
      "greet: ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?']" in world
      and "bye: '방문해 주셔서 감사합니다! 또 오세요~'" in world
      and "forgeSort = 'rarity';" in ui and 'const AWAY_LOGOUT_MS = 10 * 60 * 1000;' in ui
      and sorted(os.listdir(os.path.join(ROOT, 'assets', 'audio'))) == ['bgm_green_spring_village.mp3', 'bgm_king_slime_boss.mp3']
      and 'btn-talk' not in index_html and 'btn-talk' not in ui and 'underwear: true,' in js_src['art.js'])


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

errors, fails, statuses, reqs = [], [], [], []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 900})
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('request', lambda r: reqs.append(r.url))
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
    # B. 명세서 1~16절 수학 검증 (브라우저 안 CFG.Enhance 실측)
    # ============================================================
    fresh()
    M = json.loads(ev("""JSON.stringify((() => {
      const C = SL.CFG, E = C.Enhance, F = C.Fmt, r = {};
      r.max = E.MAX;
      r.probs = []; for (let n = 1; n <= 30; n++) r.probs.push([n, E.successRate(n), E.failRate(n), E.destroyRate(n)]);
      r.atk = []; for (let n = 1; n <= 30; n++) r.atk.push(E.atkGrowth(n));
      r.atkStep = E.ATK_STEP.slice(1);
      r.stick = [0, 5, 10, 15, 20, 25, 30].map(n => E.weaponAtk(5, n));
      r.stickDisp = [0, 5, 10, 15, 20, 25, 30].map(n => F.fixed1(E.weaponAtk(5, n)));
      r.hpG = [1, 5, 10, 15, 20, 25, 30].map(n => E.hpGrowth(n));
      r.hpDisp = [1, 5, 10, 15, 20, 25, 30].map(n => F.fixed1(E.hpGrowth(n)));
      r.helm30 = E.addHp(10, 30); r.vest30 = E.addHp(30, 30); r.pants30 = E.addHp(20, 30);
      r.hpEx = [E.addHp(10, 30), E.addHp(30, 30), E.addHp(20, 30)].map(v => F.fixed1(v));
      r.moveG = [1, 5, 10, 15, 20, 25, 30].map(n => E.moveGrowth(n));
      r.critG = [1, 5, 10, 15, 20, 25, 30].map(n => E.critGrowth(n));
      r.sneak30 = E.moveSpeedPct(5, 30); r.sneakDisp = F.fixed1(E.moveSpeedPct(5, 30));
      r.critFund = [C.PLAYER.critMult, C.PLAYER.critCap, E.critPct(0, 30), E.critPct(20, 30), E.critPct(25, 30)];
      r.burnG = [1, 5, 10, 15, 20, 25, 30].map(n => E.burnGrowth(n));
      r.poisonG = [1, 5, 10, 15, 20, 25, 30].map(n => E.poisonGrowth(n));
      r.bpDisp = [1, 5, 10, 15, 20, 25, 30].map(n => F.fixed1(E.burnGrowth(n)));
      r.stunG = [1, 10, 30].map(n => E.stunGrowth(n));
      r.stunD = [E.stunDuration(1, 1), E.stunDuration(1, 30)];
      r.freezeG = [1, 5, 10, 15, 20, 25, 30].map(n => E.freezeGrowth(n));
      r.freezeDisp = [1, 5, 10, 15, 20, 25, 30].map(n => F.fixed1(E.freezeGrowth(n)));
      r.shieldG = [1, 5, 10, 15, 20, 25, 30].map(n => E.shieldGrowth(n));
      r.shield30 = E.shieldPct(20, 30); r.shieldCap = E.shieldPct(75, 30); r.shieldCap2 = E.shieldPct(0, 30);
      r.rules = C.STATUS_RULES;
      r.cost = E.STONE_COST.slice(1);
      r.mult = [1, 2, 3, 4, 5].map(s => E.gradeMult(s));
      r.costRare15 = E.stoneCost(15, E.gradeMult(3)); r.costLegend30 = E.stoneCost(30, E.gradeMult(5));
      r.costRare30 = E.stoneCost(30, E.gradeMult(3)); r.costEpic12 = E.stoneCost(12, E.gradeMult(4));
      r.costTableMult = []; for (let n = 1; n <= 30; n++) r.costTableMult.push([E.stoneCost(n, 1), E.stoneCost(n, 2), E.stoneCost(n, 3), E.stoneCost(n, 5), E.stoneCost(n, 8)]);
      r.oob = [E.successRate(0), E.successRate(31), E.destroyRate(0), E.stoneCost(0, 1), E.stoneCost(31, 1)];
      r.need = [1, 5, 6, 10, 11, 15, 16, 20, 21, 25, 26, 30].map(t => C.PROTECT.need(t));
      r.applic = [C.PROTECT.applicable('protect_1', 1), C.PROTECT.applicable('protect_1', 2), C.PROTECT.applicable('protect_3', 1), C.PROTECT.applicable('protect_3', 3), C.PROTECT.applicable('protect_5', 3), C.PROTECT.applicable('protect_5', 5)];
      r.takeLow = C.PROTECT.take({ protect_1: 1, protect_2: 2, protect_3: 5 }, 1, 2);
      r.takeLow2 = C.PROTECT.take({ protect_1: 0, protect_2: 2, protect_3: 5 }, 1, 3);
      r.takeShort = C.PROTECT.take({ protect_1: 1, protect_2: 2 }, 1, 4);
      r.takeHighOnLow = C.PROTECT.take({ protect_3: 2 }, 1, 2);
      r.takeLowOnHigh = C.PROTECT.take({ protect_1: 5 }, 3, 2);
      return r; })())"""))

    check('B1. 최대 강화 +30 · 확률표 +1~+30 모든 행 합 100% · +1~+5 안전 100/0/0 · +6 90/9/1 · +10 50/45/5 · +20 20/60/20 · +30 5/60/35',
          M['max'] == 30 and len(M['probs']) == 30 and all(abs(a + b + c - 100) < 1e-9 for _, a, b, c in M['probs'])
          and all(M['probs'][i][1:] == [100, 0, 0] for i in range(5))
          and M['probs'][5][1:] == [90, 9, 1] and M['probs'][9][1:] == [50, 45, 5] and M['probs'][19][1:] == [20, 60, 20] and M['probs'][29][1:] == [5, 60, 35],
          M['probs'][9])
    check('B2. 고강화·최종 구간 확률 — +11 47/46.5/6.5 · +15 35/52.5/12.5 · +21 18.5/60/21.5 · +25 12.5/60/27.5 · +29 6.5/60/33.5',
          M['probs'][10][1:] == [47, 46.5, 6.5] and M['probs'][14][1:] == [35, 52.5, 12.5] and M['probs'][20][1:] == [18.5, 60, 21.5]
          and M['probs'][24][1:] == [12.5, 60, 27.5] and M['probs'][28][1:] == [6.5, 60, 33.5])
    check('B3. 강화석 기본 수량표 +1~+30 (1..10 → 12,14,16,18,21,24,27,30,34,38 → 43,48,54,60,67,75,84,94,105,117)',
          M['cost'] == [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 21, 24, 27, 30, 34, 38, 43, 48, 54, 60, 67, 75, 84, 94, 105, 117], M['cost'][-5:])
    check('B4. 등급 배율 ★×1 ★★×2 ★★★×3 ★★★★×5 ★★★★★×8 · ★★★ +15 = 63 · ★★★★★ +30 = 936 · ★★★ +30 = 351 · ★★★★ +12 = 70 · 전 30단계×5등급 = 표×배율',
          M['mult'] == [1, 2, 3, 5, 8] and M['costRare15'] == 63 and M['costLegend30'] == 936 and M['costRare30'] == 351 and M['costEpic12'] == 70
          and all(row == [M['cost'][i], M['cost'][i] * 2, M['cost'][i] * 3, M['cost'][i] * 5, M['cost'][i] * 8] for i, row in enumerate(M['costTableMult'])),
          (M['costRare15'], M['costLegend30']))
    check('B5. 범위 밖 값 0 — successRate(0/31)=0 · destroyRate(0)=0 · stoneCost(0/31)=0',
          M['oob'] == [0, 0, 0, 0, 0], M['oob'])
    check('B6. 방지권 필요 장수 +1~5 0 · +6~10 1 · +11~15 2 · +16~20 3 · +21~25 4 · +26~30 5',
          M['need'] == [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5], M['need'])
    check('B7. 방지권 등급 규칙 — 상위 등급은 하위 장비 보호 가능(★★★→★/★★/★★★, ★★★★★→★★★, ✕ ★→★★) · 가장 낮은 등급부터 소모 · 부족 시 null',
          M['applic'] == [True, False, True, True, True, True]
          and M['takeLow'] == ['protect_1', 'protect_2'] and M['takeLow2'] == ['protect_2', 'protect_2', 'protect_3']
          and M['takeShort'] is None and M['takeHighOnLow'] == ['protect_3', 'protect_3'] and M['takeLowOnHigh'] is None,
          (M['takeLow'], M['takeLow2'], M['takeShort']))
    check('B8. 무기 추가 공격력 증가율 누적표 +1 8% ~ +30 1505% 전 30단계 · 증가폭 8,9,10..17,20,23..139',
          M['atk'] == [8, 17, 27, 38, 50, 63, 77, 92, 108, 125, 145, 168, 194, 223, 255, 294, 338, 387, 441, 500, 566, 639, 719, 806, 900, 1003, 1115, 1236, 1366, 1505]
          and M['atkStep'] == [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 20, 23, 26, 29, 32, 39, 44, 49, 54, 59, 66, 73, 80, 87, 94, 103, 112, 121, 130, 139], M['atk'][-3:])
    check('B9. 막대기(기본 추가 공격력 +5) 예시 — +0 5.0 · +5 7.5 · +10 11.25 · +15 17.75 · +20 30.0 · +25 50.0 · +30 80.25 · 표시(14t 항상 내림) 5.0/7.5/11.2/17.7/30.0/50.0/80.2',
          all(abs(a - e) < 1e-9 for a, e in zip(M['stick'], [5.0, 7.5, 11.25, 17.75, 30.0, 50.0, 80.25]))
          and M['stickDisp'] == ['5.0', '7.5', '11.2', '17.7', '30.0', '50.0', '80.2'], (M['stick'], M['stickDisp']))
    check('B10. (14s) 추가 HP 증가율 = 추가 공격력 증가율과 같은 곡선 — +1 8 · +5 50 · +10 125 · +15 255 · +20 500 · +25 900 · +30 1505 · 표시 8.0/50.0/125.0/255.0/500.0/900.0/1505.0',
          all(abs(a - e) < 1e-9 for a, e in zip(M['hpG'], [8, 50, 125, 255, 500, 900, 1505]))
          and M['hpDisp'] == ['8.0', '50.0', '125.0', '255.0', '500.0', '900.0', '1505.0']
          and M['hpG'] == [M['atk'][i - 1] for i in [1, 5, 10, 15, 20, 25, 30]], M['hpDisp'])
    check('B11. (14s) 보호구 +30 — 안전모 160.5 · 안전제일 조끼 481.5 · 작업복 바지 321.0 (기본 추가 HP × (1 + 1505/100))',
          abs(M['helm30'] - 160.5) < 1e-9 and abs(M['vest30'] - 481.5) < 1e-9 and abs(M['pants30'] - 321.0) < 1e-9
          and M['hpEx'] == ['160.5', '481.5', '321.0'], M['hpEx'])
    check('B12. 추가 이동속도 +1 0.1 ~ +30 11.7 · 치명타 확률 동일 곡선 · 낡은 운동화 +30 16.7%',
          all(abs(a - e) < 1e-9 for a, e in zip(M['moveG'], [0.1, 0.7, 1.9, 3.6, 5.8, 8.5, 11.7]))
          and M['moveG'] == M['critG'] and abs(M['sneak30'] - 16.7) < 1e-9 and M['sneakDisp'] == '16.7', (M['sneak30'],))
    check('B13. 치명타 — 피해 500% 고정 · 확률만 증가(기본 0→+30 11.7%p) · 최종 상한 30% (기본 20→30, 25→30)',
          M['critFund'] == [5, 30, 11.7, 30, 30], M['critFund'])
    check('B14. 화상·맹독(동일 곡선) +1 0.1 · +5 0.6 · +10 1.45 · +15 2.55 · +20 3.9 · +25 5.5 · +30 7.35 · 표시(14t 내림) 0.1/0.6/1.4/2.5/3.9/5.5/7.3 (맹독=화상 전 단계 동일)',
          all(abs(a - e) < 1e-9 for a, e in zip(M['burnG'], [0.1, 0.6, 1.45, 2.55, 3.9, 5.5, 7.35]))
          and M['burnG'] == M['poisonG'] and M['bpDisp'] == ['0.1', '0.6', '1.4', '2.5', '3.9', '5.5', '7.3'], M['bpDisp'])
    check('B15. 화상/맹독 기본 효과 고정 — 화상 4%/초·5초·ATK 20% 감소 · 맹독 3%/초·10초 · 중첩 없음·지속시간 갱신·서로 다른 상태 동시 적용',
          abs(M['rules']['burnPctPerSec'] - 0.04) < 1e-9 and M['rules']['burnSeconds'] == 5 and abs(M['rules']['burnAtkCut'] - 0.20) < 1e-9
          and abs(M['rules']['poisonPctPerSec'] - 0.03) < 1e-9 and M['rules']['poisonSeconds'] == 10 and M['rules']['stack'] is False)
    check('B16. 기절 — 발동 확률 +1 0.05 · +10 0.725 · +30 3.675%p · 지속시간(기본 1초) +1 1.02 · +30 2.035초',
          all(abs(a - e) < 1e-9 for a, e in zip(M['stunG'], [0.05, 0.725, 3.675]))
          and abs(M['stunD'][0] - 1.02) < 1e-9 and abs(M['stunD'][1] - 2.035) < 1e-9, (M['stunG'], M['stunD']))
    check('B17. 빙화 — +1 0.08 · +5 0.46 · +10 1.07 · +15 1.83 · +20 2.74 · +25 3.8 · +30 5.01%p · 표시(14t 내림) 0.0/0.4/1.0/1.8/2.7/3.8/5.0 · 기본 3초·이후 33% 약화 고정',
          all(abs(a - e) < 1e-9 for a, e in zip(M['freezeG'], [0.08, 0.46, 1.07, 1.83, 2.74, 3.8, 5.01]))
          and M['freezeDisp'] == ['0.0', '0.4', '1.0', '1.8', '2.7', '3.8', '5.0']
          and M['rules']['freezeLockSec'] == 3 and abs(M['rules']['freezeSlowPct'] - 0.33) < 1e-9, M['freezeDisp'])
    check('B18. 보호막 — +1 0.2 · +5 1.2 · +10 2.9 · +15 5.1 · +20 7.8 · +25 11.0 · +30 14.7%p · 기본 20% +30 = 34.7% · 최종 상한 80%',
          all(abs(a - e) < 1e-9 for a, e in zip(M['shieldG'], [0.2, 1.2, 2.9, 5.1, 7.8, 11.0, 14.7]))
          and abs(M['shield30'] - 34.7) < 1e-9 and M['shieldCap'] == 80 and M['shieldCap2'] == 14.7, (M['shield30'], M['shieldCap']))

    # ============================================================
    # C. 강화 UI · 흐름 (무기 막대기 +9)
    # ============================================================
    ev("""(() => { const E = __SLIME__.Engine; const w = E.debug.giveStick(); E.debug.setEnh(w.uid, 9);
      const s = E.getState(); s.stones.common = 15; s.items.protect_1 = 3; E.save(); E.debug.warp('town', 218); window.__w1 = w.uid; })()""")
    page.wait_for_timeout(250)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(220)
    root_ok = page.locator('#forge-type-weapon').count() == 1 and page.locator('#forge-type-armor').count() == 1
    page.click('#forge-type-weapon'); page.wait_for_timeout(200)
    picks_w = page.locator('#forge-weapon-list .enh-pick').count()
    sorts = page.locator('#forge-sorts [data-sort]').all_inner_texts()
    rarity_on = ev("document.querySelector('#forge-sorts [data-sort=rarity]').classList.contains('on')")
    check('C1. 대장간 [강화] — 무기 강화 / 보호구 강화 별도 목록 · 무기 목록 막대기 1개 · 기본 정렬 등급순(rarity on)',
          root_ok and picks_w == 1 and sorts == ['등급순', '강화순', '획득순'] and rarity_on is True, (root_ok, picks_w, sorts))
    page.click('[data-pick-uid]'); page.wait_for_timeout(140)
    page.click('#btn-pick-go'); page.wait_for_timeout(220)
    comp = page.inner_text('#enh-compare')
    prob = page.inner_text('.m-enhgrid')
    mats = page.locator('#enh2-stone').text_content()
    prot = page.inner_text('#enh2-protect-box')
    stat_keys = json.loads(ev("JSON.stringify([...document.querySelectorAll('#enh-compare .enh-cmp-line')].map(e => e.dataset.stat))"))
    check('C2. 무기(막대기 +9) 강화창 — 「막대기 ★」 · 「현재 강화 : +9」 · 현재 「추가 공격력 증가율 +108.0%」 → 다음(+10) 「+125.0%」',
          page.inner_text('#enh-title') == '막대기 ★' and page.inner_text('#enh-cur') == '현재 강화 : +9'
          and '추가 공격력 증가율 +108.0%' in comp and '추가 공격력 증가율 +125.0%' in comp, comp.replace('\n', ' / '))
    check('C3. 무기 강화창 — 보유한 능력치만(추가 공격력 증가율 1종, 현재+다음 = atk 2줄) · 화상/기절/빙화/맹독/흡혈/치명타 미표시',
          stat_keys == ['atk', 'atk'] and all(k not in comp for k in ['화상', '기절', '빙화', '맹독', '흡혈', '치명타', '추가 HP', '이동속도']), stat_keys)
    check('C4. 강화 확률(+10 목표) — 성공 : 50.0% · 실패 : 45.0% · 파괴 : 5.0%',
          all(k in prob for k in ['성공 :', '실패 :', '파괴 :', '50.0%', '45.0%', '5.0%']), prob.replace('\n', ' '))
    check('C5. 강화 재료 — 필요 강화석 : 10개(+10 표 값) · 보유 강화석 : 15개 · 일반 강화석 ★ · [파괴 방지권 사용] 체크박스(보유 3장 · 필요 1장) · [강화하기] 활성',
          '필요 강화석 : 10개' in mats and '보유 강화석 : 15개' in mats and page.locator('#enh-protect').count() == 1
          and '파괴 방지권 사용' in prot and '보유 3장 · 필요 1장' in prot
          and page.locator('#btn-do-enhance').inner_text() == '강화하기' and page.locator('#btn-do-enhance').is_enabled(), mats)
    expand_modal()
    shot('r14p_enhance_weapon_ui')
    reset_modal()

    # 결과 4종: 성공 → 실패 → 파괴(방지권 없음) → 방지
    ev("window.__rnd = Math.random; Math.random = () => 0.01")
    page.click('#btn-do-enhance'); page.wait_for_timeout(1000)
    b_succ = page.inner_text('#enh-banner')
    page.wait_for_timeout(1500)
    s1 = st()
    check('C6. 성공 안내 — 「강화 성공!」 / 「막대기 ★ +9 → +10」 / 「추가 공격력 증가율 +125.0%」 · +10 · 강화석 15→5 · 방지권 미소모(3장)',
          b_succ.replace('\r', '') == '강화 성공!\n막대기 ★ +9 → +10\n추가 공격력 증가율 +125.0%'
          and next(w for w in s1['weapons'] if w['uid'] == ev("window.__w1"))['enh'] == 10
          and s1['stones']['common'] == 5 and s1['items']['protect_1'] == 3, (b_succ.replace('\n', ' | '), s1['stones'].get('common')))

    # +10 → +11 (성공 47 / 실패 46.5 / 파괴 6.5) · 필요 12개 → 강화석 20개 보충
    ev("__SLIME__.Engine.debug.grantStone('common', 20)"); page.wait_for_timeout(150)
    page.click('.enh2-stone-btn.on'); page.wait_for_timeout(160)   # 강화석 보충 후 화면 갱신(선택된 강화석 버튼 재클릭)
    ev("Math.random = () => 0.60")   # [53.5, 100) 실패
    page.click('#btn-do-enhance'); page.wait_for_timeout(1000)
    b_fail = page.inner_text('#enh-banner')
    page.wait_for_timeout(1500)
    s2 = st()
    check('C7. 실패 안내 — 「강화 실패...」 / 「강화 단계가 유지됩니다.」 · +10 유지 · 강화석 25→13 · 방지권 미소모(3장)',
          b_fail == '강화 실패...\n강화 단계가 유지됩니다.' and next(w for w in s2['weapons'] if w['uid'] == ev("window.__w1"))['enh'] == 10
          and s2['stones']['common'] == 13 and s2['items']['protect_1'] == 3, (b_fail.replace('\n', ' | '), s2['stones'].get('common')))
    check('C8. +11 목표 확률 표시(실패 후 화면) — 성공 47.0% · 실패 46.5% · 파괴 6.5% · 필요 강화석 12개',
          all(k in page.inner_text('.m-enhgrid') for k in ['47.0%', '46.5%', '6.5%']) and '필요 강화석 : 12개' in page.locator('#enh2-stone').text_content(),
          page.inner_text('.m-enhgrid').replace('\n', ' '))

    ev("Math.random = () => 0.50")   # [47, 53.5) 파괴
    page.click('#btn-do-enhance'); page.wait_for_timeout(1000)
    b_dest = page.inner_text('#enh-banner')
    page.wait_for_timeout(1600)
    s3 = st()
    check('C9. 파괴 안내(방지권 미사용) — 「강화 실패...」 / 「장비가 파괴되었습니다.」 · 무기 제거 · 강화석 13→1',
          b_dest == '강화 실패...\n장비가 파괴되었습니다.' and len(s3['weapons']) == 0 and s3['stones']['common'] == 1, (b_dest.replace('\n', ' | '), len(s3['weapons'])))
    ev("Math.random = window.__rnd")

    # 방지권: +10 → +11 (필요 2장) · ★ 1장 + ★★ 2장 → 낮은 등급부터 ['protect_1','protect_2'] 소모
    ev("""(() => { const E = __SLIME__.Engine; const w = E.debug.giveStick(); E.debug.setEnh(w.uid, 10);
      const s = E.getState(); s.stones.common = 50; s.items.protect_1 = 1; s.items.protect_2 = 2; E.save(); E.setEquip(w.uid); window.__w2 = w.uid; })()""")
    page.wait_for_timeout(150)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(200)
    page.click('#forge-type-weapon'); page.wait_for_timeout(180)
    page.click('[data-pick-uid]'); page.wait_for_timeout(120)
    page.click('#btn-pick-go'); page.wait_for_timeout(200)
    prot2 = page.inner_text('#enh2-protect-box')
    page.check('#enh-protect'); page.wait_for_timeout(160)
    prot2b = page.inner_text('#enh2-protect-box')
    check('C10. 방지권 상자(★ 장비 · +11 목표) — 보유 3장 · 필요 2장 → 체크 시 「소모 예정 : 2장」 · 성공·실패 시 미소모 안내',          '보유 3장 · 필요 2장' in prot2 and '소모 예정 : 2장' in prot2b and '성공·실패 시 미소모' in prot2b, prot2b.replace('\n', ' / '))
    ev("Math.random = () => 0.50")   # 파괴 구간
    page.click('#btn-do-enhance'); page.wait_for_timeout(1000)
    b_prot = page.inner_text('#enh-banner')
    page.wait_for_timeout(1600)
    s4 = st()
    w2 = next((w for w in s4['weapons'] if w['uid'] == ev("window.__w2")), None)
    check('C11. 파괴 방지 안내 — 「강화 실패...」 / 「파괴 방지권이 사용되어 장비가 보존되었습니다.」 / 「강화 단계는 유지됩니다.」 · +10 보존 · 방지권 ★ 1장 + ★★ 1장(낮은 등급 우선) 소모 → ★ 0 · ★★ 1 · 강화석 50→38',
          b_prot == '강화 실패...\n파괴 방지권이 사용되어 장비가 보존되었습니다.\n강화 단계는 유지됩니다.'
          and w2 is not None and w2['enh'] == 10 and s4['items']['protect_1'] == 0 and s4['items']['protect_2'] == 1 and s4['stones']['common'] == 38,
          (b_prot.replace('\n', ' | '), s4['items'].get('protect_1'), s4['items'].get('protect_2'), s4['stones'].get('common'), w2))
    # 같은 화면에서 방지권 여유를 보충(★★ 3장) 후 성공(체크 유지): 성공 시 방지권 미소모 · +11
    ev("__SLIME__.Engine.debug.grantItem('protect_2', 2)"); page.wait_for_timeout(120)
    page.uncheck('#enh-protect'); page.wait_for_timeout(160)
    page.check('#enh-protect'); page.wait_for_timeout(160)
    ev("Math.random = () => 0.01")
    page.click('#btn-do-enhance'); page.wait_for_timeout(1000)
    page.wait_for_timeout(1600)
    s5 = st()
    w2b = next((w for w in s5['weapons'] if w['uid'] == ev("window.__w2")), None)
    check('C12. 성공 시 방지권 미소모 — +11 · ★★ 3장 그대로 · ★ 0 · 강화석 38→26',
          w2b is not None and w2b['enh'] == 11 and s5['items']['protect_2'] == 3 and s5['items']['protect_1'] == 0 and s5['stones']['common'] == 26,
          (w2b and w2b['enh'], s5['items'].get('protect_2'), s5['stones'].get('common')))
    # +12 목표(필요 2장)인데 ★★ 1장뿐 → 체크하면 부족 안내 · 체크 상태에선 강화 불가
    ev("Math.random = window.__rnd")
    ev("__SLIME__.Engine.getState().items.protect_2 = 1; __SLIME__.Engine.save();")
    page.uncheck('#enh-protect'); page.wait_for_timeout(160)
    page.check('#enh-protect'); page.wait_for_timeout(160)
    prot3 = page.inner_text('#enh2-protect-box')
    btn_dis = page.locator('#btn-do-enhance').is_disabled()
    check('C13. 방지권 부족(+12 목표 필요 2장 · 보유 1장) — 「보유 1장 · 필요 2장」 · 체크 상태에서 [강화하기] 비활성 + 부족 안내',
          '보유 1장 · 필요 2장' in prot3 and btn_dis is True and '적용 가능한 방지권이 부족합니다' in prot3, (prot3.replace('\n', ' / '), btn_dis))
    # 부족한 상태에서 체크박스 해제 → 방지권 없이 강화 가능 · 실패 확정 roll로 방지권 미소모 확인
    page.uncheck('#enh-protect'); page.wait_for_timeout(160)
    ev("Math.random = () => 0.80")   # +12: 성공 44, 파괴 8 → [52, 100) 실패
    page.click('#btn-do-enhance'); page.wait_for_timeout(1000)
    page.wait_for_timeout(1600)
    s6 = st()
    w2c = next((w for w in s6['weapons'] if w['uid'] == ev("window.__w2")), None)
    check('C14. 방지권 해제 후 실패 — +11 유지 · ★★ 1장 그대로 · 강화석 26→12 (실패 시에도 방지권 미소모)',
          w2c is not None and w2c['enh'] == 11 and s6['items']['protect_2'] == 1 and s6['stones']['common'] == 12,
          (w2c and w2c['enh'], s6['items'].get('protect_2'), s6['stones'].get('common')))
    ev("Math.random = window.__rnd")

    # 방지권 부족 시 강화 자체 거부 (엔진 직접 호출) — 강화석 미소모
    insuf = json.loads(ev("""JSON.stringify((() => { const E = __SLIME__.Engine; const s = E.getState(); const w = s.weapons.find(x => x.uid === window.__w2);
      E.debug.setEnh(w.uid, 11); s.stones.common = 30; s.items.protect_1 = 0; s.items.protect_2 = 1; E.save();
      const r = E.enhanceEquipment('weapon', w.uid, 'common', { protect: true });
      const s2 = E.getState(); return { r, stones: s2.stones.common, p1: s2.items.protect_1, p2: s2.items.protect_2, enh: s2.weapons.find(x => x.uid === w.uid).enh }; })())"""))
    check('C15. 방지권 필요 수량 미달 — enhanceEquipment 거부(reason protect · 필요 2 · 보유 1) · 강화석 30 유지 · 방지권·단계 변동 없음',
          insuf['r']['ok'] is False and insuf['r']['reason'] == 'protect' and insuf['r']['need'] == 2 and insuf['r']['have'] == 1
          and insuf['stones'] == 30 and insuf['p2'] == 1 and insuf['enh'] == 11, insuf)

    # ---- 보호구 강화 UI (안전제일 조끼 +29 → +30) ----
    ev("__SLIME__.UI.closeModal()")
    ev("""(() => { const E = __SLIME__.Engine; const s = E.getState(); s.weapons.length = 0; s.player.equippedUid = null;
      const a = E.debug.grantArmor('vest'); E.debug.setEnhArmor(a.uid, 29);
      s.stones.common = 120; s.items.protect_1 = 5; s.items.protect_2 = 0; s.items.protect_3 = 0; s.items.protect_4 = 0; s.items.protect_5 = 0; E.save(); E.debug.warp('town', 218); window.__av = a.uid; })()""")
    page.wait_for_timeout(200)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(220)
    page.click('#forge-type-armor'); page.wait_for_timeout(200)
    picks_a = page.locator('#forge-armor-list .enh-pick').count()
    page.locator('#forge-armor-list .enh-pick').first.click(); page.wait_for_timeout(140)
    page.click('#btn-pick-go'); page.wait_for_timeout(220)
    acomp = page.inner_text('#enh-compare')
    aprob = page.inner_text('.m-enhgrid')
    amats = page.locator('#enh2-stone').text_content()
    aprot = page.inner_text('#enh2-protect-box')
    akeys = json.loads(ev("JSON.stringify([...document.querySelectorAll('#enh-compare .enh-cmp-line')].map(e => e.dataset.stat))"))
    check('C16. (14s) 보호구(안전제일 조끼 +29) 강화창 — 「안전제일 조끼 ★」 · 「현재 강화 : +29」 · 현재 「추가 HP 증가율 +1366.0%」 → 다음(+30) 「추가 HP 증가율 +1505.0%」 (추가 공격력 강화와 같은 형식)',
          picks_a >= 1 and page.inner_text('#enh-title') == '안전제일 조끼 ★' and page.inner_text('#enh-cur') == '현재 강화 : +29'
          and '추가 HP 증가율 +1366.0%' in acomp and '추가 HP 증가율 +1505.0%' in acomp
          and '추가 ATK' not in acomp and acomp.count('추가 HP 증가율') == 2, acomp.replace('\n', ' / '))
    check('C17. 보호구 강화창 — 보유 능력치만(hp 2줄) · 이동속도/치명타/화상 등 미보유 미표시 · 확률 5.0% / 60.0% / 35.0% · 필요 117개 · 보유 120개 · 방지권 보유 5장 · 필요 5장',
          akeys == ['hp', 'hp'] and '이동속도' not in acomp and '치명타' not in acomp
          and all(k in aprob for k in ['5.0%', '60.0%', '35.0%'])
          and '필요 강화석 : 117개' in amats and '보유 강화석 : 120개' in amats
          and '보유 5장 · 필요 5장' in aprot, (akeys, aprob.replace('\n', ' '), amats))
    expand_modal()
    shot('r14p_enhance_armor_ui')
    reset_modal()

    # 보유 능력치만 표시 — 운동화(이동속도만) · 안전모(HP만) · 바지(HP만)
    L = json.loads(ev("""JSON.stringify((() => { const C = SL.CFG;
      const sn = C.equipStatLines('armor', C.ARMORS.sneakers, 29).map(l => [l.key, l.curText, l.nextText]);
      const sn30 = C.equipStatLines('armor', C.ARMORS.sneakers, 30).map(l => l.curText);
      const he = C.equipStatLines('armor', C.ARMORS.helmet, 30).map(l => [l.key, l.curText]);
      const pa = C.equipStatLines('armor', C.ARMORS.pants, 30).map(l => [l.key, l.curText]);
      const st30 = C.equipStatLines('weapon', C.WEAPONS.STICK, 30).map(l => [l.key, l.curText]);
      const st1 = C.equipStatLines('weapon', C.WEAPONS.STICK, 1).map(l => l.curText);
      return { sn, sn30, he, pa, st30, st1 }; })())"""))
    check('C18. (14s) 장비별 보유 능력치만 — 낡은 운동화 「추가 이동속도 +16.0% → +16.7%」(move 1종) · 안전모 +30 「추가 HP 증가율 +1505.0%」 · 작업복 바지 +30 「추가 HP 증가율 +1505.0%」 (추가 공격력 강화와 같은 형식)',
          L['sn'] == [['move', '추가 이동속도 +16.0%', '추가 이동속도 +16.7%']] and L['sn30'] == ['추가 이동속도 +16.7%']
          and L['he'] == [['hp', '추가 HP 증가율 +1505.0%']] and L['pa'] == [['hp', '추가 HP 증가율 +1505.0%']], (L['sn'], L['he'], L['pa']))
    check('C19. 무기 표시 — 막대기 +1 「추가 공격력 증가율 +8.0%」 · +30 「+1505.0%」 · 무기 능력치 1종만',
          L['st1'] == ['추가 공격력 증가율 +8.0%'] and L['st30'] == [['atk', '추가 공격력 증가율 +1505.0%']], (L['st1'], L['st30']))

    # ============================================================
    # D. 스탯 반영 · 최대 +30 · 치명타 상한
    # ============================================================
    R = json.loads(ev("""JSON.stringify((() => { const C = SL.CFG, E = __SLIME__.Engine; const s = E.getState();
      s.weapons.length = 0; s.armors.length = 0; s.player.equippedUid = null; s.player.armor = { head: null, body: null, legs: null, feet: null };
      s.player.lv = 1; s.player.hp = 100; E.save();
      const w = E.debug.giveStick(); E.debug.setEnh(w.uid, 30); E.setEquip(w.uid);
      const p1 = E.playerStats(); const disp = E.weaponAtkDisplay(w);
      const r1 = E.enhanceEquipment('weapon', w.uid, 'common', { protect: true });
      // 치명타: 기본 25% (weapon stats) + +30 11.7%p → 상한 30% · 치명 피해 500%
      const wc = E.debug.giveStick(); E.debug.setEnh(wc.uid, 30); E.debug.weaponStats(wc.uid, { critRate: 25 }); E.setEquip(wc.uid);
      const p2 = E.playerStats();
      const wc0 = E.debug.giveStick(); E.debug.weaponStats(wc0.uid, { critRate: 25 }); E.setEquip(wc0.uid);
      const p3 = E.playerStats();
      // 보호구 4종 (조끼 +30 · 운동화 +30 · 안전모 +10 · 바지 +20)
      const h = E.debug.grantArmor('helmet'); E.debug.setEnhArmor(h.uid, 10); E.setEquipArmor(h.uid);
      const v = E.debug.grantArmor('vest'); E.debug.setEnhArmor(v.uid, 30); E.setEquipArmor(v.uid);
      const pa = E.debug.grantArmor('pants'); E.debug.setEnhArmor(pa.uid, 30); E.setEquipArmor(pa.uid);
      const sn = E.debug.grantArmor('sneakers'); E.debug.setEnhArmor(sn.uid, 30); E.setEquipArmor(sn.uid);
      const p4 = E.playerStats(); const base = C.statsAt(1);
      return { p1: [p1.atkBase, p1.weaponAtk, p1.finalAtk], disp, r1, p2: [p2.critRaw, p2.critRate, p2.critMult], p3: p3.critRate,
               p4: { hpMax: p4.hpMax, baseHp: p4.baseHp, addHp: p4.armorAddHp, movePct: p4.movePct }, base }; })())"""))
    check('D1. 막대기 +30 — 추가 공격력 80.25 (5×16.05) · 최종 ATK = 캐릭터 기본 ATK 10 + 80.25 = 90.25 (기본 ATK 에 곱하지 않음) · 표시(14t 내림) 80.2',
          abs(R['p1'][1] - 80.25) < 1e-9 and abs(R['p1'][2] - (R['base']['atk'] + 80.25)) < 1e-9 and R['p1'][0] == R['base']['atk'] and R['disp'] == '80.2', (R['p1'], R['disp']))
    check('D2. +30 최대 강화에서 강화 시도 불가(reason max)', R['r1']['ok'] is False and R['r1']['reason'] == 'max', R['r1'])
    check('D3. 치명타 — 기본 25% + 강화 11.7%p → 최종 상한 30% · 강화 0이면 25% · 치명타 피해 500%(×5) 고정',
          R['p2'][1] == 30 and R['p2'][2] == 5 and R['p3'] == 25, (R['p2'], R['p3']))
    exp_add = 10 * 2.25 + 30 * 16.05 + 20 * 16.05
    check('D4. (14s) 보호구 반영 — 추가 HP 22.5(안전모 +10) + 481.5(조끼 +30) + 321.0(바지 +30) = 825.0 · 최대 HP 925.0 · 이동속도 5 + 11.7 = 16.7%',
          abs(R['p4']['addHp'] - exp_add) < 1e-9 and abs(R['p4']['hpMax'] - (100 + exp_add)) < 1e-9 and abs(R['p4']['movePct'] - 16.7) < 1e-9, R['p4'])

    # ============================================================
    # E. 기존 기능 보존 (라운드 14o 기능 그대로)
    # ============================================================
    fresh()
    s0 = st()
    w_rt = json.loads(ev("JSON.stringify({ w: SL.CFG.MAPS.town.w, xs: SL.World.MAP_DATA.town.npcs.map(id => SL.World.NPCS[id].x), portal: SL.World.MAP_DATA.town.portals, spr: typeof SL.Art.SPR, chibi: typeof SL.Art.drawChibi })"))
    check('E1. 새 모험 시작 → 초록샘 마을 x=44 · 마을 폭 640 · NPC 5인 [118,218,336,432,562] · 1-1 초원 포탈 유지',
          s0['map'] == 'town' and abs(s0['x'] - 44) < 0.5 and w_rt['w'] == 640 and w_rt['xs'] == [118, 218, 336, 432, 562]
          and w_rt['portal'] == [{'side': 'right', 'to': 'meadow', 'label': '1-1 초원 →'}], (s0['map'], s0['x'], w_rt['xs']))
    check('E2. 14q/14r 캐릭터 유지 — SPR 맵 제거 · drawChibi(16×28 폴백) 함수 존재 · drawPlayer armor 인자 유지 · NB2 맵 로드',
          w_rt['spr'] == 'undefined' and w_rt['chibi'] == 'function'
          and 'function drawPlayer(ctx, P, t, hasWeapon, attackAnim, skillAnim, hurtAnim, invulnBlink, camX, pal, armor) {' in js_src['art.js'],
          (w_rt['spr'], w_rt['chibi']))
    loot = json.loads(ev("JSON.stringify({ order: SL.CFG.LOOT_ORDER, normal: SL.CFG.LOOT_NORMAL_ORDER, shiny: SL.CFG.LOOT_SHINY_ORDER })"))
    check('E3. 전리품 정렬 유지 — 일반 전리품 4종 전체가 먼저 → 빛나는 전리품 4종이 뒤',
          loot['order'] == ['slime_green', 'slime_yellow', 'slime_red', 'slime_black', 'shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black']
          and loot['normal'] == ['slime_green', 'slime_yellow', 'slime_red', 'slime_black'] and loot['shiny'] == ['shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black'], loot['order'])
    ag = json.loads(ev("JSON.stringify({ ms: __SLIME__.UI.awayGuard.AWAY_LOGOUT_MS, fn: typeof __SLIME__.UI.autoLogoutToTitle, r: __SLIME__.UI.autoLogoutToTitle(), screen: __SLIME__.UI.screen() })"))
    check('E4. 10분 이탈 자동 로그아웃 유지 — AWAY_LOGOUT_MS 600000 · 게임 중 autoLogoutToTitle() true → 타이틀 복귀',
          ag['ms'] == 600000 and ag['r'] is True and ag['screen'] == 'title', ag)
    # 타이틀로 돌아갔으니 이어하기
    page.click('#btn-continue'); page.wait_for_timeout(500)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(200)
    bgm = json.loads(ev("JSON.stringify(SL.Audio.getBgmState())"))
    check('E5. BGM 2곡 유지 — 마을 village 재생 · boss 등록 · 실비아 기본 문구 유지',
          bgm['track'] == 'village' and bgm['playing'] is True and bgm['files']['village'].endswith('assets/audio/bgm_green_spring_village.mp3')
          and bgm['files']['boss'].endswith('assets/audio/bgm_king_slime_boss.mp3')
          and json.loads(ev("JSON.stringify(SL.World.NPCS.potion_merchant.greet)")) == ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?']
          and ev("SL.World.NPCS.potion_merchant.bye") == '방문해 주셔서 감사합니다! 또 오세요~', (bgm['track'], bgm['playing']))
    # 보호구 외형 토글 (스탯 불변)
    hid = json.loads(ev("""JSON.stringify((() => { const E = SL.Engine; ['helmet','vest','pants','sneakers'].forEach(k => { const a = E.debug.grantArmor(k); E.setEquipArmor(a.uid); });
      const E2 = E, H = E2.armorVisuals ? E2.armorVisuals() : null; const st0 = E2.playerStats();
      E2.toggleEquipHidden('helmet'); const st1 = E2.playerStats(); const v = E2.armorVisuals();
      E2.toggleEquipHidden('helmet'); return { keys: Object.keys(H).map(k => !!H[k]), hidHead: v.head === null, other: [!!v.body, !!v.legs, !!v.feet], s0: [st0.hpMax, st0.movePct], s1: [st1.hpMax, st1.movePct] }; })())"""))
    check('E6. 보호구 4종 외형 토글 유지 — 4슬롯 표시 · 머리 숨김 시 head만 null(나머지 3 표시) · 스탯 불변',
          hid['keys'] == [True, True, True, True] and hid['hidHead'] is True and hid['other'] == [True, True, True] and hid['s0'] == hid['s1'], hid)
    # HP=0 사망 방어 + 부활(초록샘 마을 x=44 · HP 100)
    ev("__SLIME__.Engine.debug.warp('swamp', 380)"); page.wait_for_timeout(350)
    errn = len(errors)
    ev("__SLIME__.Engine.debug.setHp(1); __SLIME__.Engine.debug.killPlayer();"); page.wait_for_timeout(250)
    sE = st()
    ev("JSON.stringify(SL.Engine.debug.advanceDeath(10))"); page.wait_for_timeout(400)
    sF = st()
    check('E7. HP=0 사망 방어 유지 — 사망 진입 · advanceDeath(10) → 초록샘 마을 x=44 부활 · HP 100% = 전체 최대 HP 160(기본 100 + 보호구 추가 HP 10+30+20 · 14t) · 콘솔 에러 0',
          sE['hp'] == 0 and sE['death'] is not None and len(errors) == errn and sF['map'] == 'town' and sF['death'] is None
          and sF['hp'] == 160 and abs(sF['stats']['hpMax'] - 160) < 1e-9 and abs(sF['x'] - 44) < 0.6, (sE['death'] and sE['death']['phase'], sF['map'], round(sF['x'], 1), sF['hp']))

    # ============================================================
    # F. 콘솔 · 요청 · 스크린샷
    # ============================================================
    check('F1. 콘솔 에러 0 · 페이지 에러 0', errors == [], errors[:3])
    check('F2. 실패 요청 0 · HTTP 4xx/5xx 0', fails == [] and all(s < 400 for s, _ in statuses), fails[:3])
    check('F3. 필수 스크린샷 2장 저장 (r14p_enhance_weapon_ui.png · r14p_enhance_armor_ui.png)',
          all(os.path.isfile(f'{SHOTS}/{n}.png') and os.path.getsize(f'{SHOTS}/{n}.png') > 1800 for n in ['r14p_enhance_weapon_ui', 'r14p_enhance_armor_ui']))
    b.close()

passed = sum(1 for _, ok, _ in results if ok)
print(f'\n==== {passed} / {len(results)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:600]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round14p.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
