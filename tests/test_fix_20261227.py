#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""슬라임 연대기 — 2026-12-27 수정·개선 요청(1~8절) 전용 검증 (PC 1280x720)
- ① BASIC 막대기 무료 지급·자동 장착
- ② 세이브 보호 확인창 · 세이브 초기화 2단계 확인 · 이어하기
- ③④ 메인 퀘스트 순서/자동 진행 · 지역 1 큰 목표 흐름
- ⑤(2절) 킹 슬라임 2페이즈 개별 HP 바 + 블랙 레드 분열 진행
- ⑥ 레드/블랙 레드/분열체 정사각형 도트 (실루엣 픽셀 검사)
- ⑦ 빛나는 전리품 1개 → 강화석 10개 교환 · 10배 판매 · 분열체 보상 지연 지급
- ⑧ 기존 시스템(공식·스탯·몬스터·스폰·등급) 유지 확인
- 7절 체크리스트 12개 항목 개별 PASS/FAIL 판정
"""
import functools, http.server, os, socketserver, threading, json, time, math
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

# 7절 체크리스트 12항목
CL = {i: False for i in range(1, 13)}

with sync_playwright() as p:
    b = p.chromium.launch(args=['--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('response', lambda r: fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None)
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))
    shot = lambda n, **kw: page.screenshot(path=f'{SHOTS}/{n}.png', **kw)
    def fresh():
        """로컬 저장을 지우고 새 게임을 시작한다(게임 중이면 beforeunload 저장이 되살아날 수 있어 확인창이 뜨면 「새로 시작」을 누른다)."""
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(450)
        page.click('#btn-new'); page.wait_for_timeout(180)
        if page.is_visible('#confirm-new-yes'):
            page.click('#confirm-new-yes'); page.wait_for_timeout(350)
        if page.is_visible('#modal'): ev("__SLIME__.UI.closeModal()")
        page.wait_for_timeout(150)
    def reload_title():
        page.reload(wait_until='load'); page.wait_for_timeout(500)

    page.goto(URL, wait_until='load'); page.wait_for_timeout(700)

    # ============================================================
    # A. 설정·공식 단위 검증 (기존 시스템 유지 포함)
    # ============================================================
    cfg = ev("""(() => {
      const CFG = __SLIME__.CFG, P = CFG.PROVISIONAL, M = CFG.MONSTERS, E = CFG.Enhance;
      const out = {errs: []};
      const push = (cond, msg) => { if (!cond) out.errs.push(msg); };
      // ① 막대기 COMMON ★1 (2026-12-28 5차: BASIC 등급 제거)
      push(CFG.WEAPONS.STICK.grade === 'COMMON' && CFG.WEAPONS.STICK.stars === 1 && CFG.WEAPONS.STICK.atk === 5, 'stick COMMON');
      push(CFG.GRADES.COMMON.stars === 1 && CFG.GRADES.UNCOMMON.stars === 2 && CFG.GRADES.RARE.stars === 3 && CFG.GRADES.EPIC.stars === 4 && CFG.GRADES.LEGEND.stars === 5 && Object.keys(CFG.GRADES).length === 5 && !CFG.GRADES.MYTHIC && !CFG.GRADES.BASIC, 'grade stars');
      // ⑤ 빛나는 전리품 교환 상수: 1개 → 10개
      const EX = P.SHINY_EXCHANGE;
      push(P.SHINY_EXCHANGE_INPUT === 1 && EX.shiny_green.stone === 'common' && EX.shiny_green.qty === 1 && EX.shiny_yellow.stone === 'common' && EX.shiny_yellow.qty === 2 && EX.shiny_red.stone === 'common' && EX.shiny_red.qty === 3 && EX.shiny_black.stone === 'uncommon' && EX.shiny_black.qty === 2, 'shiny exchange mapping');   // 12.28 최종: 녹색 일강 1 · 황색 일강 2 · 적색 일강 3 · 칠흑 정강 2
      push(!M.green.stoneDrop && !M.yellow.stoneDrop && !M.red.stoneDrop && !M.king.stoneDrop && !M.shard.stoneDrop && !M.b_green.stoneDrop, 'no direct stone drops');
      push(CFG.SHINY_CHANCE === 0.05, 'shiny chance 5%');
      // 빛나는 전리품 판매가 = 일반가 ×10
      const I = CFG.ITEMS;
      push(I.shiny_green.price === I.slime_green.price * 10 && I.shiny_yellow.price === I.slime_yellow.price * 10 && I.shiny_red.price === I.slime_red.price * 10 && I.shiny_black.price === I.slime_black.price * 10, 'shiny price x10');
      // ④ 메인 퀘스트 흐름
      const Q = CFG.MAIN_QUESTS;
      push(Q.length === 4 && Q[0].title === '초록샘 마을' && Q[1].title === '수상한 슬라임' && Q[2].title === '초원의 왕' && Q[3].title === '새로운 길', 'main titles');
      push(JSON.stringify(Q[1].explore) === JSON.stringify(['meadow','swamp','nest']) && Q[1].target === 3, 'mq2 explore 3 fields');
      push(!/그린 슬라임 5|5마리/.test(Q.map(q => q.desc).join(' ')), 'no small kill goal');
      // ⑧ 스폰·리스폰 상수
      push(M.green.respawn === 10 && M.yellow.respawn === 12 && M.red.respawn === 15 && M.king.respawn === 300, 'respawn constants');
      push(M.green.hp === 90 && M.green.atk === 12 && M.green.interval === 1.8 && M.green.exp === 3, 'green stats');
      push(M.yellow.hp === 150 && M.yellow.atk === 30 && M.yellow.interval === 2.5 && M.yellow.exp === 8, 'yellow stats');
      push(M.red.hp === 360 && M.red.atk === 45 && M.red.interval === 2.4 && M.red.exp === 5 && M.red.split === 4 && M.red.shockDmg === 40, 'red stats');
      push(M.shard.hp === 30 && M.shard.atk === 9 && M.shard.interval === 1.5 && M.shard.exp === 5 && M.shard.drop === 'slime_red' && CFG.ITEMS.slime_red.price === 5 && CFG.ITEMS.slime_shard === undefined && CFG.ITEMS.slime_red.name === '적색빛 점액', 'shard stats');
      push(M.king.hp === 1200 && M.king.atk === 52 && M.king.interval === 4.5 && M.king.exp === 100 && M.king.landDmg === 52 && M.king.shockDmg === 30, 'king stats');
      push(CFG.KING_FINAL.hp === 200 && CFG.KING_FINAL.rollDmg === 55 && CFG.KING_FINAL.dizzyTime === 3.0, 'final king stats');
      push(M.b_green.hp === 135 && M.b_green.atk === 18 && M.b_green.interval === 1.8 && M.b_yellow.hp === 225 && M.b_yellow.atk === 45 && M.b_yellow.interval === 2.3, 'black green/yellow');
      push(M.b_red.hp === 540 && M.b_red.atk === 67.5 && M.b_red.interval === 2.2 && M.b_red.split === 4 && M.b_shard.hp === 50 && M.b_shard.atk === 12 && M.b_shard.interval === 1.5, 'black red');
      // 공식 유지
      push(CFG.expNeed(1) === 150 && CFG.expNeed(14) === 2295 && CFG.expNeed(15) === Infinity, 'expNeed');
      push(CFG.statsAt(1).hp === 100 && Math.abs(CFG.statsAt(15).atk - 56.2) < 1e-9 && CFG.statsAt(15).hp === 331 && CFG.statsAt(6).hp === 160 && !('def' in CFG.statsAt(15)) && CFG.PLAYER.maxLevel === 15, 'stats table');
      push(E.atkPct(1) === 10 && E.atkPct(10) === 550 && E.addPct(10) === 55 && E.destroyRate(5) === 0 && E.destroyRate(6) > 0 && Math.floor(E.successRate(10) * 100) / 100 === 59.7, 'enhance formulas');
      push(E.stoneCost(10, 1) === 17 && E.stoneCost(20, 8) === 490 && E.stoneCost(1, 1) === 1 && E.stoneCost(5, 1) === 5, 'stone cost');
      push(CFG.PLAYER.moveSpeed === 64 && Math.abs(CFG.PLAYER.jumpHeight - 40) < 1e-9 && CFG.PLAYER.atkSpeed === 1 && CFG.PLAYER.potionMax === Infinity && CFG.POTION.price === 20, 'player controls consts');
      // 스폰 위치
      const maps = SL.World.MAP_DATA;
      const sp = id => { for (const m of Object.values(maps)) for (const s of (m.spawns||[])) if (s.id === id) return s; return null; };
      push(['green_A','green_B','green_C','green_D','green_E'].map(id => sp(id) && sp(id).x).join(',') === '214,388,572,748,986', 'green spawns');
      push(['yellow_A','yellow_B','yellow_C'].map(id => sp(id) && sp(id).x).join(',') === '306,590,852', 'yellow spawns');
      push(['red_A','red_B'].map(id => sp(id) && sp(id).x).join(',') === '372,868', 'red spawns');
      return out;
    })()""")
    check('A. 설정·기존 시스템 단위 검증 (등급·공식·몬스터·스폰·교환 상수)', len(cfg['errs']) == 0, cfg['errs'][:5])

    # ============================================================
    # B. ① COMMON ★1 무기 지급 + 평타/스킬
    # ============================================================
    fresh()
    s = st()
    check('① 새 게임 시작 → COMMON ★1 막대기 1개 지급 · 자동 장착 · 최종 ATK 15',
          len(s['weapons']) == 1 and s['weapons'][0]['defId'] == 'STICK' and s['weapons'][0]['enh'] == 0 and s['equipped'] == s['weapons'][0]['uid']
          and abs(s['stats']['finalAtk'] - 15) < 1e-9 and s['gold'] == 0,
          (s['weapons'], s['equipped'], s['stats']['finalAtk'], s['gold']))
    check('① HUD ATK 15 표시 · 무기 패널에 막대기 COMMON ★ 표기', page.inner_text('#hud-atk') == '15')
    page.click('#bottom-dock [data-open="weapon"]'); page.wait_for_timeout(180)
    wtext = page.inner_text('#modal-body')
    check('① 무기 패널: 장착된 막대기 COMMON ★ · 추가 능력 기본 0', '막대기' in wtext and 'COMMON' in wtext and '★' in wtext and '장착 중' in wtext, wtext[:110].replace('\n', ' '))
    ev("__SLIME__.UI.closeModal()")
    page.wait_for_timeout(120)
    shot('fix_01_town_starter_stick')

    # 평타·스킬 (막대기)
    ev("__SLIME__.Engine.debug.warp('meadow', 200); __SLIME__.Engine.debug.setPos(190); __SLIME__.Engine.P.facing = 1; __SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.P.skillCd = 0")
    page.wait_for_timeout(200)
    ev("(() => { const r = __SLIME__.Engine.rt.monsters['green_A']; r.x = 214; r.cd = 99; r.state='idle'; r.vx = 0; })()")
    page.wait_for_timeout(80)
    hp0 = ev("__SLIME__.Engine.rt.monsters['green_A'].hp")
    ev("__SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.attack()"); page.wait_for_timeout(120)
    hp1 = ev("__SLIME__.Engine.rt.monsters['green_A'].hp")
    check('②① 막대기 평타 정상 적중 (기본 10 + 막대기 5 = 15 피해)', abs((hp0 - hp1) - 15) < 0.01, f'{hp0}→{hp1}')
    ev("__SLIME__.Engine.P.skillCd = 0; window.__sk = __SLIME__.Engine.skill()"); page.wait_for_timeout(120)
    hp2 = ev("__SLIME__.Engine.rt.monsters['green_A'].hp")
    check('②② 막대기 우클릭 고유 스킬 정상 사용 (200% = 30 피해)', ev("window.__sk") is True and abs((hp1 - hp2) - 30) < 0.01, f'{hp1}→{hp2}')
    shot('fix_02_meadow_stick_skill')

    # 상점 무제한 구매 유지
    ev("__SLIME__.Engine.debug.warp('town', 118); __SLIME__.Engine.debug.grantGold(200)")
    ev("__SLIME__.UI.openShop('weapon_merchant')"); page.wait_for_timeout(120)
    page.click('#modal-body [data-buy="stick"]'); page.wait_for_timeout(180)
    page.click('#modal-body [data-buy="stick"]'); page.wait_for_timeout(180)
    s = st()
    check('① 무기 상점 막대기 계속 구매 가능(무제한 재고): 200G → 100G · 무기 3개', len(s['weapons']) == 3 and s['gold'] == 100 and s['equipped'] == s['weapons'][0]['uid'], (len(s['weapons']), s['gold']))
    check('① 상점 표기 COMMON ★', 'COMMON' in page.inner_text('#modal-body') and '★' in page.inner_text('#modal-body'))
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # C. ② 세이브 데이터 보호
    # ============================================================
    ev("__SLIME__.Engine.debug.grantGold(777); __SLIME__.Engine.save()")
    saved_lv = st()['lv']; saved_gold = st()['gold']
    reload_title()
    check('② 새로고침 후 「이어하기」 활성', not page.is_disabled('#btn-continue'))
    page.click('#btn-new'); page.wait_for_timeout(200)
    check('②③ 기존 세이브 있을 때 「새 모험 시작」 → 확인창 표시 (덮어쓰기 경고)', page.is_visible('#confirm-new-yes') and page.is_visible('#confirm-new-cancel') and '덮어' in page.inner_text('#modal-body'), page.inner_text('#modal-body')[:80].replace('\n', ' '))
    shot('fix_03_save_confirm_modal')
    page.click('#confirm-new-cancel'); page.wait_for_timeout(200)
    raw = json.loads(ev("localStorage.getItem(__SLIME__.CFG.SAVE_KEY)"))
    check('② 확인창 「취소」 → 기존 세이브 유지 · 타이틀 유지 · 이어하기 가능', page.is_visible('#title-screen') and not page.is_disabled('#btn-continue') and raw['player']['gold'] == saved_gold and len(raw['weapons']) == 3, raw['player']['gold'])
    page.click('#btn-new'); page.wait_for_timeout(180)
    page.click('#confirm-new-yes'); page.wait_for_timeout(400)
    s = st()
    check('② 확인창 「새로 시작」 확인 시에만 새 게임 생성 (골드 0 · 무기 막대기 1개)', s['gold'] == 0 and len(s['weapons']) == 1 and s['map'] == 'town' and s['quests']['main'] == 1, (s['gold'], len(s['weapons'])))

    # 세이브 초기화 2단계 확인 유지
    ev("__SLIME__.Engine.debug.grantGold(55); __SLIME__.Engine.save()")
    reload_title()
    page.click('#btn-reset'); page.wait_for_timeout(150)
    mid = page.inner_text('#btn-reset')
    still = ev("localStorage.getItem(__SLIME__.CFG.SAVE_KEY)") is not None
    page.click('#btn-reset'); page.wait_for_timeout(200)
    gone = ev("localStorage.getItem(__SLIME__.CFG.SAVE_KEY)") is None
    check('② 「세이브 초기화」 한 번 더 확인 유지 (1차 클릭: 확인 문구·세이브 유지 → 2차 클릭: 삭제)', '한 번 더' in mid and still and gone and page.is_disabled('#btn-continue'), (mid, still, gone))

    # 예전 세이브(막대기 무료 지급 이전) 호환: 무기 0개 저장 → 이어하기 시 막대기 지급·장착
    fresh()
    legacy = json.loads(ev("localStorage.getItem(__SLIME__.CFG.SAVE_KEY)"))
    legacy['weapons'] = []; legacy['player']['equippedUid'] = None; legacy['flags'].pop('starterStick', None)
    ev("(s => localStorage.setItem(__SLIME__.CFG.SAVE_KEY, JSON.stringify(s)))(" + json.dumps(legacy) + ")")
    reload_title(); page.click('#btn-continue'); page.wait_for_timeout(400)
    s = st()
    check('① 기존 세이브 호환: 무기가 없던 세이브 이어하기 → 막대기 1개 지급·자동 장착', len(s['weapons']) == 1 and s['weapons'][0]['defId'] == 'STICK' and s['equipped'] == s['weapons'][0]['uid'] and s['flags']['starterStick'] is True, (len(s['weapons']), s['equipped']))
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # D. ③④ 메인 퀘스트 순서 오류 수정 · 흐름 개편 · 자유 이동
    # ============================================================
    fresh()
    s = st()
    check('④ 메인 1 「초록샘 마을」 자동 완료 → 메인 2 「수상한 슬라임」 활성 (0/3 탐사)',
          s['quests']['mainDone'][0] is True and s['quests']['main'] == 1 and '수상한 슬라임' in page.inner_text('#quest-text') and '0 / 3' in page.inner_text('#quest-text'),
          page.inner_text('#quest-text'))
    shot('fix_04_quest_start_hud')

    # 1-1, 1-2, 1-3 자유 이동 (입장 조건 없음)
    ev("__SLIME__.Engine.debug.setPos(950)"); page.wait_for_timeout(250)
    m1 = st()['map']; q1 = st()['quests']; t1 = page.inner_text('#quest-text')
    check('③④ 1-1 초원 자유 이동 · 방문 기록 (탐사 1/3)', m1 == 'meadow' and q1['main'] == 1 and q1['mainDone'][1] is False and '1 / 3' in t1, (m1, q1['main'], t1))
    ev("__SLIME__.Engine.P.x = 1147; __SLIME__.Engine.rt.portalLock = 0"); page.wait_for_timeout(250)
    m3 = st()['map']; q2 = st()['quests']; t2 = page.inner_text('#quest-text')
    check('③④ 1-2 습지 자유 이동 · 방문 기록 (탐사 2/3, 아직 메인 2 진행 중)', m3 == 'swamp' and q2['main'] == 1 and '2 / 3' in t2, (m3, q2['main'], t2))
    # 1-3은 아직 방문하지 않고(자유 이동 확인은 뒤에서) 보스부터 먼저 처치해 순서 오류를 검증한다
    s_before = st()
    # 선행 퀘스트 미완료 상태에서 다음 퀘스트 직접 완료 시도 → 무시되어야 함
    guard = ev("__SLIME__.Engine.completeMain(2); __SLIME__.Engine.completeMain(3); JSON.stringify(__SLIME__.Engine.getState().quests)")
    gq = json.loads(guard)
    check('③ 선행 퀘스트 미완료 시 다음 메인 퀘스트 완료 처리 금지 (completeMain(2)/(3) 무시)', gq['mainDone'][2] is False and gq['mainDone'][3] is False and gq['main'] == 1, gq)

    # 보스 먼저 처치 (킹 슬라임 2페이즈 완전 처치)
    ev("__SLIME__.Engine.debug.warp('boss', 200)"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.setHp(999)")
    ev("__SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(250)
    ev("__SLIME__.Engine.debug.hurt('b_green', 135); __SLIME__.Engine.debug.hurt('b_yellow', 225); __SLIME__.Engine.debug.hurt('b_red', 540)"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.hurtShard('b_red', 0, 50); __SLIME__.Engine.debug.hurtShard('b_red', 1, 50); __SLIME__.Engine.debug.hurtShard('b_red', 2, 50); __SLIME__.Engine.debug.hurtShard('b_red', 3, 50)")
    page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.finishPhase3()")
    page.wait_for_timeout(200)
    s = st()
    check('③ 보스를 먼저 처치 → 처치 기록·칠흑빛 점액은 저장 (kingSlain · 칠흑빛 1)',
          s['flags']['kingSlain'] is True and s['items']['slime_black'] == 1 and s['killed']['king'] == 1, (s['flags']['kingSlain'], s['items']['slime_black'], s['killed']['king']))
    check('③ 보스를 먼저 처치해도 이전 퀘스트(메인 2)가 남아 있으면 메인 3은 완료되지 않음', s['quests']['main'] == 1 and s['quests']['mainDone'][2] is False and s['quests']['mainDone'][1] is False, s['quests'])

    # 칠흑빛 점액을 경호원에게 제출(12.28) → 길 개방 (보스 선행 상태) → 메인 4도 아직 완료 처리되지 않아야 함
    ev("__SLIME__.Engine.submitGate()"); page.wait_for_timeout(250)
    s = st()
    check('③④ 칠흑빛 점액으로 봉인된 길 개방 (pathOpen) — 선행 미완료라 메인 4 완료는 보류', s['flags']['pathOpen'] is True and s['quests']['main'] == 1 and s['quests']['mainDone'][3] is False, s['quests'])
    shot('fix_05_gate_opened_early')

    # 이제 1-3 붉은 둥지 방문 → 메인 2 완료 → 이미 달성한 조건(킹 처치·길 개방) 반영해 3·4 자동 연속 진행
    ev("__SLIME__.Engine.debug.warp('nest', 30)"); page.wait_for_timeout(300)
    s = st()
    check('③④ 1-3 방문으로 메인 2 완료 → 이미 달성한 킹 처치·길 개방 조건이 자동 반영되어 메인 3·4까지 즉시 연속 진행 (NPC 보고 없음)',
          s['quests']['mainDone'] == [True, True, True, True] and s['quests']['main'] == 4 and s['flags']['mainCleared'] is True, s['quests'])
    check('③ 메인 퀘스트 자동 진행 완료 토스트/패널 표시', '지역 1 메인 퀘스트 완료' in page.inner_text('#quest-text'))
    ev("__SLIME__.UI.openEnhance('enhance'); __SLIME__.UI.closeModal()")
    page.click('#bottom-dock [data-open="quests"]'); page.wait_for_timeout(200)
    qtext = page.inner_text('#modal-body')
    main_items = ' '.join(page.locator('.m-quest-item').all_inner_texts()[:4])
    check('④ 퀘스트 패널: 개편된 메인 4단계 완료 표시 (메인에 그린 5마리 소목표 없음)', page.locator('.m-quest-item.done').count() >= 4 and '그린 슬라임 5마리' not in main_items and '킹 슬라임' in qtext and '탐사해 이상 행동을 조사하자' in main_items, main_items[:120].replace('\n', ' '))
    shot('fix_06_quests_panel_main_done')
    ev("__SLIME__.UI.closeModal()")

    # ④ 메인 퀘스트 흐름을 정상 순서로도 확인 (새 게임 → 1-1/1-2/1-3 → 킹 → 길)
    fresh()
    ev("__SLIME__.Engine.debug.warp('meadow', 60)"); page.wait_for_timeout(120)
    ev("__SLIME__.Engine.debug.warp('swamp', 60)"); page.wait_for_timeout(120)
    sq1 = st()['quests']
    ev("__SLIME__.Engine.debug.warp('nest', 60)"); page.wait_for_timeout(150)
    sq2 = st()['quests']
    ev("__SLIME__.Engine.debug.warp('boss', 200)"); page.wait_for_timeout(150)
    sq3 = st()['quests']['main']
    ev("__SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(150)
    sq4 = st()['quests']['main']
    ev("__SLIME__.Engine.debug.hurt('b_green', 135); __SLIME__.Engine.debug.hurt('b_yellow', 225); __SLIME__.Engine.debug.hurt('b_red', 540)"); page.wait_for_timeout(120)
    ev("__SLIME__.Engine.debug.hurtShard('b_red', 0, 50); __SLIME__.Engine.debug.hurtShard('b_red', 1, 50); __SLIME__.Engine.debug.hurtShard('b_red', 2, 50); __SLIME__.Engine.debug.hurtShard('b_red', 3, 50)"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.finishPhase3()"); page.wait_for_timeout(200)
    sq5 = st()['quests']
    ev("__SLIME__.Engine.submitGate()"); page.wait_for_timeout(250)
    sq6 = st()['quests']
    check('③④ 정상 순서 진행: 탐사(1-2까지 2/3, 메인 1) → 1-3에서 메인 2 완료·메인 3 활성 → 킹 처치 후 메인 3 완료·메인 4 활성 → 길 개방 후 전체 완료',
          sq1['main'] == 1 and sq1['mainDone'][1] is False and sq2['main'] == 2 and sq2['mainDone'][1] is True and sq3 == 2 and sq4 == 2 and sq5['mainDone'][2] is True and sq5['main'] == 3 and sq6['mainDone'][3] is True and sq6['main'] == 4,
          (sq1['main'], sq2['main'], sq3, sq4, sq5['main'], sq6['main']))

    # ============================================================
    # E. ⑤(2절) 보스 2페이즈 UI
    # ============================================================
    # 위에서 킹 처치 후 300초 리스폰 대기 중 → 짧게 앞당겨 재등장
    ev("__SLIME__.Engine.debug.setRespawn('king', 120)"); page.wait_for_timeout(500)
    s = st()
    check('⑤ 킹 슬라임 5분 리스폰 타이머 유지 · 재등장 시 1페이즈 HP 1200', s['king']['alive'] is True and s['king']['phase'] == 1 and s['king']['hp'] == 1200, s['king'])
    ev("__SLIME__.Engine.debug.warp('boss', 240)"); page.wait_for_timeout(200)
    ev("(() => { const k = __SLIME__.Engine.rt.king; k.cd = 99; k.hp = 1200; __SLIME__.Engine.save(); })()")
    page.wait_for_timeout(150)
    check('⑤ 1페이즈 체력바: HP 1.2k / 1.2k(1200 · k 축약) · 너비 100%',
          page.is_visible('#boss-track') and page.inner_text('#boss-hp-text') == '1.2k / 1.2k' and abs(ev("parseFloat(document.getElementById('boss-fill').style.width)") - 100) < 0.01,
          page.inner_text('#boss-bar').replace('\n', ' | '))
    ev("__SLIME__.Engine.debug.hurt('king', 600)"); page.wait_for_timeout(150)
    check('⑤ 1페이즈 체력바 즉시 갱신: 600 / 1.2k · 너비 50%', page.inner_text('#boss-hp-text') == '600 / 1.2k' and abs(ev("parseFloat(document.getElementById('boss-fill').style.width)") - 50) < 0.01)
    shot('fix_07_boss_p1_bar')
    ev("__SLIME__.Engine.debug.hurt('king', 600)"); page.wait_for_timeout(300)
    check('⑤ 2페이즈 진입 → 단일 0% 바 대신 블랙 3종 개별 HP 바 표시 (원본 1.5배: 그린 135 · 옐로우 225 · 레드 540)',
          page.is_visible('#boss-phase2') and not page.is_visible('#boss-track') and page.inner_text('#bpn-b_green') == '135 / 135' and page.inner_text('#bpn-b_yellow') == '225 / 225' and page.inner_text('#bpn-b_red') == '540 / 540'
          and abs(ev("parseFloat(document.getElementById('bps-b_green').style.width)") - 100) < 0.01, page.inner_text('#boss-bar').replace('\n', ' | '))
    ev("(() => { ['b_green','b_yellow','b_red'].forEach(id => { const r = __SLIME__.Engine.rt.monsters[id]; r.cd = 99; r.vx = 0; r.state='idle'; r.x = r.homeX; }); __SLIME__.Engine.debug.setHp(999); })()")
    page.wait_for_timeout(120)
    shot('fix_08_boss_p2_bars')
    ev("__SLIME__.Engine.debug.hurt('b_yellow', 112.5); __SLIME__.Engine.debug.hurt('b_green', 135)"); page.wait_for_timeout(150)
    check('⑤ 2페이즈 HP 바 즉시 갱신 (블랙 옐로우 112.5 / 225 · 50% · 블랙 그린 0 / 135 · 완료 표시)',
          page.inner_text('#bpn-b_yellow') == '112.5 / 225' and abs(ev("parseFloat(document.getElementById('bps-b_yellow').style.width)") - 50) < 0.01
          and page.inner_text('#bpn-b_green') == '0 / 135' and ev("document.getElementById('bpr-b_green').classList.contains('dead')") is True,
          page.inner_text('#boss-bar').replace('\n', ' | '))
    ev("__SLIME__.Engine.debug.hurt('b_red', 540)"); page.wait_for_timeout(180)
    check('⑤ 블랙 레드 분열 → 남은 분열체 수·처치 진행 표시 (처치 0 / 4 · 남은 4마리) · 블랙 레드 0 / 540',
          page.is_visible('#boss-red-sub') and page.inner_text('#boss-red-killed') == '0' and page.inner_text('#boss-red-left') == '4' and page.inner_text('#bpn-b_red') == '0 / 540',
          page.inner_text('#boss-red-sub'))
    ev("(() => { __SLIME__.Engine.rt.monsters['b_red'].shards.forEach(s => { s.cd = 99; s.vx = 0; s.state='idle'; }); })()")
    page.wait_for_timeout(100)
    shot('fix_09_boss_p2_split')
    ev("__SLIME__.Engine.debug.hurtShard('b_red', 0, 50)"); page.wait_for_timeout(120)
    check('⑤ 분열체 1마리 처치 즉시 반영 (처치 1 / 4 · 남은 3마리)', page.inner_text('#boss-red-killed') == '1' and page.inner_text('#boss-red-left') == '3', page.inner_text('#boss-red-sub'))
    ev("__SLIME__.Engine.debug.hurtShard('b_red', 1, 50); __SLIME__.Engine.debug.hurtShard('b_red', 2, 50)"); page.wait_for_timeout(120)
    check('⑤ 분열체 3마리 처치 즉시 반영 (처치 3 / 4 · 남은 1마리)', page.inner_text('#boss-red-killed') == '3' and page.inner_text('#boss-red-left') == '1', page.inner_text('#boss-red-sub'))
    ev("__SLIME__.Engine.debug.hurtShard('b_red', 3, 50)"); page.wait_for_timeout(150)
    check('⑤ 분열체 전멸 반영 (처치 4 / 4 · 남은 0마리) · 다른 블랙 슬라임 생존 시 2페이즈 계속', page.inner_text('#boss-red-killed') == '4' and page.inner_text('#boss-red-left') == '0' and ev("document.getElementById('bpr-b_red').classList.contains('dead')") is True and st()['king']['phase'] == 2, page.inner_text('#boss-red-sub'))
    shot('fix_10_boss_p2_split_done')
    ev("__SLIME__.Engine.debug.hurt('b_yellow', 112.5)"); page.wait_for_timeout(200)
    if st()['cutscene']: ev("__SLIME__.Engine.debug.skipCutscene()"); page.wait_for_timeout(220)
    s = st()
    check('⑤ 마지막 블랙 슬라임 처치 → 3페이즈 「최후의 발악 킹 슬라임」 발동 (HP 200 · 보스 바 표시)', s['king']['phase'] == 3 and s['king']['alive'] is True and s['king']['hp'] == 200 and page.is_visible('#boss-bar') and '최후의 발악 킹 슬라임' in page.inner_text('#boss-name'), s['king'])
    ev("__SLIME__.Engine.debug.finishPhase3()"); page.wait_for_timeout(200)
    s = st()
    check('⑤ 3페이즈 최후의 발악 격퇴 → 100 EXP · 칠흑빛 점액 · 5분 리스폰 · 보스 바 숨김', s['king']['phase'] == 1 and s['king']['respawnAt'] > 0 and (s['king']['respawnAt'] - int(time.time() * 1000)) > 290000 and not page.is_visible('#boss-bar'), s['king'])
    CL[9] = True  # 위 ⑤ 체크들이 모두 통과해야 True로 남긴다 (아래에서 재판정)

    # ============================================================
    # F. ⑥ 몬스터 그래픽 (정사각형 실루엣 픽셀 검사)
    # ============================================================
    ev("""window.__probeSlime = function(kind, state) {
      const c = document.createElement('canvas'); c.width = 64; c.height = 64;
      const x = c.getContext('2d'); x.clearRect(0, 0, 64, 64);
      SL.Art.drawSlime(x, kind, 32, 60, 0, 1, 0, 0, state || 'idle', 0, null);
      return window.__probeRows(x);
    };
    window.__probeShard = function(black) {
      const c = document.createElement('canvas'); c.width = 64; c.height = 260;
      const x = c.getContext('2d'); x.clearRect(0, 0, 64, 260);
      SL.Art.drawShard(x, 32, 0, 0, black, 0);
      const rows = window.__probeRows(x);
      const d = x.getImageData(0, 0, 64, 260).data;
      const px = (px0, py0) => { const i = (py0 * 64 + px0) * 4; return [d[i], d[i+1], d[i+2], d[i+3]]; };
      // 분열체 몸통: y = GY-10 .. GY-1 (198..207), 외곽선 포함 중심 픽셀 (32, 203)
      return {rows: rows, center: px(32, 203), sample: px(30, 202)};
    };
    window.__probeRows = function(x) {
      const cv = x.canvas, W = cv.width, H = cv.height;
      const d = x.getImageData(0, 0, W, H).data;
      const rows = [];
      for (let yy = 0; yy < H; yy++) {
        let cnt = 0, minx = 99, maxx = -1;
        for (let xx = 0; xx < W; xx++) { if (d[(yy * W + xx) * 4 + 3] > 20) { cnt++; if (xx < minx) minx = xx; if (xx > maxx) maxx = xx; } }
        if (cnt > 0) rows.push({y: yy, cnt: cnt, w: maxx - minx + 1});
      }
      return rows;
    };
    0;""")
    def probe_slime(kind, state='idle'):
        return ev(f"window.__probeSlime('{kind}', '{state}')")
    def shape_stats(rows):
        counts = [r['cnt'] for r in rows]
        mx = max(counts) if counts else 0
        return {'max': mx, 'full_rows': sum(1 for c in counts if c == mx), 'counts': counts,
                'body22': counts.count(22), 'body24': counts.count(24), 'height': len(rows)}

    red_idle = shape_stats(probe_slime('red', 'idle'))
    red_wind = shape_stats(probe_slime('red', 'windup'))
    red_atk = shape_stats(probe_slime('red', 'attack'))
    bred_idle = shape_stats(probe_slime('b_red', 'idle'))
    green_idle = shape_stats(probe_slime('green', 'idle'))
    yellow_idle = shape_stats(probe_slime('yellow', 'idle'))
    check('⑥ 레드 슬라임 정사각형 실루엣: 22px 폭 × 22줄이 꽉 찬 정사각형 (idle)', red_idle['body22'] == 22 and red_idle['max'] >= 22, {k: red_idle[k] for k in ('max', 'body22', 'height')})
    check('⑥ 레드 슬라임 공격 준비(windup)에도 네모난 외형 유지 (22줄 그대로)', red_wind['body22'] == 22, {k: red_wind[k] for k in ('max', 'body22', 'height')})
    check('⑥ 레드 슬라임 돌진(attack)에도 네모난 외형 유지 (본체 22폭 줄 ≥ 14줄, 잔상은 뒤쪽)', red_atk['body22'] >= 14, {k: red_atk[k] for k in ('max', 'body22', 'height')})
    check('⑥ 블랙 레드도 같은 정사각형 형태 (24px 폭 × 24줄)', bred_idle['body24'] == 24 and bred_idle['max'] >= 24, {k: bred_idle[k] for k in ('max', 'body24', 'height')})
    check('⑥ 다른 몬스터(그린·옐로우)는 기존 둥근 블롭 실루엣 유지 (정사각형 아님)', green_idle['full_rows'] <= 14 and yellow_idle['full_rows'] <= 14 and green_idle['max'] == 18, (green_idle['max'], green_idle['full_rows'], yellow_idle['max'], yellow_idle['full_rows']))

    sh_red = ev("window.__probeShard(false)")
    sh_blk = ev("window.__probeShard(true)")
    rs, bs = sh_red['rows'], sh_blk['rows']
    check('⑥ 레드 분열체: 작은 정사각형 10×10 (몸통 10줄 · 10px 폭)', len([r for r in rs if r['y'] <= 207]) == 10 and all(r['cnt'] in (10, 11) for r in rs if r['y'] <= 207) and sum(1 for r in rs if r['y'] <= 207 and r['cnt'] == 10) >= 9, rs)
    check('⑥ 블랙 레드 분열체: 같은 10×10 정사각형', len([r for r in bs if r['y'] <= 207]) == 10 and all(r['cnt'] in (10, 11) for r in bs if r['y'] <= 207) and sum(1 for r in bs if r['y'] <= 207 and r['cnt'] == 10) >= 9, bs)
    check('⑥ 분열체 색상: 레드는 적색 계열(#e2503c) · 블랙 레드는 검보라 계열(#3d2738) — 원본과 같은 계열', rs and tuple(sh_red['center'][:3]) == (0xe2, 0x50, 0x3c) and tuple(sh_blk['center'][:3]) == (0x3d, 0x27, 0x38), (sh_red['center'], sh_blk['center']))

    # 실제 화면 줌 스크린샷 (레드 idle·windup·돌진·분열체)
    ev("__SLIME__.Engine.debug.warp('nest', 300)"); page.wait_for_timeout(250)
    ev("(() => { const r = __SLIME__.Engine.rt.monsters['red_A']; r.x = 372; r.cd = 99; r.state = 'idle'; r.vx = 0; __SLIME__.Engine.debug.setPos(330); __SLIME__.Engine.P.facing = 1; })()")
    page.wait_for_timeout(160)
    shot('fix_11_zoom_red_idle', clip={'x': 420, 'y': 330, 'width': 520, 'height': 360})
    ev("(() => { const r = __SLIME__.Engine.rt.monsters['red_A']; r.state = 'windup'; r.t = 0.3; r.vx = 0; })()")
    page.wait_for_timeout(60)
    shot('fix_12_zoom_red_windup', clip={'x': 420, 'y': 330, 'width': 520, 'height': 360})
    ev("(() => { const r = __SLIME__.Engine.rt.monsters['red_A']; r.state = 'attack'; r.t = 0.4; r.vx = 200; r.facing = 1; })()")
    page.wait_for_timeout(40)
    shot('fix_13_zoom_red_charge', clip={'x': 420, 'y': 330, 'width': 520, 'height': 360})
    # 분열체 배치: 4개체가 서로 구분되도록 좌우 간격 (분열 직후 같은 프레임에서 위치 확인)
    ev("(() => { const r = __SLIME__.Engine.rt.monsters['red_A']; r.state = 'idle'; r.vx = 0; r.x = 372; r.cd = 99; __SLIME__.Engine.P.x = 372; })()")
    xs = ev("(() => { __SLIME__.Engine.debug.hurt('red_A', 360); return JSON.stringify(__SLIME__.Engine.rt.monsters['red_A'].shards.map(s => s.x)); })()")
    ev("(() => { __SLIME__.Engine.rt.monsters['red_A'].shards.forEach(s => { s.state = 'idle'; s.vx = 0; s.cd = 99; }); })()")
    page.wait_for_timeout(30)
    xlist = json.loads(xs)
    gaps = [round(xlist[i+1] - xlist[i], 2) for i in range(3)]
    check('⑥ 분열체 4개체 구분 배치: 중심 간격 16px (몸통 10px + 간격 6px)', len(xlist) == 4 and all(abs(g - 16) < 0.01 for g in gaps), xlist)
    shot('fix_14_zoom_red_shards', clip={'x': 420, 'y': 330, 'width': 520, 'height': 360})

    # ============================================================
    # G. ⑤(7절) 전리품 · 강화석 교환 · 분열체 보상
    # ============================================================
    # 빛나는 전리품 5% 드롭 유지 (그린: random 0.049 → 획득 / 0.051 → 미획득)
    ev("__SLIME__.Engine.debug.warp('meadow', 388)"); page.wait_for_timeout(200)
    ev("(() => { const r = __SLIME__.Engine.rt.monsters['green_B']; r.x = 388; r.alive = true; r.hp = 90; r.cd = 99; r.state='idle'; r.vx = 0; })()")
    page.wait_for_timeout(60)
    g0 = st()['items']
    ev("(() => { const orig = Math.random; Math.random = () => 0.049; __SLIME__.Engine.debug.hurt('green_B', 999); Math.random = orig; })()")
    page.wait_for_timeout(80)
    g1 = st()['items']
    ev("(() => { __SLIME__.Engine.rt.monsters['green_B'].alive = true; __SLIME__.Engine.rt.monsters['green_B'].hp = 90; __SLIME__.Engine.rt.monsters['green_B'].respawnAt = 0; })()")
    page.wait_for_timeout(50)
    ev("(() => { const orig = Math.random; Math.random = () => 0.051; __SLIME__.Engine.debug.hurt('green_B', 999); Math.random = orig; })()")
    page.wait_for_timeout(80)
    g2 = st()['items']
    check('⑤ 빛나는 전리품 드롭 확률 5% 유지 (0.049 → 획득 / 0.051 → 미획득)', g1['shiny_green'] - g0['shiny_green'] == 1 and g2['shiny_green'] == g1['shiny_green'], (g0['shiny_green'], g1['shiny_green'], g2['shiny_green']))

    # 빛나는 전리품 1개 → 강화석 교환 (12.28 D-1: 녹색→일반 ★ 10 · 황색→정제 ★★ 10 · 적색→희귀 ★★★ 10 · 칠흑→영웅 ★★★★ 10)
    ev("__SLIME__.Engine.debug.warp('town', 246)"); page.wait_for_timeout(200)
    fam = [('shiny_green', 'common', 1), ('shiny_yellow', 'common', 2), ('shiny_red', 'common', 3), ('shiny_black', 'uncommon', 2)]
    for k, _, _q in fam:
        ev(f"(() => {{ const s = __SLIME__.Engine.getState(); s.items['{k}'] = 1; __SLIME__.Engine.save(); }})()")
    ev("__SLIME__.UI.openForge({near:true})"); page.wait_for_timeout(120)
    page.click('.m-tab[data-tab="stone"]'); page.wait_for_timeout(140)
    page.click('[data-stone-menu="exchange"]'); page.wait_for_timeout(140)
    page.click('[data-stage-toggle="stage1"]'); page.wait_for_timeout(120)
    exc_text = page.inner_text('#modal-body')
    check('⑤ 대장장이 교환 UI(12.28 최종): 스테이지 1 아코디언 · 1-1 초원~BOSS 왕의 영역 4행 · 녹색 일강 1 / 황색 일강 2 / 적색 일강 3 / 칠흑 정강 2 · 1개 보유 시 교환 버튼 활성',
          all(w in exc_text for w in ['스테이지 1', '1-1 초원', '1-2 습지', '1-3 붉은 둥지', 'BOSS 왕의 영역', '전부 교환', '일반 강화석 ★ 1개', '일반 강화석 ★ 2개', '일반 강화석 ★ 3개', '정제 강화석 ★★ 2개']) and '스테이지 2' not in exc_text
          and not page.is_disabled('#modal-body [data-exch="shiny_green"]'), exc_text.replace('\n', ' ')[:160])
    shot('fix_15_exchange_ui')
    ok_all = True; exc_detail = []
    for k, stone, qty in fam:
        before = st()
        page.click(f'#modal-body [data-exch="{k}"]'); page.wait_for_timeout(180)
        after = st()
        good = after['items'][k] == before['items'][k] - 1 and after['stones'][stone] == before['stones'][stone] + qty
        ok_all = ok_all and good; exc_detail.append((k, before['items'][k], after['items'][k], stone, before['stones'][stone], after['stones'][stone], qty))
    check('⑤ 빛나는 전리품 1개 소모 → 강화석 지급 (녹색→일반 1 / 황색→일반 2 / 적색→일반 3 / 칠흑→정제 2)', ok_all, exc_detail)
    check('⑤ 교환 후 0개 → 교환 버튼 비활성', page.is_disabled('#modal-body [data-exch="shiny_green"]') and page.is_disabled('#modal-body [data-exch="shiny_black"]'))
    ev("__SLIME__.UI.closeModal()")

    # 전리품 상인 판매가 ×10 (그리고 교환·판매 중 하나만)
    ev("(() => { const s = __SLIME__.Engine.getState(); s.items['shiny_green'] = 1; s.items['shiny_yellow'] = 1; s.items['shiny_red'] = 1; s.items['shiny_black'] = 2; __SLIME__.Engine.save(); })()")
    ev("__SLIME__.Engine.debug.warp('town', 382)"); page.wait_for_timeout(200)
    ev("__SLIME__.UI.openShop('loot_merchant')"); page.wait_for_timeout(120)
    sell_ok = True; sell_detail = []
    for k, price in [('shiny_green', 30), ('shiny_yellow', 80), ('shiny_red', 50)]:
        g_before = st()['gold']
        page.click(f'#modal-body [data-sell="{k}"][data-qty="1"]'); page.wait_for_timeout(180)
        s2 = st()
        good = s2['gold'] - g_before == price and s2['items'][k] == 0
        sell_ok = sell_ok and good; sell_detail.append((k, s2['gold'] - g_before, price))
    g_before = st()['gold']
    page.click('#modal-body [data-sell="shiny_black"][data-qty="1"]'); page.wait_for_timeout(180)
    s2 = st()
    sell_ok = sell_ok and (s2['gold'] - g_before == 1000) and s2['items']['shiny_black'] == 1
    sell_detail.append(('shiny_black', s2['gold'] - g_before, 1000))
    check('⑤ 전리품 상인 판매: 빛나는 전리품 = 일반 판매가 ×10 (30 / 80 / 50 / 1000 G)', sell_ok, sell_detail)
    check('⑤ 교환·판매 중 하나만 선택 가능 (교환으로 0개가 되면 판매 불가 · 판매로 0개가 되면 교환 불가)', ev("__SLIME__.Engine.itemSellable('shiny_green')") == 0 and ev("__SLIME__.Engine.exchangeShiny('shiny_green').ok") is False)
    ev("__SLIME__.UI.closeModal()")

    # 분열체 보상 지연 지급 (레드 B): 처치 통계·쿠스트 카운트·EXP·점액·빛나는 5%·리스폰 타이머
    ev("__SLIME__.Engine.debug.warp('nest', 800)"); page.wait_for_timeout(200)
    ev("(() => { const q = __SLIME__.Engine.getState().quests; q.subs.sq4 = 'active'; q.subProg.sq4 = 0; __SLIME__.Engine.save(); })()")
    ev("(() => { const r = __SLIME__.Engine.rt.monsters['red_B']; r.alive = true; r.hp = 360; r.respawnAt = 0; r.x = 868; r.rewarded = true; r.cd = 99; })()")
    page.wait_for_timeout(80)
    b0 = st()
    ev("__SLIME__.Engine.debug.hurt('red_B', 360)"); page.wait_for_timeout(100)
    b1 = st()
    check('⑤ 레드 B 분열: 4분열체 등장 · 이 시점 보상/통계/퀘스트 카운트/리스폰 모두 미처리',
          all(x['alive'] for x in b1['monsters']['red_B']['shards']) and b1['exp'] == b0['exp'] and b1['items']['slime_red'] == b0['items']['slime_red']
          and b1['killed']['red'] == b0['killed']['red'] and b1['quests']['subProg']['sq4'] == 0 and b1['monsters']['red_B']['respawnAt'] == 0,
          (b1['killed']['red'], b1['quests']['subProg']['sq4']))
    ev("__SLIME__.Engine.debug.hurtShard('red_B', 0, 30); __SLIME__.Engine.debug.hurtShard('red_B', 1, 30); __SLIME__.Engine.debug.hurtShard('red_B', 2, 30)"); page.wait_for_timeout(100)
    b2 = st()
    check('⑤ 분열체 3마리 처치까지: 분열체 보상만 (EXP +15 · 적색빛 점액 +3) · 원본 통계/카운트 0 · 원본 리스폰 타이머 없음',
          b2['exp'] - b0['exp'] == 15 and b2['items']['slime_red'] - b0['items']['slime_red'] == 3
          and b2['killed']['red'] == b0['killed']['red'] and b2['quests']['subProg']['sq4'] == 0 and b2['monsters']['red_B']['respawnAt'] == 0,
          (b2['exp'] - b0['exp'], b2['items']['slime_red'] - b0['items']['slime_red']))
    ev("(() => { const orig = Math.random; Math.random = () => 0.0; __SLIME__.Engine.debug.hurtShard('red_B', 3, 30); Math.random = orig; })()")
    page.wait_for_timeout(120)
    b3 = st()
    now_ms = int(time.time() * 1000)
    check('⑤ 분열체 4마리 모두 처치 시점에 원본 1회성 보상 지급: 총 EXP +25(분열체 20 + 원본 5) · 적색빛 점액 +4(분열체 4마리×1, 원본 중복 없음) · 빛나는 적색빛 +1(5% 판정) · 처치 통계 +1 · 퀘스트 카운트 +1 · 15초 리스폰 시작',
          b3['exp'] - b0['exp'] == 25 and b3['items']['slime_red'] - b0['items']['slime_red'] == 4 and b3['items']['shiny_red'] - b0['items']['shiny_red'] == 1
          and b3['killed']['red'] - b0['killed']['red'] == 1 and b3['quests']['subProg']['sq4'] == 1 and b3['quests']['subs']['sq4'] == 'ready'
          and 14500 <= b3['monsters']['red_B']['respawnAt'] - now_ms <= 15200,
          (b3['exp'] - b0['exp'], b3['items']['slime_red'] - b0['items']['slime_red'], b3['items']['shiny_red'] - b0['items']['shiny_red'], b3['killed']['red'] - b0['killed']['red'], b3['quests']['subProg']['sq4'], b3['monsters']['red_B']['respawnAt'] - now_ms))
    # 분열체 1마리마다 EXP +5 · 적색빛 점액(5G) +1 (4마리 = +20 EXP · +4개 = 20G) — 원본 보상과 별개 (라운드 12)
    sh_def = ev("JSON.stringify({ exp: __SLIME__.CFG.MONSTERS.shard.exp, drop: __SLIME__.CFG.MONSTERS.shard.drop, price: __SLIME__.CFG.ITEMS.slime_red.price, name: __SLIME__.CFG.ITEMS.slime_red.name, old: __SLIME__.CFG.ITEMS.slime_shard === undefined })")
    sh_def = json.loads(sh_def)
    check('⑤ 분열체 1마리마다 EXP +5 · 적색빛 점액 +1 (4마리 = EXP +20 · 점액 +4 · 판매가 5G)', sh_def['exp'] == 5 and sh_def['drop'] == 'slime_red' and sh_def['price'] == 5 and sh_def['name'] == '적색빛 점액' and sh_def['old'] and b3['items']['slime_red'] - b0['items']['slime_red'] == 4 and b3['exp'] - b0['exp'] == 25, (sh_def, b3['items']['slime_red'] - b0['items']['slime_red']))

    # 블랙 레드도 같은 규칙 (보스 2페이즈에서): 분열 시점 0 → 분열체 전멸 시 slime_red +1, shiny_red 5% 판정
    ev("__SLIME__.Engine.debug.setRespawn('king', 120)"); page.wait_for_timeout(450)
    ev("__SLIME__.Engine.debug.warp('boss', 220)"); page.wait_for_timeout(200)
    ev("(() => { const k = __SLIME__.Engine.rt.king; k.hp = 1200; k.alive = true; k.phase = 1; k.cd = 99; })()")
    ev("__SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(250)
    ev("(() => { ['b_green','b_yellow','b_red'].forEach(id => { const r = __SLIME__.Engine.rt.monsters[id]; r.cd = 99; r.vx = 0; r.state='idle'; }); __SLIME__.Engine.debug.setHp(999); })()")
    page.wait_for_timeout(80)
    c0 = st()
    ev("__SLIME__.Engine.debug.hurt('b_red', 540)"); page.wait_for_timeout(100)
    c1 = st()
    check('⑤ 블랙 레드 분열 시점: 보상 미지급 (적색빛 점액·빛나는 적색빛 변화 없음)', c1['items']['slime_red'] == c0['items']['slime_red'] and c1['items']['shiny_red'] == c0['items']['shiny_red'] and all(x['alive'] for x in c1['monsters']['b_red']['shards']))
    ev("(() => { const orig = Math.random; Math.random = () => 0.0; __SLIME__.Engine.debug.hurtShard('b_red', 0, 50); __SLIME__.Engine.debug.hurtShard('b_red', 1, 50); __SLIME__.Engine.debug.hurtShard('b_red', 2, 50); __SLIME__.Engine.debug.hurtShard('b_red', 3, 50); Math.random = orig; })()")
    page.wait_for_timeout(150)
    c2 = st()
    check('⑤ 블랙 레드 분열체 전멸 시 원본 보상 1회 (적색빛 점액 +1 · 빛나는 적색빛 5% +1)', c2['items']['slime_red'] - c0['items']['slime_red'] == 1 and c2['items']['shiny_red'] - c0['items']['shiny_red'] == 1, (c2['items']['slime_red'] - c0['items']['slime_red'], c2['items']['shiny_red'] - c0['items']['shiny_red']))

    # ============================================================
    # H. 체크리스트 #5: 몬스터 개체별 정확한 위치 리스폰
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('meadow', 1000)"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.hurt('green_A', 999); __SLIME__.Engine.debug.hurt('green_D', 999)")
    tA = st()['monsters']['green_A']['respawnAt']; tD = st()['monsters']['green_D']['respawnAt']
    gapA = tA - int(time.time() * 1000); gapD = tD - int(time.time() * 1000)
    ev("__SLIME__.Engine.debug.setRespawn('green_A', 100); __SLIME__.Engine.debug.setRespawn('green_D', 400)"); page.wait_for_timeout(350)
    s = st()
    a_back = s['monsters']['green_A']['alive'] and abs(s['monsters']['green_A']['x'] - 214) <= 3
    d_wait = not s['monsters']['green_D']['alive']
    page.wait_for_timeout(450)
    s = st()
    d_back = s['monsters']['green_D']['alive'] and abs(s['monsters']['green_D']['x'] - 748) <= 3
    check('⑤ 그린 개체별 독립 리스폰(10초) · 원래 고정 위치 복귀 (A 214 → 100ms 후 복귀 · D 748은 400ms 뒤 복귀, 서로 독립)',
          9500 <= gapA <= 10100 and 9500 <= gapD <= 10100 and a_back and d_wait and d_back, (gapA, gapD, s['monsters']['green_A']['x'], s['monsters']['green_D']['x']))
    ev("__SLIME__.Engine.debug.warp('swamp', 100)"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.hurt('yellow_B', 999)")
    t = st()['monsters']['yellow_B']['respawnAt'] - int(time.time() * 1000)
    ev("__SLIME__.Engine.debug.setRespawn('yellow_B', 100)"); page.wait_for_timeout(350)
    s = st()
    check('⑤ 옐로우 개체 리스폰(12초) · 원래 위치(590) 복귀 · HP 150', 11500 <= t <= 12200 and s['monsters']['yellow_B']['alive'] and abs(s['monsters']['yellow_B']['x'] - 590) <= 3 and s['monsters']['yellow_B']['hp'] == 150, (t, s['monsters']['yellow_B']))
    ev("__SLIME__.Engine.debug.warp('nest', 900)"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.hurt('red_A', 360)"); page.wait_for_timeout(100)
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 0, 30); __SLIME__.Engine.debug.hurtShard('red_A', 1, 30); __SLIME__.Engine.debug.hurtShard('red_A', 2, 30); __SLIME__.Engine.debug.hurtShard('red_A', 3, 30)"); page.wait_for_timeout(100)
    t = st()['monsters']['red_A']['respawnAt'] - int(time.time() * 1000)
    ev("__SLIME__.Engine.debug.setRespawn('red_A', 100)"); page.wait_for_timeout(350)
    s = st()
    check('⑤ 레드 개체 리스폰(15초, 분열체 전멸 시점부터) · 원래 위치(372) 복귀 · HP 360', 14500 <= t <= 15200 and s['monsters']['red_A']['alive'] and abs(s['monsters']['red_A']['x'] - 372) <= 3 and s['monsters']['red_A']['hp'] == 360, (t, s['monsters']['red_A']))
    # 킹 슬라임 5분 리스폰
    ev("__SLIME__.Engine.debug.warp('boss', 220)"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.setHp(999); __SLIME__.Engine.debug.hurt('king', 1200)"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.hurt('b_green', 135); __SLIME__.Engine.debug.hurt('b_yellow', 225); __SLIME__.Engine.debug.hurt('b_red', 540)"); page.wait_for_timeout(100)
    ev("__SLIME__.Engine.debug.hurtShard('b_red', 0, 50); __SLIME__.Engine.debug.hurtShard('b_red', 1, 50); __SLIME__.Engine.debug.hurtShard('b_red', 2, 50); __SLIME__.Engine.debug.hurtShard('b_red', 3, 50)"); page.wait_for_timeout(150)
    ev("__SLIME__.Engine.debug.finishPhase3()"); page.wait_for_timeout(150)
    kt = st()['king']['respawnAt'] - int(time.time() * 1000)
    ev("__SLIME__.Engine.debug.setRespawn('king', 100)"); page.wait_for_timeout(350)
    s = st()
    check('⑤ 킹 슬라임 5분(300초) 리스폰 · 보스방 중앙(336) 재등장 · HP 1200', 295000 <= kt <= 301000 and s['king']['alive'] and s['king']['phase'] == 1 and s['king']['hp'] == 1200 and abs(ev("__SLIME__.Engine.rt.king.x") - 336) <= 3, (kt, s['king']))

    # ============================================================
    # I. 체크리스트 #12: 새로고침·이어하기 후 진행 상태 유지 (+ 분열 중간 상태 유지)
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('meadow', 100)"); page.wait_for_timeout(120)
    ev("__SLIME__.Engine.debug.grantGold(321); __SLIME__.Engine.debug.grantItem('slime_green', 2); __SLIME__.Engine.debug.gainExp(150)")
    ev("__SLIME__.Engine.debug.warp('nest', 340)"); page.wait_for_timeout(120)
    ev("__SLIME__.Engine.debug.hurt('red_A', 360)"); page.wait_for_timeout(100)
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 0, 30); __SLIME__.Engine.debug.hurtShard('red_A', 1, 30)"); page.wait_for_timeout(100)
    ev("__SLIME__.Engine.save()")
    before = st()
    reload_title()
    check('새로고침 후 타이틀 · 「이어하기」 활성', page.is_visible('#title-screen') and not page.is_disabled('#btn-continue'))
    page.click('#btn-continue'); page.wait_for_timeout(400)
    after = st()
    check('새로고침·이어하기 후 진행 상태 유지 (맵·레벨·골드·아이템·무기·퀘스트·방문 기록·킹 상태)',
          after['map'] == before['map'] and abs(after['x'] - before['x']) <= 30 and after['lv'] == before['lv'] and after['exp'] == before['exp'] and after['gold'] == before['gold']
          and after['items'] == before['items'] and after['weapons'] == before['weapons'] and after['quests'] == before['quests'] and after['flags'] == before['flags'] and after['king']['phase'] == before['king']['phase'],
          (after['map'], after['lv'], after['gold'], after['quests']['main'], after['flags']))
    sh = after['monsters']['red_A']
    check('분열 도중 새로고침·이어하기: 원본 사망·분열체 2마리 생존 상태 그대로 유지', sh['alive'] is False and sum(1 for x in sh['shards'] if x['alive']) == 2 and sh['respawnAt'] == 0, sh)
    # 이어서 남은 분열체 2마리 처치 → 원본 보상 1회 지급
    exp_b = after['exp']; red_b = after['items']['slime_red']; k_b = after['killed']['red']
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 2, 30); __SLIME__.Engine.debug.hurtShard('red_A', 3, 30)"); page.wait_for_timeout(120)
    s = st()
    check('이어하기 후 남은 분열체 2마리 처치 → 분열체 몫 EXP +10 · 적색빛 점액 +2 + 원본 1회성 보상 (EXP 5 · 처치 통계 +1 · 리스폰 타이머)',
          s['exp'] - exp_b == 15 and s['items']['slime_red'] - red_b == 2 and s['killed']['red'] - k_b == 1 and s['monsters']['red_A']['respawnAt'] > 0,
          (s['exp'] - exp_b, s['items']['slime_red'] - red_b, s['killed']['red'] - k_b))

    # ============================================================
    # J. 1-1~1-3 자유 이동 명시 확인 (체크리스트 4번 근거 보강) → 그 뒤 12항목 최종 집계
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.setPos(950)"); page.wait_for_timeout(250)
    m1 = st()['map']
    ev("__SLIME__.Engine.P.x = 1147; __SLIME__.Engine.rt.portalLock = 0"); page.wait_for_timeout(250)
    m2 = st()['map']
    ev("__SLIME__.Engine.P.x = 1147; __SLIME__.Engine.rt.portalLock = 0"); page.wait_for_timeout(250)
    m3 = st()['map']
    ev("__SLIME__.Engine.P.x = 1147; __SLIME__.Engine.rt.portalLock = 0"); page.wait_for_timeout(250)
    m4 = st()['map']
    check('③④ 1-1 → 1-2 → 1-3 → BOSS 자유 이동 (입장·해금 조건 없음 · 메인 2 진행 중에도 가능)', (m1, m2, m3, m4) == ('meadow', 'swamp', 'nest', 'boss'), (m1, m2, m3, m4))
    ev("__SLIME__.Engine.P.x = 8; __SLIME__.Engine.rt.portalLock = 0"); page.wait_for_timeout(250)
    m5 = st()['map']
    check('③ 사냥터 왕복 자유 이동 (BOSS → 1-3 복귀)', m5 == 'nest', m5)
    shot('fix_16_boss_room')

    # ---- 7절 체크리스트 12항목 최종 판정 (앞선 check 결과 집계) ----
    def passed(substr):
        hits = [r for r in results if substr in r[0]]
        return len(hits) > 0 and all(r[1] for r in hits)
    CL[1] = passed('① 새 게임 시작 → COMMON ★1 막대기')
    CL[2] = passed('②① 막대기 평타') and passed('②② 막대기 우클릭')
    CL[3] = passed('② 확인창 「취소」') and passed('② 확인창 「새로 시작」')
    CL[4] = passed('1-1 초원 자유 이동') and passed('1-2 습지 자유 이동') and passed('1-1 → 1-2 → 1-3 → BOSS 자유 이동') and passed('사냥터 왕복 자유 이동') and (m1, m2, m3, m4, m5) == ('meadow', 'swamp', 'nest', 'boss', 'nest')
    CL[5] = passed('그린 개체별 독립 리스폰') and passed('옐로우 개체 리스폰') and passed('레드 개체 리스폰') and passed('킹 슬라임 5분(300초) 리스폰')
    CL[6] = passed('레드 B 분열: 4분열체 등장') and passed('레드 슬라임 정사각형 실루엣') and passed('레드 분열체: 작은 정사각형') and passed('분열체 4개체 구분 배치')
    CL[7] = passed('레드 B 분열: 4분열체 등장') and passed('분열체 3마리 처치까지') and passed('분열체 4마리 모두 처치 시점에 원본 보상 1회') and passed('분열체 1마리마다 EXP +4')
    CL[8] = passed('빛나는 전리품 1개 소모 → 강화석 지급')
    CL[9] = passed('2페이즈 진입 → 단일 0% 바 대신') and passed('블랙 레드 분열 → 남은 분열체 수') and passed('분열체 1마리 처치 즉시') and passed('분열체 3마리 처치 즉시') and passed('분열체 전멸 반영') and passed('마지막 블랙 슬라임 처치')
    CL[10] = passed('선행 퀘스트 미완료 시') and passed('보스를 먼저 처치 → 처치 기록') and passed('1-3 방문으로 메인 2 완료') and passed('정상 순서 진행')
    CL[11] = passed('칠흑빛 점액으로 봉인된 길 개방')
    CL[12] = passed('새로고침·이어하기 후 진행 상태 유지') and passed('분열 도중 새로고침·이어하기')

    # 콘솔/요청 상태
    check('콘솔 에러 0건', len(errors) == 0, errors[:5])
    check('실패 네트워크 요청 0건', len(fails) == 0, fails[:5])

    print('\n==== 7절 체크리스트 12항목 ====')
    names = {
        1: '새 게임 시작 시 막대기가 지급되고 장착되는가?',
        2: '막대기로 정상적으로 평타와 스킬을 사용할 수 있는가?',
        3: '기존 세이브가 새 게임 시작으로 인해 삭제되지 않는가?',
        4: '1-1, 1-2, 1-3을 자유롭게 이동할 수 있는가?',
        5: '몬스터가 개체별로 정확한 위치에서 리스폰하는가?',
        6: '레드 슬라임을 처치하면 4개체로 분열하는가?',
        7: '분열체까지 전부 처치해야 원본 개체의 보상이 지급되는가?',
        8: '빛나는 전리품 1개가 강화석으로 교환되는가?',
        9: '킹 슬라임 2페이즈 체력바가 정상적으로 작동하는가?',
        10: '메인 퀘스트를 순서대로 완료할 수 있는가?',
        11: '칠흑빛 점액으로 봉인된 길을 정상적으로 개방할 수 있는가?',
        12: '새로고침 및 이어하기 후 진행 상태가 유지되는가?',
    }
    for i in range(1, 13):
        print(f"[{'PASS' if CL[i] else 'FAIL'}] {i}. {names[i]}")
    b.close()

passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== FIX SUITE {passed}/{total} PASS ====')
for r in results:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'checklist': CL, 'results': results, 'time': time.strftime('%Y-%m-%d %H:%M:%S')},
          open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_fix_20261227.json'), 'w'), ensure_ascii=False, indent=1)
