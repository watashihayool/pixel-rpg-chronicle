#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""모험의 숲 RPG 0.2v — 2026-12-29 라운드 14k (?v=20261229k) 검증

 1. 0.2v 8비트 절차적 그래픽 전면 복원 (0.3v PNG 아트 제거):
    js/art_r14.js · js/r14_data.js · assets/sprites · assets/bg · assets/portraits · tools 제거,
    index.html 캐시 쿼리 ?v=20261229k 10곳(외부 이미지 요청 0) · 버전 0.2v · BGM 2곡 유지
 2. HP=0 사망 버그 근본 수정: 치명타 투사체 피격 → onPlayerDeath() 가 rt.projectiles 를 비운 뒤
    updateProjectiles 루프가 undefined 를 읽어 TypeError → frame() rAF 사슬이 끊겨 게임이 HP 0 인 채
    영구 정지하던 버그. 사망 모션 → 흑백 카운트다운 → 전리품 15% 소실 → 마을 부활(HP 회복) 100% 검증.
 3. 오늘의 좋은 기능 유지:
    스누즈 마을 1-1 포탈 앞(x=912) · 최초 구매 후 자동 대화 해제 · 우하단 대화 버튼 제거(E/F 키) ·
    강화창 기본 정렬 등급순 · 보호구 4종 눈 토글(스탯 불변·세이브) · 정원형 보호막 · 커마 UI 없음
 4. 걷기·점프·막대기 평타 동작 + 필수 스크린샷 4장
    (r14k_8bit_village · r14k_8bit_meadow_combat · r14k_8bit_death_fixed · r14k_8bit_armor_shield)
