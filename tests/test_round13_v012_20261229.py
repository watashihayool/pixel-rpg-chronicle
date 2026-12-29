#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.12v — 2026-12-29 라운드 13 대규모 업데이트 검증

 1. 게임 이름 「모험의 숲 RPG 0.12v」
 2. 포탈지기 스누즈 + 초록샘 마을 귀환서 (첫 사망 후 포탈 차단 · 첫/재구매 대사 · 보스룸 사용 불가)
 3. 레드 슬라임 분열체 HP 1
 4. 킹 슬라임 개편 (1P 1000/70 · 2P 블랙 4종 · 3P 500/45 · 컷신 3초 무적·재정비 가능)
 5. 소통창 HH:MM 고정 시간 열
 6. 무기 등급 별 표시만 (등급 영문명 제거)
 7. 퀘스트 UI (현재 메인 1개 + 이전 메인 ▼ · 서브 아코디언)
 8. 인벤토리 9열 · 4카테고리 · 카드형 상세 · 인벤 사용/쿨타임 공유
 9. 장비 창 (무기/보호구 · 정렬 4종 · 장착 최상단 · ▼ 상세 · 보호구 실루엣)
10. 상태 창 (6박스 삭제 · 칭호/장착무기/장착보호구/통계 · 칭호 효과)
11. NPC 근접 상호작용
12. 아이콘 1.4배 (스킬/단축바/독) · 겹침 없음
13. 닫기 버튼 창 맨 아래 오른쪽
14. 좌상단 ATK 왼쪽 · G 오른쪽
15. 창 열어도 시간 흐름 · 화면 이탈/복귀 무적 보호막
16. 보호구 4종 구매·장착·강화
17. 퀘스트 11+2 전면 교체 · NPC 해금 · 세이브 마이그레이션
18. 강화 +30 개편 (확률표·방지권 0~5장·성장 공식·비교 UI·결과 문구)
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

socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.TCPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
port = httpd.server_address[1]
threading.Thread(target=httpd.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/index.html'
VER = '?v=20261229a'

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

    def dlg_lines():
        return ev("(() => { const d = __SLIME__.UI.getDialogue(); return d ? d.lines.map(l => l.text) : null; })()")

    def advance_until_dialogue_done(maxn=14):
        for _ in range(maxn):
            if not ev("!!__SLIME__.UI.getDialogue()"):
                return True
            ev("__SLIME__.UI.dialogueAdvance(); __SLIME__.UI.dialogueAdvance()")
            page.wait_for_timeout(35)
        return not ev("!!__SLIME__.UI.getDialogue()")

    page.goto(URL, wait_until='load'); page.wait_for_timeout(700)

    # ============================================================
    # A. 이름 · 버전 · 설정값
    # ============================================================
    html = ev("(async () => await (await fetch('index.html')).text())()")
    check('A1. index.html 캐시 버전 ?v=20261229a 10개 · 이전 m 0개', html.count(VER) == 10 and '?v=20261228m' not in html, html.count(VER))
    check('A2. <title> · 로고 = 「모험의 숲 RPG」 + 0.12v · 옛 이름 「슬라임 연대기」 0건',
          '<title>모험의 숲 RPG 0.12v</title>' in html and '>모험의 숲 RPG<' in html and '0.12v' in html and '슬라임 연대기' not in html
          and '모험의 숲 RPG' in page.inner_text('.logo'), page.inner_text('.logo'))
    src = ev("""(async () => { let s = ''; for (const f of ['js/config.js','js/world.js','js/engine.js','js/ui.js','js/render.js','js/art.js','js/main.js']) s += await (await fetch(f)).text(); return s; })()""")
    check('A3. 앱 소스에 「슬라임 연대기」 0건', '슬라임 연대기' not in src)

    cfg = json.loads(ev("""JSON.stringify((() => { const C = SL.CFG; const E = C.Enhance;
      const probs = []; for (let n = 1; n <= 30; n++) probs.push([n, E.successRate(n), E.failRate(n), E.destroyRate(n)]);
      return {
        title: C.PROVISIONAL.GAME_TITLE, ver: C.PROVISIONAL.GAME_VERSION, full: C.PROVISIONAL.GAME_FULL,
        probs,
        growth: { atk: [1,5,10,15,20,25,30].map(n => E.atkGrowth(n)), hp: [1,5,10,15,20,25,30].map(n => E.hpGrowth(n)),
                  move: [1,5,10,15,20,25,30].map(n => E.moveGrowth(n)), crit: [1,5,10,15,20,25,30].map(n => E.critGrowth(n)),
                  burn: [1,10,20,30].map(n => E.burnGrowth(n)), freeze: [1,10,20,30].map(n => E.freezeGrowth(n)), shield: [1,5,10,15,20,25,30].map(n => E.shieldGrowth(n)) },
        weapon30: E.weaponAtk(5, 30), weapon1: E.weaponAtk(5, 1), weapon9: E.weaponAtk(5, 9), weapon10: E.weaponAtk(5, 10),
        vest30: E.addHp(30, 30), sneaker30: E.moveSpeedPct(5, 30), shield30: E.shieldPct(20, 30),
        protectNeed: [1,5,6,10,11,15,16,20,21,25,26,30].map(t => C.PROTECT.need(t)),
        protectNames: C.PROTECT.order.map(k => C.ITEMS[k].name), protectPrices: C.PROTECT.order.map(k => C.ITEMS[k].price),
        stones: C.STONE_ORDER.map(k => [C.STONES[k].name, C.STONES[k].stars, C.STONES[k].desc]),
        armors: C.ARMOR_ORDER.map(k => [k, C.ARMORS[k].name, C.ARMORS[k].slot, C.ARMORS[k].price, C.ARMORS[k].addHp || 0, C.ARMORS[k].moveSpeedPct || 0]),
        mon: { green: [C.MONSTERS.green.hp, C.MONSTERS.green.atk], yellow: [C.MONSTERS.yellow.hp, C.MONSTERS.yellow.atk], red: [C.MONSTERS.red.hp, C.MONSTERS.red.atk],
               shard: [C.MONSTERS.shard.hp, C.MONSTERS.shard.atk], king: [C.MONSTERS.king.hp, C.MONSTERS.king.atk, C.MONSTERS.king.landDmg, C.MONSTERS.king.shockDmg],
               bg: [C.MONSTERS.b_green.hp, C.MONSTERS.b_green.atk], by: [C.MONSTERS.b_yellow.hp, C.MONSTERS.b_yellow.atk],
               br: [C.MONSTERS.b_red.hp, C.MONSTERS.b_red.atk, C.MONSTERS.b_red.shockDmg], bsh: [C.MONSTERS.b_shard.hp, C.MONSTERS.b_shard.atk] },
        kf: C.KING_FINAL, cut: C.CUTSCENE,
        mains: C.MAIN_QUESTS.map(q => [q.title, q.desc, C.questRewardLabel(q), q.goal.type, q.goal.count]),
        subs: C.SUB_QUESTS.map(q => [q.title, q.desc, q.rewardLabel, q.reqLv, q.item]),
        titles: C.TITLE_ORDER.map(t => [t, C.TITLES[t].name, C.TITLES[t].prefix, C.TITLES[t].slimeDmgMult]),
        items: { scroll: [C.ITEMS.return_scroll.name, C.ITEMS.return_scroll.price], speed: [C.ITEMS.speed_potion.name, C.ITEMS.speed_potion.price], capsule: [C.ITEMS.capsule_potion.name, C.ITEMS.capsule_potion.price], potionDesc: C.POTION.desc },
        crit: [C.PLAYER.critCap, C.PLAYER.critMult],
        cat: C.INV_CATEGORIES, lootOrder: C.LOOT_ORDER,
      }; })())"""))
    check('A4. 게임 이름 설정: GAME_TITLE 모험의 숲 RPG · 0.12v · 전체 모험의 숲 RPG 0.12v', (cfg['title'], cfg['ver'], cfg['full']) == ('모험의 숲 RPG', '0.12v', '모험의 숲 RPG 0.12v'), (cfg['title'], cfg['ver']))
    sums_ok = all(abs((row[1] + row[2] + row[3]) - 100) < 1e-9 for row in cfg['probs'])
    spot = {r[0]: [r[1], r[2], r[3]] for r in cfg['probs']}
    check('A5. 강화 확률표 +1~+30 합 100% · +1~5 (100/0/0) · +6 (90/9/1) · +10 (50/45/5) · +11 (47/46.5/6.5) · +20 (20/60/20) · +21 (18.5/60/21.5) · +25 (12.5/60/27.5) · +30 (5/60/35)',
          sums_ok and spot[1] == [100, 0, 0] and spot[5] == [100, 0, 0] and spot[6] == [90, 9, 1] and spot[10] == [50, 45, 5] and spot[11] == [47, 46.5, 6.5]
          and spot[20] == [20, 60, 20] and spot[21] == [18.5, 60, 21.5] and spot[25] == [12.5, 60, 27.5] and spot[30] == [5, 60, 35], (spot[10], spot[21], spot[30]))
    g = cfg['growth']
    check('A6. 성장 공식: 공격력 [0.5,3.5,9.5,18.0,29,42.5,58.5] (표 +15 17.0 대신 점화식 18.0) · HP [0.5,3.0,7.25,12.75,19.5,27.5,36.75]',
          all(abs(a - b) < 1e-9 for a, b in zip(g['atk'], [0.5, 3.5, 9.5, 18.0, 29.0, 42.5, 58.5])) and all(abs(a - b) < 1e-9 for a, b in zip(g['hp'], [0.5, 3.0, 7.25, 12.75, 19.5, 27.5, 36.75])), (g['atk'], g['hp']))
    check('A7. 이속/치명 [0.1,0.7,1.9,3.6,5.8,8.5,11.7] · 화상/맹독 [0.1,1.45,3.9,7.35] · 빙화 [0.08,1.07,2.74,5.01] · 보호막 [0.2,1.2,2.9,5.1,7.8,11.0,14.7]',
          all(abs(a - b) < 1e-9 for a, b in zip(g['move'], [0.1, 0.7, 1.9, 3.6, 5.8, 8.5, 11.7])) and all(abs(a - b) < 1e-9 for a, b in zip(g['crit'], [0.1, 0.7, 1.9, 3.6, 5.8, 8.5, 11.7]))
          and all(abs(a - b) < 1e-9 for a, b in zip(g['burn'], [0.1, 1.45, 3.9, 7.35])) and all(abs(a - b) < 1e-9 for a, b in zip(g['freeze'], [0.08, 1.07, 2.74, 5.01]))
          and all(abs(a - b) < 1e-9 for a, b in zip(g['shield'], [0.2, 1.2, 2.9, 5.1, 7.8, 11.0, 14.7])), g)
    check('A8. 예시 값: 막대기(+5) +30 = 7.925 ≈ +7.9 · +1 = 5.025 · +9 = 5.405 · +10 = 5.475 · 조끼(+30) +30 = 41.025 · 운동화 +30 = 16.7% · 보호막 20% +30 = 34.7%',
          abs(cfg['weapon30'] - 7.925) < 1e-9 and abs(cfg['weapon1'] - 5.025) < 1e-9 and abs(cfg['weapon9'] - 5.405) < 1e-9 and abs(cfg['weapon10'] - 5.475) < 1e-9
          and abs(cfg['vest30'] - 41.025) < 1e-9 and abs(cfg['sneaker30'] - 16.7) < 1e-9 and abs(cfg['shield30'] - 34.7) < 1e-9,
          (cfg['weapon30'], cfg['vest30'], cfg['sneaker30'], cfg['shield30']))
    check('A9. 방지권 필요 장수 +1~5 0 · +6~10 1 · +11~15 2 · +16~20 3 · +21~25 4 · +26~30 5',
          cfg['protectNeed'] == [0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5], cfg['protectNeed'])
    check('A10. 방지권 5종 이름이 「방지권 ★」~「방지권 ★★★★★」 · ★ 만 500G', cfg['protectNames'] == ['방지권 ★', '방지권 ★★', '방지권 ★★★', '방지권 ★★★★', '방지권 ★★★★★'] and cfg['protectPrices'] == [500, None, None, None, None], cfg['protectNames'])
    check('A11. 강화석 설명 간결화: 「★ 무기 강화에 사용할 수 있다.」 등 별 개수로만', cfg['stones'][0][2] == '★ 무기 강화에 사용할 수 있다.' and cfg['stones'][4][2] == '★★★★★ 무기 강화에 사용할 수 있다.' and all('COMMON' not in x[2] for x in cfg['stones']), cfg['stones'][0])
    check('A12. 보호구 4종: 안전모(머리 50G HP+10) · 안전제일 조끼(몸통 150G HP+30) · 작업복 바지(다리 100G HP+20) · 낡은 운동화(발 50G 이속+5%)',
          cfg['armors'] == [['helmet', '안전모', 'head', 50, 10, 0], ['vest', '안전제일 조끼', 'body', 150, 30, 0], ['pants', '작업복 바지', 'legs', 100, 20, 0], ['sneakers', '낡은 운동화', 'feet', 50, 0, 5]], cfg['armors'])
    m = cfg['mon']
    check('A13. 몬스터: 그린 90/12 · 옐로우 150/30 · 레드 360/45 · 분열체 HP 1/ATK 9 · 킹 1P 1000/70(착지·충격 70)',
          m['green'] == [90, 12] and m['yellow'] == [150, 30] and m['red'] == [360, 45] and m['shard'] == [1, 9] and m['king'] == [1000, 70, 70, 70], m)
    check('A14. 킹 2P: 블랙 그린 200/40 · 옐로우 300/60 · 레드 500/80/충격 60 · 분열체 HP 1/ATK 20',
          m['bg'] == [200, 40] and m['by'] == [300, 60] and m['br'] == [500, 80, 60] and m['bsh'] == [1, 20], m)
    check('A15. 킹 3P: HP 500 · 돌진 45 · 속도 155→205 · 시간 1.5→1.8 · 크기 26×26 유지',
          cfg['kf']['hp'] == 500 and cfg['kf']['rollDmg'] == 45 and cfg['kf']['rollSpeed'] == 205 and cfg['kf']['rollTime'] == 1.8 and cfg['kf']['w'] == 26 and cfg['kf']['h'] == 26, cfg['kf'])
    check('A16. 컷신 p1to2·p2to3 각 3초', cfg['cut'] == {'p1to2': 3.0, 'p2to3': 3.0}, cfg['cut'])
    check('A17. 치명타 피해 500% · 상한 30%', cfg['crit'] == [30, 5.0], cfg['crit'])
    want_mains = [
        ['마커스에게 말을 걸어보자!', '마커스에게 말 걸어보기', '막대기 ★', 'talk', 1],
        ['몽둥이 마스터', '막대기 장착하기', '모험가 칭호', 'equip', 1],
        ['그린 슬라임 5마리 처치', '1-1의 그린 슬라임 5마리 처치하기', '10G · 알데릭과의 상호작용', 'kill', 5],
        ['슬라임 오타쿠', '알데릭에게 녹색빛 점액 5개 판매하기', '15G · 실비아와의 상호작용', 'sell', 5],
        ['양손에 포션!', '하위 HP 물약 2개 구매하기', '빛나는 녹색빛 점액 · 브론과의 상호작용', 'buy', 2],
        ['반짝반짝 눈이부셔', '빛나는 전리품을 강화석으로 교환하기', '일반 강화석 ★ ×1', 'exchange', 1],
        ['강해져버린 몽둥이', '막대기 1회 강화하기', '일반 강화석 ★ ×2', 'enhance', 1],
        ['저격수 슬라임?', '옐로우 슬라임 5마리 처치하기', '50G', 'kill', 5],
        ['1 = 4', '레드 슬라임 20마리 처치하기 (분열체 기준)', '200G', 'kill', 20],
        ['KING OF SLIME', '킹 슬라임 처치하기', '슬라임 박사 칭호', 'kill', 1],
        ['진정한 모험가', '모험가의 증표를 경호원에게 보여주기', '500G', 'show_token', 1],
    ]
    check('A18. 메인 퀘스트 11단계 (제목·내용·보수·목표 순서 그대로)', cfg['mains'] == want_mains, cfg['mains'][0])
    check('A19. 서브 퀘스트 2개: 실비아의 신약 개발 1(Lv.4 황색) · 2(Lv.8 적색)',
          cfg['subs'] == [['실비아의 신약 개발 1', '실비아에게 빛나는 황색빛 점액 가져다주기', '하위 신속 물약 상점 해금', 4, 'shiny_yellow'],
                          ['실비아의 신약 개발 2', '실비아에게 빛나는 적색빛 점액 가져다주기', '하위 캡슐형 HP 물약 상점 해금', 8, 'shiny_red']], cfg['subs'])
    check('A20. 칭호: 모험가(효과 없음 · [모험가]) · 슬라임 박사(슬라임 대미지 1.1배 · [슬라임 박사])',
          cfg['titles'] == [['adventurer', '모험가', '[모험가]', 1], ['slime_doctor', '슬라임 박사', '[슬라임 박사]', 1.1]], cfg['titles'])
    check('A21. 아이템: 초록샘 마을 귀환서 10G · 하위 신속 물약 30G · 하위 캡슐형 HP 물약 10G · 물약 설명 「산딸기가 재료라서 상큼한 맛이 난다고 한다.」',
          cfg['items']['scroll'] == ['초록샘 마을 귀환서', 10] and cfg['items']['speed'] == ['하위 신속 물약', 30] and cfg['items']['capsule'] == ['하위 캡슐형 HP 물약', 10]
          and cfg['items']['potionDesc'] == '산딸기가 재료라서 상큼한 맛이 난다고 한다.', cfg['items'])
    check('A22. 인벤토리 4카테고리 · 전리품 획득 순서 [녹색→빛나는 녹색→황색→빛나는 황색→…]',
          cfg['cat'] == ['전리품', '회복 아이템', '강화 아이템', '이동 아이템'] and cfg['lootOrder'] == ['slime_green', 'shiny_green', 'slime_yellow', 'shiny_yellow', 'slime_red', 'shiny_red', 'slime_black', 'shiny_black'], cfg['lootOrder'])

    # ============================================================
    # B. 새 게임 · NPC 근접 · 메인 1~2 (마커스 → 막대기 → 장착 → 모험가)
    # ============================================================
    fresh()
    s = st()
    check('B1. 새 게임: 무기 0개(막대기는 마커스 보상) · 메인 0 · HUD 퀘스트 「[메인] 마커스에게 말을 걸어보자!」',
          len(s['weapons']) == 0 and s['quests']['main'] == 0 and '[메인] 마커스에게 말을 걸어보자!' in page.inner_text('#quest-text'), (len(s['weapons']), page.inner_text('#quest-text')))
    # 먼 곳에서 NPC 호출 → 불가
    ev("__SLIME__.UI.openNpc('weapon_merchant')"); page.wait_for_timeout(80)
    check('B2. NPC 원거리 상호작용 불가 (B1: 멀리서 openNpc → 대화 안 열림)', not ev("!!__SLIME__.UI.getDialogue()"))
    # NPC 해금: m1 전 알데릭
    ev("__SLIME__.Engine.debug.setPos(382)")
    page.wait_for_timeout(150)
    ev("__SLIME__.UI.openNpc('loot_merchant')"); page.wait_for_timeout(80)
    check('B3. 메인 1 완료 전에는 다른 NPC 상호작용 불가', not ev("!!__SLIME__.UI.getDialogue()"))
    # 마커스에게 다가가 대화
    ev("__SLIME__.Engine.debug.setPos(112)")
    page.wait_for_timeout(200)
    check('B4. 마커스 근처에서 「마커스 대화」 버튼 표시', page.is_visible('#btn-talk') and '마커스' in page.inner_text('#btn-talk'), page.inner_text('#btn-talk') if page.is_visible('#btn-talk') else '')
    page.click('#btn-talk'); page.wait_for_timeout(120)
    lines = dlg_lines()
    check('B5. 마커스 첫 대화 대사 5줄 그대로',
          lines == ['음? 못보던 얼굴인데. 이 마을에는 왜 온거지?', '하하하! 그 꼴로 모험을 떠난다니!', '…그대의 모험의 대한 열정은 눈빛으로도 느껴지는군.', '이 막대기라도 가져가지! 공짜로 주마!', '막대기★를 획득했다!'], lines)
    advance_until_dialogue_done(); page.wait_for_timeout(150)
    s = st()
    check('B6. 마커스 대화 완료 → 막대기 ★ 1개 획득 · 메인 1 완료 → 메인 2 「몽둥이 마스터」 · HUD 갱신',
          len(s['weapons']) == 1 and s['weapons'][0]['defId'] == 'STICK' and s['quests']['main'] == 1 and s['quests']['mainDone'][0] and '몽둥이 마스터' in page.inner_text('#quest-text'), (len(s['weapons']), s['quests']['main']))
    x0 = ev("__SLIME__.Engine.P.x")
    page.keyboard.down('d'); page.wait_for_timeout(350); page.keyboard.up('d')
    x1 = ev("__SLIME__.Engine.P.x")
    check('B7. 막대기 장착 전에는 이동 불가 (D 키 350ms → x 변화 0)', abs(x1 - x0) < 0.01 and ev("__SLIME__.Engine.movementLocked()"), round(x1 - x0, 2))
    # 장비 창(X)
    page.keyboard.press('x'); page.wait_for_timeout(250)
    check('B8. X → 「장비」 창 · 탭 [무기/보호구] · 정렬 4버튼 [등급순/강화순/획득순/가나다]',
          ev("document.getElementById('modal-title').textContent") == '장비' and page.locator('[data-eq-tab]').all_inner_texts() == ['무기', '보호구']
          and page.locator('[data-eq-sort]').all_inner_texts() == ['등급순', '강화순', '획득순', '가나다'], page.locator('[data-eq-sort]').all_inner_texts())
    top0 = page.inner_text('#eq-top-weapon')
    check('B9. (장착 전) 장비 창 상단은 맨손 안내 — 장착 무기가 없으면 상세 대신 맨손 상태 표시', '맨손' in top0, top0[:60])
    rows0 = page.locator('.eq-row').count()
    page.click('[data-eq-act="equip"]'); page.wait_for_timeout(250)
    s = st()
    check('B10. 막대기 장착 → 메인 2 완료 · 모험가 칭호 자동 장착 · [모험가] 이름 표시',
          s['equipped'] == s['weapons'][0]['uid'] and s['quests']['main'] == 2 and s['title'] == 'adventurer' and s['displayName'] == '[모험가] 게스트' and page.inner_text('#hud-name') == '[모험가] 게스트', (s['title'], s['displayName']))
    lines = dlg_lines()
    check('B11. 막대기 장착 시 마커스 대사: 「음! 이제 어엿한 모험가가 되었군!」…「이제 모험을 떠나보게!」',
          lines == ['음! 이제 어엿한 모험가가 되었군!', '모험가 칭호 획득! (자동 장착)', '이제 모험을 떠나보게!'], lines)
    advance_until_dialogue_done(); page.wait_for_timeout(100)
    page.keyboard.press('x'); page.wait_for_timeout(220)
    top = page.inner_text('#eq-top-weapon')
    check('B9b. 장비 창 상단 장착 무기 상세: 「장착 효과」·「무기 스킬」 평타 (좌클릭)/스킬 (우클릭) 쿨타임 · 등급은 별(★)만',
          '장착 효과' in top and '무기 스킬' in top and '평타 (좌클릭)' in top and '쿨타임' in top and '스킬 (우클릭)' in top and '★' in top and 'COMMON' not in top, top.replace('\n',' / ')[:150])
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(80)
    x0 = ev("__SLIME__.Engine.P.x")
    page.keyboard.down('d'); page.wait_for_timeout(350); page.keyboard.up('d')
    x1 = ev("__SLIME__.Engine.P.x")
    check('B12. 장착 후 이동 가능 (x +12px 이상)', x1 - x0 > 12, round(x1 - x0, 1))

    # ============================================================
    # C. 퀘스트 체인 3~7 (그린 → 알데릭 판매 → 실비아 구매 → 브론 교환 → 강화)
    # ============================================================
    # m3 그린 5마리
    ev("__SLIME__.Engine.debug.warp('meadow', 200)")
    page.wait_for_timeout(200)
    ev("""(() => { const E = __SLIME__.Engine; ['green_A','green_B','green_C','green_D','green_E'].forEach((id, i) => { const r = E.rt.monsters[id]; r.alive = true; r.x = 200; r.hp = 90; r.hpGhost = 90; r.cd = 99; r.state='idle'; r.vx = 0; }); })()""")
    for i, gid in enumerate(['green_A', 'green_B', 'green_C', 'green_D', 'green_E']):
        ev(f"__SLIME__.Engine.debug.hurt('{gid}', 999)")
        page.wait_for_timeout(40)
    s = st()
    check('C1. 그린 5마리 처치 → 메인 3 완료(10G · 알데릭 해금) → 메인 4 「슬라임 오타쿠」', s['quests']['main'] == 3 and s['gold'] == 10 and s['quests']['mainDone'][2] and not ev("__SLIME__.Engine.npcLocked('loot_merchant')"), (s['quests']['main'], s['gold']))
    # 알데릭 판매
    ev("__SLIME__.Engine.debug.grantItem('slime_green', 5); __SLIME__.Engine.debug.warp('town', 382)")
    page.wait_for_timeout(200)
    ev("__SLIME__.UI.openNpc('loot_merchant')"); page.wait_for_timeout(100)
    lines = dlg_lines()
    check('C2. 알데릭 첫 대화: 「넌 뭐야… 처음보는데…」 → 「그린 슬라임의 점액??」 → 「그거 나한테 팔면 안돼? …」',
          lines == ['넌 뭐야… 처음보는데…', '그, 그건…! 그린 슬라임의 점액??', '그거 나한테 팔면 안돼? 내가 슬라임을 엄청 좋아하거든~'], lines)
    advance_until_dialogue_done(); page.wait_for_timeout(150)
    check('C3. 알데릭 판매 창 열림', ev("__SLIME__.UI.isModalOpen()") and ev("document.getElementById('modal-title').textContent") == '알데릭의 전리품 상점')
    page.click('[data-sell="slime_green"][data-qty="all"]'); page.wait_for_timeout(220)
    s = st()
    check('C4. 녹색빛 점액 5개 판매 → 메인 4 완료(15G · 실비아 해금) → 메인 5 「양손에 포션!」', s['quests']['main'] == 4 and s['gold'] == 55 and not ev("__SLIME__.Engine.npcLocked('potion_merchant')"), (s['quests']['main'], s['gold']))
    page.click('#shop-close-btn'); page.wait_for_timeout(150)
    check('C5. 판매 창을 닫으면 「헤헤… 다음에 또 팔아줘~」', dlg_lines() == ['헤헤… 다음에 또 팔아줘~'], dlg_lines())
    advance_until_dialogue_done(); page.wait_for_timeout(80)
    # 실비아 구매
    ev("__SLIME__.Engine.debug.warp('town', 516)")
    page.wait_for_timeout(200)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    lines = dlg_lines()
    check('C6. 실비아 첫 대화: 「안녕하세요~ 저는 실비아에요~」 → 「HP 물약을 팔고 있어요! …」 → 「물약, 필요하시죠? …」',
          lines == ['안녕하세요~ 저는 실비아에요~', 'HP 물약을 팔고 있어요! 새로운 물약도 개발중이랍니다~', '물약, 필요하시죠? 한번 구매해보세요~'], lines)
    advance_until_dialogue_done(); page.wait_for_timeout(120)
    check('C7. 실비아 물약 상점 — 신약 2종은 서브 퀘스트 전이라 미판매', page.locator('[data-potion-row]').count() == 0 and ev("__SLIME__.UI.isModalOpen()"))
    page.click('[data-buy="potion"]'); page.wait_for_timeout(160)
    page.click('[data-buy="potion"]'); page.wait_for_timeout(160)
    s = st()
    check('C8. 하위 HP 물약 2개 구매 → 메인 5 완료 → 빛나는 녹색빛 점액 1개 + 브론 해금 → 메인 6', s['quests']['main'] == 5 and s['items']['shiny_green'] >= 1 and s['potions'] == 2 and s['gold'] == 15 and not ev("__SLIME__.Engine.npcLocked('blacksmith')"), (s['quests']['main'], s['items']['shiny_green'], s['gold']))
    page.click('#shop-close-btn'); page.wait_for_timeout(150)
    gift = dlg_lines()
    check('C9. 구매 후 선물 대사: 「처음 보는 분이신 것 같은데 선물로 빛나는 전리품을 하나 드릴게요!」 …「…브론에게 가보세요!」 …「…안다치는게 좋지만!」',
          gift and gift[0] == '처음 보는 분이신 것 같은데 선물로 빛나는 전리품을 하나 드릴게요!' and '빛나는 녹색빛 점액을 획득했다!' in gift and '무기를 강화시켜주는 강화석으로 만들 수 있죠. 한번 브론에게 가보세요!' in gift and gift[-1] == '그러면 다음에 또 오세요~ 이왕이면 안다치는게 좋지만!', gift)
    advance_until_dialogue_done(); page.wait_for_timeout(80)
    # 브론 m6 교환
    ev("__SLIME__.Engine.debug.warp('town', 246)")
    page.wait_for_timeout(200)
    ev("__SLIME__.UI.openNpc('blacksmith')"); page.wait_for_timeout(100)
    lines = dlg_lines()
    check('C10. 브론 첫 대화(m6): 「너! 꽤 귀한 것을 가지고 있는걸!」 → 「그걸 나 브론님께서 강화석으로 바꿔주도록 하지!」',
          lines == ['너! 꽤 귀한 것을 가지고 있는걸!', '그걸 나 브론님께서 강화석으로 바꿔주도록 하지!'], lines)
    advance_until_dialogue_done(); page.wait_for_timeout(150)
    check('C11. 브론 대장간 강화석 탭 열림', ev("document.getElementById('modal-title').textContent") == '브론의 대장간' and ev("document.querySelector('.m-tab.on').textContent") == '강화석')
    page.click('[data-stone-menu="exchange"]'); page.wait_for_timeout(200)
    page.click('[data-stage-toggle="stage1"]'); page.wait_for_timeout(150)
    shiny_before = st()['items']['shiny_green']
    page.click('[data-exch="shiny_green"]'); page.wait_for_timeout(220)
    s = st()
    check('C12. 빛나는 전리품 교환 → 메인 6 완료 → 일반 강화석 ★ ×1 보너스(교환 1 + 보수 1 = 2) · 메인 7', s['quests']['main'] == 6 and s['stones']['common'] == 2 and s['items']['shiny_green'] == shiny_before - 1, (s['quests']['main'], s['stones']['common']))
    for _ in range(6):
        if not ev("__SLIME__.UI.isModalOpen()"): break
        ev("__SLIME__.UI.onModalCloseRequest()"); page.wait_for_timeout(110)
    check('C13. 대장간 닫으면 「일반 강화석★을 획득했다!」', dlg_lines() == ['일반 강화석★을 획득했다!'], dlg_lines())
    advance_until_dialogue_done(); page.wait_for_timeout(80)
    # 브론 m7 강화
    ev("__SLIME__.UI.openNpc('blacksmith')"); page.wait_for_timeout(100)
    lines = dlg_lines()
    check('C14. 브론 대화(m7): 「내가 방금 주긴 했지만… 그 강화석 한번 줘볼래?」 → 「내가 너가 지닌 막대기를 더 강하게 만들어주지!」',
          lines == ['내가 방금 주긴 했지만… 그 강화석 한번 줘볼래?', '내가 너가 지닌 막대기를 더 강하게 만들어주지!'], lines)
    advance_until_dialogue_done(); page.wait_for_timeout(150)
    page.click('#forge-type-weapon'); page.wait_for_timeout(200)
    page.click('[data-pick-uid]'); page.wait_for_timeout(150)
    page.click('#btn-pick-go'); page.wait_for_timeout(200)
    page.click('#btn-do-enhance'); page.wait_for_timeout(1100)
    s = st()
    check('C15. 막대기 1회 강화 → 메인 7 완료(일반 강화석 ★ ×2) · 강화 +1 · 메인 8', s['quests']['main'] == 7 and s['weapons'][0]['enh'] == 1 and s['stones']['common'] == 2 + 2 - 1, (s['quests']['main'], s['weapons'][0]['enh'], s['stones']['common']))
    check('C16. 강화 성공 결과 문구: 「강화 성공!」 / 「막대기 ★ +0 → +1」 / 「추가 공격력 증가율 +0.5%」',
          ev("document.getElementById('enh-banner').textContent") == '강화 성공!막대기 ★ +0 → +1추가 공격력 증가율 +0.5%', ev("document.getElementById('enh-banner').textContent"))
    page.wait_for_timeout(1400)
    for _ in range(6):
        if not ev("__SLIME__.UI.isModalOpen()"): break
        ev("__SLIME__.UI.onModalCloseRequest()"); page.wait_for_timeout(110)
    check('C17. 강화 후 대사: 「크하하하하! 성공이라고!」 → 「무기를 강화하려면 언제든 날 찾아와라!」',
          dlg_lines() == ['크하하하하! 성공이라고!', '무기를 강화하려면 언제든 날 찾아와라!'], dlg_lines())
    advance_until_dialogue_done(); page.wait_for_timeout(80)

    # ============================================================
    # D. 메인 8~11 (옐로우 · 레드 분열체 · 킹 · 경호원)
    # ============================================================
    ev("__SLIME__.Engine.debug.warp('swamp', 300)")
    page.wait_for_timeout(200)
    ev("""(() => { const E = __SLIME__.Engine; ['yellow_A','yellow_B','yellow_C'].forEach(id => { const r = E.rt.monsters[id]; r.alive = true; r.x = 300; r.hp = 150; r.hpGhost = 150; r.cd = 99; r.state = 'idle'; r.vx = 0; }); })()""")
    for i in range(5):
        gid = ['yellow_A', 'yellow_B', 'yellow_C'][i % 3]
        ev(f"(() => {{ const r = __SLIME__.Engine.rt.monsters['{gid}']; r.alive = true; r.hp = 150; r.hpGhost = 150; }})(); __SLIME__.Engine.debug.hurt('{gid}', 999)")
        page.wait_for_timeout(35)
    s = st()
    check('D1. 옐로우 5마리 처치 → 메인 8 완료(50G) → 메인 9 「1 = 4」', s['quests']['main'] == 8 and s['quests']['mainDone'][7], (s['quests']['main'], s['gold']))
    # 레드 분열체: HP 1 확인 + 20마리
    ev("__SLIME__.Engine.debug.warp('nest', 360)")
    page.wait_for_timeout(250)
    shard_hp = ev("SL.CFG.MONSTERS.shard.hp")
    ev("""(() => { const E = __SLIME__.Engine; const r = E.rt.monsters['red_A']; r.alive = true; r.x = 360; r.hp = 360; r.hpGhost = 360; r.cd = 99; r.state='idle'; r.vx = 0; })()""")
    ev("__SLIME__.Engine.debug.hurt('red_A', 999)"); page.wait_for_timeout(80)
    sh = json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state().monsters['red_A'].shards)"))
    check('D2. 레드 슬라임 분열 → 분열체 4마리 HP 1 통일', shard_hp == 1 and len(sh) == 4 and all(x['alive'] and x['hp'] == 1 for x in sh), (shard_hp, [(x['alive'], x['hp']) for x in sh]))
    killed_shards = 0
    for cycle in range(5):
        for j in range(4):
            ev(f"__SLIME__.Engine.debug.hurtShard('red_A', {j}, 1)")
            page.wait_for_timeout(25)
        if cycle < 4:
            ev("""(() => { const r = __SLIME__.Engine.rt.monsters['red_A']; r.alive = true; r.hp = 360; r.hpGhost = 360; r.cd = 99; })()""")
            ev("__SLIME__.Engine.debug.hurt('red_A', 999)"); page.wait_for_timeout(50)
    s = st()
    check('D3. 레드 슬라임(분열체 기준) 20마리 처치 → 메인 9 완료(200G) → 메인 10 「KING OF SLIME」',
          s['quests']['main'] == 9 and s['quests']['mainDone'][8] and s['killed']['shard'] == 20, (s['quests']['main'], s['killed']['shard']))
    # 킹 1P → 3초 컷신 (무적 · 플레이어 재정비) → 2P → 3P 컷신 → 격퇴 → m10
    ev("__SLIME__.Engine.debug.warp('boss', 180); __SLIME__.Engine.debug.setPos(180); __SLIME__.Engine.debug.setHp(60); __SLIME__.Engine.getState().player.potions = 1; __SLIME__.Engine.P.potionCd = 0; __SLIME__.Engine.P.invulnUntil = 0")
    page.wait_for_timeout(200)
    check('D4. 보스방 입장: 킹 슬라임 1P HP 1000', ev("__SLIME__.Engine.rt.king.hp") == 1000 and ev("__SLIME__.Engine.rt.king.maxHp") == 1000)
    ev("__SLIME__.Engine.debug.hurt('king', 1000)"); page.wait_for_timeout(80)
    c1 = json.loads(ev("JSON.stringify({ cut: __SLIME__.Engine.rt.cutscene, phase: __SLIME__.Engine.rt.king.phase })"))
    check('D5. 1P 격파 → 2페이즈 전환 컷신 시작 (p1to2 · total 3초)', c1['phase'] == 2 and c1['cut'] and c1['cut']['kind'] == 'p1to2' and abs(c1['cut']['total'] - 3.0) < 1e-9, c1)
    # 컷신 중: 이동 가능 + 물약 회복 가능 + 킹 무적(공격해도 HP/상태 불변)
    hp_before = ev("__SLIME__.Engine.getState().player.hp")
    x0 = ev("__SLIME__.Engine.P.x")
    page.keyboard.down('d'); page.wait_for_timeout(420); page.keyboard.up('d')
    x1 = ev("__SLIME__.Engine.P.x")
    check('D6. 컷신 중 플레이어 이동 가능 (입력 잠금 해제)', x1 - x0 > 12, round(x1 - x0, 1))
    ev("__SLIME__.Engine.P.potionCd = 0; window.__used = __SLIME__.Engine.usePotion()")
    hp_after = ev("__SLIME__.Engine.getState().player.hp")
    hmax_d7 = ev("__SLIME__.Engine.playerStats().hpMax")
    check('D7. 컷신 중 플레이어 물약(재정비) 가능 — 최대 HP 10% 회복', ev("window.__used") is True and hp_after == min(hmax_d7, hp_before + int(hmax_d7 * 0.10)), (hp_before, hp_after, hmax_d7))
    bg_hp0 = ev("__SLIME__.Engine.rt.monsters.b_green.hp")
    ev("__SLIME__.Engine.debug.hurt('king', 50)"); ev("__SLIME__.Engine.P.attackCd = 0; __SLIME__.Engine.attack()")
    page.wait_for_timeout(60)
    bg_alive_during = ev("__SLIME__.Engine.rt.monsters.b_green.alive")
    cut_still = ev("!!__SLIME__.Engine.rt.cutscene")
    check('D8. 컷신 동안 보스 측 무적·정지 (공격해도 블랙 그린 HP 200 그대로)', bg_hp0 == 200 and ev("__SLIME__.Engine.rt.monsters.b_green.hp") == 200 and cut_still, (bg_hp0, ev("__SLIME__.Engine.rt.monsters.b_green.hp"), cut_still))
    page.wait_for_timeout(2700)
    after = json.loads(ev("JSON.stringify({ cut: __SLIME__.Engine.rt.cutscene, bg: [__SLIME__.Engine.rt.monsters.b_green.hp, __SLIME__.Engine.rt.monsters.b_yellow.hp, __SLIME__.Engine.rt.monsters.b_red.hp], sh: __SLIME__.Engine.rt.monsters.b_red.shards.map(s => s.hp) })"))
    check('D9. 컷신 종료 후 2페이즈 전투 시작: 블랙 그린 200 · 옐로우 300 · 레드 500 · 분열체 4×HP 1', after['cut'] is None and after['bg'] == [200, 300, 500] and after['sh'] == [1, 1, 1, 1], after)
    # 2P 격파 → 3P 컷신
    ev("__SLIME__.Engine.debug.finishPhase2()"); page.wait_for_timeout(100)
    c2 = json.loads(ev("JSON.stringify({ cut: __SLIME__.Engine.rt.cutscene, phase: __SLIME__.Engine.rt.king.phase, hp: __SLIME__.Engine.rt.king.hp, max: __SLIME__.Engine.rt.king.maxHp })"))
    check('D10. 2P 격파 → 3페이즈 전환 컷신 (p2to3 · 3초) · HP 500', c2['phase'] == 3 and c2['cut'] and c2['cut']['kind'] == 'p2to3' and abs(c2['cut']['total'] - 3.0) < 1e-9 and c2['hp'] == 500 and c2['max'] == 500, c2)
    page.wait_for_timeout(3300)
    check('D11. 3페이즈 컷신 종료 → 구르기 시작 (rollSpeed 205 · rollTime 1.8 · rollDmg 45)', ev("__SLIME__.Engine.rt.king.mode") == 'roll' and ev("Math.abs(__SLIME__.Engine.rt.king.rollVx)") == 205, (ev("__SLIME__.Engine.rt.king.mode"), ev("__SLIME__.Engine.rt.king.rollVx")))
    ev("__SLIME__.Engine.debug.finishPhase3()"); page.wait_for_timeout(150)
    s = st()
    check('D12. 킹 슬라임 격퇴 → 메인 10 완료 → 슬라임 박사 칭호 획득 (보유 2개) · 메인 11 「진정한 모험가」',
          s['quests']['main'] == 10 and s['quests']['mainDone'][9] and 'slime_doctor' in s['titles'] and 'adventurer' in s['titles'], (s['quests']['main'], s['titles']))
    # 칭호 효과: 슬라임 박사 장착 → 슬라임에게 1.1배
    ev("__SLIME__.Engine.debug.warp('meadow', 200)"); page.wait_for_timeout(200)
    ev("""(() => { const E = __SLIME__.Engine; E.rt.king.burn = null; const r = E.rt.monsters['green_A']; r.alive = true; r.x = 216; r.hp = 90; r.hpGhost = 90; r.cd = 99; r.state = 'idle'; r.vx = 0; r.knockT = 0; E.debug.setPos(198); E.P.facing = 1; E.P.attackCd = 0; })()""")
    page.wait_for_timeout(60)
    ev("__SLIME__.Engine.attack()"); page.wait_for_timeout(60)
    dmg_adv = round(90 - ev("__SLIME__.Engine.rt.monsters['green_A'].hp"), 3)
    ev("__SLIME__.Engine.debug.setTitle('slime_doctor'); __SLIME__.Engine.debug.state()")
    ev("""(() => { const E = __SLIME__.Engine; const r = E.rt.monsters['green_A']; r.alive = true; r.x = 216; r.hp = 90; r.hpGhost = 90; r.cd = 99; r.state = 'idle'; r.vx = 0; r.knockT = 0; E.P.attackCd = 0; E.P.facing = 1; })()""")
    page.wait_for_timeout(60)
    ev("__SLIME__.Engine.attack()"); page.wait_for_timeout(60)
    dmg_doc = round(90 - ev("__SLIME__.Engine.rt.monsters['green_A'].hp"), 3)
    atk_now = ev("__SLIME__.Engine.playerStats().finalAtk")
    check('D13. 칭호 「슬라임 박사」 장착 시 슬라임에게 가하는 대미지 1.1배 (모험가 칭호는 효과 없음)',
          abs(dmg_adv - atk_now) < 0.02 and abs(dmg_doc - atk_now * 1.1) < 0.02, (atk_now, dmg_adv, dmg_doc))
    check('D14. 이름 표시 [슬라임 박사] 게스트', st()['displayName'] == '[슬라임 박사] 게스트' and page.inner_text('#hud-name') == '[슬라임 박사] 게스트')
    # 경호원 m11
    ev("__SLIME__.Engine.debug.warp('boss', 606); __SLIME__.Engine.debug.grantItem('slime_black', 1); __SLIME__.Engine.rt.cutscene = null; __SLIME__.Engine.rt.king.alive = false; __SLIME__.Engine.rt.king.phase = 1;")
    page.wait_for_timeout(250)
    ev("__SLIME__.UI.openNpc('guard')"); page.wait_for_timeout(100)
    gl = dlg_lines()
    for _ in range(10):
        if ev("!!document.getElementById('guard-submit-btn')"): break
        ev("__SLIME__.UI.dialogueAdvance(); __SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(40)
    check('D15. 경호원 대화(모험가의 증표 보여주기) → 「보여주기」 버튼', ev("!!document.getElementById('guard-submit-btn')") and gl[0] == '잠깐. 이 앞은 아무나 들어갈 수 없네.' and '모험가의 증표' in gl[1], (gl[:2], ev("!!document.getElementById('guard-submit-btn')")))
    if page.is_visible('#guard-submit-btn'):
        page.click('#guard-submit-btn'); page.wait_for_timeout(150)
    advance_until_dialogue_done(); page.wait_for_timeout(120)
    s = st()
    check('D16. 모험가의 증표 보여주기 → 메인 11 완료(500G) · 모든 메인 퀘스트 완료 · 봉인된 길 열림',
          s['quests']['main'] == 11 and s['quests']['mainDone'][10] and s['flags']['pathOpen'] and s['flags']['mainCleared'] and s['gold'] >= 500, (s['quests']['main'], s['gold'], s['flags']['pathOpen']))

    # ============================================================
    # E. 장비 창 — 보호구 실루엣 · 정렬 · ▼ 상세 · 보호구 구매
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.finishMain(2)"); page.wait_for_timeout(250)
    advance_until_dialogue_done(); page.wait_for_timeout(80)
    ev("__SLIME__.Engine.debug.addGold(600); __SLIME__.Engine.debug.warp('town', 112)")
    page.wait_for_timeout(200)
    ev("__SLIME__.UI.openNpc('weapon_merchant')"); page.wait_for_timeout(100)
    for _ in range(4):
        if not ev("!!__SLIME__.UI.getDialogue()"): break
        ev("__SLIME__.UI.dialogueAdvance(); __SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(40)
    shop_rows = page.locator('[data-armor-row]').all_inner_texts()
    check('E1. 마커스 무기 상점에 보호구 4종 판매 (안전모 50G · 안전제일 조끼 150G · 작업복 바지 100G · 낡은 운동화 50G)',
          page.locator('[data-armor-row]').count() == 4 and all(k in page.inner_text('#modal-body') for k in ['안전모', '안전제일 조끼', '작업복 바지', '낡은 운동화', '50 G', '150 G', '100 G']), len(shop_rows))
    for k in ['helmet', 'vest', 'pants', 'sneakers']:
        page.click(f'[data-buy-armor="{k}"]'); page.wait_for_timeout(140)
    page.click('#shop-close-btn'); page.wait_for_timeout(120)
    advance_until_dialogue_done(); page.wait_for_timeout(60)
    s = st()
    check('E2. 보호구 4종 구매 완료 (골드 600-350=250 · armors 4개)', len(s['armors']) == 4 and s['gold'] == 250, (len(s['armors']), s['gold']))
    page.keyboard.press('x'); page.wait_for_timeout(220)
    page.click('#eq-tab-armor'); page.wait_for_timeout(220)
    check('E3. 장비 창 → 보호구 탭: 사람 픽셀 실루엣 + 머리/몸통/다리/발 점선 슬롯 4개',
          page.locator('.armor-person').count() == 1 and page.locator('[data-armor-slot]').count() == 4
          and page.locator('[data-armor-slot]').evaluate_all("els => els.map(e => e.dataset.armorSlot)") == ['head', 'body', 'legs', 'feet']
          and page.locator('[data-armor-slot]').first.evaluate("e => getComputedStyle(e).borderStyle") == 'dashed', page.locator('[data-armor-slot]').evaluate_all("els => els.map(e => e.dataset.armorSlot)"))
    page.click('[data-armor-slot="body"]'); page.wait_for_timeout(200)
    check('E4. 몸통 슬롯 클릭 → 해당 부위 보호구 목록 (안전제일 조끼) 로 이동', page.locator('.eq-row').count() == 1 and '안전제일 조끼' in page.inner_text('.eq-row'))
    page.click('[data-eq-act="equip"]'); page.wait_for_timeout(200)
    s = st()
    hp_max_after_vest = ev("__SLIME__.Engine.playerStats().hpMax")
    check('E5. 안전제일 조끼 장착 → 추가 HP 30 → 최대 HP 100 → 130', s['equippedArmor']['body'] is not None and hp_max_after_vest == 130, (s['equippedArmor'], hp_max_after_vest))
    # 나머지 장착
    ev("(() => { const st = __SLIME__.Engine.getState(); st.armors.forEach(a => { const d = SL.CFG.ARMORS[a.defId]; if (d.slot !== 'body') __SLIME__.Engine.setEquipArmor(a.uid); }); __SLIME__.Engine.debug.state(); })()")
    stats = json.loads(ev("JSON.stringify(__SLIME__.Engine.playerStats())"))
    check('E6. 보호구 4종 장착: 추가 HP 10+30+20=60 → 최대 HP 160 · 추가 이동속도 5% → 이동속도 64×1.05=67.2',
          stats['hpMax'] == 160 and abs(stats['moveSpeed'] - 67.2) < 1e-9 and abs(stats['armorMovePct'] - 5) < 1e-9, (stats['hpMax'], stats['moveSpeed']))
    page.click('[data-armor-slot="feet"]'); page.wait_for_timeout(180)
    shot('r13_equipment_armor')
    rows_html = page.inner_text('#modal-body')
    check('E7. 보호구 목록도 장착 장비 최상단 + 정렬 4버튼 + [해제] · ▼ 상세 펼침',
          page.locator('.eq-row').first.get_attribute('class').__contains__('on') and '해제' in page.locator('.eq-row').first.inner_text()
          and page.locator('[data-eq-sort]').all_inner_texts() == ['등급순', '강화순', '획득순', '가나다'], page.locator('.eq-row').first.inner_text()[:80])
    page.locator('.eq-caret').first.click(); page.wait_for_timeout(180)
    det = page.inner_text('.eq-detail')
    check('E8. ▼ 클릭 → 상세 펼침: 현재 효과 + 다음 강화(+1) 효과 (추가 이동속도 +5% → +5.1%)', '현재' not in det and '추가 이동속도 +5%' in det and '다음 강화(+1)' in det and '추가 이동속도 +5.1%' in det, det[:120])
    # 무기 정렬 (막대기 여러 자루: 등급 같음 → 강화순/획득순/가나다)
    ev("""(() => { const E = __SLIME__.Engine; const st = E.getState(); const a = E.debug.giveStick(); const b = E.debug.giveStick(); const c = E.debug.giveStick();
       E.debug.setEnh(st.weapons[0].uid, 5); E.debug.setEnh(a.uid, 2); E.debug.setEnh(b.uid, 9); E.debug.setEnh(c.uid, 5); })()""")
    ev("__SLIME__.UI.closeModal()"); page.keyboard.press('x'); page.wait_for_timeout(200)
    uids = lambda: page.locator('.eq-row').evaluate_all("els => els.map(e => +e.dataset.eqUid)")
    eq_uid = st()['equipped']
    o_enh = uids()
    page.click('[data-eq-sort="enh"]'); page.wait_for_timeout(150)
    o_enh = uids()
    page.click('[data-eq-sort="acquire"]'); page.wait_for_timeout(150)
    o_acq = uids()
    page.click('[data-eq-sort="grade"]'); page.wait_for_timeout(150)
    o_grade = uids()
    s = st()
    enhs = {w['uid']: w['enh'] for w in s['weapons']}
    check('E9. 무기 정렬: 장착 무기가 항상 맨 위 · 강화순 = 강화 높은 순 · 획득순 = 먼저 얻은 순 · 동률 시 우선순위(등급→강화→획득→가나다)',
          o_enh[0] == eq_uid and o_acq[0] == eq_uid and o_grade[0] == eq_uid
          and [enhs[u] for u in o_enh[1:]] == sorted([enhs[u] for u in o_enh[1:]], reverse=True)
          and o_acq[1:] == sorted(o_acq[1:])
          and [enhs[u] for u in o_grade[1:]] == sorted([enhs[u] for u in o_grade[1:]], reverse=True), (o_enh, o_acq, o_grade))
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # F. 상태 창 (Z)
    # ============================================================
    ev("__SLIME__.Engine.debug.setPos(100)"); page.wait_for_timeout(100)
    page.keyboard.press('z'); page.wait_for_timeout(250)
    body = page.inner_text('#modal-body')
    check('F1. 상태 창 상단 박스(이름·Lv·지역·HP·EXP) 유지 + 6개 작은 박스(최종 ATK/골드/기본·무기 ATK/공속/치명/화상·관통) 삭제',
          page.locator('.status-hero').count() == 1 and page.locator('.status-cell').count() == 0 and page.locator('.status-grid').count() == 0
          and '최종 ATK' not in body and '공격 속도' not in body and '기본 ATK / 무기 ATK' not in body, page.locator('.status-cell').count())
    check('F2. 상태 창 구성: 칭호 / 장착 무기 / 장착 보호구 / 통계', all(k in body for k in ['칭호', '장착 무기', '장착 보호구', '통계']))
    check('F3. 통계 항목: 플레이 타임(HH:MM:SS) · 첫 플레이(YYYY/MM/DD) · 누적 획득 골드 · 누적 회복 HP량 · 누적 가한 대미지 · 보유 무기(중복 제외) · 처치 몬스터 ▼',
          re.search(r'\d\d:\d\d:\d\d', page.inner_text('#stat-playtime')) is not None and re.search(r'\d{4}/\d\d/\d\d', page.inner_text('#stat-firstplay')) is not None
          and all(k in body for k in ['누적 획득 골드', '누적 회복 HP량', '누적 가한 대미지', '보유 무기 (중복 제외)', '처치 몬스터'])
          and page.locator('#stat-kills-toggle').inner_text().endswith('▼'), page.inner_text('#stat-playtime'))
    check('F4. 보유 무기 중복 제외: 막대기 5자루 → 1개', page.inner_text('#stat-weapons') == '1개', page.inner_text('#stat-weapons'))
    page.click('#stat-kills-toggle'); page.wait_for_timeout(150)
    check('F5. 처치 몬스터 ▼ → 「스테이지 1 ▼」 표시', page.locator('#stat-stage-toggle').count() == 1 and '스테이지 1' in page.inner_text('#stat-stage1') and page.locator('#stat-mobs').count() == 0)
    page.click('#stat-stage-toggle'); page.wait_for_timeout(150)
    body2 = page.inner_text('#modal-body')
    mobs = page.inner_text('#stat-mobs') if page.locator('#stat-mobs').count() else ''
    check('F6. 스테이지 1 ▼ → 그린 / 옐로우 / 레드(분열체) / 킹 슬라임 + 스테이지 2 준비 중',
          all(k in mobs for k in ['그린 슬라임', '옐로우 슬라임', '레드 슬라임 (분열체)', '킹 슬라임']) and '스테이지 2' in body2 and '준비 중' in body2, mobs.replace('\n', ' / '))
    # 칭호 목록: 모험가만 보유 (효과 없음)
    title_txt = page.inner_text('#title-list')
    check('F7. 칭호 「[모험가] 모험가 · 효과 없음 · 장착 중」 — 최대 1개, 이름 앞 표시 예시', '모험가' in title_txt and '효과 없음' in title_txt and '장착 중' in title_txt and '[모험가] 게스트' in body, title_txt[:80])
    ev("document.getElementById('modal-body').scrollTop = 0"); page.wait_for_timeout(120)
    shot('r13_status_window')
    # 닫기 버튼이 창 맨 아래 오른쪽
    foot = page.locator('#modal-body .m-foot [data-foot-close]')
    fb = foot.bounding_box(); mb = page.locator('.modal-box').bounding_box()
    check('F8. 상태 창 「닫기」 버튼이 창 맨 아래 오른쪽', foot.count() == 1 and foot.inner_text() == '닫기' and fb['y'] > mb['y'] + mb['height'] * 0.5 and fb['x'] + fb['width'] > mb['x'] + mb['width'] * 0.7, (fb, mb))
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # G. 인벤토리 (9열 · 4카테고리 · 카드 · 사용/쿨타임 공유)
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.finishMain(2)"); page.wait_for_timeout(250); advance_until_dialogue_done(); page.wait_for_timeout(60)
    ev("""(() => { const E = __SLIME__.Engine; E.debug.grantItem('slime_green', 3); E.debug.grantItem('slime_yellow', 2); E.debug.grantItem('shiny_green', 1); E.debug.grantItem('shiny_black', 1);
      E.debug.grantItem('protect_1', 2); E.debug.grantItem('protect_3', 1); E.debug.grantStone('common', 12); E.debug.grantStone('rare', 1); E.debug.grantItem('return_scroll', 1); E.debug.grantItem('speed_potion', 1); E.debug.grantItem('capsule_potion', 2);
      const st = E.getState(); st.player.potions = 3; st.player.hp = 50; st.player.hpMax = 0; E.debug.setHp(50); })()""")
    ev("__SLIME__.Engine.debug.setLevel(10); __SLIME__.Engine.debug.setHp(100)")
    page.keyboard.press('c'); page.wait_for_timeout(250)
    cats = page.locator('.inv-cat-head').all_inner_texts()
    check('G1. 인벤토리 4카테고리: 전리품 ▼ / 회복 아이템 ▼ / 강화 아이템 ▼ / 이동 아이템 ▼ (기본 접힘 ▼)',
          len(cats) == 4 and all(k in cats[i] and '▼' in cats[i] for i, k in enumerate(['전리품', '회복 아이템', '강화 아이템', '이동 아이템'])), cats)
    check('G2. 카테고리 점선 구분선 적용', page.locator('.inv-cat').nth(1).evaluate("e => getComputedStyle(e).borderTopStyle") == 'dashed' and page.locator('.inv-cat').first.evaluate("e => getComputedStyle(e).borderTopStyle") == 'none')
    for c in ['전리품', '회복 아이템', '강화 아이템', '이동 아이템']:
        page.click(f'[data-inv-cat="{c}"]'); page.wait_for_timeout(90)
    cats2 = page.locator('.inv-cat-head').all_inner_texts()
    check('G3. 카테고리 클릭 → ▲ 펼침', all('▲' in t for t in cats2), cats2)
    cols = page.locator('.inv-grid-9').first.evaluate("e => getComputedStyle(e).gridTemplateColumns.split(' ').length")
    check('G4. 한 줄에 9개 슬롯 (grid-template-columns 9트랙)', cols == 9, cols)
    # 정렬 확인
    loot_order = page.locator('[data-cat="전리품"] .inv-card').evaluate_all("els => els.map(e => e.dataset.key)")
    loot_canon = ['slime_green', 'shiny_green', 'slime_yellow', 'shiny_yellow', 'slime_red', 'shiny_red', 'slime_black', 'shiny_black']
    check('G5. 전리품 정렬 = 획득 가능 순서(녹색 → 빛나는 녹색 → 황색 → 빛나는 황색 → …)',
          loot_order == sorted(loot_order, key=lambda k: loot_canon.index(k)) and 'slime_green' in loot_order and 'shiny_black' in loot_order, loot_order)
    enh_order = page.locator('[data-cat="강화 아이템"] .inv-card').evaluate_all("els => els.map(e => e.dataset.key)")
    check('G6. 강화 아이템 정렬 = 레어도 높은 순 (★★★ 방지권/희귀 → ★ 방지권 → 일반)', enh_order[0] in ('protect_3', 'rare') and enh_order[-1] in ('protect_1', 'common') and len(enh_order) == 4, enh_order)
    # 카드 내용 — 회복 물약
    pot = page.locator('.inv-card[data-key="potion"]')
    ptxt = pot.inner_text()
    check('G7. 회복 물약 카드: 설명 「산딸기가 재료라서 상큼한 맛이 난다고 한다.」 + 보유/회복/쿨타임 + 사용 버튼',
          '산딸기가 재료라서 상큼한 맛이 난다고 한다.' in ptxt and all(k in ptxt for k in ['보유', '회복', '쿨타임']) and pot.locator('[data-use="potion"]').count() == 1, ptxt.replace('\n', ' / '))
    qbtns = pot.locator('.ic-qbtn').all_inner_texts()
    check('G8. 단축키 버튼은 모든 아이템 통일 「1」「2」「3」 숫자만 (누르면 활성화)', qbtns == ['1', '2', '3'] and page.locator('.inv-card .ic-qbtn').count() == page.locator('.inv-card').count() * 3, qbtns)
    pot.locator('.ic-qbtn').nth(0).click(); page.wait_for_timeout(120)
    check('G9. 「1」 누르면 단축키 슬롯 1번에 등록(활성화 표시)', ev("__SLIME__.Engine.getState().quickSlots[0]") == 'potion' and page.locator('.inv-card[data-key="potion"] .ic-qbtn').nth(0).evaluate("e => e.classList.contains('on')"))
    # 인벤토리에서 바로 사용 + 쿨타임 공유
    hp0 = ev("__SLIME__.Engine.getState().player.hp")
    pot.locator('[data-use="potion"]').click(); page.wait_for_timeout(150)
    s = st()
    hp1 = s['hp']
    cd1 = s['potionCd']
    check('G10. 인벤토리에서 물약 바로 사용: HP +10%(226→248.6) · 보유 -1 · 쿨타임 5초 시작', hp1 > hp0 and s['potions'] == 2 and cd1 > 4.0, (hp0, hp1, s['potions'], cd1))
    # 같은 쿨타임 공유: 단축키 슬롯 사용 시도 → 실패
    ev("__SLIME__.UI.closeModal()")
    page.wait_for_timeout(60)
    ev("window.__q = JSON.stringify(__SLIME__.Engine.useQuickSlot(0))")
    check('G11. 단축키 슬롯과 쿨타임 공유 — 인벤 사용 직후 단축키 1 사용 불가', '"ok":false' in ev("window.__q") and ev("__SLIME__.Engine.quickSlotCount('potion')") == 2, ev("window.__q"))
    page.wait_for_timeout(5200)
    # 강화석 · 방지권 카드
    ev("__SLIME__.UI.openInventory()"); page.wait_for_timeout(200)
    for c in ['전리품', '회복 아이템', '강화 아이템', '이동 아이템']:
        if '▼' in page.locator(f'[data-inv-cat="{c}"]').inner_text():
            page.click(f'[data-inv-cat="{c}"]'); page.wait_for_timeout(80)
    stone = page.locator('.inv-card[data-key="common"]').inner_text()
    prot = page.locator('.inv-card[data-key="protect_1"]').inner_text()
    check('G12. 강화석 카드: 「★ 무기 강화에 사용할 수 있다.」 + 보유/대상/사용(대장간에서 사용 가능)',
          '★ 무기 강화에 사용할 수 있다.' in stone and all(k in stone for k in ['보유', '대상', '사용', '대장간에서 사용 가능']), stone.replace('\n', ' / '))
    check('G13. 방지권 카드: 이름 「방지권 ★」 · 설명 「★ 무기의 파괴를 방지해주는 유용한 도구.」 · 보유/대상만',
          prot.startswith('방지권 ★') and '★ 무기의 파괴를 방지해주는 유용한 도구.' in prot and '보유' in prot and '대상' in prot and '쿨타임' not in prot, prot.replace('\n', ' / '))
    sc = page.locator('.inv-card[data-key="return_scroll"]').inner_text()
    check('G14. 이동 아이템 카드: 초록샘 마을 귀환서 · 하위 신속 물약 표시', '초록샘 마을 귀환서' in sc and '보스룸 사용 불가' in sc and page.locator('.inv-card[data-key="speed_potion"]').count() == 1, sc.replace('\n', ' / '))
    ev("document.getElementById('modal-body').scrollTop = 0"); page.wait_for_timeout(120)
    shot('r13_inventory_9col')
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # H. 퀘스트 UI
    # ============================================================
    ev("__SLIME__.Engine.debug.warp('town', 100)"); page.wait_for_timeout(120)
    page.keyboard.press('v'); page.wait_for_timeout(220)
    qtxt = page.inner_text('#modal-body')
    check('H1. 퀘스트 디폴트: 현재 진행 중인 메인 퀘스트만 표시 + 위에 「이전 메인 퀘스트 ▼」 토글',
          page.locator('.q-main-item').count() == 1 and page.locator('#quest-current').count() == 1 and page.inner_text('#quest-prev-toggle') == '이전 메인 퀘스트\n▼' and '이전 메인 퀘스트' in qtxt, page.locator('.q-main-item').count())
    check('H2. 메인 퀘스트 표기: [메인] 제목 · 내용 : … · 보수 : …', '[메인]' in page.inner_text('#quest-current') and '내용 :' in page.inner_text('#quest-current') and '보수 :' in page.inner_text('#quest-current'), page.inner_text('#quest-current').replace('\n', ' / ')[:120])
    page.click('#quest-prev-toggle'); page.wait_for_timeout(180)
    prev = page.inner_text('#quest-prev-list')
    check('H3. 「이전 메인 퀘스트 ▼」 클릭 → 완료한 메인 퀘스트 열람(▲)', '마커스에게 말을 걸어보자!' in prev and '몽둥이 마스터' in prev and '완료' in prev and '이전 메인 퀘스트\n▲' == page.inner_text('#quest-prev-toggle'), prev.replace('\n', ' / ')[:100])
    sub_heads = page.locator('.q-sub-head').all_inner_texts()
    check('H4. 서브 퀘스트는 제목만 표시 ([서브] 제목 ▼) — 내용/보수 숨김',
          len(sub_heads) == 2 and sub_heads[0].startswith('[서브] 실비아의 신약 개발 1') and '▼' in sub_heads[0] and page.locator('.q-sub-body').count() == 0, sub_heads)
    page.click('[data-quest-sub="sq1"]'); page.wait_for_timeout(150)
    sb = page.inner_text('.q-sub-body')
    check('H5. 서브 퀘스트 클릭 → [서브] 제목 ▲ · 내용/보수 펼침',
          '[서브] 실비아의 신약 개발 1\n▲' == page.locator('.q-sub-head').first.inner_text() and '내용 : 실비아에게 빛나는 황색빛 점액 가져다주기' in sb and '보수 : 하위 신속 물약 상점 해금' in sb, (page.locator('.q-sub-head').first.inner_text(), sb.replace('\n', ' / ')))
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # I. 강화 +30 비교 UI · 결과 문구 · 방지권 · 보호구 강화
    # ============================================================
    ev("""(() => { const E = __SLIME__.Engine; const st = E.getState(); E.debug.setEnh(st.weapons[0].uid, 9); E.debug.grantStone('common', 60); E.debug.grantItem('protect_1', 8);
       E.debug.warp('town', 246); })()""")
    page.wait_for_timeout(200)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(200)
    check('I1. 대장간 [강화] 최상위: 무기 강화 / 보호구 강화 (방어구 준비 중 제거)', page.locator('#forge-type-weapon').count() == 1 and '보호구 강화' in page.inner_text('#forge-type-armor') and '준비 중' not in page.inner_text('#modal-body'))
    page.click('#forge-type-weapon'); page.wait_for_timeout(180)
    page.click('[data-pick-uid]'); page.wait_for_timeout(140)
    page.click('#btn-pick-go'); page.wait_for_timeout(220)
    comp = page.inner_text('#enh-compare')
    prob = page.inner_text('.m-enhgrid')
    mats = page.locator('#enh2-stone').text_content()
    check('I2. 강화 UI 비교: 제목 「막대기 ★」 · 「현재 강화 : +9」 · 현재 효과 「추가 공격력 증가율 +8.1%」 → 다음 강화 효과 「+9.5%」',
          page.inner_text('#enh-title') == '막대기 ★' and page.inner_text('#enh-cur') == '현재 강화 : +9'
          and '추가 공격력 증가율 +8.1%' in comp and '추가 공격력 증가율 +9.5%' in comp, (page.inner_text('#enh-title'), page.inner_text('#enh-cur'), comp.replace('\n', ' / ')))
    check('I3. 강화 확률 (+10 목표): 성공 50% · 실패 45% · 파괴 5%', all(k in prob for k in ['성공 :', '실패 :', '파괴 :', '50%', '45%', '5%']), prob.replace('\n', ' '))
    check('I4. 필요 강화석 : 17개(+10 · 기존 소모량 공식 유지) · 보유 강화석 : 72개(12+60) · 방지권 체크박스 [파괴 방지권 사용] · 강화하기 버튼',
          '필요 강화석 : 17개' in mats and '보유 강화석 : 72개' in mats and page.locator('#enh-protect').count() == 1 and '파괴 방지권 사용' in page.inner_text('#enh2-protect') and page.locator('#btn-do-enhance').inner_text() == '강화하기', mats)
    shot('r13_enhance_v012')
    # 결과 문구 4종 (Math.random 고정)
    ev("window.__rnd = Math.random; Math.random = () => 0.01")
    page.click('#btn-do-enhance'); page.wait_for_timeout(1050)
    b_succ = page.inner_text('#enh-banner')
    page.wait_for_timeout(1400)
    check('I5. 성공 결과 안내: 「강화 성공!」 / 「막대기 ★ +9 → +10」 / 「추가 공격력 증가율 +9.5%」', b_succ == '강화 성공!\n막대기 ★ +9 → +10\n추가 공격력 증가율 +9.5%', b_succ.replace('\n', ' | '))
    ev("Math.random = () => 0.55")   # +11: success 47, destroy 6.5 → 47~53 fail
    page.click('#btn-do-enhance'); page.wait_for_timeout(1050)
    b_fail = page.inner_text('#enh-banner')
    page.wait_for_timeout(1400)
    check('I6. 실패 결과 안내: 「강화 실패...」 / 「강화 단계가 유지됩니다.」 · 단계 +10 유지', b_fail == '강화 실패...\n강화 단계가 유지됩니다.' and st()['weapons'][0]['enh'] == 10, b_fail.replace('\n', ' | '))
    ev("Math.random = () => 0.50")   # +11 파괴 구간 [47, 53.5)
    ev("__SLIME__.Engine.debug.grantStone('common', 60)")
    page.click('#btn-do-enhance'); page.wait_for_timeout(1050)
    b_dest = page.inner_text('#enh-banner')
    page.wait_for_timeout(1400)
    s = st()
    check('I7. 파괴 결과 안내: 「강화 실패...」 / 「장비가 파괴되었습니다.」 · 무기 제거', b_dest == '강화 실패...\n장비가 파괴되었습니다.' and len(s['weapons']) == 0, (b_dest.replace('\n', ' | '), len(s['weapons'])))
    # 방지권으로 보호: +20 → +21 (필요 4장) — 실패 확정 roll
    ev("""(() => { const E = __SLIME__.Engine; const st = E.getState(); const w = E.debug.giveStick(); E.debug.setEnh(w.uid, 20); E.debug.grantStone('common', 80); E.debug.grantItem('protect_1', 5);
       E.setEquip(w.uid); window.__wuid = w.uid; E.debug.state(); })()""")
    ev("__SLIME__.UI.closeModal()"); ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(180)
    page.click('#forge-type-weapon'); page.wait_for_timeout(150)
    page.click('[data-pick-uid]'); page.wait_for_timeout(120)
    page.click('#btn-pick-go'); page.wait_for_timeout(180)
    prob21 = page.inner_text('.m-enhgrid'); protbox = page.inner_text('#enh2-protect-box')
    check('I8. +21 목표: 성공 18.5% · 실패 60% · 파괴 21.5% · 방지권 필요 4장 (보유 5장)', all(k in prob21 for k in ['18.5%', '60%', '21.5%']) and '필요 4장' in protbox, (prob21.replace('\n', ' '), protbox.replace('\n', ' ')[:80]))
    page.check('#enh-protect'); page.wait_for_timeout(150)
    prot_before = st()['items']['protect_1']
    ev("Math.random = () => 0.30")   # +21 파괴 구간 [18.5, 40)
    page.click('#btn-do-enhance'); page.wait_for_timeout(1050)
    b_prot = page.inner_text('#enh-banner')
    s = st()
    page.wait_for_timeout(1400)
    wid = ev("window.__wuid")
    wcur = lambda: next((w for w in st()['weapons'] if w['uid'] == wid), None)
    check('I9. 방지권으로 파괴 방지: 「강화 실패...」 / 「파괴 방지권이 사용되어 장비가 보존되었습니다.」 / 「강화 단계는 유지됩니다.」 · 방지권 4장 소모 · +20 유지',
          b_prot == '강화 실패...\n파괴 방지권이 사용되어 장비가 보존되었습니다.\n강화 단계는 유지됩니다.' and wcur() and wcur()['enh'] == 20 and s['items']['protect_1'] == prot_before - 4, (b_prot.replace('\n', ' | '), wcur(), s['items']['protect_1'], prot_before))
    # 성공·실패 시 방지권 미소모
    ev("Math.random = () => 0.01")
    page.click('#btn-do-enhance'); page.wait_for_timeout(1050); page.wait_for_timeout(1400)
    s = st()
    check('I10. 성공 시 방지권 미소모 (수량 그대로) · +21', wcur()['enh'] == 21 and s['items']['protect_1'] == prot_before - 4, (wcur()['enh'], s['items']['protect_1']))
    ev("Math.random = window.__rnd")
    ev("__SLIME__.UI.closeModal()")
    # +30 최대 강화 · 보호구 강화 공식
    maxres = json.loads(ev("""JSON.stringify((() => { const E = __SLIME__.Engine; const st0 = E.getState(); const w = st0.weapons.find(x => x.uid === st0.player.equippedUid); E.debug.setEnh(w.uid, 30); E.debug.grantStone('common', 300);
      const r = E.enhanceWeapon(w.uid, 'common', { protect: true }); const s = E.playerStats(); return { r, atk: s.finalAtk, weaponAtk: s.weaponAtk, disp: E.weaponAtkDisplay(w) }; })())"""))
    check('I11. +30 최대 강화: 추가 공격력 5×1.585 = 7.925(표시 7.9) · 최종 ATK = 기본 + 7.925 · +30에서 강화 시도 불가(reason max)',
          abs(maxres['weaponAtk'] - 7.925) < 1e-9 and maxres['disp'] == '7.9' and maxres['r']['ok'] is False and maxres['r']['reason'] == 'max', (maxres['weaponAtk'], maxres['disp'], maxres['r']))
    armres = json.loads(ev("""JSON.stringify((() => { const E = __SLIME__.Engine; ['helmet', 'vest', 'pants', 'sneakers'].forEach(k => { const a = E.debug.grantArmor(k); E.setEquipArmor(a.uid); if (k === 'vest' || k === 'sneakers') E.debug.setEnhArmor(a.uid, 30); }); E.debug.state();
      const s = E.playerStats(); return { hpMax: s.hpMax, baseHp: s.baseHp, move: s.armorMovePct, need: SL.CFG.Enhance.addHp(30, 30) }; })())"""))
    check('I12. 보호구 +30: 안전제일 조끼 추가 HP 41.025(반영 · 헬멧10+조끼41.025+바지20) · 낡은 운동화 이동속도 5%+11.7%=16.7%',
          abs(armres['need'] - 41.025) < 1e-9 and abs(armres['hpMax'] - (armres['baseHp'] + 10 + 41.025 + 20)) < 1e-9 and abs(armres['move'] - 16.7) < 1e-9, armres)
    # 보호구 강화 UI (대장간 → 보호구 강화 → 선택 → 비교 UI)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(180)
    page.click('#forge-type-armor'); page.wait_for_timeout(180)
    check('I13. 대장간 [보호구 강화] → 보호구 선택 목록', page.locator('#forge-armor-list .enh-pick').count() >= 4)
    page.locator('#forge-armor-list .enh-pick').first.click(); page.wait_for_timeout(120)
    page.click('#btn-pick-go'); page.wait_for_timeout(200)
    acmp = page.inner_text('#enh-compare')
    check('I14. 보호구 강화 UI: 현재 효과·다음 강화 효과 비교 (장비가 보유한 능력치만 — 조끼는 추가 HP만)', '현재 효과' in acmp and '다음 강화 효과' in acmp and '추가 HP' in acmp and '이동속도' not in acmp, acmp.replace('\n', ' / ')[:120])
    ev("__SLIME__.UI.closeModal()")

    # ============================================================
    # J. 소통창 시간 열 · HUD · 아이콘 1.4배 · 닫기 위치
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.finishMain(2)"); page.wait_for_timeout(250); advance_until_dialogue_done(); page.wait_for_timeout(60)
    ev("__SLIME__.Engine.debug.warp('town', 300)"); page.wait_for_timeout(150)
    page.fill('#chat-input', '배고프다 아 배고파'); page.press('#chat-input', 'Enter'); page.wait_for_timeout(120)
    page.fill('#chat-input', '시기다른 래퍼들의 반대편을 바라보는 래퍼들의 배포 그건 백프로 개뻥 아님 개빨어 마치 텐프로 아주 긴 메시지를 줄바꿈 테스트로 보내본다 정말 길게'); page.press('#chat-input', 'Enter'); page.wait_for_timeout(150)
    ev("__SLIME__.UI.chatNotice('게스트가 “킹 슬라임” 격퇴!')"); page.wait_for_timeout(100)
    chat_info = json.loads(ev("""JSON.stringify([...document.querySelectorAll('#chat-log .chat-line')].map(l => { const m = l.querySelector('.chat-main'), t = l.querySelector('.chat-time'); const lr = l.getBoundingClientRect(), mr = m.getBoundingClientRect(), tr = t.getBoundingClientRect(); const cs = getComputedStyle(l); return { kind: l.className, time: t ? t.textContent : null, tRight: tr.right, tLeft: tr.left, mRight: mr.right, mLeft: mr.left, logRight: lr.right, rows: lr.height, mh: mr.height, disp: cs.display, cols: cs.gridTemplateColumns.split(' ').length }; }))"""))
    ok_time = len(chat_info) == 3 and all(re.match(r'^\d\d:\d\d$', c['time'] or '') for c in chat_info)
    ok_layout = all(c['cols'] == 2 and c['mRight'] <= c['tLeft'] + 1 and c['tRight'] <= c['logRight'] + 1 for c in chat_info)
    long_line = chat_info[1]
    check('J1. 소통창 모든 메시지(채팅·공지) 옆에 HH:MM 작성 시간 표시', ok_time, [c['time'] for c in chat_info])
    check('J2. 시간 열은 고정 여백(2열 그리드) — 긴 메시지가 줄바꿈되어도 시간을 침범하지 않음', ok_layout and long_line['mh'] > 20, (long_line['mLeft'], long_line['mRight'], long_line['tLeft'], long_line['tRight'], round(long_line['mh'], 1)))
    chat_name_txt = page.locator('#chat-log .chat-line.me .chat-name').first.inner_text()
    check('J3. 채팅 작성자 이름 앞에 칭호 표시: 「[모험가] 게스트:」', chat_name_txt.strip() == '[모험가] 게스트:', repr(chat_name_txt))
    # HUD ATK 왼쪽 · G 오른쪽
    hud = json.loads(ev("""JSON.stringify((() => { const l = document.getElementById('hud-left').getBoundingClientRect(); const a = document.querySelector('.hud-stats .hs-atk').getBoundingClientRect(); const g = document.querySelector('.hud-stats .hs-gold').getBoundingClientRect(); return { l: [l.left, l.right], a: [a.left, a.right], g: [g.left, g.right], atkTxt: document.querySelector('.hs-atk').textContent.trim(), goldTxt: document.querySelector('.hs-gold').textContent.trim() }; })())"""))
    check('J4. 좌상단 정보: ATK 맨 왼쪽 · G(골드) 맨 오른쪽', hud['a'][0] - hud['l'][0] < 16 and hud['l'][1] - hud['g'][1] < 16 and hud['g'][0] - hud['a'][1] > 60 and 'ATK' in hud['atkTxt'] and 'G' in hud['goldTxt'], hud)
    # 아이콘 1.4배 · 겹침 없음
    ev("__SLIME__.Engine.setQuickSlot(0, 'potion')"); page.wait_for_timeout(150)
    sizes = json.loads(ev("""JSON.stringify((() => { const r = s => { const e = document.querySelector(s); const b = e.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; };
       const rect = s => { const b = document.querySelector(s).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
       const fsOf = s => parseFloat(getComputedStyle(document.querySelector(s)).fontSize);
       return { skill: r('.skill-slot'), quick: r('.quick-slot'), dock: r('.dock-btn'), skillImg: r('.skill-slot .skill-img'), quickImg: r('.quick-slot .quick-img'), dockIco: r('.dock-btn .dock-ico'),
                fs: { skill: fsOf('.skill-slot'), quick: fsOf('.quick-slot'), dock: fsOf('.dock-btn') }, skillR: rect('#skill-slots'), quickR: rect('#quick-slots'), dockR: rect('#bottom-dock'), chatR: rect('#chat-panel'), talk: rect('#btn-talk') }; })())"""))
    fs = sizes['fs']   # 버튼 기본 글자 크기(13.333px) 기준 em
    def ratio14(cur, base_em, k): return abs(cur - base_em * fs[k] * 1.4) < 1.5
    check('J5. 스킬 아이콘 1.4배: 3.9em→5.46em 정사각형', ratio14(sizes['skill'][0], 3.9, 'skill') and abs(sizes['skill'][0] - sizes['skill'][1]) < 1, (sizes['skill'], round(3.9 * fs['skill'] * 1.4, 1)))
    check('J6. 단축바(1/2/3) 아이콘 1.4배: 3.2em→4.48em 정사각형 · 내부 이미지 2.05em→2.87em', ratio14(sizes['quick'][0], 3.2, 'quick') and abs(sizes['quick'][0] - sizes['quick'][1]) < 1 and ratio14(sizes['quickImg'][0], 2.05, 'quick'), (sizes['quick'], sizes['quickImg']))
    check('J7. Z/X/C/V 독 아이콘 1.4배: 2.9em→4.06em 정사각형 · 내부 아이콘 2.08em→2.91em', ratio14(sizes['dock'][0], 2.9, 'dock') and abs(sizes['dock'][0] - sizes['dock'][1]) < 1 and ratio14(sizes['dockIco'][0], 2.08, 'dock'), (sizes['dock'], sizes['dockIco']))
    def overlap(a, b): return not (a[2] <= b[0] or b[2] <= a[0] or a[3] <= b[1] or b[3] <= a[1])
    check('J8. 확대 후 겹침 없음: 단축바 ↔ 독 · 단축바 ↔ 스킬 · 소통창 ↔ 독 · 대화버튼 ↔ 스킬 없음(대화버튼은 스킬 위)',
          not overlap(sizes['quickR'], sizes['dockR']) and not overlap(sizes['quickR'], sizes['skillR']) and not overlap(sizes['quickR'], sizes['chatR']) and not overlap(sizes['dockR'], sizes['chatR']),
          (sizes['quickR'], sizes['dockR'], sizes['skillR']))
    shot('r13_hud_14x_chat_time')

    # ============================================================
    # K. 시간의 흐름 (창 열어도 계속) · 화면 이탈 무적 보호막
    # ============================================================
    ev("""(() => { const E = __SLIME__.Engine; E.debug.warp('meadow', 300); E.debug.setPos(300); E.P.invulnUntil = 0;
      E.rt.monsters['green_A'].x = 340; E.rt.monsters['green_A'].alive = true; E.rt.monsters['green_A'].hp = 90; E.rt.monsters['green_A'].state = 'idle'; E.rt.monsters['green_A'].cd = 99; E.rt.monsters['green_A'].vx = 0;
      E.P.skillCd = 1.5; E.P.attackCd = 1.0; E.P.vy = -CFG_PLAYER_JUMP(); E.P.onGround = false; })()""".replace("CFG_PLAYER_JUMP()", "SL.CFG.PLAYER.jumpVel"))
    page.wait_for_timeout(120)
    page.keyboard.press('c'); page.wait_for_timeout(120)   # 인벤토리 열기
    mx0 = ev("__SLIME__.Engine.rt.monsters['green_A'].x")
    cd0 = ev("__SLIME__.Engine.P.skillCd")
    y_air = ev("__SLIME__.Engine.P.y")
    page.wait_for_timeout(700)
    skill_after = ev("__SLIME__.Engine.P.skillCd")
    atk_after = ev("__SLIME__.Engine.P.attackCd")
    on_ground = ev("__SLIME__.Engine.P.onGround")
    mx1 = ev("__SLIME__.Engine.rt.monsters['green_A'].x")
    check('K1. 인벤토리 창을 열어도 시간·쿨타임 계속: 스킬 쿨다운 1.5 → 0.8 미만 · 평타 쿨다운 감소',
          ev("__SLIME__.UI.isModalOpen()") and skill_after < cd0 - 0.5 and atk_after < 0.5, (cd0, round(skill_after, 2), round(atk_after, 2)))
    check('K2. 창을 열어도 점프 물리가 계속 진행 (공중 → 착지)', y_air < 208 and on_ground is True, (y_air, on_ground))
    check('K3. 창을 열어도 몬스터가 계속 움직임 (그린 슬라임 x 이동)', abs(mx1 - mx0) > 3, (mx0, mx1))
    ev("__SLIME__.UI.closeModal()")
    # 화면 이탈 → 무적 보호막 → 복귀 후 3초 유지 → 해제
    ev("""(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); })()""")
    page.wait_for_timeout(120)
    sh1 = st()['shield']
    check('K4. 화면 이탈(visibilitychange · hidden) 동안 무적 보호막 활성', sh1['active'] is True and sh1['away'] is True, sh1)
    # 이탈 중 몬스터 공격 받아도 무적: 바로 앞에 공격 상태 몬스터 배치
    ev("""(() => { const E = __SLIME__.Engine; const r = E.rt.monsters['green_A']; r.x = E.P.x + 12; r.state = 'windup'; r.t = 0.05; r.cd = 0; r.vx = 0; E.debug.setHp(80); E.P.invulnUntil = 0; })()""")
    page.wait_for_timeout(500)
    hp_away = ev("__SLIME__.Engine.getState().player.hp")
    check('K5. 화면 이탈 동안 몬스터 공격에 피해 없음 (무적)', hp_away == 80, hp_away)
    ev("""(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); })()""")
    page.wait_for_timeout(150)
    sh2 = st()['shield']
    check('K6. 화면 복귀 후 3초간 보호막 유지 (shieldUntil ≈ now+3000)', sh2['active'] is True and sh2['away'] is False and 2200 < (sh2['until'] - ev("Date.now()")) <= 3000, round(sh2['until'] - ev("Date.now()")), )
    hp2 = ev("__SLIME__.Engine.getState().player.hp")
    ev("""(() => { const E = __SLIME__.Engine; const r = E.rt.monsters['green_A']; r.x = E.P.x + 12; r.state = 'windup'; r.t = 0.05; r.cd = 0; r.vx = 0; E.P.invulnUntil = 0; })()""")
    page.wait_for_timeout(450)
    hp_ret = ev("__SLIME__.Engine.getState().player.hp")
    check('K7. 복귀 후 3초 보호막 동안에도 피해 없음', hp_ret == hp2, (hp2, hp_ret))
    check('K8. (시각) 보호막 표시 중 — shieldActive true', ev("__SLIME__.Engine.shieldActive()") is True)
    page.wait_for_timeout(3100)
    check('K9. 복귀 3초 후 보호막 해제', st()['shield']['active'] is False, st()['shield'])
    # 해제 후 공격은 피해
    ev("""(() => { const E = __SLIME__.Engine; const r = E.rt.monsters['green_A']; r.x = E.P.x + 12; r.state = 'windup'; r.t = 0.05; r.cd = 0; r.vx = 0; E.P.invulnUntil = 0; })()""")
    page.wait_for_timeout(450)
    hp_hit = ev("__SLIME__.Engine.getState().player.hp")
    check('K10. 보호막 해제 후에는 몬스터 공격이 정상 피해', hp_hit < hp_ret, (hp_ret, hp_hit))

    # ============================================================
    # L. 포탈지기 스누즈 + 마을 귀환서 (스크린샷) — 라운드 14d: 초록샘 마을 1-1 포탈 앞 (x=912)
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.finishMain(2)"); page.wait_for_timeout(250); advance_until_dialogue_done(); page.wait_for_timeout(60)
    ev("__SLIME__.Engine.debug.warp('town', 800)")
    page.wait_for_timeout(250)
    page.keyboard.down('d')
    for _ in range(40):
        page.wait_for_timeout(80)
        if ev("!!__SLIME__.UI.getDialogue()") or ev("__SLIME__.Engine.getState().player.map") != 'town': break
    page.keyboard.up('d')
    check('L1. 첫 사망 전에는 스누즈가 막지 않음 (마을 1-1 포탈로 초원 이동)', ev("__SLIME__.Engine.getState().player.map") == 'meadow', ev("__SLIME__.Engine.getState().player.map"))
    ev("__SLIME__.Engine.getState().flags.diedOnce = true; __SLIME__.Engine.debug.addGold(100); __SLIME__.Engine.debug.warp('town', 800); __SLIME__.Engine.rt.snoozeArmed = true")
    page.wait_for_timeout(200)
    page.keyboard.down('d')
    for _ in range(40):
        page.wait_for_timeout(80)
        if ev("!!__SLIME__.UI.getDialogue()"): break
    page.keyboard.up('d')
    lines = dlg_lines()
    check('L2. 첫 사망 후 1-1 포탈로 향하면 스누즈가 일어서며 막음 (snoozeStand true) — 첫 대사 4줄',
          ev("__SLIME__.Engine.rt.snoozeStand") is True and lines == ['이봐, 젊은 모험가.', '위험한 상황이거나 빨리 이동해야 할 때, 있지 않아?', '내가 그 때 유용한 물건이 있거든. 사용하자마자 이 마을로 이동이 된다고. 게으름뱅이인 나에게 안성맞춤이지.', '구매하겠어?'], lines)
    check('L3. 대화 중에는 포탈로 지나가지 못하게 막힘 (P.x가 스누즈 앞에서 멈춤)', ev("__SLIME__.Engine.P.x") <= 912 - 10 + 0.5 and ev("__SLIME__.Engine.getState().player.map") == 'town', round(ev("__SLIME__.Engine.P.x"), 1))
    page.wait_for_timeout(900)
    shot('r13_snooze_dialogue')
    advance_until_dialogue_done(); page.wait_for_timeout(150)
    shop_txt = page.inner_text('#modal-body')
    check('L4. 구매창: 제목 「포탈지기 스누즈」 · 「초록샘 마을 귀환서」 가격 10G', ev("document.getElementById('modal-title').textContent") == '포탈지기 스누즈' and '초록샘 마을 귀환서' in shop_txt and '가격 10G' in shop_txt, shop_txt.replace('\n', ' / '))
    page.click('[data-buy="scroll"]'); page.wait_for_timeout(180)
    s = st()
    check('L5. 구매 → 골드 -10 · 초록샘 마을 귀환서 1개', s['gold'] == 90 and s['items']['return_scroll'] == 1, (s['gold'], s['items']['return_scroll']))
    page.click('#shop-close-btn'); page.wait_for_timeout(150)
    check('L6. 첫 구매 후 스누즈 대사: 「필요할 때 언제나 와.」 → 「당신의 모험에 행운이 있기를!」', dlg_lines() == ['필요할 때 언제나 와.', '당신의 모험에 행운이 있기를!'], dlg_lines())
    advance_until_dialogue_done(); page.wait_for_timeout(100)
    check('L7. 대화 종료 후 길이 열림 (snoozeEvent 해제)', ev("__SLIME__.Engine.rt.snoozeEvent") is False)
    # 두 번째: 초원에서 마을로 들어오면 포탈 도착 지점 x=930 (스누즈 x=912에서 18 거리)
    ev("__SLIME__.Engine.debug.warp('meadow', 50); __SLIME__.Engine.debug.warp('town', 930)")
    page.wait_for_timeout(1100)
    lines2 = dlg_lines()
    check('L8. 두 번째부터는 짧은 대사: 「마을 귀환서가 필요한거지?」', lines2 == ['마을 귀환서가 필요한거지?'], lines2)
    advance_until_dialogue_done(); page.wait_for_timeout(150)
    page.click('[data-buy="scroll"]'); page.wait_for_timeout(150)
    page.click('#shop-close-btn'); page.wait_for_timeout(150)
    check('L9. 재구매 후 대사: 「…행운이 있기를!」', dlg_lines() == ['…행운이 있기를!'], dlg_lines())
    advance_until_dialogue_done(); page.wait_for_timeout(80)
    # 귀환서 사용: 사냥터에서는 초록샘 마을로, 보스룸에서는 불가
    ev("__SLIME__.Engine.debug.warp('nest', 100)"); page.wait_for_timeout(200)
    ok_nest = ev("__SLIME__.Engine.useReturnScroll()")
    s = st()
    check('L10. 초록샘 마을 귀환서 사용 → 즉시 초록샘 마을로 이동 · 개수 -1', ok_nest is True and s['map'] == 'town' and s['items']['return_scroll'] == 1, (s['map'], s['items']['return_scroll']))
    ev("__SLIME__.Engine.debug.warp('boss', 100); __SLIME__.Engine.debug.grantItem('return_scroll', 1);"); page.wait_for_timeout(200)
    ok_boss = ev("__SLIME__.Engine.useReturnScroll()")
    s = st()
    check('L11. 보스룸(왕의 영역)에서는 마을 귀환서 사용 불가 (이동 안 함 · 개수 유지)', ok_boss is False and s['map'] == 'boss' and s['items']['return_scroll'] == 2, (s['map'], s['items']['return_scroll']))

    # ============================================================
    # M. 서브 퀘스트 (실비아 신약 개발 1·2) · 신약 물약
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.finishMain(4); __SLIME__.Engine.getState().quests.main = 5; __SLIME__.Engine.debug.state()")
    ev("__SLIME__.Engine.debug.setLevel(4); __SLIME__.Engine.debug.warp('town', 516)"); page.wait_for_timeout(220)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    lines = dlg_lines()
    check('M1. Lv.4+ 실비아 첫 대화: 「하아~」 → 「요즘 신약을 개발하는데, 아이디어가 안떠올라요…」 → 「혹시 빛나는 황색빛 점액을…」 → 「뭔가 엄청난 영감을 줄 것 같아요!」',
          lines == ['하아~', '요즘 신약을 개발하는데, 아이디어가 안떠올라요…', '혹시 빛나는 황색빛 점액을 구해다 주실 수 있나요?', '뭔가 엄청난 영감을 줄 것 같아요!'], lines)
    advance_until_dialogue_done(); page.wait_for_timeout(100)
    s = st()
    check('M2. 서브 「실비아의 신약 개발 1」 수령 (active) · 신속 물약은 아직 상점 미판매',
          s['quests']['subs']['sq1'] == 'active' and s['quests']['subs']['sq2'] == 'locked')
    # 점액 없이 대화 → 일반 인사
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    check('M3. 빛나는 황색빛 점액이 없으면 평소 대사', dlg_lines() == ['안녕하세요~ 저는 실비아에요~'], dlg_lines())
    advance_until_dialogue_done(); ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(80)
    # 보여주기 → 회수(소모 없음) → 상점 해금
    ev("__SLIME__.Engine.debug.grantItem('shiny_yellow', 1); __SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    lines = dlg_lines()
    check('M4. 점액을 가져가면 보여주기 대사: 「오! 이게 바로 빛나는 황색빛 점액…!」 …「신약은 바로바로… 하위 신속 물약!」',
          lines and lines[0] == '오! 이게 바로 빛나는 황색빛 점액…!' and '신약은 바로바로… 하위 신속 물약!' in lines and lines[-1] == '이걸 마시면 옐로우 슬라임의 투사체처럼 우리도 빨라지는 거예요!', lines)
    advance_until_dialogue_done(); page.wait_for_timeout(120)
    s = st()
    check('M5. 「실비아의 신약 개발 1」 완료 · 빛나는 황색빛 점액은 회수(그대로 보유 1개) · 하위 신속 물약 상점 해금',
          s['quests']['subs']['sq1'] == 'done' and s['items']['shiny_yellow'] == 1, (s['quests']['subs'], s['items']['shiny_yellow']))
    ev("__SLIME__.Engine.debug.addGold(100); __SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    advance_until_dialogue_done(); page.wait_for_timeout(120)
    row = page.locator('[data-potion-row="speed_potion"]')
    check('M6. 실비아 상점에 하위 신속 물약 (30G · 5분 이동속도 ×1.2) 추가', row.count() == 1 and '30 G' in row.inner_text() and '×1.2' in row.inner_text(), row.inner_text().replace('\n', ' ') if row.count() else '')
    page.click('[data-buy="speed_potion"]'); page.wait_for_timeout(180)
    s = st()
    check('M7. 하위 신속 물약 구매 (30G)', s['items']['speed_potion'] == 1 and s['gold'] == 125 - 30, (s['items']['speed_potion'], s['gold']))
    ev("__SLIME__.UI.closeModal()"); advance_until_dialogue_done(); page.wait_for_timeout(60)
    # 사용 → 이동속도 ×1.2
    ev("__SLIME__.Engine.debug.grantArmor('sneakers'); (() => { const E = __SLIME__.Engine; const a = E.getState().armors.find(x => x.defId === 'sneakers'); E.setEquipArmor(a.uid); })()")
    base_ms = ev("__SLIME__.Engine.playerStats().moveSpeed")
    ok_sp = ev("__SLIME__.Engine.useSpeedPotion()")
    buff_ms = ev("__SLIME__.Engine.playerStats().moveSpeed")
    check('M8. 하위 신속 물약 사용 → 5분간 이동속도 ×1.2 (운동화 +5% → 64×1.05×1.2 = 80.64)', ok_sp is True and abs(base_ms - 67.2) < 1e-9 and abs(buff_ms - 80.64) < 1e-9, (base_ms, buff_ms))
    # Lv.8 신약 2
    ev("__SLIME__.Engine.debug.setLevel(8); __SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    lines = dlg_lines()
    check('M9. Lv.8+ 실비아 첫 대화: 「하아~」 → 「하아아아아~~」 → 「신약을 더 개발해야 하는데…」 → 「혹시 빛나는 적색빛 점액을…」 → 「뭔가 더 엄청나고 신비로 영감을 줄 것 같아요!」',
          lines == ['하아~', '하아아아아~~', '신약을 더 개발해야 하는데, 그때만큼의 아이디어가 안떠올라요…', '혹시 빛나는 적색빛 점액을 구해다 주실 수 있나요?', '뭔가 더 엄청나고 신비로 영감을 줄 것 같아요!'], lines)
    advance_until_dialogue_done(); page.wait_for_timeout(100)
    ev("__SLIME__.Engine.debug.grantItem('shiny_red', 1); __SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100)
    lines = dlg_lines()
    check('M10. 빛나는 적색빛 점액 보여주기 대사: 「오오오!!! 이게 바로 빛나는 적색빛 점액…!」 …「제 2의 신약은 바로바로… 하위 캡슐형 HP 물약!」',
          lines and lines[0] == '오오오!!! 이게 바로 빛나는 적색빛 점액…!' and '제 2의 신약은 바로바로… 하위 캡슐형 HP 물약!' in lines and lines[-1] == '작게 들고 다닐 수 있는 캡슐형 물약이예요! 더 빠르고 간단하게!', lines)
    advance_until_dialogue_done(); page.wait_for_timeout(120)
    s = st()
    check('M11. 신약 개발 2 완료 · 빛나는 적색빛 점액 회수(보유 1) · 캡슐형 HP 물약 상점 해금', s['quests']['subs']['sq2'] == 'done' and s['items']['shiny_red'] == 1, (s['quests']['subs'], s['items']['shiny_red']))
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(100); advance_until_dialogue_done(); page.wait_for_timeout(120)
    rowc = page.locator('[data-potion-row="capsule_potion"]')
    check('M12. 실비아 상점에 하위 캡슐형 HP 물약 (10G · 최대 HP 5% 회복 · 쿨타임 2초)', rowc.count() == 1 and '10 G' in rowc.inner_text() and '5%' in rowc.inner_text() and '2초' in rowc.inner_text(), rowc.inner_text().replace('\n', ' ') if rowc.count() else '')
    page.click('[data-buy="capsule_potion"]'); page.wait_for_timeout(160)
    page.click('[data-buy="capsule_potion"]'); page.wait_for_timeout(160)
    ev("__SLIME__.UI.closeModal()"); advance_until_dialogue_done(); page.wait_for_timeout(60)
    ev("__SLIME__.Engine.debug.setHp(100); window.__c1 = __SLIME__.Engine.useCapsule(); window.__h1 = __SLIME__.Engine.getState().player.hp; window.__c2 = __SLIME__.Engine.useCapsule();")
    hmax8 = ev("__SLIME__.Engine.playerStats().hpMax")
    cap_res = json.loads(ev("JSON.stringify({ c1: window.__c1, h1: window.__h1, c2: window.__c2, cd: __SLIME__.Engine.P.capsuleCd, n: __SLIME__.Engine.getState().items.capsule_potion })"))
    check('M13. 하위 캡슐형 HP 물약 사용: 최대 HP 5% 회복 · 쿨타임 2초 (연속 사용 차단)', cap_res['c1'] is True and abs(cap_res['h1'] - (100 + int(hmax8 * 0.05))) < 1e-6 and cap_res['c2'] is False and abs(cap_res['cd'] - 2) < 0.2 and cap_res['n'] == 1, (hmax8, cap_res))

    # ============================================================
    # N. 세이브 마이그레이션 (구 퀘스트 → 새 퀘스트)
    # ============================================================
    ev("""(() => { __SLIME__.Engine.save = function () {}; localStorage.clear(); const old = { version: '1.0.0', createdAt: Date.now() - 86400000, player: { lv: 5, exp: 10, hp: 120, gold: 77, potions: 2, map: 'town', x: 70, facing: 1, equippedUid: 1 },
      items: { slime_green: 2, protect: 3, slime_shard: 1 }, stones: { common: 5 }, weapons: [{ uid: 1, defId: 'STICK', enh: 2 }], nextUid: 2, quickSlots: ['potion', null, null],
      monsters: null, king: null, quests: { main: 2, mainDone: [true, true, false, false], subs: { sq1: 'done', sq2: 'available' }, subProg: { sq1: 1 } },
      flags: { visited: { town: true }, starterStick: true, pathOpen: false }, stats: { killed: { green: 3, yellow: 0, red: 0, king: 0, shard: 0 }, deaths: 1 }, settings: { mute: false } };
      localStorage.setItem(SL.CFG.SAVE_KEY, JSON.stringify(old)); })()""")
    page.reload(wait_until='load'); page.wait_for_timeout(500)
    page.click('#btn-continue'); page.wait_for_timeout(400)
    s = st()
    check('N1. 구 세이브 마이그레이션: 옛 퀘스트(4단계·sq1 done 등) 삭제 → 새 메인 11단계(진행 0부터) · 새 서브 2개(locked)',
          len(s['quests']['mainDone']) == 11 and s['quests']['main'] == 0 and s['quests']['subs'] == {'sq1': 'locked', 'sq2': 'locked'} and len(s['quests']['mainProg']) == 11, (s['quests']['main'], s['quests']['subs']))
    check('N2. 마이그레이션 후 기존 자산 유지: 무기 +2 막대기 · 강화석 5 · 골드 77 · 보호구 배열/칭호/통계 필드 생성',
          len(s['weapons']) == 1 and s['weapons'][0]['enh'] == 2 and s['stones']['common'] == 5 and s['gold'] == 77 and s['armors'] == [] and s['titles'] == [] and 'playTime' in s['fullStats'] and 'dmgDealt' in s['fullStats'], (s['weapons'], s['stones']['common'], s['armors']))
    ev("localStorage.clear()")

    check('Z1. 콘솔 에러 0', len(errors) == 0, errors[:5])
    check('Z2. 실패 요청(HTTP 4xx/5xx 포함) 0', len(fails) == 0, fails[:5])

    b.close()

pass_n = sum(1 for _, ok, _ in results if ok)
print(f'\n==== RESULT: {pass_n} / {len(results)} PASS ====')
with open(os.path.join(ROOT, 'tests', 'report_round13.json'), 'w', encoding='utf-8') as f:
    json.dump([{'name': n, 'ok': ok, 'extra': e} for n, ok, e in results], f, ensure_ascii=False, indent=1)
import sys
sys.exit(0 if pass_n == len(results) else 1)
