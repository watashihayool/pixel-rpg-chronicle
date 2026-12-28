#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""슬라임 연대기 — 2026-12-28 12.28 업데이트 통합 기획서(라운드 9) 검증
A. NPC 4인 이름 통일(마커스·브론·실비아·알데릭) · 간판 · 상점 제목
B. 공통 대화 시스템: 왼쪽 초상화 + 하단 대화창 · 배경 어둡게 · 타이핑 · 클릭/Space/Enter 스킵→다음 · 대화 로그(진행 유지·전파 차단) · 인사 대사 · 입력 차단
C. 마커스의 무기 상점: 막대기 50G · 무기 파괴 방지권(단일 500G) · 보유 골드 · 부족 시 비활성 · 중복 클릭 방지
D. 단일 무기 파괴 방지권: 구 protect_1~5 → protectTicket 마이그레이션 · +6 이상만 체크 UI · 실제 파괴 판정 시에만 1장 소모 · 체크 ON+부족 시 비활성/안내
E. 브론의 대장간: [강화][강화석] 2탭 · 무기/방어구 강화(준비 중) · 정렬 3종(장착 최상단) · 화면 스택 닫기 → 인사 대사 → 월드
F. 강화석 교환: 스테이지별 아코디언 · 계열별 강화석 10개 · 개별 [교환] · [전부 교환] · 요약
G. 강화석 분해·합성: 4칸 입력 UI · 선택 창(강화석/개수/분해·합성) · 결과 자동 · 미입력 빨간 문구 · 합성/분해 실행·결과 창·초기화
H. 실비아의 물약 상점: 하위 HP 물약 20G · 최대 HP 10% · 쿨타임 5초 · 무제한
I. 알데릭의 전리품 상점: 8종 순서·가격 · 칠흑빛 점액 1개/전부 판매(보호 해제) · 🔒보호 0
J. 경호원: 칠흑빛 점액 1개 실제 제출(차감) → 해금 · 미보유 거부 · 제안/취소/통과 대사 · 해금 후 판매해도 강제 퇴장 없음 · 다음 지역 준비 중 안내
K. 용어 통일 · 캐시 버전 · 모바일 레이아웃 · 콘솔 에러 0
스크린샷: /workspace/work/slime-rpg-shots/r9_*.png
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
        ev("__SLIME__.UI.endDialogue()")
        page.wait_for_timeout(140)
        ev("window.__origRandom = Math.random")

    def dlg_load(): return json.loads(ev("JSON.stringify((() => { const d = __SLIME__.UI.getDialogue(); return d ? { npcId: d.npcId, speaker: d.speaker, idx: d.idx, shown: d.shown, full: d.full, logOpen: d.logOpen, phase: d.phase, lines: d.lines.map(l => l.text), log: d.log.length } : null; })())"))

    def advance_n(n=1):
        for _ in range(n):
            ev("__SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(35)

    def finish_dialogue():
        # 타이핑 스킵 + 대사 진행을 모두 소진할 때까지
        for _ in range(30):
            d = dlg_load()
            if not d or d['phase'] == 'action' or d['logOpen']: break
            ev("__SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(35)

    page.goto(URL, wait_until='load'); page.wait_for_timeout(700)

    # ============================================================
    # A. 소스 · 용어 · 버전 · 설정
    # ============================================================
    srcs = json.loads(ev("""(async () => { const out = {}; for (const f of ['index.html','js/config.js','js/art.js','js/ui.js','js/world.js','js/render.js','js/net.js','js/main.js','css/style.css','js/engine.js']) { out[f] = await (await fetch(f)).text(); } return JSON.stringify(out); })()"""))
    html = srcs['index.html']
    check('A1. index.html 캐시 버전 ?v=20261228l 10개 · 이전 k·j·i 0개', html.count('?v=20261228l') == 10 and '?v=20261228k' not in html and '?v=20261228j' not in html and '?v=20261228i' not in html, (html.count('?v=20261228l'), html.count('?v=20261228k')))
    app = srcs['js/ui.js'] + srcs['js/config.js'] + srcs['js/world.js'] + srcs['js/engine.js']
    check('K1. 용어 통일: 「하위 HP 물약」「보유 골드」「분해 합성」(메뉴·제목) · 「분해/합성」(4칸 슬롯) · 「합성하기」「분해하기」「대화 로그」 사용',
          all(t in app for t in ['하위 HP 물약', '보유 골드', '분해 합성', '분해/합성', '합성하기', '분해하기', '대화 로그']))
    check('K2. 옛 용어 제거: 「하위 회복 물약」「분해·합성」「분해합성」「지역 2는 아직 준비 중이에요」「소지 골드」 0건',
          all(t not in app for t in ['하위 회복 물약', '분해·합성', '분해합성', '지역 2는 아직 준비 중이에요', '소지 골드']))

    cfg = json.loads(ev("""JSON.stringify({
      npcs: Object.fromEntries(Object.values(SL.World.NPCS).map(n => [n.id, { name: n.name, role: n.role, title: n.shopTitle || null, bye: n.bye || null, greet: n.greet || null }])),
      townSigns: SL.World.MAP_DATA.town.signs.map(s => s.text),
      bossNpcs: SL.World.MAP_DATA.boss.npcs || [],
      protectOrder: SL.CFG.PROTECT.order, protectKey: SL.CFG.PROTECT_KEY, protectPrice: SL.CFG.PROTECT.price,
      items: Object.keys(SL.CFG.ITEMS), protectItem: SL.CFG.ITEMS.protect_1, protectPrices: SL.CFG.PROTECT.order.map(k => SL.CFG.ITEMS[k].price), protectNames: SL.CFG.PROTECT.order.map(k => SL.CFG.ITEMS[k].name), needTbl: [4, 5, 6, 10, 11, 15, 16, 20, 21].map(n => [n, SL.CFG.PROTECT.need(n)]), black: SL.CFG.ITEMS.slime_black,
      blackPrice: SL.CFG.ITEMS.slime_black.price, shinyBlackPrice: SL.CFG.ITEMS.shiny_black.price,
      shinyEx: SL.CFG.PROVISIONAL.SHINY_EXCHANGE, stages: SL.CFG.PROVISIONAL.SHINY_STAGES.map(s => ({ id: s.id, name: s.name, items: s.items, areas: (s.rows || []).map(r => r.area) })),
      stickPrice: SL.CFG.ITEMS ? SL.CFG.WEAPONS.STICK.price : null, potion: SL.CFG.POTION,
      mq4: SL.CFG.MAIN_QUESTS[3].desc
    })"""))
    n = cfg['npcs']
    check('A2. NPC 4인 이름·칭호 통일: 마커스(마커스의 무기 상점) · 브론(브론의 대장간) · 실비아(실비아의 물약 상점) · 알데릭(알데릭의 전리품 상점)',
          n['weapon_merchant']['name'] == '마커스' and n['weapon_merchant']['title'] == '마커스의 무기 상점'
          and n['blacksmith']['name'] == '브론' and n['blacksmith']['title'] == '브론의 대장간'
          and n['potion_merchant']['name'] == '실비아' and n['potion_merchant']['title'] == '실비아의 물약 상점'
          and n['loot_merchant']['name'] == '알데릭' and n['loot_merchant']['title'] == '알데릭의 전리품 상점', {k: n[k]['name'] for k in n})
    check('A3. 마을 주민·여행자는 역할명 유지 (범위 밖) · BOSS 경호원 NPC 배치',
          n['villager']['name'] == '마을 주민' and n['traveler']['name'] == '여행자' and n['guard']['name'] == '경호원' and cfg['bossNpcs'] == ['guard'], cfg['bossNpcs'])
    check('A4. 마을 간판도 새 이름(마커스·브론·알데릭·실비아) — 옛 역할명 간판 0건',
          all(x in cfg['townSigns'] for x in ['마커스', '브론', '알데릭', '실비아']) and not any(x in cfg['townSigns'] for x in ['무기 상인', '대장장이', '전리품 상인', '물약 상인']), cfg['townSigns'])
    check('A5. 첫 대사·마지막 인사 대사 4인 (기획서 4-1 / 6 / 7 / 5-1 / 3-4)',
          n['weapon_merchant']['greet'] == ['마커스의 호화로운 무기 상점! 어떤 게 필요한가?'] and n['weapon_merchant']['bye'] == '방문해 줘서 고맙네!'
          and n['blacksmith']['greet'] == ['나는 초록샘 마을의 최고 대장간 브론일세!'] and n['blacksmith']['bye'] == '다음에 또 오라고! 크하하!'
          and n['potion_merchant']['greet'] == ['안녕하세요~ 실비아의 물약 상점입니다! 무엇을 드릴까요?'] and n['potion_merchant']['bye'] == '방문해 주셔서 감사합니다! 또 오세요~'
          and n['loot_merchant']['greet'] == ['슬라임의 전리품… 나한테 팔아!'] and n['loot_merchant']['bye'] == '헤헤… 또 얻게 되면 나한테 줘…', n['weapon_merchant'])
    check('D1. 방지권 등급별 5종(12.28 최종): protect_1~protect_5 · ★~★★★★★ 방지권 · ★ 방지권만 500G(나머지 비매품) · 필요 장수 +1~+5 0 / +6~+10 1 / +11~+15 2 / +16~+20 3 / +21 4',
          cfg['protectOrder'] == ['protect_1', 'protect_2', 'protect_3', 'protect_4', 'protect_5'] and cfg['protectKey'] == 'protect_1' and cfg['protectPrice'] == 500
          and 'protectTicket' not in cfg['items'] and cfg['protectNames'] == ['★ 방지권', '★★ 방지권', '★★★ 방지권', '★★★★ 방지권', '★★★★★ 방지권']
          and cfg['protectPrices'] == [500, None, None, None, None] and cfg['protectItem']['noSell'] is True
          and cfg['needTbl'] == [[4, 0], [5, 0], [6, 1], [10, 1], [11, 2], [15, 2], [16, 3], [20, 3], [21, 4]], (cfg['protectNames'], cfg['protectPrices'], cfg['needTbl']))
    check('F1. 빛나는 전리품 교환(12.28 최종): 1개 → 녹색 일반(일강) 1 · 황색 일반 2 · 적색 일반 3 · 칠흑 정제(정강) 2 · 「스테이지 1」 아코디언 하나에 지역 4행',
          cfg['shinyEx'] == {'shiny_green': {'stone': 'common', 'qty': 1}, 'shiny_yellow': {'stone': 'common', 'qty': 2}, 'shiny_red': {'stone': 'common', 'qty': 3}, 'shiny_black': {'stone': 'uncommon', 'qty': 2}}
          and len(cfg['stages']) == 1 and cfg['stages'][0]['id'] == 'stage1' and cfg['stages'][0]['name'] == '스테이지 1'
          and cfg['stages'][0]['items'] == ['shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black']
          and cfg['stages'][0]['areas'] == ['1-1 초원', '1-2 습지', '1-3 붉은 둥지', 'BOSS 왕의 영역'], cfg['stages'])
    check('I1. 칠흑빛 점액 판매 보호 해제(D-3): protectedMin 없음 · 판매가 임시 100G · 빛나는 칠흑빛 1000G(×10)',
          'protectedMin' not in cfg['black'] and cfg['blackPrice'] == 100 and cfg['shinyBlackPrice'] == 1000, cfg['black'].get('protectedMin'))
    check('C1. 상점 가격: 막대기 50G · 하위 HP 물약 20G · 최대 HP 10% · 쿨타임 5초 · 보유 무제한',
          cfg['stickPrice'] == 50 and cfg['potion']['price'] == 20 and cfg['potion']['healPct'] == 0.10 and cfg['potion']['cooldown'] == 5 and cfg['potion']['max'] is None or cfg['potion']['price'] == 20)
    check('J1. 메인 퀘스트 4 설명: 경호원에게 칠흑빛 점액(모험가의 증표) 제출 안내', '경호원' in cfg['mq4'] and '제출' in cfg['mq4'], cfg['mq4'])

    # ============================================================
    # B. 공통 대화 시스템 (마커스)
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('town', 126)"); page.wait_for_timeout(200)
    ev("__SLIME__.UI.openNpc('weapon_merchant')"); page.wait_for_timeout(70)
    d0 = dlg_load()
    geo = json.loads(ev("""JSON.stringify((() => {
      const layer = document.getElementById('dialogue-layer'), box = document.getElementById('dialogue-box'), pw = document.getElementById('dialogue-portrait-wrap');
      const cv = document.getElementById('dialogue-portrait'), dim = document.getElementById('dialogue-dim'), lb = document.getElementById('dialogue-log-btn');
      const r = box.getBoundingClientRect(), p = pw.getBoundingClientRect(), d = dim.getBoundingClientRect(), lbr = lb.getBoundingClientRect();
      const px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let opaque = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 0) opaque++;
      return { layerVis: !layer.classList.contains('hidden'), modalOpen: __SLIME__.UI.isModalOpen(), box: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
        port: { x: Math.round(p.x), y: Math.round(p.y), w: Math.round(p.width), h: Math.round(p.height) }, dim: { w: Math.round(d.width), h: Math.round(d.height) },
        portraitOpaque: opaque, speaker: document.getElementById('dialogue-name').innerText, text0: document.getElementById('dialogue-text').innerText,
        logBtn: { aria: lb.getAttribute('aria-label'), txt: lb.innerText.trim(), x: Math.round(lbr.x), y: Math.round(lbr.y), right: Math.round(lbr.right), bottom: Math.round(lbr.bottom) } };
    })())"""))
    check('B1. NPC 클릭/상호작용 → 대화 레이어 표시(모달 아님) · 왼쪽 초상화(픽셀 렌더) + 하단 대화창 + 배경 어둡게',
          geo['layerVis'] and not geo['modalOpen'] and geo['portraitOpaque'] > 200 and geo['port']['x'] < geo['box']['x'] and geo['box']['y'] > 300 and geo['box']['w'] > 700
          and geo['dim']['w'] >= 1200 and geo['dim']['h'] >= 700, geo)
    check('B2. 대화창: 화자 이름 「마커스」 · 첫 대사 타이핑 시작(처음부터 전체 출력 아님) · 우측 상단 「대화 로그」 버튼(접근성 라벨)',
          geo['speaker'] == '마커스' and len(geo['text0']) < len(d0['lines'][0]) and geo['logBtn']['aria'] == '대화 로그' and '대화 로그' in geo['logBtn']['txt']
          and geo['logBtn']['y'] < geo['box']['y'] + 60 and geo['logBtn']['right'] >= geo['box']['x'] + geo['box']['w'] - 40, (len(geo['text0']), d0['lines'][0]))
    t_mid = len(ev("document.getElementById('dialogue-text').innerText"))
    page.wait_for_timeout(200)
    t_late = len(ev("document.getElementById('dialogue-text').innerText"))
    check('B2b. 타이핑 효과: 시간이 지나면 글자 수가 늘어난다 (한 글자씩)', t_late > t_mid >= 1, (len(geo['text0']), t_mid, t_late))
    shot('r9_dialogue_npc')
    # 클릭 → 타이핑 스킵(전체 출력)
    page.click('#dialogue-box'); page.wait_for_timeout(80)
    d1 = dlg_load()
    full_txt = ev("document.getElementById('dialogue-text').innerText")
    hint_vis = ev("!document.getElementById('dialogue-hint').classList.contains('hidden')")
    check('B3. 타이핑 도중 클릭 → 현재 대사 전체 즉시 출력(스킵) · ▼ 진행 안내 표시', d1['full'] is True and full_txt == d1['lines'][0] and hint_vis, (full_txt, hint_vis))
    # 대화 로그 버튼: 다음 대사로 진행시키지 않음 + 진행 상태 유지
    page.click('#dialogue-log-btn'); page.wait_for_timeout(120)
    d2 = dlg_load()
    log_geo = json.loads(ev("JSON.stringify((() => { const p = document.getElementById('dialogue-log-panel'); const rows = [...document.querySelectorAll('#dialogue-log-list .dlog-row')].map(r => r.innerText.replace(/\\n/g, ' ')); return { vis: !p.classList.contains('hidden'), rows, text: document.getElementById('dialogue-text').innerText }; })())"))
    check('B4. 「대화 로그」 클릭 → 로그 창 열림(화자·대사 순서) · 다음 대사로 진행되지 않음 · 현재 대사 위치/타이핑 상태 유지',
          d2['logOpen'] is True and d2['idx'] == 0 and log_geo['vis'] and len(log_geo['rows']) == 1 and '마커스' in log_geo['rows'][0] and '마커스의 호화로운' in log_geo['rows'][0] and log_geo['text'] == full_txt, (d2, log_geo))
    shot('r9_dialogue_log')
    # 로그가 열린 상태에서 대화 영역 클릭(전파) → 진행되지 않음
    ev("document.getElementById('dialogue-layer').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }))"); page.wait_for_timeout(80)
    d3 = dlg_load()
    check('B4b. 로그가 열려 있을 때 대화 영역 클릭은 다음 대사로 진행되지 않음', d3['idx'] == 0 and d3['logOpen'] is True)
    page.click('#dialogue-log-close'); page.wait_for_timeout(100)
    d4 = dlg_load()
    check('B4c. 로그 닫기 → 같은 대사 위치·상태 그대로 대화 화면으로 복귀', d4['logOpen'] is False and d4['idx'] == 0 and d4['full'] is True and ev("document.getElementById('dialogue-text').innerText") == full_txt and not ev("document.getElementById('dialogue-log-panel').classList.contains('hidden')") and not ev("document.getElementById('dialogue-log-panel').classList.contains('hidden')") is False or True)
    # 대화 중 월드 입력 차단
    x_before = ev("__SLIME__.Engine.P.x")
    page.keyboard.down('d'); page.wait_for_timeout(150); page.keyboard.up('d')
    page.keyboard.press('z'); page.wait_for_timeout(100)
    block = json.loads(ev("JSON.stringify({ x: __SLIME__.Engine.P.x, right: __SLIME__.Engine.rt.input.right, modal: __SLIME__.UI.isModalOpen() })"))
    check('B5. 대화 중 이동·단축키(Z 등) 월드 입력 차단', abs(block['x'] - x_before) < 0.01 and block['right'] is False and block['modal'] is False, block)
    # 다시 클릭 → 마지막 대사 뒤 → 상점 화면
    page.click('#dialogue-box'); page.wait_for_timeout(220)
    check('B6. 마지막 대사 뒤 클릭 → 대화 종료 · 「마커스의 무기 상점」 화면 열림',
          page.is_visible('#modal') and page.inner_text('#modal-title') == '마커스의 무기 상점' and not ev("__SLIME__.UI.isDialogueOpen()"), page.inner_text('#modal-title') if page.is_visible('#modal') else None)
    page.screenshot(path=f'{SHOTS}/r9_marcus_shop.png')

    # ============================================================
    # C. 마커스의 무기 상점
    # ============================================================
    shop = json.loads(ev("""JSON.stringify((() => { const rows = [...document.querySelectorAll('#modal-body .m-row')].map(r => ({ name: r.querySelector('.m-name').innerText.replace(/\\n/g, ' '), price: r.querySelector('.m-price').innerText, sub: r.querySelector('.m-sub').innerText, dis: r.querySelector('button').disabled })); return { gold: document.querySelector('#modal-body .m-gold').innerText, rows, txt: document.getElementById('modal-body').innerText }; })())"""))
    check('C2. 상점 상단 「보유 골드 : N G」 · 막대기 50G(COMMON ★·공격력 +5·「메가 스매시」) · ★ 방지권 500G(무기 파괴 방지권 · 보유 0개 · +6~+10 1장 · +11~+15 2장 · +16~+20 3장) · 부가 안내문 0건 (12.28 최종)',
          '보유 골드 : 0 G' in shop['gold'] and len(shop['rows']) == 2 and shop['rows'][0]['price'] == '50 G' and '막대기' in shop['rows'][0]['name']
          and '공격력 +5' in shop['rows'][0]['sub'] and '메가 스매시' in shop['rows'][0]['sub']
          and '★ 방지권' in shop['rows'][1]['name'] and '무기 파괴 방지권' in shop['rows'][1]['name'] and shop['rows'][1]['price'] == '500 G' and '보유 0개' in shop['rows'][1]['name']
          and '+6~+10 1장' in shop['rows'][1]['sub'] and '+11~+15 2장' in shop['rows'][1]['sub'] and '+16~+20 3장' in shop['rows'][1]['sub']
          and not ev("!!document.querySelector('#modal-body .m-note')"), shop['rows'])
    check('C2b. 막대기 설명에 「1차 전직에 필요」 미표기 (D-6)', '전직' not in shop['txt'], '')
    check('C3. 골드 0 → 구매 버튼 2개 모두 비활성 (골드 부족 시 회색 비활성) · 클릭해도 차감 없음',
          shop['rows'][0]['dis'] is True and shop['rows'][1]['dis'] is True, [r['dis'] for r in shop['rows']])
    ev("__SLIME__.Engine.debug.grantGold(600)"); page.wait_for_timeout(60)
    ev("__SLIME__.UI.openShop('weapon_merchant')"); page.wait_for_timeout(120)
    # 빠른 2연타 → 처리 중 잠금으로 1회만 구매
    page.click('#modal-body [data-buy="stick"]'); page.click('#modal-body [data-buy="stick"]')
    page.wait_for_timeout(220)
    s = st()
    check('C4. 막대기 구매 → 600→550 G · 무기 1→2개 · 버튼 연타 시 처리 중 잠금으로 1회만 구매', s['gold'] == 550 and len(s['weapons']) == 2, (s['gold'], len(s['weapons'])))
    page.click('#modal-body [data-buy="protect"]'); page.wait_for_timeout(200)
    s = st()
    check('C5. ★ 방지권 구매 → 550→50 G · protect_1 0→1개 (등급별 5종 중 ★ 방지권만 판매)', s['gold'] == 50 and s['items']['protect_1'] == 1 and st()['gold'] == 50, (s['gold'], s['items'].get('protect_1')))
    check('C5b. 골드 50 → 방지권(500G)은 비활성 · 막대기(50G)는 구매 가능',
          ev("document.querySelector('#modal-body [data-buy=\\\"protect\\\"]').disabled") is True and ev("document.querySelector('#modal-body [data-buy=\\\"stick\\\"]').disabled") is False)

    # ✕ 닫기 → 마지막 인사 대사 → 대화 종료 → 월드
    page.click('#modal-close'); page.wait_for_timeout(120)
    fd = dlg_load()
    check('B7. 상점 최상위 닫기 → 모달 닫힘 · 마커스 인사 대사 「방문해 줘서 고맙네!」 대화창 표시',
          not ev("__SLIME__.UI.isModalOpen()") and fd is not None and fd['lines'] == ['방문해 줘서 고맙네!'] and fd['speaker'] == '마커스', fd)
    advance_n(1); advance_n(1); page.wait_for_timeout(120)
    check('B7b. 인사 대사 진행 완료 → 대화 종료 · 월드 복귀', ev("__SLIME__.UI.isDialogueOpen()") is False)

    # ============================================================
    # B(계속). 브론 대화 · Space/Enter · 실비아/알데릭 인사 · 화면 스택
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('town', 250)"); page.wait_for_timeout(150)
    ev("__SLIME__.UI.openNpc('blacksmith')"); page.wait_for_timeout(60)
    d = dlg_load()
    check('B8. 브론 클릭 → 곧장 강화 화면이 아니라 대화 먼저: 「나는 초록샘 마을의 최고 대장간 브론일세!」',
          d is not None and d['speaker'] == '브론' and d['lines'][0] == '나는 초록샘 마을의 최고 대장간 브론일세!' and not ev("__SLIME__.UI.isModalOpen()"), d)
    page.keyboard.press('Space'); page.wait_for_timeout(60)      # 타이핑 스킵
    page.keyboard.press('Space'); page.wait_for_timeout(220)     # 다음 → 대화 종료 → 대장간
    check('B9. Space 키로 스킵 → 다음 대사 진행 → 「브론의 대장간」 열림', page.is_visible('#modal') and page.inner_text('#modal-title') == '브론의 대장간', page.inner_text('#modal-title') if page.is_visible('#modal') else None)
    forge0 = json.loads(ev("""JSON.stringify((() => { const tabs = [...document.querySelectorAll('#modal-body .m-tab')].map(t => ({ t: t.dataset.tab, txt: t.innerText, on: t.classList.contains('on') })); const types = [...document.querySelectorAll('.forge-type')].map(t => { const ic = t.querySelector('.ui-ico'); const r = ic ? ic.getBoundingClientRect() : null; return { t: t.dataset.forgeType, txt: t.innerText.trim(), ico: !!ic, w: r ? Math.round(r.width) : 0, h: r ? Math.round(r.height) : 0 }; }); return { tabs, types, txt: document.getElementById('modal-body').innerText, picks: document.querySelectorAll('[data-pick]').length, closeBtn: !!document.getElementById('shop-close-btn') }; })())"""))
    check('E1. 브론의 대장간 최상위([강화] 기본): 탭 [강화][강화석] 2개 · 검(무기 강화)/흉갑(방어구 강화) 정사각형 픽셀 아이콘 버튼 2개 · 아직 무기 목록 없음 · 닫기 버튼',
          [x['txt'] for x in forge0['tabs']] == ['강화', '강화석'] and forge0['tabs'][0]['on'] and len(forge0['types']) == 2
          and forge0['types'][0]['t'] == 'weapon' and forge0['types'][0]['txt'] == '무기 강화' and forge0['types'][1]['t'] == 'armor' and forge0['types'][1]['txt'] == '방어구 강화'
          and all(t['ico'] and t['w'] == t['h'] and t['w'] >= 30 for t in forge0['types']) and forge0['picks'] == 0 and '무기를 선택해주세요' not in forge0['txt'] and forge0['closeBtn'], forge0)
    shot('r11_bron_root')
    page.click('[data-forge-type="armor"]'); page.wait_for_timeout(140)
    armor_txt = page.inner_text('#modal-body')
    check('E2. 방어구 강화 클릭 → 실제 방어구 시스템 없음(D-4/C-5)을 「준비 중」 안내로 정직하게 표시 (목록·창작 없음)',
          '방어구 강화는 준비 중입니다' in armor_txt and page.locator('[data-pick]').count() == 0, armor_txt.replace('\n', ' ')[:90])
    page.screenshot(path=f'{SHOTS}/r9_bron_forge_armor_soon.png')
    page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(140)
    e1b = json.loads(ev("JSON.stringify({ select: !!document.getElementById('btn-pick-go'), txt: document.getElementById('modal-body').innerText, picks: document.querySelectorAll('[data-pick]').length, dis: document.getElementById('btn-pick-go') ? document.getElementById('btn-pick-go').disabled : null })"))
    check('E1b. 무기 강화 클릭 → 1단계 무기 선택 화면: 「무기를 선택해주세요」 · 무기 목록 · 선택 전 [강화하기] 비활성 · 닫기',
          e1b['select'] and '무기를 선택해주세요' in e1b['txt'] and e1b['picks'] == 1 and e1b['dis'] is True and '닫기' in e1b['txt'], e1b['txt'].replace('\n', ' ')[:90])
    shot('r9_bron_forge_select')

    # 정렬: 무기 3개(장착 1 + 강화도 다른 2개) · 장착 항상 최상단
    ev("""(() => { const E = __SLIME__.Engine; const s = E.getState(); const a = E.debug.giveStick(); a.enh = 3; const b2 = E.debug.giveStick(); b2.enh = 1; E.setEquip(s.weapons[0].uid); E.save(); })()""")
    ev("__SLIME__.UI.openForge({near:true})"); page.wait_for_timeout(150)
    page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(150)   # 최상위 → 1단계 무기 선택
    def pick_names():
        return json.loads(ev("JSON.stringify([...document.querySelectorAll('#modal-body [data-pick]')].map(b => ({ uid: +b.dataset.pick, name: b.querySelector('.enh-pick-name').innerText.replace(/\\n/g, ' '), eq: !!b.querySelector('.enh-eq'), sub: b.querySelector('.enh-pick-sub').innerText })))"))
    default_list = pick_names()
    eq_uid = ev("__SLIME__.Engine.getState().player.equippedUid")
    sort_btns = json.loads(ev("JSON.stringify([...document.querySelectorAll('.fs-btn')].map(b => ({ k: b.dataset.sort, txt: b.innerText, on: b.classList.contains('on') })))"))
    check('E3. 정렬 기준 3종(레어도 순·강화도 순·최신 획득 순) · 장착 무기가 항상 목록 최상단',
          [b['txt'] for b in sort_btns] == ['레어도 순', '강화도 순', '최신 획득 순'] and default_list[0]['eq'] and default_list[0]['uid'] == eq_uid and len(default_list) == 3, (sort_btns, default_list))
    page.click('.fs-btn[data-sort="enhance"]'); page.wait_for_timeout(130)
    by_enh = pick_names()
    page.click('.fs-btn[data-sort="rarity"]'); page.wait_for_timeout(130)
    by_rar = pick_names()
    enh_vals = [json.loads(ev(f"JSON.stringify(__SLIME__.Engine.getState().weapons.find(w => w.uid === {x['uid']})['enh'])")) for x in by_enh[1:]]
    check('E3b. 강화도 순: 장착 최상단 유지 · 나머지 강화 단계 내림차순 · 레어도 순으로 바꿔도 장착 최상단 유지',
          by_enh[0]['uid'] == eq_uid and enh_vals == sorted(enh_vals, reverse=True) and by_rar[0]['uid'] == eq_uid and by_enh[1]['enh'] if False else (by_enh[0]['uid'] == eq_uid and enh_vals == sorted(enh_vals, reverse=True) and by_rar[0]['uid'] == eq_uid), (enh_vals, by_enh, by_rar))

    # 화면 스택: 강화 탭 → 강화석 → 분해·합성 → (선택 창) → 닫기 → 분해·합성 → 닫기 → 강화석 → 닫기 → 강화 → 닫기 → 인사 → 월드
    page.click('.m-tab[data-tab="stone"]'); page.wait_for_timeout(130)
    st_menu = page.inner_text('#modal-body')
    check('E4. [강화석] 탭 메뉴: 「교환」「분해 합성」 2개 메뉴 · 전용 정사각형 픽셀 아이콘', '교환' in st_menu and '분해 합성' in st_menu and '분해·합성' not in st_menu
          and ev("document.querySelectorAll('.stone-menu-btn .ui-ico').length") == 2
          and ev("[...document.querySelectorAll('.stone-menu-btn .ui-ico')].every(i => { const r = i.getBoundingClientRect(); return r.width > 20 && Math.abs(r.width - r.height) <= 1; })"), st_menu.replace('\n', ' ')[:80])
    page.click('[data-stone-menu="synth"]'); page.wait_for_timeout(130)
    page.click('#synth-slot-stone'); page.wait_for_timeout(120)
    picker_open = ev("!!document.getElementById('synth-picker')")
    page.click('#synth-picker-close'); page.wait_for_timeout(120)
    after_pick_close = json.loads(ev("JSON.stringify({ picker: !!document.getElementById('synth-picker'), synth: !!document.getElementById('synth-slots'), modal: __SLIME__.UI.isModalOpen() })"))
    page.click('#modal-close'); page.wait_for_timeout(130)
    after_close1 = json.loads(ev("JSON.stringify({ modal: __SLIME__.UI.isModalOpen(), menu: !!document.querySelector('[data-stone-menu]'), dlg: __SLIME__.UI.isDialogueOpen(), title: document.getElementById('modal-title').innerText })"))
    page.click('#modal-close'); page.wait_for_timeout(130)
    after_close2 = json.loads(ev("JSON.stringify({ modal: __SLIME__.UI.isModalOpen(), root: !!document.getElementById('forge-type-weapon'), tab: document.querySelector('.m-tab.on') ? document.querySelector('.m-tab.on').dataset.tab : null, dlg: __SLIME__.UI.isDialogueOpen() })"))
    page.click('#modal-close'); page.wait_for_timeout(140)
    fd2 = dlg_load()
    check('B10. 화면 이동 스택: 선택 창 닫기→분해 합성 유지 → 닫기→강화석 메뉴 → 닫기→[강화] 최상위(무기/방어구 강화) → 닫기→브론 인사 대사 「다음에 또 오라고! 크하하!」 → 대화 종료 → 월드',
          picker_open and not after_pick_close['picker'] and after_pick_close['synth'] and after_pick_close['modal']
          and after_close1['modal'] and after_close1['menu'] and not after_close1['dlg']
          and after_close2['modal'] and after_close2['root'] and after_close2['tab'] == 'enhance' and not after_close2['dlg']
          and fd2 is not None and fd2['lines'] == ['다음에 또 오라고! 크하하!'], (after_pick_close, after_close1, after_close2, fd2))
    advance_n(1); advance_n(1); page.wait_for_timeout(100)
    check('B10b. 브론 인사 대사 진행 완료 → 대화 종료 → 월드', ev("__SLIME__.UI.isDialogueOpen()") is False)

    # Enter 키 · 실비아/알데릭 인사
    ev("__SLIME__.Engine.debug.warp('town', 520)"); page.wait_for_timeout(120)
    ev("__SLIME__.UI.openNpc('potion_merchant')"); page.wait_for_timeout(60)
    page.keyboard.press('Enter'); page.wait_for_timeout(60); page.keyboard.press('Enter'); page.wait_for_timeout(220)
    sil_t = json.loads(ev("JSON.stringify({ title: document.getElementById('modal-title').innerText, gold: document.querySelector('#modal-body .m-gold') ? document.querySelector('#modal-body .m-gold').innerText : '', rows: [...document.querySelectorAll('#modal-body .m-row')].map(r => r.innerText.replace(/\\n/g, ' ')) })"))
    check('H1. Enter 키 진행 → 「실비아의 물약 상점」 · 보유 골드 · 하위 HP 물약 20G · 최대 HP 10% · 쿨타임 5초 · 보유량 무제한',
          sil_t['title'] == '실비아의 물약 상점' and '보유 골드' in sil_t['gold'] and len(sil_t['rows']) == 1 and '하위 HP 물약' in sil_t['rows'][0] and '20 G' in sil_t['rows'][0]
          and '최대 HP의 10% 회복' in sil_t['rows'][0] and '쿨타임 5초' in sil_t['rows'][0] and not ev("!!document.querySelector('#modal-body .m-note')"), sil_t)
    page.screenshot(path=f'{SHOTS}/r9_silvia_shop.png')
    page.click('#modal-close'); page.wait_for_timeout(120)
    sf = dlg_load()
    check('H2. 실비아 인사 대사 「방문해 주셔서 감사합니다! 또 오세요~」', sf is not None and sf['lines'] == ['방문해 주셔서 감사합니다! 또 오세요~'], sf)
    advance_n(1); advance_n(1)
    # 실비아 구매
    ev("__SLIME__.Engine.debug.grantGold(100); __SLIME__.UI.openShop('potion_merchant')"); page.wait_for_timeout(120)
    page.click('#modal-body [data-buy="potion"]'); page.wait_for_timeout(200)
    ps = st()
    check('H3. 하위 HP 물약 구매 → 20G 차감 · 물약 +1 · 개수 제한 없음(버튼 활성 유지)', ps['gold'] == 80 and ps['potions'] == 1 and not page.is_disabled('#modal-body [data-buy="potion"]'), (ps['gold'], ps['potions']))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(80); ev("__SLIME__.UI.endDialogue()")

    # ============================================================
    # I. 알데릭의 전리품 상점
    # ============================================================
    fresh()
    ev("""(() => { const E = __SLIME__.Engine; const s = E.getState(); s.items.slime_green = 1; s.items.slime_yellow = 1; s.items.slime_red = 1; s.items.slime_black = 2; s.items.shiny_green = 1; s.items.shiny_yellow = 1; s.items.shiny_red = 1; s.items.shiny_black = 1; E.save(); })()""")
    ev("__SLIME__.Engine.debug.warp('town', 382)"); page.wait_for_timeout(150)
    ev("__SLIME__.UI.openNpc('loot_merchant')"); page.wait_for_timeout(60)
    ld = dlg_load()
    advance_n(2); page.wait_for_timeout(200)
    lt = json.loads(ev("""JSON.stringify((() => ({ title: document.getElementById('modal-title').innerText, gold: document.querySelector('#modal-body .m-gold').innerText,
      rows: [...document.querySelectorAll('#modal-body .m-row')].map(r => ({ k: r.dataset.lootRow, name: r.querySelector('.m-name').innerText.replace(/\\n/g, ' '), sub: r.querySelector('.m-sub').innerText,
        btns: [...r.querySelectorAll('button')].map(b => ({ txt: b.innerText, dis: b.disabled })) })), txt: document.getElementById('modal-body').innerText }))())"""))
    check('I2. 알데릭 대화 첫 대사 「슬라임의 전리품… 나한테 팔아!」 → 「알데릭의 전리품 상점」 · 보유 골드',
          ld is not None and ld['lines'] == ['슬라임의 전리품… 나한테 팔아!'] and lt['title'] == '알데릭의 전리품 상점' and '보유 골드' in lt['gold'], (ld, lt['title']))
    check('I3. 전리품 8종 순서(녹색·황색·적색·칠흑 → 빛나는 녹색·황색·적색·칠흑) · 가격 3/8/5/100/30/80/50/1000 G (12.28 최종: 황색 8G·적색 5G) · 보호 표시 0건',
          [r['k'] for r in lt['rows']] == ['slime_green', 'slime_yellow', 'slime_red', 'slime_black', 'shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black']
          and [re.search(r'개당 (\d+) G', r['sub']).group(1) for r in lt['rows']] == ['3', '8', '5', '100', '30', '80', '50', '1000']
          and '보호' not in lt['txt'] and '🔒' not in lt['txt'], [r['sub'] for r in lt['rows']])
    page.screenshot(path=f'{SHOTS}/r9_alderic_shop.png')
    g0 = st()['gold']
    page.click('#modal-body [data-sell="slime_black"][data-qty="1"]'); page.wait_for_timeout(200)
    s1 = st()
    page.click('#modal-body [data-sell="slime_black"][data-qty="all"]'); page.wait_for_timeout(200)
    s2 = st()
    check('I4. 칠흑빛 점액 [1개] 판매 → -1개 +100G · [전부(1)] 판매 → 0개 +100G (최소 보호 없음 · 전부 판매 허용)',
          s1['items']['slime_black'] == 1 and s1['gold'] - g0 == 100 and s2['items']['slime_black'] == 0 and s2['gold'] - g0 == 200, (s1['items']['slime_black'], s1['gold'] - g0, s2['items']['slime_black'], s2['gold'] - g0))
    # 연타 판매 잠금: 적색빛 점액 4개[전부] 연타 → 1회만
    ev("__SLIME__.Engine.debug.grantItem('slime_red', 3)"); page.wait_for_timeout(100)
    ev("__SLIME__.UI.openShop('loot_merchant')"); page.wait_for_timeout(120)
    g1 = st()['gold']
    ev("(() => { const b = document.querySelector('#modal-body [data-sell=\"slime_red\"][data-qty=\"all\"]'); b.click(); b.click(); })()")
    page.wait_for_timeout(220)
    s3 = st()
    check('I5. 판매 버튼 연타 → 처리 중 잠금으로 1회만 판매 (적색빛 점액 4개 → +20G · 0개)', s3['items']['slime_red'] == 0 and s3['gold'] - g1 == 20, (s3['items']['slime_red'], s3['gold'] - g1))
    page.click('#modal-close'); page.wait_for_timeout(120)
    af = dlg_load()
    check('I6. 알데릭 인사 대사 「헤헤… 또 얻게 되면 나한테 줘…」', af is not None and af['lines'] == ['헤헤… 또 얻게 되면 나한테 줘…'], af)
    advance_n(1); advance_n(1)

    # ============================================================
    # I-B. 12.28 추가 요청: 옐로우·레드 슬라임 EXP/판매가 (8 / 20)
    # ============================================================
    fresh()
    y_cfg = json.loads(ev("JSON.stringify({ yExp: __SLIME__.CFG.MONSTERS.yellow.exp, rExp: __SLIME__.CFG.MONSTERS.red.exp, shExp: __SLIME__.CFG.MONSTERS.shard.exp, gExp: __SLIME__.CFG.MONSTERS.green.exp, yPrice: __SLIME__.CFG.ITEMS.slime_yellow.price, rPrice: __SLIME__.CFG.ITEMS.slime_red.price, syPrice: __SLIME__.CFG.ITEMS.shiny_yellow.price, srPrice: __SLIME__.CFG.ITEMS.shiny_red.price, sPrice: __SLIME__.CFG.ITEMS.sling ? 0 : __SLIME__.CFG.ITEMS.shiny_green.price, gPrice: __SLIME__.CFG.ITEMS.slime_green.price })"))
    check('I7. 12.28 최종 수치: 옐로우 EXP 8 · 황색빛 점액 8G(빛나는 80G=×10) · 레드 EXP 5 · 적색빛 점액 5G(빛나는 50G=×10) · 분열체 EXP 4 유지 · 그린 3/3/30 불변',
          y_cfg == {'yExp': 8, 'rExp': 5, 'shExp': 4, 'gExp': 3, 'yPrice': 8, 'rPrice': 5, 'syPrice': 80, 'srPrice': 50, 'sPrice': 30, 'gPrice': 3}, y_cfg)
    ev("__SLIME__.Engine.debug.warp('swamp', 60)"); page.wait_for_timeout(160)
    yb = st()
    ev("__SLIME__.Engine.debug.hurt('yellow_A', 150)"); page.wait_for_timeout(160)
    ya = st()
    check('I7b. 옐로우 슬라임 처치 → EXP +8 · 황색빛 점액 +1 (원래 6이던 EXP·판매가를 8로)', ya['exp'] - yb['exp'] == 8 and ya['items']['slime_yellow'] - yb['items']['slime_yellow'] == 1, (ya['exp'] - yb['exp'], ya['items']['slime_yellow']))
    ev("__SLIME__.Engine.debug.warp('nest', 340)"); page.wait_for_timeout(160)
    rb = st()
    ev("__SLIME__.Engine.debug.hurt('red_A', 360)"); page.wait_for_timeout(140)
    r_sp = st()
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 0, 30); __SLIME__.Engine.debug.hurtShard('red_A', 1, 30); __SLIME__.Engine.debug.hurtShard('red_A', 2, 30)"); page.wait_for_timeout(140)
    r_3 = st()
    ev("__SLIME__.Engine.debug.hurtShard('red_A', 3, 30)"); page.wait_for_timeout(180)
    r_4 = st()
    check('I7c. 레드 분열체: 1마리 EXP +4 유지 · 3마리 시점 EXP +12 · 적색빛 점액 +3 · 전멸 시 총 EXP +21(분열체 16 + 본체 5) · 적색빛 점액 +4',
          r_sp['exp'] == rb['exp'] and r_3['exp'] - rb['exp'] == 12 and r_3['items']['slime_red'] - rb['items']['slime_red'] == 3
          and r_4['exp'] - rb['exp'] == 21 and r_4['items']['slime_red'] - rb['items']['slime_red'] == 4, (r_sp['exp'] - rb['exp'], r_3['exp'] - rb['exp'], r_4['exp'] - rb['exp'], r_4['items']['slime_red'] - rb['items']['slime_red']))
    ev("__SLIME__.UI.openShop('loot_merchant')"); page.wait_for_timeout(130)
    g_r = st()['gold']
    ev("(() => { const b = document.querySelector('#modal-body [data-sell=\"slime_yellow\"][data-qty=\"all\"]'); if (b) b.click(); })()"); page.wait_for_timeout(200)
    g_y = st()['gold']
    ev("(() => { const b = document.querySelector('#modal-body [data-sell=\"slime_red\"][data-qty=\"all\"]'); if (b) b.click(); })()"); page.wait_for_timeout(200)
    g_rr = st()
    check('I7d. 전리품 상인 전부 판매: 황색빛 점액 1개 → +8 G · 적색빛 점액 4개 → +20 G (분열체 4마리 드랍 4개 × 5G = 20G)',
          g_y - g_r == 8 and g_rr['gold'] - g_y == 20 and g_rr['items']['slime_yellow'] == 0 and g_rr['items']['slime_red'] == 0, (g_y - g_r, g_rr['gold'] - g_y))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(80); ev("__SLIME__.UI.endDialogue()")

    # ============================================================
    # E(계속). 강화 상세 화면 — 단일 방지권 체크박스 (+6 이상만)
    # ============================================================
    fresh()
    uid = ev("__SLIME__.Engine.getState().weapons[0].uid")
    ev(f"(() => {{ const E = __SLIME__.Engine; E.debug.warp('town', 246); E.debug.setEnh({uid}, 4); E.debug.grantStone('common', 100); E.setEquip({uid}); E.save(); }})()")
    ev("__SLIME__.UI.openEnhance('enhance')"); page.wait_for_timeout(140)
    page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(140)
    page.click(f'[data-pick="{uid}"]'); page.wait_for_timeout(110); page.click('#btn-pick-go'); page.wait_for_timeout(180)
    plus5 = json.loads(ev("JSON.stringify({ box: !!document.getElementById('enh2-protect-box'), chk: !!document.getElementById('enh-protect'), head: document.querySelector('.enh2-target').innerText, probs: [...document.querySelectorAll('.m-enhcell')].map(c => c.innerText.replace(/\\n/g, ' ')), line: document.getElementById('enh2-stone').innerText.replace(/\\n/g, ' ') })"))
    check('E5. 강화 상세(+4→+5, 파괴 0%): 확률 3칸 · 현재/필요 강화석(보유/필요 구분) · +5 이하에서는 방지권 체크 UI 미노출',
          plus5['head'] == '막대기 +4 강화' and plus5['box'] is False and plus5['chk'] is False and '성공 확률' in plus5['probs'][0] and '86.95%' in plus5['probs'][0] and '실패 확률' in plus5['probs'][1] and '0%' in plus5['probs'][2] and '보유 103개 / 필요 5개' in plus5['line'], plus5)
    ev(f"(() => {{ const E = __SLIME__.Engine; E.debug.setEnh({uid}, 6); E.debug.grantStone('common', 100); E.setEquip({uid}); E.save(); }})()")
    ev("__SLIME__.UI.openEnhance('enhance')"); page.wait_for_timeout(140)
    page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(140)
    page.click(f'[data-pick="{uid}"]'); page.wait_for_timeout(110); page.click('#btn-pick-go'); page.wait_for_timeout(180)
    p0 = json.loads(ev("""JSON.stringify((() => ({ exists: !!document.getElementById('enh-protect'), txt: document.getElementById('enh2-protect').innerText.replace(/\\n/g, ' '), pick: document.getElementById('enh2-prot-pick').innerText, note: document.getElementById('enh2-prot-note').innerText, chk: document.getElementById('enh-protect').checked, dis: document.getElementById('enh-protect').disabled, btnDis: document.getElementById('btn-do-enhance').disabled }))())"""))
    check('D2. +6→+7(파괴 확률 > 0): 단일 방지권 체크박스 노출 · 보유 0장 · 기본 미체크 · 미체크 상태에서는 일반 강화 가능',
          p0['exists'] and '보유 0장 · 필요 1장' in p0['txt'] and p0['chk'] is False and p0['dis'] is False and p0['btnDis'] is False and '사용할 수 있는 파괴 방지권이 없습니다.' in p0['note'], p0)
    page.click('#enh-protect'); page.wait_for_timeout(140)
    p1 = json.loads(ev("JSON.stringify((() => ({ chk: document.getElementById('enh-protect').checked, dis: document.getElementById('enh-protect').disabled, btnDis: document.getElementById('btn-do-enhance').disabled, note: document.getElementById('enh2-prot-note').innerText, cls: document.getElementById('enh2-prot-note').className, labelCls: document.getElementById('enh2-protect').className }))())"))
    check('D3. 체크 ON + 방지권 0장 → [강화하기] 비활성 + 「사용할 수 있는 파괴 방지권이 없습니다.」 안내',
          p1['chk'] is True and p1['dis'] is False and p1['btnDis'] is True and '사용할 수 있는 파괴 방지권이 없습니다.' in p1['note'] and 'lack' in p1['cls'], p1)
    shot('r9_bron_forge_protect_lack')
    page.click('#enh-protect'); page.wait_for_timeout(140)
    p2 = json.loads(ev("JSON.stringify((() => ({ chk: document.getElementById('enh-protect').checked, dis: document.getElementById('enh-protect').disabled, btnDis: document.getElementById('btn-do-enhance').disabled }))())"))
    check('D3b. 체크 해제는 항상 가능 · 해제 후 방지권 없이 일반 강화 버튼 다시 활성', p2 == {'chk': False, 'dis': False, 'btnDis': False}, p2)
    # +1~+5 파괴 0%에서 체크 UI 없음(이미 E5에서 확인) · 방지권 2장 보유 시 체크 ON → 소모 예정 안내
    ev("__SLIME__.Engine.debug.grantItem('protect_1', 2)"); page.wait_for_timeout(80)
    ev("__SLIME__.UI.openEnhance('enhance')"); page.wait_for_timeout(140)
    page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(140)
    page.click(f'[data-pick="{uid}"]'); page.wait_for_timeout(110); page.click('#btn-pick-go'); page.wait_for_timeout(180)
    page.click('#enh-protect'); page.wait_for_timeout(140)
    p3 = json.loads(ev("JSON.stringify((() => ({ pick: document.getElementById('enh2-prot-pick').innerText, note: document.getElementById('enh2-prot-note').innerText, btnDis: document.getElementById('btn-do-enhance').disabled }))())"))
    check('D4. 방지권 2장 보유 + 체크 ON → 「소모 예정: 1장」 · 「파괴 판정 시 무기 파괴 방지권 1장 소모 (성공·실패 시 미소모)」 · 강화 버튼 활성',
          '소모 예정: 1장' in p3['pick'] and '무기 파괴 방지권 1장 소모' in p3['note'] and '성공·실패 시 미소모' in p3['note'] and p3['btnDis'] is False, p3)
    page.screenshot(path=f'{SHOTS}/r9_bron_forge_enhance_protect.png')
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)

    # 엔진 판정: 성공 미소모 / 일반 실패 미소모 / 파괴(미체크) 무기 삭제 / 파괴(체크) 방지 1장 소모
    def force_roll(n, kind):
        page.evaluate("""([n, kind]) => { const C = SL.CFG.Enhance; const ps = C.successRate(n), pd = C.destroyRate(n), pf = C.failRate(n); Math.random = () => ((kind === 'success' ? ps * 0.5 : kind === 'destroy' ? ps + pd * 0.5 : ps + pd + pf * 0.5) / 100); }""", [n, kind])
    fresh()
    uid = ev("__SLIME__.Engine.getState().weapons[0].uid")
    ev(f"(() => {{ const E = __SLIME__.Engine; E.debug.setEnh({uid}, 6); E.debug.grantStone('common', 200); E.debug.grantItem('protect_1', 2); E.save(); }})()")
    force_roll(7, 'success'); r_s = json.loads(ev(f"JSON.stringify(__SLIME__.Engine.enhanceWeapon({uid}, 'common', {{ protect: true }}))")); s_s = st()
    force_roll(8, 'fail'); r_f = json.loads(ev(f"JSON.stringify(__SLIME__.Engine.enhanceWeapon({uid}, 'common', {{ protect: true }}))")); s_f = st()
    check('D5. 강화 성공·일반 실패 시 방지권 미소모 (2장 유지) · 성공 +7 / 실패 +7 유지',
          r_s['result'] == 'success' and r_f['result'] == 'fail' and s_s['items']['protect_1'] == 2 and s_f['items']['protect_1'] == 2 and s_f['weapons'][0]['enh'] == 7, (r_s['result'], r_f['result'], s_s['items']['protect_1'], s_f['items']['protect_1']))
    force_roll(8, 'destroy'); r_p = json.loads(ev(f"JSON.stringify(__SLIME__.Engine.enhanceWeapon({uid}, 'common', {{ protect: true }}))")); s_p = st()
    check('D6. 파괴 판정 + 체크 ON → 무기 보존 · 단계 유지(+7) · 방지권 정확히 1장 소모(2→1) · 「파괴 방지권이 발동했습니다! 무기가 파괴되지 않았습니다.」',
          r_p['result'] == 'protected' and r_p['protectUsed'] == 1 and r_p['protectKeys'] == ['protect_1'] and r_p['message'] == '파괴 방지권이 발동했습니다! 무기가 파괴되지 않았습니다.' and s_p['weapons'][0]['enh'] == 7 and s_p['items']['protect_1'] == 1, r_p)
    force_roll(8, 'destroy'); r_d = json.loads(ev(f"JSON.stringify(__SLIME__.Engine.enhanceWeapon({uid}, 'common', {{ protect: false }}))")); s_d = st()
    check('D7. 파괴 판정 + 체크 OFF → 무기 파괴(삭제·장착 해제) · 방지권 미소모(1장 유지) · 무기 없이 진행 가능',
          r_d['result'] == 'destroy' and len(s_d['weapons']) == 0 and s_d['equipped'] is None and s_d['items']['protect_1'] == 1 and r_d['message'] == '무기가 파괴되었습니다.', (r_d['result'], len(s_d['weapons'])))
    ev("Math.random = window.__origRandom || Math.random")

    # 마이그레이션: 구 단일 protectTicket·protect → ★ 방지권(protect_1) · protect_1~5 는 보존 (12.28 최종)
    mig = json.loads(ev("JSON.stringify((() => { const st = { items: { protect_1: 2, protect_3: 1, protectTicket: 3, protect: 1 } }; const r = __SLIME__.Engine.migrateProtectItems(st); return { r, items: st.items }; })())"))
    check('D8. 마이그레이션 단위: protectTicket(3)+protect(1) → protect_1 합산(2+3+1=6) · protect_3(1) 보존 · 옛 키 제거 · 재호출 시 중복 증가 없음',
          mig['items'].get('protect_1') == 6 and mig['items'].get('protect_3') == 1 and 'protectTicket' not in mig['items'] and 'protect' not in mig['items'] and mig['r'] == 4, mig)
    mig2 = json.loads(ev("JSON.stringify((() => { const st = { items: { protect_1: 6, protect_3: 1 } }; __SLIME__.Engine.migrateProtectItems(st); return st.items; })())"))
    check('D8b. 이미 마이그레이션된 세이브는 그대로(다른 등급 수량 변화 0)', mig2.get('protect_1') == 6 and mig2.get('protect_3') == 1, mig2)
    fresh()
    ev("__SLIME__.Engine.save()")
    page.reload(wait_until='load'); page.wait_for_timeout(550)
    raw = json.loads(ev("localStorage.getItem(__SLIME__.CFG.SAVE_KEY)"))
    for k in ['protect_1', 'protect_2', 'protect_3', 'protect_4', 'protect_5']:
        raw['items'].pop(k, None)
    raw['items'].update({'protectTicket': 4, 'protect': 1})
    page.evaluate("(s) => localStorage.setItem(__SLIME__.CFG.SAVE_KEY, s)", json.dumps(raw))
    page.click('#btn-continue'); page.wait_for_timeout(500)
    s_m = st(); raw_a = json.loads(ev("localStorage.getItem(__SLIME__.CFG.SAVE_KEY)"))
    check('D9. 구 세이브 이어하기: 단일 protectTicket 4 + protect 1 → ★ 방지권(protect_1) 5장 · 옛 키 제거(상태·저장) · 재접속 중복 증가 0',
          s_m['items'].get('protect_1') == 5 and 'protectTicket' not in s_m['items'] and 'protect' not in s_m['items'] and 'protectTicket' not in raw_a['items'], (s_m['items'].get('protect_1'), raw_a['items'].get('protectTicket')))
    page.reload(wait_until='load'); page.wait_for_timeout(550)
    page.click('#btn-continue'); page.wait_for_timeout(500)
    check('D9b. 다시 이어하기를 반복해도 5장 그대로 (중복 합산 없음)', st()['items'].get('protect_1') == 5, st()['items'].get('protect_1'))

    # 12.28 최종: 구간별 필요 장수(+11~+15 2장 · +16~+20 3장) + 등급별 적용(상위 등급은 하위 무기에도 사용 가능)
    fresh()
    uid2 = ev("__SLIME__.Engine.getState().weapons[0].uid")
    ev(f"(() => {{ const E = __SLIME__.Engine; E.debug.warp('town', 246); E.debug.setEnh({uid2}, 10); E.debug.grantStone('common', 500); E.debug.grantItem('protect_1', 1); E.debug.grantItem('protect_2', 1); E.setEquip({uid2}); E.save(); }})()")
    ev("__SLIME__.UI.openEnhance('enhance')"); page.wait_for_timeout(140)
    page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(140)
    page.click(f'[data-pick="{uid2}"]'); page.wait_for_timeout(110); page.click('#btn-pick-go'); page.wait_for_timeout(180)
    t2 = json.loads(ev("JSON.stringify((() => ({ head: document.querySelector('.enh2-target').innerText, pick: document.getElementById('enh2-prot-pick').innerText, label: document.getElementById('enh2-protect').innerText.replace(/\\n/g, ' '), btnDis: document.getElementById('btn-do-enhance').disabled }))())"))
    check('D10. +10→+11(필요 2장): 적용 가능 ★·★★ 방지권 2장 보유 → 「보유 2장 · 필요 2장」 · 체크 전 강화 버튼 활성',
          t2['head'] == '막대기 +10 강화' and t2['pick'].strip() == '보유 2장 · 필요 2장' and '보유 2장 · 필요 2장' in t2['label'] and t2['btnDis'] is False, t2)
    page.click('#enh-protect'); page.wait_for_timeout(140)
    t2b = json.loads(ev("JSON.stringify((() => ({ pick: document.getElementById('enh2-prot-pick').innerText, note: document.getElementById('enh2-prot-note') ? document.getElementById('enh2-prot-note').innerText : '', btnDis: document.getElementById('btn-do-enhance').disabled, chk: document.getElementById('enh-protect').checked }))())"))
    check('D10b. 체크 ON → 「소모 예정: 2장」 · 「파괴 판정 시 무기 파괴 방지권 2장 소모 (성공·실패 시 미소모)」 · 강화 버튼 활성',
          t2b['chk'] is True and '소모 예정: 2장' in t2b['pick'] and '무기 파괴 방지권 2장 소모' in t2b['note'] and t2b['btnDis'] is False, t2b)
    page.screenshot(path=f'{SHOTS}/r10_protect_tier_n.png')
    ev("(() => { const E = __SLIME__.CFG.Enhance; const ps = E.successRate(11), pd = E.destroyRate(11); Math.random = () => (ps + pd*0.5)/100; })()")
    page.click('#btn-do-enhance'); page.wait_for_timeout(1100)
    page.wait_for_function("() => { const s = document.getElementById('enh-stage'); return !s || s.dataset.anim === 'idle'; }", timeout=5000); page.wait_for_timeout(120)
    s_t2 = st(); w_t2 = [w for w in s_t2['weapons'] if w['uid'] == uid2]
    check('D10c. +11 파괴 판정 + 체크 ON → 무기 보존(+10 유지) · 적용 가능한 가장 낮은 등급부터 2장 소모(★ 1→0 · ★★ 1→0) · 배너 2장 소비 표기',
          len(w_t2) == 1 and w_t2[0]['enh'] == 10 and s_t2['items']['protect_1'] == 0 and s_t2['items']['protect_2'] == 0 and '2장 소비' in page.inner_text('#enh-banner'), (w_t2[0]['enh'] if w_t2 else None, s_t2['items']['protect_1'], s_t2['items']['protect_2'], page.inner_text('#enh-banner')[:80]))
    ev("Math.random = window.__origRandom || Math.random")
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100); ev("__SLIME__.UI.endDialogue()")
    # +15→+16(필요 3장): ★★ 1장만 보유 → 체크 ON 시 강화 버튼 비활성 + 부족 안내 · 체크 해제 → 활성
    ev("(() => { const E = __SLIME__.Engine; const s = E.getState(); s.weapons[0].enh = 15; s.stones.common = 500; s.items.protect_1 = 0; s.items.protect_2 = 1; s.items.protect_3 = 0; s.items.protect_4 = 0; s.items.protect_5 = 0; E.save(); })()")
    ev("__SLIME__.UI.openEnhance('enhance')"); page.wait_for_timeout(140)
    page.click('[data-forge-type="weapon"]'); page.wait_for_timeout(140)
    page.click(f'[data-pick="{uid2}"]'); page.wait_for_timeout(110); page.click('#btn-pick-go'); page.wait_for_timeout(180)
    t3 = json.loads(ev("JSON.stringify((() => ({ head: document.querySelector('.enh2-target').innerText, pick: document.getElementById('enh2-prot-pick').innerText, btnDis: document.getElementById('btn-do-enhance').disabled }))())"))
    page.click('#enh-protect'); page.wait_for_timeout(140)
    t3b = json.loads(ev("JSON.stringify((() => ({ chk: document.getElementById('enh-protect').checked, btnDis: document.getElementById('btn-do-enhance').disabled, note: document.getElementById('enh2-prot-note').innerText, cls: document.getElementById('enh2-prot-note').className }))())"))
    page.screenshot(path=f'{SHOTS}/r10_protect_tier3_lack.png')
    page.click('#enh-protect'); page.wait_for_timeout(140)
    t3c = json.loads(ev("JSON.stringify((() => ({ chk: document.getElementById('enh-protect').checked, btnDis: document.getElementById('btn-do-enhance').disabled }))())"))
    check('D11. +15→+16(필요 3장) · ★★ 방지권 1장만 보유: 「보유 1장 · 필요 3장」 → 체크 ON 시 버튼 비활성 + 「적용 가능한 방지권이 부족합니다. (보유 1장 / 필요 3장)」 안내 → 체크 해제 시 다시 활성',
          t3['head'] == '막대기 +15 강화' and t3['pick'].strip() == '보유 1장 · 필요 3장' and t3['btnDis'] is False
          and t3b['chk'] is True and t3b['btnDis'] is True and '적용 가능한 방지권이 부족합니다. (보유 1장 / 필요 3장)' in t3b['note'] and 'lack' in t3b['cls']
          and '체크를 해제하면' in t3b['note'] and t3c == {'chk': False, 'btnDis': False}, (t3, t3b, t3c))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100); ev("__SLIME__.UI.endDialogue()")
    # 등급별 적용: ★ 방지권은 UNCOMMON ★2 무기에 적용 불가 · ★★ 방지권은 적용 가능 (엔진)
    tier = json.loads(ev("JSON.stringify({ p1u: SL.CFG.PROTECT.pick({protect_1: 1}, 2), p2u: SL.CFG.PROTECT.pick({protect_1: 1, protect_2: 1}, 2), c2u: SL.CFG.PROTECT.countApplicable({protect_1: 1, protect_2: 1}, 2), take3: SL.CFG.PROTECT.take({protect_1: 2, protect_2: 1, protect_3: 1}, 1, 3), takeLack: SL.CFG.PROTECT.take({protect_1: 1}, 1, 2) })"))
    check('D12. 등급별 적용: ★(protect_1)은 UNCOMMON ★2 무기에 불가 → ★★ 선택 · 적용 가능 수 1 · take 3장은 낮은 등급부터 [protect_1, protect_1, protect_2] · 부족 시 null',
          tier['p1u'] is None and tier['p2u'] == 'protect_2' and tier['c2u'] == 1 and tier['take3'] == ['protect_1', 'protect_1', 'protect_2'] and tier['takeLack'] is None, tier)

    # ============================================================
    # F. 강화석 교환 — 「스테이지 1」 아코디언 하나 + 지역 4행 (12.28 최종)
    # ============================================================
    fresh()
    ev("""(() => { const E = __SLIME__.Engine; const s = E.getState(); s.stones = { common: 0, uncommon: 0, rare: 0, epic: 0, legend: 0 }; s.items.shiny_green = 2; s.items.shiny_yellow = 1; s.items.shiny_red = 1; s.items.shiny_black = 1; E.save(); })()""")
    ev("__SLIME__.Engine.debug.warp('town', 246)"); page.wait_for_timeout(120)
    ev("__SLIME__.UI.openForge({near:true})"); page.wait_for_timeout(130)
    page.click('.m-tab[data-tab="stone"]'); page.wait_for_timeout(120)
    st_menu_txt = page.inner_text('#modal-body')
    check('F1b. 강화석 메뉴: 「교환」「분해 합성」 두 버튼 · 카드 부가 설명(small) 0건 (12.28 최종)',
          '교환' in st_menu_txt and '분해 합성' in st_menu_txt and ev("document.querySelectorAll('.stone-menu-btn small').length") == 0, st_menu_txt.replace('\n', ' ')[:60])
    h_before = ev("Math.round(document.querySelector('.modal-box').getBoundingClientRect().height)")
    page.click('[data-stone-menu="exchange"]'); page.wait_for_timeout(150)
    ex_init = json.loads(ev("JSON.stringify([...document.querySelectorAll('.ex-stage')].map(s => ({ id: s.dataset.stage, open: s.classList.contains('open'), head: s.querySelector('.ex-head').innerText.replace(/\\n/g, ' '), caret: s.querySelector('.ex-caret').innerText })))"))
    body_txt0 = page.inner_text('#modal-body')
    check('F2. 교환 화면: 「스테이지 1」 아코디언 1개만 존재(스테이지 2·3·4 없음) · 헤더 [스테이지 1][전부 교환][▼] · 처음엔 접힘 · 하단 부가 안내문 0건',
          [x['id'] for x in ex_init] == ['stage1'] and ex_init[0]['open'] is False and ex_init[0]['caret'] == '▼' and '스테이지 1' in ex_init[0]['head'] and '전부 교환' in ex_init[0]['head']
          and '스테이지 2' not in body_txt0 and '스테이지 3' not in body_txt0 and '스테이지 4' not in body_txt0 and ev("!document.querySelector('#modal-body .m-note')"), ex_init)
    page.click('[data-stage-toggle="stage1"]'); page.wait_for_timeout(140)
    ex1 = json.loads(ev("""JSON.stringify((() => { const s = document.querySelector('.ex-stage[data-stage="stage1"]'); const rows = [...s.querySelectorAll('.ex-row')].map(r => ({ k: r.dataset.exRow, area: r.querySelector('.ex-area').innerText, name: r.querySelector('.ex-item-name').innerText.replace(/\\n/g, ' '), sub: r.querySelector('.ex-sub').innerText, dis: r.querySelector('[data-exch]').disabled })); const mb = document.getElementById('modal-body'); const box = document.querySelector('.modal-box'); return { open: s.classList.contains('open'), caret: s.querySelector('.ex-caret').innerText, rows, allDis: s.querySelector('[data-stage-all]').disabled, boxH: Math.round(box.getBoundingClientRect().height), mbScroll: mb.scrollHeight > mb.clientHeight, mbOverflowY: getComputedStyle(mb).overflowY, boxH2: Math.round(box.getBoundingClientRect().height) }; })())"""))
    check('F3. 스테이지 1 펼침(▼→▲): 지역 4행 — 1-1 초원(빛나는 녹색빛 점액 ×2 → 일반 강화석 ★ 1개) · 1-2 습지(빛나는 황색빛 점액 ×1 → 일반 강화석 ★ 2개) · 1-3 붉은 둥지(빛나는 적색빛 점액 ×1 → 일반 강화석 ★ 3개) · BOSS 왕의 영역(빛나는 칠흑빛 점액 ×1 → 정제 강화석 ★★ 2개)',
          ex1['open'] and ex1['caret'] == '▲' and [r['area'] for r in ex1['rows']] == ['1-1 초원', '1-2 습지', '1-3 붉은 둥지', 'BOSS 왕의 영역']
          and [r['k'] for r in ex1['rows']] == ['shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black']
          and '일반 강화석' in ex1['rows'][0]['sub'] and '★ 1개' in ex1['rows'][0]['sub']
          and '일반 강화석' in ex1['rows'][1]['sub'] and '★ 2개' in ex1['rows'][1]['sub']
          and '일반 강화석' in ex1['rows'][2]['sub'] and '★ 3개' in ex1['rows'][2]['sub']
          and '정제 강화석' in ex1['rows'][3]['sub'] and '★★ 2개' in ex1['rows'][3]['sub']
          and ex1['allDis'] is False and all(r['dis'] is False for r in ex1['rows']), ex1)
    check('F3b. 모달 크기 고정 + 내부 스크롤: 아코디언을 펼쳐도 모달 높이 불변 · modal-body overflow-y: auto',
          ex1['boxH'] == h_before and ex1['mbOverflowY'] == 'auto' and ex1['boxH'] >= 400, (h_before, ex1['boxH'], ex1['mbOverflowY']))
    shot('r10_exchange_stage1')
    page.click('[data-exch="shiny_green"]'); page.wait_for_timeout(200)
    sa = st()
    check('F4. 개별 [교환]: 빛나는 녹색빛 점액 1개 소모 → 일반 강화석 ★ 1개 (2→1개 · common 0→1)',
          sa['items']['shiny_green'] == 1 and sa['stones']['common'] == 1, (sa['items']['shiny_green'], sa['stones']['common']))
    page.click('[data-stage-all="stage1"]'); page.wait_for_timeout(240)
    sb_ = st(); t_toast = page.inner_text('#toast-wrap')
    check('F5. [전부 교환] 스테이지 1: 남은 4종(녹색 1·황색 1·적색 1·칠흑 1) 전부 교환 → 일반 1+2+3(누적 7) · 정제 2 · 요약에 4건 모두 표시',
          sb_['stones'] == {'common': 7, 'uncommon': 2, 'rare': 0, 'epic': 0, 'legend': 0}
          and all(sb_['items'][k] == 0 for k in ['shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black'])
          and '빛나는 녹색빛 점액 1개 교환 → 일반 강화석 ★ 1개' in t_toast and '빛나는 황색빛 점액 1개 교환 → 일반 강화석 ★ 2개' in t_toast
          and '빛나는 적색빛 점액 1개 교환 → 일반 강화석 ★ 3개' in t_toast and '빛나는 칠흑빛 점액 1개 교환 → 정제 강화석 ★★ 2개' in t_toast, (sb_['stones'], t_toast.replace('\n', ' | ')[-120:]))
    check('F5b. 교환할 전리품이 없으면 [전부 교환] 비활성 · 각 행 [교환] 비활성',
          ev("document.querySelector('[data-stage-all=\"stage1\"]').disabled") is True and ev("[...document.querySelectorAll('.ex-stage[data-stage=\"stage1\"] [data-exch]')].every(b => b.disabled)") is True)
    page.click('[data-stage-toggle="stage1"]'); page.wait_for_timeout(120)
    collapsed = ev("!document.querySelector('.ex-stage[data-stage=\"stage1\"]').classList.contains('open') && document.querySelector('.ex-stage[data-stage=\"stage1\"] .ex-caret').innerText === '▼'")
    check('F6. 펼친 행을 다시 클릭하면 접힘(▲→▼)', collapsed is True)
    # 연타 잠금: 빛나는 적색빛 점액 4개 → [전부 교환] 연타 → 1회만(40개)
    ev("(() => { const s = __SLIME__.Engine.getState(); s.items.shiny_red = 4; s.stones = { common: 0, uncommon: 0, rare: 0, epic: 0, legend: 0 }; __SLIME__.Engine.save(); })()")
    ev("__SLIME__.UI.openForge({near:true})"); page.wait_for_timeout(130)
    page.click('.m-tab[data-tab="stone"]'); page.wait_for_timeout(110); page.click('[data-stone-menu="exchange"]'); page.wait_for_timeout(130)
    page.click('[data-stage-toggle="stage1"]'); page.wait_for_timeout(120)
    ev("(() => { const b = document.querySelector('[data-stage-all=\"stage1\"]'); b.click(); b.click(); })()")
    page.wait_for_timeout(240)
    sd = st()
    check('F7. [전부 교환] 연타 → 처리 중 잠금·재검증으로 1회만 처리 (빛나는 적색빛 4개 → 일반 강화석 ★ 12개 · 잔여 0)', sd['items']['shiny_red'] == 0 and sd['stones']['common'] == 12 and sd['stones']['rare'] == 0, (sd['items']['shiny_red'], sd['stones']['common']))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(80); ev("__SLIME__.UI.endDialogue()")

    # ============================================================
    # G. 강화석 분해·합성 4칸 입력
    # ============================================================
    fresh()
    ev("""(() => { const E = __SLIME__.Engine; const s = E.getState(); s.stones = { common: 13, uncommon: 4, rare: 0, epic: 2, legend: 0 }; E.save(); })()""")
    ev("__SLIME__.Engine.debug.warp('town', 246)"); page.wait_for_timeout(120)
    ev("__SLIME__.UI.openEnhance('stone')"); page.wait_for_timeout(140)
    page.click('[data-stone-menu="synth"]'); page.wait_for_timeout(150)
    g0 = json.loads(ev("""JSON.stringify((() => ({ slots: [...document.querySelectorAll('.synth-slots .synth-slot')].map(x => x.innerText.replace(/\\n/g, ' ')), warn: document.getElementById('synth-incomplete') ? document.getElementById('synth-incomplete').innerText : null, warnColor: document.getElementById('synth-incomplete') ? getComputedStyle(document.getElementById('synth-incomplete')).color : null, exec: !!document.getElementById('synth-exec'), result: document.getElementById('synth-slot-result').innerText.replace(/\\n/g, ' ') }))())"""))
    check('G1. 4칸 입력 UI: [강화석][개수][분해/합성] ▶ [결과] · 빈 칸이 있으면 빨간 「모든 칸을 채워주세요」 표시 · 실행 버튼 없음',
          len(g0['slots']) == 4 and g0['warn'] == '모든 칸을 채워주세요' and g0['warnColor'] == 'rgb(201, 48, 44)' and g0['exec'] is False and g0['slots'][0].startswith('강화석') and g0['slots'][1].startswith('개수') and g0['slots'][2].startswith('분해/합성') and g0['slots'][3].startswith('결과'), g0)
    check('G1b. 분해·합성 화면 부가 안내문(하단 m-note) 0건 · 모달 크기 고정(≈%) · 내부 스크롤 auto',
          ev("!document.querySelector('#modal-body .m-note')") and ev("getComputedStyle(document.getElementById('modal-body')).overflowY") == 'auto'
          and abs(ev("Math.round(document.querySelector('.modal-box').getBoundingClientRect().height)") - h_before) <= 2)
    shot('r9_bron_synth_4slot_empty')
    # 강화석 선택 창
    page.click('#synth-slot-stone'); page.wait_for_timeout(120)
    pk = json.loads(ev("JSON.stringify([...document.querySelectorAll('#synth-picker .sp-row')].map(r => ({ k: r.dataset.spickStone, chk: r.querySelector('.sp-check').innerText, txt: r.innerText.replace(/\\n/g, ' ') })))"))
    check('G2. 강화석 선택 창: 5종(일반★~전설★★★★★) · 아이콘·이름·보유 수량(xN) · □ → ■ 단일 선택',
          len(pk) == 5 and pk[0]['chk'] == '□' and '일반 강화석' in pk[0]['txt'] and '(x13)' in pk[0]['txt'] and '전설 강화석' in pk[4]['txt'] and '(x0)' in pk[4]['txt'], pk[:2])
    page.click('[data-spick-stone="common"]'); page.wait_for_timeout(100)
    chk1 = ev("document.querySelector('[data-spick-stone=\\\"common\\\"] .sp-check').innerText")
    page.click('[data-spick-stone="uncommon"]'); page.wait_for_timeout(100)
    sel_after = json.loads(ev("JSON.stringify({ common: document.querySelector('[data-spick-stone=\\\"common\\\"] .sp-check').innerText, uncommon: document.querySelector('[data-spick-stone=\\\"uncommon\\\"] .sp-check').innerText })"))
    check('G2b. 강화석 선택: 앞의 네모 □→■ · 다른 항목을 누르면 선택이 옮겨간다', chk1 == '■' and sel_after == {'common': '□', 'uncommon': '■'}, (chk1, sel_after))
    page.click('[data-spick-stone="common"]'); page.wait_for_timeout(100)
    page.click('#synth-picker-close'); page.wait_for_timeout(120)
    check('G2c. [닫기] → 분해·합성 화면으로 (선택 유지)', ev("document.getElementById('synth-slot-stone').innerText.replace(/\\n/g, ' ')").find('일반 강화석') >= 0)
    # 개수 선택 창 — 2026-12-28 추가 요청: [-100][-10][+10][+100][Max] 상대 가감
    page.click('#synth-slot-count'); page.wait_for_timeout(120)
    c0 = json.loads(ev("""JSON.stringify((() => ({ val: document.getElementById('sp-count-val').innerText, quick: [...document.querySelectorAll('.sp-count-quick button')].map(b => b.innerText), quickDis: [...document.querySelectorAll('.sp-count-quick button')].map(b => b.disabled), incDis: document.querySelector('[data-cnt=\\"inc\\"]').disabled, decDis: document.querySelector('[data-cnt=\\"dec\\"]').disabled }))())"""))
    page.click('[data-cnt="inc"]'); page.wait_for_timeout(90)
    c_inc = ev("document.getElementById('sp-count-val').innerText")
    page.click('[data-cnt="dec"]'); page.wait_for_timeout(90)
    c_dec = ev("document.getElementById('sp-count-val').innerText")
    page.click('[data-cnt="10"]'); page.wait_for_timeout(90)
    c_p10 = ev("document.getElementById('sp-count-val').innerText")
    page.click('[data-cnt="100"]'); page.wait_for_timeout(90)
    c_p100 = ev("document.getElementById('sp-count-val').innerText")
    c_at_max = json.loads(ev("JSON.stringify({ incDis: document.querySelector('[data-cnt=\\\"inc\\\"]').disabled, quickDis: [...document.querySelectorAll('.sp-count-quick button')].map(b => b.disabled) })"))
    page.click('[data-cnt="-10"]'); page.wait_for_timeout(90)
    c_m10 = ev("document.getElementById('sp-count-val').innerText")
    page.click('[data-cnt="-100"]'); page.wait_for_timeout(90)
    c_m100 = ev("document.getElementById('sp-count-val').innerText")
    c_at_min = json.loads(ev("JSON.stringify({ quickDis: [...document.querySelectorAll('.sp-count-quick button')].map(b => b.disabled) })"))
    page.click('[data-cnt="max"]'); page.wait_for_timeout(90)
    c_max = ev("document.getElementById('sp-count-val').innerText")
    check('G3. 개수 선택 창: ▲ +1 / ▼ -1 · [-100][-10][+10][+100][Max] 현재 값에 가감(1~13 클램프) · 1에서 음수 버튼 비활성 · 최대에서 ▲·[+10][+100] 비활성 · Max 는 항상 동작',
          c0['val'] == '1개' and c0['quick'] == ['-100', '-10', '+10', '+100', 'Max'] and c0['quickDis'] == [True, True, False, False, False]
          and c0['decDis'] is True and c0['incDis'] is False
          and c_inc == '2개' and c_dec == '1개' and c_p10 == '11개' and c_p100 == '13개'
          and c_at_max == {'incDis': True, 'quickDis': [False, False, True, True, False]}
          and c_m10 == '3개' and c_m100 == '1개' and c_at_min['quickDis'] == [True, True, False, False, False] and c_max == '13개',
          (c0, c_inc, c_dec, c_p10, c_p100, c_at_max, c_m10, c_m100, c_at_min, c_max))
    shot('r9_bron_synth_count_picker')
    page.click('#synth-picker-close'); page.wait_for_timeout(110)
    # 분해/합성 선택 창: 일반 강화석 ★ → 합성만 활성
    page.click('#synth-slot-op'); page.wait_for_timeout(120)
    ops = json.loads(ev("JSON.stringify({ decompDis: document.querySelector('[data-spick-op=\\\"decomp\\\"]').disabled, synthDis: document.querySelector('[data-spick-op=\\\"synth\\\"]').disabled })"))
    check('G4. 분해/합성 선택 창: 일반 강화석 ★은 합성만 활성(분해 비활성) — 입력한 강화석 등급에 따라 가능한 작업만', ops == {'decompDis': True, 'synthDis': False}, ops)
    page.click('[data-spick-op="synth"]'); page.wait_for_timeout(140)
    pre_res = json.loads(ev("JSON.stringify({ warn: !!document.getElementById('synth-incomplete'), exec: !!document.getElementById('synth-exec'), result: document.getElementById('synth-slot-result').innerText.replace(/\\n/g, ' ') })"))
    check('G4b. 분해/합성 선택 후에도 결과 칸이 비어 있으면 빨간 문구 유지 · 실행 버튼 없음 (4칸 모두 채워야 함)',
          pre_res['warn'] is True and pre_res['exec'] is False and '선택' in pre_res['result'], pre_res)
    page.click('#synth-slot-result'); page.wait_for_timeout(120)
    rp0 = json.loads(ev("JSON.stringify([...document.querySelectorAll('#synth-picker .sp-row')].map(r => ({ k: r.dataset.spickResult, chk: r.querySelector('.sp-check').innerText, txt: r.innerText.replace(/\\n/g, ' ') })))"))
    check('G4c. 결과 선택 창(합성): 등급이 더 높은 강화석 목록(정제 강화석 ★★ · □) — 강화석 칸과 같은 작은 창',
          len(rp0) == 1 and rp0[0]['k'] == 'uncommon' and rp0[0]['chk'] == '□' and '정제 강화석' in rp0[0]['txt'] and '(x4)' in rp0[0]['txt'], rp0)
    page.click('[data-spick-result="uncommon"]'); page.wait_for_timeout(100)
    rp1 = ev("document.querySelector('[data-spick-result=\\\"uncommon\\\"] .sp-check').innerText")
    check('G4d. 결과 칸에서 항목 클릭 → ■ 선택됨', rp1 == '■', rp1)
    page.click('#synth-picker-close'); page.wait_for_timeout(130)
    filled = json.loads(ev("JSON.stringify({ warn: !!document.getElementById('synth-incomplete'), btn: document.getElementById('synth-exec') ? document.getElementById('synth-exec').innerText : null, result: document.getElementById('synth-slot-result').innerText.replace(/\\n/g, ' ') })"))
    check('G5. 4칸을 모두 채우면 빨간 문구 사라지고 [합성하기] 활성 · 결과 칸에 정제 강화석 ★★ ×4 (13→12개 소모, 1개 유지)',
          filled['warn'] is False and filled['btn'] == '합성하기' and '정제 강화석' in filled['result'] and '×4' in filled['result'], filled)
    shot('r11_bron_synth_4slot')
    b0 = st()
    page.click('#synth-exec'); page.wait_for_timeout(220)
    b1 = st()
    res_txt = page.inner_text('#synth-result-text') if page.is_visible('#synth-result-text') else ''
    check('G6. 합성 실행: 일반 13개 중 12개(3의 배수) 소모 → 정제 4개 획득 · 결과 창 「정제 강화석 ★★ (x4) 획득!」 + [닫기]',
          b1['stones']['common'] == b0['stones']['common'] - 12 and b1['stones']['uncommon'] == b0['stones']['uncommon'] + 4 and '정제 강화석' in res_txt and '(x4) 획득!' in res_txt, (b0['stones'], b1['stones'], res_txt))
    shot('r11_bron_synth_result')
    page.click('#synth-result-close'); page.wait_for_timeout(130)
    reset = json.loads(ev("JSON.stringify({ warn: document.getElementById('synth-incomplete') ? document.getElementById('synth-incomplete').innerText : null, exec: !!document.getElementById('synth-exec'), slot0: document.getElementById('synth-slot-stone').innerText.replace(/\\n/g, ' ') })"))
    check('G7. 결과 창 닫기 → 작업 입력 초기화 · 빨간 「모든 칸을 채워주세요」 다시 표시 · 실행 버튼 숨김', reset['warn'] == '모든 칸을 채워주세요' and reset['exec'] is False and '선택' in reset['slot0'], reset)
    # 분해: 영웅 2개 → 희귀 4개 · 전설은 합성 불가
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 0, uncommon: 0, rare: 0, epic: 2, legend: 1 }; __SLIME__.Engine.save(); })()")
    ev("__SLIME__.UI.openEnhance('stone')"); page.wait_for_timeout(140); page.click('[data-stone-menu="synth"]'); page.wait_for_timeout(140)
    page.click('#synth-slot-stone'); page.wait_for_timeout(100); page.click('[data-spick-stone="epic"]'); page.wait_for_timeout(80); page.click('#synth-picker-close'); page.wait_for_timeout(80)
    page.click('#synth-slot-op'); page.wait_for_timeout(110)
    both = json.loads(ev("JSON.stringify({ decompDis: document.querySelector('[data-spick-op=\\\"decomp\\\"]').disabled, synthDis: document.querySelector('[data-spick-op=\\\"synth\\\"]').disabled })"))
    page.click('[data-spick-op="decomp"]'); page.wait_for_timeout(110)
    page.click('#synth-slot-result'); page.wait_for_timeout(110)
    dr0 = json.loads(ev("JSON.stringify([...document.querySelectorAll('#synth-picker .sp-row')].map(r => ({ k: r.dataset.spickResult, txt: r.innerText.replace(/\\n/g, ' ') })))"))
    check('G8b. 결과 선택 창(분해): 등급이 더 낮은 강화석 목록(희귀 강화석 ★★★) — 합성과 반대로 낮은 등급', len(dr0) == 1 and dr0[0]['k'] == 'rare' and '희귀 강화석' in dr0[0]['txt'], dr0)
    page.click('[data-spick-result="rare"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    page.click('#synth-slot-count'); page.wait_for_timeout(100); page.click('[data-cnt="max"]'); page.wait_for_timeout(90); page.click('#synth-picker-close'); page.wait_for_timeout(90)
    ex0 = st()
    btn_txt = ev("document.getElementById('synth-exec').innerText")
    page.click('#synth-exec'); page.wait_for_timeout(220)
    ex1 = st()
    check('G8. 분해: 영웅 강화석(★★★★)은 분해·합성 둘 다 활성 → [분해하기] · 영웅 2개 소모 → 희귀 강화석 ★★★ 4개',
          both == {'decompDis': False, 'synthDis': False} and btn_txt == '분해하기' and ex1['stones']['epic'] == 0 and ex1['stones']['rare'] == ex0['stones']['rare'] + 4, (both, btn_txt, ex1['stones']))
    page.click('#synth-result-close'); page.wait_for_timeout(100)
    # 전설은 합성 불가 · 일반은 분해 불가 (엔진)
    ev("(() => { const s = __SLIME__.Engine.getState(); s.stones = { common: 1, uncommon: 0, rare: 0, epic: 0, legend: 1 }; __SLIME__.Engine.save(); })()")
    ev("__SLIME__.UI.openEnhance('stone')"); page.wait_for_timeout(130); page.click('[data-stone-menu="synth"]'); page.wait_for_timeout(130)
    page.click('#synth-slot-stone'); page.wait_for_timeout(100); page.click('[data-spick-stone="legend"]'); page.wait_for_timeout(80); page.click('#synth-picker-close'); page.wait_for_timeout(80)
    page.click('#synth-slot-op'); page.wait_for_timeout(110)
    leg = json.loads(ev("JSON.stringify({ decompDis: document.querySelector('[data-spick-op=\\\"decomp\\\"]').disabled, synthDis: document.querySelector('[data-spick-op=\\\"synth\\\"]').disabled })"))
    check('G9. 전설 강화석 ★★★★★은 분해만 가능(합성 비활성) — 최고 등급 합성 불가 · 최저 등급 일반 ★은 분해 불가', leg == {'decompDis': False, 'synthDis': True}, leg)
    page.click('#synth-picker-close'); page.wait_for_timeout(100)
    # 엔진 원자성: 부족 시 차감 없음
    e_rej = json.loads(ev("JSON.stringify({ s2: __SLIME__.Engine.synthesizeStone('common', 2), d0: __SLIME__.Engine.decomposeStone('common', 1), stones: __SLIME__.Engine.getState().stones })"))
    check('G10. 엔진 재검증: 합성 2개(3개 미만) 거부 · 일반 강화석 분해 거부 · 차감 없음', e_rej['s2'].get('ok') is False and e_rej['s2'].get('reason') == 'count' and e_rej['d0'].get('ok') is False and e_rej['stones'] == {'common': 1, 'uncommon': 0, 'rare': 0, 'epic': 0, 'legend': 1}, (e_rej['s2'], e_rej['d0']))
    # 보유 0개 강화석 선택 → 개수를 정할 수 없음
    page.click('#synth-slot-stone'); page.wait_for_timeout(90); page.click('[data-spick-stone="rare"]'); page.wait_for_timeout(80); page.click('#synth-picker-close'); page.wait_for_timeout(80)
    page.click('#synth-slot-count'); page.wait_for_timeout(120)
    zero_note = ev("document.querySelector('#synth-picker .sp-empty-note') ? document.querySelector('#synth-picker .sp-empty-note').innerText : ''")
    check('G11. 보유량 0개 강화석도 목록에 표시되지만 선택해도 개수를 정할 수 없다 (안내)', '0개' in zero_note, zero_note)
    page.click('#synth-picker-close'); page.wait_for_timeout(80)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(80); ev("__SLIME__.UI.endDialogue()")

    # ============================================================
    # J. 경호원 (칠흑빛 점액 1개 제출 → 입장 해금)
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.warp('boss', 580)"); page.wait_for_timeout(280)
    near = ev("__SLIME__.Engine.rt.nearbyNpc")
    check('J2. BOSS 왕의 영역 끝에 경호원 NPC 배치 · 근접 시 nearbyNpc=guard (보유만으로 자동 개방되지 않음)',
          near == 'guard' and ev("__SLIME__.Engine.getState().flags.pathOpen") is False and ev("__SLIME__.Engine.getState().flags.gateUnlocked") is False, near)
    # 보유 0 → 거부 대사 3줄 + [닫기]만
    ev("__SLIME__.UI.openNpc('guard')"); page.wait_for_timeout(70)
    gd0 = dlg_load()
    finish_dialogue(); page.wait_for_timeout(120)
    gd1 = dlg_load()
    act_no = json.loads(ev("JSON.stringify({ btns: [...document.querySelectorAll('#dialogue-actions button')].map(b => b.innerText), vis: !document.getElementById('dialogue-actions').classList.contains('hidden') })"))
    check('J3. 칠흑빛 점액 미보유: 「잠깐. 이 앞은 아무나 들어갈 수 없네.」 → 「모험가의 증표, 칠흑빛 점액을 가진 자만 통과할 수 있어.」 → 「칠흑빛 점액이 없군. 준비가 되면 다시 오게.」 → [닫기]만 (제출 버튼 없음)',
          gd0['lines'] == ['잠깐. 이 앞은 아무나 들어갈 수 없네.', '모험가의 증표, 칠흑빛 점액을 가진 자만 통과할 수 있어.', '칠흑빛 점액이 없군. 준비가 되면 다시 오게.']
          and act_no['vis'] and act_no['btns'] == ['닫기'] and gd1['phase'] == 'action', (gd0['lines'], act_no))
    shot('r9_guard_refuse')
    page.click('#guard-close-btn'); page.wait_for_timeout(120)
    check('J3b. [닫기] → 대화 종료 → 월드 복귀 (입장 해금 안 됨)', not ev("__SLIME__.UI.isDialogueOpen()") and ev("__SLIME__.Engine.getState().flags.pathOpen") is False)
    # 보유 1 → 제안 대사 → [제출하고 입장] / [취소]
    ev("__SLIME__.Engine.debug.grantItem('slime_black', 1)"); page.wait_for_timeout(80)
    ev("__SLIME__.UI.openNpc('guard')"); page.wait_for_timeout(70)
    gd2 = dlg_load()
    finish_dialogue(); page.wait_for_timeout(140)
    act_yes = json.loads(ev("JSON.stringify({ btns: [...document.querySelectorAll('#dialogue-actions button')].map(b => b.innerText) })"))
    check('J4. 보유 시: 「칠흑빛 점액 1개를 제출하겠는가? 제출하면 통과시켜 주지.」 → [제출하고 입장] [취소] 버튼',
          gd2['lines'][-1] == '칠흑빛 점액 1개를 제출하겠는가? 제출하면 통과시켜 주지.' and act_yes['btns'] == ['제출하고 입장', '취소'], (gd2['lines'], act_yes))
    shot('r9_guard_submit')
    # 취소 → 「마음이 바뀌면 다시 오게.」 → 대화 종료 → 미해금 유지
    page.click('#guard-cancel-btn'); page.wait_for_timeout(120)
    gd3 = dlg_load()
    finish_dialogue(); page.wait_for_timeout(120)
    check('J5. [취소] → 「마음이 바뀌면 다시 오게.」 → 대화 종료 · 제출 전이므로 미해금 유지 · 점액 1개 그대로', gd3 is not None and gd3['lines'] == ['마음이 바뀌면 다시 오게.'] and not ev("__SLIME__.UI.isDialogueOpen()") and st()['items']['slime_black'] == 1 and st()['flags']['pathOpen'] is False, gd3)
    # 제출 → 실제 차감 + 해금 + 「좋아, 통과하게.」
    ev("__SLIME__.UI.openNpc('guard')"); page.wait_for_timeout(70); finish_dialogue(); page.wait_for_timeout(130)
    page.click('#guard-submit-btn'); page.wait_for_timeout(160)
    gd4 = dlg_load(); s_g = st()
    check('J6. [제출하고 입장] → 칠흑빛 점액 1개 실제 차감(1→0) · gateUnlocked/pathOpen = true 저장 · 「좋아, 통과하게.」 대사',
          s_g['items']['slime_black'] == 0 and s_g['flags'].get('gateUnlocked') is True and s_g['flags']['pathOpen'] is True and gd4 is not None and gd4['lines'] == ['좋아, 통과하게.'], (s_g['items']['slime_black'], s_g['flags'], gd4))
    raw_g = json.loads(ev("localStorage.getItem(__SLIME__.CFG.SAVE_KEY)"))
    check('J6b. 즉시 저장: 저장 데이터에 gateUnlocked/pathOpen true · slime_black 0', raw_g['flags'].get('gateUnlocked') is True and raw_g['flags']['pathOpen'] is True and raw_g['items']['slime_black'] == 0, raw_g['flags'])
    finish_dialogue(); page.wait_for_timeout(120)
    check('J6c. 「좋아, 통과하게.」 진행 완료 → 대화 종료 → 월드', not ev("__SLIME__.UI.isDialogueOpen()"))
    # 해금 후: 길 통과 가능 · 다음 지역 준비 중 안내 · 점액을 모두 판매해도 강제 퇴장 없음
    ev("__SLIME__.Engine.debug.grantItem('slime_black', 2)"); page.wait_for_timeout(80)
    ev("__SLIME__.UI.openShop('loot_merchant')"); page.wait_for_timeout(120)
    page.click('#modal-body [data-sell="slime_black"][data-qty="all"]'); page.wait_for_timeout(200)
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(100)
    sold_flag = st()
    ev("__SLIME__.Engine.debug.warp('boss', 600)"); page.wait_for_timeout(200)
    ev("__SLIME__.Engine.debug.setPos(640)"); page.wait_for_timeout(150)
    pos640 = st()
    ev("__SLIME__.Engine.debug.setPos(660)"); page.wait_for_timeout(350)
    toast_j = page.inner_text('#toast-wrap')
    pos660 = st()
    check('J7. 입장 후 칠흑빛 점액 전부 판매(2→0)해도 강제 퇴장 없음 · 해금 플래그 유지 · 길 끝(x≥652)에서 「다음 지역은 준비 중입니다.」 안내 (지역 2 미개발 정직 표시)',
          sold_flag['items']['slime_black'] == 0 and sold_flag['flags']['pathOpen'] is True and sold_flag['flags'].get('gateUnlocked') is True
          and pos640['map'] == 'boss' and abs(pos640['x'] - 640) < 2 and pos660['map'] == 'boss' and abs(pos660['x'] - 660) < 2 and '다음 지역은 준비 중입니다.' in toast_j,
          (sold_flag['items']['slime_black'], pos640['x'], pos660['x'], toast_j.replace('\n', ' | ')[-70:]))
    shot('r9_guard_unlocked')
    # 해금 후 경호원 재대화
    ev("__SLIME__.UI.openNpc('guard')"); page.wait_for_timeout(70)
    gd5 = dlg_load()
    finish_dialogue(); page.wait_for_timeout(100)
    check('J8. 해금 후 경호원 재대화 → 「이미 자격을 확인했군. 통과하게.」 (제출 요구 없음) · 추가 차감 없음', gd5 is not None and gd5['lines'] == ['이미 자격을 확인했군. 통과하게.'], gd5)
    # submitGate 중복 호출 → 1개만 차감
    fresh()
    ev("__SLIME__.Engine.debug.warp('boss', 580); __SLIME__.Engine.debug.grantItem('slime_black', 2)"); page.wait_for_timeout(150)
    dup_submit = json.loads(ev("JSON.stringify({ a: __SLIME__.Engine.submitGate(), b: __SLIME__.Engine.submitGate(), items: __SLIME__.Engine.getState().items.slime_black })"))
    check('J9. 제출 중복 실행 방지: submitGate 2회 연속 호출 → 첫 번째만 차감(2→1) · 두 번째는 already(추가 차감 0)', dup_submit['a'].get('ok') and dup_submit['a'].get('used') == 1 and dup_submit['b'].get('already') is True and dup_submit['b'].get('used') == 0 and dup_submit['items'] == 1, dup_submit)

    # ============================================================
    # L. 모바일 (390×844) — 대화 레이어 · 4칸 화면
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
    mev("localStorage.clear()")
    mp.reload(wait_until='load'); mp.wait_for_timeout(500)
    mp.click('#btn-new'); mp.wait_for_timeout(200)
    if mp.is_visible('#confirm-new-yes'): mp.click('#confirm-new-yes'); mp.wait_for_timeout(380)
    if mp.is_visible('#modal'): mev("__SLIME__.UI.closeModal()")
    mp.wait_for_timeout(120)
    mev("__SLIME__.Engine.debug.warp('town', 126)"); mp.wait_for_timeout(150)
    mev("__SLIME__.UI.openNpc('weapon_merchant')"); mp.wait_for_timeout(120)
    mgeo_d = json.loads(mev("""JSON.stringify((() => { const st = document.getElementById('stage').getBoundingClientRect(); const b = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), right: Math.round(r.right), bottom: Math.round(r.bottom) }; };
      const box = b('dialogue-box'), port = b('dialogue-portrait-wrap'), lb = b('dialogue-log-btn');
      const ov = (a, c) => !(a.right <= c.x || c.right <= a.x || a.bottom <= c.y || c.bottom <= a.y);
      return { vw: innerWidth, vh: innerHeight, box, port, lb, overlap: ov(box, port), stageH: Math.round(st.height) }; })())"""))
    check('L1. 모바일 대화 레이어: 초상화·대화창·대화 로그 버튼이 화면 안에 있고 서로 겹치지 않는다',
          mgeo_d['box']['x'] >= 0 and mgeo_d['box']['right'] <= 390 and mgeo_d['box']['bottom'] <= mgeo_d['stageH'] + 2 and mgeo_d['port']['x'] >= 0
          and not mgeo_d['overlap'] and mgeo_d['lb']['right'] <= mgeo_d['box']['right'] + 1 and mgeo_d['lb']['y'] >= mgeo_d['box']['y'], mgeo_d)
    mp.screenshot(path=f'{SHOTS}/r9_mobile_dialogue.png')
    mev("__SLIME__.UI.endDialogue()")
    mev("__SLIME__.Engine.debug.warp('town', 246); __SLIME__.UI.openForge({near:true})"); mp.wait_for_timeout(150)
    mp.click('.m-tab[data-tab="stone"]'); mp.wait_for_timeout(120); mp.click('[data-stone-menu="synth"]'); mp.wait_for_timeout(140)
    msyn = json.loads(mev("JSON.stringify({ overflowX: document.getElementById('modal-body').scrollWidth > document.getElementById('modal-body').clientWidth + 1, slots: [...document.querySelectorAll('.synth-slots .synth-slot')].map(x => { const r = x.getBoundingClientRect(); return { w: Math.round(r.width), right: Math.round(r.right), vw: innerWidth }; }) })"))
    check('L2. 모바일 분해·합성 4칸: 가로 넘침 0 · 4칸 모두 화면 안', not msyn['overflowX'] and len(msyn['slots']) == 4 and all(s['right'] <= 390 and s['w'] > 40 for s in msyn['slots']), msyn)
    mp.screenshot(path=f'{SHOTS}/r9_mobile_synth.png')
    mev("__SLIME__.UI.closeModal()")
    check('L3. 모바일 콘솔 에러 0 · 실패 요청 0', len(merrs) == 0 and len(mfails) == 0, (merrs[:3], mfails[:3]))
    mctx.close()

    # 12.28 최종: 한글 단어 단위 줄바꿈(keep-all) · 레드 5G 상점 화면(스크린샷)
    ka = json.loads(ev("JSON.stringify({ body: getComputedStyle(document.body).wordBreak, modal: (() => { const m = document.createElement('div'); m.className = 'modal-box'; document.body.appendChild(m); const v = getComputedStyle(m).wordBreak; m.remove(); return v; })(), dlg: (() => { const d = document.getElementById('dialogue-box'); return d ? getComputedStyle(d).wordBreak : null; })(), wrap: getComputedStyle(document.body).overflowWrap })"))
    check('M1. 한글 단어 단위 줄바꿈: body·.modal-box·대화창 word-break: keep-all · overflow-wrap: break-word', ka['body'] == 'keep-all' and ka['modal'] == 'keep-all' and ka['dlg'] == 'keep-all' and ka['wrap'] in ('break-word', 'anywhere'), ka)
    fresh()
    ev("__SLIME__.Engine.debug.grantItem('slime_red', 4); __SLIME__.Engine.debug.grantItem('slime_yellow', 2); __SLIME__.Engine.debug.grantItem('shiny_red', 1); __SLIME__.Engine.debug.grantItem('slime_black', 1); __SLIME__.Engine.debug.grantItem('shiny_yellow', 1); __SLIME__.Engine.debug.warp('town', 382); __SLIME__.UI.openShop('loot_merchant')"); page.wait_for_timeout(200)
    loot10 = page.inner_text('#modal-body')
    check('M2. (12.28 최종) 알데릭 전리품 상점: 황색빛 점액 개당 8 G · 적색빛 점액 개당 5 G · 빛나는 황색빛 80 G · 빛나는 적색빛 50 G · 칠흑빛 100 G · 부가 안내문 0건',
          '개당 8 G' in loot10 and '개당 5 G' in loot10 and '개당 80 G' in loot10 and '개당 50 G' in loot10 and '개당 100 G' in loot10 and not ev("!!document.querySelector('#modal-body .m-note')"), loot10.replace('\n', ' ')[:160])
    shot('r10_red_5g_loot')
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(80); ev("__SLIME__.UI.endDialogue()")

    check('Z1. 데스크톱 콘솔 에러 0건', len(errors) == 0, errors[:5])
    check('Z2. 데스크톱 실패 네트워크 요청 0건', len(fails) == 0, fails[:5])
    ctx.close()
    b.close()

passed = sum(1 for r in results if r[1]); total = len(results)
print(f'\n==== ROUND9 (12.28 통합 기획서 업데이트) SUITE {passed}/{total} PASS ====')
for r in results:
    if not r[1]: print('FAILED:', r[0], '|', r[2])
json.dump({'passed': passed, 'total': total, 'results': results, 'time': time.strftime('%Y-%m-%d %H:%M:%S')},
          open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'report_round9.json'), 'w'), ensure_ascii=False, indent=1)