"""
import functools, http.server, os, socketserver, threading, json, re, sys, time
os.environ.setdefault('PLAYWRIGHT_BROWSERS_PATH', '/workspace/.pw')
os.environ['LD_LIBRARY_PATH'] = '/workspace/.libs/usr/lib/x86_64-linux-gnu:' + os.environ.get('LD_LIBRARY_PATH', '')
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.environ.get('SLIME_SHOTS', os.path.join(os.path.dirname(ROOT), 'slime-rpg-shots'))
os.makedirs(SHOTS, exist_ok=True)
VER = '?v=20261229k'
results = []


def check(name, cond, extra=''):
    results.append((name, bool(cond), str(extra)))
    print(('PASS ' if cond else 'FAIL ') + name + (' | ' + str(extra) if extra != '' else ''))


# ============================================================
# 0. 정적 파일 구성 (0.3v 아트 철거 · 0.2v 복원)
# ============================================================
index_html = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
check('A1. index.html 캐시 쿼리 ?v=20261229k 10곳 · 이전 j/b 0개 · r14 스크립트 0개',
      index_html.count(VER) == 10 and '?v=20261229j' not in index_html and '?v=20261229b' not in index_html
      and 'art_r14.js' not in index_html and 'r14_data.js' not in index_html, index_html.count(VER))
check('A2. index.html 버전 0.2v (title · logo-sub · 0.3v 0건) · 우하단 대화 버튼 없음 · 대화 초상화 canvas',
      '<title>모험의 숲 RPG 0.2v</title>' in index_html and '>0.2v — 초록샘의 왕 —<' in index_html and '0.3v' not in index_html
      and 'btn-talk' not in index_html and '<canvas id="dialogue-portrait"' in index_html and 'customize-screen' not in index_html)
check('A3. 0.3v 아트 파일·에셋 완전 제거 (art_r14.js · r14_data.js · assets/sprites·bg·portraits · tools)',
      not any(os.path.exists(os.path.join(ROOT, p)) for p in ['js/art_r14.js', 'js/r14_data.js', 'assets/sprites', 'assets/bg', 'assets/portraits', 'tools']),
      [p for p in ['js/art_r14.js', 'js/r14_data.js', 'assets/sprites', 'assets/bg', 'assets/portraits', 'tools'] if os.path.exists(os.path.join(ROOT, p))])
aud = os.path.join(ROOT, 'assets', 'audio')
bgm_files = sorted(os.listdir(aud)) if os.path.isdir(aud) else []
check('A4. BGM 2곡 유지 (assets/audio/*.mp3 2개 · 각 1MB 이상) · 그 외 에셋 디렉터리 없음',
      bgm_files == ['bgm_green_spring_village.mp3', 'bgm_king_slime_boss.mp3'] and all(os.path.getsize(os.path.join(aud, f)) > 1000000 for f in bgm_files)
      and sorted(os.listdir(os.path.join(ROOT, 'assets'))) == ['audio'], bgm_files)
js_src = {f: open(os.path.join(ROOT, 'js', f), encoding='utf-8').read() for f in sorted(os.listdir(os.path.join(ROOT, 'js'))) if f.endswith('.js')}
css_src = open(os.path.join(ROOT, 'css', 'style.css'), encoding='utf-8').read()
check('A5. 앱 소스(js·css) 0.3v 표기 0건 · R14/art_r14 참조 0건 · 버전 0.2v · btn-talk 0건',
      all('0.3v' not in s for s in list(js_src.values()) + [css_src]) and all(('R14' not in s and 'art_r14' not in s and 'r14_data' not in s) for s in js_src.values())
      and "GAME_VERSION: '0.2v'" in js_src['config.js'] and "GAME_FULL: '모험의 숲 RPG 0.2v'" in js_src['config.js']
      and 'btn-talk' not in css_src and 'btn-talk' not in js_src['ui.js'] and 'btnTalk' not in js_src['ui.js'])
check('A6. 0.2v 절차적 아트 렌더러 복원 — render.js drawBackdrop/drawBuildings 분기·look 호출 없음 · art.js fillRect 드로잉 유지',
      'drawBackdrop' not in js_src['render.js'] and 'drawBuildings' not in js_src['render.js'] and 'lookForUid' not in js_src['render.js']
      and 'function drawChibi' in js_src['art.js'] and 'function drawPlayer' in js_src['art.js'] and 'ctx.fillRect' in js_src['art.js'])
check('A7. HP=0 사망 수정 코드 존재 (updateProjectiles 사망 시 루프 종료 · update() HP<=0 안전장치 · main.js try/catch · loadGame hp 보정)',
      'if (rt.death || i >= rt.projectiles.length) return;' in js_src['engine.js']
      and 'if (!rt.death && state.player.hp <= 0) onPlayerDeath();' in js_src['engine.js']
      and '} catch (e) {' in js_src['main.js'] and "if (!(state.player.hp > 0)) state.player.hp" in js_src['engine.js'])
check('A8. README 0.2v · 라운드 14k 기록 · 0.3v 아트 파일 구조 제거',
      '# 모험의 숲 RPG 0.2v' in open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read()
      and '라운드 14k' in open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read()
      and 'js/art_r14.js' not in open(os.path.join(ROOT, 'README.md'), encoding='utf-8').read().split('## 파일 구조')[1].split('```')[1])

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
    ctx = b.new_context(viewport={'width': 1280, 'height': 720})
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
    page.on('requestfailed', lambda r: fails.append(f'{r.url} {r.failure}'))
    page.on('request', lambda r: reqs.append(r.url))
    page.on('response', lambda r: (statuses.append((r.status, r.url)), fails.append(f'HTTP {r.status} {r.url}') if r.status >= 400 else None))
    ev = lambda js: page.evaluate(js)
    st = lambda: json.loads(ev("JSON.stringify(__SLIME__.Engine.debug.state())"))
    shot = lambda n, **kw: page.screenshot(path=f'{SHOTS}/{n}.png', **kw)

    def adv(maxn=24):
        for _ in range(maxn):
            if not ev("!!__SLIME__.UI.getDialogue()"): return
            ev("__SLIME__.UI.dialogueAdvance(); __SLIME__.UI.dialogueAdvance()"); page.wait_for_timeout(35)

    def dlg():
        return ev("(() => { const d = __SLIME__.UI.getDialogue(); return d ? { speaker: d.speaker, npcId: d.npcId, lines: d.lines.map(l => l.text) } : null; })()")

    def fresh():
        ev("localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(700)
        page.click('#btn-new'); page.wait_for_timeout(320)
        if page.is_visible('#confirm-new-yes'):
            page.click('#confirm-new-yes'); page.wait_for_timeout(260)
        ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(120)

    resp = page.goto(URL, wait_until='load'); page.wait_for_timeout(1200)
    check('B1. 로컬 HTTP 200 · 타이틀 「모험의 숲 RPG 0.2v」 · 콘솔 에러 0', resp.status == 200 and page.title() == '모험의 숲 RPG 0.2v' and errors == [], (resp.status, page.title(), errors[:2]))
    shot('r14k_8bit_title')
    check('B2. 타이틀: 0.2v 부제 · [외형 변경]/커마 화면·우하단 대화 버튼 없음 · Google 로그인/게스트 UI 유지',
          '0.2v' in page.inner_text('.logo-sub') and page.locator('#btn-customize').count() == 0 and page.locator('#customize-screen').count() == 0
          and page.locator('#btn-talk').count() == 0 and page.is_visible('#btn-login') and page.is_visible('#nick-input'))
    artinfo = json.loads(ev("JSON.stringify({ r14: typeof SL.R14, bd: typeof SL.Art.drawBackdrop, as: typeof SL.Art.assetsStatus, chibi: typeof SL.Art.drawChibi, dp: typeof SL.Art.drawPlayer, dn: typeof SL.Art.drawNpc, br: typeof SL.Art.drawBuildings })"))
    check('B3. 0.2v 절차적 렌더러: SL.R14 없음 · drawBackdrop/assetsStatus/drawBuildings 없음 · drawChibi/drawPlayer/drawNpc 함수',
          artinfo == {'r14': 'undefined', 'bd': 'undefined', 'as': 'undefined', 'chibi': 'function', 'dp': 'function', 'dn': 'function', 'br': 'undefined'}, artinfo)

    # ============================================================
    # C. 새 모험 시작 → 초록샘 마을 (8비트)
    # ============================================================
    page.click('#btn-new'); page.wait_for_timeout(700)
    if page.is_visible('#confirm-new-yes'):
        page.click('#confirm-new-yes'); page.wait_for_timeout(400)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(200)
    s0 = st()
    check('C1. [새 모험 시작] → 커마 창 없이 곧바로 초록샘 마을 · HP 100 · look(0.3v) 없음 · equipHidden 기본 false 4종',
          ev("__SLIME__.UI.screen()") == 'game' and s0['map'] == 'town' and s0['hp'] == 100 and 'look' not in s0
          and s0['equipHidden'] == {'helmet': False, 'armor': False, 'pants': False, 'shoes': False}, (s0['map'], s0['equipHidden']))
    world = json.loads(ev("JSON.stringify({ town: SL.World.MAP_DATA.town.npcs, meadow: (SL.World.MAP_DATA.meadow.npcs || []), townB: SL.World.MAP_DATA.town.buildings || null, snooze: { x: SL.World.NPCS.snooze.x, map: SL.World.NPCS.snooze.map } })"))
    check('C2. 스누즈 = 초록샘 마을 1-1 포탈 앞(x=912 · map town) · town NPC 5인(마커스·브론·알데릭·실비아·스누즈) · 초원 NPC 0 · 0.3v 상점 buildings 없음',
          world['town'] == ['weapon_merchant', 'blacksmith', 'loot_merchant', 'potion_merchant', 'snooze'] and world['meadow'] == []
          and world['snooze'] == {'x': 912, 'map': 'town'} and world['townB'] is None, world)
    check('C3. 8비트 절차적 렌더 확인: 게임 캔버스 픽셀(480×270)에 그려짐 · 대화 초상화는 canvas · 외부 스프라이트/배경/초상화 이미지 요청 0',
          ev("(() => { const c = document.getElementById('game'); const d = c.getContext('2d').getImageData(150, 120, 180, 150).data; const s = new Set(); for (let i = 0; i < d.length; i += 4) s.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2]); return s.size; })()") > 20
          and ev("document.getElementById('dialogue-portrait').tagName") == 'CANVAS'
          and not any(re.search(r'assets/(sprites|bg|portraits)/', u) for u in reqs),
          [u for u in reqs if 'assets/' in u])
    bgm = json.loads(ev("JSON.stringify(SL.Audio.getBgmState())"))
    check('C4. BGM 2곡 유지: 마을에서 village MP3 재생 · boss MP3 등록 · 자동재생 잠금 해제 후 재생 중',
          bgm['track'] == 'village' and bgm['files']['village'].endswith('assets/audio/bgm_green_spring_village.mp3') and bgm['files']['boss'].endswith('assets/audio/bgm_king_slime_boss.mp3')
          and bgm['playing'] is True, (bgm['track'], bgm['playing'], bgm['volume']))

    # 마을 전체 2패널 스크린샷 (왼쪽: 마커스·브론·알데릭 / 오른쪽: 실비아·스누즈·1-1 포탈)
    ev("__SLIME__.Engine.debug.warp('town', 110)"); page.wait_for_timeout(1000)
    shot('_v_left')
    ev("__SLIME__.Engine.debug.warp('town', 860)"); page.wait_for_timeout(900)
    shot('_v_right')
    left = Image.open(f'{SHOTS}/_v_left.png'); right = Image.open(f'{SHOTS}/_v_right.png')
    comb = Image.new('RGB', (left.width, left.height + right.height)); comb.paste(left, (0, 0)); comb.paste(right, (0, left.height))
    comb.save(f'{SHOTS}/r14k_8bit_village.png')
    check('C5. 스크린샷 r14k_8bit_village.png (초록샘 마을 전체 2패널 — NPC·플레이어·배경·스누즈 포탈 앞 8비트 통일)',
          os.path.isfile(f'{SHOTS}/r14k_8bit_village.png') and os.path.getsize(f'{SHOTS}/r14k_8bit_village.png') > 50000)

    # ============================================================
    # D. 우하단 대화 버튼 삭제 + 클릭·E/F 키 대화
    # ============================================================
    ev("(() => { const E = __SLIME__.Engine, s = E.getState(); s.quests.mainDone[0] = true; s.quests.main = 7; E.save(); })()")
    ev("__SLIME__.Engine.debug.warp('town', 106)"); page.wait_for_timeout(300)
    page.click('#game'); page.wait_for_timeout(220)
    d1 = dlg()
    ev("__SLIME__.UI.endDialogue()"); page.wait_for_timeout(60)
    page.keyboard.press('e'); page.wait_for_timeout(200)
    d2 = dlg()
    ev("__SLIME__.UI.endDialogue()"); page.wait_for_timeout(60)
    page.keyboard.press('f'); page.wait_for_timeout(200)
    d3 = dlg()
    cx1 = ev("(() => { const d = __SLIME__.UI.getDialogue(); return d ? d.npcId : null; })()")
    adv(); page.wait_for_timeout(120)
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()")
    vis_talk = json.loads(ev("JSON.stringify([...document.querySelectorAll('button')].filter(b => /대화$/.test((b.textContent || '').trim()) && b.getBoundingClientRect().width > 1).map(b => b.textContent.trim()))"))
    check('D1. #btn-talk 없음 · 화면에 「~ 대화」 버튼 0개 · 가까운 마커스: 캔버스 클릭 / E / F 모두 대화 열림',
          ev("document.getElementById('btn-talk') === null") and vis_talk == [] and d1 and d1['npcId'] == 'weapon_merchant'
          and d2 and d2['npcId'] == 'weapon_merchant' and d3 and d3['npcId'] == 'weapon_merchant' and cx1 == 'weapon_merchant', (vis_talk, bool(d1), bool(d2), bool(d3)))
    check('D2. 대화 초상화 canvas(0.2v 절차적) — 대화창에 그려지고 img 아님',
          ev("(() => { const p = document.getElementById('dialogue-portrait'); return p.tagName === 'CANVAS' && getComputedStyle(p).transform === 'none'; })()"))

    # ============================================================
    # E. 포탈지기 스누즈 — 마을 1-1 포탈 앞 · 첫 사망 후 차단 · 최초 구매 후 자동 해제
    # ============================================================
    fresh()
    ev("""(() => { const E = __SLIME__.Engine, s = E.getState(); s.flags.diedOnce = true; s.flags.scrollBoughtOnce = false; s.player.gold = 50; E.debug.warp('town', 800); E.rt.snoozeArmed = true; })()""")
    page.wait_for_timeout(300)
    pre = json.loads(ev("JSON.stringify({ stand: __SLIME__.Engine.rt.snoozeStand, evt: __SLIME__.Engine.rt.snoozeEvent, dlg: !!__SLIME__.UI.getDialogue() })"))
    check('E1. 첫 구매 전(첫 사망 후): 포탈에서 떨어져 있으면 스누즈는 앉아 자고 자동 대화 없음', pre['stand'] is False and pre['evt'] is False and pre['dlg'] is False, pre)
    page.keyboard.down('d')
    for _ in range(60):
        page.wait_for_timeout(80)
        if ev("!!__SLIME__.UI.getDialogue()"): break
    page.keyboard.up('d')
    d0 = dlg(); s0 = st()
    check('E2. 포탈 앞 접근 → 일어서서 막고 첫 대사 4줄 (마을 안에서 차단: x ≤ 902)',
          ev("__SLIME__.Engine.rt.snoozeStand") is True and ev("__SLIME__.Engine.rt.snoozeEvent") is True and ev("__SLIME__.Engine.getState().player.map") == 'town'
          and s0['x'] <= 912 - 10 + 0.6 and d0 and d0['lines'][0] == '이봐, 젊은 모험가.' and d0['lines'][-1] == '구매하겠어?' and len(d0['lines']) == 4, (round(s0['x'], 1), d0))
    adv(); page.wait_for_timeout(200)
    check('E3. 최초 대화 후 구매창: 포탈지기 스누즈 · 초록샘 마을 귀환서 10G',
          ev("document.getElementById('modal-title').textContent") == '포탈지기 스누즈' and '초록샘 마을 귀환서' in page.inner_text('#modal-body') and '가격 10G' in page.inner_text('#modal-body'))
    page.click('[data-buy="scroll"]'); page.wait_for_timeout(180)
    sB = st()
    check('E4. 최초 구매 완료: scrollBoughtOnce=true · 귀환서 +1 · 골드 50→40', sB['flags']['scrollBoughtOnce'] is True and sB['items'].get('return_scroll', 0) == 1 and sB['gold'] == 40,
          (sB['flags'].get('scrollBoughtOnce'), sB['items'].get('return_scroll'), sB['gold']))
    page.click('#shop-close-btn'); page.wait_for_timeout(160)
    adv(); page.wait_for_timeout(120)
    page.keyboard.down('d')
    for _ in range(70):
        page.wait_for_timeout(80)
        if st()['map'] == 'meadow': break
    page.keyboard.up('d')
    s1 = st()
    mid = json.loads(ev("JSON.stringify({ dlg: !!__SLIME__.UI.getDialogue(), evt: __SLIME__.Engine.rt.snoozeEvent, modal: __SLIME__.UI.isModalOpen() })"))
    check('E5. 구매 후 마을 1-1 포탈을 그대로 지나 초원 이동 — 자동 대화·차단 없음', s1['map'] == 'meadow' and mid['dlg'] is False and mid['evt'] is False and mid['modal'] is False, (s1['map'], mid))
    page.wait_for_timeout(850)
    ev("__SLIME__.Engine.debug.warp('town', 930)"); page.wait_for_timeout(700)
    back = json.loads(ev("JSON.stringify({ map: SL.Engine.getState().player.map, x: SL.Engine.P.x, dlg: !!__SLIME__.UI.getDialogue(), evt: SL.Engine.rt.snoozeEvent, stand: SL.Engine.rt.snoozeStand, modal: __SLIME__.UI.isModalOpen() })"))
    check('E6. 초원→마을 복귀 직후(스누즈 바로 곁 x=930) 자동 대화 없음 · 깨어 선 채 대기 · 이벤트 false',
          back['map'] == 'town' and back['dlg'] is False and back['evt'] is False and back['stand'] is True and back['modal'] is False, back)
    page.keyboard.down('a'); page.wait_for_timeout(800); page.keyboard.up('a')
    xleft = ev("__SLIME__.Engine.P.x")
    check('E7. 구매 후 스누즈 곁을 지나 왼쪽 이동 가능 (차단 없음)', xleft < 885 and not ev("!!__SLIME__.UI.getDialogue()"), round(xleft, 1))

    # ============================================================
    # F. 강화창(브론의 대장간) 무기 목록 기본 정렬 = 등급순
    # ============================================================
    fresh()
    wids = json.loads(ev("""(() => {
      const E = __SLIME__.Engine, C = SL.CFG, s = E.getState();
      C.WEAPONS.TEST_EPIC = Object.assign({}, C.WEAPONS.STICK, { id: 'TEST_EPIC', name: '시험용 대검', stars: 4, grade: 'EPIC' });
      C.WEAPONS.TEST_RARE = Object.assign({}, C.WEAPONS.STICK, { id: 'TEST_RARE', name: '시험용 장검', stars: 3, grade: 'RARE' });
      const w1 = E.debug.giveStick(); E.debug.setEnh(w1.uid, 12);
      const w2 = E.debug.giveStick(); E.debug.setEnh(w2.uid, 3);
      const w3 = E.debug.giveWeapon('TEST_RARE'); E.debug.setEnh(w3.uid, 2);
      const w4 = E.debug.giveWeapon('TEST_RARE'); E.debug.setEnh(w4.uid, 9);
      const w5 = E.debug.giveWeapon('TEST_EPIC'); E.debug.setEnh(w5.uid, 0);
      E.setEquip(w1.uid);
      E.debug.warp('town', 240);
      return JSON.stringify({ w1: w1.uid, w2: w2.uid, w3: w3.uid, w4: w4.uid, w5: w5.uid });
    })()"""))
    page.wait_for_timeout(300)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(200)
    page.click('#forge-type-weapon'); page.wait_for_timeout(220)
    sorts = page.locator('#forge-sorts [data-sort]').all_inner_texts()
    on_state = json.loads(ev("JSON.stringify((() => { const b = document.querySelector('#forge-sorts [data-sort=rarity]'); return { cls: b.className, pressed: b.getAttribute('aria-pressed'), onCount: document.querySelectorAll('#forge-sorts .fs-btn.on').length }; })())"))
    order0 = page.locator('#forge-weapon-list .enh-pick').evaluate_all("els => els.map(e => +e.dataset.pickUid)")
    grade_order = json.loads(ev("JSON.stringify(SL.CFG.GRADE_ORDER)"))
    sW = st()['weapons']; by_uid = {w['uid']: w for w in sW}
    def stars_of(uid): return ev(f"SL.CFG.weaponStars(SL.CFG.WEAPONS[__SLIME__.Engine.getState().weapons.find(w=>w.uid==={uid}).defId])")
    def grade_of(uid):
        defid = by_uid[uid]['defId']; return {'STICK': 'COMMON', 'TEST_RARE': 'RARE', 'TEST_EPIC': 'EPIC'}[defid]
    others = [w['uid'] for w in sW if w['uid'] != wids['w1']]
    exp_rarity = [wids['w1']] + sorted(others, key=lambda u: (-stars_of(u), -grade_order.index(grade_of(u)), -by_uid[u]['enh'], u))
    check('F1. 강화 탭 무기 선택 목록: 정렬 버튼 [등급순, 강화순, 획득순] 유지 · 기본 선택 = 등급순 (on · aria-pressed)',
          sorts == ['등급순', '강화순', '획득순'] and 'on' in on_state['cls'].split() and on_state['pressed'] == 'true' and on_state['onCount'] == 1, (sorts, on_state))
    check('F2. 첫 오픈 DOM 순서 = 등급순 (장착 무기 먼저 · 4★ → 3★+9 → 3★+2 → 1★+3 · 동등급 강화 내림차순 · uid 안정)',
          order0 == exp_rarity, (order0, exp_rarity))
    page.click('#forge-sorts [data-sort=enhance]'); page.wait_for_timeout(150)
    on_enh = ev("document.querySelector('#forge-sorts [data-sort=enhance]').classList.contains('on')")
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    ev("__SLIME__.UI.openForge({ near: true })"); page.wait_for_timeout(160)
    page.click('#forge-type-weapon'); page.wait_for_timeout(180)
    on2 = ev("document.querySelector('#forge-sorts [data-sort=rarity]').classList.contains('on') && document.querySelector('#forge-sorts [data-sort=rarity]').getAttribute('aria-pressed') === 'true'")
    order2 = page.locator('#forge-weapon-list .enh-pick').evaluate_all("els => els.map(e => +e.dataset.pickUid)")
    check('F3. 정렬 전환 동작 유지 · 창을 다시 열어도 기본 정렬 = 등급순 · DOM 순서 동일', on_enh and on2 and order2 == exp_rarity, (on_enh, on2, order2 == exp_rarity))
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)

    # ============================================================
    # G. 장비 창 — 보호구 4종 눈 모양 토글 (스탯 불변 · 세이브)
    # ============================================================
    fresh()
    check('G1. armorVisuals / equipHidden / toggleEquipHidden / setEquipHidden API 공개',
          ev("typeof SL.Engine.armorVisuals === 'function' && typeof SL.Engine.equipHidden === 'function' && typeof SL.Engine.toggleEquipHidden === 'function' && typeof SL.Engine.setEquipHidden === 'function'"))
    ev("__SLIME__.Engine.debug.warp('town', 100)"); page.wait_for_timeout(200)
    page.keyboard.press('x'); page.wait_for_timeout(280)
    page.click('#eq-tab-armor'); page.wait_for_timeout(280)
    eyes = json.loads(ev("""(() => { const bs = [...document.querySelectorAll('[data-equip-eye]')]; return JSON.stringify(bs.map(b => ({ key: b.dataset.equipEye, slot: b.dataset.eyeSlot, pressed: b.getAttribute('aria-pressed'), hasSvg: !!b.querySelector('svg'), off: b.classList.contains('off'), wrapHidden: b.closest('.armor-slot-wrap').classList.contains('is-hidden') }))); })()"""))
    check('G2. 보호구 탭 슬롯 4개 각각에 눈 모양 버튼(data-equip-eye: helmet·armor·pants·shoes · svg · aria-pressed=true) · 슬롯 4개 유지',
          [e['key'] for e in eyes] == ['helmet', 'armor', 'pants', 'shoes'] and all(e['hasSvg'] and e['pressed'] == 'true' and not e['off'] and not e['wrapHidden'] for e in eyes)
          and ev("document.querySelectorAll('.armor-slot-wrap').length === 4 && document.querySelectorAll('[data-armor-slot]').length === 4 && document.querySelectorAll('button button').length === 0"), eyes)
    page.click('[data-equip-eye=pants]'); page.wait_for_timeout(200)
    pe = json.loads(ev("""JSON.stringify((() => { const b = document.querySelector('[data-equip-eye=pants]'); const w = b.closest('.armor-slot-wrap'); return { pressed: b.getAttribute('aria-pressed'), off: b.classList.contains('off'), wrapHidden: w.classList.contains('is-hidden'), state: SL.Engine.equipHidden(), stored: JSON.parse(localStorage.getItem(SL.CFG.SAVE_KEY) || '{}').equipHidden }; })())"""))
    check('G3. 빈 슬롯에서 눈 클릭 → equipHidden.pants=true · off(사선 눈)·is-hidden · aria-pressed=false · localStorage 저장',
          pe['pressed'] == 'false' and pe['off'] and pe['wrapHidden'] and pe['state']['pants'] is True and pe['stored'] == {'helmet': False, 'armor': False, 'pants': True, 'shoes': False}, pe)
    page.click('[data-equip-eye=pants]'); page.wait_for_timeout(200)
    # 보호구 4종 장착 → 토글 시 스탯 불변
    for k in ['helmet', 'vest', 'pants', 'sneakers']:
        ev(f"(() => {{ const a = __SLIME__.Engine.debug.grantArmor('{k}'); __SLIME__.Engine.debug.setEquipArmor(a.uid); }})()")
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.openEquipment()"); page.wait_for_timeout(200)
    page.click('#eq-tab-armor'); page.wait_for_timeout(250)
    page.click('[data-equip-eye=helmet]'); page.wait_for_timeout(200)
    stt = json.loads(ev("JSON.stringify((() => { const E = SL.Engine; const s = E.playerStats(); const av = E.armorVisuals(); return { hpMax: s.hpMax, addHp: s.armorAddHp, finalAtk: s.finalAtk, movePct: s.movePct, critRate: s.critRate, hid: E.equipHidden(), vis: Object.keys(av).filter(k => !!av[k]), stored: JSON.parse(localStorage.getItem(SL.CFG.SAVE_KEY) || '{}').equipHidden }; })())"))
    check('G4. 보호구 4종 장착 + 모자 눈 숨김: 스탯(최대HP +60·이동 +5%·ATK) 불변 · 장착 4슬롯 유지 · armorVisuals 에서 head만 빠짐 · 세이브 저장',
          stt['addHp'] == 60 and stt['hpMax'] == 160 and abs(stt['movePct'] - 5) < 1e-9 and stt['hid']['helmet'] is True and stt['vis'] == ['body', 'legs', 'feet']
          and stt['stored']['helmet'] is True and ev("Object.values(SL.Engine.getState().player.armor).filter(v => v != null).length === 4"), stt)
    page.click('[data-equip-eye=helmet]'); page.wait_for_timeout(250)
    shot('r14k_8bit_equip_armor_4')      # 장비 창(보호구 4종 + 눈 토글) — 아래 합성 스크린샷 왼쪽 패널
    ev("__SLIME__.UI.closeModal()"); page.wait_for_timeout(120)
    check('G5. 눈 다시 클릭 → helmet false 복원 · 장비 창 보호구 4종 스크린샷 저장', ev("SL.Engine.equipHidden().helmet") is False and os.path.getsize(f'{SHOTS}/r14k_8bit_equip_armor_4.png') > 8000)

    # ============================================================
    # H. 정원형 보호막 버블 (0.2v 8비트 키 28px 기준)
    # ============================================================
    ev("__SLIME__.Engine.debug.warp('town', 400)"); page.wait_for_timeout(600)
    ev("(() => { const P = SL.Engine.P; P.shieldUntil = Date.now() + 30000; })()"); page.wait_for_timeout(200)
    bub = json.loads(ev("JSON.stringify((() => { const g = SL.Render.shieldBubbleGeom(SL.Engine.P, 0.25); const E = SL.Engine; const sx = Math.round(E.P.x - Math.round(E.rt.cam.x)); return { g, sx, footY: Math.round(E.P.y), active: E.shieldActive() }; })())"))
    g = bub['g']
    top_y = bub['footY'] - 28; bot_y = bub['footY']       # 0.2v 8비트 캐릭터 키 28px (GH=28)
    covers = (g['cy'] - g['r']) <= top_y - 3 and (g['cy'] + g['r']) >= bot_y + 3
    centered = abs(g['cy'] - (bub['footY'] - 14)) <= 1 and g['cx'] == bub['sx']
    check('H1. 보호막 = 정원 · 중심 = 8비트 캐릭터 몸통 정중앙(footY-14) · 반지름 17~18 이 머리 끝(-28)~발 끝(0)을 여유(3px+) 있게 덮음',
          bub['active'] is True and centered and covers and 17 <= g['r'] <= 18, bub)
    ring = json.loads(ev("""(async () => {
      const c = document.getElementById('game'), x = c.getContext('2d'); const E = SL.Engine;
      const raf = () => new Promise(r => requestAnimationFrame(r));
      E.P.shieldUntil = 0; await raf(); await raf();
      const off = x.getImageData(0, 0, c.width, c.height).data.slice();
      E.P.shieldUntil = Date.now() + 30000; await raf(); await raf();
      const d = x.getImageData(0, 0, c.width, c.height).data;
      const W = c.width, H = c.height;
      let minx = 1e9, maxx = -1, miny = 1e9, maxy = -1, n = 0;
      for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) {
        const i = (yy * W + xx) * 4;
        const dd = Math.abs(d[i] - off[i]) + Math.abs(d[i + 1] - off[i + 1]) + Math.abs(d[i + 2] - off[i + 2]);
        if (dd > 8 && d[i + 2] > d[i] + 12) { n++; if (xx < minx) minx = xx; if (xx > maxx) maxx = xx; if (yy < miny) miny = yy; if (yy > maxy) maxy = yy; }
      }
      const sx = Math.round(E.P.x - Math.round(E.rt.cam.x)), footY = Math.round(E.P.y);
      return JSON.stringify({ n, minx, maxx, miny, maxy, sx, footY });
    })()"""))
    rw = ring['maxx'] - ring['minx'] + 1; rh = ring['maxy'] - ring['miny'] + 1
    rcx = (ring['minx'] + ring['maxx']) / 2; rcy = (ring['miny'] + ring['maxy']) / 2
    check('H2. 실제 캔버스 픽셀 diff: 그려진 보호막 바운딩 박스 = 정원(가로≈세로 33~39px) · 중심≈(플레이어 x, footY-14)',
          ring['n'] > 200 and abs(rw - rh) <= 2 and 33 <= rw <= 39 and abs(rcx - ring['sx']) <= 2.5 and abs(rcy - (ring['footY'] - 14)) <= 2.5,
          {'bbox_w': rw, 'bbox_h': rh, 'center': (rcx, rcy), 'expect': (ring['sx'], ring['footY'] - 14), 'n': ring['n']})
    # 보호막 확대 크롭 (합성 스크린샷 오른쪽 패널)
    info2 = page.evaluate("""(() => { const r = document.getElementById('game').getBoundingClientRect(); const W = SL.CFG.VIEW.W; const P = SL.Engine.P; const k = r.width / W; const cx = (P.x - Math.round(SL.Engine.rt.cam.x)) * k + r.x; const cy = (SL.World.GY - 14) * k + r.y; return { x: cx, y: cy, k: k }; })()""")
    page.screenshot(path=f'{SHOTS}/_shield_zoom.png', clip={'x': max(0, info2['x'] - 30 * info2['k']), 'y': max(0, info2['y'] - 28 * info2['k']), 'width': 60 * info2['k'], 'height': 52 * info2['k']})
    ev("SL.Engine.P.shieldUntil = 0"); page.wait_for_timeout(150)
    check('H3. 보호막 비활성 시 shieldActive false', ev("SL.Engine.shieldActive()") is False)

    # 두 패널 합성: r14k_8bit_armor_shield.png (왼쪽: 장비 창 보호구 4종+눈 토글 / 오른쪽: 정원형 보호막 확대)
    eqimg = Image.open(f'{SHOTS}/r14k_8bit_equip_armor_4.png'); zimg = Image.open(f'{SHOTS}/_shield_zoom.png')
    zimg = zimg.resize((int(zimg.width * (eqimg.height * 0.55 / zimg.height)), int(eqimg.height * 0.55)))
    comp = Image.new('RGB', (eqimg.width + zimg.width + 16, eqimg.height), (24, 18, 34))
    comp.paste(eqimg, (0, 0)); comp.paste(zimg, (eqimg.width + 16, (eqimg.height - zimg.height) // 2))
    comp.save(f'{SHOTS}/r14k_8bit_armor_shield.png')
    check('H4. 스크린샷 r14k_8bit_armor_shield.png (보호구 4종 눈 토글 + 정원형 보호막) 저장', os.path.getsize(f'{SHOTS}/r14k_8bit_armor_shield.png') > 50000)

    # ============================================================
    # I. 걷기 · 점프 · 막대기 평타 → 초원 전투
    # ============================================================
    ev("__SLIME__.Engine.debug.giveStick()")
    ev("__SLIME__.Engine.debug.warp('meadow', 40)"); page.wait_for_timeout(500)
    x0 = ev("__SLIME__.Engine.P.x")
    page.keyboard.down('d'); page.wait_for_timeout(600)
    walk_mid = json.loads(ev("JSON.stringify({ x: __SLIME__.Engine.P.x, moving: __SLIME__.Engine.P.moving, animT: __SLIME__.Engine.P.animT })"))
    page.keyboard.up('d'); page.wait_for_timeout(200)
    x1 = ev("__SLIME__.Engine.P.x")
    check('I1. A/D 걷기: 0.6초 이동 → x 증가 · moving true · 발 위치(y) 그대로', x1 > x0 + 20 and walk_mid['moving'] is True and abs(ev("__SLIME__.Engine.P.y") - 208) < 0.01, (x0, round(x1, 1)))
    page.keyboard.press('Space'); page.wait_for_timeout(120)
    air = json.loads(ev("JSON.stringify({ onGround: __SLIME__.Engine.P.onGround, y: __SLIME__.Engine.P.y, vy: __SLIME__.Engine.P.vy })"))
    page.wait_for_timeout(700)
    land = json.loads(ev("JSON.stringify({ onGround: __SLIME__.Engine.P.onGround, y: __SLIME__.Engine.P.y })"))
    check('I2. Space 점프: 이륙 후 onGround false · 상승(y<208) → 착지 후 onGround true · y=208', air['onGround'] is False and air['y'] < 208 and land['onGround'] is True and abs(land['y'] - 208) < 0.01, (air, land))
    # 초원 그린 슬라임 전투: green_A(x=214)
    ev("__SLIME__.Engine.debug.warp('meadow', 196)"); page.wait_for_timeout(250)
    ev("__SLIME__.Engine.debug.setPos(196)"); page.wait_for_timeout(120)
    hpA0 = ev("__SLIME__.Engine.debug.state().monsters.green_A.hp")
    ev("__SLIME__.Engine.P.facing = 1; __SLIME__.Engine.attack()"); page.wait_for_timeout(70)
    anim_atk = json.loads(ev("JSON.stringify({ a: __SLIME__.Engine.P.attackAnim, fx: __SLIME__.Engine.rt.fx.filter(f => f.type === 'slash').length, armed: !!__SLIME__.Engine.equippedWeapon() })"))
    page.wait_for_timeout(200)
    hpA1 = ev("__SLIME__.Engine.debug.state().monsters.green_A.hp")
    check('I3. 막대기 장착 상태 · 좌클릭(공격) → attackAnim>0 · 0.2v slash 이펙트 · 그린 슬라임 HP 감소',
          anim_atk['armed'] is True and anim_atk['a'] > 0 and anim_atk['fx'] >= 1 and hpA1 is not None and hpA1 < hpA0, (anim_atk, hpA0, hpA1))
    # 초원 전투 + 공격 장면 스크린샷
    ev("__SLIME__.Engine.debug.warp('meadow', 188)"); page.wait_for_timeout(600)
    ev("__SLIME__.Engine.P.facing = 1; __SLIME__.Engine.attack()"); page.wait_for_timeout(60)
    shot('r14k_8bit_meadow_combat')
    check('I4. 스크린샷 r14k_8bit_meadow_combat.png (1-1 초원 몬스터 전투 + 막대기 공격 장면) 저장', os.path.getsize(f'{SHOTS}/r14k_8bit_meadow_combat.png') > 8000)

    # ============================================================
    # J. HP=0 사망 버그 근본 수정 — 치명타 투사체 2개 (0.3v 에서 TypeError 로 게임 루프 정지)
    # ============================================================
    fresh()
    ev("__SLIME__.Engine.debug.giveStick()")
    ev("__SLIME__.Engine.debug.grantItem('slime_green', 30); __SLIME__.Engine.debug.grantItem('slime_yellow', 20); __SLIME__.Engine.debug.grantStone('common', 5)")
    ev("__SLIME__.Engine.debug.warp('swamp', 380)"); page.wait_for_timeout(600)
    ev("__SLIME__.Engine.debug.setPos(380)"); page.wait_for_timeout(150)
    ev("""(() => { const E = __SLIME__.Engine; E.debug.setHp(1); E.rt.projectiles.length = 0;
        E.rt.projectiles.push({x: E.P.x - 160, y: 208 - 8, vx: 0, vy: 0, w: 9, h: 5, dmg: 12, life: 9, kind: 'spike'});
        E.rt.projectiles.push({x: E.P.x, y: 208 - 8, vx: 0, vy: 0, w: 9, h: 5, dmg: 12, life: 9, kind: 'spike'});
    })()""")
    err_before = len(errors)
    page.wait_for_timeout(500)
    d1 = st()
    check('J1. 옐로우 투사체 2개 중 치명타 피격(HP 1→0): 예외 0 · 사망 상태 진입 (rt.death phase motion · hp 0 · HP<=1 이하)',
          d1['hp'] == 0 and d1['death'] is not None and d1['death']['phase'] in ('motion', 'countdown') and len(errors) == err_before, (d1['hp'], d1['death'], errors[err_before:]))
    t_a = ev("__SLIME__.Engine.rt.death ? __SLIME__.Engine.rt.death.t : -1"); page.wait_for_timeout(400); t_b = ev("__SLIME__.Engine.rt.death ? __SLIME__.Engine.rt.death.t : -1")
    check('J2. 사망 타이머가 계속 흐름 (게임 루프 살아 있음: t 감소 · 콘솔/페이지 에러 0)', t_b < t_a and len(errors) == err_before, (t_a, t_b, errors[err_before:]))
    # 카운트다운(흑백 + 「사망하였습니다」 + 5.0→0.0 초) 확인
    seen_count = False
    for _ in range(24):
        page.wait_for_timeout(200)
        dd = json.loads(ev("JSON.stringify((() => { const E = SL.Engine; const d = E.rt.death; return { ph: d && d.phase, t: d && d.t, ov: document.getElementById('death-overlay').className, bw: document.getElementById('stage').className, txt: document.getElementById('death-time').textContent, lost: document.getElementById('death-lost').textContent, hpText: document.getElementById('hud-hp-text').textContent }; })())"))
        if dd['ph'] == 'countdown' and dd['ov'] == '' and 'death-bw' in dd['bw']:
            seen_count = True
            if dd['t'] <= 4.2:
                shot('r14k_8bit_death_fixed')
                break
    check('J3. 사망 연출: 흑백(#stage.death-bw) + death-overlay 표시 + 「남은 시간」 N.N 초 카운트다운 · HUD HP 0 / 100 · 잃은 아이템 문구',
          seen_count and re.search(r'^\d\.\d 초$', dd['txt']) is not None and dd['hpText'].startswith('0 ') and '잃은 아이템' in dd['lost'], (dd['ph'], dd['t'], dd['txt'], dd['lost'], dd['hpText']))
    check('J4. 스크린샷 r14k_8bit_death_fixed.png (HP=0 실제 사망 상태 화면) 저장', os.path.isfile(f'{SHOTS}/r14k_8bit_death_fixed.png') and os.path.getsize(f'{SHOTS}/r14k_8bit_death_fixed.png') > 8000)
    # 전리품 15% 개별 소실 — 잃은 목록이 lostText 에 반영 · 무기/강화석/물약은 제외
    dd2 = st()
    lost_items = dd2['death']['lost'] if dd2['death'] else []
    items_now = dd2['items']
    ok_loss = all(x['n'] >= 1 and x['name'] for x in lost_items) and all(k in ('slime_green', 'slime_yellow', 'slime_red', 'slime_black', 'shiny_green', 'shiny_yellow', 'shiny_red', 'shiny_black') for x in lost_items for k in [x['key']])
    check('J5. 사망 시 전리품만 15% 확률로 개별 소실 (lost 항목은 전리품 키만 · 수량 감소 반영 · 강화석 5개 유지 · 무기 유지)',
          ok_loss and items_now['slime_green'] <= 30 and items_now['slime_yellow'] <= 20 and dd2['stones']['common'] == 5 and len(dd2['weapons']) == 1, (lost_items, items_now.get('slime_green'), items_now.get('slime_yellow')))
    # 카운트다운 종료 → 초록샘 마을 부활 + HP 회복
    revived = None
    for _ in range(70):
        page.wait_for_timeout(200)
        s = st()
        if s['death'] is None and s['map'] == 'town':
            revived = s; break
    check('J6. 카운트다운 0.0초 → 초록샘 마을(x=70) 부활 · HP 100% 회복 · death null · 부활 모션(reviveT) · 오버레이 숨김',
          revived is not None and revived['hp'] == 100 and revived['map'] == 'town' and abs(revived['x'] - 70) < 1 and revived['reviveT'] > 0
          and ev("document.getElementById('death-overlay').className") == 'hidden' and ev("document.getElementById('stage').className") == '', None if revived is None else (revived['map'], revived['hp'], round(revived['x'], 1), revived['reviveT']))
    page.wait_for_timeout(500)
    check('J7. 부활 후에도 게임 루프 정상 (reviveT 감소 · 이동 가능)', ev("__SLIME__.Engine.rt.reviveT") < 0.95 and len(errors) == 0, (ev("__SLIME__.Engine.rt.reviveT"), errors[:2]))

    # J8. HP<=0 안전장치 — 어쩌다 HP 0 인 생존 상태가 되면 update() 가 즉시 사망 처리
    ev("__SLIME__.Engine.debug.warp('meadow', 60)"); page.wait_for_timeout(300)
    ev("__SLIME__.Engine.debug.setHp(0)"); page.wait_for_timeout(250)
    s_guard = st()
    check('J8. HP 0 인데 사망 처리가 없던 상태 → update() 최상단 안전장치가 즉시 onPlayerDeath() (death motion · 콘솔 에러 0)',
          s_guard['death'] is not None and s_guard['death']['phase'] == 'motion' and len(errors) == 0, s_guard['death'])
    ev("__SLIME__.Engine.debug.advanceDeath(10)"); page.wait_for_timeout(500)

    # J9. 사망 연출 중 저장된 hp 0 세이브로 재접속 → HP 0 생존 상태가 되지 않는다 (loadGame 최소 1 보정)
    ev("(() => { const E = SL.Engine, s = E.getState(); s.player.hp = 0; s.player.map = 'town'; s.player.x = 70; E.save(); })()")
    page.reload(wait_until='load'); page.wait_for_timeout(700)
    page.click('#btn-continue'); page.wait_for_timeout(600)
    s_cont = st()
    check('J9. hp 0 으로 저장된 세이브 이어하기 → HP 0 생존 상태가 아니라 최소 1 로 보정되어 로드 · 사망 오버레이 없음',
          s_cont['hp'] == 1 and s_cont['death'] is None and ev("document.getElementById('death-overlay').className") == 'hidden' and ev("document.getElementById('stage').className") == '', (s_cont['hp'], s_cont['map'], s_cont['death']))
    ev("__SLIME__.UI.closeModal(); __SLIME__.UI.endDialogue()"); page.wait_for_timeout(120)

    # J10. 실제 옐로우 슬라임 투사체에 맞아 HP 0 → 사망 (자연 재현)
    fresh()
    ev("__SLIME__.Engine.debug.giveStick()")
    ev("__SLIME__.Engine.debug.warp('swamp', 306)"); page.wait_for_timeout(300)
    ev("__SLIME__.Engine.debug.setHp(1)")
    natural = False
    for _ in range(90):
        page.wait_for_timeout(200)
        s = st()
        if s['death'] is not None:
            natural = True; break
    check('J10. 실제 옐로우 슬라임 투사체 피격으로 HP 1→0 → 사망 진입 (콘솔 에러 0)', natural and len(errors) == 0, (st()['hp'], st()['death'], errors[:2]))
    if natural:
        for _ in range(70):
            page.wait_for_timeout(200)
            s = st()
            if s['death'] is None and s['map'] == 'town': break
        check('J11. 자연 피격 사망도 카운트다운 후 초록샘 마을 부활 · HP 100 회복', s['map'] == 'town' and s['death'] is None and s['hp'] == 100, (s['map'], s['hp'], s['death']))

    # ============================================================
    # K. 콘솔 · 요청 최종 점검
    # ============================================================
    check('K1. 콘솔 에러 0 · 페이지 에러 0', errors == [], errors[:3])
    check('K2. 실패 요청 0 · HTTP 4xx/5xx 0 · 0.3v 에셋(sprites/bg/portraits) 요청 0',
          fails == [] and not any(re.search(r'assets/(sprites|bg|portraits)/', u) for u in reqs) and all(s < 400 for s, _ in statuses), (fails[:3], [u for u in reqs if 'assets/' in u]))
    check('K3. 필수 스크린샷 4장 모두 저장 (village · meadow_combat · death_fixed · armor_shield)',
          all(os.path.isfile(f'{SHOTS}/{n}.png') and os.path.getsize(f'{SHOTS}/{n}.png') > 20000 for n in ['r14k_8bit_village', 'r14k_8bit_meadow_combat', 'r14k_8bit_death_fixed', 'r14k_8bit_armor_shield']))
    for f in ['_v_left', '_v_right', '_shield_zoom', 'r14k_8bit_equip_armor_4', 'r14k_8bit_title']:
        try: os.remove(f'{SHOTS}/{f}.png')
        except OSError: pass
    b.close()

passed = sum(1 for _, ok, _ in results if ok)
print(f'\n==== {passed} / {len(results)} PASS ====')
try:
    json.dump([{'name': n, 'ok': ok, 'extra': e[:600]} for n, ok, e in results], open(os.path.join(ROOT, 'tests', 'report_round14k.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
except Exception:
    pass
sys.exit(0 if passed == len(results) else 1)
